<template>
  <view class="result-page">
    <!-- 成绩未就绪时先盖住页面：无参数深链在跳转前不再露出 0 分/默认题量的假成绩 -->
    <view v-if="!pageReady" class="result-loading-mask">
      <text class="result-loading-text">正在读取本局成绩…</text>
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
        <text class="boss-subtitle">恭喜你击败了本{{ unitWord }}最强挑战</text>
      </view>

      <view class="reward-preview">
        <view class="reward-item-large">
          <view class="app-icon icon-exp reward-icon-large"></view>
          <text class="reward-text-large">+{{ displayExp }} 经验</text>
        </view>
        <view class="reward-item-large">
          <view class="app-icon icon-coin reward-icon-large"></view>
          <text class="reward-text-large">+{{ displayCoins }} 金币</text>
        </view>
      </view>
      <text v-if="companionBonusCredited > 0" class="companion-bonus">🌱 伙伴专注 +{{ companionBonusCredited }} 金币</text>
      <text v-if="coinRateTip" class="companion-bonus">{{ coinRateTip }}</text>
      <text v-if="repeatCoinTip" class="companion-bonus">{{ repeatCoinTip }}</text>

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
          <view class="knowledge-card-paper card-flip-in">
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
                  <!-- 考点未就位：给空态与原地重试，不写需要用户额外操作的话 -->
                  <view v-if="!knowledgeCard.keyPoints.length" class="card-paper-empty">
                    <text>{{ cardContentWaiting ? '知识卡加载中…' : (cardContentMissing ? '本' + unitWord + '考点暂未取到' : '本' + unitWord + '考点整理中') }}</text>
                    <button v-if="cardContentMissing && !cardContentWaiting" class="card-retry-btn" @tap="retryCardContent">重试</button>
                  </view>
                </view>
              </view>

              <!-- 知识总结 -->
              <view v-if="knowledgeCard.summary" class="card-paper-section">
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

        <view v-else class="knowledge-card-display">
          <!-- 本课没有对应卡：只说明没有，不引导额外操作 -->
          <view class="knowledge-card-paper card-unavailable">
            <text class="card-unavailable-icon">📭</text>
            <text class="card-unavailable-text">本{{ unitWord }}暂无知识卡片</text>
            <text class="card-unavailable-hint">通关收录后可在此查看</text>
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
      <!-- 庆祝动画层：贴在得分卡上沿之外，三星/≥90% 长档，80–89% 短档 -->
      <SettleConfetti v-if="celebrationTier" :tier="celebrationTier" />

      <!-- 错题重练卷：一屏给正确率、清掉、还剩与用时 -->
      <template v-if="isRetry">
        <view class="score-card retry-score-card">
          <text class="score-title">错题重练卷</text>
          <text class="score-value">{{ accuracy }}<text class="retry-percent">%</text></text>
          <text class="score-full-mark">正确率 {{ safeCorrectCount }}/{{ examTotal }}</text>
          <view class="score-detail">
            <text>清掉 {{ retryCleared }} 题</text>
            <text>还剩 {{ retryRemaining }} 题</text>
            <text>用时 {{ examTimeUsedText }} / 10:00</text>
          </view>
        </view>
      </template>

      <!-- 限时小卷：一屏给分数、正确率、用时、未答与最薄弱课 -->
      <template v-if="isExam">
        <view class="score-card exam-score-card">
          <text class="score-title">限时小卷</text>
          <text class="score-value" :class="{ 'score-low': examScore < 60 }">{{ examScore }}</text>
          <text class="score-full-mark">满分 100</text>
          <view class="score-detail">
            <text>正确率 {{ safeCorrectCount }}/{{ examTotal }}（{{ accuracy }}%）</text>
            <text>用时 {{ examTimeUsedText }} / 10:00</text>
            <text>未答 {{ examUnanswered }}</text>
          </view>
        </view>

        <view v-if="examWeakLessons.length" class="exam-weak-card">
          <text class="exam-weak-title">最薄弱</text>
          <view v-for="item in examWeakLessons" :key="item.key" class="exam-weak-row">
            <text class="exam-weak-name">{{ formatExamLesson(item.key) }}</text>
            <text class="exam-weak-score">{{ item.correct }}/{{ item.attempts }}</text>
          </view>
        </view>
      </template>

      <template v-if="!isExam && !isRetry">
      <!-- 得分卡片：关卡星级并入蓝底卡，不再单开一张「关卡结算」 -->
      <view class="score-card" :class="{ 'score-card-level': gameMode === 'level' }">
        <text class="score-title">本次得分</text>
        <text class="score-value">{{ safeScore }}</text>
        <view class="score-detail">
          <text>答对 {{ safeCorrectCount }} 题</text>
          <text>答错 {{ safeWrongCount }} 题</text>
          <text>正确率 {{ accuracy }}%</text>
        </view>
        <text v-if="(store.maxCombo || 0) > 1" class="combo-info">最高连击: {{ store.maxCombo || 0 }}</text>

        <!-- 关卡结算：星级紧随分数（保持逐颗点亮） -->
        <template v-if="gameMode === 'level'">
          <view class="level-result-stars">
            <view v-for="n in 3" :key="n" class="app-icon icon-star result-star" :class="{ active: levelStars >= n }" :style="{ animationDelay: ((n - 1) * 100) + 'ms' }"></view>
          </view>
          <view v-if="volumeTitleInfo" class="score-meta-line">
            <text>{{ volumeTitleInfo.title }}</text>
            <text>{{ volumeTitleInfo.stars }}/{{ volumeTitleInfo.maxStars }} 星</text>
          </view>
          <text class="score-message">{{ levelResultMessage }}</text>
          <text v-if="!isLevelPassed && !levelAlreadyPassed && !isLastLevel" class="score-tip">未达通关标准（正确率 ≥50%），下一关未解锁</text>
        </template>

        <!-- 挑战关结算：全对才是 3 星 -->
        <template v-if="gameMode === 'challenge'">
          <view class="level-result-stars">
            <view v-for="n in 3" :key="n" class="app-icon icon-star result-star" :class="{ active: challengeStars >= n }" :style="{ animationDelay: ((n - 1) * 100) + 'ms' }"></view>
          </view>
          <text class="score-message">{{ challengeMessage }}</text>
        </template>
      </view>

      <!-- 经验奖励（错题重练与挑战关同样展示：经验全额、金币按重打 20% 结算） -->
      <view class="reward-section">
        <text class="reward-title">获得奖励</text>
        <view class="reward-items">
          <view class="reward-item">
            <view class="app-icon icon-exp reward-icon"></view>
            <text class="reward-text">+{{ displayExp }} 经验</text>
          </view>
          <view class="reward-item">
            <view class="app-icon icon-coin reward-icon"></view>
            <text class="reward-text">+{{ displayCoins }} 金币</text>
          </view>
        </view>
        <text v-if="companionBonusCredited > 0" class="companion-bonus">🌱 伙伴专注 +{{ companionBonusCredited }} 金币</text>
        <text v-if="unlockedCardCount > 0" class="companion-bonus" @tap="openChapterCard">🎴 《{{ currentCard ? currentCard.name : chapter }}》知识卡已收录，点开复习</text>
        <text v-if="coinRateTip" class="companion-bonus">{{ coinRateTip }}</text>
        <text v-if="repeatCoinTip" class="companion-bonus">{{ repeatCoinTip }}</text>
      </view>

      <!-- 学习伙伴结算：排在奖励之后，不占首屏 -->
      <view
        v-if="companionSettle"
        class="companion-settle-card"
        :class="{ 'is-levelup': companionSettle.levelBefore < companionSettle.levelAfter }"
      >
        <view class="companion-settle-img">
          <XingyaThumb :w="72" :h="105" view="bust" round />
        </view>
        <view class="companion-settle-body">
          <view class="companion-settle-head">
            <text class="companion-settle-title">学习伙伴</text>
            <text class="companion-settle-level">{{ companionLevelChange }}</text>
          </view>
          <text class="companion-settle-line">今日答对 {{ companionSettle.correct }} 题 · 伙伴经验 +{{ companionSettle.expGain }}<text v-if="companionSettle.expCapped" class="companion-exp-cap">（今日已达上限 {{ companionSettle.expCap }}，明天恢复）</text></text>
          <text class="companion-settle-word">{{ companionSettleWord }}</text>
          <view class="companion-settle-mood">
            <view class="companion-settle-track">
              <view class="companion-settle-fill" :style="{ width: companionSettle.mood + '%' }"></view>
            </view>
            <text class="companion-settle-mood-text">心情 {{ companionSettle.mood }}/100</text>
          </view>
        </view>
      </view>

      <!-- 剧情收束：排在奖励之后，不占首屏；按册懒取，加载中先挂骨架 -->
      <view v-if="storyCloseLoading" class="story-close-card story-close-skeleton">
        <view class="skeleton-line skeleton-label"></view>
        <view class="skeleton-line"></view>
        <view class="skeleton-line skeleton-short"></view>
      </view>
      <view v-if="storyCloseText" class="story-close-card">
        <view class="story-close-head">
          <text class="story-close-label">📖 本{{ unitWord }}收束 · {{ chapter }}</text>
        </view>
        <text class="story-close-text">{{ storyCloseText }}</text>
        <StoryNarration v-if="storyNarrationClose" class="story-close-narration" :src="storyNarrationClose" label="听收束" />
      </view>
      </template>

      <!-- 每题回顾 -->
      <view class="review-section">
        <view class="review-title" @tap="showReview = !showReview">
          <text>答题回顾</text>
          <text class="review-arrow" :class="{ open: showReview }">›</text>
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
              <!-- 错题前置缺口：能定位到前置课时才出现，点一下直达那张知识卡 -->
              <view
                v-if="!record.isCorrect && prereqHints[record.question.id]"
                class="review-prereq"
                @tap="openPrereqCard(prereqHints[record.question.id].card)"
              >
                <view class="review-prereq-main">
                  <view class="review-prereq-top">
                    <text class="review-prereq-tag">前置：{{ prereqHints[record.question.id].card.chapterTag }}</text>
                    <text class="review-prereq-name">{{ prereqHints[record.question.id].card.name }}</text>
                  </view>
                  <text v-if="prereqHints[record.question.id].mastery" class="review-prereq-mastery">要能说清：{{ prereqHints[record.question.id].mastery }}</text>
                </view>
                <text class="review-prereq-arrow">›</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- 成就解锁：默认收起，避免长列表把主操作压下首屏 -->
      <view v-if="!isExam && !isRetry && newAchievements.length > 0" class="achievement-section">
        <view class="achievement-title" @tap="showAchievements = !showAchievements">
          <text class="achievement-title-text">🏆 解锁新成就</text>
          <text class="achievement-count">{{ newAchievements.length }}</text>
          <text class="review-arrow" :class="{ open: showAchievements }">›</text>
        </view>
        <view v-if="showAchievements" class="achievement-list">
          <view
            v-for="ach in visibleNewAchievements"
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
          <text v-if="hiddenAchievementCount > 0" class="achievement-more">
            还有 {{ hiddenAchievementCount }} 个成就，去成就墙查看
          </text>
        </view>
      </view>

      <!-- 本课知识卡：答完顺路翻卡，不再只在个人页深处 -->
      <view v-if="!isExam && !isRetry && currentCard && gameMode !== 'daily' && gameMode !== 'wrong'" class="card-entry" @tap="openChapterCard">
        <text class="card-entry-icon">📖</text>
        <view class="card-entry-main">
          <text class="card-entry-title">查看本{{ unitWord }}知识卡</text>
          <text class="card-entry-sub">
            {{ currentCard.unlock.done ? currentCard.name + ' · 核心考点与易错点' : '通过第 3 关后可见卡面' }}
          </text>
        </view>
        <text class="card-entry-arrow">›</text>
      </view>

      <!-- 主操作吸底：不随回顾/成就内容下沉；次级操作留在页末 -->
      <view class="action-primary-bar">
        <button class="btn-primary" @tap="onPrimaryAction">
          {{ isRetry ? '再练一轮' : (isExam ? '再来一卷' : (gameMode === 'level' ? (isLevelPassed ? '继续闯关' : '再来一次') : (gameMode === 'challenge' ? '再挑战一次' : (gameMode === 'daily' ? '返回首页' : '再玩一次')))) }}
        </button>
      </view>

      <!-- 次级操作 -->
      <view class="action-buttons">
        <button v-if="!isExam && !isRetry && store.wrongQuestions.length > 0" class="btn-default" @tap="reviewWrong">
          错题重练
        </button>
        <button
          v-if="gameMode !== 'daily' && gameMode !== 'wrong' && gameMode !== 'random'"
          class="btn-default"
          @tap="goMap"
        >
          返回地图
        </button>
        <!-- 每日一题主按钮已是「返回首页」，次级不再重复渲染同一入口 -->
        <button v-if="!isExam && gameMode !== 'daily'" class="btn-default" @tap="goHome">
          返回首页
        </button>
      </view>
    </view>
    <LevelUp
      :visible="showLevelUp"
      :new-level="levelUpLevel"
      :coins-reward="0"
      @close="showLevelUp = false"
    />
    <AchievementUnlock
      :queue="newAchievementIds"
      :paused="levelUpPending || showLevelUp"
      @view-wall="viewAchievementsWall"
    />
  </view>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import SettleConfetti from '../../components/SettleConfetti.vue'
import { useGameStore } from '../../stores'
import { useUserStore } from '../../stores/user'
import { passiveBonus, COMPANION_DAILY_EXP_CAP } from '../../utils/companion'
import XingyaThumb from '../../components/XingyaThumb.vue'
import { pickCompanionLine } from '../../utils/companionLines'
import { getSettlementPolicy, DAILY_PER_QUESTION_EXP, DAILY_PER_CORRECT_EXP, DAILY_PER_QUESTION_COINS, DAILY_PER_CORRECT_COINS, clearPendingResult, writeGrantOutbox, clearGrantOutbox } from '../../utils/levelReward'
import { buildExpRunKey, resolveRepeatExpRate, consumeDailyRepeatExp, refundDailyRepeatExp, isRepeatExpMode, CAUSE_EXP_PER_QUESTION, CAUSE_EXP_PER_CORRECT } from '../../utils/expReward'
import { typeNames, parseLevelId } from '../../utils/questionConfig'
import { loadQuestionsBySubject, loadQuestionsByVolume, getLevelQuestions, getUnitGroups, getChapterLevels } from '../quizKit/questionLoader'
import { prefetchNextLevelBook, getConfigVolume, isMapVolume } from '../quizKit/quizPrefetch'
import { findNextLevelAfter } from '../../utils/smartAnalysis'
import { getVolumeTitle, getVolumeLabel, saveLastVolumeTitle } from '../../utils/volumeTitle'
import { getStoryIntro, hasSeenStoryClose, markStoryCloseSeen, isChapterStoryCompleted, loadStoryBook } from '../../utils/storyIntro'
import { normalizeStoryNarration } from '../../utils/storyMedia'
import StoryNarration from '../../components/StoryNarration.vue'
import { checkAchievements, calculateStats, rarityConfig } from '../../utils/achievements'
import { unlockCardsFromProgress, buildCardUnlockState } from '../../utils/cardUnlock'
import { markDailyPlanTask } from '../../utils/dailyPlan'
import { buildCardContent, loadCardContent, cardContentVersion, isCardContentReady } from '../../utils/cardContent'
import { loadPrereqHint, prereqCardUrl } from '../../utils/prereq'
import { parseQuestionLesson } from '../../utils/masteryHeat'
import { getMetricDayStats } from '../../utils/metrics'
import { buildChapterTag } from '../../utils/levelUtils'
import { grantCollectible } from '../../utils/contentCoinPolicy'
import { isRepeatCoinRun, consumeRepeatCoinsShared, refundRepeatCoinsShared } from '../../utils/repeatCoinCap'
import { claimGrant, hasGrant, markGrantPaid, isGrantPaid } from '../../utils/grantLedger'
import { clearPendingDailySettlement, getDailyQuizState, DAILY_QUIZ_TOTAL } from '../../utils/dailyQuiz'
import { buildExamWeakLessons, formatExamTime } from '../../utils/examPaper'
import { RETRY_MIN_SIZE } from '../../utils/reviewQueue'
import { ATLAS_SUBJECTS } from '../../utils/knowledgeAtlas'
import { getCardIcon } from '../../utils/cardIcons'
import { useNavBar } from '../../composables/useNavBar'
import NavBar from '../../components/NavBar.vue'
import LevelUp from '../../components/LevelUp.vue'
import AchievementUnlock from '../../components/AchievementUnlock.vue'
import { playResult, playReward, playAchievement, flushSfx } from '../../utils/sfx'

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

const store = useGameStore()
const userStore = useUserStore()
// 学习伙伴被动「陪读专注」的额外金币，按本局基础金币的 10% 取整
const companionBonus = ref(0)
// 实际入账的伙伴金币（重复路径触帽时可能小于 companionBonus）
const companionBonusCredited = ref(0)
// 伙伴结算卡：答对数、经验、等级变化、结算后心情，全部来自既有字段
const companionSettle = ref(null)
const companionLevelChange = computed(() => {
  const s = companionSettle.value
  if (!s) return ''
  return s.levelBefore < s.levelAfter ? `Lv.${s.levelAfter} · 升级` : `Lv.${s.levelAfter}`
})
// 台词走 settle:low / settle:great 池
const companionSettleWord = computed(() => pickCompanionLine({
  scene: 'settle',
  accuracy: (Number(accuracy.value) || 0) / 100,
  mood: userStore.companionMood.value,
  level: userStore.companionLevel,
  dayKey: store.getTodayStr(),
  characterId: userStore.companionOutfits.wearingCharacter,
  salt: 0
}).text)
// 本局答题进度新解锁的知识卡数量，展示在奖励区
const unlockedCardCount = ref(0)
// 结算数字滚动：只播一次；系统减少动效时直接呈现终值
const displayExp = ref(0)
const displayCoins = ref(0)
// 重复路径触帽后实际入账的基础金币；-1 表示未截断，直接用 grantedCoins
const coinGrantOverride = ref(-1)
const coinDisplayGain = computed(() => (coinGrantOverride.value >= 0 ? coinGrantOverride.value : grantedCoins.value))
let rewardCountStarted = false
let rewardRafId = 0
// 结算音效定时器：结果音先响，奖励与成就错开，避免同一个瞬间叠加
const sfxTimers = []
const scheduleSfx = (fn, delay) => {
  const id = setTimeout(fn, delay)
  sfxTimers.push(id)
}
onUnmounted(() => {
  sfxTimers.forEach((id) => clearTimeout(id))
  sfxTimers.length = 0
})
const showReview = ref(false)
const showAchievements = ref(false)
const newAchievements = ref([])
const gameMode = ref('random')
// 完成分支传入的已答题数：续答时优先用它，避免对错相加减出不足 10
const answeredParam = ref(0)
// 每日一题题集所属日期：跨 0 点完成时按它取中途账本，避免日期不符被丢弃后按全额补发
const dailySetDateParam = ref('')
// 当日题集实际题量：题池不足 10 题时按实际题量判定「已答完」，
// 与 dailyQuiz 的连签/3-7-14 天金币同一口径，首页连续天数不再停在原地
const dailySetSize = computed(() => {
  if (gameMode.value !== 'daily') return 0
  const date = dailySetDateParam.value || store.getTodayStr()
  const state = getDailyQuizState(date)
  const size = Array.isArray(state.questionIds) ? state.questionIds.length : 0
  // 读不到题集（老档/换号）时按常规 10 题口径
  return size > 0 ? size : DAILY_QUIZ_TOTAL
})
// 错因出口练习：金币按重打 20%，经验全额
const fromCause = ref(false)
const levelId = ref(null)
const chapter = ref('')
const subject = ref('history')
// 生物/化学的课次单位是「节」，结算页文案跟随学科，避免与「节」混用
const unitWord = computed(() => (subject.value === 'biology' || subject.value === 'chemistry' ? '节' : '课'))
const volume = ref('')
const celebrationTier = ref('')
// 升级提示：同一等级只弹一次，重复进入结算页不重播
const showLevelUp = ref(false)
const levelUpLevel = ref(1)
const LEVEL_UP_SEEN_KEY = 'level_up_seen_v1'
let levelUpTimer = 0
let scrollResetTimer = 0
// 升级提示待出场期间，成就提示暂停，保证两者不重叠
const levelUpPending = ref(false)
const newAchievementIds = computed(() => newAchievements.value.map(a => a.id))
// 成就扩容后单次可能解锁十几条，结算页只展示前 4 条，其余在成就墙查看
const visibleNewAchievements = computed(() => newAchievements.value.slice(0, 4))
const hiddenAchievementCount = computed(() => Math.max(0, newAchievements.value.length - visibleNewAchievements.value.length))
const isBossLevel = ref(false)
const showCardModal = ref(false)
const cardViewed = ref(false)

// 从 URL 参数恢复的关键结果数据（防止 store 数据丢失）
const urlCorrectCount = ref(null)
const urlTotalQuestions = ref(null)
const urlScore = ref(null)
const urlChallengeStars = ref(null)
// 成绩数据校验通过前不渲染正式内容，避免无参数深链先露出默认成绩
const pageReady = ref(false)
// 限时小卷：用时、未答数、组卷范围（再来一卷沿用）
const examTimeUsed = ref(0)
const examUnanswered = ref(0)
const examScope = ref('volume')
// 错题重练卷：本卷清掉（出队）与交卷后还剩的可出卷题数
const retryCleared = ref(0)
const retryRemaining = ref(0)
const volumeTitleInfo = ref(null)
const storyCloseText = ref('')
const storyCloseLoading = ref(false)
const storyNarrationClose = ref('')
// 知识卡正文：未就绪时弹窗最多等 600ms，超时按空态出，可在卡内重试
const cardContentWaiting = ref(false)
const cardContentMissing = ref(false)
const CARD_READY_WAIT_MS = 600

const answerRecords = computed(() => store.answers || [])

// 错题前置提示：只给本局答错的题补「卡在哪一节 / 那节要求什么」，按题号去重后一次取回
const prereqHints = ref({})

const loadReviewPrereqs = async () => {
  const byId = {}
  answerRecords.value.forEach((record) => {
    if (!record || record.isCorrect || !record.question || !record.question.id) return
    if (!byId[record.question.id]) byId[record.question.id] = record.question
  })
  const ids = Object.keys(byId)
  if (!ids.length) return
  const entries = await Promise.all(ids.map(async (id) => {
    const question = byId[id]
    const cardId = parseQuestionLesson(id, question.tags, question.lesson)
    const hint = cardId ? await loadPrereqHint(cardId) : null
    return [id, hint]
  }))
  const map = {}
  entries.forEach(([id, hint]) => {
    if (hint) map[id] = hint
  })
  prereqHints.value = map
}

onMounted(loadReviewPrereqs)

const openPrereqCard = (card) => {
  const url = prereqCardUrl(card)
  if (url) uni.navigateTo({ url })
}

// ==================== 限时小卷 ====================
const isExam = computed(() => gameMode.value === 'exam')
const isRetry = computed(() => gameMode.value === 'retry')
const examTotal = computed(() => (
  typeof urlTotalQuestions.value === 'number' && !isNaN(urlTotalQuestions.value)
    ? urlTotalQuestions.value
    : answerRecords.value.length + examUnanswered.value
))
const examScore = computed(() => {
  const raw = (typeof urlScore.value === 'number' && !isNaN(urlScore.value))
    ? urlScore.value
    : safeCorrectCount.value * 5
  return Math.max(0, Math.min(100, raw))
})
const examTimeUsedText = computed(() => formatExamTime(examTimeUsed.value))
// 薄弱课只统计本卷答题数 ≥2 的课，按本卷正确率升序取前 3
const examWeakLessons = computed(() => (isExam.value ? buildExamWeakLessons(answerRecords.value, 3) : []))
const formatExamLesson = (key) => {
  const parts = String(key || '').split(':')
  const subjectId = parts[0] || subject.value
  const chapterNum = Number(parts[2]) || 0
  const meta = ATLAS_SUBJECTS.find(item => item.id === subjectId)
  const tag = buildChapterTag(chapterNum, subjectId)
  const name = (meta && meta.names && meta.names[tag]) || ''
  return tag + (name ? ' ' + name : '')
}

// 安全获取正确数：优先使用 URL 参数，回退到 store；一律截断到总题数，避免超量值线性抬高经验
const safeCorrectCount = computed(() => {
  const total = (typeof urlTotalQuestions.value === 'number' && !isNaN(urlTotalQuestions.value))
    ? urlTotalQuestions.value
    : (Array.isArray(store.questions) ? store.questions.length : 0)
  const raw = (typeof urlCorrectCount.value === 'number' && !isNaN(urlCorrectCount.value))
    ? urlCorrectCount.value
    : store.correctCount
  const count = Math.max(0, typeof raw === 'number' && !isNaN(raw) ? raw : 0)
  return total > 0 ? Math.min(count, total) : count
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
  // 难度加权星级开启后，以 game.vue 结算并落盘的星级为准，避免结算页与关卡地图不一致
  if (typeof urlChallengeStars.value === 'number' && !isNaN(urlChallengeStars.value)) {
    return Math.max(0, Math.min(3, urlChallengeStars.value))
  }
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
// 重打已通关的关时正确率低，不再提示「下一关未解锁」——那一关早就解锁了
const levelAlreadyPassed = computed(() => {
  const p = levelId.value ? (store.levelProgress || {})[levelId.value] : null
  return !!(p && (p.completed || (p.stars || 0) > 0))
})
// 每课固定 3 关；第 3 关是本册/本课末关，不存在「下一关未解锁」
const isLastLevel = computed(() => {
  const raw = String(levelId.value || '').replace(/-speed$/, '')
  return /-3$/.test(raw)
})
// Boss 奖励（卡片）仅在通关后展示；未达标直接走普通结算+再来一次
const showBossReward = computed(() => isBossLevel.value && isLevelPassed.value)

const knowledgeCard = computed(() => {
  const card = currentCard.value
  if (!card) return null
  // 依赖分片加载版本：异步内容到位后自动补齐
  cardContentVersion.value
  // 卡面正文优先取知识卡数据文件；文件未就位时不编内容，留空走空态
  const content = buildCardContent(card, store.wrongQuestions)
  if (content.hasFile) {
    return {
      title: card.name,
      period: `${card.volumeName} · ${card.chapterTag}`,
      keyPoints: content.points.map(p => p.title),
      summary: content.conclusion,
      source: 'card'
    }
  }
  // 只有新分片一个内容源：未就位时留空，由弹窗给空态与重试
  return {
    title: card.name,
    period: `${card.volumeName} · ${card.chapterTag}`,
    keyPoints: [],
    summary: '',
    source: 'none'
  }
})

// 本课知识卡：按学科 + 课次标签定位；有册参数时优先同册，避免跨册同课次错配
const cardState = computed(() => buildCardUnlockState(store))
const currentCard = computed(() => {
  const tag = chapter.value || (levelId.value ? buildChapterTag(parseLevelId(levelId.value).chapter, subject.value) : '')
  if (!tag) return null
  const matched = cardState.value.cards.filter(c => c.subject === subject.value && c.chapterTag === tag)
  if (!matched.length) return null
  // 结果页 volume 是题库 key（grade7a / morality8a），卡片 id 用册配置 key，先归一
  const volumeKey = getConfigVolume(subject.value, volume.value)
  return (volumeKey && matched.find(c => c.volume === volumeKey)) || matched[0]
})

// 结果页知识卡：按学科懒取正文，失败保持空态
watch(currentCard, (card) => {
  if (card) loadCardContent(card.subject)
}, { immediate: true })

// 答完一课顺路翻卡：直接打开本课卡面，图鉴页再按 subject/volume/chapter 定位
const openChapterCard = () => {
  const card = currentCard.value
  if (!card) return
  uni.navigateTo({
    url: `/packageQuiz/knowledge-atlas/knowledge-atlas?subject=${card.subject}&volume=${card.volume}&chapter=${card.chapter}`
  })
}

// 重打结算口径统一取自 levelReward：
// 金币按 20%、经验首通全额 / 重打第 2 次 50% / 第 3 次起 30%、周常不计、总答题数与正确率照加
// 挑战关冷启动重放时 currentLevelId 不落盘，直接用会得到空串、尝试次数读成 0、折扣变 100%。
// 改用一起落盘的 lastChallengeReward.challengeKey 还原 runKey（记录尝试时用的是 challenge: 前缀）。
const expRunKey = computed(() => {
  if (gameMode.value !== 'challenge') return buildExpRunKey(gameMode.value, levelId.value)
  const saved = store.lastChallengeReward && store.lastChallengeReward.challengeKey
  const raw = String(saved || store.currentLevelId || '').replace(/^challenge:/, '')
  return raw ? 'challenge:' + raw : ''
})
const expRunRate = computed(() => {
  if (gameMode.value === 'daily' || gameMode.value === 'wrong' || fromCause.value) return 1
  const info = gameMode.value === 'challenge' ? store.lastChallengeReward : store.lastLevelReward
  return resolveRepeatExpRate({ mode: gameMode.value, info, levelId: levelId.value, runKey: expRunKey.value })
})
const settlementPolicy = computed(() => {
  const info = gameMode.value === 'challenge' ? store.lastChallengeReward : store.lastLevelReward
  return getSettlementPolicy(gameMode.value, info, levelId.value, expRunRate.value)
})
// 非首通经验：错因出口、错题重练、重练卷、随机练习、限时小卷、重打第 2 次起，统一受每日上限约束
// 随机练习不看来源参数：结算页「再练一组」丢掉 from=cause 后同样计入 1200 日帽
const repeatExpGrant = computed(() => fromCause.value || isRepeatExpMode(gameMode.value) || expRunRate.value < 1)
const levelCoinRate = computed(() => (fromCause.value ? 0.2 : settlementPolicy.value.coinRate))
const coinRateTip = computed(() => {
  const rate = levelCoinRate.value
  if (rate >= 1) return ''
  if (gameMode.value === 'wrong' || fromCause.value) return '错题重练按 20% 结算'
  if (rate <= 0.2) return '重打奖励按 20% 结算'
  return `首通奖励按 ${Math.round(rate * 100)}% 结算`
})

// 重复/复习路径计日帽；首通、挑战、每日一题、限时小卷不计
const levelFirstClearThisRun = computed(() => {
  const info = store.lastLevelReward
  if (!info || !info.firstClear) return false
  return String(info.levelId || '').replace(/-speed$/, '') === String(levelId.value || '').replace(/-speed$/, '')
})
const repeatCoinRun = computed(() => isRepeatCoinRun(gameMode.value, {
  firstClear: levelFirstClearThisRun.value,
  fromCause: fromCause.value
}))
const repeatCoinInfo = ref(null)
const repeatCoinTip = computed(() => {
  const info = repeatCoinInfo.value
  if (!info || info.requested <= 0) return ''
  // 帽值固定 30/日；剩余按本次额度口径展示，与中途退出预览同一算法
  const cap = Number(info.cap) || 0
  if (info.capped) {
    return `今日重复收益已达上限 ${cap}，本局 +${info.granted}；经验与进度照常`
  }
  return `今日重复收益 +${info.granted} · 本局还可 +${info.remaining}（日上限 ${cap}）`
})
// 每日一题按题量折算，不与关卡 5+5×答对 同一口径：
// 每题 2 经验 + 答对额外 5 经验，每题 1 金币 + 答对额外 2 金币
// 10 题全错 = 20 经验 / 10 金币，全对 = 70 经验 / 30 金币
const dailyTotalCount = computed(() => safeCorrectCount.value + safeWrongCount.value)
const earnedExp = computed(() => {
  let base
  if (gameMode.value === 'daily') {
    base = dailyTotalCount.value * DAILY_PER_QUESTION_EXP + safeCorrectCount.value * DAILY_PER_CORRECT_EXP
  } else if (fromCause.value) {
    // 错因出口练习按单题计价，避免 1 题即拿 10+10×答对 的整局底分
    base = dailyTotalCount.value * CAUSE_EXP_PER_QUESTION + safeCorrectCount.value * CAUSE_EXP_PER_CORRECT
  } else {
    base = 10 + safeCorrectCount.value * 10
  }
  return Math.round(base * settlementPolicy.value.expRate)
})
const earnedCoins = computed(() => {
  if (gameMode.value === 'daily') {
    return dailyTotalCount.value * DAILY_PER_QUESTION_COINS + safeCorrectCount.value * DAILY_PER_CORRECT_COINS
  }
  return Math.round((5 + safeCorrectCount.value * 5) * levelCoinRate.value)
})

// 中途退出时已按已答题先发过奖励：结算页只补差额，页面显示与实际入账都按差额
const midwayPaidExp = ref(0)
const midwayPaidCoins = ref(0)
const grantedExp = computed(() => Math.max(0, earnedExp.value - midwayPaidExp.value))
const grantedCoins = computed(() => Math.max(0, earnedCoins.value - midwayPaidCoins.value))
// 每日非首通经验上限截断后的实际发放值；-1 表示未截断，直接用 grantedExp
const expGrantOverride = ref(-1)
const expDisplayGain = computed(() => (expGrantOverride.value >= 0 ? expGrantOverride.value : grantedExp.value))

const prefersReducedMotion = () => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// 金币/经验 600ms 自增：由 onMounted 触发一次，重复渲染不重播
const startRewardCountUp = () => {
  const expTarget = expDisplayGain.value
  const coinTarget = coinDisplayGain.value
  if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
    displayExp.value = expTarget
    displayCoins.value = coinTarget
    return
  }
  const duration = 600
  const startTime = Date.now()
  const step = () => {
    const progress = Math.min(1, (Date.now() - startTime) / duration)
    const eased = 1 - Math.pow(1 - progress, 3)
    displayExp.value = Math.round(expTarget * eased)
    displayCoins.value = Math.round(coinTarget * eased)
    if (progress < 1) {
      rewardRafId = requestAnimationFrame(step)
    } else {
      rewardRafId = 0
      displayExp.value = expTarget
      displayCoins.value = coinTarget
    }
  }
  rewardRafId = requestAnimationFrame(step)
}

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
const loadStoryClose = async () => {
  if (gameMode.value !== 'level') return
  const chapterNum = levelId.value ? parseLevelId(levelId.value).chapter : 0
  if (!isChapterStoryCompleted(store.levelProgress, chapterNum, subject.value)) return
  if (hasSeenStoryClose(chapter.value, volume.value, subject.value)) return
  // 资格成立才按册拉取文案：加载期间先挂骨架，取不到（离线/坏数据）则整卡撤掉
  storyCloseLoading.value = true
  try {
    await loadStoryBook(subject.value, volume.value)
    const intro = getStoryIntro(subject.value, volume.value, chapter.value)
    if (!intro || !intro.close) return
    storyCloseText.value = intro.close
    storyNarrationClose.value = normalizeStoryNarration(intro).close
    markStoryCloseSeen(chapter.value, volume.value, subject.value)
  } finally {
    storyCloseLoading.value = false
  }
}

onMounted(loadStoryClose)

// 结算页出现即预取下一关所属册：玩家点「继续闯关」时目标册已在内存里
let nextBookPrefetch = null
onMounted(() => {
  if (gameMode.value !== 'level') return
  nextBookPrefetch = prefetchNextLevelBook(store)
})
// 结算数字只滚一次：首次挂载后启动，重复渲染不重播
onMounted(() => {
  if (rewardCountStarted) return
  rewardCountStarted = true
  nextTick(startRewardCountUp)
})

// 快速离开结算页时中断未完成的预取，命中缓存或已完成的请求不受影响
onUnmounted(() => {
  if (levelUpTimer) {
    clearTimeout(levelUpTimer)
    levelUpTimer = 0
  }
  if (scrollResetTimer) {
    clearTimeout(scrollResetTimer)
    scrollResetTimer = 0
  }
  if (rewardRafId) {
    cancelAnimationFrame(rewardRafId)
    rewardRafId = 0
  }
  if (nextBookPrefetch) {
    nextBookPrefetch.cancel()
    nextBookPrefetch = null
  }
})

onLoad(async (options) => {
  // 答题页可能已滚动到解析处，切页时 window 会保留该位置，成绩卡被顶到导航栏下沿，
  // 「导航栏 → 成绩卡」之间就没有礼花带的可用空间；进页把滚动归零，转场结束后再补一次
  const resetScroll = () => {
    // #ifdef H5
    window.scrollTo(0, 0)
    // #endif
    // #ifndef H5
    uni.pageScrollTo({ scrollTop: 0, duration: 0 })
    // #endif
  }
  resetScroll()
  // 页面切换：先把上一页未播完的反馈音收掉，再播结算音
  flushSfx()
  scrollResetTimer = setTimeout(resetScroll, 150)
  gameMode.value = options?.mode || 'random'
  answeredParam.value = Number(options?.answered) || 0
  dailySetDateParam.value = decodeURIComponent(options?.dset || '')
  fromCause.value = options?.from === 'cause'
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
  if (gameMode.value === 'exam' || gameMode.value === 'retry') {
    const parsedTimeUsed = parseInt(options?.timeUsed)
    const parsedUnanswered = parseInt(options?.unanswered)
    if (!isNaN(parsedTimeUsed)) examTimeUsed.value = parsedTimeUsed
    if (!isNaN(parsedUnanswered)) examUnanswered.value = parsedUnanswered
  }
  if (gameMode.value === 'exam') {
    examScope.value = options?.scope === 'subject' ? 'subject' : 'volume'
  }
  if (gameMode.value === 'retry') {
    const parsedCleared = parseInt(options?.cleared)
    const parsedRemaining = parseInt(options?.remaining)
    if (!isNaN(parsedCleared)) retryCleared.value = Math.max(0, parsedCleared)
    if (!isNaN(parsedRemaining)) retryRemaining.value = Math.max(0, parsedRemaining)
  }

  console.log('[Result] Page params:', { mode: gameMode.value, levelId: levelId.value, chapter: chapter.value, isBoss: isBossLevel.value })
  console.log('[Result] Knowledge card:', knowledgeCard.value)

  // 检查答题数据是否有效，防止时序问题导致 earnedExp 计算异常
  // 如果 URL 参数提供了基本结果数据，则允许继续显示结果（即使 store 已丢失）
  const hasUrlData = typeof urlCorrectCount.value === 'number' && typeof urlTotalQuestions.value === 'number'
  if (store.answers.length === 0 && !hasUrlData) {
    // 没有可结算数据：一并清掉待打开标记，避免启动时反复拉起空结算页
    clearPendingResult()
    uni.showToast({ title: '数据已过期', icon: 'none', duration: 2000 })
    setTimeout(() => {
      uni.switchTab({ url: '/pages/index/index' })
    }, 1500)
    return
  }
  pageReady.value = true

  // 仅在本次答题有记录时发奖，避免刷新或回退重复结算；
  // 错题重练同样发奖：经验全额、金币按重打 20%，但不加伙伴被动、不重复累加统计
  // 限时小卷不发奖、不计成就，只留成绩与逐题回看
  let rewardCredited = false
  if (store.answers.length > 0 && gameMode.value !== 'exam' && gameMode.value !== 'retry') {
    const isChallenge = gameMode.value === 'challenge'
    const isWrongRetry = gameMode.value === 'wrong'
    // 本次结算身份：重进同一个结算页时直接短路，伙伴经验也不再加一遍。
    // 没有结算对象（错题重练/随机/错因）时用「本局答题签名」：首条作答时间 + 题量，
    // 同一局重进不变、新一局必然不同
    const clearInfo = store.lastLevelReward
    const challengeInfo = store.lastChallengeReward
    const cleanLevel = String(levelId.value || '').replace('-speed', '')
    const clearSameLevel = String(clearInfo && clearInfo.levelId || '').replace('-speed', '') === cleanLevel
    const settlement = isChallenge
      ? (challengeInfo && challengeInfo.id ? challengeInfo : null)
      : ((gameMode.value === 'level' || gameMode.value === 'speed') && clearSameLevel && clearInfo && clearInfo.id ? clearInfo : null)
    const runList = store.answers || []
    const runSig = (settlement || !runList.length)
      ? ''
      : `${gameMode.value}:${runList.length}:${Number((runList[0] && runList[0].timestamp) || 0)}`
    const settlementKey = settlement ? `settlement:${settlement.id}` : (runSig ? `run:${runSig}` : '')
    const alreadySettled = !!(settlement && settlement.settled) || (!!settlementKey && hasGrant(settlementKey))
    // 中途退出已先发过的部分从本局应得里扣掉，避免同一批题目发两次
    if (gameMode.value === 'daily') {
      const paid = store.takeDailyMidwayReward(dailySetDateParam.value || store.getTodayStr())
      midwayPaidExp.value = paid.exp
      midwayPaidCoins.value = paid.coins
    } else if (gameMode.value === 'level' || gameMode.value === 'speed') {
      const info = store.lastLevelReward
      midwayPaidExp.value = Number(info && info.paidExp) || 0
      midwayPaidCoins.value = Number(info && info.paidCoins) || 0
    }
    // 伙伴经验延后到「确认本次奖励未被判重复」之后再入账：
    // blocked 时直接不加，不需要回滚；outbox 仍只补 exp/coins 也不会丢这一份伙伴经验。
    let companionExpBase = 0
    let companionLevelBefore = userStore.companionLevel
    if (!isWrongRetry && !alreadySettled) {
      // 学习伙伴：先按本地日结算衰减，再用结算后的心情判断被动是否生效
      const todayKey = store.getTodayStr()
      const hasComboMaster = store.achievements.includes('combo_master')
      userStore.settleCompanion(todayKey, hasComboMaster)
      const bonusRate = passiveBonus(userStore)
      // 挑战关不给被动金币：挑战是唯一不计 21/日帽的路径，加成等于往这条路上叠加
      companionBonus.value = (!isChallenge && bonusRate > 0)
        ? Math.round(earnedCoins.value * bonusRate)
        : 0

      // 伙伴成长：每关 +5（闯关/速通/挑战），每答对 +1（每日答题不额外算关卡）
      const levelExp = (gameMode.value === 'level' || gameMode.value === 'speed' || gameMode.value === 'challenge') ? 5 : 0
      companionLevelBefore = userStore.companionLevel
      companionExpBase = levelExp + safeCorrectCount.value
    }

    // 挑战关沿用关卡档位：10 + 10×答对经验、5 + 5×答对金币，重打按 20%
    const levelBefore = userStore.level
    // 非首通经验受每日上限约束：超出的部分不进账，页面数字同步按实发显示
    let expToGrant = grantedExp.value
    // 重进同一个结算页：不再消耗经验/金币额度，只按 0 显示
    // 记下本次真正占用的经验额度：判定为「已发」时要和金币额度一起退回
    let expQuotaUsed = 0
    if (repeatExpGrant.value && !alreadySettled) {
      expToGrant = consumeDailyRepeatExp(expToGrant)
      expGrantOverride.value = expToGrant
      expQuotaUsed = expToGrant
    }
    // 重复路径共用每日金币帽：基础金币与伙伴加成都计入，超出部分不再入账
    let baseCredited = grantedCoins.value
    let bonusCredited = companionBonus.value
    let totalCoins = baseCredited + bonusCredited
    if (repeatCoinRun.value && !alreadySettled) {
      const requested = totalCoins
      const cap = consumeRepeatCoinsShared(
        requested,
        store.getTodayStr(),
        userStore.repeatCoinDaily,
        store.countAnsweredOn(store.getTodayStr())
      )
      totalCoins = cap.granted
      baseCredited = Math.min(baseCredited, totalCoins)
      bonusCredited = totalCoins - baseCredited
      coinGrantOverride.value = baseCredited
      repeatCoinInfo.value = {
        requested,
        granted: cap.granted,
        remaining: cap.remaining,
        cap: cap.cap,
        capped: cap.capped
      }
      if (cap.next) userStore.repeatCoinDaily = cap.next
    }

    // 首通/升星与每日一题：同一份奖励在两个标签页之间只发一次。
    // 发奖判定绑到「这一次结算」本身（结算 id / 本局答题签名 + settled 标记 + 账本），
    // 不再看 answers 是否非空：answers 已落盘，按它判定会让刷新/前进/pending 重放都再发一遍
    let rewardId = ''
    const dailyDateKey = dailySetDateParam.value || store.getTodayStr()
    if (gameMode.value === 'daily') {
      rewardId = `dailyquiz:${dailyDateKey}`
    } else if (isChallenge) {
      if (challengeInfo && challengeInfo.firstClear) {
        rewardId = `challengereward:${challengeInfo.challengeKey}:first`
      } else if (challengeInfo && challengeInfo.starImproved) {
        rewardId = `challengereward:${challengeInfo.challengeKey}:star${Number(challengeInfo.stars) || 0}`
      }
    } else if (!isWrongRetry && (gameMode.value === 'level' || gameMode.value === 'speed') && clearInfo && clearSameLevel) {
      if (clearInfo.firstClear) rewardId = `levelreward:${gameMode.value}:${cleanLevel}:first`
      else if (clearInfo.starImproved) rewardId = `levelreward:${gameMode.value}:${cleanLevel}:star${Number(clearInfo.stars) || 0}`
    }
    // 先按应发值渲染，判定为“已发”时再归零，避免奖励区闪现“无奖励”
    rewardCredited = expToGrant > 0 || totalCoins > 0
    const claimIds = []
    // outbox 里要占的账本 id：即使本次被判为「已发」也要用它判断该不该清补发记录
    const boxClaimIds = [settlementKey, rewardId].filter(Boolean)
    let blocked = alreadySettled
    const needGrant = expToGrant > 0 || totalCoins > 0
    // 提交边界：先把待补发记录（含要占的账本 id）落盘，再记账、再入账。
    // 任何一步被杀，启动时 outbox 还在就补记账再补发，不会「账本已记、奖励没发」
    if (!alreadySettled && needGrant) {
      writeGrantOutbox({
        exp: expToGrant,
        coins: totalCoins,
        claimIds: boxClaimIds
      })
    }
    if (!blocked && needGrant && settlementKey) {
      if (await claimGrant(settlementKey)) claimIds.push(settlementKey)
      else blocked = true
    }
    if (!blocked && needGrant && rewardId) {
      if (await claimGrant(rewardId)) claimIds.push(rewardId)
      else blocked = true
    }
    if (blocked) {
      // 这次结算已被别的标签/上次补发发过：刚扣掉的重复金币与重复经验额度都要还回去，
      // 不能扣了额度却不进账（经验侧此前只退了异常分支）
      if (repeatCoinInfo.value && repeatCoinInfo.value.granted > 0) {
        const info = repeatCoinInfo.value
        const refund = refundRepeatCoinsShared(info.granted, store.getTodayStr())
        // 只有额度真的写回去，界面才改成「已退」；写失败时保持本局已用，
        // 与持久化额度同口径，避免显示已退、额度实际没还
        if (refund.refunded > 0) {
          repeatCoinInfo.value = {
            ...info,
            granted: info.granted - refund.refunded,
            remaining: info.remaining + refund.refunded
          }
        }
      }
      if (expQuotaUsed > 0) {
        refundDailyRepeatExp(expQuotaUsed)
        expQuotaUsed = 0
      }
      expToGrant = 0
      totalCoins = 0
      baseCredited = 0
      bonusCredited = 0
      expGrantOverride.value = 0
      coinGrantOverride.value = 0
      // 本局没有实发奖励，伙伴结算卡不展示（伙伴经验此时尚未入账，无需回滚）
      companionSettle.value = null
      // 只有「同 rewardId 的另一半已确认入账（paid）」才能清 outbox：
      // 仅看到新鲜占位说明对方还没入账，清掉会在对方崩溃时两边都不发；
      // 死占位/负年龄交给启动补发的接手路径处理
      if (boxClaimIds.some((id) => isGrantPaid(id))) clearGrantOutbox()
    }

    let expResult = null
    // 入账进度：中途失败时只把没进账的部分留给补发，避免重进结算页把已到账的部分再发一次
    let expCredited = 0
    let coinsCredited = 0
    try {
      expResult = store.addExp(expToGrant)
      expCredited = expToGrant
      companionBonusCredited.value = bonusCredited
      store.addCoins(totalCoins)
      coinsCredited = totalCoins
      // 伙伴经验在奖励确认入账后才落库：blocked 时不会走到这里，不需要回滚
      if (companionExpBase > 0) {
        const companionExpRes = userStore.gainCompanionExp(companionExpBase)
        const companionExpGain = companionExpRes && companionExpRes.ok ? companionExpRes.gain : companionExpBase
        // 今日答对数：挑战/小卷不写 answerHistory，优先取日级指标，历史仅作兜底
        const todayStart = new Date()
        todayStart.setHours(0, 0, 0, 0)
        const todayHistoryCorrect = store.answerHistory.filter(
          (item) => item && item.isCorrect && Number(item.timestamp) >= todayStart.getTime()
        ).length
        const todayMetric = getMetricDayStats(todayStart.getTime(), Date.now() + 1)
        const todayCorrect = Math.max(todayHistoryCorrect, todayMetric.correct)
        companionSettle.value = {
          correct: todayCorrect,
          expGain: companionExpGain,
          // 日帽触顶时结算数字可能为 0，附一句说明，避免误以为没算
          expCapped: !!(companionExpRes && companionExpRes.ok && companionExpRes.capped),
          expCap: COMPANION_DAILY_EXP_CAP,
          levelBefore: companionLevelBefore,
          levelAfter: userStore.companionLevel,
          mood: userStore.companionMood.value
        }
      }
      // 入账后立刻记「已入账」并清 outbox，再去做其他存档写。
      // 否则这几步之间被杀时 outbox 还在、账本还没标 paid，启动补发会按全额再发一次。
      if (!blocked) {
        claimIds.forEach((id) => markGrantPaid(id))
        clearGrantOutbox()
      }
      if (gameMode.value === 'daily') clearPendingDailySettlement(dailyDateKey)
      // 同一结算页重进靠 settled 标记直接短路，不必再查账本
      if (!blocked && settlement) {
        settlement.settled = true
        store.saveToStorage()
      }
      rewardCredited = expToGrant > 0 || totalCoins > 0
    } catch (e) {
      // 入账失败：账本占位保留（重进结算页不会再发一次），只把没进账的部分留在 outbox，
      // 由启动补发那条路径补齐差额；已到账的部分不会被再发一遍
      if (repeatExpGrant.value && expCredited === 0) refundDailyRepeatExp(expToGrant)
      expQuotaUsed = 0
      writeGrantOutbox({
        exp: Math.max(0, expToGrant - expCredited),
        coins: Math.max(0, totalCoins - coinsCredited),
        claimIds: boxClaimIds
      })
      console.error('[Result] 奖励入账失败:', e)
      expToGrant = 0
      totalCoins = 0
      companionBonusCredited.value = 0
      expGrantOverride.value = 0
      coinGrantOverride.value = 0
      rewardCredited = false
      uni.showToast({ title: '奖励入账失败，下次启动会自动补发', icon: 'none' })
    }

    // 首次通关发「首通印」；只认本次结算的 firstClear，重进不补发
    if (!isChallenge && !isWrongRetry && (gameMode.value === 'level' || gameMode.value === 'speed')) {
      const levelInfo = store.lastLevelReward
      const sameLevel = String(levelInfo && levelInfo.levelId || '').replace('-speed', '') === String(levelId.value || '').replace('-speed', '')
      if (levelInfo && levelInfo.firstClear && sameLevel) {
        grantCollectible(userStore, 'seal-first-clear')
      }
    }

    // 发奖后等级变化：仅升级时弹一次，按等级去重，重复进入不重播
    if (expResult && expResult.leveledUp) {
      let seenLevel = Number(uni.getStorageSync(LEVEL_UP_SEEN_KEY) || 0)
      // 存档重置后等级低于记录值，视为新进度，重新允许提示
      if (levelBefore < seenLevel) seenLevel = levelBefore
      if (expResult.newLevel > seenLevel) {
        uni.setStorageSync(LEVEL_UP_SEEN_KEY, expResult.newLevel)
        levelUpLevel.value = expResult.newLevel
        levelUpPending.value = true
        levelUpTimer = setTimeout(() => {
          levelUpPending.value = false
          showLevelUp.value = true
        }, 500)
      }
    }

    if (!isChallenge && !isWrongRetry && !blocked) {
      updateGameStats()
    }

    // 知识卡答题解锁：所有模式统一判定，结果只追加 owned，不扣金币
    const cardUnlock = unlockCardsFromProgress(store, userStore)
    if (cardUnlock && cardUnlock.count > 0) {
      unlockedCardCount.value = cardUnlock.count
    }

    // 成就检查放在解锁之后，卡量类成就（收集 10/30/…）当轮即可判定
    if (!isChallenge && !isWrongRetry && !blocked) {
      checkNewAchievements()
    }
  }

  // 庆祝动画：三星或正确率 ≥90% 长档，80–89% 短档；小卷按得分百分比判定
  // 错题重练、错题重练卷与挑战关继续保持不放礼花
  const celebrateScore = gameMode.value === 'exam' ? examScore.value : accuracy.value
  if (gameMode.value !== 'wrong' && gameMode.value !== 'challenge' && gameMode.value !== 'retry' && (levelStars.value >= 3 || celebrateScore >= 80)) {
    celebrationTier.value = (levelStars.value >= 3 || celebrateScore >= 90) ? 'high' : 'low'
  }

  // 结算音效：闯关/挑战先给结果音，奖励与成就随后错开，避免同一个瞬间叠成一片
  if (gameMode.value === 'level') playResult(levelStars.value >= 1)
  else if (gameMode.value === 'challenge') playResult(challengeStars.value >= 3)
  if (rewardCredited) scheduleSfx(playReward, 420)
  if (newAchievements.value.length > 0) scheduleSfx(playAchievement, 980)

  // 结算已走完：清掉待打开标记，避免下次启动被同一个结算页重复拉起
  clearPendingResult()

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
  // 已答题数以完成分支传入值为准；旧存档缺 wrongCount 时也不会把 10 题算成 9 题
  const total = answeredParam.value || (store.correctCount + store.wrongCount)

  if (gameMode.value === 'daily' && total > 0 && total >= dailySetSize.value) {
    // 连签只保留一个入口：今天签过就 no-op，与每日计划全亮共用
    store.checkInToday()
    // 连签金币由 game.vue 的每日一题分支统一发放，这里只维护签到天数，避免重复发币
  }

  // 每日计划：闯关/速通通关即算「闯 1 关」
  if ((gameMode.value === 'level' || gameMode.value === 'speed') && levelStars.value >= 1) {
    markDailyPlanTask('level')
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
    // 这里在 game 层那次保存之后才推入新成就：必须再存一次，
    // 否则结算完立刻杀进程，本次解锁的成就会随内存一起丢
    store.saveToStorage()
  }
}

// 注意：成就检查仅在结果页触发。如果用户中途退出（不进入结果页），
// 成就会在下次进入结果页时触发（因为成就基于累计数据），所以实际上不会丢失。

// 打开知识卡：正文未就绪时最多等 600ms，避免先出旧内容/空壳再跳变
const showKnowledgeCard = async () => {
  const card = currentCard.value
  cardContentMissing.value = false
  if (card && !isCardContentReady(card.subject)) {
    cardContentWaiting.value = true
    await Promise.race([
      loadCardContent(card.subject),
      new Promise((resolve) => setTimeout(resolve, CARD_READY_WAIT_MS))
    ])
    cardContentWaiting.value = false
    cardContentMissing.value = !isCardContentReady(card.subject)
  }
  showCardModal.value = true
}

// 卡内重试：用户主动点击，给足加载时间，仍失败则保持空态
const retryCardContent = async () => {
  const card = currentCard.value
  if (!card) return
  cardContentMissing.value = false
  cardContentWaiting.value = true
  await Promise.race([
    loadCardContent(card.subject),
    new Promise((resolve) => setTimeout(resolve, 6000))
  ])
  cardContentWaiting.value = false
  cardContentMissing.value = !isCardContentReady(card.subject)
}

// 关闭卡片弹窗
const closeCardModal = () => {
  showCardModal.value = false
}

// 构建返回地图页的URL：优先使用关卡来源学科/册别的真实标识，不再按课次猜册
const getMapUrl = (highlightId) => {
  const params = []
  params.push('subject=' + subject.value)

  // volume 可能是题库资源 key（如挑战关传入 grade7a），先归一成地图认的册配置 key
  let mapVolume = getConfigVolume(subject.value, volume.value)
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
  // 兜底不要写死七上：化学没有七上，落到该学科第一个合法册
  if (!isMapVolume(mapVolume)) mapVolume = subject.value === 'chemistry' ? 'lower' : 'upper'

  params.push('volume=' + mapVolume)
  if (highlightId) params.push('highlight=' + highlightId)
  return '/packageQuiz/adventure-map/adventure-map?' + params.join('&')
}

// 结算页操作互斥：连点会执行两次回调，出现两次 redirectTo/switchTab 与两次 resetGame
let actionLocked = false
const beginAction = () => {
  if (actionLocked) return false
  actionLocked = true
  // 跳转失败或仍停留在本页时解锁，避免页面永久不可点
  setTimeout(() => { actionLocked = false }, 600)
  return true
}

// 保存卡片并继续 - Boss关卡收下卡片后直接跳转地图
const saveCardAndContinue = () => {
  if (!beginAction()) return
  showCardModal.value = false
  if (gameMode.value === 'level' && levelId.value) {
    const completedLevelId = levelId.value
    // resetGame 挪到跳转成功回调：跳转失败时本局作答与结算信息还在，
    // 停留结算页仍可重试，不会被清成空档导致后续补结算被跳过
    uni.redirectTo({
      url: getMapUrl(completedLevelId),
      success: () => { store.resetGame() },
      fail: () => uni.showToast({ title: '跳转失败，请重试', icon: 'none' })
    })
  } else {
    cardViewed.value = true
    uni.showToast({ title: '卡片已收录', icon: 'success', duration: 1500 })
  }
}

// H5 分享降级：系统分享不可用或被拒时复制卡片文本，别把失败吞掉
const copyShareText = (text) => {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => uni.showToast({ title: '卡片内容已复制', icon: 'none' }),
      () => uni.showToast({ title: '复制失败，请长按卡片保存', icon: 'none' })
    )
    return
  }
  uni.showToast({ title: '当前浏览器不支持分享', icon: 'none' })
}

// 分享卡片
const onShare = () => {
  const card = knowledgeCard.value
  // Boss 关 / 未收录卡时没有卡片内容：明确提示，不再静默
  if (!card) {
    uni.showToast({ title: '本关暂无知识卡，暂不能分享', icon: 'none' })
    return
  }
  // 微信小程序分享：实际由 open-type="share" 触发 onShareAppMessage
  // #ifdef H5
  {
    const title = card.title || ('时空印记 · 本' + unitWord.value + '知识卡')
    const text = `${title}\n${card.summary || ''}`.trim()
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      navigator.share({ title, text }).catch((err) => {
        // 用户主动取消不打扰；分享失败则落到复制
        if (err && err.name === 'AbortError') return
        copyShareText(text)
      })
      return
    }
    copyShareText(text)
    return
  }
  // #endif
  console.log('分享知识卡片:', card.title)
}

// 跳过卡片直接继续 - Boss关卡也直接跳转地图
const skipCardAndContinue = () => {
  if (!beginAction()) return
  if (gameMode.value === 'level' && levelId.value) {
    const completedLevelId = levelId.value
    store.resetGame()
    uni.redirectTo({ url: getMapUrl(completedLevelId) })
  } else {
    cardViewed.value = true
  }
}

// 未达标「再来一次」：清空本关快照，从第 1 题重答同一关
// 深链/刷新直接进结算页时本局题目已不在 store，按 levelId 从题库重新取本关题目；
// 连 levelId 都没有时明确禁用入口，不再落到冒险地图
const retryLevel = async () => {
  if (!levelId.value) {
    uni.showToast({ title: '缺少关卡信息，请回地图重进', icon: 'none' })
    return
  }
  let questions = store.questions
  if (questions.length === 0) {
    try {
      const allQuestions = await loadQuestionsBySubject(subject.value)
      questions = getLevelQuestions(levelId.value, allQuestions)
    } catch (error) {
      console.error('[Result] 重开本关时题库加载失败:', error)
      questions = []
    }
    if (questions.length === 0) {
      uni.showToast({ title: '本关暂无题目，请回地图重进', icon: 'none' })
      return
    }
  }
  store.startLevel(levelId.value, questions)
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
  if (!beginAction()) return
  // 错题重练卷：重新组卷；池子不够再组一卷时给提示，不跳空页
  if (gameMode.value === 'retry') {
    if (retryRemaining.value < RETRY_MIN_SIZE) {
      uni.showToast({ title: '错题还不够组一卷', icon: 'none' })
      return
    }
    uni.redirectTo({
      url: '/packageQuiz/game/game?mode=retry',
      success: () => { store.resetGame() },
      fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
    })
    return
  }
  // 小卷再来一卷：旧卷已在交卷时清快照，这里按同范围重新组卷
  if (gameMode.value === 'exam') {
    const params = ['mode=exam', 'subject=' + subject.value, 'scope=' + examScope.value]
    if (volume.value) params.push('volume=' + volume.value)
    uni.redirectTo({
      url: '/packageQuiz/game/game?' + params.join('&'),
      fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
    })
    return
  }
  // 每日一题当天只能完成一次，结算后直接回首页，不再进入「再玩一次」
  if (gameMode.value === 'daily') {
    // 主按钮已取过 action 锁，这里不能再走 goHome 的二次取锁，否则 600ms 内点击全部失效
    goHome(true)
    return
  }
  if (gameMode.value === 'level' && !isLevelPassed.value) {
    retryLevel()
    return
  }
  // 通关后的「继续闯关」：直接进入下一个已解锁且未通关的关卡。
  // 之前统一回地图并高亮刚打完的那一关，重打旧关或跨课时会停在更前面的关卡上，
  // 看起来就像「继续闯关跳回去了」；找不到可继续的关卡（已追平/末关）才回地图。
  if (gameMode.value === 'level' && isLevelPassed.value && levelId.value) {
    const nextTarget = findNextLevelAfter(store, levelId.value)
    if (nextTarget) {
      const params = ['subject=' + nextTarget.subject, 'volume=' + nextTarget.volume, 'levelId=' + nextTarget.levelId]
      uni.redirectTo({
        url: '/packageQuiz/adventure-map/adventure-map?' + params.join('&'),
        success: () => { store.resetGame() },
        fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
      })
      return
    }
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
    // 带上学科与册，重练只取本课同学科的题
    if (subject.value) params.push('subject=' + subject.value)
    if (volume.value) params.push('volume=' + volume.value)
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
  if (!beginAction()) return
  uni.redirectTo({
    url: '/packageQuiz/game/game?mode=wrong',
    success: () => { store.resetGame() },
    fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
  })
}

const viewAchievementsWall = () => {
  uni.navigateTo({ url: '/packageQuiz/achievements/achievements' })
}

const goMap = () => {
  if (!beginAction()) return
  const targetLevelId = gameMode.value === 'daily' ? null : (levelId.value || null)
  uni.redirectTo({
    url: getMapUrl(targetLevelId),
    success: () => { store.resetGame() },
    fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
  })
}

const goHome = (fromPrimary = false) => {
  // 模板 @tap/@back 会把事件对象传进来，只有显式 true（主按钮已取锁）才跳过二次取锁
  if (fromPrimary !== true && !beginAction()) return
  uni.switchTab({
    url: '/pages/index/index',
    success: () => { store.resetGame() },
    fail: () => { uni.showToast({ title: '跳转失败', icon: 'none' }) }
  })
}
</script>

<style lang="scss" scoped>
.result-page { min-height: calc(100 * var(--vh1)); background: $c-bg; }
/* 成绩未就绪的遮挡层：无参数深链在跳转前不露出默认成绩 */
.result-loading-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $c-bg;
}
.result-loading-text { font-size: 26rpx; color: var(--c-ink-3); }

/* Boss关卡获得卡片页面 */
.get-card-section {
  padding: $spr-40;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: calc(calc(100 * var(--vh1)) - 88rpx - v-bind(statusBarHeight + 'px'));
}

.boss-complete-animation {
  text-align: center;
  margin-bottom: $spr-48;
  animation: bossAppear $motion-slow ease-out;
}

@keyframes bossAppear {
  0% { transform: scale(0.5); opacity: 0; }
  50% { transform: scale(1.1); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

.boss-icon {
  font-size: 120rpx;
  display: block;
  margin-bottom: $spr-24;
}

.boss-title {
  font-size: $fsr-48;
  font-weight: bold;
  color: $c-error-text;
  display: block;
  margin-bottom: $spr-16;
}

.boss-subtitle {
  font-size: $fsr-28;
  color: $c-gray-500;
  display: block;
}

.reward-preview {
  display: flex;
  gap: $spr-32;
  margin-bottom: $spr-48;
}

.reward-item-large {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $spr-8;
  padding: $spr-24 $spr-32;
  background: $c-surface;
  border-radius: $rr-16;
  box-shadow: $shadow-1;
}

.reward-icon-large {
  width: 48rpx;
  height: 48rpx;
  color: $c-warning;
}

.reward-text-large {
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-gray-900;
}

.card-preview {
  position: relative;
  margin-bottom: $spr-64;
  text-align: center;
}

.card-hint {
  font-size: $fsr-32;
  color: $c-brand-ink;
  font-weight: bold;
  display: block;
  margin-bottom: $spr-24;
}

.card-glow {
  width: 200rpx;
  height: 200rpx;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(245, 158, 11, 0.6) 0%, rgba(245, 158, 11, 0) 70%);
  margin: 0 auto;
  animation: glowPulse 2s ease-in-out infinite;
}

@keyframes glowPulse {
  0%, 100% { transform: scale(1); opacity: 0.8; }
  50% { transform: scale(1.2); opacity: 1; }
}

.btn-get-card {
  background: $c-warning;
  color: $c-gray-900;
  border-radius: $rr-pill;
  padding: $spr-32 $spr-64;
  font-size: $fsr-36;
  font-weight: bold;
  border: none;
  display: flex;
  align-items: center;
  gap: $spr-16;
  margin-bottom: $spr-32;
  box-shadow: $shadow-2;
  animation: btnBounce 1s ease-in-out infinite;
}

@keyframes btnBounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10rpx); }
}

.btn-icon {
  font-size: $fsr-40;
}

.btn-skip {
  background: transparent;
  color: $c-gray-500;
  font-size: $fsr-28;
  border: none;
}

/* 卡片弹窗 */
.card-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(17, 24, 39, 0.6);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: $spr-40;
}

.card-modal {
  background: $c-gray-50;
  border-radius: $rr-32;
  width: 100%;
  max-height: calc(85 * var(--vh1));
  display: flex;
  flex-direction: column;
  animation: modalSlideUp $motion-slow ease-out;
  box-shadow: $shadow-2;
  overflow: hidden;
}

@keyframes modalSlideUp {
  0% { transform: translateY(100rpx) scale(0.9); opacity: 0; }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}

/* 卡片获得动画 */
.card-reveal-animation {
  text-align: center;
  padding: $spr-24 $spr-32 $spr-16;
  animation: revealPulse $motion-slow ease-out;
}

@keyframes revealPulse {
  0% { transform: scale(0.5); opacity: 0; }
  50% { transform: scale(1.1); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

.reveal-emoji {
  font-size: 56rpx;
  display: block;
  margin-bottom: $spr-8;
}

.reveal-title {
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-gray-900;
  display: block;
}

.knowledge-card-display {
  padding: 0 $spr-32 $spr-24;
  flex: 1;
  overflow: hidden;
}

/* 白色纸张风格知识卡片 */
.knowledge-card-paper {
  background: $c-surface;
  border-radius: $rr-24;
  padding: $spr-32;
  height: 100%;
  display: flex;
  flex-direction: column;
  box-shadow: $shadow-1;
  border: 2rpx solid $c-line;
}

/* 卡片揭开：横向展开 + 轻微回弹，单次 320ms；不改变布局高度 */
.card-flip-in { transform-origin: center 40%; animation: card-unfold 320ms cubic-bezier(0.22, 0.61, 0.36, 1); }
@keyframes card-unfold {
  0% { transform: scaleX(0.55) scaleY(0.94); opacity: 0; }
  65% { transform: scaleX(1.03) scaleY(1.01); opacity: 1; }
  100% { transform: scaleX(1) scaleY(1); opacity: 1; }
}

/* 卡片头部 */
.card-paper-header {
  display: flex;
  align-items: center;
  gap: $spr-24;
  margin-bottom: $spr-24;
}

.card-paper-icon {
  width: 80rpx;
  height: 80rpx;
  background: $c-gray-100;
  border-radius: $rr-16;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: $fsr-48;
  flex-shrink: 0;
}

.card-paper-title-wrap {
  flex: 1;
}

.card-paper-title {
  font-size: $fsr-36;
  font-weight: bold;
  color: $c-gray-900;
  display: block;
  margin-bottom: $spr-8;
}

.card-paper-period {
  display: inline-block;
  background: $c-gray-100;
  border-radius: $rr-12;
  padding: 6rpx $spr-16;
}

.card-paper-period text {
  font-size: 24rpx;
  color: $c-gray-500;
}

/* 分隔线 */
.card-paper-divider {
  height: 2rpx;
  background: $c-gray-100;
  margin-bottom: $spr-24;
}

/* 卡片滚动区域 */
.card-paper-scroll {
  flex: 1;
  max-height: 480rpx;
}

/* 章节标题 */
.card-paper-section {
  margin-bottom: $spr-24;
}

.card-paper-section-title {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: $spr-16;
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-gray-900;
}

.section-title-icon {
  font-size: $fsr-28;
}

/* 知识点列表 */
.card-paper-points {
  display: flex;
  flex-direction: column;
  gap: $spr-16;
}

.card-paper-point {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  padding: $spr-16 $spr-24;
  background: $c-gray-50;
  border-radius: $rr-16;
}

.point-badge {
  width: 36rpx;
  height: 36rpx;
  background: $c-brand;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.point-badge text {
  font-size: 24rpx;
  font-weight: bold;
  color: $c-white;
}

.point-content {
  flex: 1;
  font-size: $fsr-28;
  color: $c-gray-600;
  line-height: 1.5;
}

.card-paper-empty {
  padding: $spr-16 $spr-24;
  background: $c-gray-50;
  border-radius: $rr-16;
  font-size: $fsr-28;
  color: $c-gray-500;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: $spr-16;
}
.card-retry-btn {
  min-height: 36px;
  padding: 0 24px;
  border: none;
  border-radius: 999px;
  background: $c-brand;
  color: #fff;
  font-size: 13px;
  line-height: 36px;
}

/* 知识总结 */
.card-paper-summary {
  background: $c-warning-bg;
  border-radius: $rr-16;
  padding: $spr-24 $spr-24;
  border: 2rpx solid $c-warning-bg;
}

.card-paper-summary text {
  font-size: $fsr-28;
  color: $c-gray-500;
  line-height: 1.7;
  display: block;
}

/* 操作按钮 */
.card-modal-actions {
  padding: 0 $spr-32 $spr-32;
  display: flex;
  flex-direction: column;
  gap: $spr-16;
}

.btn-share-card {
  background: $c-surface;
  color: $c-brand-ink;
  border-radius: $rr-pill;
  padding: 22rpx;
  font-size: $fsr-28;
  font-weight: bold;
  border: 2rpx solid $c-line;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
}

.btn-share-icon {
  font-size: $fsr-32;
}

.btn-save-card {
  background: $c-brand;
  color: $c-white;
  border-radius: $rr-pill;
  padding: 26rpx;
  font-size: $fsr-32;
  font-weight: bold;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  box-shadow: $shadow-2;
}

.btn-save-icon {
  font-size: $fsr-32;
}

/* 普通结算页面 */
.result-content { position: relative; padding: $sp-20; padding-bottom: calc(76px + env(safe-area-inset-bottom)); }

.score-card {
  background: $c-brand;
  border-radius: $r-16; padding: 14px 16px 13px; text-align: center; color: $c-white; margin-bottom: $sp-16;
  box-shadow: $shadow-card;
}
.score-title { font-size: $fs-12; color: rgba(255, 255, 255, 0.78); display: block; }
/* 闯关结算：成绩卡整体下移，给上方礼花带留出「导航下沿 → 卡上沿」约 60px 的实际高度 */
.score-card-level { margin-top: 44px; }
.score-value { font-size: 64px; font-weight: bold; line-height: 1.06; display: block; }
.score-detail { display: flex; justify-content: center; gap: $sp-8; font-size: $fs-12; color: rgba(255, 255, 255, 0.86); }
.combo-info { margin-top: 6px; font-size: $fs-12; color: #FFD166; display: block; }
/* 限时小卷：分数 + 满分 + 用时/未答，一屏内看完 */
.score-full-mark { display: block; font-size: $fs-12; color: rgba(255, 255, 255, 0.7); margin-top: 2px; }
.score-value.score-low { color: #FFD166; }
.retry-percent { font-size: 30px; font-weight: bold; margin-left: 2px; }
.exam-weak-card {
  background: $c-surface; border-radius: $r-16; padding: 14px $sp-16;
  margin-bottom: $sp-16; box-shadow: $shadow-card;
}
.exam-weak-title { display: block; font-size: $fs-14; font-weight: 600; color: $c-gray-900; margin-bottom: 6px; }
.exam-weak-row { display: flex; align-items: center; justify-content: space-between; gap: $sp-8; padding: 6px 0; font-size: $fs-14; }
.exam-weak-name { color: $c-gray-600; }
.exam-weak-score { color: $c-error-text; font-weight: 600; }

.reward-section { background: $c-surface; border-radius: $r-16; padding: $sp-20; margin-bottom: $sp-20; }
.reward-title { font-size: $fs-18; font-weight: bold; color: $c-gray-900; margin-bottom: $sp-16; display: block; text-align: center; }
.reward-items { display: flex; justify-content: center; gap: $sp-12; }
.reward-item { display: flex; flex: 1; min-width: 0; align-items: center; justify-content: center; white-space: nowrap; gap: 6px; padding: $sp-12; background: $c-gray-50; border-radius: $r-12; animation: reward-rise 200ms ease-out both; }
.reward-item:nth-child(2) { animation-delay: 80ms; }
@keyframes reward-rise {
  0% { transform: translateY(8px); opacity: 0; }
  100% { transform: translateY(0); opacity: 1; }
}
.reward-icon { width: 24px; height: 24px; color: $c-warning; }
.reward-text { font-size: $fs-16; font-weight: bold; color: $c-gray-900; white-space: nowrap !important; word-break: keep-all; }
.companion-bonus { display: block; margin-top: $sp-12; font-size: $fs-14; color: $c-brand-ink; text-align: center; }

/* 本课知识卡入口：答完顺路翻卡，未解锁只提示第 3 关 */
.card-entry {
  display: flex; align-items: center; gap: $sp-12;
  background: $c-surface; border-radius: $r-16;
  padding: $sp-16; margin-bottom: $sp-20;
  box-shadow: $shadow-card;
}
.card-entry-icon { font-size: 28px; }
.card-entry-main { flex: 1; min-width: 0; }
.card-entry-title { display: block; font-size: $fs-16; font-weight: bold; color: $c-gray-900; }
.card-entry-sub {
  display: block; margin-top: $sp-4;
  font-size: $fs-14; color: $c-gray-500;
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
}
.card-entry-arrow { font-size: $fs-18; color: $c-gray-500; }

/* 伙伴结算卡：排在奖励之后 */
.companion-settle-card {
  position: relative; overflow: hidden;
  display: flex; align-items: center; gap: $sp-16;
  background: $c-surface; border-radius: $r-16;
  padding: $sp-16; margin-bottom: $sp-20;
  animation: settle-in $motion-slow ease-out both;
}
.companion-settle-card.is-levelup { border: 1px solid rgba(90, 103, 216, 0.35); }
/* 升级高光：只在升级时扫过一遍，纯 transform/opacity */
.companion-settle-card.is-levelup::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(115deg, rgba(255, 255, 255, 0) 35%, rgba(255, 214, 120, 0.38) 50%, rgba(255, 255, 255, 0) 65%);
  transform: translateX(-110%);
  animation: settle-shine 900ms ease-out 200ms;
  pointer-events: none;
}
.companion-settle-card.is-levelup .companion-settle-level { animation: settle-level-pop 600ms ease-out 160ms both; }
@keyframes settle-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes settle-shine {
  from { transform: translateX(-110%); }
  to { transform: translateX(110%); }
}
@keyframes settle-level-pop {
  0% { transform: scale(0.8); }
  55% { transform: scale(1.12); }
  100% { transform: scale(1); }
}
.companion-settle-img { width: 72px; height: 105px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.companion-settle-body { flex: 1; min-width: 180px; }
.companion-settle-head { display: flex; justify-content: space-between; align-items: baseline; }
.companion-settle-title { font-size: $fs-16; font-weight: bold; color: $c-gray-900; }
.companion-settle-level { font-size: $fs-12; font-weight: bold; color: $c-brand-ink; }
.companion-settle-line { display: block; margin-top: 4px; font-size: $fs-12; color: $c-gray-500; }
.companion-exp-cap { font-size: $fs-12; color: $c-gray-400; }
.companion-settle-word { display: block; margin-top: 2px; font-size: $fs-12; color: $c-gray-900; }
.companion-settle-mood { display: flex; align-items: center; gap: $sp-8; margin-top: $sp-8; }
.companion-settle-track { flex: 1; height: 6px; background: $c-gray-100; border-radius: 3px; overflow: hidden; }
.companion-settle-fill { height: 100%; background: $grad-brand; border-radius: 3px; }
.companion-settle-mood-text { font-size: $fs-12; color: $c-gray-500; }

.review-section { background: $c-surface; border-radius: $r-16; overflow: hidden; margin-bottom: $sp-20; }
.review-title {
  display: flex; justify-content: space-between; align-items: center;
  padding: $sp-16 $sp-20; font-size: $fs-18; font-weight: bold; color: $c-gray-900;
  border-bottom: 1px solid $c-gray-100;
}
/* 展开指示：› 默认朝右，展开后旋转 90° 朝下；仅做过渡，不改变行高 */
.review-arrow {
  display: inline-block; line-height: 1;
  font-size: 22px; color: $c-gray-500;
  transform: rotate(0deg);
  transition: transform $motion-base ease;
}
.review-arrow.open { transform: rotate(90deg); }
.review-item { padding: $sp-16 $sp-20; border-bottom: 1px solid $c-gray-50; }
.review-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: $sp-8; }
.review-index {
  width: 28px; height: 28px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: $fs-14; font-weight: bold; color: $c-surface;
}
.review-correct .review-index { background: $c-success-text; }
.review-wrong .review-index { background: $c-error-text; }
.review-status { font-size: $fs-14; font-weight: bold; }
.review-correct .review-status { color: $c-success-text; }
.review-wrong .review-status { color: $c-error-text; }
.review-body { padding-left: $sp-4; }
.review-question { font-size: $fs-16; color: $c-gray-900; font-weight: 500; margin-bottom: $sp-8; line-height: 1.5; display: block; }
.review-answer-info { background: $c-gray-50; border-radius: $r-8; padding: 10px $sp-12; margin-bottom: $sp-8; }
.your-answer { font-size: $fs-14; color: $c-error-text; display: block; margin-bottom: $sp-4; }
.correct-answer-text { font-size: $fs-14; color: $c-success-text; font-weight: bold; display: block; }
.review-explanation {
  font-size: $fs-14; color: $c-gray-500; line-height: 1.5; padding: $sp-8 $sp-12;
  background: $c-brand-soft; border-radius: $r-8; border-left: 3px solid $c-brand; display: block;
}
/* 错题前置：两行——前置课次 / 该课掌握标准；整块可点，直达知识卡 */
.review-prereq {
  display: flex;
  align-items: center;
  gap: $sp-8;
  min-height: 44px;
  box-sizing: border-box;
  margin-top: $sp-8;
  padding: 8px $sp-12;
  background: $c-surface;
  border: 1px solid $c-gray-100;
  border-radius: $r-8;
}
.review-prereq-main { flex: 1; min-width: 0; }
.review-prereq-top { display: flex; align-items: center; gap: $sp-8; min-width: 0; }
.review-prereq-tag { flex-shrink: 0; font-size: $fs-12; font-weight: bold; color: $c-brand-ink; }
.review-prereq-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: $fs-12;
  color: $c-gray-600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.review-prereq-mastery {
  display: -webkit-box;
  margin-top: 3px;
  overflow: hidden;
  font-size: $fs-12;
  line-height: 1.45;
  color: $c-gray-500;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.review-prereq-arrow { flex-shrink: 0; font-size: 18px; line-height: 1; color: $c-brand-ink; }
.review-prereq:active { opacity: 0.82; }

.achievement-section { background: $c-surface; border-radius: $r-16; padding: $sp-20; margin-bottom: $sp-20; }
.achievement-title {
  display: flex; align-items: center; gap: $sp-8;
  min-height: 44px; padding: 16px 20px; margin: 0 -20px; box-sizing: border-box;
  font-size: $fs-18; font-weight: bold; color: $c-gray-900;
}
.achievement-title-text { flex: 1; }
.achievement-count { font-size: $fs-14; font-weight: normal; color: $c-gray-500; }
.achievement-list { display: flex; flex-direction: column; gap: $sp-12; margin-top: $sp-16; }
.achievement-more { display: block; margin-top: $sp-12; font-size: $fs-12; color: $c-gray-500; text-align: center; }
.achievement-item {
  display: flex; align-items: center; gap: $sp-12;
  padding: $sp-16; border-radius: $r-12;
}
.achievement-icon { font-size: 40px; }
.achievement-info { flex: 1; }
.achievement-name { font-size: $fs-16; font-weight: bold; margin-bottom: $sp-4; display: block; }
.achievement-desc { font-size: $fs-14; color: $c-gray-500; display: block; }
.achievement-rarity {
  font-size: $fs-12; font-weight: bold; padding: $sp-4 $sp-8;
  border-radius: $r-8; background: rgba(255, 255, 255, 0.5);
}

.score-meta-line { display: flex; justify-content: center; gap: $sp-8; margin-top: 4px; font-size: $fs-12; color: rgba(255, 255, 255, 0.86); }
.level-result-stars { display: flex; align-items: center; justify-content: center; gap: $sp-8; margin-top: 8px; }
.result-star { width: 22px; height: 22px; color: rgba(255, 255, 255, 0.3); }
.result-star.active { color: #FFD166; animation: star-pop 200ms ease-out both; }
@keyframes star-pop {
  0% { transform: scale(0.4); opacity: 0; }
  60% { transform: scale(1.15); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
.score-message { display: block; margin-top: 5px; font-size: $fs-12; color: rgba(255, 255, 255, 0.8); }
.score-tip { display: block; margin-top: 4px; font-size: $fs-12; color: #FFD166; }

/* 剧情收束卡片 */
.story-close-card {
  margin: $sp-16 $sp-20 0;
  background: $c-surface;
  border-radius: $r-16;
  border-left: 4px solid $c-brand;
  padding: $sp-16 $sp-20;
  box-shadow: $shadow-1;
}
.story-close-head { display: flex; align-items: center; justify-content: space-between; gap: $sp-12; margin-bottom: $sp-8; }
.story-close-label { font-size: $fs-14; font-weight: bold; color: $c-brand-ink; display: block; }
.story-close-text { font-size: $fs-16; color: $c-gray-900; line-height: 1.7; display: block; }
.story-close-narration { margin-top: $sp-12; }

/* 懒加载占位：收束卡片骨架 / 知识卡片骨架 / 离线兜底 */
.story-close-skeleton { min-height: 84px; }
.skeleton-line {
  height: 14px;
  border-radius: 7px;
  margin-bottom: 10px;
  background: linear-gradient(90deg, $c-surface-3 25%, $c-surface-2 37%, $c-surface-3 63%);
  background-size: 400% 100%;
  animation: skeletonShimmer 1.4s ease infinite;
}
.skeleton-line:last-child { margin-bottom: 0; }
.skeleton-short { width: 60%; }
.skeleton-label { width: 45%; height: 13px; }
.card-skeleton { justify-content: flex-start; }
.card-skeleton .skeleton-title { width: 55%; height: 22px; }
.card-skeleton .skeleton-line { height: 16px; }
.skeleton-hint { display: block; margin-top: 16px; font-size: 13px; color: $c-gray-500; text-align: center; }
.card-unavailable { justify-content: center; align-items: center; }
.card-unavailable-icon { font-size: 40px; line-height: 1; }
.card-unavailable-text { margin-top: 12px; font-size: 16px; font-weight: bold; color: $c-gray-900; }
.card-unavailable-hint { margin-top: 6px; font-size: 13px; color: $c-gray-500; }
@keyframes skeletonShimmer {
  0% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}

/* 主操作吸底条：与 game.vue 底部操作栏同一口径（z-index 900，高于 850 浮层） */
.action-primary-bar {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 900;
  background: $c-surface;
  border-top: 1px solid $c-line;
  padding: $sp-12 $sp-20 calc(12px + env(safe-area-inset-bottom));
  box-shadow: $shadow-1;
}
.action-buttons { margin-top: $sp-32; }
.btn-primary {
  background: $c-brand;
  color: $c-white; border-radius: $r-12; height: $btn-lg; line-height: $btn-lg;
  font-size: $fs-16; font-weight: bold; border: none;
}
.btn-primary:active { background: $c-brand-pressed; }
.btn-default {
  background: $c-surface; color: $c-brand-ink; border-radius: $r-12; height: $btn-md; line-height: $btn-md;
  font-size: $fs-16; font-weight: bold; border: 1px solid $c-brand; margin-bottom: $sp-12;
}
.btn-default:active { background: $c-brand-soft; }

/* 系统开启减少动效：P1 动效全部退化为直接呈现终态，庆祝层不展示 */
@media (prefers-reduced-motion: reduce) {
  .result-star.active,
  .reward-item,
  .card-flip-in,
  .card-reveal-animation,
  .review-arrow { transition: none !important; }
  .result-star.active { opacity: 1 !important; transform: none !important; }
  .reward-item { opacity: 1 !important; transform: none !important; }
  .card-flip-in { opacity: 1 !important; transform: none !important; }
  .companion-settle-card,
  .companion-settle-card.is-levelup .companion-settle-level {
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
  .companion-settle-card.is-levelup::after { display: none !important; }
}


</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="packageQuiz/result/result"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
