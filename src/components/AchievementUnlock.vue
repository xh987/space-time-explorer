<template>
  <view v-if="visible" class="achievement-modal" @tap="onMaskTap">
    <view class="achievement-content" @tap.stop>
      <!-- 光效背景 -->
      <view class="glow-bg" :style="{ background: glowColor }"></view>

      <!-- 成就图标 -->
      <view class="icon-wrapper" :style="{ borderColor: rarityColor }">
        <text class="achievement-icon">{{ achievement.icon }}</text>
      </view>

      <!-- 成就信息 -->
      <text class="unlock-title">🎉 成就解锁</text>
      <text class="achievement-name">{{ achievement.name }}</text>
      <text class="achievement-desc">{{ achievement.description }}</text>
      <text class="rarity-badge" :style="{ background: rarityBg, color: rarityColor }">
        {{ rarityName }}
      </text>

      <!-- 统计信息 -->
      <view class="stats-row">
        <view class="stat-box">
          <text class="stat-num">{{ totalAchievements }}</text>
          <text class="stat-label">已获得成就</text>
        </view>
        <view class="stat-divider"></view>
        <view class="stat-box">
          <text class="stat-num">{{ achievements.length }}</text>
          <text class="stat-label">总成就数</text>
        </view>
      </view>

      <!-- 操作按钮 -->
      <view class="action-btns">
        <view class="btn-share" @tap="onShare">
          <text class="btn-icon">📤</text>
          <text class="btn-text">分享成就</text>
        </view>
        <view class="btn-continue" @tap="onClose">
          <text class="btn-text">继续探索</text>
        </view>
      </view>
    </view>

    <!-- Canvas（隐藏，用于生成分享图片） -->
    <canvas
      canvas-id="achievementShareCanvas"
      id="achievementShareCanvas"
      style="position: fixed; left: -9999px; top: -9999px; width: 750px; height: 1000px;"
    ></canvas>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { achievements as allAchievements, rarityConfig } from '../utils/achievements'
import { showShareActionSheet } from '../utils/shareHelper'

const props = defineProps({
  visible: { type: Boolean, default: false },
  achievementId: { type: String, default: '' },
  achievements: { type: Array, default: () => [] },
  nickname: { type: String, default: '时空探险家' },
  level: { type: Number, default: 1 },
  accuracy: { type: Number, default: 0 }
})

const emit = defineEmits(['close'])

const achievement = computed(() => {
  return allAchievements.find(a => a.id === props.achievementId) || {
    id: '',
    name: '未知成就',
    description: '',
    icon: '❓',
    rarity: 'common'
  }
})

const rarityColor = computed(() => {
  return rarityConfig[achievement.value.rarity]?.color || '#95a5a6'
})

const rarityBg = computed(() => {
  return rarityConfig[achievement.value.rarity]?.bg || '#ecf0f1'
})

const rarityName = computed(() => {
  return rarityConfig[achievement.value.rarity]?.name || '普通'
})

const glowColor = computed(() => {
  const colors = {
    common: 'radial-gradient(circle, rgba(149,165,166,0.3) 0%, transparent 70%)',
    rare: 'radial-gradient(circle, rgba(52,152,219,0.3) 0%, transparent 70%)',
    epic: 'radial-gradient(circle, rgba(155,89,182,0.3) 0%, transparent 70%)',
    legendary: 'radial-gradient(circle, rgba(243,156,18,0.3) 0%, transparent 70%)'
  }
  return colors[achievement.value.rarity] || colors.common
})

const totalAchievements = computed(() => {
  return props.achievements.length
})

function onMaskTap() {
  // 点击蒙层不关闭，防止误触
}

function onClose() {
  emit('close')
}

async function onShare() {
  await showShareActionSheet({
    nickname: props.nickname,
    achievementName: achievement.value.name,
    achievementDesc: achievement.value.description,
    achievementIcon: achievement.value.icon,
    rarity: achievement.value.rarity,
    level: props.level,
    totalAchievements: totalAchievements.value,
    accuracy: props.accuracy
  })
}
</script>

<style scoped>
.achievement-modal {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.achievement-content {
  position: relative;
  width: 80%;
  max-width: 600rpx;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  border-radius: 32rpx;
  padding: 60rpx 40rpx;
  text-align: center;
  border: 2rpx solid rgba(255,255,255,0.1);
  animation: slideUp 0.4s ease;
}

@keyframes slideUp {
  from { transform: translateY(50rpx); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

.glow-bg {
  position: absolute;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  width: 400rpx; height: 400rpx;
  border-radius: 50%;
  pointer-events: none;
}

.icon-wrapper {
  position: relative;
  width: 160rpx; height: 160rpx;
  margin: 0 auto 32rpx;
  border-radius: 50%;
  border: 4rpx solid;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255,255,255,0.05);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
}

.achievement-icon {
  font-size: 80rpx;
}

.unlock-title {
  font-size: 32rpx;
  color: #f39c12;
  display: block;
  margin-bottom: 16rpx;
}

.achievement-name {
  font-size: 44rpx;
  font-weight: bold;
  color: #ffffff;
  display: block;
  margin-bottom: 12rpx;
}

.achievement-desc {
  font-size: 26rpx;
  color: #aaaaaa;
  display: block;
  margin-bottom: 16rpx;
}

.rarity-badge {
  display: inline-block;
  padding: 8rpx 24rpx;
  border-radius: 24rpx;
  font-size: 24rpx;
  margin-bottom: 32rpx;
}

.stats-row {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 40rpx;
}

.stat-box {
  flex: 1;
  text-align: center;
}

.stat-num {
  font-size: 40rpx;
  font-weight: bold;
  color: #ffffff;
  display: block;
}

.stat-label {
  font-size: 22rpx;
  color: #888888;
  margin-top: 8rpx;
  display: block;
}

.stat-divider {
  width: 2rpx;
  height: 60rpx;
  background: rgba(255,255,255,0.2);
}

.action-btns {
  display: flex;
  gap: 20rpx;
}

.btn-share {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 24rpx;
  border-radius: 16rpx;
}

.btn-continue {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255,255,255,0.1);
  padding: 24rpx;
  border-radius: 16rpx;
  border: 2rpx solid rgba(255,255,255,0.2);
}

.btn-icon {
  font-size: 32rpx;
}

.btn-text {
  font-size: 28rpx;
  color: #ffffff;
}
</style>
