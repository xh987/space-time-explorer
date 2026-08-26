<template>
  <view class="timeline-page">
    <!-- 导航栏组件 -->
    <NavBar title="📅 历史时间轴" bgColor="rgba(26, 26, 46, 0.95)" textColor="white" borderBottom="2rpx solid rgba(255, 255, 255, 0.1)" @back="goBack" />

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <view class="timeline-content">
      <!-- 时间轴线路切换 -->
      <view class="line-switcher">
        <view
          v-for="line in lineOptions"
          :key="line.key"
          class="line-tab"
          :class="{ active: currentLine === line.key }"
          @tap="switchLine(line.key)"
        >
          <text class="line-tab-label">{{ line.label }}</text>
          <text class="line-tab-desc">{{ line.desc }}</text>
        </view>
      </view>

      <!-- 解锁进度卡片 -->
      <view class="progress-overview">
        <view class="progress-card">
          <text class="progress-title">时间轴解锁进度</text>
          <view class="progress-stats">
            <view class="stat-item">
              <text class="stat-value">{{ unlockProgress.unlocked }}</text>
              <text class="stat-label">已解锁</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ unlockProgress.total }}</text>
              <text class="stat-label">总事件</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ unlockProgress.percentage }}%</text>
              <text class="stat-label">完成度</text>
            </view>
          </view>
          <view class="progress-bar">
            <view class="progress-fill" :style="{ width: unlockProgress.percentage + '%' }"></view>
          </view>
        </view>
      </view>

      <!-- 时间轴主体 -->
      <view
        v-for="(chapterEvents, chapter, chapterIndex) in groupedEvents"
        :key="chapter"
        class="chapter-section"
      >
        <!-- 章节标题 - 在时间轴外面 -->
        <view class="chapter-header">
          <view class="chapter-badge">{{ chapter }}</view>
          <text class="chapter-name">{{ getChapterName(chapter) }}</text>
        </view>

        <!-- 时间轴事件区域 -->
        <view class="timeline-wrapper">
          <!-- 中间竖线 -->
          <view class="timeline-line"></view>

          <!-- 事件列表 -->
          <view
            v-for="(event, index) in chapterEvents"
            :key="event.id"
            class="timeline-row"
            :class="index % 2 === 0 ? 'row-left' : 'row-right'"
          >
            <!-- 左侧事件（偶数） -->
            <template v-if="index % 2 === 0">
              <view class="card-side">
                <view
                  class="event-card"
                  :class="{ unlocked: isEventUnlocked(event.id), locked: !isEventUnlocked(event.id) }"
                  @tap="viewEventDetail(event)"
                >
                  <view class="event-icon" :style="{ background: isEventUnlocked(event.id) ? event.color : '#888' }">
                    <text>{{ isEventUnlocked(event.id) ? event.icon : '🔒' }}</text>
                  </view>
                  <view class="event-text">
                    <text class="event-date">{{ event.date }}</text>
                    <text class="event-title">{{ event.title }}</text>
                    <text class="event-brief">{{ event.brief }}</text>
                    <text class="event-status" :class="{ unlocked: isEventUnlocked(event.id), locked: !isEventUnlocked(event.id) }">
                      {{ isEventUnlocked(event.id) ? '✅ 已解锁' : '🔒 通关' + event.unlockLevel + '解锁' }}
                    </text>
                  </view>
                </view>
              </view>
              <view class="dot-side">
                <view class="timeline-dot" :class="{ unlocked: isEventUnlocked(event.id) }"></view>
              </view>
            </template>

            <!-- 右侧事件（奇数） -->
            <template v-if="index % 2 === 1">
              <view class="dot-side">
                <view class="timeline-dot" :class="{ unlocked: isEventUnlocked(event.id) }"></view>
              </view>
              <view class="card-side">
                <view
                  class="event-card"
                  :class="{ unlocked: isEventUnlocked(event.id), locked: !isEventUnlocked(event.id) }"
                  @tap="viewEventDetail(event)"
                >
                  <view class="event-icon" :style="{ background: isEventUnlocked(event.id) ? event.color : '#888' }">
                    <text>{{ isEventUnlocked(event.id) ? event.icon : '🔒' }}</text>
                  </view>
                  <view class="event-text">
                    <text class="event-date">{{ event.date }}</text>
                    <text class="event-title">{{ event.title }}</text>
                    <text class="event-brief">{{ event.brief }}</text>
                    <text class="event-status" :class="{ unlocked: isEventUnlocked(event.id), locked: !isEventUnlocked(event.id) }">
                      {{ isEventUnlocked(event.id) ? '✅ 已解锁' : '🔒 通关' + event.unlockLevel + '解锁' }}
                    </text>
                  </view>
                </view>
              </view>
            </template>
          </view>
        </view>
      </view>

      <!-- 加载更多按钮 -->
      <view class="load-more-section" v-if="hasMoreChapters">
        <view class="load-more-btn" @tap="loadMore">
          <text class="load-more-text">展开更多章节（剩余{{ remainingChapters }}章）</text>
          <text class="load-more-arrow">▼</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useGameStore } from '../../stores'
import { timelineEvents, getEventById, getUnlockProgress } from '../../utils/timelineData'
import { chapterNames } from '../../utils/questionLoader'
import NavBar from '../../components/NavBar.vue'

import { useNavBar } from '../../composables/useNavBar'

const store = useGameStore()

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

// 时间轴线路切换：ancient=中国古代史(七年级)，modern=中国近现代史(八年级)
const currentLine = ref('ancient')

const lineOptions = [
  { key: 'ancient', label: '🏛️ 中国古代史', desc: '七年级' },
  { key: 'modern', label: '🔥 中国近现代史', desc: '八年级' }
]

// 分页/懒加载：每页显示的章节数
const PAGE_SIZE = 5
const displayedChapterCount = ref(PAGE_SIZE)

// 根据当前线路筛选事件
const allGroupedEvents = computed(() => {
  const result = {}
  Object.entries(timelineEvents).forEach(([chapter, events]) => {
    // 提取课号判断年级
    const match = chapter.match(/第(\d+)课/)
    if (match) {
      const chapterNum = parseInt(match[1])
      if (currentLine.value === 'ancient' && chapterNum <= 40) {
        result[chapter] = events
      } else if (currentLine.value === 'modern' && chapterNum >= 41) {
        result[chapter] = events
      }
    }
  })
  return result
})

// 当前线路切换时重置分页
const switchLine = (key) => {
  currentLine.value = key
  displayedChapterCount.value = PAGE_SIZE
}

// 分页后的分组事件
const groupedEvents = computed(() => {
  const entries = Object.entries(allGroupedEvents.value)
  const sliced = entries.slice(0, displayedChapterCount.value)
  const result = {}
  sliced.forEach(([chapter, events]) => {
    result[chapter] = events
  })
  return result
})

// 是否还有更多章节可加载
const hasMoreChapters = computed(() => {
  const totalChapters = Object.keys(allGroupedEvents.value).length
  return displayedChapterCount.value < totalChapters
})

// 剩余未显示的章节数
const remainingChapters = computed(() => {
  const totalChapters = Object.keys(allGroupedEvents.value).length
  return Math.max(0, totalChapters - displayedChapterCount.value)
})

// 加载更多章节
const loadMore = () => {
  displayedChapterCount.value += PAGE_SIZE
}

// 当前线路的解锁进度（使用所有事件而非分页后的事件）
// 使用 store.unlockedChapters 判断解锁（通关后解锁）
const unlockProgress = computed(() => {
  const allEvents = []
  Object.values(allGroupedEvents.value).forEach(chapterEvents => {
    allEvents.push(...chapterEvents)
  })
  const unlockedChapters = store.unlockedChapters || []
  const unlockedCount = allEvents.filter(e =>
    unlockedChapters.includes(e.chapter)
  ).length
  return {
    total: allEvents.length,
    unlocked: unlockedCount,
    percentage: allEvents.length > 0 ? Math.round((unlockedCount / allEvents.length) * 100) : 0
  }
})

const isEventUnlocked = (eventId) => {
  const event = getEventById(eventId)
  if (!event) return false
  const unlockedChapters = store.unlockedChapters || []
  return unlockedChapters.includes(event.chapter)
}

const getChapterName = (chapter) => chapterNames[chapter] || ''

const viewEventDetail = (event) => {
  if (!isEventUnlocked(event.id)) {
    uni.showToast({ title: `通关${event.chapter}后解锁`, icon: 'none' })
    return
  }
  uni.navigateTo({
    url: `/pages/event-detail/event-detail?id=${event.id}`
  })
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
  min-height: 100vh;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
}

.timeline-content {
  padding: 32rpx;
  padding-bottom: 200rpx;
}

/* 线路切换 */
.line-switcher {
  display: flex;
  gap: 16rpx;
  margin-bottom: 32rpx;
}

.line-tab {
  flex: 1;
  background: rgba(255, 255, 255, 0.08);
  border: 2rpx solid rgba(255, 255, 255, 0.15);
  border-radius: 24rpx;
  padding: 24rpx 20rpx;
  text-align: center;
  transition: all 0.3s;
}

.line-tab.active {
  background: rgba(255, 255, 255, 0.2);
  border-color: rgba(255, 255, 255, 0.4);
}

.line-tab-label {
  display: block;
  font-size: 28rpx;
  font-weight: bold;
  color: white;
  margin-bottom: 8rpx;
}

.line-tab-desc {
  display: block;
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.6);
}

/* 进度卡片 */
.progress-overview {
  margin-bottom: 40rpx;
}

.progress-card {
  background: rgba(255, 255, 255, 0.1);
  border: 2rpx solid rgba(255, 255, 255, 0.2);
  border-radius: 32rpx;
  padding: 40rpx;
  color: white;
}

.progress-title {
  font-size: 36rpx;
  font-weight: bold;
  margin-bottom: 32rpx;
  display: block;
  text-align: center;
}

.progress-stats {
  display: flex;
  justify-content: space-around;
  margin-bottom: 32rpx;
}

.stat-item {
  text-align: center;
}

.stat-value {
  font-size: 56rpx;
  font-weight: bold;
  color: gold;
  display: block;
}

.stat-label {
  font-size: 24rpx;
  opacity: 0.7;
  margin-top: 8rpx;
  display: block;
}

.progress-bar {
  height: 16rpx;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 8rpx;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, gold, #ffaa00);
  border-radius: 8rpx;
  transition: width 0.3s ease;
}

/* 章节 - 标题在时间轴外面 */
.chapter-section {
  margin-bottom: 48rpx;
}

.chapter-header {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 32rpx;
  padding-left: 8rpx;
}

.chapter-badge {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
  padding: 10rpx 24rpx;
  border-radius: 40rpx;
  font-size: 24rpx;
  font-weight: bold;
  flex-shrink: 0;
}

.chapter-name {
  font-size: 30rpx;
  font-weight: bold;
  color: rgba(255, 255, 255, 0.9);
}

/* 时间轴包裹器 - 左右各占50% */
.timeline-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
}

/* 中间竖线 */
.timeline-line {
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: 4rpx;
  background: linear-gradient(180deg, #667eea, #764ba2);
  transform: translateX(-50%);
  z-index: 1;
}

/* 每一行事件 */
.timeline-row {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
  position: relative;
  z-index: 2;
}

/* 左侧事件：卡片在左，圆点在右 */
.timeline-row.row-left {
  flex-direction: row;
}

/* 右侧事件：圆点在左，卡片在右 */
.timeline-row.row-right {
  flex-direction: row;
}

/* 卡片侧 - 占50%宽度 */
.card-side {
  width: 50%;
  box-sizing: border-box;
}

.row-left .card-side {
  padding-right: 16rpx;
  display: flex;
  justify-content: flex-end;
}

.row-right .card-side {
  padding-left: 16rpx;
  display: flex;
  justify-content: flex-start;
}

/* 圆点侧 - 占50%宽度 */
.dot-side {
  width: 50%;
  display: flex;
  align-items: center;
  position: relative;
}

/* 左侧事件：圆点贴在dot-side左边缘，然后左移一半宽度，让中心对齐50% */
.row-left .dot-side {
  justify-content: flex-start;
}

.row-left .dot-side .timeline-dot {
  transform: translateX(-50%);
}

/* 右侧事件：圆点贴在dot-side右边缘，然后右移一半宽度，让中心对齐50% */
.row-right .dot-side {
  justify-content: flex-end;
}

.row-right .dot-side .timeline-dot {
  transform: translateX(50%);
}

.timeline-dot {
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  background: #888;
  border: 4rpx solid rgba(255, 255, 255, 0.3);
  z-index: 3;
}

.timeline-dot.unlocked {
  background: gold;
  box-shadow: 0 0 16rpx rgba(255, 215, 0, 0.6);
}

/* 事件卡片 */
.event-card {
  display: flex;
  align-items: center;
  gap: 12rpx;
  width: 300rpx;
  background: rgba(255, 255, 255, 0.08);
  border: 2rpx solid rgba(255, 255, 255, 0.15);
  border-radius: 16rpx;
  padding: 14rpx 16rpx;
  box-sizing: border-box;
}

.event-card.unlocked {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 215, 0, 0.25);
}

.event-card.locked {
  opacity: 0.5;
}

/* 图标 */
.event-icon {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  flex-shrink: 0;
}

/* 文字区域 */
.event-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.event-date {
  font-size: 18rpx;
  color: gold;
  font-weight: bold;
  display: block;
  line-height: 1.2;
  margin-bottom: 2rpx;
}

.event-title {
  font-size: 24rpx;
  font-weight: bold;
  color: white;
  display: block;
  line-height: 1.2;
  margin-bottom: 2rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.event-brief {
  font-size: 18rpx;
  color: rgba(255, 255, 255, 0.5);
  display: block;
  line-height: 1.2;
  margin-bottom: 2rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.event-status {
  font-size: 16rpx;
  display: block;
}

.event-status.unlocked {
  color: #4ade80;
}

.event-status.locked {
  color: rgba(255, 255, 255, 0.35);
}

/* 加载更多 */
.load-more-section {
  display: flex;
  justify-content: center;
  padding: 32rpx 0 48rpx;
}

.load-more-btn {
  display: flex;
  align-items: center;
  gap: 12rpx;
  background: rgba(255, 255, 255, 0.1);
  border: 2rpx solid rgba(255, 255, 255, 0.2);
  border-radius: 32rpx;
  padding: 20rpx 40rpx;
}

.load-more-text {
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.7);
}

.load-more-arrow {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.5);
}
</style>
