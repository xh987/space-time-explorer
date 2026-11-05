<!-- 升级弹窗组件 - 当前预留，供未来等级提升弹窗使用 -->
<template>
  <view class="level-up-overlay" v-if="visible" :style="{ zIndex: Z_INDEX.LEVEL_UP }">
    <view class="level-up-bg" @tap="close">
      <view class="level-up-card" @tap.stop>
        <view class="sparkle-container">
          <view class="sparkle s1"></view>
          <view class="sparkle s2"></view>
          <view class="sparkle s3"></view>
          <view class="sparkle s4"></view>
        </view>
        <text class="level-up-label">LEVEL UP!</text>
        <text class="level-up-number">Lv.{{ newLevel }}</text>
        <text class="level-up-message">{{ message }}</text>
        <view class="level-up-rewards">
          <view class="reward-item" v-if="coinsReward > 0">
            <view class="app-icon icon-coin reward-icon"></view>
            <text class="reward-text">+{{ coinsReward }} 金币</text>
          </view>
        </view>
        <button class="level-up-btn" @tap="close">继续探险</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { Z_INDEX } from '../utils/constants'

const props = defineProps({
  visible: { type: Boolean, default: false },
  newLevel: { type: Number, default: 1 },
  coinsReward: { type: Number, default: 0 }
})

const emit = defineEmits(['close'])

const message = computed(() => {
  const level = props.newLevel
  if (level >= 20) return '传说级探险家!'
  if (level >= 15) return '资深历史学者!'
  if (level >= 10) return '知识达人!'
  if (level >= 5) return '时空旅者!'
  return '时空学徒!'
})

const close = () => { emit('close') }
</script>

<style scoped>
.level-up-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; }
.level-up-bg {
  position: absolute; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.8);
  display: flex; align-items: center; justify-content: center;
}
.level-up-card {
  width: 560rpx; background: linear-gradient(135deg, #1a1a2e, #16213e);
  border-radius: 24rpx; padding: 48rpx 32rpx; text-align: center;
  position: relative; overflow: hidden;
  border: 2rpx solid rgba(255,215,0,0.3);
  animation: levelUpAppear 0.8s ease;
}
@keyframes levelUpAppear { 0% { transform: scale(0) rotate(-10deg); opacity: 0; } 60% { transform: scale(1.1) rotate(2deg); } 100% { transform: scale(1) rotate(0); opacity: 1; } }

.sparkle-container { position: absolute; top: 0; left: 0; right: 0; bottom: 0; pointer-events: none; }
.sparkle {
  position: absolute; width: 8rpx; height: 8rpx;
  background: #ffd700; border-radius: 50%;
  animation: sparkle 1.5s ease infinite;
}
.s1 { top: 20%; left: 10%; animation-delay: 0s; }
.s2 { top: 30%; right: 15%; animation-delay: 0.3s; }
.s3 { bottom: 30%; left: 20%; animation-delay: 0.6s; }
.s4 { bottom: 20%; right: 10%; animation-delay: 0.9s; }
@keyframes sparkle { 0%, 100% { opacity: 0; transform: scale(0); } 50% { opacity: 1; transform: scale(1.5); } }

.level-up-label {
  font-size: 20rpx; color: #ffd700; font-weight: bold;
  letter-spacing: 4rpx; margin-bottom: 16rpx; display: block; position: relative;
}
.level-up-number {
  font-size: 72rpx; font-weight: bold; color: white;
  text-shadow: 0 0 30rpx rgba(255,215,0,0.5);
  margin-bottom: 16rpx; display: block; position: relative;
}
.level-up-message {
  font-size: 18rpx; color: rgba(255,255,255,0.8);
  margin-bottom: 24rpx; display: block; position: relative;
}
.level-up-rewards { margin-bottom: 24rpx; position: relative; }
.reward-item { display: flex; align-items: center; justify-content: center; gap: 8rpx; }
.reward-icon { width: 24rpx; height: 24rpx; color: #ffd700; }
.reward-text { font-size: 16rpx; color: #ffd700; font-weight: bold; }
.level-up-btn {
  width: 100%; padding: 16rpx; background: linear-gradient(135deg, #ffd700, #ffaa00);
  color: #1a1a2e; border-radius: 24rpx; font-size: 16rpx; font-weight: bold; border: none;
  position: relative;
}
</style>
