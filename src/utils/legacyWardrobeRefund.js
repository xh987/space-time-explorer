/**
 * 旧服装配饰下架退款（2.1.5）：
 * - 旧件清单来自 partnerItems 中不在 3D 分层目录、也不可上架的发色之外的旧 2D 件，
 *   以及仅用于老档兼容的 face-glasses / face-mask；
 * - 来源分三类：金币（可购买、有标价）、集卡免费赠品、成就绑定件；
 * - 只对「金币来源且出现在 owned」的旧件按原标价退一次；免费/成就来源退 0，
 *   不根据标价反推或伪造购买记录；
 * - 退款账本 legacyItemRefunds: { [itemId]: 已退金额 } 持久化到 companionOutfits，
 *   归并进云合并；同一 item id 只处理一次。
 */
import { SLOT_NAMES, WARDROBE_SLOTS, itemsOfSlot, LEGACY_LAYER_ITEMS } from './partnerItems'
import { markShelfItem } from './partnerShelf'

// 集卡成套赠品（旧版直接写入 owned 的 4 件）：可能免费获得，不按金币购买退
export const LEGACY_GIFT_ITEM_IDS = Object.freeze([
  'hair-buns',
  'hat-graduate',
  'ear-chain',
  'back-pack'
])

let catalogCache = null

function buildCatalog() {
  const list = []
  const seen = new Set()
  const add = (item, compat = false) => {
    if (!item || !item.id || seen.has(item.id)) return
    seen.add(item.id)
    const price = Number(item.price) || 0
    let source = 'coin'
    if (item.achievement) source = 'achievement'
    else if (LEGACY_GIFT_ITEM_IDS.includes(item.id) || price <= 0) source = 'free'
    list.push({
      id: item.id,
      name: item.name || item.id,
      slot: item.slot,
      slotName: SLOT_NAMES[item.slot] || item.slot,
      price,
      source,
      achievement: item.achievement || '',
      compat,
      refundable: source === 'coin' && price > 0
    })
  }
  WARDROBE_SLOTS.forEach((slot) => {
    itemsOfSlot(slot).forEach((item) => {
      if (markShelfItem(item).deprecated) add(item)
    })
  })
  ;(LEGACY_LAYER_ITEMS || []).forEach((item) => add(item, true))
  return {
    list,
    map: new Map(list.map((item) => [item.id, item])),
    ids: new Set(list.map((item) => item.id))
  }
}

function getCatalog() {
  if (!catalogCache) catalogCache = buildCatalog()
  return catalogCache
}

export function listLegacyWardrobeItems() {
  return getCatalog().list.map((item) => ({ ...item }))
}

export function getLegacyWardrobeItem(id) {
  if (typeof id !== 'string') return null
  return getCatalog().map.get(id) || null
}

export function isLegacyWardrobeItem(id) {
  return typeof id === 'string' && getCatalog().ids.has(id)
}

/**
 * 读档/结算链路统一过滤旧件：owned 中不保留任何旧件，layers 中旧件槽清空；
 * 只改 owned/layers，不动 legacyItemRefunds 账本与其它字段。
 */
export function stripLegacyWardrobeItems(outfits) {
  const src = outfits && typeof outfits === 'object' && !Array.isArray(outfits) ? outfits : {}
  const owned = Array.isArray(src.owned)
    ? src.owned.filter((id) => typeof id === 'string' && !isLegacyWardrobeItem(id))
    : []
  const rawLayers = src.layers && typeof src.layers === 'object' && !Array.isArray(src.layers) ? src.layers : {}
  const layers = { ...rawLayers }
  Object.keys(layers).forEach((slot) => {
    if (isLegacyWardrobeItem(layers[slot])) layers[slot] = ''
  })
  return { ...src, owned, layers }
}

// 仅金币来源的旧件有退款额；免费/成就来源与未知 id 一律为 0
export function legacyWardrobeRefundAmount(id) {
  const item = getLegacyWardrobeItem(id)
  return item && item.refundable ? item.price : 0
}

/**
 * 账本归一化：只保留已知旧件 id；金币件记固定原标价（只认已退>0），
 * 免费/成就件保留 0 记录（表示已处理、不再重复退）。
 */
export function normalizeLegacyWardrobeRefundLedger(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const out = {}
  Object.keys(src).sort().forEach((id) => {
    const item = getLegacyWardrobeItem(id)
    if (!item) return
    const value = Number(src[id])
    if (!Number.isFinite(value)) return
    if (item.refundable) {
      if (value > 0) out[id] = item.price
    } else if (value >= 0) {
      out[id] = 0
    }
  })
  return out
}

export function legacyWardrobeRefundSum(ledger) {
  const normalized = normalizeLegacyWardrobeRefundLedger(ledger)
  return Object.keys(normalized).reduce((sum, id) => sum + (normalized[id] || 0), 0)
}

/**
 * 纯函数：从 user 原始存档计算旧件退款并返回要写回的 outfits 补丁。
 * - 不改入参；
 * - 已记录账本的 id 不重复退款，但仍会从 owned / layers 清掉；
 * - 金币来源且 owned 的旧件按原标价退；免费/成就来源记 0。
 */
export function applyLegacyWardrobeRefund(user) {
  const src = user && typeof user === 'object' ? user : {}
  const outfits = src.companionOutfits && typeof src.companionOutfits === 'object' ? src.companionOutfits : {}
  const rawOwned = Array.isArray(outfits.owned) ? outfits.owned.filter((id) => typeof id === 'string') : []
  const rawLayers = outfits.layers && typeof outfits.layers === 'object' && !Array.isArray(outfits.layers)
    ? outfits.layers
    : {}
  const existing = normalizeLegacyWardrobeRefundLedger(outfits.legacyItemRefunds)
  const ledger = { ...existing }
  const items = []
  const removedOwned = []
  const seenOwned = new Set()
  let refunded = 0

  rawOwned.forEach((id) => {
    if (!isLegacyWardrobeItem(id)) return
    if (seenOwned.has(id)) {
      removedOwned.push(id)
      return
    }
    seenOwned.add(id)
    removedOwned.push(id)
    if (Object.prototype.hasOwnProperty.call(ledger, id)) return
    const meta = getLegacyWardrobeItem(id)
    const amount = legacyWardrobeRefundAmount(id)
    ledger[id] = amount
    if (amount > 0) refunded += amount
    items.push({
      id,
      name: meta.name,
      slot: meta.slot,
      slotName: meta.slotName,
      price: meta.price,
      source: meta.source,
      amount
    })
  })

  const cleanedOwned = rawOwned.filter((id) => !isLegacyWardrobeItem(id))
  const cleanedLayers = {}
  const clearedSlots = []
  Object.keys(rawLayers).forEach((slot) => {
    const id = rawLayers[slot]
    if (typeof id === 'string' && isLegacyWardrobeItem(id)) {
      const meta = getLegacyWardrobeItem(id)
      clearedSlots.push({ slot, id, name: meta.name, amount: 0 })
      cleanedLayers[slot] = ''
    } else {
      cleanedLayers[slot] = id
    }
  })

  // 只有「新处理的旧件」或「清掉了旧穿戴层」才算一次迁移并提示汇总；
  // 已在账本里的旧件再次残留（如旧版集卡赠品补发）静默清掉，不再重复弹 0 金币提示
  const migrated = items.length > 0 || clearedSlots.length > 0
  const changed = removedOwned.length > 0 || clearedSlots.length > 0
  return {
    changed,
    migrated,
    refunded,
    items,
    removedOwned,
    clearedSlots,
    ledger,
    outfitsPatch: {
      owned: cleanedOwned,
      layers: cleanedLayers,
      legacyItemRefunds: ledger
    }
  }
}
