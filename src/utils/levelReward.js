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
    // 首通或升星按政策首通倍率，只有真正的重打才 20%；
    // 此前只判 starImproved，挑战关首通会被当成重打按 20% 发
    const isReplay = !(info && (info.firstClear || info.starImproved))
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
      // 0 答对不发币：round(5×20%) 会取整成 1，白送且占用重复金币日帽
      coins: right > 0 ? Math.round((5 + right * 5) * REPLAY_COIN_RATE) : 0
    }
  }
  // 随机练习与完整结算同口径（首通 60%），不再中途按 100% 先发、结算只给 60%
  const coinRate = (mode === 'level' || mode === 'speed' || mode === 'wrong')
    ? REPLAY_COIN_RATE
    : (mode === 'random' ? FIRST_CLEAR_COIN_RATE : 1)
  const rate = Math.max(0, Number(expRate) || 0)
  return {
    exp: Math.round((10 + right * 10) * rate),
    coins: right > 0 ? Math.round((5 + right * 5) * coinRate) : 0
  }
}

// 兼容旧调用：仅返回金币倍率
export function resolveLevelCoinRate(info, mode, levelId) {
  return getSettlementPolicy(mode, info, levelId).coinRate
}

// 结算页待打开标记：答题页跳转前落盘，结果页成功挂载后清除。
// 进程在跳转途中被杀时，下次进首页按同一 url 回到结算页补发，避免首通/升星奖励丢失。
export const PENDING_RESULT_KEY = 'ste_pending_result_v1'
// 只补最近 7 天内的结算：与发奖账本同 TTL，避免隔周启动被一个旧结算页打断；
// 原来 30 分钟就会丢，杀进程晚一点打开就永久不发，这里放宽到账本同寿命。
const PENDING_RESULT_TTL_MS = 7 * 24 * 60 * 60 * 1000

export function savePendingResult(url) {
  if (!url) return false
  try {
    uni.setStorageSync(PENDING_RESULT_KEY, JSON.stringify({ url, at: Date.now() }))
    return true
  } catch (e) {
    return false
  }
}

export function readPendingResult() {
  try {
    const raw = uni.getStorageSync(PENDING_RESULT_KEY)
    if (!raw) return null
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object') return null
    const url = typeof parsed.url === 'string' ? parsed.url : ''
    const at = Number(parsed.at) || 0
    if (!url || !at) return null
    if (Date.now() - at > PENDING_RESULT_TTL_MS) {
      // 过期即清键：只忽略不清理的话，时钟回拨 30 分钟内会把这个结算页复活再来一次
      clearPendingResult()
      return null
    }
    return { url, at }
  } catch (e) {
    return null
  }
}

export function clearPendingResult() {
  try {
    uni.removeStorageSync(PENDING_RESULT_KEY)
  } catch (e) {}
}

// ==================== 结算提交边界（记账 + 入账） ====================
// 结果页发奖顺序：写 outbox → 记账 → 入账 → 清 outbox。
// 进程在任意一步被杀：启动时 outbox 还在就补记账再补发，不会出现「账本已记、奖励没发」。
export const GRANT_OUTBOX_KEY = 'ste_grant_outbox_v1'
// 与发奖账本同 TTL：记录里是确切金额，过期只是防止隔周补一笔旧账，不再 1 小时就丢
const GRANT_OUTBOX_TTL_MS = 7 * 24 * 60 * 60 * 1000

export function writeGrantOutbox(payload) {
  const exp = Math.max(0, Math.round(Number(payload && payload.exp) || 0))
  const coins = Math.max(0, Math.round(Number(payload && payload.coins) || 0))
  const claimIds = ((payload && payload.claimIds) || []).filter(id => typeof id === 'string' && id)
  const box = { exp, coins, claimIds, at: Date.now() }
  try {
    uni.setStorageSync(GRANT_OUTBOX_KEY, JSON.stringify(box))
    return box
  } catch (e) {
    return null
  }
}

/** 读取待补发记录；过期（超过 1 小时）直接丢，避免隔天补一笔旧奖励 */
export function readGrantOutbox() {
  try {
    const raw = uni.getStorageSync(GRANT_OUTBOX_KEY)
    if (!raw) return null
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object') return null
    const at = Number(parsed.at) || 0
    if (!at || Date.now() - at > GRANT_OUTBOX_TTL_MS) {
      clearGrantOutbox()
      return null
    }
    const exp = Math.max(0, Math.round(Number(parsed.exp) || 0))
    const coins = Math.max(0, Math.round(Number(parsed.coins) || 0))
    if (exp <= 0 && coins <= 0) {
      clearGrantOutbox()
      return null
    }
    return {
      exp,
      coins,
      claimIds: Array.isArray(parsed.claimIds) ? parsed.claimIds.filter(id => typeof id === 'string' && id) : [],
      at
    }
  } catch (e) {
    return null
  }
}

export function clearGrantOutbox() {
  try {
    uni.removeStorageSync(GRANT_OUTBOX_KEY)
  } catch (e) {}
}
