/**
 * 产出侧低币化：唯一政策出处。
 *
 * 全部内容统一按此口径结算，不再区分册别代际：
 * - 关卡首通金币 = 基础值 × 60%（重打仍 20%，见 levelReward.js）
 * - 章节点亮 0 金币、图鉴收录 0 金币
 * - 事件首次阅读 0 金币
 *
 * 三笔改发旅程藏品：复用 userStore.ownedShopItems 承载，幂等，不新造货币与字段。
 */

export const FIRST_CLEAR_COIN_RATE = 0.6
export const CHAPTER_CLEAR_COINS = 0
export const ATLAS_COLLECT_COINS = 0
export const FIRST_READ_COINS = 0

export const COLLECTIBLES = [
  { id: 'seal-first-clear', name: '首通印', icon: '🧭', desc: '首次通关任意关卡时获得' },
  { id: 'seal-chapter', name: '章节印', icon: '🔖', desc: '章节点亮时获得' },
  { id: 'seal-first-read', name: '收藏印', icon: '📜', desc: '首次阅读历史事件时获得' }
]

const COLLECTIBLE_MAP = new Map(COLLECTIBLES.map((item) => [item.id, item]))

export function getCollectible(id) {
  return COLLECTIBLE_MAP.get(id) || null
}

export function isCollectibleId(id) {
  return COLLECTIBLE_MAP.has(id)
}

/** 发放藏品：已拥有返回 false，不重复写入 */
export function grantCollectible(userStore, id) {
  if (!userStore || !COLLECTIBLE_MAP.has(id)) return false
  return userStore.grantShopItem(id)
}
