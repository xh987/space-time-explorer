/**
 * 内容包状态与读取。
 *
 * 内容包由原生端解压到应用私有目录：
 *   filesDir/content/v<version>/…
 *   filesDir/content/current.json  ← { version, dir, installedAt }
 * zip 内路径与站点 static/ 对齐（quiz/、config/、cards/、story-intros/），
 * 因此加载器只需要把原来的 './static/xxx' 换成相对路径 'xxx' 读取。
 *
 * 优先级：已安装内容包 → 包内（随 APK 打包的 static/）资源。
 * 内容版本变化时广播 onContentChanged，各加载器清掉自己的内存缓存。
 */
import { shallowRef } from 'vue'
import { isUpdaterSupported, callUpdater } from './native'
import {
  IMAGE_OVERRIDE_FILE,
  AUDIO_OVERRIDE_FILE,
  normalizeOverridePath,
  buildImageOverrideIndex,
  buildAudioOverrideIndex,
  verifyImageOverrideIndex
} from './imageOverrides'

let currentVersion = ''
let initialized = false
let initPromise = null
const listeners = new Set()

// 配图覆盖索引：响应式，内容包切换后已渲染的页面会自动重算图片地址
const imageOverrides = shallowRef(new Map())

// 音效覆盖体积大，首次播放时才读，不占冷启动
let audioOverrides = new Map()
let audioOverridePromise = null

function resetAudioOverrides() {
  audioOverrides = new Map()
  audioOverridePromise = null
}

async function loadAudioOverrides() {
  let map = new Map()
  const text = await readContentText(AUDIO_OVERRIDE_FILE)
  if (text) {
    try {
      map = buildAudioOverrideIndex(JSON.parse(text))
    } catch (e) {
      /* 音效清单损坏时保持内置音效 */
    }
  }
  audioOverrides = map
  return map
}

/**
 * 音效覆盖（相对 static 的路径，如 audio/sfx/correct.m4a）。
 * 懒加载：只有真正要播放声音时才读取清单，冷启动零成本。
 */
export function getAudioOverride(assetPath) {
  if (!assetPath || !isUpdaterSupported() || !currentVersion) return Promise.resolve('')
  if (!audioOverridePromise) {
    audioOverridePromise = loadAudioOverrides().catch(() => {
      audioOverrides = new Map()
    })
  }
  const path = normalizeOverridePath(assetPath)
  if (!path) return Promise.resolve('')
  return audioOverridePromise.then(() => audioOverrides.get(path) || '')
}

function emitContentChanged() {
  listeners.forEach((fn) => {
    try {
      fn(currentVersion)
    } catch (e) {
      /* 单个订阅清理失败不影响其它加载器 */
    }
  })
}

/** 订阅内容版本切换；返回取消订阅函数 */
export function onContentChanged(fn) {
  if (typeof fn !== 'function') return () => {}
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function getActiveContentVersion() {
  return currentVersion
}

export function isContentPackActive() {
  return !!currentVersion
}

/**
 * 读取并校验内容包内的配图覆盖清单。
 * 清单缺失、解析失败或图片无法解码时保持空索引，调用方回落内置图。
 */
async function loadImageOverrides() {
  let index = new Map()
  const text = await readContentText(IMAGE_OVERRIDE_FILE)
  if (text) {
    try {
      index = buildImageOverrideIndex(JSON.parse(text))
      if (index.size) index = await verifyImageOverrideIndex(index)
    } catch (e) {
      index = new Map()
    }
  }
  imageOverrides.value = index
  return index
}

/**
 * 查内容包里的配图（参数为相对 static 的路径，如 geo-map/q01.webp）。
 * 返回空串表示未覆盖，调用方使用内置资源。
 */
export function getImageOverride(assetPath) {
  if (!assetPath) return ''
  const index = imageOverrides.value
  return index.size ? index.get(assetPath) || '' : ''
}

/**
 * 启动时初始化：只读一次本地标记，不发网络请求。
 * 必须在首屏数据加载前完成，否则第一次取册可能先落到包内旧资源。
 */
export function initContentPack() {
  if (initPromise) return initPromise
  if (initialized) return Promise.resolve(currentVersion)
  initialized = true
  if (!isUpdaterSupported()) {
    initPromise = Promise.resolve('')
    return initPromise
  }
  initPromise = callUpdater('getContentState')
    .then(async (res) => {
      currentVersion = res && res.version != null ? String(res.version) : ''
      // 配图覆盖必须在首屏渲染前就绪，否则第一屏会先显示内置旧图
      if (currentVersion) await loadImageOverrides()
      return currentVersion
    })
    .catch(() => {
      currentVersion = ''
      return ''
    })
  return initPromise
}

/** 安装完新内容包后重新读取标记，并通知所有加载器清缓存 */
export async function refreshContentVersion() {
  if (!isUpdaterSupported()) return currentVersion
  const previous = currentVersion
  try {
    const res = await callUpdater('getContentState')
    currentVersion = res && res.version != null ? String(res.version) : ''
  } catch (e) {
    currentVersion = ''
  }
  if (currentVersion !== previous) {
    // 版本切换后重新装载配图覆盖；新包没有清单时自然回落内置图
    await loadImageOverrides().catch(() => {
      imageOverrides.value = new Map()
    })
    resetAudioOverrides()
    emitContentChanged()
  }
  return currentVersion
}

/**
 * 读取内容包内文件文本。
 * 未启用内容包、文件不存在或读取失败都返回 null，调用方回落到包内资源。
 */
export async function readContentText(relativePath) {
  if (!relativePath || !isUpdaterSupported() || !currentVersion) return null
  try {
    const res = await callUpdater('readContentFile', { path: relativePath })
    return res && typeof res.data === 'string' ? res.data : null
  } catch (e) {
    return null
  }
}

/** 清除已安装内容包（设置页维护入口用，正常情况下不需要调用） */
export async function clearContentPack() {
  if (!isUpdaterSupported()) return false
  await callUpdater('clearContent')
  currentVersion = ''
  imageOverrides.value = new Map()
  resetAudioOverrides()
  emitContentChanged()
  return true
}
