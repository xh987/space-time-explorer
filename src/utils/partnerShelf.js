/**
 * 伙伴货架展示层：只决定“货架上陈列什么”，不参与拥有权、穿戴与渲染。
 *
 * 调试期只展示已在 3D 分层目录（v3/catalog.js）落地的件；
 * 旧配饰不删除、不改 owned / wearing 数据，只在货架副本上标记 deprecated。
 * 一键恢复：把 SHELF_ONLY_NEW_LAYERS 改为 false，旧配饰立即回到货架。
 *
 * 注意：伙伴页、答题页、结算页的穿戴渲染走 partnerCatalog.js 的 layerStack
 * 与 v3 的 look 映射，不读取本文件，因此不会被这里的过滤影响。
 */
import { ITEM_MAP } from '../v3/catalog.js'
import { itemsOfSlot, LEGACY_LAYER_ITEMS } from './partnerItems.js'

export const SHELF_ONLY_NEW_LAYERS = true

// 新分层件 = 已在 3D 分层目录注册、可进入新外观链路的商品 ID
export function isNewLayerItem(id) {
  return Boolean(id) && ITEM_MAP.has(id)
}

// beta.9：2D 已有 8 个发色（hc-*）不依赖 3D 目录条目，单独放行上架；其余仍按 3D 目录过滤。
export function isShelfableHairColor(item) {
  return Boolean(item) && item.slot === 'hairColor' && typeof item.id === 'string' && item.id.startsWith('hc-')
}

// 货架副本统一带上 deprecated 标记；原目录对象不被改写
export function markShelfItem(item) {
  const deprecated = !isNewLayerItem(item.id) && !isShelfableHairColor(item)
  return { ...item, deprecated }
}

export function shelfItemsOfSlot(slot, { onlyNewLayers = SHELF_ONLY_NEW_LAYERS } = {}) {
  const rows = itemsOfSlot(slot).map(markShelfItem)
  // 仅 shelfHidden 件（mor-007 / cw4-clip-flag）不上架；其余内容审核件按成就锁定展示，
  // 未批准前不可购买、不发放、不视为已拥有。
  const visible = rows.filter((item) => !item.shelfHidden)
  return onlyNewLayers ? visible.filter((item) => !item.deprecated) : visible
}

// 老档案迁移来的 face-glasses / face-mask：原本只对拥有者回显，调试期同样不上架
export function shelfLegacyItemsOfSlot(slot, owned = [], { onlyNewLayers = SHELF_ONLY_NEW_LAYERS } = {}) {
  const rows = (LEGACY_LAYER_ITEMS || [])
    .filter((item) => item.slot === slot && Array.isArray(owned) && owned.includes(item.id))
    .map((item) => ({ ...item, deprecated: true }))
  return onlyNewLayers ? [] : rows
}
