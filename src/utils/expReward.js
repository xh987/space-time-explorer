/**
 * 经验发放口径：重打折扣、错因单题尺度、每日重复经验上限。
 *
 * 三条规则：
 * - 首次通关（含星级提升）照给 100%，不受任何折扣与上限影响；
 * - 同一关重复做：第 2 次 50%，第 3 次及以后 30%；
 * - 所有「非首通」经验合计每天最多 1200，超出部分不再入账。
 *
 * 计数与每日用量存在独立键里，不写入 game/user 存档层、不进云同步，
 * 因此不需要存档迁移，旧存档缺这两个键时按 0 起算。
 */

import { getLocalDateKey } from './dailyQuiz'

export const REPLAY_EXP_RATE_SECOND = 0.5
export const REPLAY_EXP_RATE_THIRD = 0.3
export const DAILY_REPEAT_EXP_CAP = 1200
// 错因出口练习按单题计价，对齐普通关卡约 8.7 经验/题的量级
export const CAUSE_EXP_PER_QUESTION = 5
export const CAUSE_EXP_PER_CORRECT = 5

const RUNS_KEY = 'ste_exp_runs_v1'
const DAILY_KEY = 'ste_exp_daily_v1'

function readMap(key) {
  try {
    const raw = uni.getStorageSync(key)
    if (!raw) return {}
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch (e) {
    return {}
  }
}

function writeMap(key, value) {
  try {
    uni.setStorageSync(key, JSON.stringify(value))
  } catch (e) {
    // 存储不可用时退化为不计数，不影响发奖主流程
  }
}

/**
 * 同一批题的身份：普通/速通关用关卡 id（去掉 -speed 后缀），挑战关用 challenge: 键。
 * 其它模式各自独立、不做重打折扣，返回空串。
 */
export function buildExpRunKey(mode, levelId, challengeKey) {
  if (mode === 'challenge') return challengeKey || ''
  if (mode === 'level' || mode === 'speed') return String(levelId || '').replace('-speed', '')
  return ''
}

/** 记录一次新开局（续答恢复不调用），返回这是第几次。 */
export function noteRunStart(runKey) {
  if (!runKey) return 0
  const map = readMap(RUNS_KEY)
  const next = (Number(map[runKey]) || 0) + 1
  map[runKey] = next
  writeMap(RUNS_KEY, map)
  return next
}

export function runAttempts(runKey) {
  if (!runKey) return 0
  const map = readMap(RUNS_KEY)
  return Number(map[runKey]) || 0
}

/** 第 1 次 100%、第 2 次 50%、第 3 次及以后 30%。 */
export function expRateForAttempts(attempts) {
  const n = Number(attempts) || 0
  if (n <= 1) return 1
  if (n === 2) return REPLAY_EXP_RATE_SECOND
  return REPLAY_EXP_RATE_THIRD
}

/**
 * 结算页/中途退出共用的重打折扣判定。
 * 首通或星级提升一律 100%，其余按「本关第几次做」取档。
 */
export function resolveRepeatExpRate({ mode, info, levelId, runKey }) {
  if (mode !== 'level' && mode !== 'speed' && mode !== 'challenge') return 1
  if (info && info.starImproved) return 1
  if (mode === 'challenge') {
    if (info && info.firstClear) return 1
  } else {
    const cleanLevelId = String(levelId || '').replace('-speed', '')
    if (info && info.levelId === cleanLevelId && info.passed && info.firstClear) return 1
  }
  return expRateForAttempts(runAttempts(runKey))
}

/**
 * 计入「每日非首通经验 1200」的模式。
 * 错题重练、错题重练卷、随机练习、限时小卷都属于重复/新开对局路径：
 * 随机练习即使丢掉了 from=cause 来源（结算页「再练一组」），也必须受同一条日帽约束；
 * 小卷与重练卷当前不在结算页发经验，这里一并纳入，避免后续放开时漏帽。
 */
export function isRepeatExpMode(mode) {
  return mode === 'wrong' || mode === 'random' || mode === 'retry' || mode === 'exam'
}

/**
 * 扣减当日「非首通经验」额度，返回本次实际可发经验。
 * 额度用尽返回 0，调用方照常展示已发 0，不报错。
 * 日期水位只向前：today 早于存档日期（回拨 / 跨时区回退）时一律不再发放，
 * 否则可以「当天用满 → 跳下一天 → 回拨再领」，把两天的额度吃进同一天。
 */
export function consumeDailyRepeatExp(gain) {
  const amount = Math.max(0, Math.round(Number(gain) || 0))
  if (amount <= 0) return 0
  const today = getLocalDateKey()
  const state = readMap(DAILY_KEY)
  const storedDate = state && typeof state.date === 'string' ? state.date : ''
  if (storedDate && today < storedDate) return 0
  const used = storedDate === today ? Number(state.used) || 0 : 0
  const allowed = Math.max(0, Math.min(amount, DAILY_REPEAT_EXP_CAP - used))
  if (allowed <= 0) return 0
  const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const next = { date: today, used: used + allowed, _t: token }
  writeMap(DAILY_KEY, next)
  // 先落盘再判：回读 token，另一个标签在窗口内写过则本次放弃发放，避免 1200 变 2400
  const after = readMap(DAILY_KEY)
  if (!after || after._t !== token || after.date !== next.date || Number(after.used) !== next.used) {
    return 0
  }
  return allowed
}

/**
 * 归还当日已占用但最终未入账的额度（入账失败回滚用）。
 * 只回退当天、且不超过上限。
 */
export function refundDailyRepeatExp(gain) {
  const amount = Math.max(0, Math.round(Number(gain) || 0))
  if (amount <= 0) return
  const today = getLocalDateKey()
  const state = readMap(DAILY_KEY)
  if (!state || state.date !== today) return
  const used = Math.max(0, Number(state.used) || 0)
  writeMap(DAILY_KEY, { date: today, used: Math.max(0, used - amount) })
}
