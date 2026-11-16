/**
 * 每日一题连签奖励（唯一口径）。
 * 里程碑按天发放；超过 14 天后不归零，每满 7 天给一次大额奖励，其余每天基础奖励。
 * 发奖必须在「连签推进」处调用：每日一题的结算与每日计划签到共用这一入口，
 * 按自然日入账一次，避免只在每日一题发奖导致只做计划的日子永久漏发。
 */

import { claimGrant, markGrantPaid, releaseGrant } from './grantLedger'

export const DAILY_STREAK_COINS = { 3: 30, 7: 100, 14: 200 }
const DAILY_STREAK_BONUS_COINS = 100
const DAILY_STREAK_DAILY_COINS = 10

export function getDailyStreakCoins(streakDays) {
  const days = Number(streakDays) || 0
  if (DAILY_STREAK_COINS[days]) return DAILY_STREAK_COINS[days]
  if (days > 14) return days % 7 === 0 ? DAILY_STREAK_BONUS_COINS : DAILY_STREAK_DAILY_COINS
  return 0
}

/**
 * 按当日连签天数发一次里程碑金币。
 * 账本键按自然日：同一天两个入口只会入账一次；返回本次实发金币，0 表示已发过。
 */
export async function grantDailyStreakCoins(gameStore, streakDays, dateKey) {
  const coins = getDailyStreakCoins(streakDays)
  if (coins <= 0 || !gameStore) return 0
  const day = dateKey || gameStore.getTodayStr()
  const id = `dailystreak:${day}`
  if (!(await claimGrant(id))) return 0
  try {
    gameStore.addCoins(coins)
  } catch (e) {
    // 入账失败：撤销占位，同一天还能再试一次
    releaseGrant(id)
    throw e
  }
  markGrantPaid(id)
  return coins
}
