import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { ITEM_MAP } from '../src/v3/catalog.js'
import { WearableRig, buildWearable, outfitColor } from '../src/v3/wearables.js'
import { P1_MODEL_IDS } from '../src/v3/item-mapping.js'

test('P1 九件均创建独立 3D 模型并包含原商品 ID', () => {
  for (const id of P1_MODEL_IDS) {
    const item = ITEM_MAP.get(id)
    const object = buildWearable(item)
    assert.equal(object.name, `wear-${id}`)
    assert.ok(object.children.length > 0, id)
    let meshes = 0
    object.traverse((child) => { if (child.isMesh) meshes += 1 })
    assert.ok(meshes >= 2, `${id} 应有可辨识的多个部件`)
  }
})

test('五学科 30 件商品均有独立模型，名称、槽位和取景级别完整', () => {
  const themeIds = [
    'history-cap', 'history-glasses', 'history-robe', 'history-scrollpack', 'history-scroll', 'history-badge',
    'geography-hat', 'geography-glasses', 'geography-jacket', 'geography-backpack', 'geography-compass', 'geography-badge',
    'morality-beret', 'morality-glasses', 'morality-vest', 'morality-satchel', 'morality-book', 'morality-badge',
    'biology-leafhat', 'biology-goggles', 'biology-coat', 'biology-leafpack', 'biology-lens', 'biology-badge',
    'chemistry-beret', 'chemistry-goggles', 'chemistry-robe', 'chemistry-flaskpack', 'chemistry-flask', 'chemistry-badge'
  ]
  assert.equal(themeIds.length, 30)
  for (const id of themeIds) {
    const item = ITEM_MAP.get(id)
    assert.ok(item, id)
    const object = buildWearable(item)
    assert.equal(object.name, `wear-${id}`)
    assert.equal(object.userData.slot, item.slot)
    assert.ok(['head', 'bust', 'full'].includes(item.visibility), id)
    let meshes = 0
    object.traverse((child) => { if (child.isMesh) meshes += 1 })
    assert.ok(meshes >= 2, `${id} 应有可辨识的多个部件`)
  }
})

test('五学科眼镜与 P1 一致，在头部小头像档保持可见', () => {
  const themeIds = ['history', 'geography', 'morality', 'biology', 'chemistry']
  const glasses = [...ITEM_MAP.values()].filter((item) => themeIds.includes(item.theme) && item.slot === 'glasses')
  assert.equal(glasses.length, 5)
  for (const item of glasses) {
    assert.equal(item.visibility, 'head', item.id)
    const rig = new WearableRig()
    rig.applyLook({ glasses: item.id })
    rig.setView('head')
    assert.equal(rig.root.getObjectByName(`wear-${item.id}`).visible, true, item.id)
    rig.dispose()
  }
})

test('五学科背包主体位于外套后方，侧面不会被身体完全遮住', () => {
  const ids = ['history-scrollpack', 'geography-backpack', 'morality-satchel', 'biology-leafpack', 'chemistry-flaskpack']
  for (const id of ids) {
    const item = ITEM_MAP.get(id)
    const object = buildWearable(item)
    assert.ok(object.position.z <= -0.58, `${id} 的后背挂点应与 P1 背包一致靠后，实际 ${object.position.z}`)
    assert.equal(item.visibility, 'full', `${id} 不应标记为头部小头像可见`)
    const rig = new WearableRig()
    rig.applyLook({ back: id })
    rig.setView('head')
    assert.equal(rig.root.getObjectByName(`wear-${id}`).visible, false, id)
    rig.setView('full')
    assert.equal(rig.root.getObjectByName(`wear-${id}`).visible, true, id)
    rig.dispose()
  }
})

test('地理与道法徽章在小尺寸下保留不同的剪影部件', () => {
  const geography = buildWearable(ITEM_MAP.get('geography-badge'))
  assert.ok(geography.getObjectByName('mountain-peak-left'))
  assert.ok(geography.getObjectByName('mountain-peak-right'))
  const morality = buildWearable(ITEM_MAP.get('morality-badge'))
  assert.ok(morality.getObjectByName('scale-post'))
  assert.ok(morality.getObjectByName('scale-pan-left'))
  assert.ok(morality.getObjectByName('scale-pan-right'))
})

test('五学科背景使用独立远景部件，同槽替换时释放资源', () => {
  const markers = {
    'history-bg': 'backdrop-scroll',
    'geography-bg': 'backdrop-contours',
    'morality-bg': 'backdrop-arch',
    'biology-bg': 'backdrop-leaves',
    'chemistry-bg': 'backdrop-grid'
  }
  const rig = new WearableRig()
  for (const [id, marker] of Object.entries(markers)) {
    const object = buildWearable(ITEM_MAP.get(id))
    assert.ok(object.getObjectByName(marker), id)
    rig.applyLook({ bg: id })
    const current = rig.root.getObjectByName(`wear-${id}`)
    assert.ok(current, id)
    assert.equal(current.visible, true, id)
    rig.setView('head')
    assert.equal(current.visible, false, id)
    rig.setView('full')
    assert.equal(current.visible, true, id)
    if (id === 'morality-bg') {
      current.updateMatrixWorld(true)
      const bounds = new THREE.Box3().setFromObject(current)
      assert.ok(bounds.max.y <= 4.6, `拱顶应留在全身画面内，实际 ${bounds.max.y}`)
    }
    if (id === 'history-bg') {
      const geometry = current.children[0].geometry
      let disposed = false
      geometry.addEventListener('dispose', () => { disposed = true })
      rig.applyLook({ bg: 'geography-bg' })
      assert.equal(disposed, true)
      assert.equal(rig.root.getObjectByName('wear-history-bg'), undefined)
    }
  }
  rig.dispose()
})

test('五学科手持与徽章支持同槽替换并释放旧模型资源', () => {
  const rig = new WearableRig()
  for (const [tool, badge] of [['history-scroll', 'history-badge'], ['chemistry-flask', 'chemistry-badge']]) {
    rig.applyLook({ tool, badge })
    assert.ok(rig.root.getObjectByName(`wear-${tool}`))
    assert.ok(rig.root.getObjectByName(`wear-${badge}`))
    if (tool === 'history-scroll') {
      const previousTool = rig.root.getObjectByName(`wear-${tool}`)
      const geometry = previousTool.children[0].geometry
      let disposed = false
      geometry.addEventListener('dispose', () => { disposed = true })
      rig.applyLook({ tool: 'geography-compass', badge: 'geography-badge' })
      assert.equal(disposed, true)
      assert.equal(rig.root.getObjectByName(`wear-${tool}`), undefined)
      assert.equal(rig.root.getObjectByName('wear-history-badge'), undefined)
    }
  }
  rig.clear()
  assert.equal(rig.root.children.length, 0)
  rig.dispose()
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
