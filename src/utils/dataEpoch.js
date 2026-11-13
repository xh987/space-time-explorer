/**
 * 数据代际：版本不符时整体丢弃旧档，按默认档重建。
 *
 * - 本地：ste_data_epoch 缺失或低于 DATA_EPOCH → 静默清空四层存档与云端同步基线，再写入新标记。
 * - 云端：每层密文内带 _epoch；低于当前代际的云端层整体判废，不参与合并，由新档覆盖（见 cloudSync.js）。
 * - 不清登录态、账号归属；不发提示、不抛错，失败只降级。
 */
import { STORAGE_KEYS } from './dataManager'

export const DATA_EPOCH = 2
const EPOCH_KEY = 'ste_data_epoch'

// 存档及其派生物：旧代际一并清除，避免备份/基线把旧数据带回来
const PURGE_KEYS = [
  STORAGE_KEYS.META,
  STORAGE_KEYS.USER,
  STORAGE_KEYS.STUDY,
  STORAGE_KEYS.GAME,
  STORAGE_KEYS.SETTINGS,
  'ste_daily_quiz',
  'ste_story_closes',
  'ste_last_volume'
]
const PURGE_PREFIXES = [
  'ste_layer_store_',
  'ste_layer_backup_',
  'ste_layer_restore_safety_',
  'ste_sync_layer_meta_v2_',
  'ste_quarantine_'
]

function safeGet(key) {
  try {
    return uni.getStorageSync(key)
  } catch (e) {
    return null
  }
}

function safeRemove(key) {
  try {
    uni.removeStorageSync(key)
  } catch (e) {
    // 单个键清理失败不影响其它键
  }
}

export function readLocalEpoch() {
  const value = Number(safeGet(EPOCH_KEY))
  return Number.isFinite(value) ? value : 0
}

export function isStaleEpoch(epoch) {
  return (Number(epoch) || 0) < DATA_EPOCH
}

/**
 * 启动时调用一次：版本不符则静默重置本地存档，返回是否发生了重置。
 * 必须在任何 store 初始化之前执行。
 */
export function ensureDataEpoch() {
  if (readLocalEpoch() === DATA_EPOCH) return false

  PURGE_KEYS.forEach(safeRemove)

  let keys = []
  try {
    const info = uni.getStorageInfoSync()
    keys = (info && info.keys) || []
  } catch (e) {
    keys = []
  }
  keys.forEach((key) => {
    if (typeof key !== 'string') return
    if (PURGE_PREFIXES.some((prefix) => key.startsWith(prefix))) safeRemove(key)
  })

  try {
    uni.setStorageSync(EPOCH_KEY, DATA_EPOCH)
  } catch (e) {
    // 标记写入失败时下次启动会再清一次，不会导致页面异常
  }
  return true
}
