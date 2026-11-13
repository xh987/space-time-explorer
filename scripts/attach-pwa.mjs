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
//    页面导航均为自定义，或使用默认导航但未开启搜索框/阴影/角标/透明/穿透；
//    tabBar 无 midButton、无角标；也未使用原生 button 的 cover-view、plain、size、type。
//    只改构建产物里内联的 CSS，不改 node_modules，按选择器精确删除。
const UNUSED_UNI_SELECTORS = [
  // 页面头部：搜索框、红点、选择按钮、阴影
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
  // 页面头部：透明标题与标题穿透（pages.json 未配置）
  '.uni-page-head-titlePenetrate',
  '.uni-page-head-titlePenetrate *',
  '.uni-page-head-titlePenetrate .uni-page-head-bd',
  '.uni-page-head-titlePenetrate .uni-page-head-bd *',
  '.uni-placeholder-titlePenetrate',
  '.uni-page-head-transparent .uni-page-head-btn',
  '.uni-page-head.uni-page-head-transparent .uni-page-head-ft>div',
  // tabBar：midButton、角标、badge
  '.uni-tabbar__mid',
  '.uni-tabbar__badge',
  // 原生 button 的 cover-view 包装
  'uni-button[native] .uni-button-cover-view-wrapper',
  'uni-button[native] .uni-button-cover-view-inner',
  'uni-button[plain][native] .uni-button-cover-view-inner',
  'uni-button[size=mini][native] .uni-button-cover-view-inner',
  'uni-button uni-cover-view',
  // button：项目均未使用 type/plain/size/native
  'uni-button[native]',
  'uni-button[size=mini]',
  'uni-button[size=mini][native]',
  'uni-button[plain]',
  'uni-button[plain]:after',
  'uni-button[plain][disabled]',
  'uni-button[type=default]',
  'uni-button[type=default][plain]',
  'uni-button[type=default][plain]:after',
  'uni-button[type=default][plain][disabled]',
  'uni-button[type=primary]',
  'uni-button[type=primary][plain]',
  'uni-button[type=primary][plain]:after',
  'uni-button[type=primary][plain][disabled]',
  'uni-button[type=warn]',
  'uni-button[type=warn][plain]',
  'uni-button[type=warn][plain]:after',
  'uni-button[type=warn][plain][disabled]',
  'uni-button[loading][type=default]',
  'uni-button[loading][type=default][plain]',
  'uni-button[loading][type=primary]',
  'uni-button[loading][type=primary][plain]',
  'uni-button[loading][type=warn]',
  'uni-button[loading][type=warn][plain]',
  'uni-button[loading][native]:before',
  'uni-button[disabled][type=default]',
  'uni-button[disabled][type=primary]',
  'uni-button[disabled][type=warn]',
  // button hover：项目无 plain/type，基础 .button-hover 保留
  '.button-hover[plain]',
  '.button-hover[type=default]',
  '.button-hover[type=default][plain]',
  '.button-hover[type=primary]',
  '.button-hover[type=primary][plain]',
  '.button-hover[type=warn]',
  '.button-hover[type=warn][plain]',
  // DCloud 页面阴影预加载（阴影样式已删，此预加载会发外部 CDN 请求）
  'body:after',
  '@keyframes shadow-preload',
  // 自定义导航按钮图标、标题图片、标题加载态（pages.json 均未配置）
  '.uni-page-head .uni-btn-icon',
  '.uni-page-head__title .uni-page-head__title_image',
  '.uni-page-head__title .uni-loading',
  // 自定义 tabBar 布局分支（产物中无 showlayout 生成逻辑）
  '.uni-app--showlayout+.uni-tabbar-top',
  '.uni-app--showlayout+.uni-tabbar-bottom',
  '.uni-app--showlayout+.uni-tabbar-top .uni-tabbar',
  '.uni-app--showlayout+.uni-tabbar-bottom .uni-tabbar',
  // tab 页面 + 默认导航的组合（tab 页均为自定义导航，不可达）
  '.uni-app--showtabbar uni-page-head[uni-page-head-type=default]~uni-page-wrapper',
  // text 可选择属性、scroll-view 隐藏滚动条（项目均未使用）
  'uni-text[selectable]',
  '.uni-scroll-view-scrollbar-hidden',
  '.uni-scroll-view-scrollbar-hidden::-webkit-scrollbar',
  // swiper 组件（项目未使用）
  '.uni-swiper-dot',
  '.uni-swiper-dot-active',
  '.uni-swiper-dots',
  '.uni-swiper-dots-horizontal',
  '.uni-swiper-dots-horizontal .uni-swiper-dot',
  '.uni-swiper-dots-horizontal .uni-swiper-dot:last-child',
  '.uni-swiper-dots-vertical',
  '.uni-swiper-dots-vertical .uni-swiper-dot',
  '.uni-swiper-dots-vertical .uni-swiper-dot:last-child',
  '.uni-swiper-navigation',
  '.uni-swiper-navigation-disabled',
  '.uni-swiper-navigation-hide',
  '.uni-swiper-navigation-next',
  '.uni-swiper-navigation-next svg',
  '.uni-swiper-navigation-next.uni-swiper-navigation-vertical',
  '.uni-swiper-navigation-next.uni-swiper-navigation-vertical svg',
  '.uni-swiper-navigation-prev',
  '.uni-swiper-navigation-prev svg',
  '.uni-swiper-navigation-prev.uni-swiper-navigation-vertical',
  '.uni-swiper-navigation-prev.uni-swiper-navigation-vertical svg',
  '.uni-swiper-slide-frame',
  '.uni-swiper-slides',
  '.uni-swiper-wrapper',
  'uni-swiper',
  'uni-swiper-item',
  'uni-swiper[hidden]',
  'uni-swiper-item[hidden]',
  // movable 组件（项目未使用）
  'uni-movable-area',
  'uni-movable-area[hidden]',
  'uni-movable-view',
  'uni-movable-view[hidden]',
  // scroll-view 下拉刷新（项目未使用 refresher）
  '.uni-scroll-view-refresh',
  '.uni-scroll-view-refresh__spinner',
  '.uni-scroll-view-refresh__spinner>circle',
  '.uni-scroll-view-refresh-inner',
  '.uni-scroll-view-refresher',
  '.uni-scroll-view-refresher-container',
  '@keyframes uni-scroll-view-refresh-dash',
  '@keyframes uni-scroll-view-refresh-rotate',
  // async 错误态（项目未使用）
  '.uni-async-error',
  '.uni-async-loading',
  '.uni-async-loading .uni-loading',
  // modal 可编辑输入框（项目 showModal 未使用 editable）
  '.uni-modal__textarea',
  // input/textarea 未使用的类型与状态
  '.uni-input-input[type=number]',
  '.uni-input-input[type=search]::-webkit-search-cancel-button',
  '.uni-input-input[type=search]::-webkit-search-decoration',
  '.uni-textarea-textarea:disabled'
]

// 拆分逗号选择器组（忽略括号/方括号内的逗号）
function splitSelectors(sel) {
  const parts = []
  let depth = 0
  let cur = ''
  for (const ch of sel) {
    if (ch === '(' || ch === '[') depth++
    if (ch === ')' || ch === ']') depth--
    if (ch === ',' && depth === 0) {
      parts.push(cur)
      cur = ''
    } else cur += ch
  }
  if (cur) parts.push(cur)
  return parts.map((s) => s.trim()).filter(Boolean)
}

const unusedSet = new Set(UNUSED_UNI_SELECTORS)
const hitSelectors = new Set()
let removedCount = 0

function removeUnusedSelectors(css) {
  let out = ''
  let i = 0
  let selStart = 0
  while (i < css.length) {
    if (css[i] === '{') {
      const sel = css.slice(selStart, i).trim()
      if (sel.startsWith('@media') || sel.startsWith('@supports')) {
        let depth = 1
        let j = i + 1
        while (j < css.length && depth) {
          if (css[j] === '{') depth++
          else if (css[j] === '}') depth--
          j++
        }
        const inner = removeUnusedSelectors(css.slice(i + 1, j - 1))
        if (inner) out += `${sel}{${inner}}`
        i = j
        selStart = i
        continue
      }
      let depth = 1
      let j = i + 1
      while (j < css.length && depth) {
        if (css[j] === '{') depth++
        else if (css[j] === '}') depth--
        j++
      }
      const parts = splitSelectors(sel)
      const keep = parts.filter((p) => {
        if (unusedSet.has(p)) {
          hitSelectors.add(p)
          return false
        }
        return true
      })
      if (keep.length === parts.length) out += css.slice(selStart, j)
      else {
        removedCount++
        if (keep.length) out += `${keep.join(',')}{${css.slice(i + 1, j - 1)}}`
      }
      i = j
      selStart = i
      continue
    }
    i++
  }
  return out + css.slice(selStart)
}

// 只对 <style> 内的 CSS 做清理：单文件构建把业务 JS 排在样式之前，
// 直接扫描整份 HTML 会被 JS 里的花括号带偏，导致选择器一条都匹配不到。
const styleOpen = htmlText.indexOf('<style')
const styleClose = htmlText.indexOf('</style>', styleOpen)
if (styleOpen === -1 || styleClose === -1) fail('index.html 中未找到内联样式块')
const styleContentStart = htmlText.indexOf('>', styleOpen) + 1
const styleCss = htmlText.slice(styleContentStart, styleClose)
const trimmedCss = removeUnusedSelectors(styleCss)
const trimmedText = htmlText.slice(0, styleContentStart) + trimmedCss + htmlText.slice(styleClose)
const missing = UNUSED_UNI_SELECTORS.filter((s) => !hitSelectors.has(s))
if (missing.length) {
  console.warn(`[attach-pwa] ! ${missing.length} 条规则未命中（可能版本差异）：${missing.slice(0, 5).join(' | ')}`)
}
if (removedCount === 0) fail('uni 内置样式清理未命中任何规则')
// uni.previewImage 的 H5 预览层在运行时才创建 swiper 结构，模板里没有 <swiper>，
// 上面的清理会把这些「未使用」的布局类删掉，导致预览层高度塌成 0、点开图片整屏空白。
// 预览只需要 swiper 的三条布局规则，这里按最小集合回填，避免把整套 swiper/movable 样式带回首屏。
const PREVIEW_LAYOUT_CSS =
  '.uni-swiper-wrapper{overflow:hidden;position:relative;width:100%;height:100%}' +
  '.uni-swiper-slides{position:absolute;left:0;top:0;right:0;bottom:0}' +
  '.uni-swiper-slide-frame{position:absolute;left:0;top:0;width:100%;height:100%}'
const previewPatched = trimmedText.includes('</head>')
  ? trimmedText.replace('</head>', `<style>${PREVIEW_LAYOUT_CSS}</style></head>`)
  : trimmedText
const trimmedBuf = Buffer.from(previewPatched, 'utf8')
console.log(`[attach-pwa] - ${hitSelectors.size} 条未用 uni 内置样式 (${Buffer.byteLength(htmlText) - Buffer.byteLength(trimmedText)} B)`)

// 4. 生成版本号：index.html 内容哈希前 12 位。SW 用它判断是否需要整包更新，
//    内容没变就不会重复下载；内容变了（哪怕一行）就会触发一次后台更新。
//    同时合并分册清单：每册的文件名带内容哈希，改一册只换一册的 URL。
//    版本号回填到页面里的 __SHELL_VER__：页面据此知道自己跑的是哪一版外壳，
//    与 version.json 不一致时才提示「有新版本」。
const VER_TOKEN = '__SHELL_VER__'
if (!previewPatched.includes(VER_TOKEN)) {
  fail(`index.html 缺少 ${VER_TOKEN} 占位，PWA 更新提示无法判断页面自身版本`)
}
const buildVersion = createHash('sha256').update(trimmedBuf).digest('hex').slice(0, 12)
const finalBuf = Buffer.from(previewPatched.split(VER_TOKEN).join(buildVersion), 'utf8')
writeFileSync(html, finalBuf)
console.log(`[attach-pwa] ✓ 外壳版本 ${buildVersion} 已回填 index.html`)
const quizManifestPath = join(ROOT, 'src', 'static', 'quiz', 'manifest.json')
if (!existsSync(quizManifestPath)) {
  fail('缺少分册清单 src/static/quiz/manifest.json，请先执行 node scripts/build-quiz-assets.mjs')
}
const quizManifest = JSON.parse(readFileSync(quizManifestPath, 'utf8'))
const swText = readFileSync(join(SRC_PWA, 'sw.js'), 'utf8')
const declaredSwVersion = (/const VERSION\s*=\s*'([^']+)'/.exec(swText) || [])[1] || 'unknown'
// 缓存名随构建轮转：包版本 + 外壳哈希，发一次版换一个缓存名，
// activate 才会走「旧缓存名 → 删除」，不再靠人手工改 v33。
const pkgVersion = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version
const swVersion = `v${pkgVersion}-${buildVersion.slice(0, 8)}`
const finalSwText = swText.replace(/const VERSION\s*=\s*'[^']+'/, `const VERSION = '${swVersion}'`)
writeFileSync(join(DIST, 'sw.js'), finalSwText, 'utf8')
console.log(`[attach-pwa] ✓ sw.js 缓存名 ${declaredSwVersion} → ${swVersion}`)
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
  const gz = gzipSync(finalBuf, { level: 9 })
  const br = brotliCompressSync(finalBuf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } })
  writeFileSync(join(DIST, 'index.html.gz'), gz)
  writeFileSync(join(DIST, 'index.html.br'), br)
  console.log(`[attach-pwa] + index.html.gz (${gz.length} B)`)
  console.log(`[attach-pwa] + index.html.br (${br.length} B)`)
}

console.log(`[attach-pwa] 完成，产物：${DIST}`)
