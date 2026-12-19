/**
 * 实时 3D 舞台场景池：页面切走时暂存 XingyaScene（保留 WebGL 上下文、已编译 shader 与共享贴图），
 * 再次进入伙伴页时直接挂到新容器，避免每次切页都重建 renderer/场景。
 * 空闲超时后释放，避免长期占用显存。
 */
const POOL_IDLE_MS = 60000
let pooled = null
let timer = 0

function clearTimer() {
  if (timer) {
    clearTimeout(timer)
    timer = 0
  }
}

export function acquirePooledScene() {
  clearTimer()
  const scene = pooled
  pooled = null
  return scene && !scene.disposed ? scene : null
}

export function releasePooledScene(scene) {
  if (!scene || scene.disposed) return
  clearTimer()
  if (pooled && pooled !== scene) {
    try { pooled.dispose() } catch (error) { /* 忽略旧场景释放异常 */ }
  }
  pooled = scene
  timer = setTimeout(() => {
    timer = 0
    if (pooled === scene) {
      pooled = null
      try { scene.dispose() } catch (error) { /* 忽略释放异常 */ }
    }
  }, POOL_IDLE_MS)
}
