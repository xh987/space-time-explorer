/**
 * 头面部服饰 B1（18 件，来源 xingya-apparel-head-b1）。
 *
 * - ID / 名称 / 槽位 / 价格以包内 items.json 为准：头饰 6、眼镜 4、发夹 6、耳饰 2；
 * - 18 件 unlock.achievementId 均为 null：不伪造任何成就 ID，也不写入 ACHIEVEMENT_UNLOCK，
 *   按「成就待定」锁定处理（试戴可见、不可金币购买、不自动拥有）；
 * - GLB 根变换已由包内烘焙（baked-default-world-transform），运行时不再叠加 placement；
 * - 发夹走独立 hairClip 层，不复用 hair/hairstyle/headwear；
 * - 互斥规则（潜水盔清眼镜/耳饰/发夹、面具隐藏发夹、全包帽隐藏发夹）见 wearable-conflicts.js。
 */

import { ACHIEVEMENT_ITEM_BINDINGS } from '../utils/achievementUnlocks.js'

export const APPAREL_HEAD_B1_TAG = 'ah1'

const MODEL_BASE = 'static/xingya-apparel-head-b1/models'
const AVATAR_BASE = '/static/xingya-apparel-head-b1/avatars'
const PRODUCT_BASE = '/static/xingya-apparel-head-b1/products'
const LOCK_TEXT = '成就绑定待定（暂按锁定处理）'

// renderOrder 取自包内 renderOrderHint：ear 28 / hairClip 30 / glasses 32 / headwear 40
const ITEM_SEEDS = [
  {
    id: 'ah1-hat-crane', name: '纸鹤侧戴小帽', slot: 'headwear', price: 180, color: '#8fb9d6',
    renderOrder: 40, hideSprout: true,
    glbSha256: '4a62c56bd18db7ce4c30ccaa55934100e0a25c551c854ce29c185dcc55d08337',
    glbBytes: 264304, triangles: 4892,
    bounds: { min: [-0.7160590212687811, 3.65, -0.4762739878892898], max: [0.6312474566698074, 4.4495669287879265, 0.4662739878892898] }
  },
  {
    id: 'ah1-hat-windmill', name: '四叶风车小帽', slot: 'headwear', price: 180, color: '#7fb6a4',
    renderOrder: 40, hideSprout: true,
    glbSha256: '3e735fb4d4867f9432a18cb96bf60c3882887d78d14777049f3b2dde68826aa3',
    glbBytes: 179736, triangles: 6368,
    bounds: { min: [-0.5332, 3.63, -0.44689200997352596], max: [0.5332, 4.518864900054616, 0.43689200997352595] }
  },
  {
    id: 'ah1-hat-strawberry', name: '草莓甜心小帽', slot: 'headwear', price: 180, color: '#d96b6b',
    renderOrder: 40, hideSprout: true,
    glbSha256: 'faea834e1f7302d9d91c7af08ec02823190eff2e8185476d980ae5039f70aed3',
    glbBytes: 174440, triangles: 5944,
    bounds: { min: [-0.558, 3.63, -0.4764799952507019], max: [0.558, 4.5152414447673115, 0.44647999525070187] }
  },
  {
    id: 'ah1-hat-acorn', name: '圆顶橡果小帽', slot: 'headwear', price: 180, color: '#a8764c',
    renderOrder: 40, hideSprout: true,
    glbSha256: 'c34af6f618217e561e9e681793c0fb08445dfff474ea6ec22a86f1cb44045387',
    glbBytes: 174696, triangles: 6020,
    bounds: { min: [-0.558, 3.6, -0.4864799952507019], max: [0.558, 4.533, 0.43647999525070186] }
  },
  {
    id: 'ah1-hat-teapot', name: '暖暖小茶壶帽', slot: 'headwear', price: 180, color: '#d9a85a',
    renderOrder: 40, hideSprout: true,
    glbSha256: '02bbd9605aab1263eaf557b4b84a9a63d33bee13c17682d8d35a1617384fb475',
    glbBytes: 110608, triangles: 3872,
    bounds: { min: [-0.6061399984359741, 3.61, -0.4960679805278778], max: [0.6619999999999999, 4.395, 0.4660679805278778] }
  },
  {
    id: 'ah1-hat-kite', name: '菱格风筝小帽', slot: 'headwear', price: 180, color: '#7d9bc7',
    renderOrder: 40, hideSprout: true,
    glbSha256: '0df5e42216417c1e9eacac03b2b237abf0795fb64e117cc2d12a5c3b0101856f',
    glbBytes: 197924, triangles: 4868,
    bounds: { min: [-0.5207999999999999, 3.482450672959837, -0.44709801733493804], max: [0.5207999999999999, 4.555325809538201, 0.417098017334938] }
  },
  {
    id: 'ah1-glass-hex', name: '蜂巢六边镜', slot: 'glasses', price: 220, color: '#d9a84e',
    renderOrder: 32, hideSprout: false,
    glbSha256: '1511c767c042ebe13b940aed21640e535225b5e7f96cbe8850e6982d193a438b',
    glbBytes: 124748, triangles: 2820,
    bounds: { min: [-1.079972505569458, 2.7830546963214875, 0.40612824440002443], max: [1.079972505569458, 3.3769453036785126, 0.9744985580444335] }
  },
  {
    id: 'ah1-glass-browline', name: '复古眉线半框镜', slot: 'glasses', price: 220, color: '#6b5748',
    renderOrder: 32, hideSprout: false,
    glbSha256: '95213494d70ec1c855f64810c734feff3b69bdf74f5cdd3861eabe107a24f2d8',
    glbBytes: 130188, triangles: 3188,
    bounds: { min: [-1.079972505569458, 2.861000003218651, 0.40612824440002443], max: [1.079972505569458, 3.329833479523659, 0.9957215461134911] }
  },
  {
    id: 'ah1-glass-rimless', name: '轻量无框椭圆镜', slot: 'glasses', price: 220, color: '#9fb7c4',
    renderOrder: 32, hideSprout: false,
    glbSha256: '65af073c02a39a7b1aa75f65535932cdd8b10b35a7fa12a93b11c26abdfa277e',
    glbBytes: 161016, triangles: 4308,
    bounds: { min: [-1.079972505569458, 2.893584327697754, 0.40612824440002443], max: [1.079972505569458, 3.266415672302246, 0.9744985580444335] }
  },
  {
    id: 'ah1-glass-shutter', name: '圆钝百叶镜', slot: 'glasses', price: 220, color: '#7a8ea0',
    renderOrder: 32, hideSprout: false,
    glbSha256: '8e5b38b190cd02da76f1f1ab142720b650c595b3a9c384e6a02807cdf29d0bd9',
    glbBytes: 206984, triangles: 6116,
    bounds: { min: [-1.079972505569458, 2.8559999930858613, 0.40612824440002443], max: [1.079972505569458, 3.304000006914139, 0.983000000372529] }
  },
  {
    id: 'ah1-clip-music', name: '音符发夹', slot: 'hairClip', price: 160, color: '#c77b9e',
    renderOrder: 30, hideSprout: false,
    glbSha256: '5a2cc51c5d3b0ca1b9bc3125102da6d025a27a636800d537e8c89fa52b618a63',
    glbBytes: 91548, triangles: 3180,
    bounds: { min: [-0.6936386875410862, 3.374670403653356, 0.5991104924454231], max: [-0.36740536216157654, 3.7291296620442465, 0.7524690813043219] }
  },
  {
    id: 'ah1-clip-bow', name: '圆角蝴蝶结发夹', slot: 'hairClip', price: 160, color: '#d98ca0',
    renderOrder: 30, hideSprout: false,
    glbSha256: '4ba508762122141468f78217b0bed97c0d3e7acdb9c95bb80e7a50e3fc232921',
    glbBytes: 158256, triangles: 3520,
    bounds: { min: [0.28659237947846866, 3.3269736748172805, 0.5901207855263729], max: [0.7732250794980253, 3.6722052911961183, 0.7949698670708873] }
  },
  {
    id: 'ah1-clip-daisy', name: '小雏菊发夹', slot: 'hairClip', price: 160, color: '#e9d27a',
    renderOrder: 30, hideSprout: false,
    glbSha256: '2785a65c2872203c46a82b49720c5b1fed0c7912ef8bee17ee64b89dcce37b0f',
    glbBytes: 131224, triangles: 4344,
    bounds: { min: [-0.7291900862000784, 3.3168068156763537, 0.6392248286593679], max: [-0.3659191345290083, 3.6813633308977116, 0.8412849339787687] }
  },
  {
    id: 'ah1-clip-pearl', name: '三珍珠发夹', slot: 'hairClip', price: 160, color: '#e8e2d2',
    renderOrder: 30, hideSprout: false,
    glbSha256: 'df2c0f76a48e6335ebdf576d344f6a3425924d1c5b4a0337b19997c332f46988',
    glbBytes: 65104, triangles: 2228,
    bounds: { min: [0.38577134668040836, 3.326260666237295, 0.6080802684689524], max: [0.7512088542076525, 3.5937985762860785, 0.8161088526232343] }
  },
  {
    id: 'ah1-clip-key', name: '小圆钥匙发夹', slot: 'hairClip', price: 160, color: '#d4af5e',
    renderOrder: 30, hideSprout: false,
    glbSha256: '0ec2ef5fa12a95ceedfc53e2c8472f7ca6f640de756df082e873d0d25bcb6efd',
    glbBytes: 92496, triangles: 3204,
    bounds: { min: [-0.6585693602446254, 3.3162787814269525, 0.6190354590663113], max: [-0.4538305172744685, 3.735236923405968, 0.7733346243229937] }
  },
  {
    id: 'ah1-clip-brush', name: '小画笔画夹', slot: 'hairClip', price: 160, color: '#d98b5f',
    renderOrder: 30, hideSprout: false,
    glbSha256: '4a0f00aaef28ff528736ce2664939f947b11653af1499284896872e1fffdd25e',
    glbBytes: 86724, triangles: 2904,
    bounds: { min: [0.5107603173036834, 3.3266777991087406, 0.6195690142639102], max: [0.6487581147138151, 3.754580125307732, 0.787528447039958] }
  },
  {
    id: 'ah1-ear-cherry', name: '樱桃耳坠', slot: 'ear', price: 170, color: '#c94f5a',
    renderOrder: 28, hideSprout: false,
    glbSha256: '1f6a392d5c6b321df919636d101bd9df6e282637072900a03ae30631e7cdcfc8',
    glbBytes: 98508, triangles: 3328,
    bounds: { min: [-1.1540156963467598, 2.42, 0.17446590960025787], max: [1.1540156963467598, 3.046339511871338, 0.48912506341934203] }
  },
  {
    id: 'ah1-ear-bell', name: '圆铃耳坠', slot: 'ear', price: 160, color: '#e2b95c',
    renderOrder: 28, hideSprout: false,
    glbSha256: '5f67f8ce3e664505c4be8c735b8f4031162659e43b6ee70b21752281521226a0',
    glbBytes: 100972, triangles: 3488,
    bounds: { min: [-1.135000005364418, 2.4250000000000003, 0.17446590960025787], max: [1.135000005364418, 3.046339511871338, 0.47500000536441805] }
  }
]

function avatarMap(id, suffix = '') {
  const map = {}
  for (const size of [36, 48, 64]) map[size] = `${AVATAR_BASE}/${id}-${size}${suffix}.png`
  return map
}

export const APPAREL_HEAD_B1_ITEMS = Object.freeze(ITEM_SEEDS.map((seed) => {
  const binding = ACHIEVEMENT_ITEM_BINDINGS[seed.id]
  return Object.freeze({
  id: seed.id,
  name: seed.name,
  slot: seed.slot,
  theme: APPAREL_HEAD_B1_TAG,
  kind: binding ? 'achievement' : 'buy',
  price: seed.price,
  color: seed.color,
  visibility: 'head',
  renderOrder: seed.renderOrder,
  hideSprout: seed.hideSprout,
  // 成就解锁件：绑定唯一成就，不可金币购买；达成后由账本幂等发放
  achievement: binding ? binding.achievementId : null,
  achievementPending: !binding,
  unlock: binding ? binding.condition : LOCK_TEXT,
  condition: binding ? binding.condition : LOCK_TEXT,
  model: `${MODEL_BASE}/${seed.id}.glb`,
  productImage: `${PRODUCT_BASE}/${seed.id}-176.png`,
  thumbImage: `/static/xingya-thumbs/${seed.id}.webp`,
  minAvatarSize: 36,
  avatars: Object.freeze(avatarMap(seed.id)),
  avatars2x: Object.freeze(avatarMap(seed.id, '@2x')),
  glbSha256: seed.glbSha256,
  glbBytes: seed.glbBytes,
  triangles: seed.triangles,
  bounds: Object.freeze({
    min: Object.freeze([...seed.bounds.min]),
    max: Object.freeze([...seed.bounds.max])
  }),
  ...(binding && binding.contentHold ? { contentHold: true } : {})
  })
}))

export const APPAREL_HEAD_B1_IDS = Object.freeze(APPAREL_HEAD_B1_ITEMS.map((item) => item.id))
export const APPAREL_HEAD_B1_MAP = new Map(APPAREL_HEAD_B1_ITEMS.map((item) => [item.id, item]))
