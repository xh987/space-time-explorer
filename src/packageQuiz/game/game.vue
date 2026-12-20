<template>
  <view class="game" :class="{ 'has-result': showResult }">
    <!-- 加载状态（未缓存时同时下载本册题库） -->
    <view v-if="loading" class="loading-section">
      <text class="loading-text">加载题库中...</text>
      <text class="loading-sub">未保存到本机的册会同时下载</text>
    </view>

    <template v-else>
      <!-- 导航栏组件 -->
      <NavBar :title="gameTitle" @back="requestExit" />

      <!-- 占位元素，防止内容被导航栏遮挡 -->
      <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

      <!-- 剧情引子：本课第 1 关展示，题目已加载但先显示卡片，可跳过 -->
      <view v-if="showStoryOpen" class="story-overlay">
        <view class="story-card">
          <view class="story-head">
            <text class="story-label">📖 剧情引子</text>
          </view>
          <text class="story-chapter">{{ chapter }}</text>
          <view v-if="storyImages.length" class="story-figures">
            <view v-for="(figure, index) in storyImages" :key="figure.src" class="story-figure">
              <!-- #ifdef H5 -->
              <img
                class="story-figure-img"
                :src="figure.src"
                :alt="figure.caption || '剧情配图'"
                loading="lazy"
                decoding="async"
                @click="previewStoryImage(index)"
              />
              <!-- #endif -->
              <!-- #ifndef H5 -->
              <image class="story-figure-img" :src="figure.src" mode="aspectFit" lazy-load @tap="previewStoryImage(index)" />
              <!-- #endif -->
              <text v-if="figure.caption" class="story-figure-cap">{{ figure.caption }}</text>
              <text v-if="figure.credit" class="story-figure-credit">{{ figure.credit }}</text>
            </view>
          </view>
          <text class="story-text">{{ storyOpenText }}</text>
          <StoryNarration v-if="storyNarration.open" :src="storyNarration.open" />
          <!-- Q04：线索默认只展示第一条，其余点击“查看线索”展开 -->
          <view v-if="storyClues.length" class="story-clues">
            <text class="story-clues-title">线索</text>
            <view
              v-for="(clue, index) in storyClues"
              v-show="storyCluesExpanded || index === 0"
              :key="index"
              class="story-clue"
            >
              <text class="story-clue-index">{{ index + 1 }}</text>
              <text class="story-clue-text">{{ clue }}</text>
            </view>
            <view
              v-if="storyClues.length > 1"
              class="story-clues-toggle"
              data-action="toggle-clues"
              @tap="storyCluesExpanded = !storyCluesExpanded"
            >
              <text>{{ storyCluesExpanded ? '收起线索' : `查看线索（共 ${storyClues.length} 条）` }}</text>
            </view>
          </view>
          <!-- 分子搭建试点：只在本节有模型时出现，和「开始答题」并列，可随时跳过 -->
          <view v-if="storyMoleculePuzzles.length" class="story-puzzle-link" @tap="openStoryMolecule">
            <text class="story-puzzle-ico">🧩</text>
            <text class="story-puzzle-text">动手拼一拼 · {{ storyMoleculePuzzles.length > 1 ? storyMoleculePuzzles.length + ' 个分子模型' : storyMoleculePuzzles[0].formula }}</text>
            <text class="story-puzzle-arrow">›</text>
          </view>
          <!-- 时间轴排序试点：历史相关课才有，和「开始答题」并列，可随时跳过 -->
          <view v-if="storyTimelinePuzzles.length" class="story-puzzle-link" @tap="openStoryTimeline">
            <text class="story-puzzle-ico">⏳</text>
            <text class="story-puzzle-text">排一排 · 时间轴顺序</text>
            <text class="story-puzzle-arrow">›</text>
          </view>
          <!-- 地形剖面判读试点：地理相关课才有，同样和「开始答题」并列，可随时跳过 -->
          <view v-if="storyTerrainPuzzles.length" class="story-puzzle-link" @tap="openStoryTerrain">
            <text class="story-puzzle-ico">⛰️</text>
            <text class="story-puzzle-text">看一眼 · 地形剖面判读</text>
            <text class="story-puzzle-arrow">›</text>
          </view>
          <view class="story-actions">
            <button class="story-start-btn" @tap="dismissStoryOpen">开始答题</button>
            <text class="story-skip-btn" @tap="dismissStoryOpen">跳过</text>
          </view>
        </view>
      </view>

      <!-- 分子搭建：叠在引子卡上方，关闭后回到引子卡，不改变答题流程 -->
      <MoleculeBuilder
        v-if="moleculeOpen && storyMoleculePuzzles.length"
        :puzzles="storyMoleculePuzzles"
        @close="moleculeOpen = false"
      />

      <!-- 时间轴排序：同样叠在引子卡上方，关闭后回到引子卡，不改变答题流程 -->
      <TimelineSorter
        v-if="timelineOpen && storyTimelinePuzzles.length"
        :sets="storyTimelinePuzzles"
        @close="timelineOpen = false"
      />

      <!-- 地形剖面判读：同样叠在引子卡上方，关闭后回到引子卡，不改变答题流程 -->
      <TerrainProfiler
        v-if="terrainOpen && storyTerrainPuzzles.length"
        :puzzles="storyTerrainPuzzles"
        @close="terrainOpen = false"
      />

      <!-- 0 题兜底：按原因区分未下载 / 下载失败 / 内容准备中，杜绝 1/0 白屏 -->
      <view v-if="questions.length === 0" class="empty-wrap">
        <EmptyState
          v-if="emptyKind === 'not-downloaded'"
          emoji="📡"
          title="本册未下载"
          desc="当前网络不可用，这一册还没有保存到本机，请联网后重试"
          action-text="重试"
          @action="retryLoad"
        />
        <EmptyState
          v-else-if="emptyKind === 'failed'"
          emoji="⚠️"
          title="题库下载失败"
          desc="网络异常或题库文件损坏，请重试"
          action-text="重试"
          @action="retryLoad"
        />
        <EmptyState
          v-else
          image="/static/art/empty/no-questions.webp"
          emoji="📭"
          title="本关暂无题目"
          desc="该关题库尚未覆盖，请返回选择其他关卡"
          action-text="返回"
          @action="requestExit"
        />
      </view>

      <!-- Q01：进度条右侧预留 48px+ 给 40px 圆形伙伴挂件，不再悬浮压住导航标题 -->
      <view v-if="questions.length > 0" class="progress-section">
        <view class="progress-bar">
          <view class="progress-fill" :style="{ width: progress + '%' }"></view>
        </view>
        <text class="progress-text">{{ currentIndex + 1 }} / {{ questions.length }}</text>
        <text v-if="gameMode === 'exam' || gameMode === 'retry'" class="exam-submit" @tap="confirmSubmitExam">交卷</text>
        <!-- 连击改为进度行内的小标记：不再占一整条横栏，把首屏高度让给伙伴 -->
        <text v-if="!examStyle && combo >= 2" class="combo-pill">{{ combo }} 连击</text>
        <view v-if="showCompanionDock" class="companion-dock">
          <CompanionMascot ref="mascotRef" :mood="companionMood" :combo="combo" compact />
        </view>
      </view>

      <!-- Q01：伙伴台词限制在题干上方独立一行（预留固定高度，出现/消失不推动题目） -->
      <view v-if="showCompanionDock" class="companion-line-row" aria-hidden="true">
        <text v-if="companionLineText" class="companion-line">{{ companionLineText }}</text>
      </view>

      <!-- 每日复习：今天额度与积压分开显示，做完今天即可，积压顺延 -->
      <view v-if="gameMode === 'review' && reviewCountsDaily" class="review-quota-hint">
        <text>今天 {{ reviewSessionLimit }} 题 · 积压 {{ reviewBacklog }}</text>
        <text class="review-quota-sub">做完今日额度即可，剩余自动顺延</text>
      </view>

      <!-- 限时小卷倒计时：按首进时间折算，退出/切后台不暂停 -->
      <view v-if="examStyle && questions.length > 0" class="timer-section">
        <view class="timer-bar" :class="{ warning: timeRemaining <= 120, danger: timeRemaining <= 60 }">
          <view class="timer-fill" :style="{ width: (timeRemaining / EXAM_SECONDS * 100) + '%' }"></view>
        </view>
        <view class="timer-text" :class="{ warning: timeRemaining <= 120, danger: timeRemaining <= 60 }">
          <view class="app-icon icon-timer timer-icon"></view>
          <text class="timer-value">{{ examTimeText }}</text>
        </view>
      </view>

      <!-- Boss 关错题注入提示：只给数量，不给题目/答案；进场提示 5 秒后收起，不常驻占高 -->
      <view v-if="gameMode === 'level' && bossInjectCount > 0 && bossTipVisible" class="boss-tip">
        <text class="boss-tip-text">🎯 本关已注入 {{ bossInjectCount }} 道你的错题</text>
      </view>

      <!-- 限时倒计时 -->
      <view v-if="gameMode === 'speed' && questions.length > 0" class="timer-section">
        <view class="timer-bar" :class="{ warning: timeRemaining <= TIMER_WARNING_THRESHOLD, danger: timeRemaining <= TIMER_DANGER_THRESHOLD }">
          <view class="timer-fill" :style="{ width: (timeRemaining / timeLimit * 100) + '%' }"></view>
        </view>
        <view class="timer-text" :class="{ warning: timeRemaining <= TIMER_WARNING_THRESHOLD, danger: timeRemaining <= TIMER_DANGER_THRESHOLD }">
          <view class="app-icon icon-timer timer-icon"></view>
          <text class="timer-value">{{ timeRemaining }}s</text>
        </view>
      </view>

      <!-- 得分飘字 -->
      <view v-if="showScoreFloat" class="score-float">
        +{{ scoreGain }}
      </view>

      <!-- 题目区域：答题后保留题目与选项，仅禁用点击 -->
      <view class="question-section" v-if="currentQuestion">
        <view class="question-meta">
          <text class="question-type" :class="currentQuestion.type">{{ typeLabel }}</text>
          <text v-if="reviewKindLabel" class="review-kind-tag">{{ reviewKindLabel }}</text>
          <text v-if="currentQuestion.difficulty" class="question-difficulty" :class="'diff-' + currentQuestion.difficulty">
            {{ difficultyLabel }}
          </text>
        </view>
        <view class="question-content">
          <text>{{ currentQuestion.content }}</text>
        </view>

        <!-- 题目配图（读图题）：点击全屏放大；加载失败时显示占位，题干仍可作答 -->
        <view v-if="questionImageUrl" class="question-figure">
          <image
            v-if="!imageLoadFailed"
            class="question-image"
            :src="questionImageUrl"
            :mode="currentQuestion.imageWidth ? 'aspectFit' : 'widthFix'"
            :style="questionImageStyle"
            @tap="previewQuestionImage"
            @error="handleImageError"
          />
          <text v-if="!imageLoadFailed" class="figure-zoom" @tap="previewQuestionImage">⤢ 放大</text>
          <view v-else class="image-error-placeholder">
            <text class="image-error-icon">🖼️</text>
            <text class="image-error-text">配图加载失败</text>
          </view>
          <text v-if="!imageLoadFailed" class="figure-hint">图内文字较小，点击图片可全屏放大查看</text>
        </view>

        <!-- 选择题选项 -->
        <view v-if="currentQuestion.type === 'choice' && hasChoiceOptions" class="options">
          <view
            v-for="(option, index) in currentQuestion.options"
            :key="index"
            class="option-item"
            :class="{
              'selected': selectedOption === index && !showResult,
              'correct': showResult && index === currentQuestion.answer,
              'wrong': showResult && selectedOption === index && index !== currentQuestion.answer,
              'dim': showResult && index !== currentQuestion.answer && selectedOption !== index
            }"
            @tap="selectOption(index)"
          >
            <text class="option-label">{{ ['A', 'B', 'C', 'D'][index] }}</text>
            <text class="option-text">{{ option }}</text>
            <text v-if="showResult && index === currentQuestion.answer" class="option-icon correct-icon">✓</text>
            <text v-if="showResult && selectedOption === index && index !== currentQuestion.answer" class="option-icon wrong-icon">✗</text>
          </view>
        </view>

        <!-- 判断题 -->
        <view v-else-if="currentQuestion.type === 'judge'" class="judge-section">
          <view
            class="judge-option"
            :class="{
              'selected': selectedOption === 0 && !showResult,
              'correct': showResult && judgeTruth,
              'wrong': showResult && selectedOption === 0 && !judgeTruth,
              'dim': showResult && selectedOption !== 0 && !judgeTruth
            }"
            @tap="selectOption(0)"
          >
            <text class="judge-icon">✅</text>
            <text>正确</text>
            <text v-if="showResult && judgeTruth" class="judge-state correct">✓</text>
            <text v-if="showResult && selectedOption === 0 && !judgeTruth" class="judge-state wrong">✗</text>
          </view>
          <view
            class="judge-option"
            :class="{
              'selected': selectedOption === 1 && !showResult,
              'correct': showResult && !judgeTruth,
              'wrong': showResult && selectedOption === 1 && judgeTruth,
              'dim': showResult && selectedOption !== 1 && judgeTruth
            }"
            @tap="selectOption(1)"
          >
            <text class="judge-icon">❌</text>
            <text>错误</text>
            <text v-if="showResult && !judgeTruth" class="judge-state correct">✓</text>
            <text v-if="showResult && selectedOption === 1 && judgeTruth" class="judge-state wrong">✗</text>
          </view>
        </view>

        <!-- 填空题 -->
        <view v-else-if="currentQuestion.type === 'fill'" class="fill-section">
          <input
            v-model="fillAnswer"
            class="fill-input"
            placeholder="请输入答案"
            :disabled="showResult"
            @confirm="checkFillAnswer"
          />
          <button v-if="!showResult" class="submit-btn" @tap="checkFillAnswer">提交</button>
        </view>

        <!-- 题型/字段异常兜底：至少留一个可点控件，避免整页无操作只能退出 -->
        <view v-else class="fill-section">
          <text class="figure-hint">本题数据异常，无法作答</text>
          <button v-if="!showResult" class="submit-btn" @tap="skipBrokenQuestion">跳过本题</button>
        </view>
      </view>

      <!-- 结果反馈：解析位于选项下方 -->
      <view v-if="showResult" class="result-section">
        <!-- Q03：答错只保留红色描边/字母与一个叉；“回答错误”与正确答案合并为一行 -->
        <view class="result-line">
          <text class="result-mark" :class="{ correct: isCorrect, wrong: !isCorrect }">{{ isCorrect ? '✓' : '✗' }}</text>
          <text class="result-text" :class="{ correct: isCorrect, wrong: !isCorrect }">
            {{ isCorrect ? '回答正确！' : '回答错误 · 正确答案：' + getCorrectAnswerText() }}
          </text>
        </view>
        <!-- 伙伴台词：答对/答错都贴在反馈区上方，跟着视线走，2.6 秒自动消失 -->
        <view v-if="companionTip" class="companion-tip" :class="'tone-' + companionTipTone">{{ companionTip }}</view>
        <view class="explanation" v-if="currentQuestion.explanation">
          <text class="explanation-title">📖 解析</text>
          <text class="explanation-content">{{ currentQuestion.explanation }}</text>
        </view>
        <!-- 答错顺路复习：一次点击开本课卡，半屏不打断本局 -->
        <view v-if="!isCorrect && cardSheetCard" class="card-lookup" @tap="openCardSheet">
          <text class="card-lookup-text">📖 看本{{ unitWord }}知识卡</text>
          <text class="card-lookup-hint">已定位到本{{ unitWord }}易错点 ›</text>
        </view>
        <!-- 前置缺口：这题卡在哪一节、那节要求能说清什么；点一下直达那张知识卡 -->
        <view v-if="!isCorrect && prereqHint" class="prereq-hint" @tap="openPrereqCard">
          <view class="prereq-hint-main">
            <view class="prereq-hint-top">
              <text class="prereq-hint-tag">前置：{{ prereqHint.card.chapterTag }}</text>
              <text class="prereq-hint-name">{{ prereqHint.card.name }}</text>
            </view>
            <text v-if="prereqHint.mastery" class="prereq-hint-mastery">要能说清：{{ prereqHint.mastery }}</text>
          </view>
          <text class="prereq-hint-arrow">›</text>
        </view>
      </view>

      <!-- 底部固定操作区 -->
      <view v-if="showResult" class="answer-footer">
        <button class="next-btn" @tap="nextQuestion">
          {{ isLastQuestion ? (gameMode === 'review' ? '完成复习' : '查看结果') : '下一题' }}
        </button>
        <view class="report-error-btn" @tap="reportQuestionError">
          <text class="report-error-text">报告此题有误</text>
        </view>
      </view>

      <!-- 半屏知识卡：答错后原地复习，关闭即回到本题 -->
      <view v-if="cardSheetOpen && cardSheetCard" class="card-sheet-overlay" @tap="closeCardSheet">
        <view class="card-sheet" @tap.stop>
          <view class="card-sheet-head">
            <text class="card-sheet-title">{{ cardSheetCard.name }}</text>
            <text class="card-sheet-period">{{ cardSheetCard.volumeName }} · {{ cardSheetCard.chapterTag }}</text>
            <text class="card-sheet-badge">第 3 关 · BOSS</text>
            <text class="card-sheet-close" @tap="closeCardSheet">✕</text>
          </view>

          <scroll-view class="card-sheet-body" scroll-y>
            <!-- 未解锁：只显示课名和解锁条件，正文不外露 -->
            <view v-if="!cardSheetCard.unlock.done" class="card-sheet-gate">
              <text class="card-sheet-gate-icon">🔒</text>
              <text class="card-sheet-gate-text">通过本{{ unitWord }}第 3 关后收录</text>
              <text class="card-sheet-gate-progress">已通关 {{ cardSheetCard.unlock.current }}/3 关</text>
            </view>
            <template v-else>
              <view class="card-sheet-section">
                <text class="card-sheet-label">📌 核心考点</text>
                <view v-if="cardSheetContent && cardSheetContent.points.length" class="card-sheet-points">
                  <view v-for="(point, i) in cardSheetContent.points" :key="i" class="card-sheet-point">
                    <text class="card-sheet-point-title">{{ point.title }}</text>
                    <text v-if="point.detail" class="card-sheet-point-detail">{{ point.detail }}</text>
                  </view>
                </view>
                <text v-else class="card-sheet-empty">本{{ unitWord }}考点整理中，稍后补齐</text>
              </view>

              <view class="card-sheet-section">
                <text class="card-sheet-label">⚠️ 易错点</text>
                <view v-if="cardSheetContent && cardSheetContent.pitfalls.length" class="card-sheet-pits">
                  <view
                    v-for="pit in cardSheetContent.pitfalls"
                    :key="pit.id"
                    class="card-sheet-pit"
                    :class="{ 'is-current': currentQuestion && pit.id === currentQuestion.id }"
                  >
                    <text class="card-sheet-pit-q">{{ pit.question }}</text>
                    <text v-if="pit.answerText" class="card-sheet-pit-a">正确答案：{{ pit.answerText }}</text>
                  </view>
                </view>
                <text v-else class="card-sheet-empty">本{{ unitWord }}暂无未掌握错题</text>
              </view>

              <view v-if="cardSheetContent && cardSheetContent.tip" class="card-sheet-section">
                <text class="card-sheet-label">💡 易错提示</text>
                <text class="card-sheet-tip">{{ cardSheetContent.tip }}</text>
              </view>
            </template>
          </scroll-view>

          <view class="card-sheet-actions">
            <button class="card-sheet-btn ghost" @tap="goFullAtlas">完整卡面</button>
            <button class="card-sheet-btn" @tap="closeCardSheet">继续答题</button>
          </view>
        </view>
      </view>

      <!-- 复习结束：页内极短结算，不新增第二个结算页 -->
      <view v-if="reviewSummary" class="review-summary-mask" @tap="closeReviewSummary">
        <view class="review-summary" @tap.stop>
          <text class="review-summary-title">复习完成</text>
          <view class="review-summary-row">
            <text>答对 {{ reviewSummary.correct }} 题</text>
            <text>清理 {{ reviewSummary.cleared }} 题</text>
            <text>顺延 {{ reviewSummary.remaining }} 题</text>
          </view>
          <text v-if="reviewSummary.coinText" class="review-summary-coin">{{ reviewSummary.coinText }}</text>
          <button class="review-summary-btn" @tap="closeReviewSummary">完成</button>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted, watch } from 'vue'
import { onLoad, onUnload, onHide, onShow, onBackPress } from '@dcloudio/uni-app'
import { isSubjectVisible, SUBJECT_UNAVAILABLE_TIP } from '../../utils/subjectVisibility'
import { buildChapterTag } from '../../utils/levelUtils'
import { useGameStore, beginRun, isActiveRun } from '../../stores'
import { useUserStore } from '../../stores/user'
import { loadAllQuestions, loadQuestionsBySubject, loadQuestionsByVolume, getVolumeLoadError, filterQuestions, getLevelQuestions, typeNames, difficultyNames, calculateStars, filterUnlockedQuestions, parseLevelId, buildLevelId } from '../quizKit/questionLoader'
import { getLoaderVolume, getConfigVolume } from '../quizKit/quizPrefetch'
import { getDailyQuizState, ensureDailyQuestionIds, saveDailyProgress, completeDailyQuiz, savePendingDailySettlement, DAILY_QUIZ_MIX, getQuestionSubjectById } from '../../utils/dailyQuiz'
import { getDueReviewItems, getStubbornReviewItems, getReviewDailyStats, REVIEW_SESSION_LIMIT, RETRY_SIZE, RETRY_MIN_SIZE, RETRY_SECONDS, RETRY_SESSION_KEY } from '../../utils/reviewQueue'
import { buildReviewPlans } from '../../utils/reviewVariant'
import { pickWeakPracticeQuestions } from '../../utils/weakPoints'
import { parseQuestionLesson } from '../../utils/masteryHeat'
import { buildScopedPools, getChapterVolume } from '../../utils/learnedScope'
import { getStoryIntro, loadStoryBook } from '../../utils/storyIntro'
import { normalizeStoryMedia } from '../../utils/storyMedia'
import StoryNarration from '../../components/StoryNarration.vue'
import { getImageUrl, getBundledImageUrl } from '../../utils/questionConfig'
import { calculateComboBonus, calculateScore } from '../../utils/scoreUtils'
import { BASE_POINTS, ANIMATION_DURATION, TIMER_WARNING_THRESHOLD, TIMER_DANGER_THRESHOLD, WRONG_RETRY_LIMIT } from '../../utils/constants'
import { useNavBar } from '../../composables/useNavBar'
import NavBar from '../../components/NavBar.vue'
import CompanionMascot from '../../components/CompanionMascot.vue'
import { pickCompanionLine } from '../../utils/companionLines'
import { grantCollectible } from '../../utils/contentCoinPolicy'
import { isRepeatCoinRun, REPEAT_COIN_DAILY_CAP } from '../../utils/repeatCoinCap'
import EmptyState from '../../components/EmptyState.vue'
import MoleculeBuilder from '../molecule-kit/molecule-builder.vue'
import { getMoleculePuzzles } from '../molecule-kit/molecule-puzzles'
import TimelineSorter from '../timeline-sort/timeline-sorter.vue'
import { getTimelineSequencePuzzles } from '../timeline-sort/timeline-sequence-puzzles'
import TerrainProfiler from '../terrain-profile/terrain-profiler.vue'
import { getTerrainProfilePuzzles } from '../terrain-profile/terrain-profile-puzzles'
import {
  getChallengeQuestions,
  getChallengeKey,
  calculateChallengeStars,
  CHALLENGE_MIN_QUESTIONS
} from '../../utils/challengeConfig'
import { isDifficultyWeightedStarsEnabled, calculateDifficultyStars } from '../../utils/difficultyPlayConfig'
import { calcMidwayReward, isReplayLevelRun, savePendingResult, clearPendingResult } from '../../utils/levelReward'
import { buildExpRunKey, noteRunStart, runAttempts, expRateForAttempts } from '../../utils/expReward'
import { grantDailyStreakCoins } from '../../utils/dailyStreak'
import { requireLearningAccess } from '../../utils/trial'
import { buildCardUnlockState } from '../../utils/cardUnlock'
import { markDailyPlanTask } from '../../utils/dailyPlan'
import { buildCardContent, loadCardContent, cardContentVersion } from '../../utils/cardContent'
import { loadPrereqHint, prereqCardUrl } from '../../utils/prereq'
import { buildExamPaper, buildExamSessionId, EXAM_SECONDS, EXAM_POINTS_PER_QUESTION, formatExamTime } from '../../utils/examPaper'
import { playAnswer, setBgmScene, flushSfx } from '../../utils/sfx'

const { statusBarHeight, navBarPlaceholderHeight } = useNavBar()

const store = useGameStore()
const userStore = useUserStore()

// 对局归属：本页开局时领一个 runId。图鉴里再开复习/错题等新局会共用同一份 store，
// 这时本页的 answers/计分已被覆盖，不能再拿它结算或写续答快照。
const myRunId = ref('')
const claimRun = (mode) => { myRunId.value = beginRun(mode) }
const runTakenOver = () => !!myRunId.value && !isActiveRun(myRunId.value)

// 关卡星级：加权星级独立开关关闭时严格沿用原正确率口径；
// 只有该开关打开才走难度加权，通关门槛（>=1 星）始终为未加权正确率 50%，解锁链不变。
const resolveLevelStars = (total) => {
  if (!isDifficultyWeightedStarsEnabled()) return calculateStars(store.correctCount, total)
  return calculateDifficultyStars(store.answers, store.correctCount, total)
}

const loading = ref(true)
const questions = ref([])
// 0 题原因：'' = 题库确实没有这一关；not-downloaded = 离线未下载；failed = 联网下载失败
const emptyKind = ref('')
const currentIndex = ref(0)
const selectedOption = ref(null)
const showResult = ref(false)
// 防止「下一题」被连点重复前进/重复结算：每次提交新答案前保持锁定
const actionInFlight = ref(false)
// 中途退出：确认框只开一个、奖励只结算一次；已跳结算页后不再拦返回
const exitConfirmOpen = ref(false)
const exitSettled = ref(false)
const hasNavigatedToResult = ref(false)
// 每日一题续答时，本局之前已在其它会话答过的题数；其它模式由快照直接恢复 answers，基数为 0
const resumeAnsweredBase = ref(0)
// 随机/错题重练没有续答快照：给本局一个稳定发奖账本键，同一局反复退出只发差额
const midwayRunKey = ref('')
// 每日一题题集所属日期：跨 0 点完成/中途退出都按题集日期记账，避免连签与账本串天
const dailySetDate = ref('')
// 配图加载失败时切换为占位，不再展示破图
const imageLoadFailed = ref(false)
// 内容包覆盖图损坏时先换回内置原图，内置图也失败才显示占位
const imageUseBundled = ref(false)
const isCorrect = ref(false)
// 本地 combo 用于 UI 动画（进度行连击标记与伙伴反应），store.combo 用于持久化
const combo = ref(0)
const showScoreFloat = ref(false)
const scoreGain = ref(0)
const timeLimit = ref(0)
const timeRemaining = ref(0)
const timerInterval = ref(null)
// 速通倒计时是否因切后台而暂停：暂停期间不回前台不扣时间
const timerPaused = ref(false)
const gameMode = ref('random')
// 试用到期拦截范围：闯关与新开对局；review/wrong/retry/random 属于已有进步的入口，保留练习
const TRIAL_GATED_MODES = ['level', 'speed', 'challenge', 'daily', 'exam']
// 小卷与错题重练卷共用「无反馈 + 绝对计时 + 可续做」这套作答壳
const examStyle = computed(() => gameMode.value === 'exam' || gameMode.value === 'retry')
// 伙伴坞：考试/重练/限时/闯关都不显示，避免挡计时与选项
const showCompanionDock = computed(() => !examStyle.value && gameMode.value !== 'speed' && gameMode.value !== 'challenge')
const questionStartTime = ref(Date.now())
const fillAnswer = ref('')

// 间隔重复复习：本次会话的题键、开始时到期总数、页内极短结算
const reviewSessionKeys = ref([])
const reviewTotalDue = ref(0)
// 本次复习额度与积压：首页显示同一口径，做题页只做提醒
const reviewSessionLimit = ref(REVIEW_SESSION_LIMIT)
const reviewBacklog = ref(0)
// 只有首页「每日复习」入口计入每日额度；错题本的顽固/错题复习不占额度
const reviewCountsDaily = ref(true)
const reviewSummary = ref(null)
// 复习会话逐题计划：变式题回写原错题，原题校验只认原题
const reviewPlans = ref([])
// 复习结算只发一次金币，避免重复点「完成」重复入账
const reviewSettled = ref(null)

// 限时小卷：卷面快照键、首次进入时间、交卷锁
const examSessionKey = ref('')
const examScope = ref('volume')
const examStartedAt = ref(0)
const examFinishing = ref(false)
const examTimeText = computed(() => formatExamTime(timeRemaining.value))

// 剧情引子（本课第 1 关）：每次进入都显示，跳过只关闭卡片
const showStoryOpen = ref(false)
// 分子搭建试点：从引子卡进入，关闭后回到引子卡，不影响答题与计时
const moleculeOpen = ref(false)
const openStoryMolecule = () => {
  moleculeOpen.value = true
}
// 时间轴排序试点：同样从引子卡进入，不影响答题与计时
const timelineOpen = ref(false)
const openStoryTimeline = () => {
  timelineOpen.value = true
}
// 地形剖面判读试点：同样从引子卡进入，不影响答题与计时
const terrainOpen = ref(false)
const openStoryTerrain = () => {
  terrainOpen.value = true
}
const bossInjectCount = ref(0)
// 注入提示只在进场时露一次，不常驻：到点收起后不再占任何高度
const bossTipVisible = ref(false)
let bossTipTimer = null
const BOSS_TIP_MS = 5000
const armBossTip = () => {
  if (bossTipTimer) clearTimeout(bossTipTimer)
  bossTipTimer = null
  if (bossInjectCount.value <= 0) {
    bossTipVisible.value = false
    return
  }
  bossTipVisible.value = true
  bossTipTimer = setTimeout(() => {
    bossTipVisible.value = false
    bossTipTimer = null
  }, BOSS_TIP_MS)
}
const storyOpenText = ref('')
const storyClues = ref([])
const storyCluesExpanded = ref(false)
const storyImages = ref([])
const storyNarration = ref({ open: '', close: '' })
const dismissStoryOpen = () => {
  showStoryOpen.value = false
}
const previewStoryImage = (index) => {
  const urls = storyImages.value.map((item) => item.src).filter(Boolean)
  if (!urls.length) return
  uni.previewImage({ urls, current: urls[index] || urls[0] })
}
// H5 原生 <img> 不会像 uni <image> 那样自动补 router.base：按 baseURI 解析，兼容子目录部署
function resolveStoryImageSrc(src) {
  // #ifdef H5
  try {
    if (typeof document !== 'undefined' && document.baseURI && /^\/static\//.test(src)) {
      return new URL(src.slice(1), document.baseURI).href
    }
  } catch (e) {}
  // #endif
  return src
}

// ===== 学习伙伴：进度行挂件 / 顶部台词 / 反馈区台词 =====
const mascotRef = ref(null)
const companionLineText = ref('')
// 反馈区台词：答对（连对）走 tone-ok，答错走 tone-bad
const companionTip = ref('')
const companionTipTone = ref('bad')
let companionLineTimer = null
let companionTipTimer = null
// 每次进关只开场一次，剧情引子关闭后再触发
let companionOpened = false

const companionMood = computed(() => userStore.companionMood.value)

const companionLineFor = (scene, salt = 0) => pickCompanionLine({
  scene,
  mood: userStore.companionMood.value,
  level: userStore.companionLevel,
  combo: combo.value,
  dayKey: store.getTodayStr(),
  characterId: userStore.companionOutfits.wearingCharacter,
  salt
})

const showCompanionLine = (text, duration) => {
  if (!text) return
  companionLineText.value = text
  if (companionLineTimer) clearTimeout(companionLineTimer)
  companionLineTimer = setTimeout(() => {
    companionLineText.value = ''
    companionLineTimer = null
  }, duration)
}

const openCompanionLine = () => {
  if (examStyle.value) return
  if (companionOpened || !questions.value.length) return
  companionOpened = true
  showCompanionLine(companionLineFor('start').text, 3200)
}

// 剧情引子/加载结束后各触发一次；已触发过则忽略
watch([loading, showStoryOpen, () => questions.value.length], () => {
  if (!loading.value && !showStoryOpen.value && questions.value.length > 0) openCompanionLine()
})

const clearCompanionTip = () => {
  if (companionTipTimer) clearTimeout(companionTipTimer)
  companionTipTimer = null
  companionTip.value = ''
}

const showCompanionTip = (text, tone = 'bad', duration = 2600) => {
  if (!text) return
  if (companionTipTimer) clearTimeout(companionTipTimer)
  companionTipTone.value = tone
  companionTip.value = text
  companionTipTimer = setTimeout(() => {
    companionTip.value = ''
    companionTipTimer = null
  }, duration)
}

// 答题后统一反馈：答对按连对档位升级表现，答错低头 + 反馈区上方台词
const afterAnswerFeedback = () => {
  clearStuck()
  if (isCorrect.value) {
    userStore.applyAnswerMood(true)
    const c = combo.value
    let type = 'correct'
    if (c >= 20) type = 'combo20'
    else if (c >= 10) type = 'combo10'
    else if (c >= 5 && c % 5 === 0) type = 'combo5'
    if (mascotRef.value) mascotRef.value.react(type)
    // 连对里程碑：台词贴在反馈区，和视线同屏，不留在会被滚出屏幕的进度行
    if (c === 5 || c === 10 || c === 20) {
      showCompanionTip(companionLineFor('combo', currentIndex.value).text, 'ok', 2600)
    }
  } else {
    if (mascotRef.value) mascotRef.value.react('wrong')
    // Q03：答错文案改为中性提示，不责备
    showCompanionTip('看看解析，下一题再试', 'bad', 2600)
  }
}

// 卡住：20 秒未作答，伙伴轻抬头 + 琥珀环脉冲 + 一句安抚，不弹窗、不挡选项
const STUCK_MS = 20000
let stuckTimer = null

const clearStuck = () => {
  if (stuckTimer) clearTimeout(stuckTimer)
  stuckTimer = null
}

const armStuck = () => {
  clearStuck()
  if (examStyle.value) return
  if (loading.value || showResult.value || !questions.value.length) return
  stuckTimer = setTimeout(() => {
    stuckTimer = null
    if (showResult.value) return
    if (mascotRef.value) mascotRef.value.react('stuck')
    showCompanionLine(companionLineFor('stuck', currentIndex.value).text, 3000)
  }, STUCK_MS)
}

watch([loading, showResult, currentIndex, () => questions.value.length], () => {
  if (loading.value || showResult.value || !questions.value.length) clearStuck()
  else armStuck()
})

const gameTitle = computed(() => {
  const total = questions.value.length
  const count = total > 0 ? ` ${currentIndex.value + 1}/${total}` : ''
  if (gameMode.value === 'speed') return `限时挑战${count}`
  if (gameMode.value === 'level') return `关卡挑战${count}`
  if (gameMode.value === 'daily') return `每日挑战${count}`
  if (gameMode.value === 'wrong') return `错题重练${count}`
  if (gameMode.value === 'weak') return `薄弱点练习${count}`
  if (gameMode.value === 'review') return `今日复习${count}`
  if (gameMode.value === 'exam') return `限时小卷${count}`
  if (gameMode.value === 'retry') return `错题重练卷${count}`
  return `答题${count}`
})

const currentQuestion = computed(() => questions.value[currentIndex.value])
// 判断题答案兼容字符串/数字形态：题库里偶尔出现 'true' / 1 时不能一律按 false 判
const judgeTruth = computed(() => {
  const answer = currentQuestion.value && currentQuestion.value.answer
  return answer === true || answer === 'true' || answer === 1 || answer === '正确'
})
// 选择题没有可选项（字段缺失/空数组）时不渲染选项区，走统一的异常兜底
const hasChoiceOptions = computed(() => {
  const q = currentQuestion.value
  return !!q && Array.isArray(q.options) && q.options.length > 0
})

// 复习跨学科：按当前题定位学科与本课，复用现有半屏知识卡与易错点高亮
watch(currentQuestion, (q) => {
  if (gameMode.value !== 'review' || !q) return
  subject.value = getQuestionSubjectById(q.id)
  chapter.value = (Array.isArray(q.tags) && q.tags[0]) || ''
  volume.value = ''
})

// 前置缺口：答错且当前题有跨章前置时才展示，取前置卡掌握标准的第一条。
// 按题切换即清空，异步返回后比对题号，避免上一题的前置提示串到下一题。
const prereqHint = ref(null)
let prereqHintSeq = 0

const loadPrereqHintForCurrent = () => {
  const q = currentQuestion.value
  if (!q) return
  const cardId = parseQuestionLesson(q.id, q.tags, q.lesson)
  if (!cardId) return
  const seq = ++prereqHintSeq
  loadPrereqHint(cardId)
    .then((hint) => {
      if (seq !== prereqHintSeq) return
      if (!showResult.value || isCorrect.value) return
      prereqHint.value = hint
    })
    .catch(() => {})
}

watch([showResult, currentIndex], () => {
  prereqHintSeq += 1
  prereqHint.value = null
  if (showResult.value && !isCorrect.value) loadPrereqHintForCurrent()
})

const openPrereqCard = () => {
  const hint = prereqHint.value
  if (!hint) return
  uni.navigateTo({ url: prereqCardUrl(hint.card) })
}

const progress = computed(() => {
  if (questions.value.length === 0) return 0
  return Math.round((currentIndex.value / questions.value.length) * 100)
})

const isLastQuestion = computed(() => currentIndex.value === questions.value.length - 1)

const typeLabel = computed(() => {
  if (!currentQuestion.value) return ''
  return typeNames[currentQuestion.value.type] || currentQuestion.value.type
})

const difficultyLabel = computed(() => {
  if (!currentQuestion.value) return ''
  // 题库有 70 道没有 difficulty 字段：统一显示「未标注」，不留空标签
  return difficultyNames[currentQuestion.value.difficulty] || '未标注'
})

const currentReviewPlan = computed(() => {
  if (gameMode.value !== 'review') return null
  return reviewPlans.value[currentIndex.value] || null
})

const reviewKindLabel = computed(() => {
  const plan = currentReviewPlan.value
  if (!plan) return ''
  // 每日复习只出原题：变式留到错题本强化，不在这里挤占额度
  if (plan.variantDeferred) return '原题校验'
  if (plan.degraded) return '原题校验 · 暂无同类变式'
  if (plan.kind === 'variant') return '同类变式'
  if (plan.isWrong) return '原题校验'
  return ''
})

// 配图宽度按答题区可用宽度计算，桌面端最多 720px
const figureMaxWidth = (() => {
  try {
    const w = uni.getSystemInfoSync().windowWidth || 375
    return Math.min(w - 40, 720)
  } catch (e) {
    return 343
  }
})()

const questionImageUrl = computed(() => {
  const q = currentQuestion.value
  if (!q || !q.image) return ''
  return imageUseBundled.value ? getBundledImageUrl(q.image) : getImageUrl(q.image)
})

// 有宽高时提前占位，避免图片加载完成后把选项顶下去
const questionImageStyle = computed(() => {
  const q = currentQuestion.value
  if (!q || !q.imageWidth || !q.imageHeight) return {}
  const h = Math.round(figureMaxWidth * q.imageHeight / q.imageWidth)
  return { width: '100%', height: h + 'px' }
})

const previewQuestionImage = () => {
  if (!questionImageUrl.value || imageLoadFailed.value) return
  uni.previewImage({
    urls: [questionImageUrl.value],
    current: questionImageUrl.value
  })
}

const handleImageError = () => {
  const q = currentQuestion.value
  if (q && q.image && !imageUseBundled.value) {
    const bundled = getBundledImageUrl(q.image)
    if (bundled !== questionImageUrl.value) {
      imageUseBundled.value = true
      return
    }
  }
  imageLoadFailed.value = true
}

// 系统「减弱动态效果」：解析不做淡入（CSS 已关），自动滚动也改成瞬时就位
const prefersReducedMotion = () => {
  // #ifdef H5
  try {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  } catch (e) {
    return false
  }
  // #endif
  // #ifndef H5
  return false
  // #endif
}

// 解析自动滚动：只在解析卡被底栏挡住时滚一次，已在视野内则不滚，避免每题都晃
let autoScrolledIndex = -1
const maybeScrollToExplanation = () => {
  if (autoScrolledIndex === currentIndex.value) return
  autoScrolledIndex = currentIndex.value
  const reduced = prefersReducedMotion()
  nextTick(() => {
    setTimeout(() => {
      // #ifdef H5
      const exp = document.querySelector('.explanation')
      const content = document.querySelector('.explanation-content')
      const footer = document.querySelector('.answer-footer')
      if (!exp || !footer) return
      const rect = content ? content.getBoundingClientRect() : exp.getBoundingClientRect()
      const visibleBottom = footer.getBoundingClientRect().top
      const currentScroll = window.scrollY || 0
      // 优先把解析正文整段送到底栏上沿之上；整段高于可视区时改为贴导航栏下沿对齐
      let delta = rect.bottom + 16 - visibleBottom
      if (delta <= 0) return
      const topLimit = rect.top - 96
      if (delta > topLimit) delta = topLimit
      if (delta <= 0) return
      window.scrollTo({ top: Math.round(currentScroll + delta), behavior: reduced ? 'auto' : 'smooth' })
      // #endif
      // #ifndef H5
      uni.createSelectorQuery()
        .select('.explanation').boundingClientRect()
        .select('.explanation-content').boundingClientRect()
        .select('.answer-footer').boundingClientRect()
        .selectViewport().scrollOffset()
        .exec((res) => {
          const exp = res && res[0]
          const content = res && res[1]
          const footer = res && res[2]
          const viewport = res && res[3]
          if (!exp || !footer || !viewport) return
          const rect = content || exp
          const currentScroll = viewport.scrollTop || 0
          let delta = rect.bottom + 16 - footer.top
          if (delta <= 0) return
          const topLimit = rect.top - 96
          if (delta > topLimit) delta = topLimit
          if (delta <= 0) return
          uni.pageScrollTo({ scrollTop: Math.round(currentScroll + delta), duration: reduced ? 0 : 260 })
        })
      // #endif
    }, reduced ? 0 : 160)
  })
}

const selectOption = (index) => {
  if (showResult.value) return
  if (gameMode.value === 'exam' || gameMode.value === 'retry') {
    commitExamChoice(index)
    return
  }
  // 重新作答：放行「下一题」，保证一题只推进一次
  actionInFlight.value = false
  selectedOption.value = index
  checkAnswer()
}

// 每日一题答完最后一题立即落盘：连签与待结算奖励不依赖进入结果页
async function persistDailyCompletion() {
  if (gameMode.value !== 'daily') return
  const total = questions.value.length
  if (!total || answeredTotal() < total) return
  const setDate = dailySetDate.value || store.getTodayStr()
  const correct = Math.max(0, Math.min(Number(store.correctCount) || 0, total))
  // 连签只有一套：先走唯一入口 checkInToday 推进 store.streakDays（首页/成就口径），
  // 每日一题状态只跟随这个天数，档位金币也按它发，三处不再各算一套。
  // 只有本次真正推进（当天首次签到）才发里程碑金币，跨 0 点重复结算不会换日再发一次
  const streakAdvanced = store.checkInToday()
  const state = completeDailyQuiz(setDate, userStore.userId, total, correct, store.streakDays)
  savePendingDailySettlement({ date: setDate, total, correct, userId: userStore.userId })
  const streakRewardText = streakAdvanced ? await grantDailyStreakRewards(state && state.streakDays) : ''
  void streakRewardText
}
// 小卷/错题重练：跳过异常题只推进，不落答案记录（未答，不计对错）
const skipExamBroken = () => {
  if (actionInFlight.value || examFinishing.value) return
  actionInFlight.value = true
  selectedOption.value = null
  fillAnswer.value = ''
  if (currentIndex.value >= questions.value.length - 1) {
    finishExam(false)
    return
  }
  currentIndex.value++
  store.currentQuestionIndex = currentIndex.value
  store.saveLevelSession()
  questionStartTime.value = Date.now()
  actionInFlight.value = false
}

// 题型/字段异常：只推进不记对错，保证页面不会卡在没有可点控件上。
// 不写答题历史、不进错题本、不推连击/正确率/周常答对目标：这道题无法作答，不该被当答错
const skipBrokenQuestion = () => {
  if (showResult.value) return
  if (gameMode.value === 'exam' || gameMode.value === 'retry') {
    skipExamBroken()
    return
  }
  // 普通模式走同一套推进逻辑：最后一道仍按正常结算链收尾，只是本局少一条作答记录。
  // 上一题推进时 actionInFlight 仍为 true（非末题分支不复位），这里先复位，
  // 否则 nextQuestion 首行直接返回、连续多道异常题时只有第 1 次能跳
  actionInFlight.value = false
  nextQuestion()
}

const checkAnswer = () => {
  const question = currentQuestion.value
  // 第一次真正作答才计「本关第几次做」：只打开不答不消耗 attempt、不提前降档
  registerExpRunStart()
  let userAns = null
  // 连击中断要用答错前的连击数判断是否给收束音
  const beforeCombo = combo.value

  if (question.type === 'judge') {
    // 答案可能是 'true'/1 等形态，统一用 judgeTruth 判定
    isCorrect.value = (selectedOption.value === 0 && judgeTruth.value) ||
                       (selectedOption.value === 1 && !judgeTruth.value)
    userAns = selectedOption.value === 0 ? true : false
  } else {
    isCorrect.value = selectedOption.value === question.answer
    userAns = selectedOption.value
  }

  showResult.value = true
  const timeSpent = Math.round((Date.now() - questionStartTime.value) / 1000)
  if (gameMode.value === 'review') {
    // 变式题写回原错题；原题校验只记 o，毕业由「原题 + 变式」判定
    const plan = currentReviewPlan.value
    if (plan) {
      store.recordReviewAnswer({
        key: plan.key,
        question,
        originalQuestion: plan.originalQuestion,
        kind: plan.kind,
        degraded: plan.degraded,
        graduateOnMax: plan.graduateOnMax,
        isCorrect: isCorrect.value,
        countDaily: reviewCountsDaily.value,
        timeSpent,
        userAnswer: userAns
      })
    } else {
      // 取不到复习计划时也按复习口径记账（不计周常题数），不再回落到关卡答题
      store.recordReviewAnswer({
        question,
        originalQuestion: question,
        kind: 'original',
        isCorrect: isCorrect.value,
        countDaily: reviewCountsDaily.value,
        timeSpent,
        userAnswer: userAns
      })
    }
  } else if (gameMode.value === 'wrong') {
    store.recordWrongReplayAnswer(isCorrect.value, timeSpent, question, userAns)
  } else if (gameMode.value === 'daily') {
    // 每日一题走主循环同一套答题函数：写入答题历史/统计/错题本，结算页才能正常发奖
    store.answerQuestion(isCorrect.value, timeSpent, question, userAns)
    saveDailyProgress(store.getTodayStr(), userStore.userId, currentIndex.value + 1, store.correctCount)
    persistDailyCompletion().catch(() => {})
  } else if (gameMode.value === 'challenge') {
    // 挑战关独立口径：不进错题本、不计入用户累计答题统计
    store.recordChallengeAnswer(isCorrect.value, timeSpent, question, userAns)
  } else {
    // 关卡/速通显式传 levelId：中途退出时也能按「已通关重打」口径排除周常计数
    store.answerQuestion(
      isCorrect.value,
      timeSpent,
      question,
      userAns,
      (gameMode.value === 'level' || gameMode.value === 'speed') ? levelId.value : ''
    )
  }
  // 每日计划：复习模式作答即算「复习到期题」
  if (gameMode.value === 'review') markDailyPlanTask('review')

  if (isCorrect.value) {
    combo.value++
    const comboBonus = calculateComboBonus(combo.value)
    scoreGain.value = calculateScore(combo.value, question.difficulty)
    showScoreFloat.value = true
    setTimeout(() => { showScoreFloat.value = false }, ANIMATION_DURATION.SCORE_FLOAT)
  } else {
    combo.value = 0
  }
  playAnswer(isCorrect.value, isCorrect.value ? combo.value : beforeCombo)
  afterAnswerFeedback()
  maybeScrollToExplanation()
}

// 填空判分：忽略全半角、空格、标点、中英文括号
const normalizeFillText = (text) => String(text == null ? '' : text)
  .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
  .replace(/[\s\u3000]/g, '')
  .replace(/[，。、；：？！“”‘’·—…《》〈〉【】（）()［］[\]{}「」『』,.;:?!'"`~@#$%^&*_+=|\\/<>-]/g, '')
  .toLowerCase()

const checkFillAnswer = () => {
  // 提交按钮与键盘确认可能先后触发，只允许计分一次
  if (showResult.value) return
  if (gameMode.value === 'exam' || gameMode.value === 'retry') {
    commitExamFill()
    return
  }
  actionInFlight.value = false
  const question = currentQuestion.value
  // 与选择题同口径：填空题也要等真正提交才计 attempt
  registerExpRunStart()
  const userAns = fillAnswer.value.trim()
  const beforeCombo = combo.value
  const correctAnswers = Array.isArray(question.answer) ? question.answer : [String(question.answer)]
  isCorrect.value = correctAnswers.some(ans => normalizeFillText(ans) === normalizeFillText(userAns))
  showResult.value = true
  const timeSpent = Math.round((Date.now() - questionStartTime.value) / 1000)
  if (gameMode.value === 'review') {
    const plan = currentReviewPlan.value
    if (plan) {
      store.recordReviewAnswer({
        key: plan.key,
        question,
        originalQuestion: plan.originalQuestion,
        kind: plan.kind,
        degraded: plan.degraded,
        graduateOnMax: plan.graduateOnMax,
        isCorrect: isCorrect.value,
        countDaily: reviewCountsDaily.value,
        timeSpent,
        userAnswer: userAns
      })
    } else {
      // 取不到复习计划时也按复习口径记账（不计周常题数），不再回落到关卡答题
      store.recordReviewAnswer({
        question,
        originalQuestion: question,
        kind: 'original',
        isCorrect: isCorrect.value,
        countDaily: reviewCountsDaily.value,
        timeSpent,
        userAnswer: userAns
      })
    }
  } else if (gameMode.value === 'wrong') {
    store.recordWrongReplayAnswer(isCorrect.value, timeSpent, question, userAns)
  } else if (gameMode.value === 'daily') {
    // 每日一题走主循环同一套答题函数：写入答题历史/统计/错题本，结算页才能正常发奖
    store.answerQuestion(isCorrect.value, timeSpent, question, userAns)
    saveDailyProgress(store.getTodayStr(), userStore.userId, currentIndex.value + 1, store.correctCount)
    persistDailyCompletion().catch(() => {})
  } else if (gameMode.value === 'challenge') {
    // 挑战关独立口径：不进错题本、不计入用户累计答题统计
    store.recordChallengeAnswer(isCorrect.value, timeSpent, question, userAns)
  } else {
    // 关卡/速通显式传 levelId：中途退出时也能按「已通关重打」口径排除周常计数
    store.answerQuestion(
      isCorrect.value,
      timeSpent,
      question,
      userAns,
      (gameMode.value === 'level' || gameMode.value === 'speed') ? levelId.value : ''
    )
  }
  // 每日计划：复习模式作答即算「复习到期题」
  if (gameMode.value === 'review') markDailyPlanTask('review')

  if (isCorrect.value) {
    combo.value++
    const comboBonus = calculateComboBonus(combo.value)
    scoreGain.value = BASE_POINTS + comboBonus
    showScoreFloat.value = true
    setTimeout(() => { showScoreFloat.value = false }, ANIMATION_DURATION.SCORE_FLOAT)
  } else {
    combo.value = 0
  }
  playAnswer(isCorrect.value, isCorrect.value ? combo.value : beforeCombo)
  afterAnswerFeedback()
  maybeScrollToExplanation()
}

// ==================== 限时小卷：无反馈作答 ====================
// 选中即记录并进下一题，不显示对错/解析；未答不计入答案记录，只算错分。
const commitExamAnswer = (userAns, isCorrect) => {
  if (actionInFlight.value || examFinishing.value) return
  actionInFlight.value = true
  const question = currentQuestion.value
  if (!question) {
    actionInFlight.value = false
    return
  }
  const timeSpent = Math.round((Date.now() - questionStartTime.value) / 1000)
  // 错题重练卷与小卷共用这套无反馈作答，只把落库入口分开，避免两套排程互相覆盖
  if (gameMode.value === 'retry') {
    store.recordRetryAnswer(isCorrect, timeSpent, question, userAns)
  } else {
    store.recordExamAnswer(isCorrect, timeSpent, question, userAns)
  }
  selectedOption.value = null
  fillAnswer.value = ''
  if (currentIndex.value >= questions.value.length - 1) {
    finishExam(false)
    return
  }
  currentIndex.value++
  store.currentQuestionIndex = currentIndex.value
  store.saveLevelSession()
  questionStartTime.value = Date.now()
  actionInFlight.value = false
}

const commitExamChoice = (index) => {
  const question = currentQuestion.value
  if (!question) return
  if (question.type === 'judge') {
    const userAns = index === 0
    commitExamAnswer(userAns, userAns === judgeTruth.value)
    return
  }
  commitExamAnswer(index, index === question.answer)
}

const commitExamFill = () => {
  const question = currentQuestion.value
  if (!question) return
  const userAns = fillAnswer.value.trim()
  if (!userAns) {
    uni.showToast({ title: '请先填写答案', icon: 'none' })
    return
  }
  const correctAnswers = Array.isArray(question.answer) ? question.answer : [String(question.answer)]
  commitExamAnswer(userAns, correctAnswers.some(ans => normalizeFillText(ans) === normalizeFillText(userAns)))
}

const stopExamTimer = () => {
  if (timerInterval.value) {
    clearInterval(timerInterval.value)
    timerInterval.value = null
  }
}

// 错题重练卷「清掉」= 本卷里已出队的题；题池只收未出队的题，所以出队即本次卷内产生
const countRetryCleared = (paper) => {
  const items = (store.reviewQueue && store.reviewQueue.items) || {}
  const graduated = new Set()
  Object.keys(items).forEach((key) => {
    if (items[key] && items[key].g === 1 && items[key].q) graduated.add(items[key].q)
  })
  return (Array.isArray(paper) ? paper : []).filter((q) => q && graduated.has(q.id)).length
}

const finishExam = (byTimeout) => {
  if (examFinishing.value) return
  examFinishing.value = true
  stopExamTimer()
  if (actionInFlight.value && !byTimeout) actionInFlight.value = false
  const total = questions.value.length
  const correct = store.correctCount
  const answered = store.answers.length
  const unanswered = Math.max(0, total - answered)
  const startedAt = examStartedAt.value || Date.now()
  const isRetry = gameMode.value === 'retry'
  const limitSeconds = isRetry ? RETRY_SECONDS : EXAM_SECONDS
  const timeUsed = Math.min(limitSeconds, Math.max(0, Math.round((Date.now() - startedAt) / 1000)))
  const score = correct * EXAM_POINTS_PER_QUESTION
  if (examSessionKey.value) store.clearLevelSession(examSessionKey.value)
  // 卷级汇总单独落一条，替代逐题 answerHistory
  store.recordExamSummary({
    mode: isRetry ? 'retry' : 'exam',
    subject: isRetry ? '' : subject.value,
    volume: isRetry ? '' : (volume.value || ''),
    scope: isRetry ? '' : examScope.value,
    total,
    correct,
    answered,
    timeUsed
  })
  if (isRetry) {
    const params = [
      'mode=retry',
      'correct=' + correct,
      'total=' + total,
      'cleared=' + countRetryCleared(questions.value),
      'remaining=' + store.getRetryPoolIds().length,
      'timeUsed=' + timeUsed,
      'unanswered=' + unanswered
    ]
    hasNavigatedToResult.value = true
    uni.redirectTo({ url: '/packageQuiz/result/result?' + params.join('&') })
    return
  }
  const params = [
    'mode=exam',
    'subject=' + subject.value,
    'scope=' + examScope.value,
    'volume=' + (volume.value || ''),
    'correct=' + correct,
    'total=' + total,
    'score=' + score,
    'timeUsed=' + timeUsed,
    'unanswered=' + unanswered
  ]
  hasNavigatedToResult.value = true
  uni.redirectTo({ url: '/packageQuiz/result/result?' + params.join('&') })
}

const confirmSubmitExam = () => {
  if (examFinishing.value) return
  const unanswered = Math.max(0, questions.value.length - store.answers.length)
  const content = unanswered > 0
    ? `还有 ${unanswered} 题未答，确认交卷？`
    : '确认交卷？'
  uni.showModal({
    title: '交卷',
    content,
    confirmText: '交卷',
    cancelText: '继续答题',
    success: (res) => {
      if (res.confirm) finishExam(false)
    }
  })
}

// 计时按首次进入绝对时间算：退出、切后台都不暂停
const tickExamRemaining = () => {
  if (!examStyle.value || examFinishing.value) return
  const limit = gameMode.value === 'retry' ? RETRY_SECONDS : EXAM_SECONDS
  const elapsed = Math.floor((Date.now() - (examStartedAt.value || Date.now())) / 1000)
  const remain = Math.max(0, limit - elapsed)
  timeRemaining.value = remain
  if (remain <= 0) finishExam(true)
}

const startExamCountdown = () => {
  stopExamTimer()
  timeLimit.value = gameMode.value === 'retry' ? RETRY_SECONDS : EXAM_SECONDS
  tickExamRemaining()
  if (examFinishing.value) return
  timerInterval.value = setInterval(tickExamRemaining, 1000)
}

const getCorrectAnswerText = () => {
  const question = currentQuestion.value
  if (question.type === 'choice') return (question.options || [])[question.answer]
  else if (question.type === 'fill') return Array.isArray(question.answer) ? question.answer.join(' / ') : question.answer
  else if (question.type === 'judge') return judgeTruth.value ? '正确' : '错误'
  return ''
}

const reportQuestionError = () => {
  const q = currentQuestion.value
  if (!q) {
    uni.showToast({ title: '当前无题目', icon: 'none' })
    return
  }
  const reports = []
  try {
    const stored = uni.getStorageSync('question_error_reports')
    if (stored) reports.push(...JSON.parse(stored))
  } catch (e) {}

  const report = {
    time: new Date().toLocaleString(),
    source: '闯关答题',
    quizId: q.id || '',
    bookId: subject.value || '',
    chapter: chapter.value || '',
    question: q.content || '',
    options: q.options || [],
    correctIndex: q.answer,
    correctAnswer: getCorrectAnswerText(),
    explanation: q.explanation || '',
    userSelected: selectedOption.value,
    issue: '',
    timestamp: Date.now()
  }

  uni.showActionSheet({
    itemList: ['选项有重复', '正确答案有误', '题目表述不清', '解析有误', '其他问题'],
    success: (res) => {
      const issues = ['选项有重复', '正确答案有误', '题目表述不清', '解析有误', '其他问题']
      report.issue = issues[res.tapIndex]
      reports.push(report)
      uni.setStorageSync('question_error_reports', JSON.stringify(reports))
      uni.showToast({ title: '已记录，感谢反馈', icon: 'success' })
    }
  })
}

// 每日一题连签奖励：发奖口径与连签判定统一在 utils/dailyStreak.js，
// 每日计划签到与每日一题结算共用，保证里程碑金币按天只发一次
async function grantDailyStreakRewards(streakDays) {
  // 按「实际签到日」记账：跨 0 点结算昨天的题集时，不能再用题集日期占一个未来日期的额度
  const rewardDate = store.getTodayStr()
  const granted = await grantDailyStreakCoins(store, streakDays, rewardDate)
  return granted > 0 ? '+' + granted + ' 金币' : ''
}

// 章节三关首次全通：只发章节印，金币口径由 contentCoinPolicy 统一为 0

function getChapterLevelIds(levelIdValue) {
  const parsed = levelIdValue ? parseLevelId(levelIdValue) : null
  if (!parsed) return []
  return [1, 2, 3].map(n => buildLevelId(parsed.chapter, n, parsed.subjectId))
}

function isChapterClearedByStars(levelIds) {
  return levelIds.length > 0 && levelIds.every(id => ((store.levelProgress[id] || {}).stars || 0) >= 1)
}

// 复习结束：页内极短结算，不跳第二个结算页，也不发奖励
const openReviewSummary = () => {
  const items = (store.reviewQueue && store.reviewQueue.items) || {}
  const cleared = reviewSessionKeys.value.filter((key) => {
    const entry = items[key]
    return !entry || entry.g === 1
  }).length
  // 复习沿重复路径发 20% 金币并计入每日重复金币帽；只结算一次
  if (!reviewSettled.value) reviewSettled.value = store.settleReviewRun(store.correctCount)
  const settle = reviewSettled.value || { granted: 0, remaining: 0, capped: false, used: 0, cap: REPEAT_COIN_DAILY_CAP }
  // 日帽固定 30；只有当日已用真的顶到帽值才提「日上限」，否则只说本局还剩多少
  const coinCap = Number(settle.cap) || REPEAT_COIN_DAILY_CAP
  const dailyCapped = Number(settle.used) >= coinCap
  const coinText = settle.granted > 0
    ? (dailyCapped
        ? `复习收益 +${settle.granted} 金币 · 今日重复收益已达上限 ${coinCap}`
        : `复习收益 +${settle.granted} 金币 · 本局还可再得 ${settle.remaining}`)
    : (dailyCapped ? `今日重复收益已达上限 ${coinCap}，本次不额外发金币` : '')
  reviewSummary.value = {
    correct: store.correctCount,
    cleared,
    remaining: reviewCountsDaily.value
      ? reviewBacklog.value
      : Math.max(0, reviewTotalDue.value - reviewSessionKeys.value.length),
    coinText
  }
  hasNavigatedToResult.value = true
}

const closeReviewSummary = () => {
  reviewSummary.value = null
  store.resetGame()
  uni.navigateBack({ fail: () => uni.redirectTo({ url: '/pages/index/index' }) })
}

// 统一结算跳转：先落盘待打开标记，跳转失败时分两级兜底，
// 避免「奖励档位已算、结果页没打开」导致首通/升星奖励丢失
const goResultPage = (url) => {
  savePendingResult(url)
  hasNavigatedToResult.value = true
  uni.redirectTo({
    url,
    fail: () => {
      // 二级兜底：重建页面栈再进结算；仍失败才按已答题结算并退回
      uni.reLaunch({
        url,
        fail: () => {
          hasNavigatedToResult.value = false
          clearPendingResult()
          settleMidwayReward()
          uni.showToast({ title: '结算页打开失败，奖励已按已答题结算', icon: 'none' })
          setTimeout(() => uni.navigateBack({ fail: () => uni.reLaunch({ url: '/pages/index/index' }) }), 900)
        }
      })
    }
  })
}

const nextQuestion = async () => {
  // 连点保护：结算跳转前同样生效，避免重复计星/重复跳页
  if (actionInFlight.value) return
  actionInFlight.value = true
  clearCompanionTip()
  clearStuck()
  if (isLastQuestion.value) {
    // 本局已被顶掉：结算数据已不属于本页，走安全退出，不写关卡结算
    if (runTakenOver()) {
      exitSupersededRun()
      return
    }
    // 复习：不跳结算页、不发奖励，页内给极短结算
    if (gameMode.value === 'review') {
      if (timerInterval.value) {
        clearInterval(timerInterval.value)
        timerInterval.value = null
      }
      openReviewSummary()
      return
    }
    // 薄弱点练习：页内收尾，不发奖励；本次作答已经写进题目统计，错误率会立即下降
    if (gameMode.value === 'weak') {
      if (timerInterval.value) {
        clearInterval(timerInterval.value)
        timerInterval.value = null
      }
      const weakTotal = questions.value.length
      const weakCorrect = Math.max(0, Math.min(Number(store.correctCount) || 0, weakTotal))
      hasNavigatedToResult.value = true
      uni.showModal({
        title: '薄弱点练习完成',
        content: `答对 ${weakCorrect}/${weakTotal} 题。本次作答已计入该知识点的错误率统计。`,
        showCancel: false,
        confirmText: '完成',
        success: () => {
          store.resetGame()
          uni.navigateBack({ fail: () => uni.redirectTo({ url: '/packageQuiz/weak-points/weak-points' }) })
        },
        fail: () => {
          store.resetGame()
          uni.navigateBack({ fail: () => uni.redirectTo({ url: '/packageQuiz/weak-points/weak-points' }) })
        }
      })
      return
    }
    // 每日一题：独立连签状态照旧落盘，随后进入正常结算链路（金币/经验由结果页发放）
    if (gameMode.value === 'daily') {
      if (timerInterval.value) {
        clearInterval(timerInterval.value)
        timerInterval.value = null
      }
      const dailyTotal = questions.value.length
      const dailyDateKey = dailySetDate.value || store.getTodayStr()
      const dailyCorrect = Math.max(0, Math.min(Number(store.correctCount) || 0, dailyTotal))
      const streakAdvanced = store.checkInToday()
      const completedDaily = completeDailyQuiz(dailyDateKey, userStore.userId, dailyTotal, dailyCorrect, store.streakDays)
      // 与 persistDailyCompletion 同口径落盘待结算：最后一题恰为异常题被跳过时也走这里，
      // 跳转结果页前被杀仍能补发当日基础奖励
      savePendingDailySettlement({ date: dailyDateKey, total: dailyTotal, correct: dailyCorrect, userId: userStore.userId })
      if (streakAdvanced) await grantDailyStreakRewards(completedDaily.streakDays)
      const dailyParams = []
      dailyParams.push('mode=daily')
      dailyParams.push('correct=' + store.correctCount)
      dailyParams.push('total=' + dailyTotal)
      dailyParams.push('answered=' + answeredTotal())
      dailyParams.push('score=' + store.score)
      // 把题集日期带到结算页：跨 0 点完成时按题集日期取中途账本，不按当天
      dailyParams.push('dset=' + encodeURIComponent(dailySetDate.value || store.getTodayStr()))
      hasNavigatedToResult.value = true
      uni.redirectTo({
        url: '/packageQuiz/result/result?' + dailyParams.join('&'),
        fail: () => {
          // 未进结算页：撤销跳转标记，按已答题兜底结算后再退回
          hasNavigatedToResult.value = false
          settleMidwayReward()
          uni.navigateBack()
        }
      })
      return
    }
    if (timerInterval.value) {
      clearInterval(timerInterval.value)
      timerInterval.value = null
    }
    let levelResultStars = null
    if ((gameMode.value === 'level' || gameMode.value === 'speed') && levelId.value) {
      const total = questions.value.length
      const stars = resolveLevelStars(total)
      levelResultStars = stars
      const chapterIds = getChapterLevelIds(levelId.value)
      const chapterWasCleared = isChapterClearedByStars(chapterIds)
      store.completeLevel(levelId.value.replace('-speed', ''), stars, store.score, store.correctCount, store.maxCombo, gameMode.value === 'speed' ? 'speed' : 'level')
      // 本局已结算：清掉本机剩余秒数，下一局从整段开始
      if (gameMode.value === 'speed') store.clearSpeedRemainingLocal(levelId.value + '-speed')
      if (!chapterWasCleared && isChapterClearedByStars(chapterIds)) {
        const gotSeal = grantCollectible(userStore, 'seal-chapter')
        uni.showToast({
          title: gotSeal ? '章节点亮 · 获得「章节印」' : '章节点亮 · 图鉴收录',
          icon: 'none'
        })
      }
    }
    // 挑战关：只记录自身最佳星级，不写关卡进度、不写星级到 levelProgress、不解锁
    const challengeStars = gameMode.value === 'challenge'
      ? calculateChallengeStars(store.correctCount, questions.value.length)
      : null
    if (challengeStars !== null) {
      store.setChallengeStars(getChallengeKey(subject.value, chapter.value), challengeStars)
      // 挑战已结算：清掉续答快照，下次挑战从第 1 题开始
      store.clearLevelSession(store.currentLevelId)
    }
    const params = []
    const starsForResult = challengeStars !== null ? challengeStars : levelResultStars
    if (starsForResult !== null) params.push('stars=' + starsForResult)
    params.push('mode=' + gameMode.value)
    if (levelId.value) params.push('levelId=' + levelId.value)
    if (fromCause.value) params.push('from=cause')
    if (chapter.value) params.push('chapter=' + encodeURIComponent(chapter.value))
    params.push('subject=' + subject.value)
    if (volume.value) params.push('volume=' + volume.value)
    params.push('correct=' + store.correctCount)
    params.push('total=' + questions.value.length)
    params.push('answered=' + answeredTotal())
    params.push('score=' + store.score)
    // 判断是否是boss关卡（第3关）
    const isBossLevel = levelId.value && (parseLevelId(levelId.value).level === 3)
    if (isBossLevel) params.push('isBoss=1')
    goResultPage('/packageQuiz/result/result?' + params.join('&'))
  } else {
    currentIndex.value++
    store.currentQuestionIndex = currentIndex.value
    // 记录当前进度，退出后可从下一道未答题继续
    store.saveLevelSession()
    selectedOption.value = null
    fillAnswer.value = ''
    showResult.value = false
    isCorrect.value = false
    imageLoadFailed.value = false
    imageUseBundled.value = false
    questionStartTime.value = Date.now()
    // 本题推进完成，放开下一题的作答/跳过入口；不复位会让「跳过本题」从第二道起失效
    actionInFlight.value = false
  }
}

// 关卡进度落盘：页内返回、切后台、直接关闭时都写入，保证地图能显示「未完成」且可续答
const persistLevelProgress = () => {
  if (gameMode.value !== 'level' || !levelId.value) return
  // 未作答不写关卡进度：只进关再退出不应产生 levelProgress / 续答快照
  if (!store.answers.length) return
  // 已答完（含已跳转结算）不再重建快照，避免完成关被误标为进行中
  if (store.answers.length >= questions.value.length) return
  store.currentQuestionIndex = currentIndex.value
  store.saveLevelProgress()
  // 保存完整续答快照（题目、分数、连击），重进可继续
  store.saveLevelSession()
  // 同时保存得分、连击等状态到关卡进度
  store.updateLevelProgress(levelId.value, {
    score: store.score,
    correctCount: store.correctCount,
    combo: store.combo,
    maxCombo: store.maxCombo
  })
}

// ==================== 中途退出：确认 + 按已答题先发奖励 ====================
// 与结算页同一公式（result.vue 的 earnedExp / earnedCoins）：
// 关卡/速通/随机/错题重练 = 10 + 10×答对 经验、5 + 5×答对 金币（关卡类金币按重打 20% 先发，结算补齐）；
// 每日一题 = 每题 2 经验 + 答对 5 经验、每题 1 金币 + 答对 2 金币。
const answeredTotal = () => Math.min(questions.value.length, resumeAnsweredBase.value + store.answers.length)

// 重打折扣：本关已通关过才打折，按「同一批题第几次做」取 50% / 30%；错因、错题类不在此口径
const currentRunExpRate = () => {
  const mode = gameMode.value
  if (mode !== 'level' && mode !== 'speed') return 1
  if (!isReplayLevelRun(store.levelProgress, levelId.value)) return 1
  return expRateForAttempts(runAttempts(buildExpRunKey(mode, levelId.value)))
}
// 非首通经验：错因/错题重练、以及已通关关卡的再次挑战
const isRepeatExpRun = () => {
  const mode = gameMode.value
  if (mode === 'random' || mode === 'wrong') return true
  if (mode === 'level' || mode === 'speed') return isReplayLevelRun(store.levelProgress, levelId.value) || currentRunExpRate() < 1
  return false
}

// 新开局登记「同一批题第几次做」：续答（已有答题记录）不重复计
const registerExpRunStart = () => {
  if (!questions.value.length) return
  if (store.answers.length > 0) return
  noteRunStart(buildExpRunKey(gameMode.value, levelId.value, store.currentLevelId))
}

const computeMidwayReward = () => calcMidwayReward(
  fromCause.value ? 'cause' : gameMode.value,
  answeredTotal(),
  store.correctCount,
  currentRunExpRate()
)

// 按「本局累计应得」记账：重复退出只发差额，结算页只补差额，避免同一批题目发两次
const settleMidwayReward = () => {
  if (runTakenOver()) return
  if (exitSettled.value || hasNavigatedToResult.value) return
  exitSettled.value = true
  if (answeredTotal() <= 0) return
  // 挑战关不进错题本、不计累计统计，中途也不发奖，完成时统一结算；
  // 复习、薄弱点练习与限时小卷同样不发奖励
  if (gameMode.value === 'challenge' || gameMode.value === 'review' || gameMode.value === 'weak' || gameMode.value === 'exam' || gameMode.value === 'retry') return
  const mode = gameMode.value
  const rewardMode = (mode === 'random' && fromCause.value) ? 'cause' : mode
  const runKey = (mode === 'level' || mode === 'speed')
    ? (store.currentLevelId || levelId.value || '')
    : (mode === 'daily' ? 'daily' : midwayRunKey.value)
  const dateKey = mode === 'daily' ? (dailySetDate.value || store.getTodayStr()) : ''
  store.settleMidwayRun(rewardMode, answeredTotal(), store.correctCount, runKey, dateKey, currentRunExpRate(), isRepeatExpRun())
  // 随机/错题重练没有结算页补差，发完即清账本，避免 levelSessions 长期堆积
  if (mode === 'wrong' || mode === 'random') store.takeMidwayReward(runKey)
}

const buildExitContent = (answered, total) => {
  if (gameMode.value === 'challenge') {
    return `已答 ${answered} 题（共 ${total} 题），退出后进度保留，下次可从下一题继续；挑战关中途退出不发放奖励。`
  }
  const { exp, coins } = computeMidwayReward()
  const firstClear = (gameMode.value === 'level' || gameMode.value === 'speed')
    ? !isReplayLevelRun(store.levelProgress, store.currentLevelId || levelId.value || '')
    : false
  const repeatMode = isRepeatCoinRun(fromCause.value ? 'cause' : gameMode.value, { firstClear })
  const remaining = repeatMode
    ? userStore.repeatCoinRemaining(store.getTodayStr(), store.countAnsweredOn(store.getTodayStr()))
    : coins
  const previewCoins = Math.min(coins, remaining)
  const capTip = previewCoins < coins ? `（今日重复收益剩余 ${remaining} 金币）` : ''
  if (gameMode.value === 'random' || gameMode.value === 'wrong') {
    return `已答 ${answered} 题（共 ${total} 题），退出将按已答题发放 +${exp} 经验、+${previewCoins} 金币${capTip}；本次练习不保留进度。`
  }
  return `已答 ${answered} 题（共 ${total} 题），退出将先按已答题发放 +${exp} 经验、+${previewCoins} 金币${capTip}，进度已保存，下次可从下一题继续；整局结算时补齐差额。`
}

const leaveGame = () => {
  if (timerInterval.value) clearInterval(timerInterval.value)
  if (!runTakenOver()) {
    persistModeSession()
    store.resetGame()
  }
  uni.navigateBack({
    // 深链直进时没有上一页，回退到本关所属地图，避免空态「返回」点了没反应
    fail: () => {
      const params = []
      if (subject.value) params.push('subject=' + subject.value)
      if (volume.value) params.push('volume=' + volume.value)
      if (levelId.value) params.push('highlight=' + levelId.value)
      uni.redirectTo({ url: '/packageQuiz/adventure-map/adventure-map?' + params.join('&') })
    }
  })
}

// 本局已被别的对局顶掉：不再读写被覆盖的 store，停掉计时后退回；
// 本关离开本页时已落过续答快照，重新进关可接着答。
let supersededExit = false
const exitSupersededRun = () => {
  if (supersededExit) return
  supersededExit = true
  if (timerInterval.value) {
    clearInterval(timerInterval.value)
    timerInterval.value = null
  }
  loading.value = false
  uni.showToast({ title: '本局已被新的练习替换，已退出', icon: 'none' })
  setTimeout(() => {
    uni.navigateBack({ fail: () => uni.redirectTo({ url: '/pages/index/index' }) })
  }, 600)
}

const requestExit = () => {
  if (hasNavigatedToResult.value || exitConfirmOpen.value || exitSettled.value || examFinishing.value) return
  // 小卷 / 错题重练卷：不结算奖励、不提示对错，只确认退出；计时按 startedAt 继续走
  if (examStyle.value) {
    const isRetry = gameMode.value === 'retry'
    exitConfirmOpen.value = true
    uni.showModal({
      title: isRetry ? '退出错题重练卷？' : '退出小卷？',
      content: `已答 ${store.answers.length} 题（共 ${questions.value.length} 题），计时不会暂停，下次可继续作答。`,
      confirmText: '退出',
      cancelText: '继续答题',
      success: (res) => {
        exitConfirmOpen.value = false
        if (res.confirm) leaveGame()
      },
      fail: () => {
        exitConfirmOpen.value = false
      }
    })
    return
  }
  // 复习/薄弱点练习每题已落盘，退出即走，不弹奖励确认
  if (gameMode.value === 'review' || gameMode.value === 'weak') {
    leaveGame()
    return
  }
  const total = questions.value.length
  const answered = answeredTotal()
  // 未作答：直接退出。已答满但没看结果：复用完成分支补结算，避免丢掉星级与连签
  if (answered <= 0) {
    settleMidwayReward()
    leaveGame()
    return
  }
  if (answered >= total) {
    nextQuestion()
    return
  }
  exitConfirmOpen.value = true
  uni.showModal({
    title: '确定退出答题？',
    content: buildExitContent(answered, total),
    confirmText: '退出',
    cancelText: '继续答题',
    success: (res) => {
      exitConfirmOpen.value = false
      if (!res.confirm) return
      settleMidwayReward()
      leaveGame()
    },
    fail: () => {
      exitConfirmOpen.value = false
    }
  })
}

// 页面参数
const levelId = ref(null)
const chapter = ref('')
const subject = ref('history')
// 生物/化学的课次单位是「节」，卡面与错题文案跟随学科，避免同屏「节」「本课」混用
const unitWord = computed(() => (subject.value === 'biology' || subject.value === 'chemistry' ? '节' : '课'))
const volume = ref('')
// 本节可用的分子模型：只认化学七下的 5 个试点知识点，其余学科/册为空
const storyMoleculePuzzles = computed(() => getMoleculePuzzles({
  subject: subject.value,
  volume: getConfigVolume(subject.value, volume.value),
  chapter: chapter.value
}))
// 本课可用的时间轴排序题：只认历史试点的 4 组，其余学科/册为空
const storyTimelinePuzzles = computed(() => getTimelineSequencePuzzles({
  subject: subject.value,
  volume: getConfigVolume(subject.value, volume.value),
  chapter: chapter.value
}))
// 本课可用的地形剖面题：只认地理试点的 5 道，其余学科/册为空
const storyTerrainPuzzles = computed(() => getTerrainProfilePuzzles({
  subject: subject.value,
  volume: getConfigVolume(subject.value, volume.value),
  chapter: chapter.value
}))

// ==================== 本课知识卡（答错原地复习） ====================
const cardSheetOpen = ref(false)
// 本课卡：按学科 + 课次标签定位；volume 可能是题库 key 或册配置 key，先归一
const cardSheetCard = computed(() => {
  if (!chapter.value) return null
  const matched = buildCardUnlockState(store).cards
    .filter(c => c.subject === subject.value && c.chapterTag === chapter.value)
  if (!matched.length) return null
  const volumeKey = getConfigVolume(subject.value, volume.value)
  return (volumeKey && matched.find(c => c.volume === volumeKey)) || matched[0]
})
// 考点/易错点全部来自数据文件与个人错题，文件未到位时为空数组
const cardSheetContent = computed(() => {
  // 依赖分片加载版本：内容异步到位后自动补齐
  cardContentVersion.value
  return cardSheetCard.value ? buildCardContent(cardSheetCard.value, store.wrongQuestions) : null
})

const openCardSheet = () => {
  const card = cardSheetCard.value
  if (!card) return
  // 按学科懒取卡面正文；失败保持空态，不阻塞答题
  loadCardContent(card.subject)
  // 只有解锁后才记录阅读，未解锁翻看门控页不计次数
  if (card.unlock.done) userStore.recordCardView(card.id)
  cardSheetOpen.value = true
}

const closeCardSheet = () => {
  cardSheetOpen.value = false
}

// 半屏不够看时再进完整图鉴；带 qid 让图鉴高亮当前错题
const goFullAtlas = () => {
  const card = cardSheetCard.value
  if (!card) return
  cardSheetOpen.value = false
  const qid = currentQuestion.value && currentQuestion.value.id ? '&qid=' + currentQuestion.value.id : ''
  uni.navigateTo({
    url: `/packageQuiz/knowledge-atlas/knowledge-atlas?subject=${card.subject}&volume=${card.volume}&chapter=${card.chapter}${qid}`
  })
}

// ==================== 速通计时（切后台暂停） ====================
const finishSpeedByTimeout = () => {
  // 与末题「下一题」共用同一把锁：谁先结算谁跳转，
  // 避免超时与点按同时命中导致二次 completeLevel、二次进结算页
  if (hasNavigatedToResult.value || actionInFlight.value) return
  if (runTakenOver()) {
    exitSupersededRun()
    return
  }
  actionInFlight.value = true
  if (timerInterval.value) {
    clearInterval(timerInterval.value)
    timerInterval.value = null
  }
  if (levelId.value) {
    const total = questions.value.length
    const stars = resolveLevelStars(total)
    const chapterIds = getChapterLevelIds(levelId.value)
    const chapterWasCleared = isChapterClearedByStars(chapterIds)
    // 中途超时也要带正确数/连击，否则 completeLevel 内 Math.max(0, undefined) 会把进度写成 NaN
    store.completeLevel(levelId.value, stars, store.score, store.correctCount, store.maxCombo, 'speed')
    // 本局已结算：清掉本机剩余秒数，下一局从整段开始
    store.clearSpeedRemainingLocal(levelId.value + '-speed')
    // 超时结算与正常通关同一口径：本轮点亮章节同样发章节印
    if (!chapterWasCleared && isChapterClearedByStars(chapterIds)) {
      const gotSeal = grantCollectible(userStore, 'seal-chapter')
      uni.showToast({
        title: gotSeal ? '章节点亮 · 获得「章节印」' : '章节点亮 · 图鉴收录',
        icon: 'none'
      })
    }
  }
  const params = ['mode=speed']
  if (levelId.value) params.push('levelId=' + levelId.value)
  if (chapter.value) params.push('chapter=' + encodeURIComponent(chapter.value))
  params.push('subject=' + subject.value)
  if (volume.value) params.push('volume=' + volume.value)
  params.push('correct=' + store.correctCount)
  params.push('total=' + questions.value.length)
  params.push('score=' + store.score)
  const isBossLevel = levelId.value && (parseLevelId(levelId.value).level === 3)
  if (isBossLevel) params.push('isBoss=1')
  goResultPage('/packageQuiz/result/result?' + params.join('&'))
}

// 速通快照复原：刷新/重开后按落盘题号还原同一组题，剩余秒数读本机独立键
// 返回 'restored' 成功；'unavailable' 题库暂时取不到（保留快照，可重试）；'failed' 快照与题库对不上（按放弃处理）
const restoreSpeedRun = async () => {
  const speedKey = levelId.value + '-speed'
  const session = store.levelSessions && store.levelSessions[speedKey]
  if (!session || !Array.isArray(session.questionIds) || session.questionIds.length === 0) return 'failed'
  const parsed = levelId.value ? parseLevelId(levelId.value) : null
  const loadSubject = parsed ? parsed.subjectId : subject.value
  const loadVolumeKey = parsed
    ? (getChapterVolume(parsed.subjectId, parsed.chapter) || volume.value)
    : volume.value
  const loaderVolume = getLoaderVolume(loadSubject, loadVolumeKey)
  const loaded = loaderVolume
    ? await loadQuestionsByVolume(loadSubject, loaderVolume, { silent: true })
    : []
  // 网络/缓存暂时取不到：不清快照，交给页面给重试入口
  if (!loaded || loaded.length === 0) {
    return getVolumeLoadError(loadSubject, loaderVolume) ? 'unavailable' : 'failed'
  }
  const byId = new Map(loaded.map(q => [q.id, q]))
  const restored = session.questionIds.map(id => byId.get(id)).filter(Boolean)
  // 题号对不上（换册/换题）就不再复原，避免拿别的题继续给本关计星
  if (restored.length !== session.questionIds.length) return 'failed'
  store.startLevel(speedKey, restored)
  questions.value = [...restored]
  currentIndex.value = Math.min(store.currentQuestionIndex, restored.length - 1)
  combo.value = store.combo
  return 'restored'
}

// 快照不可复原：作废本局并退回，按放弃处理（不结算、不计星）
const abandonSpeedRun = () => {
  const speedKey = levelId.value + '-speed'
  // 上一局中途退出已发的奖励账本一并清掉，否则下次通关结算会把它当成本局已付倒扣
  store.takeMidwayReward([speedKey])
  store.clearSpeedRemainingLocal(speedKey)
  store.clearLevelSession(speedKey)
  store.resetGame()
  loading.value = false
  uni.showToast({ title: '速通中断，请从地图重新开始', icon: 'none' })
  setTimeout(() => {
    uni.navigateBack({ fail: () => uni.reLaunch({ url: '/pages/index/index' }) })
  }, 900)
}

// 每秒写一次本机独立键（不落存档、不进云同步），刷新后由它恢复剩余秒数
const persistSpeedRemaining = () => {
  if (gameMode.value !== 'speed') return
  const key = store.currentLevelId
  if (!key) return
  store.saveSpeedRemainingLocal(key, timeRemaining.value)
}

const startSpeedCountdown = () => {
  if (gameMode.value !== 'speed' || timeLimit.value <= 0) return
  if (timerInterval.value) clearInterval(timerInterval.value)
  timerPaused.value = false
  timerInterval.value = setInterval(() => {
    timeRemaining.value--
    persistSpeedRemaining()
    if (timeRemaining.value <= 0) {
      clearInterval(timerInterval.value)
      timerInterval.value = null
      finishSpeedByTimeout()
    }
  }, 1000)
}

// 切后台暂停：清掉定时器后不再扣秒
const pauseSpeedCountdown = () => {
  if (gameMode.value !== 'speed' || !timerInterval.value) return
  clearInterval(timerInterval.value)
  timerInterval.value = null
  timerPaused.value = true
}

const resumeSpeedCountdown = () => {
  if (gameMode.value !== 'speed' || !timerPaused.value) return
  if (timeRemaining.value <= 0) return
  startSpeedCountdown()
}

// H5 下浏览器切后台/回前台也走同一套暂停恢复
const handleVisibilityChange = () => {
  if (examStyle.value) {
    // 小卷 / 错题卷计时不暂停：回到前台按绝对时间补算，可能直接判超时交卷
    if (typeof document !== 'undefined' && !document.hidden) tickExamRemaining()
    return
  }
  if (gameMode.value !== 'speed') return
  if (typeof document !== 'undefined' && document.hidden) pauseSpeedCountdown()
  else resumeSpeedCountdown()
}

// 速通/挑战/小卷续答落盘；普通关仍走 persistLevelProgress，行为不变
const persistModeSession = () => {
  // 本页这一局已被顶掉：store 里是别的对局的题目与答案，不能再写进本关快照
  if (runTakenOver()) return
  if (gameMode.value === 'level') {
    persistLevelProgress()
    return
  }
  if (examStyle.value) {
    if (hasNavigatedToResult.value || examFinishing.value) return
    if (store.answers.length >= questions.value.length) return
    store.currentQuestionIndex = currentIndex.value
    store.saveLevelSession()
    return
  }
  if ((gameMode.value === 'speed' || gameMode.value === 'challenge') && store.currentLevelId) {
    if (store.answers.length >= questions.value.length) return
    store.currentQuestionIndex = currentIndex.value
    // 剩余秒数只写本机独立键，不写回 levelSessions（该层会参与云同步）
    if (gameMode.value === 'speed') {
      store.saveSpeedRemainingLocal(store.currentLevelId, timeRemaining.value)
    }
    store.saveLevelSession()
  }
}

// 用于保存 onLoad 中解析的参数，供 onMounted 使用
const pageOptions = ref({})
// 错因出口练习：金币与错题重练同口径 20%，经验全额
const fromCause = computed(() => pageOptions.value.from === 'cause')
const blockedBySubject = ref(false)
// 深链章节参数与 levelId 不一致且已回落本课第 1 关
const levelLinkCorrected = ref(false)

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

onLoad((options) => {
  pageOptions.value = options || {}
  const requestedSubject = options?.subject || 'history'

  if (!isSubjectVisible(requestedSubject)) {
    blockClosedSubject()
    return
  }

  const mode = options?.mode || 'random'
  gameMode.value = mode
  // 随机/错题重练没有结算页补差，给本局一个稳定 runKey，重复退出只发差额
  if (mode === 'wrong' || mode === 'random') {
    midwayRunKey.value = mode + ':' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
  }
  chapter.value = decodeURIComponent(options?.chapter || '')
  levelId.value = options?.levelId || null
  subject.value = requestedSubject
  volume.value = options?.volume || ''
  // 随机/错因/复习/每日/小卷等入口不继承上一局的关卡标识：
  // 残留的 currentLevelId 与续答快照归属会让随机局写进旧关快照、并按旧关进度续答
  if (mode !== 'level' && mode !== 'speed') {
    store.currentLevelId = null
    store.levelSessionKey = null
  }

  // 深链兜底：levelId 为准校正学科与章节；chapter 与关卡不一致时回到该课第 1 关
  const parsedLevel = levelId.value ? parseLevelId(levelId.value) : null
  if (parsedLevel) {
    if (!isSubjectVisible(parsedLevel.subjectId)) {
      blockClosedSubject()
      return
    }
    subject.value = parsedLevel.subjectId
    const expectedChapter = buildChapterTag(parsedLevel.chapter, parsedLevel.subjectId)
    if (!chapter.value) {
      chapter.value = expectedChapter
    } else if (chapter.value !== expectedChapter) {
      chapter.value = expectedChapter
      // 普通关卡统一回到本课第 1 关；速通保留原关卡号，只校正章节
      if (mode === 'level') {
        levelId.value = buildLevelId(parsedLevel.chapter, 1, parsedLevel.subjectId)
        levelLinkCorrected.value = true
      }
      uni.showToast({ title: '章节参数不一致，已按关卡所属课程校正', icon: 'none' })
    }
  }
})

// 0 题原因：区分「离线未下载」与「联网下载失败」，两者都给可点入口
function describeEmptyKind(subjectId, volumeKey) {
  if (!volumeKey) return ''
  const err = getVolumeLoadError(subjectId, volumeKey)
  if (!err) return ''
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  return offline ? 'not-downloaded' : 'failed'
}

function retryLoad() {
  // 原地重开当前答题页（SPA 内 redirectTo）：不整页刷新、不白屏，重跑取数与初始化
  const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
  const current = pages[pages.length - 1]
  const fullPath = current && current.$page && current.$page.fullPath
  if (fullPath) {
    uni.redirectTo({
      url: fullPath,
      fail: () => uni.navigateBack({ fail: () => uni.reLaunch({ url: '/pages/index/index' }) })
    })
    return
  }
  uni.navigateBack({ fail: () => uni.reLaunch({ url: '/pages/index/index' }) })
}

// ==================== H5 原地改 hash 切 mode ====================
// uni-app 在同一路由上改查询串不会重挂载页面：旧局会继续按上一模式作答，
// 并把随机/错因局的作答写进上一关的续答快照。监听 hash 变化：
// - 参数变化：解除续答快照归属并整页重载，按新参数重新初始化；
// - 改成不带查询串的非法入口：同样清空归属，并直接回到默认随机入口；
// - 切到其他路由（返回上一页等）：照旧忽略。
const readGameHash = () => {
  if (typeof window === 'undefined' || !window.location) return null
  const hash = String(window.location.hash || '').replace(/^#/, '')
  if (hash.indexOf('/packageQuiz/game/game') !== 0) return null
  const qIndex = hash.indexOf('?')
  return { query: qIndex >= 0 ? hash.slice(qIndex + 1) : '' }
}
let initialHashQuery = ''
let detachHashGuard = null
const attachHashModeGuard = () => {
  if (typeof window === 'undefined' || !window.addEventListener) return
  const initial = readGameHash()
  if (!initial) return
  initialHashQuery = initial.query || ''
  // 非法入口：game 路由但不带任何参数。先清掉续答归属，再按默认随机入口重开，
  // 避免「默认题组开一局、旧关快照还在」；重定向后带 mode=random，不会循环
  if (!initialHashQuery) {
    store.levelSessionKey = null
    store.currentLevelId = null
    initialHashQuery = 'mode=random'
    uni.redirectTo({ url: '/packageQuiz/game/game?mode=random' })
    return
  }
  const onHashChange = () => {
    const info = readGameHash()
    if (!info) return
    if (info.query === initialHashQuery) return
    // 旧局立即失去续答快照归属，随后的 onHide/nextQuestion 不再写盘
    store.levelSessionKey = null
    store.currentLevelId = null
    if (!info.query) {
      // 非法入口（game 路由但不带参数）：回到默认随机入口重新初始化
      initialHashQuery = 'mode=random'
      uni.redirectTo({ url: '/packageQuiz/game/game?mode=random' })
      return
    }
    initialHashQuery = info.query
    window.location.reload()
  }
  window.addEventListener('hashchange', onHashChange)
  detachHashGuard = () => window.removeEventListener('hashchange', onHashChange)
}

onMounted(async () => {
  attachHashModeGuard()
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange)
  }
  if (blockedBySubject.value) return
  const options = pageOptions.value
  const mode = gameMode.value
  // 试用门禁只拦「闯关 + 新开对局」；错题复习/错题重练/重练卷/随机练习属于已有进步的入口，到期也放行
  if (TRIAL_GATED_MODES.includes(mode) && !requireLearningAccess(new Date(), {
    onBlocked: () => {
      uni.navigateBack({ fail: () => uni.reLaunch({ url: '/pages/index/index' }) })
    }
  })) {
    loading.value = false
    return
  }
  const ch = chapter.value
  // 难度与自适应当前未启用：没有任何页面入口会传入 difficulty 或 adaptive 参数
  const difficulty = options.difficulty ? parseInt(options.difficulty) : null
  const type = options.type || ''
  const count = options.count ? parseInt(options.count) : 10
  const isAdaptive = options.adaptive === '1'
  const unlockedOnly = options.unlockedOnly === '1'

  if (mode === 'challenge') {
    // 挑战关只取本册本课 difficulty >= 3 的题，不足 4 题则直接判定不适合
    const source = volume.value
      ? loadQuestionsByVolume(subject.value, volume.value)
      : Promise.resolve(store.questions || [])
    source.then(loaded => {
      const challengeQuestionsData = getChallengeQuestions(ch, loaded)
      if (challengeQuestionsData.length < CHALLENGE_MIN_QUESTIONS) {
        // 入口已按题量隐藏，这里静默退出，不弹提示
        loading.value = false
        setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
        return
      }
      // 挑战续答：与关卡同一套 levelSessions + questionIds 逐项比对，杀进程后可接着答
      store.startLevel('challenge:' + getChallengeKey(subject.value, ch), challengeQuestionsData)
      claimRun('challenge')
      questions.value = [...challengeQuestionsData]
      currentIndex.value = Math.min(store.currentQuestionIndex, questions.value.length - 1)
      combo.value = store.combo
      // 末题已答但未进结算：直接结算，避免重答末题重复计分
      if (store.answers.length >= questions.value.length) {
        loading.value = false
        currentIndex.value = questions.value.length - 1
        nextQuestion()
        return
      }
      loading.value = false
    })
  } else if (mode === 'exam') {
    // 限时小卷：按册/按学科抽 20 题；卷面与首进时间落快照，退出续做不重抽
    const scope = options.scope === 'subject' ? 'subject' : 'volume'
    examScope.value = scope
    const cfgVolume = options.volume || ''
    // 卷面键带当天日期：跨天再进不复用昨天的卷面与首进时间（否则一进卷就判满 600 秒超时）。
    // 入口「继续上次」会显式带 day：只有它和入口判定同口径，点进去才接上原卷而不是重抽
    const examToday = (options.day && /^\d{4}-\d{2}-\d{2}$/.test(options.day))
      ? options.day
      : store.getTodayStr()
    const sessionKey = buildExamSessionId(subject.value, scope, cfgVolume, examToday)
    // 只清非今日的旧卷（含旧版不带日期的键），今天的其他范围卷保留给「继续上次」
    Object.keys(store.levelSessions || {}).forEach((key) => {
      if (key.indexOf('exam:') !== 0) return
      if (key.slice(-(examToday.length + 1)) === ':' + examToday) return
      store.clearLevelSession(key)
    })
    examSessionKey.value = sessionKey
    const existing = store.levelSessions[sessionKey]
    const loaderVolume = getLoaderVolume(subject.value, cfgVolume)
    const pool = (scope === 'subject' || !cfgVolume)
      ? await loadQuestionsBySubject(subject.value)
      : await loadQuestionsByVolume(subject.value, loaderVolume)
    if (!Array.isArray(pool) || pool.length === 0) {
      emptyKind.value = describeEmptyKind(subject.value, loaderVolume)
      loading.value = false
      uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
      return
    }
    const byId = new Map()
    pool.forEach((q) => {
      if (q && q.id && !byId.has(q.id)) byId.set(q.id, q)
    })
    let paper = []
    let startedAt = 0
    const sessionIds = existing && Array.isArray(existing.questionIds) ? existing.questionIds : null
    if (sessionIds && sessionIds.length && Array.isArray(existing.answers)) {
      paper = sessionIds.map((id) => byId.get(id)).filter(Boolean)
      // 题库换题导致对不上：旧卷作废，重新组卷
      if (paper.length !== sessionIds.length) paper = []
    }
    if (paper.length) {
      startedAt = Number(existing.startedAt) || Date.now()
      store.startExamSession(sessionKey, paper, startedAt)
    } else {
      if (existing) store.clearLevelSession(sessionKey)
      paper = buildExamPaper(pool, { questionStats: store.questionStats })
      if (!paper.length) {
        loading.value = false
        uni.showToast({ title: '本范围暂无可用题目', icon: 'none' })
        setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
        return
      }
      startedAt = Date.now()
      store.startExamSession(sessionKey, paper, startedAt)
    }
    claimRun('exam')
    questions.value = [...paper]
    examStartedAt.value = startedAt
    currentIndex.value = Math.min(store.currentQuestionIndex, questions.value.length - 1)
    questionStartTime.value = Date.now()
    loading.value = false
    // 已答完或已超时：进卷即结算，未答计错
    if (store.answers.length >= questions.value.length || Date.now() - startedAt >= EXAM_SECONDS * 1000) {
      currentIndex.value = questions.value.length - 1
      finishExam(true)
      return
    }
    startExamCountdown()
  } else if (mode === 'retry') {
    // 错题重练卷：错题本 + 队列中答错过的题，去重后组 20 题卷；作答/计时/续做全复用小卷那套
    // 卷面键带当天日期：错题卷同样不复用昨天的卷面与首进时间
    const retryToday = store.getTodayStr()
    const sessionKey = RETRY_SESSION_KEY + ':' + retryToday
    Object.keys(store.levelSessions || {}).forEach((key) => {
      if (key.indexOf('retry:') !== 0) return
      if (key !== sessionKey) store.clearLevelSession(key)
    })
    examSessionKey.value = sessionKey
    const poolIds = store.getRetryPoolIds()
    if (poolIds.length < RETRY_MIN_SIZE) {
      loading.value = false
      uni.showToast({ title: '错题还不够组一卷', icon: 'none' })
      setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
      return
    }
    // 错题本自带题面；队列只存 id，按学科懒加载还原
    const byId = new Map()
    ;(store.wrongQuestions || []).forEach((q) => {
      if (q && q.id && !byId.has(q.id)) byId.set(q.id, q)
    })
    const subjects = [...new Set(poolIds.map((id) => getQuestionSubjectById(id)).filter(Boolean))]
    const lists = await Promise.all(subjects.map((id) => loadQuestionsBySubject(id)))
    lists.forEach((list) => {
      (list || []).forEach((q) => {
        if (q && q.id && !byId.has(q.id)) byId.set(q.id, q)
      })
    })
    const existing = store.levelSessions[sessionKey]
    let paper = []
    let startedAt = 0
    const sessionIds = existing && Array.isArray(existing.questionIds) ? existing.questionIds : null
    if (sessionIds && sessionIds.length && Array.isArray(existing.answers)) {
      paper = sessionIds.map((id) => byId.get(id)).filter(Boolean)
      // 题库换题导致对不上：旧卷作废，重新组卷
      if (paper.length !== sessionIds.length) paper = []
    }
    if (paper.length) {
      startedAt = Number(existing.startedAt) || Date.now()
      store.startExamSession(sessionKey, paper, startedAt)
    } else {
      if (existing) store.clearLevelSession(sessionKey)
      const pool = poolIds.map((id) => byId.get(id)).filter(Boolean)
      paper = buildExamPaper(pool, { questionStats: store.questionStats, size: RETRY_SIZE })
      if (!paper.length) {
        loading.value = false
        uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
        return
      }
      startedAt = Date.now()
      store.startExamSession(sessionKey, paper, startedAt)
    }
    claimRun('retry')
    questions.value = [...paper]
    examStartedAt.value = startedAt
    currentIndex.value = Math.min(store.currentQuestionIndex, questions.value.length - 1)
    questionStartTime.value = Date.now()
    loading.value = false
    // 已答完或已超时：进卷即结算，未答计错
    if (store.answers.length >= questions.value.length || Date.now() - startedAt >= RETRY_SECONDS * 1000) {
      currentIndex.value = questions.value.length - 1
      finishExam(true)
      return
    }
    startExamCountdown()
  } else if (mode === 'wrong') {
    questions.value = store.getWrongReplayQuestions(ch, WRONG_RETRY_LIMIT, { subject: subject.value, volume: volume.value })
    if (questions.value.length === 0) {
      uni.showToast({ title: '暂无错题记录', icon: 'none' })
      setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
      return
    }
    // 与常规入口一致：重练是独立一局，清掉上一局残留的 answers/计分，避免中途退出按旧题重复发奖
    store.resetGame()
    claimRun('wrong')
    loading.value = false
  } else if (mode === 'weak') {
    // 薄弱点练习：按知识点标签抽一轮，先出错过/练过的题，再补没练过的
    const label = decodeURIComponent(options.kp || '')
    const weakSubject = options.subject || subject.value
    const limit = Math.min(20, Math.max(5, parseInt(options.limit, 10) || 10))
    if (!label) {
      loading.value = false
      uni.showToast({ title: '缺少知识点参数', icon: 'none' })
      setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
      return
    }
    try {
      const pool = await loadQuestionsBySubject(weakSubject)
      const wrongIds = new Set((store.wrongQuestions || []).map(q => q && q.id).filter(Boolean))
      const picked = pickWeakPracticeQuestions(pool || [], label, wrongIds, store.questionStats, limit)
      if (!picked.length) {
        loading.value = false
        uni.showToast({ title: '这个知识点暂无题目', icon: 'none' })
        setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
        return
      }
      subject.value = weakSubject
      chapter.value = (Array.isArray(picked[0].tags) && picked[0].tags[0]) || ''
      store.resetGame()
      store.startGame(picked)
      claimRun('weak')
      questions.value = [...picked]
      currentIndex.value = 0
      loading.value = false
    } catch (err) {
      console.error('[Weak] 题库加载失败:', err)
      loading.value = false
      uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
    }
  } else if (mode === 'review') {
    // 间隔复习/顽固强化：最多 20 题；错题优先出同类变式，变式池为空才降级为原题
    // 掌握度热力可带 subject+chapter 只看本课（课号在学科内唯一，忽略册）
    const today = store.getTodayStr()
    const reviewPool = options.pool === 'stubborn'
      ? 'stubborn'
      : (options.pool === 'wrong' ? 'wrong' : 'due')
    const scopeSubject = options.subject || ''
    const scopeChapter = options.chapter ? Number(options.chapter) : 0
    const scoped = !!(scopeSubject && scopeChapter)
    // 每日复习额度只约束首页「复习」入口；错题本顽固强化/错题复习是独立练习，不占额度
    const isDailyReview = reviewPool === 'due'
    const dailyStats = isDailyReview
      ? getReviewDailyStats(store.reviewQueue, today, store.reviewAnsweredToday)
      : null
    if (isDailyReview && dailyStats.remaining <= 0) {
      loading.value = false
      uni.showToast({
        title: dailyStats.backlog > 0 ? '今天复习已完成，剩余明天继续' : '今天没有到期复习',
        icon: 'none'
      })
      setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
      return
    }
    const sessionLimit = isDailyReview ? dailyStats.remaining : REVIEW_SESSION_LIMIT
    reviewCountsDaily.value = isDailyReview
    // 队列只存题 id：优先用答题统计里落库的课键，sup 等旧号再用错题标签补课号
    const tagsById = new Map()
    const lessonById = new Map()
    ;(store.wrongQuestions || []).forEach((q) => {
      if (q && q.id && Array.isArray(q.tags) && !tagsById.has(q.id)) tagsById.set(q.id, q.tags)
      if (q && q.id && q.lesson != null && !lessonById.has(q.id)) lessonById.set(q.id, q.lesson)
    })
    const lessonKeyOf = (qid) => {
      const stat = store.questionStats[qid]
      return (stat && stat.lesson) || parseQuestionLesson(qid, tagsById.get(qid), lessonById.get(qid))
    }
    const sourceItems = reviewPool === 'stubborn'
      ? getStubbornReviewItems(store.reviewQueue, today, Infinity)
      : getDueReviewItems(store.reviewQueue, today, Infinity)
    const poolItems = reviewPool === 'wrong'
      ? sourceItems.filter(item => (Number(item.w) || 0) > 0)
      : sourceItems
    const dueAll = poolItems.filter((item) => {
      if (!scoped) return true
      const key = lessonKeyOf(item.q)
      if (!key) return false
      const parts = key.split(':')
      return parts[0] === scopeSubject && Number(parts[2]) === scopeChapter
    })
    if (dueAll.length === 0) {
      loading.value = false
      const emptyTip = reviewPool === 'stubborn'
        ? '顽固池今日已清空'
        : (scoped ? '本' + unitWord.value + '今日无到期错题' : '暂无到期题')
      uni.showToast({ title: emptyTip, icon: 'none' })
      setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
      return
    }
    const reviewSubjects = [...new Set(dueAll.map(item => getQuestionSubjectById(item.q)))]
    Promise.all(reviewSubjects.map(id => loadQuestionsBySubject(id)))
      .then(lists => {
        const byId = new Map()
        const pools = {}
        lists.forEach((list, i) => {
          pools[reviewSubjects[i]] = list || []
          ;(list || []).forEach(q => {
            if (q && q.id && !byId.has(q.id)) byId.set(q.id, q)
          })
        })
        // 会话计划：错题先出原题校验（o=0）再出同类变式；w=0 的普通复习题维持原题
        // 每日复习只出今日剩余额度，超出部分留作积压顺延
        const plans = buildReviewPlans(dueAll, byId, pools, sessionLimit, {
          includeVariants: !isDailyReview
        })
        if (plans.length === 0) {
          loading.value = false
          uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
          return
        }
        reviewPlans.value = plans
        reviewSessionKeys.value = [...new Set(plans.map(plan => plan.key))]
        reviewTotalDue.value = dueAll.length
        reviewSessionLimit.value = plans.length
        // 每日复习与首页同一口径：额度之外的到期条目即积压
        reviewBacklog.value = isDailyReview && dailyStats
          ? dailyStats.backlog
          : Math.max(0, dueAll.length - reviewSessionKeys.value.length)
        reviewSummary.value = null
        reviewSettled.value = null
        const list = plans.map(plan => plan.question)
        store.resetGame()
        store.startGame(list)
        claimRun('review')
        questions.value = list
        currentIndex.value = 0
        loading.value = false
      }).catch(err => {
        console.error('[Review] 题库加载失败:', err)
        loading.value = false
        uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
      })
  } else if (mode === 'daily') {
    const today = store.getTodayStr()
    // 题集日期固定成本次进入的日期；跨 0 点后仍按它记连签与中途账本
    dailySetDate.value = today
    const dailyState = getDailyQuizState(today)
    if (dailyState.completed) {
      loading.value = false
      uni.showToast({ title: '今天已完成，明天再来', icon: 'none' })
      setTimeout(() => uni.navigateBack(), ANIMATION_DURATION.NAVIGATE_BACK)
      return
    }
    // 每日一题：加载全部学科池，抽题时按已学范围过滤并加权
    const dailySubjects = DAILY_QUIZ_MIX.map(item => item.subject)
    Promise.all(dailySubjects.map(id => loadQuestionsBySubject(id)))
      .then(lists => {
      const pools = {}
      dailySubjects.forEach((id, i) => { pools[id] = lists[i] })
      // 只从「已学范围」抽题；范围为空时由 learnedScope 回退到历史七上第 1 课
      const scoped = buildScopedPools(store, pools)
      const ids = ensureDailyQuestionIds(today, userStore.userId, scoped.pools, scoped.scopeKey)
      const byId = new Map()
      lists.forEach(list => {
        (list || []).forEach(q => {
          if (q && q.id && !byId.has(q.id)) byId.set(q.id, q)
        })
      })
      const dailyQuestions = ids.map(id => byId.get(id)).filter(Boolean)
      if (dailyQuestions.length === 0) {
        loading.value = false
        uni.showToast({ title: '题库加载失败', icon: 'none' })
        return
      }
      store.resetGame()
      store.startGame(dailyQuestions)
      claimRun('daily')
      questions.value = [...dailyQuestions]
      // 中途退出后从下一道未答题继续，今日题号与顺序不变
      const answeredBefore = Math.min(Math.max(dailyState.answeredCount, 0), dailyQuestions.length)
      const resumeIndex = Math.min(answeredBefore, dailyQuestions.length - 1)
      currentIndex.value = resumeIndex
      // 续答时本局已答题数 = 之前已答 + 本次会话新答，中途退出结算按合计口径
      resumeAnsweredBase.value = answeredBefore
      store.currentQuestionIndex = resumeIndex
      store.correctCount = Math.min(Math.max(dailyState.correctCount, 0), resumeIndex)
      // 已答错数必须恢复，否则结算按「答对+本次答错」判满 10 题，连签与连续天数会漏记
      store.wrongCount = Math.max(answeredBefore - store.correctCount, 0)
      store.score = 0
      loading.value = false
      // 10 题已全部答完但没走到结果页：直接补走完成分支，避免重答最后一题
      if (answeredBefore >= dailyQuestions.length) {
        setTimeout(() => nextQuestion(), 0)
      }
    }).catch(err => {
      console.error('[Daily] 题库加载失败:', err)
      loading.value = false
      uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
    })
  } else if (mode === 'level') {
    const parsedForLoad = levelId.value ? parseLevelId(levelId.value) : null
    const loadSubject = parsedForLoad ? parsedForLoad.subjectId : subject.value
    const loadVolumeKey = parsedForLoad
      ? (getChapterVolume(parsedForLoad.subjectId, parsedForLoad.chapter) || volume.value)
      : volume.value
    const loaderVolume = getLoaderVolume(loadSubject, loadVolumeKey)
    // 深链直进无地图预载，或章节参数被校正：只按关卡所属册重新载题，避免静默空态
    if (levelLinkCorrected.value || !Array.isArray(store.questions) || store.questions.length === 0) {
      if (parsedForLoad) {
        // 章节号 → 册别（getChapterVolume），再按现有映射换算成题库册 key；只取这一册，不再整科拉取
        const loaded = loaderVolume
          ? await loadQuestionsByVolume(parsedForLoad.subjectId, loaderVolume, { silent: true })
          : []
        const baseQuestions = loaded && loaded.length
          ? getLevelQuestions(levelId.value, loaded)
          : []
        // Boss 关快照含错题注入：优先按快照题号复原，避免错题池变化导致续答快照对不上
        let fallbackQuestions = baseQuestions
        const pendingLevel = store.levelSessions && store.levelSessions[levelId.value]
        if (baseQuestions.length && pendingLevel && Array.isArray(pendingLevel.questionIds) && pendingLevel.questionIds.length) {
          const byId = new Map(loaded.map(q => [q.id, q]))
          const restored = pendingLevel.questionIds.map(id => byId.get(id)).filter(Boolean)
          if (restored.length === pendingLevel.questionIds.length) fallbackQuestions = restored
        }
        if (fallbackQuestions.length > 0) {
          store.startLevel(levelId.value, fallbackQuestions)
        }
      }
    }
    claimRun('level')
    questions.value = [...store.questions]
    emptyKind.value = questions.value.length === 0 ? describeEmptyKind(loadSubject, loaderVolume) : ''
    // Boss 关错题注入提示：只统计题目数量，不暴露题目内容或答案
    const bossParsed = levelId.value ? parseLevelId(levelId.value) : null
    if (bossParsed && bossParsed.level === 3) {
      const wrongIds = new Set((store.wrongQuestions || []).map(q => q.id))
      bossInjectCount.value = questions.value.filter(q => wrongIds.has(q.id)).length
    }
    armBossTip()
    if (questions.value.length === 0) {
      loading.value = false
      return
    }
    // 续答：同步 store 中恢复的题号与连击
    currentIndex.value = Math.min(store.currentQuestionIndex, questions.value.length - 1)
    combo.value = store.combo
    // 末题已答但未进结算：直接结算，避免重答末题重复计分
    if (store.answers.length >= questions.value.length) {
      loading.value = false
      currentIndex.value = questions.value.length - 1
      nextQuestion()
      return
    }
    // 第 1 关先展示本课开场；引子按册懒取，取到前保持 loading，避免开场卡闪空
    const parsedLevel = levelId.value ? parseLevelId(levelId.value) : null
    if (parsedLevel && parsedLevel.level === 1) {
      await loadStoryBook(subject.value, volume.value)
      const intro = getStoryIntro(subject.value, volume.value, chapter.value)
      storyClues.value = []
      storyCluesExpanded.value = false
      storyImages.value = []
      storyNarration.value = { open: '', close: '' }
      if (intro) {
        storyOpenText.value = intro.open
        storyClues.value = Array.isArray(intro.clues) ? intro.clues : []
        const media = normalizeStoryMedia(intro)
        storyImages.value = media.images.map((figure) => ({
          ...figure,
          src: resolveStoryImageSrc(getImageUrl(figure.src))
        }))
        storyNarration.value = media.narration
        showStoryOpen.value = true
      }
    }
    loading.value = false
  } else {
    // 限时挑战从冒险地图进入时，本关题目已由 startLevel 写入 store，直接复用，避免跨学科串题
    let useLevelSource = mode === 'speed' &&
      Array.isArray(store.questions) &&
      store.questions.length > 0 &&
      String(store.currentLevelId || '').endsWith('-speed')

    // 刷新/杀进程重进：只信任已落盘的速通快照，按题号复原同一组题；复原不了按放弃处理
    if (mode === 'speed' && !useLevelSource) {
      const speedRestore = await restoreSpeedRun()
      if (speedRestore === 'unavailable') {
        // 题库暂时取不到：保留快照供重试，本次不计星也不结算
        emptyKind.value = describeEmptyKind(subject.value, getLoaderVolume(subject.value, volume.value))
        uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
        loading.value = false
        return
      }
      if (speedRestore !== 'restored') {
        abandonSpeedRun()
        return
      }
      useLevelSource = true
    }

    const questionSource = useLevelSource
      ? Promise.resolve(store.questions)
      : loadAllQuestions(subject.value)

    questionSource.then(loaded => {
      if (loaded.length === 0) {
        emptyKind.value = describeEmptyKind(subject.value, getLoaderVolume(subject.value, volume.value))
        uni.showToast({ title: '题库加载失败', icon: 'none' })
        loading.value = false
        return
      }
      let baseQuestions = loaded
      if (!useLevelSource && unlockedOnly) {
        baseQuestions = filterUnlockedQuestions(loaded, store.unlockedLevels)
      }
      let targetDifficulty = difficulty
      if (isAdaptive) targetDifficulty = store.currentDifficulty

      if (useLevelSource) {
        claimRun(mode || 'speed')
        questions.value = [...loaded]
        // startLevel 已按 levelSessions 恢复速通进度，不能再 startGame 清空
        currentIndex.value = Math.min(store.currentQuestionIndex, questions.value.length - 1)
        combo.value = store.combo
        // 末题已答但未进结算：直接结算，避免重答末题重复计分
        if (store.answers.length >= questions.value.length) {
          loading.value = false
          currentIndex.value = questions.value.length - 1
          nextQuestion()
          return
        }
      } else {
        questions.value = filterQuestions(baseQuestions, {
          chapter: ch || undefined,
          difficulty: targetDifficulty || undefined,
          type: type || undefined,
          count: count,
          shuffle: true
        })
        // 随机练习/错因分析是独立一局：先清掉上一局残留的关卡标识，
        // 避免被当成旧关重打（周常漏计）以及把随机局写进旧关续答快照
        store.currentLevelId = null
        store.startGame(questions.value, isAdaptive ? store.currentDifficulty : null)
        claimRun(mode || 'random')
      }
      loading.value = false

      // 限时模式
      if (mode === 'speed' && options.timeLimit) {
        timeLimit.value = parseInt(options.timeLimit)
        // 续答沿用上次剩余秒数：只读本机独立键；没有可用记录就按整段开始
        const hasSession = !!(store.levelSessions && store.levelSessions[store.currentLevelId])
        const savedRemain = hasSession ? store.readSpeedRemainingLocal(store.currentLevelId) : null
        if (!hasSession) {
          // 全新一局：清掉同关卡残留的旧秒数，避免带着上一局的时间开跑
          store.clearSpeedRemainingLocal(store.currentLevelId)
        }
        timeRemaining.value = savedRemain === null || savedRemain === undefined
          ? timeLimit.value
          : Math.min(savedRemain, timeLimit.value)
        startSpeedCountdown()
      }
    }).catch(err => {
      console.error('[Game] 题库加载失败:', err)
      uni.showToast({ title: '题库加载失败，请重试', icon: 'none' })
      loading.value = false
    })
  }

  // 无论哪种模式，在题目加载完成后都重置 questionStartTime
  questionStartTime.value = Date.now()
})

onUnmounted(() => {
  if (detachHashGuard) detachHashGuard()
  if (timerInterval.value) clearInterval(timerInterval.value)
  if (companionLineTimer) clearTimeout(companionLineTimer)
  if (companionTipTimer) clearTimeout(companionTipTimer)
  if (bossTipTimer) clearTimeout(bossTipTimer)
  clearStuck()
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
  }
})

onHide(() => {
  // 切后台/离开页面：速通暂停倒计时（后台不扣时间），速通/挑战同步落盘续答
  pauseSpeedCountdown()
  persistModeSession()
  // 离开页面收掉未播完的反馈音，避免带到下一屏
  flushSfx()
})

onShow(() => {
  // 从图鉴里开了复习/错题等新局后，共用 store 已换成那一局：本页不能再沿用
  if (runTakenOver()) {
    exitSupersededRun()
    return
  }
  // 回到本页时若仍停在空态，重载一次，避免一直停在「本册未下载」。
  // 首次进入与已下载态（有题）不会走到这里，不多发请求
  if (!loading.value && questions.value.length === 0 && emptyKind.value) {
    retryLoad()
    return
  }
  // 答题/闯关场景切到《钟》
  setBgmScene('bell')
  if (examStyle.value) {
    tickExamRemaining()
    return
  }
  resumeSpeedCountdown()
})

// 系统返回（App/H5）：与页内返回共用同一确认；已跳结算页或已结算则直接放行
onBackPress(() => {
  if (hasNavigatedToResult.value || exitSettled.value) return false
  if (examStyle.value) {
    requestExit()
    return true
  }
  const answered = answeredTotal()
  if (answered <= 0) {
    settleMidwayReward()
    return false
  }
  // 末题已答但未点查看结果：阻止返回并补走完成分支，保证星级与连签落盘
  if (answered >= questions.value.length) {
    nextQuestion()
    return true
  }
  requestExit()
  return true
})

onUnload(() => {
  persistModeSession()
  flushSfx()
  // 回静态页恢复 lofi
  setBgmScene('lofi')
  // 兜底：小程序侧系统返回/强制关闭无法弹确认，也按已答题结算，避免统计写了奖励没发
  settleMidwayReward()
  if (timerInterval.value) {
    clearInterval(timerInterval.value)
    timerInterval.value = null
  }
})
</script>

<style lang="scss" scoped>
.game {
  min-height: calc(100 * var(--vh1));
  background: $c-bg;
}
/* X04：底部白色操作区含主次两按钮，预留高度 + 底部安全区 */
.game.has-result { padding-bottom: calc(140px + env(safe-area-inset-bottom)); }

.loading-section {
  display: flex; justify-content: center; align-items: center;
  min-height: calc(100 * var(--vh1)); flex-direction: column; gap: $sp-16;
}
.loading-text { color: $c-gray-500; font-size: $fs-16; }
.loading-sub { display: block; margin-top: 8px; color: $c-gray-500; font-size: 12px; opacity: 0.72; }

/* 0 题兜底 */
.empty-wrap { padding: 48px $sp-16; }

/* 进度条 */
.progress-section {
  position: relative;
  padding: 12px 56px 12px $sp-16; background: $c-surface;
  /* Q01：40px 圆形伙伴挂件 + 8px 间距 + 8px 右留白 = 56px，进度条/计数不被压住 */
  display: flex; align-items: center; gap: $sp-12;
}
/* Q01：伙伴收进进度行右侧 40×40 圆形挂件，不再悬浮压住导航标题 */
.companion-dock {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 2;
}
.progress-bar {
  flex: 1; height: 8px; background: $c-gray-200;
  border-radius: $r-6; overflow: hidden;
}
.progress-fill {
  height: 100%;
  background: $grad-brand;
  border-radius: $r-6; transition: width $motion-slow ease;
}
.progress-text { font-size: $fs-14; color: $c-gray-500; min-width: 50px; text-align: right; }
/* 每日复习额度提示：今天要做的题与积压分开，避免用户以为必须清空 */
.review-quota-hint {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 $sp-16 $sp-8;
  font-size: $fs-12;
  color: $c-ink-2;
}
.review-quota-sub { font-size: $fs-12; color: $c-gray-500; }
/* 连击小标记：留在进度行内，不新增纵向高度 */
.combo-pill {
  flex: none;
  padding: 2px 8px;
  border-radius: $r-12;
  background: $c-warning-bg;
  color: $c-warning-text;
  font-size: $fs-12;
  font-weight: bold;
  white-space: nowrap;
}
/* 小卷手动交卷：44px 高可点区，位于进度行右侧 */
.exam-submit {
  display: inline-flex; align-items: center; justify-content: center;
  height: 44px; padding: 0 $sp-8; margin: -12px 0;
  font-size: $fs-14; font-weight: 600; color: $c-brand-ink;
}

/* Q01：台词放在题干上方独立一行（预留 34px，不遮挡导航/进度/题干，也不推动题目） */
.companion-line-row {
  display: flex; align-items: center; justify-content: flex-end;
  min-height: 34px; padding: 0 $sp-16; box-sizing: border-box;
  pointer-events: none;
}
.companion-line {
  position: static;
  max-width: min(100%, 320px);
  padding: 5px 10px;
  background: rgba(24, 24, 30, 0.94);
  color: $c-white;
  font-size: 13px;
  line-height: 1.4;
  font-weight: 600;
  border-radius: $r-sm;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
  pointer-events: none;
  animation: companion-line-in 200ms ease-out;
}
.companion-line::after { display: none; }
@keyframes companion-line-in {
  from { opacity: 0; transform: scale(0.94); }
  to { opacity: 1; transform: scale(1); }
}
/* 伙伴台词（答对/答错共用）：贴在反馈区上方，随视线走，不压选项和题干 */
.companion-tip {
  margin-top: $sp-8;
  padding: 10px 12px;
  font-size: $fs-16;
  font-weight: 600;
  line-height: 1.45;
  border-radius: $r-8;
  border-left: 4px solid transparent;
  animation: companion-tip-in 200ms ease-out;
}
/* Q03：鼓励文案改中性色，不用浅红底 + 红左边框 */
.companion-tip.tone-bad {
  background: $c-gray-50;
  color: #596173;
  border-left-color: transparent;
}
.companion-tip.tone-ok {
  background: $c-success-bg;
  color: $c-success-text;
  border-left-color: $c-success-text;
}
@keyframes companion-tip-in {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}

/* 得分飘字 */
.score-float {
  position: fixed; top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  font-size: 48px; font-weight: bold; color: $c-warning;
  text-shadow: 0 0 20px rgba(245, 158, 11, 0.5);
  pointer-events: none; z-index: 1000;
  animation: scoreFloatAnim 1s ease forwards;
}
@keyframes scoreFloatAnim {
  0% { transform: translate(-50%, -50%) scale(0.5); opacity: 1; }
  100% { transform: translate(-50%, calc(-50% - 80px)) scale(1.2); opacity: 0; }
}

/* 题目区域 */
.question-section { padding: $sp-20; }
.question-meta { display: flex; align-items: center; gap: $sp-8; margin-bottom: $sp-16; }
.question-type { display: inline-block; padding: $sp-4 $sp-12; border-radius: $r-12; font-size: $fs-12; font-weight: bold; }
.question-type.choice { background: $c-brand; color: $c-white; }
.question-type.fill { background: $c-success-text; color: $c-surface; }
.question-type.judge { background: $c-warning-text; color: $c-surface; }
.review-kind-tag { display: inline-block; padding: $sp-4 $sp-12; border-radius: $r-12; font-size: $fs-12; font-weight: bold; background: $c-brand-soft; color: $c-brand-ink; }
.question-difficulty { display: inline-block; padding: $sp-4 10px; border-radius: $r-12; font-size: $fs-12; }
.diff-1 { background: $c-success-bg; color: $c-success-text; }
.diff-2 { background: $c-warning-bg; color: $c-warning-text; }
.diff-3 { background: $c-error-bg; color: $c-error-text; }
.diff-4 { background: $c-boss-bg; color: $c-boss; }
.question-content { font-size: $fs-20; font-weight: bold; color: $c-gray-900; line-height: 1.6; margin-bottom: $sp-24; }
.question-figure { position: relative; max-width: 720px; margin: 0 auto $sp-24; text-align: center; }
/* 图版框：用 box-shadow 画三重边，不占布局，避免与内联宽高打架 */
.question-image {
  width: 100%; max-width: 720px; margin: 0 auto; display: block;
  border-radius: 10px; background: var(--c-paper-0);
  box-shadow:
    0 0 0 3px var(--c-paper-3),
    0 0 0 4px rgba(35, 34, 31, 0.22),
    0 6px 18px rgba(35, 34, 31, 0.12);
}
/* uni-app 的 <image> 编译成 uni-image 宿主 + 内层 img，object-fit 只有落在内层 img 上才生效；
   答后限高 132px 时保持原比例、框内居中留白，避免纵向压扁 */
.question-image :deep(img) { object-fit: contain; }
.figure-zoom {
  position: absolute; top: 10px; right: 10px; z-index: 2;
  padding: 4px 10px; border-radius: 999px;
  background: rgba(35, 34, 31, 0.72); color: #fffdf8;
  font-size: 12px; line-height: 1.4;
  box-shadow: 0 2px 8px rgba(35, 34, 31, 0.28);
}
.figure-hint { font-size: $fs-12; color: $c-gray-600; display: block; margin-top: $sp-8; }
/* 配图加载失败占位：保留题干与选项，不出现破图/白屏 */
.image-error-placeholder {
  width: 100%; max-width: 720px; min-height: 120px; margin: 0 auto;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: $sp-8; border-radius: $r-8; border: 1px dashed $c-gray-300; background: $c-gray-50;
}
.image-error-icon { font-size: 32px; }
.image-error-text { font-size: $fs-14; color: $c-gray-500; }

/* 选择题 */
.options { display: flex; flex-direction: column; gap: $sp-12; }
/* Q02：选项固定 60px 最小高度、12px 圆角与间距，答前答后同尺寸，不再缩高/缩字母圆 */
.option-item {
  display: flex; align-items: center; padding: 12px $sp-16;
  min-height: 60px; box-sizing: border-box;
  background: $c-surface; border-radius: $r-card;
  border: 1px solid $c-line;
  transition: border-color $motion-fast, background $motion-fast, opacity $motion-fast;
}
.option-item.selected { border-color: $c-brand-ink; background: $c-brand-soft; }
.option-item.correct { border-color: $c-green; background: $c-green-soft; }
/* Q03：错项只保留红色描边/红字母/红叉，底色降到 #FEF2F2，不再整块泛红 */
.option-item.wrong { border-color: $c-error-text; background: #FEF2F2; }
/* 未选中项只用浅底/灰字弱化，保持文字对比度与完整换行 */
.option-item.dim { opacity: 1; background: $c-gray-50; border-color: #E9ECF2; }
.option-item.dim .option-text { color: #596173; }
.option-item.dim .option-label { background: #EEF0F4; color: #596173; }
.option-label {
  width: 32px; height: 32px; background: $c-gray-100;
  border-radius: 50%; display: flex; align-items: center;
  justify-content: center; font-weight: bold; margin-right: $sp-12;
  flex-shrink: 0; font-size: $fs-14; color: $c-gray-900;
}
/* 深/浅两套主题下都取「文字级」深色/浅色填充，白/深字对比度均 ≥4.5:1 */
.option-item.correct .option-label { background: $c-success-text; color: $c-surface; }
.option-item.wrong .option-label { background: $c-error-text; color: $c-surface; }
.option-text { flex: 1; font-size: 15px; line-height: 1.5; color: $c-gray-900; }
.option-icon { margin-left: $sp-8; flex-shrink: 0; font-size: $fs-16; font-weight: bold; }
.correct-icon { color: $c-success-text; }
.wrong-icon { color: $c-error-text; }

/* 判定瞬间：正确项轻微缩放、错误项轻微抖动，✓/✗ 弹入；180ms 内结束，不影响后续点击 */
.option-item.correct,
.judge-option.correct { animation: judge-pop 180ms ease-out; }
.option-item.wrong,
.judge-option.wrong { animation: judge-shake 180ms ease-out; }
.option-icon,
.judge-state { animation: mark-pop 180ms ease-out; }
@keyframes judge-pop {
  0% { transform: scale(1); }
  45% { transform: scale(1.025); }
  100% { transform: scale(1); }
}
@keyframes judge-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-4px); }
  50% { transform: translateX(4px); }
  75% { transform: translateX(-2px); }
}
@keyframes mark-pop {
  0% { transform: scale(0); opacity: 0; }
  70% { transform: scale(1.25); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

/* Q02：答后不再压缩选项/字母圆/间距，只对带图题收图（图仍可点开放大），避免题目与按钮跳变 */
.has-result .question-image { max-height: 132px; }
.has-result .figure-hint { margin-top: 4px; }

/* 判断题 */
.judge-section { display: flex; gap: $sp-16; }
/* Q02：判断题卡同样固定高度/尺寸，答前答后不跳变 */
.judge-option {
  position: relative;
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: $sp-12; padding: 16px; min-height: 96px; box-sizing: border-box;
  background: $c-surface; border-radius: $r-card;
  border: 1px solid $c-line; font-size: 17px; font-weight: bold; color: $c-gray-900;
  transition: border-color $motion-fast, background $motion-fast, opacity $motion-fast;
}
.judge-option.selected { border-color: $c-brand-ink; background: $c-brand-soft; }
.judge-option.correct { border-color: $c-green; background: $c-green-soft; color: var(--c-success-text); }
.judge-option.wrong { border-color: $c-error-text; background: #FEF2F2; color: $c-gray-900; }
.judge-option.dim { opacity: 1; background: $c-gray-50; border-color: #E9ECF2; color: #596173; }
.judge-icon { font-size: 28px; }
.judge-state { position: absolute; top: $sp-8; right: 10px; font-size: $fs-16; font-weight: bold; }
.judge-state.correct { color: var(--c-success-text); }
.judge-state.wrong { color: var(--c-error-text); }

/* 填空题 */
.fill-section {
  display: flex;
  flex-direction: column;
  gap: $sp-16;
}
.fill-input {
  height: 56px;
  padding: 0 $sp-16;
  background: $c-surface;
  border-radius: $r-12;
  border: 2px solid $c-line;
  font-size: $fs-16;
  color: $c-gray-900;
}
.fill-input:focus {
  border-color: $c-brand-ink;
}
.submit-btn {
  background: $c-brand;
  color: $c-white;
  border-radius: $r-20;
  padding: $sp-16;
  font-size: $fs-16;
  font-weight: bold;
  border: none;
}
.submit-btn:active { background: $c-brand-pressed; }

/* 结果反馈 */
.result-section { padding: 0 $sp-20 $sp-8; text-align: left; }
/* 解析区淡入：仅在允许动效时播放；减弱动效下不做动画，直接显示 */
@media (prefers-reduced-motion: no-preference) {
  .result-section { animation: result-fade-in $motion-base ease-out both; }
}
@keyframes result-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.result-line { display: flex; align-items: center; gap: $sp-8; margin-bottom: $sp-12; }
.result-mark {
  width: 24px; height: 24px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: $fs-14; font-weight: bold; color: $c-surface; flex-shrink: 0;
}
.result-mark.correct { background: $c-success-text; }
.result-mark.wrong { background: transparent; border: 1.5px solid $c-error-text; color: $c-error-text; box-sizing: border-box; }
.result-text { font-size: $fs-18; font-weight: bold; }
.result-text.correct { color: $c-success-text; }
/* Q03：错误文案恢复中性深色，正确答案并入同一行 */
.result-text.wrong { color: $c-gray-900; }
.correct-answer { font-size: $fs-16; color: $c-success-text; margin-bottom: $sp-12; font-weight: bold; }
.explanation { background: $c-surface; padding: $sp-16; border-radius: $r-12; text-align: left; margin-bottom: $sp-8; }
.explanation-title { font-weight: bold; color: $c-brand; margin-bottom: $sp-8; font-size: $fs-16; display: block; }
.explanation-content { color: $c-gray-600; line-height: 1.6; font-size: $fs-16; display: block; }

/* 答错入口：紧随解析，一次点击开本课卡 */
.card-lookup {
  margin-top: $sp-8;
  height: 44px;
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 $sp-16;
  background: $c-brand-soft;
  border-radius: $r-12;
}
.card-lookup-text { font-size: $fs-14; font-weight: bold; color: $c-brand-ink; }
.card-lookup-hint { font-size: $fs-12; color: $c-gray-500; }

/* 前置缺口：两行——卡在哪一节 / 那节要求能说清什么；点击直达前置卡 */
.prereq-hint {
  margin-top: $sp-8;
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: $sp-8;
  padding: 10px $sp-16;
  background: $c-surface;
  border: 1px solid $c-gray-100;
  border-radius: $r-12;
}
.prereq-hint-main { flex: 1; min-width: 0; }
.prereq-hint-top { display: flex; align-items: center; gap: $sp-8; min-width: 0; }
.prereq-hint-tag { flex-shrink: 0; font-size: $fs-12; font-weight: bold; color: $c-brand-ink; }
.prereq-hint-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: $fs-12;
  color: $c-gray-600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.prereq-hint-mastery {
  display: -webkit-box;
  margin-top: 3px;
  overflow: hidden;
  font-size: $fs-12;
  line-height: 1.45;
  color: $c-gray-500;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.prereq-hint-arrow { flex-shrink: 0; font-size: 18px; line-height: 1; color: $c-brand-ink; }
.prereq-hint:active { opacity: 0.82; }

/* 半屏卡面：只盖下半屏，不挡当前题与解析 */
.card-sheet-overlay {
  position: fixed; left: 0; right: 0; top: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex; align-items: flex-end;
  z-index: 9999;
}
.card-sheet {
  width: 100%;
  max-height: calc(68 * var(--vh1));
  display: flex; flex-direction: column;
  background: $c-surface;
  border-radius: $r-20 $r-20 0 0;
  padding-bottom: env(safe-area-inset-bottom);
}
.card-sheet-head {
  position: relative;
  padding: $sp-20 $sp-20 $sp-12;
  border-bottom: 1px solid $c-line;
}
.card-sheet-title { display: block; font-size: $fs-18; font-weight: bold; color: $c-gray-900; padding-right: 32px; }
.card-sheet-period { display: block; margin-top: $sp-4; font-size: $fs-12; color: $c-gray-500; }
.card-sheet-badge {
  display: inline-block; margin-top: $sp-8;
  padding: 2px $sp-8; border-radius: $r-8;
  font-size: $fs-12; color: $c-brand-ink; background: $c-brand-soft;
}
.card-sheet-close {
  position: absolute; top: $sp-16; right: $sp-16;
  width: 44px; height: 44px; line-height: 44px; text-align: center;
  margin: -6px -6px 0 0;
  color: $c-gray-500; font-size: $fs-16;
}
.card-sheet-body { flex: 1; min-height: 0; padding: $sp-16 $sp-20; }
.card-sheet-section { margin-bottom: $sp-16; }
.card-sheet-label { display: block; font-size: $fs-14; font-weight: bold; color: $c-gray-900; margin-bottom: $sp-8; }
.card-sheet-points { display: flex; flex-direction: column; gap: $sp-8; }
.card-sheet-point { padding: $sp-12; background: $c-gray-50; border-radius: $r-12; }
.card-sheet-point-title { display: block; font-size: $fs-14; font-weight: bold; color: $c-gray-900; }
.card-sheet-point-detail { display: block; margin-top: $sp-4; font-size: $fs-12; color: $c-gray-600; line-height: 1.5; }
.card-sheet-pits { display: flex; flex-direction: column; gap: $sp-8; }
.card-sheet-pit { padding: $sp-12; background: $c-gray-50; border-radius: $r-12; border-left: 3px solid transparent; }
.card-sheet-pit.is-current { border-left-color: $c-warning; background: $c-warning-bg; }
.card-sheet-pit-q { display: block; font-size: $fs-12; color: $c-gray-900; line-height: 1.5; }
.card-sheet-pit-a { display: block; margin-top: $sp-4; font-size: $fs-12; color: $c-success-text; }
.card-sheet-tip { display: block; font-size: $fs-12; color: $c-gray-600; line-height: 1.6; }
.card-sheet-empty { display: block; font-size: $fs-12; color: $c-gray-500; }
.card-sheet-gate { display: flex; flex-direction: column; align-items: center; gap: $sp-8; padding: $sp-24 0; }
.card-sheet-gate-icon { font-size: 32px; }
.card-sheet-gate-text { font-size: $fs-14; font-weight: bold; color: $c-gray-900; }
.card-sheet-gate-progress { font-size: $fs-12; color: $c-gray-500; }
.card-sheet-actions {
  display: flex; gap: $sp-12;
  padding: $sp-12 $sp-20 $sp-16;
  border-top: 1px solid $c-line;
}
.card-sheet-btn {
  flex: 1; height: 44px; line-height: 44px;
  background: $c-brand; color: $c-white;
  border-radius: $r-12; font-size: $fs-14; font-weight: bold; border: none;
}
.card-sheet-btn.ghost { background: $c-surface; color: $c-brand-ink; border: 1px solid $c-brand; }

/* ===== 复习极短结算（页内，不跳第二个结算页） ===== */
.review-summary-mask {
  position: fixed; left: 0; right: 0; top: 0; bottom: 0;
  z-index: 10000;
  background: rgba(0, 0, 0, 0.45);
  display: flex; align-items: center; justify-content: center;
  padding: 0 $sp-32;
}
.review-summary {
  width: 100%; max-width: 320px;
  background: $c-surface;
  border-radius: $r-20;
  padding: $sp-24;
  display: flex; flex-direction: column; align-items: center;
}
.review-summary-title { font-size: $fs-18; font-weight: bold; color: $c-gray-600; }
.review-summary-row { display: flex; gap: $sp-12; margin: $sp-16 0 $sp-20; }
.review-summary-row text { font-size: 13px; color: $c-gray-600; }
.review-summary-coin { display: block; margin-bottom: $sp-16; font-size: 12px; color: $c-warning-text; text-align: center; }
.review-summary-btn {
  width: 100%; height: 44px; line-height: 44px;
  background: $c-brand; color: $c-white;
  border-radius: $r-12; font-size: $fs-14; font-weight: bold; border: none;
}

.report-error-btn {
  margin: $sp-8 0 0;
  height: 44px;
  display: flex; align-items: center; justify-content: center;
  background: $c-surface;
  border: 1px solid $c-line;
  border-radius: $r-8;
}
.report-error-text { font-size: $fs-14; color: $c-gray-500; }

.next-btn {
  width: 100%; height: $btn-lg;
  background: $c-brand;
  color: $c-white; border-radius: $r-20; padding: 0 $sp-16;
  font-size: $fs-16; font-weight: bold; border: none;
}
.next-btn:active { background: $c-brand-pressed; }

.answer-footer {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 900;
  background: $c-surface;
  border-top: 1px solid $c-line;
  padding: 10px 20px calc(10px + env(safe-area-inset-bottom));
  box-shadow: $shadow-1;
}

/* 剧情引子卡片 */
/* Q04：遮罩加深并加轻微背景模糊，让引子卡层级更清晰 */
.story-overlay {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(17, 24, 39, 0.68);
  -webkit-backdrop-filter: blur(3px);
  backdrop-filter: blur(3px);
  display: flex; align-items: center; justify-content: center;
  padding: $sp-24; z-index: 9998;
}
.story-card {
  width: 100%; max-width: 480px;
  max-height: 88vh;
  overflow-y: auto;
  background: $c-surface; border-radius: $r-20;
  padding: $sp-24 $sp-20;
  box-shadow: $shadow-2;
  display: flex; flex-direction: column; gap: $sp-12;
  animation: storyPop $motion-slow ease;
}
@keyframes storyPop {
  0% { transform: scale(0.9); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}
.story-head { display: flex; align-items: center; justify-content: space-between; gap: $sp-12; }
.story-label { font-size: $fs-14; font-weight: bold; color: $c-brand-ink; }
.story-chapter { font-size: $fs-14; color: $c-gray-500; }
.story-figures {
  display: flex; flex-direction: column; gap: $sp-8;
}
.story-figure {
  display: flex; flex-direction: column; gap: $sp-4;
  border-radius: $r-12; overflow: hidden;
  background: rgba(0, 0, 0, 0.04);
}
.story-figure-img {
  display: block; width: 100%; height: 168px;
  object-fit: contain; object-position: center;
}
.story-figure-cap {
  padding: 0 $sp-8;
  font-size: $fs-12; color: $c-gray-600; line-height: 1.5;
}
.story-figure-credit {
  padding: 0 $sp-8 $sp-8;
  font-size: 10px; color: $c-gray-500;
}
.story-text { font-size: 17px; color: $c-gray-900; line-height: 29px; margin: $sp-8 0 0; }
.story-clues {
  display: flex; flex-direction: column; gap: $sp-4;
  padding: $sp-8 $sp-12; border-radius: $r-12;
  background: rgba(0, 0, 0, 0.04);
}
.story-clues-title { font-size: $fs-12; color: $c-gray-500; letter-spacing: 1px; }
.story-clue { display: flex; align-items: flex-start; gap: $sp-8; }
.story-clue-index {
  flex: none; width: 18px; height: 18px; border-radius: 50%;
  font-size: 11px; line-height: 18px; text-align: center;
  color: $c-white; background: $c-brand-ink;
}
.story-clue-text { flex: 1; font-size: $fs-14; color: $c-gray-900; line-height: 1.6; }
.story-clues-toggle {
  min-height: 44px; display: flex; align-items: center; justify-content: center;
  margin-top: 4px; border-radius: 10px; background: $c-surface;
  color: $c-brand-ink; font-size: 13px; font-weight: 600;
}
/* 分子搭建入口：引子卡内的次要入口，不抢「开始答题」的主按钮位 */
.story-puzzle-link {
  display: flex; align-items: center; gap: $sp-8;
  padding: $sp-12 $sp-16;
  background: $c-brand-soft; border-radius: $r-12;
}
.story-puzzle-ico { font-size: $fs-16; }
.story-puzzle-text { flex: 1; font-size: $fs-14; font-weight: 600; color: $c-brand-ink; }
.story-puzzle-arrow { font-size: $fs-18; color: $c-brand-ink; }
.story-puzzle-link:active { opacity: 0.8; }
.story-actions { display: flex; align-items: center; justify-content: space-between; gap: $sp-16; }
.story-start-btn {
  flex: 1; min-height: 46px; background: $c-brand;
  color: $c-white; border: none; border-radius: $r-20;
  padding: 0 $sp-16; display: flex; align-items: center; justify-content: center;
  font-size: $fs-16; font-weight: bold;
}
.story-start-btn:active { background: $c-brand-pressed; }
/* Q04：跳过保持至少 44px 点击区 */
.story-skip-btn {
  min-height: 44px; min-width: 64px; display: inline-flex; align-items: center; justify-content: center;
  font-size: $fs-14; color: $c-gray-500; padding: 0 $sp-12;
}

/* 限时倒计时 */
.timer-section { padding: $sp-8 $sp-16; background: $c-surface; }
.timer-bar { height: 6px; background: $c-gray-200; border-radius: $r-6; overflow: hidden; margin-bottom: $sp-4; }
.timer-fill { height: 100%; background: $c-brand; border-radius: $r-6; transition: width 1s linear; }
.timer-bar.warning .timer-fill { background: $c-warning; }
.timer-bar.danger .timer-fill { background: $c-error; animation: pulse-timer 0.5s infinite; }
@keyframes pulse-timer { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
.timer-text {
  display: flex; align-items: center; justify-content: center; gap: $sp-4;
  font-size: $fs-18; font-weight: bold; color: $c-gray-900;
}
.timer-icon { width: 18px; height: 18px; color: currentColor; }
.timer-value { font-size: $fs-18; font-weight: bold; }
.timer-text.warning { color: $c-warning-text; }
.timer-text.danger { color: $c-error-text; }
.boss-tip {
  margin: 8px 16px 0;
  padding: 8px 12px;
  border-left: 3px solid $c-warning;
  border-radius: 6px;
  background: rgba(243, 156, 18, 0.12);
}

.boss-tip-text {
  font-size: 12px;
  color: $c-warning-text;
}

/* 系统开启减少动效：判定反馈与连击横条直接呈现最终状态 */
@media (prefers-reduced-motion: reduce) {
  .option-item.correct,
  .option-item.wrong,
  .judge-option.correct,
  .judge-option.wrong,
  .option-icon,
  .judge-state {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
}


</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="packageQuiz/game/game"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
