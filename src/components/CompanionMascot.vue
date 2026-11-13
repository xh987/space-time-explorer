<template>
  <view class="companion-mascot" :class="mascotClass">
    <!-- 反馈环：绝对定位叠在头像下，不占位、不接收点击 -->
    <view v-if="ringType" class="mascot-ring" :class="'ring-' + ringType"></view>
    <PartnerAvatar v-if="hasLook" :w="56" :h="80" view="head" :mood="mascotMood" />
    <image v-else class="mascot-avatar" :src="faceSrc" mode="aspectFit" />
    <text v-if="reaction === 'correct'" class="mascot-float mascot-heart">❤+1</text>
    <image v-else-if="badgeSrc" class="mascot-badge" :src="badgeSrc" mode="aspectFit" />
  </view>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { companionFace } from '../utils/companion'
import { lookHasLayers } from '../utils/partnerCatalog'
import { useUserStore } from '../stores/user'
import PartnerAvatar from './PartnerAvatar.vue'

const props = defineProps({
  mood: { type: Number, default: 60 },
  combo: { type: Number, default: 0 }
})

// 状态时长：答对 600 / 答错 600 + 安抚 900 / 连对三档 / 卡住 2400
// 一律比台词短，保证「动作在前、文字在后」，动作看得完
const REACTION_MS = {
  correct: 600,
  wrong: 600,
  soothe: 900,
  combo5: 1200,
  combo10: 1300,
  combo20: 1500,
  stuck: 2400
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
const store = useUserStore()
const hasLook = computed(() => lookHasLayers(store.companionOutfits && store.companionOutfits.layers))
// 分层形象的表情跟随答题反馈；未穿分层时仍走原表情图
const mascotMood = computed(() => {
  if (reaction.value === 'wrong' || reaction.value === 'soothe') return 20
  if (reaction.value === 'correct' || reaction.value === 'combo20') return 90
  return props.mood
})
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
  'is-correct': reaction.value === 'correct',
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
  width: 56px;
  height: 80px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  transition: transform 0.12s ease;
}
.companion-mascot.is-correct {
  animation: mascot-pop-up 600ms ease-out;
}
.companion-mascot.is-wrong {
  animation: mascot-shake 600ms ease-in-out;
}
.companion-mascot.is-soothe {
  animation: mascot-soothe 900ms ease-in-out;
}
.companion-mascot.is-idle {
  animation: mascot-idle 1.8s ease-in-out;
}
.companion-mascot.is-combo5 {
  animation: mascot-hop 1200ms ease-out;
}
.companion-mascot.is-combo10 {
  animation: mascot-wiggle 1300ms ease-in-out;
}
.companion-mascot.is-combo20 {
  animation: mascot-jump 1500ms ease-out;
}
.companion-mascot.is-stuck {
  animation: mascot-nudge 2400ms ease-in-out;
}
.mascot-avatar {
  width: 40px;
  height: 40px;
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
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 3px solid transparent;
  box-sizing: border-box;
  pointer-events: none;
}
.ring-correct {
  border-color: #34d399;
  animation: mascot-ring-out 600ms ease-out forwards;
}
.ring-wrong {
  border-color: #ef4444;
  animation: mascot-ring-out 700ms ease-out forwards;
}
.ring-combo5 {
  border-color: #f59e0b;
  animation: mascot-ring-out 900ms ease-out forwards;
}
.ring-combo10 {
  border-color: #f59e0b;
  animation: mascot-ring-out 1100ms ease-out forwards;
}
.ring-combo20 {
  border-color: #8b5cf6;
  animation: mascot-ring-out 1300ms ease-out forwards;
}
.ring-stuck {
  border-color: #f59e0b;
  animation: mascot-ring-pulse 2400ms ease-in-out;
}
/* 飘字挂在挂件左侧（上方已贴着视口/导航，不能再往上飘） */
.mascot-float {
  position: absolute;
  right: 100%;
  top: 50%;
  margin-right: 2px;
  font-size: 16px;
  line-height: 1;
  white-space: nowrap;
  transform: translate(0, -50%);
  pointer-events: none;
}
.mascot-heart {
  color: #e8567a;
  font-weight: bold;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.9);
  animation: mascot-rise 700ms ease-out forwards;
}
/* 连击徽章别在挂件右上角，整枚留在视口与导航带内 */
.mascot-badge {
  position: absolute;
  right: -8px;
  top: 0;
  width: 24px;
  height: 24px;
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
    transform: scale(0.8);
  }
  100% {
    opacity: 0;
    transform: scale(1.7);
  }
}
@keyframes mascot-ring-pulse {
  0%,
  100% {
    opacity: 0;
    transform: scale(0.85);
  }
  45% {
    opacity: 0.95;
    transform: scale(1.45);
  }
}
/* 挂件钉在导航带里，上下只有 2px 余量：动效走缩放/旋转，不做大幅位移 */
@keyframes mascot-pop-up {
  0% {
    transform: scale(1);
  }
  28% {
    transform: scale(1.2);
  }
  62% {
    transform: scale(0.94);
  }
  100% {
    transform: scale(1);
  }
}
@keyframes mascot-shake {
  0%,
  100% {
    transform: rotate(0) scale(1);
  }
  15% {
    transform: rotate(-12deg) scale(0.92);
  }
  40% {
    transform: rotate(9deg) scale(0.95);
  }
  65% {
    transform: rotate(-6deg) scale(0.97);
  }
  85% {
    transform: rotate(3deg) scale(0.99);
  }
}
@keyframes mascot-soothe {
  0% {
    transform: rotate(-8deg) scale(0.96);
  }
  55% {
    transform: rotate(3deg) scale(1.02);
  }
  100% {
    transform: rotate(0) scale(1);
  }
}
@keyframes mascot-idle {
  0%,
  100% {
    transform: rotate(0);
  }
  25% {
    transform: rotate(-9deg) translateX(2px);
  }
  70% {
    transform: rotate(-6deg) translateX(2px);
  }
}
@keyframes mascot-hop {
  0%,
  100% {
    transform: scale(1) rotate(0);
  }
  25% {
    transform: scale(1.24) rotate(-8deg);
  }
  55% {
    transform: scale(0.94) rotate(3deg);
  }
  78% {
    transform: scale(1.1) rotate(-2deg);
  }
}
@keyframes mascot-wiggle {
  0%,
  100% {
    transform: rotate(0) scale(1);
  }
  20% {
    transform: rotate(-13deg) scale(1.16);
  }
  50% {
    transform: rotate(13deg) scale(1.16);
  }
  80% {
    transform: rotate(-6deg) scale(1.06);
  }
}
@keyframes mascot-jump {
  0%,
  100% {
    transform: scale(1);
  }
  16% {
    transform: scale(1.28);
  }
  36% {
    transform: scale(0.92);
  }
  56% {
    transform: scale(1.2);
  }
  78% {
    transform: scale(0.97);
  }
}
@keyframes mascot-nudge {
  0%,
  100% {
    transform: rotate(0) scale(1);
  }
  25% {
    transform: rotate(-7deg) scale(1.04);
  }
  50% {
    transform: rotate(7deg) scale(1.04);
  }
  75% {
    transform: rotate(-3deg) scale(1.02);
  }
}
@keyframes mascot-rise {
  from {
    opacity: 0;
    transform: translate(6px, -50%) scale(0.8);
  }
  30% {
    opacity: 1;
    transform: translate(-2px, -60%) scale(1.15);
  }
  to {
    opacity: 0;
    transform: translate(-18px, -80%) scale(1);
  }
}
@keyframes mascot-pop {
  0% {
    opacity: 0;
    transform: scale(0.5);
  }
  45% {
    opacity: 1;
    transform: scale(1.1);
  }
  100% {
    opacity: 1;
    transform: scale(1);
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
  .companion-mascot.is-correct {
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
