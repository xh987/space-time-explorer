/**
 * 学科可见性开关（2026-11-05）
 * 生物、化学已正式开放；如需关闭，把对应学科改为 false 即可，无需改动其他代码。
 */
export const SUBJECT_AVAILABILITY = {
  biology: true,
  chemistry: true
}

export const SUBJECT_UNAVAILABLE_TIP = '该学科暂未开放，请选择其他学科'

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
