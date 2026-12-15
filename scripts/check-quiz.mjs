#!/usr/bin/env node
/**
 * check-quiz.mjs — 题库构建前体检
 *
 * 只读 src/data 下的题库源文件（以 quiz-book-map.json 登记的册为准）：
 *   - id 唯一与格式
 *   - 选择题 answer 下标与 answerText 一致
 *   - 选项不重复
 *   - 判断题 answer 为布尔
 *   - 填空题 answer 非空
 *   - 每题至少一个真知识点标签（排除层级词与课号标签）
 *   - 每个 book+lesson 至少 3 题
 *   - 题干与选项完全重复
 *   - 每册每课在 data/static 两份引子里都有对应条目（阻断）
 *   - 引子条目的 open / 3 条 clues / close 是否完整（提醒，不阻断）
 *
 * 阻断问题会打印清单并以非 0 退出，由 build:h5 的 && 链路阻断构建；
 * 引子字段缺失属于存量内容待补，只提醒不阻断。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = join(ROOT, 'src', 'data')
const MAP_PATH = join(ROOT, 'src', 'packageQuiz', 'quizKit', 'quiz-book-map.json')
// 引子同时维护两份：data 供小程序，static 供 H5 运行时
const INTRO_DIRS = [
  { label: 'data', dir: join(ROOT, 'src', 'data', 'story-intros') },
  { label: 'static', dir: join(ROOT, 'src', 'static', 'story-intros') }
]

// 题号形如 ls-7b-21-tl01 / md-8a-3-c001 / wh-9a-1-q002
const ID_PATTERN = /^[a-z]{2,4}-\d[ab]-[a-z0-9]+(?:-[a-z0-9]+)*$/
// 课号标签，兼容「八上第17节」这类带册前缀的写法
const LESSON_TAG = /^(?:[^\d第]*)?第\d+[课节]$/
// 认知层级 / 题型词，不是知识点
const LEVEL_WORDS = new Set(['识记', '理解', '应用', '分析', '分析评价', '核心概念', '基础知识'])
const KNOWN_TYPES = new Set(['choice', 'judge', 'fill'])

const bookMap = JSON.parse(readFileSync(MAP_PATH, 'utf8'))

const issues = []
const issue = (kind, book, id, detail) => issues.push({ kind, book, id, detail })
// 引子字段不完整只提醒：老数据按设计允许缺 clues，不阻断构建
const warnings = []
const warn = (kind, book, id, detail) => warnings.push({ kind, book, id, detail })

const idOwners = new Map()
const seenItems = new Map()
let bookCount = 0
let total = 0
let badQuestions = 0

function splitTags(tags) {
  const out = []
  if (!Array.isArray(tags)) return out
  for (const tag of tags) {
    if (typeof tag !== 'string') continue
    for (const part of tag.split('|')) {
      const name = part.trim()
      if (name) out.push(name)
    }
  }
  return out
}

function lessonOf(q) {
  const explicit = Number(q.lesson)
  if (Number.isInteger(explicit) && explicit > 0) return explicit
  const third = String(q.id || '').split('-')[2]
  if (/^\d+$/.test(third)) return Number(third)
  const tag = (Array.isArray(q.tags) ? q.tags : []).find(
    (t) => typeof t === 'string' && /^第\d+[课节]$/.test(t)
  )
  return tag ? Number(tag.replace(/\D/g, '')) : 0
}

// 册别 → 引子文件名：history/grade7b → history-7b，chemistry/grade8a → chemistry-8a
function introKeyOf(item) {
  const matched = String(item.volume || '').match(/(\d[ab])$/)
  return matched ? `${item.subject}-${matched[1]}` : ''
}

function introProblems(entry) {
  if (!entry || typeof entry !== 'object') return ['条目不是对象']
  const out = []
  if (typeof entry.open !== 'string' || !entry.open.trim()) out.push('缺 open')
  if (!Array.isArray(entry.clues)) {
    out.push('缺 clues（应 3 条）')
  } else if (entry.clues.length !== 3) {
    out.push(`clues ${entry.clues.length} 条（应 3 条）`)
  } else if (entry.clues.some((c) => typeof c !== 'string' || !c.trim())) {
    out.push('clues 有空项')
  }
  if (typeof entry.close !== 'string' || !entry.close.trim()) out.push('缺 close')
  return out
}

for (const item of bookMap) {
  if (!item || item.empty) continue
  const book = item.id || item.source
  const src = join(DATA_DIR, item.source)

  let list
  try {
    list = JSON.parse(readFileSync(src, 'utf8'))
  } catch (err) {
    issue('文件', book, '-', `读取/解析失败：${err.message}`)
    continue
  }
  if (!Array.isArray(list)) {
    issue('文件', book, '-', '题库文件不是题目数组')
    continue
  }

  bookCount++
  const lessonCounts = new Map()
  const lessonTags = new Set()

  for (const q of list) {
    total++
    if (!q || typeof q !== 'object') {
      badQuestions++
      issue('题目结构', book, '-', '题目不是对象')
      continue
    }

    let bad = false
    const fail = (kind, detail) => {
      bad = true
      issue(kind, book, String(q.id || '-'), detail)
    }

    // id 唯一与格式
    if (typeof q.id !== 'string' || !ID_PATTERN.test(q.id)) {
      fail('id 格式', `id=${JSON.stringify(q.id)}`)
    } else if (idOwners.has(q.id)) {
      fail('id 重复', `与 ${idOwners.get(q.id)} 重复`)
    } else {
      idOwners.set(q.id, `${book}/${q.id}`)
    }

    // 选项不重复
    if (Array.isArray(q.options)) {
      const opts = q.options.map((o) => String(o).trim())
      if (new Set(opts).size !== opts.length) {
        fail('选项重复', JSON.stringify(q.options))
      }
    }

    // 分题型校验
    if (!KNOWN_TYPES.has(q.type)) {
      fail('题型未知', `type=${JSON.stringify(q.type)}`)
    } else if (q.type === 'choice') {
      if (!Array.isArray(q.options) || q.options.length === 0) {
        fail('选择题答案', '缺少 options')
      } else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
        fail('选择题答案', `answer=${JSON.stringify(q.answer)} 越界（选项 ${q.options.length} 个）`)
      } else if (String(q.answerText ?? '').trim() !== String(q.options[q.answer]).trim()) {
        fail(
          '选择题答案',
          `answerText=${JSON.stringify(q.answerText)} ≠ options[${q.answer}]=${JSON.stringify(q.options[q.answer])}`
        )
      }
    } else if (q.type === 'judge') {
      if (typeof q.answer !== 'boolean') {
        fail('判断题答案', `answer=${JSON.stringify(q.answer)} 不是布尔`)
      }
    } else if (q.type === 'fill') {
      const empty = Array.isArray(q.answer)
        ? q.answer.length === 0 || q.answer.every((v) => String(v).trim() === '')
        : q.answer == null || String(q.answer).trim() === ''
      if (empty) fail('填空题答案', `answer=${JSON.stringify(q.answer)}`)
    }

    // 至少一个真知识点标签
    const tags = Array.isArray(q.tags) ? q.tags : []
    for (const tag of tags) {
      if (typeof tag === 'string' && LESSON_TAG.test(tag)) lessonTags.add(tag)
    }
    const points = splitTags(tags).filter((t) => !LEVEL_WORDS.has(t) && !LESSON_TAG.test(t))
    if (!points.length) {
      fail('缺知识点', `tags=${JSON.stringify(tags)}`)
    }

    // 题干与选项完全重复（跨册）
    const contentKey = String(q.content ?? '').replace(/\s+/g, '')
    const optionsKey = Array.isArray(q.options)
      ? q.options.map((o) => String(o).trim()).join('\u0001')
      : ''
    const itemKey = `${contentKey}\u0000${optionsKey}`
    if (seenItems.has(itemKey)) {
      fail('题干与选项完全重复', `与 ${seenItems.get(itemKey)} 重复`)
    } else {
      seenItems.set(itemKey, `${book}/${q.id}`)
    }

    if (bad) badQuestions++

    const lesson = lessonOf(q)
    lessonCounts.set(lesson, (lessonCounts.get(lesson) || 0) + 1)
  }

  // 每个 book+lesson 至少 3 题
  for (const [lesson, count] of lessonCounts) {
    if (count < 3) {
      issue('课题量不足', book, lesson > 0 ? `第${lesson}课` : '未分课', `${count} 题（< 3）`)
    }
  }

  // 引子覆盖与结构：data（小程序）与 static（H5）两份都要有
  const introKey = introKeyOf(item)
  if (!introKey) {
    issue('引子册名', book, '-', `无法从 volume=${JSON.stringify(item.volume)} 推导引子文件名`)
  } else {
    const introBooks = {}
    const missingFiles = []
    for (const dir of INTRO_DIRS) {
      const file = join(dir.dir, `${introKey}.json`)
      if (!existsSync(file)) {
        missingFiles.push(dir.label)
        introBooks[dir.label] = null
        continue
      }
      try {
        introBooks[dir.label] = JSON.parse(readFileSync(file, 'utf8'))
      } catch (err) {
        introBooks[dir.label] = null
        issue('引子文件', book, '-', `${dir.label}/${introKey}.json 解析失败：${err.message}`)
      }
    }
    if (missingFiles.length) {
      issue('缺引子文件', book, '-', `${introKey}.json 缺少于 ${missingFiles.join('/')}`)
    }

    // 每册每课都必须能按题库课号标签查到引子条目
    for (const tag of lessonTags) {
      const missingDirs = INTRO_DIRS
        .filter((dir) => introBooks[dir.label] && !(tag in introBooks[dir.label]))
        .map((dir) => dir.label)
      if (missingDirs.length) {
        issue('缺引子', book, tag, `缺少于 ${missingDirs.join('/')}（${introKey}.json）`)
      }

      // 结构：open / 3 条 clues / close；两份副本的同类缺失合并成一条
      const problemDirs = new Map()
      for (const dir of INTRO_DIRS) {
        const data = introBooks[dir.label]
        if (!data || !(tag in data)) continue
        for (const problem of introProblems(data[tag])) {
          if (!problemDirs.has(problem)) problemDirs.set(problem, [])
          problemDirs.get(problem).push(dir.label)
        }
      }
      if (problemDirs.size) {
        const detail = [...problemDirs]
          .map(([problem, labels]) => `${problem}（${labels.join('/')}）`)
          .join('；')
        warn('引子字段', book, tag, detail)
      }
    }

    // 引子里没有对应课的孤立键
    const orphanDirs = new Map()
    for (const dir of INTRO_DIRS) {
      const data = introBooks[dir.label]
      if (!data || typeof data !== 'object') continue
      for (const key of Object.keys(data)) {
        if (lessonTags.has(key)) continue
        if (!orphanDirs.has(key)) orphanDirs.set(key, [])
        orphanDirs.get(key).push(dir.label)
      }
    }
    for (const [key, labels] of orphanDirs) {
      warn('多余引子', book, key, `无对应课（${labels.join('/')}）`)
    }
  }
}

function printWarnings() {
  if (!warnings.length) return
  console.log(`[check-quiz] ⚠ 引子提醒 ${warnings.length} 条（不阻断）：`)
  const groups = new Map()
  for (const item of warnings) {
    const key = `${item.kind}\u0000${item.book}\u0000${item.detail}`
    if (!groups.has(key)) {
      groups.set(key, { kind: item.kind, book: item.book, detail: item.detail, ids: [] })
    }
    groups.get(key).ids.push(item.id)
  }
  for (const group of groups.values()) {
    console.log(`  · [${group.kind}] ${group.book} / ${group.ids.join('、')} ${group.detail}`)
  }
}

const kinds = [...new Set(issues.map((i) => i.kind))]
console.log(`[check-quiz] 体检 ${bookCount} 册 / ${total} 题`)

if (issues.length) {
  console.log(`[check-quiz] 通过 ${total - badQuestions} 题，阻断问题 ${issues.length} 个（${kinds.length} 类）`)
  console.log('[check-quiz] ✖ 阻断清单：')
  for (const item of issues) {
    console.log(`  · [${item.kind}] ${item.book} / ${item.id} ${item.detail}`)
  }
  printWarnings()
  console.log(`[check-quiz] 失败：存在 ${issues.length} 个阻断问题`)
  process.exit(1)
}

if (warnings.length) {
  console.log(`[check-quiz] 通过 ${total} 题，0 个阻断问题，引子提醒 ${warnings.length} 条`)
  printWarnings()
  console.log('[check-quiz] ✅ 题库校验通过')
  process.exit(0)
}

console.log(`[check-quiz] 通过 ${total} 题，0 个问题`)
console.log('[check-quiz] ✅ 全部通过')
process.exit(0)
