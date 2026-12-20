import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { ITEM_MAP, SLOT_NAMES, lookItem, resolveLook, headwearVisibility } from '../src/v3/catalog.js'
import { HEADWEAR_BATCH1_ITEMS, HEADWEAR_BATCH1_IDS } from '../src/v3/headwear-batch1.js'
import {
  SLOT_ITEMS, itemById, layerOwnedBy
} from '../src/utils/partnerItems.js'
import { shelfItemsOfSlot } from '../src/utils/partnerShelf.js'
import { adaptLayers, layersToLook } from '../src/v3/look-adapter.js'
import { normalizeCompanionLayers, normalizeCompanionOutfits } from '../src/utils/layerMerge.js'
import { applyFaceConflicts, buyLayer, wearLayer } from '../src/utils/companion.js'
import { lookSignature, lookSnapshotKey, AVATAR_RENDER_VERSION } from '../src/v3/look-snapshot.js'
import {
  WearableRig, parseAccessoryGlb, decorateAccessoryScene, itemAnchor
} from '../src/v3/wearables.js'
import { HEADWEAR_MODEL_IDS, EXACT_MODEL_IDS, createItemMapping, mappingSummary } from '../src/v3/item-mapping.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const EXPECTED = [
  ['hat-paper-boat', '小纸船航海帽', 260, '', [0, 3.1, 0], 0.955, 36, [], []],
  ['hat-magnifier', '探索放大镜', 320, '', [0, 3.1, 0], 0.955, 36, [], []],
  ['hat-hourglass', '时光沙漏帽', 0, 'review_50', [0, 3.1, 0], 0.955, 36, [], []],
  ['hat-rain-cloud', '积雨云小帽', 360, '', [0, 3.1, 0], 0.955, 36, [], []],
  ['helm-diver', '深海潜水盔', 720, '', [0, 3.1, 0], 0.99, 48, ['glasses', 'mask', 'ear', 'hairClip'], ['hair']],
  ['hat-rocket', '冲刺火箭帽', 0, 'sprint_12', [0, 2.98, 0], 0.955, 36, [], []],
  ['hat-lighthouse', '领航灯塔帽', 0, 'level_50', [0, 3.1, 0], 0.955, 36, [], []],
  ['hat-moon-cradle', '月牙摇篮帽', 420, '', [0, 3.1, 0], 0.955, 36, [], []]
]

test('8 件头饰进入 catalog / 商店 / 3D 目录，id/名称/价格/成就与包内一致', () => {
  assert.equal(HEADWEAR_BATCH1_ITEMS.length, 8)
  assert.equal(HEADWEAR_BATCH1_IDS.length, 8)
  assert.equal(new Set(HEADWEAR_BATCH1_IDS).size, 8)
  assert.equal(HEADWEAR_MODEL_IDS.length, 8)
  assert.equal(EXACT_MODEL_IDS.length, 163)
  for (const [id, name, price, achievement, placement, scale, minAvatarSize, clearSlots, suppress] of EXPECTED) {
    const item = ITEM_MAP.get(id)
    const shop = itemById(id)
    assert.ok(item, id)
    assert.equal(item.name, name, id)
    assert.equal(item.slot, 'headwear', id)
    assert.equal(item.theme, 'hw1', id)
    assert.equal(item.price, price, id)
    assert.equal(item.kind, achievement ? 'achievement' : 'buy', id)
    assert.equal(item.achievement, achievement, id)
    assert.equal(item.visibility, 'head', id)
    assert.equal(item.hideSprout, true, id)
    assert.deepEqual(item.placement.position, placement, id)
    assert.equal(item.placement.scale, scale, id)
    assert.equal(item.minAvatarSize, minAvatarSize, id)
    assert.deepEqual(item.clearSlotsOnWear, clearSlots, id)
    assert.deepEqual(item.suppressVisualSlots, suppress, id)
    assert.equal(item.restoreClearedGearOnRemove, false, id)
    assert.ok(item.model.endsWith(`xingya-headwear/${id}.glb`), id)
    assert.equal(item.renderOrder, 6, id)
    for (const size of [36, 48, 64]) {
      assert.equal(item.avatars[size], `/static/xingya-headwear/avatars/${id}-${size}.png`, `${id}@${size}`)
    }
    assert.ok(shop, `${id} 必须在正式商店`)
    assert.equal(shop.name, name, id)
    assert.equal(shop.slot, 'headwear', id)
    assert.equal(shop.price, price, id)
    assert.equal(shop.achievement, achievement || undefined, id)
    assert.equal(shop.kind, achievement ? 'achievement' : 'buy', id)
    assert.equal(shop.thumbImage, `/static/xingya-thumbs/${id}.webp`, id)
    assert.equal(shop.minSize, 56, id)
    assert.equal(shop.minAvatarSize, minAvatarSize, id)
    assert.equal(shop.avatars[64], item.avatars[64], id)
    assert.ok(SLOT_ITEMS.headwear.some((row) => row[0] === id), id)
    assert.ok(shelfItemsOfSlot('headwear').some((entry) => entry.id === id), id)
  }
  assert.equal(SLOT_NAMES.headwear, '头饰')
})

test('3 件成就头饰复用现有成就：可凭成就拥有、不可金币购买；5 件金币款按价格购买', () => {
  const achievements = [
    ['hat-hourglass', 'review_50'],
    ['hat-rocket', 'sprint_12'],
    ['hat-lighthouse', 'level_50']
  ]
  for (const [id, achievement] of achievements) {
    const slot = itemById(id).slot
    assert.equal(layerOwnedBy(id, [], []), false, id)
    assert.equal(layerOwnedBy(id, [], [achievement]), true, id)
    const before = { coins: 10000, companionOutfits: { layers: {}, owned: [] } }
    const buy = buyLayer(before, slot, id)
    assert.equal(buy.result.ok, false, id)
    assert.equal(buy.result.reason, 'locked', id)
    assert.equal(buy.data.coins, 10000, id)
    const refused = wearLayer({ coins: 10000, companionOutfits: { layers: {}, owned: [] } }, slot, id, false)
    assert.equal(refused.result.ok, false, id)
    const granted = wearLayer({ coins: 10000, companionOutfits: { layers: {}, owned: [] } }, slot, id, true)
    assert.equal(granted.result.ok, true, id)
    assert.equal(granted.result.cost, 0, id)
    assert.equal(granted.data.companionOutfits.layers.headwear, id, id)
  }
  for (const [id, , price] of EXPECTED.filter((row) => !row[3])) {
    const before = { coins: 10000, companionOutfits: { layers: {}, owned: [] } }
    const result = buyLayer(before, 'headwear', id)
    assert.equal(result.result.ok, true, id)
    assert.equal(result.result.cost, price, id)
    assert.equal(result.data.coins, 10000 - price, id)
    assert.ok(result.data.companionOutfits.owned.includes(id), id)
    assert.equal(result.data.companionOutfits.layers.headwear, id, id)
  }
})

test('GLB 与商品图 / 36-48-64 头像均已入库，GLB 位置、顶点顶高、渲染顺序与透明材质符合交付', async () => {
  for (const [id, , , , , , , ,] of EXPECTED) {
    const item = ITEM_MAP.get(id)
    const glb = path.join(ROOT, 'src', item.model)
    const thumb = path.join(ROOT, 'src/static/xingya-thumbs', `${id}.webp`)
    assert.ok(fs.existsSync(glb), `${id} GLB`)
    assert.ok(fs.existsSync(thumb), `${id} product`)
    const buf = fs.readFileSync(glb)
    const scene = await parseAccessoryGlb(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), item)
    // wrapper placement 已套到 gltf.scene 根节点
    assert.deepEqual(scene.position.toArray(), item.placement.position, `${id} root position`)
    assert.ok(Math.abs(scene.scale.x - item.placement.scale) < 1e-9, `${id} root scale`)
    let meshes = 0
    let transparent = 0
    let maxY = -Infinity
    const v = new THREE.Vector3()
    scene.updateMatrixWorld(true)
    scene.traverse((object) => {
      if (!object.isMesh) return
      meshes += 1
      assert.equal(object.renderOrder, 6, `${id} renderOrder`)
      if (object.material.transparent) {
        transparent += 1
        assert.equal(object.material.depthWrite, false, `${id} 透明件不写深度`)
      }
      const pos = object.geometry.attributes.position
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(object.matrixWorld)
        if (v.y > maxY) maxY = v.y
      }
    })
    assert.ok(meshes > 0, `${id} meshes`)
    if (id === 'hat-rocket') assert.ok(maxY <= 4.6005, `火箭顶 ${maxY} 应 ≤ 4.6005`)
    if (id === 'hat-hourglass') assert.ok(maxY <= 4.6005, `沙漏顶 ${maxY} 应 ≤ 4.6005`)
    if (id === 'hat-lighthouse') assert.ok(maxY <= 4.6005, `灯塔顶 ${maxY} 应 ≤ 4.6005`)
    if (id === 'helm-diver') assert.ok(maxY <= 4.6005 && maxY > 4.50, `潜水盔顶 ${maxY}`)
    if (id === 'hat-magnifier') assert.ok(transparent > 0, '放大镜应有透明镜片')
    // 36 / 48 / 64 头像均为对应尺寸 RGBA PNG
    for (const size of [36, 48, 64]) {
      const pngPath = path.join(ROOT, 'src/static/xingya-headwear/avatars', `${id}-${size}.png`)
      assert.ok(fs.existsSync(pngPath), pngPath)
      const png = fs.readFileSync(pngPath)
      assert.equal(png.readUInt32BE(0), 0x89504e47, `${id}@${size} PNG 签名`)
      assert.equal(png.readUInt32BE(16), size, `${id}@${size} 宽`)
      assert.equal(png.readUInt32BE(20), size, `${id}@${size} 高`)
      assert.equal(png[25], 6, `${id}@${size} 应为 RGBA`)
    }
  }
  // 火箭顶 4.5412 / 沙漏 4.5038 / 灯塔 4.5468：降高后均在 48px 顶部安全区 4.6005 内
  const specs = {
    'hat-rocket': { pos: [0, 2.98, 0], scale: 0.955 },
    'helm-diver': { pos: [0, 3.1, 0], scale: 0.99 }
  }
  for (const [id, spec] of Object.entries(specs)) {
    const item = ITEM_MAP.get(id)
    assert.deepEqual(item.placement.position, spec.pos, `${id} 复验贴合 position`)
    assert.equal(item.placement.scale, spec.scale, `${id} 复验贴合 scale`)
  }
  // 装配函数单独调用同样应用 placement / renderOrder / 透明深度
  const badge = ITEM_MAP.get('b6-badge-perfect-star')
  const group = new THREE.Group()
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ transparent: true }))
  group.add(mesh)
  decorateAccessoryScene({ ...ITEM_MAP.get('hat-rocket') }, group)
  assert.deepEqual(group.position.toArray(), [0, 2.98, 0])
  assert.equal(mesh.renderOrder, 6)
  assert.equal(mesh.material.depthWrite, false)
  assert.equal(itemAnchor('headwear', 'hat-rocket'), 'crown')
  assert.ok(badge)
})

test('装帽隐藏嫩芽、卸帽恢复；潜水盔额外视觉隐藏头发但不改 hair 存档', () => {
  for (const id of HEADWEAR_BATCH1_IDS) {
    const vis = headwearVisibility({ headwear: id })
    assert.equal(vis.sproutVisible, false, id)
    assert.equal(vis.hairVisible, id !== 'helm-diver', id)
    if (id === 'helm-diver') {
      assert.deepEqual(vis.hidden.sort(), ['hair', 'hairBack', 'hairFront', 'sprout'])
    } else {
      assert.deepEqual(vis.hidden, ['sprout'])
    }
  }
  // 既有 3D 头饰也隐藏嫩芽；无头饰 / 非头饰恢复
  assert.equal(headwearVisibility({ headwear: 'history-cap' }).sproutVisible, false)
  assert.equal(headwearVisibility({ headwear: 'b6-hat-antenna' }).sproutVisible, false)
  const empty = headwearVisibility({})
  assert.equal(empty.sproutVisible, true)
  assert.equal(empty.hairVisible, true)
  assert.equal(headwearVisibility({ glasses: 'b6-glass-bolt' }).sproutVisible, true)
  // 通过解析后的 look 驱动：装帽隐藏 -> 换普通帽仍隐藏 -> 卸帽恢复嫩芽和头发
  assert.equal(headwearVisibility(layersToLook({ headwear: 'helm-diver' })).hairVisible, false)
  assert.equal(headwearVisibility(layersToLook({ headwear: 'hat-paper-boat' })).hairVisible, true)
  assert.equal(headwearVisibility(layersToLook({ headwear: 'hat-paper-boat' })).sproutVisible, false)
  assert.equal(headwearVisibility(layersToLook({})).sproutVisible, true)
  assert.equal(headwearVisibility(layersToLook({ headwear: 'hat-moon-cradle' })).sproutVisible, false)
})

test('头饰互斥契约：普通帽保留眼镜/面具/耳饰，潜水盔清 glasses/mask/ear 且不恢复、不动 owned', () => {
  const owned = ['helm-diver', 'hat-paper-boat', 'b6-glass-bolt', 'b6-mask-fox', 'cw2-ear-leaf', 'b6-iris-galaxy', 'hair-wave']
  const base = {
    coins: 10000,
    companionOutfits: {
      owned: [...owned],
      layers: {
        hair: 'hair-wave', glasses: 'b6-glass-bolt', ear: 'cw2-ear-leaf',
        iris: 'b6-iris-galaxy', headwear: 'hat-paper-boat', face: ''
      }
    }
  }
  // 普通帽：同槽替换，保留眼镜/耳饰/虹膜/头发
  const normal = wearLayer(structuredClone(base), 'headwear', 'hat-paper-boat')
  assert.equal(normal.result.ok, true)
  assert.equal(normal.data.companionOutfits.layers.headwear, 'hat-paper-boat')
  assert.equal(normal.data.companionOutfits.layers.glasses, 'b6-glass-bolt')
  assert.equal(normal.data.companionOutfits.layers.ear, 'cw2-ear-leaf')
  assert.equal(normal.data.companionOutfits.layers.iris, 'b6-iris-galaxy')
  assert.equal(normal.data.companionOutfits.layers.hair, 'hair-wave')
  assert.deepEqual(normal.result.removed, [])

  // 戴潜水盔：真删 glasses/ear（mask 见下），保留 owned，hair 存档不变
  const worn = wearLayer(structuredClone(base), 'headwear', 'helm-diver')
  assert.equal(worn.result.ok, true)
  const layers = worn.data.companionOutfits.layers
  assert.equal(layers.headwear, 'helm-diver')
  assert.equal(layers.glasses, '')
  assert.equal(layers.ear, '')
  assert.equal(layers.hair, 'hair-wave')
  assert.equal(layers.iris, 'b6-iris-galaxy')
  assert.deepEqual(worn.result.removed.map((r) => r.slot).sort(), ['ear', 'glasses'])
  assert.deepEqual(worn.data.companionOutfits.owned, [...owned].sort())
  // 戴盔同时清掉已有面具
  const masked = {
    coins: 0,
    companionOutfits: { owned: [...owned], layers: { mask: 'b6-mask-fox', ear: 'cw2-ear-leaf', iris: 'b6-iris-galaxy', hair: 'hair-wave' } }
  }
  const maskedWorn = wearLayer(masked, 'headwear', 'helm-diver')
  assert.equal(maskedWorn.result.ok, true)
  assert.equal(maskedWorn.data.companionOutfits.layers.mask, '')
  assert.equal(maskedWorn.data.companionOutfits.layers.ear, '')
  assert.deepEqual(maskedWorn.result.removed.map((r) => r.slot).sort(), ['ear', 'mask'])
  // 换回普通帽：不自动恢复被摘下的眼镜、面具、耳饰
  const switched = wearLayer(worn.data, 'headwear', 'hat-paper-boat')
  assert.equal(switched.result.ok, true)
  assert.equal(switched.data.companionOutfits.layers.glasses, '')
  assert.equal(switched.data.companionOutfits.layers.ear, '')
  assert.equal(switched.data.companionOutfits.layers.mask, '')
  // 卸下头饰（空 headwear）后嫩芽恢复，被摘下的件仍不自动恢复
  const removedLook = layersToLook({ ...layers, headwear: '' })
  assert.equal(headwearVisibility(removedLook).sproutVisible, true)
  assert.equal(headwearVisibility(removedLook).hairVisible, true)

  // 戴盔期间主动选新眼镜 / 耳饰：按正式穿戴流程，新件优先，摘下头盔
  const onHelmet = { coins: 0, companionOutfits: { owned: [...owned], layers: { ...layers, iris: '' } } }
  const newGlasses = wearLayer(structuredClone(onHelmet), 'glasses', 'b6-glass-bolt')
  assert.equal(newGlasses.result.ok, true)
  assert.equal(newGlasses.data.companionOutfits.layers.glasses, 'b6-glass-bolt')
  assert.equal(newGlasses.data.companionOutfits.layers.headwear, '')
  assert.ok(newGlasses.result.removed.some((r) => r.slot === 'headwear' && r.itemId === 'helm-diver'))
  const newEar = wearLayer(structuredClone(onHelmet), 'ear', 'cw2-ear-leaf')
  assert.equal(newEar.result.ok, true)
  assert.equal(newEar.data.companionOutfits.layers.ear, 'cw2-ear-leaf')
  assert.equal(newEar.data.companionOutfits.layers.headwear, '')
  // 未知头饰 ID 拒绝且不改任何槽位
  const unknown = wearLayer(structuredClone(base), 'headwear', 'hat-not-in-batch')
  assert.equal(unknown.result.ok, false)
  assert.equal(unknown.data.companionOutfits.layers.headwear, 'hat-paper-boat')
  assert.equal(unknown.data.companionOutfits.layers.glasses, 'b6-glass-bolt')
})

test('适配器 / 解析器 / 读档：8 件精确渲染；潜水盔抑制 glasses/mask；脏档归一化清冲突', () => {
  for (const id of HEADWEAR_BATCH1_IDS) {
    const adapted = adaptLayers({ headwear: id }, 60, 'history')
    assert.equal(adapted.look.headwear, id, id)
    assert.equal(adapted.resolutions.find((row) => row.slot === 'headwear').status, 'exact', id)
  }
  // 普通帽保留眼镜 + 虹膜
  const normal = adaptLayers({ headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }, 60, 'history')
  assert.equal(normal.look.headwear, 'hat-paper-boat')
  assert.equal(normal.look.glasses, 'b6-glass-bolt')
  assert.equal(normal.look.iris, 'b6-iris-galaxy')
  // 头饰与眼镜/面具/耳饰同槽替换由 store 负责；解析器不串槽
  assert.equal(normal.look.mask, undefined)
  // 潜水盔：抑制 glasses / mask，保留头饰与虹膜；ear 不进入 3D look
  const diver = adaptLayers({
    headwear: 'helm-diver', glasses: 'b6-glass-bolt', mask: 'b6-mask-fox', ear: 'cw2-ear-leaf', iris: 'b6-iris-galaxy'
  }, 60, 'history')
  assert.equal(diver.look.headwear, 'helm-diver')
  assert.equal(diver.look.glasses, undefined)
  assert.equal(diver.look.mask, undefined)
  assert.equal(diver.look.iris, 'b6-iris-galaxy')
  assert.equal(diver.look.ear, undefined)
  assert.equal(diver.resolutions.find((row) => row.slot === 'glasses').status, 'suppressed-by-headwear')
  assert.equal(diver.resolutions.find((row) => row.slot === 'mask').status, 'suppressed-by-headwear')
  // resolveLook 直接调用也清掉潜水盔冲突槽
  const resolved = resolveLook({ headwear: 'helm-diver', glasses: 'b6-glass-bolt', mask: 'b6-mask-fox', iris: 'b6-iris-galaxy' })
  assert.equal(resolved.headwear, 'helm-diver')
  assert.equal(resolved.glasses, undefined)
  assert.equal(resolved.mask, undefined)
  assert.equal(resolved.iris, 'b6-iris-galaxy')
  // 普通帽 + 遮光眼罩仍按脸部规则抑制眼镜
  assert.equal(layersToLook({ headwear: 'hat-rocket', mask: 'b6-mask-moon-blindfold', glasses: 'b6-glass-bolt' }).glasses, undefined)
  // 老存档 / 脏档：潜水盔 + glasses/mask/ear 读档真删；owned 保留
  const dirty = normalizeCompanionOutfits({
    owned: ['helm-diver', 'b6-glass-bolt', 'b6-mask-fox', 'ear-hoop', 'hair-wave'],
    layers: { headwear: 'helm-diver', glasses: 'b6-glass-bolt', mask: 'b6-mask-fox', ear: 'cw2-ear-leaf', hair: 'hair-wave' }
  })
  assert.equal(dirty.layers.headwear, 'helm-diver')
  assert.equal(dirty.layers.glasses, '')
  assert.equal(dirty.layers.mask, '')
  assert.equal(dirty.layers.ear, '')
  assert.equal(dirty.layers.hair, 'hair-wave')
  assert.equal(dirty.owned.includes('b6-glass-bolt'), true)
  // 成就头饰未写 owned 但合法进 layers（成就授权由页面实时推导）
  const achievementSaved = normalizeCompanionOutfits({
    owned: [], achievements: ['review_50'], layers: { headwear: 'hat-hourglass' }
  })
  assert.equal(achievementSaved.layers.headwear, 'hat-hourglass')
  // 未知头饰（非旧 2D 前缀）读档丢弃，不清其它槽；旧 hat-* 前缀件仍保留兼容
  const unknown = normalizeCompanionLayers({ headwear: 'unknown-headwear', glasses: 'b6-glass-bolt' })
  assert.equal(unknown.headwear, '')
  assert.equal(unknown.glasses, 'b6-glass-bolt')
  const legacyHat = normalizeCompanionLayers({ headwear: 'hat-beret', glasses: 'b6-glass-bolt' })
  assert.equal(legacyHat.headwear, 'hat-beret')
  assert.equal(legacyHat.glasses, 'b6-glass-bolt')
  // applyFaceConflicts 直调：新戴潜水盔清三槽；新戴普通帽只替换同槽
  const outfits = { layers: { glasses: 'b6-glass-bolt', mask: 'b6-mask-fox', ear: 'cw2-ear-leaf', hair: 'hair-wave' } }
  const removed = applyFaceConflicts(outfits, 'headwear', 'helm-diver')
  assert.deepEqual(removed.map((r) => r.slot).sort(), ['ear', 'glasses', 'mask'])
  assert.equal(outfits.layers.glasses, '')
  assert.equal(outfits.layers.mask, '')
  assert.equal(outfits.layers.ear, '')
  assert.equal(outfits.layers.hair, 'hair-wave')
  assert.equal(outfits.layers.headwear, undefined)
})

test('头像缓存键含头饰与 renderVersion；换帽后签名 / 快照键 / 48 与 64 档均区分', () => {
  const boat = layersToLook({ headwear: 'hat-paper-boat', iris: 'b6-iris-galaxy' }, 60, 'history')
  const rocket = layersToLook({ headwear: 'hat-rocket', iris: 'b6-iris-galaxy' }, 60, 'history')
  const diver = layersToLook({ headwear: 'helm-diver', iris: 'b6-iris-galaxy' }, 60, 'history')
  assert.notEqual(lookSignature(boat), lookSignature(rocket))
  assert.notEqual(lookSignature(rocket), lookSignature(diver))
  assert.equal(AVATAR_RENDER_VERSION, 'r9-legacy-wardrobe-delist')
  assert.ok(lookSignature(rocket).startsWith(`${AVATAR_RENDER_VERSION}|`))
  const key48 = lookSnapshotKey(rocket, 'quiz', 48, 1)
  const key64 = lookSnapshotKey(rocket, 'quiz', 64, 1)
  assert.notEqual(key48, key64)
  assert.notEqual(key48, lookSnapshotKey(boat, 'quiz', 48, 1))
  assert.notEqual(key48, lookSnapshotKey(rocket, 'quiz', 48, 2))
  assert.notEqual(lookSignature(layersToLook({}, 60, 'history')), lookSignature(layersToLook({ headwear: 'hat-moon-cradle' }, 60, 'history')))
  // 空装扮 / 旧行为不产生非预期头饰
  assert.equal(layersToLook({}, 60, 'history').headwear, undefined)
})

test('WearableRig 为 8 件头饰创建模型对象、同槽替换并释放旧模型；映射汇总同步', async () => {
  const scenes = new Map()
  let calls = 0
  const loader = async (item) => {
    calls += 1
    const scene = new THREE.Group()
    scene.position.set(...item.placement.position)
    scene.scale.setScalar(item.placement.scale)
    const node = new THREE.Group()
    node.name = item.id
    node.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()))
    scene.add(node)
    scenes.set(item.id, scene)
    return scene
  }
  const rig = new WearableRig({ loadAccessory: loader })
  rig.setView('head')
  rig.applyLook({ headwear: 'hat-rocket' })
  await rig.whenReady()
  const rocketObject = rig.root.getObjectByName('wear-hat-rocket')
  assert.ok(rocketObject)
  assert.equal(rocketObject.userData.slot, 'headwear')
  assert.equal(rocketObject.userData.loaded, true)
  assert.ok(rocketObject.getObjectByName('hat-rocket'))
  assert.deepEqual(scenes.get('hat-rocket').position.toArray(), [0, 2.98, 0])
  assert.equal(rig.root.getObjectByName('wear-hat-rocket').visible, true)
  // 同槽替换为潜水盔：旧模型卸下，新模型加载
  rig.applyLook({ headwear: 'helm-diver' })
  await rig.whenReady()
  assert.equal(rig.root.getObjectByName('wear-hat-rocket'), undefined)
  const diverObject = rig.root.getObjectByName('wear-helm-diver')
  assert.ok(diverObject)
  assert.equal(diverObject.userData.loaded, true)
  assert.equal(calls, 2)
  // 卸下头饰：对象移除，嫩芽可见性恢复
  rig.applyLook({})
  assert.equal(rig.root.children.length, 0)
  rig.dispose()
  assert.equal(rig.disposed, true)
  // 映射汇总：80 精确 3D；头饰 3 件成就联动
  const rows = createItemMapping({ achievementIds: new Set(['review_50', 'sprint_12', 'level_50']) })
  for (const id of HEADWEAR_MODEL_IDS) {
    const row = rows.find((entry) => entry.formalId === id)
    assert.ok(row, id)
    assert.equal(row.renderStatus, 'exact', id)
    assert.equal(row.modelId, id, id)
  }
  const summary = mappingSummary(rows)
  assert.equal(summary.exact, 198)
  assert.equal(summary.accessAchievement, 118)
  assert.equal(summary.achievementPending, 2)
  // 单件 2D 回退不存在的 partner PNG 不报错（lookItem 拿得到 avatars）
  assert.ok(lookItem('helm-diver').avatars[48].endsWith('helm-diver-48.png'))
})

test('Phase 4 高度修订：仅替换 4 个 GLB，其余 4 个 SHA256 不变，8 件顶点均在 48px 安全区', async () => {
  const HASHES = {
    // 本轮替换的 4 件（design/xingya-headwear-batch1@5d6108b phase2-height）
    'hat-paper-boat': 'cca24dffc7aa322bb932de1400daa40eff18d2de79d3d6f7562307f543f81edb',
    'hat-magnifier': 'e25f2834d39945ccb00bd7fadf74a1c069d5077b57ad61b6b23a543ad6fc7268',
    'hat-rain-cloud': '5f86adea6b5ffb8411b78f2efff4ec62f7cc43e26b9b5994e617bef7174394a7',
    'hat-moon-cradle': '6dfa2a8d1271670dafff152016b698a45bd8d12eba6de6c27294ad024a481bfc',
    // 未替换的 4 件（必须与替换前仓库字节一致）
    'hat-hourglass': '2f34d90407c9e02712743fadca4f92063ef53af1dfeeb0c3ce4043683a426728',
    'hat-rocket': '2cb43539338cbcd89620b08864261df63e226ef6a2d003455b23afe9e0b65597',
    'hat-lighthouse': '78943e3ed9f9ad3d734e0cc15fe9b79aa632e9792969e0c0336bdb520cd1cd0e',
    'helm-diver': '69b757e9ad4b9d5d06518b1fcbafcda8ff7b7b1ae3c9063ef3465eb1b1509974'
  }
  const NEW_TOPS = {
    'hat-paper-boat': 4.4978,
    'hat-magnifier': 4.5398,
    'hat-rain-cloud': 4.5126,
    'hat-moon-cradle': 4.495
  }
  // 48px 安全区（与接入包 safety 一致）
  const SAFE = { top: 4.6005, bottom: 1.203, halfWidth: 1.854, centerY: 2.90175, radius: 1.69875 }
  for (const [id, sha] of Object.entries(HASHES)) {
    const item = ITEM_MAP.get(id)
    const glb = fs.readFileSync(path.join(ROOT, 'src', item.model))
    assert.equal(crypto.createHash('sha256').update(glb).digest('hex'), sha, `${id} SHA256`)
    const scene = await parseAccessoryGlb(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), item)
    scene.updateMatrixWorld(true)
    const v = new THREE.Vector3()
    let maxY = -Infinity
    let outsideRect = 0
    let outsideCircle = 0
    scene.traverse((object) => {
      if (!object.isMesh) return
      const pos = object.geometry.attributes.position
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(object.matrixWorld)
        if (v.y > maxY) maxY = v.y
        if (v.y > SAFE.top || v.y < SAFE.bottom || Math.abs(v.x) > SAFE.halfWidth) outsideRect += 1
        if (Math.hypot(v.x, v.y - SAFE.centerY) > SAFE.radius) outsideCircle += 1
      }
    })
    if (NEW_TOPS[id] !== undefined) {
      assert.ok(Math.abs(maxY - NEW_TOPS[id]) < 0.0005, `${id} 正式链路最高点 ${maxY} ≈ ${NEW_TOPS[id]}`)
    }
    assert.ok(maxY <= SAFE.top, `${id} 最高点 ${maxY} 应 ≤ ${SAFE.top}`)
    assert.equal(outsideRect, 0, `${id} 48px 矩形安全区越界顶点`)
    assert.equal(outsideCircle, 0, `${id} 48px 圆形安全区越界顶点`)
  }
})
