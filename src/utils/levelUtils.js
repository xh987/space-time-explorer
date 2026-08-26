/**
 * 关卡工具函数模块
 * 包含：关卡ID解析/构建、关卡配置、星级计算、章节解锁等
 */

import { getChapterLevelNames } from './chapterConfig'

// ==================== 册别判断 ====================

/**
 * 判断章节是否属于下册
 * 历史：第21-40课（七下）、第61-80课（八下）
 * 道法：第14-24课
 * 地理：第21-40课（七下）、第61-80课（八下）
 */
export function isLowerVolume(chapterNum, subjectId = 'history') {
  if (subjectId === 'morality') {
    return chapterNum >= 14 && chapterNum <= 24
  }
  // 历史和地理：七下21-40课，八下61-80课
  return (chapterNum >= 21 && chapterNum <= 40) || (chapterNum >= 61 && chapterNum <= 80)
}

/**
 * 获取章节对应的册别
 */
export function getVolumeType(chapterNum, subjectId = 'history') {
  return isLowerVolume(chapterNum, subjectId) ? 'lower' : 'upper'
}

// ==================== 关卡ID工具 ====================

export function getChapterNumber(chapterTag) {
  const match = chapterTag.match(/第(\d+)课/)
  return match ? parseInt(match[1]) : 0
}

export function parseLevelId(levelId) {
  // 剥离 -speed 后缀
  let cleanId = levelId.replace(/-speed$/, '')

  // 支持道法前缀格式：dao-1-1, dao-L14-1
  // 支持地理前缀格式：geo-1-1, geo-L21-1
  // 支持历史下册前缀格式：L21-1
  // 支持历史上册格式：1-1
  let subjectId = 'history'
  let isLower = false

  if (cleanId.startsWith('dao-')) {
    subjectId = 'morality'
    cleanId = cleanId.substring(4)
  } else if (cleanId.startsWith('geo-')) {
    subjectId = 'geography'
    cleanId = cleanId.substring(4)
  }

  isLower = cleanId.startsWith('L')
  if (isLower) {
    cleanId = cleanId.substring(1)
  }

  const [chapter, level] = cleanId.split('-').map(Number)
  return { chapter, level, isLower, subjectId }
}

export function buildLevelId(chapter, level, subjectId = 'history') {
  const lowerPrefix = isLowerVolume(chapter, subjectId) ? 'L' : ''
  let subjectPrefix = ''
  if (subjectId === 'morality') subjectPrefix = 'dao-'
  else if (subjectId === 'geography') subjectPrefix = 'geo-'
  return `${subjectPrefix}${lowerPrefix}${chapter}-${level}`
}

// ==================== 关卡配置 ====================

export function getChapterLevels(chapterTag, questions, subjectId = 'history') {
  const chapterQuestions = questions.filter(q =>
    q.tags && q.tags.includes(chapterTag)
  )

  const chapterNum = getChapterNumber(chapterTag)
  const totalCount = chapterQuestions.length
  const questionsPerLevel = Math.ceil(totalCount / 3)
  const customNames = getChapterLevelNames(subjectId)[chapterTag] || ['第一关', '第二关', '第三关']

  return [1, 2, 3].map(levelNum => {
    const startIndex = (levelNum - 1) * questionsPerLevel
    const endIndex = Math.min(startIndex + questionsPerLevel, totalCount)
    const count = endIndex - startIndex

    return {
      id: buildLevelId(chapterNum, levelNum, subjectId),
      chapter: chapterTag,
      chapterNum,
      levelNum,
      name: customNames[levelNum - 1] || `第${levelNum}关`,
      questionCount: count,
      isBoss: levelNum === 3,
      startIndex,
      endIndex
    }
  }).filter(l => l.questionCount > 0)
}

export function getLevelQuestions(levelId, questions) {
  const { chapter, level, subjectId } = parseLevelId(levelId)
  const chapterTag = `第${chapter}课`

  const chapterQuestions = questions.filter(q =>
    q.tags && q.tags.includes(chapterTag)
  )

  const levelConfig = getChapterLevels(chapterTag, questions, subjectId)
    .find(l => l.levelNum === level)

  if (!levelConfig) return []

  return chapterQuestions.slice(levelConfig.startIndex, levelConfig.endIndex)
}

// ==================== 星级与解锁 ====================

export function calculateStars(correctCount, totalCount) {
  const accuracy = totalCount > 0 ? correctCount / totalCount : 0
  if (accuracy >= 0.9) return 3
  if (accuracy >= 0.7) return 2
  if (accuracy >= 0.5) return 1
  return 0
}

export function getUnlockedChapters(unlockedLevels) {
  const chapters = new Set()
  unlockedLevels.forEach(levelId => {
    const { chapter } = parseLevelId(levelId)
    chapters.add(`第${chapter}课`)
  })
  return Array.from(chapters)
}

export function filterUnlockedQuestions(questions, unlockedLevels) {
  const unlockedChapters = getUnlockedChapters(unlockedLevels)
  return questions.filter(q =>
    q.tags && q.tags.some(tag => unlockedChapters.includes(tag))
  )
}
