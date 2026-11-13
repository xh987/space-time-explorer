/**
 * 每日冲刺赛（原抢答赛）：按册、按日期固定题序，个人最佳按册合并。
 * 只读取题库与 sprintBestByVolume，不触碰星级/解锁等存档字段。
 */

export const SPRINT_TOTAL = 15
export const SPRINT_SECONDS = 10
// 不发经验；本册刷新纪录时发固定金币，且每天最多一次（跨端按日期 OR 合并）。
export const SPRINT_RECORD_COINS = 20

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
 * 按册抽题：本册题目全部优先入池，不足 15 题时按相邻册顺序补满。
 * 同一天、同一册多次调用题序一致。
 * @param {Array} primary - 本册题目
 * @param {Array<Array>} extras - 相邻册题目，已按距离从近到远排列
 * @param {string} dateStr - 本地日期键
 * @param {string} key - 册标识（subject:volume），参与种子
 */
export function buildVolumeSprintQuestions(primary, extras, dateStr, key) {
  const date = String(dateStr || '')
  const seedKey = date + '|' + String(key || '')
  const picked = []
  const pickedIds = new Set()
  const push = (q) => {
    if (!q) return
    // 冲刺赛只收选择题与判断题：图片题（choice 带 image）与填空题不进池，
    // 填空题没有输入 UI、图片题在冲刺模板里不展示配图
    if (q.type !== 'choice' && q.type !== 'judge') return
    if (q.image) return
    if (q.id && pickedIds.has(q.id)) return
    if (q.id) pickedIds.add(q.id)
    picked.push(q)
  }

  seededShuffle(primary, seedKey + '|base').forEach((q) => {
    if (picked.length < SPRINT_TOTAL) push(q)
  })

  for (const list of Array.isArray(extras) ? extras : []) {
    if (picked.length >= SPRINT_TOTAL) break
    seededShuffle(list, seedKey + '|extra').forEach((q) => {
      if (picked.length < SPRINT_TOTAL) push(q)
    })
  }

  return seededShuffle(picked, seedKey + '|order')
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

/** 按册最佳：只保留合法的 subject:volume 键，值统一归一化 */
export function normalizeSprintBestByVolume(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const out = {}
  Object.keys(src).forEach((key) => {
    if (typeof key !== 'string' || key.indexOf(':') <= 0) return
    out[key] = normalizeSprintBest(src[key])
  })
  return out
}

/** 按册最佳三方合并：键并集，同键按正确数/连击取大、最快用时取最小正数 */
export function mergeSprintBestByVolumeLayers(base, local, remote) {
  const b = normalizeSprintBestByVolume(base)
  const l = normalizeSprintBestByVolume(local)
  const r = normalizeSprintBestByVolume(remote)
  const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])
  const out = {}
  keys.forEach((key) => {
    out[key] = mergeSprintBestLayers(b[key], l[key], r[key])
  })
  return out
}

/** 全局最佳（结算副行）：老 sprintBest 与各册最佳一起取最优，不写回、不迁移 */
export function mergeAllSprintBest(legacy, byVolume) {
  const list = [normalizeSprintBest(legacy)]
  const map = byVolume && typeof byVolume === 'object' ? byVolume : {}
  Object.keys(map).forEach((key) => list.push(normalizeSprintBest(map[key])))
  const times = list.map(item => item.bestTime).filter(t => t > 0)
  return {
    bestCorrect: Math.max(0, ...list.map(item => item.bestCorrect)),
    bestCombo: Math.max(0, ...list.map(item => item.bestCombo)),
    bestTime: times.length > 0 ? Math.min(...times) : 0
  }
}

/** 本册纪录金币发放日：只认本地日期键，跨端取较晚日期（同一天即 OR） */
export function normalizeSprintCoinDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''
}

export function mergeSprintCoinDate(base, local, remote) {
  return [base, local, remote].map(normalizeSprintCoinDate).reduce((max, item) => (item > max ? item : max), '')
}
