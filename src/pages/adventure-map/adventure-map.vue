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

    <view class="map-content" v-else-if="questions.length > 0">
      <!-- 探险进度概览 -->
      <view class="progress-overview">
        <view class="progress-card">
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
              :class="{ locked: !isChapterUnlocked(chapterTag) }"
            >
              <view class="chapter-header">
                <text class="chapter-icon">📖</text>
                <view class="chapter-info">
                  <text class="chapter-tag">{{ chapterTag }}</text>
                  <text class="chapter-name">{{ chapterNames[chapterTag] || '' }}</text>
                </view>
                <text v-if="!isChapterUnlocked(chapterTag)" class="lock-icon">🔒</text>
              </view>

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
                    ⏱️
                  </view>
                  <!-- 解锁动画覆盖层 -->
                  <view v-if="showUnlockAnimation && newlyUnlockedId === level.id" class="unlock-overlay">
                    <text class="unlock-sparkle">✨</text>
                    <text class="unlock-text">已解锁!</text>
                  </view>
                </view>
              </view>

              <!-- 章节进度 -->
              <view class="chapter-progress">
                <text class="progress-text">{{ getChapterProgress(chapterTag) }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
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
import { onLoad, onUnload } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import {
  loadQuestionsByVolume,
  getChapterNames,
  getUnitGroups,
  getChapterLevels,
  getLevelQuestions,
  getUnlockedChapters,
  getVolumeConfig,
  parseLevelId,
  buildLevelId
} from '../../utils/questionLoader'
import { useNavBar } from '../../composables/useNavBar'
import NavBar from '../../components/NavBar.vue'

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

const store = useGameStore()

// 当前学科和册别（从URL参数获取）
const currentSubject = ref('history')
const currentVolume = ref('upper')

// 数据
const questions = ref([])
const isLoading = ref(false)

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

// 学科名称映射
const subjectNames = {
  history: '历史',
  morality: '道法',
  geography: '地理'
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

const getChapterProgress = (chapterTag) => {
  const levels = getChapterLevels(chapterTag, questions.value, currentSubject.value)
  const completed = levels.filter(l => isLevelCompleted(l.id)).length
  const stars = levels.reduce((sum, l) => sum + getLevelStars(l.id), 0)
  const maxStars = levels.length * 3
  return `${completed}/${levels.length}关 ⭐${stars}/${maxStars}`
}

const startLevel = (level) => {
  if (!isLevelUnlocked(level.id)) return

  const levelQuestions = getLevelQuestions(level.id, questions.value)
  if (levelQuestions.length === 0) return

  store.startLevel(level.id, levelQuestions)

  uni.navigateTo({
    url: '/pages/game/game?mode=level&levelId=' + level.id + '&chapter=' + encodeURIComponent(level.chapter) + '&subject=' + currentSubject.value
  })
}

const startSpeedChallenge = (level) => {
  if (!isLevelCompleted(level.id)) return

  const levelQuestions = getLevelQuestions(level.id, questions.value)
  if (levelQuestions.length === 0) return

  store.startLevel(level.id + '-speed', levelQuestions)

  uni.navigateTo({
    url: '/pages/game/game?mode=speed&levelId=' + level.id + '&chapter=' + encodeURIComponent(level.chapter) + '&timeLimit=60' + '&subject=' + currentSubject.value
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
    return volume
  }
  if (subject === 'geography') {
    if (volume === 'upper') return 'grade7a'
    if (volume === 'lower') return 'grade7b'
    if (volume === 'grade8a') return 'grade8a'
    if (volume === 'grade8b') return 'grade8b'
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
    const data = await loadQuestionsByVolume(currentSubject.value, volumeKey)
    questions.value = Array.isArray(data) ? data : []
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

// 初始化
const pageOptions = ref({})

onLoad((options) => {
  pageOptions.value = options || {}

  // 获取学科参数，默认历史
  if (options?.subject && ['history', 'morality', 'geography'].includes(options.subject)) {
    currentSubject.value = options.subject
  }

  // 获取册别参数，默认七上
  if (options?.volume && ['upper', 'lower', 'grade8a', 'grade8b'].includes(options.volume)) {
    currentVolume.value = options.volume
  }
})

onMounted(async () => {
  const options = pageOptions.value

  // 按需加载对应册别的数据
  await loadData()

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
  padding: 16px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.chapter-card.locked {
  opacity: 0.7;
  background: #f5f5f5;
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
}

/* 关卡列表 */
.levels-row {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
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
  opacity: 0.85;
  background: linear-gradient(135deg, #ff6b6b, #ee5a5a);
}

.level-node.locked .level-name {
  color: rgba(255, 255, 255, 0.9);
}

.level-node.locked .level-count {
  color: rgba(255, 255, 255, 0.7);
}

.level-node.locked .star {
  opacity: 0.4;
}

.level-node.completed {
  background: #d4edda;
  border-color: #28a745;
}

.level-node.in-progress {
  background: #fff3cd;
  border-color: #ffc107;
  animation: pulse 2s infinite;
}

.level-node.boss {
  background: linear-gradient(135deg, #ff6b6b, #ee5a5a);
  color: white;
}

.level-node.boss.completed {
  background: linear-gradient(135deg, #28a745, #20c997);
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
  font-size: 11px;
  color: #666;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: block;
}

.level-node.boss .level-name {
  color: white;
}

.level-stars {
  font-size: 10px;
  margin-bottom: 2px;
}

.star {
  opacity: 0.3;
}

.star.active {
  opacity: 1;
}

.level-count {
  font-size: 10px;
  color: #999;
  display: block;
}

.level-node.boss .level-count {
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

/* 速通挑战按钮 */
.speed-btn {
  position: absolute;
  top: 4px;
  right: 4px;
  font-size: 14px;
  padding: 2px;
  border-radius: 4px;
  background: rgba(255, 107, 107, 0.2);
}
</style>
