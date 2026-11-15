<template>
  <view class="chapter-map-page">
    <!-- 导航栏组件 -->
    <NavBar :title="pageTitle" :boxShadow="true" @back="goBack" />

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <!-- 加载中状态（未缓存时同时下载本册题库） -->
    <view v-if="isLoading" class="loading">
      <text class="loading-icon">⏳</text>
      <text class="loading-text">正在加载{{ pageTitle }}...</text>
      <text class="loading-sub">未保存到本机的册会同时下载</text>
    </view>

    <view class="map-content" v-else-if="filteredUnitGroups.length > 0 || placeholderChapters.length > 0">
      <!-- 整册无题：按原因区分未下载 / 下载失败 / 内容准备中 -->
      <view v-if="questions.length === 0" class="volume-empty-banner">
        <EmptyState
          v-if="emptyKind === 'not-downloaded'"
          emoji="📥"
          title="本册未下载"
          desc="当前网络不可用，这一册还没有保存到本机"
          action-text="去下载"
          @action="goOfflineBooks"
        />
        <EmptyState
          v-else-if="emptyKind === 'failed'"
          emoji="⚠️"
          title="题库下载失败"
          desc="网络异常或题库文件损坏，请重试"
          action-text="重试"
          @action="retryLoad"
        />
        <EmptyState v-else emoji="🚧" title="本册内容准备中" desc="题目正在补充，关卡暂不可进入" />
      </view>
      <!-- 探险进度概览 -->
      <view class="progress-overview">
        <view class="progress-card">
          <view class="volume-title-row">
            <view class="volume-title-left">
              <text class="volume-title-label">称号</text>
              <text class="volume-title-name">{{ volumeTitle }}</text>
            </view>
            <text class="volume-title-stars">{{ totalStars }}/{{ totalLevels * 3 }} 星</text>
          </view>
          <text class="progress-title">探险进度</text>
          <view class="progress-stats">
            <view class="stat-item">
              <text class="stat-value">{{ completedLevels }}/{{ totalLevels }}</text>
              <text class="stat-label">已通关</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ totalStars }}</text>
              <text class="stat-label">总星星</text>
            </view>
            <view class="stat-item">
              <text class="stat-value">{{ unlockedChapterCount }}</text>
              <text class="stat-label">已解锁章节</text>
            </view>
          </view>
          <view class="progress-bar">
            <view class="progress-fill" :style="{ width: progressPercent + '%' }"></view>
          </view>
          <!-- 本册知识图鉴 / 本册小卷：并排两个可点区，各自 44px 高 -->
          <view class="map-quick-links">
            <view class="map-quick-link" @tap="openVolumeAtlas">
              <text class="map-quick-icon">🎴</text>
              <view class="map-quick-main">
                <text class="map-quick-text">本册知识图鉴</text>
                <text class="map-quick-sub">已收录 {{ volumeAtlasOwned }}/{{ volumeChapterCount }} 张</text>
              </view>
            </view>
            <view class="map-quick-link map-quick-exam" @tap="openVolumeExam">
              <text class="map-quick-icon">📝</text>
              <view class="map-quick-main">
                <text class="map-quick-text map-exam-text">本册小卷</text>
                <text class="map-quick-sub map-exam-sub">20 题 · 10 分钟</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- 章节列表 -->
      <view class="chapters-list">
        <view
          v-for="unit in filteredUnitGroups"
          :key="unit.name"
          class="unit-section"
        >
          <view class="unit-header">
            <text class="unit-name">{{ unit.name }}</text>
          </view>

          <view class="chapters-grid">
            <view
              v-for="chapterTag in unit.chapters"
              :key="chapterTag"
              class="chapter-card"
              :class="{
                locked: !isChapterUnlocked(chapterTag),
                empty: getChapterLevelsData(chapterTag).length === 0,
                'chapter-todo': getChapterLevelsData(chapterTag).length > 0 && !isChapterCleared(chapterTag),
                'chapter-cleared': isChapterCleared(chapterTag),
                'chapter-perfect': isChapterPerfect(chapterTag)
              }"
            >
              <view class="chapter-header">
                <view class="app-icon chapter-icon" :class="isChapterUnlocked(chapterTag) ? 'icon-chapter' : 'icon-lock'"></view>
                <view class="chapter-info">
                  <text class="chapter-tag">{{ chapterTag }}</text>
                  <text class="chapter-name">{{ chapterNames[chapterTag] || '' }}</text>
                </view>
                <text class="chapter-state-badge" :class="chapterStateClass(chapterTag)">{{ chapterStateLabel(chapterTag) }}</text>
              </view>

              <!-- 章节题目为空：统一空态 -->
              <view v-if="getChapterLevelsData(chapterTag).length === 0" class="chapter-empty-state">
                <EmptyState compact emoji="🚧" title="内容准备中" desc="该课题目待补充，暂不可进入" />
              </view>

              <template v-else>
              <!-- 预习：未通关给「这关考什么」预告，已通关给卡面入口；只读题库标签与题量，不碰卡面正文 -->
              <view v-if="isChapterCleared(chapterTag)" class="prep-row" @tap="openChapterCard(chapterTag)">
                <text>已通关 · 看知识卡</text>
                <text>›</text>
              </view>
              <template v-else-if="prepLine(chapterTag)">
                <view class="prep-row" @tap="togglePrep(chapterTag)">
                  <text>{{ prepLine(chapterTag) }}</text>
                  <text v-if="chapterKpTags(chapterTag).length">{{ prepOpen === chapterTag ? '⌃' : '⌄' }}</text>
                </view>
                <view v-if="prepOpen === chapterTag" class="prep-chips">
                  <text v-for="t in prepTags.slice(0, 6)" :key="t" class="prep-chip" @tap.stop>{{ t }}</text>
                  <text v-if="prepTags.length > 6" class="prep-chip">+{{ prepTags.length - 6 }}</text>
                </view>
              </template>

              <!-- 关卡列表 -->
              <view class="levels-row">
                <view
                  v-for="level in getChapterLevelsData(chapterTag)"
                  :key="level.id"
                  :id="'level-' + level.id"
                  class="level-node"
                  :class="{
                    locked: !isLevelUnlocked(level.id),
                    completed: isLevelCompleted(level.id),
                    'in-progress': isLevelInProgress(level.id),
                    boss: level.isBoss,
                    'just-unlocked': showUnlockAnimation && newlyUnlockedId === level.id,
                    'highlight': highlightLevelId === level.id
                  }"
                  @tap="startLevel(level)"
                >
                  <view class="app-icon icon-level level-icon" :class="{ 'level-icon-boss': level.isBoss }"></view>
                  <text class="level-name">{{ level.name }}</text>
                  <view class="level-stars">
                    <view
                      v-for="n in 3"
                      :key="n"
                      class="app-icon icon-star star"
                      :class="{ active: getLevelStars(level.id) >= n }"
                    ></view>
                  </view>
                  <text class="level-count">{{ level.questionCount }}题</text>
                  <!-- 难度分层：开关打开时标明本关面对的难度档 -->
                  <text v-if="difficultyPlayOn" class="level-diff-band">{{ getLevelBandLabel(level) }}</text>
                  <!-- 速通挑战按钮 -->
                  <view v-if="isLevelCompleted(level.id)" class="speed-btn" @tap.stop="startSpeedChallenge(level)">
                    <view class="app-icon icon-timer speed-icon"></view>
                    <text class="speed-text">速通</text>
                  </view>
                  <!-- 解锁动画覆盖层 -->
                  <view v-if="showUnlockAnimation && newlyUnlockedId === level.id" class="unlock-overlay">
                    <text class="unlock-sparkle">✨</text>
                    <text class="unlock-text">已解锁!</text>
                  </view>
                </view>
              </view>

              <!-- 挑战关：按题库数据动态开放，独立于原有三关，不参与解锁链 -->
              <view
                v-if="isChallengeEligible(chapterTag, questions)"
                class="challenge-row"
                @tap="startChallenge(chapterTag)"
              >
                <text class="challenge-icon">🏆</text>
                <view class="challenge-info">
                  <text class="challenge-name">挑战关</text>
                  <text class="challenge-desc">{{ getChallengeDesc(chapterTag) }}</text>
                </view>
                <view class="challenge-stars">
                  <view
                    v-for="n in 3"
                    :key="n"
                    class="app-icon icon-star star"
                    :class="{ active: getChallengeStars(chapterTag) >= n }"
                  ></view>
                </view>
                <text class="challenge-count">{{ getChallengeCount(chapterTag) }}题</text>
                <!-- 挑战全对：本课卡面换金色卡背（图鉴可见） -->
                <text v-if="getChallengeStars(chapterTag) >= 3" class="challenge-gold">金卡背</text>
              </view>

              <!-- 章节进度 -->
              <view class="chapter-progress">
                <text class="progress-text">{{ getChapterProgress(chapterTag) }}</text>
              </view>
              </template>
            </view>
          </view>
        </view>

        <!-- 教材课号存在但题库尚未覆盖：统一占位，不渲染关卡、不可进入 -->
        <view v-if="placeholderChapters.length > 0" class="unit-section">
          <view class="unit-header">
            <text class="unit-name">待补充内容</text>
          </view>
          <view class="chapters-grid">
            <view
              v-for="chapterTag in placeholderChapters"
              :key="'placeholder-' + chapterTag"
              class="chapter-card empty placeholder"
            >
              <view class="chapter-header">
                <view class="app-icon icon-lock chapter-icon"></view>
                <view class="chapter-info">
                  <text class="chapter-tag">{{ chapterTag }}</text>
                  <text class="chapter-name">{{ chapterNames[chapterTag] || '课程内容待补充' }}</text>
                </view>
                <text class="chapter-state-badge state-locked">待补充</text>
              </view>
              <view class="chapter-empty-state">
                <EmptyState compact emoji="🚧" title="内容准备中" desc="暂不可进入" />
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 整册无配置：统一空态 -->
    <view v-else-if="volumeAvailability === 'empty'" class="loading empty-state">
      <EmptyState emoji="🚧" title="内容准备中" desc="该册题目正在整理，敬请期待" action-text="返回册别选择" @action="goBack" />
    </view>

    <!-- 加载失败：统一空态 -->
    <view v-else class="loading">
      <EmptyState image="/static/art/empty/load-error.webp" emoji="❌" title="加载失败" desc="网络或数据异常，请重新加载" action-text="重新加载" @action="retryLoad" />
      <text style="margin-top: 24rpx; font-size: 26rpx; color: #8C92A4; text-decoration: underline;" @tap="goBack">返回册别选择</text>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { isSubjectVisible, SUBJECT_UNAVAILABLE_TIP } from '../../utils/subjectVisibility'
import {
  loadQuestionsByVolume,
  getVolumeLoadError,
  getChapterNames,
  getUnitGroups,
  getChapterLevels,
  getLevelQuestions,
  getUnlockedChapters,
  getVolumeConfig,
  getVolumeAvailability,
  parseLevelId,
  buildLevelId
} from '../quizKit/questionLoader'
import { scheduleNextLevelPrefetch, getLoaderVolume, getConfigVolume, isMapVolume } from '../quizKit/quizPrefetch'
import { setAvailableLevelIds } from '../../utils/levelAvailability'
import { preloadChapterConfig } from '../../utils/chapterConfigRuntime'
import { buildBossLevelQuestions, buildChapterTag } from '../../utils/levelUtils'
import { canonicalCardId } from '../../utils/cardIds'
import { getVolumeTitle, getVolumeLabel, saveLastVolumeTitle } from '../../utils/volumeTitle'
import { useNavBar } from '../../composables/useNavBar'
import NavBar from '../../components/NavBar.vue'
import EmptyState from '../../components/EmptyState.vue'
import {
  countChallengeQuestions,
  getChallengeQuestions,
  getChallengeKey,
  isChallengeEligible,
  getChallengeBandLabel,
  CHALLENGE_MIN_QUESTIONS
} from '../../utils/challengeConfig'
import {
  isDifficultyPlayEnabled,
  getDifficultyBandLabel
} from '../../utils/difficultyPlayConfig'

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

const store = useGameStore()
const userStore = useUserStore()

// 生物/化学的课次单位是「节」，与页面上的「节」保持同一口径
const unitWord = () => (currentSubject.value === 'biology' || currentSubject.value === 'chemistry' ? '节' : '课')

// 本册知识图鉴：已收录张数按卡片 id 前缀统计（旧卡 id 先归一到 canonical，册头/套卡同口径）
const volumeAtlasOwned = computed(() => {
  const owned = (userStore.companionCards && userStore.companionCards.owned) || []
  const prefix = `${currentSubject.value}:${currentVolume.value}:`
  const ids = new Set(owned.filter(id => typeof id === 'string').map(canonicalCardId))
  return Array.from(ids).filter(id => id.indexOf(prefix) === 0).length
})
const volumeChapterCount = computed(() => Math.round((totalLevels.value || 0) / 3))

function openVolumeAtlas() {
  uni.navigateTo({
    url: `/packageQuiz/knowledge-atlas/knowledge-atlas?subject=${currentSubject.value}&volume=${currentVolume.value}`
  })
}

// 本册小卷：1 步直达限时卷，卷面按本册所有有题课组卷
function openVolumeExam() {
  uni.navigateTo({
    url: `/packageQuiz/game/game?mode=exam&subject=${currentSubject.value}&scope=volume&volume=${currentVolume.value}`
  })
}

// 难度分层玩法开关：关闭时页面与接入前完全一致（不显示难度档文案，挑战入口沿用旧门槛）
const difficultyPlayOn = isDifficultyPlayEnabled()
const levelBandCache = new Map()

const getLevelBandLabel = (level) => {
  const key = level.id + ':' + (questions.value.length || 0)
  if (!levelBandCache.has(key)) {
    levelBandCache.set(key, getDifficultyBandLabel(getLevelQuestions(level.id, questions.value)))
  }
  return levelBandCache.get(key)
}

// 挑战入口副标题：关闭开关时保持旧文案，打开后显示实际难度区间
const getChallengeDesc = (chapterTag) => {
  if (!difficultyPlayOn) return '仅难度3/4 · 全对3星'
  return `${getChallengeBandLabel(chapterTag, questions.value)} · 全对3星`
}

// 当前学科和册别（从URL参数获取）
const currentSubject = ref('history')
const currentVolume = ref('upper')
// URL 原始册参：可能是配置键（upper/lower）也可能是题库键（grade7b），挂载后统一归一
const requestedVolume = ref('')

// 数据
const questions = ref([])
const isLoading = ref(false)
// 0 题时的原因：'' = 题目确实在补充；not-downloaded = 离线且未下载；failed = 联网下载失败
const emptyKind = ref('')
// 册别内容状态：ready=有题；empty=题库为空；missing=未注册
const volumeAvailability = ref('ready')

// 解锁动画状态
const highlightLevelId = ref(null)
const newlyUnlockedId = ref(null)
const showUnlockAnimation = ref(false)

// setTimeout 引用，用于清理
const unlockTimer = ref(null)
const highlightTimer = ref(null)
// 下一关题库预取的取消函数：页面卸载时必须调用，避免快速离开后继续占带宽
let cancelNextPrefetch = null

// 当前学科的单元组
const unitGroups = computed(() => getUnitGroups(currentSubject.value))

// 当前学科的章节名称
const chapterNames = computed(() => getChapterNames(currentSubject.value))

// 当前学科的册别配置
const volumeConfig = computed(() => getVolumeConfig(currentSubject.value))

// 过滤后的单元组（只显示当前册别）
const filteredUnitGroups = computed(() => {
  return unitGroups.value.filter(unit => unit.volume === currentVolume.value)
})

// 册别课号范围内、配置中不存在的课：统一显示占位，避免静默消失
const placeholderChapters = computed(() => {
  const cfg = volumeConfig.value[currentVolume.value]
  const range = cfg && cfg.chapterRange
  if (!range || !Array.isArray(range)) return []
  const existing = new Set()
  filteredUnitGroups.value.forEach(unit => unit.chapters.forEach(tag => existing.add(tag)))
  const tags = []
  for (let n = range[0]; n <= range[1]; n++) {
    // 与关卡/图鉴共用同一套 tag 构造：化学八上会返回「八上第17节」，不再拼「第17节」
    const tag = buildChapterTag(n, currentSubject.value)
    if (!existing.has(tag)) tags.push(tag)
  }
  return tags
})

// 学科名称映射
const subjectNames = {
  history: '历史',
  morality: '道法',
  geography: '地理',
  biology: '生物',
  chemistry: '化学'
}

// 页面标题
const pageTitle = computed(() => {
  const config = volumeConfig.value[currentVolume.value]
  const subjectName = subjectNames[currentSubject.value] || ''
  if (currentSubject.value === 'geography') {
    return config ? `🗺️ 地理探索图谱 · ${config.shortName}` : '🗺️ 地理探索图谱'
  }
  return config ? `🗺️ ${subjectName}${config.name}探险地图` : '🗺️ 时空探险地图'
})

// 计算属性
const unlockedChapters = computed(() => {
  return getUnlockedChapters(store.unlockedLevels, currentSubject.value)
})

// 顶部计数只统计当前册在屏章节，和章节卡同一判定口径
const unlockedChapterCount = computed(() => {
  let count = 0
  filteredUnitGroups.value.forEach(unit => {
    unit.chapters.forEach(chapterTag => {
      if (unlockedChapters.value.includes(chapterTag)) count++
    })
  })
  return count
})

const totalLevels = computed(() => {
  let count = 0
  filteredUnitGroups.value.forEach(unit => {
    unit.chapters.forEach(chapter => {
      const levels = getChapterLevels(chapter, questions.value, currentSubject.value)
      count += levels.length
    })
  })
  return count
})

// 获取当前册别的所有关卡ID
const currentVolumeLevelIds = computed(() => {
  const ids = new Set()
  filteredUnitGroups.value.forEach(unit => {
    unit.chapters.forEach(chapter => {
      const levels = getChapterLevels(chapter, questions.value, currentSubject.value)
      levels.forEach(l => ids.add(l.id))
    })
  })
  return ids
})

const completedLevels = computed(() => {
  return Object.entries(store.levelProgress).filter(
    ([id, p]) => p.completed && currentVolumeLevelIds.value.has(id)
  ).length
})

const totalStars = computed(() => {
  return Object.entries(store.levelProgress).reduce((sum, [id, p]) => {
    if (currentVolumeLevelIds.value.has(id)) {
      return sum + (p.stars || 0)
    }
    return sum
  }, 0)
})

const progressPercent = computed(() => {
  if (totalLevels.value === 0) return 0
  return Math.round((completedLevels.value / totalLevels.value) * 100)
})

// 称号按本册满星数（关数 × 3）比例划档；无进度为最基础一级
const volumeTitle = computed(() => getVolumeTitle(totalStars.value, totalLevels.value * 3))

const volumeTitleReady = ref(false)

const persistVolumeTitle = () => {
  if (!volumeTitleReady.value) return
  saveLastVolumeTitle({
    subject: currentSubject.value,
    volume: currentVolume.value,
    label: getVolumeLabel(currentSubject.value, currentVolume.value),
    title: volumeTitle.value,
    stars: totalStars.value,
    maxStars: totalLevels.value * 3
  })
}

// 从结算页返回时星数已更新，同步个人页称号快照
onShow(persistVolumeTitle)
// 从「离线册」下载完返回：空态下重取一次，否则仍停在「本册未下载」
onShow(() => {
  if (!isLoading.value && emptyKind.value) loadData()
})

// 方法
const isChapterUnlocked = (chapterTag) => {
  return unlockedChapters.value.includes(chapterTag)
}

const isLevelUnlocked = (levelId) => {
  return store.unlockedLevels.includes(levelId)
}

const isLevelCompleted = (levelId) => {
  return store.levelProgress[levelId]?.completed || false
}

const isLevelInProgress = (levelId) => {
  const progress = store.levelProgress[levelId]
  return progress && !progress.completed && progress.currentIndex > 0
}

const getLevelStars = (levelId) => {
  return store.levelProgress[levelId]?.stars || 0
}

const getChapterLevelsData = (chapterTag) => {
  return getChapterLevels(chapterTag, questions.value, currentSubject.value)
}

// 本课三关全部通关才点亮；三关全 3 星额外挂旗
const isChapterCleared = (chapterTag) => {
  const levels = getChapterLevelsData(chapterTag)
  return levels.length > 0 && levels.every(l => isLevelCompleted(l.id))
}

const isChapterPerfect = (chapterTag) => {
  const levels = getChapterLevelsData(chapterTag)
  return levels.length > 0 && levels.every(l => getLevelStars(l.id) === 3)
}

const getChapterStars = (chapterTag) => {
  const levels = getChapterLevelsData(chapterTag)
  return levels.reduce((sum, l) => sum + getLevelStars(l.id), 0)
}

// 章节卡右上角状态文字：3★ / 已通关 / 未开始 等
const chapterStateLabel = (chapterTag) => {
  if (!isChapterUnlocked(chapterTag)) return '未解锁'
  if (getChapterLevelsData(chapterTag).length === 0) return '待补充'
  if (isChapterPerfect(chapterTag)) return '3★'
  if (isChapterCleared(chapterTag)) return '已通关'
  const stars = getChapterStars(chapterTag)
  return stars > 0 ? stars + '★' : '未开始'
}

const chapterStateClass = (chapterTag) => {
  if (!isChapterUnlocked(chapterTag)) return 'state-locked'
  if (getChapterLevelsData(chapterTag).length === 0) return 'state-locked'
  if (isChapterPerfect(chapterTag)) return 'state-perfect'
  if (isChapterCleared(chapterTag)) return 'state-cleared'
  return getChapterStars(chapterTag) > 0 ? 'state-progress' : 'state-todo'
}

const getChapterProgress = (chapterTag) => {
  const levels = getChapterLevels(chapterTag, questions.value, currentSubject.value)
  const completed = levels.filter(l => isLevelCompleted(l.id)).length
  const stars = levels.reduce((sum, l) => sum + getLevelStars(l.id), 0)
  const maxStars = levels.length * 3
  return `${completed}/${levels.length}关 · ${stars}/${maxStars} 星`
}

// 预习数据：按课聚合题库标签与题量，只用已加载的 questions，不读卡面正文
// 题库标签里混着认知层级（识记/理解/分析…）与题型（判断题/G0-G5），不是知识点，先剔掉
const KP_NOISE = /^(识记|理解|应用|分析|综合|核心概念|基础知识|概念理解|综合应用|材料分析|比较辨析|判断题|G\d+)$/
// 题号前缀 → 学科；「第N课」在各学科重复，聚合必须按学科分开
const KP_SUBJECT = { ls: 'history', wh: 'history', md: 'morality', geo: 'geography', bio: 'biology', chem: 'chemistry' }
const kpIndex = computed(() => {
  const out = {}
  questions.value.forEach((q) => {
    const tag = q && q.tags && q.tags[0]
    const subject = KP_SUBJECT[String(q && q.id).split('-')[0]]
    if (!tag || !subject) return
    const key = subject + '|' + tag
    const row = out[key] || (out[key] = { n: 0, tags: new Map() })
    row.n++
    q.tags.slice(1).forEach((t) => {
      if (typeof t !== 'string' || !t.trim() || KP_NOISE.test(t)) return
      row.tags.set(t, (row.tags.get(t) || 0) + 1)
    })
  })
  return out
})

const prepOpen = ref('')
const prepTags = ref([])

const chapterKpTags = (chapterTag) => {
  const row = kpIndex.value[currentSubject.value + '|' + chapterTag]
  return row ? [...row.tags.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]) : []
}

const prepLine = (chapterTag) => {
  const row = kpIndex.value[currentSubject.value + '|' + chapterTag]
  if (!row) return ''
  const total = chapterKpTags(chapterTag).length
  return total ? `本${unitWord()} ${total} 个知识点 · ${row.n} 道题` : `本${unitWord()} ${row.n} 道题`
}

const togglePrep = (chapterTag) => {
  prepOpen.value = prepOpen.value === chapterTag ? '' : chapterTag
  prepTags.value = prepOpen.value ? chapterKpTags(chapterTag) : []
}

const openChapterCard = (chapterTag) => {
  const levels = getChapterLevelsData(chapterTag)
  if (!levels.length) return
  uni.navigateTo({
    url: `/packageQuiz/knowledge-atlas/knowledge-atlas?subject=${currentSubject.value}&volume=${currentVolume.value}&chapter=${levels[0].chapterNum}`
  })
}

const getChallengeCount = (chapterTag) => {
  return countChallengeQuestions(chapterTag, questions.value)
}

const getChallengeStars = (chapterTag) => {
  return store.challengeStars[getChallengeKey(currentSubject.value, chapterTag)] || 0
}

const startChallenge = (chapterTag) => {
  const challengeQuestionsData = getChallengeQuestions(chapterTag, questions.value)
  // 入口只在题量达标时渲染，这里静默防御，不弹提示
  if (challengeQuestionsData.length < CHALLENGE_MIN_QUESTIONS) return
  // 门槛：本课三关全部通关后才允许挑战
  if (!isChapterCleared(chapterTag)) {
    uni.showToast({ title: '通关本课三关后解锁挑战', icon: 'none' })
    return
  }
  store.resetGame()
  store.startGame(challengeQuestionsData)
  uni.navigateTo({
    url: '/packageQuiz/game/game?mode=challenge' +
      '&chapter=' + encodeURIComponent(chapterTag) +
      '&subject=' + currentSubject.value +
      '&volume=' + getLoaderVolume(currentSubject.value, currentVolume.value)
  })
}

const startLevel = (level) => {
  if (!isLevelUnlocked(level.id)) {
    uni.showToast({ title: '请先完成上一关解锁', icon: 'none' })
    return
  }

  const levelQuestions = getLevelQuestions(level.id, questions.value)
  if (levelQuestions.length === 0) {
    uni.showToast({ title: '该关暂无可答题目', icon: 'none' })
    return
  }

  // Boss 关优先抽本单元错题（最多 50%，3 星关不注入）；题量、判分口径不变
  const stars = store.levelProgress[level.id]?.stars || 0
  let finalQuestions = level.levelNum === 3
    ? buildBossLevelQuestions(level.id, levelQuestions, questions.value, store.wrongQuestions, stars)
    : levelQuestions

  // 续答优先用上次落盘的题序：错题池顺序会随本局答错变化，重算会让快照对不上、从第 1 题重来
  const pending = store.levelSessions && store.levelSessions[level.id]
  if (pending && Array.isArray(pending.questionIds) && pending.questionIds.length &&
      Array.isArray(pending.answers) && pending.answers.length > 0) {
    const byId = new Map(questions.value.map(q => [q.id, q]))
    const restored = pending.questionIds.map(id => byId.get(id)).filter(Boolean)
    // 题号能全部还原才复用旧题序；题库变化时退回重算，让 startLevel 正常开新局
    if (restored.length === pending.questionIds.length) finalQuestions = restored
  }

  store.startLevel(level.id, finalQuestions)

  uni.navigateTo({
    url: '/packageQuiz/game/game?mode=level&levelId=' + level.id + '&chapter=' + encodeURIComponent(level.chapter) + '&subject=' + currentSubject.value + '&volume=' + currentVolume.value
  })
}

const startSpeedChallenge = (level) => {
  if (!isLevelCompleted(level.id)) return

  const levelQuestions = getLevelQuestions(level.id, questions.value)
  if (levelQuestions.length === 0) return

  store.startLevel(level.id + '-speed', levelQuestions)

  uni.navigateTo({
    url: '/packageQuiz/game/game?mode=speed&levelId=' + level.id + '&chapter=' + encodeURIComponent(level.chapter) + '&timeLimit=60' + '&subject=' + currentSubject.value + '&volume=' + currentVolume.value
  })
}

const goBack = () => {
  // 从探险地图返回册别选择页；深链直进没有上一页时兜底跳选册页
  uni.navigateBack({
    delta: 1,
    fail: () => uni.redirectTo({ url: '/packageQuiz/volume-select/volume-select' })
  })
}

// 册配置 key -> 题库资源 key 统一走 quizPrefetch，避免本页再维护一份映射

// 加载数据
const loadData = async () => {
  isLoading.value = true
  try {
    const volumeKey = getLoaderVolume(currentSubject.value, currentVolume.value)
    volumeAvailability.value = getVolumeAvailability(currentSubject.value, volumeKey)
    // silent：本页自带空态入口，不再弹全局「本册尚未缓存」对话框
    const data = await loadQuestionsByVolume(currentSubject.value, volumeKey, { silent: true })
    questions.value = Array.isArray(data) ? data : []
    emptyKind.value = questions.value.length > 0 ? '' : describeEmptyKind(currentSubject.value, volumeKey)
    levelBandCache.clear()
    const ids = []
    filteredUnitGroups.value.forEach(unit => {
      unit.chapters.forEach(tag => {
        getChapterLevels(tag, questions.value, currentSubject.value).forEach(level => ids.push(level.id))
      })
    })
    setAvailableLevelIds(ids)
  } catch (e) {
    console.error('Failed to load questions:', e)
    questions.value = []
  } finally {
    isLoading.value = false
  }
}

const retryLoad = () => {
  loadData()
}

// 区分「离线未下载」和「联网下载失败」：错误码缺失时按在线状态判断
const describeEmptyKind = (subjectId, volumeKey) => {
  const err = getVolumeLoadError(subjectId, volumeKey)
  if (!err) return ''
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  return offline ? 'not-downloaded' : 'failed'
}

const goOfflineBooks = () => {
  uni.navigateTo({ url: '/packageQuiz/offline-books/offline-books' })
}

// 推荐直达：URL 带 levelId 时，加载完当前册题库后直接进入该关
const openDeepLinkedLevel = () => {
  const deepLevelId = pageOptions.value.levelId
  if (!deepLevelId) return false

  const parsed = parseLevelId(deepLevelId)
  if (parsed.subjectId !== currentSubject.value) return false

  let targetLevel = null
  filteredUnitGroups.value.forEach(unit => {
    unit.chapters.forEach(chapterTag => {
      getChapterLevels(chapterTag, questions.value, currentSubject.value).forEach(level => {
        if (level.id === deepLevelId) targetLevel = level
      })
    })
  })

  if (!targetLevel) {
    uni.showToast({ title: '推荐关卡不存在', icon: 'none' })
    return false
  }
  if (!isLevelUnlocked(deepLevelId)) {
    uni.showToast({ title: '推荐关卡尚未解锁', icon: 'none' })
    return false
  }
  if (targetLevel.questionCount === 0) {
    uni.showToast({ title: '该关暂无可答题目', icon: 'none' })
    return false
  }

  startLevel(targetLevel)
  return true
}

// 初始化
const pageOptions = ref({})
const blockedBySubject = ref(false)

// 开关关闭的学科：明确提示并回退到选科页，避免白屏
const blockClosedSubject = () => {
  blockedBySubject.value = true
  const back = () => uni.redirectTo({ url: '/packageQuiz/volume-select/volume-select' })
  uni.showModal({
    title: '该学科暂未开放',
    content: SUBJECT_UNAVAILABLE_TIP,
    showCancel: false,
    success: back,
    fail: back
  })
}

// 册参归一：配置键直接认，题库键经 getConfigVolume 转换；无效值落到该学科第一个合法册
const resolveInitialVolume = () => {
  const config = volumeConfig.value || {}
  const fallback = Object.keys(config)[0] || 'upper'
  const raw = requestedVolume.value
  if (!raw) {
    currentVolume.value = fallback
    return
  }
  const normalized = getConfigVolume(currentSubject.value, raw)
  const target = isMapVolume(normalized) && config[normalized] ? normalized : fallback
  currentVolume.value = target
  // 只有发生了切换才提示，正常入口（传的就是配置键）不打扰
  if (target !== raw && config[target]) {
    uni.showToast({
      title: `已切换到${config[target].shortName || config[target].name}`,
      icon: 'none'
    })
  }
}

onLoad((options) => {
  pageOptions.value = options || {}

  if (options?.subject && !isSubjectVisible(options.subject)) {
    blockClosedSubject()
    return
  }

  // 获取学科参数，默认历史
  if (options?.subject && ['history', 'morality', 'geography', 'biology', 'chemistry'].includes(options.subject)) {
    currentSubject.value = options.subject
  }

  // 获取册别参数：先存原值，等册配置就绪后统一归一（题库键也认）
  if (options?.volume) {
    requestedVolume.value = String(options.volume)
  }
})

onMounted(async () => {
  if (blockedBySubject.value) return
  // 试用门禁已统一到 game.vue 局内判一次：地图允许浏览，开始对局时再拦，避免入口 + 局内双弹
  const options = pageOptions.value

  await preloadChapterConfig()
  resolveInitialVolume()
  // 按需加载对应册别的数据
  await loadData()

  volumeTitleReady.value = true
  persistVolumeTitle()

  // 地图页空闲时预取下一关所属册，减少首次进册等待
  cancelNextPrefetch = scheduleNextLevelPrefetch(store)

  // 推荐直达：带 levelId 时直接进入目标关卡，不再停留在章节列表
  if (openDeepLinkedLevel()) return

  // 处理highlight参数 - 从result页面返回时高亮并播放解锁动画
  const highlightId = options.highlight

  if (highlightId) {
    // highlightId 格式为 "1-1" 或 "L21-1" (历史) 或 "dao-1-1" 或 "dao-L14-1" (道法)
    highlightLevelId.value = highlightId

    // 检查是否有新解锁的关卡（下一关）
    await nextTick()
    setTimeout(() => {
      // 解析当前关卡ID，找出下一关
      const parsed = parseLevelId(highlightId)
      const { chapter, level: currentLevelNum, isLower, subjectId } = parsed

      // 判断下一关：第3关（Boss）完成后解锁下一章第1关，其他解锁同章下一关
      let nextLevelId
      if (currentLevelNum >= 3) {
        nextLevelId = buildLevelId(chapter + 1, 1, subjectId)
      } else {
        nextLevelId = buildLevelId(chapter, currentLevelNum + 1, subjectId)
      }

      // 如果下一关已解锁，播放解锁动画
      if (store.unlockedLevels.includes(nextLevelId)) {
        newlyUnlockedId.value = nextLevelId
        showUnlockAnimation.value = true

        // 3秒后停止动画
        if (unlockTimer.value) clearTimeout(unlockTimer.value)
        unlockTimer.value = setTimeout(() => {
          showUnlockAnimation.value = false
        }, 3000)
      }

      // 滚动到高亮的关卡
      const query = uni.createSelectorQuery()
      query.select('#level-' + highlightId).boundingClientRect()
      query.selectViewport().scrollOffset()
      query.exec((res) => {
        if (res[0] && res[1]) {
          const rect = res[0]
          const scrollTop = res[1].scrollTop
          const targetTop = rect.top + scrollTop - 200
          uni.pageScrollTo({
            scrollTop: targetTop,
            duration: 500
          })
        }
      })

      // 清除高亮
      if (highlightTimer.value) clearTimeout(highlightTimer.value)
      highlightTimer.value = setTimeout(() => {
        highlightLevelId.value = null
      }, 2000)
    }, 500)
  }
})

onUnload(() => {
  if (cancelNextPrefetch) {
    cancelNextPrefetch()
    cancelNextPrefetch = null
  }
  if (unlockTimer.value) {
    clearTimeout(unlockTimer.value)
    unlockTimer.value = null
  }
  if (highlightTimer.value) {
    clearTimeout(highlightTimer.value)
    highlightTimer.value = null
  }
})
</script>

<style lang="scss" scoped>
.chapter-map-page {
  min-height: calc(100 * var(--vh1));
  background: $grad-brand-diag;
}

.map-content {
  padding: $sp-12;
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: calc(80 * var(--vh1));
  color: $c-white;
  font-size: $fs-16;
  padding: 0 $sp-16;
}

.loading .empty-state-card {
  width: 100%;
}

.loading-icon {
  font-size: $fs-32;
  margin-bottom: $sp-16;
  display: block;
}

.loading-text {
  font-size: $fs-16;
  margin-bottom: $sp-20;
}

.loading-sub {
  font-size: 12px;
  opacity: 0.72;
}

/* 整册无题 / 整册无配置：统一空态容器 */
.volume-empty-banner {
  margin-bottom: $sp-16;
}

.chapter-empty-state {
  padding: $sp-8 0 0;
}

/* 课号存在但题库缺失：占位卡不可进入 */
.chapter-card.placeholder {
  border-style: dashed;
  background: $c-surface;
}

/* 进度概览 */
.progress-overview {
  margin-bottom: $sp-20;
}

.progress-card {
  background: $c-surface;
  border-radius: $r-16;
  padding: $sp-20;
  box-shadow: $shadow-2;
}

.volume-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: $sp-12;
  margin-bottom: $sp-12;
  border-bottom: 1px dashed $c-line;
}

.volume-title-left {
  display: flex;
  align-items: center;
  gap: $sp-8;
}

.volume-title-label {
  font-size: $fs-12;
  color: $c-gray-500;
}

.volume-title-name {
  font-size: $fs-20;
  font-weight: bold;
  color: $c-brand-ink;
}

.volume-title-stars {
  font-size: $fs-12;
  color: $c-gray-500;
}

.progress-title {
  font-size: $fs-18;
  font-weight: bold;
  color: $c-gray-900;
  margin-bottom: $sp-16;
  display: block;
}

.progress-stats {
  display: flex;
  justify-content: space-around;
  margin-bottom: $sp-16;
}

.stat-item {
  text-align: center;
}

.stat-value {
  font-size: $fs-24;
  font-weight: bold;
  color: $c-brand-ink;
  display: block;
}

.stat-label {
  font-size: $fs-12;
  color: $c-gray-500;
  margin-top: $sp-4;
  display: block;
}

.progress-bar {
  height: 8px;
  background: $c-gray-200;
  border-radius: $r-6;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: $grad-brand;
  border-radius: $r-6;
  transition: width $motion-slow ease;
}

/* 本册知识图鉴：主循环固定入口，进度卡内一行 */
.map-quick-links {
  display: flex;
  gap: $sp-8;
  margin-top: $sp-16;
}
.map-quick-link {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: $r-12;
  background: var(--c-paper-1);
  border: 1px solid var(--c-paper-line);
  box-sizing: border-box;
}
.map-quick-icon { font-size: $fs-16; }
.map-quick-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.map-quick-text { font-size: $fs-14; font-weight: bold; color: var(--c-paper-ink); }
.map-quick-sub { font-size: 12px; color: var(--c-paper-ink-2); margin-top: 1px; }
.map-quick-exam { background: var(--c-brand-soft); border-color: var(--c-line); }
.map-exam-text { color: var(--c-brand-ink); }
.map-exam-sub { color: var(--c-brand-ink); }

/* 章节列表 */
.unit-section {
  margin-bottom: $sp-24;
}

.unit-header {
  margin-bottom: $sp-12;
}

.unit-name {
  font-size: $fs-16;
  font-weight: bold;
  color: $c-white;
  background: rgba(255, 255, 255, 0.2);
  padding: $sp-8 $sp-16;
  border-radius: $r-20;
}

.chapters-grid {
  display: flex;
  flex-direction: column;
  gap: $sp-16;
}

/* 章节卡：左侧 4px 状态色条 + 右上角状态文字 */
.chapter-card {
  background: $c-surface;
  border-radius: $r-16;
  padding: $sp-12;
  box-shadow: $shadow-2;
  border: 1px solid $c-line;
  border-left: 4px solid $c-gray-300;
}

.chapter-card.locked {
  background: $c-gray-100;
  border-left-color: $c-gray-300;
}

.chapter-card.chapter-todo {
  background: $c-gray-50;
  border-left-color: $c-brand-ink;
}

/* 锁定卡一律中性灰，红色只保留答错反馈 */
.chapter-card.locked,
.chapter-card.locked.chapter-todo,
.chapter-card.locked.chapter-cleared {
  border-left-color: $c-gray-300;
}

.chapter-card.chapter-cleared {
  background: $c-surface;
  border-left-color: $c-success;
}

.chapter-card.chapter-perfect {
  border-left-color: $c-warning;
}

.chapter-state-badge {
  font-size: $fs-12;
  font-weight: bold;
  padding: 2px $sp-8;
  border-radius: $r-pill;
  white-space: nowrap;
  flex-shrink: 0;
  margin-left: $sp-8;
}

.chapter-state-badge.state-locked,
.chapter-state-badge.state-todo {
  background: $c-gray-100;
  color: $c-gray-600;
}

.chapter-state-badge.state-progress {
  background: $c-brand-soft;
  color: $c-brand-ink;
}

.chapter-state-badge.state-cleared {
  background: $c-success-bg;
  color: $c-success-text;
}

.chapter-state-badge.state-perfect {
  background: $c-warning-bg;
  color: $c-warning-text;
}

.chapter-header {
  display: flex;
  align-items: center;
  gap: $sp-12;
  margin-bottom: $sp-16;
}

.chapter-icon {
  width: 28px;
  height: 28px;
  color: $c-brand-ink;
}

.chapter-card.locked .chapter-icon,
.chapter-card.placeholder .chapter-icon {
  color: $c-gray-400;
}

.chapter-info {
  flex: 1;
  min-width: 0;
}

.chapter-tag {
  font-size: $fs-12;
  color: $c-brand-ink;
  font-weight: bold;
  display: block;
}

.chapter-card.locked .chapter-tag {
  color: $c-gray-500;
}

.chapter-name {
  font-size: $fs-16;
  color: $c-gray-900;
  font-weight: bold;
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chapter-card.locked .chapter-name {
  color: $c-gray-600;
}

/* 关卡列表 */
.levels-row {
  display: flex;
  gap: 6px;
  margin-bottom: $sp-12;
}

/* 挑战关（独立入口，不占原有三关位置） */
.challenge-row {
  display: flex;
  align-items: center;
  gap: $sp-12;
  padding: $sp-12;
  margin-bottom: $sp-12;
  border-radius: $r-12;
  background: $c-warning-bg;
  border: 2px solid $c-warning;
}

.challenge-row.disabled {
  opacity: 0.6;
}

.challenge-icon {
  font-size: $fs-20;
}

.challenge-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.challenge-name {
  font-size: $fs-14;
  font-weight: bold;
  color: $c-warning-text;
}

.challenge-desc {
  font-size: $fs-12;
  color: $c-warning-text;
}

.challenge-stars {
  display: flex;
  align-items: center;
  gap: 2px;
}

.challenge-count {
  font-size: $fs-12;
  color: $c-warning-text;
}

/* 挑战 3 星：卡面换金色卡背，挑战入口同步给出可见标记 */
.challenge-gold {
  padding: 1px 6px;
  border-radius: $r-8;
  font-size: $fs-12;
  font-weight: bold;
  color: var(--c-paper-ink);
  background: linear-gradient(135deg, var(--c-gold-from) 0%, var(--c-gold-to) 100%);
}

.level-node {
  flex: 1;
  min-width: 0;
  background: $c-gray-50;
  border-radius: $r-12;
  padding: $sp-12 $sp-8;
  text-align: center;
  transition: all $motion-base ease;
  border: 2px solid transparent;
  position: relative;
}

.level-node.locked {
  background: $c-gray-200;
}

.level-node.locked .level-name,
.level-node.locked .level-count {
  color: $c-gray-600;
}

.level-node.locked .level-icon {
  color: $c-gray-400;
}

.level-node.completed {
  background: $c-success-bg;
  border-color: $c-success;
}

.level-node.completed .level-name,
.level-node.completed .level-count {
  color: $c-success-text;
}

.level-node.in-progress {
  background: $c-brand-soft;
  border-color: $c-brand-ink;
  animation: pulse 2s infinite;
}

.level-node.boss:not(.locked) {
  background: $c-boss;
}

.level-node.boss.completed:not(.locked) {
  background: $c-boss;
}

.level-node.boss:not(.locked) .level-name {
  color: $c-white;
}

.level-node.boss:not(.locked) .level-count {
  color: $c-white;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.02); }
}

.level-icon {
  width: 24px;
  height: 24px;
  margin-bottom: $sp-4;
  color: $c-gray-500;
}

.level-node.locked .level-icon {
  color: $c-gray-400;
}

.level-icon-boss {
  color: $c-white;
}

.level-name {
  font-size: $fs-12;
  color: $c-gray-600;
  margin-bottom: $sp-4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: block;
}

.level-stars {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  margin-bottom: 2px;
}

.star {
  width: 14px;
  height: 14px;
  color: $c-gray-300;
}

.star.active {
  color: $c-warning;
}

.level-node.boss:not(.locked) .star {
  color: $c-gray-300;
}

.level-node.boss:not(.locked) .star.active {
  color: $c-warning;
}

.level-count {
  font-size: $fs-12;
  color: $c-gray-500;
  display: block;
}

/* 难度分层：本关面对的难度档 */
.level-diff-band {
  display: block;
  font-size: $fs-12;
  color: $c-brand-ink;
  opacity: 0.85;
}
.level-node.locked .level-diff-band {
  color: $c-gray-600;
}

/* 高亮和解锁动画 */
.level-node.highlight {
  box-shadow: 0 0 20px rgba(90, 103, 216, 0.6);
  transition: box-shadow $motion-slow ease;
}

.level-node.just-unlocked {
  animation: unlockBounce 0.6s ease;
  border-color: $c-warning !important;
  box-shadow: 0 0 25px rgba(245, 158, 11, 0.5);
}

@keyframes unlockBounce {
  0% { transform: scale(0.8); opacity: 0.5; }
  50% { transform: scale(1.15); }
  70% { transform: scale(0.95); }
  100% { transform: scale(1); opacity: 1; }
}

/* 解锁覆盖层 */
.unlock-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(245, 158, 11, 0.15);
  border-radius: $r-12;
  animation: unlockFadeIn 0.5s ease;
  z-index: 10;
  pointer-events: none;
}

.unlock-sparkle {
  font-size: $fs-24;
  animation: sparkleRotate 1s ease infinite;
  display: block;
}

.unlock-text {
  font-size: $fs-12;
  font-weight: bold;
  color: $c-warning-text;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  animation: unlockTextPulse 1s ease infinite;
}

@keyframes unlockFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes sparkleRotate {
  0%, 100% { transform: rotate(0deg) scale(1); }
  50% { transform: rotate(180deg) scale(1.2); }
}

@keyframes unlockTextPulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.7; transform: scale(1.1); }
}

/* 章节进度 */
.chapter-progress {
  text-align: center;
  padding-top: $sp-8;
  border-top: 1px dashed $c-line;
}

.prep-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  box-sizing: border-box;
  margin: $sp-8 0 $sp-4;
  font-size: $fs-12;
  color: $c-gray-500;
}

.prep-chips {
  display: flex;
  flex-wrap: wrap;
  gap: $sp-4;
  margin-bottom: $sp-4;
}

.prep-chip {
  padding: 2px 7px;
  font-size: $fs-12;
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
  border-radius: 10px;
}

.progress-text {
  font-size: $fs-12;
  color: $c-gray-500;
}

/* 速通挑战按钮：44px 文字按钮 */
.speed-btn {
  margin-top: $sp-8;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: $sp-4;
  font-size: $fs-12;
  border-radius: $r-8;
  background: $c-gray-100;
  border: 1px solid $c-line;
  color: $c-gray-600;
}

.speed-icon {
  width: 14px;
  height: 14px;
  color: $c-gray-600;
}

.speed-text {
  font-size: $fs-12;
  color: $c-gray-600;
}

</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="packageQuiz/adventure-map/adventure-map"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
