/**
 * 星芽 3D 预热：首屏之后提前取回 three 场景模块、GLB 与 UV 蒙版。
 *
 * 目的：进入伙伴页/试穿页时不再「先看见旧 2D 全身、过一会才出 3D」。
 * 这里只做资源预热（模块 import + HTTP 缓存），不创建场景；场景仍由
 * Xingya3DAvatar / 快照管线按需创建。仅 H5 生效，小程序端整体跳过。
 */

const GLB_PATH = 'static/xingya-base.glb'
const MASK_PATH = 'static/xingya-mask.png'

let started = false

function assetUrl(path) {
  try {
    return new URL(path, document.baseURI).href
  } catch (error) {
    return path
  }
}

async function run() {
  // #ifdef H5
  try {
    await import('./scene.js')
  } catch (error) {
    console.warn('[xingya] 3D 模块预热失败:', error)
    return
  }
  // #endif
  const glb = fetch(assetUrl(GLB_PATH), { cache: 'force-cache' })
    .then((response) => (response.ok ? response.arrayBuffer() : null))
    .catch(() => null)
  const mask = new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(true)
    image.onerror = () => resolve(false)
    image.src = assetUrl(MASK_PATH)
  })
  await Promise.all([glb, mask])
}

/**
 * 幂等预热；默认让出一帧再跑，避免和首屏渲染抢带宽。
 * @param {{ delay?: number }} options delay：推迟毫秒数，默认 800
 */
export function preloadXingya3D(options = {}) {
  if (started) return
  if (process.env.UNI_PLATFORM !== 'h5') return
  if (typeof document === 'undefined') return
  started = true
  const delay = Number.isFinite(options.delay) ? options.delay : 800
  const kick = () => { run() }
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(kick, { timeout: delay + 2000 })
  } else {
    setTimeout(kick, delay)
  }
}
