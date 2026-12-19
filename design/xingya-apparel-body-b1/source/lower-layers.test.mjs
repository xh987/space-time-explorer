import test from 'node:test'
import assert from 'node:assert/strict'
import { ITEM_SPECS, DEPENDENCY_BOTTOMS_SHOES } from './catalog.mjs'
import { resolveLowerRecolor, paintLowerRegions } from './lower-layers.js'
import { wearItem, removeItem } from './outfit-slots.mjs'

const ALL_LOOK_ITEMS = [...ITEM_SPECS, ...DEPENDENCY_BOTTOMS_SHOES]
const catalog = new Map(ALL_LOOK_ITEMS.map(item => [item.id, item]))
const byId = id => catalog.get(id)
const newBottoms = ITEM_SPECS.filter(x => x.slot === 'bottom')
const newShoes = ITEM_SPECS.filter(x => x.slot === 'shoes')

test('catalog has exactly 18 new design candidates: 6/4/4/2/2', () => {
  assert.equal(ITEM_SPECS.length, 18)
  assert.deepEqual(ITEM_SPECS.reduce((acc, x) => ((acc[x.slot] = (acc[x.slot] || 0) + 1), acc), {}), {
    top: 6, bottom: 4, shoes: 4, back: 2, tool: 2
  })
  assert.equal(new Set(ITEM_SPECS.map(x => x.id)).size, 18)
})

for (const bottom of newBottoms) {
  test(`${bottom.id}: long pants continue over old boot region with low shoes`, () => {
    const color = resolveLowerRecolor({ bottom: bottom.id, shoes: 'shoe-sneaker' }, catalog)
    assert.equal(color.pants, bottom.baseRecolor.pants)
    assert.equal(color.boots, bottom.baseRecolor.pants)
    assert.match(color.mode, /long-pants/)
  })
}

test('legacy long pants + low sneakers keep trouser color in boots=3', () => {
  const color = resolveLowerRecolor({ bottom: 'bot-pants', shoes: 'shoe-sneaker' }, catalog)
  assert.equal(color.pants, '#45617d')
  assert.equal(color.boots, '#45617d')
})

test('shorts + low shoes expose thighs and use socks in boots=3', () => {
  const color = resolveLowerRecolor({ bottom: 'b7-bottom-star-shorts', shoes: 'shoe-sneaker' }, catalog)
  assert.equal(color.pants, '#f0c3a7')
  assert.equal(color.boots, '#f3ecd9')
})

test('shorts + low loafers use the shoe-specific sock color', () => {
  const color = resolveLowerRecolor({ bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-loafer' }, catalog)
  assert.equal(color.pants, '#f0c3a7')
  assert.equal(color.boots, '#f3ecd9')
})

for (const shoe of newShoes.filter(x => x.coversBootShaft)) {
  test(`${shoe.id}: shaft-covering boots keep own color with shorts or long pants`, () => {
    for (const bottom of ['b7-bottom-star-shorts', 'bot-pants']) {
      const color = resolveLowerRecolor({ bottom, shoes: shoe.id }, catalog)
      assert.equal(color.boots, shoe.baseRecolor.boots)
    }
  })
}

test('catalog arrays and plain objects are both supported', () => {
  const look = { bottom: 'bot-pants', shoes: 'shoe-sneaker' }
  const expected = resolveLowerRecolor(look, catalog)
  assert.deepEqual(resolveLowerRecolor(look, ALL_LOOK_ITEMS), expected)
  assert.deepEqual(resolveLowerRecolor(look, Object.fromEntries(catalog)), expected)
})

test('pixel painter changes only mask ids 2 and 3 and preserves alpha', () => {
  const image = { width: 4, height: 1, data: new Uint8ClampedArray([
    200, 200, 200, 255,
    200, 200, 200, 255,
    200, 200, 200, 255,
    200, 200, 200, 255
  ]) }
  const mask = { width: 4, height: 1, data: new Uint8ClampedArray([
    2, 0, 0, 255,
    0, 0, 0, 255,
    3, 0, 0, 255,
    1, 0, 0, 255
  ]) }
  paintLowerRegions(image, mask, { pants: '#45617d', boots: '#41434f' })
  assert.notDeepEqual(Array.from(image.data.slice(0, 4)), [200, 200, 200, 255])
  assert.deepEqual(Array.from(image.data.slice(4, 8)), [200, 200, 200, 255])
  assert.notDeepEqual(Array.from(image.data.slice(8, 12)), [200, 200, 200, 255])
  assert.deepEqual(Array.from(image.data.slice(12, 16)), [200, 200, 200, 255])
  assert.equal(image.data[3], 255)
  assert.equal(image.data[11], 255)
})

test('size mismatch fails loudly rather than silently leaving red pixels', () => {
  const image = { width: 1, height: 1, data: new Uint8ClampedArray(4) }
  const mask = { width: 2, height: 1, data: new Uint8ClampedArray(8) }
  assert.throws(() => paintLowerRegions(image, mask, { boots: '#41434f' }), /equal dimensions/)
})

test('all coat entries are role-1 UV recolors, not independent meshes', () => {
  for (const item of ITEM_SPECS.filter(x => x.slot === 'top')) {
    assert.equal(item.renderMethod, 'coat-uv')
    assert.equal(item.role, 1)
    assert.equal(item.independentMesh, false)
    assert.ok(item.pattern && item.colorCard)
  }
})

test('back/tool items occupy existing exclusive slots and use right-hand/back anchors', () => {
  for (const item of ITEM_SPECS.filter(x => ['back', 'tool'].includes(x.slot))) {
    assert.equal(item.legacy, false)
    assert.ok(item.anchor)
  }
  assert.equal(byId('b7-back-orbit-pack').anchor, 'back')
  assert.equal(byId('b7-back-cloud-cape').anchor, 'back')
  assert.equal(byId('b7-tool-star-chart').anchor, 'right-hand')
  assert.equal(byId('b7-tool-field-lens').anchor, 'right-hand')
})

test('new back replaces old back; new tool replaces old tool without clearing other slots', () => {
  let look = { top: 'b7-coat-cloud', bottom: 'bot-pants', shoes: 'shoe-sneaker', back: 'history-scrollpack', tool: 'b6-tool-pencil' }
  look = wearItem(look, byId('b7-back-orbit-pack'))
  assert.equal(look.back, 'b7-back-orbit-pack')
  assert.equal(look.tool, 'b6-tool-pencil')
  look = wearItem(look, byId('b7-back-cloud-cape'))
  assert.equal(look.back, 'b7-back-cloud-cape')
  look = wearItem(look, byId('b7-tool-star-chart'))
  assert.equal(look.tool, 'b7-tool-star-chart')
  assert.equal(look.back, 'b7-back-cloud-cape')
  look = wearItem(look, byId('b7-tool-field-lens'))
  assert.equal(look.tool, 'b7-tool-field-lens')
  assert.equal(look.top, 'b7-coat-cloud')
  assert.equal(look.bottom, 'bot-pants')
  assert.equal(look.shoes, 'shoe-sneaker')
  look = removeItem(look, 'back')
  assert.equal('back' in look, false)
  assert.equal(look.tool, 'b7-tool-field-lens')
})
