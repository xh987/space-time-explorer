<template>
  <view v-if="src" class="story-narration">
    <view class="narration-play" :class="{ playing }" @tap="toggle">
      <text class="narration-icon">{{ iconText }}</text>
    </view>
    <view class="narration-main">
      <view class="narration-track">
        <view class="narration-progress" :style="{ width: percent + '%' }"></view>
      </view>
      <view class="narration-meta">
        <text class="narration-label">{{ stateText }}</text>
        <text class="narration-time">{{ currentText }} / {{ durationText }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
/**
 * 引子朗读控件：播放 / 暂停 + 进度。
 *
 * src 只传引子 JSON 里的相对路径（如 audio/story/xxx.m4a）：
 * 内容包有音频覆盖（config/audio-overrides.json，base64）时优先用覆盖，
 * 否则回落到包内 static/audio/。路径规则与图片一致，不新增资源类型。
 * 不自动播放，必须用户点按；离页 / 切后台立即暂停，避免朗读串到下一屏。
 */
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { getAudioOverride } from '../utils/appUpdate/contentStore'
import { normalizeStoryMediaPath } from '../utils/storyMedia'

const props = defineProps({
  src: { type: String, default: '' },
  label: { type: String, default: '听引子朗读' }
})

const playing = ref(false)
const loading = ref(false)
const failed = ref(false)
const current = ref(0)
const duration = ref(0)

let audio = null
let disposed = false
let offNativeState = null

const percent = computed(() => {
  const total = Number(duration.value) || 0
  if (total <= 0) return 0
  const ratio = (Number(current.value) || 0) / total
  return Math.max(0, Math.min(100, ratio * 100))
})

const iconText = computed(() => {
  if (loading.value) return '…'
  if (failed.value) return '↻'
  return playing.value ? '⏸' : '▶'
})

const stateText = computed(() => {
  if (failed.value) return '朗读暂不可用，点按重试'
  if (loading.value) return '正在准备朗读'
  return playing.value ? '正在朗读' : props.label
})

function formatTime(value) {
  const sec = Number(value)
  if (!Number.isFinite(sec) || sec <= 0) return '00:00'
  const total = Math.floor(sec)
  const minute = Math.floor(total / 60)
  const second = total % 60
  return String(minute).padStart(2, '0') + ':' + String(second).padStart(2, '0')
}

const currentText = computed(() => formatTime(current.value))
const durationText = computed(() => (Number(duration.value) > 0 ? formatTime(duration.value) : '--:--'))

/** 内容包覆盖优先，回落到包内 static/；H5 用 baseURI 解析，兼容子目录部署 */
async function resolveAudioSrc() {
  const raw = String(props.src || '').trim()
  if (!raw) return ''
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw
  const path = normalizeStoryMediaPath(raw)
  if (!path) return ''
  try {
    const override = await getAudioOverride(path)
    if (override) return override
  } catch (e) {
    /* 覆盖清单异常时回落内置音频 */
  }
  // #ifdef H5
  try {
    if (typeof document !== 'undefined' && document.baseURI) {
      return new URL('static/' + path, document.baseURI).href
    }
  } catch (e) {}
  // #endif
  return '/static/' + path
}

function destroyAudio() {
  const ctx = audio
  audio = null
  playing.value = false
  current.value = 0
  duration.value = 0
  if (!ctx) return
  try { ctx.stop() } catch (e) {}
  try { ctx.destroy() } catch (e) {}
}

async function ensureAudio() {
  if (audio) return audio
  if (loading.value) return null
  loading.value = true
  const url = await resolveAudioSrc()
  loading.value = false
  if (disposed) return null
  if (!url) {
    failed.value = true
    return null
  }
  const ctx = uni.createInnerAudioContext()
  audio = ctx
  ctx.src = url
  ctx.onPlay(() => {
    failed.value = false
    playing.value = true
  })
  ctx.onPause(() => {
    playing.value = false
  })
  ctx.onStop(() => {
    playing.value = false
    current.value = 0
  })
  ctx.onEnded(() => {
    playing.value = false
    current.value = 0
  })
  ctx.onCanplay(() => {
    if (ctx.duration) duration.value = ctx.duration
  })
  ctx.onTimeUpdate(() => {
    current.value = ctx.currentTime || 0
    if (ctx.duration) duration.value = ctx.duration
  })
  ctx.onError((err) => {
    failed.value = true
    console.warn('[StoryNarration] 朗读播放失败：', err && err.errMsg)
    destroyAudio()
  })
  return ctx
}

async function toggle() {
  if (loading.value) return
  failed.value = false
  const ctx = await ensureAudio()
  if (!ctx) return
  if (playing.value) {
    try { ctx.pause() } catch (e) {}
    return
  }
  try {
    ctx.play()
  } catch (e) {
    failed.value = true
    destroyAudio()
  }
}

function pause() {
  if (!audio || !playing.value) return
  try { audio.pause() } catch (e) {}
}

function handleVisibility() {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') pause()
}

watch(
  () => props.src,
  () => {
    failed.value = false
    destroyAudio()
  }
)

onMounted(() => {
  // #ifdef H5
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility)
  }
  import('../utils/nativeShell.js').then(({ isNativeShell, onAppStateChange }) => {
    if (!isNativeShell()) return
    offNativeState = onAppStateChange((active) => {
      if (!active) pause()
    })
  }).catch(() => {})
  // #endif
})

onUnmounted(() => {
  disposed = true
  // #ifdef H5
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibility)
  }
  if (offNativeState) offNativeState()
  // #endif
  destroyAudio()
})
</script>

<style lang="scss" scoped>
.story-narration {
  display: flex;
  align-items: center;
  gap: $sp-12;
  padding: $sp-8 $sp-12;
  border-radius: $r-12;
  background: rgba(0, 0, 0, 0.04);
}
.narration-play {
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $c-brand-ink;
}
.narration-play.playing { background: $c-brand; }
.narration-icon {
  font-size: 14px;
  line-height: 1;
  color: $c-white;
}
.narration-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.narration-track {
  height: 4px;
  border-radius: 2px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.1);
}
.narration-progress {
  height: 100%;
  border-radius: 2px;
  background: $c-brand;
  transition: width 0.2s linear;
}
.narration-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $sp-8;
}
.narration-label { font-size: $fs-12; color: $c-gray-600; }
.narration-time { font-size: 11px; color: $c-gray-500; }
</style>
