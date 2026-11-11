<!-- 成就解锁：队列驱动，逐个展示；浮层不遮挡底栏，点击按钮进入下一个 -->
<template>
  <view v-if="visible" class="achievement-overlay">
    <view class="achievement-card">
      <view class="glow-bg" :style="{ background: glowColor }"></view>
      <view class="queue-tip" v-if="total > 1">{{ index }} / {{ total }}</view>
      <view class="icon-wrapper" :style="{ borderColor: rarityColor }">
        <text class="achievement-icon">{{ achievement.icon }}</text>
      </view>
      <text class="unlock-title">成就解锁</text>
      <text class="achievement-name">{{ achievement.name }}</text>
      <text class="achievement-desc">{{ achievement.description }}</text>
      <text class="rarity-badge" :style="{ background: rarityBg, color: rarityColor }">{{ rarityName }}</text>
      <button class="continue-btn" @tap="onClose">{{ pendingCount > 0 ? '下一个' : '继续探索' }}</button>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch, onUnmounted } from 'vue'
import { achievements as allAchievements, rarityConfig } from '../utils/achievements'

const props = defineProps({
  // 待展示成就 id 列表，按传入顺序逐个播放
  queue: { type: Array, default: () => [] },
  // 更高优先级的浮层（升级提示）显示期间暂停
  paused: { type: Boolean, default: false }
})

const emit = defineEmits(['done'])

const pending = ref([])
const currentId = ref('')
const index = ref(0)
const total = ref(0)
const visible = ref(false)
const shown = new Set()
let nextTimer = 0

const achievement = computed(() => {
  return allAchievements.find(a => a.id === currentId.value) || {
    id: '', name: '未知成就', description: '', icon: '❓', rarity: 'common'
  }
})
const rarityColor = computed(() => rarityConfig[achievement.value.rarity]?.color || '#95a5a6')
const rarityBg = computed(() => rarityConfig[achievement.value.rarity]?.bg || '#ecf0f1')
const rarityName = computed(() => rarityConfig[achievement.value.rarity]?.name || '普通')
const glowColor = computed(() => {
  const colors = {
    common: 'radial-gradient(circle, rgba(149,165,166,0.3) 0%, transparent 70%)',
    rare: 'radial-gradient(circle, rgba(52,152,219,0.3) 0%, transparent 70%)',
    epic: 'radial-gradient(circle, rgba(155,89,182,0.3) 0%, transparent 70%)',
    legendary: 'radial-gradient(circle, rgba(243,156,18,0.3) 0%, transparent 70%)'
  }
  return colors[achievement.value.rarity] || colors.common
})
const pendingCount = computed(() => pending.value.length)

const tryStart = () => {
  if (props.paused || visible.value || !pending.value.length) return
  currentId.value = pending.value.shift()
  index.value = total.value - pending.value.length
  visible.value = true
}

const onClose = () => {
  visible.value = false
  if (pending.value.length) {
    nextTimer = setTimeout(tryStart, 120)
  } else {
    emit('done')
  }
}

watch(() => props.queue, (list) => {
  const fresh = (list || []).filter(id => id && !shown.has(id))
  if (!fresh.length) return
  fresh.forEach(id => shown.add(id))
  pending.value = fresh
  total.value = fresh.length
  index.value = 0
  tryStart()
}, { immediate: true })

watch(() => props.paused, (paused) => {
  if (!paused) tryStart()
})

onUnmounted(() => {
  if (nextTimer) {
    clearTimeout(nextTimer)
    nextTimer = 0
  }
})
</script>

<style scoped>
/* 层级与升级提示一致：低于底栏 900，浮层本身不接收点击，卡片位于上半屏 */
.achievement-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  z-index: 850;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 14vh;
  pointer-events: none;
}
.achievement-card {
  position: relative;
  width: 600rpx;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  border-radius: 32rpx;
  padding: 48rpx 40rpx;
  text-align: center;
  border: 2rpx solid rgba(255,255,255,0.1);
  overflow: hidden;
  pointer-events: auto;
  animation: ach-pop 260ms ease-out both;
}
.queue-tip {
  position: absolute; top: 16rpx; right: 24rpx;
  font-size: 22rpx; color: rgba(255,255,255,0.6);
}
.glow-bg {
  position: absolute; top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  width: 400rpx; height: 400rpx;
  border-radius: 50%;
  pointer-events: none;
  animation: ach-glow 1200ms ease-out both;
}
.icon-wrapper {
  position: relative;
  width: 160rpx; height: 160rpx;
  margin: 0 auto 28rpx;
  border-radius: 50%;
  border: 4rpx solid;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255,255,255,0.05);
}
.achievement-icon { font-size: 80rpx; }
.unlock-title {
  font-size: 30rpx; color: #f39c12;
  display: block; margin-bottom: 14rpx; position: relative;
}
.achievement-name {
  font-size: 42rpx; font-weight: bold; color: #ffffff;
  display: block; margin-bottom: 12rpx; position: relative;
}
.achievement-desc {
  font-size: 25rpx; color: #aaaaaa;
  display: block; margin-bottom: 18rpx; position: relative;
}
.rarity-badge {
  display: inline-block;
  padding: 8rpx 24rpx;
  border-radius: 24rpx;
  font-size: 23rpx;
  margin-bottom: 30rpx;
  position: relative;
}
.continue-btn {
  width: 100%; padding: 20rpx;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #ffffff; border-radius: 16rpx;
  font-size: 28rpx; font-weight: bold; border: none;
  position: relative;
}
@keyframes ach-pop {
  0% { transform: scale(0.94); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes ach-glow {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
  40% { opacity: 1; }
  100% { opacity: 0.6; transform: translate(-50%, -50%) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .achievement-card, .glow-bg { animation: none !important; }
}
</style>
