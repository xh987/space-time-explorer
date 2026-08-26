<template>
  <view class="geo-explore-page">
    <!-- 导航栏组件 -->
    <NavBar title="🌍 地理探索图谱" bgColor="rgba(26, 26, 46, 0.95)" textColor="white" borderBottom="2rpx solid rgba(255, 255, 255, 0.1)" @back="goBack" />

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <view class="geo-content">
      <!-- 空间层级切换 -->
      <view class="level-switcher">
        <view
          v-for="level in levelOptions"
          :key="level.key"
          class="level-tab"
          :class="{ active: currentLevel === level.key }"
          @tap="switchLevel(level.key)"
        >
          <text class="level-tab-icon">{{ level.icon }}</text>
          <text class="level-tab-label">{{ level.label }}</text>
          <text class="level-tab-desc">{{ level.desc }}</text>
        </view>
      </view>

      <!-- 解锁进度卡片 -->
      <view class="progress-overview">
        <view class="progress-card">
          <text class="progress-title">探索解锁进度</text>
          <view class="progress-stats">
            <view class="stat-item">
              <text class="stat-value">{{ unlockProgress.unlocked }}</text>
              <text class="stat-label">已解锁</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ unlockProgress.total }}</text>
              <text class="stat-label">总节点</text>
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

      <!-- 空间层级主体 -->
      <view
        v-for="(levelNodes, level, levelIndex) in groupedNodes"
        :key="level"
        class="level-section"
      >
        <!-- 层级标题 -->
        <view class="level-header">
          <view class="level-badge">{{ level }}</view>
          <text class="level-name">{{ getLevelDesc(level) }}</text>
        </view>

        <!-- 探索节点区域 -->
        <view class="explore-wrapper">
          <!-- 中间竖线 -->
          <view class="explore-line"></view>

          <!-- 节点列表 -->
          <view
            v-for="(node, index) in levelNodes"
            :key="node.id"
            class="explore-row"
            :class="index % 2 === 0 ? 'row-left' : 'row-right'"
          >
            <!-- 左侧节点（偶数） -->
            <template v-if="index % 2 === 0">
              <view class="card-side">
                <view
                  class="node-card"
                  :class="{ unlocked: isNodeUnlocked(node.id), locked: !isNodeUnlocked(node.id) }"
                  @tap="viewNodeDetail(node)"
                >
                  <view class="node-icon" :style="{ background: isNodeUnlocked(node.id) ? node.color : '#888' }">
                    <text>{{ isNodeUnlocked(node.id) ? node.icon : '🔒' }}</text>
                  </view>
                  <view class="node-text">
                    <text class="node-title">{{ node.title }}</text>
                    <text class="node-brief">{{ node.brief }}</text>
                    <text class="node-level">{{ node.level }}</text>
                    <text class="node-status" :class="{ unlocked: isNodeUnlocked(node.id), locked: !isNodeUnlocked(node.id) }">
                      {{ isNodeUnlocked(node.id) ? '✅ 已解锁' : '🔒 通关' + node.unlockLevel + '解锁' }}
                    </text>
                  </view>
                </view>
              </view>
              <view class="dot-side">
                <view class="explore-dot" :class="{ unlocked: isNodeUnlocked(node.id) }"></view>
              </view>
            </template>

            <!-- 右侧节点（奇数） -->
            <template v-if="index % 2 === 1">
              <view class="dot-side">
                <view class="explore-dot" :class="{ unlocked: isNodeUnlocked(node.id) }"></view>
              </view>
              <view class="card-side">
                <view
                  class="node-card"
                  :class="{ unlocked: isNodeUnlocked(node.id), locked: !isNodeUnlocked(node.id) }"
                  @tap="viewNodeDetail(node)"
                >
                  <view class="node-icon" :style="{ background: isNodeUnlocked(node.id) ? node.color : '#888' }">
                    <text>{{ isNodeUnlocked(node.id) ? node.icon : '🔒' }}</text>
                  </view>
                  <view class="node-text">
                    <text class="node-title">{{ node.title }}</text>
                    <text class="node-brief">{{ node.brief }}</text>
                    <text class="node-level">{{ node.level }}</text>
                    <text class="node-status" :class="{ unlocked: isNodeUnlocked(node.id), locked: !isNodeUnlocked(node.id) }">
                      {{ isNodeUnlocked(node.id) ? '✅ 已解锁' : '🔒 通关' + node.unlockLevel + '解锁' }}
                    </text>
                  </view>
                </view>
              </view>
            </template>
          </view>
        </view>
      </view>

      <!-- 加载更多按钮 -->
      <view class="load-more-section" v-if="hasMoreLevels">
        <view class="load-more-btn" @tap="loadMore">
          <text class="load-more-text">展开更多层级（剩余{{ remainingLevels }}层）</text>
          <text class="load-more-arrow">▼</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useGameStore } from '../../stores'
import { geoExploreNodes, geoLevels, getNodeById, getUnlockProgress } from '../../utils/geoExploreData'
import NavBar from '../../components/NavBar.vue'
import { useNavBar } from '../../composables/useNavBar'

const store = useGameStore()

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

// 空间层级切换
const currentLevel = ref('all')

const levelOptions = [
  { key: 'all', label: '全部层级', desc: '太阳系→中国', icon: '🌍' },
  { key: 'solar', label: '太阳系', desc: '宇宙视角', icon: '🌌' },
  { key: 'earth', label: '地球', desc: '行星视角', icon: '🌍' },
  { key: 'world', label: '世界地图', desc: '全球视角', icon: '🗺️' },
  { key: 'china', label: '中国地图', desc: '国家视角', icon: '🇨🇳' }
]

// 层级描述映射
const levelDescMap = {
  '太阳系': '🌌 从宇宙看地球',
  '地球': '🌍 认识我们的星球',
  '世界地图': '🗺️ 探索全球地理',
  '中国地图': '🇨🇳 了解祖国大地'
}

// 分页/懒加载：每页显示的层级数
const PAGE_SIZE = 2
const displayedLevelCount = ref(PAGE_SIZE)

// 根据当前层级筛选节点
const allGroupedNodes = computed(() => {
  const result = {}
  Object.entries(geoExploreNodes).forEach(([level, nodes]) => {
    if (currentLevel.value === 'all') {
      result[level] = nodes
    } else if (currentLevel.value === 'solar' && level === '太阳系') {
      result[level] = nodes
    } else if (currentLevel.value === 'earth' && level === '地球') {
      result[level] = nodes
    } else if (currentLevel.value === 'world' && level === '世界地图') {
      result[level] = nodes
    } else if (currentLevel.value === 'china' && level === '中国地图') {
      result[level] = nodes
    }
  })
  return result
})

// 当前层级切换时重置分页
const switchLevel = (key) => {
  currentLevel.value = key
  displayedLevelCount.value = PAGE_SIZE
}

// 分页后的分组节点
const groupedNodes = computed(() => {
  const entries = Object.entries(allGroupedNodes.value)
  const sliced = entries.slice(0, displayedLevelCount.value)
  const result = {}
  sliced.forEach(([level, nodes]) => {
    result[level] = nodes
  })
  return result
})

// 是否还有更多层级可加载
const hasMoreLevels = computed(() => {
  const totalLevels = Object.keys(allGroupedNodes.value).length
  return displayedLevelCount.value < totalLevels
})

// 剩余未显示的层级数
const remainingLevels = computed(() => {
  const totalLevels = Object.keys(allGroupedNodes.value).length
  return Math.max(0, totalLevels - displayedLevelCount.value)
})

// 加载更多层级
const loadMore = () => {
  displayedLevelCount.value += PAGE_SIZE
}

// 当前层级的解锁进度
const unlockProgress = computed(() => {
  const allNodes = []
  Object.values(allGroupedNodes.value).forEach(levelNodes => {
    allNodes.push(...levelNodes)
  })
  const unlockedChapters = store.unlockedChapters || []
  const unlockedCount = allNodes.filter(n => unlockedChapters.includes(n.level)).length
  return {
    total: allNodes.length,
    unlocked: unlockedCount,
    percentage: allNodes.length > 0 ? Math.round((unlockedCount / allNodes.length) * 100) : 0
  }
})

const isNodeUnlocked = (nodeId) => {
  const node = getNodeById(nodeId)
  if (!node) return false
  const unlockedChapters = store.unlockedChapters || []
  return unlockedChapters.includes(node.level)
}

const getLevelDesc = (level) => levelDescMap[level] || level

const viewNodeDetail = (node) => {
  if (!isNodeUnlocked(node.id)) {
    uni.showToast({ title: `通关${node.level}后解锁`, icon: 'none' })
    return
  }
  uni.navigateTo({
    url: `/pages/event-detail/event-detail?id=${node.id}`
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
  min-height: 100vh;
  background: linear-gradient(135deg, #0d1b2a 0%, #1b3a4b 50%, #2c5f2d 100%);
}

.geo-content {
  padding: 32rpx;
  padding-bottom: 200rpx;
}

/* 层级切换 */
.level-switcher {
  display: flex;
  gap: 12rpx;
  margin-bottom: 32rpx;
  overflow-x: auto;
  padding-bottom: 8rpx;
}

.level-tab {
  flex-shrink: 0;
  min-width: 140rpx;
  background: rgba(255, 255, 255, 0.08);
  border: 2rpx solid rgba(255, 255, 255, 0.15);
  border-radius: 24rpx;
  padding: 20rpx 16rpx;
  text-align: center;
  transition: all 0.3s;
}

.level-tab.active {
  background: rgba(255, 255, 255, 0.2);
  border-color: rgba(76, 175, 80, 0.5);
}

.level-tab-icon {
  display: block;
  font-size: 36rpx;
  margin-bottom: 8rpx;
}

.level-tab-label {
  display: block;
  font-size: 26rpx;
  font-weight: bold;
  color: white;
  margin-bottom: 4rpx;
}

.level-tab-desc {
  display: block;
  font-size: 20rpx;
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
  color: #4ade80;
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
  background: linear-gradient(90deg, #4ade80, #22c55e);
  border-radius: 8rpx;
  transition: width 0.3s ease;
}

/* 层级 - 标题在探索线外面 */
.level-section {
  margin-bottom: 48rpx;
}

.level-header {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 32rpx;
  padding-left: 8rpx;
}

.level-badge {
  background: linear-gradient(135deg, #2e7d32, #1b5e20);
  color: white;
  padding: 10rpx 24rpx;
  border-radius: 40rpx;
  font-size: 24rpx;
  font-weight: bold;
  flex-shrink: 0;
}

.level-name {
  font-size: 30rpx;
  font-weight: bold;
  color: rgba(255, 255, 255, 0.9);
}

/* 探索线包裹器 - 左右各占50% */
.explore-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
}

/* 中间竖线 */
.explore-line {
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: 4rpx;
  background: linear-gradient(180deg, #2e7d32, #4ade80);
  transform: translateX(-50%);
  z-index: 1;
}

/* 每一行节点 */
.explore-row {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
  position: relative;
  z-index: 2;
}

/* 左侧节点：卡片在左，圆点在右 */
.explore-row.row-left {
  flex-direction: row;
}

/* 右侧节点：圆点在左，卡片在右 */
.explore-row.row-right {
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

/* 左侧节点：圆点贴在dot-side左边缘，然后左移一半宽度，让中心对齐50% */
.row-left .dot-side {
  justify-content: flex-start;
}

.row-left .dot-side .explore-dot {
  transform: translateX(-50%);
}

/* 右侧节点：圆点贴在dot-side右边缘，然后右移一半宽度，让中心对齐50% */
.row-right .dot-side {
  justify-content: flex-end;
}

.row-right .dot-side .explore-dot {
  transform: translateX(50%);
}

.explore-dot {
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  background: #888;
  border: 4rpx solid rgba(255, 255, 255, 0.3);
  z-index: 3;
}

.explore-dot.unlocked {
  background: #4ade80;
  box-shadow: 0 0 16rpx rgba(74, 222, 128, 0.6);
}

/* 节点卡片 */
.node-card {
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

.node-card.unlocked {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(74, 222, 128, 0.25);
}

.node-card.locked {
  opacity: 0.5;
}

/* 图标 */
.node-icon {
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
.node-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.node-title {
  font-size: 24rpx;
  font-weight: bold;
  color: white;
  display: block;
  line-height: 1.2;
  margin-bottom: 4rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-brief {
  font-size: 18rpx;
  color: rgba(255, 255, 255, 0.6);
  display: block;
  line-height: 1.2;
  margin-bottom: 2rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-level {
  font-size: 18rpx;
  color: #4ade80;
  font-weight: bold;
  display: block;
  line-height: 1.2;
  margin-bottom: 2rpx;
}

.node-status {
  font-size: 16rpx;
  display: block;
}

.node-status.unlocked {
  color: #4ade80;
}

.node-status.locked {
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
