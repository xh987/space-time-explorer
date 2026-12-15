/**
 * 真实下载引擎：原生 AppUpdater 与浏览器 XHR 两条路径统一成同一份进度模型。
 *
 * 只负责「传输 + 校验」，不做安装、不碰 UI：
 * - 进度全部来自实际收到的字节，不用定时器伪造百分比；
 * - 服务端不返回 Content-Length 时 total 为 0，percent 为 null，UI 只显示已下载字节数；
 * - 支持取消（原生断开连接并删 .part / 浏览器 abort）；
 * - 超过 STALL_WARN_MS 没有新字节标记停滞，超过 STALL_ABORT_MS 主动终止并抛 STALLED。
 */
import { getUpdaterPlugin } from './native'

const STALL_WARN_MS = 8000
const STALL_ABORT_MS = 30000
const EMIT_INTERVAL_MS = 80
const SAMPLE_INTERVAL_MS = 250

function makeError(code, message) {
  const err = new Error(message)
  err.code = code
  return err
}

export function isWebDownloadAvailable() {
  return typeof XMLHttpRequest !== 'undefined'
}

async function sha256Hex(buffer) {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw makeError('NO_CRYPTO', '当前环境不支持安装包校验')
  }
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function webDownload(opts, ctx) {
  return new Promise((resolve, reject) => {
    if (!isWebDownloadAvailable()) {
      reject(makeError('NO_XHR', '当前环境不支持下载'))
      return
    }
    const xhr = new XMLHttpRequest()
    ctx.xhr = xhr
    xhr.open('GET', opts.url, true)
    xhr.responseType = 'arraybuffer'

    xhr.onprogress = (evt) => {
      // 只有 lengthComputable 时才信任 total；否则交给 total=0 的分支
      ctx.onBytes(evt.loaded, evt.lengthComputable ? evt.total : 0)
    }

    xhr.onload = async () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(makeError('HTTP', `服务器返回 HTTP ${xhr.status}`))
        return
      }
      try {
        const buf = xhr.response
        const headerLength = Number(xhr.getResponseHeader('Content-Length')) || 0
        ctx.onBytes(buf.byteLength, headerLength)
        let actual = ''
        if (opts.sha256) {
          ctx.onPhase('verifying')
          actual = await sha256Hex(buf)
          if (ctx.cancelled) throw makeError('CANCELLED', '已取消下载')
          if (actual.toLowerCase() !== String(opts.sha256).toLowerCase()) {
            throw makeError('CHECKSUM', '安装包校验失败，文件可能损坏')
          }
        }
        const blob = new Blob([buf], { type: 'application/vnd.android.package-archive' })
        const objectUrl = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(blob) : ''
        resolve({ path: '', objectUrl, bytes: buf.byteLength, sha256: actual })
      } catch (e) {
        reject(e)
      }
    }

    xhr.onerror = () => reject(makeError('NETWORK', '网络异常，下载中断'))
    xhr.ontimeout = () => reject(makeError('TIMEOUT', '下载超时'))
    xhr.onabort = () => reject(makeError('CANCELLED', '已取消下载'))
    xhr.send()
  })
}

async function nativeDownload(opts, ctx) {
  const plugin = await getUpdaterPlugin()
  if (!plugin || typeof plugin.downloadFile !== 'function') {
    throw makeError('NO_PLUGIN', '更新插件不可用')
  }
  ctx.plugin = plugin
  let listener = null
  if (typeof plugin.addListener === 'function') {
    try {
      listener = await plugin.addListener('downloadProgress', (data) => {
        if (ctx.settled || ctx.cancelled) return
        if (data && data.phase === 'verifying') ctx.onPhase('verifying')
        ctx.onBytes(Number(data && data.loaded) || 0, Number(data && data.total) || 0)
      })
    } catch (e) {
      listener = null
    }
  }
  try {
    const res = await plugin.downloadFile({
      url: opts.url,
      sha256: opts.sha256,
      fileName: opts.fileName
    })
    return {
      path: res && res.path,
      objectUrl: '',
      bytes: Number(res && res.bytes) || 0,
      sha256: (res && res.sha256) || ''
    }
  } finally {
    if (listener && typeof listener.remove === 'function') {
      try { listener.remove() } catch (e) { /* 监听已释放 */ }
    }
  }
}

/**
 * 创建一次下载。
 * @param {object} opts
 * @param {string} opts.url
 * @param {string} [opts.sha256]
 * @param {string} [opts.fileName]
 * @param {number} [opts.sizeHint] 清单里的大小，仅用于展示，不参与百分比计算
 * @param {'auto'|'web'|'native'} [opts.mode]
 * @param {(p:object)=>void} [opts.onProgress] {loaded,total,percent,speed,etaSec}
 * @param {(phase:'downloading'|'verifying')=>void} [opts.onPhase]
 * @param {(stalled:boolean, idleMs:number)=>void} [opts.onStall]
 * @returns {{promise:Promise, cancel:Function}}
 */
export function createDownload(opts = {}) {
  const ctx = {
    settled: false,
    cancelled: false,
    abortReason: '',
    xhr: null,
    plugin: null,
    lastLoaded: 0,
    lastAt: Date.now(),
    lastEmit: 0,
    speed: 0,
    sampleAt: Date.now(),
    sampleLoaded: 0,
    total: 0,
    phase: 'downloading',
    stalled: false,
    onBytes(loaded, total) {
      const now = Date.now()
      if (total > 0) ctx.total = total
      if (loaded > ctx.lastLoaded) {
        const dt = now - ctx.sampleAt
        if (dt >= SAMPLE_INTERVAL_MS) {
          const inst = ((loaded - ctx.sampleLoaded) * 1000) / dt
          ctx.speed = ctx.speed > 0 ? ctx.speed * 0.6 + inst * 0.4 : inst
          ctx.sampleAt = now
          ctx.sampleLoaded = loaded
        }
        ctx.lastLoaded = loaded
        ctx.lastAt = now
        if (ctx.stalled) {
          ctx.stalled = false
          if (opts.onStall) opts.onStall(false, 0)
        }
      }
      const percent = ctx.total > 0 ? Math.min(100, (loaded * 100) / ctx.total) : null
      const nowEmit = now
      const done = ctx.total > 0 && loaded >= ctx.total
      if (!done && nowEmit - ctx.lastEmit < EMIT_INTERVAL_MS) return
      ctx.lastEmit = nowEmit
      let etaSec = null
      if (ctx.total > 0 && ctx.speed > 0) etaSec = Math.max(0, Math.round((ctx.total - loaded) / ctx.speed))
      if (opts.onProgress) {
        opts.onProgress({
          loaded,
          total: ctx.total,
          percent,
          speed: Math.max(0, ctx.speed),
          etaSec
        })
      }
    },
    onPhase(phase) {
      if (ctx.phase === phase) return
      ctx.phase = phase
      if (opts.onPhase) opts.onPhase(phase)
    }
  }

  const mode = opts.mode === 'web' || opts.mode === 'native'
    ? opts.mode
    : (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? 'native' : (isWebDownloadAvailable() ? 'web' : 'native'))

  // 取消/停滞时主动结束外层 Promise：即使底层连接迟迟不返回，
  // 页面也能立刻进入「已取消」或「下载失败（可重试）」。
  let rejectAbort = null
  const abortGate = new Promise((_, reject) => { rejectAbort = reject })

  const timer = setInterval(() => {
    if (ctx.settled || ctx.cancelled || ctx.phase !== 'downloading') return
    const idle = Date.now() - ctx.lastAt
    if (idle >= STALL_WARN_MS && !ctx.stalled) {
      ctx.stalled = true
      if (opts.onStall) opts.onStall(true, idle)
    }
    if (idle >= STALL_ABORT_MS) abort('stalled')
  }, 1000)

  function abort(reason) {
    if (ctx.abortReason) return
    ctx.abortReason = reason
    if (ctx.xhr) {
      try { ctx.xhr.abort() } catch (e) { /* 已结束 */ }
    }
    if (ctx.plugin && typeof ctx.plugin.cancelDownload === 'function') {
      Promise.resolve(ctx.plugin.cancelDownload()).catch(() => {})
    }
    if (rejectAbort) {
      rejectAbort(reason === 'stalled'
        ? makeError('STALLED', '下载停滞超过 30 秒，已停止，请重试')
        : makeError('CANCELLED', '已取消下载'))
    }
  }

  const promise = (async () => {
    try {
      const work = mode === 'web'
        ? webDownload(opts, ctx)
        : nativeDownload(opts, ctx)
      const result = await Promise.race([work, abortGate])
      ctx.settled = true
      return { ...result, mode }
    } catch (e) {
      ctx.settled = true
      if (ctx.abortReason === 'stalled') {
        throw makeError('STALLED', '下载停滞超过 30 秒，已停止，请重试')
      }
      if (ctx.cancelled || (e && e.code === 'CANCELLED')) {
        throw makeError('CANCELLED', '已取消下载')
      }
      throw e
    } finally {
      clearInterval(timer)
    }
  })()

  function cancel() {
    if (ctx.settled || ctx.cancelled) return
    ctx.cancelled = true
    abort('user')
  }

  return { promise, cancel, mode }
}
