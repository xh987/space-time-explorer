<template>
  <view class="xa" :style="rootStyle">
    <view :id="hostId" class="xa-stage" :class="{ 'is-ready': ready }"></view>
    <!-- 3D ready 之前只显示中性占位（底色 + 骨架 + 加载圈），不再回退旧 2D 全身图 -->
    <view v-if="showPlaceholder" class="xa-placeholder" aria-hidden="true">
      <view class="xa-ph-head"></view>
      <view v-if="normalizedView() !== 'head'" class="xa-ph-body"></view>
      <view class="xa-ph-spinner"></view>
    </view>
    <!-- 小程序或 3D 初始化失败：用正面静帧兜底，仍然不出现旧分层 2D -->
    <view v-if="showStatic" class="xa-static">
      <XingyaThumb :w="w" :h="h" :view="normalizedView()" />
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, onActivated, onDeactivated, onMounted, onUnmounted, ref, watch } from 'vue'
import XingyaThumb from './XingyaThumb.vue'
import { layersToLook } from '../v3/look-adapter.js'
import { acquirePooledScene, releasePooledScene } from '../v3/avatar-stage-pool.js'
import { createAvatarStageGuard } from '../v3/avatar-stage-guard.js'

const props = defineProps({
  w: { type: Number, default: 327 },
  h: { type: Number, default: 327 },
  view: { type: String, default: 'full' },
  mood: { type: Number, default: 60 },
  // 手动表情：calm / think / happy / surprise（空字符串 = 跟随心情）
  express: { type: String, default: '' },
  layers: { type: Object, default: null },
  // 学科主题：his/geo/mor/bio/che 或 history/geography/morality/biology/chemistry
  theme: { type: String, default: 'history' }
})

const hostId = `xa-${Math.random().toString(36).slice(2, 10)}`
const ready = ref(false)
const failed = ref(false)
const rootStyle = computed(() => ({ width: `${props.w}px`, height: `${props.h}px` }))
const platform = process.env.UNI_PLATFORM || ''
const canRender3D = platform === 'h5'
// 占位只在 H5 且未失败时出现；静态兜底只在无法出 3D 时出现，二者互斥
const showPlaceholder = computed(() => canRender3D && !ready.value && !failed.value)
const showStatic = computed(() => !canRender3D || failed.value)

let scene = null
const setupGuard = createAvatarStageGuard()

const normalizedView = () => (['head', 'bust', 'full'].includes(props.view) ? props.view : 'full')
const currentLook = () => layersToLook(props.layers || {}, props.mood, props.theme)

function teardown() {
  setupGuard.invalidate()
  const wasReady = ready.value
  if (scene) {
    const current = scene
    scene = null
    // 切页/卸载时把就绪场景放入池中复用，避免重建 WebGL 上下文与重编译 shader；
    // 初始化失败的场景直接释放。
    if (canRender3D && wasReady && typeof current.detach === 'function') {
      current.detach()
      releasePooledScene(current)
    } else {
      current.dispose()
    }
  }
  ready.value = false
}

async function setup() {
  if (!canRender3D || scene) return
  const token = setupGuard.begin()
  await nextTick()
  // 页面重新进入时 onMounted / onActivated 可能并发调用 setup：只有最后一次初始化有效。
  // 必须在取池场景之前拦截，否则会一个复用池场景、一个新建场景，同一舞台叠两块 canvas，
  // 可见的池场景停在旧 look（新场景被裁到容器外），teardown 也只释放后一个场景。
  if (!setupGuard.isCurrent(token) || scene) return
  const host = document.getElementById(hostId)
  if (!host) return

  const pooled = acquirePooledScene()
  if (pooled && typeof pooled.attach === 'function' && pooled.attach(host)) {
    scene = pooled
    const look = currentLook()
    scene.setLook(look)
    scene.update({ mood: look.mood, view: normalizedView(), angle: 'quarter' })
    scene.setWardrobeView(normalizedView())
    scene.setFaceExpression(props.express)
    ready.value = true
    return
  }

  let XingyaScene = null
  // #ifdef H5
  try {
    const mod = await import('../v3/scene.js')
    XingyaScene = mod.XingyaScene
  } catch (error) {
    console.error('星芽 3D 模块加载失败', error)
  }
  // #endif
  if (!XingyaScene || !setupGuard.isCurrent(token)) {
    if (!XingyaScene) failed.value = true
    return
  }

  const look = currentLook()
  try {
    scene = new XingyaScene(host, {
      mood: look.mood,
      outfit: 'history',
      view: normalizedView(),
      angle: 'quarter'
    }, {
      wardrobe: true,
      preserveDrawingBuffer: false,
      onReady: () => {
        if (!setupGuard.isCurrent(token)) return
        ready.value = true
      },
      onError: () => {
        if (!setupGuard.isCurrent(token)) return
        teardown()
        failed.value = true
      }
    })
    scene.setLook(look)
    scene.setWardrobeView(normalizedView())
    scene.setFaceExpression(props.express)
  } catch (error) {
    console.error('星芽 3D 场景初始化失败', error)
    host.innerHTML = ''
    scene = null
    ready.value = false
    failed.value = true
  }
}

function refresh() {
  if (!scene) return
  const look = currentLook()
  scene.setLook(look)
  scene.update({ mood: look.mood })
  scene.setWardrobeView(normalizedView())
  scene.setFaceExpression(props.express)
}

watch(
  () => [props.layers, props.mood, props.view, props.theme, props.express],
  refresh,
  { deep: true }
)

onMounted(setup)
onActivated(() => {
  if (canRender3D && !scene) setup()
})
onDeactivated(teardown)
onUnmounted(teardown)
</script>

<style scoped>
.xa {
  position: relative;
  overflow: hidden;
  flex-shrink: 0;
}
.xa-stage {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  opacity: 0;
  transition: opacity 0.18s ease-out;
}
.xa-stage.is-ready {
  opacity: 1;
}
/* 中性占位：只给轮廓和加载感，不暗示任何一套旧外观 */
.xa-placeholder {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  pointer-events: none;
}
.xa-ph-head {
  width: 26%;
  height: 0;
  padding-bottom: 26%;
  border-radius: 50%;
  background: var(--c-paper-3, rgba(35, 34, 31, 0.08));
  opacity: 0.7;
}
.xa-ph-body {
  width: 52%;
  height: 22%;
  border-radius: 999px 999px 40px 40px;
  background: var(--c-paper-3, rgba(35, 34, 31, 0.08));
  opacity: 0.55;
}
.xa-ph-spinner {
  position: absolute;
  right: 10px;
  bottom: 10px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid var(--c-paper-3, rgba(35, 34, 31, 0.14));
  border-top-color: var(--c-brand-ink, #326c59);
  animation: xa-spin 900ms linear infinite;
}
.xa-static {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 1;
}
@keyframes xa-spin {
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .xa-ph-spinner { animation-duration: 2.4s; }
  .xa-stage { transition: none; }
}
</style>
