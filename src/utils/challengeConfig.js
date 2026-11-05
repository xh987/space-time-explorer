/**
 * 挑战关配置（按题库数据动态判定）
 * 与原有三关并行：不改关卡 ID、题数、星级阈值与解锁链。
 * 某课 difficulty >= 3 的题 >= 4 道才开放挑战入口；不足则入口不出现。
 */

export const CHALLENGE_MIN_QUESTIONS = 4
// 挑战单轮上限，避免一关过长；只截取 difficulty >= 3，不补题
export const CHALLENGE_MAX_QUESTIONS = 10

// 固定顺序抽题：按题目 id 升序取前 10 道，保证同一课多次进入题集稳定
export function getChallengeQuestions(chapterTag, questions) {
  const matched = (questions || [])
    .filter(q => q && q.tags && q.tags.includes(chapterTag) && Number(q.difficulty) >= 3)
  matched.sort((a, b) => String(a.id || '').localeCompare(String(b.id || ''), 'en', { numeric: true }))
  return matched.slice(0, CHALLENGE_MAX_QUESTIONS)
}

export function countChallengeQuestions(chapterTag, questions) {
  return (questions || []).filter(
    q => q && q.tags && q.tags.includes(chapterTag) && Number(q.difficulty) >= 3
  ).length
}

export function isChallengeEligible(chapterTag, questions) {
  return countChallengeQuestions(chapterTag, questions) >= CHALLENGE_MIN_QUESTIONS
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
