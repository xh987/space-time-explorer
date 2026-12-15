/**
 * 伙伴整套立绘主题映射（可热更）。
 *
 * 配置：config/companion-theme-map.json → { fallbackTheme, themePriority, slots }
 * 读取顺序：内容包 config/companion-theme-map.json → 包内 static/config/companion-theme-map.json。
 * 缺失、解析失败或值非法时回落内置默认值，绝不阻塞渲染。
 * 改映射只需发布内容包，无需改代码/发 APK。
 */
import { shallowRef } from 'vue'
import { readContentText, onContentChanged } from './appUpdate/contentStore'
import { DEFAULT_THEME_MAP, normalizeThemeMap, resolveFigureTheme as resolveFromCore } from './companionThemeCore'

const CONFIG_PATH = 'config/companion-theme-map.json'
const STATIC_URL = './static/config/companion-theme-map.json'

/** 当前生效的映射配置；页面直接读这个 ref，内容包切换后自动重算 */
export const companionThemeMap = shallowRef(DEFAULT_THEME_MAP)

function parseConfig(text) {
  if (!text) return null
  try {
    return normalizeThemeMap(JSON.parse(text))
  } catch (e) {
    return null
  }
}

async function loadConfig() {
  const fromPack = parseConfig(await readContentText(CONFIG_PATH))
  if (fromPack) {
    companionThemeMap.value = fromPack
    return fromPack
  }
  if (typeof fetch === 'function') {
    try {
      const res = await fetch(STATIC_URL, { cache: 'no-cache' })
      if (res && res.ok) {
        const fromStatic = parseConfig(await res.text())
        if (fromStatic) {
          companionThemeMap.value = fromStatic
          return fromStatic
        }
      }
    } catch (e) {
      /* 包内配置取不到时保持默认 */
    }
  }
  companionThemeMap.value = DEFAULT_THEME_MAP
  return DEFAULT_THEME_MAP
}

let configPromise = null

/** 启动时调用；失败保持默认，绝不阻塞首屏 */
export function initCompanionThemeMap() {
  if (!configPromise) {
    configPromise = loadConfig().catch(() => DEFAULT_THEME_MAP)
  }
  return configPromise
}

/** 按当前装扮层解析主题；配置异常时核心函数内部已回落默认 */
export function resolveFigureTheme(layers) {
  return resolveFromCore(layers, companionThemeMap.value)
}

// 内容包切换后按新配置重新判定；读取失败保持上一次的有效值
onContentChanged(() => {
  configPromise = null
  initCompanionThemeMap()
})
