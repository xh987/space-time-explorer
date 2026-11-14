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
// 跨标签共享的当日已用额度：不依赖 user 层内存，避免两个标签各放行 21
const SHARED_DAILY_KEY = 'ste_repeat_coin_shared_v1'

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
    used: Math.max(l.used, r.used)
  }
}

/**
 * 单调水位：存档里的 date 只向前推进，视为「见过的最大日期」。
 * - today 晚于水位：真实换天，从 0 起算；
 * - today 等于水位：按水位日已用算；
 * - today 早于水位（回拨 / 跨时区回退）：不发放新额度，且当作已用尽，
 *   否则可以「当天拿满 → 跳下一天 → 回拨再拿剩余的帽」，把两天的额度吃进同一天。
 */
function isRollback(state, today) {
  return !!state.date && !!today && today < state.date
}

export function repeatCoinUsedOn(daily, today) {
  const state = normalizeRepeatCoinDaily(daily)
  if (!state.date) return 0
  if (today && today > state.date) return 0
  // 回拨：按已用尽展示，和 consume 的 granted=0 保持一致
  if (isRollback(state, today)) return REPEAT_COIN_DAILY_CAP
  return state.used
}

export function repeatCoinRemainingOn(daily, today) {
  return REPEAT_COIN_DAILY_CAP - repeatCoinUsedOn(daily, today)
}

/**
 * 消耗当日重复金币额度。跨天自动从 0 起算；日期回拨不重置也不发放，
 * 等真实日期追平水位后自然换天。
 * 返回 { next, granted, remaining, capped }，next 需写回存档。
 */
export function consumeRepeatCoinBudget(daily, amount, today) {
  const state = normalizeRepeatCoinDaily(daily)
  const date = typeof today === 'string' ? today : ''
  const requested = Math.max(0, Math.floor(toNum(amount)))

  // 回拨：水位不动、额度不发，避免把水位日剩余额度挪到更早的日期上再吃一遍
  if (isRollback(state, date)) {
    return {
      next: { date: state.date, used: state.used },
      granted: 0,
      remaining: REPEAT_COIN_DAILY_CAP - state.used,
      capped: requested > 0
    }
  }

  const day = date || state.date
  const used = state.date === day ? state.used : 0
  const granted = Math.min(requested, Math.max(0, REPEAT_COIN_DAILY_CAP - used))
  return {
    next: { date: day, used: used + granted },
    granted,
    remaining: REPEAT_COIN_DAILY_CAP - used - granted,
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
export function consumeRepeatCoinsShared(amount, today, fallbackDaily) {
  const state = readSharedDaily(fallbackDaily)
  const res = consumeRepeatCoinBudget(state, amount, today)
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
  return {
    next: fallback,
    granted: 0,
    remaining: Math.max(0, REPEAT_COIN_DAILY_CAP - fallback.used),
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
