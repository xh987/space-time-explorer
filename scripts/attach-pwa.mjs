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
import { copyFileSync, existsSync, readFileSync } from 'node:fs'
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
const htmlText = readFileSync(html, 'utf8')
for (const needle of ['serviceWorker', 'manifest.webmanifest', 'apple-touch-icon', 'theme-color']) {
  if (!htmlText.includes(needle)) fail(`index.html 未包含 ${needle}，PWA 注入可能失败`)
}
console.log('[attach-pwa] ✓ index.html 已包含 PWA 注入')
console.log(`[attach-pwa] 完成，产物：${DIST}`)
