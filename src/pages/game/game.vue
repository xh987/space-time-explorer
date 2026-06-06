<template>
  <view class="game">
    <!-- 加载状态 -->
    <view v-if="loading" class="loading-section">
      <text class="loading-text">加载题库中...</text>
    </view>

    <template v-else>
      <!-- 自定义导航栏 -->
      <view class="nav-bar" :style="{ paddingTop: statusBarHeight + 'px', height: (statusBarHeight + 88) + 'px' }">
        <view class="nav-content">
          <view class="nav-back" @tap="goBack">
            <text class="back-icon">←</text>
          </view>
          <text class="nav-title">{{ gameTitle }}</text>
          <view class="nav-placeholder"></view>
        </view>
      </view>

      <!-- 占位元素，防止内容被导航栏遮挡 -->
      <view :style="{ height: (statusBarHeight + 88) + 'px' }"></view>

      <!-- 进度条 -->
      <view class="progress-section">
        <view class="progress-bar">
          <view class="progress-fill" :style="{ width: progress + '%' }"></view>
        </view>
        <text class="progress-text">{{ currentIndex + 1 }} / {{ questions.length }}</text>
      </view>

      <!-- 限时倒计时 -->
      <view v-if="gameMode === 'speed'" class="timer-section">
        <view class="timer-bar" :class="{ warning: timeRemaining <= 10, danger: timeRemaining <= 5 }">
          <view class="timer-fill" :style="{ width: (timeRemaining / timeLimit * 100) + '%' }"></view>
        </view>
        <text class="timer-text" :class="{ warning: timeRemaining <= 10, danger: timeRemaining <= 5 }">
          ⏱️ {{ timeRemaining }}s
        </text>
      </view>

      <!-- 连击显示 -->
      <view v-if="combo > 1" class="combo-display" :class="getComboClass">
        <view class="combo-bg"></view>
        <view class="combo-content">
          <text class="combo-count">{{ combo }}</text>
          <text class="combo-text">{{ comboText }}</text>
          <text v-if="combo >= 5" class="combo-effect">{{ comboEmoji }}</text>
        </view>
      </view>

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

      <!-- 题目区域 -->
      <view class="question-section" v-if="currentQuestion && !showResult">
        <view class="question-meta">
          <text class="question-type" :class="currentQuestion.type">{{ typeLabel }}</text>
          <text v-if="currentQuestion.difficulty" class="question-difficulty" :class="'diff-' + currentQuestion.difficulty">
            {{ difficultyLabel }}
          </text>
        </view>
        <view class="question-content">
          <text>{{ currentQuestion.content }}</text>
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
              'wrong': showResult && selectedOption === index && index !== currentQuestion.answer
            }"
            @tap="selectOption(index)"
          >
            <text class="option-label">{{ ['A', 'B', 'C', 'D'][index] }}</text>
            <text class="option-text">{{ option }}</text>
            <text v-if="showResult && index === currentQuestion.answer" class="option-icon correct-icon">✅</text>
            <text v-if="showResult && selectedOption === index && index !== currentQuestion.answer" class="option-icon wrong-icon">❌</text>
          </view>
        </view>

        <!-- 判断题 -->
        <view v-else-if="currentQuestion.type === 'judge'" class="judge-section">
          <view
            class="judge-option"
            :class="{
              'selected': selectedOption === 0 && !showResult,
              'correct': showResult && currentQuestion.answer === true,
              'wrong': showResult && selectedOption === 0 && currentQuestion.answer === false
            }"
            @tap="selectOption(0)"
          >
            <text class="judge-icon">✅</text>
            <text>正确</text>
          </view>
          <view
            class="judge-option"
            :class="{
              'selected': selectedOption === 1 && !showResult,
              'correct': showResult && currentQuestion.answer === false,
              'wrong': showResult && selectedOption === 1 && currentQuestion.answer === true
            }"
            @tap="selectOption(1)"
          >
            <text class="judge-icon">❌</text>
            <text>错误</text>
          </view>
        </view>
      </view>

      <!-- 结果反馈 -->
      <view v-if="showResult" class="result-section">
        <view class="result-icon-container">
          <view class="result-icon" :class="{ correct: isCorrect, wrong: !isCorrect }">
            <text v-if="isCorrect">✅</text>
            <text v-else>❌</text>
          </view>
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
        <button class="next-btn" @tap="nextQuestion">
          {{ isLastQuestion ? '查看结果' : '下一题' }}
        </button>
      </view>
    </template>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useGameStore } from '../../stores'
import { loadAllQuestions, filterQuestions, typeNames, difficultyNames, calculateStars, filterUnlockedQuestions } from '../../utils/questionLoader'

// 获取状态栏高度
const statusBarHeight = ref(0)
const systemInfo = uni.getSystemInfoSync()
statusBarHeight.value = systemInfo.statusBarHeight || 0

const store = useGameStore()

const loading = ref(true)
const questions = ref([])
const currentIndex = ref(0)
const selectedOption = ref(null)
const showResult = ref(false)
const isCorrect = ref(false)
const combo = ref(0)
const showScoreFloat = ref(false)
const scoreGain = ref(0)
const showComboMilestone = ref(false)
const milestoneText = ref('')
const milestoneEmoji = ref('')
const timeLimit = ref(0)
const timeRemaining = ref(0)
const timerInterval = ref(null)
const gameMode = ref('random')

const comboLevels = [
  { min: 5, text: '太棒了!', emoji: '🔥', class: 'combo-fire' },
  { min: 10, text: '不可思议!', emoji: '⚡', class: 'combo-lightning' },
  { min: 15, text: '神级连击!', emoji: '👑', class: 'combo-crown' },
  { min: 20, text: '传说!', emoji: '🌟', class: 'combo-legend' }
]

const gameTitle = computed(() => {
  if (gameMode.value === 'speed') return `⏱️ 限时挑战`
  if (gameMode.value === 'level') return `关卡挑战 ${currentIndex.value + 1}/${questions.value.length}`
  if (gameMode.value === 'daily') return `每日挑战 ${currentIndex.value + 1}/${questions.value.length}`
  if (gameMode.value === 'wrong') return `错题重练 ${currentIndex.value + 1}/${questions.value.length}`
  return `答题 ${currentIndex.value + 1}/${questions.value.length}`
})

const currentQuestion = computed(() => questions.value[currentIndex.value])

const progress = computed(() => {
  if (questions.value.length === 0) return 0
  return ((currentIndex.value + 1) / questions.value.length) * 100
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

const getComboClass = computed(() => {
  if (combo.value >= 20) return 'combo-legend'
  if (combo.value >= 15) return 'combo-crown'
  if (combo.value >= 10) return 'combo-lightning'
  if (combo.value >= 5) return 'combo-fire'
  return ''
})

const comboText = computed(() => {
  if (combo.value >= 20) return '传说!'
  if (combo.value >= 15) return '神级!'
  if (combo.value >= 10) return '超神!'
  if (combo.value >= 5) return '很棒!'
  return '连击!'
})

const comboEmoji = computed(() => {
  if (combo.value >= 20) return '🌟'
  if (combo.value >= 15) return '👑'
  if (combo.value >= 10) return '⚡'
  if (combo.value >= 5) return '🔥'
  return '✨'
})

const selectOption = (index) => {
  if (showResult.value) return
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
  store.answerQuestion(isCorrect.value, 0, question, userAns)

  if (isCorrect.value) {
    combo.value++
    const comboBonus = Math.min(combo.value * 2, 20)
    scoreGain.value = 10 + comboBonus
    showScoreFloat.value = true
    setTimeout(() => { showScoreFloat.value = false }, 1000)

    // 检查连击里程碑
    const milestone = comboLevels.find(l => combo.value === l.min)
    if (milestone) {
      milestoneText.value = milestone.text
      milestoneEmoji.value = milestone.emoji
      showComboMilestone.value = true
      setTimeout(() => { showComboMilestone.value = false }, 2500)
    }
  } else {
    combo.value = 0
  }
}

const getCorrectAnswerText = () => {
  const question = currentQuestion.value
  if (question.type === 'choice') return question.options[question.answer]
  else if (question.type === 'fill') return question.answer.join(' / ')
  else if (question.type === 'judge') return question.answer ? '正确' : '错误'
  return ''
}

const nextQuestion = () => {
  if (isLastQuestion.value) {
    if (gameMode.value === 'level' && levelId.value) {
      const total = questions.value.length
      const stars = calculateStars(store.correctCount, total)
      store.completeLevel(levelId.value, stars, store.score)
    }
    const params = []
    params.push('mode=' + gameMode.value)
    if (levelId.value) params.push('levelId=' + levelId.value)
    if (chapter.value) params.push('chapter=' + encodeURIComponent(chapter.value))
    // 判断是否是boss关卡（第3关）
    const isBossLevel = levelId.value && (levelId.value.endsWith('-3') || levelId.value.includes('-3-'))
    if (isBossLevel) params.push('isBoss=1')
    uni.redirectTo({ url: '/pages/result/result?' + params.join('&') })
  } else {
    currentIndex.value++
    store.currentQuestionIndex++
    selectedOption.value = null
    showResult.value = false
    isCorrect.value = false
  }
}

const goBack = () => {
  if (timerInterval.value) clearInterval(timerInterval.value)
  if (gameMode.value === 'level' && levelId.value) {
    store.saveLevelProgress()
  }
  store.resetGame()
  uni.navigateBack()
}

// 页面参数
const levelId = ref(null)
const chapter = ref('')

onMounted(() => {
  // 获取页面参数
  const pages = getCurrentPages()
  const currentPage = pages[pages.length - 1]
  const options = currentPage.$page?.options || currentPage.options || {}

  const mode = options.mode || 'random'
  gameMode.value = mode
  const ch = options.chapter || ''
  chapter.value = ch
  const difficulty = options.difficulty ? parseInt(options.difficulty) : null
  const type = options.type || ''
  const count = options.count ? parseInt(options.count) : 10
  const isAdaptive = options.adaptive === '1'
  const unlockedOnly = options.unlockedOnly === '1'
  levelId.value = options.levelId || null

  if (mode === 'wrong') {
    questions.value = store.wrongQuestions.map(q => ({
      ...q,
      options: q.options || [],
      answer: q.type === 'judge' ? q.answer : (q.type === 'choice' ? q.answer : (q.answer || []))
    }))
    if (questions.value.length === 0) {
      uni.showToast({ title: '暂无错题记录', icon: 'none' })
      setTimeout(() => uni.navigateBack(), 1500)
      return
    }
    loading.value = false
  } else if (mode === 'level') {
    questions.value = store.questions
    loading.value = false
  } else {
    loadAllQuestions().then(loaded => {
      if (loaded.length === 0) {
        uni.showToast({ title: '题库加载失败', icon: 'none' })
        return
      }
      let baseQuestions = loaded
      if (unlockedOnly) {
        baseQuestions = filterUnlockedQuestions(loaded, store.unlockedLevels)
      }
      let targetDifficulty = difficulty
      if (isAdaptive) targetDifficulty = store.currentDifficulty

      questions.value = filterQuestions(baseQuestions, {
        chapter: ch || undefined,
        difficulty: targetDifficulty || undefined,
        type: type || undefined,
        count: count,
        shuffle: true
      })
      store.startGame(questions.value, isAdaptive ? store.currentDifficulty : null)
      loading.value = false

      // 限时模式
      if (mode === 'speed' && options.timeLimit) {
        timeLimit.value = parseInt(options.timeLimit)
        timeRemaining.value = timeLimit.value
        timerInterval.value = setInterval(() => {
          timeRemaining.value--
          if (timeRemaining.value <= 0) {
            clearInterval(timerInterval.value)
            if (levelId.value) {
              const lid = levelId.value
              const total = questions.value.length
              const stars = calculateStars(store.correctCount, total)
              store.completeLevel(lid.replace('-speed', ''), stars, store.score)
            }
            const params = ['mode=speed']
            if (levelId.value) params.push('levelId=' + levelId.value)
            // 判断是否是boss关卡（第3关）
            const isBossLevel = levelId.value && (levelId.value.replace('-speed', '').endsWith('-3') || levelId.value.replace('-speed', '').includes('-3-'))
            if (isBossLevel) params.push('isBoss=1')
            uni.redirectTo({ url: '/pages/result/result?' + params.join('&') })
          }
        }, 1000)
      }
    })
  }
})

onUnmounted(() => {
  if (timerInterval.value) clearInterval(timerInterval.value)
})
</script>

<style scoped>
.game {
  min-height: 100vh;
  background: #f5f5f5;
}

.loading-section {
  display: flex; justify-content: center; align-items: center;
  min-height: 100vh; flex-direction: column; gap: 16px;
}
.loading-text { color: #666; font-size: 16px; }

/* 导航栏 */
.nav-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  background: white;
  z-index: 100;
  box-sizing: border-box;
}
.nav-content {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-left: 32rpx;
  padding-right: 32rpx;
}
.nav-back { width: 60px; }
.back-icon { font-size: 36px; color: #333; font-weight: bold; }
.nav-title { font-size: 17px; font-weight: bold; color: #333; }
.nav-placeholder { width: 60px; }

/* 进度条 */
.progress-section {
  padding: 16px; background: white;
  display: flex; align-items: center; gap: 12px;
}
.progress-bar {
  flex: 1; height: 8px; background: #e0e0e0;
  border-radius: 4px; overflow: hidden;
}
.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #667eea, #764ba2);
  border-radius: 4px; transition: width 0.3s ease;
}
.progress-text { font-size: 14px; color: #666; min-width: 50px; text-align: right; }

/* 连击显示 */
.combo-display {
  position: relative; display: flex; align-items: center;
  justify-content: center; gap: 8px; padding: 12px;
  background: linear-gradient(135deg, #FF9F43, #F9CA24);
  color: white; font-weight: bold; overflow: hidden;
}
.combo-bg { position: absolute; top: 0; left: 0; right: 0; bottom: 0; opacity: 0; }
.combo-content { position: relative; z-index: 1; display: flex; align-items: center; gap: 8px; }
.combo-count { font-size: 32px; }
.combo-text { font-size: 18px; }
.combo-effect { font-size: 24px; animation: fire 0.3s ease infinite alternate; }

.combo-fire { background: linear-gradient(135deg, #e74c3c, #c0392b); }
.combo-fire .combo-bg { background: radial-gradient(circle, rgba(255,100,0,0.3) 0%, transparent 70%); animation: fire-pulse 0.5s ease infinite alternate; }
.combo-lightning { background: linear-gradient(135deg, #9b59b6, #8e44ad); }
.combo-lightning .combo-bg { background: radial-gradient(circle, rgba(155,89,182,0.4) 0%, transparent 70%); animation: lightning-flash 0.3s ease infinite; }
.combo-crown { background: linear-gradient(135deg, #f39c12, #d68910); }
.combo-crown .combo-bg { background: radial-gradient(circle, rgba(243,156,18,0.4) 0%, transparent 70%); animation: crown-glow 0.8s ease infinite alternate; }
.combo-legend { background: linear-gradient(135deg, #1abc9c, #16a085); }
.combo-legend .combo-bg { background: radial-gradient(circle, rgba(26,188,156,0.5) 0%, transparent 70%); animation: legend-shine 1s ease infinite alternate; }

@keyframes fire { from { transform: scale(1) rotate(-5deg); } to { transform: scale(1.2) rotate(5deg); } }
@keyframes fire-pulse { from { opacity: 0.3; transform: scale(1); } to { opacity: 0.6; transform: scale(1.1); } }
@keyframes lightning-flash { 0%, 100% { opacity: 0.2; } 50% { opacity: 0.8; } }
@keyframes crown-glow { from { opacity: 0.3; } to { opacity: 0.7; } }
@keyframes legend-shine { from { opacity: 0.4; transform: scale(1); } to { opacity: 0.8; transform: scale(1.15); } }

/* 连击里程碑 */
.combo-milestone {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex; align-items: center; justify-content: center;
  z-index: 1000;
}
.milestone-content { text-align: center; color: white; animation: milestone-bounce 0.5s ease; }
.milestone-emoji { font-size: 80px; display: block; margin-bottom: 16px; animation: emoji-spin 0.6s ease; }
.milestone-text { font-size: 32px; font-weight: bold; display: block; margin-bottom: 8px; }
.milestone-combo { font-size: 24px; color: #F9CA24; display: block; }

@keyframes milestone-bounce { 0% { transform: scale(0); } 50% { transform: scale(1.2); } 100% { transform: scale(1); } }
@keyframes emoji-spin { 0% { transform: rotate(-180deg) scale(0); } 100% { transform: rotate(0) scale(1); } }

/* 得分飘字 */
.score-float {
  position: fixed; top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  font-size: 48px; font-weight: bold; color: #FFD700;
  text-shadow: 0 0 20px rgba(255, 215, 0, 0.5);
  pointer-events: none; z-index: 1000;
  animation: scoreFloatAnim 1s ease forwards;
}
@keyframes scoreFloatAnim {
  0% { transform: translate(-50%, -50%) scale(0.5); opacity: 1; }
  100% { transform: translate(-50%, calc(-50% - 80px)) scale(1.2); opacity: 0; }
}

/* 题目区域 */
.question-section { padding: 20px; }
.question-meta { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
.question-type { display: inline-block; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: bold; }
.question-type.choice { background: #667eea; color: white; }
.question-type.fill { background: #2ecc71; color: white; }
.question-type.judge { background: #e67e22; color: white; }
.question-difficulty { display: inline-block; padding: 4px 10px; border-radius: 12px; font-size: 12px; }
.diff-1 { background: #d4edda; color: #155724; }
.diff-2 { background: #fff3cd; color: #856404; }
.diff-3 { background: #f8d7da; color: #721c24; }
.question-content { font-size: 20px; font-weight: bold; color: #333; line-height: 1.6; margin-bottom: 24px; }

/* 选择题 */
.options { display: flex; flex-direction: column; gap: 12px; }
.option-item {
  display: flex; align-items: center; padding: 16px;
  background: white; border-radius: 12px;
  border: 2px solid #e0e0e0;
}
.option-item.selected { border-color: #667eea; background: #f0f3ff; }
.option-item.correct { border-color: #2ecc71; background: #e8f8f5; }
.option-item.wrong { border-color: #e74c3c; background: #fdedec; }
.option-label {
  width: 32px; height: 32px; background: #f0f0f0;
  border-radius: 50%; display: flex; align-items: center;
  justify-content: center; font-weight: bold; margin-right: 12px;
  flex-shrink: 0; font-size: 14px;
}
.option-item.correct .option-label { background: #2ecc71; color: white; }
.option-item.wrong .option-label { background: #e74c3c; color: white; }
.option-text { flex: 1; font-size: 16px; }
.option-icon { margin-left: 8px; flex-shrink: 0; font-size: 16px; }
.correct-icon { color: #2ecc71; }
.wrong-icon { color: #e74c3c; }

/* 判断题 */
.judge-section { display: flex; gap: 16px; }
.judge-option {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 12px; padding: 32px 16px;
  background: white; border-radius: 12px;
  border: 2px solid #e0e0e0; font-size: 18px; font-weight: bold; color: #333;
}
.judge-option.selected { border-color: #667eea; background: #f0f3ff; }
.judge-option.correct { border-color: #2ecc71; background: #e8f8f5; color: #2ecc71; }
.judge-option.wrong { border-color: #e74c3c; background: #fdedec; color: #e74c3c; }
.judge-icon { font-size: 28px; }

/* 结果反馈 */
.result-section { padding: 20px; text-align: center; }
.result-icon-container { display: flex; flex-direction: column; align-items: center; gap: 8px; margin-bottom: 16px; }
.result-icon {
  width: 80px; height: 80px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 40px; background: white;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}
.result-icon.correct { background: linear-gradient(135deg, #2ecc71, #27ae60); animation: correctPulse 0.6s ease; }
.result-icon.wrong { background: linear-gradient(135deg, #e74c3c, #c0392b); animation: wrongShake 0.5s ease; }
@keyframes correctPulse { 0% { transform: scale(0); } 50% { transform: scale(1.2); } 100% { transform: scale(1); } }
@keyframes wrongShake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-10px); } 40% { transform: translateX(10px); } 60% { transform: translateX(-10px); } 80% { transform: translateX(10px); } }
.result-text { font-size: 18px; font-weight: bold; }
.result-text.correct { color: #27ae60; }
.result-text.wrong { color: #e74c3c; }
.correct-answer { font-size: 16px; color: #2ecc71; margin-bottom: 16px; font-weight: bold; }
.explanation { background: white; padding: 16px; border-radius: 12px; text-align: left; margin-bottom: 20px; }
.explanation-title { font-weight: bold; color: #667eea; margin-bottom: 8px; font-size: 16px; display: block; }
.explanation-content { color: #666; line-height: 1.6; font-size: 15px; display: block; }

.next-btn {
  margin-top: 20px;
  background: linear-gradient(to right, #667eea, #764ba2);
  color: white; border-radius: 24px; padding: 16px;
  font-size: 16px; font-weight: bold; border: none;
}

/* 限时倒计时 */
.timer-section { padding: 8px 16px; background: white; }
.timer-bar { height: 6px; background: #e0e0e0; border-radius: 3px; overflow: hidden; margin-bottom: 4px; }
.timer-fill { height: 100%; background: #667eea; border-radius: 3px; transition: width 1s linear; }
.timer-bar.warning .timer-fill { background: #f39c12; }
.timer-bar.danger .timer-fill { background: #e74c3c; animation: pulse-timer 0.5s infinite; }
@keyframes pulse-timer { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
.timer-text { text-align: center; font-size: 18px; font-weight: bold; color: #333; display: block; }
.timer-text.warning { color: #f39c12; }
.timer-text.danger { color: #e74c3c; }
</style>
