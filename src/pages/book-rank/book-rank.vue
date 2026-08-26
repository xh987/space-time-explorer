<template>
  <view class="book-rank-page">
    <!-- 导航栏 -->
    <NavBar title="🏆 学习排行榜" bgColor="rgba(26, 26, 46, 0.95)" textColor="white"
      borderBottom="2rpx solid rgba(255, 255, 255, 0.1)" @back="goBack" />

    <!-- 占位元素 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <view class="rank-content">
      <!-- 我的排名 -->
      <view class="my-rank-section">
        <view class="my-rank-card">
          <view class="my-rank-info">
            <text class="my-rank-avatar">👤</text>
            <view class="my-rank-detail">
              <text class="my-rank-name">{{ store.user && store.user.nickname ? store.user.nickname : '我' }}</text>
              <text class="my-rank-streak">🔥 连续打卡 {{ store.bookStreakDays || 0 }} 天</text>
            </view>
          </view>
          <view class="my-rank-stats">
            <view class="my-stat">
              <text class="my-stat-value">{{ myRank }}</text>
              <text class="my-stat-label">当前排名</text>
            </view>
            <view class="my-stat">
              <text class="my-stat-value">{{ masteredCount }}</text>
              <text class="my-stat-label">已掌握</text>
            </view>
            <view class="my-stat">
              <text class="my-stat-value">{{ totalStudyDays }}</text>
              <text class="my-stat-label">学习天数</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 排行榜标签 -->
      <view class="rank-tabs">
        <view class="rank-tab" :class="{ active: activeTab === 'mastered' }" @tap="activeTab = 'mastered'">
          <text>📚 掌握词数</text>
        </view>
        <view class="rank-tab" :class="{ active: activeTab === 'streak' }" @tap="activeTab = 'streak'">
          <text>🔥 连续打卡</text>
        </view>
        <view class="rank-tab" :class="{ active: activeTab === 'accuracy' }" @tap="activeTab = 'accuracy'">
          <text>🎯 正确率</text>
        </view>
      </view>

      <!-- 排行榜列表 -->
      <view class="rank-list">
        <view v-for="(item, index) in rankList" :key="index" class="rank-item"
          :class="{ 'rank-top3': index < 3, 'rank-self': item.isSelf }">
          <view class="rank-num">
            <text v-if="index === 0" class="rank-medal">🥇</text>
            <text v-else-if="index === 1" class="rank-medal">🥈</text>
            <text v-else-if="index === 2" class="rank-medal">🥉</text>
            <text v-else class="rank-number">{{ index + 1 }}</text>
          </view>
          <view class="rank-avatar">{{ item.avatar || '👤' }}</view>
          <view class="rank-info">
            <text class="rank-name">{{ item.name }}</text>
            <text v-if="activeTab === 'mastered'" class="rank-score">掌握 {{ item.value }} 词</text>
            <text v-else-if="activeTab === 'streak'" class="rank-score">连续 {{ item.value }} 天</text>
            <text v-else class="rank-score">正确率 {{ item.value }}%</text>
          </view>
          <view class="rank-trend">
            <text v-if="item.trend === 'up'" class="trend-up">↑</text>
            <text v-else-if="item.trend === 'down'" class="trend-down">↓</text>
            <text v-else class="trend-same">-</text>
          </view>
        </view>
      </view>

      <!-- 提示 -->
      <view class="rank-tip">
        <text>💡 每天坚持学习，提升你的排名吧！</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useGameStore } from '../../stores'
import NavBar from '../../components/NavBar.vue'
import { useNavBar } from '../../composables/useNavBar'
import { getStudyStats } from '../../utils/spacedRepetition'

const store = useGameStore()
const { navBarPlaceholderHeight } = useNavBar()

const activeTab = ref('mastered')

// 模拟排行榜数据（实际应从云端获取）
const mockRankData = {
  mastered: [
    { name: '学霸小明', avatar: '🧑‍🎓', value: 156, trend: 'same', isSelf: false },
    { name: '努力小红', avatar: '👩‍🎓', value: 142, trend: 'up', isSelf: false },
    { name: '坚持小刚', avatar: '🧑‍💻', value: 138, trend: 'down', isSelf: false },
    { name: '勤奋小丽', avatar: '👩‍💻', value: 125, trend: 'up', isSelf: false },
    { name: '刻苦小华', avatar: '🧑‍🔬', value: 118, trend: 'same', isSelf: false },
    { name: '上进小军', avatar: '👨‍🚀', value: 105, trend: 'up', isSelf: false },
    { name: '好学小芳', avatar: '👩‍🚀', value: 98, trend: 'down', isSelf: false },
    { name: '钻研小强', avatar: '🧑‍🔧', value: 87, trend: 'same', isSelf: false },
    { name: '博学小敏', avatar: '👩‍🔧', value: 76, trend: 'up', isSelf: false },
    { name: '专注小波', avatar: '🧑‍🌾', value: 65, trend: 'down', isSelf: false }
  ],
  streak: [
    { name: '坚持小刚', avatar: '🧑‍💻', value: 45, trend: 'same', isSelf: false },
    { name: '学霸小明', avatar: '🧑‍🎓', value: 38, trend: 'up', isSelf: false },
    { name: '努力小红', avatar: '👩‍🎓', value: 32, trend: 'down', isSelf: false },
    { name: '刻苦小华', avatar: '🧑‍🔬', value: 28, trend: 'same', isSelf: false },
    { name: '勤奋小丽', avatar: '👩‍💻', value: 25, trend: 'up', isSelf: false },
    { name: '上进小军', avatar: '👨‍🚀', value: 21, trend: 'down', isSelf: false },
    { name: '好学小芳', avatar: '👩‍🚀', value: 18, trend: 'same', isSelf: false },
    { name: '钻研小强', avatar: '🧑‍🔧', value: 15, trend: 'up', isSelf: false },
    { name: '博学小敏', avatar: '👩‍🔧', value: 12, trend: 'down', isSelf: false },
    { name: '专注小波', avatar: '🧑‍🌾', value: 9, trend: 'same', isSelf: false }
  ],
  accuracy: [
    { name: '学霸小明', avatar: '🧑‍🎓', value: 96, trend: 'same', isSelf: false },
    { name: '努力小红', avatar: '👩‍🎓', value: 94, trend: 'up', isSelf: false },
    { name: '坚持小刚', avatar: '🧑‍💻', value: 91, trend: 'down', isSelf: false },
    { name: '勤奋小丽', avatar: '👩‍💻', value: 89, trend: 'same', isSelf: false },
    { name: '刻苦小华', avatar: '🧑‍🔬', value: 87, trend: 'up', isSelf: false },
    { name: '上进小军', avatar: '👨‍🚀', value: 85, trend: 'down', isSelf: false },
    { name: '好学小芳', avatar: '👩‍🚀', value: 82, trend: 'same', isSelf: false },
    { name: '钻研小强', avatar: '🧑‍🔧', value: 79, trend: 'up', isSelf: false },
    { name: '博学小敏', avatar: '👩‍🔧', value: 76, trend: 'down', isSelf: false },
    { name: '专注小波', avatar: '🧑‍🌾', value: 73, trend: 'same', isSelf: false }
  ]
}

// 当前用户的统计数据
const myStats = computed(() => {
  const records = store.bookStudyRecords || []
  return getStudyStats(records)
})

const masteredCount = computed(() => myStats.value.mastered)

const totalStudyDays = computed(() => {
  return (store.bookCheckInDates || []).length
})

// 生成排行榜列表（插入当前用户）
const rankList = computed(() => {
  const list = [...mockRankData[activeTab.value]]

  // 插入当前用户数据
  let myValue
  if (activeTab.value === 'mastered') {
    myValue = myStats.value.mastered
  } else if (activeTab.value === 'streak') {
    myValue = store.bookStreakDays || 0
  } else {
    myValue = myStats.value.accuracy
  }

  var userName = '我'
  if (store.user && store.user.nickname) {
    userName = store.user.nickname
  }

  const myRankItem = {
    name: userName,
    avatar: '👤',
    value: myValue,
    trend: 'same',
    isSelf: true
  }

  // 找到合适的插入位置
  let insertIndex = list.findIndex(item => item.value < myValue)
  if (insertIndex === -1) {
    insertIndex = list.length
  }
  list.splice(insertIndex, 0, myRankItem)

  return list.slice(0, 20) // 只显示前20名
})

// 我的排名
const myRank = computed(() => {
  const index = rankList.value.findIndex(item => item.isSelf)
  return index >= 0 ? index + 1 : '-'
})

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
.book-rank-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
}

.rank-content {
  padding: 24rpx;
  padding-bottom: 48rpx;
}

/* 我的排名 */
.my-rank-section {
  margin-bottom: 32rpx;
}

.my-rank-card {
  background: linear-gradient(135deg, rgba(255, 193, 7, 0.15), rgba(255, 152, 0, 0.3));
  border: 2rpx solid rgba(255, 193, 7, 0.3);
  border-radius: 24rpx;
  padding: 32rpx;
}

.my-rank-info {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 24rpx;
  padding-bottom: 24rpx;
  border-bottom: 2rpx solid rgba(255, 255, 255, 0.1);
}

.my-rank-avatar {
  font-size: 64rpx;
}

.my-rank-detail {
  flex: 1;
}

.my-rank-name {
  font-size: 32rpx;
  font-weight: bold;
  color: white;
  display: block;
  margin-bottom: 8rpx;
}

.my-rank-streak {
  font-size: 24rpx;
  color: #ffc107;
}

.my-rank-stats {
  display: flex;
  justify-content: space-around;
}

.my-stat {
  text-align: center;
}

.my-stat-value {
  font-size: 40rpx;
  font-weight: bold;
  color: #ffc107;
  display: block;
  margin-bottom: 8rpx;
}

.my-stat-label {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.6);
}

/* 标签页 */
.rank-tabs {
  display: flex;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.rank-tab {
  flex: 1;
  padding: 20rpx;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 16rpx;
  text-align: center;
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.6);
  transition: all 0.3s;
}

.rank-tab.active {
  background: rgba(255, 193, 7, 0.15);
  color: #ffc107;
  border: 2rpx solid rgba(255, 193, 7, 0.3);
}

/* 排行榜列表 */
.rank-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.rank-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 16rpx;
}

.rank-item.rank-top3 {
  background: rgba(255, 193, 7, 0.08);
  border: 2rpx solid rgba(255, 193, 7, 0.15);
}

.rank-item.rank-self {
  background: rgba(74, 222, 128, 0.1);
  border: 2rpx solid rgba(74, 222, 128, 0.3);
}

.rank-num {
  width: 60rpx;
  text-align: center;
  flex-shrink: 0;
}

.rank-medal {
  font-size: 40rpx;
}

.rank-number {
  font-size: 28rpx;
  font-weight: bold;
  color: rgba(255, 255, 255, 0.5);
}

.rank-avatar {
  font-size: 48rpx;
  flex-shrink: 0;
}

.rank-info {
  flex: 1;
  min-width: 0;
}

.rank-name {
  font-size: 28rpx;
  font-weight: bold;
  color: white;
  display: block;
  margin-bottom: 4rpx;
}

.rank-score {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.6);
}

.rank-trend {
  flex-shrink: 0;
}

.trend-up {
  font-size: 28rpx;
  color: #4ade80;
}

.trend-down {
  font-size: 28rpx;
  color: #ef4444;
}

.trend-same {
  font-size: 28rpx;
  color: rgba(255, 255, 255, 0.4);
}

/* 提示 */
.rank-tip {
  margin-top: 32rpx;
  padding: 24rpx;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 16rpx;
  text-align: center;
}

.rank-tip text {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.5);
}
</style>
