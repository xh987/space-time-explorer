/**
 * localDate.js — 全项目唯一的「本地自然日/自然周」口径。
 *
 * 规则：所有按日重置的口径（喂养、出游、每日一题、连签、伙伴经验日帽、
 * 重复金币日帽、收藏计数、冲刺纪录金币、每日计划、限时小卷）都必须
 * 用这里的函数生成日期键，并且「写入」与「比较」必须来自同一函数。
 *
 * 不用 toISOString()：那是 UTC 日期，东八区 00:00–07:59 会停留在前一天，
 * 表现为「过了 0 点次数不重置」。也不用 toDateString()：那是对语言环境
 * 敏感的展示串，不能当键。
 *
 * 纯函数，无 uni / DOM 依赖，便于在 Node 里直接自测。
 */

/**
 * 本地时区日期键：YYYY-MM-DD。
 * @param {Date|number|string} [date] 缺省为当前时间
 */
export function getLocalDateKey(date) {
  const d = date === undefined || date === null ? new Date() : new Date(date)
  if (isNaN(d.getTime())) return ''
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 把任意历史格式归一成日键：
 * - 'YYYY-MM-DD' 原样返回
 * - 时间戳 / Date / 可解析字符串（含老档的 toDateString() 串）按本地日转换
 */
export function toLocalDateKey(value) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  return getLocalDateKey(value)
}

/** 按本地日加减天数，返回日键 */
export function shiftLocalDateKey(dateKey, days) {
  const key = toLocalDateKey(dateKey)
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!matched) return ''
  const d = new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]))
  if (isNaN(d.getTime())) return ''
  d.setDate(d.getDate() + Number(days || 0))
  return getLocalDateKey(d)
}

/** 本地自然周（周一为界）的键：该周周一的 YYYY-MM-DD；缺省取当前时间 */
export function getLocalWeekKey(date) {
  const key = toLocalDateKey(date === undefined || date === null ? new Date() : date)
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!matched) return ''
  const d = new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]))
  if (isNaN(d.getTime())) return ''
  const weekday = d.getDay() || 7
  d.setDate(d.getDate() - (weekday - 1))
  return getLocalDateKey(d)
}

/** 距离下一个本地 0 点还有多少毫秒（用于跨天定时器） */
export function msUntilNextLocalMidnight(now) {
  const current = now === undefined || now === null ? new Date() : new Date(now)
  if (isNaN(current.getTime())) return 60000
  const next = new Date(current.getFullYear(), current.getMonth(), current.getDate() + 1)
  return Math.max(1000, next.getTime() - current.getTime())
}
