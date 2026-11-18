/**
 * cloudSync.js — 云端同步引擎（自建账号 + 端到端加密）
 *
 * 策略：离线优先。本地存储（dataManager）始终是第一数据源，
 * 未登录/断网均不影响使用；登录后按层与云端 sync_vault 表做三方合并。
 *
 * 身份与存储：
 *   - 账号由管理员发放（app_account 表，前端只读，见 accountAuth.js），
 *     不存在「注册」入口，数据库层面也没有插入权限。
 *   - 四层数据（user/game/study/settings）各占 sync_vault 一行，
 *     行内是 AES-GCM 密文，主键为 vault_key + layer。
 *   - 云端永远看不到明文，也无法用行内信息反推密码。
 *
 * 合并规则（v2，替代原「设备时钟 LWW」）：
 *   - sync_vault 现有列只有 id / vault_key / layer / cipher / iv / updated_at（已实测），
 *     没有 rev 列；updated_at 由客户端写入，不能当服务端时钟。因此把 rev 放进密文内：
 *     每层带 _rev 与 _updatedAtByServer（写后回读的服务端时间，仅记录不判胜负）。
 *   - 每次同步成功后在本地记录 base（云端已确认的内容）。推送时：
 *       merged = mergeLayerPayload(base, local, cloud)，
 *     冲突按内容合并，不再比较两端时钟；写入 rev = max(cloud.rev, base.rev) + 1。
 *   - 写后回读校验：若回读 rev/内容不是自己写的，说明另一个标签或设备刚写过，
 *     按回读内容再合并一次并重写（最多 4 轮）。双标签另用 BroadcastChannel 感知写入。
 *
 * 首绑 / 换号：
 *   - 首次登录某账号时云端有数据的层云端优先；云端为空的层不默认上传本机数据，
 *     只有本地层确实属于该账号、或匿名用户明确选择「并入本机进度」时才上传。
 *   - 本地四层按账号归属隔离；非四层数据（每日一题 / 剧情收束 / ste_meta / 星星快照）
 *     同样记录归属，换号时一起归档/回填，避免跨账号串数据。
 */

import { cloud } from './cloudClient'
import { storage } from './cloudbase'
import {
  dataManager,
  setLayerSavedHook,
  setLayerBeforeSaveHook,
  setLayerDirtyHook,
  setLayerBaselineHook,
  isLayerDamaged,
  probeLayerDamaged,
  markStoreReload,
  isAutoSaveMuted,
  STORAGE_KEYS
} from './dataManager'
import { DATA_EPOCH, isStaleEpoch } from './dataEpoch'
import { useUserStore } from '../stores/user'
import { useGameStore } from '../stores/index'
import { useSettingsStore } from '../stores/settings'
import {
  loginWithAccount,
  restoreSession,
  signOutAccount,
  getSession,
  isLoggedIn,
  encryptPayload,
  decryptPayload,
  fetchAccountState
} from './accountAuth'
import {
  mergeLayerPayload,
  normalizeLayerPayload,
  deepEqual,
  contentHash,
  DEFAULT_DAILY_QUIZ,
  DEFAULT_APP_META,
  DEFAULT_LAST_VOLUME,
  normalizeDailyQuiz,
  normalizeStoryCloses,
  normalizeAppMeta,
  normalizeLastVolume
} from './layerMerge'
import { normalizeSprintBest } from './sprintQuiz'
import { protectCollectionSnapshot, collectionResetAtOf, normalizeCollection } from './collectibles'
import { GRANT_LEDGER_KEY } from './grantLedger'
import { GRANT_OUTBOX_KEY } from './levelReward'
import { getLocalDateKey } from './dailyQuiz'
import { getLocalWeekKey } from './localDate'
import { mergeDailyStats, normalizeDailyStats, filterAccountBuckets, adoptRemoteStats, overlayDailyStats } from './dailyStats'
import { getAccountScope } from './identity'
import { configureAudio } from './sfx'

const SYNC_STATE_KEY = 'ste_cloud_sync'
// 待推送队列按标签各存一键：两个标签共用 ste_cloud_sync 时，后写的会把对方刚记的层覆盖掉
const PENDING_PREFIX = 'ste_cloud_sync_pending_'
const BIND_KEY = 'ste_sync_bind_account'
const OWNER_KEY = 'ste_local_owner'
const LAST_ACCOUNT_KEY = 'ste_local_last_account'
const LAYER_ARCHIVE_PREFIX = 'ste_layer_store_'
const BACKUP_PREFIX = 'ste_layer_backup_'
const RESTORE_SAFETY_PREFIX = 'ste_layer_restore_safety_'
const LAYER_META_PREFIX = 'ste_sync_layer_meta_v2_'
const SYNC_CHANNEL = 'ste_cloud_sync_v1'
const OWNER_ANONYMOUS = '__anonymous__'
const TABLE = 'sync_vault'
// C1 手动同步：本机数据为唯一权威，关闭全部自动云端触发。
// 登录/换号/首绑仍走各自的一次性云流程；写盘只记 pending，由用户点「备份到云」时统一推送。
const AUTO_SYNC_ENABLED = false
const PUSH_DEBOUNCE_MS = 3000
const POLL_INTERVAL_MS = 5 * 60 * 1000
const MAX_PUSH_RETRIES = 5
const FOREGROUND_MIN_INTERVAL_MS = 10000
const MAX_WRITE_ROUNDS = 4
// 单个云请求的最长等待：服务端半开连接时请求可能长期不返回，
// 一旦挂住，flushing 不会复位，本会话所有自动推送都会被短路。
const RPC_TIMEOUT_MS = 8000

const DEFAULT_SETTINGS = {
  questionCount: 10,
  difficulty: 0,
  questionType: '',
  useAdaptive: false,
  dailyNewWords: 20,
  dailyReviewWords: 50,
  autoPlayAudio: false,
  theme: 'default',
  fontSize: 'medium',
  showAnimation: true,
  reminderEnabled: false,
  reminderTime: '20:00'
}

const LAYERS = [
  { key: STORAGE_KEYS.USER, layer: 'user' },
  { key: STORAGE_KEYS.GAME, layer: 'game' },
  { key: STORAGE_KEYS.STUDY, layer: 'study' },
  { key: STORAGE_KEYS.SETTINGS, layer: 'settings' }
]

// 非四层数据：键名与对应模块保持一致（此处不 import 模块，避免启动期加载全部剧情 JSON）
const EXTRA_BINDINGS = [
  { key: 'ste_daily_quiz', layer: 'study', kind: 'daily' },
  { key: 'ste_story_closes', layer: 'study', kind: 'story' },
  { key: STORAGE_KEYS.META, layer: 'settings', kind: 'meta' },
  { key: 'ste_last_volume', layer: 'user', kind: 'lastVolume' }
]

// 设备级数据（含个人痕迹）：不参与云同步，只在本机按账号归属归档，
// 避免换号后上一账号的指标、快照与上报队列残缺。
// 首次绑定账号且没有该账号副本时，把匿名副本迁给该账号；之后各账号各留一份。
const DEVICE_SCOPED_KEYS = [
  'ste_metrics_v1',
  'ste_events_v1',
  'ste_weekly_snapshot_v1',
  'ste_upload_queue_v1',
  'ste_upload_cursor_v1'
]

// ==================== 模块状态 ====================

const TAB_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
let syncState = loadSyncState()
let initialized = false
let applyingRemote = false   // 云端数据落地时抑制回推
let pushTimer = null
let reloadTimer = null
let pollTimer = null
let lastError = null
let flushing = false
let lastForegroundAt = 0
const listeners = new Set()

// 本标签页最近一次写入/看到的层内容，用于识别「存储已被其他标签改写」
const tabWritten = {}
let channel = null

function ensureCloud() {
  if (!cloud) {
    lastError = '云服务组件加载失败，请刷新页面重试'
    emitStateChange()
    return false
  }
  return true
}

function isLayerName(value) {
  return LAYERS.some((entry) => entry.layer === value)
}

function listPendingKeys() {
  try {
    if (typeof uni !== 'undefined' && typeof uni.getStorageInfoSync === 'function') {
      const info = uni.getStorageInfoSync()
      if (info && Array.isArray(info.keys)) {
        return info.keys.filter((k) => typeof k === 'string' && k.indexOf(PENDING_PREFIX) === 0)
      }
    }
  } catch (e) { /* 枚举失败时退化为只看本标签 */ }
  const keys = []
  try {
    if (typeof localStorage !== 'undefined' && localStorage) {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i)
        if (k && k.indexOf(PENDING_PREFIX) === 0) keys.push(k)
      }
    }
  } catch (e) { /* 忽略 */ }
  return keys
}

function readPendingKey(key) {
  try {
    const raw = storage.getItem(key)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return arr.filter(isLayerName)
  } catch (e) {
    return []
  }
}

// 所有标签的待推送层取并集：任一标签成功推送后会把该层从所有标签键里清掉
function readAllPending() {
  const set = new Set()
  listPendingKeys().forEach((key) => {
    readPendingKey(key).forEach((layer) => set.add(layer))
  })
  return set
}

function writeOwnPending(layers) {
  const key = PENDING_PREFIX + TAB_ID
  if (!layers || !layers.length) {
    storage.removeItem(key)
    return
  }
  storage.setItem(key, JSON.stringify(layers.slice()))
}

function clearTabPending(layer) {
  listPendingKeys().forEach((key) => {
    const list = readPendingKey(key)
    if (!list.includes(layer)) return
    const next = list.filter((l) => l !== layer)
    if (!next.length) storage.removeItem(key)
    else storage.setItem(key, JSON.stringify(next))
  })
}

function clearAllTabPending() {
  listPendingKeys().forEach((key) => storage.removeItem(key))
}

function loadSyncState() {
  const pending = readAllPending()
  try {
    const raw = storage.getItem(SYNC_STATE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      // 旧版把 pending 存在共享键里：升级时并进来，避免丢标记
      if (Array.isArray(parsed.pending)) parsed.pending.filter(isLayerName).forEach((l) => pending.add(l))
      return {
        lastSyncAt: parsed.lastSyncAt || {},
        pending: Array.from(pending),
        attempts: parsed.attempts && typeof parsed.attempts === 'object' ? parsed.attempts : {},
        stats: parsed.stats && typeof parsed.stats === 'object'
          ? {
              pushCycles: Number(parsed.stats.pushCycles) || 0,
              lastPushAt: Number(parsed.stats.lastPushAt) || 0
            }
          : { pushCycles: 0, lastPushAt: 0 }
      }
    }
  } catch (e) {
    console.warn('[CloudSync] 同步状态读取失败', e)
  }
  return { lastSyncAt: {}, pending: Array.from(pending), attempts: {}, stats: { pushCycles: 0, lastPushAt: 0 } }
}

function persistSyncState() {
  // 共享键只留同步时间/重试/统计，pending 写本标签自己的键，避免两个标签互相覆盖
  const { pending, ...shared } = syncState
  storage.setItem(SYNC_STATE_KEY, JSON.stringify(shared))
  writeOwnPending(pending)
}

export function onSyncStateChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function getSyncState() {
  const times = Object.values(syncState.lastSyncAt).filter(Boolean)
  const s = getSession()
  const revs = {}
  if (s) {
    const meta = readOwnerMeta(s.account)
    LAYERS.forEach(({ layer }) => {
      const item = meta.layers[layer]
      revs[layer] = item ? item.rev : 0
    })
  }
  return {
    loggedIn: isLoggedIn(),
    user: s ? { name: s.displayName, account: s.account } : null,
    lastSyncAt: times.length ? Math.max(...times) : null,
    pending: syncState.pending.slice(),
    attempts: { ...syncState.attempts },
    stats: { ...syncState.stats },
    revs,
    // 损坏层：原文无法解析，同步时必须只读跳过，否则会被当成空档参与合并
    damagedLayers: LAYERS.filter(({ key }) => probeLayerDamaged(key)).map(({ layer }) => layer),
    lastError
  }
}

function emitStateChange() {
  const snapshot = getSyncState()
  listeners.forEach((fn) => {
    try { fn(snapshot) } catch (e) { /* 监听器异常不影响同步 */ }
  })
}

// ==================== 本地层读写（四层 + 非四层字段） ====================

function readLocalLayer(key) {
  const raw = storage.getItem(key)
  if (!raw) return { updatedAt: 0, payload: null }
  try {
    const parsed = JSON.parse(raw)
    const { _dataVersion, _updatedAt, ...payload } = parsed
    return { updatedAt: _updatedAt || 0, payload }
  } catch (e) {
    return { updatedAt: 0, payload: null }
  }
}

function readExtraValue(binding) {
  try {
    const raw = storage.getItem(binding.key)
    if (!raw) return null
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch (e) {
    return null
  }
}

function writeExtraValue(binding, value) {
  const normalized = normalizeExtra(binding.kind, value)
  try {
    if (binding.kind === 'meta') {
      dataManager.saveMeta(normalized)
    } else if (typeof uni !== 'undefined') {
      uni.setStorageSync(binding.key, JSON.stringify(normalized))
    }
  } catch (e) {
    console.warn('[CloudSync] 写入扩展字段失败', binding.key, e)
  }
  return normalized
}

function normalizeExtra(kind, value) {
  if (kind === 'daily') return normalizeDailyQuiz(value)
  if (kind === 'story') return normalizeStoryCloses(value)
  if (kind === 'meta') return normalizeAppMeta(value)
  return normalizeLastVolume(value)
}

function defaultExtra(kind) {
  if (kind === 'daily') return { ...DEFAULT_DAILY_QUIZ }
  if (kind === 'story') return {}
  if (kind === 'meta') return { ...DEFAULT_APP_META }
  return { ...DEFAULT_LAST_VOLUME }
}

function stripExtras(layer, payload) {
  const data = { ...payload }
  if (layer === 'user') delete data.lastVolume
  if (layer === 'study') {
    delete data.dailyQuiz
    delete data.storyCloses
  }
  if (layer === 'settings') delete data.meta
  return data
}

/**
 * 快照：tabWritten 必须保存副本而不是引用。store 里的数组/对象会被原地修改（unshift、计数 +1），
 * 若直接存引用，tabWritten 会跟着一起变，失去「上次写入内容」的意义。
 */
function snapshotPayload(value) {
  if (!value || typeof value !== 'object') return value
  try { return JSON.parse(JSON.stringify(value)) } catch (e) { return value }
}

/**
 * 组装某层的完整 payload：四层数据 + 对应的非四层字段（缺失时补默认值）。
 */
function composeLocalPayload(entry) {
  const local = readLocalLayer(entry.key)
  const payload = { ...(local.payload || {}) }
  // 上传/合并基准只带当前账号的桶：本地仍保留其它账号的桶（退出登录不删数据），
  // 但不能把它们写进当前账号的云端
  if (entry.layer === 'game') payload.dailyStats = filterAccountBuckets(payload.dailyStats)
  EXTRA_BINDINGS.forEach((binding) => {
    if (binding.layer !== entry.layer) return
    const value = readExtraValue(binding)
    if (binding.kind === 'daily') payload.dailyQuiz = value
    if (binding.kind === 'story') payload.storyCloses = value
    if (binding.kind === 'meta') payload.meta = value
    if (binding.kind === 'lastVolume') payload.lastVolume = value
  })
  return {
    updatedAt: local.updatedAt,
    data: normalizeLayerPayload(entry.layer, payload)
  }
}

// 备份恢复后、首次成功推送前：写盘与云端合并都以恢复值为准，不能被旧值按端取大抬回
const DAILY_RESTORE_PENDING_KEY = 'ste_daily_restore_pending_v1'
let suppressDailyMaxMerge = false

function markDailyRestorePending(owner) {
  try {
    // 未登录恢复时 owner 为空：记下恢复前最后登录的账号，登录该账号后的首次推送才生效，
    // 避免把未登录期间的恢复值套到别的账号上
    storage.setItem(DAILY_RESTORE_PENDING_KEY, JSON.stringify({ owner: owner || '', lastAccount: readLastAccount() || '', at: Date.now() }))
  } catch (e) { /* 存储不可用时只是失去保护，不影响恢复本身 */ }
}

function isDailyRestorePending(owner, account) {
  try {
    const raw = storage.getItem(DAILY_RESTORE_PENDING_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw)
    if (!parsed) return false
    if (parsed.owner) return parsed.owner === (owner || '')
    // 匿名恢复：按「恢复前最后登录账号」认定
    return !!parsed.lastAccount && parsed.lastAccount === (account || '')
  } catch (e) {
    return false
  }
}

function clearDailyRestorePending() {
  try { storage.removeItem(DAILY_RESTORE_PENDING_KEY) } catch (e) { /* ignore */ }
}

// 新设备「先恢复、后登录」：恢复时本机没有会话也没有上次账号，
// 标记的 owner 与 lastAccount 都是空。登录时若直接清掉，恢复值就失去优先，
// 首次推送会被云端按端取大抬回。这里把这份「无归属」的恢复标记认领给本次登录的账号。
function adoptDailyRestorePending(account) {
  try {
    const raw = storage.getItem(DAILY_RESTORE_PENDING_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (!parsed) return
    if (parsed.owner) {
      // 已有归属：不是本账号就不带过去
      if (parsed.owner !== (account || '')) clearDailyRestorePending()
      return
    }
    if (parsed.lastAccount) {
      if (parsed.lastAccount !== (account || '')) clearDailyRestorePending()
      return
    }
    storage.setItem(DAILY_RESTORE_PENDING_KEY, JSON.stringify({
      owner: account || '',
      lastAccount: account || '',
      at: parsed.at || Date.now()
    }))
  } catch (e) { /* 存储不可用时只是失去保护，不影响登录 */ }
}

/**
 * 云端 payload 落地：四层写回原键，非四层字段写回各自键。
 */
function applyRemoteLayer(entry, payload, options = {}) {
  const normalized = normalizeLayerPayload(entry.layer, payload)
  if (entry.layer === 'game') {
    const scope = getAccountScope()
    const local = readLocalLayer(entry.key).payload
    const localStats = normalizeDailyStats(local && local.dailyStats)
    const hasField = payload && typeof payload === 'object' && Object.prototype.hasOwnProperty.call(payload, 'dailyStats')
    if (!hasField) {
      // 旧客户端/缺字段备份：保留本地已有统计，不能被写成空
      normalized.dailyStats = localStats
    } else {
      const remote = adoptRemoteStats(payload.dailyStats, scope, localStats)
      // 显式备份恢复只覆盖备份里出现的设备桶，其它设备桶保留；
      // 普通同步落地与本地取并集，避免把断网期间的新作答冲掉
      normalized.dailyStats = options.overwriteDaily
        ? overlayDailyStats(localStats, remote)
        : mergeDailyStats(localStats, remote)
    }
  }
  applyingRemote = true
  // 备份恢复的这次写盘不参与「按端取大」：否则当前值会立刻把备份值抬回去
  if (options.overwriteDaily && entry.layer === 'game') suppressDailyMaxMerge = true
  try {
    // 云端落地/备份恢复属于显式覆盖，允许写回被判损坏的层
    const saved = dataManager.saveLayer(entry.key, stripExtras(entry.layer, normalized), { force: true })
    EXTRA_BINDINGS.forEach((binding) => {
      if (binding.layer !== entry.layer) return
      let value
      if (binding.kind === 'daily') value = normalized.dailyQuiz
      if (binding.kind === 'story') value = normalized.storyCloses
      if (binding.kind === 'meta') value = normalized.meta
      if (binding.kind === 'lastVolume') value = normalized.lastVolume
      writeExtraValue(binding, value)
      recordStorageOwner(binding.key)
    })
    tabWritten[entry.key] = snapshotPayload(readLocalLayer(entry.key).payload)
    return saved !== false
  } finally {
    applyingRemote = false
    suppressDailyMaxMerge = false
  }
}

// ==================== 版本 / base 元数据（按账号隔离） ====================

function metaStorageKey(owner) {
  return `${LAYER_META_PREFIX}${encodeURIComponent(owner || OWNER_ANONYMOUS)}`
}

function readOwnerMeta(owner) {
  try {
    const raw = storage.getItem(metaStorageKey(owner))
    if (!raw) return { layers: {} }
    const parsed = JSON.parse(raw)
    return parsed && parsed.layers ? { layers: { ...parsed.layers } } : { layers: {} }
  } catch (e) {
    return { layers: {} }
  }
}

function writeOwnerMeta(owner, meta) {
  try {
    storage.setItem(metaStorageKey(owner), JSON.stringify(meta))
  } catch (e) {
    console.warn('[CloudSync] 同步版本写入失败（可能存储已满）', e)
  }
}

function readLayerMeta(owner, layer) {
  const meta = readOwnerMeta(owner)
  const item = meta.layers[layer]
  if (!item) return { rev: 0, base: null, updatedAtByServer: null, hash: '' }
  return {
    rev: Number(item.rev) || 0,
    base: item.base || null,
    updatedAtByServer: item.updatedAtByServer || null,
    hash: item.hash || ''
  }
}

function writeLayerMeta(owner, layer, value) {
  const meta = readOwnerMeta(owner)
  meta.layers[layer] = value
  writeOwnerMeta(owner, meta)
}

// ==================== 首次绑定 / 本地备份 ====================

// storage 会把字符串按 JSON 包装，读出来可能带引号；统一解成纯字符串
function readPlainString(key) {
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw)
      return typeof parsed === 'string' ? parsed : String(raw)
    } catch (e) {
      return String(raw)
    }
  } catch (e) {
    return null
  }
}

function readBoundAccount() {
  return readPlainString(BIND_KEY)
}

function writeBoundAccount(account) {
  try {
    storage.setItem(BIND_KEY, String(account))
  } catch (e) { /* 忽略 */ }
}

function backupLocalLayer(key, payload) {
  if (!payload) return
  try {
    // owner 用于恢复时判断备份是否属于当前账号，避免跨账号回填
    storage.setItem(`${BACKUP_PREFIX}${key}`, JSON.stringify({
      at: Date.now(),
      owner: layerOwner(key),
      payload
    }))
  } catch (e) {
    console.warn('[CloudSync] 本地备份失败（可能存储已满）', e)
  }
}

// ==================== 本机备份的展示与恢复 ====================

function byteSize(str) {
  try {
    return new TextEncoder().encode(str).length
  } catch (e) {
    return String(str).length * 2
  }
}

function readLayerBackup(key) {
  try {
    const raw = storage.getItem(`${BACKUP_PREFIX}${key}`)
    if (!raw) return null
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object' || !parsed.payload) return null
    return {
      at: Number(parsed.at) || 0,
      owner: parsed.owner || null,
      payload: parsed.payload,
      bytes: byteSize(raw)
    }
  } catch (e) {
    return null
  }
}

/**
 * 备份概况：最近备份时间、层数、总字节。
 * restorable 为 false 表示备份属于其他账号（或来源不明且当前已登录），不给恢复入口。
 */
export function getBackupInfo() {
  const items = []
  LAYERS.forEach((entry) => {
    const b = readLayerBackup(entry.key)
    if (b) items.push({ layer: entry.layer, ...b })
  })
  if (!items.length) {
    return { hasBackup: false, at: 0, layers: 0, bytes: 0, restorable: false, reason: 'none' }
  }
  const currentOwner = layerOwner(STORAGE_KEYS.USER)
  const foreign = items.filter((i) => i.owner && i.owner !== currentOwner)
  const unknown = items.filter((i) => !i.owner)
  const loggedIn = !!getSession()
  const restorable = foreign.length === 0 && (!loggedIn || unknown.length === 0)
  return {
    hasBackup: true,
    at: Math.max(...items.map((i) => i.at)),
    layers: items.length,
    bytes: items.reduce((n, i) => n + i.bytes, 0),
    restorable,
    reason: foreign.length ? 'foreign' : (unknown.length && loggedIn ? 'unknown-owner' : '')
  }
}

/** 存档损坏检测：四层中任意一层存在但无法解析 */
export function hasDamagedStorage() {
  return LAYERS.some(({ key }) => {
    if (probeLayerDamaged(key)) return true
    const raw = storage.getItem(key)
    if (!raw) return false
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      return !parsed || typeof parsed !== 'object'
    } catch (e) {
      return true
    }
  })
}

/**
 * 从本机备份恢复四层存档。
 * 顺序：先把当前存档另存为回退点（独立前缀，不覆盖原备份）→ 再逐层恢复。
 * 只写本机存储：不改账号绑定、不写云端；恢复后的层会从待推送队列移出，
 * 是否同步由调用方询问用户。
 */
export function restoreFromBackup() {
  const info = getBackupInfo()
  if (!info.hasBackup) return { success: false, error: '本机没有可用的备份' }
  if (!info.restorable) return { success: false, error: '备份属于其他账号，已禁止跨账号恢复' }

  const safety = []
  const safetyFailed = []
  const safetyPayload = {}
  LAYERS.forEach((entry) => {
    const current = composeLocalPayload(entry)
    if (!current.data || !Object.keys(current.data).length) return
    // storage.setItem 吞异常且无返回值：写入后必须回读确认，
    // 否则回退点没写成功也照样逐层覆盖，恢复后就回不到恢复前了
    const record = {
      at: Date.now(),
      owner: layerOwner(entry.key),
      payload: current.data
    }
    if (writeVerified(`${RESTORE_SAFETY_PREFIX}${entry.key}`, record)) {
      safety.push(entry.layer)
      safetyPayload[entry.layer] = record.payload
    } else safetyFailed.push(entry.layer)
  })
  if (safetyFailed.length) {
    console.warn('[CloudSync] 恢复前回退点写入失败，已中止恢复', safetyFailed)
    return { success: false, error: '恢复前回退点写入失败，已中止恢复，本机存档保持不变' }
  }

  const restored = []
  const restoreFailed = []
  const attempted = []
  LAYERS.forEach((entry) => {
    const backup = readLayerBackup(entry.key)
    if (!backup) return
    attempted.push(entry)
    try {
      // 写失败（配额/被拒）时 saveLayer 返回 false：不能计入 restored，否则会谎报恢复成功
      if (applyRemoteLayer(entry, backup.payload, { overwriteDaily: true }) === false) restoreFailed.push(entry.layer)
      else restored.push(entry.layer)
    } catch (e) {
      console.warn('[CloudSync] 备份恢复失败', entry.layer, e)
      restoreFailed.push(entry.layer)
    }
  })
  if (restoreFailed.length) {
    // 逐层写入失败：用恢复前回退点把已改的层写回去，保证不出现「一半新一半旧」
    const rollbackFailed = []
    attempted.forEach((entry) => {
      try {
        const payload = safetyPayload[entry.layer]
        if (payload) {
          if (applyRemoteLayer(entry, payload, { overwriteDaily: true }) === false) rollbackFailed.push(entry.layer)
        } else {
          storage.removeItem(entry.key)
        }
      } catch (e) {
        rollbackFailed.push(entry.layer)
      }
    })
    reloadLocalStores()
    emitStateChange()
    console.warn('[CloudSync] 备份恢复写入失败，已回滚', restoreFailed, '回滚失败', rollbackFailed)
    return {
      success: false,
      error: rollbackFailed.length
        ? `部分存档写入失败（可能存储已满），已尽力回滚，${rollbackFailed.length} 层可能仍是恢复后的内容`
        : '部分存档写入失败（可能存储已满），已回滚到恢复前状态'
    }
  }
  if (restored.includes('game')) markDailyRestorePending(getAccountScope())
  if (!restored.length) return { success: false, error: '备份内容无法解析，未做任何修改' }

  // 恢复后的存档与发奖账本必须同代：备份早于某次首通/每日一题结算时，账本里的占位仍在，
  // 重打的新结算会被判「已发」并整笔清 0（经验与金币都不发），要等 7 天 TTL 才恢复。
  // outbox 里的是恢复前的待补发记录，同样不能带进恢复后的存档。
  try { storage.removeItem(GRANT_LEDGER_KEY) } catch (e) { /* 存储不可用时不影响恢复结果 */ }
  try { storage.removeItem(GRANT_OUTBOX_KEY) } catch (e) { /* 同上 */ }

  syncState.pending = syncState.pending.filter((l) => !restored.includes(l))
  restored.forEach((l) => clearTabPending(l))
  persistSyncState()
  reloadLocalStores()
  emitStateChange()
  return { success: true, restored, safety, at: info.at, bytes: info.bytes }
}

// ==================== 本地归属（账号隔离） ====================

function readOwnerMap() {
  try {
    const raw = storage.getItem(OWNER_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    const layers = parsed && parsed.layers
    return layers && typeof layers === 'object' ? { ...layers } : {}
  } catch (e) {
    return {}
  }
}

function writeOwnerMap(map) {
  try {
    storage.setItem(OWNER_KEY, JSON.stringify({ layers: map }))
  } catch (e) { /* 忽略 */ }
}

function clearOwnerMap() {
  try {
    storage.removeItem(OWNER_KEY)
  } catch (e) { /* 忽略 */ }
}

function readLastAccount() {
  return readPlainString(LAST_ACCOUNT_KEY)
}

function writeLastAccount(account) {
  try {
    storage.setItem(LAST_ACCOUNT_KEY, String(account))
  } catch (e) { /* 忽略 */ }
}

function archivedLayerKey(owner, key) {
  return `${LAYER_ARCHIVE_PREFIX}${encodeURIComponent(owner || OWNER_ANONYMOUS)}_${key}`
}

// 归档副本按账号累积（每账号每层一份），长期换号会无限增长并挤占存储配额。
// 只保留最近使用的若干个账号；当前登录账号与上次登录账号永不裁剪。
const ARCHIVE_INDEX_KEY = 'ste_layer_archive_index_v1'
const MAX_ARCHIVE_OWNERS = 5
const ARCHIVE_SCOPE_KEYS = [
  ...LAYERS.map((entry) => entry.key),
  ...EXTRA_BINDINGS.map((binding) => binding.key),
  ...DEVICE_SCOPED_KEYS
]

function readArchiveIndex() {
  try {
    const raw = storage.getItem(ARCHIVE_INDEX_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    const owners = parsed && parsed.owners
    return owners && typeof owners === 'object' ? { ...owners } : {}
  } catch (e) {
    return {}
  }
}

function pruneArchivedOwners(owners) {
  const names = Object.keys(owners)
  if (names.length <= MAX_ARCHIVE_OWNERS) return owners
  const session = getSession()
  const keep = new Set()
  ;[session && session.account, readLastAccount()].forEach((account) => {
    if (account) keep.add(account)
  })
  names
    .sort((a, b) => (Number(owners[b]) || 0) - (Number(owners[a]) || 0))
    .slice(0, MAX_ARCHIVE_OWNERS)
    .forEach((owner) => keep.add(owner))
  names.forEach((owner) => {
    if (keep.has(owner)) return
    ARCHIVE_SCOPE_KEYS.forEach((key) => storage.removeItem(archivedLayerKey(owner, key)))
    delete owners[owner]
  })
  return owners
}

function touchArchiveOwner(owner) {
  if (!owner) return
  const owners = readArchiveIndex()
  owners[owner] = Date.now()
  const pruned = pruneArchivedOwners(owners)
  try {
    storage.setItem(ARCHIVE_INDEX_KEY, JSON.stringify({ owners: pruned }))
  } catch (e) { /* 索引写失败只失去裁剪能力，不影响归档本身 */ }
}

// 归属缺省值：登出后按「上一个账号」判定，从未登录过则视为匿名
function defaultOwner() {
  return readLastAccount() || OWNER_ANONYMOUS
}

function layerOwner(key) {
  return readOwnerMap()[key] || defaultOwner()
}

function recordStorageOwner(key) {
  const s = getSession()
  const owners = readOwnerMap()
  // 登出后的匿名写入必须记为匿名：若沿用上一个账号，
  // 换号时会把这批匿名进度当成上一账号的层归档移走，形成跨账号串数据
  owners[key] = s ? s.account : OWNER_ANONYMOUS
  writeOwnerMap(owners)
}

function recordLayerOwner(key) {
  recordStorageOwner(key)
}

// 写后回读校验：storage 的写入异常会被吞掉，必须确认内容真的落盘
function writeVerified(key, value) {
  try {
    storage.setItem(key, JSON.stringify(value))
    const back = storage.getItem(key)
    if (back === null || back === undefined) return false
    return JSON.stringify(JSON.parse(back)) === JSON.stringify(value)
  } catch (e) {
    return false
  }
}

// 归档当前层：storage.setItem 会吞掉写入异常且无返回值，必须回读确认真的写进去了。
// 返回 false 时调用方绝不能删活动键，否则这一层就没副本了。
function archiveLiveLayer(owner, key) {
  const raw = storage.getItem(key)
  if (raw === null || raw === undefined) return false
  const targetKey = archivedLayerKey(owner, key)
  try {
    storage.setItem(targetKey, raw)
  } catch (e) {
    return false
  }
  const written = storage.getItem(targetKey)
  if (written === null || written === undefined) return false
  try {
    if (JSON.stringify(JSON.parse(written)) !== JSON.stringify(JSON.parse(raw))) return false
  } catch (e) {
    if (written !== raw) return false
  }
  touchArchiveOwner(owner)
  return true
}

// 登录后把本地层切到目标账号：异账号层/扩展字段归档并移出活动键，本账号旧存档回填。
// 归档全部成功后才开始删活动键；任一环归档失败就整体中止，原层保持不动。
// options.sameAccount：本次登录与本机上次绑定的账号相同。登出期间写入的匿名层仍是本账号
// 在这台设备上的进度沿革，必须保留活动键交给三方合并；归档删掉会让活动位回落到默认存档。
function switchLocalOwner(account, mergeLayers, options = {}) {
  const sameAccount = !!options.sameAccount
  const owners = readOwnerMap()
  const archivedOwnerByLayer = {}
  const ownLayers = []
  const allKeys = [
    ...LAYERS.map((entry) => ({ key: entry.key, layer: entry.layer })),
    ...EXTRA_BINDINGS.map((binding) => ({ key: binding.key, layer: binding.layer })),
    ...DEVICE_SCOPED_KEYS.map((key) => ({ key, layer: 'device' }))
  ]

  // 第一阶段：只归档，不删任何活动键
  const toMove = []
  const movedOwners = {}
  for (const { key, layer } of allKeys) {
    const owner = owners[key] || defaultOwner()
    if (owner === account) continue
    if (owner === OWNER_ANONYMOUS && sameAccount && readLastAccount() === account) continue
    if (storage.getItem(key) === null) continue
    if (!archiveLiveLayer(owner, key)) return { ok: false, ownLayers: [] }
    archivedOwnerByLayer[layer] = owner
    movedOwners[key] = owner
    toMove.push(key)
  }
  // 第二阶段：归档确认完成后再移出活动键。
  // 删完必须回读：删不掉的旧账号层若留在活动位，下面会被记成新账号归属，造成串数据。
  // 部分删除失败时，把已删的键从归档副本写回，避免登录中止后活动位出现空档。
  let removeFailed = false
  toMove.forEach((key) => {
    storage.removeItem(key)
    if (storage.getItem(key) !== null) removeFailed = true
  })
  if (removeFailed) {
    toMove.forEach((key) => {
      if (storage.getItem(key) !== null) return
      const snapshot = storage.getItem(archivedLayerKey(movedOwners[key], key))
      if (snapshot !== null) storage.setItem(key, snapshot)
    })
    return { ok: false, ownLayers: [] }
  }

  allKeys.forEach(({ key, layer }) => {
    if (mergeLayers && mergeLayers.has(layer)) {
      const source = archivedOwnerByLayer[layer] || OWNER_ANONYMOUS
      const snapshot = storage.getItem(archivedLayerKey(source, key))
      if (snapshot !== null) storage.setItem(key, snapshot)
      return
    }
    if (storage.getItem(key) !== null) return
    const archived = storage.getItem(archivedLayerKey(account, key))
    if (archived !== null) {
      storage.setItem(key, archived)
      return
    }
    // 设备级键没有该账号副本时，把匿名副本迁过来（首次绑定不丢本周指标/快照）
    if (layer === 'device') {
      const anonymous = storage.getItem(archivedLayerKey(OWNER_ANONYMOUS, key))
      if (anonymous !== null) {
        storage.setItem(key, anonymous)
        archiveLiveLayer(account, key)
      }
    }
  })

  const next = {}
  allKeys.forEach(({ key }) => {
    if (storage.getItem(key) === null) return
    next[key] = account
  })
  LAYERS.forEach(({ key, layer }) => {
    if (storage.getItem(key) !== null) ownLayers.push(layer)
  })
  writeOwnerMap(next)
  return { ok: true, ownLayers }
}

function scanLocalLayers(account) {
  const owners = readOwnerMap()
  const result = { anonymous: [], foreign: [], own: [] }
  LAYERS.forEach(({ key, layer }) => {
    if (storage.getItem(key) === null) return
    const owner = owners[key] || defaultOwner()
    if (owner === account) result.own.push(layer)
    else if (owner === OWNER_ANONYMOUS) result.anonymous.push(layer)
    else result.foreign.push(layer)
  })
  return result
}

// 冷启动补修：已登录但本机四层没有一层属于该账号（登录中途被杀），补跑一次换号。
// 有任意一层已归属当前账号时不介入，避免把正常的部分归属覆盖掉。
function repairOwnerAfterRestore(account) {
  if (!account) return false
  const scan = scanLocalLayers(account)
  if (scan.own.length || (!scan.anonymous.length && !scan.foreign.length)) return false
  // 与 signIn 一致：本机上次绑定的就是该账号时，登出期间写入的匿名层保留活动键，交给三方合并
  const switched = switchLocalOwner(account, null, { sameAccount: readBoundAccount() === account })
  if (!switched.ok) return false
  writeLastAccount(account)
  reloadLocalStores()
  return true
}

// ==================== 同步通道（RPC 优先，直连回退） ====================

const VAULT_READ_RPC = 'sync_vault_read'
const VAULT_WRITE_RPC = 'sync_vault_upsert'

function errorCodeOf(error) {
  return error && error.code ? String(error.code) : ''
}

// 给云请求套一个超时：超时按网络错误处理，调用方已有的失败分支会保留 pending 并复位 flushing。
function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      const err = new Error(`${label || 'request'} timeout after ${ms}ms`)
      err.code = 'TIMEOUT'
      reject(err)
    }, ms)
    Promise.resolve(promise).then(
      (value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        reject(err)
      }
    )
  })
}

// 停用/不存在账号：服务端返回 42501，SDK 可能包成 DATABASE_42501
function isAccountDisabledError(error) {
  if (!error) return false
  const code = errorCodeOf(error)
  if (code === '42501' || code === 'DATABASE_42501') return true
  return /account disabled or unknown/i.test(String(error.message || ''))
}

// RPC 通道不可用（B 阶段未部署 / 旧产物）：仅这类错误回退直连，权限错误不回退
function isRpcUnavailableError(error) {
  if (!error || isAccountDisabledError(error)) return false
  const code = errorCodeOf(error)
  if (code === 'PGRST202' || code === 'DATABASE_PGRST202') return true
  if (code === '42883' || code === 'DATABASE_42883') return true
  if (code === '404' || code === 'DATABASE_404') return true
  return /PGRST202|Could not find the function|function .* does not exist/i.test(String(error.message || ''))
}

async function callVaultRpc(name, params) {
  if (!cloud || typeof cloud.database.rpc !== 'function') {
    return { error: { code: 'PGRST202', message: 'rpc unavailable' } }
  }
  try {
    const res = await withTimeout(cloud.database.rpc(name, params), RPC_TIMEOUT_MS, name)
    return res || { error: { code: 'PGRST202', message: 'empty rpc response' } }
  } catch (e) {
    return { error: e }
  }
}

function rpcRows(data) {
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object') return [data]
  return []
}

// 识别停用后走既有挂起/踢人路径：答题中挂起，离开后登出，不进入普通失败重试
function handleAccountDisabled(error) {
  if (!isAccountDisabledError(error)) return false
  const s = getSession()
  if (!s) return true
  if (isAnsweringRoute()) {
    pendingAccountKick = { account: s.account, state: 'inactive' }
    schedulePendingKickCheck()
  } else {
    performAccountKick(s.account, 'inactive')
  }
  return true
}

async function readVaultRowDirect(s, layer) {
  const { data, error } = await withTimeout(
    cloud.database
      .from(TABLE)
      .select('cipher,iv,updated_at')
      .eq('vault_key', s.vaultKey)
      .eq('layer', layer)
      .maybeSingle(),
    RPC_TIMEOUT_MS,
    'vault row read'
  )
  if (error) {
    handleAccountDisabled(error)
    return { error }
  }
  return { data: data || null }
}

// 读一层：RPC 返回 o_cipher/o_iv/o_updated_at，映射回表字段名
async function readVaultRow(s, layer) {
  const rpc = await callVaultRpc(VAULT_READ_RPC, { p_vault_key: s.vaultKey, p_layer: layer })
  if (!rpc.error) {
    const row = rpcRows(rpc.data)[0]
    if (!row) return { data: null }
    return { data: { cipher: row.o_cipher, iv: row.o_iv, updated_at: row.o_updated_at } }
  }
  if (handleAccountDisabled(rpc.error)) return { error: rpc.error }
  if (!isRpcUnavailableError(rpc.error)) return { error: rpc.error }
  // B 阶段未部署/旧产物：静默回退直连
  return readVaultRowDirect(s, layer)
}

async function inspectCloudLayers(layers) {
  const s = getSession()
  const result = {}
  if (!s || !cloud || !layers.length) return result
  for (const layer of layers) {
    const read = await readVaultRow(s, layer)
    if (read.error) {
      result[layer] = 'unknown'
      continue
    }
    if (!read.data) {
      result[layer] = 'missing'
      continue
    }
    try {
      const payload = await decryptPayload(read.data.cipher, read.data.iv)
      result[layer] = payload && Object.keys(payload).length ? 'present' : 'empty'
    } catch (e) {
      // 解不开就不自动推送，交给 syncLayer 报错
      result[layer] = 'present'
    }
  }
  return result
}

// 匿名进度首次登录且云端为空时，给用户一次明确选择；取消/关闭一律按「从零开始」
function askMergeLocalProgress() {
  return new Promise((resolve) => {
    if (typeof uni === 'undefined' || typeof uni.showModal !== 'function') {
      resolve(false)
      return
    }
    uni.showModal({
      title: '发现本机进度',
      content: '本机有未绑定账号的答题进度。是否并入当前账号？选择「从零开始」后，本机进度会保留在本机备份中，不会上传。',
      confirmText: '并入本机',
      cancelText: '从零开始',
      success: (res) => resolve(!!res.confirm),
      fail: () => resolve(false)
    })
  })
}

// 本地层切换后同步刷新内存中的 store，否则页面仍显示上一账号的进度
function reloadLocalStores() {
  // 先闭麦再回灌：loadFromStorage 会触发 store 订阅，若不闭麦本标签会立刻整层写回并广播，
  // 和对端形成「保存-广播-重载」无限回环；同时开回灌窗口，闭麦期内的用户改动仍会补写
  markStoreReload(1500)
  try { useGameStore().loadFromStorage() } catch (e) { /* store 未就绪 */ }
  try { useUserStore().loadFromStorage() } catch (e) { /* store 未就绪 */ }
  try {
    const settingsStore = useSettingsStore()
    if (storage.getItem(STORAGE_KEYS.SETTINGS) !== null) settingsStore.loadFromStorage()
    else settingsStore.$patch(DEFAULT_SETTINGS)
    // 音量引擎在模块级单例里，不会随 store 回灌自己更新：换号后必须按新账号设置重设，
    // 否则会继续沿用上一账号的音量
    configureAudio({ sfxVolume: settingsStore.sfxVolume, bgmVolume: settingsStore.bgmVolume })
  } catch (e) { /* store 未就绪或音频引擎未初始化 */ }
  resetTabWritten()
}

function resetTabWritten() {
  LAYERS.forEach(({ key }) => {
    const local = readLocalLayer(key)
    tabWritten[key] = snapshotPayload(local.payload)
  })
}

// ==================== 同域双标签感知 ====================

function initChannel() {
  if (typeof BroadcastChannel === 'undefined') return
  try {
    channel = new BroadcastChannel(SYNC_CHANNEL)
    channel.onmessage = (event) => {
      const msg = event.data
      if (!msg || msg.tabId === TAB_ID) return
      if (msg.type === 'layer-saved') {
        // 这条广播是本标签上一次回灌后引发的回声：忽略，避免两端互相触发
        if (msg.echo) return
        if (isAutoSaveMuted()) return
        // 另一个标签写了本地存储：重新加载 store，避免本标签用旧内存状态整层覆盖
        scheduleStoreReload()
      } else if (msg.type === 'cloud-merged' && isLoggedIn()) {
        // 另一个标签刚把合并结果推上云：本标签拉一次，跟上 rev
        setTimeout(() => { syncLayer(msg.layer).catch(() => {}) }, 300)
      }
    }
  } catch (e) {
    channel = null
  }
}

function broadcast(type, extra) {
  if (!channel) return
  try {
    channel.postMessage({ type, tabId: TAB_ID, at: Date.now(), ...(extra || {}) })
  } catch (e) { /* 忽略 */ }
}

function scheduleStoreReload() {
  if (reloadTimer) clearTimeout(reloadTimer)
  reloadTimer = setTimeout(() => {
    reloadTimer = null
    reloadLocalStores()
  }, 200)
}

// ==================== 初始化 ====================

/**
 * 老存档就地补默认值：只补缺失字段，不覆盖已有内容，不产生任何云请求。
 */
function migrateLocalExtras() {
  // 1) 抢答赛最佳成绩（游戏层内字段）：只在已有游戏层时补字段，
  //    不凭空创建只有 sprintBest 的半截层，否则会形成残缺的云端 base。
  try {
    const game = dataManager.loadGame()
    const hasGame = game && Object.keys(game).length > 0
    if (hasGame && !game.sprintBest) {
      dataManager.saveGame({ ...game, sprintBest: normalizeSprintBest(game.sprintBest) })
    }
  } catch (e) { /* 忽略 */ }

  // 2) 每日一题
  if (!readExtraValue(EXTRA_BINDINGS[0])) writeExtraValue(EXTRA_BINDINGS[0], defaultExtra('daily'))
  // 3) 剧情收束
  if (!readExtraValue(EXTRA_BINDINGS[1])) writeExtraValue(EXTRA_BINDINGS[1], defaultExtra('story'))
  // 4) ste_meta（getMeta 会创建；这里补齐缺字段）
  try {
    const meta = normalizeAppMeta(dataManager.getMeta())
    dataManager.saveMeta(meta)
  } catch (e) { /* 忽略 */ }
  // 5) 顶层星星快照
  if (!readExtraValue(EXTRA_BINDINGS[3])) writeExtraValue(EXTRA_BINDINGS[3], defaultExtra('lastVolume'))
}

// 会话恢复后的账号状态校验：每次冷启动必查一次，切回前台按最小间隔补查。
// 只有「查询失败」才退避：unknown（超时/断网/空响应）10 分钟内不再重查；
// 成功结果不落盘，避免上一次的 active 压住下一次冷启动。
const ACCOUNT_CHECK_KEY = 'ste_account_check_v1'
const ACCOUNT_CHECK_UNKNOWN_MS = 10 * 60 * 1000
// 前后台频繁切换时的最小复查间隔（只约束前台触发，不影响冷启动）
const ACCOUNT_CHECK_FOREGROUND_MS = 60 * 1000
// 答题页挂起踢人后的轮询间隔，离开答题页即执行
const ACCOUNT_KICK_POLL_MS = 5000
let lastAccountCheckAt = 0
let pendingAccountKick = null
let pendingKickTimer = null

function readAccountCheck() {
  try {
    const raw = storage.getItem(ACCOUNT_CHECK_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && parsed.at ? parsed : null
  } catch (e) {
    return null
  }
}

function writeAccountCheck(account, state) {
  try {
    storage.setItem(ACCOUNT_CHECK_KEY, JSON.stringify({ account, state, at: Date.now() }))
  } catch (e) { /* 缓存写不进去只影响下次多查一次 */ }
}

function clearAccountCheck() {
  try {
    storage.removeItem(ACCOUNT_CHECK_KEY)
  } catch (e) { /* 忽略 */ }
}

// 当前是否停在答题页（关卡 / 冲刺）：停用不在本局中途打断，离开后再登出
function isAnsweringRoute() {
  try {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    const current = pages && pages.length ? pages[pages.length - 1] : null
    const route = (current && (current.route || (current.$page && current.$page.fullPath))) || ''
    return /packageQuiz\/(game|sprint)\//.test(route)
  } catch (e) {
    return false
  }
}

/**
 * 停用/不存在才踢人；超时、断网、空响应、字段缺失、非 JSON 一律保持登录态。
 * 踢人只清会话（signOut），本地学习数据不删不归档。
 * 查询失败按 unknown 退避；成功结果不缓存，保证下次冷启动一定重查。
 */
async function ensureAccountActive(account, options = {}) {
  if (!account) return
  const now = Date.now()
  if (options.source === 'foreground' && now - lastAccountCheckAt < ACCOUNT_CHECK_FOREGROUND_MS) return
  const cached = readAccountCheck()
  if (
    cached &&
    cached.account === account &&
    cached.state === 'unknown' &&
    now - cached.at < ACCOUNT_CHECK_UNKNOWN_MS
  ) return
  lastAccountCheckAt = now
  let result
  try {
    result = await fetchAccountState(account)
  } catch (e) {
    return
  }
  if (!result) return
  if (result.state === 'active') {
    clearAccountCheck()
    return
  }
  if (result.state !== 'inactive' && result.state !== 'missing') {
    // 网络类失败：保持登录态，10 分钟内不再重查
    writeAccountCheck(account, 'unknown')
    return
  }
  clearAccountCheck()
  const session = getSession()
  if (!isLoggedIn() || !session || session.account !== account) return
  if (isAnsweringRoute()) {
    pendingAccountKick = { account, state: result.state }
    schedulePendingKickCheck()
    return
  }
  await performAccountKick(account, result.state)
}

async function performAccountKick(account, state) {
  const session = getSession()
  if (!isLoggedIn() || !session || session.account !== account) return
  await signOut()
  try {
    uni.showModal({
      title: state === 'inactive' ? '账号已停用' : '账号不存在',
      content: state === 'inactive'
        ? '该账号已被管理员停用，本机已退出登录（这是账号状态，不是网络问题）。本机学习数据都还在，联系管理员恢复账号后重新登录即可继续。'
        : '该账号已不存在，本机已退出登录（这是账号状态，不是网络问题）。本机学习数据都还在，重新登录后即可继续。',
      showCancel: false,
      confirmText: '知道了'
    })
  } catch (e) { /* 提示失败不影响已退出登录 */ }
}

function schedulePendingKickCheck() {
  if (pendingKickTimer || typeof setInterval === 'undefined') return
  pendingKickTimer = setInterval(() => {
    if (!pendingAccountKick) {
      clearInterval(pendingKickTimer)
      pendingKickTimer = null
      return
    }
    if (isAnsweringRoute()) return
    flushPendingAccountKick()
    if (pendingKickTimer) {
      clearInterval(pendingKickTimer)
      pendingKickTimer = null
    }
  }, ACCOUNT_KICK_POLL_MS)
}

function flushPendingAccountKick() {
  if (!pendingAccountKick || isAnsweringRoute()) return
  const task = pendingAccountKick
  pendingAccountKick = null
  performAccountKick(task.account, task.state)
}

export async function initCloudSync() {
  if (initialized) return
  initialized = true

  // 冷启动重置连续失败计数：上一轮达到上限的层在本次启动重新获得重试机会
  syncState.attempts = {}
  persistSyncState()

  // 先做本地补字段（未登录也可用，0 云请求）
  migrateLocalExtras()
  if (!ensureCloud()) return

  setLayerSavedHook(onLayerSaved)
  setLayerBeforeSaveHook(onLayerBeforeSave)
  setLayerDirtyHook(onLayerDirty)
  setLayerBaselineHook(onLayerBaseline)
  initChannel()
  bindLifecycle()
  startPolling()
  resetTabWritten()

  // 恢复上次登录（保存的是派生密钥，不是密码）
  const s = await restoreSession()
  emitStateChange()

  if (s) {
    // 登录流程在「云端已有进度，是否覆盖」弹窗处被杀时，会话已落盘但本地层归属还没切换：
    // 之后每次启动都因归属不符静默跳过推送。这里补跑一次换号，把归属修正到当前账号。
    repairOwnerAfterRestore(s.account)
    // 登录态账号：1.6.6 一次性清零收藏（未登录账号不触发，本机匿名档不受影响）
    applyV166CollectionReset()
    // 恢复会话时把本机数据归属补齐到该账号（老版本升级后没有归属标记）
    if (!readLastAccount()) writeLastAccount(s.account)
    // C1 手动模式：启动只恢复本地会话，不做账号校验、不自动拉取/推送。
    // 账号停用校验、四层同步都推迟到用户显式点「备份到云 / 从云恢复」。
    if (AUTO_SYNC_ENABLED) {
      // 恢复会话后校验一次账号状态（停用/不存在才踢；网络类失败一律不动）
      ensureAccountActive(s.account)
      // 启动后静默合并一次（拉取其他设备的新数据 / 补推本地未同步变更）
      setTimeout(() => { syncAllLayers() }, 1500)
    }
  }
}

/**
 * 1.6.6 一次性清零：只对登录态账号生效，只清 companionCollection 整层。
 * 幂等由 collectionResetAt 代际保证：重复启动/重复登录不会再清。
 * 清零后本地代际变新，合并时旧代际的云端收藏会被整层判废，推送随后把云端一起清空。
 */
function applyV166CollectionReset() {
  if (!isLoggedIn()) return
  try {
    const acc = (getSession() || {}).account || ''
    const r = useUserStore().resetCollectionForV166(acc)
    if (r && (r.cleared || r.stamped)) emitStateChange()
  } catch (e) {
    console.warn('[CloudSync] 1.6.6 收藏清零失败', e)
  }
}

function onLayerSaved(key) {
  const entry = LAYERS.find((l) => l.key === key)
  if (!entry) return
  // 无论是否登录都记录归属：登出后匿名写入也不能把上一账号的层算成新账号的
  if (!applyingRemote) recordLayerOwner(key)
  broadcast('layer-saved', { layer: entry.layer, key, remote: applyingRemote, echo: isAutoSaveMuted() })
  if (applyingRemote || !isLoggedIn()) return
  // 拉取云端后 reloadLocalStores 会触发 store 的自动保存（pinia 持久化插件），
  // 这类写回内容与 base 完全一致；若仍标记待同步，会和推送形成每 10 秒一次的循环。
  const s = getSession()
  const meta = s ? readLayerMeta(s.account, entry.layer) : null
  const current = readLocalLayer(key).payload
  // base 是整层完整 payload（含扩展字段），四层存储里不含它们，比较前要先剥掉
  if (meta && meta.base && deepEqual(current, stripExtras(entry.layer, meta.base))) return
  markPending(entry.layer)
}

function onLayerDirty(layer) {
  if (applyingRemote) return
  // 扩展字段也记录归属，换号时才能随层一起归档
  EXTRA_BINDINGS.forEach((binding) => {
    if (binding.layer !== layer) return
    if (storage.getItem(binding.key) !== null) recordStorageOwner(binding.key)
  })
  if (!isLoggedIn()) return
  markPending(layer)
}

function markPending(layer) {
  if (!syncState.pending.includes(layer)) {
    syncState.pending.push(layer)
    persistSyncState()
  }
  emitStateChange()
  schedulePush()
}

/**
 * 事务写穿后的基线同步：transactLayer 直接写 localStorage 绕过了写前合并，
 * 这里把本标签的 tabWritten 更新为刚写入的内容，后续普通保存才不会重复计算金币差值。
 */
function onLayerBaseline(key, data) {
  tabWritten[key] = snapshotPayload(data)
}

/**
 * 写前钩子：若共享 localStorage 里的层已被另一个标签改写，先把两边三方合并再落盘，
 * 避免后写标签用旧内存状态整层覆盖先写标签。
 */
// 写盘前先把周常账本与落盘值对齐：
// - 正常情况：写本条与落盘中较晚的周键，旧标签存盘不得把周键降回上一周；
// - 检测到回拨（当前周早于任一侧周键）：一律写当前周并把已领条目迁过来，本地不残留未来周键；
// - 本条已进入新的一周：旧周账本整层丢弃，避免跨周后复活上周已领。
function mergeWeeklyLedgerOnSave(data, prev) {
  if (!data || !prev) return data
  const dataKey = typeof data.weeklyKey === 'string' ? data.weeklyKey : ''
  const prevKey = typeof prev.weeklyKey === 'string' ? prev.weeklyKey : ''
  if (!prevKey) return data
  const dataIds = Array.isArray(data.weeklyClaimed) ? data.weeklyClaimed : []
  const prevIds = Array.isArray(prev.weeklyClaimed) ? prev.weeklyClaimed : []
  const currentKey = getLocalWeekKey()
  // 回拨：任一侧周键晚于当前周，统一夹到当前周并把已领条目迁移过来
  if (currentKey && ((dataKey && dataKey > currentKey) || prevKey > currentKey)) {
    const mergedIds = Array.from(new Set([...dataIds, ...prevIds]))
    if (dataKey === currentKey && mergedIds.length === dataIds.length) return data
    return { ...data, weeklyKey: currentKey, weeklyClaimed: mergedIds }
  }
  // 本条已进入新周：落盘旧周账本丢弃（本周刚重置，不能复活上周已领）
  if (dataKey && dataKey > prevKey) return data
  // 本条更早（旧标签/老存档）：跟随落盘的更晚周键与其账本，不降键，也不把旧周已领并进新周
  if (dataKey < prevKey) {
    return { ...data, weeklyKey: prevKey, weeklyClaimed: prevIds }
  }
  // 同周：并集，避免旧标签整层覆盖另一标签的领取
  const mergedIds = Array.from(new Set([...dataIds, ...prevIds]))
  if (mergedIds.length === dataIds.length) return data
  return { ...data, weeklyClaimed: mergedIds }
}

// 写盘前补齐按日统计：旧客户端或不带该字段的写入不能把本地已有统计清空，
// 按端取较大值合并（同端重复推送不翻倍）
function mergeDailyStatsOnSave(data, prev) {
  if (!data || !prev) return data
  // 备份恢复的写盘直接以恢复值为准，不做按端取大
  if (suppressDailyMaxMerge) return data
  // 本地写盘不删任何账号的桶（退出登录/换号都要保留），只与落盘值按端取大补齐
  const merged = mergeDailyStats(data.dailyStats, prev.dailyStats)
  if (!Object.keys(merged).length) return data
  return { ...data, dailyStats: merged }
}

function onLayerBeforeSave(key, data, prev) {
  const entry = LAYERS.find((l) => l.key === key)
  if (!entry) return data
  if (entry.layer === 'game') {
    data = mergeWeeklyLedgerOnSave(data, prev)
    data = mergeDailyStatsOnSave(data, prev)
  }
  if (applyingRemote || !prev) {
    tabWritten[key] = snapshotPayload(data)
    return data
  }
  const last = tabWritten[key]
  if (last === undefined) {
    tabWritten[key] = snapshotPayload(data)
    return data
  }
  if (deepEqual(prev, last)) {
    tabWritten[key] = snapshotPayload(data)
    return data
  }
  // prev 是另一标签刚写入的内容，last 是本标签上次写/看到的内容（作为共同祖先）
  const merged = stripExtras(entry.layer, mergeLayerPayload(entry.layer, last, data, prev))
  tabWritten[key] = snapshotPayload(merged)
  scheduleStoreReload()
  return merged
}

function schedulePush() {
  // C1 手动模式：写盘只累积 pending，不启动任何自动推送定时器
  if (!AUTO_SYNC_ENABLED) return
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(() => { pushPending() }, PUSH_DEBOUNCE_MS)
}

async function flushPending() {
  // C1 手动模式：切后台/断网恢复都不自动推；仅显式备份会调用 pushLayer
  if (!AUTO_SYNC_ENABLED) return
  if (pushTimer) {
    clearTimeout(pushTimer)
    pushTimer = null
  }
  await pushPending()
}

// ==================== 云端读写 ====================

function packPayload(payload, rev, updatedAtByServer) {
  return {
    ...payload,
    _rev: rev,
    _epoch: DATA_EPOCH,
    _updatedAtByServer: updatedAtByServer || null
  }
}

function unpackPayload(payload) {
  const data = { ...(payload || {}) }
  const rev = Number(data._rev) || 0
  const epoch = Number(data._epoch) || 0
  const updatedAtByServer = data._updatedAtByServer || null
  delete data._rev
  delete data._epoch
  delete data._updatedAtByServer
  return { rev, epoch, data, updatedAtByServer }
}

async function fetchCloudLayer(s, layer) {
  const read = await readVaultRow(s, layer)
  if (read.error) return { error: read.error }
  if (!read.data) return { exists: false }
  const row = read.data
  let unpacked
  try {
    unpacked = unpackPayload(await decryptPayload(row.cipher, row.iv))
  } catch (e) {
    return { exists: true, decryptError: true, updatedAt: row.updated_at }
  }
  return {
    exists: true,
    rev: unpacked.rev,
    epoch: unpacked.epoch,
    // 只有「明确低于当前代际」才算旧代际；密文里没有 _epoch（更老的客户端写入）按 0 处理，
    // 不能整层判废——否则旧设备新产生的答题记录会在下次同步时被无声丢弃。
    // 这类行走正常的按 rev 三方合并，写回时由 packPayload 补上当前代际。
    stale: unpacked.epoch > 0 && isStaleEpoch(unpacked.epoch),
    data: unpacked.data,
    updatedAtByServer: row.updated_at,
    updatedAt: row.updated_at
  }
}

async function writeCloudLayer(s, layer, payload, rev) {
  let encrypted
  try {
    encrypted = await encryptPayload(packPayload(payload, rev))
  } catch (e) {
    return { ok: false, error: '本地数据加密失败，请重新登录后重试' }
  }
  // updated_at 由服务端 now() 生成，不再传客户端时钟
  const rpc = await callVaultRpc(VAULT_WRITE_RPC, {
    p_vault_key: s.vaultKey,
    p_layer: layer,
    p_cipher: encrypted.cipher,
    p_iv: encrypted.iv
  })
  if (!rpc.error) return { ok: true }
  if (handleAccountDisabled(rpc.error)) {
    return { ok: false, error: '账号已停用，已停止同步', disabled: true }
  }
  if (!isRpcUnavailableError(rpc.error)) return { ok: false, error: describeError(rpc.error) }
  // B 阶段未部署/旧产物：静默回退直连，且只写一次
  const { error } = await withTimeout(
    cloud.database
      .from(TABLE)
      .upsert(
        {
          vault_key: s.vaultKey,
          layer,
          cipher: encrypted.cipher,
          iv: encrypted.iv,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'vault_key,layer' }
      ),
    RPC_TIMEOUT_MS,
    'vault row write'
  )
  if (error) {
    handleAccountDisabled(error)
    return { ok: false, error: describeError(error) }
  }
  return { ok: true }
}

// ==================== 推送 / 拉取 / 合并 ====================

/**
 * 写后回读校验：另一个标签/设备在本次写入前后插进来的内容会被重新合并并重写。
 *
 * 注意：REST 读存在短时延迟，刚写入后可能读到上一 rev（表现为 rev 落后）。
 * 旧逻辑把这当成冲突继续重写，导致同一层 rev 连续膨胀且最终仍报冲突失败。
 * 现在：读落后 → 短暂延迟重读一次；仍落后就认定「本次写入已生效」，
 * 因为其他写者只会写更高的 rev，不会写回低 rev。
 */
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// 恢复优先只覆盖备份里实际出现的「日期+设备」桶：整份替换会把另一端在此期间产生的
// 同日其它设备桶一并丢掉（另一端 120 的按日统计被压回恢复时点的 30）。
function applyRestoreStats(mergedStats, restoreStats) {
  return overlayDailyStats(mergedStats, restoreStats)
}

// 恢复值是否已经落进这份内容：恢复涉及的每个日期+设备桶都不低于恢复值
function restoreStatsApplied(stats, restoreStats) {
  const target = normalizeDailyStats(stats)
  const source = normalizeDailyStats(restoreStats)
  return Object.keys(source).every((key) => {
    const devices = target[key] && target[key].devices
    if (!devices) return false
    return Object.keys(source[key].devices).every((deviceId) => {
      const a = devices[deviceId]
      const b = source[key].devices[deviceId]
      if (!a) return false
      return (Number(a.answered) || 0) >= (Number(b.answered) || 0)
        && (Number(a.correct) || 0) >= (Number(b.correct) || 0)
        && (Number(a.exams) || 0) >= (Number(b.exams) || 0)
        && (!!a.studied || !b.studied)
    })
  })
}

async function writeWithVerify(s, entry, payload, startRev, roundBase, options = {}) {
  let data = payload
  let base = roundBase
  let rev = startRev
  // 备份恢复的按日统计：每次因更高 rev 重合并后都要重新压回去，
  // 否则 mergeLayerPayload 的按端取大会把恢复值抬回旧值
  const restoreStats = options.dailyRestore || null
  const applyRestore = (next) => {
    if (!restoreStats || entry.layer !== 'game' || !next) return next
    return { ...next, dailyStats: applyRestoreStats(next.dailyStats, restoreStats) }
  }
  const applied = () => !!restoreStats && restoreStatsApplied(data && data.dailyStats, restoreStats)
  for (let round = 0; round < MAX_WRITE_ROUNDS; round++) {
    const write = await writeCloudLayer(s, entry.layer, data, rev)
    if (!write.ok) return { ok: false, error: write.error }
    let read = await fetchCloudLayer(s, entry.layer)
    if (read.error) {
      // 写入已被服务端接受（write.ok），回读失败不能当成写失败：
      // 否则 base 不推进，下一轮仍用旧 base 做 local + remote - base，把已上云的增量再加一次。
      if (isAccountDisabledError(read.error)) return { ok: false, error: describeError(read.error) }
      return { ok: true, rev, data, restoredApplied: applied(), updatedAtByServer: null, readbackFailed: true }
    }
    if (read.decryptError) return { ok: false, error: '云端数据无法解密，可能是密码已重置，请联系管理员' }

    if (read.stale) {
      // 旧代际设备并发上行：不合并，直接用本地新档以更高 rev 覆盖
      rev = Math.max(rev, read.rev || 0) + 1
      base = {}
      continue
    }

    if (read.rev > rev) {
      // 确有另一个写者写了更高版本：以刚读到的云端内容为新的 base，重新三方合并
      data = applyRestore(mergeLayerPayload(entry.layer, base, data, read.data))
      rev = read.rev + 1
      base = read.data
      continue
    }

    if (read.rev < rev) {
      // 读落后：延迟后重读，仍落后则视为写入已生效，留给下一次同步用 rev 对比
      await wait(400)
      read = await fetchCloudLayer(s, entry.layer)
      if (read.error) {
        if (isAccountDisabledError(read.error)) return { ok: false, error: describeError(read.error) }
        // 同上：本次写入已被接受，只是确认读失败；按成功推进 base，避免重复计数
        return { ok: true, rev, data, restoredApplied: applied(), updatedAtByServer: null, readbackFailed: true }
      }
      if (read.exists && read.rev > rev) {
        data = applyRestore(mergeLayerPayload(entry.layer, base, data, read.data))
        rev = read.rev + 1
        base = read.data
        continue
      }
      return { ok: true, rev, data, restoredApplied: applied(), updatedAtByServer: read.exists ? read.updatedAtByServer : null }
    }

    // 同 rev：内容一致即成功；不一致说明同版本被并发改写，按冲突再合并一次
    if (contentHash(read.data) === contentHash(data)) {
      return { ok: true, rev, data, restoredApplied: applied(), updatedAtByServer: read.updatedAtByServer }
    }
    await wait(300)
    read = await fetchCloudLayer(s, entry.layer)
    if (read.error) return { ok: false, error: describeError(read.error) }
    if (read.exists && read.rev === rev && contentHash(read.data) === contentHash(data)) {
      return { ok: true, rev, data, restoredApplied: applied(), updatedAtByServer: read.updatedAtByServer }
    }
    if (read.exists) {
      data = applyRestore(mergeLayerPayload(entry.layer, base, data, read.data))
      rev = Math.max(rev, read.rev) + 1
      base = read.data
    }
  }
  return { ok: false, error: '同步冲突重试失败，稍后自动重试', rev }
}

async function pushLayer(layer) {
  const entry = LAYERS.find((l) => l.layer === layer)
  const s = getSession()
  if (!entry || !s) return false

  // 归属不是当前账号的层绝不上传，避免把别人的进度写成自己的初始数据
  const owner = layerOwner(entry.key)
  if (owner !== s.account) return false

  // 损坏层不同步：readLocalLayer 解析失败会退化成空档，参与三方合并会把计数项结算成 0
  // 并整层推上云。这里直接只读跳过，不合并、不写 meta、不动云端；恢复后下一轮同步自动重新对齐。
  if (probeLayerDamaged(entry.key)) {
    lastError = '本机存档损坏，该层已暂停同步'
    emitStateChange()
    return true
  }

  const local = composeLocalPayload(entry)
  const meta = readLayerMeta(s.account, layer)
  let merged
  let cloud
  try {
    cloud = await fetchCloudLayer(s, layer)
  } catch (e) {
    lastError = '网络异常，稍后自动重试'
    emitStateChange()
    return false
  }
  if (cloud.error) {
    lastError = describeError(cloud.error)
    emitStateChange()
    return false
  }
  if (cloud.decryptError) {
    lastError = '云端数据无法解密，可能是密码已重置，请联系管理员'
    emitStateChange()
    return false
  }

  let roundBase = null
  let startRev = meta.rev + 1
  if (cloud.stale) {
    // 云端是旧代际：整层判废，以本地新档为准覆盖写
    merged = local.data
    startRev = Math.max(cloud.rev || 0, meta.rev || 0) + 1
    roundBase = {}
  } else if (!cloud.exists) {
    merged = local.data
    startRev = Math.max(meta.rev, 0) + 1
    roundBase = {}
  } else {
    const base = meta.base
    startRev = Math.max(cloud.rev, meta.rev) + 1
    roundBase = cloud.data
    if (base) {
      merged = mergeLayerPayload(layer, base, local.data, cloud.data)
    } else {
      // 老版本云端行没有 rev/base：只做一次时间戳兜底，随后全部改按 rev 合并
      const localAt = local.updatedAt || 0
      const cloudAt = new Date(cloud.updatedAt).getTime() || 0
      merged = localAt > cloudAt ? local.data : cloud.data
      // 整层取用云端时，通用/专属残片不能低于本地：历史版本曾把空残片整层写回本地。
      // 这里只保护「老版本行」这一整层覆盖路径；正常三方合并由 mergeCollection 负责。
      if (layer === 'user' && merged === cloud.data) {
        merged = {
          ...merged,
          companionCollection: protectCollectionSnapshot(
            merged.companionCollection,
            local.data.companionCollection
          )
        }
      }
    }
  }

  // 恢复优先：首次推送强制使用恢复后的按日统计。
  // 已知取舍：换号/退出会清掉标记（见 signOut 与换号分支），此时尚未推送的恢复值失去优先，
  // 只能等用户重新恢复一次。
  const restoreStats = layer === 'game' && isDailyRestorePending(getAccountScope(), s.account)
    ? (local.data.dailyStats || null)
    : null
  // 只把备份里出现的桶压回恢复值，另一端其它设备桶继续保留
  if (restoreStats) merged = { ...merged, dailyStats: applyRestoreStats(merged.dailyStats, restoreStats) }

  if (!cloud.stale && cloud.exists && deepEqual(merged, cloud.data)) {
    // 拉取云端期间本地可能又写了新数据：此时不能用旧的云端结果覆盖本地
    const after0 = composeLocalPayload(entry)
    if (!deepEqual(after0.data, local.data)) {
      writeLayerMeta(s.account, layer, {
        rev: Math.max(cloud.rev, meta.rev),
        base: local.data,
        updatedAtByServer: cloud.updatedAtByServer,
        hash: contentHash(local.data)
      })
      markPending(layer)
      return true
    }
    // 云端已包含全部内容，不需要写：只更新本地版本记录
    writeLayerMeta(s.account, layer, {
      rev: Math.max(cloud.rev, meta.rev),
      base: cloud.data,
      updatedAtByServer: cloud.updatedAtByServer,
      hash: contentHash(cloud.data)
    })
    if (!deepEqual(local.data, cloud.data)) {
      backupLocalLayer(entry.key, local.data)
    }
    applyRemoteLayer(entry, cloud.data)
    // 云端内容已落到本地存储，必须同步刷新内存 store：否则下一次答题会用旧内存状态
    // 覆盖刚拉下来的进度（跨设备时 BroadcastChannel 不可达，只能在本机刷新）
    reloadLocalStores()
    syncState.lastSyncAt[layer] = Date.now()
    lastError = null
    clearPending(layer, true)
    if (layer === 'game' && (!restoreStats || restoreStatsApplied(cloud.data.dailyStats, restoreStats))) clearDailyRestorePending()
    return true
  }

  const result = await writeWithVerify(s, entry, merged, startRev, roundBase, { dailyRestore: restoreStats })
  if (!result.ok) {
    // 写失败：保留恢复标记，下次推送继续按恢复值写
    lastError = result.error
    emitStateChange()
    return false
  }

  lastError = null
  syncState.lastSyncAt[layer] = Date.now()
  clearPending(layer, false)
  // 只有恢复值真的落进云端才清标记；被云端更高版本覆盖时保留，供下次重试
  if (layer === 'game' && (!restoreStats || result.restoredApplied)) clearDailyRestorePending()

  // 写入期间本地又有新答题：本地没回写云端结果，base 只能推进到本次推送的快照
  // （快照是本地与云端结果的共同祖先）；若写成云端结果，下一次合并会把本地新增算成负增量。
  const after = composeLocalPayload(entry)
  if (!deepEqual(after.data, local.data)) {
    writeLayerMeta(s.account, layer, {
      rev: result.rev,
      base: local.data,
      updatedAtByServer: result.updatedAtByServer,
      hash: contentHash(local.data)
    })
    markPending(layer)
    broadcast('cloud-merged', { layer })
    return true
  }

  // 本地落地必须早于 meta：meta.base 的含义是「本机存储已经是这份内容」。
  // 反过来先写 meta，一旦本地写失败/进程中断，下一轮会把旧的本地值当成改动，
  // 用 base=云端结果做 l+r-b 计数合并，同一段增量被结算两次（或把水位回退）。
  applyRemoteLayer(entry, result.data)
  writeLayerMeta(s.account, layer, {
    rev: result.rev,
    base: result.data,
    updatedAtByServer: result.updatedAtByServer,
    hash: contentHash(result.data)
  })
  reloadLocalStores()
  broadcast('cloud-merged', { layer })
  return true
}

function clearPending(layer, persistOnly) {
  syncState.pending = syncState.pending.filter((l) => l !== layer)
  // 该层已与云端对齐：其他标签记的同层标记也一并清掉，否则它们会一直留在队列里
  clearTabPending(layer)
  persistSyncState()
  emitStateChange()
}

// 旧版客户端最后写入云端时不认识后加的字段：整层采纳会让 normalizeLayerPayload
// 把这些字段补成默认空值（卡面笔记变 {}、主题与重复金币日帽丢失、每日计划领取标记被打回 false），
// 且同时写成本机与云端的新基线。这里只补云端缺失的顶层字段，已有字段仍以云端为准。
function fillMissingFields(cloudData, localData) {
  const out = { ...(cloudData || {}) }
  let changed = false
  Object.keys(localData || {}).forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(out, key)) return
    out[key] = localData[key]
    changed = true
  })
  return { data: out, changed }
}

async function adoptCloudLayer(s, entry, cloud) {
  const local = composeLocalPayload(entry)
  const meta = readLayerMeta(s.account, entry.layer)
  let payload = cloud.data
  let needPush = false
  // 代际判废：云端还停在清零前的旧代际时，不得整层覆盖本地新一代收藏。
  // 否则「本地无改动 → 直接采信云端」这条快路径会把清零后的旧收藏写回来。
  if (entry.layer === 'user' && collectionResetAtOf(cloud.data) < collectionResetAtOf(local.data)) {
    payload = mergeLayerPayload(entry.layer, meta.base || {}, local.data, cloud.data)
    needPush = true
  } else if (entry.layer === 'user' && !cloud.rev) {
    // 老版本云端行没有 rev/base，只能整层取用：纯整层覆盖会丢掉本机新抽到、尚未上云的收集件，
    // 所以收藏快照先按保护规则取并集（owned 并集 + 残片/台账/保底不回退），有变化再把合并结果推回云端
    const guarded = protectCollectionSnapshot(cloud.data.companionCollection, local.data.companionCollection)
    if (!deepEqual(guarded, normalizeCollection(cloud.data.companionCollection))) {
      payload = { ...payload, companionCollection: guarded }
      needPush = true
    }
  }
  // 有同步基线才说明本地这份是该账号在本机的旧内容，可用来补云端缺失字段；
  // 首次绑定（无 base）时保持整层云端优先，避免把新设备默认值写进云端。
  if (meta.base) {
    const filled = fillMissingFields(payload, local.data)
    if (filled.changed) {
      payload = filled.data
      needPush = true
    }
  }
  backupLocalLayer(entry.key, local.data)
  applyRemoteLayer(entry, payload)
  writeLayerMeta(s.account, entry.layer, {
    rev: Math.max(cloud.rev, 1),
    base: payload,
    updatedAtByServer: cloud.updatedAtByServer,
    hash: contentHash(payload)
  })
  syncState.lastSyncAt[entry.layer] = Date.now()
  syncState.pending = syncState.pending.filter((l) => l !== entry.layer)
  clearTabPending(entry.layer)
  lastError = null
  persistSyncState()
  // 拉取后立刻刷新内存 store：否则后续任何一次 store 保存都会用旧内存内容覆盖刚落地的新数据
  reloadLocalStores()
  emitStateChange()
  // 云端仍是旧代际：合并结果（新一代）要尽快推回去，把云端也换代
  if (needPush) markPending(entry.layer)
}

async function syncLayer(layer, options = {}) {
  const {
    preferCloud = false,
    pushIfCloudMissing = true,
    forcePushLayers = null
  } = options
  const entry = LAYERS.find((l) => l.layer === layer)
  const s = getSession()
  if (!entry || !s) return

  // 损坏层不参与同步（含强制推送/首绑并入）：只读保留云端值，恢复后下一轮再对齐
  if (probeLayerDamaged(entry.key)) {
    lastError = '本机存档损坏，该层已暂停同步'
    emitStateChange()
    return
  }

  // 用户在首绑时明确选择「并入本机进度」的层，直接以本地为准上传
  if (forcePushLayers && forcePushLayers.has(layer)) {
    if (composeLocalPayload(entry).data) await pushLayer(layer)
    return
  }

  let cloud
  try {
    cloud = await fetchCloudLayer(s, layer)
  } catch (e) {
    lastError = '网络异常，稍后自动重试'
    emitStateChange()
    return
  }
  if (cloud.error) {
    lastError = describeError(cloud.error)
    emitStateChange()
    return
  }
  if (cloud.decryptError) {
    lastError = '云端数据无法解密，可能是密码已重置，请联系管理员'
    emitStateChange()
    return
  }

  if (cloud.stale) {
    // 旧代际存档不参与合并，直接由本地新档覆盖
    await pushLayer(layer)
    return
  }

  if (!cloud.exists) {
    const canPush = typeof pushIfCloudMissing === 'function'
      ? pushIfCloudMissing(layer)
      : !!pushIfCloudMissing
    if (canPush) {
      await pushLayer(layer)
    } else {
      // 首绑且用户选择「从零开始」：云端暂无该层，本次不推送，但要把待同步标记清掉，
      // 否则界面会一直显示「待同步」。之后产生真实进度时会走 pushLayer 正常上传。
      const meta = readLayerMeta(s.account, layer)
      if (!meta.base) {
        writeLayerMeta(s.account, layer, {
          rev: 0,
          base: composeLocalPayload(entry).data,
          updatedAtByServer: null,
          hash: ''
        })
      }
      syncState.lastSyncAt[layer] = Date.now()
      clearPending(layer, true)
    }
    return
  }

  if (preferCloud) {
    await adoptCloudLayer(s, entry, cloud)
    return
  }

  const local = composeLocalPayload(entry)
  const meta = readLayerMeta(s.account, layer)
  const hasBase = !!meta.base
  const localChanged = hasBase
    ? !deepEqual(local.data, meta.base)
    : (meta.rev > 0 ? !deepEqual(local.data, cloud.data) : null)
  const cloudChanged = hasBase ? !deepEqual(cloud.data, meta.base) : true

  if (hasBase) {
    if (!localChanged) {
      if (cloudChanged) await adoptCloudLayer(s, entry, cloud)
      else {
        writeLayerMeta(s.account, layer, {
          rev: Math.max(cloud.rev, meta.rev),
          base: cloud.data,
          updatedAtByServer: cloud.updatedAtByServer,
          hash: contentHash(cloud.data)
        })
        syncState.lastSyncAt[layer] = Date.now()
        // 不要在这里清 pending：另一个标签可能刚写入共享存储（本标签读到的还是旧值），
        // 交给 pushLayer 做一次「读-合并-写后校验」，它会自行清理。
        if (syncState.pending.includes(layer)) schedulePush()
      }
      return
    }
    // 本地有变更 → 交给 pushLayer（内部会与云端三方合并、写后校验）
    await pushLayer(layer)
    return
  }

  if (cloud.rev === 0 && meta.rev === 0) {
    // 升级后的首次同步：云端旧行没有 rev，只做一次时间戳兜底
    const localAt = local.updatedAt || 0
    const cloudAt = new Date(cloud.updatedAt).getTime() || 0
    if (localAt > cloudAt) await pushLayer(layer)
    else await adoptCloudLayer(s, entry, cloud)
    return
  }
  await pushLayer(layer)
}

function isOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

async function pushPending() {
  if (!isLoggedIn() || syncState.pending.length === 0 || flushing) return
  // 断网不发起请求：保持队列，等 online 事件按顺序补推
  if (isOffline()) return
  flushing = true
  const layers = syncState.pending.slice()
  let attempted = 0
  try {
    for (const layer of layers) {
      if (!isLoggedIn() || isOffline()) break
      if (!syncState.pending.includes(layer)) continue
      // 连续失败达到上限：保留 pending 不回退，等下一次冷启动或联网恢复再试
      if ((syncState.attempts[layer] || 0) >= MAX_PUSH_RETRIES) continue
      attempted++
      const ok = await pushLayer(layer)
      if (ok) {
        delete syncState.attempts[layer]
      } else {
        syncState.attempts[layer] = (syncState.attempts[layer] || 0) + 1
      }
    }
  } finally {
    flushing = false
  }
  if (attempted) {
    syncState.stats.pushCycles += 1
    syncState.stats.lastPushAt = Date.now()
  }
  persistSyncState()
  emitStateChange()
}

/**
 * 生命周期触发：切回前台做一次全量合并；切后台/退出页面把待同步队列推掉。
 * 未登录时全部短路，不产生任何云请求。
 * C1 手动模式：不挂任何生命周期监听，避免切前台/切后台/断网恢复自动点亮窗口。
 */
function bindLifecycle() {
  if (!AUTO_SYNC_ENABLED) return
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') foregroundSync()
    else flushPending()
  })
  // pagehide 覆盖关闭标签页/切后台；Safari 优先用 pagehide 而非 unload
  window.addEventListener('pagehide', () => { flushPending() })
  // 断网恢复：清空连续失败计数后按队列顺序补推，pending 不因失败被丢弃
  window.addEventListener('online', () => {
    if (!isLoggedIn()) return
    syncState.attempts = {}
    persistSyncState()
    flushPending()
  })
}

function foregroundSync() {
  if (!AUTO_SYNC_ENABLED) return
  if (!isLoggedIn() || !cloud) return
  // 切回前台补一次账号状态检查（受 60s 最小间隔与失败退避约束，不阻塞同步）
  const session = getSession()
  if (session) ensureAccountActive(session.account, { source: 'foreground' })
  const now = Date.now()
  // 前后台快速切换时避免重复全量拉取
  if (now - lastForegroundAt < FOREGROUND_MIN_INTERVAL_MS) return
  lastForegroundAt = now
  syncAllLayers().catch(() => {})
}

function startPolling() {
  if (!AUTO_SYNC_ENABLED) return
  if (pollTimer || typeof setInterval === 'undefined') return
  pollTimer = setInterval(() => {
    // 答题页挂起的停用踢人：离开答题页后由这条兜底路径执行
    flushPendingAccountKick()
    // 兜底轮询只看本地待同步队列：有变化才推，无变化 0 请求
    if (!isLoggedIn() || syncState.pending.length === 0) return
    pushPending().catch(() => {})
  }, POLL_INTERVAL_MS)
}

async function syncAllLayers(options = {}) {
  if (!isLoggedIn() || !cloud) return
  for (const entry of LAYERS) {
    if (!isLoggedIn()) break
    await syncLayer(entry.layer, options)
  }
}

export async function syncNow() {
  if (!ensureCloud()) return { success: false, error: lastError }
  if (!isLoggedIn()) {
    lastError = '未登录，无法同步'
    emitStateChange()
    return { success: false, error: '未登录' }
  }
  await syncAllLayers()
  return { success: !lastError, error: lastError }
}

/**
 * C1 手动备份：把当前本机四层逐层推送到云端。
 * 复用 pushLayer 的三方合并：本机新增进度不会丢，云端已有内容也不会被整层盲覆盖。
 * 不做任何自动重试；失败由用户再次点击触发。
 */
export async function backupAllLayersToCloud() {
  if (!ensureCloud()) return { success: false, error: lastError || '云服务不可用' }
  const s = getSession()
  if (!s || !isLoggedIn()) return { success: false, error: '未登录' }

  // 手动操作才做一次账号校验：停用/不存在的账号不允许再写云端
  await ensureAccountActive(s.account)
  if (!getSession()) return { success: false, error: '账号已停用，已退出登录' }

  // 归属不是当前账号的层不能上传，避免把别人的进度写成自己的云端初始数据；
  // 尚未落盘的层没有归属标记，按当前账号处理
  const foreign = LAYERS.find((entry) => {
    const owner = layerOwner(entry.key)
    return owner && owner !== s.account
  })
  if (foreign) {
    return { success: false, error: `本机「${foreign.layer}」存档不属于当前账号，请重新登录后再备份` }
  }

  const layers = []
  for (const entry of LAYERS) {
    let ok = false
    try {
      ok = await pushLayer(entry.layer)
    } catch (e) {
      console.error('[CloudSync] 手动备份异常', entry.layer, e)
      ok = false
    }
    if (!ok) {
      return { success: false, error: lastError || `「${entry.layer}」备份失败`, layers }
    }
    layers.push(entry.layer)
  }

  try { dataManager.markBackupDone() } catch (e) { /* 提醒时间写失败不影响备份结果 */ }
  return { success: true, layers, at: Date.now() }
}

/**
 * C1 手动恢复：先用云端四层覆盖本机，失败则回滚到恢复前快照。
 * 恢复前把本机四层各存一份到「本机备份」槽，个人页的「从备份恢复」可直接退回。
 * 复用 adoptCloudLayer 的字段补全与代际保护，不改合并算法。
 */
export async function restoreAllLayersFromCloud() {
  if (!ensureCloud()) return { success: false, error: lastError || '云服务不可用' }
  const s = getSession()
  if (!s || !isLoggedIn()) return { success: false, error: '未登录' }

  await ensureAccountActive(s.account)
  if (!getSession()) return { success: false, error: '账号已停用，已退出登录' }

  // 先只读拉取，确认云端确实有数据再动本机；避免云端为空时白覆盖一次
  const rows = []
  for (const entry of LAYERS) {
    let cloud
    try {
      cloud = await fetchCloudLayer(s, entry.layer)
    } catch (e) {
      return { success: false, error: '网络异常，未做任何修改' }
    }
    if (cloud.error) return { success: false, error: describeError(cloud.error) }
    if (cloud.decryptError) {
      return { success: false, error: '云端数据无法解密，可能是密码已重置，请联系管理员' }
    }
    if (cloud.exists) rows.push({ entry, cloud })
  }
  if (!rows.length) return { success: false, error: '云端没有可恢复的数据' }

  // 覆盖前快照：四层都先落到 BACKUP_PREFIX，恢复失败或恢复后不满意都能退回
  LAYERS.forEach((entry) => {
    try {
      const local = composeLocalPayload(entry)
      backupLocalLayer(entry.key, local.data)
    } catch (e) {
      console.warn('[CloudSync] 恢复前快照失败', entry.layer, e)
    }
  })

  const layers = []
  try {
    for (const { entry, cloud } of rows) {
      await adoptCloudLayer(s, entry, cloud)
      layers.push(entry.layer)
    }
  } catch (e) {
    console.error('[CloudSync] 云端恢复中断，回滚本机快照', e)
    const rollback = restoreFromBackup()
    return {
      success: false,
      error: rollback && rollback.success
        ? '恢复中断，已回滚到恢复前快照'
        : '恢复中断，且回滚失败，请用本机导出备份恢复'
    }
  }

  return { success: true, layers, at: Date.now() }
}

/**
 * 定向覆盖「最近学习日」：绕过三方合并，只把 user 层这一字段写成目标日期。
 * 用于修正调试日期偏移留下的未来日期（合并取较晚值会把它永久保留）。
 *
 * 顺序：先改本地 → 再写云。云写失败则把本地回滚为原值，避免两端不一致。
 * 云端重写时若遇到更高 rev 的并发写入，只对最新内容重打这一个字段的补丁，
 * 不做任何字段合并。
 */
export async function overwriteStudyDate(dateKey) {
  const today = getLocalDateKey()
  const target = typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : today
  if (target > today) return { success: false, error: '修正日期不能晚于今天' }

  const entry = LAYERS.find((l) => l.layer === 'user')
  const rawLocal = readLocalLayer(entry.key)
  const originalLocal = { ...(rawLocal.payload || {}) }
  const localBefore = typeof originalLocal.lastStudyDate === 'string' ? originalLocal.lastStudyDate : null
  const localDirty = !!(localBefore && localBefore > today)

  const s = getSession()
  if (!s) {
    // 未登录：只改本地，不产生任何网络请求
    if (!localDirty) return { success: true, changed: false }
    try {
      dataManager.saveLayer(entry.key, stripExtras('user', { ...originalLocal, lastStudyDate: target }))
    } catch (e) {
      return { success: false, error: '本机存储写入失败，未做任何修改' }
    }
    reloadLocalStores()
    emitStateChange()
    return { success: true, changed: true, mode: 'local' }
  }

  let cloud
  try {
    cloud = await fetchCloudLayer(s, 'user')
  } catch (e) {
    return { success: false, error: '网络异常，未修改任何数据' }
  }
  if (cloud.error) return { success: false, error: describeError(cloud.error) }
  if (cloud.decryptError) return { success: false, error: '云端数据无法解密，可能是密码已重置，请联系管理员' }

  const cloudBefore = cloud.exists && !cloud.stale && typeof cloud.data.lastStudyDate === 'string'
    ? cloud.data.lastStudyDate
    : null
  const cloudDirty = !!(cloudBefore && cloudBefore > today)
  if (!cloudDirty && !localDirty) return { success: true, changed: false }

  // 云端合法时以云端日期为准，避免把「今天」写成并未发生的学习日
  const localTarget = cloudDirty || !cloudBefore ? target : cloudBefore

  // 先改本地：失败则整体不进行，云端保持原样
  let localWritten = false
  if (localDirty && localBefore !== localTarget) {
    try {
      dataManager.saveLayer(entry.key, stripExtras('user', { ...originalLocal, lastStudyDate: localTarget }))
      localWritten = true
    } catch (e) {
      return { success: false, error: '本机存储写入失败，未做任何修改' }
    }
  }

  // 云端没有该层或该字段本就合法：本地修正后交给普通推送即可
  if (!cloudDirty) {
    if (localWritten) {
      markPending('user')
      reloadLocalStores()
      emitStateChange()
    }
    return { success: true, changed: localWritten, mode: 'local' }
  }

  // 暂停该层的普通推送，避免防抖队列与本次覆盖互相覆盖
  const wasPending = syncState.pending.includes('user')
  syncState.pending = syncState.pending.filter((l) => l !== 'user')
  persistSyncState()

  let data = { ...cloud.data, lastStudyDate: target }
  let rev = Math.max(cloud.rev, 0) + 1
  let ok = false
  let finalData = null
  let finalRev = 0
  let failure = null

  for (let round = 0; round < MAX_WRITE_ROUNDS; round++) {
    const write = await writeCloudLayer(s, 'user', data, rev)
    if (!write.ok) { failure = write.error; break }
    let read = await fetchCloudLayer(s, 'user')
    if (read.error) { failure = describeError(read.error); break }
    if (read.decryptError) { failure = '云端数据无法解密，可能是密码已重置，请联系管理员'; break }

    if (read.exists && read.rev > rev) {
      data = { ...read.data, lastStudyDate: target }
      rev = read.rev + 1
      continue
    }
    if (!read.exists || read.rev < rev) {
      // 读落后：延迟重读，仍落后视为写入生效（其他写者只会写更高 rev）
      await wait(400)
      read = await fetchCloudLayer(s, 'user')
      if (read.error) { failure = describeError(read.error); break }
      if (read.exists && read.rev > rev) {
        data = { ...read.data, lastStudyDate: target }
        rev = read.rev + 1
        continue
      }
      ok = true
      finalData = data
      finalRev = rev
      break
    }
    if (read.data.lastStudyDate === target) {
      ok = true
      finalData = read.data
      finalRev = rev
      break
    }
    await wait(300)
    read = await fetchCloudLayer(s, 'user')
    if (read.error) { failure = describeError(read.error); break }
    if (read.exists && read.rev === rev && read.data.lastStudyDate === target) {
      ok = true
      finalData = read.data
      finalRev = rev
      break
    }
    if (read.exists) {
      data = { ...read.data, lastStudyDate: target }
      rev = Math.max(rev, read.rev) + 1
    }
  }

  if (!ok) {
    // 云端未确认成功 → 本地回滚，恢复原值与待推送状态
    if (localWritten) {
      try { dataManager.saveLayer(entry.key, stripExtras('user', originalLocal)) } catch (e) { /* 尽力回滚 */ }
    }
    if (wasPending) {
      syncState.pending = Array.from(new Set([...syncState.pending, 'user']))
      persistSyncState()
    }
    reloadLocalStores()
    emitStateChange()
    return { success: false, error: failure || '定向覆盖未确认，已恢复原状' }
  }

  writeLayerMeta(s.account, 'user', {
    rev: finalRev,
    base: finalData,
    updatedAtByServer: cloud.updatedAtByServer,
    hash: contentHash(finalData)
  })
  syncState.lastSyncAt.user = Date.now()
  syncState.pending = syncState.pending.filter((l) => l !== 'user')
  clearTabPending('user')
  persistSyncState()
  lastError = null
  reloadLocalStores()
  emitStateChange()
  return { success: true, changed: true, mode: 'cloud', rev: finalRev }
}

function describeError(error) {
  if (!error) return null
  if (isAccountDisabledError(error)) return '账号已停用或没有权限访问云端数据，请联系管理员'
  if (error.code === '42P01') return '云端数据表不存在，请联系应用管理员'
  if (errorCodeOf(error) === 'TIMEOUT' || /timeout/i.test(String(error.message || ''))) return '网络超时，稍后自动重试'
  const msg = error.message || '同步失败'
  if (/network|fetch|Failed/i.test(msg)) return '网络异常，稍后自动重试'
  return msg
}

// ==================== 登录 / 登出 ====================

/**
 * 账号密码登录。账号由管理员发放，无注册流程。
 * 成功后立即做一次全量合并：本地有变更 → 三方合并后上传，云端有变更 → 落地。
 */
export async function signIn(account, password, options = {}) {
  if (!ensureCloud()) return { success: false, error: lastError }

  const r = await loginWithAccount(account, password)
  if (!r.success) {
    lastError = r.error
    emitStateChange()
    return r
  }

  lastError = null

  const target = r.session.account
  // 本机首次登录该账号 → 云端优先，避免新设备上的空白初始数据覆盖云端进度
  const firstBind = readBoundAccount() !== target
  const scan = scanLocalLayers(target)
  let mergeLayers = null

  // 首绑且云端已有数据：整层覆盖本机前必须先确认；取消则退出会话，不写云、不动本地
  if (firstBind) {
    let states = {}
    let inspectFailed = false
    try {
      states = await inspectCloudLayers(LAYERS.map((item) => item.layer))
    } catch (e) {
      states = {}
      inspectFailed = true
    }
    // 探测失败 = 无法判断云端是否已有数据。此时若本机还有匿名进度，
    // 不允许按「云端优先」整层覆盖，直接中止本次登录，等下次能探测时再问一遍。
    if (inspectFailed && scan.anonymous.length) {
      signOutAccount()
      lastError = '网络异常，未能确认云端进度，请稍后重试'
      emitStateChange()
      return { success: false, error: lastError }
    }
    const overwriteLayers = LAYERS
      .map((item) => item.layer)
      .filter((layer) => states[layer] === 'present' || states[layer] === 'empty')
    if (overwriteLayers.length) {
      let confirmed = false
      if (typeof options.confirmAdopt === 'function') {
        try {
          confirmed = !!(await options.confirmAdopt({ layers: overwriteLayers }))
        } catch (e) {
          confirmed = false
        }
      }
      if (!confirmed) {
        signOutAccount()
        lastError = null
        emitStateChange()
        return { success: false, cancelled: true }
      }
    }
  }

  // 匿名进度 → 首次登录且云端对应层为空：必须让用户明确选择，不能静默推送
  if (firstBind && scan.anonymous.length) {
    let cloudStates = {}
    try {
      cloudStates = await inspectCloudLayers(scan.anonymous)
    } catch (e) {
      // 探测失败：不允许按「空层」处理，跳过并入询问，保持云端原样
      cloudStates = {}
    }
    // 只有明确「不存在」或「空」的层才允许并入；查询失败(unknown)时保持原样，避免覆盖云端
    const emptyLayers = scan.anonymous.filter(
      (layer) => cloudStates[layer] === 'missing' || cloudStates[layer] === 'empty'
    )
    if (emptyLayers.length) {
      const merge = await askMergeLocalProgress()
      if (merge) mergeLayers = new Set(emptyLayers)
    }
  }

  // 本地层切换：他人/匿名层归档后移出活动键，本账号旧存档回填；
  // 选择「并入本机进度」的层再把本机快照回填，随后强制以本地为准上传。
  const switched = switchLocalOwner(target, mergeLayers, { sameAccount: !firstBind })
  if (!switched.ok) {
    // 归档没写成功：不删活动键、不换归属，直接中止本次换号，上一账号的本地层原样保留
    signOutAccount()
    lastError = '本地存档归档失败，已中止换号，原层保持不变'
    emitStateChange()
    return { success: false, reason: 'archive' }
  }
  const ownLayers = switched.ownLayers
  writeLastAccount(target)
  // 换号后恢复标记失效：不能让新账号的首次推送沿用上一个账号的恢复值。
  // 但「新设备先恢复后登录」时标记本来就没有归属（owner/lastAccount 为空），
  // 这里认领给本次登录账号，而不是直接清掉。
  adoptDailyRestorePending(target)
  // 上一账号的待推送队列不能带到新账号（其他标签记的标记同样清掉）
  syncState.pending = []
  clearAllTabPending()
  syncState.attempts = {}
  persistSyncState()
  reloadLocalStores()

  // 昵称：账号带显示名时写入本地资料，但不覆盖用户已自定义的昵称
  try {
    const userStore = useUserStore()
    if (r.session && r.session.displayName && (!userStore.nickname || userStore.nickname === '时空探险家')) {
      userStore.nickname = r.session.displayName
      userStore.saveToStorage()
    }
  } catch (e) { /* store 未就绪时忽略 */ }

  emitStateChange()
  // 清零必须在合并之前跑：先换代（旧档整层清空 / 本版新攒只推进代际），
  // 再走 syncAllLayers，旧代际的云端收藏在合并阶段就会被判废，不会被并进本机。
  applyV166CollectionReset()
  await syncAllLayers({
    preferCloud: firstBind,
    // 首绑且云端无该层时，只有「本账号自己的层」或用户选择并入的层才允许上传
    pushIfCloudMissing: (layer) =>
      !firstBind || ownLayers.includes(layer) || (!!mergeLayers && mergeLayers.has(layer)),
    forcePushLayers: mergeLayers
  })
  writeBoundAccount(target)
  reloadLocalStores()
  // 同步过程中若本机又写入了收藏（例如登录后立刻出游），这里再补一次换代（幂等）
  applyV166CollectionReset()
  emitStateChange()
  return { success: true, mergedLayers: mergeLayers ? Array.from(mergeLayers) : [] }
}

// 退出登录前按当前账号归档四层与扩展字段：登出后任意一次落盘会把归属改成匿名，
// 再登回同一账号时若本机找不到该账号副本，switchLocalOwner 会腾空活动位、回落到默认存档
// （id/昵称/等级/金币/经验/累计答题全丢）。归档失败不影响退出，仅失去一层兜底。
function archiveAccountLayers() {
  const s = getSession()
  const account = s ? s.account : readLastAccount()
  if (!account || account === OWNER_ANONYMOUS) return
  const owners = readOwnerMap()
  const keys = [
    ...LAYERS.map((entry) => entry.key),
    ...EXTRA_BINDINGS.map((binding) => binding.key)
  ]
  keys.forEach((key) => {
    if ((owners[key] || defaultOwner()) !== account) return
    if (storage.getItem(key) === null) return
    if (!archiveLiveLayer(account, key)) console.warn('[CloudSync] 退出登录前归档失败', key)
  })
}

export async function signOut() {
  // 先归档再清会话/归属：清完之后再写就找不到当前账号了
  archiveAccountLayers()
  signOutAccount()
  // 恢复标记只对当次登录有效：退出后清掉，避免下次登回旧账号时用本机值覆盖云端新数据
  clearDailyRestorePending()
  // 清归属标记但不删本地数据：数据仍可匿名使用，来源由 ste_local_last_account 记录，
  // 换账号登录时按来源归档，保证不会把上一账号的层读成新账号的进度。
  clearOwnerMap()
  syncState.pending = []
  clearAllTabPending()
  syncState.attempts = {}
  lastError = null
  persistSyncState()
  emitStateChange()
}

export default {
  initCloudSync,
  getSyncState,
  onSyncStateChange,
  syncNow,
  signIn,
  signOut
}
