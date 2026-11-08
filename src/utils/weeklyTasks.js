/**
 * 周常任务：按自然周（本地时区周一为界）派生进度，不新增统计字段。
 * 进度来源：answerHistory 的答题时间、levelProgress 的首次通关 completedAt / stars。
 * 旧关重打：completedAt 只写一次；本局答题记录标记 firstClear=false，不重复推进周常。
 */
import { getLocalDateKey } from './dailyQuiz'

// 总计 300/周：45 + 65 + 90 + 100，难度越高占比越大
export const WEEKLY_TASKS = [
  { id: 'weekly_answer_30', title: '本周答题 30 道', desc: '任意模式累计作答', stat: 'answered', target: 30, reward: 45 },
  { id: 'weekly_correct_20', title: '本周答对 20 道', desc: '任意模式累计答对', stat: 'correct', target: 20, reward: 65 },
  { id: 'weekly_level_3', title: '本周通关 3 关', desc: '任意关卡达到通关标准', stat: 'levels', target: 3, reward: 90 },
  { id: 'weekly_star_6', title: '本周累计 6 星', desc: '本周通关关卡星数合计', stat: 'stars', target: 6, reward: 100 }
]

// 周一起算；用本地年月日构造，避免 UTC 偏移把周一算成周日
export function getWeekKey(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay() || 7
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (day - 1))
  return getLocalDateKey(monday)
}

export function getWeekBounds(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay() || 7
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (day - 1))
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7)
  return {
    key: getLocalDateKey(start),
    start: start.getTime(),
    end: end.getTime(),
    startDate: start,
    endDate: new Date(end.getTime() - 1)
  }
}

export function formatWeekRange(bounds) {
  const fmt = (d) => `${d.getMonth() + 1}月${d.getDate()}日`
  return `${fmt(bounds.startDate)} - ${fmt(bounds.endDate)}`
}

export function getWeeklyStats(store, now = new Date()) {
  const bounds = getWeekBounds(now)
  const answers = (store.answerHistory || []).filter(
    (a) => a && a.firstClear !== false && typeof a.timestamp === 'number' && a.timestamp >= bounds.start && a.timestamp < bounds.end
  )
  const levels = Object.values(store.levelProgress || {}).filter(
    (p) => p && p.completed && typeof p.completedAt === 'number' && p.completedAt >= bounds.start && p.completedAt < bounds.end
  )
  return {
    bounds,
    answered: answers.length,
    correct: answers.filter((a) => a.isCorrect).length,
    levels: levels.length,
    stars: levels.reduce((sum, p) => sum + (Number(p.stars) || 0), 0)
  }
}

export function buildWeeklyList(store, now = new Date()) {
  const stats = getWeeklyStats(store, now)
  const claimed = new Set(store.weeklyClaimed || [])
  const tasks = WEEKLY_TASKS.map((t) => {
    const current = Math.min(Number(stats[t.stat]) || 0, t.target)
    const done = current >= t.target
    return {
      ...t,
      current,
      done,
      claimed: claimed.has(t.id),
      percent: t.target > 0 ? Math.round((current / t.target) * 100) : 0
    }
  })
  return {
    weekKey: stats.bounds.key,
    weekRange: formatWeekRange(stats.bounds),
    tasks,
    claimedCoins: tasks.filter((t) => t.claimed).reduce((s, t) => s + t.reward, 0)
  }
}
