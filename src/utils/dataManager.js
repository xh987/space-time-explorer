/**
 * 数据管理器 - APP端核心数据存储与管理
 * 负责：数据分层存储、版本管理、迁移、备份导出
 */

import { storage, getRawItem, quarantineRaw, consumeStorageDamageNotice as consumeRawDamageNotice, QUARANTINE_PREFIX } from './cloudbase'
import { mergeReviewQueue } from './reviewQueue'
import { migrateQuestionId } from './reviewKeyMigration'
import { LAYER_NAME_BY_KEY } from './storage/core.js'
import {
  isStorageReady,
  isIdbStorage,
  getLayerRaw as engineGetLayerRaw,
  setLayer as engineSetLayer,
  transactLayerInStorage,
  getMeta as engineGetMeta,
  saveMeta as engineSaveMeta
} from './storage/engine.js'

// 本会话内已确认损坏的层：原文未变前一律不写回，避免空档覆盖用户进度
const damagedLayers = new Map()
// 四层存档的损坏提示：只报告会影响进度的层，非层键的损坏不打扰用户
let layerDamageNotice = null

/** 取走一次四层存档损坏提示；取走后不再重复返回 */
export function consumeStorageDamageNotice() {
  const notice = layerDamageNotice
  layerDamageNotice = null
  // 清掉底层非层键留下的待提示，避免下次误弹
  consumeRawDamageNotice()
  return notice
}

function rawStillDamaged(key) {
  // IndexedDB 模式没有原始字符串可判定，结构化数据由事务保证完整性
  if (isIdbStorage()) return false
  const corrupt = damagedLayers.get(key)
  if (corrupt === undefined) return false
  if (getRawItem(key) === corrupt) return true
  // 原文已被外部修复/恢复，解除只读
  damagedLayers.delete(key)
  return false
}

export function isLayerDamaged(key) {
  return rawStillDamaged(key)
}

/**
 * 同步前探针：不依赖本会话是否读过该层，直接按落盘原文判断能否解析。
 * 未读过的层（study 最典型）不会触发懒标记，只查 isLayerDamaged 会漏保护。
 */
export function probeLayerDamaged(key) {
  if (isIdbStorage()) return false
  if (rawStillDamaged(key)) return true
  const rawItem = getRawItem(key)
  if (!rawItem) return false
  let raw = null
  try {
    raw = storage.getItem(key)
  } catch (e) {
    raw = null
  }
  let bad = !raw
  if (!bad) {
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      bad = !parsed || typeof parsed !== 'object' || Array.isArray(parsed)
    } catch (e) {
      bad = true
    }
  }
  if (bad) markLayerDamaged(key, 'parse')
  return bad
}

export function clearLayerDamage(key) {
  damagedLayers.delete(key)
}

function markLayerDamaged(key, reason) {
  const rawItem = getRawItem(key)
  if (rawItem === null || rawItem === undefined || rawItem === '') return
  quarantineRaw(key, rawItem, reason)
  damagedLayers.set(key, rawItem)
  if (!layerDamageNotice) {
    layerDamageNotice = { key, backupKey: `${QUARANTINE_PREFIX}${key}`, reason, at: Date.now() }
  }
}

// ==================== 常量定义 ====================

export const STORAGE_KEYS = {
  META: 'ste_meta',
  USER: 'ste_user_profile',
  STUDY: 'ste_study_records',
  GAME: 'ste_game_data',
  SETTINGS: 'ste_app_settings'
}

const CURRENT_DATA_VERSION = 4

// 分层数据保存钩子：由 cloudSync 注册，用于感知本地数据变更后触发云端同步。
// 采用注册表而非直接 import，避免 dataManager -> cloudSync -> dataManager 循环依赖，
// 同时保证小程序端打包不会引入云端 SDK。
let _layerSavedHook = null
export function setLayerSavedHook(fn) {
  _layerSavedHook = typeof fn === 'function' ? fn : null
}

// 写前钩子：cloudSync 用于同域双标签的本地三方合并，避免后写标签整层覆盖先写标签。
// 返回合并后的对象则以其写入，返回空则按原数据写入。
let _layerBeforeSaveHook = null
export function setLayerBeforeSaveHook(fn) {
  _layerBeforeSaveHook = typeof fn === 'function' ? fn : null
}

// 非四层数据（每日一题、剧情收束、ste_meta、顶层星星快照）写入后同样需要触发同步
let _layerDirtyHook = null
export function setLayerDirtyHook(fn) {
  _layerDirtyHook = typeof fn === 'function' ? fn : null
}

// 事务写穿后，把「本标签最后写入/看到的内容」同步给 cloudSync，
// 避免下一次普通保存仍拿旧基线做三方合并，导致金币被重复扣减。
let _layerBaselineHook = null
export function setLayerBaselineHook(fn) {
  _layerBaselineHook = typeof fn === 'function' ? fn : null
}
export function notifyLayerDirty(layer) {
  if (!_layerDirtyHook) return
  try {
    _layerDirtyHook(layer)
  } catch (e) {
    console.warn('[DataManager] layer dirty hook failed:', e)
  }
}

// 词书内容版本映射（每次更新词书时修改）
const BOOK_CONTENT_VERSIONS = {
  'history-7a': '1.0.0',
  'history-7b': '1.0.0',
  'history-8a': '1.0.0',
  'history-8b': '1.0.0',
  'morality-7a': '1.0.0',
  'morality-7b': '1.0.0',
  'geography-7a': '1.0.0',
  'geography-7b': '1.0.0',
  'geography-8a': '1.0.0',
  'geography-8b': '1.0.0'
}

// ==================== 数据迁移 ====================

const migrations = {
  // v1 -> v2: 从旧存储结构迁移
  1: (data) => {
    const result = { ...data }
    // 旧数据没有分层，需要按类型归类
    if (result.wrongQuestions || result.achievements) {
      result._migratedFromV1 = true
    }
    return result
  },
  // v3 -> v4: 新增同步字段（sprintBest / 每日一题 / 剧情收束 / ste_meta / 顶层 stars 快照）。
  // 这些字段由对应模块按默认值就地补全，层内已有字段保持原样，避免老存档被清空。
  3: (data) => ({ ...data }),
  // v2 -> v3: 增加词书版本管理
  2: (data) => {
    const result = { ...data }
    // 为已有词书学习记录添加版本号
    if (result.bookPlans) {
      for (const bookId of Object.keys(result.bookPlans)) {
        if (!result.bookPlans[bookId].contentVersion) {
          result.bookPlans[bookId].contentVersion = BOOK_CONTENT_VERSIONS[bookId] || '1.0.0'
        }
      }
    }
    if (result.bookStudyRecords) {
      for (const record of result.bookStudyRecords) {
        if (!record.contentVersion) {
          record.contentVersion = BOOK_CONTENT_VERSIONS[record.bookId] || '1.0.0'
        }
      }
    }
    return result
  }
}

/**
 * 执行数据迁移
 */
function migrateData(data, fromVersion) {
  let result = { ...data }
  for (let v = fromVersion; v < CURRENT_DATA_VERSION; v++) {
    const migration = migrations[v]
    if (migration) {
      try {
        result = migration(result)
        console.log(`[DataManager] Migrated data from v${v} to v${v + 1}`)
      } catch (e) {
        console.error(`[DataManager] Migration failed v${v} -> v${v + 1}:`, e)
      }
    }
  }
  result._dataVersion = CURRENT_DATA_VERSION
  return result
}

// ==================== 元数据管理 ====================

/**
 * 获取/初始化元数据
 */
function getMeta() {
  // 存储层就绪后元数据跟随新后端；为空才走下面的默认值初始化
  if (isStorageReady()) {
    const stored = engineGetMeta()
    if (stored) {
      return {
        dataVersion: stored.dataVersion || 1,
        createdAt: stored.createdAt || Date.now(),
        lastBackupAt: stored.lastBackupAt || null,
        bookVersions: stored.bookVersions || {},
        appVersion: stored.appVersion || '1.0.0'
      }
    }
    const fresh = {
      dataVersion: CURRENT_DATA_VERSION,
      createdAt: Date.now(),
      lastBackupAt: null,
      bookVersions: { ...BOOK_CONTENT_VERSIONS },
      appVersion: '1.0.0'
    }
    saveMeta(fresh)
    return fresh
  }
  // 原文是否存在单独看：storage.getItem 解析失败会返回 null，
  // 不能据此当成「首次使用」新建回写，否则词书版本与上次备份时间会被清掉
  let rawExists = false
  try {
    const rawItem = getRawItem(STORAGE_KEYS.META)
    rawExists = rawItem !== null && rawItem !== undefined && rawItem !== ''
  } catch (e) {
    rawExists = false
  }
  try {
    const raw = storage.getItem(STORAGE_KEYS.META)
    if (raw) {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      return {
        dataVersion: parsed.dataVersion || 1,
        createdAt: parsed.createdAt || Date.now(),
        lastBackupAt: parsed.lastBackupAt || null,
        bookVersions: parsed.bookVersions || {},
        appVersion: parsed.appVersion || '1.0.0'
      }
    }
  } catch (e) {
    console.warn('[DataManager] Failed to load meta:', e)
  }
  // 初始化新元数据
  const meta = {
    dataVersion: CURRENT_DATA_VERSION,
    createdAt: Date.now(),
    lastBackupAt: null,
    bookVersions: { ...BOOK_CONTENT_VERSIONS },
    appVersion: '1.0.0'
  }
  // 存档存在但解析不出来：只返回内存默认值，不回写覆盖（原文已在损坏隔离区留底）
  if (!rawExists) saveMeta(meta)
  return meta
}

function saveMeta(meta) {
  if (isStorageReady()) {
    engineSaveMeta(meta)
  } else {
    storage.setItem(STORAGE_KEYS.META, JSON.stringify(meta))
  }
  notifyLayerDirty('settings')
}

// 读取层原始 payload（去掉内部字段），供写前合并判断「存储里的内容是否已被其他标签改写」
function readLayerPayloadRaw(key) {
  try {
    if (isStorageReady()) {
      const layerName = LAYER_NAME_BY_KEY[key]
      if (layerName) {
        const payload = engineGetLayerRaw(layerName)
        if (!payload) return null
        const { _dataVersion, _updatedAt, ...rest } = payload
        return rest
      }
    }
    const raw = storage.getItem(key)
    if (!raw) return null
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object') return null
    const { _dataVersion, _updatedAt, ...payload } = parsed
    return payload
  } catch (e) {
    return null
  }
}

// ==================== 分层数据加载/保存 ====================

// 字段类型兜底：存档被外部改坏时不抛错，数组降级为空数组并丢弃非对象条目
function safeArray(value) {
  if (!Array.isArray(value)) return []
  return value.filter(item => item && typeof item === 'object' && !Array.isArray(item))
}

function safePlainObject(value) {
  return (value && typeof value === 'object' && !Array.isArray(value)) ? value : {}
}

function safeNumber(value, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

// 数值字段一律先转数值再参与运算，避免 "100" + 20 变成字符串拼接
const NUMERIC_USER_FIELDS = ['level', 'exp', 'coins', 'totalAnswered', 'totalCorrect', 'studyDays']

function normalizeUserData(data) {
  const user = safePlainObject(data)
  NUMERIC_USER_FIELDS.forEach((key) => {
    user[key] = safeNumber(user[key], key === 'level' ? 1 : 0)
  })
  return user
}

function normalizeGameData(data) {
  const game = safePlainObject(data)
  game.answerHistory = safeArray(game.answerHistory)
  game.wrongQuestions = safeArray(game.wrongQuestions)
  game.questionStats = Object.fromEntries(
    Object.entries(safePlainObject(game.questionStats)).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v))
  )
  game.readEvents = Array.isArray(game.readEvents) ? game.readEvents.filter(id => typeof id === 'string') : []
  return game
}


/**
 * 加载指定层级的数据
 */
function normalizeStoredLayer(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const version = parsed._dataVersion || 1
  if (version < CURRENT_DATA_VERSION) {
    const { _dataVersion, _updatedAt, ...migrated } = migrateData(parsed, version) || {}
    return migrated
  }
  const { _dataVersion, _updatedAt, ...data } = parsed
  return data
}

function loadLayer(key, defaultValue = {}) {
  // 已确认损坏且原文未变：继续按空档返回给界面，但绝不触发写回
  if (rawStillDamaged(key)) return defaultValue
  if (isStorageReady()) {
    const layerName = LAYER_NAME_BY_KEY[key]
    if (layerName) {
      const stored = engineGetLayerRaw(layerName)
      if (!stored) return defaultValue
      const copy = typeof structuredClone === 'function' ? structuredClone(stored) : JSON.parse(JSON.stringify(stored))
      return normalizeStoredLayer(copy) || defaultValue
    }
  }
  const rawItem = getRawItem(key)
  if (!rawItem) return defaultValue
  let raw = null
  try {
    raw = storage.getItem(key)
  } catch (e) {
    raw = null
  }
  if (!raw) {
    // 存储里有原文但读不出来：隔离证据，保持原文不动
    console.warn(`[DataManager] ${key} 无法解析，已隔离原文并跳过覆盖`)
    markLayerDamaged(key, 'parse')
    return defaultValue
  }
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      console.warn(`[DataManager] ${key} 结构异常，已隔离原文并跳过覆盖`)
      markLayerDamaged(key, 'shape')
      return defaultValue
    }
    const version = parsed._dataVersion || 1
    if (version < CURRENT_DATA_VERSION) {
      // 迁移分支也要剥掉内部字段，否则调用方拿到的层数据会多出 _dataVersion/_updatedAt，
      // 进同步对比时被当成内容差异反复推送
      const { _dataVersion, _updatedAt, ...migrated } = migrateData(parsed, version) || {}
      return migrated
    }
    // 删除内部字段后返回
    const { _dataVersion, _updatedAt, ...data } = parsed
    return data
  } catch (e) {
    console.warn(`[DataManager] Failed to load ${key}:`, e)
    markLayerDamaged(key, 'parse')
  }
  return defaultValue
}

/**
 * 保存指定层级的数据
 */
function saveLayer(key, data, options = {}) {
  // 损坏层默认只读：原文未变前不写回，保证证据与原始进度不被空档覆盖。
  // 只有用户显式恢复/导入（force）才解除只读。
  if (rawStillDamaged(key)) {
    if (!options.force) {
      console.warn(`[DataManager] ${key} 存档损坏，保留原文并跳过本次写入`)
      return false
    }
    clearLayerDamage(key)
  }
  let incoming = data
  if (_layerBeforeSaveHook) {
    try {
      const prev = readLayerPayloadRaw(key)
      const merged = _layerBeforeSaveHook(key, data, prev)
      if (merged && typeof merged === 'object') incoming = merged
    } catch (e) {
      console.warn('[DataManager] layer before-save hook failed:', e)
    }
  }
  const toSave = {
    ...incoming,
    _dataVersion: CURRENT_DATA_VERSION,
    _updatedAt: Date.now()
  }
  const layerName = LAYER_NAME_BY_KEY[key]
  if (isStorageReady() && layerName) {
    engineSetLayer(layerName, toSave)
  } else {
    storage.setItem(key, JSON.stringify(toSave))
  }
  if (_layerSavedHook) {
    try {
      _layerSavedHook(key)
    } catch (e) {
      console.warn('[DataManager] layer saved hook failed:', e)
    }
  }
  return true
}

// 原子事务：以 localStorage 当前内容为准做读-改-写，写前复核是否被其他标签改写，
// 冲突则重读重算；成功后把结果同步给 cloudSync 作为本标签新基线。
// updater(payload) 返回 { data, result } 表示要写入；返回 null/undefined 表示放弃写入。
const KEY_TO_LAYER = {
  [STORAGE_KEYS.USER]: 'user',
  [STORAGE_KEYS.STUDY]: 'study',
  [STORAGE_KEYS.GAME]: 'game',
  [STORAGE_KEYS.SETTINGS]: 'settings'
}

// 写后回读用的独立 token 键：不写进存档 payload，避免污染云同步内容
const TX_TOKEN_PREFIX = 'ste_tx_token_'

// token 回读必须与写入同口径：storage 会把值签名包装成 {__signedData, __signature}，
// 回读再 JSON.stringify 出来。直接 setItem 裸字符串、getItem 拿回来会多两个引号，
// 比较永远不等（1.7.0 起所有真正改数据的写盘都被误判 conflict 的根因）。
// 这里统一按对象写、按对象读，取同一个 t 字段。
function readTxToken(txKey) {
  let raw = ''
  try {
    raw = storage.getItem(txKey) || ''
  } catch (e) {
    return ''
  }
  if (!raw) return ''
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && typeof parsed.t === 'string') return parsed.t
    // 兼容旧口径：裸字符串 / 被包装过的字符串
    if (typeof parsed === 'string') return parsed
  } catch (e) {
    return raw
  }
  return ''
}

// 判断「落盘内容是不是本轮写进去的」：双方都按同一序列化口径解析后比较，
// 只要是我们写的那份就是成功；解析不了的按不一致处理。
function payloadIsWhatWeWrote(raw, written) {
  if (!raw) return false
  try {
    return JSON.stringify(JSON.parse(raw)) === JSON.stringify(written)
  } catch (e) {
    return false
  }
}

// 同域双标签回环抑制：把远端写入回灌进 store 时短暂闭麦，
// 否则自己的 reload 会触发订阅 → 500ms 后整层保存 → 广播 → 对端再 reload，无限循环。
let _autoSaveMuteUntil = 0
// 回灌窗口：loadFromStorage 触发的订阅（Pinia 默认在微任务里 flush）不算用户改动，
// 用时间窗与闭麦期内的真实用户操作区分开。
let _storeReloadAt = 0

export function muteAutoSave(ms = 1500) {
  const until = Date.now() + Math.max(0, Number(ms) || 0)
  if (until > _autoSaveMuteUntil) _autoSaveMuteUntil = until
}

export function isAutoSaveMuted() {
  return Date.now() < _autoSaveMuteUntil
}

/** 标记一次远端回灌：闭麦的同时开一个短窗口，窗口内的订阅按「回灌」处理 */
export function markStoreReload(ms = 1500) {
  _storeReloadAt = Date.now()
  muteAutoSave(ms)
}

export function isStoreReloading() {
  return Date.now() - _storeReloadAt < 250
}

// 事务收尾：无论成功还是冲突，都要同步本标签基线并打脏标记。
// 否则下一次普通保存会拿旧基线做三方合并，把已落盘的扣减再算一遍（金币被扣两次）。
function syncTxHooks(key, data) {
  if (_layerBaselineHook) {
    try {
      _layerBaselineHook(key, data)
    } catch (e) {
      console.warn('[DataManager] layer baseline hook failed:', e)
    }
  }
  notifyLayerDirty(KEY_TO_LAYER[key] || '')
}

// 事务冲突时把共享存储里的最新 payload 带给调用方，避免用空对象覆盖内存状态
function readPayloadForConflict(key) {
  try {
    const raw = storage.getItem(key)
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (parsed && typeof parsed === 'object') {
      const { _dataVersion, _updatedAt, ...rest } = parsed
      return rest
    }
  } catch (e) {
    /* 读不到就返回空对象 */
  }
  return {}
}

export function transactLayer(key, updater) {
  // 损坏层不参与事务写，避免读空后把原文覆盖掉
  if (rawStillDamaged(key)) {
    return { ok: false, reason: 'damaged', data: {}, result: {} }
  }
  if (isStorageReady()) {
    const layerName = LAYER_NAME_BY_KEY[key]
    if (layerName) {
      const outcome = transactLayerInStorage(layerName, (payload) => {
        const output = updater(payload)
        if (!output || !output.data) return output
        return {
          ...output,
          data: {
            ...output.data,
            _dataVersion: CURRENT_DATA_VERSION,
            _updatedAt: Date.now()
          }
        }
      })
      if (outcome.ok) {
        syncTxHooks(key, outcome.data)
      } else if (outcome.reason === 'abort' && _layerBaselineHook) {
        try {
          _layerBaselineHook(key, outcome.data)
        } catch (e) {
          console.warn('[DataManager] layer baseline hook failed:', e)
        }
      }
      return outcome
    }
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const rawBefore = storage.getItem(key)
    let payload = {}
    try {
      const parsed = typeof rawBefore === 'string' ? JSON.parse(rawBefore) : rawBefore
      if (parsed && typeof parsed === 'object') {
        const { _dataVersion, _updatedAt, ...rest } = parsed
        payload = rest
      }
    } catch (e) {
      payload = {}
    }
    const output = updater(payload)
    if (!output || !output.data) {
      // 放弃写入时也刷新本标签基线：本次事务已经读到共享存储的最新内容，
      // 若仍拿旧基线做下一次普通保存，会把「别的标签已扣的金币」再算一遍差值。
      if (_layerBaselineHook) {
        try {
          _layerBaselineHook(key, payload)
        } catch (e) {
          console.warn('[DataManager] layer baseline hook failed:', e)
        }
      }
      return { ok: false, reason: (output && output.reason) || 'abort', data: payload, result: (output && output.result) || {} }
    }
    if (storage.getItem(key) !== rawBefore) continue
    const txKey = TX_TOKEN_PREFIX + key
    const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    // 写前记 token、写后回读：另一个标签在窗口内写过则本轮的写不可信。
    // 这里不能 continue 重跑 updater：本轮 payload 已落盘，重跑会把扣减/累加再算一次。
    // 仍收不住的窗口：A 回读到自己 token 之后、B 才写 token，双方可能都成功；
    // 彻底解决需要 Web Locks（异步）或服务端 CAS，当前调用方是同步接口，不能改 async 锁。
    storage.setItem(txKey, JSON.stringify({ t: token }))
    const toSave = {
      ...output.data,
      _dataVersion: CURRENT_DATA_VERSION,
      _updatedAt: Date.now()
    }
    storage.setItem(key, JSON.stringify(toSave))
    const dataBack = storage.getItem(key)
    const tokenBack = readTxToken(txKey)
    // 判定以「落盘内容是不是本轮写的」为准：确认是我们的数据就必须按成功返回，
    // 不能再出现「已经写进去了、却告诉调用方失败」导致扣费被重试。
    if (!payloadIsWhatWeWrote(dataBack, toSave)) {
      // 真冲突：这段窗口里别的标签覆盖了本次写入，本轮改动没有落盘。
      // 把落盘数据同步回调用方与基线，避免内存与磁盘不一致、也避免下次合并重复扣减。
      const onDisk = readPayloadForConflict(key)
      syncTxHooks(key, onDisk)
      return { ok: false, reason: 'conflict', data: onDisk, result: { code: 'conflict' } }
    }
    if (tokenBack !== token) {
      // token 不同但数据确认是本轮写入：属于回读口径/并发窗口差异，不是真冲突，按成功处理
      console.warn('[DataManager] tx token mismatch but payload is ours, treated as success:', key)
    }
    const readback = loadLayer(key, output.data)
    syncTxHooks(key, readback)
    return { ok: true, data: readback, result: output.result || {} }
  }
  // 重试耗尽：同样要同步基线 + 脏标记，否则下次普通保存会把差值再算一遍
  const latest = readPayloadForConflict(key)
  syncTxHooks(key, latest)
  return { ok: false, reason: 'conflict', data: latest, result: { code: 'conflict' } }
}

// ==================== 词书版本管理 ====================

/**
 * 检查词书是否有更新
 * @param {string} bookId - 词书ID
 * @returns {boolean} 是否有更新
 */
export function checkBookUpdate(bookId) {
  const meta = getMeta()
  const currentVersion = BOOK_CONTENT_VERSIONS[bookId]
  const savedVersion = meta.bookVersions[bookId]
  return currentVersion !== savedVersion
}

/**
 * 更新词书版本记录
 * @param {string} bookId - 词书ID
 */
export function updateBookVersion(bookId) {
  const meta = getMeta()
  meta.bookVersions[bookId] = BOOK_CONTENT_VERSIONS[bookId]
  saveMeta(meta)
}

/**
 * 获取所有有更新的词书
 */
export function getUpdatedBooks() {
  const meta = getMeta()
  const updated = []
  for (const [bookId, currentVersion] of Object.entries(BOOK_CONTENT_VERSIONS)) {
    if (meta.bookVersions[bookId] !== currentVersion) {
      updated.push({ bookId, fromVersion: meta.bookVersions[bookId], toVersion: currentVersion })
    }
  }
  return updated
}

/**
 * 合并词书学习记录（处理词书更新后的数据迁移）
 * @param {Array} oldRecords - 旧学习记录
 * @param {Array} newPoints - 新词书的所有知识点
 * @param {string} bookId - 词书ID
 */
export function mergeBookRecords(oldRecords, newPoints, bookId) {
  const newPointIds = new Set(newPoints.map(p => p.id))
  const recordMap = new Map()

  // 保留仍然存在的知识点的学习记录
  for (const record of oldRecords) {
    if (newPointIds.has(record.pointId)) {
      recordMap.set(record.pointId, {
        ...record,
        contentVersion: BOOK_CONTENT_VERSIONS[bookId] || '1.0.0'
      })
    }
  }

  // 为新增知识点创建初始记录
  for (const point of newPoints) {
    if (!recordMap.has(point.id)) {
      recordMap.set(point.id, {
        pointId: point.id,
        bookId: bookId,
        status: 'new', // new, learning, review, mastered
        reviewCount: 0,
        correctCount: 0,
        wrongCount: 0,
        lastReviewDate: null,
        nextReviewDate: null,
        contentVersion: BOOK_CONTENT_VERSIONS[bookId] || '1.0.0',
        addedAt: Date.now()
      })
    }
  }

  return Array.from(recordMap.values())
}

// ==================== 数据备份/导出 ====================

// 题目报错记录（闯关页写入，随备份一起导出/恢复）
const QUESTION_ERROR_KEY = 'question_error_reports'

function loadQuestionErrorReports() {
  try {
    const stored = uni.getStorageSync(QUESTION_ERROR_KEY)
    if (!stored) return []
    const list = typeof stored === 'string' ? JSON.parse(stored) : stored
    return Array.isArray(list) ? list : []
  } catch (e) {
    return []
  }
}

/**
 * 导出所有数据为 JSON 对象
 */
export function exportAllData() {
  const meta = getMeta()
  const errorReports = loadQuestionErrorReports()
  const exportData = {
    exportVersion: '1.0',
    exportTime: Date.now(),
    appVersion: meta.appVersion,
    dataVersion: CURRENT_DATA_VERSION,
    user: loadLayer(STORAGE_KEYS.USER, {}),
    study: loadLayer(STORAGE_KEYS.STUDY, {}),
    game: loadLayer(STORAGE_KEYS.GAME, {}),
    settings: loadLayer(STORAGE_KEYS.SETTINGS, {}),
    questionErrorReports: errorReports,
    questionErrorReportCount: errorReports.length
  }
  return exportData
}

/** UTF-8 字符串转 base64（Capacitor Filesystem 写文本用） */
function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

/**
 * 导出数据为文件（APP端保存到本地；Capacitor 壳写原生文件并调起分享）
 */
export async function exportToFile() {
  const data = exportAllData()
  const jsonStr = JSON.stringify(data, null, 2)
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const fileName = `时空探险家备份_${timestamp}.json`

  // #ifdef APP-PLUS
  // APP端保存到下载目录
  const fs = uni.getFileSystemManager()
  const filePath = `${uni.env.USER_DATA_PATH}/${fileName}`
  try {
    fs.writeFileSync(filePath, jsonStr, 'utf8')
    return { success: true, filePath, fileName, size: jsonStr.length }
  } catch (e) {
    return { success: false, error: e.message }
  }
  // #endif

  // #ifdef H5
  // Capacitor 套壳：WebView 不处理 a.download，改为写原生文件并调起系统分享
  const { isNativeShell } = await import('./nativeShell.js')
  if (isNativeShell()) {
    try {
      const { Filesystem, Directory } = await import('@capacitor/filesystem')
      const written = await Filesystem.writeFile({
        path: fileName,
        data: toBase64Utf8(jsonStr),
        directory: Directory.External,
        recursive: true
      })
      // 用户取消分享不算导出失败：文件已经落在应用外部目录
      try {
        const { Share } = await import('@capacitor/share')
        await Share.share({
          title: '时空印记备份',
          text: '时空印记备份文件',
          url: written.uri,
          dialogTitle: '导出备份'
        })
      } catch (e) { /* 无分享目标或用户取消 */ }
      return { success: true, fileName, filePath: written.uri, size: jsonStr.length }
    } catch (e) {
      return { success: false, error: e.message || '导出失败' }
    }
  }
  // H5端下载文件
  const blob = new Blob([jsonStr], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
  return { success: true, fileName }
  // #endif

  return { success: false, error: '当前平台不支持文件导出' }
}

/**
 * 从 JSON 对象导入数据
 * @param {Object} data - 导入的数据
 * @param {Object} options - 选项 { merge: boolean }
 */
export function importFromData(data, options = {}) {
  if (!data || typeof data !== 'object') {
    return { success: false, error: '数据格式无效' }
  }

  try {
    // 数据版本检查
    const importVersion = data.dataVersion || 1
    if (importVersion > CURRENT_DATA_VERSION) {
      return { success: false, error: '备份数据版本高于当前应用，请升级应用后导入' }
    }

    if (options.merge) {
      // 合并模式：保留本地数据，导入数据补充
      return mergeImportData(data)
    } else {
      // 覆盖模式：完全替换（用户显式导入，允许写回损坏层）
      if (data.user) saveLayer(STORAGE_KEYS.USER, data.user, { force: true })
      if (data.study) saveLayer(STORAGE_KEYS.STUDY, data.study, { force: true })
      if (data.game) saveLayer(STORAGE_KEYS.GAME, data.game, { force: true })
      if (data.settings) saveLayer(STORAGE_KEYS.SETTINGS, data.settings, { force: true })
    }

    // 报错记录：老备份没有该字段时保持现状，不覆盖
    if (Array.isArray(data.questionErrorReports) && data.questionErrorReports.length) {
      uni.setStorageSync(QUESTION_ERROR_KEY, JSON.stringify(data.questionErrorReports))
    }

    // 更新元数据
    const meta = getMeta()
    meta.lastBackupAt = Date.now()
    saveMeta(meta)

    return { success: true, message: '数据导入成功' }
  } catch (e) {
    return { success: false, error: e.message }
  }
}

/**
 * 合并导入数据（取较新的数据）
 */
function mergeImportData(importData) {
  const layers = [
    { key: STORAGE_KEYS.USER, data: importData.user },
    { key: STORAGE_KEYS.STUDY, data: importData.study },
    { key: STORAGE_KEYS.GAME, data: importData.game },
    { key: STORAGE_KEYS.SETTINGS, data: importData.settings }
  ]

  for (const { key, data } of layers) {
    if (!data) continue
    const local = loadLayer(key, {})
    const merged = { ...local, ...data }
    // 对于数组类型的数据，取并集；老存档缺 readEvents 时按空数组参与并集，避免导入记录被丢
    for (const [k, v] of Object.entries(data)) {
      const localValue = k === 'readEvents' && !Array.isArray(local[k]) ? [] : local[k]
      if (Array.isArray(v) && Array.isArray(localValue)) {
        // 根据类型选择合并策略
        if (k === 'wrongQuestions') {
          // 错题条目没有 lastUpdated 字段（实际写入的是 lastWrongTime / wrongCount，见 store 答题处），
          // 按时间取新，错误次数取较大值：导入侧的新次数不会被本地旧值挡住。
          // 旧题号先归一到新题号，避免同题新旧 id 并存时另一半的次数/首错日被丢掉
          const map = new Map()
          for (const item of [...localValue, ...v]) {
            const rawId = item.id || item.pointId
            if (!rawId) continue
            const id = migrateQuestionId(rawId)
            const entry = id === rawId ? item : { ...item, id }
            const existing = map.get(id)
            if (!existing) {
              map.set(id, entry)
              continue
            }
            const entryTime = Number(entry.lastWrongTime) || 0
            const existTime = Number(existing.lastWrongTime) || 0
            const newer = entryTime >= existTime ? entry : existing
            const older = newer === entry ? existing : entry
            const wrongCount = Math.max(Number(newer.wrongCount) || 0, Number(older.wrongCount) || 0)
            const firstNew = Number(newer.firstWrongTime) || 0
            const firstOld = Number(older.firstWrongTime) || 0
            const firstWrongTime = firstNew && firstOld
              ? Math.min(firstNew, firstOld)
              : (firstNew || firstOld || newer.firstWrongTime)
            map.set(id, { ...newer, wrongCount, firstWrongTime })
          }
          merged[k] = Array.from(map.values())
        } else if (k === 'bookStudyRecords') {
          // 按ID去重合并
          const map = new Map()
          for (const item of [...localValue, ...v]) {
            const id = item.id || item.pointId
            if (id) {
              const existing = map.get(id)
              if (!existing || (item.lastUpdated || 0) > (existing.lastUpdated || 0)) {
                map.set(id, item)
              }
            }
          }
          merged[k] = Array.from(map.values())
        } else if (k === 'answerHistory') {
          // 按时间合并，取最新的
          const all = [...localValue, ...v]
          all.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
          const seen = new Set()
          merged[k] = []
          for (const item of all) {
            const key = item.id || `${item.questionId}_${item.timestamp}`
            if (!seen.has(key)) {
              seen.add(key)
              merged[k].push(item)
            }
          }
        } else {
          // 简单取并集
          merged[k] = [...new Set([...localValue, ...v])]
        }
      } else if (k === 'reviewQueue' && v && typeof v === 'object') {
        // 间隔重复队列按题键合并，避免备份导入覆盖本地排程
        merged[k] = mergeReviewQueue({}, local[k], v)
      }
    }
    saveLayer(key, merged, { force: true })
  }

  // 报错记录按「时间戳+题目+问题类型」去重合并
  if (Array.isArray(importData.questionErrorReports) && importData.questionErrorReports.length) {
    const map = new Map()
    for (const item of [...loadQuestionErrorReports(), ...importData.questionErrorReports]) {
      const id = `${item.timestamp || 0}_${item.quizId || ''}_${item.issue || ''}`
      if (!map.has(id)) map.set(id, item)
    }
    uni.setStorageSync(QUESTION_ERROR_KEY, JSON.stringify(Array.from(map.values())))
  }

  return { success: true, message: '数据合并成功' }
}

// ==================== 数据清理 ====================

/**
 * 清理过期数据
 * @param {number} maxAgeDays - 最大保留天数
 */
export function cleanupOldData(maxAgeDays = 365) {
  const cutoff = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000
  const game = loadLayer(STORAGE_KEYS.GAME, {})

  // 清理旧答题历史
  if (game.answerHistory) {
    const before = game.answerHistory.length
    game.answerHistory = game.answerHistory.filter(h => (h.timestamp || 0) > cutoff)
    console.log(`[DataManager] Cleaned answer history: ${before} -> ${game.answerHistory.length}`)
  }

  // 清理旧错题（已掌握的）
  if (game.wrongQuestions) {
    const before = game.wrongQuestions.length
    game.wrongQuestions = game.wrongQuestions.filter(q => {
      // 保留最近答错的，或wrongCount > 0的
      return (q.wrongCount || 0) > 0 || (q.lastWrongTime || 0) > cutoff
    })
    console.log(`[DataManager] Cleaned wrong questions: ${before} -> ${game.wrongQuestions.length}`)
  }

  saveLayer(STORAGE_KEYS.GAME, game)
}

// ==================== 导出 API ====================

export const dataManager = {
  // 元数据
  getMeta,
  saveMeta,

  // 分层数据
  loadUser: () => normalizeUserData(loadLayer(STORAGE_KEYS.USER, {})),
  saveUser: (data) => saveLayer(STORAGE_KEYS.USER, data),
  loadStudy: () => loadLayer(STORAGE_KEYS.STUDY, {}),
  saveStudy: (data) => saveLayer(STORAGE_KEYS.STUDY, data),
  // 老存档可能没有已读事件集合，读出时补默认空数组，保证调用方拿到稳定类型；
  // 历史/错题/题统计被写坏时按空数组或丢弃坏条目降级，不阻断启动与答题
  loadGame: () => normalizeGameData(loadLayer(STORAGE_KEYS.GAME, {})),
  saveGame: (data) => saveLayer(STORAGE_KEYS.GAME, data),
  loadSettings: () => loadLayer(STORAGE_KEYS.SETTINGS, {}),
  saveSettings: (data) => saveLayer(STORAGE_KEYS.SETTINGS, data),
  // 云端落盘时按层原样写回（内部会带上版本号/更新时间和写前合并）
  saveLayer,

  // 词书版本
  checkBookUpdate,
  updateBookVersion,
  getUpdatedBooks,
  mergeBookRecords,

  // 备份导出
  exportAllData,
  exportToFile,
  importFromData,

  // 清理
  cleanupOldData,

  // 存档损坏
  isLayerDamaged,
  clearLayerDamage,
  consumeStorageDamageNotice,

  // 常量
  CURRENT_DATA_VERSION,
  STORAGE_KEYS,
  BOOK_CONTENT_VERSIONS
}

export default dataManager
