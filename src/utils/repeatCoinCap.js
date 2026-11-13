/**
 * 重复路径金币日帽。
 *
 * 目的：重复刷已通关卡、错题重练、错因出口时，一天的重复金币收益不超过
 * 「正常推进新内容同日收益」的一半。
 *
 * 帽值推导（现有数据）：
 * - 每日计划定义正常推进量为「闯 1 关」（dailyPlan.js）。
 * - 单关首通满收益 = (5 + 10×5) × 60% = 33；伙伴加成上限 30% → 43。
 * - 43 × 50% = 21.5，向下取整 = 21。
 *
 * 只作用于重复/复习路径；首通、挑战、限时小卷、冲刺纪录不计帽。
 * 独立于经验的 1200/天上限，使用 user 层的 repeatCoinDaily 字段。
 */

export const REPEAT_COIN_DAILY_CAP = 21
export const NORMAL_DAY_NEW_CONTENT_COINS = 43

function toNum(value, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

function clampUsed(value) {
  return Math.max(0, Math.min(REPEAT_COIN_DAILY_CAP, Math.floor(toNum(value))))
}

export function emptyRepeatCoinDaily(date = '') {
  return { date: typeof date === 'string' ? date : '', used: 0 }
}

/** 老档缺字段/写坏时回落到默认 0，不抛错 */
export function normalizeRepeatCoinDaily(value) {
  const src = value && typeof value === 'object' ? value : {}
  const date = typeof src.date === 'string' ? src.date : ''
  return date ? { date, used: clampUsed(src.used) } : emptyRepeatCoinDaily()
}

/**
 * 双端合并：同一天取较大已用值，避免两端各自累计被相加；
 * 不同天取较晚的一天；缺字段按空档处理。
 */
export function mergeRepeatCoinDaily(base, local, remote) {
  const l = normalizeRepeatCoinDaily(local)
  const r = normalizeRepeatCoinDaily(remote)
  if (l.date && r.date && l.date !== r.date) return l.date > r.date ? l : r
  if (!l.date) return r
  if (!r.date) return l
  return { date: l.date, used: Math.max(l.used, r.used) }
}

export function repeatCoinUsedOn(daily, today) {
  const state = normalizeRepeatCoinDaily(daily)
  return state.date === today ? state.used : 0
}

export function repeatCoinRemainingOn(daily, today) {
  return REPEAT_COIN_DAILY_CAP - repeatCoinUsedOn(daily, today)
}

/**
 * 消耗当日重复金币额度。跨天自动从 0 起算。
 * 返回 { next, granted, remaining, capped }，next 需写回存档。
 */
export function consumeRepeatCoinBudget(daily, amount, today) {
  const state = normalizeRepeatCoinDaily(daily)
  const date = typeof today === 'string' ? today : ''
  const used = state.date === date ? state.used : 0
  const requested = Math.max(0, Math.floor(toNum(amount)))
  const granted = Math.min(requested, Math.max(0, REPEAT_COIN_DAILY_CAP - used))
  return {
    next: { date, used: used + granted },
    granted,
    remaining: REPEAT_COIN_DAILY_CAP - used - granted,
    capped: granted < requested
  }
}

/**
 * 路径判定：只对重复/复习计帽。
 * @param {string} mode level | speed | challenge | daily | wrong | random | cause
 * @param {{ firstClear?: boolean, fromCause?: boolean }} options
 */
export function isRepeatCoinRun(mode, options = {}) {
  if (mode === 'review' || mode === 'wrong' || mode === 'random' || mode === 'cause') return true
  if (mode === 'level' || mode === 'speed') return !options.firstClear
  return false
}
