import { defineStore } from 'pinia'

// 获取微信小程序原生 API，绕过 uni-app 编译器的全局对象重写
// uni-app 编译时会将 wx/uni 等全局变量替换为模块引用（如 e.wx$1），
// 这些模块引用在运行时可能为 undefined，导致存储失败。
// 使用 globalThis 可靠地获取原生 wx 对象。
function getWx() {
  try {
    // eslint-disable-next-line no-undef
    if (typeof wx !== 'undefined') return wx
  } catch (_) {}
  try {
    if (typeof globalThis !== 'undefined' && globalThis.wx) return globalThis.wx
  } catch (_) {}
  return null
}

const storage = {
  getItem(key) {
    try {
      const wxApi = getWx()
      if (wxApi && wxApi.getStorageSync) {
        const value = wxApi.getStorageSync(key)
        return value !== '' && value !== undefined ? value : null
      }
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(key)
      }
      return null
    } catch (e) {
      console.warn('[Storage] getItem failed:', key, e)
      return null
    }
  },
  setItem(key, value) {
    try {
      const wxApi = getWx()
      if (wxApi && wxApi.setStorageSync) {
        wxApi.setStorageSync(key, value)
      } else if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value)
      }
    } catch (e) {
      console.warn('[Storage] setItem failed:', key, e)
    }
  },
  removeItem(key) {
    try {
      const wxApi = getWx()
      if (wxApi && wxApi.removeStorageSync) {
        wxApi.removeStorageSync(key)
      } else if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key)
      }
    } catch (e) {
      console.warn('[Storage] removeItem failed:', key, e)
    }
  }
}

export const useGameStore = defineStore('game', {
  state: () => ({
    // 微信登录信息
    wxLoginInfo: {
      isLoggedIn: false,
      openId: null,
      code: null,
      userInfo: null,
      loginTime: null
    },
    // 用户信息
    user: {
      nickname: '时空探险家',
      level: 1,
      exp: 0,
      coins: 0
    },
    // 游戏状态
    currentChapter: null,
    currentLevel: null,
    currentDifficulty: 1,
    // 答题状态
    currentQuestionIndex: 0,
    questions: [],
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    combo: 0,
    maxCombo: 0,
    // 答题记录
    answers: [],
    // 错题本
    wrongQuestions: [],
    // 成就系统
    achievements: [],
    perfectRounds: 0,
    completedChapters: [],
    streakDays: 0,
    lastCheckInDate: null,
    checkInDates: [],
    wrongPracticeCorrect: 0,
    perfectAccuracyRounds: 0,
    fastRounds: 0,
    // 闯关模式数据
    unlockedLevels: ['1-1', 'L21-1'],
    levelProgress: {},
    currentLevelId: null,
    // 答题历史记录（最近500题）
    answerHistory: [],
    // 题目统计
    questionStats: {},
    // 答题设置
    questionCount: 10,
    difficulty: 0,
    questionType: '',
    useAdaptive: false
  }),

  getters: {
    currentQuestion: (state) => {
      return state.questions[state.currentQuestionIndex] || null
    },
    progress: (state) => {
      if (state.questions.length === 0) return 0
      return Math.round((state.currentQuestionIndex / state.questions.length) * 100)
    }
  },

  actions: {
    // 开始游戏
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

    // 更新自适应难度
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

    // 回答题目
    answerQuestion(isCorrect, timeSpent, question, userAnswer) {
      if (isCorrect) {
        this.correctCount++
        this.combo++
        if (this.combo > this.maxCombo) {
          this.maxCombo = this.combo
        }
        const comboBonus = Math.min(this.combo * 2, 20)
        this.score += 10 + comboBonus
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

      // 保存完整答题记录
      this.answers.push({
        question: question ? { ...question } : null,
        questionId: question ? question.id : null,
        userAnswer: userAnswer || null,
        isCorrect,
        timeSpent,
        timestamp: Date.now()
      })

      // 添加到答题历史
      const historyEntry = {
        id: Date.now() + Math.random(),
        questionId: question.id,
        questionContent: question.content,
        chapter: question.tags?.[0] || 'unknown',
        isCorrect,
        userAnswer,
        correctAnswer: question.answer,
        timeSpent,
        timestamp: Date.now()
      }

      this.answerHistory.unshift(historyEntry)
      if (this.answerHistory.length > 500) {
        this.answerHistory = this.answerHistory.slice(0, 500)
      }

      // 更新题目统计
      if (!this.questionStats[question.id]) {
        this.questionStats[question.id] = {
          count: 0,
          correct: 0,
          lastAnswered: null
        }
      }
      this.questionStats[question.id].count++
      if (isCorrect) {
        this.questionStats[question.id].correct++
      }
      this.questionStats[question.id].lastAnswered = Date.now()
    },

    // 重置游戏
    resetGame() {
      this.currentQuestionIndex = 0
      this.questions = []
      this.score = 0
      this.correctCount = 0
      this.wrongCount = 0
      this.combo = 0
      this.answers = []
    },

    // 添加经验值
    addExp(amount) {
      this.user.exp += amount
      const newLevel = Math.floor(this.user.exp / 100) + 1
      if (newLevel > this.user.level) {
        this.user.level = newLevel
        return true
      }
      return false
    },

    // 添加金币
    addCoins(amount) {
      this.user.coins += amount
    },

    // 闯关模式：解锁关卡
    unlockLevel(levelId) {
      if (!this.unlockedLevels.includes(levelId)) {
        this.unlockedLevels.push(levelId)
      }
    },

    // 闯关模式：更新关卡进度
    updateLevelProgress(levelId, progress) {
      const existing = this.levelProgress[levelId] || {}
      this.levelProgress[levelId] = {
        ...existing,
        ...progress,
        lastPlayed: Date.now()
      }
    },

    // 闯关模式：完成关卡
    completeLevel(levelId, stars, score) {
      const existing = this.levelProgress[levelId] || {}
      const newStars = Math.max(existing.stars || 0, stars)
      const newBestScore = Math.max(existing.bestScore || 0, score)

      this.levelProgress[levelId] = {
        ...existing,
        stars: newStars,
        completed: true,
        bestScore: newBestScore,
        completedAt: Date.now()
      }

      // 自动解锁下一关（支持上下册，下册ID带L前缀）
      const isLower = levelId.startsWith('L')
      const cleanId = isLower ? levelId.substring(1) : levelId
      const [chapter, level] = cleanId.split('-').map(Number)

      if (level < 3) {
        // 同章下一关
        const prefix = isLower ? 'L' : ''
        this.unlockLevel(`${prefix}${chapter}-${level + 1}`)
      } else {
        // 下一章第1关（上册第20课Boss→下册第21课第1关）
        const nextChapter = chapter + 1
        const nextIsLower = nextChapter >= 21
        const prefix = nextIsLower ? 'L' : ''
        this.unlockLevel(`${prefix}${nextChapter}-1`)
      }
    },

    // 闯关模式：开始关卡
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

    // 闯关模式：保存当前进度
    saveLevelProgress() {
      if (this.currentLevelId) {
        this.updateLevelProgress(this.currentLevelId, {
          currentIndex: this.currentQuestionIndex
        })
      }
    },

    // 从云端合并数据
    mergeFromCloud(cloudData) {
      if (!cloudData) return

      const cloudTime = cloudData._cloudUpdatedAt || 0
      let localTime = Date.now()
      try {
        const saved = storage.getItem('space-time-explorer')
        if (saved) {
          const parsed = typeof saved === 'string' ? JSON.parse(saved) : saved
          localTime = parsed._updatedAt || Date.now()
        }
      } catch (e) {
        // ignore
      }

      if (cloudTime > localTime) {
        if (cloudData.user) {
          this.user = { ...this.user, ...cloudData.user }
        }
        if (Array.isArray(cloudData.wrongQuestions)) {
          this.wrongQuestions = cloudData.wrongQuestions
        }
        if (Array.isArray(cloudData.achievements)) {
          this.achievements = cloudData.achievements
        }
        if (typeof cloudData.maxCombo === 'number') {
          this.maxCombo = cloudData.maxCombo
        }
        if (typeof cloudData.streakDays === 'number') {
          this.streakDays = cloudData.streakDays
        }
        if (cloudData.lastCheckInDate) {
          this.lastCheckInDate = cloudData.lastCheckInDate
        }
        if (Array.isArray(cloudData.checkInDates)) {
          this.checkInDates = cloudData.checkInDates
        }
        if (Array.isArray(cloudData.unlockedLevels)) {
          this.unlockedLevels = cloudData.unlockedLevels
        }
        if (cloudData.levelProgress) {
          this.levelProgress = { ...this.levelProgress, ...cloudData.levelProgress }
        }
        if (Array.isArray(cloudData.answerHistory)) {
          this.answerHistory = cloudData.answerHistory
        }
        if (cloudData.questionStats) {
          this.questionStats = { ...this.questionStats, ...cloudData.questionStats }
        }
        if (Array.isArray(cloudData.completedChapters)) {
          this.completedChapters = cloudData.completedChapters
        }
        if (typeof cloudData.perfectRounds === 'number') {
          this.perfectRounds = cloudData.perfectRounds
        }
        if (typeof cloudData.wrongPracticeCorrect === 'number') {
          this.wrongPracticeCorrect = cloudData.wrongPracticeCorrect
        }
        if (typeof cloudData.perfectAccuracyRounds === 'number') {
          this.perfectAccuracyRounds = cloudData.perfectAccuracyRounds
        }
        if (typeof cloudData.fastRounds === 'number') {
          this.fastRounds = cloudData.fastRounds
        }
      }
    },

    // 微信登录：设置登录信息
    setWxLoginInfo(loginInfo) {
      this.wxLoginInfo = {
        ...this.wxLoginInfo,
        ...loginInfo,
        loginTime: Date.now()
      }
      // 更新用户信息
      if (loginInfo.userInfo) {
        this.user.nickname = loginInfo.userInfo.nickName || this.user.nickname
      }
    },

    // 微信登录：退出登录
    wxLogout() {
      this.wxLoginInfo = {
        isLoggedIn: false,
        openId: null,
        code: null,
        userInfo: null,
        loginTime: null
      }
      this.user.nickname = '时空探险家'
    },

    // 手动保存到本地存储
    saveToStorage() {
      const toSave = {
        wxLoginInfo: this.wxLoginInfo,
        user: this.user,
        wrongQuestions: this.wrongQuestions,
        achievements: this.achievements,
        maxCombo: this.maxCombo,
        perfectRounds: this.perfectRounds,
        completedChapters: this.completedChapters,
        streakDays: this.streakDays,
        lastCheckInDate: this.lastCheckInDate,
        checkInDates: this.checkInDates,
        wrongPracticeCorrect: this.wrongPracticeCorrect,
        perfectAccuracyRounds: this.perfectAccuracyRounds,
        fastRounds: this.fastRounds,
        unlockedLevels: this.unlockedLevels,
        levelProgress: this.levelProgress,
        answerHistory: this.answerHistory,
        questionStats: this.questionStats,
        questionCount: this.questionCount,
        difficulty: this.difficulty,
        questionType: this.questionType,
        useAdaptive: this.useAdaptive,
        _updatedAt: Date.now()
      }
      storage.setItem('space-time-explorer', JSON.stringify(toSave))
    },

    // 从本地存储恢复（只恢复需要持久化的字段，避免临时答题状态污染）
    loadFromStorage() {
      try {
        const saved = storage.getItem('space-time-explorer')
        if (saved) {
          const parsed = typeof saved === 'string' ? JSON.parse(saved) : saved
          // 只恢复需要持久化的字段，不恢复临时答题状态
          const safeData = {
            wxLoginInfo: parsed.wxLoginInfo || {
              isLoggedIn: false,
              openId: null,
              code: null,
              userInfo: null,
              loginTime: null
            },
            user: parsed.user,
            wrongQuestions: parsed.wrongQuestions || [],
            achievements: parsed.achievements || [],
            maxCombo: typeof parsed.maxCombo === 'number' ? parsed.maxCombo : 0,
            perfectRounds: typeof parsed.perfectRounds === 'number' ? parsed.perfectRounds : 0,
            completedChapters: parsed.completedChapters || [],
            streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
            lastCheckInDate: parsed.lastCheckInDate || null,
            checkInDates: parsed.checkInDates || [],
            wrongPracticeCorrect: typeof parsed.wrongPracticeCorrect === 'number' ? parsed.wrongPracticeCorrect : 0,
            perfectAccuracyRounds: typeof parsed.perfectAccuracyRounds === 'number' ? parsed.perfectAccuracyRounds : 0,
            fastRounds: typeof parsed.fastRounds === 'number' ? parsed.fastRounds : 0,
            unlockedLevels: parsed.unlockedLevels || ['1-1', 'L21-1'],
            levelProgress: parsed.levelProgress || {},
            answerHistory: parsed.answerHistory || [],
            questionStats: parsed.questionStats || {},
            questionCount: typeof parsed.questionCount === 'number' ? parsed.questionCount : 10,
            difficulty: typeof parsed.difficulty === 'number' ? parsed.difficulty : 0,
            questionType: parsed.questionType || '',
            useAdaptive: typeof parsed.useAdaptive === 'boolean' ? parsed.useAdaptive : false
          }
          this.$patch(safeData)
          console.log('[Store] Loaded from storage successfully')
        }
      } catch (e) {
        console.error('Failed to load saved state:', e)
      }
    }
  }
})

// Pinia插件：持久化存储（带防抖）+ 云端自动同步
let saveTimer = null
let cloudSyncTimer = null
export function piniaPersistPlugin({ store }) {
  // 初始化时从存储加载
  if (store.loadFromStorage) {
    try {
      store.loadFromStorage()
      console.log('[Persist] Store "' + store.$id + '" loaded from storage')
    } catch (e) {
      console.warn('[Persist] Failed to load store "' + store.$id + '":', e)
    }
  }

  // 监听变化自动保存（防抖 500ms，避免频繁写入）
  store.$subscribe((mutation, state) => {
    if (store.saveToStorage) {
      if (saveTimer) clearTimeout(saveTimer)
      saveTimer = setTimeout(() => {
        try {
          store.saveToStorage()
        } catch (e) {
          console.warn('[Persist] Failed to save store "' + store.$id + '":', e)
        }
      }, 500)
    }

    // 如果已登录，自动同步到云数据库（防抖 3秒，避免频繁写入）
    if (state.wxLoginInfo && state.wxLoginInfo.isLoggedIn && state.wxLoginInfo.openId) {
      if (cloudSyncTimer) clearTimeout(cloudSyncTimer)
      cloudSyncTimer = setTimeout(() => {
        try {
          // 动态导入避免循环依赖
          const wxApi = typeof wx !== 'undefined' ? wx : null
          if (wxApi && wxApi.cloud) {
            wxApi.cloud.init({ env: 'cloudbase-d7g248t6d4bc643c7' })
            const db = wxApi.database()
            const openId = state.wxLoginInfo.openId
            const userData = {
              user: state.user,
              wrongQuestions: state.wrongQuestions,
              achievements: state.achievements,
              maxCombo: state.maxCombo,
              perfectRounds: state.perfectRounds,
              completedChapters: state.completedChapters,
              streakDays: state.streakDays,
              lastCheckInDate: state.lastCheckInDate,
              checkInDates: state.checkInDates,
              wrongPracticeCorrect: state.wrongPracticeCorrect,
              perfectAccuracyRounds: state.perfectAccuracyRounds,
              fastRounds: state.fastRounds,
              unlockedLevels: state.unlockedLevels,
              levelProgress: state.levelProgress,
              answerHistory: state.answerHistory,
              questionStats: state.questionStats
            }
            db.collection('users').doc(`user_${openId}`).set({
              data: {
                _id: `user_${openId}`,
                openId: openId,
                ...userData,
                _cloudUpdatedAt: Date.now()
              }
            }).then(() => {
              console.log('[CloudAutoSync] 自动同步成功')
            }).catch((e) => {
              console.warn('[CloudAutoSync] 自动同步失败:', e)
            })
          }
        } catch (e) {
          // 静默失败，不影响本地使用
        }
      }, 3000)
    }
  })
}
