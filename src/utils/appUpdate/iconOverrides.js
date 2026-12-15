/**
 * 图标覆盖：App.vue 里的图标是 CSS mask，无法走 getImageUrl。
 * 内容包内有覆盖时，把 data URI 写到根元素的 CSS 变量上；
 * 样式里用 var(--icon-x, url('./static/icons/icon-x.svg')) 自动回落内置图标。
 */
import { getImageOverride } from './contentStore'

export const CONTENT_ICON_NAMES = ['chapter', 'level', 'atlas', 'lock', 'star', 'timer', 'coin', 'exp']

export function applyContentIconOverrides() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  for (const name of CONTENT_ICON_NAMES) {
    const uri = getImageOverride(`icons/icon-${name}.svg`)
    const property = `--icon-${name}`
    if (uri) root.style.setProperty(property, `url("${uri}")`)
    else root.style.removeProperty(property)
  }
}
