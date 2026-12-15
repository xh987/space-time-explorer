/**
 * 链排序本地进度。
 *
 * 只写本地键 ste_chain_v1：不进存档、不进云同步、不发奖、不写错题。
 * 结构与 ste_metrics_v1 同口径：按日聚合、只保留最近 60 天。
 * 老档没有该键时读为空，写入时新建，不做迁移。
 * 已知限制：多账号同设备不隔离，与 ste_metrics_v1 现状一致。
 */
import { storage } from './cloudbase'
import { getLocalDateKey } from './dailyQuiz'
import { shiftLocalDateKey } from './localDate'
import { medianSeconds } from './chainGame'

export const CHAIN_KEY = 'ste_chain_v1'
export const CHAIN_MAX_DAYS = 60
// 单日只留最近 30 个已完成局的秒数：30 个样本足以稳定中位，
// 精确秒数不设桶边界，能直接判断中位是否落在 60–150 秒。
export const CHAIN_MAX_ROUND_SECS = 30
// 每课只留最近 7 个有进入的日期桶，用于回答「最近 7 天重复进入几次」。
export const CHAIN_RECENT_DAYS = 7

function emptyState() {
  return { v: 1, lessons: {}, days: {} }
}

function num(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** 已完成局秒数：只收非负整数，按天最多保留最近 30 个 */
function secList(value) {
  const list = Array.isArray(value) ? value : []
  return list
    .map((item) => Math.max(0, Math.round(num(item))))
    .slice(-CHAIN_MAX_ROUND_SECS)
}

/** 按课按日进入次数：只收合法日期键，最多保留最近 7 个日期桶 */
function recentMap(value) {
  const source = value && typeof value === 'object' ? value : {}
  const keys = Object.keys(source).filter((key) => DATE_RE.test(key)).sort()
  const out = {}
  keys.slice(-CHAIN_RECENT_DAYS).forEach((key) => {
    const count = Math.round(num(source[key]))
    if (count > 0) out[key] = count
  })
  return out
}

/** 读侧归一：任何缺字段、类型不对都按空处理，不抛错、不补占位文案 */
export function normalizeChainState(raw) {
  const state = raw && typeof raw === 'object' ? raw : {}
  const out = emptyState()
  const lessons = state.lessons && typeof state.lessons === 'object' ? state.lessons : {}
  Object.keys(lessons).forEach((id) => {
    const row = lessons[id]
    if (!row || typeof row !== 'object') return
    out.lessons[id] = {
      best: num(row.best),
      tries: num(row.tries),
      firstAt: num(row.firstAt),
      lastAt: num(row.lastAt),
      abandonAt: num(row.abandonAt),
      clarified: !!row.clarified,
      recent: recentMap(row.recent)
    }
  })
  const days = state.days && typeof state.days === 'object' ? state.days : {}
  Object.keys(days).forEach((key) => {
    const row = days[key]
    if (!row || typeof row !== 'object' || !DATE_RE.test(key)) return
    out.days[key] = {
      starts: num(row.starts),
      finishes: num(row.finishes),
      abandons: num(row.abandons),
      sortFirstTry: num(row.sortFirstTry),
      breakOk: num(row.breakOk),
      activeSec: num(row.activeSec),
      abandonSec: num(row.abandonSec),
      sortSec: num(row.sortSec),
      breakSec: num(row.breakSec),
      retries: num(row.retries),
      secs: secList(row.secs)
    }
  })
  return out
}

/** 未来日键先丢弃，再只留最近 60 天；与 metrics 的截断方向一致 */
export function trimChainDays(days, todayKey) {
  const key = todayKey || getLocalDateKey()
  const table = days && typeof days === 'object' ? days : {}
  Object.keys(table).forEach((day) => {
    if (day > key) delete table[day]
  })
  const keys = Object.keys(table).sort()
  for (let i = 0; i < keys.length - CHAIN_MAX_DAYS; i++) delete table[keys[i]]
  return table
}

/** 每课的未来日期先丢弃，再只留最近 7 个日期桶 */
export function trimChainLessons(lessons, todayKey) {
  const key = todayKey || getLocalDateKey()
  const table = lessons && typeof lessons === 'object' ? lessons : {}
  Object.keys(table).forEach((id) => {
    const row = table[id]
    if (!row || typeof row !== 'object') return
    const recent = row.recent && typeof row.recent === 'object' ? row.recent : {}
    Object.keys(recent).forEach((day) => {
      if (day > key) delete recent[day]
    })
    const keys = Object.keys(recent).sort()
    for (let i = 0; i < keys.length - CHAIN_RECENT_DAYS; i++) delete recent[keys[i]]
    row.recent = recent
  })
  return table
}

export function readChainState() {
  try {
    const raw = storage.getItem(CHAIN_KEY)
    if (!raw) return emptyState()
    return normalizeChainState(typeof raw === 'string' ? JSON.parse(raw) : raw)
  } catch (e) {
    return emptyState()
  }
}

function writeChainState(state) {
  try {
    const out = normalizeChainState(state)
    trimChainDays(out.days)
    trimChainLessons(out.lessons)
    storage.setItem(CHAIN_KEY, JSON.stringify(out))
    return out
  } catch (e) {
    return state
  }
}

function lessonOf(state, cardId) {
  if (!state.lessons[cardId]) {
    state.lessons[cardId] = { best: 0, tries: 0, firstAt: 0, lastAt: 0, abandonAt: 0, clarified: false, recent: {} }
  }
  return state.lessons[cardId]
}

function dayOf(state, key) {
  if (!state.days[key]) {
    state.days[key] = {
      starts: 0,
      finishes: 0,
      abandons: 0,
      sortFirstTry: 0,
      breakOk: 0,
      activeSec: 0,
      abandonSec: 0,
      sortSec: 0,
      breakSec: 0,
      retries: 0,
      secs: []
    }
  }
  return state.days[key]
}

/** 一局开始：课次 tries +1，日 starts +1，同课按日进入桶 +1 */
export function recordChainStart(cardId, now) {
  const ts = Number(now) || Date.now()
  const state = readChainState()
  const lesson = lessonOf(state, cardId)
  lesson.tries += 1
  if (!lesson.firstAt) lesson.firstAt = ts
  lesson.lastAt = ts
  const key = getLocalDateKey(ts)
  if (!lesson.recent) lesson.recent = {}
  lesson.recent[key] = (lesson.recent[key] || 0) + 1
  trimChainLessons(state.lessons, key)
  const day = dayOf(state, key)
  day.starts += 1
  return writeChainState(state)
}

/**
 * 一局结束（结算弹层出现）：写日统计、单局秒数与课次最佳分。
 * 只有结算的局才进 secs；中途退出停在 starts，不拉低中位。
 * clarified 一旦为 true 不再回落；重复玩只更新 best，不重复计「已理顺」。
 */
export function recordChainFinish({
  cardId,
  score,
  seconds,
  sortFirstTry,
  breakFirstTry,
  sortSec,
  breakSec,
  retries
}, now) {
  const ts = Number(now) || Date.now()
  const state = readChainState()
  const lesson = lessonOf(state, cardId)
  lesson.best = Math.max(lesson.best, num(score))
  lesson.lastAt = ts
  if (num(score) >= 2) lesson.clarified = true
  const day = dayOf(state, getLocalDateKey(ts))
  day.finishes += 1
  if (sortFirstTry) day.sortFirstTry += 1
  if (breakFirstTry) day.breakOk += 1
  day.sortSec += Math.max(0, Math.round(num(sortSec)))
  day.breakSec += Math.max(0, Math.round(num(breakSec)))
  day.retries += Math.max(0, Math.round(num(retries)))
  const elapsed = Math.max(0, Math.round(num(seconds)))
  day.activeSec += elapsed
  if (!Array.isArray(day.secs)) day.secs = []
  day.secs.push(elapsed)
  if (day.secs.length > CHAIN_MAX_ROUND_SECS) day.secs = day.secs.slice(-CHAIN_MAX_ROUND_SECS)
  return writeChainState(state)
}

/**
 * 中途退出：只记观测字段，不写成绩、不拉低中位。
 * 同一局可能同时触发 onBackPress 与 onUnload，调用方用 finished 标记去重。
 */
export function recordChainAbandon({ cardId, seconds, phase, sortSec, breakSec }, now) {
  const ts = Number(now) || Date.now()
  const state = readChainState()
  const lesson = lessonOf(state, cardId)
  lesson.abandonAt = ts
  lesson.lastAt = ts
  const day = dayOf(state, getLocalDateKey(ts))
  day.abandons += 1
  const elapsed = Math.max(0, Math.round(num(seconds)))
  day.abandonSec += elapsed
  const sortElapsed = sortSec == null
    ? (phase === 'sort' ? elapsed : 0)
    : Math.max(0, Math.round(num(sortSec)))
  const breakElapsed = breakSec == null
    ? (phase === 'break' ? elapsed : 0)
    : Math.max(0, Math.round(num(breakSec)))
  day.sortSec += sortElapsed
  day.breakSec += breakElapsed
  return writeChainState(state)
}

/** 已理顺课数：只算历史七上的 20 课，其他键即使存在也不计入 X/20 */
export function getChainClarifiedCount() {
  const state = readChainState()
  return Object.keys(state.lessons).filter(
    (id) => id.indexOf('history:upper:') === 0 && state.lessons[id].clarified
  ).length
}

/** 单课进度（结算页与入口展示用） */
export function getChainLessonState(cardId) {
  const state = readChainState()
  return state.lessons[cardId] || { best: 0, tries: 0, firstAt: 0, lastAt: 0, abandonAt: 0, clarified: false, recent: {} }
}

/** 某日统计（判据采集用，只读） */
export function getChainDay(key) {
  const state = readChainState()
  return state.days[key || getLocalDateKey()] || {
    starts: 0,
    finishes: 0,
    abandons: 0,
    sortFirstTry: 0,
    breakOk: 0,
    activeSec: 0,
    abandonSec: 0,
    sortSec: 0,
    breakSec: 0,
    retries: 0,
    secs: []
  }
}

/**
 * 最近 N 天已完成局的中位秒数。
 * 只读 days[].secs；中途退出没有 secs，不参与计算。
 * 返回 { days, rounds, median }，样本为空时 median 为 null。
 */
export function getChainDurationStats(daysBack = 1, todayKey) {
  const today = todayKey || getLocalDateKey()
  const span = Math.max(1, Math.round(num(daysBack)))
  const from = shiftLocalDateKey(today, -(span - 1))
  const state = readChainState()
  const secs = []
  Object.keys(state.days).forEach((key) => {
    if (key < from || key > today) return
    const row = state.days[key]
    if (row && Array.isArray(row.secs)) secs.push(...row.secs)
  })
  return { days: span, rounds: secs.length, median: medianSeconds(secs) }
}

/**
 * 某课最近 N 天的进入次数。
 * entries：总进入次数；repeat：重复进入次数（总次数 - 1，最少 0）。
 */
export function getChainLessonRecent(cardId, daysBack = 7, todayKey) {
  const today = todayKey || getLocalDateKey()
  const span = Math.max(1, Math.round(num(daysBack)))
  const from = shiftLocalDateKey(today, -(span - 1))
  const state = readChainState()
  const row = state.lessons[cardId]
  const buckets = {}
  if (row && row.recent && typeof row.recent === 'object') {
    Object.keys(row.recent).forEach((key) => {
      if (key >= from && key <= today) buckets[key] = row.recent[key]
    })
  }
  const entries = Object.keys(buckets).reduce((sum, key) => sum + buckets[key], 0)
  return { days: span, entries, repeat: Math.max(0, entries - 1), buckets }
}
