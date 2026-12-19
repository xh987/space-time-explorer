<template>
  <image
    v-if="currentSrc"
    class="collection-object-image"
    :class="{ 'is-locked-object': dimLocked && visual.kind === 'locked' }"
    :src="currentSrc"
    mode="aspectFit"
    :lazy-load="context === 'list' && lazyLoad"
    :draggable="false"
    @error="onError"
  />
</template>

<script setup>
import { computed, ref, watch } from 'vue'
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

const visual = computed(() => resolveCollectionObject({
  item: props.item,
  owned: props.owned,
  context: props.context,
  root: props.root,
  legacyFailed: props.legacyFailed
}))

const currentSrc = ref(visual.value.src)
let unavailableEmitted = false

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
/* Only for the large v1.1 card/detail treatment. Do not combine this with
   an additional parent opacity/grayscale filter on the same locked image. */
.is-locked-object {
  opacity: 0.52;
  filter: grayscale(0.85);
}
</style>
