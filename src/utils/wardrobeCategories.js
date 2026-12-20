/**
 * 伙伴衣橱分类抽屉（beta.13 A 方案）的纯数据层。
 *
 * 真实数据口径：19 个登记槽位 258 条；默认上架 205 件，其中金币 86 / 审核中 13 /
 * 成就待定 2 / 套装解锁 5 / 成就 99。旧款只在“已拥有或当前仍穿着”时进入条件组。
 *
 * 状态优先级（互斥，只取最高一项）：
 * 1. 未批准内容审核件            -> review（即使脏档 owned 也不可穿戴/购买）
 * 2. 已批准但尚未发放的审核件    -> review-pending（显示“待发放”，不显示“审核中”）
 * 3. 已拥有（按 layerOwnedBy 实时推导）-> 组件层显示为 owned
 * 4. 成就待定                    -> pending
 * 5. 套装解锁                    -> suit
 * 6. 成就绑定                    -> achievement
 * 7. 金币价 > 0                  -> coins
 * 8. 其它                        -> unavailable
 *
 * 试穿与商店共用本文件的分类、计数、拥有权和状态文案；操作层由页面按 mode 决定。
 */
import { SLOT_NAMES, WARDROBE_SLOTS, itemsOfSlot, itemById, layerOwnedBy, LEGACY_LAYER_ITEMS } from './partnerItems.js'
import { shelfItemsOfSlot } from './partnerShelf.js'
import { applyFaceConflicts, composeTryOnLayers } from './companion.js'

export const WARDROBE_PREF_KEY = 'ste.partner.wardrobe.ui.v1'

export const WARDROBE_GROUPS = Object.freeze([
  { key: 'head', name: '头部造型', slots: ['headwear', 'hairClip', 'glasses', 'ear', 'mask', 'hairColor'] },
  { key: 'body', name: '身上穿搭', slots: ['top', 'bottom', 'shoes'] },
  { key: 'carry', name: '随行搭配', slots: ['back', 'tool'] },
  { key: 'more', name: '更多细节', slots: ['iris', 'badge', 'bg'] },
  { key: 'legacy', name: '我的旧款', slots: ['legacy'] }
])

export const WARDROBE_CATEGORY_ORDER = Object.freeze(
  WARDROBE_GROUPS.flatMap((group) => group.slots)
)

export const WARDROBE_STATE_TEXT = Object.freeze({
  coins: '金币购买',
  review: '内容审核中',
  'review-pending': '待发放',
  pending: '成就待定',
  suit: '集满本科解锁',
  achievement: '成就解锁',
  unavailable: '暂未开放',
  legacy: '我的旧款'
})

// 获取状态只由条目自身与审核批准态决定，与是否已拥有无关；
// 已拥有由组件层叠加显示（与总览的 86/112/2/5 口径一致）。
export function itemAccessState(item) {
  if (!item) return 'unavailable'
  if (item.contentHold) return item.contentApproved ? 'review-pending' : 'review'
  if (item.achievementPending) return 'pending'
  if (item.suitUnlock) return 'suit'
  if (item.achievement) return 'achievement'
  if (Number(item.price) > 0) return 'coins'
  return 'unavailable'
}

export function categoryHint(category) {
  if (!category || !category.total) return ''
  if (category.legacyOnly) return '仅已拥有'
  if (category.missingCount === 0) return '已全部拥有'
  if (category.coinCount > 0) return `${category.coinCount} 件可购`
  if (category.reviewCount > 0) return `${category.reviewCount} 件审核中`
  if (category.reviewPendingCount > 0) return `${category.reviewPendingCount} 件待发放`
  if (category.pendingCount > 0) return `${category.pendingCount} 件待定`
  if (category.suitCount > 0) return `${category.suitCount} 件套装解锁`
  if (category.achievementCount > 0) return `${category.achievementCount} 件成就`
  return ''
}

export function categoryHintTone(category) {
  if (!category) return 'default'
  if (category.legacyOnly) return 'default'
  if (category.missingCount === 0) return 'owned'
  if (category.coinCount > 0) return 'gold'
  if (category.reviewCount > 0 || category.reviewPendingCount > 0 || category.pendingCount > 0) return 'warning'
  if (category.suitCount > 0 || category.achievementCount > 0) return 'brand'
  return 'default'
}

export function categorySummary(category) {
  if (!category || !category.total) return ''
  if (category.legacyOnly) {
    return `已得 ${category.ownedCount}/${category.total} · 旧款不再出售`
  }
  const base = `已得 ${category.ownedCount}/${category.total}`
  if (category.missingCount === 0) return `${base} · 已集齐`
  if (category.coinCount > 0) return `${base} · ${category.coinCount} 件可购`
  return base
}

// W06：收起态每类只显示最高优先级状态（审核中 > 待定 > 可购 > 成就）
export function categoryTopStatus(category) {
  if (!category || !category.total) return null
  if (category.legacyOnly) return { text: '仅已拥有', tone: 'default' }
  if (category.missingCount === 0) return { text: '已全部拥有', tone: 'owned' }
  if (category.reviewCount > 0) return { text: `审核中 ${category.reviewCount}`, tone: 'warning' }
  if (category.reviewPendingCount > 0) return { text: `待发放 ${category.reviewPendingCount}`, tone: 'warning' }
  if (category.pendingCount > 0) return { text: `待定 ${category.pendingCount}`, tone: 'warning' }
  if (category.coinCount > 0) return { text: `可购 ${category.coinCount}`, tone: 'gold' }
  if (category.achievementCount > 0) return { text: `成就 ${category.achievementCount}`, tone: 'neutral' }
  if (category.suitCount > 0) return { text: `套装 ${category.suitCount}`, tone: 'brand' }
  return { text: '暂未开放', tone: 'default' }
}

export function categoryCurrentText(category, mode = 'tryon') {
  if (!category) return ''
  if (category.tryingItem) return `试穿 · ${category.tryingItem.name}`
  if (category.wornItem) {
    if (mode === 'tryon' && category.wornItem.hiddenByTryOn) return `试穿中隐藏 · ${category.wornItem.name}`
    return `当前 · ${category.wornItem.name}`
  }
  if (category.legacyOnly) return '暂无旧款穿戴'
  return '未穿戴'
}

function buildLegacyItems({ isOwned, layers, tryOnMap, mode, hiddenIds, categoriesLookup }) {
  const items = []
  const seen = new Set()
  const tryOnEntries = mode === 'tryon' ? Object.values(tryOnMap || {}).filter((entry) => entry && entry.item) : []

  const push = (item) => {
    if (!item || !item.id || seen.has(item.id)) return
    seen.add(item.id)
    const worn = Boolean(layers && layers[item.slot] === item.id)
    const trying = tryOnEntries.some((entry) => entry.item.id === item.id)
    items.push({
      ...item,
      categoryKey: 'legacy',
      legacyOnly: true,
      accessState: 'legacy',
      owned: isOwned(item.id),
      worn,
      trying,
      hiddenByTryOn: hiddenIds.has(item.id)
    })
  }

  WARDROBE_SLOTS.forEach((slot) => {
    const shelfIds = new Set(shelfItemsOfSlot(slot).map((entry) => entry.id))
    itemsOfSlot(slot).forEach((item) => {
      if (!item || item.shelfHidden) return
      if (shelfIds.has(item.id)) return
      const worn = Boolean(layers && layers[slot] === item.id)
      if (isOwned(item.id) || worn) push(item)
    })
  })
  ;(LEGACY_LAYER_ITEMS || []).forEach((item) => {
    if (!item || !item.id) return
    const worn = Boolean(layers && layers[item.slot] === item.id)
    if (isOwned(item.id) || worn) push(item)
  })
  return items
}

function decorateItem(item, { categoryKey, accessState, isOwned, layers, tryOnMap, mode, hiddenIds }) {
  const worn = Boolean(layers && layers[item.slot] === item.id)
  const trying = mode === 'tryon' && Boolean(tryOnMap && tryOnMap[item.slot])
    && tryOnMap[item.slot].item && tryOnMap[item.slot].item.id === item.id
  return {
    ...item,
    categoryKey,
    legacyOnly: categoryKey === 'legacy',
    accessState,
    owned: Boolean(isOwned(item.id)),
    worn,
    trying,
    hiddenByTryOn: hiddenIds.has(item.id)
  }
}

function summarizeCategory({ key, name, groupKey, items, legacyOnly = false }) {
  const total = items.length
  const ownedCount = items.filter((item) => item.owned).length
  const missingCount = legacyOnly ? 0 : total - ownedCount
  const coinItems = items.filter((item) => item.accessState === 'coins')
  const coinPrices = coinItems.map((item) => Number(item.price) || 0).filter((price) => price > 0)
  const reviewCount = items.filter((item) => item.accessState === 'review').length
  const reviewPendingCount = items.filter((item) => item.accessState === 'review-pending').length
  const pendingCount = items.filter((item) => item.accessState === 'pending').length
  const suitCount = items.filter((item) => item.accessState === 'suit').length
  const achievementCount = items.filter((item) => item.accessState === 'achievement').length
  const unavailableCount = items.filter((item) => item.accessState === 'unavailable').length
  const wornItem = items.find((item) => item.worn) || null
  const tryingItem = items.find((item) => item.trying) || null
  const category = {
    key,
    slot: key,
    name,
    groupKey,
    legacyOnly,
    items,
    total,
    ownedCount,
    missingCount,
    coinCount: coinItems.length,
    coinMin: coinPrices.length ? Math.min(...coinPrices) : 0,
    coinMax: coinPrices.length ? Math.max(...coinPrices) : 0,
    reviewCount,
    reviewPendingCount,
    pendingCount,
    suitCount,
    achievementCount,
    unavailableCount,
    wornItem,
    tryingItem
  }
  category.hint = categoryHint(category)
  category.hintTone = categoryHintTone(category)
  category.summary = categorySummary(category)
  category.currentText = categoryCurrentText(category, 'tryon')
  category.currentTextShop = categoryCurrentText(category, 'shop')
  return category
}

/**
 * 构建两页共用的衣橱视图模型。所有数组均为只读派生结果，不修改入参。
 */
export function buildWardrobeViewModel(options = {}) {
  const owned = Array.isArray(options.owned) ? options.owned : []
  const achievements = Array.isArray(options.achievements) ? options.achievements : []
  const layers = options.layers && typeof options.layers === 'object' ? options.layers : {}
  const tryOnMap = options.tryOnMap && typeof options.tryOnMap === 'object' ? options.tryOnMap : {}
  const mode = options.mode === 'shop' ? 'shop' : 'tryon'

  const ownedCache = new Map()
  const isOwned = (id) => {
    if (!id) return false
    if (!ownedCache.has(id)) ownedCache.set(id, layerOwnedBy(id, owned, achievements))
    return ownedCache.get(id)
  }

  const tryOnEntries = mode === 'tryon'
    ? Object.values(tryOnMap)
      .filter((entry) => entry && entry.slot && entry.item && entry.item.id)
      .map((entry) => ({ slot: entry.slot, id: entry.item.id }))
    : []
  const composed = tryOnEntries.length ? composeTryOnLayers(layers, tryOnEntries) : { layers: { ...layers }, removed: [] }
  const hiddenIds = new Set(composed.removed.map((entry) => entry.itemId))

  const legendCategories = []
  WARDROBE_GROUPS.forEach((group) => {
    if (group.key === 'legacy') return
    group.slots.forEach((slot) => {
      const rawItems = shelfItemsOfSlot(slot).filter((item) => item && !item.shelfHidden)
      if (!rawItems.length) return
      const items = rawItems.map((item) => decorateItem(item, {
        categoryKey: slot,
        accessState: itemAccessState(item),
        isOwned,
        layers,
        tryOnMap,
        mode,
        hiddenIds
      }))
      legendCategories.push(summarizeCategory({
        key: slot,
        name: SLOT_NAMES[slot] || slot,
        groupKey: group.key,
        items
      }))
    })
  })

  const legacyItems = buildLegacyItems({ isOwned, layers, tryOnMap, mode, hiddenIds })
  let legacyCategory = null
  if (legacyItems.length) {
    legacyCategory = summarizeCategory({
      key: 'legacy',
      name: '我的旧款',
      groupKey: 'legacy',
      items: legacyItems,
      legacyOnly: true
    })
  }

  const categories = legacyCategory ? [...legendCategories, legacyCategory] : [...legendCategories]
  const groups = []
  WARDROBE_GROUPS.forEach((group) => {
    const list = categories.filter((category) => category.groupKey === group.key)
    if (list.length) groups.push({ key: group.key, name: group.name, categories: list })
  })

  const totals = {
    total: 0,
    owned: 0,
    missing: 0,
    coinCount: 0,
    coinMin: 0,
    coinMax: 0,
    reviewCount: 0,
    reviewPendingCount: 0,
    pendingCount: 0,
    suitCount: 0,
    achievementCount: 0,
    achievementReviewCount: 0,
    legacyCount: legacyCategory ? legacyCategory.total : 0
  }
  const minPrices = []
  const maxPrices = []
  legendCategories.forEach((category) => {
    totals.total += category.total
    totals.owned += category.ownedCount
    totals.missing += category.missingCount
    totals.coinCount += category.coinCount
    totals.reviewCount += category.reviewCount
    totals.reviewPendingCount += category.reviewPendingCount
    totals.pendingCount += category.pendingCount
    totals.suitCount += category.suitCount
    totals.achievementCount += category.achievementCount
    if (category.coinCount > 0) {
      minPrices.push(category.coinMin)
      maxPrices.push(category.coinMax)
    }
  })
  totals.achievementReviewCount = totals.achievementCount + totals.reviewCount
  totals.coinMin = minPrices.length ? Math.min(...minPrices) : 0
  totals.coinMax = maxPrices.length ? Math.max(...maxPrices) : 0

  const byId = new Map()
  categories.forEach((category) => category.items.forEach((item) => byId.set(item.id, item)))

  return {
    mode,
    groups,
    categories,
    legacyCategory,
    totals,
    byId,
    hiddenIds,
    isOwned
  }
}

/**
 * 试穿汇总：只有“未拥有的金币件”计入可购金额与可购件数；
 * 成就/审核/待定/套装件只算预览，不计入金额，也不得提交批量购买事务。
 */
export function summarizeTryOn(entries, viewModel) {
  const list = Array.isArray(entries) ? entries : []
  const index = viewModel && viewModel.byId ? viewModel.byId : new Map()
  const buyableEntries = []
  const lockedEntries = []
  list.forEach((entry) => {
    if (!entry) return
    const slot = entry.slot || (entry.item && entry.item.slot)
    const rawItem = entry.item || null
    const id = (rawItem && rawItem.id) || entry.id
    if (!slot || !id) return
    const item = index.get(id) || rawItem
    if (!item) return
    const accessState = item.accessState || itemAccessState(item)
    const owned = typeof item.owned === 'boolean'
      ? item.owned
      : Boolean(viewModel && viewModel.isOwned ? viewModel.isOwned(id) : false)
    const normalized = { slot, id, item, accessState, owned, price: Number(item.price) || 0 }
    if (accessState === 'coins' && !owned) buyableEntries.push(normalized)
    else lockedEntries.push(normalized)
  })
  const total = buyableEntries.reduce((sum, entry) => sum + entry.price, 0)
  return {
    count: list.length,
    buyableCount: buyableEntries.length,
    lockedCount: lockedEntries.length,
    total,
    buyableEntries,
    lockedEntries
  }
}

/**
 * 正式穿戴/购买前探测会被互斥规则自动摘下的件；与事务层使用同一份 applyFaceConflicts。
 */
export function previewConflicts(layers, slot, id) {
  if (!slot || !id) return []
  const probe = { layers: { ...(layers || {}) } }
  return applyFaceConflicts(probe, slot, id).filter((entry) => entry && entry.itemId && entry.itemId !== id)
}

export function conflictNames(removed) {
  return (Array.isArray(removed) ? removed : []).map((entry) => entry.name || (itemById(entry.itemId) && itemById(entry.itemId).name) || entry.itemId)
}

export function readWardrobePref(storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null)
  const fallback = { initialized: false, openCategory: null, lastCategory: '', filter: 'all' }
  if (!store) return fallback
  try {
    const raw = store.getItem(WARDROBE_PREF_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return fallback
    return {
      initialized: true,
      openCategory: typeof parsed.openCategory === 'string' && parsed.openCategory ? parsed.openCategory : null,
      lastCategory: typeof parsed.lastCategory === 'string' ? parsed.lastCategory : '',
      filter: parsed.filter === 'owned' || parsed.filter === 'missing' ? parsed.filter : 'all'
    }
  } catch (error) {
    return fallback
  }
}

export function writeWardrobePref(pref, storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null)
  if (!store) return false
  try {
    store.setItem(WARDROBE_PREF_KEY, JSON.stringify({
      openCategory: pref && pref.openCategory ? pref.openCategory : null,
      lastCategory: (pref && pref.lastCategory) || '',
      filter: pref && pref.filter ? pref.filter : 'all'
    }))
    return true
  } catch (error) {
    return false
  }
}
