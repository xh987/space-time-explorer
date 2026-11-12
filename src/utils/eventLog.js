/**
 * 轻量事件流：只记页面标识与动作标识（无任何文字内容），最多 50 条。
 * 键 ste_events_v1，不进云同步，不占用 answerHistory 额度。
 */
import { storage } from './cloudbase'

export const EVENT_KEY = 'ste_events_v1'
export const EVENT_MAX = 50

export function recordEvent(page, action) {
  if (!page || !action) return
  try {
    const raw = storage.getItem(EVENT_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    const list = parsed && Array.isArray(parsed.items) ? parsed.items : []
    list.push({ t: Date.now(), p: String(page), a: String(action) })
    while (list.length > EVENT_MAX) list.shift()
    storage.setItem(EVENT_KEY, JSON.stringify({ items: list }))
  } catch (e) {
    /* 事件写失败不影响主流程 */
  }
}

export function getRecentEvents() {
  try {
    const raw = storage.getItem(EVENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed && parsed.items) ? parsed.items.slice(-EVENT_MAX) : []
  } catch (e) {
    return []
  }
}
