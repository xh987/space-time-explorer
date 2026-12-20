/**
 * 收藏 3D 统一机位与共享灯光参数（纯 JS，无 three/DOM 依赖，便于单测）。
 * 设计约定（B01 及后续批次）：
 * - 透视 FOV 35，yaw -18°，pitch +11°，roll 0，模型旋转 [0,0,0]
 * - 每件使用自己的 target 与 distance（包围盒 8 角点拟合，最大投影 NDC <= 0.78）
 * - 方向定义：dir = (-sin(yaw)*cos(pitch), sin(pitch), cos(yaw)*cos(pitch))
 * - 视口非正方形时保持高度安全区并按实际 aspect 调整 fit distance，不把正方形海报直接拉伸
 */

export const DESIGN_CAMERA = Object.freeze({
  fov: 35,
  near: 0.05,
  far: 100,
  yawDegrees: -18,
  pitchDegrees: 11,
  rollDegrees: 0,
  target: Object.freeze([0, 0, 0]),
  distance: 6,
  aspect: 1
})

export const DESIGN_LIGHTING = Object.freeze({
  hemisphere: Object.freeze({ sky: 0xfff8e9, ground: 0x665d4f, intensity: 1.35 }),
  key: Object.freeze({ color: 0xfff0d2, intensity: 2.35, position: Object.freeze([-2.2, 6.5, 4.2]) }),
  fill: Object.freeze({ color: 0xdde9ff, intensity: 0.72, position: Object.freeze([4, 1.2, 3.5]) }),
  rim: Object.freeze({ color: 0xffffff, intensity: 1.05, position: Object.freeze([2.5, 3, -4]) }),
  toneMapping: 'ACESFilmic',
  exposure: 1.04
})

/**
 * 详情实时 3D 地面投影参数（参考 768 静态渲染的烘焙阴影：暖褐近黑、核心约 15–20% 透明度、柔和边缘）。
 * 主光（key）作为唯一投影光源，方向沿用 DESIGN_LIGHTING.key 的相对位置；地面接收 ShadowMaterial。
 */
export const DESIGN_SHADOW = Object.freeze({
  enabled: true,
  color: 0x3b2f22,
  opacity: 0.16,
  mapSize: 512,
  radius: 4,
  bias: -0.0005,
  boundsScale: 1.8,
  groundSpanScale: 8,
  groundOffsetScale: 0.002,
  farScale: 4
})

function finiteOr(value, fallback) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return fallback
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function vec3Or(value, fallback) {
  if (!Array.isArray(value) || value.length < 3) return [...fallback]
  const next = value.slice(0, 3).map((item) => Number(item))
  return next.every(Number.isFinite) ? next : [...fallback]
}

export function normalizeCamera(camera) {
  const raw = camera && typeof camera === 'object' ? camera : {}
  const near = Math.max(0.001, finiteOr(raw.near, DESIGN_CAMERA.near))
  const far = Math.max(near + 1, finiteOr(raw.far, DESIGN_CAMERA.far))
  return {
    fov: Math.max(1, finiteOr(raw.fov, DESIGN_CAMERA.fov)),
    near,
    far,
    yawDegrees: finiteOr(raw.yawDegrees, DESIGN_CAMERA.yawDegrees),
    pitchDegrees: finiteOr(raw.pitchDegrees, DESIGN_CAMERA.pitchDegrees),
    rollDegrees: finiteOr(raw.rollDegrees, DESIGN_CAMERA.rollDegrees),
    target: vec3Or(raw.target, DESIGN_CAMERA.target),
    distance: Math.max(0.001, finiteOr(raw.distance, DESIGN_CAMERA.distance))
  }
}

export function cameraDirection(yawDegrees, pitchDegrees) {
  const yaw = (finiteOr(yawDegrees, DESIGN_CAMERA.yawDegrees) * Math.PI) / 180
  const pitch = (finiteOr(pitchDegrees, DESIGN_CAMERA.pitchDegrees) * Math.PI) / 180
  const cosPitch = Math.cos(pitch)
  return [
    -Math.sin(yaw) * cosPitch,
    Math.sin(pitch),
    Math.cos(yaw) * cosPitch
  ]
}

/**
 * 计算相机位姿。aspect=1 时与设计 mapping 的 target/distance/position 完全一致；
 * 竖屏（aspect<1）按 1/aspect 增加距离以同时保住高度与宽度安全区（contain）。
 */
export function computeCameraPose(camera, aspect = 1) {
  const spec = normalizeCamera(camera)
  const safeAspect = Number.isFinite(Number(aspect)) && Number(aspect) > 0 ? Number(aspect) : 1
  const dir = cameraDirection(spec.yawDegrees, spec.pitchDegrees)
  const fit = safeAspect < 1 ? 1 / safeAspect : 1
  const distance = spec.distance * fit
  const [tx, ty, tz] = spec.target
  return {
    fov: spec.fov,
    near: spec.near,
    far: spec.far,
    aspect: safeAspect,
    target: [...spec.target],
    direction: dir,
    distance,
    position: [
      tx + dir[0] * distance,
      ty + dir[1] * distance,
      tz + dir[2] * distance
    ]
  }
}
