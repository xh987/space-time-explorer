/**
 * 伙伴形象风格开关（可热更）。
 *
 * 配置：config/companion-style.json → { "figureStyle": "ai" | "layered" }
 *   ai      = 新 AI 立绘（四套主题，默认）
 *   layered = 旧的分层 2D（PartnerAvatar + static/partner 素材）
 *
 * 读取顺序：内容包 config/companion-style.json → 包内 static/config/companion-style.json。
 * 缺失、解析失败或值非法一律保持默认 ai，不影响页面渲染；旧形象代码与素材原样保留。
 */
import { shallowRef } from 'vue'
import { readContentText, onContentChanged } from './appUpdate/contentStore'

export const FIGURE_STYLE_AI = 'ai'
export const FIGURE_STYLE_LAYERED = 'layered'

const STYLE_URL = './static/config/companion-style.json'

/** 当前形象风格；页面直接读这个 ref，切换内容包后自动重算 */
export const companionStyle = shallowRef(FIGURE_STYLE_AI)

function normalizeStyle(value) {
  return value === FIGURE_STYLE_LAYERED ? FIGURE_STYLE_LAYERED : FIGURE_STYLE_AI
}

function parseStyle(text) {
  if (!text) return ''
  try {
    const data = JSON.parse(text)
    return normalizeStyle(data && data.figureStyle)
  } catch (e) {
    return ''
  }
}

async function loadStyle() {
  const fromPack = parseStyle(await readContentText('config/companion-style.json'))
  if (fromPack) {
    companionStyle.value = fromPack
    return fromPack
  }
  if (typeof fetch === 'function') {
    try {
      const res = await fetch(STYLE_URL, { cache: 'no-cache' })
      if (res && res.ok) {
        const fromStatic = parseStyle(await res.text())
        if (fromStatic) {
          companionStyle.value = fromStatic
          return fromStatic
        }
      }
    } catch (e) {
      /* 包内配置取不到时保持默认 ai */
    }
  }
  companionStyle.value = FIGURE_STYLE_AI
  return FIGURE_STYLE_AI
}

let stylePromise = null

/** 启动时调用；失败保持默认 ai，绝不阻塞首屏 */
export function initCompanionStyle() {
  if (!stylePromise) {
    stylePromise = loadStyle().catch(() => FIGURE_STYLE_AI)
  }
  return stylePromise
}

// 内容包切换后按新配置重新判定；读取失败保持上一次的有效值
onContentChanged(() => {
  stylePromise = null
  initCompanionStyle()
})
