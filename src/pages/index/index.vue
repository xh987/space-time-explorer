<template>
  <view class="home">
    <!-- 首次加载遮罩，防止空白页面 -->
    <view v-if="!isReady" class="loading-screen">
      <text class="loading-icon">🚀</text>
      <text class="loading-text">时空探险家加载中...</text>
    </view>

    <!-- 安全区域占位 -->
    <view :style="{ height: statusBarHeight + 'px' }"></view>

    <!-- 用户信息 + 经验条 + 时空探险家 合并区域 -->
    <view class="top-section">
      <!-- 用户信息 -->
      <view class="user-header">
        <view class="avatar">
          <text class="avatar-icon">👤</text>
        </view>
        <view class="user-info">
          <view class="nickname">{{ store.user.nickname }}</view>
          <view class="level">Lv.{{ store.user.level }} 时空学徒</view>
        </view>
        <view class="resources">
          <view class="resource-item">
            <text>💎</text>
            <text>{{ store.user.coins }}</text>
          </view>
        </view>
      </view>

      <!-- 经验条 -->
      <view class="exp-bar">
        <view class="exp-progress" :style="{ width: expPercent + '%' }"></view>
        <text class="exp-text">EXP: {{ store.user.exp % 100 }}/100</text>
      </view>

      <!-- 时空探险家 - 缩小版 -->
      <view class="game-title-mini">
        <text class="title-text-mini">时空探险家</text>
        <text class="title-desc-mini">在探险中学习历史与地理</text>
      </view>

      <!-- 闯关模式入口 - 缩小版 -->
      <view class="adventure-mode-mini">
        <view class="adventure-card" @tap="goToChapterMap">
          <view class="adventure-content">
            <text class="adventure-icon">🗺️</text>
            <view class="adventure-info">
              <view class="adventure-title">时空探险</view>
              <view class="adventure-desc">闯关模式 - {{ unlockedLevelsCount }}/{{ totalLevelsCount }}关</view>
              <view class="adventure-progress">
                <view class="progress-bar-mini">
                  <view class="progress-fill-mini" :style="{ width: adventureProgress + '%' }"></view>
                </view>
                <text class="progress-text">{{ adventureProgress }}%</text>
              </view>
            </view>
            <text class="adventure-arrow">></text>
          </view>
        </view>
      </view>
    </view>

    <!-- 主内容区 -->
    <view class="main-content">
      <!-- 六宫格功能区 -->
      <view class="main-grid">
        <view class="grid-row">
          <view class="grid-item challenge-item" @tap="handleDailyClick">
            <text class="grid-icon">🔥</text>
            <text class="grid-title">每日挑战</text>
            <text class="grid-desc">连续{{ store.streakDays }}天</text>
          </view>
          <view class="grid-item recommend-item" @tap="handleRecommendClick">
            <text class="grid-icon">🤖</text>
            <text class="grid-title">智能推荐</text>
            <text class="grid-desc">{{ recommendations.weakChapters.length }}个薄弱章节</text>
          </view>
        </view>
        <view class="grid-row">
          <view class="grid-item quick-item" @tap="showQuickPopup = true">
            <text class="grid-icon">⚡</text>
            <text class="grid-title">快速开始</text>
            <text class="grid-desc">已解锁{{ unlockedQuestionCount }}题</text>
          </view>
          <view class="grid-item chapter-item" @tap="showChapterPopup = true">
            <text class="grid-icon">📚</text>
            <text class="grid-title">章节练习</text>
            <text class="grid-desc">{{ unlockedChaptersCount }}/20章</text>
          </view>
        </view>
        <view class="grid-row">
          <view class="grid-item card-item" @tap="goToCardCollection">
            <text class="grid-icon">📜</text>
            <text class="grid-title">知识图鉴</text>
            <text class="grid-desc">{{ collectedCardCount }}/{{ totalCardCount }}张</text>
          </view>
          <view class="grid-item timeline-item" @tap="goToTimeline">
            <text class="grid-icon">📅</text>
            <text class="grid-title">历史时间轴</text>
            <text class="grid-desc">{{ timelineProgress.unlocked }}/{{ timelineProgress.total }}个</text>
          </view>
        </view>
      </view>

      <!-- 自适应难度显示 -->
      <view class="adaptive-difficulty" v-if="store.answers.length >= 5">
        <view class="adaptive-header">
          <text class="adaptive-label">🎯 自适应难度</text>
          <text class="adaptive-value" :class="'diff-' + recommendedDifficulty">
            {{ difficultyNames[recommendedDifficulty] }}
          </text>
        </view>
        <view class="adaptive-desc">
          根据你最近{{ Math.min(store.answers.length, 10) }}题的正确率自动推荐
        </view>
      </view>

      <!-- 统计信息 -->
      <view class="stats">
        <view class="stat-item">
          <text class="stat-value">{{ totalQuestions }}</text>
          <text class="stat-label">已答题</text>
        </view>
        <view class="stat-item">
          <text class="stat-value">{{ correctRate }}%</text>
          <text class="stat-label">正确率</text>
        </view>
        <view class="stat-item">
          <text class="stat-value">{{ store.wrongQuestions.length }}</text>
          <text class="stat-label">错题本</text>
        </view>
      </view>
    </view>

    <!-- 快速开始弹窗 -->
    <view class="popup-mask" v-if="showQuickPopup" @tap="showQuickPopup = false">
      <view class="popup-bottom" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">⚡ 快速开始</text>
          <text class="popup-subtitle">已解锁 {{ unlockedQuestionCount }} 题</text>
        </view>
        <scroll-view scroll-y class="popup-scroll">
          <view class="quick-options">
            <view class="quick-option" @tap="startRandom(10); showQuickPopup = false" :class="{ disabled: unlockedQuestionCount < 10 }">
              <view class="option-icon" style="background: linear-gradient(135deg, #667eea, #764ba2);">
                <text>🔀</text>
              </view>
              <view class="option-info">
                <text class="option-title">随机10题</text>
                <text class="option-desc">快速练习</text>
              </view>
            </view>
            <view class="quick-option" @tap="startRandom(20); showQuickPopup = false" :class="{ disabled: unlockedQuestionCount < 20 }">
              <view class="option-icon" style="background: linear-gradient(135deg, #f093fb, #f5576c);">
                <text>🔥</text>
              </view>
              <view class="option-info">
                <text class="option-title">随机20题</text>
                <text class="option-desc">深度练习</text>
              </view>
            </view>
            <view class="quick-option" @tap="startWrongMode(); showQuickPopup = false" :class="{ disabled: store.wrongQuestions.length === 0 }">
              <view class="option-icon" style="background: linear-gradient(135deg, #FF9F43, #F9CA24);">
                <text>✏️</text>
              </view>
              <view class="option-info">
                <text class="option-title">错题重练</text>
                <text class="option-desc">{{ store.wrongQuestions.length }}道错题</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 章节选择弹窗 -->
    <view class="popup-mask" v-if="showChapterPopup" @tap="showChapterPopup = false">
      <view class="popup-bottom chapter-popup" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">📚 章节练习</text>
          <text class="popup-subtitle">选择已解锁的章节</text>
        </view>
        <scroll-view scroll-y class="popup-scroll chapter-scroll">
          <view v-for="unit in unitGroups" :key="unit.name" class="unit-group">
            <text class="unit-name">{{ unit.name }}</text>
            <view class="chapter-grid-popup">
              <view
                v-for="chapter in unit.chapters"
                :key="chapter"
                class="chapter-card-popup"
                :class="{ locked: !isChapterUnlocked(chapter) }"
                @tap="isChapterUnlocked(chapter) && startChapter(chapter); showChapterPopup = false"
              >
                <text v-if="!isChapterUnlocked(chapter)" class="chapter-lock">🔒</text>
                <text class="chapter-tag">{{ chapter }}</text>
                <text class="chapter-name">{{ chapterNames[chapter] || chapter }}</text>
                <text class="chapter-count">{{ getChapterCount(chapter) }}题</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useGameStore } from '../../stores'
import { loadAllQuestions, getChapterList, chapterNames, unitGroups, difficultyNames, filterUnlockedQuestions, getUnlockedChapters } from '../../utils/questionLoader'
import { knowledgeCards } from '../../utils/knowledgeCards'
import { getUnlockProgress } from '../../utils/timelineData'
import { generateRecommendations, recommendDifficulty } from '../../utils/smartAnalysis'

const store = useGameStore()

// 获取状态栏高度
const statusBarHeight = ref(0)
const systemInfo = uni.getSystemInfoSync()
statusBarHeight.value = systemInfo.statusBarHeight || 0

const showQuickPopup = ref(false)
const showChapterPopup = ref(false)
const chapterCounts = ref({})
const allQuestions = ref([])
const isReady = ref(false)

const expPercent = computed(() => store.user.exp % 100)

const totalQuestions = computed(() => store.answers.length)

const correctRate = computed(() => {
  if (store.answers.length === 0) return 0
  const correct = store.answers.filter(a => a.isCorrect).length
  return Math.round((correct / store.answers.length) * 100)
})

const hasCheckedInToday = computed(() => {
  if (!store.lastCheckInDate) return false
  const today = new Date().toDateString()
  return store.lastCheckInDate === today
})

const recommendations = computed(() => generateRecommendations(store))

const recommendedDifficulty = computed(() => recommendDifficulty(store.answers))

const totalLevelsCount = computed(() => {
  // 计算所有已开发册别的总关卡数
  return unitGroups.reduce((total, unit) => {
    return total + unit.chapters.length * 3
  }, 0)
})

const unlockedLevelsCount = computed(() => store.unlockedLevels.length)

const adventureProgress = computed(() => {
  const completed = Object.values(store.levelProgress).filter(p => p.completed).length
  const total = totalLevelsCount.value
  return total > 0 ? Math.round((completed / total) * 100) : 0
})

const unlockedChaptersList = computed(() => getUnlockedChapters(store.unlockedLevels))

const unlockedChaptersCount = computed(() => getUnlockedChapters(store.unlockedLevels).length)

const unlockedQuestionCount = computed(() => {
  if (!allQuestions.value || allQuestions.value.length === 0) return 0
  return filterUnlockedQuestions(allQuestions.value, store.unlockedLevels).length
})

const isChapterUnlocked = (chapterTag) => unlockedChaptersList.value.includes(chapterTag)

const handleDailyClick = () => {
  if (hasCheckedInToday.value) {
    uni.showToast({ title: '今日已打卡', icon: 'none' })
  } else {
    startDailyChallenge()
  }
}

const getChapterCount = (chapter) => chapterCounts.value[chapter] || 0

function buildQuery(overrides = {}) {
  const query = { count: store.questionCount || 10 }
  if (store.useAdaptive && store.difficulty === 0 && store.answers.length >= 5) {
    query.difficulty = recommendedDifficulty.value
    query.adaptive = '1'
  } else if (store.difficulty > 0) {
    query.difficulty = store.difficulty
  }
  if (store.questionType) query.type = store.questionType
  return { ...query, ...overrides }
}

const startRandom = (count) => {
  if (unlockedQuestionCount.value < count) {
    uni.showToast({ title: `已解锁题目不足 ${count} 题`, icon: 'none' })
    return
  }
  const query = buildQuery({ mode: 'random', count, unlockedOnly: '1' })
  uni.navigateTo({ url: '/pages/game/game?' + Object.entries(query).map(([k, v]) => `${k}=${v}`).join('&') })
}

const startWrongMode = () => {
  if (store.wrongQuestions.length === 0) return
  uni.navigateTo({ url: '/pages/game/game?mode=wrong' })
}

const startChapter = (chapter) => {
  const query = buildQuery({ chapter, unlockedOnly: '1' })
  uni.navigateTo({ url: '/pages/game/game?' + Object.entries(query).map(([k, v]) => `${k}=${v}`).join('&') })
}

const goToChapterMap = () => {
  uni.navigateTo({ url: '/pages/volume-select/volume-select' })
}

const goToCardCollection = () => {
  uni.navigateTo({ url: '/pages/cards/cards' })
}

const goToTimeline = () => {
  uni.switchTab({ url: '/pages/timeline/timeline' })
}

const handleRecommendClick = () => {
  if (recommendations.value.suggestedMode === 'wrong') {
    startWrongMode()
  } else if (recommendations.value.suggestedMode === 'chapter' && recommendations.value.suggestedChapters.length > 0) {
    startChapter(recommendations.value.suggestedChapters[0])
  } else if (recommendations.value.suggestedMode === 'daily') {
    startDailyChallenge()
  } else {
    startRandom(10)
  }
}

const totalCardCount = computed(() => Object.keys(knowledgeCards).length)

const collectedCardCount = computed(() => {
  const unlocked = getUnlockedChapters(store.unlockedLevels)
  return unlocked.filter(ch => knowledgeCards[ch]).length
})

const timelineProgress = computed(() => getUnlockProgress(store.unlockedLevels))

const startDailyChallenge = () => {
  if (unlockedQuestionCount.value < 10) {
    uni.showToast({ title: '已解锁题目不足 10 题', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/game/game?mode=daily&count=10&unlockedOnly=1' })
}

onMounted(async () => {
  try {
    allQuestions.value = await loadAllQuestions()
    const chapters = getChapterList(allQuestions.value)
    chapters.forEach(ch => {
      chapterCounts.value[ch.tag] = ch.count
    })
  } catch (e) {
    console.error('预加载题库失败:', e)
  } finally {
    // 无论加载成功或失败，都标记为就绪，避免空白页面
    isReady.value = true
  }
})
</script>

<style scoped>
.home {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 0 32rpx 80rpx;
}

/* 顶部合并区域 */
.top-section {
  padding-top: 16rpx;
  margin-bottom: 24rpx;
}

.user-header {
  display: flex;
  align-items: center;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 24rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 16rpx;
}

.avatar { margin-right: 16rpx; }
.avatar-icon { font-size: 56rpx; }

.user-info { flex: 1; }
.nickname { font-size: 30rpx; font-weight: bold; color: #333; }
.level { font-size: 24rpx; color: #666; margin-top: 4rpx; }

.resources { display: flex; align-items: center; }
.resource-item { display: flex; align-items: center; gap: 6rpx; font-size: 28rpx; font-weight: bold; color: #FF9F43; }

.exp-bar {
  position: relative;
  height: 36rpx;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 18rpx;
  overflow: hidden;
  margin-bottom: 16rpx;
}

.exp-progress {
  height: 100%;
  background: linear-gradient(90deg, #2ECC71, #27AE60);
  border-radius: 18rpx;
  transition: width 0.3s ease;
}

.exp-text {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 20rpx;
  color: white;
  font-weight: bold;
  text-shadow: 0 2rpx 4rpx rgba(0, 0, 0, 0.3);
}

/* 缩小版标题 */
.game-title-mini {
  text-align: center;
  margin-bottom: 16rpx;
}

.title-text-mini {
  font-size: 40rpx;
  font-weight: bold;
  color: white;
  display: block;
  margin-bottom: 4rpx;
}

.title-desc-mini {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.8);
}

/* 缩小版闯关入口 */
.adventure-mode-mini {
  margin-bottom: 0;
}

.adventure-card {
  position: relative;
  background: linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%);
  border-radius: 24rpx;
  padding: 24rpx;
  overflow: hidden;
}

.adventure-content {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.adventure-icon { font-size: 56rpx; }

.adventure-info { flex: 1; color: white; }
.adventure-title { font-size: 30rpx; font-weight: bold; margin-bottom: 4rpx; }
.adventure-desc { font-size: 22rpx; opacity: 0.9; margin-bottom: 8rpx; }

.adventure-progress { display: flex; align-items: center; gap: 12rpx; }
.progress-bar-mini {
  flex: 1; height: 10rpx;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 5rpx; overflow: hidden;
}
.progress-fill-mini {
  height: 100%; background: white;
  border-radius: 5rpx; transition: width 0.3s ease;
}
.progress-text { font-size: 22rpx; font-weight: bold; min-width: 60rpx; text-align: right; }
.adventure-arrow { color: white; font-size: 36rpx; }

/* 主内容区 */
.main-content {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 32rpx;
  padding: 40rpx 32rpx;
}

/* 六宫格布局 */
.main-grid {
  display: flex; flex-direction: column;
  gap: 24rpx; margin-bottom: 40rpx;
}
.grid-row {
  display: grid; grid-template-columns: repeat(2, 1fr);
  gap: 24rpx;
}
.grid-item {
  border-radius: 32rpx; padding: 40rpx 32rpx;
  text-align: center;
}
.grid-icon { font-size: 64rpx; display: block; margin-bottom: 16rpx; }
.grid-title { font-size: 32rpx; font-weight: bold; display: block; margin-bottom: 8rpx; color: white; }
.grid-desc { font-size: 24rpx; display: block; opacity: 0.9; color: white; }

.challenge-item { background: linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%); }
.recommend-item { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); }
.quick-item { background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); }
.chapter-item { background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); }
.card-item { background: linear-gradient(135deg, #fa709a 0%, #fee140 100%); }
.timeline-item { background: linear-gradient(135deg, #30cfd0 0%, #330867 100%); }

/* 自适应难度 */
.adaptive-difficulty {
  background: linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%);
  border-radius: 24rpx; padding: 32rpx; margin-bottom: 40rpx;
}
.adaptive-header {
  display: flex; justify-content: space-between;
  align-items: center; margin-bottom: 16rpx;
}
.adaptive-label { font-size: 30rpx; font-weight: bold; color: #333; }
.adaptive-value {
  font-size: 28rpx; font-weight: bold;
  padding: 8rpx 24rpx; border-radius: 24rpx;
}
.adaptive-value.diff-1 { background: #d4edda; color: #155724; }
.adaptive-value.diff-2 { background: #fff3cd; color: #856404; }
.adaptive-value.diff-3 { background: #f8d7da; color: #721c24; }
.adaptive-desc { font-size: 26rpx; color: #666; }

/* 统计信息 */
.stats {
  display: flex; justify-content: space-around;
  padding-top: 48rpx; border-top: 2rpx solid #eee;
}
.stat-item { text-align: center; }
.stat-value { font-size: 56rpx; font-weight: bold; color: #667eea; display: block; margin-bottom: 8rpx; }
.stat-label { font-size: 28rpx; color: #999; display: block; }

/* 弹窗 */
.popup-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5); z-index: 999;
  display: flex; align-items: flex-end;
}
.popup-bottom {
  width: 100%; max-height: 70vh;
  background: white; border-radius: 48rpx 48rpx 0 0;
  overflow: hidden;
}
.popup-header {
  padding: 40rpx; text-align: center;
  border-bottom: 2rpx solid #eee;
}
.popup-title { font-size: 36rpx; font-weight: bold; color: #333; display: block; }
.popup-subtitle { font-size: 26rpx; color: #999; display: block; margin-top: 8rpx; }
.popup-scroll { max-height: 55vh; }
.chapter-scroll { max-height: 70vh; }

.quick-options { padding: 32rpx; display: flex; flex-direction: column; gap: 24rpx; }
.quick-option {
  display: flex; align-items: center; gap: 32rpx;
  padding: 32rpx; background: #f8f9fa; border-radius: 24rpx;
}
.quick-option.disabled { opacity: 0.5; }
.option-icon {
  width: 96rpx; height: 96rpx; border-radius: 24rpx;
  display: flex; align-items: center; justify-content: center;
  color: white; font-size: 48rpx;
}
.option-info { flex: 1; }
.option-title { font-size: 32rpx; font-weight: bold; color: #333; display: block; }
.option-desc { font-size: 26rpx; color: #999; display: block; margin-top: 4rpx; }

.unit-group { padding: 32rpx; }
.unit-name { font-size: 30rpx; font-weight: bold; color: #333; display: block; margin-bottom: 24rpx; }
.chapter-grid-popup {
  display: grid; grid-template-columns: repeat(2, 1fr);
  gap: 20rpx; margin-bottom: 32rpx;
}
.chapter-card-popup {
  padding: 24rpx; background: #f8f9fa; border-radius: 24rpx;
  text-align: center;
}
.chapter-card-popup.locked { opacity: 0.5; }
.chapter-lock { font-size: 40rpx; display: block; margin-bottom: 8rpx; }
.chapter-tag { font-size: 24rpx; color: #667eea; font-weight: bold; display: block; margin-bottom: 8rpx; }
.chapter-name {
  font-size: 26rpx; color: #333; line-height: 1.4;
  margin-bottom: 8rpx;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.chapter-count { font-size: 24rpx; color: #999; display: block; }

/* 首次加载遮罩 */
.loading-screen {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  gap: 20rpx;
}
.loading-icon {
  font-size: 80rpx;
  animation: bounce 1s ease infinite;
}
.loading-text {
  font-size: 32rpx;
  color: white;
  font-weight: bold;
}
@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-20rpx); }
}
</style>
