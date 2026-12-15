/**
 * 应用内更新主流程。
 *
 * 内容包：启动后静默检查，有新 contentVersion 就下载 zip → sha256 校验 → 原生解压到私有目录，
 * 全程不弹窗、不打断答题；解压完成后各加载器自动切到新内容。
 *
 * APK：同一份 version.json 里的 apkVersion（Android versionCode）高于本机时提示用户，
 * 「立即更新」下载并用系统安装器安装；支持「稍后」与「跳过此版本」。
 */
import {
  UPDATE_BASE_URL,
  UPDATE_MANIFEST_FILE,
  SKIP_APK_VERSION_KEY,
  AUTO_CHECK_DELAY_MS
} from './config'
import { isUpdaterSupported, callUpdater } from './native'
import { beginApkDownload } from './downloadJob'
import {
  initContentPack,
  getActiveContentVersion,
  refreshContentVersion
} from './contentStore'

let running = null

function toast(title) {
  try {
    uni.showToast({ title, icon: 'none', duration: 2200 })
  } catch (e) { /* 极端无 UI 环境静默 */ }
}

function joinUrl(base, path) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  return String(base || '').replace(/\/+$/, '') + '/' + String(path).replace(/^\/+/, '')
}

function asNumber(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** 内容版本按数值比较；非数值时只要不同就视为可更新 */
function isContentNewer(remote, local) {
  if (remote == null || remote === '') return false
  if (local == null || local === '') return true
  const r = asNumber(remote)
  const l = asNumber(local)
  if (r != null && l != null) return r > l
  return String(remote) !== String(local)
}

async function fetchRemoteManifest() {
  const url = joinUrl(UPDATE_BASE_URL, UPDATE_MANIFEST_FILE)
  const res = await callUpdater('fetchText', { url })
  const text = res && typeof res.text === 'string' ? res.text : ''
  if (!text) throw new Error('版本清单为空')
  const data = JSON.parse(text)
  if (!data || typeof data !== 'object') throw new Error('版本清单格式错误')
  return data
}

function pickContentPackage(remote) {
  const pkg = remote && remote.packages && remote.packages.content
  if (!pkg || !pkg.url) return null
  return {
    url: joinUrl(UPDATE_BASE_URL, pkg.url),
    sha256: typeof pkg.sha256 === 'string' ? pkg.sha256 : ''
  }
}

function pickApkPackage(remote) {
  const pkg = remote && remote.packages && remote.packages.apk
  // APK 必须带 sha256，否则不提示更新，避免下载到未校验的安装包
  if (!pkg || !pkg.url || !pkg.sha256) return null
  return {
    url: joinUrl(UPDATE_BASE_URL, pkg.url),
    sha256: typeof pkg.sha256 === 'string' ? pkg.sha256 : '',
    size: asNumber(pkg.size) || 0
  }
}

function apkFileName(info) {
  const fromUrl = (() => {
    try {
      const clean = info.pkg.url.split('?')[0].split('#')[0]
      const name = clean.substring(clean.lastIndexOf('/') + 1)
      return name || ''
    } catch (e) {
      return ''
    }
  })()
  if (/\.apk$/i.test(fromUrl)) return fromUrl
  const name = info.versionName ? `spacetime-${info.versionName}-${info.version}.apk` : `spacetime-${info.version}.apk`
  return name.replace(/[^\w.\-]/g, '_')
}

async function installContent(remote, manual) {
  const nextVersion = remote.contentVersion
  const pkg = pickContentPackage(remote)
  if (!pkg) throw new Error('版本清单缺少内容包地址')
  if (!pkg.sha256) throw new Error('版本清单缺少内容包 sha256')
  if (manual) uni.showLoading({ title: '正在下载内容…', mask: true })
  try {
    const zipName = `content-${String(nextVersion).replace(/[^\w.\-]/g, '_')}.zip`
    const downloaded = await callUpdater('downloadFile', {
      url: pkg.url,
      sha256: pkg.sha256,
      fileName: zipName
    })
    if (manual) uni.showLoading({ title: '正在解压内容…', mask: true })
    await callUpdater('installContentPack', {
      zipPath: downloaded.path,
      version: String(nextVersion)
    })
    await refreshContentVersion()
    return nextVersion
  } finally {
    if (manual) uni.hideLoading()
  }
}

function downloadAndInstallApk(info) {
  // 交给进度页：真实百分比、已下载/总大小、取消与重试都在 pages/update/update
  beginApkDownload({
    url: info.pkg.url,
    sha256: info.pkg.sha256,
    size: info.pkg.size,
    fileName: apkFileName(info),
    versionName: info.versionName || String(info.version)
  })
}

function promptApkUpdate(info) {
  const items = ['立即更新', '稍后提醒', '跳过此版本']
  const handle = (index) => {
    if (index === 0) downloadAndInstallApk(info)
    else if (index === 2) {
      try { uni.setStorageSync(SKIP_APK_VERSION_KEY, info.version) } catch (e) { /* 存储失败下次再提示 */ }
      toast(`已跳过 ${info.versionName || info.version} 版本`)
    }
  }
  try {
    uni.showActionSheet({
      itemList: items,
      success: (res) => handle(res.tapIndex),
      fail: () => { /* 用户取消：按「稍后」处理 */ }
    })
  } catch (e) {
    // 极简环境没有 ActionSheet 时，至少保留立即/稍后，不阻断检查
    uni.showModal({
      title: `发现新版本 ${info.versionName || info.version}`,
      content: info.notes || '是否立即下载安装？',
      confirmText: '立即更新',
      cancelText: '稍后',
      success: (res) => { if (res.confirm) downloadAndInstallApk(info) }
    })
  }
}

async function runCheck({ manual = false } = {}) {
  if (!isUpdaterSupported()) {
    if (manual) toast('仅 Android 客户端支持应用内更新')
    return { supported: false, contentUpdated: false, apkUpdate: null }
  }

  await initContentPack()

  let remote = null
  let error = ''
  try {
    remote = await fetchRemoteManifest()
  } catch (err) {
    error = (err && err.message) || '检查更新失败'
  }

  let contentUpdated = false
  let contentVersion = getActiveContentVersion()
  let apkUpdate = null

  if (remote) {
    const localContentVersion = getActiveContentVersion()
    if (isContentNewer(remote.contentVersion, localContentVersion)) {
      try {
        contentVersion = await installContent(remote, manual)
        contentUpdated = true
      } catch (err) {
        error = (err && err.message) || '内容更新失败'
      }
    }

    const appInfo = await callUpdater('getAppInfo').catch(() => ({}))
    const remoteApkVersion = asNumber(remote.apkVersion)
    const localApkVersion = asNumber(appInfo.versionCode) || 0
    let skipped = null
    try {
      const raw = uni.getStorageSync(SKIP_APK_VERSION_KEY)
      skipped = asNumber(raw)
    } catch (e) { /* 读不到跳过标记按未跳过处理 */ }
    // 手动检查必须给出结果，不受「跳过此版本」影响；自动检查仍尊重跳过标记，避免每次启动重复弹窗
    const skipBlocked = !manual && skipped != null && remoteApkVersion === skipped
    if (remoteApkVersion != null && remoteApkVersion > localApkVersion && !skipBlocked) {
      apkUpdate = {
        version: remoteApkVersion,
        versionName: remote.apkVersionName || String(remoteApkVersion),
        notes: remote.notes || '',
        pkg: pickApkPackage(remote)
      }
      if (!apkUpdate.pkg) apkUpdate = null
    }
  }

  if (manual) {
    if (contentUpdated) toast(`内容已更新至 ${contentVersion}`)
    else if (error) toast(error)
    else if (!apkUpdate) toast('已是最新版本')
  }

  if (apkUpdate) promptApkUpdate(apkUpdate)

  return {
    supported: true,
    contentUpdated,
    contentVersion,
    apkUpdate,
    error
  }
}

/**
 * 检查并应用更新。并发调用复用同一次结果。
 * @param {boolean} manual 设置页手动检查（有 loading 与结果提示）
 */
export function checkForUpdates(options = {}) {
  if (running) return running
  const manual = !!options.manual
  const task = runCheck({ manual }).then(
    (result) => {
      running = null
      return result
    },
    (err) => {
      running = null
      if (manual) toast((err && err.message) || '检查更新失败')
      return { supported: true, contentUpdated: false, apkUpdate: null, error: (err && err.message) || '检查更新失败' }
    }
  )
  running = task
  return task
}

/** 启动后延迟执行一次静默检查；内容更新无 UI，APK 有更新才提示 */
export function scheduleUpdateCheck() {
  if (!isUpdaterSupported()) return
  setTimeout(() => {
    checkForUpdates({ manual: false }).catch(() => {})
  }, AUTO_CHECK_DELAY_MS)
}
