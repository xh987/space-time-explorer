/**
 * 设置 Store - APP端应用设置
 * 使用 dataManager 分层存储
 */

import { defineStore } from 'pinia'
import { dataManager } from '../utils/dataManager'

// 音频默认音量：与 utils/sfx.js 的 DEFAULT_* 保持一致
const DEFAULT_SFX_VOLUME = 60
const DEFAULT_BGM_VOLUME = 45
// 1.6.5 档位字符串 → 数值；false（旧总开关关闭）按 0 处理
const LEGACY_VOLUME = { low: 32, medium: 60, high: 100 }

function normalizeVolume(value, fallback) {
  if (value === false) return 0
  const raw = typeof value === 'string' ? LEGACY_VOLUME[value] : value
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.min(100, Math.max(0, raw))
  return fallback
}

// 1.6.5 的 sfxEnabled 是总开关：关过音效的老档，BGM 也必须映射成 0，不能回落到新默认 45
function normalizeBgmVolume(saved) {
  if (saved.sfxEnabled === false) return 0
  return normalizeVolume(saved.bgmVolume, DEFAULT_BGM_VOLUME)
}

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

      // 音频设置：音效与音乐两条独立音量（0-100），0 即关闭；不影响"减少动态效果"
      // 兼容 1.6.5 的档位字符串与总开关
      sfxVolume: normalizeVolume(saved.sfxEnabled === false ? 0 : saved.sfxVolume, DEFAULT_SFX_VOLUME),
      bgmVolume: normalizeBgmVolume(saved),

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
      if (typeof settings.sfxVolume === 'number') {
        this.sfxVolume = Math.min(100, Math.max(0, settings.sfxVolume))
      }
      if (typeof settings.bgmVolume === 'number') {
        this.bgmVolume = Math.min(100, Math.max(0, settings.bgmVolume))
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
      this.sfxVolume = 60
      this.bgmVolume = 45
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
        sfxVolume: this.sfxVolume,
        bgmVolume: this.bgmVolume,
        reminderEnabled: this.reminderEnabled,
        reminderTime: this.reminderTime
      })
    },

    // 从存储加载
    loadFromStorage() {
      const saved = dataManager.loadSettings()
      this.$patch(saved)
      // 1.6.5 的档位字符串会被原样写回，读档后统一归一化成数值，避免滑杆显示 medium%
      this.sfxVolume = normalizeVolume(saved.sfxEnabled === false ? 0 : saved.sfxVolume, this.sfxVolume)
      this.bgmVolume = saved.sfxEnabled === false ? 0 : normalizeVolume(saved.bgmVolume, this.bgmVolume)
    }
  }
})
