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

      <!-- 2. 知识印记主模块（始终解锁） -->
      <view class="yinji-card" @tap="handleYinjiClick">
        <view class="yinji-content">
          <view class="yinji-left">
            <text class="yinji-icon">📍</text>
          </view>
          <view class="yinji-right">
            <view class="yj-today-label">{{ hasPlan ? '今日印记' : '知识印记' }}</view>
            <view class="yj-count" v-if="hasPlan">
              <text class="yj-learned">{{ todayLearnedCount }}</text>
              <text class="yj-sep">/</text>
              <text class="yj-total">{{ todayPlanCount }}</text>
            </view>
            <view class="yj-count" v-else>
              <text class="yj-total">点击设置计划</text>
            </view>
            <view class="yj-unit" v-if="hasPlan">个知识点</view>
          </view>
        </view>
        <view class="yj-bottom-bar" v-if="hasPlan">
          <view class="yj-progress-track">
            <view class="yj-progress-fill" :style="{ width: todayProgressPercent + '%' }"></view>
          </view>
          <text class="yj-streak-text" v-if="store.bookStreakDays > 0">连续 {{ store.bookStreakDays }} 天</text>
        </view>
      </view>

      <!-- 3. 宫格功能区 -->
      <view class="grid-section">
        <!-- 第一行：探险模式 + 智能推荐 -->
        <view class="grid-row">
          <view class="grid-item grid-item-adventure" :class="{ locked: !isAdventureUnlocked }" @tap="handleModuleClick('adventure')">
            <text class="grid-icon">🗺️</text>
            <text class="grid-title">探险模式</text>
            <!-- 锁定遮罩 -->
            <view v-if="!isAdventureUnlocked" class="lock-overlay">
              <text class="lock-icon">🔒</text>
              <text class="lock-hint">{{ adventureUnlockHint }}</text>
            </view>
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
        <!-- 第二行：知识图鉴 + 历史时间轴 -->
        <view class="grid-row">
          <view class="grid-item grid-item-knowledge" :class="{ locked: !isKnowledgeUnlocked }" @tap="handleModuleClick('knowledge')">
            <text class="grid-icon">📜</text>
            <text class="grid-title">知识图鉴</text>
            <!-- 锁定遮罩 -->
            <view v-if="!isKnowledgeUnlocked" class="lock-overlay">
              <text class="lock-icon">🔒</text>
              <text class="lock-hint">{{ knowledgeUnlockHint }}</text>
            </view>
          </view>
          <view class="grid-item grid-item-timeline" :class="{ locked: !isTimelineUnlocked }" @tap="handleModuleClick('timeline')">
            <text class="grid-icon">📅</text>
            <text class="grid-title">历史时间轴</text>
            <!-- 锁定遮罩 -->
            <view v-if="!isTimelineUnlocked" class="lock-overlay">
              <text class="lock-icon">🔒</text>
              <text class="lock-hint">{{ timelineUnlockHint }}</text>
            </view>
          </view>
        </view>
        <!-- 第三行：地理探索图谱 -->
        <view class="grid-row">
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

      <!-- 4. 底部统计 -->
      <view class="stats-row">
        <text class="stats-text">已答题 {{ totalQuestions }} | 正确率 {{ correctRate }}% | 错题本 {{ store.wrongQuestions.length }}</text>
      </view>
    </template>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useGameStore } from '../../stores'
import { knowledgeCards } from '../../utils/knowledgeCards'
import { getUnlockProgress } from '../../utils/timelineData'
import { getUnlockProgress as getGeoUnlockProgress } from '../../utils/geoExploreData'
import { generateRecommendations } from '../../utils/smartAnalysis'
import { useNavBar } from '../../composables/useNavBar'
import { getStudyStats } from '../../utils/spacedRepetition'

const store = useGameStore()
const { statusBarHeight } = useNavBar()

const isReady = ref(false)
const loadError = ref(false)

// ===== 经验条 =====
const expPercent = computed(() => {
  const needed = store.expNeededForNextLevel(store.user.level)
  const base = store.expAtCurrentLevel(store.user.level)
  const current = store.user.exp - base
  return Math.min(Math.round((current / needed) * 100), 100)
})

// ===== 知识印记相关 =====
const hasPlan = computed(() => {
  var plans = store.bookPlans || {}
  return Object.keys(plans).length > 0
})

const firstPlan = computed(() => {
  if (!hasPlan.value) return null
  var plans = store.bookPlans || {}
  var planKeys = Object.keys(plans)
  return plans[planKeys[0]] || null
})

const todayPlanCount = computed(() => {
  if (!firstPlan.value) return 0
  return firstPlan.value.dailyCount || 0
})

const todayLearnedCount = computed(() => {
  if (!firstPlan.value) return 0
  return firstPlan.value.todayCompleted || 0
})

const todayProgressPercent = computed(() => {
  if (todayPlanCount.value === 0) return 0
  return Math.min(Math.round((todayLearnedCount.value / todayPlanCount.value) * 100), 100)
})

const handleYinjiClick = () => {
  if (hasPlan.value) {
    var plans = store.bookPlans || {}
    var planKeys = Object.keys(plans)
    uni.navigateTo({ url: '/pages/book-home/book-home?bookId=' + planKeys[0] })
  } else {
    uni.navigateTo({ url: '/pages/book-select/book-select' })
  }
}

// ===== 统计 =====
const totalQuestions = computed(() => store.answers.length)

const correctRate = computed(() => {
  if (store.answers.length === 0) return 0
  var correct = store.answers.filter(function(a) { return a.isCorrect }).length
  return Math.round((correct / store.answers.length) * 100)
})

// ===== 模块解锁体系 =====

// 已完成的关卡数
const completedLevelCount = computed(() => {
  var progress = store.levelProgress || {}
  return Object.keys(progress).filter(function(k) { return progress[k].completed }).length
})

// 已完成印记的词书数量（所有知识点都学完）
const completedBookCount = computed(() => {
  var records = store.bookStudyRecords || []
  var plans = store.bookPlans || {}
  var planKeys = Object.keys(plans)
  var completed = 0

  for (var i = 0; i < planKeys.length; i++) {
    var bookId = planKeys[i]
    var plan = plans[bookId]
    if (!plan || !plan.totalPoints) continue
    var learned = records.filter(function(r) { return r.bookId === bookId && r.status === 'mastered' }).length
    if (learned >= plan.totalPoints) {
      completed++
    }
  }
  return completed
})

// 是否处于调试模式
const isDebugMode = computed(() => store.isDebugMode)

// 探险模式：完成任意一本词书印记
const isAdventureUnlocked = computed(() => {
  if (isDebugMode.value) return true
  return completedBookCount.value >= 1
})

const adventureUnlockHint = computed(() => {
  if (completedBookCount.value === 0) {
    return '完成一本词书印记解锁'
  }
  return '即将解锁...'
})

// 智能推荐：探险模式中通过3个关卡
const isRecommendUnlocked = computed(() => {
  if (isDebugMode.value) return true
  return completedLevelCount.value >= 3
})

const recommendUnlockHint = computed(() => {
  var remaining = 3 - completedLevelCount.value
  if (remaining <= 0) return '即将解锁...'
  return '通关' + remaining + '个关卡解锁'
})

// 知识图鉴：通过5个关卡
const isKnowledgeUnlocked = computed(() => {
  if (isDebugMode.value) return true
  return completedLevelCount.value >= 5
})

const knowledgeUnlockHint = computed(() => {
  var remaining = 5 - completedLevelCount.value
  if (remaining <= 0) return '即将解锁...'
  return '通关' + remaining + '个关卡解锁'
})

// 历史时间轴：通过8个关卡
const isTimelineUnlocked = computed(() => {
  if (isDebugMode.value) return true
  return completedLevelCount.value >= 8
})

const timelineUnlockHint = computed(() => {
  var remaining = 8 - completedLevelCount.value
  if (remaining <= 0) return '即将解锁...'
  return '通关' + remaining + '个关卡解锁'
})

// 地理探索图谱：通过8个关卡
const isGeoUnlocked = computed(() => {
  if (isDebugMode.value) return true
  return completedLevelCount.value >= 8
})

const geoUnlockHint = computed(() => {
  var remaining = 8 - completedLevelCount.value
  if (remaining <= 0) return '即将解锁...'
  return '通关' + remaining + '个关卡解锁'
})

// ===== 智能推荐 =====
const recommendations = computed(() => generateRecommendations(store))

const recommendDescText = computed(() => {
  if (recommendations.value && recommendations.value.weakChapters && recommendations.value.weakChapters.length > 0) {
    return recommendations.value.weakChapters.length + '个薄弱点'
  }
  return '暂无薄弱点'
})

// ===== 模块点击处理 =====
function handleModuleClick(module) {
  switch (module) {
    case 'adventure':
      if (!isAdventureUnlocked.value) {
        showLockTip(adventureUnlockHint.value)
        return
      }
      uni.navigateTo({ url: '/pages/volume-select/volume-select' })
      break
    case 'recommend':
      if (!isRecommendUnlocked.value) {
        showLockTip(recommendUnlockHint.value)
        return
      }
      var targetBookId = firstPlan.value ? firstPlan.value.bookId : 'history-7a'
      uni.navigateTo({ url: '/pages/book-study/book-study?bookId=' + targetBookId + '&mode=smart' })
      break
    case 'knowledge':
      if (!isKnowledgeUnlocked.value) {
        showLockTip(knowledgeUnlockHint.value)
        return
      }
      uni.navigateTo({ url: '/pages/cards/cards' })
      break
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

/* ===== 2. 知识印记主模块 ===== */
.yinji-card {
  background: linear-gradient(135deg, #C41E3A, #8B0000);
  border-radius: 32rpx;
  padding: 40rpx 48rpx;
  margin-bottom: 32rpx;
  box-shadow: 0 8rpx 32rpx rgba(196, 30, 58, 0.35);
  position: relative;
  overflow: hidden;
}
.yinji-card::before {
  content: '';
  position: absolute;
  top: -50%; right: -20%;
  width: 300rpx; height: 300rpx;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.1) 0%, transparent 70%);
  border-radius: 50%;
}
.yinji-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  z-index: 1;
}
.yinji-left { flex: 1; }
.yinji-icon { font-size: 100rpx; line-height: 1; }
.yinji-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  min-width: 120rpx;
}
.yj-today-label {
  font-size: 32rpx;
  color: rgba(255, 255, 255, 0.9);
  font-weight: 500;
  margin-bottom: 8rpx;
  letter-spacing: 4rpx;
}
.yj-count { display: flex; align-items: baseline; line-height: 1; }
.yj-learned { font-size: 72rpx; font-weight: 900; color: #FFFFFF; }
.yj-sep { font-size: 40rpx; color: rgba(255, 255, 255, 0.6); margin: 0 8rpx; }
.yj-total { font-size: 40rpx; color: rgba(255, 255, 255, 0.7); font-weight: 500; }
.yj-unit { font-size: 28rpx; color: rgba(255, 255, 255, 0.8); margin-top: 4rpx; }

.yj-bottom-bar {
  margin-top: 24rpx;
  display: flex;
  align-items: center;
  gap: 16rpx;
  position: relative;
  z-index: 1;
}
.yj-progress-track {
  flex: 1;
  height: 8rpx;
  background: rgba(255, 255, 255, 0.25);
  border-radius: 4rpx;
  overflow: hidden;
}
.yj-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #FFD700, #FFA500);
  border-radius: 4rpx;
  transition: width 0.3s ease;
}
.yj-streak-text { font-size: 22rpx; color: rgba(255, 255, 255, 0.85); white-space: nowrap; }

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
</style>
