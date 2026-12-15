/**
 * localBackup.js — 纯本机四层存档备份与恢复（不依赖账号 / 云端）
 *
 * 与 cloudSync 时期的备份共用同一组存储键与记录格式：{ at, owner, payload }，
 * 因此升级后之前留下的备份仍可读取与恢复。单机模式下由本模块接管个人页的
 * 「本机备份」概况与「从备份恢复」，requests/网络完全不参与。
 *
 * 备份时机：单机模式每天首次启动（或首次进入个人页）自动留一份四层快照，
 * 只在本地确实有学习进度时创建，避免空档也生成无意义备份。
 * 恢复顺序：先把当前存档另存为回退点（独立前缀）→ 再逐层恢复；
 * 回退点写不成功就中止，保证恢复后仍能回到恢复前。
 */

import {
  dataManager,
  STORAGE_KEYS,
  isLayerDamaged,
  probeLayerDamaged,
  markStoreReload
} from './dataManager'
import { storage } from './cloudbase'
import {
  normalizeLayerPayload,
  normalizeDailyQuiz,
  normalizeStoryCloses,
  normalizeAppMeta,
  normalizeLastVolume
} from './layerMerge'
import { getLocalDateKey } from './localDate'
import { hasLayerProgress, isRestorableLayerPayload } from './progressGuard'
import { useGameStore } from '../stores/index'
import { useUserStore } from '../stores/user'
import { useSettingsStore } from '../stores/settings'
import { isStandaloneMode } from './standalone'

const BACKUP_PREFIX = 'ste_layer_backup_'
const RESTORE_SAFETY_PREFIX = 'ste_layer_restore_safety_'

const LAYERS = [
  { key: STORAGE_KEYS.USER, layer: 'user', load: () => dataManager.loadUser() },
  { key: STORAGE_KEYS.GAME, layer: 'game', load: () => dataManager.loadGame() },
  { key: STORAGE_KEYS.STUDY, layer: 'study', load: () => dataManager.loadStudy() },
  { key: STORAGE_KEYS.SETTINGS, layer: 'settings', load: () => dataManager.loadSettings() }
]

// 非四层数据：键名与 cloudSync 保持一致，保证新旧备份互通
const EXTRA_BINDINGS = [
  { key: 'ste_daily_quiz', layer: 'study', kind: 'daily' },
  { key: 'ste_story_closes', layer: 'study', kind: 'story' },
  { key: STORAGE_KEYS.META, layer: 'settings', kind: 'meta' },
  { key: 'ste_last_volume', layer: 'user', kind: 'lastVolume' }
]

function byteSize(str) {
  try {
    return new TextEncoder().encode(str).length
  } catch (e) {
    return String(str).length * 2
  }
}

function readExtra(binding) {
  try {
    if (binding.kind === 'meta') return dataManager.getMeta()
    const raw = storage.getItem(binding.key)
    if (!raw) return null
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch (e) {
    return null
  }
}

function normalizeExtra(kind, value) {
  if (kind === 'daily') return normalizeDailyQuiz(value)
  if (kind === 'story') return normalizeStoryCloses(value)
  if (kind === 'meta') return normalizeAppMeta(value)
  return normalizeLastVolume(value)
}

function writeExtra(binding, value) {
  const normalized = normalizeExtra(binding.kind, value)
  try {
    if (binding.kind === 'meta') {
      dataManager.saveMeta(normalized)
    } else if (typeof uni !== 'undefined') {
      uni.setStorageSync(binding.key, JSON.stringify(normalized))
    }
  } catch (e) {
    console.warn('[LocalBackup] 写入扩展字段失败', binding.key, e)
  }
  return normalized
}

/** 组装某层完整快照：四层数据 + 对应非四层字段 */
function composeLayerPayload(entry) {
  const payload = { ...(entry.load() || {}) }
  EXTRA_BINDINGS.forEach((binding) => {
    if (binding.layer !== entry.layer) return
    const value = readExtra(binding)
    if (binding.kind === 'daily') payload.dailyQuiz = value
    if (binding.kind === 'story') payload.storyCloses = value
    if (binding.kind === 'meta') payload.meta = value
    if (binding.kind === 'lastVolume') payload.lastVolume = value
  })
  return normalizeLayerPayload(entry.layer, payload)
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

function writeVerified(key, value) {
  try {
    storage.setItem(key, JSON.stringify(value))
    // storage.setItem 吞异常且无返回值：回读确认后才算写入成功
    const back = storage.getItem(key)
    if (!back) return false
    const parsed = typeof back === 'string' ? JSON.parse(back) : back
    return !!parsed && typeof parsed === 'object'
  } catch (e) {
    return false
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

/** 是否已有真实学习进度：避免空档也生成无意义备份 */
function hasMeaningfulData() {
  try {
    return (
      hasLayerProgress('user', dataManager.loadUser()) ||
      hasLayerProgress('game', dataManager.loadGame()) ||
      hasLayerProgress('study', dataManager.loadStudy())
    )
  } catch (e) {
    return false
  }
}

function sameLocalDay(at, now) {
  if (!at) return false
  return getLocalDateKey(new Date(at)) === getLocalDateKey(new Date(now))
}

/**
 * 备份概况：最近备份时间、层数、总字节。
 * 只有含真实学习进度的备份才标记为可恢复；历史版本可能留下「登录前空档」备份，
 * 这类空档必须拒绝恢复，否则会把本机有效存档清空。
 */
export function getLocalBackupInfo() {
  const items = []
  let meaningfulLayers = 0
  LAYERS.forEach((entry) => {
    const b = readLayerBackup(entry.key)
    if (!b) return
    const meaningful = isRestorableLayerPayload(entry.layer, b.payload)
    if (meaningful) meaningfulLayers += 1
    items.push({ layer: entry.layer, meaningful, ...b })
  })
  if (!items.length) {
    return { hasBackup: false, at: 0, layers: 0, bytes: 0, meaningfulLayers: 0, restorable: false, reason: 'none' }
  }
  const learningLayers = items.filter((i) => i.layer !== 'settings' && i.meaningful).length
  return {
    hasBackup: true,
    at: Math.max(...items.map((i) => i.at)),
    layers: items.length,
    bytes: items.reduce((n, i) => n + i.bytes, 0),
    meaningfulLayers,
    // 只有设置项、没有学习进度的备份不算有效存档
    restorable: learningLayers > 0,
    reason: learningLayers > 0 ? '' : 'empty'
  }
}

/**
 * 立即写一份四层快照。
 * 只写含真实内容的层；若当前本机是全新空档，则一份都不写，绝不覆盖已有的有效备份。
 */
export function createLocalBackup(now = Date.now()) {
  let layers = 0
  let at = 0
  LAYERS.forEach((entry) => {
    const payload = composeLayerPayload(entry)
    if (!payload || !isRestorableLayerPayload(entry.layer, payload)) return
    const record = { at: now, owner: null, payload }
    if (writeVerified(`${BACKUP_PREFIX}${entry.key}`, record)) {
      layers += 1
      at = Math.max(at, record.at)
    }
  })
  return { created: layers > 0, layers, at }
}

/**
 * 每天首次调用时留一份本机快照。
 * 只有「已有当天备份且备份本身有效」才跳过；历史空档备份不会阻止新快照生成。
 * 本机没有任何学习进度时不写任何东西。
 */
export function ensureLocalBackup(now = Date.now()) {
  if (!isStandaloneMode()) return { created: false, skipped: 'cloud-mode' }
  if (!hasMeaningfulData()) return { created: false, skipped: 'no-data' }
  const info = getLocalBackupInfo()
  if (info.restorable && sameLocalDay(info.at, now)) return { created: false, skipped: 'fresh' }
  return createLocalBackup(now)
}

function applyLayerPayload(entry, payload) {
  const normalized = normalizeLayerPayload(entry.layer, payload)
  // 备份恢复属于显式覆盖：允许写回被判损坏的层
  dataManager.saveLayer(entry.key, stripExtras(entry.layer, normalized), { force: true })
  EXTRA_BINDINGS.forEach((binding) => {
    if (binding.layer !== entry.layer) return
    let value
    if (binding.kind === 'daily') value = normalized.dailyQuiz
    if (binding.kind === 'story') value = normalized.storyCloses
    if (binding.kind === 'meta') value = normalized.meta
    if (binding.kind === 'lastVolume') value = normalized.lastVolume
    writeExtra(binding, value)
  })
}

function reloadStores() {
  // 先闭麦再回灌：避免 pinia 持久化在回灌过程中把中间态写回
  markStoreReload(1500)
  try { useGameStore().loadFromStorage() } catch (e) { /* store 未就绪 */ }
  try { useUserStore().loadFromStorage() } catch (e) { /* store 未就绪 */ }
  try {
    const settingsStore = useSettingsStore()
    if (storage.getItem(STORAGE_KEYS.SETTINGS) !== null) settingsStore.loadFromStorage()
  } catch (e) { /* store 未就绪 */ }
}

/**
 * 从本机备份恢复存档。
 * 安全顺序：
 *   1. 空档 / 只有默认字段的备份一律拒绝，不改动本机；
 *   2. 先把当前有效存档另存为回退点（独立前缀，不覆盖原备份）；
 *   3. 只覆盖备份中确实有内容的层，空层不参与，避免用空档抹掉本机数据。
 * 只写本机存储，不涉及任何网络或账号。
 */
export function restoreLocalBackup() {
  const info = getLocalBackupInfo()
  if (!info.hasBackup) return { success: false, reason: 'none', error: '本机没有可用的备份' }
  if (!info.restorable) {
    return {
      success: false,
      reason: 'empty',
      error: '这份备份是空档（没有真实学习进度），已拒绝恢复，本机存档保持不变'
    }
  }

  // 收集真正值得恢复的层；空层跳过，不参与覆盖
  const restorable = []
  LAYERS.forEach((entry) => {
    const backup = readLayerBackup(entry.key)
    if (!backup) return
    if (!isRestorableLayerPayload(entry.layer, backup.payload)) return
    restorable.push({ entry, backup })
  })
  if (!restorable.length) {
    return { success: false, reason: 'empty', error: '备份内容为空或无法识别，已拒绝恢复' }
  }

  const safety = []
  const safetyFailed = []
  LAYERS.forEach((entry) => {
    const payload = composeLayerPayload(entry)
    if (!payload || !isRestorableLayerPayload(entry.layer, payload)) return
    const record = { at: Date.now(), owner: null, payload }
    if (writeVerified(`${RESTORE_SAFETY_PREFIX}${entry.key}`, record)) safety.push(entry.layer)
    else safetyFailed.push(entry.layer)
  })
  if (safetyFailed.length) {
    console.warn('[LocalBackup] 恢复前回退点写入失败，已中止恢复', safetyFailed)
    return { success: false, error: '恢复前回退点写入失败，已中止恢复，本机存档保持不变' }
  }

  const restored = []
  restorable.forEach(({ entry, backup }) => {
    try {
      applyLayerPayload(entry, backup.payload)
      restored.push(entry.layer)
    } catch (e) {
      console.warn('[LocalBackup] 备份恢复失败', entry.layer, e)
    }
  })
  if (!restored.length) return { success: false, error: '备份内容无法解析，未做任何修改' }

  reloadStores()
  return { success: true, restored, skipped: LAYERS.length - restored.length, safety, at: info.at, bytes: info.bytes }
}

/** 存档损坏检测：四层中任意一层存在但无法解析 */
export function hasLocalDamagedStorage() {
  return LAYERS.some(({ key }) => {
    if (probeLayerDamaged(key) || isLayerDamaged(key)) return true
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
