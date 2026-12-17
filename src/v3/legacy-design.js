/**
 * 旧件回架 · 设计参数唯一来源。
 * 坐标系：avatar-wrapper 局部坐标，脚底 y=0，角色面朝 +z。
 * position/rotation/scale 是 WearableRig 根节点的最终变换；其余字段是子构件尺寸。
 * 单位与星芽基础模型一致；瞳孔 y=3.10，肩线 y≈2.70，帽兜顶 y≈4.09。
 */

const face = (position, extra = {}) => ({
  anchor: 'face', slot: 'glasses', visibility: 'head',
  position, rotation: [0, 0, 0], scale: [1, 1, 1], ...extra
})

export const LEGACY_DESIGNS = {
  'glass-round': face([0, 3.1, 0], {
    color: '#3f3935', lensColor: '#b9e2ec', lensOpacity: 0.34,
    centerX: 0.285, radius: 0.151, tube: 0.012, z: 0.858,
    bridgeY: 0.026, templeEndZ: 0.02
  }),
  'glass-square': face([0, 3.1, 0], {
    color: '#403b38', lensColor: '#b9e2ec', lensOpacity: 0.32,
    centerX: 0.285, width: 0.242, height: 0.184, corner: 0.035,
    frame: 0.014, depth: 0.022, z: 0.862,
    bridgeY: 0.025, templeEndZ: 0.02
  }),
  'back-pack': {
    anchor: 'back', slot: 'back', visibility: 'full', color: '#9a683d',
    position: [0, 2.29, -0.70], rotation: [0, 0, 0], scale: [1, 1, 1],
    width: 0.66, height: 0.62, depth: 0.30,
    topY: 2.60, bottomY: 1.98, rearZ: -0.94,
    strapRadius: 0.026, shoulderX: 0.39, shoulderY: 2.69
  },
  'hat-cap': {
    anchor: 'crown', slot: 'headwear', visibility: 'head', color: '#6389b5',
    position: [0, 3.94, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    crownRadius: 0.66, crownDepth: 0.77, crownHeight: 0.30, bandHeight: 0.16,
    brimLength: 0.31, brimWidth: 0.80, brimZ: 0.62, brimY: -0.078, brimDrop: 0.055,
    sproutHoleRadius: 0.19
  },
  'hat-graduate': {
    anchor: 'crown', slot: 'headwear', visibility: 'head', color: '#293858',
    position: [0, 3.95, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    capRadius: 0.62, capDepth: 0.72, capHeight: 0.28,
    boardSize: 0.88, boardThickness: 0.055, boardY: 0.29, boardZ: -0.04,
    boardTiltX: -0.035, tasselX: 0.34, tasselZ: 0.25,
    sproutHoleRadius: 0.18, sproutHoleZ: -0.04
  }
}

export const LEGACY_3D_IDS = Object.keys(LEGACY_DESIGNS)

export function legacyFit(id) {
  return LEGACY_DESIGNS[id] || null
}
