/**
 * 正式 15 槽 + 0-100 心情 → 原型 6 槽 look + mood enum 的映射层。
 *
 * 心情校准依据 utils/companionPersona.js 的 DEFAULT_MOOD_CURVE：
 *   answerGain 1、answerCap 60 —— 答题只能把心情回补到 60，喂食一次 +25。
 *   因此 60 必须落在 happy 档，答对后才会变笑；85（60+25）落到 surprise。
 *   <40 是页面明确提示的“低落”区间，映射 think；<20 映射 calm。
 *
 * 槽位：正式端的通用配饰 id 与原型 35 件五学科商品不是同一套。
 *   - 头饰/眼镜/上衣/背饰：只有正式端穿了对应槽，才显示当前学科主题的 3D 同槽件；
 *   - tool / badge：正式端尚无这两个槽，H5 beta 用当前主题的默认手持物/徽章占位；
 *   - mask：原型没有 3D 面具件，暂时不渲染（并保持与眼镜互斥）；
 *   - bg：原型 scene 不渲染背景槽，忽略；
 *   - 完全空装扮时回落到主题整套，避免 3D 裸模。
 */

import { lookForTheme, resolveLook } from './catalog.js'

const THEME_ALIASES = {
  his: 'history',
  history: 'history',
  geo: 'geography',
  geography: 'geography',
  mor: 'morality',
  morality: 'morality',
  dao: 'morality',
  bio: 'biology',
  biology: 'biology',
  che: 'chemistry',
  chemistry: 'chemistry'
}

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

export function layersToLook(layers = {}, moodValue = 60, theme = 'history') {
  const preset = lookForTheme(normalizeThemeId(theme))
  const source = layers || {}
  const worn = ['headwear', 'glasses', 'mask', 'top', 'back'].some((slot) => Boolean(source[slot]))
  const look = { mood: moodNumberToEnum(moodValue) }

  if (!worn) {
    Object.assign(look, preset)
  } else {
    if (source.headwear) look.headwear = preset.headwear
    if (source.glasses && !source.mask) look.glasses = preset.glasses
    if (source.top) look.top = preset.top
    if (source.back) look.back = preset.back
    look.tool = preset.tool
    look.badge = preset.badge
  }

  // 原型没有 3D 面具/背景件；tool 与 badge 已按主题补齐。
  delete look.mask
  delete look.bg
  return resolveLook(look)
}
