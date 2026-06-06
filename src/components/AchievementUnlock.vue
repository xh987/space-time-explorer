<template>
  <view class="achievement-unlock" v-if="visible">
    <view class="unlock-overlay" @tap="close">
      <view class="unlock-card" @tap.stop>
        <view class="unlock-glow"></view>
        <text class="unlock-label">🏆 成就解锁!</text>
        <text class="unlock-icon">{{ achievement.icon }}</text>
        <text class="unlock-name" :style="{ color: rarityColor }">{{ achievement.name }}</text>
        <text class="unlock-desc">{{ achievement.description }}</text>
        <view class="unlock-rarity" :style="{ background: rarityBg, color: rarityColor }">
          {{ rarityName }}
        </view>
        <button class="unlock-btn" @tap="close">太棒了!</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { rarityConfig } from '../utils/achievements'

const props = defineProps({
  visible: { type: Boolean, default: false },
  achievement: { type: Object, default: () => ({}) }
})

const emit = defineEmits(['close'])

const rarity = computed(() => props.achievement.rarity || 'common')
const rarityColor = computed(() => rarityConfig[rarity.value]?.color || '#999')
const rarityBg = computed(() => rarityConfig[rarity.value]?.bg || '#f0f0f0')
const rarityName = computed(() => rarityConfig[rarity.value]?.name || '普通')

const close = () => { emit('close') }
</script>

<style scoped>
.achievement-unlock { position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 9999; }
.unlock-overlay {
  position: absolute; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.7);
  display: flex; align-items: center; justify-content: center;
}
.unlock-card {
  width: 560rpx; background: white; border-radius: 24rpx;
  padding: 40rpx 32rpx; text-align: center; position: relative; overflow: hidden;
  animation: unlockBounce 0.6s ease;
}
.unlock-glow {
  position: absolute; top: -50%; left: -50%; width: 200%; height: 200%;
  background: radial-gradient(circle, rgba(255,215,0,0.2) 0%, transparent 60%);
  animation: glowPulse 2s ease infinite;
}
@keyframes unlockBounce { 0% { transform: scale(0.3); opacity: 0; } 50% { transform: scale(1.1); } 100% { transform: scale(1); opacity: 1; } }
@keyframes glowPulse { 0%, 100% { opacity: 0.5; transform: scale(1); } 50% { opacity: 1; transform: scale(1.1); } }

.unlock-label { font-size: 16rpx; color: #999; margin-bottom: 16rpx; display: block; position: relative; }
.unlock-icon { font-size: 80rpx; display: block; margin-bottom: 16rpx; position: relative; }
.unlock-name { font-size: 24rpx; font-weight: bold; margin-bottom: 8rpx; display: block; position: relative; }
.unlock-desc { font-size: 14rpx; color: #666; margin-bottom: 16rpx; display: block; position: relative; }
.unlock-rarity {
  display: inline-block; padding: 4rpx 16rpx; border-radius: 16rpx;
  font-size: 13rpx; font-weight: bold; margin-bottom: 24rpx; position: relative;
}
.unlock-btn {
  width: 100%; padding: 16rpx; background: linear-gradient(135deg, #667eea, #764ba2);
  color: white; border-radius: 24rpx; font-size: 16rpx; font-weight: bold; border: none;
  position: relative;
}
</style>
