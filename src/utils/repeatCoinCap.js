/**
 * 重复路径金币日帽。
 *
 * 目的：重复刷已通关卡、错题重练、错因出口时，一天的重复金币收益有封顶。
 * 单局实际请求额由结算侧按 REPLAY_COIN_RATE = 20% 计算，这里只负责额度上限与日帽，
 * 发放时取「请求额」与「额度上限 - 当日已用」的较小值。
 *
 * 口径（定稿）：
 * - 额度上限按 1.485 币/题预估：10 题 15、20 题 30（实际请求额 20% 折算后通常更小）
 * - 日帽固定 30 币，不随当日答题数上涨（否则帽值被自己的答题数顶高，等于不封顶）
 *
 * 只作用于重复/复习路径；首通、挑战、限时小卷、冲刺纪录不计帽。
 * 独立于经验的 1200/天上限，使用 user 层的 repeatCoinDaily 字段。
 */

// 固定日帽：30 币/天
export const REPEAT_COIN_DAILY_CAP = 30
// 额度预估上限：1.485 币/题（结算侧按 20% 请求额，取小发放）
export const REPEAT_COIN_PER_QUESTION = 1.485
export const NORMAL_DAY_NEW_CONTENT_COINS = 43
// 跨标签共享的当日已用额度：不依赖 user 层内存，避免两个标签各放一份
const SHARED_DAILY_KEY = 'ste_repeat_coin_shared_v1'

// 共享键按账号隔离：同一设备换号后，不能继承上一账号当日已用额度（否则新账号一整天发不出金币）。
// 未登录（anon）沿用旧键，保留老档数据。
function readAccountScope() {
  try {
    if (typeof uni === 'undefined' || !uni.getStorageSync) return 'anon'
    const raw = uni.getStorageSync('ste_user_profile')
    if (!raw) return 'anon'
    let parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (parsed && typeof parsed === 'object' && parsed.__signedData) {
      const inner = parsed.__signedData
      parsed = typeof inner === 'string' ? JSON.parse(inner) : inner
    }
    return String((parsed && (parsed.userId || parsed.uid)) || 'anon')
  } catch (e) {
    return 'anon'
  }
}

function sharedDailyKey() {
  const scope = readAccountScope()
  return scope && scope !== 'anon' ? `${SHARED_DAILY_KEY}:${scope}` : SHARED_DAILY_KEY
}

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
 * - today 早于水位（回拨 / 跨时区回退）：与经验日帽同口径，回拨日不再发新额度。
 */
export function repeatCoinUsedOn(daily, today) {
  const state = normalizeRepeatCoinDaily(daily)
  if (!state.date) return 0
  if (today && today > state.date) return 0
  // 回拨：水位日已用视为吃满，预览与实发一致（消费分支不发）
  if (isRollback(state, today)) return REPEAT_COIN_DAILY_CAP
  return state.used
}

/**
 * 今日剩余额度预览：必须与 consume 同一口径（used 与 answered 同批按日重置）。
 * answeredToday 传入当日实际答题数；跨天/老档缺 answered 时用它回填，不归零。
 */
export function repeatCoinRemainingOn(daily, today, answeredToday = 0) {
  const state = normalizeRepeatCoinDaily(daily)
  // 回拨日不发新额度，剩余恒为 0（经验侧同一口径）
  if (isRollback(state, today)) return 0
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
 * - 单局额度上限 = 本局/当日答题数 × 1.485（10 题 15、20 题 30）；
 * - 跨天时 used 与 answered 一起归零，老档缺 answered 用当日答题数回填；
 * - 日期回拨：与经验日帽同口径，水位只向前，回拨日不再发新额度（否则一天能领两份）。
 * 返回 { next, granted, remaining, capped, cap }，next 需写回存档。
 */
export function consumeRepeatCoinBudget(daily, amount, today, answeredToday = 0) {
  const state = normalizeRepeatCoinDaily(daily)
  const date = typeof today === 'string' ? today : ''
  const requested = Math.max(0, Math.floor(toNum(amount)))
  const answeredInput = Math.max(0, Math.floor(toNum(answeredToday)))

  // 回拨：日期水位不回退，本次不发放、不改写已用与日期。
  // 经验侧同一次回拨同样直接不发，避免「用满 → 跳到明天 → 回拨到今天」绕过日帽。
  if (isRollback(state, date)) {
    return {
      next: state,
      granted: 0,
      remaining: 0,
      cap: REPEAT_COIN_DAILY_CAP,
      capped: true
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
    const raw = uni.getStorageSync(sharedDailyKey())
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
 * 回读不一致说明另一个标签在窗口内写过，本次放弃发放（避免两个标签各扣一份、
 * 合计突破 30 币日帽）。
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
      uni.setStorageSync(sharedDailyKey(), JSON.stringify(payload))
      wrote = true
    }
  } catch (e) {
    wrote = false
  }
  // 存储不可用时不阻断主流程，按内存结果发放
  if (!wrote) return res

  let after = null
  try {
    const raw = uni.getStorageSync(sharedDailyKey())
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
 * 退还当日已扣的重复金币额度：先扣额度后判定发奖，若这次结算最终被判为「已发」
 * （另一个标签已入账）或入账失败，必须把额度还回去，避免扣了额度却没进账。
 * 只回滚同一天、且不回滚到负数。
 * @param {number} amount 需要退回的额度
 * @param {string} today 当日日期键
 * @returns {{ refunded: number, failed: boolean }} refunded 为实际退回额度；
 *   failed 表示写入/回读失败，调用方不能当已退处理
 */
export function refundRepeatCoinsShared(amount, today) {
  const back = Math.max(0, Math.floor(toNum(amount)))
  if (back <= 0) return { refunded: 0, failed: false }
  const state = readSharedDaily()
  const date = typeof today === 'string' ? today : ''
  if (!state.date || (date && state.date !== date)) return { refunded: 0, failed: false }
  const used = Math.max(0, state.used - back)
  if (used === state.used) return { refunded: 0, failed: false }
  try {
    if (typeof uni !== 'undefined' && uni.setStorageSync) {
      uni.setStorageSync(sharedDailyKey(), JSON.stringify({ ...state, used }))
      // 回读确认：写失败时不能返回「已退」，否则界面显示已退、额度实际没还
      const after = readSharedDaily()
      if (after.date === state.date && Number(after.used) === used) {
        return { refunded: state.used - used, failed: false }
      }
      return { refunded: 0, failed: true }
    }
    return { refunded: 0, failed: true }
  } catch (e) {
    return { refunded: 0, failed: true }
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
