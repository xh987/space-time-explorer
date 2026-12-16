/** 星芽 3D 取景与机位参数（由原型 src/v3/state.ts 转译）。 */

export const DEFAULT_XINGYA_OPTIONS = {
  mood: 'happy',
  outfit: 'history',
  view: 'full',
  angle: 'quarter',
  autoRotate: false
}

export const VIEW_FRAMING = {
  full: { targetY: 2.12, height: 4.85 },
  bust: { targetY: 2.98, height: 3.35 },
  head: { targetY: 3.34, height: 2.36 }
}

export function resolveViewHeight(view, aspect) {
  const base = VIEW_FRAMING[view].height
  const requiredWidth = { full: 3.25, bust: 2.4, head: 1.55 }
  // 仅在当前取景的肩发或披肩确实放不下时扩大垂直视野。
  return Math.max(base, requiredWidth[view] / Math.max(aspect, 0.2))
}

export function cameraDirection(angle) {
  const azimuth = {
    front: 0,
    quarter: 0.48,
    side: 1.12
  }
  const theta = azimuth[angle]
  return { x: Math.sin(theta), z: Math.cos(theta) }
}
