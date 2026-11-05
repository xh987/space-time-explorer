<template>
  <view class="book-study-page">
    <!-- 顶部导航（蓝色渐变背景，自己实现） -->
    <view class="custom-nav-bar" :style="{ paddingTop: statusBarHeight + 'px' }">
      <view class="nav-content" :style="{ height: navBarPlaceholderHeight + 'px' }">
        <view class="nav-back" @tap="goBack">
          <text class="nav-back-icon">&#xe60a;</text>
        </view>
        <view class="nav-title">{{ bookName }}</view>
        <view class="nav-progress-capsule">
          <text class="nav-progress-text">{{ currentStageProgress }}</text>
        </view>
      </view>
    </view>

    <view class="study-content" :style="{ paddingTop: (statusBarHeight + navBarPlaceholderHeight) + 'px' }">
      <!-- 阶段标签 -->
      <view v-if="studyMode !== 'complete'" class="stage-label-row">
        <text class="stage-label">{{ currentStageLabel }}</text>
      </view>

      <!-- 记忆卡模式 -->
      <view v-if="studyMode === 'memory'" class="memory-card">
        <!-- 上半部分：知识点内容 -->
        <view class="memory-content">
          <!-- 顶部标签 -->
          <view class="card-chapter-tag">
            <text class="chapter-tag-text">{{ currentPointChapter }} · {{ currentPointPeriod }}</text>
          </view>

          <!-- 标题 -->
          <view class="card-title-row">
            <text class="card-title">{{ currentPointTitle }}</text>
          </view>

          <!-- 配图或文字记忆卡片 -->
          <view v-if="imageLoadFailed || (currentWordImageConfig && currentWordImageConfig.type === 'text')" class="word-text-card"
            :style="{ backgroundColor: imageLoadFailed ? '#FFF8DC' : currentWordImageConfig.bgColor }">
            <text class="word-text-content" :style="{ color: imageLoadFailed ? '#8B4513' : currentWordImageConfig.color, fontSize: (imageLoadFailed ? (currentPointTitle.length > 6 ? 56 : 72) : (currentWordImageConfig.fontSize || 64)) + 'rpx' }">
              {{ imageLoadFailed ? currentPointTitle : currentWordImageConfig.text }}
            </text>
          </view>
          <view v-else class="knowledge-image-box">
            <image class="knowledge-image" :src="currentPointImage" mode="widthFix" lazy-load @error="onImageError" />
          </view>

          <!-- 核心要点区域 -->
          <view class="definition-box">
            <view class="definition-label-row">
              <text class="definition-label">核心要点</text>
            </view>
            <text class="definition-text">{{ currentPointKeyPoint0 }}</text>
          </view>

          <!-- 延伸理解区域 -->
          <view v-if="currentPointKeyPoint1" class="example-box">
            <view class="example-label-row">
              <text class="example-label">延伸理解</text>
            </view>
            <text class="example-text">{{ currentPointKeyPoint1 }}</text>
          </view>

          <!-- 标签 -->
          <view v-if="currentPointTags.length" class="tags-box">
            <text v-for="tag in currentPointTags" :key="tag" class="tag-item">{{ tag }}</text>
          </view>

          <!-- 难度标识 -->
          <view class="difficulty-row">
            <text class="difficulty-label">难度：</text>
            <text v-for="n in 3" :key="n" class="difficulty-star" :class="{ active: n <= currentPointDifficulty }">★</text>
          </view>
        </view>

        <!-- 下半部分：左右宫格按钮 -->
        <view class="memory-actions-grid">
          <view class="memory-btn-left" @tap="markDifficult">
            <text class="memory-btn-left-text">标记难点</text>
          </view>
          <view class="memory-btn-right" @tap="startTest">
            <text class="memory-btn-right-text">我记住了</text>
          </view>
        </view>
      </view>

      <!-- 测试模式 -->
      <view v-if="studyMode === 'test'" class="test-card">
        <!-- 上半部分：题目 + 解析 -->
        <view class="test-content">
          <!-- 题目 -->
          <view class="test-question-area">
            <text class="question-text">{{ currentQuestionText }}</text>
          </view>

          <!-- 答题后显示解析（在上半部分） -->
          <view v-if="showResult" class="result-section">
            <view class="result-header">
              <text v-if="isCorrect" class="result-icon-correct">✓</text>
              <text v-else class="result-icon-wrong">✗</text>
              <text v-if="isCorrect" class="result-text-correct">回答正确</text>
              <text v-else class="result-text-wrong">回答错误</text>
            </view>
            <text v-if="!isCorrect" class="result-answer">正确答案：{{ ['A', 'B', 'C', 'D'][currentQuestionCorrectIndex] }}</text>
            <view class="result-explanation-box">
              <text class="result-explanation-text">{{ currentQuestionExplanation }}</text>
            </view>
            <!-- 报错按钮 -->
            <view class="report-error-btn" @tap="reportQuestionError">
              <text class="report-error-text">⚠ 报告此题有误</text>
            </view>
          </view>
        </view>

        <!-- 下半部分：选项宫格 -->
        <view class="test-options-area">
          <view class="test-options-grid">
            <view v-for="(option, idx) in currentQuestionOptions" :key="idx" class="option-grid-item"
              :class="{
                selected: selectedOption === idx && !showResult,
                correct: showResult && idx === currentQuestionCorrectIndex,
                wrong: showResult && selectedOption === idx && idx !== currentQuestionCorrectIndex
              }"
              @tap="selectAndSubmit(idx)">
              <text class="option-grid-text">{{ option }}</text>
            </view>
          </view>

          <!-- 下一步按钮 -->
          <view v-if="showResult" class="test-actions">
            <view class="action-btn primary-btn" @tap="nextPoint">
              <text class="action-btn-text">{{ nextButtonText }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 完成页面 -->
      <view v-if="studyMode === 'complete'" class="complete-card">
        <view class="complete-icon-area">
          <text class="complete-emoji">🎉</text>
        </view>
        <text class="complete-title">{{ completeTitle }}</text>

        <!-- 统计数据 -->
        <view class="complete-stats">
          <view class="stat-item">
            <text class="stat-value">{{ studyStats.todayNewCount + studyStats.todayReviewCount }}</text>
            <text class="stat-label">今日过招</text>
          </view>
          <view class="stat-divider"></view>
          <view class="stat-item">
            <text class="stat-value">{{ studyStats.accuracy }}%</text>
            <text class="stat-label">印记正确率</text>
          </view>
        </view>

        <!-- 操作按钮 -->
        <view class="complete-actions">
          <view v-if="canLearnMore" class="action-btn primary-btn" @tap="learnMore">
            <text class="action-btn-text">多学一点 (+5)</text>
          </view>
          <view v-if="!hasCheckedIn" class="action-btn primary-btn" @tap="handleCheckIn">
            <text class="action-btn-text">打卡</text>
          </view>
          <view v-else class="action-btn checked-btn">
            <text class="action-btn-text-checked">已打卡 ✓</text>
          </view>
          <view class="action-btn secondary-btn" @tap="goBackToHome">
            <text class="action-btn-text-secondary">返回</text>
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
import { getBookKnowledgePoints, knowledgeBooks, MISTAKE_BOOK_ID } from '../../utils/knowledgeBook'
import { isBookVisible, SUBJECT_UNAVAILABLE_TIP } from '../../utils/subjectVisibility'
import { createStudyRecord, processReviewResult, getTodayTasks, getNewPoints, getTodayReviewPoints } from '../../utils/spacedRepetition'
import { generateQuiz } from '../../utils/bookQuizGenerator'
import { getKnowledgeImage } from '../../utils/knowledgeImages'
import { getWordImageConfig } from '../../utils/wordImageGenerator'
import { useNavBar } from '../../composables/useNavBar'

const store = useGameStore()
var navBarResult = useNavBar()
var navBarPlaceholderHeight = navBarResult.navBarPlaceholderHeight

// 状态栏高度
var statusBarHeight = ref(44)

// 页面参数
var bookId = ref('')
var bookInfo = ref(null)
var pageMode = ref('all') // 'new' | 'review' | 'all' | 'mistake' | 'extra'

// 学习状态
var studyMode = ref('memory') // memory | test | complete

// ===== 阶段管理核心数据 =====
var currentStage = ref('review') // 'review' | 'reviewRetry' | 'new' | 'newRetry' | 'consolidate' | 'consolidateRetry'
var stagePoints = ref([])        // 当前阶段的知识点列表
var stageIndex = ref(0)          // 当前阶段索引
var wrongQueue = ref([])         // 错题队列（当前阶段答错的索引）
var newPoints = ref([])          // 新学知识点列表（用于巩固测试）
var reviewPoints = ref([])       // 温习知识点列表
var isExtraLearning = ref(false) // 是否处于多学一点阶段

// 测试状态
var selectedOption = ref(-1)
var showResult = ref(false)
var isCorrect = ref(false)

// 学习统计
var studyStats = ref({
  newLearned: 0,
  reviewed: 0,
  correct: 0,
  total: 0,
  accuracy: 0,
  todayNewCount: 0,
  todayReviewCount: 0
})

// 是否还有更多新知识点可以学
var hasMoreNewPoints = ref(false)

// 手动打卡状态
var hasCheckedIn = ref(false)

// 当前知识点（ref，用于记忆卡和测试模式共享）
var currentPoint = ref(null)

// 当前测试题目（使用 ref 缓存，避免 computed 中随机逻辑导致题目变化）
var currentQuestion = ref(null)

// 学习记录
var studyRecords = ref([])

// 词书名称
var bookName = computed(function() {
  if (bookInfo.value) {
    return bookInfo.value.name
  }
  return '知识词书'
})

// 当前阶段进度显示
var currentStageProgress = computed(function() {
  if (studyMode.value === 'complete') return ''
  var total = stagePoints.value.length
  if (total === 0) return '0/0'
  var idx = Math.min(stageIndex.value, total - 1)
  return (idx + 1) + '/' + total
})

// 当前阶段标签
var currentStageLabel = computed(function() {
  var labels = {
    'review': '温习到期知识点',
    'reviewRetry': '温习错题重测',
    'new': '印记新知识点',
    'newRetry': '印记错题重测',
    'consolidate': '巩固测试',
    'consolidateRetry': '巩固错题重测'
  }
  return labels[currentStage.value] || '学习中'
})

// 当前知识点各字段（避免模板中使用可选链）
var currentPointChapter = computed(function() {
  var p = currentPoint.value
  return p ? (p.chapter || '') : ''
})
var currentPointPeriod = computed(function() {
  var p = currentPoint.value
  return p ? (p.period || '') : ''
})
var currentPointTitle = computed(function() {
  var p = currentPoint.value
  return p ? (p.title || '') : ''
})
var currentPointKeyPoint0 = computed(function() {
  var p = currentPoint.value
  if (!p || !p.keyPoints || !p.keyPoints.length) return ''
  return p.keyPoints[0] || ''
})
var currentPointKeyPoint1 = computed(function() {
  var p = currentPoint.value
  if (!p || !p.keyPoints || p.keyPoints.length < 2) return ''
  return p.keyPoints[1] || ''
})
var currentPointTags = computed(function() {
  var p = currentPoint.value
  return p && p.tags ? p.tags : []
})
var currentPointDifficulty = computed(function() {
  var p = currentPoint.value
  return p && p.difficulty ? p.difficulty : 1
})

// 当前知识点配图
var currentPointImage = computed(function() {
  var p = currentPoint.value
  return getKnowledgeImage(p)
})

// 当前词条配图配置
var currentWordImageConfig = computed(function() {
  var p = currentPoint.value
  var wordId = p && p.id ? p.id : ''
  return getWordImageConfig(wordId)
})

// 当前测试题目各字段
var currentQuestionText = computed(function() {
  var q = currentQuestion.value
  return q ? q.question : ''
})
var currentQuestionOptions = computed(function() {
  var q = currentQuestion.value
  return q ? q.options : []
})
var currentQuestionCorrectIndex = computed(function() {
  var q = currentQuestion.value
  return q ? q.correctIndex : 0
})
var currentQuestionExplanation = computed(function() {
  var q = currentQuestion.value
  return q ? q.explanation : ''
})

// 是否是最后一个知识点
var isLastPoint = computed(function() {
  return stageIndex.value >= stagePoints.value.length - 1
})

// 下一题按钮文字
var nextButtonText = computed(function() {
  if (isLastPoint.value) {
    // 最后一题：如果还有错题且可重测，显示"下一阶段"；否则显示"完成印记"
    if (wrongQueue.value.length > 0 && retryCount.value < MAX_RETRY) {
      return '错题重测'
    }
    return '完成印记'
  }
  return '下一个知识点'
})

// 完成页面标题
var completeTitle = computed(function() {
  if (pageMode.value === 'mistake') return '错题印记完成！'
  if (pageMode.value === 'review') return '今日温习完成！'
  if (pageMode.value === 'smart') return '智能温习完成！'
  if (pageMode.value === 'extra') return '额外印记完成！'
  if (pageMode.value === 'new') return '新印记完成！'
  return '今日印记完成！'
})

// 是否可以多学一点
var canLearnMore = computed(function() {
  if (pageMode.value === 'review' || pageMode.value === 'mistake' || pageMode.value === 'smart' || pageMode.value === 'extra') return false
  return hasMoreNewPoints.value
})

// 页面加载
onLoad(function(query) {
  bookId.value = query.bookId || ''
  pageMode.value = query.mode || 'all'

  // 生物、化学词书已关闭：明确提示并回退到词书选择页
  if (bookId.value !== MISTAKE_BOOK_ID && !isBookVisible(bookId.value)) {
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

  if (bookId.value === MISTAKE_BOOK_ID) {
    pageMode.value = 'mistake'
    bookInfo.value = {
      name: '错题本',
      icon: '📝',
      color: '#E53935'
    }
    loadMistakePoints()
  } else {
    var found = knowledgeBooks.find(function(b) { return b.id === bookId.value })
    bookInfo.value = found || null
    loadBookPoints()
  }
})

onMounted(function() {
  // 获取状态栏高度
  try {
    var sysInfo = uni.getSystemInfoSync()
    statusBarHeight.value = sysInfo.statusBarHeight || 44
  } catch (e) {
    statusBarHeight.value = 44
  }
})

// 获取今天的日期字符串（从 store 获取，支持调试模式）
function getTodayStr() {
  return store.getTodayStr()
}

// ===== 核心逻辑：加载词书知识点 =====
function loadBookPoints() {
  // 检查是否有未完成的学习会话
  var sessions = store.bookStudySession || {}
  var session = sessions[bookId.value]

  if (session && session.stagePoints && session.stagePoints.length > 0) {
    // 检查是否超过24小时（自动过期）
    var SESSION_EXPIRE_MS = 24 * 60 * 60 * 1000
    if (session.timestamp && (Date.now() - session.timestamp) < SESSION_EXPIRE_MS) {
      // 恢复学习会话
      restoreStudySession(session)
      return
    } else {
      // 会话已过期，清除
      clearStudySession()
    }
  }

  var allPoints = getBookKnowledgePoints(bookId.value)
  var records = store.bookStudyRecords || []
  var plan = store.bookPlans && store.bookPlans[bookId.value] ? store.bookPlans[bookId.value] : null

  // 检查是否需要重置今日数据（仅在计划日期早于今天时重置）
  var todayStr = getTodayStr()
  if (plan) {
    if (plan.todayDate && plan.todayDate !== todayStr) {
      // 日期变化：将 todayNewPoints 移到 yesterdayNewPoints
      if (plan.todayNewPoints && plan.todayNewPoints.length > 0) {
        plan.yesterdayNewPoints = plan.todayNewPoints.slice()
      } else {
        plan.yesterdayNewPoints = []
      }
      plan.todayNewPoints = []
      plan.todayCompleted = 0
      plan.todayNewCompleted = 0
      plan.todayReviewCompleted = 0
      plan.extraToday = 0
      plan.todayDate = todayStr
      store.bookPlans[bookId.value] = plan
      store.saveToStorage()
    }
  }

  // 获取今日新学数量
  var dailyNewCount = 5
  if (plan) {
    var todayCompleted = plan.todayCompleted || 0
    dailyNewCount = Math.max(0, (plan.dailyCount || 5) + (plan.extraToday || 0) - todayCompleted)
  }

  // 使用计划的 todayDate 作为"今天"（兼容调试模式）
  var customToday = plan ? plan.todayDate : null

  var newPointIds = []
  var reviewPointIds = []

  // 获取难点列表（从学习计划中读取）
  var difficultPointIds = []
  if (plan && plan.difficultPoints) {
    difficultPointIds = plan.difficultPoints
  }

  if (pageMode.value === 'new') {
    newPointIds = getNewPoints(allPoints, records, dailyNewCount)
    reviewPointIds = []
  } else if (pageMode.value === 'review') {
    newPointIds = []
    // 温习：优先前一天新学，再补充间隔重复到期
    if (plan && plan.yesterdayNewPoints && plan.yesterdayNewPoints.length > 0) {
      reviewPointIds = plan.yesterdayNewPoints.slice()
    }
    var srsIds = getTodayReviewPoints(records, difficultPointIds, customToday)
    for (var s = 0; s < srsIds.length; s++) {
      if (reviewPointIds.indexOf(srsIds[s]) === -1) {
        reviewPointIds.push(srsIds[s])
      }
    }
    reviewPointIds = reviewPointIds.slice(0, 20)
  } else if (pageMode.value === 'smart') {
    // 智能推荐模式：难点 + 间隔重复到期 + 错题
    newPointIds = []
    // 1. 优先加载标记为"有点难"的知识点
    if (difficultPointIds.length > 0) {
      for (var d = 0; d < difficultPointIds.length; d++) {
        if (reviewPointIds.indexOf(difficultPointIds[d]) === -1) {
          reviewPointIds.push(difficultPointIds[d])
        }
      }
    }
    // 2. 加载间隔重复到期的知识点
    var todayReview = getTodayReviewPoints(records, difficultPointIds, customToday)
    for (var t = 0; t < todayReview.length; t++) {
      if (reviewPointIds.indexOf(todayReview[t]) === -1) {
        reviewPointIds.push(todayReview[t])
      }
    }
    // 3. 加载错题本中的知识点
    var mistakeBookRecords = store.mistakeRecords || []
    for (var m = 0; m < mistakeBookRecords.length; m++) {
      if (mistakeBookRecords[m].bookId === bookId.value) {
        if (reviewPointIds.indexOf(mistakeBookRecords[m].id) === -1) {
          reviewPointIds.push(mistakeBookRecords[m].id)
        }
      }
    }
    // 限制总数
    reviewPointIds = reviewPointIds.slice(0, 30)
  } else if (pageMode.value === 'extra') {
    // 多学一点模式：只加载5个未学过的知识点
    var allUnlearned = getNewPoints(allPoints, records, 9999)
    newPointIds = allUnlearned.slice(0, 5)
    reviewPointIds = []
  } else {
    newPointIds = getNewPoints(allPoints, records, dailyNewCount)
    // 温习：优先前一天新学，再补充间隔重复到期
    if (plan && plan.yesterdayNewPoints && plan.yesterdayNewPoints.length > 0) {
      reviewPointIds = plan.yesterdayNewPoints.slice()
    }
    var srsAllIds = getTodayReviewPoints(records, difficultPointIds, customToday)
    for (var a = 0; a < srsAllIds.length; a++) {
      if (reviewPointIds.indexOf(srsAllIds[a]) === -1) {
        reviewPointIds.push(srsAllIds[a])
      }
    }
    reviewPointIds = reviewPointIds.slice(0, 20)
  }

  // 按ID获取完整知识点对象
  var newPts = allPoints.filter(function(p) { return newPointIds.indexOf(p.id) !== -1 })
  var reviewPts = allPoints.filter(function(p) { return reviewPointIds.indexOf(p.id) !== -1 })

  // 保存到全局
  newPoints.value = newPts
  reviewPoints.value = reviewPts

  // 检查是否还有更多新知识点
  var allNewIds = getNewPoints(allPoints, records, 9999)
  hasMoreNewPoints.value = allNewIds.length > newPointIds.length

  // 同步学习记录到本地
  studyRecords.value = records.slice()

  // 多学一点模式直接进入新学阶段
  if (pageMode.value === 'extra') {
    isExtraLearning.value = true
    startStage('new', newPts)
  } else {
    isExtraLearning.value = false
    // 开始阶段1：温习
    startStage('review', reviewPts)
  }
}

// 重测次数追踪
var retryCount = ref(0)
var MAX_RETRY = 3 // 最多重测3轮

// ===== 核心逻辑：开始一个阶段 =====
function startStage(stage, points) {
  currentStage.value = stage
  stagePoints.value = points.slice()
  stageIndex.value = 0
  wrongQueue.value = []

  // 追踪重测次数
  if (stage.indexOf('Retry') !== -1) {
    retryCount.value++
  } else {
    retryCount.value = 0
  }

  if (stagePoints.value.length === 0) {
    // 当前阶段无题目，直接进入下一阶段
    advanceStage()
    return
  }

  // 设置当前知识点
  currentPoint.value = stagePoints.value[0]

  // 根据阶段设置 studyMode
  if (stage === 'review' || stage === 'reviewRetry' || stage === 'newRetry' || stage === 'consolidate' || stage === 'consolidateRetry') {
    studyMode.value = 'test'
    try {
      currentQuestion.value = generateQuiz(currentPoint.value, stagePoints.value)
    } catch (e) {
      console.error('generateQuiz error:', e)
      currentQuestion.value = null
    }
  } else if (stage === 'new') {
    studyMode.value = 'memory'
    currentQuestion.value = null
  }

  selectedOption.value = -1
  showResult.value = false
}

// ===== 核心逻辑：进入重测阶段 =====
function enterRetryStage() {
  var wrongIndices = wrongQueue.value.slice()
  wrongQueue.value = []

  // 打乱顺序
  shuffleArray(wrongIndices)

  // 提取错题知识点
  var retryPoints = wrongIndices.map(function(idx) {
    return stagePoints.value[idx]
  })

  // 确定重测阶段名称
  var retryStage = currentStage.value + 'Retry'
  startStage(retryStage, retryPoints)

  // 保存学习会话
  saveStudySession()
}

// ===== 核心逻辑：进入下一阶段 =====
function advanceStage() {
  if (currentStage.value === 'review' || currentStage.value === 'reviewRetry') {
    // 温习完成，进入新学
    startStage('new', newPoints.value)
    saveStudySession()
  } else if (currentStage.value === 'new' || currentStage.value === 'newRetry') {
    // 新学完成，进入巩固测试
    // 收集所有新学知识点（包括重测中的）
    var consolidatePts = newPoints.value.slice()
    shuffleArray(consolidatePts)
    startStage('consolidate', consolidatePts)
    saveStudySession()
  } else if (currentStage.value === 'consolidate' || currentStage.value === 'consolidateRetry') {
    // 全部完成
    studyMode.value = 'complete'
    studyStats.value.accuracy = studyStats.value.total > 0
      ? Math.round((studyStats.value.correct / studyStats.value.total) * 100)
      : 0
    clearStudySession()
  }
}

// ===== 核心逻辑：提交答案 =====
function submitAnswer() {
  if (selectedOption.value === -1) return

  var q = currentQuestion.value
  isCorrect.value = selectedOption.value === (q ? q.correctIndex : -1)
  showResult.value = true

  // 更新统计
  studyStats.value.total++
  if (isCorrect.value) {
    studyStats.value.correct++
  }

  // 记录新学/温习
  var isNewStage = currentStage.value === 'new' || currentStage.value === 'newRetry' || currentStage.value === 'consolidate' || currentStage.value === 'consolidateRetry'
  if (isNewStage) {
    studyStats.value.newLearned++
  } else {
    studyStats.value.reviewed++
  }

  // 记录今日新学和今日温习的原始知识点数量（不含重测、巩固）
  // 今日过招 = 今天新学的（含多学）+ 昨天新学今天温习的
  if (currentStage.value === 'new') {
    studyStats.value.todayNewCount++
  } else if (currentStage.value === 'review') {
    // 只计算前一天新学的知识点，不包含间隔重复到期的
    var plan = store.bookPlans && store.bookPlans[bookId.value] ? store.bookPlans[bookId.value] : null
    var yPts = plan && plan.yesterdayNewPoints ? plan.yesterdayNewPoints : []
    if (yPts.indexOf(currentPoint.value.id) !== -1) {
      studyStats.value.todayReviewCount++
    }
  }

  // 判断是否是首次学习
  var isFirstLearn = false
  if (currentStage.value === 'new') {
    isFirstLearn = isFirstTimeLearn(currentPoint.value)
  }

  // 错题处理
  if (!isCorrect.value) {
    wrongQueue.value.push(stageIndex.value)
    addToMistakeBook()
  }

  // 保存学习记录
  saveStudyRecord(isCorrect.value)

  // 更新计划
  updatePlanData(isFirstLearn)

  // 保存学习会话
  saveStudySession()
}

// ===== 核心逻辑：下一题 =====
function nextPoint() {
  stageIndex.value++

  if (stageIndex.value >= stagePoints.value.length) {
    // 当前阶段完成
    if (wrongQueue.value.length > 0 && retryCount.value < MAX_RETRY) {
      // 有错题且未超过最大重测次数，进入重测阶段
      enterRetryStage()
    } else {
      // 无错题或已超过最大重测次数，进入下一阶段
      try {
        advanceStage()
      } catch (e) {
        console.error('advanceStage error:', e)
        studyMode.value = 'complete'
        studyStats.value.accuracy = studyStats.value.total > 0
          ? Math.round((studyStats.value.correct / studyStats.value.total) * 100)
          : 0
        clearStudySession()
      }
    }
  } else {
    // 继续当前阶段
    currentPoint.value = stagePoints.value[stageIndex.value]

    // 根据阶段设置 studyMode
    if (currentStage.value === 'new') {
      studyMode.value = 'memory'
      currentQuestion.value = null
    } else {
      studyMode.value = 'test'
      currentQuestion.value = generateQuiz(currentPoint.value, stagePoints.value)
    }

    selectedOption.value = -1
    showResult.value = false

    // 保存学习会话
    saveStudySession()
  }
}

// ===== 从记忆卡进入测试 =====
function startTest() {
  studyMode.value = 'test'
  selectedOption.value = -1
  showResult.value = false
  currentQuestion.value = generateQuiz(currentPoint.value, stagePoints.value)
}

// 选择选项并提交（宫格布局：点击即提交）
function selectAndSubmit(index) {
  if (showResult.value) return
  selectedOption.value = index
  submitAnswer()
}

// 报告题目错误
function reportQuestionError() {
  var q = currentQuestion.value
  if (!q) {
    uni.showToast({ title: '当前无题目', icon: 'none' })
    return
  }

  var reports = []
  try {
    var stored = uni.getStorageSync('question_error_reports')
    if (stored) reports = JSON.parse(stored)
  } catch (e) {}

  var report = {
    time: new Date().toLocaleString(),
    source: '知识印记',
    quizId: q.id || '',
    wordId: q.wordId || (currentPoint.value ? currentPoint.value.id : ''),
    bookId: bookId.value,
    chapter: currentPoint.value ? currentPoint.value.chapter : '',
    term: currentPoint.value ? currentPoint.value.term : '',
    question: q.question || '',
    options: q.options || [],
    correctIndex: q.correctIndex,
    correctAnswer: q.correctAnswer || '',
    explanation: q.explanation || '',
    userSelected: selectedOption.value,
    issue: '',
    timestamp: Date.now()
  }

  uni.showActionSheet({
    itemList: ['选项有重复', '正确答案有误', '题目表述不清', '解析有误', '其他问题'],
    success: function(res) {
      var issues = ['选项有重复', '正确答案有误', '题目表述不清', '解析有误', '其他问题']
      report.issue = issues[res.tapIndex]
      reports.push(report)
      uni.setStorageSync('question_error_reports', JSON.stringify(reports))
      uni.showToast({ title: '已记录，感谢反馈', icon: 'success' })
    }
  })
}

// 判断是否首次学习
function isFirstTimeLearn(point) {
  if (!point) return false
  var allRecords = store.bookStudyRecords || []
  for (var r = 0; r < allRecords.length; r++) {
    if (allRecords[r].pointId === point.id && allRecords[r].bookId === bookId.value) {
      return false
    }
  }
  return true
}

// 保存学习记录
function saveStudyRecord(correct) {
  var point = currentPoint.value
  if (!point) return

  // 错题本模式使用原始词书ID
  var effectiveBookId = point.originalBookId || bookId.value

  var record = null
  var recordIndex = -1
  for (var i = 0; i < studyRecords.value.length; i++) {
    if (studyRecords.value[i].pointId === point.id) {
      record = studyRecords.value[i]
      recordIndex = i
      break
    }
  }
  if (!record) {
    record = createStudyRecord(point.id, effectiveBookId)
    studyRecords.value.push(record)
    recordIndex = studyRecords.value.length - 1
  }

  var updatedRecord = processReviewResult(record, correct)
  if (recordIndex >= 0) {
    studyRecords.value[recordIndex] = updatedRecord
  }

  // 同步到 store
  var existingRecords = store.bookStudyRecords || []
  var filtered = []
  for (var j = 0; j < existingRecords.length; j++) {
    if (existingRecords[j].pointId !== point.id) {
      filtered.push(existingRecords[j])
    }
  }
  filtered.push(updatedRecord)
  store.bookStudyRecords = filtered
}

// 加入错题本
function addToMistakeBook() {
  var point = currentPoint.value
  if (!point) return

  var q = currentQuestion.value
  var mistakeBookId = point.originalBookId || bookId.value
  var mistake = {
    id: point.id,
    bookId: mistakeBookId,
    chapter: point.chapter,
    title: point.title,
    question: q ? q.question : '',
    correctAnswer: q && q.options ? q.options[q.correctIndex] : '',
    explanation: q ? q.explanation : '',
    timestamp: new Date().toISOString()
  }

  var existing = store.mistakeRecords || []
  // 先移除同一知识点的旧记录，避免重复
  var filtered = existing.filter(function(m) { return m.id !== point.id })
  store.mistakeRecords = [mistake].concat(filtered).slice(0, 100)
}

// 更新计划数据
function updatePlanData(isFirstLearn) {
  if (pageMode.value === 'mistake') return
  if (!bookId.value || bookId.value === MISTAKE_BOOK_ID) return

  var plan = store.bookPlans && store.bookPlans[bookId.value] ? store.bookPlans[bookId.value] : null
  if (!plan) return

  // 日期重置已在 loadBookPoints 中统一处理，这里不再重复
  // 确保 plan.todayDate 存在
  if (!plan.todayDate) {
    plan.todayDate = getTodayStr()
  }

  // 只有首次学习新知识点时才增加 learnedWords，并记录到 todayNewPoints
  if (isFirstLearn) {
    plan.learnedWords = (plan.learnedWords || 0) + 1
    var point = currentPoint.value
    if (point && point.id) {
      if (!plan.todayNewPoints) {
        plan.todayNewPoints = []
      }
      if (plan.todayNewPoints.indexOf(point.id) === -1) {
        plan.todayNewPoints.push(point.id)
      }
    }
  }

  // 每完成一个知识点，更新 todayNewCompleted / todayReviewCompleted（不含重测和巩固）
  if (currentStage.value === 'new') {
    plan.todayNewCompleted = (plan.todayNewCompleted || 0) + 1
    plan.todayCompleted = (plan.todayCompleted || 0) + 1
  } else if (currentStage.value === 'review') {
    plan.todayReviewCompleted = (plan.todayReviewCompleted || 0) + 1
    plan.todayCompleted = (plan.todayCompleted || 0) + 1
  }

  store.bookPlans[bookId.value] = plan
  store.saveToStorage()
}

// 加载错题本知识点
function loadMistakePoints() {
  var mistakes = store.mistakeRecords || []
  var mistakePoints = []
  for (var i = 0; i < Math.min(20, mistakes.length); i++) {
    var m = mistakes[i]
    // 保留原始 pointId，用于间隔重复算法追踪
    var originalId = m.id || ('mistake-' + i)
    mistakePoints.push({
      id: originalId,
      bookId: MISTAKE_BOOK_ID,
      chapter: m.chapter || '错题',
      title: m.title || '错题知识点',
      period: '',
      keyPoints: [m.question || ''],
      summary: m.explanation || '',
      isNew: false,
      // 保存原始 bookId，用于关联到正确的词书
      originalBookId: m.bookId || ''
    })
  }

  newPoints.value = []
  reviewPoints.value = []
  hasMoreNewPoints.value = false

  // 同步学习记录到本地
  studyRecords.value = (store.bookStudyRecords || []).slice()

  if (mistakePoints.length === 0) {
    studyMode.value = 'complete'
    studyStats.value.accuracy = 0
  } else {
    // 错题本模式作为测试阶段处理
    startStage('review', mistakePoints)
  }
}

// 多学一点
function learnMore() {
  var plan = store.bookPlans && store.bookPlans[bookId.value] ? store.bookPlans[bookId.value] : null
  if (plan) {
    plan.extraToday = (plan.extraToday || 0) + 5
    store.bookPlans[bookId.value] = plan
    store.saveToStorage()
  }

  // 获取新的知识点（只加载5个额外的）
  var allPoints = getBookKnowledgePoints(bookId.value)
  var records = store.bookStudyRecords || []

  // 排除已经学过的（在当前 newPoints 中的 + 已有学习记录的）
  var existingIds = {}
  for (var i = 0; i < newPoints.value.length; i++) {
    existingIds[newPoints.value[i].id] = true
  }
  for (var r = 0; r < records.length; r++) {
    if (records[r].bookId === bookId.value) {
      existingIds[records[r].pointId] = true
    }
  }

  // 找出所有未学过的知识点
  var unlearned = []
  for (var a = 0; a < allPoints.length; a++) {
    if (!existingIds[allPoints[a].id]) {
      unlearned.push(allPoints[a].id)
    }
  }

  // 只取前5个
  var freshIds = unlearned.slice(0, 5)

  if (freshIds.length === 0) {
    uni.showToast({ title: '所有新知识点已印记', icon: 'none' })
    hasMoreNewPoints.value = false
    return
  }

  // 获取完整知识点对象
  var freshPoints = allPoints.filter(function(p) { return freshIds.indexOf(p.id) !== -1 })

  // 追加到 newPoints
  newPoints.value = newPoints.value.concat(freshPoints)

  // 检查是否还有更多
  hasMoreNewPoints.value = unlearned.length > freshIds.length

  // 标记为多学一点阶段
  isExtraLearning.value = true

  // 如果当前在 complete 状态，重新进入新学阶段
  if (studyMode.value === 'complete') {
    studyMode.value = 'memory'
    startStage('new', freshPoints)
  } else if (currentStage.value === 'new' || currentStage.value === 'newRetry') {
    // 如果正在新学阶段，追加到当前阶段
    stagePoints.value = stagePoints.value.concat(freshPoints)
  }
}

// 返回 book-home 页面
function goBackToHome() {
  uni.navigateBack({
    fail: function() {
      uni.switchTab({ url: '/pages/index/index' })
    }
  })
}

// 标记为难点
function markDifficult() {
  var point = currentPoint.value
  if (!point) return

  // 保存到 store 的难点记录中
  var plans = store.bookPlans || {}
  var plan = plans[bookId.value]
  if (!plan) {
    uni.showToast({ title: '请先设置印记计划', icon: 'none' })
    return
  }

  // 初始化难点记录
  if (!plan.difficultPoints) {
    plan.difficultPoints = []
  }

  // 检查是否已标记
  var alreadyMarked = false
  for (var i = 0; i < plan.difficultPoints.length; i++) {
    if (plan.difficultPoints[i] === point.id) {
      alreadyMarked = true
      break
    }
  }

  if (alreadyMarked) {
    uni.showToast({ title: '已标记为难点', icon: 'none' })
    return
  }

  // 添加到难点记录
  plan.difficultPoints.push(point.id)
  plans[bookId.value] = plan
  store.bookPlans = plans
  store.saveToStorage()

  uni.showToast({ title: '已标记为难点，将在温习中优先推送', icon: 'none' })
}

// 打卡功能
function doCheckIn() {
  var today = getTodayStr()

  // 检查今天是否已经打卡
  var checkInDates = store.bookCheckInDates || []
  var alreadyChecked = false
  for (var i = 0; i < checkInDates.length; i++) {
    if (checkInDates[i] === today) {
      alreadyChecked = true
      break
    }
  }
  if (alreadyChecked) return

  // 添加打卡记录
  checkInDates.push(today)
  store.bookCheckInDates = checkInDates

  // 计算连续打卡天数
  var sortedDates = checkInDates.slice().sort()
  var streak = 1

  for (var j = sortedDates.length - 2; j >= 0; j--) {
    var current = new Date(sortedDates[j + 1])
    var prev = new Date(sortedDates[j])
    var diffDays = (current - prev) / (1000 * 60 * 60 * 24)
    if (diffDays === 1) {
      streak++
    } else {
      break
    }
  }

  store.bookStreakDays = streak
  store.bookLastCheckInDate = today

  uni.showToast({
    title: '打卡成功！连续' + streak + '天',
    icon: 'none',
    duration: 2000
  })
}

// 手动打卡按钮处理
function handleCheckIn() {
  doCheckIn()
  hasCheckedIn.value = true
}

// 打乱数组
function shuffleArray(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1))
    var temp = arr[i]
    arr[i] = arr[j]
    arr[j] = temp
  }
}

// ===== 学习会话保存/恢复/清除 =====
function saveStudySession() {
  if (studyMode.value === 'complete') {
    clearStudySession()
    return
  }
  var session = {
    currentStage: currentStage.value,
    stagePoints: stagePoints.value.map(function(p) { return p.id }),
    stageIndex: stageIndex.value,
    wrongQueue: wrongQueue.value.slice(),
    newPointIds: newPoints.value.map(function(p) { return p.id }),
    reviewPointIds: reviewPoints.value.map(function(p) { return p.id }),
    retryCount: retryCount.value,
    studyStats: JSON.parse(JSON.stringify(studyStats.value)),
    isExtraLearning: isExtraLearning.value,
    pageMode: pageMode.value,
    timestamp: Date.now()
  }
  var sessions = store.bookStudySession || {}
  sessions[bookId.value] = session
  store.bookStudySession = sessions
  store.saveToStorage()
}

function restoreStudySession(session) {
  var allPoints = getBookKnowledgePoints(bookId.value)
  var pointMap = {}
  for (var i = 0; i < allPoints.length; i++) {
    pointMap[allPoints[i].id] = allPoints[i]
  }

  // 恢复知识点对象（保持原始顺序）
  currentStage.value = session.currentStage
  stageIndex.value = session.stageIndex
  wrongQueue.value = session.wrongQueue || []
  retryCount.value = session.retryCount || 0
  studyStats.value = session.studyStats || { newLearned: 0, reviewed: 0, correct: 0, total: 0, accuracy: 0, todayNewCount: 0, todayReviewCount: 0 }
  isExtraLearning.value = session.isExtraLearning || false

  // 根据 ID 恢复知识点对象，保持 session 中的顺序
  stagePoints.value = []
  for (var s = 0; s < session.stagePoints.length; s++) {
    var sp = pointMap[session.stagePoints[s]]
    if (sp) stagePoints.value.push(sp)
  }
  newPoints.value = []
  for (var n = 0; n < session.newPointIds.length; n++) {
    var np = pointMap[session.newPointIds[n]]
    if (np) newPoints.value.push(np)
  }
  reviewPoints.value = []
  for (var r = 0; r < session.reviewPointIds.length; r++) {
    var rp = pointMap[session.reviewPointIds[r]]
    if (rp) reviewPoints.value.push(rp)
  }

  // 设置当前知识点
  if (stagePoints.value.length > 0 && stageIndex.value < stagePoints.value.length) {
    currentPoint.value = stagePoints.value[stageIndex.value]
    if (currentStage.value === 'new') {
      studyMode.value = 'memory'
      currentQuestion.value = null
    } else {
      studyMode.value = 'test'
      currentQuestion.value = generateQuiz(currentPoint.value, stagePoints.value)
    }
  }

  selectedOption.value = -1
  showResult.value = false
}

function clearStudySession() {
  var sessions = store.bookStudySession || {}
  delete sessions[bookId.value]
  store.bookStudySession = sessions
  store.saveToStorage()
}

// 图片加载失败时降级为文字卡片
var imageLoadFailed = ref(false)

function onImageError() {
  imageLoadFailed.value = true
}

var goBack = function() {
  if (studyMode.value !== 'complete') {
    uni.showModal({
      title: '确认离开',
      content: '学习进度已保存，下次进入将自动恢复',
      confirmText: '离开',
      cancelText: '继续学习',
      success: function(res) {
        if (res.confirm) {
          saveStudySession()
          uni.navigateBack()
        }
      }
    })
  } else {
    uni.navigateBack()
  }
}
</script>

<style scoped>
.book-study-page {
  min-height: 100vh;
  background: #F5F2EE;
}

/* 自定义导航栏 - 深蓝紫渐变 */
.custom-nav-bar {
  background: linear-gradient(135deg, #4A5FCF, #7B68EE);
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 999;
}

.nav-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24rpx;
}

.nav-back {
  width: 64rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-back-icon {
  font-size: 36rpx;
  color: #FFFFFF;
}

.nav-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #FFFFFF;
  flex: 1;
  text-align: center;
}

.nav-progress-capsule {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 24rpx;
  padding: 6rpx 20rpx;
}

.nav-progress-text {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.95);
}

/* 内容区域 */
.study-content {
  display: flex;
  flex-direction: column;
  height: calc(100vh - v-bind(statusBarHeight + 'px') - v-bind(navBarPlaceholderHeight + 'px'));
  padding-left: 24rpx;
  padding-right: 24rpx;
  padding-bottom: 24rpx;
  box-sizing: border-box;
}

/* 阶段标签 */
.stage-label-row {
  margin-bottom: 16rpx;
  text-align: center;
  flex-shrink: 0;
}

.stage-label {
  font-size: 26rpx;
  color: #7B68EE;
  font-weight: 600;
  background: rgba(123, 104, 238, 0.1);
  padding: 8rpx 24rpx;
  border-radius: 24rpx;
}

/* ========== 印记卡模式 ========== */
.memory-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #FFFFFF;
  border-radius: 24rpx;
  box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.08);
  padding: 32rpx;
  position: relative;
  overflow: hidden;
  border-left: 8rpx solid #C41E3A;
}

.memory-content {
  flex: 1;
  overflow-y: auto;
}

.card-chapter-tag {
  margin-bottom: 16rpx;
}

.chapter-tag-text {
  font-size: 24rpx;
  color: #C41E3A;
  font-weight: 500;
}

.card-title-row {
  display: flex;
  align-items: center;
  margin-bottom: 32rpx;
}

.card-title {
  font-size: 40rpx;
  font-weight: bold;
  color: #1F2937;
  flex: 1;
  line-height: 1.4;
}



/* 知识点配图 */
.knowledge-image-box {
  width: 100%;
  border-radius: 16rpx;
  overflow: hidden;
  margin-bottom: 20rpx;
  background: #F3F4F6;
}

.knowledge-image {
  width: 100%;
  display: block;
}

/* 文字记忆卡片 */
.word-text-card {
  width: 100%;
  height: 320rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 20rpx;
  border: 4rpx solid rgba(0, 0, 0, 0.1);
}

.word-text-content {
  font-weight: bold;
  text-align: center;
  line-height: 1.4;
  white-space: pre-line;
}

/* 释义区域 - 暖米色/羊皮纸色背景 */
.definition-box {
  background: #FDF8F0;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 20rpx;
  border: 1rpx solid #F0E6D6;
}

.definition-label-row {
  margin-bottom: 12rpx;
}

.definition-label {
  font-size: 24rpx;
  color: #C41E3A;
  font-weight: bold;
}

.definition-text {
  font-size: 28rpx;
  color: #1F2937;
  line-height: 1.6;
}

/* 例证区域 - 淡紫色背景 */
.example-box {
  background: #F5F0FF;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 20rpx;
  border: 1rpx solid #E8DEFF;
}

.example-label-row {
  margin-bottom: 12rpx;
}

.example-label {
  font-size: 24rpx;
  color: #7B68EE;
  font-weight: bold;
}

.example-text {
  font-size: 26rpx;
  color: #1F2937;
  line-height: 1.5;
}

/* 标签 */
.tags-box {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 20rpx;
}

.tag-item {
  font-size: 22rpx;
  padding: 8rpx 20rpx;
  background: #FFF0F0;
  border-radius: 24rpx;
  color: #C41E3A;
  border: 1rpx solid #FFD6D6;
}

/* 难度标识 */
.difficulty-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-bottom: 32rpx;
}

.difficulty-label {
  font-size: 24rpx;
  color: #6B7280;
}

.difficulty-star {
  font-size: 28rpx;
  color: #D1D5DB;
}

.difficulty-star.active {
  color: #C41E3A;
}

/* ========== 记忆卡左右宫格按钮 ========== */
.memory-actions-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24rpx;
  padding-top: 24rpx;
  border-top: 2rpx solid #F3F4F6;
  flex-shrink: 0;
}

.memory-btn-left {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32rpx 24rpx;
  min-height: 120rpx;
  background: #FFFBF0;
  border: 2rpx solid #F5DEB3;
  border-radius: 20rpx;
}

.memory-btn-left-text {
  font-size: 32rpx;
  color: #B8860B;
  font-weight: bold;
}

.memory-btn-right {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32rpx 24rpx;
  min-height: 120rpx;
  background: linear-gradient(135deg, #C41E3A, #8B0000);
  border-radius: 20rpx;
}

.memory-btn-right-text {
  font-size: 32rpx;
  color: #FFFFFF;
  font-weight: bold;
}

/* ========== 按钮 ========== */
.card-actions {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.action-btn {
  padding: 28rpx;
  border-radius: 16rpx;
  text-align: center;
  font-size: 30rpx;
  font-weight: bold;
  transition: all 0.3s;
}

.primary-btn {
  background: linear-gradient(135deg, #C41E3A, #8B0000);
  color: #FFFFFF;
}

.primary-btn.disabled {
  opacity: 0.5;
  pointer-events: none;
}

.secondary-btn {
  background: #FFFBF0;
  color: #B8860B;
  border: 2rpx solid #F5DEB3;
}

.checked-btn {
  background: #E5E7EB;
  color: #9CA3AF;
  pointer-events: none;
}

.action-btn-text {
  color: #FFFFFF;
  font-size: 30rpx;
  font-weight: bold;
}

.action-btn-text-secondary {
  color: #6B7280;
  font-size: 30rpx;
  font-weight: bold;
}

.action-btn-text-checked {
  color: #9CA3AF;
  font-size: 30rpx;
  font-weight: bold;
}

/* ========== 检验模式 ========== */
.test-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #FFFFFF;
  border-radius: 24rpx;
  box-shadow: 0 4rpx 24rpx rgba(0, 0, 0, 0.06);
  padding: 32rpx;
  overflow: hidden;
}

.test-content {
  flex: 1;
  overflow-y: auto;
}

.test-question-area {
  margin-bottom: 24rpx;
}

.question-text {
  font-size: 36rpx;
  font-weight: bold;
  color: #1F2937;
  line-height: 1.6;
}

.test-options-area {
  padding-top: 24rpx;
  border-top: 2rpx solid #F3F4F6;
  flex-shrink: 0;
}

.test-options-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20rpx;
  margin-bottom: 20rpx;
}

.option-grid-item {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28rpx 20rpx;
  background: #FFFFFF;
  border: 2rpx solid #E5E7EB;
  border-radius: 20rpx;
  min-height: 120rpx;
  transition: all 0.2s;
}

.option-grid-item:active {
  transform: scale(0.97);
}

/* 选中 - 紫蓝色 */
.option-grid-item.selected {
  border-color: #7B68EE;
  background: #F5F0FF;
}

/* 正确 - 绿色 */
.option-grid-item.correct {
  border-color: #10B981;
  background: #ECFDF5;
}

/* 错误 - 红色 */
.option-grid-item.wrong {
  border-color: #EF4444;
  background: #FEF2F2;
}

.option-grid-text {
  font-size: 28rpx;
  color: #1F2937;
  line-height: 1.4;
  text-align: center;
}

/* 完成页面 */
.complete-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: #FFFFFF;
  border-radius: 24rpx;
  box-shadow: 0 4rpx 24rpx rgba(0, 0, 0, 0.06);
  padding: 60rpx 40rpx;
}

/* 结果区域 */
.result-section {
  padding: 24rpx;
  background: #F9FAFB;
  border-radius: 16rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.04);
}

.result-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 16rpx;
}

.result-icon-correct {
  font-size: 40rpx;
  color: #10B981;
  font-weight: bold;
}

.result-icon-wrong {
  font-size: 40rpx;
  color: #EF4444;
  font-weight: bold;
}

.result-text-correct {
  font-size: 30rpx;
  font-weight: bold;
  color: #10B981;
}

.result-text-wrong {
  font-size: 30rpx;
  font-weight: bold;
  color: #EF4444;
}

.result-answer {
  font-size: 26rpx;
  color: #10B981;
  display: block;
  margin-bottom: 16rpx;
}

.result-explanation-box {
  margin-top: 12rpx;
}

.result-explanation-text {
  font-size: 26rpx;
  color: #6B7280;
  line-height: 1.6;
  white-space: pre-line;
}

.report-error-btn {
  margin-top: 16rpx;
  padding: 12rpx 24rpx;
  background: #FEF3C7;
  border: 1rpx solid #F59E0B;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.report-error-text {
  font-size: 24rpx;
  color: #92400E;
}

.test-actions {
  margin-top: 24rpx;
}



.complete-icon-area {
  text-align: center;
  margin-bottom: 24rpx;
}

.complete-emoji {
  font-size: 100rpx;
}

.complete-title {
  font-size: 40rpx;
  font-weight: bold;
  color: #1F2937;
  display: block;
  text-align: center;
  margin-bottom: 48rpx;
}

.complete-stats {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 48rpx;
  background: #F9FAFB;
  border-radius: 16rpx;
  padding: 32rpx 16rpx;
}

.stat-item {
  flex: 1;
  text-align: center;
}

.stat-value {
  font-size: 48rpx;
  font-weight: bold;
  color: #C41E3A;
  display: block;
}

.stat-label {
  font-size: 24rpx;
  color: #6B7280;
  margin-top: 8rpx;
  display: block;
}

.stat-divider {
  width: 2rpx;
  height: 60rpx;
  background: #E5E7EB;
}

.complete-actions {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}
</style>
