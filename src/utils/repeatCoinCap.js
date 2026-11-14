/**
 * 重复路径金币日帽。
 *
 * 目的：重复刷已通关卡、错题重练、错因出口时，一天的重复金币收益有封顶，
 * 单局收益按「首通同题量」的 45% 折算。
 *
 * 口径（定稿）：
 * - 首通满答单题金币 = (5 + 5×10)/10 × 60% = 3.3/题
 * - 单局折算 45% → 1.485/题：10 题 15、20 题 30
 * - 日帽固定 30 币，不随当日答题数上涨（否则帽值被自己的答题数顶高，等于不封顶）
 *
 * 只作用于重复/复习路径；首通、挑战、限时小卷、冲刺纪录不计帽。
 * 独立于经验的 1200/天上限，使用 user 层的 repeatCoinDaily 字段。
 */

// 固定日帽：30 币/天
export const REPEAT_COIN_DAILY_CAP = 30
// 单局折算：首通 3.3 币/题 × 45%
export const REPEAT_COIN_PER_QUESTION = 1.485
export const NORMAL_DAY_NEW_CONTENT_COINS = 43
// 跨标签共享的当日已用额度：不依赖 user 层内存，避免两个标签各放一份
const SHARED_DAILY_KEY = 'ste_repeat_coin_shared_v1'

function toNum(value, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

/** 单局可折算额度：按本局实际答题数 × 1.485 取整（10 题 15、20 题 30） */
export function repeatCoinRunAllowance(answeredCount) {
  const n = Math.max(0, Math.floor(toNum(answeredCount)))
  return Math.max(0, Math.round(n * REPEAT_COIN_PER_QUESTION))
}

/** 日帽（固定值，保留函数形态给展示层复用） */
export function repeatCoinDailyCap() {
  return REPEAT_COIN_DAILY_CAP
}

function isRollback(state, today) {
  return !!(state.date && today && today < state.date)
}

export function emptyRepeatCoinDaily(date = '') {
  return { date: typeof date === 'string' ? date : '', used: 0, answered: 0 }
}

/** 老档缺字段/写坏时回落到默认 0，不抛错 */
export function normalizeRepeatCoinDaily(value) {
  const src = value && typeof value === 'object' ? value : {}
  const date = typeof src.date === 'string' ? src.date : ''
  if (!date) return emptyRepeatCoinDaily()
  const answered = Math.max(0, Math.floor(toNum(src.answered)))
  return {
    date,
    answered,
    // 不按帽值回压历史已用：帽值随当日答题数增长，压低旧值会让同一天多领一次
    used: Math.max(0, Math.floor(toNum(src.used)))
  }
}

/**
 * 双端合并：日期取较晚的一天（水位只向前），已用取双方最大值。
 * 不同天也取 max，避免「一台设备跳到更晚的日期、已用为 0」把另一台已用满的额度合并回 0。
 * 同一天取较大已用值，避免两端各自累计被相加；缺字段按空档处理。
 */
export function mergeRepeatCoinDaily(base, local, remote) {
  const l = normalizeRepeatCoinDaily(local)
  const r = normalizeRepeatCoinDaily(remote)
  if (!l.date) return r
  if (!r.date) return l
  return {
    date: l.date > r.date ? l.date : r.date,
    used: Math.max(l.used, r.used),
    answered: Math.max(l.answered, r.answered)
  }
}

/**
 * 单调水位：存档里的 date 只向前推进，视为「见过的最大日期」。
 * - today 晚于水位：真实换天，used 与 answered 一起归零；
 * - today 等于水位：按水位日已用算；
 * - today 早于水位（回拨 / 跨时区回退）：不发放新额度，且当作已用尽。
 */
export function repeatCoinUsedOn(daily, today) {
  const state = normalizeRepeatCoinDaily(daily)
  if (!state.date) return 0
  if (today && today > state.date) return 0
  // 回拨：按已用尽展示，和 consume 的 granted=0 保持一致
  if (isRollback(state, today)) return REPEAT_COIN_DAILY_CAP
  return state.used
}

/**
 * 今日剩余额度预览：必须与 consume 同一口径（used 与 answered 同批按日重置）。
 * answeredToday 传入当日实际答题数；跨天/老档缺 answered 时用它回填，不归零。
 */
export function repeatCoinRemainingOn(daily, today, answeredToday = 0) {
  const state = normalizeRepeatCoinDaily(daily)
  const fresh = !state.date || (!!today && today > state.date)
  const answered = Math.max(
    fresh ? 0 : state.answered,
    Math.max(0, Math.floor(toNum(answeredToday)))
  )
  const used = fresh ? 0 : repeatCoinUsedOn(daily, today)
  const allowance = Math.min(REPEAT_COIN_DAILY_CAP, repeatCoinRunAllowance(answered))
  return Math.max(0, allowance - used)
}

/**
 * 消耗当日重复金币额度。
 * - 日帽固定 30，不随当日答题数上涨；
 * - 单局额度 = 本局/当日答题数 × 1.485（10 题 15、20 题 30）；
 * - 跨天时 used 与 answered 一起归零，老档缺 answered 用当日答题数回填；
 * - 日期回拨不重置也不发放，等真实日期追平水位后自然换天。
 * 返回 { next, granted, remaining, capped, cap }，next 需写回存档。
 */
export function consumeRepeatCoinBudget(daily, amount, today, answeredToday = 0) {
  const state = normalizeRepeatCoinDaily(daily)
  const date = typeof today === 'string' ? today : ''
  const requested = Math.max(0, Math.floor(toNum(amount)))
  const answeredInput = Math.max(0, Math.floor(toNum(answeredToday)))

  // 回拨：水位不动、额度不发，避免把水位日剩余额度挪到更早的日期上再吃一遍
  if (isRollback(state, date)) {
    const allowance = Math.min(REPEAT_COIN_DAILY_CAP, repeatCoinRunAllowance(state.answered))
    return {
      next: { date: state.date, used: state.used, answered: state.answered },
      granted: 0,
      remaining: Math.max(0, allowance - state.used),
      cap: REPEAT_COIN_DAILY_CAP,
      capped: requested > 0
    }
  }

  const day = date || state.date
  const sameDay = !!state.date && state.date === day
  // 两个字段同批按日重置：只用 used 归零、answered 留在昨天会把老档当日额度算成 0
  const used = sameDay ? state.used : 0
  const answered = sameDay ? Math.max(state.answered, answeredInput) : answeredInput
  const allowance = Math.min(REPEAT_COIN_DAILY_CAP, repeatCoinRunAllowance(answered))
  const granted = Math.min(requested, Math.max(0, allowance - used))
  return {
    next: { date: day, used: used + granted, answered },
    granted,
    // 与 repeatCoinRemainingOn 同一口径：本局额度扣掉已用，而不是日帽减已用
    remaining: Math.max(0, allowance - used - granted),
    cap: REPEAT_COIN_DAILY_CAP,
    capped: granted < requested
  }
}

function readSharedDaily(fallbackDaily) {
  try {
    if (typeof uni === 'undefined' || !uni.getStorageSync) return normalizeRepeatCoinDaily(fallbackDaily)
    const raw = uni.getStorageSync(SHARED_DAILY_KEY)
    if (raw) {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      if (parsed && typeof parsed === 'object') return normalizeRepeatCoinDaily(parsed)
    }
  } catch (e) {
    /* 读失败回落到调用方内存值 */
  }
  return normalizeRepeatCoinDaily(fallbackDaily)
}

/**
 * 跨标签共享的重复金币额度消耗：先写共享键，再回读 token。
 * 回读不一致说明另一个标签在窗口内写过，本次放弃发放（保守，避免 21 变 42）。
 * fallbackDaily 仅用于共享键尚不存在时承接老数据。
 */
export function consumeRepeatCoinsShared(amount, today, fallbackDaily, answeredToday = 0) {
  const state = readSharedDaily(fallbackDaily)
  const res = consumeRepeatCoinBudget(state, amount, today, answeredToday)
  if (res.granted <= 0) return { ...res, next: state }

  const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const payload = { ...res.next, _t: token }
  let wrote = false
  try {
    if (typeof uni !== 'undefined' && uni.setStorageSync) {
      uni.setStorageSync(SHARED_DAILY_KEY, JSON.stringify(payload))
      wrote = true
    }
  } catch (e) {
    wrote = false
  }
  // 存储不可用时不阻断主流程，按内存结果发放
  if (!wrote) return res

  let after = null
  try {
    const raw = uni.getStorageSync(SHARED_DAILY_KEY)
    after = raw ? JSON.parse(raw) : null
  } catch (e) {
    after = null
  }
  const ok = after &&
    after._t === token &&
    after.date === res.next.date &&
    Number(after.used) === res.next.used
  if (ok) return res
  const fallback = normalizeRepeatCoinDaily(after || state)
  const allowance = Math.min(REPEAT_COIN_DAILY_CAP, repeatCoinRunAllowance(fallback.answered))
  return {
    next: fallback,
    granted: 0,
    remaining: Math.max(0, allowance - fallback.used),
    cap: REPEAT_COIN_DAILY_CAP,
    capped: true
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
