<template>
  <view class="page">
    <view class="hero">
      <text class="hero-title">错题本</text>
      <text class="hero-sub">原题 + 同类变式都答对才移出；再错自动回炉</text>
    </view>

    <view class="counts">
      <view class="count-item">
        <text class="count-num">{{ counts.mastered }}</text>
        <text class="count-label">已掌握</text>
      </view>
      <view class="count-item">
        <text class="count-num due">{{ counts.due }}</text>
        <text class="count-label">待复习</text>
      </view>
      <view class="count-item">
        <text class="count-num stubborn">{{ counts.stubborn }}</text>
        <text class="count-label">顽固</text>
      </view>
    </view>

    <view class="actions">
      <view class="action-btn primary" :class="{ disabled: counts.due === 0 }" @tap="startReview('due')">
        <text class="action-title">开始复习</text>
        <text class="action-desc">{{ counts.due > 0 ? '到期 ' + counts.due + ' 题 · 同类变式' : '今日没有到期题' }}</text>
      </view>
      <view class="action-btn" :class="{ disabled: counts.stubborn === 0 }" @tap="startReview('stubborn')">
        <text class="action-title">顽固强化</text>
        <text class="action-desc">{{ counts.stubborn > 0 ? counts.stubborn + ' 题 · 错 3 次以上' : '暂无顽固错题' }}</text>
      </view>
    </view>

    <view class="filters">
      <text
        v-for="tab in tabs"
        :key="tab.key"
        class="filter"
        :class="{ active: filter === tab.key }"
        @tap="filter = tab.key"
      >{{ tab.label }}</text>
    </view>

    <view v-if="loading" class="empty">
      <text class="empty-title">正在读取错题…</text>
    </view>
    <view v-else-if="visible.length === 0" class="empty">
      <text class="empty-emoji">📭</text>
      <text class="empty-title">这里还没有错题</text>
      <text class="empty-desc">答错的题会自动进来；答对原题和同类变式后移出</text>
    </view>
    <view v-else class="list">
      <view v-for="item in visible" :key="item.key" class="row">
        <view class="row-head">
          <text class="row-book">{{ item.subjectName }} · {{ item.volumeName }}</text>
          <text class="row-type">{{ item.typeName }}</text>
          <text v-if="item.stubborn" class="row-stubborn">顽固</text>
          <text v-if="item.mastered" class="row-mastered">已掌握</text>
        </view>
        <text class="row-lesson">{{ item.lessonName }}<text v-if="item.pointName"> · {{ item.pointName }}</text></text>
        <text class="row-stem">{{ item.content || '题目内容待加载（进入复习时自动还原）' }}</text>
        <view class="row-foot">
          <text class="row-wrong">错 {{ item.w }} 次</text>
          <text class="row-diff">{{ item.difficultyName }}</text>
          <text class="row-progress">{{ progressText(item) }}</text>
          <text class="row-next">{{ nextText(item) }}</text>
        </view>
      </view>
    </view>

    <view class="back" @tap="goBack">返回</view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { loadQuestionsBySubject } from '../quizKit/questionLoader'
import {
  getWrongBookEntries,
  countWrongBook,
  getQuestionSubjectId,
  getQuestionVolumeId
} from '../../utils/reviewQueue'
import { getQuestionLesson, getQuestionPoint } from '../../utils/reviewVariant'

const store = useGameStore()

const SUBJECT_NAMES = {
  history: '历史',
  morality: '道德与法治',
  geography: '地理',
  biology: '生物',
  chemistry: '化学'
}

const TYPE_NAMES = { choice: '选择', judge: '判断', fill: '填空' }
const DIFFICULTY_NAMES = { 1: '基础', 2: '进阶', 3: '挑战' }
const GRADE_NAMES = { 7: '七', 8: '八', 9: '九' }

const tabs = [
  { key: 'all', label: '全部' },
  { key: 'due', label: '待复习' },
  { key: 'stubborn', label: '顽固' },
  { key: 'mastered', label: '已掌握' }
]

const filter = ref('all')
const loading = ref(true)
const counts = ref({ mastered: 0, due: 0, stubborn: 0, total: 0 })
const items = ref([])

const today = store.getTodayStr()

function volumeName(volumeId) {
  const matched = /grade(\d)-(complete|lower|upper)/.exec(String(volumeId || ''))
  if (!matched) return volumeId || '未分册'
  const term = matched[2] === 'lower' ? '下册' : '上册'
  return `${GRADE_NAMES[matched[1]] || matched[1]}年级${term}`
}

function subjectName(subjectId) {
  return SUBJECT_NAMES[subjectId] || (subjectId ? subjectId : '未分科')
}

function progressText(item) {
  if (item.mastered) return '原题 ✓ · 变式 ✓'
  return `原题 ${item.o ? '✓' : '—'} · 变式 ${item.vr ? '✓' : '—'}`
}

function nextText(item) {
  if (item.mastered) return '已移出'
  if (!item.nextDate) return '待安排'
  if (item.nextDate <= today) return '今日到期'
  return `下次 ${item.nextDate}`
}

const visible = computed(() => {
  if (filter.value === 'due') return items.value.filter(item => !item.mastered && item.nextDate && item.nextDate <= today)
  if (filter.value === 'stubborn') return items.value.filter(item => item.stubborn)
  if (filter.value === 'mastered') return items.value.filter(item => item.mastered)
  return items.value
})

const buildItems = (rawList) => {
  const subjects = [...new Set(rawList.map(item => item.s || getQuestionSubjectId(item.q)).filter(Boolean))]
  return Promise.all(subjects.map(id => loadQuestionsBySubject(id)))
    .then((lists) => {
      const byId = new Map()
      lists.forEach((list) => {
        (list || []).forEach((q) => {
          if (q && q.id) byId.set(q.id, q)
        })
      })
      return rawList.map((raw) => {
        const question = byId.get(raw.q) || null
        const subjectId = raw.s || getQuestionSubjectId(raw.q)
        const volumeId = raw.v || getQuestionVolumeId(raw.q)
        return {
          key: raw.key,
          questionId: raw.q,
          subjectName: subjectName(subjectId),
          volumeName: volumeName(volumeId),
          lessonName: question ? (getQuestionLesson(question) || '未分课') : '未分课',
          pointName: question ? getQuestionPoint(question) : '',
          typeName: question ? (TYPE_NAMES[question.type] || question.type) : '题目',
          difficultyName: question ? (DIFFICULTY_NAMES[question.difficulty] || '') : '',
          content: question ? question.content : '',
          o: !!raw.o,
          vr: !!raw.vr,
          w: Number(raw.w) || 0,
          mastered: !!raw.g,
          stubborn: !!raw.stubborn,
          nextDate: raw.d || ''
        }
      })
    })
}

const refresh = () => {
  loading.value = true
  const rawList = getWrongBookEntries(store.reviewQueue, today)
  counts.value = countWrongBook(store.reviewQueue, today)
  buildItems(rawList)
    .then((list) => {
      items.value = list
      loading.value = false
    })
    .catch((err) => {
      console.warn('[WrongBook] 题库读取失败，按题号展示:', err)
      items.value = rawList.map(raw => ({
        key: raw.key,
        questionId: raw.q,
        subjectName: subjectName(raw.s || getQuestionSubjectId(raw.q)),
        volumeName: volumeName(raw.v || getQuestionVolumeId(raw.q)),
        lessonName: '未分课',
        pointName: '',
        typeName: '题目',
        difficultyName: '',
        content: '',
        o: !!raw.o,
        vr: !!raw.vr,
        w: Number(raw.w) || 0,
        mastered: !!raw.g,
        stubborn: !!raw.stubborn,
        nextDate: raw.d || ''
      }))
      loading.value = false
    })
}

// 复习结束回到本页时刷新三个计数与进度
onShow(refresh)

const startReview = (pool) => {
  if (pool === 'due' && counts.value.due === 0) return
  if (pool === 'stubborn' && counts.value.stubborn === 0) return
  const url = pool === 'stubborn'
    ? '/packageQuiz/game/game?mode=review&pool=stubborn'
    : '/packageQuiz/game/game?mode=review&pool=wrong'
  store.resetGame()
  uni.navigateTo({ url })
}

const goBack = () => {
  uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/profile/profile' }) })
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 16px 16px calc(32px + env(safe-area-inset-bottom));
  background: var(--c-page);
  box-sizing: border-box;
}
.hero { margin-bottom: 14px; }
.hero-title { display: block; font-size: 22px; font-weight: bold; color: var(--c-ink); }
.hero-sub { display: block; margin-top: 4px; font-size: 12px; color: var(--c-ink-3); }
.counts {
  display: flex;
  background: var(--c-surface);
  border-radius: 14px;
  padding: 14px 0;
  margin-bottom: 12px;
}
.count-item { flex: 1; display: flex; flex-direction: column; align-items: center; }
.count-num { font-size: 24px; font-weight: bold; color: var(--c-ink); }
.count-num.due { color: var(--c-brand); }
.count-num.stubborn { color: var(--c-error-text); }
.count-label { margin-top: 2px; font-size: 11px; color: var(--c-ink-3); }
.actions { display: flex; gap: 10px; margin-bottom: 14px; }
.action-btn {
  flex: 1;
  padding: 12px;
  border-radius: 12px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}
.action-btn.primary { background: var(--c-brand); border-color: var(--c-brand); }
.action-btn.disabled { opacity: 0.45; }
.action-title { display: block; font-size: 14px; font-weight: bold; color: var(--c-ink); }
/* 品牌底上的白字是跨主题固定前景，不随明暗切换 */
.action-btn.primary .action-title { color: #fff; }
.action-desc { display: block; margin-top: 3px; font-size: 11px; color: var(--c-ink-3); }
.action-btn.primary .action-desc { color: rgba(255, 255, 255, 0.82); }
.filters { display: flex; gap: 8px; margin-bottom: 10px; }
.filter {
  padding: 5px 12px;
  border-radius: 14px;
  font-size: 12px;
  color: var(--c-ink-2);
  background: var(--c-surface);
}
.filter.active { background: var(--c-brand); color: #fff; }
.empty { padding: 60px 20px; text-align: center; }
.empty-emoji { display: block; font-size: 32px; margin-bottom: 8px; }
.empty-title { display: block; font-size: 15px; font-weight: bold; color: var(--c-ink-2); }
.empty-desc { display: block; margin-top: 6px; font-size: 12px; color: var(--c-ink-4); }
.list { display: flex; flex-direction: column; gap: 10px; }
.row { background: var(--c-surface); border-radius: 12px; padding: 12px 14px; }
.row-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.row-book { font-size: 12px; font-weight: bold; color: var(--c-ink-2); }
.row-type {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 8px;
  background: var(--c-surface-3);
  color: var(--c-ink-2);
}
.row-stubborn { font-size: 10px; padding: 1px 6px; border-radius: 8px; background: var(--c-error-bg); color: var(--c-error-text); }
.row-mastered { font-size: 10px; padding: 1px 6px; border-radius: 8px; background: var(--c-success-bg); color: var(--c-success-text); }
.row-lesson { display: block; margin-top: 6px; font-size: 11px; color: var(--c-ink-3); }
.row-stem {
  display: block;
  margin-top: 6px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--c-ink);
}
.row-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--c-line);
  font-size: 11px;
  color: var(--c-ink-3);
}
.row-wrong { color: var(--c-error-text); }
.row-progress { color: var(--c-success-text); }
.row-next { margin-left: auto; color: var(--c-brand); }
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
