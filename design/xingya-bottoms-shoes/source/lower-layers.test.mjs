import test from 'node:test'
import assert from 'node:assert/strict'
import { ITEM_SPECS } from './catalog.mjs'
import { resolveLowerRecolor, paintLowerRegions } from './lower-layers.js'

const catalog = new Map(ITEM_SPECS.map(item => [item.id, item]))

test('long pants continue into old boot region with low shoes', () => {
  const color = resolveLowerRecolor({ bottom: 'bot-pants', shoes: 'shoe-sneaker' }, catalog)
  assert.equal(color.pants, '#45617d')
  assert.equal(color.boots, '#45617d')
})

test('boots keep their own shaft color over pants', () => {
  const color = resolveLowerRecolor({ bottom: 'bot-pants', shoes: 'shoe-tall' }, catalog)
  assert.equal(color.boots, '#41434f')
})

test('shorts and low shoes use bare legs and socks', () => {
  const color = resolveLowerRecolor({ bottom: 'b7-bottom-star-shorts', shoes: 'shoe-sneaker' }, catalog)
  assert.equal(color.pants, '#f0c3a7')
  assert.equal(color.boots, '#f3ecd9')
})

test('pixel painter changes only mask ids 2 and 3', () => {
  const image = { width: 3, height: 1, data: new Uint8ClampedArray([200, 200, 200, 255, 200, 200, 200, 255, 200, 200, 200, 255]) }
  const mask = { width: 3, height: 1, data: new Uint8ClampedArray([2, 0, 0, 255, 3, 0, 0, 255, 1, 0, 0, 255]) }
  paintLowerRegions(image, mask, { pants: '#45617d', boots: '#41434f' })
  assert.notEqual(image.data[0], 200)
  assert.notEqual(image.data[4], 200)
  assert.equal(image.data[8], 200)
})
