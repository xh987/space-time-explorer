<template>
  <view class="page">
    <!-- 知识点检索入口：进全屏搜索页，按标签/题干找题找课 -->
    <view class="search-entry" @click="openSearch">
      <text class="search-entry-ico">🔍</text>
      <text class="search-entry-ph">搜知识点，找题、找课</text>
      <text class="search-entry-go">›</text>
    </view>

    <!-- 顶部：收录概览（副信息，不再是目的） -->
    <view class="hero">
      <view class="hero-row">
        <text class="hero-num">{{ state.unlocked }}</text>
        <text class="hero-total">/{{ state.total }}</text>
        <text class="hero-label">已收录知识卡</text>
      </view>
      <view class="hero-bar"><view class="hero-bar-in" :style="{ width: percent + '%' }"></view></view>
      <text class="hero-tip">通关第 3 关收一张卡，点开就能复习</text>
    </view>

    <!-- 限时小卷入口：与图鉴同层，1 步打开组卷半屏 -->
    <view class="exam-entry" @click="openExamSheet">
      <text class="exam-entry-icon">📝</text>
      <view class="exam-entry-main">
        <text class="exam-entry-title">限时小卷</text>
        <text class="exam-entry-sub">20 题 · 10 分钟 · 一次出分</text>
      </view>
      <text class="exam-entry-arrow">›</text>
    </view>

    <!-- 视图切换：图鉴 / 掌握度 -->
    <view class="view-switch">
      <view class="vs-item" :class="{ on: view === 'atlas' }" @click="switchView('atlas')">图鉴</view>
      <view class="vs-item" :class="{ on: view === 'mastery' }" @click="switchView('mastery')">掌握度</view>
    </view>

    <template v-if="view === 'atlas'">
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
        <view v-for="v in g.volumes" :key="v.key" class="vol"
          :style="v.set && v.set.complete ? { '--set-accent': v.set.accent, '--set-tint': v.set.tint } : null">
          <view class="vol-head">
            <text class="vol-name">{{ v.name }}</text>
            <text class="vol-count">{{ v.done }}/{{ v.total }}</text>
            <text v-if="v.set" class="vol-set" :class="{ on: v.set.complete }">
              {{ v.set.complete ? '套 · 已集齐' : '套 · 差 ' + v.set.remaining + ' 张' }}
            </text>
          </view>
          <view class="chips">
            <view
              v-for="c in v.cards"
              :key="c.id"
              class="chip"
              :class="{ on: c.unlock.done, gold: isGold(c), set: v.set && v.set.complete && !isGold(c) }"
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

    </template>

    <!-- 掌握度视图：学科 → 册 → 热力网格 -->
    <view v-else class="mastery">
      <view class="m-tabs">
        <view
          v-for="s in masterySubjects"
          :key="s.id"
          class="m-tab"
          :class="{ on: s.id === masterySubject }"
          @click="selectSubject(s.id)"
        >{{ s.name }}</view>
      </view>
      <view class="m-tabs m-vol-tabs">
        <view
          v-for="v in masteryVolumes"
          :key="v.key"
          class="m-tab m-vol-tab"
          :class="{ on: v.key === masteryVolume }"
          @click="masteryVolume = v.key"
        >{{ v.shortName }}</view>
      </view>

      <view class="m-summary">
        <text class="m-sum-total">{{ volumeSummary.total }} {{ unitOf(masterySubject) }}</text>
        <text class="m-sum-item s-solid">扎实 {{ volumeSummary.solid }}</text>
        <text class="m-sum-item s-fair">一般 {{ volumeSummary.fair }}</text>
        <text class="m-sum-item s-weak">薄弱 {{ volumeSummary.weak }}</text>
        <text class="m-sum-item s-untrained">未练 {{ volumeSummary.untrained }}</text>
      </view>

      <view class="m-grid">
        <view
          v-for="c in volumeCells"
          :key="c.id"
          class="m-cell"
          :class="'g-' + c.m.grade"
          @click="openLesson(c)"
        >
          <text class="m-num">{{ c.chapter }}</text>
          <text v-if="c.m.dueN" class="m-due">{{ c.m.dueN }}</text>
        </view>
      </view>

      <view class="m-legend">
        <view v-for="g in gradeLegend" :key="g.key" class="m-lg">
          <text class="m-lg-dot" :class="'g-' + g.key"></text>
          <text class="m-lg-text">{{ g.label }}</text>
        </view>
        <text class="m-lg-tip">点{{ unitOf(masterySubject) }}号看本{{ unitOf(masterySubject) }}卡与错题</text>
      </view>
    </view>

    <!-- 课详情（小半屏）：两个落点 -->
    <view v-if="lessonCard" class="mask" @click="closeLesson">
      <view class="sheet lesson-sheet" @click.stop>
        <view class="sheet-bar"></view>
        <text class="sheet-close" @click="closeLesson">关闭</text>
        <view class="ls-head">
          <text class="ls-title">{{ lessonCard.name }}</text>
          <text class="ls-grade" :class="'g-' + lessonMastery.grade">{{ lessonMastery.label }}</text>
        </view>
        <text class="ls-meta">{{ lessonCard.volumeName }} · 第 {{ lessonCard.chapter }} {{ unitOf(masterySubject) }}</text>
        <view class="ls-stats">
          <text class="ls-stat">正确率 {{ lessonAccuracy }}</text>
          <text class="ls-stat">答题 {{ lessonMastery.attempts }} 次</text>
          <text class="ls-stat">在队错题 {{ lessonMastery.dueN }}</text>
        </view>
        <view v-if="lessonMastery.avgTier != null" class="ls-tier">错题平均档位 {{ lessonMastery.avgTier.toFixed(1) }} / 3</view>
        <view class="ls-actions">
          <button class="ls-btn ghost" @click="goCardFromLesson">本{{ unitOf(masterySubject) }}知识卡</button>
          <button class="ls-btn" :class="{ off: !lessonMastery.dueToday }" @click="goWrongFromLesson">
            {{ lessonMastery.dueToday ? '错题复习 · 今日到期 ' + lessonMastery.dueToday : '本' + unitOf(masterySubject) + '错题 · 今日无到期' }}
          </button>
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
          <text class="gate-cond">通过本{{ unitOf(active.subject) }}第 3 关后收录</text>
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
              :set="activeSet"
              :stars="challengeStars(active)"
              :mastery="mastery"
              :highlight-id="highlightId"
              :expanded="sheetExpanded"
              :notes="activeNotes"
              :can-note="true"
              :focus-block="focusBlock"
              :prereqs="activePrereqs"
              @note="openNote"
              @open-card="openPrereqCard"
            />
          </view>
          <view class="sheet-foot">
            <!-- 分子搭建试点：只在化学七下 3 个知识点的卡上出现，复用卡面半屏，不新造入口 -->
            <view v-if="activeMoleculePuzzles.length" class="molecule-entry" @click="moleculeOpen = true">
              <text class="molecule-entry-ico">🧩</text>
              <view class="molecule-entry-body">
                <text class="molecule-entry-title">动手拼一拼 · {{ activeMoleculePuzzles[0].formula }}</text>
                <text class="molecule-entry-sub">{{ activeMoleculePuzzles.length }} 个分子模型 · 可重试可跳过</text>
              </view>
              <text class="molecule-entry-arrow">›</text>
            </view>
            <!-- 时间轴排序试点：只在历史试点的 4 组事件所属课出现，同样复用卡面半屏 -->
            <view v-if="activeTimelinePuzzles.length" class="molecule-entry" @click="timelineOpen = true">
              <text class="molecule-entry-ico">⏳</text>
              <view class="molecule-entry-body">
                <text class="molecule-entry-title">排一排 · {{ activeTimelinePuzzles[0].title }}</text>
                <text class="molecule-entry-sub">{{ activeTimelinePuzzles[0].events.length }} 个事件 · 可重排可跳过</text>
              </view>
              <text class="molecule-entry-arrow">›</text>
            </view>
            <!-- 地形剖面判读试点：只在试点的 5 个地理知识点卡片上出现，复用卡面半屏 -->
            <view v-if="activeTerrainPuzzles.length" class="molecule-entry" @click="terrainOpen = true">
              <text class="molecule-entry-ico">⛰️</text>
              <view class="molecule-entry-body">
                <text class="molecule-entry-title">看一眼 · 地形剖面判读</text>
                <text class="molecule-entry-sub">{{ activeTerrainPuzzles.length }} 道判读题 · 可重试可跳过</text>
              </view>
              <text class="molecule-entry-arrow">›</text>
            </view>
            <view v-if="activeHasMore" class="sheet-toggle" @click="toggleSheet">
              <text class="sheet-toggle-text">{{ sheetExpanded ? '收起细节' : '展开更多 · 关键信息与线索' }}</text>
              <text class="sheet-toggle-ico" :class="{ open: sheetExpanded }">›</text>
            </view>
            <view class="foot-row">
              <button class="review-btn ghost" @click="openLinks(active)">关联课</button>
              <button class="review-btn" @click="goReview(active)">去复习本{{ unitOf(active.subject) }}</button>
              <button v-if="chainAvailable" class="review-btn ghost chain-btn" @click="openChain(active)">理一理这一课</button>
            </view>
            <text v-if="chainAvailable" class="chain-sub">已理顺 {{ chainClarified }}/{{ chainTotal }}</text>
          </view>
        </template>
      </view>
    </view>
    <!-- 分子搭建：叠在卡面半屏之上，关闭后回到原卡，不影响图鉴浏览 -->
    <MoleculeBuilder
      v-if="moleculeOpen && activeMoleculePuzzles.length"
      :puzzles="activeMoleculePuzzles"
      @close="moleculeOpen = false"
    />
    <!-- 时间轴排序：同样叠在卡面半屏之上，关闭后回到原卡 -->
    <TimelineSorter
      v-if="timelineOpen && activeTimelinePuzzles.length"
      :sets="activeTimelinePuzzles"
      @close="timelineOpen = false"
    />
    <!-- 地形剖面判读：同样叠在卡面半屏之上，关闭后回到原卡 -->
    <TerrainProfiler
      v-if="terrainOpen && activeTerrainPuzzles.length"
      :puzzles="activeTerrainPuzzles"
      @close="terrainOpen = false"
    />
    <!-- 限时小卷组卷半屏：学科 → 按册/按学科 → 开始 -->
    <view v-if="examSheetOpen" class="mask" @click="closeExamSheet">
      <view class="sheet exam-sheet" @click.stop>
        <view class="sheet-bar"></view>
        <text class="sheet-close" @click="closeExamSheet">关闭</text>
        <text class="exam-sheet-title">限时小卷</text>
        <text class="exam-sheet-sub">20 题 · 10 分钟 · 交卷一次性出分</text>

        <view v-if="examResume" class="exam-resume" @click="resumeExam">
          <text class="exam-resume-text">继续上次 · 剩 {{ formatExamTime(examResume.remaining) }}</text>
          <text class="exam-resume-arrow">›</text>
        </view>

        <text class="exam-field-label">学科</text>
        <view class="exam-chips">
          <view
            v-for="s in ATLAS_SUBJECTS"
            :key="s.id"
            class="exam-chip"
            :class="{ on: examSubject === s.id }"
            @click="selectExamSubject(s.id)"
          >{{ s.name }}</view>
        </view>

        <text class="exam-field-label">范围</text>
        <view class="exam-chips">
          <view class="exam-chip" :class="{ on: examScope === 'volume' }" @click="examScope = 'volume'">按册</view>
          <view class="exam-chip" :class="{ on: examScope === 'subject' }" @click="examScope = 'subject'">按学科</view>
        </view>

        <template v-if="examScope === 'volume'">
          <text class="exam-field-label">册</text>
          <view class="exam-chips">
            <view
              v-for="v in examVolumes"
              :key="v.key"
              class="exam-chip"
              :class="{ on: examVolume === v.key }"
              @click="examVolume = v.key"
            >{{ v.shortName }}</view>
          </view>
        </template>

        <button class="exam-start-btn" @click="startExam">开始 · 20 题 / 10 分钟</button>
      </view>
    </view>
    <!-- 卡面笔记编辑器：叠在卡半屏之上，保存后标记即时刷新 -->
    <view v-if="noteDraft" class="note-mask" @click="closeNote">
      <view class="note-sheet" @click.stop>
        <view class="note-head">
          <text class="note-title">{{ noteDraft.label }}</text>
          <text class="note-close" @click="closeNote">取消</text>
        </view>
        <textarea
          class="note-input"
          :value="noteDraft.text"
          maxlength="60"
          :focus="noteDraft.focus"
          placeholder="写一句你的理解或提醒，60 字内"
          @input="onNoteInput"
        />
        <view class="note-foot">
          <text class="note-len">{{ noteDraft.len }}/60</text>
          <text v-if="noteDraft.existing" class="note-del" @click="deleteNote">删除</text>
          <button class="note-save" @click="saveNote">保存</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow, onBackPress } from '@dcloudio/uni-app'
import { useGameStore } from '@/stores'
import { useUserStore } from '@/stores/user'
import { ATLAS_SUBJECTS, ATLAS_TOTAL } from '@/utils/knowledgeAtlas'
import { MASTERY_GRADES, buildLessonMastery, summarizeLessons } from '@/utils/masteryHeat'
import { parseExamSessionId, formatExamTime, EXAM_SECONDS } from '@/utils/examPaper'
import { buildCardTitleState } from '@/utils/cardTitle'
import { buildLevelId } from '@/utils/levelUtils'
import { getChallengeKey } from '@/utils/challengeConfig'
import { buildCardUnlockState, unlockCardsFromProgress } from '@/utils/cardUnlock'
import { blockLabel, noteTextLength } from '@/utils/cardNotes'
import { markDailyPlanTask } from '@/utils/dailyPlan'
import {
  buildCardContent,
  getCardItem,
  getMastery,
  hasCardMore,
  loadCardContent,
  loadCardConclusion,
  loadChapterTotals,
  totalOf
} from '@/utils/cardContent'
import { CHAIN_MIN_NODES, splitChainNodes } from '@/utils/chainGame'
import { getChainClarifiedCount } from '@/utils/chainProgress'
import { loadPrereqIndex, describeCard } from '@/utils/prereq'
import CardFace from './card-face.vue'
import MoleculeBuilder from '../molecule-kit/molecule-builder.vue'
import { getMoleculePuzzles } from '../molecule-kit/molecule-puzzles'
import TimelineSorter from '../timeline-sort/timeline-sorter.vue'
import { getTimelineSequencePuzzles } from '../timeline-sort/timeline-sequence-puzzles'
import TerrainProfiler from '../terrain-profile/terrain-profiler.vue'
import { getTerrainProfilePuzzles } from '../terrain-profile/terrain-profile-puzzles'

const store = useGameStore()
const userStore = useUserStore()

// 深链直进图鉴时没有上一页，系统返回兜底到选册页
onBackPress(() => {
  if (getCurrentPages().length > 1) return false
  uni.redirectTo({ url: '/packageQuiz/volume-select/volume-select' })
  return true
})

const showProgress = ref(false)
const opened = ref({ history: true })
const active = ref(null)
const activeContent = ref({ points: [], conclusion: '', tip: '', filePitfalls: [], pitfalls: [], wrongCount: 0 })
const totals = ref({})
const highlightId = ref('')
const sheetExpanded = ref(false)
// 前置知识：打开卡时按需拉取，只保留当前卡的结果
const activePrereqs = ref([])
// 链排序入口：链节点数在卡面正文取到后再判，少于 3 个不显示入口
const chainNodeCount = ref(0)
const chainClarified = ref(getChainClarifiedCount())
// 卡面笔记：编辑草稿与「摘录跳转」高亮块
const noteDraft = ref(null)
const focusBlock = ref('')
let focusTimer = null
// 分子搭建试点：当前卡所属节的模型列表，空数组时卡面不出现入口
const moleculeOpen = ref(false)
const activeMoleculePuzzles = computed(() => {
  const card = active.value
  if (!card) return []
  return getMoleculePuzzles({ subject: card.subject, volume: card.volume, chapter: card.chapter })
})
// 时间轴排序试点：当前卡所属课的事件组，空数组时卡面不出现入口
const timelineOpen = ref(false)
const activeTimelinePuzzles = computed(() => {
  const card = active.value
  if (!card) return []
  return getTimelineSequencePuzzles({ subject: card.subject, volume: card.volume, chapter: card.chapter })
})
// 地形剖面判读试点：当前卡所属课有试点题时，卡面底部出现入口
const terrainOpen = ref(false)
const activeTerrainPuzzles = computed(() => {
  const card = active.value
  if (!card) return []
  return getTerrainProfilePuzzles({ subject: card.subject, volume: card.volume, chapter: card.chapter })
})

// 掌握度视图
const view = ref('atlas')
const masterySubject = ref('history')
const masteryVolume = ref('upper')
// 生物/化学按「节」编号，其余学科按「课」，与数据标签和闯关页统一
const unitOf = (subject) => (subject === 'biology' || subject === 'chemistry' ? '节' : '课')
const lessonCard = ref(null)
const gradeLabel = {}
MASTERY_GRADES.forEach((g) => { gradeLabel[g.key] = g.label })
const EMPTY_MASTERY = { attempts: 0, correct: 0, acc: 0, dueN: 0, dueToday: 0, avgTier: null, grade: 'untrained', label: '未练' }

// 限时小卷：组卷半屏与续做入口
const examSheetOpen = ref(false)
const examSubject = ref('history')
const examVolume = ref('upper')
const examScope = ref('volume')
const examResume = ref(null)
const pageSubject = ref('history')
const pageVolume = ref('')
const examVolumes = computed(() => {
  const subject = ATLAS_SUBJECTS.find((item) => item.id === examSubject.value)
  return subject ? subject.volumes : []
})

function selectExamSubject(id) {
  if (id === examSubject.value) return
  examSubject.value = id
  const subject = ATLAS_SUBJECTS.find((item) => item.id === id)
  examVolume.value = subject && subject.volumes.length ? subject.volumes[0].key : 'upper'
}

// 找最近一份未交卷、未超时的小卷快照；有则显示「继续上次」。
// 判定必须和进卷取卷同口径：只认今天日期键的卷，跨天旧卷直接清掉，
// 否则入口展示了、进卷却按今天的新键重抽，变成「点进去变新卷」。
function findExamResume() {
  const sessions = store.levelSessions || {}
  const today = store.getTodayStr()
  let best = null
  Object.keys(sessions).forEach((key) => {
    if (key.indexOf('exam:') !== 0) return
    const session = sessions[key]
    const parsed = parseExamSessionId(key)
    if (!parsed || parsed.day !== today) {
      store.clearLevelSession(key)
      return
    }
    if (!session || !Array.isArray(session.questionIds) || !Array.isArray(session.answers)) return
    if (session.answers.length >= session.questionIds.length) {
      store.clearLevelSession(key)
      return
    }
    if (!session.startedAt) return
    const remaining = EXAM_SECONDS - Math.floor((Date.now() - session.startedAt) / 1000)
    if (remaining <= 0) {
      store.clearLevelSession(key)
      return
    }
    if (!best || (session.updatedAt || 0) > best.updatedAt) {
      best = { ...parsed, remaining, updatedAt: session.updatedAt || 0 }
    }
  })
  return best
}

// 知识点检索：带上当前浏览的学科/册，空结果兜底时优先给这一册的相邻课标签
function openSearch() {
  const first = recent.value[0]
  const subject = first ? first.subject : (pageSubject.value || 'history')
  const volume = first ? first.volume : (pageVolume.value || 'upper')
  uni.navigateTo({
    url: `/packageQuiz/knowledge-search/knowledge-search?subject=${subject}&volume=${volume}`
  })
}

function openExamSheet() {
  const first = recent.value[0]
  examSubject.value = first ? first.subject : pageSubject.value
  examVolume.value = first ? first.volume : (pageVolume.value || 'upper')
  examScope.value = 'volume'
  examResume.value = findExamResume()
  examSheetOpen.value = true
}

function closeExamSheet() {
  examSheetOpen.value = false
}

function goExam(subjectId, scope, volumeKey, dayKey) {
  // 试用门禁统一在 game.vue 局内判一次，入口不再重复弹窗
  const params = ['mode=exam', 'subject=' + subjectId, 'scope=' + scope]
  if (volumeKey) params.push('volume=' + volumeKey)
  // 带上卷面所属日期：跨 0 点那一瞬点「继续上次」仍按原键接上，不会换新卷
  if (dayKey) params.push('day=' + dayKey)
  closeExamSheet()
  uni.navigateTo({ url: '/packageQuiz/game/game?' + params.join('&') })
}

function resumeExam() {
  if (!examResume.value) return
  const r = examResume.value
  // 面板不关跨 0 点：刚才那份已是昨天的卷，点击时按今天重判并清掉旧键，
  // 不能带着昨天的 day 进卷（进卷会取到旧卷、startedAt 过期直接判超时）
  const today = store.getTodayStr()
  if (r.day !== today) {
    examResume.value = findExamResume()
    uni.showToast({ title: '新的一天，已重新开始', icon: 'none' })
    return
  }
  goExam(r.subject, r.scope, r.volume || examVolume.value, today)
}

function startExam() {
  // day 在点击时重算，避免面板跨 0 点后仍按昨天组卷
  goExam(examSubject.value, examScope.value, examVolume.value, store.getTodayStr())
}

const masteryMap = computed(() => buildLessonMastery(store, store.getTodayStr()))
const masterySubjects = computed(() => ATLAS_SUBJECTS)
const masteryVolumes = computed(() => {
  const subject = ATLAS_SUBJECTS.find((item) => item.id === masterySubject.value)
  return subject ? subject.volumes : []
})
const volumeCards = computed(() => state.value.cards
  .filter((card) => card.subject === masterySubject.value && card.volume === masteryVolume.value)
  .sort((a, b) => a.chapter - b.chapter))
const volumeCells = computed(() => volumeCards.value.map((card) => ({ ...card, m: masteryOf(card) })))
const volumeSummary = computed(() => summarizeLessons(volumeCards.value, masteryMap.value))
const gradeLegend = MASTERY_GRADES
const lessonMastery = computed(() => (lessonCard.value ? masteryOf(lessonCard.value) : EMPTY_MASTERY))
const lessonAccuracy = computed(() => {
  const m = lessonMastery.value
  return m.attempts ? Math.round(m.acc * 100) + '%' : '—'
})

function masteryOf(card) {
  const item = masteryMap.value[card.id]
  if (!item) return EMPTY_MASTERY
  return { ...item, label: gradeLabel[item.grade] }
}

function switchView(next) {
  view.value = next
  if (next === 'mastery') applyMasteryDefaults()
}

function selectSubject(id) {
  if (id === masterySubject.value) return
  masterySubject.value = id
  loadCardContent(id)
  const subject = ATLAS_SUBJECTS.find((item) => item.id === id)
  masteryVolume.value = subject && subject.volumes.length ? subject.volumes[0].key : 'upper'
}

function applyMasteryDefaults() {
  const first = recent.value[0]
  if (first) {
    masterySubject.value = first.subject
    masteryVolume.value = first.volume
  }
}

function openLesson(card) {
  lessonCard.value = card
}

function closeLesson() {
  lessonCard.value = null
}

function goCardFromLesson() {
  const card = lessonCard.value
  closeLesson()
  if (card) openCard(card)
}

function goWrongFromLesson() {
  const card = lessonCard.value
  if (!card) return
  if (!lessonMastery.value.dueToday) {
    uni.showToast({ title: '本课今日无到期错题', icon: 'none' })
    return
  }
  closeLesson()
  uni.navigateTo({ url: `/packageQuiz/game/game?mode=review&subject=${card.subject}&volume=${card.volume}&chapter=${card.chapter}` })
}

// 已收录口径 = 实际拥有（companionCards.owned），与首页、个人页共用
const state = computed(() => buildCardUnlockState(store, userStore.companionCards.owned))
// 套卡状态：只读 owned，25 册 + 5 学科，老存档实时补显示
const titleState = computed(() => buildCardTitleState(userStore.companionCards.owned))
const percent = computed(() => (state.value.total ? Math.round((state.value.unlocked / state.value.total) * 100) : 0))

const milestones = [
  { at: 50, text: '收录 50 张 · 初具规模' },
  { at: 150, text: '收录 150 张 · 半壁江山' },
  { at: ATLAS_TOTAL, text: `收录 ${ATLAS_TOTAL} 张 · 博古通今` }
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
      volumes: s.volumes.filter((v) => g.volumes[v.key]).map((v) => ({
        ...g.volumes[v.key],
        set: titleState.value.groups[`${s.id}:${v.key}`] || null
      }))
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
// 卡套：本课所属册已集齐时给卡面加外框与「套」角标
const activeSet = computed(() => {
  if (!active.value) return null
  const group = titleState.value.groups[`${active.value.subject}:${active.value.volume}`]
  return group && group.complete ? group : null
})
// 链排序只在历史七上开放；节点不足 3 个的课不显示入口，也不出现灰按钮
const chainAvailable = computed(() => !!(
  active.value &&
  active.value.subject === 'history' &&
  active.value.volume === 'upper' &&
  chainNodeCount.value >= CHAIN_MIN_NODES
))
const chainTotal = computed(() => state.value.cards.filter(
  (card) => card.subject === 'history' && card.volume === 'upper'
).length)
const content = computed(() => activeContent.value)
const activeHasMore = computed(() => (active.value ? hasCardMore(active.value, content.value) : false))
const activeNotes = computed(() => {
  if (!active.value || !userStore.cardNotes) return {}
  return userStore.cardNotes[active.value.id] || {}
})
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
  moleculeOpen.value = false
  chainNodeCount.value = 0
  activePrereqs.value = []
  activeContent.value = buildCardContent(card, store.wrongQuestions)
  // 卡面正文按学科懒取：已缓存则立即返回；失败保持空内容走既有空态
  await loadCardContent(card.subject)
  if (!active.value || active.value.id !== card.id) return
  activeContent.value = buildCardContent(card, store.wrongQuestions)
  chainClarified.value = getChainClarifiedCount()
  chainNodeCount.value = splitChainNodes(getCardItem(card).process).length
  if (!card.unlock.done) return
  userStore.recordCardView(card.id)
  markDailyPlanTask('card')
  // 前置配置同样按需拉取：只影响这一块，失败时保持空数组，卡面其余内容照常
  loadPrereqIndex().then((index) => {
    if (!active.value || active.value.id !== card.id) return
    const edges = (index && index[card.id]) || []
    activePrereqs.value = edges.map((edge) => describeCard(edge.from)).filter(Boolean)
  })
  const conclusion = await loadCardConclusion(card)
  if (active.value && active.value.id === card.id) {
    activeContent.value = { ...activeContent.value, conclusion }
  }
}

function closeSheet() {
  active.value = null
  highlightId.value = ''
  sheetExpanded.value = false
  chainNodeCount.value = 0
  activePrereqs.value = []
  noteDraft.value = null
  focusBlock.value = ''
  moleculeOpen.value = false
}

// 点前置知识里的课卡：直接换成那一张卡；换卡后把半屏正文滚回顶部，避免停在上一张的底部
function openPrereqCard(cardId) {
  const card = cardIndex.value[cardId]
  if (!card) return
  openCard(card).then(() => {
    nextTick(() => {
      if (typeof document === 'undefined') return
      const body = document.querySelector('.sheet-body')
      if (body) body.scrollTop = 0
    })
  })
}

// 点块右侧「记」：带出已有笔记，保存时同卡同块直接覆盖
function openNote(blockId) {
  if (!active.value || !active.value.unlock.done) return
  const existing = activeNotes.value[blockId]
  const text = (existing && existing.text) || ''
  noteDraft.value = {
    cardId: active.value.id,
    blockId,
    label: blockLabel(blockId),
    text,
    len: noteTextLength(text),
    existing: !!text,
    focus: false
  }
  nextTick(() => {
    if (noteDraft.value) noteDraft.value.focus = true
  })
}

function onNoteInput(e) {
  if (!noteDraft.value) return
  const value = (e.detail && e.detail.value) || ''
  noteDraft.value.text = value
  noteDraft.value.len = noteTextLength(value)
}

function saveNote() {
  const draft = noteDraft.value
  if (!draft) return
  userStore.setCardNote(draft.cardId, draft.blockId, draft.text)
  noteDraft.value = null
}

function deleteNote() {
  const draft = noteDraft.value
  if (!draft) return
  userStore.setCardNote(draft.cardId, draft.blockId, '')
  noteDraft.value = null
}

function closeNote() {
  noteDraft.value = null
}

// 从「我的摘录」进来：滚到那一块并闪一下
function scrollToBlock(blockId) {
  nextTick(() => {
    setTimeout(() => {
      if (typeof document === 'undefined') return
      const body = document.querySelector('.sheet-body')
      const el = body && body.querySelector(`[data-block="${blockId}"]`)
      if (!body || !el) return
      body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top - 8
      focusBlock.value = blockId
      if (focusTimer) clearTimeout(focusTimer)
      focusTimer = setTimeout(() => { focusBlock.value = '' }, 1600)
    }, 80)
  })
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

function openLinks(card) {
  if (!card) return
  uni.navigateTo({ url: `/packageQuiz/knowledge-links/knowledge-links?card=${card.subject}:${card.volume}:${card.chapter}` })
}

function openChain(card) {
  if (!card) return
  uni.navigateTo({ url: `/packageQuiz/chain/chain?card=${card.subject}:${card.volume}:${card.chapter}` })
}

function goChallenge(card) {
  const levelId = buildLevelId(card.chapter, 3, card.subject)
  uni.navigateTo({ url: `/packageQuiz/adventure-map/adventure-map?subject=${card.subject}&volume=${card.volume}&highlight=${levelId}` })
}

onLoad((options) => {
  if (options && options.subject) pageSubject.value = options.subject
  if (options && options.volume) pageVolume.value = options.volume
  // 进图鉴才取当前学科分片；会话内已取过则直接命中缓存
  loadCardContent(pageSubject.value)
  if (options && options.subject && options.volume && options.chapter) {
    const id = `${options.subject}:${options.volume}:${Number(options.chapter)}`
    const card = cardIndex.value[id]
    if (card) {
      const block = options.block || ''
      openCard(card).then(() => {
        if (!block) return
        // openCard 会复位展开态，定位展开区条目时要等它之后再展开
        if (/^p[2-5]$/.test(block)) sheetExpanded.value = true
        scrollToBlock(block)
      })
      if (options.qid) highlightId.value = options.qid
    }
  } else if (options && options.subject) {
    // 从时间轴/关卡地图进来：直接展开对应学科，避免落在默认历史册
    opened.value = { [options.subject]: true }
  }
})

onShow(() => {
  unlockCardsFromProgress(store, userStore)
  chainClarified.value = getChainClarifiedCount()
})

loadChapterTotals().then((map) => {
  totals.value = map
})
</script>

<style scoped>
.page {
  min-height: calc(100 * var(--vh1));
  background: var(--c-page);
  padding: 24rpx 24rpx calc(60rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

/* 顶部概览 */
.search-entry {
  display: flex;
  align-items: center;
  height: 88rpx;
  padding: 0 24rpx;
  margin-bottom: 24rpx;
  background: var(--c-surface);
  border-radius: 44rpx;
  box-shadow: 0 4rpx 16rpx rgba(30, 58, 138, 0.06);
}
.search-entry-ico {
  font-size: 28rpx;
  margin-right: 12rpx;
}
.search-entry-ph {
  flex: 1;
  font-size: 26rpx;
  /* ink-4 在 surface 上深色只有 3.56，占位文字也要过 4.5 */
  color: var(--c-ink-3);
}
.search-entry-go {
  font-size: 32rpx;
  color: var(--c-ink-4);
}

.hero {
  background: linear-gradient(135deg, var(--c-brand-soft) 0%, var(--c-surface) 70%);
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
  color: var(--c-brand-ink);
}
.hero-total {
  font-size: 26rpx;
  /* 卡片底上 12px 元信息：ink-3 在深色档只有 4.01，抬到 ink-2 */
  color: var(--c-ink-2);
  margin-left: 4rpx;
}
.hero-label {
  margin-left: 16rpx;
  font-size: 24rpx;
  color: var(--c-ink-2);
}
.hero-bar {
  margin-top: 18rpx;
  height: 8rpx;
  border-radius: 4rpx;
  background: var(--c-line);
  overflow: hidden;
}
.hero-bar-in {
  height: 100%;
  border-radius: 4rpx;
  background: var(--c-brand);
  transition: width 0.3s ease;
}
.hero-tip {
  display: block;
  margin-top: 14rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}

/* 通用分区 */
.sec {
  margin-top: 28rpx;
}
.sec-head {
  display: flex;
  align-items: center;
  min-height: 88rpx;
  box-sizing: border-box;
  padding: 0 4rpx;
}
.sec-icon {
  font-size: 30rpx;
  margin-right: 10rpx;
}
.sec-title {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--c-ink);
}
.sec-sub {
  margin-left: 12rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.sec-count {
  margin-left: auto;
  font-size: 24rpx;
  color: var(--c-brand-ink);
}
.sec-chev {
  margin-left: 12rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}

/* 最近学习 */
.recent-row {
  display: flex;
  gap: 16rpx;
}
.recent {
  flex: 1;
  background: var(--c-surface);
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
  font-size: 24rpx;
  color: var(--c-ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.recent-mastery {
  font-size: 24rpx;
  padding: 4rpx 10rpx;
  border-radius: 999rpx;
  background: var(--c-surface-3);
  color: var(--c-ink-2);
  flex-shrink: 0;
}
.recent-mastery.m-mastered {
  background: var(--c-success-bg);
  color: var(--c-success-text);
}
.recent-mastery.m-reviewing {
  background: var(--c-warning-bg);
  color: var(--c-warning-text);
}
.recent-name {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: var(--c-ink);
  line-height: 1.35;
  height: 70rpx;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  text-overflow: ellipsis;
  word-break: break-all;
}
.recent-state {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}

/* 按学科 / 课卡 */
.subjects {
  background: var(--c-surface);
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
  color: var(--c-ink-2);
}
.vol-count {
  margin-left: 10rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.vol-set {
  margin-left: auto;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.vol-set.on {
  color: var(--c-ink-2);
  font-weight: 600;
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
  background: var(--c-surface-2);
  border: 1rpx solid var(--c-line);
  text-align: center;
}
.chip.on {
  background: var(--c-brand-soft);
  border-color: var(--c-line);
}
.chip.gold {
  background: linear-gradient(140deg, var(--c-paper-1) 0%, var(--c-gold-from) 100%);
  border-color: var(--c-paper-line);
}
/* 套卡：只用描边 + 底色，不加角标；金卡保持金底不叠框 */
.chip.set {
  background: var(--set-tint, #f2f4fb);
  border-color: var(--set-accent, #c7d2fe);
  box-shadow: inset 0 0 0 1rpx var(--set-accent, #c7d2fe);
}
.chip-name {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 24rpx;
  color: var(--c-ink);
  line-height: 1.3;
  /* 两行完整显示，超出省略：24rpx × 1.3 × 2 = 62.4rpx */
  height: 64rpx;
  overflow: hidden;
}
.chip.on .chip-name {
  color: var(--c-brand-ink);
  font-weight: 600;
}
/* 套卡 chip 恒为数据里的浅色 tint，深色主题不换底，卡名必须用深字保证对比度 */
.chip.set .chip-name,
.chip.set .chip-state {
  color: #2a2f3a;
}
.chip.set .chip-name {
  font-weight: 600;
}
.chip-state {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  color: var(--c-brand-ink);
}
.chip-lock {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  color: var(--c-ink-2);
}

/* 页脚进度 */
.footer {
  margin-top: 32rpx;
  background: var(--c-surface);
  border-radius: 20rpx;
  padding: 20rpx 24rpx;
  box-shadow: 0 2rpx 10rpx rgba(26, 32, 44, 0.05);
}
.footer-head {
  display: flex;
  align-items: center;
  min-height: 88rpx;
  box-sizing: border-box;
  padding: 0 20rpx;
  background: var(--c-surface-3);
  border: 1rpx solid var(--c-line);
  border-radius: 14rpx;
}
.footer-title {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--c-ink-2);
}
.footer-num {
  margin-left: 12rpx;
  font-size: 24rpx;
  /* 这行「1/299」实际是 .footer-num（footer-head 的 surface-3 底），深色只有 4.01 */
  color: var(--c-ink-2);
}
.footer-chev {
  margin-left: auto;
  font-size: 24rpx;
  /* 与「掌握度」「1/299」同组：surface-3 上深色 4.01，抬到 ink-2 */
  color: var(--c-ink-2);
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
  background: var(--c-line);
  margin-right: 12rpx;
}
.milestone.done .milestone-dot {
  background: var(--c-warning);
}
.milestone-text {
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.milestone.done .milestone-text {
  color: var(--c-warning-text);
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
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.book-bar {
  flex: 1;
  height: 6rpx;
  border-radius: 3rpx;
  background: var(--c-surface-3);
  overflow: hidden;
  margin: 0 12rpx;
}
.book-bar-in {
  height: 100%;
  background: var(--c-brand-light);
}
.book-num {
  width: 76rpx;
  text-align: right;
  font-size: 24rpx;
  color: var(--c-ink-4);
}

/* 半屏卡面 */
.mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(15, 23, 42, 0.42);
  z-index: 1000;
  display: flex;
  align-items: flex-end;
}
.sheet {
  position: relative;
  width: 100%;
  max-height: calc(90 * var(--vh1));
  background: var(--c-surface);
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
  background: var(--c-line);
  margin: 4rpx auto 18rpx;
}
.sheet-close {
  position: absolute;
  top: 14rpx;
  right: 24rpx;
  z-index: 2;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: -12px -14px 0 0;
  padding: 0;
  box-sizing: border-box;
  font-size: 24rpx;
  color: var(--c-ink-3);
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
  color: var(--c-ink);
}
.gate-cond {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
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
  background: var(--c-line);
}
.gate-dot.on {
  background: var(--c-brand);
}
.gate-count {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.gate-btn {
  margin-top: 26rpx;
  background: var(--c-brand);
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
  max-height: calc(72 * var(--vh1));
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}
.sheet-foot {
  padding-top: 10rpx;
}
/* 分子搭建入口：卡面底部的试点模块，与「展开更多」同宽，独占一行 */
.molecule-entry {
  display: flex;
  align-items: center;
  gap: 14rpx;
  min-height: 88rpx;
  box-sizing: border-box;
  padding: 10rpx 20rpx;
  margin-bottom: 10rpx;
  background: var(--c-brand-soft);
  border-radius: 16rpx;
}
.molecule-entry-ico {
  font-size: 30rpx;
}
.molecule-entry-body {
  flex: 1;
  min-width: 0;
}
.molecule-entry-title {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: var(--c-brand-ink);
}
.molecule-entry-sub {
  display: block;
  margin-top: 2rpx;
  font-size: 22rpx;
  color: var(--c-ink-3);
}
.molecule-entry-arrow {
  font-size: 32rpx;
  color: var(--c-brand-ink);
}
.molecule-entry:active {
  opacity: 0.82;
}
.sheet-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 88rpx;
  box-sizing: border-box;
  padding: 0 28rpx;
  background: var(--c-surface-3);
  border: 1rpx solid var(--c-line);
  border-radius: 16rpx;
}
.sheet-toggle-text {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--c-brand-ink);
}
.sheet-toggle-ico {
  margin-left: auto;
  font-size: 30rpx;
  line-height: 1;
  color: var(--c-brand-ink);
  transform: rotate(90deg);
  transition: transform 0.2s ease;
}
.sheet-toggle-ico.open {
  transform: rotate(-90deg);
}
.review-btn {
  margin: 0;
  background: var(--c-brand);
  color: #fff;
  font-size: 26rpx;
  border-radius: 999rpx;
  line-height: 82rpx;
  height: 82rpx;
}
.foot-row {
  display: flex;
  gap: 16rpx;
}
.foot-row .review-btn {
  flex: 1;
}
.review-btn.ghost {
  background: var(--c-brand-soft);
  color: var(--c-brand-ink);
}
/* 第三个按钮：一行放三个时收一点字号与左右内边距，避免换行 */
.review-btn.chain-btn {
  padding: 0 10rpx;
  font-size: 24rpx;
  white-space: nowrap;
}
.chain-sub {
  display: block;
  margin-top: 8rpx;
  text-align: right;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.review-btn::after {
  border: none;
}

/* 限时小卷入口条：88rpx（44px）高，位于 hero 与视图切换之间 */
.exam-entry {
  display: flex;
  align-items: center;
  gap: 16rpx;
  height: 88rpx;
  margin-top: 24rpx;
  padding: 0 24rpx;
  box-sizing: border-box;
  background: var(--c-brand-soft);
  border: 1rpx solid var(--c-line);
  border-radius: 20rpx;
}
.exam-entry-icon { font-size: 30rpx; }
.exam-entry-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.exam-entry-title { font-size: 26rpx; font-weight: 700; color: var(--c-brand-ink); line-height: 34rpx; }
.exam-entry-sub { font-size: 24rpx; color: var(--c-ink-3); line-height: 26rpx; }
.exam-entry-arrow { font-size: 30rpx; color: var(--c-ink-4); }

/* 限时小卷组卷半屏 */
.exam-sheet { padding-bottom: calc(32rpx + env(safe-area-inset-bottom)); }
.exam-sheet-title { font-size: 34rpx; font-weight: 700; color: var(--c-ink); }
.exam-sheet-sub { font-size: 24rpx; color: var(--c-ink-3); margin-top: 6rpx; }
.exam-resume {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
  padding: 0 20rpx;
  height: 76rpx;
  border-radius: 16rpx;
  background: var(--c-paper-1);
  border: 1rpx solid var(--c-paper-line);
}
.exam-resume-text { font-size: 24rpx; font-weight: 600; color: var(--c-paper-ink); }
.exam-resume-arrow { font-size: 28rpx; color: var(--c-paper-arrow); }
.exam-field-label {
  display: block;
  font-size: 24rpx;
  color: var(--c-ink-3);
  margin: 24rpx 0 12rpx;
}
.exam-chips { display: flex; flex-wrap: wrap; gap: 12rpx; }
.exam-chip {
  padding: 0 22rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 999rpx;
  background: var(--c-surface-3);
  color: var(--c-ink-2);
  font-size: 24rpx;
}
.exam-chip.on { background: var(--c-brand); color: #fff; font-weight: 600; }
.exam-start-btn {
  margin-top: 32rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 999rpx;
  background: var(--c-brand);
  color: #fff;
  font-size: 28rpx;
  font-weight: 600;
}
.exam-start-btn::after { border: none; }

.view-switch {
  display: flex;
  margin-top: 24rpx;
  background: var(--c-surface-3);
  border-radius: 999rpx;
  padding: 4rpx;
}
.vs-item {
  flex: 1;
  text-align: center;
  min-height: 88rpx;
  font-size: 24rpx;
  line-height: 88rpx;
  border-radius: 999rpx;
  /* surface-3 上深色只有 4.01；ink-2 到 6.18，未选中态仍然弱于选中态 */
  color: var(--c-ink-2);
}
.vs-item.on {
  background: var(--c-surface);
  color: var(--c-brand-ink);
  font-weight: 700;
  box-shadow: 0 2rpx 8rpx rgba(26, 32, 44, 0.08);
}

/* 掌握度：学科/册切换 */
.mastery {
  margin-top: 20rpx;
}
.m-tabs {
  display: flex;
  gap: 8rpx;
}
.m-tab {
  flex: 1;
  text-align: center;
  min-height: 88rpx;
  font-size: 24rpx;
  line-height: 88rpx;
  border-radius: 12rpx;
  background: var(--c-surface-3);
  color: var(--c-ink-3);
}
.m-tab.on {
  background: var(--c-brand);
  color: #fff;
  font-weight: 700;
}
.m-vol-tabs {
  margin-top: 10rpx;
}
.m-vol-tab {
  min-height: 88rpx;
  font-size: 24rpx;
  line-height: 88rpx;
  background: transparent;
  border: 1rpx solid var(--c-line);
}
.m-vol-tab.on {
  background: var(--c-brand-soft);
  border-color: var(--c-line);
  color: var(--c-brand-ink);
}

/* 摘要 */
.m-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 16rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.m-sum-total {
  font-weight: 700;
  color: var(--c-ink-2);
}
.m-sum-item {
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
}
.m-sum-item.s-solid {
  background: var(--c-success-bg);
  color: var(--c-success-text);
}
.m-sum-item.s-fair {
  background: var(--c-warning-bg);
  color: var(--c-warning-text);
}
.m-sum-item.s-weak {
  background: var(--c-error-bg);
  color: var(--c-error-text);
}
.m-sum-item.s-untrained {
  background: var(--c-surface-3);
  color: var(--c-ink-2);
}

/* 热力网格：6 列，课多只纵向滚 */
.m-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 16rpx;
}
.m-cell {
  position: relative;
  width: calc((100% - 60rpx) / 6);
  height: 88rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.m-num {
  font-size: 30rpx;
  font-weight: 700;
  margin-top: 14rpx;
}
.m-due {
  position: absolute;
  top: 2rpx;
  right: 4rpx;
  font-size: 24rpx;
  line-height: 1;
  padding: 2rpx 5rpx;
  border-radius: 999rpx;
  background: var(--c-surface);
  color: var(--c-error-text);
  font-weight: 700;
}
/* 热力四档统一用「浅底 + 同色系深字」token：浅/深色都 ≥4.5，
   不再用饱和底色配白字（白字实测 3.91 / 2.17 / 3.38） */
.g-weak {
  background: var(--c-error-bg);
  color: var(--c-error-text);
}
.g-fair {
  background: var(--c-warning-bg);
  color: var(--c-warning-text);
}
.g-solid {
  background: var(--c-success-bg);
  color: var(--c-success-text);
}
.g-untrained {
  background: var(--c-surface-3);
  color: var(--c-ink-2);
}

/* 图例 */
.m-legend {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 18rpx;
  padding: 0 4rpx;
}
.m-lg {
  display: flex;
  align-items: center;
  gap: 6rpx;
}
.m-lg-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 4rpx;
}
.m-lg-text {
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.m-lg-tip {
  margin-left: auto;
  font-size: 24rpx;
  color: var(--c-ink-4);
}

/* 课详情小半屏 */
.lesson-sheet {
  max-height: calc(46 * var(--vh1));
}
.ls-head {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding-right: 80rpx;
}
.ls-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--c-ink);
  line-height: 1.35;
}
.ls-grade {
  flex-shrink: 0;
  font-size: 24rpx;
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
}
.ls-grade.g-weak {
  background: var(--c-error-bg);
  color: var(--c-error-text);
}
.ls-grade.g-fair {
  background: var(--c-warning-bg);
  color: var(--c-warning-text);
}
.ls-grade.g-solid {
  background: var(--c-success-bg);
  color: var(--c-success-text);
}
.ls-grade.g-untrained {
  background: var(--c-surface-3);
  color: var(--c-ink-2);
}
.ls-meta {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.ls-stats {
  display: flex;
  gap: 12rpx;
  margin-top: 18rpx;
}
.ls-stat {
  flex: 1;
  text-align: center;
  background: var(--c-surface-2);
  border-radius: 12rpx;
  padding: 12rpx 6rpx;
  font-size: 24rpx;
  color: var(--c-ink-2);
}
.ls-tier {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.ls-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 22rpx;
}
.ls-btn {
  flex: 1;
  margin: 0;
  font-size: 24rpx;
  line-height: 76rpx;
  height: 76rpx;
  border-radius: 999rpx;
  background: var(--c-brand);
  color: #fff;
}
.ls-btn::after {
  border: none;
}
.ls-btn.ghost {
  background: var(--c-brand-soft);
  color: var(--c-brand-ink);
}
.ls-btn.off {
  background: var(--c-surface-3);
  /* ink-4 在 surface-3 上深色仅 2.44、ink-3 也只有 4.01；抬到 ink-2 才过 4.5 */
  color: var(--c-ink-2);
}

/* 卡面笔记编辑器 */
.note-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 1010;
  display: flex;
  align-items: flex-end;
  background: rgba(15, 23, 42, 0.5);
}
.note-sheet {
  width: 100%;
  padding: 24rpx 28rpx calc(20rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background: var(--c-surface);
  border-radius: 28rpx 28rpx 0 0;
}
.note-head {
  display: flex;
  align-items: center;
}
.note-title {
  flex: 1;
  font-size: 30rpx;
  font-weight: 700;
  color: var(--c-ink);
}
.note-close {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 80rpx;
  min-height: 80rpx;
  margin: -20rpx -12rpx -20rpx 0;
  padding: 0 12rpx;
  box-sizing: border-box;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.note-input {
  width: 100%;
  height: 150rpx;
  margin-top: 16rpx;
  padding: 16rpx;
  box-sizing: border-box;
  font-size: 27rpx;
  line-height: 1.5;
  color: var(--c-ink);
  background: var(--c-surface-2);
  border-radius: 16rpx;
}
.note-foot {
  display: flex;
  align-items: center;
  margin-top: 16rpx;
}
.note-len {
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.note-del {
  margin-left: auto;
  padding: 10rpx 16rpx;
  font-size: 24rpx;
  color: var(--c-error-text);
}
.note-save {
  margin: 0 0 0 16rpx;
  padding: 0 40rpx;
  height: 72rpx;
  line-height: 72rpx;
  font-size: 26rpx;
  color: #fff;
  background: var(--c-brand);
  border-radius: 36rpx;
}
.note-save::after {
  border: none;
}
</style>
