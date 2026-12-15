<template>
  <view ref="stageRef" class="cs">
    <!-- 拖拽位移在 drag 层，反应动画在 motion 层，互不覆盖 -->
    <view class="cs-drag" :style="dragStyle">
      <view ref="motionRef" class="cs-motion">
        <PartnerFigure
          :w="w"
          :h="h"
          :mood="mood"
          :express="express"
          :theme="theme"
          :breathe="motionOn"
        />
      </view>
    </view>

    <!-- 触感反馈：触点光环 + 飘字，最多同时 3 个 -->
    <view
      v-for="fx in fxList"
      :key="fx.id"
      class="cs-fx"
      :style="{ left: fx.x + 'px', top: fx.y + 'px' }"
    >
      <view v-if="fx.type === 'ring'" class="cs-ring"></view>
      <text v-if="fx.text" class="cs-float">{{ fx.text }}</text>
    </view>
  </view>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import PartnerFigure from './PartnerFigure.vue'

const props = defineProps({
  w: { type: Number, default: 327 },
  h: { type: Number, default: 327 },
  view: { type: String, default: 'full' },
  mood: { type: Number, default: 60 },
  layers: { type: Object, default: null },
  express: { type: String, default: '' },
  theme: { type: String, default: 'school' }
})

const reduceMotion = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false
const motionOn = !reduceMotion
const STORAGE_KEY = 'ste-partner-2p5d'

const stageRef = ref(null)
const motionRef = ref(null)
const getEl = (r) => (r && (r.$el || r)) || null

// 视差 / 视线都是归一化 [-1,1]
const tilt = ref({ x: 0, y: 0 })
const gaze = ref({ x: 0, y: 0 })
const parallaxOn = ref(true)
try {
  if (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '0') parallaxOn.value = false
} catch (e) { /* ignore */ }
if (reduceMotion) parallaxOn.value = false

const toggleParallax = () => {
  parallaxOn.value = !parallaxOn.value
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, parallaxOn.value ? '1' : '0')
  } catch (e) { /* ignore */ }
  if (!parallaxOn.value) {
    tilt.value = { x: 0, y: 0 }
    gaze.value = { x: 0, y: 0 }
  }
}

// ---- 手势 ----
let pressed = false
let startX = 0
let startY = 0
let startAt = 0
let moved = false
let longFired = false
let longTimer = null
let lastPointerAt = 0
const dragging = ref(false)
const dragX = ref(0)
const dragY = ref(0)
const dragRot = ref(0)
const state = ref('idle')

const dragStyle = computed(() => {
  if (dragging.value) {
    return {
      transform: `translate3d(${dragX.value}px, ${dragY.value}px, 0) rotate(${dragRot.value}deg)`,
      transition: 'none'
    }
  }
  return {
    transform: 'translate3d(0, 0, 0) rotate(0deg)',
    transition: 'transform 0.42s cubic-bezier(0.22, 1.2, 0.36, 1)'
  }
})

const pointFromClient = (clientX, clientY) => {
  const el = getEl(stageRef.value)
  if (el && el.getBoundingClientRect && Number.isFinite(clientX)) {
    const r = el.getBoundingClientRect()
    return { x: clientX - r.left, y: clientY - r.top }
  }
  return { x: clientX || 0, y: clientY || 0 }
}
let lastPoint = { x: 0, y: 0 }
const clamp = (v) => Math.max(-1, Math.min(1, Number(v) || 0))
const updateFromPoint = (p) => {
  const el = getEl(stageRef.value)
  if (!el || !el.getBoundingClientRect) return
  const r = el.getBoundingClientRect()
  if (!r.width || !r.height) return
  const nx = clamp((p.x - r.width / 2) / (r.width / 2))
  const ny = clamp((p.y - r.height / 2) / (r.height / 2))
  if (parallaxOn.value) {
    tilt.value = { x: nx, y: ny }
    gaze.value = { x: nx, y: ny }
  }
}

// ---- 设备倾斜（可选，拿不到就靠指针 / 静止）----
let orientationBound = false
let orientationAsked = false
const onOrientation = (e) => {
  if (!parallaxOn.value || pressed) return
  if (Date.now() - lastPointerAt < 1200) return
  const gx = clamp((e.gamma || 0) / 25)
  const gy = clamp(((e.beta || 0) - 45) / 30)
  tilt.value = { x: gx, y: gy }
  gaze.value = { x: gx * 0.7, y: gy * 0.7 }
}
const enableOrientation = () => {
  if (orientationBound || typeof window === 'undefined' || !window.DeviceOrientationEvent) return
  window.addEventListener('deviceorientation', onOrientation)
  orientationBound = true
}
const requestTiltPermission = () => {
  if (orientationAsked || typeof window === 'undefined' || !window.DeviceOrientationEvent) return
  orientationAsked = true
  const D = window.DeviceOrientationEvent
  if (typeof D.requestPermission === 'function') {
    D.requestPermission().then((res) => { if (res === 'granted') enableOrientation() }).catch(() => {})
  } else {
    enableOrientation()
  }
}

// ---- 状态机 / 反应动画 ----
const DURATION = { tap: 420, hug: 760, release: 520, look: 1800, nod: 1200, stretch: 1500, hum: 1600 }
const KEYFRAMES = {
  tap: [
    { transform: 'translateY(0) scale(1)' },
    { transform: 'translateY(-5%) scale(1.06)' },
    { transform: 'translateY(0) scale(0.98)' },
    { transform: 'translateY(0) scale(1)' }
  ],
  hug: [
    { transform: 'scale(1) rotate(0deg)' },
    { transform: 'scale(0.96) rotate(-2deg)' },
    { transform: 'scale(1.04) rotate(2deg)' },
    { transform: 'scale(1) rotate(0deg)' }
  ],
  release: [
    { transform: 'scale(1)' },
    { transform: 'scale(1.06) translateY(-3%)' },
    { transform: 'scale(0.98)' },
    { transform: 'scale(1)' }
  ],
  look: [
    { transform: 'rotate(0deg) translateX(0)' },
    { transform: 'rotate(-4deg) translateX(-2%)' },
    { transform: 'rotate(4deg) translateX(2%)' },
    { transform: 'rotate(0deg) translateX(0)' }
  ],
  nod: [
    { transform: 'translateY(0)' },
    { transform: 'translateY(3%)' },
    { transform: 'translateY(0)' }
  ],
  stretch: [
    { transform: 'scaleY(1)' },
    { transform: 'scaleY(1.05) translateY(-1%)' },
    { transform: 'scaleY(1)' }
  ],
  hum: [
    { transform: 'rotate(0deg) scale(1)' },
    { transform: 'rotate(-2deg) scale(1.02)' },
    { transform: 'rotate(2deg) scale(1.02)' },
    { transform: 'rotate(0deg) scale(1)' }
  ]
}
let currentAnim = null
let stateTimer = null
let idleTimer = null
let idleActionTimer = null
let gazeTimer = null
const idleActions = ['look', 'nod', 'stretch', 'hum']

const clearIdle = () => {
  if (idleTimer) clearTimeout(idleTimer)
  if (idleActionTimer) clearTimeout(idleActionTimer)
  if (gazeTimer) clearTimeout(gazeTimer)
  idleTimer = null
  idleActionTimer = null
  gazeTimer = null
}
const scheduleIdle = () => {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = setTimeout(() => {
    idleTimer = null
    if (pressed || state.value !== 'idle') return scheduleIdle()
    runIdleAction()
    scheduleGazeDrift()
  }, 3200)
}
const runIdleAction = () => {
  if (idleActionTimer) clearTimeout(idleActionTimer)
  const run = () => {
    if (pressed || state.value !== 'idle' || reduceMotion) return
    const type = idleActions[Math.floor(Math.random() * idleActions.length)]
    trigger(type)
    idleActionTimer = setTimeout(run, 8000 + Math.random() * 4000)
  }
  idleActionTimer = setTimeout(run, 1600 + Math.random() * 2400)
}
const scheduleGazeDrift = () => {
  if (gazeTimer) clearTimeout(gazeTimer)
  gazeTimer = setTimeout(() => {
    if (!pressed && state.value === 'idle' && parallaxOn.value) {
      const gx = (Math.random() * 2 - 1) * 0.6
      const gy = (Math.random() * 2 - 1) * 0.5
      gaze.value = { x: gx, y: gy }
      tilt.value = { x: gx * 0.5, y: gy * 0.5 }
    }
    scheduleGazeDrift()
  }, 4200 + Math.random() * 3200)
}

const trigger = (type) => {
  if (!DURATION[type]) return
  state.value = type
  if (stateTimer) {
    clearTimeout(stateTimer)
    stateTimer = null
  }
  const el = getEl(motionRef.value)
  if (el && typeof el.animate === 'function' && motionOn) {
    if (currentAnim) {
      try { currentAnim.cancel() } catch (e) { /* ignore */ }
    }
    try {
      currentAnim = el.animate(KEYFRAMES[type], {
        duration: DURATION[type],
        easing: 'ease-in-out',
        fill: 'none'
      })
      currentAnim.onfinish = () => {
        if (state.value === type) {
          state.value = 'idle'
          scheduleIdle()
        }
      }
    } catch (e) {
      currentAnim = null
    }
  }
  if (!currentAnim) {
    stateTimer = setTimeout(() => {
      stateTimer = null
      if (state.value === type) {
        state.value = 'idle'
        scheduleIdle()
      }
    }, DURATION[type])
  }
}

// ---- 触点反馈 ----
const fxList = ref([])
let fxSeq = 0
const tapTexts = ['在呢~', '嘿嘿', '痒~', '陪你学']
let tapIndex = 0
const addFx = (type, x, y, text = '') => {
  const id = ++fxSeq
  fxList.value.push({ id, type, x, y, text })
  if (fxList.value.length > 3) fxList.value.shift()
  setTimeout(() => {
    fxList.value = fxList.value.filter((f) => f.id !== id)
  }, type === 'ring' ? 680 : 980)
}

const handleDown = (clientX, clientY) => {
  requestTiltPermission()
  const p = pointFromClient(clientX, clientY)
  lastPoint = p
  pressed = true
  startX = p.x
  startY = p.y
  startAt = Date.now()
  moved = false
  longFired = false
  lastPointerAt = Date.now()
  clearIdle()
  if (longTimer) clearTimeout(longTimer)
  longTimer = setTimeout(() => {
    longTimer = null
    if (!pressed || moved) return
    longFired = true
    trigger('hug')
    addFx('ring', lastPoint.x, lastPoint.y)
    addFx('float', lastPoint.x, lastPoint.y, '抱抱~')
  }, 520)
}
const handleMove = (clientX, clientY) => {
  const p = pointFromClient(clientX, clientY)
  lastPoint = p
  lastPointerAt = Date.now()
  if (!pressed) {
    updateFromPoint(p)
    return
  }
  const dx = p.x - startX
  const dy = p.y - startY
  if (!moved && Math.hypot(dx, dy) > 8) {
    moved = true
    if (longTimer) {
      clearTimeout(longTimer)
      longTimer = null
    }
    if (state.value === 'hug' && currentAnim) {
      try { currentAnim.cancel() } catch (err) { /* ignore */ }
      currentAnim = null
    }
    dragging.value = true
    state.value = 'drag'
  }
  if (dragging.value) {
    const max = 42
    dragX.value = Math.max(-max, Math.min(max, dx))
    dragY.value = Math.max(-max, Math.min(max, dy))
    dragRot.value = Math.max(-8, Math.min(8, dx / 8))
  }
}
const handleUp = (clientX, clientY) => {
  if (!pressed) return
  pressed = false
  if (longTimer) {
    clearTimeout(longTimer)
    longTimer = null
  }
  const p = Number.isFinite(clientX) ? pointFromClient(clientX, clientY) : lastPoint
  const held = Date.now() - startAt
  if (longFired) {
    // 长按已经触发过拥抱，抬手不再叠加点击
  } else if (dragging.value) {
    const dist = Math.hypot(dragX.value, dragY.value)
    dragging.value = false
    dragX.value = 0
    dragY.value = 0
    dragRot.value = 0
    if (dist > 30) {
      trigger('release')
      addFx('float', p.x, p.y, '哇~')
    } else {
      state.value = 'idle'
    }
  } else if (held < 520 && !moved) {
    trigger('tap')
    addFx('ring', p.x, p.y)
    addFx('float', p.x, p.y, tapTexts[tapIndex++ % tapTexts.length])
  }
  longFired = false
  moved = false
  scheduleIdle()
}
const handleLeave = () => {
  if (pressed) {
    handleUp()
    return
  }
  if (parallaxOn.value) {
    tilt.value = { x: 0, y: 0 }
    gaze.value = { x: 0, y: 0 }
  }
}

// uni 的 <view> 只稳定转发 click；指针事件直接挂到真实 DOM 上，触屏/鼠标都走 pointer 系列
const onNativeDown = (e) => {
  const t = e.target
  if (t && t.closest && t.closest('.cs-toggle')) return
  if (e.button !== undefined && e.button !== 0) return
  handleDown(e.clientX, e.clientY)
}
const onNativeMove = (e) => {
  handleMove(e.clientX, e.clientY)
}
const onNativeUp = (e) => {
  handleUp(e.clientX, e.clientY)
}
const onNativeLeave = () => {
  handleLeave()
}
const bindNative = () => {
  const el = getEl(stageRef.value)
  if (!el || !el.addEventListener) return
  el.addEventListener('pointerdown', onNativeDown)
  el.addEventListener('pointermove', onNativeMove)
  el.addEventListener('pointerup', onNativeUp)
  el.addEventListener('pointercancel', onNativeUp)
  el.addEventListener('pointerleave', onNativeLeave)
}
const unbindNative = () => {
  const el = getEl(stageRef.value)
  if (!el || !el.removeEventListener) return
  el.removeEventListener('pointerdown', onNativeDown)
  el.removeEventListener('pointermove', onNativeMove)
  el.removeEventListener('pointerup', onNativeUp)
  el.removeEventListener('pointercancel', onNativeUp)
  el.removeEventListener('pointerleave', onNativeLeave)
}

onMounted(() => {
  bindNative()
  scheduleIdle()
  if (typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__CS__ = {
      get state() { return state.value },
      get parallaxOn() { return parallaxOn.value },
      get tilt() { return { ...tilt.value } },
      get gaze() { return { ...gaze.value } },
      get dragging() { return dragging.value },
      get fxCount() { return fxList.value.length }
    }
  }
})
onUnmounted(() => {
  unbindNative()
  clearIdle()
  if (longTimer) clearTimeout(longTimer)
  if (stateTimer) clearTimeout(stateTimer)
  if (currentAnim) {
    try { currentAnim.cancel() } catch (e) { /* ignore */ }
  }
  if (orientationBound && typeof window !== 'undefined') {
    window.removeEventListener('deviceorientation', onOrientation)
  }
  if (typeof window !== 'undefined' && window.__CS__) delete window.__CS__
})
</script>

<style scoped>
.cs {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.cs-drag,
.cs-motion {
  display: flex;
  align-items: center;
  justify-content: center;
  will-change: transform;
}
.cs-fx {
  position: absolute;
  pointer-events: none;
  transform: translate(-50%, -50%);
  z-index: 2;
}
.cs-ring {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid rgba(125, 92, 255, 0.7);
  animation: cs-ring 0.65s ease-out forwards;
}
.cs-float {
  position: absolute;
  left: 0;
  top: 0;
  transform: translate(-50%, -50%);
  white-space: nowrap;
  font-size: 14px;
  font-weight: 600;
  color: #6d4bd8;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.9);
  animation: cs-float 0.9s ease-out forwards;
}
.cs-toggle {
  position: absolute;
  right: 8px;
  top: 8px;
  z-index: 3;
  font-size: 11px;
  line-height: 1;
  padding: 5px 8px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.28);
  color: #fff;
  pointer-events: auto;
}
.cs-toggle.off {
  background: rgba(0, 0, 0, 0.14);
  color: rgba(255, 255, 255, 0.72);
}
@keyframes cs-ring {
  0% {
    opacity: 0.9;
    transform: scale(0.5);
  }
  100% {
    opacity: 0;
    transform: scale(3.2);
  }
}
@keyframes cs-float {
  0% {
    opacity: 0;
    transform: translate(-50%, -40%) scale(0.8);
  }
  30% {
    opacity: 1;
    transform: translate(-50%, -80%) scale(1.05);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -160%) scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .cs-ring,
  .cs-float {
    animation: none;
    opacity: 1;
  }
}
</style>
