/**
 * 重打结算口径唯一出处。
 *
 * 已通关关卡再次进入（含速通、挑战关）统一按以下四类用途执行：
 * - 金币：首次通关或星级提升发全额，其余重打按 20%
 * - 经验：照给全额（1.0）
 * - 周常：不计入（答题记录 firstClear=false）
 * - 总答题数 / 正确率：照常累计
 *
 * 结算页（result.vue）与游戏 store（stores/index.js）都从这里取规则，
 * 不再各自维护一套判断。
 */
export const REPLAY_COIN_RATE = 0.2
export const REPLAY_EXP_RATE = 1
export const REPLAY_WEEKLY_ELIGIBLE = false
export const REPLAY_STATS_ELIGIBLE = true

const FULL_POLICY = {
  isReplay: false,
  coinRate: 1,
  expRate: REPLAY_EXP_RATE,
  weeklyEligible: true,
  statsEligible: true
}

// 错题重练：金币与重打同口径（20%），经验照给全额；
// 不写关卡进度/星级，isReplay 保持 false，题量与正确率照常累计
const WRONG_RETRY_POLICY = {
  isReplay: false,
  coinRate: REPLAY_COIN_RATE,
  expRate: REPLAY_EXP_RATE,
  weeklyEligible: true,
  statsEligible: true
}

/**
 * 关卡是否已在本次进入前通关（速通关带 -speed 后缀）。
 * 用于逐题写入答题记录时判定周常归属。
 */
export function isReplayLevelRun(levelProgress, levelId) {
  const key = String(levelId || '').replace('-speed', '')
  if (!key) return false
  const progress = (levelProgress || {})[key]
  return !!(progress && progress.completed)
}

/**
 * 答题记录口径（逐题写入时使用）：重打不推进周常，但累计统计照加。
 * @param {boolean} isReplay
 */
export function getAnswerRecordPolicy(isReplay) {
  return {
    isReplay: !!isReplay,
    weeklyEligible: isReplay ? REPLAY_WEEKLY_ELIGIBLE : true,
    statsEligible: isReplay ? REPLAY_STATS_ELIGIBLE : true
  }
}

/**
 * 结算口径。
 * @param {string} mode level | speed | challenge | daily | wrong | random
 * @param {Object} info store.lastLevelReward / store.lastChallengeReward
 * @param {string} levelId 本次进入的关卡 id（可带 -speed）
 * @returns {{ isReplay: boolean, coinRate: number, expRate: number, weeklyEligible: boolean, statsEligible: boolean }}
 */
export function getSettlementPolicy(mode, info, levelId) {
  // 错题重练：金币与重打同口径（20%），经验全额
  if (mode === 'wrong') return { ...WRONG_RETRY_POLICY }
  if (mode === 'daily' || mode === 'random') return { ...FULL_POLICY }

  if (mode === 'challenge') {
    const isReplay = !(info && info.starImproved)
    return {
      ...getAnswerRecordPolicy(isReplay),
      // 挑战不写答题历史，也不累计总答题数/正确率
      weeklyEligible: false,
      statsEligible: false,
      coinRate: isReplay ? REPLAY_COIN_RATE : 1,
      expRate: REPLAY_EXP_RATE
    }
  }

  const cleanLevelId = String(levelId || '').replace('-speed', '')
  const isReplay = !(info && info.levelId === cleanLevelId && info.passed && (info.firstClear || info.starImproved))
  return {
    ...getAnswerRecordPolicy(isReplay),
    coinRate: isReplay ? REPLAY_COIN_RATE : 1,
    expRate: REPLAY_EXP_RATE
  }
}

// 兼容旧调用：仅返回金币倍率
export function resolveLevelCoinRate(info, mode, levelId) {
  return getSettlementPolicy(mode, info, levelId).coinRate
}
