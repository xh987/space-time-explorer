/**
 * 掌握度热力：按课聚合「正确率 / 答题次数 / 间隔重复档位 / 错题在队数量」。
 * 纯本地只读计算，不加载题库、不写存档、不新增依赖。
 * 题 id 自带学科/册/课（如 ls-7b-21-tl01、geo-7a-7-q19），直接解析聚合。
 */

export const MASTERY_MIN_ATTEMPTS = 3

export const MASTERY_GRADES = [
  { key: 'weak', label: '薄弱', color: '#E5484D' },
  { key: 'fair', label: '一般', color: '#E8A317' },
  { key: 'solid', label: '扎实', color: '#2E9E6B' },
  { key: 'untrained', label: '未练', color: '#E3E6EC' }
]

const SUBJECT_OF = {
  ls: 'history',
  wh: 'history',
  md: 'morality',
  geo: 'geography',
  bio: 'biology',
  chem: 'chemistry'
}

const VOLUME_OF = {
  '7a': 'upper',
  '7b': 'lower',
  '8a': 'grade8a',
  '8b': 'grade8b',
  '9a': 'grade9a',
  '9b': 'grade9b'
}

// 标签里的课号：兼容「第1课」「第14节」
function chapterFromTags(tags) {
  if (!Array.isArray(tags)) return 0
  for (const tag of tags) {
    const m = /第\s*(\d+)\s*[课节]/.exec(String(tag || ''))
    if (m) return Number(m[1])
  }
  return 0
}

/**
 * 题 id → 课键 `subject:volume:chapter`；解析失败返回 null。
 * 课号优先取 id 第三段（ls-7a-1-1-q001、md-7a-1-001）；
 * 第三段不是数字时（ls-7a-sup-1000）回退标签「第N课/第N节」。
 * 少数旧题号没有册段（ls-7-choice-5、ls-10-tl01），按课号归册。
 */
export function parseQuestionLesson(questionId, tags, explicitLesson) {
  if (typeof questionId !== 'string') return null
  const parts = questionId.split('-')
  if (parts.length < 3) return null
  const subject = SUBJECT_OF[parts[0]]
  if (!subject) return null
  let chapter = 0
  if (explicitLesson != null && /^\d+$/.test(String(explicitLesson))) {
    chapter = Number(explicitLesson)
  }
  if (!chapter) chapter = /^\d+$/.test(parts[2]) ? Number(parts[2]) : 0
  if (!chapter) chapter = chapterFromTags(tags)
  if (!chapter) return null
  let volume = VOLUME_OF[parts[1]] || ''
  if (!volume) volume = chapter <= 20 ? 'upper' : 'lower'
  return `${subject}:${volume}:${chapter}`
}

/**
 * 分档（顺序短路）：
 * 1. 未答过 → 未练；
 * 2. 在队错题 ≥3 是硬信号，不受样本限制；
 * 3. 最小样本 3 题：不足 3 题不因正确率进薄弱，也不因高正确率进扎实，一律一般；
 * 4. 正确率 <60% → 薄弱；≥85% 且在队 0 → 扎实；其余一般。
 */
export function gradeOf({ attempts, acc, dueN, avgTier }) {
  if (!attempts) return 'untrained'
  if (dueN >= 3) return 'weak'
  if (attempts < MASTERY_MIN_ATTEMPTS) return 'fair'
  if (acc < 0.6) return 'weak'
  if (dueN >= 2 && avgTier != null && avgTier < 1) return 'weak'
  if (acc >= 0.85 && dueN === 0) return 'solid'
  return 'fair'
}

/**
 * 全量聚合。返回 { [subject:volume:chapter]: { attempts, correct, acc, dueN, dueToday, avgTier, grade } }
 * 只用 store.questionStats 与 store.reviewQueue；老存档无队列时 dueN=0、avgTier=null。
 */
export function buildLessonMastery(store, todayStr) {
  const map = {}
  const ensure = (key) => {
    if (!map[key]) map[key] = { attempts: 0, correct: 0, dueN: 0, dueToday: 0, tierSum: 0 }
    return map[key]
  }

  const stats = (store && store.questionStats) || {}
  const wrongs = Array.isArray(store && store.wrongQuestions) ? store.wrongQuestions : []
  const history = Array.isArray(store && store.answerHistory) ? store.answerHistory : []

  // 真正答错过的题：答错记录（count > correct）或仍在错题本；
  // 首次答对只是入队，不算错题。
  const wrongIds = new Set()
  wrongs.forEach((q) => {
    if (q && q.id) wrongIds.add(q.id)
  })
  Object.keys(stats).forEach((id) => {
    const item = stats[id] || {}
    if ((Number(item.count) || 0) > (Number(item.correct) || 0)) wrongIds.add(id)
  })

  // 队列只存题 id，sup 等无课号 id 需要从错题/历史里补标签
  const tagsById = {}
  wrongs.forEach((q) => {
    if (q && q.id && Array.isArray(q.tags) && !tagsById[q.id]) tagsById[q.id] = q.tags
  })
  history.forEach((item) => {
    if (!item || !item.questionId || tagsById[item.questionId]) return
    if (item.chapter) tagsById[item.questionId] = [item.chapter]
  })

  const lessonById = {}
  Object.keys(stats).forEach((id) => {
    const item = stats[id] || {}
    const key = item.lesson || parseQuestionLesson(id, tagsById[id])
    if (key) lessonById[id] = key
  })
  wrongs.forEach((q) => {
    if (!q || !q.id) return
    const key = lessonById[q.id] || parseQuestionLesson(q.id, q.tags, q.lesson)
    if (key) lessonById[q.id] = key
  })

  Object.keys(stats).forEach((id) => {
    const key = lessonById[id]
    const item = stats[id]
    if (!key || !item) return
    const slot = ensure(key)
    slot.attempts += Number(item.count) || 0
    slot.correct += Number(item.correct) || 0
  })

  const items = (store && store.reviewQueue && store.reviewQueue.items) || {}
  Object.keys(items).forEach((key) => {
    const entry = items[key]
    if (!entry || entry.g === 1) return
    // 在队但从未答错（首次答对入队）不计入错题指标
    if (!wrongIds.has(entry.q)) return
    const lessonKey = lessonById[entry.q] || parseQuestionLesson(entry.q, tagsById[entry.q])
    if (!lessonKey) return
    const slot = ensure(lessonKey)
    slot.dueN += 1
    slot.tierSum += Number(entry.b) || 0
    if (todayStr && entry.d && entry.d <= todayStr) slot.dueToday += 1
  })

  const out = {}
  Object.keys(map).forEach((key) => {
    const slot = map[key]
    const acc = slot.attempts > 0 ? slot.correct / slot.attempts : 0
    const avgTier = slot.dueN > 0 ? slot.tierSum / slot.dueN : null
    out[key] = {
      attempts: slot.attempts,
      correct: slot.correct,
      acc,
      dueN: slot.dueN,
      dueToday: slot.dueToday,
      avgTier,
      grade: gradeOf({ attempts: slot.attempts, acc, dueN: slot.dueN, avgTier })
    }
  })
  return out
}

/** 一册的档位计数，供摘要行使用 */
export function summarizeLessons(cards, masteryMap) {
  const sum = { weak: 0, fair: 0, solid: 0, untrained: 0, total: cards.length }
  cards.forEach((card) => {
    const item = masteryMap[card.id]
    sum[item ? item.grade : 'untrained'] += 1
  })
  return sum
}
