<template>
  <view class="xt" :class="{ 'is-round': isRound }" :style="rootStyle">
    <view class="xt-frame" :class="{ round: isRound }" :style="frameStyle">
      <image class="xt-img" :src="src" mode="aspectFit" />
    </view>
  </view>
</template>

<script setup>
/**
 * 星芽正面 2D 缩略形象。
 * 素材由现有 P1 3D 模型正面静帧导出（static/xingya-front-*.png），
 * 不做 3D 旋转；容器宽高沿用各窗口原占位，不改变布局。
 */
import { computed } from 'vue'

const props = defineProps({
  w: { type: Number, default: 44 },
  h: { type: Number, default: 64 },
  view: { type: String, default: 'head' },
  // 与 PartnerAvatar 同口径：不传时，头肩小图自动圆形
  round: { type: Boolean, default: null }
})

const FULL_SRC = '/static/xingya-front-full.png'
const HEAD_SRC = '/static/xingya-front-head.png'
const FACE_SRC = '/static/xingya-front-face.png'

const isRound = computed(() => {
  if (props.round !== null) return props.round
  return props.view === 'head' && Math.min(props.w, props.h) <= 72
})
// 圆形档位用方形头肩图，避免非等比容器把脸拉成椭圆
const src = computed(() => {
  if (props.view === 'full') return FULL_SRC
  return isRound.value ? FACE_SRC : HEAD_SRC
})
const rootStyle = computed(() => ({ width: `${props.w}px`, height: `${props.h}px` }))
const diameter = computed(() => Math.min(props.w, props.h) || props.w)
const frameStyle = computed(() => (isRound.value ? { width: `${diameter.value}px`, height: `${diameter.value}px` } : null))
</script>

<style scoped>
.xt {
  position: relative;
  overflow: hidden;
  flex-shrink: 0;
  display: block;
}
.xt.is-round {
  overflow: visible;
  display: flex;
  align-items: center;
  justify-content: center;
}
.xt-frame {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.xt-frame.round {
  border-radius: 50%;
  background: var(--c-brand-soft);
}
.xt-img {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
