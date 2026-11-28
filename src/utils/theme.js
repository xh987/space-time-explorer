/**
 * 主题档位：system（跟随系统）/ light / dark
 * 只负责解析与落地：把 data-theme 写到 html 上，并同步 PWA 的 theme-color。
 * 颜色本身全部在 styles/theme.scss 里，由 CSS 变量覆盖。
 */
import { getLayer } from './storage/engine.js'

export const THEME_MODES = ['system', 'light', 'dark']
export const THEME_OPTIONS = [
  { value: 'system', label: '跟随系统', icon: '🌗' },
  { value: 'light', label: '浅色', icon: '☀️' },
  { value: 'dark', label: '深色', icon: '🌙' }
]

const THEME_COLOR = { light: '#5A67D8', dark: '#0E1015' }

export function normalizeThemeMode(value) {
  return THEME_MODES.indexOf(value) >= 0 ? value : 'system'
}

export function systemPrefersDark() {
  // #ifdef H5
  try {
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
  } catch (e) {
    return false
  }
  // #endif
  // eslint-disable-next-line no-unreachable
  return false
}

export function resolveTheme(mode) {
  const m = normalizeThemeMode(mode)
  if (m === 'dark' || m === 'light') return m
  return systemPrefersDark() ? 'dark' : 'light'
}

let mediaQuery = null
let mediaHandler = null
let currentMode = 'system'

function syncThemeColor(theme) {
  // #ifdef H5
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', THEME_COLOR[theme] || THEME_COLOR.light)
  // iOS 独立窗口的浏览器状态栏样式也跟着档位走：深色用黑底白字
  const bar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
  if (bar) bar.setAttribute('content', theme === 'dark' ? 'black' : 'default')
  // #endif
}

function bindSystemWatcher() {
  // #ifdef H5
  if (!window.matchMedia) return
  if (!mediaQuery) mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  if (mediaHandler) mediaQuery.removeEventListener('change', mediaHandler)
  mediaHandler = () => {
    if (currentMode === 'system') applyTheme('system')
  }
  mediaQuery.addEventListener('change', mediaHandler)
  // #endif
}

export function applyTheme(mode) {
  currentMode = normalizeThemeMode(mode)
  const theme = resolveTheme(currentMode)
  // #ifdef H5
  if (document && document.documentElement) {
    document.documentElement.setAttribute('data-theme', theme)
  }
  // #endif
  syncThemeColor(theme)
  bindSystemWatcher()
  return theme
}

export function currentTheme() {
  return resolveTheme(currentMode)
}

export function currentThemeMode() {
  return currentMode
}

/**
 * 首帧前先按本地存档上色，避免先白后黑闪一下。
 * 存档缺失或字段缺失都按「跟随系统」处理（老存档默认表现）。
 */
export function applyStoredTheme() {
  // #ifdef H5
  try {
    // 存储层就绪后以内存层为准；未就绪时回退到旧 localStorage 签名存档
    let saved = null
    try {
      saved = getLayer('user')
    } catch (e) {
      saved = null
    }
    if (!saved) {
      const raw = window.localStorage.getItem('ste_user_profile')
      saved = raw ? JSON.parse(raw) : null
      // 存档是签名包装的 {__signedData, __signature}，必须解包后再取字段
      if (saved && saved.__signedData !== undefined) {
        saved = typeof saved.__signedData === 'string' ? JSON.parse(saved.__signedData) : saved.__signedData
      }
    }
    return applyTheme(saved && saved.themeMode ? saved.themeMode : 'system')
  } catch (e) {
    return applyTheme('system')
  }
  // #endif
  // eslint-disable-next-line no-unreachable
  return applyTheme('system')
}
