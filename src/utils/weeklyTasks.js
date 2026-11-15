/**
 * 周常任务：按自然周（本地时区周一为界）派生进度，不新增统计字段。
 * 进度来源：answerHistory 的答题时间、levelProgress 的首次通关 completedAt / stars。
 * 旧关重打：completedAt 只写一次；本局答题记录标记 firstClear=false，不重复推进周常。
 */
import { getLocalDateKey, getLocalWeekKey } from './localDate'

// 8 条合计 300/周：20 + 25 + 30 + 35 + 40 + 45 + 50 + 55，越靠后越难
export const WEEKLY_TOTAL_COINS = 300

// 正确率任务的最小题量：低于该题量不判定，避免少量题刷出高正确率
export const WEEKLY_ACCURACY_MIN_ANSWERS = 50

export const WEEKLY_TASKS = [
  { id: 'weekly_answer_60', title: '本周答题 60 道', desc: '任意模式累计作答', stat: 'answered', target: 60, reward: 20 },
  { id: 'weekly_days_4', title: '本周学习 4 天', desc: '本周有作答记录的自然日', stat: 'activeDays', target: 4, reward: 25 },
  { id: 'weekly_correct_45', title: '本周答对 45 道', desc: '任意模式累计答对', stat: 'correct', target: 45, reward: 30 },
  { id: 'weekly_level_6', title: '本周通关 6 关', desc: '任意关卡达到通关标准', stat: 'levels', target: 6, reward: 35 },
  { id: 'weekly_exam_3', title: '本周完成 3 次小卷或重练', desc: '限时小卷与错题重练各算一次', stat: 'examRuns', target: 3, reward: 40 },
  { id: 'weekly_star_15', title: '本周累计 15 星', desc: '本周通关关卡星数合计', stat: 'stars', target: 15, reward: 45 },
  { id: 'weekly_perfect_4', title: '本周满星通关 4 关', desc: '单关拿满 3 星', stat: 'threeStar', target: 4, reward: 50 },
  { id: 'weekly_accuracy_70', title: '本周正确率 70%', desc: '本周作答满 50 题后按正确率判定', stat: 'accuracy', target: 70, reward: 55 }
]

// 旧版 4 条周常：只用于换版当周把已领金币计入 300 总额，不参与新列表
export const LEGACY_WEEKLY_REWARDS = {
  weekly_answer_30: 45,
  weekly_correct_20: 65,
  weekly_level_3: 90,
  weekly_star_6: 100
}

// 当前与旧版任务的奖励索引：已领金币一律按这里折算，未知 id 记 0
const WEEKLY_REWARD_MAP = Object.assign(
  {},
  LEGACY_WEEKLY_REWARDS,
  WEEKLY_TASKS.reduce((map, t) => { map[t.id] = t.reward; return map }, {})
)

// 本周已领金币：当前任务 + 旧版 legacy 一并计入，供 300 总额封顶与页面展示复用
export function sumWeeklyClaimedCoins(claimedIds) {
  if (!Array.isArray(claimedIds)) return 0
  return claimedIds.reduce((sum, id) => sum + (WEEKLY_REWARD_MAP[id] || 0), 0)
}

// 周一起算；用本地年月日构造，避免 UTC 偏移把周一算成周日
// 唯一实现见 utils/localDate.getLocalWeekKey，这里只保留旧导出名
export function getWeekKey(date = new Date()) {
  return getLocalWeekKey(date)
}

/**
 * 周键水位判定：只向前推进。
 * - 首次进入：建立本周
 * - 进入更晚一周：重置领取记录
 * - 同周：不变
 * - 回拨到更早一周：不重置、由调用方拒绝领取
 */
export function resolveWeeklyReset(storedKey, currentKey) {
  const stored = typeof storedKey === 'string' ? storedKey : ''
  const current = typeof currentKey === 'string' ? currentKey : ''
  if (!current) return { key: stored, reset: false, rollback: false }
  if (!stored) return { key: current, reset: true, rollback: false }
  if (current > stored) return { key: current, reset: true, rollback: false }
  if (current < stored) return { key: stored, reset: false, rollback: true }
  return { key: stored, reset: false, rollback: false }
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
  const exams = (store.examHistory || []).filter(
    (e) => e && typeof e.timestamp === 'number' && e.timestamp >= bounds.start && e.timestamp < bounds.end
  )
  const examAnswered = exams.reduce((sum, e) => sum + (Number(e.total) || 0), 0)
  const examCorrect = exams.reduce((sum, e) => sum + (Number(e.correct) || 0), 0)
  const levels = Object.values(store.levelProgress || {}).filter(
    (p) => p && p.completed && typeof p.completedAt === 'number' && p.completedAt >= bounds.start && p.completedAt < bounds.end
  )
  const answered = answers.length + examAnswered
  const correct = answers.filter((a) => a.isCorrect).length + examCorrect
  // 学习天数：本周内有作答记录（含小卷/重练）的去重本地日期
  const dayKeys = new Set()
  answers.forEach((a) => dayKeys.add(getLocalDateKey(a.timestamp)))
  exams.forEach((e) => dayKeys.add(getLocalDateKey(e.timestamp)))
  // 正确率：不足最小题量一律记 0，避免少量题刷满
  const accuracy = answered >= WEEKLY_ACCURACY_MIN_ANSWERS && answered > 0
    ? Math.floor((correct / answered) * 100)
    : 0
  return {
    bounds,
    answered,
    correct,
    levels: levels.length,
    stars: levels.reduce((sum, p) => sum + (Number(p.stars) || 0), 0),
    threeStar: levels.filter((p) => (Number(p.stars) || 0) >= 3).length,
    activeDays: dayKeys.size,
    examRuns: exams.length,
    accuracy
  }
}

// 日期键归一化：checkInDates 历史写入的是 toDateString()，须先转 YYYY-MM-DD 再比
export function toDayKey(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return getLocalDateKey(value)
  if (typeof value !== 'string' || !value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const ts = Date.parse(value)
  return Number.isFinite(ts) ? getLocalDateKey(ts) : ''
}

// 周报学习天数：答题历史日期 ∪ 签到日期 ∪ 最近学习日 ∪ 小卷汇总日期
export function getWeekStudyDays(store, lastStudyDate, now = new Date()) {
  const bounds = getWeekBounds(now)
  const startKey = getLocalDateKey(bounds.start)
  const endKey = getLocalDateKey(bounds.end - 1)
  const keys = new Set()
  const lastKeys = Array.isArray(lastStudyDate) ? lastStudyDate : [lastStudyDate]
  ;((store && store.checkInDates) || []).concat(lastKeys).forEach((value) => {
    const key = toDayKey(value)
    if (key && key >= startKey && key <= endKey) keys.add(key)
  })
  ;((store && store.answerHistory) || []).forEach((item) => {
    if (item && item.timestamp >= bounds.start && item.timestamp < bounds.end) keys.add(getLocalDateKey(item.timestamp))
  })
  ;((store && store.examHistory) || []).forEach((item) => {
    if (!item) return
    const ts = typeof item.timestamp === 'number' ? item.timestamp : Date.parse(item.date)
    if (Number.isFinite(ts) && ts >= bounds.start && ts < bounds.end) keys.add(getLocalDateKey(ts))
  })
  return keys.size
}

export function buildWeeklyList(store, now = new Date()) {
  const stats = getWeeklyStats(store, now)
  const claimedIds = Array.isArray(store.weeklyClaimed) ? store.weeklyClaimed : []
  const claimed = new Set(claimedIds)
  // 旧版 4 条的已领金币也计入，换版当周不会因为 id 换了而重置额度
  const claimedCoins = sumWeeklyClaimedCoins(claimedIds)
  const remainingCoins = Math.max(0, WEEKLY_TOTAL_COINS - claimedCoins)
  const tasks = WEEKLY_TASKS.map((t) => {
    const current = Math.min(Number(stats[t.stat]) || 0, t.target)
    const done = current >= t.target
    const isClaimed = claimed.has(t.id)
    return {
      ...t,
      current,
      done,
      claimed: isClaimed,
      // 本周总额已用满：即使任务达成也不再显示可领
      capBlocked: !isClaimed && done && t.reward > remainingCoins,
      percent: t.target > 0 ? Math.round((current / t.target) * 100) : 0
    }
  })
  return {
    weekKey: stats.bounds.key,
    weekRange: formatWeekRange(stats.bounds),
    tasks,
    claimedCoins,
    remainingCoins,
    totalCoins: WEEKLY_TOTAL_COINS
  }
}
