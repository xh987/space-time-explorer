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

  // 网格五列，行距 12rpx，整格 206rpx = 卡 140 + 名称 6+30 + 品质 2+28
  const grid = block(page, '.collection-grid')
  assert.match(grid, /grid-template-columns:\s*repeat\(5,\s*124\.4rpx\)/)
  assert.match(grid, /row-gap:\s*12rpx/)
  const cell = block(page, '.collection-cell')
  assert.match(cell, /width:\s*124\.4rpx/)
  const name = block(page, '.collection-name')
  assert.match(name, /margin-top:\s*6rpx/)
  assert.match(name, /font-size:\s*24rpx/)
  assert.match(name, /line-height:\s*30rpx/)
  assert.match(name, /white-space:\s*nowrap/)
  assert.match(name, /overflow:\s*hidden/)
  assert.match(name, /text-overflow:\s*ellipsis/)
  const rarity = block(page, '.collection-rarity')
  assert.match(rarity, /margin-top:\s*2rpx/)
  assert.match(rarity, /font-size:\s*22rpx/)
  assert.match(rarity, /line-height:\s*28rpx/)
  assert.equal(140 + 6 + 30 + 2 + 28, 206)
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
  // 未获得统一星印：列表不渲染真实名称/编号/轮廓（解析层已保证 locked.webp），组件只给“未获得的藏品”aria
  assert.ok(small.includes("if (locked.value) return `未获得的${quality}藏品`"))
  assert.equal(/serial|item\.id|data-card-id/.test(small), false)
  // 列表模板不含 canvas / 实时查看器
  const listTemplate = page.slice(page.indexOf('class="collection-grid"'), page.indexOf('class="collection-mask"'))
  assert.equal(/canvas|live-slot|toggleLive3d|CollectionObjectImage/.test(listTemplate), false)
  // 详情大厚卡：卡体 702×620、三层纸坯厚 12rpx、圆角 32rpx、开窗 654×560、舞台 536×536
  const card = block(page, '.collection-detail-card')
  assert.match(card, /width:\s*702rpx/)
  assert.match(card, /height:\s*620rpx/)
  const face = block(page, '.cd-face')
  assert.match(face, /width:\s*702rpx/)
  assert.match(face, /height:\s*608rpx/)
  assert.match(face, /border-radius:\s*32rpx/)
  const sheet = block(page, '.cd-sheet')
  assert.match(sheet, /width:\s*702rpx/)
  assert.match(sheet, /height:\s*608rpx/)
  assert.match(sheet, /border-radius:\s*32rpx/)
  assert.ok(page.includes('v-for="sheet in 3"'))
  assert.ok(page.includes('translateY(4rpx)'))
  assert.ok(page.includes('translateY(8rpx)'))
  assert.ok(page.includes('translateY(12rpx)'))
  assert.equal(608 + 12, 620)
  const detailWindow = block(page, '.cd-window')
  assert.match(detailWindow, /width:\s*654rpx/)
  assert.match(detailWindow, /height:\s*560rpx/)
  const detailStage = block(page, '.collection-detail-img')
  assert.match(detailStage, /width:\s*536rpx/)
  assert.match(detailStage, /height:\s*536rpx/)
  // 开窗在正面上四周留 24rpx：(702-654)/2 = (608-560)/2 = 24
  assert.equal((702 - 654) / 2, 24)
  assert.equal((608 - 560) / 2, 24)
  // 保留实时开关/关闭释放、未获得统一星印；底部信息层级沿用
  assert.ok(page.includes("实时 3D（实验）"))
  assert.ok(page.includes("v-show=\"!liveReady\""))
  assert.ok(page.includes("class=\"collection-live-slot\""))
  assert.ok(page.includes('.is-locked .cd-face'))
  assert.ok(page.includes('.is-locked .cd-window'))
  assert.ok(page.includes('detail.subjectName'))
  assert.ok(page.includes('rarityLabel(detail.rarity)'))
  assert.ok(page.includes('detailExclusive'))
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
