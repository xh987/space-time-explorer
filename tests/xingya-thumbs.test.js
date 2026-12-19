import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ALL_ITEMS, LEGACY_3D_ITEMS } from '../src/v3/catalog.js'
import { ACCESSORY_ITEMS } from '../src/v3/accessory-catalog.js'
import { HEADWEAR_BATCH1_ITEMS } from '../src/v3/headwear-batch1.js'
import { BOTTOMS_SHOES_ITEMS } from '../src/v3/bottoms-shoes-catalog.js'
import { COLLECTIBLE_WEARABLES_B2_ITEMS } from '../src/v3/collectible-wearables-b2.js'
import { COLLECTIBLE_WEARABLES_B3_ITEMS } from '../src/v3/collectible-wearables-b3.js'
import { COLLECTIBLE_WEARABLES_B4_B8_ITEMS } from '../src/v3/collectible-wearables-b4-b8.js'
import { APPAREL_HEAD_B1_ITEMS } from '../src/v3/apparel-head-b1.js'
import { APPAREL_BODY_B1_ITEMS } from '../src/v3/apparel-body-b1.js'
import { WARDROBE_SLOTS, LEGACY_LAYER_ITEMS, itemById } from '../src/utils/partnerItems.js'
import { shelfItemsOfSlot } from '../src/utils/partnerShelf.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const THUMB_DIR = path.join(ROOT, 'src/static/xingya-thumbs')
const OFFICIAL = [...ALL_ITEMS, ...LEGACY_3D_ITEMS, ...ACCESSORY_ITEMS, ...HEADWEAR_BATCH1_ITEMS, ...BOTTOMS_SHOES_ITEMS, ...COLLECTIBLE_WEARABLES_B2_ITEMS, ...COLLECTIBLE_WEARABLES_B3_ITEMS, ...COLLECTIBLE_WEARABLES_B4_B8_ITEMS, ...APPAREL_HEAD_B1_ITEMS, ...APPAREL_BODY_B1_ITEMS]
// 藏品改服装饰品 B3 + B4–B8：前后 70 件，198 件 176 webp 合计约 1.06MB，预算维持 1100KB
const BUDGET = 1100 * 1024

const thumbPath = (id) => path.join(THUMB_DIR, `${id}.webp`)

test('正式商品（35 学科 + 9 P1 + 20 beta.8 配饰 + 8 头饰第一批 + 8 裤装鞋首批 + 12 B2 + 12 B3 + 58 B4–B8 藏品改服装饰品）都有缩略图文件且为 WebP', () => {
  assert.equal(OFFICIAL.length, 198)
  for (const item of OFFICIAL) {
    const file = thumbPath(item.id)
    assert.ok(fs.existsSync(file), `缺少缩略图：${item.id}`)
    const buf = fs.readFileSync(file)
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `${item.id} 不是 RIFF 容器`)
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', `${item.id} 不是 WebP`)
    assert.ok(buf.length > 400, `${item.id} 缩略图过小，疑似空图`)
  }
})

test('缩略图总量控制在 1100KB 以内', () => {
  const files = fs.readdirSync(THUMB_DIR).filter((name) => name.endsWith('.webp'))
  const total = files.reduce((sum, name) => sum + fs.statSync(path.join(THUMB_DIR, name)).size, 0)
  assert.equal(files.length, 198)
  assert.ok(total <= BUDGET, `缩略图合计 ${total} B，超过 1100KB`)
})

test('货架正式商品都用图片，未建模旧件保留显式回退', () => {
  const shelf = WARDROBE_SLOTS.flatMap((slot) => shelfItemsOfSlot(slot))
  // 198 件 3D 正式商品中 mor-007（cw4-clip-flag）内容审核锁定不上架 → 197 + 8 个 2D 发色
  assert.equal(shelf.length, 205)
  const official = shelf.filter((item) => item.slot !== 'hairColor')
  assert.equal(official.length, 197)
  for (const item of official) {
    assert.equal(item.thumbImage, `/static/xingya-thumbs/${item.id}.webp`, `${item.id} 未走图片缩略图`)
    assert.ok(fs.existsSync(thumbPath(item.id)), `${item.id} 图片路径不存在`)
  }
  const hairColors = shelf.filter((item) => item.slot === 'hairColor')
  assert.equal(hairColors.length, 8)
  for (const item of hairColors) {
    assert.equal(item.thumbImage, undefined, `${item.id} 发色应走色块`)
    assert.ok(/^#[0-9a-f]{6}$/i.test(item.color), `${item.id} 缺少发色色值`)
    assert.ok(item.filter, `${item.id} 缺少 2D 滤镜`)
  }
  // 未建模旧件不算正式商品：仍保留旧 2D 立绘，避免出现空缩略图
  for (const item of LEGACY_LAYER_ITEMS) {
    assert.equal(item.thumbImage, undefined)
    assert.ok(item.thumb && item.thumb.endsWith('.png'), `${item.id} 缺少显式回退立绘`)
  }
  // 色块回退只剩发色（无旧立绘的条目）；背景渐变等不上架
  const colorOnly = shelf.filter((item) => !item.thumbImage)
  assert.equal(colorOnly.length, 8)
  assert.ok(colorOnly.every((item) => item.slot === 'hairColor'))
})

test('itemById 能取到缩略图字段，9 件 P1 与 20 件 beta.8 配饰按正式 ID 命中', () => {
  for (const id of [...['crown-cards', 'crown-atlas', 'headwear-fivecrown', 'glass-star', 'top-robe', 'top-jacket', 'back-cape', 'back-halo', 'back-expedition'], ...ACCESSORY_ITEMS.map((item) => item.id), ...COLLECTIBLE_WEARABLES_B2_ITEMS.map((item) => item.id), ...COLLECTIBLE_WEARABLES_B3_ITEMS.map((item) => item.id), ...COLLECTIBLE_WEARABLES_B4_B8_ITEMS.map((item) => item.id)]) {
    const item = itemById(id)
    assert.ok(item, `${id} 不在商品目录`)
    assert.equal(item.thumbImage, `/static/xingya-thumbs/${id}.webp`)
  }
})
