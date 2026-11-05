<template>
  <view class="result-page">
    <!-- 庆祝动画层 -->
    <view v-if="showCelebration" class="celebration-layer">
      <view class="star-burst" v-for="n in 5" :key="n" :class="'star-' + n">⭐</view>
    </view>

    <!-- 导航栏组件 -->
    <NavBar :title="showCardModal ? '获得知识卡片' : '答题结果'" @back="goHome" />

    <!-- 占位元素，防止内容被导航栏遮挡 -->
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <!-- Boss关卡：获得卡片按钮页面 -->
    <view v-if="showBossReward && !showCardModal" class="get-card-section">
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
    <view v-if="!showBossReward || cardViewed" class="result-content">
      <!-- 得分卡片 -->
      <view class="score-card">
        <text class="score-title">本次得分</text>
        <text class="score-value">{{ safeScore }}</text>
        <view class="score-detail">
          <text>答对 {{ safeCorrectCount }} 题</text>
          <text>答错 {{ safeWrongCount }} 题</text>
          <text>正确率 {{ accuracy }}%</text>
        </view>
        <text v-if="(store.maxCombo || 0) > 1" class="combo-info">最高连击: {{ store.maxCombo || 0 }}</text>
      </view>

      <!-- 关卡结算：星级紧随分数（保持逐颗点亮） -->
      <view v-if="gameMode === 'level'" class="level-result-section">
        <text class="level-result-title">关卡结算</text>
        <view v-if="volumeTitleInfo" class="result-volume-title">
          <text class="result-volume-title-name">{{ volumeTitleInfo.title }}</text>
          <text class="result-volume-title-stars">{{ volumeTitleInfo.stars }}/{{ volumeTitleInfo.maxStars }} 星</text>
        </view>
        <view class="level-result-stars">
          <text v-for="n in 3" :key="n" class="result-star" :class="{ active: levelStars >= n }">⭐</text>
        </view>
        <view class="level-result-info">
          <text>正确率: {{ accuracy }}%</text>
        </view>
        <text class="level-result-message">{{ levelResultMessage }}</text>
        <text v-if="!isLevelPassed" class="level-result-tip">未达通关标准（正确率 ≥50%），下一关未解锁</text>
      </view>

      <!-- 挑战关结算：仅挑战模式展示，全对才是 3 星 -->
      <view v-if="gameMode === 'challenge'" class="level-result-section">
        <text class="level-result-title">挑战结算</text>
        <view class="level-result-stars">
          <text v-for="n in 3" :key="n" class="result-star" :class="{ active: challengeStars >= n }">⭐</text>
        </view>
        <view class="level-result-info">
          <text>正确率: {{ accuracy }}%</text>
        </view>
        <text class="level-result-message">{{ challengeMessage }}</text>
      </view>

      <!-- 经验奖励（错题重练与挑战关为独立练习，不展示奖励） -->
      <view v-if="gameMode !== 'wrong' && gameMode !== 'challenge'" class="reward-section">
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

      <!-- 剧情收束：排在奖励之后，不占首屏 -->
      <view v-if="storyCloseText" class="story-close-card">
        <text class="story-close-label">📖 本课收束 · {{ chapter }}</text>
        <text class="story-close-text">{{ storyCloseText }}</text>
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

      <!-- 操作按钮 -->
      <view class="action-buttons">
        <button class="btn-primary" @tap="onPrimaryAction">
          {{ gameMode === 'level' ? (isLevelPassed ? '继续闯关' : '再来一次') : (gameMode === 'challenge' ? '再挑战一次' : '再玩一次') }}
        </button>
        <button v-if="store.wrongQuestions.length > 0" class="btn-default" @tap="reviewWrong">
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
import { onLoad } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { typeNames, parseLevelId } from '../../utils/questionConfig'
import { loadQuestionsBySubject, loadQuestionsByVolume, getLevelQuestions, getUnitGroups, getChapterLevels } from '../quizKit/questionLoader'
import { getVolumeTitle, getVolumeLabel, saveLastVolumeTitle } from '../../utils/volumeTitle'
import { getStoryIntro, hasSeenStoryClose, markStoryCloseSeen, isChapterStoryCompleted } from '../../utils/storyIntro'
import { checkAchievements, calculateStats, rarityConfig } from '../../utils/achievements'
import { getKnowledgeCard } from '../../utils/knowledgeCards'
import { getCardIcon } from '../../utils/cardIcons'
import { useNavBar } from '../../composables/useNavBar'
import NavBar from '../../components/NavBar.vue'

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

const store = useGameStore()
const showReview = ref(true)
const newAchievements = ref([])
const gameMode = ref('random')
const levelId = ref(null)
const chapter = ref('')
const subject = ref('history')
const volume = ref('')
const showCelebration = ref(false)
const isBossLevel = ref(false)
const showCardModal = ref(false)
const cardViewed = ref(false)

// 从 URL 参数恢复的关键结果数据（防止 store 数据丢失）
const urlCorrectCount = ref(null)
const urlTotalQuestions = ref(null)
const urlScore = ref(null)
const urlChallengeStars = ref(null)
const volumeTitleInfo = ref(null)
const storyCloseText = ref('')

const answerRecords = computed(() => store.answers || [])

// 安全获取正确数：优先使用 URL 参数，回退到 store
const safeCorrectCount = computed(() => {
  if (typeof urlCorrectCount.value === 'number' && !isNaN(urlCorrectCount.value)) {
    return urlCorrectCount.value
  }
  const c = store.correctCount
  return typeof c === 'number' && !isNaN(c) ? c : 0
})
// 安全获取错误数：优先从 URL 参数计算，回退到 store
const safeWrongCount = computed(() => {
  if (typeof urlCorrectCount.value === 'number' && typeof urlTotalQuestions.value === 'number') {
    return Math.max(0, urlTotalQuestions.value - urlCorrectCount.value)
  }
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

// 挑战关星级：由挑战结算写入，全对才是 3 星
const challengeStars = computed(() => {
  if (gameMode.value !== 'challenge') return 0
  return typeof urlChallengeStars.value === 'number' ? urlChallengeStars.value : 0
})

const challengeMessage = computed(() => {
  if (challengeStars.value >= 3) return '🔥 全对通过！挑战成功'
  return '未全对，挑战关 3 星需全部答对'
})

const levelResultMessage = computed(() => {
  const stars = levelStars.value
  if (stars === 3) return '🎉 完美通关！太厉害了！'
  if (stars === 2) return '👏 表现不错！继续加油！'
  if (stars === 1) return '💪 勉强过关，再练练吧！'
  return '😅 没有通过，再试一次！'
})

// 通关标准与 store.completeLevel 一致：至少 1 星（正确率 ≥50%）
const isLevelPassed = computed(() => gameMode.value === 'level' && levelStars.value >= 1)
// Boss 奖励（卡片）仅在通关后展示；未达标直接走普通结算+再来一次
const showBossReward = computed(() => isBossLevel.value && isLevelPassed.value)

const knowledgeCard = computed(() => {
  if (!chapter.value) return null
  return getKnowledgeCard(chapter.value)
})

const earnedExp = computed(() => 10 + safeCorrectCount.value * 10)
const earnedCoins = computed(() => 5 + safeCorrectCount.value * 5)

// 安全获取得分：优先使用 URL 参数，回退到 store
const safeScore = computed(() => {
  if (typeof urlScore.value === 'number' && !isNaN(urlScore.value)) {
    return urlScore.value
  }
  return store.score || 0
})

const formatUserAnswer = (record) => {
  const q = record.question
  if (!q) return '-'
  if (q.type === 'choice') {
    const labels = ['A', 'B', 'C', 'D', 'E', 'F']
    const idx = record.userAnswer
    if (idx !== null && idx !== undefined && idx < labels.length) {
      return `${labels[idx]}. ${q.options[idx] || ''}`
    }
    return '未作答'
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
    const labels = ['A', 'B', 'C', 'D', 'E', 'F']
    if (question.answer >= labels.length) {
      return String(question.answer)
    }
    return `${labels[question.answer]}. ${question.options[question.answer] || ''}`
  } else if (question.type === 'fill') {
    return Array.isArray(question.answer) ? question.answer.join(' / ') : String(question.answer)
  } else if (question.type === 'judge') {
    return question.answer ? '正确' : '错误'
  }
  return '-'
}

// 结果页 volume 参数是题库 key（如 grade7a），换算回册配置 key 用于统计
const mapLoaderToVolume = (subj, loaderVolume) => {
  if (!loaderVolume) return ''
  if (subj === 'morality') {
    if (loaderVolume === 'morality7a') return 'upper'
    if (loaderVolume === 'morality7b') return 'lower'
    if (loaderVolume === 'morality8a') return 'grade8a'
    if (loaderVolume === 'morality8b') return 'grade8b'
    if (loaderVolume === 'morality9a') return 'grade9a'
    if (loaderVolume === 'morality9b') return 'grade9b'
    return loaderVolume
  }
  if (loaderVolume === 'grade7a') return 'upper'
  if (loaderVolume === 'grade7b') return 'lower'
  return loaderVolume
}

const loadVolumeTitleInfo = async () => {
  if (gameMode.value !== 'level' || !volume.value) return
  try {
    const volumeKey = mapLoaderToVolume(subject.value, volume.value)
    const data = await loadQuestionsByVolume(subject.value, volume.value)
    const ids = []
    getUnitGroups(subject.value)
      .filter(u => u.volume === volumeKey)
      .forEach(u => {
        (u.chapters || []).forEach(tag => {
          getChapterLevels(tag, Array.isArray(data) ? data : [], subject.value).forEach(l => {
            if (l && l.id) ids.push(l.id)
          })
        })
      })
    if (ids.length === 0) return
    const stars = ids.reduce((sum, id) => {
      const p = store.levelProgress[id]
      return sum + ((p && p.stars) || 0)
    }, 0)
    const maxStars = ids.length * 3
    const title = getVolumeTitle(stars, maxStars)
    volumeTitleInfo.value = { title, stars, maxStars }
    saveLastVolumeTitle({
      subject: subject.value,
      volume: volumeKey,
      label: getVolumeLabel(subject.value, volumeKey),
      title,
      stars,
      maxStars
    })
  } catch (e) {
    console.warn('[Result] 称号统计失败:', e)
  }
}

onMounted(loadVolumeTitleInfo)

// 收束：该课 3 关均 ≥1 星时展示一次；标记位独立存储，重复进入不再弹
const loadStoryClose = () => {
  if (gameMode.value !== 'level') return
  const intro = getStoryIntro(subject.value, volume.value, chapter.value)
  if (!intro) return
  const chapterNum = levelId.value ? parseLevelId(levelId.value).chapter : 0
  if (!isChapterStoryCompleted(store.levelProgress, chapterNum, subject.value)) return
  if (hasSeenStoryClose(chapter.value, volume.value, subject.value)) return
  storyCloseText.value = intro.close
  markStoryCloseSeen(chapter.value, volume.value, subject.value)
}

onMounted(loadStoryClose)

onLoad((options) => {
  gameMode.value = options?.mode || 'random'
  levelId.value = options?.levelId || null
  chapter.value = decodeURIComponent(options?.chapter || '')
  subject.value = options?.subject || 'history'
  volume.value = options?.volume || ''
  isBossLevel.value = options?.isBoss === '1'

  // 优先从 URL 参数恢复关键结果数据
  const parsedCorrect = parseInt(options?.correct)
  const parsedTotal = parseInt(options?.total)
  const parsedScore = parseInt(options?.score)
  if (!isNaN(parsedCorrect)) urlCorrectCount.value = parsedCorrect
  if (!isNaN(parsedTotal)) urlTotalQuestions.value = parsedTotal
  if (!isNaN(parsedScore)) urlScore.value = parsedScore
  const parsedChallengeStars = parseInt(options?.stars)
  if (!isNaN(parsedChallengeStars)) urlChallengeStars.value = parsedChallengeStars

  console.log('[Result] Page params:', { mode: gameMode.value, levelId: levelId.value, chapter: chapter.value, isBoss: isBossLevel.value })
  console.log('[Result] Knowledge card:', knowledgeCard.value)

  // 检查答题数据是否有效，防止时序问题导致 earnedExp 计算异常
  // 如果 URL 参数提供了基本结果数据，则允许继续显示结果（即使 store 已丢失）
  const hasUrlData = typeof urlCorrectCount.value === 'number' && typeof urlTotalQuestions.value === 'number'
  if (store.answers.length === 0 && !hasUrlData) {
    uni.showToast({ title: '数据已过期', icon: 'none', duration: 2000 })
    setTimeout(() => {
      uni.switchTab({ url: '/pages/index/index' })
    }, 1500)
    return
  }

  // 仅在本次答题有记录时发奖，避免刷新或回退重复结算；错题重练与挑战关为独立练习，不发奖、不记统计
  if (store.answers.length > 0 && gameMode.value !== 'wrong' && gameMode.value !== 'challenge') {
    store.addExp(earnedExp.value)
    store.addCoins(earnedCoins.value)

    updateGameStats()
    checkNewAchievements()
  }

  // 触发庆祝动画：三星或正确率 >= 90%（错题重练与挑战关不触发）
  if (gameMode.value !== 'wrong' && gameMode.value !== 'challenge' && (levelStars.value >= 3 || accuracy.value >= 90)) {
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

  // 快速答题统计：答题数量 >= 10 且总用时 <= 120秒（2分钟）
  if (store.answers.length >= 10) {
    const totalTime = store.answers.reduce((sum, a) => sum + (a.timeSpent || 0), 0)
    if (totalTime <= 120) {
      store.fastRounds = (store.fastRounds || 0) + 1
    }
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

// 注意：成就检查仅在结果页触发。如果用户中途退出（不进入结果页），
// 成就会在下次进入结果页时触发（因为成就基于累计数据），所以实际上不会丢失。

// 显示知识卡片
const showKnowledgeCard = () => {
  showCardModal.value = true
}

// 关闭卡片弹窗
const closeCardModal = () => {
  showCardModal.value = false
}

// 构建返回地图页的URL：优先使用关卡来源学科/册别的真实标识，不再按课次猜册
const getMapUrl = (highlightId) => {
  const params = []
  params.push('subject=' + subject.value)

  let mapVolume = volume.value
  if (!mapVolume && highlightId) {
    // 兼容旧链接：仅在没有 volume 参数时才按章节号兜底推断
    const parsed = parseLevelId(highlightId)
    const chapter = parsed.chapter
    if (chapter >= 61) {
      mapVolume = 'grade8b'
    } else if (chapter >= 41) {
      mapVolume = 'grade8a'
    } else if (chapter >= 21) {
      mapVolume = 'lower'
    }
  }
  if (!mapVolume) mapVolume = 'upper'

  params.push('volume=' + mapVolume)
  if (highlightId) params.push('highlight=' + highlightId)
  return '/packageQuiz/adventure-map/adventure-map?' + params.join('&')
}

// 保存卡片并继续 - Boss关卡收下卡片后直接跳转地图
const saveCardAndContinue = () => {
  showCardModal.value = false
  if (gameMode.value === 'level' && levelId.value) {
    const completedLevelId = levelId.value
    store.resetGame()
    uni.redirectTo({ url: getMapUrl(completedLevelId) })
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
    uni.redirectTo({ url: getMapUrl(completedLevelId) })
  } else {
    cardViewed.value = true
  }
}

// 未达标「再来一次」：清空本关快照，从第 1 题重答同一关
const retryLevel = () => {
  if (!levelId.value || store.questions.length === 0) {
    playAgain()
    return
  }
  store.startLevel(levelId.value, store.questions)
  const params = ['mode=level']
  params.push('levelId=' + levelId.value)
  if (chapter.value) params.push('chapter=' + encodeURIComponent(chapter.value))
  params.push('subject=' + subject.value)
  if (volume.value) params.push('volume=' + volume.value)
  uni.redirectTo({
    url: '/packageQuiz/game/game?' + params.join('&'),
    fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
  })
}

const onPrimaryAction = () => {
  if (gameMode.value === 'level' && !isLevelPassed.value) {
    retryLevel()
    return
  }
  playAgain()
}

const playAgain = async () => {
  if (gameMode.value === 'challenge') {
    const params = ['mode=challenge']
    if (chapter.value) params.push('chapter=' + encodeURIComponent(chapter.value))
    params.push('subject=' + subject.value)
    if (volume.value) params.push('volume=' + volume.value)
    uni.redirectTo({
      url: '/packageQuiz/game/game?' + params.join('&'),
      success: () => { store.resetGame() },
      fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
    })
    return
  }
  if (gameMode.value === 'level' && levelId.value) {
    const completedLevelId = levelId.value
    // 先跳转再重置数据，避免当前页面显示空白
    uni.redirectTo({
      url: getMapUrl(completedLevelId),
      success: () => { store.resetGame() },
      fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
    })
    return
  }
  if (gameMode.value === 'speed' && levelId.value) {
    // 复玩按 levelId 重新加载本关题目：结算页的临时 store.questions 可能已丢失，
    // 不能退回无 levelId / 无计时的全册随机题
    try {
      const allQuestions = await loadQuestionsBySubject(subject.value)
      const levelQuestions = getLevelQuestions(levelId.value, allQuestions)
      if (levelQuestions.length === 0) {
        uni.showToast({ title: '本关暂无题目', icon: 'none' })
        return
      }
      store.startLevel(levelId.value + '-speed', levelQuestions)
      const params = ['mode=speed', 'levelId=' + levelId.value, 'timeLimit=60', 'subject=' + subject.value]
      if (chapter.value) params.push('chapter=' + encodeURIComponent(chapter.value))
      if (volume.value) params.push('volume=' + volume.value)
      uni.redirectTo({
        url: '/packageQuiz/game/game?' + params.join('&'),
        fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
      })
    } catch (error) {
      console.error('[Result] 限时复玩加载失败:', error)
      uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
    }
    return
  }
  if (gameMode.value === 'wrong') {
    const params = ['mode=wrong']
    if (chapter.value) params.push('chapter=' + encodeURIComponent(chapter.value))
    uni.redirectTo({
      url: '/packageQuiz/game/game?' + params.join('&'),
      success: () => { store.resetGame() },
      fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
    })
    return
  }
  const params = new URLSearchParams()
  params.append('mode', gameMode.value)
  params.append('count', String(store.questionCount || 10))
  params.append('unlockedOnly', '1')
  params.append('subject', subject.value)
  uni.redirectTo({
    url: '/packageQuiz/game/game?' + params.toString(),
    success: () => { store.resetGame() },
    fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
  })
}

const reviewWrong = () => {
  uni.redirectTo({
    url: '/packageQuiz/game/game?mode=wrong',
    success: () => { store.resetGame() },
    fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
  })
}

const goHome = () => {
  uni.switchTab({
    url: '/pages/index/index',
    success: () => { store.resetGame() },
    fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
  })
}
</script>

<style scoped>
.result-page { min-height: 100vh; background: #f5f5f5; }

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
.reward-items { display: flex; justify-content: center; gap: 12px; }
.reward-item { display: flex; flex: 1; min-width: 0; align-items: center; justify-content: center; white-space: nowrap; gap: 6px; padding: 12px; background: #f8f9fa; border-radius: 12px; }
.reward-icon { font-size: 24px; }
.reward-text { font-size: 15px; font-weight: bold; color: #333; white-space: nowrap !important; word-break: keep-all; }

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
.result-volume-title { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 12px; }
.result-volume-title-name { font-size: 16px; font-weight: bold; color: #667eea; }
.result-volume-title-stars { font-size: 12px; color: #999; }
.level-result-stars { font-size: 36px; margin-bottom: 12px; }
.result-star { opacity: 0.2; }
.result-star.active { opacity: 1; }
.level-result-info { color: #666; font-size: 14px; margin-bottom: 12px; }
.level-result-message { font-size: 16px; color: #333; font-weight: bold; display: block; }
.level-result-tip { font-size: 13px; color: #e74c3c; display: block; margin-top: 6px; }

/* 剧情收束卡片 */
.story-close-card {
  margin: 16px 20px 0;
  background: #fff;
  border-radius: 16px;
  border-left: 4px solid #667eea;
  padding: 16px 20px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}
.story-close-label { font-size: 14px; font-weight: bold; color: #667eea; display: block; margin-bottom: 8px; }
.story-close-text { font-size: 15px; color: #333; line-height: 1.7; display: block; }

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
