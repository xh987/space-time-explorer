/**
 * 每日冲刺赛的当前册：默认跟随最近打开的册（ste_last_volume），回退历史七上。
 * 册别统一使用配置 key（upper / lower / grade8a …），加载题库时再换算成资源 key。
 */
import { getVolumeConfig } from './questionConfig'
import { isSubjectVisible } from './subjectVisibility'

export const SPRINT_PICK_KEY = 'ste_sprint_pick'
export const SPRINT_VOLUME_KEY = 'ste_sprint_volume'
export const LAST_VOLUME_KEY = 'ste_last_volume'
export const DEFAULT_SPRINT_VOLUME = { subject: 'history', volume: 'upper' }

function readJson(key) {
  try {
    const raw = uni.getStorageSync(key)
    if (!raw) return null
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch (e) {
    return null
  }
}

export function normalizeSprintVolume(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const subject = typeof src.subject === 'string' && isSubjectVisible(src.subject)
    ? src.subject
    : DEFAULT_SPRINT_VOLUME.subject
  const config = getVolumeConfig(subject) || {}
  const volumes = Object.keys(config)
  const fallbackVolume = volumes.length > 0 ? volumes[0] : DEFAULT_SPRINT_VOLUME.volume
  const volume = typeof src.volume === 'string' && config[src.volume]
    ? src.volume
    : fallbackVolume
  return { subject, volume }
}

export function sprintVolumeKey(value) {
  return `${value.subject}:${value.volume}`
}

/** 当前冲刺册：优先用冲刺页上次选中的册；没有则跟随最近打开的册，再回退历史七上 */
export function readSprintVolume() {
  const saved = readJson(SPRINT_VOLUME_KEY)
  if (saved && saved.subject && saved.volume) return normalizeSprintVolume(saved)
  return normalizeSprintVolume(readJson(LAST_VOLUME_KEY))
}

/** 记录冲刺册选择：首页卡片与冲刺页共用同一个「本册」，避免切换后两处不一致 */
export function saveSprintVolume(value) {
  try {
    uni.setStorageSync(SPRINT_VOLUME_KEY, JSON.stringify(normalizeSprintVolume(value)))
  } catch (e) {}
}

/** 选册页在冲刺模式下写入的临时选择；读完即清，避免影响下次进入 */
export function takeSprintPick() {
  const pick = readJson(SPRINT_PICK_KEY)
  try {
    uni.removeStorageSync(SPRINT_PICK_KEY)
  } catch (e) {}
  return pick ? normalizeSprintVolume(pick) : null
}

/** 最近打开的册标签（首页/冲刺启动面板显示用） */
export function sprintVolumeLabel(value) {
  const subjectLabel = { history: '历史', geography: '地理', morality: '道法', biology: '生物', chemistry: '化学' }
  const config = getVolumeConfig(value.subject) || {}
  const item = config[value.volume]
  return `${subjectLabel[value.subject] || value.subject}·${item ? item.shortName : value.volume}`
}
