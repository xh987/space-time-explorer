/**
 * 学科可见性开关（2026-11-05）
 * 内部教学口径：生物、化学暂不开放；数据、配置、图片全部保留。
 * 需要恢复时，把对应学科改为 true 即可，无需改动其他代码。
 */
export const SUBJECT_AVAILABILITY = {
  biology: false,
  chemistry: false
}

export const SUBJECT_UNAVAILABLE_TIP = '生物、化学暂未开放，请选择历史、地理或道法'

export function isSubjectVisible(subjectId) {
  if (!subjectId) return true
  return SUBJECT_AVAILABILITY[subjectId] !== false
}

export function getVisibleSubjects(list) {
  return (list || []).filter(item => isSubjectVisible(typeof item === 'string' ? item : item && item.id))
}

export function isBookVisible(bookId) {
  const id = String(bookId || '')
  if (id.startsWith('biology-')) return SUBJECT_AVAILABILITY.biology !== false
  if (id.startsWith('chemistry-')) return SUBJECT_AVAILABILITY.chemistry !== false
  return true
}
