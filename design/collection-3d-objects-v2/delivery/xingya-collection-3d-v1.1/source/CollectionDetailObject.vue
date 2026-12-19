<template>
  <div class="collection-detail-object">
    <CollectionObjectImage
      v-show="!liveReady"
      ref="imageRef"
      :item="item"
      :owned="owned"
      context="detail"
      :root="root"
      :legacy-failed="legacyFailed"
      :lazy-load="false"
      @unavailable="$emit('image-unavailable', $event)"
    />
    <div ref="slotRef" class="collection-live-slot" :class="{ 'is-ready': liveReady }" aria-hidden="true"></div>
  </div>
</template>

<script setup>
/**
 * H5 reference only. Requires a reviewed Three.js r128 dependency/global and
 * GLTFLoader. Keep :live3d="false" until beta.8 passes the platform probe.
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import CollectionObjectImage from './CollectionObjectImage.vue'
import { resolveCollectionObject } from './object-assets.mjs'
import { getSharedObjectViewer } from './h5-object-viewer.mjs'

const props = defineProps({
  item: { type: Object, default: null },
  owned: { type: Boolean, default: false },
  root: { type: String, default: '' },
  modelRoot: { type: String, default: '' },
  live3d: { type: Boolean, default: false },
  legacyFailed: { type: Boolean, default: false },
  allowAchievementLive: { type: Boolean, default: false },
  timeoutMs: { type: Number, default: 4000 }
})

const emit = defineEmits(['fallback', 'live', 'image-unavailable'])
const slotRef = ref(null)
const liveReady = ref(false)
let viewer = null
let disposed = false

async function activate() {
  liveReady.value = false
  const visual = resolveCollectionObject({
    item: props.item,
    owned: props.owned,
    context: 'detail',
    root: props.root,
    modelRoot: props.modelRoot,
    allowAchievementLive: props.allowAchievementLive,
    legacyFailed: props.legacyFailed
  })
  if (!props.live3d || !visual.liveEligible || !visual.glbUrl || !slotRef.value) return

  try {
    if (!viewer) {
      viewer = getSharedObjectViewer({ fetchTimeoutMs: props.timeoutMs })
    }
    viewer.onContextLost = () => {
      liveReady.value = false
      emit('fallback', 'context-lost')
    }
    viewer.onFallback = (reason) => {
      liveReady.value = false
      emit('fallback', reason || 'static-image')
    }
    const ok = await viewer.open({
      url: visual.glbUrl,
      container: slotRef.value,
      model: visual.model,
      timeoutMs: props.timeoutMs
    })
    if (disposed || !ok) {
      liveReady.value = false
      if (!disposed) emit('fallback', 'static-image')
      return
    }
    liveReady.value = true
    await nextTick()
    viewer.resize()
    viewer.draw()
    emit('live', visual.model)
  } catch (error) {
    liveReady.value = false
    emit('fallback', 'webgl-unavailable')
  }
}

function close() {
  if (viewer) viewer.close()
  liveReady.value = false
}

watch(
  () => [props.item && props.item.id, props.owned, props.live3d],
  async () => {
    close()
    await nextTick()
    if (!disposed) activate()
  },
  { flush: 'post' }
)

nextTick(activate)

onBeforeUnmount(() => {
  disposed = true
  close()
})

defineExpose({ close })
</script>

<style scoped>
.collection-detail-object {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 192rpx;
  min-height: 192rpx;
}
.collection-live-slot {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: none;
  pointer-events: none;
}
.collection-live-slot.is-ready {
  display: block;
}
.collection-detail-object :deep(.collection-object-image) {
  position: relative;
  z-index: 1;
}
.collection-live-slot :deep(canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
  pointer-events: none;
}
</style>
