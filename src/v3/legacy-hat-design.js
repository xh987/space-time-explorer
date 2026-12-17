/**
 * 星芽旧件 A 档其余头饰 · 程序化低模参数。
 *
 * 坐标系与 legacy-design.js 一致：avatar-wrapper 局部坐标，脚底 y=0，面朝 +z。
 * 瞳孔约 y=3.10，眉线约 y=3.27，基础帽兜顶约 y=4.09，全身取景上限 y≈4.755。
 * position / rotation / scale 是 wear-<id> 根节点变换，其余尺寸均为根节点局部值。
 *
 * 基础 GLB 只有一个固定 Mesh：绿色帽兜、头发和身体不能分别隐藏或换色；
 * 嫩芽与帽绳也是独立的整组附件，本模块无权修改它们的可见性。因此：
 * - hidesSprout / hidesBaseHood 永远为 false，只是给后续接入层的声明；
 * - 封闭帽顶的 sproutHoleRadius 对应真实几何开孔，不代表已经解决出芽穿插；
 * - hat-hood / helm-knight 是外叠试验方案，正式回架仍需确认一体式帽兜如何处理。
 */

const HAT_COMMON = {
  anchor: 'crown',
  slot: 'headwear',
  visibility: 'head',
  rotation: [0, 0, 0],
  scale: [1, 1, 1],
  hidesSprout: false,
  hidesBaseHood: false,
  baseHoodHandling: 'single-fixed-mesh-cannot-hide-independently',
  status: 'fit-preview'
}

function hat(color, position, extra = {}) {
  return { ...HAT_COMMON, color, position: [...position], ...extra }
}

const SPROUT_CAVEAT = '嫩芽与帽绳未隐藏；本件只做静态前顶/额前避让，仍可能与叶片或帽绳穿插。'
const OPEN_CAVEAT = '开放式结构不覆盖头顶中心，但基础帽兜和嫩芽均不能独立隐藏；固定姿态，不跟随头部运动。'

export const HAT_DESIGNS = {
  'hat-beret': hat('#c85b58', [0, 4.0, 0.1], {
    bandColor: '#873b43',
    stemColor: '#71343b',
    radiusX: 0.68,
    radiusY: 0.23,
    radiusZ: 0.64,
    bandRadius: 0.63,
    bandTube: 0.035,
    bandY: -0.026,
    tiltZ: -0.08,
    sproutHoleRadius: 0.20,
    caveat: `红色扁圆贝雷帽与小帽茎；帽顶有真实出芽孔。${SPROUT_CAVEAT}`
  }),

  'hat-crown': hat('#e0b34f', [0, 3.98, 0.1], {
    metalColor: '#c38b36',
    gemColor: '#c85d55',
    bandRadius: 0.57,
    bandDepthScale: 0.96,
    bandHeight: 0.16,
    bandY: 0.025,
    arc: 1.08,
    centerHeight: 0.43,
    sideHeight: 0.32,
    pointZ: 0.52,
    caveat: `三尖金冠只沿帽兜前弧放置，开放式冠圈不压眉。${OPEN_CAVEAT}`
  }),

  'hat-phones': hat('#86c9e8', [0, 3.96, 0.04], {
    bandColor: '#35465e',
    cushionColor: '#263448',
    accentColor: '#d5f0f8',
    earX: 0.65,
    earY: 3.3,
    earZ: 0.25,
    cupX: 0.84,
    cupY: 3.32,
    cupZ: 0.34,
    cupWidth: 0.18,
    cupHeight: 0.38,
    cupDepth: 0.30,
    caveat: '耳罩挂点为 x≈±0.65、y≈3.30、z≈0.25；实测同高度帽兜外侧约 x=±0.9，故壳体中心外移到 x≈±0.84、z≈0.34，内侧仍可能嵌入帽兜。前顶头梁不跟随头部运动，嫩芽未隐藏。'
  }),

  'hat-hood': hat('#61788f', [0, 3.92, 0.02], {
    edgeColor: '#40566e',
    seamColor: '#8da2b4',
    ringCenterY: -0.38,
    ringRadiusX: 0.90,
    ringTopY: 0.45,
    ringBottomY: -0.94,
    ringSideZ: 0.48,
    ringTopZ: 0.70,
    ringBottomZ: 0.82,
    ringTube: 0.075,
    shellBackY: 3.56,
    shellBackZ: -0.88,
    shellBulge: 0.09,
    status: 'provisional',
    integrationDecision: 'pending-base-hood',
    caveat: '一体式大帽兜的外叠试验件：只做椭圆开口厚边、后壳和下颌两侧固定带，没有封住脸部的面板。绿色原帽兜不能独立隐藏或换色，仍可能从开口/边缘露出；嫩芽与帽绳也不能独立隐藏。是否以此外叠方案上架，或等基础帽兜拆分后替换，仍需待定。'
  }),

  'hat-beret2': hat('#29476f', [0, 4.0, 0.1], {
    bandColor: '#182b49',
    stemColor: '#14243d',
    plaidColor: '#91b8d2',
    plaidCrossColor: '#c1d6df',
    radiusX: 0.68,
    radiusY: 0.23,
    radiusZ: 0.64,
    bandRadius: 0.63,
    bandTube: 0.035,
    bandY: -0.026,
    tiltZ: 0.07,
    sproutHoleRadius: 0.20,
    caveat: `深蓝底加浅蓝交叉凸线格纹，帽顶有真实出芽孔。旧 PNG 本体偏锈红并有三道浅色装饰，与本次“深蓝格纹”要求不同，本模型以本次要求为准。${SPROUT_CAVEAT}`
  }),

  'headband-bunny': hat('#bd6251', [0, 3.94, 0.08], {
    earColor: '#f3ead8',
    innerEarColor: '#eab4bd',
    bandRadius: 0.035,
    earX: 0.23,
    earBaseY: 0.24,
    earZ: 0.54,
    earWidth: 0.20,
    earHeight: 0.37,
    caveat: `米色长兔耳与粉色内耳、陶红色发箍；耳朵位于前额上方，不是真实骨骼。${OPEN_CAVEAT}`
  }),

  'headset-cat': hat('#293b63', [0, 3.96, 0.06], {
    innerEarColor: '#e8aeba',
    cushionColor: '#1d2945',
    accentColor: '#6680ad',
    earBaseY: 0.25,
    earBaseZ: 0.50,
    earWidth: 0.27,
    earHeight: 0.29,
    earX: 0.65,
    earY: 3.30,
    earZ: 0.25,
    cupX: 0.79,
    cupY: 3.39,
    cupZ: 0.30,
    cupWidth: 0.19,
    cupHeight: 0.39,
    cupDepth: 0.29,
    caveat: `深蓝猫耳耳机，三角猫耳与粉色内耳独立成型；耳罩为帽兜前外侧近似挂点，可能局部嵌入，头梁和耳朵不随头部运动。${SPROUT_CAVEAT}`
  }),

  'helm-knight': hat('#93a4b8', [0, 3.84, 0.08], {
    bandColor: '#293b5c',
    silverColor: '#d4dde3',
    goldColor: '#d8af55',
    plumeColor: '#b95343',
    radiusX: 0.78,
    radiusY: 0.47,
    radiusZ: 0.74,
    domeCenterZ: 0.04,
    sproutHoleRadius: 0.18,
    status: 'provisional',
    integrationDecision: 'pending-base-hood',
    caveat: '灰蓝盔壳、深蓝额带、银条、金铆钉与红色盔缨；只覆盖头顶和两侧，不封脸、不压眼。盔顶有真实出芽孔，但嫩芽/帽绳仍可能与红缨或盔壳穿插。基础绿色一体式帽兜无法独立隐藏，护颊也可能陷入帽兜；本件是否正式回架应与 hat-hood 一起待定，或待帽兜可拆分后重做贴合。'
  })
}

export const HAT_3D_IDS = Object.keys(HAT_DESIGNS)
