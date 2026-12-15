/**
 * 智能学习分析系统
 * 分析用户答题数据，提供个性化推荐
 */

import { chapterNames, unitGroups, getVolumeConfig, getChapterNames, parseLevelId } from './questionConfig'
import { buildLevelId, buildChapterTag, getChapterNumber } from './levelUtils'
import { isSubjectVisible } from './subjectVisibility'
import { getLearnedChapterKeys } from './learnedScope'
import { getDueReviewItems, getReviewDailyStats, getQuestionSubjectId } from './reviewQueue'
import { buildWeakPointsFromWrong, subjectNameOf } from './weakPoints'
import { getLocalDateKey } from './localDate'

/**
 * 按章节统计答题数据（公共函数）
 * 支持两种数据格式：
 *   1. answers 格式：{ question: { tags: [...] }, isCorrect }
 *   2. answerHistory 格式：{ chapter: '第X课...', isCorrect }
 * @param {Array} answers - 答题记录
 * @returns {Object} { [chapterTag]: { tag, total, correct, wrong } }
 */
function getChapterStats(answers) {
  const stats = {}
  answers.forEach(record => {
    // 优先从 question.tags 提取章节标签，回退到 chapter 字段
    let chapterTag
    if (record.question?.tags) {
      // 统一走 levelUtils 的章节号解析：兼容化学带册前缀的「八上第17节」
      chapterTag = record.question.tags.find(t => getChapterNumber(t) > 0)
    } else if (record.chapter) {
      chapterTag = record.chapter
    }
    if (!chapterTag) return

    if (!stats[chapterTag]) {
      stats[chapterTag] = { tag: chapterTag, total: 0, correct: 0, wrong: 0 }
    }
    stats[chapterTag].total++
    if (record.isCorrect) {
      stats[chapterTag].correct++
    } else {
      stats[chapterTag].wrong++
    }
  })
  return stats
}

/**
 * 分析薄弱章节
 * @param {Array} answers - 答题记录
 * @returns {Array} 薄弱章节列表（按错误率排序）
 */
export function analyzeWeakChapters(answers = []) {
  if (answers.length === 0) return []

  const chapterStats = getChapterStats(answers)

  // 计算正确率并筛选（至少答过3题才统计）
  const result = Object.values(chapterStats)
    .filter(stat => stat.total >= 3)
    .map(stat => ({
      ...stat,
      accuracy: Math.round((stat.correct / stat.total) * 100),
      name: chapterNames[stat.tag] || stat.tag
    }))
    .sort((a, b) => a.accuracy - b.accuracy) // 按正确率升序（低的在前）

  return result
}

/**
 * 分析薄弱知识点
 * @param {Array} wrongQuestions - 错题本
 * @returns {Array} 薄弱知识点列表
 */
export function analyzeWeakPoints(wrongQuestions = []) {
  if (wrongQuestions.length === 0) return []

  // 按知识点标签统计（非章节标签）
  const pointStats = {}

  wrongQuestions.forEach(q => {
    if (!q.tags) return

    q.tags.forEach(tag => {
      // 跳过章节标签：与 getChapterStats 共用同一解析，兼容「八上第17节」
      if (getChapterNumber(tag) > 0) return

      if (!pointStats[tag]) {
        pointStats[tag] = { tag, count: 0 }
      }
      pointStats[tag].count++
    })
  })

  return Object.values(pointStats)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5) // 取前5个薄弱点
}

/**
 * 生成个性化推荐
 * @param {Object} store - Pinia store
 * @returns {Object} 推荐内容
 */
export function generateRecommendations(store) {
  // 使用 answerHistory（全部历史答题记录）而非 answers（仅当前轮次）
  const answers = store.answerHistory || []
  const wrongQuestions = store.wrongQuestions || []

  const recommendations = {
    // 薄弱章节推荐
    weakChapters: analyzeWeakChapters(answers).slice(0, 3),

    // 薄弱知识点
    weakPoints: analyzeWeakPoints(wrongQuestions),

    // 推荐练习模式
    suggestedMode: null,

    // 推荐章节
    suggestedChapters: [],

    // 学习建议
    advice: ''
  }

  // 决定推荐模式
  if (wrongQuestions.length >= 5) {
    recommendations.suggestedMode = 'wrong'
    recommendations.advice = '你有较多错题等待复习，建议先进行错题重练'
  } else if (recommendations.weakChapters.length > 0) {
    recommendations.suggestedMode = 'chapter'
    recommendations.suggestedChapters = recommendations.weakChapters.map(c => c.tag)
    const weakName = recommendations.weakChapters[0].name
    recommendations.advice = `你在「${weakName}」章节正确率较低，建议针对性练习`
  } else if (answers.length < 10) {
    recommendations.suggestedMode = 'random'
    recommendations.advice = '刚开始学习，建议随机练习熟悉题型'
  } else {
    recommendations.suggestedMode = 'daily'
    recommendations.advice = '表现不错！坚持每日挑战保持状态'
  }

  return recommendations
}

// ==================== 定向推荐（册 + 课 + 关） ====================

// 题目标识前缀 -> 学科；题库 id 形如 ls-7a-1-1-q001 / md-8b-37-001 / geo-7a-17-q01
const QUESTION_ID_SUBJECTS = {
  ls: 'history',
  wh: 'history',
  md: 'morality',
  geo: 'geography',
  bio: 'biology',
  chem: 'chemistry'
}

function parseQuestionChapter(question) {
  const id = question && question.id
  if (typeof id !== 'string') return null
  const match = id.match(/^(ls|wh|md|geo|bio|chem)-(\d+[a-z]*)-(\d+)-/)
  if (!match) return null
  const subjectId = QUESTION_ID_SUBJECTS[match[1]]
  const chapter = parseInt(match[3], 10)
  if (!subjectId || !chapter) return null
  // 历史题 id 带关卡号（ls-...-第N课-第M关-qXXX）；其余学科题号里没有关卡段，
  // 返回 0 交给调用方用该课学习进度回退，不能在这里填死第 1 关
  let level = 0
  if (match[1] === 'ls') {
    const levelMatch = id.match(/^ls-\d+[a-z]*-(\d+)-(\d+)-q/)
    if (levelMatch && levelMatch[1] === match[3]) level = parseInt(levelMatch[2], 10)
  }
  return { subjectId, chapter, level }
}

function getVolumeIdByChapter(subjectId, chapter) {
  const config = getVolumeConfig(subjectId) || {}
  for (const volume of Object.keys(config)) {
    const range = config[volume] && config[volume].chapterRange
    if (range && chapter >= range[0] && chapter <= range[1]) return volume
  }
  return ''
}

function buildRecommendTarget(subjectId, chapter, level, reason) {
  if (!subjectId || !chapter || !level || level < 1) return null
  // 生物、化学关闭时不生成推荐目标，避免首页出现未开放学科
  if (!isSubjectVisible(subjectId)) return null
  const volume = getVolumeIdByChapter(subjectId, chapter)
  if (!volume) return null
  const volumeConfig = getVolumeConfig(subjectId)[volume] || {}
  const chapterTag = buildChapterTag(chapter, subjectId)
  const chapterName = (getChapterNames(subjectId) || {})[chapterTag] || chapterTag
  const volumeName = volumeConfig.shortName || volumeConfig.name || volume
  const levelId = buildLevelId(chapter, level, subjectId)
  return {
    subject: subjectId,
    volume,
    volumeName,
    chapter,
    chapterTag,
    chapterName,
    level,
    levelId,
    reason,
    desc: `${volumeName} · ${chapterTag} · 第${level}关`
  }
}

// 世界史（wh-）/九上九下题号不含关卡段：改用该课已有进度里最高的一关，
// 不再一律落到第 1 关；完全没有进度时才回退第 1 关
function progressLevelOf(store, subjectId, chapter) {
  const progress = (store && store.levelProgress) || {}
  let best = 0
  Object.keys(progress).forEach((id) => {
    const parsed = parseLevelId(id)
    if (!parsed || parsed.subjectId !== subjectId || parsed.chapter !== chapter) return
    if (parsed.level > best) best = parsed.level
  })
  return best
}

// 到期错题的题号集合：只有队列里确实排了复习才按「到期」筛，
// 老档还没播种队列（items 为空）时返回 null，退回整本错题，避免直接判成无错题
function getDueWrongIds(store) {
  const queue = store && store.reviewQueue
  const items = queue && queue.items
  if (!items || Object.keys(items).length === 0) return null
  const today = typeof store.getTodayStr === 'function' ? store.getTodayStr() : ''
  return new Set(getDueReviewItems(queue, today, Infinity).map(item => item.q))
}

// 错题记录：取最近一条可定位、且落在已学范围内的到期错题
function getWrongTarget(store, scope) {
  const wrongQuestions = Array.isArray(store.wrongQuestions) ? store.wrongQuestions : []
  const dueIds = getDueWrongIds(store)
  for (const question of wrongQuestions) {
    if (dueIds && !dueIds.has(question.id)) continue
    const location = parseQuestionChapter(question)
    if (!location) continue
    if (!scope.keys.has(`${location.subjectId}|${location.chapter}`)) continue
    // 题号能定位关卡就直接用；不能定位（level=0）时用该课最高进度关，最后才回退第 1 关
    const level = location.level > 0
      ? location.level
      : (progressLevelOf(store, location.subjectId, location.chapter) || 1)
    const target = buildRecommendTarget(location.subjectId, location.chapter, level, 'wrong')
    if (target) return target
  }
  return null
}

// 课次进度：优先未完成关；已完成则同课下一关；同课无下一关且下一课已学时进下一课；否则回本关复习
function getProgressTarget(store, scope) {
  const progress = store.levelProgress || {}
  const ids = Object.keys(progress)
  if (ids.length === 0) return null

  ids.sort((a, b) => {
    const timeA = progress[b].lastPlayed || progress[b].completedAt || 0
    const timeB = progress[a].lastPlayed || progress[a].completedAt || 0
    return timeA - timeB
  })

  const scopeKeys = scope.keys
  const unlocked = Array.isArray(store.unlockedLevels) ? store.unlockedLevels : []
  const isDone = (id) => !!(progress[id] && progress[id].completed)

  for (const id of ids) {
    const parsed = parseLevelId(id)
    if (!parsed.chapter || !parsed.level) continue
    if (!scope.keys.has(`${parsed.subjectId}|${parsed.chapter}`)) continue
    const item = progress[id] || {}

    if (!item.completed) {
      return buildRecommendTarget(parsed.subjectId, parsed.chapter, parsed.level, 'resume')
    }

    // 同课后续关：跳过已通关的关，别把末关通关的人又推回已通关的 1-2
    let next = null
    for (let lv = parsed.level + 1; lv <= 3; lv++) {
      const cand = buildRecommendTarget(parsed.subjectId, parsed.chapter, lv, 'next')
      if (cand && unlocked.includes(cand.levelId) && !isDone(cand.levelId)) {
        next = cand
        break
      }
    }
    if (!next && scopeKeys.has(`${parsed.subjectId}|${parsed.chapter + 1}`)) {
      // 只有「下一课」也在已学范围内时才跨课，避免把孩子推到没学过的内容
      const cand = buildRecommendTarget(parsed.subjectId, parsed.chapter + 1, 1, 'next')
      if (cand && unlocked.includes(cand.levelId) && !isDone(cand.levelId)) next = cand
    }
    if (next) return next
    // 全部已通关：在同学科里取「时间最新，其次课次最高」的一关复习；
    // 老档时间戳全缺（都是 0）时也不会一律回落到第 1 课第 1 关
    let reviewTarget = buildRecommendTarget(parsed.subjectId, parsed.chapter, parsed.level, 'review')
    let bestTime = Math.max(Number(item.lastPlayed) || 0, Number(item.completedAt) || 0)
    ids.forEach((otherId) => {
      const other = parseLevelId(otherId)
      if (!other.chapter || !other.level || other.subjectId !== parsed.subjectId) return
      const otherItem = progress[otherId] || {}
      if (!otherItem.completed) return
      const time = Math.max(Number(otherItem.lastPlayed) || 0, Number(otherItem.completedAt) || 0)
      const higher = other.chapter > parsed.chapter ||
        (other.chapter === parsed.chapter && other.level > parsed.level)
      if (time > bestTime || (time === bestTime && higher)) {
        const cand = buildRecommendTarget(other.subjectId, other.chapter, other.level, 'review')
        if (cand) {
          reviewTarget = cand
          bestTime = time
        }
      }
    })
    return reviewTarget
  }
  return null
}

function getLastPlayedSubject(progress) {
  let subjectId = ''
  let latest = -1
  Object.keys(progress || {}).forEach(id => {
    const parsed = parseLevelId(id)
    if (!parsed.chapter || !parsed.level) return
    const item = progress[id] || {}
    const time = Math.max(Number(item.lastPlayed) || 0, Number(item.completedAt) || 0)
    if (time > latest) {
      latest = time
      subjectId = parsed.subjectId
    }
  })
  return subjectId
}

// 最近游玩关卡（含册/课/关）：只取 progress 里时间最新且可定位的一条
function getLastPlayedLevel(progress) {
  let latest = -1
  let found = null
  Object.keys(progress || {}).forEach((id) => {
    const parsed = parseLevelId(id)
    if (!parsed.chapter || !parsed.level) return
    const item = progress[id] || {}
    const time = Math.max(Number(item.lastPlayed) || 0, Number(item.completedAt) || 0)
    if (time >= latest) {
      latest = time
      found = { ...parsed, time }
    }
  })
  return found
}

/**
 * 最近游玩学科内，按课次/关卡升序找第一个已解锁但未通关的关卡。
 * 同册优先推进：从最近游玩的那一册开始，先找该册「当前关之后」的未通关关，
 * 本册没有了才按册顺序换下一册，不再回落到本科第 1 课。
 * 全部通关时返回 null，由调用方给出明确兜底。
 */
export function findNextIncompleteLevel(store) {
  if (!store) return null
  const progress = store.levelProgress || {}
  const unlocked = Array.isArray(store.unlockedLevels) ? store.unlockedLevels : []
  const last = getLastPlayedLevel(progress)
  const subjectId = (last && last.subjectId) || getLastPlayedSubject(progress) || 'history'
  const volumes = Object.keys(getVolumeConfig(subjectId) || {})
  const lastVolume = last ? getVolumeIdByChapter(subjectId, last.chapter) : ''
  const lastIndex = lastVolume ? volumes.indexOf(lastVolume) : -1
  // 册优先级：以最近游玩册为起点轮转（本册 0，后续册依次，已过册排最后）
  const volumeRank = (volume) => {
    const index = volumes.indexOf(volume)
    if (index < 0) return volumes.length
    if (lastIndex < 0) return index
    return (index - lastIndex + volumes.length) % volumes.length
  }
  const isAhead = (parsed, volume) => {
    if (!last || !lastVolume || volume !== lastVolume) return 0
    return (parsed.chapter > last.chapter
      || (parsed.chapter === last.chapter && parsed.level > last.level)) ? 0 : 1
  }
  const candidates = []
  unlocked.forEach((id) => {
    const parsed = parseLevelId(id)
    if (!parsed.chapter || !parsed.level) return
    if (parsed.subjectId !== subjectId) return
    const item = progress[id] || {}
    if (item.completed) return
    candidates.push({ parsed, volume: getVolumeIdByChapter(subjectId, parsed.chapter) })
  })
  candidates.sort((a, b) => {
    const va = volumeRank(a.volume)
    const vb = volumeRank(b.volume)
    if (va !== vb) return va - vb
    const fa = isAhead(a.parsed, a.volume)
    const fb = isAhead(b.parsed, b.volume)
    if (fa !== fb) return fa - fb
    return a.parsed.chapter - b.parsed.chapter || a.parsed.level - b.parsed.level
  })
  // 旧存档可能残留已不存在的册/节 id（如 chem-7-1）：跳过无法定位的候选，
  // 不能让排在最前面的无效 id 把整条兜底链判空、把已解锁的 17-1 挡住
  for (const next of candidates) {
    const target = buildRecommendTarget(subjectId, next.parsed.chapter, next.parsed.level, 'next')
    if (target) return target
  }
  return null
}

/**
 * 某一关通关后的「继续闯关」目标：同科同册顺序往后，第一个已解锁且未通关的关卡。
 * 不再把当前关（或更早的关）当成继续目标：重新打旧关时也不会被送回原地。
 * 已通关的后续关直接跳过；到册末会自然跨到下一册（由 buildRecommendTarget 定位册别）。
 * 找不到可继续的关卡时返回 null，调用方回落到地图。
 */
export function findNextLevelAfter(store, levelId) {
  if (!store || !levelId) return null
  const parsed = parseLevelId(String(levelId).replace(/-speed$/, ''))
  if (!parsed.chapter || !parsed.level) return null
  const unlocked = Array.isArray(store.unlockedLevels) ? store.unlockedLevels : []
  const progress = store.levelProgress || {}
  // 每课固定 3 关；最多扫 80 个候选，兜住配置里尚未覆盖的占位课
  let chapter = parsed.chapter
  let level = parsed.level
  for (let guard = 0; guard < 80; guard++) {
    level += 1
    if (level > 3) {
      chapter += 1
      level = 1
    }
    const id = buildLevelId(chapter, level, parsed.subjectId)
    if (!unlocked.includes(id)) continue
    if (progress[id] && progress[id].completed) continue
    return buildRecommendTarget(parsed.subjectId, chapter, level, 'next')
  }
  return null
}

// 全部通关兜底：复习最近玩过的那一关，不再一律回第 1 课（末关通关后会被送回已通关的第 1 关）
function getAllClearTarget(store) {
  const progress = store.levelProgress || {}
  const subjectId = getLastPlayedSubject(progress) || 'history'
  let latestId = ''
  let latest = -1
  Object.keys(progress).forEach((id) => {
    const parsed = parseLevelId(id)
    if (!parsed.chapter || !parsed.level) return
    if (parsed.subjectId !== subjectId) return
    const item = progress[id] || {}
    const time = Math.max(Number(item.lastPlayed) || 0, Number(item.completedAt) || 0)
    if (time >= latest) {
      latest = time
      latestId = id
    }
  })
  if (latestId) {
    const parsed = parseLevelId(latestId)
    const recent = buildRecommendTarget(subjectId, parsed.chapter, parsed.level, 'all-clear')
    if (recent) return { ...recent, desc: `全部通关 · 复习${recent.chapterTag}·第${recent.level}关` }
  }
  const target = buildRecommendTarget(subjectId, 1, 1, 'all-clear')
  if (!target) return null
  return { ...target, desc: '全部通关 · 复习第 1 课' }
}

// 无错题、无进度：回到历史第一课第一关（默认解锁）
function getDefaultTarget(store, forceHistoryFirst) {
  if (forceHistoryFirst) return buildRecommendTarget('history', 1, 1, 'start')
  const unlocked = Array.isArray(store.unlockedLevels) ? store.unlockedLevels : []
  if (unlocked.includes('1-1') || unlocked.length === 0) {
    return buildRecommendTarget('history', 1, 1, 'start')
  }
  for (const id of unlocked) {
    const parsed = parseLevelId(id)
    if (!parsed.chapter || !parsed.level) continue
    const target = buildRecommendTarget(parsed.subjectId, parsed.chapter, parsed.level, 'start')
    if (target) return target
  }
  return null
}

/**
 * 生成可直达的推荐关卡（册 + 课 + 关三级）
 * 只在已学范围内推荐：错题（限已学课）-> 课次进度（下一关/复习）-> 空范围回历史第一课
 * @param {Object} store - Pinia store
 * @returns {Object|null} 推荐目标；无法定位时返回 null，由页面显示空态
 */
export function recommendNextLevel(store) {
  if (!store) return null
  const scope = { keys: getLearnedChapterKeys(store) }
  // 优先级：到期错题 -> 下一个未通关 -> 已学范围进度复习 -> 空范围回历史第一课。
  // 错题放最前：不能在「有错题要补」时被下一个未通关或 all-clear 抢走目标
  if (scope.keys.size > 0) {
    const wrong = getWrongTarget(store, scope)
    if (wrong) return wrong
  }
  const next = findNextIncompleteLevel(store)
  if (next) return next
  if (scope.keys.size === 0) {
    // 0 进度：固定回历史七上第 1 课，不遍历 unlockedLevels（默认解锁会指向未学册）
    return getDefaultTarget(store, true)
  }
  return getProgressTarget(store, scope) || getAllClearTarget(store) || getDefaultTarget(store, false)
}

// ==================== 首页「下一步做什么」推荐 ====================
// 组合已有能力：到期复习 / 薄弱知识点重练 / 错题本 / 未通关关卡 / 久未练习的学科。
// 只读 store，不改答题、复习与金币结算；展示/点击反馈只用于降权，避免同一条常驻。

const RECOMMEND_FEEDBACK_KEY = 'ste_recommend_state_v1'
const RECOMMEND_MAX = 3
const DAY_MS = 24 * 60 * 60 * 1000

function readRecommendStorage(key) {
  try {
    if (typeof uni === 'undefined') return null
    return uni.getStorageSync(key)
  } catch (e) {
    return null
  }
}

function writeRecommendStorage(key, value) {
  try {
    if (typeof uni === 'undefined') return
    uni.setStorageSync(key, value)
  } catch (e) {
    /* 反馈写失败不影响推荐 */
  }
}

function emptyFeedback() {
  return { v: 1, topDates: {}, clicked: {} }
}

export function readRecommendFeedback() {
  const raw = readRecommendStorage(RECOMMEND_FEEDBACK_KEY)
  let parsed = raw
  try {
    if (typeof raw === 'string') parsed = JSON.parse(raw)
  } catch (e) {
    parsed = null
  }
  // 兼容个别平台把 setStorageSync 的值包成 { type, data } 的形态
  if (parsed && parsed.data !== undefined && parsed.topDates === undefined) {
    try {
      parsed = typeof parsed.data === 'string' ? JSON.parse(parsed.data) : parsed.data
    } catch (e) {
      parsed = null
    }
  }
  if (!parsed || typeof parsed !== 'object') return emptyFeedback()
  return {
    v: 1,
    topDates: parsed.topDates && typeof parsed.topDates === 'object' ? parsed.topDates : {},
    clicked: parsed.clicked && typeof parsed.clicked === 'object' ? parsed.clicked : {}
  }
}

function daysBetween(fromKey, toKey) {
  if (!fromKey || !toKey) return 0
  const from = new Date(`${fromKey}T00:00:00`)
  const to = new Date(`${toKey}T00:00:00`)
  if (isNaN(from.getTime()) || isNaN(to.getTime())) return 0
  return Math.max(0, Math.round((to - from) / DAY_MS))
}

function tsDayKey(ts) {
  const value = Number(ts) || 0
  return value > 0 ? getLocalDateKey(value) : ''
}

// 展示疲劳：近 3 天当过第一名、或刚点过，都降权；只影响排序，不删候选
function feedbackPenalty(key, feedback, today) {
  if (!key || !feedback) return 0
  let penalty = 0
  const dates = Array.isArray(feedback.topDates[key]) ? feedback.topDates[key] : []
  dates.forEach((date) => {
    if (date && date < today && daysBetween(date, today) <= 3) penalty += 8
  })
  const clickedAt = Number(feedback.clicked[key]) || 0
  if (clickedAt > 0) {
    const hours = (Date.now() - clickedAt) / 3600000
    if (hours < 24) penalty += 32
    else if (hours < 72) penalty += 14
  }
  return penalty
}

export function markRecommendShown(list, today) {
  if (!Array.isArray(list) || list.length === 0) return
  const key = list[0] && list[0].key
  if (!key || !today) return
  const feedback = readRecommendFeedback()
  const dates = Array.isArray(feedback.topDates[key]) ? feedback.topDates[key].slice() : []
  if (!dates.includes(today)) {
    dates.push(today)
    feedback.topDates[key] = dates.slice(-4)
    writeRecommendStorage(RECOMMEND_FEEDBACK_KEY, feedback)
  }
}

export function markRecommendClicked(key) {
  if (!key) return
  const feedback = readRecommendFeedback()
  feedback.clicked[key] = Date.now()
  // 只保留最近 20 个点击键，避免反馈无限增长
  const keys = Object.keys(feedback.clicked)
  if (keys.length > 20) {
    keys.sort((a, b) => feedback.clicked[b] - feedback.clicked[a])
      .slice(20)
      .forEach((old) => { delete feedback.clicked[old] })
  }
  writeRecommendStorage(RECOMMEND_FEEDBACK_KEY, feedback)
}

// 某学科最近一次真实活动：关卡时间戳与题目作答时间取大
function lastActivityOfSubject(store, subjectId) {
  let latest = 0
  const progress = (store && store.levelProgress) || {}
  Object.keys(progress).forEach((id) => {
    const parsed = parseLevelId(id)
    if (!parsed || parsed.subjectId !== subjectId) return
    const item = progress[id] || {}
    latest = Math.max(latest, Number(item.lastPlayed) || 0, Number(item.completedAt) || 0)
  })
  const stats = (store && store.questionStats) || {}
  Object.keys(stats).forEach((qid) => {
    if (getQuestionSubjectId(qid) !== subjectId) return
    latest = Math.max(latest, Number(stats[qid] && stats[qid].lastAnswered) || 0)
  })
  return latest
}

// 薄弱点最近练过没有：同知识点的错题/作答时间取大
function weakPointLastTouched(store, label) {
  let latest = 0
  const wrong = Array.isArray(store && store.wrongQuestions) ? store.wrongQuestions : []
  const stats = (store && store.questionStats) || {}
  wrong.forEach((q) => {
    if (!q || !Array.isArray(q.tags) || !q.tags.includes(label)) return
    const stat = stats[q.id] || {}
    latest = Math.max(
      latest,
      Number(q.lastWrongTime) || 0,
      Number(stat.lastAnswered) || 0
    )
  })
  return latest
}

function levelCandidate(target, icon, title, score) {
  if (!target) return null
  return {
    key: 'level:' + target.levelId,
    icon,
    title,
    meta: target.desc,
    score,
    action: { type: 'level', target }
  }
}

// 最近一局没做完的关卡：优先让用户接着上次的进度，而不是跳到更后面的关
function findResumeTarget(store) {
  const progress = (store && store.levelProgress) || {}
  let best = null
  Object.keys(progress).forEach((id) => {
    const parsed = parseLevelId(id)
    if (!parsed || !parsed.chapter || !parsed.level) return
    if (!isSubjectVisible(parsed.subjectId)) return
    const item = progress[id] || {}
    if (item.completed) return
    if (!(Number(item.currentIndex) > 0)) return
    const time = Math.max(Number(item.lastPlayed) || 0, Number(item.completedAt) || 0)
    if (!best || time > best.time) best = { parsed, time }
  })
  if (!best) return null
  return buildRecommendTarget(best.parsed.subjectId, best.parsed.chapter, best.parsed.level, 'resume')
}

/**
 * 生成首页 1-3 条可直接执行的建议。
 * @param {Object} store Pinia game store
 * @param {Object} options { today, totalCorrect, reviewStats, feedback }
 * @returns {Array} 按优先级降序的推荐项
 */
export function buildHomeRecommendations(store, options = {}) {
  if (!store) return []
  const today = options.today || (typeof store.getTodayStr === 'function' ? store.getTodayStr() : getLocalDateKey())
  const totalCorrect = Math.max(0, Number(options.totalCorrect) || 0)
  const feedback = options.feedback || emptyFeedback()
  const reviewStats = options.reviewStats || getReviewDailyStats(
    store.reviewQueue,
    today,
    typeof store.reviewAnsweredToday === 'number' ? store.reviewAnsweredToday : 0
  )
  const scopeKeys = getLearnedChapterKeys(store)
  const progress = store.levelProgress || {}
  const candidates = []
  const usedLevelIds = new Set()

  const pushLevel = (candidate) => {
    if (!candidate || !candidate.action || !candidate.action.target) return
    const levelId = candidate.action.target.levelId
    if (usedLevelIds.has(levelId)) return
    usedLevelIds.add(levelId)
    candidates.push(candidate)
  }

  // 1) 到期复习：时间敏感，最高优先；今天额度做完就不再出现
  if (reviewStats && reviewStats.remaining > 0) {
    candidates.push({
      key: 'review',
      icon: '🔁',
      title: `复习到期 ${reviewStats.remaining} 题`,
      meta: reviewStats.backlog > 0 ? `积压 ${reviewStats.backlog} 题` : '间隔重复 · 今天清一轮',
      score: 100 + Math.min(20, reviewStats.remaining),
      action: { type: 'review' }
    })
  }

  // 2) 薄弱知识点：错误率高且最近没练的优先；已掌握（错误率很低）不再推荐
  const weakList = buildWeakPointsFromWrong(store.wrongQuestions, store.questionStats)
  const weak = weakList.find((item) => isSubjectVisible(item.subject)
    && !(item.errorRate <= 0.15 && item.attempts >= 5))
  if (weak) {
    const lastTouched = weakPointLastTouched(store, weak.label)
    const hours = lastTouched > 0 ? (Date.now() - lastTouched) / 3600000 : Infinity
    const recencyPenalty = hours < 24 ? 28 : (hours < 72 ? 12 : 0)
    candidates.push({
      key: `weak:${weak.subject}|${weak.label}`,
      icon: '🎯',
      title: `重练薄弱点 · ${weak.label}`,
      meta: `${weak.subjectName} · 错 ${weak.wrong}/${weak.attempts}`,
      score: 72 + Math.round(weak.errorRate * 20) + Math.min(5, weak.wrong)
        + (weak.wrong >= 3 ? 6 : 0) - recencyPenalty,
      action: { type: 'weak', subject: weak.subject, kp: weak.label }
    })
  } else if (Array.isArray(store.wrongQuestions) && store.wrongQuestions.length > 0) {
    // 没有可重练的知识点时，直接开一轮错题重练
    candidates.push({
      key: 'wrong-book',
      icon: '📕',
      title: `错题重练 · ${store.wrongQuestions.length} 题`,
      meta: '从错题本抽一轮',
      score: 64,
      action: { type: 'wrong' }
    })
  }

  // 3) 未通关关卡：优先接着最近没做完的那关，其次已解锁的下一关。
  // 完全没学过且答题不足 10 道时，不把默认解锁的 1-1 包装成「继续」，交给下面的兜底文案
  const next = (scopeKeys.size > 0 || totalCorrect >= 10)
    ? (findResumeTarget(store) || findNextIncompleteLevel(store))
    : null
  if (next) {
    const item = progress[next.levelId] || {}
    const time = Math.max(Number(item.lastPlayed) || 0, Number(item.completedAt) || 0)
    const hours = time > 0 ? (Date.now() - time) / 3600000 : Infinity
    const recencyPenalty = hours < 24 ? 35 : (hours < 72 ? 15 : 0)
    pushLevel(levelCandidate(
      next,
      '🗺️',
      `继续 ${next.chapterTag} 第${next.level}关`,
      58 - recencyPenalty
    ))
  }

  // 4) 最近没碰过的已学学科：按天数抬分，学过一次就会重新计时
  if (scopeKeys.size > 0) {
    const subjects = new Set()
    scopeKeys.forEach((key) => { subjects.add(String(key).split('|')[0]) })
    let staleBest = null
    subjects.forEach((subjectId) => {
      if (!isSubjectVisible(subjectId)) return
      const last = lastActivityOfSubject(store, subjectId)
      const days = last > 0 ? daysBetween(tsDayKey(last), today) : 7
      if (days < 3) return
      // 该学科里最近动过的一关；没有时间戳时取课次最高的一关
      let chosen = null
      let chosenTime = -1
      Object.keys(progress).forEach((id) => {
        const parsed = parseLevelId(id)
        if (!parsed || parsed.subjectId !== subjectId || !parsed.chapter || !parsed.level) return
        const item = progress[id] || {}
        const time = Math.max(Number(item.lastPlayed) || 0, Number(item.completedAt) || 0)
        const higher = chosen && (parsed.chapter > chosen.chapter
          || (parsed.chapter === chosen.chapter && parsed.level > chosen.level))
        if (time > chosenTime || (time === chosenTime && (!chosen || higher))) {
          chosen = parsed
          chosenTime = time
        }
      })
      if (!chosen) return
      const target = buildRecommendTarget(subjectId, chosen.chapter, chosen.level, 'stale')
      if (!target) return
      const candidate = levelCandidate(
        target,
        '🧭',
        `${subjectNameOf(subjectId)} ${Math.min(days, 99)} 天没练`,
        30 + Math.min(14, days)
      )
      if (candidate && (!staleBest || candidate.score > staleBest.score)) staleBest = candidate
    })
    pushLevel(staleBest)
  }

  // 5) 数据不足兜底：始终给一个能点的入口，不留空白
  if (candidates.length === 0) {
    const fallback = recommendNextLevel(store) || buildRecommendTarget('history', 1, 1, 'start')
    if (fallback) {
      candidates.push({
        key: 'onboard:' + fallback.levelId,
        icon: '🚀',
        title: totalCorrect < 10
          ? '先做几题，我再推荐'
          : (fallback.reason === 'all-clear' ? '复习一关保持手感' : '从第一关热身'),
        meta: fallback.desc,
        score: 80,
        action: { type: 'level', target: fallback }
      })
    } else {
      candidates.push({
        key: 'onboard:volume',
        icon: '🚀',
        title: '先去选一册开始练习',
        meta: '答几题后这里会出现针对性建议',
        score: 80,
        action: { type: 'volume-select' }
      })
    }
  }

  const ranked = candidates
    .map((item) => ({ ...item, score: item.score - feedbackPenalty(item.key, feedback, today) }))
    .sort((a, b) => (b.score - a.score) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))

  return ranked.slice(0, RECOMMEND_MAX)
}

/**
 * 计算学习进度
 * @param {Array} answers - 答题记录
 * @returns {Object} 各单元进度
 */
export function calculateProgress(answers = []) {
  // 先构建 chapter -> { correct, total } 的 Map，避免嵌套循环
  const chapterMap = {}
  answers.forEach(a => {
    if (!a.question?.tags) return
    a.question.tags.forEach(tag => {
      if (!chapterMap[tag]) chapterMap[tag] = { total: 0, correct: 0 }
      chapterMap[tag].total++
      if (a.isCorrect) chapterMap[tag].correct++
    })
  })

  const progress = {}

  unitGroups.forEach(unit => {
    // 汇总单元下所有章节数据
    let total = 0
    let correct = 0
    const chapters = unit.chapters.map(ch => {
      const chData = chapterMap[ch] || { total: 0, correct: 0 }
      total += chData.total
      correct += chData.correct
      return {
        tag: ch,
        name: chapterNames[ch],
        total: chData.total,
        correct: chData.correct
      }
    })

    progress[unit.name] = {
      total,
      correct,
      accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
      chapters
    }
  })

  return progress
}

/**
 * 生成学习报告数据
 * @param {Object} store - Pinia store
 * @param {string} period - 'week' | 'month'
 * @returns {Object} 报告数据
 */
export function generateReport(store, period = 'week') {
  const answers = store.answers || []

  // 时间范围
  const now = Date.now()
  const days = period === 'week' ? 7 : 30
  const startTime = now - days * 24 * 60 * 60 * 1000

  // 筛选时间段内的记录
  const periodAnswers = answers.filter(a => a.timestamp >= startTime)

  // 按天统计
  const dailyStats = {}
  for (let i = 0; i < days; i++) {
    const date = new Date(now - i * 24 * 60 * 60 * 1000)
    const dateKey = date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
    dailyStats[dateKey] = { date: dateKey, count: 0, correct: 0 }
  }

  periodAnswers.forEach(a => {
    const date = new Date(a.timestamp)
    const dateKey = date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
    if (dailyStats[dateKey]) {
      dailyStats[dateKey].count++
      if (a.isCorrect) dailyStats[dateKey].correct++
    }
  })

  const total = periodAnswers.length
  const correct = periodAnswers.filter(a => a.isCorrect).length

  return {
    period,
    total,
    correct,
    accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
    dailyData: Object.values(dailyStats).reverse(),
    weakChapters: analyzeWeakChapters(periodAnswers).slice(0, 5),
    streakDays: store.streakDays || 0,
    achievements: store.achievements?.length || 0
  }
}

/**
 * 自适应难度推荐
 * @param {Array} recentAnswers - 最近答题记录
 * @returns {number} 推荐难度 1/2/3
 */
export function recommendDifficulty(recentAnswers = []) {
  if (recentAnswers.length < 5) return 1 // 默认简单

  // 取最近10题
  const recent = recentAnswers.slice(-10)
  const correct = recent.filter(a => a.isCorrect).length
  const accuracy = correct / recent.length

  if (accuracy >= 0.9) return 3 // 困难
  if (accuracy >= 0.7) return 2 // 中等
  return 1 // 简单
}

/**
 * 知识点掌握度分析
 * @param {Array} answers - 答题记录
 * @returns {Object} 各知识点掌握度
 */
export function analyzeKnowledgeMastery(answers = []) {
  const mastery = {
    excellent: [], // >=90%
    good: [],      // 70-89%
    average: [],   // 50-69%
    weak: []       // <50%
  }

  const chapterStats = getChapterStats(answers)

  Object.values(chapterStats).forEach(stat => {
    if (stat.total < 3) return // 至少3题才统计

    const accuracy = (stat.correct / stat.total) * 100
    const item = {
      tag: stat.tag,
      name: chapterNames[stat.tag],
      accuracy: Math.round(accuracy),
      total: stat.total
    }

    if (accuracy >= 90) mastery.excellent.push(item)
    else if (accuracy >= 70) mastery.good.push(item)
    else if (accuracy >= 50) mastery.average.push(item)
    else mastery.weak.push(item)
  })

  return mastery
}
