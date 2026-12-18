/**
 * beta.6 六件配饰小样，仅用于设计评审，未注册进正式商品/支付系统。
 * 坐标：v1 normalized avatar root，脚底 y=0，瞳孔约 3.10，面朝 +Z。
 */
import * as THREE from 'three'

export const ACCESSORY_DRAFTS = Object.freeze([
  {
    id: 'b6-hat-antenna', name: '灵感双星天线帽', slot: 'headwear', anchor: 'hat',
    price: 220, acquisition: '金币购买', rarity: '清新',
    hook: '头顶双星 + 弹簧天线，48px 仍有双轮廓',
    rootPosition: [0, 3.90, 0.02], rootRotation: [0, 0, 0], rootScale: [1, 1, 1],
    camera: 'head', recommended: '优先批量'
  },
  {
    id: 'b6-hat-perfect-orbit', name: '全对星环', slot: 'headwear', anchor: 'hat',
    price: 0, acquisition: '建议：连续 3 次答题全对成就', rarity: '成就',
    hook: '单侧大金星 + 细星环，区别于旧王冠和学士帽',
    rootPosition: [0, 3.90, 0.00], rootRotation: [0, 0, 0], rootScale: [1, 1, 1],
    camera: 'head', recommended: '成就展示'
  },
  {
    id: 'b6-glass-bolt', name: '闪电圆框镜', slot: 'glasses', anchor: 'face',
    price: 180, acquisition: '金币购买', rarity: '活力',
    hook: '粗圆框 + 单侧黄色闪电，强化答题反馈',
    rootPosition: [0, 3.10, 0.78], rootRotation: [0, 0, 0], rootScale: [1, 1, 1],
    camera: 'head', recommended: '优先批量'
  },
  {
    id: 'b6-mask-lucky-star', name: '幸运星面颊贴', slot: 'mask', anchor: 'face',
    price: 120, acquisition: '金币购买', rarity: '轻量',
    hook: '眼下大星贴，不遮瞳孔；建议与眼镜互斥',
    rootPosition: [0.455, 2.925, 0.735], rootRotation: [0, 0.43, -0.10], rootScale: [0.82, 0.82, 0.82],
    camera: 'head', recommended: '低价引流'
  },
  {
    id: 'b6-badge-perfect-star', name: '全对勾星奖章', slot: 'badge', anchor: 'chest',
    price: 0, acquisition: '建议：任一章节首次全对', rarity: '成就',
    hook: '大金星 + 立体对勾 + 双色绶带，胸像清楚',
    rootPosition: [0.18, 2.24, 0.665], rootRotation: [0, -0.06, 0], rootScale: [0.92, 0.92, 0.92],
    camera: 'bust', recommended: '章节目标'
  },
  {
    id: 'b6-tool-pencil', name: '满分铅笔', slot: 'tool', anchor: 'handR',
    price: 120, acquisition: '金币购买', rarity: '日常',
    hook: '加粗六角笔杆 + 粉色橡皮，手持轮廓明确',
    rootPosition: [0.69, 1.76, 0.59], rootRotation: [0.08, 0, -0.22], rootScale: [0.75, 0.75, 0.75],
    camera: 'full', recommended: '低价加购'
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
  tube(root, 'left-antenna', [[-0.29, 0.02, 0.04], [-0.38, 0.24, 0.08], [-0.34, 0.40, 0.12]], 0.022, cream)
  tube(root, 'right-antenna', [[0.29, 0.02, 0.04], [0.43, 0.25, 0.08], [0.46, 0.43, 0.13]], 0.022, cream)
  sphere(root, 'left-signal-ball', [-0.34, 0.45, 0.13], [0.105, 0.105, 0.105], coral)
  star(root, 'right-signal-star', [0.47, 0.51, 0.14], 0.155, 0.071, gold, [0, 0, 0.10])
  cylinder(root, 'left-base', [-0.29, 0.03, 0.04], 0.075, 0.085, 0.07, teal, 18)
  cylinder(root, 'right-base', [0.29, 0.03, 0.04], 0.075, 0.085, 0.07, teal, 18)
}

function buildPerfectOrbit(root) {
  const gold = material('#e8b94e', { metalness: 0.42, roughness: 0.32 })
  const deep = material('#a96d32', { metalness: 0.25, roughness: 0.42 })
  const cream = material('#fff3cd')
  tube(root, 'orbit-arc', [[-0.51, 0.02, 0.10], [-0.30, 0.16, 0.25], [0, 0.21, 0.31], [0.30, 0.16, 0.25], [0.51, 0.02, 0.10]], 0.026, gold)
  tube(root, 'inner-orbit', [[-0.39, 0.04, 0.04], [0, 0.12, 0.16], [0.39, 0.04, 0.04]], 0.012, deep)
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
}

const BUILDERS = {
  'b6-hat-antenna': buildAntenna,
  'b6-hat-perfect-orbit': buildPerfectOrbit,
  'b6-glass-bolt': buildBoltGlasses,
  'b6-mask-lucky-star': buildLuckyStar,
  'b6-badge-perfect-star': buildPerfectBadge,
  'b6-tool-pencil': buildPencil
}

export function buildDraftAccessory(id) {
  const spec = DRAFT_MAP.get(id)
  if (!spec) throw new Error(`未知 beta.6 配饰：${id}`)
  const root = new THREE.Group()
  root.name = spec.id
  root.position.fromArray(spec.rootPosition)
  root.rotation.fromArray(spec.rootRotation)
  root.scale.fromArray(spec.rootScale)
  root.userData = {
    draft: true,
    itemId: spec.id,
    slot: spec.slot,
    anchor: spec.anchor,
    coordinateSpace: 'v1-normalized-avatar-root',
    priceSuggestion: spec.price,
    acquisitionSuggestion: spec.acquisition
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
