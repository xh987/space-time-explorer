/**
 * 最小验证埋点（只写本地，不进云同步，不改版本号）
 * 键：ste_metrics_v1
 * 结构：{ v, createdAt, days: { 'YYYY-MM-DD': { visits, firstAt, lastAt, activeSec, answered, wrong, d } } }
 * d = 1 表示该日数据由旧存档回算（派生），导出时显式标记。
 * activeSec 只在实际前台可见时累加：切后台、锁屏、页面隐藏都停表。
 */
import { storage } from './cloudbase'
import { getLocalDateKey } from './dailyQuiz'

export const METRICS_KEY = 'ste_metrics_v1'

export const METRICS_RULES = {
  maxDays: 60,          // 只保留最近 60 天
  minSample: 3,         // 次日回访率：日级事件，3 个访问日即可出数
  minRepeatSample: 5,   // 错题重犯率：题目级比例，3 题里 2 题就是 67%，需 5 题起
  flushMs: 15000        // 前台计时每 15 秒落一次盘，崩溃最多丢 15 秒
}

function blankDay() {
  return { visits: 0, firstAt: 0, lastAt: 0, activeSec: 0, answered: 0, wrong: 0 }
}

function emptyState() {
  return { v: 1, createdAt: Date.now(), days: {} }
}

// 累计答题/答对：日数据只留最近 60 天，这里单独维护不受截断影响的累计值。
// 老档首次写入时用「现有日数据」或 user store 的累计值播种，避免显示回退。
function seedAnswerTotals(state, baseAnswered = 0, baseCorrect = 0) {
  if (typeof state.answeredAll === 'number' && typeof state.correctAll === 'number') return
  let answered = 0
  let correct = 0
  Object.keys(state.days || {}).forEach((key) => {
    const day = state.days[key] || {}
    const a = Math.max(0, Number(day.answered) || 0)
    const w = Math.max(0, Number(day.wrong) || 0)
    answered += a
    correct += Math.max(0, a - w)
  })
  state.answeredAll = Math.max(answered, Math.max(0, Number(baseAnswered) || 0))
  state.correctAll = Math.max(correct, Math.max(0, Number(baseCorrect) || 0))
}

function readState() {
  try {
    const raw = storage.getItem(METRICS_KEY)
    if (!raw) return null
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object') return null
    if (!parsed.days || typeof parsed.days !== 'object') parsed.days = {}
    if (!parsed.v) parsed.v = 1
    return parsed
  } catch (e) {
    return null
  }
}

// 未来日键先丢弃再截断：否则 2030 这类键会挤掉真实最近 60 天
function trimDays(days) {
  const todayKey = getLocalDateKey()
  Object.keys(days).forEach((key) => {
    if (key > todayKey) delete days[key]
  })
  const keys = Object.keys(days).sort()
  const extra = keys.length - METRICS_RULES.maxDays
  for (let i = 0; i < extra; i++) delete days[keys[i]]
  return days
}

function writeState(state) {
  try {
    trimDays(state.days)
    storage.setItem(METRICS_KEY, JSON.stringify(state))
  } catch (e) {
    /* 指标写失败不影响主流程 */
  }
}

function dayOf(state, key) {
  if (!state.days[key]) state.days[key] = blankDay()
  return state.days[key]
}

/**
 * 旧存档回算：没有任何实时日期时，用 answerHistory 生成近似日数据并标 d=1。
 * 只跑一次（一旦有了 days 就不再覆盖）。
 */
export function initMetrics(store, userStore) {
  const state = readState() || emptyState()
  const hasDays = Object.keys(state.days).length > 0
  const hadTotals = typeof state.answeredAll === 'number' && typeof state.correctAll === 'number'
  if (!hasDays) {
    const history = Array.isArray(store && store.answerHistory) ? store.answerHistory : []
    for (const item of history) {
      if (!item || !item.timestamp) continue
      const key = getLocalDateKey(item.timestamp)
      if (!key) continue
      const day = dayOf(state, key)
      day.d = 1
      day.answered += 1
      if (!item.isCorrect) day.wrong += 1
      if (!day.lastAt) day.lastAt = item.timestamp
      if (!day.firstAt) day.firstAt = item.timestamp
    }
  }
  seedAnswerTotals(state, userStore && userStore.totalAnswered, userStore && userStore.totalCorrect)
  if (!hasDays || !hadTotals) writeState(state)
  return state
}

// 多标签写入：每笔写入带版本号与写入令牌，写后回读校验；
// 被其他标签覆盖时基于最新状态重放本次增量，避免后写覆盖先写。
const TAB_ID = 't_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
let writeSeq = 0

function commit(fn) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const state = readState() || emptyState()
    fn(state)
    state.rev = (Number(state.rev) || 0) + 1
    const token = TAB_ID + ':' + (++writeSeq)
    state.w = token
    writeState(state)
    const back = readState()
    if (!back) continue
    if (back.w === token) return back
    // 版本号已高于本次写入：说明另一标签是在本次结果之上继续累加，本次增量已保留，不能重放
    if ((Number(back.rev) || 0) > state.rev) return back
    // 否则本次写入被覆盖：基于最新状态重放增量
  }
  return readState() || emptyState()
}

function mutate(fn) {
  return commit(fn)
}

// 一次「打开应用」记一次访问；同一自然日内多次进入累加
export function recordVisit() {
  const now = Date.now()
  const key = getLocalDateKey(now)
  return mutate((state) => {
    const day = dayOf(state, key)
    day.visits += 1
    if (!day.firstAt) day.firstAt = now
    day.lastAt = now
  })
}

// 每答一题调一次：按自然日累计答题数与错题数，并累加不受 60 天截断影响的累计值
export function recordAnswerMetric(isCorrect) {
  const key = getLocalDateKey()
  return mutate((state) => {
    seedAnswerTotals(state)
    const day = dayOf(state, key)
    day.answered += 1
    if (!isCorrect) day.wrong += 1
    state.answeredAll = Math.max(0, Number(state.answeredAll) || 0) + 1
    if (isCorrect) state.correctAll = Math.max(0, Number(state.correctAll) || 0) + 1
  })
}

// 累计答题/答对（含小卷、冲刺、挑战等所有走 recordAnswerMetric 的路径）
// 累计答题/答对的唯一取值口径：user 累计与 metrics 汇总取较大值。
// 首页、个人页、成就都读这一个函数，保证三处数字一致；取大不会把同一题重复累加。
// 老档 metrics 没有累计字段时用 user 值播种，升级后显示的数字不会变小。
// 剩余差异（按要求不改造写入路径）：
// - 挑战关只写 metrics，不写 user.totalAnswered；
// - 冲刺赛与同局重答只写 user，不写 metrics；
// 因此两侧只能保证「不低于任一侧」，无法逐题严格相等，差额随这些模式的使用量累积。
export function getUnifiedAnswerTotals(user) {
  const state = readState() || emptyState()
  seedAnswerTotals(state, user && user.totalAnswered, user && user.totalCorrect)
  return {
    answered: Math.max(Math.max(0, Number(user && user.totalAnswered) || 0), Math.max(0, Number(state.answeredAll) || 0)),
    correct: Math.max(Math.max(0, Number(user && user.totalCorrect) || 0), Math.max(0, Number(state.correctAll) || 0))
  }
}

export function getAnswerTotals() {
  const state = readState() || emptyState()
  seedAnswerTotals(state)
  return {
    answered: Math.max(0, Number(state.answeredAll) || 0),
    correct: Math.max(0, Number(state.correctAll) || 0)
  }
}

// ==================== 前台可见计时 ====================
let activeStart = 0
let flushTimer = null

function addActiveSec(sec) {
  const key = getLocalDateKey()
  mutate((state) => {
    const day = dayOf(state, key)
    day.activeSec += sec
    if (!day.lastAt) day.lastAt = Date.now()
  })
}

function flushActive() {
  if (!activeStart) return
  const now = Date.now()
  const sec = Math.floor((now - activeStart) / 1000)
  if (sec <= 0) return
  activeStart = now
  addActiveSec(sec)
}

export function startActiveClock() {
  if (activeStart) return
  activeStart = Date.now()
  if (!flushTimer && typeof setInterval === 'function') {
    flushTimer = setInterval(flushActive, METRICS_RULES.flushMs)
  }
}

export function stopActiveClock() {
  if (!activeStart) return
  const now = Date.now()
  const sec = Math.round((now - activeStart) / 1000)
  activeStart = 0
  if (flushTimer) {
    clearInterval(flushTimer)
    flushTimer = null
  }
  if (sec > 0) addActiveSec(sec)
}

// 当前是否在计时（验收用）
export function isActiveClockRunning() {
  return activeStart > 0
}

let detachVisibility = null

// H5：页面隐藏（切标签/最小化/锁屏）立即停表，回到前台再开表
export function attachVisibilityClock() {
  if (detachVisibility) return detachVisibility
  if (typeof document === 'undefined' || typeof window === 'undefined') return null
  const onVisibility = () => {
    if (document.visibilityState === 'visible') startActiveClock()
    else stopActiveClock()
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', stopActiveClock)
  detachVisibility = () => {
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', stopActiveClock)
    detachVisibility = null
  }
  return detachVisibility
}

// App 生命周期入口：onShow 记访问并开表，onHide 停表
export function onAppShow() {
  recordVisit()
  attachVisibilityClock()
  if (typeof document === 'undefined' || document.visibilityState === 'visible') startActiveClock()
}

export function onAppHide() {
  stopActiveClock()
}

// ==================== 汇总与导出 ====================
function nextDayKey(key) {
  const parts = key.split('-').map(Number)
  const d = new Date(parts[0], parts[1] - 1, parts[2] + 1)
  return getLocalDateKey(d)
}

export function getMetricsSummary(store) {
  // 先落一次盘：界面与导出都按最新秒数读，避免显示值比实际少最多 15 秒
  flushActive()
  const state = readState() || emptyState()
  const days = state.days
  const todayKey = getLocalDateKey()
  // 读侧同样丢弃未来日键并截到 60 天：老存档可能已经写入，不能等下次写入才清
  const keys = Object.keys(days).filter((key) => key <= todayKey).sort().slice(-METRICS_RULES.maxDays)

  let activeToday = 0
  let activeTotal = 0
  let answered = 0
  let wrong = 0
  let derivedDays = 0
  let derivedAnswered = 0
  let derivedWrong = 0

  for (const key of keys) {
    const day = days[key] || {}
    const sec = Number(day.activeSec) || 0
    const answeredN = Number(day.answered) || 0
    const wrongN = Number(day.wrong) || 0
    activeTotal += sec
    answered += answeredN
    wrong += wrongN
    if (key === todayKey) activeToday = sec
    if (day.d) {
      derivedDays += 1
      derivedAnswered += answeredN
      derivedWrong += wrongN
    }
  }

  // 次日回访：按「有答题记录的日期」算，只答题不访问的次日不算回访；
  // 取最近 14 个答题日，相邻两天都有答题即算一次回访
  const studyKeys = keys.filter((k) => Number(days[k].answered) > 0).slice(-14)
  let returnDays = 0
  for (let i = 0; i < studyKeys.length - 1; i++) {
    const next = days[nextDayKey(studyKeys[i])]
    if (next && Number(next.answered) > 0) returnDays += 1
  }
  const returnSample = studyKeys.length
  const nextDayRate = returnSample >= METRICS_RULES.minSample
    ? Math.round((returnDays / (returnSample - 1)) * 100)
    : null

  // 错题重犯：两次错答必须落在不同自然日才计；同一天错两次不算重犯
  const wrongList = Array.isArray(store && store.wrongQuestions) ? store.wrongQuestions : []
  const repeatTotal = wrongList.filter((q) => {
    if (Number(q && q.wrongCount) < 2) return false
    const first = Number(q && q.firstWrongTime) || 0
    const last = Number(q && q.lastWrongTime) || 0
    if (!first || !last) return false
    return getLocalDateKey(first) !== getLocalDateKey(last)
  }).length
  const repeatRate = wrongList.length >= METRICS_RULES.minRepeatSample
    ? Math.round((repeatTotal / wrongList.length) * 100)
    : null

  const visitKeys = keys.filter((k) => Number(days[k].visits) > 0)
  const avgActive = visitKeys.length ? Math.round(activeTotal / visitKeys.length) : 0

  return {
    from: keys[0] || '',
    to: keys[keys.length - 1] || '',
    days: keys.length,
    visitDays: visitKeys.length,
    nextDayRate,
    activeToday,
    activeTotal,
    avgActive,
    answered,
    wrong,
    repeatTotal,
    repeatRate,
    wrongTotal: wrongList.length,
    derivedDays,
    derivedAnswered,
    derivedWrong
  }
}

// 只读日数据（供周报快照取 60 天汇总，不触发任何写入）
export function getMetricsDays() {
  const state = readState()
  if (!state) return []
  const todayKey = getLocalDateKey()
  return Object.keys(state.days)
    .filter((key) => key <= todayKey)
    .sort()
    .slice(-METRICS_RULES.maxDays)
    .map((key) => ({ key, ...state.days[key] }))
}

// 区间按日汇总（右开区间，时间戳入参）：周报等「按日计数」的唯一入口
export function getMetricDayStats(startTs, endTs, dayList) {
  const startKey = getLocalDateKey(startTs)
  const endKey = getLocalDateKey(endTs - 1)
  const list = Array.isArray(dayList) ? dayList : getMetricsDays()
  let answered = 0
  let correct = 0
  let days = 0
  for (const item of list) {
    if (!item || !item.key || item.key < startKey || item.key > endKey) continue
    const a = Number(item.answered) || 0
    const w = Number(item.wrong) || 0
    if (a > 0) days += 1
    answered += a
    correct += Math.max(0, a - w)
  }
  return { answered, correct, days }
}

/**
 * 周报读侧合并：metrics 只从某个版本开始记，旧存档会出现「只有今天几条」。
 * 同一自然日取 metrics 与 answerHistory 中较大的答题数，缺 metrics 的日期用历史补，
 * 既不会因历史被截断少算，也不会把同一天的题重复计两次。
 */
export function getMergedDayStats(startTs, endTs, dayList, answerHistory) {
  const startKey = getLocalDateKey(startTs)
  const endKey = getLocalDateKey(endTs - 1)
  const rows = new Map()
  const list = Array.isArray(dayList) ? dayList : []
  for (const item of list) {
    if (!item || !item.key || item.key < startKey || item.key > endKey) continue
    const answered = Number(item.answered) || 0
    if (answered > 0) rows.set(item.key, { metricsAnswered: answered, metricsWrong: Number(item.wrong) || 0 })
  }
  const history = Array.isArray(answerHistory) ? answerHistory : []
  for (const entry of history) {
    if (!entry || typeof entry.timestamp !== 'number') continue
    const key = getLocalDateKey(entry.timestamp)
    if (!key || key < startKey || key > endKey) continue
    const row = rows.get(key) || { metricsAnswered: 0, metricsWrong: 0 }
    row.historyAnswered = (row.historyAnswered || 0) + 1
    if (!entry.isCorrect) row.historyWrong = (row.historyWrong || 0) + 1
    rows.set(key, row)
  }
  let answered = 0
  let correct = 0
  const keys = []
  rows.forEach((row, key) => {
    const useHistory = (row.historyAnswered || 0) > (row.metricsAnswered || 0)
    const a = useHistory ? row.historyAnswered : row.metricsAnswered
    const w = useHistory ? (row.historyWrong || 0) : row.metricsWrong
    if (a <= 0) return
    keys.push(key)
    answered += a
    correct += Math.max(0, a - w)
  })
  return { answered, correct, days: keys.length, keys }
}

// 剪贴板导出：不带单日明细，只给汇总 + 派生标记
export function buildMetricsExport(store) {
  const s = getMetricsSummary(store)
  return {
    v: 1,
    at: new Date().toISOString(),
    range: s.days > 0 ? { from: s.from, to: s.to, days: s.days } : null,
    visit: { days: s.visitDays, nextDayReturnRate: s.nextDayRate },
    active: { totalSec: s.activeTotal, todaySec: s.activeToday, avgSecPerVisitDay: s.avgActive },
    answer: { total: s.answered, wrong: s.wrong },
    repeat: { wrongTotal: s.wrongTotal, repeatTotal: s.repeatTotal, rate: s.repeatRate },
    derived: {
      present: s.derivedDays > 0,
      days: s.derivedDays,
      answered: s.derivedAnswered,
      wrong: s.derivedWrong
    }
  }
}

export function formatSec(sec) {
  const n = Math.max(0, Math.round(Number(sec) || 0))
  if (n < 60) return n + ' 秒'
  const m = Math.floor(n / 60)
  const s = n % 60
  if (m < 60) return s ? `${m} 分 ${s} 秒` : `${m} 分`
  const h = Math.floor(m / 60)
  return `${h} 时 ${m % 60} 分`
}
