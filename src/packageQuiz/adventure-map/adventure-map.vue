<template>
  <view class="chapter-map-page">
    <!-- 导航栏组件 -->
    <NavBar :title="pageTitle" :boxShadow="true" @back="goBack" />

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <!-- 加载中状态 -->
    <view v-if="isLoading" class="loading">
      <text class="loading-icon">⏳</text>
      <text class="loading-text">正在加载{{ pageTitle }}...</text>
    </view>

    <view class="map-content" v-else-if="filteredUnitGroups.length > 0 || placeholderChapters.length > 0">
      <!-- 整册无题：显式空态，结构照常展示 -->
      <view v-if="questions.length === 0" class="volume-empty-banner">
        <text class="volume-empty-title">🚧 本册内容准备中</text>
        <text class="volume-empty-desc">题目正在补充，关卡暂不可进入</text>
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
              <text class="stat-value">{{ unlockedChapters.length }}</text>
              <text class="stat-label">已解锁章节</text>
            </view>
          </view>
          <view class="progress-bar">
            <view class="progress-fill" :style="{ width: progressPercent + '%' }"></view>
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
                <text class="chapter-icon">📖</text>
                <view class="chapter-info">
                  <text class="chapter-tag">{{ chapterTag }}</text>
                  <text class="chapter-name">{{ chapterNames[chapterTag] || '' }}</text>
                </view>
                <text v-if="isChapterPerfect(chapterTag)" class="chapter-perfect-badge">🚩</text>
                <text v-if="!isChapterUnlocked(chapterTag)" class="lock-icon">🔒</text>
              </view>

              <!-- 章节题目为空：显式空态，不渲染空关卡 -->
              <view v-if="getChapterLevelsData(chapterTag).length === 0" class="chapter-empty-state">
                <text class="chapter-empty-text">🚧 内容准备中</text>
              </view>

              <template v-else>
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
                  <text class="level-icon">
                    <text v-if="level.isBoss">👹</text>
                    <text v-else-if="level.levelNum === 1">🔍</text>
                    <text v-else-if="level.levelNum === 2">📜</text>
                  </text>
                  <text class="level-name">{{ level.name }}</text>
                  <view class="level-stars">
                    <text
                      v-for="n in 3"
                      :key="n"
                      class="star"
                      :class="{ active: getLevelStars(level.id) >= n }"
                    >⭐</text>
                  </view>
                  <text class="level-count">{{ level.questionCount }}题</text>
                  <!-- 速通挑战按钮 -->
                  <view v-if="isLevelCompleted(level.id)" class="speed-btn" @tap.stop="startSpeedChallenge(level)">
                    ⏱️ 速通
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
                v-if="getChallengeCount(chapterTag) >= CHALLENGE_MIN_QUESTIONS"
                class="challenge-row"
                @tap="startChallenge(chapterTag)"
              >
                <text class="challenge-icon">🏆</text>
                <view class="challenge-info">
                  <text class="challenge-name">挑战关</text>
                  <text class="challenge-desc">仅难度3/4 · 全对3星</text>
                </view>
                <view class="challenge-stars">
                  <text
                    v-for="n in 3"
                    :key="n"
                    class="star"
                    :class="{ active: getChallengeStars(chapterTag) >= n }"
                  >⭐</text>
                </view>
                <text class="challenge-count">{{ getChallengeCount(chapterTag) }}题</text>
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
                <text class="chapter-icon">📖</text>
                <view class="chapter-info">
                  <text class="chapter-tag">{{ chapterTag }}</text>
                  <text class="chapter-name">{{ chapterNames[chapterTag] || '课程内容待补充' }}</text>
                </view>
              </view>
              <view class="chapter-empty-state">
                <text class="chapter-empty-text">🚧 内容准备中 · 暂不可进入</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 整册无配置：显式空态 -->
    <view v-else-if="volumeAvailability === 'empty'" class="loading empty-state">
      <text class="loading-icon">🚧</text>
      <text class="loading-text">内容准备中</text>
      <text class="empty-hint">该册题目正在整理，敬请期待</text>
      <button class="retry-btn" @tap="goBack">返回册别选择</button>
    </view>

    <!-- 加载失败 -->
    <view v-else class="loading">
      <text class="loading-icon">❌</text>
      <text class="loading-text">加载失败，请重试</text>
      <button class="retry-btn" @tap="retryLoad">重新加载</button>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { isSubjectVisible, SUBJECT_UNAVAILABLE_TIP } from '../../utils/subjectVisibility'
import {
  loadQuestionsByVolume,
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
import { setAvailableLevelIds } from '../../utils/levelAvailability'
import { buildBossLevelQuestions } from '../../utils/levelUtils'
import { getVolumeTitle, getVolumeLabel, saveLastVolumeTitle } from '../../utils/volumeTitle'
import { useNavBar } from '../../composables/useNavBar'
import NavBar from '../../components/NavBar.vue'
import {
  countChallengeQuestions,
  getChallengeQuestions,
  getChallengeKey,
  CHALLENGE_MIN_QUESTIONS
} from '../../utils/challengeConfig'

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

const store = useGameStore()

// 当前学科和册别（从URL参数获取）
const currentSubject = ref('history')
const currentVolume = ref('upper')

// 数据
const questions = ref([])
const isLoading = ref(false)
// 册别内容状态：ready=有题；empty=题库为空；missing=未注册
const volumeAvailability = ref('ready')

// 解锁动画状态
const highlightLevelId = ref(null)
const newlyUnlockedId = ref(null)
const showUnlockAnimation = ref(false)

// setTimeout 引用，用于清理
const unlockTimer = ref(null)
const highlightTimer = ref(null)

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
  const isSection = currentSubject.value === 'biology' || currentSubject.value === 'chemistry'
  for (let n = range[0]; n <= range[1]; n++) {
    const tag = isSection ? `第${n}节` : `第${n}课`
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
  return getUnlockedChapters(store.unlockedLevels)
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

const getChapterProgress = (chapterTag) => {
  const levels = getChapterLevels(chapterTag, questions.value, currentSubject.value)
  const completed = levels.filter(l => isLevelCompleted(l.id)).length
  const stars = levels.reduce((sum, l) => sum + getLevelStars(l.id), 0)
  const maxStars = levels.length * 3
  return `${completed}/${levels.length}关 ⭐${stars}/${maxStars}`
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
  store.resetGame()
  store.startGame(challengeQuestionsData)
  uni.navigateTo({
    url: '/packageQuiz/game/game?mode=challenge' +
      '&chapter=' + encodeURIComponent(chapterTag) +
      '&subject=' + currentSubject.value +
      '&volume=' + mapVolumeToLoader(currentSubject.value, currentVolume.value)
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
  const finalQuestions = level.levelNum === 3
    ? buildBossLevelQuestions(level.id, levelQuestions, questions.value, store.wrongQuestions, stars)
    : levelQuestions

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
  // 从探险地图返回册别选择页
  uni.navigateBack({ delta: 1 })
}

// 册别到 volume 参数的映射
const mapVolumeToLoader = (subject, volume) => {
  if (subject === 'morality') {
    if (volume === 'upper') return 'morality7a'
    if (volume === 'lower') return 'morality7b'
    if (volume === 'grade8a') return 'morality8a'
    if (volume === 'grade8b') return 'morality8b'
    if (volume === 'grade9a') return 'morality9a'
    if (volume === 'grade9b') return 'morality9b'
    return volume
  }
  if (subject === 'geography') {
    if (volume === 'upper') return 'grade7a'
    if (volume === 'lower') return 'grade7b'
    if (volume === 'grade8a') return 'grade8a'
    if (volume === 'grade8b') return 'grade8b'
    return volume
  }
  // 生物 / 化学：volume 与 loader key 基本一致（upper/lower -> grade7a/grade7b）
  if (subject === 'biology' || subject === 'chemistry') {
    if (volume === 'upper') return 'grade7a'
    if (volume === 'lower') return 'grade7b'
    return volume
  }
  // history
  if (volume === 'upper') return 'grade7a'
  if (volume === 'lower') return 'grade7b'
  if (volume === 'grade8a') return 'grade8a'
  if (volume === 'grade8b') return 'grade8b'
  return volume
}

// 加载数据
const loadData = async () => {
  isLoading.value = true
  try {
    const volumeKey = mapVolumeToLoader(currentSubject.value, currentVolume.value)
    volumeAvailability.value = getVolumeAvailability(currentSubject.value, volumeKey)
    const data = await loadQuestionsByVolume(currentSubject.value, volumeKey)
    questions.value = Array.isArray(data) ? data : []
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

// 生物、化学已关闭：明确提示并回退到选科页，避免白屏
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

onLoad((options) => {
  pageOptions.value = options || {}
  const deepLevelId = options?.levelId || ''

  if (options?.subject && !isSubjectVisible(options.subject)) {
    blockClosedSubject()
    return
  }
  if (/^(bio|chem)-/.test(deepLevelId)) {
    blockClosedSubject()
    return
  }

  // 获取学科参数，默认历史
  if (options?.subject && ['history', 'morality', 'geography', 'biology', 'chemistry'].includes(options.subject)) {
    currentSubject.value = options.subject
  }

  // 获取册别参数，默认七上
  if (options?.volume && ['upper', 'lower', 'grade8a', 'grade8b', 'grade9a', 'grade9b'].includes(options.volume)) {
    currentVolume.value = options.volume
  }
})

onMounted(async () => {
  if (blockedBySubject.value) return
  const options = pageOptions.value

  // 按需加载对应册别的数据
  await loadData()

  volumeTitleReady.value = true
  persistVolumeTitle()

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

<style scoped>
.chapter-map-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.map-content {
  padding: 16px;
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 80vh;
  color: white;
  font-size: 16px;
}

.loading-icon {
  font-size: 48px;
  margin-bottom: 16px;
  display: block;
}

.loading-text {
  font-size: 16px;
  margin-bottom: 20px;
}

.retry-btn {
  background: white;
  color: #667eea;
  border-radius: 24px;
  padding: 12px 32px;
  font-size: 16px;
  font-weight: bold;
  border: none;
}

.empty-hint {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.75);
  margin-bottom: 20px;
}

.chapter-card.empty {
  background: rgba(255, 255, 255, 0.92);
}

.chapter-empty-state {
  padding: 14px 0 6px;
  text-align: center;
}

.chapter-empty-text {
  font-size: 13px;
  color: #999;
}

/* 整册无题：页面顶部统一空态 */
.volume-empty-banner {
  margin-bottom: 16px;
  padding: 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px dashed #d8d8d8;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.volume-empty-title {
  font-size: 15px;
  font-weight: 600;
  color: #666;
}

.volume-empty-desc {
  margin-top: 6px;
  font-size: 12px;
  color: #999;
}

/* 课号存在但题库缺失：占位卡不可进入 */
.chapter-card.placeholder {
  border-style: dashed;
  background: rgba(255, 255, 255, 0.72);
  opacity: 0.92;
}

/* 进度概览 */
.progress-overview {
  margin-bottom: 20px;
}

.progress-card {
  background: white;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.volume-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px dashed #e5e7eb;
}

.volume-title-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.volume-title-label {
  font-size: 12px;
  color: #999;
}

.volume-title-name {
  font-size: 20px;
  font-weight: bold;
  color: #667eea;
}

.volume-title-stars {
  font-size: 12px;
  color: #999;
}

.progress-title {
  font-size: 18px;
  font-weight: bold;
  color: #333;
  margin-bottom: 16px;
  display: block;
}

.progress-stats {
  display: flex;
  justify-content: space-around;
  margin-bottom: 16px;
}

.stat-item {
  text-align: center;
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: #667eea;
  display: block;
}

.stat-label {
  font-size: 12px;
  color: #999;
  margin-top: 4px;
  display: block;
}

.progress-bar {
  height: 8px;
  background: #e0e0e0;
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #667eea, #764ba2);
  border-radius: 4px;
  transition: width 0.3s ease;
}

/* 章节列表 */
.unit-section {
  margin-bottom: 24px;
}

.unit-header {
  margin-bottom: 12px;
}

.unit-name {
  font-size: 16px;
  font-weight: bold;
  color: white;
  background: rgba(255, 255, 255, 0.2);
  padding: 8px 16px;
  border-radius: 20px;
}

.chapters-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chapter-card {
  background: white;
  border-radius: 16px;
  padding: 12px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.chapter-card.locked {
  opacity: 0.7;
  background: #f5f5f5;
}

/* 课卡点亮：未通关保持灰，全通关变亮，全 3 星加旗 */
.chapter-card.chapter-todo {
  background: #eceef2;
  border: 2px solid transparent;
}

.chapter-card.chapter-cleared {
  background: #ffffff;
  border: 2px solid #10B981;
  box-shadow: 0 6px 20px rgba(16, 185, 129, 0.25);
}

.chapter-card.chapter-perfect {
  border-color: #F59E0B;
  box-shadow: 0 6px 22px rgba(245, 158, 11, 0.3);
}

.chapter-perfect-badge {
  font-size: 20px;
}

.chapter-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.chapter-icon {
  font-size: 32px;
}

.chapter-info {
  flex: 1;
}

.chapter-tag {
  font-size: 12px;
  color: #667eea;
  font-weight: bold;
  display: block;
}

.chapter-name {
  font-size: 15px;
  color: #333;
  font-weight: bold;
  display: block;
}

.lock-icon {
  font-size: 24px;
  color: #9CA3AF;
  filter: grayscale(1);
}

/* 关卡列表 */
.levels-row {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
}

/* 挑战关（独立入口，不占原有三关位置） */
.challenge-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  margin-bottom: 12px;
  border-radius: 12px;
  background: linear-gradient(135deg, #fff8e1, #ffecb3);
  border: 2px solid #ffc107;
}

.challenge-row.disabled {
  opacity: 0.6;
}

.challenge-icon {
  font-size: 22px;
}

.challenge-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.challenge-name {
  font-size: 14px;
  font-weight: bold;
  color: #8d6e00;
}

.challenge-desc {
  font-size: 11px;
  color: #9e7d00;
}

.challenge-stars {
  font-size: 12px;
}

.challenge-count {
  font-size: 11px;
  color: #8d6e00;
}

.level-node {
  flex: 1;
  background: #f8f9fa;
  border-radius: 12px;
  padding: 12px 8px;
  text-align: center;
  transition: all 0.2s ease;
  border: 2px solid transparent;
  position: relative;
}

.level-node.locked {
  opacity: 1;
  background: #E5E7EB;
}

.level-node.locked .level-name {
  color: #6B7280;
}

.level-node.locked .level-count {
  color: #6B7280;
}

.level-node.locked .level-icon {
  filter: grayscale(1);
  opacity: 0.7;
}

.level-node.locked .star {
  opacity: 0.3;
}

.level-node.completed {
  background: #ECFDF5;
  border-color: #10B981;
}

.level-node.completed .level-name {
  color: #047857;
}

.level-node.completed .level-count {
  color: #047857;
}

.level-node.in-progress {
  background: #fff3cd;
  border-color: #ffc107;
  animation: pulse 2s infinite;
}

.level-node.boss:not(.locked) {
  background: #7C3AED;
  color: white;
}

.level-node.boss.completed:not(.locked) {
  background: linear-gradient(135deg, #10B981, #047857);
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.02); }
}

.level-icon {
  font-size: 24px;
  margin-bottom: 4px;
  display: block;
}

.level-name {
  font-size: 12px;
  color: #666;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: block;
}

.level-node.boss:not(.locked) .level-name {
  color: white;
}

.level-stars {
  font-size: 14px;
  margin-bottom: 2px;
}

.star {
  opacity: 0.3;
}

.star.active {
  opacity: 1;
}

.level-count {
  font-size: 12px;
  color: #6B7280;
  display: block;
}

.level-node.boss:not(.locked) .level-count {
  color: rgba(255, 255, 255, 0.8);
}

/* 高亮和解锁动画 */
.level-node.highlight {
  box-shadow: 0 0 20px rgba(102, 126, 234, 0.6);
  transition: box-shadow 0.3s ease;
}

.level-node.just-unlocked {
  animation: unlockBounce 0.6s ease;
  border-color: #ffd700 !important;
  box-shadow: 0 0 25px rgba(255, 215, 0, 0.5);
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
  background: rgba(255, 215, 0, 0.15);
  border-radius: 12px;
  animation: unlockFadeIn 0.5s ease;
  z-index: 10;
  pointer-events: none;
}

.unlock-sparkle {
  font-size: 28px;
  animation: sparkleRotate 1s ease infinite;
  display: block;
}

.unlock-text {
  font-size: 12px;
  font-weight: bold;
  color: #ffd700;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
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
  padding-top: 8px;
  border-top: 1px dashed #ddd;
}

.progress-text {
  font-size: 12px;
  color: #666;
}

/* 速通挑战按钮：并入关卡行，44px 文字按钮 */
.speed-btn {
  margin-top: 8px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  border-radius: 8px;
  background: #F3F4F6;
  border: 1px solid #E5E7EB;
  color: #374151;
}
</style>
