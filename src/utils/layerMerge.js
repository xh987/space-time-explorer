/**
 * layerMerge.js — 同步层三方合并（base / local / remote）
 *
 * 背景：云同步原来是「整层 LWW」，用设备本地时钟比较，两端时间不准会互相覆盖；
 * 两个标签页各自整层写回时，后写的也会覆盖先写的。这里改为：
 *   - 每次成功同步后记录一份 base（上次云端确认过的内容）；
 *   - 冲突时按内容做三方合并：merged = local + remote - base（按字段类型分别处理）；
 *   - 版本号 rev 存在密文内（云端表没有 rev 列，见 cloudSync 注释），不依赖设备时钟。
 *
 * 合并规则按数据类型区分：
 *   - 计数类（答题数、经验、金币、错题次数）：三方差值相加，兼容「花掉金币」这类减少；
 *   - 单调集合（解锁关卡、已掌握题目、签到日期）：取并集；
 *   - 星级/最佳成绩：取最优；
 *   - 同 id 列表（答题历史、错题、词书记录）：按 id 合并，删除优先避免错题复活；
 *   - 其余标量：本地相对 base 有改动就取本地，否则取远端。
 */
import { resolveFace } from './partnerCatalog'
import { itemById, WARDROBE_SLOTS } from './partnerItems'
import {
  applyLegacyWardrobeRefund,
  normalizeLegacyWardrobeRefundLedger,
  legacyWardrobeRefundSum,
  legacyWardrobeRefundAmount
} from './legacyWardrobeRefund'

import { normalizeSprintBest, mergeSprintBestLayers, normalizeSprintBestByVolume, mergeSprintBestByVolumeLayers, normalizeSprintCoinDate, mergeSprintCoinDate } from './sprintQuiz'
import { getLocalDateKey, getLocalWeekKey } from './localDate'
import { normalizeDailyStats, mergeDailyStats } from './dailyStats'
import { normalizeReviewQueue, mergeReviewQueue } from './reviewQueue'
import { ATLAS_SUBJECTS, ATLAS_TOTAL, listCompletedCardGroups } from './knowledgeAtlas'
import { isNoteBlock, clampNoteText, NOTE_LIMIT } from './cardNotes'
import { mergeRepeatCoinDaily } from './repeatCoinCap'
import { normalizeCollection, mergeCollection, collectionResetAtOf } from './collectibles'
import { canonicalCardId } from './cardIds'
import { THEMES } from '../v3/catalog.js'

export const LAYER_NAMES = ['user', 'game', 'study', 'settings']

export const DEFAULT_DAILY_QUIZ = {
  date: '',
  questionIds: [],
  answeredCount: 0,
  correctCount: 0,
  completed: false,
  lastCompletedDate: null,
  streakDays: 0,
  longestStreak: 0,
  completedDays: 0,
  scopeKey: ''
}

export const DEFAULT_APP_META = {
  dataVersion: 4,
  createdAt: 0,
  lastBackupAt: null,
  bookVersions: {},
  appVersion: '1.3.7'
}

export const DEFAULT_LAST_VOLUME = {
  subject: 'history',
  volume: 'upper',
  label: '',
  title: '入门',
  stars: 0,
  maxStars: 0
}

// 学习伙伴：全部放 user 层，老存档缺省即为默认值
export const COMPANION_MAX_LEVEL = 10
// 已下架整套的原价：退款按 outfit id 记一次账
export const LEGACY_OUTFIT_REFUNDS = {
  'outfit-1': 120,
  'outfit-2': 150,
  'outfit-3': 180,
  'outfit-4': 200
}

export const DEFAULT_COMPANION = {
  companionMood: { value: 60, date: '', feeds: 0 },
  companionLevel: 1,
  companionExp: 0,
  // 伙伴经验日帽：date 当天已获得的经验，跨天重置
  companionExpDaily: { date: '', gained: 0 },
  companionCards: { owned: [], dup: {} },
  // 知识卡成套记录：claimed 记录已集齐的组键（不再发金币），seeded 表示老存档已完成反推
  companionCardSets: { claimed: [], seeded: false },
  companionOutfits: {
    owned: [],
    // 整套已下架：wearing 仅作老档兼容读取，归一化后恒为空
    wearing: '',
    wearingCharacter: '',
    // 已购立绘下架兜底：一次性返还标记，正常账号恒为 false
    illustrationRefunded: false,
    // 整套退款账本：{ outfitId: 已退金额 }，用于跨端去重
    outfitRefunds: {},
    // 旧服装配饰下架退款账本：{ itemId: 已退金额 }，用于跨端去重
    legacyItemRefunds: {},
    layers: {
      back: '', hair: '', face: '', mouth: '', beard: '', glasses: '', mask: '', iris: '', ear: '',
      top: '', bottom: '', shoes: '', gloves: '', headwear: '', hairClip: '', bg: '', hairColor: ''
    }
  },
  companionExpedition: { date: '', freeUsed: 0, paidUsed: 0, seq: 0, last: null, targetGroup: '', pity: 0 },
  // 旅途收藏：独立于知识卡，老存档缺省为空；owned 只认收集品 id
  companionCollection: { owned: [], fragments: 0, weekly: { week: '', newCount: 0 }, pity: 0, epicPity: 0, collectionResetAt: 0, collectionGen: 0 },
  companionPassive: { unlocked: false, badgeId: 'combo_master', unlockedDate: '' },
  // 知识卡复习记录：{ [cardId]: { views, lastAt } }，只记阅读，掌握状态另行推导
  cardReview: {}
}

// 卡池 id 白名单（与 getCardPool 同口径），未知 id 在归一化与合并时丢弃
const CARD_ID_SET = new Set()
ATLAS_SUBJECTS.forEach((subject) => {
  subject.volumes.forEach((volume) => {
    (subject.chapters[volume.key] || []).forEach((chapter) => {
      CARD_ID_SET.add(`${subject.id}:${volume.key}:${chapter}`)
    })
  })
})

// 旧卡 id 别名统一走 utils/cardIds.js（与卡池/册头/套卡同一映射），
// 老档的笔记/复习记录挂在旧 id 上，归一化时迁到新 id，不能直接按白名单丢掉

// 复习记录上限跟随图鉴总数，避免图鉴扩容后被写死的上限截掉记录
const CARD_REVIEW_LIMIT = ATLAS_TOTAL

// ==================== 基础工具 ====================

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

// 稳定序列化：对象键排序，确保同一内容得到同一字符串（用于相等判断与哈希）
function canonical(value) {
  if (value === undefined || value === null) return 'null'
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  if (typeof value === 'object') {
    return '{' + Object.keys(value).sort().map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}'
  }
  return JSON.stringify(value)
}

export function deepEqual(a, b) {
  return canonical(a) === canonical(b)
}

export function contentHash(value) {
  const str = canonical(value)
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

// 计数：base 缺失时退化为取大，避免把两端相同的存量当成两份相加
function counter(base, local, remote) {
  if (base === undefined || base === null) return Math.max(toNum(local), toNum(remote))
  return Math.max(0, toNum(local) + toNum(remote) - toNum(base))
}

function maxNum(...values) {
  return values.reduce((max, v) => Math.max(max, toNum(v)), 0)
}

function minPositive(...values) {
  const positives = values.map((v) => toNum(v)).filter((v) => v > 0)
  return positives.length ? Math.min(...positives) : 0
}

function pickLaterDate(...values) {
  const list = values.filter((v) => typeof v === 'string' && v)
  return list.length ? list.sort().pop() : null
}

function pickEarlierDate(...values) {
  const list = values.filter((v) => typeof v === 'string' && v)
  return list.length ? list.sort()[0] : null
}

// 本地相对 base 有改动就取本地，否则取远端
function pickChanged(base, local, remote) {
  return deepEqual(local, base) ? remote : local
}

function unionList(...lists) {
  const out = []
  const seen = new Set()
  lists.forEach((list) => {
    toArray(list).forEach((item) => {
      const key = typeof item === 'string' ? item : canonical(item)
      if (seen.has(key)) return
      seen.add(key)
      out.push(item)
    })
  })
  return out
}

function mergeObjectMap(base, local, remote, mergeItem, options = {}) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])
  const out = {}
  keys.forEach((key) => {
    const bv = b[key]
    const lv = l[key]
    const rv = r[key]
    if (lv === undefined && rv === undefined) return
    if (lv === undefined) {
      // 本地删除：远端没变就按删除；变了则保留远端
      if (rv === undefined) return
      if (options.deletionWins) return
      if (deepEqual(rv, bv)) return
      out[key] = rv
      return
    }
    if (rv === undefined) {
      if (options.deletionWins) return
      if (deepEqual(lv, bv)) return
      out[key] = lv
      return
    }
    out[key] = mergeItem(bv, lv, rv, key)
  })
  return out
}

function mergeListById(base, local, remote, mergeItem, options = {}) {
  const idOf = options.idOf || ((item, index) => (item && (item.id || item.pointId)) || String(index))
  const toMap = (list) => {
    const map = new Map()
    toArray(list).forEach((item, index) => {
      if (!item) return
      const id = idOf(item, index)
      if (!id) return
      map.set(id, item)
    })
    return map
  }
  const b = toMap(base)
  const l = toMap(local)
  const r = toMap(remote)
  const ids = new Set([...b.keys(), ...l.keys(), ...r.keys()])
  const out = []
  ids.forEach((id) => {
    const bv = b.get(id)
    const lv = l.get(id)
    const rv = r.get(id)
    if (!lv && !rv) return
    if (!lv) {
      if (!rv) return
      if (options.deletionWins) return
      if (deepEqual(rv, bv)) return
      out.push(rv)
      return
    }
    if (!rv) {
      if (options.deletionWins) return
      if (deepEqual(lv, bv)) return
      out.push(lv)
      return
    }
    out.push(mergeItem(bv, lv, rv))
  })
  return options.sort ? out.sort(options.sort) : out
}

// ==================== 各字段默认值（老存档就地补全） ====================

export function normalizeDailyQuiz(value) {
  const v = toObject(value)
  return {
    date: typeof v.date === 'string' ? v.date : DEFAULT_DAILY_QUIZ.date,
    questionIds: toArray(v.questionIds).slice(),
    answeredCount: toNum(v.answeredCount),
    correctCount: toNum(v.correctCount),
    completed: !!v.completed,
    lastCompletedDate: typeof v.lastCompletedDate === 'string' ? v.lastCompletedDate : null,
    streakDays: toNum(v.streakDays),
    longestStreak: toNum(v.longestStreak),
    completedDays: toNum(v.completedDays),
    scopeKey: typeof v.scopeKey === 'string' ? v.scopeKey : ''
  }
}

export function normalizeStoryCloses(value) {
  const v = toObject(value)
  const out = {}
  Object.keys(v).forEach((key) => {
    if (v[key]) out[key] = true
  })
  return out
}

export function normalizeAppMeta(value) {
  const v = toObject(value)
  return {
    dataVersion: toNum(v.dataVersion, DEFAULT_APP_META.dataVersion),
    createdAt: toNum(v.createdAt),
    lastBackupAt: toNum(v.lastBackupAt) || null,
    bookVersions: toObject(v.bookVersions),
    appVersion: typeof v.appVersion === 'string' ? v.appVersion : DEFAULT_APP_META.appVersion
  }
}

export function normalizeLastVolume(value) {
  const v = toObject(value)
  return {
    subject: typeof v.subject === 'string' ? v.subject : DEFAULT_LAST_VOLUME.subject,
    volume: typeof v.volume === 'string' ? v.volume : DEFAULT_LAST_VOLUME.volume,
    label: typeof v.label === 'string' ? v.label : DEFAULT_LAST_VOLUME.label,
    title: typeof v.title === 'string' ? v.title : DEFAULT_LAST_VOLUME.title,
    stars: toNum(v.stars),
    maxStars: toNum(v.maxStars)
  }
}

/**
 * 按层补齐新增字段默认值：老数据没有这些字段时补默认值，不报错、不清空已有字段。
 */
export function normalizeWeeklyClaimed(value) {
  return toArray(value).filter((v) => typeof v === 'string')
}

// 小卷/错题重练卷级汇总：只保留对象条目，按时间倒序取最近 200 条
export function normalizeExamHistory(value) {
  return toArray(value)
    .filter((item) => item && typeof item === 'object')
    .slice()
    .sort((a, b) => toNum(b.timestamp) - toNum(a.timestamp))
    .slice(0, 200)
}

// 金币商店：已购徽章 id 列表，老存档缺省为空数组
export function normalizeOwnedBadges(value) {
  return toArray(value).filter((v) => typeof v === 'string')
}

function clampInt(value, min, max, fallback) {
  const n = Math.round(toNum(value, fallback))
  return Math.min(max, Math.max(min, n))
}

export function normalizeCompanionMood(value) {
  const v = toObject(value)
  return {
    value: clampInt(v.value, 0, 100, DEFAULT_COMPANION.companionMood.value),
    date: typeof v.date === 'string' ? v.date : '',
    feeds: clampInt(v.feeds, 0, 2, 0)
  }
}

export function normalizeCompanionCards(value) {
  const v = toObject(value)
  const dup = {}
  Object.keys(toObject(v.dup)).forEach((id) => {
    dup[id] = clampInt(v.dup[id], 0, 99, 0)
  })
  // 排序保证同一组卡片无论合并顺序如何都得到相同数组，跨端深比较才能一致
  return { owned: unionList(v.owned).sort(), dup }
}

// 知识卡成套奖励记录：claimed 为单调集合，seeded 只由 false 变 true
export function normalizeCompanionCardSets(value) {
  const v = toObject(value)
  return {
    claimed: unionList(v.claimed).filter((key) => typeof key === 'string').sort(),
    seeded: v.seeded === true
  }
}

// 分层装扮槽位：只接受各自前缀，未知键与脏值清空，缺省补空串
// 头饰/眼镜/面具允许成就型条目的额外前缀；眼镜/面具保留老档案 id
const LAYER_PREFIX = {
  back: ['back-', 'b7-back-', 'cw2-back-', 'cw3-back-', 'cw4-back-', 'cw5-back-', 'cw6-back-', 'cw7-back-', 'cw8-back-'],
  hair: ['hair-'],
  face: ['face-'],
  mouth: ['mouth-'],
  beard: ['beard-'],
  glasses: ['glass-', 'face-glasses', 'ah1-glass-', 'b6-glass-'],
  mask: ['mask-', 'face-mask', 'b6-mask-', 'cw2-mask-', 'cw3-mask-', 'cw4-mask-', 'cw5-mask-', 'cw6-mask-', 'cw7-mask-', 'cw8-mask-'],
  iris: ['b6-iris-', 'cw2-iris-', 'cw3-iris-', 'cw4-iris-', 'cw5-iris-', 'cw6-iris-', 'cw7-iris-', 'cw8-iris-'],
  ear: ['ear-', 'ah1-ear-', 'cw2-ear-', 'cw3-ear-', 'cw4-ear-', 'cw5-ear-', 'cw6-ear-', 'cw7-ear-', 'cw8-ear-'],
  top: ['top-', 'b7-coat-'],
  bottom: ['bot-', 'b7-bottom-'],
  shoes: ['shoe-', 'b7-shoe-'],
  gloves: ['glove-'],
  headwear: ['hat-', 'headband-', 'headset-', 'helm-', 'crown-', 'ah1-hat-', 'b6-hat-', 'cw2-hat-', 'cw3-hat-', 'cw4-hat-', 'cw5-hat-', 'cw6-hat-', 'cw7-hat-', 'cw8-hat-'],
  hairClip: ['cw2-clip-', 'cw3-clip-', 'cw4-clip-', 'cw5-clip-', 'cw6-clip-', 'cw7-clip-', 'cw8-clip-', 'ah1-clip-'],
  tool: ['b7-tool-', 'b6-tool-', 'cw2-tool-', 'cw3-tool-', 'cw4-tool-', 'cw5-tool-', 'cw6-tool-', 'cw7-tool-', 'cw8-tool-'],
  bg: ['bg-'],
  hairColor: ['hc-']
}

export function normalizeCompanionLayers(value) {
  const v = toObject(value)
  const out = {}
  // 槽位以正式目录 WARDROBE_SLOTS 为准（含五学科新增的 tool/badge）。
  // 老分层件继续走前缀白名单；五学科 ID 共用学科前缀跨多个槽
  // （如 history- 同时是帽/镜/衣/背/手持/徽章/背景），不能再靠前缀判槽，
  // 改为以正式注册表的 slot 归属做精确校验。
  WARDROBE_SLOTS.forEach((key) => {
    const id = typeof v[key] === 'string' ? v[key] : ''
    if (!id) {
      out[key] = ''
      return
    }
    const prefixes = LAYER_PREFIX[key] || []
    const item = itemById(id)
    const exactSlotValid = Boolean(item && item.slot === key)
    out[key] = exactSlotValid || prefixes.some((prefix) => id.startsWith(prefix)) ? id : ''
  })
  // 老档案：脸饰槽里的眼镜/口罩迁到独立槽位，一次性且幂等，不写版本号
  if (out.face === 'face-glasses') {
    if (!out.glasses) out.glasses = 'face-glasses'
    out.face = ''
  }
  if (out.face === 'face-mask') {
    if (!out.mask) out.mask = 'face-mask'
    out.face = ''
  }
  return out
}

// 旧版空装扮在渲染层整包套用学科主题，老档可能把「默认赠送装备」写进了 layers。
// 迁移只处理整包命中同一学科套装（≥5 槽）且大多数件从未购买的情况：
// 清空这些槽位，不动 owned（库存、已购与成就件全部保留）。
const THEME_PRESET_SLOTS = ['headwear', 'glasses', 'top', 'back', 'tool', 'badge']
// 2.1.6：旧版曾把历史主题的金币件整套写进 owned（对应 catalog.ownedByDefault('history')），
// 玩家从未购买却默认穿着绿色 history 全套。只清这些默认穿戴层，不动 owned，避免误删付费件；
// 若已持有历史成就徽章（history-badge）则视为活跃/已购存档，不参与清理。
const LEGACY_HISTORY_THEME = THEMES.find((theme) => theme.id === 'history') || null
const LEGACY_HISTORY_PAID_IDS = LEGACY_HISTORY_THEME
  ? LEGACY_HISTORY_THEME.items.filter((item) => item.price > 0).map((item) => item.id)
  : []
function clearLegacyHistoryAutoGrant(layers, owned) {
  if (!LEGACY_HISTORY_PAID_IDS.length) return
  if (!LEGACY_HISTORY_PAID_IDS.every((id) => owned.includes(id))) return
  if (owned.includes('history-badge')) return
  const historyIds = new Set(LEGACY_HISTORY_THEME.items.map((item) => item.id))
  Object.keys(layers).forEach((slot) => {
    if (historyIds.has(layers[slot])) layers[slot] = ''
  })
}
function clearDefaultThemePreset(layers, owned) {
  for (const theme of THEMES) {
    const preset = {}
    theme.items.forEach((item) => { preset[item.slot] = item.id })
    const matched = THEME_PRESET_SLOTS.filter((slot) => preset[slot] && layers[slot] === preset[slot])
    if (matched.length < 5) continue
    const free = matched.filter((slot) => !owned.includes(layers[slot]))
    if (free.length < 4) continue
    free.forEach((slot) => { layers[slot] = '' })
  }
}

export function normalizeCompanionOutfits(value) {
  const v = toObject(value)
  let wearing = typeof v.wearing === 'string' ? v.wearing : ''
  let wearingCharacter = typeof v.wearingCharacter === 'string' ? v.wearingCharacter : ''
  // 老存档兼容：旧版角色与装扮共用一个 wearing，char-* 迁到角色槽
  if (wearing.startsWith('char-')) {
    if (!wearingCharacter) wearingCharacter = wearing
    wearing = ''
  }
  if (!wearingCharacter.startsWith('char-')) wearingCharacter = ''
  // 整套已下架：不再保留任何 wearing 整套记录
  wearing = ''
  const owned = unionList(v.owned).sort()
  // 佩戴角色必须是已拥有：脏档/改档不能凭空拿到角色被动加成
  if (wearingCharacter && !owned.includes(wearingCharacter)) wearingCharacter = ''
  // 退款账本只认固定 4 套与固定金额，未知 id/金额一律丢弃
  const refundsSrc = toObject(v.outfitRefunds)
  const outfitRefunds = {}
  Object.keys(LEGACY_OUTFIT_REFUNDS).forEach((id) => {
    if (refundsSrc[id]) outfitRefunds[id] = LEGACY_OUTFIT_REFUNDS[id]
  })
  // 旧件下架退款账本：只认旧件目录 id，金额由目录口径归一（金币件原标价 / 免费成就 0）
  const legacyItemRefunds = normalizeLegacyWardrobeRefundLedger(v.legacyItemRefunds)
  const layers = normalizeCompanionLayers(v.layers)
  // 默认赠送装备迁移：整包学科套装且从未购买时清空，库存与已购件不动
  clearDefaultThemePreset(layers, owned)
  // 旧版历史全套默认拥有遗留：清默认穿戴层，库存保留
  clearLegacyHistoryAutoGrant(layers, owned)
  // 只保留已购件或成就件：旧版整套预设曾把未购单品直接写进 layers，
  // 等于绕过单件购买就能长期穿戴；读档/云合并时统一清掉，已合法购买的件不受影响。
  Object.keys(layers).forEach((key) => {
    const id = layers[key]
    if (!id) return
    const item = itemById(id)
    // 旧成就件（徽章）与套装解锁件（学科背景）同属「非金币拥有」的合法目录件；
    // 星芽成就饰品必须已按账本发放入 owned，审核锁定件未批准时连脏档层也清掉。
    const nonCoinAllowed = item && (
      item.suitUnlock
      || (item.achievement && !item.achievementPending && !item.contentHold && !item.achievementRewardOnly)
    )
    if (!owned.includes(id) && !nonCoinAllowed) layers[key] = ''
  })
  // 历史冲突组合（面罩+眼镜、全脸面具+嘴胡）在读取时就清掉，
  // 让存储与界面一致，而不是只在渲染层隐藏。
  Object.assign(layers, resolveFace(layers))
  return {
    owned: owned.filter((id) => !outfitRefunds[id]),
    wearing,
    wearingCharacter,
    // 返还标记只认显式 true，老存档缺省 false
    illustrationRefunded: v.illustrationRefunded === true,
    outfitRefunds,
    legacyItemRefunds,
    layers
  }
}

export function normalizeCompanionExpedition(value) {
  const v = toObject(value)
  let last = null
  if (isPlainObject(v.last)) {
    last = {
      id: typeof v.last.id === 'string' ? v.last.id : '',
      result: typeof v.last.result === 'string' ? v.last.result : '',
      rarity: typeof v.last.rarity === 'string' ? v.last.rarity : '',
      fragments: clampInt(v.last.fragments, 0, 99, 0),
      exp: clampInt(v.last.exp, 0, 99, 0),
      // 重复件的专属残片：归一化必须保留，否则「上次出游」摘要只剩通用残片
      exclusiveId: typeof v.last.exclusiveId === 'string' ? v.last.exclusiveId : '',
      exclusive: clampInt(v.last.exclusive, 0, 99, 0),
      // 老存档字段保留，不再展示，避免旧记录被 read 时丢字段
      coins: clampInt(v.last.coins, 0, 999, 0),
      mood: clampInt(v.last.mood, 0, 100, 0)
    }
  }
  return {
    date: typeof v.date === 'string' ? v.date : '',
    // 出游上限 3 次（免费 1 + 付费 2），等级不再加次数
    freeUsed: clampInt(v.freeUsed, 0, 1, 0),
    paidUsed: clampInt(v.paidUsed, 0, 2, 0),
    seq: clampInt(v.seq, 0, 9999, 0),
    last,
    // 新增两字段：老存档缺省为 “未定向” 与 0 计数，不影响既有合并语义
    targetGroup: typeof v.targetGroup === 'string' ? v.targetGroup : '',
    pity: clampInt(v.pity, 0, 3, 0)
  }
}

export function normalizeCompanionPassive(value) {
  const v = toObject(value)
  return {
    unlocked: v.unlocked === true,
    badgeId: 'combo_master',
    unlockedDate: typeof v.unlockedDate === 'string' ? v.unlockedDate : ''
  }
}

// 伙伴经验日帽：只记当天日期与已获得经验；老存档缺省为未开始
export function normalizeCompanionExpDaily(value) {
  const v = toObject(value)
  return {
    date: typeof v.date === 'string' ? v.date : '',
    gained: clampInt(v.gained, 0, 9999, 0)
  }
}

// 旅途收藏：owned 白名单 + 排序，老存档缺省按空初始化
export function normalizeCompanionCollection(value) {
  return normalizeCollection(value)
}

// 知识卡复习记录：白名单过滤 + 夹紧 + 按最近阅读保留 CARD_REVIEW_LIMIT（= 图鉴总数）条
export function normalizeCardReview(value) {
  const src = toObject(value)
  const out = {}
  for (const id of Object.keys(src)) {
    const cardId = canonicalCardId(id)
    if (!CARD_ID_SET.has(cardId)) continue
    const item = toObject(src[id])
    const views = clampInt(item.views, 0, 999, 0)
    const lastAt = Math.max(0, toNum(item.lastAt, 0))
    if (!views && !lastAt) continue
    const prev = out[cardId]
    out[cardId] = {
      views: prev ? Math.max(prev.views, views) : views,
      lastAt: prev ? Math.max(prev.lastAt, lastAt) : lastAt
    }
  }
  const trimmed = Object.entries(out)
    .sort((a, b) => b[1].lastAt - a[1].lastAt)
    .slice(0, CARD_REVIEW_LIMIT)
  return Object.fromEntries(trimmed)
}

/**
 * 卡面笔记：{ [cardId]: { [blockId]: { text, at } } }
 * 只留白名单卡与合法块；空 text 是删除墓碑，用于跨端覆盖，不在这里丢弃。
 * 超出上限按 at 保留最近 500 条（含墓碑），保证两端裁剪结果一致。
 */
export function normalizeCardNotes(value) {
  const src = toObject(value)
  const rows = []
  Object.keys(src).forEach((rawCardId) => {
    const cardId = canonicalCardId(rawCardId)
    if (!CARD_ID_SET.has(cardId)) return
    const blocks = toObject(src[rawCardId])
    Object.keys(blocks).forEach((blockId) => {
      if (!isNoteBlock(blockId)) return
      const item = toObject(blocks[blockId])
      const text = clampNoteText(item.text)
      const at = Math.max(0, toNum(item.at, 0))
      if (!text && !at) return
      rows.push({ cardId, blockId, text, at })
    })
  })
  rows.sort((a, b) => b.at - a.at || (a.cardId < b.cardId ? -1 : a.cardId > b.cardId ? 1 : 0))
  const out = {}
  rows.slice(0, NOTE_LIMIT).forEach((row) => {
    if (!out[row.cardId]) out[row.cardId] = {}
    // 旧卡 id 合并到新 id 后同一块可能出现两条，保留较新的那条（rows 已按 at 降序）
    if (!out[row.cardId][row.blockId]) out[row.cardId][row.blockId] = { text: row.text, at: row.at }
  })
  return out
}

function emptyDailyPlan(date) {
  return { date, review: false, level: false, card: false, credited: false, updatedAt: 0 }
}

/**
 * 每日计划：单日一条，只认本地日期键与三个布尔。
 * 跨端同一天取并集（今天做了就是做了），不同天取较晚一天。
 */
export function normalizeDailyPlan(value) {
  const src = toObject(value)
  const date = typeof src.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(src.date) ? src.date : ''
  if (!date) return emptyDailyPlan('')
  return {
    date,
    review: !!src.review,
    level: !!src.level,
    card: !!src.card,
    credited: !!src.credited,
    updatedAt: Math.max(0, toNum(src.updatedAt, 0))
  }
}

function mergeDailyPlan(base, local, remote) {
  const list = [base, local, remote].map(normalizeDailyPlan).filter((item) => item.date)
  if (!list.length) return emptyDailyPlan('')
  const latest = list.reduce((max, item) => (item.date > max ? item.date : max), '')
  const out = emptyDailyPlan(latest)
  list.forEach((item) => {
    if (item.date !== latest) return
    out.review = out.review || item.review
    out.level = out.level || item.level
    out.card = out.card || item.card
    out.credited = out.credited || item.credited
    out.updatedAt = Math.max(out.updatedAt, item.updatedAt)
  })
  return out
}

export function normalizeLayerPayload(layer, payload) {
  const data = toObject(payload)
  if (layer === 'game') {
    data.sprintBest = normalizeSprintBest(data.sprintBest)
    data.sprintBestByVolume = normalizeSprintBestByVolume(data.sprintBestByVolume)
    data.sprintCoinDate = normalizeSprintCoinDate(data.sprintCoinDate)
    // 成就奖励账本：跨端按并集合并，同一成就只发一次
    data.achievementRewardPaid = unionList(data.achievementRewardPaid)
      .filter(v => typeof v === 'string')
      .sort()
    // 星芽成就饰品发放账本（achievementId:itemId）：同账本按并集合并，重复端不重发
    data.achievementItemRewardPaid = unionList(data.achievementItemRewardPaid)
      .filter(v => typeof v === 'string' && v.includes(':'))
      .sort()
    // 间隔重复队列：老存档补空队列，非法条目在归一化时丢弃
    data.reviewQueue = normalizeReviewQueue(data.reviewQueue)
    data.examHistory = normalizeExamHistory(data.examHistory)
    data.weeklyKey = typeof data.weeklyKey === 'string' ? data.weeklyKey : ''
    data.weeklyClaimed = normalizeWeeklyClaimed(data.weeklyClaimed)
    // 按日首通统计：清洗坏键/负数，保留 30 天滚动窗口
    data.dailyStats = normalizeDailyStats(data.dailyStats)
    // 落盘/云端归一：晚于当前周的周键夹回当前周；已领取记录保留（水印只前进不后退），
    // 回拨后展示当前周进度但额度仍被已领占用
    const normalizedWeekKey = getLocalWeekKey()
    if (data.weeklyKey && normalizedWeekKey && data.weeklyKey > normalizedWeekKey) {
      data.weeklyKey = normalizedWeekKey
    }
    // 已读事件：老存档补空数组，排序保证跨端合并后深比较一致
    data.readEvents = unionList(data.readEvents).filter(v => typeof v === 'string').sort()
  }
  if (layer === 'study') {
    data.dailyQuiz = normalizeDailyQuiz(data.dailyQuiz)
    data.storyCloses = normalizeStoryCloses(data.storyCloses)
  }
  if (layer === 'settings') {
    data.meta = normalizeAppMeta(data.meta)
  }
  if (layer === 'user') {
    data.lastVolume = normalizeLastVolume(data.lastVolume)
    data.ownedBadges = normalizeOwnedBadges(data.ownedBadges)
    data.activeBadge = typeof data.activeBadge === 'string' ? data.activeBadge : ''
    data.activeCardTitle = typeof data.activeCardTitle === 'string' ? data.activeCardTitle : ''
    data.activeLevelTitle = typeof data.activeLevelTitle === 'string' ? data.activeLevelTitle : ''
    data.ownedShopItems = Array.isArray(data.ownedShopItems) ? data.ownedShopItems.filter((v) => typeof v === 'string') : []
    data.activeThemeSkin = typeof data.activeThemeSkin === 'string' ? data.activeThemeSkin : ''
    data.companionMood = normalizeCompanionMood(data.companionMood)
    data.companionLevel = clampInt(data.companionLevel, 1, COMPANION_MAX_LEVEL, DEFAULT_COMPANION.companionLevel)
    data.companionExp = Math.max(0, toNum(data.companionExp, 0))
    data.companionExpDaily = normalizeCompanionExpDaily(data.companionExpDaily)
    data.companionCards = normalizeCompanionCards(data.companionCards)
    data.companionCardSets = normalizeCompanionCardSets(data.companionCardSets)
    data.companionOutfits = normalizeCompanionOutfits(data.companionOutfits)
    data.companionExpedition = normalizeCompanionExpedition(data.companionExpedition)
    data.companionCollection = normalizeCompanionCollection(data.companionCollection)
    data.companionPassive = normalizeCompanionPassive(data.companionPassive)
    data.cardReview = normalizeCardReview(data.cardReview)
    data.cardNotes = normalizeCardNotes(data.cardNotes)
    data.dailyPlan = normalizeDailyPlan(data.dailyPlan)
    // 旧服装配饰下架：任何进入存储/云端的 user 载荷都在这里一次性结清旧件退款并清掉旧件；
    // 账本按 item id 去重，重复归一化/合并不会二次加币。
    const legacy = applyLegacyWardrobeRefund(data)
    if (legacy.changed) {
      data.coins = Math.max(0, toNum(data.coins, 0) + legacy.refunded)
      data.companionOutfits = normalizeCompanionOutfits({
        ...data.companionOutfits,
        ...legacy.outfitsPatch
      })
    }
  }
  return data
}

// ==================== 字段级合并 ====================

function mergeLevelProgress(base, local, remote) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const lastPlayed = maxNum(b.lastPlayed, l.lastPlayed, r.lastPlayed)
  const latest = toNum(l.lastPlayed) >= toNum(r.lastPlayed) ? l : r
  return {
    ...b,
    ...r,
    ...l,
    stars: maxNum(b.stars, l.stars, r.stars),
    bestScore: maxNum(b.bestScore, l.bestScore, r.bestScore),
    score: maxNum(b.score, l.score, r.score),
    correctCount: maxNum(b.correctCount, l.correctCount, r.correctCount),
    maxCombo: maxNum(b.maxCombo, l.maxCombo, r.maxCombo),
    completed: !!(b.completed || l.completed || r.completed),
    completedAt: pickEarlierDate(b.completedAt, l.completedAt, r.completedAt),
    lastPlayed,
    // 续答位置跟随最近一次游玩的一端
    currentIndex: latest.currentIndex !== undefined ? latest.currentIndex : (l.currentIndex !== undefined ? l.currentIndex : r.currentIndex)
  }
}

function mergeQuestionStat(base, local, remote) {
  const hasBase = !!base
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const newer = toNum(l.lastAnswered) >= toNum(r.lastAnswered) ? l : r
  const lesson = newer.lesson || l.lesson || r.lesson || b.lesson || ''
  const stat = {
    // base 缺该题键 = 两端都是首答，应相加；有 base 时按两端增量相加
    count: hasBase ? counter(b.count, l.count, r.count) : toNum(l.count) + toNum(r.count),
    correct: hasBase ? counter(b.correct, l.correct, r.correct) : toNum(l.correct) + toNum(r.correct),
    lastAnswered: maxNum(b.lastAnswered, l.lastAnswered, r.lastAnswered)
  }
  if (lesson) stat.lesson = lesson
  return stat
}

function mergeExamRecord(base, local, remote) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const newer = toNum(l.timestamp) >= toNum(r.timestamp) ? l : r
  return { ...b, ...r, ...newer }
}

function mergeAnswerRecord(base, local, remote) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const newer = toNum(l.timestamp) >= toNum(r.timestamp) ? l : r
  return { ...b, ...r, ...newer }
}

function mergeWrongQuestion(base, local, remote) {
  const hasBase = !!base
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const newer = toNum(l.lastWrongTime) >= toNum(r.lastWrongTime) ? l : r
  return {
    ...b,
    ...r,
    ...newer,
    // base 缺该题 = 两端各错 1 次，应相加；有 base 时按两端增量相加
    wrongCount: hasBase ? counter(b.wrongCount, l.wrongCount, r.wrongCount) : toNum(l.wrongCount) + toNum(r.wrongCount),
    lastWrongTime: maxNum(b.lastWrongTime, l.lastWrongTime, r.lastWrongTime),
    lastCorrectTime: maxNum(b.lastCorrectTime, l.lastCorrectTime, r.lastCorrectTime)
  }
}

function mergeBookStudyRecord(base, local, remote) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const newer = toNum(l.lastReviewDate) >= toNum(r.lastReviewDate) ? l : r
  return {
    ...b,
    ...r,
    ...newer,
    reviewCount: counter(b.reviewCount, l.reviewCount, r.reviewCount),
    correctCount: counter(b.correctCount, l.correctCount, r.correctCount),
    wrongCount: counter(b.wrongCount, l.wrongCount, r.wrongCount)
  }
}

function mergeMistakeRecord(base, local, remote) {
  const l = toObject(local)
  const r = toObject(remote)
  return toNum(l.timestamp) >= toNum(r.timestamp) ? { ...l } : { ...r }
}

function mergeBookPlan(base, local, remote) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const todayDate = pickLaterDate(b.todayDate, l.todayDate, r.todayDate)
  const latest = toNum(l.updatedAt) >= toNum(r.updatedAt) ? l : r
  return {
    ...b,
    ...r,
    ...l,
    learnedWords: counter(b.learnedWords, l.learnedWords, r.learnedWords),
    todayDate,
    // 当日计数跨天没有可比性，同一天取较大值
    todayNewCompleted: maxNum(l.todayNewCompleted, r.todayNewCompleted),
    todayReviewCompleted: maxNum(l.todayReviewCompleted, r.todayReviewCompleted),
    todayCompleted: maxNum(l.todayCompleted, r.todayCompleted),
    todayNewPoints: unionList(b.todayNewPoints, l.todayNewPoints, r.todayNewPoints),
    updatedAt: maxNum(b.updatedAt, l.updatedAt, r.updatedAt),
    contentVersion: latest.contentVersion || l.contentVersion || r.contentVersion || b.contentVersion
  }
}

function mergeSession(base, local, remote) {
  const l = toObject(local)
  const r = toObject(remote)
  return toNum(l.timestamp || l.updatedAt) >= toNum(r.timestamp || r.updatedAt) ? { ...l } : { ...r }
}

/**
 * 本局答题记录（answers）：单局快照，不做跨端并集。
 * 并集会改变本局签名（首条作答时间 + 题量），让同一次结算被当成两次；
 * 旧档写空数组时也不能直接盖掉云端尚未结算的那一局，按「另一端自 base 起没变」才认这次清空。
 */
function mergeRunAnswers(base, local, remote) {
  const b = toArray(base)
  const l = toArray(local)
  const r = toArray(remote)
  if (!l.length && !r.length) return []
  if (!l.length) return (b.length && deepEqual(r, b)) ? [] : r.slice()
  if (!r.length) return (b.length && deepEqual(l, b)) ? [] : l.slice()
  const stamp = (list) => {
    const last = list[list.length - 1]
    return toNum(last && last.timestamp)
  }
  return stamp(l) >= stamp(r) ? l.slice() : r.slice()
}

/**
 * 上次关卡结算档位（lastLevelReward）：同一局按 id 合并，settled 取并集；
 * 空对象不覆盖云端未结算档位，避免合并重载后首通/升星被重复发放。
 */
function mergeLastLevelReward(base, local, remote) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const lId = typeof l.id === 'string' ? l.id : ''
  const rId = typeof r.id === 'string' ? r.id : ''
  if (!lId && !rId) return {}
  if (!lId) return (typeof b.id === 'string' && b.id && deepEqual(r, b)) ? {} : { ...r }
  if (!rId) return (typeof b.id === 'string' && b.id && deepEqual(l, b)) ? {} : { ...l }
  if (lId !== rId) return toNum(l.at) >= toNum(r.at) ? { ...l } : { ...r }
  return {
    ...l,
    ...r,
    // 同一局：任一端确认过入账就算已结算，中途已发金额取较大值
    settled: !!(l.settled || r.settled),
    paidExp: maxNum(l.paidExp, r.paidExp),
    paidCoins: maxNum(l.paidCoins, r.paidCoins)
  }
}

/**
 * 升星奖励水位：单调布尔集合，缺失表示「还没发过」而不是「删除」。
 * 不能走 mergeObjectMap 的删除短路，否则一端缺键就把另一端的水位抹掉，该关升星会再发一次全额。
 */
function mergeStarBonusMap(base, local, remote) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])
  const out = {}
  keys.forEach((key) => {
    if (b[key] || l[key] || r[key]) out[key] = true
  })
  return out
}

function mergeSprintBest(base, local, remote) {
  const b = normalizeSprintBest(base)
  const l = normalizeSprintBest(local)
  const r = normalizeSprintBest(remote)
  return {
    bestCorrect: maxNum(b.bestCorrect, l.bestCorrect, r.bestCorrect),
    bestCombo: maxNum(b.bestCombo, l.bestCombo, r.bestCombo),
    bestTime: minPositive(b.bestTime, l.bestTime, r.bestTime)
  }
}

/**
 * 同日两台设备的每日一题状态择一，避免题号并集变成 11–20 题。
 * 优先级：题号完整(10 题) > 已完成 > 已答题数 > 答对数 > 本地。
 */
function pickDailySide(localSide, remoteSide) {
  const l = localSide
  const r = remoteSide
  const lComplete = l.questionIds.length === 10
  const rComplete = r.questionIds.length === 10
  if (lComplete !== rComplete) return lComplete ? l : r
  if (l.completed !== r.completed) return l.completed ? l : r
  if (l.answeredCount !== r.answeredCount) return l.answeredCount > r.answeredCount ? l : r
  if (l.correctCount !== r.correctCount) return l.correctCount > r.correctCount ? l : r
  return l
}

function mergeDailyQuiz(base, local, remote) {
  const b = normalizeDailyQuiz(base)
  const l = normalizeDailyQuiz(local)
  const r = normalizeDailyQuiz(remote)
  const latestDate = pickLaterDate(b.date, l.date, r.date)
  const cumulative = {
    lastCompletedDate: pickLaterDate(b.lastCompletedDate, l.lastCompletedDate, r.lastCompletedDate),
    streakDays: maxNum(b.streakDays, l.streakDays, r.streakDays),
    longestStreak: maxNum(b.longestStreak, l.longestStreak, r.longestStreak),
    completedDays: maxNum(b.completedDays, l.completedDays, r.completedDays)
  }
  if (!latestDate) {
    return { ...DEFAULT_DAILY_QUIZ, ...cumulative }
  }
  // 只合并「最新一天」的做题状态；早于该日期的当天状态已过期，不参与
  const sameDay = [l, r].filter((v) => v.date === latestDate)
  if (sameDay.length === 1) {
    const only = sameDay[0]
    return {
      date: latestDate,
      questionIds: only.questionIds.slice(0, 10),
      answeredCount: only.answeredCount,
      correctCount: only.correctCount,
      completed: only.completed,
      scopeKey: only.scopeKey || '',
      ...cumulative
    }
  }
  const chosen = pickDailySide(sameDay[0], sameDay[1])
  const other = chosen === sameDay[0] ? sameDay[1] : sameDay[0]
  // 同一天两端都答过：已答/答对取较大值，任一端完成即算完成，避免续答进度被较小一端覆盖
  const answeredCount = Math.max(sameDay[0].answeredCount, sameDay[1].answeredCount)
  return {
    date: latestDate,
    questionIds: chosen.questionIds.slice(0, 10),
    answeredCount,
    correctCount: Math.min(Math.max(sameDay[0].correctCount, sameDay[1].correctCount), answeredCount),
    completed: sameDay[0].completed || sameDay[1].completed,
    scopeKey: chosen.scopeKey || other.scopeKey || '',
    ...cumulative
  }
}

function mergeAppMeta(base, local, remote) {
  const b = normalizeAppMeta(base)
  const l = normalizeAppMeta(local)
  const r = normalizeAppMeta(remote)
  return {
    dataVersion: Math.max(b.dataVersion, l.dataVersion, r.dataVersion),
    createdAt: pickEarlierDate(
      b.createdAt ? String(b.createdAt) : null,
      l.createdAt ? String(l.createdAt) : null,
      r.createdAt ? String(r.createdAt) : null
    ) ? Number(pickEarlierDate(
      b.createdAt ? String(b.createdAt) : null,
      l.createdAt ? String(l.createdAt) : null,
      r.createdAt ? String(r.createdAt) : null
    )) : 0,
    lastBackupAt: maxNum(b.lastBackupAt, l.lastBackupAt, r.lastBackupAt) || null,
    bookVersions: { ...b.bookVersions, ...r.bookVersions, ...l.bookVersions },
    appVersion: pickChanged(b.appVersion, l.appVersion, r.appVersion)
  }
}

function mergeLastVolume(base, local, remote) {
  const b = normalizeLastVolume(base)
  const l = normalizeLastVolume(local)
  const r = normalizeLastVolume(remote)
  const winner = l.stars >= r.stars ? l : r
  return {
    subject: winner.subject || b.subject,
    volume: winner.volume || b.volume,
    label: winner.label || b.label,
    title: winner.title || b.title,
    stars: maxNum(b.stars, l.stars, r.stars),
    maxStars: maxNum(b.maxStars, l.maxStars, r.maxStars)
  }
}

// ==================== 分层合并入口 ====================

const SETTINGS_KEYS = [
  'questionCount', 'difficulty', 'questionType', 'useAdaptive',
  'dailyNewWords', 'dailyReviewWords', 'autoPlayAudio',
  'theme', 'fontSize', 'showAnimation', 'reminderEnabled', 'reminderTime',
  // 音量两项漏在白名单外，跨端永远同步不到
  'sfxVolume', 'bgmVolume'
]

function localTodayKey() {
  return getLocalDateKey()
}

function clampToLocalToday(dateStr) {
  if (typeof dateStr !== 'string' || !dateStr) return ''
  const today = localTodayKey()
  return dateStr > today ? today : dateStr
}

function mergeCompanionMood(base, local, remote) {
  const b = normalizeCompanionMood(base)
  const l = normalizeCompanionMood(local)
  const r = normalizeCompanionMood(remote)
  const date = pickLaterDate(b.date, l.date, r.date) || ''
  // 只认胜出日期的候选：前一天剩下的 feeds 不能乘着 base 的新日期带进今天
  const sameDate = [l, r, b].filter((v) => v.date === date)
  const pick = sameDate[0] || b
  return {
    ...pick,
    value: maxNum(b.value, l.value, r.value),
    feeds: sameDate.reduce((max, v) => Math.max(max, v.feeds), 0),
    date
  }
}

function mergeCompanionCards(base, local, remote) {
  const b = normalizeCompanionCards(base)
  const l = normalizeCompanionCards(local)
  const r = normalizeCompanionCards(remote)
  const keys = new Set([...Object.keys(b.dup), ...Object.keys(l.dup), ...Object.keys(r.dup)])
  const dup = {}
  keys.forEach((id) => {
    dup[id] = Math.min(99, counter(b.dup[id] || 0, l.dup[id] || 0, r.dup[id] || 0))
  })
  return {
    owned: unionList(b.owned, l.owned, r.owned).sort(),
    dup
  }
}

/**
 * 成套记录三方合并：claimed 取并集，seeded 任一为 true 即 true。
 * 任一端尚未 seed（老存档首次同步）时，按合并后的 owned 反推已集齐组并直接标为已领。
 */
function mergeCompanionCardSets(base, local, remote, mergedOwned) {
  const b = normalizeCompanionCardSets(base)
  const l = normalizeCompanionCardSets(local)
  const r = normalizeCompanionCardSets(remote)
  const allSeeded = b.seeded && l.seeded && r.seeded
  let claimed = unionList(b.claimed, l.claimed, r.claimed)
  if (!allSeeded) {
    claimed = unionList(claimed, listCompletedCardGroups(mergedOwned))
  }
  return {
    claimed: claimed.filter((key) => typeof key === 'string').sort(),
    seeded: allSeeded || b.seeded || l.seeded || r.seeded || claimed.length > 0
  }
}

function pickStableString(base, local, remote) {
  const b = String(base || '')
  const l = String(local || '')
  const r = String(remote || '')
  if (l === r) return l
  if (l === b) return r
  if (r === b) return l
  return l < r ? l : r
}

function pickCharacterSlot(local, remote) {
  const l = String(local || '')
  const r = String(remote || '')
  if (l === r) return l
  if (!l) return r
  if (!r) return l
  // 两端都有且不同：保留本端，避免远端随机覆盖
  return l
}

function mergeCompanionOutfits(base, local, remote) {
  const b = normalizeCompanionOutfits(base)
  const l = normalizeCompanionOutfits(local)
  const r = normalizeCompanionOutfits(remote)
  const layers = {}
  Object.keys(LAYER_PREFIX).forEach((key) => {
    layers[key] = pickStableString(b.layers[key], l.layers[key], r.layers[key])
  })
  const outfitRefunds = {}
  Object.keys(LEGACY_OUTFIT_REFUNDS).forEach((id) => {
    if (b.outfitRefunds[id] || l.outfitRefunds[id] || r.outfitRefunds[id]) {
      outfitRefunds[id] = LEGACY_OUTFIT_REFUNDS[id]
    }
  })
  // 旧件退款账本按 item id 并集去重，不覆盖其它进度
  const legacyItemRefunds = {}
  const legacyIds = new Set([
    ...Object.keys(b.legacyItemRefunds || {}),
    ...Object.keys(l.legacyItemRefunds || {}),
    ...Object.keys(r.legacyItemRefunds || {})
  ])
  legacyIds.forEach((id) => {
    const normalized = normalizeLegacyWardrobeRefundLedger({ [id]: 1 })[id]
    if (normalized !== undefined) legacyItemRefunds[id] = legacyWardrobeRefundAmount(id)
  })
  return {
    owned: unionList(b.owned, l.owned, r.owned).sort(),
    // 整套已下架：不再保留 wearing
    wearing: '',
    wearingCharacter: pickCharacterSlot(l.wearingCharacter, r.wearingCharacter),
    // 一次性返还标记：任一端已返还即视为已返还，避免多端重复补币
    illustrationRefunded: b.illustrationRefunded || l.illustrationRefunded || r.illustrationRefunded,
    outfitRefunds,
    legacyItemRefunds,
    layers
  }
}

function refundSum(outfits) {
  const o = toObject(outfits)
  const refunds = toObject(o.outfitRefunds)
  const outfitTotal = Object.keys(LEGACY_OUTFIT_REFUNDS).reduce(
    (sum, id) => sum + (refunds[id] ? LEGACY_OUTFIT_REFUNDS[id] : 0),
    0
  )
  return outfitTotal + legacyWardrobeRefundSum(o.legacyItemRefunds)
}

/**
 * 整套退款去重：coins 已按 counter 合并，这里扣掉两端重复入账的退款额。
 * base 存在：重复额 = 本地退款 + 远端退款 − 并集退款 − base退款；
 * base 缺失：counter 退化为取大，补上并集比单端多出的部分。
 */
function correctRefundCoins(coins, base, local, remote, mergedOutfits) {
  // 与 counter 同口径：base 有 coins 才走「相加」，否则退化为「取大」
  const hasBase = toObject(base).coins !== undefined
  const lSum = refundSum(toObject(local).companionOutfits)
  const rSum = refundSum(toObject(remote).companionOutfits)
  const bSum = refundSum(toObject(base).companionOutfits)
  const uSum = refundSum(mergedOutfits)
  if (!hasBase) return Math.max(0, toNum(coins) + uSum - Math.max(lSum, rSum))
  const correction = lSum + rSum - uSum - bSum
  if (!correction) return coins
  return Math.max(0, toNum(coins) - correction)
}

function mergeCompanionExpDaily(base, local, remote) {
  const b = normalizeCompanionExpDaily(base)
  const l = normalizeCompanionExpDaily(local)
  const r = normalizeCompanionExpDaily(remote)
  const date = pickLaterDate(b.date, l.date, r.date) || ''
  const candidates = [l, r, b].filter((v) => v.date === date)
  const gained = candidates.reduce((max, v) => Math.max(max, v.gained), 0)
  return { date, gained }
}

function mergeCompanionExpedition(base, local, remote) {
  const b = normalizeCompanionExpedition(base)
  const l = normalizeCompanionExpedition(local)
  const r = normalizeCompanionExpedition(remote)
  const date = pickLaterDate(b.date, l.date, r.date) || ''
  // 日计数、last 只认胜出日期的候选；seq 是累计出游次数，可跨日期取大
  const sameDate = [l, r, b].filter((v) => v.date === date)
  const pick = sameDate[0] || b
  const lastCandidates = sameDate.filter((v) => v.last)
  const last = lastCandidates.length
    ? lastCandidates.reduce((best, v) => (v.seq > best.seq ? v : best)).last
    : null
  return {
    ...pick,
    freeUsed: sameDate.reduce((max, v) => Math.max(max, v.freeUsed), 0),
    paidUsed: sameDate.reduce((max, v) => Math.max(max, v.paidUsed), 0),
    // 累计出游次数取两端（含 base）最大值：base 滞后时 l+r-base 会把
    // 「同一批出游被两边各算一次」当成两份真实增量而虚增，宁可少算也不虚增
    seq: Math.max(toNum(b.seq), toNum(l.seq), toNum(r.seq)),
    // 保底计数是单调进度：展开时被本地优先的 pick 带走会让对端旧值把它回退
    pity: maxNum(b.pity, l.pity, r.pity),
    // 定向目标跟随最后改动的一端，而不是固定取本地
    targetGroup: pickChanged(b.targetGroup, l.targetGroup, r.targetGroup) || '',
    last
  }
}

// 旅途收藏：owned 并集、通用/专属残片差值相加、同日 newCount 取大、保底取大
function mergeCompanionCollection(base, local, remote) {
  return mergeCollection(base, local, remote)
}

function mergeCompanionPassive(base, local, remote) {
  const b = normalizeCompanionPassive(base)
  const l = normalizeCompanionPassive(local)
  const r = normalizeCompanionPassive(remote)
  return {
    unlocked: b.unlocked || l.unlocked || r.unlocked,
    badgeId: 'combo_master',
    unlockedDate: pickEarlierDate(b.unlockedDate, l.unlockedDate, r.unlockedDate) || ''
  }
}

function mergeCardReview(base, local, remote) {
  const b = normalizeCardReview(base)
  const l = normalizeCardReview(local)
  const r = normalizeCardReview(remote)
  const ids = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])
  const out = {}
  ids.forEach((id) => {
    if (!CARD_ID_SET.has(id)) return
    const bv = b[id] || {}
    const lv = l[id] || {}
    const rv = r[id] || {}
    const views = counter(bv.views, lv.views, rv.views)
    const lastAt = maxNum(bv.lastAt, lv.lastAt, rv.lastAt)
    if (!views && !lastAt) return
    out[id] = { views: clampInt(views, 0, 999, 0), lastAt }
  })
  const trimmed = Object.entries(out)
    .sort((a, b2) => b2[1].lastAt - a[1].lastAt)
    .slice(0, CARD_REVIEW_LIMIT)
  return Object.fromEntries(trimmed)
}

function pickLatestNote(...items) {
  let best = null
  items.forEach((item) => {
    if (!item) return
    if (!best) {
      best = item
      return
    }
    if (item.at > best.at) best = item
    else if (item.at === best.at && canonical(item) < canonical(best)) best = item
  })
  return best
}

/**
 * 三条笔记同一块：后写覆盖先写，绝不并成两条。
 * 墓碑（空 text）也参与比较，因此一端删除后不会被另一端旧副本复活。
 */
function mergeCardNotes(base, local, remote) {
  const b = normalizeCardNotes(base)
  const l = normalizeCardNotes(local)
  const r = normalizeCardNotes(remote)
  const cards = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])
  const out = {}
  cards.forEach((cardId) => {
    const blockIds = new Set([
      ...Object.keys(b[cardId] || {}),
      ...Object.keys(l[cardId] || {}),
      ...Object.keys(r[cardId] || {})
    ])
    blockIds.forEach((blockId) => {
      const pick = pickLatestNote(
        (b[cardId] || {})[blockId],
        (l[cardId] || {})[blockId],
        (r[cardId] || {})[blockId]
      )
      if (!pick) return
      if (!out[cardId]) out[cardId] = {}
      out[cardId][blockId] = { text: pick.text, at: pick.at }
    })
  })
  return normalizeCardNotes(out)
}

/**
 * 合并前的日计数清洗：喂养/出游都会写 companionExpDaily.date，
 * 所以「计数日键 === 自己的经验日帽日键」才说明这批次数是那天真实产生的。
 * 旧版合并曾把日期改成今天、次数留在昨天，这里先把这类陈旧计数清零，
 * 避免下面同一天取大时把昨天的次数又带回今天。
 */
function sanitizeDailyCountsForMerge(user) {
  const u = toObject(user)
  const stamp = normalizeCompanionExpDaily(u.companionExpDaily).date
  const mood = normalizeCompanionMood(u.companionMood)
  const exp = normalizeCompanionExpedition(u.companionExpedition)
  const moodValid = !!stamp && mood.date === stamp
  const expValid = !!stamp && exp.date === stamp
  return {
    ...u,
    companionMood: moodValid ? mood : { ...mood, feeds: 0 },
    companionExpedition: expValid ? exp : { ...exp, freeUsed: 0, paidUsed: 0, last: null }
  }
}

function mergeUser(base, local, remote) {
  const b = sanitizeDailyCountsForMerge(base)
  const l = sanitizeDailyCountsForMerge(local)
  const r = sanitizeDailyCountsForMerge(remote)
  const companionCards = mergeCompanionCards(b.companionCards, l.companionCards, r.companionCards)
  const companionOutfits = mergeCompanionOutfits(b.companionOutfits, l.companionOutfits, r.companionOutfits)
  return {
    ...b,
    ...r,
    ...l,
    userId: pickChanged(b.userId, l.userId, r.userId),
    nickname: pickChanged(b.nickname, l.nickname, r.nickname),
    avatar: pickChanged(b.avatar, l.avatar, r.avatar),
    ownedAvatars: unionList(b.ownedAvatars, l.ownedAvatars, r.ownedAvatars).filter((v) => typeof v === 'string'),
    createdAt: toNum(pickEarlierDate(
      b.createdAt ? String(b.createdAt) : null,
      l.createdAt ? String(l.createdAt) : null,
      r.createdAt ? String(r.createdAt) : null
    ), toNum(l.createdAt)),
    level: maxNum(b.level, l.level, r.level),
    exp: counter(b.exp, l.exp, r.exp),
    coins: correctRefundCoins(counter(b.coins, l.coins, r.coins), b, l, r, companionOutfits),
    totalAnswered: counter(b.totalAnswered, l.totalAnswered, r.totalAnswered),
    totalCorrect: counter(b.totalCorrect, l.totalCorrect, r.totalCorrect),
    studyDays: maxNum(b.studyDays, l.studyDays, r.studyDays),
    // 未来日期会让连签/出游判定卡死：合并时压到今天
    lastStudyDate: clampToLocalToday(pickLaterDate(b.lastStudyDate, l.lastStudyDate, r.lastStudyDate)),
    lastVolume: mergeLastVolume(b.lastVolume, l.lastVolume, r.lastVolume),
    // 已购徽章取并集（两端买不同徽章不互相覆盖）；佩戴项跟随最后改动的一端
    ownedBadges: unionList(b.ownedBadges, l.ownedBadges, r.ownedBadges),
    activeBadge: pickChanged(b.activeBadge, l.activeBadge, r.activeBadge) || '',
    activeCardTitle: pickChanged(b.activeCardTitle, l.activeCardTitle, r.activeCardTitle) || '',
    activeLevelTitle: pickChanged(b.activeLevelTitle, l.activeLevelTitle, r.activeLevelTitle) || '',
    ownedShopItems: unionList(b.ownedShopItems, l.ownedShopItems, r.ownedShopItems),
    activeThemeSkin: pickChanged(b.activeThemeSkin, l.activeThemeSkin, r.activeThemeSkin) || '',
    // 主题模式存在 user 层，靠隐式本地优先会让跨端设置永远同步不过来
    themeMode: pickChanged(b.themeMode, l.themeMode, r.themeMode) || 'system',
    companionMood: mergeCompanionMood(b.companionMood, l.companionMood, r.companionMood),
    companionLevel: maxNum(b.companionLevel, l.companionLevel, r.companionLevel) || 1,
    companionExp: counter(b.companionExp, l.companionExp, r.companionExp),
    // 日帽：同日取较大已获得值，跨日取较晚一天
    companionExpDaily: mergeCompanionExpDaily(b.companionExpDaily, l.companionExpDaily, r.companionExpDaily),
    companionCards,
    companionCardSets: mergeCompanionCardSets(
      b.companionCardSets,
      l.companionCardSets,
      r.companionCardSets,
      companionCards.owned
    ),
    companionOutfits,
    companionExpedition: mergeCompanionExpedition(b.companionExpedition, l.companionExpedition, r.companionExpedition),
    companionCollection: mergeCompanionCollection(b.companionCollection, l.companionCollection, r.companionCollection),
    companionPassive: mergeCompanionPassive(b.companionPassive, l.companionPassive, r.companionPassive),
    cardReview: mergeCardReview(b.cardReview, l.cardReview, r.cardReview),
    cardNotes: mergeCardNotes(b.cardNotes, l.cardNotes, r.cardNotes),
    dailyPlan: mergeDailyPlan(b.dailyPlan, l.dailyPlan, r.dailyPlan),
    // 重复金币日帽：同日取较大已用值（不累加），跨日取较晚一天
    repeatCoinDaily: mergeRepeatCoinDaily(b.repeatCoinDaily, l.repeatCoinDaily, r.repeatCoinDaily)
  }
}

function mergeGame(base, local, remote) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const mergedWeeklyKeyRaw = pickLaterDate(b.weeklyKey, l.weeklyKey, r.weeklyKey) || ''
  // 晚于当前周的周键（时钟前拨或旧版本遗留）不再写回本地，也不参与当前周额度，
  // 否则云合并会把账号锁到未来日期
  const currentWeekKey = getLocalWeekKey()
  const mergedWeeklyKey = mergedWeeklyKeyRaw && currentWeekKey && mergedWeeklyKeyRaw > currentWeekKey
    ? currentWeekKey
    : mergedWeeklyKeyRaw
  // 错题删除不无条件优先：一端删了、另一端在 base 之后又答错，以更新的错答为准。
  // 只有另一端自 base 起没再改动过，才认这次删除（例如已掌握移出错题本）。
  const mergedWrongQuestions = mergeListById(
    b.wrongQuestions, l.wrongQuestions, r.wrongQuestions,
    mergeWrongQuestion,
    { sort: (x, y) => toNum(y.lastWrongTime) - toNum(x.lastWrongTime) }
  )
  // 已掌握与错题互斥：仍留在错题本里的题，不能同时算已掌握
  const mergedWrongIds = new Set(mergedWrongQuestions.map((item) => item && item.id).filter(Boolean))
  const merged = {
    ...b,
    ...r,
    ...l,
    achievements: unionList(b.achievements, l.achievements, r.achievements),
    achievementRewardPaid: unionList(b.achievementRewardPaid, l.achievementRewardPaid, r.achievementRewardPaid),
    achievementItemRewardPaid: unionList(b.achievementItemRewardPaid, l.achievementItemRewardPaid, r.achievementItemRewardPaid)
      .filter(v => typeof v === 'string' && v.includes(':'))
      .sort(),
    perfectRounds: counter(b.perfectRounds, l.perfectRounds, r.perfectRounds),
    completedChapters: unionList(b.completedChapters, l.completedChapters, r.completedChapters),
    streakDays: maxNum(b.streakDays, l.streakDays, r.streakDays),
    lastCheckInDate: pickLaterDate(b.lastCheckInDate, l.lastCheckInDate, r.lastCheckInDate),
    checkInDates: unionList(b.checkInDates, l.checkInDates, r.checkInDates).sort(),
    wrongPracticeCorrect: counter(b.wrongPracticeCorrect, l.wrongPracticeCorrect, r.wrongPracticeCorrect),
    perfectAccuracyRounds: counter(b.perfectAccuracyRounds, l.perfectAccuracyRounds, r.perfectAccuracyRounds),
    fastRounds: counter(b.fastRounds, l.fastRounds, r.fastRounds),
    unlockedLevels: unionList(b.unlockedLevels, l.unlockedLevels, r.unlockedLevels),
    unlockedChapters: unionList(b.unlockedChapters, l.unlockedChapters, r.unlockedChapters),
    levelProgress: mergeObjectMap(b.levelProgress, l.levelProgress, r.levelProgress, mergeLevelProgress),
    levelSessions: mergeObjectMap(b.levelSessions, l.levelSessions, r.levelSessions, mergeSession),
    // 本局答题与结算档位：不进隐式「本地优先」，否则双标签/云合并重载会改掉结算签名、或让空档盖掉未结算档位
    answers: mergeRunAnswers(b.answers, l.answers, r.answers),
    lastLevelReward: mergeLastLevelReward(b.lastLevelReward, l.lastLevelReward, r.lastLevelReward),
    answerHistory: mergeListById(
      b.answerHistory, l.answerHistory, r.answerHistory,
      mergeAnswerRecord,
      { sort: (x, y) => toNum(y.timestamp) - toNum(x.timestamp) }
    ).slice(0, 500),
    questionStats: mergeObjectMap(b.questionStats, l.questionStats, r.questionStats, mergeQuestionStat),
    wrongQuestions: mergedWrongQuestions,
    wrongReplayStreaks: mergeObjectMap(b.wrongReplayStreaks, l.wrongReplayStreaks, r.wrongReplayStreaks, (bv, lv, rv, key) => {
      // 连对计数跟随最近一次作答的一端；同一时刻取较小值，避免把已清零的连对复活
      const lt = toNum((toObject(l.questionStats)[key] || {}).lastAnswered)
      const rt = toNum((toObject(r.questionStats)[key] || {}).lastAnswered)
      if (lt > rt) return lv
      if (rt > lt) return rv
      return Math.min(toNum(lv), toNum(rv))
    }),
    challengeStars: mergeObjectMap(b.challengeStars, l.challengeStars, r.challengeStars, (bv, lv, rv) => maxNum(bv, lv, rv)),
    // 升星奖励水位：任一端发过就算已发（true 取并集）；缺失不当删除，避免水位被抹掉后再发一次全额
    levelStarBonus: mergeStarBonusMap(b.levelStarBonus, l.levelStarBonus, r.levelStarBonus),
    // 已读事件只增不减：三方并集，避免多端把已读记录覆盖丢失
    readEvents: unionList(b.readEvents, l.readEvents, r.readEvents).filter(v => typeof v === 'string'),
    masteredQuestionIds: unionList(b.masteredQuestionIds, l.masteredQuestionIds, r.masteredQuestionIds)
      .filter((id) => !mergedWrongIds.has(id)),
    bookStudyRecords: mergeListById(
      b.bookStudyRecords, l.bookStudyRecords, r.bookStudyRecords,
      mergeBookStudyRecord,
      { idOf: (item) => item && (item.pointId || item.id) }
    ),
    mistakeRecords: mergeListById(
      b.mistakeRecords, l.mistakeRecords, r.mistakeRecords,
      mergeMistakeRecord,
      { idOf: (item) => item && (item.id || item.pointId), deletionWins: true }
    ).slice(0, 100),
    bookCheckInDates: unionList(b.bookCheckInDates, l.bookCheckInDates, r.bookCheckInDates).sort(),
    bookStreakDays: maxNum(b.bookStreakDays, l.bookStreakDays, r.bookStreakDays),
    bookLastCheckInDate: pickLaterDate(b.bookLastCheckInDate, l.bookLastCheckInDate, r.bookLastCheckInDate),
    bookPlans: mergeObjectMap(b.bookPlans, l.bookPlans, r.bookPlans, mergeBookPlan),
    bookStudySession: mergeObjectMap(b.bookStudySession, l.bookStudySession, r.bookStudySession, mergeSession),
    sprintBest: mergeSprintBestLayers(b.sprintBest, l.sprintBest, r.sprintBest),
    sprintBestByVolume: mergeSprintBestByVolumeLayers(b.sprintBestByVolume, l.sprintBestByVolume, r.sprintBestByVolume),
    sprintCoinDate: mergeSprintCoinDate(b.sprintCoinDate, l.sprintCoinDate, r.sprintCoinDate),
    // 间隔重复：按题键并集，同键取最近作答的一条（毕业后再答会产生更新的时间，自然复活）
    reviewQueue: mergeReviewQueue(b.reviewQueue, l.reviewQueue, r.reviewQueue),
    // 小卷/重练卷级汇总：按 id 并集，同 id 取较新一条，最多 200 条
    examHistory: mergeListById(
      b.examHistory, l.examHistory, r.examHistory,
      mergeExamRecord,
      { sort: (x, y) => toNum(y.timestamp) - toNum(x.timestamp) }
    ).slice(0, 200),
    // 按日首通统计：同一端取较大值（不累加）；各账号的桶都保留在本地，
    // 上传云端前再按当前账号过滤，避免退出登录/换号时删本地学习数据
    dailyStats: mergeDailyStats(b.dailyStats, l.dailyStats, r.dailyStats),
    weeklyKey: mergedWeeklyKey,
    // 领取记录按周隔离：合并同周及更晚周键（时钟回拨遗留）的一端，上周旧账本不并入；
    // 水印只前进不后退，回拨后不得重复领取
    weeklyClaimed: unionList(
      ...(mergedWeeklyKey
        ? [b, l, r].filter((p) => typeof p.weeklyKey === 'string' && p.weeklyKey >= mergedWeeklyKey).map((p) => p.weeklyClaimed)
        : [b, l, r].map((p) => p.weeklyClaimed))
    ).filter((v) => typeof v === 'string')
  }
  return merged
}

function mergeStudy(base, local, remote) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  return {
    ...b,
    ...r,
    ...l,
    dailyQuiz: mergeDailyQuiz(b.dailyQuiz, l.dailyQuiz, r.dailyQuiz),
    storyCloses: { ...toObject(b.storyCloses), ...toObject(r.storyCloses), ...toObject(l.storyCloses) }
  }
}

function mergeSettings(base, local, remote) {
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  const merged = { ...b, ...r, ...l }
  SETTINGS_KEYS.forEach((key) => {
    merged[key] = pickChanged(b[key], l[key], r[key])
  })
  merged.meta = mergeAppMeta(b.meta, l.meta, r.meta)
  return merged
}

const MERGERS = {
  user: mergeUser,
  game: mergeGame,
  study: mergeStudy,
  settings: mergeSettings
}

/**
 * 收藏残片防丢（整层取用前的判断）：
 * target 的通用残片或任一件专属残片比 other 少，且没有「同事务新增收集品」
 * （只有兑换才扣残片），说明 target 是丢数版本，不能拿它整层覆盖另一端。
 */
function collectionFragmentsDropped(target, other) {
  const t = toObject(target.companionCollection)
  const o = toObject(other.companionCollection)
  const genericDropped = toNum(t.fragments) < toNum(o.fragments)
  const tEx = toObject(t.exclusive)
  const oEx = toObject(o.exclusive)
  const exclusiveDropped = Object.keys(oEx).some((id) => toNum(tEx[id]) < toNum(oEx[id]))
  if (!genericDropped && !exclusiveDropped) return false
  const tOwned = Array.isArray(t.owned) ? t.owned : []
  const oOwned = Array.isArray(o.owned) ? o.owned : []
  return !tOwned.some((id) => !oOwned.includes(id))
}

/**
 * 三方合并某一层。base 为上次云端确认的内容（可为空）。
 * 注意：不能因为 local === remote 就直接返回 local——两个标签各自从同一 base
 * 各答 1 题时两端内容可能完全一样，计数应相加为 2；只有「云端未变 / 本地未变」才可短路。
 * 单端未改的短路还要排除「另一端残页丢数」，否则整层覆盖会把本地残页写成 0。
 */
export function mergeLayerPayload(layer, base, local, remote) {
  const merger = MERGERS[layer]
  const b = toObject(base)
  const l = toObject(local)
  const r = toObject(remote)
  // 收藏代际不同（一端已 1.6.6 清零）时，禁止任何一端整层取用：
  // 否则「local===base 直接取云端」会把云端旧代际的收藏写回，等于白清。
  const epochDiff = layer === 'user'
    && collectionResetAtOf(l.companionCollection) !== collectionResetAtOf(r.companionCollection)
  // 两端内容一致时结果必然就是该内容。base 可能因为「推送成功后本地写中断/写失败」而过期，
  // 继续走计数合并（l + r - b）会把同一段增量结算两次；这里先短路，兜住非原子的写入缺口。
  let out
  if (deepEqual(l, r)) out = normalizeLayerPayload(layer, l)
  else if (!merger) out = pickChanged(b, l, r)
  else if (!epochDiff && deepEqual(r, b) && !(layer === 'user' && collectionFragmentsDropped(l, r))) out = normalizeLayerPayload(layer, l)
  else if (!epochDiff && deepEqual(l, b) && !(layer === 'user' && collectionFragmentsDropped(r, l))) out = normalizeLayerPayload(layer, r)
  else out = normalizeLayerPayload(layer, merger(b, l, r))
  // 上面两条「单端未改直接取另一端」的快捷分支会跳过 game 的显式合并：
  // 一端缺 answers/lastLevelReward 字段或 levelStarBonus 水位时，会把另一端的未结算档位/已发水位抹掉，
  // 所以无论走哪条分支，这三项都按各自语义再合一次。
  if (layer === 'game' && out) {
    out = {
      ...out,
      answers: mergeRunAnswers(b.answers, l.answers, r.answers),
      lastLevelReward: mergeLastLevelReward(b.lastLevelReward, l.lastLevelReward, r.lastLevelReward),
      levelStarBonus: mergeStarBonusMap(b.levelStarBonus, l.levelStarBonus, r.levelStarBonus)
    }
  }
  // 单端未改时也会走「直接取另一端」，未来日期必须在这里再压一次
  if (layer === 'user' && out && out.lastStudyDate) {
    out.lastStudyDate = clampToLocalToday(out.lastStudyDate)
  }
  return out
}

export default {
  LAYER_NAMES,
  normalizeLayerPayload,
  mergeLayerPayload,
  deepEqual,
  contentHash
}
