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
  APPAREL_HEAD_B1_ITEMS, APPAREL_HEAD_B1_IDS, APPAREL_HEAD_B1_MAP, APPAREL_HEAD_B1_TAG
} from '../src/v3/apparel-head-b1.js'
import {
  APPAREL_BODY_B1_ITEMS, APPAREL_BODY_B1_IDS, APPAREL_BODY_B1_MAP, APPAREL_BODY_B1_TAG
} from '../src/v3/apparel-body-b1.js'
import { HEADWEAR_BATCH1_ITEMS } from '../src/v3/headwear-batch1.js'
import { ACCESSORY_ITEMS } from '../src/v3/accessory-catalog.js'
import { BOTTOMS_SHOES_ITEMS, BOTTOMS_SHOES_ITEM_MAP, BOTTOMS_SHOES_DESIGN } from '../src/v3/bottoms-shoes-catalog.js'
import { COLLECTIBLE_WEARABLES_B2_ITEMS } from '../src/v3/collectible-wearables-b2.js'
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
import { faceConflict, getFaceProfile, resolveFaceMutex } from '../src/v3/face-rules.js'
import { applyFaceConflicts, buyLayer, buyLayers, wearLayer, composeTryOnLayers } from '../src/utils/companion.js'
import { AVATAR_RENDER_VERSION, lookSignature, lookSnapshotKey } from '../src/v3/look-snapshot.js'
import { createAvatarCacheKey, outfitHash } from '../src/v3/avatar-cache-key.js'
import { WearableRig, buildWearable, parseAccessoryGlb } from '../src/v3/wearables.js'
import { resolveLowerRecolor, paintLowerRegions, LOWER_SKIN_COLOR } from '../src/v3/lower-layers.js'
import { recolorXingyaImageData, applyCoatPattern } from '../src/v3/appearance.js'
import {
  createItemMapping, mappingSummary, EXACT_MODEL_IDS,
  APPAREL_HEAD_B1_MODEL_IDS, APPAREL_BODY_B1_MODEL_IDS
} from '../src/v3/item-mapping.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// Node 下解析带贴图 GLB：GLTFLoader 依赖浏览器全局 self/URL
globalThis.self = globalThis
if (!globalThis.URL.createObjectURL) globalThis.URL.createObjectURL = () => ''
if (!globalThis.URL.revokeObjectURL) globalThis.URL.revokeObjectURL = () => ''

// 来自 xingya-apparel-head-b1/items.json：id / 名称 / 槽位 / 建议价 / GLB SHA256 / 字节 / renderOrderHint / 包围盒
const HEAD = {
  'ah1-hat-crane': { name: '纸鹤侧戴小帽', slot: 'headwear', price: 180, sha: '4a62c56bd18db7ce4c30ccaa55934100e0a25c551c854ce29c185dcc55d08337', bytes: 264304, ro: 40, min: [-0.7160590212687811, 3.65, -0.4762739878892898], max: [0.6312474566698074, 4.4495669287879265, 0.4662739878892898] },
  'ah1-hat-windmill': { name: '四叶风车小帽', slot: 'headwear', price: 180, sha: '3e735fb4d4867f9432a18cb96bf60c3882887d78d14777049f3b2dde68826aa3', bytes: 179736, ro: 40, min: [-0.5332, 3.63, -0.44689200997352596], max: [0.5332, 4.518864900054616, 0.43689200997352595] },
  'ah1-hat-strawberry': { name: '草莓甜心小帽', slot: 'headwear', price: 180, sha: 'faea834e1f7302d9d91c7af08ec02823190eff2e8185476d980ae5039f70aed3', bytes: 174440, ro: 40, min: [-0.558, 3.63, -0.4764799952507019], max: [0.558, 4.5152414447673115, 0.44647999525070187] },
  'ah1-hat-acorn': { name: '圆顶橡果小帽', slot: 'headwear', price: 180, sha: 'c34af6f618217e561e9e681793c0fb08445dfff474ea6ec22a86f1cb44045387', bytes: 174696, ro: 40, min: [-0.558, 3.6, -0.4864799952507019], max: [0.558, 4.533, 0.43647999525070186] },
  'ah1-hat-teapot': { name: '暖暖小茶壶帽', slot: 'headwear', price: 180, sha: '02bbd9605aab1263eaf557b4b84a9a63d33bee13c17682d8d35a1617384fb475', bytes: 110608, ro: 40, min: [-0.6061399984359741, 3.61, -0.4960679805278778], max: [0.6619999999999999, 4.395, 0.4660679805278778] },
  'ah1-hat-kite': { name: '菱格风筝小帽', slot: 'headwear', price: 180, sha: '0df5e42216417c1e9eacac03b2b237abf0795fb64e117cc2d12a5c3b0101856f', bytes: 197924, ro: 40, min: [-0.5207999999999999, 3.482450672959837, -0.44709801733493804], max: [0.5207999999999999, 4.555325809538201, 0.417098017334938] },
  'ah1-glass-hex': { name: '蜂巢六边镜', slot: 'glasses', price: 220, sha: '1511c767c042ebe13b940aed21640e535225b5e7f96cbe8850e6982d193a438b', bytes: 124748, ro: 32, min: [-1.079972505569458, 2.7830546963214875, 0.40612824440002443], max: [1.079972505569458, 3.3769453036785126, 0.9744985580444335] },
  'ah1-glass-browline': { name: '复古眉线半框镜', slot: 'glasses', price: 220, sha: '95213494d70ec1c855f64810c734feff3b69bdf74f5cdd3861eabe107a24f2d8', bytes: 130188, ro: 32, min: [-1.079972505569458, 2.861000003218651, 0.40612824440002443], max: [1.079972505569458, 3.329833479523659, 0.9957215461134911] },
  'ah1-glass-rimless': { name: '轻量无框椭圆镜', slot: 'glasses', price: 220, sha: '65af073c02a39a7b1aa75f65535932cdd8b10b35a7fa12a93b11c26abdfa277e', bytes: 161016, ro: 32, min: [-1.079972505569458, 2.893584327697754, 0.40612824440002443], max: [1.079972505569458, 3.266415672302246, 0.9744985580444335] },
  'ah1-glass-shutter': { name: '圆钝百叶镜', slot: 'glasses', price: 220, sha: '8e5b38b190cd02da76f1f1ab142720b650c595b3a9c384e6a02807cdf29d0bd9', bytes: 206984, ro: 32, min: [-1.079972505569458, 2.8559999930858613, 0.40612824440002443], max: [1.079972505569458, 3.304000006914139, 0.983000000372529] },
  'ah1-clip-music': { name: '音符发夹', slot: 'hairClip', price: 160, sha: '5a2cc51c5d3b0ca1b9bc3125102da6d025a27a636800d537e8c89fa52b618a63', bytes: 91548, ro: 30, min: [-0.6936386875410862, 3.374670403653356, 0.5991104924454231], max: [-0.36740536216157654, 3.7291296620442465, 0.7524690813043219] },
  'ah1-clip-bow': { name: '圆角蝴蝶结发夹', slot: 'hairClip', price: 160, sha: '4ba508762122141468f78217b0bed97c0d3e7acdb9c95bb80e7a50e3fc232921', bytes: 158256, ro: 30, min: [0.28659237947846866, 3.3269736748172805, 0.5901207855263729], max: [0.7732250794980253, 3.6722052911961183, 0.7949698670708873] },
  'ah1-clip-daisy': { name: '小雏菊发夹', slot: 'hairClip', price: 160, sha: '2785a65c2872203c46a82b49720c5b1fed0c7912ef8bee17ee64b89dcce37b0f', bytes: 131224, ro: 30, min: [-0.7291900862000784, 3.3168068156763537, 0.6392248286593679], max: [-0.3659191345290083, 3.6813633308977116, 0.8412849339787687] },
  'ah1-clip-pearl': { name: '三珍珠发夹', slot: 'hairClip', price: 160, sha: 'df2c0f76a48e6335ebdf576d344f6a3425924d1c5b4a0337b19997c332f46988', bytes: 65104, ro: 30, min: [0.38577134668040836, 3.326260666237295, 0.6080802684689524], max: [0.7512088542076525, 3.5937985762860785, 0.8161088526232343] },
  'ah1-clip-key': { name: '小圆钥匙发夹', slot: 'hairClip', price: 160, sha: '0ec2ef5fa12a95ceedfc53e2c8472f7ca6f640de756df082e873d0d25bcb6efd', bytes: 92496, ro: 30, min: [-0.6585693602446254, 3.3162787814269525, 0.6190354590663113], max: [-0.4538305172744685, 3.735236923405968, 0.7733346243229937] },
  'ah1-clip-brush': { name: '小画笔画夹', slot: 'hairClip', price: 160, sha: '4a0f00aaef28ff528736ce2664939f947b11653af1499284896872e1fffdd25e', bytes: 86724, ro: 30, min: [0.5107603173036834, 3.3266777991087406, 0.6195690142639102], max: [0.6487581147138151, 3.754580125307732, 0.787528447039958] },
  'ah1-ear-cherry': { name: '樱桃耳坠', slot: 'ear', price: 170, sha: '1f6a392d5c6b321df919636d101bd9df6e282637072900a03ae30631e7cdcfc8', bytes: 98508, ro: 28, min: [-1.1540156963467598, 2.42, 0.17446590960025787], max: [1.1540156963467598, 3.046339511871338, 0.48912506341934203] },
  'ah1-ear-bell': { name: '圆铃耳坠', slot: 'ear', price: 160, sha: '5f67f8ce3e664505c4be8c735b8f4031162659e43b6ee70b21752281521226a0', bytes: 100972, ro: 28, min: [-1.135000005364418, 2.4250000000000003, 0.17446590960025787], max: [1.135000005364418, 3.046339511871338, 0.47500000536441805] }
}

// 来自 xingya-apparel-body-b1/items.json：id / 名称 / 槽位 / 建议价 / GLB SHA256 / 字节 / coat 字段 / 下半身字段
const BODY = {
  'b7-coat-cloud': { name: '云纹研学衣', slot: 'top', price: 190, sha: null, bytes: null, coat: '#74b9a5', pattern: '#f5edda', motif: 'cloud', base: null, expose: false, covers: false, shorts: null },
  'b7-coat-orbit': { name: '星轨探索衣', slot: 'top', price: 210, sha: null, bytes: null, coat: '#5e83b8', pattern: '#f1cd68', motif: 'orbit', base: null, expose: false, covers: false, shorts: null },
  'b7-coat-wave': { name: '海浪考察衣', slot: 'top', price: 200, sha: null, bytes: null, coat: '#4f9fb4', pattern: '#d9f0ec', motif: 'wave', base: null, expose: false, covers: false, shorts: null },
  'b7-coat-leaf': { name: '叶脉自然衣', slot: 'top', price: 190, sha: null, bytes: null, coat: '#79a96b', pattern: '#f2e7bc', motif: 'leaf', base: null, expose: false, covers: false, shorts: null },
  'b7-coat-atom': { name: '原子实验衣', slot: 'top', price: 220, sha: null, bytes: null, coat: '#8878b8', pattern: '#bfe7e2', motif: 'atom', base: null, expose: false, covers: false, shorts: null },
  'b7-coat-sun': { name: '暖阳骑行衣', slot: 'top', price: 200, sha: null, bytes: null, coat: '#d48a61', pattern: '#ffe6a3', motif: 'sun', base: null, expose: false, covers: false, shorts: null },
  'b7-bottom-wide-denim': { name: '宽腿牛仔裤', slot: 'bottom', price: 200, sha: '4ab925b3a355a57a8998e2362849aed1d6138b45436e52a809ebb7b59aeb27e8', bytes: 126176, coat: null, pattern: null, motif: null, base: { pants: '#527aa3', boots: '#3f5d7d' }, expose: false, covers: false, shorts: null },
  'b7-bottom-side-track': { name: '星条运动裤', slot: 'bottom', price: 180, sha: 'c669b872d488974ebc4cdb65cb2eb2131572c7bea431fa1402661ff7ddab6512', bytes: 108552, coat: null, pattern: null, motif: null, base: { pants: '#4f8e87', boots: '#3b6e69' }, expose: false, covers: false, shorts: null },
  'b7-bottom-corduroy': { name: '灯芯绒直筒裤', slot: 'bottom', price: 190, sha: '912508b739d5e8de3bb746c449697ac4214fbd89a803494217d5cefa5f1db34e', bytes: 157596, coat: null, pattern: null, motif: null, base: { pants: '#9a7251', boots: '#73543d' }, expose: false, covers: false, shorts: null },
  'b7-bottom-winter-cargo': { name: '御寒工装裤', slot: 'bottom', price: 220, sha: 'a197a914cab14a3f8efe5ede249b0aaddefe422dc5874fb44167258a6bb99bbd', bytes: 172688, coat: null, pattern: null, motif: null, base: { pants: '#6b7552', boots: '#4d563d' }, expose: false, covers: false, shorts: null },
  'b7-shoe-mary-jane': { name: '星扣玛丽珍', slot: 'shoes', price: 160, sha: 'a9600cc6025f0d5e04862098fa41deb0e0f0caee7c4d5c06796a4009d7d4df46', bytes: 236496, coat: null, pattern: null, motif: null, base: { boots: '#8d5c72' }, expose: false, covers: false, shorts: '#f3ecd9' },
  'b7-shoe-high-canvas': { name: '高帮星纹帆布鞋', slot: 'shoes', price: 170, sha: 'f831ccc8646a5bfdb9062a2544c544745c9bb91feeb54b11211cc77a6826ef05', bytes: 420764, coat: null, pattern: null, motif: null, base: { boots: '#e4dcc8' }, expose: false, covers: true, shorts: '#e4dcc8' },
  'b7-shoe-loafer': { name: '复古乐福鞋', slot: 'shoes', price: 180, sha: 'f75fdf0a8125a921fd781b6328ea92adf05b475a59e2cf3f5f5ed6947ff0038f', bytes: 257996, coat: null, pattern: null, motif: null, base: { boots: '#6b4b3d' }, expose: false, covers: false, shorts: '#f3ecd9' },
  'b7-shoe-trail': { name: '山野登山短靴', slot: 'shoes', price: 210, sha: '2e13ef7f6c9ec68d52d5ff55b0fd782ba2321d2993b2d542e0c57eff8a40270f', bytes: 474920, coat: null, pattern: null, motif: null, base: { boots: '#526f62' }, expose: false, covers: true, shorts: '#526f62' },
  'b7-back-orbit-pack': { name: '星轨探索包', slot: 'back', price: 360, sha: '8bb76485d406e6b39bf34098f719d28f4c3df9303403b3d3ee2ffb5b695d0144', bytes: 153376, coat: null, pattern: null, motif: null, base: null, expose: false, covers: false, shorts: null },
  'b7-back-cloud-cape': { name: '云朵短斗篷', slot: 'back', price: 340, sha: 'f127928d1c9b033afdd431fc541740f863d9ddacebc71c2224082eaab584b54e', bytes: 97432, coat: null, pattern: null, motif: null, base: null, expose: false, covers: false, shorts: null },
  'b7-tool-star-chart': { name: '星图卷轴', slot: 'tool', price: 150, sha: 'f3c34d881eeda7e942242411a9fbccd55d04dcf4567715bd923ff1ff3c4b4a1b', bytes: 116148, coat: null, pattern: null, motif: null, base: null, expose: false, covers: false, shorts: null },
  'b7-tool-field-lens': { name: '山野观察镜', slot: 'tool', price: 160, sha: '66a0b690fd309cef628ec163242303c80616b73ff80c27bb0e531275cdb18e44', bytes: 49024, coat: null, pattern: null, motif: null, base: null, expose: false, covers: false, shorts: null }
}

const LOWER_CATALOG = new Map([...BOTTOMS_SHOES_ITEM_MAP, ...APPAREL_BODY_B1_MAP])

test('头面部 18 件进入 catalog / 商店，名称槽位价格按 items.json；绑定星芽成就、不可金币购买', () => {
  assert.equal(APPAREL_HEAD_B1_TAG, 'ah1')
  assert.equal(APPAREL_HEAD_B1_ITEMS.length, 18)
  assert.equal(APPAREL_HEAD_B1_IDS.length, 18)
  assert.equal(new Set(APPAREL_HEAD_B1_IDS).size, 18)
  assert.equal(APPAREL_HEAD_B1_ITEMS.filter((item) => item.slot === 'headwear').length, 6)
  assert.equal(APPAREL_HEAD_B1_ITEMS.filter((item) => item.slot === 'glasses').length, 4)
  assert.equal(APPAREL_HEAD_B1_ITEMS.filter((item) => item.slot === 'hairClip').length, 6)
  assert.equal(APPAREL_HEAD_B1_ITEMS.filter((item) => item.slot === 'ear').length, 2)
  assert.equal(APPAREL_HEAD_B1_ITEMS.filter((item) => item.visibility === 'head' && item.avatars).length, 18)
  // 不与现有 8 头饰 / 20 配饰 / B2 12 件 / 裤鞋 8 件重复
  const oldIds = new Set([
    ...HEADWEAR_BATCH1_ITEMS, ...ACCESSORY_ITEMS, ...COLLECTIBLE_WEARABLES_B2_ITEMS, ...BOTTOMS_SHOES_ITEMS
  ].map((item) => item.id))
  for (const [id, expected] of Object.entries(HEAD)) {
    assert.ok(!oldIds.has(id), `${id} 与旧批次重复`)
    const item = APPAREL_HEAD_B1_MAP.get(id)
    assert.ok(item, id)
    assert.equal(item.name, expected.name, id)
    assert.equal(item.slot, expected.slot, id)
    assert.equal(item.price, expected.price, id)
    assert.equal(item.theme, 'ah1', id)
    assert.equal(item.renderOrder, expected.ro, id)
    assert.equal(item.hideSprout, expected.slot === 'headwear', id)
    assert.equal(item.placement, undefined, `${id} 不得重复叠加 placement`)
    assert.ok(item.model.endsWith(`xingya-apparel-head-b1/models/${id}.glb`), id)
    // 18 件绑定星芽成就：不可金币购买，未达成前锁定
    const binding = ACHIEVEMENT_ITEM_BINDINGS[id]
    assert.ok(binding, `${id} 应有星芽成就绑定`)
    assert.equal(item.achievement, binding.achievementId, id)
    assert.equal(item.achievementPending, false, id)
    assert.equal(item.kind, 'achievement', id)
    assert.ok(item.condition.includes(binding.achievementName), id)
    const formal = itemById(id)
    assert.ok(formal, `${id} 应在正式商店目录`)
    assert.equal(formal.name, expected.name, id)
    assert.equal(formal.slot, expected.slot, id)
    assert.equal(formal.price, expected.price, id)
    assert.equal(formal.achievement, binding.achievementId, id)
    assert.equal(formal.achievementPending, undefined, id)
    assert.equal(formal.kind, 'achievement', id)
    assert.ok(formal.condition.includes(binding.achievementName), id)
    assert.equal(formal.theme, 'ah1', id)
    assert.equal(formal.visibility, 'head', id)
    assert.equal(formal.minSize, 56, id)
    assert.equal(formal.minAvatarSize, 36, id)
    assert.equal(formal.avatars[48], `/static/xingya-apparel-head-b1/avatars/${id}-48.png`, id)
    assert.equal(formal.avatars2x[64], `/static/xingya-apparel-head-b1/avatars/${id}-64@2x.png`, id)
    assert.equal(formal.thumbImage, `/static/xingya-thumbs/${id}.webp`, id)
    assert.ok(SLOT_ITEMS[expected.slot].some((row) => row[0] === id), id)
    assert.ok(shelfItemsOfSlot(expected.slot).some((entry) => entry.id === id), id)
    assert.ok(ITEM_MAP.has(id), `${id} 应在 3D 目录`)
    assert.equal(layerOwnedBy(id, [], []), false, id)
    // 不能金币购买，不能无授予直接穿戴
    const before = { coins: 10000, companionOutfits: { layers: {}, owned: [] } }
    const bought = buyLayer(before, expected.slot, id)
    assert.equal(bought.result.ok, false, id)
    assert.equal(bought.result.reason, 'locked', id)
    assert.equal(bought.data.coins, 10000, id)
    assert.equal(buyLayers(before, [{ slot: expected.slot, id }]).result.ok, false, id)
    assert.equal(wearLayer(before, expected.slot, id, false).result.ok, false, id)
    assert.equal(wearLayer(before, expected.slot, id, true).result.ok, false, id)
  }
})

test('身体足部 18 件进入 catalog / 商店，名称槽位价格按 items.json；可金币购买并穿戴', () => {
  assert.equal(APPAREL_BODY_B1_TAG, 'b7')
  assert.equal(APPAREL_BODY_B1_ITEMS.length, 18)
  assert.equal(APPAREL_BODY_B1_IDS.length, 18)
  assert.equal(new Set(APPAREL_BODY_B1_IDS).size, 18)
  assert.equal(APPAREL_BODY_B1_ITEMS.filter((item) => item.slot === 'top').length, 6)
  assert.equal(APPAREL_BODY_B1_ITEMS.filter((item) => item.slot === 'bottom').length, 4)
  assert.equal(APPAREL_BODY_B1_ITEMS.filter((item) => item.slot === 'shoes').length, 4)
  assert.equal(APPAREL_BODY_B1_ITEMS.filter((item) => item.slot === 'back').length, 2)
  assert.equal(APPAREL_BODY_B1_ITEMS.filter((item) => item.slot === 'tool').length, 2)
  assert.equal(APPAREL_BODY_B1_ITEMS.filter((item) => item.model).length, 12)
  const oldIds = new Set([
    ...HEADWEAR_BATCH1_ITEMS, ...ACCESSORY_ITEMS, ...COLLECTIBLE_WEARABLES_B2_ITEMS, ...BOTTOMS_SHOES_ITEMS
  ].map((item) => item.id))
  for (const [id, expected] of Object.entries(BODY)) {
    assert.ok(!oldIds.has(id), `${id} 与旧批次重复`)
    const item = APPAREL_BODY_B1_MAP.get(id)
    assert.ok(item, id)
    assert.equal(item.name, expected.name, id)
    assert.equal(item.slot, expected.slot, id)
    assert.equal(item.price, expected.price, id)
    assert.equal(item.theme, 'b7', id)
    assert.equal(item.achievementPending, undefined, `${id} 包内无 achievementId，按金币商品处理`)
    const formal = itemById(id)
    assert.ok(formal, `${id} 应在正式商店目录`)
    assert.equal(formal.name, expected.name, id)
    assert.equal(formal.slot, expected.slot, id)
    assert.equal(formal.price, expected.price, id)
    assert.equal(formal.achievement, undefined, id)
    assert.equal(formal.achievementPending, undefined, id)
    assert.equal(formal.kind, 'buy', id)
    assert.equal(formal.theme, 'b7', id)
    assert.equal(formal.thumbImage, `/static/xingya-thumbs/${id}.webp`, id)
    assert.equal(formal.visibility, expected.slot === 'top' ? 'bust' : 'full', id)
    assert.ok(SLOT_ITEMS[expected.slot].some((row) => row[0] === id), id)
    assert.ok(shelfItemsOfSlot(expected.slot).some((entry) => entry.id === id), id)
    assert.ok(ITEM_MAP.has(id), `${id} 应在 3D 目录`)
    // 金币购买：扣款、入 owned，无授予可穿戴
    const before = { coins: 10000, companionOutfits: { layers: {}, owned: [] } }
    const bought = buyLayer(before, expected.slot, id)
    assert.equal(bought.result.ok, true, id)
    assert.equal(bought.data.coins, 10000 - expected.price, id)
    assert.ok(bought.data.companionOutfits.owned.includes(id), id)
    const worn = wearLayer(bought.data, expected.slot, id)
    assert.equal(worn.result.ok, true, id)
    assert.equal(worn.data.companionOutfits.layers[expected.slot], id, id)
    if (expected.slot === 'top') {
      assert.equal(item.renderMethod, 'coat-uv', id)
      assert.equal(item.coatUvOnly, true, id)
      assert.equal(item.model, null, `${id} 不建独立上衣网格`)
      assert.equal(item.independentMesh, false, id)
      assert.equal(item.coatRole, 1, id)
      assert.equal(item.coatColor, expected.coat, id)
      assert.equal(item.patternColor, expected.pattern, id)
      assert.equal(item.motif, expected.motif, id)
      assert.equal(item.patternOverlay, `static/xingya-apparel-body-b1/coat/overlays/${id}-pattern.png`, id)
      assert.equal(formal.coatUvOnly, true, id)
      assert.equal(formal.patternOverlay, item.patternOverlay, id)
    } else {
      assert.ok(item.model.endsWith(`xingya-apparel-body-b1/models/${id}.glb`), id)
      assert.equal(item.placement, undefined, id)
    }
    if (expected.base) {
      assert.deepEqual(item.baseRecolor, expected.base, id)
      assert.equal(item.exposeThighs, expected.expose, id)
      assert.equal(item.coversBootShaft, expected.covers, id)
      assert.equal(item.bootRegionWithShorts, expected.shorts, id)
    }
  }
})

test('头面部互斥：独立 hairClip、眼镜透明镜片兼容 iris、潜水盔清眼镜/耳饰/发夹、面具隐藏发夹但保留 ID', () => {
  // 发夹独立层，绝不进入 hair
  assert.equal(SLOT_NAMES.hairClip, '发夹')
  assert.ok(SLOT_ORDER.indexOf('hairClip') >= 0)
  for (const id of APPAREL_HEAD_B1_IDS.filter((key) => key.startsWith('ah1-clip-'))) {
    assert.equal(itemById(id).slot, 'hairClip')
    assert.ok(!SLOT_ITEMS.hair.some((row) => row[0] === id))
  }
  // 普通小帽 + 眼镜 + 发夹 + 耳饰 + iris 全部共存
  const irisId = ACCESSORY_ITEMS.find((item) => item.slot === 'iris')?.id
  assert.ok(irisId)
  const coex = layersToLook({
    headwear: 'ah1-hat-crane', glasses: 'ah1-glass-hex', hairClip: 'ah1-clip-music',
    ear: 'ah1-ear-cherry', iris: irisId
  }, 60, 'history')
  assert.equal(coex.headwear, 'ah1-hat-crane')
  assert.equal(coex.glasses, 'ah1-glass-hex')
  assert.equal(coex.hairClip, 'ah1-clip-music')
  assert.equal(coex.ear, 'ah1-ear-cherry')
  assert.equal(coex.iris, irisId)
  assert.equal(getFaceProfile('ah1-glass-hex').eyeCoverage, 'transparent-lenses')
  assert.equal(faceConflict('ah1-glass-hex', irisId), null)
  // 任意面具隐藏发夹渲染，但读档/佩戴保留发夹 ID（不改拥有权）
  for (const maskId of ['cw2-mask-butterfly', 'b6-mask-fox']) {
    if (!ITEM_MAP.has(maskId) && !lookItem(maskId)) continue
    assert.equal(maskHidesHairClip(maskId, 'ah1-clip-music'), true, maskId)
    const masked = adaptLayers({ mask: maskId, hairClip: 'ah1-clip-music' }, 60, 'history')
    assert.equal(masked.look.mask, maskId, maskId)
    assert.equal(masked.look.hairClip, undefined, `${maskId} 应隐藏发夹渲染`)
    assert.equal(masked.resolutions.find((row) => row.slot === 'hairClip').status, 'suppressed-by-mask', maskId)
  }
  // 白名单配对不回归：B2 发夹 × 蝶翼侧颊面具仍共存
  assert.equal(maskHidesHairClip('cw2-mask-butterfly', 'cw2-clip-molecule'), false)
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', hairClip: 'cw2-clip-molecule' }, 60, 'history').hairClip, 'cw2-clip-molecule')
  const keepUnderMask = normalizeCompanionOutfits({
    owned: ['cw2-mask-butterfly', 'ah1-clip-music'],
    layers: { mask: 'cw2-mask-butterfly', hairClip: 'ah1-clip-music' }
  })
  assert.equal(keepUnderMask.layers.hairClip, 'ah1-clip-music', '面具只隐藏渲染，不删除存档 ID')
  assert.equal(resolveLook({ mask: 'cw2-mask-butterfly', hairClip: 'ah1-clip-music' }).hairClip, undefined)
  assert.equal(resolveWearableConflicts({ mask: 'cw2-mask-butterfly', hairClip: 'ah1-clip-music' }).hairClip, 'ah1-clip-music')
  // 戴面具动作不清除发夹；戴发夹动作也不清除面具
  const maskOn = { layers: { hairClip: 'ah1-clip-music' } }
  assert.deepEqual(applyFaceConflicts(maskOn, 'mask', 'cw2-mask-butterfly'), [])
  assert.equal(maskOn.layers.hairClip, 'ah1-clip-music')
  const clipOn = { layers: { mask: 'cw2-mask-butterfly' } }
  assert.deepEqual(applyFaceConflicts(clipOn, 'hairClip', 'ah1-clip-music'), [])
  assert.equal(clipOn.layers.mask, 'cw2-mask-butterfly')
  // 全包头盔/帽兜隐藏发夹（保留原有无头饰时的普通帽共存）
  for (const helmet of FULL_COVERAGE_HEADWEAR) {
    assert.equal(headwearBlocksHairClip(helmet, 'ah1-clip-music'), true, helmet)
    const look = adaptLayers({ headwear: helmet, hairClip: 'ah1-clip-music' }, 60, 'history')
    assert.equal(look.look.hairClip, undefined, helmet)
    assert.equal(look.resolutions.find((row) => row.slot === 'hairClip').status, 'suppressed-by-headwear', helmet)
  }
  assert.equal(layersToLook({ headwear: 'ah1-hat-kite', hairClip: 'ah1-clip-daisy' }, 60, 'history').hairClip, 'ah1-clip-daisy')
  assert.equal(layersToLook({ headwear: 'cw2-hat-fox', hairClip: 'ah1-clip-daisy' }, 60, 'history').hairClip, 'ah1-clip-daisy')
  // 潜水盔：清眼镜 / 耳饰 / 发夹（新件同样）+ mask，保留普通帽共存
  const diver = { layers: { glasses: 'ah1-glass-hex', ear: 'ah1-ear-bell', hairClip: 'ah1-clip-bow', mask: 'cw2-mask-butterfly' } }
  const removed = applyFaceConflicts(diver, 'headwear', 'helm-diver')
  assert.deepEqual(removed.map((row) => row.slot).sort(), ['ear', 'glasses', 'hairClip', 'mask'])
  for (const slot of ['glasses', 'ear', 'hairClip', 'mask']) assert.equal(diver.layers[slot], '', `潜水盔应清 ${slot}`)
  const diverLook = adaptLayers({
    headwear: 'helm-diver', glasses: 'ah1-glass-hex', ear: 'ah1-ear-bell', hairClip: 'ah1-clip-bow'
  }, 60, 'history')
  assert.equal(diverLook.look.headwear, 'helm-diver')
  assert.equal(diverLook.look.glasses, undefined)
  assert.equal(diverLook.look.ear, undefined)
  assert.equal(diverLook.look.hairClip, undefined)
  // 戴潜水盔期间选新发夹，新件优先摘潜水盔
  const helmetOffByClip = { coins: 0, companionOutfits: { owned: ['ah1-clip-key'], layers: { headwear: 'helm-diver' } } }
  const clipWorn = wearLayer(helmetOffByClip, 'hairClip', 'ah1-clip-key')
  assert.equal(clipWorn.result.ok, true)
  assert.equal(clipWorn.data.companionOutfits.layers.headwear, '')
  assert.equal(clipWorn.data.companionOutfits.layers.hairClip, 'ah1-clip-key')
  // 同槽互斥：新帽子/眼镜/发夹/耳饰替换旧同槽；面饰/眼镜按既有规则互斥
  const swap = { layers: { headwear: 'ah1-hat-crane', glasses: 'b6-glass-bolt', hairClip: 'cw2-clip-satellite', ear: 'cw2-ear-leaf' } }
  assert.equal(wearLayer({ coins: 0, companionOutfits: { owned: ['ah1-hat-crane', 'ah1-glass-hex', 'ah1-clip-music', 'ah1-ear-cherry', 'b6-glass-bolt', 'cw2-clip-satellite', 'cw2-ear-leaf'], layers: swap.layers } }, 'headwear', 'ah1-hat-crane', true).result.ok, true)
  const sameSlot = normalizeCompanionLayers({ headwear: 'ah1-hat-crane', glasses: 'ah1-glass-hex', hairClip: 'ah1-clip-music', ear: 'ah1-ear-cherry' })
  assert.equal(sameSlot.headwear, 'ah1-hat-crane')
  assert.equal(sameSlot.glasses, 'ah1-glass-hex')
  assert.equal(sameSlot.hairClip, 'ah1-clip-music')
  assert.equal(sameSlot.ear, 'ah1-ear-cherry')
  assert.equal(resolveFaceMutex({ glasses: 'ah1-glass-hex', mask: 'cw2-mask-butterfly' }).glasses, '')
  // 试穿合成：新发夹遇潜水盔时试穿件优先
  const tryClip = composeTryOnLayers({ headwear: 'helm-diver' }, [{ slot: 'hairClip', id: 'ah1-clip-brush' }])
  assert.equal(tryClip.layers.hairClip, 'ah1-clip-brush')
  assert.equal(tryClip.layers.headwear, '')
})

test('下半身重染规则：新裤/新鞋与旧裤鞋、短裤、低帮、高帮/短靴组合', () => {
  const cases = [
    // 短裤 + 低帮鞋：腿肤色 + 袜/鞋口色
    [{ bottom: 'b7-bottom-star-shorts', shoes: 'shoe-sneaker' }, { pants: LOWER_SKIN_COLOR, boots: '#f3ecd9' }],
    [{ bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-mary-jane' }, { pants: LOWER_SKIN_COLOR, boots: '#f3ecd9' }],
    [{ bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-loafer' }, { pants: LOWER_SKIN_COLOR, boots: '#f3ecd9' }],
    // 短裤 + 高帮/短靴：腿肤色 + 鞋/靴色
    [{ bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-trail' }, { pants: LOWER_SKIN_COLOR, boots: '#526f62' }],
    [{ bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-high-canvas' }, { pants: LOWER_SKIN_COLOR, boots: '#e4dcc8' }],
    // 长裤 + 低帮鞋：靴筒区延续裤色
    [{ bottom: 'bot-pants', shoes: 'shoe-sneaker' }, { pants: '#45617d', boots: '#45617d' }],
    [{ bottom: 'b7-bottom-wide-denim', shoes: 'shoe-sneaker' }, { pants: '#527aa3', boots: '#527aa3' }],
    [{ bottom: 'b7-bottom-wide-denim', shoes: 'b7-shoe-loafer' }, { pants: '#527aa3', boots: '#527aa3' }],
    [{ bottom: 'b7-bottom-corduroy', shoes: 'b7-shoe-mary-jane' }, { pants: '#9a7251', boots: '#9a7251' }],
    // 长裤 + 高帮/短靴：鞋色覆盖靴筒
    [{ bottom: 'b7-bottom-side-track', shoes: 'b7-shoe-high-canvas' }, { pants: '#4f8e87', boots: '#e4dcc8' }],
    [{ bottom: 'b7-bottom-winter-cargo', shoes: 'b7-shoe-trail' }, { pants: '#6b7552', boots: '#526f62' }],
    [{ bottom: 'bot-cargo', shoes: 'shoe-boot' }, { pants: '#78864d', boots: '#76503b' }],
    // 仅裤 / 仅鞋 / 空
    [{ bottom: 'b7-bottom-wide-denim' }, { pants: '#527aa3', boots: '#3f5d7d' }],
    [{ shoes: 'b7-shoe-mary-jane' }, { pants: LOWER_SKIN_COLOR, boots: '#f3ecd9' }],
    [{}, { pants: null, boots: null }]
  ]
  for (const [look, expected] of cases) {
    const got = resolveLowerRecolor(look, LOWER_CATALOG)
    assert.equal(got.pants, expected.pants, JSON.stringify(look))
    assert.equal(got.boots, expected.boots, JSON.stringify(look))
  }
  // 下半身蒙版与包内 uv/xingya-lower-mask.png 一致
  const maskPath = path.join(ROOT, 'src', BOTTOMS_SHOES_DESIGN.lowerMaskPath)
  const maskSha = crypto.createHash('sha256').update(fs.readFileSync(maskPath)).digest('hex')
  assert.equal(maskSha, 'c6643cf53bf9cf8deb53f31cdfa189dc83d671582916d3c5b162520dd68c4bf6')
  assert.equal(maskSha, BOTTOMS_SHOES_DESIGN.lowerMaskSha256)
})

test('上衣 UV 图案合成：只写 mask=1 衣身、pattern 后于重染、下半身最后覆盖；不生成程序化网格', () => {
  // 4 像素：0=衣身, 1=衣身, 2=裤, 3=背景（衣身用暖米色基底，符合原衣身重染分支）
  const makeImage = () => ({
    width: 2,
    height: 2,
    data: new Uint8ClampedArray([
      200, 180, 40, 255,
      100, 110, 30, 255,
      120, 120, 120, 255,
      10, 20, 30, 255
    ])
  })
  const makeMask = () => ({
    width: 2,
    height: 2,
    data: new Uint8ClampedArray([
      1, 0, 0, 255,
      1, 0, 0, 255,
      2, 0, 0, 255,
      0, 0, 0, 255
    ])
  })
  const image = makeImage()
  const mask = makeMask()
  // 先重染 coat 色
  recolorXingyaImageData(image, 'history', mask, '#74b9a5')
  assert.notDeepEqual([...image.data.subarray(0, 3)], [200, 180, 40], '重染应改变衣身像素')
  const pantsAfterRecolor = [...image.data.subarray(8, 11)]
  assert.notDeepEqual(pantsAfterRecolor, [120, 120, 120], '重染也会带上裤区基础色')
  // pattern 覆盖像素 0 与 2（像素 2 是裤区，必须被忽略）
  const pattern = {
    indices: Uint32Array.from([0, 2]),
    rgba: Uint8Array.from([250, 100, 50, 255, 10, 20, 30, 255])
  }
  applyCoatPattern(image, mask, pattern)
  assert.deepEqual([...image.data.subarray(0, 3)], [250, 100, 50], 'mask=1 衣身叠加 pattern')
  assert.deepEqual([...image.data.subarray(8, 11)], pantsAfterRecolor, 'mask!=1 不写 pattern')
  // 下半身最后覆盖：像素 2 涂裤色，pattern 与背景不被破坏
  paintLowerRegions(image, mask, { pants: '#527aa3', boots: null })
  assert.notDeepEqual([...image.data.subarray(8, 11)], pantsAfterRecolor, '下半身最后覆盖')
  assert.deepEqual([...image.data.subarray(0, 3)], [250, 100, 50], '衣身 pattern 保留')
  assert.deepEqual([...image.data.subarray(12, 15)], [10, 20, 30], '角色 0 背景不动')
  // 6 件 coat 在渲染器里不生成程序化上衣网格（空 Group），look 仍精确进入 top 与 bust/full 可见层
  for (const id of APPAREL_BODY_B1_IDS.filter((key) => key.startsWith('b7-coat-'))) {
    const item = ITEM_MAP.get(id)
    const object = buildWearable(item, { themeColor: item.color, themeDeep: item.color })
    assert.equal(object.name, `wear-${id}`)
    assert.equal(object.children.length, 0, `${id} 不应生成程序化网格`)
    assert.equal(object.userData.slot, 'top')
    const adapted = adaptLayers({ top: id }, 60, 'history')
    assert.equal(adapted.look.top, id)
    assert.equal(adapted.resolutions.find((row) => row.slot === 'top').status, 'exact')
    assert.equal(visibleLayers({ top: id }, 'bust').includes('top'), true)
    assert.equal(visibleLayers({ top: id }, 'head').includes('top'), false)
  }
  // 6 张 2048 RGBA overlay 均已入库
  for (const id of APPAREL_BODY_B1_IDS.filter((key) => key.startsWith('b7-coat-'))) {
    const file = path.join(ROOT, 'src', APPAREL_BODY_B1_MAP.get(id).patternOverlay)
    assert.ok(fs.existsSync(file), `${id} 缺少 pattern overlay`)
    const png = fs.readFileSync(file)
    assert.equal(png.readUInt32BE(16), 2048, `${id} overlay 宽`)
    assert.equal(png.readUInt32BE(20), 2048, `${id} overlay 高`)
    assert.equal(png[25], 6, `${id} overlay 应为 RGBA`)
  }
})

test('身体足部渲染：12 件 GLB（背饰/手持/裤/鞋）精确接入，手持固定右手，同槽互斥、背饰与手持可共存', async () => {
  // 适配器精确进入 look；背饰与手持 full 可见，头/胸档隐藏
  const fullLook = {
    top: 'b7-coat-orbit', bottom: 'b7-bottom-side-track', shoes: 'b7-shoe-high-canvas',
    back: 'b7-back-orbit-pack', tool: 'b7-tool-star-chart'
  }
  const adapted = adaptLayers(fullLook, 60, 'history')
  for (const [slot, id] of Object.entries(fullLook)) {
    assert.equal(adapted.look[slot], id, slot)
    assert.equal(adapted.resolutions.find((row) => row.slot === slot).status, 'exact', slot)
  }
  assert.equal(visibleLayers(fullLook, 'head').includes('back'), false)
  assert.equal(visibleLayers(fullLook, 'head').includes('tool'), false)
  assert.ok(visibleLayers(fullLook, 'full').includes('back'))
  assert.ok(visibleLayers(fullLook, 'full').includes('tool'))
  // 背饰与手持可共存，各自与同槽旧件互斥（同槽替换）
  const both = composeTryOnLayers(
    { back: 'back-expedition', tool: 'cw2-tool-compass' },
    [{ slot: 'back', id: 'b7-back-cloud-cape' }, { slot: 'tool', id: 'b7-tool-field-lens' }]
  )
  assert.equal(both.layers.back, 'b7-back-cloud-cape')
  assert.equal(both.layers.tool, 'b7-tool-field-lens')
  assert.equal(normalizeCompanionLayers({ back: 'b7-back-cloud-cape', tool: 'b7-tool-field-lens' }).back, 'b7-back-cloud-cape')
  assert.equal(normalizeCompanionLayers({ back: 'b7-back-cloud-cape', tool: 'b7-tool-field-lens' }).tool, 'b7-tool-field-lens')
  assert.equal(normalizeCompanionLayers({ tool: 'b7-back-cloud-cape' }).tool, '', '串槽应清空')
  assert.equal(normalizeCompanionLayers({ back: 'b7-tool-field-lens' }).back, '', '串槽应清空')
  // 穿戴新裤/新鞋会替换旧同槽
  const outfit = { layers: { bottom: 'bot-pants', shoes: 'shoe-boot' } }
  const bought = { coins: 9999, companionOutfits: { owned: ['b7-bottom-wide-denim', 'b7-shoe-loafer'], layers: outfit.layers } }
  const wornPants = wearLayer(bought, 'bottom', 'b7-bottom-wide-denim')
  assert.equal(wornPants.result.ok, true)
  assert.equal(wornPants.data.companionOutfits.layers.bottom, 'b7-bottom-wide-denim')
  const wornShoes = wearLayer(wornPants.data, 'shoes', 'b7-shoe-loafer')
  assert.equal(wornShoes.result.ok, true)
  assert.equal(wornShoes.data.companionOutfits.layers.shoes, 'b7-shoe-loafer')
  // WearableRig：新件建对象、上衣为空组、handheld 在右手 +X 侧
  const scenes = new Map()
  const rig = new WearableRig({
    loadAccessory: async (item) => {
      const scene = new THREE.Group()
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial())
      mesh.name = item.id
      scene.add(mesh)
      scenes.set(item.id, scene)
      return scene
    }
  })
  rig.setView('full')
  rig.applyLook(fullLook)
  await rig.whenReady()
  for (const slot of ['bottom', 'shoes', 'back', 'tool']) {
    const child = rig.root.children.find((entry) => entry.userData.slot === slot)
    assert.ok(child, slot)
    assert.equal(child.visible, true, slot)
  }
  const topNode = rig.root.children.find((entry) => entry.userData.slot === 'top')
  assert.ok(topNode)
  assert.equal(topNode.name, 'wear-b7-coat-orbit')
  assert.equal(topNode.children.length, 0, 'UV-only 上衣不加载 GLB/不建网格')
  assert.equal(scenes.has('b7-coat-orbit'), false)
  // 换同槽手持替换旧对象并释放
  rig.applyLook({ ...fullLook, tool: 'b7-tool-field-lens', back: 'cw2-back-yarn' })
  await rig.whenReady()
  assert.equal(rig.root.children.filter((entry) => entry.userData.slot === 'tool').length, 1)
  assert.equal(rig.root.children.find((entry) => entry.userData.slot === 'tool').name, 'wear-b7-tool-field-lens')
  assert.equal(rig.root.children.find((entry) => entry.userData.slot === 'back').name, 'wear-cw2-back-yarn')
  rig.setView('head')
  assert.equal(rig.root.children.find((entry) => entry.userData.slot === 'tool').visible, false)
  assert.equal(rig.root.children.find((entry) => entry.userData.slot === 'back').visible, false)
  rig.dispose()
  // 真实 GLB：手持/背饰/裤/鞋根 identity、手持在 +X 右手侧、背饰在 -Z、裤鞋落在下半身
  for (const [id, expected] of Object.entries(BODY).filter(([, entry]) => entry.sha)) {
    const item = ITEM_MAP.get(id)
    const buf = fs.readFileSync(path.join(ROOT, 'src', item.model))
    const scene = await parseAccessoryGlb(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), item)
    scene.updateMatrixWorld(true)
    assert.equal(scene.position.length(), 0, `${id} 根位置 identity`)
    assert.equal(scene.scale.x, 1, `${id} 根缩放 identity`)
    const box = new THREE.Box3().setFromObject(scene)
    assert.ok(Number.isFinite(box.min.x) && Number.isFinite(box.max.y), `${id} 包围盒有效`)
    if (expected.slot === 'tool') {
      assert.ok(box.min.x > 0, `${id} 手持固定在右手 +X 侧`)
      assert.ok(box.max.y < 2.2 && box.min.y > 0.4, `${id} 手持高度`)
    } else if (expected.slot === 'back') {
      assert.ok(box.max.z < 0, `${id} 背饰在背部 -Z`)
      assert.ok(box.min.y > 1.2 && box.max.y < 3.4, `${id} 背饰高度`)
    } else if (expected.slot === 'bottom') {
      assert.ok(box.min.y > 0.1 && box.max.y < 1.2, `${id} 裤装范围`)
      assert.ok(box.max.x < 0.8 && box.min.x > -0.8, `${id} 裤装宽度`)
    } else if (expected.slot === 'shoes') {
      assert.ok(box.min.y > -0.06 && box.max.y < 0.7, `${id} 鞋落在地面附近`)
      assert.ok(box.max.x < 0.7 && box.min.x > -0.7, `${id} 鞋宽度`)
    }
  }
})

test('36 件资产入库校验：GLB SHA256 / 字节 / 包围盒 / renderOrder / 透明材质；18 件头像 1× 与 2×；36 件商品图', async () => {
  for (const [id, expected] of Object.entries(HEAD)) {
    const item = ITEM_MAP.get(id)
    const glbPath = path.join(ROOT, 'src', item.model)
    assert.ok(fs.existsSync(glbPath), `${id} 缺少 GLB`)
    const buf = fs.readFileSync(glbPath)
    assert.equal(buf.length, expected.bytes, `${id} GLB 字节`)
    assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), expected.sha, `${id} GLB SHA256`)
    assert.equal(item.glbSha256, expected.sha, id)
    const scene = await parseAccessoryGlb(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), item)
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(scene)
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(box.min.getComponent(i) - expected.min[i]) < 5e-3, `${id} min[${i}]`)
      assert.ok(Math.abs(box.max.getComponent(i) - expected.max[i]) < 5e-3, `${id} max[${i}]`)
    }
    let meshes = 0
    scene.traverse((object) => {
      if (!object.isMesh) return
      meshes += 1
      assert.equal(object.renderOrder, expected.ro, `${id} renderOrder`)
      const mats = Array.isArray(object.material) ? object.material : [object.material]
      for (const mat of mats) {
        if (mat.transparent) assert.equal(mat.depthWrite, false, `${id} 透明件不写深度`)
      }
    })
    assert.ok(meshes > 0, `${id} 无网格`)
    // 商品图 176 PNG
    const product = path.join(ROOT, 'src', item.productImage.replace(/^\//, ''))
    assert.ok(fs.existsSync(product), `${id} 缺少 176 商品图`)
    const png = fs.readFileSync(product)
    assert.equal(png.readUInt32BE(0), 0x89504e47, `${id} 商品图 PNG`)
    assert.equal(png.readUInt32BE(16), 176, `${id} 商品图宽`)
    assert.equal(png.readUInt32BE(20), 176, `${id} 商品图高`)
  }
  // 头像 36/48/64 与 @2x 共 108 张
  for (const id of APPAREL_HEAD_B1_IDS) {
    const item = ITEM_MAP.get(id)
    for (const size of [36, 48, 64]) {
      // 包内 @2x 高分辨率头像按 4× 像素交付（36@2x=144、48@2x=192、64@2x=256），原样入库
      for (const [suffix, scale] of [['', 1], ['@2x', 4]]) {
        const file = path.join(ROOT, `src/static/xingya-apparel-head-b1/avatars/${id}-${size}${suffix}.png`)
        assert.ok(fs.existsSync(file), `${id}-${size}${suffix}.png 缺失`)
        const png = fs.readFileSync(file)
        assert.equal(png.readUInt32BE(0), 0x89504e47, `${id}-${size}${suffix} PNG 签名`)
        assert.equal(png.readUInt32BE(16), size * scale, `${id}-${size}${suffix} 宽`)
        assert.equal(png.readUInt32BE(20), size * scale, `${id}-${size}${suffix} 高`)
        assert.equal(png[25], 6, `${id}-${size}${suffix} 应为 RGBA`)
      }
    }
    assert.equal(item.avatars[36], `/static/xingya-apparel-head-b1/avatars/${id}-36.png`)
    assert.equal(item.avatars2x[36], `/static/xingya-apparel-head-b1/avatars/${id}-36@2x.png`)
  }
  // 身体 12 GLB SHA/字节/透明材质 + 36 件商品图
  for (const [id, expected] of Object.entries(BODY)) {
    const item = ITEM_MAP.get(id)
    const product = path.join(ROOT, 'src', item.productImage.replace(/^\//, ''))
    assert.ok(fs.existsSync(product), `${id} 缺少 176 商品图`)
    const png = fs.readFileSync(product)
    assert.equal(png.readUInt32BE(16), 176, `${id} 商品图宽`)
    assert.equal(png.readUInt32BE(20), 176, `${id} 商品图高`)
    if (!expected.sha) continue
    const glbPath = path.join(ROOT, 'src', item.model)
    assert.ok(fs.existsSync(glbPath), `${id} 缺少 GLB`)
    const buf = fs.readFileSync(glbPath)
    assert.equal(buf.length, expected.bytes, `${id} GLB 字节`)
    assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), expected.sha, `${id} GLB SHA256`)
    assert.equal(item.glbSha256, expected.sha, id)
    if (expected.sha === 'f831ccc8646a5bfdb9062a2544c544745c9bb91feeb54b11211cc77a6826ef05' || expected.sha) {
      const scene = await parseAccessoryGlb(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), item)
      let meshes = 0
      scene.traverse((object) => {
        if (!object.isMesh) return
        meshes += 1
        assert.equal(object.renderOrder, item.renderOrder, `${id} renderOrder`)
        const mats = Array.isArray(object.material) ? object.material : [object.material]
        for (const mat of mats) {
          if (mat.transparent) assert.equal(mat.depthWrite, false, `${id} 透明件不写深度`)
        }
      })
      assert.ok(meshes > 0, `${id} 无网格`)
    }
  }
})

test('头像缓存键 / 快照 / 云存档合并 / 旧存档兼容覆盖新 36 件；列表收藏页不受影响', () => {
  assert.equal(AVATAR_RENDER_VERSION, 'r8-collectible-wearables-b3')
  const baseLook = layersToLook({}, 60, 'history')
  const newLooks = [
    { headwear: 'ah1-hat-crane' }, { glasses: 'ah1-glass-hex' }, { hairClip: 'ah1-clip-music' },
    { ear: 'ah1-ear-cherry' }, { top: 'b7-coat-cloud' }, { bottom: 'b7-bottom-wide-denim' },
    { shoes: 'b7-shoe-loafer' }, { back: 'b7-back-orbit-pack' }, { tool: 'b7-tool-star-chart' }
  ]
  const seen = new Set([lookSignature(baseLook)])
  for (const layer of newLooks) {
    const [slot, id] = Object.entries(layer)[0]
    const look = layersToLook(layer, 60, 'history')
    assert.equal(look[slot], id, slot)
    const signature = lookSignature(look)
    assert.ok(signature.startsWith(`${AVATAR_RENDER_VERSION}|`), slot)
    assert.ok(!seen.has(signature), `${slot} 签名应区分`)
    seen.add(signature)
    assert.notEqual(lookSnapshotKey(baseLook, 'quiz', 64), lookSnapshotKey(look, 'quiz', 64), `${slot} 答题页头像缓存键应变化`)
    assert.notEqual(outfitHash(layersToLook({}, 60, 'history')), outfitHash(look), slot)
    assert.ok(createAvatarCacheKey({ view: 'quiz', outfit: look, size: 64, dpr: 2, renderVersion: AVATAR_RENDER_VERSION }).includes(outfitHash(look)))
  }
  // 换不同新件缓存键必然区分
  assert.notEqual(
    lookSnapshotKey(layersToLook({ hairClip: 'ah1-clip-music' }, 60, 'history'), 'quiz', 48),
    lookSnapshotKey(layersToLook({ hairClip: 'ah1-clip-bow' }, 60, 'history'), 'quiz', 48)
  )
  assert.notEqual(
    lookSnapshotKey(layersToLook({ top: 'b7-coat-cloud' }, 60, 'history'), 'quiz', 48),
    lookSnapshotKey(layersToLook({ top: 'b7-coat-orbit' }, 60, 'history'), 'quiz', 48)
  )
  // 新发夹 + 面具：缓存键按抑制后的可见 look 归一（不把被遮发夹算进渲染签名）
  assert.equal(
    lookSignature(layersToLook({ mask: 'cw2-mask-butterfly', hairClip: 'ah1-clip-music' }, 60, 'history')),
    lookSignature(layersToLook({ mask: 'cw2-mask-butterfly' }, 60, 'history'))
  )
  // 旧存档读档：缺省新槽为空，不报错不改写版本号
  const legacy = normalizeCompanionOutfits({
    owned: ['hat-rocket', 'top-robe'],
    layers: { headwear: 'hat-rocket', top: 'top-robe' }
  })
  assert.equal(legacy.layers.headwear, 'hat-rocket')
  assert.equal(legacy.layers.top, 'top-robe')
  assert.equal(legacy.layers.hairClip, '')
  assert.equal(legacy.layers.glasses, '')
  assert.equal(legacy.layers.bottom, '')
  assert.equal(legacy.layers.shoes, '')
  assert.equal(legacy.layers.back, '')
  assert.equal(legacy.layers.tool, '')
  assert.equal(legacy.wearing, '')
  // 新件读档：合法保留，串槽/未知件清空
  const allNewLayers = {
    headwear: 'ah1-hat-crane', glasses: 'ah1-glass-browline', hairClip: 'ah1-clip-pearl',
    ear: 'ah1-ear-bell', top: 'b7-coat-wave', bottom: 'b7-bottom-corduroy',
    shoes: 'b7-shoe-trail', back: 'b7-back-cloud-cape', tool: 'b7-tool-field-lens'
  }
  const kept = normalizeCompanionLayers(allNewLayers)
  for (const [slot, id] of Object.entries(allNewLayers)) assert.equal(kept[slot], id, slot)
  assert.equal(normalizeCompanionLayers({ hairClip: 'ah1-hat-crane' }).hairClip, '')
  assert.equal(normalizeCompanionLayers({ glasses: 'ah1-clip-music' }).glasses, '')
  assert.equal(normalizeCompanionLayers({ top: 'b7-bottom-wide-denim' }).top, '')
  assert.equal(normalizeCompanionLayers({ bottom: 'b7-shoe-loafer' }).bottom, '')
  assert.equal(normalizeCompanionLayers({ tool: 'b7-back-orbit-pack' }).tool, '')
  assert.equal(normalizeCompanionLayers({ hairClip: 'unknown-clip' }).hairClip, '')
  assert.equal(normalizeCompanionLayers({ bottom: 'unknown-bottom' }).bottom, '')
  // 云合并：新槽位三方合并保留；头饰/眼镜/发夹/上衣/裤鞋/背饰/手持均覆盖
  const base = normalizeCompanionOutfits({ owned: [], layers: {} })
  const localLayers = { hairClip: 'ah1-clip-music', glasses: 'ah1-glass-hex', top: 'b7-coat-cloud', tool: 'b7-tool-star-chart' }
  const localOwned = ['ah1-clip-music', 'ah1-glass-hex', 'b7-coat-cloud', 'b7-tool-star-chart']
  const local = normalizeCompanionOutfits({ owned: localOwned, layers: localLayers })
  const merged = mergeLayerPayload('user', { companionOutfits: base }, { companionOutfits: local }, { companionOutfits: base })
  assert.equal(merged.companionOutfits.layers.hairClip, 'ah1-clip-music')
  assert.equal(merged.companionOutfits.layers.glasses, 'ah1-glass-hex')
  assert.equal(merged.companionOutfits.layers.top, 'b7-coat-cloud')
  assert.equal(merged.companionOutfits.layers.tool, 'b7-tool-star-chart')
  assert.ok(merged.companionOutfits.owned.includes('b7-coat-cloud'))
  // 云端旧存档（无新件）与本地新件合并，新件不被清掉
  const remoteOld = normalizeCompanionOutfits({ owned: ['hat-rocket'], layers: { headwear: 'hat-rocket' } })
  const merged2 = mergeLayerPayload('user', { companionOutfits: base }, { companionOutfits: local }, { companionOutfits: remoteOld })
  assert.equal(merged2.companionOutfits.layers.top, 'b7-coat-cloud')
  assert.equal(merged2.companionOutfits.layers.headwear, 'hat-rocket')
})

test('映射汇总与旧批次回归：36 件精确呈现；头饰 8 / 配饰 20 / 裤鞋 8 / B2 12 不回归', () => {
  assert.equal(HEADWEAR_BATCH1_ITEMS.length, 8)
  assert.equal(ACCESSORY_ITEMS.length, 20)
  assert.equal(BOTTOMS_SHOES_ITEMS.length, 8)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.length, 12)
  assert.equal(APPAREL_HEAD_B1_MODEL_IDS.length, 18)
  assert.equal(APPAREL_BODY_B1_MODEL_IDS.length, 18)
  assert.equal(EXACT_MODEL_IDS.length, 163)
  const rows = createItemMapping()
  const summary = mappingSummary(rows)
  assert.equal(summary.exact, 198)
  assert.equal(summary.accessAchievement, 118)
  assert.equal(summary.achievementPending, 2)
  assert.equal(summary.definitionNeeded, 2)
  assert.equal(summary.previewOnly, 0)
  assert.equal(summary.prototypeOnly, 0)
  for (const [id, expected] of Object.entries(HEAD)) {
    const row = rows.find((entry) => entry.formalId === id)
    assert.ok(row, id)
    assert.equal(row.modelId, id, id)
    assert.equal(row.renderStatus, 'exact', id)
    assert.equal(row.slot, expected.slot, id)
    assert.equal(row.price, expected.price, id)
    assert.equal(row.achievement, ACHIEVEMENT_ITEM_BINDINGS[id].achievementId, id)
    assert.equal(row.accessStatus, 'achievement', id)
    assert.equal(row.achievementStatus, 'linked', id)
  }
  for (const [id, expected] of Object.entries(BODY)) {
    const row = rows.find((entry) => entry.formalId === id)
    assert.ok(row, id)
    assert.equal(row.modelId, id, id)
    assert.equal(row.renderStatus, 'exact', id)
    assert.equal(row.slot, expected.slot, id)
    assert.equal(row.price, expected.price, id)
    assert.equal(row.achievement, null, id)
    assert.equal(row.accessStatus, 'formal-catalog', id)
    assert.equal(row.achievementStatus, 'coins', id)
  }
  // 旧批次关键互斥不回归：潜水盔 clearSlotsOnWear、B2 发夹表、默认发夹槽、旧裤鞋字段
  assert.deepEqual(ITEM_MAP.get('helm-diver').clearSlotsOnWear, ['glasses', 'mask', 'ear', 'hairClip'])
  assert.equal(DEFAULT_COMPANION.companionOutfits.layers.hairClip, '')
  assert.equal(itemsOfSlot('hairClip').length, 47)
  assert.equal(itemsOfSlot('ear').length, 14)
  assert.equal(itemsOfSlot('glasses').length, 18)
  assert.equal(itemsOfSlot('bottom').length, 9)
  assert.equal(itemsOfSlot('shoes').length, 8)
  assert.equal(WARDROBE_SLOTS.includes('hairClip'), true)
  assert.equal(resolveFaceMutex({ headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', ear: 'cw2-ear-leaf' }).glasses, 'b6-glass-bolt')
  assert.equal(layersToLook({ headwear: 'cw2-hat-fox', hairClip: 'cw2-clip-coin' }, 60, 'history').hairClip, 'cw2-clip-coin')
})
