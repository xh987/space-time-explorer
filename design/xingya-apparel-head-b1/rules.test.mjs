import test from 'node:test'
import assert from 'node:assert/strict'
import { ITEMS } from './items.mjs'
import { resolveHeadApparel, validateSingleSlot, RENDER_ORDER } from './rules.mjs'

const bySlot = (slot) => ITEMS.find((x) => x.slot === slot).id

test('exactly 18 unique IDs in 6/4/6/2 distribution', () => {
  assert.equal(ITEMS.length, 18)
  assert.equal(new Set(ITEMS.map((x) => x.id)).size, 18)
  for (const [slot, count] of Object.entries({ headwear: 6, glasses: 4, hairClip: 6, ear: 2 })) {
    assert.equal(ITEMS.filter((x) => x.slot === slot).length, count, slot)
  }
})

test('hairClip is an independent slot, not hair or headwear', () => {
  for (const item of ITEMS.filter((x) => x.slot === 'hairClip')) {
    assert.equal(item.slotImplementation, undefined)
    assert.ok(item.defaultTransform.position.length === 3)
  }
  assert.ok(RENDER_ORDER.hairClip > RENDER_ORDER.hair)
  assert.ok(RENDER_ORDER.hairClip < RENDER_ORDER.glasses)
})

test('ordinary hat + glasses + clip + ear coexist without hidden layers', () => {
  const equipped = { headwear: bySlot('headwear'), glasses: bySlot('glasses'), hairClip: bySlot('hairClip'), ear: bySlot('ear') }
  const result = resolveHeadApparel(equipped)
  assert.deepEqual(result.hidden, {})
  assert.deepEqual(result.renderLayers, equipped)
  assert.deepEqual(result.preservedEquipped, equipped)
})

test('diver hides glasses, clip and ear only for rendering and preserves ownership', () => {
  const equipped = { headwear: 'helm-diver', glasses: bySlot('glasses'), hairClip: bySlot('hairClip'), ear: bySlot('ear') }
  const result = resolveHeadApparel(equipped)
  assert.equal(result.renderLayers.glasses, '')
  assert.equal(result.renderLayers.hairClip, '')
  assert.equal(result.renderLayers.ear, '')
  assert.equal(result.preservedEquipped.hairClip, equipped.hairClip)
  assert.equal(result.preservedEquipped.ear, equipped.ear)
  assert.equal(resolveHeadApparel({ ...equipped, headwear: '' }).renderLayers.hairClip, equipped.hairClip)
})

test('any mask clears glasses and conservatively hides clip; ear ownership is preserved', () => {
  const equipped = { glasses: bySlot('glasses'), hairClip: bySlot('hairClip'), ear: bySlot('ear'), mask: 'b6-mask-fox' }
  const fox = resolveHeadApparel(equipped)
  assert.equal(fox.renderLayers.glasses, '')
  assert.equal(fox.renderLayers.hairClip, '')
  assert.equal(fox.preservedEquipped.hairClip, equipped.hairClip)
  assert.equal(fox.renderLayers.ear, equipped.ear)
  const blindfold = resolveHeadApparel({ ...equipped, mask: 'b6-mask-moon-blindfold' })
  assert.equal(blindfold.renderLayers.hairClip, '')
  assert.equal(blindfold.renderLayers.ear, equipped.ear)
})

test('same-slot multiple equipped items rejected; catalog may list many candidates', () => {
  assert.throws(() => validateSingleSlot([{ id: 'a', slot: 'hairClip' }, { id: 'b', slot: 'hairClip' }]))
  const equipped = ['headwear', 'glasses', 'hairClip', 'ear'].map((slot) => ITEMS.find((x) => x.slot === slot))
  assert.equal(validateSingleSlot(equipped), true)
  assert.equal(ITEMS.filter((x) => x.slot === 'hairClip').length, 6)
})

test('all hats meet height target and every item has rounded construction metadata', () => {
  for (const item of ITEMS.filter((x) => x.slot === 'headwear')) {
    assert.ok(item.defaultTransform.position[1] < 4.1)
    assert.match(item.risk, /./)
  }
  for (const item of ITEMS) assert.ok(item.recognition.length >= 8)
})
