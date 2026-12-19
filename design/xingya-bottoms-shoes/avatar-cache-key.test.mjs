import test from 'node:test'
import assert from 'node:assert/strict'
import { canonicalOutfit, outfitHash, createAvatarCacheKey } from './avatar-cache-key.mjs'

test('bottom and shoes participate in the visible outfit hash', () => {
  const base = { top: 'history-robe', bottom: 'bot-pants', shoes: 'shoe-boot' }
  assert.notEqual(outfitHash(base), outfitHash({ ...base, bottom: 'bot-cargo' }))
  assert.notEqual(outfitHash(base), outfitHash({ ...base, shoes: 'shoe-tall' }))
  assert.notEqual(createAvatarCacheKey({ outfit: base, size: 430 }), createAvatarCacheKey({ outfit: { ...base, shoes: 'shoe-sneaker' }, size: 430 }))
})

test('object insertion order and empty values do not affect the key', () => {
  const a = { top: 'history-robe', bottom: 'bot-pants', shoes: 'shoe-boot' }
  const b = { shoes: 'shoe-boot', bottom: 'bot-pants', top: 'history-robe', gloves: '' }
  assert.deepEqual(canonicalOutfit(a), canonicalOutfit(b))
  assert.equal(outfitHash(a), outfitHash(b))
})
