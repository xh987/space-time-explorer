#!/usr/bin/env node
/**
 * preflight-check.mjs — 发布前自检（仓库内实现，替代仓库外脚本）
 *
 * 覆盖：
 *   1. 版本口径（调用 scripts/check-version.mjs）
 *   2. 必需文件与目录
 *   3. deploy-site 产物（可用 --skip-site 跳过）
 *   4. version.json 结构、体积、APK 字段
 *   5. 本地内容包结构门禁 + 与 version.json 的 hash/size 对比
 *   6. 本地 APK 与 version.json 的 hash/size 对比
 *   7. updates/content 的 zip 数量
 *   8. 开发种子文件、config JSON 可解析、知识索引存在
 *
 * 用法：
 *   node scripts/preflight-publish.mjs
 *   node deploy-kit/preflight-check.mjs --skip-site
 *   node deploy-kit/preflight-check.mjs --quiet
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkContentPack, formatReport, LIMITS } from '../scripts/check-content-pack.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const UPDATES = join(ROOT, 'updates')
const VERSION_FILE = join(UPDATES, 'version.json')
const CONTENT_DIR = join(UPDATES, 'content')
const APK_DIR = join(UPDATES, 'apk')
const SITE_DIR = join(ROOT, 'deploy-site')

const args = new Set(process.argv.slice(2))
const skipSite = args.has('--skip-site')
const quiet = args.has('--quiet')

const results = []
function record(level, name, detail = '') {
  results.push({ level, name, detail })
  if (!quiet) {
    const tag = level === 'PASS' ? '[ OK ]' : level === 'WARN' ? '[WARN]' : '[FAIL]'
    console.log(`${tag} ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
function pass(name, detail) { record('PASS', name, detail) }
function warn(name, detail) { record('WARN', name, detail) }
function fail(name, detail) { record('FAIL', name, detail) }
function sha256(file) { return createHash('sha256').update(readFileSync(file)).digest('hex') }
function sizeOf(file) { try { return statSync(file).size } catch (e) { return 0 } }

// 1) 版本口径
try {
  execFileSync(process.execPath, [join(ROOT, 'scripts', 'check-version.mjs'), '--quiet'], { cwd: ROOT, stdio: 'pipe' })
  pass('版本口径', 'check-version 通过')
} catch (err) {
  const detail = err && err.stdout ? String(err.stdout).trim() : 'check-version 失败'
  fail('版本口径', detail)
}

// 2) 必需文件
const required = [
  'package.json',
  'src/manifest.json',
  'android/app/build.gradle',
  'updates/version.json',
  'updates/README.md',
  'scripts/check-version.mjs',
  'src/static/quiz/manifest.json',
  'src/static/search/kp-index.json'
]
for (const rel of required) {
  if (existsSync(join(ROOT, rel))) pass(`文件存在：${rel}`)
  else fail(`缺少文件：${rel}`)
}

// 3) deploy-site
if (skipSite) {
  warn('deploy-site', '已按 --skip-site 跳过')
} else if (existsSync(join(SITE_DIR, 'index.html')) && sizeOf(join(SITE_DIR, 'index.html')) > 0) {
  pass('deploy-site/index.html', `${sizeOf(join(SITE_DIR, 'index.html'))} B`)
} else {
  fail('deploy-site/index.html', '不存在或为空；先运行 npm run publish:prep')
}
if (existsSync(SITE_DIR)) {
  const seeds = readdirSync(SITE_DIR).filter((name) => /^dev-seed/i.test(name))
  if (seeds.length) fail('deploy-site 开发种子文件', seeds.join(', '))
  else pass('deploy-site 无 dev-seed 文件')
}

// 4) version.json
let versionData = null
if (!existsSync(VERSION_FILE)) {
  fail('version.json', '不存在')
} else {
  if (sizeOf(VERSION_FILE) > LIMITS.maxManifest) fail('version.json 体积', `${sizeOf(VERSION_FILE)} B > 2 MB`)
  else pass('version.json 体积', `${sizeOf(VERSION_FILE)} B`)
  try {
    versionData = JSON.parse(readFileSync(VERSION_FILE, 'utf8'))
    if (!Number.isFinite(Number(versionData.contentVersion))) fail('contentVersion', '不是数字')
    else pass('contentVersion', String(versionData.contentVersion))
    if (!Number.isFinite(Number(versionData.apkVersion))) fail('apkVersion', '不是数字')
    else pass('apkVersion', String(versionData.apkVersion))
    if (!versionData.apkVersionName) fail('apkVersionName', '缺失')
    else pass('apkVersionName', String(versionData.apkVersionName))
  } catch (err) {
    fail('version.json 解析', err.message)
  }
}

// 5) 本地内容包
if (versionData && versionData.packages && versionData.packages.content) {
  const content = versionData.packages.content
  const localZip = content.url ? join(UPDATES, String(content.url).replace(/^\/+/, '')) : null
  if (localZip && existsSync(localZip)) {
    const gate = checkContentPack({ zipPath: localZip, versionFile: VERSION_FILE })
    if (gate.ok) pass('内容包门禁', `${gate.stats.entries} 条目 / ${gate.stats.zipSize} B`)
    else {
      fail('内容包门禁', gate.errors.join('; '))
      if (!quiet) console.log(formatReport(gate))
    }
  } else {
    warn('本地内容包', 'version.json 指向的 zip 不在本地；如果只上传不保留本地包，可忽略')
  }
}

// 6) 本地 APK
if (versionData && versionData.packages && versionData.packages.apk) {
  const apk = versionData.packages.apk
  const localApk = apk.url ? join(UPDATES, String(apk.url).replace(/^\/+/, '')) : null
  if (localApk && existsSync(localApk)) {
    const actualSize = sizeOf(localApk)
    if (apk.size != null && Number(apk.size) !== actualSize) fail('APK size', `${apk.size} != ${actualSize}`)
    else pass('APK size', `${actualSize} B`)
    if (apk.sha256 && sha256(localApk) !== apk.sha256) fail('APK sha256', '与 version.json 不一致')
    else pass('APK sha256', '一致')
  } else {
    warn('本地 APK', 'version.json 指向的 APK 不在本地；如果只上传不保留本地包，可忽略')
  }
}

// 7) content zip 数量
if (existsSync(CONTENT_DIR)) {
  const zips = readdirSync(CONTENT_DIR).filter((name) => name.endsWith('.zip'))
  if (zips.length > 3) fail('updates/content zip 数量', `${zips.length} > 3`)
  else pass('updates/content zip 数量', `${zips.length} / 3`)
}

// 8) config JSON 可解析
const configDir = join(ROOT, 'src', 'static', 'config')
if (existsSync(configDir)) {
  const files = readdirSync(configDir).filter((name) => name.endsWith('.json'))
  let bad = 0
  for (const name of files) {
    try { JSON.parse(readFileSync(join(configDir, name), 'utf8')) } catch (e) { bad += 1; fail(`config JSON：${name}`, e.message) }
  }
  if (!bad) pass('config JSON', `${files.length} 个可解析`)
}

// 9) 知识索引与题库清单
for (const [rel, label] of [
  ['src/static/search/kp-index.json', '知识索引'],
  ['src/static/quiz/manifest.json', '题库清单']
]) {
  const file = join(ROOT, rel)
  if (!existsSync(file) || sizeOf(file) === 0) fail(label, `${rel} 不存在或为空`)
  else pass(label, `${sizeOf(file)} B`)
}

// 汇总
const failures = results.filter((item) => item.level === 'FAIL')
const warnings = results.filter((item) => item.level === 'WARN')
console.log(`\n[preflight] 通过 ${results.filter((item) => item.level === 'PASS').length} / 警告 ${warnings.length} / 失败 ${failures.length}`)
if (failures.length) {
  console.error('[preflight] 未通过，按上面的 [FAIL] 项修复后重试')
  process.exit(1)
}
console.log('[preflight] 通过')
