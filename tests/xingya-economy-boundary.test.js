import test from 'node:test'
import assert from 'node:assert/strict'
import { buyLayer, buyLayers, wearLayer } from '../src/utils/companion.js'
import { ALL_ITEMS } from '../src/v3/catalog.js'
import { layerOwnedBy, itemById } from '../src/utils/partnerItems.js'
import { SUBJECT_SUITS, suitProgress, suitRequiredIds } from '../src/utils/subjectSuits.js'

function save(overrides = {}) {
  return {
    coins: 10000,
    companionOutfits: { layers: {}, owned: [] },
    ...overrides
  }
}

test('成就商品不能用金币直接购买，且不扣费、不加入拥有列表', () => {
  for (const id of ['crown-cards', 'crown-atlas', 'headwear-fivecrown', 'glass-star', 'back-expedition']) {
    const slot = id.startsWith('crown-') || id === 'headwear-fivecrown' ? 'headwear' : id.startsWith('glass-') ? 'glasses' : 'back'
    const before = save()
    const result = buyLayer(before, slot, id)
    assert.equal(result.result.ok, false)
    assert.equal(result.result.reason, 'locked')
    assert.equal(result.data.coins, 10000)
    assert.equal(result.data.companionOutfits.owned.length, 0)
  }
})

test('包含成就件的试穿结算整单拒绝，不产生部分扣款', () => {
  const before = save()
  const result = buyLayers(before, [
    { slot: 'top', id: 'top-robe' },
    { slot: 'headwear', id: 'crown-cards' }
  ])
  assert.equal(result.result.ok, false)
  assert.equal(result.result.reason, 'locked')
  assert.equal(result.data.coins, 10000)
  assert.equal(result.data.companionOutfits.owned.length, 0)
})

test('普通金币商品仍可购买并穿戴，价格与正式注册表一致', () => {
  const result = buyLayer(save(), 'top', 'top-robe')
  assert.equal(result.result.ok, true)
  assert.equal(result.result.cost, 240)
  assert.equal(result.data.coins, 9760)
  assert.ok(result.data.companionOutfits.owned.includes('top-robe'))
  assert.equal(result.data.companionOutfits.layers.top, 'top-robe')
})

test('五枚学科徽章与五个套装背景均不出售：直购/整单都 locked 且不扣费', () => {
  const lockedIds = ALL_ITEMS.filter((item) => item.kind === 'achievement' || item.kind === 'suit')
  assert.equal(lockedIds.length, 10)
  for (const item of lockedIds) {
    const before = save()
    const result = buyLayer(before, item.slot, item.id)
    assert.equal(result.result.ok, false, item.id)
    assert.equal(result.result.reason, 'locked', item.id)
    assert.equal(result.data.coins, 10000, item.id)
    assert.equal(result.data.companionOutfits.owned.length, 0, item.id)
  }
  const batch = buyLayers(save(), lockedIds.slice(0, 6).map((item) => ({ slot: item.slot, id: item.id })))
  assert.equal(batch.result.ok, false)
  assert.equal(batch.result.reason, 'locked')
})

test('25 件学科金币件逐件可买可穿，价格严格落在已确认区间', () => {
  const buyItems = ALL_ITEMS.filter((item) => item.kind === 'buy')
  assert.equal(buyItems.length, 25)
  for (const seed of buyItems) {
    const row = itemById(seed.id)
    assert.equal(row.slot, seed.slot)
    assert.equal(row.price, seed.price)
    const result = buyLayer(save(), seed.slot, seed.id)
    assert.equal(result.result.ok, true, seed.id)
    assert.equal(result.result.cost, seed.price)
    assert.ok(result.data.companionOutfits.owned.includes(seed.id))
    assert.equal(result.data.companionOutfits.layers[seed.slot], seed.id)
    if (seed.slot === 'tool') assert.equal(seed.price, 120)
    else assert.ok(seed.price >= 180 && seed.price <= 260, seed.id)
  }
})

test('学科套装：6 件集齐才解锁背景，徽章看学科制霸成就，授权后可穿戴', () => {
  const suit = SUBJECT_SUITS.find((entry) => entry.id === 'history')
  // 初始：0/6，背景与徽章都不可用
  let state = suitProgress(suit, { owned: [], achievements: [] })
  assert.equal(state.ownedCount, 0)
  assert.equal(state.complete, false)
  assert.equal(state.backgroundUnlocked, false)
  assert.equal(layerOwnedBy(suit.backgroundId, [], []), false)
  assert.equal(layerOwnedBy(suit.badgeId, [], []), false)

  // 只买齐 5 件金币件、未达成徽章成就：仍差徽章，背景不解锁
  const fivePieces = [...suit.pieceIds]
  state = suitProgress(suit, { owned: fivePieces, achievements: [] })
  assert.equal(state.ownedCount, 5)
  assert.equal(state.remaining, 1)
  assert.equal(state.complete, false)
  assert.equal(layerOwnedBy(suit.backgroundId, fivePieces, []), false)

  // 达成学科制霸成就：6/6，背景派生解锁，徽章拥有
  const achievements = [suit.achievementId]
  state = suitProgress(suit, { owned: fivePieces, achievements })
  assert.deepEqual(suitRequiredIds(suit), [...fivePieces, suit.badgeId])
  assert.equal(state.ownedCount, 6)
  assert.equal(state.complete, true)
  assert.equal(state.backgroundUnlocked, true)
  assert.equal(layerOwnedBy(suit.backgroundId, fivePieces, achievements), true)
  assert.equal(layerOwnedBy(suit.badgeId, fivePieces, achievements), true)

  // 未授权时穿戴背景/徽章被拒；页面用 layerOwnedBy 推导 granted 后放行
  assert.equal(wearLayer(save(), 'bg', suit.backgroundId, false).result.ok, false)
  const bgWorn = wearLayer(save({ companionOutfits: { layers: {}, owned: fivePieces } }), 'bg', suit.backgroundId, true)
  assert.equal(bgWorn.result.ok, true)
  assert.equal(bgWorn.data.companionOutfits.layers.bg, suit.backgroundId)
  const badgeWorn = wearLayer(save({ companionOutfits: { layers: {}, owned: fivePieces } }), 'badge', suit.badgeId, true)
  assert.equal(badgeWorn.result.ok, true)
  assert.equal(badgeWorn.data.companionOutfits.layers.badge, suit.badgeId)
})
