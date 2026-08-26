<template>
  <view class="card-collection-page">
    <!-- 导航栏组件 -->
    <NavBar bgColor="rgba(26, 26, 46, 0.95)" textColor="white" borderBottom="2rpx solid rgba(255, 255, 255, 0.1)" @back="goBack" />

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <view class="collection-content">
      <!-- 学科切换标签 -->
      <view class="subject-tabs">
        <view
          v-for="sub in subjects"
          :key="sub.id"
          class="subject-tab"
          :class="{ active: currentSubject === sub.id }"
          :style="{ borderColor: currentSubject === sub.id ? sub.color : 'transparent' }"
          @tap="switchSubject(sub.id)"
        >
          <text class="tab-icon">{{ sub.icon }}</text>
          <text class="tab-name" :style="{ color: currentSubject === sub.id ? sub.color : 'rgba(255,255,255,0.5)' }">{{ sub.name }}</text>
        </view>
      </view>

      <!-- 收集进度 -->
      <view class="collection-header">
        <view class="header-card">
          <text class="header-title">{{ currentSubjectName }}知识图鉴</text>
          <text class="header-subtitle">通关章节解锁对应知识卡片</text>
          <view class="header-stats">
            <text class="count-num">{{ collectedCount }}</text>
            <text class="count-label">/ {{ totalCount }}</text>
          </view>
          <view class="progress-ring">
            <view class="progress-fill" :style="{ width: totalCount > 0 ? (collectedCount / totalCount * 100) + '%' : '0%' }"></view>
          </view>
        </view>
      </view>

      <!-- 单元分组展示 -->
      <view v-for="unit in currentUnitGroups" :key="unit.name" class="unit-section">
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
              <text class="card-name">{{ currentKnowledgeCards[chapter]?.title || '' }}</text>
              <text class="card-period">{{ currentKnowledgeCards[chapter]?.period || '' }}</text>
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
import { knowledgeCardsMorality } from '../../utils/knowledgeCardsMorality'
import { knowledgeCardsGeography } from '../../utils/knowledgeCardsGeography'
import { getUnitGroups } from '../../utils/chapterConfig'
import { getCardIcon } from '../../utils/cardIcons'
import { useNavBar } from '../../composables/useNavBar'
import NavBar from '../../components/NavBar.vue'

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

const store = useGameStore()
const showDetail = ref(false)
const currentChapter = ref('')
const currentSubject = ref('history')

// 学科配置（历史、道法、地理）
const subjects = [
  { id: 'history', name: '历史', icon: '🏛️', color: '#FFD700' },
  { id: 'morality', name: '道法', icon: '⚖️', color: '#4CAF50' },
  { id: 'geography', name: '地理', icon: '🌍', color: '#2196F3' }
]

const currentSubjectName = computed(() => {
  const sub = subjects.find(s => s.id === currentSubject.value)
  return sub ? sub.name : '历史'
})

// 当前学科的知识卡片数据
const currentKnowledgeCards = computed(() => {
  switch (currentSubject.value) {
    case 'morality': return knowledgeCardsMorality
    case 'geography': return knowledgeCardsGeography
    default: return knowledgeCards
  }
})

// 当前学科的单元分组
const currentUnitGroups = computed(() => {
  return getUnitGroups(currentSubject.value)
})

const currentCard = computed(() => {
  if (!currentChapter.value) return null
  return currentKnowledgeCards.value[currentChapter.value] || null
})

const totalCount = computed(() => Object.keys(currentKnowledgeCards.value).length)

// 使用 store.unlockedChapters 判断知识图鉴解锁（通关后解锁）
const unlockedChapters = computed(() => store.unlockedChapters || [])

const collectedCount = computed(() => {
  let count = 0
  unlockedChapters.value.forEach(ch => {
    if (currentKnowledgeCards.value[ch]) count++
  })
  return count
})

const isUnlocked = (chapter) => unlockedChapters.value.includes(chapter)

const viewCard = (chapter) => {
  if (!isUnlocked(chapter)) return
  currentChapter.value = chapter
  showDetail.value = true
}

const switchSubject = (subjectId) => {
  currentSubject.value = subjectId
}

const goBack = () => {
  const pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack()
  } else {
    uni.switchTab({ url: '/pages/index/index' })
  }
}
</script>

<style scoped>
.card-collection-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
  padding: 32rpx;
  padding-bottom: 80rpx;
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

/* 学科切换标签 */
.subject-tabs {
  display: flex;
  justify-content: center;
  gap: 24rpx;
  margin-bottom: 32rpx;
  padding: 0 20rpx;
}
.subject-tab {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 20rpx 40rpx;
  background: rgba(255,255,255,0.08);
  border-radius: 40rpx;
  border: 2rpx solid transparent;
  transition: all 0.3s ease;
}
.subject-tab.active {
  background: rgba(255,255,255,0.15);
}
.tab-icon { font-size: 36rpx; }
.tab-name { font-size: 28rpx; font-weight: bold; }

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
