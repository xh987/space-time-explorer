#!/usr/bin/env node
/**
 * audit-quiz-sample.mjs — 分层抽检样本生成（只读 + CSV）
 *
 * 按「学科 → 册 → 题型」分层，固定种子抽取固定数量题目，供人工盲解。
 * 默认 200 题，种子 20261215；输出不含答案，避免先看答案。
 *
 * 用法：
 *   node scripts/audit-quiz-sample.mjs
 *   node scripts/audit-quiz-sample.mjs --count 200 --seed 20261215
 *   node scripts/audit-quiz-sample.mjs --with-answer
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const BOOK_MAP = join(ROOT, 'src', 'packageQuiz', 'quizKit', 'quiz-book-map.json')
const DEFAULT_OUT = join(ROOT, 'reports', 'content')
const SUBJECT_LABEL = { history: '历史', morality: '道法', geography: '地理', biology: '生物', chemistry: '化学' }

const args = process.argv.slice(2)
let count = 200
let seed = 20261215
let outDir = DEFAULT_OUT
let withAnswer = false
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--count') count = Number(args[++i])
  else if (args[i] === '--seed') seed = Number(args[++i])
  else if (args[i] === '--out') outDir = resolve(process.cwd(), args[++i] || '')
  else if (args[i] === '--with-answer') withAnswer = true
  else if (args[i] === '--help' || args[i] === '-h') {
    console.log('用法：node scripts/audit-quiz-sample.mjs [--count 200] [--seed 20261215] [--out <dir>] [--with-answer]')
    process.exit(0)
  }
}
if (!Number.isInteger(count) || count <= 25) {
  console.error('[sample] count 必须是大于 25 的整数（保证每册至少 1 题）')
  process.exit(1)
}

function readJson(file, label) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (err) {
    console.error(`[sample] ${label} 读取失败：${file}（${err.message}）`)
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

function hashString(text) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function mulberry32(seedValue) {
  let a = seedValue >>> 0
  return function next() {
    a += 0x6D2B79F5
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function allocate(total, items, minEach = 1) {
  if (total < items.length * minEach) {
    throw new Error(`无法分配 ${total} 题到 ${items.length} 个分组（每组至少 ${minEach}）`)
  }
  const result = new Map(items.map((item) => [item.key, minEach]))
  let remaining = total - items.length * minEach
  const weightSum = items.reduce((sum, item) => sum + item.weight, 0) || 1
  const raw = items.map((item) => ({ key: item.key, value: (remaining * item.weight) / weightSum }))
  let used = 0
  for (const item of raw) {
    const give = Math.min(Math.floor(item.value), (items.find((x) => x.key === item.key).max || Infinity) - minEach)
    result.set(item.key, result.get(item.key) + Math.max(0, give))
    used += Math.max(0, give)
  }
  const remainders = raw
    .map((item) => ({ ...item, rest: item.value - Math.floor(item.value) }))
    .sort((a, b) => b.rest - a.rest)
  let left = remaining - used
  let cursor = 0
  while (left > 0 && remainders.length) {
    const item = remainders[cursor % remainders.length]
    const max = items.find((x) => x.key === item.key).max
    if (result.get(item.key) < max) {
      result.set(item.key, result.get(item.key) + 1)
      left -= 1
    }
    cursor += 1
    if (cursor > remainders.length * 1000) break
  }
  return result
}

function shuffle(list, rand) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function csv(value) {
  const text = String(value == null ? '' : value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const bookMap = readJson(BOOK_MAP, 'quiz-book-map.json')
const books = bookMap.map((book) => {
  const data = readJson(join(ROOT, 'src', 'data', book.source), book.source)
  return {
    ...book,
    data,
    byType: data.reduce((acc, q) => {
      const type = q.type || 'unknown'
      ;(acc[type] = acc[type] || []).push(q)
      return acc
    }, {})
  }
})

const subjectItems = Object.keys(SUBJECT_LABEL)
  .map((subject) => {
    const rows = books.filter((book) => book.subject === subject)
    return { key: subject, weight: rows.reduce((sum, book) => sum + book.data.length, 0), max: rows.reduce((sum, book) => sum + book.data.length, 0) }
  })
  .filter((item) => item.weight > 0)

const subjectQuota = allocate(count, subjectItems, 1)
const picked = []

for (const subject of subjectItems.map((item) => item.key)) {
  const subjectBooks = books.filter((book) => book.subject === subject)
  const bookQuota = allocate(
    subjectQuota.get(subject),
    subjectBooks.map((book) => ({ key: book.id, weight: book.data.length, max: book.data.length })),
    1
  )
  for (const book of subjectBooks) {
    const quota = bookQuota.get(book.id)
    const types = Object.keys(book.byType)
    const typeItems = types.map((type) => ({ key: type, weight: book.byType[type].length, max: book.byType[type].length }))
    const typeQuota = allocate(quota, typeItems, 0)
    const rand = mulberry32(hashString(`${seed}:${book.id}`))
    for (const type of types) {
      const take = typeQuota.get(type)
      if (!take) continue
      const pool = shuffle(book.byType[type], rand).slice(0, take)
      for (const q of pool) {
        picked.push({
          id: q.id,
          subject,
          subjectLabel: SUBJECT_LABEL[subject],
          book: book.id,
          volume: book.volume,
          lesson: lessonOf(q),
          type: q.type || '',
          difficulty: q.difficulty || '',
          content: q.content || q.question || '',
          options: Array.isArray(q.options) ? q.options.join(' | ') : '',
          answer: q.answer,
          answerText: q.answerText || '',
          explanation: q.explanation || ''
        })
      }
    }
  }
}

picked.sort((a, b) => a.subject.localeCompare(b.subject) || a.book.localeCompare(b.book) || String(a.id).localeCompare(String(b.id)))

const header = ['id', 'subject', 'book', 'volume', 'lesson', 'type', 'difficulty', 'content', 'options', 'verdict', 'suggested_answer', 'note']
if (withAnswer) header.push('answer', 'answer_text', 'explanation')
const lines = [header.join(',')]
for (const row of picked) {
  const cells = [row.id, row.subject, row.book, row.volume, row.lesson, row.type, row.difficulty, row.content, row.options, '', '', '']
  if (withAnswer) cells.push(row.answer, row.answerText, row.explanation)
  lines.push(cells.map(csv).join(','))
}

mkdirSync(outDir, { recursive: true })
const suffix = withAnswer ? '-answer' : ''
const outFile = join(outDir, `quiz-sample-${seed}${suffix}.csv`)
writeFileSync(outFile, `${lines.join('\n')}\n`)

console.log(`[sample] 种子 ${seed}，抽取 ${picked.length} 题（目标 ${count}）`)
for (const subject of subjectItems.map((item) => item.key)) {
  const rows = picked.filter((item) => item.subject === subject)
  console.log(`[sample] ${SUBJECT_LABEL[subject]}：${rows.length} 题 / ${new Set(rows.map((item) => item.book)).size} 册`)
}
console.log(`[sample] 输出：${outFile}`)
console.log('[sample] 盲解后填写 verdict（pass/fail）与 suggested_answer，再运行 --with-answer 生成对照表')
