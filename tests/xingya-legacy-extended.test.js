import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { BODY_DESIGNS, BODY_3D_IDS } from '../src/v3/legacy-body-design.js'
import { buildBodyLegacyModel } from '../src/v3/legacy-body-models.js'
import { FACE_DESIGNS, FACE_3D_IDS } from '../src/v3/legacy-face-design.js'
import { buildFaceLegacyModel } from '../src/v3/legacy-face-models.js'
import { ITEM_MAP } from '../src/v3/catalog.js'
import { WearableRig } from '../src/v3/wearables.js'

const DESIGNS = { ...BODY_DESIGNS, ...FACE_DESIGNS }
const IDS = [...BODY_3D_IDS, ...FACE_3D_IDS]

test('扩展25件均注册显式槽位、根变换和静态限制说明', () => {
  assert.equal(IDS.length, 25)
  for (const id of IDS) {
    const fit = DESIGNS[id]
    const item = ITEM_MAP.get(id)
    assert.ok(item, `${id} 未注册`)
    assert.equal(item.slot, fit.slot)
    assert.equal(item.visibility, fit.visibility)
    assert.ok(fit.caveat?.length > 12, `${id} 缺少锚点/动态限制`)
    assert.deepEqual(fit.scale, [1, 1, 1])
  }
})

test('所有扩展几何无 NaN、无效包围盒或非有限变换', () => {
  for (const id of IDS) {
    const object = id.startsWith('glove') || id.startsWith('top-') || id.startsWith('bot-') || id.startsWith('shoe-')
      ? buildBodyLegacyModel({ id })
      : buildFaceLegacyModel({ id })
    assert.ok(object, `${id} 构建失败`)
    object.updateMatrixWorld(true)
    assert.deepEqual(object.position.toArray(), DESIGNS[id].position)
    object.traverse((child) => {
      if (!child.isMesh) return
      const positions = child.geometry.attributes.position.array
      assert.ok(positions.every(Number.isFinite), `${id}/${child.name} 有非有限顶点`)
      child.geometry.computeBoundingBox()
      assert.ok(Number.isFinite(child.geometry.boundingBox.min.x), `${id}/${child.name} 包围盒无效`)
    })
    const box = new THREE.Box3().setFromObject(object)
    assert.ok(Number.isFinite(box.min.x), `${id} 世界盒无效`)
    assert.ok(box.max.y < 5, `${id} 超出头部取景`)
  }
})

test('三双鞋左右成对且鞋底 y=0，裤裙和手套保留各自识别部件', () => {
  for (const id of ['shoe-sneaker', 'shoe-boot', 'shoe-tall']) {
    const object = buildBodyLegacyModel({ id })
    const box = new THREE.Box3().setFromObject(object)
    assert.ok(Math.abs(box.min.y) < 1e-5, `${id} 鞋底未接地：${box.min.y}`)
    assert.ok(Math.abs(box.min.x + box.max.x) < 0.001, `${id} 左右不对称`)
  }
  for (const [id, part] of [
    ['bot-cargo', 'cargo-side-pocket-1'], ['bot-skirt', 'raised-pleat-0'],
    ['glove-knit', 'single-mitten-thumb'], ['glove-bracelet', 'light-blue-dangling-bead']
  ]) {
    const object = buildBodyLegacyModel({ id })
    assert.ok(object.getObjectByName(part), `${id} 缺少识别部件 ${part}`)
  }
})

test('扩展槽可逐件同槽替换、清空并释放资源', () => {
  const rig = new WearableRig()
  rig.setView('full')
  for (const id of IDS) {
    rig.applyLook({ [DESIGNS[id].slot]: id })
    assert.ok(rig.root.getObjectByName(`wear-${id}`), `${id} 未装配`)
  }
  const slots = [...new Set(IDS.map((id) => DESIGNS[id].slot))]
  rig.applyLook(Object.fromEntries(slots.map((slot) => [slot, null])))
  assert.equal(rig.root.children.length, 0)
  rig.dispose()
})
