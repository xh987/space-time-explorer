<template>
  <view class="book-select-page">
    <!-- 顶部导航（深蓝紫渐变背景） -->
    <view class="nav-header">
      <view class="nav-bar">
        <view class="nav-back" @tap="goBack">
          <text class="nav-back-arrow">&#xe60a;</text>
        </view>
        <text class="nav-title">印记书库</text>
        <view class="nav-placeholder"></view>
      </view>
      <!-- 装饰弧度 -->
      <view class="nav-curve"></view>
    </view>

    <view class="book-content">
      <!-- 筛选标签 -->
      <view class="filter-section">
        <!-- 学科筛选 -->
        <view class="filter-row">
          <text class="filter-label">学科</text>
          <scroll-view scroll-x class="filter-scroll">
            <view class="filter-options">
              <view class="filter-chip" :class="{ active: filters.subject === '' }" @tap="setFilter('subject', '')">
                <text>全部</text>
              </view>
              <view v-for="sub in availableSubjects" :key="sub.id" class="filter-chip"
                :class="{ active: filters.subject === sub.id }" @tap="setFilter('subject', sub.id)">
                <text>{{ sub.icon }} {{ sub.name }}</text>
              </view>
            </view>
          </scroll-view>
        </view>

        <!-- 年级筛选 -->
        <view class="filter-row">
          <text class="filter-label">年级</text>
          <view class="filter-options">
            <view class="filter-chip" :class="{ active: filters.grade === '' }" @tap="setFilter('grade', '')">
              <text>全部</text>
            </view>
            <view v-for="grade in bookCategories.grade" :key="grade.id" class="filter-chip"
              :class="{ active: filters.grade === grade.id }" @tap="setFilter('grade', grade.id)">
              <text>{{ grade.icon }} {{ grade.name }}</text>
            </view>
          </view>
        </view>

        <!-- 册别筛选 -->
        <view class="filter-row">
          <text class="filter-label">册别</text>
          <view class="filter-options">
            <view class="filter-chip" :class="{ active: filters.volume === '' }" @tap="setFilter('volume', '')">
              <text>全部</text>
            </view>
            <view v-for="vol in bookCategories.volume" :key="vol.id" class="filter-chip"
              :class="{ active: filters.volume === vol.id }" @tap="setFilter('volume', vol.id)">
              <text>{{ vol.name }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 推荐印记 -->
      <view v-if="!hasFilter" class="recommend-section">
        <view class="section-header">
          <text class="section-title">推荐印记</text>
          <text class="section-subtitle">根据你的年级推荐</text>
        </view>
        <view class="book-grid">
          <view v-for="book in recommendedBooks" :key="book.id" class="book-card recommend"
            :style="{ borderLeftColor: book.color }" @tap="selectBook(book)">
            <view class="book-icon">{{ book.icon }}</view>
            <text class="book-name">{{ book.name }}</text>
            <text class="book-desc">{{ book.description }}</text>
            <view class="book-progress">
              <view class="progress-mini">
                <view class="progress-mini-fill" :style="{ width: getBookProgress(book.id).percentage + '%' }"></view>
              </view>
              <text class="progress-text">已印记 {{ getBookProgress(book.id).learned }}/{{ getActualCount(book.id) }} 个</text>
            </view>
            <view v-if="hasBookPlan(book.id)" class="plan-tag-card">
              <text class="plan-tag-card-text">已加入计划</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 全部印记列表 -->
      <view class="all-books-section">
        <view class="section-header">
          <text class="section-title">全部印记</text>
          <text class="book-count">共 {{ filteredBooks.length }} 本</text>
        </view>
        <view class="book-list">
          <view v-for="book in filteredBooks" :key="book.id" class="book-list-item"
            :style="{ borderLeftColor: book.color }" @tap="selectBook(book)">
            <view class="book-list-icon">{{ book.icon }}</view>
            <view class="book-list-info">
              <text class="book-list-name">{{ book.name }}</text>
              <text class="book-list-desc">{{ book.description }}</text>
              <view class="book-list-meta">
                <text class="meta-tag" :style="{ background: book.color + '20', color: book.color }">
                  {{ (bookCategories.subject[book.subject] || {}).name }}
                </text>
                <text class="meta-tag">{{ (bookCategories.grade[book.grade] || {}).name }}</text>
                <text class="meta-tag">{{ (bookCategories.volume[book.volume] || {}).name }}</text>
              </view>
            </view>
            <view class="book-list-progress">
              <text class="progress-num">{{ getBookProgress(book.id).percentage }}%</text>
              <text class="progress-detail">已印记 {{ getBookProgress(book.id).learned }}/{{ getActualCount(book.id) }} 个</text>
              <view v-if="hasBookPlan(book.id)" class="plan-tag">
                <text class="plan-tag-text">已加入计划</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- 错题本入口 -->
      <view class="mistake-section" @tap="goToMistakeBook">
        <view class="mistake-card">
          <view class="mistake-icon-wrap">
            <text class="mistake-icon">&#x1F4DD;</text>
          </view>
          <view class="mistake-info">
            <text class="mistake-title">错题本</text>
            <text class="mistake-desc">收录所有答错的知识点，针对性强化记忆</text>
          </view>
          <text class="mistake-arrow">></text>
        </view>
      </view>
    </view>

    <!-- 计划设置弹窗 -->
    <view v-if="showPlanPopup" class="plan-popup-mask" @tap="closePlanPopup">
      <view class="plan-popup" @tap.stop="stopPropagation">
        <!-- 弹窗头部 -->
        <view class="plan-popup-header">
          <text class="plan-popup-title">设置学习计划</text>
          <text class="plan-popup-close" @tap="closePlanPopup">X</text>
        </view>

        <!-- 印记信息 -->
        <view class="plan-book-info" v-if="selectedBook">
          <view class="plan-book-icon">{{ selectedBook.icon }}</view>
          <view class="plan-book-detail">
            <text class="plan-book-name">{{ selectedBook.name }}</text>
            <text class="plan-book-total">共 {{ selectedBookTotalWords }} 个知识点</text>
          </view>
        </view>

        <!-- 每日学习量选择 -->
        <view class="plan-daily-section">
          <text class="plan-section-label">每日学习量</text>
          <view class="plan-daily-chips">
            <view
              v-for="count in dailyOptions"
              :key="count"
              class="plan-daily-chip"
              :class="{ active: selectedDailyCount === count }"
              @tap="selectDailyCount(count)"
            >
              <text>{{ count }} 个</text>
            </view>
          </view>
        </view>

        <!-- 预计天数 -->
        <view class="plan-estimate" v-if="selectedDailyCount > 0">
          <text class="plan-estimate-text">预计 {{ estimatedDays }} 天完成</text>
        </view>

        <!-- 开始学习按钮 -->
        <view class="plan-start-btn" @tap="confirmPlan">
          <text class="plan-start-btn-text">开始印记</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useGameStore } from '../../stores'
import { knowledgeBooks, bookCategories, filterBooks, getRecommendedBooks, getBookProgress as getBookProgressUtil, getBookActualWordCount } from '../../utils/knowledgeBook'
import { isSubjectVisible } from '../../utils/subjectVisibility'
import { getLocalDateKey } from '../../utils/dailyQuiz'
import { useNavBar } from '../../composables/useNavBar'

const store = useGameStore()
const { navBarPlaceholderHeight } = useNavBar()

// 筛选条件
const filters = ref({
  subject: '',
  grade: '',
  volume: ''
})

// 是否有筛选条件
const hasFilter = computed(() => {
  return filters.value.subject || filters.value.grade || filters.value.volume
})

// 可见学科（生物、化学关闭时隐藏筛选项）
const availableSubjects = computed(() => bookCategories.subject.filter(sub => isSubjectVisible(sub.id)))

// 筛选后的词书
const filteredBooks = computed(() => {
  return filterBooks({
    subject: filters.value.subject || undefined,
    grade: filters.value.grade || undefined,
    volume: filters.value.volume || undefined
  }).filter(book => isSubjectVisible(book.subject))
})

// 推荐词书
const recommendedBooks = computed(() => {
  return getRecommendedBooks('grade7').filter(book => isSubjectVisible(book.subject))
})

// 设置筛选条件
const setFilter = (key, value) => {
  filters.value[key] = filters.value[key] === value ? '' : value
}

// 获取词书进度（使用本地存储的学习记录）
const getBookProgress = (bookId) => {
  const records = store.bookStudyRecords || []
  return getBookProgressUtil(bookId, records)
}

// 获取词书实际词数（细分后的词条数）
const getActualCount = (bookId) => {
  return getBookActualWordCount(bookId)
}

// 判断词书是否已有计划
const hasBookPlan = (bookId) => {
  return store.bookPlans && store.bookPlans[bookId]
}

// ==================== 计划设置弹窗相关 ====================

// 弹窗显示状态
const showPlanPopup = ref(false)

// 当前选中的词书
const selectedBook = ref(null)

// 当前选中的词书总词数
const selectedBookTotalWords = computed(() => {
  if (!selectedBook.value) return 0
  return getBookActualWordCount(selectedBook.value.id)
})

// 每日学习量选项
const dailyOptions = [5, 10, 15, 20, 30]

// 当前选中的每日学习量
const selectedDailyCount = ref(10)

// 预计完成天数
const estimatedDays = computed(() => {
  if (selectedDailyCount.value <= 0 || selectedBookTotalWords.value <= 0) return 0
  return Math.ceil(selectedBookTotalWords.value / selectedDailyCount.value)
})

// 选择词书（百词斩模式）
const selectBook = (book) => {
  if (hasBookPlan(book.id)) {
    // 已有计划，直接跳转到进度主页
    uni.navigateTo({
      url: '/pages/book-home/book-home?bookId=' + book.id
    })
  } else {
    // 没有计划，弹出设置弹窗
    selectedBook.value = book
    selectedDailyCount.value = 10
    showPlanPopup.value = true
  }
}

// 选择每日学习量
const selectDailyCount = (count) => {
  selectedDailyCount.value = count
}

// 阻止事件冒泡（防止点击弹窗内容关闭弹窗）
const stopPropagation = () => {}

// 关闭弹窗
const closePlanPopup = () => {
  showPlanPopup.value = false
  selectedBook.value = null
}

// 确认计划并开始学习
const confirmPlan = () => {
  if (!selectedBook.value) return

  var bookId = selectedBook.value.id
  var totalWords = selectedBookTotalWords.value
  // 本地时区日期键，避免 UTC 在 00:00–07:59 把今天算成昨天
  var today = getLocalDateKey()

  // 创建计划对象
  var plan = {
    bookId: bookId,
    dailyCount: selectedDailyCount.value,
    totalWords: totalWords,
    learnedWords: 0,
    startDate: today,
    extraToday: 0,
    todayCompleted: 0,
    todayDate: today,
    difficultPoints: []
  }

  // 保存计划到 store
  if (!store.bookPlans) {
    store.bookPlans = {}
  }
  store.bookPlans[bookId] = plan

  // 持久化
  store.saveToStorage()

  // 关闭弹窗
  showPlanPopup.value = false
  selectedBook.value = null

  // 跳转到 book-home 页面
  uni.navigateTo({
    url: '/pages/book-home/book-home?bookId=' + bookId
  })
}

// 进入错题本
const goToMistakeBook = () => {
  uni.navigateTo({
    url: '/pages/book-study/book-study?bookId=mistake-book&mode=mistake'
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
.book-select-page {
  min-height: 100vh;
  background: #F5F2EE;
}

/* ==================== 顶部导航 ==================== */
.nav-header {
  position: relative;
  background: linear-gradient(135deg, #4A5FCF, #7B68EE);
  padding-top: var(--status-bar-height, 44px);
}

.nav-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 88rpx;
  padding: 0 24rpx;
}

.nav-back {
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-back-arrow {
  font-size: 36rpx;
  color: #FFFFFF;
}

.nav-title {
  font-size: 34rpx;
  font-weight: bold;
  color: #FFFFFF;
}

.nav-placeholder {
  width: 72rpx;
}

.nav-curve {
  width: 100%;
  height: 40rpx;
  background: #F5F2EE;
  border-radius: 40rpx 40rpx 0 0;
}

/* ==================== 内容区域 ==================== */
.book-content {
  padding: 0 24rpx 48rpx;
  margin-top: -8rpx;
}

/* ==================== 筛选区域 ==================== */
.filter-section {
  background: #FFFFFF;
  border-radius: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
  padding: 24rpx;
  margin-bottom: 20rpx;
}

.filter-row {
  margin-bottom: 20rpx;
}

.filter-row:last-child {
  margin-bottom: 0;
}

.filter-label {
  font-size: 26rpx;
  color: #374151;
  font-weight: 600;
  margin-bottom: 16rpx;
  display: block;
}

.filter-scroll {
  white-space: nowrap;
}

.filter-options {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.filter-chip {
  padding: 12rpx 28rpx;
  background: #F3F4F6;
  border: 2rpx solid #E5E7EB;
  border-radius: 32rpx;
  font-size: 24rpx;
  color: #6B7280;
  transition: all 0.2s;
}

.filter-chip.active {
  background: rgba(123, 104, 238, 0.15);
  border-color: #7B68EE;
  color: #7B68EE;
  font-weight: 500;
}

/* ==================== 推荐区域 ==================== */
.recommend-section {
  margin-bottom: 20rpx;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
  padding: 0 4rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #1F2937;
}

.section-subtitle {
  font-size: 24rpx;
  color: #9CA3AF;
}

.book-count {
  font-size: 24rpx;
  color: #9CA3AF;
}

/* ==================== 词书网格 ==================== */
.book-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20rpx;
}

.book-card {
  background: #FFFFFF;
  border-radius: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
  padding: 28rpx 24rpx;
  text-align: center;
  border-left: 6rpx solid #C41E3A;
}

.book-card.recommend {
  border-left: 6rpx solid;
}

.book-icon {
  font-size: 56rpx;
  margin-bottom: 12rpx;
}

.book-name {
  font-size: 28rpx;
  font-weight: bold;
  color: #1F2937;
  display: block;
  margin-bottom: 8rpx;
}

.book-desc {
  font-size: 22rpx;
  color: #9CA3AF;
  display: block;
  margin-bottom: 16rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-progress {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.progress-mini {
  flex: 1;
  height: 8rpx;
  background: #E5E7EB;
  border-radius: 4rpx;
  overflow: hidden;
}

.progress-mini-fill {
  height: 100%;
  background: #C41E3A;
  border-radius: 4rpx;
  transition: width 0.3s;
}

.progress-text {
  font-size: 20rpx;
  color: #9CA3AF;
  flex-shrink: 0;
}

/* ==================== 已加入计划标记 - 推荐卡片 ==================== */
.plan-tag-card {
  margin-top: 12rpx;
  text-align: center;
}

.plan-tag-card-text {
  font-size: 20rpx;
  color: #10B981;
  background: #ECFDF5;
  padding: 6rpx 20rpx;
  border-radius: 20rpx;
}

/* ==================== 词书列表 ==================== */
.all-books-section {
  margin-bottom: 20rpx;
}

.book-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.book-list-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  background: #FFFFFF;
  border-radius: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
  padding: 24rpx;
  border-left: 6rpx solid #C41E3A;
}

.book-list-icon {
  font-size: 48rpx;
  flex-shrink: 0;
}

.book-list-info {
  flex: 1;
  min-width: 0;
}

.book-list-name {
  font-size: 28rpx;
  font-weight: bold;
  color: #1F2937;
  display: block;
  margin-bottom: 6rpx;
}

.book-list-desc {
  font-size: 22rpx;
  color: #9CA3AF;
  display: block;
  margin-bottom: 10rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-list-meta {
  display: flex;
  gap: 8rpx;
  flex-wrap: wrap;
}

.meta-tag {
  font-size: 20rpx;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  background: #F3F4F6;
  color: #6B7280;
}

.book-list-progress {
  text-align: right;
  flex-shrink: 0;
}

.progress-num {
  font-size: 32rpx;
  font-weight: bold;
  color: #C41E3A;
  display: block;
}

.progress-detail {
  font-size: 20rpx;
  color: #9CA3AF;
}

/* ==================== 已加入计划标记 - 列表 ==================== */
.plan-tag {
  margin-top: 8rpx;
}

.plan-tag-text {
  font-size: 18rpx;
  color: #10B981;
  background: #ECFDF5;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

/* ==================== 错题本 ==================== */
.mistake-section {
  margin-top: 16rpx;
}

.mistake-card {
  display: flex;
  align-items: center;
  gap: 20rpx;
  background: #FFFFFF;
  border-radius: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
  padding: 28rpx;
  border-left: 4rpx solid #EF4444;
}

.mistake-icon-wrap {
  width: 80rpx;
  height: 80rpx;
  background: #FEF2F2;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.mistake-icon {
  font-size: 40rpx;
}

.mistake-info {
  flex: 1;
}

.mistake-title {
  font-size: 30rpx;
  font-weight: bold;
  color: #1F2937;
  display: block;
  margin-bottom: 6rpx;
}

.mistake-desc {
  font-size: 22rpx;
  color: #9CA3AF;
}

.mistake-arrow {
  font-size: 32rpx;
  color: #D1D5DB;
  flex-shrink: 0;
}

/* ==================== 计划设置弹窗 ==================== */

/* 遮罩层 */
.plan-popup-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 999;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

/* 弹窗主体 */
.plan-popup {
  width: 100%;
  background: #FFFFFF;
  border-radius: 32rpx 32rpx 0 0;
  padding: 40rpx 32rpx;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
  animation: slideUp 0.3s ease-out;
}

@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

/* 弹窗头部 */
.plan-popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 32rpx;
}

.plan-popup-title {
  font-size: 34rpx;
  font-weight: bold;
  color: #1F2937;
}

.plan-popup-close {
  font-size: 32rpx;
  color: #9CA3AF;
  padding: 8rpx 16rpx;
}

/* 词书信息 */
.plan-book-info {
  display: flex;
  align-items: center;
  gap: 20rpx;
  background: #F9FAFB;
  border-radius: 20rpx;
  padding: 24rpx;
  margin-bottom: 32rpx;
}

.plan-book-icon {
  font-size: 56rpx;
  flex-shrink: 0;
}

.plan-book-detail {
  flex: 1;
}

.plan-book-name {
  font-size: 30rpx;
  font-weight: bold;
  color: #1F2937;
  display: block;
  margin-bottom: 6rpx;
}

.plan-book-total {
  font-size: 24rpx;
  color: #9CA3AF;
}

/* 每日学习量选择 */
.plan-daily-section {
  margin-bottom: 24rpx;
}

.plan-section-label {
  font-size: 26rpx;
  color: #374151;
  font-weight: 600;
  display: block;
  margin-bottom: 16rpx;
}

.plan-daily-chips {
  display: flex;
  gap: 16rpx;
  flex-wrap: wrap;
}

.plan-daily-chip {
  padding: 16rpx 32rpx;
  background: #F3F4F6;
  border: 2rpx solid #E5E7EB;
  border-radius: 32rpx;
  font-size: 28rpx;
  color: #6B7280;
  transition: all 0.2s;
}

.plan-daily-chip.active {
  background: rgba(123, 104, 238, 0.15);
  border-color: #7B68EE;
  color: #7B68EE;
  font-weight: bold;
}

/* 预计天数 */
.plan-estimate {
  text-align: center;
  margin-bottom: 32rpx;
}

.plan-estimate-text {
  font-size: 26rpx;
  color: #6B7280;
}

/* 开始学习按钮 */
.plan-start-btn {
  width: 100%;
  padding: 24rpx 0;
  background: linear-gradient(135deg, #C41E3A, #8B0000);
  border-radius: 20rpx;
  text-align: center;
}

.plan-start-btn-text {
  font-size: 32rpx;
  font-weight: bold;
  color: #FFFFFF;
}
</style>
