<template>
  <view class="page">
    <view class="sheet">
      <text class="head-title">学习周报</text>
      <text class="head-range">{{ rangeText }}</text>

      <template v-if="answered < 5">
        <view class="empty">
          <text class="empty-title">{{ answered ? '本周答题 ' + answered + ' 道' : '本周还没有答题记录' }}</text>
          <text class="empty-sub">{{ answered ? '再练 ' + (5 - answered) + ' 道就有周报了' : '练 5 道就能生成这份周报' }}</text>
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
            <text class="stat-num">{{ rate }}%</text>
            <text class="stat-label">正确率</text>
          </view>
          <view class="stat">
            <text class="stat-num">{{ addedCards }}</text>
            <text class="stat-label">新增知识卡</text>
          </view>
        </view>

        <text class="compare">{{ compareText }}</text>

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

        <button class="btn" @click="copyText">复制文字版</button>
      </template>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { useGameStore } from '@/stores'
import { useUserStore } from '@/stores/user'
import { getCardPool } from '@/utils/companion'
import { getWeekBounds, getWeekStudyDays } from '@/utils/weeklyTasks'
import { buildLevelId } from '@/utils/levelUtils'

const DAY = 86400000
const VOLUME_BY_CODE = { '7a': 'upper', '7b': 'lower', '8a': 'grade8a', '8b': 'grade8b', '9a': 'grade9a', '9b': 'grade9b' }
const SUBJECT_BY_PREFIX = { ls: 'history', wh: 'history', md: 'morality', geo: 'geography', bio: 'biology', chem: 'chemistry' }

const store = useGameStore()
const userStore = useUserStore()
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

const weekAnswers = (store.answerHistory || []).filter((item) => item && inRange(item.timestamp, bounds.start, bounds.end))

// 小卷/重练卷按卷级汇总计入答题数：答题数 = 逐题条数 + 小卷题数
function examTotals(start, end) {
  return (store.examHistory || []).filter((e) => e && inRange(e.timestamp, start, end))
    .reduce((acc, e) => {
      acc.total += Number(e.total) || 0
      acc.correct += Number(e.correct) || 0
      return acc
    }, { total: 0, correct: 0 })
}
const weekExam = examTotals(bounds.start, bounds.end)

const answered = weekAnswers.length + weekExam.total
const correct = weekAnswers.filter((item) => item.isCorrect).length + weekExam.correct
const days = getWeekStudyDays(store, userStore.lastStudyDate, now)
const rate = answered ? Math.round((correct / answered) * 100) : 0

// 上周对照：本周进行中只比上周同期（周一至同一星期几）
const lastBounds = getWeekBounds(new Date(now.getTime() - 7 * DAY))
const compareStart = lastBounds.start
const compareEnd = lastBounds.start + elapsedDays * DAY
const lastAnswers = (store.answerHistory || []).filter((item) => item && inRange(item.timestamp, compareStart, compareEnd))
const lastExam = examTotals(compareStart, compareEnd)
const lastAnswered = lastAnswers.length + lastExam.total
const lastRate = lastAnswered
  ? Math.round(((lastAnswers.filter((item) => item.isCorrect).length + lastExam.correct) / lastAnswered) * 100)
  : 0

const compareText = (() => {
  if (!lastAnswered) return '上周无记录'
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

// 最薄弱课：累计口径，只取作答 ≥3 题的课
const weak = (() => {
  const rows = {}
  Object.keys(store.questionStats || {}).forEach((qid) => {
    const item = store.questionStats[qid]
    if (!item || !item.count) return
    const parts = qid.split('-')
    const subject = SUBJECT_BY_PREFIX[parts[0]]
    const volume = VOLUME_BY_CODE[parts[1]]
    const chapter = Number(parts[2])
    if (!subject || !volume || !chapter || !poolMap[`${subject}:${volume}:${chapter}`]) return
    const key = `${subject}:${volume}:${chapter}`
    if (!rows[key]) rows[key] = { count: 0, correct: 0 }
    rows[key].count += Number(item.count) || 0
    rows[key].correct += Number(item.correct) || 0
  })
  return Object.keys(rows)
    .map((key) => {
      const row = rows[key]
      const card = poolMap[key]
      return {
        id: key,
        card,
        name: card.name,
        volumeName: card.volumeName,
        count: row.count,
        percent: row.count ? Math.round((row.correct / row.count) * 100) : 0,
        wrong: row.count - row.correct
      }
    })
    .filter((row) => row.count >= 3)
    .sort((a, b) => a.percent - b.percent || b.wrong - a.wrong)
    .slice(0, 3)
})()

const summary = (() => {
  const head = `这周练了 ${days} 天、${answered} 道题，正确率 ${rate}%。`
  if (weak.length) return `${head}建议先补「${weak[0].name}」。`
  if (rate >= 90) return `${head}保持这个节奏。`
  return `${head}暂时没有明显短板。`
})()

const rangeText = `${bounds.startDate.getMonth() + 1}月${bounds.startDate.getDate()}日 - ${bounds.endDate.getMonth() + 1}月${bounds.endDate.getDate()}日${inProgress ? ' · 本周进行中' : ''}`

const textVersion = computed(() => {
  const lines = [`【学习周报】${rangeText}`]
  lines.push(`学习 ${days} 天 · 答题 ${answered} 道 · 正确率 ${rate}%`)
  lines.push(compareText)
  if (weak.length) {
    lines.push('待加强：' + weak.slice(0, 2).map((item) => `${item.name} ${item.percent}%`).join('、'))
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
  padding: 16rpx;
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
  font-size: 20rpx;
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
  font-size: 20rpx;
  color: var(--c-ink-3);
}
.weak-go {
  font-size: 22rpx;
  color: var(--c-brand-text);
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
