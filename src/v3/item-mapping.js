/**
 * 正式衣橱商品 ↔ 3D 表现的只读映射与差异报告。
 * 不保存拥有权、不判断购买资格、不写金币或成就。
 */
import { WARDROBE_SLOTS, SLOT_ITEMS, LEGACY_LAYER_ITEMS, itemById } from '../utils/partnerItems.js'
import { ALL_ITEMS as THEME_ITEMS, ITEM_MAP as MODEL_ITEMS } from './catalog.js'

export const RENDER_SUPPORT = Object.freeze({
  EXACT: 'exact',
  THEME_FALLBACK: 'theme-fallback',
  NOT_3D: 'not-3d',
  PREVIEW_ONLY: 'preview-only',
  DEFINITION_NEEDED: 'definition-needed'
})

// 已按正式商品 ID 独立建模的 P1 外观。
export const EXACT_MODEL_IDS = Object.freeze([
  'crown-cards',
  'crown-atlas',
  'headwear-fivecrown',
  'glass-star',
  'top-robe',
  'top-jacket',
  'back-cape',
  'back-halo',
  'back-expedition'
])

// 这些槽位在 GLB 上尚无独立挂点；3D 主形象不叠加旧 PNG 层。
export const NON_3D_SLOTS = new Set([
  'hair', 'hairColor', 'ear', 'face', 'mouth', 'beard', 'mask',
  'bottom', 'shoes', 'gloves', 'bg'
])

// 五学科徽章当前只有主题解锁文案，没有正式成就 ID，不能伪装为已接入的成就商品。
const THEME_BADGE_ACHIEVEMENT = {
  'history-badge': null,
  'geography-badge': null,
  'morality-badge': null,
  'biology-badge': null,
  'chemistry-badge': null
}

export function formalCatalogRows() {
  const ids = []
  for (const slot of WARDROBE_SLOTS) {
    for (const row of SLOT_ITEMS[slot] || []) ids.push(row[0])
  }
  for (const item of LEGACY_LAYER_ITEMS || []) ids.push(item.id)
  return [...new Set(ids)].map((id) => itemById(id)).filter(Boolean)
}

export function themeCatalogRows() {
  return THEME_ITEMS.map((item) => ({ ...item }))
}

export function createItemMapping({ achievementIds = null } = {}) {
  const formal = formalCatalogRows().map((item) => {
    const exact = EXACT_MODEL_IDS.includes(item.id)
    const hasModel = MODEL_ITEMS.has(item.id)
    let renderStatus = RENDER_SUPPORT.NOT_3D
    if (exact && hasModel) renderStatus = RENDER_SUPPORT.EXACT
    else if (['headwear', 'glasses', 'top', 'back'].includes(item.slot)) renderStatus = RENDER_SUPPORT.THEME_FALLBACK
    if (item.slot === 'bg') renderStatus = RENDER_SUPPORT.NOT_3D

    let achievementStatus = item.achievement ? 'linked' : item.price === 0 ? 'missing-definition' : 'coins'
    if (item.achievement && achievementIds && !achievementIds.has(item.achievement)) achievementStatus = 'unknown-achievement'

    return {
      formalId: item.id,
      modelId: hasModel ? item.id : null,
      slot: item.slot,
      name: item.name,
      price: item.price,
      achievement: item.achievement || null,
      condition: item.condition || '',
      achievementStatus,
      renderStatus,
      source: 'formal'
    }
  })

  const formalIds = new Set(formal.map((item) => item.formalId))
  const theme = THEME_ITEMS.filter((item) => !formalIds.has(item.id)).map((item) => {
    const isBadge = item.slot === 'badge'
    return {
      formalId: null,
      prototypeId: item.id,
      modelId: item.id,
      slot: item.slot,
      name: item.name,
      price: item.price,
      achievement: null,
      condition: item.unlock || '',
      achievementStatus: isBadge ? THEME_BADGE_ACHIEVEMENT[item.id] === null ? 'definition-needed' : 'linked' : item.price === 0 ? 'definition-needed' : 'coins',
      renderStatus: item.slot === 'bg' ? RENDER_SUPPORT.NOT_3D : item.slot === 'tool' || isBadge ? RENDER_SUPPORT.PREVIEW_ONLY : RENDER_SUPPORT.EXACT,
      source: 'theme-prototype'
    }
  })

  return [...formal, ...theme]
}

export function mappingSummary(rows) {
  const count = (predicate) => rows.filter(predicate).length
  return {
    total: rows.length,
    formal: count((row) => row.source === 'formal'),
    themePrototypeOnly: count((row) => row.source === 'theme-prototype'),
    exact: count((row) => row.renderStatus === RENDER_SUPPORT.EXACT),
    themeFallback: count((row) => row.renderStatus === RENDER_SUPPORT.THEME_FALLBACK),
    not3d: count((row) => row.renderStatus === RENDER_SUPPORT.NOT_3D),
    previewOnly: count((row) => row.renderStatus === RENDER_SUPPORT.PREVIEW_ONLY),
    achievementLinked: count((row) => row.achievementStatus === 'linked'),
    definitionNeeded: count((row) => row.achievementStatus === 'definition-needed' || row.achievementStatus === 'missing-definition'),
    unknownAchievement: count((row) => row.achievementStatus === 'unknown-achievement')
  }
}
