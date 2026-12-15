/**
 * 题目配图覆盖清单（内容包内 config/image-overrides.json）。
 *
 * 原生插件只能按 UTF-8 文本读取内容包文件，图片不能以二进制形式打包，
 * 因此发布脚本把「自当前 APK 构建后改过的图片」转成 base64 data URI，
 * 收进一个 JSON 清单；运行时按相对 static 的路径查表命中，未命中回落内置资源。
 *
 * 本模块保持无副作用、无平台依赖，便于单测：
 *   buildImageOverrideIndex(payload) → Map<相对路径, dataURI>
 */

/** 清单在内容包内的相对路径 */
export const IMAGE_OVERRIDE_FILE = 'config/image-overrides.json'
export const AUDIO_OVERRIDE_FILE = 'config/audio-overrides.json'

const DATA_URI_RE = /^data:image\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)$/i
const AUDIO_DATA_URI_RE = /^data:audio\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)$/i

/**
 * 统一图片相对路径：去掉 ./、前导 / 与 static/，反斜杠转正斜杠。
 * 网络地址与 data/blob 地址返回空串（不参与覆盖查找）。
 */
export function normalizeOverridePath(raw) {
  if (typeof raw !== 'string') return ''
  let p = raw.trim().replace(/\\/g, '/')
  if (!p) return ''
  if (/^(https?:|data:|blob:)/i.test(p)) return ''
  p = p.replace(/^\.\//, '').replace(/^\/+/, '')
  p = p.replace(/^static\//, '')
  return p
}

/** 只接受合法的 base64 图片 data URI，避免把坏条目塞进运行时索引 */
export function isImageDataUri(value) {
  if (typeof value !== 'string') return false
  const match = DATA_URI_RE.exec(value.trim())
  if (!match) return false
  const base64 = match[1].replace(/\s+/g, '')
  return base64.length >= 8 && base64.length % 4 === 0
}

/**
 * 把清单 JSON 转成运行时索引。
 * 非对象、缺 images、路径或 data URI 非法的条目一律丢弃，不抛异常。
 */
export function buildImageOverrideIndex(payload) {
  const index = new Map()
  const images = payload && typeof payload === 'object' ? payload.images : null
  if (!images || typeof images !== 'object') return index
  for (const [rawPath, value] of Object.entries(images)) {
    const path = normalizeOverridePath(rawPath)
    if (!path || !isImageDataUri(value)) continue
    index.set(path, value.trim())
  }
  return index
}

/** 音效清单 { assets: { 'audio/sfx/x.m4a': 'data:audio/...' } } → Map */
export function buildAudioOverrideIndex(payload) {
  const index = new Map()
  const assets = payload && typeof payload === 'object' ? payload.assets : null
  if (!assets || typeof assets !== 'object') return index
  for (const [rawPath, value] of Object.entries(assets)) {
    const path = normalizeOverridePath(rawPath)
    if (!path || typeof value !== 'string') continue
    const uri = value.trim()
    const match = AUDIO_DATA_URI_RE.exec(uri)
    if (!match) continue
    const base64 = match[1].replace(/\s+/g, '')
    if (base64.length < 8 || base64.length % 4 !== 0) continue
    index.set(path, uri)
  }
  return index
}

/** 单张图片能否真的解码（浏览器环境）；无 Image 的端直接放行 */
export function canDecodeImageDataUri(uri, timeoutMs = 3000) {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(true)
      return
    }
    let settled = false
    const img = new Image()
    const finish = (ok) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      img.onload = null
      img.onerror = null
      resolve(ok)
    }
    const timer = setTimeout(() => finish(false), timeoutMs)
    img.onload = () => finish(true)
    img.onerror = () => finish(false)
    img.src = uri
  })
}

/**
 * 校验清单里每张图都能解码，解码失败的从索引中剔除（回落到内置图）。
 * 只对本次累积的少量变更图执行，正常是一两张到几十张。
 */
export async function verifyImageOverrideIndex(index, timeoutMs) {
  const entries = Array.from(index.entries())
  if (!entries.length) return index
  const checks = await Promise.all(
    entries.map(async ([path, uri]) => [path, await canDecodeImageDataUri(uri, timeoutMs)])
  )
  const valid = new Map()
  for (const [path, ok] of checks) {
    if (ok) valid.set(path, index.get(path))
  }
  return valid
}
