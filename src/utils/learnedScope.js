/**
 * 已学范围（只读派生，不写存档）
 *
 * 判定口径：
 * - 课：levelProgress 中存在该关记录，且 completed=true 或 correctCount>0
 * - 册：册内至少 1 课已学
 * - 学科：学科内至少 1 课已学
 *
 * 明确不使用：
 * - unlockedLevels：默认解锁 25 册各自第 1 关，会把全部册误判为已学
 * - completedChapters：只存章节标签（如「第1课」），跨学科撞名
 * - answerHistory：每日一题本身会写答题记录，会造成「抽到未学 → 变成已学」的自激
 */

import { getVolumeConfig } from './questionConfig'
import { parseLevelId, buildChapterTag } from './levelUtils'
import { isSubjectVisible } from './subjectVisibility'

const SUBJECT_ORDER = ['history', 'geography', 'morality', 'biology', 'chemistry']
const FALLBACK_SUBJECT = 'history'
const FALLBACK_CHAPTER = 1

function fnv1a(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

/**
 * 从题干标签解析全局章节号（第 N 课 / 第 N 节）。
 * 生物、化学、地理等非历史学科同样使用「第N课/第N节」标签。
 * @returns {number} 无法解析时返回 0
 */
export function getQuestionChapter(question) {
  const tags = Array.isArray(question && question.tags) ? question.tags : []
  for (let i = 0; i < tags.length; i++) {
    // 允许册前缀（如化学「八上第17节」）；只接受行首，避免命中题干里的无关「第N节」
    const matched = /^(?:[^\d第]*)?第\s*(\d+)\s*(?:课|节)/.exec(String(tags[i]))
    if (matched) return Number(matched[1])
  }
  return 0
}

/**
 * 章节号 → 册 id（按 getVolumeConfig 的 chapterRange）。
 */
export function getChapterVolume(subject, chapter) {
  if (!subject || !chapter) return ''
  const volumes = getVolumeConfig(subject) || {}
  const keys = Object.keys(volumes)
  for (let i = 0; i < keys.length; i++) {
    const range = volumes[keys[i]] && volumes[keys[i]].chapterRange
    if (Array.isArray(range) && chapter >= range[0] && chapter <= range[1]) return keys[i]
  }
  return ''
}

/**
 * 读取 store 的已学课列表。
 * @returns {{ subject: string, chapter: number, volume: string, chapterTag: string, levelIds: string[] }[]}
 */
export function getLearnedChapters(store) {
  const progress = (store && store.levelProgress) || {}
  const map = new Map()
  Object.keys(progress).forEach(levelId => {
    const parsed = parseLevelId(levelId)
    if (!parsed || !parsed.subjectId || !parsed.chapter) return
    const item = progress[levelId] || {}
    const learned = !!item.completed || Number(item.correctCount) > 0
    if (!learned) return
    if (!isSubjectVisible(parsed.subjectId)) return
    const volume = getChapterVolume(parsed.subjectId, parsed.chapter)
    if (!volume) return
    const key = `${parsed.subjectId}|${parsed.chapter}`
    if (!map.has(key)) {
      map.set(key, {
        subject: parsed.subjectId,
        chapter: parsed.chapter,
        volume,
        chapterTag: buildChapterTag(parsed.chapter, parsed.subjectId),
        levelIds: []
      })
    }
    map.get(key).levelIds.push(levelId)
  })
  return Array.from(map.values())
}

/**
 * 已学课是否为空。
 */
export function hasLearnedScope(store) {
  return getLearnedChapters(store).length > 0
}

/**
 * 已学范围指纹：锁定当天范围，用于 study 层 scopeKey。
 */
export function buildScopeKey(store) {
  const chapters = getLearnedChapters(store)
  if (chapters.length === 0) return `v1|0|fallback-${FALLBACK_SUBJECT}-${FALLBACK_CHAPTER}`
  const keys = chapters
    .map(c => `${c.subject}|${c.chapter}`)
    .sort()
    .join(';')
  return `v1|${chapters.length}|${fnv1a(keys)}`
}

/**
 * 已学章节集合（用于智能推荐判断某课是否在范围内）。
 * @returns {Set<string>} key = `${subject}|${chapter}`
 */
export function getLearnedChapterKeys(store) {
  const set = new Set()
  getLearnedChapters(store).forEach(c => set.add(`${c.subject}|${c.chapter}`))
  return set
}

export function isChapterLearned(store, subject, chapter) {
  if (!subject || !chapter) return false
  return getLearnedChapterKeys(store).has(`${subject}|${chapter}`)
}

function filterByChapters(pools, subject, chapters) {
  const list = Array.isArray(pools && pools[subject]) ? pools[subject] : []
  return list.filter(q => chapters.has(getQuestionChapter(q)))
}

/**
 * 按已学范围过滤题库池。
 * - 范围为空：回退到历史七上第 1 课（29 题）
 * - 每个学科只保留「已学章节」的题目
 *
 * @param {Object} store Pinia 游戏 store
 * @param {Object} pools { [subject]: question[] }（应为全部册的池，用于兜底与题目还原）
 * @returns {{ pools: Object, scopeKey: string, learnedChapters: number, learnedSubjects: string[], fallback: boolean }}
 */
export function buildScopedPools(store, pools) {
  const chapters = getLearnedChapters(store)
  const scoped = {}
  if (chapters.length === 0) {
    const fallbackChapters = new Set([FALLBACK_CHAPTER])
    const fallbackPool = filterByChapters(pools, FALLBACK_SUBJECT, fallbackChapters)
    if (fallbackPool.length > 0) scoped[FALLBACK_SUBJECT] = fallbackPool
    return {
      pools: scoped,
      scopeKey: buildScopeKey(store),
      learnedChapters: 0,
      learnedSubjects: fallbackPool.length > 0 ? [FALLBACK_SUBJECT] : [],
      fallback: true
    }
  }
  const bySubject = new Map()
  chapters.forEach(c => {
    if (!bySubject.has(c.subject)) bySubject.set(c.subject, new Set())
    bySubject.get(c.subject).add(c.chapter)
  })
  const subjects = []
  SUBJECT_ORDER.forEach(subject => {
    const subjectChapters = bySubject.get(subject)
    if (!subjectChapters || subjectChapters.size === 0) return
    const list = filterByChapters(pools, subject, subjectChapters)
    if (list.length === 0) return
    scoped[subject] = list
    subjects.push(subject)
  })
  return {
    pools: scoped,
    scopeKey: buildScopeKey(store),
    learnedChapters: chapters.length,
    learnedSubjects: subjects,
    fallback: false
  }
}

/**
 * 范围池总题量（用于空态与验收）。
 */
export function getScopedQuestionCount(scopedPools) {
  const pools = (scopedPools && scopedPools.pools) || {}
  return Object.keys(pools).reduce((sum, key) => sum + (Array.isArray(pools[key]) ? pools[key].length : 0), 0)
}
