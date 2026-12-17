import test from 'node:test'
import assert from 'node:assert/strict'
import { adaptLayers, layersToLook, moodNumberToEnum } from '../src/v3/look-adapter.js'

const mood = 60

test('已支持的正式商品 ID 精确驱动 3D 模型，不被学科替代件覆盖', () => {
  const look = layersToLook({
    headwear: 'crown-cards',
    glasses: 'glass-star',
    top: 'top-robe',
    back: 'back-halo'
  }, mood, 'geography')
  assert.equal(look.headwear, 'crown-cards')
  assert.equal(look.glasses, 'glass-star')
  assert.equal(look.top, 'top-robe')
  assert.equal(look.back, 'back-halo')
})

test('九件 P1 正式 ID 全部原样保留', () => {
  const ids = ['crown-cards', 'crown-atlas', 'headwear-fivecrown', 'glass-star', 'top-robe', 'top-jacket', 'back-cape', 'back-halo', 'back-expedition']
  for (const id of ids) {
    const slot = id.startsWith('crown-') || id === 'headwear-fivecrown' ? 'headwear' : id.startsWith('glass-') ? 'glasses' : id.startsWith('top-') ? 'top' : 'back'
    const look = layersToLook({ [slot]: id }, mood, 'history')
    assert.equal(look[slot], id)
  }
})

test('未建模的同槽商品显式标记为主题回退，而不是冒充精确模型', () => {
  const result = adaptLayers({ headwear: 'hat-beret', glasses: 'glass-round', top: 'top-tee', back: 'back-pack' }, mood, 'geography')
  assert.equal(result.look.headwear, 'geography-hat')
  assert.equal(result.look.glasses, 'geography-glasses')
  assert.equal(result.look.top, 'geography-jacket')
  assert.equal(result.look.back, 'geography-backpack')
  assert.deepEqual(result.resolutions.map((row) => row.status), ['theme-fallback', 'theme-fallback', 'theme-fallback', 'theme-fallback', 'preview-only', 'preview-only'])
  assert.equal(result.resolutions[0].formalId, 'hat-beret')
})

test('未知 ID、面具互斥和空装扮均安全', () => {
  const unknownResult = adaptLayers({ headwear: 'future-hat', glasses: 'glass-star' }, mood)
  assert.equal(unknownResult.look.headwear, 'history-cap')
  assert.equal(unknownResult.resolutions.find((row) => row.slot === 'headwear').status, 'theme-fallback')
  assert.equal(unknownResult.look.glasses, 'glass-star')
  const masked = layersToLook({ mask: 'mask-eye', glasses: 'glass-star' }, mood)
  assert.equal(masked.glasses, undefined)
  const empty = layersToLook({}, mood, 'biology')
  assert.equal(empty.headwear, 'biology-leafhat')
  assert.equal(empty.tool, 'biology-lens')
})

test('心情区间沿用已验收的 20/40/80 分界', () => {
  assert.equal(moodNumberToEnum(10), 'calm')
  assert.equal(moodNumberToEnum(30), 'think')
  assert.equal(moodNumberToEnum(60), 'happy')
  assert.equal(moodNumberToEnum(85), 'surprise')
  assert.equal(moodNumberToEnum(NaN), 'happy')
})
