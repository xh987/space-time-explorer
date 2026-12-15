#!/usr/bin/env node
/**
 * audit-quiz-corrections.mjs — 题库修正台账生成（只读 + 输出 CSV）
 *
 * 从历史复核/抽检/去重报告中提取题目 ID，核对当前题库：
 *   - 题目是否还存在
 *   - 去重清单要求删除的题是否已删除
 *   - 去重清单要求保留的题是否还在
 *
 * 注意：脚本只能核对“题目是否存在/是否被删”，不能判断答案是否已按建议改对；
 * 这部分保留 human_status 列，由人工盲解/复核后填写。
 *
 * 用法：
 *   node scripts/audit-quiz-corrections.mjs
 *   node scripts/audit-quiz-corrections.mjs --out reports/dev/题库修正台账.csv
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_OUT = join(ROOT, 'reports', 'dev', '题库修正台账.csv')
const ID_RE = /\b(?:ls|md|geo|bio|chem|wh)-[0-9][a-z0-9]*(?:-[a-z0-9]+){1,4}\b/g

const REPORTS = [
  'reports/dev/20261201_历史化学全量复核.md',
  'reports/dev/20261201_地理生物道法全量复核.md',
  'reports/dev/20261201_题库盲解抽样复核.md',
  'reports/dev/20261202_题库真重复清理.md'
]

const args = process.argv.slice(2)
let outFile = DEFAULT_OUT
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--out') outFile = resolve(process.cwd(), args[++i] || '')
  else if (args[i] === '--help' || args[i] === '-h') {
    console.log('用法：node scripts/audit-quiz-corrections.mjs [--out <csv>]')
    process.exit(0)
  }
}

function readJson(file, label) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (err) {
    console.error(`[ledger] ${label} 读取失败：${file}（${err.message}）`)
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

const bookMap = readJson(join(ROOT, 'src', 'packageQuiz', 'quizKit', 'quiz-book-map.json'), 'quiz-book-map.json')
const index = new Map()
for (const book of bookMap) {
  const data = readJson(join(ROOT, 'src', 'data', book.source), book.source)
  for (const q of data) {
    index.set(String(q.id), {
      id: String(q.id),
      subject: book.subject,
      book: book.id,
      lesson: lessonOf(q),
      type: q.type || '',
      answer: q.answer,
      answerText: q.answerText || ''
    })
  }
}

const entries = new Map()
for (const report of REPORTS) {
  const full = join(ROOT, report)
  if (!existsSync(full)) continue
  const text = readFileSync(full, 'utf8')
  for (const line of text.split(/\r?\n/)) {
    const ids = [...new Set(line.match(ID_RE) || [])]
    if (!ids.length) continue

    let deleteIds = []
    let keepIds = []
    const cells = line.split('|').map((cell) => cell.trim())
    const isDuplicateReport = report.includes('题库真重复清理')
    if (isDuplicateReport && cells.length >= 6 && (cells[3] || '').match(ID_RE) && (cells[4] || '').match(ID_RE)) {
      // 去重表：| # | 册/课 | 删除 | 保留 | 理由 |
      // split('|') 后第 0 项为空，删除/保留分别是第 3、4 项
      deleteIds = [...new Set((cells[3] || '').match(ID_RE) || [])]
      keepIds = [...new Set((cells[4] || '').match(ID_RE) || [])]
    } else if (isDuplicateReport && /删除|移除/.test(line) && !/保留/.test(line)) {
      deleteIds = ids
    } else if (isDuplicateReport && /保留/.test(line) && !/删除|移除/.test(line)) {
      keepIds = ids
    } else {
      for (const id of ids) {
        const item = entries.get(id) || { id, reports: new Set(), deleteListed: false, keepListed: false }
        item.reports.add(report)
        entries.set(id, item)
      }
      continue
    }
    if (!deleteIds.length && !keepIds.length) continue

    for (const id of deleteIds) {
      const item = entries.get(id) || { id, reports: new Set(), deleteListed: false, keepListed: false }
      item.reports.add(report)
      item.deleteListed = true
      entries.set(id, item)
    }
    for (const id of keepIds) {
      const item = entries.get(id) || { id, reports: new Set(), deleteListed: false, keepListed: false }
      item.reports.add(report)
      item.keepListed = true
      entries.set(id, item)
    }
  }
}

const rows = []
for (const id of [...entries.keys()].sort()) {
  const meta = entries.get(id)
  const current = index.get(id)
  let status = ''
  if (meta.deleteListed) status = current ? '未删除（需处理）' : '已删除'
  else if (meta.keepListed) status = current ? '保留' : '缺失（需处理）'
  else status = current ? '存在，待人工核对修正' : '缺失（需核对）'
  rows.push({
    id,
    subject: current ? current.subject : '',
    book: current ? current.book : '',
    lesson: current ? current.lesson : '',
    type: current ? current.type : '',
    present: current ? 'yes' : 'no',
    deleteListed: meta.deleteListed ? 'yes' : '',
    keepListed: meta.keepListed ? 'yes' : '',
    status,
    humanStatus: '',
    reports: [...meta.reports].join(';'),
    note: meta.deleteListed && current ? '去重清单要求删除，但当前仍存在' : ''
  })
}

function csv(value) {
  const text = String(value == null ? '' : value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const header = ['id', 'subject', 'book', 'lesson', 'type', 'present', 'delete_listed', 'keep_listed', 'status', 'human_status', 'reports', 'note']
const lines = [header.join(',')]
for (const row of rows) {
  lines.push([
    row.id, row.subject, row.book, row.lesson, row.type, row.present,
    row.deleteListed, row.keepListed, row.status, row.humanStatus, row.reports, row.note
  ].map(csv).join(','))
}

mkdirSync(dirname(outFile), { recursive: true })
writeFileSync(outFile, `${lines.join('\n')}\n`)

const counts = {}
for (const row of rows) counts[row.status] = (counts[row.status] || 0) + 1
console.log(`[ledger] 报告 ${REPORTS.length} 份，提取题目 ID ${rows.length} 个`)
for (const [status, count] of Object.entries(counts)) console.log(`[ledger] ${status}：${count}`)
console.log(`[ledger] 输出：${outFile}`)
