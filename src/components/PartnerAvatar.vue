<template>
  <view class="pa" :class="{ 'is-round': isRound }" :style="rootStyle">
    <view class="pa-frame" :style="isRound ? frameStyle : null">
      <view v-if="bg" class="pa-bg" :style="bg"></view>
      <view class="pa-canvas" :style="canvasStyle">
        <view class="pa-breathe" :class="{ 'is-breathe': breathe }">
          <view class="pa-scene">
            <!-- 后发 / 背饰：视差位移最小，最远 -->
            <view class="pa-group pa-back" :style="groupStyle('back')">
              <image
                v-for="layer in groups.back"
                :key="layer.key"
                class="pa-layer"
                :src="layer.src"
                :style="layer.filter ? { filter: layer.filter } : null"
                mode="scaleToFill"
              />
            </view>
            <!-- 身子 + 脸：视差基准层；脸单独一组做视线偏移 -->
            <view class="pa-group pa-body" :style="groupStyle('body')">
              <image
                v-for="layer in groups.body"
                :key="layer.key"
                class="pa-layer"
                :src="layer.src"
                :style="layer.filter ? { filter: layer.filter } : null"
                mode="scaleToFill"
              />
              <view class="pa-face" :style="faceStyle">
                <image
                  v-for="layer in groups.face"
                  :key="layer.key"
                  class="pa-layer"
                  :src="layer.src"
                  :style="layer.filter ? { filter: layer.filter } : null"
                  mode="scaleToFill"
                />
                <!-- 眨眼：用肤色盖住眼睛再画一条下眼睑线，不依赖额外表情图 -->
                <view v-if="blinkOn && canBlink" class="pa-eyelid pa-eyelid-l"></view>
                <view v-if="blinkOn && canBlink" class="pa-eyelid pa-eyelid-r"></view>
              </view>
            </view>
            <!-- 前发 / 耳饰 / 头饰：视差最大，最近 -->
            <view class="pa-group pa-front" :style="groupStyle('front')">
              <image
                v-for="layer in groups.front"
                :key="layer.key"
                class="pa-layer"
                :src="layer.src"
                :style="layer.filter ? { filter: layer.filter } : null"
                mode="scaleToFill"
              />
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useUserStore } from '../stores/user'
import { layerStack, bgStyle, exprId } from '../utils/partnerCatalog'

const props = defineProps({
  w: { type: Number, default: 44 },
  h: { type: Number, default: 64 },
  view: { type: String, default: 'head' },
  mood: { type: Number, default: 60 },
  layers: { type: Object, default: null },
  // 小尺寸头像默认圆形；大图/全身传 false 或省略即按 view 决定
  round: { type: Boolean, default: null },
  // 展示档位（CSS px）：低于条目的 minSize 时不请求该层；缺省按容器宽度推断
  size: { type: Number, default: 0 },
  // 2.5D 视差：都是归一化 [-1,1]，不传则完全保持原 2D 静态
  tilt: { type: Object, default: null },
  gaze: { type: Object, default: null },
  // 呼吸 / 眨眼按需开启，避免影响答题页小挂件等其它调用点
  breathe: { type: Boolean, default: false },
  blinkEnabled: { type: Boolean, default: false }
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

// 渲染层按视觉深度分组：后发/背饰 → 身子 → 脸 → 前发/饰品
const GROUP_OF = {
  back: 'back',
  hairBack: 'back',
  base: 'body',
  bottom: 'body',
  top: 'body',
  shoes: 'body',
  gloves: 'body',
  expr: 'face',
  face: 'face',
  mouth: 'face',
  beard: 'face',
  glasses: 'face',
  mask: 'face',
  hairFront: 'front',
  ear: 'front',
  headwear: 'front'
}
const groups = computed(() => {
  const out = { back: [], body: [], face: [], front: [] }
  for (const layer of stack.value) {
    const key = GROUP_OF[layer.key] || 'body'
    out[key].push(layer)
  }
  return out
})

const clamp01 = (v) => (Number.isFinite(Number(v)) ? Math.max(-1, Math.min(1, Number(v))) : 0)
// 视差系数：后发最弱、身子基准、前发/饰品最强；z 值制造轻微景深
const PARALLAX = { back: { f: 0.35, z: -26 }, body: { f: 0.6, z: 0 }, front: { f: 1, z: 22 } }
const groupStyle = (name) => {
  if (!props.tilt) return null
  const cfg = PARALLAX[name] || PARALLAX.body
  const x = (clamp01(props.tilt.x) * 16 * cfg.f).toFixed(2)
  const y = (clamp01(props.tilt.y) * 12 * cfg.f).toFixed(2)
  return { transform: `translate3d(${x}px, ${y}px, ${cfg.z}px)` }
}
const faceStyle = computed(() => {
  if (!props.gaze) return null
  const x = (clamp01(props.gaze.x) * 6).toFixed(2)
  const y = (clamp01(props.gaze.y) * 4).toFixed(2)
  return { transform: `translate3d(${x}px, ${y}px, 0)` }
})

// 只有“眼睛是睁着”的表情才眨眼；戴眼镜/面具时不画覆盖层，避免穿帮
const canBlink = computed(() => {
  if (!props.blinkEnabled) return false
  if (look.value.glasses || look.value.mask) return false
  const e = exprId(props.mood)
  return e === 'expr-calm' || e === 'expr-low'
})
const blinkOn = ref(false)
let blinkTimer = null
let blinkOffTimer = null
const reduceMotion = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false

const scheduleBlink = () => {
  if (blinkTimer) clearTimeout(blinkTimer)
  blinkTimer = setTimeout(() => {
    blinkTimer = null
    if (!props.blinkEnabled) return
    if (!canBlink.value) return scheduleBlink()
    blinkOn.value = true
    blinkOffTimer = setTimeout(() => {
      blinkOn.value = false
      blinkOffTimer = null
      scheduleBlink()
    }, 120)
  }, 2600 + Math.random() * 3400)
}
const stopBlink = () => {
  if (blinkTimer) clearTimeout(blinkTimer)
  if (blinkOffTimer) clearTimeout(blinkOffTimer)
  blinkTimer = null
  blinkOffTimer = null
  blinkOn.value = false
}
const startBlink = () => {
  if (!props.blinkEnabled || reduceMotion) return
  if (!blinkTimer && !blinkOffTimer) scheduleBlink()
}

watch(canBlink, (v) => { if (!v) blinkOn.value = false })
watch(() => props.blinkEnabled, (v) => (v ? startBlink() : stopBlink()))
onMounted(startBlink)
onUnmounted(stopBlink)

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
  perspective: 900px;
  perspective-origin: 50% 45%;
}
.pa-scene {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
}
.pa-group {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  will-change: transform;
  transition: transform 0.16s ease-out;
}
.pa-breathe {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  transform-origin: 50% 92%;
  transform-style: preserve-3d;
}
.pa-breathe.is-breathe {
  animation: pa-breathe 4.2s ease-in-out infinite;
}
.pa-face {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  will-change: transform;
  transition: transform 0.12s ease-out;
}
.pa-layer {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  display: block;
}
/* 眨眼覆盖层：坐标取自 expr-calm 的眼睛位置（512×768 画布） */
.pa-eyelid {
  position: absolute;
  width: 4.2%;
  height: 3.6%;
  background: #f4d6b8;
  border-bottom: 2px solid #3a2a24;
  border-radius: 50%;
  box-sizing: border-box;
  transform: translate(-50%, -50%);
}
.pa-eyelid-l {
  left: 45.2%;
  top: 39%;
}
.pa-eyelid-r {
  left: 58.9%;
  top: 39%;
}
@keyframes pa-breathe {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.012);
  }
}
@media (prefers-reduced-motion: reduce) {
  .pa-group,
  .pa-face {
    transition: none;
  }
  .pa-breathe.is-breathe {
    animation: none;
  }
}
</style>
