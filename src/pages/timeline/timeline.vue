<template>
  <view class="timeline-page">
    <!-- 导航栏组件 -->
    <NavBar title="📅 历史时间轴" bgColor="rgba(26, 26, 46, 0.95)" textColor="white" borderBottom="2rpx solid rgba(255, 255, 255, 0.1)" @back="goBack" />

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <view class="timeline-content">
      <!-- 六册课轴切换 -->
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

      <!-- 知识图鉴：时间轴旁固定入口，直达本册知识卡 -->
      <view class="atlas-link" @tap="openBookAtlas">
        <text class="atlas-link-icon">🎴</text>
        <text class="atlas-link-text">知识图鉴</text>
        <text class="atlas-link-sub">本册已收录 {{ bookAtlasOwned }}/{{ currentBook.chapterCount }} 张</text>
        <text class="atlas-link-arrow">›</text>
      </view>

      <!-- 本册概览 -->
      <view class="progress-overview">
        <view class="progress-card">
          <text class="progress-title">{{ currentBook.name }} · 课轴</text>
          <view class="progress-stats">
            <view class="stat-item">
              <text class="stat-value">{{ unlockedChapterCount }}</text>
              <text class="stat-label">已解锁课</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ currentBook.chapterCount }}</text>
              <text class="stat-label">总课数</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ currentBook.eventCount }}</text>
              <text class="stat-label">事件数</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ currentBook.imageCount }}</text>
              <text class="stat-label">时间轴图</text>
            </view>
          </view>
          <view class="progress-bar">
            <view class="progress-fill" :style="{ width: chapterProgress + '%' }"></view>
          </view>
        </view>
      </view>

      <!-- 册轴：20/20/20/20/21/22 个课节点 -->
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
                <text class="node-events">{{ chapter.eventCount }} 个事件</text>
                <text v-if="chapter.image" class="node-image-badge">📷 时间轴插图</text>
                <text class="node-state" :class="{ unlocked: isChapterUnlocked(chapter) }">
                  {{ isChapterUnlocked(chapter) ? '已解锁' : '未解锁' }}
                </text>
              </view>
            </view>

            <!-- 节点展开：课内插图 + 事件 + 进关 -->
            <view v-if="expandedChapter === chapter.chapterTag" class="node-detail">
              <view v-if="chapter.image" class="detail-figure" @tap="openPreview(chapter)">
                <view class="detail-canvas">
                  <image class="detail-canvas-img" :src="getImageUrl(chapter.image)" mode="aspectFit"></image>
                  <view class="figure-corner corner-tl"></view>
                  <view class="figure-corner corner-tr"></view>
                  <view class="figure-corner corner-bl"></view>
                  <view class="figure-corner corner-br"></view>
                </view>
                <view class="detail-caption">
                  <text class="detail-caption-tag">第{{ chapter.chapterNum }}课</text>
                  <text class="detail-caption-name">{{ chapter.name }}</text>
                  <text class="detail-image-hint">点击放大</text>
                </view>
              </view>
              <view v-else class="detail-no-image">
                <image class="detail-no-image-art" src="/static/art/empty/no-timeline-images.webp" mode="widthFix"></image>
                <text class="detail-no-image-text">暂无时间轴插图</text>
              </view>

              <view v-if="bookEventError[currentBookKey]" class="detail-events-error" @tap="retryBookEvents(currentBookKey)">
                <text class="detail-events-error-text">{{ bookEventError[currentBookKey] }}，点击重试</text>
              </view>
              <view v-else class="detail-events">
                <view
                  v-for="event in chapterEvents(chapter)"
                  :key="event.id"
                  class="detail-event"
                  @tap="viewEventDetail(event, chapter)"
                >
                  <view class="detail-event-icon" :style="{ background: event.color || '#667eea' }">
                    <text>{{ event.icon || '📌' }}</text>
                  </view>
                  <view class="detail-event-body">
                    <text class="detail-event-date">{{ event.date }}</text>
                    <text class="detail-event-title">{{ event.title }}</text>
                  </view>
                  <text class="detail-event-arrow">›</text>
                </view>
              </view>

              <view class="detail-enter" @tap="enterChapter(chapter)">
                <view class="detail-enter-left">
                  <text class="detail-enter-text">{{ isChapterUnlocked(chapter) ? '进入第 1 关' : '查看本课关卡' }}</text>
                </view>
                <text class="detail-enter-arrow">→</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 插图放大遮罩 -->
    <view v-if="previewImage" class="preview-mask" @tap="closePreview">
      <image v-if="!previewError" class="preview-image" :src="getImageUrl(previewImage)" mode="aspectFit" @error="onPreviewError"></image>
      <view v-else class="preview-error">
        <text class="preview-error-title">离线暂无此图</text>
        <text class="preview-error-desc">联网后可重新查看</text>
      </view>
      <text class="preview-tip">点击任意位置关闭</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { historyTimelineBooks, loadBookEvents } from '../../utils/timelineBookData'
import { getImageUrl, getUnlockedChapters } from '../../utils/questionConfig'
import { getConfigVolume } from '../../packageQuiz/quizKit/quizPrefetch'
import NavBar from '../../components/NavBar.vue'

import { useNavBar } from '../../composables/useNavBar'

const store = useGameStore()
const userStore = useUserStore()

const { navBarPlaceholderHeight } = useNavBar()

const books = historyTimelineBooks
const currentBookKey = ref(books[0].key)
const expandedChapter = ref(null)
const bookEvents = ref({})
const bookEventError = ref({})

const chapterEvents = (chapter) => {
  return bookEvents.value[currentBookKey.value]?.[chapter.chapterTag] || []
}

const ensureBookEvents = async (key) => {
  if (bookEvents.value[key]) return
  const data = await loadBookEvents(key)
  // 加载失败时数据层返回空对象：转为可重试的失败态，避免展开只见空白
  if (!data || Object.keys(data).length === 0) {
    bookEventError.value = { ...bookEventError.value, [key]: '本册事件加载失败' }
    return
  }
  bookEventError.value = { ...bookEventError.value, [key]: '' }
  bookEvents.value = { ...bookEvents.value, [key]: data }
}

const retryBookEvents = (key) => {
  bookEventError.value = { ...bookEventError.value, [key]: '' }
  ensureBookEvents(key)
}

ensureBookEvents(currentBookKey.value)

const currentBook = computed(() => {
  return books.find(book => book.key === currentBookKey.value) || books[0]
})

// 本册已收录知识卡：册配置 key 与图鉴 id 对齐后按前缀计数
const bookAtlasVolume = computed(() => getConfigVolume('history', currentBook.value.key))
const bookAtlasOwned = computed(() => {
  const owned = (userStore.companionCards && userStore.companionCards.owned) || []
  const prefix = `history:${bookAtlasVolume.value}:`
  return owned.filter(id => typeof id === 'string' && id.indexOf(prefix) === 0).length
})

function openBookAtlas() {
  const volume = bookAtlasVolume.value
  uni.navigateTo({ url: `/packageQuiz/knowledge-atlas/knowledge-atlas?subject=history&volume=${volume}` })
}

// 已解锁章节：与探险地图同一判定口径
const unlockedChapters = computed(() => getUnlockedChapters(store.unlockedLevels || [], 'history'))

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
  ensureBookEvents(key)
}

const toggleChapter = (chapter) => {
  expandedChapter.value = expandedChapter.value === chapter.chapterTag ? null : chapter.chapterTag
  if (expandedChapter.value) ensureBookEvents(currentBookKey.value)
}

const previewImage = ref('')
const previewError = ref(false)

const openPreview = (chapter) => {
  if (!chapter.image) return
  previewError.value = false
  previewImage.value = chapter.image
}

const closePreview = () => {
  previewImage.value = ''
  previewError.value = false
}

// 图片未缓存且断网时给出提示，避免只剩空白遮罩
const onPreviewError = () => {
  previewError.value = true
}

// 解锁链按上一课推进：第 N 课需先通关第 N-1 课
const previousChapterTag = (tag) => {
  const match = String(tag || '').match(/第\s*(\d+)\s*课/)
  if (!match) return ''
  const num = Number(match[1])
  return num > 1 ? `第${num - 1}课` : ''
}

// 事件详情沿用原有解锁口径：本课解锁后才能查看
const viewEventDetail = (event, chapter) => {
  if (!isChapterUnlocked(chapter)) {
    const prev = previousChapterTag(chapter.chapterTag || event.chapter)
    uni.showToast({ title: prev ? `通关${prev}后解锁` : '通关上一课后解锁', icon: 'none' })
    return
  }
  uni.navigateTo({
    url: `/pages/event-detail/event-detail?id=${event.id}`
  })
}

// 节点直达该课真实第 1 关；未解锁时落到本册地图，避免只弹提示
const enterChapter = (chapter) => {
  const baseUrl = '/packageQuiz/adventure-map/adventure-map?subject=history&volume='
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
.timeline-page {
  min-height: calc(100 * var(--vh1));
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
}

.timeline-content {
  padding: 32rpx;
  padding-bottom: 200rpx;
}

/* 六册切换 */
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
  background: rgba(255, 215, 0, 0.18);
  border-color: rgba(255, 215, 0, 0.5);
}

.book-tab-label {
  display: block;
  font-size: 28rpx;
  font-weight: bold;
  color: white;
}

.book-tab-desc {
  display: block;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.55);
  margin-top: 4rpx;
}

/* 概览卡片 */
.progress-overview {
  margin-bottom: 32rpx;
}

/* 知识图鉴入口：时间轴内固定一行，深底上提亮 */
.atlas-link {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 24rpx;
  padding: 20rpx 24rpx;
  border-radius: 20rpx;
  background: rgba(255, 214, 120, 0.14);
  border: 2rpx solid rgba(255, 214, 120, 0.35);
}
.atlas-link-icon { font-size: 32rpx; }
.atlas-link-text { font-size: 28rpx; font-weight: bold; color: #FFD678; }
.atlas-link-sub { flex: 1; font-size: 24rpx; color: rgba(255, 255, 255, 0.75); }
.atlas-link-arrow { font-size: 32rpx; color: #FFD678; }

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
  color: gold;
  display: block;
}

.stat-label {
  font-size: 24rpx;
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
  background: linear-gradient(90deg, gold, #ffaa00);
  border-radius: 6rpx;
  transition: width 0.3s ease;
}

/* 册轴 */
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
  background: #667eea;
  border: 2rpx solid rgba(255, 255, 255, 0.4);
  margin-top: 30rpx;
  flex-shrink: 0;
}

.axis-dot.unlocked {
  background: gold;
  box-shadow: 0 0 12rpx rgba(255, 215, 0, 0.6);
}

.axis-dot.expanded {
  width: 26rpx;
  height: 26rpx;
  margin-top: 27rpx;
  border-color: gold;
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
  border-color: rgba(255, 215, 0, 0.35);
  background: rgba(255, 215, 0, 0.08);
}

.node-card.expanded {
  border-color: rgba(255, 215, 0, 0.6);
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
  color: gold;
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
  font-size: 24rpx;
}

.node-events {
  color: rgba(255, 255, 255, 0.6);
}

.node-image-badge {
  color: #7dd3fc;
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

/* 时间轴图卡：与地理 .map-canvas 同一档 token（65% 画布 / 3rpx 内描边 / 44rpx 暗角 / 赭金角标） */
.detail-figure {
  border-radius: 16rpx;
}

.detail-canvas {
  position: relative;
  width: 100%;
  padding-top: 65%;
  border-radius: 16rpx;
  overflow: hidden;
  background: var(--art-plate);
  box-shadow:
    inset 0 0 0 3rpx rgba(245, 242, 238, 0.75),
    inset 0 0 44rpx rgba(35, 34, 31, 0.26);
}

.detail-canvas-img {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
}

/* 四角装裱角标：不参与点击，只做框景 */
.figure-corner {
  position: absolute;
  width: 30rpx;
  height: 30rpx;
  border: 3rpx solid rgba(192, 149, 60, 0.9);
  z-index: 3;
  pointer-events: none;
}

.corner-tl {
  left: 10rpx;
  top: 10rpx;
  border-right: 0;
  border-bottom: 0;
  border-radius: 8rpx 0 0 0;
}

.corner-tr {
  right: 10rpx;
  top: 10rpx;
  border-left: 0;
  border-bottom: 0;
  border-radius: 0 8rpx 0 0;
}

.corner-bl {
  left: 10rpx;
  bottom: 10rpx;
  border-right: 0;
  border-top: 0;
  border-radius: 0 0 0 8rpx;
}

.corner-br {
  right: 10rpx;
  bottom: 10rpx;
  border-left: 0;
  border-top: 0;
  border-radius: 0 0 8rpx 0;
}

.detail-caption {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
  padding: 14rpx 4rpx 0;
}

.detail-caption-tag {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.55);
  flex-shrink: 0;
}

.detail-caption-name {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.75);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.detail-image-hint {
  margin-left: auto;
  flex-shrink: 0;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.5);
}

.detail-no-image {
  padding: 24rpx;
  border: 2rpx dashed rgba(255, 255, 255, 0.2);
  border-radius: 16rpx;
  text-align: center;
}

.detail-no-image-art {
  width: 100%;
  max-width: 480rpx;
  margin: 0 auto 12rpx;
  display: block;
}

.detail-no-image-text {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.45);
}

.detail-events {
  margin-top: 16rpx;
}

/* 本册事件加载失败：给可点击重试的行，避免展开空白 */
.detail-events-error {
  margin-top: 16rpx;
  min-height: 88rpx;
  padding: 0 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2rpx dashed rgba(255, 255, 255, 0.25);
  border-radius: 16rpx;
  background: rgba(239, 68, 68, 0.12);
}

.detail-events-error-text {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.75);
}

.detail-event {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 14rpx 0;
  border-bottom: 2rpx solid rgba(255, 255, 255, 0.08);
}

.detail-event:last-child {
  border-bottom: none;
}

.detail-event-icon {
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  flex-shrink: 0;
}

.detail-event-body {
  flex: 1;
  min-width: 0;
}

.detail-event-date {
  display: block;
  font-size: 24rpx;
  color: gold;
}

.detail-event-title {
  display: block;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.9);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.detail-event-arrow {
  font-size: 28rpx;
  color: rgba(255, 255, 255, 0.35);
}

.detail-enter {
  margin-top: 20rpx;
  background: linear-gradient(135deg, #667eea, #764ba2);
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

.detail-enter-arrow {
  font-size: 32rpx;
  color: white;
}

/* 插图放大 */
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
  height: calc(70 * var(--vh1));
}

.preview-tip {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 24rpx;
}

.preview-error {
  width: 100%;
  height: calc(70 * var(--vh1));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.preview-error-title {
  font-size: 32rpx;
  color: rgba(255, 255, 255, 0.92);
}

.preview-error-desc {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.55);
  margin-top: 16rpx;
}

</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="pages/timeline/timeline"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
