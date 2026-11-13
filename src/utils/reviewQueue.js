/**
 * 间隔重复排程（纯本地，四档分盒）
 * 1 / 3 / 7 / 15 天；答对升档、答错回档 0；最高档连对两次出队。
 * 队列随 game 层持久化与云同步，不额外请求、不引入依赖。
 */

export const REVIEW_BOX_DAYS = [1, 3, 7, 15]
export const REVIEW_MAX_BOX = 3
export const REVIEW_GRADUATE_PASS = 2
export const REVIEW_SESSION_LIMIT = 20
export const REVIEW_TOMBSTONE_DAYS = 90
export const REVIEW_VERSION = 1

// 错题重练卷：20 题 / 10 分钟，不足 8 题不组卷；快照键固定单卷
export const RETRY_SIZE = 20
export const RETRY_SECONDS = 600
export const RETRY_MIN_SIZE = 8
export const RETRY_SESSION_KEY = 'retry:paper'
// 错题卷口径：任意档连对 2 次即出队（与 applyReviewAnswer 的最高档出队不同）
export const RETRY_GRADUATE_PASS = 2

const DAY_MS = 24 * 60 * 60 * 1000

function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

// 本地日期键，与 dailyQuiz.getLocalDateKey 同口径（不依赖 UTC）
function dateKeyOf(value) {
  const d = value === undefined || value === null ? new Date() : new Date(value)
  if (isNaN(d.getTime())) return ''
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(dateStr, days) {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''))
  if (!matched) return ''
  const d = new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]))
  if (isNaN(d.getTime())) return ''
  d.setDate(d.getDate() + Number(days || 0))
  return dateKeyOf(d)
}

function isDateStr(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

// 与门禁 R11 同口径：去掉空白、标点、符号，保留中英文与数字
export function normalizeReviewStem(text) {
  return String(text || '').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase()
}

export function getQuestionAnswerText(question) {
  const q = question || {}
  if (typeof q.answerText === 'string' && q.answerText) return q.answerText
  if (q.type === 'judge') return q.answer ? '正确' : '错误'
  if (q.type === 'choice' && Array.isArray(q.options) && q.options[q.answer] !== undefined) {
    return String(q.options[q.answer])
  }
  if (Array.isArray(q.answer)) return q.answer.join('/')
  return q.answer === undefined || q.answer === null ? '' : String(q.answer)
}

function hashString(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

/**
 * 去重键：归一化题干 + 正确答案。
 * 题干相同但答案不同的题（R11 冲突组）不会被合并。
 */
export function makeReviewKey(question) {
  const stem = normalizeReviewStem((question && question.content) || '')
  const answer = normalizeReviewStem(getQuestionAnswerText(question))
  return hashString(stem + '|' + answer) + ':' + stem.length
}

function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null
  const q = typeof raw.q === 'string' ? raw.q : ''
  if (!q) return null
  const b = clampInt(raw.b, 0, REVIEW_MAX_BOX, 0)
  const p = clampInt(raw.p, 0, REVIEW_GRADUATE_PASS, 0)
  const t = Math.max(0, Number(raw.t) || 0)
  const g = raw.g === true || raw.g === 1 ? 1 : 0
  const d = isDateStr(raw.d) ? raw.d : ''
  return { q, b, d, p, t, g }
}

/**
 * 归一化队列：老存档缺字段补空队列；非法条目丢弃；过期出队墓碑清理。
 */
export function normalizeReviewQueue(value, now = Date.now()) {
  const src = value && typeof value === 'object' ? value : {}
  const items = {}
  const rawItems = src.items && typeof src.items === 'object' ? src.items : {}
  Object.keys(rawItems).forEach((key) => {
    const entry = normalizeEntry(rawItems[key])
    if (!entry) return
    if (entry.g && now - entry.t > REVIEW_TOMBSTONE_DAYS * DAY_MS) return
    items[key] = entry
  })
  return { v: REVIEW_VERSION, items }
}

/**
 * 当前队列中已毕业（g=1）的题数。
 * 仅用于老存档初始化 reviewGraduatedTotal，不改变队列本身。
 */
export function countReviewGraduates(value, now = Date.now()) {
  const items = normalizeReviewQueue(value, now).items
  return Object.keys(items).filter(key => items[key] && items[key].g === 1).length
}

function compareEntry(a, b) {
  if (!a) return b
  if (!b) return a
  if (a.t !== b.t) return a.t > b.t ? a : b
  if (a.b !== b.b) return a.b > b.b ? a : b
  if (a.p !== b.p) return a.p > b.p ? a : b
  return a.d >= b.d ? a : b
}

/**
 * 云同步/导入合并：按键取并集，同键取最近作答的一条。
 */
export function mergeReviewQueue(base, local, remote, now = Date.now()) {
  const b = normalizeReviewQueue(base, now).items
  const l = normalizeReviewQueue(local, now).items
  const r = normalizeReviewQueue(remote, now).items
  const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])
  const items = {}
  keys.forEach((key) => {
    const picked = compareEntry(compareEntry(b[key], l[key]), r[key])
    if (picked) items[key] = { ...picked }
  })
  return { v: REVIEW_VERSION, items }
}

/**
 * 作答后更新排程。
 * - 首次作答：答错档 0（+1 天），答对档 1（+3 天）。
 * - 再次作答：答对升档、答错回档 0；最高档连对两次标记出队。
 * - 同一天重复答对只更新最近时间，不变档（避免重打关卡刷进度）；答错不受同日限制。
 * @returns {{ queue: Object, key: string, graduated: boolean }}
 */
export function applyReviewAnswer(queue, question, isCorrect, today, now = Date.now()) {
  const norm = normalizeReviewQueue(queue, now)
  if (!question || !question.id) return { queue: norm, key: '', graduated: false }
  const key = makeReviewKey(question)
  const prev = norm.items[key]
  const todayKey = today || dateKeyOf(now)

  let next
  const sameDay = !!(prev && !prev.g && dateKeyOf(prev.t) === todayKey)
  if (sameDay && isCorrect) {
    // 同一天重复答对只更新最近时间，不变档（避免重打关卡刷进度）
    next = { ...prev, q: question.id, t: now }
  } else if (sameDay) {
    // 同一天答错照常退档：回档 0、次日到期、连对清零
    next = { q: question.id, b: 0, d: addDays(todayKey, REVIEW_BOX_DAYS[0]), p: 0, t: now, g: 0 }
  } else if (!prev) {
    const box = isCorrect ? 1 : 0
    next = { q: question.id, b: box, d: addDays(todayKey, REVIEW_BOX_DAYS[box]), p: 0, t: now, g: 0 }
  } else if (prev.g) {
    // 已出队：答对保持已掌握；再次答错才重新入队，避免重打关卡把已掌握题拉回队列
    if (isCorrect) {
      next = { ...prev, q: question.id, t: now }
    } else {
      next = { q: question.id, b: 0, d: addDays(todayKey, REVIEW_BOX_DAYS[0]), p: 0, t: now, g: 0 }
    }
  } else if (isCorrect) {
    const box = Math.min(REVIEW_MAX_BOX, prev.b + 1)
    const pass = box === REVIEW_MAX_BOX ? prev.p + 1 : 0
    const graduated = pass >= REVIEW_GRADUATE_PASS
    next = {
      q: question.id,
      b: box,
      d: graduated ? '' : addDays(todayKey, REVIEW_BOX_DAYS[box]),
      p: Math.min(REVIEW_GRADUATE_PASS, pass),
      t: now,
      g: graduated ? 1 : 0
    }
  } else {
    // 答错一律回档 0、次日到期、连对清零（不存在「只退一档」）
    next = { q: question.id, b: 0, d: addDays(todayKey, REVIEW_BOX_DAYS[0]), p: 0, t: now, g: 0 }
  }

  norm.items[key] = next
  return { queue: norm, key, graduated: next.g === 1 }
}

/**
 * 错题重练卷排程（独立规则，不与 applyReviewAnswer 互相改写）
 * - 答对：升一档，连对计数 +1；任意档连对 2 次即出队。
 * - 答错：重置到档 0（今天 +1 天），连对计数归零。
 * - 已出队的题答错会重新入队；答对保持已掌握。
 * - 同一天重复做卷照常升档：错题卷本身就是重做，不做「同日不变档」限制。
 * @returns {{ queue: Object, key: string, graduated: boolean }}
 */
export function applyRetryAnswer(queue, question, isCorrect, today, now = Date.now()) {
  const norm = normalizeReviewQueue(queue, now)
  if (!question || !question.id) return { queue: norm, key: '', graduated: false }
  const key = makeReviewKey(question)
  const prev = norm.items[key]
  const todayKey = today || dateKeyOf(now)

  let next
  if (prev && prev.g) {
    // 已出队：答错才重新入队，答对保持已掌握
    next = isCorrect
      ? { ...prev, q: question.id, t: now }
      : { q: question.id, b: 0, d: addDays(todayKey, REVIEW_BOX_DAYS[0]), p: 0, t: now, g: 0 }
  } else if (isCorrect) {
    const box = Math.min(REVIEW_MAX_BOX, prev ? prev.b + 1 : 1)
    const pass = (prev ? prev.p : 0) + 1
    const graduated = pass >= RETRY_GRADUATE_PASS
    next = {
      q: question.id,
      b: box,
      d: graduated ? '' : addDays(todayKey, REVIEW_BOX_DAYS[box]),
      p: Math.min(RETRY_GRADUATE_PASS, pass),
      t: now,
      g: graduated ? 1 : 0
    }
  } else {
    next = { q: question.id, b: 0, d: addDays(todayKey, REVIEW_BOX_DAYS[0]), p: 0, t: now, g: 0 }
  }

  norm.items[key] = next
  return { queue: norm, key, graduated: next.g === 1 }
}

/**
 * 到期条目：只取 due <= today 的，按到期日、最近作答升序；默认上限 20。
 */
export function getDueReviewItems(queue, today, limit = REVIEW_SESSION_LIMIT) {
  const norm = normalizeReviewQueue(queue)
  const todayKey = today || dateKeyOf(Date.now())
  const list = Object.keys(norm.items)
    .map((key) => ({ key, ...norm.items[key] }))
    .filter((item) => !item.g && item.d && item.d <= todayKey)
    .sort((a, b) => (a.d !== b.d ? (a.d < b.d ? -1 : 1) : a.t - b.t))
  const max = Number(limit)
  return Number.isFinite(max) && max >= 0 ? list.slice(0, max) : list
}

export function getDueReviewCount(queue, today) {
  return getDueReviewItems(queue, today, Infinity).length
}
