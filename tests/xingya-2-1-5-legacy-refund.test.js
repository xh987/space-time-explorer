import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  LEGACY_GIFT_ITEM_IDS,
  listLegacyWardrobeItems,
  getLegacyWardrobeItem,
  isLegacyWardrobeItem,
  legacyWardrobeRefundAmount,
  normalizeLegacyWardrobeRefundLedger,
  legacyWardrobeRefundSum,
  applyLegacyWardrobeRefund
} from '../src/utils/legacyWardrobeRefund.js'
import {
  migrateLegacyWardrobe,
  wearLayer,
  buyLayer,
  buyLayers
} from '../src/utils/companion.js'
import {
  mergeLayerPayload,
  normalizeLayerPayload,
  normalizeCompanionOutfits
} from '../src/utils/layerMerge.js'
import { shelfItemsOfSlot, shelfLegacyItemsOfSlot } from '../src/utils/partnerShelf.js'
import { WARDROBE_SLOTS } from '../src/utils/partnerItems.js'
import { buildWardrobeViewModel, WARDROBE_GROUPS } from '../src/utils/wardrobeCategories.js'
import { AVATAR_RENDER_VERSION, lookSignature, lookSnapshotKey } from '../src/v3/look-snapshot.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')
const clone = (value) => JSON.parse(JSON.stringify(value))

const OLD_OWNED = [
  'hair-short', // 180 金币
  'hat-beret', // 140 金币
  'ear-hoop', // 220 金币
  'mouth-smile', // 120 金币
  'hair-buns', // 420 标价，但为集卡免费赠品 -> 退 0
  'hair-galaxy', // 成就件 -> 退 0
  'face-glasses', // 旧版兼容件 120 金币
  'hat-paper-boat', // 新 3D 件，保留
  'cw2-ear-leaf' // 新 3D 件，保留
]
const OLD_LAYERS = {
  hair: 'hair-short',
  glasses: 'face-glasses',
  mouth: 'mouth-smile',
  face: 'face-mark', // 仅穿着、未拥有 -> 只清层不退
  mask: 'face-mask', // 仅穿着、未拥有 -> 只清层不退
  headwear: 'hat-paper-boat',
  ear: 'cw2-ear-leaf'
}
const EXPECTED_REFUND = 180 + 140 + 220 + 120 + 120 // 780
const EXPECTED_LEDGER = {
  'ear-hoop': 220,
  'face-glasses': 120,
  'hair-buns': 0,
  'hair-galaxy': 0,
  'hair-short': 180,
  'hat-beret': 140,
  'mouth-smile': 120
}

function oldSave(overrides = {}) {
  return {
    coins: 500,
    nickname: '老玩家',
    totalAnswered: 321,
    companionOutfits: {
      owned: [...OLD_OWNED].sort(),
      layers: { ...OLD_LAYERS },
      legacyItemRefunds: {}
    },
    ...overrides
  }
}

test('旧件盘点：54 件旧服装配饰，45 金币 / 5 成就 / 4 集卡免费；仅金币来源可退原标价', () => {
  const items = listLegacyWardrobeItems()
  assert.equal(items.length, 54)
  const bySource = { coin: 0, achievement: 0, free: 0 }
  items.forEach((item) => { bySource[item.source] += 1 })
  assert.deepEqual(bySource, { coin: 45, achievement: 5, free: 4 })
  for (const id of LEGACY_GIFT_ITEM_IDS) {
    const item = getLegacyWardrobeItem(id)
    assert.ok(item, id)
    assert.equal(item.source, 'free', id)
    assert.equal(item.refundable, false, id)
    assert.equal(legacyWardrobeRefundAmount(id), 0, id)
  }
  const achievements = items.filter((item) => item.source === 'achievement')
  assert.deepEqual(achievements.map((item) => item.id).sort(), [
    'beard-long', 'ear-day300', 'ear-peak', 'hair-galaxy', 'mask-companion'
  ])
  achievements.forEach((item) => {
    assert.equal(item.price, 0, item.id)
    assert.equal(legacyWardrobeRefundAmount(item.id), 0, item.id)
  })
  // 金币旧件逐件按目录标价退；旧版兼容件也在清单内
  const coinItems = items.filter((item) => item.source === 'coin')
  assert.equal(coinItems.length, 45)
  coinItems.forEach((item) => {
    assert.ok(item.price > 0, item.id)
    assert.equal(legacyWardrobeRefundAmount(item.id), item.price, item.id)
  })
  assert.ok(getLegacyWardrobeItem('face-glasses') && getLegacyWardrobeItem('face-mask'))
  assert.equal(coinItems.reduce((sum, item) => sum + item.price, 0), 10840)
})

test('老存档迁移：多件旧件/部分穿戴/未购旧件/成就与免费件，逐件退款 780 且清 owned/层', () => {
  const raw = oldSave()
  const res = migrateLegacyWardrobe(raw)
  assert.equal(res.reason, undefined)
  assert.equal(res.result.ok, true)
  assert.equal(res.result.migrated, true)
  assert.equal(res.result.refunded, EXPECTED_REFUND)
  assert.equal(res.result.refunded, res.result.items.reduce((sum, item) => sum + item.amount, 0))
  assert.equal(res.result.items.length, 7)
  assert.equal(res.result.items.find((item) => item.id === 'hair-buns').amount, 0)
  assert.equal(res.result.items.find((item) => item.id === 'hair-buns').source, 'free')
  assert.equal(res.result.items.find((item) => item.id === 'hair-galaxy').amount, 0)
  assert.equal(res.result.items.find((item) => item.id === 'hair-galaxy').source, 'achievement')
  assert.equal(res.result.items.find((item) => item.id === 'hair-short').amount, 180)
  assert.equal(res.result.items.find((item) => item.id === 'face-glasses').amount, 120)

  const data = res.data
  assert.equal(data.coins, 500 + EXPECTED_REFUND)
  const outfits = data.companionOutfits
  assert.deepEqual(outfits.owned, ['cw2-ear-leaf', 'hat-paper-boat'])
  assert.deepEqual(outfits.legacyItemRefunds, EXPECTED_LEDGER)
  assert.equal(outfits.layers.hair, '')
  assert.equal(outfits.layers.glasses, '')
  assert.equal(outfits.layers.mouth, '')
  assert.equal(outfits.layers.face, '')
  assert.equal(outfits.layers.mask, '')
  assert.equal(outfits.layers.headwear, 'hat-paper-boat')
  assert.equal(outfits.layers.ear, 'cw2-ear-leaf')
  // 旧层全部清掉，未拥有的 face-mark / face-mask 不产生退款
  assert.equal(res.result.clearedSlots.length, 5)
  assert.equal(res.result.clearedSlots.some((entry) => entry.id === 'face-mark'), true)
  assert.equal(res.result.clearedSlots.some((entry) => entry.id === 'face-mask'), true)
  assert.equal(Object.prototype.hasOwnProperty.call(outfits.legacyItemRefunds, 'face-mark'), false)
  // 其他进度保留
  assert.equal(data.nickname, '老玩家')
  assert.equal(data.totalAnswered, 321)
})

test('新用户不触发迁移：无旧件无旧层返回 nochange、不弹汇总、不改金币', () => {
  const fresh = { coins: 30, companionOutfits: { owned: [], layers: {}, legacyItemRefunds: {} } }
  const res = migrateLegacyWardrobe(fresh)
  assert.equal(res.reason, 'nochange')
  assert.equal(res.result.migrated, false)
  assert.equal(res.result.skipped, true)
  assert.equal(res.result.refunded, 0)
  assert.equal(res.data, undefined)
  const pure = applyLegacyWardrobeRefund(fresh)
  assert.equal(pure.changed, false)
  assert.equal(pure.refunded, 0)
})

test('退款只退一次：二次启动、迁移中断重跑（账本已记但 owned 残留）均不重复加币', () => {
  const first = migrateLegacyWardrobe(oldSave())
  const second = migrateLegacyWardrobe(first.data)
  assert.equal(second.reason, 'nochange')
  assert.equal(second.result.migrated, false)
  assert.equal(second.result.refunded, 0)

  // 模拟上次写入中断/多端合并：账本已有 hair-short 180，但 owned 里仍残留旧件与旧层
  const partial = {
    coins: 500,
    companionOutfits: {
      owned: ['hair-short', 'ear-hoop', 'hat-paper-boat'],
      layers: { hair: 'hair-short', headwear: 'hat-paper-boat' },
      legacyItemRefunds: { 'hair-short': 180 }
    }
  }
  const rerun = migrateLegacyWardrobe(partial)
  assert.equal(rerun.result.refunded, 220, 'hair-short 已记账不再退，只退 ear-hoop')
  assert.equal(rerun.data.coins, 720)
  assert.deepEqual(rerun.data.companionOutfits.owned, ['hat-paper-boat'])
  assert.equal(rerun.data.companionOutfits.layers.hair, '')
  assert.equal(rerun.data.companionOutfits.legacyItemRefunds['hair-short'], 180)
  assert.equal(rerun.data.companionOutfits.legacyItemRefunds['ear-hoop'], 220)
  const rerunAgain = migrateLegacyWardrobe(rerun.data)
  assert.equal(rerunAgain.reason, 'nochange')
  assert.equal(rerunAgain.result.refunded, 0)
})

test('账本归一化：只认已知旧件；金币件固定原标价，未知 id 丢弃，免费/成就记 0', () => {
  const ledger = normalizeLegacyWardrobeRefundLedger({
    'hair-short': 1,
    'hat-beret': 999,
    'hair-buns': 500,
    'hair-galaxy': 20,
    'face-glasses': 0,
    'not-a-legacy-item': 999,
    'hat-paper-boat': 999
  })
  assert.deepEqual(ledger, {
    'hair-galaxy': 0,
    'hair-buns': 0,
    'hair-short': 180,
    'hat-beret': 140
  })
  assert.equal(legacyWardrobeRefundSum(ledger), 320)
  assert.equal(normalizeLegacyWardrobeRefundLedger(null).constructor, Object)
  assert.deepEqual(normalizeLegacyWardrobeRefundLedger(null), {})
})

test('云合并：本地已退 + 远端旧档同件不重复退；两端各自已退也不重复；账本并集去重', () => {
  const baseOld = oldSave()
  const localMigrated = migrateLegacyWardrobe(oldSave()).data
  const remoteOld = oldSave()

  // 1) base=旧档；本地已迁移；远端仍是旧档
  const merged = mergeLayerPayload('user', baseOld, localMigrated, remoteOld)
  assert.equal(merged.coins, 500 + EXPECTED_REFUND)
  assert.deepEqual(merged.companionOutfits.owned, ['cw2-ear-leaf', 'hat-paper-boat'])
  assert.deepEqual(merged.companionOutfits.legacyItemRefunds, EXPECTED_LEDGER)
  assert.equal(merged.companionOutfits.layers.hair, '')
  assert.equal(merged.companionOutfits.layers.glasses, '')

  // 2) base 缺失：counter 退化为取大，仍只退一份
  const noBase = mergeLayerPayload('user', null, localMigrated, remoteOld)
  assert.equal(noBase.coins, 500 + EXPECTED_REFUND)
  assert.deepEqual(noBase.companionOutfits.owned, ['cw2-ear-leaf', 'hat-paper-boat'])
  assert.deepEqual(noBase.companionOutfits.legacyItemRefunds, EXPECTED_LEDGER)

  // 3) 两端各自从旧档迁移（独立加币）：合并也只保留一份退款
  const remoteMigrated = migrateLegacyWardrobe(oldSave()).data
  const both = mergeLayerPayload('user', baseOld, localMigrated, remoteMigrated)
  assert.equal(both.coins, 500 + EXPECTED_REFUND)
  assert.deepEqual(both.companionOutfits.legacyItemRefunds, EXPECTED_LEDGER)
  assert.equal(both.companionOutfits.owned.includes('hair-short'), false)

  // 4) base 已是迁移后状态，远端旧档迟到合并：不重复加币
  const late = mergeLayerPayload('user', localMigrated, localMigrated, remoteOld)
  assert.equal(late.coins, 500 + EXPECTED_REFUND)
  assert.deepEqual(late.companionOutfits.owned, ['cw2-ear-leaf', 'hat-paper-boat'])

  // 5) 归一化任一 user 载荷也自动结清且幂等
  const normalized = normalizeLayerPayload('user', clone(baseOld))
  assert.equal(normalized.coins, 500 + EXPECTED_REFUND)
  assert.deepEqual(normalized.companionOutfits.owned, ['cw2-ear-leaf', 'hat-paper-boat'])
  const normalizedAgain = normalizeLayerPayload('user', clone(normalized))
  assert.equal(normalizedAgain.coins, 500 + EXPECTED_REFUND)
  assert.deepEqual(normalizedAgain.companionOutfits.legacyItemRefunds, EXPECTED_LEDGER)
})

test('云合并：远端新增旧件只退一次；两端新件与无关进度并集保留，不覆盖其他进度', () => {
  const baseOld = oldSave()
  const localMigrated = migrateLegacyWardrobe(oldSave()).data
  // 远端旧档在 base 之后又花 140 买了旧件 beard-stache，并新增一件 3D 新件
  const remote = oldSave({
    coins: 500 - 140,
    companionOutfits: {
      owned: [...OLD_OWNED, 'beard-stache', 'cw3-ear-shell'].sort(),
      layers: { ...OLD_LAYERS },
      legacyItemRefunds: {}
    }
  })
  const merged = mergeLayerPayload('user', baseOld, localMigrated, remote)
  // base 500；本地退 780；远端买旧件 -140；beard-stache 再按 140 退 → 最终 1280
  assert.equal(merged.coins, 1280)
  assert.equal(merged.companionOutfits.legacyItemRefunds['beard-stache'], 140)
  assert.equal(merged.companionOutfits.legacyItemRefunds['hair-short'], 180)
  assert.equal(merged.companionOutfits.owned.includes('beard-stache'), false)
  assert.deepEqual(merged.companionOutfits.owned, ['cw2-ear-leaf', 'cw3-ear-shell', 'hat-paper-boat'])
  // 同步完成后 base 推进到 merged，再与同一远端旧档合并仍为 1280，不二次退款
  const again = mergeLayerPayload('user', merged, merged, remote)
  assert.equal(again.coins, 1280)
  assert.equal(again.companionOutfits.legacyItemRefunds['beard-stache'], 140)
  assert.deepEqual(again.companionOutfits.owned, ['cw2-ear-leaf', 'cw3-ear-shell', 'hat-paper-boat'])
})

test('下架拦截：旧件不能穿戴/购买/批量购买；货架、商店衣橱、我的旧件 0 残留', () => {
  const user = {
    coins: 1000,
    companionOutfits: { owned: ['hair-short', 'hair-buns'], layers: {}, legacyItemRefunds: {} }
  }
  for (const [slot, id] of [['hair', 'hair-short'], ['hair', 'hair-buns'], ['glasses', 'face-glasses'], ['mask', 'face-mask']]) {
    const worn = wearLayer(clone(user), slot, id, true)
    assert.equal(worn.result.ok, false, `${id} wear`)
    assert.equal(worn.result.reason, 'locked')
    const bought = buyLayer(clone(user), slot, id)
    assert.equal(bought.result.ok, false, `${id} buy`)
    assert.equal(bought.result.reason, 'locked')
    assert.equal(bought.data.coins, 1000)
    const batch = buyLayers(clone(user), [{ slot, id }])
    assert.equal(batch.result.ok, false, `${id} batch`)
    assert.equal(batch.data.coins, 1000)
  }

  for (const slot of WARDROBE_SLOTS) {
    const shelf = shelfItemsOfSlot(slot)
    assert.equal(shelf.some((item) => isLegacyWardrobeItem(item.id)), false, `货架残留 ${slot}`)
    assert.deepEqual(shelfLegacyItemsOfSlot(slot, OLD_OWNED), [])
  }
  assert.equal(WARDROBE_GROUPS.some((group) => group.key === 'legacy'), false)
  const vm = buildWardrobeViewModel({
    owned: OLD_OWNED,
    layers: OLD_LAYERS,
    achievements: ['answer_4500', 'accuracy_95', 'streak_300', 'study_365', 'companion_exp4000']
  })
  assert.equal(vm.legacyCategory, null)
  assert.equal(vm.groups.some((group) => group.key === 'legacy'), false)
  assert.equal(vm.totals.legacyCount, 0)
  const ids = vm.categories.flatMap((category) => category.items.map((item) => item.id))
  assert.equal(ids.some((id) => isLegacyWardrobeItem(id)), false)

  const card = read('src/components/PartnerWardrobe.vue')
  assert.ok(card.includes('buildWardrobeViewModel'))
})

test('041 头像缓存失效重绘：渲染版本提升到 r9，旧件 look 与清层后 look 签名/快照键不同', () => {
  assert.equal(AVATAR_RENDER_VERSION, 'r9-legacy-wardrobe-delist')
  const oldLook = { hair: 'hair-short', glasses: 'face-glasses', mood: 'neutral' }
  const clearedLook = { mood: 'neutral' }
  assert.notEqual(lookSignature(oldLook), lookSignature(clearedLook))
  assert.notEqual(lookSnapshotKey(oldLook, 'quiz', 192, 2), lookSnapshotKey(clearedLook, 'quiz', 192, 2))
  assert.ok(lookSignature(clearedLook).startsWith('r9-legacy-wardrobe-delist|'))
  const raw = oldSave()
  const migrated = migrateLegacyWardrobe(raw).data
  const oldSigFromLook = lookSignature({ hair: raw.companionOutfits.layers.hair, glasses: raw.companionOutfits.layers.glasses })
  const newSigFromLook = lookSignature({ hair: migrated.companionOutfits.layers.hair, glasses: migrated.companionOutfits.layers.glasses })
  assert.notEqual(oldSigFromLook, newSigFromLook)
})

test('启动汇总提示与存档字段：仅老存档迁移时提示「旧件下架，已返还 X 金币」；新档不提示', () => {
  const app = read('src/App.vue')
  const store = read('src/stores/user.js')
  assert.match(app, /refundLegacyWardrobeItems\(\)/)
  assert.match(app, /if \(legacy && legacy\.migrated\)/)
  assert.match(app, /旧件下架，已返还 \$\{refunded\} 金币/)
  assert.match(app, /已移除 \$\{removedIds\.size\} 件旧件并清空对应穿戴/)
  assert.match(store, /refundLegacyWardrobeItems\(\)/)
  assert.match(store, /migrateLegacyWardrobeState\(payload\)/)
  const outfits = normalizeCompanionOutfits({})
  assert.deepEqual(outfits.legacyItemRefunds, {})
})
