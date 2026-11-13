/**
 * 旅途收藏：抽取、残页、归一化与云合并。
 * 纯逻辑，不读写存档；页面、出游结算与 layerMerge 共用同一份规则。
 */
import {
  COLLECTIBLES,
  COLLECT_BY_ID,
  COLLECT_RARITIES,
  COLLECT_REWARDS,
  COLLECT_SUBJECTS,
  COLLECT_ALL_REWARD,
  collectiblesOfRarity,
  collectiblesOfSubject
} from '../data/collectibles'
import { getLocalWeekKey } from './localDate'

// C-lite：每周最多 3 件新发现（自然周，本地时区周一为界）
export const COLLECT_WEEKLY_LIMIT = 3
// 老档日计数上限：仅用于把 daily.newCount 迁移到周计数，不再作为新上限
export const COLLECT_DAILY_LIMIT = 2
export const COLLECT_PITY_LIMIT = 5
export const COLLECT_EPIC_PITY_LIMIT = 30

// 从高到低：随机档位耗尽时只向下兼容，不向上跳
const RARITY_DESC = ['epic', 'rare', 'common']

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function toObject(value) {
  return isPlainObject(value) ? value : {}
}

function toArray(value) {
  return Array.isArray(value) ? value : []
}

function toNum(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function clampInt(value, min, max, fallback = 0) {
  const n = Math.round(toNum(value, fallback))
  return Math.min(max, Math.max(min, n))
}

function normalizeDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''
}

function pickLaterDate(...values) {
  const list = values.filter((v) => typeof v === 'string' && v)
  return list.length ? list.sort().pop() : ''
}

// 与 layerMerge 同口径：base 缺失时退化为取大，避免把两端相同存量相加
function counter(base, local, remote) {
  if (base === undefined || base === null) return Math.max(toNum(local), toNum(remote))
  return Math.max(0, toNum(local) + toNum(remote) - toNum(base))
}

export function normalizeCollection(value) {
  const v = toObject(value)
  const owned = []
  const seen = new Set()
  toArray(v.owned).forEach((id) => {
    if (typeof id !== 'string' || !COLLECT_BY_ID[id] || seen.has(id)) return
    seen.add(id)
    owned.push(id)
  })
  owned.sort()
  const weeklySrc = toObject(v.weekly)
  const legacyDaily = toObject(v.daily)
  const weeklyKey = normalizeDate(weeklySrc.week)
  const legacyDate = normalizeDate(legacyDaily.date)
  // 老档迁移：weekly.newCount = min(3, 当前 daily.newCount)；
  // 周键取老日键所在的自然周，取不到就留空（首次使用时按当周 0 起算）。
  const week = weeklyKey || (legacyDate ? getLocalWeekKey(legacyDate) : '')
  const newCount = weeklyKey
    ? clampInt(weeklySrc.newCount, 0, COLLECT_WEEKLY_LIMIT, 0)
    : Math.min(COLLECT_WEEKLY_LIMIT, clampInt(legacyDaily.newCount, 0, COLLECT_DAILY_LIMIT, 0))
  return {
    owned,
    fragments: clampInt(v.fragments, 0, 999999, 0),
    weekly: { week, newCount },
    pity: clampInt(v.pity, 0, COLLECT_PITY_LIMIT, 0),
    epicPity: clampInt(v.epicPity, 0, COLLECT_EPIC_PITY_LIMIT, 0)
  }
}

/**
 * 三方合并：
 * - owned 取并集（同一件两端各出一次只算一件）
 * - fragments 按 base 差值相加
 * - weekly 同周取较大 newCount，跨周取较晚一周（旧周计数视为已翻篇）
 * - pity / epicPity 取较大值（C-lite 已不再使用，保留以兼容老档与云端旧行）
 */
export function mergeCollection(base, local, remote) {
  const hasBase = !!base && typeof base === 'object' && !Array.isArray(base)
  const b = normalizeCollection(base)
  const l = normalizeCollection(local)
  const r = normalizeCollection(remote)
  const owned = Array.from(new Set([...b.owned, ...l.owned, ...r.owned])).sort()
  const week = pickLaterDate(b.weekly.week, l.weekly.week, r.weekly.week)
  const candidates = [l, r, b].filter((item) => item.weekly.week === week)
  const newCount = candidates.reduce((max, item) => Math.max(max, item.weekly.newCount), 0)
  return {
    owned,
    // base 缺失时退化为取大，避免把两端相同的存量当成两份相加
    fragments: clampInt(hasBase ? counter(b.fragments, l.fragments, r.fragments) : Math.max(l.fragments, r.fragments), 0, 999999, 0),
    weekly: { week, newCount },
    pity: Math.max(b.pity, l.pity, r.pity),
    epicPity: Math.max(b.epicPity, l.epicPity, r.epicPity)
  }
}

/**
 * 当周新发现进度（只读展示用）：周键不同或为空时按 0 起算，
 * 与出游/兑换的写入判断同一口径。
 */
export function weeklyProgress(collection, todayKey) {
  const n = normalizeCollection(collection)
  const week = getLocalWeekKey(todayKey)
  const sameWeek = !!week && n.weekly.week === week
  const newCount = sameWeek ? n.weekly.newCount : 0
  return {
    week,
    newCount,
    limit: COLLECT_WEEKLY_LIMIT,
    remaining: Math.max(0, COLLECT_WEEKLY_LIMIT - newCount),
    full: newCount >= COLLECT_WEEKLY_LIMIT
  }
}

export function collectibleById(id) {
  return COLLECT_BY_ID[id] || null
}

export function rarityOf(id) {
  const item = COLLECT_BY_ID[id]
  return item ? item.rarity : ''
}

export function rarityLabel(rarity) {
  const conf = COLLECT_RARITIES[rarity]
  return conf ? conf.label : ''
}

export function exchangeCostOf(rarity) {
  const conf = COLLECT_RARITIES[rarity]
  return conf ? conf.exchange : 0
}

export function fragmentsFromDup(rarity) {
  const conf = COLLECT_RARITIES[rarity]
  return conf ? conf.dupFragments : 0
}

export function ownedCountOf(collection, subject = '') {
  const owned = new Set(normalizeCollection(collection).owned)
  return COLLECTIBLES.filter((item) => (!subject || item.subject === subject) && owned.has(item.id)).length
}

export function missingIds(collection, subject = '') {
  const owned = new Set(normalizeCollection(collection).owned)
  return COLLECTIBLES.filter((item) => (!subject || item.subject === subject) && !owned.has(item.id)).map((item) => item.id)
}

export function isSubjectCompleted(collection, subject) {
  return missingIds(collection, subject).length === 0
}

export function isAllCollected(collection) {
  return missingIds(collection).length === 0
}

/**
 * 学科进度与奖励：奖励只由 owned 推导，不写独立领取标记，避免双端重复发。
 * 全部零金币零经验。
 */
export function collectionProgress(collection) {
  const normalized = normalizeCollection(collection)
  const subjects = COLLECT_SUBJECTS.map((subject) => {
    const total = collectiblesOfSubject(subject.id).length
    const owned = ownedCountOf(normalized, subject.id)
    return {
      ...subject,
      owned,
      total,
      completed: owned >= total,
      reward: COLLECT_REWARDS[subject.id] || null
    }
  })
  const all = isAllCollected(normalized)
  return {
    subjects,
    completedSubjects: subjects.filter((item) => item.completed).length,
    all,
    allReward: all ? COLLECT_ALL_REWARD : null
  }
}

function pickRarity(rand) {
  const roll = rand() * 100
  if (roll < 5) return 'epic'
  if (roll < 30) return 'rare'
  return 'common'
}

function rarityOrderFrom(rarity) {
  const index = RARITY_DESC.indexOf(rarity)
  return index < 0 ? RARITY_DESC.slice() : RARITY_DESC.slice(index)
}

function pickFromPool(pool, rand) {
  if (!pool.length) return null
  const index = Math.min(pool.length - 1, Math.floor(rand() * pool.length))
  return pool[index]
}

/**
 * 抽 1 件未拥有收集品：
 * - 正常按 70/25/5 抽稀有度，该档已集齐则 epic→rare→common 向下兼容；
 * - 指定学科时优先在该学科内抽，学科已集齐则回退到其它未集齐学科；
 * - forceRarity 用于史诗保底，强制从该档起向下兼容；
 * - 全部集齐返回 null，由调用方转重复件。
 */
export function rollCollectible(owned, options = {}) {
  const { subject = '', forceRarity = '', anyRarity = false, rand = Math.random } = options
  const ownedSet = new Set(toArray(owned))
  const subjectMissing = subject && COLLECTIBLES.some((item) => item.subject === subject && !ownedSet.has(item.id))
  const scope = subjectMissing ? (item) => item.subject === subject : () => true
  if (anyRarity) {
    const pool = COLLECTIBLES.filter((item) => !ownedSet.has(item.id) && scope(item))
    if (pool.length) return pickFromPool(pool, rand)
  }
  const rarities = rarityOrderFrom(forceRarity || pickRarity(rand))
  for (let i = 0; i < rarities.length; i++) {
    const pool = collectiblesOfRarity(rarities[i]).filter((item) => !ownedSet.has(item.id) && scope(item))
    if (pool.length) return pickFromPool(pool, rand)
  }
  // 指定档位在该学科内已集齐：在该学科剩余未拥有件里向下兜底
  if (forceRarity && subjectMissing) {
    const pool = COLLECTIBLES.filter((item) => !ownedSet.has(item.id) && item.subject === subject)
    if (pool.length) return pickFromPool(pool, rand)
  }
  // 学科已集齐：回退到任一未集齐学科
  if (subjectMissing) {
    const raritiesAll = rarityOrderFrom(forceRarity || 'common')
    for (let i = 0; i < raritiesAll.length; i++) {
      const pool = collectiblesOfRarity(raritiesAll[i]).filter((item) => !ownedSet.has(item.id))
      if (pool.length) return pickFromPool(pool, rand)
    }
    const rest = COLLECTIBLES.filter((item) => !ownedSet.has(item.id))
    if (rest.length) return pickFromPool(rest, rand)
  }
  return null
}

/**
 * 重复件：优先同稀有度的已拥有件，没有则任意已拥有件；未拥有任何件时返回 null。
 */
export function rollDuplicate(owned, rarity = '', rand = Math.random) {
  const ownedSet = new Set(toArray(owned))
  if (!ownedSet.size) return null
  const sameRarity = COLLECTIBLES.filter((item) => ownedSet.has(item.id) && (!rarity || item.rarity === rarity))
  if (sameRarity.length) return pickFromPool(sameRarity, rand)
  const any = COLLECTIBLES.filter((item) => ownedSet.has(item.id))
  return pickFromPool(any, rand)
}

// 历史遗留的学科定向值（knowledge-atlas 册组键）在归一化时视为未指定
export function normalizeTargetSubject(value) {
  return COLLECT_SUBJECTS.some((item) => item.id === value) ? value : ''
}
