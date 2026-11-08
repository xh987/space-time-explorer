<template>
  <view class="atlas-page">
    <view class="atlas-header">
      <text class="atlas-count">已收录 {{ atlasProgress.collected }}/{{ atlasProgress.total }}</text>
      <text class="atlas-hint">每课三关全部通关后自动收录</text>
    </view>

    <view class="hall">
      <view class="hall-head">
        <text class="hall-title">收藏馆</text>
        <text class="hall-percent">{{ hallPercent }}%</text>
      </view>
      <view class="hall-track">
        <view class="hall-fill" :style="{ width: hallPercent + '%' }"></view>
      </view>
      <view class="hall-milestones">
        <view
          v-for="m in milestones"
          :key="m.id"
          class="hall-item"
          :class="{ reached: m.reached }"
        >
          <text class="hall-item-num">{{ m.current }}/{{ m.target }}</text>
          <text class="hall-item-label">{{ m.label }}</text>
        </view>
      </view>
    </view>

    <view v-if="collectedCount === 0" class="atlas-empty-wrap">
      <EmptyState
        emoji="📭"
        title="还没有收录内容"
        desc="每课三关全部通关后自动收录"
      />
    </view>

    <view v-else class="atlas-groups">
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
              v-for="chapter in group.collectedChapters"
              :key="chapter.tag"
              class="atlas-card collected"
              :style="{ borderColor: group.color }"
              @tap="openChapter(group, chapter)"
            >
              <text class="card-tag">{{ chapter.tag }}</text>
              <text class="card-name">{{ chapter.name }}</text>
              <view class="card-stars">
                <view
                  v-for="n in 3"
                  :key="n"
                  class="app-icon icon-star card-star"
                  :class="{ active: chapter.perfect >= n }"
                ></view>
              </view>
            </view>

            <view v-if="group.lockedCount > 0" class="atlas-locked-row" @tap="toastLocked">
              <view class="app-icon icon-lock locked-icon"></view>
              <text class="locked-text">未收录 · {{ group.lockedCount }} 张</text>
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

        <view v-if="detail.points.length" class="detail-block">
          <text class="detail-label">考点 · {{ detail.points.length }}</text>
          <view class="detail-points">
            <text
              v-for="(point, index) in detail.points"
              :key="point"
              class="detail-point"
            >{{ index + 1 }}. {{ point }}</text>
          </view>
        </view>

        <view class="detail-block">
          <text class="detail-label">开场</text>
          <text class="detail-text">{{ detail.open || '暂无引子' }}</text>
        </view>

        <view v-if="detail.close" class="detail-block">
          <text class="detail-label">收束</text>
          <text class="detail-text">{{ detail.close }}</text>
        </view>

        <view class="detail-block">
          <text class="detail-label">星数</text>
          <view class="detail-stars">
            <view
              v-for="n in 3"
              :key="n"
              class="app-icon icon-star card-star detail-star"
              :class="{ active: detail.chapter.perfect >= n }"
            ></view>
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
import { ATLAS_TOTAL, buildAtlasGroups, getAtlasProgress } from '../../utils/knowledgeAtlas'
import { getStoryIntro, loadStoryBook } from '../../utils/storyIntro'
import biochemPoints from '../../data/biochem-knowledge-points.json'
import EmptyState from '../../components/EmptyState.vue'

const store = useGameStore()

// 收藏馆里程碑：只读展示图鉴收录数据，不写存档字段
const ATLAS_MILESTONES = [
  { id: 'atlas_50', target: 50 },
  { id: 'atlas_150', target: 150 },
  { id: 'atlas_247', target: ATLAS_TOTAL }
]

// 已收录置顶：每组只渲染已收录卡，未收录折叠为一行计数
const subjects = computed(() =>
  buildAtlasGroups(store.levelProgress).map(section => ({
    ...section,
    volumes: section.volumes.map(group => {
      const collectedChapters = group.chapters
        .filter(chapter => chapter.collected)
        .sort((a, b) => a.num - b.num)
      return {
        ...group,
        collectedChapters,
        lockedCount: group.chapters.length - collectedChapters.length
      }
    })
  }))
)
const atlasProgress = computed(() => getAtlasProgress(store.levelProgress))
const collectedCount = computed(() => atlasProgress.value.collected)

const hallPercent = computed(() => atlasProgress.value.percent)
const milestones = computed(() => ATLAS_MILESTONES.map(m => ({
  ...m,
  current: Math.min(collectedCount.value, m.target),
  reached: collectedCount.value >= m.target,
  label: '收录'
})))

const detail = ref(null)
let detailToken = 0

const openChapter = async (group, chapter) => {
  if (!chapter.collected) {
    uni.showToast({ title: '通关后收录', icon: 'none' })
    return
  }
  // 引子按册懒取；等待期间不留半截弹窗，取不到时按无剧情展示
  const token = ++detailToken
  const subjectPoints = biochemPoints[group.subject] || {}
  await loadStoryBook(group.subject, group.key)
  if (token !== detailToken) return
  const story = getStoryIntro(group.subject, group.key, chapter.tag)
  detail.value = {
    chapter,
    points: subjectPoints[chapter.tag] || [],
    open: story ? story.open : '',
    close: story ? story.close : ''
  }
}

const toastLocked = () => {
  uni.showToast({ title: '通关后收录', icon: 'none' })
}

const closeDetail = () => {
  detailToken++
  detail.value = null
}
</script>

<style lang="scss" scoped>
.atlas-page {
  min-height: 100vh;
  background: $c-bg;
  padding-bottom: $spr-40;
}

.atlas-header {
  background: $c-brand;
  padding: $spr-32 $spr-32 $spr-40;
  display: flex;
  flex-direction: column;
}

.atlas-count {
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-white;
}

.atlas-hint {
  margin-top: $spr-8;
  font-size: $fsr-24;
  color: $c-white;
}

.hall {
  margin: $spr-24 $spr-24 0;
  padding: $spr-24;
  background: $c-white;
  border-radius: 16rpx;
}

.hall-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.hall-title {
  font-size: $fsr-28;
  font-weight: bold;
  color: #2d3436;
}

.hall-percent {
  font-size: $fsr-24;
  color: $c-brand;
}

.hall-track {
  margin-top: 12rpx;
  height: 12rpx;
  border-radius: 6rpx;
  background: #eef0f4;
  overflow: hidden;
}

.hall-fill {
  height: 100%;
  background: $c-brand;
}

.hall-milestones {
  display: flex;
  margin-top: $spr-16;
}

.hall-item {
  flex: 1;
  margin-right: 8rpx;
  padding: 12rpx 0;
  border-radius: 10rpx;
  background: #f5f6fa;
  text-align: center;
}

.hall-item:last-child {
  margin-right: 0;
}

.hall-item.reached {
  background: #e8f5e9;
}

.hall-item-num {
  display: block;
  font-size: 22rpx;
  color: #636e72;
}

.hall-item.reached .hall-item-num {
  color: #27ae60;
}

.hall-item-label {
  display: block;
  margin-top: 4rpx;
  font-size: 20rpx;
  color: #95a5a6;
}

.atlas-empty-wrap {
  padding: $spr-24 $spr-24 0;
}

.atlas-groups {
  padding: 8rpx $spr-24 0;
}

.atlas-subject {
  margin-top: $spr-32;
}

.subject-header {
  display: flex;
  align-items: center;
  padding: 0 8rpx $spr-8;
}

.subject-icon {
  font-size: 34rpx;
  margin-right: 10rpx;
}

.subject-name {
  flex: 1;
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-gray-900;
}

.subject-count {
  font-size: $fsr-24;
  color: $c-gray-500;
}

.atlas-group {
  margin-top: $spr-24;
  background: $c-white;
  border-radius: $rr-16;
  padding: $spr-24 $spr-24;
  box-shadow: $shadow-1;
}

.group-header {
  display: flex;
  align-items: center;
  margin-bottom: $spr-24;
}

.group-icon {
  font-size: $fsr-32;
  margin-right: 10rpx;
}

.group-name {
  flex: 1;
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-gray-900;
}

.group-count {
  font-size: $fsr-24;
  color: $c-gray-500;
}

/* 3 列改 2 列：卡高 ≥104px（208rpx @390） */
.atlas-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: $spr-16;
}

.atlas-card {
  min-height: 208rpx;
  border-radius: $rr-12;
  background: $c-white;
  border: 2rpx solid $c-gray-200;
  padding: $spr-16 $spr-16;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.atlas-card.collected {
  background: $c-white;
}

.card-tag {
  font-size: 26rpx;
  color: $c-gray-500;
}

.card-name {
  margin-top: 6rpx;
  font-size: $fsr-28;
  color: $c-gray-900;
  text-align: center;
  line-height: 1.35;
}

.card-stars {
  margin-top: 10rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: $spr-8;
}

.card-star {
  width: 28rpx;
  height: 28rpx;
  color: $c-gray-300;
}

.card-star.active {
  color: $c-warning;
}

.detail-star {
  width: 40rpx;
  height: 40rpx;
}

.atlas-locked-row {
  grid-column: 1 / -1;
  height: 88rpx;
  border-radius: $rr-12;
  background: $c-gray-50;
  border: 2rpx dashed $c-gray-200;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: $spr-8;
}

.locked-icon {
  width: 28rpx;
  height: 28rpx;
  color: $c-gray-400;
}

.locked-text {
  font-size: $fsr-24;
  color: $c-gray-500;
}

.atlas-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(17, 24, 39, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.atlas-detail {
  width: 620rpx;
  max-height: 80vh;
  overflow-y: auto;
  background: $c-white;
  border-radius: $rr-16;
  padding: $spr-32;
  box-sizing: border-box;
}

.detail-head {
  display: flex;
  align-items: flex-start;
  padding-bottom: $spr-24;
  border-bottom: 1rpx solid $c-gray-100;
}

.detail-tag {
  font-size: $fsr-24;
  color: $c-gray-500;
  margin-right: $spr-16;
  margin-top: 6rpx;
}

.detail-name {
  flex: 1;
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-gray-900;
}

.detail-close {
  font-size: $fsr-36;
  color: $c-gray-500;
  padding: 0 8rpx;
}

.detail-block {
  margin-top: $spr-24;
}

.detail-label {
  display: block;
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-brand;
  margin-bottom: $spr-8;
}

.detail-text {
  font-size: $fsr-28;
  color: $c-gray-600;
  line-height: 1.6;
}

.detail-points {
  display: flex;
  flex-direction: column;
}

.detail-point {
  font-size: $fsr-28;
  color: $c-gray-600;
  line-height: 1.8;
}

.detail-stars {
  display: flex;
  align-items: center;
  gap: $spr-8;
}

.detail-star-text {
  margin-left: $spr-16;
  font-size: $fsr-28;
  color: $c-gray-500;
}
</style>
