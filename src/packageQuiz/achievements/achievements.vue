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

    <!-- A01：首行固定三个筛选；总览 chip 不重复总数，只写“全部系列” -->
    <view class="filter-primary" data-role="primary-filters">
      <view
        class="primary-chip"
        :class="{ active: activeSeries === 'overview' }"
        data-series="overview"
        @tap="selectSeries('overview')"
      >
        <text class="primary-chip-name">全部系列</text>
      </view>
      <view
        class="primary-chip"
        :class="{ active: activeSeries === 'recent' }"
        data-series="recent"
        @tap="selectSeries('recent')"
      >
        <text class="primary-chip-name">最近可拿</text>
        <text v-if="recentFilterItems.length" class="primary-chip-count">{{ recentFilterItems.length }}</text>
      </view>
      <view
        class="primary-chip"
        :class="{ active: activeSeries === 'unlocked' }"
        data-series="unlocked"
        @tap="selectSeries('unlocked')"
      >
        <text class="primary-chip-name">已获得</text>
        <text class="primary-chip-count">{{ unlockedCount }}</text>
      </view>
    </view>

    <!-- A01：学科/能力分类收进第二行“全部分类”横向 chips，右缘 16px 渐隐提示可横滑 -->
    <view class="series-sub-row">
      <text class="series-sub-label">全部分类</text>
      <view class="series-rail-wrap">
        <scroll-view class="series-rail" scroll-x :show-scrollbar="false">
          <view class="rail-inner">
            <view
              v-for="s in seriesStats"
              :key="s.key"
              class="series-chip"
              :class="{ active: activeSeries === s.key }"
              :data-series="s.key"
              @tap="selectSeries(s.key)"
            >
              <text class="chip-icon">{{ s.icon }}</text>
              <text class="chip-name">{{ s.name }}</text>
              <text class="chip-count">{{ s.unlocked }}/{{ s.total }}</text>
            </view>
          </view>
        </scroll-view>
        <view class="rail-fade" aria-hidden="true"></view>
      </view>
    </view>

    <template v-if="activeSeries === 'overview'">
      <view class="panel">
        <view class="panel-head">
          <text class="panel-title">最近可拿</text>
          <text class="panel-sub">跨系列 · 离达成最近</text>
        </view>
        <view v-if="recentItems.length === 0" class="panel-empty">
          目前没有进行中的成就，去下面系列挑一档开始
        </view>
        <view v-else class="focus-list">
          <view
            v-for="item in recentItems"
            :key="item.id"
            class="focus-item"
            @tap="selectSeries(item.series)"
          >
            <text class="focus-icon">{{ item.icon }}</text>
            <view class="focus-body">
              <view class="focus-top">
                <text class="focus-name">{{ item.name }}</text>
                <text class="focus-series">{{ item.seriesName }}</text>
                <text class="focus-pct">{{ item.percent }}%</text>
              </view>
              <view class="track">
                <view class="fill" :class="progressTone(item.percent, false)" :style="{ width: item.percent + '%' }"></view>
              </view>
              <text class="focus-detail">{{ item.detail || (item.current + '/' + item.target) }}</text>
            </view>
          </view>
        </view>
      </view>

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
            <view class="fill" :class="progressTone(s.percent, s.unlocked === s.total)" :style="{ width: s.percent + '%' }"></view>
          </view>
        </view>
      </view>

      <view class="panel">
        <view class="panel-head">
          <text class="panel-title">长期目标</text>
          <text class="panel-sub">每系列最高一档 · 点击进入系列</text>
        </view>
        <view v-if="longTermItems.length === 0" class="panel-empty">
          全部系列的最高一档都已点亮
        </view>
        <view v-else class="focus-list">
          <view
            v-for="item in longTermItems"
            :key="item.id"
            class="focus-item"
            @tap="selectSeries(item.series)"
          >
            <text class="focus-icon">{{ item.icon }}</text>
            <view class="focus-body">
              <view class="focus-top">
                <text class="focus-name">{{ item.name }}</text>
                <text class="focus-series">{{ item.seriesName }}</text>
                <text class="focus-pct">{{ item.percent }}%</text>
              </view>
              <view class="track">
                <view class="fill" :class="progressTone(item.percent, false)" :style="{ width: item.percent + '%' }"></view>
              </view>
              <text class="focus-detail">{{ item.detail || (item.current + '/' + item.target) }}</text>
            </view>
          </view>
        </view>
      </view>
    </template>

    <template v-else-if="activeSeries === 'recent'">
      <view class="panel">
        <view class="panel-head">
          <text class="panel-title">最近可拿</text>
          <text class="panel-sub">跨系列 · 共 {{ recentFilterItems.length }} 项</text>
        </view>
        <view v-if="recentFilterItems.length === 0" class="panel-empty">
          目前没有进行中的成就，去“全部系列”挑一档开始
        </view>
        <view v-else class="focus-list">
          <view
            v-for="item in recentFilterItems"
            :key="item.id"
            class="focus-item"
            @tap="selectSeries(item.series)"
          >
            <text class="focus-icon">{{ item.icon }}</text>
            <view class="focus-body">
              <view class="focus-top">
                <text class="focus-name">{{ item.name }}</text>
                <text class="focus-series">{{ item.seriesName }}</text>
                <text class="focus-pct">{{ item.percent }}%</text>
              </view>
              <view class="track">
                <view class="fill" :class="progressTone(item.percent, false)" :style="{ width: item.percent + '%' }"></view>
              </view>
              <text class="focus-detail">{{ item.detail || (item.current + '/' + item.target) }}</text>
            </view>
          </view>
        </view>
      </view>
    </template>

    <template v-else-if="activeSeries === 'unlocked'">
      <view class="panel">
        <view class="panel-head">
          <text class="panel-title">已获得</text>
          <text class="panel-sub">共 {{ unlockedList.length }} 枚 · 点击查看所属系列</text>
        </view>
        <view v-if="unlockedList.length === 0" class="panel-empty">
          还没有已获得的成就，去“全部系列”挑一档开始
        </view>
        <view v-else class="focus-list">
          <view
            v-for="item in unlockedList"
            :key="item.id"
            class="focus-item"
            @tap="selectSeries(item.series)"
          >
            <text class="focus-icon">{{ item.icon }}</text>
            <view class="focus-body">
              <view class="focus-top">
                <text class="focus-name">{{ item.name }}</text>
                <text class="focus-series">{{ item.seriesName }}</text>
                <text class="focus-pct">已获得</text>
              </view>
              <text class="focus-detail">{{ item.description }}</text>
            </view>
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
          <view class="fill" :class="progressTone(activeSeriesInfo.percent, activeSeriesInfo.unlocked === activeSeriesInfo.total)" :style="{ width: activeSeriesInfo.percent + '%' }"></view>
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

      <text class="filter-caption">稀有度</text>
      <view class="filters rarity-filters">
        <view
          v-for="f in rarityFilters"
          :key="f.key"
          class="filter"
          :class="{ active: rarityFilter === f.key }"
          @tap="rarityFilter = f.key"
        >
          <text class="filter-label">{{ f.label }}</text>
          <text class="filter-count">{{ f.count }}</text>
        </view>
      </view>

      <view v-if="seriesItems.length === 0" class="grid-empty">
        <EmptyState compact :title="emptyCopy.title" :desc="emptyCopy.desc" />
      </view>

      <view v-else>
        <view v-for="group in displayGroups" :key="group.id" class="group-block">
          <view v-if="group.showHead" class="group-head">
            <text class="group-icon">{{ group.icon }}</text>
            <text class="group-name">{{ group.name }}</text>
            <text class="group-count">{{ group.unlocked }}/{{ group.total }}</text>
          </view>
          <view class="grid">
            <view
              v-for="item in group.items"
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
              <view v-if="item.rewards && item.rewards.length" class="rewards">
                <text class="rewards-label">奖励</text>
                <view class="rewards-list">
                  <text
                    v-for="r in item.rewards"
                    :key="r.itemId"
                    class="reward-chip"
                    :class="{ owned: r.owned, pending: !r.owned && r.pendingContent }"
                  >{{ r.name }}{{ !r.owned && r.pendingContent ? ' · 审核中' : '' }}</text>
                </view>
              </view>
              <view class="track">
                <view
                  class="fill"
                  :class="progressTone(item.percent, item.unlocked)"
                  :style="{ width: item.percent + '%' }"
                ></view>
              </view>
              <view class="foot">
                <text class="num">{{ item.current }}/{{ item.target }}</text>
                <text class="state" :class="{ done: item.unlocked && item.stateText !== '内容审核中', review: item.stateText === '内容审核中' }">{{ item.stateText }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </template>

    <AchievementUnlock :queue="achievementQueue" @view-wall="closeAchievementWall" />
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import {
  ACHIEVEMENT_SERIES,
  achievements,
  calculateStats,
  getAchievementProgress,
  rarityConfig,
  checkAchievements
} from '../../utils/achievements'
import { getAchievementRewardItems } from '../../utils/achievementUnlocks'
import { ATLAS_SUBJECTS } from '../../utils/knowledgeAtlas'
import AchievementUnlock from '../../components/AchievementUnlock.vue'
import EmptyState from '../../components/EmptyState.vue'

const RARITY_KEYS = ['common', 'rare', 'epic', 'legendary', 'mythic']

const store = useGameStore()
const userStore = useUserStore()
const stats = ref(calculateStats(store))
const activeSeries = ref('overview')
const statusFilter = ref('all')
const rarityFilter = ref('all')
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
  rarityFilter.value = 'all'
}

// A03：查看成就墙时关闭批量解锁浮层，保留当前成就墙内容
const closeAchievementWall = () => {
  achievementQueue.value = []
}

const list = computed(() => achievements.map(item => {
  const unlocked = (store.achievements || []).includes(item.id)
  const progress = getAchievementProgress(item.id, stats.value) || { current: 0, target: 1, percentage: 0, detail: '' }
  const rarity = rarityConfig[item.rarity] || rarityConfig.common
  const percent = unlocked ? 100 : progress.percentage
  const rewards = item.unlockDef
    ? getAchievementRewardItems(item.id, {
      achievements: store.achievements || [],
      owned: (userStore.companionOutfits && userStore.companionOutfits.owned) || [],
      ledger: store.achievementItemRewardPaid || []
    })
    : []
  const pendingRewards = rewards.filter(r => !r.owned)
  const pendingContent = pendingRewards.filter(r => r.pendingContent)
  let detail = unlocked ? '' : progress.detail
  let stateText = unlocked ? '已获得' : (percent >= 100 ? '可解锁' : (percent > 0 ? '进行中' : '未获得'))
  if (item.unlockDef && unlocked && pendingRewards.length) {
    // 已达成但内容审核未批准：只显示进度已达成 / 内容审核中，绝不显示已拥有
    if (pendingContent.length) {
      stateText = '内容审核中'
      const grantedCount = rewards.length - pendingRewards.length
      detail = `进度已达成 · 内容审核中${grantedCount > 0 ? `（已发放 ${grantedCount}/${rewards.length} 件）` : ''}`
    } else {
      detail = '奖励发放中'
    }
  }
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
    detail,
    percent,
    stateText,
    rewards: rewards.map(r => ({ itemId: r.itemId, name: r.name, owned: r.owned, pendingContent: r.pendingContent })),
    rarityKey: item.rarity,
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

// A02：进度条统一语义色——品牌紫（常规）/ 金色（≥80%）/ 绿色（完成）
const progressTone = (percent, done = false) => {
  if (done || percent >= 100) return 'is-done'
  if (percent >= 80) return 'is-near'
  return ''
}

const activeSeriesInfo = computed(() => {
  return seriesStats.value.find(s => s.key === activeSeries.value) || seriesStats.value[0]
})

// 先按状态筛，再按稀有度筛；两行筛选相互独立
const filteredByStatus = computed(() => {
  if (!activeSeriesInfo.value) return []
  const items = list.value.filter(item => item.series === activeSeriesInfo.value.key)
  if (statusFilter.value === 'unlocked') return items.filter(item => item.unlocked)
  if (statusFilter.value === 'locked') return items.filter(item => !item.unlocked)
  return items
})

const seriesItems = computed(() => {
  const items = filteredByStatus.value
  if (rarityFilter.value === 'all') return items
  return items.filter(item => item.rarityKey === rarityFilter.value)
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

const rarityFilters = computed(() => {
  const items = filteredByStatus.value
  return [
    { key: 'all', label: '全部', count: items.length },
    ...RARITY_KEYS.map((key) => ({
      key,
      label: (rarityConfig[key] || {}).name || key,
      count: items.filter(item => item.rarityKey === key).length
    }))
  ]
})

// A01：最近可拿（全部进行中）与已获得列表，供首行固定筛选切换
const recentFilterItems = computed(() => list.value
  .filter(item => !item.unlocked && item.percent > 0)
  .sort((a, b) => b.percent - a.percent || a.target - b.target))

const unlockedList = computed(() => {
  const order = {}
  ACHIEVEMENT_SERIES.forEach((series, index) => { order[series.key] = index })
  return list.value
    .filter(item => item.unlocked)
    .sort((a, b) => (order[a.series] ?? 99) - (order[b.series] ?? 99) || a.target - b.target)
})

// 最近可拿：跨系列，只取已启动且未解锁的，按完成度排序取 5 条
const recentItems = computed(() => recentFilterItems.value.slice(0, 5))

// 长期目标：每个系列取目标最大的一档，固定入口，避免高档成就无处可看
const longTermItems = computed(() => {
  const highestBySeries = {}
  list.value.forEach((item) => {
    const prev = highestBySeries[item.series]
    if (!prev || item.target > prev.target) highestBySeries[item.series] = item
  })
  return Object.keys(highestBySeries)
    .map(key => highestBySeries[key])
    .filter(item => !item.unlocked)
    .sort((a, b) => b.percent - a.percent || b.target - a.target)
    .slice(0, 6)
})

// 25 册按 5 个学科分组展示；其他系列保持单组平铺
const displayGroups = computed(() => {
  if (activeSeries.value === 'volume') {
    const bySubject = {}
    seriesItems.value.forEach((item) => {
      const subjectId = item.id.split('_')[1]
      if (!bySubject[subjectId]) bySubject[subjectId] = []
      bySubject[subjectId].push(item)
    })
    return ATLAS_SUBJECTS
      .filter(subject => bySubject[subject.id] && bySubject[subject.id].length)
      .map((subject) => {
        const items = bySubject[subject.id]
        return {
          id: subject.id,
          name: subject.name,
          icon: subject.icon,
          items,
          unlocked: items.filter(item => item.unlocked).length,
          total: items.length,
          showHead: true
        }
      })
  }
  return [{ id: 'all', name: '', icon: '', items: seriesItems.value, showHead: false }]
})

// 空态文案跟随当前筛选，避免筛选结果为 0 时整屏白块
const emptyCopy = computed(() => {
  if (rarityFilter.value !== 'all') {
    const name = (rarityConfig[rarityFilter.value] || {}).name || ''
    return { title: `本系列暂无${name}成就`, desc: '切换稀有度或状态再看看' }
  }
  if (statusFilter.value === 'unlocked') return { title: '本系列还没有已获得的成就', desc: '完成目标即可点亮' }
  if (statusFilter.value === 'locked') return { title: '本系列成就已全部点亮', desc: '去看看其他系列吧' }
  return { title: '暂无成就数据', desc: '完成答题任务后即可查看成就' }
})
</script>

<style lang="scss" scoped>
.page {
  min-height: calc(100 * var(--vh1));
  background: $c-bg;
  padding-bottom: calc(24rpx + env(safe-area-inset-bottom));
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
  border-radius: $rr-pill;
  background: rgba(255, 255, 255, 0.3);
  overflow: hidden;
}

.hero-fill {
  height: 100%;
  border-radius: $rr-pill;
  background: $c-surface;
}

.weekly-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 20rpx 24rpx 0;
  padding: 20rpx 24rpx;
  border-radius: $r-card;
  background: $c-surface;
  box-shadow: $shadow-token;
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

/* A02：内容大卡 18px，小卡/入口 12px，弹层 24px，标签 999px */
.panel {
  margin: 20rpx 24rpx 0;
  padding: 20rpx;
  border-radius: $r-lg;
  background: $c-surface;
  box-shadow: $shadow-token;
}

.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 12rpx;
}

.panel-title {
  font-size: 28rpx;
  font-weight: bold;
  color: $c-gray-900;
}

.panel-sub {
  font-size: 24rpx;
  color: $c-ink-3;
}

.panel-empty {
  padding: 8rpx 0 4rpx;
  font-size: 24rpx;
  color: $c-ink-3;
}

.focus-item {
  display: flex;
  align-items: flex-start;
  padding: 14rpx 0;
  border-top: 2rpx solid $c-line;
}

.focus-item:first-child {
  padding-top: 0;
  border-top: 0;
}

.focus-icon {
  margin-right: 14rpx;
  font-size: 32rpx;
  line-height: 1.5;
}

.focus-body {
  flex: 1;
  min-width: 0;
}

.focus-top {
  display: flex;
  align-items: center;
}

.focus-name {
  font-size: 26rpx;
  font-weight: bold;
  color: $c-ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.focus-series {
  flex: none;
  margin-left: 10rpx;
  padding: 0 8rpx;
  border-radius: $rr-pill;
  font-size: 24rpx;
  color: $c-ink-3;
  background: $c-surface-3;
}

.focus-pct {
  flex: none;
  margin-left: auto;
  padding-left: 8rpx;
  font-size: 24rpx;
  font-weight: bold;
  color: $c-brand-ink;
}

.focus-detail {
  display: block;
  margin-top: 2rpx;
  font-size: 24rpx;
  color: $c-ink-3;
}

/* A01：首行固定三个筛选 chip */
.filter-primary {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px 0;
}
.primary-chip {
  flex: 1;
  min-height: 36px;
  padding: 0 8px;
  border-radius: $rr-pill;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  background: $c-surface;
  border: 1px solid #E9ECF2;
  color: $c-ink;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}
.primary-chip.active {
  background: $c-brand;
  border-color: $c-brand-ink;
  color: $c-white;
  font-weight: bold;
}
.primary-chip-count {
  font-size: 12px;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
}

/* A01：第二行“全部分类”紧凑 chips，横向滚动 + 右缘 16px 渐隐 */
.series-sub-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding-left: 16px;
}
.series-sub-label {
  flex: none;
  font-size: 12px;
  line-height: 18px;
  color: #596173;
  white-space: nowrap;
}
.series-rail-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.series-rail {
  width: 100%;
  white-space: nowrap;
}

.rail-inner {
  display: inline-flex;
  padding: 0 20px 4px 0;
}

.series-chip {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  gap: 4rpx;
  height: 64rpx;
  margin-right: 8rpx;
  padding: 0 12rpx;
  border-radius: $rr-pill;
  background: $c-surface;
  border: 2rpx solid transparent;
  box-shadow: $shadow-near;
  box-sizing: border-box;
}
.series-sub-row .chip-icon { font-size: 22rpx; }
.series-sub-row .chip-name,
.series-sub-row .chip-count { font-size: 24rpx; }
.rail-fade {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 16px;
  pointer-events: none;
  background: linear-gradient(90deg, rgba(245, 245, 245, 0) 0%, $c-bg 100%);
}

.series-chip.active {
  background: $c-brand;
  border-color: $c-brand-ink;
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
  border-radius: $r-card;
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
  color: $c-brand-ink;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.series-card .fill { background: $c-brand; }
.series-card.done .fill { background: $c-green; }

.detail-head {
  margin: 16rpx 24rpx 0;
  padding: 20rpx;
  border-radius: $r-lg;
  background: $c-surface;
  box-shadow: $shadow-token;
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
  color: $c-ink-3;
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
  border-radius: $r-card;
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
  color: $c-ink-3;
}

.filter.active .filter-label,
.filter.active .filter-count {
  color: $c-white;
}

.filter-caption {
  display: block;
  margin: 10rpx 24rpx 0;
  font-size: 24rpx;
  color: $c-ink-3;
}

.rarity-filters {
  padding-top: 8rpx;
}

.group-block {
  padding-top: 4rpx;
}

.group-head {
  display: flex;
  align-items: center;
  margin: 12rpx 24rpx 0;
  padding: 12rpx 16rpx;
  border-radius: $r-card;
  background: $c-surface-3;
}

.group-icon {
  margin-right: 8rpx;
  font-size: 28rpx;
}

.group-name {
  flex: 1;
  font-size: 26rpx;
  font-weight: bold;
  color: $c-ink;
}

.group-count {
  font-size: 24rpx;
  color: $c-ink-3;
}

.group-block .grid {
  padding-top: 12rpx;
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
  border-radius: $r-card;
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
  border-radius: $rr-pill;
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
  color: $c-ink-3;
  text-align: center;
}

.rewards {
  width: 100%;
  margin-top: 8rpx;
  padding-top: 8rpx;
  border-top: 2rpx dashed $c-line;
}

.rewards-label {
  display: block;
  font-size: 22rpx;
  color: $c-ink-3;
  text-align: center;
}

.rewards-list {
  margin-top: 4rpx;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
}

.reward-chip {
  margin: 4rpx;
  padding: 2rpx 10rpx;
  border-radius: $rr-pill;
  background: $c-surface-3;
  font-size: 22rpx;
  color: $c-gray-500;
  line-height: 1.5;
}

.reward-chip.owned {
  background: #e9f7ef;
  color: $c-success-text;
}

.reward-chip.pending {
  background: #fdf3e1;
  color: #8a5a12;
}

.track {
  width: 100%;
  height: 8rpx;
  margin-top: 10rpx;
  border-radius: $rr-pill;
  background: $c-surface-3;
  overflow: hidden;
}

/* A02：进度条统一品牌紫；≥80% 金色；完成绿色（覆盖各卡片里的行内 rarityColor） */
.fill {
  height: 100%;
  background: $c-brand;
  border-radius: $rr-pill;
}
.fill.is-near { background: #F2A93B; }
.fill.is-done,
.series-card.done .fill.is-done { background: $c-green; }

.foot {
  width: 100%;
  margin-top: 8rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.num {
  font-size: 24rpx;
  color: $c-ink-3;
}

.state {
  font-size: 24rpx;
  color: $c-ink-3;
}

.state.done {
  /* 浅色下 #27ae60 对白底仅 2.87，统一用 ≥4.5 的成功文字 token */
  color: $c-success-text;
}

.state.review {
  color: #8a5a12;
}

</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="packageQuiz/achievements/achievements"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
