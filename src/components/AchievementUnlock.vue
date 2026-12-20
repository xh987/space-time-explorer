<!-- 成就解锁：单枚保留逐条仪式感；多枚合并为“获得 N 枚”横向列表摘要，一次收下或查看成就墙 -->
<template>
  <view v-if="visible" class="achievement-overlay">
    <view class="achievement-card">
      <view v-if="!summaryMode" class="glow-bg" :style="{ background: glowColor }"></view>
      <text class="unlock-close" role="button" aria-label="关闭成就解锁提示" data-action="unlock-close" @tap="skipAll">✕</text>
      <text v-if="summaryMode" class="summary-icon">🏆</text>
      <view v-else class="icon-wrapper" :style="{ borderColor: rarityColor }">
        <text class="achievement-icon">{{ achievement.icon }}</text>
      </view>
      <text class="unlock-title">成就解锁</text>
      <template v-if="summaryMode">
        <text class="achievement-name">获得 {{ summaryCount }} 枚成就</text>
        <text class="summary-sub">
          {{ summaryOverflow > 0 ? `展示前 ${summaryShownCount} 枚，完整列表见成就墙` : '已合并本次解锁，一次收下不打断浏览' }}
        </text>
        <scroll-view class="summary-list" scroll-x :show-scrollbar="false">
          <view class="summary-list-inner">
            <view v-for="item in summaryItems" :key="item.id" class="summary-item">
              <view class="summary-item-icon" :style="{ borderColor: item.color, background: item.bg }">
                <text>{{ item.icon }}</text>
              </view>
              <text class="summary-item-name">{{ item.name }}</text>
            </view>
            <view v-if="summaryOverflow > 0" class="summary-item summary-item-more">
              <text class="summary-more-num">+{{ summaryOverflow }}</text>
              <text class="summary-item-name">更多</text>
            </view>
          </view>
        </scroll-view>
        <button class="continue-btn" data-action="unlock-accept-all" @tap="skipAll">全部收下</button>
        <button class="skip-btn" data-action="unlock-view-wall" @tap="viewWall">查看成就墙</button>
      </template>
      <template v-else>
        <text class="achievement-name">{{ achievement.name }}</text>
        <text class="achievement-desc">{{ achievement.description }}</text>
        <text class="rarity-badge" :style="{ background: rarityBg, color: rarityColor }">{{ rarityName }}</text>
        <button class="continue-btn" data-action="unlock-next" @tap="next">继续探索</button>
        <button class="skip-btn" data-action="unlock-view-wall" @tap="viewWall">查看成就墙</button>
      </template>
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

const emit = defineEmits(['done', 'view-wall'])

const pending = ref([])
const batch = ref([])
const currentId = ref('')
const total = ref(0)
const visible = ref(false)
const summaryMode = ref(false)
const summaryCount = ref(0)
const shown = new Set()
let nextTimer = 0
let advanceTimer = 0

const CARD_MS = 2800
const GAP_MS = 120
// A03：多枚解锁合并摘要，横向列表最多展示 5 枚，其余用 +N 提示
const MAX_SUMMARY_ITEMS = 5
const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 }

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
const summaryItems = computed(() => batch.value.slice(0, MAX_SUMMARY_ITEMS).map((id) => {
  const found = allAchievements.find(a => a.id === id) || { id, name: '未知成就', icon: '❓', rarity: 'common' }
  const rarity = rarityConfig[found.rarity] || rarityConfig.common
  return {
    id: found.id,
    name: found.name,
    icon: found.icon,
    color: rarity.color,
    bg: rarity.bg
  }
}))
const summaryShownCount = computed(() => summaryItems.value.length)
const summaryOverflow = computed(() => Math.max(0, summaryCount.value - summaryItems.value.length))

const schedule = (ms) => {
  clearAdvance()
  advanceTimer = setTimeout(next, ms)
}

const tryStart = () => {
  if (props.paused || visible.value || !pending.value.length) return
  currentId.value = pending.value.shift()
  summaryMode.value = false
  visible.value = true
  schedule(CARD_MS)
}

// A03：多枚合并为“获得 N 枚”摘要，单枚保留逐条庆祝
const begin = () => {
  if (props.paused || visible.value || !pending.value.length) return
  if (total.value > 1) {
    summaryMode.value = true
    summaryCount.value = total.value
    visible.value = true
  } else {
    tryStart()
  }
}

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

const resetState = () => {
  clearAdvance()
  if (nextTimer) {
    clearTimeout(nextTimer)
    nextTimer = 0
  }
  pending.value = []
  visible.value = false
  summaryMode.value = false
}

// 全部收下 / 关闭按钮：直接清空本次队列并收尾
const skipAll = () => {
  resetState()
  emit('done')
}

// 查看成就墙：关闭浮层并通知页面跳转/停留在成就墙
const viewWall = () => {
  resetState()
  emit('done')
  emit('view-wall')
}

watch(() => props.queue, (list) => {
  const fresh = (list || []).filter(id => id && !shown.has(id))
  if (!fresh.length) return
  fresh.forEach(id => shown.add(id))
  // 稀有度高的优先展示；多枚在摘要里横向列出，不强制逐枚点击
  const ranked = fresh.slice().sort((a, b) => {
    const rankA = RARITY_RANK[(allAchievements.find(x => x.id === a) || {}).rarity] || 0
    const rankB = RARITY_RANK[(allAchievements.find(x => x.id === b) || {}).rarity] || 0
    return rankB - rankA
  })
  total.value = fresh.length
  batch.value = ranked
  pending.value = ranked.slice(0, 1)
  begin()
}, { immediate: true })

watch(() => props.paused, (paused) => {
  if (!paused) begin()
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
/* A03：关闭热区至少 44×44px，位于卡片右上 */
.unlock-close {
  position: absolute; top: 0; right: 0; z-index: 3;
  width: 44px; height: 44px;
  display: flex; align-items: center; justify-content: center;
  color: rgba(255, 255, 255, 0.72); font-size: 16px; line-height: 1;
}
/* A03：多枚成就横向列表 */
.summary-list {
  width: 100%;
  margin: 0 0 24rpx;
  white-space: nowrap;
}
.summary-list-inner {
  display: inline-flex;
  align-items: flex-start;
  gap: 20rpx;
  padding: 4rpx 4rpx 8rpx;
}
.summary-item {
  width: 116rpx;
  flex: none;
  display: flex; flex-direction: column; align-items: center; gap: 8rpx;
}
.summary-item-icon {
  width: 76rpx; height: 76rpx; border-radius: 50%;
  border: 3rpx solid rgba(255, 255, 255, 0.25);
  display: flex; align-items: center; justify-content: center;
  font-size: 38rpx; box-sizing: border-box;
}
.summary-item-name {
  width: 100%; font-size: 20rpx; line-height: 1.35; color: rgba(255, 255, 255, 0.86);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: center;
}
.summary-more-num { font-size: 28rpx; font-weight: bold; color: #f6c96b; line-height: 76rpx; }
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
  display: block; margin-bottom: 16rpx; position: relative;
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
  width: 100%; min-height: 48px; padding: 20rpx;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #ffffff; border-radius: 16rpx;
  font-size: 28rpx; font-weight: bold; border: none;
  position: relative;
  display: flex; align-items: center; justify-content: center;
}
.skip-btn {
  width: 100%; min-height: 44px; margin-top: 14rpx; padding: 16rpx;
  background: transparent; color: rgba(255,255,255,0.75);
  border: 2rpx solid rgba(255,255,255,0.22); border-radius: 16rpx;
  font-size: 25rpx;
  position: relative;
  display: flex; align-items: center; justify-content: center;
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
