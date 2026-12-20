import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIR = path.join(ROOT, 'src/packageQuiz/collection')
const page = fs.readFileSync(path.join(DIR, 'collection.vue'), 'utf8')
const small = fs.readFileSync(path.join(DIR, 'CollectibleSmallCard.vue'), 'utf8')
const objectImage = fs.readFileSync(path.join(DIR, 'CollectionObjectImage.vue'), 'utf8')
const viewer = fs.readFileSync(path.join(DIR, 'collection-live-viewer.js'), 'utf8')

function block(source, selector) {
  const start = source.indexOf(`${selector} {`)
  assert.ok(start >= 0, `缺少样式块 ${selector}`)
  const end = source.indexOf('}', start)
  return source.slice(start, end)
}

test('列表小厚卡规格：五列 124.4rpx、正面 136 / 含厚 140rpx、开窗 108.4×112、三层纸坯 4rpx、圆角 15/10', () => {
  const card = block(small, '.small-card')
  assert.match(card, /width:\s*124\.4rpx/)
  assert.match(card, /height:\s*140rpx/)
  assert.match(card, /width:\s*124\.4rpx/)

  const face = block(small, '.sc-face')
  assert.match(face, /width:\s*124\.4rpx/)
  assert.match(face, /height:\s*136rpx/)
  assert.match(face, /border-radius:\s*15rpx/)

  const sheet = block(small, '.sc-sheet')
  assert.match(sheet, /width:\s*124\.4rpx/)
  assert.match(sheet, /height:\s*136rpx/)
  assert.match(sheet, /border-radius:\s*15rpx/)
  assert.ok(small.includes('v-for="sheet in 3"'))
  assert.ok(small.includes('translateY(1.33rpx)'))
  assert.ok(small.includes('translateY(2.67rpx)'))
  assert.ok(small.includes('translateY(4rpx)'))
  // 三层纸坯总厚度 4rpx（最底层偏移 4rpx）
  const offsets = [...small.matchAll(/translateY\(([\d.]+)rpx\)/g)].map((m) => Number(m[1]))
  assert.deepEqual(offsets, [1.33, 2.67, 4])
  assert.equal(offsets.at(-1), 4)

  const win = block(small, '.sc-window')
  assert.match(win, /width:\s*108\.4rpx/)
  assert.match(win, /height:\s*112rpx/)
  assert.match(win, /border-radius:\s*10rpx/)

  // 网格五列；K03：行距 20rpx（10–12px），名称 12px/16px #3D3F45，稀有度 11px/14px #6F726C
  const grid = block(page, '.collection-grid')
  assert.match(grid, /grid-template-columns:\s*repeat\(5,\s*124\.4rpx\)/)
  assert.match(grid, /row-gap:\s*20rpx/)
  const cell = block(page, '.collection-cell')
  assert.match(cell, /width:\s*124\.4rpx/)
  const name = block(page, '.collection-name')
  assert.match(name, /margin-top:\s*2px/)
  assert.match(name, /font-size:\s*12px/)
  assert.match(name, /line-height:\s*16px/)
  assert.match(name, /color:\s*#3D3F45/)
  assert.match(name, /white-space:\s*nowrap/)
  assert.match(name, /overflow:\s*hidden/)
  assert.match(name, /text-overflow:\s*ellipsis/)
  const rarity = block(page, '.collection-rarity')
  assert.match(rarity, /margin-top:\s*1px/)
  assert.match(rarity, /font-size:\s*11px/)
  assert.match(rarity, /line-height:\s*14px/)
  assert.match(rarity, /color:\s*#6F726C/)
  assert.ok(page.includes('.collection-cell.is-locked .collection-name'))
  assert.ok(page.includes('color: #7D807D'))
})

test('列表去掉大卡区域与残留；网格只用 list 256 图并按需懒加载；未获得统一星印不泄露', () => {
  assert.equal(page.includes('collection-showcase'), false)
  assert.equal(page.includes('CollectibleCard'), false)
  assert.equal(page.includes('showcase-grid'), false)
  assert.equal(page.includes('collection-thumb'), false)
  assert.equal(page.includes('collection-frag'), false)
  assert.equal(page.includes('collection-lock'), false)
  assert.ok(page.includes('CollectibleSmallCard'))
  assert.ok(small.includes('context="list"'))
  assert.ok(small.includes(':lazy-load="true"'))
  assert.ok(objectImage.includes(':lazy-load="context === \'list\' && lazyLoad"'))
  assert.ok(objectImage.includes('IntersectionObserver'))
  assert.ok(objectImage.includes('rootMargin'))
  // beta.14 K02：未获得卡不暴露稀有度/名称；读屏只给统一的“未获得的藏品”
  assert.ok(small.includes("if (locked.value) return '未获得的藏品'"))
  assert.equal(/serial|item\.id|data-card-id/.test(small), false)
  // K02：未获得卡不渲染 CollectionObjectImage，只留带学科色的空白卡背
  assert.ok(small.includes('v-if="!locked"'))
  assert.ok(small.includes('class="sc-window" :class="{ \'is-blank\': locked }"'))
  // K02：网格第二行未获得时不再显示稀有度，只显示专属残片进度
  assert.ok(page.includes("'专属残片 ' + exclusiveCount(item)"))
  // 列表模板不含 canvas / 实时查看器
  const listTemplate = page.slice(page.indexOf('class="collection-grid"'), page.indexOf('class="collection-mask"'))
  assert.equal(/canvas|live-slot|toggleLive3d|collection-live-toggle|CollectionObjectImage/.test(listTemplate), false)
  // 详情卡 beta.14 K04：外层收紧到 456×668rpx，正面展示（不再 7°/-22° 倾斜），卡面 440×640rpx 不变
  const detail = block(page, '.collection-detail')
  assert.match(detail, /width:\s*596rpx/)
  assert.match(detail, /overflow-y:\s*auto/)
  const cardOuter = block(page, '.collection-detail-card')
  assert.match(cardOuter, /width:\s*456rpx/)
  assert.match(cardOuter, /height:\s*668rpx/)
  const scene = block(page, '.cd-scene')
  assert.match(scene, /perspective:\s*2500rpx/)
  assert.match(scene, /perspective-origin:\s*50% 50%/)
  const rotor = block(page, '.cd-rotor')
  assert.match(rotor, /width:\s*440rpx/)
  assert.match(rotor, /height:\s*640rpx/)
  assert.match(rotor, /margin-left:\s*-220rpx/)
  assert.match(rotor, /transform-style:\s*preserve-3d/)
  assert.match(rotor, /transform:\s*rotateX\(0deg\) rotateY\(0deg\) rotateZ\(0deg\)/)
  const face = block(page, '.cd-face')
  assert.match(face, /width:\s*440rpx/)
  assert.match(face, /height:\s*640rpx/)
  assert.match(face, /border-radius:\s*40rpx/)
  assert.match(face, /border:\s*2rpx solid rgba\(91,\s*72,\s*45,\s*0\.25\)/)
  // 8 层纸坯：每层 X +1.14rpx、Y +1.58rpx、Z −1.88rpx；8×1.88 + 正面 1.76 ≈ 16rpx
  const sheet = block(page, '.cd-sheet')
  assert.match(sheet, /width:\s*440rpx/)
  assert.match(sheet, /height:\s*640rpx/)
  assert.match(sheet, /border-radius:\s*40rpx/)
  assert.match(sheet, /border:\s*2rpx solid rgba\(86,\s*67,\s*40,\s*0\.18\)/)
  assert.ok(sheet.includes('translate3d(calc(var(--i) * 1.14rpx), calc(var(--i) * 1.58rpx), calc(var(--i) * -1.88rpx))'))
  assert.ok(page.includes('v-for="sheet in 8"'))
  assert.ok(page.includes(':style="{ \'--i\': sheet }"'))
  assert.equal(Math.round(8 * 1.88 * 100) / 100, 15.04)
  assert.ok(15.04 + 1.76 >= 16)
  // 开窗 386×324rpx、圆角 21rpx（左右各留 27rpx）+ v1.1 预编译开窗材质
  const detailWindow = block(page, '.cd-window')
  assert.match(detailWindow, /width:\s*386rpx/)
  assert.match(detailWindow, /height:\s*324rpx/)
  assert.match(detailWindow, /border-radius:\s*21rpx/)
  assert.match(detailWindow, /var\(--subject-line\)/)
  assert.match(detailWindow, /var\(--subject-win-1\)/)
  assert.match(detailWindow, /var\(--subject-win-2\)/)
  assert.equal((440 - 386) / 2, 27)
  const lockedWindow = page.slice(page.indexOf('.is-locked .cd-window {'))
  assert.match(lockedWindow, /radial-gradient\(circle at 50% 42%, #e7e3db, #d5d0c6\)/)
  assert.ok(page.includes('.is-locked .cd-face'))
  assert.ok(page.includes('.is-locked .collection-detail-img .collection-object-image'))
  // beta.14 K05：3D 舞台 248×248rpx，768 静态图与 canvas 同尺寸
  const detailStage = block(page, '.collection-detail-img')
  assert.match(detailStage, /width:\s*248rpx/)
  assert.match(detailStage, /height:\s*248rpx/)
  // 名称单行省略；K04 名称 20px，卡内文字不小于 11px（X01 最小辅助字号）
  const detailName = block(page, '.cd-name')
  assert.match(detailName, /white-space:\s*nowrap/)
  assert.match(detailName, /overflow:\s*hidden/)
  assert.match(detailName, /text-overflow:\s*ellipsis/)
  assert.match(detailName, /font-size:\s*20px/)
  const cardCss = page.slice(page.indexOf('.collection-detail-card {'), page.indexOf('.collection-live-slot {'))
  const cardFontSizes = [...cardCss.matchAll(/font-size:\s*([\d.]+)(rpx|px)/g)].map((m) => {
    const value = Number(m[1])
    return m[2] === 'rpx' ? value * 0.5 : value
  })
  assert.ok(cardFontSizes.length >= 5, `卡内字号数量不足: ${cardFontSizes}`)
  assert.ok(cardFontSizes.every((n) => n >= 11), `卡内存在小于 11px 的字号: ${cardFontSizes.filter((n) => n < 11)}`)
  // 正式端预编译固定颜色，不使用 color-mix()
  assert.equal(/color-mix\(/.test(page), false)
  // 旧 702×620 大厚卡规格已移除
  assert.equal(page.includes('width: 702rpx'), false)
  assert.equal(page.includes('654rpx'), false)
  assert.equal(page.includes('536rpx'), false)
  // 卡内放学科/稀有度、名称、编号；卡下保留简介/残片/兑换/实时开关
  const template = page.slice(page.indexOf('<template>'), page.indexOf('<script setup>'))
  assert.ok(template.includes('detail.subjectName'))
  assert.ok(template.includes('rarityLabel(detail.rarity)'))
  assert.ok(template.includes('detail.name'))
  assert.ok(template.includes('NO. {{ String(detail.id || \'\').toUpperCase() }}'))
  // beta.14 K02：未获得详情不再用 NO. ?????? 模拟编号
  assert.equal(template.includes("'NO. ??????'"), false)
  assert.ok(template.includes('v-if="isOwned(detail.id)" class="cd-serial" aria-hidden="true"'))
  assert.ok(page.includes('detailExclusive'))
  assert.ok(page.includes('collection-detail-intro'))
  assert.ok(page.includes('collection-detail-frags'))
  assert.ok(page.includes('collection-detail-actions'))
  // 详情实时 3D 常开（无实验开关）：静态图仅作加载中/失败占位，保留未获得统一星印
  assert.equal(page.includes('实时 3D（实验）'), false)
  assert.equal(page.includes('collection-live-toggle'), false)
  assert.equal(page.includes('toggleLive3d'), false)
  assert.ok(page.includes("v-show=\"!liveReady\""))
  assert.ok(page.includes("class=\"collection-live-slot\""))
  // 卡下不再重复名称/元信息
  assert.equal(page.includes('collection-detail-name'), false)
  assert.equal(page.includes('collection-detail-meta'), false)
})

test('详情实时 3D 画布尺寸修复：动态 canvas 内联铺满 + 按类名深选择器，不再依赖 uni-canvas', () => {
  assert.ok(viewer.includes("canvas.style.display = 'block'"))
  assert.ok(viewer.includes("canvas.style.width = '100%'"))
  assert.ok(viewer.includes("canvas.style.height = '100%'"))
  assert.ok(viewer.includes("canvas.style.pointerEvents = 'none'"))
  assert.ok(page.includes(':deep(.collection-object-canvas)'))
  assert.equal(/\.collection-live-slot\s*:deep\(canvas\)/.test(page), false)
  // 诊断/断言钩子：canvas 尺寸、相机、模型包围盒、NDC 范围、像素采样
  assert.ok(viewer.includes('__collection3dDebug'))
  assert.ok(viewer.includes('__collection3dSample'))
  assert.ok(viewer.includes('new THREE.Box3().setFromObject(scene)'))
  assert.ok(viewer.includes('modelBounds'))
  assert.ok(viewer.includes('ndc'))
})

test('详情实时 3D 常开：自动加载、竞态作废、关闭/切换/隐藏释放、失败回退静态', () => {
  // 打开/切换藏品自动触发；仅 H5 + 已拥有 + 有映射 GLB 才有资格
  assert.ok(page.includes('const startLive3d = async (itemId) =>'))
  assert.ok(page.includes("if (!detail.value || detail.value.id !== itemId || !detailLiveEligible.value) return"))
  assert.ok(page.includes('const detailLiveEligible = computed(() => H5 && !!(detailVisual.value && detailVisual.value.liveEligible && detailVisual.value.glbUrl))'))
  assert.ok(page.includes("watch(() => (detail.value ? detail.value.id : ''), (id) => {"))
  assert.ok(page.includes('if (id) startLive3d(id)'))
  // 竞态：每次发起/释放递增序号，异步回来校验序号与当前藏品 id
  assert.ok(page.includes('const requestId = ++liveRequestSeq'))
  assert.ok(page.includes('if (requestId !== liveRequestSeq || !detail.value || detail.value.id !== itemId) return'))
  assert.ok(page.includes('liveRequestSeq += 1'))
  assert.ok(page.includes('if (requestId !== liveRequestSeq) return'))
  // 关闭弹层 / 页面隐藏 / 卸载释放 canvas 与上下文
  assert.ok(page.includes('const closeDetail = () => {\n  closeLiveViewer()\n  exchangeMode.value = \'\'\n  detail.value = null\n}'))
  assert.ok(page.includes('onHide(() => {\n  closeDetail()\n})'))
  assert.ok(page.includes('closeDetail()\n})'))
  assert.ok(page.includes('destroySharedCollectionViewer'))
  // 失败/超时回退：保留静态图（liveReady=false），释放 viewer
  assert.ok(page.includes('onFallback: fallbackToStatic'))
  assert.ok(page.includes("onContextLost: () => fallbackToStatic('context-lost')"))
  assert.ok(page.includes("console.info('[collection3d] static fallback', reason)"))
  assert.ok(page.includes('// GLB 加载失败/超时：保留静态图占位，释放 canvas 与上下文'))
  // 768 静态图仅在加载中/失败时显示
  assert.ok(page.includes('v-show="!liveReady"'))
  // 常开后不存在开关状态/文案
  assert.equal(page.includes('live3d = ref'), false)
  assert.equal(page.includes('toggleLive3d'), false)
  assert.equal(page.includes('collection-live-toggle'), false)
})
