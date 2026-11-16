/**
 * 每日一题状态（独立存储键，与关卡存档完全隔离）
 * 只记录抽题与连签状态，不写星级、不解锁关卡、不改答题统计。
 */

import { notifyLayerDirty } from './dataManager'
import { getLearnedChapters } from './learnedScope'

export const DAILY_QUIZ_KEY = 'ste_daily_quiz'
export const DAILY_QUIZ_TOTAL = 10
// 答完最后一题但还没进结算页的待发奖励；冷启动时补发，避免杀进程漏基础奖励
const PENDING_SETTLEMENT_KEY = 'ste_daily_pending_settlement_v1'
// 目标配比：已学范围池足够时按此抽取；某学科覆盖不到时由其他已学学科补足
export const DAILY_QUIZ_MIX = [
  { subject: 'history', count: 3 },
  { subject: 'geography', count: 2 },
  { subject: 'morality', count: 2 },
  { subject: 'biology', count: 2 },
  { subject: 'chemistry', count: 1 }
]

const SUBJECT_ORDER = ['history', 'geography', 'morality', 'biology', 'chemistry']
const FALLBACK_SUBJECT = 'history'

// 日期键唯一来源见 utils/localDate.js；这里转出以兼容既有 import。
export { getLocalDateKey } from './localDate'
import { getLocalDateKey } from './localDate'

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

// 同一天已有题号即视为同一套题：池子供不满 10 题时也保留题号与进度，
// 不再因为「不足 10 题」把 answeredCount/correctCount 归 0。
function isSameSet(state, today) {
  return !!(
    state &&
    state.date === today &&
    Array.isArray(state.questionIds) &&
    state.questionIds.length > 0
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

function orderSubjects(subjects) {
  return subjects.slice().sort((a, b) => {
    const ia = SUBJECT_ORDER.indexOf(a)
    const ib = SUBJECT_ORDER.indexOf(b)
    return (ia < 0 ? SUBJECT_ORDER.length : ia) - (ib < 0 ? SUBJECT_ORDER.length : ib)
  })
}

function targetQuotaFor(subject) {
  const item = DAILY_QUIZ_MIX.find(mixItem => mixItem.subject === subject)
  return item ? item.count : 1
}

/**
 * 已学范围池分配：先按 3/2/2/2/1 配比给配额，池量不足则截断；
 * 缺额按学科顺序轮转补给「仍有题量」的学科。
 * 只会从传入池里抽题，未学学科不会出现。
 * @param {Object} pools { [subject]: question[] }
 * @returns {{ subject: string, quota: number }[]}
 */
function allocateQuota(pools) {
  const subjects = orderSubjects(Object.keys(pools || {})
    .filter(subject => Array.isArray(pools[subject]) && pools[subject].length > 0))
  if (subjects.length === 0) return []

  const capacity = {}
  subjects.forEach(subject => { capacity[subject] = pools[subject].length })

  const quota = {}
  let assigned = 0
  subjects.forEach(subject => {
    quota[subject] = Math.min(targetQuotaFor(subject), capacity[subject])
    assigned += quota[subject]
  })

  let remaining = DAILY_QUIZ_TOTAL - assigned
  while (remaining > 0) {
    let moved = false
    for (let i = 0; i < subjects.length && remaining > 0; i++) {
      const subject = subjects[i]
      if (quota[subject] < capacity[subject]) {
        quota[subject] += 1
        remaining -= 1
        moved = true
      }
    }
    if (!moved) break
  }

  return subjects.map(subject => ({ subject, quota: quota[subject] }))
}

/**
 * 展示用配额：只按「已学范围里有哪些学科」估算，不考虑池题量上限。
 * 单学科时直接补满 10 题；多学科时按配比 + 轮转补足。
 */
function planQuotaForSubjects(subjectList) {
  const subjects = uniqueSubjects(subjectList)
  if (subjects.length === 0) return []
  const quota = {}
  let assigned = 0
  subjects.forEach(subject => {
    quota[subject] = targetQuotaFor(subject)
    assigned += quota[subject]
  })
  let remaining = DAILY_QUIZ_TOTAL - assigned
  let index = 0
  while (remaining > 0) {
    quota[subjects[index % subjects.length]] += 1
    remaining -= 1
    index += 1
  }
  return subjects.map(subject => ({ subject, quota: quota[subject] }))
}

function uniqueSubjects(subjects) {
  const seen = new Set()
  const list = []
  ;(subjects || []).forEach(subject => {
    if (!subject || seen.has(subject)) return
    if (SUBJECT_ORDER.indexOf(subject) < 0) return
    seen.add(subject)
    list.push(subject)
  })
  return orderSubjects(list)
}

const QUESTION_SUBJECT_PREFIX = [
  { prefix: 'ls-', subject: 'history' },
  // 世界史题号 wh-（1,271 题；另有 ls-9a/9b 361 题走 ls- 前缀）：此前未登记，学科构成会整段漏计并回退计划口径
  { prefix: 'wh-', subject: 'history' },
  { prefix: 'geo-', subject: 'geography' },
  { prefix: 'md-', subject: 'morality' },
  { prefix: 'bio-', subject: 'biology' },
  { prefix: 'chem-', subject: 'chemistry' },
  { prefix: 'ch-', subject: 'chemistry' }
]

export function getQuestionSubjectById(questionId) {
  const id = String(questionId || '')
  const matched = QUESTION_SUBJECT_PREFIX.find(item => id.startsWith(item.prefix))
  return matched ? matched.subject : ''
}

/**
 * 统计今日已落盘题号的实际学科构成。
 */
export function getDailySubjectCounts(questionIds) {
  const counts = {}
  ;(questionIds || []).forEach(id => {
    const subject = getQuestionSubjectById(id)
    if (!subject) return
    counts[subject] = (counts[subject] || 0) + 1
  })
  return orderSubjects(Object.keys(counts)).map(subject => ({ subject, count: counts[subject] }))
}

/**
 * 每日一题标签用构成：优先用今日已生成题号的实际学科；
 * 今日尚未生成或仍含未学学科（老存档）时，按已学范围返回计划构成。
 * 未学学科永远不出现。
 */
export function getDailyComposition(store, today) {
  const state = getDailyQuizState(today)
  const learnedSubjects = uniqueSubjects(getLearnedChapters(store).map(item => item.subject))
  const learnedSet = new Set(learnedSubjects)
  const fallbackSubjects = learnedSubjects.length > 0 ? learnedSubjects : [FALLBACK_SUBJECT]

  const actual = getDailySubjectCounts(state.questionIds)
  const onlyLearned = actual.every(item => learnedSet.has(item.subject))
  if (onlyLearned && actual.length > 0) {
    return { actual: true, subjects: actual }
  }

  return {
    actual: false,
    subjects: planQuotaForSubjects(fallbackSubjects).map(item => ({ subject: item.subject, count: item.quota }))
  }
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
 * 弱网/某学科取题失败导致本次池子变小时也不重抽：当天题号一旦落定就保持稳定，
 * 否则题号整组变化会让已答进度错位、进度被静默清零。
 */
export function ensureDailyQuestionIds(today, identity, pools, scopeKey) {
  const state = normalize(readState(), today)
  const nextScopeKey = typeof scopeKey === 'string' ? scopeKey : ''
  const allowedIds = new Set()
  Object.keys(pools || {}).forEach(subject => {
    (Array.isArray(pools[subject]) ? pools[subject] : []).forEach(q => {
      if (q && q.id) allowedIds.add(q.id)
    })
  })
  const hasOutOfScope = state.questionIds.some(id => !allowedIds.has(id))

  if (state.questionIds.length > 0 && !hasOutOfScope) {
    if (nextScopeKey && nextScopeKey !== state.scopeKey) {
      // 老存档 / 当天中途换范围：保留已有题号，仅补范围指纹
      state.scopeKey = nextScopeKey
      writeState(state)
    }
    return state.questionIds
  }
  // 老存档含未学范围题号 / 今天还没生成：重抽
  const resetProgress = state.questionIds.length > 0
  state.scopeKey = nextScopeKey
  state.questionIds = pickDailyQuestionIds(today, identity, pools, state.scopeKey)
  if (resetProgress) {
    // 题号整组换掉后旧进度不再对应，按新题集从 0 起算
    state.answeredCount = 0
    state.correctCount = 0
    state.completed = false
  }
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
 * 跨 0 点完成时按「本局题集所属日期」记连签：23:55 进入、00:05 答完仍算昨天那套，
 * 否则 lastCompletedDate 会被写成新日期，连签回落成 1、7 天档奖励也拿不到。
 * 连签天数只有一套：调用方传了 unifiedStreakDays（存的是 store.streakDays）就以它为准，
 * 这里不再独立推进，避免首页/成就与档位金币各算一套、长期相差 N 天。
 */
export function completeDailyQuiz(today, identity, answeredCount, correctCount, unifiedStreakDays) {
  const raw = readState()
  const state = normalize(raw, today)
  const unified = Number(unifiedStreakDays) || 0
  // 已计过：只把统一天数补写回来（旧存档可能停在旧口径），不再推进
  if (state.completed) {
    if (unified > 0 && state.streakDays !== unified) {
      state.streakDays = unified
      state.longestStreak = Math.max(state.longestStreak, unified)
      writeState(state)
    }
    return state
  }

  const rawSetDate = raw && typeof raw.date === 'string' ? raw.date : ''
  // 只接受「比上次完成更晚、且不是今天」的题集日期；其余一律按今天记，防止日期回退
  const completionDate = rawSetDate && rawSetDate !== today &&
    (!state.lastCompletedDate || rawSetDate > state.lastCompletedDate)
    ? rawSetDate
    : today

  if (state.lastCompletedDate !== completionDate) {
    // 连续性必须拿「上一次完成日」判断：先写 lastCompletedDate 会让比较恒不相等、把天数清成 1
    const prevCompletedDate = state.lastCompletedDate
    state.completedDays += 1
    state.lastCompletedDate = completionDate
    if (unified > 0) {
      // 统一口径：天数由 store.checkInToday 推进，这里只跟随
      state.streakDays = unified
      state.longestStreak = Math.max(state.longestStreak, unified)
    } else {
      state.streakDays = addOneDay(prevCompletedDate) === completionDate
        ? state.streakDays + 1
        : 1
      state.longestStreak = Math.max(state.longestStreak, state.streakDays)
    }
  }

  state.completed = true
  state.answeredCount = Math.max(0, Math.min(DAILY_QUIZ_TOTAL, Number(answeredCount) || 0))
  state.correctCount = Math.max(0, Math.min(DAILY_QUIZ_TOTAL, Number(correctCount) || 0))
  return writeState(state)
}

// 待结算记录最多保留 7 天、7 条：按日分行后不再互相覆盖，冷启动会逐条补发
const PENDING_SETTLEMENT_TTL_MS = 7 * 24 * 60 * 60 * 1000
const PENDING_SETTLEMENT_MAX = 7

function normalizePendingEntry(raw) {
  if (!raw || typeof raw !== 'object') return null
  const date = typeof raw.date === 'string' ? raw.date : ''
  const total = Math.max(0, Math.floor(Number(raw.total) || 0))
  const correct = Math.max(0, Math.min(total, Math.floor(Number(raw.correct) || 0)))
  if (!date || total <= 0) return null
  return {
    date,
    total,
    correct,
    userId: typeof raw.userId === 'string' ? raw.userId : '',
    at: Number(raw.at) || 0
  }
}

// 读取全部待结算记录：存储是 { [date]: entry }；旧档单条结构按单条 map 兼容
function readPendingMap(now = Date.now()) {
  try {
    const raw = uni.getStorageSync(PENDING_SETTLEMENT_KEY)
    if (!raw) return {}
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object') return {}
    const source = parsed.date ? { [parsed.date]: parsed } : parsed
    const next = {}
    Object.keys(source).forEach((date) => {
      const entry = normalizePendingEntry(source[date])
      if (!entry) return
      if (entry.at && now - entry.at > PENDING_SETTLEMENT_TTL_MS) return
      next[entry.date] = entry
    })
    return next
  } catch (e) {
    return {}
  }
}

function writePendingMap(map) {
  try {
    const dates = Object.keys(map)
    if (!dates.length) {
      uni.removeStorageSync(PENDING_SETTLEMENT_KEY)
      return true
    }
    uni.setStorageSync(PENDING_SETTLEMENT_KEY, JSON.stringify(map))
    return true
  } catch (e) {
    return false
  }
}

/**
 * 记录「已答完、待结算」的每日一题奖励。
 * 只存题集日/题量/答对数，冷启动时由 store 按同一公式补发。
 * 按日期分槽：前一天未 flush 的记录不会被新一天覆盖。
 */
export function savePendingDailySettlement(settlement) {
  const entry = normalizePendingEntry({
    ...(settlement && typeof settlement === 'object' ? settlement : {}),
    at: Date.now()
  })
  if (!entry) return null
  const map = readPendingMap()
  map[entry.date] = entry
  // 超出上限只留最近的几条，避免长期未启动时无限堆积
  const dates = Object.keys(map).sort((a, b) => (map[b].at || 0) - (map[a].at || 0))
  dates.slice(PENDING_SETTLEMENT_MAX).forEach((date) => { delete map[date] })
  return writePendingMap(map) ? entry : null
}

/** 取最早的一条待结算记录（冷启动逐条补发，避免新记录把旧记录顶掉） */
export function readPendingDailySettlement() {
  const map = readPendingMap()
  const dates = Object.keys(map).sort((a, b) => (map[a].at || 0) - (map[b].at || 0))
  return dates.length ? map[dates[0]] : null
}

/** 只清指定题集日的待结算记录，避免误清新一天的 */
export function clearPendingDailySettlement(date) {
  const map = readPendingMap()
  const dates = Object.keys(map)
  if (!dates.length) return false
  if (date) {
    if (!map[date]) return false
    delete map[date]
  }
  return writePendingMap(map)
}
