<template>
  <view class="result-page">
    <!-- 庆祝动画层 -->
    <view v-if="showCelebration" class="celebration-layer">
      <view class="star-burst" v-for="n in 5" :key="n" :class="'star-' + n">⭐</view>
    </view>

    <!-- 自定义导航栏 -->
    <view class="nav-bar" :style="{ paddingTop: statusBarHeight + 'px', height: (statusBarHeight + 88) + 'px' }">
      <view class="nav-content">
        <view class="nav-back" @tap="goHome">
          <text class="back-icon">←</text>
        </view>
        <text class="nav-title">{{ showCardModal ? '获得知识卡片' : '答题结果' }}</text>
        <view class="nav-placeholder"></view>
      </view>
    </view>

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: (statusBarHeight + 88) + 'px' }"></view>

    <!-- Boss关卡：获得卡片按钮页面 -->
    <view v-if="isBossLevel && !showCardModal" class="get-card-section">
      <view class="boss-complete-animation">
        <text class="boss-icon">👹</text>
        <text class="boss-title">Boss关卡通关！</text>
        <text class="boss-subtitle">恭喜你击败了本课最强挑战</text>
      </view>

      <view class="reward-preview">
        <view class="reward-item-large">
          <text class="reward-icon-large">⭐</text>
          <text class="reward-text-large">+{{ earnedExp }} 经验</text>
        </view>
        <view class="reward-item-large">
          <text class="reward-icon-large">💎</text>
          <text class="reward-text-large">+{{ earnedCoins }} 金币</text>
        </view>
      </view>

      <view class="card-preview">
        <text class="card-hint">📜 发现知识卡片</text>
        <view class="card-glow"></view>
      </view>

      <button class="btn-get-card" @tap="showKnowledgeCard">
        <text class="btn-icon">🎁</text>
        <text>获得知识卡片</text>
      </button>

      <button class="btn-skip" @tap="skipCardAndContinue">
        跳过，直接继续
      </button>
    </view>

    <!-- 知识卡片弹窗 -->
    <view v-if="showCardModal" class="card-modal-overlay" @tap="closeCardModal">
      <view class="card-modal" @tap.stop>
        <!-- 卡片获得动画 -->
        <view class="card-reveal-animation">
          <text class="reveal-emoji">✨</text>
          <text class="reveal-title">获得知识卡片</text>
        </view>

        <!-- 知识卡片展示 -->
        <view v-if="knowledgeCard" class="knowledge-card-display">
          <view class="knowledge-card-paper">
            <!-- 卡片头部 -->
            <view class="card-paper-header">
              <view class="card-paper-icon">
                <text>{{ getCardIcon(chapter) }}</text>
              </view>
              <view class="card-paper-title-wrap">
                <text class="card-paper-title">{{ knowledgeCard.title }}</text>
                <view class="card-paper-period">
                  <text>{{ knowledgeCard.period }}</text>
                </view>
              </view>
            </view>

            <!-- 分隔线 -->
            <view class="card-paper-divider"></view>

            <!-- 核心知识点 -->
            <scroll-view class="card-paper-scroll" scroll-y>
              <view class="card-paper-section">
                <view class="card-paper-section-title">
                  <text class="section-title-icon">📌</text>
                  <text>核心知识点</text>
                </view>
                <view class="card-paper-points">
                  <view v-for="(point, index) in knowledgeCard.keyPoints" :key="index" class="card-paper-point">
                    <view class="point-badge">
                      <text>{{ index + 1 }}</text>
                    </view>
                    <text class="point-content">{{ point }}</text>
                  </view>
                </view>
              </view>

              <!-- 知识总结 -->
              <view class="card-paper-section">
                <view class="card-paper-section-title">
                  <text class="section-title-icon">💡</text>
                  <text>知识总结</text>
                </view>
                <view class="card-paper-summary">
                  <text>{{ knowledgeCard.summary }}</text>
                </view>
              </view>
            </scroll-view>
          </view>
        </view>

        <!-- 操作按钮 -->
        <view class="card-modal-actions">
          <button class="btn-share-card" open-type="share" @tap="onShare">
            <text class="btn-share-icon">📤</text>
            <text>分享给好友</text>
          </button>
          <button class="btn-save-card" @tap="saveCardAndContinue">
            <text class="btn-save-icon">🎉</text>
            <text>收下卡片</text>
          </button>
        </view>
      </view>
    </view>

    <!-- 普通结算页面 -->
    <view v-if="!isBossLevel || cardViewed" class="result-content">
      <!-- 得分卡片 -->
      <view class="score-card">
        <text class="score-title">本次得分</text>
        <text class="score-value">{{ store.score || 0 }}</text>
        <view class="score-detail">
          <text>答对 {{ safeCorrectCount }} 题</text>
          <text>答错 {{ safeWrongCount }} 题</text>
          <text>正确率 {{ accuracy }}%</text>
        </view>
        <text v-if="(store.maxCombo || 0) > 1" class="combo-info">最高连击: {{ store.maxCombo || 0 }}</text>
      </view>

      <!-- 经验奖励 -->
      <view class="reward-section">
        <text class="reward-title">获得奖励</text>
        <view class="reward-items">
          <view class="reward-item">
            <text class="reward-icon">⭐</text>
            <text class="reward-text">+{{ earnedExp }} 经验</text>
          </view>
          <view class="reward-item">
            <text class="reward-icon">💎</text>
            <text class="reward-text">+{{ earnedCoins }} 金币</text>
          </view>
        </view>
      </view>

      <!-- 每题回顾 -->
      <view class="review-section">
        <view class="review-title" @tap="showReview = !showReview">
          <text>答题回顾</text>
          <text>{{ showReview ? '^' : 'v' }}</text>
        </view>
        <view v-if="showReview" class="review-list">
          <view
            v-for="(record, index) in answerRecords"
            :key="index"
            class="review-item"
            :class="{ 'review-correct': record.isCorrect, 'review-wrong': !record.isCorrect }"
          >
            <view class="review-header">
              <text class="review-index">{{ index + 1 }}</text>
              <text class="review-status">
                {{ record.isCorrect ? '正确' : '错误' }}
              </text>
            </view>
            <view v-if="record.question" class="review-body">
              <text class="review-question">{{ record.question.content }}</text>
              <view v-if="!record.isCorrect" class="review-answer-info">
                <text class="your-answer">你的答案: {{ formatUserAnswer(record) }}</text>
                <text class="correct-answer-text">正确答案: {{ formatCorrectAnswer(record.question) }}</text>
              </view>
              <text v-if="record.question.explanation" class="review-explanation">
                {{ record.question.explanation }}
              </text>
            </view>
          </view>
        </view>
      </view>

      <!-- 成就解锁 -->
      <view v-if="newAchievements.length > 0" class="achievement-section">
        <text class="achievement-title">🏆 解锁新成就</text>
        <view class="achievement-list">
          <view
            v-for="ach in newAchievements"
            :key="ach.id"
            class="achievement-item"
            :style="{ background: rarityConfig[ach.rarity].bg }"
          >
            <text class="achievement-icon">{{ ach.icon }}</text>
            <view class="achievement-info">
              <text class="achievement-name" :style="{ color: rarityConfig[ach.rarity].color }">{{ ach.name }}</text>
              <text class="achievement-desc">{{ ach.description }}</text>
            </view>
            <text class="achievement-rarity" :style="{ color: rarityConfig[ach.rarity].color }">{{ rarityConfig[ach.rarity].name }}</text>
          </view>
        </view>
      </view>

      <!-- 关卡结算 -->
      <view v-if="gameMode === 'level'" class="level-result-section">
        <text class="level-result-title">关卡结算</text>
        <view class="level-result-stars">
          <text v-for="n in 3" :key="n" class="result-star" :class="{ active: levelStars >= n }">⭐</text>
        </view>
        <view class="level-result-info">
          <text>正确率: {{ accuracy }}%</text>
        </view>
        <text class="level-result-message">{{ levelResultMessage }}</text>
      </view>

      <!-- 操作按钮 -->
      <view class="action-buttons">
        <button class="btn-primary" @tap="playAgain">
          {{ gameMode === 'level' ? '继续闯关' : '再玩一次' }}
        </button>
        <button v-if="gameMode !== 'level' && store.wrongCount > 0" class="btn-default" @tap="reviewWrong">
          错题重练
        </button>
        <button class="btn-default" @tap="goHome">
          返回首页
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useGameStore } from '../../stores'
import { typeNames } from '../../utils/questionLoader'
import { checkAchievements, calculateStats, rarityConfig } from '../../utils/achievements'
import { getKnowledgeCard } from '../../utils/knowledgeCards'

// 卡片图标映射
const cardIcons = {
  '第1课': '🦴', '第2课': '🌾', '第3课': '🏯',
  '第4课': '👑', '第5课': '⚔️', '第6课': '🗡️',
  '第7课': '📖', '第8课': '🏺', '第9课': '🏛️',
  '第10课': '🔥', '第11课': '🛡️', '第12课': '🌊',
  '第13课': '📜', '第14课': '🐩', '第15课': '🔬',
  '第16课': '⚔️', '第17课': '🐎', '第18课': '🌸',
  '第19课': '🏔️', '第20课': '🎨'
}
const getCardIcon = (chapter) => cardIcons[chapter] || '📖'

// 获取状态栏高度
const statusBarHeight = ref(0)
const systemInfo = uni.getSystemInfoSync()
statusBarHeight.value = systemInfo.statusBarHeight || 0

const store = useGameStore()
const showReview = ref(true)
const newAchievements = ref([])
const gameMode = ref('random')
const levelId = ref(null)
const chapter = ref('')
const showCelebration = ref(false)
const isBossLevel = ref(false)
const showCardModal = ref(false)
const cardViewed = ref(false)

const answerRecords = computed(() => store.answers || [])

// 安全获取正确数（防止持久化数据污染）
const safeCorrectCount = computed(() => {
  const c = store.correctCount
  return typeof c === 'number' && !isNaN(c) ? c : 0
})
const safeWrongCount = computed(() => {
  const w = store.wrongCount
  return typeof w === 'number' && !isNaN(w) ? w : 0
})

const accuracy = computed(() => {
  const total = safeCorrectCount.value + safeWrongCount.value
  if (total === 0) return 0
  return Math.round((safeCorrectCount.value / total) * 100)
})

const levelStars = computed(() => {
  if (gameMode.value !== 'level') return 0
  const total = safeCorrectCount.value + safeWrongCount.value
  if (total === 0) return 0
  const acc = safeCorrectCount.value / total
  if (acc >= 0.9) return 3
  if (acc >= 0.7) return 2
  if (acc >= 0.5) return 1
  return 0
})

const levelResultMessage = computed(() => {
  const stars = levelStars.value
  if (stars === 3) return '🎉 完美通关！太厉害了！'
  if (stars === 2) return '👏 表现不错！继续加油！'
  if (stars === 1) return '💪 勉强过关，再练练吧！'
  return '😅 没有通过，再试一次！'
})

const knowledgeCard = computed(() => {
  if (!chapter.value) return null
  return getKnowledgeCard(chapter.value)
})

const earnedExp = computed(() => 10 + safeCorrectCount.value * 10)
const earnedCoins = computed(() => 5 + safeCorrectCount.value * 5)

const formatUserAnswer = (record) => {
  const q = record.question
  if (!q) return '-'
  if (q.type === 'choice') {
    const labels = ['A', 'B', 'C', 'D']
    const idx = record.userAnswer
    return idx !== null && idx !== undefined ? `${labels[idx]}. ${q.options[idx] || ''}` : '未作答'
  } else if (q.type === 'fill') {
    return record.userAnswer || '未作答'
  } else if (q.type === 'judge') {
    return record.userAnswer === true ? '正确' : record.userAnswer === false ? '错误' : '未作答'
  }
  return '-'
}

const formatCorrectAnswer = (question) => {
  if (!question) return '-'
  if (question.type === 'choice') {
    const labels = ['A', 'B', 'C', 'D']
    return `${labels[question.answer]}. ${question.options[question.answer] || ''}`
  } else if (question.type === 'fill') {
    return Array.isArray(question.answer) ? question.answer.join(' / ') : String(question.answer)
  } else if (question.type === 'judge') {
    return question.answer ? '正确' : '错误'
  }
  return '-'
}

onMounted(() => {
  // 获取页面参数 - 兼容小程序多种获取方式
  let options = {}
  try {
    const pages = getCurrentPages()
    const currentPage = pages[pages.length - 1]
    options = currentPage.$page?.options || currentPage.options || {}
    // 如果 options 为空，尝试从 $route 或 query 获取
    if (!options.mode && currentPage.$route?.query) {
      options = currentPage.$route.query
    }
  } catch (e) {
    console.warn('[Result] Failed to get page options:', e)
  }

  gameMode.value = options.mode || 'random'
  levelId.value = options.levelId || null
  chapter.value = decodeURIComponent(options.chapter || '')
  isBossLevel.value = options.isBoss === '1'

  console.log('[Result] Page params:', { mode: gameMode.value, levelId: levelId.value, chapter: chapter.value, isBoss: isBossLevel.value })
  console.log('[Result] Knowledge card:', knowledgeCard.value)

  const leveledUp = store.addExp(earnedExp.value)
  store.addCoins(earnedCoins.value)

  updateGameStats()
  checkNewAchievements()

  // 触发庆祝动画：三星或正确率 >= 90%
  if (levelStars.value >= 3 || accuracy.value >= 90) {
    showCelebration.value = true
    setTimeout(() => { showCelebration.value = false }, 3000)
  }

  // 配置分享
  const pages = getCurrentPages()
  const currentPage = pages[pages.length - 1]
  if (currentPage.onShareAppMessage) {
    currentPage.onShareAppMessage = () => {
      const card = knowledgeCard.value
      return {
        title: card ? `我获得了【${card.title}】知识卡片！` : '时空探险家 - 历史知识挑战',
        path: '/pages/index/index',
        imageUrl: '' // 可以配置分享图片
      }
    }
  }
})

const updateGameStats = () => {
  const total = store.correctCount + store.wrongCount

  if (gameMode.value === 'daily' && total >= 10) {
    const today = new Date().toDateString()
    const yesterday = new Date(Date.now() - 86400000).toDateString()

    if (store.lastCheckInDate !== today) {
      if (store.lastCheckInDate === yesterday) {
        store.streakDays = (store.streakDays || 0) + 1
      } else {
        store.streakDays = 1
      }
      store.lastCheckInDate = today
      if (!store.checkInDates) store.checkInDates = []
      if (!store.checkInDates.includes(today)) store.checkInDates.push(today)
      if (store.streakDays >= 7) store.addCoins(100)
    }
  }

  if (store.wrongCount === 0 && total >= 10) {
    store.perfectRounds = (store.perfectRounds || 0) + 1
    store.perfectAccuracyRounds = (store.perfectAccuracyRounds || 0) + 1
  }

  const ch = chapter.value
  if (ch && !store.completedChapters.includes(ch)) {
    store.completedChapters.push(ch)
  }

  if (gameMode.value === 'wrong') {
    store.wrongPracticeCorrect = (store.wrongPracticeCorrect || 0) + store.correctCount
  }
}

const checkNewAchievements = () => {
  const stats = calculateStats(store)
  const unlocked = checkAchievements(store.achievements, stats)
  if (unlocked.length > 0) {
    newAchievements.value = unlocked
    unlocked.forEach(ach => {
      if (!store.achievements.includes(ach.id)) store.achievements.push(ach.id)
    })
  }
}

// 显示知识卡片
const showKnowledgeCard = () => {
  showCardModal.value = true
}

// 关闭卡片弹窗
const closeCardModal = () => {
  showCardModal.value = false
}

// 保存卡片并继续 - Boss关卡收下卡片后直接跳转地图
const saveCardAndContinue = () => {
  showCardModal.value = false
  if (gameMode.value === 'level' && levelId.value) {
    const completedLevelId = levelId.value
    store.resetGame()
    uni.redirectTo({ url: '/pages/adventure-map/adventure-map?highlight=' + completedLevelId })
  } else {
    cardViewed.value = true
    uni.showToast({ title: '卡片已收录', icon: 'success', duration: 1500 })
  }
}

// 分享卡片
const onShare = () => {
  // 微信小程序分享
  // 实际分享逻辑由 open-type="share" 触发 onShareAppMessage
  console.log('分享知识卡片:', knowledgeCard.value?.title)
}

// 跳过卡片直接继续 - Boss关卡也直接跳转地图
const skipCardAndContinue = () => {
  if (gameMode.value === 'level' && levelId.value) {
    const completedLevelId = levelId.value
    store.resetGame()
    uni.redirectTo({ url: '/pages/adventure-map/adventure-map?highlight=' + completedLevelId })
  } else {
    cardViewed.value = true
  }
}

const playAgain = () => {
  if (gameMode.value === 'level' && levelId.value) {
    const completedLevelId = levelId.value
    // 先跳转再重置数据，避免当前页面显示空白
    uni.redirectTo({
      url: '/pages/adventure-map/adventure-map?highlight=' + completedLevelId,
      success: () => { store.resetGame() },
      fail: () => { store.resetGame() }
    })
    return
  }
  uni.redirectTo({
    url: '/pages/game/game?mode=' + gameMode.value + '&count=' + (store.questionCount || 10) + '&unlockedOnly=1',
    success: () => { store.resetGame() },
    fail: () => { store.resetGame() }
  })
}

const reviewWrong = () => {
  uni.redirectTo({
    url: '/pages/game/game?mode=wrong',
    success: () => { store.resetGame() },
    fail: () => { store.resetGame() }
  })
}

const goHome = () => {
  uni.switchTab({
    url: '/pages/index/index',
    success: () => { store.resetGame() },
    fail: () => { store.resetGame() }
  })
}
</script>

<style scoped>
.result-page { min-height: 100vh; background: #f5f5f5; }
.nav-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  background: white;
  z-index: 100;
  box-sizing: border-box;
}
.nav-content {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-left: 32rpx;
  padding-right: 32rpx;
}
.nav-back { width: 60px; }
.back-icon { font-size: 36px; color: #333; font-weight: bold; }
.nav-title { font-size: 17px; font-weight: bold; color: #333; }
.nav-placeholder { width: 60px; }

/* Boss关卡获得卡片页面 */
.get-card-section {
  padding: 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: calc(100vh - 88rpx - v-bind(statusBarHeight + 'px'));
}

.boss-complete-animation {
  text-align: center;
  margin-bottom: 48rpx;
  animation: bossAppear 0.8s ease-out;
}

@keyframes bossAppear {
  0% { transform: scale(0.5); opacity: 0; }
  50% { transform: scale(1.1); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

.boss-icon {
  font-size: 120rpx;
  display: block;
  margin-bottom: 24rpx;
}

.boss-title {
  font-size: 48rpx;
  font-weight: bold;
  color: #ff6b6b;
  display: block;
  margin-bottom: 16rpx;
}

.boss-subtitle {
  font-size: 28rpx;
  color: #666;
  display: block;
}

.reward-preview {
  display: flex;
  gap: 32rpx;
  margin-bottom: 48rpx;
}

.reward-item-large {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  padding: 24rpx 32rpx;
  background: white;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.1);
}

.reward-icon-large {
  font-size: 48rpx;
}

.reward-text-large {
  font-size: 28rpx;
  font-weight: bold;
  color: #333;
}

.card-preview {
  position: relative;
  margin-bottom: 64rpx;
  text-align: center;
}

.card-hint {
  font-size: 32rpx;
  color: #667eea;
  font-weight: bold;
  display: block;
  margin-bottom: 24rpx;
}

.card-glow {
  width: 200rpx;
  height: 200rpx;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 215, 0, 0.6) 0%, rgba(255, 215, 0, 0) 70%);
  margin: 0 auto;
  animation: glowPulse 2s ease-in-out infinite;
}

@keyframes glowPulse {
  0%, 100% { transform: scale(1); opacity: 0.8; }
  50% { transform: scale(1.2); opacity: 1; }
}

.btn-get-card {
  background: linear-gradient(135deg, #ffd700 0%, #ffaa00 100%);
  color: #333;
  border-radius: 48rpx;
  padding: 32rpx 64rpx;
  font-size: 36rpx;
  font-weight: bold;
  border: none;
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 32rpx;
  box-shadow: 0 8rpx 24rpx rgba(255, 215, 0, 0.4);
  animation: btnBounce 1s ease-in-out infinite;
}

@keyframes btnBounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10rpx); }
}

.btn-icon {
  font-size: 40rpx;
}

.btn-skip {
  background: transparent;
  color: #999;
  font-size: 28rpx;
  border: none;
}

/* 卡片弹窗 */
.card-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
}

.card-modal {
  background: #f8f9fa;
  border-radius: 32rpx;
  width: 100%;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  animation: modalSlideUp 0.5s ease-out;
  box-shadow: 0 20rpx 60rpx rgba(0, 0, 0, 0.3);
  overflow: hidden;
}

@keyframes modalSlideUp {
  0% { transform: translateY(100rpx) scale(0.9); opacity: 0; }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}

/* 卡片获得动画 */
.card-reveal-animation {
  text-align: center;
  padding: 24rpx 32rpx 12rpx;
  animation: revealPulse 0.6s ease-out;
}

@keyframes revealPulse {
  0% { transform: scale(0.5); opacity: 0; }
  50% { transform: scale(1.1); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

.reveal-emoji {
  font-size: 56rpx;
  display: block;
  margin-bottom: 8rpx;
}

.reveal-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #333;
  display: block;
}

.knowledge-card-display {
  padding: 0 32rpx 24rpx;
  flex: 1;
  overflow: hidden;
}

/* 白色纸张风格知识卡片 */
.knowledge-card-paper {
  background: white;
  border-radius: 24rpx;
  padding: 32rpx;
  height: 100%;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.08);
  border: 2rpx solid #e8e8e8;
}

/* 卡片头部 */
.card-paper-header {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 20rpx;
}

.card-paper-icon {
  width: 80rpx;
  height: 80rpx;
  background: linear-gradient(135deg, #f0f0f0 0%, #e8e8e8 100%);
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 44rpx;
  flex-shrink: 0;
}

.card-paper-title-wrap {
  flex: 1;
}

.card-paper-title {
  font-size: 36rpx;
  font-weight: bold;
  color: #333;
  display: block;
  margin-bottom: 8rpx;
}

.card-paper-period {
  display: inline-block;
  background: #f0f0f0;
  border-radius: 12rpx;
  padding: 6rpx 16rpx;
}

.card-paper-period text {
  font-size: 22rpx;
  color: #888;
}

/* 分隔线 */
.card-paper-divider {
  height: 2rpx;
  background: #f0f0f0;
  margin-bottom: 20rpx;
}

/* 卡片滚动区域 */
.card-paper-scroll {
  flex: 1;
  max-height: 480rpx;
}

/* 章节标题 */
.card-paper-section {
  margin-bottom: 24rpx;
}

.card-paper-section-title {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 16rpx;
  font-size: 28rpx;
  font-weight: bold;
  color: #333;
}

.section-title-icon {
  font-size: 28rpx;
}

/* 知识点列表 */
.card-paper-points {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.card-paper-point {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  padding: 16rpx 20rpx;
  background: #f8f9fa;
  border-radius: 16rpx;
}

.point-badge {
  width: 36rpx;
  height: 36rpx;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.point-badge text {
  font-size: 22rpx;
  font-weight: bold;
  color: white;
}

.point-content {
  flex: 1;
  font-size: 28rpx;
  color: #444;
  line-height: 1.5;
}

/* 知识总结 */
.card-paper-summary {
  background: #fffbeb;
  border-radius: 16rpx;
  padding: 20rpx 24rpx;
  border: 2rpx solid #fef3c7;
}

.card-paper-summary text {
  font-size: 26rpx;
  color: #666;
  line-height: 1.7;
  display: block;
}

/* 操作按钮 */
.card-modal-actions {
  padding: 0 32rpx 32rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.btn-share-card {
  background: white;
  color: #667eea;
  border-radius: 48rpx;
  padding: 22rpx;
  font-size: 28rpx;
  font-weight: bold;
  border: 2rpx solid #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
}

.btn-share-icon {
  font-size: 30rpx;
}

.btn-save-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 48rpx;
  padding: 26rpx;
  font-size: 30rpx;
  font-weight: bold;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  box-shadow: 0 6rpx 20rpx rgba(102, 126, 234, 0.4);
}

.btn-save-icon {
  font-size: 32rpx;
}

/* 普通结算页面 */
.result-content { padding: 20px; }

.score-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 20px; padding: 32px; text-align: center; color: white; margin-bottom: 20px;
}
.score-title { font-size: 18px; opacity: 0.9; display: block; margin-bottom: 16px; }
.score-value { font-size: 64px; font-weight: bold; display: block; margin-bottom: 16px; }
.score-detail { display: flex; justify-content: center; gap: 24px; font-size: 16px; opacity: 0.9; }
.combo-info { margin-top: 12px; font-size: 16px; color: #F9CA24; display: block; }

.reward-section { background: white; border-radius: 16px; padding: 20px; margin-bottom: 20px; }
.reward-title { font-size: 18px; font-weight: bold; color: #333; margin-bottom: 16px; display: block; text-align: center; }
.reward-items { display: flex; justify-content: center; gap: 32px; }
.reward-item { display: flex; align-items: center; gap: 8px; padding: 12px 20px; background: #f8f9fa; border-radius: 12px; }
.reward-icon { font-size: 24px; }
.reward-text { font-size: 16px; font-weight: bold; color: #333; }

.review-section { background: white; border-radius: 16px; overflow: hidden; margin-bottom: 20px; }
.review-title {
  display: flex; justify-content: space-between; align-items: center;
  padding: 16px 20px; font-size: 18px; font-weight: bold; color: #333;
  border-bottom: 1px solid #f0f0f0;
}
.review-list { max-height: 600px; overflow-y: auto; }
.review-item { padding: 16px 20px; border-bottom: 1px solid #f5f5f5; }
.review-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.review-index {
  width: 28px; height: 28px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: bold; color: white;
}
.review-correct .review-index { background: #2ecc71; }
.review-wrong .review-index { background: #e74c3c; }
.review-status { font-size: 14px; font-weight: bold; }
.review-correct .review-status { color: #2ecc71; }
.review-wrong .review-status { color: #e74c3c; }
.review-body { padding-left: 4px; }
.review-question { font-size: 15px; color: #333; font-weight: 500; margin-bottom: 8px; line-height: 1.5; display: block; }
.review-answer-info { background: #f8f9fa; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; }
.your-answer { font-size: 14px; color: #e74c3c; display: block; margin-bottom: 4px; }
.correct-answer-text { font-size: 14px; color: #2ecc71; font-weight: bold; display: block; }
.review-explanation {
  font-size: 13px; color: #888; line-height: 1.5; padding: 8px 12px;
  background: #f0f3ff; border-radius: 8px; border-left: 3px solid #667eea; display: block;
}

.achievement-section { background: white; border-radius: 16px; padding: 20px; margin-bottom: 20px; }
.achievement-title { font-size: 18px; font-weight: bold; color: #333; margin-bottom: 16px; display: block; text-align: center; }
.achievement-list { display: flex; flex-direction: column; gap: 12px; }
.achievement-item {
  display: flex; align-items: center; gap: 12px;
  padding: 16px; border-radius: 12px;
}
.achievement-icon { font-size: 40px; }
.achievement-info { flex: 1; }
.achievement-name { font-size: 16px; font-weight: bold; margin-bottom: 4px; display: block; }
.achievement-desc { font-size: 13px; color: #666; display: block; }
.achievement-rarity {
  font-size: 12px; font-weight: bold; padding: 4px 8px;
  border-radius: 8px; background: rgba(255, 255, 255, 0.5);
}

.level-result-section {
  background: white; border-radius: 16px; padding: 20px;
  margin-bottom: 16px; text-align: center;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}
.level-result-title { font-size: 18px; font-weight: bold; color: #333; margin-bottom: 16px; display: block; }
.level-result-stars { font-size: 36px; margin-bottom: 12px; }
.result-star { opacity: 0.2; }
.result-star.active { opacity: 1; }
.level-result-info { color: #666; font-size: 14px; margin-bottom: 12px; }
.level-result-message { font-size: 16px; color: #333; font-weight: bold; display: block; }

/* 庆祝动画层 */
.celebration-layer {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  pointer-events: none; z-index: 9999; overflow: hidden;
}
.star-burst {
  position: absolute;
  font-size: 32px;
  animation: starFly 2s ease-out forwards;
}
.star-1 { top: 20%; left: 10%; animation-delay: 0s; }
.star-2 { top: 10%; left: 50%; animation-delay: 0.2s; }
.star-3 { top: 30%; left: 80%; animation-delay: 0.4s; }
.star-4 { top: 50%; left: 20%; animation-delay: 0.6s; }
.star-5 { top: 40%; left: 70%; animation-delay: 0.8s; }

@keyframes starFly {
  0% { transform: scale(0) rotate(0deg); opacity: 1; }
  50% { transform: scale(1.5) rotate(180deg); opacity: 1; }
  100% { transform: scale(0.5) rotate(360deg) translateY(-100px); opacity: 0; }
}

.action-buttons { margin-top: 32px; }
.btn-primary {
  background: linear-gradient(to right, #667eea, #764ba2);
  color: white; border-radius: 24px; padding: 16px;
  font-size: 16px; font-weight: bold; border: none; margin-bottom: 12px;
}
.btn-default {
  background: white; color: #667eea; border-radius: 24px; padding: 16px;
  font-size: 16px; font-weight: bold; border: 1px solid #667eea; margin-bottom: 12px;
}
</style>
