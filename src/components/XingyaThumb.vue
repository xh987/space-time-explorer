<template>
  <view class="xt" :class="{ 'is-round': isRound }" :style="rootStyle">
    <view class="xt-frame" :class="{ round: isRound }" :style="frameStyle">
      <image v-if="imgSrc" class="xt-img" :src="imgSrc" mode="aspectFit" />
      <!-- 接当前 look 但快照还没生成：先给中性占位，避免显示成旧默认形象 -->
      <view v-else class="xt-ph">
        <view class="xt-ph-head"></view>
      </view>
    </view>
  </view>
</template>

<script setup>
/**
 * 星芽正面小图。
 * - 不传 layers：沿用 static/xingya-front-*.png 静帧（小程序与未接 3D 的位置）；
 * - 传 layers：走当前 look 的正面快照（v3/look-snapshot），换装后缓存按签名失效；
 *   快照未就绪时显示中性占位，不阻塞布局，也不回落到旧默认形象。
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { layersToLook } from '../v3/look-adapter.js'
import { lookItem } from '../v3/catalog.js'
import { peekLookSnapshot, subscribeLookSnapshot, warmLookSnapshot, lookSignature, lookSnapshotKey } from '../v3/look-snapshot.js'

const props = defineProps({
  w: { type: Number, default: 44 },
  h: { type: Number, default: 64 },
  view: { type: String, default: 'head' },
  // 与 PartnerAvatar 同口径：不传时，头肩小图自动圆形
  round: { type: Boolean, default: null },
  // 当前装扮：传入后才接 look 快照；不传保持 static 静帧
  layers: { type: Object, default: null },
  mood: { type: Number, default: 60 },
  theme: { type: String, default: 'history' },
  // 快照取景：quiz = 头顶到胯部（帽/镜/手持/徽章都在），留空按容器自动取
  framing: { type: String, default: '' }
})

const FULL_SRC = '/static/xingya-front-full.png'
const HEAD_SRC = '/static/xingya-front-head.png'
const FACE_SRC = '/static/xingya-front-face.png'
const H5 = process.env.UNI_PLATFORM === 'h5'

const isRound = computed(() => {
  if (props.round !== null) return props.round
  return props.view === 'head' && Math.min(props.w, props.h) <= 72
})
// 小程序 / 非 3D 回退：只戴单件头部商品（头饰/发夹/眼镜/耳饰/面饰）时优先用包内
// 36/48/64（含 2×）头像（基础角色+单件）；多件叠穿仍回退 static 静帧，避免拿单件合成图冒充整套形象。
const singleItemAvatarSrc = computed(() => {
  const layers = props.layers
  if (!layers || typeof layers !== 'object') return ''
  const active = Object.keys(layers).filter((key) => key !== 'hairColor' && layers[key])
  if (active.length !== 1 || !['headwear', 'hairClip', 'glasses', 'ear', 'mask'].includes(active[0])) return ''
  const item = lookItem(layers[active[0]])
  if (!item || !item.avatars) return ''
  const size = Math.min(props.w, props.h) || 0
  const bucket = size <= 36 ? 36 : size <= 48 ? 48 : 64
  const highDensity = typeof window !== 'undefined' && (Number(window.devicePixelRatio) || 1) >= 1.5
  const src = highDensity && item.avatars2x && item.avatars2x[bucket]
  return src || item.avatars[bucket] || ''
})
// 圆形档位用方形头肩图，避免非等比容器把脸拉成椭圆
const staticSrc = computed(() => {
  const avatar = singleItemAvatarSrc.value
  if (avatar) return avatar
  if (props.view === 'full') return FULL_SRC
  return isRound.value ? FACE_SRC : HEAD_SRC
})
// 快照取景：答题页小图用 quiz（含手持/徽章）；其余按圆形/短图/全身自动取
const snapView = computed(() => {
  if (props.framing === 'quiz' || props.framing === 'face' || props.framing === 'bust' || props.framing === 'full') return props.framing
  if (isRound.value) return 'face'
  return props.view === 'full' ? 'full' : 'bust'
})
const look = computed(() => (H5 && props.layers ? layersToLook(props.layers, props.mood, props.theme) : null))
const signature = computed(() => (look.value ? lookSignature(look.value) : ''))
const cacheKey = computed(() => (look.value ? lookSnapshotKey(look.value, snapView.value) : ''))
const snapshot = ref('')
let mounted = false
let unsubscribe = null

const sync = () => {
  if (!look.value) {
    snapshot.value = ''
    return
  }
  snapshot.value = peekLookSnapshot(look.value, snapView.value)
  if (!snapshot.value && mounted) warmLookSnapshot(look.value, [snapView.value])
}

watch([signature, snapView], sync, { immediate: true })

onMounted(() => {
  mounted = true
  sync()
  unsubscribe = subscribeLookSnapshot((key) => {
    if (!look.value) return
    if (key === cacheKey.value) sync()
  })
})

onUnmounted(() => {
  mounted = false
  if (unsubscribe) unsubscribe()
  unsubscribe = null
})

const imgSrc = computed(() => {
  if (look.value) return snapshot.value
  return staticSrc.value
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
.xt-ph {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-paper-2, rgba(35, 34, 31, 0.05));
}
.xt-ph-head {
  width: 54%;
  height: 0;
  padding-bottom: 54%;
  border-radius: 50%;
  background: var(--c-paper-3, rgba(35, 34, 31, 0.10));
  opacity: 0.7;
  animation: xt-breathe 1.4s ease-in-out infinite;
}
@keyframes xt-breathe {
  0%, 100% { opacity: 0.45; }
  50% { opacity: 0.75; }
}
@media (prefers-reduced-motion: reduce) {
  .xt-ph-head { animation: none; }
}
</style>
