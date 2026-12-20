/**
 * 藏品改服装饰品 B3（12 件，来源 xingya-collectible-wearables-b3）。
 *
 * - 每件 ID / 名称 / 槽位 / 价格 / 来源藏品 / 取景 / 渲染顺序 / hideSprout 取自包内 items.json；
 * - 12 件 achievementId 均为 null：不伪造成就 ID、不写入 ACHIEVEMENT_UNLOCK，
 *   按「成就待定」锁定（试穿可见、不可金币购买、不自动拥有）；
 * - GLB 根变换已按 v1-normalized-avatar-root 烘焙（baked-default-world-transform），运行时不再叠加；
 * - 槽位：头饰 1 / 发夹 6 / 耳饰 1 / 面饰 1 / 背饰 1 / 手持 2；
 *   cw3-mask-scale 为侧颊面饰（eyeCoverage=none，R1 清 glasses，不执行 R2 清 mouth/beard，
 *   可与 iris 共存），详见 face-rules.js / wearable-conflicts.js。
 */

import { ACHIEVEMENT_ITEM_BINDINGS } from '../utils/achievementUnlocks.js'

export const COLLECTIBLE_WEARABLES_B3_TAG = 'cw3'

export const COLLECTIBLE_WEARABLES_B3_PACKAGE = Object.freeze({
  dir: 'xingya-collectible-wearables-b3',
  zip: 'xingya-collectible-wearables-b3.zip',
  bytes: 13944249,
  sha256: 'dcfc0d88fab0d0d9e737560da1627e544892743c4536907bfc2c01ff6107ce32',
  items: 12
})

const ITEM_SEEDS = [
  {
    id: 'cw3-hat-feather',
    name: '灰羽侧戴头饰',
    slot: 'headwear',
    price: 180,
    color: '#ded9c8',
    visibility: 'head',
    renderOrder: 42,
    hideSprout: true,
    sourceCollectibleId: 'bio-003',
    sourceCollectibleName: '鸟羽',
    glbBytes: 247188,
    glbSha256: 'a15ba5dc52fa7bba5340ac40debb99fb059ee8e09b88e489c1b37f6cdb165265',
    triangles: 5684,
    boundsMin: [0.380275, 3.344372, 0.151622],
    boundsMax: [1.008492, 4.423141, 0.484844]
  },
  {
    id: 'cw3-clip-oracle',
    name: '甲骨刻符圆边发夹',
    slot: 'hairClip',
    price: 190,
    color: '#c7ab78',
    visibility: 'head',
    renderOrder: 34,
    hideSprout: false,
    sourceCollectibleId: 'his-003',
    sourceCollectibleName: '甲骨片',
    glbBytes: 334444,
    glbSha256: '487053003cd55f4314cd197a035859c7ff8146151f3ca4af250fa4a1484792e2',
    triangles: 2124,
    boundsMin: [-1.049251, 3.378998, 0.362841],
    boundsMax: [-0.396782, 4.098508, 0.607426]
  },
  {
    id: 'cw3-clip-salt',
    name: '死海晶簇圆尖发夹',
    slot: 'hairClip',
    price: 200,
    color: '#8fc8c4',
    visibility: 'head',
    renderOrder: 34,
    hideSprout: false,
    sourceCollectibleId: 'geo-019',
    sourceCollectibleName: '死海盐晶',
    glbBytes: 140252,
    glbSha256: '317fe127d3395500efd17f8d086b9a25a42148777755cc46938b38eb84051602',
    triangles: 2316,
    boundsMin: [0.42896, 3.406474, 0.209277],
    boundsMax: [0.987189, 4.071355, 0.770303]
  },
  {
    id: 'cw3-clip-eco',
    name: '绿叶环保徽章发夹',
    slot: 'hairClip',
    price: 170,
    color: '#7ea66b',
    visibility: 'head',
    renderOrder: 34,
    hideSprout: false,
    sourceCollectibleId: 'mor-009',
    sourceCollectibleName: '环保徽章',
    glbBytes: 313824,
    glbSha256: 'd4135c7cdcadec248b7735bb6dd1fd7e065956745570eb9979ad74afd5ef42f3',
    triangles: 3924,
    boundsMin: [-0.948978, 3.461889, 0.370561],
    boundsMax: [-0.479492, 3.941945, 0.606664]
  },
  {
    id: 'cw3-clip-letter',
    name: '红心感恩信发夹',
    slot: 'hairClip',
    price: 170,
    color: '#d9c7a8',
    visibility: 'head',
    renderOrder: 34,
    hideSprout: false,
    sourceCollectibleId: 'mor-010',
    sourceCollectibleName: '感恩信',
    glbBytes: 439376,
    glbSha256: 'a3a4d1b0afbd15bfebf4f0fe9f4bb98e0caf76ba09eae98053b7c25a1ee0ffa9',
    triangles: 5232,
    boundsMin: [-0.985175, 3.39638, 0.305207],
    boundsMax: [-0.402589, 3.902381, 0.57783]
  },
  {
    id: 'cw3-clip-pinecone',
    name: '松果鳞片发夹',
    slot: 'hairClip',
    price: 170,
    color: '#76513e',
    visibility: 'head',
    renderOrder: 34,
    hideSprout: false,
    sourceCollectibleId: 'bio-004',
    sourceCollectibleName: '松果',
    glbBytes: 630804,
    glbSha256: 'c69727bcaa69a6cd297d002cb1acf7dc5ce77d8fa3e8323cda63e22416cd6460',
    triangles: 7512,
    boundsMin: [0.568367, 3.387835, 0.194947],
    boundsMax: [0.963707, 3.977806, 0.673307]
  },
  {
    id: 'cw3-clip-element',
    name: '碳氧元素方块发夹',
    slot: 'hairClip',
    price: 190,
    color: '#7c8f8d',
    visibility: 'head',
    renderOrder: 34,
    hideSprout: false,
    sourceCollectibleId: 'che-001',
    sourceCollectibleName: '元素方块',
    glbBytes: 94432,
    glbSha256: '8172755f55e8bd39d2752e1df66f5fc567c799e2e76f3753765dedac3969cacd',
    triangles: 1326,
    boundsMin: [0.433734, 3.451284, 0.219817],
    boundsMax: [0.988809, 3.955072, 0.809879]
  },
  {
    id: 'cw3-ear-shell',
    name: '橙红扇贝耳坠',
    slot: 'ear',
    price: 150,
    color: '#d97945',
    visibility: 'head',
    renderOrder: 36,
    hideSprout: false,
    sourceCollectibleId: 'bio-007',
    sourceCollectibleName: '贝壳',
    glbBytes: 403644,
    glbSha256: 'c7f1fc373b12a19998a8276fee28edd0e13bd719703b2408a3b241c15d2da9b4',
    triangles: 7440,
    boundsMin: [-1.24217, 2.708329, 0.131299],
    boundsMax: [1.242777, 3.37563, 0.612603]
  },
  {
    id: 'cw3-mask-scale',
    name: '珠光鱼鳞侧颊面饰',
    slot: 'mask',
    price: 180,
    color: '#c8d2bd',
    visibility: 'head',
    renderOrder: 40,
    hideSprout: false,
    sourceCollectibleId: 'bio-013',
    sourceCollectibleName: '鱼鳞片',
    glbBytes: 322688,
    glbSha256: '5af300954ee495dff8d6cceacae2090f0e649bcaa04fd8653c3189715e288833',
    triangles: 4824,
    boundsMin: [0.483596, 2.629992, 0.015762],
    boundsMax: [1.145808, 3.357429, 0.818201],
    faceCategory: 'face-accessory',
    eyeCoverage: 'none',
    mouthCoverage: 'none'
  },
  {
    id: 'cw3-back-seedbag',
    name: '自然种子小背袋',
    slot: 'back',
    price: 230,
    color: '#5d4630',
    visibility: 'full',
    renderOrder: -20,
    hideSprout: false,
    sourceCollectibleId: 'bio-006',
    sourceCollectibleName: '种子袋',
    glbBytes: 372108,
    glbSha256: 'd26fc47d244a184bc9d5c976628222976b2d61cb31c5eedf1456c2bf83263192',
    triangles: 6136,
    boundsMin: [-0.356875, 1.7, -1.059584],
    boundsMax: [0.354129, 2.609974, -0.223613]
  },
  {
    id: 'cw3-tool-gavel',
    name: '圆边木法槌握具',
    slot: 'tool',
    price: 190,
    color: '#76513e',
    visibility: 'full',
    renderOrder: 30,
    hideSprout: false,
    sourceCollectibleId: 'mor-006',
    sourceCollectibleName: '法槌模型',
    glbBytes: 74580,
    glbSha256: '36c95f1703a7e78d304ad4698d0f60ca39bdf3e108f8cdb3a56d7b11594c56b8',
    triangles: 1304,
    boundsMin: [0.452002, 1.06613, 0.481743],
    boundsMax: [1.167679, 1.857005, 0.808551]
  },
  {
    id: 'cw3-tool-potion',
    name: '星纹紫晶装饰瓶握具',
    slot: 'tool',
    price: 200,
    color: '#8878b8',
    visibility: 'full',
    renderOrder: 30,
    hideSprout: false,
    sourceCollectibleId: 'che-020',
    sourceCollectibleName: '炼金瓶',
    glbBytes: 194332,
    glbSha256: '8a12e83da8ee152ca9131c328eaeea28dc6d2526de41925e68be005dcb688b05',
    triangles: 2660,
    boundsMin: [0.469609, 1.096825, 0.381893],
    boundsMax: [1.088331, 1.887251, 0.865482]
  }
]

const MODEL_BASE = 'static/xingya-wearables-b3/models'
const AVATAR_BASE = '/static/xingya-wearables-b3/avatars'
const PENDING_CONDITION = '成就绑定待定（暂按锁定处理）'

function avatarMap(id, suffix = '') {
  const map = {}
  for (const size of [36, 48, 64]) map[size] = `${AVATAR_BASE}/${id}-${size}${suffix}.png`
  return map
}

function expand(seed) {
  const binding = ACHIEVEMENT_ITEM_BINDINGS[seed.id]
  const item = {
    id: seed.id,
    name: seed.name,
    slot: seed.slot,
    batch: 3,
    theme: COLLECTIBLE_WEARABLES_B3_TAG,
    kind: binding ? 'achievement' : 'buy',
    price: seed.price,
    color: seed.color,
    visibility: seed.visibility,
    renderOrder: seed.renderOrder,
    // 成就解锁件：绑定唯一成就，不可金币购买；达成后由账本幂等发放
    achievement: binding ? binding.achievementId : null,
    achievementPending: !binding,
    unlock: binding ? binding.condition : PENDING_CONDITION,
    condition: binding ? binding.condition : PENDING_CONDITION,
    model: `${MODEL_BASE}/${seed.id}.glb`,
    sourceCollectibleId: seed.sourceCollectibleId,
    sourceCollectibleName: seed.sourceCollectibleName,
    sourceBatch: 'b3',
    hideSprout: seed.hideSprout,
    glbBytes: seed.glbBytes,
    glbSha256: seed.glbSha256,
    triangles: seed.triangles,
    bounds: { min: seed.boundsMin, max: seed.boundsMax }
  }
  if (binding && binding.contentHold) item.contentHold = true
  if (seed.visibility === 'head') {
    item.minAvatarSize = 36
    item.avatars = avatarMap(seed.id)
    item.avatars2x = avatarMap(seed.id, '@2x')
  }
  if (seed.faceCategory) {
    item.faceCategory = seed.faceCategory
    item.eyeCoverage = seed.eyeCoverage
    item.mouthCoverage = seed.mouthCoverage
  }
  return Object.freeze(item)
}

export const COLLECTIBLE_WEARABLES_B3_ITEMS = Object.freeze(ITEM_SEEDS.map(expand))
export const COLLECTIBLE_WEARABLES_B3_IDS = Object.freeze(COLLECTIBLE_WEARABLES_B3_ITEMS.map((item) => item.id))
export const COLLECTIBLE_WEARABLES_B3_MAP = new Map(COLLECTIBLE_WEARABLES_B3_ITEMS.map((item) => [item.id, item]))
