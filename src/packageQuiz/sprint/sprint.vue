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
        <view class="sprint-nav-back" @tap="confirmExit">
          <text class="sprint-nav-arrow">‹</text>
          <text class="sprint-nav-text">退出</text>
        </view>
        <view class="sprint-meta">
          <text class="sprint-progress">{{ index + 1 }}/{{ questions.length }}</text>
          <text class="sprint-subject">{{ currentSubjectLabel }}</text>
        </view>
        <view class="sprint-timer" :class="{ urgent: remaining <= 3 }">
          <view class="app-icon icon-timer sprint-timer-icon"></view>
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

      <!-- 反馈行常驻占位：只切换文字与颜色，不推动选项区 -->
      <view class="sprint-feedback-row">
        <text v-if="feedback" class="sprint-feedback" :class="feedback">
          {{ feedback === 'correct' ? '答对' : (selectedIndex === -2 ? '超时' : '答错') }}
        </text>
      </view>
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
        <!-- 该模式不发经验，结算只展示本局金币；数值取自实际入账值 -->
        <view class="sprint-coin-row">
          <text class="sprint-coin-icon">🪙</text>
          <text class="sprint-coin-label">本局金币</text>
          <text class="sprint-coin-value">{{ roundCoins > 0 ? '+' + roundCoins : '0' }}</text>
        </view>
        <text v-if="roundCoins === 0" class="sprint-coin-hint">未刷新最佳成绩，本局不发金币</text>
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
import { onLoad } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { dataManager } from '../../utils/dataManager'
import {
  buildSprintQuestions,
  normalizeSprintBest,
  calcSprintCoins,
  DEFAULT_SPRINT_BEST,
  SPRINT_SECONDS
} from '../../utils/sprintQuiz'
import { loadQuestionsBySubject } from '../quizKit/questionLoader'
import { isSubjectVisible } from '../../utils/subjectVisibility'
import { buildScopedPools } from '../../utils/learnedScope'
import { calculateStats, checkAchievements } from '../../utils/achievements'
import { unlockCardsFromProgress } from '../../utils/cardUnlock'

const store = useGameStore()
const userStore = useUserStore()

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
// 本局实际入账金币：结算页展示与 addCoins 使用同一个值
const roundCoins = ref(0)

let timerId = null
let questionStart = 0
let deadline = 0
let locked = false
let savedOnce = false
// 退出确认中：避免连点弹出多个 modal
let exitConfirming = false

const SUBJECT_LABELS = { history: '历史', geography: '地理', morality: '道法', biology: '生物', chemistry: '化学' }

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
  // 接回主循环同一套答题函数：写入 answerHistory（周常/成就）与错题本、用户累计统计
  const userAnswer = answerIndex === null
    ? null
    : (q.type === 'judge' ? answerIndex === 0 : answerIndex)
  store.answerQuestion(isCorrect, elapsed, q, userAnswer)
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
  // 与结果页同一套成就检查：15 题已写入 answerHistory，这里补一次解锁判定
  try {
    const stats = calculateStats(store)
    const unlocked = checkAchievements(store.achievements, stats)
    if (unlocked.length > 0) {
      unlocked.forEach(ach => {
        if (!store.achievements.includes(ach.id)) store.achievements.push(ach.id)
      })
      store.saveToStorage()
    }
  } catch (e) {}
  try {
    // 统一走 store：更新内存 sprintBest 并落盘，避免后续任意一次存档把旧值写回
    const { next, changed } = store.updateSprintBest({
      correct: correctCount.value,
      maxCombo: maxCombo.value,
      totalTime: totalTime.value
    })
    best.value = next
    // 奖励只在刷新纪录时产生；展示值与实际入账值同源，避免页面写死数字
    roundCoins.value = calcSprintCoins(changed)
    if (roundCoins.value > 0) {
      userStore.addCoins(roundCoins.value)
      uni.showToast({ title: `新纪录 +${roundCoins.value} 金币`, icon: 'none' })
    }
  } catch (e) {
    best.value = normalizeSprintBest(null)
  }
  // 知识卡答题解锁：速通答题同样写 answerHistory，按最新 sprintBest 判定连击里程碑
  try {
    const cardUnlock = unlockCardsFromProgress(store, userStore)
    if (cardUnlock && cardUnlock.count > 0 && roundCoins.value === 0) {
      uni.showToast({ title: `解锁知识卡 ×${cardUnlock.count}`, icon: 'none' })
    }
  } catch (e) {}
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
    // 与每日一题同一套已学范围口径：只抽已学章节；范围为空由 learnedScope 兜底
    const scoped = buildScopedPools(store, pools)
    const list = buildSprintQuestions(scoped.pools, store.getTodayStr())
    if (list.length === 0) {
      state.value = 'error'
      return
    }
    // 清掉上一轮会话计数，15 题逐题写入主循环统计
    store.resetGame()
    questions.value = list
    index.value = 0
    combo.value = 0
    maxCombo.value = 0
    correctCount.value = 0
    totalTime.value = 0
    roundCoins.value = 0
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
  roundCoins.value = 0
  savedOnce = false
  state.value = 'quiz'
  startQuestion()
}

// 答题中退出：二次确认后回首页，避免误触系统返回直接丢掉整局
function confirmExit() {
  if (exitConfirming) return
  exitConfirming = true
  uni.showModal({
    title: '退出本局？',
    content: '退出后本局成绩不结算，已答题目的记录仍会保留。',
    confirmText: '退出',
    cancelText: '继续答题',
    success: (res) => {
      if (!res.confirm) return
      clearTimer()
      store.resetGame()
      uni.switchTab({
        url: '/pages/index/index',
        fail: () => uni.reLaunch({ url: '/pages/index/index' })
      })
    },
    complete: () => {
      exitConfirming = false
    }
  })
}

function backHome() {
  uni.navigateBack({
    delta: 1,
    fail: () => uni.reLaunch({ url: '/pages/index/index' })
  })
}

// 从已滚动的页面（如滚到底的结算页）直接切进来时，window 会保留上一页的滚动位置，
// 顶部行被原生页头盖住、退出按钮点不到；进入本页先把滚动归零。
// 不走「顶部行固定到 44px 页头下」：页头高度随平台与状态栏变化，硬编码偏移更易错。
onLoad(() => {
  uni.pageScrollTo({ scrollTop: 0, duration: 0 })
})

onUnmounted(clearTimer)
load()
</script>

<style lang="scss" scoped>
.sprint-page {
  min-height: 100vh;
  background: $c-bg;
  padding: $spr-32 $spr-24 $spr-48;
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
.sprint-state-text { margin-top: $spr-16; font-size: $fsr-28; color: $c-gray-500; }

.sprint-quiz { display: flex; flex-direction: column; }

/* 顶部退出入口：并入信息行，不额外占一行高度 */
.sprint-nav-back {
  display: flex;
  align-items: center;
  min-height: 32px;
  padding-right: $spr-16;
  color: $c-gray-500;
}
.sprint-nav-back:active { opacity: 0.6; }
.sprint-nav-arrow {
  font-size: $fsr-40;
  line-height: 1;
  margin-right: 4rpx;
  color: $c-gray-900;
}
.sprint-nav-text { font-size: $fsr-24; }

.sprint-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sprint-meta { display: flex; align-items: center; }
.sprint-progress { font-size: $fsr-28; font-weight: bold; color: $c-gray-900; }
.sprint-subject {
  margin-left: $spr-16;
  font-size: $fsr-24;
  color: $c-warning-text;
  background: $c-warning-bg;
  border-radius: $rr-12;
  padding: 4rpx 14rpx;
}

.sprint-timer {
  display: flex;
  align-items: center;
  gap: $spr-8;
  color: $c-brand;
}
.sprint-timer.urgent { color: $c-error-text; }
.sprint-timer-icon { width: 28rpx; height: 28rpx; }
.sprint-timer-value { font-size: $fsr-40; font-weight: bold; }
.sprint-timer-unit { font-size: $fsr-24; }

.sprint-combo {
  margin-top: 14rpx;
  display: flex;
  justify-content: space-between;
  font-size: $fsr-24;
  color: $c-gray-500;
}
.sprint-combo.active .sprint-combo-text { color: $c-brand; font-weight: bold; }

.sprint-timer-bar {
  margin-top: 10rpx;
  height: 10rpx;
  background: $c-gray-100;
  border-radius: $rr-12;
  overflow: hidden;
}
.sprint-timer-fill {
  height: 100%;
  background: $c-brand;
  transition: width $motion-fast linear;
}

.sprint-question {
  margin-top: $spr-24;
  background: $c-white;
  border-radius: $rr-16;
  padding: $spr-32 $spr-24;
  box-shadow: $shadow-1;
}
.sprint-question-text { font-size: $fsr-32; color: $c-gray-900; line-height: 1.6; }

.sprint-options { margin-top: $spr-24; }

.sprint-option {
  display: flex;
  align-items: center;
  background: $c-white;
  border: 2rpx solid $c-gray-200;
  border-radius: $rr-16;
  padding: $spr-24 $spr-16;
  margin-bottom: $spr-16;
}
.sprint-option.selected { border-color: $c-brand; }
.sprint-option.correct { border-color: $c-success; background: $c-success-bg; }
.sprint-option.wrong { border-color: $c-error; background: $c-error-bg; }

.sprint-option-index {
  width: 40rpx;
  height: 40rpx;
  line-height: 40rpx;
  text-align: center;
  border-radius: 50%;
  background: $c-gray-100;
  color: $c-gray-500;
  font-size: $fsr-24;
  margin-right: $spr-16;
}
.sprint-option-text { flex: 1; font-size: $fsr-28; color: $c-gray-900; line-height: 1.5; }

/* 反馈行固定 28px：无论有无反馈都占位，避免出现时把上方内容顶动 */
.sprint-feedback-row {
  margin-top: 6rpx;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sprint-feedback { font-size: $fsr-28; }
.sprint-feedback.correct { color: $c-success-text; }
.sprint-feedback.wrong { color: $c-error-text; }

.sprint-result {
  min-height: 70vh;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sprint-result-card {
  width: 100%;
  background: $c-white;
  border-radius: $rr-24;
  padding: $spr-40 $spr-24;
  box-shadow: $shadow-1;
}
.sprint-result-title {
  display: block;
  text-align: center;
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-gray-900;
}
.sprint-result-grid {
  margin-top: $spr-32;
  display: flex;
  justify-content: space-between;
}
.sprint-result-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.sprint-result-value { font-size: $fsr-40; font-weight: bold; color: $c-brand; }
.sprint-result-label { margin-top: $spr-8; font-size: $fsr-24; color: $c-gray-500; }

.sprint-coin-row {
  margin-top: $spr-24;
  display: flex;
  align-items: baseline;
  justify-content: center;
  background: $c-brand-soft;
  border: 1rpx dashed $c-brand;
  border-radius: $rr-16;
  padding: 18rpx 0;
}
.sprint-coin-icon { font-size: $fsr-28; margin-right: $spr-8; }
.sprint-coin-label { font-size: $fsr-24; color: $c-brand; }
.sprint-coin-value {
  margin-left: $spr-8;
  font-size: $fsr-40;
  font-weight: bold;
  color: $c-brand;
}
.sprint-coin-hint {
  display: block;
  margin-top: $spr-8;
  text-align: center;
  font-size: $fsr-24;
  color: $c-gray-500;
}

.sprint-best-row {
  margin-top: $spr-24;
  padding-top: $spr-24;
  border-top: 1rpx dashed $c-gray-200;
  text-align: center;
}
.sprint-best-text { font-size: $fsr-24; color: $c-gray-500; }

.sprint-result-actions {
  margin-top: $spr-32;
  display: flex;
  gap: $spr-24;
}
.sprint-btn {
  flex: 1;
  background: $c-brand;
  border-radius: $rr-40;
  padding: 22rpx 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sprint-btn:active { background: $c-brand-pressed; }
.sprint-btn.ghost {
  background: $c-white;
  border: 2rpx solid $c-brand;
}
.sprint-btn-text { font-size: $fsr-28; color: $c-white; font-weight: bold; }
.sprint-btn-text.ghost { color: $c-brand; }

</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="packageQuiz/sprint/sprint"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
