/**
 * 限时小卷：组卷与卷面聚合（纯函数，不读存档、不加载题库、不新增依赖）。
 *
 * 组卷口径：
 * - 一册/一学科内抽 20 题，满分 100（每题 5 分），限时 600 秒；
 * - 已练课 15 + 未练课 5；已练每课保底 1 题，余量按答题次数少的课轮转；
 * - 未练课每课最多 1 题，按课号等距抽；
 * - 单课上限 max(4, ceil(20 ÷ 课数))，课数 ≤5 时保证整卷覆盖全部课；
 * - 题型基线 选择 13 / 判断 4 / 填空 3，按本卷实际可用量动态分配，某题型为 0 时名额让给其他题型；
 * - 题 id 唯一，再按归一化题干去重。
 */
import { parseQuestionLesson } from './masteryHeat'
import { normalizeReviewStem } from './reviewQueue'

export const EXAM_SIZE = 20
export const EXAM_SECONDS = 600
export const EXAM_POINTS_PER_QUESTION = 5
export const EXAM_SESSION_PREFIX = 'exam:'

function lessonNumber(key) {
  const parts = String(key || '').split(':')
  return Number(parts[2]) || 0
}

function shuffle(list) {
  const arr = list.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function pickEvenly(list, count) {
  if (count <= 0 || !list.length) return []
  if (count >= list.length) return list.slice()
  const picked = []
  const used = new Set()
  for (let i = 0; i < count; i++) {
    let idx = count === 1 ? 0 : Math.round((i * (list.length - 1)) / (count - 1))
    while (used.has(idx)) idx = (idx + 1) % list.length
    used.add(idx)
    picked.push(list[idx])
  }
  return picked
}

/**
 * 卷面快照键：exam:<subject>:<volume|subject>:<volume|all>[:<YYYY-MM-DD>]
 * 带日期：跨天再进小卷不会复用昨天的卷面与首进时间（否则一进卷就满 600 秒判超时）。
 */
export function buildExamSessionId(subject, scope, volume, dayKey) {
  const mode = scope === 'subject' ? 'subject' : 'volume'
  const base = EXAM_SESSION_PREFIX + subject + ':' + mode + ':' + (mode === 'subject' ? 'all' : (volume || 'all'))
  return dayKey ? base + ':' + dayKey : base
}

/** 从快照键还原入口参数，供「继续上次」使用 */
export function parseExamSessionId(sessionId) {
  const raw = String(sessionId || '')
  if (raw.indexOf(EXAM_SESSION_PREFIX) !== 0) return null
  const parts = raw.slice(EXAM_SESSION_PREFIX.length).split(':')
  if (parts.length < 3) return null
  return {
    subject: parts[0],
    scope: parts[1] === 'subject' ? 'subject' : 'volume',
    volume: parts[2] === 'all' ? '' : parts[2],
    // 老版无日期键返回空串，调用方据此判定为不可继续
    day: parts[3] && /^\d{4}-\d{2}-\d{2}$/.test(parts[3]) ? parts[3] : ''
  }
}

export function formatExamTime(seconds) {
  const n = Math.max(0, Math.round(Number(seconds) || 0))
  const m = Math.floor(n / 60)
  const s = n % 60
  return m + ':' + String(s).padStart(2, '0')
}

/**
 * 组卷。
 * @param {Array} pool 该册/该学科的全部题目
 * @param {{ questionStats?: Object, size?: number }} options
 * @returns {Array} 20 道题（题池不足时少于 20），顺序已打乱
 */
export function buildExamPaper(pool, options = {}) {
  const stats = options.questionStats || {}
  const size = Number(options.size) > 0 ? Number(options.size) : EXAM_SIZE
  const statCount = (q) => Number(((stats[q.id] || {}).count)) || 0

  // 1. id 与归一化题干双重去重
  const seenIds = new Set()
  const seenStems = new Set()
  const unique = []
  ;(Array.isArray(pool) ? pool : []).forEach((q) => {
    if (!q || !q.id) return
    const lesson = parseQuestionLesson(q.id, q.tags, q.lesson)
    if (!lesson) return
    if (seenIds.has(q.id)) return
    const stem = normalizeReviewStem(q.content)
    if (stem && seenStems.has(stem)) return
    seenIds.add(q.id)
    if (stem) seenStems.add(stem)
    unique.push(q)
  })
  if (!unique.length) return []
  const target = Math.min(size, unique.length)

  // 2. 按课分组
  const byLesson = {}
  unique.forEach((q) => {
    const key = parseQuestionLesson(q.id, q.tags, q.lesson)
    if (!byLesson[key]) byLesson[key] = []
    byLesson[key].push(q)
  })
  const lessonKeys = Object.keys(byLesson).sort((a, b) => lessonNumber(a) - lessonNumber(b))
  const practicedLessons = lessonKeys.filter((key) => byLesson[key].some((q) => statCount(q) > 0))
  const untrainedLessons = lessonKeys.filter((key) => practicedLessons.indexOf(key) < 0)

  // 3. 每课题量：已练 15 + 未练 5（未练每课最多 1 题）
  const cap = Math.max(4, Math.ceil(target / lessonKeys.length))
  const untrainedTarget = practicedLessons.length === 0
    ? target
    : Math.min(untrainedLessons.length, Math.max(0, Math.round(target * 0.25)))
  const practicedTarget = target - untrainedTarget
  const counts = {}
  pickEvenly(untrainedLessons, untrainedTarget).forEach((key) => { counts[key] = 1 })

  let remain = practicedTarget
  const practicedSorted = practicedLessons.slice().sort((a, b) => {
    const attemptsA = byLesson[a].reduce((sum, q) => sum + statCount(q), 0)
    const attemptsB = byLesson[b].reduce((sum, q) => sum + statCount(q), 0)
    if (attemptsA !== attemptsB) return attemptsA - attemptsB
    return lessonNumber(a) - lessonNumber(b)
  })
  // 每课保底 1 题
  practicedSorted.forEach((key) => {
    if (remain <= 0) return
    counts[key] = (counts[key] || 0) + 1
    remain--
  })
  // 余量轮转，单课不超过上限
  let guard = 0
  while (remain > 0 && guard++ < 200) {
    let progressed = false
    for (const key of practicedSorted) {
      if (remain <= 0) break
      const limit = Math.min(cap, byLesson[key].length)
      if ((counts[key] || 0) >= limit) continue
      counts[key] = (counts[key] || 0) + 1
      remain--
      progressed = true
    }
    if (!progressed) break
  }
  // 小册兜底：课数很少时放宽单课上限，整卷必须覆盖全部课
  if (remain > 0) {
    const ordered = lessonKeys.slice().sort((a, b) => {
      const needA = byLesson[a].length - (counts[a] || 0)
      const needB = byLesson[b].length - (counts[b] || 0)
      if (needA !== needB) return needB - needA
      return lessonNumber(a) - lessonNumber(b)
    })
    for (const key of ordered) {
      if (remain <= 0) break
      while (remain > 0 && (counts[key] || 0) < byLesson[key].length) {
        counts[key] = (counts[key] || 0) + 1
        remain--
      }
    }
  }
  let planned = Object.keys(counts).reduce((sum, key) => sum + counts[key], 0)
  // 题量仍不足（新课全未练、课数很少）：先在单课上限内均摊，再放宽上限
  let guardFill = 0
  while (planned < target && guardFill++ < 50) {
    let progressed = false
    for (const key of lessonKeys) {
      if (planned >= target) break
      const limit = Math.min(cap, byLesson[key].length)
      if ((counts[key] || 0) >= limit) continue
      counts[key] = (counts[key] || 0) + 1
      planned++
      progressed = true
    }
    if (!progressed) break
  }
  if (planned < target) {
    for (const key of lessonKeys) {
      if (planned >= target) break
      while (planned < target && (counts[key] || 0) < byLesson[key].length) {
        counts[key] = (counts[key] || 0) + 1
        planned++
      }
    }
  }

  // 4. 题型配额：基线 13/4/3，按本卷各课实际题型可用量动态分配
  //    先算入卷课在各自题量上限内能供多少题，题型为 0 的课不占名额
  const typeCapacity = { choice: 0, judge: 0, fill: 0 }
  Object.keys(counts).forEach((key) => {
    ;['choice', 'judge', 'fill'].forEach((type) => {
      const n = byLesson[key].filter((q) => q.type === type).length
      typeCapacity[type] += Math.min(counts[key], n)
    })
  })
  const quotas = { choice: 0, judge: 0, fill: 0 }
  quotas.judge = Math.min(4, typeCapacity.judge, target)
  quotas.fill = Math.min(3, typeCapacity.fill, Math.max(0, target - quotas.judge))
  quotas.choice = Math.min(Math.max(0, target - quotas.judge - quotas.fill), typeCapacity.choice)
  // 选择不够时把缺口让给判断/填空，仍有缺口再由后面的兜底补满
  let quotaGap = target - quotas.judge - quotas.fill - quotas.choice
  if (quotaGap > 0) {
    const addJudge = Math.min(quotaGap, typeCapacity.judge - quotas.judge)
    quotas.judge += addJudge
    quotaGap -= addJudge
  }
  if (quotaGap > 0) {
    const addFill = Math.min(quotaGap, typeCapacity.fill - quotas.fill)
    quotas.fill += addFill
    quotaGap -= addFill
  }

  // 5. 把题量落到槽位，再按题型取题
  const slots = []
  Object.keys(counts).forEach((key) => {
    for (let i = 0; i < counts[key]; i++) slots.push({ lesson: key, type: '' })
  })
  const candidates = {}
  lessonKeys.forEach((key) => {
    const list = byLesson[key]
    const fresh = list.filter((q) => statCount(q) === 0)
    const done = list.filter((q) => statCount(q) > 0)
    candidates[key] = {
      choice: shuffle(fresh.filter((q) => q.type === 'choice')).concat(shuffle(done.filter((q) => q.type === 'choice'))),
      judge: shuffle(fresh.filter((q) => q.type === 'judge')).concat(shuffle(done.filter((q) => q.type === 'judge'))),
      fill: shuffle(fresh.filter((q) => q.type === 'fill')).concat(shuffle(done.filter((q) => q.type === 'fill')))
    }
  })

  const picked = []
  const pickedIds = new Set()
  const pickedStems = new Set()
  const takeFrom = (lesson, type) => {
    const list = (candidates[lesson] && candidates[lesson][type]) || []
    while (list.length) {
      const q = list.shift()
      if (pickedIds.has(q.id)) continue
      const stem = normalizeReviewStem(q.content)
      if (stem && pickedStems.has(stem)) continue
      pickedIds.add(q.id)
      if (stem) pickedStems.add(stem)
      picked.push(q)
      return true
    }
    return false
  }

  // 本课没有该题型时，从其他入卷课借一道，保证配额落在卷面上
  const takeAny = (type) => {
    for (const key of lessonKeys) {
      if (takeFrom(key, type)) return true
    }
    return false
  }
  ;['fill', 'judge'].forEach((type) => {
    let need = quotas[type]
    for (const slot of slots) {
      if (need <= 0) break
      if (slot.type) continue
      if (takeFrom(slot.lesson, type) || takeAny(type)) {
        slot.type = type
        need--
      }
    }
  })

  for (const slot of slots) {
    if (picked.length >= target) break
    if (slot.type) continue
    if (takeFrom(slot.lesson, 'choice')) {
      slot.type = 'choice'
      continue
    }
    for (const type of ['judge', 'fill', 'choice']) {
      if (takeFrom(slot.lesson, type)) {
        slot.type = type
        break
      }
    }
  }

  // 6. 兜底：题型配额与槽位冲突时，从题池补满
  if (picked.length < target) {
    for (const key of lessonKeys) {
      for (const type of ['choice', 'judge', 'fill']) {
        while (picked.length < target && takeFrom(key, type)) {}
      }
    }
  }

  return shuffle(picked)
}

/**
 * 本卷最薄弱课：本卷答题数 ≥2 的课，按本卷正确率升序取前 limit。
 * @returns {Array<{key:string, attempts:number, correct:number, acc:number}>}
 */
export function buildExamWeakLessons(answers, limit = 3) {
  const map = {}
  ;(Array.isArray(answers) ? answers : []).forEach((record) => {
    const tags = (record && record.question && record.question.tags) || (record && record.tags)
    const key = parseQuestionLesson(record && record.questionId, tags, record && record.lesson)
    if (!key) return
    if (!map[key]) map[key] = { key, attempts: 0, correct: 0 }
    map[key].attempts++
    if (record.isCorrect) map[key].correct++
  })
  return Object.keys(map)
    .map((key) => map[key])
    .filter((item) => item.attempts >= 2)
    .map((item) => ({ ...item, acc: item.correct / item.attempts }))
    .sort((a, b) => (a.acc !== b.acc ? a.acc - b.acc : b.attempts - a.attempts))
    .slice(0, limit)
}
