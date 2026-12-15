import { createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { piniaPersistPlugin } from './stores/piniaPlugin.js'
import { applyStoredTheme } from './utils/theme.js'
import { ensureDataEpoch } from './utils/dataEpoch.js'
import { initStorage, initStorageSync, flushStorage } from './utils/storage/engine.js'
import { initContentPack, onContentChanged } from './utils/appUpdate/contentStore.js'
import { applyContentIconOverrides } from './utils/appUpdate/iconOverrides.js'
import { initCompanionStyle } from './utils/companionStyle.js'
import { initCompanionThemeMap } from './utils/companionThemeMap.js'

// 代际不符时先静默重建本地存档，再按存档上色，避免把旧主题/旧进度带进首帧
ensureDataEpoch()

// 存储层必须先于 store 就绪：H5 等 IndexedDB 预加载完成，其余平台同步装 localStorage 后端
// #ifdef H5
await initStorage()
// 只读本地已安装内容包标记（无网络请求）；确保首屏取册时内容包优先于包内资源
await initContentPack()
// 伙伴形象风格（AI 立绘 / 旧分层 2D）可在内容包内热更切换；失败保持默认
initCompanionStyle()
// 图标走 CSS mask，用根变量覆盖；内容包切换后重新应用
applyContentIconOverrides()
onContentChanged(() => applyContentIconOverrides())
window.addEventListener('pagehide', () => { flushStorage() })
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushStorage()
})
// Capacitor 套壳：接原生返回键（PWA 下为空操作）
import('./utils/nativeShell.js').then(({ setupNativeShell }) => setupNativeShell()).catch(() => {})
// #endif
// #ifndef H5
initStorageSync()
// #endif

// 整套立绘主题映射：H5 与原生都读内容包/内置配置，失败保持默认，不阻塞首屏
initCompanionThemeMap()

applyStoredTheme()

export function createApp() {
  const app = createSSRApp(App)
  const pinia = createPinia()

  // 注册持久化存储插件 - 确保 store 数据自动保存和恢复
  pinia.use(piniaPersistPlugin)

  app.use(pinia)
  return { app }
}
