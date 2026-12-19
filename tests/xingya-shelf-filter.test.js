import test from 'node:test'
import assert from 'node:assert/strict'
import {
  WARDROBE_SLOTS,
  LEGACY_LAYER_ITEMS,
  itemsOfSlot,
  itemById,
  layerOwnedBy
} from '../src/utils/partnerItems.js'
import {
  SHELF_ONLY_NEW_LAYERS,
  markShelfItem,
  shelfItemsOfSlot,
  shelfLegacyItemsOfSlot
} from '../src/utils/partnerShelf.js'
import { ITEM_MAP } from '../src/v3/catalog.js'
import { layerStack } from '../src/utils/partnerCatalog.js'

const shelfIds = () => WARDROBE_SLOTS.flatMap((slot) => shelfItemsOfSlot(slot).map((item) => item.id))
const fullShelfIds = () => WARDROBE_SLOTS.flatMap((slot) => shelfItemsOfSlot(slot, { onlyNewLayers: false }).map((item) => item.id))

test('调试开关默认开启，货架只陈列新分层件', () => {
  assert.equal(SHELF_ONLY_NEW_LAYERS, true)
  // beta.9：发色（hc-*）已上架，不依赖 3D 目录条目，单独放行
  const expected = WARDROBE_SLOTS.flatMap((slot) => itemsOfSlot(slot)
    .filter((item) => (ITEM_MAP.has(item.id) && !item.shelfHidden && !item.contentHold) || item.slot === 'hairColor')
    .map((item) => item.id))
  assert.deepEqual(shelfIds().sort(), expected.sort())
  assert.ok(expected.length >= 9)
  assert.equal(shelfIds().length, expected.length)
  for (const slot of WARDROBE_SLOTS) {
    for (const item of shelfItemsOfSlot(slot)) assert.equal(item.deprecated, false, item.id)
  }
})

test('旧配饰数据仍在，只是不上架；恢复开关后重新出现并标记 deprecated', () => {
  assert.equal(itemsOfSlot('hair').length, 9)
  assert.deepEqual(shelfItemsOfSlot('hair'), [])
  assert.ok(itemById('hair-short'))

  const restored = shelfItemsOfSlot('hair', { onlyNewLayers: false })
  assert.equal(restored.length, itemsOfSlot('hair').length)
  assert.equal(restored.find((item) => item.id === 'hair-short').deprecated, true)
  assert.equal(restored.find((item) => item.id === 'crown-cards'), undefined)

  const crown = shelfItemsOfSlot('headwear', { onlyNewLayers: false }).find((item) => item.id === 'crown-cards')
  assert.equal(crown.deprecated, false)
  // 原目录对象不被货架标记污染
  assert.equal(itemById('hair-short').deprecated, undefined)
  assert.equal(markShelfItem(itemById('hair-short')).deprecated, true)
})

test('旧版兼容 id 调试期不上架，恢复后仅对拥有者回显', () => {
  assert.deepEqual(shelfLegacyItemsOfSlot('glasses', ['face-glasses']), [])
  assert.deepEqual(shelfLegacyItemsOfSlot('mask', ['face-mask']), [])
  const restored = shelfLegacyItemsOfSlot('glasses', ['face-glasses'], { onlyNewLayers: false })
  assert.equal(restored.length, 1)
  assert.equal(restored[0].id, 'face-glasses')
  assert.equal(restored[0].deprecated, true)
  assert.equal(shelfLegacyItemsOfSlot('glasses', [], { onlyNewLayers: false }).length, 0)
  assert.equal(LEGACY_LAYER_ITEMS.length, 2)
})

test('拥有、穿戴与回退渲染不读取货架过滤', () => {
  assert.equal(layerOwnedBy('hair-short', ['hair-short'], []), true)
  assert.equal(layerOwnedBy('hair-short', [], []), false)

  const stack = layerStack({ hair: 'hair-short', glasses: 'glass-round', top: 'top-robe' }, 60, 'full', 327)
  const keys = stack.map((layer) => layer.key)
  assert.ok(keys.includes('hairBack'))
  assert.ok(keys.includes('hairFront'))
  assert.ok(keys.includes('glasses'))
  assert.ok(keys.includes('top'))
  assert.ok(stack.find((layer) => layer.key === 'top').src.endsWith('/top-robe.png'))
  // 货架过滤开着时，旧件依然可穿可按原规则渲染
  assert.equal(SHELF_ONLY_NEW_LAYERS, true)
})
