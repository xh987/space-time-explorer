/**
 * 按册称号：只读累计星数，不改判分。
 * 档位按该册满星数（关数 × 3）的比例划分，不对某一册写死具体星数。
 */
import { getVolumeConfig } from './questionConfig'
import { notifyLayerDirty } from './dataManager'

export const TITLE_TIERS = [
  { name: '宗师', minRatio: 0.9 },
  { name: '通史', minRatio: 0.75 },
  { name: '精进', minRatio: 0.5 },
  { name: '熟练', minRatio: 0.25 },
  { name: '入门', minRatio: 0 }
]

export const LAST_VOLUME_KEY = 'ste_last_volume'

const SUBJECT_LABELS = {
  history: '历史',
  morality: '道法',
  geography: '地理',
  biology: '生物',
  chemistry: '化学'
}

export function getSubjectLabel(subjectId) {
  return SUBJECT_LABELS[subjectId] || subjectId || ''
}

export function getVolumeLabel(subjectId, volume) {
  const config = getVolumeConfig(subjectId) || {}
  const item = config[volume]
  return getSubjectLabel(subjectId) + '·' + (item ? item.shortName : volume)
}

export function getVolumeTitle(stars, maxStars) {
  const max = Number(maxStars) || 0
  const ratio = max > 0 ? (Number(stars) || 0) / max : 0
  const tier = TITLE_TIERS.find(t => ratio >= t.minRatio) || TITLE_TIERS[TITLE_TIERS.length - 1]
  return tier.name
}

/**
 * 记录最近打开的册，个人页据此显示该册称号；不写入游戏存档。
 */
export function saveLastVolumeTitle(data) {
  try {
    uni.setStorageSync(LAST_VOLUME_KEY, JSON.stringify(data || {}))
  } catch (e) {}
  // 顶层星星快照并入 user 层同步
  notifyLayerDirty('user')
}

export function getLastVolumeTitle() {
  try {
    const raw = uni.getStorageSync(LAST_VOLUME_KEY)
    if (!raw) return null
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch (e) {
    return null
  }
}
