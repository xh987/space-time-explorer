import test from 'node:test'
import assert from 'node:assert/strict'
import { WARDROBE_SLOTS, SLOT_ITEMS, LEGACY_LAYER_ITEMS, itemById } from '../src/utils/partnerItems.js'
import { ALL_ITEMS, ITEM_MAP } from '../src/v3/catalog.js'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createItemMapping, mappingSummary, EXACT_MODEL_IDS } from '../src/v3/item-mapping.js'

const formalIds = [
  ...WARDROBE_SLOTS.flatMap((slot) => (SLOT_ITEMS[slot] || []).map((row) => row[0])),
  ...LEGACY_LAYER_ITEMS.map((item) => item.id)
]

test('正式商品与五学科商品全部进入映射，且没有重复正式 ID', () => {
  const rows = createItemMapping()
  const formal = rows.filter((row) => row.source === 'formal')
  assert.equal(formal.length, new Set(formalIds).size)
  assert.deepEqual(new Set(formal.map((row) => row.formalId)), new Set(formalIds))
  assert.equal(rows.filter((row) => row.source === 'theme-prototype').length, ALL_ITEMS.length)
  assert.equal(new Set(rows.map((row) => `${row.source}:${row.formalId || row.prototypeId}`)).size, rows.length)
})

test('P1 九件复用原商品 ID，价格与成就仍来自正式注册表', () => {
  const rows = createItemMapping()
  for (const id of EXACT_MODEL_IDS) {
    const row = rows.find((entry) => entry.formalId === id)
    const item = itemById(id)
    assert.ok(row, id)
    assert.equal(row.modelId, id)
    assert.equal(row.renderStatus, 'exact')
    assert.equal(row.price, item.price)
    assert.equal(row.achievement, item.achievement || null)
    assert.ok(ITEM_MAP.has(id), id)
  }
})

test('五学科徽章没有伪造正式成就，待定义状态可见', () => {
  const rows = createItemMapping()
  const badges = rows.filter((row) => row.source === 'theme-prototype' && row.slot === 'badge')
  assert.equal(badges.length, 5)
  for (const badge of badges) {
    assert.equal(badge.achievement, null)
    assert.equal(badge.achievementStatus, 'definition-needed')
  }
})

test('正式商品引用的成就 ID 全部真实存在', async () => {
  const source = await readFile(fileURLToPath(new URL('../src/utils/achievements.js', import.meta.url)), 'utf8')
  const achievementIds = new Set([...source.matchAll(/\{ id: '([^']+)'/g)].map((match) => match[1]))
  const rows = createItemMapping({ achievementIds })
  const linked = rows.filter((row) => row.achievement)
  assert.equal(linked.length, 10)
  assert.ok(linked.every((row) => row.achievementStatus === 'linked'))
})

test('映射能发现不存在的成就 ID', () => {
  const rows = createItemMapping({ achievementIds: new Set(['cards_296']) })
  const unknown = rows.filter((row) => row.achievement && row.achievement !== 'cards_296')
  assert.ok(unknown.length > 0)
  assert.ok(unknown.every((row) => row.achievementStatus === 'unknown-achievement'))
})

test('汇总数量可用于交接报告', () => {
  const summary = mappingSummary(createItemMapping())
  assert.ok(summary.formal >= 70)
  assert.equal(summary.themePrototypeOnly, 35)
  assert.ok(summary.exact >= 14)
  assert.ok(summary.definitionNeeded >= 5)
})
