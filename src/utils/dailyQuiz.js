/**
 * 每日一题状态（独立存储键，与关卡存档完全隔离）
 * 只记录抽题与连签状态，不写星级、不解锁关卡、不改答题统计。
 */

import { notifyLayerDirty } from './dataManager'

export const DAILY_QUIZ_KEY = 'ste_daily_quiz'
export const DAILY_QUIZ_TOTAL = 10
export const DAILY_QUIZ_MIX = [
  { subject: 'history', count: 5 },
  { subject: 'geography', count: 3 },
  { subject: 'morality', count: 2 }
]

/**
 * 本地时区日期键：YYYY-MM-DD。
 * 统一用本地年月日，不用 toISOString（UTC）：东八区 00:00–07:59 会被 UTC 算到前一天，
 * 导致同一天早晚各完成一次每日一题被记成两天。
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

function safeParse(raw) {
  if (!raw) return null
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch (e) {
    return null
  }
}

function readState() {
  try {
    return safeParse(uni.getStorageSync(DAILY_QUIZ_KEY))
  } catch (e) {
    return null
  }
}

function writeState(state) {
  try {
    uni.setStorageSync(DAILY_QUIZ_KEY, JSON.stringify(state))
  } catch (e) {}
  // 每日一题状态并入 study 层同步
  notifyLayerDirty('study')
  return state
}

function isSameSet(state, today) {
  return !!(
    state &&
    state.date === today &&
    Array.isArray(state.questionIds) &&
    state.questionIds.length === DAILY_QUIZ_TOTAL
  )
}

function normalize(state, today) {
  const s = state && typeof state === 'object' ? state : {}
  const sameSet = isSameSet(s, today)
  return {
    date: today,
    questionIds: sameSet ? s.questionIds.slice() : [],
    answeredCount: sameSet ? Math.min(DAILY_QUIZ_TOTAL, Number(s.answeredCount) || 0) : 0,
    correctCount: sameSet ? Math.min(DAILY_QUIZ_TOTAL, Number(s.correctCount) || 0) : 0,
    completed: sameSet ? !!s.completed : false,
    lastCompletedDate: s.lastCompletedDate || null,
    streakDays: Number(s.streakDays) || 0,
    longestStreak: Number(s.longestStreak) || 0,
    completedDays: Number(s.completedDays) || 0
  }
}

function addOneDay(dateStr) {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''))
  if (!matched) return ''
  const d = new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]))
  if (isNaN(d.getTime())) return ''
  d.setDate(d.getDate() + 1)
  return getLocalDateKey(d)
}

function hashSeed(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seededShuffle(array, seedStr) {
  const arr = Array.isArray(array) ? [...array] : []
  const rng = mulberry32(hashSeed(seedStr))
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * 当天题库固定：同一日期 + 同一存档标识，抽到的题号与顺序不变。
 */
export function pickDailyQuestionIds(today, identity, pools) {
  const seed = `${today}|${identity || 'local'}`
  const ids = []
  DAILY_QUIZ_MIX.forEach(item => {
    const source = Array.isArray(pools && pools[item.subject]) ? pools[item.subject] : []
    const picked = seededShuffle(source, `${seed}|${item.subject}`).slice(0, item.count)
    picked.forEach(q => { if (q && q.id) ids.push(q.id) })
  })
  return ids
}

export function getDailyQuizState(today) {
  return normalize(readState(), today)
}

/**
 * 读取或生成今日题号；已生成时直接复用，刷新页面不会换题。
 */
export function ensureDailyQuestionIds(today, identity, pools) {
  const state = normalize(readState(), today)
  if (state.questionIds.length === DAILY_QUIZ_TOTAL) return state.questionIds
  state.questionIds = pickDailyQuestionIds(today, identity, pools)
  writeState(state)
  return state.questionIds
}

export function saveDailyProgress(today, identity, answeredCount, correctCount) {
  const state = normalize(readState(), today)
  if (!isSameSet(state, today) || state.completed) return state
  state.answeredCount = Math.max(0, Math.min(DAILY_QUIZ_TOTAL, Number(answeredCount) || 0))
  state.correctCount = Math.max(0, Math.min(DAILY_QUIZ_TOTAL, Number(correctCount) || 0))
  return writeState(state)
}

/**
 * 完成今日一题：当天只计一次；昨天完成则连续 +1，断档归零为 1。
 */
export function completeDailyQuiz(today, identity, answeredCount, correctCount) {
  const state = normalize(readState(), today)
  if (state.completed) return state

  if (state.lastCompletedDate !== today) {
    state.streakDays = addOneDay(state.lastCompletedDate) === today
      ? state.streakDays + 1
      : 1
    state.longestStreak = Math.max(state.longestStreak, state.streakDays)
    state.completedDays += 1
    state.lastCompletedDate = today
  }

  state.completed = true
  state.answeredCount = Math.max(0, Math.min(DAILY_QUIZ_TOTAL, Number(answeredCount) || 0))
  state.correctCount = Math.max(0, Math.min(DAILY_QUIZ_TOTAL, Number(correctCount) || 0))
  return writeState(state)
}
