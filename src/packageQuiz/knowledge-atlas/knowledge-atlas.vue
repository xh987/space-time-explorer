<template>
  <view class="atlas-page">
    <view class="atlas-header">
      <text class="atlas-title">知识图鉴</text>
      <text class="atlas-count">已收录 {{ collectedCount }}/{{ ATLAS_TOTAL }}</text>
      <text class="atlas-hint">每课三关全部通关后自动收录</text>
    </view>

    <view v-if="collectedCount === 0" class="atlas-empty">
      <text class="atlas-empty-icon">📭</text>
      <text class="atlas-empty-text">还没有收录内容，通关后自动收录</text>
    </view>

    <view class="atlas-groups">
      <view v-for="section in subjects" :key="section.id" class="atlas-subject">
        <view class="subject-header">
          <text class="subject-icon">{{ section.icon }}</text>
          <text class="subject-name">{{ section.name }}</text>
          <text class="subject-count">{{ section.collected }}/{{ section.total }}</text>
        </view>

        <view v-for="group in section.volumes" :key="section.id + '-' + group.key" class="atlas-group">
          <view class="group-header">
            <text class="group-icon">{{ group.icon }}</text>
            <text class="group-name">{{ group.name }}</text>
            <text class="group-count">{{ group.collected }}/{{ group.chapters.length }}</text>
          </view>

          <view class="atlas-grid">
            <view
              v-for="chapter in group.chapters"
              :key="chapter.tag"
              class="atlas-card"
              :class="{ collected: chapter.collected }"
              :style="chapter.collected ? { borderColor: group.color } : {}"
              @tap="openChapter(group, chapter)"
            >
              <template v-if="chapter.collected">
                <text class="card-tag">{{ chapter.tag }}</text>
                <text class="card-name">{{ chapter.name }}</text>
                <view class="card-stars">
                  <text
                    v-for="n in 3"
                    :key="n"
                    class="card-star"
                    :class="{ active: chapter.perfect >= n }"
                  >★</text>
                </view>
              </template>
              <template v-else>
                <text class="card-lock">🔒</text>
                <text class="card-locked-text">未解锁</text>
              </template>
            </view>
          </view>
        </view>
      </view>
    </view>

    <view v-if="detail" class="atlas-mask" @tap="closeDetail">
      <view class="atlas-detail" @tap.stop>
        <view class="detail-head">
          <text class="detail-tag">{{ detail.chapter.tag }}</text>
          <text class="detail-name">{{ detail.chapter.name }}</text>
          <text class="detail-close" @tap="closeDetail">×</text>
        </view>

        <view class="detail-block">
          <text class="detail-label">开场</text>
          <text class="detail-text">{{ detail.open }}</text>
        </view>

        <view class="detail-block">
          <text class="detail-label">收束</text>
          <text class="detail-text">{{ detail.close }}</text>
        </view>

        <view class="detail-block">
          <text class="detail-label">星数</text>
          <view class="detail-stars">
            <text
              v-for="n in 3"
              :key="n"
              class="card-star"
              :class="{ active: detail.chapter.perfect >= n }"
            >★</text>
            <text class="detail-star-text">{{ detail.chapter.totalStars }}/{{ detail.chapter.max }} 星</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useGameStore } from '../../stores'
import { ATLAS_TOTAL, buildAtlasGroups, countAtlasCollected } from '../../utils/knowledgeAtlas'
import { getStoryIntro } from '../../utils/storyIntro'

const store = useGameStore()

const subjects = computed(() => buildAtlasGroups(store.levelProgress))
const collectedCount = computed(() => countAtlasCollected(store.levelProgress))

const detail = ref(null)

const openChapter = (group, chapter) => {
  if (!chapter.collected) {
    uni.showToast({ title: '通关后收录', icon: 'none' })
    return
  }
  const story = getStoryIntro(group.subject, group.key, chapter.tag)
  detail.value = {
    chapter,
    open: story ? story.open : '',
    close: story ? story.close : ''
  }
}

const closeDetail = () => {
  detail.value = null
}
</script>

<style scoped>
.atlas-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding-bottom: 40rpx;
}

.atlas-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 36rpx 32rpx 40rpx;
  display: flex;
  flex-direction: column;
}

.atlas-title {
  font-size: 40rpx;
  font-weight: bold;
  color: #ffffff;
}

.atlas-count {
  margin-top: 12rpx;
  font-size: 30rpx;
  color: #ffffff;
}

.atlas-hint {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.8);
}

.atlas-empty {
  margin: 24rpx 24rpx 0;
  padding: 40rpx 24rpx;
  background: #ffffff;
  border-radius: 16rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.atlas-empty-icon {
  font-size: 56rpx;
}

.atlas-empty-text {
  margin-top: 12rpx;
  font-size: 28rpx;
  color: #888888;
}

.atlas-groups {
  padding: 8rpx 24rpx 0;
}

.atlas-subject {
  margin-top: 32rpx;
}

.subject-header {
  display: flex;
  align-items: center;
  padding: 0 8rpx 4rpx;
}

.subject-icon {
  font-size: 34rpx;
  margin-right: 10rpx;
}

.subject-name {
  flex: 1;
  font-size: 32rpx;
  font-weight: bold;
  color: #333333;
}

.subject-count {
  font-size: 24rpx;
  color: #999999;
}

.atlas-group {
  margin-top: 24rpx;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
}

.group-header {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
}

.group-icon {
  font-size: 32rpx;
  margin-right: 10rpx;
}

.group-name {
  flex: 1;
  font-size: 30rpx;
  font-weight: bold;
  color: #333333;
}

.group-count {
  font-size: 24rpx;
  color: #999999;
}

.atlas-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16rpx;
}

.atlas-card {
  min-height: 170rpx;
  border-radius: 12rpx;
  background: #f1f1f1;
  border: 2rpx solid #e2e2e2;
  padding: 16rpx 12rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.atlas-card.collected {
  background: #ffffff;
  border-width: 3rpx;
}

.card-tag {
  font-size: 22rpx;
  color: #888888;
}

.card-name {
  margin-top: 6rpx;
  font-size: 24rpx;
  color: #333333;
  text-align: center;
  line-height: 1.35;
}

.card-stars {
  margin-top: 10rpx;
  display: flex;
  flex-direction: row;
}

.card-star {
  font-size: 24rpx;
  color: #d9d9d9;
  margin: 0 2rpx;
}

.card-star.active {
  color: #f5a623;
}

.card-lock {
  font-size: 30rpx;
  color: #b5b5b5;
}

.card-locked-text {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #999999;
}

.atlas-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.atlas-detail {
  width: 620rpx;
  max-height: 80vh;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 32rpx;
  box-sizing: border-box;
}

.detail-head {
  display: flex;
  align-items: flex-start;
  padding-bottom: 20rpx;
  border-bottom: 1rpx solid #f0f0f0;
}

.detail-tag {
  font-size: 24rpx;
  color: #999999;
  margin-right: 12rpx;
  margin-top: 6rpx;
}

.detail-name {
  flex: 1;
  font-size: 32rpx;
  font-weight: bold;
  color: #333333;
}

.detail-close {
  font-size: 36rpx;
  color: #999999;
  padding: 0 8rpx;
}

.detail-block {
  margin-top: 24rpx;
}

.detail-label {
  display: block;
  font-size: 26rpx;
  font-weight: bold;
  color: #667eea;
  margin-bottom: 8rpx;
}

.detail-text {
  font-size: 28rpx;
  color: #444444;
  line-height: 1.6;
}

.detail-stars {
  display: flex;
  align-items: center;
}

.detail-star-text {
  margin-left: 12rpx;
  font-size: 26rpx;
  color: #666666;
}
</style>
