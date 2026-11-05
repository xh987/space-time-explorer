<template>
  <view class="geo-explore-page">
    <!-- 导航栏组件 -->
    <NavBar title="🌍 地理探索图谱" bgColor="rgba(13, 27, 42, 0.95)" textColor="white" borderBottom="2rpx solid rgba(255, 255, 255, 0.1)" @back="goBack" />

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <view class="geo-content">
      <!-- 四册切换 -->
      <view class="book-switcher">
        <view
          v-for="book in books"
          :key="book.key"
          class="book-tab"
          :class="{ active: currentBookKey === book.key }"
          @tap="switchBook(book.key)"
        >
          <text class="book-tab-label">{{ book.shortName }}</text>
          <text class="book-tab-desc">{{ book.chapterCount }}课</text>
        </view>
      </view>

      <!-- 本册概览 -->
      <view class="progress-overview">
        <view class="progress-card">
          <text class="progress-title">{{ currentBook.name }} · 探索课轴</text>
          <view class="progress-stats">
            <view class="stat-item">
              <text class="stat-value">{{ currentBook.chapterCount }}</text>
              <text class="stat-label">本册课程</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ totalChapterCount }}</text>
              <text class="stat-label">总课程</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ currentBook.imageChapterCount }}</text>
              <text class="stat-label">有图课程</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ unlockedChapterCount }}</text>
              <text class="stat-label">已解锁</text>
            </view>
          </view>
          <view class="progress-bar">
            <view class="progress-fill" :style="{ width: chapterProgress + '%' }"></view>
          </view>
        </view>
      </view>

      <!-- 探索节点 -->
      <view class="axis">
        <view
          v-for="(chapter, index) in currentBook.chapters"
          :key="chapter.chapterTag"
          class="axis-node"
        >
          <view class="axis-rail">
            <view class="axis-dot" :class="{ unlocked: isChapterUnlocked(chapter), expanded: expandedChapter === chapter.chapterTag }"></view>
            <view v-if="index < currentBook.chapters.length - 1" class="axis-line"></view>
          </view>

          <view class="node-main">
            <view
              class="node-card"
              :class="{ expanded: expandedChapter === chapter.chapterTag, unlocked: isChapterUnlocked(chapter) }"
              @tap="toggleChapter(chapter)"
            >
              <view class="node-head">
                <text class="node-tag">第{{ chapter.chapterNum }}课</text>
                <text class="node-name">{{ chapter.name }}</text>
              </view>
              <view class="node-meta">
                <text v-if="chapter.image" class="node-image-badge">🖼️ 代表图</text>
                <text v-else class="node-no-image-badge">无图题</text>
                <text class="node-state" :class="{ unlocked: isChapterUnlocked(chapter) }">
                  {{ isChapterUnlocked(chapter) ? '已解锁' : '未解锁' }}
                </text>
              </view>
            </view>

            <!-- 节点展开：代表图 + 进关 -->
            <view v-if="expandedChapter === chapter.chapterTag" class="node-detail">
              <view v-if="chapter.image" class="detail-image" @tap="openPreview(chapter)">
                <image class="detail-image-img" :src="getImageUrl(chapter.image)" mode="widthFix"></image>
                <text class="detail-image-hint">点击放大</text>
              </view>
              <view v-else class="detail-no-image">
                <text class="detail-no-image-text">本课暂无图题，不显示占位图</text>
              </view>

              <view class="detail-enter" @tap="enterChapter(chapter)">
                <view class="detail-enter-left">
                  <text class="detail-enter-text">{{ isChapterUnlocked(chapter) ? '进入第 1 关' : '查看本课关卡' }}</text>
                  <text class="detail-enter-sub">关卡 ID：{{ chapter.levelId }}</text>
                </view>
                <text class="detail-enter-arrow">→</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 代表图放大遮罩 -->
    <view v-if="previewImage" class="preview-mask" @tap="closePreview">
      <image class="preview-image" :src="getImageUrl(previewImage)" mode="aspectFit"></image>
      <text class="preview-tip">点击任意位置关闭</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useGameStore } from '../../stores'
import { geoExploreBooks, geoExploreTotalChapters } from '../../utils/geoExploreChapterData'
import { getImageUrl, getUnlockedChapters } from '../../utils/questionConfig'
import NavBar from '../../components/NavBar.vue'
import { useNavBar } from '../../composables/useNavBar'

const store = useGameStore()

const { navBarPlaceholderHeight } = useNavBar()

const books = geoExploreBooks
const totalChapterCount = geoExploreTotalChapters
const currentBookKey = ref(books[0].key)
const expandedChapter = ref(null)

const currentBook = computed(() => {
  return books.find(book => book.key === currentBookKey.value) || books[0]
})

// 已解锁章节：与探险地图同一判定口径
const unlockedChapters = computed(() => getUnlockedChapters(store.unlockedLevels || []))

const isChapterUnlocked = (chapter) => unlockedChapters.value.includes(chapter.chapterTag)

const unlockedChapterCount = computed(() => {
  return currentBook.value.chapters.filter(chapter => isChapterUnlocked(chapter)).length
})

const chapterProgress = computed(() => {
  const total = currentBook.value.chapters.length
  return total > 0 ? Math.round((unlockedChapterCount.value / total) * 100) : 0
})

const switchBook = (key) => {
  currentBookKey.value = key
  expandedChapter.value = null
}

const toggleChapter = (chapter) => {
  expandedChapter.value = expandedChapter.value === chapter.chapterTag ? null : chapter.chapterTag
}

const previewImage = ref('')

const openPreview = (chapter) => {
  if (!chapter.image) return
  previewImage.value = chapter.image
}

const closePreview = () => {
  previewImage.value = ''
}

// 节点直达该课真实第 1 关；未解锁时落到本册地图
const enterChapter = (chapter) => {
  const baseUrl = '/packageQuiz/adventure-map/adventure-map?subject=geography&volume='
    + currentBook.value.volume + '&chapter=' + encodeURIComponent(chapter.chapterTag)
  if (isChapterUnlocked(chapter)) {
    uni.navigateTo({ url: `${baseUrl}&levelId=${chapter.levelId}` })
  } else {
    uni.showToast({ title: '第 1 关尚未解锁，已打开本册地图', icon: 'none' })
    uni.navigateTo({ url: baseUrl })
  }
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
.geo-explore-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #0d1b2a 0%, #1b3a4b 50%, #2c5f2d 100%);
}

.geo-content {
  padding: 32rpx;
  padding-bottom: 200rpx;
}

/* 四册切换 */
.book-switcher {
  display: flex;
  gap: 12rpx;
  margin-bottom: 28rpx;
}

.book-tab {
  flex: 1;
  background: rgba(255, 255, 255, 0.08);
  border: 2rpx solid rgba(255, 255, 255, 0.15);
  border-radius: 20rpx;
  padding: 18rpx 8rpx;
  text-align: center;
}

.book-tab.active {
  background: rgba(74, 222, 128, 0.16);
  border-color: rgba(74, 222, 128, 0.5);
}

.book-tab-label {
  display: block;
  font-size: 28rpx;
  font-weight: bold;
  color: white;
}

.book-tab-desc {
  display: block;
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.55);
  margin-top: 4rpx;
}

/* 概览卡片 */
.progress-overview {
  margin-bottom: 32rpx;
}

.progress-card {
  background: rgba(255, 255, 255, 0.1);
  border: 2rpx solid rgba(255, 255, 255, 0.2);
  border-radius: 28rpx;
  padding: 28rpx;
  color: white;
}

.progress-title {
  font-size: 30rpx;
  font-weight: bold;
  display: block;
  text-align: center;
  margin-bottom: 24rpx;
}

.progress-stats {
  display: flex;
  justify-content: space-around;
  margin-bottom: 20rpx;
}

.stat-item {
  text-align: center;
}

.stat-value {
  font-size: 44rpx;
  font-weight: bold;
  color: #4ade80;
  display: block;
}

.stat-label {
  font-size: 20rpx;
  opacity: 0.7;
  margin-top: 6rpx;
  display: block;
}

.progress-bar {
  height: 12rpx;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 6rpx;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #4ade80, #22c55e);
  border-radius: 6rpx;
  transition: width 0.3s ease;
}

/* 探索轴 */
.axis-node {
  display: flex;
  align-items: stretch;
}

.axis-rail {
  width: 28rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  flex-shrink: 0;
}

.axis-dot {
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  background: #2e7d32;
  border: 2rpx solid rgba(255, 255, 255, 0.4);
  margin-top: 30rpx;
  flex-shrink: 0;
}

.axis-dot.unlocked {
  background: #4ade80;
  box-shadow: 0 0 12rpx rgba(74, 222, 128, 0.6);
}

.axis-dot.expanded {
  width: 26rpx;
  height: 26rpx;
  margin-top: 27rpx;
  border-color: #4ade80;
}

.axis-line {
  flex: 1;
  width: 4rpx;
  background: rgba(255, 255, 255, 0.18);
  margin-top: 8rpx;
}

.node-main {
  flex: 1;
  min-width: 0;
  padding-left: 16rpx;
  padding-bottom: 20rpx;
}

.node-card {
  background: rgba(255, 255, 255, 0.08);
  border: 2rpx solid rgba(255, 255, 255, 0.15);
  border-radius: 20rpx;
  padding: 20rpx 24rpx;
}

.node-card.unlocked {
  border-color: rgba(74, 222, 128, 0.35);
  background: rgba(74, 222, 128, 0.08);
}

.node-card.expanded {
  border-color: rgba(74, 222, 128, 0.6);
}

.node-head {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
  margin-bottom: 10rpx;
}

.node-tag {
  font-size: 24rpx;
  font-weight: bold;
  color: #4ade80;
  flex-shrink: 0;
}

.node-name {
  font-size: 26rpx;
  color: white;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.node-meta {
  display: flex;
  align-items: center;
  gap: 16rpx;
  font-size: 20rpx;
}

.node-image-badge {
  color: #7dd3fc;
}

.node-no-image-badge {
  color: rgba(255, 255, 255, 0.35);
}

.node-state {
  margin-left: auto;
  color: rgba(255, 255, 255, 0.4);
}

.node-state.unlocked {
  color: #4ade80;
}

/* 节点展开 */
.node-detail {
  margin-top: 16rpx;
  background: rgba(255, 255, 255, 0.07);
  border: 2rpx solid rgba(255, 255, 255, 0.15);
  border-radius: 20rpx;
  padding: 20rpx;
}

.detail-image {
  position: relative;
  border-radius: 16rpx;
  overflow: hidden;
  background: #0b1220;
}

.detail-image-img {
  width: 100%;
  display: block;
}

.detail-image-hint {
  position: absolute;
  right: 16rpx;
  bottom: 16rpx;
  background: rgba(0, 0, 0, 0.6);
  color: white;
  font-size: 20rpx;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
}

.detail-no-image {
  padding: 24rpx;
  border: 2rpx dashed rgba(255, 255, 255, 0.2);
  border-radius: 16rpx;
  text-align: center;
}

.detail-no-image-text {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.45);
}

.detail-enter {
  margin-top: 16rpx;
  background: linear-gradient(135deg, #2e7d32, #22c55e);
  border-radius: 16rpx;
  padding: 20rpx 24rpx;
  display: flex;
  align-items: center;
}

.detail-enter-left {
  flex: 1;
}

.detail-enter-text {
  display: block;
  font-size: 26rpx;
  font-weight: bold;
  color: white;
}

.detail-enter-sub {
  display: block;
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.75);
  margin-top: 4rpx;
}

.detail-enter-arrow {
  font-size: 32rpx;
  color: white;
}

/* 代表图放大 */
.preview-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.92);
  z-index: 999;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32rpx;
}

.preview-image {
  width: 100%;
  height: 70vh;
}

.preview-tip {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 24rpx;
}
</style>
