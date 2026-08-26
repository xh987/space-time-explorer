/**
 * 间隔重复算法 (Spaced Repetition System)
 * 基于艾宾浩斯遗忘曲线，实现知识点的智能复习推送
 * 
 * 复习间隔：1天 → 2天 → 4天 → 7天 → 15天 → 30天
 */

// 复习间隔配置（天数）
const REVIEW_INTERVALS = [1, 2, 4, 7, 15, 30]

// 知识点学习记录结构
// {
//   pointId: string,        // 知识点ID
//   bookId: string,         // 所属词书ID
//   level: number,          // 当前记忆等级 (0-5)
//   nextReviewDate: Date,   // 下次复习日期
//   lastReviewDate: Date,   // 上次复习日期
//   reviewCount: number,    // 复习次数
//   correctCount: number,   // 正确次数
//   mistakeCount: number,   // 错误次数
//   isNew: boolean,         // 是否新知识点
//   isMastered: boolean     // 是否已掌握
// }

/**
 * 创建新的学习记录
 */
export function createStudyRecord(pointId, bookId) {
  const now = new Date()
  // 新知识点下次复习设为明天（level 0 对应 1天后）
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  return {
    pointId,
    bookId,
    level: 0,
    nextReviewDate: tomorrow,
    lastReviewDate: null,
    reviewCount: 0,
    correctCount: 0,
    mistakeCount: 0,
    isNew: true,
    isMastered: false,
    createdAt: now
  }
}

/**
 * 计算下次复习日期
 * @param {number} level - 当前记忆等级 (0-5)
 * @returns {Date} 下次复习日期
 */
export function calculateNextReviewDate(level) {
  const now = new Date()
  const days = REVIEW_INTERVALS[Math.min(level, REVIEW_INTERVALS.length - 1)] || 1
  const nextDate = new Date(now)
  nextDate.setDate(nextDate.getDate() + days)
  return nextDate
}

/**
 * 处理复习结果
 * @param {Object} record - 学习记录
 * @param {boolean} isCorrect - 是否回答正确
 * @returns {Object} 更新后的学习记录
 */
export function processReviewResult(record, isCorrect) {
  const now = new Date()
  const newRecord = { ...record }

  newRecord.lastReviewDate = now
  newRecord.reviewCount += 1

  if (isCorrect) {
    // 回答正确，提升等级
    newRecord.correctCount += 1
    newRecord.level = Math.min(newRecord.level + 1, 5)
    
    // 如果达到最高等级，标记为已掌握
    if (newRecord.level >= 5) {
      newRecord.isMastered = true
    }
  } else {
    // 回答错误，降低等级（至少为0）
    newRecord.mistakeCount += 1
    newRecord.level = Math.max(newRecord.level - 1, 0)
    newRecord.isMastered = false
  }

  // 不再是新知识点
  newRecord.isNew = false
  
  // 计算下次复习日期
  newRecord.nextReviewDate = calculateNextReviewDate(newRecord.level)

  return newRecord
}

/**
 * 获取今日需要复习的知识点
 * @param {Array} records - 所有学习记录
 * @param {Array} difficultPointIds - 难点知识点ID列表（优先复习）
 * @returns {Array} 今日待复习的知识点ID列表
 */
export function getTodayReviewPoints(records, difficultPointIds = [], customToday) {
  const today = customToday ? new Date(customToday) : new Date()
  today.setHours(23, 59, 59, 999)

  const difficultSet = new Set(difficultPointIds)

  return records
    .filter(record => {
      const reviewDate = new Date(record.nextReviewDate)
      reviewDate.setHours(0, 0, 0, 0)
      return reviewDate <= today && !record.isMastered
    })
    .sort((a, b) => {
      // 优先复习难点知识点
      const aIsDifficult = difficultSet.has(a.pointId)
      const bIsDifficult = difficultSet.has(b.pointId)
      if (aIsDifficult && !bIsDifficult) return -1
      if (!aIsDifficult && bIsDifficult) return 1
      // 然后优先复习新知识点
      if (a.isNew && !b.isNew) return -1
      if (!a.isNew && b.isNew) return 1
      // 最后按等级排序（等级低的优先）
      return a.level - b.level
    })
    .map(record => record.pointId)
}

/**
 * 获取新知识点（未学习过的）
 * @param {Array} allPoints - 所有知识点
 * @param {Array} records - 学习记录
 * @param {number} count - 获取数量
 * @returns {Array} 新知识点ID列表
 */
export function getNewPoints(allPoints, records, count = 5) {
  const learnedIds = new Set(records.map(r => r.pointId))
  const newPoints = allPoints.filter(p => !learnedIds.has(p.id))
  return newPoints.slice(0, count).map(p => p.id)
}

/**
 * 获取今日学习任务
 * @param {Array} allPoints - 所有知识点
 * @param {Array} records - 学习记录
 * @param {Object} options - 配置选项
 * @returns {Object} 今日任务
 */
export function getTodayTasks(allPoints, records, options = {}) {
  const { newPointCount = 5, reviewCount = 10 } = options

  // 获取待复习的知识点
  const reviewPoints = getTodayReviewPoints(records)
  
  // 获取新知识点
  const newPoints = getNewPoints(allPoints, records, newPointCount)

  // 合并任务（新知识点优先）
  const taskIds = [...newPoints, ...reviewPoints].slice(0, newPointCount + reviewCount)

  return {
    newPoints: newPoints.length,
    reviewPoints: reviewPoints.length,
    totalTasks: taskIds.length,
    taskIds,
    isCompleted: taskIds.length === 0
  }
}

/**
 * 获取学习统计
 * @param {Array} records - 学习记录
 * @returns {Object} 统计信息
 */
export function getStudyStats(records) {
  const total = records.length
  const mastered = records.filter(r => r.isMastered).length
  const todayReviewed = records.filter(r => {
    if (!r.lastReviewDate) return false
    const lastDate = new Date(r.lastReviewDate)
    const today = new Date()
    return lastDate.toDateString() === today.toDateString()
  }).length

  const totalCorrect = records.reduce((sum, r) => sum + r.correctCount, 0)
  const totalMistakes = records.reduce((sum, r) => sum + r.mistakeCount, 0)
  const totalReviews = totalCorrect + totalMistakes
  const accuracy = totalReviews > 0 ? Math.round((totalCorrect / totalReviews) * 100) : 0

  return {
    total,
    mastered,
    masteredPercentage: total > 0 ? Math.round((mastered / total) * 100) : 0,
    todayReviewed,
    totalCorrect,
    totalMistakes,
    accuracy
  }
}

/**
 * 检查是否需要复习
 * @param {Object} record - 学习记录
 * @returns {boolean} 是否需要复习
 */
export function needsReview(record) {
  if (record.isMastered) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const reviewDate = new Date(record.nextReviewDate)
  reviewDate.setHours(0, 0, 0, 0)
  return reviewDate <= today
}
