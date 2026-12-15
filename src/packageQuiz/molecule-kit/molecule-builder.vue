<template>
  <view class="mb-mask" @tap="close">
    <view class="mb-sheet" @tap.stop>
      <view class="mb-head">
        <view class="mb-head-main">
          <text class="mb-title">🧩 分子搭建</text>
          <text class="mb-pilot">试点</text>
        </view>
        <text class="mb-close" @tap="close">✕</text>
      </view>

      <view v-if="puzzles.length > 1" class="mb-puzzles">
        <text
          v-for="(item, index) in puzzles"
          :key="item.id"
          class="mb-puzzle-chip"
          :class="{ on: index === activeIndex }"
          @tap="selectPuzzle(index)"
        >{{ item.formula }}</text>
      </view>

      <text class="mb-target">拼出「{{ puzzle.name }} {{ puzzle.formula }}」</text>
      <text class="mb-kp">第{{ puzzle.chapter }}节 · {{ puzzle.knowledgePoint }}</text>

      <view class="mb-board">
        <view class="mb-canvas">
          <view
            v-for="(style, index) in bondStyles"
            :key="'b' + index"
            class="mb-bond"
            :style="style"
          ></view>
          <view
            v-for="(slot, index) in puzzle.slots"
            :key="'s' + index"
            class="mb-slot"
            :class="[slotState(index), atomTone(placements[index])]"
            :style="{ left: slot.x + '%', top: slot.y + '%' }"
            @tap.stop="place(index)"
          >
            <text class="mb-slot-text">{{ placements[index] || '＋' }}</text>
          </view>
        </view>
      </view>

      <view class="mb-palette">
        <view
          v-for="el in palette"
          :key="el"
          class="mb-atom-chip"
          :class="[{ on: selected === el }, atomTone(el)]"
          @tap="selected = el"
        >
          <text class="mb-chip-symbol">{{ el }}</text>
          <text class="mb-chip-name">{{ elementName(el) }}</text>
        </view>
      </view>

      <view class="mb-feedback" :class="feedbackTone">
        <text class="mb-feedback-text">{{ feedbackText }}</text>
      </view>

      <view class="mb-actions">
        <text class="mb-skip" @tap="close">跳过</text>
        <view class="mb-btn-row">
          <button class="mb-btn ghost" @tap="clearAll">清空</button>
          <button v-if="status !== 'done'" class="mb-btn" @tap="check">检查</button>
          <button v-else class="mb-btn" @tap="nextOrClose">{{ hasNext ? '下一题' : '完成' }}</button>
        </view>
      </view>
      <text v-if="status === 'done'" class="mb-retry" @tap="clearAll">再拼一次</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { MOLECULE_ELEMENTS, MOLECULE_PALETTE } from './molecule-puzzles'

const props = defineProps({
  puzzles: { type: Array, default: () => [] }
})
const emit = defineEmits(['close'])

const palette = MOLECULE_PALETTE
const activeIndex = ref(0)
const placements = ref([])
const selected = ref('H')
const status = ref('idle')
const message = ref('')
const wrongSlots = ref([])

const puzzle = computed(() => props.puzzles[activeIndex.value] || null)
const hasNext = computed(() => activeIndex.value < props.puzzles.length - 1)

function resetBoard(puzzleItem) {
  const count = puzzleItem && puzzleItem.slots ? puzzleItem.slots.length : 0
  placements.value = new Array(count).fill('')
  status.value = 'idle'
  message.value = ''
  wrongSlots.value = []
  selected.value = 'H'
}

watch(
  () => props.puzzles,
  (list) => {
    activeIndex.value = 0
    resetBoard(list && list[0])
  },
  { immediate: true }
)

const bondStyles = computed(() => {
  if (!puzzle.value) return []
  const slots = puzzle.value.slots || []
  return (puzzle.value.bonds || []).map(([from, to]) => {
    const start = slots[from]
    const end = slots[to]
    if (!start || !end) return {}
    const dx = end.x - start.x
    const dy = end.y - start.y
    const length = Math.sqrt(dx * dx + dy * dy)
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI
    return {
      left: start.x + '%',
      top: start.y + '%',
      width: length + '%',
      transform: 'rotate(' + deg + 'deg)'
    }
  })
})

function elementName(el) {
  return (MOLECULE_ELEMENTS[el] && MOLECULE_ELEMENTS[el].name) || ''
}

function atomTone(el) {
  const tone = MOLECULE_ELEMENTS[el] && MOLECULE_ELEMENTS[el].tone
  return tone ? 'atom-' + tone : ''
}

function slotState(index) {
  if (status.value === 'done') return 'right'
  if (wrongSlots.value.indexOf(index) !== -1) return 'wrong'
  return placements.value[index] ? 'filled' : 'empty'
}

const feedbackTone = computed(() => {
  if (status.value === 'done') return 'tone-done'
  if (status.value === 'wrong') return 'tone-wrong'
  return 'tone-idle'
})

const feedbackText = computed(() => {
  if (message.value) return message.value
  return '从下面挑原子，点上面的空位放进去；再点一次已放的原子可以取下。'
})

function selectPuzzle(index) {
  if (index === activeIndex.value) return
  activeIndex.value = index
  resetBoard(props.puzzles[index])
}

function place(index) {
  if (!puzzle.value || status.value === 'done') return
  const current = placements.value[index]
  const next = placements.value.slice()
  next[index] = current === selected.value ? '' : selected.value
  placements.value = next
  status.value = 'idle'
  message.value = ''
  wrongSlots.value = []
}

function clearAll() {
  resetBoard(puzzle.value)
}

function countText(map) {
  return ['H', 'O', 'C', 'N']
    .filter((el) => map[el])
    .map((el) => el + '×' + map[el])
    .join('、')
}

function check() {
  if (!puzzle.value) return
  const slots = puzzle.value.slots || []
  const emptyIndexes = []
  const placedCounts = {}
  const expectCounts = {}
  slots.forEach((slot, index) => {
    if (!placements.value[index]) emptyIndexes.push(index)
    if (placements.value[index]) placedCounts[placements.value[index]] = (placedCounts[placements.value[index]] || 0) + 1
    expectCounts[slot.expect] = (expectCounts[slot.expect] || 0) + 1
  })

  if (emptyIndexes.length) {
    status.value = 'idle'
    message.value = '还有 ' + emptyIndexes.length + ' 个空位没放原子，先放满再检查。'
    wrongSlots.value = emptyIndexes
    return
  }

  const countMismatch = ['H', 'O', 'C', 'N'].some((el) => (placedCounts[el] || 0) !== (expectCounts[el] || 0))
  if (countMismatch) {
    status.value = 'wrong'
    wrongSlots.value = []
    message.value = '原子数目还不对。现在放的是 ' + (countText(placedCounts) || '0 个原子') +
      '，' + puzzle.value.formula + ' 需要 ' + countText(expectCounts) + '。再改一改。'
    return
  }

  const wrong = []
  slots.forEach((slot, index) => {
    if (placements.value[index] !== slot.expect) wrong.push(index)
  })

  if (wrong.length) {
    status.value = 'wrong'
    wrongSlots.value = wrong
    message.value = '原子种类和数量都对了，位置还不对：再看看中间的原子应该是什么，周围连着的又是谁。'
    return
  }

  status.value = 'done'
  wrongSlots.value = []
  message.value = '✓ 拼对了！' + puzzle.value.explanation
}

function nextOrClose() {
  if (hasNext.value) {
    selectPuzzle(activeIndex.value + 1)
    return
  }
  close()
}

function close() {
  emit('close')
}
</script>

<style scoped>
.mb-mask {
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
.mb-sheet {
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
.mb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.mb-head-main {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.mb-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--c-ink);
}
.mb-pilot {
  font-size: 20rpx;
  line-height: 1.4;
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
  border-radius: 8rpx;
  padding: 2rpx 8rpx;
}
.mb-close {
  width: 64rpx;
  height: 64rpx;
  line-height: 64rpx;
  text-align: center;
  font-size: 32rpx;
  color: var(--c-ink-3);
}
.mb-puzzles {
  display: flex;
  gap: 12rpx;
  margin-top: 6rpx;
}
.mb-puzzle-chip {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--c-ink-3);
  background: var(--c-surface-2);
  border: 2rpx solid transparent;
  border-radius: 999rpx;
  padding: 4rpx 18rpx;
}
.mb-puzzle-chip.on {
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
  border-color: var(--c-brand);
}
.mb-target {
  display: block;
  margin-top: 12rpx;
  font-size: 34rpx;
  font-weight: 700;
  color: var(--c-ink);
}
.mb-kp {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--c-ink-3);
}
.mb-board {
  width: 88%;
  margin: 14rpx auto 0;
}
.mb-canvas {
  position: relative;
  width: 100%;
  padding-bottom: 100%;
}
.mb-bond {
  position: absolute;
  height: 6rpx;
  border-radius: 3rpx;
  background: var(--c-line);
  transform-origin: 0 50%;
}
.mb-slot {
  position: absolute;
  width: 84rpx;
  height: 84rpx;
  margin-left: -42rpx;
  margin-top: -42rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  border: 3rpx dashed var(--c-line);
  background: var(--c-surface);
  transition: transform 0.12s ease;
}
.mb-slot:active {
  transform: scale(0.94);
}
.mb-slot.empty .mb-slot-text {
  font-size: 30rpx;
  color: var(--c-ink-4);
}
.mb-slot.filled,
.mb-slot.right,
.mb-slot.wrong {
  border-style: solid;
  border-color: transparent;
}
.mb-slot-text {
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1;
}
.mb-slot.wrong {
  box-shadow: 0 0 0 4rpx var(--c-error);
}
.mb-slot.right {
  box-shadow: 0 0 0 4rpx var(--c-success);
}

/* 原子配色：H 浅灰、O 红、C 深灰、N 蓝，文字对比度均 ≥ 4.5:1 */
.atom-h {
  background: #e8edf7;
  color: #26344f;
}
.atom-o {
  background: #ffd9d6;
  color: #8f1d16;
}
.atom-c {
  background: #3b4252;
  color: #ffffff;
}
.atom-n {
  background: #cfe4ff;
  color: #164a86;
}
.mb-slot.atom-h,
.mb-slot.atom-o,
.mb-slot.atom-c,
.mb-slot.atom-n {
  border-color: rgba(23, 26, 35, 0.12);
}

.mb-palette {
  display: flex;
  gap: 10rpx;
  margin-top: 14rpx;
}
.mb-atom-chip {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  padding: 12rpx 0;
  border-radius: 14rpx;
  border: 3rpx solid transparent;
  box-sizing: border-box;
}
.mb-atom-chip.on {
  border-color: var(--c-brand);
  box-shadow: 0 0 0 3rpx var(--c-brand-soft);
}
.mb-chip-symbol {
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1;
}
.mb-chip-name {
  font-size: 22rpx;
  line-height: 1;
}

.mb-feedback {
  margin-top: 14rpx;
  border-radius: 14rpx;
  padding: 12rpx 16rpx;
  min-height: 76rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
}
.mb-feedback.tone-idle {
  background: var(--c-surface-2);
}
.mb-feedback.tone-wrong {
  background: var(--c-error-bg);
}
.mb-feedback.tone-done {
  background: var(--c-success-bg);
}
.mb-feedback-text {
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink-2);
}
.mb-feedback.tone-wrong .mb-feedback-text {
  color: var(--c-error-text);
}
.mb-feedback.tone-done .mb-feedback-text {
  color: var(--c-success-text);
}

.mb-actions {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 16rpx;
}
.mb-skip {
  flex: 0 0 auto;
  font-size: 24rpx;
  color: var(--c-ink-3);
  padding: 16rpx 8rpx;
}
.mb-btn-row {
  flex: 1;
  display: flex;
  gap: 12rpx;
}
.mb-btn {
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
.mb-btn::after {
  border: none;
}
.mb-btn.ghost {
  background: var(--c-brand-soft);
  color: var(--c-brand-ink);
}
.mb-btn:active {
  opacity: 0.85;
}
.mb-retry {
  display: block;
  margin-top: 12rpx;
  text-align: center;
  font-size: 24rpx;
  color: var(--c-brand-text);
  padding: 10rpx 0;
}
</style>
