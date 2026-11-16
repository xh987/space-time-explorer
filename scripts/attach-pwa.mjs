#!/usr/bin/env node
/**
 * attach-pwa.mjs — 构建后把 PWA 必需文件放到产物根目录，并生成版本清单
 *
 * 为什么需要这一步：
 * - sw.js 必须位于站点根目录，Service Worker 的默认 scope 才是全站
 * - manifest.webmanifest 放根目录，start_url/scope 才能用 "./" 覆盖整个应用
 * - 图标由 uni-app 从 src/static 原样拷贝到 dist/static，无需再处理
 * - 多 chunk 产物下「外壳」不再只有 index.html：入口 JS/CSS 与各页面 chunk
 *   都必须能被 SW 预缓存，离线才能打开。版本号因此改为「产物清单哈希」，
 *   任何一个 chunk 变化都会让版本号变化。
 *
 * 用法（由 package.json 的 build:h5 自动调用）：
 *   node scripts/attach-pwa.mjs
 */
import { copyFileSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SRC_PWA = join(ROOT, 'src', 'static', 'pwa')
const DIST = join(ROOT, 'dist', 'build', 'h5')
const DIST_ASSETS = join(DIST, 'assets')

const ROOT_FILES = ['sw.js', 'manifest.webmanifest']

function fail(msg) {
  console.error(`[attach-pwa] ✗ ${msg}`)
  process.exit(1)
}

if (!existsSync(DIST)) fail(`产物目录不存在：${DIST}，请先执行 uni build`)
if (!existsSync(DIST_ASSETS)) fail(`产物中缺少 assets 目录：${DIST_ASSETS}（多 chunk 构建未生效？）`)

// 检索/关联索引的预压缩变体由 build-quiz-assets.mjs 生成，uni build 原样拷进 dist。
// 绕过 build-quiz-assets（例如只跑 uni build）时它们会缺席或为空，线上就会退回明文下发且无提示。
// 这里在部署前直接拦住；build:h5 / publish:prep 的链路里该脚本一定先跑，正常构建不会命中。
const REQUIRED_PRECOMPRESSED = [
  'static/search/kp-index.json.gz',
  'static/search/kp-index.json.br',
  'static/graph/atlas-graph.json.gz',
  'static/graph/atlas-graph.json.br'
]
const missingPrecompressed = REQUIRED_PRECOMPRESSED.filter((rel) => {
  const p = join(DIST, rel)
  try {
    return !existsSync(p) || statSync(p).size === 0
  } catch (e) {
    return true
  }
})
if (missingPrecompressed.length) {
  fail(
    `缺少预压缩产物（应由 build-quiz-assets 生成，缺失或为空）：${missingPrecompressed.map((rel) => join(DIST, rel)).join('；')}。` +
    '请执行 npm run build:h5（或先 node scripts/build-quiz-assets.mjs）后重试。'
  )
}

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

// 2.5 清掉 uni 从 src/static 原样拷来的 SW 模板副本。
//     src/static/pwa/sw.js 是未注入的模板（BUILD_ASSETS 为空、VERSION 为手写值），
//     若被误注册会以空清单接管并清掉离线包；真实 SW 只保留根目录 sw.js 一份。
//     static/pwa/ 下的四个图标仍在用，只删这一个文件。
const straySw = join(DIST, 'static', 'pwa', 'sw.js')
if (existsSync(straySw)) {
  rmSync(straySw)
  console.log('[attach-pwa] - static/pwa/sw.js（模板副本）')
}

// 3. 校验 index.html 已注入 PWA 脚本与 meta
const html = join(DIST, 'index.html')
const htmlBuf = readFileSync(html)
const htmlText = htmlBuf.toString('utf8')
for (const needle of ['serviceWorker', 'manifest.webmanifest', 'apple-touch-icon', 'theme-color']) {
  if (!htmlText.includes(needle)) fail(`index.html 未包含 ${needle}，PWA 注入可能失败`)
}
console.log('[attach-pwa] ✓ index.html 已包含 PWA 注入')

// 4. 清理未使用的 uni 内置样式
//    页面导航均为自定义，或使用默认导航但未开启搜索框/阴影/角标/透明/穿透；
//    tabBar 无 midButton、无角标；也未使用原生 button 的 cover-view、plain、size、type。
//    多 chunk 后 uni 内置样式被拆到 assets/*.css（uni.*.css 与入口 index-*.css 各占一部分），
//    因此按文件逐个清理，只保留确实命中的规则。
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

function removeUnusedSelectors(css) {
  let out = ''
  let i = 0
  let selStart = 0
  let removed = 0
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
        out += `${sel}{${inner.css}}`
        removed += inner.removed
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
        removed++
        if (keep.length) out += `${keep.join(',')}{${css.slice(i + 1, j - 1)}}`
      }
      i = j
      selStart = i
      continue
    }
    i++
  }
  return { css: out + css.slice(selStart), removed }
}

// uni.previewImage 的 H5 预览层在运行时才创建 swiper 结构，模板里没有 <swiper>，
// 上面的清理会把这些「未使用」的布局类删掉，导致预览层高度塌成 0、点开图片整屏空白。
// 预览只需要 swiper 的三条布局规则，这里按最小集合回填，避免把整套 swiper/movable 样式带回首屏。
const PREVIEW_LAYOUT_CSS =
  '.uni-swiper-wrapper{overflow:hidden;position:relative;width:100%;height:100%}' +
  '.uni-swiper-slides{position:absolute;left:0;top:0;right:0;bottom:0}' +
  '.uni-swiper-slide-frame{position:absolute;left:0;top:0;width:100%;height:100%}'

const cssFiles = readdirSync(DIST_ASSETS)
  .filter((f) => f.endsWith('.css'))
  .sort()
let trimmedTotal = 0
let previewTarget = ''
for (const name of cssFiles) {
  const p = join(DIST_ASSETS, name)
  const before = readFileSync(p, 'utf8')
  const { css, removed } = removeUnusedSelectors(before)
  if (!removed) continue
  const patched = css.includes('.uni-swiper-wrapper') ? css : css + PREVIEW_LAYOUT_CSS
  if (!css.includes('.uni-swiper-wrapper') && before.includes('.uni-swiper-wrapper')) previewTarget = name
  writeFileSync(p, patched, 'utf8')
  trimmedTotal += removed
  console.log(`[attach-pwa] - ${name} 清理 ${removed} 条（${Buffer.byteLength(before) - Buffer.byteLength(patched)} B）`)
}
const missing = UNUSED_UNI_SELECTORS.filter((s) => !hitSelectors.has(s))
if (missing.length) {
  console.warn(`[attach-pwa] ! ${missing.length} 条规则未命中（可能版本差异）：${missing.slice(0, 5).join(' | ')}`)
}
if (trimmedTotal === 0) fail('uni 内置样式清理未命中任何规则')
if (previewTarget) console.log(`[attach-pwa] ✓ 预览层布局回填到 ${previewTarget}`)

// 5. 版本号 = 产物清单哈希
//    多 chunk 后单个 index.html 已不能代表整包：页面 chunk 变了但 HTML 不变的情况会漏更新。
//    这里对「index.html + assets 下全部 js/css」的路径与内容哈希做一次总哈希，
//    任何一个 chunk 变化都会改变版本号。
//    版本号回填到页面里的 __SHELL_VER__：页面据此知道自己跑的是哪一版外壳，
//    与 version.json 不一致时才提示「有新版本」。
const VER_TOKEN = '__SHELL_VER__'
if (!htmlText.includes(VER_TOKEN)) {
  fail(`index.html 缺少 ${VER_TOKEN} 占位，PWA 更新提示无法判断页面自身版本`)
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
const assetFiles = readdirSync(DIST_ASSETS)
  .filter((f) => /\.(js|css)$/.test(f))
  .sort()
if (!assetFiles.length) fail('assets 目录下没有任何 js/css，多 chunk 构建可能失败')

// 固定名静态素材（图片/字体）在 SW 里同样走 cacheFirst，URL 不带内容哈希。
// 只改素材、不动 js/css 时，版本号若不变，老用户的图片会永久停在旧缓存。
// 这里把它们的「路径 + 内容哈希」并入版本号；只算内容、不算 mtime，
// 素材不变则版本号不变，不会让每次构建都触发全量重下。
const STATIC_BINARY = /\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf)$/i
const staticAssetFiles = []
function collectStaticAssets(dir) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name)
    if (ent.isDirectory()) collectStaticAssets(p)
    else if (ent.isFile() && STATIC_BINARY.test(ent.name)) staticAssetFiles.push(p)
  }
}
const distStatic = join(DIST, 'static')
if (existsSync(distStatic)) collectStaticAssets(distStatic)
staticAssetFiles.sort()

// index.html 参与哈希时用固定占位代替版本号，避免「哈希包含自身」的循环
const lines = [
  `index.html:${sha256(htmlBuf)}`,
  ...assetFiles.map((f) => `assets/${f}:${sha256(readFileSync(join(DIST_ASSETS, f)))}`),
  ...staticAssetFiles.map((p) => `${relative(DIST, p).split(sep).join('/')}:${sha256(readFileSync(p))}`)
]
const buildVersion = sha256(lines.join('\n')).slice(0, 12)
const finalText = htmlText.split(VER_TOKEN).join(buildVersion)
const finalBuf = Buffer.from(finalText, 'utf8')
writeFileSync(html, finalBuf)
console.log(`[attach-pwa] ✓ 外壳版本 ${buildVersion} 已回填 index.html（清单 ${assetFiles.length} 个 assets + ${staticAssetFiles.length} 个静态素材）`)

// 入口资源：index.html 里 <script type="module"> 与 <link rel="stylesheet"> 指向的文件，
// 写入 version.json 便于排查「首屏到底加载了什么」，SW 侧按 assets 全量预缓存。
const entryJs = (/<script[^>]+type="module"[^>]+src="\.\/([^"]+)"/.exec(htmlText) || [])[1] || ''
const entryCss = [...htmlText.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="\.\/([^"]+)"/g)].map((m) => m[1])
if (!entryJs) fail('index.html 中未找到入口 module 脚本')
console.log(`[attach-pwa] ✓ 入口 ${entryJs}${entryCss.length ? ` + ${entryCss.join(', ')}` : ''}`)

// 6. 分册清单与 sw.js
const quizManifestPath = join(ROOT, 'src', 'static', 'quiz', 'manifest.json')
if (!existsSync(quizManifestPath)) {
  fail('缺少分册清单 src/static/quiz/manifest.json，请先执行 node scripts/build-quiz-assets.mjs')
}
const quizManifest = JSON.parse(readFileSync(quizManifestPath, 'utf8'))
const swText = readFileSync(join(SRC_PWA, 'sw.js'), 'utf8')
const declaredSwVersion = (/const VERSION\s*=\s*'([^']+)'/.exec(swText) || [])[1] || 'unknown'
// 缓存名随构建轮转：包版本 + 清单哈希，发一次版换一个缓存名，
// activate 才会走「旧缓存名 → 删除」，不再靠人手工改 v33。
const pkgVersion = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version
const swVersion = `v${pkgVersion}-${buildVersion.slice(0, 8)}`
// 预缓存清单直接内联进 sw.js：安装阶段不必再拉 version.json，
// 断网/弱网时也不会因为清单请求失败而漏缓存。
const assetArrayLiteral = `[\n${assetFiles.map((f) => `  'assets/${f}'`).join(',\n')}\n]`
if (!swText.includes('const BUILD_ASSETS = []')) fail('sw.js 缺少 BUILD_ASSETS 占位')
const finalSwText = swText
  .replace(/const VERSION\s*=\s*'[^']+'/, `const VERSION = '${swVersion}'`)
  .replace('const BUILD_ASSETS = []', `const BUILD_ASSETS = ${assetArrayLiteral}`)
writeFileSync(join(DIST, 'sw.js'), finalSwText, 'utf8')
console.log(`[attach-pwa] ✓ sw.js 缓存名 ${declaredSwVersion} → ${swVersion}，预缓存 ${assetFiles.length} 个 assets`)
writeFileSync(
  join(DIST, 'version.json'),
  JSON.stringify({
    version: buildVersion,
    sw: swVersion,
    generatedAt: new Date().toISOString(),
    entry: { js: entryJs, css: entryCss },
    assets: assetFiles.map((f) => `assets/${f}`),
    books: quizManifest.books
  }),
  'utf8'
)
console.log(`[attach-pwa] + version.json (${buildVersion}, sw ${swVersion}, ${Object.keys(quizManifest.books).length} 册)`)

// 7. 预压缩产物：index.html + assets 下的 js/css 各生成 .gz/.br。
//    宿主开启 gzip_static / brotli_static 时会直接下发，首屏与页面 chunk 都省一次压缩。
//    宿主不认这两个文件时它们不会被引用，不影响现有访问；设 PRECOMPRESS=0 可关闭。
if (process.env.PRECOMPRESS !== '0') {
  const targets = [html, ...assetFiles.map((f) => join(DIST_ASSETS, f))]
  let gzTotal = 0
  let brTotal = 0
  for (const p of targets) {
    const buf = readFileSync(p)
    const gz = gzipSync(buf, { level: 9 })
    const br = brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } })
    writeFileSync(p + '.gz', gz)
    writeFileSync(p + '.br', br)
    gzTotal += gz.length
    brTotal += br.length
  }
  console.log(`[attach-pwa] + ${targets.length} 组 .gz/.br（gzip 合计 ${gzTotal} B / br 合计 ${brTotal} B）`)
}

console.log(`[attach-pwa] 完成，产物：${DIST}`)
