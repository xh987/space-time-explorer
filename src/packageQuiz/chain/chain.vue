<template>
  <view class="page">
    <view class="head">
      <text class="crumb">{{ crumb }}</text>
      <view class="head-row">
        <text class="title">{{ title }}</text>
        <text class="step">{{ phase === 'sort' ? '第 1 步 / 共 2 步' : '第 2 步 / 共 2 步' }}</text>
      </view>
      <view class="head-sub">
        <text class="hint">{{ hint }}</text>
        <text class="progress">已理顺 {{ clarified }}/{{ lessonTotal }}</text>
      </view>
      <text class="local-note">本机进度 · 不随账号同步</text>
    </view>

    <view v-if="loading" class="state"><text class="state-text">正在整理这一课的链路…</text></view>
    <view v-else-if="failed" class="state">
      <text class="state-text">{{ failedText }}</text>
      <button class="state-btn" @click="backToCard">回卡面</button>
    </view>

    <template v-else>
      <view class="body">
        <!-- 第一步：排链 -->
        <template v-if="phase === 'sort'">
          <view class="slots" :class="{ shake: shaking }">
            <view
              v-for="(slot, index) in slots"
              :key="'s' + index"
              class="slot"
              :class="{
                filled: !!slot,
                ok: slot && revealed && index < revealedCount,
                bad: slot && sortBadFrom >= 0 && index >= sortBadFrom && !revealed
              }"
              @click="takeBack(index)"
            >
              <text class="slot-no">{{ index + 1 }}</text>
              <view class="slot-main">
                <text v-if="slot" class="slot-text">{{ slot.text }}</text>
                <text v-else class="slot-empty">点下方节点填这里</text>
                <text v-if="slot && slotNotes[index]" class="slot-note">{{ slotNotes[index] }}</text>
              </view>
            </view>
          </view>

          <view v-if="!revealed" class="pool">
            <view
              v-for="node in remaining"
              :key="'p' + node.key"
              class="chip"
              @click="placeNode(node)"
            >
              <text class="chip-text">{{ node.text }}</text>
            </view>
          </view>

          <view v-if="sortMsg" class="tip" :class="sortFirstTryOk || sortFinalOk ? 'tip-ok' : 'tip-bad'">
            <text class="tip-text">{{ sortMsg }}</text>
            <text v-if="sortShowBack" class="tip-link" @click="backToCard">回卡面</text>
          </view>
          <view v-if="revealed && showOrigin" class="origin">
            <text class="origin-label">原句</text>
            <text class="origin-text">{{ originText }}</text>
          </view>
        </template>

        <!-- 第二步：补断点 -->
        <template v-else>
          <view class="slots">
            <view
              v-for="(text, index) in nodes"
              :key="'b' + index"
              class="slot filled"
              :class="{ gap: index === breakPuzzle.blankIndex && !breakFilled, ok: index === breakPuzzle.blankIndex && breakFilled }"
            >
              <text class="slot-no">{{ index + 1 }}</text>
              <view class="slot-main">
                <text v-if="index !== breakPuzzle.blankIndex || breakFilled" class="slot-text">{{ text }}</text>
                <text v-else class="slot-empty">这里断了一环</text>
                <text v-if="index === breakPuzzle.blankIndex && breakFilled && breakNote" class="slot-note">{{ breakNote }}</text>
              </view>
            </view>
          </view>

          <view class="options">
            <view
              v-for="option in breakPuzzle.options"
              :key="option.text"
              class="option"
              :class="{
                wrong: breakWrongTexts.indexOf(option.text) !== -1,
                ok: breakFilled && option.correct,
                hint: breakHint && option.correct && !breakFilled
              }"
              @click="selectOption(option)"
            >
              <text class="option-text">{{ option.text }}</text>
            </view>
          </view>

          <view v-if="breakMsg" class="tip" :class="breakTipOk ? 'tip-ok' : 'tip-bad'">
            <text class="tip-text">{{ breakMsg }}</text>
          </view>
        </template>
      </view>

      <view class="foot">
        <button
          v-if="phase === 'sort'"
          class="main-btn"
          :class="{ off: !allFilled }"
          @click="confirmSort"
        >{{ sortButton }}</button>
        <button v-else class="main-btn ghost" @click="backToCard">回卡面</button>
      </view>
    </template>

    <!-- 结算：页内弹层，不跳 result.vue，不发奖 -->
    <view v-if="settleVisible" class="mask" @click="settleVisible = false">
      <view class="settle" @click.stop>
        <view class="settle-bar"></view>
        <text class="settle-title">这一课理完了</text>
        <view class="settle-score">
          <text class="settle-num">{{ score }}</text>
          <text class="settle-total">/ 3 分</text>
        </view>
        <view class="settle-rows">
          <view class="settle-row">
            <text class="settle-label">排序</text>
            <text class="settle-value">{{ sortFirstTryOk ? '首试即对' : sortFinalOk ? '重试后对了' : '还没排对' }}</text>
          </view>
          <view class="settle-row">
            <text class="settle-label">补断点</text>
            <text class="settle-value">{{ breakFirstTryOk ? '一次选中' : '不是一次选中' }}</text>
          </view>
          <view class="settle-row">
            <text class="settle-label">本局用时</text>
            <text class="settle-value">{{ durationText }}</text>
          </view>
          <view class="settle-row">
            <text class="settle-label">已理顺</text>
            <text class="settle-value">{{ clarified }}/{{ lessonTotal }}</text>
          </view>
        </view>
        <text class="settle-note">本页只理结构，不计分不发奖，不写错题</text>
        <view class="settle-actions">
          <button class="settle-btn ghost" @click="restart">再理一遍</button>
          <button class="settle-btn" @click="backToCard">回卡面</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { onLoad, onShow, onBackPress, onUnload } from '@dcloudio/uni-app'
import { getCardPool } from '@/utils/companion'
import { getCardItem, loadCardContent } from '@/utils/cardContent'
import { recordEvent } from '@/utils/eventLog'
import {
  CHAIN_MIN_NODES,
  buildBreakPuzzle,
  buildSortPuzzle,
  checkSortOrder,
  explainNode,
  hashSeed,
  isChainRoundActive,
  isClarifiedScore,
  scoreChain,
  splitChainNodes
} from '@/utils/chainGame'
import {
  getChainClarifiedCount,
  getChainLessonState,
  recordChainAbandon,
  recordChainFinish,
  recordChainStart
} from '@/utils/chainProgress'

const pool = getCardPool()
const poolMap = {}
pool.forEach((card) => { poolMap[card.id] = card })

const lessonTotal = 20
const card = ref(null)
const item = ref({})
const nodes = ref([])
const lessons = ref([])
const loading = ref(true)
const failed = ref(false)
const failedText = ref('没有找到这一课的链路')
const clarified = ref(getChainClarifiedCount())

const phase = ref('sort')
const sortTries = ref(0)
const sortFirstTryOk = ref(false)
const sortFinalOk = ref(false)
const revealed = ref(false)
const revealedCount = ref(0)
const slotNotes = ref([])
const sortBadFrom = ref(-1)
const sortMsg = ref('')
const sortShowBack = ref(false)
const shaking = ref(false)
const poolOrder = ref([])
const slots = ref([])

const breakPuzzle = ref({ blankIndex: 0, correctText: '', options: [] })
const breakWrongTexts = ref([])
const breakFilled = ref(false)
const breakHint = ref(false)
const breakMsg = ref('')
const breakNote = ref('')
const breakFirstTryOk = ref(false)
const breakTipOk = ref(false)

const settleVisible = ref(false)
const score = ref(0)
const durationText = ref('')
const startedAt = ref(0)
const sortStartedAt = ref(0)
const breakStartedAt = ref(0)
const finished = ref(false)

let revealTimer = null
let hintTimer = null
let settleTimer = null

const crumb = computed(() => {
  if (!card.value) return ''
  return `${card.value.subjectName} · ${card.value.volumeShort}`
})
const title = computed(() => {
  if (!card.value) return '理一理这一课'
  return `${card.value.chapterTag} ${card.value.name}`
})
const hint = computed(() => (phase.value === 'sort'
  ? '按先后顺序把这条线排好'
  : '线中间断了一环，点一个候选补上'))
const remaining = computed(() => poolOrder.value.filter((node) => !slots.value.some((slot) => slot && slot.key === node.key)))
const allFilled = computed(() => slots.value.length > 0 && slots.value.every(Boolean))
const sortButton = computed(() => {
  if (revealed.value) return '下一步'
  if (!allFilled.value) return '确认顺序'
  return sortTries.value === 0 ? '确认顺序' : '再确认一次'
})
const showOrigin = computed(() => revealed.value && sortTries.value >= 2 && !sortFinalOk.value)
const originText = computed(() => (typeof item.value.process === 'string' ? item.value.process : ''))
const roundActive = computed(() => isChainRoundActive({
  startedAt: startedAt.value,
  finished: finished.value,
  settleVisible: settleVisible.value
}))

function leavePage() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.redirectTo({ url: '/packageQuiz/volume-select/volume-select' })
}

function phaseSeconds() {
  const now = Date.now()
  return {
    seconds: Math.max(0, Math.round((now - startedAt.value) / 1000)),
    sortSec: sortStartedAt.value ? Math.max(0, Math.round(((breakStartedAt.value || now) - sortStartedAt.value) / 1000)) : 0,
    breakSec: breakStartedAt.value ? Math.max(0, Math.round((now - breakStartedAt.value) / 1000)) : 0
  }
}

function abandonRound() {
  if (!roundActive.value) return
  finished.value = true
  recordChainAbandon({ cardId: card.value.id, phase: phase.value, ...phaseSeconds() })
  recordEvent('chain', 'abandon')
}

onBackPress(() => {
  if (settleVisible.value) {
    settleVisible.value = false
    return true
  }
  if (roundActive.value) {
    uni.showModal({
      title: '退出本局？',
      content: '本局还没有结算，退出后不会计入成绩；已进入次数会保留。',
      confirmText: '退出',
      cancelText: '继续',
      success: (res) => {
        if (!res.confirm) return
        abandonRound()
        leavePage()
      }
    })
    return true
  }
  if (getCurrentPages().length > 1) return false
  uni.redirectTo({ url: '/packageQuiz/volume-select/volume-select' })
  return true
})

function prefersReduced() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function clearTimers() {
  if (revealTimer) {
    clearInterval(revealTimer)
    revealTimer = null
  }
  if (hintTimer) {
    clearTimeout(hintTimer)
    hintTimer = null
  }
  if (settleTimer) {
    clearTimeout(settleTimer)
    settleTimer = null
  }
}

/** 绿点依次点亮：单节点最长 120ms，整条不超过 600ms；降级时直接全亮 */
function playReveal(count) {
  if (revealTimer) {
    clearInterval(revealTimer)
    revealTimer = null
  }
  if (prefersReduced()) {
    revealedCount.value = count
    return
  }
  const step = Math.min(120, Math.max(30, Math.floor(600 / Math.max(count, 1))))
  let lit = 0
  revealedCount.value = 0
  revealTimer = setInterval(() => {
    lit += 1
    revealedCount.value = lit
    if (lit >= count) {
      clearInterval(revealTimer)
      revealTimer = null
    }
  }, step)
}

function startRound() {
  clearTimers()
  phase.value = 'sort'
  sortTries.value = 0
  sortFirstTryOk.value = false
  sortFinalOk.value = false
  revealed.value = false
  revealedCount.value = 0
  slotNotes.value = []
  sortBadFrom.value = -1
  sortMsg.value = ''
  sortShowBack.value = false
  shaking.value = false
  breakPuzzle.value = { blankIndex: 0, correctText: '', options: [] }
  breakWrongTexts.value = []
  breakFilled.value = false
  breakHint.value = false
  breakMsg.value = ''
  breakNote.value = ''
  breakFirstTryOk.value = false
  breakTipOk.value = false
  settleVisible.value = false
  score.value = 0
  durationText.value = ''

  const puzzle = buildSortPuzzle(nodes.value, hashSeed(card.value.id))
  poolOrder.value = puzzle.pool
  slots.value = new Array(puzzle.count).fill(null)
  startedAt.value = Date.now()
  sortStartedAt.value = startedAt.value
  breakStartedAt.value = 0
  finished.value = false
  recordChainStart(card.value.id)
  recordEvent('chain', 'start')
}

function placeNode(node) {
  if (revealed.value) return
  const index = slots.value.findIndex((slot) => !slot)
  if (index === -1) return
  const next = slots.value.slice()
  next[index] = node
  slots.value = next
  clearSortWrong()
}

function takeBack(index) {
  if (revealed.value) return
  if (!slots.value[index]) return
  const next = slots.value.slice()
  next[index] = null
  slots.value = next
  clearSortWrong()
}

function clearSortWrong() {
  if (sortBadFrom.value !== -1) sortBadFrom.value = -1
  if (sortMsg.value && !revealed.value) sortMsg.value = ''
  sortShowBack.value = false
}

function confirmSort() {
  if (revealed.value) {
    startBreak()
    return
  }
  if (!allFilled.value) return
  const order = slots.value.map((slot) => slot.key)
  const result = checkSortOrder(order)

  if (sortTries.value === 0) {
    if (result.ok) {
      sortFirstTryOk.value = true
      sortFinalOk.value = true
      revealed.value = true
      sortMsg.value = '顺序对了'
      sortShowBack.value = false
      playReveal(nodes.value.length)
      recordEvent('chain', 'sort-ok')
      return
    }
    sortTries.value = 1
    sortBadFrom.value = result.firstWrong
    sortMsg.value = `第 ${result.firstWrong + 1} 步起不对，再看一眼`
    sortShowBack.value = true
    shaking.value = true
    setTimeout(() => { shaking.value = false }, 420)
    recordEvent('chain', 'sort-retry')
    return
  }

  sortTries.value = 2
  revealed.value = true
  sortShowBack.value = false
  if (result.ok) {
    sortFinalOk.value = true
    sortMsg.value = '顺序对了'
    recordEvent('chain', 'sort-ok')
  } else {
    sortFinalOk.value = false
    sortMsg.value = '顺序还差一点，这是正确的一条'
    recordEvent('chain', 'sort-fail')
    const fixed = nodes.value.map((text, key) => ({ key, text }))
    slots.value = fixed
    slotNotes.value = nodes.value.map((text, index) => explainNode(text, item.value, index, nodes.value.length))
  }
  playReveal(nodes.value.length)
}

function startBreak() {
  phase.value = 'break'
  breakStartedAt.value = Date.now()
  breakPuzzle.value = buildBreakPuzzle({
    cardId: card.value.id,
    nodes: nodes.value,
    lessons: lessons.value,
    seed: hashSeed(card.value.id)
  })
}

function selectOption(option) {
  if (breakFilled.value) return
  if (breakWrongTexts.value.indexOf(option.text) !== -1) return
  if (option.correct) {
    if (breakWrongTexts.value.length === 0) breakFirstTryOk.value = true
    breakFilled.value = true
    breakHint.value = false
    breakTipOk.value = true
    breakMsg.value = breakFirstTryOk.value ? '补上了，一次就选中' : '补上了'
    breakNote.value = explainNode(breakPuzzle.value.correctText, item.value, breakPuzzle.value.blankIndex, nodes.value.length)
    recordEvent('chain', breakFirstTryOk.value ? 'break-ok' : 'break-miss')
    settleTimer = setTimeout(finishRound, 800)
    return
  }

  breakWrongTexts.value = breakWrongTexts.value.concat(option.text)
  breakTipOk.value = false
  recordEvent('chain', 'break-miss')
  if (breakWrongTexts.value.length >= 3) {
    breakFilled.value = true
    breakHint.value = false
    breakMsg.value = '三次都没补对，正确的一项是它'
    breakNote.value = explainNode(breakPuzzle.value.correctText, item.value, breakPuzzle.value.blankIndex, nodes.value.length)
    settleTimer = setTimeout(finishRound, 1000)
    return
  }
  breakMsg.value = `不是这一项，还剩 ${3 - breakWrongTexts.value.length} 次`
  if (hintTimer) clearTimeout(hintTimer)
  hintTimer = setTimeout(() => { breakHint.value = true }, 1200)
}

function finishRound() {
  if (settleTimer) {
    clearTimeout(settleTimer)
    settleTimer = null
  }
  breakHint.value = false
  const seconds = Math.max(0, Math.round((Date.now() - startedAt.value) / 1000))
  const finalScore = scoreChain({
    sortFirstTryOk: sortFirstTryOk.value,
    sortFinalOk: sortFinalOk.value,
    breakFirstTryOk: breakFirstTryOk.value
  })
  const sortSec = sortStartedAt.value ? Math.max(0, Math.round((breakStartedAt.value - sortStartedAt.value) / 1000)) : 0
  const breakSec = breakStartedAt.value ? Math.max(0, Math.round((Date.now() - breakStartedAt.value) / 1000)) : 0
  const retries = sortTries.value + breakWrongTexts.value.length
  // 结算前先取一次旧值：只在「首次达到 2 分」时才应该让 X +1
  const before = getChainLessonState(card.value.id).clarified
  recordChainFinish({
    cardId: card.value.id,
    score: finalScore,
    seconds,
    sortFirstTry: sortFirstTryOk.value,
    breakFirstTry: breakFirstTryOk.value,
    sortSec,
    breakSec,
    retries
  })
  const after = getChainLessonState(card.value.id).clarified
  if (!before && after && isClarifiedScore(finalScore)) {
    clarified.value = getChainClarifiedCount()
  }
  score.value = finalScore
  durationText.value = formatDuration(seconds)
  settleVisible.value = true
  finished.value = true
  recordEvent('chain', 'finish')
}

function formatDuration(sec) {
  const n = Math.max(0, Math.round(Number(sec) || 0))
  if (n < 60) return `${n} 秒`
  const m = Math.floor(n / 60)
  const s = n % 60
  return s ? `${m} 分 ${s} 秒` : `${m} 分`
}

function restart() {
  settleVisible.value = false
  startRound()
}

function backToCard() {
  const target = card.value
  if (!target) {
    uni.redirectTo({ url: '/packageQuiz/volume-select/volume-select' })
    return
  }
  uni.navigateTo({
    url: `/packageQuiz/knowledge-atlas/knowledge-atlas?subject=${target.subject}&volume=${target.volume}&chapter=${target.chapter}`
  })
}

async function boot() {
  const ok = await loadCardContent('history')
  if (!ok) {
    loading.value = false
    failed.value = true
    failedText.value = '需要先联网打开一次本课卡面'
    return
  }
  item.value = getCardItem(card.value) || {}
  nodes.value = splitChainNodes(item.value.process)
  if (nodes.value.length < CHAIN_MIN_NODES) {
    loading.value = false
    failed.value = true
    failedText.value = '这一课暂时没有可排的链路'
    return
  }
  lessons.value = pool
    .filter((row) => row.subject === 'history' && row.volume === 'upper')
    .map((row) => ({ id: row.id, nodes: splitChainNodes((getCardItem(row) || {}).process) }))
  clarified.value = getChainClarifiedCount()
  loading.value = false
  startRound()
}

onLoad((options) => {
  const id = options && options.card ? String(options.card) : ''
  const hit = poolMap[id] || null
  if (!hit || hit.subject !== 'history' || hit.volume !== 'upper') {
    loading.value = false
    failed.value = true
    failedText.value = '这一课暂时没有可排的链路'
    return
  }
  card.value = hit
  boot()
})

onShow(() => {
  clarified.value = getChainClarifiedCount()
})

onUnload(() => {
  if (roundActive.value && card.value) {
    finished.value = true
    recordChainAbandon({ cardId: card.value.id, phase: phase.value, ...phaseSeconds() })
    recordEvent('chain', 'abandon-unload')
  }
  clearTimers()
})
onUnmounted(clearTimers)
</script>

<style scoped>
.page {
  height: calc(100 * var(--vh1));
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  background: var(--c-page);
  padding: 20rpx 24rpx calc(20rpx + env(safe-area-inset-bottom));
}
/* H5 的页面标题栏在视口内占 44px，100vh 会多出这一截，底部按钮被推出屏幕 */
/* #ifdef H5 */
.page {
  height: calc(100 * var(--vh1) - 44px);
}
/* #endif */

.head {
  flex: 0 0 auto;
}
.crumb {
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.head-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 6rpx;
}
.title {
  flex: 1;
  min-width: 0;
  font-size: 34rpx;
  font-weight: 700;
  color: var(--c-ink);
  line-height: 1.3;
}
.step {
  flex-shrink: 0;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.head-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 6rpx;
}
.hint {
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.progress {
  flex-shrink: 0;
  font-size: 24rpx;
  color: var(--c-brand-ink);
}
.local-note {
  display: block;
  margin-top: 6rpx;
  font-size: 20rpx;
  color: var(--c-ink-4);
}

/* 中区：内容多时只滚这里，底部按钮始终可见 */
.body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  margin-top: 16rpx;
}

.slots {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.slot {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  min-height: 64rpx;
  box-sizing: border-box;
  padding: 10rpx 16rpx;
  background: var(--c-surface);
  border: 1rpx dashed var(--c-line);
  border-radius: 14rpx;
}
.slot.filled {
  border-style: solid;
}
.slot.gap {
  border-color: var(--c-brand);
  border-style: dashed;
  background: var(--c-brand-soft);
}
.slot.ok {
  border-color: var(--c-success);
  background: var(--c-success-bg);
}
.slot.bad {
  border-color: var(--c-error);
  background: var(--c-error-bg);
}
.slot-no {
  width: 36rpx;
  flex-shrink: 0;
  font-size: 24rpx;
  line-height: 36rpx;
  color: var(--c-ink-3);
  text-align: right;
}
.slot-main {
  flex: 1;
  min-width: 0;
}
.slot-text {
  font-size: 26rpx;
  line-height: 1.35;
  color: var(--c-ink);
  word-break: break-all;
}
.slot.ok .slot-text {
  color: var(--c-success-text);
}
.slot.bad .slot-text {
  color: var(--c-error-text);
}
.slot-empty {
  font-size: 24rpx;
  line-height: 1.35;
  color: var(--c-ink-3);
}
.slot-note {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.4;
  color: var(--c-ink-3);
}

.pool {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 14rpx;
}
.chip {
  max-width: 100%;
  box-sizing: border-box;
  padding: 8rpx 16rpx;
  background: var(--c-surface);
  border: 1rpx solid var(--c-line);
  border-radius: 12rpx;
}
.chip-text {
  font-size: 24rpx;
  line-height: 1.35;
  color: var(--c-ink);
}

.tip {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 12rpx;
  padding: 10rpx 16rpx;
  border-radius: 12rpx;
  font-size: 24rpx;
}
.tip-bad {
  background: var(--c-error-bg);
}
.tip-ok {
  background: var(--c-success-bg);
}
.tip-text {
  flex: 1;
  font-size: 24rpx;
  line-height: 1.4;
  color: var(--c-ink);
}
.tip-link {
  flex-shrink: 0;
  font-size: 24rpx;
  color: var(--c-brand-ink);
}

.origin {
  margin-top: 12rpx;
  padding: 12rpx 16rpx;
  background: var(--c-surface-2);
  border-radius: 12rpx;
}
.origin-label {
  display: block;
  font-size: 22rpx;
  color: var(--c-ink-3);
}
.origin-text {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink-2);
}

.options {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  margin-top: 14rpx;
}
.option {
  padding: 12rpx 16rpx;
  background: var(--c-surface);
  border: 1rpx solid var(--c-line);
  border-radius: 14rpx;
}
.option-text {
  font-size: 25rpx;
  line-height: 1.4;
  color: var(--c-ink);
}
.option.wrong {
  background: var(--c-error-bg);
  border-color: var(--c-error);
}
.option.wrong .option-text {
  color: var(--c-error-text);
}
.option.ok {
  background: var(--c-success-bg);
  border-color: var(--c-success);
}
.option.ok .option-text {
  color: var(--c-success-text);
}
.option.hint {
  border-color: var(--c-brand);
  animation: chain-breath 1.2s ease-in-out infinite;
}

.foot {
  flex: 0 0 auto;
  padding-top: 12rpx;
}
.main-btn {
  margin: 0;
  height: 82rpx;
  line-height: 82rpx;
  border-radius: 999rpx;
  background: var(--c-brand);
  color: #fff;
  font-size: 28rpx;
  font-weight: 600;
}
.main-btn::after {
  border: none;
}
.main-btn.off {
  background: var(--c-surface-3);
  color: var(--c-ink-2);
}
.main-btn.ghost {
  background: var(--c-brand-soft);
  color: var(--c-brand-ink);
}

.state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60rpx 40rpx;
}
.state-text {
  font-size: 28rpx;
  color: var(--c-ink-3);
  text-align: center;
  line-height: 1.5;
}
.state-btn {
  margin-top: 24rpx;
  padding: 0 48rpx;
  height: 76rpx;
  line-height: 76rpx;
  border-radius: 999rpx;
  background: var(--c-brand);
  color: #fff;
  font-size: 26rpx;
}
.state-btn::after {
  border: none;
}

.mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  display: flex;
  align-items: flex-end;
  background: rgba(15, 23, 42, 0.42);
}
.settle {
  width: 100%;
  box-sizing: border-box;
  padding: 12rpx 28rpx calc(24rpx + env(safe-area-inset-bottom));
  background: var(--c-surface);
  border-radius: 28rpx 28rpx 0 0;
}
.settle-bar {
  width: 64rpx;
  height: 8rpx;
  border-radius: 4rpx;
  background: var(--c-line);
  margin: 4rpx auto 18rpx;
}
.settle-title {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
  color: var(--c-ink);
}
.settle-score {
  display: flex;
  align-items: baseline;
  margin-top: 12rpx;
}
.settle-num {
  font-size: 56rpx;
  line-height: 1;
  font-weight: 800;
  color: var(--c-brand-ink);
}
.settle-total {
  margin-left: 6rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.settle-rows {
  margin-top: 16rpx;
}
.settle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10rpx 0;
  border-bottom: 1rpx solid var(--c-line);
}
.settle-label {
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.settle-value {
  font-size: 24rpx;
  color: var(--c-ink);
}
.settle-note {
  display: block;
  margin-top: 14rpx;
  font-size: 22rpx;
  color: var(--c-ink-3);
}
.settle-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 22rpx;
}
.settle-btn {
  flex: 1;
  margin: 0;
  height: 82rpx;
  line-height: 82rpx;
  border-radius: 999rpx;
  background: var(--c-brand);
  color: #fff;
  font-size: 26rpx;
}
.settle-btn::after {
  border: none;
}
.settle-btn.ghost {
  background: var(--c-brand-soft);
  color: var(--c-brand-ink);
}

@keyframes chain-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-6rpx); }
  75% { transform: translateX(6rpx); }
}
@keyframes chain-breath {
  0%, 100% { box-shadow: 0 0 0 0 rgba(90, 103, 216, 0); }
  50% { box-shadow: 0 0 0 4rpx rgba(90, 103, 216, 0.28); }
}
.shake .slot.bad {
  animation: chain-shake 0.2s ease 1;
}

@media (prefers-reduced-motion: reduce) {
  .shake .slot.bad,
  .option.hint {
    animation: none;
  }
}

/* 平板：内容不必拉满，控制在可读宽度 */
@media (min-width: 768px) {
  .page {
    padding-left: 40rpx;
    padding-right: 40rpx;
  }
}
</style>
