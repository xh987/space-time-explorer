/**
 * 学习伙伴：本地日键状态机、喂养、出游、5 张成组解锁、被动回流。
 * 日期只使用 YYYY-MM-DD 日键与纯日期序号，不使用 UTC 或毫秒时间戳相减。
 */

import { ATLAS_SUBJECTS } from './knowledgeAtlas'
import { itemById } from './partnerItems'
import { itemMeta } from './partnerCatalog'
import { moodCurveOf, personaExpPercent, personaOutingCoinPercent } from './companionPersona'
import { buildChapterTag } from './levelUtils'
import {
  DEFAULT_COMPANION,
  COMPANION_MAX_LEVEL,
  LEGACY_OUTFIT_REFUNDS,
  normalizeCompanionMood,
  normalizeCompanionCards,
  normalizeCompanionCardSets,
  normalizeCompanionOutfits,
  normalizeCompanionExpedition,
  normalizeCompanionPassive,
  normalizeCompanionExpDaily,
  normalizeLayerPayload
} from './layerMerge'

// 页面用它做经验条/已满级判断，避免各处再写死等级上限
export { COMPANION_MAX_LEVEL } from './layerMerge'

// 喂养改为每天 1 次、10 金币：金币收支回到正向，心情主要由答题回补
export const FEED_COST = 10
export const FEED_EXP = 10
export const FEED_MAX = 1
// 心情衰减/回补的默认曲线在 companionPersona.DEFAULT_MOOD_CURVE，角色可覆盖
// 每日上限默认 7 次（免费 1 + 付费 6），Lv6 起开放第 8 次（85 金币）
export const OUTING_COSTS = [0, 25, 35, 45, 55, 65, 75, 85]
export const OUTING_MAX = 7
export const OUTING_BONUS_LEVEL = 6
export const OUTING_MAX_BONUS = 1
export const DUP_COINS = 20
export const SOUVENIR_COINS = 30
export const GUARANTEE_PAID = 3
export const DECAY_MAX_DAYS = 5
// 10 级：满级 3,000 经验；日常约 30/天，正常游玩约 100 天
export const LEVEL_THRESHOLDS = [0, 40, 100, 200, 350, 700, 1150, 1700, 2350, 3000]
// 伙伴经验日帽：日常 2 关约 30 经验，取 2 倍 = 60
export const COMPANION_DAILY_EXP_CAP = 60

// 集卡组保留名称与权重，不再有整套装扮 id/售价
export const CARD_PACK_GROUPS = [
  { key: 'history:upper', name: '学士系列', short: '历史·七上', weight: 15 },
  { key: 'history:lower', name: '探险系列', short: '历史·七下', weight: 15 },
  { key: 'geography:upper', name: '星夜系列', short: '地理·七上', weight: 15 },
  { key: 'morality:upper', name: '春日系列', short: '道法·七上', weight: 15 }
]

// 集齐 5 张卡的固定赠品：直接写进 owned 的单品 id
export const CARD_SET_GIFTS = {
  'history:upper': 'hat-graduate',
  'history:lower': 'back-pack',
  'geography:upper': 'ear-chain',
  'morality:upper': 'hair-buns'
}

export function outingMaxFor(level) {
  return OUTING_MAX + (Number(level) >= OUTING_BONUS_LEVEL ? OUTING_MAX_BONUS : 0)
}

// 角色只做行为包：影响性格、台词与加成，不改变外观（外观仍只走 base-1 + 分层）
// 480/520 为售价，+5% 金币被动与行为加成见 companionPersona
export const COMPANION_CHARACTERS = [
  { id: 'char-sage', name: '学者', short: '学者', price: 480, image: 'guide-sage', coinBonus: 0.05, tagline: '治学 · 稳', bonusLabel: '金币 +5% · 伙伴经验 +10%' },
  { id: 'char-scout', name: '侦察', short: '侦察', price: 520, image: 'guide-scout', coinBonus: 0.05, tagline: '探索 · 冲', bonusLabel: '金币 +5% · 出游金币 +10%' }
]

function pad2(n) {
  return n < 10 ? `0${n}` : `${n}`
}

function parseDateKey(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null
  const [y, m, d] = key.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31) return null
  return { y, m, d }
}

// Civil date -> serial，纯整数运算，不依赖 Date/UTC/时区
function daysFromCivil(y, m, d) {
  const yy = y - (m <= 2 ? 1 : 0)
  const era = Math.floor(yy / 400)
  const yoe = yy - era * 400
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy
  return era * 146097 + doe - 719468
}

export function dateSerial(key) {
  const p = parseDateKey(key)
  if (!p) return null
  return daysFromCivil(p.y, p.m, p.d)
}

export function diffDays(fromKey, toKey) {
  const a = dateSerial(fromKey)
  const b = dateSerial(toKey)
  if (a === null || b === null) return null
  return b - a
}

/**
 * 连续学习状态（纯函数，不读写存档）：
 * - gap：今天 - 上次学习日的天数；从未学过为 null
 * - todayStudied：今天是否已学
 * - broken：上次学习日早于昨天（gap >= 2），即断签
 * - streak：外部传入的连续天数，默认 0
 * 注意：markStudyDay 之后调用时 gap 恒为 0、broken 恒为 false，
 * 要判断“今天补签”请在 markStudyDay 之前取状态。
 */
export function streakState(user, todayKey, streakDays = 0) {
  const last = (user && user.lastStudyDate) || ''
  const gap = last ? diffDays(last, todayKey) : null
  return {
    gap,
    todayStudied: gap === 0,
    broken: gap !== null && gap >= 2,
    streak: Math.max(0, Math.round(Number(streakDays) || 0))
  }
}

export function levelForExp(exp) {
  let level = 1
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (exp >= LEVEL_THRESHOLDS[i]) level = i + 1
  }
  return Math.min(COMPANION_MAX_LEVEL, level)
}

// 伙伴等级称号：Lv10「同行者」只做展示，不加属性
const COMPANION_LEVEL_TITLES = ['初识', '熟悉', '默契', '信赖', '同行', '知己', '羁绊', '守望', '星契', '同行者']

export function companionTitleFor(level) {
  const index = Math.min(COMPANION_LEVEL_TITLES.length - 1, Math.max(0, (Number(level) || 1) - 1))
  return COMPANION_LEVEL_TITLES[index]
}

export function moodBand(value) {
  if (value < 40) return 'low'
  if (value >= 80) return 'happy'
  return 'calm'
}

export function moodLabel(value) {
  if (value < 40) return '有点低落'
  if (value >= 80) return '心情很好'
  return '状态平稳'
}

/**
 * 心情 -> 立绘档位，保留给可能需要情感档位的调用方。
 * 比 moodBand 多一档 tired（<20），0-100 之外的输入先夹紧。
 */
export function companionFace(value) {
  const raw = Number(value)
  const v = Number.isFinite(raw) ? clamp(Math.round(raw), 0, 100) : 60
  if (v < 20) return 'tired'
  if (v < 40) return 'low'
  if (v >= 80) return 'happy'
  return 'calm'
}

/**
 * 答题回补心情：答对按角色曲线回补，封顶按曲线；答错不扣，避免答题受挫再叠一层惩罚。
 * 只做数值计算，不读写存档，由 store 的 applyAnswerMood 落盘。
 */
export function moodAfterAnswer(mood, isCorrect, characterId) {
  const current = clamp(Math.round(Number(mood) || 0), 0, 100)
  if (!isCorrect) return current
  const curve = moodCurveOf(characterId)
  return Math.min(curve.answerCap, current + curve.answerGain)
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n))
}

function maxDate(a, b) {
  if (!a) return b || ''
  if (!b) return a
  return a > b ? a : b
}

// 把 user 层里的 7 个字段补齐并返回副本，不直接改原对象
export function normalizeCompanionFields(user) {
  const u = { ...(user || {}) }
  u.companionMood = normalizeCompanionMood(u.companionMood)
  u.companionCards = normalizeCompanionCards(u.companionCards)
  u.companionCardSets = normalizeCompanionCardSets(u.companionCardSets)
  u.companionOutfits = normalizeCompanionOutfits(u.companionOutfits)
  u.companionExpedition = normalizeCompanionExpedition(u.companionExpedition)
  u.companionPassive = normalizeCompanionPassive(u.companionPassive)
  u.companionExpDaily = normalizeCompanionExpDaily(u.companionExpDaily)
  u.companionExp = Math.max(0, Number(u.companionExp) || 0)
  u.companionLevel = Math.max(
    clamp(Math.round(Number(u.companionLevel) || 1), 1, COMPANION_MAX_LEVEL),
    levelForExp(u.companionExp)
  )
  return u
}

/**
 * 结算本地日：前进则衰减并按日重置；回拨则当天按已用处理，不衰减、不重置。
 * 返回 { user, rollback, dayDiff, decayed }
 */
export function settleCompanion(user, todayKey) {
  const u = normalizeCompanionFields(user)
  const mood = u.companionMood
  const exp = u.companionExpedition
  const lastValid = maxDate(mood.date, exp.date)
  const rollback = !!lastValid && todayKey < lastValid
  let dayDiff = 0
  let decayed = 0

  if (!mood.date) {
    mood.date = todayKey
  } else if (!rollback && todayKey > mood.date) {
    dayDiff = Math.max(0, diffDays(mood.date, todayKey) || 1)
    // 角色心情曲线：学者掉得慢、侦察掉得快；Lv4 每日少掉 5，Lv7 再少掉 2
    const curve = moodCurveOf(u.companionOutfits.wearingCharacter)
    const decayRelief = (u.companionLevel >= 4 ? 5 : 0) + (u.companionLevel >= 7 ? 2 : 0)
    const decayPerDay = Math.max(0, curve.decay - decayRelief)
    decayed = decayPerDay * Math.min(dayDiff, DECAY_MAX_DAYS)
    mood.value = Math.max(0, mood.value - decayed)
    mood.date = todayKey
    mood.feeds = 0
  }

  if (!exp.date) {
    exp.date = todayKey
  } else if (rollback) {
    exp.freeUsed = Math.max(exp.freeUsed, 1)
  } else if (todayKey > exp.date) {
    exp.date = todayKey
    exp.freeUsed = 0
    exp.paidUsed = 0
    exp.last = null
  }

  u.companionLevel = Math.max(u.companionLevel, levelForExp(u.companionExp))
  // 老档补发：已集齐 5 张但赠品未入库的账号，任何结算入口都补一次（已拥有则跳过）
  completedCardSetGroups(u).forEach((key) => grantGiftIfMissing(u, key))
  return { user: u, rollback, dayDiff, decayed }
}

let CARD_POOL_CACHE = null

export function getCardPool() {
  if (CARD_POOL_CACHE) return CARD_POOL_CACHE
  const pool = []
  ATLAS_SUBJECTS.forEach((subject) => {
    subject.volumes.forEach((volume) => {
      const chapters = subject.chapters[volume.key] || []
      chapters.forEach((chapter) => {
        // 生物/化学的名称键是「第N节」，统一走 buildChapterTag，避免 49 张卡名 fallback 成「第N课」
        const chapterTag = buildChapterTag(chapter, subject.id)
        const name = (subject.names && subject.names[chapterTag]) || chapterTag
        pool.push({
          id: `${subject.id}:${volume.key}:${chapter}`,
          subject: subject.id,
          subjectName: subject.name,
          volume: volume.key,
          volumeName: volume.name,
          volumeShort: volume.shortName,
          group: `${subject.id}:${volume.key}`,
          chapter,
          name
        })
      })
    })
  })
  CARD_POOL_CACHE = pool
  return pool
}

export function getGroupCards(groupKey) {
  return getCardPool().filter((card) => card.group === groupKey)
}

/**
 * 知识卡分组：按「学科:册」覆盖全部章节组，共 25 组 / 296 张。
 * 与集卡组（CARD_PACK_GROUPS）分开，集卡组只发固定赠品。
 */
let PACK_GROUPS_CACHE = null
export function getCardPackGroups() {
  if (PACK_GROUPS_CACHE) return PACK_GROUPS_CACHE
  const groups = []
  ATLAS_SUBJECTS.forEach((subject) => {
    subject.volumes.forEach((volume) => {
      const key = `${subject.id}:${volume.key}`
      const total = getGroupCards(key).length
      if (!total) return
      groups.push({
        key,
        subject: subject.id,
        subjectName: subject.name,
        name: volume.name,
        short: `${subject.name}·${volume.shortName}`,
        icon: volume.icon || subject.icon,
        total
      })
    })
  })
  PACK_GROUPS_CACHE = groups
  return groups
}

export function groupProgress(user) {
  const owned = new Set(normalizeCompanionCards(user && user.companionCards).owned)
  const groups = {}
  getCardPool().forEach((card) => {
    if (!groups[card.group]) {
      groups[card.group] = { key: card.group, total: 0, owned: 0, cards: [] }
    }
    groups[card.group].total++
    if (owned.has(card.id)) groups[card.group].owned++
  })
  CARD_PACK_GROUPS.forEach((g) => {
    if (!groups[g.key]) groups[g.key] = { key: g.key, total: 0, owned: 0, cards: [] }
    groups[g.key].name = g.name
    groups[g.key].short = g.short
    groups[g.key].weight = g.weight
  })
  return groups
}

/**
 * 知识卡成套状态：按「学科:册」给出每组 owned/total、是否集齐、是否已领奖。
 * next 为差得最少的一组，用于「差 N 张成套」提示。
 */
export function getCardSetStatus(user) {
  const u = normalizeCompanionFields(user)
  const ownedSet = new Set(u.companionCards.owned)
  const claimedSet = new Set(u.companionCardSets.claimed)
  const groups = getCardPackGroups().map((g) => {
    const cards = getGroupCards(g.key)
    let owned = 0
    cards.forEach((card) => {
      if (ownedSet.has(card.id)) owned++
    })
    const total = cards.length
    return {
      key: g.key,
      short: g.short,
      name: g.name,
      icon: g.icon,
      subject: g.subject,
      subjectName: g.subjectName,
      total,
      owned,
      remaining: Math.max(0, total - owned),
      complete: total > 0 && owned >= total,
      claimed: claimedSet.has(g.key)
    }
  })
  const next = groups
    .filter((g) => !g.complete)
    .sort((a, b) => a.remaining - b.remaining || b.owned - a.owned || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))[0] || null
  return {
    groups,
    next,
    totalGroups: groups.length,
    totalCards: groups.reduce((sum, g) => sum + g.total, 0),
    ownedCards: groups.reduce((sum, g) => sum + g.owned, 0),
    completedCount: groups.filter((g) => g.complete).length,
    claimedCount: groups.filter((g) => g.claimed).length
  }
}

// 老存档首次进入：把当前已集齐的组标为已领，只写记录不补发金币
function seedCardSets(u) {
  if (u.companionCardSets.seeded) return []
  const completed = getCardSetStatus(u).groups.filter((g) => g.complete).map((g) => g.key)
  const claimed = new Set(u.companionCardSets.claimed)
  const added = completed.filter((key) => !claimed.has(key))
  added.forEach((key) => claimed.add(key))
  u.companionCardSets.claimed = Array.from(claimed).sort()
  u.companionCardSets.seeded = true
  return added
}

// 集齐只记录 claimed，不再发放金币；老存档首次进入只补记录
function markCardSetsClaimed(u) {
  const completed = getCardSetStatus(u).groups.filter((g) => g.complete).map((g) => g.key)
  const claimed = new Set(u.companionCardSets.claimed)
  completed.forEach((key) => claimed.add(key))
  u.companionCardSets.claimed = Array.from(claimed).sort()
  u.companionCardSets.seeded = true
}

/**
 * 答题解锁知识卡：只追加未拥有的卡，不扣金币。
 */
export function unlockKnowledgeCards(user, cardIds) {
  const u = normalizeCompanionFields(user)
  seedCardSets(u)
  const owned = u.companionCards.owned.slice()
  const ownedSet = new Set(owned)
  const valid = new Set(getCardPool().map((card) => card.id))
  const added = []
  ;(Array.isArray(cardIds) ? cardIds : []).forEach((id) => {
    if (typeof id !== 'string' || !valid.has(id) || ownedSet.has(id)) return
    ownedSet.add(id)
    owned.push(id)
    added.push(id)
  })
  if (!added.length) {
    return {
      data: u,
      result: { ok: true, count: 0, added: [], newlyUnlockedGifts: [] }
    }
  }
  const beforeCompleted = completedCardSetGroups(u)
  u.companionCards.owned = owned
  const newlyCompleted = completedCardSetGroups(u).filter((key) => !beforeCompleted.includes(key))
  const newlyUnlockedGifts = newlyCompleted.map((key) => grantGiftIfMissing(u, key)).filter(Boolean)
  markCardSetsClaimed(u)
  return { data: u, result: { ok: true, count: added.length, added, newlyUnlockedGifts } }
}

// 集卡赠品：固定单品直接写进 owned，不改当前穿搭；已拥有则跳过
function grantGiftIfMissing(u, groupKey) {
  const giftId = CARD_SET_GIFTS[groupKey]
  if (!giftId || !itemById(giftId)) return ''
  if (u.companionOutfits.owned.includes(giftId)) return ''
  u.companionOutfits.owned = u.companionOutfits.owned.concat(giftId)
  return giftId
}

/**
 * 成套结算入口：只补记录，不发奖。
 * 页面 onShow 与出游/解锁事务都会走这里，claimed 保证只写一次。
 */
export function settleCardSetRewards(user) {
  const u = normalizeCompanionFields(user)
  const seededGroups = seedCardSets(u)
  markCardSetsClaimed(u)
  // 老档补发：已集齐但赠品没进 owned 的账号，在这里补一次；已拥有则跳过
  const repairedGifts = completedCardSetGroups(u).map((key) => grantGiftIfMissing(u, key)).filter(Boolean)
  return {
    data: u,
    result: {
      ok: true,
      seeded: seededGroups.length,
      seededGroups,
      repairedGifts
    }
  }
}

// 已集齐 5 张的卡组（按 CARD_PACK_GROUPS 顺序返回组键）
export function completedCardSetGroups(user) {
  const cards = normalizeCompanionCards(user && user.companionCards)
  return CARD_PACK_GROUPS.filter((g) => getGroupCards(g.key).filter((c) => cards.owned.includes(c.id)).length >= 5).map((g) => g.key)
}

export function cardSetGiftId(groupKey) {
  return CARD_SET_GIFTS[groupKey] || ''
}

function pickGroup(rand) {
  const unlockWeight = CARD_PACK_GROUPS.reduce((sum, g) => sum + g.weight, 0)
  const total = 100
  const roll = rand() * total
  if (roll < unlockWeight) {
    let acc = 0
    for (const g of CARD_PACK_GROUPS) {
      acc += g.weight
      if (roll < acc) return g.key
    }
    return CARD_PACK_GROUPS[CARD_PACK_GROUPS.length - 1].key
  }
  const rest = Object.keys(groupProgress({})).filter((key) => !CARD_PACK_GROUPS.some((g) => g.key === key))
  const idx = Math.floor(rand() * rest.length)
  return rest[Math.min(rest.length - 1, idx)]
}

function pickCardFromGroup(groupKey, owned, rand) {
  const cards = getGroupCards(groupKey)
  if (!cards.length) return null
  const unowned = cards.filter((c) => !owned.includes(c.id))
  if (unowned.length && rand() < 0.75) {
    return unowned[Math.floor(rand() * unowned.length)]
  }
  return cards[Math.floor(rand() * cards.length)]
}

function pickUnownedFromGroup(groupKey, owned, rand = Math.random) {
  const unowned = getGroupCards(groupKey).filter((c) => !owned.includes(c.id))
  if (!unowned.length) return null
  return unowned[Math.floor(rand() * unowned.length)]
}

// 伙伴经验统一入口：先按当天日帽截断，再累加与升级；跨天自动重置已用额度
function addExpCapped(u, amount, todayKey) {
  const key = todayKey || ''
  if (!key || u.companionExpDaily.date !== key) {
    u.companionExpDaily = { date: key, gained: 0 }
  }
  const remain = Math.max(0, COMPANION_DAILY_EXP_CAP - u.companionExpDaily.gained)
  const gain = Math.min(Math.max(0, amount), remain)
  u.companionExpDaily.gained += gain
  u.companionExp += gain
  u.companionLevel = Math.max(u.companionLevel, levelForExp(u.companionExp))
  return { gain, capped: gain < amount }
}

/**
 * 答题成长：每关 +5、每答对 +1，由结果页按实际局结算一次。
 * 学者角色按结算值 +10% 向下取整，再受每日 60 经验日帽约束。
 */
export function gainCompanionExp(user, amount, todayKey) {
  const u = normalizeCompanionFields(user)
  const base = Math.max(0, Math.round(Number(amount) || 0))
  const percent = personaExpPercent(u.companionOutfits.wearingCharacter)
  const requested = percent > 0 && base > 0 ? Math.floor(base * (1 + percent / 100)) : base
  const beforeLevel = u.companionLevel
  const { gain, capped } = addExpCapped(u, requested, todayKey)
  return {
    data: u,
    result: {
      ok: true,
      gain,
      base,
      requested,
      capped,
      levelUp: u.companionLevel > beforeLevel,
      level: u.companionLevel
    }
  }
}

/**
 * 喂养：expectedSlot 是点击时 UI 看到的 feeds+1。
 * 事务内以 localStorage 当前值为准；若该槽已被其他标签占用，不扣币。
 */
export function feedCompanion(user, todayKey, expectedSlot) {
  const u = settleCompanion(user, todayKey).user
  const slot = Number(expectedSlot) || u.companionMood.feeds + 1
  if (slot > FEED_MAX) {
    return { data: u, result: { ok: false, reason: 'max' } }
  }
  if (u.companionMood.feeds >= slot) {
    return { data: u, result: { ok: false, reason: 'duplicate' } }
  }
  if ((Number(u.coins) || 0) < FEED_COST) {
    return { data: u, result: { ok: false, reason: 'poor' } }
  }
  u.coins = (Number(u.coins) || 0) - FEED_COST
  // 角色心情曲线：学者回得少、侦察回得多；喂食金币与经验不变
  const feedMood = moodCurveOf(u.companionOutfits.wearingCharacter).feed
  u.companionMood.value = clamp(u.companionMood.value + feedMood, 0, 100)
  u.companionMood.date = todayKey
  u.companionMood.feeds = slot
  const expRes = addExpCapped(u, FEED_EXP, todayKey)
  return {
    data: u,
    result: { ok: true, slot, cost: FEED_COST, mood: feedMood, exp: expRes.gain, capped: expRes.capped }
  }
}

/**
 * 出游：expectedSlot 是点击时 UI 看到的已用次数+1。
 * 双条件：当日已答题 + 今日已喂 >=1；回拨日免费次数按已用。
 */
export function outingCompanion(user, todayKey, expectedSlot, rand = Math.random) {
  const settled = settleCompanion(user, todayKey)
  const u = settled.user
  seedCardSets(u)
  const used = u.companionExpedition.freeUsed + u.companionExpedition.paidUsed
  const slot = Number(expectedSlot) || used + 1
  if (slot > outingMaxFor(u.companionLevel)) {
    return { data: u, result: { ok: false, reason: 'max' } }
  }
  if (settled.rollback && slot === 1) {
    return { data: u, result: { ok: false, reason: 'rollback' } }
  }
  if (u.companionExpedition.freeUsed + u.companionExpedition.paidUsed >= slot) {
    return { data: u, result: { ok: false, reason: 'duplicate' } }
  }
  if (u.lastStudyDate !== todayKey) {
    return { data: u, result: { ok: false, reason: 'noStudy' } }
  }
  if (u.companionMood.feeds < 1) {
    return { data: u, result: { ok: false, reason: 'noFeed' } }
  }
  const cost = OUTING_COSTS[slot - 1]
  if ((Number(u.coins) || 0) < cost) {
    return { data: u, result: { ok: false, reason: 'poor', cost } }
  }

  u.coins = (Number(u.coins) || 0) - cost
  if (slot === 1) u.companionExpedition.freeUsed = 1
  else u.companionExpedition.paidUsed += 1

  const owned = u.companionCards.owned
  const paid = slot > 1
  // 付费出游计入保底；免费次数不计
  if (paid) {
    u.companionExpedition.pity = Math.min(GUARANTEE_PAID, (Number(u.companionExpedition.pity) || 0) + 1)
  }
  const targetKey = u.companionExpedition.targetGroup
  const targetUnowned = targetKey ? getGroupCards(targetKey).filter((c) => !owned.includes(c.id)) : []
  // 第 3 次付费出游：优先出当前定向组的未拥有卡；定向组已集齐则回退到首个未集齐组
  let card = null
  let guaranteed = false
  if (paid && u.companionExpedition.pity >= GUARANTEE_PAID) {
    const fallbackKey = targetUnowned.length
      ? targetKey
      : (getCardPackGroups().find((g) => getGroupCards(g.key).some((c) => !owned.includes(c.id))) || {}).key
    if (fallbackKey) {
      const guaranteedCard = pickUnownedFromGroup(fallbackKey, owned, rand)
      if (guaranteedCard) {
        card = guaranteedCard
        guaranteed = true
      }
    }
  }

  const mood = u.companionMood.value
  // Lv2：出游出卡率 +5%（心情低 0.40→0.45，正常 0.70→0.75）
  const cardRate = Math.min(1, (mood < 40 ? 0.4 : 0.7) + (u.companionLevel >= 2 ? 0.05 : 0))
  const souvenirRate = mood < 40 ? 0.3 : 0.2
  let outcome
  let isNew = false
  let coinsGain = 0
  let moodGain = 0
  let expGain = 5
  let giftUnlocked = ''

  if (!guaranteed) {
    const roll = rand()
    if (roll < cardRate) {
      const groupKey = pickGroup(rand)
      card = pickCardFromGroup(groupKey, owned, rand)
      if (card && !owned.includes(card.id)) {
        // 自然出到的定向组新卡也算保底达成，计数归零
        if (card.group === targetKey) u.companionExpedition.pity = 0
      } else if (card) {
        u.companionCards.dup[card.id] = Math.min(99, (Number(u.companionCards.dup[card.id]) || 0) + 1)
        coinsGain = DUP_COINS
        expGain = 5 + 2
        outcome = 'dup'
      } else {
        coinsGain = DUP_COINS
        expGain = 5 + 2
        outcome = 'dup'
      }
    } else if (roll < cardRate + souvenirRate) {
      coinsGain = SOUVENIR_COINS
      moodGain = 5
      outcome = 'souvenir'
    } else {
      moodGain = 10
      outcome = 'mood'
    }
  }

  if (card && !owned.includes(card.id)) {
    u.companionCards.owned = owned.concat(card.id)
    coinsGain = 0
    moodGain = 0
    expGain = 5 + 8
    isNew = true
    outcome = 'card'
    if (guaranteed) u.companionExpedition.pity = 0
    // 同组累计 5 张不同卡：赠送该组固定单品，直接写进 owned
    const groupCards = getGroupCards(card.group)
    const groupOwned = u.companionCards.owned.filter((id) => groupCards.some((c) => c.id === id))
    if (groupOwned.length >= 5) {
      giftUnlocked = grantGiftIfMissing(u, card.group)
    }
  } else if (guaranteed) {
    // 理论上不会发生：保底卡已过滤未拥有
    coinsGain = DUP_COINS
    expGain = 5 + 2
    outcome = 'dup'
  }

  // 侦察角色：出游结算金币 +10%（伴手礼 / 重复卡），向下取整；新卡与心情结果不受影响
  const outingPercent = personaOutingCoinPercent(u.companionOutfits.wearingCharacter)
  if (coinsGain > 0 && outingPercent > 0) {
    coinsGain = Math.floor(coinsGain * (1 + outingPercent / 100))
  }
  u.coins = (Number(u.coins) || 0) + coinsGain
  u.companionMood.value = clamp(u.companionMood.value + moodGain, 0, 100)
  const expRes = addExpCapped(u, expGain, todayKey)

  u.companionExpedition.seq = (Number(u.companionExpedition.seq) || 0) + 1
  u.companionExpedition.last = {
    id: card ? card.id : '',
    result: outcome,
    coins: coinsGain,
    mood: moodGain
  }

  return {
    data: u,
    result: {
      ok: true,
      slot,
      cost,
      outcome,
      card,
      isNew,
      guaranteed,
      pity: u.companionExpedition.pity,
      giftUnlocked,
      coins: coinsGain,
      mood: moodGain,
      exp: expRes.gain,
      expCapped: expRes.capped
    }
  }
}

/**
 * 已购整套全额退款：4 套已下架，按 owned 内的 outfit id 记一次账，退完从 owned 移除。
 * 静默、幂等：outfitRefunds 记录已退 id，重复调用/双端合并都不会再补。
 */
export function refundLegacyOutfits(user) {
  const u = normalizeCompanionFields(user)
  const outfits = u.companionOutfits
  const refunds = { ...outfits.outfitRefunds }
  const refundedOutfits = []
  let refunded = 0
  Object.keys(LEGACY_OUTFIT_REFUNDS).forEach((outfitId) => {
    if (!outfits.owned.includes(outfitId) || refunds[outfitId]) return
    const amount = LEGACY_OUTFIT_REFUNDS[outfitId]
    refunds[outfitId] = amount
    refunded += amount
    refundedOutfits.push(outfitId)
  })
  if (!refundedOutfits.length) {
    return { reason: 'nochange', result: { ok: true, skipped: true, refunded: 0, outfits: [] } }
  }
  u.coins = (Number(u.coins) || 0) + refunded
  outfits.outfitRefunds = refunds
  outfits.owned = outfits.owned.filter((id) => !refundedOutfits.includes(id))
  return { data: u, result: { ok: true, refunded, outfits: refundedOutfits } }
}

/**
 * 面部互斥：穿戴/购买时把冲突件从 layers 写掉，保证存储与界面一致。
 * 与 resolveFace 同一条规则，只是方向反过来：新戴的件优先，旧冲突件被摘下。
 * 返回被摘下的件，供 UI 提示；读不到明确冲突时不动其它槽。
 */
export function applyFaceConflicts(outfits, slot, id) {
  const removed = []
  const clear = (key) => {
    const current = outfits.layers[key]
    if (!current) return
    const item = itemById(current)
    removed.push({ slot: key, itemId: current, name: (item && item.name) || current })
    outfits.layers[key] = ''
  }
  if (slot === 'mask') {
    clear('glasses')
    const meta = itemMeta(id)
    if (meta && meta.coverage === 'full') {
      clear('mouth')
      clear('beard')
    }
  } else if (slot === 'glasses') {
    clear('mask')
  } else if (slot === 'mouth') {
    const mask = itemMeta(outfits.layers.mask)
    if (mask && mask.coverage === 'full') clear('mask')
    const beard = itemMeta(outfits.layers.beard)
    if (beard && beard.hidesMouth) clear('beard')
  } else if (slot === 'beard') {
    const mask = itemMeta(outfits.layers.mask)
    if (mask && mask.coverage === 'full') clear('mask')
    const beard = itemMeta(id)
    if (beard && beard.hidesMouth) clear('mouth')
  }
  return removed
}

/**
 * 分层穿戴：只接受已购条目（成就型由达成状态授权），写对应槽位；不扣币。
 */
export function wearLayer(user, slot, id, granted = false) {
  const u = normalizeCompanionFields(user)
  const item = itemById(id)
  const owned = item && (u.companionOutfits.owned.includes(id) || (granted && Boolean(item.achievement)))
  if (!item || item.slot !== slot || !owned) {
    return { data: u, result: { ok: false, reason: 'locked' } }
  }
  const removed = applyFaceConflicts(u.companionOutfits, slot, id)
  u.companionOutfits.layers[slot] = id
  return { data: u, result: { ok: true, slot, itemId: id, cost: 0, removed } }
}

/**
 * 分层直购：未购扣币并入 owned，已购只切换；购买后立即穿上。
 * 成就型条目不出售，只能靠达成成就解锁。
 */
export function buyLayer(user, slot, id) {
  const u = normalizeCompanionFields(user)
  const item = itemById(id)
  if (!item || item.slot !== slot) {
    return { data: u, result: { ok: false, reason: 'invalid' } }
  }
  if (item.achievement) {
    return { data: u, result: { ok: false, reason: 'locked' } }
  }
  const outfits = u.companionOutfits
  const owned = outfits.owned.includes(id)
  if (!owned) {
    if ((Number(u.coins) || 0) < item.price) {
      return { data: u, result: { ok: false, reason: 'poor', cost: item.price } }
    }
    u.coins = (Number(u.coins) || 0) - item.price
    outfits.owned = outfits.owned.concat(id)
  }
  // 购买/穿戴新件时先摘掉冲突件，扣费只发生一次，不让新件“看不见”
  const removed = applyFaceConflicts(outfits, slot, id)
  outfits.layers[slot] = id
  return {
    data: u,
    result: { ok: true, reason: owned ? 'worn' : 'buy', slot, itemId: id, cost: owned ? 0 : item.price, removed }
  }
}

/**
 * 试穿合成：在已穿 layers 上按顺序叠加试穿件，互斥规则与正式穿戴共用同一实现。
 * 返回 { layers, removed }；removed 是被试穿件暂时隐藏的件，只影响预览，不改存储。
 */
export function composeTryOnLayers(base, entries) {
  const layers = { ...(base || {}) }
  const removed = []
  const source = Array.isArray(entries) ? entries : []
  source.forEach((entry) => {
    if (!entry || !entry.slot || !entry.id) return
    applyFaceConflicts({ layers }, entry.slot, entry.id).forEach((r) => removed.push(r))
    layers[entry.slot] = entry.id
  })
  return { layers, removed }
}

/**
 * 批量分层购买：一次事务内校验整单，只扣一次总价，逐件入库后按顺序落槽。
 * 余额不足整单拒绝，不产生部分扣费；含成就型条目时整单拒绝。
 */
export function buyLayers(user, entries) {
  const u = normalizeCompanionFields(user)
  const outfits = u.companionOutfits
  const source = Array.isArray(entries) ? entries : []
  const list = []
  const seen = new Set()
  let total = 0
  for (let i = 0; i < source.length; i++) {
    const entry = source[i] || {}
    const item = itemById(entry.id)
    if (!item || item.slot !== entry.slot) {
      return { data: u, result: { ok: false, reason: 'invalid' } }
    }
    if (item.achievement) {
      return { data: u, result: { ok: false, reason: 'locked', itemId: item.id } }
    }
    if (seen.has(item.id)) continue
    seen.add(item.id)
    if (!outfits.owned.includes(item.id)) total += item.price
    list.push({ slot: entry.slot, item })
  }
  if (!list.length) return { data: u, result: { ok: false, reason: 'empty' } }
  const coins = Number(u.coins) || 0
  if (coins < total) {
    return { data: u, result: { ok: false, reason: 'poor', cost: total, short: total - coins } }
  }
  u.coins = coins - total
  const added = []
  list.forEach(({ item }) => {
    if (!outfits.owned.includes(item.id)) {
      outfits.owned.push(item.id)
      added.push(item.id)
    }
  })
  const removed = []
  list.forEach(({ slot, item }) => {
    applyFaceConflicts(outfits, slot, item.id).forEach((r) => removed.push(r))
    outfits.layers[slot] = item.id
  })
  return {
    data: u,
    result: { ok: true, cost: total, count: list.length, added, removed }
  }
}

/**
 * 出游保底定向组：只写 companionExpedition.targetGroup，空字符串表示不指定。
 * 组键沿用卡池的「学科:册」，老存档缺省即空串。
 */
export function setExpeditionTarget(user, groupKey) {
  const u = normalizeCompanionFields(user)
  const key = typeof groupKey === 'string' ? groupKey : ''
  if (key && !getCardPackGroups().some((g) => g.key === key)) {
    return { data: u, result: { ok: false, reason: 'invalid' } }
  }
  u.companionExpedition.targetGroup = key
  return { data: u, result: { ok: true, targetGroup: key } }
}

/**
 * 角色购买/切换：未拥有时扣币入库并切换，已拥有时只切换性格。
 * 角色只改行为层，不再清空分层装扮。
 */
export function buyCharacter(user, characterId) {
  const u = normalizeCompanionFields(user)
  const character = COMPANION_CHARACTERS.find((c) => c.id === characterId)
  if (!character) {
    return { data: u, result: { ok: false, reason: 'invalid' } }
  }
  if (u.companionOutfits.owned.includes(characterId)) {
    if (u.companionOutfits.wearingCharacter === characterId) {
      return { data: u, result: { ok: false, reason: 'owned', cost: character.price } }
    }
    u.companionOutfits.wearingCharacter = characterId
    return { data: u, result: { ok: true, reason: 'worn', characterId, cost: 0 } }
  }
  if ((Number(u.coins) || 0) < character.price) {
    return { data: u, result: { ok: false, reason: 'poor', cost: character.price } }
  }
  u.coins = (Number(u.coins) || 0) - character.price
  u.companionOutfits.owned = u.companionOutfits.owned.concat(characterId)
  u.companionOutfits.wearingCharacter = characterId
  return {
    data: u,
    result: { ok: true, reason: 'buy', characterId, cost: character.price }
  }
}

/**
 * 已购立绘下架兜底：持有已下架 char-* 的账号一次性返还对应金币，写标记防重复。
 * 角色已恢复上架，当前没有任何 offSale 角色：直接返回 skipped，不写盘、不返币，
 * 保证历史标记与双端各自返还的路径都不可能再被触发。
 */
export function refundDelistedIllustration(user) {
  const u = normalizeCompanionFields(user)
  const outfits = u.companionOutfits
  if (outfits.illustrationRefunded) {
    return { data: u, result: { ok: true, skipped: true, refunded: 0 } }
  }
  const delisted = COMPANION_CHARACTERS.filter((c) => c.offSale)
  if (!delisted.length) {
    return { reason: 'nochange', result: { ok: true, skipped: true, refunded: 0 } }
  }
  const ownedCharacters = outfits.owned.filter((id) => delisted.some((c) => c.id === id))
  if (!ownedCharacters.length) {
    return { reason: 'nochange', result: { ok: true, skipped: true, refunded: 0 } }
  }
  const refunded = ownedCharacters.reduce((sum, id) => {
    const character = COMPANION_CHARACTERS.find((c) => c.id === id)
    return sum + ((character && character.price) || 0)
  }, 0)
  u.coins = (Number(u.coins) || 0) + refunded
  outfits.illustrationRefunded = true
  return { data: u, result: { ok: true, refunded, characters: ownedCharacters } }
}

export function unlockPassive(user, hasComboMaster, todayKey) {
  const u = normalizeCompanionFields(user)
  if (!hasComboMaster || u.companionPassive.unlocked) {
    return { data: u, result: { ok: false } }
  }
  u.companionPassive = {
    unlocked: true,
    badgeId: 'combo_master',
    unlockedDate: todayKey
  }
  return { data: u, result: { ok: true } }
}

/**
 * 金币被动汇总（按来源各计一次，不重复）：
 * - 陪读专注：Lv5 前 10%，Lv5 起 20%（只需解锁徽章，不再要求心情/喂养）
 * - Lv3：+5%
 * - 当前佩戴角色：+5%（只算佩戴的那一个）
 * 上限 30%，避免未来来源叠加失控。
 */
export function companionCoinBonus(user) {
  const u = normalizeCompanionFields(user)
  let percent = 0
  if (u.companionPassive.unlocked) {
    percent = u.companionLevel >= 5 ? 20 : 10
  }
  if (u.companionLevel >= 3) percent += 5
  const wornCharacter = COMPANION_CHARACTERS.find((c) => c.id === u.companionOutfits.wearingCharacter)
  if (wornCharacter) percent += Math.round((wornCharacter.coinBonus || 0) * 100)
  return Math.min(percent, 30) / 100
}

export function passiveBonus(user) {
  return companionCoinBonus(user)
}

export function pickCompanionFields(user) {
  const u = normalizeCompanionFields(user)
  return {
    companionMood: u.companionMood,
    companionLevel: u.companionLevel,
    companionExp: u.companionExp,
    companionCards: u.companionCards,
    companionCardSets: u.companionCardSets,
    companionOutfits: u.companionOutfits,
    companionExpedition: u.companionExpedition,
    companionPassive: u.companionPassive,
    companionExpDaily: u.companionExpDaily
  }
}

export function companionSnapshotEqual(a, b) {
  const fa = normalizeCompanionFields(a)
  const fb = normalizeCompanionFields(b)
  const pick = (u) => ({
    coins: Number(u.coins) || 0,
    lastStudyDate: u.lastStudyDate || null,
    companionMood: u.companionMood,
    companionLevel: u.companionLevel,
    companionExp: u.companionExp,
    companionCards: u.companionCards,
    companionCardSets: u.companionCardSets,
    companionOutfits: u.companionOutfits,
    companionExpedition: u.companionExpedition,
    companionPassive: u.companionPassive,
    companionExpDaily: u.companionExpDaily
  })
  return JSON.stringify(pick(fa)) === JSON.stringify(pick(fb))
}

export function companionDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_COMPANION))
}

export function normalizeUserSnapshot(data) {
  return normalizeLayerPayload('user', data)
}
