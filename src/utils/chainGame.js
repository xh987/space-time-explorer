/**
 * 链排序最小验证包：纯函数层。
 *
 * 只做「卡面 process → 有序节点」的拆分、确定性洗牌、断点取位、
 * 干扰项抽样、判定与计分；不 import vue / uni，可直接在 Node 里跑。
 * 数据全部来自现有卡面分片，不新增任何 JSON 资产。
 *
 * 已知限制：多账号同设备不隔离，与 ste_metrics_v1 现状一致。
 */

/** 可玩的最少节点数：少于 3 个节点的课不显示入口 */
export const CHAIN_MIN_NODES = 3

/** 是否有未结算的一局：用于退出确认，避免中途退出被当成完成 */
export function isChainRoundActive(state = {}) {
  return Number(state.startedAt) > 0 && !state.finished && !state.settleVisible
}

/** 断点干扰项与正确项的字数差距上限（相对正确项长度） */
export const CHAIN_LENGTH_TOLERANCE = 0.3

// 只按箭头拆，不按分号/换行拆：卡面 process 里分号通常在同一阶段内部
const ARROW_RE = /→|->|—>|⇒/

/** FNV-1a：题目 id / 课卡 id 的稳定种子 */
export function hashSeed(text) {
  const str = String(text == null ? '' : text)
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** mulberry32：同一种子输出完全一致，便于自检与同课复玩 */
export function createRng(seed) {
  let a = Number(seed) >>> 0
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 去空白与尾部句读；节点里保留中间的顿号与逗号 */
export function normalizeChainNode(text) {
  return String(text == null ? '' : text)
    .replace(/^[\s·•\-—]+/, '')
    .replace(/[\s。；;，,、.]+$/, '')
    .trim()
}

/**
 * process → 有序节点。
 * 兼容字符串（七上全部如此）与数组（其他册可能是数组），
 * 数组里对象形态取 text/title/label，取不到就丢弃，不写占位文案。
 */
export function splitChainNodes(processValue) {
  let parts = []
  if (typeof processValue === 'string') {
    parts = processValue.split(ARROW_RE)
  } else if (Array.isArray(processValue)) {
    parts = processValue.map((item) => {
      if (typeof item === 'string') return item
      if (!item || typeof item !== 'object') return ''
      return item.text || item.title || item.label || ''
    })
  }
  return parts.map(normalizeChainNode).filter(Boolean)
}

/** 确定性洗牌：不改原数组 */
export function shuffleWithSeed(list, seed) {
  const out = Array.isArray(list) ? list.slice() : []
  const rng = createRng(seed)
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

/** 排序题面：pool 为打乱后的节点，key 是正确顺序下标 */
export function buildSortPuzzle(nodes, seed) {
  const list = Array.isArray(nodes) ? nodes : []
  const items = list.map((text, key) => ({ key, text }))
  return { pool: shuffleWithSeed(items, seed), count: list.length }
}

/** 校验玩家顺序：order 是节点 key 的排列；返回首个错位下标 */
export function checkSortOrder(order) {
  const list = Array.isArray(order) ? order : []
  for (let i = 0; i < list.length; i++) {
    if (Number(list[i]) !== i) return { ok: false, firstWrong: i }
  }
  return { ok: true, firstWrong: -1 }
}

function lengthClose(a, b) {
  const base = Math.max(String(b).length, 1)
  return Math.abs(String(a).length - String(b).length) / base <= CHAIN_LENGTH_TOLERANCE
}

function uniqueByText(list, exclude) {
  const seen = new Set(exclude ? [exclude] : [])
  const out = []
  list.forEach((text) => {
    const key = String(text || '')
    if (!key || seen.has(key)) return
    seen.add(key)
    out.push(key)
  })
  return out
}

/** 断点位置：避开首尾，按种子在可选项中确定取一个 */
export function pickBreakIndex(seed, count) {
  const n = Number(count) || 0
  if (n <= 1) return 0
  if (n === 2) return Number(seed) % 2
  return 1 + (Number(seed) >>> 0) % (n - 2)
}

/**
 * 断点题面。
 * 干扰项优先级：同位置（其他课同下标）→ 同课其他位置 → 同册任意位置 → 不限字数。
 * 逐层过滤「与正确项同文」和「字数差超过 30%」，避免一眼假。
 *
 * lessons: [{ id, nodes: string[] }]，当前课也在里面，按 cardId 排除。
 */
export function buildBreakPuzzle({ cardId, nodes, lessons, seed }) {
  const list = Array.isArray(nodes) ? nodes : []
  const blankIndex = pickBreakIndex(seed, list.length)
  const correctText = list[blankIndex] || ''
  const others = (Array.isArray(lessons) ? lessons : []).filter((row) => row && row.id !== cardId)
  const pick = (pool) => uniqueByText(pool.length ? pool.filter((text) => text !== correctText) : [], correctText)
  const samePosition = pick(others.map((row) => (row.nodes || [])[blankIndex]))
  const closePosition = pick(samePosition.filter((text) => lengthClose(text, correctText)))
  const sameLesson = pick(list.filter((text, index) => index !== blankIndex))
  const closeLesson = pick(sameLesson.filter((text) => lengthClose(text, correctText)))
  const anyPosition = pick(others.reduce((acc, row) => acc.concat(row.nodes || []), []))
  const closeAny = pick(anyPosition.filter((text) => lengthClose(text, correctText)))

  const tiers = [closePosition, closeLesson, closeAny, pick([...closeAny, ...anyPosition])]
  let tier = 0
  for (let i = 0; i < tiers.length; i++) {
    if (tiers[i].length >= 3) {
      tier = i + 1
      break
    }
  }
  let distractors = []
  if (tier) {
    distractors = shuffleWithSeed(tiers[tier - 1], seed + 31).slice(0, 3)
  } else {
    // 理论上不会走到：把能取到的都带上，保证至少有正确项可点
    tiers.forEach((row) => {
      row.forEach((text) => {
        if (distractors.indexOf(text) === -1) distractors.push(text)
      })
    })
    distractors = shuffleWithSeed(distractors, seed + 31).slice(0, 3)
  }

  const options = shuffleWithSeed([correctText].concat(distractors), seed + 47)
    .map((text) => ({ text, correct: text === correctText }))
  return { blankIndex, correctText, options, tier }
}

function bigrams(text) {
  const out = []
  for (let i = 0; i < text.length - 1; i++) out.push(text.slice(i, i + 2))
  return out
}

/**
 * 节点原句解释：先用 points 的标题/细节做匹配，匹配不到再按位置回退
 * causes（首节点）/ result（末节点）。都取不到就返回空串，
 * 不拼凑、不编造文案。
 */
export function explainNode(text, item, index, total) {
  const node = normalizeChainNode(text)
  const source = item && typeof item === 'object' ? item : {}
  const points = Array.isArray(source.points) ? source.points : []
  let best = ''
  let bestScore = 0
  points.forEach((point) => {
    if (!point || typeof point !== 'object') return
    const title = String(point.title || '')
    const detail = String(point.detail || '')
    if (!detail) return
    let score = 0
    if (title && (node.includes(title) || title.includes(node))) score = 100 + title.length
    else score = bigrams(node).filter((gram) => detail.includes(gram)).length
    if (score > bestScore) {
      bestScore = score
      best = detail
    }
  })
  if (best && bestScore >= 2) return best
  if (index === 0 && source.causes) return String(source.causes)
  if (index === total - 1 && source.result) return String(source.result)
  return ''
}

/** 计分：排序首试 2 / 重试后对 1 / 未对 0；断点首选中 1。总分 0–3 */
export function scoreChain({ sortFirstTryOk, sortFinalOk, breakFirstTryOk }) {
  const sort = sortFirstTryOk ? 2 : sortFinalOk ? 1 : 0
  return sort + (breakFirstTryOk ? 1 : 0)
}

/** 「已理顺」判定：单局 ≥2 分才算理顺这一课 */
export function isClarifiedScore(score) {
  return Number(score) >= 2
}

/**
 * 单局时长的中位数。
 * 只接收已完成局的秒数；中途退出不进入这个列表。
 * 偶数个取中间两个的平均值，空数组返回 null。
 */
export function medianSeconds(list) {
  const values = (Array.isArray(list) ? list : [])
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value >= 0)
    .sort((a, b) => a - b)
  if (!values.length) return null
  const mid = Math.floor(values.length / 2)
  if (values.length % 2) return values[mid]
  return (values[mid - 1] + values[mid]) / 2
}
