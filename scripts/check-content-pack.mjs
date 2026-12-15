#!/usr/bin/env node
/**
 * check-content-pack.mjs — 内容包结构与包体门禁
 *
 * 只读检查：
 *   - zip 条目数 <= 20,000
 *   - 解压总量 <= 1 GB
 *   - zip 文件 <= 512 MB
 *   - zip 根目录只能是 quiz/ config/ cards/ story-intros/ search/
 *   - 不允许绝对路径、..、反斜杠、__MACOSX
 *   - 可选：与 updates/version.json 的 content sha256/size 对比
 *
 * 用法：
 *   node scripts/check-content-pack.mjs
 *   node scripts/check-content-pack.mjs updates/content/content-pack-2026120116.zip
 *   node scripts/check-content-pack.mjs --version updates/version.json <zip>
 *
 * 退出码：0 通过；1 失败。
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_DIR = join(ROOT, 'updates', 'content')
export const LIMITS = {
  maxEntries: 20000,
  maxUncompressed: 1024 * 1024 * 1024,
  maxZip: 512 * 1024 * 1024,
  maxManifest: 2 * 1024 * 1024
}
export const ALLOWED_ROOTS = ['quiz', 'config', 'cards', 'story-intros', 'search']

function sha256File(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

function parseZipListing(zipPath) {
  let text = ''
  try {
    text = execFileSync('unzip', ['-l', zipPath], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  } catch (err) {
    throw new Error(`无法读取 zip（需要系统 unzip）：${(err && err.message) || err}`)
  }
  const entries = []
  for (const line of text.split(/\r?\n/)) {
    if (!/^\s*\d+\s+/.test(line)) continue
    const match = line.match(/^\s*(\d+)\s+\S+\s+\S+\s+(.+?)\s*$/)
    if (!match) continue
    const name = match[2].replace(/\\/g, '/')
    if (!name || name === 'Name') continue
    entries.push({ name, size: Number(match[1]) })
  }
  return entries
}

export function checkContentPack({ zipPath, versionFile = null, limits = {} } = {}) {
  const cfg = { ...LIMITS, ...limits }
  const errors = []
  const warnings = []
  const stats = { entries: 0, files: 0, directories: 0, uncompressed: 0, zipSize: 0 }

  if (!zipPath || !existsSync(zipPath) || !statSync(zipPath).isFile()) {
    return { ok: false, errors: [`内容包不存在：${zipPath}`], warnings, stats }
  }

  const zipSize = statSync(zipPath).size
  stats.zipSize = zipSize
  if (zipSize > cfg.maxZip) {
    errors.push(`zip 体积 ${zipSize} B 超过上限 ${cfg.maxZip} B（512 MB）`)
  }

  let entries
  try {
    entries = parseZipListing(zipPath)
  } catch (err) {
    return { ok: false, errors: [err.message], warnings, stats }
  }

  stats.entries = entries.length
  for (const entry of entries) {
    stats.uncompressed += entry.size
    if (entry.name.endsWith('/')) stats.directories += 1
    else stats.files += 1

    if (entry.name.startsWith('/') || /^[a-zA-Z]:\//.test(entry.name)) {
      errors.push(`绝对路径不允许：${entry.name}`)
    }
    if (entry.name.split('/').includes('..')) {
      errors.push(`路径越界不允许：${entry.name}`)
    }
    if (entry.name.startsWith('__MACOSX/')) {
      errors.push(`不应包含 macOS 元数据：${entry.name}`)
    }
    if (entry.name.includes('\\')) {
      errors.push(`不应包含反斜杠路径：${entry.name}`)
    }
    const root = entry.name.replace(/\/$/, '').split('/')[0]
    if (root && !ALLOWED_ROOTS.includes(root)) {
      errors.push(`zip 根目录不允许出现 ${root}/：${entry.name}（只允许 ${ALLOWED_ROOTS.join('/ ')}/）`)
    }
    if (/\.(gz|br)$/i.test(entry.name)) {
      errors.push(`内容包不应包含预压缩文件：${entry.name}`)
    }
  }

  if (stats.entries > cfg.maxEntries) {
    errors.push(`zip 条目 ${stats.entries} 超过上限 ${cfg.maxEntries}`)
  }
  if (stats.uncompressed > cfg.maxUncompressed) {
    errors.push(`解压总量 ${stats.uncompressed} B 超过上限 ${cfg.maxUncompressed} B（1 GB）`)
  }

  if (versionFile) {
    if (!existsSync(versionFile)) {
      errors.push(`版本清单不存在：${versionFile}`)
    } else {
      const manifestSize = statSync(versionFile).size
      if (manifestSize > cfg.maxManifest) {
        errors.push(`version.json 体积 ${manifestSize} B 超过上限 ${cfg.maxManifest} B（2 MB）`)
      }
      try {
        const versionData = JSON.parse(readFileSync(versionFile, 'utf8'))
        const content = versionData && versionData.packages && versionData.packages.content
        if (!content || !content.url) {
          warnings.push('version.json 没有 packages.content.url，跳过内容包 hash 对比')
        } else if (basename(content.url) === basename(zipPath)) {
          const actualSha = sha256File(zipPath)
          if (content.sha256 && content.sha256 !== actualSha) {
            errors.push(`内容包 sha256 不一致：version.json ${content.sha256}，实际 ${actualSha}`)
          }
          if (content.size != null && Number(content.size) !== zipSize) {
            errors.push(`内容包 size 不一致：version.json ${content.size}，实际 ${zipSize}`)
          }
        } else {
          warnings.push(`zip 文件名与 version.json 的 content.url 不一致（${basename(content.url)}），跳过 hash 对比`)
        }
      } catch (err) {
        errors.push(`version.json 不是合法 JSON：${err.message}`)
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, stats }
}

export function formatReport(result) {
  const lines = []
  lines.push(`[check-pack] 条目 ${result.stats.entries}（文件 ${result.stats.files} / 目录 ${result.stats.directories}）`)
  lines.push(`[check-pack] 解压 ${(result.stats.uncompressed / 1024 / 1024).toFixed(2)} MB，zip ${(result.stats.zipSize / 1024 / 1024).toFixed(2)} MB`)
  for (const warning of result.warnings) lines.push(`[check-pack] 警告：${warning}`)
  for (const error of result.errors) lines.push(`[check-pack] 错误：${error}`)
  lines.push(result.ok ? '[check-pack] 通过' : '[check-pack] 失败')
  return lines.join('\n')
}

function defaultZip() {
  if (!existsSync(DEFAULT_DIR)) return null
  const zips = readdirSync(DEFAULT_DIR).filter((name) => name.endsWith('.zip')).sort()
  return zips.length ? join(DEFAULT_DIR, zips[zips.length - 1]) : null
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  let zipPath = null
  let versionFile = null
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (arg === '--help' || arg === '-h') {
      console.log('用法：node scripts/check-content-pack.mjs [zip] [--version <version.json>]')
      process.exit(0)
    } else if (arg === '--version') {
      versionFile = resolve(process.cwd(), args[++i] || '')
    } else if (arg.startsWith('--version=')) {
      versionFile = resolve(process.cwd(), arg.slice('--version='.length))
    } else if (!arg.startsWith('--')) {
      zipPath = resolve(process.cwd(), arg)
    } else {
      console.error(`[check-pack] 未知参数：${arg}`)
      process.exit(1)
    }
  }
  if (!zipPath) zipPath = defaultZip()
  if (!zipPath) {
    console.error('[check-pack] 找不到内容包；请传入 zip 路径，或先生成 updates/content/*.zip')
    process.exit(1)
  }
  if (!versionFile) {
    const candidate = join(ROOT, 'updates', 'version.json')
    if (existsSync(candidate)) versionFile = candidate
  }
  const result = checkContentPack({ zipPath, versionFile })
  console.log(`[check-pack] 检查：${zipPath}`)
  console.log(formatReport(result))
  process.exit(result.ok ? 0 : 1)
}
