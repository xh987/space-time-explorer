import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DESIGN_CAMERA, DESIGN_LIGHTING, DESIGN_SHADOW } from '../src/packageQuiz/collection/collection-camera.mjs'
import { resolveCollectionObject } from '../src/packageQuiz/collection/object-assets.mjs'
import { COLLECTIBLES } from '../src/data/collectibles.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIR = path.join(ROOT, 'src/packageQuiz/collection')
const page = fs.readFileSync(path.join(DIR, 'collection.vue'), 'utf8')
const viewer = fs.readFileSync(path.join(DIR, 'collection-live-viewer.js'), 'utf8')
const cache = fs.readFileSync(path.join(DIR, 'collection-glb-cache.js'), 'utf8')

test('详情实时 3D 地面投影参数：暖褐半透明柔和阴影，强度接近 768 静态渲染', () => {
  assert.equal(DESIGN_SHADOW.enabled, true)
  assert.ok(DESIGN_SHADOW.opacity >= 0.1 && DESIGN_SHADOW.opacity <= 0.22, `opacity=${DESIGN_SHADOW.opacity} 应贴近静态烘焙阴影 ~0.15`)
  const r = (DESIGN_SHADOW.color >> 16) & 0xff
  const g = (DESIGN_SHADOW.color >> 8) & 0xff
  const b = DESIGN_SHADOW.color & 0xff
  assert.ok(r > g && g > b && r < 100, '投影像素应为低亮暖褐色')
  assert.ok(DESIGN_SHADOW.mapSize >= 512 && DESIGN_SHADOW.radius >= 3, '需要足够贴图尺寸与 PCF 柔化半径')
  // 相机与灯光设计参数不因加阴影而改动
  assert.equal(DESIGN_CAMERA.fov, 35)
  assert.equal(DESIGN_CAMERA.yawDegrees, -18)
  assert.equal(DESIGN_CAMERA.pitchDegrees, 11)
  assert.deepEqual(DESIGN_LIGHTING.key.position, [-2.2, 6.5, 4.2])
})

test('实时 viewer 开启 WebGL 投影：主光投影 + PCFShadowMap + 地面 ShadowMaterial，模型全部投射', () => {
  assert.ok(viewer.includes('renderer.shadowMap.enabled = DESIGN_SHADOW.enabled'))
  assert.ok(viewer.includes('renderer.shadowMap.type = THREE.PCFShadowMap'))
  assert.ok(viewer.includes('renderer.shadowMap.autoUpdate = false'))
  assert.ok(viewer.includes('key.castShadow = true'))
  assert.ok(viewer.includes('new THREE.ShadowMaterial({'))
  assert.ok(viewer.includes('ground.receiveShadow = true'))
  assert.ok(viewer.includes('ground.visible = false'))
  assert.ok(viewer.includes('this.shadowGround = ground'))
  assert.ok(viewer.includes('node.castShadow = true'))
  assert.ok(viewer.includes('this.setupShadow(scene, box)'))
  assert.ok(viewer.includes('this.renderer.shadowMap.needsUpdate = true'))
  assert.ok(viewer.includes('this.shadowGround.material.opacity = DESIGN_SHADOW.opacity'))
  assert.ok(viewer.includes('if (this.shadowGround) this.shadowGround.visible = false'))
  // 释放：地面几何与材质随 destroy 一并销毁
  assert.ok(viewer.includes('this.shadowGround.geometry.dispose()'))
  assert.ok(viewer.includes('this.shadowGround.material.dispose()'))
  // 诊断钩子暴露阴影配置与投影像素采样，供浏览器逐项验收
  assert.ok(viewer.includes('shadow: viewer.shadowInfo ?'))
  assert.ok(viewer.includes('shadowPixels += 1'))
  assert.ok(viewer.includes('alphaAvg'))
  // 模型载入成功后、首帧渲染前完成阴影布置；未改相机位姿
  const openBlock = viewer.slice(viewer.indexOf('async open(options)'), viewer.indexOf('destroy() {'))
  assert.ok(openBlock.indexOf('this.setupShadow(scene, box)') > 0)
  assert.ok(openBlock.indexOf('this.setupShadow(scene, box)') < openBlock.indexOf('this.resize()'))
})

test('详情常开与回退：18s 网络容错，正常路径无开关/无 2D 对照，失败或超时才回退静态 768', () => {
  assert.ok(page.includes('const LIVE_3D_TIMEOUT_MS = 18000'))
  assert.ok(page.includes('fetchTimeoutMs: LIVE_3D_TIMEOUT_MS'))
  assert.ok(page.includes('timeoutMs: LIVE_3D_TIMEOUT_MS'))
  assert.equal(page.includes('timeoutMs: 4000'), false)
  assert.equal(page.includes('fetchTimeoutMs: 4000'), false)
  assert.ok(viewer.includes('options.fetchTimeoutMs || 18000'))
  assert.ok(viewer.includes('timeoutMs = 18000'))
  assert.ok(cache.includes('timeoutMs = 18000'))
  // 常开：无实验开关、无 2D 对照；静态图只作占位/回退
  assert.equal(page.includes('实时 3D（实验）'), false)
  assert.equal(page.includes('collection-live-toggle'), false)
  assert.equal(/toggleLive3d|2D\/3D|2D 对照|data-object-view/.test(page), false)
  assert.ok(page.includes('v-show="!liveReady"'))
  assert.ok(page.includes('const detailLiveEligible = computed(() => H5 && !!(detailVisual.value && detailVisual.value.liveEligible && detailVisual.value.glbUrl))'))
  assert.ok(page.includes('onFallback: fallbackToStatic'))
  assert.ok(page.includes("onContextLost: () => fallbackToStatic('context-lost')"))
  assert.ok(page.includes('if (ok && detail.value && detail.value.id === itemId)'))
  // 静态图仍是原 768 渲染（含烘焙投影），未被替换为无阴影版本
  const his001 = COLLECTIBLES.find((item) => item.id === 'his-001')
  const detail = resolveCollectionObject({ item: his001, owned: true, context: 'detail', root: '/static/collection-3d/v1.1' })
  assert.equal(detail.src, '/static/collection-3d/v1.1/images/detail-768/his-001.webp')
  assert.equal(detail.imageWidth, 768)
  const staticFile = path.join(ROOT, 'src/static/collection-3d/v1.1/images/detail-768/his-001.webp')
  assert.ok(fs.existsSync(staticFile), '原 768 静态图必须保留')
})
