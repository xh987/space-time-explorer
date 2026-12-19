<template>
  <view class="collection-object-image" :class="{ 'is-locked-object': dimLocked && visual.kind === 'locked' }">
    <image
      v-if="ready && currentSrc"
      class="collection-object-image__img"
      :src="currentSrc"
      mode="aspectFit"
      :lazy-load="context === 'list' && lazyLoad"
      :draggable="false"
      @error="onError"
    />
  </view>
</template>

<script setup>
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount, getCurrentInstance } from 'vue'
import { resolveCollectionObject, nextImageSource } from './object-assets.mjs'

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

const emit = defineEmits(['unavailable', 'sourcechange'])

const instance = getCurrentInstance()
const visual = computed(() => resolveCollectionObject({
  item: props.item,
  owned: props.owned,
  context: props.context,
  root: props.root,
  legacyFailed: props.legacyFailed
}))

const currentSrc = ref(visual.value.src)
let unavailableEmitted = false

// 列表网格按需加载：仅当卡片接近视口时才渲染 <image>，避免一次性请求上百张图；
// 详情（context=detail）始终立即加载。
const deferLoad = computed(() => props.context === 'list' && props.lazyLoad)
const ready = ref(!deferLoad.value)
let observer = null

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
  currentSrc.value = visual.value.src
  unavailableEmitted = false
}

watch(
  () => [props.item && props.item.id, props.owned, props.context],
  reset,
  { immediate: false }
)

function onError() {
  const next = nextImageSource(visual.value, currentSrc.value)
  if (next && next !== currentSrc.value) {
    currentSrc.value = next
    emit('sourcechange', next)
    return
  }
  currentSrc.value = ''
  if (!unavailableEmitted) {
    unavailableEmitted = true
    emit('unavailable', props.item && props.item.id)
  }
}
</script>

<style scoped>
.collection-object-image {
  display: block;
  width: 100%;
  height: 100%;
}
.collection-object-image__img {
  display: block;
  width: 100%;
  height: 100%;
}
/* Only for the large v1.1 card/detail treatment. Do not combine this with
   an additional parent opacity/grayscale filter on the same locked image. */
.is-locked-object {
  opacity: 0.52;
  filter: grayscale(0.85);
}
</style>
