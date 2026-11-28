/**
 * 存储内核：与平台无关的内存镜像 + 串行异步落盘。
 *
 * 读接口保持同步（启动时由 backend 预加载到内存），写接口同步更新内存、异步排队落盘，
 * 这样上层 store 的同步读写语义不变，只是持久层从 localStorage 换成了可替换的 backend。
 */

export const LAYER_NAMES = ['user', 'study', 'game', 'settings']

export const LAYER_KEY_BY_NAME = {
  user: 'ste_user_profile',
  study: 'ste_study_records',
  game: 'ste_game_data',
  settings: 'ste_app_settings'
}

export const LAYER_NAME_BY_KEY = {
  ste_user_profile: 'user',
  ste_study_records: 'study',
  ste_game_data: 'game',
  ste_app_settings: 'settings'
}

export function stripInternal(payload) {
  if (!payload || typeof payload !== 'object') return {}
  const { _dataVersion, _updatedAt, ...rest } = payload
  return rest
}

function clone(value) {
  if (value === undefined || value === null) return value
  if (typeof structuredClone === 'function') {
    try { return structuredClone(value) } catch (e) { /* 回退 JSON */ }
  }
  return JSON.parse(JSON.stringify(value))
}

function emptyLayer() {
  return {}
}

function asArray(value) {
  return Array.isArray(value) ? value : []
}

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function levelIdOf(item) {
  if (typeof item === 'string') return item
  if (item && typeof item === 'object') return item.id || item.levelId || item.level_id || ''
  return ''
}

/**
 * 从 game 层派生四类核心数据的行视图，供 IndexedDB / SQLite 按表存放。
 * 只读派生，不修改入参。
 */
export function deriveGameRows(payload) {
  const game = asObject(payload)
  const unlock = new Map()
  for (const item of asArray(game.unlockedLevels)) {
    const id = levelIdOf(item)
    if (id) unlock.set(String(id), { level_id: String(id), unlocked_at: 0 })
  }

  const progress = new Map()
  for (const [levelId, row] of Object.entries(asObject(game.levelProgress))) {
    if (!levelId) continue
    progress.set(String(levelId), { ...asObject(row), level_id: String(levelId) })
  }

  const stats = new Map()
  for (const [qid, row] of Object.entries(asObject(game.questionStats))) {
    if (!qid) continue
    stats.set(String(qid), { ...asObject(row), qid: String(qid) })
  }

  const wrong = new Map()
  for (const item of asArray(game.wrongQuestions)) {
    const qid = item && (item.id || item.questionId || item.qid)
    if (!qid) continue
    wrong.set(String(qid), {
      qid: String(qid),
      wrong_count: Number(item.wrongCount || item.wrong_count || 1),
      last_wrong_at: Number(item.lastWrongAt || item.last_wrong_at || 0),
      payload: item
    })
  }

  const answers = asArray(game.answerHistory).slice(0, 500).map((item) => ({
    qid: String(item.questionId || item.id || ''),
    is_correct: item.isCorrect ? 1 : 0,
    timestamp: Number(item.timestamp || 0)
  }))

  return { unlock, progress, stats, wrong, answers }
}

function invariantOf(payload) {
  const game = asObject(payload)
  const stats = asObject(game.questionStats)
  let correctSum = 0
  let wrongSum = 0
  for (const row of Object.values(stats)) {
    correctSum += Number(row && row.correct) || 0
    wrongSum += Number(row && (row.wrong || row.count - row.correct)) || 0
  }
  return {
    unlockCount: asArray(game.unlockedLevels).length,
    progressCount: Object.keys(asObject(game.levelProgress)).length,
    statsCount: Object.keys(stats).length,
    correctSum,
    wrongSum,
    wrongCount: asArray(game.wrongQuestions).length,
    masteredCount: asArray(game.masteredQuestionIds).length,
    answerHistoryCount: asArray(game.answerHistory).length,
    coins: Number(game.coins) || 0,
    exp: Number(game.exp) || 0
  }
}

export function createStorageCore(backend) {
  const memory = new Map()
  let meta = null
  let queue = Promise.resolve()
  const errors = []
  let writeCount = 0
  let lastWriteAt = 0
  let hydrated = false

  function absorb(snapshot) {
    const layers = asObject(snapshot && snapshot.layers)
    for (const name of LAYER_NAMES) {
      if (layers[name] && typeof layers[name] === 'object') {
        memory.set(name, clone(layers[name]))
      }
    }
    if (snapshot && snapshot.meta && typeof snapshot.meta === 'object') {
      meta = clone(snapshot.meta)
    }
    hydrated = true
  }

  function enqueue(task) {
    queue = queue.then(task).then(() => {
      writeCount += 1
      lastWriteAt = Date.now()
    }).catch((e) => {
      errors.push(String(e && e.message ? e.message : e))
      if (errors.length > 20) errors.shift()
      console.warn('[Storage] 落盘失败:', e)
    })
    return queue
  }

  const core = {
    backendName: backend.name,
    isHydrated() { return hydrated },

    async hydrate() {
      absorb(await backend.loadAll())
    },

    hydrateSync() {
      if (typeof backend.loadAllSync !== 'function') {
        throw new Error('backend 不支持同步加载')
      }
      absorb(backend.loadAllSync())
    },

    getLayerRaw(name) {
      return memory.get(name)
    },

    getLayer(name) {
      const payload = memory.get(name)
      return payload ? stripInternal(clone(payload)) : null
    },

    getMeta() {
      return meta ? clone(meta) : null
    },

    saveMeta(nextMeta) {
      meta = clone(nextMeta) || {}
      if (typeof backend.writeMetaSync === 'function') {
        try { backend.writeMetaSync(meta) } catch (e) { console.warn('[Storage] 同步缓存写入失败:', e) }
      }
      enqueue(() => backend.writeMeta(meta))
    },

    setLayer(name, payload) {
      const prev = memory.get(name)
      const next = clone(payload) || {}
      memory.set(name, next)
      if (typeof backend.writeLayerSync === 'function') {
        try { backend.writeLayerSync(name, next, prev) } catch (e) { console.warn('[Storage] 同步缓存写入失败:', e) }
      }
      enqueue(() => backend.writeLayer(name, clone(next), prev ? clone(prev) : null))
    },

    transact(name, updater) {
      const current = memory.get(name) || emptyLayer()
      const payload = stripInternal(clone(current))
      const output = updater(payload)
      if (!output || !output.data) {
        return {
          ok: false,
          reason: (output && output.reason) || 'abort',
          data: payload,
          result: (output && output.result) || {}
        }
      }
      const next = {
        ...output.data,
        _dataVersion: current._dataVersion || 1,
        _updatedAt: Date.now()
      }
      memory.set(name, clone(next))
      if (typeof backend.writeLayerSync === 'function') {
        try { backend.writeLayerSync(name, clone(next), clone(current)) } catch (e) { console.warn('[Storage] 同步缓存写入失败:', e) }
      }
      enqueue(() => backend.writeLayer(name, clone(next), clone(current)))
      return {
        ok: true,
        data: stripInternal(clone(next)),
        result: output.result || {}
      }
    },

    flush() {
      return queue
    },

    async consistent() {
      await queue
      return true
    },

    invariant(name = 'game') {
      return invariantOf(memory.get(name))
    },

    stats() {
      return {
        backend: backend.name,
        layers: LAYER_NAMES.reduce((acc, name) => {
          acc[name] = memory.has(name)
          return acc
        }, {}),
        writeCount,
        lastWriteAt,
        errors: errors.slice()
      }
    }
  }

  return core
}
