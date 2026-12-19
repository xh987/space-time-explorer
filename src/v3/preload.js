/**
 * 星芽 3D 预热：首屏之后提前加载 three 场景模块，并在空闲时解析基础模型、
 * 解码蒙版/diffuse 贴图、生成共享换装贴图（不创建 WebGL 上下文）。
 *
 * 目的：进入伙伴页/试穿页时不再重复请求/解析/解码，首帧直接克隆共享模板。
 * 仅 H5 生效，小程序端整体跳过。
 */

let scheduled = false
let kicked = false
let idleHandle = 0
let timer = 0

async function run() {
  if (kicked) return
  kicked = true
  if (idleHandle && typeof cancelIdleCallback === 'function') {
    cancelIdleCallback(idleHandle)
    idleHandle = 0
  }
  if (timer) {
    clearTimeout(timer)
    timer = 0
  }
  // #ifdef H5
  try {
    const mod = await import('./scene.js')
    if (typeof mod.warmXingyaAssets === 'function') await mod.warmXingyaAssets()
  } catch (error) {
    console.warn('[xingya] 3D 资源预热失败:', error)
  }
  // #endif
}

/**
 * 幂等预热；默认让出一帧再跑，避免和首屏渲染抢带宽。
 * 若已排期但尚未开始（例如从首页立刻点进伙伴页），delay<=0 会立即启动，与场景加载共享同一 Promise。
 * @param {{ delay?: number }} options delay：推迟毫秒数，默认 800
 */
export function preloadXingya3D(options = {}) {
  if (process.env.UNI_PLATFORM !== 'h5') return
  if (typeof document === 'undefined') return
  const delay = Number.isFinite(options.delay) ? options.delay : 800
  if (scheduled) {
    if (delay <= 0 && !kicked) void run()
    return
  }
  scheduled = true
  const kick = () => { void run() }
  if (typeof requestIdleCallback === 'function') {
    idleHandle = requestIdleCallback(kick, { timeout: delay + 2000 })
  } else {
    timer = setTimeout(kick, delay)
  }
}

/** 供测试/调试重置预热状态（不参与正式流程） */
export function resetXingyaPreload() {
  scheduled = false
  kicked = false
  idleHandle = 0
  timer = 0
}
