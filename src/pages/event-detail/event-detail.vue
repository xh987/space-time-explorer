<template>
  <view class="event-detail-page">
    <!-- 导航栏组件 -->
    <NavBar :title="event?.title || '事件详情'" :bgColor="event?.color || '#667eea'" textColor="white" @back="goBack" />

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <view v-if="event" class="detail-content">
      <!-- 顶部信息卡片 -->
      <view class="hero-card" :style="{ background: `linear-gradient(135deg, ${event.color} 0%, ${darkenColor(event.color, 20)} 100%)` }">
        <view class="hero-icon">{{ event.icon }}</view>
        <view class="hero-info">
          <text class="hero-date">{{ event.date }}</text>
          <text class="hero-title">{{ event.title }}</text>
        </view>
      </view>

      <!-- 基本信息卡片 -->
      <view class="info-card">
        <text class="info-title">📍 基本信息</text>
        <view class="info-grid">
          <view class="info-item" v-if="event.location">
            <text class="info-label">地点</text>
            <text class="info-value">{{ event.location }}</text>
          </view>
          <view class="info-item" v-if="event.figures && event.figures.length > 0">
            <text class="info-label">人物</text>
            <text class="info-value">{{ event.figures.join('、') }}</text>
          </view>
          <view class="info-item" v-if="event.chapter">
            <text class="info-label">章节</text>
            <text class="info-value">{{ event.chapter }}</text>
          </view>
        </view>
      </view>

      <!-- 标签页卡片 - 改为垂直布局更直观 -->
      <view class="content-card">
        <!-- 概览 -->
        <view class="content-section">
          <view class="section-header" :style="{ borderLeftColor: event.color }">
            <text class="section-icon">📖</text>
            <text class="section-title">事件简介</text>
          </view>
          <text class="section-text">{{ event.brief }}</text>
        </view>

        <!-- 起因 -->
        <view v-if="event.cause" class="content-section">
          <view class="section-header" :style="{ borderLeftColor: event.color }">
            <text class="section-icon">🔍</text>
            <text class="section-title">事件起因</text>
          </view>
          <text class="section-text">{{ event.cause }}</text>
        </view>

        <!-- 经过 -->
        <view v-if="event.process" class="content-section">
          <view class="section-header" :style="{ borderLeftColor: event.color }">
            <text class="section-icon">⚡</text>
            <text class="section-title">事件经过</text>
          </view>
          <text class="section-text">{{ event.process }}</text>
        </view>

        <!-- 结果 -->
        <view v-if="event.result" class="content-section">
          <view class="section-header" :style="{ borderLeftColor: event.color }">
            <text class="section-icon">🎯</text>
            <text class="section-title">事件结果</text>
          </view>
          <text class="section-text">{{ event.result }}</text>
        </view>

        <!-- 背景 -->
        <view v-if="event.background" class="content-section">
          <view class="section-header" :style="{ borderLeftColor: event.color }">
            <text class="section-icon">🌍</text>
            <text class="section-title">历史背景</text>
          </view>
          <text class="section-text">{{ event.background }}</text>
        </view>

        <!-- 目的 -->
        <view v-if="event.purpose" class="content-section">
          <view class="section-header" :style="{ borderLeftColor: event.color }">
            <text class="section-icon">🎪</text>
            <text class="section-title">事件目的</text>
          </view>
          <text class="section-text">{{ event.purpose }}</text>
        </view>

        <!-- 影响 -->
        <view v-if="event.impact" class="content-section">
          <view class="section-header" :style="{ borderLeftColor: event.color }">
            <text class="section-icon">💫</text>
            <text class="section-title">历史影响</text>
          </view>
          <text class="section-text">{{ event.impact }}</text>
        </view>
      </view>

      <!-- 底部留白 -->
      <view class="bottom-space"></view>
    </view>

    <!-- 加载中或事件不存在 -->
    <view v-else class="empty-state">
      <text class="empty-icon">📭</text>
      <text class="empty-text">{{ loading ? '事件加载中…' : '事件不存在或已删除' }}</text>
      <view class="back-btn default" @tap="goBack">
        <text class="btn-text">返回</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { loadEventById } from '../../utils/timelineBookData'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { useNavBar } from '../../composables/useNavBar'
import { grantCollectible } from '../../utils/contentCoinPolicy'
import NavBar from '../../components/NavBar.vue'

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

const gameStore = useGameStore()
const userStore = useUserStore()

const eventId = ref('')
const event = ref(null)
const loading = ref(false)

// 事件详情已外置：按 id 前缀加载所属册，再取单条
const loadEvent = async () => {
  if (!eventId.value) return
  loading.value = true
  event.value = await loadEventById(eventId.value)
  loading.value = false
  if (!event.value) return
  // 首次阅读：写已读集合 + 发收藏印各一次；重复进入只读不重复发
  if (gameStore.markEventRead(eventId.value)) {
    const gotSeal = grantCollectible(userStore, 'seal-first-read')
    uni.showToast({ title: gotSeal ? '首次阅读 · 获得「收藏印」' : '首次阅读 · 已收录', icon: 'none' })
  }
}

// 页面加载时获取参数
onLoad((options) => {
  eventId.value = options?.id || ''
  loadEvent()
})

// 颜色加深函数
const darkenColor = (color, percent) => {
  const num = parseInt(color.replace('#', ''), 16)
  const amt = Math.round(2.55 * percent)
  const R = Math.max((num >> 16) - amt, 0)
  const G = Math.max((num >> 8 & 0x00FF) - amt, 0)
  const B = Math.max((num & 0x0000FF) - amt, 0)
  return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)
}

// 返回
const goBack = () => {
  uni.navigateBack()
}
</script>

<style lang="scss" scoped>
.event-detail-page {
  min-height: calc(100 * var(--vh1));
  background: $c-bg;
}

/* 内容区域 */
.detail-content {
  padding: $spr-24;
}

/* 顶部信息卡片 */
.hero-card {
  border-radius: $rr-32;
  padding: $spr-40;
  color: $c-white;
  margin-bottom: $spr-24;
  display: flex;
  align-items: center;
  gap: $spr-32;
  box-shadow: $shadow-2;
}

.hero-icon {
  width: 120rpx;
  height: 120rpx;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 56rpx;
  flex-shrink: 0;
}

.hero-info {
  flex: 1;
  min-width: 0;
}

.hero-date {
  font-size: 26rpx;
  opacity: 0.9;
  margin-bottom: 8rpx;
  font-weight: 500;
  display: block;
}

.hero-title {
  font-size: 36rpx;
  font-weight: bold;
  line-height: 1.3;
  display: block;
}

/* 基本信息卡片 */
.info-card {
  background: $c-surface;
  border-radius: $rr-24;
  padding: $spr-32;
  margin-bottom: $spr-24;
  box-shadow: $shadow-1;
}

.info-title {
  font-size: 30rpx;
  font-weight: bold;
  color: $c-gray-900;
  margin-bottom: $spr-24;
  display: block;
}

.info-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 24rpx;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  min-width: 160rpx;
  flex: 1;
}

.info-label {
  font-size: 24rpx;
  color: $c-gray-500;
}

.info-value {
  font-size: 28rpx;
  color: $c-gray-900;
  font-weight: 500;
  line-height: 1.4;
}

/* 内容卡片 - 改为垂直布局 */
.content-card {
  background: $c-surface;
  border-radius: $rr-24;
  padding: $spr-32;
  margin-bottom: $spr-24;
  box-shadow: $shadow-1;
}

.content-section {
  margin-bottom: 40rpx;
}

.content-section:last-child {
  margin-bottom: 0;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 24rpx;
  padding-left: 24rpx;
  border-left: 8rpx solid;
}

.section-icon {
  font-size: 36rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: bold;
  color: $c-gray-900;
}

.section-text {
  font-size: 28rpx;
  color: $c-gray-600;
  line-height: 1.8;
  text-align: justify;
  display: block;
  padding-left: 24rpx;
}

.back-btn {
  height: 88rpx;
  border-radius: $rr-pill;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.15);
}

.back-btn.default {
  background: $c-brand-light;
  padding: 0 64rpx;
}

.btn-text {
  color: $c-white;
  font-size: 30rpx;
  font-weight: 500;
}

/* 底部留白：叠加安全区，刘海机型滚到底不贴边 */
.bottom-space {
  height: calc(40rpx + env(safe-area-inset-bottom));
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 160rpx 40rpx;
  text-align: center;
}

.empty-icon {
  font-size: 128rpx;
  margin-bottom: 32rpx;
}

.empty-text {
  font-size: 32rpx;
  color: $c-gray-500;
  margin-bottom: 48rpx;
  display: block;
}

/* 响应式调整 */
@media (max-width: 375px) {
  .detail-content {
    padding: 20rpx;
  }

  .hero-card {
    padding: 32rpx;
  }

  .hero-icon {
    width: 104rpx;
    height: 104rpx;
    font-size: 48rpx;
  }

  .hero-title {
    font-size: 32rpx;
  }

  .info-grid {
    flex-direction: column;
    gap: 20rpx;
  }

  .info-item {
    min-width: auto;
  }

  .content-card {
    padding: 28rpx;
  }

  .section-text {
    font-size: 26rpx;
  }
}

</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="pages/event-detail/event-detail"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
