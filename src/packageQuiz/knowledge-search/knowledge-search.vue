<template>
  <view class="page">
    <!-- 搜索条：进入页面即聚焦，输入即搜 -->
    <view class="search-bar">
      <text class="search-ico">🔍</text>
      <input
        class="search-input"
        type="text"
        :value="query"
        :focus="autoFocus"
        placeholder="搜知识点，如 商鞅、考古发现"
        confirm-type="search"
        @input="onInput"
      />
      <text v-if="query" class="search-clear" @click="clearQuery">✕</text>
    </view>

    <view v-if="error" class="state">
      <text class="state-text">检索索引没加载出来，请联网后重试</text>
      <button class="state-btn" @click="retry">重试</button>
    </view>

    <view v-else-if="!query" class="state">
      <text class="state-text">输入知识点或题干里的词，能找课也能找题</text>
      <text class="state-sub">例如「商鞅」「文艺复兴」「等高线」</text>
    </view>

    <!-- 知识点 → 该课题目列表（课卡入口并列在顶部） -->
    <template v-else-if="lessonView">
      <view class="lesson-back" @click="backToResults">‹ 返回检索结果</view>
      <view class="lesson-head">
        <text class="lesson-title">{{ lessonView.label }}</text>
        <text class="lesson-meta">
          {{ subjectName(lessonView.subject) }} · 第 {{ lessonView.chapter }} {{ unitOf(lessonView.subject) }} · {{ lessonView.items.length }} 题
        </text>
        <view class="lesson-actions">
          <button v-if="lessonView.hasCard" class="btn ghost" @click="openCardOf(lessonView)">本{{ unitOf(lessonView.subject) }}知识卡</button>
          <button class="btn" @click="goLessonLevel">去这一课闯关</button>
        </view>
      </view>
      <view class="list">
        <view v-for="item in lessonView.items" :key="item.qid" class="q-row" @click="openPreview(item)">
          <text class="q-text">{{ item.summary }}</text>
          <text class="q-arrow">›</text>
        </view>
      </view>
    </template>

    <!-- 无命中：给相邻知识点标签，而不是干巴巴一句「没有找到」 -->
    <template v-else-if="!result.kp.length && !result.questions.length">
      <view class="state">
        <text class="state-text">没找到「{{ result.query }}」</text>
        <text class="state-sub">试试这些知识点</text>
      </view>
      <view class="chips">
        <view v-for="f in fallback" :key="f.label" class="chip fallback" @click="useLabel(f.label)">
          <text class="chip-text">{{ f.label }}</text>
          <text class="chip-count">{{ f.count }}</text>
        </view>
      </view>
    </template>

    <template v-else>
      <view v-if="result.kp.length" class="sec">
        <view class="sec-head">
          <text class="sec-title">知识点 · 课</text>
          <text class="sec-count">{{ result.kpTotal }}</text>
        </view>
        <view
          v-for="row in result.kp"
          :key="row.label + '|' + row.subject + '|' + row.chapter"
          class="kp-row"
          @click="openLesson(row)"
        >
          <view class="kp-main">
            <text class="kp-label">{{ row.label }}</text>
            <text class="kp-meta">
              {{ subjectName(row.subject) }} · 第 {{ row.chapter }} {{ unitOf(row.subject) }} · 本{{ unitOf(row.subject) }} {{ row.count }} 题
            </text>
          </view>
          <view v-if="cardOf(row)" class="kp-card" @click.stop="openCardOf(row)">知识卡</view>
          <view v-if="cardOf(row)" class="kp-card" @click.stop="openLinks(row)">关联</view>
          <text class="kp-arrow">›</text>
        </view>
        <text v-if="result.kpTotal > result.kp.length" class="more">
          还有 {{ result.kpTotal - result.kp.length }} 条知识点，继续输入缩小范围
        </text>
      </view>

      <view v-if="result.questions.length" class="sec">
        <view class="sec-head">
          <text class="sec-title">题目</text>
          <text class="sec-count">{{ result.questionTotal }}</text>
        </view>
        <view v-for="row in result.questions" :key="row.qid" class="q-row" @click="openPreview(row)">
          <view class="q-main">
            <text class="q-text">{{ row.summary }}</text>
            <text class="q-meta">{{ subjectName(row.subject) }} · 第 {{ row.chapter }} {{ unitOf(row.subject) }}</text>
          </view>
          <text class="q-arrow">›</text>
        </view>
        <text v-if="result.questionTotal > result.questions.length" class="more">
          还有 {{ result.questionTotal - result.questions.length }} 道题，继续输入缩小范围
        </text>
      </view>
    </template>

    <!-- 单题半屏速览：题干 / 选项 / 答案 / 解析，按需加载该册题库 -->
    <view v-if="preview" class="mask" @click="closePreview">
      <view class="sheet" @click.stop>
        <view class="sheet-bar"></view>
        <text class="sheet-close" @click="closePreview">关闭</text>
        <view class="pv-head">
          <text class="pv-tag">{{ subjectName(preview.subject) }} · 第 {{ preview.chapter }} {{ unitOf(preview.subject) }}</text>
          <text class="pv-id">{{ preview.qid }}</text>
        </view>
        <scroll-view scroll-y class="pv-body">
          <text v-if="previewLoading" class="pv-loading">正在取题干与解析…</text>
          <template v-else>
            <text class="pv-content">{{ preview.content }}</text>
            <template v-if="!previewLocked">
              <view
                v-for="(opt, i) in preview.options"
                :key="i"
                class="pv-opt"
                :class="{ right: i === preview.answer }"
              >
                <text class="pv-opt-ico">{{ letters[i] }}</text>
                <text class="pv-opt-text">{{ opt }}</text>
              </view>
              <view class="pv-answer">
                <text class="pv-answer-label">答案</text>
                <text class="pv-answer-text">{{ preview.answerText || letters[preview.answer] }}</text>
              </view>
              <view class="pv-exp">
                <text class="pv-exp-label">解析</text>
                <text class="pv-exp-text">{{ preview.explanation || '本题暂无解析' }}</text>
              </view>
            </template>
            <view v-else class="pv-lock">
              <text class="pv-lock-text">本{{ unitOf(lessonView.subject) }}通关后可看解析</text>
            </view>
          </template>
        </scroll-view>
        <view class="pv-foot">
          <button class="pv-go" @click="goFromPreview">去这一课</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useGameStore } from '@/stores'
import { buildCardUnlockState, isBossCleared } from '@/utils/cardUnlock'
import { buildLevelId } from '@/utils/levelUtils'
import { loadQuestionsByVolume } from '@/packageQuiz/quizKit/questionLoader'
import {
  adjacentLabels,
  getLessonQuestions,
  loadKpIndex,
  parseQuestionId,
  prefixOfVolume,
  searchKp,
  subjectName
} from '@/utils/knowledgeSearch'

const store = useGameStore()
const letters = ['A', 'B', 'C', 'D', 'E', 'F']
// 生物/化学按「节」编号，其余学科按「课」；检索结果与闯关页用词保持一致
const unitOf = (subject) => (subject === 'biology' || subject === 'chemistry' ? '节' : '课')

const query = ref('')
const autoFocus = ref(true)
const error = ref(false)
const index = ref(null)
const result = ref({ query: '', kp: [], kpTotal: 0, questions: [], questionTotal: 0 })
const fallback = ref([])
const lessonView = ref(null)
const preview = ref(null)
const previewLoading = ref(false)
const entry = { subject: '', volume: '' }

const cardIndex = computed(() => {
  const map = {}
  buildCardUnlockState(store).cards.forEach((card) => { map[card.id] = card })
  return map
})

// 未通关章节不给选项高亮、答案与解析，避免检索页泄题
const previewLocked = computed(() => {
  const p = preview.value
  if (!p || !p.chapter) return false
  return !isBossCleared(store.levelProgress, p.chapter, p.subject)
})

function cardOf(row) {
  if (!row || !row.chapter) return null
  return cardIndex.value[`${row.subject}:${row.atlasVolume}:${row.chapter}`] || null
}

function onInput(e) {
  query.value = (e.detail && e.detail.value) || ''
  lessonView.value = null
  schedule()
}

let timer = null
function schedule() {
  if (timer) clearTimeout(timer)
  timer = setTimeout(runSearch, 120)
}

function clearQuery() {
  query.value = ''
  lessonView.value = null
  result.value = { query: '', kp: [], kpTotal: 0, questions: [], questionTotal: 0 }
  fallback.value = []
}

function useLabel(label) {
  query.value = label
  lessonView.value = null
  runSearch()
}

function loadFallback(idx) {
  fallback.value = adjacentLabels(idx, resolveAnchor(idx))
}

function resolveAnchor(idx) {
  const history = Array.isArray(store.answerHistory) ? store.answerHistory : []
  for (const item of history) {
    const parsed = parseQuestionId(item && item.questionId, item && item.chapter ? [item.chapter] : undefined)
    if (!parsed || !parsed.chapter) continue
    const lesson = parsed.subject
      ? idx.lessons.find((l) => l.subject === parsed.subject && l.chapter === parsed.chapter)
      : idx.lessons.find((l) => l.prefix === parsed.prefix && l.chapter === parsed.chapter)
    if (lesson) return { subject: lesson.subject, chapter: lesson.chapter }
  }
  if (entry.subject) {
    const prefix = prefixOfVolume(idx, entry.subject, entry.volume)
    const lesson = idx.lessons.find((l) => l.prefix === prefix && l.subject === entry.subject)
    if (lesson) return { subject: lesson.subject, chapter: lesson.chapter }
  }
  return null
}

function runSearch() {
  const idx = index.value
  if (!idx) return
  if (!query.value.trim()) {
    result.value = { query: '', kp: [], kpTotal: 0, questions: [], questionTotal: 0 }
    fallback.value = []
    return
  }
  result.value = searchKp(idx, query.value)
  loadFallback(idx)
}

function openLesson(row) {
  const idx = index.value
  if (!idx) return
  lessonView.value = {
    label: row.label,
    subject: row.subject,
    chapter: row.chapter,
    prefix: row.prefix,
    atlasVolume: row.atlasVolume,
    hasCard: !!cardOf(row),
    items: getLessonQuestions(idx, row.subject, row.chapter)
  }
}

function backToResults() {
  lessonView.value = null
}

function openCardOf(row) {
  if (!row) return
  uni.navigateTo({
    url: `/packageQuiz/knowledge-atlas/knowledge-atlas?subject=${row.subject}&volume=${row.atlasVolume}&chapter=${row.chapter}`
  })
}

function openLinks(row) {
  if (!row) return
  uni.navigateTo({
    url: `/packageQuiz/knowledge-links/knowledge-links?card=${row.subject}:${row.atlasVolume}:${row.chapter}`
  })
}

function goLessonLevel() {
  const target = lessonView.value || preview.value
  if (!target) return
  const levelId = buildLevelId(target.chapter, 1, target.subject)
  uni.navigateTo({
    url: `/packageQuiz/adventure-map/adventure-map?subject=${target.subject}&volume=${target.atlasVolume}&highlight=${levelId}`
  })
}

function goFromPreview() {
  const target = preview.value
  if (!target) return
  closePreview()
  const levelId = buildLevelId(target.chapter, 1, target.subject)
  uni.navigateTo({
    url: `/packageQuiz/adventure-map/adventure-map?subject=${target.subject}&volume=${target.atlasVolume}&highlight=${levelId}`
  })
}

async function openPreview(row) {
  preview.value = {
    qid: row.qid, subject: row.subject, chapter: row.chapter, atlasVolume: row.atlasVolume,
    content: row.summary + '…', options: [], answer: -1, answerText: '', explanation: ''
  }
  previewLoading.value = true
  const volume = row.volume
  const list = volume ? await loadQuestionsByVolume(row.subject, volume) : []
  const full = list.find((q) => q && q.id === row.qid)
  if (!preview.value || preview.value.qid !== row.qid) return
  if (full) {
    const ans = full.answer
    preview.value = {
      ...preview.value,
      content: full.content || row.summary,
      options: Array.isArray(full.options) ? full.options : [],
      answer: typeof ans === 'number' ? ans : -1,
      answerText: full.answerText ||
        (typeof ans === 'number' ? (full.options || [])[ans] : Array.isArray(ans) ? ans.join(' / ') : ''),
      explanation: full.explanation || ''
    }
  }
  previewLoading.value = false
}

function closePreview() {
  preview.value = null
  previewLoading.value = false
}

function applyEntryOptions(options) {
  if (options && options.subject) entry.subject = options.subject
  if (options && options.volume) entry.volume = options.volume
}

onLoad((options) => {
  applyEntryOptions(options)
  loadKpIndex()
    .then((idx) => {
      index.value = idx
      if (query.value) runSearch()
    })
    .catch(() => {
      error.value = true
    })
})

function retry() {
  error.value = false
  loadKpIndex()
    .then((idx) => {
      index.value = idx
      if (query.value) runSearch()
    })
    .catch(() => {
      error.value = true
    })
}
</script>

<style scoped>
.page {
  min-height: calc(100 * var(--vh1));
  background: var(--c-page);
  padding: 24rpx 24rpx calc(60rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.search-bar {
  display: flex;
  align-items: center;
  height: 88rpx;
  padding: 0 24rpx;
  background: var(--c-surface);
  border-radius: 44rpx;
  box-shadow: 0 4rpx 16rpx rgba(30, 58, 138, 0.08);
}
.search-ico {
  font-size: 30rpx;
  margin-right: 12rpx;
}
.search-input {
  flex: 1;
  font-size: 28rpx;
  color: var(--c-ink);
}
/* uni-app H5 把 confirm-type=search 渲染成 type=search，原生取消按钮与自绘的重复 */
.search-input :deep(.uni-input-input::-webkit-search-cancel-button),
.search-input :deep(.uni-input-input::-webkit-search-decoration) {
  display: none;
  -webkit-appearance: none;
}
.search-clear {
  font-size: 26rpx;
  color: var(--c-ink-4);
  padding: 8rpx 4rpx 8rpx 16rpx;
}
.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 40rpx 40rpx;
}
.state-text {
  font-size: 28rpx;
  color: var(--c-ink-3);
}
.state-sub {
  margin-top: 16rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.state-btn {
  margin-top: 24rpx;
  font-size: 26rpx;
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
  border-radius: 32rpx;
}
.sec {
  margin-top: 32rpx;
}
.sec-head {
  display: flex;
  align-items: baseline;
  margin-bottom: 16rpx;
}
.sec-title {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--c-ink-2);
}
.sec-count {
  margin-left: 12rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.kp-row {
  display: flex;
  align-items: center;
  padding: 24rpx;
  margin-bottom: 16rpx;
  background: var(--c-surface);
  border-radius: 20rpx;
}
.kp-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.kp-label {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--c-ink);
}
.kp-meta {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.kp-card {
  position: relative;
  padding: 10rpx 20rpx;
  margin-right: 16rpx;
  font-size: 24rpx;
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
  border-radius: 24rpx;
}
/* 课卡 chip 视觉不变，透明热区补到 44×44 */
.kp-card::after {
  content: '';
  position: absolute;
  left: -1px;
  right: -1px;
  top: -11px;
  bottom: -11px;
}
.kp-arrow,
.q-arrow {
  font-size: 32rpx;
  color: var(--c-ink-4);
}
.q-row {
  display: flex;
  align-items: center;
  padding: 22rpx 24rpx;
  margin-bottom: 12rpx;
  background: var(--c-surface);
  border-radius: 20rpx;
}
.q-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.q-text {
  font-size: 27rpx;
  color: var(--c-ink);
  line-height: 1.45;
}
.q-meta {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.more {
  display: block;
  padding: 12rpx 4rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  padding: 0 4rpx;
}
.chip {
  display: flex;
  align-items: center;
  padding: 14rpx 24rpx;
  margin: 0 16rpx 16rpx 0;
  background: var(--c-surface);
  border-radius: 32rpx;
}
.chip-text {
  font-size: 26rpx;
  color: var(--c-ink-2);
}
.chip-count {
  margin-left: 10rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.lesson-back {
  display: flex;
  align-items: center;
  min-height: 44px;
  box-sizing: border-box;
  padding: 0 4rpx;
  font-size: 24rpx;
  color: var(--c-brand-ink);
}
.lesson-head {
  margin-top: 16rpx;
  padding: 28rpx;
  background: linear-gradient(135deg, var(--c-brand-soft) 0%, var(--c-surface) 70%);
  border-radius: 24rpx;
}
.lesson-title {
  font-size: 34rpx;
  font-weight: 700;
  color: var(--c-ink);
}
.lesson-meta {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.lesson-actions {
  display: flex;
  margin-top: 20rpx;
}
.btn {
  flex: 1;
  height: 80rpx;
  line-height: 80rpx;
  margin: 0 8rpx;
  font-size: 26rpx;
  color: #ffffff;
  background: #5a67d8;
  border-radius: 40rpx;
}
.btn.ghost {
  color: var(--c-brand-ink);
  background: var(--c-surface);
  border: 1rpx solid var(--c-line);
}
.list {
  margin-top: 24rpx;
}
.mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 1000;
  display: flex;
  align-items: flex-end;
  background: rgba(17, 24, 39, 0.45);
}
.sheet {
  position: relative;
  width: 100%;
  max-height: calc(80 * var(--vh1));
  display: flex;
  flex-direction: column;
  background: var(--c-surface);
  border-radius: 32rpx 32rpx 0 0;
  padding-bottom: env(safe-area-inset-bottom);
}
.sheet-bar {
  align-self: center;
  width: 72rpx;
  height: 8rpx;
  margin-top: 16rpx;
  background: var(--c-line);
  border-radius: 8rpx;
}
.sheet-close {
  position: absolute;
  right: 32rpx;
  top: 24rpx;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: -16px -16px 0 0;
  padding: 0;
  box-sizing: border-box;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.pv-head {
  padding: 24rpx 32rpx 0;
}
.pv-tag {
  font-size: 24rpx;
  color: var(--c-brand-ink);
}
.pv-id {
  margin-left: 12rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.pv-body {
  flex: 1;
  min-height: 0;
  max-height: calc(60 * var(--vh1));
  padding: 16rpx 32rpx 0;
  box-sizing: border-box;
}
.pv-loading {
  display: block;
  padding: 48rpx 0;
  text-align: center;
  font-size: 26rpx;
  color: var(--c-ink-4);
}
.pv-content {
  display: block;
  font-size: 30rpx;
  line-height: 1.55;
  color: var(--c-ink);
}
.pv-opt {
  display: flex;
  align-items: flex-start;
  padding: 18rpx 20rpx;
  margin-top: 14rpx;
  background: var(--c-surface-2);
  border-radius: 16rpx;
}
.pv-opt.right {
  background: var(--c-success-bg);
}
.pv-opt-ico {
  width: 36rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--c-ink-3);
}
.pv-opt.right .pv-opt-ico {
  color: var(--c-success-text);
}
.pv-opt-text {
  flex: 1;
  font-size: 26rpx;
  line-height: 1.45;
  color: var(--c-ink-2);
}
.pv-answer {
  display: flex;
  align-items: center;
  margin-top: 24rpx;
}
.pv-answer-label,
.pv-exp-label {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  margin-right: 14rpx;
  font-size: 24rpx;
  color: var(--c-success-text);
  background: var(--c-success-bg);
  border-radius: 12rpx;
}
.pv-answer-text {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--c-success-text);
}
.pv-exp {
  display: flex;
  padding: 22rpx 0 32rpx;
}
.pv-lock {
  padding: 32rpx 0 40rpx;
}
.pv-lock-text {
  font-size: 26rpx;
  color: var(--c-ink-4);
}
.pv-exp-label {
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
}
.pv-exp-text {
  flex: 1;
  font-size: 26rpx;
  line-height: 1.6;
  color: var(--c-ink-3);
}
.pv-foot {
  padding: 16rpx 32rpx 24rpx;
  border-top: 1rpx solid var(--c-line);
}
.pv-go {
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
  color: #ffffff;
  background: #5a67d8;
  border-radius: 42rpx;
}
</style>
