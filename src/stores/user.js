/**
 * 用户 Store - APP端本地用户系统
 * 去除微信登录，使用本地设备用户
 */

import { defineStore } from 'pinia'
import { dataManager } from '../utils/dataManager'
import { getLocalDateKey } from '../utils/dailyQuiz'

function generateUserId() {
  return 'user_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 9)
}

export const useUserStore = defineStore('user', {
  state: () => {
    // 尝试从 dataManager 加载
    const saved = dataManager.loadUser()
    return {
      // 用户基础信息
      userId: saved.userId || generateUserId(),
      nickname: saved.nickname || '时空探险家',
      avatar: saved.avatar || '',
      createdAt: saved.createdAt || Date.now(),

      // 游戏属性
      level: saved.level || 1,
      exp: saved.exp || 0,
      coins: saved.coins || 0,

      // 学习统计
      totalAnswered: saved.totalAnswered || 0,
      totalCorrect: saved.totalCorrect || 0,
      studyDays: saved.studyDays || 0,
      lastStudyDate: saved.lastStudyDate || null
    }
  },

  getters: {
    isLoggedIn: (state) => !!state.userId,

    // 根据经验值计算等级（递增曲线：每级所需经验递增50）
    currentLevelExpNeeded() {
      return 100 + (this.level - 1) * 50
    },

    currentLevelProgress() {
      const prevTotal = this.expForLevel(this.level)
      const current = this.exp - prevTotal
      return Math.min(100, Math.round((current / this.currentLevelExpNeeded) * 100))
    },

    accuracy() {
      if (this.totalAnswered === 0) return 0
      return Math.round((this.totalCorrect / this.totalAnswered) * 100)
    }
  },

  actions: {
    // 添加经验值
    addExp(amount) {
      this.exp += amount
      const newLevel = this.levelForExp(this.exp)
      if (newLevel > this.level) {
        this.level = newLevel
        this.saveToStorage()
        return { leveledUp: true, newLevel }
      }
      this.saveToStorage()
      return { leveledUp: false }
    },

    // 根据经验值计算等级
    levelForExp(exp) {
      let level = 1
      let needed = 100
      let remaining = exp
      while (remaining >= needed) {
        remaining -= needed
        level++
        needed += 50
      }
      return level
    },

    // 获取指定等级所需的总经验
    expForLevel(level) {
      let total = 0
      let needed = 100
      for (let i = 1; i < level; i++) {
        total += needed
        needed += 50
      }
      return total
    },

    // 获取下一级所需经验
    expNeededForNextLevel(level) {
      return 100 + (level - 1) * 50
    },

    // 添加金币
    addCoins(amount) {
      this.coins += amount
      this.saveToStorage()
    },

    // 更新用户信息
    updateProfile(profile) {
      if (profile.nickname !== undefined) this.nickname = profile.nickname
      if (profile.avatar !== undefined) this.avatar = profile.avatar
      this.saveToStorage()
    },

    // 记录答题统计
    recordAnswer(isCorrect) {
      this.totalAnswered++
      if (isCorrect) this.totalCorrect++

      // 记录学习日期（本地时区，避免 UTC 把凌晨算到前一天）
      const today = getLocalDateKey()
      if (this.lastStudyDate !== today) {
        this.studyDays++
        this.lastStudyDate = today
      }

      this.saveToStorage()
    },

    // 保存到存储
    saveToStorage() {
      dataManager.saveUser({
        userId: this.userId,
        nickname: this.nickname,
        avatar: this.avatar,
        createdAt: this.createdAt,
        level: this.level,
        exp: this.exp,
        coins: this.coins,
        totalAnswered: this.totalAnswered,
        totalCorrect: this.totalCorrect,
        studyDays: this.studyDays,
        lastStudyDate: this.lastStudyDate
      })
    },

    // 从存储加载（用于外部调用刷新）
    // 存储为空时必须回落到默认值，否则换账号后仍会残留上一账号的资料
    loadFromStorage() {
      const saved = dataManager.loadUser()
      this.$patch({
        userId: saved.userId || generateUserId(),
        nickname: saved.nickname || '时空探险家',
        avatar: saved.avatar || '',
        createdAt: saved.createdAt || Date.now(),
        level: saved.level || 1,
        exp: saved.exp || 0,
        coins: saved.coins || 0,
        totalAnswered: saved.totalAnswered || 0,
        totalCorrect: saved.totalCorrect || 0,
        studyDays: saved.studyDays || 0,
        lastStudyDate: saved.lastStudyDate || null
      })
    },

    // 重置用户数据（谨慎使用）
    resetAll() {
      this.userId = generateUserId()
      this.nickname = '时空探险家'
      this.avatar = ''
      this.level = 1
      this.exp = 0
      this.coins = 0
      this.totalAnswered = 0
      this.totalCorrect = 0
      this.studyDays = 0
      this.lastStudyDate = null
      this.saveToStorage()
    }
  }
})
