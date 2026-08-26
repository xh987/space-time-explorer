/**
 * 得分计算工具函数
 */

import { BASE_POINTS, DIFFICULTY_MULTIPLIER_RATE, COMBO_BONUS_RATE, MAX_COMBO_BONUS } from './constants'

/**
 * 计算连击奖励分
 * @param {number} combo - 当前连击数
 * @returns {number} 连击奖励分
 */
export function calculateComboBonus(combo) {
  return Math.min(combo * COMBO_BONUS_RATE, MAX_COMBO_BONUS)
}

/**
 * 计算题目得分
 * @param {number} combo - 当前连击数
 * @param {number} difficulty - 题目难度 (1-3)
 * @returns {number} 总得分
 */
export function calculateScore(combo, difficulty = 1) {
  const difficultyMultiplier = 1 + (difficulty - 1) * DIFFICULTY_MULTIPLIER_RATE
  const points = Math.round(BASE_POINTS * difficultyMultiplier)
  const comboBonus = calculateComboBonus(combo)
  return points + comboBonus
}
