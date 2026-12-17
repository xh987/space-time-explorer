/**
 * 星芽旧件 · 上衣 / 下衣 / 鞋靴 / 手饰的独立程序化设计表。
 * 坐标沿用 avatar-wrapper 局部空间：脚底 y=0，肩线约 y=2.70，面朝 +z。
 * position / rotation / scale 是 wear-<id> 根节点变换，其余字段是子构件尺寸。
 * 这些件不读取旧 PNG，也不依赖骨骼；腿脚与手腕均为静态站立近似。
 */

const STATIC_BODY_CAVEAT = 'GLB 为无骨骼单 Mesh；本件按静态站立姿态实测剖面与合理外推定位，不随四肢运动。'

export const BODY_DESIGNS = {
  'top-tee': {
    anchor: 'torso', slot: 'top', visibility: 'bust', color: '#3f9fd2',
    position: [0, 2.3, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    panelBottom: -0.43, panelTop: 0.38,
    halfWidthBottom: 0.36, halfWidthTop: 0.405,
    neckHalfWidth: 0.175, neckDepth: 0.115,
    panelCurvature: 0.48,
    frontProfile: [[-0.46, 0.61], [-0.15, 0.565], [0, 0.55], [0.10, 0.70], [0.28, 0.79], [0.40, 0.84]],
    collarRadius: 0.022, hemRadius: 0.014,
    sleeveStart: [0.62, 0.31, 0.20], sleeveEnd: [0.76, -0.02, 0.26],
    sleeveRadiusStart: 0.21, sleeveRadiusEnd: 0.18,
    sleeveDepthScale: 0.95, cuffLength: 0.075,
    caveat: `${STATIC_BODY_CAVEAT} 前胸薄壳与短袖按肩臂外侧固定，抬臂时袖口不会跟随。`
  },
  'top-tunic': {
    anchor: 'torso', slot: 'top', visibility: 'bust', color: '#49b88d',
    position: [0, 2.25, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    panelBottom: -0.72, panelTop: 0.40,
    halfWidthBottom: 0.43, halfWidthTop: 0.415,
    neckHalfWidth: 0.18, neckDepth: 0.105,
    panelCurvature: 0.46,
    frontProfile: [[-0.76, 0.62], [-0.45, 0.60], [-0.15, 0.565], [0, 0.55], [0.12, 0.71], [0.30, 0.80], [0.42, 0.85]],
    collarRadius: 0.024, hemRadius: 0.015,
    sleeveStart: [0.62, 0.32, 0.20], elbow: [0.70, -0.18, 0.16], sleeveEnd: [0.78, -0.66, 0.28],
    sleeveRadiusStart: 0.21, elbowRadius: 0.18, sleeveRadiusEnd: 0.15,
    sleeveDepthScale: 0.95, cuffLength: 0.09,
    centerSeamTop: 0.25, centerSeamBottom: -0.57, ventHeight: 0.16,
    caveat: `${STATIC_BODY_CAVEAT} 长衣摆与长袖为固定壳体；手肘和袖口只匹配当前下垂姿态。`
  },
  'bot-pants': {
    anchor: 'hips', slot: 'bottom', visibility: 'full', color: '#465e7d',
    position: [0, 1.36, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    centerX: 0.285, waistY: 0.08, waistWidth: 0.84, waistHeight: 0.19, waistDepth: 0.51,
    legTopY: 0.02, legBottomY: -1.24, legTopRadius: 0.265, legBottomRadius: 0.225,
    legDepthScale: 1.18, legZ: 0.025, cuffHeight: 0.075,
    caveat: `${STATIC_BODY_CAVEAT} 两条裤腿彼此独立，裤管中心固定在 x=±0.285；没有髋/膝弯曲。基础 GLB 的长衣摆可能遮住腰胯与大腿上段。`
  },
  'bot-skirt': {
    anchor: 'hips', slot: 'bottom', visibility: 'full', color: '#d75b8d',
    position: [0, 1.56, 0.04], rotation: [0, 0, 0], scale: [1, 1, 1],
    waistY: 0.08, hemY: -0.40,
    waistRadiusX: 0.42, waistRadiusZ: 0.70,
    hemRadiusX: 0.68, hemRadiusZ: 0.84,
    pleats: 12, pleatDepth: 0.032, waistbandHeight: 0.12, hemBandHeight: 0.065,
    caveat: `${STATIC_BODY_CAVEAT} 微喇裙摆和褶线为固定网格；裙下腿足仍保持站立姿态。基础 GLB 的长衣摆可能遮住裙腰。`
  },
  'bot-cargo': {
    anchor: 'hips', slot: 'bottom', visibility: 'full', color: '#77844e',
    position: [0, 1.36, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    centerX: 0.29, waistY: 0.08, waistWidth: 0.86, waistHeight: 0.20, waistDepth: 0.53,
    legTopY: 0.02, legBottomY: -1.24, legTopRadius: 0.275, legBottomRadius: 0.238,
    legDepthScale: 1.18, legZ: 0.025, cuffHeight: 0.085, pocketX: 0.245,
    pocketY: -0.36, pocketZ: 0.025, pocketWidth: 0.105, pocketHeight: 0.30, pocketDepth: 0.31,
    caveat: `${STATIC_BODY_CAVEAT} 侧袋固定在左右裤腿外侧，裤管不会随腿部运动；袋盖与扣具仅作外观。基础 GLB 的长衣摆可能遮住腰胯与部分侧袋。`
  },
  'shoe-sneaker': {
    anchor: 'feet', slot: 'shoes', visibility: 'full', color: '#f0efe7',
    position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    centerX: 0.32, footWidth: 0.45, footLength: 0.76, footCenterZ: 0.14,
    outsoleHeight: 0.07, midsoleHeight: 0.08, upperBottomY: 0.12, upperHeight: 0.22,
    collarY: 0.34, laceCount: 3,
    caveat: `${STATIC_BODY_CAVEAT} 左右鞋以 x=±0.32 镜像，鞋底最低 y=0；鞋帮不随脚踝活动。`
  },
  'shoe-boot': {
    anchor: 'feet', slot: 'shoes', visibility: 'full', color: '#684837',
    position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    centerX: 0.32, footWidth: 0.46, footLength: 0.77, footCenterZ: 0.14,
    outsoleHeight: 0.10, upperBottomY: 0.16, upperHeight: 0.25,
    shaftBottomY: 0.34, shaftTopY: 0.66, shaftRadius: 0.225,
    shaftZ: 0.02, shaftDepthScale: 1.08,
    caveat: `${STATIC_BODY_CAVEAT} 短靴筒顶约 y=0.66；左右镜像、鞋底接地，不随脚踝弯曲。`
  },
  'shoe-tall': {
    anchor: 'feet', slot: 'shoes', visibility: 'full', color: '#3f414d',
    position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    centerX: 0.32, footWidth: 0.47, footLength: 0.78, footCenterZ: 0.14,
    outsoleHeight: 0.105, upperBottomY: 0.16, upperHeight: 0.26,
    shaftBottomY: 0.35, shaftTopY: 1.10, shaftRadiusTop: 0.255, shaftRadiusBottom: 0.225,
    shaftZ: 0.02, shaftDepthScale: 1.08, strapYs: [0.82, 1.02],
    caveat: `${STATIC_BODY_CAVEAT} 长靴筒顶约 y=1.10；左右镜像、鞋底接地，膝部与脚踝均无变形。`
  },
  'glove-knit': {
    anchor: 'wrist', slot: 'gloves', visibility: 'full', color: '#df7b55',
    position: [0, 1.43, 0.43], rotation: [0, 0, 0], scale: [1, 1, 1],
    centerX: 0.60, handY: -0.02, handRadiusX: 0.16, handRadiusY: 0.205, handRadiusZ: 0.13,
    cuffY: 0.17, cuffWidth: 0.245, cuffHeight: 0.09, cuffDepth: 0.205,
    thumbX: 0.14, thumbY: 0.015,
    caveat: 'GLB 无手腕和手指骨骼；手部坐标参考 x≈±0.48–0.70、y≈1.35–1.56、z≈0.30–0.55 的静态末端，壳层略前移外扩。连指手套仅匹配该站立姿态，不跟随手势。'
  },
  'glove-bracelet': {
    anchor: 'wrist', slot: 'gloves', visibility: 'full', color: '#f0be4e',
    position: [0, 1.66, 0.16], rotation: [0, 0, 0], scale: [1, 1, 1],
    centerX: 0.63, ringRadius: 0.135, ringTube: 0.027,
    ringScaleX: 1.06, ringScaleY: 2.05, beadY: -0.145, beadZ: 0.29, beadRadius: 0.057,
    caveat: 'GLB 无手腕骨骼；腕环中心由静态前臂外推至 y≈1.66、x=±0.63，并放大前后半径、略向前移。浅蓝坠珠固定在环前，不参与手部动作。'
  }
}

export const BODY_3D_IDS = Object.keys(BODY_DESIGNS)
