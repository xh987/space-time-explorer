/**
 * cloudSync.js — 云端同步引擎（自建账号 + 端到端加密）
 *
 * 策略：离线优先。本地存储（dataManager）始终是第一数据源，
 * 未登录/断网均不影响使用；登录后按层与云端 sync_vault 表做整层 LWW 合并。
 *
 * 身份与存储：
 *   - 账号由管理员发放（app_account 表，前端只读，见 accountAuth.js），
 *     不存在「注册」入口，数据库层面也没有插入权限。
 *   - 四层数据（user/game/study/settings）各占 sync_vault 一行，
 *     行内是 AES-GCM 密文，主键为 vault_key + layer。
 *   - 云端永远看不到明文，也无法用行内信息反推密码。
 *
 * 合并规则：本地 _updatedAt 与云端 updated_at 比较，较新一方覆盖。
 * 首次登录时若云端无数据，本地全量上传（老单机用户无感迁移）。
 */

import { cloud } from './cloudClient'
import { storage } from './cloudbase'
import { dataManager, setLayerSavedHook, STORAGE_KEYS } from './dataManager'
import { useUserStore } from '../stores/user'
import {
  loginWithAccount,
  restoreSession,
  signOutAccount,
  getSession,
  isLoggedIn,
  encryptPayload,
  decryptPayload
} from './accountAuth'

const SYNC_STATE_KEY = 'ste_cloud_sync'
const BIND_KEY = 'ste_sync_bind_account'
const TABLE = 'sync_vault'
const PUSH_DEBOUNCE_MS = 10000

const LAYERS = [
  { key: STORAGE_KEYS.USER, layer: 'user' },
  { key: STORAGE_KEYS.GAME, layer: 'game' },
  { key: STORAGE_KEYS.STUDY, layer: 'study' },
  { key: STORAGE_KEYS.SETTINGS, layer: 'settings' }
]

// ==================== 模块状态 ====================

let syncState = loadSyncState()
let initialized = false
let applyingRemote = false   // 云端数据落地时抑制回推
let pushTimer = null
let lastError = null
const listeners = new Set()

function ensureCloud() {
  if (!cloud) {
    lastError = '云服务组件加载失败，请刷新页面重试'
    emitStateChange()
    return false
  }
  return true
}

function loadSyncState() {
  try {
    const raw = storage.getItem(SYNC_STATE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        lastSyncAt: parsed.lastSyncAt || {},
        pending: Array.isArray(parsed.pending) ? parsed.pending : []
      }
    }
  } catch (e) {
    console.warn('[CloudSync] 同步状态读取失败', e)
  }
  return { lastSyncAt: {}, pending: [] }
}

function persistSyncState() {
  storage.setItem(SYNC_STATE_KEY, JSON.stringify(syncState))
}

export function onSyncStateChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function getSyncState() {
  const times = Object.values(syncState.lastSyncAt).filter(Boolean)
  const s = getSession()
  return {
    loggedIn: isLoggedIn(),
    user: s ? { name: s.displayName, account: s.account } : null,
    lastSyncAt: times.length ? Math.max(...times) : null,
    pending: syncState.pending.slice(),
    lastError
  }
}

function emitStateChange() {
  const snapshot = getSyncState()
  listeners.forEach((fn) => {
    try { fn(snapshot) } catch (e) { /* 监听器异常不影响同步 */ }
  })
}

// ==================== 本地层读写 ====================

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

function applyRemoteLayer(layerKey, payload) {
  applyingRemote = true
  try {
    dataManager.saveLayer(layerKey, payload)
  } finally {
    applyingRemote = false
  }
}

// ==================== 首次绑定 / 本地备份 ====================
//
// 换机场景：新设备启动时本地会写入一份默认初始数据，其 _updatedAt 是「刚刚」，
// 比云端的真实进度还新。若只按时间戳比较，登录后会把空白进度推上去覆盖云端。
// 因此「本机首次登录某账号」时改为云端优先（cloud 有数据就落地，本地先备份）。
// 备份只保留一份，避免占满本地存储。

function readBoundAccount() {
  try {
    const raw = storage.getItem(BIND_KEY)
    return raw ? String(raw) : null
  } catch (e) {
    return null
  }
}

function writeBoundAccount(account) {
  try {
    storage.setItem(BIND_KEY, String(account))
  } catch (e) { /* 忽略 */ }
}

function backupLocalLayer(key, payload) {
  if (!payload) return
  try {
    storage.setItem(`ste_layer_backup_${key}`, JSON.stringify({ at: Date.now(), payload }))
  } catch (e) {
    console.warn('[CloudSync] 本地备份失败（可能存储已满）', e)
  }
}

// ==================== 初始化 ====================

export async function initCloudSync() {
  if (initialized) return
  initialized = true
  if (!ensureCloud()) return

  setLayerSavedHook(onLayerSaved)

  // 恢复上次登录（保存的是派生密钥，不是密码）
  const s = await restoreSession()
  emitStateChange()

  if (s) {
    // 启动后静默合并一次（拉取其他设备的新数据 / 补推本地未同步变更）
    setTimeout(() => { syncAllLayers() }, 1500)
  }

  if (typeof window !== 'undefined') {
    // 页面隐藏时尽量把待同步数据推上去（移动端切后台很常见）
    window.addEventListener('pagehide', flushPending)
  }
}

function onLayerSaved(key) {
  if (applyingRemote || !isLoggedIn()) return
  const entry = LAYERS.find((l) => l.key === key)
  if (!entry) return
  if (!syncState.pending.includes(entry.layer)) {
    syncState.pending.push(entry.layer)
    persistSyncState()
  }
  emitStateChange()
  schedulePush()
}

function schedulePush() {
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(() => { pushPending() }, PUSH_DEBOUNCE_MS)
}

async function flushPending() {
  if (pushTimer) {
    clearTimeout(pushTimer)
    pushTimer = null
  }
  await pushPending()
}

// ==================== 推送 / 拉取 / 合并 ====================

async function pushLayer(layer) {
  const entry = LAYERS.find((l) => l.layer === layer)
  const s = getSession()
  if (!entry || !s) return false

  const local = readLocalLayer(entry.key)
  if (!local.payload) return true

  let encrypted
  try {
    encrypted = await encryptPayload(local.payload)
  } catch (e) {
    lastError = '本地数据加密失败，请重新登录后重试'
    emitStateChange()
    return false
  }

  const { error } = await cloud.database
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
    )

  if (error) {
    lastError = describeError(error)
    emitStateChange()
    return false
  }

  syncState.pending = syncState.pending.filter((l) => l !== layer)
  syncState.lastSyncAt[layer] = Date.now()
  lastError = null
  persistSyncState()
  emitStateChange()
  return true
}

async function syncLayer(layer, options = {}) {
  const { preferCloud = false } = options
  const entry = LAYERS.find((l) => l.layer === layer)
  const s = getSession()
  if (!entry || !s) return

  const { data: row, error } = await cloud.database
    .from(TABLE)
    .select('cipher,iv,updated_at')
    .eq('vault_key', s.vaultKey)
    .eq('layer', layer)
    .maybeSingle()

  if (error) {
    lastError = describeError(error)
    emitStateChange()
    return
  }

  const local = readLocalLayer(entry.key)

  if (!row) {
    // 云端无该层数据：本地有则上传，没有则跳过
    if (local.payload) await pushLayer(layer)
    return
  }

  const cloudTs = new Date(row.updated_at).getTime()
  if (preferCloud || cloudTs > local.updatedAt) {
    // 云端较新（或本机首次绑定该账号）→ 解密后落地本地
    let payload
    try {
      payload = await decryptPayload(row.cipher, row.iv)
    } catch (e) {
      lastError = '云端数据无法解密，可能是密码已重置，请联系管理员'
      emitStateChange()
      return
    }
    backupLocalLayer(entry.key, local.payload)
    applyRemoteLayer(entry.key, payload)
    syncState.lastSyncAt[layer] = cloudTs
    syncState.pending = syncState.pending.filter((l) => l !== layer)
    lastError = null
    persistSyncState()
    emitStateChange()
  } else {
    // 本地较新或一致 → 推送
    await pushLayer(layer)
  }
}

async function pushPending() {
  if (!isLoggedIn() || syncState.pending.length === 0) return
  const layers = syncState.pending.slice()
  for (const layer of layers) {
    if (!isLoggedIn()) break
    await pushLayer(layer)
  }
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

function describeError(error) {
  if (!error) return null
  if (error.code === '42501') return '没有权限访问云端数据，请联系管理员'
  if (error.code === '42P01') return '云端数据表不存在，请联系应用管理员'
  const msg = error.message || '同步失败'
  if (/network|fetch|Failed/i.test(msg)) return '网络异常，稍后自动重试'
  return msg
}

// ==================== 登录 / 登出 ====================

/**
 * 账号密码登录。账号由管理员发放，无注册流程。
 * 成功后立即做一次全量合并：本地较新 → 上传，云端较新 → 落地。
 */
export async function signIn(account, password) {
  if (!ensureCloud()) return { success: false, error: lastError }

  const r = await loginWithAccount(account, password)
  if (!r.success) {
    lastError = r.error
    emitStateChange()
    return r
  }

  lastError = null

  // 本机首次登录该账号 → 云端优先，避免新设备上的空白初始数据覆盖云端进度
  const firstBind = readBoundAccount() !== r.session.account

  // 昵称：账号带显示名时写入本地资料，但不覆盖用户已自定义的昵称
  try {
    const userStore = useUserStore()
    if (r.session && r.session.displayName && (!userStore.nickname || userStore.nickname === '时空探险家')) {
      userStore.nickname = r.session.displayName
    }
  } catch (e) { /* store 未就绪时忽略 */ }

  emitStateChange()
  await syncAllLayers({ preferCloud: firstBind })
  writeBoundAccount(r.session.account)
  return { success: true }
}

export async function signOut() {
  signOutAccount()
  syncState.pending = []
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
