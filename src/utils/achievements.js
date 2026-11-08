/**
 * 成就系统定义
 */

import { getUnlockProgress } from './timelineMeta'
import { ATLAS_TOTAL, countAtlasCollected } from './knowledgeAtlas'

// 成就徽章列表
export const achievements = [
  {
    id: 'first_blood',
    name: '初出茅庐',
    description: '完成首次答题',
    icon: '🎯',
    condition: (stats) => stats.totalAnswered >= 1,
    rarity: 'common'
  },
  {
    id: 'perfect_10',
    name: '十全十美',
    description: '单次答题10题全对',
    icon: '💯',
    condition: (stats) => stats.perfectRounds >= 1,
    rarity: 'rare'
  },
  {
    id: 'combo_master',
    name: '连击达人',
    description: '达成10连击',
    icon: '🔥',
    condition: (stats) => stats.maxCombo >= 10,
    rarity: 'rare'
  },
  {
    id: 'combo_god',
    name: '连击之神',
    description: '达成20连击',
    icon: '⚡',
    condition: (stats) => stats.maxCombo >= 20,
    rarity: 'epic'
  },
  {
    id: 'hundred_questions',
    name: '百题斩',
    description: '累计答对100题',
    icon: '⚔️',
    condition: (stats) => stats.totalCorrect >= 100,
    rarity: 'rare'
  },
  {
    id: 'master_scholar',
    name: '学霸',
    description: '累计答对500题',
    icon: '📚',
    condition: (stats) => stats.totalCorrect >= 500,
    rarity: 'epic'
  },
  {
    id: 'accuracy_king',
    name: '准确率之王',
    description: '单次答题正确率达到100%（至少10题）',
    icon: '👑',
    condition: (stats) => stats.perfectAccuracyRounds >= 1,
    rarity: 'legendary'
  },
  {
    id: 'persistence',
    name: '持之以恒',
    description: '连续打卡7天',
    icon: '📅',
    condition: (stats) => stats.streakDays >= 7,
    rarity: 'rare'
  },
  {
    id: 'collector',
    name: '收藏家',
    description: '收集10个成就',
    icon: '🏆',
    condition: (stats) => stats.achievementsCount >= 10,
    rarity: 'epic'
  },
  {
    id: 'wrong_conqueror',
    name: '错题征服者',
    description: '错题重练答对10题',
    icon: '✅',
    condition: (stats) => stats.wrongPracticeCorrect >= 10,
    rarity: 'rare'
  },
  {
    id: 'speed_demon',
    name: '速度之星',
    description: '10题在2分钟内完成',
    icon: '⚡',
    condition: (stats) => stats.fastRounds >= 1,
    rarity: 'epic'
  },
  {
    id: 'all_chapters',
    name: '通识全才',
    description: '完成所有20个章节的练习',
    icon: '🌍',
    condition: (stats) => stats.completedChapters.length >= 20,
    rarity: 'legendary'
  },
  // 闯关成就
  {
    id: 'level_first_clear',
    name: '闯关新手',
    description: '首次通关一个关卡',
    icon: '🗡️',
    rarity: 'common',
    condition: (stats) => Object.keys(stats.levelProgress || {}).filter(k => stats.levelProgress[k].completed).length >= 1
  },
  {
    id: 'level_three_stars',
    name: '完美通关',
    description: '获得首个三星评价',
    icon: '⭐',
    rarity: 'rare',
    condition: (stats) => Object.values(stats.levelProgress || {}).some(p => p.stars >= 3)
  },
  {
    id: 'level_five_clear',
    name: '探险家',
    description: '通关5个关卡',
    icon: '🗺️',
    rarity: 'rare',
    condition: (stats) => Object.keys(stats.levelProgress || {}).filter(k => stats.levelProgress[k].completed).length >= 5
  },
  {
    id: 'level_ten_clear',
    name: '历史学者',
    description: '通关10个关卡',
    icon: '📚',
    rarity: 'epic',
    condition: (stats) => Object.keys(stats.levelProgress || {}).filter(k => stats.levelProgress[k].completed).length >= 10
  },
  {
    id: 'streak_3',
    name: '坚持不懈',
    description: '连续打卡3天',
    icon: '🔥',
    rarity: 'common',
    condition: (stats) => (stats.streakDays || 0) >= 3
  },
  {
    id: 'total_100',
    name: '勤学苦练',
    description: '累计答题100题',
    icon: '📝',
    rarity: 'common',
    condition: (stats) => (stats.totalAnswered || 0) >= 100
  },
  {
    id: 'total_500',
    name: '学海无涯',
    description: '累计答题500题',
    icon: '🎓',
    rarity: 'rare',
    condition: (stats) => (stats.totalAnswered || 0) >= 500
  },
  // 时间轴成就
  {
    id: 'timeline_first',
    name: '历史探索者',
    description: '解锁第一个历史事件',
    icon: '📅',
    rarity: 'common',
    condition: (stats) => (stats.timelineUnlocked || 0) >= 1
  },
  {
    id: 'timeline_half',
    name: '历史研究员',
    description: '解锁一半历史事件',
    icon: '📜',
    rarity: 'rare',
    condition: (stats) => (stats.timelineUnlocked || 0) >= 36
  },
  {
    id: 'timeline_master',
    name: '历史通',
    description: '解锁所有历史事件',
    icon: '🏛️',
    rarity: 'epic',
    condition: (stats) => (stats.timelineUnlocked || 0) >= 73
  },
  // 图鉴收录里程碑（复用同一份收藏数据，不新增存档字段）
  {
    id: 'atlas_50',
    name: '初具规模',
    description: '图鉴收录 50 课',
    icon: '📖',
    rarity: 'common',
    condition: (stats) => (stats.atlasCollected || 0) >= 50
  },
  {
    id: 'atlas_150',
    name: '博览群书',
    description: '图鉴收录 150 课',
    icon: '📚',
    rarity: 'rare',
    condition: (stats) => (stats.atlasCollected || 0) >= 150
  },
  {
    id: 'atlas_247',
    name: '图鉴大成',
    description: '图鉴收录全部课程',
    icon: '🌐',
    rarity: 'legendary',
    condition: (stats) => (stats.atlasCollected || 0) >= ATLAS_TOTAL
  }
]

// 稀有度配置
export const rarityConfig = {
  common: { color: '#95a5a6', name: '普通', bg: '#ecf0f1' },
  rare: { color: '#3498db', name: '稀有', bg: '#d6eaf8' },
  epic: { color: '#9b59b6', name: '史诗', bg: '#e8daef' },
  legendary: { color: '#f39c12', name: '传说', bg: '#fdebd0' }
}

/**
 * 检查并解锁成就
 * @param {Object} currentAchievements - 当前已解锁成就ID列表
 * @param {Object} stats - 用户统计数据
 * @returns {Array} 新解锁的成就列表
 */
export function checkAchievements(currentAchievements = [], stats = {}) {
  const unlockedIds = new Set(currentAchievements)
  const newlyUnlocked = []

  achievements.forEach(achievement => {
    if (!unlockedIds.has(achievement.id)) {
      if (achievement.condition(stats)) {
        newlyUnlocked.push(achievement)
      }
    }
  })

  return newlyUnlocked
}

/**
 * 获取成就进度
 * @param {String} achievementId - 成就ID
 * @param {Object} stats - 用户统计数据
 * @returns {Object} { current, target, percentage }
 */
export function getAchievementProgress(achievementId, stats = {}) {
  const achievement = achievements.find(a => a.id === achievementId)
  if (!achievement) return null

  // 根据成就类型计算进度
  let current = 0
  let target = 1

  switch (achievementId) {
    case 'first_blood':
      current = Math.min(stats.totalAnswered || 0, 1)
      target = 1
      break
    case 'perfect_10':
      current = stats.perfectRounds || 0
      target = 1
      break
    case 'combo_master':
      current = Math.min(stats.maxCombo || 0, 10)
      target = 10
      break
    case 'combo_god':
      current = Math.min(stats.maxCombo || 0, 20)
      target = 20
      break
    case 'hundred_questions':
      current = Math.min(stats.totalCorrect || 0, 100)
      target = 100
      break
    case 'master_scholar':
      current = Math.min(stats.totalCorrect || 0, 500)
      target = 500
      break
    case 'persistence':
      current = Math.min(stats.streakDays || 0, 7)
      target = 7
      break
    case 'collector':
      current = stats.achievementsCount || 0
      target = 10
      break
    case 'wrong_conqueror':
      current = Math.min(stats.wrongPracticeCorrect || 0, 10)
      target = 10
      break
    case 'all_chapters':
      current = (stats.completedChapters || []).length
      target = 20
      break
    case 'level_first_clear': {
      const completedLevels = Object.keys(stats.levelProgress || {}).filter(k => stats.levelProgress[k].completed).length
      current = Math.min(completedLevels, 1)
      target = 1
      break
    }
    case 'level_three_stars': {
      const threeStarCount = Object.values(stats.levelProgress || {}).filter(p => p.stars >= 3).length
      current = Math.min(threeStarCount, 1)
      target = 1
      break
    }
    case 'level_five_clear': {
      const completedLevels5 = Object.keys(stats.levelProgress || {}).filter(k => stats.levelProgress[k].completed).length
      current = Math.min(completedLevels5, 5)
      target = 5
      break
    }
    case 'level_ten_clear': {
      const completedLevels10 = Object.keys(stats.levelProgress || {}).filter(k => stats.levelProgress[k].completed).length
      current = Math.min(completedLevels10, 10)
      target = 10
      break
    }
    case 'streak_3':
      current = Math.min(stats.streakDays || 0, 3)
      target = 3
      break
    case 'total_100':
      current = Math.min(stats.totalAnswered || 0, 100)
      target = 100
      break
    case 'total_500':
      current = Math.min(stats.totalAnswered || 0, 500)
      target = 500
      break
    case 'timeline_first':
      current = Math.min(stats.timelineUnlocked || 0, 1)
      target = 1
      break
    case 'timeline_half': {
      const totalTimeline = stats.timelineTotal || 73
      current = Math.min(stats.timelineUnlocked || 0, Math.ceil(totalTimeline / 2))
      target = Math.ceil(totalTimeline / 2)
      break
    }
    case 'timeline_master': {
      const totalTimelineAll = stats.timelineTotal || 73
      current = Math.min(stats.timelineUnlocked || 0, totalTimelineAll)
      target = totalTimelineAll
      break
    }
    case 'speed_demon':
      current = Math.min(stats.fastRounds || 0, 1)
      target = 1
      break
    case 'accuracy_king':
      current = Math.min(stats.perfectAccuracyRounds || 0, 1)
      target = 1
      break
    case 'atlas_50':
      current = Math.min(stats.atlasCollected || 0, 50)
      target = 50
      break
    case 'atlas_150':
      current = Math.min(stats.atlasCollected || 0, 150)
      target = 150
      break
    case 'atlas_247':
      current = Math.min(stats.atlasCollected || 0, ATLAS_TOTAL)
      target = ATLAS_TOTAL
      break
    default:
      current = 0
      target = 1
  }

  return {
    current,
    target,
    percentage: Math.min(100, Math.round((current / target) * 100))
  }
}

/**
 * 计算用户统计数据
 * @param {Object} store - Pinia store 实例
 * @returns {Object} 统计数据
 */
export function calculateStats(store) {
  // 使用 answerHistory（历史记录）而非 answers（当前轮次临时数据）来计算累计统计
  const history = store.answerHistory || []
  const totalAnswered = history.length
  const totalCorrect = history.filter(a => a.isCorrect).length

  // 计算完美回合（单次答题全对）
  // 这里简化处理，实际应该在游戏结束时记录
  const perfectRounds = store.perfectRounds || 0

  // 计算时间轴解锁数量
  const timelineProgress = getUnlockProgress(store.unlockedLevels || [])

  return {
    totalAnswered,
    totalCorrect,
    maxCombo: store.maxCombo || 0,
    perfectRounds,
    achievementsCount: (store.achievements || []).length,
    streakDays: store.streakDays || 0,
    completedChapters: store.completedChapters || [],
    wrongPracticeCorrect: store.wrongPracticeCorrect || 0,
    perfectAccuracyRounds: store.perfectAccuracyRounds || 0,
    fastRounds: store.fastRounds || 0,
    levelProgress: store.levelProgress || {},
    atlasCollected: countAtlasCollected(store.levelProgress || {}),
    timelineUnlocked: timelineProgress.unlocked,
    timelineTotal: timelineProgress.total
  }
}
