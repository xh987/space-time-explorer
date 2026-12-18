<template>
  <view class="xa" :style="rootStyle">
    <view :id="hostId" class="xa-stage" :class="{ 'is-ready': ready }"></view>
    <PartnerAvatar
      v-if="!ready"
      class="xa-fallback"
      :w="w"
      :h="h"
      :view="view"
      :mood="mood"
      :layers="layers"
    />
  </view>
</template>

<script setup>
import { computed, nextTick, onActivated, onDeactivated, onMounted, onUnmounted, ref, watch } from 'vue'
import PartnerAvatar from './PartnerAvatar.vue'
import { layersToLook } from '../v3/look-adapter.js'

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
const rootStyle = computed(() => ({ width: `${props.w}px`, height: `${props.h}px` }))
const platform = process.env.UNI_PLATFORM || ''
const canRender3D = platform === 'h5'

let scene = null
let generation = 0

const normalizedView = () => (['head', 'bust', 'full'].includes(props.view) ? props.view : 'full')
const currentLook = () => layersToLook(props.layers || {}, props.mood, props.theme)

function teardown() {
  generation += 1
  if (scene) {
    scene.dispose()
    scene = null
  }
  ready.value = false
}

async function setup() {
  if (!canRender3D || scene) return
  const myGeneration = ++generation
  await nextTick()
  const host = document.getElementById(hostId)
  if (!host) return

  let XingyaScene = null
  // #ifdef H5
  try {
    const mod = await import('../v3/scene.js')
    XingyaScene = mod.XingyaScene
  } catch (error) {
    console.error('星芽 3D 模块加载失败', error)
  }
  // #endif
  if (!XingyaScene || myGeneration !== generation) return

  const look = currentLook()
  try {
    scene = new XingyaScene(host, {
      mood: look.mood,
      outfit: 'history',
      view: normalizedView(),
      angle: 'quarter'
    }, {
      wardrobe: true,
      onReady: () => {
        if (myGeneration !== generation) return
        ready.value = true
      },
      onError: () => {
        if (myGeneration !== generation) return
        teardown()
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
.xa-fallback {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 1;
}
</style>
