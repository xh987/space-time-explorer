<template>
  <view class="page">
    <view class="sheet">
      <text class="head-title">学习周报</text>
      <text class="head-range">{{ rangeText }}</text>

      <!-- 生成条件与学习日同源：只要本周有学习行为（含重打/复习/小卷）就出周报，题数可以是 0 -->
      <template v-if="days === 0">
        <view class="empty">
          <text class="empty-title">本周还没有学习记录</text>
          <text class="empty-sub">答一道题就能生成这份周报</text>
          <button class="btn" @click="goPractice">去练一关</button>
        </view>
      </template>

      <template v-else>
        <view class="stats">
          <view class="stat">
            <text class="stat-num">{{ days }}</text>
            <text class="stat-label">学习天数 / 7</text>
          </view>
          <view class="stat">
            <text class="stat-num">{{ answered }}</text>
            <text class="stat-label">答题</text>
          </view>
          <view class="stat">
            <text class="stat-num">{{ rateText }}</text>
            <text class="stat-label">正确率</text>
          </view>
          <view class="stat">
            <text class="stat-num">{{ addedCards }}</text>
            <text class="stat-label">新增知识卡</text>
          </view>
        </view>

        <text class="compare">{{ compareText }}</text>

        <!-- 掌握标准达标：按课看本周正确率，数据只读本机作答记录 -->
        <view class="mastery">
          <text class="weak-title">掌握标准达标</text>
          <text class="mastery-line">达标 {{ masteryWeek.done }} 课 / 本周练了 {{ masteryWeek.total }} 课</text>
          <view v-if="masteryWeek.missed.length" class="mastery-missed">
            <text class="mastery-missed-title">未达标：</text>
            <text v-for="item in masteryWeek.missed" :key="item.id" class="mastery-missed-row">{{ item.name }} {{ item.percent }}%</text>
          </view>
          <text v-else-if="masteryWeek.total" class="mastery-all">本周练过的课都达标了</text>
          <text class="mastery-tip">口径：一课本周答对次数 ÷ 作答次数 ≥ 80% 算达标，含复习与错题重练；数据取自本机本周答题记录。</text>
        </view>

        <view class="weak">
          <text class="weak-title">最需要练的课</text>
          <view v-for="item in weak" :key="item.id" class="weak-row" @click="goDrill(item)">
            <view class="weak-main">
              <text class="weak-name">{{ item.name }}</text>
              <text class="weak-meta">{{ item.volumeName }} · {{ item.count }} 题 {{ item.percent }}%</text>
            </view>
            <text class="weak-go">去练</text>
          </view>
          <text v-if="!weak.length" class="compare">练习样本还太少，暂不列薄弱课</text>
        </view>

        <text class="summary">{{ summary }}</text>

        <button class="btn" :disabled="exporting" @click="exportImage">{{ exporting ? '生成中…' : '保存 / 分享周报图' }}</button>
        <button class="btn secondary" @click="copyText">复制文字版</button>
      </template>
    </view>
    <canvas canvas-id="reportShareCanvas" id="reportShareCanvas" class="share-canvas"></canvas>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useGameStore } from '@/stores'
import { buildParentReportCard, exportReportCard, presentReportCard } from '@/utils/reportShare'
import { getCardPool } from '@/utils/companion'
import { getWeekBounds, getAnswerStatsInRange } from '@/utils/weeklyTasks'
import { buildLevelId } from '@/utils/levelUtils'
import { buildLessonMastery } from '@/utils/masteryHeat'
import { getLessonDay } from '@/utils/lessonStats'
import { getLocalDateKey } from '@/utils/localDate'

const DAY = 86400000

const store = useGameStore()
const poolMap = {}
getCardPool().forEach((card) => { poolMap[card.id] = card })

const now = new Date()
const bounds = getWeekBounds(now)
const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
const elapsedDays = Math.min(7, Math.floor((todayStart - bounds.start) / DAY) + 1)
const inProgress = elapsedDays < 7

function inRange(timestamp, start, end) {
  return typeof timestamp === 'number' && timestamp >= start && timestamp < end
}

// 作答统计与周常同源（getAnswerStatsInRange）：学习天数与题数在同一份口径里算，
// 不再单独读 metrics 日汇总，避免同一天周报与周常显示不同题数
const weekStats = getAnswerStatsInRange(store, bounds.start, bounds.end)
const answered = weekStats.answered
const correct = weekStats.correct

// 学习天数：有作答即算（含旧关重打、错题重练与小卷），0 作答的空卷与纯签到不计
const days = Math.min(7, weekStats.activeDays)

const rate = answered ? Math.round((correct / answered) * 100) : 0
// 题数为 0（例如当天只有重打/签到式学习）时不给「正确率 0%」，用占位避免误导
const hasAnswers = answered > 0
const rateText = hasAnswers ? `${rate}%` : '—'

// 上周对照：本周进行中只比上周同期（周一至同一星期几）
const lastBounds = getWeekBounds(new Date(now.getTime() - 7 * DAY))
const compareStart = lastBounds.start
const compareEnd = lastBounds.start + elapsedDays * DAY
const lastStats = getAnswerStatsInRange(store, compareStart, compareEnd)
const lastAnswered = lastStats.answered
const lastRate = lastAnswered ? Math.round((lastStats.correct / lastAnswered) * 100) : 0

const compareText = (() => {
  if (!lastAnswered) return '上周无记录'
  if (!hasAnswers) return '本周暂无有效作答，暂不与上周对比'
  const label = inProgress ? '对比上周同期' : '对比上周'
  const deltaAnswer = answered - lastAnswered
  const deltaRate = rate - lastRate
  return `${label}：答题 ${deltaAnswer >= 0 ? '+' : ''}${deltaAnswer} · 正确率 ${deltaRate >= 0 ? '+' : ''}${deltaRate}pp`
})()

// 新增知识卡：第 3 关首次通关时间落在本周
const addedCards = Object.keys(store.levelProgress || {}).filter((id) => {
  if (!id.endsWith('-3')) return false
  const item = store.levelProgress[id]
  return item && item.completed && inRange(item.completedAt, bounds.start, bounds.end)
}).length

// 掌握标准达标：按课聚合本周「作答次数 / 答对次数」。
// 课级计数来自 lessonStats 的按日分桶（保留 60 天，答题时统一写入，含复习、重练与小卷）；
// 只读，不改题库、不动间隔重复队列。本周正确率 ≥80% 记达标，未达标的课最多列 5 条。
const masteryWeek = (() => {
  const map = {}
  for (let i = 0; i < 7; i += 1) {
    const ts = bounds.start + i * DAY
    if (ts >= bounds.end) break
    const rows = getLessonDay(getLocalDateKey(ts), store.answerHistory)
    rows.forEach((row) => {
      if (!row || !row.k) return
      if (!map[row.k]) map[row.k] = { answered: 0, correct: 0 }
      map[row.k].answered += Number(row.n) || 0
      map[row.k].correct += Number(row.c) || 0
    })
  }
  const lessons = Object.keys(map).map((key) => {
    const row = map[key]
    const card = poolMap[key]
    const ratio = row.answered > 0 ? row.correct / row.answered : 0
    return {
      id: key,
      name: card ? card.name : key.split(':').slice(-1)[0],
      answered: row.answered,
      percent: Math.round(ratio * 100),
      done: row.answered > 0 && ratio >= 0.8
    }
  }).filter((item) => item.answered > 0)
  const missed = lessons
    .filter((item) => !item.done)
    .sort((a, b) => a.percent - b.percent || b.answered - a.answered)
    .slice(0, 5)
  return {
    total: lessons.length,
    done: lessons.filter((item) => item.done).length,
    missed
  }
})()

// 最薄弱课：累计口径，只取作答 ≥3 题的课
const weak = (() => {
  // 与掌握度热力同一套题号解析（含 ls-7-choice-5 这类靠标签补课号的旧题）
  const mastery = buildLessonMastery(store, '')
  return Object.keys(mastery)
    .filter((key) => poolMap[key] && mastery[key].attempts >= 3)
    .map((key) => {
      const row = mastery[key]
      const card = poolMap[key]
      return {
        id: key,
        card,
        name: card.name,
        volumeName: card.volumeName,
        count: row.attempts,
        percent: row.attempts ? Math.round((row.correct / row.attempts) * 100) : 0,
        wrong: row.attempts - row.correct
      }
    })
    .sort((a, b) => a.percent - b.percent || b.wrong - a.wrong)
    .slice(0, 3)
})()

const summary = (() => {
  if (!hasAnswers) return `这周学习 ${days} 天，还没有有效作答记录。`
  const head = `这周练了 ${days} 天、${answered} 道题，正确率 ${rate}%。`
  if (weak.length) return `${head}建议先补「${weak[0].name}」。`
  if (rate >= 90) return `${head}保持这个节奏。`
  return `${head}暂时没有明显短板。`
})()

const rangeText = `${bounds.startDate.getMonth() + 1}月${bounds.startDate.getDate()}日 - ${bounds.endDate.getMonth() + 1}月${bounds.endDate.getDate()}日${inProgress ? ' · 本周进行中' : ''}`

const textVersion = computed(() => {
  const lines = [`【学习周报】${rangeText}`]
  lines.push(`学习 ${days} 天 · 答题 ${answered} 道 · 正确率 ${rateText}`)
  lines.push(compareText)
  if (weak.length) {
    lines.push('待加强：' + weak.slice(0, 2).map((item) => `${item.name} ${item.percent}%`).join('、'))
  }
  lines.push(`掌握标准达标 ${masteryWeek.done} / ${masteryWeek.total} 课`)
  if (masteryWeek.missed.length) {
    lines.push('未达标：' + masteryWeek.missed.map((item) => `${item.name} ${item.percent}%`).join('、'))
  }
  lines.push(addedCards ? `新增知识卡 ${addedCards} 张` : '本周没有新增知识卡')
  return lines.join('\n')
})

function copyText() {
  uni.setClipboardData({
    data: textVersion.value,
    success: () => uni.showToast({ title: '已复制', icon: 'none' }),
    fail: () => uni.showToast({ title: '复制失败', icon: 'none' })
  })
}

const exporting = ref(false)

async function exportImage() {
  if (exporting.value) return
  exporting.value = true
  uni.showLoading({ title: '生成图片中…', mask: true })
  try {
    const model = buildParentReportCard({
      rangeText,
      days,
      answered,
      rateText,
      addedCards,
      masteryDone: masteryWeek.done,
      masteryTotal: masteryWeek.total,
      weak,
      summary
    })
    const filePath = await exportReportCard(model)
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

function goDrill(item) {
  if (!item) return
  uni.navigateTo({
    url: `/packageQuiz/adventure-map/adventure-map?subject=${item.card.subject}&volume=${item.card.volume}&highlight=${buildLevelId(item.card.chapter, 1, item.card.subject)}`
  })
}

function goPractice() {
  uni.navigateTo({ url: '/packageQuiz/volume-select/volume-select' })
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--c-page);
  padding: 16rpx 16rpx calc(16rpx + env(safe-area-inset-bottom));
}
.sheet {
  padding: 24rpx;
  background: var(--c-surface);
  border-radius: 24rpx;
}
.head-title {
  font-size: 34rpx;
  font-weight: 600;
  color: var(--c-ink);
}
.head-range {
  margin-left: 16rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.stats {
  display: flex;
  margin-top: 20rpx;
  padding: 14rpx 0;
  border-top: 1rpx solid var(--c-line);
  border-bottom: 1rpx solid var(--c-line);
}
.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.stat-num {
  font-size: 44rpx;
  font-weight: 600;
  color: var(--c-brand-ink);
}
.stat-label {
  margin-top: 6rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.compare {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.weak {
  margin-top: 16rpx;
}
.mastery {
  margin-top: 16rpx;
}
.mastery-line {
  display: block;
  margin-top: 8rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--c-brand-ink);
}
.mastery-missed {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6rpx 12rpx;
  margin-top: 8rpx;
}
.mastery-missed-title {
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.mastery-missed-row {
  font-size: 24rpx;
  color: var(--c-ink-2);
}
.mastery-all {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--c-success-text);
}
.mastery-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.55;
  color: var(--c-ink-4);
}
.weak-title {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--c-ink-2);
}
.weak-row {
  display: flex;
  align-items: center;
  padding: 12rpx 0;
  border-bottom: 1rpx solid var(--c-line);
}
.weak-main {
  flex: 1;
}
.weak-name, .weak-meta {
  display: block;
}
.weak-name {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--c-ink);
}
.weak-meta {
  margin-top: 4rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.weak-go {
  font-size: 24rpx;
  color: var(--c-brand-ink);
  padding: 8rpx 18rpx;
  background: var(--c-brand-soft);
  border-radius: 20rpx;
}
.summary {
  display: block;
  margin-top: 16rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--c-ink-2);
}
.btn {
  margin: 18rpx 0 0;
  font-size: 26rpx;
  color: #ffffff;
  background: var(--c-brand);
  border-radius: 999rpx;
  line-height: 76rpx;
  height: 76rpx;
}
.btn::after {
  border: none;
}
.btn.secondary {
  margin-top: 12rpx;
  color: var(--c-brand-ink);
  background: var(--c-surface-2, #f1f3f8);
}
.share-canvas {
  position: fixed;
  left: -9999px;
  top: 0;
  width: 750px;
  height: 1000px;
  pointer-events: none;
}
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60rpx 0 20rpx;
}
.empty-title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--c-ink);
}
.empty-sub {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
</style>
