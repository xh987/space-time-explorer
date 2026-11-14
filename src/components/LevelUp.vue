<!-- 升级提示：结算发奖后等级提升时弹一次，可点掉，不遮挡底部操作按钮 -->
<template>
  <view class="level-up-overlay" v-if="visible">
    <view class="level-up-card" @tap="close">
      <view class="sparkle-container">
        <view class="sparkle s1"></view>
        <view class="sparkle s2"></view>
        <view class="sparkle s3"></view>
        <view class="sparkle s4"></view>
      </view>
      <text class="level-up-label">LEVEL UP!</text>
      <text class="level-up-number">Lv.{{ newLevel }}</text>
      <text class="level-up-message">{{ message }}</text>
      <view class="level-up-rewards" v-if="unlocked">
        <view class="reward-item">
          <text class="reward-text">🏅 解锁 {{ unlocked }}</text>
        </view>
      </view>
      <view class="level-up-rewards" v-if="coinsReward > 0">
        <view class="reward-item">
          <view class="app-icon icon-coin reward-icon"></view>
          <text class="reward-text">+{{ coinsReward }} 金币</text>
        </view>
      </view>
      <button class="level-up-btn" @tap.stop="close">继续探险</button>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { MAX_LEVEL, LEVEL_TITLES, LEVEL_FRAMES, getLevelTitle } from '../utils/levelIdentity'

const props = defineProps({
  visible: { type: Boolean, default: false },
  newLevel: { type: Number, default: 1 },
  coinsReward: { type: Number, default: 0 }
})

const emit = defineEmits(['close'])

// 等级称号与头像框统一取自 levelIdentity，避免弹层文案和称号卡两套说法
const message = computed(() => {
  if (props.newLevel >= MAX_LEVEL) return '时空见证者 · 已满级'
  return `称号升级为「${getLevelTitle(props.newLevel).name}」`
})

// 只在正好踩中档位的那一级提示，不重复播报
const unlocked = computed(() => {
  const title = LEVEL_TITLES.find((item) => item.level === props.newLevel)
  const frame = LEVEL_FRAMES.find((item) => item.level === props.newLevel)
  return [title ? `称号「${title.name}」` : '', frame ? `头像框「${frame.name}」` : '']
    .filter(Boolean)
    .join(' · ')
})

const close = () => { emit('close') }
</script>

<style scoped>
/* 层级低于底部操作栏（900），浮层本身不接收点击，卡片上方区域不遮挡按钮 */
.level-up-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  z-index: 850;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 18vh;
  pointer-events: none;
}
.level-up-card {
  width: 560rpx;
  max-width: 92vw;
  max-height: calc(100 * var(--vh1) - 24rpx);
  overflow-y: auto;
  background: linear-gradient(135deg, #1a1a2e, #16213e);
  border-radius: 24rpx;
  padding: 48rpx 32rpx;
  text-align: center;
  position: relative;
  overflow: hidden;
  border: 2rpx solid rgba(255,215,0,0.3);
  pointer-events: auto;
  animation: level-up-pop 240ms ease-out both;
}

.sparkle-container { position: absolute; top: 0; left: 0; right: 0; bottom: 0; pointer-events: none; }
.sparkle {
  position: absolute; width: 8rpx; height: 8rpx;
  background: #ffd700; border-radius: 50%;
  opacity: 0;
  animation: level-up-sparkle 900ms ease-out both;
}
.s1 { top: 20%; left: 10%; animation-delay: 100ms; }
.s2 { top: 30%; right: 15%; animation-delay: 220ms; }
.s3 { bottom: 30%; left: 20%; animation-delay: 340ms; }
.s4 { bottom: 20%; right: 10%; animation-delay: 460ms; }

@keyframes level-up-pop {
  0% { transform: scale(0.92); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes level-up-sparkle {
  0% { opacity: 0; transform: scale(0); }
  35% { opacity: 1; transform: scale(1.4); }
  100% { opacity: 0; transform: scale(0.6); }
}

.level-up-label {
  font-size: 12px; color: #ffd700; font-weight: bold;
  letter-spacing: 4rpx; margin-bottom: 16rpx; display: block; position: relative;
}
.level-up-number {
  font-size: 72rpx; font-weight: bold; color: white;
  text-shadow: 0 0 30rpx rgba(255,215,0,0.5);
  margin-bottom: 16rpx; display: block; position: relative;
}
.level-up-message {
  font-size: 12px; color: rgba(255,255,255,0.8);
  margin-bottom: 24rpx; display: block; position: relative;
}
.level-up-rewards { margin-bottom: 24rpx; position: relative; }
.reward-item { display: flex; align-items: center; justify-content: center; gap: 8rpx; }
.reward-icon { width: 24rpx; height: 24rpx; color: #ffd700; }
.reward-text { font-size: 12px; color: #ffd700; font-weight: bold; }
.level-up-btn {
  width: 100%; min-height: 44px; padding: 0 16px; background: linear-gradient(135deg, #ffd700, #ffaa00);
  display: flex; align-items: center; justify-content: center;
  color: #1a1a2e; border-radius: 24rpx; font-size: 14px; font-weight: bold; border: none;
  box-sizing: border-box;
  position: relative;
}

/* 系统开启减少动效：卡片直接呈现终态，光点不展示 */
@media (prefers-reduced-motion: reduce) {
  .level-up-card { animation: none !important; }
  .sparkle-container { display: none !important; }
}
/* 横屏（画布高 390）：顶部留白收窄，卡片限高可滚动 */
@media screen and (orientation: landscape) and (max-height: 500px) {
  .level-up-overlay {
    align-items: center;
    padding: 12rpx 0;
    overflow-y: auto;
  }
}
</style>
