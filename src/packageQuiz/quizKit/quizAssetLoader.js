/**
 * 题库分册运行时装加载器（H5）
 *
 * 设计：
 * - 每册一个独立 JSON，文件名带内容哈希：static/quiz/<id>.<hash>.json
 * - 版本清单 version.json 记录每册当前的文件名/哈希/字节数（由构建脚本生成）
 * - 只下载当前需要的册；内容哈希不变则永远命中缓存，改一册只换一册文件名
 * - 已缓存的册离线可用；未缓存的册离线时给出明确提示并返回空数组，不抛到页面
 *
 * 小程序端不读网络清单，由 quizStaticData.js 继续走静态导入（见 questionLoader）。
 */
import { getBookEntry } from './quizBooks'

const IS_H5 = process.env.UNI_PLATFORM === 'h5'
const ASSET_BASE = IS_H5 ? './static/quiz/' : '/static/quiz/'
const MANIFEST_URL = './version.json'
const FALLBACK_MANIFEST_URL = './static/quiz/manifest.json'
const LOCAL_MANIFEST_KEY = 'ste_quiz_manifest_v1'
const LAST_VOLUME_KEY = 'ste_quiz_last_volume'
const DEFAULT_VOLUME = { subject: 'history', volume: 'grade7a' }

const memory = new Map()
const indexMemory = new Map()
let manifest = null
let manifestLoading = null
let offlinePrompted = false

class QuizAssetError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

function readStorage(key) {
  try {
    const raw = uni.getStorageSync(key)
    if (!raw) return null
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch (e) {
    return null
  }
}

function writeStorage(key, value) {
  try {
    uni.setStorageSync(key, JSON.stringify(value))
  } catch (e) {
    /* 存储不可用不影响本次加载 */
  }
}

function pickManifest(raw) {
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch (e) {
      return null
    }
  }
  if (!raw || typeof raw !== 'object') return null
  return raw.books && typeof raw.books === 'object' ? raw : null
}

async function fetchManifest() {
  try {
    const res = await fetch(MANIFEST_URL, { cache: 'no-cache' })
    if (res && res.ok) {
      const hit = pickManifest(await res.text())
      if (hit) return hit
    }
  } catch (e) {
    /* 继续尝试备用清单 */
  }
  try {
    const res = await fetch(FALLBACK_MANIFEST_URL, { cache: 'no-cache' })
    if (res && res.ok) {
      const hit = pickManifest(await res.json())
      if (hit) return hit
    }
  } catch (e) {
    /* 离线：再用本地缓存的清单 */
  }
  const local = readStorage(LOCAL_MANIFEST_KEY)
  return pickManifest(local)
}

export function getManifest() {
  if (manifest) return Promise.resolve(manifest)
  if (manifestLoading) return manifestLoading
  manifestLoading = fetchManifest()
    .then((data) => {
      if (!data) throw new QuizAssetError('manifest', '版本清单不可用')
      manifest = data
      writeStorage(LOCAL_MANIFEST_KEY, data)
      return data
    })
    .catch((err) => {
      manifestLoading = null
      throw err
    })
  return manifestLoading
}

function notifyUnavailable(err) {
  if (offlinePrompted) return
  offlinePrompted = true
  const title = err && err.code === 'bad-data' ? '题库内容异常' : '本册尚未缓存'
  const content = err && err.code === 'bad-data'
    ? '该册题库文件校验失败，请联网后重新打开本册。'
    : '当前网络不可用，且这一册还没有下载过。请联网后重试，已下载的册仍可离线答题。'
  try {
    uni.showModal({ title, content, showCancel: false, confirmText: '知道了' })
  } catch (e) {
    /* 极端环境无 UI：静默，避免二次报错 */
  }
}

async function fetchBook(subject, volume) {
  const entry = getBookEntry(subject, volume)
  if (!entry) throw new QuizAssetError('missing', `未注册的册别：${subject}/${volume}`)
  if (entry.empty) return []
  if (memory.has(entry.id)) return memory.get(entry.id)

  const data = await getManifest()
  const item = data.books[entry.id]
  if (!item || !item.f) throw new QuizAssetError('missing-asset', `清单中没有该册：${entry.id}`)

  let res
  try {
    res = await fetch(ASSET_BASE + item.f, { cache: 'default' })
  } catch (e) {
    throw new QuizAssetError('offline', '题库下载失败（离线或网络错误）')
  }
  if (!res.ok) {
    throw new QuizAssetError(res.status === 404 ? 'stale-manifest' : 'offline', `题库下载失败：HTTP ${res.status}`)
  }

  let arr
  try {
    arr = await res.json()
  } catch (e) {
    throw new QuizAssetError('bad-data', '题库文件不是合法 JSON')
  }
  if (!Array.isArray(arr)) throw new QuizAssetError('bad-data', '题库文件结构异常')

  memory.set(entry.id, arr)
  writeStorage(LAST_VOLUME_KEY, { subject, volume })
  return arr
}

/**
 * 按册加载题库；失败时提示用户并返回空数组，保证页面走既有空态而不是白屏/报错
 */
export async function loadBookAsset(subject, volume) {
  try {
    return await fetchBook(subject, volume)
  } catch (err) {
    if (err && (err.code === 'missing' || err.code === 'missing-asset')) {
      console.warn('[quizAssetLoader]', err.message)
      return []
    }
    console.warn('[quizAssetLoader] 题库不可用：', err && err.message)
    notifyUnavailable(err)
    return []
  }
}

/**
 * 轻量章节索引导航：只含「章节标签 → 题数」，供选册页算进度。
 * 几百字节，避免为了显示进度把整科所有册都下载下来。
 */
export async function loadBookIndex(subject, volume) {
  const entry = getBookEntry(subject, volume)
  if (!entry || entry.empty) return {}
  if (indexMemory.has(entry.id)) return indexMemory.get(entry.id)
  try {
    const data = await getManifest()
    const item = data.books[entry.id]
    if (!item || !item.i) return {}
    const res = await fetch(ASSET_BASE + item.i, { cache: 'default' })
    if (!res.ok) throw new QuizAssetError('offline', `册索引下载失败：HTTP ${res.status}`)
    const obj = await res.json()
    const counts = (obj && obj.counts) || {}
    indexMemory.set(entry.id, counts)
    return counts
  } catch (err) {
    if (err && err.code !== 'missing') notifyUnavailable(err)
    return {}
  }
}

/** 启动后预取最近打开的册，不阻塞首屏；失败静默（离线时由用户实际进入本册时提示） */
export function prefetchLastBook() {
  if (!IS_H5) return
  const saved = readStorage(LAST_VOLUME_KEY)
  const target = saved && saved.subject && saved.volume ? saved : DEFAULT_VOLUME
  const run = () => {
    loadBookIndex(target.subject, target.volume).catch(() => {})
    fetchBook(target.subject, target.volume).catch(() => {})
  }
  if (typeof requestIdleCallback === 'function') {
    setTimeout(() => requestIdleCallback(run, { timeout: 2000 }), 800)
  } else {
    setTimeout(run, 1200)
  }
}
