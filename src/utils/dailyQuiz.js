/**
 * 每日一题状态（独立存储键，与关卡存档完全隔离）
 * 只记录抽题与连签状态，不写星级、不解锁关卡、不改答题统计。
 */

import { notifyLayerDirty } from './dataManager'

export const DAILY_QUIZ_KEY = 'ste_daily_quiz'
export const DAILY_QUIZ_TOTAL = 10
// 仅用于首页文案展示；实际抽题按已学范围池加权，不再使用固定配比
export const DAILY_QUIZ_MIX = [
  { subject: 'history', count: 3 },
  { subject: 'geography', count: 2 },
  { subject: 'morality', count: 2 },
  { subject: 'biology', count: 2 },
  { subject: 'chemistry', count: 1 }
]

const SUBJECT_ORDER = ['history', 'geography', 'morality', 'biology', 'chemistry']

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
    completedDays: Number(s.completedDays) || 0,
    scopeKey: sameSet && typeof s.scopeKey === 'string' ? s.scopeKey : ''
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
 * 已学范围池分配：先每科保底 1 题，剩余按各科池题量最大余数分配。
 * 池题量不足以覆盖配额时按池上限截断，配额转给还有余量的学科。
 * @param {Object} pools { [subject]: question[] }
 * @returns {{ subject: string, quota: number }[]}
 */
function allocateQuota(pools) {
  const subjects = Object.keys(pools || {})
    .filter(subject => Array.isArray(pools[subject]) && pools[subject].length > 0)
    .sort((a, b) => {
      const ia = SUBJECT_ORDER.indexOf(a)
      const ib = SUBJECT_ORDER.indexOf(b)
      return (ia < 0 ? SUBJECT_ORDER.length : ia) - (ib < 0 ? SUBJECT_ORDER.length : ib)
    })
  if (subjects.length === 0) return []

  const counts = {}
  let total = 0
  subjects.forEach(subject => {
    counts[subject] = pools[subject].length
    total += counts[subject]
  })

  const quota = {}
  subjects.forEach(subject => { quota[subject] = 1 })
  let remaining = DAILY_QUIZ_TOTAL - subjects.length

  if (remaining > 0) {
    const shares = subjects.map(subject => ({
      subject,
      share: remaining * counts[subject] / total
    }))
    let used = 0
    shares.forEach(item => {
      const base = Math.floor(item.share)
      quota[item.subject] += base
      used += base
    })
    let left = remaining - used
    shares
      .slice()
      .sort((a, b) => (b.share - Math.floor(b.share)) - (a.share - Math.floor(a.share)))
      .forEach(item => {
        if (left <= 0) return
        quota[item.subject] += 1
        left -= 1
      })
    remaining = 0
  }

  // 截断超出池容量的配额，并把溢出转给仍有余量的学科
  let excess = 0
  subjects.forEach(subject => {
    if (quota[subject] > counts[subject]) {
      excess += quota[subject] - counts[subject]
      quota[subject] = counts[subject]
    }
  })
  while (excess > 0) {
    let moved = false
    for (let i = 0; i < subjects.length && excess > 0; i++) {
      const subject = subjects[i]
      if (quota[subject] < counts[subject]) {
        quota[subject] += 1
        excess -= 1
        moved = true
      }
    }
    if (!moved) break
  }

  return subjects.map(subject => ({ subject, quota: quota[subject] }))
}

/**
 * 按已学范围池抽题：同一天 + 同一身份 + 同一范围指纹，结果固定。
 * 池应由 learnedScope.buildScopedPools 过滤，不再读固定配比。
 */
export function pickDailyQuestionIds(today, identity, pools, scopeKey) {
  const seed = `${today}|${identity || 'local'}|${scopeKey || ''}`
  const ids = []
  const seen = new Set()
  allocateQuota(pools).forEach(item => {
    const source = Array.isArray(pools[item.subject]) ? pools[item.subject] : []
    seededShuffle(source, `${seed}|${item.subject}`)
      .slice(0, item.quota)
      .forEach(q => {
        if (q && q.id && !seen.has(q.id)) {
          seen.add(q.id)
          ids.push(q.id)
        }
      })
  })
  return ids
}

export function getDailyQuizState(today) {
  return normalize(readState(), today)
}

/**
 * 读取或生成今日题号；已生成时直接复用，刷新页面不会换题。
 * 中途学新册只更新 scopeKey，不重抽已落盘的题号。
 */
export function ensureDailyQuestionIds(today, identity, pools, scopeKey) {
  const state = normalize(readState(), today)
  const nextScopeKey = typeof scopeKey === 'string' ? scopeKey : ''
  if (state.questionIds.length === DAILY_QUIZ_TOTAL) {
    if (nextScopeKey && nextScopeKey !== state.scopeKey) {
      // 老存档 / 当天中途换范围：保留已有题号，仅补范围指纹
      state.scopeKey = nextScopeKey
      writeState(state)
    }
    return state.questionIds
  }
  state.scopeKey = nextScopeKey
  state.questionIds = pickDailyQuestionIds(today, identity, pools, state.scopeKey)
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
