<template>
  <view class="ts-mask" @tap="close">
    <view class="ts-sheet" @tap.stop>
      <view class="ts-head">
        <view class="ts-head-main">
          <text class="ts-title">⏳ 时间轴排序</text>
          <text class="ts-pilot">试点</text>
        </view>
        <text class="ts-close" @tap="close">✕</text>
      </view>

      <view v-if="sets.length > 1" class="ts-sets">
        <text
          v-for="(item, index) in sets"
          :key="item.id"
          class="ts-set-chip"
          :class="{ on: index === activeIndex }"
          @tap="selectSet(index)"
        >{{ item.title }}</text>
      </view>

      <text class="ts-theme">{{ currentSet.title }}</text>
      <text class="ts-sub">{{ currentSet.subtitle }}</text>
      <text class="ts-tip">先发生的放上面。点两张卡片即可交换它们的位置，排好后点「检查」。</text>

      <view class="ts-list">
        <view
          v-for="(ev, index) in order"
          :key="ev.id"
          class="ts-card"
          :class="cardClass(ev, index)"
          @tap="pick(index)"
        >
          <view class="ts-order">{{ index + 1 }}</view>
          <view class="ts-main">
            <view class="ts-title-row">
              <text class="ts-ico">{{ ev.icon }}</text>
              <text class="ts-ev-title">{{ ev.title }}</text>
            </view>
            <text class="ts-brief">{{ ev.brief }}</text>
            <text v-if="revealed" class="ts-date">📅 {{ ev.date }}</text>
            <text v-if="wrongHints[ev.id]" class="ts-hint">↪ {{ wrongHints[ev.id] }}</text>
          </view>
        </view>
      </view>

      <view class="ts-feedback" :class="feedbackTone">
        <text class="ts-feedback-text">{{ feedbackText }}</text>
      </view>

      <view class="ts-actions">
        <text class="ts-skip" @tap="close">跳过</text>
        <view class="ts-btn-row">
          <button class="ts-btn ghost" @tap="reshuffle">重排</button>
          <button v-if="status !== 'done'" class="ts-btn" @tap="check">检查</button>
          <button v-else class="ts-btn" @tap="nextOrClose">{{ hasNext ? '下一题' : '完成' }}</button>
        </view>
      </view>
      <text v-if="status === 'done'" class="ts-retry" @tap="reshuffle">再排一次</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { judgeTimelineOrder } from './timeline-sort-judge'

const props = defineProps({
  sets: { type: Array, default: () => [] }
})
const emit = defineEmits(['close'])

const activeIndex = ref(0)
const order = ref([])
const selectedIndex = ref(-1)
const status = ref('idle')
const feedback = ref('')
const wrongHints = ref({})
const revealed = ref(false)

const currentSet = computed(() => props.sets[activeIndex.value] || null)
const hasNext = computed(() => activeIndex.value < props.sets.length - 1)
const correctEvents = computed(() => (currentSet.value && currentSet.value.events) || [])

function shuffle(list) {
  const arr = list.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function sameOrder(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id) return false
  }
  return true
}

function resetSet(set) {
  const correct = (set && set.events) || []
  let next = shuffle(correct)
  // 一进来就是正确顺序会让「检查」失去意义，最多再洗 8 次
  let guard = 0
  while (correct.length > 1 && sameOrder(next, correct) && guard < 8) {
    next = shuffle(correct)
    guard++
  }
  order.value = next
  selectedIndex.value = -1
  status.value = 'idle'
  feedback.value = ''
  wrongHints.value = {}
  revealed.value = false
}

watch(
  () => props.sets,
  (list) => {
    activeIndex.value = 0
    resetSet(list && list[0])
  },
  { immediate: true }
)

function selectSet(index) {
  if (index === activeIndex.value) return
  activeIndex.value = index
  resetSet(props.sets[index])
}

function pick(index) {
  if (status.value === 'done') return
  if (selectedIndex.value === -1) {
    selectedIndex.value = index
    return
  }
  if (selectedIndex.value === index) {
    selectedIndex.value = -1
    return
  }
  const next = order.value.slice()
  const tmp = next[selectedIndex.value]
  next[selectedIndex.value] = next[index]
  next[index] = tmp
  order.value = next
  selectedIndex.value = -1
  // 重新排列后清掉上一次判错的状态，日期也重新藏起来
  status.value = 'idle'
  feedback.value = ''
  wrongHints.value = {}
  revealed.value = false
}

function cardClass(ev, index) {
  return {
    selected: selectedIndex.value === index,
    wrong: !!wrongHints.value[ev.id],
    right: status.value === 'done'
  }
}

const feedbackTone = computed(() => {
  if (status.value === 'done') return 'tone-done'
  if (status.value === 'wrong') return 'tone-wrong'
  return 'tone-idle'
})

const feedbackText = computed(() => {
  if (feedback.value) return feedback.value
  return '按发生时间从早到晚排列，排好后点「检查」。'
})

function check() {
  const correct = correctEvents.value
  if (!correct.length) return
  const result = judgeTimelineOrder(correct, order.value)
  revealed.value = true

  if (result.correct) {
    status.value = 'done'
    wrongHints.value = {}
    feedback.value = '✓ 排对了！' + (currentSet.value.summary || '')
    return
  }

  status.value = 'wrong'
  wrongHints.value = result.wrongHints
  feedback.value = result.feedback
}

function reshuffle() {
  resetSet(currentSet.value)
}

function nextOrClose() {
  if (hasNext.value) {
    selectSet(activeIndex.value + 1)
    return
  }
  close()
}

function close() {
  emit('close')
}
</script>

<style scoped>
.ts-mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24rpx;
  box-sizing: border-box;
  background: rgba(15, 23, 42, 0.55);
}
.ts-sheet {
  width: 100%;
  max-width: 480px;
  max-height: 94vh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  background: var(--c-surface);
  color: var(--c-ink);
  border-radius: 28rpx;
  padding: 22rpx 24rpx calc(20rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  box-shadow: 0 24rpx 60rpx rgba(15, 23, 42, 0.28);
}
.ts-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.ts-head-main {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.ts-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--c-ink);
}
.ts-pilot {
  font-size: 20rpx;
  line-height: 1.4;
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
  border-radius: 8rpx;
  padding: 2rpx 8rpx;
}
.ts-close {
  width: 64rpx;
  height: 64rpx;
  line-height: 64rpx;
  text-align: center;
  font-size: 32rpx;
  color: var(--c-ink-3);
}
.ts-sets {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 6rpx;
}
.ts-set-chip {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--c-ink-3);
  background: var(--c-surface-2);
  border: 2rpx solid transparent;
  border-radius: 999rpx;
  padding: 4rpx 18rpx;
}
.ts-set-chip.on {
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
  border-color: var(--c-brand);
}
.ts-theme {
  display: block;
  margin-top: 14rpx;
  font-size: 34rpx;
  font-weight: 700;
  color: var(--c-ink);
}
.ts-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--c-ink-3);
}
.ts-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.5;
  color: var(--c-ink-3);
}
.ts-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-top: 14rpx;
}
.ts-card {
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 14rpx 16rpx;
  border-radius: 16rpx;
  background: var(--c-surface-2);
  border: 2rpx solid transparent;
  box-sizing: border-box;
  transition: transform 0.12s ease;
}
.ts-card:active {
  transform: scale(0.99);
}
.ts-card.selected {
  border-color: var(--c-brand);
  background: var(--c-brand-soft);
}
.ts-card.wrong {
  border-color: var(--c-error);
  background: var(--c-error-bg);
}
.ts-card.right {
  border-color: var(--c-success);
  background: var(--c-success-bg);
}
.ts-order {
  flex: 0 0 auto;
  width: 46rpx;
  height: 46rpx;
  line-height: 46rpx;
  text-align: center;
  border-radius: 50%;
  background: var(--c-surface);
  color: var(--c-ink-3);
  font-size: 24rpx;
  font-weight: 700;
}
.ts-card.selected .ts-order {
  background: var(--c-brand);
  color: #ffffff;
}
.ts-main {
  flex: 1;
  min-width: 0;
}
.ts-title-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.ts-ico {
  font-size: 28rpx;
}
.ts-ev-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--c-ink);
}
.ts-brief {
  display: block;
  margin-top: 2rpx;
  font-size: 22rpx;
  line-height: 1.4;
  color: var(--c-ink-3);
}
.ts-date {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  font-weight: 600;
  color: var(--c-brand-text);
}
.ts-hint {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.4;
  color: var(--c-error-text);
}
.ts-feedback {
  margin-top: 14rpx;
  border-radius: 14rpx;
  padding: 12rpx 16rpx;
  min-height: 76rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
}
.ts-feedback.tone-idle {
  background: var(--c-surface-2);
}
.ts-feedback.tone-wrong {
  background: var(--c-error-bg);
}
.ts-feedback.tone-done {
  background: var(--c-success-bg);
}
.ts-feedback-text {
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink-2);
}
.ts-feedback.tone-wrong .ts-feedback-text {
  color: var(--c-error-text);
}
.ts-feedback.tone-done .ts-feedback-text {
  color: var(--c-success-text);
}
.ts-actions {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 16rpx;
}
.ts-skip {
  flex: 0 0 auto;
  font-size: 24rpx;
  color: var(--c-ink-3);
  padding: 16rpx 8rpx;
}
.ts-btn-row {
  flex: 1;
  display: flex;
  gap: 12rpx;
}
.ts-btn {
  flex: 1;
  margin: 0;
  background: var(--c-brand);
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 600;
  border-radius: 999rpx;
  line-height: 80rpx;
  height: 80rpx;
  padding: 0;
}
.ts-btn::after {
  border: none;
}
.ts-btn.ghost {
  background: var(--c-brand-soft);
  color: var(--c-brand-ink);
}
.ts-btn:active {
  opacity: 0.85;
}
.ts-retry {
  display: block;
  margin-top: 12rpx;
  text-align: center;
  font-size: 24rpx;
  color: var(--c-brand-text);
  padding: 10rpx 0;
}
</style>
