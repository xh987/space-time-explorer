/**
 * 同类变式选取（纯函数，不读存档、不发奖励）
 *
 * 错题复习不出原题，按「同知识点、同难度、不同题目」找同类变式：
 *   L1 同册 + 同课 + 同知识点 + 同难度 + 同题型
 *   L2 同册 + 同课 + 同题型（知识点放宽）
 *   L3 同册 + 同难度 + 同题型（课放宽）
 * 三级都取不到 → degraded，由 reviewQueue 走「原题两日各对一次」降级毕业。
 */

import { getQuestionSubjectId, getQuestionVolumeId } from './reviewQueue'

export const VARIANT_TIER = {
  POINT: 1,
  LESSON: 2,
  VOLUME: 3,
  DEGRADED: 4
}

export const COGNITIVE_LEVELS = ['识记', '理解', '应用', '分析', '分析评价', '综合', '创造']

export function getQuestionLesson(question) {
  const tags = question && Array.isArray(question.tags) ? question.tags : []
  return tags[0] || ''
}

// 知识点取 tags[1]：25 册题目标签统一为 [课, 知识点..., 认知层级]
export function getQuestionPoint(question) {
  const tags = question && Array.isArray(question.tags) ? question.tags : []
  return tags.length > 1 ? String(tags[1] || '') : ''
}

export function getQuestionLevelTag(question) {
  const tags = question && Array.isArray(question.tags) ? question.tags : []
  const last = tags.length ? String(tags[tags.length - 1] || '') : ''
  return COGNITIVE_LEVELS.includes(last) ? last : ''
}

function sameVolume(a, b) {
  const va = getQuestionVolumeId(a && a.id)
  const vb = getQuestionVolumeId(b && b.id)
  return !!va && va === vb
}

function sameLesson(a, b) {
  return !!getQuestionLesson(a) && getQuestionLesson(a) === getQuestionLesson(b)
}

function samePoint(a, b) {
  return !!getQuestionPoint(a) && getQuestionPoint(a) === getQuestionPoint(b)
}

function sameDifficulty(a, b) {
  return Number(a && a.difficulty) === Number(b && b.difficulty)
}

function sameType(a, b) {
  return !!a && !!b && a.type === b.type
}

/**
 * 在题库池里挑一道同类变式。
 *
 * @param {Object} original 原错题
 * @param {Array} pool 同册或同学科题目池
 * @param {{ usedIds?: Set, rng?: Function }} options
 * @returns {{ question: Object|null, tier: number, degraded: boolean }}
 */
export function pickVariant(original, pool, options = {}) {
  if (!original || !original.id || !Array.isArray(pool) || pool.length === 0) {
    return { question: null, tier: VARIANT_TIER.DEGRADED, degraded: true }
  }
  const used = options.usedIds instanceof Set ? options.usedIds : new Set()
  const rng = typeof options.rng === 'function' ? options.rng : Math.random
  const candidates = pool.filter(q => q && q.id && q.id !== original.id && !used.has(q.id))

  const tiers = [
    (q) => sameVolume(original, q) && sameLesson(original, q) && samePoint(original, q) && sameDifficulty(original, q) && sameType(original, q),
    (q) => sameVolume(original, q) && sameLesson(original, q) && sameType(original, q),
    (q) => sameVolume(original, q) && sameDifficulty(original, q) && sameType(original, q)
  ]

  for (let i = 0; i < tiers.length; i++) {
    const list = candidates.filter(tiers[i])
    if (list.length > 0) {
      const index = Math.min(list.length - 1, Math.floor(rng() * list.length))
      return { question: list[index], tier: i + 1, degraded: false }
    }
  }
  return { question: null, tier: VARIANT_TIER.DEGRADED, degraded: true }
}

/**
 * 组复习会话：默认错题先出原题校验（o=0）再出同类变式；普通题（w=0）维持原题。
 * 同一会话内已出过的题不再当变式，避免一题两现；超过上限不拆散「原题 + 变式」对。
 * includeVariants=false 时每个到期条目只出一题（每日复习用），保证「今天 20 题」
 * 等于消耗 20 个到期条目，积压数字与首页一致；错题仍可在错题本里做变式强化。
 *
 * @param {Array} items 到期/顽固队列条目（含 key/q/w/o）
 * @param {Map} questionById 题号 → 题目
 * @param {Object} poolBySubject 学科 → 题目池
 * @param {number} limit 会话题量上限
 * @param {{ includeVariants?: boolean }} options 是否穿插同类变式，默认 true
 * @returns {Array<{question:Object, originalQuestion:Object, kind:string, key:string, degraded:boolean, isWrong:boolean}>}
 */
export function buildReviewPlans(items, questionById, poolBySubject, limit = 20, options = {}) {
  const includeVariants = options.includeVariants !== false
  const plans = []
  const used = new Set((items || []).map(item => item.q))
  const getQuestion = (id) => {
    if (!questionById) return null
    return typeof questionById.get === 'function' ? questionById.get(id) : questionById[id]
  }
  const getPool = (subject) => {
    if (!poolBySubject) return []
    return (typeof poolBySubject.get === 'function' ? poolBySubject.get(subject) : poolBySubject[subject]) || []
  }

  for (const item of items || []) {
    const original = getQuestion(item.q)
    if (!original) continue
    const adds = []
    const wrongTimes = Number(item.w) || 0
    if (wrongTimes === 0 || !includeVariants) {
      adds.push({
        question: original,
        originalQuestion: original,
        kind: 'original',
        key: item.key,
        degraded: false,
        // 每日复习不出变式时，错题按正常间隔升到最高档后再答对一次毕业
        graduateOnMax: wrongTimes > 0 && !includeVariants,
        variantDeferred: wrongTimes > 0 && !includeVariants,
        isWrong: wrongTimes > 0
      })
    } else {
      const picked = pickVariant(original, getPool(getQuestionSubjectId(item.q)), { usedIds: used })
      if (!picked || !picked.question || picked.degraded) {
        adds.push({
          question: original,
          originalQuestion: original,
          kind: 'original',
          key: item.key,
          degraded: true,
          isWrong: true
        })
      } else {
        used.add(picked.question.id)
        if (!item.o) {
          adds.push({
            question: original,
            originalQuestion: original,
            kind: 'original',
            key: item.key,
            degraded: false,
            isWrong: true
          })
        }
        adds.push({
          question: picked.question,
          originalQuestion: original,
          kind: 'variant',
          key: item.key,
          degraded: false,
          isWrong: true
        })
      }
    }
    if (plans.length + adds.length > limit) break
    adds.forEach(plan => plans.push(plan))
  }
  return plans
}

/**
 * 变式覆盖率（离线统计/测试用）：同册 + 同课 + 同知识点 + 同难度 + 同题型
 * 至少存在一道其它题的题目占比。
 */
export function computeVariantCoverage(questions) {
  const list = Array.isArray(questions) ? questions : []
  const groups = new Map()
  list.forEach((q) => {
    if (!q || !q.id) return
    const key = [
      getQuestionVolumeId(q.id),
      getQuestionLesson(q),
      getQuestionPoint(q),
      Number(q.difficulty) || 0,
      q.type || ''
    ].join('|')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(q.id)
  })
  let covered = 0
  list.forEach((q) => {
    if (!q || !q.id) return
    const key = [
      getQuestionVolumeId(q.id),
      getQuestionLesson(q),
      getQuestionPoint(q),
      Number(q.difficulty) || 0,
      q.type || ''
    ].join('|')
    const ids = groups.get(key) || []
    if (ids.some(id => id !== q.id)) covered += 1
  })
  return {
    total: list.length,
    covered,
    rate: list.length ? Math.round((covered / list.length) * 1000) / 10 : 0,
    subjectOf: getQuestionSubjectId
  }
}
