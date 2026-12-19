import test from 'node:test'
import assert from 'node:assert/strict'
import { ITEMS } from './items.mjs'
import { wearDesignHeadwear, removeDesignHeadwear, visibilityForLook, describeDesignConflicts } from './rules.mjs'

const base = {
  headwear: 'hat-hood', hair: 'hair-short', glasses: 'glass-round',
  mask: '', ear: 'ear-hoop', mouth: 'mouth-smile', owned: undefined
}

test('batch contains exactly eight unique, non-duplicate silhouettes', () => {
  assert.equal(ITEMS.length, 8)
  assert.equal(new Set(ITEMS.map((x) => x.id)).size, 8)
  assert.equal(new Set(ITEMS.map((x) => x.silhouette)).size, 8)
  const existing = new Set([
    'history-cap', 'geography-hat', 'morality-beret', 'biology-leafhat', 'chemistry-beret',
    'crown-cards', 'crown-atlas', 'headwear-fivecrown', 'headwear-inspiration-duo',
    'headwear-allcorrect-orbit', 'headwear-open-answer-book', 'headwear-planet-comms'
  ])
  ITEMS.forEach((item) => assert.equal(existing.has(item.id), false))
})

test('ordinary hats preserve glasses and earrings while hiding sprout', () => {
  for (const item of ITEMS.filter((x) => x.id !== 'helm-diver')) {
    const res = wearDesignHeadwear(base, item.id)
    assert.equal(res.ok, true)
    assert.equal(res.layers.glasses, 'glass-round')
    assert.equal(res.layers.ear, 'ear-hoop')
    assert.equal(res.layers.hair, 'hair-short')
    assert.equal(res.replaced, 'hat-hood')
    assert.equal(visibilityForLook(res.layers).sproutVisible, false)
  }
})

test('diver removes conflicting gear but never owned IDs', () => {
  const before = { ...base, owned: ['glass-round', 'ear-hoop', 'hat-hood'] }
  const res = wearDesignHeadwear(before, 'helm-diver')
  assert.deepEqual(res.removed.map((x) => x.slot).sort(), ['ear', 'glasses'])
  assert.equal(res.layers.glasses, '')
  assert.equal(res.layers.ear, '')
  assert.equal(res.layers.hair, 'hair-short')
  assert.deepEqual(res.layers.owned, before.owned)
  const vis = visibilityForLook(res.layers)
  assert.equal(vis.sproutVisible, false)
  assert.equal(vis.hairVisible, false)
  assert.deepEqual(describeDesignConflicts('helm-diver').restoreClearedGearOnRemove, false)
})

test('removing headwear restores sprout and hair visibility but not cleared gear', () => {
  const worn = wearDesignHeadwear(base, 'helm-diver').layers
  const res = removeDesignHeadwear(worn)
  assert.equal(res.layers.headwear, '')
  assert.equal(res.layers.glasses, '')
  assert.equal(res.layers.ear, '')
  assert.equal(res.layers.hair, 'hair-short')
  assert.equal(res.visibility.sproutVisible, true)
  assert.equal(res.visibility.hairVisible, true)
})

test('unknown ID is rejected without mutation', () => {
  const snapshot = structuredClone(base)
  const res = wearDesignHeadwear(base, 'hat-not-in-batch')
  assert.equal(res.ok, false)
  assert.deepEqual(res.layers, snapshot)
  assert.equal(base.headwear, 'hat-hood')
})

test('all acquisition achievements are from the approved existing set', () => {
  const approved = new Set(['review_50', 'sprint_12', 'level_50'])
  ITEMS.filter((x) => x.acquisition.type === 'achievement').forEach((item) => {
    assert.equal(approved.has(item.acquisition.achievement), true)
  })
})
