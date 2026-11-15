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

export const CHAIN_KEY = 'ste_chain_v1'
export const CHAIN_MAX_DAYS = 60

function emptyState() {
  return { v: 1, lessons: {}, days: {} }
}

function num(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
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
      clarified: !!row.clarified
    }
  })
  const days = state.days && typeof state.days === 'object' ? state.days : {}
  Object.keys(days).forEach((key) => {
    const row = days[key]
    if (!row || typeof row !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return
    out.days[key] = {
      starts: num(row.starts),
      finishes: num(row.finishes),
      sortFirstTry: num(row.sortFirstTry),
      breakOk: num(row.breakOk),
      activeSec: num(row.activeSec)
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
    storage.setItem(CHAIN_KEY, JSON.stringify(out))
    return out
  } catch (e) {
    return state
  }
}

function lessonOf(state, cardId) {
  if (!state.lessons[cardId]) {
    state.lessons[cardId] = { best: 0, tries: 0, firstAt: 0, lastAt: 0, clarified: false }
  }
  return state.lessons[cardId]
}

function dayOf(state, key) {
  if (!state.days[key]) {
    state.days[key] = { starts: 0, finishes: 0, sortFirstTry: 0, breakOk: 0, activeSec: 0 }
  }
  return state.days[key]
}

/** 一局开始：课次 tries +1，日 starts +1 */
export function recordChainStart(cardId, now) {
  const ts = Number(now) || Date.now()
  const state = readChainState()
  const lesson = lessonOf(state, cardId)
  lesson.tries += 1
  if (!lesson.firstAt) lesson.firstAt = ts
  lesson.lastAt = ts
  const day = dayOf(state, getLocalDateKey(ts))
  day.starts += 1
  return writeChainState(state)
}

/**
 * 一局结束（结算弹层出现）：写日统计与课次最佳分。
 * clarified 一旦为 true 不再回落；重复玩只更新 best，不重复计「已理顺」。
 */
export function recordChainFinish({ cardId, score, seconds, sortFirstTry, breakFirstTry }, now) {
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
  day.activeSec += Math.max(0, Math.round(num(seconds)))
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
  return state.lessons[cardId] || { best: 0, tries: 0, firstAt: 0, lastAt: 0, clarified: false }
}

/** 某日统计（判据采集用，只读） */
export function getChainDay(key) {
  const state = readChainState()
  return state.days[key || getLocalDateKey()] || { starts: 0, finishes: 0, sortFirstTry: 0, breakOk: 0, activeSec: 0 }
}
