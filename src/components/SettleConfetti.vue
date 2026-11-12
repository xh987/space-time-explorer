<template>
  <view v-if="visible && box.height > 0" class="celebration-layer">
    <!-- 用普通 view 承载透明度过渡，避免平台 image 组件的内部透明度干扰 -->
    <view
      class="settle-confetti"
      :style="{ top: box.top + 'px', height: box.height + 'px', opacity, transitionDuration: fadeMs + 'ms' }"
    >
      <image class="settle-confetti-img" src="/static/companion/settle-confetti.webp" mode="aspectFit" />
      <!-- 星星收在礼花带内，避免散落到下方卡片正文上 -->
      <view class="star-burst" v-for="n in 5" :key="n" :class="'star-' + n">⭐</view>
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  // high: 三星或正确率 ≥90%，保持 1200ms；low: 80–89%，保持 600ms
  tier: { type: String, default: 'high' }
})

const visible = ref(true)
const opacity = ref(0)
const fadeMs = ref(200)
const timers = []
// 礼花带只占「导航栏下沿 → 成绩卡上沿」之间那段可用空间，超出部分裁掉
const box = ref({ top: 0, height: 0 })

function measure() {
  // 本应用顶部有 44px 导航（默认 uni 导航或页面内 .nav-bar），找不到时按 44 兜底
  const navEl = document.querySelector('uni-page-head, .nav-bar')
  const navRect = navEl && navEl.getBoundingClientRect()
  const navBottom = navRect && navRect.height > 0 ? Math.round(navRect.bottom) : 44
  const card = Array.prototype.find.call(
    document.querySelectorAll('.score-card, .sprint-result-card'),
    (el) => el.getBoundingClientRect().height > 0
  )
  if (!card) return
  const height = Math.max(0, Math.min(120, Math.round(card.getBoundingClientRect().top - navBottom - 4)))
  // 结算卡入场/切页时可能瞬间量不到高度，只接受正数结果，避免把已有的礼花带清零
  if (height > 0) box.value = { top: navBottom, height }
}

onMounted(() => {
  measure()
  // 结算卡与页面滚动在首帧后仍有变化，多补几次测量，拿到可用高度就固定下来
  ;[80, 240, 420, 700, 1000].forEach((delay) => timers.push(setTimeout(measure, delay)))
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(measure)
  window.addEventListener('resize', measure)
  const hold = props.tier === 'high' ? 1200 : 600
  // 等转场结束 → 淡入 200ms → 保持 → 淡出 300ms
  timers.push(setTimeout(() => {
    fadeMs.value = 200
    opacity.value = 1
  }, 250))
  timers.push(setTimeout(() => {
    fadeMs.value = 300
    opacity.value = 0
  }, 250 + 200 + hold))
  timers.push(setTimeout(() => {
    visible.value = false
  }, 250 + 200 + hold + 300))
})

onUnmounted(() => {
  timers.forEach(clearTimeout)
  window.removeEventListener('resize', measure)
})
</script>

<style lang="scss" scoped>
/* 庆祝层：铺满视口，礼花带被夹在导航栏与成绩卡之间 */
.celebration-layer {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  z-index: 9999;
  overflow: hidden;
}

.star-burst {
  position: absolute;
  font-size: 32px;
  animation: starFly 900ms ease-out forwards;
}
.star-1 { top: 20%; left: 10%; animation-delay: 0ms; }
.star-2 { top: 10%; left: 50%; animation-delay: 70ms; }
.star-3 { top: 30%; left: 80%; animation-delay: 140ms; }
.star-4 { top: 50%; left: 20%; animation-delay: 210ms; }
.star-5 { top: 40%; left: 70%; animation-delay: 280ms; }

.settle-confetti {
  position: absolute;
  left: 50%;
  width: 320px;
  overflow: hidden;
  pointer-events: none;
  transform: translateX(-50%);
  transition-property: opacity;
  transition-timing-function: ease-out;
}
/* 图片按容器高度铺满：cover + 顶部对齐等价于 object-fit: cover / object-position: top，
   只裁掉多余部分，不拉伸变形、不缩放留白 */
.settle-confetti-img {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.settle-confetti-img :deep(div) {
  background-size: cover !important;
  background-position: center top !important;
}

@keyframes starFly {
  0% { transform: scale(0) rotate(0deg); opacity: 1; }
  50% { transform: scale(1.5) rotate(180deg); opacity: 1; }
  100% { transform: scale(0.5) rotate(360deg) translateY(-100px); opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .star-burst { animation: none !important; }
  .celebration-layer { display: none !important; }
}
</style>
