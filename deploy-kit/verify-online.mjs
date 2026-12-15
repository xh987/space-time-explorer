#!/usr/bin/env node
/**
 * verify-online.mjs — 线上更新源验收（仓库内实现）
 *
 * 检查：
 *   - 线上 version.json 可访问、可解析、体积 <= 2 MB
 *   - 内容包可下载、sha256/size 与清单一致、结构/包体门禁通过
 *   - APK 可访问、size 与清单一致（可选 --hash-apk 校验 sha256）
 *   - 线上版本与本地 updates/version.json 的差异提示
 *
 * 用法：
 *   node deploy-kit/verify-online.mjs
 *   node deploy-kit/verify-online.mjs --base https://example.com/
 *   node deploy-kit/verify-online.mjs --hash-apk
 *   node deploy-kit/verify-online.mjs --local updates/version.json --quiet
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkContentPack, formatReport, LIMITS } from '../scripts/check-content-pack.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CONFIG_FILE = join(ROOT, 'src', 'utils', 'appUpdate', 'config.js')
const LOCAL_VERSION = join(ROOT, 'updates', 'version.json')
const args = process.argv.slice(2)

let base = ''
let localFile = LOCAL_VERSION
let timeoutMs = 30000
let hashApk = false
let quiet = false

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i]
  if (arg === '--help' || arg === '-h') {
    console.log('用法：node deploy-kit/verify-online.mjs [--base <url>] [--local <version.json>] [--timeout <ms>] [--hash-apk] [--quiet]')
    process.exit(0)
  } else if (arg === '--base') base = args[++i] || ''
  else if (arg === '--local') localFile = resolve(process.cwd(), args[++i] || '')
  else if (arg === '--timeout') timeoutMs = Number(args[++i]) || timeoutMs
  else if (arg === '--hash-apk') hashApk = true
  else if (arg === '--quiet') quiet = true
  else {
    console.error(`[verify] 未知参数：${arg}`)
    process.exit(1)
  }
}

if (!base && existsSync(CONFIG_FILE)) {
  const text = readFileSync(CONFIG_FILE, 'utf8')
  const match = text.match(/UPDATE_BASE_URL\s*=\s*['"]([^'"]+)['"]/)
  if (match) base = match[1]
}
if (!base) {
  console.error('[verify] 找不到 UPDATE_BASE_URL；请用 --base 指定')
  process.exit(1)
}
base = base.replace(/\/+$/, '')

const errors = []
const warnings = []
function ok(name, detail = '') { if (!quiet) console.log(`[ OK ] ${name}${detail ? ` — ${detail}` : ''}`) }
function warn(name, detail = '') { warnings.push(`${name}${detail ? `：${detail}` : ''}`); if (!quiet) console.log(`[WARN] ${name}${detail ? ` — ${detail}` : ''}`) }
function fail(name, detail = '') { errors.push(`${name}${detail ? `：${detail}` : ''}`); if (!quiet) console.log(`[FAIL] ${name}${detail ? ` — ${detail}` : ''}`) }

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 某些 CI/代理环境里 Node fetch 不走 HTTP_PROXY，会 Connect Timeout；
 * 这时回退到系统 curl（macOS/Linux 默认自带）。
 */
function curl(url, { method = 'GET' } = {}) {
  const args = method === 'HEAD'
    ? ['-fsSIL', '--max-time', String(Math.ceil(timeoutMs / 1000)), url]
    : ['-fsSL', '--max-time', String(Math.ceil(timeoutMs / 1000)), url]
  return execFileSync('curl', args, {
    encoding: method === 'HEAD' ? 'utf8' : null,
    maxBuffer: 1024 * 1024 * 600
  })
}

function hasProxy() {
  return Boolean(process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy)
}

async function getBuffer(url) {
  if (hasProxy()) {
    try { return Buffer.from(curl(url)) } catch (e) { /* 继续尝试 fetch */ }
  }
  try {
    const res = await fetchWithTimeout(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return Buffer.from(await res.arrayBuffer())
  } catch (fetchErr) {
    try {
      return Buffer.from(curl(url))
    } catch (curlErr) {
      throw new Error(`fetch: ${fetchErr.message}; curl: ${(curlErr && curlErr.message) || curlErr}`)
    }
  }
}

async function getHeaders(url) {
  if (hasProxy()) {
    try {
      const text = String(curl(url, { method: 'HEAD' }))
      const match = text.match(/content-length:\s*(\d+)/i)
      return { status: 200, contentLength: match ? Number(match[1]) : NaN }
    } catch (e) { /* 继续尝试 fetch */ }
  }
  try {
    const res = await fetchWithTimeout(url, { method: 'HEAD' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return { status: res.status, contentLength: Number(res.headers.get('content-length')) }
  } catch (fetchErr) {
    try {
      const text = String(curl(url, { method: 'HEAD' }))
      const match = text.match(/content-length:\s*(\d+)/i)
      return { status: 200, contentLength: match ? Number(match[1]) : NaN }
    } catch (curlErr) {
      throw new Error(`fetch: ${fetchErr.message}; curl: ${(curlErr && curlErr.message) || curlErr}`)
    }
  }
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

function resolveUrl(pathOrUrl) {
  if (!pathOrUrl) return ''
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  return `${base}/${String(pathOrUrl).replace(/^\/+/, '')}`
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

let localData = null
if (existsSync(localFile)) {
  try { localData = JSON.parse(readFileSync(localFile, 'utf8')) } catch (e) { warn('本地 version.json', `解析失败：${e.message}`) }
}

let remoteData = null
try {
  const url = `${base}/version.json?t=${Date.now()}`
  const buffer = await getBuffer(url)
  const text = buffer.toString('utf8')
  if (buffer.length > LIMITS.maxManifest) fail('线上 version.json 体积', `${buffer.length} B > 2 MB`)
  else ok('线上 version.json 体积', `${buffer.length} B`)
  remoteData = JSON.parse(text)
  ok('线上 version.json 解析', `contentVersion ${remoteData.contentVersion} / apkVersion ${remoteData.apkVersion}`)
} catch (err) {
  fail('线上 version.json', (err && err.message) || String(err))
}

if (remoteData) {
  if (!Number.isFinite(Number(remoteData.contentVersion))) fail('线上 contentVersion', '不是数字')
  if (!Number.isFinite(Number(remoteData.apkVersion))) fail('线上 apkVersion', '不是数字')
  if (localData) {
    if (Number(remoteData.contentVersion) !== Number(localData.contentVersion)) {
      warn('contentVersion 差异', `线上 ${remoteData.contentVersion} / 本地 ${localData.contentVersion}`)
    }
    if (Number(remoteData.apkVersion) !== Number(localData.apkVersion)) {
      warn('apkVersion 差异', `线上 ${remoteData.apkVersion} / 本地 ${localData.apkVersion}`)
    }
  }
}

const tmpDir = mkdtempSync(join(tmpdir(), 'ste-verify-'))
try {
  // 内容包
  const content = remoteData && remoteData.packages && remoteData.packages.content
  if (!content || !content.url) {
    warn('内容包', '清单没有 packages.content.url，跳过')
  } else {
    const contentUrl = resolveUrl(content.url)
    try {
      const buffer = await getBuffer(contentUrl)
      if (buffer.length > LIMITS.maxZip) fail('内容包体积', `${formatSize(buffer.length)} > 512 MB`)
      else ok('内容包下载', `${formatSize(buffer.length)}`)
      if (content.size != null && Number(content.size) !== buffer.length) {
        fail('内容包 size', `清单 ${content.size} / 实际 ${buffer.length}`)
      } else ok('内容包 size', '一致')
      const actualSha = sha256(buffer)
      if (content.sha256 && content.sha256 !== actualSha) fail('内容包 sha256', '与清单不一致')
      else ok('内容包 sha256', '一致')
      const zipPath = join(tmpDir, 'content-pack.zip')
      writeFileSync(zipPath, buffer)
      const gate = checkContentPack({ zipPath })
      if (!gate.ok) fail('内容包门禁', gate.errors.join('; '))
      else ok('内容包门禁', `${gate.stats.entries} 条目 / ${formatSize(gate.stats.uncompressed)} 解压`)
      if (!quiet && !gate.ok) console.log(formatReport(gate))
    } catch (err) {
      fail('内容包下载', (err && err.message) || String(err))
    }
  }

  // APK
  const apk = remoteData && remoteData.packages && remoteData.packages.apk
  if (!apk || !apk.url) {
    warn('APK', '清单没有 packages.apk.url，跳过')
  } else {
    const apkUrl = resolveUrl(apk.url)
    try {
      const head = await getHeaders(apkUrl)
      const length = head.contentLength
      if (Number.isFinite(length) && apk.size != null && Number(apk.size) !== length) {
        fail('APK size', `清单 ${apk.size} / 实际 ${length}`)
      } else ok('APK size', Number.isFinite(length) ? formatSize(length) : '未知')
      if (hashApk) {
        const buffer = await getBuffer(apkUrl)
        if (apk.sha256 && sha256(buffer) !== apk.sha256) fail('APK sha256', '与清单不一致')
        else ok('APK sha256', '一致')
      }
    } catch (err) {
      fail('APK 检查', (err && err.message) || String(err))
    }
  }
} finally {
  rmSync(tmpDir, { recursive: true, force: true })
}

if (warnings.length && !quiet) {
  console.log(`[verify] 警告 ${warnings.length} 项`)
}
if (errors.length) {
  console.error(`[verify] 失败 ${errors.length} 项：`)
  for (const error of errors) console.error(`  - ${error}`)
  process.exit(1)
}
console.log('[verify] 线上验收通过')
