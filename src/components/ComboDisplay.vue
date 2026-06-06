<template>
  <view class="combo-display" v-if="combo > 1" :class="comboClass">
    <view class="combo-bg"></view>
    <view class="combo-content">
      <text class="combo-count">{{ combo }}</text>
      <text class="combo-text">{{ comboText }}</text>
      <text v-if="combo >= 5" class="combo-effect">{{ comboEmoji }}</text>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  combo: { type: Number, default: 0 }
})

const comboClass = computed(() => {
  if (props.combo >= 20) return 'combo-legend'
  if (props.combo >= 15) return 'combo-crown'
  if (props.combo >= 10) return 'combo-lightning'
  if (props.combo >= 5) return 'combo-fire'
  return ''
})

const comboText = computed(() => {
  if (props.combo >= 20) return '传说!'
  if (props.combo >= 15) return '神级!'
  if (props.combo >= 10) return '超神!'
  if (props.combo >= 5) return '很棒!'
  return '连击!'
})

const comboEmoji = computed(() => {
  if (props.combo >= 20) return '🌟'
  if (props.combo >= 15) return '👑'
  if (props.combo >= 10) return '⚡'
  if (props.combo >= 5) return '🔥'
  return '✨'
})
</script>

<style scoped>
.combo-display {
  position: relative; display: flex; align-items: center;
  justify-content: center; gap: 8rpx; padding: 12rpx;
  background: linear-gradient(135deg, #FF9F43, #F9CA24);
  color: white; font-weight: bold; overflow: hidden;
}
.combo-bg { position: absolute; top: 0; left: 0; right: 0; bottom: 0; opacity: 0; }
.combo-content { position: relative; z-index: 1; display: flex; align-items: center; gap: 8rpx; }
.combo-count { font-size: 32rpx; }
.combo-text { font-size: 18rpx; }
.combo-effect { font-size: 24rpx; animation: fire 0.3s ease infinite alternate; }

.combo-fire { background: linear-gradient(135deg, #e74c3c, #c0392b); }
.combo-fire .combo-bg { background: radial-gradient(circle, rgba(255,100,0,0.3) 0%, transparent 70%); animation: fire-pulse 0.5s ease infinite alternate; }
.combo-lightning { background: linear-gradient(135deg, #9b59b6, #8e44ad); }
.combo-lightning .combo-bg { background: radial-gradient(circle, rgba(155,89,182,0.4) 0%, transparent 70%); animation: lightning-flash 0.3s ease infinite; }
.combo-crown { background: linear-gradient(135deg, #f39c12, #d68910); }
.combo-crown .combo-bg { background: radial-gradient(circle, rgba(243,156,18,0.4) 0%, transparent 70%); animation: crown-glow 0.8s ease infinite alternate; }
.combo-legend { background: linear-gradient(135deg, #1abc9c, #16a085); }
.combo-legend .combo-bg { background: radial-gradient(circle, rgba(26,188,156,0.5) 0%, transparent 70%); animation: legend-shine 1s ease infinite alternate; }

@keyframes fire { from { transform: scale(1) rotate(-5deg); } to { transform: scale(1.2) rotate(5deg); } }
@keyframes fire-pulse { from { opacity: 0.3; transform: scale(1); } to { opacity: 0.6; transform: scale(1.1); } }
@keyframes lightning-flash { 0%, 100% { opacity: 0.2; } 50% { opacity: 0.8; } }
@keyframes crown-glow { from { opacity: 0.3; } to { opacity: 0.7; } }
@keyframes legend-shine { from { opacity: 0.4; transform: scale(1); } to { opacity: 0.8; transform: scale(1.15); } }
</style>
