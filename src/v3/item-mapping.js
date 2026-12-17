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
  'back-expedition',
  // 仅两副眼镜通过当前静态贴合验收；背包与两顶帽子保留为候选，
  // 不进入正式精确渲染，避免把悬缝/穿插件当成已完成商品。
  'glass-round',
  'glass-square'
])

// 设计预览可以构建 ITEM_MAP 中的候选模型；只有进入此集合的旧 ID 才允许
// 从正式旧商品数据直接精确驱动。每批截图/参数验收后再扩充。
export const APPROVED_LEGACY_IDS = new Set([
  'glass-round', 'glass-square'
])

export const DESIGN_CANDIDATE_IDS = new Set([
  'back-pack', 'hat-cap', 'hat-graduate',
  'glass-sun', 'top-tee', 'top-tunic', 'bot-pants', 'bot-skirt', 'bot-cargo',
  'shoe-sneaker', 'shoe-boot', 'shoe-tall', 'glove-knit', 'glove-bracelet',
  'ear-stud', 'ear-hoop', 'ear-wing', 'ear-chain', 'ear-peak', 'ear-day300',
  'beard-stache', 'beard-goatee', 'beard-full', 'beard-long',
  'mask-eye', 'mask-butterfly', 'mask-full', 'mask-companion',
  'hat-beret', 'hat-crown', 'hat-phones', 'hat-hood', 'hat-beret2',
  'headband-bunny', 'headset-cat', 'helm-knight'
])

// 正式衣橱的这些槽位尚无对应 3D 商品；五学科原型 bg 是单独实现的舞台装饰，
// 不会因此把正式背景 ID 误标为精确模型。
export const NON_3D_SLOTS = new Set([
  'hair', 'hairColor', 'ear', 'face', 'mouth', 'beard', 'mask',
  'bottom', 'shoes', 'gloves', 'bg'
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
    const hasModel = MODEL_ITEMS.has(item.id) && (!DESIGN_CANDIDATE_IDS.has(item.id) || APPROVED_LEGACY_IDS.has(item.id))
    // 学科 35 件与 P1 九件都在 v3/catalog 的模型注册表中（含 5 个学科远景背景）；
    // 其余头饰/眼镜/上衣/背饰正式件暂无独立模型，走同学科主题替代。
    let renderStatus = RENDER_SUPPORT.NOT_3D
    if (hasModel) renderStatus = RENDER_SUPPORT.EXACT
    else if (['headwear', 'glasses', 'top', 'back'].includes(item.slot)) renderStatus = RENDER_SUPPORT.THEME_FALLBACK

    let achievementStatus = item.achievement
      ? 'linked'
      : item.suitUnlock
        ? 'suit-unlock'
        : item.price === 0 ? 'missing-definition' : 'coins'
    if (item.achievement && achievementIds && !achievementIds.has(item.achievement)) achievementStatus = 'unknown-achievement'

    const accessStatus = item.achievement
      ? 'achievement'
      : item.suitUnlock
        ? 'suit-unlock'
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
    formalCatalog: count((row) => row.accessStatus === 'formal-catalog')
  }
}
