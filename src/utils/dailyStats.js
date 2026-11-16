/**
 * 按日答题统计（按账号 + 按端分桶）：每个账号的每个设备在每天各记一条计数，
 * 合并时按端覆盖、跨端求和。
 *
 * 账号处理：本地存档保留所有账号的桶（退出登录/换号都不删学习数据），
 * 读取按当前账号过滤（算不出账号时不做隔离），上传云端前用 filterAccountBuckets 只提交当前账号。
 *
 * 结构：dailyStats['YYYY-MM-DD'] = { devices: { [deviceId]: { owner, answered, correct, studied, exams, backfill? } } }
 * - owner：账号作用域（getAccountScope），空串/legacy/anonymous 视为匿名，可在登录后收养
 * - answered/correct：答题数与答对数（小卷与错题重练卷一并计入；已通关关卡重打只置 studied）
 * - studied：当天是否有真实作答（含旧关重打、挑战、复习、冲刺、小卷）
 * - exams：当天结算的小卷/重练次数（0 作答空卷不计）
 * - backfill：由历史回填生成的桶，跨端合并时与真实桶取较大值，不相加（避免两端各补一次翻倍）
 *
 * 周常与家长周报都读这一份；answerHistory 只服务错题与复习。
 * 按本地自然日滚动保留 30 天。
 */
import { getLocalDateKey } from './localDate'
import { getDeviceId, getAccountScope, getLegacyAccountScope } from './identity'

// 保留天数：含今天在内的最近 30 个本地自然日
export const DAILY_STATS_KEEP_DAYS = 30
// 单日答题数上限：正常学习不可能达到，超出视为异常数据截断，避免正确率分母被放大
export const DAILY_MAX_ANSWERED = 2000
// 老版扁平结构的迁移桶：只读不写，避免升级当周数据丢失
const LEGACY_DEVICE = 'legacy'
// 回填桶前缀：与真实作答桶区分，合并/读取时取较大值而不是相加
const BACKFILL_PREFIX = 'bf_'

function emptyDay(owner) {
  return { owner: owner || getAccountScope(), answered: 0, correct: 0, studied: false, exams: 0 }
}

function dayKeyOf(date) {
  return getLocalDateKey(date instanceof Date ? date.getTime() : date)
}

// 日期键必须真实存在：2026-02-30、2026-13-01 这类格式合法但日期非法的键直接丢弃
export function isValidDateKey(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false
  const [y, m, d] = key.split('-').map(Number)
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

// 单日截断时保持正确率：按被截掉的比例缩放答对数，避免 2500 答 2000 对被显示成 100%
function capAnswered(answered, correct) {
  const a = Math.max(0, Number(answered) || 0)
  const c = Math.min(a, Math.max(0, Number(correct) || 0))
  if (a <= DAILY_MAX_ANSWERED) return { answered: a, correct: c }
  const scaled = Math.round(c * (DAILY_MAX_ANSWERED / a))
  return { answered: DAILY_MAX_ANSWERED, correct: Math.min(DAILY_MAX_ANSWERED, scaled) }
}

function normalizeDay(raw) {
  if (!raw || typeof raw !== 'object') return null
  const capped = capAnswered(raw.answered, raw.correct)
  const answered = capped.answered
  const correct = capped.correct
  const exams = Math.max(0, Number(raw.exams) || 0)
  const studied = !!raw.studied || answered > 0 || exams > 0
  if (!answered && !exams && !studied) return null
  return {
    owner: typeof raw.owner === 'string' ? raw.owner : '',
    answered,
    correct,
    studied,
    exams,
    backfill: !!raw.backfill
  }
}

// 读存档/合并时统一清洗：坏日期、负数、超上限、答对数超过答题数、老版扁平结构都在这里修正
export function normalizeDailyStats(raw) {
  const out = {}
  if (!raw || typeof raw !== 'object') return out
  Object.keys(raw).forEach((key) => {
    if (!isValidDateKey(key)) return
    const entry = raw[key]
    if (!entry || typeof entry !== 'object') return
    // 老版：{ answered, correct, studied, exams }
    if (!entry.devices) {
      const day = normalizeDay(entry)
      if (day) out[key] = { devices: { [LEGACY_DEVICE]: day } }
      return
    }
    const devices = {}
    Object.keys(entry.devices).forEach((deviceId) => {
      if (!deviceId || typeof deviceId !== 'string') return
      const day = normalizeDay(entry.devices[deviceId])
      if (day) devices[deviceId] = day
    })
    if (Object.keys(devices).length) out[key] = { devices }
  })
  return out
}

// 30 天滚动裁剪：只保留 [今天-29, 今天] 的本地日期键，原地删除过期项
export function pruneDailyStats(stats, now = Date.now()) {
  if (!stats || typeof stats !== 'object') return {}
  const keepFrom = dayKeyOf(now - (DAILY_STATS_KEEP_DAYS - 1) * 86400000)
  Object.keys(stats).forEach((key) => {
    if (key < keepFrom) delete stats[key]
  })
  return stats
}

// 只保留当前账号的桶（写云端前用）：匿名/老桶继续保留由当前账号收养。
// 已知取舍：不属于当前账号的旧式 acc_ 桶会被上传过滤器剔除，不随当前账号上行，
// 只能等对应账号自己上线同步；这是为避免换号串数据的既有代价，不在此处放宽。
// owner 为空表示不做隔离，原样返回；本函数不修改入参，避免误删本地数据。
export function filterAccountBuckets(stats, owner = getAccountScope()) {
  const normalized = normalizeDailyStats(stats)
  if (!owner) return normalized
  const out = {}
  Object.keys(normalized).forEach((key) => {
    const devices = {}
    Object.keys(normalized[key].devices).forEach((deviceId) => {
      const day = normalized[key].devices[deviceId]
      const bucketOwner = typeof day.owner === 'string' ? day.owner : ''
      if (bucketOwner && bucketOwner !== 'anonymous' && bucketOwner !== 'legacy' && bucketOwner !== owner) return
      devices[deviceId] = { ...day, owner }
    })
    if (Object.keys(devices).length) out[key] = { devices }
  })
  return out
}

// 把一组桶统一改写成指定账号（云端层本身按账号隔离，用于消除手机号/uid 两端 owner 不一致）
export function restampAccountBuckets(stats, owner) {
  const normalized = normalizeDailyStats(stats)
  if (!owner) return normalized
  Object.keys(normalized).forEach((key) => {
    const devices = normalized[key].devices
    Object.keys(devices).forEach((deviceId) => {
      devices[deviceId].owner = owner
    })
  })
  return normalized
}

// 云端落地：只认当前账号作用域、当前账号的旧式写法、匿名/legacy 三类；
// 旧式桶（acc_）仅当本机已有账号桶、且不是本机另一个账号在用时，才认作同一账号的历史数据。
// 新设备（本地没有任何账号桶）不做这种推断，异构 owner 保持原样隐藏，等对应账号登录再读。
export function adoptRemoteStats(stats, owner = getAccountScope(), localStats = null) {
  const normalized = normalizeDailyStats(stats)
  if (!owner) return normalized
  const collectOwners = (map) => {
    const set = new Set()
    Object.keys(map).forEach((key) => {
      const devices = map[key].devices
      Object.keys(devices).forEach((deviceId) => {
        const o = devices[deviceId].owner
        if (o && o !== 'anonymous' && o !== 'legacy') set.add(o)
      })
    })
    return set
  }
  const local = normalizeDailyStats(localStats)
  const localOwners = collectOwners(local)
  const localHasAny = Object.keys(local).length > 0
  const legacySelf = getLegacyAccountScope()
  const out = {}
  Object.keys(normalized).forEach((key) => {
    const devices = {}
    Object.keys(normalized[key].devices).forEach((deviceId) => {
      const day = normalized[key].devices[deviceId]
      const bucketOwner = typeof day.owner === 'string' ? day.owner : ''
      const sameAccount = !bucketOwner || bucketOwner === 'anonymous' || bucketOwner === 'legacy' || bucketOwner === owner
      const legacySame = !!legacySelf && bucketOwner === legacySelf
      // 已知取舍：这条「云端独有的旧式桶认作本账号」仍可能把历史上串进云端的异构 acc_ 桶
      // 吞并进来（只有本机已有账号桶时才走），属既有残留的接受范围，不在此处进一步推断。
      const cloudOnlyOld = localHasAny && bucketOwner.indexOf('acc_') === 0 && !localOwners.has(bucketOwner)
      devices[deviceId] = (sameAccount || legacySame || cloudOnlyOld) ? { ...day, owner } : { ...day }
    })
    if (Object.keys(devices).length) out[key] = { devices }
  })
  return out
}

// 显式覆盖（备份恢复）：只覆盖备份里实际出现的「日期+设备」桶，其它设备/日期的桶保留，
// 不把备份之后的其它设备数据删掉，也不把云端改成只有备份时点
export function overlayDailyStats(base, incoming) {
  const target = normalizeDailyStats(base)
  const source = normalizeDailyStats(incoming)
  Object.keys(source).forEach((key) => {
    const devices = target[key] ? target[key].devices : (target[key] = { devices: {} })
    Object.keys(source[key].devices).forEach((deviceId) => {
      devices[deviceId] = { ...source[key].devices[deviceId] }
    })
  })
  return target
}

function deviceDay(stats, ts, deviceId) {
  const key = dayKeyOf(ts)
  const entry = stats[key] || (stats[key] = { devices: {} })
  if (!entry.devices) {
    // 兜底：极端情况下内存里仍是老版扁平结构，先迁到 legacy 桶再追加本端计数
    const legacy = normalizeDay(entry)
    entry.devices = legacy ? { [LEGACY_DEVICE]: legacy } : {}
  }
  const did = deviceId || getDeviceId()
  const day = entry.devices[did] || (entry.devices[did] = emptyDay())
  if (!day.owner || day.owner === 'legacy') day.owner = getAccountScope()
  return day
}

// 作答：答题数与答对数计入周常；studied 同时置位（有作答即算学习日）
export function recordDailyAnswer(stats, isCorrect, ts = Date.now(), deviceId) {
  if (!stats || typeof stats !== 'object') return stats
  const day = deviceDay(stats, ts, deviceId)
  if (day.answered < DAILY_MAX_ANSWERED) {
    day.answered += 1
    if (isCorrect) day.correct = Math.min(day.answered, (Number(day.correct) || 0) + 1)
  }
  day.studied = true
  return stats
}

// 只记学习日（旧关重打、挑战、复习、冲刺等不计周常题数，但确有作答）
export function recordDailyStudy(stats, ts = Date.now(), deviceId) {
  if (!stats || typeof stats !== 'object') return stats
  const day = deviceDay(stats, ts, deviceId)
  day.studied = true
  return stats
}

// 小卷/重练结算：0 作答的空卷不计学习日与完成次数，与周常口径一致；
// 小卷与错题重练卷都按实际作答推进答题数/答对数/正确率
export function recordDailyExam(stats, payload = {}) {
  if (!stats || typeof stats !== 'object') return stats
  const answered = Math.max(0, Number(payload.answered) || 0)
  if (answered <= 0) return stats
  const correct = Math.min(answered, Math.max(0, Number(payload.correct) || 0))
  const ts = payload.ts === undefined ? Date.now() : payload.ts
  const day = deviceDay(stats, ts, payload.deviceId)
  const room = Math.max(0, DAILY_MAX_ANSWERED - (Number(day.answered) || 0))
  const counted = Math.min(room, answered)
  // 截断时按比例换算答对数，避免分母被截而分子不截导致正确率虚高
  const scaledCorrect = answered > 0 ? Math.round(correct * (counted / answered)) : 0
  day.answered = (Number(day.answered) || 0) + counted
  day.correct = Math.min(day.answered, (Number(day.correct) || 0) + Math.min(counted, scaledCorrect))
  day.exams = Math.max(0, Number(day.exams) || 0) + 1
  day.studied = true
  return stats
}

// 聚合 [start, end)：
// - 只统计当前账号的桶（匿名/老桶视为可读）
// - 真实桶跨端求和；回填桶跨端取较大值，且与真实桶取较大值（不相加，避免两端各补一次翻倍）
// - 学习天数按当天是否有 studied 去重
export function getDailyRangeStats(stats, start, end, owner = getAccountScope()) {
  const result = { answered: 0, correct: 0, activeDays: 0, examRuns: 0 }
  if (!stats || typeof stats !== 'object') return result
  const startKey = dayKeyOf(start)
  const endKey = dayKeyOf(end - 1)
  Object.keys(stats).forEach((key) => {
    if (key < startKey || key > endKey) return
    const entry = stats[key]
    const devices = entry && entry.devices
    if (!devices) return
    let studied = false
    const real = { answered: 0, correct: 0, exams: 0 }
    const refill = { answered: 0, correct: 0, exams: 0 }
    Object.keys(devices).forEach((deviceId) => {
      const day = devices[deviceId]
      if (!day) return
      const bucketOwner = typeof day.owner === 'string' ? day.owner : ''
      // owner 为空表示不做账号隔离，所有桶都计入
      if (owner && bucketOwner && bucketOwner !== 'anonymous' && bucketOwner !== 'legacy' && bucketOwner !== owner) return
      if (day.studied) studied = true
      if (day.backfill) {
        refill.answered = Math.max(refill.answered, Number(day.answered) || 0)
        refill.correct = Math.max(refill.correct, Number(day.correct) || 0)
        refill.exams = Math.max(refill.exams, Number(day.exams) || 0)
        return
      }
      real.answered += Number(day.answered) || 0
      real.correct += Number(day.correct) || 0
      real.exams += Number(day.exams) || 0
    })
    // 按字段取大：真实桶更大但小卷次数只在回填桶时，小卷不能漏；
    // 学习日两边任一为真即算，答题数/答对数/小卷次数各自取较大值，不整桶二选一
    const capped = capAnswered(Math.max(real.answered, refill.answered), Math.max(real.correct, refill.correct))
    result.answered += capped.answered
    result.correct += capped.correct
    result.examRuns += Math.max(real.exams, refill.exams)
    if (studied) result.activeDays += 1
  })
  return result
}

// 跨端合并：同一端按端覆盖（取较大值，重复推送不翻倍），不同端各自保留；
// owner/backfill 标记随桶保留，读取时再按账号过滤、按回填桶取大
export function mergeDailyStats(...maps) {
  const normalized = maps.map((map) => normalizeDailyStats(map))
  const keys = new Set()
  normalized.forEach((map) => Object.keys(map).forEach((key) => keys.add(key)))
  const out = {}
  keys.forEach((key) => {
    const devices = {}
    normalized.forEach((map) => {
      const entry = map[key]
      if (!entry) return
      Object.keys(entry.devices).forEach((deviceId) => {
        const day = entry.devices[deviceId]
        const prev = devices[deviceId]
        if (!prev) {
          devices[deviceId] = { ...day }
          return
        }
        const answered = Math.max(prev.answered, day.answered)
        devices[deviceId] = {
          owner: prev.owner || day.owner,
          answered,
          correct: Math.min(answered, Math.max(prev.correct, day.correct)),
          studied: prev.studied || day.studied,
          exams: Math.max(prev.exams, day.exams),
          backfill: !!(prev.backfill || day.backfill)
        }
      })
    })
    if (Object.keys(devices).length) out[key] = { devices }
  })
  return out
}

// 按缺口回填：只用现有答题历史/小卷汇总补「本地还没有的日期」，
// 已有日期（任一端）保持原值，不覆盖、不相加；回填桶带 backfill 标记，合并时取大不相加
export function backfillDailyStats(store, now = Date.now(), existing = null) {
  const stats = existing && typeof existing === 'object' ? existing : {}
  const keepFrom = dayKeyOf(now - (DAILY_STATS_KEEP_DAYS - 1) * 86400000)
  const added = {}
  const dayOf = (ts) => {
    const key = dayKeyOf(ts)
    // 只跳过「本地已有」的日期；同一天的多条历史要累加到同一个回填桶里
    if (key < keepFrom || stats[key]) return null
    return key
  }
  const history = Array.isArray(store && store.answerHistory) ? store.answerHistory : []
  history.forEach((item) => {
    if (!item || typeof item.timestamp !== 'number') return
    const key = dayOf(item.timestamp)
    if (!key) return
    added[key] = added[key] || emptyDay()
    if (item.firstClear !== false) {
      added[key].answered += 1
      if (item.isCorrect) added[key].correct += 1
    }
    added[key].studied = true
  })
  const exams = Array.isArray(store && store.examHistory) ? store.examHistory : []
  exams.forEach((item) => {
    if (!item || typeof item.timestamp !== 'number') return
    const key = dayOf(item.timestamp)
    if (!key) return
    const total = Math.max(0, Number(item.total) || 0)
    const raw = item.answered === undefined || item.answered === null ? total : Number(item.answered)
    const answered = Math.min(total > 0 ? total : raw, Math.max(0, raw || 0))
    if (answered <= 0) return
    added[key] = added[key] || emptyDay()
    // 小卷与错题重练卷同样补答题数/答对数，口径与 recordExamSummary 一致
    added[key].answered += answered
    added[key].correct += Math.min(answered, Math.max(0, Number(item.correct) || 0))
    added[key].exams += 1
    added[key].studied = true
  })
  const deviceId = BACKFILL_PREFIX + getDeviceId()
  const owner = getAccountScope()
  Object.keys(added).forEach((key) => {
    if (stats[key]) return
    const raw = added[key]
    // 回填总量超过单日上限时按比例缩放答对数，保持正确率
    const capped = capAnswered(raw.answered, raw.correct)
    const day = { ...raw, owner, answered: capped.answered, correct: capped.correct, backfill: true }
    stats[key] = { devices: { [deviceId]: day } }
  })
  return stats
}

// 统计解析（只读）：清洗内存值，并对缺失日期用历史补齐。
// 周常与周报都走这里，保证同一份夹具/老存档在两处得到同样进度。
export function resolveDailyStats(store, now = Date.now()) {
  const normalized = normalizeDailyStats(store && store.dailyStats)
  return backfillDailyStats(store || {}, now, normalized)
}

// 读存档入口：清洗 → 30 天裁剪 → 只补缺失日期。
// 不过滤/删除任何账号的桶：退出登录只清会话，本地学习数据保留，重新登录同一账号可读回；
// 写云端前再由 filterAccountBuckets 只提交当前账号的桶。
export function loadDailyStats(saved, now = Date.now()) {
  const normalized = pruneDailyStats(normalizeDailyStats(saved && saved.dailyStats), now)
  return backfillDailyStats(saved || {}, now, normalized)
}
