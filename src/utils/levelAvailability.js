/**
 * 当前册别可用关卡登记（运行时）
 * 地图页加载题库后登记真实存在的关卡 id，答题结算据此跳过无题课的占位、
 * 直接解锁最近的下一关，避免 0 题课把解锁链挡死。
 * H5 分包可能各自打包本模块，因此同时挂到全局对象上，保证跨页面读到同一份。
 * 不参与存档，避免老存档被改写。
 */

const GLOBAL_KEY = '__steAvailableLevelIds'
const root = (typeof globalThis !== 'undefined' && globalThis) ||
  (typeof window !== 'undefined' && window) || {}

let levelIds = []

export function setAvailableLevelIds(ids) {
  const list = Array.isArray(ids) ? ids.slice() : []
  levelIds = list
  try { root[GLOBAL_KEY] = list } catch (e) {}
}

export function getAvailableLevelIds() {
  try {
    const shared = root[GLOBAL_KEY]
    if (Array.isArray(shared)) return shared
  } catch (e) {}
  return levelIds
}

export function hasAvailableLevelIds() {
  return getAvailableLevelIds().length > 0
}

export function isLevelAvailable(levelId) {
  return getAvailableLevelIds().includes(levelId)
}
