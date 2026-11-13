/**
 * 伙伴分层装扮：商品目录（P1，34 件）。
 * 名称/价格/缩略图只服务于商店与换装页，不参与渲染。
 */
import { HAIR_COLORS, BACKGROUNDS } from './partnerCatalog'

export const SLOT_NAMES = {
  hair: '发型',
  hairColor: '发色',
  headwear: '头饰',
  face: '脸饰',
  top: '上衣',
  bottom: '下衣',
  shoes: '鞋',
  gloves: '手饰',
  back: '背饰',
  bg: '背景'
}

export const HAIR = [
  ['hair-short', '短发', 180],
  ['hair-wave', '波浪', 200],
  ['hair-pony', '马尾', 240]
]

export const HEADWEAR = [
  ['hat-beret', '贝雷帽', 140],
  ['hat-crown', '小皇冠', 260],
  ['hat-phones', '耳机', 180],
  ['hat-hood', '兜帽', 160]
]

export const TOP = [
  ['top-tee', '短袖', 160],
  ['top-tunic', '长衫', 200],
  ['top-robe', '长袍', 240],
  ['top-jacket', '夹克', 220]
]

export const BOTTOM = [
  ['bot-pants', '长裤', 150],
  ['bot-skirt', '短裙', 170],
  ['bot-cargo', '工装裤', 190]
]

export const SHOES = [
  ['shoe-sneaker', '帆布鞋', 120],
  ['shoe-boot', '短靴', 150],
  ['shoe-tall', '长靴', 180]
]

export const FACE = [
  ['face-glasses', '圆框眼镜', 120],
  ['face-mask', '口罩', 160],
  ['face-mark', '面纹', 190]
]

export const GLOVES = [
  ['glove-knit', '针织手套', 140],
  ['glove-bracelet', '手环', 160],
  ['glove-ring', '戒指', 180]
]

export const BACK = [
  ['back-pack', '双肩包', 380],
  ['back-cape', '披风', 420],
  ['back-halo', '光环', 440]
]

export const SLOT_ITEMS = {
  hair: HAIR,
  hairColor: HAIR_COLORS,
  headwear: HEADWEAR,
  face: FACE,
  top: TOP,
  bottom: BOTTOM,
  shoes: SHOES,
  gloves: GLOVES,
  back: BACK,
  bg: BACKGROUNDS
}

export const WARDROBE_SLOTS = ['hair', 'hairColor', 'headwear', 'face', 'top', 'bottom', 'shoes', 'gloves', 'back', 'bg']

// 换装页 chip 的裁剪框（画布坐标）
const THUMB_CROP = {
  hair: [140, 150, 250, 240],
  headwear: [120, 90, 280, 260],
  face: [160, 245, 220, 220],
  top: [120, 420, 280, 300],
  bottom: [170, 620, 180, 130],
  shoes: [190, 660, 140, 90],
  gloves: [126, 500, 280, 280],
  back: [40, 20, 440, 740]
}

// 背饰三件分布在画布不同高度，按件给裁剪框，共用一个框会只看到其中一件
const ITEM_CROP = {
  'back-halo': [150, 70, 240, 150],
  'back-cape': [80, 400, 360, 350],
  'back-pack': [100, 430, 320, 280]
}

const ITEM_MAP = {}

export function itemById(id) {
  return ITEM_MAP[id] || null
}

export function itemsOfSlot(slot) {
  const list = SLOT_ITEMS[slot] || []
  const items = list.map((row) => {
    const item = { id: row[0], name: row[1], price: row[2], slot }
    if (slot === 'hairColor') {
      item.filter = row[3]
      item.color = row[4]
    } else if (slot === 'bg') {
      item.bg = row[3]
    } else if (slot === 'hair') {
      item.thumb = `/static/partner/${row[0]}-front.png`
    } else {
      item.thumb = `/static/partner/${row[0]}.png`
    }
    if (ITEM_CROP[row[0]]) item.thumbCrop = ITEM_CROP[row[0]]
    return item
  })
  items.forEach((item) => { ITEM_MAP[item.id] = item })
  return items
}

WARDROBE_SLOTS.forEach(itemsOfSlot)

export function thumbStyle(item, size) {
  const c = (item && item.thumbCrop) || THUMB_CROP[item && item.slot]
  if (!c) return null
  const s = size / c[2]
  return {
    width: `${Math.round(512 * s)}px`,
    height: `${Math.round(768 * s)}px`,
    left: `${Math.round(-c[0] * s)}px`,
    top: `${Math.round(-c[1] * s)}px`
  }
}
