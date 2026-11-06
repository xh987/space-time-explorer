/**
 * 挑战关配置（按题库数据动态判定）
 * 与原有三关并行：不改关卡 ID、题数、星级阈值与解锁链。
 *
 * 开关关闭（默认回退口径）：某课 difficulty >= 3 的题 >= 4 道才开放挑战入口。
 * 开关打开（难度分层玩法）：高档题优先；不足 4 题时用档 2 补齐到 4，
 * 不补档 1、不造 0 分题，也不产生无题可用的挑战入口。
 */

import {
  isDifficultyPlayEnabled,
  getDifficultyBandLabel
} from './difficultyPlayConfig'

export const CHALLENGE_MIN_QUESTIONS = 4
// 挑战单轮上限，避免一关过长；关闭开关时只截取 difficulty >= 3，不补题
export const CHALLENGE_MAX_QUESTIONS = 10

function getHighDifficultyQuestions(chapterTag, questions) {
  return (questions || []).filter(
    q => q && q.tags && q.tags.includes(chapterTag) && Number(q.difficulty) >= 3
  )
}

function getMediumDifficultyQuestions(chapterTag, questions) {
  return (questions || []).filter(
    q => q && q.tags && q.tags.includes(chapterTag) && Number(q.difficulty) === 2
  )
}

// 固定顺序抽题：关闭开关时按题目 id 升序取前 10 道，保证同一课多次进入题集稳定
export function getChallengeQuestions(chapterTag, questions) {
  const high = getHighDifficultyQuestions(chapterTag, questions)
  if (!isDifficultyPlayEnabled()) {
    high.sort((a, b) => String(a.id || '').localeCompare(String(b.id || ''), 'en', { numeric: true }))
    return high.slice(0, CHALLENGE_MAX_QUESTIONS)
  }

  // 打开开关：高档在前，题量不足 4 时用档 2 补齐；补题后仍按 id 稳定排序
  high.sort((a, b) => String(a.id || '').localeCompare(String(b.id || ''), 'en', { numeric: true }))
  const pool = [...high]
  if (pool.length < CHALLENGE_MIN_QUESTIONS) {
    const medium = getMediumDifficultyQuestions(chapterTag, questions).sort(
      (a, b) => String(a.id || '').localeCompare(String(b.id || ''), 'en', { numeric: true })
    )
    for (let i = 0; i < medium.length && pool.length < CHALLENGE_MIN_QUESTIONS; i++) {
      pool.push(medium[i])
    }
  }
  return pool.slice(0, CHALLENGE_MAX_QUESTIONS)
}

export function countChallengeQuestions(chapterTag, questions) {
  if (!isDifficultyPlayEnabled()) {
    return getHighDifficultyQuestions(chapterTag, questions).length
  }
  return getChallengeQuestions(chapterTag, questions).length
}

export function isChallengeEligible(chapterTag, questions) {
  return countChallengeQuestions(chapterTag, questions) >= CHALLENGE_MIN_QUESTIONS
}

// 挑战入口展示的难度区间：关闭时固定 3–4 档，打开后按实际池子计算
export function getChallengeBandLabel(chapterTag, questions) {
  const pool = getChallengeQuestions(chapterTag, questions)
  return getDifficultyBandLabel(pool)
}

export function getChallengeKey(subjectId, chapterTag) {
  return `${subjectId}:${chapterTag}`
}

// 挑战模式内部口径：全对才 3 星；2/1 星沿用普通正确率档位，0 星则无
export function calculateChallengeStars(correctCount, totalCount) {
  if (totalCount <= 0) return 0
  if (correctCount >= totalCount) return 3
  const accuracy = correctCount / totalCount
  if (accuracy >= 0.7) return 2
  if (accuracy >= 0.5) return 1
  return 0
}
