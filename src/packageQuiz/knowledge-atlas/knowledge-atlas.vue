<template>
  <view class="page">
    <!-- 顶部：收录概览（副信息，不再是目的） -->
    <view class="hero">
      <view class="hero-row">
        <text class="hero-num">{{ state.unlocked }}</text>
        <text class="hero-total">/{{ state.total }}</text>
        <text class="hero-label">已收录知识卡</text>
      </view>
      <view class="hero-bar"><view class="hero-bar-in" :style="{ width: percent + '%' }"></view></view>
      <text class="hero-tip">通关本课第 3 关收一张卡，点开就能复习</text>
    </view>

    <!-- 最近学习：答完课顺路翻卡 -->
    <view v-if="recent.length" class="sec">
      <view class="sec-head">
        <text class="sec-title">最近学习</text>
        <text class="sec-sub">继续上一课</text>
      </view>
      <view class="recent-row">
        <view v-for="c in recent" :key="c.id" class="recent" @click="openCard(c)">
          <view class="recent-top">
            <text class="recent-vol">{{ c.volumeName }}</text>
            <text class="recent-mastery" :class="'m-' + c.mastery.key">{{ c.mastery.text }}</text>
          </view>
          <text class="recent-name">{{ c.name }}</text>
          <text class="recent-state">{{ c.unlock.done ? '已收录' : '通过第 3 关后收录' }}</text>
        </view>
      </view>
    </view>

    <!-- 按学科浏览 -->
    <view v-for="g in groups" :key="g.id" class="sec">
      <view class="sec-head" @click="toggleSubject(g.id)">
        <text class="sec-icon">{{ g.icon }}</text>
        <text class="sec-title">{{ g.name }}</text>
        <text class="sec-count">{{ g.done }}/{{ g.total }}</text>
        <text class="sec-chev">{{ opened[g.id] ? '收起' : '展开' }}</text>
      </view>
      <view v-if="opened[g.id]" class="subjects">
        <view v-for="v in g.volumes" :key="v.key" class="vol">
          <view class="vol-head">
            <text class="vol-name">{{ v.name }}</text>
            <text class="vol-count">{{ v.done }}/{{ v.total }}</text>
          </view>
          <view class="chips">
            <view
              v-for="c in v.cards"
              :key="c.id"
              class="chip"
              :class="{ on: c.unlock.done, gold: isGold(c) }"
              @click="openCard(c)"
            >
              <text class="chip-name">{{ c.name }}</text>
              <text v-if="c.unlock.done" class="chip-state">已收录</text>
              <text v-else class="chip-lock">🔒 第 3 关</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 页脚：收集进度（折叠，不再是主信息） -->
    <view class="footer">
      <view class="footer-head" @click="showProgress = !showProgress">
        <text class="footer-title">收集进度</text>
        <text class="footer-num">{{ state.unlocked }}/{{ state.total }}</text>
        <text class="footer-chev">{{ showProgress ? '收起' : '展开' }}</text>
      </view>
      <view v-if="showProgress" class="footer-body">
        <view v-for="m in milestones" :key="m.at" class="milestone" :class="{ done: state.unlocked >= m.at }">
          <text class="milestone-dot"></text>
          <text class="milestone-text">{{ m.text }}</text>
        </view>
        <view class="footer-books">
          <view v-for="b in bookProgress" :key="b.key" class="book">
            <text class="book-name">{{ b.name }}</text>
            <view class="book-bar"><view class="book-bar-in" :style="{ width: b.pct + '%' }"></view></view>
            <text class="book-num">{{ b.done }}/{{ b.total }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 卡面详情（半屏）；未解锁只显示课名与解锁条件 -->
    <view v-if="active" class="mask" @click="closeSheet">
      <view class="sheet" @click.stop>
        <view class="sheet-bar"></view>
        <text class="sheet-close" @click="closeSheet">关闭</text>

        <!-- 门控：未通关只给课名 + 条件 -->
        <view v-if="!active.unlock.done" class="gate">
          <text class="gate-lock">🔒</text>
          <text class="gate-name">{{ active.name }}</text>
          <text class="gate-cond">通过本课第 3 关后收录</text>
          <view class="gate-progress">
            <view v-for="n in 3" :key="n" class="gate-dot" :class="{ on: active.unlock.current >= n }"></view>
          </view>
          <text class="gate-count">已通关 {{ active.unlock.current }}/3 关</text>
          <button class="gate-btn" @click="goChallenge(active)">去闯第 3 关</button>
        </view>

        <template v-else>
          <view class="sheet-body">
            <CardFace
              :card="active"
              :content="content"
              :gold="activeGold"
              :stars="challengeStars(active)"
              :mastery="mastery"
              :highlight-id="highlightId"
              :expanded="sheetExpanded"
            />
          </view>
          <view class="sheet-foot">
            <view v-if="activeHasMore" class="sheet-toggle" @click="toggleSheet">
              <text class="sheet-toggle-text">{{ sheetExpanded ? '收起细节' : '展开更多 · 关键信息与线索' }}</text>
              <text class="sheet-toggle-ico" :class="{ open: sheetExpanded }">›</text>
            </view>
            <button class="review-btn" @click="goReview(active)">去复习本课</button>
          </view>
        </template>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { useGameStore } from '@/stores'
import { useUserStore } from '@/stores/user'
import { ATLAS_SUBJECTS } from '@/utils/knowledgeAtlas'
import { buildLevelId } from '@/utils/levelUtils'
import { getChallengeKey } from '@/utils/challengeConfig'
import { buildCardUnlockState, unlockCardsFromProgress } from '@/utils/cardUnlock'
import {
  buildCardContent,
  getMastery,
  hasCardMore,
  loadCardConclusion,
  loadChapterTotals,
  totalOf
} from '@/utils/cardContent'
import CardFace from './card-face.vue'

const store = useGameStore()
const userStore = useUserStore()

const showProgress = ref(false)
const opened = ref({ history: true })
const active = ref(null)
const activeContent = ref({ points: [], conclusion: '', tip: '', filePitfalls: [], pitfalls: [], wrongCount: 0 })
const totals = ref({})
const highlightId = ref('')
const sheetExpanded = ref(false)

const state = computed(() => buildCardUnlockState(store))
const percent = computed(() => (state.value.total ? Math.round((state.value.unlocked / state.value.total) * 100) : 0))

const milestones = [
  { at: 50, text: '收录 50 张 · 初具规模' },
  { at: 150, text: '收录 150 张 · 半壁江山' },
  { at: 247, text: '收录 247 张 · 博古通今' }
]

const groups = computed(() => {
  const byId = {}
  state.value.cards.forEach((card) => {
    if (!byId[card.subject]) {
      byId[card.subject] = { id: card.subject, name: card.subjectName, icon: '', total: 0, done: 0, volumes: {} }
    }
    const g = byId[card.subject]
    if (!g.volumes[card.volume]) g.volumes[card.volume] = { key: card.volume, name: card.volumeName, total: 0, done: 0, cards: [] }
    const v = g.volumes[card.volume]
    v.cards.push(card)
    v.total++
    if (card.unlock.done) v.done++
    g.total++
    if (card.unlock.done) g.done++
  })
  return ATLAS_SUBJECTS.filter((s) => byId[s.id]).map((s) => {
    const g = byId[s.id]
    return {
      ...g,
      icon: s.icon,
      volumes: s.volumes.filter((v) => g.volumes[v.key]).map((v) => g.volumes[v.key])
    }
  })
})

const bookProgress = computed(() =>
  groups.value.flatMap((g) =>
    g.volumes.map((v) => ({
      key: `${g.id}:${v.key}`,
      name: `${g.name}·${v.name}`,
      done: v.done,
      total: v.total,
      pct: v.total ? Math.round((v.done / v.total) * 100) : 0
    }))
  )
)

const cardIndex = computed(() => {
  const map = {}
  state.value.cards.forEach((card) => { map[card.id] = card })
  return map
})

// 最近学习：从答题历史倒推，最多 3 课
const recent = computed(() => {
  const history = Array.isArray(store.answerHistory) ? store.answerHistory : []
  const out = []
  const seen = new Set()
  for (let i = 0; i < history.length && out.length < 3; i++) {
    const hit = resolveCard(history[i])
    if (!hit || seen.has(hit.id)) continue
    seen.add(hit.id)
    const card = cardIndex.value[hit.id]
    if (!card) continue
    out.push(withMastery(card))
  }
  return out
})

function resolveCard(item) {
  if (!item || typeof item.questionId !== 'string') return null
  const m = /^(ls|wh|md|geo|bio|chem)-(\d[ab])-(\d+)-/.exec(item.questionId)
  if (!m) return null
  const subject = { ls: 'history', wh: 'history', md: 'morality', geo: 'geography', bio: 'biology', chem: 'chemistry' }[m[1]]
  const volume = { '7a': 'upper', '7b': 'lower', '8a': 'grade8a', '8b': 'grade8b', '9a': 'grade9a', '9b': 'grade9b' }[m[2]]
  return subject && volume ? { id: `${subject}:${volume}:${Number(m[3])}` } : null
}

function withMastery(card) {
  const view = userStore.cardReview && userStore.cardReview[card.id]
  const wrongCount = buildCardContent(card, store.wrongQuestions).wrongCount
  const mastery = getMastery(card, {
    views: view ? view.views : 0,
    wrongCount,
    questionStats: store.questionStats,
    total: totalOf(totals.value, card)
  })
  return { ...card, mastery }
}

function challengeStars(card) {
  return Number(store.challengeStars[getChallengeKey(card.subject, card.chapterTag)]) || 0
}

function isGold(card) {
  return card.unlock.done && challengeStars(card) >= 3
}

const activeGold = computed(() => (active.value ? isGold(active.value) : false))
const content = computed(() => activeContent.value)
const activeHasMore = computed(() => (active.value ? hasCardMore(active.value, content.value) : false))
const mastery = computed(() => {
  if (!active.value) return { key: 'locked', text: '未解锁' }
  return withMastery(active.value).mastery
})

function toggleSubject(id) {
  opened.value = { ...opened.value, [id]: !opened.value[id] }
}

async function openCard(card) {
  active.value = card
  highlightId.value = ''
  sheetExpanded.value = false
  activeContent.value = buildCardContent(card, store.wrongQuestions)
  if (!card.unlock.done) return
  userStore.recordCardView(card.id)
  const conclusion = await loadCardConclusion(card)
  if (active.value && active.value.id === card.id) {
    activeContent.value = { ...activeContent.value, conclusion }
  }
}

function closeSheet() {
  active.value = null
  highlightId.value = ''
  sheetExpanded.value = false
}

function toggleSheet() {
  sheetExpanded.value = !sheetExpanded.value
  nextTick(() => {
    if (typeof document === 'undefined') return
    const body = document.querySelector('.sheet-body')
    if (!body) return
    if (!sheetExpanded.value) {
      body.scrollTop = 0
      return
    }
    const more = body.querySelector('.cf-more')
    if (!more) return
    body.scrollTop += more.getBoundingClientRect().top - body.getBoundingClientRect().top
  })
}

function goReview(card) {
  const levelId = buildLevelId(card.chapter, 1, card.subject)
  uni.navigateTo({ url: `/packageQuiz/adventure-map/adventure-map?subject=${card.subject}&volume=${card.volume}&highlight=${levelId}` })
}

function goChallenge(card) {
  const levelId = buildLevelId(card.chapter, 3, card.subject)
  uni.navigateTo({ url: `/packageQuiz/adventure-map/adventure-map?subject=${card.subject}&volume=${card.volume}&highlight=${levelId}` })
}

onLoad((options) => {
  if (options && options.subject && options.volume && options.chapter) {
    const id = `${options.subject}:${options.volume}:${Number(options.chapter)}`
    const card = cardIndex.value[id]
    if (card) {
      openCard(card)
      if (options.qid) highlightId.value = options.qid
    }
  } else if (options && options.subject) {
    // 从时间轴/关卡地图进来：直接展开对应学科，避免落在默认历史册
    opened.value = { [options.subject]: true }
  }
})

onShow(() => {
  unlockCardsFromProgress(store, userStore)
})

loadChapterTotals().then((map) => {
  totals.value = map
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f5f6fa;
  padding: 24rpx 24rpx 60rpx;
  box-sizing: border-box;
}

/* 顶部概览 */
.hero {
  background: linear-gradient(135deg, #eef2ff 0%, #ffffff 70%);
  border-radius: 24rpx;
  padding: 28rpx 28rpx 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(30, 58, 138, 0.06);
}
.hero-row {
  display: flex;
  align-items: baseline;
}
.hero-num {
  font-size: 56rpx;
  line-height: 1;
  font-weight: 800;
  color: #1e3a8a;
}
.hero-total {
  font-size: 26rpx;
  color: #8c92a4;
  margin-left: 4rpx;
}
.hero-label {
  margin-left: 16rpx;
  font-size: 24rpx;
  color: #4a5568;
}
.hero-bar {
  margin-top: 18rpx;
  height: 8rpx;
  border-radius: 4rpx;
  background: #e2e8f0;
  overflow: hidden;
}
.hero-bar-in {
  height: 100%;
  border-radius: 4rpx;
  background: #1e3a8a;
  transition: width 0.3s ease;
}
.hero-tip {
  display: block;
  margin-top: 14rpx;
  font-size: 22rpx;
  color: #8c92a4;
}

/* 通用分区 */
.sec {
  margin-top: 28rpx;
}
.sec-head {
  display: flex;
  align-items: center;
  padding: 4rpx 4rpx 16rpx;
}
.sec-icon {
  font-size: 30rpx;
  margin-right: 10rpx;
}
.sec-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #1a202c;
}
.sec-sub {
  margin-left: 12rpx;
  font-size: 22rpx;
  color: #8c92a4;
}
.sec-count {
  margin-left: auto;
  font-size: 24rpx;
  color: #5a67d8;
}
.sec-chev {
  margin-left: 12rpx;
  font-size: 22rpx;
  color: #8c92a4;
}

/* 最近学习 */
.recent-row {
  display: flex;
  gap: 16rpx;
}
.recent {
  flex: 1;
  background: #fff;
  border-radius: 20rpx;
  padding: 20rpx;
  box-shadow: 0 2rpx 10rpx rgba(26, 32, 44, 0.05);
  min-width: 0;
}
.recent-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.recent-vol {
  font-size: 20rpx;
  color: #8c92a4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.recent-mastery {
  font-size: 19rpx;
  padding: 4rpx 10rpx;
  border-radius: 999rpx;
  background: #f1f5f9;
  color: #64748b;
  flex-shrink: 0;
}
.recent-mastery.m-mastered {
  background: #e6fffa;
  color: #0f766e;
}
.recent-mastery.m-reviewing {
  background: #fff7ed;
  color: #c2410c;
}
.recent-name {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: #1a202c;
  line-height: 1.35;
  height: 70rpx;
  overflow: hidden;
}
.recent-state {
  display: block;
  margin-top: 8rpx;
  font-size: 20rpx;
  color: #8c92a4;
}

/* 按学科 / 课卡 */
.subjects {
  background: #fff;
  border-radius: 20rpx;
  padding: 8rpx 20rpx 20rpx;
  box-shadow: 0 2rpx 10rpx rgba(26, 32, 44, 0.05);
}
.vol {
  padding-top: 16rpx;
}
.vol-head {
  display: flex;
  align-items: center;
  padding-bottom: 12rpx;
}
.vol-name {
  font-size: 24rpx;
  font-weight: 600;
  color: #4a5568;
}
.vol-count {
  margin-left: 10rpx;
  font-size: 20rpx;
  color: #a0aec0;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}
.chip {
  width: calc((100% - 36rpx) / 4);
  box-sizing: border-box;
  border-radius: 14rpx;
  padding: 12rpx 8rpx;
  background: #f7f8fc;
  border: 1rpx solid #edf0f7;
  text-align: center;
}
.chip.on {
  background: #eef2ff;
  border-color: #c7d2fe;
}
.chip.gold {
  background: linear-gradient(140deg, #fff8e1 0%, #fde68a 100%);
  border-color: #e6b84d;
}
.chip-name {
  display: block;
  font-size: 21rpx;
  color: #2d3748;
  line-height: 1.3;
  height: 56rpx;
  overflow: hidden;
}
.chip.on .chip-name {
  color: #1e3a8a;
  font-weight: 600;
}
.chip-state {
  display: block;
  margin-top: 4rpx;
  font-size: 18rpx;
  color: #5a67d8;
}
.chip-lock {
  display: block;
  margin-top: 4rpx;
  font-size: 18rpx;
  color: #b0b7c3;
}

/* 页脚进度 */
.footer {
  margin-top: 32rpx;
  background: #fff;
  border-radius: 20rpx;
  padding: 20rpx 24rpx;
  box-shadow: 0 2rpx 10rpx rgba(26, 32, 44, 0.05);
}
.footer-head {
  display: flex;
  align-items: center;
}
.footer-title {
  font-size: 26rpx;
  font-weight: 600;
  color: #4a5568;
}
.footer-num {
  margin-left: 12rpx;
  font-size: 22rpx;
  color: #8c92a4;
}
.footer-chev {
  margin-left: auto;
  font-size: 22rpx;
  color: #8c92a4;
}
.footer-body {
  margin-top: 18rpx;
}
.milestone {
  display: flex;
  align-items: center;
  padding: 8rpx 0;
}
.milestone-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: #e2e8f0;
  margin-right: 12rpx;
}
.milestone.done .milestone-dot {
  background: #d69e2e;
}
.milestone-text {
  font-size: 22rpx;
  color: #a0aec0;
}
.milestone.done .milestone-text {
  color: #b7791f;
}
.footer-books {
  margin-top: 12rpx;
}
.book {
  display: flex;
  align-items: center;
  padding: 6rpx 0;
}
.book-name {
  width: 210rpx;
  font-size: 20rpx;
  color: #718096;
}
.book-bar {
  flex: 1;
  height: 6rpx;
  border-radius: 3rpx;
  background: #edf0f7;
  overflow: hidden;
  margin: 0 12rpx;
}
.book-bar-in {
  height: 100%;
  background: #a5b4fc;
}
.book-num {
  width: 76rpx;
  text-align: right;
  font-size: 20rpx;
  color: #a0aec0;
}

/* 半屏卡面 */
.mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(15, 23, 42, 0.42);
  z-index: 200;
  display: flex;
  align-items: flex-end;
}
.sheet {
  position: relative;
  width: 100%;
  max-height: 90vh;
  background: #fff;
  border-radius: 28rpx 28rpx 0 0;
  padding: 12rpx 28rpx calc(24rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.sheet-bar {
  width: 64rpx;
  height: 8rpx;
  border-radius: 4rpx;
  background: #e2e8f0;
  margin: 4rpx auto 18rpx;
}
.sheet-close {
  position: absolute;
  top: 14rpx;
  right: 24rpx;
  z-index: 2;
  font-size: 22rpx;
  color: #8c92a4;
  padding: 8rpx 10rpx;
}

/* 门控态 */
.gate {
  padding: 30rpx 8rpx 20rpx;
  text-align: center;
}
.gate-lock {
  font-size: 54rpx;
}
.gate-name {
  display: block;
  margin-top: 12rpx;
  font-size: 34rpx;
  font-weight: 700;
  color: #2d3748;
}
.gate-cond {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #8c92a4;
}
.gate-progress {
  display: flex;
  justify-content: center;
  gap: 12rpx;
  margin-top: 22rpx;
}
.gate-dot {
  width: 40rpx;
  height: 10rpx;
  border-radius: 5rpx;
  background: #e2e8f0;
}
.gate-dot.on {
  background: #5a67d8;
}
.gate-count {
  display: block;
  margin-top: 12rpx;
  font-size: 21rpx;
  color: #a0aec0;
}
.gate-btn {
  margin-top: 26rpx;
  background: #1e3a8a;
  color: #fff;
  font-size: 26rpx;
  border-radius: 999rpx;
  line-height: 76rpx;
  height: 76rpx;
}
.gate-btn::after {
  border: none;
}

/* 卡面正文 */
.sheet-body {
  flex: 0 1 auto;
  min-height: 0;
  max-height: 72vh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}
.sheet-foot {
  padding-top: 10rpx;
}
.sheet-toggle {
  display: flex;
  align-items: center;
  padding: 10rpx 4rpx 14rpx;
}
.sheet-toggle-text {
  font-size: 23rpx;
  font-weight: 600;
  color: #5a67d8;
}
.sheet-toggle-ico {
  margin-left: auto;
  font-size: 30rpx;
  line-height: 1;
  color: #5a67d8;
  transform: rotate(90deg);
  transition: transform 0.2s ease;
}
.sheet-toggle-ico.open {
  transform: rotate(-90deg);
}
.review-btn {
  margin: 0;
  background: #1e3a8a;
  color: #fff;
  font-size: 26rpx;
  border-radius: 999rpx;
  line-height: 82rpx;
  height: 82rpx;
}
.review-btn::after {
  border: none;
}
</style>
