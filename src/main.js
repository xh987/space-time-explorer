import { createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { piniaPersistPlugin } from './stores/piniaPlugin.js'
import { applyStoredTheme } from './utils/theme.js'
import { ensureDataEpoch } from './utils/dataEpoch.js'

// 代际不符时先静默重建本地存档，再按存档上色，避免把旧主题/旧进度带进首帧
ensureDataEpoch()
applyStoredTheme()

export function createApp() {
  const app = createSSRApp(App)
  const pinia = createPinia()

  // 注册持久化存储插件 - 确保 store 数据自动保存和恢复
  pinia.use(piniaPersistPlugin)

  app.use(pinia)
  return { app }
}
