<template>
  <view class="home" :class="themeSkinClass">
    <!-- 首次加载遮罩，防止空白页面 -->
    <view v-if="!isReady" class="loading-screen">
      <text class="loading-icon">🚀</text>
      <text class="loading-text">加载中...</text>
    </view>

    <!-- 错误提示（统一空态组件） -->
    <view v-else-if="loadError" class="error-screen">
      <EmptyState
        image="/static/art/empty/load-error.webp"
        emoji="⚠️"
        title="加载出错"
        desc="请下拉刷新，或重新加载页面"
        action-text="重新加载"
        @action="reloadPage"
      />
    </view>

    <template v-else>
      <!-- 安全区域占位 -->
      <view :style="{ height: statusBarHeight + 'px' }"></view>

      <!-- 1. 顶部区域：用户信息 + 经验条 -->
      <view class="top-section">
        <view class="user-header">
          <view class="avatar-frame" :class="levelFrameClass">
            <view class="avatar">
              <UserAvatar :font="26" />
            </view>
          </view>
          <view class="user-info">
            <view class="nickname">{{ store.user.nickname }}</view>
            <view class="level">Lv.{{ store.user.level }} {{ levelTitleName }}{{ levelMaxed ? ' · 满级' : '' }}</view>
          </view>
          <view class="resources">
            <view class="resource-item">
              <view class="app-icon icon-coin resource-icon"></view>
              <text class="resource-num">{{ store.user.coins }}</text>
              <text class="resource-unit">金币</text>
            </view>
          </view>
        </view>

        <!-- 经验条：文字移到条外，条内只放进度 -->
        <view class="exp-row">
          <view class="exp-bar">
            <view class="exp-progress" :style="{ width: expPercent + '%' }"></view>
          </view>
          <text class="exp-text">{{ levelMaxed ? ('已满级 · 累计 ' + store.user.exp + ' EXP') : ('EXP: ' + (store.user.exp - store.expAtCurrentLevel(store.user.level)) + '/' + store.expNeededForNextLevel(store.user.level)) }}</text>
        </view>
      </view>

      <!-- 学习伙伴：断签提醒 / 连续天数，当天答题后自动消失 -->
      <view v-if="showBreakBanner" class="companion-banner is-broken" @tap="handleContinue">
        <view class="companion-banner-img" :class="{ 'is-poked': poked }" @tap.stop="pokeCompanion">
          <XingyaThumb :w="36" :h="52" view="head" round />
        </view>
        <view class="companion-banner-body">
          <text class="companion-banner-title">昨天没等到你</text>
          <text class="companion-banner-desc">{{ pokeText || '伙伴在门口等了一天，今天补上吧' }}</text>
        </view>
        <text class="companion-banner-action">去答题</text>
      </view>
      <view v-else-if="showStreakStrip" class="companion-banner is-streak">
        <view class="companion-banner-img" :class="{ 'is-poked': poked }" @tap.stop="pokeCompanion">
          <XingyaThumb :w="36" :h="52" view="head" round />
        </view>
        <view class="companion-banner-body">
          <text class="companion-banner-title">连续 {{ companionStreak.streak }} 天 · 默契 Lv.{{ userStore.companionLevel }}</text>
          <text class="companion-banner-desc">{{ pokeText || '今天再答一组，伙伴还能再升一点' }}</text>
          <view class="companion-banner-meta">
            <text class="companion-level-dots">{{ companionLevelDots }}</text>
            <view class="companion-week">
              <view v-for="(on, i) in weekActive" :key="i" class="companion-week-dot" :class="{ on }"></view>
            </view>
          </view>
        </view>
      </view>

      <!-- 首屏主行动：继续最近未通关的课 -->
      <view class="continue-cta" @tap="handleContinue">
        <text class="continue-cta-text">{{ continueLabel }}</text>
      </view>

      <!-- 今日任务：紧凑进度条，承担提示职责，视觉权重低于下方主功能入口 -->
      <view class="four-card" :class="{ all: fourTasks.done === fourTasks.total }">
        <view class="four-head">
          <text class="four-title">今日任务</text>
          <text class="four-progress" :class="{ all: fourTasks.done === fourTasks.total }">{{ fourTasks.done }}/{{ fourTasks.total }}</text>
        </view>
        <view class="four-grid">
          <view
            v-for="item in fourTasks.items"
            :key="item.key"
            class="four-item"
            :class="{ done: item.done }"
            @tap="handleFourTask(item.key)"
            @longpress="handleFourTaskLongPress(item)"
          >
            <view class="four-top">
              <text class="four-icon">{{ item.icon }}</text>
              <text class="four-name">{{ item.shortTitle }}</text>
              <text
                v-if="item.key === 'daily' && item.mode === 'answer'"
                class="four-gear"
                @tap.stop="openDailyAnswerGoalPicker"
              >⚙</text>
              <text class="four-check" :class="{ on: item.done }">{{ item.done ? '✓' : '○' }}</text>
            </view>
            <text class="four-status" :class="{ done: item.done }"><text class="four-status-full">{{ item.meta }} · {{ item.status }}</text><text class="four-status-short">{{ item.meta }} · {{ item.statusShort || item.status }}</text></text>
          </view>
        </view>
      </view>

      <!-- 我的收藏：学习伙伴 + 知识图鉴合并为双入口横排（H01），压缩首屏高度 -->
      <view class="collect-block">
        <view class="collect-head">
          <text class="collect-head-title">我的收藏</text>
          <text class="collect-head-sub">伙伴装扮 · 知识图鉴</text>
        </view>
        <view class="collect-row">
          <view class="collect-entry collect-entry-partner" data-entry="companion" @tap="openCompanion">
            <view class="collect-entry-icon">
              <XingyaThumb :w="32" :h="44" view="head" round />
            </view>
            <view class="collect-entry-body">
              <text class="collect-entry-title">学习伙伴</text>
              <text class="collect-entry-desc">装扮 · 出游</text>
            </view>
            <text class="collect-entry-arrow" aria-hidden="true">›</text>
          </view>
          <view class="collect-entry collect-entry-atlas" data-entry="atlas" @tap="openAtlas">
            <view class="collect-entry-icon">
              <view class="app-icon icon-atlas collect-atlas-icon"></view>
            </view>
            <view class="collect-entry-body">
              <text class="collect-entry-title">知识图鉴</text>
              <text class="collect-entry-desc">已收录 {{ atlasOwnedCount }}/{{ ATLAS_TOTAL }}</text>
            </view>
            <text class="collect-entry-arrow" aria-hidden="true">›</text>
          </view>
        </view>
      </view>

      <!-- 2. 宫格功能区（次级入口：白底描边，横向紧凑排布） -->
      <view class="grid-section">
        <!-- 第一行：探险模式 + 智能推荐 -->
        <view class="grid-row">
          <view class="grid-item grid-item-adventure" @tap="handleModuleClick('adventure')">
            <text class="grid-icon">🗺️</text>
            <view class="grid-body">
              <text class="grid-title">探险模式</text>
              <text class="grid-desc">{{ completedLevelCount }} 关已通关</text>
            </view>
          </view>
          <view class="grid-item grid-item-recommend">
            <view class="rec-head">
              <text class="rec-icon">🤖</text>
              <text class="rec-title">智能推荐</text>
            </view>
            <view class="rec-list">
              <view
                v-for="(item, index) in recommendations"
                :key="item.key"
                class="rec-row"
                :class="{ primary: index === 0 }"
                @tap.stop="handleRecommendClick(item)"
              >
                <text class="rec-row-icon">{{ item.icon }}</text>
                <text class="rec-row-label">{{ item.title }}</text>
                <text class="rec-row-arrow">›</text>
              </view>
            </view>
          </view>
        </view>
        <!-- 第二行：历史时间轴 + 地理探索 -->
        <view class="grid-row">
          <!-- H04：锁定时不再盖 92% 白遮罩，左上保留原标题，下方单行显示解锁原因 -->
          <view class="grid-item grid-item-timeline" :class="{ locked: !isTimelineUnlocked }" @tap="handleModuleClick('timeline')">
            <text class="grid-icon">📅</text>
            <view class="grid-body">
              <text class="grid-title">历史时间轴</text>
              <view v-if="!isTimelineUnlocked" class="grid-lock-hint" data-lock="timeline">
                <view class="app-icon icon-lock grid-lock-icon"></view>
                <text class="grid-lock-text">{{ timelineUnlockHint }}</text>
              </view>
            </view>
          </view>
          <view class="grid-item grid-item-geo" :class="{ locked: !isGeoUnlocked }" @tap="handleModuleClick('geo')">
            <text class="grid-icon">🌍</text>
            <view class="grid-body">
              <text class="grid-title">地理探索图谱</text>
              <view v-if="!isGeoUnlocked" class="grid-lock-hint" data-lock="geo">
                <view class="app-icon icon-lock grid-lock-icon"></view>
                <text class="grid-lock-text">{{ geoUnlockHint }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- 每日任务：每日一题 / 抢答赛 / 周常 收拢为一组（入口与跳转不变） -->
      <view class="task-group">
        <view class="task-group-head">
          <text class="task-group-title">每日任务</text>
          <text class="task-group-sub">每日 00:00 刷新</text>
        </view>

        <!-- 每日一题（独立于关卡体系，不写星级/不解锁）；到期题在卡内第二行入口 -->
        <view class="task-item task-item-daily" :class="{ done: dailyState.completed }" @tap="handleDailyQuiz">
          <view class="task-main">
            <text class="task-icon">📆</text>
            <view class="task-body">
              <text class="task-title">每日一题</text>
              <text class="task-desc">{{ dailyMixText }}</text>
              <text class="task-meta">最长 {{ dailyState.longestStreak }} 天 · 累计 {{ dailyState.completedDays }} 天</text>
            </view>
            <view class="task-right">
              <text class="task-progress">{{ (dailyState.completed ? DAILY_QUIZ_TOTAL : (dailyState.answeredCount || 0)) + '/' + DAILY_QUIZ_TOTAL }}</text>
              <text class="task-action">{{ dailyState.completed ? '明天再来' : '开始' }}</text>
            </view>
          </view>
          <!-- 今日计划：三格压成一条；当天客观无内容可做的格子直接算完成 -->
          <view class="plan-strip">
            <view class="plan-cell" :class="{ on: planState.review }" @tap.stop="handlePlanCell('review')">
              <text class="plan-mark">{{ planState.review ? '✓' : '○' }}</text>
              <text>{{ planState.reviewDue > 0 ? '复习' : (planState.reviewBacklog > 0 ? '今日已完成' : '无到期') }}</text>
            </view>
            <view class="plan-cell" :class="{ on: planState.level }" @tap.stop="handlePlanCell('level')">
              <text class="plan-mark">{{ planState.level ? '✓' : '○' }}</text>
              <text>闯关</text>
            </view>
            <view class="plan-cell" :class="{ on: planState.card }" @tap.stop="handlePlanCell('card')">
              <text class="plan-mark">{{ planState.card ? '✓' : '○' }}</text>
              <text>{{ planState.unlockedCards > 0 ? '看卡' : '无卡' }}</text>
            </view>
            <text class="plan-streak">🔥 连续 {{ store.streakDays || 0 }} 天</text>
          </view>
          <view v-if="reviewStats.due > 0 || reviewStats.answered > 0" class="review-entry" @tap.stop="handleReview">
            <text class="review-entry-text">🔁 今天 {{ reviewStats.todayTotal }} 题 · 积压 {{ reviewStats.backlog }}</text>
            <text class="review-entry-action">{{ reviewStats.remaining > 0 ? '去复习 ›' : '今日已完成' }}</text>
          </view>
        </view>

        <!-- 每日冲刺赛（按册出题，复用原抢答赛入口） -->
        <view class="task-item" @tap="handleSprint">
          <text class="task-icon">⚡</text>
          <view class="task-body">
            <text class="task-title">每日冲刺赛</text>
            <text class="task-desc">{{ sprintVolumeLabel }} · 15 题 · 每题 10 秒</text>
            <text class="task-meta">本册最佳连击 {{ sprintBest.bestCombo }} · {{ sprintBest.bestTime > 0 ? '最快 ' + sprintBest.bestTime.toFixed(1) + ' 秒' : '暂无记录' }}</text>
          </view>
          <view class="task-right">
            <text class="task-progress">本册最佳 {{ sprintBest.bestCorrect }} 题</text>
            <text class="task-action">开始</text>
          </view>
        </view>

        <!-- 周常任务（入口前置，页面复用成就墙顶部入口） -->
        <view class="task-item" @tap="handleWeeklyTasks">
          <text class="task-icon">🎯</text>
          <view class="task-body">
            <text class="task-title">周常任务</text>
            <text class="task-desc">本周已完成 {{ weeklyDone }}/{{ weeklyTotal }} 项 · 最高 {{ WEEKLY_TOTAL_COINS }} 金币</text>
            <text class="task-meta">每周一 00:00 重置</text>
          </view>
          <view class="task-right">
            <text class="task-action">查看</text>
          </view>
        </view>
      </view>

      <!-- 成就墙：降为二级入口，单行文本链（只读个人成就，入口与跳转不变） -->
      <view class="secondary-row" @tap="handleAchievements">
        <text class="secondary-icon">🏆</text>
        <text class="secondary-title">成就墙</text>
        <text class="secondary-desc">已解锁 {{ store.achievements.length }}/{{ achievementTotal }} 个成就</text>
        <text class="secondary-arrow">›</text>
      </view>

      <!-- 4. 底部统计已移除：数字信息收进个人页资源摘要，首页不再重复 -->

    </template>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { streakState, FEED_MAX, OUTING_MAX } from '../../utils/companion'
import XingyaThumb from '../../components/XingyaThumb.vue'
import UserAvatar from '../../components/UserAvatar.vue'
import { pickCompanionLine } from '../../utils/companionLines'
import EmptyState from '../../components/EmptyState.vue'
import { getSubjectLabel, getLastVolumeTitle } from '../../utils/volumeTitle'
import { resolveLevelTitle, getLevelFrame, isMaxLevel } from '../../utils/levelIdentity'
import { getVolumeConfig } from '../../utils/questionConfig'
import { buildLevelId, parseLevelId, buildChapterTag } from '../../utils/levelUtils'
import { isSubjectVisible } from '../../utils/subjectVisibility'
import {
  getDailyAnswerGoal,
  setDailyAnswerGoal,
  DAILY_ANSWER_GOAL_OPTIONS,
  countAnswersOnDay
} from '../../utils/dailyAnswerGoal'
import { THEME_CLASS } from '../../utils/shop'
import { getDailyQuizState, getDailyComposition, DAILY_QUIZ_TOTAL } from '../../utils/dailyQuiz'
import { getLocalDateKey } from '../../utils/localDate'
import { getReviewDailyStats } from '../../utils/reviewQueue'
import { refreshDailyPlan } from '../../utils/dailyPlan'
import { buildWeeklyList, WEEKLY_TOTAL_COINS } from '../../utils/weeklyTasks'
import { achievements as achievementList, backfillAchievementUnlocks } from '../../utils/achievements'
import { dataManager } from '../../utils/dataManager'
import { getUnifiedAnswerTotals } from '../../utils/metrics'
import { getSyncState, onSyncStateChange } from '../../utils/cloudSync'
import { normalizeSprintBest } from '../../utils/sprintQuiz'
import { readSprintVolume, sprintVolumeKey, sprintVolumeLabel as getSprintVolumeLabel } from '../../utils/sprintVolume'
import {
  buildHomeRecommendations,
  readRecommendFeedback,
  markRecommendShown,
  markRecommendClicked
} from '../../utils/smartAnalysis'
import { useNavBar } from '../../composables/useNavBar'
import { ATLAS_TOTAL, ATLAS_SUBJECTS } from '../../utils/knowledgeAtlas'
import { unlockCardsFromProgress, countOwnedCards } from '../../utils/cardUnlock'
import { requireLearningAccess } from '../../utils/trial'
import { isStandaloneMode } from '../../utils/standalone'
import { readPendingResult, readGrantOutbox, clearGrantOutbox, clearPendingResult } from '../../utils/levelReward'
import { claimGrant, takeOverGrant, markGrantPaid, isGrantPaid, grantAge } from '../../utils/grantLedger'
import { onLocalDayChange } from '../../utils/dayRollover'

const store = useGameStore()
const userStore = useUserStore()
// 成就总数：入口显示「已解锁 n/总数」，不再只给分子
const achievementTotal = achievementList.length
const { statusBarHeight } = useNavBar()

// 知识图鉴：收集进度按实际拥有计数，与图鉴页、个人页同一口径
const atlasOwnedCount = computed(() => countOwnedCards(userStore.companionCards && userStore.companionCards.owned))

function openAtlas() {
  uni.navigateTo({ url: '/packageQuiz/knowledge-atlas/knowledge-atlas' })
}

// 学习伙伴装扮页：首页正式入口，路由已在 pages.json 的 packageQuiz 分包注册
function openCompanion() {
  uni.navigateTo({ url: '/packageQuiz/companion/companion' })
}

const isReady = ref(false)
const loadError = ref(false)

// ===== 每日一题（独立存储，与关卡体系隔离） =====
const dailyState = ref(getDailyQuizState(store.getTodayStr()))

function refreshDailyState() {
  dailyState.value = getDailyQuizState(store.getTodayStr())
}

function handleDailyQuiz() {
  // 试用门禁统一在 game.vue 局内判一次，入口不再重复弹窗
  if (dailyState.value.completed) {
    uni.showToast({ title: '明天再来', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/packageQuiz/game/game?mode=daily' })
}

// 间隔重复：今日额度 + 积压。做完今日额度即算完成，积压自动顺延
const reviewStats = computed(() => getReviewDailyStats(
  store.reviewQueue,
  store.getTodayStr(),
  store.reviewAnsweredToday
))

function handleReview() {
  if (reviewStats.value.remaining <= 0) {
    uni.showToast({
      title: reviewStats.value.backlog > 0 ? '今天复习已完成，剩余明天继续' : '今天没有到期复习',
      icon: 'none'
    })
    return
  }
  uni.navigateTo({ url: '/packageQuiz/game/game?mode=review' })
}

// ===== 当前答题册 / 册内关卡进度 =====
// 「当前答题册」只认最后一次真实打开的册：ste_last_volume（探险地图与结算页写入）。
// 没有该快照时沿用冲刺册口径（ste_sprint_volume -> ste_last_volume -> 历史七上）。
// 「已通关最后一关」只读 store.levelProgress，按 ATLAS 课次顺序展开本册「每课 3 关」。
function resolveCurrentStudyVolume() {
  const pick = (subject, volume) => {
    if (!subject || !volume) return null
    if (!isSubjectVisible(subject)) return null
    const config = getVolumeConfig(subject) || {}
    if (!config[volume]) return null
    return { subject, volume }
  }
  const last = getLastVolumeTitle()
  const fromLast = last && pick(last.subject, last.volume)
  if (fromLast) return fromLast
  const sprint = readSprintVolume()
  return pick(sprint.subject, sprint.volume) || { subject: 'history', volume: 'upper' }
}

const currentStudyVolume = ref(resolveCurrentStudyVolume())
const dailyAnswerGoal = ref(getDailyAnswerGoal())
const fourTick = ref(0)

function refreshStudyVolume() {
  currentStudyVolume.value = resolveCurrentStudyVolume()
}

function refreshDailyAnswerGoal() {
  dailyAnswerGoal.value = getDailyAnswerGoal()
}

const levelBook = computed(() => {
  fourTick.value
  const subject = currentStudyVolume.value.subject
  const volume = currentStudyVolume.value.volume
  const subjectEntry = ATLAS_SUBJECTS.find(item => item.id === subject)
  const chapters = (subjectEntry && subjectEntry.chapters[volume]) || []
  const config = getVolumeConfig(subject) || {}
  const volumeItem = config[volume] || {}
  const ids = []
  chapters.forEach((chapter) => {
    for (let level = 1; level <= 3; level++) {
      ids.push(buildLevelId(chapter, level, subject))
    }
  })
  const progress = store.levelProgress || {}
  const today = store.getTodayStr()
  const completedIds = new Set()
  let clearedToday = false
  ids.forEach((id) => {
    const item = progress[id]
    if (!item || !item.completed) return
    completedIds.add(id)
    const time = Math.max(Number(item.completedAt) || 0, Number(item.lastPlayed) || 0)
    if (time && getLocalDateKey(time) === today) clearedToday = true
  })
  let lastCompletedIndex = -1
  ids.forEach((id, index) => {
    if (completedIds.has(id)) lastCompletedIndex = index
  })
  let nextIndex = lastCompletedIndex + 1
  while (nextIndex < ids.length && completedIds.has(ids[nextIndex])) nextIndex += 1
  return {
    subject,
    volume,
    volumeName: volumeItem.shortName || volumeItem.name || volume,
    total: ids.length,
    completed: completedIds.size,
    clearedToday,
    nextId: nextIndex < ids.length ? ids[nextIndex] : '',
    allClear: ids.length > 0 && completedIds.size >= ids.length
  }
})

// ===== 今日四件事：复习 / 闯关或答题 / 喂饼干 / 伙伴出游 =====
// 只读伙伴与每日状态，不新增存档字段、不改原有任务链路。
const todayAnswered = computed(() => {
  fourTick.value
  return countAnswersOnDay(store.answerHistory, store.getTodayStr())
})
const feedToday = computed(() => {
  fourTick.value
  const today = store.getTodayStr()
  const mood = userStore.companionMood || {}
  return mood.date === today ? Math.max(0, Number(mood.feeds) || 0) : 0
})
const outingToday = computed(() => {
  fourTick.value
  const today = store.getTodayStr()
  const exp = userStore.companionExpedition || {}
  if (exp.date !== today) return 0
  return Math.max(0, Number(exp.freeUsed) || 0) + Math.max(0, Number(exp.paidUsed) || 0)
})
const fourTasks = computed(() => {
  fourTick.value
  const today = store.getTodayStr()
  const reviewDone = reviewStats.value.remaining <= 0
  const reviewStatus = reviewDone
    ? (reviewStats.value.answered > 0 ? '完成' : '无到期')
    : `还差 ${reviewStats.value.remaining} 题`
  // 本册还有未通关关卡：「答题」格改成「闯关」，直接展示本册进度并进入下一关。
  // 全册通关后切回「答题」，题量按可配置目标与当日实际答题数判定。
  const book = levelBook.value
  const goal = dailyAnswerGoal.value
  const answered = todayAnswered.value
  let dailyItem
  if (book.total > 0 && book.completed < book.total) {
    const remaining = book.total - book.completed
    dailyItem = {
      key: 'daily',
      icon: '⚔️',
      shortTitle: '闯关',
      meta: `${book.completed}/${book.total}`,
      done: book.clearedToday,
      status: book.clearedToday ? '今日已闯' : `还差${remaining}关`,
      statusShort: book.clearedToday ? '今日已闯' : `差${remaining}关`,
      mode: 'level'
    }
  } else {
    const done = answered >= goal
    dailyItem = {
      key: 'daily',
      icon: '📆',
      shortTitle: '答题',
      meta: `${Math.min(answered, goal)}/${goal}`,
      done,
      status: done ? '完成' : `还差${goal - answered}题`,
      mode: 'answer'
    }
  }
  const feedDone = feedToday.value >= FEED_MAX
  const outingDone = outingToday.value >= 1
  let outingStatus = '还差 1 次'
  if (outingDone) outingStatus = '完成'
  else if (userStore.lastStudyDate !== today) outingStatus = '先答题'
  else if (feedToday.value < 1) outingStatus = '先喂饼干'
  const items = [
    { key: 'review', icon: '🔁', shortTitle: '复习', meta: `${reviewStats.value.answered}/20`, done: reviewDone, status: reviewStatus },
    dailyItem,
    { key: 'feed', icon: '🍪', shortTitle: '喂饼干', meta: `${Math.min(feedToday.value, FEED_MAX)}/${FEED_MAX}`, done: feedDone, status: feedDone ? '完成' : '还差 1 次' },
    { key: 'outing', icon: '🎒', shortTitle: '出游', meta: `${Math.min(outingToday.value, OUTING_MAX)}/${OUTING_MAX}`, done: outingDone, status: outingStatus }
  ]
  return { items, done: items.filter(item => item.done).length, total: items.length }
})

function handleFourTask(kind) {
  if (kind === 'review') {
    handleReview()
    return
  }
  if (kind === 'daily') {
    // 有未通关关卡时，「闯关」格直接进下一关；全册通关后才回到每日答题
    if (levelBook.value.total > 0 && levelBook.value.completed < levelBook.value.total) {
      handleContinue()
      return
    }
    handleDailyQuiz()
    return
  }
  // 喂饼干与出游都在学习伙伴页完成，入口不重复实现业务
  uni.navigateTo({ url: '/packageQuiz/companion/companion' })
}

function openDailyAnswerGoalPicker() {
  if (!(levelBook.value.total > 0 && levelBook.value.completed >= levelBook.value.total)) return
  uni.showActionSheet({
    itemList: DAILY_ANSWER_GOAL_OPTIONS.map(n => `${n} 题`),
    success: (res) => {
      const value = DAILY_ANSWER_GOAL_OPTIONS[res.tapIndex]
      if (!value) return
      setDailyAnswerGoal(value)
      refreshDailyAnswerGoal()
      fourTick.value += 1
    }
  })
}

function handleFourTaskLongPress(item) {
  if (item && item.key === 'daily' && item.mode === 'answer') {
    openDailyAnswerGoalPicker()
  }
}


// ===== 每日计划：三格 =====
const planState = ref({ review: false, level: false, card: false, done: 0, all: false, reviewDue: 0, reviewToday: 0, reviewBacklog: 0, unlockedCards: 0 })
function refreshPlan() {
  planState.value = refreshDailyPlan()
}
function handlePlanCell(kind) {
  if (kind === 'review') {
    if (planState.value.reviewDue > 0 || planState.value.reviewBacklog > 0) handleReview()
    return
  }
  if (kind === 'card') {
    uni.navigateTo({ url: '/packageQuiz/knowledge-atlas/knowledge-atlas' })
    return
  }
  handleModuleClick('adventure')
}

onShow(async () => {
  // 上次结算在入账前被杀：先补记账再补发，补完不再拉起结算页
  const recovered = await recoverPendingGrant()
  if (!recovered) {
    // 上次结算页没打开（进程在跳转途中被杀）：回首页时补回同一个结算页，按同一档位补发
    const pending = readPendingResult()
    if (pending) {
      uni.reLaunch({ url: pending.url })
      return
    }
  }
  refreshDailyState()
  refreshStudyVolume()
  refreshDailyAnswerGoal()
  // 回到首页时重新读推荐反馈：刚点过/刚做完的项会降权，排序随行为变化
  recommendFeedback.value = readRecommendFeedback()
})

// 结算 outbox：账本先占、入账后清；启动时还在就说明奖励没发完，补记账后按记录金额补发
const recoverPendingGrant = async () => {
  const box = readGrantOutbox()
  if (!box) return false
  try {
    // 账本里已标记入账的（上次加完经验金币、清 outbox 前被杀）不再补发。
    // 两个账本 id 是同一份结算的两把锁：任一已入账即整份已发，混合状态不能按全额再补
    const unsettled = box.claimIds.filter((id) => !isGrantPaid(id))
    if (box.claimIds.length > 0 && unsettled.length < box.claimIds.length) {
      clearGrantOutbox()
      clearPendingResult()
      return true
    }
    for (const id of unsettled) {
      let claimed = await claimGrant(id)
      // 抢不到且占位很新：另一个标签正在发这一份，本轮必须让路，
      // 保留 outbox 等它入账（或下次启动接手），否则同一份经验金币会被发两次。
      // 年龄为负（时间回拨/占位在未来）按死占位处理，不能一直让路
      if (!claimed) {
        const age = grantAge(id)
        if (age >= 0 && age < 60000) return false
      }
      // 死占位（上次抢占后崩在入账前）：必须重新占位并回读成功才能接手，
      // 否则两个标签会同时认定自己是接手方，各补发一次
      if (!claimed && !(await takeOverGrant(id))) return false
    }
    if (box.exp > 0) store.addExp(box.exp)
    if (box.coins > 0) userStore.addCoins(box.coins)
    unsettled.forEach((id) => markGrantPaid(id))
  } catch (e) {
    // 仍然写不进去：保留 outbox，下次启动继续补
    return false
  }
  clearGrantOutbox()
  // 奖励已补发，避免同一个结算页再被拉起二次结算
  clearPendingResult()
  return true
}

// weeklyTick：跨天/回前台时强制重算周常摘要
const weeklyTick = ref(0)
// 整夜挂在前台跨 0 点：重算今日一题与每日计划，避免昨天的「已完成」挡住新一天
const stopDayWatch = onLocalDayChange(() => {
  refreshDailyState()
  refreshPlan()
  refreshSprintBest()
  refreshStudyVolume()
  refreshDailyAnswerGoal()
  fourTick.value += 1
  // 跨周时同步刷新周常摘要：入口计数与周常页保持同一周
  store.refreshWeekly()
  weeklyTick.value++
})
onUnmounted(stopDayWatch)

// ===== 抢答赛（只读 sprintBest，不影响关卡存档） =====
// 每日冲刺赛：首页只读当前册的最佳，不新增入口
const sprintVolume = ref(readSprintVolume())
const sprintVolumeLabel = computed(() => getSprintVolumeLabel(sprintVolume.value))
const sprintBest = computed(() => normalizeSprintBest(
  (store.sprintBestByVolume || {})[sprintVolumeKey(sprintVolume.value)]
))

const SUBJECT_CN = { history: '历史', geography: '地理', morality: '道法', biology: '生物', chemistry: '化学' }
// 标签只展示今日实际构成：已学范围覆盖不到的学科不出现，也不承诺固定 5 科配比
const dailyMixText = computed(() => {
  // 依赖 dailyState：题号落盘/刷新后标签同步更新
  const composition = getDailyComposition(store, dailyState.value.date || store.getTodayStr())
  const text = composition.subjects
    .map(item => `${SUBJECT_CN[item.subject] || item.subject} ${item.count}`)
    .join(' · ')
  return text || '按已学范围抽题'
})

// ===== 周常任务（入口前置，进度与周常页同源） =====
const weeklySummary = computed(() => {
  weeklyTick.value
  return buildWeeklyList(store)
})
const weeklyDone = computed(() => weeklySummary.value.tasks.filter(t => t.done).length)
const weeklyTotal = computed(() => weeklySummary.value.tasks.length)

function handleWeeklyTasks() {
  uni.navigateTo({ url: '/packageQuiz/weekly/weekly' })
}
function refreshSprintBest() {
  sprintVolume.value = readSprintVolume()
}

function handleSprint() {
  if (!requireLearningAccess()) return
  uni.navigateTo({ url: '/packageQuiz/sprint/sprint' })
}

function handleAchievements() {
  uni.navigateTo({ url: '/packageQuiz/achievements/achievements' })
}

onShow(() => {
  refreshDailyState()
  refreshPlan()
  refreshSprintBest()
  refreshStudyVolume()
  refreshDailyAnswerGoal()
  fourTick.value += 1
  // 回到前台可能已跨周：先归一当前周键，再重算周常摘要
  store.refreshWeekly()
  weeklyTick.value++
  // 回到首页时补判一次：云端恢复/登录可能发生在别的页面
  refreshUnlockFlags()
  // 首页卡片数按通关进度对齐，避免老存档/跨页进入时显示 0
  unlockCardsFromProgress(store, userStore)
  // 老存档首次进入：按当前进度补算星芽 23 个成就并补发已批准饰品（不触碰旧成就金币/经验）
  try {
    backfillAchievementUnlocks(store, userStore)
  } catch (e) {}
})

// ===== 经验条 =====
const expPercent = computed(() => {
  const needed = store.expNeededForNextLevel(store.user.level)
  if (!needed) return 100
  const base = store.expAtCurrentLevel(store.user.level)
  const current = store.user.exp - base
  return Math.min(Math.round((current / needed) * 100), 100)
})

// 等级身份：首页只展示称号与头像框，全部由等级推导
const levelMaxed = computed(() => isMaxLevel(store.user.level))
const levelTitleName = computed(() => {
  const title = resolveLevelTitle(store.user.level, userStore.activeLevelTitle)
  return title ? title.name : ''
})
const levelFrameClass = computed(() => {
  const frame = getLevelFrame(store.user.level)
  return frame ? frame.cls : ''
})
// 典藏主题：已购主题只换页面氛围与卡片描边，不改文字颜色（深/浅色模式都安全）
const themeSkinClass = computed(() => THEME_CLASS[userStore.activeThemeSkin] || '')

// ===== 学习伙伴：断签判断与连续天数 =====
// broken = 上次学习日早于昨天；今天答过题后 lastStudyDate 变今天，横幅自动消失
const companionStreak = computed(() => streakState(store.user, store.getTodayStr(), store.streakDays || 0))
const showBreakBanner = computed(() => companionStreak.value.broken)
const showStreakStrip = computed(() => !companionStreak.value.broken && companionStreak.value.streak >= 3)
// 默契等级 10 点；最近 7 天学习点读既有答题历史，不新增存档字段
const companionLevelDots = computed(() => {
  const level = Math.max(0, Math.min(10, userStore.companionLevel || 0))
  return '●'.repeat(level) + '○'.repeat(10 - level)
})
const weekActive = computed(() => {
  const active = new Set()
  for (const item of store.answerHistory || []) {
    const t = Number(item && item.timestamp)
    if (!t) continue
    active.add(getLocalDateKey(t))
  }
  const days = []
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(getLocalDateKey() || '')
  const base = matched
    ? new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]))
    : new Date()
  for (let i = 6; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i)
    days.push(active.has(getLocalDateKey(d)))
  }
  return days
})

// 点伙伴：跳一下 + 副文案换一句台词 2.2 秒，不触发跳转
const pokeText = ref('')
const poked = ref(false)
let pokeTimer = null
const pokeCompanion = () => {
  pokeText.value = pickCompanionLine({
    scene: 'streak',
    resumed: !showBreakBanner.value,
    mood: userStore.companionMood.value,
    level: userStore.companionLevel,
    dayKey: store.getTodayStr(),
    characterId: userStore.companionOutfits.wearingCharacter,
    salt: Math.floor(Date.now() / 1000) % 8
  }).text
  poked.value = true
  if (pokeTimer) clearTimeout(pokeTimer)
  pokeTimer = setTimeout(() => {
    pokeText.value = ''
    poked.value = false
    pokeTimer = null
  }, 2200)
}
onUnmounted(() => {
  if (pokeTimer) clearTimeout(pokeTimer)
  removeBgmWarm()
})

// 首页舒缓 BGM：首次交互后再懒加载音频模块，首屏不引入音频 chunk、不新增请求
let bgmWarmBound = false
const warmBgm = () => {
  removeBgmWarm()
  import('../../utils/sfx')
    .then((m) => {
      m.sfx.unlock()
      m.setBgmScene('lofi')
    })
    .catch(() => {})
}
const removeBgmWarm = () => {
  if (!bgmWarmBound || typeof window === 'undefined') return
  bgmWarmBound = false
  window.removeEventListener('pointerdown', warmBgm, true)
  window.removeEventListener('touchstart', warmBgm, true)
}
onMounted(() => {
  if (typeof window === 'undefined') return
  bgmWarmBound = true
  window.addEventListener('pointerdown', warmBgm, { capture: true, passive: true })
  window.addEventListener('touchstart', warmBgm, { capture: true, passive: true })
})

// ===== 首屏主行动：只认当前答题册的下一关 =====
const continueTarget = computed(() => levelBook.value)

const continueLabel = computed(() => {
  const book = continueTarget.value
  if (!book.total) return '去探险地图'
  if (book.allClear) return '本册已通关 · 打开本册地图'
  const parsed = book.nextId ? parseLevelId(book.nextId) : null
  if (!parsed || !parsed.chapter) return '去探险地图'
  const chapterTag = buildChapterTag(parsed.chapter, parsed.subjectId)
  const volumeName = (book.subject === 'history' ? '' : getSubjectLabel(book.subject)) + book.volumeName
  if (book.completed === 0) return `开始第一关 · ${volumeName} ${chapterTag}`
  return `下一关 · ${volumeName} ${chapterTag} 第${parsed.level}关`
})

function handleContinue() {
  // 试用门禁统一在 game.vue 局内判一次，入口不再重复弹窗
  const book = continueTarget.value
  if (!book.total || book.allClear || !book.nextId) {
    // 全册通关/无法定位时回到本册地图，至少让用户能复习旧关，不能点了没反应
    uni.navigateTo({
      url: '/packageQuiz/adventure-map/adventure-map?subject=' + book.subject + '&volume=' + book.volume,
      fail: () => uni.showToast({ title: '暂时无法打开关卡', icon: 'none' })
    })
    return
  }
  const parsed = parseLevelId(book.nextId)
  const chapterTag = buildChapterTag(parsed.chapter, parsed.subjectId)
  uni.navigateTo({
    url: '/packageQuiz/adventure-map/adventure-map?subject=' + book.subject
      + '&volume=' + book.volume
      + '&chapter=' + encodeURIComponent(chapterTag)
      + '&levelId=' + book.nextId,
    fail: () => uni.showToast({ title: '暂时无法打开关卡', icon: 'none' })
  })
}

function reloadPage() {
  // #ifdef H5
  location.reload()
  // #endif
  // #ifndef H5
  uni.reLaunch({ url: '/pages/index/index' })
  // #endif
}

// ===== 统计（读持久化的累计数据，不再依赖当前会话的 answers）=====
// 与个人页、成就同一口径：user 累计与 metrics 汇总取较大值。
// 取大只会抬高答对数，配合下面的「旧口径已解锁」标记，已解锁状态不会回退
const totalCorrect = computed(() => getUnifiedAnswerTotals(userStore).correct)

// 口径切换兼容：升级后把「旧口径已解锁」永久记一次，之后只认答对口径，不回收既得。
// 换机场景：本地空档时云端恢复还没回来，不能在那一瞬把结果写死（v1 的问题）。
// v2 只在「数据已到位」后定稿：本地已有答题数 / 本次启动同步完成 / 本机无登录会话；
// 定稿前只做单向补记，绝不写入 false；v1 已置 true 的标记整体继承。
const UNLOCK_FLAG_KEY = 'ste_unlock_grandfather_v2'
const UNLOCK_FLAG_V1_KEY = 'ste_unlock_grandfather_v1'
const ACCOUNT_SESSION_KEY = 'ste_account_session' // 与 accountAuth 内部键一致：只读判断有无待恢复会话
const UNLOCK_THRESHOLDS = { recommend: 10, timeline: 30, geo: 30 }

function readUnlockFlags() {
  try {
    const saved = uni.getStorageSync(UNLOCK_FLAG_KEY)
    if (saved && typeof saved === 'object' && saved.v === 2) return { ...saved }
  } catch (e) {
    /* 读不到按未定稿处理 */
  }
  // v1 只继承 true：换机时 v1 可能把全 false 写死过，false 不能当成已定稿结论沿用
  const flags = { v: 2, settled: false, account: '', recommend: false, timeline: false, geo: false }
  try {
    const v1 = uni.getStorageSync(UNLOCK_FLAG_V1_KEY)
    if (v1 && typeof v1 === 'object') {
      flags.recommend = !!v1.recommend
      flags.timeline = !!v1.timeline
      flags.geo = !!v1.geo
    }
  } catch (e) {
    /* 无 v1 或读取失败：从零开始判定 */
  }
  return flags
}

const unlockFlags = ref(readUnlockFlags())
const STANDALONE = isStandaloneMode()
// 云端模式：本次启动已完成的同步基线，只有同步时间前进，才说明这一启动真正拉过云端
// 单机模式没有云端数据会到达，定稿只看本机进度，不读同步状态
const syncBaseline = STANDALONE ? 0 : (Number(getSyncState().lastSyncAt) || 0)
let syncSeen = false
// 定稿时对应的账号，用于识别登录/换号后需要重新定稿（单机模式恒为空）
let unlockAccount = unlockFlags.value.account || ''

function currentSyncAccount() {
  if (STANDALONE) return ''
  const state = getSyncState()
  return (state && state.user && state.user.account) || ''
}

function answeredTotal() {
  let userTotal = Number(userStore.totalAnswered) || 0
  try {
    // 云端落地后会刷新 store，但同步完成的瞬间可能还没刷新：以本地存档兜底
    const disk = dataManager.loadUser()
    userTotal = Math.max(userTotal, Number(disk && disk.totalAnswered) || 0)
  } catch (e) {
    /* 存档读失败按 store 值 */
  }
  // 与个人页、成就同一口径：user 累计与 metrics 汇总取较大值
  return getUnifiedAnswerTotals({ totalAnswered: userTotal }).answered
}

function hasPendingSession() {
  try {
    return !!uni.getStorageSync(ACCOUNT_SESSION_KEY)
  } catch (e) {
    return false
  }
}

function persistUnlockFlags() {
  try {
    uni.setStorageSync(UNLOCK_FLAG_KEY, unlockFlags.value)
  } catch (e) {
    /* 写失败只影响下次启动的兼容判定 */
  }
}

// 单向补记 + 定稿判定：定稿后不再改动（已置 true 永不回收）
function refreshUnlockFlags() {
  const flags = unlockFlags.value
  const account = currentSyncAccount()
  // 登录/换号（含换机后重新登录）：按新账号的数据重新定稿，已得的 true 仍保留
  if (flags.settled && account !== unlockAccount) {
    flags.settled = false
    persistUnlockFlags()
  }
  if (flags.settled) return
  let changed = false
  const answered = answeredTotal()
  Object.keys(UNLOCK_THRESHOLDS).forEach((key) => {
    if (!flags[key] && answered >= UNLOCK_THRESHOLDS[key]) {
      flags[key] = true
      changed = true
    }
  })
  const synced = STANDALONE ? false : (syncSeen || (Number(getSyncState().lastSyncAt) || 0) > syncBaseline)
  // 数据到位才定稿：单机模式只按本地答题数；云端模式再看本次同步或本机有无待恢复会话
  const dataReady = STANDALONE
    ? answered > 0
    : (answered > 0 || synced || (!account && !hasPendingSession()))
  if (dataReady) {
    flags.settled = true
    flags.account = account
    flags.at = Date.now()
    unlockAccount = account
    changed = true
  }
  if (changed) persistUnlockFlags()
}

refreshUnlockFlags()
const offSyncWatch = STANDALONE
  ? () => {}
  : onSyncStateChange((state) => {
    if ((Number(state && state.lastSyncAt) || 0) > syncBaseline) syncSeen = true
    refreshUnlockFlags()
  })
watch(() => userStore.totalAnswered, () => refreshUnlockFlags())
onUnmounted(offSyncWatch)

const correctRate = computed(() => userStore.accuracy || 0)

// ===== 模块解锁体系（答题驱动） =====

// 已完成的关卡数
const completedLevelCount = computed(() => {
  var progress = store.levelProgress || {}
  return Object.keys(progress).filter(function(k) { return progress[k].completed }).length
})

// 探险模式：主线功能，默认解锁
const isAdventureUnlocked = computed(() => true)

// 历史时间轴：答对30道解锁（升级前已解锁的按持久化标记保留）
const isTimelineUnlocked = computed(() => {
  return !!unlockFlags.value.timeline || totalCorrect.value >= 30
})

const timelineUnlockHint = computed(() => {
  var remaining = 30 - totalCorrect.value
  if (remaining <= 0) return '即将解锁...'
  return '答对' + remaining + '道题解锁'
})

// 地理探索图谱：答对30道解锁（升级前已解锁的按持久化标记保留）
const isGeoUnlocked = computed(() => {
  return !!unlockFlags.value.geo || totalCorrect.value >= 30
})

const geoUnlockHint = computed(() => {
  var remaining = 30 - totalCorrect.value
  if (remaining <= 0) return '即将解锁...'
  return '答对' + remaining + '道题解锁'
})

// ===== 智能推荐：1-3 条可直接执行的「下一步」 =====
// 候选来自已有能力：到期复习、薄弱点重练、错题本、未通关关卡、久未练习的学科。
const recommendFeedback = ref(readRecommendFeedback())

const recommendations = computed(() => buildHomeRecommendations(store, {
  today: store.getTodayStr(),
  totalCorrect: totalCorrect.value,
  reviewStats: reviewStats.value,
  feedback: recommendFeedback.value
}))

// 只记录「当天第一名」用于次日降权；今天记录不参与今天排序，避免自激
watch(recommendations, (list) => {
  markRecommendShown(list, store.getTodayStr())
}, { immediate: true })

function openRecommendLevel(target) {
  if (!target) return
  uni.navigateTo({
    url: '/packageQuiz/adventure-map/adventure-map?subject=' + target.subject
      + '&volume=' + target.volume
      + '&chapter=' + encodeURIComponent(target.chapterTag)
      + '&levelId=' + target.levelId,
    fail: () => uni.showToast({ title: '暂时无法打开关卡', icon: 'none' })
  })
}

function handleRecommendClick(item) {
  if (!item || !item.action) return
  markRecommendClicked(item.key)
  recommendFeedback.value = readRecommendFeedback()
  const action = item.action
  if (action.type === 'review') {
    handleReview()
    return
  }
  if (action.type === 'weak') {
    store.resetGame()
    uni.navigateTo({
      url: '/packageQuiz/game/game?mode=weak&subject=' + encodeURIComponent(action.subject)
        + '&kp=' + encodeURIComponent(action.kp) + '&limit=10',
      fail: () => uni.showToast({ title: '暂时无法打开练习', icon: 'none' })
    })
    return
  }
  if (action.type === 'wrong') {
    store.resetGame()
    uni.navigateTo({
      url: '/packageQuiz/game/game?mode=wrong&limit=10',
      fail: () => uni.showToast({ title: '暂时无法打开错题练习', icon: 'none' })
    })
    return
  }
  if (action.type === 'volume-select') {
    uni.navigateTo({ url: '/packageQuiz/volume-select/volume-select' })
    return
  }
  if (action.type === 'level') openRecommendLevel(action.target)
}

// ===== 模块点击处理 =====
function handleModuleClick(module) {
  switch (module) {
    case 'adventure':
      // 试用门禁统一在 game.vue 局内判一次，入口不再重复弹窗
      uni.navigateTo({ url: '/packageQuiz/volume-select/volume-select' })
      break
    case 'timeline':
      if (!isTimelineUnlocked.value) {
        showLockTip(timelineUnlockHint.value)
        return
      }
      uni.navigateTo({ url: '/pages/timeline/timeline' })
      break
    case 'geo':
      if (!isGeoUnlocked.value) {
        showLockTip(geoUnlockHint.value)
        return
      }
      uni.navigateTo({ url: '/pages/geo-explore/geo-explore' })
      break
  }
}

function showLockTip(hint) {
  uni.showToast({ title: hint || '模块未解锁', icon: 'none', duration: 2000 })
}

// ===== 生命周期 =====
onMounted(async () => {
  try {
    loadError.value = false
    // 首屏三块数据都来自本地存档与题库索引：任一读取抛错就进错误空态，
    // 而不是照常渲染出半截页面（原来 try 里没有任何真实读取，错误态永远不可达）
    refreshDailyState()
    refreshPlan()
    refreshSprintBest()
  } catch (e) {
    console.error('加载失败:', e)
    loadError.value = true
  } finally {
    isReady.value = true
  }
})
</script>

<style lang="scss" scoped>
.home {
  min-height: calc(100 * var(--vh1));
  background: $c-page;
  padding: 0 $spr-32 $spr-64;
  overflow-x: hidden;
}

/* 加载中 */
.loading-screen {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: $c-page;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  gap: $spr-16;
}
.loading-icon { font-size: $fsr-64; animation: bounce 1s ease infinite; }
.loading-text { font-size: $fsr-28; color: $c-brand-ink; font-weight: bold; }
@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-$spr-16); }
}

/* 错误提示 */
.error-screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: calc(100 * var(--vh1));
  padding: $spr-32;
}

.error-screen .empty-state-card {
  width: 100%;
}

/* ===== 1. 顶部区域（压缩：小头像、单行信息、细经验条） ===== */
.top-section { padding-top: $spr-8; margin-bottom: 0; }

.user-header {
  display: flex;
  align-items: center;
  background: $c-surface;
  border-radius: $r-lg;
  padding: 12rpx $spr-24;
  margin-bottom: 4rpx;
  box-shadow: $shadow-token;
}

/* 等级头像框：8 档纯 CSS 外环，未到 Lv4 不加档位 class */
.avatar-frame {
  flex-shrink: 0;
  display: inline-flex;
  padding: 3rpx;
  margin-right: $spr-16;
  border: 3rpx solid transparent;
  border-radius: 50%;
  box-sizing: border-box;
}
.avatar-frame .avatar { margin-right: 0; }
.avatar-frame.frame-bronze { border-color: #c68642; }
.avatar-frame.frame-silver { border-color: #c9d3e0; }
.avatar-frame.frame-star { border-color: #8fa6ff; box-shadow: 0 0 8rpx rgba(143, 166, 255, 0.55); }
.avatar-frame.frame-gold { border-color: #f2c14e; box-shadow: 0 0 10rpx rgba(242, 193, 78, 0.55); }
.avatar-frame.frame-scroll { border-color: #b98b5e; border-style: double; border-width: 5rpx; }
.avatar-frame.frame-glow { border-color: #6fd9c8; box-shadow: 0 0 12rpx rgba(111, 217, 200, 0.6); }
.avatar-frame.frame-orbit { border-color: #9b7bff; box-shadow: 0 0 14rpx rgba(155, 123, 255, 0.65); }
.avatar-frame.frame-crown { border-color: #ffcf5c; box-shadow: 0 0 16rpx rgba(255, 207, 92, 0.8); }

.avatar {
  position: relative;
  flex-shrink: 0;
  width: 64rpx;
  height: 64rpx;
  margin-right: $spr-16;
  border-radius: 50%;
  background: $c-brand-soft;
  overflow: hidden;
}

.avatar-head {
  position: absolute;
  top: 12rpx;
  left: 50%;
  width: 22rpx;
  height: 22rpx;
  margin-left: -11rpx;
  border-radius: 50%;
  background: $c-brand;
}

.avatar-body {
  position: absolute;
  bottom: 8rpx;
  left: 50%;
  width: 40rpx;
  height: 22rpx;
  margin-left: -20rpx;
  border-radius: 20rpx 20rpx 4rpx 4rpx;
  background: $c-brand;
}

.user-info { flex: 1; min-width: 0; }
.nickname { font-size: $fsr-28; line-height: 1.25; font-weight: bold; color: $c-gray-900; }
.level { font-size: 24rpx; line-height: 1.25; color: $c-gray-500; margin-top: 2rpx; }

.resources { display: flex; align-items: center; }
.resource-item {
  display: flex;
  align-items: baseline;
  gap: 4rpx;
  color: $c-gold-ink;
}
.resource-icon { width: 28rpx; height: 28rpx; align-self: center; }
/* 大数字 + 小单位 */
.resource-num {
  font-size: $fsr-40;
  line-height: 1.1;
  font-weight: bold;
  color: $c-ink;
  font-variant-numeric: tabular-nums;
}
.resource-unit {
  font-size: 24rpx;
  line-height: 1.2;
  font-weight: normal;
  color: $c-ink-3;
}

.exp-row { display: flex; align-items: center; gap: 12rpx; }
.exp-bar {
  position: relative;
  flex: 1;
  height: 24rpx;
  background: $c-track-warm;
  border-radius: $rr-pill;
  overflow: hidden;
}
.exp-progress {
  height: 100%;
  background: $grad-brand;
  border-radius: $rr-pill;
  transition: width $motion-slow ease;
}
.exp-text {
  flex-shrink: 0;
  font-size: 24rpx;
  color: $c-gray-600;
  font-weight: bold;
  white-space: nowrap;
}

/* ===== 学习伙伴横幅：断签提醒 / 连续天数 ===== */
.companion-banner {
  display: flex;
  align-items: center;
  gap: $spr-16;
  padding: $spr-24;
  margin-bottom: 12rpx;
  border-radius: $r-lg;
  background: $c-surface;
  box-shadow: $shadow-token;
}
.companion-banner.is-broken {
  background: $c-warning-bg;
}
.companion-banner-img {
  width: 36px;
  height: 52px;
  flex-shrink: 0;
  animation: companion-breathe 3s ease-in-out infinite;
}
.companion-banner-img.is-poked {
  animation: companion-poke 420ms ease-out;
}
.companion-banner-meta {
  display: flex;
  align-items: center;
  gap: $spr-16;
  margin-top: $spr-8;
}
.companion-level-dots {
  font-size: $fsr-24;
  letter-spacing: 2rpx;
  color: $c-brand-ink;
}
.companion-week {
  display: flex;
  align-items: center;
  gap: 6rpx;
}
.companion-week-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  background: $c-gray-200;
}
.companion-week-dot.on {
  background: $c-brand;
}
@keyframes companion-breathe {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.05);
  }
}
@keyframes companion-poke {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  40% {
    transform: translateY(-8rpx) scale(1.12);
  }
  70% {
    transform: translateY(0) scale(0.98);
  }
}
.companion-banner-body {
  display: flex;
  flex-direction: column;
  gap: $spr-8;
  flex: 1;
  min-width: 0;
}
.companion-banner-title {
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-gray-900;
}
.companion-banner-desc {
  font-size: $fsr-24;
  color: $c-gray-500;
}
.companion-banner-action {
  font-size: $fsr-24;
  font-weight: bold;
  color: $c-brand-ink;
  flex-shrink: 0;
}

/* 系统开启减少动效：头像与点击反馈直接呈现终态 */
@media (prefers-reduced-motion: reduce) {
  .companion-banner-img,
  .companion-banner-img.is-poked {
    animation: none !important;
  }
}

/* ===== 首屏主行动按钮（44px，由 52px 压缩） ===== */
.continue-cta {
  height: $btnr-md;
  border-radius: $r-card;
  background: $c-brand;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12rpx;
  box-shadow: $shadow-token;
  transition: background $motion-fast ease;
}
.continue-cta:active { background: $c-brand-pressed; }

/* 我的收藏（H01）：学习伙伴 + 知识图鉴双入口横排，替代两张纵向大卡 */
.collect-block { margin-bottom: 8rpx; }
.collect-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 2px;
  padding: 0 4rpx;
}
.collect-head-title { font-size: 13px; line-height: 18px; font-weight: bold; color: $c-gray-900; }
.collect-head-sub { font-size: 11px; line-height: 16px; color: #6B7280; }
.collect-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.collect-entry {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 64px;
  box-sizing: border-box;
  padding: 8px 10px;
  border-radius: $r-lg;
  background: $c-surface;
  box-shadow: $shadow-token;
}
/* H03：伙伴入口用品牌浅紫，图鉴保留浅黄语义；标题/描述统一中性色 */
.collect-entry-partner { background: #EEF0FF; }
.collect-entry-atlas { background: #FFF7E6; }
.collect-entry-arrow { flex: none; margin-left: 2px; font-size: 16px; line-height: 1; color: #8A909C; }
.collect-entry-icon {
  width: 32px;
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.collect-atlas-icon { width: 24px; height: 24px; color: #B4762A; }
.collect-entry-body { flex: 1; min-width: 0; }
.collect-entry-title {
  display: block;
  font-size: 16px;
  line-height: 22px;
  font-weight: bold;
  color: #2F3238;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.collect-entry-desc {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  line-height: 17px;
  color: #616875;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.continue-cta-text {
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-white;
  white-space: nowrap;
}

/* ===== 今日任务：一条紧凑进度条；H02 字号≥12/11px、允许状态换两行、完成态保持对比度 ===== */
.four-card {
  margin-bottom: 12rpx;
  padding: 12rpx 12rpx 10rpx;
  border-radius: $r-card;
  background: $c-gray-50;
  box-shadow: none;
}
.four-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4rpx;
}
.four-title { font-size: 12px; line-height: 17px; font-weight: 600; color: #5F6368; }
.four-progress { font-size: 12px; line-height: 17px; font-weight: 600; color: #5F6368; font-variant-numeric: tabular-nums; }
.four-progress.all { color: #6B7280; font-weight: 600; }
.four-grid { display: flex; flex-wrap: nowrap; align-items: stretch; }
.four-item {
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
  padding: 6rpx 8rpx;
  border-radius: $r-sm;
  background: transparent;
  border: none;
  transition: background $motion-fast ease;
}
.four-item + .four-item { border-left: 1rpx solid $c-gray-200; }
.four-item.done { background: transparent; }
.four-top { display: flex; align-items: center; gap: 2rpx; min-width: 0; }
.four-icon { font-size: 12px; line-height: 1.2; }
.four-name { font-size: 12px; line-height: 17px; font-weight: 600; color: $c-gray-900; white-space: nowrap; }
.four-gear { margin-left: auto; padding: 0 2rpx; font-size: 12px; line-height: 1.2; color: $c-gray-500; }
.four-gear + .four-check { margin-left: 2rpx; }
.four-check { margin-left: auto; font-size: 12px; line-height: 17px; color: $c-gray-400; }
.four-check.on { color: $c-success-text; font-weight: bold; }
.four-status {
  display: block;
  margin-top: 2rpx;
  font-size: 11px;
  line-height: 15px;
  color: #5F6368;
  white-space: normal;
  overflow: visible;
  text-overflow: clip;
  word-break: break-word;
}
.four-status.done { color: #6B7280; }
.four-status-short { display: none; }
/* QA-B14-03：375 档「闯关」缩短为“差N关”并加宽内容区，保持单行；430 维持原状 */
@media screen and (max-width: 400px) {
  .four-item { padding-left: 6rpx; padding-right: 6rpx; }
  .four-status { white-space: nowrap; }
  .four-status-full { display: none; }
  .four-status-short { display: inline; }
}
/* 4/4 时只收敛底色，不再整体降透明度，保证完成态对比度 ≥4.5:1 */
.four-card.all { background: transparent; padding-top: 4rpx; padding-bottom: 0; }
.four-card.all .four-item { opacity: 1; }
.four-card.all .four-check.on { color: #6B7280; }

/* ===== 3. 宫格功能区（横向紧凑卡，2×2 首屏完整） ===== */
.grid-section { margin-bottom: 16rpx; }

.grid-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12rpx;
  margin-bottom: 12rpx;
}
.grid-row:last-child { margin-bottom: 0; }

.grid-item {
  border-radius: $r-card;
  padding: $spr-16;
  text-align: left;
  min-height: 112rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  background: $c-surface;
  box-shadow: $shadow-token;
  position: relative;
  overflow: hidden;
}

/* 锁定状态：退到卡内块层级，红色只留答错 */
.grid-item.locked {
  background: $c-surface-2;
  box-shadow: none;
}

.grid-icon { font-size: 40rpx; line-height: 1.2; margin-right: $spr-16; flex-shrink: 0; }
.grid-body { flex: 1; min-width: 0; }
.grid-title { font-size: 26rpx; line-height: 1.3; font-weight: bold; color: $c-gray-900; display: block; }
.grid-desc { font-size: 24rpx; line-height: 1.3; color: $c-gray-500; display: block; margin-top: 4rpx; }

/* 智能推荐：卡内 1-3 条可直达的下一步，标题弱化、高度与其它宫格接近 */
.grid-item-recommend {
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  padding: 10rpx $spr-16 8rpx;
}
.rec-head { display: flex; align-items: center; gap: 6rpx; margin-bottom: 2rpx; }
.rec-icon { font-size: 24rpx; line-height: 1.2; }
.rec-title { font-size: 12px; line-height: 1.2; color: #5F6368; font-weight: 600; }
.rec-list { display: flex; flex-direction: column; }
.rec-row {
  display: flex;
  align-items: center;
  gap: 6rpx;
  min-height: 48rpx;
  padding: 0 2rpx;
}
.rec-row-icon { font-size: 24rpx; line-height: 1.2; flex-shrink: 0; }
.rec-row-label {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  line-height: 1.25;
  color: $c-gray-600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rec-row.primary .rec-row-label { color: $c-brand-ink; font-weight: 600; }
.rec-row-arrow { font-size: 26rpx; line-height: 1.2; color: $c-gray-300; flex-shrink: 0; }

/* H04：锁定态改为「左上原标题 + 下方解锁原因」，去掉覆盖整卡的白遮罩，避免重影 */
.grid-item.locked .grid-title { color: #6B7280; }
.grid-lock-hint {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  color: #6B7280;
  font-size: 12px;
  line-height: 16px;
  min-width: 0;
}
.grid-lock-icon {
  width: 14px;
  height: 14px;
  flex: none;
  color: #6B7280;
}
.grid-lock-text {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ===== 每日任务：每日一题 / 抢答赛 / 周常 合并组 ===== */
.task-group {
  margin-bottom: $spr-24;
  padding-bottom: $spr-8;
  background: $c-surface;
  border-radius: $r-lg;
  box-shadow: $shadow-token;
  overflow: hidden;
}

.task-group-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: $spr-16 $spr-24 $spr-8;
}
.task-group-title { font-size: $fsr-28; font-weight: bold; color: $c-ink; }
.task-group-sub { font-size: 24rpx; color: $c-ink-3; }

.task-item {
  display: flex;
  align-items: center;
  gap: $spr-16;
  margin: 0 $spr-16 $spr-8;
  padding: 12rpx $spr-24;
  background: $c-surface-2;
  border-radius: $r-card;
}
.task-item:last-child { margin-bottom: 0; }
/* 每日一题卡：主行 + 到期复习第二行（仅到期数 > 0 时出现）
   卡内两处行距 12rpx/6rpx 收到 0，卡内上留白 12rpx→6rpx，共腾出 12px，
   把复习行整体抬到 tabbar 上沿之上；行高、字号、其它卡片不动 */
.task-item-daily { flex-direction: column; align-items: stretch; gap: 0; padding-top: 6rpx; }
.task-main { display: flex; align-items: center; gap: $spr-16; }
.review-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 88rpx;
  box-sizing: border-box;
  margin-top: 0;
  padding-top: 6rpx;
  border-top: 1rpx solid $c-line;
}
.review-entry-text { font-size: 24rpx; line-height: 1.3; color: $c-ink-2; }
.review-entry-action { font-size: 24rpx; line-height: 1.3; color: $c-brand-ink; font-weight: bold; }
/* 今日计划：三格视觉 20px，热区 44px；热区=元素盒，不用负偏移外扩；紧贴主行，不留空行 */
.plan-strip { display: flex; align-items: center; gap: 12rpx; height: 88rpx; margin-top: 0; }
.plan-cell {
  position: relative;
  z-index: 0;
  display: flex;
  align-items: center;
  height: 88rpx;
  padding: 0 16rpx;
  font-size: 24rpx;
  color: $c-ink-4;
}
/* 视觉胶囊画在 ::before 上，上下各留 12px 透明带仍属于本格热区 */
.plan-cell::before {
  content: '';
  position: absolute;
  z-index: -1;
  left: 0;
  right: 0;
  top: 12px;
  bottom: 12px;
  border: 1rpx solid $c-line;
  border-radius: $r-sm;
  background: var(--c-surface);
}
.plan-cell.on { color: var(--c-success-text); }
.plan-cell.on::before { border-color: var(--c-success); background: var(--c-success-bg); }
.plan-mark { margin-right: 6rpx; font-size: 24rpx; }
.plan-streak { margin-left: auto; font-size: 24rpx; color: var(--c-warning-text); }
.task-icon { font-size: $fsr-36; line-height: 1.2; color: $c-brand-ink; flex-shrink: 0; }
.task-body { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.task-title { font-size: $fsr-28; line-height: 1.3; font-weight: bold; color: $c-ink; }
.task-desc { font-size: 24rpx; line-height: 1.3; color: $c-ink-3; margin-top: 4rpx; }
.task-meta { font-size: 24rpx; line-height: 1.3; color: $c-ink-4; margin-top: 4rpx; }
.task-right { display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; }
.task-progress { font-size: $fsr-28; font-weight: bold; color: $c-brand-ink; }
.task-action {
  margin-top: $spr-8;
  font-size: 24rpx;
  color: $c-white;
  background: $c-brand;
  border-radius: $rr-pill;
  padding: 4rpx $spr-24;
  white-space: nowrap;
}
.task-item.done .task-progress { color: $c-success-text; }
.task-item.done .task-action { background: $c-success; }

/* ===== 成就墙：二级入口，单行文本链 ===== */
.secondary-row {
  display: flex;
  align-items: center;
  gap: $spr-8;
  min-height: 88rpx;
  box-sizing: border-box;
  margin-bottom: $spr-24;
  padding: 12rpx $spr-24;
  background: $c-surface;
  border-radius: $r-card;
  box-shadow: $shadow-token;
}
.secondary-icon { font-size: $fsr-24; line-height: 1.2; }
.secondary-title { font-size: 24rpx; color: $c-ink-2; font-weight: 500; }
.secondary-desc { flex: 1; font-size: 24rpx; color: $c-ink-3; }
.secondary-arrow { font-size: $fsr-32; line-height: 1; color: $c-ink-4; }

/* ===== 底部统计样式已随模板移除 ===== */

/* ===== 暂无可推荐关卡浮层 ===== */
.recommend-empty-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 40rpx;
}

.recommend-empty-panel {
  width: 100%;
  max-width: 640rpx;
  background: var(--c-surface);
  border-radius: $r-sheet;
  overflow: hidden;
}

/* ===== 典藏主题皮肤：只加氛围底纹与卡片描边，不改字号/文字颜色 ===== */
.skin-ink {
  background-image: linear-gradient(180deg, rgba(46, 58, 112, 0.18), rgba(46, 58, 112, 0) 460rpx);
}
.skin-ink .user-header,
.skin-ink .collect-entry,
.skin-ink .grid-item,
.skin-ink .task-item,
.skin-ink .secondary-entry {
  border: 1rpx solid rgba(90, 103, 216, 0.55);
}
.skin-mist {
  background-image: linear-gradient(180deg, rgba(66, 128, 120, 0.16), rgba(66, 128, 120, 0) 460rpx);
}
.skin-mist .user-header,
.skin-mist .collect-entry,
.skin-mist .grid-item,
.skin-mist .task-item,
.skin-mist .secondary-entry {
  border: 1rpx solid rgba(93, 143, 136, 0.55);
}
.skin-bamboo {
  background-image: linear-gradient(180deg, rgba(120, 138, 74, 0.16), rgba(120, 138, 74, 0) 460rpx);
}
.skin-bamboo .user-header,
.skin-bamboo .collect-entry,
.skin-bamboo .grid-item,
.skin-bamboo .task-item,
.skin-bamboo .secondary-entry {
  border: 1rpx solid rgba(124, 143, 82, 0.55);
}
.skin-star {
  background-image: linear-gradient(180deg, rgba(84, 70, 150, 0.18), rgba(84, 70, 150, 0) 460rpx);
}
.skin-star .user-header,
.skin-star .collect-entry,
.skin-star .grid-item,
.skin-star .task-item,
.skin-star .secondary-entry {
  border: 1rpx solid rgba(140, 120, 220, 0.6);
}

/* ===== 平板 / 宽屏：限宽后按屏高收敛，首屏一屏放下 ===== */
@media screen and (min-width: 600px) and (orientation: portrait), screen and (min-width: 901px) {
  .home {
    /* 扣掉原生底栏与安全区，避免底栏占位把页面多顶出一屏 */
    min-height: calc(calc(100 * var(--vh1)) - var(--tab-bar-height, 50px) - env(safe-area-inset-bottom));
    padding-bottom: 32rpx;
  }
  .top-section { padding-top: 4rpx; margin-bottom: 4rpx; }
  .user-header { margin-bottom: 4rpx; }
  .companion-banner { padding: 16rpx 24rpx; margin-bottom: 8rpx; }
  .continue-cta { height: 72rpx; margin-bottom: 8rpx; }
  .collect-block { margin-bottom: 8rpx; }
  .collect-entry { min-height: 52px; padding: 6rpx 12rpx; }
  .grid-section { margin-bottom: 12rpx; }
  .grid-row { gap: 8rpx; margin-bottom: 8rpx; }
  .grid-item { min-height: 100rpx; padding: 8rpx 16rpx; }
  .task-group { margin-bottom: 8rpx; }
  .task-group-head { padding: 8rpx 24rpx 4rpx; }
  .task-item { margin-bottom: 4rpx; padding: 8rpx 24rpx; }
  .secondary-row { min-height: 72rpx; margin-bottom: 8rpx; }
}
</style>
