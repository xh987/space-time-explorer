/**
 * 正式 17 槽（含五学科新增 tool/badge）+ 0-100 心情 → 3D look + mood enum 的只读映射层。
 *
 * 心情校准依据 utils/companionPersona.js：答题最多回补到 60，喂食一次 +25。
 * 商品原则：已建模的正式 ID 原样保留；未建模的头饰/眼镜/上衣/背饰才使用
 * 当前学科主题件，并在 resolutions 中明确标记 theme-fallback。
 * 五学科 35 件（含 tool/badge/bg）已升格为正式商品 ID；未显式穿戴时，
 * 主舞台仍用当前学科套装做空装扮橱窗预览，状态标记为 empty-theme-preset，
 * 该预览不代表玩家已拥有，拥有/购买/穿戴以 utils/partnerItems.js 与 store 为准。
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

/**
 * 手动表情归一。v1 模型没有面部骨骼/morph，只能复用四档 3D 嘴型
 * （calm / think / happy / surprise），未知值与空值一律回落到“跟随心情”。
 * 旧 2D 立绘的 thinking / surprised / sad 在这里做别名；sad 没有对应嘴型，
 * 落到嘴角下垂的 think，避免误显示成微笑。
 */
const EXPRESSION_ALIASES = {
  calm: 'calm', neutral: 'calm', peace: 'calm',
  think: 'think', thinking: 'think', sad: 'think', low: 'think', down: 'think',
  happy: 'happy', joy: 'happy', smile: 'happy',
  surprise: 'surprise', surprised: 'surprise', wow: 'surprise'
}

export function normalizeExpression(value) {
  const key = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return EXPRESSION_ALIASES[key] || ''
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

  // tool/badge 已是正式槽位：显式传入有效正式 ID 时精确穿戴；
  // 未传时主舞台用当前学科套装件做空装扮橱窗预览（不代表拥有）。
  for (const slot of ['tool', 'badge']) {
    const requestedId = source[slot]
    const requested = requestedId ? ITEM_MAP.get(requestedId) : null
    if (requested && requested.slot === slot) {
      look[slot] = requestedId
      resolutions.push({ slot, formalId: requestedId, modelId: requestedId, status: 'exact' })
    } else {
      look[slot] = preset[slot]
      resolutions.push({
        slot,
        formalId: requestedId || null,
        modelId: preset[slot],
        status: requestedId ? 'theme-fallback' : 'empty-theme-preset'
      })
    }
  }

  // 场景背景不随学科套装自动套用；只有显式选择有效正式背景时才进入场景。
  const backgroundId = source.bg
  const background = backgroundId ? ITEM_MAP.get(backgroundId) : null
  if (background && background.slot === 'bg') {
    look.bg = backgroundId
    resolutions.push({ slot: 'bg', formalId: backgroundId, modelId: backgroundId, status: 'exact' })
  } else if (backgroundId) {
    resolutions.push({ slot: 'bg', formalId: backgroundId, modelId: null, status: 'not-3d' })
  }

  delete look.mask
  return { look: resolveLook(look), theme: themeId, resolutions }
}

export function layersToLook(layers = {}, moodValue = 60, theme = 'history') {
  return adaptLayers(layers, moodValue, theme).look
}
