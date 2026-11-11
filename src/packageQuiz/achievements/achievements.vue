<template>
  <view class="page">
    <view class="hero">
      <text class="hero-title">成就墙</text>
      <text class="hero-sub">已获得 {{ unlockedCount }} / {{ totalCount }}</text>
      <view class="hero-bar">
        <view class="hero-fill" :style="{ width: overallPercent + '%' }"></view>
      </view>
    </view>

    <view class="weekly-entry" @tap="goWeekly">
      <text class="weekly-entry-label">周常任务</text>
      <text class="weekly-entry-tip">每周一重置 · 完成任务领金币</text>
    </view>

    <view class="tabs">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        class="tab"
        :class="{ active: filter === tab.key }"
        @tap="filter = tab.key"
      >
        <text class="tab-label">{{ tab.label }}</text>
        <text class="tab-count">{{ tab.count }}</text>
      </view>
    </view>

    <view class="grid">
      <view
        v-for="item in filtered"
        :key="item.id"
        class="tile"
        :class="{ locked: !item.unlocked }"
      >
        <view class="badge" :style="{ background: item.rarityBg, borderColor: item.rarityColor }">
          <text class="badge-icon">{{ item.icon }}</text>
        </view>
        <text class="name">{{ item.name }}</text>
        <text class="tag" :style="{ color: item.rarityColor, background: item.rarityBg }">{{ item.rarityName }}</text>
        <text class="desc">{{ item.description }}</text>
        <view class="track">
          <view
            class="fill"
            :style="{ width: item.percent + '%', background: item.unlocked ? '#5A67D8' : item.rarityColor }"
          ></view>
        </view>
        <view class="foot">
          <text class="num">{{ item.current }}/{{ item.target }}</text>
          <text class="state" :class="{ done: item.unlocked }">{{ item.stateText }}</text>
        </view>
      </view>
    </view>
    <AchievementUnlock :queue="achievementQueue" />
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { achievements, calculateStats, getAchievementProgress, rarityConfig, checkAchievements } from '../../utils/achievements'
import AchievementUnlock from '../../components/AchievementUnlock.vue'

const store = useGameStore()
const stats = ref(calculateStats(store))
const filter = ref('all')
const achievementQueue = ref([])

onShow(() => {
  stats.value = calculateStats(store)
  // 成就墙兜底入口：非结算路径新增的可解锁成就，同样逐个提示
  const unlocked = checkAchievements(store.achievements, stats.value)
  if (unlocked.length) {
    unlocked.forEach(ach => {
      if (!store.achievements.includes(ach.id)) store.achievements.push(ach.id)
    })
    achievementQueue.value = unlocked.map(ach => ach.id)
  }
})

const goWeekly = () => {
  uni.navigateTo({ url: '/packageQuiz/weekly/weekly' })
}

const list = computed(() => achievements.map(item => {
  const unlocked = (store.achievements || []).includes(item.id)
  const progress = getAchievementProgress(item.id, stats.value)
  const rarity = rarityConfig[item.rarity] || rarityConfig.common
  const percent = unlocked ? 100 : progress.percentage
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    icon: item.icon,
    unlocked,
    current: unlocked ? progress.target : progress.current,
    target: progress.target,
    percent,
    stateText: unlocked ? '已获得' : (percent >= 100 ? '可解锁' : (percent > 0 ? '进行中' : '未获得')),
    rarityName: rarity.name,
    rarityColor: rarity.color,
    rarityBg: rarity.bg
  }
}))

const totalCount = computed(() => achievements.length)
const unlockedCount = computed(() => list.value.filter(item => item.unlocked).length)
const overallPercent = computed(() => totalCount.value ? Math.round(unlockedCount.value / totalCount.value * 100) : 0)

const tabs = computed(() => [
  { key: 'all', label: '全部', count: totalCount.value },
  { key: 'unlocked', label: '已获得', count: unlockedCount.value },
  { key: 'locked', label: '未获得', count: totalCount.value - unlockedCount.value },
  { key: 'progress', label: '进行中', count: list.value.filter(item => !item.unlocked && item.percent > 0).length }
])

const filtered = computed(() => {
  if (filter.value === 'unlocked') return list.value.filter(item => item.unlocked)
  if (filter.value === 'locked') return list.value.filter(item => !item.unlocked)
  if (filter.value === 'progress') return list.value.filter(item => !item.unlocked && item.percent > 0)
  return list.value
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f5f6fa;
  padding-bottom: 24rpx;
}

.hero {
  padding: 36rpx 32rpx 28rpx;
  background: linear-gradient(135deg, #5A67D8 0%, #7f8ce8 100%);
  color: #ffffff;
}

.hero-title {
  display: block;
  font-size: 40rpx;
  font-weight: bold;
}

.hero-sub {
  display: block;
  margin-top: 10rpx;
  font-size: 26rpx;
  opacity: 0.9;
}

.hero-bar {
  margin-top: 20rpx;
  height: 12rpx;
  border-radius: 6rpx;
  background: rgba(255, 255, 255, 0.3);
  overflow: hidden;
}

.hero-fill {
  height: 100%;
  border-radius: 6rpx;
  background: #ffffff;
}

.weekly-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 20rpx 24rpx 0;
  padding: 20rpx 24rpx;
  border-radius: 12rpx;
  background: #ffffff;
}

.weekly-entry-label {
  font-size: 28rpx;
  font-weight: bold;
  color: #2d3436;
}

.weekly-entry-tip {
  font-size: 22rpx;
  color: #636e72;
}

.tabs {
  display: flex;
  padding: 20rpx 24rpx 4rpx;
}

.tab {
  flex: 1;
  margin-right: 10rpx;
  padding: 12rpx 0;
  border-radius: 12rpx;
  background: #ffffff;
  text-align: center;
}

.tab:last-child {
  margin-right: 0;
}

.tab.active {
  background: #5A67D8;
}

.tab-label {
  display: block;
  font-size: 22rpx;
  color: #636e72;
}

.tab.active .tab-label {
  color: #ffffff;
}

.tab-count {
  display: block;
  margin-top: 4rpx;
  font-size: 20rpx;
  color: #95a5a6;
}

.tab.active .tab-count {
  color: rgba(255, 255, 255, 0.85);
}

.grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  padding: 16rpx 24rpx;
}

.tile {
  width: 48.5%;
  margin-bottom: 16rpx;
  padding: 20rpx;
  border-radius: 16rpx;
  background: #ffffff;
  box-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.tile.locked {
  opacity: 0.72;
}

.badge {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  border: 2rpx solid #dcdde1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.badge-icon {
  font-size: 44rpx;
}

.name {
  margin-top: 12rpx;
  font-size: 26rpx;
  font-weight: bold;
  color: #2d3436;
  text-align: center;
}

.tag {
  margin-top: 6rpx;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
}

.desc {
  margin-top: 8rpx;
  min-height: 56rpx;
  font-size: 20rpx;
  color: #636e72;
  text-align: center;
}

.track {
  width: 100%;
  height: 8rpx;
  margin-top: 8rpx;
  border-radius: 4rpx;
  background: #eef0f4;
  overflow: hidden;
}

.fill {
  height: 100%;
  border-radius: 4rpx;
}

.foot {
  width: 100%;
  margin-top: 8rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.num {
  font-size: 20rpx;
  color: #95a5a6;
}

.state {
  font-size: 20rpx;
  color: #95a5a6;
}

.state.done {
  color: #27ae60;
}

</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="packageQuiz/achievements/achievements"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
