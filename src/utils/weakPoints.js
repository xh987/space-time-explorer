/**
 * 薄弱点统计（纯函数，不读存档、不写存储）
 *
 * 错误率口径：知识点下所有练过的题，累计错误次数 / 累计作答次数。
 * - 一次作答记 1 次；答错记 1 次错误。
 * - 重做、复习、小卷、错题卷、薄弱点练习都会累加，所以答对一次后错误率必然下降。
 * - 只统计至少错过的知识点；按错误率降序，其次错误次数、作答次数。
 */

import { getQuestionSubjectId } from './reviewQueue'

const SUBJECT_NAMES = {
  history: '历史',
  morality: '道德与法治',
  geography: '地理',
  biology: '生物',
  chemistry: '化学'
}

// 标签结构：真正的知识点在前，后面会跟题型/能力/单元/册次等标记。
// 一旦遇到标记就停止，避免把「第五单元」「G2」「概念理解」当成知识点。
const MARKER_LABELS = new Set([
  '识记', '理解', '应用', '分析', '分析评价', '综合', '创造', '评价',
  '运用', '探究', '比较', '归纳', '迁移',
  '基础知识', '核心概念', '特征', '成因', '影响', '后果', '时间事件',
  '概念理解', '概念识记', '基础识记', '时间识记', '人物识记', '地点识记',
  '数据识记', '史实识记', '内容理解', '口号理解', '碑文理解', '材料分析',
  '材料推断', '综合应用', '情境应用', '比较辨析', '因果分析', '跨课比较',
  '影响评价', '意义评价', '观点评价', '人物评价', '历史评价', '综合评价',
  '历史意义', '判断题', '选择题', '填空题', '材料题', '开放题', '简答题'
])
const LESSON_TAG_RE = /^\s*第\s*[\d一二三四五六七八九十百]+\s*(?:课|节|单元)\s*$/
const GRADE_TAG_RE = /^\s*G\d+\s*$/i
const GENERIC_SUFFIX_RE = /(分析|理解|评价|识记|应用|比较|归纳|概括|辨析|推断|说明|论证|探究)$/

export function isKnowledgePointLabel(label) {
  const text = String(label == null ? '' : label).trim()
  if (!text) return false
  if (LESSON_TAG_RE.test(text)) return false
  if (GRADE_TAG_RE.test(text)) return false
  if (MARKER_LABELS.has(text)) return false
  if (GENERIC_SUFFIX_RE.test(text)) return false
  return text.length >= 2
}

// 单题展示用：跳过课标签，取第一个真正的知识点，
// 避免把「第二单元」「G2」「概念理解」这类标记当成知识点
export function getPrimaryKnowledgePoint(question) {
  const tags = question && Array.isArray(question.tags) ? question.tags : []
  for (let i = 1; i < tags.length; i++) {
    if (isKnowledgePointLabel(tags[i])) return String(tags[i])
  }
  return ''
}

// 按标签顺序取连续知识点：前缀的单元/册次/题型标记跳过，
// 一旦进入知识点区段，遇到能力/题型标记就停止
function leadingPoints(labels, tagIds) {
  const points = []
  let started = false
  for (const tagId of tagIds || []) {
    const label = labels[tagId]
    if (isKnowledgePointLabel(label)) {
      started = true
      if (!points.includes(label)) points.push(label)
      continue
    }
    if (started) break
  }
  return points
}

// 供学情报告等只读聚合复用：从 kp-index 的标签下标里取连续知识点
export function knowledgePointsOfTags(labels, tagIds) {
  return leadingPoints(labels, tagIds)
}

export function subjectNameOf(subjectId) {
  return SUBJECT_NAMES[subjectId] || subjectId || '未分科'
}

function toStat(attempts, correct) {
  const total = Math.max(0, Number(attempts) || 0)
  const right = Math.min(total, Math.max(0, Number(correct) || 0))
  const wrong = Math.max(0, total - right)
  return {
    attempts: total,
    correct: right,
    wrong,
    errorRate: total > 0 ? wrong / total : 0
  }
}

function pushAgg(map, subject, label, stat, volume) {
  const key = `${subject}|${label}`
  let item = map.get(key)
  if (!item) {
    item = {
      key,
      subject,
      subjectName: subjectNameOf(subject),
      label,
      attempts: 0,
      correct: 0,
      wrong: 0,
      volumes: new Set()
    }
    map.set(key, item)
  }
  item.attempts += stat.attempts
  item.correct += stat.correct
  item.wrong += stat.wrong
  if (volume) item.volumes.add(volume)
}

function finalize(map) {
  return [...map.values()]
    .map((item) => ({
      key: item.key,
      subject: item.subject,
      subjectName: item.subjectName,
      label: item.label,
      attempts: item.attempts,
      correct: item.correct,
      wrong: item.wrong,
      errorRate: item.attempts > 0 ? item.wrong / item.attempts : 0,
      volumes: [...item.volumes]
    }))
    .filter((item) => item.wrong > 0)
    .sort((a, b) => (
      b.errorRate - a.errorRate ||
      b.wrong - a.wrong ||
      b.attempts - a.attempts ||
      (a.subject < b.subject ? -1 : a.subject > b.subject ? 1 : 0) ||
      (a.label < b.label ? -1 : a.label > b.label ? 1 : 0)
    ))
}

/**
 * 基于知识点索引（loadKpIndex 的结果）汇总全库已作答题目。
 *
 * @param {{ labels: string[], items: Array<{qid:string,subject:string,tags:number[],volume:string}> }} index
 * @param {Object} questionStats 题号 → { count, correct }
 * @returns {Array} 已按错误率降序排好的知识点
 */
export function buildWeakPointsFromIndex(index, questionStats) {
  const map = new Map()
  const stats = questionStats && typeof questionStats === 'object' ? questionStats : {}
  const labels = (index && index.labels) || []
  const items = (index && index.items) || []
  const byQid = new Map()
  items.forEach((item) => {
    if (item && item.qid) byQid.set(item.qid, item)
  })
  Object.keys(stats).forEach((qid) => {
    const item = byQid.get(qid)
    if (!item) return
    const raw = stats[qid] || {}
    const stat = toStat(raw.count, raw.correct)
    if (stat.attempts <= 0) return
    leadingPoints(labels, item.tags).forEach((label) => {
      pushAgg(map, item.subject, label, stat, item.volume)
    })
  })
  return finalize(map)
}

/**
 * 索引不可用时的兜底：只按错题快照里的知识点聚合。
 * 统计仍取 questionStats；缺失时按错题次数当作「全错」。
 */
export function buildWeakPointsFromWrong(wrongQuestions, questionStats) {
  const map = new Map()
  const stats = questionStats && typeof questionStats === 'object' ? questionStats : {}
  ;(Array.isArray(wrongQuestions) ? wrongQuestions : []).forEach((q) => {
    if (!q || !q.id) return
    const subject = getQuestionSubjectId(q.id)
    // 题库标签是 [课, 知识点..., 认知]；跳过课标签后取连续知识点
    const points = []
    let started = false
    for (const label of (Array.isArray(q.tags) ? q.tags.slice(1) : [])) {
      if (isKnowledgePointLabel(label)) {
        started = true
        if (!points.includes(String(label))) points.push(String(label))
        continue
      }
      if (started) break
    }
    const raw = stats[q.id]
    const stat = raw
      ? toStat(raw.count, raw.correct)
      : toStat(Math.max(1, Number(q.wrongCount) || 1), 0)
    if (stat.attempts <= 0 || stat.wrong <= 0) return
    points.forEach((label) => pushAgg(map, subject, label, stat, ''))
  })
  return finalize(map)
}

/**
 * 从某知识点的题目池里挑一轮练习：先出错过/练过的题，再补没练过的；同优先级随机。
 */
export function pickWeakPracticeQuestions(pool, label, wrongIds, questionStats, limit = 10, rng = Math.random) {
  const text = String(label || '')
  const list = (Array.isArray(pool) ? pool : []).filter(q =>
    q && q.id && Array.isArray(q.tags) && q.tags.indexOf(text) >= 0)
  const priority = (q) => {
    if (wrongIds && wrongIds.has(q.id)) return 0
    const stat = questionStats && questionStats[q.id]
    return stat && Number(stat.count) > 0 ? 1 : 2
  }
  const shuffled = list
    .map((q, index) => ({ q, index, band: priority(q), salt: rng() }))
    .sort((a, b) => (a.band - b.band) || (a.salt - b.salt))
    .map((item) => item.q)
  const max = Math.max(1, Number(limit) || 10)
  return shuffled.slice(0, max)
}

export function formatErrorRate(rate) {
  return `${Math.round(Math.max(0, Math.min(1, Number(rate) || 0)) * 100)}%`
}
