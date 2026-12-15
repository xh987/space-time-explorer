/**
 * 今日答题目标：全册通关后首页「答题」格的可配置题量。
 * 只负责目标档位的持久化与当日答题计数，不改每日一题/关卡/复习/金币链路。
 */
import { getLocalDateKey } from './localDate'

export const DAILY_ANSWER_GOAL_KEY = 'ste_daily_answer_goal_v1'
export const DAILY_ANSWER_GOAL_OPTIONS = [10, 15, 20, 30]
export const DEFAULT_DAILY_ANSWER_GOAL = 10

function readGoal() {
  try {
    const raw = uni.getStorageSync(DAILY_ANSWER_GOAL_KEY)
    if (!raw) return NaN
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Number(parsed)
  } catch (e) {
    return NaN
  }
}

export function getDailyAnswerGoal() {
  const goal = readGoal()
  return DAILY_ANSWER_GOAL_OPTIONS.includes(goal) ? goal : DEFAULT_DAILY_ANSWER_GOAL
}

export function setDailyAnswerGoal(value) {
  const goal = DAILY_ANSWER_GOAL_OPTIONS.includes(Number(value))
    ? Number(value)
    : DEFAULT_DAILY_ANSWER_GOAL
  try {
    uni.setStorageSync(DAILY_ANSWER_GOAL_KEY, JSON.stringify(goal))
  } catch (e) {}
  return goal
}

/**
 * 统计指定自然日的答题数（含重打、各玩法）。
 * answerHistory 是唯一逐题流水来源；按本地日键比较，跨 0 点自然归零。
 */
export function countAnswersOnDay(history, dateKey) {
  const today = dateKey || getLocalDateKey()
  let count = 0
  ;(Array.isArray(history) ? history : []).forEach((item) => {
    const timestamp = Number(item && item.timestamp)
    if (!timestamp) return
    if (getLocalDateKey(timestamp) === today) count += 1
  })
  return count
}
