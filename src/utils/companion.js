/**
 * 学习伙伴：本地日键状态机、喂养、出游、5 张成组解锁、被动回流。
 * 日期只使用 YYYY-MM-DD 日键与纯日期序号，不使用 UTC 或毫秒时间戳相减。
 */

import { ATLAS_SUBJECTS } from './knowledgeAtlas'
import { itemById, WARDROBE_SLOTS } from './partnerItems'
import { applyLegacyWardrobeRefund, isLegacyWardrobeItem, stripLegacyWardrobeItems } from './legacyWardrobeRefund'
import { itemMeta } from './partnerCatalog'
import { faceConflictSlots } from '../v3/face-rules.js'
import { wearableConflictSlots } from '../v3/wearable-conflicts.js'
import { moodCurveOf, personaExpPercent } from './companionPersona'
import { buildChapterTag } from './levelUtils'
import { canonicalCardId } from './cardIds'
import {
  COLLECT_WEEKLY_LIMIT,
  COLLECT_PITY_LIMIT,
  COLLECT_EPIC_PITY_LIMIT,
  COLLECTION_GEN_V166,
  normalizeCollection,
  normalizeTargetSubject,
  collectibleById,
  exchangeCostOf,
  pickExclusiveTarget,
  addExclusive,
  refundExclusiveOnOwned,
  genericExchangeCostOf,
  genericRate,
  rollCollectible,
  markOwnedSeq
} from './collectibles'
import { getLocalDateKey, getLocalWeekKey } from './localDate'
import {
  DEFAULT_COMPANION,
  COMPANION_MAX_LEVEL,
  LEGACY_OUTFIT_REFUNDS,
  normalizeCompanionMood,
  normalizeCompanionCards,
  normalizeCompanionCardSets,
  normalizeCompanionOutfits,
  normalizeCompanionLayers,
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
// 每日上限 3 次（免费 1 + 付费 2），等级不再增加次数
export const OUTING_COSTS = [0, 30, 50]
export const OUTING_MAX = 3
// 没出新件时的通用残片：固定 2 片，配合「本次没有发现新藏品」的明确文案
const OUTING_MISS_FRAGMENTS = 2
// 史诗保底：出到这三档都算「已出史诗及以上」，计数清零
const RARITY_AT_LEAST_EPIC = ['epic', 'legendary', 'mythic']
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

// 集齐 5 张卡的历史赠品映射：4 件旧件已下架，grantGiftIfMissing 会跳过所有旧件，
// 保留映射仅用于兼容读取旧存档与后续新增非旧件赠品
export const CARD_SET_GIFTS = {
  'history:upper': 'hat-graduate',
  'history:lower': 'back-pack',
  'geography:upper': 'ear-chain',
  'morality:upper': 'hair-buns'
}

export function outingMaxFor() {
  return OUTING_MAX
}

// 角色只做行为包：影响性格、台词与加成，不改变外观（外观仍只走 base-1 + 分层）
// 480/520 为售价，+5% 金币被动与行为加成见 companionPersona
export const COMPANION_CHARACTERS = [
  { id: 'char-sage', name: '学者', short: '学者', price: 480, image: 'guide-sage', coinBonus: 0.05, tagline: '治学 · 稳', bonusLabel: '关卡/速通/每日/随机基础金币 +5% · 伙伴经验 +10%' },
  { id: 'char-scout', name: '侦察', short: '侦察', price: 520, image: 'guide-scout', coinBonus: 0.05, tagline: '探索 · 冲', bonusLabel: '关卡/速通/每日/随机基础金币 +5% · 出游消耗 -10%' }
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
  // 读档/结算/解锁全链路过滤 owned 与 layers 中的已下架旧件；账本原样保留，不重复退款
  u.companionOutfits = stripLegacyWardrobeItems(normalizeCompanionOutfits(u.companionOutfits))
  u.companionExpedition = normalizeCompanionExpedition(u.companionExpedition)
  u.companionCollection = normalizeCollection(u.companionCollection)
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
 * 结算本地日：跨天/日期回拨/老档空日期都会把当天次数清零或保持已用。
 * - 前进：按日衰减并重置喂养与出游次数
 * - 回拨（手动改时间/切时区）：日键水位只向前，不衰减、也不清零当天次数，
 *   避免「回拨一次多拿 60 经验 + 3 次出游 + 1 次喂养」，与 repeatCoinCap/expReward 同口径
 * - 空日期（老档或字段丢失）：一律按陈旧计数处理，不能带着旧次数进入今天
 * 返回 { user, rollback, dayDiff, decayed }
 */
export function settleCompanion(user, todayKey) {
  const u = normalizeCompanionFields(user)
  const mood = u.companionMood
  const exp = u.companionExpedition
  const key = todayKey || getLocalDateKey()
  const lastValid = maxDate(mood.date, exp.date)
  // 经验日帽的日期也并入水位：只回拨经验日帽一处同样能重置经验额度
  const watermark = maxDate(lastValid, (u.companionExpDaily && u.companionExpDaily.date) || '')
  const rollback = !!watermark && key < watermark
  let dayDiff = 0
  let decayed = 0
  // 喂养/出游都会写 companionExpDaily.date；它早于今天说明当天没有任何喂养/出游动作
  const expDailyDate = (u.companionExpDaily && u.companionExpDaily.date) || ''
  const stampStale = !expDailyDate || expDailyDate < key

  if (rollback) {
    // 回拨：水位日与当天次数原样保留，喂养/出游/经验都被锁在水位日的已用状态，
    // 等真实日期追平水位后自然换天
    if (!mood.date) mood.date = key
    if (!exp.date) exp.date = key
  } else {
    if (mood.date !== key) {
      if (mood.date && key > mood.date) {
        dayDiff = Math.max(0, diffDays(mood.date, key) || 1)
        // 角色心情曲线：学者掉得慢、侦察掉得快；Lv4 每日少掉 5，Lv7 再少掉 2
        const curve = moodCurveOf(u.companionOutfits.wearingCharacter)
        const decayRelief = (u.companionLevel >= 4 ? 5 : 0) + (u.companionLevel >= 7 ? 2 : 0)
        const decayPerDay = Math.max(0, curve.decay - decayRelief)
        decayed = decayPerDay * Math.min(dayDiff, DECAY_MAX_DAYS)
        mood.value = Math.max(0, mood.value - decayed)
      }
      mood.date = key
      mood.feeds = 0
    } else if (mood.feeds > 0 && stampStale) {
      // 日期已被合并写成今天、喂养次数却来自昨天：按陈旧计数清零，
      // 否则今天一进页面就显示「今日已喂完」。
      mood.feeds = 0
    }

    // 出游次数只认日键：空日期、跨天都直接归零。
    // 另一类脏数据：日期被合并写成今天、次数留在昨天。出游要求当天先学习，
    // 且出游必写当日经验日帽；两者都对不上时不可能产生今天的次数，同样清零。
    if (exp.date !== key) {
      exp.date = key
      exp.freeUsed = 0
      exp.paidUsed = 0
      exp.last = null
    } else if ((exp.freeUsed > 0 || exp.paidUsed > 0) && (stampStale || u.lastStudyDate !== key)) {
      exp.freeUsed = 0
      exp.paidUsed = 0
      exp.last = null
    }
  }

  u.companionLevel = Math.max(u.companionLevel, levelForExp(u.companionExp))
  // 老档补发：已集齐 5 张但赠品未入库的账号，任何结算入口都补一次（已拥有则跳过）
  completedCardSetGroups(u).forEach((key2) => grantGiftIfMissing(u, key2))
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
          // 卡面课次前缀（第N课/第N节）：知识关联页与卡片错题都读这个字段
          chapterTag,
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
 * 知识卡分组：按「学科:册」覆盖全部章节组，张数跟随图鉴实际课次（ATLAS_TOTAL）。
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
  // 旧卡 id 先归一到 canonical，套卡组与卡池同口径，避免旧档少计一张
  const owned = new Set(normalizeCompanionCards(user && user.companionCards).owned.map(canonicalCardId))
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
  const ownedSet = new Set((u.companionCards.owned || []).map(canonicalCardId))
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

// 集卡赠品：固定单品直接写进 owned，不改当前穿搭；旧件已下架一律跳过，已拥有则跳过
function grantGiftIfMissing(u, groupKey) {
  const giftId = CARD_SET_GIFTS[groupKey]
  if (!giftId || isLegacyWardrobeItem(giftId) || !itemById(giftId)) return ''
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
  const owned = new Set(cards.owned.map(canonicalCardId))
  return CARD_PACK_GROUPS.filter((g) => getGroupCards(g.key).filter((c) => owned.has(c.id)).length >= 5).map((g) => g.key)
}

export function cardSetGiftId(groupKey) {
  const giftId = CARD_SET_GIFTS[groupKey] || ''
  return giftId && !isLegacyWardrobeItem(giftId) ? giftId : ''
}

// 伙伴经验统一入口：先按当天日帽截断，再累加与升级；跨天自动重置已用额度
function addExpCapped(u, amount, todayKey) {
  const key = todayKey || ''
  // 日期回拨：已用日键晚于今天时不再发放，也不把已用额度清零重来
  if (key && u.companionExpDaily.date && key < u.companionExpDaily.date) {
    return { gain: 0, capped: Math.max(0, amount) > 0 }
  }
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
 * 只有基础经验进每日 60 帽；学者角色 +10% 的加成不计入帽，按已发基础经验另算。
 */
export function gainCompanionExp(user, amount, todayKey) {
  const u = normalizeCompanionFields(user)
  const base = Math.max(0, Math.round(Number(amount) || 0))
  const percent = personaExpPercent(u.companionOutfits.wearingCharacter)
  const beforeLevel = u.companionLevel
  const { gain, capped } = addExpCapped(u, base, todayKey)
  // 学者加成不占 60 日帽：只对实际入账的基础经验加成，帽满时自然为 0
  const bonus = percent > 0 && gain > 0 ? Math.floor(gain * percent / 100) : 0
  if (bonus > 0) {
    u.companionExp += bonus
    u.companionLevel = Math.max(u.companionLevel, levelForExp(u.companionExp))
  }
  return {
    data: u,
    result: {
      ok: true,
      gain: gain + bonus,
      base,
      requested: base + bonus,
      bonus,
      capped,
      levelUp: u.companionLevel > beforeLevel,
      level: u.companionLevel
    }
  }
}

/**
 * 喂养实付金币：当日伙伴经验帽已满时为 0（只回心情不产经验，也就不扣币）。
 * 页面展示与事务内判定共用这一个函数，避免「按钮显示 10 币、实际不扣」。
 */
export function feedCostFor(user, todayKey) {
  const u = normalizeCompanionFields(user)
  const key = todayKey || ''
  const storedDate = u.companionExpDaily.date
  // 回拨：已用日键晚于今天时 addExpCapped 本就不发经验，这里同样按「帽满」处理，
  // 避免界面显示要付 10 币、实际经验 +0
  if (key && storedDate && key < storedDate) return 0
  const gained = storedDate === key ? u.companionExpDaily.gained : 0
  const remain = Math.max(0, COMPANION_DAILY_EXP_CAP - gained)
  return remain > 0 ? FEED_COST : 0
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
  // 当日伙伴经验帽已满：喂养只回心情不再产出经验，也就不再扣 10 币
  const cost = feedCostFor(u, todayKey)
  if ((Number(u.coins) || 0) < cost) {
    return { data: u, result: { ok: false, reason: 'poor' } }
  }
  u.coins = (Number(u.coins) || 0) - cost
  // 角色心情曲线：学者回得少、侦察回得多；喂食金币与经验不变
  const feedMood = moodCurveOf(u.companionOutfits.wearingCharacter).feed
  u.companionMood.value = clamp(u.companionMood.value + feedMood, 0, 100)
  u.companionMood.date = todayKey
  u.companionMood.feeds = slot
  const expRes = addExpCapped(u, FEED_EXP, todayKey)
  return {
    data: u,
    result: { ok: true, slot, cost, mood: feedMood, exp: expRes.gain, capped: expRes.capped, free: cost === 0 }
  }
}

/**
 * 出游：expectedSlot 是点击时 UI 看到的已用次数+1。
 * 双条件：当日已答题 + 今日已喂 >=1。
 * 一次出游产出 1 件旅途收藏品或空手残片；免费与付费同一规则：
 *   - 每次出游按稀有度表掷档（普通 8% / 稀有 4.5% / 史诗 2% / 传说 0.4% / 神话 0.1%），
 *     合计 15% 出新件；
 *   - 其余 85% 是明确的「空手」结果：不再发放重复藏品，
 *     固定给通用残片 ×2；定向学科还有未集齐的藏品时，再给该学科目标 1 片专属残片，
 *     定向不会串到别的学科；
 *   - 掷中的档位当前无未拥有件时，降级到最近有货的档，不白抽；
 *   - 定向学科只在本科内出新件；本科集齐后本次直接按空手处理，不会串到别的学科；
 *   - 连续 15 次未出新件，下一次必出新件；连续 30 次未出史诗及以上，下一次强制史诗档。
 * 经验保留（基础 +5、新件 +8、空手 +2），仍受日帽 60 限制。
 */
export function outingCompanion(user, todayKey, expectedSlot, rand = Math.random) {
  const settled = settleCompanion(user, todayKey)
  const u = settled.user
  const used = u.companionExpedition.freeUsed + u.companionExpedition.paidUsed
  const slot = Number(expectedSlot) || used + 1
  if (slot > outingMaxFor(u.companionLevel)) {
    return { data: u, result: { ok: false, reason: 'max' } }
  }
  if (used >= slot) {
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

  const collection = normalizeCollection(u.companionCollection)
  // 本版写过即打来源标记：登录并入时据此区分「升级前旧档」与「本版新攒」
  collection.collectionGen = COLLECTION_GEN_V166
  // 周键：正常跨周清零；日期回拨按当周额度已用处理，不额外放新件
  const week = getLocalWeekKey(todayKey)
  if (collection.weekly.week !== week) {
    collection.weekly = {
      week,
      newCount: week < collection.weekly.week ? COLLECT_WEEKLY_LIMIT : 0
    }
  }
  // 周上限不再拦截出新件：新件频率只由稀有度表与保底决定，免费/付费同规则
  const targetSubject = normalizeTargetSubject(u.companionExpedition.targetGroup)
  const pityDue = collection.pity >= COLLECT_PITY_LIMIT
  const epicDue = collection.epicPity >= COLLECT_EPIC_PITY_LIMIT - 1

  let collectible = null
  let guaranteed = ''
  if (epicDue) {
    collectible = rollCollectible(collection.owned, { subject: targetSubject, forceRarity: 'epic', rand })
    if (collectible) guaranteed = 'epic'
  } else if (pityDue) {
    collectible = rollCollectible(collection.owned, { subject: targetSubject, anyRarity: true, rand })
    if (collectible) guaranteed = 'pity'
  } else {
    collectible = rollCollectible(collection.owned, { subject: targetSubject, rand })
  }

  let isNew = false
  let fragmentsGained = 0
  let exclusiveGained = 0
  let exclusiveTarget = null
  let exclusiveProgress = 0
  let exclusiveRefund = 0
  let moodGain = 0
  let expGain = 5

  if (collectible) {
    isNew = true
    collection.owned = collection.owned.concat(collectible.id).sort()
    markOwnedSeq(collection, collectible.id)
    // 直接抽到已攒过专属的件：专属进度按 3:1 折回通用残片，不能凭空作废
    exclusiveRefund = refundExclusiveOnOwned(collection, collectible.id)
    collection.weekly.newCount = collection.weekly.newCount + 1
    moodGain = 10
    expGain = 5 + 8
  } else {
    // 空手：不塞重复藏品，固定给通用残片，并给定向学科的专属残片。
    // 定向时只在该学科里找专属目标；该学科已集齐则只给通用残片，绝不串到别的学科。
    fragmentsGained = OUTING_MISS_FRAGMENTS
    collection.fragments = Math.min(999999, collection.fragments + fragmentsGained)
    exclusiveTarget = pickExclusiveTarget(collection, targetSubject)
    if (exclusiveTarget) {
      exclusiveGained = addExclusive(collection.exclusive, exclusiveTarget, 1)
      exclusiveProgress = collection.exclusive[exclusiveTarget.id] || 0
    }
    moodGain = 5
    expGain = 5 + 2
  }

  // 保底计数：免费与付费同口径，每次出游都读写
  collection.pity = isNew ? 0 : Math.min(COLLECT_PITY_LIMIT, collection.pity + 1)
  if (guaranteed === 'epic' || (isNew && RARITY_AT_LEAST_EPIC.includes(collectible.rarity))) {
    collection.epicPity = 0
  } else {
    collection.epicPity = Math.min(COLLECT_EPIC_PITY_LIMIT, collection.epicPity + 1)
  }

  u.companionCollection = collection
  u.companionMood.value = clamp(u.companionMood.value + moodGain, 0, 100)
  const expRes = addExpCapped(u, expGain, todayKey)

  const outcome = isNew ? 'new' : 'fragments'
  const resultItem = isNew ? collectible : null
  const rarity = resultItem ? resultItem.rarity : ''
  u.companionExpedition.seq = (Number(u.companionExpedition.seq) || 0) + 1
  u.companionExpedition.last = {
    id: resultItem ? resultItem.id : '',
    result: outcome,
    rarity,
    fragments: fragmentsGained,
    exclusiveId: exclusiveTarget ? exclusiveTarget.id : '',
    exclusive: exclusiveGained,
    exp: expRes.gain
  }

  return {
    data: u,
    result: {
      ok: true,
      slot,
      cost,
      outcome,
      collectible: resultItem,
      isNew,
      rarity,
      fragmentsGained,
      fragments: collection.fragments,
      exclusiveGained,
      exclusiveRefund,
      exclusiveTarget,
      exclusiveProgress,
      exclusiveCost: exclusiveTarget ? exchangeCostOf(exclusiveTarget.rarity) : 0,
      week,
      newCount: collection.weekly.newCount,
      guaranteed,
      pity: collection.pity,
      epicPity: collection.epicPity,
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
 * 旧服装配饰下架退款（2.1.5）：一次性迁移并返回汇总。
 * 直接处理原始 user 载荷（不先归一化丢旧 layers），账本 legacyItemRefunds 去重：
 * - 金币来源且 owned 的旧件按原标价退；免费/成就来源退 0；
 * - 所有旧件从 owned 移除、对应 layers 清空；
 * - 无旧件/无旧层时返回 nochange，新用户不触发、不写盘、不弹提示。
 */
export function migrateLegacyWardrobe(user) {
  const raw = user && typeof user === 'object' ? user : {}
  const res = applyLegacyWardrobeRefund(raw)
  if (!res.changed) {
    return {
      reason: 'nochange',
      result: {
        ok: true,
        skipped: true,
        migrated: false,
        refunded: 0,
        items: [],
        removedOwned: [],
        clearedSlots: [],
        ledger: res.ledger
      }
    }
  }
  const rawOutfits = raw.companionOutfits && typeof raw.companionOutfits === 'object'
    ? raw.companionOutfits
    : {}
  const next = normalizeCompanionFields({
    ...raw,
    coins: Math.max(0, (Number(raw.coins) || 0) + res.refunded),
    companionOutfits: { ...rawOutfits, ...res.outfitsPatch }
  })
  return {
    data: next,
    result: {
      ok: true,
      skipped: false,
      migrated: res.migrated,
      refunded: res.refunded,
      items: res.items,
      removedOwned: res.removedOwned,
      clearedSlots: res.clearedSlots,
      ledger: next.companionOutfits.legacyItemRefunds
    }
  }
}

/**
 * 2.1.6 默认穿戴清理迁移（持久化）：
 * 只清「未拥有却被默认穿上」的层（含旧绿色历史全套遗留），owned 与已购件原样保留。
 * 返回 clearedSlots 供测试/日志核对；无变化时 nochange 不写盘。
 */
export function migrateLegacyDefaultWear(user) {
  const raw = user && typeof user === 'object' ? user : {}
  const rawOutfits = raw.companionOutfits && typeof raw.companionOutfits === 'object'
    ? raw.companionOutfits
    : {}
  const before = normalizeCompanionLayers(rawOutfits.layers)
  const next = normalizeCompanionFields(raw)
  const after = next.companionOutfits.layers
  const clearedSlots = []
  WARDROBE_SLOTS.forEach((slot) => {
    const id = before[slot]
    if (id && after[slot] !== id) clearedSlots.push({ slot, id })
  })
  if (!clearedSlots.length) {
    return { reason: 'nochange', result: { ok: true, skipped: true, migrated: false, clearedSlots: [] } }
  }
  return { data: next, result: { ok: true, skipped: false, migrated: true, clearedSlots } }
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
  // beta.8 Phase 2：头饰互斥按契约执行，新件优先。
  // 戴潜水盔真删 glasses / mask / ear（只清 layers，不动 owned，卸盔不自动恢复）。
  const nextItem = itemById(id)
  const currentHeadwear = itemById(outfits.layers.headwear)
  if (slot === 'headwear' && nextItem && nextItem.clearSlotsOnWear && nextItem.clearSlotsOnWear.length) {
    nextItem.clearSlotsOnWear.forEach(clear)
  } else if (currentHeadwear && (currentHeadwear.clearSlotsOnWear || []).includes(slot)) {
    // 戴盔期间主动选新眼镜/面具/耳饰：新件优先，摘下冲突的头盔
    if (outfits.layers.headwear && outfits.layers.headwear !== id) clear('headwear')
  }
  // beta.10：发夹/头饰按实际佩戴位置互斥；蝶翼侧颊面具与晶簇耳坠互斥（新件优先）
  wearableConflictSlots(outfits.layers, slot, id).forEach(clear)
  // beta.8：先用正式脸部规则收集冲突（新件优先），再做旧版全脸面具/胡子吞嘴规则。
  const faceSlots = ['glasses', 'mask', 'face', 'iris']
  if (faceSlots.includes(slot)) {
    faceConflictSlots(outfits.layers, slot, id).forEach(clear)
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
  // 旧服装配饰已下架：不能再穿戴/试穿旧件
  if (isLegacyWardrobeItem(id)) {
    return { data: u, result: { ok: false, reason: 'locked' } }
  }
  const item = itemById(id)
  // granted 由页面用 layerOwnedBy 实时推导：成就件看成就、套装背景看集满进度。
  // 这里只对「非金币售卖的合法目录件」放行授权，普通金币件仍必须在 owned 中。
  // 内容审核件：必须逐件批准且已发放入 owned 后才允许穿戴；未批准前即使伪造拥有/授权也不放行
  if (item && item.contentHold && (item.contentApproved === false || !u.companionOutfits.owned.includes(id))) {
    return { data: u, result: { ok: false, reason: 'locked' } }
  }
  const owned = item && (
    u.companionOutfits.owned.includes(id)
    || (granted && Boolean(
      item.suitUnlock
      || (item.achievement && !item.achievementRewardOnly && !item.achievementPending && !item.contentHold)
    ))
  )
  if (!item || item.slot !== slot || !owned) {
    return { data: u, result: { ok: false, reason: 'locked' } }
  }
  const removed = applyFaceConflicts(u.companionOutfits, slot, id)
  u.companionOutfits.layers[slot] = id
  return { data: u, result: { ok: true, slot, itemId: id, cost: 0, removed } }
}

/**
 * 取下单槽当前穿戴（beta.13 衣橱详情）：只清 layers[slot]，不动 owned，
 * 不自动恢复此前因互斥被摘下的件（与 wearLayer 的互斥口径一致）。
 */
export function removeLayer(user, slot) {
  const u = normalizeCompanionFields(user)
  if (!slot || !u.companionOutfits.layers[slot]) {
    return { data: u, result: { ok: false, reason: 'empty' } }
  }
  const itemId = u.companionOutfits.layers[slot]
  u.companionOutfits.layers[slot] = ''
  return { data: u, result: { ok: true, slot, itemId } }
}

/**
 * 分层直购：未购扣币并入 owned，已购只切换；购买后立即穿上。
 * 成就型条目不出售，只能靠达成成就解锁。
 */
export function buyLayer(user, slot, id) {
  const u = normalizeCompanionFields(user)
  // 旧服装配饰已下架：禁止再购买
  if (isLegacyWardrobeItem(id)) {
    return { data: u, result: { ok: false, reason: 'locked' } }
  }
  const item = itemById(id)
  if (!item || item.slot !== slot) {
    return { data: u, result: { ok: false, reason: 'invalid' } }
  }
  // 成就件（徽章）、套装解锁件（学科背景）、成就待定件与内容审核锁定件都不直接售卖
  if (item.achievement || item.suitUnlock || item.achievementPending || item.contentHold || item.shelfHidden) {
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
    if (isLegacyWardrobeItem(item.id)) {
      return { data: u, result: { ok: false, reason: 'locked', itemId: item.id } }
    }
    if (item.achievement || item.suitUnlock || item.achievementPending || item.contentHold || item.shelfHidden) {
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
 * 出游学科定向：只写 companionExpedition.targetGroup（沿用字段，值为学科 id）。
 * 空字符串表示不指定；旧版卡组键在归一化时视为未指定。
 */
export function setExpeditionTarget(user, subjectId) {
  const u = normalizeCompanionFields(user)
  const raw = typeof subjectId === 'string' ? subjectId : ''
  const key = normalizeTargetSubject(raw)
  if (raw && !key) {
    return { data: u, result: { ok: false, reason: 'invalid' } }
  }
  u.companionExpedition.targetGroup = key
  return { data: u, result: { ok: true, targetGroup: key } }
}

// 兑换/买到整件：写入 owned、把该件专属残片按 3:1 折回通用、推进周计数
// refund=false 用于「专属残片本身就是这次支付」的场景，不能把支付额退回来
function pushNewOwned(collection, item, week, refundExclusive = true) {
  collection.owned = collection.owned.concat(item.id).sort()
  markOwnedSeq(collection, item.id)
  const refund = refundExclusive ? refundExclusiveOnOwned(collection, item.id) : 0
  if (!refundExclusive) {
    // 兑换支付：进度被消费掉而不是浪费，不能折回，但要记台账，
    // 否则下一次三方合并会拿 base 里的旧进度再折回一次（等于兑换免费）
    const consumed = Math.min(Number(collection.exclusive[item.id]) || 0, exchangeCostOf(item.rarity))
    const next = { ...collection.exclusive }
    delete next[item.id]
    collection.exclusive = next
    if (consumed > 0) {
      const ledger = { ...normalizeCollection(collection).refunded }
      ledger[item.id] = Math.max(Number(ledger[item.id]) || 0, consumed)
      collection.refunded = ledger
    }
  }
  collection.collectionGen = COLLECTION_GEN_V166
  if (collection.weekly.week !== week) {
    collection.weekly = {
      week,
      newCount: week < collection.weekly.week ? COLLECT_WEEKLY_LIMIT : 0
    }
  }
  collection.weekly.newCount = collection.weekly.newCount + 1
  return refund
}

/**
 * 专属残片兑换整件：需求按档位 24/42/72/135/270，只扣专属残片、只入 owned。
 */
export function exchangeCollectibleWithExclusive(user, id, todayKey = getLocalDateKey()) {
  const u = normalizeCompanionFields(user)
  const item = collectibleById(id)
  if (!item) {
    return { data: u, result: { ok: false, reason: 'invalid', id } }
  }
  const collection = u.companionCollection
  if (collection.owned.includes(id)) {
    return { data: u, result: { ok: false, reason: 'owned', id } }
  }
  const cost = exchangeCostOf(item.rarity)
  const have = collection.exclusive[id] || 0
  if (have < cost) {
    return { data: u, result: { ok: false, reason: 'poor', currency: 'exclusive', cost, fragments: have, id } }
  }
  const week = getLocalWeekKey(todayKey)
  pushNewOwned(collection, item, week, false)
  u.companionCollection = collection
  return {
    data: u,
    result: {
      ok: true,
      id,
      item,
      cost,
      currency: 'exclusive',
      fragments: collection.fragments,
      exclusive: 0,
      exclusiveRefund: 0,
      owned: collection.owned.length,
      week,
      newCount: collection.weekly.newCount
    }
  }
}

/**
 * 通用残片直接兑换整件：按专属需求 × 3 扣通用残片。
 */
export function exchangeCollectibleWithGeneric(user, id, todayKey = getLocalDateKey()) {
  const u = normalizeCompanionFields(user)
  const item = collectibleById(id)
  if (!item) {
    return { data: u, result: { ok: false, reason: 'invalid', id } }
  }
  const collection = u.companionCollection
  if (collection.owned.includes(id)) {
    return { data: u, result: { ok: false, reason: 'owned', id } }
  }
  const cost = genericExchangeCostOf(item.rarity)
  if (collection.fragments < cost) {
    return { data: u, result: { ok: false, reason: 'poor', currency: 'generic', cost, fragments: collection.fragments, id } }
  }
  const week = getLocalWeekKey(todayKey)
  collection.fragments -= cost
  const exclusiveRefund = pushNewOwned(collection, item, week)
  u.companionCollection = collection
  return {
    data: u,
    result: {
      ok: true,
      id,
      item,
      cost,
      currency: 'generic',
      fragments: collection.fragments,
      exclusive: 0,
      exclusiveRefund,
      owned: collection.owned.length,
      week,
      newCount: collection.weekly.newCount
    }
  }
}

/**
 * 通用残片换专属：3 通用 = 1 专属，只换未拥有且未攒满的件。
 */
export function convertGenericToExclusive(user, id, times = 1) {
  const u = normalizeCompanionFields(user)
  const item = collectibleById(id)
  if (!item) {
    return { data: u, result: { ok: false, reason: 'invalid', id } }
  }
  const collection = u.companionCollection
  if (collection.owned.includes(id)) {
    return { data: u, result: { ok: false, reason: 'owned', id } }
  }
  const cost = exchangeCostOf(item.rarity)
  const have = collection.exclusive[id] || 0
  const need = cost - have
  if (need <= 0) {
    return { data: u, result: { ok: false, reason: 'full', id, exclusive: have, cost } }
  }
  const rate = genericRate()
  const affordable = Math.floor(collection.fragments / rate)
  const want = Math.max(1, Math.round(Number(times) || 1))
  const count = Math.min(want, need, affordable)
  if (count <= 0) {
    return { data: u, result: { ok: false, reason: 'poor', currency: 'generic', rate, fragments: collection.fragments, id } }
  }
  collection.fragments -= count * rate
  collection.exclusive = { ...collection.exclusive, [id]: have + count }
  collection.collectionGen = COLLECTION_GEN_V166
  u.companionCollection = collection
  return {
    data: u,
    result: {
      ok: true,
      id,
      item,
      count,
      rate,
      cost,
      exclusive: have + count,
      fragments: collection.fragments
    }
  }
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
    companionCollection: u.companionCollection,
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
    companionCollection: u.companionCollection,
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
