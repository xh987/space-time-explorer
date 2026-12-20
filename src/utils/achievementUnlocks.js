/**
 * 星芽 100 件成就待定饰品：23 个成就的判定、进度显示、幂等发放与内容审核门。
 *
 * 数据来自 achievementUnlockData.js（xingya-achievement-unlocks 包），本文件只做纯逻辑：
 * - 单数值 / 近 30 日首通样本+正确率双条件；
 * - 达成即闩锁（由 store.achievements 持有），之后残片消费/连签中断/窗口滚动不回收；
 * - 奖励按 achievementId:itemId 幂等，内容审核件逐件批准后补发；
 * - 不发金币/经验，不改旧 10 件 ACHIEVEMENT_UNLOCK 与旧 challenge_star_300。
 */
import { ACHIEVEMENT_UNLOCK_DEFS, ACHIEVEMENT_UNLOCK_ITEM_LIST, ACHIEVEMENT_UNLOCK_PACKAGE } from './achievementUnlockData.js'

export { ACHIEVEMENT_UNLOCK_DEFS, ACHIEVEMENT_UNLOCK_ITEM_LIST, ACHIEVEMENT_UNLOCK_PACKAGE }

export const ACHIEVEMENT_UNLOCK_SERIES_KEY = 'xingya'

// 内容审核逐件批准名册：默认空（审核前全部不发，未批准件不可购买、不入 owned、不记发放账本）。
// 后续某件获批时把 itemId 加入此数组即按件补发，不影响同组其它件；成就本身无需重打。
export const ACHIEVEMENT_CONTENT_APPROVED_IDS = Object.freeze([])

export const SUBJECT_DISTINCT_KEYS = Object.freeze(['history', 'geography', 'morality', 'biology', 'chemistry'])

export const ACHIEVEMENT_UNLOCK_DEF_MAP = Object.freeze(ACHIEVEMENT_UNLOCK_DEFS.reduce((map, def) => {
  map[def.id] = def
  return map
}, {}))

export const ACHIEVEMENT_UNLOCK_ITEM_MAP = Object.freeze(ACHIEVEMENT_UNLOCK_ITEM_LIST.reduce((map, item) => {
  map[item.itemId] = item
  return map
}, {}))

function conditionText(def) {
  if (!def) return ''
  const c = def.condition
  if (c.metric === 'subjectCorrectDistinct') {
    return `${def.name}：${c.subject} 学科 ${c.target} 道不同题目至少答对一次`
  }
  if (c.metric === 'firstPassAccuracy30d') {
    return `${def.name}：近 30 日首通作答 ≥${c.sample} 题且正确率 ≥${c.rate}%`
  }
  const metricLabels = {
    totalAnsweredAll: `累计作答 ${c.target} 题`,
    studyDays: `累计学习 ${c.target} 天`,
    streakDays: `连续打卡 ${c.target} 天`,
    collectionUniqueOwned: `收藏 ${c.target} 种`,
    masteredCount: `掌握 ${c.target} 道不同错题`,
    cardReadDistinct: `翻开 ${c.target} 张不同知识卡`,
    fragmentsBalance: `当前通用残片 ≥${c.target}`,
    challengeStarsSum: `真实挑战星 ≥${c.target}`,
    completedLevels: `完成 ${c.target} 个真实关卡`,
    threeStarLevels: `${c.target} 个真实关卡达到三星`,
    subjectCorrectDistinctMin: `五科各 ${c.target} 道不同题至少答对一次`
  }
  return `${def.name}：${metricLabels[c.metric] || `${c.metric} ≥${c.target}`}`
}

// itemId -> 绑定信息（供给 3D 商品目录 / 正式目录复用）
export const ACHIEVEMENT_ITEM_BINDINGS = Object.freeze(ACHIEVEMENT_UNLOCK_ITEM_LIST.reduce((map, item) => {
  const def = ACHIEVEMENT_UNLOCK_DEF_MAP[item.achievementId]
  map[item.itemId] = Object.freeze({
    itemId: item.itemId,
    achievementId: item.achievementId,
    achievementName: item.achievementName,
    rarity: item.rarity,
    category: item.category,
    contentHold: Boolean(item.contentHold),
    condition: conditionText(def)
  })
  return map
}, {}))

function toNum(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function toApprovedSet(approvedIds) {
  if (approvedIds instanceof Set) return approvedIds
  if (Array.isArray(approvedIds)) return new Set(approvedIds)
  return new Set()
}

export function resolveApprovedIds(options = {}) {
  if (options && options.approvedIds !== undefined) return options.approvedIds
  return ACHIEVEMENT_CONTENT_APPROVED_IDS
}

// 未列入内容审核的件视为已批准；审核件必须在逐件批准名册中
export function isAchievementItemApproved(itemId, approvedIds = ACHIEVEMENT_CONTENT_APPROVED_IDS) {
  const item = ACHIEVEMENT_UNLOCK_ITEM_MAP[itemId]
  if (!item || !item.contentHold) return true
  return toApprovedSet(approvedIds).has(itemId)
}

export function getUnlockRewardKey(achievementId, itemId) {
  return `${achievementId}:${itemId}`
}

export function normalizeAchievementItemRewardPaid(raw) {
  if (!Array.isArray(raw)) return []
  return Array.from(new Set(
    raw.filter((key) => typeof key === 'string' && key.indexOf(':') > 0 && key.indexOf(':') < key.length - 1)
  )).sort()
}

function readMetricValue(def, stats) {
  const c = def.condition
  const s = stats || {}
  if (c.metric === 'subjectCorrectDistinct') {
    const map = s.subjectCorrectDistinct || {}
    return toNum(map[c.subject])
  }
  if (c.metric === 'subjectCorrectDistinctMin') return toNum(s.subjectCorrectDistinctMin)
  if (c.metric === 'masteredCount') {
    if (s.masteredCountDistinct !== undefined) return toNum(s.masteredCountDistinct)
    return toNum(s.masteredCount)
  }
  if (c.metric === 'collectionUniqueOwned') return toNum(s.collectionUniqueOwned)
  if (c.metric === 'fragmentsBalance') return toNum(s.fragmentsBalance)
  return toNum(s[c.metric])
}

function sampleRateProgress(def, stats) {
  const c = def.condition
  const pr = def.progress || {}
  const targets = pr.targets || {}
  const sample = Math.max(1, toNum(targets.answered) || toNum(c.sample))
  const rate = Math.max(1, toNum(targets.accuracyPercent) || toNum(c.rate))
  const s = stats || {}
  const answered = Math.max(0, toNum(s.firstPassAnswered30d))
  const hasCorrect = s.firstPassCorrect30d !== undefined && s.firstPassCorrect30d !== null
  const correct = Math.min(answered, Math.max(0, toNum(s.firstPassCorrect30d)))
  // 分母为 0 时正确率 0，不显示 0/0=100%，也不判达成
  let accuracy = 0
  if (answered > 0) {
    accuracy = hasCorrect
      ? Math.floor((100 * correct) / answered)
      : Math.floor(toNum(s.firstPassAccuracy30d))
  }
  const answeredDone = answered >= sample
  const rateDone = answered > 0 && accuracy >= rate
  const achieved = answeredDone && rateDone
  const percentage = achieved
    ? 100
    : Math.min(99, Math.round(
      50 * Math.min(answered / sample, 1) + 50 * Math.min(accuracy / rate, 1)
    ))
  return {
    current: Math.min(answered, sample),
    target: sample,
    percentage,
    achieved,
    detail: `首通 ${answered}/${sample} 题 · 正确率 ${accuracy}%（需 ≥${rate}%）`,
    raw: { answered, correct, accuracy, sample, rate }
  }
}

export function evaluateUnlockCondition(def, stats = {}) {
  if (!def) return false
  if (def.progress && def.progress.type === 'sample-and-rate') {
    return sampleRateProgress(def, stats).achieved
  }
  const target = Math.max(1, toNum(def.condition && def.condition.target))
  return readMetricValue(def, stats) >= target
}

export function getUnlockAchievementProgress(def, stats = {}) {
  if (!def) return null
  if (def.progress && def.progress.type === 'sample-and-rate') {
    return sampleRateProgress(def, stats)
  }
  const target = Math.max(1, toNum((def.progress && def.progress.target) || (def.condition && def.condition.target)))
  const raw = Math.max(0, readMetricValue(def, stats))
  const current = Math.min(raw, target)
  const percentage = Math.min(100, Math.floor((100 * current) / target))
  return {
    current,
    target,
    percentage,
    achieved: raw >= target,
    detail: '',
    raw
  }
}

export function computeAchievementUnlockRewardPlan({
  achievedIds = [],
  owned = [],
  ledger = [],
  approvedIds = ACHIEVEMENT_CONTENT_APPROVED_IDS
} = {}) {
  const achieved = new Set(Array.isArray(achievedIds) ? achievedIds : [])
  const ownedSet = new Set(Array.isArray(owned) ? owned : [])
  const ledgerSet = new Set(normalizeAchievementItemRewardPaid(ledger))
  const grantedItemIds = []
  const grantedKeys = []
  const pendingContentItemIds = []
  ACHIEVEMENT_UNLOCK_DEFS.forEach((def) => {
    if (!achieved.has(def.id)) return
    def.rewardItemIds.forEach((itemId) => {
      const meta = ACHIEVEMENT_UNLOCK_ITEM_MAP[itemId]
      const contentHold = Boolean(meta && meta.contentHold)
      if (contentHold && !isAchievementItemApproved(itemId, approvedIds)) {
        if (!ownedSet.has(itemId) && !pendingContentItemIds.includes(itemId)) pendingContentItemIds.push(itemId)
        return
      }
      const key = getUnlockRewardKey(def.id, itemId)
      if (!ownedSet.has(itemId)) {
        ownedSet.add(itemId)
        grantedItemIds.push(itemId)
      }
      if (!ledgerSet.has(key)) {
        ledgerSet.add(key)
        grantedKeys.push(key)
      }
    })
  })
  return {
    grantedItemIds,
    grantedKeys,
    pendingContentItemIds,
    owned: Array.from(ownedSet),
    ledger: Array.from(ledgerSet).sort()
  }
}

/**
 * 纯函数结算：按当前统计补算 23 个成就（达成即闩锁）并计算应发饰品。
 * 老存档首次进入时直接以当前 stats 调用即可补算并补发已批准件。
 */
export function computeAchievementUnlockSettlement({
  latchedAchievements = [],
  owned = [],
  ledger = [],
  stats = {},
  approvedIds = ACHIEVEMENT_CONTENT_APPROVED_IDS
} = {}) {
  const latched = new Set(Array.isArray(latchedAchievements) ? latchedAchievements : [])
  const newlyUnlockedIds = []
  ACHIEVEMENT_UNLOCK_DEFS.forEach((def) => {
    if (latched.has(def.id)) return
    if (evaluateUnlockCondition(def, stats)) {
      latched.add(def.id)
      newlyUnlockedIds.push(def.id)
    }
  })
  const plan = computeAchievementUnlockRewardPlan({
    achievedIds: Array.from(latched),
    owned,
    ledger,
    approvedIds
  })
  return {
    newlyUnlockedIds,
    latchedAchievements: Array.from(latched),
    ...plan
  }
}

function writeOwnedItems(userStore, itemIds, plannedOwned) {
  if (!userStore || !itemIds.length) return { ok: false, owned: plannedOwned }
  if (typeof userStore.grantCompanionLayers === 'function') {
    const res = userStore.grantCompanionLayers(itemIds)
    const owned = userStore.companionOutfits && Array.isArray(userStore.companionOutfits.owned)
      ? userStore.companionOutfits.owned.slice()
      : plannedOwned
    return { ok: Boolean(res && res.ok), owned }
  }
  userStore.companionOutfits = { ...(userStore.companionOutfits || {}), owned: plannedOwned }
  if (typeof userStore.saveToStorage === 'function') userStore.saveToStorage()
  return { ok: true, owned: plannedOwned }
}

/**
 * 在真实 store 上结算 23 个成就：闩锁新达成、按账本幂等发饰品、写 user owned 并保存。
 * 不处理旧成就的金币/经验，也不修改旧 challenge_star_300。
 */
export function settleAchievementUnlocks(gameStore, userStore, stats = {}, options = {}) {
  const empty = {
    newlyUnlockedIds: [],
    latchedAchievements: [],
    grantedItemIds: [],
    grantedKeys: [],
    pendingContentItemIds: [],
    changed: false
  }
  if (!gameStore) return empty
  const approvedIds = resolveApprovedIds(options)
  const currentLatched = Array.isArray(gameStore.achievements) ? gameStore.achievements.slice() : []
  const currentOwned = userStore && userStore.companionOutfits && Array.isArray(userStore.companionOutfits.owned)
    ? userStore.companionOutfits.owned.slice()
    : []
  const currentLedger = normalizeAchievementItemRewardPaid(gameStore.achievementItemRewardPaid)
  const settlement = computeAchievementUnlockSettlement({
    latchedAchievements: currentLatched,
    owned: currentOwned,
    ledger: currentLedger,
    stats,
    approvedIds
  })

  let gameChanged = false
  let userChanged = false
  if (settlement.newlyUnlockedIds.length) {
    gameStore.achievements = settlement.latchedAchievements
    gameChanged = true
  }

  let grantedItemIds = settlement.grantedItemIds
  let grantedKeys = settlement.grantedKeys
  if (grantedItemIds.length) {
    const written = writeOwnedItems(userStore, grantedItemIds, settlement.owned)
    userChanged = written.ok
    if (!written.ok) {
      grantedItemIds = []
      grantedKeys = []
    } else {
      // 只有真正落到 owned 的件才写发放账本，避免写盘失败后账本先记却永远补不到
      const ownedSet = new Set(written.owned)
      const grantedSet = new Set(grantedItemIds)
      grantedKeys = grantedKeys.filter((key) => {
        const itemId = key.slice(key.indexOf(':') + 1)
        return grantedSet.has(itemId) && ownedSet.has(itemId)
      })
    }
  }
  const nextLedger = normalizeAchievementItemRewardPaid([...currentLedger, ...grantedKeys])
  if (JSON.stringify(nextLedger) !== JSON.stringify(currentLedger)) {
    gameStore.achievementItemRewardPaid = nextLedger
    gameChanged = true
  }
  if (gameChanged && typeof gameStore.saveToStorage === 'function') gameStore.saveToStorage()

  return {
    newlyUnlockedIds: settlement.newlyUnlockedIds,
    latchedAchievements: settlement.latchedAchievements,
    grantedItemIds,
    grantedKeys,
    pendingContentItemIds: settlement.pendingContentItemIds,
    changed: gameChanged || userChanged
  }
}

/**
 * 成就页奖励展示：逐件给出名称、是否已发放、是否在内容审核中。
 */
/**
 * 星芽成就统计适配器（纯函数，便于单测）：只读现有字段派生，不写存档。
 * - questionStats 的 key 即不同题目 ID，correct>=1 才计入对应学科，重复答对同题只计 1；
 * - collectionUniqueOwned 只认当前藏品配置内、去重后的已拥有 ID；
 * - masteredCountDistinct 只认不同题目 ID；
 * - firstPass* 来自近 30 日首通统计，正确率 = floor(100*correct/answered)，答 0 题时为 0。
 */
export function summarizeUnlockStats({
  questionStats = {},
  subjectOf = null,
  atlasSubjects = [],
  ownedCollectibles = [],
  collectibleLookup = null,
  fragments = 0,
  masteredIds = [],
  firstPass = {}
} = {}) {
  const subjects = (Array.isArray(atlasSubjects) ? atlasSubjects : []).map((s) => (typeof s === 'string' ? s : s && s.id)).filter(Boolean)
  const subjectCorrect = {}
  const subjectCorrectDistinct = {}
  subjects.forEach((id) => {
    subjectCorrect[id] = 0
    subjectCorrectDistinct[id] = 0
  })
  Object.keys(questionStats || {}).forEach((questionId) => {
    const subject = typeof subjectOf === 'function' ? subjectOf(questionId) : null
    if (!subject || subjectCorrect[subject] === undefined) return
    const row = questionStats[questionId]
    const correct = toNum(row && row.correct)
    subjectCorrect[subject] += correct
    if (correct >= 1) subjectCorrectDistinct[subject] += 1
  })
  const minOf = (map) => (subjects.length
    ? subjects.reduce((min, id) => Math.min(min, toNum(map[id])), Number.MAX_SAFE_INTEGER)
    : 0)
  const answered = Math.max(0, toNum(firstPass && firstPass.answered))
  const correct = Math.min(answered, Math.max(0, toNum(firstPass && firstPass.correct)))
  const accuracy = answered > 0 ? Math.floor((100 * correct) / answered) : 0
  const ownedSource = Array.isArray(ownedCollectibles) ? ownedCollectibles : []
  const collectionUniqueOwned = new Set(
    ownedSource.filter((id) => typeof id === 'string' && (!collectibleLookup || collectibleLookup(id)))
  ).size
  const masteredCountDistinct = new Set(
    (Array.isArray(masteredIds) ? masteredIds : []).filter((id) => typeof id === 'string')
  ).size
  return {
    subjectCorrect,
    subjectCorrectDistinct,
    subjectCorrectMin: minOf(subjectCorrect),
    subjectCorrectDistinctMin: minOf(subjectCorrectDistinct),
    collectionUniqueOwned,
    fragmentsBalance: toNum(fragments),
    masteredCountDistinct,
    firstPassAnswered30d: answered,
    firstPassCorrect30d: correct,
    firstPassAccuracy30d: accuracy
  }
}

export function getAchievementRewardItems(achievementId, {
  achievements = [],
  owned = [],
  ledger = [],
  approvedIds = ACHIEVEMENT_CONTENT_APPROVED_IDS
} = {}) {
  const def = ACHIEVEMENT_UNLOCK_DEF_MAP[achievementId]
  if (!def) return []
  const achieved = Array.isArray(achievements) && achievements.includes(achievementId)
  const ownedSet = new Set(Array.isArray(owned) ? owned : [])
  const ledgerSet = new Set(normalizeAchievementItemRewardPaid(ledger))
  return def.rewardItemIds.map((itemId) => {
    const meta = ACHIEVEMENT_UNLOCK_ITEM_MAP[itemId]
    const contentHold = Boolean(meta && meta.contentHold)
    const approved = contentHold ? isAchievementItemApproved(itemId, approvedIds) : true
    const isOwned = ownedSet.has(itemId)
    const recorded = ledgerSet.has(getUnlockRewardKey(achievementId, itemId))
    return {
      itemId,
      name: meta ? meta.itemName : itemId,
      slot: meta ? meta.slot : '',
      rarity: meta ? meta.rarity : '',
      contentHold,
      approved,
      owned: isOwned,
      recorded,
      // 未批准的内容审核件永远不算已发放；审核中状态即使进度达成也不得显示为已拥有
      pendingContent: contentHold && !approved,
      pending: achieved && !isOwned
    }
  })
}
