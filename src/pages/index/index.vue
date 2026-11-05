<template>
  <view class="home">
    <!-- 首次加载遮罩，防止空白页面 -->
    <view v-if="!isReady" class="loading-screen">
      <text class="loading-icon">🚀</text>
      <text class="loading-text">加载中...</text>
    </view>

    <!-- 错误提示 -->
    <view v-else-if="loadError" class="error-screen">
      <text class="error-icon">⚠️</text>
      <text class="error-text">加载出错，请下拉刷新重试</text>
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
              <text>💎</text>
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

      <!-- 2. 宫格功能区 -->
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
              <text class="lock-icon">🔒</text>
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
              <text class="lock-icon">🔒</text>
              <text class="lock-hint">{{ timelineUnlockHint }}</text>
            </view>
          </view>
          <view class="grid-item grid-item-geo" :class="{ locked: !isGeoUnlocked }" @tap="handleModuleClick('geo')">
            <text class="grid-icon">🌍</text>
            <text class="grid-title">地理探索图谱</text>
            <!-- 锁定遮罩 -->
            <view v-if="!isGeoUnlocked" class="lock-overlay">
              <text class="lock-icon">🔒</text>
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
            <text class="daily-desc">历史 5 · 地理 3 · 道法 2</text>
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
            <text class="daily-desc">历史 6 · 地理 5 · 道法 4 · 每题 10 秒</text>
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

      <!-- 4. 底部统计 -->
      <view class="stats-row">
        <text class="stats-text">已答题 {{ totalQuestions }} | 正确率 {{ correctRate }}% | 错题本 {{ store.wrongQuestions.length }}</text>
      </view>

      <!-- 调试按钮（角落） -->
      <view class="debug-fab" @tap="toggleDebugMode">
        <text class="debug-fab-text">{{ isDebugMode ? '🛠' : '🔧' }}</text>
      </view>

      <!-- 调试面板 -->
      <view v-if="showDebugPanel" class="debug-panel">
        <view class="debug-panel-header">
          <text class="debug-panel-title">调试面板</text>
          <text class="debug-close" @tap="showDebugPanel = false">✕</text>
        </view>
        <view class="debug-panel-body">
          <view class="debug-status">
            <text>调试模式：{{ isDebugMode ? '已开启' : '未开启' }}</text>
          </view>

          <!-- 报错记录区 -->
          <view class="debug-section-title">报错记录 ({{ errorReports.length }} 条)</view>
          <scroll-view scroll-y class="error-report-list" v-if="errorReports.length > 0">
            <view class="error-report-item" v-for="(r, i) in errorReports" :key="i">
              <text class="er-source">[{{ r.source }}] {{ r.issue }}</text>
              <text class="er-term">{{ r.term || r.wordId }}</text>
              <text class="er-question">{{ r.question ? r.question.substring(0, 50) : '' }}{{ r.question && r.question.length > 50 ? '...' : '' }}</text>
              <text class="er-options">选项: {{ r.options.join(' | ') }}</text>
              <text class="er-correct">正确: {{ r.correctAnswer || (r.options && r.options[r.correctIndex] || '') }}</text>
            </view>
          </scroll-view>
          <text v-else class="er-empty">暂无报错记录</text>

          <view class="debug-actions">
            <view v-if="!isDebugMode" class="debug-btn debug-btn-primary" @tap="store.enterDebugMode()">
              <text class="debug-btn-text-primary">解锁全部功能</text>
            </view>
            <view v-if="isDebugMode" class="debug-btn" @tap="store.exitDebugMode()">
              <text class="debug-btn-text">关闭调试</text>
            </view>
            <view class="debug-btn" @tap="exportErrorReports" v-if="errorReports.length > 0">
              <text class="debug-btn-text">复制报错到剪贴板</text>
            </view>
            <view class="debug-btn debug-btn-danger" @tap="clearErrorReports" v-if="errorReports.length > 0">
              <text class="debug-btn-text">清空报错记录</text>
            </view>
          </view>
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
import { getDailyQuizState, DAILY_QUIZ_TOTAL } from '../../utils/dailyQuiz'
import { dataManager } from '../../utils/dataManager'
import { normalizeSprintBest } from '../../utils/sprintQuiz'
import { getUnlockProgress } from '../../utils/timelineData'
import { getUnlockProgress as getGeoUnlockProgress } from '../../utils/geoExploreData'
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

// ===== 统计（读持久化的累计数据，不再依赖当前会话的 answers）=====
const totalQuestions = computed(() => userStore.totalAnswered || 0)

const correctRate = computed(() => userStore.accuracy || 0)

// ===== 模块解锁体系（答题驱动） =====

// 已完成的关卡数
const completedLevelCount = computed(() => {
  var progress = store.levelProgress || {}
  return Object.keys(progress).filter(function(k) { return progress[k].completed }).length
})

// 是否处于调试模式
const isDebugMode = computed(() => store.isDebugMode)
const showDebugPanel = ref(false)
const errorReports = ref([])

function toggleDebugMode() {
  loadErrorReports()
  showDebugPanel.value = true
}

function loadErrorReports() {
  try {
    var stored = uni.getStorageSync('question_error_reports')
    if (stored) {
      errorReports.value = JSON.parse(stored) || []
    } else {
      errorReports.value = []
    }
  } catch (e) {
    errorReports.value = []
  }
}

function exportErrorReports() {
  if (errorReports.value.length === 0) {
    uni.showToast({ title: '暂无报错记录', icon: 'none' })
    return
  }
  var text = JSON.stringify(errorReports.value, null, 2)
  uni.setClipboardData({
    data: text,
    success: function() {
      uni.showToast({ title: '已复制' + errorReports.value.length + '条记录', icon: 'none' })
    }
  })
}

function clearErrorReports() {
  uni.showModal({
    title: '确认清空',
    content: '将清空所有 ' + errorReports.value.length + ' 条报错记录',
    success: function(res) {
      if (res.confirm) {
        uni.removeStorageSync('question_error_reports')
        errorReports.value = []
        uni.showToast({ title: '已清空', icon: 'none' })
      }
    }
  })
}

// 探险模式：主线功能，默认解锁
const isAdventureUnlocked = computed(() => true)

// 智能推荐：答题10道解锁
const isRecommendUnlocked = computed(() => {
  if (isDebugMode.value) return true
  return totalQuestions.value >= 10
})

const recommendUnlockHint = computed(() => {
  var remaining = 10 - totalQuestions.value
  if (remaining <= 0) return '即将解锁...'
  return '答对' + remaining + '道题解锁'
})

// 历史时间轴：答题30道解锁
const isTimelineUnlocked = computed(() => {
  if (isDebugMode.value) return true
  return totalQuestions.value >= 30
})

const timelineUnlockHint = computed(() => {
  var remaining = 30 - totalQuestions.value
  if (remaining <= 0) return '即将解锁...'
  return '答对' + remaining + '道题解锁'
})

// 地理探索图谱：答题30道解锁
const isGeoUnlocked = computed(() => {
  if (isDebugMode.value) return true
  return totalQuestions.value >= 30
})

const geoUnlockHint = computed(() => {
  var remaining = 8 - completedLevelCount.value
  if (remaining <= 0) return '即将解锁...'
  return '通关' + remaining + '个关卡解锁'
})

// ===== 智能推荐 =====
// 推荐结果落到册、课、关三级；无可用目标时返回 null，由卡片显示空态
const recommendTarget = computed(() => recommendNextLevel(store))

const recommendDescText = computed(() => {
  return recommendTarget.value ? recommendTarget.value.desc : '暂无可推荐关卡'
})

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
        uni.showModal({
          title: '暂无可推荐关卡',
          content: '当前没有可定位的关次，先去探险模式完成一关吧',
          showCancel: false,
          confirmText: '去探险',
          success: function() {
            uni.navigateTo({ url: '/packageQuiz/volume-select/volume-select' })
          }
        })
        return
      }
      // 复用现有 volume / chapter / levelId 参数，直达地图并进入该关
      uni.navigateTo({
        url: '/packageQuiz/adventure-map/adventure-map?subject=' + target.subject
          + '&volume=' + target.volume
          + '&chapter=' + encodeURIComponent(target.chapterTag)
          + '&levelId=' + target.levelId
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

<style scoped>
.home {
  min-height: 100vh;
  background: #F5F2EE;
  padding: 0 32rpx 80rpx;
}

/* 加载中 */
.loading-screen {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: #F5F2EE;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  gap: 20rpx;
}
.loading-icon { font-size: 80rpx; animation: bounce 1s ease infinite; }
.loading-text { font-size: 32rpx; color: #7B68EE; font-weight: bold; }
@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-20rpx); }
}

/* 错误提示 */
.error-screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  gap: 20rpx;
}
.error-icon { font-size: 80rpx; }
.error-text { font-size: 28rpx; color: #6B7280; }

/* ===== 1. 顶部区域 ===== */
.top-section { padding-top: 16rpx; margin-bottom: 24rpx; }

.user-header {
  display: flex;
  align-items: center;
  background: #FFFFFF;
  border-radius: 24rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.06);
}

.avatar { margin-right: 16rpx; }
.avatar-icon { font-size: 56rpx; }

.user-info { flex: 1; }
.nickname { font-size: 30rpx; font-weight: bold; color: #1F2937; }
.level { font-size: 24rpx; color: #6B7280; margin-top: 4rpx; }

.resources { display: flex; align-items: center; }
.resource-item { display: flex; align-items: center; gap: 6rpx; font-size: 28rpx; font-weight: bold; color: #C41E3A; }

.exp-bar {
  position: relative;
  height: 36rpx;
  background: #F0E6D6;
  border-radius: 18rpx;
  overflow: hidden;
}
.exp-progress {
  height: 100%;
  background: linear-gradient(90deg, #C41E3A, #8B0000);
  border-radius: 18rpx;
  transition: width 0.3s ease;
}
.exp-text {
  position: absolute;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  font-size: 20rpx;
  color: #FFFFFF;
  font-weight: bold;
}

/* ===== 3. 宫格功能区 ===== */
.grid-section { margin-bottom: 32rpx; }

.grid-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20rpx;
  margin-bottom: 20rpx;
}
.grid-row:last-child { margin-bottom: 0; }

.grid-item {
  border-radius: 24rpx;
  padding: 32rpx 16rpx;
  text-align: center;
  min-height: 220rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.15);
  position: relative;
  overflow: hidden;
  transition: transform 0.2s ease;
}

/* 锁定状态 */
.grid-item.locked {
  filter: blur(2px) brightness(0.6) saturate(0.3);
  pointer-events: auto;
}

.grid-item-adventure { background: linear-gradient(135deg, #667EEA, #764BA2); }
.grid-item-recommend { background: linear-gradient(135deg, #4FACFE, #00F2FE); }
.grid-item-knowledge { background: linear-gradient(135deg, #FA709A, #FEE140); }
.grid-item-timeline { background: linear-gradient(135deg, #1A2980, #26D0CE); }
.grid-item-geo { background: linear-gradient(135deg, #27AE60, #2ECC71); }

.grid-icon { font-size: 56rpx; display: block; margin-bottom: 12rpx; }
.grid-title { font-size: 26rpx; font-weight: bold; color: #FFFFFF; display: block; margin-bottom: 4rpx; }
.grid-desc { font-size: 22rpx; color: rgba(255, 255, 255, 0.85); display: block; }

/* 毛玻璃锁定遮罩 */
.lock-overlay {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  border-radius: 24rpx;
  z-index: 2;
}

.lock-icon {
  font-size: 48rpx;
  filter: drop-shadow(0 2rpx 4rpx rgba(0,0,0,0.3));
}

.lock-hint {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.95);
  font-weight: 500;
  text-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.5);
  padding: 0 16rpx;
  text-align: center;
  line-height: 1.4;
}

/* ===== 每日一题 ===== */
.daily-card {
  margin-bottom: 32rpx;
  background: #FFFFFF;
  border-radius: 24rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.08);
  border-left: 8rpx solid #F59E0B;
}
.daily-card.done { border-left-color: #10B981; }
.sprint-card { border-left-color: #EA580C; }
.sprint-card .daily-action { background: #EA580C; }
.daily-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.daily-icon { font-size: 48rpx; }
.daily-body { flex: 1; display: flex; flex-direction: column; }
.daily-title { font-size: 28rpx; font-weight: bold; color: #1F2937; }
.daily-desc { font-size: 22rpx; color: #6B7280; margin-top: 4rpx; }
.daily-right { display: flex; flex-direction: column; align-items: flex-end; }
.daily-progress { font-size: 26rpx; font-weight: bold; color: #F59E0B; }
.daily-action {
  margin-top: 6rpx;
  font-size: 22rpx;
  color: #FFFFFF;
  background: #F59E0B;
  border-radius: 20rpx;
  padding: 4rpx 20rpx;
}
.daily-card.done .daily-progress { color: #10B981; }
.daily-card.done .daily-action { background: #10B981; }
.daily-footer {
  display: flex;
  justify-content: space-between;
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1rpx dashed #E5E7EB;
  font-size: 22rpx;
  color: #6B7280;
}

/* ===== 4. 底部统计 ===== */
.stats-row {
  margin-top: 32rpx;
  text-align: center;
  background: #FFFFFF;
  border-radius: 24rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.06);
}
.stats-text { font-size: 24rpx; color: #6B7280; letter-spacing: 2rpx; }

/* 调试按钮 */
.debug-fab {
  position: fixed;
  right: 24rpx;
  bottom: 120rpx;
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: rgba(102, 126, 234, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.debug-fab-text { font-size: 36rpx; }

/* 调试面板 */
.debug-panel {
  position: fixed;
  right: 24rpx;
  bottom: 200rpx;
  width: 480rpx;
  background: #FFFFFF;
  border-radius: 16rpx;
  box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.15);
  z-index: 101;
  overflow: hidden;
}
.debug-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 24rpx;
  background: #667eea;
}
.debug-panel-title { color: #FFFFFF; font-size: 28rpx; font-weight: bold; }
.debug-close { color: #FFFFFF; font-size: 32rpx; }
.debug-panel-body { padding: 24rpx; }
.debug-status { margin-bottom: 20rpx; font-size: 26rpx; color: #333; }
.debug-actions { display: flex; flex-direction: column; gap: 16rpx; }
.debug-btn {
  padding: 16rpx 24rpx;
  background: #F3F4F6;
  border-radius: 12rpx;
  text-align: center;
}
.debug-btn-text { font-size: 26rpx; color: #374151; }
.debug-btn-primary {
  background: linear-gradient(135deg, #667eea, #764ba2);
}
.debug-btn-text-primary { font-size: 26rpx; color: #FFFFFF; font-weight: bold; }
.debug-btn-danger { background: #FEE2E2; }
.debug-section-title { font-size: 26rpx; color: #374151; font-weight: bold; margin: 20rpx 0 12rpx; }
.error-report-list { max-height: 600rpx; }
.error-report-item {
  padding: 16rpx;
  background: #F9FAFB;
  border-radius: 8rpx;
  margin-bottom: 12rpx;
  border: 1rpx solid #E5E7EB;
}
.er-source { font-size: 22rpx; color: #DC2626; display: block; margin-bottom: 4rpx; }
.er-term { font-size: 24rpx; color: #1F2937; font-weight: bold; display: block; margin-bottom: 4rpx; }
.er-question { font-size: 22rpx; color: #4B5563; display: block; margin-bottom: 4rpx; }
.er-options { font-size: 20rpx; color: #6B7280; display: block; }
.er-correct { font-size: 22rpx; color: #059669; display: block; margin-top: 4rpx; }
.er-empty { font-size: 24rpx; color: #9CA3AF; text-align: center; padding: 20rpx; }
</style>
