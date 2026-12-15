#!/usr/bin/env node
/**
 * check-chain-process.mjs — 链排序卡面 process 指纹检查
 *
 * 对历史七上 20 课的 process 归一化节点做 sha256，与仓库内清单对比。
 * 卡面文案改动后自检会失败，提醒同步检查链式成绩是否还可比。
 *
 * 用法：
 *   node scripts/check-chain-process.mjs
 *   node scripts/check-chain-process.mjs --write
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CHAIN_MIN_NODES, splitChainNodes } from '../src/utils/chainGame.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CARDS = join(ROOT, 'src', 'static', 'cards', 'history.json')
const MANIFEST = join(ROOT, 'src', 'packageQuiz', 'chain', 'chain-process-hash.json')
const write = process.argv.includes('--write')

const data = JSON.parse(readFileSync(CARDS, 'utf8'))
const cards = (data.volumes && data.volumes.upper && data.volumes.upper.cards) || {}
const lessons = {}
for (const [id, item] of Object.entries(cards)) {
  const nodes = splitChainNodes(item && item.process)
  if (nodes.length < CHAIN_MIN_NODES) continue
  lessons[id] = {
    nodes: nodes.length,
    sha256: createHash('sha256').update(nodes.join('\n')).digest('hex')
  }
}

const ids = Object.keys(lessons).sort()
const manifest = {
  schemaVersion: 1,
  algorithm: 'sha256',
  scope: 'history:upper',
  lessonCount: ids.length,
  lessons: Object.fromEntries(ids.map((id) => [id, lessons[id]]))
}
const text = `${JSON.stringify(manifest, null, 2)}\n`

if (write) {
  writeFileSync(MANIFEST, text)
  console.log(`[chain-hash] 已写入 ${ids.length} 课：${MANIFEST}`)
  process.exit(0)
}

if (!existsSync(MANIFEST)) {
  console.error(`[chain-hash] 缺少清单：${MANIFEST}；先运行 --write`)
  process.exit(1)
}
const saved = JSON.parse(readFileSync(MANIFEST, 'utf8'))
const errors = []
if (saved.lessonCount !== ids.length) errors.push(`课数 ${saved.lessonCount} → ${ids.length}`)
for (const id of ids) {
  const before = saved.lessons && saved.lessons[id]
  if (!before) {
    errors.push(`${id} 新增`)
    continue
  }
  if (before.sha256 !== lessons[id].sha256) {
    errors.push(`${id} process 变更（${before.nodes} → ${lessons[id].nodes} 节点）`)
  }
}
for (const id of Object.keys((saved.lessons || {}))) {
  if (!lessons[id]) errors.push(`${id} 已不可玩/移除`)
}

if (errors.length) {
  console.error(`[chain-hash] ${errors.length} 项不一致：`)
  errors.forEach((item) => console.error(`  - ${item}`))
  console.error('[chain-hash] 若确认是预期文案改动，运行 --write 并检查链式成绩口径。')
  process.exit(1)
}
console.log(`[chain-hash] ${ids.length} 课 process 指纹一致`)
