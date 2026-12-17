/**
 * 五学科外观套装（纯函数：不写存档、不发货币、不新增经济数值）。
 *
 * 每科 7 件，ID 与 src/v3/catalog.js 的 3D 目录、src/utils/partnerItems.js
 * 的正式商品目录完全一致，不另造身份：
 *   - 4 件衣帽/背饰：headwear / glasses / top / back，金币购买（180–260）
 *   - 1 件手持 tool：金币购买（120）
 *   - 1 枚徽章 badge：不单卖，绑定现有学科制霸成就 subject_<id>
 *   - 1 个背景 bg：不单卖，集满本科前 6 件（4 衣帽/背饰 + 手持 + 徽章）后解锁
 *
 * 集齐一科（6 件）即获得学科称号与收藏册边框；背景随集齐一并可用。
 * 判定只读取 companionOutfits.owned 与 game.achievements，老存档实时推导，
 * 不新增解锁字段、不补发奖励。
 */

export const SUBJECT_SUITS = [
  {
    id: 'history',
    collectionSubjectId: 'his',
    name: '历史',
    club: '通史研学社',
    title: '青衿学士',
    icon: '🏺',
    frameClass: 'suit-frame-history',
    accent: '#326c59',
    tint: '#e6f0e5',
    // 4 件衣帽/背饰 + 手持（金币购买）
    pieceIds: ['history-cap', 'history-glasses', 'history-robe', 'history-scrollpack', 'history-scroll'],
    badgeId: 'history-badge',
    achievementId: 'subject_history',
    backgroundId: 'history-bg'
  },
  {
    id: 'geography',
    collectionSubjectId: 'geo',
    name: '地理',
    club: '山河考察队',
    title: '山河行者',
    icon: '🧭',
    frameClass: 'suit-frame-geography',
    accent: '#326f8b',
    tint: '#e2eff3',
    pieceIds: ['geography-hat', 'geography-glasses', 'geography-jacket', 'geography-backpack', 'geography-compass'],
    badgeId: 'geography-badge',
    achievementId: 'subject_geography',
    backgroundId: 'geography-bg'
  },
  {
    id: 'morality',
    collectionSubjectId: 'mor',
    name: '道德与法治',
    shortName: '道法',
    club: '明德议事社',
    title: '明德议事官',
    icon: '⚖️',
    frameClass: 'suit-frame-morality',
    accent: '#9d514b',
    tint: '#f5e7df',
    pieceIds: ['morality-beret', 'morality-glasses', 'morality-vest', 'morality-satchel', 'morality-book'],
    badgeId: 'morality-badge',
    achievementId: 'subject_morality',
    backgroundId: 'morality-bg'
  },
  {
    id: 'biology',
    collectionSubjectId: 'bio',
    name: '生物',
    club: '万物观察团',
    title: '万物观察师',
    icon: '🌿',
    frameClass: 'suit-frame-biology',
    accent: '#477a47',
    tint: '#e8f1df',
    pieceIds: ['biology-leafhat', 'biology-goggles', 'biology-coat', 'biology-leafpack', 'biology-lens'],
    badgeId: 'biology-badge',
    achievementId: 'subject_biology',
    backgroundId: 'biology-bg'
  },
  {
    id: 'chemistry',
    collectionSubjectId: 'che',
    name: '化学',
    club: '元素炼金室',
    title: '元素炼金师',
    icon: '⚗️',
    frameClass: 'suit-frame-chemistry',
    accent: '#5e528b',
    tint: '#ece7f4',
    pieceIds: ['chemistry-beret', 'chemistry-goggles', 'chemistry-robe', 'chemistry-flaskpack', 'chemistry-flask'],
    badgeId: 'chemistry-badge',
    achievementId: 'subject_chemistry',
    backgroundId: 'chemistry-bg'
  }
]

const SUIT_MAP = new Map(SUBJECT_SUITS.map((suit) => [suit.id, suit]))

export function getSubjectSuit(subjectId) {
  return SUIT_MAP.get(subjectId) || null
}

/** 套装需要集齐的 6 件（5 件金币件 + 1 枚成就徽章）。 */
export function suitRequiredIds(suit) {
  return [...suit.pieceIds, suit.badgeId]
}

/** 套装全部 7 件（含集满后解锁的背景）。 */
export function suitAllIds(suit) {
  return [...suitRequiredIds(suit), suit.backgroundId]
}

function asSet(list) {
  return new Set(Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [])
}

/**
 * 单科进度。
 * @param {object} suit SUBJECT_SUITS 成员
 * @param {{owned?: string[], achievements?: string[]}} ctx
 */
export function suitProgress(suit, ctx = {}) {
  if (!suit) return null
  const ownedSet = asSet(ctx.owned)
  const achievementSet = asSet(ctx.achievements)
  const pieces = suit.pieceIds.map((id) => ({ id, owned: ownedSet.has(id), kind: 'buy' }))
  const badge = { id: suit.badgeId, owned: achievementSet.has(suit.achievementId), kind: 'achievement' }
  const required = [...pieces, badge]
  const ownedCount = required.filter((entry) => entry.owned).length
  const requiredCount = required.length
  const complete = ownedCount === requiredCount
  return {
    id: suit.id,
    name: suit.name,
    shortName: suit.shortName || suit.name,
    club: suit.club,
    title: suit.title,
    icon: suit.icon,
    accent: suit.accent,
    tint: suit.tint,
    frameClass: suit.frameClass,
    collectionSubjectId: suit.collectionSubjectId,
    achievementId: suit.achievementId,
    pieces,
    badge,
    requiredCount,
    ownedCount,
    remaining: requiredCount - ownedCount,
    complete,
    // 背景不单卖：集满本科 6 件后解锁（与称号/边框同一判定）
    backgroundUnlocked: complete,
    backgroundId: suit.backgroundId
  }
}

/** 五科进度列表。 */
export function subjectSuitState(ctx = {}) {
  return SUBJECT_SUITS.map((suit) => suitProgress(suit, ctx))
}

const SUIT_ITEM_INDEX = (() => {
  const map = new Map()
  SUBJECT_SUITS.forEach((suit) => {
    suit.pieceIds.forEach((id) => map.set(id, { suit, role: 'piece' }))
    map.set(suit.badgeId, { suit, role: 'badge' })
    map.set(suit.backgroundId, { suit, role: 'background' })
  })
  return map
})()

/** 商品 ID 属于哪一科套装；非套装件返回 null。 */
export function suitOfItem(itemId) {
  const hit = SUIT_ITEM_INDEX.get(itemId)
  return hit ? hit.suit : null
}

/**
 * 某件套装商品当前是否可用（拥有 / 成就达成 / 背景随套装解锁）。
 * 与 layerOwnedBy 的区别：背景在这里按「集满本科」派生，而不是按成就。
 */
export function suitItemUnlocked(itemId, ctx = {}) {
  const hit = SUIT_ITEM_INDEX.get(itemId)
  if (!hit) return false
  if (hit.role === 'badge') return asSet(ctx.achievements).has(hit.suit.achievementId)
  if (hit.role === 'background') return suitProgress(hit.suit, ctx).complete
  return asSet(ctx.owned).has(itemId)
}

/** 已集齐（可授予称号/边框）的学科 id 列表。 */
export function completedSuitIds(ctx = {}) {
  return subjectSuitState(ctx).filter((row) => row.complete).map((row) => row.id)
}

/** 学科套装称号；未集齐返回空串。 */
export function suitTitleOf(subjectId, ctx = {}) {
  const row = suitProgress(getSubjectSuit(subjectId), ctx)
  return row && row.complete ? row.title : ''
}
