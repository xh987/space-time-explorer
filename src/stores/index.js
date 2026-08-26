/**
 * Game Store - APP端游戏数据存储
 * 使用 dataManager 分层存储，支持数据版本管理和迁移
 */

import { defineStore } from 'pinia'
import { dataManager } from '../utils/dataManager'
import { useUserStore } from './user'
import { useSettingsStore } from './settings'
import { MAX_ANSWER_HISTORY } from '../utils/constants'
import { calculateScore } from '../utils/scoreUtils'
import { buildLevelId } from '../utils/levelUtils'

export const useGameStore = defineStore('game', {
  state: () => {
    const saved = dataManager.loadGame()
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
      answers: [],
      currentLevelId: null,

      // 持久化数据
      achievements: saved.achievements || [],
      perfectRounds: saved.perfectRounds || 0,
      completedChapters: saved.completedChapters || [],
      streakDays: saved.streakDays || 0,
      lastCheckInDate: saved.lastCheckInDate || null,
      checkInDates: saved.checkInDates || [],
      wrongPracticeCorrect: saved.wrongPracticeCorrect || 0,
      perfectAccuracyRounds: saved.perfectAccuracyRounds || 0,
      fastRounds: saved.fastRounds || 0,
      unlockedLevels: Array.isArray(saved.unlockedLevels)
        ? saved.unlockedLevels
        : ['1-1', 'L21-1', '41-1', 'L61-1', 'dao-1-1', 'dao-L14-1', 'geo-1-1', 'geo-L21-1', 'geo-41-1', 'geo-L61-1'],
      unlockedChapters: saved.unlockedChapters || [],
      levelProgress: saved.levelProgress || {},
      answerHistory: saved.answerHistory || [],
      questionStats: saved.questionStats || {},
      wrongQuestions: saved.wrongQuestions || [],

      // 词书学习数据
      bookStudyRecords: saved.bookStudyRecords || [],
      mistakeRecords: saved.mistakeRecords || [],
      bookCheckInDates: saved.bookCheckInDates || [],
      bookStreakDays: saved.bookStreakDays || 0,
      bookLastCheckInDate: saved.bookLastCheckInDate || null,
      bookPlans: saved.bookPlans || {},
      bookStudySession: saved.bookStudySession || {},

      // 调试模式
      isDebugMode: saved.isDebugMode || false,
      debugDateOffset: saved.debugDateOffset || 0
    }
  },

  getters: {
    currentQuestion: (state) => state.questions[state.currentQuestionIndex] || null,

    progress: (state) => {
      if (state.questions.length === 0) return 0
      return Math.round((state.currentQuestionIndex / state.questions.length) * 100)
    },

    // 兼容 getter
    user: () => {
      const userStore = useUserStore()
      return userStore.user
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
      return function() {
        if (this.isDebugMode) {
          const d = new Date()
          d.setDate(d.getDate() + this.debugDateOffset)
          return d.toISOString().split('T')[0]
        }
        return new Date().toISOString().split('T')[0]
      }
    }
  },

  actions: {
    // ==================== 调试模式 ====================
    enterDebugMode() {
      this.isDebugMode = true
      this.debugDateOffset = 0
      this.saveToStorage()
    },

    exitDebugMode() {
      this.isDebugMode = false
      this.debugDateOffset = 0
      this.saveToStorage()
    },

    advanceDebugDays(days) {
      if (!this.isDebugMode) return
      this.debugDateOffset += days
      this.saveToStorage()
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
      if (difficulty !== null) {
        this.currentDifficulty = difficulty
      }
    },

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

    answerQuestion(isCorrect, timeSpent, question, userAnswer) {
      if (!question) {
        console.warn('answerQuestion: question is null, skipping')
        return
      }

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
        }
      }

      // 答对了，如果是错题本中的题，降低权重
      if (isCorrect && question) {
        const existingIndex = this.wrongQuestions.findIndex(q => q.id === question.id)
        if (existingIndex >= 0) {
          const wrongQ = this.wrongQuestions[existingIndex]
          wrongQ.wrongCount = Math.max(0, (wrongQ.wrongCount || 1) - 1)
          wrongQ.lastCorrectTime = Date.now()
          if (wrongQ.wrongCount === 0) {
            this.wrongQuestions.splice(existingIndex, 1)
          }
        }
      }

      // 保存答题记录
      this.answers.push({
        question: question ? { ...question } : null,
        questionId: question ? question.id : null,
        userAnswer: userAnswer !== undefined ? userAnswer : null,
        isCorrect,
        timeSpent,
        timestamp: Date.now()
      })

      // 添加到答题历史
      const historyEntry = {
        id: Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 9),
        questionId: question.id,
        chapter: question.tags?.[0] || 'unknown',
        isCorrect,
        userAnswer: userAnswer !== undefined ? userAnswer : null,
        timeSpent,
        timestamp: Date.now()
      }
      this.answerHistory.unshift(historyEntry)
      if (this.answerHistory.length > MAX_ANSWER_HISTORY) {
        this.answerHistory = this.answerHistory.slice(0, MAX_ANSWER_HISTORY)
      }

      // 更新题目统计
      if (!this.questionStats[question.id]) {
        this.questionStats[question.id] = { count: 0, correct: 0, lastAnswered: null }
      }
      this.questionStats[question.id].count++
      if (isCorrect) {
        this.questionStats[question.id].correct++
      }
      this.questionStats[question.id].lastAnswered = Date.now()

      // 记录到用户统计
      const userStore = useUserStore()
      userStore.recordAnswer(isCorrect)

      this.saveToStorage()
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

    completeLevel(levelId, stars, score) {
      let cleanLevelId = levelId
      if (cleanLevelId.endsWith('-speed')) {
        cleanLevelId = cleanLevelId.replace('-speed', '')
      }

      const existing = this.levelProgress[cleanLevelId] || {}
      const newStars = Math.max(existing.stars || 0, stars)
      const newBestScore = Math.max(existing.bestScore || 0, score)

      this.levelProgress[cleanLevelId] = {
        ...existing,
        stars: newStars,
        completed: true,
        bestScore: newBestScore,
        completedAt: Date.now()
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
      }
      let isLower = cleanId.startsWith('L')
      if (isLower) cleanId = cleanId.substring(1)
      const [chapter, level] = cleanId.split('-').map(Number)

      if (level < 3) {
        this.unlockLevel(buildLevelId(chapter, level + 1, subjectId))
      } else {
        this.unlockLevel(buildLevelId(chapter + 1, 1, subjectId))
      }

      // 解锁对应章节
      const chapterTag = `第${chapter}课`
      if (!this.unlockedChapters.includes(chapterTag)) {
        this.unlockedChapters.push(chapterTag)
      }

      this.saveToStorage()
    },

    startLevel(levelId, questions) {
      this.currentLevelId = levelId
      const progress = this.levelProgress[levelId]
      const startIndex = progress?.currentIndex || 0
      this.questions = questions
      this.currentQuestionIndex = startIndex
      this.score = 0
      this.correctCount = 0
      this.wrongCount = 0
      this.combo = 0
      this.answers = []
    },

    saveLevelProgress() {
      if (this.currentLevelId) {
        this.updateLevelProgress(this.currentLevelId, {
          currentIndex: this.currentQuestionIndex
        })
      }
    },

    // ==================== 持久化 ====================
    saveToStorage() {
      dataManager.saveGame({
        achievements: this.achievements,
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
        answerHistory: this.answerHistory,
        questionStats: this.questionStats,
        wrongQuestions: this.wrongQuestions,
        bookStudyRecords: this.bookStudyRecords,
        mistakeRecords: this.mistakeRecords,
        bookCheckInDates: this.bookCheckInDates,
        bookStreakDays: this.bookStreakDays,
        bookLastCheckInDate: this.bookLastCheckInDate,
        bookPlans: this.bookPlans,
        bookStudySession: this.bookStudySession,
        isDebugMode: this.isDebugMode,
        debugDateOffset: this.debugDateOffset
      })
    },

    loadFromStorage() {
      const saved = dataManager.loadGame()
      const safeData = {
        achievements: saved.achievements || [],
        perfectRounds: saved.perfectRounds || 0,
        completedChapters: saved.completedChapters || [],
        streakDays: saved.streakDays || 0,
        lastCheckInDate: saved.lastCheckInDate || null,
        checkInDates: saved.checkInDates || [],
        wrongPracticeCorrect: saved.wrongPracticeCorrect || 0,
        perfectAccuracyRounds: saved.perfectAccuracyRounds || 0,
        fastRounds: saved.fastRounds || 0,
        unlockedLevels: Array.isArray(saved.unlockedLevels)
          ? saved.unlockedLevels
          : ['1-1', 'L21-1', '41-1', 'L61-1', 'dao-1-1', 'dao-L14-1', 'geo-1-1', 'geo-L21-1', 'geo-41-1', 'geo-L61-1'],
        unlockedChapters: saved.unlockedChapters || [],
        levelProgress: saved.levelProgress || {},
        answerHistory: saved.answerHistory || [],
        questionStats: saved.questionStats || {},
        wrongQuestions: saved.wrongQuestions || [],
        bookStudyRecords: saved.bookStudyRecords || [],
        mistakeRecords: saved.mistakeRecords || [],
        bookCheckInDates: saved.bookCheckInDates || [],
        bookStreakDays: saved.bookStreakDays || 0,
        bookLastCheckInDate: saved.bookLastCheckInDate || null,
        bookPlans: saved.bookPlans || {},
        bookStudySession: saved.bookStudySession || {},
        isDebugMode: saved.isDebugMode || false,
        debugDateOffset: saved.debugDateOffset || 0
      }
      this.$patch(safeData)
    }
  }
})
