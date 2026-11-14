<!-- 成就解锁：超过 3 条先出汇总卡，逐条最多展示 3 张代表成就（稀有度优先），避免刷屏 -->
<template>
  <view v-if="visible" class="achievement-overlay">
    <view class="achievement-card">
      <view v-if="!summaryMode" class="glow-bg" :style="{ background: glowColor }"></view>
      <text v-if="summaryMode" class="summary-icon">🏆</text>
      <view v-else class="icon-wrapper" :style="{ borderColor: rarityColor }">
        <text class="achievement-icon">{{ achievement.icon }}</text>
      </view>
      <text class="unlock-title">成就解锁</text>
      <template v-if="summaryMode">
        <text class="achievement-name">本次解锁 {{ summaryCount }} 个成就</text>
        <text v-if="summaryCount > detailTotal" class="summary-sub">
          仅展示 {{ detailTotal }} 个代表成就，完整列表见成就墙
        </text>
      </template>
      <template v-else>
        <view class="queue-tip" v-if="detailTotal > 1">{{ index }} / {{ detailTotal }}</view>
        <text class="achievement-name">{{ achievement.name }}</text>
        <text class="achievement-desc">{{ achievement.description }}</text>
        <text class="rarity-badge" :style="{ background: rarityBg, color: rarityColor }">{{ rarityName }}</text>
      </template>
      <button class="continue-btn" @tap="next">
        {{ summaryMode ? (detailTotal > 0 ? '逐个查看' : '继续探索') : (pendingCount > 0 ? '下一个' : '继续探索') }}
      </button>
      <button v-if="summaryMode" class="skip-btn" @tap="skipAll">一次带过</button>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch, onUnmounted } from 'vue'
import { achievements as allAchievements, rarityConfig } from '../utils/achievements'

const props = defineProps({
  // 待展示成就 id 列表，按传入顺序逐个播放
  queue: { type: Array, default: () => [] },
  // 更高优先级的浮层（升级提示）显示期间暂停
  paused: { type: Boolean, default: false }
})

const emit = defineEmits(['done'])

const pending = ref([])
const currentId = ref('')
const index = ref(0)
const total = ref(0)
const detailTotal = ref(0)
const visible = ref(false)
const summaryMode = ref(false)
const summaryCount = ref(0)
const shown = new Set()
let summaryShown = false
let nextTimer = 0
let advanceTimer = 0

const CARD_MS = 2800
const SUMMARY_MS = 3000
const GAP_MS = 120
// 大批量解锁时最多逐条展示 3 张，避免上百条成就排队刷屏
const MAX_DETAIL = 3
const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3 }

const clearAdvance = () => {
  if (advanceTimer) {
    clearTimeout(advanceTimer)
    advanceTimer = 0
  }
}

const achievement = computed(() => {
  return allAchievements.find(a => a.id === currentId.value) || {
    id: '', name: '未知成就', description: '', icon: '❓', rarity: 'common'
  }
})
const rarityColor = computed(() => rarityConfig[achievement.value.rarity]?.color || '#95a5a6')
const rarityBg = computed(() => rarityConfig[achievement.value.rarity]?.bg || '#ecf0f1')
const rarityName = computed(() => rarityConfig[achievement.value.rarity]?.name || '普通')
const glowColor = computed(() => {
  const colors = {
    common: 'radial-gradient(circle, rgba(149,165,166,0.3) 0%, transparent 70%)',
    rare: 'radial-gradient(circle, rgba(52,152,219,0.3) 0%, transparent 70%)',
    epic: 'radial-gradient(circle, rgba(155,89,182,0.3) 0%, transparent 70%)',
    legendary: 'radial-gradient(circle, rgba(243,156,18,0.3) 0%, transparent 70%)'
  }
  return colors[achievement.value.rarity] || colors.common
})
const pendingCount = computed(() => pending.value.length)

const schedule = (ms) => {
  clearAdvance()
  advanceTimer = setTimeout(next, ms)
}

const tryStart = () => {
  if (props.paused || visible.value || !pending.value.length) return
  currentId.value = pending.value.shift()
  index.value = detailTotal.value - pending.value.length
  summaryMode.value = false
  visible.value = true
  schedule(CARD_MS)
}

// 超过 3 条先给汇总卡；逐条阶段只挑稀有度最高的 3 条展示
const begin = () => {
  if (props.paused || visible.value || !pending.value.length) return
  if (total.value > 3) {
    summaryShown = true
    summaryMode.value = true
    summaryCount.value = total.value
    visible.value = true
    schedule(SUMMARY_MS)
  } else {
    tryStart()
  }
}

// 自动与手动共用：当前卡消失后进入下一张，队列为空则收尾移除浮层
const next = () => {
  clearAdvance()
  visible.value = false
  summaryMode.value = false
  if (pending.value.length) {
    nextTimer = setTimeout(tryStart, GAP_MS)
  } else {
    emit('done')
  }
}

// 汇总卡上的「一次带过」：直接清空队列并收尾
const skipAll = () => {
  clearAdvance()
  if (nextTimer) {
    clearTimeout(nextTimer)
    nextTimer = 0
  }
  pending.value = []
  visible.value = false
  summaryMode.value = false
  emit('done')
}

watch(() => props.queue, (list) => {
  const fresh = (list || []).filter(id => id && !shown.has(id))
  if (!fresh.length) return
  fresh.forEach(id => shown.add(id))
  // 稀有度高的优先展示；展示数量封顶 3 条，其余只在汇总卡里计数
  const ranked = fresh.slice().sort((a, b) => {
    const rankA = RARITY_RANK[(allAchievements.find(x => x.id === a) || {}).rarity] || 0
    const rankB = RARITY_RANK[(allAchievements.find(x => x.id === b) || {}).rarity] || 0
    return rankB - rankA
  })
  total.value = fresh.length
  detailTotal.value = Math.min(total.value, MAX_DETAIL)
  pending.value = ranked.slice(0, detailTotal.value)
  index.value = 0
  summaryShown = false
  begin()
}, { immediate: true })

watch(() => props.paused, (paused) => {
  // 汇总卡已经出过就不再重复，恢复后直接续播逐条卡
  if (!paused) summaryShown ? tryStart() : begin()
})

onUnmounted(() => {
  clearAdvance()
  if (nextTimer) {
    clearTimeout(nextTimer)
    nextTimer = 0
  }
})
</script>

<style scoped>
/* 层级与升级提示一致：低于底栏 900，浮层本身不接收点击，卡片位于上半屏 */
.achievement-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  z-index: 850;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 14vh;
  pointer-events: none;
}
.achievement-card {
  position: relative;
  width: 600rpx;
  max-width: 92vw;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  border-radius: 32rpx;
  padding: 48rpx 40rpx;
  text-align: center;
  border: 2rpx solid rgba(255,255,255,0.1);
  overflow: hidden;
  pointer-events: auto;
  animation: ach-pop 260ms ease-out both;
}
/* 长成就名不顶出屏幕：允许在词间断行（横屏 390 高） */
.queue-tip {
  position: absolute; top: 16rpx; right: 24rpx;
  font-size: 24rpx; color: rgba(255,255,255,0.6);
}
.glow-bg {
  position: absolute; top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  width: 400rpx; height: 400rpx;
  border-radius: 50%;
  pointer-events: none;
  animation: ach-glow 1200ms ease-out both;
}
.icon-wrapper {
  position: relative;
  width: 160rpx; height: 160rpx;
  margin: 0 auto 28rpx;
  border-radius: 50%;
  border: 4rpx solid;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255,255,255,0.05);
}
.achievement-icon { font-size: 80rpx; }
.summary-icon {
  display: block;
  margin-bottom: 18rpx;
  font-size: 84rpx;
  position: relative;
}
.unlock-title {
  font-size: 30rpx; color: #f39c12;
  display: block; margin-bottom: 14rpx; position: relative;
}
.achievement-name {
  font-size: 42rpx; font-weight: bold; color: #ffffff;
  display: block; margin-bottom: 12rpx; position: relative;
  word-break: break-word; overflow-wrap: anywhere;
}
.summary-sub {
  font-size: 24rpx; color: #aaaaaa;
  display: block; margin-bottom: 24rpx; position: relative;
}
.achievement-desc {
  font-size: 25rpx; color: #aaaaaa;
  display: block; margin-bottom: 18rpx; position: relative;
}
.rarity-badge {
  display: inline-block;
  padding: 8rpx 24rpx;
  border-radius: 24rpx;
  font-size: 24rpx;
  margin-bottom: 30rpx;
  position: relative;
}
.continue-btn {
  width: 100%; padding: 20rpx;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #ffffff; border-radius: 16rpx;
  font-size: 28rpx; font-weight: bold; border: none;
  position: relative;
}
.skip-btn {
  width: 100%; margin-top: 14rpx; padding: 16rpx;
  background: transparent; color: rgba(255,255,255,0.65);
  border: 2rpx solid rgba(255,255,255,0.2); border-radius: 16rpx;
  font-size: 25rpx;
  position: relative;
}
@keyframes ach-pop {
  0% { transform: scale(0.94); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes ach-glow {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
  40% { opacity: 1; }
  100% { opacity: 0.6; transform: translate(-50%, -50%) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .achievement-card, .glow-bg { animation: none !important; }
}
/* 横屏（画布高 390）：收窄顶部留白并允许整层滚动，长文案不顶出屏幕 */
@media screen and (orientation: landscape) and (max-height: 500px) {
  .achievement-overlay {
    align-items: center;
    padding: 12rpx 0;
    overflow-y: auto;
  }
  .achievement-card {
    max-width: 92vw;
    max-height: calc(100 * var(--vh1) - 24rpx);
    overflow-y: auto;
  }
}
</style>
