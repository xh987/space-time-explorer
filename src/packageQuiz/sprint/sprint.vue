<template>
  <view class="sprint-page" :class="{ 'is-result': state === 'result' }">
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

    <view v-else-if="state === 'ready'" class="sprint-ready">
      <view class="sprint-ready-card">
        <text class="sprint-ready-title">每日冲刺赛</text>
        <text class="sprint-ready-desc">15 题 · 每题 10 秒 · 不限次数</text>
        <view class="sprint-volume-chip" @tap="pickVolume">
          <text class="sprint-volume-label">当前册</text>
          <text class="sprint-volume-value">{{ volumeLabel }}</text>
          <text class="sprint-volume-switch">切换 ›</text>
        </view>
        <text class="sprint-volume-best">本册最佳 {{ volumeBest.bestCorrect }} 题 · 连击 {{ volumeBest.bestCombo }}</text>
        <view class="sprint-btn" @tap="startRun">
          <text class="sprint-btn-text">开始冲刺</text>
        </view>
        <view class="sprint-btn ghost" @tap="backHome">
          <text class="sprint-btn-text ghost">返回首页</text>
        </view>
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

      <view v-if="questionImageUrl" class="sprint-figure">
        <image class="sprint-image" :src="questionImageUrl" mode="widthFix" @tap="previewQuestionImage" />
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
        <!-- 礼花贴在结算卡上沿之上，避免压住结算标题 -->
        <SettleConfetti v-if="celebrationTier" :tier="celebrationTier" />
        <text class="sprint-result-title">每日冲刺结算</text>
        <text class="sprint-result-volume">{{ volumeLabel }}</text>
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
        <text v-if="roundCoins === 0" class="sprint-coin-hint">{{ coinBlocked ? '本册新纪录，但今天已发过纪录金币' : '未刷新本册纪录，本局不发金币' }}</text>
        <view class="sprint-best-row">
          <text class="sprint-best-title">本册最佳</text>
          <text class="sprint-best-text">{{ best.bestCorrect }} 题 · 连击 {{ best.bestCombo }} · {{ best.bestTime > 0 ? '最快 ' + best.bestTime.toFixed(1) + ' 秒' : '暂无用时' }}</text>
          <text class="sprint-best-global">全局最佳 {{ globalBest.bestCorrect }} 题 · 连击 {{ globalBest.bestCombo }}</text>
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
import { onLoad, onShow, onHide, onBackPress } from '@dcloudio/uni-app'
import { useGameStore, beginRun } from '../../stores'
import { useUserStore } from '../../stores/user'
import {
  buildVolumeSprintQuestions,
  normalizeSprintBest,
  mergeAllSprintBest,
  DEFAULT_SPRINT_BEST,
  SPRINT_SECONDS,
  SPRINT_TOTAL,
  SPRINT_RECORD_COINS
} from '../../utils/sprintQuiz'
import { loadQuestionsByVolume } from '../quizKit/questionLoader'
import { getSubjectVolumes } from '../quizKit/quizBooks'
import { getLoaderVolume } from '../quizKit/quizPrefetch'
import { calculateStats, checkAchievements } from '../../utils/achievements'
import { readSprintVolume, takeSprintPick, saveSprintVolume, sprintVolumeKey, sprintVolumeLabel } from '../../utils/sprintVolume'
import { getImageUrl } from '../../utils/questionConfig'
import { claimGrant, markGrantPaid, releaseGrant } from '../../utils/grantLedger'
import SettleConfetti from '../../components/SettleConfetti.vue'
import { playAnswer, playReward, playAchievement, setBgmScene, flushSfx } from '../../utils/sfx'

const store = useGameStore()
const userStore = useUserStore()

const state = ref('ready')
const questions = ref([])
const index = ref(0)
const selectedIndex = ref(-1)
const feedback = ref('')
const combo = ref(0)
const maxCombo = ref(0)
const correctCount = ref(0)
const totalTime = ref(0)
// 结算礼花档位：≥90% 长档，80–89% 短档
const celebrationTier = ref('')
const remaining = ref(SPRINT_SECONDS)
const best = ref({ ...DEFAULT_SPRINT_BEST })
// 本局实际入账金币：结算页展示与 addCoins 使用同一个值
const roundCoins = ref(0)
// 本册刷新了纪录，但今天已经发过金币
const coinBlocked = ref(false)
// 当前冲刺册（配置 key），默认跟随最近打开的册
const volume = ref(readSprintVolume())
const volumeLabel = computed(() => sprintVolumeLabel(volume.value))
const volumeBest = computed(() => normalizeSprintBest(
  (store.sprintBestByVolume || {})[sprintVolumeKey(volume.value)]
))
const globalBest = computed(() => mergeAllSprintBest(store.sprintBest, store.sprintBestByVolume))

let timerId = null
let advanceTimerId = null
let questionStart = 0
let deadline = 0
let locked = false
let savedOnce = false
// 退出确认中：避免连点弹出多个 modal
let exitConfirming = false
// 已确认退出：清掉未结算的定时器后不再结算
let exiting = false

const SUBJECT_LABELS = { history: '历史', geography: '地理', morality: '道法', biology: '生物', chemistry: '化学' }

const currentQuestion = computed(() => questions.value[index.value] || {})
const currentSubjectLabel = computed(() => SUBJECT_LABELS[currentQuestion.value.__subject] || '')
// 图片题配图：题库只存相对路径，交给 getImageUrl 统一 H5/小程序与 png→webp 映射
const questionImageUrl = computed(() => {
  const q = currentQuestion.value
  return q && q.image ? getImageUrl(q.image) : ''
})

function previewQuestionImage() {
  if (!questionImageUrl.value) return
  uni.previewImage({ urls: [questionImageUrl.value], current: questionImageUrl.value })
}
const options = computed(() => {
  const q = currentQuestion.value
  if (!q) return []
  if (q.type === 'judge') return ['正确', '错误']
  return Array.isArray(q.options) ? q.options : []
})
const correctIndex = computed(() => {
  const q = currentQuestion.value
  if (!q) return -1
  // 判断题答案兼容字符串/数字形态，避免题库里 'true'/1 被判成错误
  if (q.type === 'judge') return (q.answer === true || q.answer === 'true' || q.answer === 1 || q.answer === '正确') ? 0 : 1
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
  if (advanceTimerId) {
    clearTimeout(advanceTimerId)
    advanceTimerId = null
  }
}

function tick() {
  let left = (deadline - Date.now()) / 1000
  // 系统时间回拨会让剩余时间跳成几十万秒（实测 3 天 = 259208 秒），
  // 同时把 deadline 夹回「现在 + 单题时长」，否则整局不再超时
  if (left > SPRINT_SECONDS) {
    deadline = Date.now() + SPRINT_SECONDS * 1000
    left = SPRINT_SECONDS
  }
  remaining.value = Math.max(0, Math.min(SPRINT_SECONDS, left))
  if (left <= 0) {
    clearTimer()
    submit(null)
  }
}

// 切后台/切标签暂停：记下暂停那一刻的剩余时间，回前台按原剩余时间继续。
// 不用「暂停时长补回 deadline」的写法：系统时间前跳时补偿会顶到满 10 秒，
// 反复切后台就能把单题时间续满；按剩余时间恢复则暂停不会多出任何作答时间。
let pausedAt = 0
let pausedRemaining = -1
// 判题反馈窗口（450ms 后自动下一题）也要能暂停，否则下一题在后台开跑、回前台直接判超时记错
let advanceDueAt = 0
let pausedAdvance = -1
function pauseRunTimer() {
  if (state.value !== 'quiz' || pausedAt) return
  pausedAt = Date.now()
  if (advanceTimerId) {
    clearTimeout(advanceTimerId)
    advanceTimerId = null
    pausedAdvance = Math.max(0, advanceDueAt - Date.now())
  } else if (!locked) {
    pausedRemaining = Math.max(0, deadline - Date.now())
  }
  if (timerId) {
    clearInterval(timerId)
    timerId = null
  }
}
function resumeRunTimer() {
  if (!pausedAt) return
  pausedAt = 0
  if (state.value !== 'quiz' || exiting) return
  // 判题反馈窗口：只把「下一题」的剩余等待补回来，不推进本题 deadline
  if (pausedAdvance >= 0) {
    const wait = pausedAdvance
    pausedAdvance = -1
    advanceDueAt = Date.now() + wait
    advanceTimerId = setTimeout(nextQuestion, wait)
    return
  }
  if (locked || pausedRemaining < 0) return
  // 只恢复暂停前的剩余秒数：切后台既不判超时，也不会因为暂停把时间变多
  const left = Math.min(pausedRemaining, SPRINT_SECONDS * 1000)
  pausedRemaining = -1
  deadline = Date.now() + left
  // 题起点同批后移，已用时间口径保持连续（单题统计时长不把后台时间算进去）
  questionStart = Date.now() - Math.max(0, SPRINT_SECONDS * 1000 - left)
  if (!timerId) timerId = setInterval(tick, 100)
  tick()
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
  // 暂停中开新题不启定时器，回前台由 resumeRunTimer 统一续跑
  if (!pausedAt) timerId = setInterval(tick, 100)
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
  // 冲刺赛只留错题本与累计答题/学习日：不写复习队列，也不写答题历史；
  // 答对回补心情已并进 recordAnswer 的同一次保存，这里不再单独写用户层
  store.recordSprintAnswer(isCorrect, q)
  const beforeCombo = combo.value
  if (isCorrect) {
    correctCount.value += 1
    combo.value += 1
    if (combo.value > maxCombo.value) maxCombo.value = combo.value
  } else {
    combo.value = 0
  }
  playAnswer(isCorrect, isCorrect ? combo.value : beforeCombo)

  // 记下这 450ms 窗口的到期时刻：期间切后台要能暂停并原样续上，不能回前台直接判超时
  advanceDueAt = Date.now() + 450
  advanceTimerId = setTimeout(nextQuestion, 450)
}

function nextQuestion() {
  advanceTimerId = null
  if (exiting) return
  if (index.value + 1 >= questions.value.length) {
    finish()
    return
  }
  index.value += 1
  startQuestion()
}

async function finish() {
  if (exiting) return
  clearTimer()
  totalTime.value = Math.round(totalTime.value * 10) / 10
  state.value = 'result'
  const acc = questions.value.length ? Math.round((correctCount.value / questions.value.length) * 100) : 0
  celebrationTier.value = acc >= 90 ? 'high' : (acc >= 80 ? 'low' : '')
  if (savedOnce) return
  savedOnce = true
  coinBlocked.value = false
  try {
    // 按册更新最佳：内存与存档同源，避免后续任意一次存档把旧值写回
    const { next, changed } = store.updateSprintBest(sprintVolumeKey(volume.value), {
      correct: correctCount.value,
      maxCombo: maxCombo.value,
      totalTime: totalTime.value
    })
    best.value = next
    // 本册刷新纪录才发金币，且每天最多一次；两个标签同时刷新纪录时由账本互斥。
    // 先取到账本再写日期：账本写失败时日期保持不变，当天仍可重试，不会吞掉额度
    const today = store.getTodayStr()
    const dateFree = store.sprintCoinDate !== today
    const grantId = `sprint-record:${today}`
    const granted = changed && dateFree && await claimGrant(grantId)
    const canPay = granted && store.claimSprintCoin(today)
    coinBlocked.value = changed && !canPay
    roundCoins.value = canPay ? SPRINT_RECORD_COINS : 0
    // 占到账本却没发成（写日期失败）：撤销占位，当天重试仍可领取
    if (granted && !canPay) releaseGrant(grantId)
    if (roundCoins.value > 0) {
      try {
        userStore.addCoins(roundCoins.value)
      } catch (e) {
        releaseGrant(grantId)
        throw e
      }
      // 入账成功才置 paid，供其他标签/重启判定当天已发
      markGrantPaid(grantId)
      playReward()
      uni.showToast({ title: `本册新纪录 +${roundCoins.value} 金币`, icon: 'none' })
    }
    // 成就检查：一次性解锁，奖励由 achievementRewardPaid 账本去重（跨端按并集合并）
    try {
      const unlocked = checkAchievements(store.achievements, calculateStats(store))
      if (unlocked.length > 0) {
        // 与金币提示音错开，避免结算瞬间两层音效重叠
        setTimeout(playAchievement, 500)
        unlocked.forEach((ach) => {
          if (!store.achievements.includes(ach.id)) store.achievements.push(ach.id)
        })
        store.saveToStorage()
      }
    } catch (e) {}
  } catch (e) {
    best.value = normalizeSprintBest(null)
  }
}

async function loadExtraVolumes(subject, loaderVolume, primary) {
  if (primary.length >= SPRINT_TOTAL) return []
  const entries = getSubjectVolumes(subject)
  const currentIndex = entries.findIndex(item => item.volume === loaderVolume)
  const order = []
  if (currentIndex >= 0) {
    for (let distance = 1; distance < entries.length; distance++) {
      if (currentIndex - distance >= 0) order.push(entries[currentIndex - distance])
      if (currentIndex + distance < entries.length) order.push(entries[currentIndex + distance])
    }
  } else {
    entries.forEach(item => order.push(item))
  }
  const extras = []
  let total = primary.length
  for (const entry of order) {
    if (total >= SPRINT_TOTAL) break
    if (!entry || entry.volume === loaderVolume || entry.empty) continue
    const list = await loadQuestionsByVolume(subject, entry.volume)
    if (!Array.isArray(list) || list.length === 0) continue
    extras.push(list.map(q => ({ ...q, __subject: subject })))
    total += list.length
  }
  return extras
}

async function startRun() {
  if (state.value === 'loading') return
  saveSprintVolume(volume.value)
  state.value = 'loading'
  try {
    const subject = volume.value.subject
    const loaderVolume = getLoaderVolume(subject, volume.value.volume)
    const primary = (await loadQuestionsByVolume(subject, loaderVolume) || [])
      .map(q => ({ ...q, __subject: subject }))
    // 本册不足 15 题时，用同科相邻册补满，不缩题量
    const extras = await loadExtraVolumes(subject, loaderVolume, primary)
    const list = buildVolumeSprintQuestions(
      primary,
      extras,
      store.getTodayStr(),
      sprintVolumeKey(volume.value)
    )
    if (list.length === 0) {
      state.value = 'error'
      return
    }
    // 清掉上一轮会话计数
    store.resetGame()
    // 与其他入口一致领取 runId：resetGame 会清答题页的 levelSessionKey，
    // 只有换了 runId，答题页回到前台时才能识别出「本局已被顶掉」
    beginRun('sprint')
    questions.value = list
    index.value = 0
    combo.value = 0
    maxCombo.value = 0
    correctCount.value = 0
    totalTime.value = 0
    roundCoins.value = 0
    coinBlocked.value = false
    celebrationTier.value = ''
    savedOnce = false
    best.value = volumeBest.value
    state.value = 'quiz'
    startQuestion()
  } catch (e) {
    console.error('[Sprint] load failed:', e)
    state.value = 'error'
  }
}

function pickVolume() {
  uni.navigateTo({ url: '/packageQuiz/volume-select/volume-select?mode=sprint' })
}

function restart() {
  exiting = false
  index.value = 0
  combo.value = 0
  maxCombo.value = 0
  correctCount.value = 0
  totalTime.value = 0
  roundCoins.value = 0
  coinBlocked.value = false
  savedOnce = false
  state.value = 'quiz'
  startQuestion()
}

// 系统返回与页内「退出」同一口径：答题中先二次确认，不直接丢整局
onBackPress(() => {
  if (state.value !== 'quiz') return false
  confirmExit()
  return true
})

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
      exiting = true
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

// 从选册页返回：应用临时选择，回到启动面板等待开始
onShow(() => {
  // 答题/冲刺场景切到有节奏的 BGM
  setBgmScene('rhythm')
  // 从后台回来：先续跑被暂停的计时，再处理选册返回
  resumeRunTimer()
  const pick = takeSprintPick()
  if (!pick) return
  volume.value = pick
  saveSprintVolume(pick)
  state.value = 'ready'
  best.value = volumeBest.value
})

onHide(() => {
  // 离开页面：暂停计时并收掉未播完的反馈音，音乐回到舒缓场景
  pauseRunTimer()
  flushSfx()
  setBgmScene('calm')
})

// H5 下切标签不触发 onHide 时同样按可见性暂停恢复
let visibilityHandler = null
if (typeof document !== 'undefined' && document.addEventListener) {
  visibilityHandler = () => {
    if (document.hidden) pauseRunTimer()
    else resumeRunTimer()
  }
  document.addEventListener('visibilitychange', visibilityHandler)
}

onUnmounted(() => {
  clearTimer()
  if (visibilityHandler && typeof document !== 'undefined' && document.removeEventListener) {
    document.removeEventListener('visibilitychange', visibilityHandler)
    visibilityHandler = null
  }
})
</script>

<style lang="scss" scoped>
.sprint-page {
  min-height: calc(100 * var(--vh1));
  /* #ifdef H5 */
  /* H5 自带 44px 页面标题栏（pages.json 已配 navigationBarTitleText），
     再按 100vh 撑满会在三档状态下多出 44px 空白可滚动 */
  min-height: calc(100 * var(--vh1) - 44px);
  /* #endif */
  background: $c-bg;
  padding: $spr-32 $spr-24 $spr-48;
  box-sizing: border-box;
}
/* 结算态占满可视区并垂直居中：上下留白对称，不再让空白全堆在卡片下方 */
.sprint-page.is-result {
  min-height: calc(100 * var(--vh1));
  /* #ifdef H5 */
  min-height: calc(100 * var(--vh1) - 44px);
  /* #endif */
  /* 上下内边距取同值，保证居中后上下留白严格对称 */
  padding-top: $spr-48;
  padding-bottom: $spr-48;
  display: flex;
  flex-direction: column;
}

.sprint-state {
  min-height: calc(60 * var(--vh1));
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
  min-height: 44px;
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
  color: $c-brand-ink;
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
.sprint-combo.active .sprint-combo-text { color: $c-brand-ink; font-weight: bold; }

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
  background: $c-surface;
  border-radius: $rr-16;
  padding: $spr-32 $spr-24;
  box-shadow: $shadow-1;
}

.sprint-figure {
  margin-top: $spr-16;
  text-align: center;
}

.sprint-image {
  width: 100%;
  border-radius: $rr-12;
}
.sprint-question-text { font-size: $fsr-32; color: $c-gray-900; line-height: 1.6; }

.sprint-options { margin-top: $spr-24; }

.sprint-option {
  display: flex;
  align-items: center;
  background: $c-surface;
  border: 2rpx solid $c-line;
  border-radius: $rr-16;
  padding: $spr-24 $spr-16;
  margin-bottom: $spr-16;
}
.sprint-option.selected { border-color: $c-brand-ink; }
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
  /* 容器按结算卡内容高度收缩，再由 auto 外边距在页面里垂直居中；
     卡片比可视区高时 auto 退化为 0，不会把顶部裁掉 */
  min-height: 0;
  margin: auto 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 启动面板：先确认当前册，再开始冲刺 */
.sprint-ready {
  min-height: calc(70 * var(--vh1));
  display: flex;
  align-items: center;
  justify-content: center;
}
.sprint-ready-card {
  width: 100%;
  background: $c-surface;
  border-radius: $rr-24;
  padding: $spr-40 $spr-24;
  box-shadow: $shadow-1;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.sprint-ready-title {
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-gray-900;
}
.sprint-ready-desc {
  margin-top: $spr-8;
  font-size: $fsr-24;
  color: $c-gray-500;
}
.sprint-volume-chip {
  margin-top: $spr-24;
  display: flex;
  align-items: center;
  background: $c-brand-soft;
  border: 1rpx dashed $c-brand;
  border-radius: $rr-40;
  padding: 14rpx $spr-24;
}
.sprint-volume-label { font-size: $fsr-24; color: $c-gray-500; }
.sprint-volume-value {
  margin-left: $spr-8;
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-brand-ink;
}
.sprint-volume-switch {
  margin-left: $spr-16;
  font-size: $fsr-24;
  color: $c-brand-ink;
}
.sprint-volume-best {
  margin-top: $spr-16;
  font-size: $fsr-24;
  color: $c-gray-500;
}
.sprint-ready .sprint-btn {
  width: 100%;
  margin-top: $spr-32;
}
.sprint-ready .sprint-btn.ghost { margin-top: $spr-16; }

.sprint-result-volume {
  display: block;
  margin-top: $spr-8;
  text-align: center;
  font-size: $fsr-24;
  color: $c-gray-500;
}
.sprint-result-card {
  position: relative;
  width: 100%;
  background: $c-surface;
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
.sprint-result-value { font-size: $fsr-40; font-weight: bold; color: $c-brand-ink; }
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
.sprint-coin-label { font-size: $fsr-24; color: $c-brand-ink; }
.sprint-coin-value {
  margin-left: $spr-8;
  font-size: $fsr-40;
  font-weight: bold;
  color: $c-brand-ink;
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
  border-top: 1rpx dashed $c-line;
  text-align: center;
}
.sprint-best-title {
  display: block;
  font-size: $fsr-24;
  font-weight: bold;
  color: $c-gray-900;
}
.sprint-best-text { display: block; margin-top: $spr-8; font-size: $fsr-24; color: $c-gray-500; }
.sprint-best-global { display: block; margin-top: $spr-8; font-size: $fsr-24; color: $c-gray-400; }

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
  background: $c-surface;
  border: 2rpx solid $c-brand;
}
.sprint-btn-text { font-size: $fsr-28; color: $c-white; font-weight: bold; }
.sprint-btn-text.ghost { color: $c-brand-ink; }

</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="packageQuiz/sprint/sprint"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
