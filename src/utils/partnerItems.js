/**
 * 伙伴分层装扮：商品目录。
 * 名称/价格/缩略图只服务于商店与换装页，不参与渲染。
 * 成就型条目 price=0，不出售，由 game.achievements 实时推导拥有。
 */
import { HAIR_COLORS, BACKGROUNDS, minSizeOf } from './partnerCatalog'
import { ATLAS_TOTAL, ATLAS_LEVEL_TOTAL } from './knowledgeAtlas'
import { ALL_ITEMS, ITEM_MAP as CATALOG_ITEM_MAP } from '../v3/catalog'
import { HEADWEAR_BATCH1_ITEMS } from '../v3/headwear-batch1'
import { ACCESSORY_ITEMS } from '../v3/accessory-catalog'
import { COLLECTIBLE_WEARABLES_B2_ITEMS } from '../v3/collectible-wearables-b2'
import { COLLECTIBLE_WEARABLES_B3_ITEMS } from '../v3/collectible-wearables-b3'
import { COLLECTIBLE_WEARABLES_B4_B8_ITEMS } from '../v3/collectible-wearables-b4-b8'
import { APPAREL_HEAD_B1_ITEMS } from '../v3/apparel-head-b1'
import { APPAREL_BODY_B1_ITEMS } from '../v3/apparel-body-b1'
import { SUBJECT_SUITS, suitProgress } from './subjectSuits'
import { isAchievementItemApproved, ACHIEVEMENT_ITEM_BINDINGS } from './achievementUnlocks'

export const SLOT_NAMES = {
  hair: '发型',
  hairColor: '发色',
  headwear: '头饰',
  hairClip: '发夹',
  ear: '耳饰',
  face: '面纹',
  mouth: '嘴型',
  beard: '胡子',
  glasses: '眼镜',
  mask: '面具',
  iris: '虹膜',
  top: '上衣',
  bottom: '下衣',
  shoes: '鞋',
  gloves: '手饰',
  back: '背饰',
  tool: '手持',
  badge: '徽章',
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

// beta.8 新增独立 iris 槽（id/名称/价格来自 b6 接入包 items.json）
export const IRIS = []

export const TOP = [
  ['top-tee', '短袖', 160],
  ['top-tunic', '长衫', 200],
  ['top-robe', '长袍', 240],
  ['top-jacket', '夹克', 220]
]

export const BOTTOM = [
  ['bot-pants', '长裤', 150],
  ['bot-skirt', '短裙', 170],
  ['bot-cargo', '工装裤', 190],
  // beta.9 裤装首批新设计 2 件（价格按 xingya-bottoms-shoes-batch1 建议价）
  ['b7-bottom-cloud-jogger', '云朵束脚裤', 180],
  ['b7-bottom-star-shorts', '星章短裤套装', 170]
]

export const SHOES = [
  ['shoe-sneaker', '帆布鞋', 120],
  ['shoe-boot', '短靴', 150],
  ['shoe-tall', '长靴', 180],
  // beta.9 鞋首批新设计 1 件（价格按 xingya-bottoms-shoes-batch1 建议价）
  ['b7-shoe-orbit-runner', '星轨运动鞋', 200]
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

export const TOOL = []
export const BADGE = []
// beta.10 独立发夹层：不复用发型槽 hair
export const HAIR_CLIP = []

export const SLOT_ITEMS = {
  hair: HAIR,
  hairColor: HAIR_COLORS,
  headwear: HEADWEAR,
  hairClip: HAIR_CLIP,
  ear: EAR,
  face: FACE,
  mouth: MOUTH,
  beard: BEARD,
  glasses: GLASSES,
  mask: MASK,
  iris: IRIS,
  top: TOP,
  bottom: BOTTOM,
  shoes: SHOES,
  gloves: GLOVES,
  back: BACK,
  tool: TOOL,
  badge: BADGE,
  bg: BACKGROUNDS
}

// 五学科 35 件正式商品：ID 与 src/v3/catalog.js 一一对应，直接并入对应槽位。
// 行结构沿用 [id, name, price]；背景行第 4 列放渐变底色（货架色块用）。
// 徽章 price=0 且在 ACHIEVEMENT_UNLOCK 绑定现有学科制霸成就；
// 背景 price=0 且标记 suitUnlock，集满本科 6 件后解锁（见 subjectSuits.js）。
const THEME_SCENE_CSS = {
  history: 'linear-gradient(155deg,#e8efdc 0%,#d6e4ce 52%,#ead9bb 100%)',
  geography: 'linear-gradient(155deg,#dceff1 0%,#cfe6dc 50%,#ecdfbf 100%)',
  morality: 'linear-gradient(155deg,#f4e8d8 0%,#eedfdc 55%,#e4e9d9 100%)',
  biology: 'linear-gradient(155deg,#e7f0d9 0%,#d4e9d5 55%,#f0e6c8 100%)',
  chemistry: 'linear-gradient(155deg,#ebe5f3 0%,#dfe8ef 55%,#f2e4d5 100%)'
}
ALL_ITEMS.forEach((item) => {
  if (!SLOT_ITEMS[item.slot]) return
  if (item.slot === 'bg') {
    SLOT_ITEMS.bg.push([item.id, item.name, 0, THEME_SCENE_CSS[item.theme] || item.color])
  } else {
    SLOT_ITEMS[item.slot].push([item.id, item.name, item.price])
  }
})
// beta.8 Phase 2：8 件头饰按包内 items.mjs 进入正式货架（3 件复用现有成就）。
HEADWEAR_BATCH1_ITEMS.forEach((item) => {
  if (!SLOT_ITEMS[item.slot]) return
  SLOT_ITEMS[item.slot].push([item.id, item.name, item.price])
})

// beta.8 Phase 1：20 件配饰按 items.json 进正式货架；两个 0 金币成就款标记 achievementPending。
ACCESSORY_ITEMS.forEach((item) => {
  if (!SLOT_ITEMS[item.slot]) SLOT_ITEMS[item.slot] = []
  SLOT_ITEMS[item.slot].push([item.id, item.name, item.price])
})

// beta.10：12 件藏品改服装饰品 B2 按包内 items.json 进正式货架（新 hairClip 独立槽）。
COLLECTIBLE_WEARABLES_B2_ITEMS.forEach((item) => {
  if (!SLOT_ITEMS[item.slot]) SLOT_ITEMS[item.slot] = []
  SLOT_ITEMS[item.slot].push([item.id, item.name, item.price])
})

// 藏品改服装饰品 B3（12 件）进正式目录（新面饰 mask / 耳饰 / 背饰 / 手持与独立发夹）。
COLLECTIBLE_WEARABLES_B3_ITEMS.forEach((item) => {
  if (!SLOT_ITEMS[item.slot]) SLOT_ITEMS[item.slot] = []
  SLOT_ITEMS[item.slot].push([item.id, item.name, item.price])
})

// 藏品改服装饰品 B4–B8（58 件）进正式目录；其中 mor-007 内容审核前只登记不入可售列表（shelfHidden）。
COLLECTIBLE_WEARABLES_B4_B8_ITEMS.forEach((item) => {
  if (!SLOT_ITEMS[item.slot]) SLOT_ITEMS[item.slot] = []
  SLOT_ITEMS[item.slot].push([item.id, item.name, item.price])
})

// 头面部服饰 B1（18 件）与身体足部服饰 B1（18 件）按各自 items.json 进正式货架。
APPAREL_HEAD_B1_ITEMS.forEach((item) => {
  if (!SLOT_ITEMS[item.slot]) SLOT_ITEMS[item.slot] = []
  SLOT_ITEMS[item.slot].push([item.id, item.name, item.price])
})
APPAREL_BODY_B1_ITEMS.forEach((item) => {
  if (!SLOT_ITEMS[item.slot]) SLOT_ITEMS[item.slot] = []
  SLOT_ITEMS[item.slot].push([item.id, item.name, item.price])
})

export const WARDROBE_SLOTS = ['hair', 'hairColor', 'headwear', 'hairClip', 'ear', 'face', 'mouth', 'beard', 'glasses', 'mask', 'iris', 'top', 'bottom', 'shoes', 'gloves', 'back', 'tool', 'badge', 'bg']

// 3D 取景级别 -> 货架 chip 最小显示尺寸（与 v3/catalog.js visibility 对齐）
const THEME_MIN_SIZE = { head: 56, bust: 72, full: 327 }
const THEME_VISIBILITY = new Map(ALL_ITEMS.map((item) => [item.id, item.visibility]))
// 套装背景按学科归属，供 layerOwnedBy 做「集满本科」派生解锁
const SUIT_BG = new Map(SUBJECT_SUITS.map((suit) => [suit.backgroundId, suit.id]))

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
  'headwear-fivecrown': { achievement: 'subject_balance_1000', condition: '五个学科各答对 1000 题' },
  // beta.8 Phase 2 头饰第一批：复用现有成就，不新增成就字段
  'hat-hourglass': { achievement: 'review_50', condition: '复习队列毕业 50 题' },
  'hat-rocket': { achievement: 'sprint_12', condition: '抢答赛答对 12 题' },
  'hat-lighthouse': { achievement: 'level_50', condition: '通关 50 个关卡' },
  // 五学科徽章：复用现有「学科制霸」成就（通关该学科全部册别），不新增成就/数值
  'history-badge': { achievement: 'subject_history', condition: '通关历史全部册别，达成「历史制霸」' },
  'geography-badge': { achievement: 'subject_geography', condition: '通关地理全部册别，达成「地理制霸」' },
  'morality-badge': { achievement: 'subject_morality', condition: '通关道德与法治全部册别，达成「道德与法治制霸」' },
  'biology-badge': { achievement: 'subject_biology', condition: '通关生物全部册别，达成「生物制霸」' },
  'chemistry-badge': { achievement: 'subject_chemistry', condition: '通关化学全部册别，达成「化学制霸」' }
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
    // 五学科正式商品：补主题、解锁类型与色块（无独立 2D 货架图时用学科色）
    const themeVisibility = THEME_VISIBILITY.get(item.id)
    if (themeVisibility) {
      const v3Item = ALL_ITEMS.find((entry) => entry.id === item.id)
      item.theme = v3Item.theme
      item.kind = v3Item.kind
      item.color = v3Item.color
      if (item.kind === 'suit') {
        item.suitUnlock = item.theme
        item.condition = v3Item.unlock
      }
      if (item.kind === 'achievement' && !item.condition) item.condition = v3Item.unlock
    }
    // 套装背景：单卖关闭，按「集满本科 6 件」派生解锁
    if (SUIT_BG.has(item.id)) {
      item.kind = 'suit'
      item.suitUnlock = SUIT_BG.get(item.id)
      if (!item.condition) {
        const suit = SUBJECT_SUITS.find((entry) => entry.backgroundId === item.id)
        item.condition = suit ? `集齐${suit.shortName || suit.name}科 6 件外观后解锁` : '集齐本学科套装后解锁'
      }
    }
    // beta.8 配饰 / Phase 2 头饰：主题/获取类型/取景尺寸/头像信息来自 3D 目录；
    // 成就款无正式成就 ID 时只标记待定，不伪造 achievement。
    const v3Accessory = CATALOG_ITEM_MAP.get(item.id)
    // 裤装/鞋 8 件与 beta.8 配饰/头饰同走正式 3D 目录字段（主题、价格类型、取景、色块）
    const v3Lower = v3Accessory && (v3Accessory.slot === 'bottom' || v3Accessory.slot === 'shoes')
    const v3Extra = v3Accessory && (
      v3Accessory.theme === 'b6' || v3Accessory.theme === 'hw1' || /^cw[2-8]$/.test(v3Accessory.theme || '')
      || v3Accessory.theme === 'ah1' || v3Accessory.theme === 'b7' || v3Lower
    )
    if (v3Extra) {
      item.theme = v3Accessory.theme
      item.kind = v3Accessory.kind
      item.color = v3Accessory.color
      item.visibility = v3Accessory.visibility
      if (v3Accessory.shortName) item.shortName = v3Accessory.shortName
      if (v3Accessory.minAvatarSize) item.minAvatarSize = v3Accessory.minAvatarSize
      if (v3Accessory.avatars) item.avatars = v3Accessory.avatars
      if (v3Accessory.avatars2x) item.avatars2x = v3Accessory.avatars2x
      if (v3Accessory.sourceCollectibleId) item.sourceCollectibleId = v3Accessory.sourceCollectibleId
      if (v3Accessory.sourceCollectibleName) item.sourceCollectibleName = v3Accessory.sourceCollectibleName
      if (v3Accessory.clearSlotsOnWear) item.clearSlotsOnWear = [...v3Accessory.clearSlotsOnWear]
      if (v3Accessory.suppressVisualSlots) item.suppressVisualSlots = [...v3Accessory.suppressVisualSlots]
      if (v3Accessory.restoreClearedGearOnRemove === false) item.restoreClearedGearOnRemove = false
      // 身体服饰 B1 上衣：coat UV 配色/图案字段透传到正式商品，供详情/试穿/头像识别 UV-only
      if (v3Accessory.renderMethod) item.renderMethod = v3Accessory.renderMethod
      if (v3Accessory.coatUvOnly) item.coatUvOnly = true
      if (v3Accessory.coatRole) item.coatRole = v3Accessory.coatRole
      if (v3Accessory.coatColor) item.coatColor = v3Accessory.coatColor
      if (v3Accessory.patternColor) item.patternColor = v3Accessory.patternColor
      if (v3Accessory.motif) item.motif = v3Accessory.motif
      if (v3Accessory.patternOverlay) item.patternOverlay = v3Accessory.patternOverlay
      if (v3Accessory.shelfHidden) item.shelfHidden = true
      if (v3Accessory.contentHold) {
        item.contentHold = true
        item.contentApproved = isAchievementItemApproved(item.id)
      }
      if (v3Accessory.achievement) {
        item.achievement = v3Accessory.achievement
        item.condition = v3Accessory.condition || v3Accessory.unlock || item.condition
        // 星芽成就饰品：必须已按账本发放入 owned，不能靠状态直接授权穿戴
        if (ACHIEVEMENT_ITEM_BINDINGS[item.id]) item.achievementRewardOnly = true
      }
      if (v3Accessory.sourceBatch) item.sourceBatch = v3Accessory.sourceBatch
      if (v3Accessory.productImage) item.productImage = v3Accessory.productImage
      if (v3Accessory.achievementPending) {
        item.achievementPending = true
        item.condition = v3Accessory.condition || v3Accessory.unlock
      } else if (v3Accessory.kind === 'achievement' && !item.condition) {
        item.condition = v3Accessory.unlock
      }
    }
    // 小尺寸档不发请求的件，商店/换装页要在购买前说清
    const visibility = themeVisibility || (v3Extra ? v3Accessory.visibility : '')
    item.minSize = visibility ? THEME_MIN_SIZE[visibility] : minSizeOf(item.id)
    // 已在 3D 衣柜注册的正式商品：货架/橱窗优先用渲染出的真实正面小图，
    // 缺图时才回退到上面的学科色块或旧 2D 立绘。
    if (CATALOG_ITEM_MAP.has(item.id)) item.thumbImage = `/static/xingya-thumbs/${item.id}.webp`
    if (ITEM_CROP[row[0]]) item.thumbCrop = ITEM_CROP[row[0]]
    return item
  })
  items.forEach((item) => { ITEM_MAP[item.id] = item })
  return items
}

WARDROBE_SLOTS.forEach(itemsOfSlot)
LEGACY_LAYER_ITEMS.forEach((item) => { ITEM_MAP[item.id] = item })

// 已拥有 = 金币买过 ∪ 绑定成就已达成 ∪ 套装背景随「集满本科」派生解锁
export function layerOwnedBy(id, owned, achievements) {
  // 内容审核件未逐件批准前一律视为未拥有（即使脏档中出现在 owned）
  const held = itemById(id)
  if (held && held.contentHold && !isAchievementItemApproved(id)) return false
  if (Array.isArray(owned) && owned.includes(id)) return true
  const unlock = ACHIEVEMENT_UNLOCK[id]
  if (unlock && Array.isArray(achievements) && achievements.includes(unlock.achievement)) return true
  const suitId = SUIT_BG.get(id)
  if (suitId) {
    const suit = SUBJECT_SUITS.find((entry) => entry.id === suitId)
    return Boolean(suit && suitProgress(suit, { owned, achievements }).complete)
  }
  return false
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
