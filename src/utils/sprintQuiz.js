/**
 * 抢答赛：按日期固定题序、最优成绩合并。
 * 只读取题库与 sprintBest，不触碰星级/解锁等存档字段。
 */

export const SPRINT_TOTAL = 15
export const SPRINT_SECONDS = 10
// 抢答赛不发经验；刷新任一最佳成绩时发固定金币。结算页展示与真正入账都调用 calcSprintCoins，保证同源。
export const SPRINT_RECORD_COINS = 20
export const SPRINT_SUBJECT_COUNTS = {
  history: 7,
  geography: 3,
  morality: 2,
  biology: 2,
  chemistry: 1
}

/**
 * 本局金币：仅在刷新最佳成绩时发放固定金币，否则为 0。
 * @param {boolean} bestChanged - 本次是否刷新了任一最佳成绩
 * @returns {number}
 */
export function calcSprintCoins(bestChanged) {
  return bestChanged ? SPRINT_RECORD_COINS : 0
}

export const DEFAULT_SPRINT_BEST = {
  bestCorrect: 0,
  bestCombo: 0,
  bestTime: 0
}

function hashString(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a += 0x6D2B79F5
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seededShuffle(list, seed) {
  const arr = [...(Array.isArray(list) ? list : [])]
  const rand = mulberry32(hashString(String(seed)))
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const t = arr[i]
    arr[i] = arr[j]
    arr[j] = t
  }
  return arr
}

/**
 * 五科按 7/3/2/2/1 抽题，再用日期固定整体题序；同一天多次调用结果一致。
 * 传入的 pools 应为已学范围过滤后的池：某科没有已学章节时，
 * 先按该科配比抽题，缺少的名额再从其余有题的学科补足，尽量保持 15 题总量。
 */
export function buildSprintQuestions(pools, dateStr) {
  const date = String(dateStr || '')
  const subjectOrder = Object.keys(SPRINT_SUBJECT_COUNTS)
  const shuffled = {}
  subjectOrder.forEach(subject => {
    const pool = Array.isArray(pools && pools[subject]) ? pools[subject] : []
    shuffled[subject] = seededShuffle(pool, date + '|' + subject)
  })

  const picked = []
  const pickedIds = new Set()
  const take = (subject) => {
    while (shuffled[subject].length > 0) {
      const q = shuffled[subject].shift()
      if (!q) continue
      if (q.id && pickedIds.has(q.id)) continue
      if (q.id) pickedIds.add(q.id)
      picked.push(q)
      return true
    }
    return false
  }

  // 第一轮：按固定配比优先抽取
  subjectOrder.forEach(subject => {
    const count = SPRINT_SUBJECT_COUNTS[subject]
    for (let i = 0; i < count; i++) {
      if (!take(subject)) break
    }
  })

  // 第二轮：缺额从仍有题目的学科补足，避免已学范围较窄时题量骤减
  while (picked.length < SPRINT_TOTAL) {
    let moved = false
    for (let i = 0; i < subjectOrder.length && picked.length < SPRINT_TOTAL; i++) {
      if (take(subjectOrder[i])) moved = true
    }
    if (!moved) break
  }

  return seededShuffle(picked, date + '|order')
}

export function normalizeSprintBest(raw) {
  const value = raw && typeof raw === 'object' ? raw : {}
  return {
    bestCorrect: Number(value.bestCorrect) || 0,
    bestCombo: Number(value.bestCombo) || 0,
    bestTime: Number(value.bestTime) || 0
  }
}

/**
 * 三方合并（写前钩子/云同步用）：正确数、最大连击取三方最大，最快用时取三方最小正数。
 * 与 mergeSprintBest 的区别：后者是「旧成绩 + 本局结果」，不能直接用于 base/local/remote。
 */
export function mergeSprintBestLayers(base, local, remote) {
  const b = normalizeSprintBest(base)
  const l = normalizeSprintBest(local)
  const r = normalizeSprintBest(remote)
  const times = [b.bestTime, l.bestTime, r.bestTime].filter(t => t > 0)
  return {
    bestCorrect: Math.max(b.bestCorrect, l.bestCorrect, r.bestCorrect),
    bestCombo: Math.max(b.bestCombo, l.bestCombo, r.bestCombo),
    bestTime: times.length > 0 ? Math.min(...times) : 0
  }
}

/**
 * 取每项最优：正确数、最大连击取大，总用时取小；0 表示尚未有记录。
 */
export function mergeSprintBest(raw, result) {
  const prev = normalizeSprintBest(raw)
  const current = result && typeof result === 'object' ? result : {}
  const correct = Number(current.correct) || 0
  const combo = Number(current.maxCombo) || 0
  const time = Number(current.totalTime) || 0
  const prevTime = prev.bestTime > 0 ? prev.bestTime : time
  return {
    bestCorrect: Math.max(prev.bestCorrect, correct),
    bestCombo: Math.max(prev.bestCombo, combo),
    bestTime: prev.bestTime > 0 ? Math.min(prevTime, time) : time
  }
}
