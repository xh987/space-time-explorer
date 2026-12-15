/**
 * Capacitor 原生壳适配（同一份 H5 产物套壳）。
 *
 * 只在 Capacitor 容器里生效：PWA 与 uni-app App 端走原有逻辑。
 * 负责硬件返回键：能后退就后退，已在根页面则退出应用；
 * 同时把原生 App 前后台事件转给订阅方（音频生命周期用）。
 */

// 原生 App 前后台回调（isActive: true 回前台 / false 进后台）
const appStateListeners = new Set()

export function onAppStateChange(fn) {
  if (typeof fn !== 'function') return () => {}
  appStateListeners.add(fn)
  return () => appStateListeners.delete(fn)
}

function emitAppState(isActive) {
  appStateListeners.forEach((fn) => {
    try { fn(!!isActive) } catch (e) {}
  })
}

function detectNativeShell() {
  if (typeof window === 'undefined') return false
  try {
    if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function') {
      return !!window.Capacitor.isNativePlatform()
    }
  } catch (e) { /* 桥接异常时走地址兜底 */ }
  // Capacitor Android 默认 https://localhost（无端口），iOS 为 capacitor://localhost
  return (location.protocol === 'https:' && location.hostname === 'localhost' && !location.port) ||
    location.protocol === 'capacitor:'
}

export function isNativeShell() {
  return detectNativeShell()
}

export function setupNativeShell() {
  let bound = false

  const bind = () => {
    if (bound) return true
    if (!detectNativeShell()) return false
    bound = true
    import('@capacitor/app').then(({ App }) => {
      App.addListener('backButton', ({ canGoBack }) => {
        if (canGoBack) window.history.back()
        else App.exitApp()
      })
      // 切到其它应用/熄屏/来电都会触发；Capacitor Android 的 WebView 不保证派发 visibilitychange
      App.addListener('appStateChange', ({ isActive }) => {
        emitAppState(isActive)
      })
    }).catch(() => { /* 插件缺失时保持默认行为 */ })
    return true
  }

  if (bind()) return

  // 桥接脚本可能晚于首屏脚本注入：短轮询等待，最多 3 秒
  let tries = 0
  const timer = setInterval(() => {
    tries += 1
    if (bind() || tries >= 30) clearInterval(timer)
  }, 100)
}
