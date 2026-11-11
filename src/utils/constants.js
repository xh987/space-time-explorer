/**
 * 全局常量定义
 */

// 云环境 ID
export const CLOUD_ENV_ID = 'cloudbase-d7g248t6d4bc643c7'

// 游戏得分计算常量
export const BASE_POINTS = 10
export const DIFFICULTY_MULTIPLIER_RATE = 0.25
export const COMBO_BONUS_RATE = 2
export const MAX_COMBO_BONUS = 20

// 经验值计算常量
export const BASE_EXP = 10
export const EXP_INCREMENT = 5

// 答题历史最大条数
export const MAX_ANSWER_HISTORY = 500

// 错题移出错题本的连续答对阈值：一次答对可能是蒙对，连续 2 次才视为掌握。
// 错题本页面的「连对 x/2」、关卡重打与错题重练共用该口径。
export const WRONG_MASTER_STREAK = 2

// 单次错题重练的题量上限：与错题本页面的入口文案共用，避免按钮写「全部」实际只练 10 题。
export const WRONG_RETRY_LIMIT = 10

// 本地存储防抖时间 (ms)
export const STORAGE_DEBOUNCE_MS = 500
export const CLOUD_SYNC_DEBOUNCE_MS = 3000

// 动画时间常量 (ms)
export const ANIMATION_DURATION = {
  SCORE_FLOAT: 1000,
  COMBO_MILESTONE: 1200,
  NAVIGATE_BACK: 1500
}

// 限时模式警告阈值 (秒)
export const TIMER_WARNING_THRESHOLD = 10
export const TIMER_DANGER_THRESHOLD = 5

// z-index 层级管理
// 数值越大，层级越高
export const Z_INDEX = {
  // 普通弹窗（底部弹出等）
  POPUP: 999,
  // 升级弹窗
  LEVEL_UP: 9998,
  // 成就解锁弹窗
  ACHIEVEMENT_UNLOCK: 9999,
  // 登录弹窗（最高优先级，阻断所有交互）
  AUTH_DIALOG: 10000,

}
