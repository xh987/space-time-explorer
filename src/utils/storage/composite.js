/**
 * App 端组合后端：SQLite 为权威落盘，plus.storage 为同步启动缓存。
 *
 * 原因：plus.sqlite 只有异步 API，而 store 初始化是同步的。
 * - 启动：从 plus.storage 同步加载，保证首帧有数据；
 * - 写入：同步更新 plus.storage，同时排队写 SQLite；
 * - SQLite 首次为空：自动从 plus.storage 导入全部四层与元数据。
 *
 * 这样既不引入顶层 await（老 WebView 风险），也不会在启动时出现空档。
 */
import { createLegacyBackend } from './legacy.js'
import { createSqliteBackend } from './sqlite.js'
import { LAYER_NAMES } from './core.js'

function hasAnyLayer(layers) {
  return LAYER_NAMES.some((name) => layers && layers[name])
}

export function createCompositeBackend() {
  const legacy = createLegacyBackend()
  const sqlite = createSqliteBackend({
    snapshotProvider: () => legacy.loadAllSync()
  })

  return {
    name: 'sqlite',

    loadAllSync() {
      return legacy.loadAllSync()
    },

    async loadAll() {
      await sqlite.open()
      const snapshot = await sqlite.loadAll()
      if (hasAnyLayer(snapshot.layers)) return snapshot
      return legacy.loadAllSync()
    },

    writeLayerSync(layerName, payload) {
      // legacy 内部是 storage.setItem，同步生效；这里不 await
      legacy.writeLayer(layerName, payload)
    },

    async writeLayer(layerName, payload, prevPayload) {
      await sqlite.writeLayer(layerName, payload, prevPayload)
    },

    writeMetaSync(meta) {
      legacy.writeMeta(meta)
    },

    async writeMeta(meta) {
      await sqlite.writeMeta(meta)
    }
  }
}
