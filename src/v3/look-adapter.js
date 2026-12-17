/**
 * 正式 15 槽 + 0-100 心情 → 3D look + mood enum 的只读映射层。
 *
 * 心情校准依据 utils/companionPersona.js：答题最多回补到 60，喂食一次 +25。
 * 商品原则：已建模的正式 ID 原样保留；未建模的头饰/眼镜/上衣/背饰才使用
 * 当前学科主题件，并在 resolutions 中明确标记 theme-fallback。
 * tool/badge 尚未进入正式衣橱，仅作为主题预览件，不代表玩家已拥有。
 */

import { lookForTheme, resolveLook, ITEM_MAP } from './catalog.js'

const THEME_ALIASES = {
  his: 'history', history: 'history',
  geo: 'geography', geography: 'geography',
  mor: 'morality', morality: 'morality', dao: 'morality',
  bio: 'biology', biology: 'biology',
  che: 'chemistry', chemistry: 'chemistry'
}

const THEME_SLOTS = ['headwear', 'glasses', 'top', 'back']

export function normalizeThemeId(theme) {
  return THEME_ALIASES[theme] || 'history'
}

export function moodNumberToEnum(value) {
  const raw = Number(value)
  const v = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 60
  if (v < 20) return 'calm'
  if (v < 40) return 'think'
  if (v < 80) return 'happy'
  return 'surprise'
}

export function adaptLayers(layers = {}, moodValue = 60, theme = 'history') {
  const themeId = normalizeThemeId(theme)
  const preset = lookForTheme(themeId)
  const source = layers || {}
  const worn = [...THEME_SLOTS, 'mask'].some((slot) => Boolean(source[slot]))
  const look = { mood: moodNumberToEnum(moodValue) }
  const resolutions = []

  if (!worn) {
    for (const slot of THEME_SLOTS) {
      look[slot] = preset[slot]
      resolutions.push({ slot, formalId: null, modelId: preset[slot], status: 'empty-theme-preset' })
    }
  } else {
    for (const slot of THEME_SLOTS) {
      const formalId = source[slot]
      if (!formalId) continue
      if (slot === 'glasses' && source.mask) {
        resolutions.push({ slot, formalId, modelId: null, status: 'suppressed-by-mask' })
        continue
      }
      if (ITEM_MAP.has(formalId)) {
        look[slot] = formalId
        resolutions.push({ slot, formalId, modelId: formalId, status: 'exact' })
      } else {
        look[slot] = preset[slot]
        resolutions.push({ slot, formalId, modelId: preset[slot], status: 'theme-fallback' })
      }
    }
  }

  // 正式端尚无 tool/badge 槽：明确标记为预览，不写入拥有权或购买状态。
  for (const slot of ['tool', 'badge']) {
    look[slot] = preset[slot]
    resolutions.push({ slot, formalId: source[slot] || null, modelId: preset[slot], status: 'preview-only' })
  }

  delete look.mask
  delete look.bg
  return { look: resolveLook(look), theme: themeId, resolutions }
}

export function layersToLook(layers = {}, moodValue = 60, theme = 'history') {
  return adaptLayers(layers, moodValue, theme).look
}
