<template>
  <view class="book-home-page">
    <!-- 顶部导航区（蓝色渐变背景） -->
    <view class="top-nav-area" :style="{ paddingTop: statusBarHeight + 'px' }">
      <view class="nav-bar">
        <view class="nav-left" @tap="goBack">
          <text class="nav-back-icon">&#9664;</text>
        </view>
        <view class="nav-center">
          <text class="nav-title">{{ bookInfo ? bookInfo.name + ' · 印记' : '印记计划' }}</text>
        </view>
        <view class="nav-right">
          <!-- 右侧留白给微信小程序胶囊按钮 -->
        </view>
      </view>
    </view>

    <!-- 内容区 -->
    <view class="content-area">
      <!-- 当前词书卡片 -->
      <view class="card book-card" v-if="bookInfo">
        <view class="book-card-top">
          <view class="book-icon-box" :style="{ background: bookInfo.color }">
            <text class="book-icon-emoji">{{ bookInfo.icon }}</text>
          </view>
          <view class="book-card-info">
            <view class="book-card-name-row">
              <text class="book-card-name">{{ bookInfo.name }}</text>
            </view>
            <text class="book-card-desc">共 {{ totalWords }} 个知识点</text>
          </view>
        </view>
        <view class="progress-bar-wrapper">
          <view class="progress-bar-bg">
            <view class="progress-bar-fill" :style="{ width: progressPercentage + '%' }"></view>
          </view>
          <view class="progress-info-row">
            <text class="progress-text">已印记 {{ learnedWords }} / 总共 {{ totalWords }}</text>
            <text class="remaining-text">剩余 {{ remainingDays }} 天</text>
          </view>
        </view>
        <view class="book-card-actions">
          <view class="btn-change-book" @tap="switchBook">
            <text class="btn-change-book-text">更换书库</text>
          </view>
        </view>
      </view>

      <!-- 今日计划区域 -->
      <view class="card today-card">
        <view class="today-card-header">
          <text class="card-title">今日印记</text>
          <view class="btn-edit-plan" @tap="showEditPlan">
            <text class="btn-edit-plan-text">修改计划</text>
          </view>
        </view>
        <!-- 未完成状态 -->
        <view v-if="!isTodayCompleted" class="today-pending">
          <view class="today-numbers-row">
            <view class="today-num-item">
              <text class="today-num-label">待印记</text>
              <text class="today-num-value">{{ newLearnCount }}</text>
              <text class="today-num-unit">词</text>
            </view>
            <view class="today-num-divider"></view>
            <view class="today-num-item">
              <text class="today-num-label">待温习</text>
              <text class="today-num-value">{{ reviewCount }}</text>
              <text class="today-num-unit">词</text>
            </view>
          </view>
          <text class="today-time-estimate" v-if="newLearnCount > 0 || reviewCount > 0">预计用时 {{ estimatedMinutes }} 分钟</text>
          <text class="today-time-estimate" v-else>今日暂无印记任务</text>
          <view class="btn-primary" @tap="startLearning" :class="{ 'btn-disabled': newLearnCount === 0 && reviewCount === 0 }">
            <text class="btn-primary-text">{{ newLearnCount === 0 && reviewCount === 0 ? '今日已完成' : '开始印记！' }}</text>
          </view>
        </view>
        <!-- 已完成状态 -->
        <view v-else class="today-done">
          <text class="today-done-title">恭喜你！今日印记已完成</text>
          <view class="today-done-stats">
            <text class="today-done-label">今日过招</text>
            <text class="today-done-value">{{ planData.todayCompleted }}</text>
            <text class="today-done-unit">词</text>
          </view>
          <view class="btn-checkin" @tap="doCheckIn">
            <text class="btn-checkin-text">打卡</text>
          </view>
          <view class="btn-learn-more" @tap="learnMore">
            <text class="btn-learn-more-text">多印记5个</text>
          </view>
        </view>
      </view>

      <!-- 修改计划弹窗 -->
      <view v-if="showPlanPicker" class="plan-picker-overlay" @tap="hideEditPlan">
        <view class="plan-picker-dialog" @tap.stop>
          <text class="plan-picker-title">修改每日印记计划</text>
          <text class="plan-picker-subtitle">当前计划：每日 {{ planData.dailyCount }} 个</text>
          <view class="plan-picker-options">
            <view v-for="num in [5, 10, 15, 30, 50]" :key="num" class="plan-picker-item"
              :class="{ active: tempDailyCount === num }"
              @tap="selectDailyCount(num)">
              <text class="plan-picker-item-text">{{ num }} 个/天</text>
              <text class="plan-picker-item-desc">{{ {5: '轻松学习', 10: '默认推荐', 15: '进阶学习', 30: '强化训练', 50: '冲刺模式'}[num] }}</text>
            </view>
          </view>
          <view class="plan-picker-btns">
            <view class="plan-picker-btn cancel" @tap="hideEditPlan">
              <text class="plan-picker-btn-text">取消</text>
            </view>
            <view class="plan-picker-btn confirm" @tap="confirmEditPlan">
              <text class="plan-picker-btn-text">确认</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 快捷功能2宫格 -->
      <view class="card grid-card">
        <view class="grid-row">
          <view class="grid-item" @tap="goToMistakeBook">
            <view class="grid-icon-box" style="background: #FFF0F0;">
              <text class="grid-icon" style="color: #C41E3A;">&#x2B50;</text>
            </view>
            <text class="grid-label">错题本</text>
          </view>
          <view class="grid-item" @tap="goToRank">
            <view class="grid-icon-box" style="background: #FFFBF0;">
              <text class="grid-icon" style="color: #FFA500;">&#x1F3C6;</text>
            </view>
            <text class="grid-label">排行榜</text>
          </view>
        </view>
      </view>

    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { knowledgeBooks, getBookActualWordCount, getBookKnowledgePoints, getBookProgress as getBookProgressUtil, MISTAKE_BOOK_ID } from '../../utils/knowledgeBook'
import { isBookVisible, SUBJECT_UNAVAILABLE_TIP } from '../../utils/subjectVisibility'
import { getNewPoints, getTodayReviewPoints } from '../../utils/spacedRepetition'
import { useNavBar } from '../../composables/useNavBar'

var store = useGameStore()
var navBarInfo = useNavBar()
var statusBarHeight = navBarInfo.statusBarHeight

// 页面参数
var bookId = ref('')

// 修改计划弹窗状态
var showPlanPicker = ref(false)
var tempDailyCount = ref(5)

// 获取今天的日期字符串（从 store 获取，支持调试模式）
function getTodayStr() {
  return store.getTodayStr()
}

var todayStr = ref(getTodayStr())

// 词书信息
var bookInfo = computed(function() {
  if (!bookId.value) return null
  var found = knowledgeBooks.find(function(b) { return b.id === bookId.value })
  return found || null
})

// 计划数据（带今日重置逻辑）
var planData = computed(function() {
  var plans = store.bookPlans || {}
  if (!bookId.value) {
    return {
      dailyCount: 10,
      totalWords: 0,
      learnedWords: 0,
      startDate: todayStr.value,
      extraToday: 0,
      todayCompleted: 0,
      todayDate: todayStr.value,
      difficultPoints: []
    }
  }
  var plan = plans[bookId.value]

  if (!plan) {
    return {
      dailyCount: 10,
      totalWords: 0,
      learnedWords: 0,
      startDate: todayStr.value,
      extraToday: 0,
      todayCompleted: 0,
      todayDate: todayStr.value,
      difficultPoints: []
    }
  }

  // 如果 todayDate 不是今天，需要重置
  var todayDate = plan.todayDate || ''
  var todayCompleted = plan.todayCompleted || 0
  var todayNewCompleted = plan.todayNewCompleted || 0
  var todayReviewCompleted = plan.todayReviewCompleted || 0
  var extraToday = plan.extraToday || 0

  if (todayDate !== todayStr.value) {
    todayCompleted = 0
    todayNewCompleted = 0
    todayReviewCompleted = 0
    extraToday = 0
    // 不再在这里保存，由 onLoad 处理
  }

  return {
    dailyCount: plan.dailyCount || 10,
    totalWords: plan.totalWords || 0,
    learnedWords: plan.learnedWords || 0,
    startDate: plan.startDate || todayStr.value,
    extraToday: extraToday,
    todayCompleted: todayCompleted,
    todayNewCompleted: todayNewCompleted,
    todayReviewCompleted: todayReviewCompleted,
    todayDate: todayDate !== todayStr.value ? todayStr.value : todayDate,
    difficultPoints: plan.difficultPoints || []
  }
})

// 保存计划数据到 store
function savePlanData(todayCompleted, extraToday, todayDate) {
  var plans = store.bookPlans || {}
  var plan = plans[bookId.value] || {}
  plan.todayCompleted = todayCompleted
  plan.extraToday = extraToday
  plan.todayDate = todayDate
  // 保留 difficultPoints 字段
  if (!plan.difficultPoints) {
    plan.difficultPoints = []
  }
  plans[bookId.value] = plan
  store.bookPlans = plans
  store.saveToStorage()
}

// 总词数（从词书数据获取）
var totalWords = computed(function() {
  if (!bookId.value) return 0
  return getBookActualWordCount(bookId.value)
})

// 已学词数
var learnedWords = computed(function() {
  return planData.value.learnedWords
})

// 进度百分比
var progressPercentage = computed(function() {
  var total = totalWords.value
  if (total <= 0) return 0
  var learned = learnedWords.value
  return Math.round((learned / total) * 100)
})

// 剩余天数
var remainingDays = computed(function() {
  var total = totalWords.value
  var learned = learnedWords.value
  var daily = planData.value.dailyCount
  if (daily <= 0) return 0
  var remaining = total - learned
  if (remaining <= 0) return 0
  return Math.ceil(remaining / daily)
})

// 需新学数量
var newLearnCount = computed(function() {
  if (!bookId.value) return 0
  var allPoints = getBookKnowledgePoints(bookId.value)
  var records = store.bookStudyRecords || []
  var learnedIds = new Set()
  for (var i = 0; i < records.length; i++) {
    if (records[i].bookId === bookId.value) {
      learnedIds.add(records[i].pointId)
    }
  }
  var unlearned = allPoints.filter(function(p) { return !learnedIds.has(p.id) })
  var target = planData.value.dailyCount + planData.value.extraToday - (planData.value.todayNewCompleted || 0)
  if (target < 0) target = 0
  return Math.min(target, unlearned.length)
})

// 需复习数量（温习前一天所学 + 间隔重复到期）
var reviewCount = computed(function() {
  if (!bookId.value) return 0
  var records = store.bookStudyRecords || []
  var bookRecords = records.filter(function(r) { return r.bookId === bookId.value })
  var plan = store.bookPlans && store.bookPlans[bookId.value] ? store.bookPlans[bookId.value] : null

  // 1. 温习前一天新学的知识点
  var yesterdayNewIds = []
  if (plan && plan.yesterdayNewPoints) {
    yesterdayNewIds = plan.yesterdayNewPoints.slice()
  }

  // 2. 间隔重复到期的知识点（作为补充）
  var customToday = plan ? plan.todayDate : null
  var srsReviewIds = getTodayReviewPoints(bookRecords, [], customToday)

  // 合并去重（前一天新学优先）
  var reviewIds = yesterdayNewIds.slice()
  for (var i = 0; i < srsReviewIds.length; i++) {
    if (reviewIds.indexOf(srsReviewIds[i]) === -1) {
      reviewIds.push(srsReviewIds[i])
    }
  }
  return reviewIds.length
})

// 预计用时（分钟）
var estimatedMinutes = computed(function() {
  var totalSeconds = newLearnCount.value * 30 + reviewCount.value * 15
  if (totalSeconds <= 0) return 0
  var mins = Math.ceil(totalSeconds / 60)
  if (mins < 1) return 1
  return mins
})

// 今日是否已完成
var isTodayCompleted = computed(function() {
  var total = planData.value.dailyCount + planData.value.extraToday
  if (total <= 0) return true
  return (planData.value.todayNewCompleted || 0) >= total
})

// 开始学习
function startLearning() {
  uni.navigateTo({
    url: '/pages/book-study/book-study?bookId=' + bookId.value
  })
}

// 开始复习
function startReview() {
  uni.navigateTo({
    url: '/pages/book-study/book-study?bookId=' + bookId.value + '&mode=review'
  })
}

// 多学一点：直接进入学习，只学5个额外的
function learnMore() {
  uni.navigateTo({
    url: '/pages/book-study/book-study?bookId=' + bookId.value + '&mode=extra'
  })
}

// 更换词书
function switchBook() {
  uni.navigateTo({
    url: '/pages/book-select/book-select'
  })
}

// 错题本
function goToMistakeBook() {
  uni.navigateTo({
    url: '/pages/book-study/book-study?bookId=' + MISTAKE_BOOK_ID + '&mode=mistake'
  })
}

// 排行榜
function goToRank() {
  uni.navigateTo({
    url: '/pages/book-rank/book-rank'
  })
}

// 打卡
function doCheckIn() {
  // 使用 store 的 getTodayStr 作为打卡日期（兼容调试模式）
  var today = getTodayStr()
  var checkInDates = store.bookCheckInDates || []
  if (checkInDates.indexOf(today) === -1) {
    checkInDates.push(today)
    store.bookCheckInDates = checkInDates
  }

  // 更新连续打卡天数
  var streakDays = store.bookStreakDays || 0
  var lastDate = store.bookLastCheckInDate || ''
  if (lastDate === today) {
    // 今天已打过卡，不重复计算
  } else {
    // 判断是否连续
    var lastDateObj = new Date(lastDate)
    var todayObj = new Date(today)
    var diffMs = todayObj.getTime() - lastDateObj.getTime()
    var diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24))
    if (diffDays === 1) {
      streakDays = streakDays + 1
    } else {
      streakDays = 1
    }
    store.bookStreakDays = streakDays
    store.bookLastCheckInDate = today
  }

  store.saveToStorage()
  uni.showToast({
    title: '打卡成功！连续 ' + store.bookStreakDays + ' 天',
    icon: 'none'
  })
}

// 返回按钮
function goBack() {
  var pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack()
  } else {
    uni.switchTab({ url: '/pages/index/index' })
  }
}

// ===== 修改计划 =====
function showEditPlan() {
  tempDailyCount.value = planData.value.dailyCount || 5
  showPlanPicker.value = true
}

function hideEditPlan() {
  showPlanPicker.value = false
}

function selectDailyCount(num) {
  tempDailyCount.value = num
}

function confirmEditPlan() {
  var plans = store.bookPlans || {}
  var plan = plans[bookId.value]
  if (!plan) {
    plan = {
      dailyCount: tempDailyCount.value,
      totalWords: getBookActualWordCount(bookId.value),
      learnedWords: 0,
      startDate: getTodayStr(),
      extraToday: 0,
      todayCompleted: 0,
      todayDate: getTodayStr(),
      difficultPoints: [],
      todayNewPoints: [],
      yesterdayNewPoints: []
    }
  }
  plan.dailyCount = tempDailyCount.value
  plans[bookId.value] = plan
  store.bookPlans = plans
  store.saveToStorage()
  showPlanPicker.value = false
  uni.showToast({ title: '计划已更新为每日 ' + tempDailyCount.value + ' 个', icon: 'none' })
}

// 页面加载
onLoad(function(options) {
  bookId.value = options.bookId || ''

  // 生物、化学词书已关闭：明确提示并回退到词书选择页
  if (bookId.value && !isBookVisible(bookId.value)) {
    bookId.value = ''
    uni.showModal({
      title: '该学科暂未开放',
      content: SUBJECT_UNAVAILABLE_TIP,
      showCancel: false,
      success: function() { uni.redirectTo({ url: '/pages/book-select/book-select' }) },
      fail: function() { uni.redirectTo({ url: '/pages/book-select/book-select' }) }
    })
    return
  }

  // 检查是否需要重置今日数据
  if (bookId.value) {
    var plans = store.bookPlans || {}
    var plan = plans[bookId.value]
    if (plan) {
      var today = getTodayStr()
      if (plan.todayDate !== today) {
        // 日期变化：将 todayNewPoints 移到 yesterdayNewPoints
        if (plan.todayNewPoints && plan.todayNewPoints.length > 0) {
          plan.yesterdayNewPoints = plan.todayNewPoints.slice()
        } else {
          plan.yesterdayNewPoints = []
        }
        plan.todayNewPoints = []
        plan.todayCompleted = 0
        plan.extraToday = 0
        plan.todayDate = today
        plans[bookId.value] = plan
        store.bookPlans = plans
        store.saveToStorage()
      }
    }
  }
})
</script>

<style scoped>
.book-home-page {
  min-height: 100vh;
  background: #F5F2EE;
}

/* 顶部导航区 */
.top-nav-area {
  background: linear-gradient(135deg, #4A5FCF, #7B68EE);
  padding-bottom: 32rpx;
}

.nav-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 88rpx;
  padding: 0 24rpx;
}

.nav-left {
  width: 80rpx;
  display: flex;
  align-items: center;
}

.nav-back-icon {
  font-size: 36rpx;
  color: #FFFFFF;
  font-family: inherit;
}

.nav-center {
  flex: 1;
  display: flex;
  justify-content: center;
}

.nav-title {
  font-size: 34rpx;
  font-weight: bold;
  color: #FFFFFF;
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.nav-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4rpx 12rpx;
}

.nav-btn-icon {
  font-size: 32rpx;
}

.nav-btn-text {
  font-size: 20rpx;
  color: #FFFFFF;
  margin-top: -4rpx;
}

/* 内容区 */
.content-area {
  padding: 24rpx;
  padding-bottom: 60rpx;
}

/* 通用卡片 */
.card {
  background: #FFFFFF;
  border-radius: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.06);
  padding: 32rpx;
  margin-bottom: 24rpx;
}

/* 词书卡片 */
.book-card {
  border-left: 6rpx solid #C41E3A;
}

.book-card-top {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 24rpx;
}

.book-icon-box {
  width: 88rpx;
  height: 88rpx;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.book-icon-emoji {
  font-size: 48rpx;
}

.book-card-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.book-card-name-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 6rpx;
}

.book-card-name {
  font-size: 32rpx;
  font-weight: bold;
  color: #1F2937;
}

.book-card-change {
  font-size: 24rpx;
  color: #9CA3AF;
}

.book-card-desc {
  font-size: 24rpx;
  color: #9CA3AF;
}

/* 词书卡片操作区 */
.book-card-actions {
  margin-top: 24rpx;
  padding-top: 24rpx;
  border-top: 2rpx solid #F3F4F6;
}

.btn-change-book {
  width: 100%;
  height: 72rpx;
  background: #F5F2EE;
  border-radius: 36rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2rpx solid #E5E7EB;
}

.btn-change-book-text {
  font-size: 28rpx;
  color: #6B7280;
}

/* 进度条 */
.progress-bar-wrapper {
  display: flex;
  flex-direction: column;
}

.progress-bar-bg {
  width: 100%;
  height: 16rpx;
  background: #E5E7EB;
  border-radius: 8rpx;
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #FFD700, #FFA500);
  border-radius: 8rpx;
  transition: width 0.3s ease;
}

.progress-info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12rpx;
}

.progress-text {
  font-size: 24rpx;
  color: #6B7280;
}

.remaining-text {
  font-size: 24rpx;
  color: #9CA3AF;
}

/* 今日计划卡片 */
.card-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #1F2937;
  margin-bottom: 28rpx;
  display: block;
}

/* 未完成状态 */
.today-numbers-row {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 20rpx;
}

.today-num-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.today-num-label {
  font-size: 26rpx;
  color: #6B7280;
  margin-bottom: 8rpx;
}

.today-num-value {
  font-size: 96rpx;
  font-weight: bold;
  color: #C41E3A;
  line-height: 1.1;
}

.today-num-unit {
  font-size: 26rpx;
  color: #9CA3AF;
  margin-top: 4rpx;
}

.today-num-divider {
  width: 2rpx;
  height: 120rpx;
  background: #E5E7EB;
}

.today-time-estimate {
  font-size: 24rpx;
  color: #9CA3AF;
  text-align: center;
  display: block;
  margin-bottom: 28rpx;
}

/* 主按钮 */
.btn-primary {
  width: 100%;
  height: 96rpx;
  background: linear-gradient(135deg, #C41E3A, #8B0000);
  border-radius: 48rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-primary-text {
  font-size: 32rpx;
  font-weight: bold;
  color: #FFFFFF;
}

/* 已完成状态 */
.today-done {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.today-done-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #1F2937;
  margin-bottom: 20rpx;
}

.today-done-stats {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
  margin-bottom: 28rpx;
}

.today-done-label {
  font-size: 28rpx;
  color: #6B7280;
}

.today-done-value {
  font-size: 96rpx;
  font-weight: bold;
  color: #C41E3A;
  line-height: 1.1;
}

.today-done-unit {
  font-size: 26rpx;
  color: #9CA3AF;
}

/* 打卡按钮 */
.btn-checkin {
  width: 100%;
  height: 96rpx;
  background: #FFF0F0;
  border-radius: 48rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-checkin-text {
  font-size: 32rpx;
  font-weight: bold;
  color: #C41E3A;
}

/* 多学一点按钮 */
.btn-learn-more {
  width: 100%;
  height: 88rpx;
  background: #FFFFFF;
  border: 2rpx solid #E5E7EB;
  border-radius: 44rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.06);
}

.btn-learn-more-text {
  font-size: 30rpx;
  color: #6B7280;
}

/* 快捷功能4宫格 */
.grid-card {
  padding: 32rpx 24rpx;
}

.grid-row {
  display: flex;
  margin-bottom: 24rpx;
}

.grid-row:last-child {
  margin-bottom: 0;
}

.grid-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 16rpx 0;
}

.grid-icon-box {
  width: 96rpx;
  height: 96rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.grid-icon {
  font-size: 44rpx;
}

.grid-label {
  font-size: 26rpx;
  color: #4B5563;
}

/* 今日印记卡片头部 */
.today-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24rpx;
}

.btn-edit-plan {
  padding: 8rpx 20rpx;
  background: #F3F4F6;
  border-radius: 12rpx;
}

.btn-edit-plan-text {
  font-size: 24rpx;
  color: #6B7280;
}

/* 修改计划弹窗 */
.plan-picker-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.plan-picker-dialog {
  width: 600rpx;
  background: #FFFFFF;
  border-radius: 24rpx;
  padding: 40rpx;
}

.plan-picker-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #1F2937;
  text-align: center;
  margin-bottom: 12rpx;
  display: block;
}

.plan-picker-subtitle {
  font-size: 26rpx;
  color: #6B7280;
  text-align: center;
  margin-bottom: 32rpx;
  display: block;
}

.plan-picker-options {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-bottom: 32rpx;
}

.plan-picker-item {
  padding: 24rpx;
  background: #F9FAFB;
  border: 2rpx solid #E5E7EB;
  border-radius: 16rpx;
  text-align: center;
}

.plan-picker-item.active {
  border-color: #C41E3A;
  background: #FFF0F0;
}

.plan-picker-item-text {
  font-size: 28rpx;
  color: #374151;
  display: block;
}

.plan-picker-item-desc {
  font-size: 22rpx;
  color: #9CA3AF;
  margin-top: 6rpx;
  display: block;
}

.plan-picker-item.active .plan-picker-item-text {
  color: #C41E3A;
  font-weight: bold;
}

.plan-picker-btns {
  display: flex;
  gap: 24rpx;
}

.plan-picker-btn {
  flex: 1;
  padding: 20rpx 0;
  border-radius: 12rpx;
  text-align: center;
}

.plan-picker-btn.cancel {
  background: #F3F4F6;
}

.plan-picker-btn.confirm {
  background: linear-gradient(135deg, #C41E3A, #8B0000);
}

.plan-picker-btn-text {
  font-size: 28rpx;
  color: #374151;
}

.plan-picker-btn.confirm .plan-picker-btn-text {
  color: #FFFFFF;
}
</style>
