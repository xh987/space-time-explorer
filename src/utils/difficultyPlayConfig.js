/**
 * 难度分层玩法（第三件）：唯一开关与统一口径
 *
 * 开关关闭时，所有函数返回与接入前完全一致的结果：
 * - 关卡题目保持题库原顺序，不按难度重排；
 * - 星级仍只按正确率判定；
 * - 挑战入口仍要求 difficulty >= 3 的题 >= 4 道。
 *
 * 开关打开后：
 * - 关卡组成：本课题目按难度升序稳定排序后再按原题量切分，第 1 关最易、第 3 关最难；
 * - 挑战入口：高档题优先，不足 4 题时用档 2 补齐到 4（不补档 1，不造 0 分题），入口不再隐藏；
 * - 星级：按难度加权（档位权重 1/2/3/4）判定 2/3 星，通关门槛仍按未加权 50%。
 *
 * 运行时可用本地存储键 ste_difficulty_play 覆盖（'off' / 'on'），便于同一个包里对比实测。
 */

export const DIFFICULTY_PLAY_ENABLED = true

// 加权星级独立开关：按难度权重（1/2/3/4）判定 2/3 星；
// 已存星级在 completeLevel 中取 max（新星级, 旧星级），规则调整不会让老存档掉星
export const DIFFICULTY_WEIGHTED_STARS_ENABLED = true

// 仅作为运行时对比验证用的覆盖键，不写入 ste_game_data
export const DIFFICULTY_PLAY_OVERRIDE_KEY = 'ste_difficulty_play'

// 档位展示：玩家在关卡卡片与挑战入口上能直接看到自己面对哪一档
export const DIFFICULTY_BANDS = {
  basic: { key: 1, name: '基础档' },
  advanced: { key: 2, name: '进阶档' },
  challenge: { key: 3, name: '挑战档' }
}

export function isDifficultyPlayEnabled() {
  try {
    const override = uni.getStorageSync(DIFFICULTY_PLAY_OVERRIDE_KEY)
    if (override === 'off' || override === false) return false
    if (override === 'on' || override === true) return true
  } catch (e) {
    // 非 uni 环境下按代码开关为准
  }
  return DIFFICULTY_PLAY_ENABLED
}

// 加权星级只在「难度分层开启 + 独立开关打开」时生效；任一关闭都回退原正确率口径
export function isDifficultyWeightedStarsEnabled() {
  return isDifficultyPlayEnabled() && DIFFICULTY_WEIGHTED_STARS_ENABLED
}

function difficultyOf(question) {
  const d = Number(question && question.difficulty)
  return d >= 1 && d <= 4 ? d : 1
}

// 难度升序稳定排序：同档保持题库原顺序，保证每次进关的题序可复现
export function orderByDifficulty(questions) {
  return (questions || [])
    .map((question, index) => ({ question, index }))
    .sort((a, b) => (difficultyOf(a.question) - difficultyOf(b.question)) || (a.index - b.index))
    .map(item => item.question)
}

// 关卡/挑战池的难度区间文案，如「难度 1–2 档」
export function getDifficultyBandLabel(questions) {
  const list = questions || []
  if (list.length === 0) return ''
  let min = 4
  let max = 1
  list.forEach(question => {
    const d = difficultyOf(question)
    if (d < min) min = d
    if (d > max) max = d
  })
  return min === max ? `难度 ${min} 档` : `难度 ${min}–${max} 档`
}

/**
 * 难度加权星级（开关打开时使用）
 * @param {Array} answers - 本局作答记录，需含 question.difficulty 与 isCorrect
 * @param {number} correctCount - 本局答对数
 * @param {number} totalCount - 本关题量
 *
 * 通关门槛保持与 calculateStars 一致：未加权正确率 < 50% 时为 0 星，
 * 因此「>=1 星才解锁」的既有解锁链不受影响；差异只出现在 2 星与 3 星。
 */
export function calculateDifficultyStars(answers, correctCount, totalCount) {
  if (totalCount <= 0) return 0
  const unweightedRate = correctCount / totalCount
  if (unweightedRate < 0.5) return 0

  const list = Array.isArray(answers) ? answers : []
  // 作答记录不完整（如续答快照缺失）时回退未加权口径，避免误判
  if (list.length < totalCount) {
    if (unweightedRate >= 0.9) return 3
    if (unweightedRate >= 0.7) return 2
    return 1
  }

  let weightedTotal = 0
  let weightedCorrect = 0
  list.forEach(item => {
    const weight = difficultyOf(item && item.question)
    weightedTotal += weight
    if (item && item.isCorrect) weightedCorrect += weight
  })
  const weightedRate = weightedTotal > 0 ? weightedCorrect / weightedTotal : unweightedRate
  if (weightedRate >= 0.9) return 3
  if (weightedRate >= 0.7) return 2
  return 1
}
