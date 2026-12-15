/**
 * 题库加载与筛选题工具模块 - uni-app 版本
 * 支持多学科：历史、道德与法治、地理（生物/化学数据保留但默认隐藏）
 *
 * 题库本体不再随主包内联：
 * - H5：由 quizAssetLoader 按册下载 static/quiz/<id>.<hash>.json
 * - 小程序：由 quizStaticData 静态导入（条件编译，仅小程序构建包含）
 * 轻量配置仍从 questionConfig.js 转发。
 */

import { getBookEntry, getSubjectVolumes, getBookAvailability } from './quizBooks'

// #ifdef H5
import { loadBookAsset, loadBookIndex, getBookAssetError, getBookIndexError } from './quizAssetLoader'
import { onContentChanged } from '../../utils/appUpdate/contentStore'
// #endif
// #ifndef H5
import { loadStaticBook } from './quizStaticData'
// #endif

// ===== 轻量配置转发（保持既有 import 路径兼容） =====
export * from '../../utils/questionConfig'

// 题库缓存（按册别缓存内存数组）
const questionCache = {
  history: {},
  morality: {},
  geography: {},
  biology: {},
  chemistry: {}
}

// #ifdef H5
// 内容包切换后，题目聚合缓存也要失效，否则页面仍拿到旧数组
function resetQuestionCache() {
  Object.keys(questionCache).forEach((subject) => {
    questionCache[subject] = {}
  })
}
onContentChanged(resetQuestionCache)
// #endif

async function readBook(subjectId, volume, options = {}) {
  // #ifdef H5
  return loadBookAsset(subjectId, volume, options)
  // #endif
  // #ifndef H5
  const entry = getBookEntry(subjectId, volume)
  return entry ? loadStaticBook(entry.id) : []
  // #endif
}

// 页面空态需要区分原因时用：silent 关掉全局弹窗，由页面自己给下载/重试入口
export function getVolumeLoadError(subjectId, volume) {
  // #ifdef H5
  return getBookAssetError(subjectId, volume)
  // #endif
  // #ifndef H5
  return null
  // #endif
}

export function getVolumeIndexError(subjectId, volume) {
  // #ifdef H5
  return getBookIndexError(subjectId, volume)
  // #endif
  // #ifndef H5
  return null
  // #endif
}

// ==================== 按册别加载题库 ====================

/**
 * 加载指定册别的题目
 * @param {string} subjectId - 学科ID: 'history' | 'morality' | 'geography'
 * @param {string} volume - 册别: 'grade7a' | 'grade7b' | ...
 */
export async function loadQuestionsByVolume(subjectId, volume, options = {}) {
  const cacheKey = `${subjectId}_${volume}`

  if (questionCache[subjectId] && questionCache[subjectId][volume]) {
    return questionCache[subjectId][volume]
  }

  try {
    const data = await readBook(subjectId, volume, options)

    // 空数组代表下载失败或内容为空：不写缓存，保证「重试」会真正重新请求
    if (Array.isArray(data) && data.length > 0) {
      if (!questionCache[subjectId]) questionCache[subjectId] = {}
      questionCache[subjectId][volume] = data
    }
    return Array.isArray(data) ? data : []
  } catch (error) {
    console.error(`加载 ${subjectId} ${volume} 题库失败:`, error)
    return []
  }
}

/**
 * 只取「章节标签 → 题数」的轻量统计，供选册页显示进度。
 * H5 拉取每册几百字节的索引文件；小程序题库已静态打包，直接从内存统计，不产生网络请求。
 * @returns {Promise<Object>} 形如 { '第1课': 12 }
 */
export async function loadVolumeChapterCounts(subjectId, volume) {
  // #ifdef H5
  return loadBookIndex(subjectId, volume)
  // #endif
  // #ifndef H5
  const data = await loadQuestionsByVolume(subjectId, volume)
  const counts = {}
  if (Array.isArray(data)) {
    data.forEach(q => {
      if (!Array.isArray(q.tags)) return
      q.tags.forEach(tag => {
        // 兼容带册前缀的学科 tag（如化学「八上第17节」）；当前无调用方，仅防将来接回
        if (typeof tag === 'string' && /^(?:[^\d第]*)?第\d+[课节]$/.test(tag)) {
          counts[tag] = (counts[tag] || 0) + 1
        }
      })
    })
  }
  return counts
  // #endif
}

/**
 * 判断册别内容状态，供页面呈现空态，避免用「题目数=0」误判为加载失败
 * @returns {'ready'|'empty'|'missing'} ready=有题；empty=数据为空；missing=未注册该册
 */
export function getVolumeAvailability(subjectId, volume) {
  return getBookAvailability(subjectId, volume)
}

/**
 * 加载指定学科的全部题目（按需加载该学科已挂载的所有册别）
 * @param {string} subjectId - 'history' | 'morality' | 'geography' | 'biology' | 'chemistry'
 */
export async function loadQuestionsBySubject(subjectId) {
  if (questionCache[subjectId] && questionCache[subjectId]._all) {
    return questionCache[subjectId]._all
  }

  try {
    let allQuestions = []
    let hasFailure = false
    const volumes = getSubjectVolumes(subjectId)

    for (const item of volumes) {
      const volumeQuestions = await loadQuestionsByVolume(subjectId, item.volume)
      // 单册失败时本次聚合是残缺的：不能写缓存，否则恢复网络后整会话都拿旧结果
      if (getVolumeLoadError(subjectId, item.volume)) hasFailure = true
      allQuestions = allQuestions.concat(volumeQuestions)
    }

    // 空或残缺聚合一律不缓存，保证断网恢复后下一次进入会真正重新请求
    if (!hasFailure && allQuestions.length > 0) {
      if (!questionCache[subjectId]) {
        questionCache[subjectId] = {}
      }
      questionCache[subjectId]._all = allQuestions
    }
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
