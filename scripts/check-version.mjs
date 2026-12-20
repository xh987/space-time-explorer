#!/usr/bin/env node
/**
 * check-version.mjs — 版本口径自检（只读）
 *
 * 校验四处版本源是否一致：
 *   - package.json                 version
 *   - src/manifest.json            versionName / versionCode
 *   - android/app/build.gradle     versionName / versionCode
 *   - updates/version.json         apkVersionName / apkVersion / contentVersion
 *
 * 规则（2026-12-15 起）：
 *   - versionName 使用 MAJOR.MINOR.PATCH，测试版可带 -beta.N 后缀（如 2.1.5-beta.12）；
 *   - versionCode 是单调递增的发布序号，不从 versionName 推导；
 *     当前基线 2.1.3 = 2013，下一版至少 2014；
 *   - contentVersion 采用「当天日期 + 两位序号」，由 publish-content 自动顺延，不手工编辑。
 *
 * 用法：
 *   node scripts/check-version.mjs
 *   node scripts/check-version.mjs --quiet
 *   node scripts/check-version.mjs --help
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PACKAGE_FILE = join(ROOT, 'package.json')
const MANIFEST_FILE = join(ROOT, 'src', 'manifest.json')
const GRADLE_FILE = join(ROOT, 'android', 'app', 'build.gradle')
const VERSION_FILE = join(ROOT, 'updates', 'version.json')

// 2.1.3 的实际 versionCode；任何新版本都必须严格大于它
const BASE_VERSION_NAME = '2.1.3'
const BASE_VERSION_CODE = 2013
const BASE_CONTENT_VERSION = 2026121501

const args = new Set(process.argv.slice(2))
if (args.has('--help') || args.has('-h')) {
  console.log(`用法：node scripts/check-version.mjs [--quiet]

只读校验 package.json、src/manifest.json、android/app/build.gradle、
updates/version.json 的版本口径。任何不一致都会以非 0 退出。

当前规则：
  versionName    MAJOR.MINOR.PATCH 或 MAJOR.MINOR.PATCH-beta.N
  versionCode    单调发布序号，2.1.3 = ${BASE_VERSION_CODE}，下一版 >= ${BASE_VERSION_CODE + 1}
  contentVersion 当天日期+两位序号，当前基线 ${BASE_CONTENT_VERSION}，由发布脚本顺延`)
  process.exit(0)
}

function fail(message) {
  console.error(`[check-version] ${message}`)
  process.exit(1)
}

function readJson(file, label) {
  if (!existsSync(file)) fail(`缺少 ${label}：${file}`)
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (err) {
    fail(`${label} 不是合法 JSON：${file}（${err.message}）`)
  }
}

function readGradleVersion() {
  if (!existsSync(GRADLE_FILE)) fail(`缺少 android/app/build.gradle：${GRADLE_FILE}`)
  const text = readFileSync(GRADLE_FILE, 'utf8')
  const code = text.match(/\bversionCode\s+(\d+)/)
  const name = text.match(/\bversionName\s+["']([^"']+)["']/)
  if (!code) fail('android/app/build.gradle 中找不到 versionCode')
  if (!name) fail('android/app/build.gradle 中找不到 versionName')
  return { versionCode: code[1], versionName: name[1] }
}

const pkg = readJson(PACKAGE_FILE, 'package.json')
const manifest = readJson(MANIFEST_FILE, 'src/manifest.json')
const updates = readJson(VERSION_FILE, 'updates/version.json')
const gradle = readGradleVersion()

const errors = []

const versionName = String(pkg.version || '')
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(versionName)) {
  errors.push(`package.json 的 version 不是 MAJOR.MINOR.PATCH 或带预发布后缀：${JSON.stringify(pkg.version)}`)
}

const names = [
  ['package.json', versionName],
  ['src/manifest.json', String(manifest.versionName || '')],
  ['android/app/build.gradle', gradle.versionName],
  ['updates/version.json', String(updates.apkVersionName || '')]
]
for (const [label, value] of names) {
  if (value !== versionName) {
    errors.push(`${label} 的 versionName 是 ${JSON.stringify(value)}，与 package.json 的 ${JSON.stringify(versionName)} 不一致`)
  }
}

const manifestCode = String(manifest.versionCode ?? '')
const gradleCode = String(gradle.versionCode)
const apkCode = String(updates.apkVersion ?? '')
const codes = [
  ['src/manifest.json', manifestCode],
  ['android/app/build.gradle', gradleCode],
  ['updates/version.json', apkCode]
]
for (const [label, value] of codes) {
  if (value !== manifestCode) {
    errors.push(`${label} 的 versionCode 是 ${JSON.stringify(value)}，与 src/manifest.json 的 ${JSON.stringify(manifestCode)} 不一致`)
  }
}
if (!/^\d+$/.test(manifestCode)) {
  errors.push(`versionCode 必须是整数：${JSON.stringify(manifestCode)}`)
} else {
  const code = Number(manifestCode)
  if (code < BASE_VERSION_CODE) {
    errors.push(`versionCode ${code} 小于 2.1.3 的 ${BASE_VERSION_CODE}，会导致无法覆盖安装`)
  }
  if (versionName !== BASE_VERSION_NAME && code <= BASE_VERSION_CODE) {
    errors.push(`versionName 已变为 ${versionName}，但 versionCode 仍是 ${code}；新版本必须严格大于 ${BASE_VERSION_CODE}`)
  }
}

const contentVersion = Number(updates.contentVersion)
if (!Number.isInteger(contentVersion) || contentVersion <= 0) {
  errors.push(`updates/version.json 的 contentVersion 不是正整数：${JSON.stringify(updates.contentVersion)}`)
} else if (contentVersion < BASE_CONTENT_VERSION) {
  errors.push(`contentVersion ${contentVersion} 小于当前基线 ${BASE_CONTENT_VERSION}，回退会让老设备不再更新`)
}

if (errors.length) {
  console.error('[check-version] 失败：')
  for (const message of errors) console.error(`  - ${message}`)
  console.error('[check-version] 规则见 reports/dev/20261215_版本规则说明.md')
  process.exit(1)
}

if (!args.has('--quiet')) {
  console.log('[check-version] OK')
  console.log(`  versionName    ${versionName}`)
  console.log(`  versionCode    ${manifestCode}（单调发布序号）`)
  console.log(`  contentVersion ${contentVersion}`)
  console.log(`  下一版 versionCode 至少 ${Number(manifestCode) + 1}`)
  if (versionName === BASE_VERSION_NAME) {
    console.log(`  提示：当前仍是 ${BASE_VERSION_NAME} 基线；改版本时请同步四处并重新运行本脚本`)
  }
}
