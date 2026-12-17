import test from 'node:test'
import assert from 'node:assert/strict'
import { buyLayer, buyLayers } from '../src/utils/companion.js'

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
