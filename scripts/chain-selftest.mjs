/**
 * 链排序最小验证包自检（Node，无 uni / 无 DOM）。
 *
 * 覆盖：20 课可玩性、节点数分布、重复节点、确定性洗牌、
 * 断点干扰项（同位置优先、字数过滤、4 选 1）、计分边界、
 * 解释文案来源，以及 ste_chain_v1 的老档缺省与 60 天截断。
 *
 * 用法：node scripts/chain-selftest.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
  CHAIN_MIN_NODES,
  buildBreakPuzzle,
  buildSortPuzzle,
  checkSortOrder,
  explainNode,
  hashSeed,
  isChainRoundActive,
  isClarifiedScore,
  medianSeconds,
  scoreChain,
  splitChainNodes
} from '../src/utils/chainGame.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CARDS = JSON.parse(readFileSync(join(ROOT, 'src/static/cards/history.json'), 'utf8'))
const lessons = []
Object.keys((CARDS.volumes && CARDS.volumes.upper && CARDS.volumes.upper.cards) || {}).forEach((id) => {
  const item = CARDS.volumes.upper.cards[id]
  lessons.push({ id, item, nodes: splitChainNodes(item.process) })
})

let pass = 0
let fail = 0
function check(name, ok, detail) {
  if (ok) {
    pass += 1
    return
  }
  fail += 1
  console.log(`FAIL ${name}${detail ? ` :: ${detail}` : ''}`)
}

// 1. 可用性与节点分布
const dist = {}
lessons.forEach((row) => {
  dist[row.nodes.length] = (dist[row.nodes.length] || 0) + 1
  check(`${row.id} 可玩`, row.nodes.length >= CHAIN_MIN_NODES, `${row.nodes.length} 节点`)
  const unique = new Set(row.nodes)
  check(`${row.id} 无重复节点`, unique.size === row.nodes.length, `${unique.size}/${row.nodes.length}`)
})
check('20 课全部可玩', lessons.length === 20, String(lessons.length))
const expectDist = { 3: 3, 4: 7, 5: 6, 6: 3, 7: 1 }
Object.keys(expectDist).forEach((n) => {
  check(`节点数 ${n} 的课数`, dist[n] === expectDist[n], `${dist[n] || 0} / ${expectDist[n]}`)
})

// 2. 确定性洗牌与判定
const sample = lessons[0]
const a = buildSortPuzzle(sample.nodes, hashSeed(sample.id))
const b = buildSortPuzzle(sample.nodes, hashSeed(sample.id))
check('同 seed 洗牌一致', JSON.stringify(a.pool) === JSON.stringify(b.pool))
check('洗牌保留全部节点', a.pool.length === sample.nodes.length && new Set(a.pool.map((x) => x.key)).size === a.pool.length)
check('正确顺序判定', checkSortOrder(sample.nodes.map((text, i) => i)).ok)
const wrongOrder = sample.nodes.map((text, i) => i)
if (wrongOrder.length > 1) {
  const tmp = wrongOrder[0]
  wrongOrder[0] = wrongOrder[1]
  wrongOrder[1] = tmp
  const bad = checkSortOrder(wrongOrder)
  check('错位判定从第一位开始', !bad.ok && bad.firstWrong === 0, JSON.stringify(bad))
}

// 3. 断点题面：4 选 1、首尾不空、干扰项不重复
const tierRows = []
lessons.forEach((row) => {
  const seed = hashSeed(row.id)
  const puzzle = buildBreakPuzzle({ cardId: row.id, nodes: row.nodes, lessons, seed })
  check(`${row.id} 断点 4 选 1`, puzzle.options.length === 4, String(puzzle.options.length))
  check(`${row.id} 正确项唯一`, puzzle.options.filter((o) => o.correct).length === 1)
  check(`${row.id} 选项无重复`, new Set(puzzle.options.map((o) => o.text)).size === puzzle.options.length)
  check(`${row.id} 断点取中间`, puzzle.blankIndex >= 1 && puzzle.blankIndex <= row.nodes.length - 2, String(puzzle.blankIndex))
  check(`${row.id} 正确项对齐`, puzzle.options.some((o) => o.correct && o.text === row.nodes[puzzle.blankIndex]))
  if (puzzle.tier !== 1) tierRows.push(`${row.id}:${puzzle.tier}`)
})

// 4. 计分边界
const cases = [
  [{ sortFirstTryOk: true, sortFinalOk: true, breakFirstTryOk: true }, 3],
  [{ sortFirstTryOk: true, sortFinalOk: true, breakFirstTryOk: false }, 2],
  [{ sortFirstTryOk: false, sortFinalOk: true, breakFirstTryOk: true }, 2],
  [{ sortFirstTryOk: false, sortFinalOk: true, breakFirstTryOk: false }, 1],
  [{ sortFirstTryOk: false, sortFinalOk: false, breakFirstTryOk: true }, 1],
  [{ sortFirstTryOk: false, sortFinalOk: false, breakFirstTryOk: false }, 0]
]
cases.forEach(([input, expect]) => {
  check(`计分 ${JSON.stringify(input)}`, scoreChain(input) === expect, String(scoreChain(input)))
})
check('2 分算理顺', isClarifiedScore(2) && !isClarifiedScore(1))

// 4.1 退出确认只在「已开始、未结算」时触发
check('未开始不确认退出', !isChainRoundActive({ startedAt: 0, finished: false, settleVisible: false }))
check('进行中要确认退出', isChainRoundActive({ startedAt: 1, finished: false, settleVisible: false }))
check('已结算不再确认退出', !isChainRoundActive({ startedAt: 1, finished: true, settleVisible: true }))
check('结算弹层打开时不算进行中', !isChainRoundActive({ startedAt: 1, finished: false, settleVisible: true }))

// 4.1 单局时长中位：只看已完成局，偶数取中间两值平均
check('中位空样本为 null', medianSeconds([]) === null)
check('中位单样本', medianSeconds([88]) === 88)
check('中位奇数个', medianSeconds([120, 60, 90]) === 90)
check('中位偶数个', medianSeconds([60, 90, 120, 150]) === 105)
check('中位忽略非法值', medianSeconds([90, -1, 'x', 30]) === 60)
check('中位不受顺序影响', medianSeconds([150, 60, 90, 120]) === 105)

// 5. 解释文案：只能来自卡面既有字段，不编造
const allowed = new Set()
let explained = 0
let totalNodes = 0
lessons.forEach((row) => {
  const texts = []
  ;(row.item.points || []).forEach((p) => { if (p && p.detail) texts.push(String(p.detail)) })
  if (row.item.causes) texts.push(String(row.item.causes))
  if (row.item.result) texts.push(String(row.item.result))
  texts.forEach((text) => allowed.add(text))
  row.nodes.forEach((text, index) => {
    totalNodes += 1
    const note = explainNode(text, row.item, index, row.nodes.length)
    if (!note) return
    explained += 1
    check(`${row.id} 节点 ${index} 解释有出处`, allowed.has(note))
  })
})

// 6. ste_chain_v1 的读写依赖 uni 存储（cloudbase 用无扩展名相对导入，Node 无法直接加载），
//    这里只跑纯函数部分；老档缺省、60 天截断与「已理顺」计数改在真实页面里实测。

const tiers = tierRows.length ? tierRows.join(',') : '全部同位置'
console.log(`节点覆盖：${lessons.length}/20 可玩；分布 ${JSON.stringify(dist)}`)
console.log(`断点干扰项：${tiers}`)
console.log(`节点解释：${explained}/${totalNodes} 有出处`)
console.log(`自检 ${pass} 项通过，${fail} 项失败`)
if (fail > 0) process.exit(1)
