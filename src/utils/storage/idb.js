/**
 * IndexedDB 后端：网页端 P0 的持久层。
 *
 * 一个库内按对象仓拆分：
 * - layer          四层完整快照（兼容旧结构与恢复）
 * - level_unlock   解锁关卡
 * - level_progress 关卡进度
 * - question_stats 题目对错与掌握度
 * - wrong_queue    错题队列
 * - answer_log     答题流水（最近 500 条）
 * - kv             元数据
 *
 * 写入以 layer 快照为准，同时增量同步四类行视图；读取启动时一次性装入内存。
 */
import { LAYER_NAMES, deriveGameRows } from './core.js'

const DB_NAME = 'ste_storage'
const DB_VERSION = 1

const STORE_LAYER = 'layer'
const STORE_KV = 'kv'
const STORE_UNLOCK = 'level_unlock'
const STORE_PROGRESS = 'level_progress'
const STORE_STATS = 'question_stats'
const STORE_WRONG = 'wrong_queue'
const STORE_ANSWERS = 'answer_log'

const META_KEY = 'meta'

function openDatabase(name) {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'))
      return
    }
    const request = indexedDB.open(name, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_LAYER)) {
        db.createObjectStore(STORE_LAYER, { keyPath: 'name' })
      }
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV, { keyPath: 'k' })
      }
      if (!db.objectStoreNames.contains(STORE_UNLOCK)) {
        db.createObjectStore(STORE_UNLOCK, { keyPath: 'level_id' })
      }
      if (!db.objectStoreNames.contains(STORE_PROGRESS)) {
        db.createObjectStore(STORE_PROGRESS, { keyPath: 'level_id' })
      }
      if (!db.objectStoreNames.contains(STORE_STATS)) {
        db.createObjectStore(STORE_STATS, { keyPath: 'qid' })
      }
      if (!db.objectStoreNames.contains(STORE_WRONG)) {
        db.createObjectStore(STORE_WRONG, { keyPath: 'qid' })
      }
      if (!db.objectStoreNames.contains(STORE_ANSWERS)) {
        db.createObjectStore(STORE_ANSWERS, { autoIncrement: true })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'))
    request.onblocked = () => reject(new Error('IndexedDB blocked'))
  })
}

function runTransaction(db, stores, mode, fn) {
  return new Promise((resolve, reject) => {
    let transaction
    try {
      transaction = db.transaction(stores, mode)
    } catch (e) {
      reject(e)
      return
    }
    let output
    transaction.oncomplete = () => resolve(output)
    transaction.onerror = () => reject(transaction.error || new Error('transaction failed'))
    transaction.onabort = () => reject(transaction.error || new Error('transaction aborted'))
    try {
      output = fn(transaction)
    } catch (e) {
      try { transaction.abort() } catch (err) { /* 已中止 */ }
      reject(e)
    }
  })
}

function diffRows(prevRows, nextRows) {
  const upserts = []
  const deletes = []
  for (const [key, row] of nextRows) {
    const prev = prevRows.get(key)
    if (!prev || JSON.stringify(prev) !== JSON.stringify(row)) upserts.push(row)
  }
  for (const key of prevRows.keys()) {
    if (!nextRows.has(key)) deletes.push(key)
  }
  return { upserts, deletes }
}

function applyRows(store, rows) {
  for (const row of rows.upserts) store.put(row)
  for (const key of rows.deletes) store.delete(key)
}

function syncGameRows(transaction, prevPayload, nextPayload) {
  const prev = deriveGameRows(prevPayload || {})
  const next = deriveGameRows(nextPayload || {})

  applyRows(transaction.objectStore(STORE_UNLOCK), diffRows(prev.unlock, next.unlock))
  applyRows(transaction.objectStore(STORE_PROGRESS), diffRows(prev.progress, next.progress))
  applyRows(transaction.objectStore(STORE_STATS), diffRows(prev.stats, next.stats))
  applyRows(transaction.objectStore(STORE_WRONG), diffRows(prev.wrong, next.wrong))

  const prevAnswers = JSON.stringify((prevPayload && prevPayload.answerHistory) || [])
  const nextAnswers = JSON.stringify((nextPayload && nextPayload.answerHistory) || [])
  if (prevAnswers !== nextAnswers) {
    const answerStore = transaction.objectStore(STORE_ANSWERS)
    answerStore.clear()
    for (const row of next.answers) answerStore.add(row)
  }
}

export function createIdbBackend(options = {}) {
  const name = options.name || DB_NAME
  let db = null

  return {
    name: 'indexeddb',
    dbName: name,

    async open() {
      if (!db) db = await openDatabase(name)
      return db
    },

    async hasData() {
      return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_LAYER], 'readonly')
        const request = transaction.objectStore(STORE_LAYER).count()
        transaction.oncomplete = () => resolve(Number(request.result) > 0)
        transaction.onerror = () => reject(transaction.error || new Error('count failed'))
        transaction.onabort = () => reject(transaction.error || new Error('count aborted'))
      })
    },

    async loadAll() {
      const layers = {}
      let meta = null
      await new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_LAYER, STORE_KV], 'readonly')
        const layerRequest = transaction.objectStore(STORE_LAYER).getAll()
        const metaRequest = transaction.objectStore(STORE_KV).get(META_KEY)
        transaction.oncomplete = () => {
          for (const record of layerRequest.result || []) {
            if (record && LAYER_NAMES.includes(record.name)) layers[record.name] = record.payload
          }
          if (metaRequest.result) meta = metaRequest.result.v
          resolve()
        }
        transaction.onerror = () => reject(transaction.error || new Error('load failed'))
        transaction.onabort = () => reject(transaction.error || new Error('load aborted'))
      })
      return { layers, meta }
    },

    async importAll(layers, meta) {
      await runTransaction(db, [STORE_LAYER, STORE_KV], 'readwrite', (transaction) => {
        const layerStore = transaction.objectStore(STORE_LAYER)
        layerStore.clear()
        for (const layerName of LAYER_NAMES) {
          const payload = layers && layers[layerName]
          if (payload && typeof payload === 'object') {
            layerStore.put({ name: layerName, payload })
          }
        }
        const kvStore = transaction.objectStore(STORE_KV)
        kvStore.clear()
        if (meta && typeof meta === 'object') kvStore.put({ k: META_KEY, v: meta })
      })
    },

    async writeMeta(meta) {
      await runTransaction(db, [STORE_KV], 'readwrite', (transaction) => {
        transaction.objectStore(STORE_KV).put({ k: META_KEY, v: meta || {} })
      })
    },

    async writeLayer(layerName, payload) {
      await runTransaction(
        db,
        [STORE_LAYER, STORE_UNLOCK, STORE_PROGRESS, STORE_STATS, STORE_WRONG, STORE_ANSWERS],
        'readwrite',
        (transaction) => {
          const layerStore = transaction.objectStore(STORE_LAYER)
          const read = layerStore.get(layerName)
          read.onsuccess = () => {
            const prevPayload = read.result ? read.result.payload : null
            layerStore.put({ name: layerName, payload })
            if (layerName === 'game') syncGameRows(transaction, prevPayload, payload)
          }
        }
      )
    },

    close() {
      if (db) {
        db.close()
        db = null
      }
    }
  }
}

export function deleteIdbDatabase(name = DB_NAME) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
    request.onblocked = () => resolve()
  })
}
