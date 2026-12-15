/**
 * 原生更新插件（AppUpdater）访问层。
 *
 * 插件只在 Capacitor Android 壳里存在；PWA / 小程序端 isUpdaterSupported() 为 false，
 * 所有调用方据此保持原有离线行为。
 */
import { isNativeShell } from '../nativeShell'

let pluginPromise = null

export function isUpdaterSupported() {
  return isNativeShell()
}

export function getUpdaterPlugin() {
  if (pluginPromise) return pluginPromise
  pluginPromise = (async () => {
    const cap = typeof window !== 'undefined' ? window.Capacitor : null
    if (cap && cap.Plugins && cap.Plugins.AppUpdater) return cap.Plugins.AppUpdater
    // 没有桥接注入时走 Capacitor 的代理注册（自定义原生插件按名字注册）
    const { registerPlugin } = await import('@capacitor/core')
    return registerPlugin('AppUpdater')
  })().catch((err) => {
    pluginPromise = null
    throw err
  })
  return pluginPromise
}

/** 统一调用入口：插件缺失时抛出可读错误，由业务层降级 */
export async function callUpdater(method, args = {}) {
  const plugin = await getUpdaterPlugin()
  if (!plugin || typeof plugin[method] !== 'function') {
    throw new Error('更新插件不可用')
  }
  return plugin[method](args)
}
