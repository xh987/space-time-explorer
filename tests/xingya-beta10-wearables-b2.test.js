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
  COLLECTIBLE_WEARABLES_B2_ITEMS, COLLECTIBLE_WEARABLES_B2_IDS, COLLECTIBLE_WEARABLES_B2_MAP
} from '../src/v3/collectible-wearables-b2.js'
import { HEADWEAR_BATCH1_ITEMS, HEADWEAR_BATCH1_IDS } from '../src/v3/headwear-batch1.js'
import { ACCESSORY_ITEMS } from '../src/v3/accessory-catalog.js'
import { BOTTOMS_SHOES_ITEMS } from '../src/v3/bottoms-shoes-catalog.js'
import {
  FULL_COVERAGE_HEADWEAR, HAIRCLIP_HEADWEAR_CONFLICTS, headwearBlocksHairClip,
  wearableConflictSlots, resolveWearableConflicts
} from '../src/v3/wearable-conflicts.js'
import {
  SLOT_ITEMS, WARDROBE_SLOTS, SLOT_NAMES as SHOP_SLOT_NAMES, itemsOfSlot, itemById, layerOwnedBy
} from '../src/utils/partnerItems.js'
import { shelfItemsOfSlot } from '../src/utils/partnerShelf.js'
import { DEFAULT_COMPANION, normalizeCompanionLayers, normalizeCompanionOutfits, mergeLayerPayload } from '../src/utils/layerMerge.js'
import { adaptLayers, layersToLook } from '../src/v3/look-adapter.js'
import { faceConflict, getFaceProfile, resolveFaceMutex } from '../src/v3/face-rules.js'
import { applyFaceConflicts, buyLayer, buyLayers, wearLayer, composeTryOnLayers } from '../src/utils/companion.js'
import { AVATAR_RENDER_VERSION, lookSignature, lookSnapshotKey } from '../src/v3/look-snapshot.js'
import { WearableRig, parseAccessoryGlb } from '../src/v3/wearables.js'
import { createItemMapping, mappingSummary, WEARABLES_B2_MODEL_IDS, EXACT_MODEL_IDS, NON_3D_SLOTS } from '../src/v3/item-mapping.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// Node 下解析带贴图 GLB：GLTFLoader 依赖浏览器全局 self/URL
globalThis.self = globalThis
if (!globalThis.URL.createObjectURL) globalThis.URL.createObjectURL = () => ''
if (!globalThis.URL.revokeObjectURL) globalThis.URL.revokeObjectURL = () => ''

// items.json 验收快照：id / 名称 / 槽位 / 价格 / 来源藏品 / 取景 / GLB SHA256
const EXPECTED = {
  'cw2-hat-nest': { name: '栖枝鸟巢帽', slot: 'headwear', price: 220, source: 'bio-014', visibility: 'head', sha: '5cc3bdc73c190af7d8b62698185dab71a2ca2295e00b3fbc6c3b1ea26b3f3fb1' },
  'cw2-hat-fox': { name: '趴趴狐头顶帽', slot: 'headwear', price: 260, source: 'geo-013', visibility: 'head', sha: '200f64a9886be39e04028b662932ffa858c4131fc30785381e06502c9b3851c3' },
  'cw2-clip-satellite': { name: '东方红卫星发夹', slot: 'hairClip', price: 200, source: 'his-020', visibility: 'head', sha: '3dd3e9410984ab665825649122ec101193f2936b6fb4a26f0d5f80a31341c3de' },
  'cw2-clip-constitution': { name: '宪法书签流苏发夹', slot: 'hairClip', price: 180, source: 'mor-001', visibility: 'head', sha: '764cd2db3905416e0ac1eb0b24c5851121fbec3d014b48fbe75b8dc97ec23492' },
  'cw2-clip-molecule': { name: '分子彩球发夹', slot: 'hairClip', price: 160, source: 'che-011', visibility: 'head', sha: 'dec7c49c6e3c394aa0f0f95c13a05c36cb15c2b512697dbd0530c3c39e4f8f45' },
  'cw2-clip-coin': { name: '半两方孔发扣', slot: 'hairClip', price: 180, source: 'his-004', visibility: 'head', sha: '4761c32c9bb75e99c1338884b84809419a160228c80e65cff9b5adf7868b8605' },
  'cw2-ear-leaf': { name: '叶脉垂坠耳饰', slot: 'ear', price: 140, source: 'bio-001', visibility: 'head', sha: 'efbe136087b473b674c67a13bd043add6ff19abcf09a291419c65d338d85dee9' },
  'cw2-ear-crystal': { name: '明矾晶簇耳坠', slot: 'ear', price: 160, source: 'che-004', visibility: 'head', sha: '98a9b92f428e741e842c3168ab2e2d0526789f26a6a81c5ef328e37060359bff' },
  'cw2-mask-butterfly': { name: '蝶翼侧颊面具', slot: 'mask', price: 180, source: 'bio-009', visibility: 'head', sha: '6da612ab5ae882fc7dc13902aa6ee573a2ad4104c62ce8877e2e0fa0809e95ad' },
  'cw2-back-yarn': { name: '毛线团小背包', slot: 'back', price: 240, source: 'geo-004', visibility: 'full', sha: '5d774fe8e91dc57b8f5fda67a6cd6450ea9f89d5a62eaf980fcfd78cf6002c6c' },
  'cw2-tool-compass': { name: '航海罗盘握具', slot: 'tool', price: 200, source: 'geo-020', visibility: 'full', sha: '027724c5e2f086b36c257633dd71ac4226ac00d80c2d5e39c0de4131c6c7bcd2' },
  'cw2-tool-sand': { name: '撒哈拉沙瓶握具', slot: 'tool', price: 180, source: 'geo-017', visibility: 'full', sha: '9f9e3a446b8a1a3ce3b168cd149188d330b959a222b9ca77fbc9112d000c35f7' }
}

// 关键顶点包围盒（与包内 items.json validation.bounds 一致）
const BOUNDS = {
  'cw2-clip-satellite': { min: [0.378, 3.403, 0.335], max: [1.088, 3.99, 0.775] },
  'cw2-clip-constitution': { min: [-0.886, 3.486, 0.343], max: [-0.529, 4.191, 0.569] },
  'cw2-clip-molecule': { min: [0.387, 3.503, 0.306], max: [1.02, 4.07, 0.733] },
  'cw2-clip-coin': { min: [-0.948, 3.452, 0.366], max: [-0.457, 3.942, 0.589] },
  'cw2-hat-nest': { min: [-0.51, 3.808, -0.532], max: [0.688, 4.589, 0.546] },
  'cw2-hat-fox': { min: [-0.321, 3.534, 0.026], max: [0.536, 4.502, 0.726] },
  'cw2-ear-leaf': { min: [-1.047, 2.759, 0.283], max: [1.047, 3.343, 0.451] },
  'cw2-ear-crystal': { min: [-1.148, 2.76, 0.169], max: [1.177, 3.293, 0.565] },
  'cw2-mask-butterfly': { min: [0.462, 2.513, 0.016], max: [1.088, 3.247, 0.836] },
  'cw2-back-yarn': { min: [-0.376, 1.605, -1.228], max: [0.636, 2.721, -0.234] },
  'cw2-tool-compass': { min: [0.471, 1.065, 0.467], max: [0.972, 1.849, 0.74] },
  'cw2-tool-sand': { min: [0.503, 0.864, 0.438], max: [1.0, 1.692, 0.797] }
}

test('beta.10 B2 12 件进入 catalog / 商店 / 3D 目录，条目与价格按 items.json；绑定星芽成就', () => {
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.length, 12)
  assert.equal(COLLECTIBLE_WEARABLES_B2_IDS.length, 12)
  assert.equal(new Set(COLLECTIBLE_WEARABLES_B2_IDS).size, 12)
  assert.equal(WEARABLES_B2_MODEL_IDS.length, 12)
  assert.equal(EXACT_MODEL_IDS.length, 163)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.filter((item) => item.slot === 'headwear').length, 2)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.filter((item) => item.slot === 'hairClip').length, 4)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.filter((item) => item.slot === 'ear').length, 2)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.filter((item) => item.slot === 'mask').length, 1)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.filter((item) => item.slot === 'back').length, 1)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.filter((item) => item.slot === 'tool').length, 2)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.filter((item) => item.visibility === 'head' && item.avatars).length, 9)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.filter((item) => item.visibility === 'full').length, 3)
  for (const [id, expected] of Object.entries(EXPECTED)) {
    const item = COLLECTIBLE_WEARABLES_B2_MAP.get(id)
    assert.ok(item, id)
    assert.equal(item.name, expected.name, id)
    assert.equal(item.slot, expected.slot, id)
    assert.equal(item.price, expected.price, id)
    assert.equal(item.theme, 'cw2', id)
    assert.equal(item.visibility, expected.visibility, id)
    assert.equal(item.sourceCollectibleId, expected.source, id)
    assert.ok(item.model.endsWith(`xingya-wearables-b2/models/${id}.glb`), id)
    // 绑定星芽成就：不可金币购买；内容审核件未批准前锁定
    const binding = ACHIEVEMENT_ITEM_BINDINGS[id]
    assert.ok(binding, `${id} 应有星芽成就绑定`)
    assert.equal(item.achievement, binding.achievementId, id)
    assert.equal(item.achievementPending, false, id)
    assert.equal(item.kind, 'achievement', id)
    assert.equal(Boolean(item.contentHold), binding.contentHold, id)
    assert.ok(item.condition.includes(binding.achievementName), id)
    const formal = itemById(id)
    assert.ok(formal, `${id} 应在正式商店目录`)
    assert.equal(formal.name, expected.name, id)
    assert.equal(formal.slot, expected.slot, id)
    assert.equal(formal.price, expected.price, id)
    assert.equal(formal.achievement, binding.achievementId, id)
    assert.equal(formal.achievementPending, undefined, id)
    assert.equal(formal.kind, 'achievement', id)
    assert.equal(formal.theme, 'cw2', id)
    assert.equal(formal.thumbImage, `/static/xingya-thumbs/${id}.webp`, id)
    assert.equal(formal.sourceCollectibleId, expected.source, id)
    assert.equal(formal.minSize, expected.visibility === 'head' ? 56 : 327, id)
    assert.equal(formal.minAvatarSize, expected.visibility === 'head' ? 36 : undefined, id)
    assert.ok(SLOT_ITEMS[expected.slot].some((row) => row[0] === id), `${id} 应在槽位列表`)
    assert.ok(shelfItemsOfSlot(expected.slot).some((entry) => entry.id === id), `${id} 应上架`)
    assert.ok(ITEM_MAP.has(id), `${id} 应在 3D 目录`)
    assert.equal(layerOwnedBy(id, [], []), false, `${id} 未拥有时锁定`)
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
  // 12 个来源藏品 id 均在旅途收藏数据内，且名称与 items.json 来源一致
  const collectibleSource = fs.readFileSync(path.join(ROOT, 'src/data/collectibles.js'), 'utf8')
  for (const item of COLLECTIBLE_WEARABLES_B2_ITEMS) {
    assert.ok(collectibleSource.includes(`id: '${item.sourceCollectibleId}'`), `${item.id} 来源藏品 ${item.sourceCollectibleId}`)
    assert.ok(collectibleSource.includes(`name: '${item.sourceCollectibleName}'`), `${item.id} 来源藏品名 ${item.sourceCollectibleName}`)
  }
})

test('hairClip 为独立层：不复用发型槽，商品/货架/默认存档/云合并均可承载', () => {
  assert.equal(SLOT_NAMES.hairClip, '发夹')
  assert.equal(SHOP_SLOT_NAMES.hairClip, '发夹')
  assert.ok(SLOT_ORDER.includes('hairClip'))
  assert.ok(WARDROBE_SLOTS.includes('hairClip'))
  assert.notEqual(SLOT_NAMES.hairClip, SLOT_NAMES.hair)
  assert.equal(new Set(WARDROBE_SLOTS).size, WARDROBE_SLOTS.length)
  assert.equal('hairClip' in DEFAULT_COMPANION.companionOutfits.layers, true)
  assert.equal(DEFAULT_COMPANION.companionOutfits.layers.hairClip, '')
  // 发夹只占 hairClip，不进 hair 列表；发型 9 件与发饰互不影响
  assert.equal(itemsOfSlot('hair').length, 9)
  assert.equal(itemsOfSlot('hairClip').length, 47)
  assert.equal(itemsOfSlot('ear').length, 14)
  for (const item of COLLECTIBLE_WEARABLES_B2_ITEMS.filter((entry) => entry.slot === 'hairClip')) {
    assert.equal(itemById(item.id).slot, 'hairClip')
    assert.ok(!SLOT_ITEMS.hair.some((row) => row[0] === item.id))
    assert.ok(SLOT_ITEMS.hairClip.some((row) => row[0] === item.id))
  }
  // 读档：合法 cw2 发夹保留，串槽/未知件清空，发型槽独立保留
  const normalized = normalizeCompanionLayers({
    hair: 'hair-wave', hairClip: 'cw2-clip-satellite', ear: 'cw2-ear-leaf', headwear: 'cw2-hat-fox'
  })
  assert.equal(normalized.hair, 'hair-wave')
  assert.equal(normalized.hairClip, 'cw2-clip-satellite')
  assert.equal(normalized.ear, 'cw2-ear-leaf')
  assert.equal(normalized.headwear, 'cw2-hat-fox')
  assert.equal(normalizeCompanionLayers({ hairClip: 'cw2-hat-nest' }).hairClip, '')
  assert.equal(normalizeCompanionLayers({ headwear: 'cw2-clip-coin' }).headwear, '')
  assert.equal(normalizeCompanionLayers({ hairClip: 'unknown-clip' }).hairClip, '')
  // 云同步三方合并保留 hairClip 槽
  const base = normalizeCompanionOutfits({ owned: [], layers: {} })
  const local = normalizeCompanionOutfits({ owned: ['cw2-clip-satellite'], layers: { hairClip: 'cw2-clip-satellite' } })
  const merged = mergeLayerPayload('user', { companionOutfits: base }, { companionOutfits: local }, { companionOutfits: base })
  assert.equal(merged.companionOutfits.layers.hairClip, 'cw2-clip-satellite')
})

test('按实际佩戴位置互斥：发夹与头饰/眼镜/面饰/耳饰、晶簇耳坠与蝶翼面具、手持与背饰', () => {
  assert.deepEqual([...FULL_COVERAGE_HEADWEAR].sort(), ['hat-hood', 'helm-diver', 'helm-knight'])
  // 全包头盔/帽兜：所有发夹被隐藏
  for (const clipId of HAIRCLIP_HEADWEAR_CONFLICTS ? Object.keys(HAIRCLIP_HEADWEAR_CONFLICTS) : []) {
    for (const helmet of FULL_COVERAGE_HEADWEAR) {
      assert.equal(headwearBlocksHairClip(helmet, clipId), true, `${helmet} × ${clipId}`)
      assert.equal(layersToLook({ headwear: helmet, hairClip: clipId }).hairClip, undefined, `${helmet} × ${clipId}`)
    }
  }
  // 位置可共存：发夹 + 眼镜 / 面饰 / 耳饰 / 普通头饰（实测无穿插）
  const coex = layersToLook({
    headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-satellite',
    glasses: 'b6-glass-bolt', ear: 'cw2-ear-leaf'
  }, 60, 'history')
  assert.equal(coex.headwear, 'cw2-hat-nest')
  assert.equal(coex.hairClip, 'cw2-clip-satellite')
  assert.equal(coex.glasses, 'b6-glass-bolt')
  assert.equal(coex.ear, 'cw2-ear-leaf')
  assert.equal(layersToLook({ hairClip: 'cw2-clip-molecule', mask: 'cw2-mask-butterfly' }).mask, 'cw2-mask-butterfly')
  assert.equal(layersToLook({ hairClip: 'cw2-clip-molecule', mask: 'cw2-mask-butterfly' }).hairClip, 'cw2-clip-molecule')
  // 逐件穿插：satellite × 放大镜冲突，但与火箭帽/纸船帽/皇冠共存
  assert.equal(layersToLook({ headwear: 'hat-magnifier', hairClip: 'cw2-clip-satellite' }).hairClip, undefined)
  assert.equal(layersToLook({ headwear: 'hat-rocket', hairClip: 'cw2-clip-satellite' }).hairClip, 'cw2-clip-satellite')
  assert.equal(layersToLook({ headwear: 'hat-paper-boat', hairClip: 'cw2-clip-coin' }).hairClip, 'cw2-clip-coin')
  assert.equal(layersToLook({ headwear: 'crown-cards', hairClip: 'cw2-clip-constitution' }).hairClip, 'cw2-clip-constitution')
  // 宪法发夹 × 火箭帽/宽檐帽冲突；分子发夹 × B2 狐帽冲突，但卫星发夹可与非冲突头饰共存
  assert.equal(layersToLook({ headwear: 'hat-rocket', hairClip: 'cw2-clip-constitution' }).hairClip, undefined)
  assert.equal(layersToLook({ headwear: 'geography-hat', hairClip: 'cw2-clip-constitution' }).hairClip, undefined)
  assert.equal(layersToLook({ headwear: 'cw2-hat-fox', hairClip: 'cw2-clip-molecule' }).hairClip, undefined)
  assert.equal(layersToLook({ headwear: 'cw2-hat-fox', hairClip: 'cw2-clip-coin' }).hairClip, 'cw2-clip-coin')
  assert.equal(layersToLook({ headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-molecule' }).hairClip, 'cw2-clip-molecule')
  // 蝶翼侧颊面具 × 明矾晶簇耳坠实际穿插，互斥；与叶脉耳饰共存
  assert.equal(faceConflict('cw2-mask-butterfly', 'b6-iris-galaxy'), null)
  assert.equal(getFaceProfile('cw2-mask-butterfly').eyeCoverage, 'none')
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', ear: 'cw2-ear-crystal' }).ear, undefined)
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', ear: 'cw2-ear-leaf' }).ear, 'cw2-ear-leaf')
  assert.deepEqual(resolveWearableConflicts({ mask: 'cw2-mask-butterfly', ear: 'cw2-ear-crystal' }).ear, '')
  // 新件优先（穿戴冲突收集）
  const clipToFox = { layers: { hairClip: 'cw2-clip-molecule' } }
  const removed = applyFaceConflicts(clipToFox, 'headwear', 'cw2-hat-fox')
  assert.deepEqual(removed.map((row) => row.slot), ['hairClip'])
  assert.equal(clipToFox.layers.hairClip, '')
  const hatToClip = { layers: { headwear: 'hat-rocket' } }
  const removedHat = applyFaceConflicts(hatToClip, 'hairClip', 'cw2-clip-constitution')
  assert.deepEqual(removedHat.map((row) => row.slot), ['headwear'])
  assert.equal(hatToClip.layers.headwear, '')
  const coexistHat = { layers: { headwear: 'hat-rocket' } }
  assert.deepEqual(applyFaceConflicts(coexistHat, 'hairClip', 'cw2-clip-satellite'), [])
  assert.equal(coexistHat.layers.headwear, 'hat-rocket')
  const earVsMask = { layers: { ear: 'cw2-ear-crystal' } }
  assert.deepEqual(applyFaceConflicts(earVsMask, 'mask', 'cw2-mask-butterfly').map((row) => row.slot), ['ear'])
  assert.equal(earVsMask.layers.ear, '')
  const maskVsEar = { layers: { mask: 'cw2-mask-butterfly' } }
  assert.deepEqual(applyFaceConflicts(maskVsEar, 'ear', 'cw2-ear-crystal').map((row) => row.slot), ['mask'])
  assert.equal(maskVsEar.layers.mask, '')
  // 戴潜水盔真删 hairClip（与 glasses/mask/ear 同一持久化语义）
  const diver = { layers: { hairClip: 'cw2-clip-satellite', ear: 'cw2-ear-leaf' } }
  const diverRemoved = applyFaceConflicts(diver, 'headwear', 'helm-diver')
  assert.deepEqual(diverRemoved.map((row) => row.slot).sort(), ['ear', 'hairClip'])
  assert.equal(diver.layers.hairClip, '')
  // 读档归一化：头饰优先隐藏冲突发夹，面具优先隐藏冲突耳坠；不误伤共存件
  const cleaned = normalizeCompanionOutfits({
    owned: ['hat-rocket', 'cw2-clip-constitution', 'cw2-clip-satellite', 'cw2-mask-butterfly', 'cw2-ear-crystal'],
    layers: { headwear: 'hat-rocket', hairClip: 'cw2-clip-constitution', mask: 'cw2-mask-butterfly', ear: 'cw2-ear-crystal' }
  }).layers
  assert.equal(cleaned.headwear, 'hat-rocket')
  assert.equal(cleaned.hairClip, '')
  assert.equal(cleaned.mask, 'cw2-mask-butterfly')
  assert.equal(cleaned.ear, '')
  const keep = normalizeCompanionOutfits({
    owned: ['hat-rocket', 'cw2-clip-satellite', 'cw2-mask-butterfly', 'cw2-ear-leaf'],
    layers: { headwear: 'hat-rocket', hairClip: 'cw2-clip-satellite', mask: 'cw2-mask-butterfly', ear: 'cw2-ear-leaf' }
  }).layers
  assert.equal(keep.hairClip, 'cw2-clip-satellite')
  assert.equal(keep.ear, 'cw2-ear-leaf')
  // 手持单槽、背饰与现有背饰互斥：同槽只能存一件；试穿同槽替换旧件
  const tools = COLLECTIBLE_WEARABLES_B2_ITEMS.filter((item) => item.slot === 'tool')
  assert.equal(tools.length, 2)
  assert.ok(tools.every((item) => item.slot === 'tool'))
  assert.ok(shelfItemsOfSlot('tool').filter((item) => item.id.startsWith('cw2-tool-')).length === 2)
  assert.ok(shelfItemsOfSlot('back').some((item) => item.id === 'cw2-back-yarn'))
  assert.ok(shelfItemsOfSlot('back').some((item) => item.id === 'back-expedition'))
  const tryTool = composeTryOnLayers({ tool: 'cw2-tool-compass', back: 'back-expedition' }, [
    { slot: 'tool', id: 'cw2-tool-sand' },
    { slot: 'back', id: 'cw2-back-yarn' }
  ])
  assert.equal(tryTool.layers.tool, 'cw2-tool-sand')
  assert.equal(tryTool.layers.back, 'cw2-back-yarn')
  // 独立 hairClip 槽不会与发型冲突：同戴发型 + 发夹两者均保留
  const withHair = adaptLayers({ hair: 'hair-wave', hairClip: 'cw2-clip-satellite' }, 60, 'history')
  assert.equal(withHair.look.hairClip, 'cw2-clip-satellite')
  assert.equal(withHair.resolutions.find((row) => row.slot === 'hairClip').status, 'exact')
  // 试穿合成：冲突时新试穿件优先并报告被替换件
  const tryClip = composeTryOnLayers({ headwear: 'hat-magnifier' }, [{ slot: 'hairClip', id: 'cw2-clip-satellite' }])
  assert.equal(tryClip.layers.hairClip, 'cw2-clip-satellite')
  assert.deepEqual(tryClip.removed.map((row) => row.slot), ['headwear'])
  assert.equal(tryClip.layers.headwear, '')
})

test('适配器 / 渲染器 / 快照：新槽位精确进入 look、RIG 支持同槽替换与取景，签名失效', async () => {
  for (const id of COLLECTIBLE_WEARABLES_B2_IDS) {
    const item = ITEM_MAP.get(id)
    const adapted = adaptLayers({ [item.slot]: id }, 60, 'history')
    assert.equal(adapted.look[item.slot], id, id)
    assert.equal(adapted.resolutions.find((row) => row.slot === item.slot).status, 'exact', id)
  }
  // 未知发夹 / 老 2D 耳饰不进 3D look；旧耳饰数据不报错
  const unknownClip = adaptLayers({ hairClip: 'cw2-clip-unknown' }, 60, 'history')
  assert.equal(unknownClip.look.hairClip, undefined)
  assert.equal(unknownClip.resolutions.find((row) => row.slot === 'hairClip').status, 'not-3d')
  const oldEar = adaptLayers({ ear: 'ear-hoop' }, 60, 'history')
  assert.equal(oldEar.look.ear, undefined)
  assert.equal(oldEar.resolutions.find((row) => row.slot === 'ear').status, 'not-3d')
  // 潜水盔压制 hairClip + ear；普通帽/无冲突保留
  const diver = adaptLayers({ headwear: 'helm-diver', hairClip: 'cw2-clip-coin', ear: 'cw2-ear-crystal' }, 60, 'history')
  assert.equal(diver.look.headwear, 'helm-diver')
  assert.equal(diver.look.hairClip, undefined)
  assert.equal(diver.look.ear, undefined)
  assert.equal(diver.resolutions.find((row) => row.slot === 'hairClip').status, 'suppressed-by-headwear')
  const fox = adaptLayers({ headwear: 'cw2-hat-fox', hairClip: 'cw2-clip-molecule' }, 60, 'history')
  assert.equal(fox.look.hairClip, undefined)
  assert.equal(fox.resolutions.find((row) => row.slot === 'hairClip').status, 'suppressed-by-headwear')
  const hood = adaptLayers({ headwear: 'hat-hood', hairClip: 'cw2-clip-satellite' }, 60, 'history')
  assert.equal(hood.look.hairClip, undefined)
  assert.equal(hood.resolutions.find((row) => row.slot === 'hairClip').status, 'suppressed-by-headwear')
  // 蝶翼面具压制晶簇耳坠（resolveLook 兜底）
  const butterfly = adaptLayers({ mask: 'cw2-mask-butterfly', ear: 'cw2-ear-crystal' }, 60, 'history')
  assert.equal(butterfly.look.mask, 'cw2-mask-butterfly')
  assert.equal(butterfly.look.ear, undefined)
  // 可见层过滤：头部件 head 可见；背饰/手持仅 full 可见
  assert.ok(visibleLayers({ headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-satellite', ear: 'cw2-ear-leaf', mask: 'cw2-mask-butterfly' }, 'head').includes('hairClip'))
  const fullLook = { back: 'cw2-back-yarn', tool: 'cw2-tool-compass' }
  assert.equal(visibleLayers(fullLook, 'head').includes('back'), false)
  assert.ok(visibleLayers(fullLook, 'full').includes('back'))
  // 缓存签名随发夹/耳饰/面具/背饰/手持变化；renderVersion 已提升
  assert.equal(AVATAR_RENDER_VERSION, 'r8-collectible-wearables-b3')
  const base = layersToLook({}, 60, 'history')
  const clipLook = layersToLook({ hairClip: 'cw2-clip-satellite' }, 60, 'history')
  const clipLook2 = layersToLook({ hairClip: 'cw2-clip-coin' }, 60, 'history')
  assert.notEqual(lookSignature(base), lookSignature(clipLook))
  assert.notEqual(lookSignature(clipLook), lookSignature(clipLook2))
  assert.ok(lookSignature(clipLook).startsWith(`${AVATAR_RENDER_VERSION}|`))
  assert.notEqual(lookSnapshotKey(base, 'quiz', 64), lookSnapshotKey(clipLook, 'quiz', 64))
  assert.notEqual(lookSnapshotKey(base, 'full', 160), lookSnapshotKey(layersToLook({ back: 'cw2-back-yarn' }, 60, 'history'), 'full', 160))
  assert.notEqual(lookSnapshotKey(base, 'full', 160), lookSnapshotKey(layersToLook({ tool: 'cw2-tool-sand' }, 60, 'history'), 'full', 160))

  // WearableRig：hairClip/ear/mask/back/tool 都建对象并能同槽替换；head 档隐藏 full 件
  const scenes = new Map()
  const loader = async (item) => {
    const scene = new THREE.Group()
    scene.add(new THREE.Group())
    scene.children[0].name = item.id
    scenes.set(item.id, scene)
    return scene
  }
  const rig = new WearableRig({ loadAccessory: loader })
  rig.setView('head')
  const look = resolveLook({
    headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-satellite', ear: 'cw2-ear-leaf',
    mask: 'cw2-mask-butterfly', back: 'cw2-back-yarn', tool: 'cw2-tool-compass'
  })
  rig.applyLook(look)
  await rig.whenReady()
  assert.ok(rig.root.getObjectByName('wear-cw2-clip-satellite'))
  assert.ok(rig.root.getObjectByName('wear-cw2-ear-leaf'))
  assert.ok(rig.root.getObjectByName('wear-cw2-mask-butterfly'))
  assert.equal(rig.root.children.find((child) => child.userData.slot === 'hairClip').visible, true)
  assert.equal(rig.root.children.find((child) => child.userData.slot === 'tool').visible, false)
  assert.equal(rig.root.children.find((child) => child.userData.slot === 'back').visible, false)
  rig.setView('full')
  assert.equal(rig.root.children.find((child) => child.userData.slot === 'tool').visible, true)
  assert.equal(rig.root.children.find((child) => child.userData.slot === 'back').visible, true)
  rig.applyLook({ headwear: 'cw2-hat-fox', hairClip: 'cw2-clip-coin', ear: 'cw2-ear-crystal', tool: 'cw2-tool-sand' })
  await rig.whenReady()
  assert.equal(rig.root.getObjectByName('wear-cw2-clip-satellite'), undefined)
  assert.equal(rig.root.getObjectByName('wear-cw2-ear-leaf'), undefined)
  assert.equal(rig.root.getObjectByName('wear-cw2-tool-compass'), undefined)
  assert.ok(rig.root.getObjectByName('wear-cw2-clip-coin'))
  assert.ok(rig.root.getObjectByName('wear-cw2-ear-crystal'))
  assert.ok(rig.root.getObjectByName('wear-cw2-tool-sand'))
  rig.dispose()
})

test('12 件资产入库校验：GLB SHA256 / 顶点包围盒 / 渲染顺序 / 透明材质；9 件头部头像 1× 与 2×', async () => {
  for (const [id, expected] of Object.entries(EXPECTED)) {
    const item = ITEM_MAP.get(id)
    const glbPath = path.join(ROOT, 'src', item.model)
    assert.ok(fs.existsSync(glbPath), `${id} 缺少 GLB`)
    const buf = fs.readFileSync(glbPath)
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
    // 解析 GLB：根变换已烘焙（不叠加 placement），网格 renderOrder 与边界符合 items.json
    const scene = await parseAccessoryGlb(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), item)
    assert.equal(item.placement, undefined, `${id} 不应重复叠加 placement`)
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(scene)
    const exp = BOUNDS[id]
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(box.min.getComponent(i) - exp.min[i]) < 5e-3, `${id} min[${i}]`)
      assert.ok(Math.abs(box.max.getComponent(i) - exp.max[i]) < 5e-3, `${id} max[${i}]`)
    }
    let meshes = 0
    scene.traverse((object) => {
      if (!object.isMesh) return
      meshes += 1
      assert.equal(object.renderOrder, item.renderOrder, `${id} renderOrder`)
      if (object.material.transparent) assert.equal(object.material.depthWrite, false, `${id} 透明件不写深度`)
    })
    assert.ok(meshes > 0, `${id} 无网格`)
    // 9 件头部商品带 36/48/64 和 2× 头像；背饰/手持无头像
    if (expected.visibility === 'head') {
      for (const size of [36, 48, 64]) {
        for (const [suffix, scale] of [['', 1], ['@2x', 2]]) {
          const file = path.join(ROOT, `src/static/xingya-wearables-b2/avatars/${id}-${size}${suffix}.png`)
          assert.ok(fs.existsSync(file), `${id}-${size}${suffix}.png 缺失`)
          const png = fs.readFileSync(file)
          assert.equal(png.readUInt32BE(0), 0x89504e47, `${id}-${size}${suffix} PNG 签名`)
          assert.equal(png.readUInt32BE(16), size * scale, `${id}-${size}${suffix} 宽`)
          assert.equal(png.readUInt32BE(20), size * scale, `${id}-${size}${suffix} 高`)
          assert.equal(png[25], 6, `${id}-${size}${suffix} 应为 RGBA`)
        }
      }
      assert.equal(item.avatars[48], `/static/xingya-wearables-b2/avatars/${id}-48.png`)
      assert.equal(item.avatars2x[48], `/static/xingya-wearables-b2/avatars/${id}-48@2x.png`)
    } else {
      assert.equal(item.avatars, undefined, `${id} 背饰/手持不带头像`)
      assert.equal(item.avatars2x, undefined, id)
    }
  }
})

test('旧批次不回归：8 头饰 / 20 配饰 / 8 裤鞋 / 8 发色 / 潜水盔 / 映射汇总', () => {
  assert.equal(HEADWEAR_BATCH1_ITEMS.length, 8)
  assert.equal(HEADWEAR_BATCH1_IDS.length, 8)
  assert.equal(ACCESSORY_ITEMS.length, 20)
  assert.equal(BOTTOMS_SHOES_ITEMS.length, 8)
  assert.equal(itemsOfSlot('hairColor').length, 8)
  // 潜水盔仍清 glasses/mask/ear，并新增清 hairClip；普通帽保留其它头部件
  const diver = layerOwnedBy('helm-diver', [], []) === false
  assert.equal(diver, true)
  const diverItem = ITEM_MAP.get('helm-diver')
  assert.deepEqual(diverItem.clearSlotsOnWear, ['glasses', 'mask', 'ear', 'hairClip'])
  assert.equal(resolveFaceMutex({ headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', ear: 'cw2-ear-leaf' }).glasses, 'b6-glass-bolt')
  // 映射汇总：92 精确 3D，18 成就联动，14 成就待定（b6 2 + B2 12）
  const rows = createItemMapping()
  const summary = mappingSummary(rows)
  assert.equal(summary.exact, 198)
  assert.equal(summary.accessAchievement, 118)
  assert.equal(summary.achievementPending, 2)
  assert.equal(summary.definitionNeeded, 2)
  assert.equal(summary.previewOnly, 0)
  assert.equal(summary.prototypeOnly, 0)
  for (const id of COLLECTIBLE_WEARABLES_B2_IDS) {
    const row = rows.find((entry) => entry.formalId === id)
    assert.ok(row, id)
    assert.equal(row.modelId, id, id)
    assert.equal(row.renderStatus, 'exact', id)
    assert.equal(row.achievement, ACHIEVEMENT_ITEM_BINDINGS[id].achievementId, id)
    assert.equal(row.accessStatus, 'achievement', id)
    assert.equal(row.achievementStatus, 'linked', id)
    assert.equal(row.price, EXPECTED[id].price, id)
  }
  assert.equal(NON_3D_SLOTS.has('ear'), false)
})
