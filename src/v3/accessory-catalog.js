/**
 * beta.8 Phase 1：20 件新配饰（来源 xingya-accessories-20 接入包）。
 *
 * - ID / 名称 / 槽位 / 价格与获取建议按包内 items.json；
 * - 两个 0 金币成就款在 items.json 中 achievementId=null（needs-product-definition），
 *   这里只登记为 achievementPending，不伪造正式成就 ID；
 * - GLB 根节点已包含默认 position/rotation/scale，运行时不再重复应用；
 * - renderOrder 取自 items.json 的 renderOrderHint（面绘 3 / 虹膜与眼罩 4 / 眼镜 5）。
 */

export const ACCESSORY_MODEL_VERSION = 'b6-phase1'

// 徽章按当前上衣切换 rootPosition.z（items.json 的 outfitZ，仅 8 件上衣 + clean）
export const BADGE_OUTFIT_Z = Object.freeze({
  clean: 0.665,
  'history-robe': 0.69,
  'geography-jacket': 0.705,
  'morality-vest': 0.65,
  'biology-coat': 0.68,
  'chemistry-robe': 0.7,
  'top-robe': 0.705,
  'top-jacket': 0.71
})

const raw = [
  {
    id: 'b6-hat-antenna', name: '灵感双星天线帽', slot: 'headwear', price: 220,
    visibility: 'head', color: '#e8a83e', renderOrder: 0
  },
  {
    id: 'b6-hat-perfect-orbit', name: '全对星环', slot: 'headwear', price: 0,
    visibility: 'head', color: '#e2b957', renderOrder: 0,
    achievementPending: true,
    condition: '连续 3 次答题全对（成就待产品定义）'
  },
  {
    id: 'b6-glass-bolt', name: '闪电圆框镜', slot: 'glasses', price: 180,
    visibility: 'head', color: '#665348', renderOrder: 5,
    faceCategory: 'glasses', eyeCoverage: 'transparent-lenses'
  },
  {
    id: 'b6-mask-lucky-star', name: '幸运星面颊贴', slot: 'mask', price: 120,
    visibility: 'head', color: '#e8b95a', renderOrder: 3,
    faceCategory: 'face-paint', eyeCoverage: 'none'
  },
  {
    id: 'b6-badge-perfect-star', name: '全对勾星奖章', slot: 'badge', price: 0,
    visibility: 'bust', color: '#cba35c', renderOrder: 0,
    achievementPending: true,
    condition: '任一章节首次全对（成就待产品定义）',
    outfitZ: BADGE_OUTFIT_Z
  },
  {
    id: 'b6-tool-pencil', name: '满分铅笔', slot: 'tool', price: 120,
    visibility: 'full', color: '#e2942a', renderOrder: 0, anchor: 'pocket'
  },
  {
    id: 'b6-hat-open-book', name: '翻开答案书', slot: 'headwear', price: 220,
    visibility: 'head', color: '#5f9e83', renderOrder: 0
  },
  {
    id: 'b6-hat-planet-phone', name: '星球通讯耳机', slot: 'headwear', price: 240,
    visibility: 'head', color: '#5c9fbd', renderOrder: 0
  },
  {
    id: 'b6-glass-heart', name: '心动爱心镜', slot: 'glasses', price: 180,
    visibility: 'head', color: '#d86763', renderOrder: 5,
    faceCategory: 'glasses', eyeCoverage: 'transparent-lenses'
  },
  {
    id: 'b6-glass-check-visor', name: '全对一体护目镜', slot: 'glasses', price: 200,
    visibility: 'head', color: '#5c9fbd', renderOrder: 5,
    faceCategory: 'glasses', eyeCoverage: 'transparent-lenses'
  },
  {
    id: 'b6-mask-check-blush', name: '对勾腮红', slot: 'mask', price: 120,
    visibility: 'head', color: '#e89aa0', renderOrder: 3,
    faceCategory: 'face-paint', eyeCoverage: 'none'
  },
  {
    id: 'b6-mask-rainbow', name: '彩虹好运面绘', slot: 'mask', price: 120,
    visibility: 'head', color: '#e8a83e', renderOrder: 3,
    faceCategory: 'face-paint', eyeCoverage: 'none'
  },
  {
    id: 'b6-glass-monocle', name: '星轨单片镜', slot: 'glasses', price: 220,
    visibility: 'head', color: '#d3ad64', renderOrder: 5,
    faceCategory: 'glasses', eyeCoverage: 'transparent-lenses'
  },
  {
    id: 'b6-glass-cat-eye', name: '猫眼飞檐镜', slot: 'glasses', price: 200,
    visibility: 'head', color: '#6a548a', renderOrder: 5,
    faceCategory: 'glasses', eyeCoverage: 'transparent-lenses'
  },
  {
    id: 'b6-mask-fox', name: '赤狐半脸面具', slot: 'mask', price: 280,
    visibility: 'head', color: '#d67b50', renderOrder: 4,
    faceCategory: 'half-face', eyeCoverage: 'eye-openings'
  },
  {
    id: 'b6-mask-moon-blindfold', name: '月影遮光眼罩', slot: 'mask', price: 180,
    visibility: 'head', color: '#3d4a7a', renderOrder: 4,
    faceCategory: 'blindfold', eyeCoverage: 'opaque'
  },
  {
    id: 'b6-mask-peacock', name: '孔雀翎眼影', slot: 'mask', price: 160,
    visibility: 'head', color: '#3a7fb5', renderOrder: 3,
    faceCategory: 'eye-makeup', eyeCoverage: 'none'
  },
  {
    id: 'b6-mask-meteor-tear', name: '流星泪面绘', slot: 'mask', price: 120,
    visibility: 'head', color: '#e2b957', renderOrder: 3,
    faceCategory: 'face-paint', eyeCoverage: 'none'
  },
  {
    id: 'b6-iris-galaxy', name: '星澜虹膜', slot: 'iris', price: 180,
    visibility: 'head', color: '#2c86c4', renderOrder: 4,
    faceCategory: 'iris', eyeCoverage: 'iris-only'
  },
  {
    id: 'b6-iris-amber-cat', name: '琥珀猫瞳', slot: 'iris', price: 160,
    visibility: 'head', color: '#d6a13e', renderOrder: 4,
    faceCategory: 'iris', eyeCoverage: 'iris-only'
  }
]

export const ACCESSORY_ITEMS = raw.map((entry) => ({
  ...entry,
  theme: 'b6',
  kind: entry.price === 0 ? 'achievement' : 'buy',
  unlock: entry.achievementPending ? entry.condition : `金币购买 · ${entry.price}`,
  model: `static/xingya-accessories/${entry.id}.glb`
}))

export const ACCESSORY_ITEM_MAP = new Map(ACCESSORY_ITEMS.map((item) => [item.id, item]))
