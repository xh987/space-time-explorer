import test from 'node:test'
import assert from 'node:assert/strict'
import { ACHIEVEMENT_ITEM_BINDINGS } from '../src/utils/achievementUnlocks.js'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import {
  ITEM_MAP, SLOT_ORDER, SLOT_NAMES, lookItem, resolveLook, visibleLayers
} from '../src/v3/catalog.js'
import {
  COLLECTIBLE_WEARABLES_B3_ITEMS, COLLECTIBLE_WEARABLES_B3_IDS,
  COLLECTIBLE_WEARABLES_B3_MAP, COLLECTIBLE_WEARABLES_B3_PACKAGE
} from '../src/v3/collectible-wearables-b3.js'
import { COLLECTIBLE_WEARABLES_B2_ITEMS } from '../src/v3/collectible-wearables-b2.js'
import { COLLECTIBLE_WEARABLES_B4_B8_ITEMS } from '../src/v3/collectible-wearables-b4-b8.js'
import { HEADWEAR_BATCH1_ITEMS } from '../src/v3/headwear-batch1.js'
import { ACCESSORY_ITEMS } from '../src/v3/accessory-catalog.js'
import { BOTTOMS_SHOES_ITEMS } from '../src/v3/bottoms-shoes-catalog.js'
import { APPAREL_HEAD_B1_ITEMS } from '../src/v3/apparel-head-b1.js'
import { APPAREL_BODY_B1_ITEMS } from '../src/v3/apparel-body-b1.js'
import {
  FULL_COVERAGE_HEADWEAR, headwearBlocksHairClip, maskHidesHairClip, resolveWearableConflicts
} from '../src/v3/wearable-conflicts.js'
import {
  SLOT_ITEMS, WARDROBE_SLOTS, itemsOfSlot, itemById, layerOwnedBy
} from '../src/utils/partnerItems.js'
import { shelfItemsOfSlot } from '../src/utils/partnerShelf.js'
import {
  DEFAULT_COMPANION, normalizeCompanionLayers, normalizeCompanionOutfits, mergeLayerPayload
} from '../src/utils/layerMerge.js'
import { adaptLayers, layersToLook } from '../src/v3/look-adapter.js'
import {
  faceConflict, getFaceProfile, validateFaceCombination, resolveFaceMutex, faceConflictSlots
} from '../src/v3/face-rules.js'
import { applyFaceConflicts, buyLayer, buyLayers, wearLayer, composeTryOnLayers } from '../src/utils/companion.js'
import { AVATAR_RENDER_VERSION, lookSnapshotKey } from '../src/v3/look-snapshot.js'
import { createAvatarCacheKey, outfitHash } from '../src/v3/avatar-cache-key.js'
import { parseAccessoryGlb } from '../src/v3/wearables.js'
import {
  createItemMapping, mappingSummary, WEARABLES_B3_MODEL_IDS, EXACT_MODEL_IDS
} from '../src/v3/item-mapping.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
globalThis.self = globalThis
if (!globalThis.URL.createObjectURL) globalThis.URL.createObjectURL = () => ''
if (!globalThis.URL.revokeObjectURL) globalThis.URL.revokeObjectURL = () => ''

// 包内 items.json 验收快照：id / 名称 / 槽位 / 价格 / 来源藏品 / 取景 / renderOrder / hideSprout / GLB SHA256 / 字节
const EXPECTED = {
  'cw3-hat-feather': { name: '灰羽侧戴头饰', slot: 'headwear', price: 180, source: 'bio-003', visibility: 'head', ro: 42, hideSprout: true, sha: 'a15ba5dc52fa7bba5340ac40debb99fb059ee8e09b88e489c1b37f6cdb165265', bytes: 247188 },
  'cw3-clip-oracle': { name: '甲骨刻符圆边发夹', slot: 'hairClip', price: 190, source: 'his-003', visibility: 'head', ro: 34, hideSprout: false, sha: '487053003cd55f4314cd197a035859c7ff8146151f3ca4af250fa4a1484792e2', bytes: 334444 },
  'cw3-clip-salt': { name: '死海晶簇圆尖发夹', slot: 'hairClip', price: 200, source: 'geo-019', visibility: 'head', ro: 34, hideSprout: false, sha: '317fe127d3395500efd17f8d086b9a25a42148777755cc46938b38eb84051602', bytes: 140252 },
  'cw3-clip-eco': { name: '绿叶环保徽章发夹', slot: 'hairClip', price: 170, source: 'mor-009', visibility: 'head', ro: 34, hideSprout: false, sha: 'd4135c7cdcadec248b7735bb6dd1fd7e065956745570eb9979ad74afd5ef42f3', bytes: 313824 },
  'cw3-clip-letter': { name: '红心感恩信发夹', slot: 'hairClip', price: 170, source: 'mor-010', visibility: 'head', ro: 34, hideSprout: false, sha: 'a3a4d1b0afbd15bfebf4f0fe9f4bb98e0caf76ba09eae98053b7c25a1ee0ffa9', bytes: 439376 },
  'cw3-clip-pinecone': { name: '松果鳞片发夹', slot: 'hairClip', price: 170, source: 'bio-004', visibility: 'head', ro: 34, hideSprout: false, sha: 'c69727bcaa69a6cd297d002cb1acf7dc5ce77d8fa3e8323cda63e22416cd6460', bytes: 630804 },
  'cw3-clip-element': { name: '碳氧元素方块发夹', slot: 'hairClip', price: 190, source: 'che-001', visibility: 'head', ro: 34, hideSprout: false, sha: '8172755f55e8bd39d2752e1df66f5fc567c799e2e76f3753765dedac3969cacd', bytes: 94432 },
  'cw3-ear-shell': { name: '橙红扇贝耳坠', slot: 'ear', price: 150, source: 'bio-007', visibility: 'head', ro: 36, hideSprout: false, sha: 'c7f1fc373b12a19998a8276fee28edd0e13bd719703b2408a3b241c15d2da9b4', bytes: 403644 },
  'cw3-mask-scale': { name: '珠光鱼鳞侧颊面饰', slot: 'mask', price: 180, source: 'bio-013', visibility: 'head', ro: 40, hideSprout: false, sha: '5af300954ee495dff8d6cceacae2090f0e649bcaa04fd8653c3189715e288833', bytes: 322688 },
  'cw3-back-seedbag': { name: '自然种子小背袋', slot: 'back', price: 230, source: 'bio-006', visibility: 'full', ro: -20, hideSprout: false, sha: 'd26fc47d244a184bc9d5c976628222976b2d61cb31c5eedf1456c2bf83263192', bytes: 372108 },
  'cw3-tool-gavel': { name: '圆边木法槌握具', slot: 'tool', price: 190, source: 'mor-006', visibility: 'full', ro: 30, hideSprout: false, sha: '36c95f1703a7e78d304ad4698d0f60ca39bdf3e108f8cdb3a56d7b11594c56b8', bytes: 74580 },
  'cw3-tool-potion': { name: '星纹紫晶装饰瓶握具', slot: 'tool', price: 200, source: 'che-020', visibility: 'full', ro: 30, hideSprout: false, sha: '8a12e83da8ee152ca9131c328eaeea28dc6d2526de41925e68be005dcb688b05', bytes: 194332 }
}

const B3_HEAD_IDS = COLLECTIBLE_WEARABLES_B3_ITEMS.filter((item) => item.visibility === 'head').map((item) => item.id)

test('B3 12 件全部进入 catalog / 商店 / 3D 目录，字段与 items.json 一致，绑定星芽成就不可金币购买', () => {
  assert.equal(COLLECTIBLE_WEARABLES_B3_ITEMS.length, 12)
  assert.equal(COLLECTIBLE_WEARABLES_B3_IDS.length, 12)
  assert.equal(new Set(COLLECTIBLE_WEARABLES_B3_IDS).size, 12)
  assert.equal(WEARABLES_B3_MODEL_IDS.length, 12)
  assert.equal(COLLECTIBLE_WEARABLES_B3_PACKAGE.bytes, 13944249)
  assert.equal(COLLECTIBLE_WEARABLES_B3_PACKAGE.sha256, 'dcfc0d88fab0d0d9e737560da1627e544892743c4536907bfc2c01ff6107ce32')
  assert.equal(COLLECTIBLE_WEARABLES_B3_ITEMS.filter((item) => item.slot === 'headwear').length, 1)
  assert.equal(COLLECTIBLE_WEARABLES_B3_ITEMS.filter((item) => item.slot === 'hairClip').length, 6)
  assert.equal(COLLECTIBLE_WEARABLES_B3_ITEMS.filter((item) => item.slot === 'ear').length, 1)
  assert.equal(COLLECTIBLE_WEARABLES_B3_ITEMS.filter((item) => item.slot === 'mask').length, 1)
  assert.equal(COLLECTIBLE_WEARABLES_B3_ITEMS.filter((item) => item.slot === 'back').length, 1)
  assert.equal(COLLECTIBLE_WEARABLES_B3_ITEMS.filter((item) => item.slot === 'tool').length, 2)
  assert.equal(B3_HEAD_IDS.length, 9)

  // 与 B2、B4–B8、旧批次、36 件 apparel 不重复
  const otherIds = [
    ...COLLECTIBLE_WEARABLES_B2_ITEMS, ...COLLECTIBLE_WEARABLES_B4_B8_ITEMS,
    ...HEADWEAR_BATCH1_ITEMS, ...ACCESSORY_ITEMS, ...BOTTOMS_SHOES_ITEMS,
    ...APPAREL_HEAD_B1_ITEMS, ...APPAREL_BODY_B1_ITEMS
  ].map((item) => item.id)
  for (const id of COLLECTIBLE_WEARABLES_B3_IDS) {
    assert.equal(otherIds.includes(id), false, `${id} 与现有批次重复`)
  }
  for (const slot of ['headwear', 'hairClip', 'ear', 'mask', 'back', 'tool']) {
    assert.ok(SLOT_ORDER.includes(slot), slot)
  }

  for (const [id, expected] of Object.entries(EXPECTED)) {
    const item = COLLECTIBLE_WEARABLES_B3_MAP.get(id)
    assert.ok(item, id)
    assert.equal(item.name, expected.name, id)
    assert.equal(item.slot, expected.slot, id)
    assert.equal(item.price, expected.price, id)
    assert.equal(item.visibility, expected.visibility, id)
    assert.equal(item.renderOrder, expected.ro, id)
    assert.equal(item.hideSprout, expected.hideSprout, id)
    assert.equal(item.sourceCollectibleId, expected.source, id)
    assert.equal(item.batch, 3, id)
    assert.equal(item.theme, 'cw3', id)
    assert.equal(item.kind, 'achievement', id)
    assert.equal(item.model, `static/xingya-wearables-b3/models/${id}.glb`, id)
    assert.equal(item.glbBytes, expected.bytes, id)
    assert.equal(item.glbSha256, expected.sha, id)
    // 绑定星芽成就：不可金币购买，达成后按账本发放
    const binding = ACHIEVEMENT_ITEM_BINDINGS[id]
    assert.ok(binding, `${id} 应有星芽成就绑定`)
    assert.equal(item.achievement, binding.achievementId, id)
    assert.equal(item.achievementPending, false, id)
    assert.equal(Boolean(item.contentHold), binding.contentHold, id)
    assert.ok(item.condition.includes(binding.achievementName), id)
    assert.ok(ITEM_MAP.has(id), `${id} 应在 3D 目录`)
    const formal = itemById(id)
    assert.ok(formal, `${id} 应在正式目录`)
    assert.equal(formal.name, expected.name, id)
    assert.equal(formal.slot, expected.slot, id)
    assert.equal(formal.price, expected.price, id)
    assert.equal(formal.theme, 'cw3', id)
    assert.equal(formal.achievement, binding.achievementId, id)
    assert.equal(formal.achievementPending, undefined, id)
    assert.equal(formal.condition, item.condition, id)
    assert.ok(shelfItemsOfSlot(expected.slot).some((entry) => entry.id === id), `${id} 应上架`)
    assert.equal(layerOwnedBy(id, [], []), false, id)

    const before = { coins: 10000, companionOutfits: { layers: {}, owned: [] } }
    const bought = buyLayer(before, expected.slot, id)
    assert.equal(bought.result.ok, false, id)
    assert.equal(bought.result.reason, 'locked', id)
    assert.equal(bought.data.coins, 10000, id)
    const batch = buyLayers(before, [{ slot: expected.slot, id }])
    assert.equal(batch.result.ok, false, id)
    assert.equal(batch.result.reason, 'locked', id)
    assert.equal(batch.data.coins, 10000, id)
    assert.equal(wearLayer(before, expected.slot, id, false).result.ok, false, id)
    assert.equal(wearLayer(before, expected.slot, id, true).result.ok, false, id)
  }
  assert.equal(itemsOfSlot('hairClip').length, 47)
  assert.equal(itemsOfSlot('ear').length, 14)
  assert.equal(itemsOfSlot('mask').length, 13)
  assert.equal(shelfItemsOfSlot('hairClip').length, 46)
})

test('B3 互斥：cw3 侧颊面饰 R1 清 glasses / 不执行 R2 / 兼容 iris / 与发夹共存；耳饰与背饰手持规则', () => {
  // 面饰 profile：不遮眼 → 可与 iris 共存
  const profile = getFaceProfile('cw3-mask-scale')
  assert.equal(profile.slot, 'mask')
  assert.equal(profile.faceCategory, 'face-accessory')
  assert.equal(profile.eyeCoverage, 'none')
  assert.equal(faceConflict('cw3-mask-scale', 'b6-iris-galaxy'), null)
  assert.equal(validateFaceCombination(['cw3-mask-scale', 'b6-iris-galaxy']).ok, true)
  // R1：任意面具清 glasses；resolveLook / adaptLayers / applyFaceConflicts 一致
  const look = layersToLook({ mask: 'cw3-mask-scale', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' })
  assert.equal(look.mask, 'cw3-mask-scale')
  assert.equal(look.glasses, undefined)
  assert.equal(look.iris, 'b6-iris-galaxy')
  const adapt = adaptLayers({ mask: 'cw3-mask-scale', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }, 60, 'history')
  assert.equal(adapt.look.mask, 'cw3-mask-scale')
  assert.equal(adapt.look.glasses, undefined)
  assert.equal(adapt.look.iris, 'b6-iris-galaxy')
  assert.equal(adapt.resolutions.find((row) => row.slot === 'glasses').status, 'suppressed-by-mask')
  assert.deepEqual(faceConflictSlots({ glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }, 'mask', 'cw3-mask-scale').sort(), ['glasses'])
  // 不执行 R2：mouth / beard 不被面饰清除
  const noR2 = { layers: { mouth: 'mouth-smile', beard: 'beard-short', glasses: 'b6-glass-bolt' } }
  const removed = applyFaceConflicts(noR2, 'mask', 'cw3-mask-scale')
  assert.deepEqual(removed.map((row) => row.slot), ['glasses'])
  assert.equal(noR2.layers.mouth, 'mouth-smile')
  assert.equal(noR2.layers.beard, 'beard-short')
  assert.equal(resolveLook({ mask: 'cw3-mask-scale', mouth: 'mouth-smile', beard: 'beard-short' }).mask, 'cw3-mask-scale')
  // 与发夹：cw3 侧颊面饰不覆盖发夹锚位 → 与 B3 发夹共存；其它面具仍保守隐藏发夹
  assert.equal(maskHidesHairClip('cw3-mask-scale', 'cw3-clip-oracle'), false)
  assert.equal(maskHidesHairClip('cw3-mask-scale', 'ah1-clip-music'), false)
  assert.equal(maskHidesHairClip('b6-mask-fox', 'cw3-clip-oracle'), true)
  const coexist = layersToLook({ mask: 'cw3-mask-scale', hairClip: 'cw3-clip-oracle' })
  assert.equal(coexist.mask, 'cw3-mask-scale')
  assert.equal(coexist.hairClip, 'cw3-clip-oracle')
  const coexistAdapt = adaptLayers({ mask: 'cw3-mask-scale', hairClip: 'cw3-clip-oracle' }, 60, 'history')
  assert.equal(coexistAdapt.look.hairClip, 'cw3-clip-oracle')
  assert.equal(coexistAdapt.resolutions.find((row) => row.slot === 'hairClip').status, 'exact')
  const hidden = adaptLayers({ mask: 'b6-mask-fox', hairClip: 'cw3-clip-oracle' }, 60, 'history')
  assert.equal(hidden.look.hairClip, undefined)
  assert.equal(hidden.resolutions.find((row) => row.slot === 'hairClip').status, 'suppressed-by-mask')
  // 不删除读档/拥有中的发夹与耳饰 ID（面具隐藏只影响渲染）
  const kept = normalizeCompanionOutfits({
    owned: ['cw3-mask-scale', 'cw3-clip-oracle', 'cw3-ear-shell'],
    layers: { mask: 'cw3-mask-scale', hairClip: 'cw3-clip-oracle', ear: 'cw3-ear-shell' }
  }).layers
  assert.equal(kept.mask, 'cw3-mask-scale')
  assert.equal(kept.hairClip, 'cw3-clip-oracle')
  assert.equal(kept.ear, 'cw3-ear-shell')

  // 普通新头饰 cw3-hat-feather：与发夹/眼镜/耳饰/面饰共存，不触发全包隐藏
  assert.equal(headwearBlocksHairClip('cw3-hat-feather', 'cw3-clip-oracle'), false)
  const feather = layersToLook({
    headwear: 'cw3-hat-feather', hairClip: 'cw3-clip-oracle', glasses: 'b6-glass-bolt', ear: 'cw3-ear-shell'
  })
  assert.equal(feather.headwear, 'cw3-hat-feather')
  assert.equal(feather.hairClip, 'cw3-clip-oracle')
  assert.equal(feather.glasses, 'b6-glass-bolt')
  assert.equal(feather.ear, 'cw3-ear-shell')
  const featherMask = layersToLook({
    headwear: 'cw3-hat-feather', hairClip: 'cw3-clip-oracle', glasses: 'b6-glass-bolt', ear: 'cw3-ear-shell', mask: 'cw3-mask-scale'
  })
  assert.equal(featherMask.mask, 'cw3-mask-scale')
  assert.equal(featherMask.hairClip, 'cw3-clip-oracle')
  assert.equal(featherMask.ear, 'cw3-ear-shell')
  assert.equal(featherMask.glasses, undefined)

  // 潜水盔清 B3 眼镜/耳饰/发夹/面具
  const diver = layersToLook({
    headwear: 'helm-diver', hairClip: 'cw3-clip-salt', ear: 'cw3-ear-shell', glasses: 'b6-glass-bolt', mask: 'cw3-mask-scale'
  })
  assert.equal(diver.headwear, 'helm-diver')
  assert.equal(diver.hairClip, undefined)
  assert.equal(diver.ear, undefined)
  assert.equal(diver.glasses, undefined)
  assert.equal(diver.mask, undefined)
  const diverLayers = { headwear: '', hairClip: 'cw3-clip-salt', ear: 'cw3-ear-shell', glasses: 'b6-glass-bolt', mask: 'cw3-mask-scale' }
  const removedDiver = applyFaceConflicts({ layers: diverLayers }, 'headwear', 'helm-diver')
  assert.deepEqual(removedDiver.map((row) => row.slot).sort(), ['ear', 'glasses', 'hairClip', 'mask'])
  assert.equal(diverLayers.ear, '')
  // 全包/兜鍪对 B3 发夹仍有效
  for (const clipId of COLLECTIBLE_WEARABLES_B3_ITEMS.filter((item) => item.slot === 'hairClip').map((item) => item.id)) {
    for (const helmet of [...FULL_COVERAGE_HEADWEAR, 'cw8-hat-general-plume']) {
      assert.equal(headwearBlocksHairClip(helmet, clipId), true, `${helmet} × ${clipId}`)
      assert.equal(layersToLook({ headwear: helmet, hairClip: clipId }).hairClip, undefined, `${helmet} × ${clipId}`)
    }
  }
  // 发夹独立层、同槽互斥、背饰+手持共存、取景可见性
  for (const clip of COLLECTIBLE_WEARABLES_B3_ITEMS.filter((item) => item.slot === 'hairClip')) {
    const withHair = adaptLayers({ hair: 'hair-wave', hairColor: 'hc-ink', hairClip: clip.id }, 60, 'history')
    assert.equal(withHair.look.hairClip, clip.id, clip.id)
    assert.equal(withHair.look.hairColor, 'hc-ink', clip.id)
    assert.equal(SLOT_ITEMS.hair.some((row) => row[0] === clip.id), false, clip.id)
  }
  const swapClip = composeTryOnLayers({ hairClip: 'cw4-clip-dove' }, [{ slot: 'hairClip', id: 'cw3-clip-oracle' }])
  assert.equal(swapClip.layers.hairClip, 'cw3-clip-oracle')
  const swapEar = composeTryOnLayers({ ear: 'cw2-ear-leaf' }, [{ slot: 'ear', id: 'cw3-ear-shell' }])
  assert.equal(swapEar.layers.ear, 'cw3-ear-shell')
  const full = layersToLook({ back: 'cw3-back-seedbag', tool: 'cw3-tool-gavel', bottom: 'b7-bottom-wide-denim', shoes: 'b7-shoe-trail' })
  assert.equal(full.back, 'cw3-back-seedbag')
  assert.equal(full.tool, 'cw3-tool-gavel')
  assert.equal(full.bottom, 'b7-bottom-wide-denim')
  assert.equal(full.shoes, 'b7-shoe-trail')
  const swapBack = composeTryOnLayers({ back: 'cw4-back-spicepouch', tool: 'cw3-tool-potion' }, [{ slot: 'back', id: 'cw3-back-seedbag' }])
  assert.equal(swapBack.layers.back, 'cw3-back-seedbag')
  assert.equal(swapBack.layers.tool, 'cw3-tool-potion')
  assert.equal(visibleLayers({ back: 'cw3-back-seedbag', tool: 'cw3-tool-gavel' }, 'head').includes('back'), false)
  assert.ok(visibleLayers({ back: 'cw3-back-seedbag', tool: 'cw3-tool-gavel' }, 'full').includes('back'))
  assert.ok(visibleLayers({ back: 'cw3-back-seedbag', tool: 'cw3-tool-gavel' }, 'full').includes('tool'))
  // 旧 B2 白名单/互斥不回归
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', hairClip: 'cw2-clip-molecule' }).hairClip, 'cw2-clip-molecule')
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', ear: 'cw2-ear-crystal' }).ear, undefined)
  assert.deepEqual(resolveWearableConflicts({ mask: 'cw2-mask-butterfly', ear: 'cw2-ear-crystal' }).ear, '')
})

test('B3 云合并 / 旧存档 / 缓存键 / 渲染版本', () => {
  // 每件在自己的槽位读档保留；串槽/未知清空
  for (const item of COLLECTIBLE_WEARABLES_B3_ITEMS) {
    assert.equal(normalizeCompanionLayers({ [item.slot]: item.id })[item.slot], item.id, item.id)
    const otherSlot = item.slot === 'back' ? 'tool' : 'back'
    assert.equal(normalizeCompanionLayers({ [otherSlot]: item.id })[otherSlot], '', `${item.id} 串槽应清空`)
  }
  assert.equal(normalizeCompanionLayers({ hairClip: 'unknown-clip' }).hairClip, '')
  assert.equal(normalizeCompanionLayers({ hair: 'hair-wave', hairClip: 'cw3-clip-letter' }).hair, 'hair-wave')
  // 老存档缺省补空，旧批次不受影响
  const legacy = normalizeCompanionOutfits({ owned: ['hat-paper-boat'], layers: { headwear: 'hat-paper-boat' } })
  for (const slot of ['hairClip', 'ear', 'mask', 'back', 'tool', 'headwear']) assert.equal(typeof legacy.layers[slot], 'string', slot)
  assert.equal(legacy.layers.hairClip, '')
  assert.equal(legacy.layers.ear, '')
  assert.equal(legacy.layers.mask, '')
  assert.equal(legacy.layers.back, '')
  assert.equal(legacy.layers.tool, '')
  assert.equal(legacy.layers.headwear, 'hat-paper-boat')
  // 已拥有 + 已穿保留；未拥有清空
  const owned = ['cw3-hat-feather', 'cw3-clip-oracle', 'cw3-ear-shell', 'cw3-mask-scale', 'cw3-back-seedbag', 'cw3-tool-gavel']
  const layerAll = {
    headwear: 'cw3-hat-feather', hairClip: 'cw3-clip-oracle', ear: 'cw3-ear-shell',
    mask: 'cw3-mask-scale', back: 'cw3-back-seedbag', tool: 'cw3-tool-gavel'
  }
  const kept = normalizeCompanionOutfits({ owned, layers: layerAll }).layers
  for (const [slot, id] of Object.entries(layerAll)) assert.equal(kept[slot], id, slot)
  const dropped = normalizeCompanionOutfits({ owned: [], layers: layerAll }).layers
  for (const slot of Object.keys(layerAll)) assert.equal(dropped[slot], '', slot)
  // 云同步三方合并：各端新增不同槽位，合并后全部保留 owned 并集
  const base = normalizeCompanionOutfits({ owned: [], layers: {} })
  const local = normalizeCompanionOutfits({
    owned: ['cw3-clip-oracle', 'cw3-mask-scale', 'cw3-back-seedbag'],
    layers: { hairClip: 'cw3-clip-oracle', mask: 'cw3-mask-scale', back: 'cw3-back-seedbag' }
  })
  const remote = normalizeCompanionOutfits({
    owned: ['cw3-ear-shell', 'cw3-hat-feather', 'cw3-tool-gavel'],
    layers: { ear: 'cw3-ear-shell', headwear: 'cw3-hat-feather', tool: 'cw3-tool-gavel' }
  })
  const merged = mergeLayerPayload('user', { companionOutfits: base }, { companionOutfits: local }, { companionOutfits: remote })
  assert.equal(merged.companionOutfits.layers.hairClip, 'cw3-clip-oracle')
  assert.equal(merged.companionOutfits.layers.mask, 'cw3-mask-scale')
  assert.equal(merged.companionOutfits.layers.back, 'cw3-back-seedbag')
  assert.equal(merged.companionOutfits.layers.ear, 'cw3-ear-shell')
  assert.equal(merged.companionOutfits.layers.headwear, 'cw3-hat-feather')
  assert.equal(merged.companionOutfits.layers.tool, 'cw3-tool-gavel')
  for (const id of owned) assert.ok(merged.companionOutfits.owned.includes(id), id)
  // 旧默认结构包含 mask（既有槽）
  assert.equal(DEFAULT_COMPANION.companionOutfits.layers.mask, '')

  // 渲染版本提升；缓存键区分发夹/面具/耳饰/背饰/手持
  assert.equal(AVATAR_RENDER_VERSION, 'r8-collectible-wearables-b3')
  const baseOutfit = { top: 'history-robe', hairColor: 'hc-ink' }
  for (const change of [
    { hairClip: 'cw3-clip-oracle' }, { mask: 'cw3-mask-scale' }, { ear: 'cw3-ear-shell' },
    { back: 'cw3-back-seedbag' }, { tool: 'cw3-tool-gavel' }, { headwear: 'cw3-hat-feather' }
  ]) {
    const changed = { ...baseOutfit, ...change }
    assert.notEqual(outfitHash(changed), outfitHash(baseOutfit), JSON.stringify(change))
    const key = createAvatarCacheKey({ baseVersion: 'v1-x', view: 'quiz', outfit: changed, mood: 'neutral', size: 48, dpr: 2, renderVersion: AVATAR_RENDER_VERSION })
    assert.ok(key.includes('r8-collectible-wearables-b3'), key)
    assert.ok(key.includes(outfitHash(changed)), key)
    assert.notEqual(lookSnapshotKey(changed, 'quiz'), lookSnapshotKey(baseOutfit, 'quiz'), JSON.stringify(change))
  }
  // 面饰 + 发夹共存时，隐藏 glasses 后可见签名稳定
  const maskOutfitA = { top: 'history-robe', mask: 'cw3-mask-scale', hairClip: 'cw3-clip-oracle', glasses: 'b6-glass-bolt' }
  const maskOutfitB = { top: 'history-robe', mask: 'cw3-mask-scale', hairClip: 'cw3-clip-oracle' }
  assert.equal(lookSnapshotKey(maskOutfitA, 'head'), lookSnapshotKey(maskOutfitB, 'head'))
})

test('B3 12 件资产入库校验：GLB SHA256/字节/包围盒/renderOrder/透明件；176 商品图；9 件头像 1× 与 2×', async () => {
  for (const [id, expected] of Object.entries(EXPECTED)) {
    const item = COLLECTIBLE_WEARABLES_B3_MAP.get(id)
    const glbPath = path.join(ROOT, 'src', item.model)
    assert.ok(fs.existsSync(glbPath), `${id} 缺少 GLB`)
    const buf = fs.readFileSync(glbPath)
    assert.equal(buf.length, expected.bytes, `${id} GLB 字节`)
    assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), expected.sha, `${id} GLB SHA256 应与包内一致`)
    // 商品图 176×176 WebP
    const thumbPath = path.join(ROOT, 'src/static/xingya-thumbs', `${id}.webp`)
    assert.ok(fs.existsSync(thumbPath), `${id} 缺少商品图`)
    const thumb = fs.readFileSync(thumbPath)
    assert.equal(thumb.subarray(0, 4).toString('ascii'), 'RIFF')
    assert.equal(thumb.subarray(8, 12).toString('ascii'), 'WEBP')
    assert.equal(thumb.subarray(12, 16).toString('ascii'), 'VP8X')
    assert.equal(1 + thumb.readUIntLE(24, 3), 176, `${id} 商品图宽`)
    assert.equal(1 + thumb.readUIntLE(27, 3), 176, `${id} 商品图高`)
    // 解析 GLB：根变换已烘焙，不叠加 placement；包围盒/渲染顺序与包内一致
    const scene = await parseAccessoryGlb(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), item)
    assert.equal(item.placement, undefined, `${id} 不应重复叠加 placement`)
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(scene)
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(box.min.getComponent(i) - item.bounds.min[i]) < 5e-3, `${id} min[${i}]`)
      assert.ok(Math.abs(box.max.getComponent(i) - item.bounds.max[i]) < 5e-3, `${id} max[${i}]`)
    }
    let meshes = 0
    scene.traverse((object) => {
      if (!object.isMesh) return
      meshes += 1
      assert.equal(object.renderOrder, item.renderOrder, `${id} renderOrder`)
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((mat) => {
        if (mat && mat.transparent) assert.equal(mat.depthWrite, false, `${id} 透明件不写深度`)
      })
    })
    assert.ok(meshes > 0, `${id} 无网格`)
    if (expected.visibility === 'head') {
      for (const size of [36, 48, 64]) {
        for (const [suffix, scale] of [['', 1], ['@2x', 2]]) {
          const file = path.join(ROOT, `src/static/xingya-wearables-b3/avatars/${id}-${size}${suffix}.png`)
          assert.ok(fs.existsSync(file), `${id}-${size}${suffix}.png 缺失`)
          const png = fs.readFileSync(file)
          assert.equal(png.readUInt32BE(0), 0x89504e47, `${id}-${size}${suffix} PNG 签名`)
          assert.equal(png.readUInt32BE(16), size * scale, `${id}-${size}${suffix} 宽`)
          assert.equal(png.readUInt32BE(20), size * scale, `${id}-${size}${suffix} 高`)
          assert.equal(png[25], 6, `${id}-${size}${suffix} 应为 RGBA`)
        }
      }
      assert.equal(item.avatars[48], `/static/xingya-wearables-b3/avatars/${id}-48.png`)
      assert.equal(item.avatars2x[48], `/static/xingya-wearables-b3/avatars/${id}-48@2x.png`)
      assert.equal(item.minAvatarSize, 36)
    } else {
      assert.equal(item.avatars, undefined, `${id} 背饰/手持不带头像`)
      assert.equal(item.avatars2x, undefined, id)
    }
  }
})

test('B3 映射汇总与旧批次回归：12 件精确呈现；旧 8 头饰 / 20 配饰 / 8 裤鞋 / B2 12 / B4–B8 58 / apparel 36 不回归', () => {
  assert.equal(HEADWEAR_BATCH1_ITEMS.length, 8)
  assert.equal(ACCESSORY_ITEMS.length, 20)
  assert.equal(BOTTOMS_SHOES_ITEMS.length, 8)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.length, 12)
  assert.equal(COLLECTIBLE_WEARABLES_B4_B8_ITEMS.length, 58)
  assert.equal(APPAREL_HEAD_B1_ITEMS.length, 18)
  assert.equal(APPAREL_BODY_B1_ITEMS.length, 18)
  assert.equal(EXACT_MODEL_IDS.length, 163)
  assert.equal(WEARABLES_B3_MODEL_IDS.length, 12)
  assert.equal(itemById('cw3-mask-scale').slot, 'mask')
  assert.equal(itemById('cw3-clip-oracle').slot, 'hairClip')
  // 旧互斥不回归
  assert.equal(resolveLook({ headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', ear: 'cw2-ear-leaf' }).glasses, 'b6-glass-bolt')
  assert.equal(headwearBlocksHairClip('hat-magnifier', 'cw2-clip-satellite'), true)
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', hairClip: 'cw2-clip-molecule' }).hairClip, 'cw2-clip-molecule')
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', ear: 'cw2-ear-leaf' }).ear, 'cw2-ear-leaf')
  // 映射汇总：旧 186 + B3 12 = 198 精确；成就待定 90 + 12 = 102
  const rows = createItemMapping()
  const summary = mappingSummary(rows)
  assert.equal(summary.exact, 198)
  assert.equal(summary.accessAchievement, 118)
  assert.equal(summary.suitUnlock, 5)
  assert.equal(summary.achievementPending, 2)
  assert.equal(summary.definitionNeeded, 2)
  assert.equal(summary.previewOnly, 0)
  assert.equal(summary.prototypeOnly, 0)
  assert.equal(summary.themePrototypeOnly, 0)
  for (const [id, expected] of Object.entries(EXPECTED)) {
    const row = rows.find((entry) => entry.formalId === id)
    assert.ok(row, id)
    assert.equal(row.modelId, id, id)
    assert.equal(row.renderStatus, 'exact', id)
    assert.equal(row.achievement, ACHIEVEMENT_ITEM_BINDINGS[id].achievementId, id)
    assert.equal(row.accessStatus, 'achievement', id)
    assert.equal(row.achievementStatus, 'linked', id)
    assert.equal(row.price, expected.price, id)
  }
})
