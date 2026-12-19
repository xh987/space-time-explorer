import test from 'node:test'
import assert from 'node:assert/strict'
import { ACCESSORY_DRAFTS } from './accessories.js'
import { faceConflict, validateFaceCombination, getFaceProfile } from './face-rules.js'
import { SLOT_ITEMS, LEGACY_LAYER_ITEMS } from '../../src/utils/partnerItems.js'

const batch3 = ACCESSORY_DRAFTS.filter(item => item.batch === 3)
const oldIds = [
  ...Object.values(SLOT_ITEMS).flat().map(item => Array.isArray(item) ? item[0] : item.id),
  ...LEGACY_LAYER_ITEMS.map(item => item.id)
].filter(Boolean)

test('第三批恰好 8 件，且不与现有草稿或旧商品 ID 重复', () => {
  assert.equal(batch3.length, 8)
  assert.deepEqual(batch3.map(item => item.faceCategory).sort(), [
    'blindfold', 'eye-makeup', 'face-paint', 'glasses', 'glasses', 'half-face', 'iris', 'iris'
  ].sort())
  const draftIds = ACCESSORY_DRAFTS.map(item => item.id)
  assert.equal(new Set(draftIds).size, draftIds.length)
  for (const id of draftIds) assert.equal(oldIds.includes(id), false, `duplicate old item ${id}`)
  assert.equal(new Set(batch3.map(item => item.hook)).size, 8)
})

test('同类眼镜、面具、虹膜不能叠穿', () => {
  assert.equal(faceConflict('b6-glass-monocle', 'b6-glass-cat-eye').code, 'same-glasses')
  assert.equal(faceConflict('b6-mask-fox', 'b6-mask-moon-blindfold').code, 'same-mask')
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-iris-amber-cat').code, 'same-iris')
})

test('面绘、腮红、眼影和旧 face-mark 互相排斥', () => {
  assert.ok(faceConflict('b6-mask-peacock', 'b6-mask-check-blush'))
  assert.equal(faceConflict('face-mark', 'b6-mask-peacock').code, 'face-paint-layers-overlap')
  assert.equal(faceConflict('face-mark', 'b6-mask-meteor-tear').code, 'face-paint-layers-overlap')
  assert.ok(faceConflict('b6-mask-lucky-star', 'b6-mask-rainbow'))
})

test('当前 v1 保守规则仍禁止 glasses + 任意 mask', () => {
  for (const glasses of ['b6-glass-monocle', 'b6-glass-cat-eye', 'glass-round']) {
    for (const mask of ['b6-mask-fox', 'b6-mask-moon-blindfold', 'b6-mask-peacock', 'mask-eye']) {
      assert.equal(faceConflict(glasses, mask).code, 'glasses-mask-current-v1-mutex')
    }
  }
})

test('虹膜可与透明镜片、有眼孔面具和非遮瞳面绘共存', () => {
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-glass-monocle'), null)
  assert.equal(faceConflict('b6-iris-amber-cat', 'b6-glass-heart'), null)
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-mask-fox'), null)
  assert.equal(faceConflict('b6-iris-amber-cat', 'mask-eye'), null)
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-mask-lucky-star'), null)
  assert.equal(validateFaceCombination(['b6-iris-galaxy', 'b6-glass-monocle']).ok, true)
})

test('虹膜与遮光眼罩、旧墨镜及未知眼部覆盖禁止共存', () => {
  assert.equal(faceConflict('b6-iris-galaxy', 'b6-mask-moon-blindfold').code, 'iris-hidden-by-mask')
  assert.equal(faceConflict('b6-iris-amber-cat', 'glass-sun').code, 'iris-hidden-by-opaque-lenses')
  const unknown = { id: 'unknown-mask', slot: 'mask', eyeCoverage: 'unknown' }
  assert.equal(faceConflict('b6-iris-galaxy', unknown).code, 'iris-hidden-by-mask')
  assert.equal(getFaceProfile('b6-mask-fox').eyeCoverage, 'eye-openings')
})

test('任意两件新品的冲突判断对称，三件组合会收集全部冲突', () => {
  for (const a of batch3) {
    for (const b of batch3) {
      if (a.id === b.id) continue
      const ab = faceConflict(a.id, b.id)
      const ba = faceConflict(b.id, a.id)
      assert.equal(ab?.code || null, ba?.code || null, `${a.id} + ${b.id} asymmetry`)
    }
  }
  const result = validateFaceCombination(['b6-iris-galaxy', 'b6-iris-amber-cat', 'b6-mask-moon-blindfold'])
  assert.equal(result.ok, false)
  assert.ok(result.conflicts.length >= 2)
})
