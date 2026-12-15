/**
 * 每日计划：复习到期题 / 闯 1 关 / 看 1 张卡。
 *
 * 口径要点：
 * - 「今天」用本地日期键，与 lastStudyDate 同源（统一取本地真实日期）。
 * - 当天客观无法完成的任务一律视为完成并落盘，避免新用户第一天就断连击：
 *   无到期题 → 复习完成；无任何已解锁卡 → 看卡完成。
 * - 三格全亮只触发一次 checkInToday；连击唯一真相是 game 层 streakDays。
 */
import { useGameStore } from '@/stores'
import { useUserStore } from '@/stores/user'
import { buildCardUnlockState } from './cardUnlock'
import { getReviewDailyStats } from './reviewQueue'
import { grantDailyStreakCoins } from './dailyStreak'

export const DAILY_PLAN_TASKS = ['review', 'level', 'card']

export function emptyDailyPlan(date) {
  return { date, review: false, level: false, card: false, credited: false, updatedAt: 0 }
}

/**
 * 把存档与「今天客观上有没有内容可做」合成为展示态。
 * 复习按每日额度判断：今日额度做完即算完成，积压顺延到明天。
 */
export function buildDailyPlanView(plan, today, reviewStats, unlockedCards) {
  const same = !!(plan && plan.date === today)
  const base = same ? plan : emptyDailyPlan(today)
  const stats = reviewStats || {}
  const reviewRemaining = Math.max(0, Number(stats.remaining) || 0)
  const reviewToday = Math.max(0, Number(stats.todayTotal) || 0)
  const reviewBacklog = Math.max(0, Number(stats.backlog) || 0)
  const review = !!base.review || reviewRemaining <= 0
  const card = !!base.card || unlockedCards <= 0
  const level = !!base.level
  const done = (review ? 1 : 0) + (level ? 1 : 0) + (card ? 1 : 0)
  return {
    date: today,
    review,
    level,
    card,
    done,
    all: done === 3,
    credited: same && !!plan.credited,
    reviewDue: reviewRemaining,
    reviewToday,
    reviewBacklog,
    unlockedCards
  }
}

function context() {
  const game = useGameStore()
  const user = useUserStore()
  const today = game.getTodayStr()
  const reviewStats = getReviewDailyStats(game.reviewQueue, today, game.reviewAnsweredToday)
  return {
    game,
    user,
    today,
    reviewStats,
    unlockedCards: buildCardUnlockState(game).unlocked
  }
}

/** 首页/动作后调用：把不可做的格子落盘为完成，全亮时签到一次 */
export function refreshDailyPlan() {
  const { game, user, today, reviewStats, unlockedCards } = context()
  const prev = user.dailyPlan && user.dailyPlan.date === today ? user.dailyPlan : null
  const view = buildDailyPlanView(prev, today, reviewStats, unlockedCards)
  const base = prev || emptyDailyPlan(today)
  if (!prev || view.review !== !!prev.review || view.card !== !!prev.card) {
    user.setDailyPlan({ ...base, review: view.review, card: view.card })
  }
  if (view.all && !view.credited) {
    user.markDailyPlanCredited(today)
    // 只有当天首次签到才发连签里程碑金币；重复进页面/跨日重算不再换日补发
    if (game.checkInToday()) {
      grantDailyStreakCoins(game, game.streakDays, today).catch(() => {})
    }
    view.credited = true
  }
  return view
}

/** 三件事各自的触发点调用；写完立刻重算，全亮时签到 */
export function markDailyPlanTask(kind) {
  if (!DAILY_PLAN_TASKS.includes(kind)) return refreshDailyPlan()
  // 复习是否完成由「今日额度是否做完」派生，不按答一题就点亮
  if (kind === 'review') return refreshDailyPlan()
  const { user, today } = context()
  const prev = user.dailyPlan && user.dailyPlan.date === today ? user.dailyPlan : emptyDailyPlan(today)
  if (!prev[kind]) user.setDailyPlan({ ...prev, [kind]: true, updatedAt: Date.now() })
  return refreshDailyPlan()
}
