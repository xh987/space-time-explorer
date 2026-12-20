/**
 * 星芽正面快照：把当前 look 渲染成小尺寸静态图，供答题页预览、答题页头像等
 * 2D 位置直接使用，避免每个小图都跑一遍 3D。
 *
 * 规则：
 *   - 快照按组合头像缓存键缓存（xingya-avatar-v1:...，含 iris 与 renderVersion）；
 *     换装/换 iris/换表情即换键，天然失效，旧条目按上限淘汰；
 *   - 生成走一个离屏场景（可见容器之外），串行排队，空闲后自动 dispose；
 *   - 最近一组快照写进本地存储，冷启动时直接命中，不用等 3D；
 *   - 仅 H5 生成；小程序端仍用 static 静帧。
 */

import { resolveLook } from './catalog.js'
import { createAvatarCacheKey, outfitHash } from './avatar-cache-key.js'

const STORAGE_KEY = 'ste_look_snapshot_v1'
const STORAGE_LIMIT = 220000
const MEMORY_LIMIT = 24
const IDLE_DISPOSE_MS = 15000
// 基础模型 hash 前缀（sha256(src/static/xingya-base.glb) 前 8 位）与渲染器版本。
export const AVATAR_BASE_VERSION = 'v1-c12e55be'
// beta.9 裤装与鞋：新增 bottom/shoes 槽与下半身合成，提升渲染版本避免旧头像缓存缺裤鞋信息。
// 头面部 / 身体足部服饰 B1：新增 36 件（发夹/眼镜/耳饰/上衣 coat pattern/裤鞋/背饰/手持），再提升一次。
// 藏品改服装饰品 B4–B8：新增 58 件（发夹/头饰/耳饰/背饰/手持），再提升一次使旧头像缓存失效。
// 藏品改服装饰品 B3：补入 12 件（头饰/发夹/耳饰/面饰/背饰/手持），再提升一次使旧头像缓存失效。
// beta.15 旧服装配饰下架（QA 041）：旧件穿戴层清空后提升渲染版本，旧头像快照缓存失效重绘。
// 2.1.6：初始形象去掉默认绿色历史外套与内置罗盘、下架思考表情，提升渲染版本让旧头像快照失效。
export const AVATAR_RENDER_VERSION = 'r10-2.1.6-initial-look'

// 取景 → 离屏容器尺寸（相机取景同 scene.js 的 view）与输出像素
// quiz：给答题页小图用，按全身取景渲染（手持/背饰只有全身档才显示），
// 再裁到「头顶到胯部」，让帽/镜/手持/徽章同时落在小图里。
const VIEW_SPEC = {
  face: { w: 300, h: 300, camera: 'head', out: [180, 180] },
  bust: { w: 240, h: 350, camera: 'bust', out: [160, 200] },
  full: { w: 240, h: 320, camera: 'full', out: [160, 200] },
  quiz: { w: 300, h: 300, camera: 'full', out: [192, 192], crop: [0.14, 0.03, 0.72, 0.66] }
}

const memory = new Map()
const listeners = new Set()
const pending = new Set()
const queue = []
let working = false
let ctx = null
let idleTimer = null
let stored = null
let storedLoaded = false

// 只保留最终可见槽位（resolveLook 已按 mask/iris 规则剔除被抑制件），并去掉 mood。
function outfitOnly(look = {}) {
  const resolved = resolveLook(look || {})
  const { mood, ...outfit } = resolved
  return outfit
}

export function lookSignature(look = {}) {
  return `${AVATAR_RENDER_VERSION}|${look?.mood || 'neutral'}|${outfitHash(outfitOnly(look))}`
}

/** 组合头像缓存键（含 iris / 上衣 / 尺寸 / DPR / 渲染版本） */
export function lookSnapshotKey(look = {}, view = 'face', size, dpr = 1) {
  const spec = VIEW_SPEC[view] ? view : 'face'
  const logicalSize = Number.isFinite(Number(size)) ? Number(size) : VIEW_SPEC[spec].out[0]
  return createAvatarCacheKey({
    baseVersion: AVATAR_BASE_VERSION,
    view: spec,
    outfit: outfitOnly(look),
    mood: look?.mood || 'neutral',
    size: logicalSize,
    dpr,
    renderVersion: AVATAR_RENDER_VERSION
  })
}

function readStored() {
  if (typeof uni === 'undefined' || typeof uni.getStorageSync !== 'function') return null
  try {
    const value = uni.getStorageSync(STORAGE_KEY)
    return value && typeof value === 'object' && typeof value.sig === 'string' ? value : null
  } catch (error) {
    return null
  }
}

function storedCache() {
  if (!storedLoaded) {
    stored = readStored()
    storedLoaded = true
  }
  return stored
}

function writeStored(sig, view, url) {
  if (typeof uni === 'undefined' || typeof uni.setStorageSync !== 'function') return
  try {
    const prev = storedCache()
    const next = prev && prev.sig === sig ? { ...prev } : { sig, face: '', bust: '', full: '' }
    next.sig = sig
    next[view] = url
    if (JSON.stringify(next).length > STORAGE_LIMIT) return
    uni.setStorageSync(STORAGE_KEY, next)
    stored = next
    storedLoaded = true
  } catch (error) {
    // 存储满/不可用时只保留内存缓存，不影响界面
  }
}

function notify(key) {
  listeners.forEach((fn) => {
    try {
      fn(key)
    } catch (error) {
      /* 单个订阅者异常不影响其他视图 */
    }
  })
}

function trimMemory() {
  while (memory.size > MEMORY_LIMIT) {
    const oldest = memory.keys().next().value
    memory.delete(oldest)
  }
}

export function subscribeLookSnapshot(fn) {
  if (typeof fn !== 'function') return () => {}
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

/** 已缓存的快照（内存优先，其次本机存储）；没有返回空串，调用方自行回落 */
export function peekLookSnapshot(look, view = 'face') {
  if (!look) return ''
  const spec = VIEW_SPEC[view] ? view : 'face'
  const sig = lookSignature(look)
  const key = lookSnapshotKey(look, spec)
  if (memory.has(key)) return memory.get(key)
  const saved = storedCache()
  if (saved && saved.sig === sig && saved[spec]) {
    memory.set(key, saved[spec])
    return saved[spec]
  }
  return ''
}

function scheduleIdleDispose() {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = setTimeout(() => {
    idleTimer = null
    if (working || queue.length) return
    disposeScene()
  }, IDLE_DISPOSE_MS)
}

function disposeScene() {
  if (!ctx) return
  const current = ctx
  ctx = null
  try {
    current.scene.dispose()
  } catch (error) {
    /* 已释放的场景再释放一次不影响后续 */
  }
  if (current.host && current.host.parentNode) current.host.parentNode.removeChild(current.host)
}

async function ensureScene() {
  if (ctx) {
    const ok = await ctx.ready
    return ok ? ctx : null
  }
  if (process.env.UNI_PLATFORM !== 'h5' || typeof document === 'undefined') return null
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = 'position:fixed;left:-10000px;top:0;opacity:0;pointer-events:none;z-index:-1;'
  host.style.width = '240px'
  host.style.height = '320px'
  document.body.appendChild(host)

  let settle = null
  const ready = new Promise((resolve) => { settle = resolve })
  const entry = { host, scene: null, ready }
  ctx = entry

  let XingyaScene = null
  // #ifdef H5
  try {
    const mod = await import('./scene.js')
    XingyaScene = mod.XingyaScene
  } catch (error) {
    console.warn('[xingya] 快照场景加载失败:', error)
  }
  // #endif
  if (!XingyaScene) {
    settle(false)
    disposeScene()
    return null
  }
  try {
    entry.scene = new XingyaScene(host, { mood: 'happy', outfit: 'history', view: 'head', angle: 'front' }, {
      wardrobe: true,
      renderOnDemand: true,
      onReady: () => settle(true),
      onError: () => settle(false)
    })
  } catch (error) {
    console.warn('[xingya] 快照场景初始化失败:', error)
    settle(false)
  }
  const ok = await ready
  if (!ok) {
    disposeScene()
    return null
  }
  return entry
}

function nextFrame() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function') return resolve()
    requestAnimationFrame(() => resolve())
  })
}



function shrink(dataUrl, view) {
  const spec = VIEW_SPEC[view] || VIEW_SPEC.face
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = spec.out[0]
      canvas.height = spec.out[1]
      const context = canvas.getContext('2d')
      if (!context) return resolve('')
      if (spec.crop) {
        const [cx, cy, cw, ch] = spec.crop
        context.drawImage(
          image,
          Math.round(cx * image.width),
          Math.round(cy * image.height),
          Math.round(cw * image.width),
          Math.round(ch * image.height),
          0,
          0,
          canvas.width,
          canvas.height
        )
      } else {
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
      }
      try {
        resolve(canvas.toDataURL('image/png'))
      } catch (error) {
        resolve('')
      }
    }
    image.onerror = () => resolve('')
    image.src = dataUrl
  })
}

function drawSnapshotToDataURL(source, view) {
  const spec = VIEW_SPEC[view] || VIEW_SPEC.face
  const canvas = document.createElement('canvas')
  canvas.width = spec.out[0]
  canvas.height = spec.out[1]
  const context = canvas.getContext('2d')
  if (!context) return ''
  if (spec.crop) {
    const [cx, cy, cw, ch] = spec.crop
    context.drawImage(
      source,
      Math.round(cx * source.width),
      Math.round(cy * source.height),
      Math.round(cw * source.width),
      Math.round(ch * source.height),
      0,
      0,
      canvas.width,
      canvas.height
    )
  } else {
    context.drawImage(source, 0, 0, canvas.width, canvas.height)
  }
  try {
    return canvas.toDataURL('image/png')
  } catch (error) {
    return ''
  }
}

async function renderJob(job) {
  const entry = await ensureScene()
  if (!entry || !entry.scene) return ''
  const spec = VIEW_SPEC[job.view] || VIEW_SPEC.face
  if (entry.host.style.width !== `${spec.w}px`) entry.host.style.width = `${spec.w}px`
  if (entry.host.style.height !== `${spec.h}px`) entry.host.style.height = `${spec.h}px`
  entry.scene.resize()
  entry.scene.setLook(job.look)
  entry.scene.setWardrobeView(spec.camera)
  // GLB 配饰异步加载：等它们挂上再截，避免快照缺件
  if (typeof entry.scene.whenWearablesReady === 'function') await entry.scene.whenWearablesReady()
  // 离屏场景按需渲染：直接读 WebGL 画布缩放到输出尺寸，只做一次 PNG 编码。
  if (typeof entry.scene.renderSnapshotFrame === 'function') {
    const source = entry.scene.renderSnapshotFrame()
    if (!source) return ''
    return drawSnapshotToDataURL(source, job.view)
  }
  await nextFrame()
  const raw = entry.scene.snapshot()
  if (!raw) return ''
  return shrink(raw, job.view)
}

async function pump() {
  if (working) return
  working = true
  try {
    while (queue.length) {
      const job = queue.shift()
      let url = ''
      try {
        url = await renderJob(job)
      } catch (error) {
        url = ''
      }
      pending.delete(job.key)
      if (!url) continue
      memory.set(job.key, url)
      trimMemory()
      writeStored(job.sig, job.view, url)
      notify(job.key)
    }
  } finally {
    working = false
    scheduleIdleDispose()
  }
}

/**
 * 预热指定 look 的快照；已缓存或已排队时直接跳过。
 * @param {object} look look-adapter 产出的 look
 * @param {string[]} views face / bust / full
 */
export function warmLookSnapshot(look, views = ['face']) {
  if (!look) return
  if (process.env.UNI_PLATFORM !== 'h5' || typeof document === 'undefined') return
  const list = Array.isArray(views) && views.length ? views : ['face']
  const sig = lookSignature(look)
  let added = false
  list.forEach((raw) => {
    const view = VIEW_SPEC[raw] ? raw : 'face'
    const key = lookSnapshotKey(look, view)
    if (memory.has(key) || pending.has(key)) return
    // 试穿连点时只保留最近几单，避免排队把旧形象也渲一遍
    if (queue.length >= 6) {
      const dropped = queue.shift()
      if (dropped) pending.delete(dropped.key)
    }
    pending.add(key)
    queue.push({ key, sig, view, look })
    added = true
  })
  if (added) {
    if (idleTimer) {
      clearTimeout(idleTimer)
      idleTimer = null
    }
    void pump()
  }
}

/** 释放离屏场景（页面卸载或内存告急时可主动调用） */
export function releaseLookSnapshotScene() {
  if (working) return
  disposeScene()
}
