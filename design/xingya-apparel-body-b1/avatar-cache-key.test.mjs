import test from 'node:test'
import assert from 'node:assert/strict'
import { createAvatarCacheKey, outfitHash, canonicalOutfit } from './avatar-cache-key.mjs'

const base = { top: 'b7-coat-cloud', bottom: 'bot-pants', shoes: 'shoe-sneaker' }

test('every visible outfit slot participates in canonical hash', () => {
  const outfit = {
    ...base,
    back: 'b7-back-orbit-pack',
    tool: 'b7-tool-star-chart',
    hairColor: '#4a352b'
  }
  assert.deepEqual(canonicalOutfit(outfit), outfit)
  assert.equal(outfitHash({ ...outfit, back: 'b7-back-cloud-cape' }) !== outfitHash(outfit), true)
  assert.equal(outfitHash({ ...outfit, tool: 'b7-tool-field-lens' }) !== outfitHash(outfit), true)
  assert.equal(outfitHash({ ...outfit, bottom: 'b7-bottom-wide-denim' }) !== outfitHash(outfit), true)
  assert.equal(outfitHash({ ...outfit, shoes: 'b7-shoe-loafer' }) !== outfitHash(outfit), true)
  assert.equal(outfitHash({ ...outfit, top: 'b7-coat-orbit' }) !== outfitHash(outfit), true)
})

test('object key order does not affect hash; cache version is explicit', () => {
  const a = createAvatarCacheKey({ outfit: base, renderVersion: 'r3-apparel-body-b1' })
  const b = createAvatarCacheKey({ outfit: { shoes: base.shoes, bottom: base.bottom, top: base.top }, renderVersion: 'r3-apparel-body-b1' })
  assert.equal(a, b)
  const c = createAvatarCacheKey({ outfit: base, renderVersion: 'r4-next' })
  assert.notEqual(a, c)
  assert.match(a, /^xingya-avatar-v1:v1-unknown:full:[0-9a-f]{64}:happy:430@1:r3-apparel-body-b1$/)
})
