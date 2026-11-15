/**
 * 间隔重复排程（纯本地）
 *
 * v2 目标：支撑「错题闭环」。
 * - 间隔 1 / 3 / 7 / 30 天；答对升档、答错回档 0。
 * - 错题记录带错次、首错/最近错题日、原题/变式通过标记与最近轨迹。
 * - 错题毕业：原题答对 + 同知识点变式答对；变式池为空时降级为
 *   「原题在两个不同日期各答对 1 次」。
 * - 非错题（w=0）沿用旧口径：最高档连对两次出队。
 *
 * 向后兼容：旧记录 { q, b, d, p, t, g } 只补默认值，不删旧字段、不重算 d。
 */

import { migrateReviewKey, migrateQuestionId } from './reviewKeyMigration'
import { getLocalDateKey as dateKeyOf } from './localDate'

export const REVIEW_BOX_DAYS = [1, 3, 7, 30]
export const REVIEW_MAX_BOX = 3
export const REVIEW_GRADUATE_PASS = 2
export const REVIEW_SESSION_LIMIT = 20
export const REVIEW_TOMBSTONE_DAYS = 90
export const REVIEW_VERSION = 2
// 错 3 次及以上未毕业 → 顽固池；单题每天最多出现 2 次
export const REVIEW_STUBBORN_WRONG = 3
export const REVIEW_STUBBORN_DAILY_LIMIT = 2

// 错题重练卷：20 题 / 10 分钟，不足 8 题不组卷；快照键固定单卷
export const RETRY_SIZE = 20
export const RETRY_SECONDS = 600
export const RETRY_MIN_SIZE = 8
export const RETRY_SESSION_KEY = 'retry:paper'
// 保留常量供旧调用方引用；错题卷毕业已统一到「原题 + 变式」口径
export const RETRY_GRADUATE_PASS = 2

const DAY_MS = 24 * 60 * 60 * 1000
const TRACE_LIMIT = 20

function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

// 本地日期键统一走 localDate.js（唯一口径），不再保留副本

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

// ==================== 题号 → 学科 / 册 ====================
// 题库题号自带学科与年级册码，复习队列只存 s/v，避免把整题再抄一遍。
const QUESTION_SUBJECT_PREFIX = [
  { prefix: 'ls-', subject: 'history' },
  { prefix: 'wh-', subject: 'history' },
  { prefix: 'geo-', subject: 'geography' },
  { prefix: 'md-', subject: 'morality' },
  { prefix: 'bio-', subject: 'biology' },
  { prefix: 'chem-', subject: 'chemistry' },
  { prefix: 'ch-', subject: 'chemistry' }
]

const VOLUME_BY_CODE = {
  'bio-7a': 'biology-grade7-upper',
  'bio-7b': 'biology-grade7-lower',
  'bio-8b': 'biology-grade8-lower',
  'bio-9a': 'biology-grade9-upper',
  'bio-9b': 'biology-grade9-lower',
  'chem-7b': 'chemistry-grade7-lower',
  'chem-8a': 'chemistry-grade8-upper',
  'chem-8b': 'chemistry-grade8-lower',
  'chem-9a': 'chemistry-grade9-upper',
  'geo-7a': 'geography-grade7-upper',
  'geo-7b': 'geography-grade7-lower',
  'geo-8a': 'geography-grade8-upper',
  'geo-8b': 'geography-grade8-lower',
  'ls-7a': 'history-grade7-complete',
  'ls-7b': 'history-grade7-lower',
  'ls-8a': 'history-grade8-upper',
  'ls-8b': 'history-grade8-lower',
  'ls-9a': 'world-history-grade9-upper',
  'ls-9b': 'world-history-grade9-lower',
  'wh-9a': 'world-history-grade9-upper',
  'wh-9b': 'world-history-grade9-lower',
  'md-7a': 'morality-grade7-upper',
  'md-7b': 'morality-grade7-lower',
  'md-8a': 'morality-grade8-upper',
  'md-8b': 'morality-grade8-lower',
  'md-9a': 'morality-grade9-upper',
  'md-9b': 'morality-grade9-lower'
}

export function getQuestionSubjectId(questionId) {
  const id = String(questionId || '')
  const matched = QUESTION_SUBJECT_PREFIX.find(item => id.startsWith(item.prefix))
  return matched ? matched.subject : ''
}

export function getQuestionVolumeId(questionId) {
  const id = String(questionId || '')
  const matched = /^([a-z]+-\d[a-z])-/.exec(id)
  if (matched && VOLUME_BY_CODE[matched[1]]) return VOLUME_BY_CODE[matched[1]]
  return ''
}

function getQuestionMeta(question) {
  const id = (question && question.id) || ''
  return {
    s: getQuestionSubjectId(id),
    v: getQuestionVolumeId(id)
  }
}

// ==================== 记录归一化 ====================
function normalizeTrace(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(item => item && isDateStr(item.d) && (item.c === 0 || item.c === 1) && (item.k === 'o' || item.k === 'v'))
    .map(item => ({ d: item.d, c: item.c, k: item.k }))
    .slice(-TRACE_LIMIT)
}

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key)
}

function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null
  // 旧题号先迁移：题库改过 id 的题，队列里旧号查不到题面也进不了复习池
  const q = migrateQuestionId(typeof raw.q === 'string' ? raw.q : '')
  if (!q) return null
  const b = clampInt(raw.b, 0, REVIEW_MAX_BOX, 0)
  const p = clampInt(raw.p, 0, REVIEW_GRADUATE_PASS, 0)
  const t = Math.max(0, Number(raw.t) || 0)
  const g = raw.g === true || raw.g === 1 ? 1 : 0
  const d = isDateStr(raw.d) ? raw.d : ''
  const meta = getQuestionMeta({ id: q })

  // 老档没有 w：最近一次答错（b=0 且未毕业）按错 1 次起算；其余按 0
  let w = 0
  if (hasOwn(raw, 'w')) {
    w = clampInt(raw.w, 0, 9999, 0)
  } else if (!g && b === 0) {
    w = 1
  }

  // 老档没有 o/vr：原题曾在某次复习中答对（b>0 / 已毕业）按 o=1 起算
  let o = 0
  if (hasOwn(raw, 'o')) {
    o = raw.o === true || raw.o === 1 ? 1 : 0
  } else if (g || b > 0) {
    o = 1
  }
  const vr = raw.vr === true || raw.vr === 1 ? 1 : 0

  const fallbackWrongDay = w > 0 ? dateKeyOf(t) : ''
  const n = isDateStr(raw.n) ? raw.n : fallbackWrongDay
  const x = isDateStr(raw.x) ? raw.x : fallbackWrongDay

  return {
    q,
    b,
    d,
    p,
    t,
    g,
    s: typeof raw.s === 'string' && raw.s ? raw.s : meta.s,
    v: typeof raw.v === 'string' && raw.v ? raw.v : meta.v,
    w,
    n,
    x,
    o,
    vr,
    h: normalizeTrace(raw.h)
  }
}

/**
 * 归一化队列：老存档缺字段补默认；非法条目丢弃；过期出队墓碑清理。
 */
export function normalizeReviewQueue(value, now = Date.now()) {
  const src = value && typeof value === 'object' ? value : {}
  const items = {}
  const rawItems = src.items && typeof src.items === 'object' ? src.items : {}
  Object.keys(rawItems).forEach((key) => {
    const entry = normalizeEntry(rawItems[key])
    if (!entry) return
    if (entry.g && now - entry.t > REVIEW_TOMBSTONE_DAYS * DAY_MS) return
    // 题面清理后题干/正确项变化会换键：旧键重映射到新键，新旧并存时按键合并
    // 撞上现役题的旧键只在题号匹配时迁移，两道题各自保留排程与错次
    const targetKey = migrateReviewKey(key, entry.q)
    const prev = items[targetKey]
    items[targetKey] = prev ? mergeOne(prev, entry) : entry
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

// ==================== 云同步 / 导入合并 ====================
function pickMetaEntry(a, b) {
  if (!a) return b ? { ...b } : null
  if (!b) return { ...a }
  return a.t >= b.t ? { ...a } : { ...b }
}

function mergeTrace(a, b) {
  const seen = new Set()
  const list = []
  ;[...(a || []), ...(b || [])].forEach((item) => {
    if (!item || !isDateStr(item.d)) return
    const key = `${item.d}|${item.c}|${item.k}`
    if (seen.has(key)) return
    seen.add(key)
    list.push({ d: item.d, c: item.c, k: item.k })
  })
  list.sort((x, y) => (x.d === y.d ? x.c - y.c : (x.d < y.d ? -1 : 1)))
  return list.slice(-TRACE_LIMIT)
}

function mergeOne(a, b) {
  if (!a) return b ? { ...b } : null
  if (!b) return { ...a }
  // 排程字段取最近一次作答；错次/首错/最近错题日/通过标记取并集
  const picked = pickMetaEntry(a, b)
  const nList = [a.n, b.n].filter(isDateStr)
  const xList = [a.x, b.x].filter(isDateStr)
  return {
    ...picked,
    s: picked.s || a.s || b.s || '',
    v: picked.v || a.v || b.v || '',
    w: Math.max(a.w || 0, b.w || 0),
    n: nList.length ? nList.sort()[0] : '',
    x: xList.length ? xList.sort()[xList.length - 1] : '',
    o: Math.max(a.o || 0, b.o || 0),
    vr: Math.max(a.vr || 0, b.vr || 0),
    h: mergeTrace(a.h, b.h)
  }
}

/**
 * 云同步/导入合并：按键取并集，同键排程取最近作答，错题累计取并集。
 */
export function mergeReviewQueue(base, local, remote, now = Date.now()) {
  const b = normalizeReviewQueue(base, now).items
  const l = normalizeReviewQueue(local, now).items
  const r = normalizeReviewQueue(remote, now).items
  const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])
  const items = {}
  keys.forEach((key) => {
    const merged = mergeOne(mergeOne(b[key], l[key]), r[key])
    if (merged) items[key] = merged
  })
  return { v: REVIEW_VERSION, items }
}

// ==================== 老档迁移辅助 ====================
/**
 * 老存档 wrongQuestions 里已有、但队列里还没有的题，补一条错题记录。
 * 只补缺失键，不覆盖已有排程；d 设为今天，进入错题本即可复习。
 */
export function seedWrongEntries(value, wrongQuestions, today, now = Date.now()) {
  const norm = normalizeReviewQueue(value, now)
  const list = Array.isArray(wrongQuestions) ? wrongQuestions : []
  const todayKey = today || dateKeyOf(now)
  // 队列里已有题号 → 键：快照可能还是旧题干，算出的键与迁移后的队列键对不上，
  // 只按键判重会补出同一题的第二条（错题本渲染两行）
  const keyById = new Map()
  Object.keys(norm.items).forEach((key) => {
    const item = norm.items[key]
    if (item && item.q) keyById.set(item.q, key)
  })
  list.forEach((question) => {
    if (!question || !question.id) return
    // 快照先按迁移表归一：老档里的错题 id 与题干可能都还是旧的
    const id = migrateQuestionId(question.id)
    const key = migrateReviewKey(makeReviewKey(question), id)
    if (!key) return
    const meta = getQuestionMeta({ ...question, id })
    const existingKey = norm.items[key] ? key : keyById.get(id)
    const existing = existingKey ? norm.items[existingKey] : null
    const wrongCount = Math.max(1, clampInt(question.wrongCount, 1, 9999, 1))
    if (existing) {
      if (!hasOwn(existing, 'w') || existing.w === 0) {
        norm.items[existingKey] = {
          ...existing,
          q: id,
          s: existing.s || meta.s,
          v: existing.v || meta.v,
          w: wrongCount,
          n: existing.n || dateKeyOf(question.firstWrongTime || now) || todayKey,
          x: existing.x || dateKeyOf(question.lastWrongTime || now) || todayKey
        }
      }
      keyById.set(id, existingKey)
      return
    }
    norm.items[key] = {
      q: id,
      b: 0,
      d: todayKey,
      p: 0,
      t: Number(question.lastWrongTime) || now,
      g: 0,
      s: meta.s,
      v: meta.v,
      w: wrongCount,
      n: dateKeyOf(question.firstWrongTime || now) || todayKey,
      x: dateKeyOf(question.lastWrongTime || now) || todayKey,
      o: 0,
      vr: 0,
      h: []
    }
    keyById.set(id, key)
  })
  return norm
}

/**
 * 手动移出错题本 / 清空错题本：把队列里对应题标记为已掌握，避免下次又被合并回来。
 * 队列里没有该题时按题面补一条已毕业记录（只为墓碑，不参与复习）。
 */
export function masterReviewQuestion(value, questionId, question, now = Date.now()) {
  const norm = normalizeReviewQueue(value, now)
  const id = String(questionId || '')
  if (!id) return norm
  const targetKey = question ? makeReviewKey(question) : ''
  let hit = false
  Object.keys(norm.items).forEach((key) => {
    const item = norm.items[key]
    if (!item) return
    if (item.q !== id && !(targetKey && key === targetKey)) return
    norm.items[key] = { ...item, g: 1, d: '', p: REVIEW_GRADUATE_PASS, t: now }
    hit = true
  })
  if (!hit && targetKey) {
    const meta = getQuestionMeta(question)
    norm.items[targetKey] = {
      q: id,
      b: REVIEW_MAX_BOX,
      d: '',
      p: REVIEW_GRADUATE_PASS,
      t: now,
      g: 1,
      s: meta.s,
      v: meta.v,
      w: 1,
      n: dateKeyOf(now),
      x: dateKeyOf(now),
      o: 1,
      vr: 0,
      h: []
    }
  }
  return norm
}

// ==================== 作答推进 ====================
function appendTrace(trace, item) {
  const list = normalizeTrace(trace)
  list.push({ d: item.d, c: item.c, k: item.k })
  return list.slice(-TRACE_LIMIT)
}

function applyWrong(base, todayKey, now, kind) {
  return {
    ...base,
    b: 0,
    d: addDays(todayKey, REVIEW_BOX_DAYS[0]),
    p: 0,
    t: now,
    g: 0,
    w: Math.max(1, (Number(base.w) || 0) + 1),
    n: base.n || todayKey,
    x: todayKey,
    o: 0,
    vr: 0,
    h: appendTrace(base.h, { d: todayKey, c: 0, k: kind === 'variant' ? 'v' : 'o' })
  }
}

function nextDue(todayKey, box) {
  const idx = Math.min(REVIEW_MAX_BOX, Math.max(0, Number(box) || 0))
  return addDays(todayKey, REVIEW_BOX_DAYS[idx])
}

/**
 * 作答后更新排程。
 *
 * options:
 * - kind: 'original' | 'variant' | 'quick'
 *   quick = 当日原题快速纠错，答对只更新时间，不算掌握、不推档。
 * - degraded: 变式池为空，原题在两个不同日期各答对一次即毕业。
 * - key: 指定队列键（变式题用原题的键）
 *
 * @returns {{ queue: Object, key: string, graduated: boolean, state: Object|null }}
 */
export function applyReviewAnswer(queue, question, isCorrect, today, now = Date.now(), options = {}) {
  const norm = normalizeReviewQueue(queue, now)
  if (!question || !question.id) return { queue: norm, key: '', graduated: false, state: null }
  const kind = options.kind === 'variant' || options.kind === 'quick' ? options.kind : 'original'
  const todayKey = today || dateKeyOf(now)
  const key = options.key || makeReviewKey(question)
  const prev = norm.items[key]
  const meta = getQuestionMeta(question)
  const base = prev
    ? { ...prev, h: normalizeTrace(prev.h) }
    : {
        q: question.id,
        b: 0,
        d: '',
        p: 0,
        t: 0,
        g: 0,
        s: meta.s,
        v: meta.v,
        w: 0,
        n: '',
        x: '',
        o: 0,
        vr: 0,
        h: []
      }
  base.s = base.s || meta.s
  base.v = base.v || meta.v
  base.q = base.q || question.id

  // 当日原题快速纠错：只当次有效，不算掌握、不动间隔
  if (kind === 'quick') {
    if (!isCorrect) {
      const next = applyWrong(base, todayKey, now, kind)
      norm.items[key] = next
      return { queue: norm, key, graduated: false, state: next }
    }
    if (!prev) return { queue: norm, key, graduated: false, state: null }
    const next = { ...base, t: now }
    norm.items[key] = next
    return { queue: norm, key, graduated: false, state: next }
  }

  if (!isCorrect) {
    const next = applyWrong(base, todayKey, now, kind)
    norm.items[key] = next
    return { queue: norm, key, graduated: false, state: next }
  }

  const sameDay = !!prev && !prev.g && dateKeyOf(prev.t) === todayKey
  let next

  if (prev && prev.g) {
    // 已毕业后再答对：保持已掌握；答错在上面已重新入队
    next = { ...base, t: now }
  } else if (kind === 'variant') {
    next = { ...base, vr: 1, b: Math.min(REVIEW_MAX_BOX, base.b + 1), t: now }
    if (next.o === 1) {
      next.g = 1
      next.d = ''
      next.p = REVIEW_GRADUATE_PASS
    } else {
      next.d = nextDue(todayKey, next.b)
      next.p = 0
    }
  } else if (options.degraded) {
    // 降级毕业：原题在两个不同日期各答对一次
    const otherDay = base.h.some(item => item && item.k === 'o' && item.c === 1 && item.d !== todayKey)
    next = { ...base, o: 1, t: now }
    if (otherDay) {
      next.g = 1
      next.d = ''
      next.p = REVIEW_GRADUATE_PASS
    } else {
      next.d = addDays(todayKey, REVIEW_BOX_DAYS[0])
    }
  } else if ((Number(base.w) || 0) === 0) {
    // 非错题沿用旧口径：同日重复答对不变档；最高档连对两次出队
    if (sameDay) {
      next = { ...base, t: now }
    } else {
      const box = Math.min(REVIEW_MAX_BOX, base.b + 1)
      const pass = box === REVIEW_MAX_BOX ? base.p + 1 : 0
      const graduated = pass >= REVIEW_GRADUATE_PASS
      next = {
        ...base,
        o: 1,
        b: box,
        p: Math.min(REVIEW_GRADUATE_PASS, pass),
        d: graduated ? '' : nextDue(todayKey, box),
        t: now,
        g: graduated ? 1 : 0
      }
    }
  } else {
    // 错题：原题答对先记 o，等变式通过才毕业
    next = { ...base, o: 1, b: Math.min(REVIEW_MAX_BOX, base.b + 1), t: now }
    if (next.vr === 1) {
      next.g = 1
      next.d = ''
      next.p = REVIEW_GRADUATE_PASS
    } else {
      next.d = nextDue(todayKey, next.b)
      next.p = 0
    }
  }

  next.h = appendTrace(base.h, { d: todayKey, c: 1, k: kind === 'variant' ? 'v' : 'o' })
  norm.items[key] = next
  return { queue: norm, key, graduated: next.g === 1, state: next }
}

/**
 * 错题重练卷作答：与原题路径同一套错题记录，但不允许绕过变式直接毕业。
 * 保留独立导出，避免旧调用方改动。
 */
export function applyRetryAnswer(queue, question, isCorrect, today, now = Date.now()) {
  return applyReviewAnswer(queue, question, isCorrect, today, now, { kind: 'original' })
}

// ==================== 复习出口 ====================
function sortDue(a, b) {
  if (a.d !== b.d) return a.d < b.d ? -1 : 1
  return a.t - b.t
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
    .sort(sortDue)
  const max = Number(limit)
  return Number.isFinite(max) && max >= 0 ? list.slice(0, max) : list
}

export function getDueReviewCount(queue, today) {
  return getDueReviewItems(queue, today, Infinity).length
}

function todayAttempts(entry, todayKey) {
  return normalizeTrace(entry && entry.h).filter(item => item.d === todayKey).length
}

/**
 * 顽固池：错 3 次及以上、未毕业；单题每天最多出现 2 次。
 * 不受到期日限制，按错次降序、最近错题日升序。
 */
export function getStubbornReviewItems(queue, today, limit = REVIEW_SESSION_LIMIT) {
  const norm = normalizeReviewQueue(queue)
  const todayKey = today || dateKeyOf(Date.now())
  const list = Object.keys(norm.items)
    .map((key) => ({ key, ...norm.items[key] }))
    .filter((item) => !item.g && (Number(item.w) || 0) >= REVIEW_STUBBORN_WRONG)
    .filter((item) => todayAttempts(item, todayKey) < REVIEW_STUBBORN_DAILY_LIMIT)
    .sort((a, b) => {
      if ((b.w || 0) !== (a.w || 0)) return (b.w || 0) - (a.w || 0)
      if (a.x !== b.x) return a.x < b.x ? -1 : 1
      return (b.t || 0) - (a.t || 0)
    })
  const max = Number(limit)
  return Number.isFinite(max) && max >= 0 ? list.slice(0, max) : list
}

function isWrongItem(entry) {
  return !!entry && (Number(entry.w) || 0) > 0
}

/**
 * 错题本条目：w>0 的都算错题；已毕业的保留作「已掌握」墓碑。
 * 排序：未毕业在前，顽固更前；同组按最近错题日倒序。
 */
export function getWrongBookEntries(queue, today) {
  const norm = normalizeReviewQueue(queue)
  const todayKey = today || dateKeyOf(Date.now())
  return Object.keys(norm.items)
    .map((key) => ({ key, ...norm.items[key] }))
    .filter(isWrongItem)
    .filter((item) => !(item.g && item.d === '' && (item.w || 0) === 0))
    .sort((a, b) => {
      if (!!a.g !== !!b.g) return a.g ? 1 : -1
      const aStubborn = !a.g && (a.w || 0) >= REVIEW_STUBBORN_WRONG
      const bStubborn = !b.g && (b.w || 0) >= REVIEW_STUBBORN_WRONG
      if (aStubborn !== bStubborn) return aStubborn ? -1 : 1
      if ((a.x || '') !== (b.x || '')) return (a.x || '') > (b.x || '') ? -1 : 1
      return (b.t || 0) - (a.t || 0)
    })
    .map((item) => ({
      ...item,
      due: !item.g && !!item.d && item.d <= todayKey,
      stubborn: !item.g && (item.w || 0) >= REVIEW_STUBBORN_WRONG
    }))
}

/**
 * 错题本三个数：已掌握 / 待复习（含逾期）/ 顽固（未毕业且错 3 次以上）。
 */
export function countWrongBook(queue, today) {
  const list = getWrongBookEntries(queue, today)
  let mastered = 0
  let due = 0
  let stubborn = 0
  list.forEach((item) => {
    if (item.g) {
      mastered += 1
      return
    }
    if (item.due) due += 1
    if (item.stubborn) stubborn += 1
  })
  return { mastered, due, stubborn, total: list.length }
}
