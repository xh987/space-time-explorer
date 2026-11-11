<template>
  <view class="game" :class="{ 'has-result': showResult }">
    <!-- 加载状态 -->
    <view v-if="loading" class="loading-section">
      <text class="loading-text">加载题库中...</text>
    </view>

    <template v-else>
      <!-- 导航栏组件 -->
      <NavBar :title="gameTitle" @back="goBack" />

      <!-- 占位元素，防止内容被导航栏遮挡 -->
      <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

      <!-- 剧情引子：本课第 1 关展示，题目已加载但先显示卡片，可跳过 -->
      <view v-if="showStoryOpen" class="story-overlay">
        <view class="story-card">
          <text class="story-label">📖 剧情引子</text>
          <text class="story-chapter">{{ chapter }}</text>
          <text class="story-text">{{ storyOpenText }}</text>
          <view class="story-actions">
            <button class="story-start-btn" @tap="dismissStoryOpen">开始答题</button>
            <text class="story-skip-btn" @tap="dismissStoryOpen">跳过</text>
          </view>
        </view>
      </view>

      <!-- 0 题兜底：统一空态，杜绝 1/0 白屏 -->
      <view v-if="questions.length === 0" class="empty-wrap">
        <EmptyState
          image="/static/art/empty/no-questions.webp"
          emoji="📭"
          title="本关暂无题目"
          desc="该关题库尚未覆盖，请返回选择其他关卡"
          action-text="返回"
          @action="goBack"
        />
      </view>

      <!-- 进度条 -->
      <view v-if="questions.length > 0" class="progress-section">
        <view class="progress-bar">
          <view class="progress-fill" :style="{ width: progress + '%' }"></view>
        </view>
        <text class="progress-text">{{ currentIndex + 1 }} / {{ questions.length }}</text>
      </view>

      <!-- Boss 关错题注入提示：只给数量，不给题目/答案 -->
      <view v-if="gameMode === 'level' && bossInjectCount > 0" class="boss-tip">
        <text class="boss-tip-text">🎯 本关已注入 {{ bossInjectCount }} 道你的错题</text>
      </view>

      <!-- 限时倒计时 -->
      <view v-if="gameMode === 'speed' && questions.length > 0" class="timer-section">
        <view class="timer-bar" :class="{ warning: timeRemaining <= TIMER_WARNING_THRESHOLD, danger: timeRemaining <= TIMER_DANGER_THRESHOLD }">
          <view class="timer-fill" :style="{ width: (timeRemaining / timeLimit * 100) + '%' }"></view>
        </view>
        <view class="timer-text" :class="{ warning: timeRemaining <= TIMER_WARNING_THRESHOLD, danger: timeRemaining <= TIMER_DANGER_THRESHOLD }">
          <view class="app-icon icon-timer timer-icon"></view>
          <text class="timer-value">{{ timeRemaining }}s</text>
        </view>
      </view>

      <!-- 连击显示 -->
      <ComboDisplay :combo="combo" />

      <!-- 连击里程碑特效 -->
      <view v-if="showComboMilestone" class="combo-milestone">
        <view class="milestone-content">
          <text class="milestone-emoji">{{ milestoneEmoji }}</text>
          <text class="milestone-text">{{ milestoneText }}</text>
          <text class="milestone-combo">{{ combo }} 连击!</text>
        </view>
      </view>

      <!-- 得分飘字 -->
      <view v-if="showScoreFloat" class="score-float">
        +{{ scoreGain }}
      </view>

      <!-- 题目区域：答题后保留题目与选项，仅禁用点击 -->
      <view class="question-section" v-if="currentQuestion">
        <view class="question-meta">
          <text class="question-type" :class="currentQuestion.type">{{ typeLabel }}</text>
          <text v-if="currentQuestion.difficulty" class="question-difficulty" :class="'diff-' + currentQuestion.difficulty">
            {{ difficultyLabel }}
          </text>
        </view>
        <view class="question-content">
          <text>{{ currentQuestion.content }}</text>
        </view>

        <!-- 题目配图（读图题）：点击全屏放大；加载失败时显示占位，题干仍可作答 -->
        <view v-if="questionImageUrl" class="question-figure">
          <image
            v-if="!imageLoadFailed"
            class="question-image"
            :src="questionImageUrl"
            :mode="currentQuestion.imageWidth ? 'aspectFit' : 'widthFix'"
            :style="questionImageStyle"
            @tap="previewQuestionImage"
            @error="handleImageError"
          />
          <text v-if="!imageLoadFailed" class="figure-zoom" @tap="previewQuestionImage">⤢ 放大</text>
          <view v-else class="image-error-placeholder">
            <text class="image-error-icon">🖼️</text>
            <text class="image-error-text">配图加载失败</text>
          </view>
          <text v-if="!imageLoadFailed" class="figure-hint">图内文字较小，点击图片可全屏放大查看</text>
        </view>

        <!-- 选择题选项 -->
        <view v-if="currentQuestion.type === 'choice'" class="options">
          <view
            v-for="(option, index) in currentQuestion.options"
            :key="index"
            class="option-item"
            :class="{
              'selected': selectedOption === index && !showResult,
              'correct': showResult && index === currentQuestion.answer,
              'wrong': showResult && selectedOption === index && index !== currentQuestion.answer,
              'dim': showResult && index !== currentQuestion.answer && selectedOption !== index
            }"
            @tap="selectOption(index)"
          >
            <text class="option-label">{{ ['A', 'B', 'C', 'D'][index] }}</text>
            <text class="option-text">{{ option }}</text>
            <text v-if="showResult && index === currentQuestion.answer" class="option-icon correct-icon">✓</text>
            <text v-if="showResult && selectedOption === index && index !== currentQuestion.answer" class="option-icon wrong-icon">✗</text>
          </view>
        </view>

        <!-- 判断题 -->
        <view v-else-if="currentQuestion.type === 'judge'" class="judge-section">
          <view
            class="judge-option"
            :class="{
              'selected': selectedOption === 0 && !showResult,
              'correct': showResult && currentQuestion.answer === true,
              'wrong': showResult && selectedOption === 0 && currentQuestion.answer === false,
              'dim': showResult && selectedOption !== 0 && currentQuestion.answer !== true
            }"
            @tap="selectOption(0)"
          >
            <text class="judge-icon">✅</text>
            <text>正确</text>
            <text v-if="showResult && currentQuestion.answer === true" class="judge-state correct">✓</text>
            <text v-if="showResult && selectedOption === 0 && currentQuestion.answer === false" class="judge-state wrong">✗</text>
          </view>
          <view
            class="judge-option"
            :class="{
              'selected': selectedOption === 1 && !showResult,
              'correct': showResult && currentQuestion.answer === false,
              'wrong': showResult && selectedOption === 1 && currentQuestion.answer === true,
              'dim': showResult && selectedOption !== 1 && currentQuestion.answer !== false
            }"
            @tap="selectOption(1)"
          >
            <text class="judge-icon">❌</text>
            <text>错误</text>
            <text v-if="showResult && currentQuestion.answer === false" class="judge-state correct">✓</text>
            <text v-if="showResult && selectedOption === 1 && currentQuestion.answer === true" class="judge-state wrong">✗</text>
          </view>
        </view>

        <!-- 填空题 -->
        <view v-else-if="currentQuestion.type === 'fill'" class="fill-section">
          <input
            v-model="fillAnswer"
            class="fill-input"
            placeholder="请输入答案"
            :disabled="showResult"
            @confirm="checkFillAnswer"
          />
          <button v-if="!showResult" class="submit-btn" @tap="checkFillAnswer">提交</button>
        </view>
      </view>

      <!-- 结果反馈：解析位于选项下方 -->
      <view v-if="showResult" class="result-section">
        <view class="result-line">
          <text class="result-mark" :class="{ correct: isCorrect, wrong: !isCorrect }">{{ isCorrect ? '✓' : '✗' }}</text>
          <text class="result-text" :class="{ correct: isCorrect, wrong: !isCorrect }">
            {{ isCorrect ? '回答正确！' : '回答错误' }}
          </text>
        </view>
        <view v-if="!isCorrect" class="correct-answer">
          正确答案: {{ getCorrectAnswerText() }}
        </view>
        <view class="explanation" v-if="currentQuestion.explanation">
          <text class="explanation-title">📖 解析</text>
          <text class="explanation-content">{{ currentQuestion.explanation }}</text>
        </view>
      </view>

      <!-- 底部固定操作区 -->
      <view v-if="showResult" class="answer-footer">
        <button class="next-btn" @tap="nextQuestion">
          {{ isLastQuestion ? '查看结果' : '下一题' }}
        </button>
        <view class="report-error-btn" @tap="reportQuestionError">
          <text class="report-error-text">报告此题有误</text>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { onLoad, onUnload, onHide, onShow } from '@dcloudio/uni-app'
import { isSubjectVisible, SUBJECT_UNAVAILABLE_TIP } from '../../utils/subjectVisibility'
import { buildChapterTag } from '../../utils/levelUtils'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { loadAllQuestions, loadQuestionsBySubject, loadQuestionsByVolume, filterQuestions, getLevelQuestions, typeNames, difficultyNames, calculateStars, filterUnlockedQuestions, parseLevelId, buildLevelId } from '../quizKit/questionLoader'
import { getLoaderVolume } from '../quizKit/quizPrefetch'
import { getDailyQuizState, ensureDailyQuestionIds, saveDailyProgress, completeDailyQuiz, DAILY_QUIZ_MIX } from '../../utils/dailyQuiz'
import { buildScopedPools, getChapterVolume } from '../../utils/learnedScope'
import { getStoryIntro, loadStoryBook } from '../../utils/storyIntro'
import { getImageUrl } from '../../utils/questionConfig'
import { calculateComboBonus, calculateScore } from '../../utils/scoreUtils'
import { BASE_POINTS, ANIMATION_DURATION, TIMER_WARNING_THRESHOLD, TIMER_DANGER_THRESHOLD } from '../../utils/constants'
import { useNavBar } from '../../composables/useNavBar'
import NavBar from '../../components/NavBar.vue'
import ComboDisplay from '../../components/ComboDisplay.vue'
import EmptyState from '../../components/EmptyState.vue'
import {
  getChallengeQuestions,
  getChallengeKey,
  calculateChallengeStars,
  CHALLENGE_MIN_QUESTIONS
} from '../../utils/challengeConfig'
import { isDifficultyWeightedStarsEnabled, calculateDifficultyStars } from '../../utils/difficultyPlayConfig'

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

const store = useGameStore()
const userStore = useUserStore()

// 关卡星级：加权星级独立开关关闭时严格沿用原正确率口径；
// 只有该开关打开才走难度加权，通关门槛（>=1 星）始终为未加权正确率 50%，解锁链不变。
const resolveLevelStars = (total) => {
  if (!isDifficultyWeightedStarsEnabled()) return calculateStars(store.correctCount, total)
  return calculateDifficultyStars(store.answers, store.correctCount, total)
}

const loading = ref(true)
const questions = ref([])
const currentIndex = ref(0)
const selectedOption = ref(null)
const showResult = ref(false)
// 防止「下一题」被连点重复前进/重复结算：每次提交新答案前保持锁定
const actionInFlight = ref(false)
// 配图加载失败时切换为占位，不再展示破图
const imageLoadFailed = ref(false)
const isCorrect = ref(false)
// 本地 combo 用于 UI 动画（里程碑特效），store.combo 用于持久化
const combo = ref(0)
const showScoreFloat = ref(false)
const scoreGain = ref(0)
const showComboMilestone = ref(false)
const milestoneText = ref('')
const milestoneEmoji = ref('')
const timeLimit = ref(0)
const timeRemaining = ref(0)
const timerInterval = ref(null)
// 速通倒计时是否因切后台而暂停：暂停期间不回前台不扣时间
const timerPaused = ref(false)
const gameMode = ref('random')
const questionStartTime = ref(Date.now())
const fillAnswer = ref('')

// 剧情引子（本课第 1 关）：每次进入都显示，跳过只关闭卡片
const showStoryOpen = ref(false)
const bossInjectCount = ref(0)
const storyOpenText = ref('')
const dismissStoryOpen = () => {
  showStoryOpen.value = false
}

const comboLevels = [
  { min: 5, text: '太棒了!', emoji: '🔥', class: 'combo-fire' },
  { min: 10, text: '不可思议!', emoji: '⚡', class: 'combo-lightning' },
  { min: 15, text: '神级连击!', emoji: '👑', class: 'combo-crown' },
  { min: 20, text: '传说!', emoji: '🌟', class: 'combo-legend' }
]

const gameTitle = computed(() => {
  const total = questions.value.length
  const count = total > 0 ? ` ${currentIndex.value + 1}/${total}` : ''
  if (gameMode.value === 'speed') return `限时挑战${count}`
  if (gameMode.value === 'level') return `关卡挑战${count}`
  if (gameMode.value === 'daily') return `每日挑战${count}`
  if (gameMode.value === 'wrong') return `错题重练${count}`
  return `答题${count}`
})

const currentQuestion = computed(() => questions.value[currentIndex.value])

const progress = computed(() => {
  if (questions.value.length === 0) return 0
  return Math.round((currentIndex.value / questions.value.length) * 100)
})

const isLastQuestion = computed(() => currentIndex.value === questions.value.length - 1)

const typeLabel = computed(() => {
  if (!currentQuestion.value) return ''
  return typeNames[currentQuestion.value.type] || currentQuestion.value.type
})

const difficultyLabel = computed(() => {
  if (!currentQuestion.value) return ''
  return difficultyNames[currentQuestion.value.difficulty] || ''
})

// 配图宽度按答题区可用宽度计算，桌面端最多 720px
const figureMaxWidth = (() => {
  try {
    const w = uni.getSystemInfoSync().windowWidth || 375
    return Math.min(w - 40, 720)
  } catch (e) {
    return 343
  }
})()

const questionImageUrl = computed(() => {
  const q = currentQuestion.value
  return q && q.image ? getImageUrl(q.image) : ''
})

// 有宽高时提前占位，避免图片加载完成后把选项顶下去
const questionImageStyle = computed(() => {
  const q = currentQuestion.value
  if (!q || !q.imageWidth || !q.imageHeight) return {}
  const h = Math.round(figureMaxWidth * q.imageHeight / q.imageWidth)
  return { width: '100%', height: h + 'px' }
})

const previewQuestionImage = () => {
  if (!questionImageUrl.value || imageLoadFailed.value) return
  uni.previewImage({
    urls: [questionImageUrl.value],
    current: questionImageUrl.value
  })
}

const handleImageError = () => {
  imageLoadFailed.value = true
}

// 解析自动滚动：只在解析卡被底栏挡住时滚一次，已在视野内则不滚，避免每题都晃
let autoScrolledIndex = -1
const maybeScrollToExplanation = () => {
  if (autoScrolledIndex === currentIndex.value) return
  autoScrolledIndex = currentIndex.value
  nextTick(() => {
    setTimeout(() => {
      // #ifdef H5
      const exp = document.querySelector('.explanation')
      const content = document.querySelector('.explanation-content')
      const footer = document.querySelector('.answer-footer')
      if (!exp || !footer) return
      const contentTop = content ? content.getBoundingClientRect().top : exp.getBoundingClientRect().top
      const visibleBottom = footer.getBoundingClientRect().top
      // 只把正文首行送到底栏上沿之上：被挡多少滚多少，另留 16px 余量
      const blocked = contentTop + 26 - visibleBottom
      if (contentTop <= 0 || blocked <= 0) return
      const currentScroll = window.scrollY || 0
      const targetScroll = Math.round(currentScroll + blocked + 16)
      if (targetScroll <= currentScroll) return
      window.scrollTo({ top: targetScroll, behavior: 'smooth' })
      // #endif
      // #ifndef H5
      uni.createSelectorQuery()
        .select('.explanation').boundingClientRect()
        .select('.explanation-content').boundingClientRect()
        .select('.answer-footer').boundingClientRect()
        .selectViewport().scrollOffset()
        .exec((res) => {
          const exp = res && res[0]
          const content = res && res[1]
          const footer = res && res[2]
          const viewport = res && res[3]
          if (!exp || !footer || !viewport) return
          const contentTop = content ? content.top : exp.top
          const blocked = contentTop + 26 - footer.top
          if (contentTop <= 0 || blocked <= 0) return
          const currentScroll = viewport.scrollTop || 0
          const targetScroll = Math.round(currentScroll + blocked + 16)
          if (targetScroll <= currentScroll) return
          uni.pageScrollTo({ scrollTop: targetScroll, duration: 260 })
        })
      // #endif
    }, 160)
  })
}

const selectOption = (index) => {
  if (showResult.value) return
  // 重新作答：放行「下一题」，保证一题只推进一次
  actionInFlight.value = false
  selectedOption.value = index
  checkAnswer()
}

const checkAnswer = () => {
  const question = currentQuestion.value
  let userAns = null

  if (question.type === 'judge') {
    isCorrect.value = (selectedOption.value === 0 && question.answer === true) ||
                       (selectedOption.value === 1 && question.answer === false)
    userAns = selectedOption.value === 0 ? true : false
  } else {
    isCorrect.value = selectedOption.value === question.answer
    userAns = selectedOption.value
  }

  showResult.value = true
  const timeSpent = Math.round((Date.now() - questionStartTime.value) / 1000)
  if (gameMode.value === 'wrong') {
    store.recordWrongReplayAnswer(isCorrect.value, timeSpent, question, userAns)
  } else if (gameMode.value === 'daily') {
    // 每日一题走主循环同一套答题函数：写入答题历史/统计/错题本，结算页才能正常发奖
    store.answerQuestion(isCorrect.value, timeSpent, question, userAns)
    saveDailyProgress(store.getTodayStr(), userStore.userId, currentIndex.value + 1, store.correctCount)
  } else if (gameMode.value === 'challenge') {
    // 挑战关独立口径：不进错题本、不计入用户累计答题统计
    store.recordChallengeAnswer(isCorrect.value, timeSpent, question, userAns)
  } else {
    store.answerQuestion(isCorrect.value, timeSpent, question, userAns)
  }

  if (isCorrect.value) {
    combo.value++
    const comboBonus = calculateComboBonus(combo.value)
    scoreGain.value = calculateScore(combo.value, question.difficulty)
    showScoreFloat.value = true
    setTimeout(() => { showScoreFloat.value = false }, ANIMATION_DURATION.SCORE_FLOAT)

    // 检查连击里程碑
    const milestone = comboLevels.find(l => combo.value === l.min)
    if (milestone) {
      milestoneText.value = milestone.text
      milestoneEmoji.value = milestone.emoji
      showComboMilestone.value = true
      setTimeout(() => { showComboMilestone.value = false }, ANIMATION_DURATION.COMBO_MILESTONE)
    }
  } else {
    combo.value = 0
  }
  maybeScrollToExplanation()
}

const checkFillAnswer = () => {
  // 提交按钮与键盘确认可能先后触发，只允许计分一次
  if (showResult.value) return
  actionInFlight.value = false
  const question = currentQuestion.value
  const userAns = fillAnswer.value.trim()
  const correctAnswers = Array.isArray(question.answer) ? question.answer : [String(question.answer)]
  isCorrect.value = correctAnswers.some(ans => String(ans).trim() === userAns)
  showResult.value = true
  const timeSpent = Math.round((Date.now() - questionStartTime.value) / 1000)
  if (gameMode.value === 'wrong') {
    store.recordWrongReplayAnswer(isCorrect.value, timeSpent, question, userAns)
  } else if (gameMode.value === 'daily') {
    // 每日一题走主循环同一套答题函数：写入答题历史/统计/错题本，结算页才能正常发奖
    store.answerQuestion(isCorrect.value, timeSpent, question, userAns)
    saveDailyProgress(store.getTodayStr(), userStore.userId, currentIndex.value + 1, store.correctCount)
  } else if (gameMode.value === 'challenge') {
    // 挑战关独立口径：不进错题本、不计入用户累计答题统计
    store.recordChallengeAnswer(isCorrect.value, timeSpent, question, userAns)
  } else {
    store.answerQuestion(isCorrect.value, timeSpent, question, userAns)
  }

  if (isCorrect.value) {
    combo.value++
    const comboBonus = calculateComboBonus(combo.value)
    scoreGain.value = BASE_POINTS + comboBonus
    showScoreFloat.value = true
    setTimeout(() => { showScoreFloat.value = false }, ANIMATION_DURATION.SCORE_FLOAT)

    // 检查连击里程碑
    const milestone = comboLevels.find(l => combo.value === l.min)
    if (milestone) {
      milestoneText.value = milestone.text
      milestoneEmoji.value = milestone.emoji
      showComboMilestone.value = true
      setTimeout(() => { showComboMilestone.value = false }, ANIMATION_DURATION.COMBO_MILESTONE)
    }
  } else {
    combo.value = 0
  }
  maybeScrollToExplanation()
}

const getCorrectAnswerText = () => {
  const question = currentQuestion.value
  if (question.type === 'choice') return question.options[question.answer]
  else if (question.type === 'fill') return Array.isArray(question.answer) ? question.answer.join(' / ') : question.answer
  else if (question.type === 'judge') return question.answer ? '正确' : '错误'
  return ''
}

const reportQuestionError = () => {
  const q = currentQuestion.value
  if (!q) {
    uni.showToast({ title: '当前无题目', icon: 'none' })
    return
  }
  const reports = []
  try {
    const stored = uni.getStorageSync('question_error_reports')
    if (stored) reports.push(...JSON.parse(stored))
  } catch (e) {}

  const report = {
    time: new Date().toLocaleString(),
    source: '闯关答题',
    quizId: q.id || '',
    bookId: subject.value || '',
    chapter: chapter.value || '',
    question: q.content || '',
    options: q.options || [],
    correctIndex: q.answer,
    correctAnswer: getCorrectAnswerText(),
    explanation: q.explanation || '',
    userSelected: selectedOption.value,
    issue: '',
    timestamp: Date.now()
  }

  uni.showActionSheet({
    itemList: ['选项有重复', '正确答案有误', '题目表述不清', '解析有误', '其他问题'],
    success: (res) => {
      const issues = ['选项有重复', '正确答案有误', '题目表述不清', '解析有误', '其他问题']
      report.issue = issues[res.tapIndex]
      reports.push(report)
      uni.setStorageSync('question_error_reports', JSON.stringify(reports))
      uni.showToast({ title: '已记录，感谢反馈', icon: 'success' })
    }
  })
}

// 每日一题连签奖励：里程碑按天发放；超过 14 天后不再归零，
// 每满 7 天给一次大额奖励，其余每天给基础奖励，保证连签不断档。
const DAILY_STREAK_COINS = { 3: 30, 7: 100, 14: 200 }
const DAILY_STREAK_BONUS_COINS = 100
const DAILY_STREAK_DAILY_COINS = 10
const DAILY_STREAK_ACHIEVEMENTS = { 3: 'streak_3', 7: 'persistence' }

function getDailyStreakCoins(streakDays) {
  const days = Number(streakDays) || 0
  if (DAILY_STREAK_COINS[days]) return DAILY_STREAK_COINS[days]
  if (days > 14) return days % 7 === 0 ? DAILY_STREAK_BONUS_COINS : DAILY_STREAK_DAILY_COINS
  return 0
}

function grantDailyStreakRewards(streakDays) {
  const coins = getDailyStreakCoins(streakDays)
  if (coins > 0) userStore.addCoins(coins)
  const achievementId = DAILY_STREAK_ACHIEVEMENTS[streakDays]
  if (achievementId && !store.achievements.includes(achievementId)) {
    store.achievements.push(achievementId)
    store.saveToStorage()
  }
  return coins > 0 ? '+' + coins + ' 金币' : ''
}

// 章节三关首次全通：同时兑现“地图点亮”和“图鉴收录”奖励，按 levelProgress 派生，不新增字段
const CHAPTER_CLEAR_COINS = 30
const ATLAS_COLLECT_COINS = 20

function getChapterLevelIds(levelIdValue) {
  const parsed = levelIdValue ? parseLevelId(levelIdValue) : null
  if (!parsed) return []
  return [1, 2, 3].map(n => buildLevelId(parsed.chapter, n, parsed.subjectId))
}

function isChapterClearedByStars(levelIds) {
  return levelIds.length > 0 && levelIds.every(id => ((store.levelProgress[id] || {}).stars || 0) >= 1)
}

const nextQuestion = () => {
  // 连点保护：结算跳转前同样生效，避免重复计星/重复跳页
  if (actionInFlight.value) return
  actionInFlight.value = true
  if (isLastQuestion.value) {
    // 每日一题：独立连签状态照旧落盘，随后进入正常结算链路（金币/经验由结果页发放）
    if (gameMode.value === 'daily') {
      if (timerInterval.value) {
        clearInterval(timerInterval.value)
        timerInterval.value = null
      }
      const dailyTotal = questions.value.length
      const dailyState = completeDailyQuiz(store.getTodayStr(), userStore.userId, dailyTotal, store.correctCount)
      grantDailyStreakRewards(dailyState.streakDays)
      const dailyParams = []
      dailyParams.push('mode=daily')
      dailyParams.push('correct=' + store.correctCount)
      dailyParams.push('total=' + dailyTotal)
      dailyParams.push('score=' + store.score)
      uni.redirectTo({
        url: '/packageQuiz/result/result?' + dailyParams.join('&'),
        fail: () => uni.navigateBack()
      })
      return
    }
    if (timerInterval.value) {
      clearInterval(timerInterval.value)
      timerInterval.value = null
    }
    let levelResultStars = null
    if ((gameMode.value === 'level' || gameMode.value === 'speed') && levelId.value) {
      const total = questions.value.length
      const stars = resolveLevelStars(total)
      levelResultStars = stars
      const chapterIds = getChapterLevelIds(levelId.value)
      const chapterWasCleared = isChapterClearedByStars(chapterIds)
      store.completeLevel(levelId.value.replace('-speed', ''), stars, store.score, store.correctCount, store.maxCombo)
      if (!chapterWasCleared && isChapterClearedByStars(chapterIds)) {
        userStore.addCoins(CHAPTER_CLEAR_COINS + ATLAS_COLLECT_COINS)
        uni.showToast({
          title: '章节点亮 +' + CHAPTER_CLEAR_COINS + ' · 图鉴收录 +' + ATLAS_COLLECT_COINS + ' 金币',
          icon: 'none'
        })
      }
    }
    // 挑战关：只记录自身最佳星级，不写关卡进度、不写星级到 levelProgress、不解锁
    const challengeStars = gameMode.value === 'challenge'
      ? calculateChallengeStars(store.correctCount, questions.value.length)
      : null
    if (challengeStars !== null) {
      store.setChallengeStars(getChallengeKey(subject.value, chapter.value), challengeStars)
      // 挑战已结算：清掉续答快照，下次挑战从第 1 题开始
      store.clearLevelSession(store.currentLevelId)
    }
    const params = []
    const starsForResult = challengeStars !== null ? challengeStars : levelResultStars
    if (starsForResult !== null) params.push('stars=' + starsForResult)
    params.push('mode=' + gameMode.value)
    if (levelId.value) params.push('levelId=' + levelId.value)
    if (chapter.value) params.push('chapter=' + encodeURIComponent(chapter.value))
    params.push('subject=' + subject.value)
    if (volume.value) params.push('volume=' + volume.value)
    params.push('correct=' + store.correctCount)
    params.push('total=' + questions.value.length)
    params.push('score=' + store.score)
    // 判断是否是boss关卡（第3关）
    const isBossLevel = levelId.value && (parseLevelId(levelId.value).level === 3)
    if (isBossLevel) params.push('isBoss=1')
    uni.redirectTo({ url: '/packageQuiz/result/result?' + params.join('&') })
  } else {
    currentIndex.value++
    store.currentQuestionIndex = currentIndex.value
    // 记录当前进度，退出后可从下一道未答题继续
    store.saveLevelSession()
    selectedOption.value = null
    fillAnswer.value = ''
    showResult.value = false
    isCorrect.value = false
    imageLoadFailed.value = false
    questionStartTime.value = Date.now()
  }
}

// 关卡进度落盘：页内返回、切后台、直接关闭时都写入，保证地图能显示「未完成」且可续答
const persistLevelProgress = () => {
  if (gameMode.value !== 'level' || !levelId.value) return
  // 未作答不写关卡进度：只进关再退出不应产生 levelProgress / 续答快照
  if (!store.answers.length) return
  // 已答完（含已跳转结算）不再重建快照，避免完成关被误标为进行中
  if (store.answers.length >= questions.value.length) return
  store.currentQuestionIndex = currentIndex.value
  store.saveLevelProgress()
  // 保存完整续答快照（题目、分数、连击），重进可继续
  store.saveLevelSession()
  // 同时保存得分、连击等状态到关卡进度
  store.updateLevelProgress(levelId.value, {
    score: store.score,
    correctCount: store.correctCount,
    combo: store.combo,
    maxCombo: store.maxCombo
  })
}

const goBack = () => {
  if (timerInterval.value) clearInterval(timerInterval.value)
  persistModeSession()
  store.resetGame()
  uni.navigateBack({
    // 深链直进时没有上一页，回退到本关所属地图，避免空态「返回」点了没反应
    fail: () => {
      const params = []
      if (subject.value) params.push('subject=' + subject.value)
      if (volume.value) params.push('volume=' + volume.value)
      if (levelId.value) params.push('highlight=' + levelId.value)
      uni.redirectTo({ url: '/packageQuiz/adventure-map/adventure-map?' + params.join('&') })
    }
  })
}

// 页面参数
const levelId = ref(null)
const chapter = ref('')
const subject = ref('history')
const volume = ref('')

// ==================== 速通计时（切后台暂停） ====================
const finishSpeedByTimeout = () => {
  if (levelId.value) {
    const total = questions.value.length
    const stars = resolveLevelStars(total)
    store.completeLevel(levelId.value, stars, store.score)
  }
  const params = ['mode=speed']
  if (levelId.value) params.push('levelId=' + levelId.value)
  if (chapter.value) params.push('chapter=' + encodeURIComponent(chapter.value))
  params.push('subject=' + subject.value)
  if (volume.value) params.push('volume=' + volume.value)
  params.push('correct=' + store.correctCount)
  params.push('total=' + questions.value.length)
  params.push('score=' + store.score)
  const isBossLevel = levelId.value && (parseLevelId(levelId.value).level === 3)
  if (isBossLevel) params.push('isBoss=1')
  uni.redirectTo({ url: '/packageQuiz/result/result?' + params.join('&') })
}

const startSpeedCountdown = () => {
  if (gameMode.value !== 'speed' || timeLimit.value <= 0) return
  if (timerInterval.value) clearInterval(timerInterval.value)
  timerPaused.value = false
  timerInterval.value = setInterval(() => {
    timeRemaining.value--
    if (timeRemaining.value <= 0) {
      clearInterval(timerInterval.value)
      timerInterval.value = null
      finishSpeedByTimeout()
    }
  }, 1000)
}

// 切后台暂停：清掉定时器后不再扣秒
const pauseSpeedCountdown = () => {
  if (gameMode.value !== 'speed' || !timerInterval.value) return
  clearInterval(timerInterval.value)
  timerInterval.value = null
  timerPaused.value = true
}

const resumeSpeedCountdown = () => {
  if (gameMode.value !== 'speed' || !timerPaused.value) return
  if (timeRemaining.value <= 0) return
  startSpeedCountdown()
}

// H5 下浏览器切后台/回前台也走同一套暂停恢复
const handleVisibilityChange = () => {
  if (gameMode.value !== 'speed') return
  if (typeof document !== 'undefined' && document.hidden) pauseSpeedCountdown()
  else resumeSpeedCountdown()
}

// 速通/挑战续答落盘；普通关仍走 persistLevelProgress，行为不变
const persistModeSession = () => {
  if (gameMode.value === 'level') {
    persistLevelProgress()
    return
  }
  if ((gameMode.value === 'speed' || gameMode.value === 'challenge') && store.currentLevelId) {
    if (store.answers.length >= questions.value.length) return
    store.currentQuestionIndex = currentIndex.value
    store.saveLevelSession()
  }
}

// 用于保存 onLoad 中解析的参数，供 onMounted 使用
const pageOptions = ref({})
const blockedBySubject = ref(false)
// 深链章节参数与 levelId 不一致且已回落本课第 1 关
const levelLinkCorrected = ref(false)

// 开关关闭的学科：明确提示并回退到选科页，避免白屏
const blockClosedSubject = () => {
  blockedBySubject.value = true
  const back = () => uni.redirectTo({ url: '/packageQuiz/volume-select/volume-select' })
  uni.showModal({
    title: '该学科暂未开放',
    content: SUBJECT_UNAVAILABLE_TIP,
    showCancel: false,
    success: back,
    fail: back
  })
}

onLoad((options) => {
  pageOptions.value = options || {}
  const requestedSubject = options?.subject || 'history'

  if (!isSubjectVisible(requestedSubject)) {
    blockClosedSubject()
    return
  }

  const mode = options?.mode || 'random'
  gameMode.value = mode
  chapter.value = decodeURIComponent(options?.chapter || '')
  levelId.value = options?.levelId || null
  subject.value = requestedSubject
  volume.value = options?.volume || ''

  // 深链兜底：levelId 为准校正学科与章节；chapter 与关卡不一致时回到该课第 1 关
  const parsedLevel = levelId.value ? parseLevelId(levelId.value) : null
  if (parsedLevel) {
    if (!isSubjectVisible(parsedLevel.subjectId)) {
      blockClosedSubject()
      return
    }
    subject.value = parsedLevel.subjectId
    const expectedChapter = buildChapterTag(parsedLevel.chapter, parsedLevel.subjectId)
    if (!chapter.value) {
      chapter.value = expectedChapter
    } else if (chapter.value !== expectedChapter) {
      chapter.value = expectedChapter
      // 普通关卡统一回到本课第 1 关；速通保留原关卡号，只校正章节
      if (mode === 'level') {
        levelId.value = buildLevelId(parsedLevel.chapter, 1, parsedLevel.subjectId)
        levelLinkCorrected.value = true
      }
      uni.showToast({ title: '章节参数不一致，已按关卡所属课程校正', icon: 'none' })
    }
  }
})

onMounted(async () => {
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange)
  }
  if (blockedBySubject.value) return
  const options = pageOptions.value
  const mode = gameMode.value
  const ch = chapter.value
  // 难度与自适应当前未启用：没有任何页面入口会传入 difficulty 或 adaptive 参数
  const difficulty = options.difficulty ? parseInt(options.difficulty) : null
  const type = options.type || ''
  const count = options.count ? parseInt(options.count) : 10
  const isAdaptive = options.adaptive === '1'
  const unlockedOnly = options.unlockedOnly === '1'

  if (mode === 'challenge') {
    // 挑战关只取本册本课 difficulty >= 3 的题，不足 4 题则直接判定不适合
    const source = volume.value
      ? loadQuestionsByVolume(subject.value, volume.value)
      : Promise.resolve(store.questions || [])
    source.then(loaded => {
      const challengeQuestionsData = getChallengeQuestions(ch, loaded)
      if (challengeQuestionsData.length < CHALLENGE_MIN_QUESTIONS) {
        // 入口已按题量隐藏，这里静默退出，不弹提示
        loading.value = false
        setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
        return
      }
      // 挑战续答：与关卡同一套 levelSessions + questionIds 逐项比对，杀进程后可接着答
      store.startLevel('challenge:' + getChallengeKey(subject.value, ch), challengeQuestionsData)
      questions.value = [...challengeQuestionsData]
      currentIndex.value = Math.min(store.currentQuestionIndex, questions.value.length - 1)
      combo.value = store.combo
      loading.value = false
    })
  } else if (mode === 'wrong') {
    questions.value = store.getWrongReplayQuestions(ch, 10)
    if (questions.value.length === 0) {
      uni.showToast({ title: '暂无错题记录', icon: 'none' })
      setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
      return
    }
    loading.value = false
  } else if (mode === 'daily') {
    const today = store.getTodayStr()
    const dailyState = getDailyQuizState(today)
    if (dailyState.completed) {
      loading.value = false
      uni.showToast({ title: '今天已完成，明天再来', icon: 'none' })
      setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
      return
    }
    // 每日一题：加载全部学科池，抽题时按已学范围过滤并加权
    const dailySubjects = DAILY_QUIZ_MIX.map(item => item.subject)
    Promise.all(dailySubjects.map(id => loadQuestionsBySubject(id)))
      .then(lists => {
      const pools = {}
      dailySubjects.forEach((id, i) => { pools[id] = lists[i] })
      // 只从「已学范围」抽题；范围为空时由 learnedScope 回退到历史七上第 1 课
      const scoped = buildScopedPools(store, pools)
      const ids = ensureDailyQuestionIds(today, userStore.userId, scoped.pools, scoped.scopeKey)
      const byId = new Map()
      lists.forEach(list => {
        (list || []).forEach(q => {
          if (q && q.id && !byId.has(q.id)) byId.set(q.id, q)
        })
      })
      const dailyQuestions = ids.map(id => byId.get(id)).filter(Boolean)
      if (dailyQuestions.length === 0) {
        loading.value = false
        uni.showToast({ title: '题库加载失败', icon: 'none' })
        return
      }
      store.resetGame()
      store.startGame(dailyQuestions)
      questions.value = [...dailyQuestions]
      // 中途退出后从下一道未答题继续，今日题号与顺序不变
      const resumeIndex = Math.min(Math.max(dailyState.answeredCount, 0), dailyQuestions.length - 1)
      currentIndex.value = resumeIndex
      store.currentQuestionIndex = resumeIndex
      store.correctCount = Math.min(Math.max(dailyState.correctCount, 0), resumeIndex)
      store.score = 0
      loading.value = false
    }).catch(err => {
      console.error('[Daily] 题库加载失败:', err)
      loading.value = false
      uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
    })
  } else if (mode === 'level') {
    // 深链直进无地图预载，或章节参数被校正：只按关卡所属册重新载题，避免静默空态
    if (levelLinkCorrected.value || !Array.isArray(store.questions) || store.questions.length === 0) {
      const parsedForLoad = levelId.value ? parseLevelId(levelId.value) : null
      if (parsedForLoad) {
        // 章节号 → 册别（getChapterVolume），再按现有映射换算成题库册 key；只取这一册，不再整科拉取
        const volumeKey = getChapterVolume(parsedForLoad.subjectId, parsedForLoad.chapter) || volume.value
        const loaderVolume = getLoaderVolume(parsedForLoad.subjectId, volumeKey)
        const loaded = loaderVolume
          ? await loadQuestionsByVolume(parsedForLoad.subjectId, loaderVolume)
          : []
        const fallbackQuestions = loaded && loaded.length
          ? getLevelQuestions(levelId.value, loaded)
          : []
        if (fallbackQuestions.length > 0) {
          store.startLevel(levelId.value, fallbackQuestions)
        }
      }
    }
    questions.value = [...store.questions]
    // Boss 关错题注入提示：只统计题目数量，不暴露题目内容或答案
    const bossParsed = levelId.value ? parseLevelId(levelId.value) : null
    if (bossParsed && bossParsed.level === 3) {
      const wrongIds = new Set((store.wrongQuestions || []).map(q => q.id))
      bossInjectCount.value = questions.value.filter(q => wrongIds.has(q.id)).length
    }
    if (questions.value.length === 0) {
      loading.value = false
      return
    }
    // 续答：同步 store 中恢复的题号与连击
    currentIndex.value = Math.min(store.currentQuestionIndex, questions.value.length - 1)
    combo.value = store.combo
    // 末题已答但未进结算：直接结算，避免重答末题重复计分
    if (store.answers.length >= questions.value.length) {
      loading.value = false
      currentIndex.value = questions.value.length - 1
      nextQuestion()
      return
    }
    // 第 1 关先展示本课开场；引子按册懒取，取到前保持 loading，避免开场卡闪空
    const parsedLevel = levelId.value ? parseLevelId(levelId.value) : null
    if (parsedLevel && parsedLevel.level === 1) {
      await loadStoryBook(subject.value, volume.value)
      const intro = getStoryIntro(subject.value, volume.value, chapter.value)
      if (intro) {
        storyOpenText.value = intro.open
        showStoryOpen.value = true
      }
    }
    loading.value = false
  } else {
    // 限时挑战从冒险地图进入时，本关题目已由 startLevel 写入 store，直接复用，避免跨学科串题
    const useLevelSource = mode === 'speed' &&
      Array.isArray(store.questions) &&
      store.questions.length > 0 &&
      String(store.currentLevelId || '').endsWith('-speed')

    const questionSource = useLevelSource
      ? Promise.resolve(store.questions)
      : loadAllQuestions(subject.value)

    questionSource.then(loaded => {
      if (loaded.length === 0) {
        uni.showToast({ title: '题库加载失败', icon: 'none' })
        loading.value = false
        return
      }
      let baseQuestions = loaded
      if (!useLevelSource && unlockedOnly) {
        baseQuestions = filterUnlockedQuestions(loaded, store.unlockedLevels)
      }
      let targetDifficulty = difficulty
      if (isAdaptive) targetDifficulty = store.currentDifficulty

      if (useLevelSource) {
        questions.value = [...loaded]
        // startLevel 已按 levelSessions 恢复速通进度，不能再 startGame 清空
        currentIndex.value = Math.min(store.currentQuestionIndex, questions.value.length - 1)
        combo.value = store.combo
      } else {
        questions.value = filterQuestions(baseQuestions, {
          chapter: ch || undefined,
          difficulty: targetDifficulty || undefined,
          type: type || undefined,
          count: count,
          shuffle: true
        })
        store.startGame(questions.value, isAdaptive ? store.currentDifficulty : null)
      }
      loading.value = false

      // 限时模式
      if (mode === 'speed' && options.timeLimit) {
        timeLimit.value = parseInt(options.timeLimit)
        timeRemaining.value = timeLimit.value
        startSpeedCountdown()
      }
    }).catch(err => {
      console.error('[Game] 题库加载失败:', err)
      uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
      loading.value = false
    })
  }

  // 无论哪种模式，在题目加载完成后都重置 questionStartTime
  questionStartTime.value = Date.now()
})

onUnmounted(() => {
  if (timerInterval.value) clearInterval(timerInterval.value)
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
  }
})

onHide(() => {
  // 切后台/离开页面：速通暂停倒计时（后台不扣时间），速通/挑战同步落盘续答
  pauseSpeedCountdown()
  persistModeSession()
})

onShow(() => {
  resumeSpeedCountdown()
})

onUnload(() => {
  persistModeSession()
  if (timerInterval.value) {
    clearInterval(timerInterval.value)
    timerInterval.value = null
  }
})
</script>

<style lang="scss" scoped>
.game {
  min-height: 100vh;
  background: $c-bg;
}
.game.has-result { padding-bottom: 150px; }

.loading-section {
  display: flex; justify-content: center; align-items: center;
  min-height: 100vh; flex-direction: column; gap: $sp-16;
}
.loading-text { color: $c-gray-500; font-size: $fs-16; }

/* 0 题兜底 */
.empty-wrap { padding: 48px $sp-16; }

/* 进度条 */
.progress-section {
  padding: $sp-16; background: $c-white;
  display: flex; align-items: center; gap: $sp-12;
}
.progress-bar {
  flex: 1; height: 8px; background: $c-gray-200;
  border-radius: $r-6; overflow: hidden;
}
.progress-fill {
  height: 100%;
  background: $grad-brand;
  border-radius: $r-6; transition: width $motion-slow ease;
}
.progress-text { font-size: $fs-14; color: $c-gray-500; min-width: 50px; text-align: right; }

/* 连击里程碑：顶部横条，pointer-events 穿透，层级低于底部操作区 */
.combo-milestone {
  position: fixed;
  top: calc(var(--status-bar-height, 0px) + 52px);
  left: $sp-20; right: $sp-20;
  display: flex; align-items: center; justify-content: center;
  padding: 10px 16px;
  border-radius: $r-12;
  background: rgba(24, 24, 30, 0.9);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.18);
  pointer-events: none;
  z-index: 850;
  animation: milestone-drop 200ms ease-out;
}
.milestone-content { display: flex; align-items: center; gap: $sp-8; color: $c-white; animation: milestone-bounce 0.5s ease; }
.milestone-emoji { font-size: 24px; line-height: 1; animation: emoji-spin 0.6s ease; }
.milestone-text { font-size: $fs-16; font-weight: bold; }
.milestone-combo { font-size: $fs-14; color: $c-warning; }

@keyframes milestone-drop { 0% { transform: translateY(-12px); opacity: 0; } 100% { transform: translateY(0); opacity: 1; } }
@keyframes milestone-bounce { 0% { transform: scale(0.8); } 60% { transform: scale(1.04); } 100% { transform: scale(1); } }
@keyframes emoji-spin { 0% { transform: rotate(-90deg) scale(0.6); } 100% { transform: rotate(0) scale(1); } }

/* 得分飘字 */
.score-float {
  position: fixed; top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  font-size: 48px; font-weight: bold; color: $c-warning;
  text-shadow: 0 0 20px rgba(245, 158, 11, 0.5);
  pointer-events: none; z-index: 1000;
  animation: scoreFloatAnim 1s ease forwards;
}
@keyframes scoreFloatAnim {
  0% { transform: translate(-50%, -50%) scale(0.5); opacity: 1; }
  100% { transform: translate(-50%, calc(-50% - 80px)) scale(1.2); opacity: 0; }
}

/* 题目区域 */
.question-section { padding: $sp-20; }
.question-meta { display: flex; align-items: center; gap: $sp-8; margin-bottom: $sp-16; }
.question-type { display: inline-block; padding: $sp-4 $sp-12; border-radius: $r-12; font-size: $fs-12; font-weight: bold; }
.question-type.choice { background: $c-brand; color: $c-white; }
.question-type.fill { background: $c-success-text; color: $c-white; }
.question-type.judge { background: $c-warning-text; color: $c-white; }
.question-difficulty { display: inline-block; padding: $sp-4 10px; border-radius: $r-12; font-size: $fs-12; }
.diff-1 { background: $c-success-bg; color: $c-success-text; }
.diff-2 { background: $c-warning-bg; color: $c-warning-text; }
.diff-3 { background: $c-error-bg; color: $c-error-text; }
.diff-4 { background: $c-boss-bg; color: $c-boss; }
.question-content { font-size: $fs-20; font-weight: bold; color: $c-gray-900; line-height: 1.6; margin-bottom: $sp-24; }
.question-figure { position: relative; max-width: 720px; margin: 0 auto $sp-24; text-align: center; }
/* 图版框：用 box-shadow 画三重边，不占布局，避免与内联宽高打架 */
.question-image {
  width: 100%; max-width: 720px; margin: 0 auto; display: block;
  border-radius: 10px; background: #fffdf8;
  box-shadow:
    0 0 0 3px #e6dcc9,
    0 0 0 4px rgba(35, 34, 31, 0.22),
    0 6px 18px rgba(35, 34, 31, 0.12);
}
.figure-zoom {
  position: absolute; top: 10px; right: 10px; z-index: 2;
  padding: 4px 10px; border-radius: 999px;
  background: rgba(35, 34, 31, 0.72); color: #fffdf8;
  font-size: 12px; line-height: 1.4;
  box-shadow: 0 2px 8px rgba(35, 34, 31, 0.28);
}
.figure-hint { font-size: $fs-12; color: $c-gray-600; display: block; margin-top: $sp-8; }
/* 配图加载失败占位：保留题干与选项，不出现破图/白屏 */
.image-error-placeholder {
  width: 100%; max-width: 720px; min-height: 120px; margin: 0 auto;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: $sp-8; border-radius: $r-8; border: 1px dashed $c-gray-300; background: $c-gray-50;
}
.image-error-icon { font-size: 32px; }
.image-error-text { font-size: $fs-14; color: $c-gray-500; }

/* 选择题 */
.options { display: flex; flex-direction: column; gap: $sp-12; }
.option-item {
  display: flex; align-items: center; padding: $sp-16;
  background: $c-white; border-radius: $r-12;
  border: 2px solid $c-gray-200;
  transition: border-color $motion-fast, background $motion-fast, opacity $motion-fast;
}
.option-item.selected { border-color: $c-brand; background: $c-brand-soft; }
.option-item.correct { border-color: $c-success; background: $c-success-bg; }
.option-item.wrong { border-color: $c-error; background: $c-error-bg; }
.option-item.dim { opacity: 0.6; }
.option-label {
  width: 32px; height: 32px; background: $c-gray-100;
  border-radius: 50%; display: flex; align-items: center;
  justify-content: center; font-weight: bold; margin-right: $sp-12;
  flex-shrink: 0; font-size: $fs-14;
}
.option-item.correct .option-label { background: $c-success; color: $c-white; }
.option-item.wrong .option-label { background: $c-error; color: $c-white; }
.option-text { flex: 1; font-size: $fs-16; color: $c-gray-900; }
.option-icon { margin-left: $sp-8; flex-shrink: 0; font-size: $fs-16; font-weight: bold; }
.correct-icon { color: $c-success-text; }
.wrong-icon { color: $c-error-text; }

/* 判定瞬间：正确项轻微缩放、错误项轻微抖动，✓/✗ 弹入；180ms 内结束，不影响后续点击 */
.option-item.correct,
.judge-option.correct { animation: judge-pop 180ms ease-out; }
.option-item.wrong,
.judge-option.wrong { animation: judge-shake 180ms ease-out; }
.option-icon,
.judge-state { animation: mark-pop 180ms ease-out; }
@keyframes judge-pop {
  0% { transform: scale(1); }
  45% { transform: scale(1.025); }
  100% { transform: scale(1); }
}
@keyframes judge-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-4px); }
  50% { transform: translateX(4px); }
  75% { transform: translateX(-2px); }
}
@keyframes mark-pop {
  0% { transform: scale(0); opacity: 0; }
  70% { transform: scale(1.25); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

/* 答后压缩：选项已不可再点，压缩高度让解析更早露出；答题前的热区（68px）不受影响 */
.has-result .question-section { padding-bottom: 10px; }
.has-result .question-content,
.has-result .question-figure { margin-bottom: 14px; }
.has-result .options { gap: 8px; }
.has-result .option-item { min-height: 36px; padding: 4px 10px; border-radius: 10px; }
.has-result .option-label { width: 24px; height: 24px; margin-right: 8px; }
.has-result .option-item.dim .option-text {
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.has-result .judge-section { gap: 8px; }
.has-result .judge-option {
  flex-direction: row; gap: 6px;
  min-height: 36px; padding: 4px 10px;
}
.has-result .judge-icon { font-size: 20px; }

/* 判断题 */
.judge-section { display: flex; gap: $sp-16; }
.judge-option {
  position: relative;
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: $sp-12; padding: $sp-32 $sp-16;
  background: $c-white; border-radius: $r-12;
  border: 2px solid $c-gray-200; font-size: $fs-18; font-weight: bold; color: $c-gray-900;
  transition: border-color $motion-fast, background $motion-fast, opacity $motion-fast;
}
.judge-option.selected { border-color: $c-brand; background: $c-brand-soft; }
.judge-option.correct { border-color: $c-success; background: $c-success-bg; color: $c-success-text; }
.judge-option.wrong { border-color: $c-error; background: $c-error-bg; color: $c-error-text; }
.judge-option.dim { opacity: 0.6; }
.judge-icon { font-size: 28px; }
.judge-state { position: absolute; top: $sp-8; right: 10px; font-size: $fs-16; font-weight: bold; }
.judge-state.correct { color: $c-success-text; }
.judge-state.wrong { color: $c-error-text; }

/* 填空题 */
.fill-section {
  display: flex;
  flex-direction: column;
  gap: $sp-16;
}
.fill-input {
  height: 56px;
  padding: 0 $sp-16;
  background: $c-white;
  border-radius: $r-12;
  border: 2px solid $c-gray-200;
  font-size: $fs-16;
  color: $c-gray-900;
}
.fill-input:focus {
  border-color: $c-brand;
}
.submit-btn {
  background: $c-brand;
  color: $c-white;
  border-radius: $r-20;
  padding: $sp-16;
  font-size: $fs-16;
  font-weight: bold;
  border: none;
}
.submit-btn:active { background: $c-brand-pressed; }

/* 结果反馈 */
.result-section { padding: 0 $sp-20 $sp-8; text-align: left; }
.result-line { display: flex; align-items: center; gap: $sp-8; margin-bottom: $sp-12; }
.result-mark {
  width: 24px; height: 24px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: $fs-14; font-weight: bold; color: $c-white; flex-shrink: 0;
}
.result-mark.correct { background: $c-success; }
.result-mark.wrong { background: $c-error-text; }
.result-text { font-size: $fs-18; font-weight: bold; }
.result-text.correct { color: $c-success-text; }
.result-text.wrong { color: $c-error-text; }
.correct-answer { font-size: $fs-16; color: $c-success-text; margin-bottom: $sp-12; font-weight: bold; }
.explanation { background: $c-white; padding: $sp-16; border-radius: $r-12; text-align: left; margin-bottom: $sp-8; }
.explanation-title { font-weight: bold; color: $c-brand; margin-bottom: $sp-8; font-size: $fs-16; display: block; }
.explanation-content { color: $c-gray-600; line-height: 1.6; font-size: $fs-16; display: block; }

.report-error-btn {
  margin: $sp-8 0 0;
  height: 44px;
  display: flex; align-items: center; justify-content: center;
  background: $c-white;
  border: 1px solid $c-gray-200;
  border-radius: $r-8;
}
.report-error-text { font-size: $fs-14; color: $c-gray-500; }

.next-btn {
  width: 100%; height: $btn-lg;
  background: $c-brand;
  color: $c-white; border-radius: $r-20; padding: 0 $sp-16;
  font-size: $fs-16; font-weight: bold; border: none;
}
.next-btn:active { background: $c-brand-pressed; }

.answer-footer {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 900;
  background: $c-white;
  border-top: 1px solid $c-gray-200;
  padding: $sp-12 $sp-20 calc(12px + env(safe-area-inset-bottom));
  box-shadow: $shadow-1;
}

/* 剧情引子卡片 */
.story-overlay {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex; align-items: center; justify-content: center;
  padding: $sp-24; z-index: 9998;
}
.story-card {
  width: 100%; max-width: 480px;
  background: $c-white; border-radius: $r-20;
  padding: $sp-24 $sp-20;
  box-shadow: $shadow-2;
  display: flex; flex-direction: column; gap: $sp-12;
  animation: storyPop $motion-slow ease;
}
@keyframes storyPop {
  0% { transform: scale(0.9); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}
.story-label { font-size: $fs-14; font-weight: bold; color: $c-brand; }
.story-chapter { font-size: $fs-14; color: $c-gray-500; }
.story-text { font-size: $fs-18; color: $c-gray-900; line-height: 1.8; margin: $sp-8 0 $sp-12; }
.story-actions { display: flex; align-items: center; justify-content: space-between; gap: $sp-16; }
.story-start-btn {
  flex: 1; background: $c-brand;
  color: $c-white; border: none; border-radius: $r-20;
  padding: $sp-12; font-size: $fs-16; font-weight: bold;
}
.story-start-btn:active { background: $c-brand-pressed; }
.story-skip-btn { font-size: $fs-14; color: $c-gray-500; padding: $sp-8 $sp-12; }

/* 限时倒计时 */
.timer-section { padding: $sp-8 $sp-16; background: $c-white; }
.timer-bar { height: 6px; background: $c-gray-200; border-radius: $r-6; overflow: hidden; margin-bottom: $sp-4; }
.timer-fill { height: 100%; background: $c-brand; border-radius: $r-6; transition: width 1s linear; }
.timer-bar.warning .timer-fill { background: $c-warning; }
.timer-bar.danger .timer-fill { background: $c-error; animation: pulse-timer 0.5s infinite; }
@keyframes pulse-timer { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
.timer-text {
  display: flex; align-items: center; justify-content: center; gap: $sp-4;
  font-size: $fs-18; font-weight: bold; color: $c-gray-900;
}
.timer-icon { width: 18px; height: 18px; color: currentColor; }
.timer-value { font-size: $fs-18; font-weight: bold; }
.timer-text.warning { color: $c-warning-text; }
.timer-text.danger { color: $c-error-text; }
.boss-tip {
  margin: 8px 16px 0;
  padding: 8px 12px;
  border-left: 3px solid #f39c12;
  border-radius: 6px;
  background: rgba(243, 156, 18, 0.12);
}

.boss-tip-text {
  font-size: 12px;
  color: #b9770e;
}

/* 系统开启减少动效：判定反馈与连击横条直接呈现最终状态 */
@media (prefers-reduced-motion: reduce) {
  .option-item.correct,
  .option-item.wrong,
  .judge-option.correct,
  .judge-option.wrong,
  .option-icon,
  .judge-state,
  .combo-milestone,
  .milestone-content,
  .milestone-emoji {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
  .combo-milestone {
    transform: none !important;
    opacity: 1 !important;
  }
}


</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="packageQuiz/game/game"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
