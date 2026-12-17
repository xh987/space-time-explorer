import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { ITEM_MAP } from '../src/v3/catalog.js'
import { WearableRig, buildWearable, outfitColor } from '../src/v3/wearables.js'
import { EXACT_MODEL_IDS } from '../src/v3/item-mapping.js'

test('P1 九件均创建独立 3D 模型并包含原商品 ID', () => {
  for (const id of EXACT_MODEL_IDS) {
    const item = ITEM_MAP.get(id)
    const object = buildWearable(item)
    assert.equal(object.name, `wear-${id}`)
    assert.ok(object.children.length > 0, id)
    let meshes = 0
    object.traverse((child) => { if (child.isMesh) meshes += 1 })
    assert.ok(meshes >= 2, `${id} 应有可辨识的多个部件`)
  }
})

test('长袍和夹克使用各自颜色', () => {
  assert.equal(outfitColor('top-robe'), '#7661b8')
  assert.equal(outfitColor('top-jacket'), '#d67b50')
})

test('精确 ID 同槽替换只保留当前模型，卸下后对象被移除', () => {
  const rig = new WearableRig()
  rig.applyLook({ headwear: 'crown-cards' })
  const crown = rig.root.getObjectByName('wear-crown-cards')
  assert.ok(crown)
  rig.applyLook({ headwear: 'crown-atlas' })
  assert.equal(rig.root.getObjectByName('wear-crown-cards'), undefined)
  assert.ok(rig.root.getObjectByName('wear-crown-atlas'))
  rig.applyLook({ headwear: undefined })
  assert.equal(rig.root.children.length, 0)
  rig.dispose()
})

test('重复刷新复用未改变的 P1 配件，dispose 释放几何与材质', () => {
  const rig = new WearableRig()
  rig.applyLook({ back: 'back-halo', top: 'top-robe' })
  const halo = rig.root.getObjectByName('wear-back-halo')
  const geometries = new Set()
  const materials = new Set()
  halo.traverse((child) => {
    if (!child.isMesh) return
    geometries.add(child.geometry)
    const list = Array.isArray(child.material) ? child.material : [child.material]
    list.forEach((mat) => materials.add(mat))
  })
  const disposedGeometries = new Set()
  const disposedMaterials = new Set()
  for (const geometry of geometries) geometry.addEventListener('dispose', () => disposedGeometries.add(geometry))
  for (const material of materials) material.addEventListener('dispose', () => disposedMaterials.add(material))
  rig.applyLook({ back: 'back-halo', top: 'top-robe', mood: 'happy' })
  assert.equal(rig.root.getObjectByName('wear-back-halo'), halo)
  rig.dispose()
  assert.deepEqual(disposedGeometries, geometries)
  assert.deepEqual(disposedMaterials, materials)
})

test('三档取景正确隐藏半身和全身配件', () => {
  const rig = new WearableRig()
  rig.applyLook({ headwear: 'crown-cards', glasses: 'glass-star', top: 'top-robe', back: 'back-cape', tool: 'history-scroll' })
  rig.setView('head')
  assert.equal(rig.root.getObjectByName('wear-crown-cards').visible, true)
  assert.equal(rig.root.getObjectByName('wear-glass-star').visible, true)
  assert.equal(rig.root.getObjectByName('wear-top-robe').visible, false)
  rig.setView('bust')
  assert.equal(rig.root.getObjectByName('wear-top-robe').visible, true)
})
