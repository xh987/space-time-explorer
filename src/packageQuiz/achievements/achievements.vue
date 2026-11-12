<template>
  <view class="page">
    <view class="hero">
      <text class="hero-title">成就墙</text>
      <text class="hero-sub">已获得 {{ unlockedCount }} / {{ totalCount }}</text>
      <text class="hero-series">系列集齐 {{ completedSeriesCount }} / {{ seriesStats.length }}</text>
      <view class="hero-bar">
        <view class="hero-fill" :style="{ width: overallPercent + '%' }"></view>
      </view>
    </view>

    <view class="weekly-entry" @tap="goWeekly">
      <text class="weekly-entry-label">周常任务</text>
      <text class="weekly-entry-tip">每周一重置 · 完成任务领金币</text>
    </view>

    <scroll-view class="series-rail" scroll-x :show-scrollbar="false">
      <view class="rail-inner">
        <view
          class="series-chip"
          :class="{ active: activeSeries === 'overview' }"
          @tap="selectSeries('overview')"
        >
          <text class="chip-icon">🗂️</text>
          <text class="chip-name">系列总览</text>
          <text class="chip-count">{{ unlockedCount }}/{{ totalCount }}</text>
        </view>
        <view
          v-for="s in seriesStats"
          :key="s.key"
          class="series-chip"
          :class="{ active: activeSeries === s.key }"
          @tap="selectSeries(s.key)"
        >
          <text class="chip-icon">{{ s.icon }}</text>
          <text class="chip-name">{{ s.name }}</text>
          <text class="chip-count">{{ s.unlocked }}/{{ s.total }}</text>
        </view>
      </view>
    </scroll-view>

    <template v-if="activeSeries === 'overview'">
      <view class="overview-head">
        <text class="overview-title">系列总览</text>
        <text class="overview-sub">共 {{ seriesStats.length }} 个系列 · 点卡片查看该系列全部成就</text>
      </view>
      <view class="series-grid">
        <view
          v-for="s in seriesStats"
          :key="s.key"
          class="series-card"
          :class="{ done: s.unlocked === s.total }"
          @tap="selectSeries(s.key)"
        >
          <view class="series-top">
            <text class="series-icon">{{ s.icon }}</text>
            <text class="series-name">{{ s.name }}</text>
            <text class="series-count">{{ s.unlocked }}/{{ s.total }}</text>
          </view>
          <text v-if="s.next" class="series-next">
            下一档 {{ s.next.name }} · {{ s.next.detail || (s.next.current + '/' + s.next.target) }}
          </text>
          <text v-else class="series-next">全部点亮</text>
          <view class="track">
            <view class="fill" :style="{ width: s.percent + '%' }"></view>
          </view>
        </view>
      </view>
    </template>

    <template v-else>
      <view class="detail-head">
        <view class="detail-title-row">
          <text class="detail-icon">{{ activeSeriesInfo.icon }}</text>
          <text class="detail-name">{{ activeSeriesInfo.name }}</text>
          <text class="detail-count">{{ activeSeriesInfo.unlocked }}/{{ activeSeriesInfo.total }}</text>
        </view>
        <text class="detail-desc">{{ activeSeriesInfo.desc }}</text>
        <view class="track">
          <view class="fill" :style="{ width: activeSeriesInfo.percent + '%' }"></view>
        </view>
      </view>

      <view class="filters">
        <view
          v-for="f in statusFilters"
          :key="f.key"
          class="filter"
          :class="{ active: statusFilter === f.key }"
          @tap="statusFilter = f.key"
        >
          <text class="filter-label">{{ f.label }}</text>
          <text class="filter-count">{{ f.count }}</text>
        </view>
      </view>

      <view v-if="seriesItems.length === 0" class="grid-empty">
        <EmptyState compact :title="emptyCopy.title" :desc="emptyCopy.desc" />
      </view>

      <view v-else class="grid">
        <view
          v-for="item in seriesItems"
          :key="item.id"
          class="tile"
          :class="{ locked: !item.unlocked }"
        >
          <view class="badge" :style="{ background: item.unlocked ? item.rarityBg : 'var(--c-surface-3)', borderColor: item.unlocked ? item.rarityColor : 'var(--c-line)' }">
            <text class="badge-icon" :style="{ opacity: item.unlocked ? 1 : 0.35 }">{{ item.icon }}</text>
            <text v-if="!item.unlocked" class="lock">🔒</text>
          </view>
          <text class="name">{{ item.name }}</text>
          <text class="tag" :style="{ color: item.rarityColor, background: item.rarityBg }">{{ item.rarityName }}</text>
          <text class="desc">{{ item.description }}</text>
          <text v-if="item.detail" class="detail">{{ item.detail }}</text>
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
    </template>

    <AchievementUnlock :queue="achievementQueue" />
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import {
  ACHIEVEMENT_SERIES,
  achievements,
  calculateStats,
  getAchievementProgress,
  rarityConfig,
  checkAchievements
} from '../../utils/achievements'
import AchievementUnlock from '../../components/AchievementUnlock.vue'
import EmptyState from '../../components/EmptyState.vue'

const store = useGameStore()
const stats = ref(calculateStats(store))
const activeSeries = ref('overview')
const statusFilter = ref('all')
const achievementQueue = ref([])

onShow(() => {
  stats.value = calculateStats(store)
  // 成就墙兜底入口：非结算路径新增的可解锁成就，同样逐个提示；超过 3 条由浮层汇总
  const unlocked = checkAchievements(store.achievements, stats.value)
  if (unlocked.length) {
    unlocked.forEach(ach => {
      if (!store.achievements.includes(ach.id)) store.achievements.push(ach.id)
    })
    store.saveToStorage()
    // 成就收集系列依赖解锁数量，补完后再算一次统计，保证级联解锁的进度同步
    stats.value = calculateStats(store)
    achievementQueue.value = unlocked.map(ach => ach.id)
  }
})

const goWeekly = () => {
  uni.navigateTo({ url: '/packageQuiz/weekly/weekly' })
}

const selectSeries = (key) => {
  activeSeries.value = key
  statusFilter.value = 'all'
}

const list = computed(() => achievements.map(item => {
  const unlocked = (store.achievements || []).includes(item.id)
  const progress = getAchievementProgress(item.id, stats.value) || { current: 0, target: 1, percentage: 0, detail: '' }
  const rarity = rarityConfig[item.rarity] || rarityConfig.common
  const percent = unlocked ? 100 : progress.percentage
  return {
    id: item.id,
    series: item.series,
    seriesName: item.seriesName,
    name: item.name,
    description: item.description,
    icon: item.icon,
    unlocked,
    current: unlocked ? progress.target : progress.current,
    target: progress.target,
    detail: unlocked ? '' : progress.detail,
    percent,
    stateText: unlocked ? '已获得' : (percent >= 100 ? '可解锁' : (percent > 0 ? '进行中' : '未获得')),
    rarityName: rarity.name,
    rarityColor: rarity.color,
    rarityBg: rarity.bg
  }
}))

const seriesStats = computed(() => ACHIEVEMENT_SERIES.map((series) => {
  const items = list.value.filter(item => item.series === series.key)
  const unlocked = items.filter(item => item.unlocked).length
  const total = items.length
  const next = items
    .filter(item => !item.unlocked)
    .sort((a, b) => b.percent - a.percent)[0] || null
  return {
    key: series.key,
    name: series.name,
    icon: series.icon,
    desc: series.desc,
    total,
    unlocked,
    percent: total ? Math.round(unlocked / total * 100) : 0,
    next
  }
}))

const totalCount = computed(() => achievements.length)
const unlockedCount = computed(() => list.value.filter(item => item.unlocked).length)
const overallPercent = computed(() => totalCount.value ? Math.round(unlockedCount.value / totalCount.value * 100) : 0)
const completedSeriesCount = computed(() => seriesStats.value.filter(s => s.unlocked === s.total).length)

const activeSeriesInfo = computed(() => {
  return seriesStats.value.find(s => s.key === activeSeries.value) || seriesStats.value[0]
})

const seriesItems = computed(() => {
  if (!activeSeriesInfo.value) return []
  const items = list.value.filter(item => item.series === activeSeriesInfo.value.key)
  if (statusFilter.value === 'unlocked') return items.filter(item => item.unlocked)
  if (statusFilter.value === 'locked') return items.filter(item => !item.unlocked)
  return items
})

const statusFilters = computed(() => {
  if (!activeSeriesInfo.value) return []
  const items = list.value.filter(item => item.series === activeSeriesInfo.value.key)
  return [
    { key: 'all', label: '全部', count: items.length },
    { key: 'unlocked', label: '已获得', count: items.filter(item => item.unlocked).length },
    { key: 'locked', label: '未获得', count: items.filter(item => !item.unlocked).length }
  ]
})

// 空态文案跟随当前筛选，避免筛选结果为 0 时整屏白块
const emptyCopy = computed(() => {
  if (statusFilter.value === 'unlocked') return { title: '本系列还没有已获得的成就', desc: '完成目标即可点亮' }
  if (statusFilter.value === 'locked') return { title: '本系列成就已全部点亮', desc: '去看看其他系列吧' }
  return { title: '暂无成就数据', desc: '完成答题任务后即可查看成就' }
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $c-bg;
  padding-bottom: 24rpx;
}

.hero {
  padding: 36rpx 32rpx 28rpx;
  background: linear-gradient(135deg, $c-brand 0%, #7f8ce8 100%);
  color: $c-white;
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

.hero-series {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  opacity: 0.8;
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
  background: $c-surface;
}

.weekly-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 20rpx 24rpx 0;
  padding: 20rpx 24rpx;
  border-radius: 12rpx;
  background: $c-surface;
}

.weekly-entry-label {
  font-size: 28rpx;
  font-weight: bold;
  color: $c-gray-900;
}

.weekly-entry-tip {
  font-size: 24rpx;
  color: $c-gray-500;
}

.series-rail {
  width: 100%;
  margin-top: 16rpx;
  white-space: nowrap;
}

.rail-inner {
  display: inline-flex;
  padding: 0 24rpx 4rpx;
}

.series-chip {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  gap: 8rpx;
  height: 88rpx;
  margin-right: 12rpx;
  padding: 0 20rpx;
  border-radius: $rr-pill;
  background: $c-surface;
  border: 2rpx solid transparent;
  box-shadow: $shadow-near;
  box-sizing: border-box;
}

.series-chip.active {
  background: $c-brand;
  border-color: $c-brand;
  box-shadow: none;
}

.series-chip.active .chip-name,
.series-chip.active .chip-count {
  color: $c-white;
}

.chip-icon {
  font-size: 24rpx;
  line-height: 1;
}

.chip-name {
  font-size: 24rpx;
  font-weight: bold;
  color: $c-ink;
  white-space: nowrap;
}

.chip-count {
  font-size: 24rpx;
  color: $c-ink-4;
  white-space: nowrap;
}

.overview-head {
  display: flex;
  flex-direction: column;
  padding: 20rpx 24rpx 4rpx;
}

.overview-title {
  font-size: 28rpx;
  font-weight: bold;
  color: $c-gray-900;
}

.overview-sub {
  margin-top: 4rpx;
  font-size: 24rpx;
  color: $c-gray-500;
}

.series-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  padding: 12rpx 24rpx;
}

.series-card {
  width: 48.5%;
  margin-bottom: 16rpx;
  padding: 18rpx 20rpx;
  border-radius: $rr-card;
  background: $c-surface;
  box-shadow: $shadow-card;
  display: flex;
  flex-direction: column;
}

.series-card.done {
  background: $c-green-soft;
  box-shadow: none;
}

.series-top {
  display: flex;
  align-items: center;
}

.series-icon {
  font-size: 28rpx;
  margin-right: 8rpx;
}

.series-name {
  font-size: 26rpx;
  font-weight: bold;
  color: $c-ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.series-count {
  margin-left: auto;
  padding-left: 8rpx;
  font-size: 24rpx;
  font-weight: bold;
  color: $c-ink-3;
  flex: none;
}

.series-card.done .series-name,
.series-card.done .series-count,
.series-card.done .series-next {
  color: $c-success-text;
}

.series-next {
  margin-top: 6rpx;
  font-size: 24rpx;
  color: $c-brand;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.series-card .fill { background: $c-brand; }
.series-card.done .fill { background: $c-green; }

.detail-head {
  margin: 16rpx 24rpx 0;
  padding: 20rpx;
  border-radius: 16rpx;
  background: $c-surface;
}

.detail-title-row {
  display: flex;
  align-items: center;
}

.detail-icon {
  font-size: 36rpx;
  margin-right: 10rpx;
}

.detail-name {
  flex: 1;
  font-size: 30rpx;
  font-weight: bold;
  color: $c-gray-900;
}

.detail-count {
  font-size: 24rpx;
  color: $c-gray-400;
}

.detail-desc {
  display: block;
  margin-top: 8rpx;
  margin-bottom: 12rpx;
  font-size: 24rpx;
  color: $c-gray-500;
}

.filters {
  display: flex;
  padding: 16rpx 24rpx 4rpx;
}

.filter {
  flex: 1;
  margin-right: 10rpx;
  padding: 10rpx 0;
  border-radius: 12rpx;
  background: $c-surface;
  text-align: center;
}

.filter:last-child {
  margin-right: 0;
}

.filter.active {
  background: $c-brand;
}

.filter-label,
.filter-count {
  display: block;
  font-size: 24rpx;
  color: $c-gray-500;
}

.filter-count {
  margin-top: 2rpx;
  color: $c-gray-400;
}

.filter.active .filter-label,
.filter.active .filter-count {
  color: $c-white;
}

.grid-empty {
  padding: 16rpx 24rpx;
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
  background: $c-surface;
  box-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.tile.locked {
  opacity: 0.78;
}

.badge {
  position: relative;
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  border: 2rpx solid var(--c-line);
  display: flex;
  align-items: center;
  justify-content: center;
}

.badge-icon {
  font-size: 44rpx;
}

.lock {
  position: absolute;
  right: -6rpx;
  bottom: -6rpx;
  font-size: 24rpx;
}

.name {
  margin-top: 12rpx;
  font-size: 26rpx;
  font-weight: bold;
  color: $c-gray-900;
  text-align: center;
}

.tag {
  margin-top: 6rpx;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  font-size: 24rpx;
}

.desc {
  margin-top: 8rpx;
  min-height: 56rpx;
  font-size: 24rpx;
  color: $c-gray-500;
  text-align: center;
}

.detail {
  margin-top: 2rpx;
  font-size: 24rpx;
  color: $c-gray-400;
  text-align: center;
}

.track {
  width: 100%;
  height: 8rpx;
  margin-top: 10rpx;
  border-radius: $rr-pill;
  background: $c-surface-3;
  overflow: hidden;
}

.fill {
  height: 100%;
  border-radius: $rr-pill;
}

.foot {
  width: 100%;
  margin-top: 8rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.num {
  font-size: 24rpx;
  color: $c-gray-400;
}

.state {
  font-size: 24rpx;
  color: $c-gray-400;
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
