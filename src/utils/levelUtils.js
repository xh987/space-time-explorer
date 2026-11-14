/**
 * 关卡工具函数模块
 * 包含：关卡ID解析/构建、关卡配置、星级计算、章节解锁等
 */

import { getChapterLevelNames } from './chapterConfig'
import { chemistryBookEntries } from './chapterConfigBioChem'
import { isDifficultyPlayEnabled, orderByDifficulty } from './difficultyPlayConfig'

// ==================== 册别判断 ====================

/**
 * 判断章节是否属于下册
 * 历史：第21-40课（七下）、第61-80课（八下）
 * 道法：第14-24课
 * 地理：第21-40课（七下）、第61-80课（八下）
 * 生物/化学：使用学科内全局唯一「第N节」编号，levelId 已带 bio-/chem- 前缀，无需 L 前缀
 */
export function isLowerVolume(chapterNum, subjectId = 'history') {
  if (subjectId === 'morality') {
    return chapterNum >= 14 && chapterNum <= 24
  }
  if (subjectId === 'biology' || subjectId === 'chemistry') {
    return false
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
  let match = chapterTag.match(/第(\d+)课/)
  if (match) return parseInt(match[1])
  // 生物/化学：学科内全局唯一「第N节」
  match = chapterTag.match(/第(\d+)节/)
  if (match) return parseInt(match[1])
  return 0
}

/**
 * 化学章节 tag：以题库实际写法为准（如「八上第17节」）。
 * 生物/化学课次配置里的 chapters 就是题库 tag，这里直接复用，避免再按课号拼一套。
 */
const CHEMISTRY_TAG_BY_CHAPTER = (() => {
  const map = {}
  chemistryBookEntries.forEach(book => {
    (book.chapters || []).forEach(tag => {
      const match = String(tag).match(/第(\d+)节/)
      if (match) map[Number(match[1])] = tag
    })
  })
  return map
})()

/**
 * 根据章节编号与学科生成章节标签
 * 生物用「第N节」；化学优先取题库实际 tag（八上第17-20节带册前缀）；其余学科用「第N课」
 * 全链路（取题、章节切分、成就/图鉴统计、Boss 错题注入、已学范围）共用本函数，不要再各自拼串
 */
export function buildChapterTag(chapterNum, subjectId = 'history') {
  if (subjectId === 'chemistry' && CHEMISTRY_TAG_BY_CHAPTER[chapterNum]) {
    return CHEMISTRY_TAG_BY_CHAPTER[chapterNum]
  }
  return (subjectId === 'biology' || subjectId === 'chemistry')
    ? `第${chapterNum}节`
    : `第${chapterNum}课`
}

export function parseLevelId(levelId) {
  // 剥离 -speed 后缀
  let cleanId = levelId.replace(/-speed$/, '')

  // 支持道法前缀格式：dao-1-1, dao-L14-1
  // 支持地理前缀格式：geo-1-1, geo-L21-1
  // 支持生物/化学前缀格式：bio-1-1 / chem-1-1（学科内全局「第N节」编号，无 L 前缀）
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
  } else if (cleanId.startsWith('bio-')) {
    subjectId = 'biology'
    cleanId = cleanId.substring(4)
  } else if (cleanId.startsWith('chem-')) {
    subjectId = 'chemistry'
    cleanId = cleanId.substring(5)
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
  else if (subjectId === 'biology') subjectPrefix = 'bio-'
  else if (subjectId === 'chemistry') subjectPrefix = 'chem-'
  return `${subjectPrefix}${lowerPrefix}${chapter}-${level}`
}

// ==================== 关卡配置 ====================

export function getChapterLevels(chapterTag, questions, subjectId = 'history') {
  const chapterQuestions = questions.filter(q =>
    q.tags && q.tags.includes(chapterTag)
  )

  const chapterNum = getChapterNumber(chapterTag)
  const totalCount = chapterQuestions.length
  const customNames = getChapterLevelNames(subjectId)[chapterTag] || ['第一关', '第二关', '第三关']

  // 题量不足 3 时不生成关卡，按内容准备中处理，避免出现无法解锁下一章的死关
  if (totalCount > 0 && totalCount < 3) return []

  // 4 题按 1/1/2 切分，保证仍有 3 关；其余保持原切分口径
  const levelCounts = totalCount === 4
    ? [1, 1, 2]
    : (() => {
        const questionsPerLevel = Math.ceil(totalCount / 3)
        return [questionsPerLevel, questionsPerLevel, Math.max(0, totalCount - questionsPerLevel * 2)]
      })()

  let cursor = 0
  return [1, 2, 3].map(levelNum => {
    const count = levelCounts[levelNum - 1]
    const startIndex = cursor
    cursor += count

    return {
      id: buildLevelId(chapterNum, levelNum, subjectId),
      chapter: chapterTag,
      chapterNum,
      levelNum,
      name: customNames[levelNum - 1] || `第${levelNum}关`,
      questionCount: count,
      isBoss: levelNum === 3,
      startIndex,
      endIndex: cursor
    }
  }).filter(l => l.questionCount > 0)
}

// Boss 关错题注入：只换抽题来源，不加题、不改判分。
// 本单元错题最多占该关题量 50%，不足用非错题补齐；已 3 星或本单元无错题时原样返回。
export function buildBossLevelQuestions(levelId, levelQuestions, chapterQuestions, wrongQuestions, stars) {
  const base = Array.isArray(levelQuestions) ? [...levelQuestions] : []
  const parsed = levelId ? parseLevelId(levelId) : null
  if (!parsed || parsed.level !== 3 || base.length === 0) return base
  if (Number(stars || 0) >= 3) return base

  const maxInject = Math.floor(base.length * 0.5)
  if (maxInject <= 0) return base

  const chapterTag = buildChapterTag(parsed.chapter, parsed.subjectId)
  // 错题池必须同时满足「同学科 + 同册 + 同课」：
  // chapterQuestions 是按当前学科+册别加载的题目集，用题目 id 归属排除跨学科同课号错题
  // （如历史第 1 课错题注入地理第 1 课 Boss），chapterTag 再限定本课。
  // 不改 wrongQuestions 的存储结构，老存档无需迁移；题库更新后 id 失效的错题会被自然排除。
  const chapterQuestionIds = new Set(
    (Array.isArray(chapterQuestions) ? chapterQuestions : [])
      .map(q => (q && q.id) || null)
      .filter(Boolean)
  )
  const pool = (Array.isArray(wrongQuestions) ? wrongQuestions : []).filter(q =>
    q && q.id && q.tags && q.tags.includes(chapterTag) && chapterQuestionIds.has(q.id)
  )
  if (pool.length === 0) return base

  const wrongById = new Map(pool.map(q => [q.id, q]))
  const selectedWrong = pool.slice(0, maxInject)

  const fillers = []
  const fillerIds = new Set(selectedWrong.map(q => q.id))
  const pushFiller = (q) => {
    if (!q || !q.id || fillerIds.has(q.id)) return
    fillerIds.add(q.id)
    fillers.push(q)
  }

  // 先用本关原有的非错题，再从本单元其余题目补齐；最后才回落到原错题，保证题量不变
  base.forEach(q => { if (!wrongById.has(q.id)) pushFiller(q) })
  ;(Array.isArray(chapterQuestions) ? chapterQuestions : []).forEach(q => {
    if (!wrongById.has(q.id)) pushFiller(q)
  })

  const result = [...selectedWrong, ...fillers].slice(0, base.length)
  if (result.length < base.length) {
    base.forEach(q => { if (result.length < base.length && !result.some(r => r.id === q.id)) result.push(q) })
  }
  return result.slice(0, base.length)
}

export function getLevelQuestions(levelId, questions) {
  const { chapter, level, subjectId } = parseLevelId(levelId)
  const chapterTag = buildChapterTag(chapter, subjectId)

  const chapterQuestions = questions.filter(q =>
    q.tags && q.tags.includes(chapterTag)
  )

  const levelConfig = getChapterLevels(chapterTag, questions, subjectId)
    .find(l => l.levelNum === level)

  if (!levelConfig) return []

  // 难度分层玩法：按难度升序稳定重排后再切分，题量与关卡 ID 不变；
  // 开关关闭时直接沿用题库原顺序，行为与接入前完全一致。
  const orderedQuestions = isDifficultyPlayEnabled()
    ? orderByDifficulty(chapterQuestions)
    : chapterQuestions

  return orderedQuestions.slice(levelConfig.startIndex, levelConfig.endIndex)
}

// ==================== 星级与解锁 ====================

export function calculateStars(correctCount, totalCount) {
  const accuracy = totalCount > 0 ? correctCount / totalCount : 0
  if (accuracy >= 0.9) return 3
  if (accuracy >= 0.7) return 2
  if (accuracy >= 0.5) return 1
  return 0
}

// subjectId 传参时只统计该学科，避免「第1课」等标签跨学科串号
export function getUnlockedChapters(unlockedLevels, subjectId = null) {
  const chapters = new Set()
  ;(Array.isArray(unlockedLevels) ? unlockedLevels : []).forEach(levelId => {
    const parsed = parseLevelId(levelId)
    if (!parsed || !parsed.chapter) return
    if (subjectId && parsed.subjectId !== subjectId) return
    chapters.add(buildChapterTag(parsed.chapter, parsed.subjectId))
  })
  return Array.from(chapters)
}

export function filterUnlockedQuestions(questions, unlockedLevels) {
  const unlockedChapters = getUnlockedChapters(unlockedLevels)
  return questions.filter(q =>
    q.tags && q.tags.some(tag => unlockedChapters.includes(tag))
  )
}
