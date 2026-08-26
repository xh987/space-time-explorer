import { createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { piniaPersistPlugin } from './stores/piniaPlugin.js'

export function createApp() {
  const app = createSSRApp(App)
  const pinia = createPinia()

  // 注册持久化存储插件 - 确保 store 数据自动保存和恢复
  pinia.use(piniaPersistPlugin)

  app.use(pinia)
  return { app }
}
