/**
 * Pinia 持久化插件 - APP端本地持久化
 * 仅本地存储，去除云端同步
 */

import { STORAGE_DEBOUNCE_MS } from '../utils/constants'
import { isAutoSaveMuted, isStoreReloading } from '../utils/dataManager'

function stateKey(store) {
  try {
    return JSON.stringify(store.$state)
  } catch (e) {
    return null
  }
}

// 防抖保存；闭麦期内重排，等闭麦结束再补写，改动不静默丢
function scheduleSave(store) {
  if (store._saveTimer) clearTimeout(store._saveTimer)
  const schedule = () => {
    store._saveTimer = setTimeout(() => {
      store._saveTimer = null
      if (isStoreReloading()) {
        // 回灌窗口重新打开：留给窗口结束校验处理
        return
      }
      if (isAutoSaveMuted()) {
        if (store._saveDirty) schedule()
        return
      }
      if (!store._saveDirty) return
      store._saveDirty = false
      try {
        store.saveToStorage()
      } catch (e) {
        console.warn('[Persist] Failed to save store "' + store.$id + '":', e)
      }
    }, STORAGE_DEBOUNCE_MS)
  }
  schedule()
}

export function piniaPersistPlugin({ store }) {
  // 将定时器变量存储在 store 实例上
  store._saveTimer = null
  // 有改动还没落盘：闭麦期内的用户改动靠它补写，不能静默丢
  store._saveDirty = false
  // 回灌窗口结束时的对照快照：窗口内的订阅本身不写盘，窗口结束时若状态又变了再补写
  store._reloadBaseline = undefined
  store._reloadTimer = null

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
    if (!store.saveToStorage) return
    // 远端写入回灌期间不自动保存：否则本标签的 reload 会再写一遍并广播，
    // 和对端形成「保存-广播-重载」无限回环（game/user/settings 三条链各一条）。
    // 但窗口内的异步真实改动不能直接丢：记下最后一次回灌后的状态，窗口结束时比对补写。
    if (isStoreReloading()) {
      // 基线只在进入回灌窗时固定：窗内订阅既包含回灌本身、也包含真实改动，
      // 若用最新状态反复刷写基线，窗后比对必然相等，真实改动会漏写
      if (store._reloadBaseline === undefined) store._reloadBaseline = stateKey(store)
      if (store._saveTimer) {
        clearTimeout(store._saveTimer)
        store._saveTimer = null
      }
      const arm = () => {
        store._reloadTimer = setTimeout(() => {
          store._reloadTimer = null
          // 窗口还没结束就再等一轮，基线保持进入回灌时的快照
          if (isStoreReloading()) {
            arm()
            return
          }
          const baseline = store._reloadBaseline
          store._reloadBaseline = undefined
          if (baseline === undefined) return
          const current = stateKey(store)
          if (store._saveDirty || (current !== null && current !== baseline)) {
            store._saveDirty = true
            scheduleSave(store)
          }
        }, 300)
      }
      if (!store._reloadTimer) arm()
      return
    }
    store._saveDirty = true
    scheduleSave(store)
  })
}
