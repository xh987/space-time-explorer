/**
 * 伙伴分层装扮：商品目录。
 * 名称/价格/缩略图只服务于商店与换装页，不参与渲染。
 * 成就型条目 price=0，不出售，由 game.achievements 实时推导拥有。
 */
import { HAIR_COLORS, BACKGROUNDS, minSizeOf } from './partnerCatalog'
import { ATLAS_TOTAL, ATLAS_LEVEL_TOTAL } from './knowledgeAtlas'

export const SLOT_NAMES = {
  hair: '发型',
  hairColor: '发色',
  headwear: '头饰',
  ear: '耳饰',
  face: '面纹',
  mouth: '嘴型',
  beard: '胡子',
  glasses: '眼镜',
  mask: '面具',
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
  ['hair-pony', '马尾', 240],
  ['hair-short2', '齐耳短发', 240],
  ['hair-pony2', '高马尾', 320],
  ['hair-buns', '双丸子', 420],
  ['hair-braid', '侧编发', 560],
  ['hair-long', '及腰长发', 720],
  ['hair-galaxy', '星海长发', 0]
]

export const HEADWEAR = [
  ['hat-beret', '贝雷帽', 140],
  ['hat-crown', '小皇冠', 260],
  ['hat-phones', '耳机', 180],
  ['hat-hood', '兜帽', 160],
  ['hat-cap', '鸭舌帽', 160],
  ['hat-beret2', '格纹贝雷帽', 240],
  ['headband-bunny', '兔耳发箍', 320],
  ['hat-graduate', '学士帽', 420],
  ['headset-cat', '猫耳耳机', 560],
  ['helm-knight', '骑士头盔', 720],
  ['crown-cards', '全卡王冠', 0],
  ['crown-atlas', '图鉴王冠', 0],
  ['headwear-fivecrown', '五科冠', 0]
]

export const EAR = [
  ['ear-stud', '圆珠耳钉', 140],
  ['ear-hoop', '月牙耳环', 220],
  ['ear-wing', '羽骨耳翼', 320],
  ['ear-chain', '星垂长耳线', 460],
  ['ear-peak', '登峰耳羽', 0],
  ['ear-day300', '三百日垂饰', 0]
]

export const MOUTH = [
  ['mouth-smile', '微笑', 120],
  ['mouth-press', '抿嘴', 160],
  ['mouth-laugh', '大笑', 220],
  ['mouth-pout', '嘟嘴', 300]
]

export const BEARD = [
  ['beard-stache', '小胡子', 140],
  ['beard-goatee', '山羊胡', 200],
  ['beard-full', '络腮胡', 280],
  ['beard-long', '岁月长须', 0]
]

export const GLASSES = [
  ['glass-round', '圆框眼镜', 160],
  ['glass-square', '方框眼镜', 240],
  ['glass-sun', '墨镜', 340],
  ['glass-star', '全三星镜', 0]
]

export const MASK = [
  ['mask-eye', '半脸眼罩', 220],
  ['mask-butterfly', '蝴蝶面具', 320],
  ['mask-full', '全脸面罩', 460],
  ['mask-companion', '同行面罩', 0]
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
  ['back-halo', '光环', 440],
  ['back-expedition', '远征背包', 0]
]

export const SLOT_ITEMS = {
  hair: HAIR,
  hairColor: HAIR_COLORS,
  headwear: HEADWEAR,
  ear: EAR,
  face: FACE,
  mouth: MOUTH,
  beard: BEARD,
  glasses: GLASSES,
  mask: MASK,
  top: TOP,
  bottom: BOTTOM,
  shoes: SHOES,
  gloves: GLOVES,
  back: BACK,
  bg: BACKGROUNDS
}

export const WARDROBE_SLOTS = ['hair', 'hairColor', 'headwear', 'ear', 'face', 'mouth', 'beard', 'glasses', 'mask', 'top', 'bottom', 'shoes', 'gloves', 'back', 'bg']

// 成就型配饰：达成即拥有、商店不可买（复用在用成就，不新增解锁字段）
const ACHIEVEMENT_UNLOCK = {
  'hair-galaxy': { achievement: 'answer_4500', condition: '累计答题 4500 题' },
  'crown-cards': { achievement: 'cards_296', condition: `集齐全部 ${ATLAS_TOTAL} 张知识卡` },
  'crown-atlas': { achievement: 'atlas_247', condition: `图鉴收录全学科 ${ATLAS_TOTAL} 课` },
  'ear-peak': { achievement: 'accuracy_95', condition: '答满 2500 题且正确率 ≥95%' },
  'ear-day300': { achievement: 'streak_300', condition: '连续打卡 300 天' },
  'beard-long': { achievement: 'study_365', condition: '累计学习 365 天' },
  'glass-star': { achievement: 'star_888', condition: `${ATLAS_LEVEL_TOTAL} 个关卡全部三星` },
  'mask-companion': { achievement: 'companion_exp4000', condition: '伙伴经验达到 4000' },
  'back-expedition': { achievement: 'challenge_star_150', condition: '挑战关累计 150 星' },
  'headwear-fivecrown': { achievement: 'subject_balance_1000', condition: '五个学科各答对 1000 题' }
}

// 老档案 id：face-glasses / face-mask 迁到独立槽后继续可穿，不重复上架
export const LEGACY_LAYER_ITEMS = [
  { id: 'face-glasses', name: '圆框眼镜（旧版）', price: 120, slot: 'glasses', legacy: true, thumb: '/static/partner/face-glasses.png' },
  { id: 'face-mask', name: '口罩（旧版）', price: 160, slot: 'mask', legacy: true, thumb: '/static/partner/face-mask.png' }
]

// 换装页 chip 的裁剪框（画布坐标）
const THUMB_CROP = {
  hair: [140, 150, 250, 240],
  headwear: [120, 90, 280, 260],
  ear: [96, 220, 320, 300],
  face: [160, 245, 220, 220],
  mouth: [200, 300, 112, 120],
  beard: [170, 290, 192, 220],
  glasses: [140, 230, 252, 150],
  mask: [120, 210, 272, 260],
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
  'back-pack': [100, 430, 320, 280],
  'back-expedition': [90, 380, 332, 330]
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
    const unlock = ACHIEVEMENT_UNLOCK[item.id]
    if (unlock) {
      item.achievement = unlock.achievement
      item.condition = unlock.condition
    }
    // 小尺寸档不发请求的件，商店/换装页要在购买前说清
    item.minSize = minSizeOf(item.id)
    if (ITEM_CROP[row[0]]) item.thumbCrop = ITEM_CROP[row[0]]
    return item
  })
  items.forEach((item) => { ITEM_MAP[item.id] = item })
  return items
}

WARDROBE_SLOTS.forEach(itemsOfSlot)
LEGACY_LAYER_ITEMS.forEach((item) => { ITEM_MAP[item.id] = item })

// 已拥有 = 金币买过 ∪ 绑定成就已达成
export function layerOwnedBy(id, owned, achievements) {
  if (Array.isArray(owned) && owned.includes(id)) return true
  const unlock = ACHIEVEMENT_UNLOCK[id]
  return Boolean(unlock && Array.isArray(achievements) && achievements.includes(unlock.achievement))
}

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
