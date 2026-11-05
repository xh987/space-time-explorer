/**
 * 题库加载与筛选工具模块 - uni-app 版本
 * 支持多学科：历史（七至九年级）+ 道德与法治（七至九年级）+ 地理（七至八年级）
 * 注意：本模块含全量题库数据（数 MB），仅答题链路页面（小程序分包）应引用；
 * 轻量配置请用 questionConfig.js。
 */

// ===== 静态导入 JSON 数据（APP + H5 环境直接打包）=====
// ===== 静态导入题库数据（JS 模块形式，全平台通用）=====
import historyGrade7Complete from '../quizData/history-grade7-complete.js'
import historyGrade7Lower from '../quizData/history-grade7-lower.js'
import historyGrade8Upper from '../quizData/history-grade8-upper.js'
import historyGrade8Lower from '../quizData/history-grade8-lower.js'
import moralityGrade7Upper from '../quizData/morality-grade7-upper.js'
import moralityGrade7Lower from '../quizData/morality-grade7-lower.js'
import moralityGrade8Upper from '../quizData/morality-grade8-upper.js'
import moralityGrade8Lower from '../quizData/morality-grade8-lower.js'
import moralityGrade9Upper from '../quizData/morality-grade9-upper.js'
import moralityGrade9Lower from '../quizData/morality-grade9-lower.js'
import geographyGrade7Upper from '../quizData/geography-grade7-upper.js'
import geographyGrade7Lower from '../quizData/geography-grade7-lower.js'
import geographyGrade8Upper from '../quizData/geography-grade8-upper.js'
import geographyGrade8Lower from '../quizData/geography-grade8-lower.js'
import worldHistoryGrade9Upper from '../quizData/world-history-grade9-upper.js'
import worldHistoryGrade9Lower from '../quizData/world-history-grade9-lower.js'
import biologyGrade7Upper from '../quizData/biology-grade7-upper.js'
import biologyGrade7Lower from '../quizData/biology-grade7-lower.js'
import biologyGrade8Lower from '../quizData/biology-grade8-lower.js'
import biologyGrade9Upper from '../quizData/biology-grade9-upper.js'
import biologyGrade9Lower from '../quizData/biology-grade9-lower.js'
import chemistryGrade7Lower from '../quizData/chemistry-grade7-lower.js'
import chemistryGrade8Upper from '../quizData/chemistry-grade8-upper.js'
import chemistryGrade8Lower from '../quizData/chemistry-grade8-lower.js'
import chemistryGrade9Upper from '../quizData/chemistry-grade9-upper.js'

const jsonDataMap = {
  history: {
    grade7a: historyGrade7Complete,
    grade7b: historyGrade7Lower,
    grade8a: historyGrade8Upper,
    grade8b: historyGrade8Lower,
    grade9a: worldHistoryGrade9Upper,
    grade9b: worldHistoryGrade9Lower
  },
  morality: {
    morality7a: moralityGrade7Upper,
    morality7b: moralityGrade7Lower,
    morality8a: moralityGrade8Upper,
    morality8b: moralityGrade8Lower,
    morality9a: moralityGrade9Upper,
    morality9b: moralityGrade9Lower
  },
  geography: {
    grade7a: geographyGrade7Upper,
    grade7b: geographyGrade7Lower,
    grade8a: geographyGrade8Upper,
    grade8b: geographyGrade8Lower
  },
  biology: {
    grade7a: biologyGrade7Upper,
    grade7b: biologyGrade7Lower,
    grade8b: biologyGrade8Lower,
    grade9a: biologyGrade9Upper,
    grade9b: biologyGrade9Lower
  },
  chemistry: {
    grade7b: chemistryGrade7Lower,
    grade8a: chemistryGrade8Upper,
    grade8b: chemistryGrade8Lower,
    grade9a: chemistryGrade9Upper
  }
}



// ===== 轻量配置转发（保持既有 import 路径兼容） =====
// 配置与工具函数已拆至 questionConfig.js（主包），此处整桥接，
// 答题链路页面继续从 questionLoader import 即可。
export * from '../../utils/questionConfig'

// 题库缓存（按册别缓存）
const questionCache = {
  history: {},
  morality: {},
  geography: {},
  biology: {},
  chemistry: {}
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

    const rawData = jsonDataMap[subjectId]?.[volume]

    if (!rawData) {
      console.warn(`[questionLoader] 未找到数据: ${subjectId}/${volume}`)
      return []
    }

    // 处理数据格式（可能是数组或包含 default 属性的对象）
    const raw = Array.isArray(rawData) ? rawData : (rawData.default || [])

    // 题库 tags 已是全局连续编号（七下 21–40、八下 61–80、九上 81–101、九下 102–123），
    // 与 chapterConfig/volumeConfig 一致，不再做任何二次偏移。
    data = raw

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
 * 判断册别内容状态，供页面呈现空态，避免用「题目数=0」误判为加载失败
 * @returns {'ready'|'empty'|'missing'} ready=有题；empty=数据为空；missing=未注册该册
 */
export function getVolumeAvailability(subjectId, volume) {
  const rawData = jsonDataMap[subjectId]?.[volume]
  if (!rawData) return 'missing'
  const raw = Array.isArray(rawData) ? rawData : (rawData.default || [])
  return raw.length > 0 ? 'ready' : 'empty'
}

/**
 * 加载指定学科的全部题目（按需加载该学科已挂载的所有册别）
 * @param {string} subjectId - 学科ID: 'history' | 'morality' | 'geography' | 'biology' | 'chemistry'
 */
export async function loadQuestionsBySubject(subjectId) {
  if (questionCache[subjectId] && questionCache[subjectId]._all) {
    return questionCache[subjectId]._all
  }

  try {
    let allQuestions = []
    const volumes = Object.keys(jsonDataMap[subjectId] || {})

    for (const volume of volumes) {
      const volumeQuestions = await loadQuestionsByVolume(subjectId, volume)
      allQuestions = allQuestions.concat(volumeQuestions)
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
export async function loadAllQuestions(subjectId = 'history') {
  return loadQuestionsBySubject(subjectId)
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

