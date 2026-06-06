<template>
  <view class="card-collection-page">
    <!-- 顶部导航栏 -->
    <view class="nav-bar" :style="{ paddingTop: statusBarHeight + 'px', height: (statusBarHeight + 88) + 'px' }">
      <view class="nav-content">
        <view class="nav-back" @tap="goBack">
          <text class="back-icon">←</text>
        </view>
        <text class="nav-title"></text>
        <view class="nav-placeholder"></view>
      </view>
    </view>

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: (statusBarHeight + 88) + 'px' }"></view>

    <view class="collection-content">
      <!-- 收集进度 -->
      <view class="collection-header">
        <view class="header-card">
          <text class="header-title">知识图鉴</text>
          <text class="header-subtitle">通关章节解锁对应知识卡片</text>
          <view class="header-stats">
            <text class="count-num">{{ collectedCount }}</text>
            <text class="count-label">/ {{ totalCount }}</text>
          </view>
          <view class="progress-ring">
            <view class="progress-fill" :style="{ width: (collectedCount / totalCount * 100) + '%' }"></view>
          </view>
        </view>
      </view>

      <!-- 单元分组展示 -->
      <view v-for="unit in unitGroups" :key="unit.name" class="unit-section">
        <text class="unit-title">{{ unit.name }}</text>
        <view class="cards-grid">
          <view
            v-for="chapter in unit.chapters"
            :key="chapter"
            class="card-item"
            :class="{ unlocked: isUnlocked(chapter), locked: !isUnlocked(chapter) }"
            @tap="viewCard(chapter)"
          >
            <view v-if="!isUnlocked(chapter)" class="card-locked">
              <text class="card-lock-icon">🔒</text>
              <text class="card-chapter">{{ chapter }}</text>
              <text class="card-hint">通关解锁</text>
            </view>
            <view v-else class="card-unlocked">
              <text class="card-bg-icon">{{ getCardIcon(chapter) }}</text>
              <text class="card-chapter">{{ chapter }}</text>
              <text class="card-name">{{ knowledgeCards[chapter]?.title || '' }}</text>
              <text class="card-period">{{ knowledgeCards[chapter]?.period || '' }}</text>
              <text class="card-badge">✅</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 卡片详情弹窗 -->
      <view class="popup-mask" v-if="showDetail" @tap="showDetail = false">
        <view class="popup-bottom" @tap.stop>
          <scroll-view scroll-y class="detail-scroll">
            <view v-if="currentCard" class="card-detail">
              <view class="detail-header">
                <text class="detail-icon">{{ getCardIcon(currentChapter) }}</text>
                <view class="detail-title-area">
                  <text class="detail-title">{{ currentCard.title }}</text>
                  <text class="detail-period">{{ currentCard.period }}</text>
                </view>
              </view>
              <view class="detail-body">
                <view class="detail-section">
                  <text class="section-title">📌 核心知识点</text>
                  <view class="points-list">
                    <view v-for="(point, index) in currentCard.keyPoints" :key="index" class="point-item">
                      <text class="point-index">{{ index + 1 }}</text>
                      <text class="point-text">{{ point }}</text>
                    </view>
                  </view>
                </view>
                <view class="detail-section">
                  <text class="section-title">💡 知识总结</text>
                  <text class="summary-text">{{ currentCard.summary }}</text>
                </view>
              </view>
            </view>
          </scroll-view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useGameStore } from '../../stores'
import { knowledgeCards } from '../../utils/knowledgeCards'
import { unitGroups, getUnlockedChapters } from '../../utils/questionLoader'

// 获取状态栏高度
const statusBarHeight = ref(0)
const systemInfo = uni.getSystemInfoSync()
statusBarHeight.value = systemInfo.statusBarHeight || 0

const store = useGameStore()
const showDetail = ref(false)
const currentChapter = ref('')

const currentCard = computed(() => {
  if (!currentChapter.value) return null
  return knowledgeCards[currentChapter.value] || null
})

const totalCount = computed(() => Object.keys(knowledgeCards).length)

const unlockedChapters = computed(() => getUnlockedChapters(store.unlockedLevels))

const collectedCount = computed(() => {
  let count = 0
  unlockedChapters.value.forEach(ch => {
    if (knowledgeCards[ch]) count++
  })
  return count
})

const isUnlocked = (chapter) => unlockedChapters.value.includes(chapter)

const cardIcons = {
  '第1课': '🦴', '第2课': '🌾', '第3课': '🏯',
  '第4课': '👑', '第5课': '⚔️', '第6课': '🗡️',
  '第7课': '📖', '第8课': '🏺', '第9课': '🏛️',
  '第10课': '🔥', '第11课': '🛡️', '第12课': '🌊',
  '第13课': '📜', '第14课': '🐩', '第15课': '🔬',
  '第16课': '⚔️', '第17课': '🐎', '第18课': '🌸',
  '第19课': '🏔️', '第20课': '🎨'
}

const getCardIcon = (chapter) => cardIcons[chapter] || '📖'

const viewCard = (chapter) => {
  if (!isUnlocked(chapter)) return
  currentChapter.value = chapter
  showDetail.value = true
}

const goBack = () => {
  uni.navigateBack()
}
</script>

<style scoped>
.card-collection-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
  padding: 32rpx;
  padding-bottom: 80rpx;
}

/* 顶部导航栏 */
.nav-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  background: rgba(26, 26, 46, 0.95);
  z-index: 100;
  border-bottom: 2rpx solid rgba(255, 255, 255, 0.1);
  box-sizing: border-box;
}

.nav-content {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-left: 32rpx;
  padding-right: 32rpx;
}

.nav-back {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.back-icon {
  font-size: 20px;
  color: white;
}

.nav-title {
  font-size: 17px;
  font-weight: bold;
  color: white;
}

.nav-placeholder {
  width: 40px;
}
.collection-content { padding-top: 32rpx; }

.collection-header { margin-bottom: 40rpx; }
.header-card {
  background: rgba(255,255,255,0.1); border: 2rpx solid rgba(255,255,255,0.2);
  border-radius: 32rpx; padding: 40rpx; text-align: center; color: white;
}
.header-title { font-size: 44rpx; font-weight: bold; margin-bottom: 8rpx; display: block; }
.header-subtitle { font-size: 26rpx; opacity: 0.7; margin-bottom: 32rpx; display: block; }
.header-stats { display: flex; align-items: center; justify-content: center; gap: 32rpx; }
.count-num { font-size: 64rpx; font-weight: bold; color: #ffd700; }
.count-label { font-size: 32rpx; opacity: 0.6; }
.progress-ring { width: 120rpx; height: 16rpx; background: rgba(255,255,255,0.2); border-radius: 8rpx; overflow: hidden; }
.progress-fill { height: 100%; background: linear-gradient(90deg, #ffd700, #ffaa00); border-radius: 8rpx; transition: width 0.3s ease; }

.unit-section { margin-bottom: 48rpx; }
.unit-title {
  font-size: 30rpx; font-weight: bold; color: rgba(255,255,255,0.8);
  margin-bottom: 24rpx; padding-left: 10rpx;
  border-left: 6rpx solid #ffd700; display: block;
}

.cards-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 24rpx; }
.card-item { border-radius: 24rpx; overflow: hidden; }
.card-locked {
  background: rgba(255,255,255,0.05); border: 2rpx dashed rgba(255,255,255,0.2);
  border-radius: 24rpx; padding: 40rpx 24rpx; text-align: center;
}
.card-lock-icon { font-size: 64rpx; margin-bottom: 16rpx; opacity: 0.4; display: block; }
.card-chapter { font-size: 26rpx; color: rgba(255,255,255,0.5); margin-bottom: 8rpx; display: block; }
.card-hint { font-size: 22rpx; color: rgba(255,255,255,0.3); display: block; }

.card-unlocked {
  background: linear-gradient(135deg, rgba(255,215,0,0.15) 0%, rgba(255,170,0,0.1) 100%);
  border: 2rpx solid rgba(255,215,0,0.3); border-radius: 24rpx;
  padding: 32rpx 24rpx; text-align: center; position: relative;
}
.card-bg-icon { font-size: 72rpx; margin-bottom: 16rpx; display: block; }
.card-unlocked .card-chapter { color: rgba(255,255,255,0.7); font-size: 22rpx; }
.card-name {
  font-size: 28rpx; font-weight: bold; color: #ffd700; margin-bottom: 8rpx;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block;
}
.card-period { font-size: 22rpx; color: rgba(255,255,255,0.5); display: block; }
.card-badge { position: absolute; top: 16rpx; right: 16rpx; font-size: 28rpx; }

/* 弹窗 */
.popup-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5); z-index: 999;
  display: flex; align-items: flex-end;
}
.popup-bottom { width: 100%; max-height: 85vh; background: white; border-radius: 48rpx 48rpx 0 0; }
.detail-scroll { max-height: 85vh; }

.card-detail { padding: 48rpx 40rpx; }
.detail-header {
  display: flex; align-items: center; gap: 32rpx;
  margin-bottom: 48rpx; padding-bottom: 32rpx; border-bottom: 2rpx solid #eee;
}
.detail-icon { font-size: 96rpx; }
.detail-title-area { flex: 1; }
.detail-title { font-size: 40rpx; font-weight: bold; color: #333; display: block; }
.detail-period {
  font-size: 26rpx; color: #999; margin-top: 8rpx;
  padding: 4rpx 20rpx; background: #f0f0f0; border-radius: 20rpx; display: inline-block;
}
.detail-body { padding-bottom: 40rpx; }
.detail-section { margin-bottom: 40rpx; }
.section-title { font-size: 30rpx; font-weight: bold; color: #333; margin-bottom: 24rpx; display: block; }
.points-list { display: flex; flex-direction: column; gap: 16rpx; }
.point-item { display: flex; align-items: flex-start; gap: 20rpx; padding: 20rpx 24rpx; background: #f8f9fa; border-radius: 16rpx; }
.point-index {
  flex-shrink: 0; width: 44rpx; height: 44rpx;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 24rpx; font-weight: bold;
}
.point-text { font-size: 28rpx; color: #444; line-height: 1.6; }
.summary-text {
  font-size: 28rpx; color: #555; line-height: 1.8; padding: 32rpx;
  background: linear-gradient(135deg, #fff9e6, #fff3cd);
  border-radius: 24rpx; border: 2rpx solid #f0d86e; display: block;
}
</style>
