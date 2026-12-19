/**
 * beta.8 Phase 2：头饰第一批 8 件正式模型配置。
 * 以 height-r2 包内降高后的 GLB 为准；placement 为 fit/xingya-headwear-batch1@8965442
 * 复验后的最终贴合值（火箭 y=2.98、潜水盔 scale=0.99，其余按包内参数）。
 * 商品名称/价格/成就与包内 items.mjs 一致；GLB 根节点自带摆放，不再二次旋转。
 * beta.10：全包式潜水盔同时清独立 hairClip 层（位置冲突，见 v3/wearable-conflicts.js）。
 */
export const HEADWEAR_BATCH_TAG = 'hw1'

const ITEM_SEEDS = [
  {
    id: 'hat-paper-boat',
    name: '小纸船航海帽',
    shortName: '纸船',
    price: 260,
    color: '#4d8db7',
    placement: [0, 3.1, 0],
    scale: 0.955,
    clearSlotsOnWear: [],
    suppressVisualSlots: [],
    minAvatarSize: 36
  },
  {
    id: 'hat-magnifier',
    name: '探索放大镜',
    shortName: '放大镜',
    price: 320,
    color: '#d9a84e',
    placement: [0, 3.1, 0],
    scale: 0.955,
    clearSlotsOnWear: [],
    suppressVisualSlots: [],
    minAvatarSize: 36
  },
  {
    id: 'hat-hourglass',
    name: '时光沙漏帽',
    shortName: '沙漏',
    price: 0,
    color: '#c77b4d',
    placement: [0, 3.1, 0],
    scale: 0.955,
    clearSlotsOnWear: [],
    suppressVisualSlots: [],
    minAvatarSize: 36,
    achievement: 'review_50',
    condition: '复习队列毕业 50 题'
  },
  {
    id: 'hat-rain-cloud',
    name: '积雨云小帽',
    shortName: '雨云',
    price: 360,
    color: '#758da8',
    placement: [0, 3.1, 0],
    scale: 0.955,
    clearSlotsOnWear: [],
    suppressVisualSlots: [],
    minAvatarSize: 36
  },
  {
    id: 'helm-diver',
    name: '深海潜水盔',
    shortName: '潜水盔',
    price: 720,
    color: '#c77b4d',
    placement: [0, 3.1, 0],
    // 上一轮复验：0.955→0.99 后壳外穿出 0、兜帽后极位于壳内
    scale: 0.99,
    clearSlotsOnWear: ['glasses', 'mask', 'ear', 'hairClip'],
    suppressVisualSlots: ['hair'],
    minAvatarSize: 48
  },
  {
    id: 'hat-rocket',
    name: '冲刺火箭帽',
    shortName: '火箭',
    price: 0,
    color: '#d96555',
    placement: [0, 2.98, 0],
    scale: 0.955,
    clearSlotsOnWear: [],
    suppressVisualSlots: [],
    minAvatarSize: 36,
    achievement: 'sprint_12',
    condition: '抢答赛答对 12 题'
  },
  {
    id: 'hat-lighthouse',
    name: '领航灯塔帽',
    shortName: '灯塔',
    price: 0,
    color: '#c95349',
    placement: [0, 3.1, 0],
    scale: 0.955,
    clearSlotsOnWear: [],
    suppressVisualSlots: [],
    minAvatarSize: 36,
    achievement: 'level_50',
    condition: '通关 50 个关卡'
  },
  {
    id: 'hat-moon-cradle',
    name: '月牙摇篮帽',
    shortName: '月牙',
    price: 420,
    color: '#f2c55c',
    placement: [0, 3.1, 0],
    scale: 0.955,
    clearSlotsOnWear: [],
    suppressVisualSlots: [],
    minAvatarSize: 36
  }
]

export const HEADWEAR_BATCH1_ITEMS = ITEM_SEEDS.map((seed) => {
  const achievement = seed.achievement || ''
  const kind = achievement ? 'achievement' : 'buy'
  const avatars = {
    36: `/static/xingya-headwear/avatars/${seed.id}-36.png`,
    48: `/static/xingya-headwear/avatars/${seed.id}-48.png`,
    64: `/static/xingya-headwear/avatars/${seed.id}-64.png`
  }
  return {
    id: seed.id,
    name: seed.name,
    shortName: seed.shortName,
    slot: 'headwear',
    theme: HEADWEAR_BATCH_TAG,
    kind,
    price: seed.price,
    color: seed.color,
    visibility: 'head',
    unlock: kind === 'achievement' ? seed.condition : `金币购买 · ${seed.price}`,
    achievement,
    condition: seed.condition || '',
    model: `static/xingya-headwear/${seed.id}.glb`,
    placement: {
      position: [...seed.placement],
      rotation: [0, 0, 0],
      scale: seed.scale
    },
    hideSprout: true,
    clearSlotsOnWear: [...seed.clearSlotsOnWear],
    suppressVisualSlots: [...seed.suppressVisualSlots],
    restoreClearedGearOnRemove: false,
    minAvatarSize: seed.minAvatarSize,
    avatars,
    renderOrder: 6
  }
})

export const HEADWEAR_BATCH1_IDS = Object.freeze(HEADWEAR_BATCH1_ITEMS.map((item) => item.id))
export const HEADWEAR_BATCH1_MAP = new Map(HEADWEAR_BATCH1_ITEMS.map((item) => [item.id, item]))
