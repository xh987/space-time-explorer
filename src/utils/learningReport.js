/**
 * 学情报告（纯只读聚合）
 *
 * 数据来源全部是本地已有记录：
 * - lessonStats：按日按课的作答/答对计数（60 天），用来算各科正确率趋势
 * - questionStats：题号累计作答/答对，用来聚合知识点掌握
 * - reviewQueue：错题在队次数与间隔复习轨迹，用来补强薄弱判定、统计本周复习量
 * - dailyStats：按日学习量与近 14 天活跃度
 * - kp-index.json：题目 → 知识点标签
 *
 * 不写存储、不发奖励、不改答题/复习/金币/伙伴逻辑。
 */

import { getLocalDateKey } from './localDate'
import { getAnswerStatsInRange, getWeekBounds } from './weeklyTasks'
import { getDailyRangeStats, resolveDailyStats } from './dailyStats'
import { getLessonStatsDays } from './lessonStats'
import { subjectNameOf, knowledgePointsOfTags } from './weakPoints'

const DAY_MS = 24 * 60 * 60 * 1000
// 总答题数低于该值不出报告，避免新用户看到一堆 0 和空图表
export const REPORT_MIN_ATTEMPTS = 10
// 单个知识点至少答过 3 题才判定三档，与掌握度热力同一最小样本
export const KP_MIN_ATTEMPTS = 3
// 热图最多展示的图块数，避免重度用户页面无限拉长
export const KP_MAX_TILES = 60
// 最近两周/四周的滚动窗口：4 周 × 7 天
const TREND_WINDOW_DAYS = 28
const TREND_WEEKS = 4

const SUBJECT_NAMES = {
  history: '历史',
  morality: '道德与法治',
  geography: '地理',
  biology: '生物',
  chemistry: '化学'
}

const TIER_ORDER = { weak: 0, fair: 1, solid: 2 }

export const MASTERY_TIERS = [
  { key: 'weak', label: '薄弱', color: 'var(--c-error-text)', bg: 'var(--c-error-bg)' },
  { key: 'fair', label: '模糊', color: 'var(--c-warning-text)', bg: 'var(--c-warning-bg)' },
  { key: 'solid', label: '掌握', color: 'var(--c-success-text)', bg: 'var(--c-success-bg)' }
]

const WEEK_LABELS = ['3周前', '2周前', '上周', '近7天']

function parseDayKey(key) {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''))
  if (!matched) return null
  return new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]))
}

function shiftDayKey(key, offset) {
  const base = parseDayKey(key)
  if (!base) return ''
  base.setDate(base.getDate() + Number(offset || 0))
  return getLocalDateKey(base)
}

function accuracyOf(correct, attempts) {
  const total = Math.max(0, Number(attempts) || 0)
  const right = Math.min(total, Math.max(0, Number(correct) || 0))
  return total > 0 ? right / total : 0
}

function percentOf(correct, attempts) {
  return Math.round(accuracyOf(correct, attempts) * 100)
}

function emptyWindow() {
  return { attempts: 0, correct: 0 }
}

/**
 * 各科正确率与趋势：按 lessonStats 最近 28 天做 4 个 7 天滚动窗口。
 * - 最近两周 = 近 7 天 + 上周；前两周 = 2 周前 + 3 周前
 * - delta 只在前后两周都有至少 3 题样本时给出，单位是百分点
 */
export function buildSubjectTrends(todayKey) {
  const days = getLessonStatsDays()
  const startKey = shiftDayKey(todayKey, -(TREND_WINDOW_DAYS - 1))
  const buckets = {}
  const overall = Array.from({ length: TREND_WEEKS }, emptyWindow)

  Object.keys(days).forEach((dayKey) => {
    if (dayKey < startKey || dayKey > todayKey) return
    const offset = Math.round((parseDayKey(dayKey) - parseDayKey(startKey)) / DAY_MS)
    if (offset < 0 || offset >= TREND_WINDOW_DAYS) return
    const weekIndex = Math.floor(offset / 7)
    const cells = days[dayKey] || {}
    Object.keys(cells).forEach((lessonKey) => {
      const subject = String(lessonKey).split(':')[0]
      if (!SUBJECT_NAMES[subject]) return
      const cell = cells[lessonKey] || {}
      const attempts = Math.max(0, Number(cell.n) || 0)
      if (!attempts) return
      const correct = Math.min(attempts, Math.max(0, Number(cell.c) || 0))
      if (!buckets[subject]) {
        buckets[subject] = Array.from({ length: TREND_WEEKS }, emptyWindow)
      }
      buckets[subject][weekIndex].attempts += attempts
      buckets[subject][weekIndex].correct += correct
      overall[weekIndex].attempts += attempts
      overall[weekIndex].correct += correct
    })
  })

  const toWindow = (list) => list.reduce((sum, item) => ({
    attempts: sum.attempts + item.attempts,
    correct: sum.correct + item.correct
  }), emptyWindow())

  const subjects = Object.keys(buckets).map((subject) => {
    const weekBuckets = buckets[subject]
    const recent = toWindow(weekBuckets.slice(2, 4))
    const previous = toWindow(weekBuckets.slice(0, 2))
    const recentRate = recent.attempts > 0 ? percentOf(recent.correct, recent.attempts) : null
    const previousRate = previous.attempts > 0 ? percentOf(previous.correct, previous.attempts) : null
    const comparable = recent.attempts >= KP_MIN_ATTEMPTS && previous.attempts >= KP_MIN_ATTEMPTS
    const delta = comparable ? recentRate - previousRate : null
    // 结论句按「最近 7 天 vs 前 7 天」说“这周/上周”，与 2 周窗口分开
    const lastWeek = weekBuckets[3]
    const prevWeek = weekBuckets[2]
    const lastWeekRate = lastWeek.attempts > 0 ? percentOf(lastWeek.correct, lastWeek.attempts) : null
    const prevWeekRate = prevWeek.attempts > 0 ? percentOf(prevWeek.correct, prevWeek.attempts) : null
    const weekDelta = lastWeek.attempts >= KP_MIN_ATTEMPTS && prevWeek.attempts >= KP_MIN_ATTEMPTS
      ? lastWeekRate - prevWeekRate
      : null
    let deltaText = '暂无可比数据'
    let deltaClass = 'flat'
    if (delta !== null) {
      if (delta > 0) { deltaText = `↑ ${delta}%`; deltaClass = 'up' }
      else if (delta < 0) { deltaText = `↓ ${Math.abs(delta)}%`; deltaClass = 'down' }
      else deltaText = '→ 持平'
    }
    const rateList = weekBuckets.map(item => (item.attempts > 0 ? percentOf(item.correct, item.attempts) : null))
    const validRates = rateList.filter(rate => rate !== null)
    let scaleMin = validRates.length ? Math.min(...validRates) : 0
    let scaleMax = validRates.length ? Math.max(...validRates) : 100
    scaleMin = Math.max(0, scaleMin - 4)
    scaleMax = Math.min(100, scaleMax + 4)
    if (scaleMax - scaleMin < 8) scaleMax = Math.min(100, scaleMin + 8)
    return {
      subject,
      subjectName: subjectNameOf(subject),
      recent,
      previous,
      recentRate,
      previousRate,
      delta,
      weekDelta,
      lastWeekRate,
      prevWeekRate,
      deltaText,
      deltaClass,
      total: weekBuckets.reduce((sum, item) => sum + item.attempts, 0),
      weeks: weekBuckets.map((item, index) => {
        const rate = rateList[index]
        // 柱高按该科四周的相对变化放大，避免 60% 和 68% 在整高图里几乎一样
        let height = 6
        if (rate !== null) {
          height = scaleMax === scaleMin
            ? 58
            : 22 + Math.round(((rate - scaleMin) / (scaleMax - scaleMin)) * 78)
        }
        return {
          label: WEEK_LABELS[index],
          attempts: item.attempts,
          correct: item.correct,
          accuracy: rate,
          hasData: item.attempts > 0,
          height: Math.max(8, Math.min(100, height))
        }
      })
    }
  }).filter(item => item.total > 0)

  subjects.sort((a, b) => b.recent.attempts - a.recent.attempts || a.subject.localeCompare(b.subject))
  const recentAll = toWindow(overall.slice(2, 4))
  const previousAll = toWindow(overall.slice(0, 2))
  return {
    subjects,
    overall: {
      recent: recentAll,
      previous: previousAll,
      recentRate: recentAll.attempts > 0 ? percentOf(recentAll.correct, recentAll.attempts) : null,
      previousRate: previousAll.attempts > 0 ? percentOf(previousAll.correct, previousAll.attempts) : null
    }
  }
}

/**
 * 知识点掌握热图：questionStats 按知识点聚合，reviewQueue 补在队错题数。
 * 三档判定（与「薄弱点重练」的错误率口径兼容，但用正确率表达）：
 * - 薄弱：正确率 < 60%，或该知识点仍有 ≥3 道未毕业错题在队
 * - 模糊：60% ≤ 正确率 < 85%，或正确率 ≥85% 但仍有 1-2 道在队错题
 * - 掌握：正确率 ≥ 85% 且没有未毕业错题在队
 * 作答不足 3 题的知识点不判定，避免 1 题定生死。
 */
export function buildKpMastery(index, store) {
  if (!index || !Array.isArray(index.items)) {
    return { error: true, all: [], shown: [], tierCounts: { weak: 0, fair: 0, solid: 0 }, truncated: false }
  }
  const stats = (store && store.questionStats) || {}
  const labels = index.labels || []
  const byQid = new Map()
  index.items.forEach((item) => {
    if (item && item.qid) byQid.set(item.qid, item)
  })

  // 在队未毕业的错题：按题号累计，补强「错题还堆着」的硬信号
  const dueByQid = new Map()
  const queueItems = (store && store.reviewQueue && store.reviewQueue.items) || {}
  Object.keys(queueItems).forEach((key) => {
    const entry = queueItems[key]
    if (!entry || entry.g === 1) return
    if ((Number(entry.w) || 0) <= 0) return
    dueByQid.set(entry.q, (dueByQid.get(entry.q) || 0) + 1)
  })

  const map = new Map()
  Object.keys(stats).forEach((qid) => {
    const item = byQid.get(qid)
    if (!item) return
    const raw = stats[qid] || {}
    const attempts = Math.max(0, Number(raw.count) || 0)
    if (!attempts) return
    const correct = Math.min(attempts, Math.max(0, Number(raw.correct) || 0))
    const dueN = dueByQid.get(qid) || 0
    knowledgePointsOfTags(labels, item.tags).forEach((label) => {
      const key = `${item.subject}|${label}`
      let agg = map.get(key)
      if (!agg) {
        agg = {
          key,
          subject: item.subject,
          subjectName: subjectNameOf(item.subject),
          label,
          attempts: 0,
          correct: 0,
          dueN: 0,
          volumes: new Set()
        }
        map.set(key, agg)
      }
      agg.attempts += attempts
      agg.correct += correct
      agg.dueN += dueN
      if (item.volume) agg.volumes.add(item.volume)
    })
  })

  const all = [...map.values()]
    .filter(item => item.attempts >= KP_MIN_ATTEMPTS)
    .map((item) => {
      const rate = accuracyOf(item.correct, item.attempts)
      let tier = 'fair'
      if (item.dueN >= 3 || rate < 0.6) tier = 'weak'
      else if (rate >= 0.85 && item.dueN === 0) tier = 'solid'
      return {
        ...item,
        volumes: [...item.volumes],
        accuracy: Math.round(rate * 100),
        tier
      }
    })

  const tierCounts = { weak: 0, fair: 0, solid: 0 }
  all.forEach((item) => { tierCounts[item.tier] += 1 })

  all.sort((a, b) => {
    const tierDiff = TIER_ORDER[a.tier] - TIER_ORDER[b.tier]
    if (tierDiff) return tierDiff
    // 薄弱档优先展示 "3 道以上未毕业错题" 的硬信号，再按正确率
    if (a.tier === 'weak') {
      const hardDiff = (a.dueN >= 3 ? 0 : 1) - (b.dueN >= 3 ? 0 : 1)
      if (hardDiff) return hardDiff
    }
    return (a.accuracy - b.accuracy) ||
      (b.dueN - a.dueN) ||
      (b.attempts - a.attempts) ||
      a.subject.localeCompare(b.subject) ||
      a.label.localeCompare(b.label)
  })

  return {
    error: false,
    all,
    shown: all.slice(0, KP_MAX_TILES),
    tierCounts,
    truncated: all.length > KP_MAX_TILES
  }
}

// 本周复习作答：复习队列的轨迹里按日期计数（原题与变式各算一次）
function countReviewAnswersThisWeek(store, weekStartKey, todayKey) {
  const items = (store && store.reviewQueue && store.reviewQueue.items) || {}
  let count = 0
  Object.keys(items).forEach((key) => {
    const trace = items[key] && items[key].h
    if (!Array.isArray(trace)) return
    trace.forEach((item) => {
      if (!item || typeof item.d !== 'string') return
      if (item.d >= weekStartKey && item.d <= todayKey) count += 1
    })
  })
  return count
}

/**
 * 学习量：本周做题数（与周常同源）、本周复习数、连续学习天数，以及近 14 天活跃柱。
 */
export function buildVolume(store, userStore, todayKey) {
  const bounds = getWeekBounds(parseDayKey(todayKey) || new Date())
  const weekStartKey = getLocalDateKey(bounds.start)
  const range = getAnswerStatsInRange(store, bounds.start, bounds.end)
  const reviewed = countReviewAnswersThisWeek(store, weekStartKey, todayKey)
  // 连续天数与首页同源：游戏层的 streakDays 才是签到连续天数
  const streak = Math.max(
    Math.max(0, Number(store && store.streakDays) || 0),
    Math.max(0, Number(userStore && userStore.streakDays) || 0)
  )

  const daily = resolveDailyStats(store)
  const bars = []
  for (let i = 13; i >= 0; i -= 1) {
    const dayKey = shiftDayKey(todayKey, -i)
    const date = parseDayKey(dayKey)
    const start = date ? date.getTime() : 0
    const row = start ? getDailyRangeStats(daily, start, start + DAY_MS) : { answered: 0 }
    bars.push({
      key: dayKey,
      label: date ? `${date.getMonth() + 1}/${date.getDate()}` : '',
      answered: Math.max(0, Number(row.answered) || 0)
    })
  }
  const max = Math.max(1, ...bars.map(item => item.answered))
  bars.forEach((item) => {
    item.height = item.answered > 0 ? Math.max(10, Math.round((item.answered / max) * 100)) : 4
  })

  return {
    answered: Math.max(0, Number(range.answered) || 0),
    reviewed,
    streak,
    activeDays: Math.max(0, Number(range.activeDays) || 0),
    bars
  }
}

function countQuestionAttempts(store, userStore) {
  const stats = (store && store.questionStats) || {}
  let total = 0
  Object.keys(stats).forEach((qid) => {
    total += Math.max(0, Number(stats[qid] && stats[qid].count) || 0)
  })
  return Math.max(total, Math.max(0, Number(userStore && userStore.totalAnswered) || 0))
}

/**
 * 一句话结论：
 * - 优先说最近 7 天相对前 7 天提升最明显的学科（≥3 个百分点才说“高了”）；
 *   没有提升再说下降最明显的学科；都没有可比数据时给本周正确率。
 * - 后半句接最低正确率/最多在队错题的薄弱知识点；没有薄弱点则鼓励保持。
 */
export function buildConclusion(trends, kp) {
  const subjects = (trends && trends.subjects) || []
  // 结论句按最近 7 天 vs 前 7 天，避免把两周窗口说成“这周”
  const withDelta = subjects.filter(item => item.weekDelta !== null)
  const improved = withDelta.filter(item => item.weekDelta >= 3).sort((a, b) => b.weekDelta - a.weekDelta)[0]
  const declined = withDelta.filter(item => item.weekDelta <= -3).sort((a, b) => a.weekDelta - b.weekDelta)[0]

  let head = ''
  if (improved) {
    head = `这周${improved.subjectName}正确率比上周高了 ${improved.weekDelta}%`
  } else if (declined) {
    head = `这周${declined.subjectName}正确率比上周低了 ${Math.abs(declined.weekDelta)}%`
  } else if (subjects.length) {
    const top = subjects.slice().sort((a, b) => b.recent.attempts - a.recent.attempts)[0]
    const rate = top.recent.attempts > 0 ? percentOf(top.recent.correct, top.recent.attempts) : 0
    head = `这周${top.subjectName}正确率 ${rate}%`
  } else {
    head = '这周还没有新的作答'
  }

  const weak = (kp && kp.all ? kp.all : [])
    .filter(item => item.tier === 'weak')
    .sort((a, b) => (
      ((a.dueN >= 3 ? 0 : 1) - (b.dueN >= 3 ? 0 : 1)) ||
      (a.accuracy - b.accuracy) ||
      (b.dueN - a.dueN) ||
      (b.attempts - a.attempts)
    ))[0]
  if (weak) {
    return `${head}，但${weak.subjectName}的「${weak.label}」还是薄弱，建议先练这一块。`
  }
  const solid = (kp && kp.all ? kp.all : []).filter(item => item.tier === 'solid').length
  if (solid >= 3) return `${head}，暂时没有明显薄弱点，保持这个节奏。`
  return `${head}，多练几组就能看出更清楚的薄弱点。`
}

/**
 * 报告总入口：返回页面直接可渲染的结构。
 * index 为 loadKpIndex() 的结果；索引加载失败时传 null，热图区单独降级。
 */
export function buildLearningReport(store, userStore, index, todayKey) {
  const trends = buildSubjectTrends(todayKey)
  const volume = buildVolume(store, userStore, todayKey)
  const kp = buildKpMastery(index, store)
  const totalAttempts = countQuestionAttempts(store, userStore)
  const enough = totalAttempts >= REPORT_MIN_ATTEMPTS
  return {
    enough,
    totalAttempts,
    needMore: Math.max(0, REPORT_MIN_ATTEMPTS - totalAttempts),
    todayKey,
    volume,
    subjects: trends.subjects,
    overall: trends.overall,
    kp,
    conclusion: enough ? buildConclusion(trends, kp) : ''
  }
}
