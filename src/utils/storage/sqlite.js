/**
 * App 端 SQLite 后端（uni-app App-Plus）。
 *
 * 与 IndexedDB 后端使用同一份 core 接口，表结构一一对应：
 * ste_layer / ste_kv / ste_level_unlock / ste_level_progress /
 * ste_question_stats / ste_wrong_queue / ste_answer_log
 *
 * plus.sqlite 只有异步 API，因此 App 启动仍由 plus.storage 同步缓存兜底；
 * SQLite 负责权威落盘与后续查询，首次打开且库为空时自动从同步缓存导入。
 */
import { LAYER_NAMES, deriveGameRows } from './core.js'

const DB_NAME = 'ste_storage'
const DB_PATH = '_doc/ste_storage.db'

const META_KEY = 'meta'

const CREATE_SQL = [
  'CREATE TABLE IF NOT EXISTS ste_layer (name TEXT PRIMARY KEY, payload TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS ste_kv (k TEXT PRIMARY KEY, v TEXT)',
  'CREATE TABLE IF NOT EXISTS ste_level_unlock (level_id TEXT PRIMARY KEY, unlocked_at INTEGER)',
  'CREATE TABLE IF NOT EXISTS ste_level_progress (level_id TEXT PRIMARY KEY, payload TEXT)',
  'CREATE TABLE IF NOT EXISTS ste_question_stats (qid TEXT PRIMARY KEY, payload TEXT)',
  'CREATE TABLE IF NOT EXISTS ste_wrong_queue (qid TEXT PRIMARY KEY, payload TEXT)',
  'CREATE TABLE IF NOT EXISTS ste_answer_log (id INTEGER PRIMARY KEY AUTOINCREMENT, qid TEXT, is_correct INTEGER, timestamp INTEGER)'
]

function q(value) {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '0'
  return "'" + String(value).replace(/'/g, "''") + "'"
}

function chunk(list, size) {
  const out = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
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

function waitForPlus() {
  return new Promise((resolve, reject) => {
    if (typeof plus !== 'undefined' && plus.sqlite) {
      resolve()
      return
    }
    let tries = 0
    const timer = setInterval(() => {
      if (typeof plus !== 'undefined' && plus.sqlite) {
        clearInterval(timer)
        resolve()
        return
      }
      tries += 1
      if (tries > 100) {
        clearInterval(timer)
        reject(new Error('plus.sqlite unavailable'))
      }
    }, 50)
  })
}

function invoke(method, options) {
  return new Promise((resolve, reject) => {
    method({
      ...options,
      success: (result) => resolve(result),
      fail: (error) => reject(error)
    })
  })
}

export function createSqliteBackend(options = {}) {
  const snapshotProvider = options.snapshotProvider || null
  let opened = false
  let opening = null

  async function execute(sql) {
    await invoke(plus.sqlite.executeSql, { name: DB_NAME, sql })
  }

  async function select(sql) {
    const rows = await invoke(plus.sqlite.selectSql, { name: DB_NAME, sql })
    return Array.isArray(rows) ? rows : []
  }

  async function begin() {
    await invoke(plus.sqlite.transaction, { name: DB_NAME, operation: 'begin' })
  }

  async function commit() {
    await invoke(plus.sqlite.transaction, { name: DB_NAME, operation: 'commit' })
  }

  async function rollback() {
    try {
      await invoke(plus.sqlite.transaction, { name: DB_NAME, operation: 'rollback' })
    } catch (e) {
      // 已回滚或事务未建立
    }
  }

  async function runInTransaction(task) {
    await begin()
    try {
      const result = await task()
      await commit()
      return result
    } catch (e) {
      await rollback()
      throw e
    }
  }

  async function insertLayer(layerName, payload) {
    await execute('INSERT OR REPLACE INTO ste_layer (name, payload) VALUES(' + q(layerName) + ',' + q(JSON.stringify(payload || {})) + ')')
  }

  async function syncGameRows(prevPayload, nextPayload) {
    const prev = deriveGameRows(prevPayload || {})
    const next = deriveGameRows(nextPayload || {})

    const unlock = diffRows(prev.unlock, next.unlock)
    for (const rows of chunk(unlock.upserts, 120)) {
      await execute(rows.map((row) => 'INSERT OR REPLACE INTO ste_level_unlock (level_id, unlocked_at) VALUES(' + q(row.level_id) + ',' + q(row.unlocked_at) + ')'))
    }
    for (const rows of chunk(unlock.deletes, 120)) {
      await execute('DELETE FROM ste_level_unlock WHERE level_id IN (' + rows.map(q).join(',') + ')')
    }

    const progress = diffRows(prev.progress, next.progress)
    for (const rows of chunk(progress.upserts, 120)) {
      await execute(rows.map((row) => 'INSERT OR REPLACE INTO ste_level_progress (level_id, payload) VALUES(' + q(row.level_id) + ',' + q(JSON.stringify(row)) + ')'))
    }
    for (const rows of chunk(progress.deletes, 120)) {
      await execute('DELETE FROM ste_level_progress WHERE level_id IN (' + rows.map(q).join(',') + ')')
    }

    const stats = diffRows(prev.stats, next.stats)
    for (const rows of chunk(stats.upserts, 120)) {
      await execute(rows.map((row) => 'INSERT OR REPLACE INTO ste_question_stats (qid, payload) VALUES(' + q(row.qid) + ',' + q(JSON.stringify(row)) + ')'))
    }
    for (const rows of chunk(stats.deletes, 120)) {
      await execute('DELETE FROM ste_question_stats WHERE qid IN (' + rows.map(q).join(',') + ')')
    }

    const wrong = diffRows(prev.wrong, next.wrong)
    for (const rows of chunk(wrong.upserts, 120)) {
      await execute(rows.map((row) => 'INSERT OR REPLACE INTO ste_wrong_queue (qid, payload) VALUES(' + q(row.qid) + ',' + q(JSON.stringify(row)) + ')'))
    }
    for (const rows of chunk(wrong.deletes, 120)) {
      await execute('DELETE FROM ste_wrong_queue WHERE qid IN (' + rows.map(q).join(',') + ')')
    }

    const prevAnswers = JSON.stringify((prevPayload && prevPayload.answerHistory) || [])
    const nextAnswers = JSON.stringify((nextPayload && nextPayload.answerHistory) || [])
    if (prevAnswers !== nextAnswers) {
      await execute('DELETE FROM ste_answer_log')
      for (const rows of chunk(next.answers, 120)) {
        await execute(rows.map((row) => 'INSERT INTO ste_answer_log (qid, is_correct, timestamp) VALUES(' + q(row.qid) + ',' + q(row.is_correct) + ',' + q(row.timestamp) + ')'))
      }
    }
  }

  async function importAllInternal(layers, meta) {
    await runInTransaction(async () => {
      await execute(['DELETE FROM ste_layer', 'DELETE FROM ste_kv', 'DELETE FROM ste_level_unlock', 'DELETE FROM ste_level_progress', 'DELETE FROM ste_question_stats', 'DELETE FROM ste_wrong_queue', 'DELETE FROM ste_answer_log'])
      for (const layerName of LAYER_NAMES) {
        const payload = layers && layers[layerName]
        if (payload && typeof payload === 'object') await insertLayer(layerName, payload)
      }
      if (meta && typeof meta === 'object') {
        await execute('INSERT OR REPLACE INTO ste_kv (k, v) VALUES(' + q(META_KEY) + ',' + q(JSON.stringify(meta)) + ')')
      }
      if (layers && layers.game) await syncGameRows(null, layers.game)
    })
  }

  async function open() {
    if (opened) return
    if (opening) return opening
    opening = (async () => {
      await waitForPlus()
      await invoke(plus.sqlite.openDatabase, { name: DB_NAME, path: DB_PATH })
      await execute(CREATE_SQL)
      // 崩溃安全：WAL + FULL 同步，未提交事务在下次打开时回滚
      try { await execute('PRAGMA journal_mode=WAL') } catch (e) { /* 部分运行时不支持，忽略 */ }
      try { await execute('PRAGMA synchronous=FULL') } catch (e) { /* 同上 */ }
      try { await execute('PRAGMA busy_timeout=5000') } catch (e) { /* 同上 */ }
      const rows = await select('SELECT COUNT(*) AS c FROM ste_layer')
      const count = rows && rows[0] ? Number(rows[0].c) : 0
      if (count === 0 && snapshotProvider) {
        const snapshot = snapshotProvider()
        const hasLayer = LAYER_NAMES.some((name) => snapshot.layers && snapshot.layers[name])
        if (hasLayer || snapshot.meta) await importAllInternal(snapshot.layers, snapshot.meta)
      }
      opened = true
    })()
    try {
      await opening
    } finally {
      opening = null
    }
  }

  return {
    name: 'sqlite',
    dbName: DB_NAME,
    open,

    async loadAll() {
      await open()
      const layers = {}
      let meta = null
      const layerRows = await select('SELECT name, payload FROM ste_layer')
      for (const row of layerRows) {
        if (!row || !LAYER_NAMES.includes(row.name)) continue
        try { layers[row.name] = JSON.parse(row.payload) } catch (e) { /* 跳过损坏行 */ }
      }
      const metaRows = await select('SELECT v FROM ste_kv WHERE k=' + q(META_KEY))
      if (metaRows && metaRows[0]) {
        try { meta = JSON.parse(metaRows[0].v) } catch (e) { /* 跳过损坏元数据 */ }
      }
      return { layers, meta }
    },

    async importAll(layers, meta) {
      await open()
      await importAllInternal(layers, meta)
    },

    async writeMeta(meta) {
      await open()
      await execute('INSERT OR REPLACE INTO ste_kv (k, v) VALUES(' + q(META_KEY) + ',' + q(JSON.stringify(meta || {})) + ')')
    },

    async writeLayer(layerName, payload, prevPayload) {
      await open()
      await runInTransaction(async () => {
        let prev = prevPayload
        if (prev === undefined || prev === null) {
          const rows = await select('SELECT payload FROM ste_layer WHERE name=' + q(layerName))
          if (rows && rows[0]) {
            try { prev = JSON.parse(rows[0].payload) } catch (e) { prev = null }
          }
        }
        await insertLayer(layerName, payload)
        if (layerName === 'game') await syncGameRows(prev, payload)
      })
    }
  }
}
