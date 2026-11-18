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
            <view class="backup-entry" @tap="openBackupSheet">
              <text class="backup-entry-icon">💾</text>
              <text class="backup-entry-text">备份</text>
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
          <PartnerAvatar :w="36" :h="52" view="head" :mood="20" round />
        </view>
        <view class="companion-banner-body">
          <text class="companion-banner-title">昨天没等到你</text>
          <text class="companion-banner-desc">{{ pokeText || '伙伴在门口等了一天，今天补上吧' }}</text>
        </view>
        <text class="companion-banner-action">去答题</text>
      </view>
      <view v-else-if="showStreakStrip" class="companion-banner is-streak">
        <view class="companion-banner-img" :class="{ 'is-poked': poked }" @tap.stop="pokeCompanion">
          <PartnerAvatar :w="36" :h="52" view="head" :mood="userStore.companionMood.value" round />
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

      <!-- 备份提醒：超过一个月没备份时，首屏直接给出丢档风险与入口 -->
      <view v-if="backupOverdue" class="backup-banner" @tap="openBackupSheet">
        <text class="backup-banner-icon">💾</text>
        <view class="backup-banner-body">
          <text class="backup-banner-title">该备份了</text>
          <text class="backup-banner-desc">{{ backupOverdueText }}，换机/清缓存会丢档</text>
        </view>
        <text class="backup-banner-action">去备份</text>
      </view>

      <!-- 首屏主行动：继续最近未通关的课 -->
      <view class="continue-cta" @tap="handleContinue">
        <text class="continue-cta-text">{{ continueLabel }}</text>
      </view>

      <!-- 知识图鉴：收集与复习的固定入口，首页首屏可见 -->
      <view class="atlas-entry" @tap="openAtlas">
        <text class="atlas-entry-icon">🎴</text>
        <view class="atlas-entry-body">
          <text class="atlas-entry-title">知识图鉴</text>
          <text class="atlas-entry-desc">已收录 {{ atlasOwnedCount }}/{{ ATLAS_TOTAL }} 张 · 通关第 3 关得卡，点开复习考点</text>
        </view>
        <text class="atlas-entry-arrow">›</text>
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
          <view class="grid-item grid-item-recommend" :class="{ locked: !isRecommendUnlocked }" @tap="handleModuleClick('recommend')">
            <text class="grid-icon">🤖</text>
            <view class="grid-body">
              <text class="grid-title">智能推荐</text>
              <text class="grid-desc" v-if="isRecommendUnlocked">{{ recommendDescText }}</text>
            </view>
            <!-- 锁定遮罩 -->
            <view v-if="!isRecommendUnlocked" class="lock-overlay">
              <view class="app-icon icon-lock lock-icon"></view>
              <text class="lock-hint">{{ recommendUnlockHint }}</text>
            </view>
          </view>
        </view>
        <!-- 第二行：历史时间轴 + 地理探索 -->
        <view class="grid-row">
          <view class="grid-item grid-item-timeline" :class="{ locked: !isTimelineUnlocked }" @tap="handleModuleClick('timeline')">
            <text class="grid-icon">📅</text>
            <view class="grid-body">
              <text class="grid-title">历史时间轴</text>
            </view>
            <!-- 锁定遮罩 -->
            <view v-if="!isTimelineUnlocked" class="lock-overlay">
              <view class="app-icon icon-lock lock-icon"></view>
              <text class="lock-hint">{{ timelineUnlockHint }}</text>
            </view>
          </view>
          <view class="grid-item grid-item-geo" :class="{ locked: !isGeoUnlocked }" @tap="handleModuleClick('geo')">
            <text class="grid-icon">🌍</text>
            <view class="grid-body">
              <text class="grid-title">地理探索图谱</text>
            </view>
            <!-- 锁定遮罩 -->
            <view v-if="!isGeoUnlocked" class="lock-overlay">
              <view class="app-icon icon-lock lock-icon"></view>
              <text class="lock-hint">{{ geoUnlockHint }}</text>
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
              <text>{{ planState.reviewDue > 0 ? '复习' : '无到期' }}</text>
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
          <view v-if="reviewDueCount > 0" class="review-entry" @tap.stop="handleReview">
            <text class="review-entry-text">🔁 今日复习 {{ reviewDueCount }} 题</text>
            <text class="review-entry-action">去复习 ›</text>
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

      <!-- 暂无可推荐关卡：沿用推荐入口的空态提示，改为带插画的浮层 -->
      <view v-if="recommendEmptyVisible" class="recommend-empty-mask" @tap="closeRecommendEmpty">
        <view class="recommend-empty-panel" @tap.stop>
          <EmptyState
            image="/static/art/empty/no-recommend.webp"
            title="暂无可推荐关卡"
            desc="当前没有可定位的关次，先去探险模式完成一关吧"
            action-text="去探险"
            @action="goAdventureFromEmpty"
          />
        </view>
      </view>

    </template>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { streakState } from '../../utils/companion'
import PartnerAvatar from '../../components/PartnerAvatar.vue'
import UserAvatar from '../../components/UserAvatar.vue'
import { pickCompanionLine } from '../../utils/companionLines'
import EmptyState from '../../components/EmptyState.vue'
import { getSubjectLabel } from '../../utils/volumeTitle'
import { resolveLevelTitle, getLevelFrame, isMaxLevel } from '../../utils/levelIdentity'
import { THEME_CLASS } from '../../utils/shop'
import { getDailyQuizState, getDailyComposition, DAILY_QUIZ_TOTAL } from '../../utils/dailyQuiz'
import { getLocalDateKey } from '../../utils/localDate'
import { getDueReviewCount } from '../../utils/reviewQueue'
import { refreshDailyPlan } from '../../utils/dailyPlan'
import { buildWeeklyList, WEEKLY_TOTAL_COINS } from '../../utils/weeklyTasks'
import { achievements as achievementList } from '../../utils/achievements'
import { dataManager, getBackupReminderInfo } from '../../utils/dataManager'
import { getUnifiedAnswerTotals } from '../../utils/metrics'
import { getSyncState, onSyncStateChange } from '../../utils/cloudSync'
import { normalizeSprintBest } from '../../utils/sprintQuiz'
import { readSprintVolume, sprintVolumeKey, sprintVolumeLabel as getSprintVolumeLabel } from '../../utils/sprintVolume'
import { recommendNextLevel } from '../../utils/smartAnalysis'
import { useNavBar } from '../../composables/useNavBar'
import { ATLAS_TOTAL } from '../../utils/knowledgeAtlas'
import { unlockCardsFromProgress, countOwnedCards } from '../../utils/cardUnlock'
import { requireLearningAccess } from '../../utils/trial'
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

const isReady = ref(false)
const loadError = ref(false)

// ===== 本地备份：首屏常驻入口 + 一个月未备份提醒 =====
const BACKUP_REMIND_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000
const backupReminder = ref(getBackupReminderInfo())

function refreshBackupReminder() {
  backupReminder.value = getBackupReminderInfo()
}

const backupOverdue = computed(() => {
  const info = backupReminder.value
  const base = info.lastBackupAt || info.createdAt
  return !!base && Date.now() - base >= BACKUP_REMIND_INTERVAL_MS
})

const backupOverdueText = computed(() => {
  const at = backupReminder.value.lastBackupAt
  if (!at) return '还没有备份过'
  const days = Math.max(1, Math.floor((Date.now() - at) / 86400000))
  return `上次备份 ${days} 天前`
})

function runHomeExport() {
  let result
  try {
    result = dataManager.exportToFile()
  } catch (e) {
    result = { success: false, error: e && e.message ? e.message : '未知错误' }
  }
  if (result.success) {
    refreshBackupReminder()
    uni.showModal({
      title: '备份成功',
      content: `已保存：${result.fileName || result.filePath}\n换机、清缓存或卸载前请保留这个文件。`,
      showCancel: false
    })
    return
  }
  uni.showModal({
    title: '备份失败',
    content: `${result.error || '未知错误'}\n可以检查存储空间后重试。`,
    confirmText: '重试',
    cancelText: '取消',
    success: (res) => {
      if (res.confirm) runHomeExport()
    }
  })
}

function openBackupSheet() {
  uni.showActionSheet({
    itemList: ['导出本地备份', '去个人页管理备份'],
    success: (res) => {
      if (res.tapIndex === 0) runHomeExport()
      else uni.switchTab({ url: '/pages/profile/profile' })
    }
  })
}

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

// 间隔重复：只读本地队列，有到期题时在每日一题卡内显示第二行
const reviewDueCount = computed(() => getDueReviewCount(store.reviewQueue, store.getTodayStr()))

function handleReview() {
  uni.navigateTo({ url: '/packageQuiz/game/game?mode=review' })
}

// ===== 每日计划：三格 =====
const planState = ref({ review: false, level: false, card: false, done: 0, all: false, reviewDue: 0, unlockedCards: 0 })
function refreshPlan() {
  planState.value = refreshDailyPlan()
}
function handlePlanCell(kind) {
  if (kind === 'review') {
    if (reviewDueCount.value > 0) handleReview()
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
  refreshBackupReminder()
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
  // 回到前台可能已跨周：先归一当前周键，再重算周常摘要
  store.refreshWeekly()
  weeklyTick.value++
  // 回到首页时补判一次：云端恢复/登录可能发生在别的页面
  refreshUnlockFlags()
  // 首页卡片数按通关进度对齐，避免老存档/跨页进入时显示 0
  unlockCardsFromProgress(store, userStore)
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
      m.setBgmScene('calm')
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

// ===== 首屏主行动：与智能推荐共用「下一未通关」口径 =====
const recommendTarget = computed(() => recommendNextLevel(store))
const continueTarget = recommendTarget

const continueLabel = computed(() => {
  const t = continueTarget.value
  if (!t) return '开始第 1 课'
  if (t.reason === 'all-clear') return '全部通关 · 复习第 1 课'
  const prefix = t.subject === 'history' ? '' : getSubjectLabel(t.subject)
  return '继续' + prefix + t.chapterTag
})

function handleContinue() {
  // 试用门禁统一在 game.vue 局内判一次，入口不再重复弹窗
  const t = continueTarget.value
  const url = '/packageQuiz/adventure-map/adventure-map?subject=' + (t ? t.subject : 'history')
    + '&volume=' + (t ? t.volume : 'upper')
    + '&chapter=' + encodeURIComponent(t ? t.chapterTag : '第1课')
    + '&levelId=' + (t ? t.levelId : '1-1')
  uni.navigateTo({
    url: url,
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
// 本次启动已完成的同步基线：只有同步时间前进，才说明这一启动真正拉过云端
const syncBaseline = Number(getSyncState().lastSyncAt) || 0
let syncSeen = false
// 定稿时对应的账号，用于识别登录/换号后需要重新定稿
let unlockAccount = unlockFlags.value.account || ''

function currentSyncAccount() {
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
  const synced = syncSeen || (Number(getSyncState().lastSyncAt) || 0) > syncBaseline
  // 数据到位才定稿：本地有答题数、本次同步过、或本机根本没有待恢复的会话
  if (answered > 0 || synced || (!account && !hasPendingSession())) {
    flags.settled = true
    flags.account = account
    flags.at = Date.now()
    unlockAccount = account
    changed = true
  }
  if (changed) persistUnlockFlags()
}

refreshUnlockFlags()
const offSyncWatch = onSyncStateChange((state) => {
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

// 智能推荐：答对10道解锁（升级前已解锁的按持久化标记保留）
const isRecommendUnlocked = computed(() => {
  return !!unlockFlags.value.recommend || totalCorrect.value >= 10
})

const recommendUnlockHint = computed(() => {
  var remaining = 10 - totalCorrect.value
  if (remaining <= 0) return '即将解锁...'
  return '答对' + remaining + '道题解锁'
})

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

// ===== 智能推荐 =====
// 推荐结果落到册、课、关三级；无可用目标时返回 null，由卡片显示空态
const recommendEmptyVisible = ref(false)

const recommendDescText = computed(() => {
  return recommendTarget.value ? recommendTarget.value.desc : '暂无可推荐关卡'
})

function closeRecommendEmpty() {
  recommendEmptyVisible.value = false
}

function goAdventureFromEmpty() {
  recommendEmptyVisible.value = false
  uni.navigateTo({ url: '/packageQuiz/volume-select/volume-select' })
}

// ===== 模块点击处理 =====
function handleModuleClick(module) {
  switch (module) {
    case 'adventure':
      // 试用门禁统一在 game.vue 局内判一次，入口不再重复弹窗
      uni.navigateTo({ url: '/packageQuiz/volume-select/volume-select' })
      break
    case 'recommend': {
      if (!isRecommendUnlocked.value) {
        showLockTip(recommendUnlockHint.value)
        return
      }
      const target = recommendTarget.value
      if (!target) {
        recommendEmptyVisible.value = true
        return
      }
      // 复用现有 volume / chapter / levelId 参数，直达地图并进入该关
      uni.navigateTo({
        url: '/packageQuiz/adventure-map/adventure-map?subject=' + target.subject
          + '&volume=' + target.volume
          + '&chapter=' + encodeURIComponent(target.chapterTag)
          + '&levelId=' + target.levelId,
        fail: () => uni.showToast({ title: '暂时无法打开关卡', icon: 'none' })
      })
      break
    }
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
.top-section { padding-top: $spr-8; margin-bottom: $spr-8; }

.user-header {
  display: flex;
  align-items: center;
  background: $c-surface;
  border-radius: $rr-card;
  padding: 12rpx $spr-24;
  margin-bottom: $spr-8;
  box-shadow: $shadow-card;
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

.resources { display: flex; align-items: center; gap: 16rpx; }
.resource-item {
  display: flex;
  align-items: baseline;
  gap: 4rpx;
  color: $c-gold-ink;
}
.backup-entry {
  display: flex;
  align-items: center;
  gap: 4rpx;
  padding: 6rpx 14rpx;
  border-radius: 999rpx;
  background: rgba(90, 103, 216, 0.1);
}
.backup-entry-icon { font-size: 22rpx; line-height: 1; }
.backup-entry-text { font-size: 22rpx; line-height: 1; color: $c-brand; font-weight: 600; }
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
  margin-bottom: $spr-16;
  border-radius: $rr-card;
  background: $c-surface;
  box-shadow: $shadow-card;
}
.companion-banner.is-broken {
  background: $c-warning-bg;
}
.backup-banner {
  display: flex;
  align-items: center;
  gap: $spr-16;
  padding: $spr-24;
  margin-bottom: $spr-16;
  border-radius: $rr-card;
  background: rgba(90, 103, 216, 0.08);
  border: 1rpx solid rgba(90, 103, 216, 0.18);
}
.backup-banner-icon { font-size: 34rpx; line-height: 1; }
.backup-banner-body { flex: 1; min-width: 0; }
.backup-banner-title { display: block; font-size: $fsr-28; font-weight: 600; color: $c-ink; }
.backup-banner-desc { display: block; margin-top: 4rpx; font-size: 24rpx; line-height: 1.4; color: $c-ink-3; }
.backup-banner-action { flex-shrink: 0; font-size: 26rpx; font-weight: 600; color: $c-brand; }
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
  border-radius: $rr-card;
  background: $c-brand;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: $spr-16;
  box-shadow: $shadow-card;
  transition: background $motion-fast ease;
}
.continue-cta:active { background: $c-brand-pressed; }

/* 知识图鉴固定入口：与主按钮同宽，浅金底与普通宫格区分 */
.atlas-entry {
  display: flex;
  align-items: center;
  gap: $spr-16;
  padding: $spr-16 $spr-24;
  margin-bottom: $spr-16;
  border-radius: $rr-card;
  background: linear-gradient(135deg, var(--c-paper-1) 0%, var(--c-paper-4) 100%);
  box-shadow: $shadow-card;
}
.atlas-entry-icon { font-size: 40rpx; }
.atlas-entry-body { flex: 1; min-width: 0; }
.atlas-entry-title {
  display: block;
  font-size: $fsr-32;
  font-weight: bold;
  color: var(--c-paper-ink);
}
.atlas-entry-desc {
  display: block;
  margin-top: 6rpx;
  font-size: $fsr-24;
  color: var(--c-paper-ink-2);
}
.atlas-entry-arrow { font-size: 40rpx; color: var(--c-paper-arrow); }
.continue-cta-text {
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-white;
  white-space: nowrap;
}

/* ===== 3. 宫格功能区（横向紧凑卡，2×2 首屏完整） ===== */
.grid-section { margin-bottom: $spr-24; }

.grid-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: $spr-16;
  margin-bottom: $spr-16;
}
.grid-row:last-child { margin-bottom: 0; }

.grid-item {
  border-radius: $rr-card;
  padding: $spr-16;
  text-align: left;
  min-height: 120rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  background: $c-surface;
  box-shadow: $shadow-card;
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

/* 锁定遮罩 */
.lock-overlay {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  background: var(--c-lock-overlay);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: $spr-8;
  border-radius: $rr-24;
  z-index: 2;
  padding: 0 $spr-8;
}

.lock-icon {
  width: 36rpx;
  height: 36rpx;
  color: $c-gray-400;
}

.lock-hint {
  font-size: 24rpx;
  color: $c-gray-600;
  font-weight: 500;
  text-align: center;
  line-height: 1.3;
}

/* ===== 每日任务：每日一题 / 抢答赛 / 周常 合并组 ===== */
.task-group {
  margin-bottom: $spr-24;
  padding-bottom: $spr-8;
  background: $c-surface;
  border-radius: $rr-card;
  box-shadow: $shadow-card;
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
  border-radius: $rr-16;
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
  border-radius: 20rpx;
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
  border-radius: $rr-card;
  box-shadow: $shadow-card;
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
  border-radius: 24rpx;
  overflow: hidden;
}

/* ===== 典藏主题皮肤：只加氛围底纹与卡片描边，不改字号/文字颜色 ===== */
.skin-ink {
  background-image: linear-gradient(180deg, rgba(46, 58, 112, 0.18), rgba(46, 58, 112, 0) 460rpx);
}
.skin-ink .user-header,
.skin-ink .atlas-entry,
.skin-ink .grid-item,
.skin-ink .task-item,
.skin-ink .secondary-entry {
  border: 1rpx solid rgba(90, 103, 216, 0.55);
}
.skin-mist {
  background-image: linear-gradient(180deg, rgba(66, 128, 120, 0.16), rgba(66, 128, 120, 0) 460rpx);
}
.skin-mist .user-header,
.skin-mist .atlas-entry,
.skin-mist .grid-item,
.skin-mist .task-item,
.skin-mist .secondary-entry {
  border: 1rpx solid rgba(93, 143, 136, 0.55);
}
.skin-bamboo {
  background-image: linear-gradient(180deg, rgba(120, 138, 74, 0.16), rgba(120, 138, 74, 0) 460rpx);
}
.skin-bamboo .user-header,
.skin-bamboo .atlas-entry,
.skin-bamboo .grid-item,
.skin-bamboo .task-item,
.skin-bamboo .secondary-entry {
  border: 1rpx solid rgba(124, 143, 82, 0.55);
}
.skin-star {
  background-image: linear-gradient(180deg, rgba(84, 70, 150, 0.18), rgba(84, 70, 150, 0) 460rpx);
}
.skin-star .user-header,
.skin-star .atlas-entry,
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
  .atlas-entry { padding: 12rpx 24rpx; margin-bottom: 8rpx; }
  .grid-section { margin-bottom: 12rpx; }
  .grid-row { gap: 8rpx; margin-bottom: 8rpx; }
  .grid-item { min-height: 100rpx; padding: 8rpx 16rpx; }
  .task-group { margin-bottom: 8rpx; }
  .task-group-head { padding: 8rpx 24rpx 4rpx; }
  .task-item { margin-bottom: 4rpx; padding: 8rpx 24rpx; }
  .secondary-row { min-height: 72rpx; margin-bottom: 8rpx; }
}
</style>
