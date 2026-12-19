import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { ITEM_MAP, ALL_ITEMS, SLOT_NAMES, resolveLook, visibleLayers, lookItem } from '../src/v3/catalog.js'
import { ACCESSORY_ITEMS, ACCESSORY_ITEM_MAP, BADGE_OUTFIT_Z } from '../src/v3/accessory-catalog.js'
import {
  SLOT_ITEMS, WARDROBE_SLOTS, SLOT_NAMES as SHOP_SLOT_NAMES, itemById, layerOwnedBy
} from '../src/utils/partnerItems.js'
import { shelfItemsOfSlot, shelfLegacyItemsOfSlot } from '../src/utils/partnerShelf.js'
import { adaptLayers, layersToLook } from '../src/v3/look-adapter.js'
import {
  faceConflict, getFaceProfile, validateFaceCombination, resolveFaceMutex, faceConflictSlots
} from '../src/v3/face-rules.js'
import { normalizeCompanionOutfits, normalizeCompanionLayers } from '../src/utils/layerMerge.js'
import { applyFaceConflicts, buyLayer, buyLayers, wearLayer } from '../src/utils/companion.js'
import { lookSignature, lookSnapshotKey } from '../src/v3/look-snapshot.js'
import { createAvatarCacheKey, outfitHash } from '../src/v3/avatar-cache-key.js'
import {
  WearableRig, buildWearable, itemAnchor, parseAccessoryGlb, decorateAccessoryScene
} from '../src/v3/wearables.js'
import { P1_MODEL_IDS, GLTF_MODEL_IDS, HEADWEAR_MODEL_IDS, BOTTOMS_SHOES_MODEL_IDS, WEARABLES_B2_MODEL_IDS, WEARABLES_B3_MODEL_IDS, WEARABLES_B4_B8_MODEL_IDS, APPAREL_HEAD_B1_MODEL_IDS, APPAREL_BODY_B1_MODEL_IDS, EXACT_MODEL_IDS } from '../src/v3/item-mapping.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// items.json 里的 id / 名称 / 槽位 / 价格 / 取景 / 根位置（正式目录不得漂移）
const EXPECTED = {
  'b6-hat-antenna': { name: '灵感双星天线帽', slot: 'headwear', price: 220, visibility: 'head', pos: [0, 3.9, 0.02] },
  'b6-hat-perfect-orbit': { name: '全对星环', slot: 'headwear', price: 0, visibility: 'head', pos: [0, 3.9, 0], pending: true },
  'b6-glass-bolt': { name: '闪电圆框镜', slot: 'glasses', price: 180, visibility: 'head', pos: [0, 3.1, 0.78] },
  'b6-mask-lucky-star': { name: '幸运星面颊贴', slot: 'mask', price: 120, visibility: 'head', pos: [0.455, 2.925, 0.735] },
  'b6-badge-perfect-star': { name: '全对勾星奖章', slot: 'badge', price: 0, visibility: 'bust', pos: [0.18, 2.24, 0.665], pending: true },
  'b6-tool-pencil': { name: '满分铅笔', slot: 'tool', price: 120, visibility: 'full', pos: [0.32, 1.88, 0.675] },
  'b6-hat-open-book': { name: '翻开答案书', slot: 'headwear', price: 220, visibility: 'head', pos: [0, 4.04, 0.34] },
  'b6-hat-planet-phone': { name: '星球通讯耳机', slot: 'headwear', price: 240, visibility: 'head', pos: [0, 3.88, 0] },
  'b6-glass-heart': { name: '心动爱心镜', slot: 'glasses', price: 180, visibility: 'head', pos: [0, 3.1, 0.79] },
  'b6-glass-check-visor': { name: '全对一体护目镜', slot: 'glasses', price: 200, visibility: 'head', pos: [0, 3.08, 0.86] },
  'b6-mask-check-blush': { name: '对勾腮红', slot: 'mask', price: 120, visibility: 'head', pos: [0, 2.7, 0.755] },
  'b6-mask-rainbow': { name: '彩虹好运面绘', slot: 'mask', price: 120, visibility: 'head', pos: [0, 2.7, 0.755] },
  'b6-glass-monocle': { name: '星轨单片镜', slot: 'glasses', price: 220, visibility: 'head', pos: [0, 3.1, 0.79] },
  'b6-glass-cat-eye': { name: '猫眼飞檐镜', slot: 'glasses', price: 200, visibility: 'head', pos: [0, 3.1, 0.79] },
  'b6-mask-fox': { name: '赤狐半脸面具', slot: 'mask', price: 280, visibility: 'head', pos: [0, 3.09, 0.79] },
  'b6-mask-moon-blindfold': { name: '月影遮光眼罩', slot: 'mask', price: 180, visibility: 'head', pos: [0, 3.115, 0.82] },
  'b6-mask-peacock': { name: '孔雀翎眼影', slot: 'mask', price: 160, visibility: 'head', pos: [0, 3.1, 0.852] },
  'b6-mask-meteor-tear': { name: '流星泪面绘', slot: 'mask', price: 120, visibility: 'head', pos: [0, 3.08, 0.852] },
  'b6-iris-galaxy': { name: '星澜虹膜', slot: 'iris', price: 180, visibility: 'head', pos: [0, 3.115, 0.858] },
  'b6-iris-amber-cat': { name: '琥珀猫瞳', slot: 'iris', price: 160, visibility: 'head', pos: [0, 3.115, 0.858] }
}

test('20 件配饰全部进入 catalog / 商店 / 3D 目录，字段与 items.json 一致', () => {
  assert.equal(ACCESSORY_ITEMS.length, 20)
  assert.equal(new Set(ACCESSORY_ITEMS.map((item) => item.id)).size, 20)
  assert.equal(GLTF_MODEL_IDS.length, 20)
  assert.equal(EXACT_MODEL_IDS.length, P1_MODEL_IDS.length + GLTF_MODEL_IDS.length + HEADWEAR_MODEL_IDS.length + BOTTOMS_SHOES_MODEL_IDS.length + WEARABLES_B2_MODEL_IDS.length + WEARABLES_B3_MODEL_IDS.length + WEARABLES_B4_B8_MODEL_IDS.length + APPAREL_HEAD_B1_MODEL_IDS.length + APPAREL_BODY_B1_MODEL_IDS.length)
  assert.equal(ALL_ITEMS.length, 35)
  for (const [id, expected] of Object.entries(EXPECTED)) {
    const item = ACCESSORY_ITEM_MAP.get(id)
    assert.ok(item, id)
    assert.equal(item.name, expected.name, id)
    assert.equal(item.slot, expected.slot, id)
    assert.equal(item.price, expected.price, id)
    assert.equal(item.visibility, expected.visibility, id)
    assert.equal(item.theme, 'b6', id)
    assert.ok(item.model.endsWith(`/${id}.glb`), id)
    assert.ok(ITEM_MAP.has(id), `${id} 应在 3D 目录`)
    assert.equal(ITEM_MAP.get(id), item, id)
    // 正式商店目录
    const formal = itemById(id)
    assert.ok(formal, `${id} 应在商店目录`)
    assert.equal(formal.name, expected.name)
    assert.equal(formal.slot, expected.slot)
    assert.equal(formal.price, expected.price)
    assert.equal(formal.thumbImage, `/static/xingya-thumbs/${id}.webp`)
    assert.ok(SLOT_ITEMS[expected.slot].some((row) => row[0] === id), `${id} 应在槽位列表`)
    assert.ok(shelfItemsOfSlot(expected.slot).some((entry) => entry.id === id), `${id} 应上架`)
    if (expected.pending) {
      assert.equal(formal.achievementPending, true, id)
      assert.equal(formal.achievement, undefined, `${id} 不得伪造成就 ID`)
      assert.equal(formal.kind, 'achievement', id)
      assert.ok(formal.condition.includes('待产品定义'), id)
    } else {
      assert.equal(formal.achievement, undefined, id)
      assert.equal(formal.kind, 'buy', id)
    }
  }
  assert.equal(SLOT_NAMES.iris, '虹膜')
  assert.equal(SHOP_SLOT_NAMES.iris, '虹膜')
  assert.ok(WARDROBE_SLOTS.includes('iris'))
  assert.equal(new Set(WARDROBE_SLOTS).size, WARDROBE_SLOTS.length)
})

test('两件成就待定配饰不可金币购买、不写 owned，仅可试穿或已拥有时穿戴', () => {
  for (const id of ['b6-hat-perfect-orbit', 'b6-badge-perfect-star']) {
    const item = itemById(id)
    assert.equal(item.achievementPending, true)
    assert.equal(layerOwnedBy(id, [], []), false)
    const before = { coins: 10000, companionOutfits: { layers: {}, owned: [] } }
    const bought = buyLayer(before, item.slot, id)
    assert.equal(bought.result.ok, false, id)
    assert.equal(bought.result.reason, 'locked', id)
    assert.equal(bought.data.coins, 10000, id)
    assert.equal(bought.data.companionOutfits.owned.includes(id), false, id)
    const batch = buyLayers(before, [{ slot: item.slot, id }])
    assert.equal(batch.result.ok, false, id)
    assert.equal(batch.result.reason, 'locked', id)
    assert.equal(batch.data.coins, 10000, id)
    // 未授权穿戴被拒
    const worn = wearLayer(before, item.slot, id, false)
    assert.equal(worn.result.ok, false, id)
  }
  // 18 件金币件可正常购买，价格按 items.json
  for (const item of ACCESSORY_ITEMS.filter((entry) => entry.kind === 'buy')) {
    const before = { coins: 10000, companionOutfits: { layers: {}, owned: [] } }
    const result = buyLayer(before, item.slot, item.id)
    assert.equal(result.result.ok, true, item.id)
    assert.equal(result.result.cost, item.price, item.id)
    assert.equal(result.data.companionOutfits.layers[item.slot], item.id, item.id)
  }
})

test('脸部互斥规则迁移：同槽、glasses+mask、面绘、iris 与老存档/五学科眼镜', () => {
  assert.equal(faceConflict('b6-glass-monocle', 'b6-glass-cat-eye').code, 'same-glasses')
  assert.equal(faceConflict('b6-mask-fox', 'b6-mask-moon-blindfold').code, 'same-mask')
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-iris-amber-cat').code, 'same-iris')
  assert.equal(faceConflict('face-mark', 'b6-mask-peacock').code, 'face-paint-layers-overlap')
  assert.equal(faceConflict('face-mark', 'b6-mask-meteor-tear').code, 'face-paint-layers-overlap')
  assert.ok(faceConflict('b6-mask-peacock', 'b6-mask-check-blush'))
  for (const glasses of ['b6-glass-monocle', 'b6-glass-cat-eye', 'glass-round', 'face-glasses']) {
    for (const mask of ['b6-mask-fox', 'b6-mask-moon-blindfold', 'b6-mask-peacock', 'mask-eye', 'face-mask']) {
      assert.equal(faceConflict(glasses, mask).code, 'glasses-mask-current-v1-mutex', `${glasses}+${mask}`)
    }
  }
  // iris 与透明镜片 / 眼孔面具 / 不遮瞳面绘 / 旧眼孔面罩共存
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-glass-monocle'), null)
  assert.equal(faceConflict('b6-iris-amber-cat', 'b6-glass-heart'), null)
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-mask-fox'), null)
  assert.equal(faceConflict('b6-iris-amber-cat', 'mask-eye'), null)
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-mask-lucky-star'), null)
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-mask-peacock'), null)
  assert.equal(validateFaceCombination(['b6-iris-galaxy', 'b6-glass-monocle']).ok, true)
  // iris 与遮光/不透明/未知覆盖拒绝
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-mask-moon-blindfold').code, 'iris-hidden-by-mask')
  assert.equal(faceConflict('b6-iris-amber-cat', 'glass-sun').code, 'iris-hidden-by-opaque-lenses')
  assert.equal(faceConflict('b6-iris-galaxy', 'face-mask').code, 'iris-hidden-by-mask')
  assert.equal(faceConflict('b6-iris-galaxy', 'face-glasses').code, 'iris-hidden-by-unknown-glasses')
  assert.equal(faceConflict('b6-iris-galaxy', 'history-glasses').code, 'iris-hidden-by-unknown-glasses')
  assert.equal(faceConflict('b6-iris-galaxy', 'chemistry-goggles').code, 'iris-hidden-by-unknown-glasses')
  for (const id of ['glass-sun', 'glass-round', 'glass-square', 'glass-star', 'face-glasses', 'face-mask', 'mask-eye', 'mask-butterfly', 'mask-full', 'mask-companion', 'face-mark']) {
    assert.ok(getFaceProfile(id), id)
  }
  // 同槽 + 老存档冲突
  assert.equal(faceConflict('face-glasses', 'b6-glass-monocle').code, 'same-glasses')
  assert.equal(faceConflict('face-mask', 'b6-mask-fox').code, 'same-mask')
  // 三件收集全部冲突
  const combo = validateFaceCombination(['b6-iris-galaxy', 'b6-iris-amber-cat', 'b6-mask-moon-blindfold'])
  assert.equal(combo.ok, false)
  assert.ok(combo.conflicts.length >= 2)
})

test('look-adapter 保留 mask 到渲染，新增 iris 精确槽，兼容老存档与五学科眼镜', () => {
  const masked = adaptLayers({ mask: 'b6-mask-fox', glasses: 'b6-glass-heart' }, 60, 'history')
  assert.equal(masked.look.mask, 'b6-mask-fox')
  assert.equal(masked.look.glasses, undefined)
  assert.equal(masked.resolutions.find((row) => row.slot === 'mask').status, 'exact')
  assert.equal(masked.resolutions.find((row) => row.slot === 'glasses').status, 'suppressed-by-mask')
  // mask 仍抑制 glasses（beta.7 行为保持）
  assert.equal(layersToLook({ mask: 'mask-eye', glasses: 'glass-star' }).glasses, undefined)
  // 透明镜 + iris 允许多层
  const both = adaptLayers({ glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }, 60, 'history')
  assert.equal(both.look.glasses, 'b6-glass-bolt')
  assert.equal(both.look.iris, 'b6-iris-galaxy')
  assert.equal(both.resolutions.find((row) => row.slot === 'iris').status, 'exact')
  // iris + 眼孔面具 / 不遮瞳面绘允许
  assert.equal(layersToLook({ mask: 'b6-mask-fox', iris: 'b6-iris-amber-cat' }).iris, 'b6-iris-amber-cat')
  assert.equal(layersToLook({ mask: 'b6-mask-peacock', iris: 'b6-iris-galaxy' }).iris, 'b6-iris-galaxy')
  // iris + 遮光眼罩拒绝
  const blind = adaptLayers({ mask: 'b6-mask-moon-blindfold', iris: 'b6-iris-galaxy' }, 60, 'history')
  assert.equal(blind.look.mask, 'b6-mask-moon-blindfold')
  assert.equal(blind.look.iris, undefined)
  assert.equal(blind.resolutions.find((row) => row.slot === 'iris').status, 'suppressed-by-face-cover')
  // 老存档 face-mask：保留在 look（无 3D 模型），抑制 glasses 并拒绝 iris
  const legacyMask = adaptLayers({ mask: 'face-mask', glasses: 'glass-star', iris: 'b6-iris-galaxy' }, 60, 'history')
  assert.equal(legacyMask.look.mask, 'face-mask')
  assert.equal(legacyMask.look.glasses, undefined)
  assert.equal(legacyMask.look.iris, undefined)
  assert.equal(legacyMask.resolutions.find((row) => row.slot === 'mask').status, 'not-3d')
  // 老存档 face-glasses：占 glasses，回退主题镜渲染，但按未知覆盖拒绝 iris
  const legacyGlasses = adaptLayers({ glasses: 'face-glasses', iris: 'b6-iris-galaxy' }, 60, 'history')
  assert.equal(legacyGlasses.look.glasses, 'history-glasses')
  assert.equal(legacyGlasses.resolutions.find((row) => row.slot === 'glasses').status, 'theme-fallback')
  assert.equal(legacyGlasses.look.iris, undefined)
  // 五学科眼镜 unknown coverage 拒绝 iris
  assert.equal(layersToLook({ glasses: 'geography-glasses', iris: 'b6-iris-galaxy' }).iris, undefined)
  // 旧透明镜 glass-round 规则允许 iris；墨镜 glass-sun 拒绝
  assert.equal(layersToLook({ glasses: 'glass-round', iris: 'b6-iris-galaxy' }).iris, 'b6-iris-galaxy')
  assert.equal(layersToLook({ glasses: 'glass-sun', iris: 'b6-iris-galaxy' }).iris, undefined)
  // resolveLook 保留 mask / iris，并执行互斥
  assert.equal(resolveLook({ mask: 'b6-mask-lucky-star', iris: 'b6-iris-galaxy' }).iris, 'b6-iris-galaxy')
  assert.equal(resolveLook({ mask: 'b6-mask-moon-blindfold', iris: 'b6-iris-galaxy' }).iris, undefined)
  assert.equal(resolveLook({ mask: 'b6-mask-fox', glasses: 'b6-glass-heart' }).glasses, undefined)
  assert.ok(lookItem('face-mask'))
  assert.ok(visibleLayers({ headwear: 'b6-hat-antenna', iris: 'b6-iris-galaxy' }, 'head').includes('iris'))
})

test('穿戴/购买时新件优先：脸部冲突自动摘下并兼容老存档', () => {
  const outfits = { layers: { mask: 'b6-mask-lucky-star', glasses: 'glass-round' } }
  const removed = applyFaceConflicts(outfits, 'glasses', 'b6-glass-bolt')
  assert.ok(removed.some((row) => row.slot === 'mask'))
  assert.equal(outfits.layers.mask, '')
  // 戴 iris 到遮光眼罩：眼罩被摘下
  const outfits2 = { layers: { mask: 'b6-mask-moon-blindfold' } }
  applyFaceConflicts(outfits2, 'iris', 'b6-iris-galaxy')
  assert.equal(outfits2.layers.mask, '')
  // 戴遮光眼罩到 iris：iris 被摘下
  const outfits3 = { layers: { iris: 'b6-iris-galaxy' } }
  applyFaceConflicts(outfits3, 'mask', 'b6-mask-moon-blindfold')
  assert.equal(outfits3.layers.iris, '')
  // 透明镜 + iris 不互相摘除
  const outfits4 = { layers: { glasses: 'b6-glass-bolt' } }
  assert.equal(applyFaceConflicts(outfits4, 'iris', 'b6-iris-galaxy').length, 0)
  // 面绘与旧 face-mark 互斥
  const outfits5 = { layers: { face: 'face-mark', iris: 'b6-iris-galaxy' } }
  applyFaceConflicts(outfits5, 'mask', 'b6-mask-check-blush')
  assert.equal(outfits5.layers.face, '')
  assert.equal(outfits5.layers.iris, 'b6-iris-galaxy')
  assert.deepEqual(faceConflictSlots({ glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }, 'mask', 'b6-mask-moon-blindfold').sort(), ['glasses', 'iris'])
})

test('老存档归一化与合并保留 iris，清理脸部冲突，不丢老存档 face-glasses / face-mask', () => {
  const normalized = normalizeCompanionOutfits({
    owned: ['b6-iris-galaxy', 'b6-mask-fox', 'b6-glass-bolt'],
    layers: { iris: 'b6-iris-galaxy', mask: 'b6-mask-fox', glasses: 'b6-glass-bolt', face: 'face-mark' }
  }).layers
  assert.equal(normalized.iris, 'b6-iris-galaxy')
  assert.equal(normalized.mask, 'b6-mask-fox')
  assert.equal(normalized.glasses, '')
  assert.equal(normalized.face, '')
  // 老存档脸饰槽迁移
  const migrated = normalizeCompanionLayers({ face: 'face-glasses' })
  assert.equal(migrated.face, '')
  assert.equal(migrated.glasses, 'face-glasses')
  const migratedMask = normalizeCompanionLayers({ face: 'face-mask' })
  assert.equal(migratedMask.mask, 'face-mask')
  // 读写档：已拥有新件保留，含 iris；默认 layers 含 iris 槽
  const saved = normalizeCompanionOutfits({
    owned: ['b6-iris-galaxy', 'b6-glass-bolt'],
    layers: { glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }
  })
  assert.equal(saved.layers.glass, undefined)
  assert.equal(saved.layers.glasses, 'b6-glass-bolt')
  assert.equal(saved.layers.iris, 'b6-iris-galaxy')
  const empty = normalizeCompanionOutfits({})
  assert.equal(empty.layers.iris, '')
  // 遮光眼罩老档 + iris 脏数据：读档时保守丢弃 iris
  const dirty = normalizeCompanionOutfits({ owned: ['b6-mask-moon-blindfold', 'b6-iris-galaxy'], layers: { mask: 'b6-mask-moon-blindfold', iris: 'b6-iris-galaxy' } })
  assert.equal(dirty.layers.mask, 'b6-mask-moon-blindfold')
  assert.equal(dirty.layers.iris, '')
  // 老 face-mask 与 iris 脏数据：保留面罩、丢弃 iris
  const legacyDirty = normalizeCompanionOutfits({ owned: ['face-mask', 'b6-iris-galaxy'], layers: { mask: 'face-mask', iris: 'b6-iris-galaxy' } })
  assert.equal(legacyDirty.layers.mask, 'face-mask')
  assert.equal(legacyDirty.layers.iris, '')
  assert.equal(resolveFaceMutex({ mask: 'b6-mask-fox', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }).iris, 'b6-iris-galaxy')
})

test('组合头像缓存键含 iris、上衣与抑制后的可见搭配；换 iris 必然失效', () => {
  const base = { headwear: 'b6-hat-planet-phone', iris: 'b6-iris-galaxy', top: 'history-robe' }
  assert.equal(outfitHash(base), outfitHash({ top: 'history-robe', iris: 'b6-iris-galaxy', headwear: 'b6-hat-planet-phone' }))
  assert.notEqual(outfitHash(base), outfitHash({ ...base, iris: 'b6-iris-amber-cat' }))
  assert.notEqual(outfitHash(base), outfitHash({ ...base, top: 'top-robe' }))
  const keyArgs = {
    outfit: { iris: 'b6-iris-galaxy' },
    baseVersion: 'v1-c12e55be',
    view: 'head',
    mood: 'happy',
    size: 64,
    dpr: 1,
    renderVersion: 'r2-beta8'
  }
  const key = createAvatarCacheKey(keyArgs)
  assert.equal(key.split(':').length, 7)
  assert.notEqual(key, createAvatarCacheKey({ ...keyArgs, dpr: 2 }))
  assert.notEqual(key, createAvatarCacheKey({ ...keyArgs, size: 48 }))
  assert.notEqual(key, createAvatarCacheKey({ ...keyArgs, mood: 'think' }))
  assert.notEqual(key, createAvatarCacheKey({ ...keyArgs, renderVersion: 'r3' }))
  assert.notEqual(key, createAvatarCacheKey({ ...keyArgs, outfit: { iris: 'b6-iris-amber-cat' } }))
  // lookSignature / snapshot key：换 iris 变化
  const lookA = layersToLook({ glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }, 60, 'history')
  const lookB = layersToLook({ glasses: 'b6-glass-bolt', iris: 'b6-iris-amber-cat' }, 60, 'history')
  assert.notEqual(lookSignature(lookA), lookSignature(lookB))
  assert.notEqual(lookSnapshotKey(lookA, 'quiz'), lookSnapshotKey(lookB, 'quiz'))
  // mask 抑制 glasses：最终可见 look 与签名不含被抑制的 glasses
  const suppressed = layersToLook({ mask: 'b6-mask-lucky-star', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }, 60, 'history')
  assert.equal(suppressed.glasses, undefined)
  assert.ok(!JSON.stringify(suppressed).includes('b6-glass-bolt'))
  const noGlasses = layersToLook({ mask: 'b6-mask-lucky-star', iris: 'b6-iris-galaxy' }, 60, 'history')
  assert.equal(lookSignature(suppressed), lookSignature(noGlasses))
  // 眼镜 ± iris 键不同
  const plainGlasses = layersToLook({ glasses: 'b6-glass-bolt' }, 60, 'history')
  assert.notEqual(lookSignature(lookA), lookSignature(plainGlasses))
  // 空装扮签名稳定
  assert.equal(lookSignature(layersToLook({}, 60, 'history')), lookSignature(layersToLook({}, 60, 'biology')))
})

function readGlb(id) {
  const buffer = fs.readFileSync(path.join(ROOT, 'src/static/xingya-accessories', `${id}.glb`))
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
}

function arrayBufferOf(filePath) {
  const buffer = fs.readFileSync(filePath)
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
}

test('20 件 GLB 与 176 WebP 均已入库；GLB 解析后根节点位置、渲染顺序、透明材质符合接入包', async () => {
  for (const [id, expected] of Object.entries(EXPECTED)) {
    const item = ITEM_MAP.get(id)
    const glbPath = path.join(ROOT, 'src', item.model)
    assert.ok(fs.existsSync(glbPath), `${id} 缺少 GLB`)
    const thumb = path.join(ROOT, 'src/static/xingya-thumbs', `${id}.webp`)
    assert.ok(fs.existsSync(thumb), `${id} 缺少 176 商品图`)
    const buf = fs.readFileSync(thumb)
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF')
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP')
    // 176×176（VP8X 头）
    assert.equal(buf.subarray(12, 16).toString('ascii'), 'VP8X')
    assert.equal(1 + buf.readUIntLE(24, 3), 176, `${id} 宽应为 176`)
    assert.equal(1 + buf.readUIntLE(27, 3), 176, `${id} 高应为 176`)

    const scene = await parseAccessoryGlb(readGlb(id), item)
    const root = scene.getObjectByName(id)
    assert.ok(root, `${id} GLB 缺少命名根节点`)
    expected.pos.forEach((value, index) => {
      assert.ok(Math.abs(root.position.getComponent(index) - value) < 1e-4, `${id} 根位置[${index}]`)
    })
    let meshes = 0
    let transparent = 0
    scene.traverse((object) => {
      if (!object.isMesh) return
      meshes += 1
      assert.equal(object.renderOrder, item.renderOrder, `${id} renderOrder`)
      if (object.material.transparent) {
        transparent += 1
        assert.equal(object.material.depthWrite, false, `${id} 透明材质应关闭深度写入`)
      }
    })
    assert.ok(meshes > 0, `${id} 解析后无网格`)
    if (item.slot === 'glasses') assert.ok(transparent > 0, `${id} 应有透明镜片材质`)
  }
})

test('奖章按上衣切换 outfitZ；铅笔按口袋位；iris 独立 socket', async () => {
  const badge = ITEM_MAP.get('b6-badge-perfect-star')
  const glb = readGlb(badge.id)
  const base = await parseAccessoryGlb(glb, badge)
  assert.equal(base.getObjectByName(badge.id).position.z, BADGE_OUTFIT_Z.clean)
  for (const [top, z] of Object.entries(BADGE_OUTFIT_Z)) {
    const scene = await parseAccessoryGlb(glb, badge, top)
    assert.ok(Math.abs(scene.getObjectByName(badge.id).position.z - z) < 1e-6, `${top} z=${z}`)
  }
  const pencil = ITEM_MAP.get('b6-tool-pencil')
  assert.equal(itemAnchor('tool', pencil.id), 'pocket')
  assert.equal(itemAnchor('tool'), 'right-hand')
  assert.equal(itemAnchor('iris'), 'iris')
  const pencilScene = await parseAccessoryGlb(readGlb(pencil.id), pencil)
  const root = pencilScene.getObjectByName(pencil.id)
  assert.ok(Math.abs(root.position.x - 0.32) < 1e-4 && Math.abs(root.position.y - 1.88) < 1e-4 && Math.abs(root.position.z - 0.675) < 1e-4)
  // 铅笔模型在 +X 口袋位，不能被镜像到 -X
  assert.ok(root.position.x > 0)
  // 渲染顺序：面绘/腮红/眼影 3 < 眼罩/狐面/iris 4 < 眼镜 5
  assert.equal(ITEM_MAP.get('b6-mask-rainbow').renderOrder, 3)
  assert.equal(ITEM_MAP.get('b6-mask-moon-blindfold').renderOrder, 4)
  assert.equal(ITEM_MAP.get('b6-mask-fox').renderOrder, 4)
  assert.equal(ITEM_MAP.get('b6-iris-galaxy').renderOrder, 4)
  assert.equal(ITEM_MAP.get('b6-glass-bolt').renderOrder, 5)
})

test('WearableRig 支持 iris/mask 槽同槽替换、取景过滤与旧件资源释放', async () => {
  const rig = new WearableRig({ loadAccessory: async () => null })
  rig.applyLook({ mask: 'b6-mask-fox', iris: 'b6-iris-galaxy', headwear: 'b6-hat-antenna' })
  const mask = rig.root.getObjectByName('wear-b6-mask-fox')
  const iris = rig.root.getObjectByName('wear-b6-iris-galaxy')
  const hat = rig.root.getObjectByName('wear-b6-hat-antenna')
  assert.ok(mask && iris && hat)
  assert.equal(mask.userData.slot, 'mask')
  assert.equal(iris.userData.slot, 'iris')
  rig.setView('head')
  assert.equal(mask.visible, true)
  assert.equal(iris.visible, true)
  assert.equal(hat.visible, true)
  // 同槽替换移除旧对象
  rig.applyLook({ mask: 'b6-mask-lucky-star', iris: 'b6-iris-amber-cat' })
  assert.equal(rig.root.getObjectByName('wear-b6-mask-fox'), undefined)
  assert.equal(rig.root.getObjectByName('wear-b6-iris-galaxy'), undefined)
  assert.ok(rig.root.getObjectByName('wear-b6-mask-lucky-star'))
  assert.ok(rig.root.getObjectByName('wear-b6-iris-amber-cat'))
  // 卸下 iris 后清空
  rig.applyLook({ mask: 'b6-mask-lucky-star' })
  assert.equal(rig.root.getObjectByName('wear-b6-iris-amber-cat'), undefined)
  rig.dispose()
  assert.equal(rig.root.children.length, 0)
  assert.equal(rig.disposed, true)
  // 老存档 face-mask / mask-eye 只参与互斥，不创建 3D 对象
  const legacyRig = new WearableRig({ loadAccessory: async () => null })
  legacyRig.applyLook({ mask: 'face-mask', glasses: 'b6-glass-bolt' })
  assert.equal(legacyRig.root.children.length, 0)
  legacyRig.dispose()
  // 异步加载：whenReady 等到模型挂上；换装后过期加载结果不污染新搭配且释放资源
  const fakeScene = (id) => {
    const scene = new THREE.Group()
    const node = new THREE.Group()
    node.name = id
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial())
    node.add(mesh)
    scene.add(node)
    return scene
  }
  let resolveLoad
  const slowRig = new WearableRig({
    loadAccessory: (item) => new Promise((resolve) => {
      resolveLoad = () => resolve(fakeScene(item.id))
    })
  })
  slowRig.applyLook({ iris: 'b6-iris-galaxy' })
  const pending = slowRig.whenReady()
  resolveLoad()
  await pending
  const loadedIris = slowRig.root.getObjectByName('wear-b6-iris-galaxy')
  assert.ok(loadedIris)
  assert.ok(loadedIris.getObjectByName('b6-iris-galaxy'))
  assert.equal(loadedIris.userData.loaded, true)
  slowRig.dispose()
})

test('buildWearable 为 GLB 配饰返回占位对象，装饰函数可独立应用 outfitZ 与材质', () => {
  const badge = ITEM_MAP.get('b6-badge-perfect-star')
  const object = buildWearable(badge)
  assert.equal(object.name, `wear-${badge.id}`)
  assert.equal(object.userData.slot, 'badge')
  assert.equal(object.userData.accessoryModel, badge.model)
  const group = new THREE.Group()
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.2 }))
  const node = new THREE.Group()
  node.name = badge.id
  node.position.set(0.18, 2.24, 0.665)
  node.add(mesh)
  group.add(node)
  const rootScene = new THREE.Group()
  rootScene.add(group)
  decorateAccessoryScene(badge, rootScene, 'morality-vest')
  assert.equal(node.position.z, BADGE_OUTFIT_Z['morality-vest'])
  assert.equal(mesh.renderOrder, badge.renderOrder)
  assert.equal(mesh.material.depthWrite, false)
})
