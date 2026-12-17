/**
 * 星芽 3D 衣柜商品目录（由原型 src/catalog.ts 转译，去掉 TypeScript 类型）。
 * 35 件商品 / 5 个学科主题 / 6 个可渲染槽位 + bg，visibility 三级沿用原型。
 */

export const SLOT_ORDER = ['headwear', 'glasses', 'top', 'back', 'tool', 'badge', 'bg']

export const SLOT_NAMES = {
  headwear: '头饰',
  glasses: '眼镜',
  mask: '面饰',
  top: '服装',
  back: '背饰',
  tool: '手持',
  badge: '徽章',
  bg: '场景'
}

const themeSeeds = [
  {
    id: 'history',
    name: '通史研学社',
    subject: '历史',
    english: 'HISTORY EXPLORER',
    motto: '循一缕微光，见千年山河。',
    description: '青绿交领研学服、史书卷轴与青铜纹样，把厚重的历史穿成轻盈的旅行。',
    unlockCondition: '历史任一册集齐 5 张知识卡',
    accent: '#5f9e83',
    accentDeep: '#326c59',
    soft: '#e6f0e5',
    scene: 'linear-gradient(155deg,#e8efdc 0%,#d6e4ce 52%,#ead9bb 100%)',
    seeds: [
      { suffix: 'cap', slot: 'headwear', name: '青衿学士冠', description: '青绿软巾与铜色云纹，轮廓清晰。', symbol: 'cap', price: 200, visibility: 'head' },
      { suffix: 'glasses', slot: 'glasses', name: '史官明镜', description: '圆框茶晶眼镜，读史料更专注。', symbol: 'glasses', price: 180, visibility: 'head' },
      { suffix: 'robe', slot: 'top', name: '青衿研学服', description: '交领短袍、护腕与铜扣，方便出行。', symbol: 'robe', price: 240, visibility: 'bust' },
      { suffix: 'scrollpack', slot: 'back', name: '卷轴行囊', description: '背幅展开一卷山河，全身形象更清楚。', symbol: 'scroll', price: 240, visibility: 'full' },
      { suffix: 'scroll', slot: 'tool', name: '山河卷轴', description: '展开可查看年代与事件线索。', symbol: 'scroll', price: 120, visibility: 'full' },
      { suffix: 'badge', slot: 'badge', name: '青铜时序徽', description: '通关历史全部册别，达成「历史制霸」成就后获得。', symbol: 'bronze', price: 0, visibility: 'bust', unlockNote: '成就解锁 · 达成「历史制霸」（通关历史全部册别）' },
      { suffix: 'bg', slot: 'bg', name: '编年史卷', description: '淡雅竹简、云纹与远去的城楼。', symbol: 'bg', price: 0, visibility: 'full', unlockNote: '集齐历史科 6 件外观（帽/镜/衣/背/手持/徽章）后解锁' }
    ]
  },
  {
    id: 'geography',
    name: '山河考察队',
    subject: '地理',
    english: 'GEOGRAPHY FIELD CLUB',
    motto: '越过经纬，把世界装进行囊。',
    description: '晴空蓝冲锋衣、宽檐考察帽与罗盘，适合每一次走向山川湖海的学习。',
    unlockCondition: '地理任一册集齐 5 张知识卡',
    accent: '#5c9fbd',
    accentDeep: '#326f8b',
    soft: '#e2eff3',
    scene: 'linear-gradient(155deg,#dceff1 0%,#cfe6dc 50%,#ecdfbf 100%)',
    seeds: [
      { suffix: 'hat', slot: 'headwear', name: '经纬宽檐帽', description: '宽檐与罗盘帽徽，户外感十足。', symbol: 'hat', price: 220, visibility: 'head' },
      { suffix: 'glasses', slot: 'glasses', name: '极光护目镜', description: '深蓝镜片与细框，抵御高原强光。', symbol: 'goggles', price: 200, visibility: 'head' },
      { suffix: 'jacket', slot: 'top', name: '山河冲锋衣', description: '防水外套、地图袋与橙色安全扣。', symbol: 'jacket', price: 220, visibility: 'bust' },
      { suffix: 'backpack', slot: 'back', name: '地形考察包', description: '卷轴地图、登山扣与睡袋绑带。', symbol: 'backpack', price: 240, visibility: 'full' },
      { suffix: 'compass', slot: 'tool', name: '星轨罗盘', description: '指针永远指向下一个未知。', symbol: 'compass', price: 120, visibility: 'full' },
      { suffix: 'badge', slot: 'badge', name: '经纬探索徽', description: '通关地理全部册别，达成「地理制霸」成就后获得。', symbol: 'mountain', price: 0, visibility: 'bust', unlockNote: '成就解锁 · 达成「地理制霸」（通关地理全部册别）' },
      { suffix: 'bg', slot: 'bg', name: '云海等高线', description: '层叠青山、等高线与旅行航线。', symbol: 'bg', price: 0, visibility: 'full', unlockNote: '集齐地理科 6 件外观（帽/镜/衣/背/手持/徽章）后解锁' }
    ]
  },
  {
    id: 'morality',
    name: '明德议事社',
    subject: '道法',
    english: 'CIVICS YOUNG VOICE',
    motto: '明辨是非，也温柔对待世界。',
    description: '暖红马甲、白衬衫与金色天平，让认真表达和倾听成为最酷的事。',
    unlockCondition: '道法任一册集齐 5 张知识卡',
    accent: '#d18475',
    accentDeep: '#9d514b',
    soft: '#f5e7df',
    scene: 'linear-gradient(155deg,#f4e8d8 0%,#eedfdc 55%,#e4e9d9 100%)',
    seeds: [
      { suffix: 'beret', slot: 'headwear', name: '明德贝雷帽', description: '陶土红贝雷帽与小小金叶。', symbol: 'beret', price: 180, visibility: 'head' },
      { suffix: 'glasses', slot: 'glasses', name: '思辨平光镜', description: '轻盈方框，适合阅读与讨论。', symbol: 'square', price: 180, visibility: 'head' },
      { suffix: 'vest', slot: 'top', name: '议事员马甲', description: '暖红马甲、白衬衫与团徽式领针。', symbol: 'vest', price: 200, visibility: 'bust' },
      { suffix: 'satchel', slot: 'back', name: '倾听邮差包', description: '装着建议卡与议事手册。', symbol: 'satchel', price: 200, visibility: 'full' },
      { suffix: 'book', slot: 'tool', name: '明德手记', description: '记录观点，也记录他人的故事。', symbol: 'book', price: 120, visibility: 'full' },
      { suffix: 'badge', slot: 'badge', name: '天平责任徽', description: '通关道德与法治全部册别，达成「道德与法治制霸」成就后获得。', symbol: 'scale', price: 0, visibility: 'bust', unlockNote: '成就解锁 · 达成「道德与法治制霸」（通关道法全部册别）' },
      { suffix: 'bg', slot: 'bg', name: '晨光议事厅', description: '拱窗、橄榄枝与柔和晨光。', symbol: 'bg', price: 0, visibility: 'full', unlockNote: '集齐道法科 6 件外观（帽/镜/衣/背/手持/徽章）后解锁' }
    ]
  },
  {
    id: 'biology',
    name: '万物观察团',
    subject: '生物',
    english: 'LIFE SCIENCE LAB',
    motto: '俯下身，发现每一个小生命。',
    description: '嫩芽绿实验外套、叶片耳饰与观察手册，把好奇心带到森林和细胞世界。',
    unlockCondition: '生物任一册集齐 5 张知识卡',
    accent: '#72a96b',
    accentDeep: '#477a47',
    soft: '#e8f1df',
    scene: 'linear-gradient(155deg,#e7f0d9 0%,#d4e9d5 55%,#f0e6c8 100%)',
    seeds: [
      { suffix: 'leafhat', slot: 'headwear', name: '萌芽观察帽', description: '芽叶绿帽与一片立体新叶。', symbol: 'leafhat', price: 200, visibility: 'head' },
      { suffix: 'goggles', slot: 'glasses', name: '显微护目镜', description: '圆框护目镜，可切换观察倍率。', symbol: 'labgoggles', price: 200, visibility: 'head' },
      { suffix: 'coat', slot: 'top', name: '细胞实验服', description: '短款实验服、绿领带与标本袋。', symbol: 'coat', price: 240, visibility: 'bust' },
      { suffix: 'leafpack', slot: 'back', name: '标本采集包', description: '透明观察盒与植物标本夹。', symbol: 'leafpack', price: 220, visibility: 'full' },
      { suffix: 'lens', slot: 'tool', name: '便携显微镜', description: '用一束光看见细胞与叶脉。', symbol: 'microscope', price: 120, visibility: 'full' },
      { suffix: 'badge', slot: 'badge', name: '叶脉观察徽', description: '通关生物全部册别，达成「生物制霸」成就后获得。', symbol: 'leaf', price: 0, visibility: 'bust', unlockNote: '成就解锁 · 达成「生物制霸」（通关生物全部册别）' },
      { suffix: 'bg', slot: 'bg', name: '温室标本墙', description: '叶片、细胞图鉴与斑驳阳光。', symbol: 'bg', price: 0, visibility: 'full', unlockNote: '集齐生物科 6 件外观（帽/镜/衣/背/手持/徽章）后解锁' }
    ]
  },
  {
    id: 'chemistry',
    name: '元素炼金室',
    subject: '化学',
    english: 'CHEMISTRY ALCHEMY LAB',
    motto: '在变化之中，寻找世界的秩序。',
    description: '雾紫实验袍、星蓝护目镜与烧瓶挂件，让每一次提问都像一场安全的小实验。',
    unlockCondition: '化学任一册集齐 5 张知识卡',
    accent: '#8c7eb6',
    accentDeep: '#5e528b',
    soft: '#ece7f4',
    scene: 'linear-gradient(155deg,#ebe5f3 0%,#dfe8ef 55%,#f2e4d5 100%)',
    seeds: [
      { suffix: 'beret', slot: 'headwear', name: '元素贝雷帽', description: '雾紫软帽与金色环结构饰。', symbol: 'atomhat', price: 220, visibility: 'head' },
      { suffix: 'goggles', slot: 'glasses', name: '光谱护目镜', description: '大框护目镜与淡紫反光镜片。', symbol: 'labgoggles', price: 200, visibility: 'head' },
      { suffix: 'robe', slot: 'top', name: '星蓝实验袍', description: '短袍、深色手套与元素纽扣。', symbol: 'labrobe', price: 260, visibility: 'bust' },
      { suffix: 'flaskpack', slot: 'back', name: '试剂收纳包', description: '防震试管袋与密封烧瓶挂件。', symbol: 'flaskpack', price: 260, visibility: 'full' },
      { suffix: 'flask', slot: 'tool', name: '星光锥形瓶', description: '瓶中星光会随答对题目闪烁。', symbol: 'flask', price: 120, visibility: 'full' },
      { suffix: 'badge', slot: 'badge', name: '元素周期徽', description: '通关化学全部册别，达成「化学制霸」成就后获得。', symbol: 'atom', price: 0, visibility: 'bust', unlockNote: '成就解锁 · 达成「化学制霸」（通关化学全部册别）' },
      { suffix: 'bg', slot: 'bg', name: '光谱实验室', description: '元素网格、玻璃器皿与紫色微光。', symbol: 'bg', price: 0, visibility: 'full', unlockNote: '集齐化学科 6 件外观（帽/镜/衣/背/手持/徽章）后解锁' }
    ]
  }
]

export const THEMES = themeSeeds.map(({ seeds, ...theme }) => ({
  ...theme,
  items: seeds.map((seed) => {
    // 正式化口径（2026-12-17 确认）：
    // 衣帽/背饰与手持走金币；徽章走现有学科制霸成就；背景不单卖，集满本科 6 件后解锁。
    const kind = seed.slot === 'badge' ? 'achievement' : seed.slot === 'bg' ? 'suit' : 'buy'
    return {
      id: `${theme.id}-${seed.suffix}`,
      theme: theme.id,
      slot: seed.slot,
      name: seed.name,
      description: seed.description,
      symbol: seed.symbol,
      price: seed.price,
      kind,
      unlock: kind === 'buy' ? `金币购买 · ${seed.price}` : (seed.unlockNote || theme.unlockCondition),
      visibility: seed.visibility || 'full',
      color: theme.accent
    }
  })
}))

export const ALL_ITEMS = THEMES.flatMap((theme) => theme.items)

import { LEGACY_DESIGNS } from './legacy-design.js'
import { BODY_DESIGNS } from './legacy-body-design.js'
import { FACE_DESIGNS } from './legacy-face-design.js'
import { HAT_DESIGNS } from './legacy-hat-design.js'

const EXTENDED_DESIGNS = { ...LEGACY_DESIGNS, ...BODY_DESIGNS, ...FACE_DESIGNS, ...HAT_DESIGNS }

// 仅本任务有完整参数表与本地 WebP 的 38 件；不包含已有 P1/学科模型。
export const LEGACY_DESIGN_IDS = Object.freeze(Object.keys(EXTENDED_DESIGNS))

// 正式衣橱复用同一商品 ID 的 3D 外观。价格/成就仍以 utils/partnerItems.js 为唯一来源，
// 这里只补充渲染所需的槽位和取景级别，不另设收费或解锁配置。
export const LEGACY_3D_VISIBILITY = {
  'crown-cards': 'head',
  'crown-atlas': 'head',
  'headwear-fivecrown': 'head',
  'glass-star': 'head',
  'top-robe': 'bust',
  'top-jacket': 'bust',
  'back-cape': 'head',
  'back-halo': 'head',
  'back-expedition': 'head',
  // 旧件回架第一批：真实程序化模型，参数见 legacy-design.js。
  'glass-round': 'head',
  'glass-square': 'head',
  'back-pack': 'full',
  'hat-cap': 'head',
  'hat-graduate': 'head',
  ...Object.fromEntries(Object.entries(EXTENDED_DESIGNS).map(([id, fit]) => [id, fit.visibility]))
}

export const LEGACY_3D_ITEMS = Object.entries(LEGACY_3D_VISIBILITY).map(([id, visibility]) => ({
  id,
  theme: 'legacy',
  slot: EXTENDED_DESIGNS[id]?.slot || (id.startsWith('crown-') || id === 'headwear-fivecrown' ? 'headwear' : id.startsWith('glass-') ? 'glasses' : id.startsWith('top-') ? 'top' : 'back'),
  name: id,
  price: undefined,
  visibility,
  color: undefined
}))

export const ITEM_MAP = new Map([...ALL_ITEMS, ...LEGACY_3D_ITEMS].map((item) => [item.id, item]))

export function themeById(id) {
  return THEMES.find((theme) => theme.id === id) || THEMES[0]
}

export function defaultLook(themeId = 'history') {
  return { hair: 'hair-short', mood: 'happy', ...lookForTheme(themeId) }
}

export function lookForTheme(themeId) {
  const look = {}
  for (const item of themeById(themeId).items) look[item.slot] = item.id
  return look
}

export function applyTheme(look, themeId) {
  const next = { ...look }
  for (const slot of SLOT_ORDER) delete next[slot]
  return { ...next, ...lookForTheme(themeId) }
}

export function toggleItem(look, item) {
  const next = { ...look }
  if (next[item.slot] === item.id) delete next[item.slot]
  else next[item.slot] = item.id
  return resolveLook(next)
}

export function resolveLook(look, extraItems = ALL_ITEMS) {
  const next = { ...look }
  const known = new Set([...ITEM_MAP.values(), ...extraItems].map((item) => item.id))
  for (const slot of [...SLOT_ORDER, 'ear', 'beard', 'bottom', 'shoes', 'gloves']) {
    const id = next[slot]
    if (id && !known.has(id)) delete next[slot]
  }
  if (next.mask) delete next.glasses
  return next
}

export function visibleLayers(look, view) {
  const resolved = resolveLook(look)
  const viewRank = { head: 0, bust: 1, full: 2 }
  const rank = viewRank[view]
  return [...SLOT_ORDER, 'ear', 'beard', 'bottom', 'shoes', 'gloves'].filter((slot) => {
    const id = resolved[slot]
    if (!id) return false
    const item = ITEM_MAP.get(id)
    return item && viewRank[item.visibility] <= rank
  })
}

export function themeTotalPrice(theme) {
  return theme.items.reduce((sum, item) => sum + item.price, 0)
}

export function ownedByDefault(themeId) {
  return new Set(themeById(themeId).items.filter((item) => item.price > 0).map((item) => item.id))
}

export function buildPartnerItems(theme) {
  return theme.items.map((item) => ({
    id: item.id,
    name: item.name,
    price: item.price,
    slot: item.slot,
    condition: item.price === 0 ? item.unlock : '',
    minSize: item.visibility === 'head' ? 56 : item.visibility === 'bust' ? 72 : 327,
    theme: item.theme,
    description: item.description
  }))
}
