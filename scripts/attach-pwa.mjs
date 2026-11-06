#!/usr/bin/env node
/**
 * attach-pwa.mjs — 构建后把 PWA 必需文件放到产物根目录
 *
 * 为什么需要这一步：
 * - sw.js 必须位于站点根目录，Service Worker 的默认 scope 才是全站
 * - manifest.webmanifest 放根目录，start_url/scope 才能用 "./" 覆盖整个应用
 * - 图标由 uni-app 从 src/static 原样拷贝到 dist/static，无需再处理
 *
 * 用法（由 package.json 的 build:h5 自动调用）：
 *   node scripts/attach-pwa.mjs
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SRC_PWA = join(ROOT, 'src', 'static', 'pwa')
const DIST = join(ROOT, 'dist', 'build', 'h5')

const ROOT_FILES = ['sw.js', 'manifest.webmanifest']

function fail(msg) {
  console.error(`[attach-pwa] ✗ ${msg}`)
  process.exit(1)
}

if (!existsSync(DIST)) fail(`产物目录不存在：${DIST}，请先执行 uni build`)

// 1. 拷贝根级 PWA 文件
for (const name of ROOT_FILES) {
  const from = join(SRC_PWA, name)
  if (!existsSync(from)) fail(`缺少源文件：${from}`)
  copyFileSync(from, join(DIST, name))
  console.log(`[attach-pwa] + ${name}`)
}

// 2. 校验图标已随 static 一同拷贝
const requiredIcons = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']
const distIconDir = join(DIST, 'static', 'pwa')
if (!existsSync(distIconDir)) fail(`产物中缺少图标目录：${distIconDir}`)
for (const name of requiredIcons) {
  if (!existsSync(join(distIconDir, name))) fail(`产物中缺少图标：${name}`)
}
console.log(`[attach-pwa] ✓ 图标就位（${requiredIcons.length} 个）`)

// 3. 校验 index.html 已注入 PWA 脚本与 meta
const html = join(DIST, 'index.html')
const htmlBuf = readFileSync(html)
const htmlText = htmlBuf.toString('utf8')
for (const needle of ['serviceWorker', 'manifest.webmanifest', 'apple-touch-icon', 'theme-color']) {
  if (!htmlText.includes(needle)) fail(`index.html 未包含 ${needle}，PWA 注入可能失败`)
}
console.log('[attach-pwa] ✓ index.html 已包含 PWA 注入')

// 3.5 清理未使用的 uni 内置样式
//    页面导航均为自定义，或使用默认导航但未开启搜索框/阴影/角标；
//    tabBar 无 midButton；也未使用原生 button 的 cover-view。
//    只改构建产物里内联的 CSS，不改 node_modules，按选择器精确删除。
const UNUSED_UNI_SELECTORS = [
  '.uni-page-head-search',
  '.uni-page-head-search-input',
  '.uni-page-head-search-input .uni-input-input:disabled',
  '.uni-page-head-search-placeholder',
  '.uni-page-head-search-placeholder-right',
  '.uni-page-head-search-placeholder-center',
  '.uni-page-head-search-icon',
  '.uni-page-head-btn-red-dot:after',
  '.uni-page-head-btn-red-dot[badge-text]:after',
  '.uni-page-head-btn-select svg',
  '.uni-page-head-shadow',
  '.uni-page-head-shadow:after',
  '.uni-page-head-shadow-grey:after',
  '.uni-page-head-shadow-blue:after',
  '.uni-page-head-shadow-green:after',
  '.uni-page-head-shadow-orange:after',
  '.uni-page-head-shadow-red:after',
  '.uni-page-head-shadow-yellow:after',
  '.uni-tabbar__mid',
  'uni-button[native] .uni-button-cover-view-wrapper',
  'uni-button[native] .uni-button-cover-view-inner',
  'uni-button[plain][native] .uni-button-cover-view-inner',
  'uni-button[size=mini][native] .uni-button-cover-view-inner'
]
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
let removedCount = 0
let removedBytes = 0
let trimmedText = htmlText
for (const selector of UNUSED_UNI_SELECTORS) {
  const re = new RegExp(`${escapeRegExp(selector)}\\{[^{}]*\\}`, 'g')
  trimmedText = trimmedText.replace(re, (match) => {
    removedCount++
    removedBytes += Buffer.byteLength(match)
    return ''
  })
}
if (removedCount !== UNUSED_UNI_SELECTORS.length) {
  fail(`uni 内置样式清理不完整：命中 ${removedCount}/${UNUSED_UNI_SELECTORS.length}`)
}
const trimmedBuf = Buffer.from(trimmedText, 'utf8')
writeFileSync(html, trimmedBuf)
console.log(`[attach-pwa] - ${removedCount} 条未用 uni 内置样式 (${Buffer.byteLength(htmlText) - Buffer.byteLength(trimmedText)} B)`)

// 4. 生成版本号：index.html 内容哈希前 12 位。SW 用它判断是否需要整包更新，
//    内容没变就不会重复下载；内容变了（哪怕一行）就会触发一次后台更新。
//    同时合并分册清单：每册的文件名带内容哈希，改一册只换一册的 URL。
const buildVersion = createHash('sha256').update(trimmedBuf).digest('hex').slice(0, 12)
const quizManifestPath = join(ROOT, 'src', 'static', 'quiz', 'manifest.json')
if (!existsSync(quizManifestPath)) {
  fail('缺少分册清单 src/static/quiz/manifest.json，请先执行 node scripts/build-quiz-assets.mjs')
}
const quizManifest = JSON.parse(readFileSync(quizManifestPath, 'utf8'))
const swText = readFileSync(join(SRC_PWA, 'sw.js'), 'utf8')
const swVersion = (/const VERSION\s*=\s*'([^']+)'/.exec(swText) || [])[1] || 'unknown'
writeFileSync(
  join(DIST, 'version.json'),
  JSON.stringify({
    version: buildVersion,
    sw: swVersion,
    generatedAt: new Date().toISOString(),
    books: quizManifest.books
  }),
  'utf8'
)
console.log(`[attach-pwa] + version.json (${buildVersion}, sw ${swVersion}, ${Object.keys(quizManifest.books).length} 册)`)

// 5. 预压缩产物：index.html.gz / index.html.br。
//    宿主开启 gzip_static / brotli_static 时会直接下发，首屏从 4.28MB 降到约 1.06MB/0.79MB。
//    宿主不认这两个文件时它们不会被引用，不影响现有访问；设 PRECOMPRESS=0 可关闭。
if (process.env.PRECOMPRESS !== '0') {
  const gz = gzipSync(trimmedBuf, { level: 9 })
  const br = brotliCompressSync(trimmedBuf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } })
  writeFileSync(join(DIST, 'index.html.gz'), gz)
  writeFileSync(join(DIST, 'index.html.br'), br)
  console.log(`[attach-pwa] + index.html.gz (${gz.length} B)`)
  console.log(`[attach-pwa] + index.html.br (${br.length} B)`)
}

console.log(`[attach-pwa] 完成，产物：${DIST}`)
