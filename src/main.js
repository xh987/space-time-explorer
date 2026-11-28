import { createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { piniaPersistPlugin } from './stores/piniaPlugin.js'
import { applyStoredTheme } from './utils/theme.js'
import { ensureDataEpoch } from './utils/dataEpoch.js'
import { initStorage, initStorageSync, flushStorage } from './utils/storage/engine.js'

// 代际不符时先静默重建本地存档，再按存档上色，避免把旧主题/旧进度带进首帧
ensureDataEpoch()

// 存储层必须先于 store 就绪：H5 等 IndexedDB 预加载完成，其余平台同步装 localStorage 后端
// #ifdef H5
await initStorage()
window.addEventListener('pagehide', () => { flushStorage() })
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushStorage()
})
// #endif
// #ifndef H5
initStorageSync()
// #endif

applyStoredTheme()

export function createApp() {
  const app = createSSRApp(App)
  const pinia = createPinia()

  // 注册持久化存储插件 - 确保 store 数据自动保存和恢复
  pinia.use(piniaPersistPlugin)

  app.use(pinia)
  return { app }
}
