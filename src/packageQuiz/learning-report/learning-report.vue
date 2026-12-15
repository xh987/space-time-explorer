<template>
  <view class="page">
    <view class="hero">
      <text class="hero-title">学情报告</text>
      <text class="hero-sub">数据只来自本机学习记录 · 截至 {{ dateText }}</text>
    </view>

    <view v-if="loading" class="loading-card">
      <text class="loading-text">正在整理学情…</text>
    </view>

    <!-- 数据不足：不放 0 和空图表，只给一句可执行提示 -->
    <view v-else-if="report && !report.enough" class="empty-card">
      <text class="empty-emoji">📊</text>
      <text class="empty-title">再做一些题就能看到分析</text>
      <text class="empty-desc">已经答了 {{ report.totalAttempts }} 题，再答 {{ report.needMore }} 题就会生成各科趋势、知识点热图和一句结论。</text>
      <view class="empty-progress">
        <view class="empty-progress-fill" :style="{ width: progressPercent + '%' }"></view>
      </view>
      <text class="empty-progress-text">{{ report.totalAttempts }}/{{ MIN_ATTEMPTS }} 题</text>
      <button class="primary-btn" @tap="goPractice">去答题</button>
    </view>

    <template v-else-if="report">
      <!-- 一句话结论：比图表更先让人看懂 -->
      <view class="conclusion-card">
        <text class="conclusion-label">一句话结论</text>
        <text class="conclusion-text">{{ report.conclusion }}</text>
      </view>

      <!-- 学习量 -->
      <view class="card">
        <view class="card-head">
          <text class="card-title">学习量</text>
          <text class="card-sub">本周</text>
        </view>
        <view class="volume-row">
          <view class="volume-item">
            <text class="volume-num">{{ report.volume.answered }}</text>
            <text class="volume-label">做题</text>
          </view>
          <view class="volume-item">
            <text class="volume-num">{{ report.volume.reviewed }}</text>
            <text class="volume-label">复习</text>
          </view>
          <view class="volume-item">
            <text class="volume-num">{{ report.volume.streak }}</text>
            <text class="volume-label">连续学习天数</text>
          </view>
        </view>
        <view class="activity-head">
          <text class="activity-title">近 14 天活跃</text>
          <text class="activity-sub">最高 {{ activityMax }} 题/天</text>
        </view>
        <view class="activity-bars">
          <view v-for="bar in report.volume.bars" :key="bar.key" class="activity-col">
            <view class="activity-bar" :style="{ height: bar.height + '%' }" :class="{ empty: !bar.answered }"></view>
          </view>
        </view>
        <view class="activity-axis">
          <text class="activity-axis-text">{{ activityStart }}</text>
          <text class="activity-axis-text">{{ activityEnd }}</text>
        </view>
      </view>

      <!-- 各科正确率与趋势 -->
      <view class="card">
        <view class="card-head">
          <text class="card-title">各科正确率</text>
          <text class="card-sub">近两周 vs 前两周</text>
        </view>
        <view v-if="!report.subjects.length" class="section-empty">
          最近四周还没有新的作答记录
        </view>
        <view v-for="subject in report.subjects" :key="subject.subject" class="subject-row">
          <view class="subject-head">
            <view class="subject-name-wrap">
              <text class="subject-name">{{ subject.subjectName }}</text>
              <text class="subject-meta">近两周 {{ subject.recent.attempts }} 题</text>
            </view>
            <view class="subject-rate-wrap">
              <text class="subject-rate">{{ subject.recentRate === null ? '—' : subject.recentRate + '%' }}</text>
              <text class="subject-delta" :class="subject.deltaClass">{{ subject.deltaText }}</text>
            </view>
          </view>
          <view class="spark">
            <view v-for="(week, index) in subject.weeks" :key="index" class="spark-col">
              <view class="spark-track">
                <view class="spark-bar" :style="{ height: week.height + '%' }" :class="{ empty: !week.hasData, up: subject.deltaClass === 'up', down: subject.deltaClass === 'down' }"></view>
              </view>
              <text class="spark-label">{{ week.label }}</text>
            </view>
          </view>
        </view>
        <text class="rule-tip">趋势口径：最近 28 天按 7 天滚动分 4 段；涨跌按「近两周正确率 − 前两周正确率」计算，单位是百分点，前后两周都答满 3 题才判定。柱高按该科四周相对变化放大，方便看升降。</text>
      </view>

      <!-- 知识点掌握热图 -->
      <view class="card">
        <view class="card-head">
          <text class="card-title">知识点掌握热图</text>
          <text class="card-sub">薄弱项可点进去练</text>
        </view>
        <view class="tier-legend">
          <view v-for="tier in tiers" :key="tier.key" class="tier-chip" :style="{ color: tier.color, background: tier.bg }">
            <text class="tier-dot" :style="{ background: tier.color }"></text>
            <text>{{ tier.label }} {{ report.kp.tierCounts[tier.key] || 0 }}</text>
          </view>
        </view>

        <view v-if="report.kp.error" class="section-empty">
          知识点索引暂时不可用，热图稍后重试
        </view>
        <view v-else-if="!report.kp.all.length" class="section-empty">
          知识点样本还不够，每个知识点答满 {{ MIN_KP_ATTEMPTS }} 题才会判定三档
        </view>
        <template v-else>
          <view class="heat-grid">
            <view
              v-for="item in report.kp.shown"
              :key="item.key"
              class="heat-tile"
              :class="'tier-' + item.tier"
              @tap="handleKp(item)"
            >
              <view class="heat-top">
                <text class="heat-label">{{ item.label }}</text>
                <text v-if="item.tier === 'weak'" class="heat-action">练 ›</text>
              </view>
              <text class="heat-meta">{{ item.subjectName }} · {{ item.accuracy }}%</text>
              <view class="heat-bar">
                <view class="heat-bar-fill" :style="{ width: Math.max(6, item.accuracy) + '%' }"></view>
              </view>
            </view>
          </view>
          <text v-if="report.kp.truncated" class="rule-tip">仅展示作答量最多的 {{ KP_MAX_TILES }} 个知识点；三档计数按全部已判定知识点统计。</text>
        </template>

        <text class="rule-tip">三档规则：答满 3 题才判定。薄弱＝正确率低于 60%，或仍有 3 道以上未毕业错题在队；模糊＝正确率 60%–84%，或正确率虽高但仍有 1–2 道错题在队；掌握＝正确率 85% 及以上且没有未毕业错题在队。</text>
      </view>

      <button class="primary-btn" :disabled="exporting" @tap="exportImage">{{ exporting ? '生成中…' : '保存 / 分享报告图' }}</button>
      <view class="footer-note">报告只读本机存档，不上传题目原文与笔记；导出图不含姓名。</view>
    </template>
    <canvas canvas-id="reportShareCanvas" id="reportShareCanvas" class="share-canvas"></canvas>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { loadKpIndex } from '../../utils/knowledgeSearch'
import {
  buildLearningReport,
  MASTERY_TIERS,
  REPORT_MIN_ATTEMPTS,
  KP_MIN_ATTEMPTS,
  KP_MAX_TILES
} from '../../utils/learningReport'
import { buildLearningReportCard, exportReportCard, presentReportCard } from '../../utils/reportShare'

const store = useGameStore()
const userStore = useUserStore()

const MIN_ATTEMPTS = REPORT_MIN_ATTEMPTS
const tiers = MASTERY_TIERS
const loading = ref(true)
const report = ref(null)
let refreshSeq = 0

const dateText = computed(() => {
  const key = (report.value && report.value.todayKey) || store.getTodayStr()
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '')
  if (!matched) return key || ''
  return `${Number(matched[2])}月${Number(matched[3])}日`
})

const progressPercent = computed(() => {
  const answered = report.value ? report.value.totalAttempts : 0
  return Math.min(100, Math.round((answered / MIN_ATTEMPTS) * 100))
})

const activityMax = computed(() => {
  const bars = (report.value && report.value.volume && report.value.volume.bars) || []
  return bars.reduce((max, item) => Math.max(max, item.answered), 0)
})
const activityStart = computed(() => {
  const bars = (report.value && report.value.volume && report.value.volume.bars) || []
  return bars.length ? bars[0].label : ''
})
const activityEnd = computed(() => {
  const bars = (report.value && report.value.volume && report.value.volume.bars) || []
  return bars.length ? bars[bars.length - 1].label : ''
})

async function refresh() {
  const seq = ++refreshSeq
  loading.value = true
  let index = null
  try {
    index = await loadKpIndex()
  } catch (err) {
    console.warn('[LearningReport] 知识点索引不可用，热图降级:', err)
  }
  if (seq !== refreshSeq) return
  const todayKey = store.getTodayStr()
  report.value = buildLearningReport(store, userStore, index, todayKey)
  loading.value = false
}

onShow(refresh)

function handleKp(item) {
  if (!item || item.tier !== 'weak') return
  store.resetGame()
  const url = `/packageQuiz/game/game?mode=weak&subject=${encodeURIComponent(item.subject)}&kp=${encodeURIComponent(item.label)}&limit=10`
  uni.navigateTo({ url })
}

function goPractice() {
  uni.navigateTo({ url: '/packageQuiz/volume-select/volume-select' })
}

const exporting = ref(false)

async function exportImage() {
  if (exporting.value || !report.value) return
  exporting.value = true
  uni.showLoading({ title: '生成图片中…', mask: true })
  try {
    const filePath = await exportReportCard(buildLearningReportCard(report.value))
    uni.hideLoading()
    const result = await presentReportCard(filePath)
    if (!result.success && result.error && result.error !== '已取消') {
      uni.showToast({ title: result.error, icon: 'none' })
    }
  } catch (err) {
    uni.hideLoading()
    uni.showToast({ title: (err && err.message) || '生成失败', icon: 'none' })
  } finally {
    exporting.value = false
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 24rpx 24rpx calc(48rpx + env(safe-area-inset-bottom));
  background: var(--c-page);
  box-sizing: border-box;
}
.hero { padding: 8rpx 4rpx 20rpx; }
.hero-title { display: block; font-size: 44rpx; font-weight: 700; color: var(--c-ink); }
.hero-sub { display: block; margin-top: 8rpx; font-size: 24rpx; color: var(--c-ink-3); }

.loading-card {
  margin-top: 24rpx;
  padding: 64rpx 0;
  border-radius: 24rpx;
  background: var(--c-surface);
  text-align: center;
}
.loading-text { font-size: 28rpx; color: var(--c-ink-3); }

.conclusion-card {
  margin-bottom: 20rpx;
  padding: 28rpx;
  border-radius: 24rpx;
  background: var(--c-brand);
  color: #fff;
  box-shadow: var(--shadow-card);
}
.conclusion-label { display: block; font-size: 22rpx; opacity: 0.78; }
.conclusion-text { display: block; margin-top: 10rpx; font-size: 32rpx; line-height: 1.55; font-weight: 600; }

.card {
  margin-bottom: 20rpx;
  padding: 24rpx;
  border-radius: 24rpx;
  background: var(--c-surface);
  box-shadow: var(--shadow-card);
}
.card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 18rpx;
}
.card-title { font-size: 30rpx; font-weight: 700; color: var(--c-ink); }
.card-sub { font-size: 22rpx; color: var(--c-ink-3); }

.volume-row {
  display: flex;
  padding: 8rpx 0 20rpx;
  border-bottom: 1rpx solid var(--c-line);
}
.volume-item { flex: 1; display: flex; flex-direction: column; align-items: center; }
.volume-num { font-size: 48rpx; font-weight: 700; color: var(--c-brand-ink); }
.volume-label { margin-top: 4rpx; font-size: 22rpx; color: var(--c-ink-3); }

.activity-head { display: flex; justify-content: space-between; margin-top: 18rpx; }
.activity-title { font-size: 24rpx; font-weight: 600; color: var(--c-ink-2); }
.activity-sub { font-size: 22rpx; color: var(--c-ink-3); }
.activity-bars {
  display: flex;
  align-items: flex-end;
  gap: 6rpx;
  height: 112rpx;
  margin-top: 12rpx;
}
.activity-col { flex: 1; height: 100%; display: flex; align-items: flex-end; }
.activity-bar {
  width: 100%;
  min-height: 4rpx;
  border-radius: 6rpx 6rpx 2rpx 2rpx;
  background: var(--c-brand-light, #7d8bf0);
}
.activity-bar.empty { background: var(--c-surface-3); }
.activity-axis { display: flex; justify-content: space-between; margin-top: 6rpx; }
.activity-axis-text { font-size: 20rpx; color: var(--c-ink-4); }

.subject-row { padding: 18rpx 0; border-top: 1rpx solid var(--c-line); }
.subject-row:first-of-type { border-top: none; }
.subject-head { display: flex; align-items: center; gap: 16rpx; }
.subject-name-wrap { flex: 1; min-width: 0; }
.subject-name { display: block; font-size: 28rpx; font-weight: 700; color: var(--c-ink); }
.subject-meta { display: block; margin-top: 4rpx; font-size: 22rpx; color: var(--c-ink-3); }
.subject-rate-wrap { display: flex; align-items: baseline; gap: 10rpx; }
.subject-rate { font-size: 38rpx; font-weight: 700; color: var(--c-ink); }
.subject-delta { font-size: 24rpx; font-weight: 600; }
.subject-delta.up { color: var(--c-success-text); }
.subject-delta.down { color: var(--c-error-text); }
.subject-delta.flat { color: var(--c-ink-3); }

.spark {
  display: flex;
  align-items: flex-end;
  gap: 16rpx;
  height: 92rpx;
  margin-top: 14rpx;
  padding: 0 4rpx;
}
.spark-col { flex: 1; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; }
.spark-track { width: 100%; flex: 1; display: flex; align-items: flex-end; }
.spark-bar {
  width: 100%;
  min-height: 4rpx;
  border-radius: 6rpx 6rpx 2rpx 2rpx;
  background: var(--c-brand);
  opacity: 0.82;
}
.spark-bar.empty { background: var(--c-surface-3); opacity: 1; }
.spark-bar.up { background: var(--c-success-text); }
.spark-bar.down { background: var(--c-error-text); }
.spark-label { margin-top: 6rpx; font-size: 20rpx; color: var(--c-ink-4); white-space: nowrap; }

.tier-legend { display: flex; flex-wrap: wrap; gap: 12rpx; margin-bottom: 18rpx; }
.tier-chip {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 600;
}
.tier-dot { width: 12rpx; height: 12rpx; border-radius: 50%; }

.heat-grid { display: flex; flex-wrap: wrap; gap: 12rpx; }
.heat-tile {
  width: calc(50% - 6rpx);
  box-sizing: border-box;
  padding: 16rpx;
  border-radius: 16rpx;
  border: 1rpx solid transparent;
  background: var(--c-surface-2);
}
.heat-tile.tier-weak { background: var(--c-error-bg); border-color: rgba(229, 72, 77, 0.28); }
.heat-tile.tier-fair { background: var(--c-warning-bg); border-color: rgba(232, 163, 23, 0.26); }
.heat-tile.tier-solid { background: var(--c-success-bg); border-color: rgba(46, 158, 107, 0.24); }
.heat-top { display: flex; align-items: center; gap: 8rpx; }
.heat-label {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--c-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.heat-action {
  flex-shrink: 0;
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
  background: var(--c-error-text);
  color: #fff;
  font-size: 20rpx;
  font-weight: 600;
}
.heat-meta { display: block; margin-top: 6rpx; font-size: 20rpx; color: var(--c-ink-3); }
.heat-bar { height: 6rpx; margin-top: 10rpx; border-radius: 3rpx; background: rgba(127, 127, 127, 0.16); overflow: hidden; }
.heat-bar-fill { height: 100%; border-radius: 3rpx; background: currentColor; opacity: 0.72; }
.tier-weak .heat-bar-fill { background: var(--c-error-text); opacity: 0.7; }
.tier-fair .heat-bar-fill { background: var(--c-warning-text); opacity: 0.7; }
.tier-solid .heat-bar-fill { background: var(--c-success-text); opacity: 0.7; }

.section-empty {
  padding: 40rpx 12rpx;
  text-align: center;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--c-ink-3);
}
.rule-tip {
  display: block;
  margin-top: 16rpx;
  font-size: 20rpx;
  line-height: 1.6;
  color: var(--c-ink-4);
}

.empty-card {
  margin-top: 12rpx;
  padding: 72rpx 36rpx 48rpx;
  border-radius: 24rpx;
  background: var(--c-surface);
  box-shadow: var(--shadow-card);
  text-align: center;
}
.empty-emoji { display: block; font-size: 64rpx; margin-bottom: 16rpx; }
.empty-title { display: block; font-size: 32rpx; font-weight: 700; color: var(--c-ink); }
.empty-desc { display: block; margin-top: 12rpx; font-size: 24rpx; line-height: 1.7; color: var(--c-ink-3); }
.empty-progress {
  height: 12rpx;
  margin: 28rpx auto 8rpx;
  border-radius: 6rpx;
  background: var(--c-surface-3);
  overflow: hidden;
}
.empty-progress-fill { height: 100%; border-radius: 6rpx; background: var(--c-brand); }
.empty-progress-text { display: block; font-size: 22rpx; color: var(--c-ink-4); }

.primary-btn {
  margin: 32rpx 0 0;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 999rpx;
  background: var(--c-brand);
  color: #fff;
  font-size: 28rpx;
}
.primary-btn::after { border: none; }
.share-canvas {
  position: fixed;
  left: -9999px;
  top: 0;
  width: 750px;
  height: 1000px;
  pointer-events: none;
}

.footer-note {
  padding: 12rpx 4rpx 0;
  text-align: center;
  font-size: 20rpx;
  color: var(--c-ink-4);
}
</style>
