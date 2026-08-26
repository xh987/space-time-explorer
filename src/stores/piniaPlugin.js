/**
 * Pinia 持久化插件 - APP端本地持久化
 * 仅本地存储，去除云端同步
 */

import { STORAGE_DEBOUNCE_MS } from '../utils/constants'

export function piniaPersistPlugin({ store }) {
  // 将定时器变量存储在 store 实例上
  store._saveTimer = null

  // 初始化时从存储加载
  if (store.loadFromStorage) {
    try {
      store.loadFromStorage()
      console.log('[Persist] Store "' + store.$id + '" loaded from storage')
    } catch (e) {
      console.warn('[Persist] Failed to load store "' + store.$id + '":', e)
    }
  }

  // 监听变化自动保存（防抖 500ms，避免频繁写入）
  store.$subscribe((mutation, state) => {
    if (store.saveToStorage) {
      if (store._saveTimer) clearTimeout(store._saveTimer)
      store._saveTimer = setTimeout(() => {
        try {
          store.saveToStorage()
        } catch (e) {
          console.warn('[Persist] Failed to save store "' + store.$id + '":', e)
        }
      }, STORAGE_DEBOUNCE_MS)
    }
  })
}
