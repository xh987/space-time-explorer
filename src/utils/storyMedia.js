/**
 * 剧情引子媒体字段归一化（纯函数，无平台依赖，便于 Node 自测）。
 *
 * 引子 JSON 的一课结构：{ open, clues, close, image?, images?, figure?, voice? }
 * - image / images 是本次新增的配图字段，可单条或数组，按给定顺序渲染；
 * - figure 是 2.0.x 已有的单图字段，继续作为兜底，保证老数据表现不变；
 * - voice / audio 是朗读字段，支持字符串（开头朗读）或 { open, close }。
 *
 * 路径只做「相对 static」归一化：去掉 ./、前导 / 和 static/；
 * http(s)/data/blob 原样保留，交给调用方直接使用。
 */

/** 图片字段优先级：新字段在前，旧 figure 兜底 */
const IMAGE_FIELDS = ['images', 'image', 'figure']
/** 朗读字段优先级：voice 为主，audio 作为同义别名 */
const AUDIO_FIELDS = ['voice', 'audio']

/** 单条图片/朗读路径归一化；非字符串返回空串 */
export function normalizeStoryMediaPath(raw) {
  if (typeof raw !== 'string') return ''
  const p = raw.trim().replace(/\\/g, '/')
  if (!p) return ''
  if (/^(https?:|data:|blob:)/i.test(p)) return p
  return p.replace(/^\.\//, '').replace(/^\/+/, '').replace(/^static\//, '')
}

function firstString(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

/** 把字符串或 { src, caption, credit, source, license } 统一成图片对象 */
function toImageEntry(raw) {
  if (typeof raw === 'string') {
    const src = normalizeStoryMediaPath(raw)
    return src ? { src, caption: '', credit: '', source: '', license: '' } : null
  }
  if (!raw || typeof raw !== 'object') return null
  const src = normalizeStoryMediaPath(firstString(raw.src, raw.path, raw.url))
  if (!src) return null
  return {
    src,
    caption: firstString(raw.caption),
    credit: firstString(raw.credit),
    source: firstString(raw.source),
    license: firstString(raw.license)
  }
}

/**
 * 解析一课的全部配图。
 * 字段优先级 images > image > figure；命中第一个能解析出图片的字段后不再往下取，
 * 避免新老字段同时存在时重复渲染。数组内部严格保持给定顺序，同 src 去重。
 */
export function normalizeStoryImages(item) {
  if (!item || typeof item !== 'object') return []
  for (const field of IMAGE_FIELDS) {
    const raw = item[field]
    if (raw == null) continue
    const list = Array.isArray(raw) ? raw : [raw]
    const images = []
    const seen = new Set()
    for (const entry of list) {
      const image = toImageEntry(entry)
      if (!image || seen.has(image.src)) continue
      seen.add(image.src)
      images.push(image)
    }
    if (images.length) return images
  }
  return []
}

function toAudioPath(value) {
  if (typeof value === 'string') return normalizeStoryMediaPath(value)
  if (value && typeof value === 'object') {
    return normalizeStoryMediaPath(firstString(value.src, value.path, value.url))
  }
  return ''
}

/** 朗读字段统一成 { open, close }，任一缺失为空串 */
function normalizeNarrationField(raw) {
  if (raw == null) return { open: '', close: '' }
  if (typeof raw === 'string') {
    return { open: normalizeStoryMediaPath(raw), close: '' }
  }
  if (typeof raw !== 'object') return { open: '', close: '' }
  const open = toAudioPath(raw.open) || toAudioPath(raw.src)
  const close = toAudioPath(raw.close)
  return { open, close }
}

/** 解析一课的朗读：voice 优先，audio 兜底；缺失时返回两个空串 */
export function normalizeStoryNarration(item) {
  if (!item || typeof item !== 'object') return { open: '', close: '' }
  for (const field of AUDIO_FIELDS) {
    if (item[field] == null) continue
    const narration = normalizeNarrationField(item[field])
    if (narration.open || narration.close) return narration
  }
  return { open: '', close: '' }
}

/** 引子媒体总入口：页面只依赖这一份结构 */
export function normalizeStoryMedia(item) {
  return {
    images: normalizeStoryImages(item),
    narration: normalizeStoryNarration(item)
  }
}
