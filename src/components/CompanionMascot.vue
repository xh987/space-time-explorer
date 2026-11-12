<template>
  <view class="companion-mascot" :class="mascotClass">
    <!-- 反馈环：绝对定位叠在头像下，不占位、不接收点击 -->
    <view v-if="ringType" class="mascot-ring" :class="'ring-' + ringType"></view>
    <image class="mascot-avatar" :src="faceSrc" mode="aspectFit" />
    <text v-if="reaction === 'correct'" class="mascot-float mascot-heart">❤+1</text>
    <image v-else-if="badgeSrc" class="mascot-badge" :src="badgeSrc" mode="aspectFit" />
  </view>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { companionFace } from '../utils/companion'

const props = defineProps({
  mood: { type: Number, default: 60 },
  combo: { type: Number, default: 0 }
})

// 状态时长：答对 300 / 答错 400 + 安抚 600 / 连对三档 / 卡住 1600
const REACTION_MS = {
  correct: 300,
  wrong: 400,
  soothe: 600,
  combo5: 900,
  combo10: 1000,
  combo20: 1200,
  stuck: 1600
}
const RING_MAP = {
  correct: 'correct',
  wrong: 'wrong',
  combo5: 'combo5',
  combo10: 'combo10',
  combo20: 'combo20',
  stuck: 'stuck'
}
const BADGE_TIER = { combo5: 5, combo10: 10, combo20: 20 }
const IDLE_DELAY = 8000
const IDLE_MS = 1800

const reaction = ref('')
const idle = ref(false)
let timer = null
let idleTimer = null
let idleOffTimer = null

const ringType = computed(() => RING_MAP[reaction.value] || '')
const badgeSrc = computed(() => {
  const tier = BADGE_TIER[reaction.value]
  return tier ? `/static/companion/combo-badge-${tier}.webp` : ''
})
const face = computed(() => {
  if (reaction.value === 'wrong' || reaction.value === 'soothe') return 'low'
  if (reaction.value === 'combo20') return 'happy'
  return companionFace(props.mood)
})
// 三态用独立表情图；其余沿用原挂件头像
const faceSrc = computed(() => {
  if (reaction.value === 'correct') return '/static/companion/face-correct.webp'
  if (reaction.value === 'wrong' || reaction.value === 'soothe') return '/static/companion/face-soothe.webp'
  if (reaction.value === 'stuck') return '/static/companion/face-stuck.webp'
  return `/static/companion/guide-${face.value}.webp`
})
const mascotClass = computed(() => ({
  'is-wrong': reaction.value === 'wrong',
  'is-soothe': reaction.value === 'soothe',
  'is-combo5': reaction.value === 'combo5',
  'is-combo10': reaction.value === 'combo10',
  'is-combo20': reaction.value === 'combo20',
  'is-stuck': reaction.value === 'stuck',
  'is-idle': idle.value
}))

const stopIdle = () => {
  if (idleTimer) clearTimeout(idleTimer)
  if (idleOffTimer) clearTimeout(idleOffTimer)
  idleTimer = null
  idleOffTimer = null
  idle.value = false
}

// 待机：停 8 秒无任何反应做一次侧头，结束后重新计时
const scheduleIdle = () => {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = setTimeout(() => {
    idleTimer = null
    if (reaction.value) return scheduleIdle()
    idle.value = true
    idleOffTimer = setTimeout(() => {
      idleOffTimer = null
      idle.value = false
      scheduleIdle()
    }, IDLE_MS)
  }, IDLE_DELAY)
}

function react(type) {
  if (!REACTION_MS[type]) return
  stopIdle()
  reaction.value = type
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    // 答错后补一次回正点头，避免一直低着头
    if (type === 'wrong') {
      reaction.value = 'soothe'
      timer = setTimeout(() => {
        reaction.value = ''
        timer = null
        scheduleIdle()
      }, REACTION_MS.soothe)
      return
    }
    reaction.value = ''
    timer = null
    scheduleIdle()
  }, REACTION_MS[type])
}

onMounted(scheduleIdle)

onUnmounted(() => {
  if (timer) clearTimeout(timer)
  stopIdle()
})

defineExpose({ react })
</script>

<style scoped>
.companion-mascot {
  position: relative;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  transition: transform 0.12s ease;
}
.companion-mascot.is-wrong {
  transform: rotate(-8deg) translateY(1px);
}
.companion-mascot.is-soothe {
  animation: mascot-soothe 600ms ease-in-out;
}
.companion-mascot.is-idle {
  animation: mascot-idle 1.8s ease-in-out;
}
.companion-mascot.is-combo5 {
  animation: mascot-hop 900ms ease-out;
}
.companion-mascot.is-combo10 {
  animation: mascot-wiggle 1000ms ease-in-out;
}
.companion-mascot.is-combo20 {
  animation: mascot-jump 1200ms ease-out;
}
.companion-mascot.is-stuck {
  animation: mascot-nudge 1600ms ease-in-out;
}
.mascot-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #f6f1e8;
  box-shadow: inset 0 0 0 1px rgba(35, 34, 31, 0.08);
  animation: mascot-breathe 2s ease-in-out infinite;
}
/* 环与飘字都绝对定位，不参与布局，全部穿透点击 */
.mascot-ring {
  position: absolute;
  left: 0;
  top: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 2px solid transparent;
  box-sizing: border-box;
  pointer-events: none;
}
.ring-correct {
  border-color: #34d399;
  animation: mascot-ring-out 300ms ease-out forwards;
}
.ring-wrong {
  border-color: #ef4444;
  animation: mascot-ring-out 400ms ease-out forwards;
}
.ring-combo5 {
  border-color: #f59e0b;
  animation: mascot-ring-out 600ms ease-out forwards;
}
.ring-combo10 {
  border-color: #f59e0b;
  animation: mascot-ring-out 800ms ease-out forwards;
}
.ring-combo20 {
  border-color: #8b5cf6;
  animation: mascot-ring-out 1000ms ease-out forwards;
}
.ring-stuck {
  border-color: #f59e0b;
  animation: mascot-ring-pulse 1600ms ease-in-out;
}
.mascot-float {
  position: absolute;
  left: 50%;
  bottom: 100%;
  margin-bottom: 2px;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
}
.mascot-heart {
  color: #e8567a;
  font-weight: bold;
  animation: mascot-rise 300ms ease-out forwards;
}
.mascot-badge {
  position: absolute;
  left: 50%;
  bottom: 100%;
  width: 22px;
  height: 22px;
  /* 挂件右侧会顶出视口（x 327+32+4+22>375），改为整体上移到连击横幅之上 */
  margin-bottom: 14px;
  transform: translateX(-50%);
  pointer-events: none;
  animation: mascot-pop 600ms ease-out forwards;
}

@keyframes mascot-breathe {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.06);
  }
}
@keyframes mascot-ring-out {
  0% {
    opacity: 0.9;
    transform: scale(0.85);
  }
  100% {
    opacity: 0;
    transform: scale(1.6);
  }
}
@keyframes mascot-ring-pulse {
  0%,
  100% {
    opacity: 0;
    transform: scale(0.9);
  }
  50% {
    opacity: 0.9;
    transform: scale(1.35);
  }
}
@keyframes mascot-soothe {
  0% {
    transform: rotate(-6deg) translateY(1px);
  }
  55% {
    transform: rotate(2deg) translateY(-1px);
  }
  100% {
    transform: rotate(0) translateY(0);
  }
}
@keyframes mascot-idle {
  0%,
  100% {
    transform: rotate(0);
  }
  25% {
    transform: rotate(-7deg) translateX(1px);
  }
  70% {
    transform: rotate(-5deg) translateX(1px);
  }
}
@keyframes mascot-hop {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  35% {
    transform: translateY(-5px) scale(1.12);
  }
  65% {
    transform: translateY(0) scale(0.98);
  }
}
@keyframes mascot-wiggle {
  0%,
  100% {
    transform: rotate(0) scale(1);
  }
  20% {
    transform: rotate(-8deg) scale(1.1);
  }
  50% {
    transform: rotate(8deg) scale(1.1);
  }
  80% {
    transform: rotate(-4deg) scale(1.04);
  }
}
@keyframes mascot-jump {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  18% {
    transform: translateY(-7px) scale(1.16);
  }
  38% {
    transform: translateY(0) scale(0.96);
  }
  58% {
    transform: translateY(-5px) scale(1.1);
  }
  78% {
    transform: translateY(0) scale(0.98);
  }
}
@keyframes mascot-nudge {
  0%,
  100% {
    transform: translateY(0);
  }
  30% {
    transform: translateY(-2px) rotate(-3deg);
  }
  60% {
    transform: translateY(-1px) rotate(2deg);
  }
}
@keyframes mascot-rise {
  from {
    opacity: 0;
    transform: translate(-50%, 4px);
  }
  30% {
    opacity: 1;
  }
  to {
    opacity: 0;
    transform: translate(-50%, -12px);
  }
}
@keyframes mascot-pop {
  0% {
    opacity: 0;
    transform: translate(-50%, 2px) scale(0.7);
  }
  40% {
    opacity: 1;
    transform: translate(-50%, -4px) scale(1.1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -10px) scale(1);
  }
}

/* 系统开启减少动效：全部停用，直接呈现终态（表情与头像静态） */
@media (prefers-reduced-motion: reduce) {
  .companion-mascot {
    transition: none;
    animation: none !important;
  }
  .companion-mascot.is-wrong {
    transform: none;
  }
  .mascot-avatar {
    animation: none !important;
  }
  .mascot-ring {
    display: none;
  }
  .mascot-heart,
  .mascot-badge {
    animation: none !important;
    opacity: 1;
  }
}
</style>
