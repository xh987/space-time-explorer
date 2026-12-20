/**
 * progressGuard.js — 判断某一层存档是否含有真实学习进度
 *
 * 用途：
 *   - 恢复本机备份前，拒绝「空档 / 只有默认字段」的备份覆盖本地；
 *   - 云端合并时，阻止本机空层把云端已有进度覆盖成空档；
 *   - 本机自动快照，避免空档覆盖已有的有效备份。
 *
 * 只读纯函数，不依赖云端、存储或全局状态。
 */

function toNumber(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function hasArrayItems(value) {
  return Array.isArray(value) && value.length > 0
}

function hasObjectKeys(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0
}

/**
 * user 层：以答题累计、经验/金币、等级、收集数组等真实进度为准。
 * userId / nickname / avatar 这类默认字段不算进度。
 */
function hasUserProgress(data) {
  if (!data || typeof data !== 'object') return false
  if (toNumber(data.totalAnswered) > 0) return true
  if (toNumber(data.totalCorrect) > 0) return true
  if (toNumber(data.studyDays) > 0) return true
  if (toNumber(data.exp) > 0) return true
  if (toNumber(data.coins) > 0) return true
  if (toNumber(data.level) > 1) return true
  // 收集类字段（owned / companionCollection 等）任意一项即算有进度
  return Object.keys(data).some((key) => hasArrayItems(data[key]))
}

/**
 * game 层：答题记录、错题、关卡进度、成就、打卡等都算进度。
 */
function hasGameProgress(data) {
  if (!data || typeof data !== 'object') return false
  const arrayFields = [
    'answers',
    'answerHistory',
    'wrongQuestions',
    'achievements',
    'achievementItemRewardPaid',
    'completedChapters',
    'checkInDates'
  ]
  if (arrayFields.some((key) => hasArrayItems(data[key]))) return true
  return (
    hasObjectKeys(data.levelProgress) ||
    hasObjectKeys(data.questionStats) ||
    hasObjectKeys(data.achievementRewardPaid)
  )
}

/**
 * study 层：任意非空的数组/对象字段都算学习记录；dailyQuiz / storyCloses 等旁路字段不算。
 */
function hasStudyProgress(data) {
  if (!data || typeof data !== 'object') return false
  const IGNORED = new Set(['dailyQuiz', 'storyCloses', 'meta', 'lastVolume'])
  return Object.keys(data).some((key) => {
    if (IGNORED.has(key)) return false
    const value = data[key]
    if (hasArrayItems(value)) return true
    if (hasObjectKeys(value)) return true
    return toNumber(value) > 0
  })
}

/**
 * 是否含有真实学习进度。settings 只是偏好设置，不作为「有数据」的依据。
 */
export function hasLayerProgress(layer, data) {
  if (layer === 'user') return hasUserProgress(data)
  if (layer === 'game') return hasGameProgress(data)
  if (layer === 'study') return hasStudyProgress(data)
  return false
}

/**
 * 某层备份是否值得恢复：
 *   - user / game / study 必须有真实进度；
 *   - settings 只要有设置项就允许恢复（偏好本身也有意义）。
 */
export function isRestorableLayerPayload(layer, data) {
  if (!data || typeof data !== 'object') return false
  if (layer === 'settings') return Object.keys(data).length > 0
  return hasLayerProgress(layer, data)
}
