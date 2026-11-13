<template>
  <view class="pa" :style="rootStyle" :class="{ 'is-round': round }">
    <template v-if="active">
      <view v-if="bg" class="pa-bg" :style="bg"></view>
      <view class="pa-canvas" :style="canvasStyle">
        <image
          v-for="layer in stack"
          :key="layer.key"
          class="pa-layer"
          :src="layer.src"
          :style="layer.filter ? { filter: layer.filter } : null"
          mode="scaleToFill"
        />
      </view>
    </template>
    <image v-else-if="legacySrc" class="pa-legacy" :src="legacySrc" mode="aspectFit" />
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { useUserStore } from '../stores/user'
import { layerStack, lookHasLayers, bgStyle } from '../utils/partnerCatalog'

const props = defineProps({
  w: { type: Number, default: 44 },
  h: { type: Number, default: 64 },
  view: { type: String, default: 'head' },
  mood: { type: Number, default: 60 },
  layers: { type: Object, default: null },
  legacySrc: { type: String, default: '' },
  round: { type: Boolean, default: false },
  // 展示档位（CSS px）：低于条目的 minSize 时不请求该层；缺省按容器宽度推断
  size: { type: Number, default: 0 }
})

const store = useUserStore()
const look = computed(() => props.layers || (store.companionOutfits && store.companionOutfits.layers) || {})
const active = computed(() => lookHasLayers(look.value))
const stack = computed(() => layerStack(look.value, props.mood, props.view, props.size || props.w))
const bg = computed(() => bgStyle(look.value))

// 裁剪窗口（设计画布 512×768）：头肩 / 半身 / 全身
const CROP = {
  head: [128, 61, 256, 371],
  bust: [102, 61, 307, 446],
  full: [0, 0, 512, 768]
}

const rootStyle = computed(() => ({ width: `${props.w}px`, height: `${props.h}px` }))

// 同一份画布坐标，按容器宽度等比缩放；三档尺寸共用，不做逐档手调
const canvasStyle = computed(() => {
  const c = CROP[props.view] || CROP.head
  const s = c[2] === 512 ? Math.min(props.w / 512, props.h / 768) : props.w / c[2]
  const cw = 512 * s
  const ch = 768 * s
  const left = c[2] === 512 ? (props.w - cw) / 2 : -c[0] * s
  const top = c[2] === 512 ? (props.h - ch) / 2 : -c[1] * s
  return {
    width: `${cw}px`,
    height: `${ch}px`,
    left: `${left}px`,
    top: `${top}px`
  }
})
</script>

<style scoped>
.pa {
  position: relative;
  overflow: hidden;
  flex-shrink: 0;
  display: block;
}
.pa-bg {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
}
.pa-canvas {
  position: absolute;
}
.pa-layer {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  display: block;
}
.pa-legacy {
  width: 100%;
  height: 100%;
  display: block;
}
.pa.is-round .pa-legacy {
  border-radius: 50%;
}
</style>
