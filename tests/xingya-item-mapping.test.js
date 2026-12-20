import test from 'node:test'
import assert from 'node:assert/strict'
import { WARDROBE_SLOTS, SLOT_ITEMS, LEGACY_LAYER_ITEMS, itemById } from '../src/utils/partnerItems.js'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { ALL_ITEMS, ITEM_MAP } from '../src/v3/catalog.js'
import { ATLAS_SUBJECTS } from '../src/utils/knowledgeAtlas.js'
import { createItemMapping, mappingSummary, EXACT_MODEL_IDS } from '../src/v3/item-mapping.js'
import { SUBJECT_SUITS } from '../src/utils/subjectSuits.js'
import { ACHIEVEMENT_UNLOCK_DEFS } from '../src/utils/achievementUnlockData.js'

const formalIds = [
  ...WARDROBE_SLOTS.flatMap((slot) => (SLOT_ITEMS[slot] || []).map((row) => row[0])),
  ...LEGACY_LAYER_ITEMS.map((item) => item.id)
]
// achievements.js 运行时会拉起 stores（Node 下有目录导入限制），这里沿用源码提取，
// 再补上由 ATLAS_SUBJECTS 模板生成的 5 个学科制霸成就 subject_<id>。
const achievementSource = await readFile(fileURLToPath(new URL('../src/utils/achievements.js', import.meta.url)), 'utf8')
const achievementIdSet = new Set([
  ...[...achievementSource.matchAll(/\{ id: '([^']+)'/g)].map((match) => match[1]),
  ...ATLAS_SUBJECTS.map((subject) => `subject_${subject.id}`),
  ...ACHIEVEMENT_UNLOCK_DEFS.map((def) => def.id)
])

test('35 个学科原型 ID 直接升格为正式商品，全部进入正式目录且无重复 ID', () => {
  const rows = createItemMapping()
  const formal = rows.filter((row) => row.source === 'formal')
  assert.equal(formal.length, new Set(formalIds).size)
  assert.deepEqual(new Set(formal.map((row) => row.formalId)), new Set(formalIds))
  // 新口径：不再存在“仅原型、未进正式目录”的学科商品
  assert.equal(rows.filter((row) => row.source === 'theme-prototype').length, 0)
  assert.equal(ALL_ITEMS.length, 35)
  for (const item of ALL_ITEMS) {
    assert.ok(formalIds.includes(item.id), `${item.id} 应在正式目录`)
    assert.ok(itemById(item.id), `${item.id} 应可被 itemById 解析`)
  }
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

test('五枚徽章绑定现有学科制霸成就：成就获取、不可金币购买，且成就 ID 真实存在', () => {
  const rows = createItemMapping({ achievementIds: achievementIdSet })
  const badges = ALL_ITEMS.filter((item) => item.slot === 'badge')
  assert.equal(badges.length, 5)
  for (const seed of badges) {
    assert.equal(seed.kind, 'achievement')
    assert.equal(seed.price, 0)
    const row = rows.find((entry) => entry.formalId === seed.id)
    assert.ok(row, seed.id)
    assert.equal(row.slot, 'badge')
    assert.equal(row.accessStatus, 'achievement')
    assert.equal(row.achievement, `subject_${seed.theme}`)
    assert.equal(row.achievementStatus, 'linked')
    assert.ok(achievementIdSet.has(row.achievement), `${row.achievement} 应是现有成就`)
    const item = itemById(seed.id)
    assert.equal(item.achievement, `subject_${seed.theme}`)
  }
})

test('25 件购买件遵守价格带：衣帽/背饰 180–260，手持统一 120', () => {
  const buyItems = ALL_ITEMS.filter((item) => item.kind === 'buy')
  assert.equal(buyItems.length, 25)
  for (const item of buyItems) {
    const formal = itemById(item.id)
    assert.equal(formal.price, item.price, `${item.id} 两处价格一致`)
    if (item.slot === 'tool') {
      assert.equal(item.price, 120, `${item.id} 手持定价 120`)
    } else {
      assert.ok(['headwear', 'glasses', 'top', 'back'].includes(item.slot), item.id)
      assert.ok(item.price >= 180 && item.price <= 260, `${item.id} 价格 ${item.price} 超出 180–260`)
    }
  }
})

test('五个学科背景不单卖：套装解锁、价格 0，且有独立远景模型', () => {
  const rows = createItemMapping()
  const backgrounds = ALL_ITEMS.filter((item) => item.slot === 'bg')
  assert.equal(backgrounds.length, 5)
  for (const seed of backgrounds) {
    assert.equal(seed.kind, 'suit')
    assert.equal(seed.price, 0)
    const row = rows.find((entry) => entry.formalId === seed.id)
    assert.ok(row, seed.id)
    assert.equal(row.accessStatus, 'suit-unlock')
    assert.equal(row.renderStatus, 'exact')
    assert.equal(row.modelId, seed.id)
    const item = itemById(seed.id)
    assert.equal(item.suitUnlock, seed.theme)
    assert.ok(SUBJECT_SUITS.some((suit) => suit.backgroundId === seed.id))
  }
})

test('35 件学科商品全部有精确 3D 模型映射，不再有 preview-only/prototype-only', () => {
  const rows = createItemMapping()
  const themeRows = rows.filter((row) => ALL_ITEMS.some((item) => item.id === row.formalId))
  assert.equal(themeRows.length, 35)
  assert.equal(themeRows.filter((row) => row.renderStatus === 'exact').length, 35)
  assert.equal(themeRows.filter((row) => row.modelId === row.formalId).length, 35)
  const summary = mappingSummary(rows)
  assert.equal(summary.previewOnly, 0)
  assert.equal(summary.prototypeOnly, 0)
  assert.equal(summary.themePrototypeOnly, 0)
  // 9 件 P1 + 35 件学科 + 20 件 beta.8 配饰 + 8 件头饰第一批 + 8 件裤装鞋首批 + 12 件 B2 藏品改服装饰品 = 92 个精确模型 ID
  assert.equal(summary.exact, 198)
})

test('正式商品引用的成就 ID 全部真实存在（含五枚学科徽章）', () => {
  const rows = createItemMapping({ achievementIds: achievementIdSet })
  const linked = rows.filter((row) => row.achievement)
  assert.equal(linked.length, 118)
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
  assert.ok(summary.formal >= 85)
  assert.equal(summary.themePrototypeOnly, 0)
  assert.equal(summary.exact, 198)
  assert.equal(summary.accessAchievement, 118)
  assert.equal(summary.suitUnlock, 5)
  // 100 件星芽饰品已绑定achievement；剩余 b6 2 件成就待定（缺失解锁定义）
  assert.equal(summary.definitionNeeded, 2)
  assert.equal(summary.achievementPending, 2)
  // 旧的非 3D 正式背景（纯色/图片背景）仍如实标记为暂无 3D
  assert.ok(summary.not3d >= 5)
})
