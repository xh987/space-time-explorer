<template>
  <view class="update-page">
    <NavBar title="应用更新" :bgColor="'var(--c-surface)'" textColor="var(--c-ink)" borderBottom="1rpx solid var(--c-line)" @back="handleBack" />
    <view :style="{ height: navBarPlaceholderHeight + 'px' }"></view>

    <view class="update-body">
      <view class="update-card">
        <view class="hero" :class="'tone-' + tone">
          <view class="hero-icon">{{ heroIcon }}</view>
          <view class="hero-texts">
            <text class="hero-title">{{ phaseTitle }}</text>
            <text v-if="subtitle" class="hero-sub">{{ subtitle }}</text>
          </view>
          <text v-if="demoMode" class="demo-chip">浏览器验证</text>
        </view>

        <view v-if="showProgress" class="progress-block">
          <view class="progress-head">
            <view class="percent-wrap">
              <text class="percent-big" :class="{ small: bigTextIsSize }">{{ bigText }}</text>
              <text class="percent-label">{{ bigLabel }}</text>
            </view>
            <view class="size-wrap">
              <text class="size-main">{{ sizeText }}</text>
              <text v-if="metaText" class="size-meta">{{ metaText }}</text>
            </view>
          </view>

          <view class="track" :class="{ indeterminate: indeterminate }">
            <view class="track-fill" :style="{ width: barWidth }"></view>
          </view>

          <view v-if="stallTip" class="notice notice-warn">
            <text class="notice-icon">!</text>
            <text class="notice-text">{{ stallTip }}</text>
          </view>
          <view v-else-if="offlineTip" class="notice notice-warn">
            <text class="notice-icon">!</text>
            <text class="notice-text">{{ offlineTip }}</text>
          </view>
        </view>

        <view v-if="updateJob.phase === 'error'" class="notice notice-error">
          <text class="notice-icon">!</text>
          <view class="notice-body">
            <text class="notice-text">{{ updateJob.error }}</text>
            <text class="notice-hint">临时文件已清理，可以直接重试；多次失败请检查网络或稍后再试。</text>
          </view>
        </view>

        <view v-if="updateJob.phase === 'cancelled'" class="notice notice-neutral">
          <text class="notice-icon">i</text>
          <text class="notice-text">{{ updateJob.message }}</text>
        </view>

        <view v-if="updateJob.phase === 'ready' || updateJob.phase === 'installing' || updateJob.phase === 'done'" class="notice notice-ok">
          <text class="notice-icon">✓</text>
          <text class="notice-text">{{ updateJob.message }}</text>
        </view>

        <view class="actions">
          <view v-if="canCancel" class="btn btn-ghost" @tap="handleCancel">
            <text class="btn-text">取消下载</text>
          </view>
          <view v-if="canRetry" class="btn btn-primary" @tap="handleRetry">
            <text class="btn-text">重新下载</text>
          </view>
          <view v-if="canClose" class="btn btn-ghost" @tap="handleClose">
            <text class="btn-text">{{ updateJob.phase === 'idle' ? '返回' : '关闭' }}</text>
          </view>
          <view v-if="canDone" class="btn btn-primary" @tap="handleClose">
            <text class="btn-text">完成</text>
          </view>
        </view>
      </view>

      <text class="foot-hint">{{ footHint }}</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad, onShow, onHide, onUnload, onBackPress } from '@dcloudio/uni-app'
import NavBar from '../../components/NavBar.vue'
import { useNavBar } from '../../composables/useNavBar'
import {
  updateJob,
  beginWebDemo,
  cancelUpdateDownload,
  retryUpdateDownload,
  closeUpdateJob
} from '../../utils/appUpdate/downloadJob'

const { navBarPlaceholderHeight } = useNavBar()

const demoMode = ref(false)
const now = ref(Date.now())
const online = ref(true)
let tickTimer = null
let hiddenAt = 0
let netBound = false

const PHASES = {
  downloading: '正在下载安装包',
  verifying: '正在校验安装包',
  ready: '安装包已就绪',
  installing: '准备安装',
  done: '下载完成',
  error: '下载失败',
  cancelled: '已取消下载',
  idle: '没有进行中的下载'
}

const phaseTitle = computed(() => PHASES[updateJob.phase] || '应用更新')

const subtitle = computed(() => {
  if (updateJob.phase === 'idle') return ''
  const name = updateJob.versionName ? `v${updateJob.versionName}` : ''
  if (updateJob.phase === 'downloading') {
    return updateJob.hintTotal > 0
      ? `${name ? name + ' · ' : ''}安装包 ${formatBytes(updateJob.hintTotal)}`
      : name
  }
  if (updateJob.phase === 'verifying') return 'SHA-256 校验中，请稍候'
  if (updateJob.phase === 'error') return '下载中断，可重试'
  if (updateJob.phase === 'cancelled') return '需要时可以重新下载'
  return name
})

const tone = computed(() => {
  if (updateJob.phase === 'error') return 'error'
  if (updateJob.phase === 'cancelled') return 'muted'
  if (['ready', 'installing', 'done'].includes(updateJob.phase)) return 'ok'
  if (updateJob.phase === 'idle') return 'muted'
  return 'busy'
})

const heroIcon = computed(() => {
  switch (updateJob.phase) {
    case 'verifying': return '✓'
    case 'ready':
    case 'installing':
    case 'done': return '✓'
    case 'error': return '!'
    case 'cancelled': return '×'
    case 'idle': return 'i'
    default: return '↓'
  }
})

const showProgress = computed(() =>
  ['downloading', 'verifying', 'ready', 'installing', 'done'].includes(updateJob.phase)
)

const knownPercent = computed(() => {
  if (updateJob.total > 0 && updateJob.percent != null) {
    return Math.max(0, Math.min(100, updateJob.percent))
  }
  if (['ready', 'installing', 'done'].includes(updateJob.phase)) return 100
  return null
})

const bigTextIsSize = computed(() =>
  updateJob.phase === 'downloading' && knownPercent.value == null
)

const bigText = computed(() => {
  if (updateJob.phase === 'downloading') {
    if (knownPercent.value != null) return `${Math.floor(knownPercent.value)}%`
    return formatBytes(updateJob.loaded)
  }
  if (updateJob.phase === 'verifying') return '校验中'
  if (updateJob.phase === 'ready' || updateJob.phase === 'installing') return '100%'
  if (updateJob.phase === 'done') return '100%'
  return '—'
})

const bigLabel = computed(() => {
  if (updateJob.phase === 'downloading') {
    return knownPercent.value != null ? '已完成' : '已下载'
  }
  if (updateJob.phase === 'verifying') return 'SHA-256'
  if (['ready', 'installing', 'done'].includes(updateJob.phase)) return '下载完成'
  return ''
})

const sizeText = computed(() => {
  if (updateJob.total > 0) {
    return `${formatBytes(updateJob.loaded)} / ${formatBytes(updateJob.total)}`
  }
  if (updateJob.phase === 'downloading' || updateJob.phase === 'verifying') {
    // 大号数字已经显示已下载量，这里只补清单里声明的安装包大小
    return updateJob.hintTotal > 0 ? `安装包约 ${formatBytes(updateJob.hintTotal)}` : ''
  }
  if (updateJob.hintTotal > 0) return `安装包 ${formatBytes(updateJob.hintTotal)}`
  return ''
})

const metaText = computed(() => {
  if (updateJob.phase === 'downloading') {
    if (updateJob.speed > 0) {
      const speed = `${formatBytes(updateJob.speed)}/s`
      if (updateJob.total > 0 && updateJob.etaSec != null) {
        return `${speed} · 剩余 ${formatEta(updateJob.etaSec)}`
      }
      return speed
    }
    return '等待数据…'
  }
  if (updateJob.phase === 'verifying') return '正在比对安装包指纹'
  if (updateJob.phase === 'ready') {
    return updateJob.webPreview ? '校验通过，安装包已就绪' : '即将调起系统安装器'
  }
  if (updateJob.phase === 'installing') return '系统安装器启动中'
  if (updateJob.phase === 'done') return '安装完成后可正常使用新版本'
  return ''
})

const barWidth = computed(() => {
  if (knownPercent.value == null) return '0%'
  return `${knownPercent.value}%`
})

const indeterminate = computed(() =>
  updateJob.phase === 'downloading' && updateJob.total <= 0
)

const idleMs = computed(() => {
  const last = updateJob.lastProgressAt || now.value
  return Math.max(0, now.value - last)
})

const stallTip = computed(() => {
  if (updateJob.phase !== 'downloading') return ''
  if (!updateJob.stalled && idleMs.value < 8000) return ''
  const sec = Math.floor(idleMs.value / 1000)
  return `已 ${sec} 秒没有收到新数据，正在等待网络；连续 30 秒无进度会自动停止。`
})

const offlineTip = computed(() => {
  if (online.value) return ''
  if (updateJob.phase !== 'downloading' && updateJob.phase !== 'verifying') return ''
  return '网络已断开，恢复后可能自动继续；若长时间无进度请取消后重试。'
})

const canCancel = computed(() =>
  updateJob.phase === 'downloading' || updateJob.phase === 'verifying'
)
const canRetry = computed(() => updateJob.phase === 'error' || updateJob.phase === 'cancelled')
const canClose = computed(() => updateJob.phase === 'error' || updateJob.phase === 'cancelled' || updateJob.phase === 'idle')
const canDone = computed(() => updateJob.phase === 'done' || updateJob.phase === 'ready' && updateJob.webPreview)

const footHint = computed(() => {
  if (updateJob.mode === 'web' && demoMode.value) {
    return '浏览器验证模式：使用真实 XHR 下载同一份安装包，关闭页面不会留下文件。'
  }
  return '下载过程可随时取消，取消后不会保留未完成的安装包。'
})

function formatBytes(value) {
  const n = Number(value) || 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  const mb = n / (1024 * 1024)
  return `${mb >= 100 ? mb.toFixed(0) : mb.toFixed(2)} MB`
}

function formatEta(sec) {
  const s = Math.max(0, Math.round(sec))
  if (s < 60) return `${s} 秒`
  const m = Math.floor(s / 60)
  const rest = s % 60
  return rest ? `${m} 分 ${rest} 秒` : `${m} 分`
}

function safeDecode(value) {
  if (value == null) return ''
  const str = String(value)
  if (str.indexOf('%') < 0) return str
  try { return decodeURIComponent(str) } catch (e) { return str }
}

function startTicker() {
  if (tickTimer) return
  tickTimer = setInterval(() => { now.value = Date.now() }, 500)
}

function stopTicker() {
  if (tickTimer) {
    clearInterval(tickTimer)
    tickTimer = null
  }
}

function refreshNetwork() {
  try {
    uni.getNetworkType({
      success: (res) => { online.value = res && res.networkType !== 'none' }
    })
  } catch (e) { /* 取不到网络状态按在线处理 */ }
}

function handleNetworkChange(res) {
  online.value = !!(res && res.isConnected)
}

function navigateBack() {
  try {
    uni.navigateBack({
      fail: () => uni.reLaunch({ url: '/pages/profile/profile' })
    })
  } catch (e) { /* 页面栈异常时保持当前页 */ }
}

function handleCancel() {
  cancelUpdateDownload()
}

function handleRetry() {
  retryUpdateDownload()
}

function handleClose() {
  if (updateJob.phase === 'idle') {
    navigateBack()
    return
  }
  closeUpdateJob()
  navigateBack()
}

function handleBack() {
  if (!updateJob.active) {
    if (['error', 'cancelled', 'done', 'ready', 'installing'].includes(updateJob.phase)) {
      closeUpdateJob()
    }
    navigateBack()
    return
  }
  try {
    uni.showModal({
      title: '取消下载？',
      content: '安装包尚未下载完成，离开会取消本次下载并清理临时文件。',
      confirmText: '取消下载',
      cancelText: '继续下载',
      success: (res) => {
        if (!res.confirm) return
        cancelUpdateDownload()
        closeUpdateJob()
        navigateBack()
      }
    })
  } catch (e) {
    navigateBack()
  }
}

onLoad((options = {}) => {
  if (String(options.demo || '') !== '1') return
  const url = safeDecode(options.url)
  if (!url) return
  demoMode.value = true
  beginWebDemo({
    url,
    sha256: safeDecode(options.sha256),
    fileName: safeDecode(options.name) || 'demo.apk',
    size: Number(options.size) || 0,
    versionName: safeDecode(options.vname) || '预览'
  })
})

onShow(() => {
  startTicker()
  now.value = Date.now()
  refreshNetwork()
  if (!netBound) {
    try {
      uni.onNetworkStatusChange(handleNetworkChange)
      netBound = true
    } catch (e) { /* 不支持时跳过 */ }
  }
  // 从后台回来：若挂起期间没有新字节，stallTip 会立即给出提示，同时保留重试入口
  if (hiddenAt && updateJob.phase === 'downloading') {
    updateJob.stalled = now.value - updateJob.lastProgressAt >= 8000
  }
  hiddenAt = 0
})

onHide(() => {
  hiddenAt = Date.now()
  stopTicker()
  if (netBound) {
    try { uni.offNetworkStatusChange(handleNetworkChange) } catch (e) { /* 未注册 */ }
    netBound = false
  }
})

onUnload(() => {
  stopTicker()
  if (netBound) {
    try { uni.offNetworkStatusChange(handleNetworkChange) } catch (e) { /* 未注册 */ }
    netBound = false
  }
  if (updateJob.active) cancelUpdateDownload()
})

onBackPress(() => {
  if (!updateJob.active) return false
  handleBack()
  return true
})
</script>

<style lang="scss" scoped>
.update-page {
  min-height: 100vh;
  background: var(--c-page);
  color: var(--c-ink);
}

.update-body {
  padding: 24px 16px 40px;
  max-width: 590px;
  margin: 0 auto;
  box-sizing: border-box;
}

.update-card {
  background: $c-surface;
  border-radius: 20px;
  box-shadow: var(--shadow-card);
  padding: 20px;
}

.hero {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 18px;
  border-bottom: 1rpx solid $c-line;
}

.hero-icon {
  width: 48px;
  height: 48px;
  flex: none;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, $c-brand-light, $c-brand-deep);
}

.tone-ok .hero-icon { background: linear-gradient(135deg, #34d399, #059669); }
.tone-error .hero-icon { background: linear-gradient(135deg, #f87171, #dc2626); }
.tone-muted .hero-icon { background: var(--c-gray-300); color: var(--c-ink-2); }

.tone-busy .hero-icon {
  animation: breathe 1.8s ease-in-out infinite;
}

@keyframes breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.06); }
}

.hero-texts {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-title {
  font-size: 19px;
  font-weight: 700;
  color: $c-ink;
}

.hero-sub {
  font-size: 13px;
  color: $c-gray-500;
  word-break: break-all;
}

.demo-chip {
  flex: none;
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 999px;
  color: $c-brand-ink;
  background: $c-brand-soft;
  border: 1px solid rgba(90, 103, 216, 0.25);
}

.progress-block {
  padding: 22px 0 4px;
}

.progress-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.percent-wrap {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.percent-big {
  font-size: 34px;
  line-height: 1.1;
  font-weight: 800;
  color: $c-brand-ink;
  font-variant-numeric: tabular-nums;
}

.percent-big.small {
  font-size: 24px;
}

.percent-label {
  font-size: 12px;
  color: $c-gray-500;
  margin-top: 2px;
}

.size-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  text-align: right;
}

.size-main {
  font-size: 14px;
  font-weight: 600;
  color: $c-ink;
  font-variant-numeric: tabular-nums;
}

.size-meta {
  font-size: 12px;
  color: $c-gray-500;
  font-variant-numeric: tabular-nums;
}

.track {
  position: relative;
  height: 10px;
  border-radius: 999px;
  background: $c-gray-100;
  overflow: hidden;
}

.track-fill {
  height: 100%;
  width: 0%;
  border-radius: 999px;
  background: linear-gradient(90deg, $c-brand-light, $c-brand-deep);
  transition: width 0.2s linear;
}

.track.indeterminate .track-fill {
  width: 35% !important;
  transition: none;
  animation: slide 1.2s ease-in-out infinite;
}

@keyframes slide {
  0% { transform: translateX(-110%); }
  100% { transform: translateX(320%); }
}

.notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 16px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.55;
}

.notice-icon {
  flex: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  margin-top: 1px;
}

.notice-text { flex: 1; }
.notice-body { flex: 1; display: flex; flex-direction: column; gap: 4px; }

.notice-warn {
  background: $c-warning-bg;
  color: $c-warning-text;
}
.notice-warn .notice-icon { background: $c-warning; }

.notice-error {
  background: $c-error-bg;
  color: $c-error-text;
}
.notice-error .notice-icon { background: $c-error-text; }
.notice-hint { color: $c-ink-3; font-size: 12px; }

.notice-neutral {
  background: $c-surface-2;
  color: $c-ink-2;
}
.notice-neutral .notice-icon { background: $c-gray-400; }

.notice-ok {
  background: $c-success-bg;
  color: $c-success-text;
}
.notice-ok .notice-icon { background: $c-success; }

.actions {
  display: flex;
  gap: 12px;
  margin-top: 22px;
}

.btn {
  flex: 1;
  height: 46px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.btn:active { opacity: 0.82; }

.btn-primary {
  background: linear-gradient(135deg, $c-brand-light, $c-brand-deep);
  color: #fff;
  box-shadow: 0 6px 16px rgba(90, 103, 216, 0.28);
}

.btn-ghost {
  background: $c-surface-2;
  color: $c-ink-2;
  border: 1px solid $c-line;
}

.btn-text {
  font-size: 15px;
  font-weight: 600;
  color: inherit;
}

.foot-hint {
  display: block;
  margin-top: 16px;
  padding: 0 6px;
  font-size: 12px;
  line-height: 1.6;
  color: $c-gray-400;
  text-align: center;
}
</style>
