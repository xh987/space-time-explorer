/**
 * 星芽旧件 · 面部程序化几何参数。
 *
 * 坐标与 legacy-design.js 一致：avatar-wrapper 局部坐标，脚底 y=0，面朝 +z。
 * 所有 root 都以瞳孔 (0, 3.10, 0) 为基准；子几何使用局部 x/y，z 由曲面函数
 * 按当前头模的正面剖面计算。position/rotation/scale 是 WearableRig 根节点变换。
 * dimensions 是主件的设计尺寸/世界高度；耳饰为单侧尺寸，不含左右合并后的包围盒，
 * 面具宽度不含固定带，depth 主要指板材厚度而非整组 z 跨度。
 *
 * hidesGlasses / hidesMouth 只给后续接入层提供语义，不在本模块中隐藏骨骼、
 * 嘴型节点或改写 resolveLook。面具与眼镜的互斥仍由现有目录/映射逻辑负责。
 */

const FACE_ORIGIN = [0, 3.1, 0]
const NO_EAR_CAVEAT = '基础模型没有独立耳骨/耳点；挂点是帽兜前外侧的静态近似，并非真实耳廓，需前视、45° 与侧视共同验收。'
const NO_JAW_CAVEAT = '基础模型没有下颌骨骼；曲面只贴合当前静态头模，不跟随嘴型或下颌运动。'
const MASK_CAVEAT = '开孔与曲面为静态近似；hidesGlasses/hidesMouth 仅为声明，实际卸镜、嘴部显隐及表情联动需接入层处理。'

function face(slot, extra = {}) {
  return {
    anchor: 'face',
    slot,
    visibility: 'head',
    position: [...FACE_ORIGIN],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    hidesMouth: false,
    hidesGlasses: false,
    ...extra
  }
}

export const FACE_DESIGNS = {
  'glass-sun': face('glasses', {
    color: '#252b3d',
    lensColor: '#17233d',
    lensOpacity: 0.88,
    highlightColor: '#a9bed4',
    centerX: 0.292,
    width: 0.286,
    height: 0.218,
    corner: 0.055,
    frame: 0.018,
    depth: 0.022,
    bridgeY: 0.035,
    templeX: 0.63,
    templeZ: 0.47,
    dimensions: { width: 1.28, height: 0.24, depth: 0.43, lensWidth: 0.286, lensHeight: 0.218 },
    caveat: '深色大框与反光为程序化材质；镜腿终止于帽兜前外侧近似挂点，侧视可能局部没入帽兜。'
  }),

  'ear-stud': face('ear', {
    color: '#d6ad5c',
    gemColor: '#fff0c4',
    earX: 0.6,
    earY: 0.07,
    earZ: 0.51,
    yaw: 0.28,
    tilt: 0.04,
    radius: 0.032,
    studRadius: 0.03,
    surfaceLift: 0.009,
    dimensions: { width: 0.08, height: 0.08, depth: 0.05, anchorX: 0.6, anchorWorldY: 3.17, anchorZ: 0.51 },
    caveat: NO_EAR_CAVEAT
  }),

  'ear-hoop': face('ear', {
    color: '#d6ad5c',
    gemColor: '#fff0c4',
    earX: 0.6,
    earY: 0.075,
    earZ: 0.51,
    yaw: 0.28,
    tilt: -0.03,
    radius: 0.058,
    tube: 0.009,
    earScale: 0.84,
    surfaceLift: 0.022,
    dimensions: { width: 0.11, height: 0.15, depth: 0.06, anchorX: 0.6, anchorWorldY: 3.175, anchorZ: 0.51 },
    caveat: NO_EAR_CAVEAT
  }),

  'ear-wing': face('ear', {
    color: '#d6ad5c',
    accent: '#f0cf7b',
    gemColor: '#d6ad5c',
    earX: 0.6,
    earY: -0.015,
    earZ: 0.51,
    yaw: 0.28,
    tilt: 0,
    featherLength: 0.16,
    featherWidth: 0.058,
    earScale: 0.84,
    surfaceLift: 0.022,
    dimensions: { width: 0.13, height: 0.23, depth: 0.06, anchorX: 0.6, anchorWorldY: 3.085, anchorZ: 0.51 },
    caveat: `${NO_EAR_CAVEAT} 羽片为左右镜像的硬质金属近似，不随头部次级运动摆动。`
  }),

  'ear-chain': face('ear', {
    color: '#d6ad5c',
    accent: '#f0cf7b',
    gemColor: '#fff0c4',
    earX: 0.6,
    earY: 0.105,
    earZ: 0.51,
    yaw: 0.28,
    tilt: 0,
    chainDrop: 0.105,
    pendantWidth: 0.07,
    pendantHeight: 0.055,
    pearlRadius: 0.024,
    surfaceLift: 0.018,
    dimensions: { width: 0.1, height: 0.23, depth: 0.06, anchorX: 0.6, anchorWorldY: 3.205, anchorZ: 0.51 },
    caveat: `${NO_EAR_CAVEAT} 耳线、三角坠与珍珠均为静态连接，不做链条物理摆动。`
  }),

  'ear-peak': face('ear', {
    color: '#d6ad5c',
    accent: '#f0cf7b',
    gemColor: '#fff0c4',
    earX: 0.6,
    earY: 0.01,
    earZ: 0.51,
    yaw: 0.28,
    tilt: 0,
    featherLength: 0.13,
    featherWidth: 0.048,
    chainDrop: 0.055,
    pearlRadius: 0.023,
    earScale: 0.9,
    surfaceLift: 0.022,
    dimensions: { width: 0.12, height: 0.24, depth: 0.06, anchorX: 0.6, anchorWorldY: 3.11, anchorZ: 0.51 },
    caveat: `${NO_EAR_CAVEAT} 登峰耳羽与垂珠为静态金属/珍珠组合，不包含成就解锁逻辑。`
  }),

  'ear-day300': face('ear', {
    color: '#d6ad5c',
    accent: '#f0cf7b',
    gemColor: '#fff0c4',
    earX: 0.6,
    earY: 0.105,
    earZ: 0.51,
    yaw: 0.28,
    tilt: 0,
    chainDrop: 0.09,
    ringRadius: 0.043,
    tube: 0.008,
    earScale: 0.84,
    surfaceLift: 0.022,
    dimensions: { width: 0.1, height: 0.23, depth: 0.06, anchorX: 0.6, anchorWorldY: 3.205, anchorZ: 0.51 },
    caveat: `${NO_EAR_CAVEAT} 三百日圆环与中心珠为纪念坠饰的程序化近似，不包含成就状态。`
  }),

  'beard-stache': face('beard', {
    color: '#5b3d2c',
    accent: '#8a6245',
    mustacheY: -0.285,
    mustacheWidth: 0.34,
    mustacheHeight: 0.095,
    thickness: 0.016,
    surfaceOffset: 0.038,
    mouthTreatment: 'clear',
    mouthClearanceY: 2.761,
    dimensions: { width: 0.68, height: 0.128, depth: 0.05, worldTopY: 2.883, worldBottomY: 2.761 },
    caveat: `${NO_JAW_CAVEAT} 小胡子整体位于张嘴表情上缘之上； clearance 按现有嘴型 y≈2.60–2.72 预留，仍需逐表情检查。`
  }),

  'beard-goatee': face('beard', {
    color: '#5b3d2c',
    accent: '#8a6245',
    mustacheY: -0.285,
    mustacheWidth: 0.34,
    mustacheHeight: 0.095,
    chinTopY: -0.58,
    chinBottomY: -0.77,
    chinWidth: 0.158,
    thickness: 0.016,
    surfaceOffset: 0.038,
    mouthTreatment: 'clear',
    mouthClearanceY: 2.58,
    dimensions: { width: 0.68, height: 0.56, depth: 0.06, worldTopY: 2.883, worldBottomY: 2.324 },
    caveat: `${NO_JAW_CAVEAT} 小胡子与下巴山羊胡分离，下巴片上缘位于张嘴表情下缘之下；大笑时仍需静态验收。`
  }),

  'beard-full': face('beard', {
    color: '#5b3d2c',
    accent: '#8a6245',
    outline: [
      [-0.47, -0.16], [-0.46, -0.30], [-0.39, -0.43], [-0.32, -0.56],
      [-0.22, -0.67], [-0.10, -0.73], [0, -0.755], [0.10, -0.73],
      [0.22, -0.67], [0.32, -0.56], [0.39, -0.43], [0.46, -0.30],
      [0.47, -0.16], [0.36, -0.215], [0.25, -0.27], [0.13, -0.285],
      [0, -0.255], [-0.13, -0.285], [-0.25, -0.27], [-0.36, -0.215]
    ],
    mouthX: 0,
    mouthY: -0.43,
    mouthRX: 0.145,
    mouthRY: 0.105,
    thickness: 0.018,
    surfaceOffset: 0.04,
    mouthTreatment: 'elliptical-opening',
    hidesMouth: false,
    dimensions: { width: 0.94, height: 0.606, depth: 0.07, worldTopY: 2.946, worldBottomY: 2.34, mouthOpening: [0.29, 0.21] },
    caveat: `${NO_JAW_CAVEAT} 嘴部为真实椭圆几何开孔而非黑色贴片；开孔按现有最大嘴型留量，表情超出该范围时可能露出胡须边缘。`
  }),

  'beard-long': face('beard', {
    color: '#5b3d2c',
    accent: '#8a6245',
    outline: [
      [-0.45, -0.17], [-0.44, -0.31], [-0.38, -0.45], [-0.33, -0.58],
      [-0.27, -0.72], [-0.20, -0.86], [-0.12, -0.99], [0, -1.10],
      [0.12, -0.99], [0.20, -0.86], [0.27, -0.72], [0.33, -0.58],
      [0.38, -0.45], [0.44, -0.31], [0.45, -0.17], [0.35, -0.22],
      [0.24, -0.275], [0.12, -0.29], [0, -0.26], [-0.12, -0.29],
      [-0.24, -0.275], [-0.35, -0.22]
    ],
    mouthX: 0,
    mouthY: -0.43,
    mouthRX: 0.142,
    mouthRY: 0.103,
    thickness: 0.018,
    surfaceOffset: 0.04,
    mouthTreatment: 'elliptical-opening',
    hidesMouth: false,
    dimensions: { width: 0.9, height: 0.942, depth: 0.08, worldTopY: 2.935, worldBottomY: 1.993, mouthOpening: [0.284, 0.206] },
    caveat: `${NO_JAW_CAVEAT} 长须比络腮胡更长、下摆更窄；head 特写可能裁掉 y≈2.0 的最长下摆，且下端接近衣领/上身，需 head/bust/full 三档检查构图与穿插。`
  }),

  'mask-eye': face('mask', {
    color: '#493a78',
    edgeColor: '#30284f',
    accent: '#7562a2',
    outline: [
      [-0.55, 0.015], [-0.47, 0.17], [-0.32, 0.225], [-0.17, 0.19],
      [-0.07, 0.12], [0, 0.105], [0.07, 0.12], [0.17, 0.19],
      [0.32, 0.225], [0.47, 0.17], [0.55, 0.015], [0.46, -0.12],
      [0.31, -0.16], [0.16, -0.115], [0.06, -0.065], [0, -0.055],
      [-0.06, -0.065], [-0.16, -0.115], [-0.31, -0.16], [-0.46, -0.12]
    ],
    eyeX: 0.285,
    eyeY: 0,
    eyeRX: 0.105,
    eyeRY: 0.073,
    thickness: 0.014,
    surfaceOffset: 0.05,
    hidesGlasses: true,
    dimensions: { width: 1.1, height: 0.39, depth: 0.08, eyeOpening: [0.21, 0.146] },
    caveat: `${MASK_CAVEAT} 窄款眼罩只覆盖眼周，不遮嘴；两侧固定带止于帽兜前外侧近似点。`
  }),

  'mask-butterfly': face('mask', {
    color: '#5a4386',
    edgeColor: '#34294f',
    accent: '#8b6fb2',
    gold: '#d6ad5c',
    outline: [
      [-0.08, 0.10], [-0.18, 0.16], [-0.32, 0.245], [-0.49, 0.285],
      [-0.56, 0.245], [-0.55, 0.08], [-0.51, -0.10], [-0.40, -0.205],
      [-0.27, -0.18], [-0.15, -0.105], [-0.06, -0.055], [0, -0.075],
      [0.06, -0.055], [0.15, -0.105], [0.27, -0.18], [0.40, -0.205],
      [0.51, -0.10], [0.55, 0.08], [0.56, 0.245], [0.49, 0.285],
      [0.32, 0.245], [0.18, 0.16], [0.08, 0.10], [0, 0.12]
    ],
    eyeX: 0.265,
    eyeY: -0.005,
    eyeRX: 0.094,
    eyeRY: 0.066,
    beadRadius: 0.043,
    thickness: 0.014,
    surfaceOffset: 0.05,
    hidesGlasses: true,
    dimensions: { width: 1.12, height: 0.49, depth: 0.09, eyeOpening: [0.188, 0.132] },
    caveat: `${MASK_CAVEAT} 蝶翼轮廓、翅脉与中央金珠为独立几何；翅脉避开真实眼孔，但侧视仍需检查与帽兜的穿插。`
  }),

  'mask-full': face('mask', {
    color: '#293653',
    edgeColor: '#1b2439',
    accent: '#8da0bd',
    centerY: -0.12,
    radiusX: 0.515,
    radiusY: 0.58,
    eyeX: 0.265,
    eyeY: 0,
    eyeRX: 0.102,
    eyeRY: 0.066,
    mouthY: -0.39,
    mouthWidth: 0.32,
    mouthHeight: 0.075,
    grilleBars: 4,
    thickness: 0.016,
    surfaceOffset: 0.05,
    hidesMouth: true,
    hidesGlasses: true,
    dimensions: { width: 1.03, height: 1.18, depth: 0.09, eyeOpening: [0.204, 0.132], mouthGrille: [0.32, 0.075] },
    caveat: `${MASK_CAVEAT} 深蓝全脸片覆盖至下巴，嘴部为横向格栅孔与四根竖栏；表情仍可能从孔中局部可见，因此按“遮住主要嘴部”声明 hidesMouth。`
  }),

  'mask-companion': face('mask', {
    color: '#3e315f',
    edgeColor: '#29223f',
    gold: '#e0b95f',
    starY: 0.39,
    starOuter: 0.088,
    starInner: 0.039,
    centerY: -0.12,
    radiusX: 0.515,
    radiusY: 0.58,
    eyeX: 0.265,
    eyeY: 0,
    eyeRX: 0.104,
    eyeRY: 0.068,
    dotRadius: 0.022,
    thickness: 0.016,
    surfaceOffset: 0.05,
    hidesMouth: true,
    hidesGlasses: true,
    dimensions: { width: 1.03, height: 1.20, depth: 0.09, eyeOpening: [0.208, 0.136], star: [0.176, 0.176] },
    caveat: `${MASK_CAVEAT} 同行面罩以紫色曲面、顶部金星和三点金饰还原旧标识；嘴部被实体面罩遮住，未做独立嘴孔。`
  })
}

export const FACE_3D_IDS = Object.keys(FACE_DESIGNS)
