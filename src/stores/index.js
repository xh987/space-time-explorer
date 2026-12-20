/**
 * Game Store - APP端游戏数据存储
 * 使用 dataManager 分层存储，支持数据版本管理和迁移
 */

import { defineStore } from 'pinia'
import { dataManager } from '../utils/dataManager'
import { useUserStore } from './user'
import { useSettingsStore } from './settings'
import { MAX_ANSWER_HISTORY, WRONG_RETRY_LIMIT } from '../utils/constants'
import { calculateScore } from '../utils/scoreUtils'
import { buildLevelId, buildChapterTag, parseLevelId } from '../utils/levelUtils'
import { getVolumeConfig } from '../utils/chapterConfig'
import { hasAvailableLevelIds, isLevelAvailable } from '../utils/levelAvailability'
import { getLocalDateKey, shiftLocalDateKey, toLocalDateKey } from '../utils/localDate'
import { normalizeSprintBest, mergeSprintBest, normalizeSprintBestByVolume, normalizeSprintCoinDate } from '../utils/sprintQuiz'
import { getWeekKey, WEEKLY_TASKS, WEEKLY_TOTAL_COINS, getWeeklyStats, resolveWeeklyReset, sumWeeklyClaimedCoins } from '../utils/weeklyTasks'
import {
  loadDailyStats,
  pruneDailyStats,
  recordDailyAnswer,
  recordDailyStudy,
  recordDailyExam
} from '../utils/dailyStats'
import {
  getAnswerRecordPolicy,
  isReplayLevelRun,
  calcMidwayReward,
  REPLAY_COIN_RATE,
  DAILY_PER_QUESTION_EXP,
  DAILY_PER_CORRECT_EXP,
  DAILY_PER_QUESTION_COINS,
  DAILY_PER_CORRECT_COINS
} from '../utils/levelReward'
import { readPendingDailySettlement, clearPendingDailySettlement, DAILY_QUIZ_TOTAL, getDailyQuizState } from '../utils/dailyQuiz'
import {
  migrateQuestionId,
  migrateQuestionIdList,
  migrateQuestionStatMap,
  migrateQuestionStreakMap
} from '../utils/reviewKeyMigration'
import { consumeDailyRepeatExp } from '../utils/expReward'
import { isRepeatCoinRun, consumeRepeatCoinsShared, REPEAT_COIN_DAILY_CAP } from '../utils/repeatCoinCap'
import { claimGrant, takeOverGrant, releaseGrant, markGrantPaid, isGrantPaid, grantAge } from '../utils/grantLedger'
import {
  normalizeReviewQueue,
  applyReviewAnswer,
  applyRetryAnswer,
  makeReviewKey,
  countReviewGraduates,
  seedWrongEntries,
  masterReviewQuestion,
  countWrongBook,
  getQuestionUserAnswerText,
} from '../utils/reviewQueue'
import { parseQuestionLesson } from '../utils/masteryHeat'
import { getCardPool } from '../utils/companion'
import { questionBelongsToCard } from '../utils/cardContent'
import { recordAnswerMetric } from '../utils/metrics'
import { recordLessonAnswer } from '../utils/lessonStats'
import { recordEvent } from '../utils/eventLog'

// ==================== 对局归属 ====================
// 关卡页与图鉴里开出的复习/错题局共用同一份 store：后开的对局 resetGame 会清掉
// answers/计分/currentLevelId。每个页面开局领一个 runId，结算与续答落盘前确认自己仍是当前这一局。
let activeRunId = ''
let runSeq = 0

export function beginRun(mode) {
  runSeq += 1
  activeRunId = `${mode || 'run'}-${Date.now().toString(36)}-${runSeq}`
  return activeRunId
}

export function isActiveRun(runId) {
  return !!runId && activeRunId === runId
}

const MAX_EXAM_HISTORY = 200

// 速通剩余秒数只写本机独立键：不进存档层、不参与云同步，避免倒计时期间反复触发云写
const SPEED_REMAIN_STORAGE_KEY = 'ste_speed_remain_v1'
const SPEED_REMAIN_TTL_MS = 2 * 60 * 60 * 1000

// 每个册别的第 1 关默认解锁；老用户读取本地存档时也要合并，避免新增册别全部锁死
const DEFAULT_UNLOCKED_LEVELS = [
  '1-1', 'L21-1', '41-1', 'L61-1', '81-1', '102-1',
  'dao-1-1', 'dao-L14-1', 'dao-25-1', 'dao-37-1', 'dao-51-1', 'dao-59-1',
  'geo-1-1', 'geo-18-1', 'geo-41-1', 'geo-L61-1',
  'bio-1-1', 'bio-6-1', 'bio-10-1', 'bio-14-1', 'bio-20-1',
  'chem-1-1', 'chem-8-1', 'chem-13-1', 'chem-17-1'
]

// 关卡 id 是否还能定位到真实册：旧存档里可能有已不存在的课/节（如化学第 7 节），
// 这类 id 留在 unlockedLevels 里会挡住推荐兜底链，读取时直接丢弃
function isLocatableLevelId(id) {
  const parsed = parseLevelId(id)
  if (!parsed || !parsed.chapter || !parsed.level) return false
  const config = getVolumeConfig(parsed.subjectId) || {}
  return Object.keys(config).some((volume) => {
    const range = config[volume] && config[volume].chapterRange
    return range && parsed.chapter >= range[0] && parsed.chapter <= range[1]
  })
}

// 错题快照：旧题号迁移到新题号，同题两条时保留最近一次答错的那条，
// 并把错次取大、首错日取早，避免顽固池判定与首错日期被另一半丢掉
function normalizeWrongQuestions(list) {
  const byId = new Map()
  ;(Array.isArray(list) ? list : []).filter(q => !!q).forEach((q) => {
    const id = migrateQuestionId(q.id)
    const next = id === q.id ? q : { ...q, id }
    const prev = byId.get(id)
    if (!prev) {
      byId.set(id, next)
      return
    }
    const newer = (Number(next.lastWrongTime) || 0) >= (Number(prev.lastWrongTime) || 0) ? next : prev
    const older = newer === next ? prev : next
    const firstNew = Number(newer.firstWrongTime) || 0
    const firstOld = Number(older.firstWrongTime) || 0
    const firstWrongTime = firstNew && firstOld
      ? Math.min(firstNew, firstOld)
      : (firstNew || firstOld || newer.firstWrongTime)
    byId.set(id, {
      ...newer,
      wrongCount: Math.max(Number(newer.wrongCount) || 0, Number(older.wrongCount) || 0),
      firstWrongTime
    })
  })
  return Array.from(byId.values())
}

function mergeUnlockedLevels(savedLevels) {
  const saved = (Array.isArray(savedLevels) ? savedLevels : []).filter(isLocatableLevelId)
  return Array.from(new Set([
    ...saved,
    ...DEFAULT_UNLOCKED_LEVELS
  ]))
}

// 化学八上旧「第 7 节」已重排为第 17 节：关卡 id 按 1:1 迁移，
// 否则旧键的星级/进度不会出现在成就与图鉴统计里，且旧键会永久留存
const LEGACY_LEVEL_KEY_MIGRATION = {
  'chem-7-1': 'chem-17-1',
  'chem-7-2': 'chem-17-2',
  'chem-7-3': 'chem-17-3'
}

function migrateLegacyLevelKey(id) {
  const key = String(id || '')
  const direct = LEGACY_LEVEL_KEY_MIGRATION[key]
  if (direct) return direct
  // 速通（-speed）与挑战（challenge:）共用同一套关卡键
  if (key.endsWith('-speed')) {
    const base = LEGACY_LEVEL_KEY_MIGRATION[key.slice(0, -6)]
    if (base) return base + '-speed'
  }
  if (key.startsWith('challenge:')) {
    const base = LEGACY_LEVEL_KEY_MIGRATION[key.slice(10)]
    if (base) return 'challenge:' + base
  }
  return key
}

function migrateLegacyLevelProgress(progress) {
  const src = progress && typeof progress === 'object' ? progress : {}
  const out = {}
  Object.keys(src).forEach((key) => {
    const next = migrateLegacyLevelKey(key)
    const item = src[key]
    const prev = out[next]
    if (!prev) {
      out[next] = item
      return
    }
    // 新旧键并存：完成取或、星级/分数取大、最近游玩取新
    out[next] = {
      ...prev,
      ...item,
      completed: !!(prev.completed || item.completed),
      stars: Math.max(Number(prev.stars) || 0, Number(item.stars) || 0),
      bestScore: Math.max(Number(prev.bestScore) || 0, Number(item.bestScore) || 0),
      lastPlayed: Math.max(Number(prev.lastPlayed) || 0, Number(item.lastPlayed) || 0)
    }
  })
  return out
}

function migrateLegacyLevelSessions(sessions) {
  const src = sessions && typeof sessions === 'object' ? sessions : {}
  const out = {}
  Object.keys(src).forEach((key) => {
    const next = migrateLegacyLevelKey(key)
    const prev = out[next]
    if (prev === undefined) {
      out[next] = src[key]
      return
    }
    // 新旧键并存：保留开始时间较新的续答快照
    const prevAt = Number(prev && prev.startedAt) || 0
    const nextAt = Number(src[key] && src[key].startedAt) || 0
    out[next] = nextAt >= prevAt ? src[key] : prev
  })
  return out
}

function migrateLegacyStarBonus(map) {
  const src = map && typeof map === 'object' ? map : {}
  const out = {}
  Object.keys(src).forEach((key) => {
    const next = migrateLegacyLevelKey(key)
    out[next] = out[next] === undefined
      ? src[key]
      : Math.max(Number(out[next]) || 0, Number(src[key]) || 0)
  })
  return out
}

// 成就奖励版本：2 起新增成就按正常发放；1 表示老存档首次进入，需要补标不补发
const ACHIEVEMENT_REWARD_VERSION = 2

function detectAchievementRewardVersion(saved) {
  const explicit = Number(saved && saved.achievementRewardVersion)
  if (Number.isFinite(explicit) && explicit > 0) return explicit

  const hasGameProgress = (Array.isArray(saved.achievements) && saved.achievements.length > 0)
    || (Array.isArray(saved.answerHistory) && saved.answerHistory.length > 0)
    || (saved.levelProgress && Object.keys(saved.levelProgress).length > 0)
    || (Array.isArray(saved.unlockedLevels) && saved.unlockedLevels.length > 0)
    || Number(saved.streakDays) > 0
    || Number(saved.wrongPracticeCorrect) > 0
  if (hasGameProgress) return 1

  let hasUserProgress = false
  try {
    const user = dataManager.loadUser()
    hasUserProgress = Number(user.totalAnswered) > 0
      || Number(user.studyDays) > 0
      || (Array.isArray(user.companionCards && user.companionCards.owned) && user.companionCards.owned.length > 0)
  } catch (e) {
    hasUserProgress = false
  }
  return hasUserProgress ? 1 : ACHIEVEMENT_REWARD_VERSION
}

// 每日复习已做计数：只认今天；跨天自动归零，不进复习队列本身
function normalizeReviewDaily(raw, today) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const sameDay = src.date === today
  return {
    date: sameDay ? today : '',
    count: sameDay ? Math.max(0, Math.round(Number(src.count) || 0)) : 0
  }
}

export const useGameStore = defineStore('game', {
  state: () => {
    const saved = dataManager.loadGame()
    const savedMasteredIds = migrateQuestionIdList(saved.masteredQuestionIds)
    const savedWrongQuestions = normalizeWrongQuestions(saved.wrongQuestions)
    // 老档：错题本里已有、复习队列里还没有的题补一条错题记录，进页面即可见
    const initialReviewQueue = seedWrongEntries(
      normalizeReviewQueue(saved.reviewQueue),
      savedWrongQuestions,
      getLocalDateKey()
    )
    return {
      // 游戏状态（临时，不持久化）
      currentChapter: null,
      currentLevel: null,
      currentDifficulty: 1,
      currentQuestionIndex: 0,
      questions: [],
      score: 0,
      correctCount: 0,
      wrongCount: 0,
      combo: 0,
      maxCombo: 0,
      answers: Array.isArray(saved.answers) ? saved.answers.filter(a => !!a) : [],
      currentLevelId: null,
      // 本局续答快照归属的关卡键：只有由 startLevel 开出的关卡/速通/挑战/小卷才有，
      // 随机与错因练习为 null，确保任何入口都不会把非关卡作答写进关卡续答快照
      levelSessionKey: null,
      // 按日首通统计（保留 30 天）：周常与家长周报都读这一份，
      // answerHistory 只服务错题与复习，不再承担整周统计
      dailyStats: loadDailyStats(saved),
      // 本局通关奖励档位：随存档落盘，进程在跳结果页前被杀也能按同一档位补结算
      lastLevelReward: (saved.lastLevelReward && typeof saved.lastLevelReward === 'object') ? saved.lastLevelReward : null,
      // 本局挑战奖励档位：同上，首次/升星全额，其余 20%
      lastChallengeReward: (saved.lastChallengeReward && typeof saved.lastChallengeReward === 'object') ? saved.lastChallengeReward : null,
      // 升星奖励发放水位：同一关（挑战关带 challenge: 前缀）只发一次升星全额
      levelStarBonus: migrateLegacyStarBonus(saved.levelStarBonus),

      // 持久化数据
      achievements: saved.achievements || [],
      // 已发放奖励的成就 id 账本；老存档没有该字段时初始化为当前已解锁集合，只补标不补发
      achievementRewardPaid: Array.isArray(saved.achievementRewardPaid)
        ? saved.achievementRewardPaid.filter(id => typeof id === 'string')
        : (Array.isArray(saved.achievements) ? saved.achievements.filter(id => typeof id === 'string') : []),
      // 星芽成就饰品发放账本（achievementId:itemId），跨端并集合并、幂等不重发
      achievementItemRewardPaid: Array.isArray(saved.achievementItemRewardPaid)
        ? saved.achievementItemRewardPaid.filter(id => typeof id === 'string' && id.includes(':'))
        : [],
      // 奖励迁移版本：1 = 老存档，新增成就首次判定时补标不补发；2 = 新档正常发放
      achievementRewardVersion: detectAchievementRewardVersion(saved),
      perfectRounds: saved.perfectRounds || 0,
      completedChapters: saved.completedChapters || [],
      streakDays: saved.streakDays || 0,
      lastCheckInDate: saved.lastCheckInDate || null,
      checkInDates: saved.checkInDates || [],
      wrongPracticeCorrect: saved.wrongPracticeCorrect || 0,
      perfectAccuracyRounds: saved.perfectAccuracyRounds || 0,
      fastRounds: saved.fastRounds || 0,
      // 每个册别的第 1 关默认解锁；与已保存进度合并，保证新增册别对老用户也能进入
      unlockedLevels: mergeUnlockedLevels(saved.unlockedLevels),
      unlockedChapters: saved.unlockedChapters || [],
      levelProgress: migrateLegacyLevelProgress(saved.levelProgress),
      // 未完成关卡的续答快照（按 levelId 存），老存档没有该字段时自动为空对象
      levelSessions: migrateLegacyLevelSessions(saved.levelSessions),
      answerHistory: saved.answerHistory || [],
      questionStats: migrateQuestionStatMap(saved.questionStats),
      wrongQuestions: savedWrongQuestions,
      // 错题重练连对计数：questionId -> 连续答对次数（0/1），老存档缺省为空对象
      wrongReplayStreaks: migrateQuestionStreakMap(saved.wrongReplayStreaks),
      // 挑战关最佳星级：subject:chapterTag -> stars，老存档缺省为空对象
      challengeStars: (saved.challengeStars && typeof saved.challengeStars === 'object') ? saved.challengeStars : {},
      // 已读事件 id 集合：首次阅读发币与阅读类统计的唯一凭据，老存档缺省为空数组
      readEvents: Array.isArray(saved.readEvents) ? saved.readEvents.filter(id => typeof id === 'string') : [],
      // 已掌握题目 id，老存档缺省为空数组
      masteredQuestionIds: savedMasteredIds,

      // 词书学习数据
      bookStudyRecords: saved.bookStudyRecords || [],
      mistakeRecords: saved.mistakeRecords || [],
      bookCheckInDates: saved.bookCheckInDates || [],
      bookStreakDays: saved.bookStreakDays || 0,
      bookLastCheckInDate: saved.bookLastCheckInDate || null,
      bookPlans: saved.bookPlans || {},
      bookStudySession: saved.bookStudySession || {},
      // 抢答赛最佳成绩：老字段保留不迁移；按册最佳写游戏层随云同步
      sprintBest: normalizeSprintBest(saved.sprintBest),
      sprintBestByVolume: normalizeSprintBestByVolume(saved.sprintBestByVolume),
      sprintCoinDate: normalizeSprintCoinDate(saved.sprintCoinDate),
      // 周常：本周周键与已领取任务；周键归一统一交给 refreshWeekly（归一结果会立即落盘）
      weeklyKey: typeof saved.weeklyKey === 'string' ? saved.weeklyKey : '',
      weeklyClaimed: Array.isArray(saved.weeklyClaimed) ? saved.weeklyClaimed.slice() : [],
      // 间隔重复/错题队列：老档补默认值，缺失的错题从 wrongQuestions 补种
      reviewQueue: initialReviewQueue,
      // 今日已完成的复习题数：达到每日上限即算完成当天复习
      reviewDaily: normalizeReviewDaily(saved.reviewDaily, getLocalDateKey()),
      // 复习毕业累计：老存档按当前 g=1 条目数初始化，之后每次毕业 +1
      reviewGraduatedTotal: Number(saved.reviewGraduatedTotal) > 0
        ? Number(saved.reviewGraduatedTotal)
        : countReviewGraduates(saved.reviewQueue),
      // 限时小卷/错题重练的卷级汇总：不再逐题写 answerHistory
      examHistory: Array.isArray(saved.examHistory) ? saved.examHistory.filter(e => e && typeof e === 'object').slice(0, MAX_EXAM_HISTORY) : []
    }
  },

  getters: {
    currentQuestion: (state) => state.questions[state.currentQuestionIndex] || null,

    // 错题本三个数：已掌握 / 待复习（含逾期）/ 顽固
    reviewBookCounts: (state) => countWrongBook(state.reviewQueue, getLocalDateKey()),

    // 今天已完成的复习题数；跨天读取自动为 0
    reviewAnsweredToday: (state) => (
      state.reviewDaily && state.reviewDaily.date === getLocalDateKey()
        ? Math.max(0, Number(state.reviewDaily.count) || 0)
        : 0
    ),

    progress: (state) => {
      if (state.questions.length === 0) return 0
      return Math.round((state.currentQuestionIndex / state.questions.length) * 100)
    },

    // 兼容 getter：userStore 为扁平结构，直接暴露其响应式 state，
    // 保证模板中 store.user.nickname / level / exp / coins 均可用
    user: () => {
      const userStore = useUserStore()
      return userStore.$state
    },

    questionCount: () => {
      const settingsStore = useSettingsStore()
      return settingsStore.questionCount
    },

    difficulty: () => {
      const settingsStore = useSettingsStore()
      return settingsStore.difficulty
    },

    questionType: () => {
      const settingsStore = useSettingsStore()
      return settingsStore.questionType
    },

    useAdaptive: () => {
      const settingsStore = useSettingsStore()
      return settingsStore.useAdaptive
    },

    getTodayStr() {
      return () => getLocalDateKey()
    }
  },

  actions: {
    // 当日实际答题数：答题历史 + 本局未被历史收录的作答（错题重练/错因出口不写历史）。
    // 重复金币日帽按这个数折算，不再用固定 21。
    countAnsweredOn(dateKey) {
      const key = dateKey || this.getTodayStr()
      if (!key) return 0
      const seen = new Set()
      let count = 0
      const history = Array.isArray(this.answerHistory) ? this.answerHistory : []
      history.forEach((h) => {
        if (!h || toLocalDateKey(h.timestamp) !== key) return
        count++
        seen.add(`${h.questionId}|${h.timestamp}`)
      })
      const runAnswers = Array.isArray(this.answers) ? this.answers : []
      runAnswers.forEach((a) => {
        if (!a || toLocalDateKey(a.timestamp) !== key) return
        const sig = `${a.questionId}|${a.timestamp}`
        if (seen.has(sig)) return
        seen.add(sig)
        count++
      })
      return count
    },

    // ==================== 游戏状态 ====================
    startGame(questions, difficulty = null) {
      this.questions = questions
      this.currentQuestionIndex = 0
      this.score = 0
      this.correctCount = 0
      this.wrongCount = 0
      this.combo = 0
      this.answers = []
      // 非关卡局：不继承上一局的续答快照归属
      this.levelSessionKey = null
      if (difficulty !== null) {
        this.currentDifficulty = difficulty
      }
    },

    // 未启用：主链路关卡模式固定按本关题目作答，当前没有入口会传入难度或自适应参数；
    // 保留实现仅供后续接入，避免被误认为已生效。
    updateAdaptiveDifficulty() {
      const recent = this.answers.slice(-10)
      if (recent.length < 5) return this.currentDifficulty

      const correct = recent.filter(a => a.isCorrect).length
      const accuracy = correct / recent.length

      let newDifficulty = 1
      if (accuracy >= 0.9) newDifficulty = 3
      else if (accuracy >= 0.7) newDifficulty = 2

      this.currentDifficulty = newDifficulty
      return newDifficulty
    },

    // 每日签到：同一天只加一次；昨天签过才 +1，否则从 1 重来（不补签、不买回）
    // 唯一写 streakDays 的入口：每日一题结算与每日计划全亮都走这里
    // 日键统一走 utils/localDate，不用 toDateString（语言环境相关，不能当键）
    checkInToday() {
      const today = getLocalDateKey()
      const yesterday = shiftLocalDateKey(today, -1)
      const last = toLocalDateKey(this.lastCheckInDate)
      if (last === today) return false
      this.streakDays = last === yesterday ? (this.streakDays || 0) + 1 : 1
      this.lastCheckInDate = today
      if (!this.checkInDates) this.checkInDates = []
      if (!this.checkInDates.includes(today)) this.checkInDates.push(today)
      this.saveToStorage()
      return true
    },

    answerQuestion(isCorrect, timeSpent, question, userAnswer, levelId) {
      if (!question) {
        console.warn('answerQuestion: question is null, skipping')
        return
      }
      recordLessonAnswer(question.id, isCorrect, undefined, question.tags, question.lesson)
      recordAnswerMetric(isCorrect)
      recordEvent('game', isCorrect ? 'answer-ok' : 'answer-no')

      if (isCorrect) {
        this.correctCount++
        this.combo++
        if (this.combo > this.maxCombo) {
          this.maxCombo = this.combo
        }
        const points = calculateScore(this.combo, question.difficulty)
        this.score += points
      } else {
        this.wrongCount++
        this.combo = 0
        if (question) {
          const existingIndex = this.wrongQuestions.findIndex(q => q.id === question.id)
          const lastUserAnswer = userAnswer !== undefined ? userAnswer : null
          const lastUserAnswerText = getQuestionUserAnswerText(question, lastUserAnswer)
          if (existingIndex >= 0) {
            const wrongQ = this.wrongQuestions[existingIndex]
            wrongQ.wrongCount = (wrongQ.wrongCount || 1) + 1
            wrongQ.lastWrongTime = Date.now()
            wrongQ.lastUserAnswer = lastUserAnswer
            wrongQ.lastUserAnswerText = lastUserAnswerText
            this.wrongQuestions.splice(existingIndex, 1)
            this.wrongQuestions.unshift(wrongQ)
          } else {
            this.wrongQuestions.unshift({
              ...question,
              wrongCount: 1,
              firstWrongTime: Date.now(),
              lastWrongTime: Date.now(),
              lastUserAnswer,
              lastUserAnswerText
            })
          }
          // 已标记掌握的题再次答错，重新回到错题本（移出已掌握名单）
          if (this.masteredQuestionIds.length) {
            this.masteredQuestionIds = this.masteredQuestionIds.filter(id => id !== question.id)
          }
          // 答错即中断「连续答对」，与错题重练口径一致
          if (this.wrongReplayStreaks) delete this.wrongReplayStreaks[question.id]
        }
      }

      // 答对了，且该题仍在错题本：只累计连对展示。
      // 移出必须等复习里「原题 + 同类变式」都通过，关卡重打不能清空错题本。
      if (isCorrect && question) {
        const existingIndex = this.wrongQuestions.findIndex(q => q.id === question.id)
        if (existingIndex >= 0) {
          if (!this.wrongReplayStreaks || typeof this.wrongReplayStreaks !== 'object') {
            this.wrongReplayStreaks = {}
          }
          const next = Number(this.wrongReplayStreaks[question.id] || 0) + 1
          const wrongQ = this.wrongQuestions[existingIndex]
          wrongQ.lastCorrectTime = Date.now()
          this.wrongReplayStreaks[question.id] = next
        }
      }

      // 保存答题记录
      const answeredAt = Date.now()
      this.answers.push({
        question: question ? { ...question } : null,
        questionId: question ? question.id : null,
        userAnswer: userAnswer !== undefined ? userAnswer : null,
        isCorrect,
        timeSpent,
        timestamp: answeredAt
      })

      // 添加到答题历史：重打口径统一取自 levelReward；
      // 关卡路径必须显式传 levelId，未显式传值时不回落到上一局关卡（随机/错因局会被误判成重打）
      const isReplayRun = isReplayLevelRun(this.levelProgress, levelId)
      const answerPolicy = getAnswerRecordPolicy(isReplayRun)
      // 按日首通统计：周常与周报都读这一份；重打只记学习日，不记周常题数
      if (answerPolicy.weeklyEligible) {
        recordDailyAnswer(this.dailyStats, isCorrect, answeredAt)
      } else {
        recordDailyStudy(this.dailyStats, answeredAt)
      }
      // 更新题目统计（lesson 供掌握度热力在移除逐题历史后仍能聚合）
      const lessonKey = parseQuestionLesson(question.id, question.tags, question.lesson)
      const historyEntry = {
        id: Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 9),
        questionId: question.id,
        chapter: question.tags?.[0] || 'unknown',
        lesson: lessonKey || '',
        isCorrect,
        userAnswer: userAnswer !== undefined ? userAnswer : null,
        timeSpent,
        timestamp: answeredAt,
        // 已通关关卡重打：答题不计入周常；首次通关记录显式标记 true
        firstClear: answerPolicy.weeklyEligible
      }
      this.answerHistory.unshift(historyEntry)
      if (this.answerHistory.length > MAX_ANSWER_HISTORY) {
        this.answerHistory = this.answerHistory.slice(0, MAX_ANSWER_HISTORY)
      }

      // 更新题目统计（lesson 供掌握度热力在移除逐题历史后仍能聚合）
      if (!this.questionStats[question.id]) {
        this.questionStats[question.id] = { count: 0, correct: 0, lastAnswered: null, lesson: lessonKey || '' }
      } else if (lessonKey) {
        this.questionStats[question.id].lesson = lessonKey
      }
      this.questionStats[question.id].count++
      if (isCorrect) {
        this.questionStats[question.id].correct++
        this.questionStats[question.id].lastCorrectAt = Date.now()
      } else {
        this.questionStats[question.id].lastWrongAt = Date.now()
      }
      this.questionStats[question.id].lastAnswered = Date.now()

      // 间隔重复：首次答错才入队；第一次就答对的题不占复习位，之后按对错升降档
      const reviewResult = applyReviewAnswer(
        this.reviewQueue, question, isCorrect, this.getTodayStr()
      )
      this.reviewQueue = reviewResult.queue
      if (reviewResult.graduated) {
        this.reviewGraduatedTotal += 1
        this.syncGraduatedWrong(question.id)
      }

      // 记录到用户统计（重打照常累计；日期键与出游门槛统一走 getTodayStr）
      const userStore = useUserStore()
      if (answerPolicy.statsEligible) userStore.recordAnswer(isCorrect, this.getTodayStr())

      // 关卡/速通/挑战统一保存续答快照（不额外写盘，复用本次保存）；
      // 随机与错题练习 levelSessionKey 为空，绝不写入关卡快照
      if (this.levelSessionKey) {
        this.saveLevelSession(false)
      }

      this.saveToStorage()
    },

    // 挑战关：只记录本局作答与计分，不进错题本、不改用户累计统计（totalAnswered/totalCorrect）。
    // 挑战可反复进入，若计入累计统计会把「答对 N 道题」类解锁提前刷满。
    // 每日一题、错题重练仍走各自原有口径，不受影响。
    recordChallengeAnswer(isCorrect, timeSpent, question, userAnswer) {
      // 周常口径：挑战关不纳入周常（不写 answerHistory/examHistory），只记学习日与题级统计
      if (!question) return
      recordLessonAnswer(question.id, isCorrect, undefined, question.tags, question.lesson)
      recordAnswerMetric(isCorrect)
      recordEvent('game', isCorrect ? 'answer-ok' : 'answer-no')
      // 挑战不累计 totalAnswered，但确实答过题：同步标记学习日，解锁当日出游
      useUserStore().markStudyDay(this.getTodayStr())
      // 按日统计补记学习日：挑战不计题数，但周常「学习 N 天」与家长周报要看这一天
      recordDailyStudy(this.dailyStats, Date.now())
      if (isCorrect) {
        this.correctCount++
        this.combo++
        if (this.combo > this.maxCombo) this.maxCombo = this.combo
        this.score += calculateScore(this.combo, question.difficulty)
      } else {
        this.wrongCount++
        this.combo = 0
      }
      this.answers.push({
        question: { ...question },
        questionId: question.id,
        userAnswer: userAnswer !== undefined ? userAnswer : null,
        isCorrect,
        timeSpent,
        timestamp: Date.now()
      })
      // 挑战续答快照与关卡共用 levelSessions
      if (this.levelSessionKey) this.saveLevelSession(false)
      // 挑战同样算一次真实作答：参与间隔重复排程
      const challengeReviewResult = applyReviewAnswer(
        this.reviewQueue, question, isCorrect, this.getTodayStr()
      )
      this.reviewQueue = challengeReviewResult.queue
      if (challengeReviewResult.graduated) {
        this.reviewGraduatedTotal += 1
        this.syncGraduatedWrong(question.id)
      }
      this.saveToStorage()
    },

    // 限时小卷：只记答题统计、错题与复习队列，不发金币经验、不计连击。
    // 答对也按关卡口径推进队列；作答明细不逐题写 answerHistory，结算时落卷级汇总。
    recordExamAnswer(isCorrect, timeSpent, question, userAnswer) {
      if (!question) return
      recordLessonAnswer(question.id, isCorrect, undefined, question.tags, question.lesson)
      recordAnswerMetric(isCorrect)
      recordEvent('game', isCorrect ? 'answer-ok' : 'answer-no')
      if (isCorrect) {
        this.correctCount++
      } else {
        this.wrongCount++
      }

      const answeredAt = Date.now()
      this.answers.push({
        question: { ...question },
        questionId: question.id,
        userAnswer: userAnswer !== undefined ? userAnswer : null,
        isCorrect,
        timeSpent,
        timestamp: answeredAt
      })

      const lessonKey = parseQuestionLesson(question.id, question.tags, question.lesson)
      if (!this.questionStats[question.id]) {
        this.questionStats[question.id] = { count: 0, correct: 0, lastAnswered: null, lesson: lessonKey || '' }
      } else if (lessonKey) {
        this.questionStats[question.id].lesson = lessonKey
      }
      this.questionStats[question.id].count++
      if (isCorrect) {
        this.questionStats[question.id].correct++
        this.questionStats[question.id].lastCorrectAt = answeredAt
      } else {
        this.questionStats[question.id].lastWrongAt = answeredAt
      }
      this.questionStats[question.id].lastAnswered = answeredAt

      if (!isCorrect) {
        const existingIndex = this.wrongQuestions.findIndex(q => q.id === question.id)
        const lastUserAnswer = userAnswer !== undefined ? userAnswer : null
        const lastUserAnswerText = getQuestionUserAnswerText(question, lastUserAnswer)
        if (existingIndex >= 0) {
          const wrongQ = this.wrongQuestions[existingIndex]
          wrongQ.wrongCount = (wrongQ.wrongCount || 1) + 1
          wrongQ.lastWrongTime = answeredAt
          wrongQ.lastUserAnswer = lastUserAnswer
          wrongQ.lastUserAnswerText = lastUserAnswerText
          this.wrongQuestions.splice(existingIndex, 1)
          this.wrongQuestions.unshift(wrongQ)
        } else {
          this.wrongQuestions.unshift({
            ...question,
            wrongCount: 1,
            firstWrongTime: answeredAt,
            lastWrongTime: answeredAt,
            lastUserAnswer,
            lastUserAnswerText
          })
        }
        if (this.masteredQuestionIds.length) {
          this.masteredQuestionIds = this.masteredQuestionIds.filter(id => id !== question.id)
        }
        if (this.wrongReplayStreaks) delete this.wrongReplayStreaks[question.id]
      }

      // 小卷与关卡一致：答对也升档，答错退档
      const examReviewResult = applyReviewAnswer(
        this.reviewQueue, question, isCorrect, this.getTodayStr()
      )
      this.reviewQueue = examReviewResult.queue
      if (examReviewResult.graduated) {
        this.reviewGraduatedTotal += 1
        this.syncGraduatedWrong(question.id)
      }

      if (this.currentLevelId) this.saveLevelSession(false)
      this.saveToStorage()
    },

    // 错因出口：把单题直接放进复习队列并今天到期（不改变任何统计口径）
    pushReviewToday(question, todayStr) {
      if (!question || !question.id) return false
      const key = makeReviewKey(question)
      if (!key) return false
      const queue = normalizeReviewQueue(this.reviewQueue)
      const day = todayStr || this.getTodayStr()
      const prev = queue.items[key]
      queue.items[key] = {
        ...(prev || {}),
        q: question.id,
        b: 0,
        d: day,
        p: 0,
        t: Date.now(),
        g: 0,
        w: Math.max(1, Number(prev && prev.w) || 0),
        n: (prev && prev.n) || day,
        x: day,
        o: 0,
        vr: 0,
        f: 1,
        h: Array.isArray(prev && prev.h) ? prev.h : []
      }
      this.reviewQueue = queue
      this.saveToStorage()
      return true
    },

    // 限时小卷/错题重练结算：只落一条卷级汇总（日期、题数、正确数），不逐题写 answerHistory
    recordExamSummary(payload) {
      const p = payload || {}
      const total = Math.max(0, Number(p.total) || 0)
      if (!total) return null
      const entry = {
        id: Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 9),
        mode: p.mode === 'retry' ? 'retry' : 'exam',
        subject: typeof p.subject === 'string' ? p.subject : '',
        volume: typeof p.volume === 'string' ? p.volume : '',
        scope: typeof p.scope === 'string' ? p.scope : '',
        total,
        correct: Math.min(total, Math.max(0, Number(p.correct) || 0)),
        answered: Math.min(total, Math.max(0, Number(p.answered) || 0)),
        timeUsed: Math.max(0, Number(p.timeUsed) || 0),
        date: this.getTodayStr(),
        timestamp: Date.now()
      }
      this.examHistory.unshift(entry)
      if (this.examHistory.length > MAX_EXAM_HISTORY) {
        this.examHistory = this.examHistory.slice(0, MAX_EXAM_HISTORY)
      }
      // 按日统计：小卷/重练按实际作答计入当天题数，0 作答空卷不计（函数内部判定）
      recordDailyExam(this.dailyStats, {
        answered: entry.answered,
        correct: entry.correct,
        ts: entry.timestamp
      })
      this.saveToStorage()
      return entry
    },

    resetGame() {
      this.currentQuestionIndex = 0
      this.questions = []
      this.score = 0
      this.correctCount = 0
      this.wrongCount = 0
      this.combo = 0
      this.answers = []
      this.currentLevelId = null
      this.levelSessionKey = null
    },

    // ==================== 委托方法 ====================
    addExp(amount) {
      const userStore = useUserStore()
      return userStore.addExp(amount)
    },

    addCoins(amount) {
      const userStore = useUserStore()
      userStore.addCoins(amount)
    },

    // 当前等级起始经验（等级前缀总和）
    expAtCurrentLevel(level) {
      const userStore = useUserStore()
      return userStore.expForLevel(level)
    },

    // 升下一级所需经验
    expNeededForNextLevel(level) {
      const userStore = useUserStore()
      return userStore.expNeededForNextLevel(level)
    },

    // ==================== 闯关模式 ====================
    unlockLevel(levelId) {
      if (!this.unlockedLevels.includes(levelId)) {
        this.unlockedLevels.push(levelId)
        this.saveToStorage()
      }
    },

    updateLevelProgress(levelId, progress) {
      const existing = this.levelProgress[levelId] || {}
      this.levelProgress[levelId] = {
        ...existing,
        ...progress,
        lastPlayed: Date.now()
      }
      this.saveToStorage()
    },

    // mode：由调用方声明本局是普通关还是速通，只取自己那条中途账本，避免两种模式互相倒扣
    completeLevel(levelId, stars, score, correctCount, maxCombo, mode = 'level') {
      const runCorrect = Number(correctCount !== undefined ? correctCount : this.correctCount) || 0
      const runCombo = Number(maxCombo !== undefined ? maxCombo : this.maxCombo) || 0
      let cleanLevelId = levelId
      if (cleanLevelId.endsWith('-speed')) {
        cleanLevelId = cleanLevelId.replace('-speed', '')
      }

      const existing = this.levelProgress[cleanLevelId] || {}
      const wasCompleted = !!existing.completed
      const prevStars = Number(existing.stars) || 0
      const newStars = Math.max(prevStars, stars)
      const newBestScore = Math.max(existing.bestScore || 0, score)
      // 汇总口径统一为「历史最好」：score/correctCount/maxCombo 与 bestScore、stars 同向
      const newBestCorrect = Math.max(existing.correctCount || 0, runCorrect)
      const newBestCombo = Math.max(existing.maxCombo || 0, runCombo)
      // 通关标准：至少 1 星（正确率 ≥50%，与 calculateStars 一致）
      const passed = stars >= 1
      const firstClear = passed && !wasCompleted
      // 升星奖励每关只发一次：三档升星合计不超过一次首通口径，取消逐档重复计发。
      // 首通那一局本身按首通发，不算占升星额度；之后再升星的那一档发全额，后续升星按重打 20%
      const starRaised = passed && stars > prevStars
      const starBonusPaid = !!(this.levelStarBonus && this.levelStarBonus[cleanLevelId])
      const starImproved = starRaised && !firstClear && !starBonusPaid
      if (starImproved) {
        this.levelStarBonus[cleanLevelId] = true
      }

      // completedAt 只在首次通关时写入，重打不覆盖，周常以它作为首次通关时间
      const completedAt = existing.completedAt || (firstClear ? Date.now() : undefined)
      this.levelProgress[cleanLevelId] = {
        ...existing,
        stars: newStars,
        completed: wasCompleted || passed,
        bestScore: newBestScore,
        score: newBestScore,
        correctCount: newBestCorrect,
        maxCombo: newBestCombo,
        ...(completedAt ? { completedAt } : {})
      }

      // 重打旧关：把本局答题历史标记为非首次通关，周常答题/答对不再重复推进
      if (!getAnswerRecordPolicy(wasCompleted).weeklyEligible) {
        const runKeys = new Set((this.answers || []).map((a) => `${a.questionId}|${a.timestamp}`))
        this.answerHistory.forEach((h) => {
          if (runKeys.has(`${h.questionId}|${h.timestamp}`)) h.firstClear = false
        })
      }

      // 中途退出已按已答题先发过的奖励：结算只补差额，避免同一批题目发两次。
      // 按模式只取自己的账本键：普通关用 <关>，速通用 <关>-speed，互不倒扣。
      // 先于快照清理读取，快照删除后金额仍随本局结算口径传到结果页。
      const ledgerKey = mode === 'speed' ? cleanLevelId + '-speed' : cleanLevelId
      const paidMidway = this.takeMidwayReward([ledgerKey], false)

      // 结算奖励档位：首次通关或星级提升发全额，其余重打按 20%
      this.lastLevelReward = {
        // 一次结算的唯一标识：结果页按它记账，重进同一个结算页不会二次发奖
        id: 'lv-' + cleanLevelId + '-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        levelId: cleanLevelId,
        passed,
        firstClear,
        starImproved,
        stars: newStars,
        paidExp: paidMidway.exp,
        paidCoins: paidMidway.coins,
        at: Date.now()
      }

      // 本次结算后只清本模式的续答快照：普通关结算不再连带删掉同一关的速通快照，
      // 反之亦然（速通快照键带 -speed 后缀）。失败则下次从第 1 题重新开始
      if (mode === 'speed') {
        // 只清速通快照：同关普通模式的续答快照仍属于那一条进度，不能被速通结算删掉
        if (this.levelSessions[cleanLevelId + '-speed']) delete this.levelSessions[cleanLevelId + '-speed']
      } else {
        if (this.levelSessions[levelId]) delete this.levelSessions[levelId]
        if (this.levelSessions[cleanLevelId]) delete this.levelSessions[cleanLevelId]
      }

      // 未达标：不解锁任何关卡，直接保存并返回失败
      if (!passed) {
        this.saveToStorage()
        return false
      }

      // 自动解锁下一关
      let subjectId = 'history'
      let cleanId = cleanLevelId
      if (cleanId.startsWith('dao-')) {
        subjectId = 'morality'
        cleanId = cleanId.substring(4)
      } else if (cleanId.startsWith('geo-')) {
        subjectId = 'geography'
        cleanId = cleanId.substring(4)
      } else if (cleanId.startsWith('bio-')) {
        subjectId = 'biology'
        cleanId = cleanId.substring(4)
      } else if (cleanId.startsWith('chem-')) {
        subjectId = 'chemistry'
        cleanId = cleanId.substring(5)
      }
      let isLower = cleanId.startsWith('L')
      if (isLower) cleanId = cleanId.substring(1)
      const [chapter, level] = cleanId.split('-').map(Number)

      // 自动解锁下一关：跳过无题课（占位课不生成关卡），找到最近的下一关
      let nextChapterNum = chapter
      let nextLevelNum = level + 1
      if (level >= 3) {
        nextChapterNum = chapter + 1
        nextLevelNum = 1
      }
      let nextLevelId = buildLevelId(nextChapterNum, nextLevelNum, subjectId)
      let foundNext = true
      const hasRegistry = hasAvailableLevelIds()
      if (hasRegistry) {
        // 关卡登记表只覆盖地图当前加载的这一册，不能拿它判断「下一课是否有题」：
        // 册末最后一关的下一关在另一册，若按占位课跳过就永远解锁不了下一册第 1 关。
        // 同册内继续按登记表跳过无题课；一旦跨到另一册，就以课次配置为准直接解锁。
        const volumeOfChapter = (num) => {
          const config = getVolumeConfig(subjectId) || {}
          for (const key of Object.keys(config)) {
            const range = config[key] && config[key].chapterRange
            if (range && num >= range[0] && num <= range[1]) return key
          }
          return ''
        }
        const currentVolume = volumeOfChapter(chapter)
        foundNext = false
        let guard = 0
        while (guard < 80) {
          guard++
          if (isLevelAvailable(nextLevelId)) {
            foundNext = true
            break
          }
          const nextVolume = volumeOfChapter(nextChapterNum)
          if (nextVolume && nextVolume !== currentVolume) {
            foundNext = true
            break
          }
          if (nextLevelNum < 3) {
            nextLevelNum++
          } else {
            nextChapterNum++
            nextLevelNum = 1
          }
          nextLevelId = buildLevelId(nextChapterNum, nextLevelNum, subjectId)
        }
      }
      // 有登记表时只解锁真实存在的关卡；本册已无后续关卡则不再解锁占位课
      if (!hasRegistry) {
        this.unlockLevel(buildLevelId(chapter + 1, 1, subjectId))
      } else if (foundNext) {
        this.unlockLevel(nextLevelId)
      }
      // 解锁对应章节
      const chapterTag = buildChapterTag(chapter, subjectId)
      if (!this.unlockedChapters.includes(chapterTag)) {
        this.unlockedChapters.push(chapterTag)
      }
      // 跳课解锁时同步登记目标章节
      if (foundNext) {
        const nextTag = buildChapterTag(nextChapterNum, subjectId)
        if (!this.unlockedChapters.includes(nextTag)) {
          this.unlockedChapters.push(nextTag)
        }
      }

      this.saveToStorage()
      return true
    },

    // 挑战关只记录自身最佳星级，不写 levelProgress / completedChapters / unlockedLevels
    setChallengeStars(challengeKey, stars) {
      if (!challengeKey) return
      const previous = this.challengeStars[challengeKey] || 0
      // 升星奖励每关只发一次，与普通关同一口径
      const bonusKey = 'challenge:' + challengeKey
      const starBonusPaid = !!(this.levelStarBonus && this.levelStarBonus[bonusKey])
      const firstClear = stars > 0 && previous === 0
      const starImproved = stars > previous && !firstClear && !starBonusPaid
      if (starImproved) this.levelStarBonus[bonusKey] = true
      // 结果页据此发奖：首次通关或星级提升发全额，否则按 20%
      this.lastChallengeReward = {
        // 一次结算的唯一标识：挑战重打没有日帽，但同一个结算页不能被重复发奖
        id: 'ch-' + challengeKey + '-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        challengeKey,
        previous,
        stars,
        firstClear,
        starImproved
      }
      if (stars > previous) {
        this.challengeStars[challengeKey] = stars
        this.saveToStorage()
      }
    },

    // 首次阅读事件：写入已读集合并落盘，返回是否首次；老存档自动补空数组
    markEventRead(eventId) {
      if (!eventId || typeof eventId !== 'string') return false
      if (this.readEvents.includes(eventId)) return false
      this.readEvents.push(eventId)
      this.saveToStorage()
      return true
    },

    startLevel(levelId, questions) {
      this.currentLevelId = levelId
      // 续答快照只归 startLevel 开出的局（关卡/速通/挑战/小卷），随机与错因练习不写
      this.levelSessionKey = levelId
      // 普通关、速通（-speed）、挑战（challenge:...）共用同一套续答快照
      const session = this.levelSessions[levelId]
      const currentIds = (questions || []).map(q => (q && q.id) || null)
      // 续答必须逐项比对题目 id：题库换题后题量可能不变，只比题量会把答案错位到新题上
      // 老快照没有 questionIds，无法保证一致，一律重建本关
      const sessionIds = session && Array.isArray(session.questionIds) ? session.questionIds : null
      // 速通续答加时效：普通关通关不再清速通快照，超过 2 小时的半局不再恢复
      // （否则同一关普通通关后进速通会把很久之前的那半局翻出来）
      const isSpeedSession = String(levelId || '').endsWith('-speed')
      const sessionFresh = !isSpeedSession || !session || !session.updatedAt ||
        (Date.now() - Number(session.updatedAt) <= 2 * 60 * 60 * 1000)
      const restorable = !!(
        session &&
        sessionFresh &&
        Array.isArray(session.answers) &&
        sessionIds &&
        sessionIds.length === currentIds.length &&
        sessionIds.every((id, index) => id === currentIds[index])
      )

      this.questions = questions

      if (restorable) {
        // 续答：恢复已答记录、分数与连击，从下一道未答题继续。
        // answers 取副本，避免后续作答按引用改到落盘快照
        this.answers = session.answers.slice()
        this.score = session.score || 0
        this.correctCount = session.correctCount || 0
        this.wrongCount = session.wrongCount || 0
        this.combo = session.combo || 0
        this.maxCombo = session.maxCombo || 0
        this.currentQuestionIndex = Math.min(
          this.answers.length,
          Math.max(0, (questions || []).length - 1)
        )
      } else {
        // 无快照或题目数变化（题库更新）时，从第 1 题重新开始
        if (session) delete this.levelSessions[levelId]
        // 快照作废重建：上一局中途已发的奖励账本同生命周期清掉。
        // 否则新一局从第 1 题重打，结算会把上一局已付的中途奖励当成本局已付，实发被扣。
        this.takeMidwayReward([levelId], false)
        this.currentQuestionIndex = 0
        this.score = 0
        this.correctCount = 0
        this.wrongCount = 0
        this.combo = 0
        this.maxCombo = 0
        this.answers = []
      }
    },

    // 限时小卷：卷面与 startedAt 落快照；续做沿用首进时间，不重抽题
    startExamSession(levelId, questions, startedAt) {
      this.startLevel(levelId, questions)
      const session = this.levelSessions[levelId] || {}
      if (!session.startedAt) {
        session.startedAt = Number(startedAt) || Date.now()
      }
      this.levelSessions[levelId] = session
      this.saveLevelSession()
      return session.startedAt
    },

    // 保存当前关卡的续答快照；persist=false 时复用调用方随后的写盘。
    // 只认 startLevel 登记的关卡键：随机/错因练习没有该键，任何页面调用都不会写进关卡快照
    saveLevelSession(persist = true) {
      const sessionKey = this.levelSessionKey
      if (!sessionKey) return
      const prev = this.levelSessions[sessionKey]
      this.levelSessions[sessionKey] = {
        // 存副本：快照不能与运行中的 answers 共用数组，
        // 否则离开关卡后继续作答（如原地改 hash 切随机）会按引用改写快照
        answers: this.answers.slice(),
        score: this.score,
        correctCount: this.correctCount,
        wrongCount: this.wrongCount,
        combo: this.combo,
        maxCombo: this.maxCombo,
        currentIndex: this.currentQuestionIndex,
        totalQuestions: this.questions.length,
        questionIds: this.questions.map(q => (q && q.id) || null),
        ...(prev && prev.startedAt ? { startedAt: prev.startedAt } : {}),
        updatedAt: Date.now()
      }
      if (persist) this.saveToStorage()
    },

    clearLevelSession(levelId) {
      if (levelId && this.levelSessions[levelId]) {
        delete this.levelSessions[levelId]
        this.saveToStorage()
      }
    },

    // ==================== 速通剩余秒数（仅本地） ====================
    // 不并入 levelSessions：那里整层参与云同步，倒计时每秒/每 5 秒写一次会放大云写
    saveSpeedRemainingLocal(levelId, seconds) {
      if (!levelId) return
      try {
        uni.setStorageSync(SPEED_REMAIN_STORAGE_KEY, JSON.stringify({
          k: String(levelId),
          s: Math.max(0, Math.round(Number(seconds) || 0)),
          t: Date.now()
        }))
      } catch (error) {
        // 本地存储不可用时退化为整段时间开始，不阻断对局
      }
    },

    // 返回 null 表示没有可用记录（关级别不同/过期），0 表示确实剩余 0 秒
    readSpeedRemainingLocal(levelId) {
      if (!levelId) return null
      try {
        const raw = uni.getStorageSync(SPEED_REMAIN_STORAGE_KEY)
        if (!raw) return null
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
        if (!parsed || String(parsed.k) !== String(levelId)) return null
        if (!parsed.t || Date.now() - Number(parsed.t) > SPEED_REMAIN_TTL_MS) return null
        return Math.max(0, Number(parsed.s) || 0)
      } catch (error) {
        return null
      }
    },

    clearSpeedRemainingLocal(levelId) {
      try {
        const raw = uni.getStorageSync(SPEED_REMAIN_STORAGE_KEY)
        if (!raw) return
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
        if (!parsed || (levelId && String(parsed.k) !== String(levelId))) return
        uni.removeStorageSync(SPEED_REMAIN_STORAGE_KEY)
      } catch (error) {
        // 清理失败不影响主流程
      }
    },

    // ==================== 中途退出结算 ====================
    // 已发奖励按「本局累计应得」暂存在 levelSessions 的 reward: 键中（随现有合并逻辑同步），
    // 结算页只补差额。写入是覆盖而非累加，重复退出不会把同一批题目算两次。
    peekMidwayReward(runKey, dateKey = '') {
      if (!runKey) return { exp: 0, coins: 0 }
      const entry = this.levelSessions['reward:' + runKey]
      if (!entry) return { exp: 0, coins: 0 }
      if (dateKey && entry.date !== dateKey) return { exp: 0, coins: 0 }
      return { exp: Number(entry.exp) || 0, coins: Number(entry.coins) || 0 }
    },

    setMidwayReward(runKey, exp, coins, dateKey = '') {
      if (!runKey) return
      this.levelSessions['reward:' + runKey] = {
        exp: Math.max(0, Number(exp) || 0),
        coins: Math.max(0, Number(coins) || 0),
        ...(dateKey ? { date: dateKey } : {}),
        updatedAt: Date.now()
      }
      this.saveToStorage()
    },

    // 结算时取走并清账：支持同一关卡的不同快照键（普通 / 速通 / 带后缀）
    takeMidwayReward(keys, persist = true) {
      const list = Array.isArray(keys) ? keys : [keys]
      let exp = 0
      let coins = 0
      let changed = false
      list.filter(Boolean).forEach((key) => {
        const id = 'reward:' + key
        const entry = this.levelSessions[id]
        if (!entry) return
        exp += Number(entry.exp) || 0
        coins += Number(entry.coins) || 0
        delete this.levelSessions[id]
        changed = true
      })
      if (changed && persist) this.saveToStorage()
      return { exp, coins }
    },

    // 中途退出按已答题发奖：只发相对本局已发累计的差额，返回本次实际入账
    // repeatExp：非首通经验，受每日 1200 上限约束；账本记「实发」而非「应发」，避免上限截断后被结算页倒扣
    settleMidwayRun(mode, answered, correct, runKey = '', dateKey = '', expRate = 1, repeatExp = false) {
      const due = calcMidwayReward(mode, answered, correct, expRate)
      const paid = this.peekMidwayReward(runKey, dateKey)
      let gainExp = Math.max(0, due.exp - paid.exp)
      if (gainExp > 0 && repeatExp) gainExp = consumeDailyRepeatExp(gainExp)
      let gainCoins = Math.max(0, due.coins - paid.coins)
      // 重复/复习路径共用每日金币帽；首通、挑战、每日一题、限时小卷不计帽
      let repeatCap = null
      if (gainCoins > 0) {
        const firstClear = (mode === 'level' || mode === 'speed')
          ? !isReplayLevelRun(this.levelProgress, String(runKey).replace(/-speed$/, ''))
          : false
        if (isRepeatCoinRun(mode, { firstClear })) {
          const userStore = useUserStore()
          const res = consumeRepeatCoinsShared(
            gainCoins,
            dateKey || this.getTodayStr(),
            userStore.repeatCoinDaily,
            this.countAnsweredOn(dateKey || this.getTodayStr())
          )
          gainCoins = res.granted
          repeatCap = res
          // 仅同步展示用内存值，真实额度已落在共享键里
          if (res.next) userStore.repeatCoinDaily = res.next
        }
      }
      if (gainExp > 0) this.addExp(gainExp)
      if (gainCoins > 0) this.addCoins(gainCoins)
      if (runKey) this.setMidwayReward(runKey, paid.exp + gainExp, paid.coins + gainCoins, dateKey)
      return { exp: gainExp, coins: gainCoins, due, repeatCap }
    },

    // 每日一题跨天不结转：日期不符的旧记录直接丢弃
    takeDailyMidwayReward(dateKey) {
      const entry = this.levelSessions['reward:daily']
      if (!entry) return { exp: 0, coins: 0 }
      delete this.levelSessions['reward:daily']
      this.saveToStorage()
      if (entry.date !== dateKey) return { exp: 0, coins: 0 }
      return { exp: Number(entry.exp) || 0, coins: Number(entry.coins) || 0 }
    },

    saveLevelProgress() {
      if (this.levelSessionKey) {
        this.updateLevelProgress(this.levelSessionKey, {
          currentIndex: this.currentQuestionIndex
        })
      }
    },

    // 错题标记为已掌握：移出错题本并记录 id，之后答错会自动移出已掌握名单
    markQuestionMastered(questionId) {
      if (!questionId) return
      if (!this.masteredQuestionIds.includes(questionId)) {
        this.masteredQuestionIds.push(questionId)
      }
      const target = this.wrongQuestions.find(q => q && q.id === questionId) || null
      this.wrongQuestions = this.wrongQuestions.filter(q => q.id !== questionId)
      if (this.wrongReplayStreaks) delete this.wrongReplayStreaks[questionId]
      // 同步落到复习队列：标记已毕业，避免云端旧数据或下次复习把题拉回来
      this.reviewQueue = masterReviewQuestion(this.reviewQueue, questionId, target)
      this.saveToStorage()
    },

    // 手动清空错题本：整批记为已掌握，避免云同步/合并导入把旧错题又合并回来
    clearWrongQuestions() {
      if (!Array.isArray(this.wrongQuestions) || this.wrongQuestions.length === 0) return
      let queue = this.reviewQueue
      this.wrongQuestions.forEach(q => {
        if (!q || !q.id) return
        if (!this.masteredQuestionIds.includes(q.id)) {
          this.masteredQuestionIds.push(q.id)
        }
        queue = masterReviewQuestion(queue, q.id, q)
      })
      this.reviewQueue = queue
      this.wrongQuestions = []
      this.wrongReplayStreaks = {}
      this.saveToStorage()
    },

    // 按课次分组抽取错题，供独立重练；同一课次连续排列，单次最多 limit 题
    // scope 传 { subject, volume } 时按「学科 + 册 + 课」取题，和卡面归属判定同一口径；
    // 只按「第N课」标签取会把同课号的其他学科题一起带进来
    getWrongReplayQuestions(chapterTag = '', limit = WRONG_RETRY_LIMIT, scope = {}) {
      const cards = chapterTag
        ? getCardPool().filter(c =>
            (!scope.subject || c.subject === scope.subject) &&
            (!scope.volume || c.volume === scope.volume) &&
            buildChapterTag(c.chapter, c.subject) === chapterTag)
        : []
      const filtered = this.wrongQuestions.filter(q =>
        q && q.id && (!chapterTag || cards.some(c => questionBelongsToCard(c, q)))
      )
      const groups = new Map()
      const order = []
      filtered.forEach(q => {
        const key = (q.tags && q.tags[0]) || '其他'
        if (!groups.has(key)) {
          groups.set(key, [])
          order.push(key)
        }
        groups.get(key).push(q)
      })
      const grouped = order.flatMap(key => groups.get(key))
      return grouped.slice(0, limit).map(q => ({
        ...q,
        options: q.options || [],
        answer: q.type === 'judge' ? q.answer : (q.type === 'choice' ? q.answer : (q.answer || []))
      }))
    },

    // 独立错题重练：只累计连对展示；答对不算掌握（出队由原题 + 变式决定），答错计数归零。
    // 不写星级、不解锁关卡、不写关卡续答快照，也不改写已掌握标记。
    recordWrongReplayAnswer(isCorrect, timeSpent, question, userAnswer) {
      if (!question || !question.id) return
      // 同一题在同一次重练里只计一次：metrics（总答题/当日）、答题历史、周常必须同源同值
      const repeatedInRun = this.answers.some((a) => a && a.questionId === question.id)
      recordLessonAnswer(question.id, isCorrect, undefined, question.tags, question.lesson)
      if (!repeatedInRun) recordAnswerMetric(isCorrect)
      recordEvent('game', isCorrect ? 'answer-ok' : 'answer-no')
      // 错题重练同样算今日学习，避免答过题却解锁不了出游
      useUserStore().markStudyDay(this.getTodayStr())
      if (!this.wrongReplayStreaks || typeof this.wrongReplayStreaks !== 'object') {
        this.wrongReplayStreaks = {}
      }
      const previous = Number(this.wrongReplayStreaks[question.id] || 0)

      if (isCorrect) {
        const next = previous + 1
        // 快速纠错只记连对展示，不算掌握：出队必须由「原题 + 同类变式」在复习里完成
        this.wrongReplayStreaks[question.id] = next
        this.correctCount++
        this.combo++
        if (this.combo > this.maxCombo) this.maxCombo = this.combo
        this.score += calculateScore(this.combo, question.difficulty)
      } else {
        this.wrongReplayStreaks[question.id] = 0
        this.wrongCount++
        this.combo = 0
      }

      const answeredAt = Date.now()
      // 按日统计：同一次重练同一题只计一次；重练计入周常题数，重复作答只记学习日
      if (!repeatedInRun) {
        recordDailyAnswer(this.dailyStats, isCorrect, answeredAt)
      } else {
        recordDailyStudy(this.dailyStats, answeredAt)
      }
      // 同一次练习里同一题只记一次周常：本局已有同题作答时不再补答题历史
      this.answers.push({
        question: { ...question },
        questionId: question.id,
        userAnswer: userAnswer !== undefined ? userAnswer : null,
        isCorrect,
        timeSpent,
        timestamp: answeredAt
      })

      // 周常口径：个人页「错题重练」计入本周答题数与正确数（P1-3）；
      // 不写 examHistory，因此不计考试次数；不写 levelProgress，因此不计关卡与满星
      if (!repeatedInRun) {
        const lessonKey = parseQuestionLesson(question.id, question.tags, question.lesson)
        this.answerHistory.unshift({
          id: answeredAt.toString(36) + '-' + Math.random().toString(36).substr(2, 9),
          questionId: question.id,
          chapter: question.tags?.[0] || 'unknown',
          lesson: lessonKey || '',
          isCorrect,
          userAnswer: userAnswer !== undefined ? userAnswer : null,
          timeSpent,
          timestamp: answeredAt,
          firstClear: true
        })
        if (this.answerHistory.length > MAX_ANSWER_HISTORY) {
          this.answerHistory = this.answerHistory.slice(0, MAX_ANSWER_HISTORY)
        }
      }

      // 错题重练属于「当日原题快速纠错」：推进错次，但答对不算掌握、不推进间隔
      const retryReviewResult = applyReviewAnswer(
        this.reviewQueue, question, isCorrect, this.getTodayStr(), answeredAt, { kind: 'quick' }
      )
      this.reviewQueue = retryReviewResult.queue
      if (retryReviewResult.graduated) this.reviewGraduatedTotal += 1

      this.saveToStorage()
    },

    // 间隔复习 / 顽固强化作答：题目可能是同类变式，排程始终落在原错题上。
    // payload: { key, question, originalQuestion, kind, degraded, isCorrect, timeSpent, userAnswer }
    recordReviewAnswer(payload) {
      // 周常口径：间隔复习/顽固强化不纳入周常（不写 answerHistory/examHistory），维持既有行为
      const p = payload || {}
      const question = p.question
      if (!question || !question.id) return { graduated: false, state: null }
      const target = p.originalQuestion && p.originalQuestion.id ? p.originalQuestion : question
      const isCorrect = !!p.isCorrect
      const today = this.getTodayStr()
      const answeredAt = Date.now()
      // 每日复习额度只统计「每日复习」入口；错题本里的顽固强化是独立练习，不占额度
      if (p.countDaily !== false) {
        if (!this.reviewDaily || this.reviewDaily.date !== today) {
          this.reviewDaily = { date: today, count: 0 }
        }
        this.reviewDaily.count += 1
      }

      recordLessonAnswer(question.id, isCorrect, undefined, question.tags, question.lesson)
      recordAnswerMetric(isCorrect)
      recordEvent('game', isCorrect ? 'answer-ok' : 'answer-no')
      useUserStore().markStudyDay(today)
      // 按日统计补记学习日：间隔复习不计题数，但连续复习也要能推进「学习 N 天」
      recordDailyStudy(this.dailyStats, answeredAt)

      if (isCorrect) {
        this.correctCount++
        this.combo++
        if (this.combo > this.maxCombo) this.maxCombo = this.combo
        this.score += calculateScore(this.combo, question.difficulty)
      } else {
        this.wrongCount++
        this.combo = 0
      }

      this.answers.push({
        question: { ...question },
        questionId: question.id,
        userAnswer: p.userAnswer !== undefined ? p.userAnswer : null,
        isCorrect,
        timeSpent: p.timeSpent,
        timestamp: answeredAt
      })

      const lessonKey = parseQuestionLesson(question.id, question.tags, question.lesson)
      if (!this.questionStats[question.id]) {
        this.questionStats[question.id] = { count: 0, correct: 0, lastAnswered: null, lesson: lessonKey || '' }
      } else if (lessonKey) {
        this.questionStats[question.id].lesson = lessonKey
      }
      this.questionStats[question.id].count++
      if (isCorrect) {
        this.questionStats[question.id].correct++
        this.questionStats[question.id].lastCorrectAt = answeredAt
      } else {
        this.questionStats[question.id].lastWrongAt = answeredAt
      }
      this.questionStats[question.id].lastAnswered = answeredAt

      if (!isCorrect) {
        // 变式答错记在原题头上，错题本不因变式另开一条；
        // 只有答的是原题本身时才记录「当时选了什么」，避免把变式的选项贴到原题上
        const answerFromTarget = target.id === question.id
        const lastUserAnswer = answerFromTarget && p.userAnswer !== undefined ? p.userAnswer : null
        const lastUserAnswerText = answerFromTarget ? getQuestionUserAnswerText(question, lastUserAnswer) : ''
        const existingIndex = this.wrongQuestions.findIndex(q => q && q.id === target.id)
        if (existingIndex >= 0) {
          const wrongQ = this.wrongQuestions[existingIndex]
          wrongQ.wrongCount = (wrongQ.wrongCount || 1) + 1
          wrongQ.lastWrongTime = answeredAt
          if (answerFromTarget) {
            wrongQ.lastUserAnswer = lastUserAnswer
            wrongQ.lastUserAnswerText = lastUserAnswerText
          }
          this.wrongQuestions.splice(existingIndex, 1)
          this.wrongQuestions.unshift(wrongQ)
        } else {
          this.wrongQuestions.unshift({
            ...target,
            wrongCount: 1,
            firstWrongTime: answeredAt,
            lastWrongTime: answeredAt,
            ...(answerFromTarget ? { lastUserAnswer, lastUserAnswerText } : {})
          })
        }
        if (this.masteredQuestionIds.length) {
          this.masteredQuestionIds = this.masteredQuestionIds.filter(id => id !== target.id)
        }
        if (this.wrongReplayStreaks) delete this.wrongReplayStreaks[target.id]
      }

      const applied = applyReviewAnswer(
        this.reviewQueue, target, isCorrect, today, answeredAt, {
          kind: p.kind === 'variant' ? 'variant' : 'original',
          degraded: !!p.degraded,
          graduateOnMax: !!p.graduateOnMax,
          key: p.key || undefined
        }
      )
      this.reviewQueue = applied.queue
      if (applied.graduated) {
        this.reviewGraduatedTotal += 1
        this.syncGraduatedWrong(target.id)
      }
      this.saveToStorage()
      return { graduated: applied.graduated, state: applied.state }
    },

    // 复习队列毕业 → 同步移出旧错题本，避免两套名单不一致
    syncGraduatedWrong(questionId) {
      if (!questionId) return
      const index = this.wrongQuestions.findIndex(q => q && q.id === questionId)
      if (index < 0) return
      this.wrongQuestions.splice(index, 1)
      if (this.wrongReplayStreaks) delete this.wrongReplayStreaks[questionId]
      if (!this.masteredQuestionIds.includes(questionId)) {
        this.masteredQuestionIds.push(questionId)
      }
    },

    // 复习结算：沿用重复路径 20% 金币，并计入每日重复金币帽（固定 30）
    settleReviewRun(correctCount) {
      const userStore = useUserStore()
      const today = this.getTodayStr()
      const correct = Math.max(0, Number(correctCount) || 0)
      const requested = Math.round((5 + correct * 5) * REPLAY_COIN_RATE)
      const cap = consumeRepeatCoinsShared(requested, today, userStore.repeatCoinDaily, this.countAnsweredOn(today))
      if (cap.next) userStore.repeatCoinDaily = cap.next
      if (cap.granted > 0) this.addCoins(cap.granted)
      // used/cap 供结算文案判断「日帽到了」还是「本局额度到了」，避免把本局余额说成日上限
      return {
        requested,
        granted: cap.granted,
        remaining: cap.remaining,
        capped: cap.capped,
        used: Number((cap.next && cap.next.used) || 0),
        cap: cap.cap
      }
    },


    // 错题重练卷可出卷题池（只读）：错题本现存题在前，队列里「答错过且未出队」的题在后，按 id 去重。
    // 队列条目只存题目 id，题面由调用方按学科加载还原；这里只负责口径与排序。
    getRetryPoolIds() {
      const seen = new Set()
      const ids = []
      const wrongs = Array.isArray(this.wrongQuestions) ? this.wrongQuestions.slice() : []
      wrongs
        .sort((a, b) => (
          (Number(b.wrongCount) || 0) - (Number(a.wrongCount) || 0) ||
          (Number(b.lastWrongTime) || 0) - (Number(a.lastWrongTime) || 0)
        ))
        .forEach((q) => {
          if (!q || !q.id || seen.has(q.id)) return
          seen.add(q.id)
          ids.push(q.id)
        })
      const items = (this.reviewQueue && this.reviewQueue.items) || {}
      const stats = this.questionStats || {}
      Object.keys(items)
        .map((key) => ({ key, ...items[key] }))
        .filter((item) => !item.g && item.q && !seen.has(item.q))
        .filter((item) => {
          const stat = stats[item.q]
          return !!stat && Number(stat.correct) < Number(stat.count)
        })
        .sort((a, b) => {
          if (a.d && b.d && a.d !== b.d) return a.d < b.d ? -1 : 1
          return (Number(b.t) || 0) - (Number(a.t) || 0)
        })
        .forEach((item) => {
          if (seen.has(item.q)) return
          seen.add(item.q)
          ids.push(item.q)
        })
      return ids
    },

    // 错题重练卷作答：只推进错题卷自己的排程规则（applyRetryAnswer），
    // 与小卷 recordExamAnswer、关卡 answerQuestion、错题重练 recordWrongReplayAnswer 互不调用。
    // 口径：计今日学习日与累计答题数；不计周常、不发奖励、不写关卡快照。
    recordRetryAnswer(isCorrect, timeSpent, question, userAnswer) {
      if (!question || !question.id) return { graduated: false }
      recordLessonAnswer(question.id, isCorrect, undefined, question.tags, question.lesson)
      recordAnswerMetric(isCorrect)
      recordEvent('game', isCorrect ? 'answer-ok' : 'answer-no')
      const today = this.getTodayStr()
      useUserStore().recordAnswer(isCorrect, today)

      if (isCorrect) {
        this.correctCount++
        this.combo++
        if (this.combo > this.maxCombo) this.maxCombo = this.combo
      } else {
        this.wrongCount++
        this.combo = 0
      }

      const answeredAt = Date.now()
      this.answers.push({
        question: { ...question },
        questionId: question.id,
        userAnswer: userAnswer !== undefined ? userAnswer : null,
        isCorrect,
        timeSpent,
        timestamp: answeredAt
      })

      const retryLessonKey = parseQuestionLesson(question.id, question.tags)
      if (!this.questionStats[question.id]) {
        this.questionStats[question.id] = { count: 0, correct: 0, lastAnswered: null, lesson: retryLessonKey || '' }
      } else if (retryLessonKey) {
        this.questionStats[question.id].lesson = retryLessonKey
      }
      this.questionStats[question.id].count++
      if (isCorrect) {
        this.questionStats[question.id].correct++
        this.questionStats[question.id].lastCorrectAt = answeredAt
      } else {
        this.questionStats[question.id].lastWrongAt = answeredAt
      }
      this.questionStats[question.id].lastAnswered = answeredAt

      // 错题本连对计数与错题本页面同口径：答错清零并回本，答对累计到阈值移出
      if (!this.wrongReplayStreaks || typeof this.wrongReplayStreaks !== 'object') {
        this.wrongReplayStreaks = {}
      }
      const existingIndex = this.wrongQuestions.findIndex(q => q.id === question.id)
      if (!isCorrect) {
        const lastUserAnswer = userAnswer !== undefined ? userAnswer : null
        const lastUserAnswerText = getQuestionUserAnswerText(question, lastUserAnswer)
        if (existingIndex >= 0) {
          const wrongQ = this.wrongQuestions[existingIndex]
          wrongQ.wrongCount = (wrongQ.wrongCount || 1) + 1
          wrongQ.lastWrongTime = answeredAt
          wrongQ.lastUserAnswer = lastUserAnswer
          wrongQ.lastUserAnswerText = lastUserAnswerText
          this.wrongQuestions.splice(existingIndex, 1)
          this.wrongQuestions.unshift(wrongQ)
        } else {
          this.wrongQuestions.unshift({
            ...question,
            wrongCount: 1,
            firstWrongTime: answeredAt,
            lastWrongTime: answeredAt,
            lastUserAnswer,
            lastUserAnswerText
          })
        }
        if (this.masteredQuestionIds.length) {
          this.masteredQuestionIds = this.masteredQuestionIds.filter(id => id !== question.id)
        }
        delete this.wrongReplayStreaks[question.id]
      } else if (existingIndex >= 0) {
        const next = Number(this.wrongReplayStreaks[question.id] || 0) + 1
        const wrongQ = this.wrongQuestions[existingIndex]
        wrongQ.lastCorrectTime = answeredAt
        this.wrongReplayStreaks[question.id] = next
      }

      const applied = applyRetryAnswer(this.reviewQueue, question, isCorrect, today)
      this.reviewQueue = applied.queue
      this.saveToStorage()
      return { graduated: applied.graduated }
    },

    // 每日一题：只更新本次会话内计数与日级答题数，不写错题本、不计入用户总答题数
    recordDailyAnswer(isCorrect, timeSpent, question, userAnswer) {
      if (!question) return
      recordLessonAnswer(question.id, isCorrect, undefined, question.tags, question.lesson)
      recordAnswerMetric(isCorrect)
      if (isCorrect) {
        this.correctCount++
        this.combo++
        if (this.combo > this.maxCombo) this.maxCombo = this.combo
        this.score += calculateScore(this.combo, question.difficulty)
      } else {
        this.wrongCount++
        this.combo = 0
      }
      this.answers.push({
        question: { ...question },
        questionId: question.id,
        userAnswer: userAnswer !== undefined ? userAnswer : null,
        isCorrect,
        timeSpent,
        timestamp: Date.now()
      })
    },

    // 每日冲刺赛：按册合并个人最佳，再同步写回内存与存档。
    // 只写 dataManager 而不更新内存时，后续任意一次 saveToStorage 会把旧值覆盖回去。
    updateSprintBest(volumeKey, result) {
      const saved = dataManager.loadGame() || {}
      const map = normalizeSprintBestByVolume(saved.sprintBestByVolume)
      const key = typeof volumeKey === 'string' ? volumeKey : ''
      const prev = normalizeSprintBest(map[key])
      const next = mergeSprintBest(prev, result)
      this.sprintBestByVolume = { ...map, [key]: next }
      // 全局最佳同步更新，供成就进度读取；旧值不迁移到任何一册
      this.sprintBest = mergeSprintBest(this.sprintBest, result)
      this.saveToStorage()
      return {
        prev,
        next,
        changed: next.bestCorrect !== prev.bestCorrect ||
          next.bestCombo !== prev.bestCombo ||
          next.bestTime !== prev.bestTime
      }
    },

    // 本册纪录金币：每天最多一次；跨端同一天按日期 OR 合并
    claimSprintCoin(dateKey) {
      const today = typeof dateKey === 'string' && dateKey ? dateKey : this.getTodayStr()
      if (this.sprintCoinDate === today) return false
      this.sprintCoinDate = today
      this.saveToStorage()
      return true
    },

    // 每日冲刺赛作答：只留错题本与用户累计答题/学习日，不写复习队列与答题历史
    recordSprintAnswer(isCorrect, question) {
      // 周常口径：每日冲刺赛不纳入周常（不写 answerHistory/examHistory），只推进学习日与冲刺成绩
      // 冲刺赛单独完成也计入今日学习（出游门槛、学习天数、心情回补都看这个日键）。
      // 正常答题交给 recordAnswer 一并推进（它内部已处理学习日），不再先 markStudyDay，
      // 否则每题会整层写两次用户存档；只有题目对象异常时才单独补记学习日
      const userStore = useUserStore()
      if (!question || !question.id) {
        userStore.markStudyDay(this.getTodayStr())
        return
      }
      // 按日统计补记学习日：冲刺赛不计题数，但当天确有作答
      recordDailyStudy(this.dailyStats, Date.now())
      if (!isCorrect) {
        const existingIndex = this.wrongQuestions.findIndex(q => q.id === question.id)
        if (existingIndex >= 0) {
          const wrongQ = this.wrongQuestions[existingIndex]
          wrongQ.wrongCount = (wrongQ.wrongCount || 1) + 1
          wrongQ.lastWrongTime = Date.now()
          this.wrongQuestions.splice(existingIndex, 1)
          this.wrongQuestions.unshift(wrongQ)
        } else {
          this.wrongQuestions.unshift({
            ...question,
            wrongCount: 1,
            firstWrongTime: Date.now(),
            lastWrongTime: Date.now()
          })
        }
        if (this.masteredQuestionIds.length) {
          this.masteredQuestionIds = this.masteredQuestionIds.filter(id => id !== question.id)
        }
        if (this.wrongReplayStreaks) delete this.wrongReplayStreaks[question.id]
      }
      // 冲刺赛答对顺带回补心情：并进 recordAnswer 的同一次整层写入，不再单独开事务
      userStore.recordAnswer(isCorrect, this.getTodayStr(), isCorrect)
      this.saveToStorage()
    },

    // ==================== 周常 ====================

    // 跨周判定：进入更晚一周清空领取；时钟回拨只把周键夹回当前周、保留已领水印，
    // 展示按当前周进度、额度仍按已领封顶；归一结果立即落盘，不等云合并再夹紧
    refreshWeekly() {
      const decision = resolveWeeklyReset(this.weeklyKey, getWeekKey())
      if (decision.key === this.weeklyKey && !decision.reset) return false
      if (decision.reset) this.weeklyClaimed = []
      this.weeklyKey = decision.key
      this.saveToStorage()
      return true
    },

    async claimWeeklyTask(taskId) {
      this.refreshWeekly()
      const task = WEEKLY_TASKS.find((t) => t.id === taskId)
      if (!task) return false
      const key = getWeekKey()
      // 周键未对齐（老存档未初始化）：不发放；回拨已在 refreshWeekly/载入时归一到当前周
      if (!this.weeklyKey || key !== this.weeklyKey) return false
      // 双标签/另一标签刚领取：以落盘账本为准再判一次，避免各自按旧内存算出可领额度。
      // 落盘周键晚于当前周（时钟前拨后回拨）时先把已领条目迁到当前周（同周取并集），
      // 再统一按当前周判 includes 与 300 额度，保证同一真实周的已领总额不超过 300
      try {
        const saved = dataManager.loadGame()
        const savedKey = saved && typeof saved.weeklyKey === 'string' ? saved.weeklyKey : ''
        if (saved && savedKey && savedKey >= key && Array.isArray(saved.weeklyClaimed)) {
          const latest = Array.from(new Set([...this.weeklyClaimed, ...saved.weeklyClaimed]))
          // 键不同也要写回：本地不得残留未来周键
          if (latest.length !== this.weeklyClaimed.length || savedKey !== key) {
            this.weeklyClaimed = latest
            this.weeklyKey = key
            this.saveToStorage()
          }
        }
      } catch (e) {
        // 落盘读取失败时沿用内存账本，不阻断领取
      }
      if (this.weeklyClaimed.includes(taskId)) return 'already-claimed'
      // 长期护栏：本周已领（含旧版 legacy 折算，唯一 id）加本条不得超过 300，
      // 换版当周旧 4 条与未来再扩容都靠这条兜住，不依赖发放侧自觉
      if (Math.min(WEEKLY_TOTAL_COINS, sumWeeklyClaimedCoins(this.weeklyClaimed)) + task.reward > WEEKLY_TOTAL_COINS) return 'cap'
      // 以领取当下的真实进度为准，避免跨周后页面还挂着上周的 done 状态
      const stats = getWeeklyStats(this)
      if ((Number(stats[task.stat]) || 0) < task.target) return 'not-done'
      // 两个标签同时点领取时，只有抢到账本的一侧发币。
      // 账本已付过：视为本周已发放，补记已领并计入额度，页面按钮直接变「已领取」
      const grantId = `weekly:${key}:${taskId}`
      if (!(await claimGrant(grantId))) {
        if (isGrantPaid(grantId)) {
          if (!this.weeklyClaimed.includes(taskId)) {
            this.weeklyClaimed.push(taskId)
            this.saveToStorage()
          }
          return 'recorded'
        }
        return false
      }
      this.weeklyClaimed.push(taskId)
      try {
        useUserStore().addCoins(task.reward)
        this.saveToStorage()
      } catch (e) {
        // 入账失败：撤销账本与领取标记，避免同一任务被永久判为已领、金币却没到账
        releaseGrant(grantId)
        this.weeklyClaimed = this.weeklyClaimed.filter(id => id !== taskId)
        console.error('[Weekly] 奖励入账失败:', e)
        return false
      }
      return true
    },

    // ==================== 每日一题 ====================

    // 冷启动补发：答完最后一题后进程被杀，基础奖励不依赖结果页
    async flushPendingDailyReward() {
      const pending = readPendingDailySettlement()
      if (!pending) return false
      // 待结算记录按账号隔离：换号后不把上一账号的奖励发到当前账号
      const currentUser = useUserStore().userId
      if (pending.userId && currentUser && pending.userId !== currentUser) return false
      const id = `dailyquiz:${pending.date}`
      // 结果页已经发过：只清待结算记录
      if (!(await claimGrant(id))) {
        if (isGrantPaid(id)) {
          clearPendingDailySettlement(pending.date)
          return false
        }
        // 占位很新：另一个标签正在发这一份，保留记录等它入账（或下次启动接手）。
        // 年龄为负（系统时间回拨、占位在未来）按死占位处理，否则会永远让路
        const age = grantAge(id)
        if (age >= 0 && age < 60000) return false
        // 死占位（上次抢占后崩在入账前）：先用新 token 覆盖占位并回读，
        // 抢到才能接手补发；否则两个标签会各自把这一份奖励发一遍
        if (!(await takeOverGrant(id))) return false
      }
      const total = Math.max(0, Number(pending.total) || 0)
      const correct = Math.max(0, Math.min(total, Number(pending.correct) || 0))
      // 中途退出时已按已答题先发过一部分，这里只补差额：同一次结算不能在补发时再算一遍全款
      const paid = this.takeDailyMidwayReward(pending.date)
      const dueExp = total * DAILY_PER_QUESTION_EXP + correct * DAILY_PER_CORRECT_EXP
      const dueCoins = total * DAILY_PER_QUESTION_COINS + correct * DAILY_PER_CORRECT_COINS
      const exp = Math.max(0, dueExp - (Number(paid.exp) || 0))
      const coins = Math.max(0, dueCoins - (Number(paid.coins) || 0))
      try {
        if (exp > 0) this.addExp(exp)
        if (coins > 0) this.addCoins(coins)
      } catch (e) {
        // 入账失败：撤销账本，保留待结算记录，下次启动再补
        releaseGrant(id)
        console.error('[Daily] 补发奖励入账失败:', e)
        return false
      }
      // 与结果页同口径补签到；只补当天题集，避免把昨天的完成算成今天签到。
      // 题池不足 10 题时按当日题集实际题量判定，否则连签天数与 3/7/14 天金币会分叉
      const dailySet = getDailyQuizState(pending.date)
      const dailyNeed = dailySet.questionIds && dailySet.questionIds.length
        ? Math.min(DAILY_QUIZ_TOTAL, dailySet.questionIds.length)
        : DAILY_QUIZ_TOTAL
      if (total >= dailyNeed && pending.date === getLocalDateKey()) this.checkInToday()
      // 先记入账再清待结算记录：两步之间被杀时，下次启动按账本已发直接清掉，不会补第二笔
      markGrantPaid(id)
      clearPendingDailySettlement(pending.date)
      return true
    },

    // ==================== 持久化 ====================
    saveToStorage() {
      // 按日统计随每次写盘做 30 天滚动裁剪；本地保留所有账号的桶（退出登录不删学习数据），
      // 只在上传云端前用 filterAccountBuckets 过滤，避免把别的账号写进当前账号云端
      pruneDailyStats(this.dailyStats)
      dataManager.saveGame({
        // 本局答题与奖励档位：跳结果页前被杀时，结算页重启后仍能按同一份数据补发
        answers: this.answers,
        lastLevelReward: this.lastLevelReward,
        lastChallengeReward: this.lastChallengeReward,
        levelStarBonus: this.levelStarBonus,
        achievements: this.achievements,
        achievementRewardPaid: this.achievementRewardPaid,
        achievementItemRewardPaid: this.achievementItemRewardPaid,
        achievementRewardVersion: this.achievementRewardVersion,
        reviewGraduatedTotal: this.reviewGraduatedTotal,
        perfectRounds: this.perfectRounds,
        completedChapters: this.completedChapters,
        streakDays: this.streakDays,
        lastCheckInDate: this.lastCheckInDate,
        checkInDates: this.checkInDates,
        wrongPracticeCorrect: this.wrongPracticeCorrect,
        perfectAccuracyRounds: this.perfectAccuracyRounds,
        fastRounds: this.fastRounds,
        unlockedLevels: this.unlockedLevels,
        unlockedChapters: this.unlockedChapters,
        levelProgress: this.levelProgress,
        levelSessions: this.levelSessions,
        answerHistory: this.answerHistory,
        questionStats: this.questionStats,
        wrongQuestions: this.wrongQuestions,
        wrongReplayStreaks: this.wrongReplayStreaks,
        challengeStars: this.challengeStars,
        readEvents: this.readEvents,
        masteredQuestionIds: this.masteredQuestionIds,
        bookStudyRecords: this.bookStudyRecords,
        mistakeRecords: this.mistakeRecords,
        bookCheckInDates: this.bookCheckInDates,
        bookStreakDays: this.bookStreakDays,
        bookLastCheckInDate: this.bookLastCheckInDate,
        bookPlans: this.bookPlans,
        bookStudySession: this.bookStudySession,
        sprintBest: this.sprintBest,
        sprintBestByVolume: this.sprintBestByVolume,
        sprintCoinDate: this.sprintCoinDate,
        weeklyKey: this.weeklyKey,
        weeklyClaimed: this.weeklyClaimed,
        dailyStats: this.dailyStats,
        reviewQueue: this.reviewQueue,
        reviewDaily: this.reviewDaily,
        examHistory: this.examHistory
      })
    },

    loadFromStorage() {
      const saved = dataManager.loadGame()
      // 老存档缺字段时补默认值；已掌握题目不再回填到错题本
      const savedMasteredIds = migrateQuestionIdList(saved.masteredQuestionIds)
      const safeData = {
        answers: Array.isArray(saved.answers) ? saved.answers.filter(a => !!a) : [],
        lastLevelReward: (saved.lastLevelReward && typeof saved.lastLevelReward === 'object') ? saved.lastLevelReward : null,
        lastChallengeReward: (saved.lastChallengeReward && typeof saved.lastChallengeReward === 'object') ? saved.lastChallengeReward : null,
        levelStarBonus: migrateLegacyStarBonus(saved.levelStarBonus),
        achievements: saved.achievements || [],
        achievementRewardPaid: Array.isArray(saved.achievementRewardPaid)
          ? saved.achievementRewardPaid.filter(id => typeof id === 'string')
          : (Array.isArray(saved.achievements) ? saved.achievements.filter(id => typeof id === 'string') : []),
        achievementItemRewardPaid: Array.isArray(saved.achievementItemRewardPaid)
          ? saved.achievementItemRewardPaid.filter(id => typeof id === 'string' && id.includes(':'))
          : [],
        achievementRewardVersion: detectAchievementRewardVersion(saved),
        perfectRounds: saved.perfectRounds || 0,
        completedChapters: saved.completedChapters || [],
        streakDays: saved.streakDays || 0,
        lastCheckInDate: saved.lastCheckInDate || null,
        checkInDates: saved.checkInDates || [],
        wrongPracticeCorrect: saved.wrongPracticeCorrect || 0,
        perfectAccuracyRounds: saved.perfectAccuracyRounds || 0,
        fastRounds: saved.fastRounds || 0,
        unlockedLevels: mergeUnlockedLevels(saved.unlockedLevels),
        unlockedChapters: saved.unlockedChapters || [],
        levelProgress: migrateLegacyLevelProgress(saved.levelProgress),
        levelSessions: migrateLegacyLevelSessions(saved.levelSessions),
        answerHistory: saved.answerHistory || [],
        questionStats: migrateQuestionStatMap(saved.questionStats),
        wrongQuestions: normalizeWrongQuestions(saved.wrongQuestions),
        wrongReplayStreaks: migrateQuestionStreakMap(saved.wrongReplayStreaks),
        challengeStars: (saved.challengeStars && typeof saved.challengeStars === 'object') ? saved.challengeStars : {},
        readEvents: Array.isArray(saved.readEvents) ? saved.readEvents.filter(id => typeof id === 'string') : [],
        masteredQuestionIds: savedMasteredIds,
        bookStudyRecords: saved.bookStudyRecords || [],
        mistakeRecords: saved.mistakeRecords || [],
        bookCheckInDates: saved.bookCheckInDates || [],
        bookStreakDays: saved.bookStreakDays || 0,
        bookLastCheckInDate: saved.bookLastCheckInDate || null,
        bookPlans: saved.bookPlans || {},
        bookStudySession: saved.bookStudySession || {},
        sprintBest: normalizeSprintBest(saved.sprintBest),
        sprintBestByVolume: normalizeSprintBestByVolume(saved.sprintBestByVolume),
        sprintCoinDate: normalizeSprintCoinDate(saved.sprintCoinDate),
        // 周常：与 state() 保持同一字段集；周键归一交给 refreshWeekly，回灌后由它落盘
        weeklyKey: typeof saved.weeklyKey === 'string' ? saved.weeklyKey : '',
        weeklyClaimed: Array.isArray(saved.weeklyClaimed) ? saved.weeklyClaimed.slice() : [],
        dailyStats: loadDailyStats(saved),
        reviewQueue: seedWrongEntries(
          normalizeReviewQueue(saved.reviewQueue),
          normalizeWrongQuestions(saved.wrongQuestions),
          getLocalDateKey()
        ),
        reviewDaily: normalizeReviewDaily(saved.reviewDaily, getLocalDateKey()),
        reviewGraduatedTotal: Number(saved.reviewGraduatedTotal) > 0
          ? Number(saved.reviewGraduatedTotal)
          : countReviewGraduates(saved.reviewQueue),
        examHistory: Array.isArray(saved.examHistory)
          ? saved.examHistory.filter(e => e && typeof e === 'object').slice(0, MAX_EXAM_HISTORY)
          : []
      }
      // 直接赋值而不是 $patch：换账号后 levelProgress / challengeStars 等对象字段
      // 必须被整体替换，$patch 的深合并会把上一账号的键留在空对象里
      Object.assign(this, safeData)
    }
  }
})
