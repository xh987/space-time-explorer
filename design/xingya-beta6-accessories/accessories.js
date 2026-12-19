/**
 * beta.6 六件配饰小样，仅用于设计评审，未注册进正式商品/支付系统。
 * 坐标：v1 normalized avatar root，脚底 y=0，瞳孔约 3.10，面朝 +Z。
 */
import * as THREE from 'three'

export const ACCESSORY_DRAFTS = Object.freeze([
  {
    id: 'b6-hat-antenna', name: '灵感双星天线帽', slot: 'headwear', anchor: 'hat',
    price: 220, acquisition: '金币购买', rarity: '清新', batch: 1,
    hook: '头顶双星 + 加粗弹簧天线，48px 仍有双轮廓',
    rootPosition: [0, 3.90, 0.02], rootRotation: [0, 0, 0], rootScale: [1, 1, 1],
    camera: 'head', recommended: '已确认保留；天线加粗、右星外移'
  },
  {
    id: 'b6-hat-perfect-orbit', name: '全对星环', slot: 'headwear', anchor: 'hat',
    price: 0, acquisition: '建议：连续 3 次答题全对成就', rarity: '成就', batch: 1,
    hook: '单侧大金星 + 加粗星环，区别于旧王冠和学士帽',
    rootPosition: [0, 3.90, 0.00], rootRotation: [0, 0, 0], rootScale: [1, 1, 1],
    camera: 'head', recommended: '已确认保留；星环弧加粗'
  },
  {
    id: 'b6-glass-bolt', name: '闪电圆框镜', slot: 'glasses', anchor: 'face',
    price: 180, acquisition: '金币购买', rarity: '活力', batch: 1,
    hook: '粗圆框 + 单侧黄色闪电，强化答题反馈',
    rootPosition: [0, 3.10, 0.78], rootRotation: [0, 0, 0], rootScale: [1, 1, 1],
    camera: 'head', recommended: '已确认保留；造型不变'
  },
  {
    id: 'b6-mask-lucky-star', name: '幸运星面颊贴', slot: 'mask', anchor: 'face',
    price: 120, acquisition: '金币购买', rarity: '轻量', batch: 1,
    hook: '眼下大星贴，不遮瞳孔；建议与眼镜互斥',
    rootPosition: [0.455, 2.925, 0.735], rootRotation: [0, 0.43, -0.10], rootScale: [0.82, 0.82, 0.82],
    camera: 'head', recommended: '已确认保留；造型不变'
  },
  {
    id: 'b6-badge-perfect-star', name: '全对勾星奖章', slot: 'badge', anchor: 'chest',
    price: 0, acquisition: '建议：任一章节首次全对', rarity: '成就', batch: 1,
    hook: '大金星 + 立体对勾 + 双色绶带，胸像清楚',
    rootPosition: [0.18, 2.24, 0.665], rootRotation: [0, -0.06, 0], rootScale: [0.92, 0.92, 0.92],
    camera: 'bust', recommended: '已确认保留；按上衣使用 outfitZ',
    outfitZ: {
      clean: 0.665, 'history-robe': 0.690, 'geography-jacket': 0.705,
      'morality-vest': 0.650, 'biology-coat': 0.680, 'chemistry-robe': 0.700,
      'top-robe': 0.705, 'top-jacket': 0.710
    }
  },
  {
    id: 'b6-tool-pencil', name: '满分铅笔', slot: 'tool', anchor: 'handR',
    anchorNote: 'Existing v1 legacy tools visually use +X in avatar root space. Do not apply the v2 handR local transform or mirror this value.',
    price: 120, acquisition: '金币购买', rarity: '日常', batch: 1,
    hook: '加粗六角笔杆 + 粉色橡皮，握持/口袋两种固定位',
    rootPosition: [0.32, 1.88, 0.675], rootRotation: [0.04, 0, -0.10], rootScale: [0.62, 0.62, 0.62],
    camera: 'full', recommended: '已确认保留；默认口袋位，握持位见 variants.grip',
    variants: {
      pocket: { position: [0.32, 1.88, 0.675], rotation: [0.04, 0, -0.10], scale: [0.62, 0.62, 0.62] },
      grip: { position: [0.66, 1.53, 0.610], rotation: [0.08, 0, -0.28], scale: [0.70, 0.70, 0.70] }
    }
  },
  {
    id: 'b6-hat-open-book', name: '翻开答案书', slot: 'headwear', anchor: 'hat',
    price: 220, acquisition: '金币购买', rarity: '清新', batch: 2,
    hook: '头顶一本摊开的书，奶白书页 + 青绿封面，远看也是清楚的 V 形剪影',
    rootPosition: [0, 4.04, 0.34], rootRotation: [0, 0, 0], rootScale: [0.82, 0.82, 0.82],
    camera: 'head', recommended: '第二批优先；与学士帽的方板轮廓区分'
  },
  {
    id: 'b6-hat-planet-phone', name: '星球通讯耳机', slot: 'headwear', anchor: 'hat',
    price: 240, acquisition: '金币购买', rarity: '探索', batch: 2,
    hook: '一侧土星环、一侧金星，宽大耳罩和头顶弧梁形成双侧轮廓',
    rootPosition: [0, 3.88, 0.00], rootRotation: [0, 0, 0], rootScale: [1, 1, 1],
    camera: 'head', recommended: '第二批优先；星球环是主识别物'
  },
  {
    id: 'b6-glass-heart', name: '心动爱心镜', slot: 'glasses', anchor: 'face',
    price: 180, acquisition: '金币购买', rarity: '活力', batch: 2,
    hook: '两枚珊瑚红爱心粗框，48px 不依赖细节也能辨认',
    rootPosition: [0, 3.10, 0.79], rootRotation: [0, 0, 0], rootScale: [0.92, 0.92, 0.92],
    camera: 'head', recommended: '第二批优先；与圆框/方框/护目镜拉开剪影'
  },
  {
    id: 'b6-glass-check-visor', name: '全对一体护目镜', slot: 'glasses', anchor: 'face',
    price: 200, acquisition: '金币购买；答题全对礼包推荐位', rarity: '活力', batch: 2,
    hook: '一体式青绿挡风镜片 + 右侧奶白大对勾，答题反馈直接',
    rootPosition: [0, 3.08, 0.86], rootRotation: [0, 0, 0], rootScale: [1, 1, 1],
    camera: 'head', recommended: '第二批优先；与闪电圆框互补'
  },
  {
    id: 'b6-mask-check-blush', name: '对勾腮红', slot: 'mask', anchor: 'face',
    price: 120, acquisition: '金币购买', rarity: '轻量', batch: 2,
    hook: '双侧珊瑚腮红 + 奶白小对勾，不遮瞳孔且左右都有识别点',
    rootPosition: [0, 2.700, 0.755], rootRotation: [0, 0, 0], rootScale: [0.92, 0.92, 0.92],
    camera: 'head', recommended: '第二批低价引流；与眼镜互斥'
  },
  {
    id: 'b6-mask-rainbow', name: '彩虹好运面绘', slot: 'mask', anchor: 'face',
    price: 120, acquisition: '金币购买', rarity: '清新', batch: 2,
    hook: '双侧三道彩虹弧，色彩面积大于单颗星贴，48px 更活泼',
    rootPosition: [0, 2.700, 0.755], rootRotation: [0, 0, 0], rootScale: [0.90, 0.90, 0.90],
    camera: 'head', recommended: '第二批低价引流；与眼镜互斥'
  }
])

export const DRAFT_MAP = new Map(ACCESSORY_DRAFTS.map((item) => [item.id, item]))

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.04, ...options })
}

function mesh(group, name, geometry, mat, position = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, mat)
  object.name = name
  object.position.set(...position)
  object.castShadow = true
  object.receiveShadow = true
  group.add(object)
  return object
}

function sphere(group, name, position, scale, mat) {
  const object = mesh(group, name, new THREE.SphereGeometry(1, 20, 14), mat, position)
  object.scale.set(...scale)
  return object
}

function box(group, name, position, size, mat) {
  return mesh(group, name, new THREE.BoxGeometry(...size), mat, position)
}

function cylinder(group, name, position, radiusTop, radiusBottom, height, mat, segments = 24) {
  return mesh(group, name, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), mat, position)
}

function tube(group, name, points, radius, mat, segments = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return mesh(group, name, new THREE.TubeGeometry(curve, segments, radius, 7, false), mat)
}

function checkMark(group, name, position, scale, mat) {
  const shape = new THREE.Shape()
  const points = [[-0.115, 0.010], [-0.040, -0.075], [0.120, 0.105], [0.080, 0.145], [-0.035, 0.018], [-0.078, 0.060]]
  shape.moveTo(...points[0])
  points.slice(1).forEach(point => shape.lineTo(...point))
  shape.closePath()
  const object = mesh(group, name, new THREE.ExtrudeGeometry(shape, { depth: 0.020, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 1 }), mat, position)
  object.scale.setScalar(scale)
  return object
}

function starGeometry(outer, inner, depth = 0.035) {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner
    const angle = Math.PI / 2 + i * Math.PI / 5
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 2
  })
}

function star(group, name, position, outer, inner, mat, rotation = [0, 0, 0]) {
  const object = mesh(group, name, starGeometry(outer, inner), mat, position)
  object.rotation.set(...rotation)
  return object
}

function buildAntenna(root) {
  const teal = material('#2f8f83')
  const cream = material('#fff0c8')
  const coral = material('#ef765f')
  const gold = material('#f3c452', { metalness: 0.22, roughness: 0.38 })
  tube(root, 'left-antenna', [[-0.32, 0.02, 0.04], [-0.43, 0.24, 0.09], [-0.40, 0.40, 0.15]], 0.032, cream)
  tube(root, 'right-antenna', [[0.32, 0.02, 0.04], [0.53, 0.25, 0.11], [0.59, 0.43, 0.18]], 0.032, cream)
  sphere(root, 'left-signal-ball', [-0.40, 0.45, 0.16], [0.112, 0.112, 0.112], coral)
  star(root, 'right-signal-star', [0.64, 0.51, 0.19], 0.162, 0.074, gold, [0, 0, 0.10])
  cylinder(root, 'left-base', [-0.32, 0.03, 0.04], 0.078, 0.088, 0.07, teal, 18)
  cylinder(root, 'right-base', [0.32, 0.03, 0.04], 0.078, 0.088, 0.07, teal, 18)
}

function buildPerfectOrbit(root) {
  const gold = material('#e8b94e', { metalness: 0.42, roughness: 0.32 })
  const deep = material('#a96d32', { metalness: 0.25, roughness: 0.42 })
  const cream = material('#fff3cd')
  tube(root, 'orbit-arc', [[-0.51, 0.02, 0.10], [-0.30, 0.16, 0.25], [0, 0.21, 0.31], [0.30, 0.16, 0.25], [0.51, 0.02, 0.10]], 0.041, gold)
  tube(root, 'inner-orbit', [[-0.39, 0.04, 0.04], [0, 0.12, 0.16], [0.39, 0.04, 0.04]], 0.020, deep)
  star(root, 'large-perfect-star', [0.45, 0.33, 0.24], 0.245, 0.112, gold, [0, -0.10, 0.12])
  star(root, 'star-center-enamel', [0.45, 0.33, 0.286], 0.125, 0.057, cream, [0, -0.10, 0.12])
  star(root, 'left-small-star', [-0.36, 0.19, 0.20], 0.105, 0.048, gold, [0, 0.12, -0.15])
  sphere(root, 'orbit-pearl-left', [-0.51, 0.02, 0.10], [0.045, 0.045, 0.045], cream)
  sphere(root, 'orbit-pearl-right', [0.51, 0.02, 0.10], [0.045, 0.045, 0.045], cream)
}

function buildBoltGlasses(root) {
  const frame = material('#244d55', { metalness: 0.24, roughness: 0.34 })
  const gold = material('#ffd052', { metalness: 0.18, roughness: 0.34 })
  const lens = material('#a9e2dc', { transparent: true, opacity: 0.20, depthWrite: false, side: THREE.DoubleSide, roughness: 0.16 })
  for (const side of [-1, 1]) {
    const x = side * 0.29
    const rim = mesh(root, `round-rim-${side}`, new THREE.TorusGeometry(0.18, 0.025, 9, 36), frame, [x, 0.08, 0.062])
    rim.scale.y = 1.04
    const glass = mesh(root, `lens-${side}`, new THREE.CircleGeometry(0.163, 36), lens, [x, 0.08, 0.064])
    glass.scale.y = 1.04
    tube(root, `temple-${side}`, [[side * 0.45, 0.10, 0.03], [side * 0.57, 0.13, -0.20], [side * 0.61, 0.08, -0.54]], 0.014, frame)
  }
  tube(root, 'bridge', [[-0.11, 0.11, 0.07], [0, 0.145, 0.092], [0.11, 0.11, 0.07]], 0.017, frame)
  const shape = new THREE.Shape()
  const points = [[0.02, 0.15], [-0.09, -0.015], [-0.005, -0.015], [-0.045, -0.16], [0.11, 0.035], [0.025, 0.035]]
  points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y))
  shape.closePath()
  const bolt = mesh(root, 'right-lightning-bolt', new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 1 }), gold, [0.48, 0.18, 0.092])
  bolt.rotation.z = -0.10
}

function buildLuckyStar(root) {
  const gold = material('#ffd052', { roughness: 0.44 })
  const cream = material('#fff4d6')
  star(root, 'cheek-lucky-star', [0, 0, 0], 0.135, 0.062, gold)
  star(root, 'cheek-star-highlight', [0.006, 0.008, 0.041], 0.060, 0.027, cream)
  sphere(root, 'cheek-dot-1', [0.16, 0.075, 0.006], [0.018, 0.018, 0.009], gold)
  sphere(root, 'cheek-dot-2', [-0.13, -0.105, 0.004], [0.012, 0.012, 0.007], gold)
}

function buildPerfectBadge(root) {
  const gold = material('#f0bd4f', { metalness: 0.38, roughness: 0.34 })
  const enamel = material('#2f8f83')
  const coral = material('#ef765f')
  const cream = material('#fff4d6')
  const ribbonLeft = box(root, 'ribbon-left', [-0.055, 0.20, -0.018], [0.095, 0.27, 0.026], enamel)
  ribbonLeft.rotation.z = 0.20
  const ribbonRight = box(root, 'ribbon-right', [0.055, 0.20, -0.018], [0.095, 0.27, 0.026], coral)
  ribbonRight.rotation.z = -0.20
  const ring = mesh(root, 'medal-ring', new THREE.TorusGeometry(0.060, 0.016, 8, 24), gold, [0, 0.145, 0.018])
  star(root, 'large-perfect-medal', [0, 0, 0.018], 0.235, 0.108, gold)
  star(root, 'medal-enamel-center', [0, 0, 0.061], 0.153, 0.070, enamel)
  tube(root, 'embossed-check', [[-0.075, -0.005, 0.102], [-0.018, -0.065, 0.102], [0.092, 0.075, 0.102]], 0.021, cream, 12)
}

function buildPencil(root) {
  const yellow = material('#f4c84f', { roughness: 0.52 })
  const pink = material('#ef8c83', { roughness: 0.72 })
  const wood = material('#d9ad78', { roughness: 0.8 })
  const graphite = material('#34424a', { roughness: 0.55 })
  const metal = material('#a9b8b7', { metalness: 0.55, roughness: 0.3 })
  cylinder(root, 'hex-pencil-body', [0, -0.015, 0], 0.074, 0.074, 0.58, yellow, 6)
  cylinder(root, 'eraser-ferrule', [0, 0.302, 0], 0.077, 0.077, 0.07, metal, 12)
  cylinder(root, 'pink-eraser', [0, 0.365, 0], 0.075, 0.075, 0.075, pink, 12)
  const tip = mesh(root, 'sharpened-wood-tip', new THREE.ConeGeometry(0.074, 0.17, 6), wood, [0, -0.385, 0])
  tip.rotation.z = Math.PI
  const lead = mesh(root, 'graphite-tip', new THREE.ConeGeometry(0.028, 0.085, 6), graphite, [0, -0.505, 0])
  lead.rotation.z = Math.PI
  for (const y of [0.285, 0.318]) {
    cylinder(root, `ferrule-groove-${y}`, [0, y, 0], 0.079, 0.079, 0.012, metal, 12)
  }
  box(root, 'pocket-clip-spine', [0.083, 0.185, 0.018], [0.022, 0.255, 0.025], metal)
  box(root, 'pocket-clip-hook', [0.073, 0.052, 0.040], [0.044, 0.032, 0.060], metal)
}

function buildOpenBookHat(root) {
  const teal = material('#2f8f83', { roughness: 0.72 })
  const deep = material('#245c58')
  const paper = material('#fff5dc', { roughness: 0.82 })
  const gold = material('#e7b94e', { metalness: 0.18, roughness: 0.44 })
  for (const side of [-1, 1]) {
    const page = new THREE.Group()
    page.name = side < 0 ? 'left-open-page' : 'right-open-page'
    page.position.set(side * 0.215, 0.24, 0.04)
    page.rotation.z = side * -0.24
    page.rotation.y = side * -0.12
    root.add(page)
    box(page, 'teal-book-cover', [0, 0, 0], [0.42, 0.43, 0.045], teal)
    box(page, 'cream-page-block', [0, 0.012, 0.034], [0.376, 0.386, 0.030], paper)
    for (let line = 0; line < 3; line += 1) {
      box(page, `page-line-${line}`, [0, 0.080 - line * 0.085, 0.054], [0.255 - line * 0.022, 0.014, 0.008], gold)
    }
    box(page, 'outer-page-edge', [side * 0.198, 0.012, 0.035], [0.018, 0.39, 0.038], deep)
  }
  cylinder(root, 'book-spine', [0, 0.235, 0.085], 0.038, 0.038, 0.45, deep, 16)
  star(root, 'book-small-star', [0, 0.50, 0.145], 0.075, 0.034, gold, [0, 0, 0])
}

function buildPlanetPhones(root) {
  const teal = material('#2f8f83', { roughness: 0.56 })
  const cream = material('#fff0c8', { roughness: 0.7 })
  const gold = material('#f0bd4d', { metalness: 0.3, roughness: 0.36 })
  const coral = material('#ef765f')
  tube(root, 'padded-head-arch', [[-0.59, 0.06, -0.04], [-0.52, 0.40, -0.13], [-0.25, 0.57, -0.16], [0, 0.61, -0.17], [0.25, 0.57, -0.16], [0.52, 0.40, -0.13], [0.59, 0.06, -0.04]], 0.045, teal, 32)
  for (const side of [-1, 1]) {
    sphere(root, `ear-cup-${side}`, [side * 0.60, 0.02, 0.015], [0.155, 0.245, 0.18], teal)
    sphere(root, `ear-cushion-${side}`, [side * 0.615, 0.02, 0.135], [0.108, 0.185, 0.075], cream)
    cylinder(root, `ear-hinge-${side}`, [side * 0.58, 0.27, 0.005], 0.065, 0.065, 0.10, gold, 16)
  }
  const saturn = new THREE.Group()
  saturn.name = 'saturn-right-ear-cup'
  saturn.position.set(0.64, 0.12, 0.245)
  root.add(saturn)
  const ring = mesh(saturn, 'saturn-ring', new THREE.TorusGeometry(0.17, 0.025, 8, 36), gold)
  ring.scale.y = 0.43
  ring.rotation.z = -0.28
  sphere(saturn, 'saturn-planet', [0, 0, 0.015], [0.092, 0.092, 0.060], coral)
  star(root, 'left-moon-star', [-0.64, 0.15, 0.235], 0.125, 0.056, gold, [0, 0, -0.12])
}

function heartShape() {
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.17)
  shape.bezierCurveTo(-0.08, -0.08, -0.27, 0.035, -0.255, 0.165)
  shape.bezierCurveTo(-0.242, 0.285, -0.075, 0.300, 0, 0.185)
  shape.bezierCurveTo(0.075, 0.300, 0.242, 0.285, 0.255, 0.165)
  shape.bezierCurveTo(0.27, 0.035, 0.08, -0.08, 0, -0.17)
  shape.closePath()
  return shape
}

function buildHeartGlasses(root) {
  const coral = material('#e96562', { roughness: 0.42 })
  const gold = material('#f2c451', { metalness: 0.18, roughness: 0.38 })
  const lens = material('#ffd7cf', { transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, roughness: 0.18 })
  for (const side of [-1, 1]) {
    const outer = heartShape()
    const hole = new THREE.Path()
    hole.moveTo(0, -0.105)
    hole.bezierCurveTo(-0.060, -0.035, -0.180, 0.055, -0.170, 0.145)
    hole.bezierCurveTo(-0.162, 0.215, -0.055, 0.225, 0, 0.140)
    hole.bezierCurveTo(0.055, 0.225, 0.162, 0.215, 0.170, 0.145)
    hole.bezierCurveTo(0.180, 0.055, 0.060, -0.035, 0, -0.105)
    hole.closePath()
    outer.holes.push(hole)
    const frame = mesh(root, `heart-frame-${side}`, new THREE.ExtrudeGeometry(outer, { depth: 0.032, bevelEnabled: true, bevelSize: 0.009, bevelThickness: 0.007, bevelSegments: 2, curveSegments: 18 }), coral, [side * 0.285, 0.035, 0.055])
    frame.rotation.z = side * 0.055
    const glass = mesh(root, `heart-lens-${side}`, new THREE.ShapeGeometry(heartShape(), 24), lens, [side * 0.285, 0.035, 0.060])
    glass.scale.set(0.68, 0.68, 0.68)
    glass.rotation.z = side * 0.055
    tube(root, `heart-temple-${side}`, [[side * 0.49, 0.13, 0.055], [side * 0.59, 0.15, -0.18], [side * 0.61, 0.09, -0.50]], 0.016, coral)
  }
  tube(root, 'heart-bridge', [[-0.075, 0.145, 0.085], [0, 0.115, 0.11], [0.075, 0.145, 0.085]], 0.019, coral)
  sphere(root, 'heart-bridge-gold-dot', [0, 0.12, 0.125], [0.026, 0.026, 0.014], gold)
}

function buildCheckVisor(root) {
  const frame = material('#245c58', { metalness: 0.2, roughness: 0.34 })
  const lens = material('#80d5cb', { transparent: true, opacity: 0.30, depthWrite: false, side: THREE.DoubleSide, roughness: 0.15 })
  const cream = material('#fff6dc', { roughness: 0.5 })
  const shape = new THREE.Shape()
  shape.moveTo(-0.49, -0.10)
  shape.quadraticCurveTo(-0.52, -0.18, -0.40, -0.18)
  shape.lineTo(0.40, -0.18)
  shape.quadraticCurveTo(0.52, -0.18, 0.49, -0.10)
  shape.lineTo(0.45, 0.14)
  shape.quadraticCurveTo(0.43, 0.22, 0.33, 0.22)
  shape.lineTo(-0.33, 0.22)
  shape.quadraticCurveTo(-0.43, 0.22, -0.45, 0.14)
  shape.closePath()
  const visorLens = mesh(root, 'one-piece-visor-lens', new THREE.ShapeGeometry(shape, 24), lens, [0, 0.075, 0.067])
  visorLens.castShadow = false
  visorLens.receiveShadow = false
  visorLens.renderOrder = 2
  tube(root, 'visor-top-rim', [[-0.45, 0.215, 0.085], [-0.25, 0.285, 0.095], [0, 0.30, 0.10], [0.25, 0.285, 0.095], [0.45, 0.215, 0.085]], 0.027, frame)
  tube(root, 'visor-bottom-rim', [[-0.46, -0.075, 0.082], [-0.25, -0.115, 0.09], [0, -0.12, 0.095], [0.25, -0.115, 0.09], [0.46, -0.075, 0.082]], 0.018, frame)
  for (const side of [-1, 1]) {
    tube(root, `visor-temple-${side}`, [[side * 0.47, 0.16, 0.06], [side * 0.59, 0.17, -0.20], [side * 0.61, 0.11, -0.50]], 0.021, frame)
  }
  const check = new THREE.Group()
  check.name = 'large-success-check'
  check.position.set(0.475, 0.235, 0.112)
  check.scale.setScalar(0.72)
  root.add(check)
  checkMark(check, 'cream-check', [0, 0, 0], 1, cream)
}

function cheekGroup(root, side, name) {
  const cheek = new THREE.Group()
  cheek.name = `${name}-${side < 0 ? 'right' : 'left'}-cheek`
  cheek.position.set(side * 0.405, 0, 0)
  cheek.rotation.y = side * 0.43
  root.add(cheek)
  return cheek
}

function buildCheckBlush(root) {
  const coral = material('#ef765f', { roughness: 0.78 })
  const cream = material('#fff6dc', { roughness: 0.65 })
  const gold = material('#f0bd4d')
  for (const side of [-1, 1]) {
    const cheek = cheekGroup(root, side, 'check-blush')
    const blush = sphere(cheek, 'soft-blush', [0, -0.005, 0], [0.145, 0.083, 0.012], coral)
    blush.material = coral
    checkMark(cheek, 'cream-mini-check', [0, 0.005, 0.020], 0.82, cream)
    sphere(cheek, 'little-gold-dot', [side * 0.145, 0.085, 0.012], [0.018, 0.018, 0.008], gold)
  }
}

function buildRainbowCheeks(root) {
  const colors = ['#ef765f', '#f0c34f', '#2f9d91']
  for (const side of [-1, 1]) {
    const cheek = cheekGroup(root, side, 'rainbow-paint')
    colors.forEach((color, index) => {
      const arc = mesh(cheek, `rainbow-arc-${index}`, new THREE.TorusGeometry(0.135 - index * 0.038, 0.014, 7, 24, Math.PI), material(color, { roughness: 0.76 }), [0, -0.050, index * 0.006])
      arc.scale.y = 0.72
    })
    sphere(cheek, 'rainbow-gold-dot', [0.145, -0.055, 0.025], [0.018, 0.018, 0.008], material('#f0c34f'))
  }
}

const BUILDERS = {
  'b6-hat-antenna': buildAntenna,
  'b6-hat-perfect-orbit': buildPerfectOrbit,
  'b6-glass-bolt': buildBoltGlasses,
  'b6-mask-lucky-star': buildLuckyStar,
  'b6-badge-perfect-star': buildPerfectBadge,
  'b6-tool-pencil': buildPencil,
  'b6-hat-open-book': buildOpenBookHat,
  'b6-hat-planet-phone': buildPlanetPhones,
  'b6-glass-heart': buildHeartGlasses,
  'b6-glass-check-visor': buildCheckVisor,
  'b6-mask-check-blush': buildCheckBlush,
  'b6-mask-rainbow': buildRainbowCheeks
}

export function resolveDraftTransform(spec, options = {}) {
  let position = [...spec.rootPosition]
  let rotation = [...spec.rootRotation]
  let scale = [...spec.rootScale]
  if (spec.slot === 'badge' && options.top && spec.outfitZ?.[options.top] != null) {
    position[2] = spec.outfitZ[options.top]
  }
  if (spec.variants && options.variant && spec.variants[options.variant]) {
    const variant = spec.variants[options.variant]
    position = [...variant.position]
    rotation = [...variant.rotation]
    scale = [...variant.scale]
  }
  return { position, rotation, scale }
}

export function buildDraftAccessory(id, options = {}) {
  const spec = DRAFT_MAP.get(id)
  if (!spec) throw new Error(`未知 beta.6 配饰：${id}`)
  const root = new THREE.Group()
  root.name = spec.id
  const transform = resolveDraftTransform(spec, options)
  root.position.fromArray(transform.position)
  root.rotation.fromArray(transform.rotation)
  root.scale.fromArray(transform.scale)
  root.userData = {
    draft: true,
    itemId: spec.id,
    slot: spec.slot,
    anchor: spec.anchor,
    coordinateSpace: 'v1-normalized-avatar-root',
    priceSuggestion: spec.price,
    acquisitionSuggestion: spec.acquisition,
    outfitZ: spec.outfitZ || null,
    variants: spec.variants || null,
    activeVariant: options.variant || 'default',
    activeTop: options.top || 'clean'
  }
  BUILDERS[id](root)
  return root
}

export function disposeObject(root) {
  root.traverse((object) => {
    if (!object.isMesh) return
    object.geometry.dispose()
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.forEach((mat) => mat.dispose())
  })
}
