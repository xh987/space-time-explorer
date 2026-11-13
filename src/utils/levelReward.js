/**
 * 重打结算口径唯一出处。
 *
 * 已通关关卡再次进入（含速通、挑战关）统一按以下四类用途执行：
 * - 金币：首次通关或星级提升按政策首通倍率（当前 60%），其余重打按 20%
 * - 经验：首次通关或星级提升 100%，同一关第 2 次 50%，第 3 次及以后 30%（见 expReward.js）
 * - 周常：不计入（答题记录 firstClear=false）
 * - 总答题数 / 正确率：照常累计
 *
 * 结算页（result.vue）与游戏 store（stores/index.js）都从这里取规则，
 * 不再各自维护一套判断。
 */
import { CAUSE_EXP_PER_QUESTION, CAUSE_EXP_PER_CORRECT } from './expReward'
import { FIRST_CLEAR_COIN_RATE } from './contentCoinPolicy'

export const REPLAY_COIN_RATE = 0.2
export const REPLAY_EXP_RATE = 1
export const REPLAY_WEEKLY_ELIGIBLE = false
export const REPLAY_STATS_ELIGIBLE = true

const FULL_POLICY = {
  isReplay: false,
  coinRate: FIRST_CLEAR_COIN_RATE,
  expRate: REPLAY_EXP_RATE,
  weeklyEligible: true,
  statsEligible: true
}

// 错题重练：金币与重打同口径（20%），经验照给全额；
// 发奖但不计统计：不写答题历史/题目统计/用户累计，只维护错题本连对与学习日
const WRONG_RETRY_POLICY = {
  isReplay: false,
  coinRate: REPLAY_COIN_RATE,
  expRate: REPLAY_EXP_RATE,
  weeklyEligible: false,
  statsEligible: false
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
 * @param {number} expRate 重打折扣：由 expReward.resolveRepeatExpRate 算好传入，默认 1
 * @returns {{ isReplay: boolean, coinRate: number, expRate: number, weeklyEligible: boolean, statsEligible: boolean }}
 */
export function getSettlementPolicy(mode, info, levelId, expRate = REPLAY_EXP_RATE) {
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
      coinRate: isReplay ? REPLAY_COIN_RATE : FIRST_CLEAR_COIN_RATE,
      expRate: Number(expRate) || 0
    }
  }

  const cleanLevelId = String(levelId || '').replace('-speed', '')
  const isReplay = !(info && info.levelId === cleanLevelId && info.passed && (info.firstClear || info.starImproved))
  return {
    ...getAnswerRecordPolicy(isReplay),
    coinRate: isReplay ? REPLAY_COIN_RATE : FIRST_CLEAR_COIN_RATE,
    expRate: Number(expRate) || 0
  }
}

// 每日一题逐题奖励口径（与 result.vue 结算公式一致）
export const DAILY_PER_QUESTION_EXP = 2
export const DAILY_PER_CORRECT_EXP = 5
export const DAILY_PER_QUESTION_COINS = 1
export const DAILY_PER_CORRECT_COINS = 2

/**
 * 中途退出时按「已答题目」计算的累计应得奖励。
 * 与结算页同公式：关卡/速通/随机/错题重练 = 10 + 10×答对经验、5 + 5×答对金币；
 * 错因出口练习按单题计价（5 经验/题 + 5 经验/答对）；每日一题按逐题口径折算。
 * 关卡类金币先按重打 20% 发，通关结算时补齐差额；经验重打折扣由 expRate 传入。
 * @param {string} mode level | speed | challenge | daily | wrong | random | cause
 * @param {number} answered 本局已答题数（含续答前已答）
 * @param {number} correct 本局已答对题数
 * @param {number} expRate 重打经验折扣，默认 1（首通）
 */
export function calcMidwayReward(mode, answered, correct, expRate = 1) {
  const total = Math.max(0, Number(answered) || 0)
  // 答对数不得超过已答题数：续答/快照异常时也不让正确数抬高奖励
  const right = Math.min(Math.max(0, Number(correct) || 0), total)
  // 挑战关不写累计统计，中途也不发奖，完成时统一结算
  if (total <= 0 || mode === 'challenge') return { exp: 0, coins: 0 }
  if (mode === 'daily') {
    return {
      exp: total * DAILY_PER_QUESTION_EXP + right * DAILY_PER_CORRECT_EXP,
      coins: total * DAILY_PER_QUESTION_COINS + right * DAILY_PER_CORRECT_COINS
    }
  }
  if (mode === 'cause') {
    return {
      exp: total * CAUSE_EXP_PER_QUESTION + right * CAUSE_EXP_PER_CORRECT,
      coins: Math.round((5 + right * 5) * REPLAY_COIN_RATE)
    }
  }
  const coinRate = (mode === 'level' || mode === 'speed' || mode === 'wrong') ? REPLAY_COIN_RATE : 1
  const rate = Math.max(0, Number(expRate) || 0)
  return {
    exp: Math.round((10 + right * 10) * rate),
    coins: Math.round((5 + right * 5) * coinRate)
  }
}

// 兼容旧调用：仅返回金币倍率
export function resolveLevelCoinRate(info, mode, levelId) {
  return getSettlementPolicy(mode, info, levelId).coinRate
}
