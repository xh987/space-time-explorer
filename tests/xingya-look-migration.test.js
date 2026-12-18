import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeCompanionOutfits } from '../src/utils/layerMerge.js'
import { lookForTheme } from '../src/v3/catalog.js'

const HISTORY = lookForTheme('history')

test('老档整包学科套装且从未购买：读档清空默认赠送槽，库存不动', () => {
  const layers = { ...HISTORY }
  const result = normalizeCompanionOutfits({
    owned: ['hair-short'],
    layers
  })
  assert.equal(result.layers.headwear, '')
  assert.equal(result.layers.glasses, '')
  assert.equal(result.layers.top, '')
  assert.equal(result.layers.back, '')
  assert.equal(result.layers.tool, '')
  assert.equal(result.layers.badge, '')
  // 库存与已购不参与迁移
  assert.deepEqual(result.owned, ['hair-short'])
})

test('整包套装全部已购买：保留穿戴，不误清已购件', () => {
  const owned = ['history-cap', 'history-glasses', 'history-robe', 'history-scrollpack', 'history-scroll', 'history-badge']
  const result = normalizeCompanionOutfits({ owned, layers: { ...HISTORY } })
  assert.equal(result.layers.headwear, 'history-cap')
  assert.equal(result.layers.top, 'history-robe')
  assert.equal(result.layers.tool, 'history-scroll')
  assert.deepEqual(result.owned.sort(), [...owned].sort())
})

test('单件成就徽章不触发整套迁移，仍可正常穿戴', () => {
  const result = normalizeCompanionOutfits({ owned: [], layers: { badge: 'history-badge' } })
  assert.equal(result.layers.badge, 'history-badge')
})

test('部分命中（少于 5 槽）不改动，避免误伤零散搭配', () => {
  const result = normalizeCompanionOutfits({
    owned: [],
    layers: { headwear: 'history-cap', glasses: 'history-glasses', top: 'history-robe' }
  })
  // 未购买的普通件仍按原有「只保留已购/成就件」规则清掉，但这不是整套迁移
  assert.equal(result.layers.headwear, '')
  assert.equal(result.layers.glasses, '')
  assert.equal(result.layers.top, '')
  assert.equal(result.layers.back, '')
})

test('空装扮读档保持全空，不再生成主题预设', () => {
  const result = normalizeCompanionOutfits({})
  assert.equal(Object.values(result.layers).filter(Boolean).length, 0)
})
