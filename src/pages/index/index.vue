<template>
  <view class="home">
    <!-- 首次加载遮罩，防止空白页面 -->
    <view v-if="!isReady" class="loading-screen">
      <text class="loading-icon">🚀</text>
      <text class="loading-text">加载中...</text>
    </view>

    <!-- 错误提示（统一空态组件） -->
    <view v-else-if="loadError" class="error-screen">
      <EmptyState
        image="/static/art/empty/load-error.webp"
        emoji="⚠️"
        title="加载出错"
        desc="请下拉刷新，或重新加载页面"
        action-text="重新加载"
        @action="reloadPage"
      />
    </view>

    <template v-else>
      <!-- 安全区域占位 -->
      <view :style="{ height: statusBarHeight + 'px' }"></view>

      <!-- 1. 顶部区域：用户信息 + 经验条 -->
      <view class="top-section">
        <view class="user-header">
          <view class="avatar">
            <text class="avatar-icon">👤</text>
          </view>
          <view class="user-info">
            <view class="nickname">{{ store.user.nickname }}</view>
            <view class="level">Lv.{{ store.user.level }} 时空学徒</view>
          </view>
          <view class="resources">
            <view class="resource-item">
              <view class="app-icon icon-coin resource-icon"></view>
              <text>{{ store.user.coins }}</text>
            </view>
          </view>
        </view>

        <!-- 经验条 -->
        <view class="exp-bar">
          <view class="exp-progress" :style="{ width: expPercent + '%' }"></view>
          <text class="exp-text">EXP: {{ store.user.exp - store.expAtCurrentLevel(store.user.level) }}/{{ store.expNeededForNextLevel(store.user.level) }}</text>
        </view>
      </view>

      <!-- 首屏主行动：继续最近未通关的课 -->
      <view class="continue-cta" @tap="handleContinue">
        <text class="continue-cta-text">{{ continueLabel }}</text>
      </view>

      <!-- 2. 宫格功能区（次级入口：白底描边） -->
      <view class="grid-section">
        <!-- 第一行：探险模式 + 智能推荐 -->
        <view class="grid-row">
          <view class="grid-item grid-item-adventure" @tap="handleModuleClick('adventure')">
            <text class="grid-icon">🗺️</text>
            <text class="grid-title">探险模式</text>
            <text class="grid-desc">{{ completedLevelCount }} 关已通关</text>
          </view>
          <view class="grid-item grid-item-recommend" :class="{ locked: !isRecommendUnlocked }" @tap="handleModuleClick('recommend')">
            <text class="grid-icon">🤖</text>
            <text class="grid-title">智能推荐</text>
            <text class="grid-desc" v-if="isRecommendUnlocked">{{ recommendDescText }}</text>
            <!-- 锁定遮罩 -->
            <view v-if="!isRecommendUnlocked" class="lock-overlay">
              <view class="app-icon icon-lock lock-icon"></view>
              <text class="lock-hint">{{ recommendUnlockHint }}</text>
            </view>
          </view>
        </view>
        <!-- 第二行：历史时间轴 + 地理探索 -->
        <view class="grid-row">
          <view class="grid-item grid-item-timeline" :class="{ locked: !isTimelineUnlocked }" @tap="handleModuleClick('timeline')">
            <text class="grid-icon">📅</text>
            <text class="grid-title">历史时间轴</text>
            <!-- 锁定遮罩 -->
            <view v-if="!isTimelineUnlocked" class="lock-overlay">
              <view class="app-icon icon-lock lock-icon"></view>
              <text class="lock-hint">{{ timelineUnlockHint }}</text>
            </view>
          </view>
          <view class="grid-item grid-item-geo" :class="{ locked: !isGeoUnlocked }" @tap="handleModuleClick('geo')">
            <text class="grid-icon">🌍</text>
            <text class="grid-title">地理探索图谱</text>
            <!-- 锁定遮罩 -->
            <view v-if="!isGeoUnlocked" class="lock-overlay">
              <view class="app-icon icon-lock lock-icon"></view>
              <text class="lock-hint">{{ geoUnlockHint }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 每日一题（独立于关卡体系，不写星级/不解锁） -->
      <view class="daily-card" :class="{ done: dailyState.completed }">
        <view class="daily-row" @tap="handleDailyQuiz">
          <text class="daily-icon">📆</text>
          <view class="daily-body">
            <text class="daily-title">每日一题</text>
            <text class="daily-desc">{{ dailyMixText }}</text>
          </view>
          <view class="daily-right">
            <text class="daily-progress">{{ dailyState.completed ? '10/10' : (dailyState.answeredCount || 0) + '/' + DAILY_QUIZ_TOTAL }}</text>
            <text class="daily-action">{{ dailyState.completed ? '明天再来' : '开始' }}</text>
          </view>
        </view>
        <view class="daily-footer">
          <text>连续 {{ dailyState.streakDays }} 天</text>
          <text>最长 {{ dailyState.longestStreak }} 天</text>
          <text>累计 {{ dailyState.completedDays }} 天</text>
        </view>
      </view>

      <!-- 抢答赛（三科混抽，独立于关卡体系） -->
      <view class="daily-card sprint-card">
        <view class="daily-row" @tap="handleSprint">
          <text class="daily-icon">⚡</text>
          <view class="daily-body">
            <text class="daily-title">抢答赛</text>
            <text class="daily-desc">{{ sprintMixText }} · 每题 10 秒</text>
          </view>
          <view class="daily-right">
            <text class="daily-progress">最佳 {{ sprintBest.bestCorrect }} 题</text>
            <text class="daily-action">开始</text>
          </view>
        </view>
        <view class="daily-footer">
          <text>15 题</text>
          <text>最大连击 {{ sprintBest.bestCombo }}</text>
          <text>{{ sprintBest.bestTime > 0 ? '最快 ' + sprintBest.bestTime.toFixed(1) + ' 秒' : '暂无记录' }}</text>
        </view>
      </view>

      <!-- 周常任务（入口前置，页面复用成就墙顶部入口） -->
      <view class="daily-card">
        <view class="daily-row" @tap="handleWeeklyTasks">
          <text class="daily-icon">🎯</text>
          <view class="daily-body">
            <text class="daily-title">周常任务</text>
            <text class="daily-desc">本周已完成 {{ weeklyDone }}/{{ weeklyTotal }} 项 · 最高 300 金币</text>
          </view>
          <view class="daily-right">
            <text class="daily-action">查看</text>
          </view>
        </view>
      </view>

      <!-- 成就墙（只读个人成就，不写星级/不解锁） -->
      <view class="daily-card">
        <view class="daily-row" @tap="handleAchievements">
          <text class="daily-icon">🏆</text>
          <view class="daily-body">
            <text class="daily-title">成就墙</text>
            <text class="daily-desc">已解锁 {{ store.achievements.length }} 个成就</text>
          </view>
          <view class="daily-right">
            <text class="daily-action">查看</text>
          </view>
        </view>
      </view>

      <!-- 4. 底部统计 -->
      <view class="stats-row">
        <text class="stats-text">已答题 {{ totalQuestions }} | 正确率 {{ correctRate }}% | 错题本 {{ store.wrongQuestions.length }}</text>
      </view>

      <!-- 暂无可推荐关卡：沿用推荐入口的空态提示，改为带插画的浮层 -->
      <view v-if="recommendEmptyVisible" class="recommend-empty-mask" @tap="closeRecommendEmpty">
        <view class="recommend-empty-panel" @tap.stop>
          <EmptyState
            image="/static/art/empty/no-recommend.webp"
            title="暂无可推荐关卡"
            desc="当前没有可定位的关次，先去探险模式完成一关吧"
            action-text="去探险"
            @action="goAdventureFromEmpty"
          />
        </view>
      </view>

    </template>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import EmptyState from '../../components/EmptyState.vue'
import { getSubjectLabel } from '../../utils/volumeTitle'
import { getDailyQuizState, getDailyComposition, DAILY_QUIZ_TOTAL } from '../../utils/dailyQuiz'
import { buildWeeklyList } from '../../utils/weeklyTasks'
import { dataManager } from '../../utils/dataManager'
import { normalizeSprintBest, SPRINT_SUBJECT_COUNTS } from '../../utils/sprintQuiz'
import { recommendNextLevel } from '../../utils/smartAnalysis'
import { useNavBar } from '../../composables/useNavBar'

const store = useGameStore()
const userStore = useUserStore()
const { statusBarHeight } = useNavBar()

const isReady = ref(false)
const loadError = ref(false)

// ===== 每日一题（独立存储，与关卡体系隔离） =====
const dailyState = ref(getDailyQuizState(store.getTodayStr()))

function refreshDailyState() {
  dailyState.value = getDailyQuizState(store.getTodayStr())
}

function handleDailyQuiz() {
  if (dailyState.value.completed) {
    uni.showToast({ title: '明天再来', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/packageQuiz/game/game?mode=daily' })
}

onShow(refreshDailyState)

// ===== 抢答赛（只读 sprintBest，不影响关卡存档） =====
const sprintBest = ref({ bestCorrect: 0, bestCombo: 0, bestTime: 0 })

const SUBJECT_CN = { history: '历史', geography: '地理', morality: '道法', biology: '生物', chemistry: '化学' }
// 标签只展示今日实际构成：已学范围覆盖不到的学科不出现，也不承诺固定 5 科配比
const dailyMixText = computed(() => {
  // 依赖 dailyState：题号落盘/刷新后标签同步更新
  const composition = getDailyComposition(store, dailyState.value.date || store.getTodayStr())
  const text = composition.subjects
    .map(item => `${SUBJECT_CN[item.subject] || item.subject} ${item.count}`)
    .join(' · ')
  return text || '按已学范围抽题'
})

// ===== 周常任务（入口前置，进度与周常页同源） =====
const weeklySummary = computed(() => buildWeeklyList(store))
const weeklyDone = computed(() => weeklySummary.value.tasks.filter(t => t.done).length)
const weeklyTotal = computed(() => weeklySummary.value.tasks.length)

function handleWeeklyTasks() {
  uni.navigateTo({ url: '/packageQuiz/weekly/weekly' })
}
const sprintMixText = Object.entries(SPRINT_SUBJECT_COUNTS)
  .map(([id, count]) => `${SUBJECT_CN[id] || id} ${count}`)
  .join(' · ')

function refreshSprintBest() {
  try {
    sprintBest.value = normalizeSprintBest((dataManager.loadGame() || {}).sprintBest)
  } catch (e) {
    sprintBest.value = { bestCorrect: 0, bestCombo: 0, bestTime: 0 }
  }
}

function handleSprint() {
  uni.navigateTo({ url: '/packageQuiz/sprint/sprint' })
}

function handleAchievements() {
  uni.navigateTo({ url: '/packageQuiz/achievements/achievements' })
}

onShow(() => {
  refreshDailyState()
  refreshSprintBest()
})

// ===== 经验条 =====
const expPercent = computed(() => {
  const needed = store.expNeededForNextLevel(store.user.level)
  const base = store.expAtCurrentLevel(store.user.level)
  const current = store.user.exp - base
  return Math.min(Math.round((current / needed) * 100), 100)
})

// ===== 首屏主行动：与智能推荐共用「下一未通关」口径 =====
const recommendTarget = computed(() => recommendNextLevel(store))
const continueTarget = recommendTarget

const continueLabel = computed(() => {
  const t = continueTarget.value
  if (!t) return '开始第 1 课'
  if (t.reason === 'all-clear') return '全部通关 · 复习第 1 课'
  const prefix = t.subject === 'history' ? '' : getSubjectLabel(t.subject)
  return '继续' + prefix + t.chapterTag
})

function handleContinue() {
  const t = continueTarget.value
  const url = '/packageQuiz/adventure-map/adventure-map?subject=' + (t ? t.subject : 'history')
    + '&volume=' + (t ? t.volume : 'upper')
    + '&chapter=' + encodeURIComponent(t ? t.chapterTag : '第1课')
    + '&levelId=' + (t ? t.levelId : '1-1')
  uni.navigateTo({
    url: url,
    fail: () => uni.showToast({ title: '暂时无法打开关卡', icon: 'none' })
  })
}

function reloadPage() {
  // #ifdef H5
  location.reload()
  // #endif
  // #ifndef H5
  uni.reLaunch({ url: '/pages/index/index' })
  // #endif
}

// ===== 统计（读持久化的累计数据，不再依赖当前会话的 answers）=====
const totalQuestions = computed(() => userStore.totalAnswered || 0)

const correctRate = computed(() => userStore.accuracy || 0)

// ===== 模块解锁体系（答题驱动） =====

// 已完成的关卡数
const completedLevelCount = computed(() => {
  var progress = store.levelProgress || {}
  return Object.keys(progress).filter(function(k) { return progress[k].completed }).length
})

// 探险模式：主线功能，默认解锁
const isAdventureUnlocked = computed(() => true)

// 智能推荐：答题10道解锁
const isRecommendUnlocked = computed(() => {
  return totalQuestions.value >= 10
})

const recommendUnlockHint = computed(() => {
  var remaining = 10 - totalQuestions.value
  if (remaining <= 0) return '即将解锁...'
  return '答对' + remaining + '道题解锁'
})

// 历史时间轴：答题30道解锁
const isTimelineUnlocked = computed(() => {
  return totalQuestions.value >= 30
})

const timelineUnlockHint = computed(() => {
  var remaining = 30 - totalQuestions.value
  if (remaining <= 0) return '即将解锁...'
  return '答对' + remaining + '道题解锁'
})

// 地理探索图谱：答题30道解锁
const isGeoUnlocked = computed(() => {
  return totalQuestions.value >= 30
})

const geoUnlockHint = computed(() => {
  var remaining = 30 - totalQuestions.value
  if (remaining <= 0) return '即将解锁...'
  return '答对' + remaining + '道题解锁'
})

// ===== 智能推荐 =====
// 推荐结果落到册、课、关三级；无可用目标时返回 null，由卡片显示空态
const recommendEmptyVisible = ref(false)

const recommendDescText = computed(() => {
  return recommendTarget.value ? recommendTarget.value.desc : '暂无可推荐关卡'
})

function closeRecommendEmpty() {
  recommendEmptyVisible.value = false
}

function goAdventureFromEmpty() {
  recommendEmptyVisible.value = false
  uni.navigateTo({ url: '/packageQuiz/volume-select/volume-select' })
}

// ===== 模块点击处理 =====
function handleModuleClick(module) {
  switch (module) {
    case 'adventure':
      uni.navigateTo({ url: '/packageQuiz/volume-select/volume-select' })
      break
    case 'recommend': {
      if (!isRecommendUnlocked.value) {
        showLockTip(recommendUnlockHint.value)
        return
      }
      const target = recommendTarget.value
      if (!target) {
        recommendEmptyVisible.value = true
        return
      }
      // 复用现有 volume / chapter / levelId 参数，直达地图并进入该关
      uni.navigateTo({
        url: '/packageQuiz/adventure-map/adventure-map?subject=' + target.subject
          + '&volume=' + target.volume
          + '&chapter=' + encodeURIComponent(target.chapterTag)
          + '&levelId=' + target.levelId,
        fail: () => uni.showToast({ title: '暂时无法打开关卡', icon: 'none' })
      })
      break
    }
    case 'timeline':
      if (!isTimelineUnlocked.value) {
        showLockTip(timelineUnlockHint.value)
        return
      }
      uni.navigateTo({ url: '/pages/timeline/timeline' })
      break
    case 'geo':
      if (!isGeoUnlocked.value) {
        showLockTip(geoUnlockHint.value)
        return
      }
      uni.navigateTo({ url: '/pages/geo-explore/geo-explore' })
      break
  }
}

function showLockTip(hint) {
  uni.showToast({ title: hint || '模块未解锁', icon: 'none', duration: 2000 })
}

// ===== 生命周期 =====
onMounted(async () => {
  try {
    loadError.value = false
  } catch (e) {
    console.error('加载失败:', e)
    loadError.value = true
  } finally {
    isReady.value = true
  }
})
</script>

<style lang="scss" scoped>
.home {
  min-height: 100vh;
  background: $c-bg-warm;
  padding: 0 $spr-32 $spr-64;
}

/* 加载中 */
.loading-screen {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: $c-bg-warm;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  gap: $spr-16;
}
.loading-icon { font-size: $fsr-64; animation: bounce 1s ease infinite; }
.loading-text { font-size: $fsr-28; color: $c-brand; font-weight: bold; }
@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-$spr-16); }
}

/* 错误提示 */
.error-screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: $spr-32;
}

.error-screen .empty-state-card {
  width: 100%;
}

/* ===== 1. 顶部区域 ===== */
.top-section { padding-top: $spr-16; margin-bottom: $spr-16; }

.user-header {
  display: flex;
  align-items: center;
  background: $c-white;
  border-radius: $rr-24;
  padding: $spr-16 $spr-24;
  margin-bottom: $spr-16;
  box-shadow: $shadow-1;
}

.avatar { margin-right: $spr-16; }
.avatar-icon { font-size: $fsr-48; }

.user-info { flex: 1; min-width: 0; }
.nickname { font-size: $fsr-32; font-weight: bold; color: $c-gray-900; }
.level { font-size: $fsr-24; color: $c-gray-500; margin-top: $spr-8; }

.resources { display: flex; align-items: center; }
.resource-item {
  display: flex;
  align-items: center;
  gap: $spr-8;
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-warning-text;
}
.resource-icon { width: 28rpx; height: 28rpx; }

.exp-bar {
  position: relative;
  height: 36rpx;
  background: $c-track-warm;
  border-radius: $rr-pill;
  overflow: hidden;
}
.exp-progress {
  height: 100%;
  background: $grad-brand;
  border-radius: $rr-pill;
  transition: width $motion-slow ease;
}
.exp-text {
  position: absolute;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  font-size: $fsr-24;
  color: $c-white;
  font-weight: bold;
  white-space: nowrap;
}

/* ===== 首屏主行动按钮（52px） ===== */
.continue-cta {
  height: $btnr-lg;
  border-radius: $rr-24;
  background: $c-brand;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: $spr-24;
  box-shadow: $shadow-2;
  transition: background $motion-fast ease;
}
.continue-cta:active { background: $c-brand-pressed; }
.continue-cta-text {
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-white;
  white-space: nowrap;
}

/* ===== 3. 宫格功能区（次级：白底描边） ===== */
.grid-section { margin-bottom: $spr-32; }

.grid-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: $spr-16;
  margin-bottom: $spr-16;
}
.grid-row:last-child { margin-bottom: 0; }

.grid-item {
  border-radius: $rr-24;
  padding: $spr-32 $spr-16;
  text-align: center;
  min-height: 220rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: $c-white;
  border: 2rpx solid $c-gray-200;
  box-shadow: $shadow-1;
  position: relative;
  overflow: hidden;
  transition: transform $motion-base ease;
}

/* 锁定状态：中性灰，红色只留答错 */
.grid-item.locked {
  background: $c-gray-100;
  border-color: $c-gray-200;
  box-shadow: none;
}

.grid-icon { font-size: $fsr-48; display: block; margin-bottom: $spr-24; }
.grid-title { font-size: $fsr-28; font-weight: bold; color: $c-gray-900; display: block; margin-bottom: $spr-8; }
.grid-desc { font-size: $fsr-24; color: $c-gray-500; display: block; line-height: 1.4; }

/* 锁定遮罩 */
.lock-overlay {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(255, 255, 255, 0.92);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: $spr-24;
  border-radius: $rr-24;
  z-index: 2;
  padding: 0 $spr-16;
}

.lock-icon {
  width: 44rpx;
  height: 44rpx;
  color: $c-gray-400;
}

.lock-hint {
  font-size: $fsr-24;
  color: $c-gray-600;
  font-weight: 500;
  padding: 0 $spr-16;
  text-align: center;
  line-height: 1.4;
}

/* ===== 每日一题 / 抢答赛 ===== */
.daily-card {
  margin-bottom: $spr-32;
  background: $c-white;
  border-radius: $rr-24;
  padding: $spr-24;
  box-shadow: $shadow-1;
  border-left: 8rpx solid $c-brand;
}
.daily-card.done { border-left-color: $c-success; }
.sprint-card { border-left-color: $c-brand; }
.daily-row {
  display: flex;
  align-items: center;
  gap: $spr-16;
}
.daily-icon { font-size: $fsr-48; color: $c-brand; }
.daily-body { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.daily-title { font-size: $fsr-28; font-weight: bold; color: $c-gray-900; }
.daily-desc { font-size: $fsr-24; color: $c-gray-500; margin-top: $spr-8; }
.daily-right { display: flex; flex-direction: column; align-items: flex-end; }
.daily-progress { font-size: $fsr-28; font-weight: bold; color: $c-brand; }
.daily-action {
  margin-top: $spr-8;
  font-size: $fsr-24;
  color: $c-white;
  background: $c-brand;
  border-radius: $rr-pill;
  padding: 4rpx $spr-24;
  white-space: nowrap;
}
.daily-card.done .daily-progress { color: $c-success-text; }
.daily-card.done .daily-action { background: $c-success; }
.daily-footer {
  display: flex;
  justify-content: space-between;
  margin-top: $spr-16;
  padding-top: $spr-16;
  border-top: 1rpx dashed $c-gray-200;
  font-size: $fsr-24;
  color: $c-gray-500;
}

/* ===== 4. 底部统计 ===== */
.stats-row {
  margin-top: $spr-32;
  text-align: center;
  background: $c-white;
  border-radius: $rr-24;
  padding: $spr-24;
  box-shadow: $shadow-1;
}
.stats-text { font-size: $fsr-24; color: $c-gray-500; letter-spacing: 2rpx; }

/* ===== 暂无可推荐关卡浮层 ===== */
.recommend-empty-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 40rpx;
}

.recommend-empty-panel {
  width: 100%;
  max-width: 640rpx;
  background: #FFFFFF;
  border-radius: 24rpx;
  overflow: hidden;
}
</style>
