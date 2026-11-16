/**
 * 周常任务：按自然周（本地时区周一为界）派生进度。
 * 进度来源：dailyStats（按日答题统计，保留 30 天）与 levelProgress 的首次通关 completedAt / stars。
 * 只有本地缺失的日期才用 answerHistory/examHistory 一次性补齐，常态统计不依赖 500 条上限。
 * 旧关重打：completedAt 只写一次；重打当天只记学习日，不推进答题数/答对数。
 * 挑战关、每日冲刺赛、间隔复习计入学习天数，但不计入答题数、答对数与正确率分母。
 */
import { getLocalDateKey, getLocalWeekKey } from './localDate'
import { getDailyRangeStats, resolveDailyStats } from './dailyStats'

// 8 条合计 300/周：20 + 25 + 30 + 35 + 40 + 45 + 50 + 55，越靠后越难
export const WEEKLY_TOTAL_COINS = 300

// 正确率任务的最小题量：低于该题量不判定，避免少量题刷出高正确率
export const WEEKLY_ACCURACY_MIN_ANSWERS = 50

export const WEEKLY_TASKS = [
  { id: 'weekly_answer_60', title: '本周答题 60 道', desc: '答题累计（含小卷、错题重练与随机练习）', stat: 'answered', target: 60, reward: 20 },
  { id: 'weekly_days_4', title: '本周学习 4 天', desc: '有作答即计入（含挑战赛、冲刺赛、间隔复习）', stat: 'activeDays', target: 4, reward: 25 },
  { id: 'weekly_correct_45', title: '本周答对 45 道', desc: '答对累计（含小卷、错题重练与随机练习）', stat: 'correct', target: 45, reward: 30 },
  { id: 'weekly_level_6', title: '本周通关 6 关', desc: '任意关卡达到通关标准', stat: 'levels', target: 6, reward: 35 },
  { id: 'weekly_exam_3', title: '本周完成 3 次小卷或重练', desc: '限时小卷与错题重练各算一次', stat: 'examRuns', target: 3, reward: 40 },
  { id: 'weekly_star_15', title: '本周累计 15 星', desc: '本周通关关卡星数合计', stat: 'stars', target: 15, reward: 45 },
  { id: 'weekly_perfect_4', title: '本周满星通关 4 关', desc: '单关拿满 3 星', stat: 'threeStar', target: 4, reward: 50 },
  { id: 'weekly_accuracy_70', title: '本周正确率 70%', desc: '本周答题累计满 50 题后按正确率判定', stat: 'accuracy', target: 70, reward: 55 }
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
  // 只按唯一条目折算：两端离线各领同一任务、合并后数组出现重复 id 时也只算一次
  return Array.from(new Set(claimedIds)).reduce((sum, id) => sum + (WEEKLY_REWARD_MAP[id] || 0), 0)
}

// 小卷/重练卷是否实际作答：0 答题的空卷不计入学习日、完成次数等按卷口径
export function isAnsweredExam(entry) {
  if (!entry || typeof entry !== 'object') return false
  const total = Math.max(0, Number(entry.total) || 0)
  if (entry.answered === undefined || entry.answered === null) return total > 0
  const answered = Number(entry.answered)
  return Number.isFinite(answered) ? answered > 0 : total > 0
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
 * - 回拨到更早一周（含时钟前拨后拨回）：周键夹回当前周、已领条目随迁移保留，
 *   本地不残留未来周键；额度按当前周封顶，下一自然周正常重置
 */
export function resolveWeeklyReset(storedKey, currentKey) {
  const stored = typeof storedKey === 'string' ? storedKey : ''
  const current = typeof currentKey === 'string' ? currentKey : ''
  if (!current) return { key: stored, reset: false, rollback: false }
  if (!stored) return { key: current, reset: true, rollback: false }
  if (current > stored) return { key: current, reset: true, rollback: false }
  // 存储的周键晚于当前周：时钟前拨后回拨。周键夹回当前周，已领取条目迁到当前周继续封顶，
  // 避免同一真实周重复领取；等真正进入下一自然周时再按新周重置
  if (current < stored) return { key: current, reset: false, rollback: true }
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

// 作答统计（按时间范围）：周常进度与历史补齐共用按日落盘的答题统计，
// 不再读 answerHistory（最多 500 条），整周/上周同期不会随天数被截断。
// 缺失日期会用现有历史一次性补齐（resolveDailyStats），夹具/老存档也按同一口径判定。
// 学习天数「有作答即算」（含旧关重打、错题重练与小卷），0 作答的空卷排除；
// 答题数/答对数按实际作答累计（小卷与错题重练卷计入；已通关关卡重打只记学习日）
export function getAnswerStatsInRange(store, start, end) {
  return getDailyRangeStats(resolveDailyStats(store), start, end)
}

export function getWeeklyStats(store, now = new Date()) {
  const bounds = getWeekBounds(now)
  const base = getAnswerStatsInRange(store, bounds.start, bounds.end)
  const answered = base.answered
  const correct = base.correct
  // 关卡类：本周首次通关的关卡按当前星数计；本周升星的老关按本周新增星数计（不重复计历史星）
  let levels = 0
  let starSum = 0
  let threeStar = 0
  Object.values(store.levelProgress || {}).forEach((p) => {
    if (!p) return
    const completedThisWeek = p.completed &&
      typeof p.completedAt === 'number' &&
      p.completedAt >= bounds.start &&
      p.completedAt < bounds.end
    const ws = p.weekStars
    const improvedThisWeek = !!(ws && ws.week === bounds.key && Number(ws.gained) > 0)
    if (!completedThisWeek && !improvedThisWeek) return
    const current = Number(p.stars) || 0
    levels += 1
    starSum += completedThisWeek ? current : Math.min(Number(ws.gained) || 0, current)
    if (current >= 3) threeStar += 1
  })
  // 正确率：不足最小题量一律记 0，避免少量题刷满；Eligible 供页面区分「题量不足」与「正确率 0」
  const accuracyEligible = answered >= WEEKLY_ACCURACY_MIN_ANSWERS && answered > 0
  const accuracy = accuracyEligible ? Math.floor((correct / answered) * 100) : 0
  return {
    bounds,
    answered,
    correct,
    levels,
    stars: starSum,
    threeStar,
    activeDays: base.activeDays,
    examRuns: base.examRuns,
    accuracy,
    accuracyEligible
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

// 周报学习天数：与周常 activeDays 同源——「有作答即算」，0 作答的空卷仍排除；
// 签到与「最近学习日」不再额外计入，避免周报天数比周常进度多算
export function getWeekStudyDays(store, now = new Date()) {
  return getWeeklyStats(store, now).activeDays
}

export function buildWeeklyList(store, now = new Date()) {
  const stats = getWeeklyStats(store, now)
  const claimedIds = Array.isArray(store.weeklyClaimed) ? store.weeklyClaimed : []
  // 同周或存档周键更晚（时钟回拨）时的已领记录都算：水印只前进不后退，回拨后不得重复领取；
  // 上周旧账本不参与本周展示与额度
  const ledgerIds = store.weeklyKey && store.weeklyKey >= stats.bounds.key ? claimedIds : []
  const claimed = new Set(ledgerIds)
  // 旧版 4 条的已领金币也计入，换版当周不会因为 id 换了而重置额度；
  // 已得金币由账本唯一条目推导并封顶 300（换号首绑并集不追发、不倒扣）
  const claimedCoins = Math.min(WEEKLY_TOTAL_COINS, sumWeeklyClaimedCoins(ledgerIds))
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
      // 本周总额已用满：本条奖励超过剩余额度就不再显示可领
      capBlocked: !isClaimed && done && t.reward > remainingCoins,
      // 正确率任务在作答量不足阈值时给未达标占位，避免与「正确率 0%」同形
      insufficient: t.stat === 'accuracy' && !stats.accuracyEligible,
      minAnswers: t.stat === 'accuracy' ? WEEKLY_ACCURACY_MIN_ANSWERS : 0,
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
