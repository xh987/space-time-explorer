/**
 * beta.10 藏品改服装饰品 B2（12 件，来源 xingya-collectible-wearables-b2）。
 *
 * - ID / 名称 / 槽位 / 价格以包内 items.json 为准；
 * - 12 件 achievement 均为 null：不伪造任何成就 ID，也不写入 ACHIEVEMENT_UNLOCK，
 *   按「成就待定」锁定处理（试穿可见、不可金币购买、不自动拥有）；
 * - GLB 根变换已由包内烘焙（v1-normalized-avatar-root），运行时不再叠加 placement；
 * - hairClip 为独立层，不复用 hair/hairstyle 槽；互斥规则见 wearable-conflicts.js。
 */

import { ACHIEVEMENT_ITEM_BINDINGS } from '../utils/achievementUnlocks.js'

export const COLLECTIBLE_WEARABLES_B2_TAG = 'cw2'

const MODEL_BASE = 'static/xingya-wearables-b2/models'
const AVATAR_BASE = '/static/xingya-wearables-b2/avatars'

// 12 件基础资料：id / 名称 / 槽位 / 价格 / 取景 / 渲染顺序 / 来源藏品 / 色块回退
const ITEM_SEEDS = [
  {
    id: 'cw2-hat-nest', name: '栖枝鸟巢帽', slot: 'headwear', price: 220,
    visibility: 'head', renderOrder: 6, color: '#8a6a45',
    sourceCollectibleId: 'bio-014', sourceCollectibleName: '鸟巢模型',
    hideSprout: true, hasAvatars: true
  },
  {
    id: 'cw2-hat-fox', name: '趴趴狐头顶帽', slot: 'headwear', price: 260,
    visibility: 'head', renderOrder: 6, color: '#d98a4e',
    sourceCollectibleId: 'geo-013', sourceCollectibleName: '北极狐挂件',
    hideSprout: true, hasAvatars: true
  },
  {
    id: 'cw2-clip-satellite', name: '东方红卫星发夹', slot: 'hairClip', price: 200,
    visibility: 'head', renderOrder: 6, color: '#c9a54e',
    sourceCollectibleId: 'his-020', sourceCollectibleName: '东方红一号模型',
    hideSprout: false, hasAvatars: true
  },
  {
    id: 'cw2-clip-constitution', name: '宪法书签流苏发夹', slot: 'hairClip', price: 180,
    visibility: 'head', renderOrder: 6, color: '#b83a32',
    sourceCollectibleId: 'mor-001', sourceCollectibleName: '宪法书签',
    hideSprout: false, hasAvatars: true
  },
  {
    id: 'cw2-clip-molecule', name: '分子彩球发夹', slot: 'hairClip', price: 160,
    visibility: 'head', renderOrder: 6, color: '#5c8fc4',
    sourceCollectibleId: 'che-011', sourceCollectibleName: '分子模型',
    hideSprout: false, hasAvatars: true
  },
  {
    id: 'cw2-clip-coin', name: '半两方孔发扣', slot: 'hairClip', price: 180,
    visibility: 'head', renderOrder: 6, color: '#b08d4e',
    sourceCollectibleId: 'his-004', sourceCollectibleName: '半两钱',
    hideSprout: false, hasAvatars: true
  },
  {
    id: 'cw2-ear-leaf', name: '叶脉垂坠耳饰', slot: 'ear', price: 140,
    visibility: 'head', renderOrder: 6, color: '#b7c96a',
    sourceCollectibleId: 'bio-001', sourceCollectibleName: '叶脉书签',
    hideSprout: false, hasAvatars: true
  },
  {
    id: 'cw2-ear-crystal', name: '明矾晶簇耳坠', slot: 'ear', price: 160,
    visibility: 'head', renderOrder: 6, color: '#9cc8e8',
    sourceCollectibleId: 'che-004', sourceCollectibleName: '明矾晶体',
    hideSprout: false, hasAvatars: true
  },
  {
    id: 'cw2-mask-butterfly', name: '蝶翼侧颊面具', slot: 'mask', price: 180,
    visibility: 'head', renderOrder: 4, color: '#e08a3c',
    sourceCollectibleId: 'bio-009', sourceCollectibleName: '蝴蝶翅',
    hideSprout: false, hasAvatars: true,
    faceCategory: 'face-accessory', eyeCoverage: 'none', mouthCoverage: 'none'
  },
  {
    id: 'cw2-back-yarn', name: '毛线团小背包', slot: 'back', price: 240,
    visibility: 'full', renderOrder: 0, color: '#6f8fa8',
    sourceCollectibleId: 'geo-004', sourceCollectibleName: '羊毛线',
    hideSprout: false, hasAvatars: false
  },
  {
    id: 'cw2-tool-compass', name: '航海罗盘握具', slot: 'tool', price: 200,
    visibility: 'full', renderOrder: 2, color: '#c9a54e',
    sourceCollectibleId: 'geo-020', sourceCollectibleName: '环球航海罗盘',
    hideSprout: false, hasAvatars: false
  },
  {
    id: 'cw2-tool-sand', name: '撒哈拉沙瓶握具', slot: 'tool', price: 180,
    visibility: 'full', renderOrder: 2, color: '#d9b26a',
    sourceCollectibleId: 'geo-017', sourceCollectibleName: '撒哈拉沙瓶',
    hideSprout: false, hasAvatars: false
  }
]

function avatarMap(id, suffix = '') {
  const map = {}
  for (const size of [36, 48, 64]) map[size] = `${AVATAR_BASE}/${id}-${size}${suffix}.png`
  return map
}

export const COLLECTIBLE_WEARABLES_B2_ITEMS = ITEM_SEEDS.map((seed) => {
  const binding = ACHIEVEMENT_ITEM_BINDINGS[seed.id]
  const item = {
    id: seed.id,
    name: seed.name,
    slot: seed.slot,
    theme: COLLECTIBLE_WEARABLES_B2_TAG,
    kind: binding ? 'achievement' : 'buy',
    price: seed.price,
    color: seed.color,
    visibility: seed.visibility,
    renderOrder: seed.renderOrder,
    // 成就解锁件：绑定唯一成就，不可金币购买；达成后由账本幂等发放
    achievement: binding ? binding.achievementId : null,
    achievementPending: !binding,
    unlock: binding ? binding.condition : '成就绑定待定（暂按锁定处理）',
    condition: binding ? binding.condition : '成就绑定待定（暂按锁定处理）',
    model: `${MODEL_BASE}/${seed.id}.glb`,
    sourceCollectibleId: seed.sourceCollectibleId,
    sourceCollectibleName: seed.sourceCollectibleName,
    hideSprout: seed.hideSprout
  }
  if (binding && binding.contentHold) item.contentHold = true
  if (seed.hasAvatars) {
    item.minAvatarSize = 36
    item.avatars = avatarMap(seed.id)
    item.avatars2x = avatarMap(seed.id, '@2x')
  }
  if (seed.faceCategory) {
    item.faceCategory = seed.faceCategory
    item.eyeCoverage = seed.eyeCoverage
    item.mouthCoverage = seed.mouthCoverage
  }
  return item
})

export const COLLECTIBLE_WEARABLES_B2_IDS = Object.freeze(COLLECTIBLE_WEARABLES_B2_ITEMS.map((item) => item.id))
export const COLLECTIBLE_WEARABLES_B2_MAP = new Map(COLLECTIBLE_WEARABLES_B2_ITEMS.map((item) => [item.id, item]))
