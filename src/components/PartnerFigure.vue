<template>
  <view class="pf" :style="{ width: w + 'px', height: h + 'px' }">
    <view class="pf-breathe" :class="{ on: breathe && motionOk }">
      <image
        v-for="src in stack"
        :key="src"
        class="pf-layer"
        :class="{ on: src === currentSrc }"
        :src="src"
        mode="aspectFit"
        @error="onError(src)"
      />
    </view>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { getImageUrl } from '../utils/questionConfig'

const props = defineProps({
  w: { type: Number, default: 327 },
  h: { type: Number, default: 327 },
  mood: { type: Number, default: 80 },
  express: { type: String, default: '' },
  theme: { type: String, default: 'school' },
  breathe: { type: Boolean, default: true },
})

// 每个主题一套整套立绘：校服四表情齐全，其余主题先各一张基准表情
// 这里只存相对 static 的路径，实际地址统一走 getImageUrl，支持内容包热更覆盖
const THEME_FILES = {
  school: {
    happy: 'partner-art/figure-happy.webp',
    thinking: 'partner-art/figure-thinking.webp',
    surprised: 'partner-art/figure-surprised.webp',
    sad: 'partner-art/figure-sad.webp',
  },
  winter: { base: 'partner-art/figure-winter.webp' },
  outing: { base: 'partner-art/figure-outing.webp' },
  festival: { base: 'partner-art/figure-festival.webp' },
}
const themes = computed(() => {
  const out = {}
  Object.keys(THEME_FILES).forEach((key) => {
    out[key] = {}
    Object.keys(THEME_FILES[key]).forEach((expr) => {
      out[key][expr] = getImageUrl(THEME_FILES[key][expr])
    })
  })
  return out
})
const stack = computed(() => [
  ...new Set([].concat(...Object.values(themes.value).map((t) => Object.values(t)))),
])

const motionOk = ref(true)
onMounted(() => {
  try {
    motionOk.value = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch (e) {
    motionOk.value = true
  }
})

// 加载失败的图登记下来，回落到校服，避免白图
const broken = ref(new Set())
const onError = (src) => {
  const next = new Set(broken.value)
  next.add(src)
  broken.value = next
}

const expr = computed(() => {
  if (props.express && THEME_FILES.school[props.express]) return props.express
  return props.mood < 40 ? 'sad' : 'happy'
})

// 当前主题；缺图或该主题没有这张表情时回落校服
const currentSrc = computed(() => {
  const all = themes.value
  const t = all[props.theme] || all.school
  const want = t[expr.value] || t.base
  if (want && !broken.value.has(want)) return want
  const fallback = all.school[expr.value]
  return broken.value.has(fallback) ? all.school.happy : fallback
})
// 只有校服有表情差分，其他主题目前是单张
const hasExpressions = computed(() => props.theme === 'school')
defineExpose({ hasExpressions })
</script>

<style scoped>
.pf {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.pf-breathe {
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: 50% 92%;
}
.pf-breathe.on {
  animation: pf-breathe 4.2s ease-in-out infinite;
}
.pf-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 0.32s ease;
  will-change: opacity;
}
.pf-layer.on {
  opacity: 1;
}
@keyframes pf-breathe {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  50% {
    transform: translateY(-0.6%) scale(1.008);
  }
}
</style>
