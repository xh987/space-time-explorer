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
  // 未传 tool/badge 时留空：空装扮不再整包套用学科套装（beta.7）
  assert.equal(result.look.tool, undefined)
  assert.equal(result.look.badge, undefined)
  assert.deepEqual(result.resolutions.map((row) => row.status), ['theme-fallback', 'theme-fallback', 'theme-fallback', 'theme-fallback'])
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
  // beta.7：空装扮只保留心情，帽/镜/衣/背/手持/徽章全部留空
  assert.equal(empty.headwear, undefined)
  assert.equal(empty.tool, undefined)
  assert.equal(empty.badge, undefined)
  assert.equal(empty.mood, 'happy')
})

test('五学科手持与徽章已是正式 ID：显式穿戴时精确驱动并标记 exact', () => {
  const pairs = [
    ['history-scroll', 'history-badge'],
    ['geography-compass', 'geography-badge'],
    ['morality-book', 'morality-badge'],
    ['biology-lens', 'biology-badge'],
    ['chemistry-flask', 'chemistry-badge']
  ]
  for (const [tool, badge] of pairs) {
    const result = adaptLayers({ tool, badge }, mood, 'history')
    assert.equal(result.look.tool, tool)
    assert.equal(result.look.badge, badge)
    for (const [slot, id] of [['tool', tool], ['badge', badge]]) {
      const resolution = result.resolutions.find((row) => row.slot === slot)
      assert.equal(resolution.modelId, id)
      assert.equal(resolution.formalId, id)
      assert.equal(resolution.status, 'exact')
    }
  }
})

test('未知手持或徽章 ID 安全回退到当前学科预览，不把未知 ID 传入场景', () => {
  const result = adaptLayers({ tool: 'future-tool', badge: 'future-badge' }, mood, 'biology')
  assert.equal(result.look.tool, 'biology-lens')
  assert.equal(result.look.badge, 'biology-badge')
  assert.ok(result.resolutions.filter((row) => row.slot === 'tool' || row.slot === 'badge').every((row) => row.status === 'theme-fallback'))
})

test('场景背景只在显式传入有效原型 ID 时启用，不随学科主题自动覆盖 P1 背景', () => {
  const explicit = adaptLayers({ bg: 'history-bg' }, mood, 'geography')
  assert.equal(explicit.look.bg, 'history-bg')
  assert.equal(explicit.resolutions.find((row) => row.slot === 'bg').status, 'exact')
  const implicit = adaptLayers({}, mood, 'history')
  assert.equal(implicit.look.headwear, undefined)
  assert.equal(implicit.look.bg, undefined)
  const unknown = adaptLayers({ bg: 'future-bg' }, mood, 'history')
  assert.equal(unknown.look.bg, undefined)
})

test('心情区间沿用已验收的 40/80 分界，20-39 回落平静（思考已下架）', () => {
  assert.equal(moodNumberToEnum(10), 'calm')
  assert.equal(moodNumberToEnum(30), 'calm')
  assert.equal(moodNumberToEnum(39), 'calm')
  assert.equal(moodNumberToEnum(60), 'happy')
  assert.equal(moodNumberToEnum(85), 'surprise')
  assert.equal(moodNumberToEnum(NaN), 'happy')
})
