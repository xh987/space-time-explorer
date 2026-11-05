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
 * 首次登录某账号时：云端有数据的层云端优先；云端为空的层不默认上传本机数据，
 * 只有本地层确实属于该账号、或匿名用户明确选择「并入本机进度」时才上传。
 * 本地四层按账号归属隔离，登出不清数据但换账号后读不到上一账号的层。
 */

import { cloud } from './cloudClient'
import { storage } from './cloudbase'
import { dataManager, setLayerSavedHook, STORAGE_KEYS } from './dataManager'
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
  decryptPayload
} from './accountAuth'

const SYNC_STATE_KEY = 'ste_cloud_sync'
const BIND_KEY = 'ste_sync_bind_account'
const OWNER_KEY = 'ste_local_owner'
const LAST_ACCOUNT_KEY = 'ste_local_last_account'
const LAYER_ARCHIVE_PREFIX = 'ste_layer_store_'
const OWNER_ANONYMOUS = '__anonymous__'
const TABLE = 'sync_vault'
const PUSH_DEBOUNCE_MS = 10000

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
    storage.setItem(`ste_layer_backup_${key}`, JSON.stringify({ at: Date.now(), payload }))
  } catch (e) {
    console.warn('[CloudSync] 本地备份失败（可能存储已满）', e)
  }
}

// ==================== 本地层归属（账号隔离） ====================
//
// 本地四层数据同一时间只属于一个账号：
//   - 写入时把账号记入 ste_local_owner（按存储键记录）；
//   - 登出时清空归属标记但保留数据，并用 ste_local_last_account 记住数据来源；
//   - 换账号登录时，归属不一致的层先归档到 ste_layer_store_<owner>_<key> 再清空，
//     保证新账号既不读、也不会把上一账号的进度当成自己的初始数据推上云。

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

// 归属缺省值：登出后按「上一个账号」判定，从未登录过则视为匿名
function defaultOwner() {
  return readLastAccount() || OWNER_ANONYMOUS
}

function layerOwner(key) {
  return readOwnerMap()[key] || defaultOwner()
}

function recordLayerOwner(key) {
  const s = getSession()
  const owners = readOwnerMap()
  // 匿名写入沿用数据来源（登出后仍属于上一个账号），没有来源才记为匿名
  owners[key] = s ? s.account : (owners[key] || defaultOwner())
  writeOwnerMap(owners)
}

function archiveLiveLayer(owner, key) {
  const raw = storage.getItem(key)
  if (raw === null || raw === undefined) return false
  try {
    storage.setItem(archivedLayerKey(owner, key), raw)
    return true
  } catch (e) {
    return false
  }
}

// 登录后把本地层切到目标账号：异账号层归档并移出活动键，本账号旧存档回填，
// 用户选择「并入本机进度」时再把匿名快照回填到活动键。
function switchLocalOwner(account, mergeLayers) {
  const owners = readOwnerMap()
  const archivedOwnerByLayer = {}
  const ownLayers = []
  LAYERS.forEach(({ key, layer }) => {
    const owner = owners[key] || defaultOwner()
    if (owner === account) {
      ownLayers.push(layer)
      return
    }
    if (storage.getItem(key) === null) return
    archiveLiveLayer(owner, key)
    archivedOwnerByLayer[layer] = owner
    storage.removeItem(key)
  })
  LAYERS.forEach(({ key, layer }) => {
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
      ownLayers.push(layer)
    }
  })
  const next = {}
  LAYERS.forEach(({ key }) => {
    if (storage.getItem(key) !== null) next[key] = account
  })
  writeOwnerMap(next)
  return ownLayers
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

async function inspectCloudLayers(layers) {
  const s = getSession()
  const result = {}
  if (!s || !cloud || !layers.length) return result
  for (const layer of layers) {
    const { data, error } = await cloud.database
      .from(TABLE)
      .select('cipher,iv')
      .eq('vault_key', s.vaultKey)
      .eq('layer', layer)
      .maybeSingle()
    if (error) {
      result[layer] = 'unknown'
      continue
    }
    if (!data) {
      result[layer] = 'missing'
      continue
    }
    try {
      const payload = await decryptPayload(data.cipher, data.iv)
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
  try { useGameStore().loadFromStorage() } catch (e) { /* store 未就绪 */ }
  try { useUserStore().loadFromStorage() } catch (e) { /* store 未就绪 */ }
  try {
    const settingsStore = useSettingsStore()
    if (storage.getItem(STORAGE_KEYS.SETTINGS) !== null) settingsStore.loadFromStorage()
    else settingsStore.$patch(DEFAULT_SETTINGS)
  } catch (e) { /* store 未就绪 */ }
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
    // 恢复会话时把本机数据归属补齐到该账号（老版本升级后没有归属标记）
    if (!readLastAccount()) writeLastAccount(s.account)
    // 启动后静默合并一次（拉取其他设备的新数据 / 补推本地未同步变更）
    setTimeout(() => { syncAllLayers() }, 1500)
  }

  if (typeof window !== 'undefined') {
    // 页面隐藏时尽量把待同步数据推上去（移动端切后台很常见）
    window.addEventListener('pagehide', flushPending)
  }
}

function onLayerSaved(key) {
  const entry = LAYERS.find((l) => l.key === key)
  if (!entry) return
  // 无论是否登录都记录归属：登出后匿名写入也不能把上一账号的层算成新账号的
  if (!applyingRemote) recordLayerOwner(key)
  if (applyingRemote || !isLoggedIn()) return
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

  // 归属不是当前账号的层绝不上传，避免把别人的进度写成自己的初始数据
  const owner = layerOwner(entry.key)
  if (owner !== s.account) return false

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
  const {
    preferCloud = false,
    pushIfCloudMissing = true,
    forcePushLayers = null
  } = options
  const entry = LAYERS.find((l) => l.layer === layer)
  const s = getSession()
  if (!entry || !s) return

  const local = readLocalLayer(entry.key)

  // 用户在首绑时明确选择「并入本机进度」的层，直接以本地为准上传
  if (forcePushLayers && forcePushLayers.has(layer)) {
    if (local.payload) await pushLayer(layer)
    return
  }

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

  if (!row) {
    // 云端无该层数据：只有该层确实属于当前账号（或用户选了并入）才上传。
    // 首绑且本地是匿名/他人数据时默认不推送，避免把本机进度写成新账号的初始数据。
    const canPush = typeof pushIfCloudMissing === 'function'
      ? pushIfCloudMissing(layer)
      : !!pushIfCloudMissing
    if (local.payload && canPush) await pushLayer(layer)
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

  const target = r.session.account
  // 本机首次登录该账号 → 云端优先，避免新设备上的空白初始数据覆盖云端进度
  const firstBind = readBoundAccount() !== target
  const scan = scanLocalLayers(target)
  let mergeLayers = null

  // 匿名进度 → 首次登录且云端对应层为空：必须让用户明确选择，不能静默推送
  if (firstBind && scan.anonymous.length) {
    const cloudStates = await inspectCloudLayers(scan.anonymous)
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
  const ownLayers = switchLocalOwner(target, mergeLayers)
  writeLastAccount(target)
  // 上一账号的待推送队列不能带到新账号
  syncState.pending = []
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
  await syncAllLayers({
    preferCloud: firstBind,
    // 首绑且云端无该层时，只有「本账号自己的层」或用户选择并入的层才允许上传
    pushIfCloudMissing: (layer) =>
      !firstBind || ownLayers.includes(layer) || (!!mergeLayers && mergeLayers.has(layer)),
    forcePushLayers: mergeLayers
  })
  writeBoundAccount(target)
  reloadLocalStores()
  emitStateChange()
  return { success: true, mergedLayers: mergeLayers ? Array.from(mergeLayers) : [] }
}

export async function signOut() {
  signOutAccount()
  // 清归属标记但不删本地数据：数据仍可匿名使用，来源由 ste_local_last_account 记录，
  // 换账号登录时按来源归档，保证不会把上一账号的层读成新账号的进度。
  clearOwnerMap()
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
