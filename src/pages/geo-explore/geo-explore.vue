<template>
  <view class="geo-explore-page">
    <!-- 导航栏组件 -->
    <NavBar title="🌍 地理探索图谱" bgColor="rgba(13, 27, 42, 0.95)" textColor="white" borderBottom="2rpx solid rgba(255, 255, 255, 0.1)" @back="goBack" />

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <view class="geo-content">
      <!-- 地图热点层：底图直接引用现有图片，圆点为 DOM 叠加 -->
      <view class="map-section">
        <view class="map-section-head">
          <text class="map-section-title">🗺️ 地图热点</text>
          <text class="map-section-sub">点热点直达该地第 1 关</text>
        </view>

        <scroll-view class="map-tabs" scroll-x :show-scrollbar="false">
          <view
            v-for="map in hotspotMaps"
            :key="map.key"
            class="map-tab"
            :class="{ active: currentMap.key === map.key }"
            @tap="switchMap(map.key)"
          >
            <text class="map-tab-name">{{ map.shortName }}</text>
            <text class="map-tab-count">{{ map.hotspots.length }} 热点</text>
          </view>
        </scroll-view>

        <view class="map-card">
          <view class="map-canvas">
            <image class="map-image" :src="getImageUrl(currentMap.image)" mode="aspectFit"></image>
            <view class="map-corner map-corner-tr"></view>
            <view class="map-corner map-corner-bl"></view>
            <view
              v-for="hotspot in currentMap.hotspots"
              :key="currentMap.key + '-' + hotspot.label"
              class="hotspot"
              :class="{ completed: isHotspotCompleted(hotspot), pressed: pressedHotspot === hotspot.label }"
              :style="{ left: hotspot.x + '%', top: hotspot.y + '%' }"
              @tap="enterHotspot(hotspot)"
              @touchstart="pressedHotspot = hotspot.label"
              @touchend="pressedHotspot = ''"
              @touchcancel="pressedHotspot = ''"
            >
              <view class="hotspot-dot"></view>
              <view class="hotspot-check">✓</view>
              <text class="hotspot-label">{{ hotspot.label }}</text>
            </view>
          </view>
          <view class="map-meta">
            <text class="map-meta-name">{{ currentMap.name }}</text>
            <text class="map-meta-desc">{{ currentMap.desc }}</text>
          </view>
          <view class="map-coverage">
            <text class="map-coverage-label">该图覆盖</text>
            <text class="map-coverage-text">{{ currentMapCoverage }}</text>
          </view>
        </view>
      </view>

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
              <text class="stat-label">本册课时</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ totalChapterCount }}</text>
              <text class="stat-label">地理四册</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ currentBook.imageChapterCount }}</text>
              <text class="stat-label">有图题课时</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ unlockedChapterCount }}</text>
              <text class="stat-label">已解锁</text>
            </view>
          </view>
          <view class="progress-bar">
            <view class="progress-fill" :style="{ width: chapterProgress + '%' }"></view>
          </view>
          <text class="progress-caption">地理四册共 {{ totalChapterCount }} 课，其中 {{ imageChapterCount }} 课有图题</text>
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

            <!-- 节点展开：导读 + 代表图 + 进关 -->
            <view v-if="expandedChapter === chapter.chapterTag" class="node-detail">
              <view v-if="getChapterNote(chapter)" class="detail-note">
                <text class="detail-note-text">{{ getChapterNote(chapter).text }}</text>
              </view>
              <view v-if="chapter.image" class="detail-image" @tap="openPreview(chapter)">
                <image class="detail-image-img" :src="getImageUrl(chapter.image)" mode="widthFix"></image>
                <text class="detail-image-hint">点击放大</text>
              </view>
              <view v-else class="detail-no-image">
                <image class="detail-no-image-art" src="/static/art/empty/no-map-question.webp" mode="widthFix"></image>
                <text class="detail-no-image-text">本课暂无图题，不显示占位图</text>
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

    <!-- 代表图放大遮罩 -->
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
import { geoExploreBooks, geoExploreTotalChapters, geoExploreImageChapterCount } from '../../utils/geoExploreChapterData'
import { loadGeoChapterNotes } from '../../utils/geoChapterNotes'
import { geoHotspotMaps, getMapCoverage } from '../../utils/geoHotspotData'
import { getImageUrl, getUnlockedChapters, parseLevelId } from '../../utils/questionConfig'
import NavBar from '../../components/NavBar.vue'
import { useNavBar } from '../../composables/useNavBar'

const store = useGameStore()

const { navBarPlaceholderHeight } = useNavBar()

const books = geoExploreBooks
const totalChapterCount = geoExploreTotalChapters
// 有图题课时（四册合计）：与图鉴的「全学科课数」是两个不同口径，展示时带单位区分
const imageChapterCount = geoExploreImageChapterCount
const currentBookKey = ref(books[0].key)
const expandedChapter = ref(null)

const currentBook = computed(() => {
  return books.find(book => book.key === currentBookKey.value) || books[0]
})

// 地图热点层：6 张底图共享同一套交互，底图不复制、不重画
const hotspotMaps = geoHotspotMaps
const currentMapKey = ref(hotspotMaps[0].key)
const pressedHotspot = ref('')

const currentMap = computed(() => {
  return hotspotMaps.find(map => map.key === currentMapKey.value) || hotspotMaps[0]
})

const currentMapCoverage = computed(() => getMapCoverage(currentMap.value))

const switchMap = (key) => {
  currentMapKey.value = key
  pressedHotspot.value = ''
}

// 完成态只看热点对应课的第 1 关，与页面进关目标一致
const isHotspotCompleted = (hotspot) => {
  const progress = store.levelProgress && store.levelProgress[hotspot.levelId]
  return !!(progress && progress.completed)
}

const findBookByChapter = (chapter) => {
  return books.find(book => chapter >= book.range[0] && chapter <= book.range[1])
}

// 已解锁章节：与探险地图同一判定口径
const unlockedChapters = computed(() => getUnlockedChapters(store.unlockedLevels || [], 'geography'))

const isChapterUnlocked = (chapter) => unlockedChapters.value.includes(chapter.chapterTag)

// 章节进度门槛：第 1 课、本课已有答题记录、或上一课已通关，才算真正可进入
const isGeographyChapterId = (id, chapterNum) => {
  const parsed = parseLevelId(id)
  return !!(parsed && parsed.subjectId === 'geography' && parsed.chapter === chapterNum)
}

const hasChapterProgress = (chapterNum) => {
  const progress = store.levelProgress || {}
  return Object.keys(progress).some(id => isGeographyChapterId(id, chapterNum))
}

const isPrevChapterCleared = (chapterNum) => {
  const progress = store.levelProgress || {}
  return Object.keys(progress).some(id => {
    if (!isGeographyChapterId(id, chapterNum - 1)) return false
    const parsed = parseLevelId(id)
    // 上一课最后一关通关，才视为整课通过
    return !!(parsed && parsed.level === 3 && progress[id] && progress[id].completed)
  })
}

const canEnterChapter = (chapter) => {
  const chapterNum = Number(chapter.chapterNum || chapter.chapter) || 0
  if (chapterNum <= 1) return true
  return hasChapterProgress(chapterNum) || isPrevChapterCleared(chapterNum)
}

// 热点直达该 levelId 的第 1 关；解锁与进度门槛不满足时只提示，不跳转
const enterHotspot = (hotspot) => {
  pressedHotspot.value = ''
  const unlocked = isChapterUnlocked({ chapterTag: hotspot.chapterTag })
    && (store.unlockedLevels || []).includes(hotspot.levelId)
    && canEnterChapter({ chapterNum: hotspot.chapter })
  if (!unlocked) {
    uni.showToast({ title: '该课尚未解锁，请先完成上一课', icon: 'none' })
    return
  }
  const book = findBookByChapter(hotspot.chapter)
  if (!book) return
  uni.navigateTo({
    url: '/packageQuiz/adventure-map/adventure-map?subject=geography&volume='
      + book.volume + '&chapter=' + encodeURIComponent(hotspot.chapterTag)
      + '&levelId=' + hotspot.levelId
  })
}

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

const chapterNotes = ref({})

const toggleChapter = async (chapter) => {
  expandedChapter.value = expandedChapter.value === chapter.chapterTag ? null : chapter.chapterTag
  if (!expandedChapter.value) return
  chapterNotes.value = await loadGeoChapterNotes()
}

// 课节点导读：内容与题 id 均来自独立数据文件，展开时按需加载
const getChapterNote = (chapter) => chapterNotes.value[chapter.chapterTag] || null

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

// 节点直达该课真实第 1 关；解锁与进度门槛不满足时只提示，不跳转
const enterChapter = (chapter) => {
  if (!isChapterUnlocked(chapter) || !canEnterChapter(chapter)) {
    uni.showToast({ title: '该课尚未解锁，请先完成上一课', icon: 'none' })
    return
  }
  uni.navigateTo({
    url: '/packageQuiz/adventure-map/adventure-map?subject=geography&volume='
      + currentBook.value.volume + '&chapter=' + encodeURIComponent(chapter.chapterTag)
      + '&levelId=' + chapter.levelId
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
.geo-explore-page {
  min-height: calc(100 * var(--vh1));
  background: linear-gradient(135deg, #0d1b2a 0%, #1b3a4b 50%, #2c5f2d 100%);
}

.geo-content {
  padding: 32rpx;
  padding-bottom: 200rpx;
}

/* 地图热点层 */
.map-section {
  margin-bottom: 36rpx;
}

.map-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 16rpx;
}

.map-section-title {
  font-size: 30rpx;
  font-weight: bold;
  color: white;
}

.map-section-sub {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.55);
}

.map-tabs {
  white-space: nowrap;
  margin-bottom: 16rpx;
}

.map-tab {
  display: inline-block;
  min-height: 88rpx;
  padding: 12rpx 22rpx;
  margin-right: 12rpx;
  border-radius: 16rpx;
  background: rgba(255, 255, 255, 0.08);
  border: 2rpx solid rgba(255, 255, 255, 0.15);
}

.map-tab.active {
  background: rgba(56, 189, 248, 0.18);
  border-color: rgba(56, 189, 248, 0.6);
}

.map-tab-name {
  display: block;
  font-size: 24rpx;
  font-weight: bold;
  color: white;
}

.map-tab-count {
  display: block;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.55);
  margin-top: 4rpx;
}

.map-card {
  background: rgba(255, 255, 255, 0.08);
  border: 2rpx solid rgba(255, 255, 255, 0.18);
  border-radius: 24rpx;
  padding: 14rpx;
}

.map-canvas {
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

.map-image {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
}

/* 图版角标：不参与点击，只做“装裱”观感 */
.map-canvas::before,
.map-canvas::after {
  content: '';
  position: absolute;
  width: 30rpx;
  height: 30rpx;
  border: 3rpx solid rgba(192, 149, 60, 0.9);
  z-index: 3;
  pointer-events: none;
}
.map-canvas::before {
  left: 10rpx;
  top: 10rpx;
  border-right: 0;
  border-bottom: 0;
  border-radius: 8rpx 0 0 0;
}
.map-canvas::after {
  right: 10rpx;
  bottom: 10rpx;
  border-left: 0;
  border-top: 0;
  border-radius: 0 0 8rpx 0;
}

/* 补齐右上、左下两角：token 与左上/右下及时间轴图卡同源 */
.map-corner {
  position: absolute;
  width: 30rpx;
  height: 30rpx;
  border: 3rpx solid rgba(192, 149, 60, 0.9);
  z-index: 3;
  pointer-events: none;
}
.map-corner-tr {
  right: 10rpx;
  top: 10rpx;
  border-left: 0;
  border-bottom: 0;
  border-radius: 0 8rpx 0 0;
}
.map-corner-bl {
  left: 10rpx;
  bottom: 10rpx;
  border-right: 0;
  border-top: 0;
  border-radius: 0 0 0 8rpx;
}

/* 热点：DOM 圆点叠在底图上，热区 44px，视觉圆点 32px */
.hotspot {
  position: absolute;
  width: 44px;
  height: 44px;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2;
}

.hotspot-dot {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(14, 165, 233, 0.88);
  border: 3rpx solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.hotspot:hover .hotspot-dot {
  transform: scale(1.12);
  box-shadow: 0 0 0 5px rgba(56, 189, 248, 0.35);
}

.hotspot:active .hotspot-dot,
.hotspot.pressed .hotspot-dot {
  transform: scale(0.9);
}

/* 完成态：中性色 + 角标，与探险地图已通关章节一致 */
.hotspot.completed .hotspot-dot {
  background: #e2e8f0;
  border-color: #94a3b8;
}

.hotspot-check {
  position: absolute;
  right: 1px;
  top: 1px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #475569;
  color: white;
  font-size: 12px;
  line-height: 16px;
  text-align: center;
  display: none;
}

.hotspot.completed .hotspot-check {
  display: block;
}

.hotspot-label {
  position: absolute;
  top: calc(50% + 21px);
  left: 50%;
  transform: translateX(-50%);
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  background: rgba(15, 23, 42, 0.72);
  color: white;
  font-size: 24rpx;
  line-height: 24rpx;
  white-space: nowrap;
  pointer-events: none;
}

.map-meta {
  padding: 16rpx 8rpx 0;
}

.map-meta-name {
  display: block;
  font-size: 26rpx;
  font-weight: bold;
  color: white;
}

.map-meta-desc {
  display: block;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.55);
  margin-top: 4rpx;
}

.map-coverage {
  margin-top: 12rpx;
  padding: 12rpx 16rpx;
  border-radius: 12rpx;
  background: rgba(255, 255, 255, 0.06);
}

.map-coverage-label {
  display: block;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.5);
  margin-bottom: 4rpx;
}

.map-coverage-text {
  display: block;
  font-size: 24rpx;
  color: #7dd3fc;
  line-height: 32rpx;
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
  font-size: 24rpx;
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
  background: linear-gradient(90deg, #4ade80, #22c55e);
  border-radius: 6rpx;
  transition: width 0.3s ease;
}

.progress-caption {
  display: block;
  margin-top: 14rpx;
  font-size: 24rpx;
  opacity: 0.7;
  text-align: center;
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
  font-size: 24rpx;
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

.detail-note {
  margin-bottom: 16rpx;
  padding: 18rpx 20rpx;
  border-left: 6rpx solid #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  border-radius: 12rpx;
}

.detail-note-text {
  display: block;
  font-size: 24rpx;
  line-height: 1.65;
  color: rgba(255, 255, 255, 0.9);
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
  font-size: 24rpx;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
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
  :global(uni-page[data-page="pages/geo-explore/geo-explore"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
