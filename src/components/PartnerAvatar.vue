<template>
  <view class="pa" :class="{ 'is-round': isRound }" :style="rootStyle">
    <view class="pa-frame" :style="isRound ? frameStyle : null">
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
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { useUserStore } from '../stores/user'
import { layerStack, bgStyle } from '../utils/partnerCatalog'

const props = defineProps({
  w: { type: Number, default: 44 },
  h: { type: Number, default: 64 },
  view: { type: String, default: 'head' },
  mood: { type: Number, default: 60 },
  layers: { type: Object, default: null },
  // 小尺寸头像默认圆形；大图/全身传 false 或省略即按 view 决定
  round: { type: Boolean, default: null },
  // 展示档位（CSS px）：低于条目的 minSize 时不请求该层；缺省按容器宽度推断
  size: { type: Number, default: 0 }
})

const store = useUserStore()
// 圆形档位：页面上显式传 round 优先；未传时，头肩小图（≤72px）统一走圆形裁剪
const isRound = computed(() => {
  if (props.round !== null) return props.round
  return props.view === 'head' && Math.min(props.w, props.h) <= 72
})
const rawLook = computed(() => props.layers || (store.companionOutfits && store.companionOutfits.layers) || {})
// 默认外观：没有任何发型/头饰时补一个基础短发，避免初始光头。
// 只参与渲染，不写 layers、不影响已购/试穿数据。
const DEFAULT_HAIR = 'hair-short'
const look = computed(() => {
  const base = rawLook.value
  if (base.hair || base.headwear) return base
  return { ...base, hair: DEFAULT_HAIR }
})
// 外观统一骨架：未穿装扮也渲染 base + 表情，不再回落到角色立绘
const stack = computed(() => layerStack(look.value, props.mood, props.view, props.size || props.w))
const bg = computed(() => bgStyle(look.value))

// 裁剪窗口（设计画布 512×768）：头肩 / 半身 / 全身
const CROP = {
  head: [128, 61, 256, 371],
  bust: [102, 61, 307, 446],
  full: [0, 0, 512, 768]
}
// 圆形头像使用正方形窗口：圆心固定在 (266,256)，留给兔耳/猫耳/高礼帽足够顶部空间；
// 代价是小头像只到颈部、不露肩（该尺寸下本来也看不出肩）。
const ROUND_CROP = [86, 76, 360, 360]

const rootStyle = computed(() => ({ width: `${props.w}px`, height: `${props.h}px` }))
const diameter = computed(() => Math.min(props.w, props.h) || props.w)
const frameStyle = computed(() => ({ width: `${diameter.value}px`, height: `${diameter.value}px` }))

// 同一份画布坐标，按容器宽度等比缩放；圆形档位按短边等比，圆心固定
const canvasStyle = computed(() => {
  const c = isRound.value ? ROUND_CROP : CROP[props.view] || CROP.head
  const s = isRound.value
    ? diameter.value / c[2]
    : c[2] === 512
      ? Math.min(props.w / 512, props.h / 768)
      : props.w / c[2]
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
/* 圆形档位：外框仍是原展示位，圆形画布按短边居中 */
.pa.is-round {
  overflow: visible;
  display: flex;
  align-items: center;
  justify-content: center;
}
.pa-frame {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
/* 圆形底：没有选背景时给一圈浅色底，选了背景则整块渐变收在圆内 */
.pa.is-round .pa-frame {
  border-radius: 50%;
  background: var(--c-brand-soft);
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
</style>
