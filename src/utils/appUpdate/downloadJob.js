/**
 * APK 更新下载任务：把下载引擎的进度收敛成一份可被页面直接绑定的响应式状态。
 *
 * 页面只读 updateJob，不自己算进度；updater.js 只负责发起任务。
 */
import { reactive } from 'vue'
import { createDownload, isWebDownloadAvailable } from './downloader'
import { callUpdater, isUpdaterSupported } from './native'

const UPDATE_PAGE = '/pages/update/update'

function initialState() {
  return {
    active: false,
    phase: 'idle', // idle | downloading | verifying | ready | installing | done | error | cancelled
    loaded: 0,
    total: 0,
    hintTotal: 0,
    percent: null,
    speed: 0,
    etaSec: null,
    stalled: false,
    error: '',
    message: '',
    versionName: '',
    mode: '',
    webPreview: false,
    objectUrl: '',
    lastProgressAt: 0
  }
}

export const updateJob = reactive(initialState())

let controller = null
let jobInfo = null
let attempt = 0

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function openUpdatePage() {
  try {
    if (typeof getCurrentPages === 'function') {
      const pages = getCurrentPages()
      const top = pages[pages.length - 1]
      if (top && String(top.route || '').indexOf('pages/update/update') >= 0) return
    }
    uni.navigateTo({ url: UPDATE_PAGE })
  } catch (e) { /* 页面栈不可用时仍保持下载状态 */ }
}

function friendlyError(code, err) {
  switch (code) {
    case 'STALLED':
      return '下载停滞超过 30 秒，网络可能已断开'
    case 'NETWORK':
    case 'DOWNLOAD_FAILED':
      return '网络异常，下载中断'
    case 'TIMEOUT':
      return '下载超时，请检查网络后重试'
    case 'CHECKSUM':
      return '安装包校验失败，文件可能损坏'
    case 'NO_PLUGIN':
    case 'NO_XHR':
      return '当前环境不支持下载'
    case 'HTTP':
      return (err && err.message) || '服务器返回异常'
    default:
      return (err && err.message) || '下载失败'
  }
}

async function run(token, options = {}) {
  const info = jobInfo
  if (!info) return
  const mode = options.forceWeb ? 'web' : (isUpdaterSupported() ? 'native' : (isWebDownloadAvailable() ? 'web' : 'native'))

  Object.assign(updateJob, {
    ...initialState(),
    active: true,
    phase: 'downloading',
    hintTotal: Number(info.size) || 0,
    versionName: info.versionName || '',
    mode,
    lastProgressAt: Date.now()
  })

  controller = createDownload({
    url: info.url,
    sha256: info.sha256,
    fileName: info.fileName,
    mode,
    onProgress(p) {
      if (token !== attempt) return
      updateJob.loaded = p.loaded
      updateJob.total = p.total
      updateJob.percent = p.percent
      updateJob.speed = p.speed
      updateJob.etaSec = p.etaSec
      updateJob.lastProgressAt = Date.now()
      if (updateJob.phase !== 'verifying') updateJob.phase = 'downloading'
      if (updateJob.stalled) updateJob.stalled = false
    },
    onPhase(phase) {
      if (token !== attempt) return
      if (phase === 'verifying') {
        updateJob.phase = 'verifying'
        updateJob.stalled = false
        updateJob.message = '正在校验安装包完整性…'
      }
    },
    onStall(stalled) {
      if (token !== attempt) return
      updateJob.stalled = !!stalled
      if (stalled) {
        // 停滞时清掉最后一次速度，避免页面继续显示「剩余 28 秒」误导用户
        updateJob.speed = 0
        updateJob.etaSec = null
      }
    }
  })

  try {
    const result = await controller.promise
    if (token !== attempt) return
    updateJob.lastProgressAt = Date.now()
    if (mode === 'web') {
      updateJob.objectUrl = result.objectUrl || ''
      updateJob.phase = 'ready'
      updateJob.webPreview = true
      updateJob.message = '安装包已下载并通过校验（浏览器预览不调起系统安装器）'
      updateJob.active = false
      return
    }

    // 真实落盘且校验通过，进入「准备安装」
    updateJob.phase = 'ready'
    updateJob.message = '安装包已就绪，正在准备安装…'
    await sleep(400)
    if (token !== attempt) return

    updateJob.phase = 'installing'
    updateJob.message = '正在调起系统安装器…'
    const res = await callUpdater('installApk', { path: result.path })
    if (token !== attempt) return
    updateJob.phase = 'done'
    updateJob.active = false
    if (res && res.needsPermission) {
      updateJob.message = '需要允许「安装未知应用」，授权后重新检查更新即可继续'
      try {
        uni.showModal({
          title: '需要安装权限',
          content: '请在系统设置中允许本应用安装应用，返回后再次点击「检查更新」即可继续安装。',
          showCancel: false,
          confirmText: '知道了'
        })
      } catch (e) { /* 无 UI 环境忽略 */ }
    } else {
      updateJob.message = '已交给系统安装器，请在系统弹窗中确认安装'
    }
  } catch (e) {
    if (token !== attempt) return
    updateJob.active = false
    const code = (e && e.code) || 'ERROR'
    if (code === 'CANCELLED') {
      updateJob.phase = 'cancelled'
      updateJob.loaded = 0
      updateJob.total = 0
      updateJob.percent = null
      updateJob.speed = 0
      updateJob.etaSec = null
      updateJob.stalled = false
      updateJob.message = '已取消下载，临时文件已清理'
    } else {
      updateJob.phase = 'error'
      updateJob.error = friendlyError(code, e)
      updateJob.stalled = false
      updateJob.message = ''
    }
  } finally {
    if (token === attempt) controller = null
  }
}

/**
 * 发起 APK 下载并打开进度页。
 * @param {{url:string, sha256:string, fileName:string, size?:number, versionName?:string}} input
 */
export function beginApkDownload(input) {
  if (!input || !input.url) return
  jobInfo = {
    url: input.url,
    sha256: input.sha256 || '',
    fileName: input.fileName || 'update.apk',
    size: Number(input.size) || 0,
    versionName: input.versionName || ''
  }
  attempt += 1
  openUpdatePage()
  run(attempt)
}

/** 仅供浏览器预览验证：强制走 XHR 真实下载，不依赖原生插件 */
export function beginWebDemo(input) {
  if (!input || !input.url) return
  jobInfo = {
    url: input.url,
    sha256: input.sha256 || '',
    fileName: input.fileName || 'demo.apk',
    size: Number(input.size) || 0,
    versionName: input.versionName || '预览'
  }
  attempt += 1
  run(attempt, { forceWeb: true })
}

export function cancelUpdateDownload() {
  if (!updateJob.active) return
  if (updateJob.phase !== 'downloading' && updateJob.phase !== 'verifying') return
  if (controller) {
    try { controller.cancel() } catch (e) { /* 已结束 */ }
  }
}

export function retryUpdateDownload() {
  if (!jobInfo) return
  attempt += 1
  run(attempt, { forceWeb: updateJob.mode === 'web' })
}

export function closeUpdateJob() {
  attempt += 1
  if (controller) {
    try { controller.cancel() } catch (e) { /* 已结束 */ }
    controller = null
  }
  if (updateJob.objectUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
    try { URL.revokeObjectURL(updateJob.objectUrl) } catch (e) { /* 已释放 */ }
  }
  jobInfo = null
  Object.assign(updateJob, initialState())
}
