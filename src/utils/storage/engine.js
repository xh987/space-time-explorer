/**
 * 存储门面：上层只依赖这里。
 *
 * 启动约定：
 * - H5：main.js 在 createApp 前 await initStorage()，IDB 就绪后 store 才开始同步读。
 * - App / 小程序：initStorageSync() 同步装好 localStorage 后端；后续 P2 再替换成 SQLite。
 *
 * 读取始终同步（内存镜像），写入同步更新内存、异步串行落盘；
 * 页面隐藏时调用 flushStorage() 尽量把队列写空。
 */
import { createStorageCore, LAYER_NAMES } from './core.js'
import { createIdbBackend } from './idb.js'
import { createLegacyBackend } from './legacy.js'
// #ifdef APP-PLUS
import { createCompositeBackend } from './composite.js'
// #endif

let core = null
let initPromise = null

function hasIndexedDB() {
  return typeof indexedDB !== 'undefined' && typeof window !== 'undefined'
}

function hasAnyLayer(layers) {
  return LAYER_NAMES.some((name) => layers && layers[name])
}

export function initStorageSync() {
  if (core) return core
  let next
  // #ifdef APP-PLUS
  next = createStorageCore(createCompositeBackend())
  // #endif
  // #ifndef APP-PLUS
  next = createStorageCore(createLegacyBackend())
  // #endif
  next.hydrateSync()
  core = next
  return core
}

export async function initStorage() {
  // 已有 IDB 后端直接复用；早期调用可能先装了 localStorage 兜底，这里仍允许升级到 IDB
  if (core && core.backendName === 'indexeddb') return core
  if (initPromise) return initPromise
  initPromise = (async () => {
    if (hasIndexedDB()) {
      try {
        const backend = createIdbBackend()
        await backend.open()
        if (!(await backend.hasData())) {
          const legacy = createLegacyBackend()
          const snapshot = legacy.loadAllSync()
          if (hasAnyLayer(snapshot.layers) || snapshot.meta) {
            await backend.importAll(snapshot.layers, snapshot.meta)
          }
        }
        const next = createStorageCore(backend)
        await next.hydrate()
        core = next
        return core
      } catch (e) {
        console.warn('[Storage] IndexedDB 初始化失败，回退 localStorage:', e)
      }
    }
    return initStorageSync()
  })()
  return initPromise
}

export function ensureStorage() {
  return core || initStorageSync()
}

export function isStorageReady() {
  return !!core
}

export function isIdbStorage() {
  return !!core && core.backendName === 'indexeddb'
}

export function getLayer(name) {
  return ensureStorage().getLayer(name)
}

export function getLayerRaw(name) {
  return ensureStorage().getLayerRaw(name)
}

export function setLayer(name, payload) {
  return ensureStorage().setLayer(name, payload)
}

export function transactLayerInStorage(name, updater) {
  return ensureStorage().transact(name, updater)
}

export function getMeta() {
  return ensureStorage().getMeta()
}

export function saveMeta(meta) {
  return ensureStorage().saveMeta(meta)
}

export function flushStorage() {
  return core ? core.flush() : Promise.resolve()
}

export function getStorageDiagnostics() {
  if (!core) return { ready: false, backend: 'none' }
  return {
    ready: true,
    ...core.stats(),
    invariant: core.invariant('game')
  }
}
