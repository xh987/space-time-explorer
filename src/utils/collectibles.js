/**
 * 旅途收藏：抽取、专属/通用残片、归一化与云合并。
 * 纯逻辑，不读写存档；页面、出游结算与 layerMerge 共用同一份规则。
 */
import {
  COLLECTIBLES,
  COLLECT_BY_ID,
  COLLECT_RARITIES,
  COLLECT_REWARDS,
  COLLECT_SUBJECTS,
  COLLECT_ALL_REWARD,
  GENERIC_TO_EXCLUSIVE_RATE,
  collectiblesOfRarity,
  collectiblesOfSubject
} from '../data/collectibles'
import { getLocalWeekKey } from './localDate'

// C-lite：每周最多 3 件新发现（自然周，本地时区周一为界）
export const COLLECT_WEEKLY_LIMIT = 3
// 老档日计数上限：仅用于把 daily.newCount 迁移到周计数，不再作为新上限
export const COLLECT_DAILY_LIMIT = 2
export const COLLECT_PITY_LIMIT = 15
export const COLLECT_EPIC_PITY_LIMIT = 30

// 从高到低：随机档位无货时先向下兼容，再向上兜底，保证有货就不白抽
const RARITY_DESC = ['mythic', 'legendary', 'epic', 'rare', 'common']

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

// 1.6.6 一次性清零代际：2026-11-14 00:00（东八区）。
// 线上 1.6.5 的云合并会把兑换扣掉的通用残片补回来，导致残片无限产出；
// 受影响账号的收藏数据已不可信，登录态账号升级后整层清零一次。
export const COLLECTION_RESET_V166 = 1794585600000

// 收藏来源代际：只有「1.6.6 之前产生、从未被本版写过」的旧档才该被一次性清零。
// 本版任何一次出游/兑换都会写入该标记，用来区分「升级前旧档」与「本版新攒」，
// 避免匿名期在本版攒到的收藏在登录并入时被误清。
export const COLLECTION_GEN_V166 = 166

// 史诗及以上档位：用于判断史诗保底是否真的被消耗（出过该档才算清零）
const RARITY_AT_LEAST_EPIC = ['epic', 'legendary', 'mythic']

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
  // 获得序号：owned 需要排序保证合并稳定，另记一份供「最近 3 件」按获得时间取。
  // 老档没有这份记录，缺失的 id 一律记 0（界面回退为原顺序）。
  const seqSrc = toObject(v.ownedSeq)
  const ownedSeq = {}
  owned.forEach((id) => {
    ownedSeq[id] = clampInt(seqSrc[id], 0, 999999, 0)
  })
  const weeklySrc = toObject(v.weekly)
  const legacyDaily = toObject(v.daily)
  const weeklyKey = normalizeDate(weeklySrc.week)
  const legacyDate = normalizeDate(legacyDaily.date)
  // 老档迁移：weekly.newCount = min(3, 当前 daily.newCount)；
  // 周键取老日键所在的自然周，取不到就留空（首次使用时按当周 0 起算）。
  const week = weeklyKey || (legacyDate ? getLocalWeekKey(legacyDate) : '')
  const newCount = weeklyKey
    ? clampInt(weeklySrc.newCount, 0, 9999, 0)
    : Math.min(COLLECT_WEEKLY_LIMIT, clampInt(legacyDaily.newCount, 0, COLLECT_DAILY_LIMIT, 0))
  return {
    owned,
    ownedSeq,
    fragments: clampInt(v.fragments, 0, 999999, 0),
    exclusive: normalizeExclusive(v.exclusive, seen),
    weekly: { week, newCount },
    pity: clampInt(v.pity, 0, COLLECT_PITY_LIMIT, 0),
    epicPity: clampInt(v.epicPity, 0, COLLECT_EPIC_PITY_LIMIT, 0),
    // 清零代际：0 = 未清零；写入后任何旧代际的收藏都不得再合回来
    collectionResetAt: clampInt(v.collectionResetAt, 0, 9999999999999, 0),
    // 来源代际：0 = 可能来自旧版；166 = 本版写过（只升不降）
    collectionGen: clampInt(v.collectionGen, 0, 9999, 0),
    // 专属折回台账：{ 收集品 id: 已折回的通用残片数 }，用于跨设备时判重，避免同一份进度折回两次
    refunded: normalizeRefunded(v.refunded)
  }
}

/**
 * 并列序号拆开：两端在同一未同步区间各获 1 件时会得到相同序号（如两件都是 6），
 * 最近排序会退化成 id 顺序。这里按「序号、再按 id」确定排序后，
 * 把并列项依次递增成连续值，保证两端合并结果一致且可复现。
 */
function disambiguateSeq(seqMap, owned) {
  const ids = (owned || []).filter((id) => clampInt(seqMap[id], 0, 999999, 0) > 0)
  ids.sort((a, b) => (seqMap[a] - seqMap[b]) || (a < b ? -1 : a > b ? 1 : 0))
  let prev = 0
  ids.forEach((id) => {
    const value = clampInt(seqMap[id], 0, 999999, 0)
    if (value <= prev) seqMap[id] = prev + 1
    prev = seqMap[id]
  })
  return seqMap
}

/**
 * 记一件新入册的获得序号：owned 会按 id 排序，靠这份序号才能还原「最近 3 件」。
 * 只增不重排，老档缺失的 id 序号为 0，新件从现有最大值 +1 起。
 */
export function markOwnedSeq(collection, id) {
  const c = collection && typeof collection === 'object' ? collection : null
  if (!c || typeof id !== 'string' || !id) return
  const seq = toObject(c.ownedSeq)
  let max = 0
  Object.keys(seq).forEach((key) => {
    max = Math.max(max, clampInt(seq[key], 0, 999999, 0))
  })
  c.ownedSeq = { ...seq, [id]: max + 1 }
}

/**
 * 1.6.6 一次性清零：已清零（代际不早于 COLLECTION_RESET_V166）时返回 null，调用方跳过写盘。
 * 只清收藏整层，金币/等级/心情/知识卡等由调用方保留。
 * 来源判据：本版写过（collectionGen ≥ 166）的收藏一律不清，避免把本版新攒的件误清。
 * localEpoch 是本机独立记录（不入云）：旧版写盘会抹掉云端代际，本机记录抹不掉，
 * 所以本地记着已清零时即使云端缺代际也不再清第二遍。
 */
export function resetCollectionIfNeeded(collection, localEpoch = 0) {
  const r = resolveV166Reset(collection, localEpoch)
  return r ? r.collection : null
}

/**
 * 1.6.6 清零决策：
 * - null：无需写盘
 * - cleared=true：清空整层收藏
 * - stamped=true：只把代际补到新一代，内容保留（本版新攒 / 旧版抹掉代际后补回）
 */
export function resolveV166Reset(collection, localEpoch = 0) {
  const c = normalizeCollection(collection)
  if ((c.collectionResetAt || 0) >= COLLECTION_RESET_V166) return null
  // 本机记录说已清零，但云端/收藏里的代际被旧版（1.6.5）写盘抹掉了：只补代际，不再清第二遍
  if (toNum(localEpoch) >= COLLECTION_RESET_V166) {
    return {
      collection: { ...c, collectionResetAt: COLLECTION_RESET_V166 },
      cleared: false,
      stamped: true,
      restored: true
    }
  }
  // 本版写过（collectionGen ≥ 166）：不清内容，只推进代际
  if ((c.collectionGen || 0) >= COLLECTION_GEN_V166) {
    return { collection: { ...c, collectionResetAt: COLLECTION_RESET_V166 }, cleared: false, stamped: true }
  }
  return { collection: normalizeCollection({ collectionResetAt: COLLECTION_RESET_V166 }), cleared: true }
}

// 本机代际记录：独立存储键，不参与云同步，1.6.5 等旧版写盘无法抹掉
export const COLLECTION_LOCAL_EPOCH_KEY = 'ste_collection_reset_local_v1'

export function readLocalCollectionEpoch(scope = '') {
  try {
    if (typeof uni === 'undefined' || !uni || typeof uni.getStorageSync !== 'function') return 0
    const raw = uni.getStorageSync(COLLECTION_LOCAL_EPOCH_KEY)
    const obj = raw && typeof raw === 'object' ? raw : {}
    return clampInt(obj[scope || 'default'], 0, 9999999999999, 0)
  } catch (e) {
    return 0
  }
}

export function writeLocalCollectionEpoch(value, scope = '') {
  try {
    if (typeof uni === 'undefined' || !uni || typeof uni.setStorageSync !== 'function') return
    const raw = uni.getStorageSync(COLLECTION_LOCAL_EPOCH_KEY)
    const obj = raw && typeof raw === 'object' ? { ...raw } : {}
    obj[scope || 'default'] = clampInt(value, 0, 9999999999999, 0)
    uni.setStorageSync(COLLECTION_LOCAL_EPOCH_KEY, obj)
  } catch (e) {}
}

// 代际读取：给云同步的整层快路径做「旧代际不得覆盖新一代」判断。
// 入参可能是整层 user payload（字段在 companionCollection 里），也可能直接是收藏对象，两种都兼容。
export function collectionResetAtOf(value) {
  const v = toObject(value)
  const c = toObject(v.companionCollection)
  const source = v.companionCollection && typeof v.companionCollection === 'object' ? c : v
  return clampInt(source.collectionResetAt, 0, 9999999999999, 0)
}

/**
 * 专属残片：{ 收集品 id: 片数 }。
 * 只保留未拥有件的进度，单件上限 = 该件兑换需求（超出部分无意义，直接截断防超发）。
 */
function normalizeExclusive(value, ownedSet) {
  const src = toObject(value)
  const out = {}
  Object.keys(src).forEach((id) => {
    const item = COLLECT_BY_ID[id]
    if (!item || ownedSet.has(id)) return
    const n = clampInt(src[id], 0, exchangeCostOf(item.rarity), 0)
    if (n > 0) out[id] = n
  })
  return out
}

/**
 * 专属折回台账：{ 收集品 id: 已消化掉的专属片数 }。
 * 两种写入来源，单位都是「专属片」，单条上限 = 该件兑换需求（≤270）：
 * - 折回：某件在用通用残片买下/抽中时，把它已攒的专属片按 3:1 折成通用，记下折掉的那份
 * - 兑换支付：用专属片兑换该件时进度被消费掉（不是浪费），同样记满 cost，避免合并时再折回一次
 * 合并时用 max(三端台账) 判断这份进度是否已消化，未消化的部分才折回。
 */
function normalizeRefunded(value) {
  const src = toObject(value)
  const out = {}
  Object.keys(src).forEach((id) => {
    const item = COLLECT_BY_ID[id]
    if (!item) return
    const n = clampInt(src[id], 0, exchangeCostOf(item.rarity), 0)
    if (n > 0) out[id] = n
  })
  return out
}

/**
 * 三方合并：
 * - owned 取并集（同一件两端各出一次只算一件）
 * - fragments 按 base 差值相加，并对「某端残页凭空变少」做保守保护（见下）
 * - weekly 同周取较大 newCount，跨周取较晚一周（旧周计数视为已翻篇）
 * - pity / epicPity 按「本端是否真的清零过」合并，不再取最大值
 *
 * 残页保守合并：残页只有兑换会扣减，而兑换同事务要么新增 owned（专属兑换/通用直购），
 * 要么让专属残页总量变多（通用换专属 3:1，通用 -3n、专属 +n）。
 * 因此「fragments 低于 base 且这两种凭据都没有」才视为残页丢失
 * （旧版云端整层覆盖会把本地残页写成 0），合并结果不低于另一端的存量；
 * 有凭据的减少是合法消费，必须按差值算，否则每次兑换都会被云端旧值补回来。
 */
function exclusiveTotal(collection) {
  return Object.keys(collection.exclusive).reduce((sum, id) => sum + (collection.exclusive[id] || 0), 0)
}

/**
 * 保底计数三方合并：计数只会在「出件时清零」和「每次未出新 +1」两种变化，
 * 取最大值会把清零顶回阈值，导致触发一次之后每次出游都必出新，因此按来源判断：
 * - 两端都清零过：各自从 0 重新累计，取较大者（不会叠加两次清零）
 * - 只有一端清零过：该端当前值 + 另一端自 base 起的增量（另一端的历史累计已被清零覆盖）
 * - 都没有清零：按 counter 差值相加（两台设备各出游若干次，累计次数都要算上）
 * - 没有 base：没有可信基准判断谁清零过，取较大值保住已有进度；
 *   至多多触发一次保底，下一次有 base 后即按差值收敛，不会像取最大值那样长期顶着阈值
 */
function mergePityCounter(base, local, remote, gainedLocal, gainedRemote, limit, hasBase) {
  const b = toNum(base)
  const l = toNum(local)
  const r = toNum(remote)
  let value
  if (!hasBase) {
    value = Math.max(l, r)
  } else if (gainedLocal && gainedRemote) {
    value = Math.max(l, r)
  } else if (gainedLocal) {
    value = l + Math.max(0, r - b)
  } else if (gainedRemote) {
    value = r + Math.max(0, l - b)
  } else {
    value = Math.max(0, l + r - b)
  }
  return clampInt(value, 0, limit, 0)
}

// 自 base 起是否真的出过指定档位（换来的整件也算，因为同样会清零对应计数）
function gainedRaritySince(collection, baseOwned, rarities) {
  const baseSet = new Set(baseOwned)
  return collection.owned.some((id) => {
    if (baseSet.has(id)) return false
    const item = COLLECT_BY_ID[id]
    return !!item && rarities.includes(item.rarity)
  })
}

export function mergeCollection(base, local, remote) {
  const hasRawBase = !!base && typeof base === 'object' && !Array.isArray(base)
  const rawBase = normalizeCollection(base)
  const l = normalizeCollection(local)
  const r = normalizeCollection(remote)
  // 代际判废：任一端做过 1.6.6 清零时，整层以新一代为准，旧代际的 owned/残片一律不回流。
  // 否则「本地清空 + 云端旧档」会被三方合并又把旧收藏带回来，等于白清。
  if (l.collectionResetAt !== r.collectionResetAt) {
    return l.collectionResetAt > r.collectionResetAt ? l : r
  }
  // base 若还是清零前的旧代际，不能当基准（否则 union/counter 会把旧收藏算回来），按空档处理
  const hasBase = hasRawBase && (!l.collectionResetAt || rawBase.collectionResetAt === l.collectionResetAt)
  const b = hasBase ? rawBase : normalizeCollection({ collectionResetAt: l.collectionResetAt })
  const owned = Array.from(new Set([...(b.owned || []), ...l.owned, ...r.owned])).sort()
  // 获得序号按三方取最大：合并后仍能按「谁最后获得」取最近几件
  const ownedSeq = {}
  owned.forEach((id) => {
    ownedSeq[id] = Math.max(
      clampInt(b.ownedSeq[id], 0, 999999, 0),
      clampInt(l.ownedSeq[id], 0, 999999, 0),
      clampInt(r.ownedSeq[id], 0, 999999, 0)
    )
  })
  const week = pickLaterDate(b.weekly.week, l.weekly.week, r.weekly.week)
  const candidates = [l, r, b].filter((item) => item.weekly.week === week)
  const newCount = candidates.reduce((max, item) => Math.max(max, item.weekly.newCount), 0)
  const gainedLocal = hasBase && l.owned.some((id) => !b.owned.includes(id))
  const gainedRemote = hasBase && r.owned.some((id) => !b.owned.includes(id))
  const gainedEpicLocal = hasBase && gainedRaritySince(l, b.owned, RARITY_AT_LEAST_EPIC)
  const gainedEpicRemote = hasBase && gainedRaritySince(r, b.owned, RARITY_AT_LEAST_EPIC)
  const spentLocal = hasBase && (gainedLocal || exclusiveTotal(l) > exclusiveTotal(b))
  const spentRemote = hasBase && (gainedRemote || exclusiveTotal(r) > exclusiveTotal(b))
  let fragments = hasBase ? counter(b.fragments, l.fragments, r.fragments) : Math.max(l.fragments, r.fragments)
  if (hasBase && l.fragments < b.fragments && !spentLocal) fragments = Math.max(fragments, r.fragments)
  if (hasBase && r.fragments < b.fragments && !spentRemote) fragments = Math.max(fragments, l.fragments)
  const exclusiveMerge = mergeExclusiveMaps(b, l, r, hasBase, gainedLocal, gainedRemote, owned)
  const exclusive = exclusiveMerge.exclusive
  const fragmentsWithRefund = clampInt(fragments + exclusiveMerge.refund, 0, 999999, 0)
  return {
    owned,
    ownedSeq: disambiguateSeq(ownedSeq, owned),
    fragments: fragmentsWithRefund,
    exclusive,
    weekly: { week, newCount },
    pity: mergePityCounter(b.pity, l.pity, r.pity, gainedLocal, gainedRemote, COLLECT_PITY_LIMIT, hasBase),
    epicPity: mergePityCounter(
      b.epicPity, l.epicPity, r.epicPity,
      gainedEpicLocal, gainedEpicRemote, COLLECT_EPIC_PITY_LIMIT, hasBase
    ),
    collectionResetAt: l.collectionResetAt,
    collectionGen: Math.max(b.collectionGen, l.collectionGen, r.collectionGen),
    refunded: exclusiveMerge.refunded
  }
}

/**
 * 专属残片逐件三方合并，规则与通用残片一致：差值相加 + 丢数端保守保护。
 * 某件在合并后已入册时，要把这份专属进度折回通用残片，判据用「折回台账 refunded」：
 * - 折回端在自身存档里已删掉 exclusive 并记下折回量，所以 max(bv,lv,rv) 是这份进度的总量
 * - 已折回的通用残片量 = max(三端台账)，未折回部分 = 总量×3 - 已折回量
 * 这样「抽中端 exclusive 为空、进度只留在 base 和另一端」时仍能补折回，且正常两端都折回过的场景不会重复给。
 * 返回 { exclusive, refund, refunded }。
 */
function mergeExclusiveMaps(b, l, r, hasBase, gainedLocal, gainedRemote, owned) {
  const ids = new Set([
    ...Object.keys(b.exclusive),
    ...Object.keys(l.exclusive),
    ...Object.keys(r.exclusive),
    ...Object.keys(b.refunded),
    ...Object.keys(l.refunded),
    ...Object.keys(r.refunded)
  ])
  const ownedSet = new Set(owned)
  const out = {}
  const refunded = {}
  let refund = 0
  ids.forEach((id) => {
    const item = COLLECT_BY_ID[id]
    if (!item) return
    const cost = exchangeCostOf(item.rarity)
    const ledger = Math.max(b.refunded[id] || 0, l.refunded[id] || 0, r.refunded[id] || 0)
    if (ledger > 0) refunded[id] = Math.min(cost, ledger)
    if (ownedSet.has(id)) {
      const bv = b.exclusive[id] || 0
      const lv = l.exclusive[id] || 0
      const rv = r.exclusive[id] || 0
      const progress = clampInt(Math.max(bv, lv, rv), 0, cost, 0)
      // 台账按专属片记：进度里已消化（折回或兑换支付）的部分不再折回
      const owed = Math.max(0, progress - Math.min(cost, ledger)) * GENERIC_TO_EXCLUSIVE_RATE
      if (owed > 0) {
        refund += owed
        // 把这次折回记进台账，后续任何一端再合并都不会重复折回
        refunded[id] = Math.min(cost, Math.max(ledger, progress))
      }
      return
    }
    const bv = b.exclusive[id] || 0
    const lv = l.exclusive[id] || 0
    const rv = r.exclusive[id] || 0
    let value = hasBase ? Math.max(0, lv + rv - bv) : Math.max(lv, rv)
    if (hasBase && lv < bv && !gainedLocal) value = Math.max(value, rv)
    if (hasBase && rv < bv && !gainedRemote) value = Math.max(value, lv)
    const capped = clampInt(value, 0, cost, 0)
    if (capped > 0) out[id] = capped
  })
  return { exclusive: out, refund, refunded }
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

// 通用残片直接兑换整件的需求 = 专属需求 × 3
export function genericExchangeCostOf(rarity) {
  return exchangeCostOf(rarity) * GENERIC_TO_EXCLUSIVE_RATE
}

// 通用残片换专属的汇率：3 通用 = 1 专属
export function genericRate() {
  return GENERIC_TO_EXCLUSIVE_RATE
}

export function fragmentsFromDup(rarity) {
  const conf = COLLECT_RARITIES[rarity]
  return conf ? conf.dupFragments : 0
}

export function exclusiveOf(collection, id) {
  return normalizeCollection(collection).exclusive[id] || 0
}

/**
 * 专属残片掉落目标：还没拥有、且未攒满的件里，进度（片数/需求）最高的一件。
 * 同进度时优先片数更多的，再按 id 稳定排序——保证是「一件在收尾」而不是每件撒一点。
 */
export function pickExclusiveTarget(collection, subject = '') {
  const n = normalizeCollection(collection)
  const ownedSet = new Set(n.owned)
  let best = null
  let bestRatio = -1
  let bestHave = -1
  COLLECTIBLES.forEach((item) => {
    if (ownedSet.has(item.id)) return
    if (subject && item.subject !== subject) return
    const cost = exchangeCostOf(item.rarity)
    if (!cost) return
    const have = n.exclusive[item.id] || 0
    if (have >= cost) return
    const ratio = have / cost
    if (ratio > bestRatio || (ratio === bestRatio && have > bestHave) || (ratio === bestRatio && have === bestHave && best && item.id < best.id)) {
      best = item
      bestRatio = ratio
      bestHave = have
    }
  })
  return best
}

// 给某件加专属残片，单件不超过兑换需求；返回实际增加数量
export function addExclusive(exclusive, item, amount) {
  if (!item) return 0
  const cost = exchangeCostOf(item.rarity)
  const current = Math.min(cost, Math.max(0, Number(exclusive[item.id]) || 0))
  const next = Math.min(cost, current + Math.max(0, Math.round(Number(amount) || 0)))
  const gain = next - current
  if (gain > 0) exclusive[item.id] = next
  return gain
}

/**
 * 某件已经入册时，把它已攒的专属残片按 3:1 折回通用残片（直接修改传入的 collection）。
 * 抽到同件、通用直购同件都会走到这里，避免已投入的专属进度凭空消失。
 * 返回折算得到的通用残片数。
 */
export function refundExclusiveOnOwned(collection, id) {
  const have = Math.max(0, Number(collection.exclusive[id]) || 0)
  if (!have || !collectibleById(id)) return 0
  const next = { ...collection.exclusive }
  delete next[id]
  collection.exclusive = next
  const refund = Math.min(999999 - (Number(collection.fragments) || 0), have * GENERIC_TO_EXCLUSIVE_RATE)
  collection.fragments = (Number(collection.fragments) || 0) + refund
  // 记台账：折回过的专属按「专属片」入账，跨设备合并时据此判断这份进度是否已消化
  const ledger = { ...toObject(collection.refunded) }
  ledger[id] = Math.max(Number(ledger[id]) || 0, Math.min(have, exchangeCostOf(rarityOf(id))))
  collection.refunded = ledger
  return refund
}

/**
 * 整层快照兜底：云端整层覆盖本地前，通用/专属残片取两端较大值，避免历史丢数被写回。
 * 仅用于「没有 base、只能按时间戳取一侧」的老版本云端行。
 * 本地有消费凭据（新增 owned，或专属总量变多=通用换专属）时按本地值，否则取较大值：
 * 否则兑换后扣掉的通用残片会被云端旧快照补回来，形成无限产出。
 */
export function protectCollectionSnapshot(cloudCollection, localCollection) {
  const c = normalizeCollection(cloudCollection)
  const l = normalizeCollection(localCollection)
  // 代际判废：本地已清零时，云端旧代际整层不得回写；反之云端已清零则直接采信云端
  if (l.collectionResetAt > c.collectionResetAt) return l
  if (c.collectionResetAt > l.collectionResetAt) return c
  const cOwned = new Set(c.owned)
  // 老云端行没有 base，整层采纳时本机新收集件可能还没上云：owned 必须取并集，
  // 否则云端旧快照会把本机这段时间新抽到的件整批抹掉
  const owned = Array.from(new Set([...c.owned, ...l.owned])).sort()
  const gainedOwned = l.owned.some((id) => !cOwned.has(id))
  const exclusive = { ...c.exclusive }
  const refunded = { ...c.refunded }
  let refund = 0
  Object.keys(l.exclusive).forEach((id) => {
    if (cOwned.has(id)) {
      // 云端已入册、本地还攒着该件专属：按台账差额折回通用残片，不能直接丢
      const item = COLLECT_BY_ID[id]
      if (!item) return
      const cost = exchangeCostOf(item.rarity)
      const progress = Math.min(l.exclusive[id] || 0, cost)
      // 台账单位是专属片（上限 = 兑换需求），与 mergeCollection / refundExclusiveOnOwned 同口径；
      // 混用通用片会让已折回的部分算多或算少
      const ledger = Math.min(cost, Math.max(l.refunded[id] || 0, c.refunded[id] || 0))
      refund += Math.max(0, progress - ledger) * GENERIC_TO_EXCLUSIVE_RATE
      refunded[id] = Math.min(cost, Math.max(ledger, progress))
      return
    }
    exclusive[id] = Math.max(exclusive[id] || 0, l.exclusive[id])
  })
  Object.keys(l.refunded).forEach((id) => {
    const item = COLLECT_BY_ID[id]
    if (!item) return
    refunded[id] = Math.min(exchangeCostOf(item.rarity), Math.max(refunded[id] || 0, l.refunded[id]))
  })
  const spentLocal = gainedOwned || exclusiveTotal(l) > exclusiveTotal(c)
  // 整层回灌时把同 id 的本地获得序号带回来，否则共享件序号被云端 0 覆盖、最近排序失真
  const ownedSeq = { ...c.ownedSeq }
  owned.forEach((id) => {
    ownedSeq[id] = Math.max(
      clampInt(c.ownedSeq[id], 0, 999999, 0),
      clampInt(l.ownedSeq[id], 0, 999999, 0)
    )
  })
  // 保底计数没有 base 可算差值：本地有消费凭据就按本地（刚清零），否则取较大值保住已有进度
  return {
    ...c,
    owned,
    ownedSeq: disambiguateSeq(ownedSeq, owned),
    fragments: clampInt((spentLocal ? l.fragments : Math.max(c.fragments, l.fragments)) + refund, 0, 999999, 0),
    exclusive,
    refunded,
    pity: spentLocal ? l.pity : Math.max(c.pity, l.pity),
    epicPity: spentLocal ? l.epicPity : Math.max(c.epicPity, l.epicPity),
    collectionGen: Math.max(c.collectionGen, l.collectionGen)
  }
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

/**
 * 按「每次出游」口径掷档位：
 * 普通 8% / 稀有 4.5% / 史诗 2% / 传说 0.4% / 神话 0.1%，合计 15%；
 * 未命中（85%）返回空串，由调用方转重复件。
 */
function pickRarity(rand) {
  const roll = rand() * 100
  let threshold = 0
  for (let i = 0; i < RARITY_DESC.length; i++) {
    const conf = COLLECT_RARITIES[RARITY_DESC[i]]
    threshold += conf ? conf.weight : 0
    if (roll < threshold) return RARITY_DESC[i]
  }
  return ''
}

function pickFromPool(pool, rand) {
  if (!pool.length) return null
  const index = Math.min(pool.length - 1, Math.floor(rand() * pool.length))
  return pool[index]
}

// 从指定档位开始找有货的档。默认先向下（降级），向下全空再向上；
// preferUp 用于保底：先取「该档及以上」的最近有货档，保证史诗保底不会落到稀有。
function pickPoolByRarity(rarity, poolOf, preferUp = false) {
  const start = RARITY_DESC.indexOf(rarity)
  if (start < 0) return null
  const down = () => {
    for (let i = start; i < RARITY_DESC.length; i++) {
      const pool = poolOf(RARITY_DESC[i])
      if (pool.length) return pool
    }
    return null
  }
  const up = () => {
    for (let i = start - 1; i >= 0; i--) {
      const pool = poolOf(RARITY_DESC[i])
      if (pool.length) return pool
    }
    return null
  }
  if (preferUp) {
    // 先该档本身，再更高档，最后才向下兜底
    for (let i = start; i >= 0; i--) {
      const pool = poolOf(RARITY_DESC[i])
      if (pool.length) return pool
    }
    return down()
  }
  const lower = down()
  return lower || up()
}

/**
 * 抽 1 件未拥有收集品：
 * - 按五档概率掷档（每次出游口径），掷空即本次不出新件；
 * - 该档当前无未拥有件时，降级到最近有货的档（先向下、再向上），不白抽；
 * - 指定学科时优先在该学科内抽，学科已抽空则回退到其它学科；
 * - forceRarity 用于史诗保底，优先取该档及以上（保证「至少史诗」）；
 * - anyRarity 用于出新保底；
 * - 全图鉴集齐返回 null，由调用方转重复件。
 */
export function rollCollectible(owned, options = {}) {
  const { subject = '', forceRarity = '', anyRarity = false, rand = Math.random } = options
  const ownedSet = new Set(toArray(owned))
  const subjectMissing = subject && COLLECTIBLES.some((item) => item.subject === subject && !ownedSet.has(item.id))
  const scopeOf = (inSubject) => (item) => !ownedSet.has(item.id) && (!inSubject || item.subject === subject)
  const poolOf = (inSubject) => (rarity) => collectiblesOfRarity(rarity).filter(scopeOf(inSubject))
  if (anyRarity) {
    const pool = COLLECTIBLES.filter(scopeOf(subjectMissing))
    if (pool.length) return pickFromPool(pool, rand)
  }
  const rolled = forceRarity || pickRarity(rand)
  if (!rolled) return null
  const pool = pickPoolByRarity(rolled, poolOf(subjectMissing), !!forceRarity)
  if (pool) return pickFromPool(pool, rand)
  if (subjectMissing) {
    const rest = pickPoolByRarity(rolled, poolOf(false), !!forceRarity)
    if (rest) return pickFromPool(rest, rand)
  }
  return null
}

/**
 * 重复件：优先同稀有度的已拥有件，没有则任意已拥有件；未拥有任何件时返回 null。
 * excludeId 用于避免连续两次抽到同一件（还有别的已拥有件时才排除）。
 */
export function rollDuplicate(owned, rarity = '', rand = Math.random, excludeId = '') {
  const ownedSet = new Set(toArray(owned))
  if (!ownedSet.size) return null
  const withoutLast = (pool) => (excludeId && pool.length > 1 ? pool.filter((item) => item.id !== excludeId) : pool)
  const sameRarity = COLLECTIBLES.filter((item) => ownedSet.has(item.id) && (!rarity || item.rarity === rarity))
  if (sameRarity.length) return pickFromPool(withoutLast(sameRarity), rand)
  const any = COLLECTIBLES.filter((item) => ownedSet.has(item.id))
  return pickFromPool(withoutLast(any), rand)
}

// 历史遗留的学科定向值（knowledge-atlas 册组键）在归一化时视为未指定
export function normalizeTargetSubject(value) {
  return COLLECT_SUBJECTS.some((item) => item.id === value) ? value : ''
}
