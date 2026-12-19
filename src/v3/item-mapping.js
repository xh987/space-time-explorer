/**
 * 正式衣橱商品 ↔ 3D 表现的只读映射与差异报告。
 * 不保存拥有权、不判断购买资格、不写金币或成就。
 */
import { WARDROBE_SLOTS, SLOT_ITEMS, LEGACY_LAYER_ITEMS, itemById } from '../utils/partnerItems.js'
import { ALL_ITEMS as THEME_ITEMS, ITEM_MAP as MODEL_ITEMS } from './catalog.js'
import { ACCESSORY_ITEMS } from './accessory-catalog.js'
import { HEADWEAR_BATCH1_ITEMS } from './headwear-batch1.js'
import { BOTTOMS_SHOES_ITEMS } from './bottoms-shoes-catalog.js'
import { COLLECTIBLE_WEARABLES_B2_ITEMS } from './collectible-wearables-b2.js'
import { COLLECTIBLE_WEARABLES_B3_ITEMS } from './collectible-wearables-b3.js'
import { COLLECTIBLE_WEARABLES_B4_B8_ITEMS } from './collectible-wearables-b4-b8.js'
import { APPAREL_HEAD_B1_ITEMS } from './apparel-head-b1.js'
import { APPAREL_BODY_B1_ITEMS } from './apparel-body-b1.js'

export const RENDER_SUPPORT = Object.freeze({
  EXACT: 'exact',
  THEME_FALLBACK: 'theme-fallback',
  NOT_3D: 'not-3d',
  PREVIEW_ONLY: 'preview-only',
  DEFINITION_NEEDED: 'definition-needed'
})

export const P1_MODEL_IDS = Object.freeze([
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

// beta.8 Phase 1：20 件 GLB 配饰（含 mask / iris）
export const GLTF_MODEL_IDS = Object.freeze(ACCESSORY_ITEMS.map((item) => item.id))

// beta.8 Phase 2：头饰第一批 8 件 GLB 模型
export const HEADWEAR_MODEL_IDS = Object.freeze(HEADWEAR_BATCH1_ITEMS.map((item) => item.id))

// beta.9 裤装与鞋首批：8 件 GLB（5 件复用老商品 ID + 3 件新设计）
export const BOTTOMS_SHOES_MODEL_IDS = Object.freeze(BOTTOMS_SHOES_ITEMS.map((item) => item.id))

// beta.10 藏品改服装饰品 B2：12 件 GLB（新增独立 hairClip 层）
export const WEARABLES_B2_MODEL_IDS = Object.freeze(COLLECTIBLE_WEARABLES_B2_ITEMS.map((item) => item.id))

// 藏品改服装饰品 B3：12 件 GLB（1 头饰 / 6 发夹 / 1 耳饰 / 1 面饰 / 1 背饰 / 2 手持）
export const WEARABLES_B3_MODEL_IDS = Object.freeze(COLLECTIBLE_WEARABLES_B3_ITEMS.map((item) => item.id))

// 藏品改服装饰品 B4–B8：58 件 GLB（含 31 发夹 / 5 头饰 / 3 耳饰 / 11 背饰 / 8 手持）
export const WEARABLES_B4_B8_MODEL_IDS = Object.freeze(COLLECTIBLE_WEARABLES_B4_B8_ITEMS.map((item) => item.id))

// 头面部服饰 B1：18 件 GLB（头饰 6 / 眼镜 4 / 发夹 6 / 耳饰 2）
export const APPAREL_HEAD_B1_MODEL_IDS = Object.freeze(APPAREL_HEAD_B1_ITEMS.map((item) => item.id))

// 身体足部服饰 B1：18 件（上衣 6 走 coat UV；裤 4 / 鞋 4 / 背饰 2 / 手持 2 为 GLB）
export const APPAREL_BODY_B1_MODEL_IDS = Object.freeze(APPAREL_BODY_B1_ITEMS.map((item) => item.id))

// 已按正式商品 ID 精确呈现的外观：P1 九件 + beta.8 二十件配饰 + Phase 2 八件头饰 + 裤装鞋八件 + B2 十二件
// + 头面部 B1 十八件 + 身体足部 B1 十八件（含 6 件 coat UV 上衣）+ 藏品改配饰 B4–B8 五十八件。
export const EXACT_MODEL_IDS = Object.freeze([
  ...P1_MODEL_IDS, ...GLTF_MODEL_IDS, ...HEADWEAR_MODEL_IDS, ...BOTTOMS_SHOES_MODEL_IDS, ...WEARABLES_B2_MODEL_IDS,
  ...WEARABLES_B3_MODEL_IDS, ...WEARABLES_B4_B8_MODEL_IDS, ...APPAREL_HEAD_B1_MODEL_IDS, ...APPAREL_BODY_B1_MODEL_IDS
])

// 正式衣橱的这些槽位尚无对应 3D 商品；五学科原型 bg 是单独实现的舞台装饰，
// 不会因此把正式背景 ID 误标为精确模型。mask / iris 已有 beta.8 模型，
// bottom / shoes 已有裤装鞋 3D 模型，ear 已有 beta.10 B2 耳饰模型，不再列入。
export const NON_3D_SLOTS = new Set([
  'hair', 'hairColor', 'face', 'mouth', 'beard', 'gloves', 'bg'
])

// 五学科 35 件已全部升格为正式商品 ID：
// - 25 件衣帽/背饰/手持走金币（accessStatus=formal-catalog）
// - 5 枚徽章绑定现有「学科制霸」成就（accessStatus=achievement）
// - 5 个场景背景绑定「集满本科 6 件」套装解锁（accessStatus=suit-unlock）
// 成就绑定本身以 partnerItems.js 的 ACHIEVEMENT_UNLOCK 为唯一来源。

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
    const hasModel = MODEL_ITEMS.has(item.id)
    // 学科 35 件、P1 九件、beta.8 配饰 20 件、头饰 8 件与裤装鞋 8 件都在 v3/catalog 的模型注册表中
    // （含 5 个学科远景背景）；其余头饰/眼镜/上衣/背饰正式件暂无独立模型，走同学科主题替代。
    let renderStatus = RENDER_SUPPORT.NOT_3D
    if (hasModel) renderStatus = RENDER_SUPPORT.EXACT
    else if (['headwear', 'glasses', 'top', 'back'].includes(item.slot)) renderStatus = RENDER_SUPPORT.THEME_FALLBACK

    let achievementStatus = item.achievement
      ? 'linked'
      : item.suitUnlock
        ? 'suit-unlock'
        : item.price === 0 || item.achievementPending ? 'missing-definition' : 'coins'
    if (item.achievement && achievementIds && !achievementIds.has(item.achievement)) achievementStatus = 'unknown-achievement'

    const accessStatus = item.achievement
      ? 'achievement'
      : item.suitUnlock
        ? 'suit-unlock'
        : item.achievementPending
          ? 'achievement-pending'
          : 'formal-catalog'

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
      accessStatus,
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
      achievementStatus: isBadge || item.price === 0 ? 'definition-needed' : 'coins',
      renderStatus: !MODEL_ITEMS.has(item.id) ? RENDER_SUPPORT.NOT_3D : RENDER_SUPPORT.EXACT,
      accessStatus: item.slot === 'tool' || isBadge ? RENDER_SUPPORT.PREVIEW_ONLY : 'prototype-only',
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
    previewOnly: count((row) => row.accessStatus === RENDER_SUPPORT.PREVIEW_ONLY || row.renderStatus === RENDER_SUPPORT.PREVIEW_ONLY),
    prototypeOnly: count((row) => row.accessStatus === 'prototype-only'),
    achievementLinked: count((row) => row.achievementStatus === 'linked'),
    definitionNeeded: count((row) => row.achievementStatus === 'definition-needed' || row.achievementStatus === 'missing-definition'),
    unknownAchievement: count((row) => row.achievementStatus === 'unknown-achievement'),
    // 正式化后的获取方式分布
    accessAchievement: count((row) => row.accessStatus === 'achievement'),
    suitUnlock: count((row) => row.accessStatus === 'suit-unlock'),
    achievementPending: count((row) => row.accessStatus === 'achievement-pending'),
    formalCatalog: count((row) => row.accessStatus === 'formal-catalog')
  }
}
