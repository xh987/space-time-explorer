/**
 * 错因归类（纯本地、实时算、不落盘）
 * 输入只用存档里已有的答题记录与题统计，不接服务端、不接大模型。
 * 判定优先级固定：样本不足 → 蒙对 → 记忆未到 → 审题偏差 → 概念混淆。
 */

export const WRONG_CAUSE_RULES = {
  minSample: 2,            // 至少两次作答才判
  minSampleNoTime: 3,      // 全部缺用时的情况下，至少三次作答
  luckySeconds: 3.5,       // 快答对阈值（秒）
  luckyPromoteTimes: 2,    // 累积两次快答对才提示难度偏低
  memoryGapDays: 7,        // 距上次答对至少 7 天
  carelessPerChar: 0.15,   // 阅读下界：0.15 秒/字
  carelessMinSeconds: 3,   // 阅读下界下限
  carelessMaxSeconds: 20,  // 阅读下界上限
  distributionMin: 5       // 单个错因样本 ≥5 才出分布
}

const NEGATION_WORDS = ['不属于', '不包括', '不正确', '不符合', '不能', '不是', '没有', '并非', '错误', '除外', '不']
const ABSOLUTE_WORDS = ['都', '一定', '全部', '只有', '完全', '所有', '从不', '必须', '唯一']

// 本地日期差：按自然日算，不按 24 小时整除
export function daysBetween(fromTs, toTs) {
  if (!fromTs || !toTs) return null
  const a = new Date(fromTs)
  const b = new Date(toTs)
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return null
  const da = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()
  const db = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()
  return Math.round((db - da) / 86400000)
}

function optionText(question, index) {
  if (!question || !Array.isArray(question.options)) return ''
  const v = question.options[index]
  return typeof v === 'string' ? v : ''
}

function hasWord(text, words) {
  const s = String(text || '')
  return words.some((w) => s.includes(w))
}

// 把 answerHistory 按题聚合一次，避免逐题重复扫 500 条
export function buildCauseContext(store) {
  const history = Array.isArray(store && store.answerHistory) ? store.answerHistory : []
  const stats = (store && store.questionStats) || {}
  const byId = {}
  for (const item of history) {
    if (!item || !item.questionId) continue
    if (!byId[item.questionId]) byId[item.questionId] = []
    byId[item.questionId].push(item)
  }
  Object.keys(byId).forEach((id) => {
    byId[id].sort((a, b) => (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0))
  })
  return { byId, stats }
}

/**
 * 判定单题错因。
 * @returns {{cause:string, confidence:'high'|'medium'|'low', exit:string, evidence:object, observed:boolean}}
 */
export function getWrongCause(question, ctx) {
  const id = question && question.id
  const stats = (ctx && ctx.stats && ctx.stats[id]) || {}
  const attempts = (ctx && ctx.byId && ctx.byId[id]) || []

  const n = attempts.length || Number(stats.count) || 0
  const timed = attempts.filter((a) => Number(a.timeSpent) > 0)
  const answered = attempts.filter((a) => a.userAnswer !== null && a.userAnswer !== undefined)
  const wrongs = attempts.filter((a) => !a.isCorrect)
  const corrects = attempts.filter((a) => a.isCorrect)

  // 题统计兜底：历史被 500 条裁掉后仍能取到总错数
  const fallbackWrong = Math.max(0, Number(stats.count || 0) - Number(stats.correct || 0))
  const w = attempts.length ? wrongs.length : fallbackWrong
  const last = attempts.length ? attempts[attempts.length - 1] : null
  const lastCorrect = corrects.length ? corrects[corrects.length - 1] : null
  const lastWrong = wrongs.length ? wrongs[wrongs.length - 1] : null

  const evidence = { n, w, timed: timed.length, lastCorrectAt: lastCorrect ? lastCorrect.timestamp : null }

  // P0 样本不足
  if (n < WRONG_CAUSE_RULES.minSample) {
    return result('insufficient', 'low', 'review', evidence, false)
  }
  // 500 条历史被裁掉后：用题统计里最后一次对/错时间兜底，老错题不再一律「样本不足」
  if (!attempts.length) {
    const wrongAt = Number(stats.lastWrongAt) || 0
    const correctAt = Number(stats.lastCorrectAt) || 0
    if (!wrongAt) return result('insufficient', 'low', 'review', evidence, false)
    const gap = daysBetween(correctAt, wrongAt)
    if (gap !== null && gap >= WRONG_CAUSE_RULES.memoryGapDays) {
      return result('memory', 'medium', 'review', evidence, false)
    }
    if (w >= 2) return result('confusion', 'medium', 'card', evidence, false)
    return result('insufficient', 'low', 'review', evidence, false)
  }
  if (!timed.length && n < WRONG_CAUSE_RULES.minSampleNoTime) {
    return result('insufficient', 'low', 'review', evidence, false)
  }
  if (!answered.length) {
    return result('insufficient', 'low', 'review', evidence, false)
  }

  const lastCorrectIdx = lastCorrect ? attempts.indexOf(lastCorrect) : -1
  const fastCorrects = attempts.filter(
    (a, i) => a.isCorrect && Number(a.timeSpent) > 0 && Number(a.timeSpent) <= WRONG_CAUSE_RULES.luckySeconds
  )
  // 快答对之后又答错：回溯确认是蒙对
  const confirmedLucky = fastCorrects.find((a) => attempts.indexOf(a) < attempts.length - 1 && attempts.slice(attempts.indexOf(a) + 1).some((x) => !x.isCorrect))
  const lastIsFastCorrect =
    last && last.isCorrect && Number(last.timeSpent) > 0 && Number(last.timeSpent) <= WRONG_CAUSE_RULES.luckySeconds
  const hadWrongBefore = w >= 1

  // P1 蒙对：必须是「先错过、后来快答对」
  if (lastIsFastCorrect && hadWrongBefore) {
    const observed = fastCorrects.length < WRONG_CAUSE_RULES.luckyPromoteTimes
    return result('lucky', 'medium', observed ? 'review' : 'lower-level', evidence, observed)
  }
  if (confirmedLucky && last && !last.isCorrect) {
    return result('lucky', 'medium', 'lower-level', evidence, false)
  }

  // P2 记忆未到：曾经答对过 + 距上次答对够久；与错在哪个选项无关
  if (last && !last.isCorrect && lastCorrect && hadWrongBefore) {
    const gap = daysBetween(lastCorrect.timestamp, last.timestamp)
    if (gap !== null && gap >= WRONG_CAUSE_RULES.memoryGapDays) {
      return result('memory', 'high', 'review', evidence, false)
    }
  }

  if (last && !last.isCorrect) {
    const wrongOption = last.userAnswer
    const opts = Array.isArray(question && question.options) ? question.options : []
    const correctIndex = Number(question && question.answer)
    const correctText = optionText(question, correctIndex)
    const chosenText = optionText(question, wrongOption)
    const stem = String((question && question.content) || '')
    const stemChars = stem.replace(/\s/g, '').length

    // P3 审题偏差：只看两个可证伪信号
    const readLower = Math.min(
      WRONG_CAUSE_RULES.carelessMaxSeconds,
      Math.max(WRONG_CAUSE_RULES.carelessMinSeconds, stemChars * WRONG_CAUSE_RULES.carelessPerChar)
    )
    evidence.readLower = Math.round(readLower * 10) / 10
    const tooFastForStem = Number(last.timeSpent) > 0 && Number(last.timeSpent) < readLower
    const stemNegated = hasWord(stem, NEGATION_WORDS)
    const choseOpposite =
      stemNegated &&
      !!chosenText &&
      (hasWord(chosenText, ABSOLUTE_WORDS) ||
        hasWord(chosenText, NEGATION_WORDS) !== hasWord(correctText, NEGATION_WORDS))
    evidence.stemChars = stemChars
    if (tooFastForStem || choseOpposite) {
      return result('careless', 'high', 'same-type', evidence, false)
    }

    // P4 概念混淆：只用题级证据
    const uniqWrong = new Set(wrongs.filter((a) => a.userAnswer !== null && a.userAnswer !== undefined).map((a) => String(a.userAnswer)))
    const repeatedSame = w >= 2 && uniqWrong.size === 1
    if (w >= 2 && (uniqWrong.size >= 2 || repeatedSame)) {
      return result('confusion', 'high', 'card', evidence, false)
    }
    // 单次错且无审题信号：仍归概念混淆，但置信度低，界面不显示结论
    return result('confusion', 'low', 'card', evidence, false)
  }

  // 最近一次不是错答（已在复习队列里且已答对）：按样本不足处理，不下结论
  return result('insufficient', 'low', 'review', evidence, false)
}

function result(cause, confidence, exit, evidence, observed) {
  return { cause, confidence, exit, evidence, observed: !!observed }
}

export const CAUSE_META = {
  confusion: { label: '概念混淆', exit: 'card' },
  careless: { label: '审题偏差', exit: 'same-type' },
  memory: { label: '记忆未到', exit: 'review' },
  lucky: { label: '蒙对', exit: 'lower-level' },
  insufficient: { label: '样本不足', exit: 'review' }
}

// 错因分布：只统计「中」以上置信度，单类样本 ≥5 才返回
export function getCauseDistribution(store) {
  const ctx = buildCauseContext(store)
  const wrongs = Array.isArray(store && store.wrongQuestions) ? store.wrongQuestions : []
  const counts = { confusion: 0, careless: 0, memory: 0, lucky: 0 }
  for (const q of wrongs) {
    const r = getWrongCause(q, ctx)
    if (r.confidence === 'low') continue
    if (counts[r.cause] === undefined) continue
    counts[r.cause] += 1
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const min = WRONG_CAUSE_RULES.distributionMin
  const items = Object.keys(counts)
    .filter((k) => counts[k] >= min)
    .map((k) => ({ cause: k, label: CAUSE_META[k].label, count: counts[k], percent: Math.round((counts[k] / total) * 100) }))
  return { total, min, items }
}
