/**
 * 题库加载与筛选工具模块 - uni-app 版本
 * 支持多学科：历史（七/八年级上下册）+ 道德与法治（七年级上下册）+ 地理（七/八年级上下册）
 */

// ===== 静态导入 JSON 数据（APP 环境直接打包）=====
// #ifdef APP-PLUS
import historyGrade7Complete from '../data/history-grade7-complete.json'
import historyGrade7Lower from '../data/history-grade7-lower.json'
import historyGrade8Upper from '../data/history-grade8-upper.json'
import historyGrade8Lower from '../data/history-grade8-lower.json'
import moralityGrade7Upper from '../data/morality-grade7-upper.json'
import moralityGrade7Lower from '../data/morality-grade7-lower.json'
import geographyGrade7Upper from '../data/geography-grade7-upper.json'
import geographyGrade7Lower from '../data/geography-grade7-lower.json'
import geographyGrade8Upper from '../data/geography-grade8-upper.json'
import geographyGrade8Lower from '../data/geography-grade8-lower.json'

const jsonDataMap = {
  history: {
    grade7a: historyGrade7Complete,
    grade7b: historyGrade7Lower,
    grade8a: historyGrade8Upper,
    grade8b: historyGrade8Lower
  },
  morality: {
    morality7a: moralityGrade7Upper,
    morality7b: moralityGrade7Lower
  },
  geography: {
    grade7a: geographyGrade7Upper,
    grade7b: geographyGrade7Lower,
    grade8a: geographyGrade8Upper,
    grade8b: geographyGrade8Lower
  }
}
// #endif

// ===== 小程序环境：动态加载 JSON（减少包体积）=====
// #ifdef MP-WEIXIN
const jsonFileMap = {
  history: {
    grade7a: 'history-grade7-complete.json',
    grade7b: 'history-grade7-lower.json',
    grade8a: 'history-grade8-upper.json',
    grade8b: 'history-grade8-lower.json'
  },
  morality: {
    morality7a: 'morality-grade7-upper.json',
    morality7b: 'morality-grade7-lower.json'
  },
  geography: {
    grade7a: 'geography-grade7-upper.json',
    grade7b: 'geography-grade7-lower.json',
    grade8a: 'geography-grade8-upper.json',
    grade8b: 'geography-grade8-lower.json'
  }
}

const jsonDataCache = {}

async function loadJsonData(subjectId, volume) {
  const cacheKey = `${subjectId}_${volume}`
  if (jsonDataCache[cacheKey]) {
    return jsonDataCache[cacheKey]
  }

  const fileName = jsonFileMap[subjectId]?.[volume]
  if (!fileName) return null

  try {
    const res = await new Promise((resolve, reject) => {
      uni.request({
        url: `/data/${fileName}`,
        method: 'GET',
        success: (res) => resolve(res.data),
        fail: reject
      })
    })
    jsonDataCache[cacheKey] = res
    return res
  } catch (e) {
    console.warn(`[questionLoader] 加载 JSON 失败: ${fileName}`, e)
    return null
  }
}
// #endif

// ===== 从子模块重新导出配置和工具函数 =====
export {
  subjects,
  volumeConfig,
  moralityVolumeConfig,
  geographyVolumeConfig,
  getVolumeConfig,
  historyChapterNames,
  moralityChapterNames,
  geographyChapterNames,
  getChapterNames,
  historyChapterLevelNames,
  moralityChapterLevelNames,
  geographyChapterLevelNames,
  getChapterLevelNames,
  historyUnitGroups,
  moralityUnitGroups,
  geographyUnitGroups,
  getUnitGroups,
  unitGroups,
  chapterNames,
  chapterLevelNames
} from './chapterConfig'

export {
  isLowerVolume,
  getVolumeType,
  getChapterNumber,
  parseLevelId,
  buildLevelId,
  getChapterLevels,
  getLevelQuestions,
  calculateStars,
  getUnlockedChapters,
  filterUnlockedQuestions
} from './levelUtils'

// 题库缓存（按册别缓存）
const questionCache = {
  history: {},
  morality: {}
}

// ==================== 按册别加载题库 ====================

/**
 * 加载指定册别的题目
 * @param {string} subjectId - 学科ID: 'history' | 'morality'
 * @param {string} volume - 册别: 'grade7a' | 'grade7b' | 'grade8a' | 'grade8b' | 'morality7a' | 'morality7b'
 */
export async function loadQuestionsByVolume(subjectId, volume) {
  const cacheKey = `${subjectId}_${volume}`

  if (questionCache[subjectId] && questionCache[subjectId][volume]) {
    return questionCache[subjectId][volume]
  }

  try {
    let data = []

    // #ifdef APP-PLUS
    const rawData = jsonDataMap[subjectId]?.[volume]
    // #endif
    // #ifdef MP-WEIXIN
    const rawData = await loadJsonData(subjectId, volume)
    // #endif

    if (!rawData) {
      console.warn(`[questionLoader] 未找到数据: ${subjectId}/${volume}`)
      return []
    }

    // 处理数据格式（可能是数组或包含 default 属性的对象）
    const raw = Array.isArray(rawData) ? rawData : (rawData.default || [])

    if (subjectId === 'history') {
      if (volume === 'grade7b') {
        // 七下题库的章节tag映射为第21-40课
        data = raw.map(q => {
          if (q.tags) {
            const newTags = q.tags.map(tag => {
              const match = tag.match(/^第(\d+)课$/)
              if (match) {
                return `第${parseInt(match[1]) + 20}课`
              }
              return tag
            })
            return { ...q, tags: newTags }
          }
          return q
        })
      } else {
        data = raw
      }
    } else {
      // morality, geography 等学科直接使用原始数据
      data = raw
    }

    if (!questionCache[subjectId]) {
      questionCache[subjectId] = {}
    }
    questionCache[subjectId][volume] = data
    return data
  } catch (error) {
    console.error(`加载 ${subjectId} ${volume} 题库失败:`, error)
    return []
  }
}

/**
 * 加载指定学科的全部题目（按需加载所有册别）
 * @param {string} subjectId - 学科ID: 'history' | 'morality'
 */
export async function loadQuestionsBySubject(subjectId) {
  if (questionCache[subjectId] && questionCache[subjectId]._all) {
    return questionCache[subjectId]._all
  }

  try {
    let allQuestions = []

    if (subjectId === 'history') {
      const grade7a = await loadQuestionsByVolume('history', 'grade7a')
      const grade7b = await loadQuestionsByVolume('history', 'grade7b')
      const grade8a = await loadQuestionsByVolume('history', 'grade8a')
      const grade8b = await loadQuestionsByVolume('history', 'grade8b')
      allQuestions = [...grade7a, ...grade7b, ...grade8a, ...grade8b]
    } else if (subjectId === 'morality') {
      const morality7a = await loadQuestionsByVolume('morality', 'morality7a')
      const morality7b = await loadQuestionsByVolume('morality', 'morality7b')
      allQuestions = [...morality7a, ...morality7b]
    }

    if (!questionCache[subjectId]) {
      questionCache[subjectId] = {}
    }
    questionCache[subjectId]._all = allQuestions
    return allQuestions
  } catch (error) {
    console.error(`加载${subjectId}题库失败:`, error)
    return []
  }
}

/**
 * 兼容旧接口：加载全部题目（默认历史学科）
 */
export async function loadAllQuestions() {
  return loadQuestionsBySubject('history')
}

/**
 * 根据条件筛选题目
 */
export function filterQuestions(questions, options = {}) {
  let filtered = [...questions]

  if (options.chapter) {
    filtered = filtered.filter(q =>
      q.tags && q.tags.includes(options.chapter)
    )
  }

  if (options.difficulty) {
    filtered = filtered.filter(q => q.difficulty === options.difficulty)
  }

  if (options.type) {
    filtered = filtered.filter(q => q.type === options.type)
  }

  if (options.shuffle !== false) {
    filtered = shuffleArray(filtered)
  }

  if (options.count && options.count > 0) {
    filtered = filtered.slice(0, options.count)
  }

  return filtered
}

/**
 * 获取所有章节列表
 */
export function getChapterList(questions) {
  const chapterMap = new Map()

  questions.forEach(q => {
    if (!q.tags) return
    const chapterTag = q.tags.find(t => t.startsWith('第') && t.includes('课'))
    if (chapterTag && !chapterMap.has(chapterTag)) {
      chapterMap.set(chapterTag, { tag: chapterTag, count: 0 })
    }
    if (chapterTag) {
      chapterMap.get(chapterTag).count++
    }
  })

  return Array.from(chapterMap.values())
}

// ==================== 工具函数 ====================

function shuffleArray(array) {
  const arr = [...array]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export const typeNames = {
  choice: '选择题',
  fill: '填空题',
  judge: '判断题'
}

export const difficultyNames = {
  1: '简单',
  2: '中等',
  3: '困难'
}
