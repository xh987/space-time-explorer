<template>
  <view class="page">
    <view class="hero">
      <text class="hero-title">薄弱点重练</text>
      <text class="hero-sub">按知识点错误率排序 · 答对会拉低错误率</text>
    </view>

    <view class="rule">
      <text class="rule-title">错误率怎么算</text>
      <text class="rule-text">知识点下所有练过的题：累计答错次数 ÷ 累计作答次数。重做、复习、小卷与薄弱点练习都计入；答对一次，分母 +1、错误率就会下降。</text>
    </view>

    <view v-if="weakPoints.length" class="top-card">
      <view class="top-main">
        <text class="top-label">最薄弱</text>
        <text class="top-title">{{ weakPoints[0].subjectName }} · {{ weakPoints[0].label }}</text>
        <text class="top-meta">错 {{ weakPoints[0].wrong }} / 共 {{ weakPoints[0].attempts }} 次 · 错误率 {{ formatErrorRate(weakPoints[0].errorRate) }}</text>
      </view>
      <text class="top-btn" @tap="startPractice(weakPoints[0])">练这个</text>
    </view>

    <view v-if="loading" class="empty">
      <text class="empty-title">正在统计薄弱点…</text>
    </view>
    <view v-else-if="weakPoints.length === 0" class="empty">
      <text class="empty-emoji">🌱</text>
      <text class="empty-title">还没有可统计的薄弱点</text>
      <text class="empty-desc">先去答题，答错的题会自动归集；这里会按知识点错误率排出来</text>
    </view>
    <view v-else class="list">
      <view v-for="(item, index) in weakPoints" :key="item.key" class="row">
        <view class="row-head">
          <text class="row-rank">{{ index + 1 }}</text>
          <view class="row-head-main">
            <text class="row-title">{{ item.label }}</text>
            <text class="row-sub">{{ item.subjectName }}<text v-if="volumeText(item)"> · {{ volumeText(item) }}</text></text>
          </view>
          <text class="row-rate">{{ formatErrorRate(item.errorRate) }}</text>
        </view>
        <view class="bar">
          <view class="bar-fill" :style="{ width: Math.max(4, item.errorRate * 100) + '%' }"></view>
        </view>
        <view class="row-foot">
          <text class="row-meta">错 {{ item.wrong }} / 共 {{ item.attempts }} 次</text>
          <text class="row-practice" @tap="startPractice(item)">练这个知识点 ›</text>
        </view>
      </view>
    </view>

    <view class="back" @tap="goBack">返回错题本</view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { loadKpIndex } from '../../utils/knowledgeSearch'
import {
  buildWeakPointsFromIndex,
  buildWeakPointsFromWrong,
  formatErrorRate
} from '../../utils/weakPoints'

const store = useGameStore()
const loading = ref(true)
const weakPoints = ref([])

const VOLUME_NAMES = {
  grade7a: '七年级上册',
  grade7b: '七年级下册',
  grade8a: '八年级上册',
  grade8b: '八年级下册',
  grade9a: '九年级上册',
  grade9b: '九年级下册',
  upper: '上册',
  lower: '下册'
}

function volumeText(item) {
  const list = (item && item.volumes) || []
  return list.map(v => VOLUME_NAMES[v] || v).filter(Boolean).join(' / ')
}

const refresh = async () => {
  loading.value = true
  try {
    const index = await loadKpIndex()
    weakPoints.value = buildWeakPointsFromIndex(index, store.questionStats)
  } catch (err) {
    console.warn('[WeakPoints] 知识点索引不可用，按错题快照兜底:', err)
    weakPoints.value = buildWeakPointsFromWrong(store.wrongQuestions, store.questionStats)
  }
  loading.value = false
}

onShow(refresh)

const startPractice = (item) => {
  if (!item) return
  const url = `/packageQuiz/game/game?mode=weak&subject=${encodeURIComponent(item.subject)}&kp=${encodeURIComponent(item.label)}&limit=10`
  store.resetGame()
  uni.navigateTo({ url })
}

const goBack = () => {
  uni.navigateBack({ fail: () => uni.redirectTo({ url: '/packageQuiz/wrong-book/wrong-book' }) })
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 16px 16px calc(32px + env(safe-area-inset-bottom));
  background: var(--c-page);
  box-sizing: border-box;
}
.hero { margin-bottom: 12px; }
.hero-title { display: block; font-size: 22px; font-weight: bold; color: var(--c-ink); }
.hero-sub { display: block; margin-top: 4px; font-size: 12px; color: var(--c-ink-3); }
.rule {
  margin-bottom: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--c-surface);
}
.rule-title { display: block; font-size: 12px; font-weight: bold; color: var(--c-ink-2); }
.rule-text { display: block; margin-top: 4px; font-size: 12px; line-height: 1.55; color: var(--c-ink-3); }
.top-card {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  padding: 14px;
  border-radius: 14px;
  background: var(--c-brand);
}
.top-main { flex: 1; min-width: 0; }
.top-label { display: block; font-size: 12px; color: rgba(255, 255, 255, 0.8); }
.top-title { display: block; margin-top: 3px; font-size: 16px; font-weight: bold; color: #fff; }
.top-meta { display: block; margin-top: 4px; font-size: 12px; color: rgba(255, 255, 255, 0.86); }
.top-btn {
  flex-shrink: 0;
  padding: 0 16px;
  height: 36px;
  line-height: 36px;
  border-radius: 18px;
  background: #fff;
  color: var(--c-brand-ink);
  font-size: 13px;
  font-weight: bold;
}
.empty { padding: 60px 20px; text-align: center; }
.empty-emoji { display: block; font-size: 32px; margin-bottom: 8px; }
.empty-title { display: block; font-size: 15px; font-weight: bold; color: var(--c-ink-2); }
.empty-desc { display: block; margin-top: 6px; font-size: 12px; color: var(--c-ink-4); }
.list { display: flex; flex-direction: column; gap: 10px; }
.row { padding: 12px 14px; border-radius: 12px; background: var(--c-surface); }
.row-head { display: flex; align-items: center; gap: 10px; }
.row-rank {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  line-height: 24px;
  text-align: center;
  border-radius: 12px;
  background: var(--c-surface-3);
  color: var(--c-ink-3);
  font-size: 12px;
  font-weight: bold;
}
.row-head-main { flex: 1; min-width: 0; }
.row-title { display: block; font-size: 14px; font-weight: bold; color: var(--c-ink); }
.row-sub { display: block; margin-top: 2px; font-size: 12px; color: var(--c-ink-3); }
.row-rate { flex-shrink: 0; font-size: 18px; font-weight: bold; color: var(--c-error-text); }
.bar { height: 6px; margin-top: 9px; border-radius: 3px; background: var(--c-surface-3); overflow: hidden; }
.bar-fill { height: 100%; border-radius: 3px; background: var(--c-error-text); }
.row-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
}
.row-meta { color: var(--c-ink-3); }
.row-practice { margin-left: auto; color: var(--c-brand-ink); font-weight: bold; }
.back {
  margin-top: 20px;
  height: 42px;
  line-height: 42px;
  text-align: center;
  border-radius: 12px;
  background: var(--c-surface);
  color: var(--c-ink-2);
  font-size: 14px;
}
</style>
