/**
 * 设置 Store - APP端应用设置
 * 使用 dataManager 分层存储
 */

import { defineStore } from 'pinia'
import { dataManager } from '../utils/dataManager'

export const useSettingsStore = defineStore('settings', {
  state: () => {
    const saved = dataManager.loadSettings()
    return {
      // 答题设置
      questionCount: saved.questionCount || 10,
      difficulty: saved.difficulty || 0,
      questionType: saved.questionType || '',
      useAdaptive: saved.useAdaptive || false,

      // 学习设置
      dailyNewWords: saved.dailyNewWords || 20,
      dailyReviewWords: saved.dailyReviewWords || 50,
      autoPlayAudio: saved.autoPlayAudio || false,

      // 界面设置
      theme: saved.theme || 'default',
      fontSize: saved.fontSize || 'medium',
      showAnimation: saved.showAnimation !== false, // 默认true

      // 音效设置：默认开启中档；不影响系统"减少动态效果"
      sfxEnabled: saved.sfxEnabled !== false,
      sfxVolume: ['low', 'medium', 'high'].includes(saved.sfxVolume) ? saved.sfxVolume : 'medium',

      // 通知设置
      reminderEnabled: saved.reminderEnabled || false,
      reminderTime: saved.reminderTime || '20:00'
    }
  },

  getters: {
    effectiveDifficulty: (state) => {
      if (state.useAdaptive) return 0
      return state.difficulty
    }
  },

  actions: {
    // 更新设置
    updateSettings(settings) {
      if (typeof settings.questionCount === 'number') {
        this.questionCount = settings.questionCount
      }
      if (typeof settings.difficulty === 'number') {
        this.difficulty = settings.difficulty
      }
      if (typeof settings.questionType === 'string') {
        this.questionType = settings.questionType
      }
      if (typeof settings.useAdaptive === 'boolean') {
        this.useAdaptive = settings.useAdaptive
      }
      if (typeof settings.dailyNewWords === 'number') {
        this.dailyNewWords = settings.dailyNewWords
      }
      if (typeof settings.dailyReviewWords === 'number') {
        this.dailyReviewWords = settings.dailyReviewWords
      }
      if (typeof settings.autoPlayAudio === 'boolean') {
        this.autoPlayAudio = settings.autoPlayAudio
      }
      if (typeof settings.theme === 'string') {
        this.theme = settings.theme
      }
      if (typeof settings.fontSize === 'string') {
        this.fontSize = settings.fontSize
      }
      if (typeof settings.showAnimation === 'boolean') {
        this.showAnimation = settings.showAnimation
      }
      if (typeof settings.sfxEnabled === 'boolean') {
        this.sfxEnabled = settings.sfxEnabled
      }
      if (['low', 'medium', 'high'].includes(settings.sfxVolume)) {
        this.sfxVolume = settings.sfxVolume
      }
      if (typeof settings.reminderEnabled === 'boolean') {
        this.reminderEnabled = settings.reminderEnabled
      }
      if (typeof settings.reminderTime === 'string') {
        this.reminderTime = settings.reminderTime
      }
      this.saveToStorage()
    },

    // 重置为默认设置
    resetSettings() {
      this.questionCount = 10
      this.difficulty = 0
      this.questionType = ''
      this.useAdaptive = false
      this.dailyNewWords = 20
      this.dailyReviewWords = 50
      this.autoPlayAudio = false
      this.theme = 'default'
      this.fontSize = 'medium'
      this.showAnimation = true
      this.sfxEnabled = true
      this.sfxVolume = 'medium'
      this.reminderEnabled = false
      this.reminderTime = '20:00'
      this.saveToStorage()
    },

    // 保存到存储
    saveToStorage() {
      dataManager.saveSettings({
        questionCount: this.questionCount,
        difficulty: this.difficulty,
        questionType: this.questionType,
        useAdaptive: this.useAdaptive,
        dailyNewWords: this.dailyNewWords,
        dailyReviewWords: this.dailyReviewWords,
        autoPlayAudio: this.autoPlayAudio,
        theme: this.theme,
        fontSize: this.fontSize,
        showAnimation: this.showAnimation,
        sfxEnabled: this.sfxEnabled,
        sfxVolume: this.sfxVolume,
        reminderEnabled: this.reminderEnabled,
        reminderTime: this.reminderTime
      })
    },

    // 从存储加载
    loadFromStorage() {
      const saved = dataManager.loadSettings()
      this.$patch(saved)
    }
  }
})
