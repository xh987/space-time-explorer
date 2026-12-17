import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { LEGACY_DESIGNS, LEGACY_3D_IDS } from '../src/v3/legacy-design.js'
import { buildLegacyModel } from '../src/v3/legacy-models.js'
import { ITEM_MAP, LEGACY_3D_VISIBILITY, LEGACY_DESIGN_IDS } from '../src/v3/catalog.js'

const expected = ['glass-round', 'glass-square', 'back-pack', 'hat-cap', 'hat-graduate']

test('第一批五件使用正式旧 ID，不改价格与拥有权数据', () => {
  assert.deepEqual([...LEGACY_3D_IDS].sort(), [...expected].sort())
  for (const id of expected) {
    assert.ok(ITEM_MAP.has(id), `${id} 未进入 ITEM_MAP`)
    assert.equal(LEGACY_3D_VISIBILITY[id], LEGACY_DESIGNS[id].visibility)
    assert.deepEqual(LEGACY_DESIGNS[id].scale, [1, 1, 1])
  }
})

test('眼镜镜片中心与瞳孔线一致，上缘不压眉，镜腿止于帽兜外侧', () => {
  for (const id of ['glass-round', 'glass-square']) {
    const fit = LEGACY_DESIGNS[id]
    assert.equal(fit.position[1], 3.1)
    const object = buildLegacyModel(ITEM_MAP.get(id))
    object.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(object)
    assert.ok(box.max.y <= 3.27, `${id} 上缘压眉：${box.max.y}`)
    assert.ok(box.max.z >= 0.85)
    for (const side of [-1, 1]) {
      const hinge = object.getObjectByName(`hinge-${side}`)
      assert.ok(hinge)
      assert.equal(hinge.position.x, side * 0.433)
    }
  }
})

test('背包居中、包顶低于肩线、包底不进入地面，双肩带分别到前胸', () => {
  const fit = LEGACY_DESIGNS['back-pack']
  assert.equal(fit.position[0], 0)
  assert.equal(fit.position[2], -0.70)
  const object = buildLegacyModel(ITEM_MAP.get('back-pack'))
  object.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(object)
  const bodyBox = new THREE.Box3().setFromObject(object.getObjectByName('pack-body'))
  assert.ok(Math.abs(box.min.x + box.max.x) < 0.001)
  assert.ok(bodyBox.max.y <= 2.65)
  assert.ok(box.min.y > 0)
  for (const side of [-1, 1]) {
    const strap = object.getObjectByName(`shoulder-strap-${side}`)
    const points = strap.geometry.parameters.path.points
    assert.ok(points.at(-1).z > 1.0)
    assert.ok(points.some((point) => point.x * side > 0.45))
  }
})

test('两顶帽子都有真实出芽口，方板完整且流苏独立', () => {
  for (const id of ['hat-cap', 'hat-graduate']) {
    const object = buildLegacyModel(ITEM_MAP.get(id))
    assert.ok(object.getObjectByName(id === 'hat-cap' ? 'cap-dome-with-sprout-port' : 'graduate-dome-with-sprout-port'))
    assert.ok(LEGACY_DESIGNS[id].sproutHoleRadius > 0.15)
  }
  const graduate = buildLegacyModel(ITEM_MAP.get('hat-graduate'))
  assert.ok(graduate.getObjectByName('graduate-square-board-with-sprout-slot'))
  assert.ok(graduate.getObjectByName('graduate-tassel'))
})

test('38 件设计商品都有真实可解码的 176×176 WebP 货架图', () => {
  assert.equal(LEGACY_DESIGN_IDS.length, 38)
  for (const id of LEGACY_DESIGN_IDS) {
    const url = new URL(`../src/static/xingya-thumbs/${id}.webp`, import.meta.url)
    const buffer = readFileSync(fileURLToPath(url))
    assert.equal(buffer.toString('ascii', 0, 4), 'RIFF', `${id} 缺 RIFF 头`)
    assert.equal(buffer.toString('ascii', 8, 12), 'WEBP', `${id} 不是 WebP`)
    const chunk = buffer.toString('ascii', 12, 16)
    let width
    let height
    if (chunk === 'VP8X') {
      width = 1 + buffer.readUIntLE(24, 3)
      height = 1 + buffer.readUIntLE(27, 3)
    } else if (chunk === 'VP8 ') {
      width = buffer.readUInt16LE(26) & 0x3fff
      height = buffer.readUInt16LE(28) & 0x3fff
    } else if (chunk === 'VP8L') {
      const bits = buffer.readUInt32LE(21)
      width = (bits & 0x3fff) + 1
      height = ((bits >> 14) & 0x3fff) + 1
    }
    assert.equal(width, 176, `${id} 宽度`)
    assert.equal(height, 176, `${id} 高度`)
  }
})

test('所有第一批几何顶点有限、世界包围盒有效且不超头顶取景', () => {
  for (const id of expected) {
    const object = buildLegacyModel(ITEM_MAP.get(id))
    object.updateMatrixWorld(true)
    object.traverse((child) => {
      if (!child.isMesh) return
      const positions = child.geometry.attributes.position.array
      assert.ok(positions.every(Number.isFinite), `${id}/${child.name} 有非有限顶点`)
      child.geometry.computeBoundingBox()
      assert.ok(Number.isFinite(child.geometry.boundingBox.min.x), `${id}/${child.name} 包围盒无效`)
    })
    const box = new THREE.Box3().setFromObject(object)
    assert.ok(box.min.y >= 0)
    assert.ok(box.max.y <= 4.755, `${id} 超过头顶取景上界：${box.max.y}`)
  }
})
