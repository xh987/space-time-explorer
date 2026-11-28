/**
 * localStorage 后端：App / 小程序 / IndexedDB 不可用时的降级路径。
 * 保持与旧版完全一致的签名读写（经 cloudbase.storage）。
 */
import { storage } from '../cloudbase'
import { LAYER_NAMES, LAYER_KEY_BY_NAME } from './core.js'

const META_KEY = 'ste_meta'

function parse(raw) {
  if (!raw) return null
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch (e) {
    return null
  }
}

export function createLegacyBackend() {
  return {
    name: 'localstorage',

    loadAllSync() {
      const layers = {}
      for (const name of LAYER_NAMES) {
        const payload = parse(storage.getItem(LAYER_KEY_BY_NAME[name]))
        if (payload) layers[name] = payload
      }
      const meta = parse(storage.getItem(META_KEY))
      return { layers, meta }
    },

    async loadAll() {
      return this.loadAllSync()
    },

    async writeMeta(meta) {
      storage.setItem(META_KEY, JSON.stringify(meta || {}))
    },

    async writeLayer(name, payload) {
      const key = LAYER_KEY_BY_NAME[name]
      if (!key) return
      storage.setItem(key, JSON.stringify(payload || {}))
    }
  }
}
