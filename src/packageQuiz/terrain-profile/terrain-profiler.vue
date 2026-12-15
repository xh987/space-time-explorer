<template>
  <view class="tp-mask" @tap="close">
    <view class="tp-sheet" @tap.stop>
      <view class="tp-head">
        <view class="tp-head-main">
          <text class="tp-title">⛰️ 地形剖面判读</text>
          <text class="tp-pilot">试点</text>
        </view>
        <text class="tp-close" @tap="close">✕</text>
      </view>

      <view v-if="puzzles.length > 1" class="tp-puzzles">
        <text
          v-for="(item, index) in puzzles"
          :key="item.id"
          class="tp-puzzle-chip"
          :class="{ on: index === activeIndex }"
          @tap="selectPuzzle(index)"
        >{{ item.title }}</text>
      </view>

      <template v-if="puzzle">
        <text class="tp-kp">第{{ puzzle.chapter }}课 · {{ puzzle.knowledgePoint }}</text>
        <text class="tp-prompt">{{ puzzle.prompt }}</text>

        <!-- 等高线示意：学生先读弯曲方向 / 疏密，再选剖面 -->
        <view v-if="map && map.kind !== 'none'" class="tp-map">
          <template v-if="map.kind === 'chevron'">
            <view
              v-for="(bar, index) in chevronBars"
              :key="'c' + index"
              class="tp-contour"
              :style="bar"
            ></view>
          </template>
          <template v-else-if="map.kind === 'rings'">
            <view
              v-for="(ring, index) in map.rings"
              :key="'r' + index"
              class="tp-ring"
              :style="ringStyle(ring)"
            ></view>
          </template>
          <template v-else-if="map.kind === 'parallel'">
            <view
              v-for="(x, index) in map.xs"
              :key="'p' + index"
              class="tp-parallel"
              :style="{ left: x + '%' }"
            ></view>
          </template>
          <view class="tp-ab-line" :style="abStyle"></view>
          <view class="tp-ab-tag" :style="aTagStyle">A</view>
          <view class="tp-ab-tag" :style="bTagStyle">B</view>
          <text v-if="map.topLabel" class="tp-elev top">{{ map.topLabel }}</text>
          <text v-if="map.bottomLabel" class="tp-elev bottom">{{ map.bottomLabel }}</text>
        </view>
        <text v-if="map && map.caption" class="tp-map-cap">{{ map.caption }}</text>

        <!-- 反推题：直接给剖面图，让学生判地形类型 / 地势特征 -->
        <view v-if="chart" class="tp-big">
          <view class="tp-big-chart">
            <view
              v-for="(value, index) in chart.values"
              :key="'b' + index"
              class="tp-big-bar"
              :style="{ height: value + '%' }"
            ></view>
          </view>
          <view class="tp-axis">
            <text class="tp-axis-text">{{ chart.left }}</text>
            <text class="tp-axis-text">{{ chart.right }}</text>
          </view>
          <text class="tp-big-cap">{{ chart.caption }}</text>
        </view>

        <view class="tp-options" :class="optionLayout">
          <view
            v-for="option in puzzle.options"
            :key="option.id"
            class="tp-option"
            :class="optionClass(option.id)"
            @tap="choose(option.id)"
          >
            <view class="tp-option-head">
              <text class="tp-option-label">{{ option.label }}</text>
              <text v-if="option.text" class="tp-option-text">{{ option.text }}</text>
            </view>
            <template v-if="option.profile">
              <view class="tp-mini-chart">
                <view
                  v-for="(value, index) in option.profile"
                  :key="'m' + index"
                  class="tp-mini-bar"
                  :style="{ height: value + '%' }"
                ></view>
              </view>
              <view class="tp-axis">
                <text class="tp-axis-text">A</text>
                <text class="tp-axis-text">B</text>
              </view>
            </template>
          </view>
        </view>

        <view class="tp-feedback" :class="feedbackTone">
          <text class="tp-feedback-text">{{ feedbackText }}</text>
        </view>

        <view class="tp-actions">
          <text class="tp-skip" @tap="close">跳过</text>
          <view class="tp-btn-row">
            <button class="tp-btn ghost" @tap="clearChoice">重选</button>
            <button v-if="status !== 'done'" class="tp-btn" @tap="check">检查</button>
            <button v-else class="tp-btn" @tap="nextOrClose">{{ hasNext ? '下一题' : '完成' }}</button>
          </view>
        </view>
        <text v-if="status === 'done'" class="tp-retry" @tap="clearChoice">再判一次</text>
      </template>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { judgeTerrainProfile } from './terrain-profile-judge'

const props = defineProps({
  puzzles: { type: Array, default: () => [] }
})
const emit = defineEmits(['close'])

const activeIndex = ref(0)
const selectedId = ref('')
const status = ref('idle')
const feedback = ref('')

const puzzle = computed(() => props.puzzles[activeIndex.value] || null)
const hasNext = computed(() => activeIndex.value < props.puzzles.length - 1)
const map = computed(() => (puzzle.value && puzzle.value.map) || null)
const chart = computed(() => (puzzle.value && puzzle.value.chart) || null)
const optionLayout = computed(() => {
  const options = (puzzle.value && puzzle.value.options) || []
  return options.some((item) => item.profile) ? 'row' : 'col'
})

function resetPuzzle() {
  selectedId.value = ''
  status.value = 'idle'
  feedback.value = ''
}

watch(
  () => props.puzzles,
  () => {
    activeIndex.value = 0
    resetPuzzle()
  },
  { immediate: true }
)

function segmentStyle(x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const length = Math.sqrt(dx * dx + dy * dy)
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI
  return {
    left: x1 + '%',
    top: y1 + '%',
    width: length + '%',
    transform: 'rotate(' + deg + 'deg)'
  }
}

// 每条 V 形等高线由「顶点到两翼」的两段线组成
const chevronBars = computed(() => {
  const current = map.value
  if (!current || current.kind !== 'chevron') return []
  const bars = []
  const rise = current.dir === 'up' ? current.rise : -current.rise
  ;(current.contourYs || []).forEach((vy) => {
    ;[-1, 1].forEach((side) => {
      bars.push(segmentStyle(50, vy, 50 + side * current.half, vy + rise))
    })
  })
  return bars
})

const abStyle = computed(() => {
  const line = map.value && map.value.line
  if (!line) return {}
  return segmentStyle(line.x1, line.y1, line.x2, line.y2)
})
const aTagStyle = computed(() => {
  const line = map.value && map.value.line
  return line ? { left: line.x1 + '%', top: line.y1 + '%' } : {}
})
const bTagStyle = computed(() => {
  const line = map.value && map.value.line
  return line ? { left: line.x2 + '%', top: line.y2 + '%' } : {}
})

function ringStyle(ring) {
  return {
    left: ring.x + '%',
    top: ring.y + '%',
    width: ring.w + '%',
    height: ring.h + '%',
    transform: 'rotate(' + (ring.rot || 0) + 'deg)'
  }
}

const feedbackTone = computed(() => {
  if (status.value === 'done') return 'tone-done'
  if (status.value === 'wrong') return 'tone-wrong'
  return 'tone-idle'
})

const feedbackText = computed(() => {
  if (feedback.value) return feedback.value
  return optionLayout.value === 'row'
    ? '先看清等高线的弯曲方向或疏密，再点选最符合的一幅剖面图。'
    : '先读剖面图的起伏，再点选对应的地形或地势特征。'
})

function selectPuzzle(index) {
  if (index === activeIndex.value) return
  activeIndex.value = index
  resetPuzzle()
}

function choose(id) {
  if (!puzzle.value || status.value === 'done') return
  selectedId.value = id
  status.value = 'idle'
  feedback.value = ''
}

function optionClass(id) {
  if (status.value === 'done') {
    if (id === puzzle.value.answer) return 'right'
    return selectedId.value === id ? 'wrong' : ''
  }
  if (status.value === 'wrong' && selectedId.value === id) return 'wrong'
  return selectedId.value === id ? 'selected' : ''
}

function clearChoice() {
  resetPuzzle()
}

function check() {
  if (!puzzle.value) return
  const result = judgeTerrainProfile(puzzle.value, selectedId.value)
  if (!selectedId.value) {
    status.value = 'idle'
    feedback.value = result.feedback
    return
  }
  if (result.correct) {
    status.value = 'done'
    feedback.value = result.feedback
    return
  }
  status.value = 'wrong'
  feedback.value = result.feedback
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
.tp-mask {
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
.tp-sheet {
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
.tp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.tp-head-main {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.tp-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--c-ink);
}
.tp-pilot {
  font-size: 20rpx;
  line-height: 1.4;
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
  border-radius: 8rpx;
  padding: 2rpx 8rpx;
}
.tp-close {
  width: 64rpx;
  height: 64rpx;
  line-height: 64rpx;
  text-align: center;
  font-size: 32rpx;
  color: var(--c-ink-3);
}
.tp-puzzles {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 6rpx;
}
.tp-puzzle-chip {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--c-ink-3);
  background: var(--c-surface-2);
  border: 2rpx solid transparent;
  border-radius: 999rpx;
  padding: 4rpx 18rpx;
}
.tp-puzzle-chip.on {
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
  border-color: var(--c-brand);
}
.tp-kp {
  display: block;
  margin-top: 14rpx;
  font-size: 22rpx;
  color: var(--c-ink-3);
}
.tp-prompt {
  display: block;
  margin-top: 4rpx;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.45;
  color: var(--c-ink);
}

/* 等高线示意画布：宽度与高度相等，坐标统一用百分比 */
.tp-map {
  position: relative;
  width: 78%;
  margin: 14rpx auto 0;
  padding-bottom: 78%;
  border-radius: 18rpx;
  background: var(--c-surface-2);
  overflow: hidden;
}
.tp-contour {
  position: absolute;
  height: 4rpx;
  border-radius: 2rpx;
  background: rgba(120, 85, 60, 0.62);
  transform-origin: 0 50%;
}
.tp-ring {
  position: absolute;
  box-sizing: border-box;
  border: 4rpx solid rgba(120, 85, 60, 0.62);
  border-radius: 50%;
  background: rgba(120, 85, 60, 0.06);
}
.tp-parallel {
  position: absolute;
  top: 0;
  width: 4rpx;
  height: 100%;
  background: rgba(120, 85, 60, 0.62);
}
.tp-ab-line {
  position: absolute;
  height: 4rpx;
  border-radius: 2rpx;
  background: #d97706;
  transform-origin: 0 50%;
  opacity: 0.9;
}
.tp-ab-tag {
  position: absolute;
  width: 32rpx;
  height: 32rpx;
  line-height: 32rpx;
  margin-left: -16rpx;
  margin-top: -16rpx;
  border-radius: 50%;
  text-align: center;
  font-size: 20rpx;
  font-weight: 700;
  color: #ffffff;
  background: #d97706;
}
.tp-elev {
  position: absolute;
  right: 10rpx;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
  color: var(--c-ink-2);
  background: rgba(255, 255, 255, 0.82);
}
.tp-elev.top {
  top: 10rpx;
}
.tp-elev.bottom {
  bottom: 10rpx;
}
.tp-map-cap {
  display: block;
  margin-top: 8rpx;
  text-align: center;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--c-ink-3);
}

/* 反推题的大剖面图 */
.tp-big {
  margin-top: 14rpx;
}
.tp-big-chart {
  display: flex;
  align-items: flex-end;
  gap: 2rpx;
  height: 220rpx;
  padding: 0 8rpx;
  box-sizing: border-box;
  border-bottom: 3rpx solid var(--c-line);
  background: var(--c-surface-2);
  border-radius: 14rpx 14rpx 0 0;
}
.tp-big-bar {
  flex: 1;
  min-height: 6rpx;
  background: var(--c-brand);
  opacity: 0.72;
  border-radius: 3rpx 3rpx 0 0;
}
.tp-axis {
  display: flex;
  justify-content: space-between;
  margin-top: 4rpx;
}
.tp-axis-text {
  font-size: 20rpx;
  color: var(--c-ink-3);
}
.tp-big-cap {
  display: block;
  margin-top: 6rpx;
  text-align: center;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--c-ink-3);
}

/* 选项：剖面图三列，文字题单列 */
.tp-options {
  display: flex;
  gap: 12rpx;
  margin-top: 14rpx;
}
.tp-options.row {
  flex-direction: row;
}
.tp-options.col {
  flex-direction: column;
}
.tp-option {
  flex: 1;
  min-width: 0;
  padding: 12rpx 10rpx;
  border-radius: 16rpx;
  background: var(--c-surface-2);
  border: 3rpx solid transparent;
  box-sizing: border-box;
  transition: transform 0.12s ease;
}
.tp-option:active {
  transform: scale(0.98);
}
.tp-option.selected {
  border-color: var(--c-brand);
  background: var(--c-brand-soft);
}
.tp-option.wrong {
  border-color: var(--c-error);
  background: var(--c-error-bg);
}
.tp-option.right {
  border-color: var(--c-success);
  background: var(--c-success-bg);
}
.tp-options.col .tp-option {
  display: flex;
  align-items: center;
  min-height: 84rpx;
  padding: 16rpx 18rpx;
}
.tp-option-head {
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.tp-options.col .tp-option-head {
  flex: 1;
}
.tp-option-label {
  flex: 0 0 auto;
  width: 36rpx;
  height: 36rpx;
  line-height: 36rpx;
  text-align: center;
  border-radius: 50%;
  font-size: 20rpx;
  font-weight: 700;
  color: var(--c-brand-ink);
  background: var(--c-surface);
}
.tp-option.selected .tp-option-label {
  color: #ffffff;
  background: var(--c-brand);
}
.tp-option-text {
  flex: 1;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.4;
  color: var(--c-ink);
}
.tp-mini-chart {
  display: flex;
  align-items: flex-end;
  gap: 1rpx;
  height: 100rpx;
  margin-top: 10rpx;
  border-bottom: 2rpx solid var(--c-line);
}
.tp-mini-bar {
  flex: 1;
  min-height: 4rpx;
  background: var(--c-brand);
  opacity: 0.68;
  border-radius: 2rpx 2rpx 0 0;
}
.tp-option.selected .tp-mini-bar {
  opacity: 0.92;
}

.tp-feedback {
  margin-top: 14rpx;
  border-radius: 14rpx;
  padding: 12rpx 16rpx;
  min-height: 76rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
}
.tp-feedback.tone-idle {
  background: var(--c-surface-2);
}
.tp-feedback.tone-wrong {
  background: var(--c-error-bg);
}
.tp-feedback.tone-done {
  background: var(--c-success-bg);
}
.tp-feedback-text {
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink-2);
}
.tp-feedback.tone-wrong .tp-feedback-text {
  color: var(--c-error-text);
}
.tp-feedback.tone-done .tp-feedback-text {
  color: var(--c-success-text);
}

.tp-actions {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 16rpx;
}
.tp-skip {
  flex: 0 0 auto;
  font-size: 24rpx;
  color: var(--c-ink-3);
  padding: 16rpx 8rpx;
}
.tp-btn-row {
  flex: 1;
  display: flex;
  gap: 12rpx;
}
.tp-btn {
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
.tp-btn::after {
  border: none;
}
.tp-btn.ghost {
  background: var(--c-brand-soft);
  color: var(--c-brand-ink);
}
.tp-btn:active {
  opacity: 0.85;
}
.tp-retry {
  display: block;
  margin-top: 12rpx;
  text-align: center;
  font-size: 24rpx;
  color: var(--c-brand-text);
  padding: 10rpx 0;
}
</style>
