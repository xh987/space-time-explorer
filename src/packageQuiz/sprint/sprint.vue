<template>
  <view class="sprint-page">
    <view v-if="state === 'loading'" class="sprint-state">
      <text class="sprint-state-icon">⚡</text>
      <text class="sprint-state-text">正在准备题目…</text>
    </view>

    <view v-else-if="state === 'error'" class="sprint-state">
      <text class="sprint-state-icon">⚠️</text>
      <text class="sprint-state-text">题库加载失败，请稍后重试</text>
      <view class="sprint-btn" @tap="backHome">
        <text class="sprint-btn-text">返回首页</text>
      </view>
    </view>

    <view v-else-if="state === 'quiz'" class="sprint-quiz">
      <view class="sprint-top">
        <view class="sprint-meta">
          <text class="sprint-progress">{{ index + 1 }}/{{ questions.length }}</text>
          <text class="sprint-subject">{{ currentSubjectLabel }}</text>
        </view>
        <view class="sprint-timer" :class="{ urgent: remaining <= 3 }">
          <text class="sprint-timer-value">{{ Math.ceil(remaining) }}</text>
          <text class="sprint-timer-unit">秒</text>
        </view>
      </view>

      <view class="sprint-combo" :class="{ active: combo > 0 }">
        <text class="sprint-combo-text">连击 {{ combo }}</text>
        <text class="sprint-combo-max">最大 {{ maxCombo }}</text>
      </view>

      <view class="sprint-timer-bar">
        <view class="sprint-timer-fill" :style="{ width: timerPercent + '%' }"></view>
      </view>

      <view class="sprint-question">
        <text class="sprint-question-text">{{ currentQuestion.content }}</text>
      </view>

      <view class="sprint-options">
        <view
          v-for="(option, i) in options"
          :key="i"
          class="sprint-option"
          :class="{
            selected: selectedIndex === i,
            correct: feedback && i === correctIndex,
            wrong: feedback === 'wrong' && selectedIndex === i && i !== correctIndex
          }"
          @tap="choose(i)"
        >
          <text class="sprint-option-index">{{ optionLabel(i) }}</text>
          <text class="sprint-option-text">{{ option }}</text>
        </view>
      </view>

      <text v-if="feedback" class="sprint-feedback" :class="feedback">
        {{ feedback === 'correct' ? '答对' : (selectedIndex === -2 ? '超时' : '答错') }}
      </text>
    </view>

    <view v-else-if="state === 'result'" class="sprint-result">
      <view class="sprint-result-card">
        <text class="sprint-result-title">抢答赛结算</text>
        <view class="sprint-result-grid">
          <view class="sprint-result-item">
            <text class="sprint-result-value">{{ correctCount }}/{{ questions.length }}</text>
            <text class="sprint-result-label">正确数</text>
          </view>
          <view class="sprint-result-item">
            <text class="sprint-result-value">{{ maxCombo }}</text>
            <text class="sprint-result-label">最大连击</text>
          </view>
          <view class="sprint-result-item">
            <text class="sprint-result-value">{{ timeText }}</text>
            <text class="sprint-result-label">总用时</text>
          </view>
        </view>
        <view class="sprint-best-row">
          <text class="sprint-best-text">最佳 {{ best.bestCorrect }} 题 · 连击 {{ best.bestCombo }}</text>
        </view>
        <view class="sprint-result-actions">
          <view class="sprint-btn ghost" @tap="restart">
            <text class="sprint-btn-text ghost">再来一次</text>
          </view>
          <view class="sprint-btn" @tap="backHome">
            <text class="sprint-btn-text">返回首页</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { useGameStore } from '../../stores'
import { dataManager } from '../../utils/dataManager'
import {
  buildSprintQuestions,
  mergeSprintBest,
  normalizeSprintBest,
  DEFAULT_SPRINT_BEST,
  SPRINT_SECONDS
} from '../../utils/sprintQuiz'
import { loadQuestionsBySubject } from '../quizKit/questionLoader'
import { isSubjectVisible } from '../../utils/subjectVisibility'

const store = useGameStore()

const state = ref('loading')
const questions = ref([])
const index = ref(0)
const selectedIndex = ref(-1)
const feedback = ref('')
const combo = ref(0)
const maxCombo = ref(0)
const correctCount = ref(0)
const totalTime = ref(0)
const remaining = ref(SPRINT_SECONDS)
const best = ref({ ...DEFAULT_SPRINT_BEST })

let timerId = null
let questionStart = 0
let deadline = 0
let locked = false
let savedOnce = false

const SUBJECT_LABELS = { history: '历史', geography: '地理', morality: '道法' }

const currentQuestion = computed(() => questions.value[index.value] || {})
const currentSubjectLabel = computed(() => SUBJECT_LABELS[currentQuestion.value.__subject] || '')
const options = computed(() => {
  const q = currentQuestion.value
  if (!q) return []
  if (q.type === 'judge') return ['正确', '错误']
  return Array.isArray(q.options) ? q.options : []
})
const correctIndex = computed(() => {
  const q = currentQuestion.value
  if (!q) return -1
  if (q.type === 'judge') return q.answer === true ? 0 : 1
  return Number(q.answer)
})
const timerPercent = computed(() => Math.max(0, Math.min(100, (remaining.value / SPRINT_SECONDS) * 100)))
const timeText = computed(() => (totalTime.value > 0 ? totalTime.value.toFixed(1) + ' 秒' : '0 秒'))

const optionLabel = (i) => String.fromCharCode(65 + i)

function clearTimer() {
  if (timerId) {
    clearInterval(timerId)
    timerId = null
  }
}

function tick() {
  const left = (deadline - Date.now()) / 1000
  remaining.value = Math.max(0, left)
  if (left <= 0) {
    clearTimer()
    submit(null)
  }
}

function startQuestion() {
  selectedIndex.value = -1
  feedback.value = ''
  remaining.value = SPRINT_SECONDS
  locked = false
  questionStart = Date.now()
  deadline = questionStart + SPRINT_SECONDS * 1000
  clearTimer()
  tick()
  timerId = setInterval(tick, 100)
}

function choose(i) {
  if (locked || feedback.value) return
  submit(i)
}

function submit(answerIndex) {
  if (locked) return
  locked = true
  clearTimer()
  const q = currentQuestion.value
  const elapsed = answerIndex === null
    ? SPRINT_SECONDS
    : Math.min(SPRINT_SECONDS, (Date.now() - questionStart) / 1000)
  totalTime.value += elapsed

  const isCorrect = answerIndex !== null && answerIndex === correctIndex.value
  selectedIndex.value = answerIndex === null ? -2 : answerIndex
  feedback.value = isCorrect ? 'correct' : 'wrong'
  if (isCorrect) {
    correctCount.value += 1
    combo.value += 1
    if (combo.value > maxCombo.value) maxCombo.value = combo.value
  } else {
    combo.value = 0
  }

  setTimeout(nextQuestion, 450)
}

function nextQuestion() {
  if (index.value + 1 >= questions.value.length) {
    finish()
    return
  }
  index.value += 1
  startQuestion()
}

function finish() {
  clearTimer()
  totalTime.value = Math.round(totalTime.value * 10) / 10
  state.value = 'result'
  if (savedOnce) return
  savedOnce = true
  try {
    const saved = dataManager.loadGame() || {}
    const prev = normalizeSprintBest(saved.sprintBest)
    const next = mergeSprintBest(prev, {
      correct: correctCount.value,
      maxCombo: maxCombo.value,
      totalTime: totalTime.value
    })
    best.value = next
    const changed = next.bestCorrect !== prev.bestCorrect ||
      next.bestCombo !== prev.bestCombo ||
      next.bestTime !== prev.bestTime
    if (changed) {
      dataManager.saveGame({ ...saved, sprintBest: next })
    }
  } catch (e) {
    best.value = normalizeSprintBest(null)
  }
}

async function load() {
  state.value = 'loading'
  try {
    const subjects = Object.keys(SUBJECT_LABELS).filter(id => isSubjectVisible(id))
    const pools = {}
    await Promise.all(subjects.map(async id => {
      const list = await loadQuestionsBySubject(id)
      pools[id] = (Array.isArray(list) ? list : []).map(q => ({ ...q, __subject: id }))
    }))
    const list = buildSprintQuestions(pools, store.getTodayStr())
    if (list.length === 0) {
      state.value = 'error'
      return
    }
    questions.value = list
    index.value = 0
    combo.value = 0
    maxCombo.value = 0
    correctCount.value = 0
    totalTime.value = 0
    savedOnce = false
    try {
      best.value = normalizeSprintBest((dataManager.loadGame() || {}).sprintBest)
    } catch (e) {
      best.value = { ...DEFAULT_SPRINT_BEST }
    }
    state.value = 'quiz'
    startQuestion()
  } catch (e) {
    console.error('[Sprint] load failed:', e)
    state.value = 'error'
  }
}

function restart() {
  index.value = 0
  combo.value = 0
  maxCombo.value = 0
  correctCount.value = 0
  totalTime.value = 0
  savedOnce = false
  state.value = 'quiz'
  startQuestion()
}

function backHome() {
  uni.navigateBack({
    delta: 1,
    fail: () => uni.reLaunch({ url: '/pages/index/index' })
  })
}

onUnmounted(clearTimer)
load()
</script>

<style scoped>
.sprint-page {
  min-height: 100vh;
  background: linear-gradient(160deg, #fff7ed 0%, #f5f5f5 40%);
  padding: 32rpx 24rpx 48rpx;
  box-sizing: border-box;
}

.sprint-state {
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.sprint-state-icon { font-size: 64rpx; }
.sprint-state-text { margin-top: 16rpx; font-size: 28rpx; color: #888888; }

.sprint-quiz { display: flex; flex-direction: column; }

.sprint-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sprint-meta { display: flex; align-items: center; }
.sprint-progress { font-size: 30rpx; font-weight: bold; color: #333333; }
.sprint-subject {
  margin-left: 12rpx;
  font-size: 22rpx;
  color: #b45309;
  background: #fef3c7;
  border-radius: 16rpx;
  padding: 4rpx 14rpx;
}

.sprint-timer {
  display: flex;
  align-items: baseline;
  color: #b45309;
}
.sprint-timer.urgent { color: #dc2626; }
.sprint-timer-value { font-size: 44rpx; font-weight: bold; }
.sprint-timer-unit { margin-left: 4rpx; font-size: 22rpx; }

.sprint-combo {
  margin-top: 14rpx;
  display: flex;
  justify-content: space-between;
  font-size: 24rpx;
  color: #999999;
}
.sprint-combo.active .sprint-combo-text { color: #ea580c; font-weight: bold; }

.sprint-timer-bar {
  margin-top: 10rpx;
  height: 10rpx;
  background: #f1e3d3;
  border-radius: 10rpx;
  overflow: hidden;
}
.sprint-timer-fill {
  height: 100%;
  background: linear-gradient(90deg, #f59e0b, #dc2626);
  transition: width 0.1s linear;
}

.sprint-question {
  margin-top: 28rpx;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 32rpx 28rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.06);
}
.sprint-question-text { font-size: 32rpx; color: #333333; line-height: 1.6; }

.sprint-options { margin-top: 24rpx; }

.sprint-option {
  display: flex;
  align-items: center;
  background: #ffffff;
  border: 2rpx solid #ececec;
  border-radius: 16rpx;
  padding: 24rpx 20rpx;
  margin-bottom: 16rpx;
}
.sprint-option.selected { border-color: #f59e0b; }
.sprint-option.correct { border-color: #10b981; background: #ecfdf5; }
.sprint-option.wrong { border-color: #ef4444; background: #fef2f2; }

.sprint-option-index {
  width: 40rpx;
  height: 40rpx;
  line-height: 40rpx;
  text-align: center;
  border-radius: 50%;
  background: #f5f5f5;
  color: #666666;
  font-size: 22rpx;
  margin-right: 16rpx;
}
.sprint-option-text { flex: 1; font-size: 28rpx; color: #333333; line-height: 1.5; }

.sprint-feedback {
  margin-top: 6rpx;
  text-align: center;
  font-size: 26rpx;
}
.sprint-feedback.correct { color: #10b981; }
.sprint-feedback.wrong { color: #ef4444; }

.sprint-result {
  min-height: 70vh;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sprint-result-card {
  width: 100%;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 40rpx 28rpx;
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.08);
}
.sprint-result-title {
  display: block;
  text-align: center;
  font-size: 34rpx;
  font-weight: bold;
  color: #333333;
}
.sprint-result-grid {
  margin-top: 32rpx;
  display: flex;
  justify-content: space-between;
}
.sprint-result-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.sprint-result-value { font-size: 40rpx; font-weight: bold; color: #ea580c; }
.sprint-result-label { margin-top: 8rpx; font-size: 24rpx; color: #999999; }

.sprint-best-row {
  margin-top: 28rpx;
  padding-top: 20rpx;
  border-top: 1rpx dashed #eeeeee;
  text-align: center;
}
.sprint-best-text { font-size: 24rpx; color: #888888; }

.sprint-result-actions {
  margin-top: 32rpx;
  display: flex;
  gap: 20rpx;
}
.sprint-btn {
  flex: 1;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  border-radius: 40rpx;
  padding: 22rpx 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sprint-btn.ghost {
  background: #ffffff;
  border: 2rpx solid #f59e0b;
}
.sprint-btn-text { font-size: 28rpx; color: #ffffff; font-weight: bold; }
.sprint-btn-text.ghost { color: #b45309; }
</style>
