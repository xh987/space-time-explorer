/**
 * 星芽 3D 舞台初始化单飞闸门（代数围栏）。
 *
 * uni-app H5 页面返回后再次进入时，onMounted 与 onActivated 可能并发调用 setup()。
 * 两次调用都会先 await nextTick()，若在取场景池之前不校验代数：
 * - 第一次调用复用池里的旧场景并 attach 到舞台；
 * - 第二次调用因池已空而新建场景，也 attach 到同一个舞台；
 * 结果同一 host 叠两块 canvas（可见的是第一块池场景），后续 refresh 只更新全局 scene
 * （第二块新场景，被裁到容器外），可见立绘/试穿页永远停在旧 look。
 *
 * begin() 分配本次初始化令牌；await nextTick() 之后必须用 isCurrent(token) 校验，
 * 只有最后一次调用（或未被 teardown 打断的调用）可以继续取池/新建。
 */
export function createAvatarStageGuard() {
  let generation = 0
  return {
    begin() {
      generation += 1
      return generation
    },
    isCurrent(token) {
      return token === generation
    },
    invalidate() {
      generation += 1
    },
    get generation() {
      return generation
    }
  }
}
