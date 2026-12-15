#!/usr/bin/env node
/**
 * content-coverage.mjs — 内容覆盖清单（只读）
 *
 * 从题库源、知识卡、剧情引子、知识索引、先修配置生成：
 *   reports/content/coverage.md
 *   reports/content/coverage.csv
 *
 * 用法：
 *   node scripts/content-coverage.mjs
 *   node scripts/content-coverage.mjs --out reports/content
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalizeStoryMedia } from '../src/utils/storyMedia.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = join(ROOT, 'src', 'data')
const STATIC_DIR = join(ROOT, 'src', 'static')
const BOOK_MAP = join(ROOT, 'src', 'packageQuiz', 'quizKit', 'quiz-book-map.json')
const PREREQ = join(STATIC_DIR, 'config', 'prereq.json')
const DEFAULT_OUT = join(ROOT, 'reports', 'content')

const args = process.argv.slice(2)
let outDir = DEFAULT_OUT
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--out') outDir = resolve(process.cwd(), args[++i] || '')
  else if (args[i] === '--help' || args[i] === '-h') {
    console.log('用法：node scripts/content-coverage.mjs [--out <dir>]')
    process.exit(0)
  }
}

const SUBJECT_LABEL = {
  history: '历史',
  morality: '道法',
  geography: '地理',
  biology: '生物',
  chemistry: '化学'
}
const LEVEL_WORDS = new Set(['识记', '理解', '应用', '分析', '分析评价', '综合', '创造', '核心概念', '基础知识'])

function readJson(file, label) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (err) {
    console.error(`[coverage] ${label} 读取失败：${file}（${err.message}）`)
    process.exit(1)
  }
}

function lessonOf(q) {
  const explicit = Number(q.lesson)
  if (Number.isInteger(explicit) && explicit > 0) return explicit
  const parts = String(q.id || '').split('-')
  if (parts[2] && /^\d+$/.test(parts[2])) return Number(parts[2])
  const tag = (q.tags || []).find((item) => /^(?:[^\d第]*)?第\d+[课节]$/.test(String(item)))
  return tag ? Number(String(tag).replace(/\D/g, '')) : 0
}

function pointOf(q) {
  const tags = Array.isArray(q.tags) ? q.tags : []
  return tags.slice(1).filter((tag) => tag && !LEVEL_WORDS.has(String(tag)) && !/^第\d+[课节]$/.test(String(tag)))
}

function volumeKey(volume) {
  if (volume.endsWith('7a')) return 'upper'
  if (volume.endsWith('7b')) return 'lower'
  const match = String(volume).match(/(\d)([ab])$/)
  return match ? `grade${match[1]}${match[2]}` : String(volume)
}

function introKey(volume) {
  const match = String(volume).match(/(\d)([ab])$/)
  return match ? `${match[1]}${match[2]}` : String(volume)
}

function cardFilesFor(subject) {
  if (subject === 'history') return ['history.json', 'history-grade9.json']
  if (subject === 'morality') return ['politics.json']
  return [`${subject}.json`]
}

const bookMap = readJson(BOOK_MAP, 'quiz-book-map.json')
const prereq = existsSync(PREREQ) ? readJson(PREREQ, 'prereq.json') : { edges: [] }
const prereqIn = new Map()
for (const edge of prereq.edges || []) {
  const key = String(edge.to || '').split(':').slice(0, 2).join(':')
  prereqIn.set(key, (prereqIn.get(key) || 0) + 1)
}

const cards = new Map()
for (const subject of Object.keys(SUBJECT_LABEL)) {
  for (const file of cardFilesFor(subject)) {
    const full = join(STATIC_DIR, 'cards', file)
    if (!existsSync(full)) continue
    const data = readJson(full, file)
    for (const [key, value] of Object.entries(data.volumes || {})) {
      const count = value.cards && typeof value.cards === 'object'
        ? Object.keys(value.cards).length
        : Array.isArray(value.cards) ? value.cards.length : 0
      cards.set(`${data.subject || subject}:${key}`, (cards.get(`${data.subject || subject}:${key}`) || 0) + count)
    }
  }
}

const intros = new Map()
const introDir = join(STATIC_DIR, 'story-intros')
if (existsSync(introDir)) {
  for (const file of readdirSync(introDir).filter((name) => name.endsWith('.json'))) {
    const data = readJson(join(introDir, file), file)
    const key = file.replace('.json', '')
    let image = 0
    let voice = 0
    for (const item of Object.values(data)) {
      const media = normalizeStoryMedia(item)
      if (media.images.length) image += 1
      if (media.narration.open || media.narration.close) voice += 1
    }
    intros.set(key, { count: Object.keys(data).length, image, voice })
  }
}

const books = []
for (const book of bookMap) {
  const data = readJson(join(DATA_DIR, book.source), book.source)
  const lessons = new Map()
  const points = new Set()
  const types = {}
  const difficulty = {}
  for (const q of data) {
    const lesson = lessonOf(q)
    lessons.set(lesson, (lessons.get(lesson) || 0) + 1)
    for (const point of pointOf(q)) points.add(point)
    types[q.type || 'unknown'] = (types[q.type || 'unknown'] || 0) + 1
    difficulty[q.difficulty || 0] = (difficulty[q.difficulty || 0] || 0) + 1
  }
  const perLesson = Array.from(lessons.values())
  const cardKey = `${book.subject}:${volumeKey(book.volume)}`
  const intro = intros.get(`${book.subject}-${introKey(book.volume)}`) || { count: 0, image: 0, voice: 0 }
  const prereqKey = `${book.subject}:${volumeKey(book.volume)}`
  books.push({
    subject: book.subject,
    subjectLabel: SUBJECT_LABEL[book.subject] || book.subject,
    id: book.id,
    volume: book.volume,
    lessons: lessons.size,
    questions: data.length,
    minPerLesson: perLesson.length ? Math.min(...perLesson) : 0,
    maxPerLesson: perLesson.length ? Math.max(...perLesson) : 0,
    avgPerLesson: perLesson.length ? (data.length / lessons.size).toFixed(1) : '0',
    points: points.size,
    types,
    difficulty,
    cards: cards.get(cardKey) || 0,
    introCount: intro.count,
    introImage: intro.image,
    introVoice: intro.voice,
    prereqIn: prereqIn.get(prereqKey) || 0
  })
}

const totals = books.reduce(
  (acc, book) => {
    acc.books += 1
    acc.lessons += book.lessons
    acc.questions += book.questions
    acc.cards += book.cards
    acc.intros += book.introCount
    acc.introImage += book.introImage
    acc.introVoice += book.introVoice
    return acc
  },
  { books: 0, lessons: 0, questions: 0, cards: 0, intros: 0, introImage: 0, introVoice: 0 }
)

const bySubject = {}
for (const book of books) {
  const item = bySubject[book.subject] || { label: book.subjectLabel, books: 0, lessons: 0, questions: 0, cards: 0, intros: 0 }
  item.books += 1
  item.lessons += book.lessons
  item.questions += book.questions
  item.cards += book.cards
  item.intros += book.introCount
  bySubject[book.subject] = item
}

const flags = []
for (const book of books) {
  if (book.cards < book.lessons) flags.push(`${book.id}：知识卡 ${book.cards} < 课数 ${book.lessons}`)
  if (book.introCount < book.lessons) flags.push(`${book.id}：引子 ${book.introCount} < 课数 ${book.lessons}`)
  if (book.introImage === 0) flags.push(`${book.id}：引子无配图`)
  if (book.introVoice === 0) flags.push(`${book.id}：引子无朗读`)
  if (book.minPerLesson < 10) flags.push(`${book.id}：单课题量最低 ${book.minPerLesson}`)
  if (book.points < book.lessons) flags.push(`${book.id}：知识点 ${book.points} < 课数 ${book.lessons}`)
}

const lines = []
lines.push('# 内容覆盖清单')
lines.push('')
lines.push('> 由 `scripts/content-coverage.mjs` 从 `src/data`、`src/static` 生成；只读统计，不含运行时行为。')
lines.push('')
lines.push('## 总览')
lines.push('')
lines.push('| 指标 | 数值 |')
lines.push('|---|---:|')
lines.push(`| 册数 | ${totals.books} |`)
lines.push(`| 课数 | ${totals.lessons} |`)
lines.push(`| 题量 | ${totals.questions} |`)
lines.push(`| 知识卡 | ${totals.cards} |`)
lines.push(`| 剧情引子 | ${totals.intros} |`)
lines.push(`| 引子配图 | ${totals.introImage} |`)
lines.push(`| 引子朗读 | ${totals.introVoice} |`)
lines.push(`| 先修边 | ${(prereq.edges || []).length} |`)
lines.push('')
lines.push('## 按学科')
lines.push('')
lines.push('| 学科 | 册 | 课 | 题 | 知识卡 | 引子 |')
lines.push('|---|---:|---:|---:|---:|---:|')
for (const [subject, item] of Object.entries(bySubject)) {
  lines.push(`| ${item.label} | ${item.books} | ${item.lessons} | ${item.questions} | ${item.cards} | ${item.intros} |`)
}
lines.push('')
lines.push('## 按册')
lines.push('')
lines.push('| 册 | 学科 | 课 | 题 | 每课最少 | 每课平均 | 知识点 | 知识卡 | 引子 | 引子图 | 引子朗读 | 先修入度 |')
lines.push('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
for (const book of books) {
  lines.push(`| ${book.id} | ${book.subjectLabel} | ${book.lessons} | ${book.questions} | ${book.minPerLesson} | ${book.avgPerLesson} | ${book.points} | ${book.cards} | ${book.introCount} | ${book.introImage} | ${book.introVoice} | ${book.prereqIn} |`)
}
lines.push('')
lines.push('## 需要关注')
lines.push('')
if (!flags.length) lines.push('- 无')
else for (const flag of flags) lines.push(`- ${flag}`)
lines.push('')
lines.push('## 口径')
lines.push('')
lines.push('- 题量、课数、知识点、题型、难度：来自 `src/data/*.json`（以 `quiz-book-map.json` 登记的 25 册为准）。')
lines.push('- 知识卡：来自 `src/static/cards/*.json`；按学科 + 册映射（七上/七下对应 upper/lower）。')
lines.push('- 引子：来自 `src/static/story-intros/*.json`；按册文件统计条目数，配图/朗读按字段是否存在统计。')
lines.push('- 先修入度：来自 `src/static/config/prereq.json` 的 `edges[].to`，按学科+册计数。')

const csvHeader = ['subject', 'book', 'volume', 'lessons', 'questions', 'min_per_lesson', 'max_per_lesson', 'avg_per_lesson', 'points', 'cards', 'intros', 'intro_images', 'intro_voices', 'prereq_in', 'choice', 'judge', 'fill']
const csvRows = [csvHeader.join(',')]
for (const book of books) {
  csvRows.push([
    book.subject,
    book.id,
    book.volume,
    book.lessons,
    book.questions,
    book.minPerLesson,
    book.maxPerLesson,
    book.avgPerLesson,
    book.points,
    book.cards,
    book.introCount,
    book.introImage,
    book.introVoice,
    book.prereqIn,
    book.types.choice || 0,
    book.types.judge || 0,
    book.types.fill || 0
  ].join(','))
}

mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'coverage.md'), `${lines.join('\n')}\n`)
writeFileSync(join(outDir, 'coverage.csv'), `${csvRows.join('\n')}\n`)

console.log(`[coverage] ${totals.books} 册 / ${totals.lessons} 课 / ${totals.questions} 题`)
console.log(`[coverage] 知识卡 ${totals.cards} / 引子 ${totals.intros}（图 ${totals.introImage}，朗读 ${totals.introVoice}）`)
console.log(`[coverage] 输出：${join(outDir, 'coverage.md')}`)
console.log(`[coverage] 输出：${join(outDir, 'coverage.csv')}`)
if (flags.length) console.log(`[coverage] 关注项 ${flags.length} 条，见 coverage.md`)
