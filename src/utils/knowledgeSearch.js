/**
 * 知识点检索（纯前端，无依赖）
 *
 * 索引由 scripts/build-quiz-assets.mjs 在构建期生成：static/search/kp-index.json
 * 只含题 id 后缀、原子标签、12 字题干摘要；选项/答案/解析留在分册题库里，
 * 点半屏速览时再按册取，12,639 题不进首屏。
 */

import { parseQuestionLesson } from './masteryHeat'
import { readContentText, onContentChanged } from './appUpdate/contentStore'

const INDEX_URL = './static/search/kp-index.json'
const INDEX_CONTENT_PATH = 'search/kp-index.json'

const SUBJECT_NAMES = {
  history: '历史',
  morality: '道德与法治',
  geography: '地理',
  biology: '生物',
  chemistry: '化学'
}

const ATLAS_VOLUME = {
  '7a': 'upper',
  '7b': 'lower',
  '8a': 'grade8a',
  '8b': 'grade8b',
  '9a': 'grade9a',
  '9b': 'grade9b'
}

const MANIFEST_VOLUME = {
  upper: 'grade7a',
  lower: 'grade7b',
  grade8a: 'grade8a',
  grade8b: 'grade8b',
  grade9a: 'grade9a',
  grade9b: 'grade9b'
}

const EMPTY = { query: '', kp: [], kpTotal: 0, questions: [], questionTotal: 0 }

let index = null
let loading = null

function normalize(text) {
  return String(text == null ? '' : text).replace(/\s+/g, '')
}

function chapterFromSuffix(suffix, record) {
  const explicit = Number(record[3])
  if (Number.isInteger(explicit) && explicit > 0) return explicit
  const first = suffix.split('-')[0]
  if (/^\d+$/.test(first)) return Number(first)
  return 0
}

function buildIndex(raw) {
  const labels = raw.l || []
  const volumes = raw.b || {}
  const items = []
  const lessonMap = new Map()
  const blocks = raw.v || []

  blocks.forEach((block) => {
    const prefix = block[0]
    const subject = block[1]
    const records = block[2] || []
    records.forEach((record) => {
      const suffix = record[0]
      const chapter = chapterFromSuffix(suffix, record)
      const item = {
        qid: `${prefix}-${suffix}`,
        prefix,
        subject,
        chapter,
        tags: record[1] || [],
        summary: record[2] || '',
        volume: volumes[prefix] || ''
      }
      items.push(item)
      if (!chapter) return
      const key = `${subject}:${chapter}`
      let lesson = lessonMap.get(key)
      if (!lesson) {
        lesson = { subject, chapter, prefix, volume: item.volume, total: 0, tagCounts: new Map() }
        lessonMap.set(key, lesson)
      }
      lesson.total++
      item.tags.forEach((id) => {
        lesson.tagCounts.set(id, (lesson.tagCounts.get(id) || 0) + 1)
      })
    })
  })

  return {
    labels,
    volumes,
    items,
    lessons: [...lessonMap.values()],
    atlasVolume: (prefix) => {
      const part = String(prefix).split('-')[1]
      return ATLAS_VOLUME[part] || part
    }
  }
}

/** 优先读内容包，缺失或解析失败回落内置索引 */
async function fetchKpIndexRaw() {
  const localText = await readContentText(INDEX_CONTENT_PATH)
  if (localText) {
    try {
      return JSON.parse(localText)
    } catch (e) {
      /* 内容包索引损坏时继续用内置资源 */
    }
  }
  const res = await fetch(INDEX_URL, { cache: 'no-cache' })
  if (!res.ok) throw new Error(`索引下载失败：HTTP ${res.status}`)
  return res.json()
}

/** 拉取并缓存索引（进搜索页才调用） */
export function loadKpIndex() {
  if (index) return Promise.resolve(index)
  if (loading) return loading
  loading = fetchKpIndexRaw()
    .then((raw) => {
      index = buildIndex(raw)
      return index
    })
    .catch((err) => {
      loading = null
      throw err
    })
  return loading
}

// 内容包切换后清掉已建好的索引，下次进搜索页按新内容重建
onContentChanged(() => {
  index = null
  loading = null
})

/**
 * 检索：标签全等 > 标签前缀 > 题干摘要子串
 * 知识点行按「标签 × 课」聚合；题行按命中位置靠前排序。
 */
export function searchKp(idx, rawQuery, { kpLimit = 20, qLimit = 30 } = {}) {
  const query = normalize(rawQuery)
  if (!query) return { ...EMPTY }

  // 1/2 级：标签全等、标签前缀
  const tagHits = []
  for (let id = 0; id < idx.labels.length; id++) {
    const label = idx.labels[id]
    if (label === query) tagHits.push({ id, level: 1 })
    else if (label.startsWith(query)) tagHits.push({ id, level: 2 })
  }

  const kp = []
  if (tagHits.length) {
    for (const lesson of idx.lessons) {
      tagHits.forEach((hit) => {
        const count = lesson.tagCounts.get(hit.id)
        if (!count) return
        kp.push({
          type: 'kp',
          label: idx.labels[hit.id],
          level: hit.level,
          subject: lesson.subject,
          chapter: lesson.chapter,
          prefix: lesson.prefix,
          volume: lesson.volume,
          atlasVolume: idx.atlasVolume(lesson.prefix),
          count
        })
      })
    }
    kp.sort((a, b) => (a.level - b.level) || (b.count - a.count) || (a.chapter - b.chapter))
  }

  // 3 级：题干摘要子串
  let questions = []
  for (const item of idx.items) {
    const pos = item.summary.indexOf(query)
    if (pos < 0) continue
    questions.push({
      type: 'question',
      qid: item.qid,
      summary: item.summary,
      subject: item.subject,
      chapter: item.chapter,
      prefix: item.prefix,
      volume: item.volume,
      atlasVolume: idx.atlasVolume(item.prefix),
      pos
    })
  }
  questions.sort((a, b) => (a.pos - b.pos) || (a.qid < b.qid ? -1 : a.qid > b.qid ? 1 : 0))

  return {
    query,
    kp: kp.slice(0, kpLimit),
    kpTotal: kp.length,
    questions: questions.slice(0, qLimit),
    questionTotal: questions.length
  }
}

/**
 * 空结果兜底：锚点课前后各 2 课内的标签，按题数降序。
 * anchor 可缺省（没有学习记录也没有入口册），此时给全学科标签按题数排序。
 */
export function adjacentLabels(idx, anchor, limit = 8) {
  const counts = new Map()
  const wantSubject = anchor && anchor.subject
  idx.lessons.forEach((lesson) => {
    if (wantSubject && lesson.subject !== wantSubject) return
    if (anchor && anchor.chapter && Math.abs(lesson.chapter - anchor.chapter) > 2) return
    lesson.tagCounts.forEach((count, id) => {
      counts.set(id, (counts.get(id) || 0) + count)
    })
  })
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, limit)
    .map(([id, count]) => ({ label: idx.labels[id], count }))
}

/** 某课全部题（12 字摘要），按题号排序 */
export function getLessonQuestions(idx, subject, chapter) {
  return idx.items
    .filter((item) => item.subject === subject && item.chapter === chapter)
    .sort((a, b) => (a.qid < b.qid ? -1 : a.qid > b.qid ? 1 : 0))
}

/**
 * 从题号解析课号与题号前缀（如 ls-7a-1-1-q001 → { prefix: 'ls-7a', chapter: 1 }）。
 * 第三段非数字的旧题号（ls-7-choice-5）走 masteryHeat 同一套标签回退。
 */
export function parseQuestionId(qid, tags, explicitLesson) {
  const parts = String(qid || '').split('-')
  if (parts.length < 3) return null
  const prefix = `${parts[0]}-${parts[1]}`
  const lesson = parseQuestionLesson(qid, tags, explicitLesson)
  if (lesson) {
    const [subject, volume, chapter] = lesson.split(':')
    return { prefix, subject, volume, chapter: Number(chapter) }
  }
  const chapter = /^\d+$/.test(parts[2]) ? Number(parts[2]) : 0
  return { prefix, chapter }
}

export function subjectName(id) {
  return SUBJECT_NAMES[id] || id
}

export function atlasVolumeOf(prefix) {
  const part = String(prefix).split('-')[1]
  return ATLAS_VOLUME[part] || part
}

/** 图鉴入口带过来的册（upper/lower/grade8a…）→ 该册题号里的一册前缀 */
export function prefixOfVolume(idx, subject, atlasVolume) {
  const base = MANIFEST_VOLUME[atlasVolume] || atlasVolume
  // 道法册名是 morality7a/morality7b（其余学科为 grade7a/grade7b），前缀解析不到就整段丢失
  const manifest = subject === 'morality' ? base.replace(/^grade/, 'morality') : base
  const hit = Object.keys(idx.volumes).find((prefix) =>
    idx.volumes[prefix] === manifest && idx.lessons.some((l) => l.prefix === prefix && l.subject === subject))
  return hit || ''
}
