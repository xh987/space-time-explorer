<template>
  <view
    class="collection-object-image"
    :class="{
      'is-locked-object': dimLocked && visual.kind === 'locked',
      'is-local-fallback': localFallback
    }"
  >
    <image
      v-if="ready && currentSrc"
      class="collection-object-image__img"
      :src="currentSrc"
      mode="aspectFit"
      :lazy-load="context === 'list' && lazyLoad"
      :draggable="false"
      @error="onError"
    />
    <view
      v-if="showRetry"
      class="collection-object-image__retry"
      role="button"
      aria-label="图片加载失败，点击重试"
      @tap.stop="retryLoad"
    >
      <text class="collection-object-image__retry-label">图片加载失败</text>
      <text class="collection-object-image__retry-btn">重试</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount, getCurrentInstance } from 'vue'
import {
  resolveCollectionObject,
  nextImageStep,
  withRetryQuery,
  LOCAL_PLACEHOLDER_SRC,
  PLACEHOLDER_ASSET
} from './object-assets.mjs'

const props = defineProps({
  item: { type: Object, default: null },
  owned: { type: Boolean, default: false },
  context: { type: String, default: 'list' }, // list | detail
  root: { type: String, default: '' },
  legacyFailed: { type: Boolean, default: false },
  lazyLoad: { type: Boolean, default: true },
  // Keep this false in the existing compact grid if .collection-thumb already
  // applies opacity .45. Set true only when the parent lock dimming is removed.
  dimLocked: { type: Boolean, default: false }
})

const emit = defineEmits(['unavailable', 'sourcechange', 'retry'])

const instance = getCurrentInstance()
const visual = computed(() => resolveCollectionObject({
  item: props.item,
  owned: props.owned,
  context: props.context,
  root: props.root,
  legacyFailed: props.legacyFailed
}))

const currentSrc = ref(visual.value.src || LOCAL_PLACEHOLDER_SRC)
const localFallback = ref(false)
let unavailableEmitted = false
let retryAttempt = 0

// 列表网格按需加载：仅当卡片接近视口时才渲染 <image>，避免一次性请求上百张图；
// 详情（context=detail）始终立即加载。
const deferLoad = computed(() => props.context === 'list' && props.lazyLoad)
const ready = ref(!deferLoad.value)
let observer = null
const showRetry = computed(() => props.context === 'detail' && localFallback.value)

function stopObserve() {
  if (observer) {
    observer.disconnect()
    observer = null
  }
}

function startObserve() {
  stopObserve()
  if (!deferLoad.value) {
    ready.value = true
    return
  }
  ready.value = false
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    ready.value = true
    return
  }
  nextTick(() => {
    const proxy = instance && instance.proxy
    const el = proxy && (proxy.$el && proxy.$el.$el ? proxy.$el.$el : proxy.$el)
    if (!el || typeof el.getBoundingClientRect !== 'function') {
      ready.value = true
      return
    }
    observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        ready.value = true
        stopObserve()
      }
    }, { rootMargin: '240px 0px' })
    observer.observe(el)
  })
}

onMounted(startObserve)
onBeforeUnmount(stopObserve)

watch(() => [props.context, props.lazyLoad], startObserve)

function reset() {
  currentSrc.value = visual.value.src || LOCAL_PLACEHOLDER_SRC
  localFallback.value = false
  unavailableEmitted = false
  retryAttempt = 0
}

watch(
  () => [props.item && props.item.id, props.owned, props.context],
  reset,
  { immediate: false }
)

function emitUnavailableOnce() {
  if (unavailableEmitted) return
  unavailableEmitted = true
  emit('unavailable', props.item && props.item.id)
}

function onError() {
  const step = nextImageStep(visual.value, currentSrc.value)
  if (step.src && step.src !== currentSrc.value) {
    currentSrc.value = step.src
  } else if (!currentSrc.value) {
    // 极端情况（本地 data URI 也报错）：保留本地占位图，图位不置空
    currentSrc.value = LOCAL_PLACEHOLDER_SRC
  }
  if (step.usedLocalPlaceholder) {
    localFallback.value = true
    emitUnavailableOnce()
  }
}

// 断网/504 后用户点重试：从首个来源带缓存破坏参数重新加载；详情同时通知父级重启实时 3D。
function retryLoad() {
  retryAttempt += 1
  localFallback.value = false
  unavailableEmitted = false
  const base = visual.value.src || PLACEHOLDER_ASSET
  const target = withRetryQuery(base, retryAttempt)
  if (target && target !== currentSrc.value) {
    currentSrc.value = target
  } else {
    currentSrc.value = ''
    nextTick(() => {
      currentSrc.value = target || LOCAL_PLACEHOLDER_SRC
    })
  }
  emit('retry', props.item && props.item.id)
}
</script>

<style scoped>
.collection-object-image {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
}
.collection-object-image__img {
  display: block;
  width: 100%;
  height: 100%;
}
.collection-object-image__retry {
  position: absolute;
  left: 50%;
  bottom: 8rpx;
  z-index: 4;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rpx;
  padding: 6rpx 14rpx 8rpx;
  border-radius: 16rpx;
  background: rgba(255, 252, 245, 0.94);
  border: 1rpx solid rgba(112, 96, 68, 0.28);
  box-shadow: 0 4rpx 12rpx rgba(50, 39, 23, 0.18);
  white-space: nowrap;
}
.collection-object-image__retry-label {
  font-size: 18rpx;
  line-height: 24rpx;
  color: #7a6a55;
}
.collection-object-image__retry-btn {
  font-size: 20rpx;
  line-height: 26rpx;
  font-weight: 700;
  color: #3e5f8f;
}
/* Only for the large v1.1 card/detail treatment. Do not combine this with
   an additional parent opacity/grayscale filter on the same locked image. */
.is-locked-object {
  opacity: 0.52;
  filter: grayscale(0.85);
}
</style>
