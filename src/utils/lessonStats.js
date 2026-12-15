/**
 * 课级即时计数：答题时累加，出包时直接读。
 * 独立本地键，不进 cloudSync 四层；按日分桶，保留 60 天。
 */
import { storage } from './cloudbase'
import { parseQuestionLesson } from './masteryHeat'
import { getLocalDateKey } from './dailyQuiz'

export const LESSON_STATS_KEY = 'ste_lesson_stats_v1'
export const LESSON_KEEP_DAYS = 60

const DEDUPE_MS = 2000
let lastHit = { qid: '', ts: 0 }

function readAll() {
  try {
    const raw = storage.getItem(LESSON_STATS_KEY)
    if (!raw) return { v: 1, days: {} }
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!data || typeof data !== 'object' || !data.days) return { v: 1, days: {} }
    return data
  } catch (e) {
    return { v: 1, days: {} }
  }
}

function writeAll(data) {
  try {
    storage.setItem(LESSON_STATS_KEY, data)
  } catch (e) {
    /* 写失败不影响答题主流程 */
  }
}

function prune(days, todayKey) {
  const cutoff = new Date(todayKey + 'T00:00:00')
  cutoff.setDate(cutoff.getDate() - (LESSON_KEEP_DAYS - 1))
  const min = getLocalDateKey(cutoff.getTime())
  Object.keys(days).forEach((key) => {
    if (key < min) delete days[key]
  })
}

// 答一题累加；同一题 2 秒内重复回调视为同一次作答
export function recordLessonAnswer(questionId, isCorrect, timestamp, tags, explicitLesson) {
  if (!questionId) return false
  const ts = Number(timestamp) || Date.now()
  if (lastHit.qid === questionId && ts - lastHit.ts >= 0 && ts - lastHit.ts < DEDUPE_MS) return false
  const lesson = parseQuestionLesson(questionId, tags || [], explicitLesson)
  if (!lesson) return false
  const dayKey = getLocalDateKey(ts)
  if (!dayKey) return false
  lastHit = { qid: questionId, ts }

  const data = readAll()
  const bucket = data.days[dayKey] || {}
  const cell = bucket[lesson] || { c: 0, w: 0, n: 0 }
  if (isCorrect) cell.c += 1
  else cell.w += 1
  cell.n += 1
  bucket[lesson] = cell
  data.days[dayKey] = bucket
  prune(data.days, dayKey)
  writeAll(data)
  return true
}

// 只读导出：学情报告按日/按学科聚合，不触发回填与裁剪
export function getLessonStatsDays() {
  return readAll().days || {}
}

// 升级当天：当日桶为空时用 answerHistory 回填一次
export function getLessonDay(dayKey, history) {
  const data = readAll()
  if (data.days[dayKey]) {
    return Object.keys(data.days[dayKey])
      .sort()
      .map((k) => ({ k, c: data.days[dayKey][k].c || 0, w: data.days[dayKey][k].w || 0, n: data.days[dayKey][k].n || 0 }))
  }
  if (!Array.isArray(history) || !history.length) return []
  const bucket = {}
  for (let i = 0; i < history.length; i += 1) {
    const item = history[i]
    if (!item || !item.questionId) continue
    const ts = Number(item.timestamp) || 0
    if (!ts || getLocalDateKey(ts) !== dayKey) continue
    const lesson = item.lesson || parseQuestionLesson(item.questionId, [])
    if (!lesson) continue
    const cell = bucket[lesson] || { c: 0, w: 0, n: 0 }
    if (item.isCorrect) cell.c += 1
    else cell.w += 1
    cell.n += 1
    bucket[lesson] = cell
  }
  const keys = Object.keys(bucket)
  if (!keys.length) return []
  data.days[dayKey] = bucket
  prune(data.days, dayKey)
  writeAll(data)
  return keys.sort().map((k) => ({ k, c: bucket[k].c, w: bucket[k].w, n: bucket[k].n }))
}
