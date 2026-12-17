/**
 * 星芽旧件 · 面部程序化几何。
 * 不加载 PNG，不访问骨骼，也不改写嘴型/眼镜互斥状态。
 * 所有面部件以瞳孔为根；曲面 z 来自当前 GLB 的射线剖面近似。
 */
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { FACE_DESIGNS } from './legacy-face-design.js'

const FACE_REFERENCE_Y = 3.1

// x 节点取自脸正面射线；每行是同一 x 节点处的最前表面 z。
// 2.0–2.4 同时包含下巴与领口/帽兜下缘，长须据此过渡，避免悬空。
const PROFILE_X = [0, 0.18, 0.285, 0.42, 0.55, 0.66]
const PROFILE_ROWS = [
  [2.00, [0.565, 0.524, 0.470, 0.339, 0.185, 0.100]],
  [2.10, [0.584, 0.495, 0.437, 0.290, 0.176, 0.100]],
  [2.20, [0.503, 0.466, 0.408, 0.253, 0.126, 0.080]],
  [2.30, [0.402, 0.473, 0.496, 0.451, 0.300, 0.200]],
  [2.40, [0.648, 0.613, 0.537, 0.466, 0.360, 0.250]],
  [2.50, [0.738, 0.713, 0.667, 0.562, 0.450, 0.350]],
  [2.60, [0.790, 0.766, 0.732, 0.653, 0.550, 0.440]],
  [2.68, [0.818, 0.791, 0.761, 0.698, 0.600, 0.490]],
  [2.75, [0.836, 0.807, 0.777, 0.720, 0.620, 0.510]],
  [2.82, [0.871, 0.817, 0.785, 0.732, 0.640, 0.530]],
  [2.90, [0.900, 0.823, 0.783, 0.720, 0.640, 0.540]],
  [3.00, [0.865, 0.828, 0.754, 0.708, 0.664, 0.536]],
  [3.10, [0.856, 0.825, 0.758, 0.716, 0.649, 0.528]],
  [3.25, [0.843, 0.815, 0.776, 0.712, 0.622, 0.509]],
  [3.40, [0.852, 0.797, 0.757, 0.694, 0.670, 0.550]],
  [3.55, [0.850, 0.800, 0.750, 0.690, 0.620, 0.520]]
]

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const smooth = (t) => { const v = clamp(t, 0, 1); return v * v * (3 - 2 * v) }

function sampleRow(row, x) {
  const ax = clamp(Math.abs(x), PROFILE_X[0], PROFILE_X[PROFILE_X.length - 1])
  let index = 0
  while (index < PROFILE_X.length - 2 && ax > PROFILE_X[index + 1]) index += 1
  const span = PROFILE_X[index + 1] - PROFILE_X[index]
  const t = smooth((ax - PROFILE_X[index]) / span)
  const values = row[1]
  return values[index] + (values[index + 1] - values[index]) * t
}

/** 固定头模的正面剖面；x 为 root 局部横坐标，y 为世界脚底坐标。 */
function legacyFaceSurfaceZ(x, worldY) {
  const y = clamp(worldY, PROFILE_ROWS[0][0], PROFILE_ROWS[PROFILE_ROWS.length - 1][0])
  let index = 0
  while (index < PROFILE_ROWS.length - 2 && y > PROFILE_ROWS[index + 1][0]) index += 1
  const span = PROFILE_ROWS[index + 1][0] - PROFILE_ROWS[index][0]
  const t = smooth((y - PROFILE_ROWS[index][0]) / span)
  const a = sampleRow(PROFILE_ROWS[index], x)
  const b = sampleRow(PROFILE_ROWS[index + 1], x)
  return a + (b - a) * t
}

function standard(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0.03, ...options })
}

function addMesh(parent, name, geometry, material, position = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, material)
  object.name = name
  object.position.set(...position)
  object.castShadow = true
  object.receiveShadow = true
  parent.add(object)
  return object
}

function addSphere(parent, name, position, scale, material, segments = 20) {
  const object = addMesh(parent, name, new THREE.SphereGeometry(1, segments, 14), material, position)
  object.scale.set(...scale)
  return object
}

function cleanOutline(points) {
  const cleaned = []
  for (const point of points) {
    const previous = cleaned[cleaned.length - 1]
    if (!previous || Math.hypot(point[0] - previous[0], point[1] - previous[1]) > 1e-7) cleaned.push(point)
  }
  if (cleaned.length > 1) {
    const first = cleaned[0]
    const last = cleaned[cleaned.length - 1]
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-7) cleaned.pop()
  }
  return cleaned
}

function pointsShape(points, PathType = THREE.Shape) {
  const outline = cleanOutline(points)
  const path = new PathType()
  path.moveTo(outline[0][0], outline[0][1])
  for (let index = 1; index < outline.length; index += 1) path.lineTo(outline[index][0], outline[index][1])
  path.closePath()
  return path
}

function ellipsePoints(cx, cy, rx, ry, segments = 48) {
  const points = []
  for (let index = 0; index < segments; index += 1) {
    const angle = index / segments * Math.PI * 2
    points.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry])
  }
  return points
}

function roundedRectPoints(cx, cy, width, height, radius, cornerSegments = 6) {
  const r = Math.min(radius, width / 2, height / 2)
  const corners = [
    [cx + width / 2 - r, cy - height / 2 + r, -Math.PI / 2, 0],
    [cx + width / 2 - r, cy + height / 2 - r, 0, Math.PI / 2],
    [cx - width / 2 + r, cy + height / 2 - r, Math.PI / 2, Math.PI],
    [cx - width / 2 + r, cy - height / 2 + r, Math.PI, Math.PI * 1.5]
  ]
  const points = []
  for (const [x, y, start, end] of corners) {
    for (let step = 0; step <= cornerSegments; step += 1) {
      const angle = start + (end - start) * step / cornerSegments
      points.push([x + Math.cos(angle) * r, y + Math.sin(angle) * r])
    }
  }
  return points
}

function starPoints(cx, cy, outer, inner, tips = 5) {
  const points = []
  for (let index = 0; index < tips * 2; index += 1) {
    const radius = index % 2 === 0 ? outer : inner
    const angle = Math.PI / 2 + index * Math.PI / tips
    points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius])
  }
  return points
}

function subdivideTriangles(input, levels) {
  // ExtrudeGeometry 可能带 index；细分必须按三角形列表读取，不能把顶点数组当非索引列表。
  const source = input.index ? input.toNonIndexed() : input
  let positions = Array.from(source.attributes.position.array)
  if (source !== input) source.dispose()
  for (let level = 0; level < levels; level += 1) {
    const next = []
    for (let index = 0; index < positions.length; index += 9) {
      const a = positions.slice(index, index + 3)
      const b = positions.slice(index + 3, index + 6)
      const c = positions.slice(index + 6, index + 9)
      const ab = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
      const bc = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2, (b[2] + c[2]) / 2]
      const ca = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2, (c[2] + a[2]) / 2]
      next.push(...a, ...ab, ...ca, ...ab, ...b, ...bc, ...ca, ...bc, ...c, ...ca, ...ab, ...bc)
    }
    positions = next
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  return geometry
}

/**
 * 挤出后细分并投影到面部剖面。细分让大镜片/面罩不只是几个顶点的平板。
 * 输入 outline/holes 均为 root 局部二维坐标；挤出 z 是表层厚度。
 */
function surfaceExtrude(outline, holes, options = {}) {
  const {
    depth = 0.016, bevel = 0.004, offset = 0.04,
    levels = 2, curveSegments = 10, name = 'surface'
  } = options
  const shape = pointsShape(outline)
  for (const hole of holes || []) shape.holes.push(pointsShape(hole, THREE.Path))
  let geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: bevel > 0,
    bevelSegments: 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments
  })
  // 只细分前后盖（group 0/1），侧壁/倒角保持挤出段数，避免无效放大面数。
  const source = geometry.index ? geometry.toNonIndexed() : geometry
  const frontPositions = []
  const sidePositions = []
  const sourcePositions = source.attributes.position
  const groups = source.groups.length ? source.groups : [{ start: 0, count: sourcePositions.count, materialIndex: 0 }]
  for (const group of groups) {
    const target = group.materialIndex === 0 ? frontPositions : sidePositions
    for (let index = group.start; index < group.start + group.count; index += 1) {
      target.push(sourcePositions.getX(index), sourcePositions.getY(index), sourcePositions.getZ(index))
    }
  }
  const frontGeometry = new THREE.BufferGeometry()
  frontGeometry.setAttribute('position', new THREE.Float32BufferAttribute(frontPositions, 3))
  const refinedFront = subdivideTriangles(frontGeometry, levels)
  frontGeometry.dispose()
  const sideGeometry = new THREE.BufferGeometry()
  sideGeometry.setAttribute('position', new THREE.Float32BufferAttribute(sidePositions, 3))
  const combined = new THREE.BufferGeometry()
  const combinedPositions = [...refinedFront.attributes.position.array, ...sideGeometry.attributes.position.array]
  combined.setAttribute('position', new THREE.Float32BufferAttribute(combinedPositions, 3))
  refinedFront.dispose()
  sideGeometry.dispose()
  if (source !== geometry) source.dispose()
  geometry.dispose()
  geometry = combined
  const position = geometry.attributes.position
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)
    position.setZ(index, legacyFaceSurfaceZ(x, y + FACE_REFERENCE_Y) + offset + z)
  }
  position.needsUpdate = true
  // 投影后再合并同位置顶点，得到连续曲面法线；此时几何只含 position。
  const indexed = mergeVertices(geometry, 1e-5)
  geometry.dispose()
  geometry = indexed
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  geometry.name = name
  return geometry
}

function addSurfaceShape(parent, name, outline, holes, material, options = {}) {
  const object = addMesh(parent, name, surfaceExtrude(outline, holes, { ...options, name }), material)
  // 很薄的贴合曲面会在自身三角面上产生 shadow-map 痤疮；保留向脸部的投影，关闭自接收。
  object.receiveShadow = false
  return object
}

function addTube(parent, name, points, radius, material, options = {}) {
  const { closed = false, surface = false, offset = 0.06, segments = 32 } = options
  const vectors = points.map((point) => new THREE.Vector3(point[0], point[1], point[2] || 0))
  const curve = new THREE.CatmullRomCurve3(vectors, closed, 'centripetal')
  let geometry = new THREE.TubeGeometry(curve, segments, radius, 8, closed)
  if (surface) {
    const position = geometry.attributes.position
    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index)
      const y = position.getY(index)
      const z = position.getZ(index)
      position.setZ(index, legacyFaceSurfaceZ(x, y + FACE_REFERENCE_Y) + offset + z)
    }
    position.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
  }
  return addMesh(parent, name, geometry, material)
}

function addFaceGem(parent, name, x, y, radius, material, offset = 0.075, zScale = 0.014) {
  const z = legacyFaceSurfaceZ(x, y + FACE_REFERENCE_Y) + offset
  return addSphere(parent, name, [x, y, z], [radius, radius, zScale], material, 18)
}

function buildSunGlasses(fit) {
  const group = new THREE.Group()
  const frameMaterial = standard(fit.color, { metalness: 0.34, roughness: 0.3 })
  const lensMaterial = standard(fit.lensColor, {
    transparent: true, opacity: fit.lensOpacity, roughness: 0.13,
    metalness: 0.12, side: THREE.DoubleSide, depthWrite: false
  })
  const highlight = standard(fit.highlightColor, {
    roughness: 0.18, metalness: 0.05, emissive: '#65778c', emissiveIntensity: 0.18
  })
  const innerWidth = fit.width - fit.frame * 2.2
  const innerHeight = fit.height - fit.frame * 2.2

  for (const side of [-1, 1]) {
    const cx = side * fit.centerX
    const outer = roundedRectPoints(cx, 0, fit.width, fit.height, fit.corner, 7)
    const inner = roundedRectPoints(cx, 0, innerWidth, innerHeight, Math.max(0.025, fit.corner - fit.frame), 7)
    const lens = roundedRectPoints(cx, -0.002, innerWidth - 0.006, innerHeight - 0.006, Math.max(0.02, fit.corner - fit.frame), 7)
    addSurfaceShape(group, `sun-frame-${side}`, outer, [inner], frameMaterial, {
      depth: fit.depth, bevel: 0.004, offset: 0.034, levels: 1
    })
    addSurfaceShape(group, `sun-lens-${side}`, lens, [], lensMaterial, {
      depth: 0.005, bevel: 0.001, offset: 0.031, levels: 2
    })
    addTube(group, `sun-highlight-${side}`, [
      [cx - 0.071, 0.055], [cx - 0.035, 0.066], [cx + 0.035, 0.064]
    ], 0.0075, highlight, { surface: true, offset: 0.047, segments: 18 })
    addTube(group, `sun-highlight-small-${side}`, [
      [cx + 0.052, 0.047], [cx + 0.071, 0.050]
    ], 0.005, highlight, { surface: true, offset: 0.047, segments: 8 })

    const hingeX = side * (fit.centerX + fit.width / 2 - 0.012)
    const hingeZ = legacyFaceSurfaceZ(hingeX, 3.12) + 0.055
    addSphere(group, `sun-hinge-${side}`, [hingeX, 0.025, hingeZ], [0.018, 0.015, 0.016], frameMaterial, 16)
    addTube(group, `sun-temple-${side}`, [
      [hingeX, 0.025, hingeZ],
      [side * 0.535, 0.04, 0.68],
      [side * 0.61, 0.018, 0.56],
      [side * fit.templeX, -0.018, fit.templeZ]
    ], 0.011, frameMaterial, { segments: 28 })
  }

  addTube(group, 'sun-bridge', [
    [-0.145, 0.026], [-0.072, fit.bridgeY + 0.014],
    [0, fit.bridgeY + 0.018], [0.072, fit.bridgeY + 0.014], [0.145, 0.026]
  ], 0.015, frameMaterial, { surface: true, offset: 0.048, segments: 24 })
  return group
}

function addEarAnchor(group, side, fit, gold) {
  const ear = new THREE.Group()
  ear.name = `ear-rig-${side}`
  ear.position.set(side * fit.earX, fit.earY, fit.earZ)
  ear.rotation.set(0, side * (fit.yaw || 0.28), side * fit.tilt)
  ear.scale.setScalar(fit.earScale || 1)
  group.add(ear)
  const studRadius = fit.studRadius || 0.027
  addSphere(ear, `ear-stud-${side}`, [0, 0, fit.surfaceLift || 0.022], [studRadius, studRadius, 0.013], gold, 18)
  return ear
}

function earShape(points, side) {
  return points.map(([x, y]) => [side * x, y])
}

function addEarPlate(ear, name, points, side, material, z, depth = 0.012) {
  const shape = pointsShape(earShape(points, side))
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.004,
    bevelThickness: 0.004, curveSegments: 6
  })
  return addMesh(ear, name, geometry, material, [0, 0, z])
}

function addEarLine(ear, name, points, side, material, radius, z) {
  return addTube(ear, name, points.map(([x, y]) => [side * x, y, z]), radius, material, { segments: 18 })
}

function buildEar(item, fit) {
  const group = new THREE.Group()
  const gold = standard(fit.color, { metalness: 0.42, roughness: 0.32 })
  const accent = standard(fit.accent || fit.color, { metalness: 0.38, roughness: 0.36 })
  const pearl = standard(fit.gemColor, { metalness: 0.08, roughness: 0.24 })

  for (const side of [-1, 1]) {
    const ear = addEarAnchor(group, side, fit, gold)
    const lift = fit.surfaceLift || 0.045
    if (item === 'ear-stud') {
      addSphere(ear, `ear-pearl-${side}`, [0, 0, lift + 0.018], [0.017, 0.017, 0.009], pearl, 16)
    } else if (item === 'ear-hoop') {
      const ring = addMesh(ear, `ear-hoop-ring-${side}`, new THREE.TorusGeometry(fit.radius, fit.tube, 9, 36), gold, [0, -0.025, lift])
      ring.scale.set(0.84, 1.18, 1)
      addSphere(ear, `ear-hoop-bead-${side}`, [0, 0.052, lift + 0.006], [0.014, 0.014, 0.012], pearl, 14)
    } else if (item === 'ear-wing' || item === 'ear-peak') {
      const length = fit.featherLength
      const width = fit.featherWidth
      const feather = [
        [0, -0.006], [width * 0.42, length * 0.28], [width * 0.88, length * 0.77],
        [width * 0.76, length], [width * 0.27, length * 0.82], [-width * 0.20, length * 0.34]
      ]
      addEarPlate(ear, `ear-feather-${side}`, feather, side, gold, lift)
      addEarLine(ear, `ear-feather-vein-${side}`, [
        [width * 0.06, length * 0.16], [width * 0.35, length * 0.53], [width * 0.67, length * 0.86]
      ], side, accent, 0.0045, lift + 0.017)
      if (item === 'ear-peak') {
        addEarLine(ear, `ear-peak-chain-${side}`, [[0, -0.015], [0.008, -fit.chainDrop]], side, gold, 0.006, lift)
        addSphere(ear, `ear-peak-pearl-${side}`, [0.008 * side, -fit.chainDrop - 0.025, lift], [fit.pearlRadius, fit.pearlRadius, fit.pearlRadius * 0.7], pearl, 16)
      }
    } else if (item === 'ear-chain') {
      const drop = fit.chainDrop
      addEarLine(ear, `ear-chain-line-${side}`, [[0, 0.012], [0.006, -drop]], side, gold, 0.0055, lift)
      addEarPlate(ear, `ear-chain-triangle-${side}`, [
        [0, 0], [-fit.pendantWidth / 2, -fit.pendantHeight], [fit.pendantWidth / 2, -fit.pendantHeight]
      ], side, gold, lift - 0.004)
      addSphere(ear, `ear-chain-pearl-${side}`, [side * 0.006, -drop - fit.pendantHeight - fit.pearlRadius * 0.7, lift], [fit.pearlRadius, fit.pearlRadius, fit.pearlRadius * 0.72], pearl, 16)
    } else if (item === 'ear-day300') {
      const drop = fit.chainDrop
      addEarLine(ear, `ear-day300-line-${side}`, [[0, 0.012], [0, -drop]], side, gold, 0.0055, lift)
      const ring = addMesh(ear, `ear-day300-ring-${side}`, new THREE.TorusGeometry(fit.ringRadius, fit.tube, 9, 32), gold, [0, -drop - fit.ringRadius * 1.2, lift])
      ring.scale.y = 1.08
      addSphere(ear, `ear-day300-center-${side}`, [0, -drop - fit.ringRadius * 1.2, lift + 0.004], [0.015, 0.015, 0.01], pearl, 14)
    }
  }
  return group
}

function addMustache(group, fit, hair, accent) {
  const y = fit.mustacheY
  const w = fit.mustacheWidth
  const h = fit.mustacheHeight
  const outline = [
    [-w, h * 0.16], [-w * 0.54, h * 0.40], [0, h * 0.72],
    [w * 0.54, h * 0.40], [w, h * 0.16], [w * 0.78, -h * 0.36],
    [w * 0.34, -h * 0.52], [0, -h * 0.18], [-w * 0.34, -h * 0.52],
    [-w * 0.78, -h * 0.36]
  ].map(([x, dy]) => [x, y + dy])
  addSurfaceShape(group, 'mustache-body', outline, [], hair, {
    depth: fit.thickness, bevel: 0.005, offset: fit.surfaceOffset, levels: 2
  })
  for (const side of [-1, 1]) {
    addTube(group, `mustache-groove-${side}`, [
      [side * 0.055, y + 0.025], [side * 0.17, y + 0.018], [side * 0.27, y - 0.012]
    ], 0.0045, accent, { surface: true, offset: fit.surfaceOffset + fit.thickness + 0.008, segments: 18 })
  }
}

function buildBeard(item, fit) {
  const group = new THREE.Group()
  const hair = standard(fit.color, { roughness: 0.88, metalness: 0 })
  const accent = standard(fit.accent, { roughness: 0.86, metalness: 0 })
  const mouthRim = standard('#4a3024', { roughness: 0.9, metalness: 0 })

  if (item === 'beard-stache' || item === 'beard-goatee') {
    addMustache(group, fit, hair, accent)
    if (item === 'beard-goatee') {
      const top = fit.chinTopY
      const outline = [
        [0, top + 0.06], [fit.chinWidth * 0.82, top + 0.025],
        [fit.chinWidth, top - 0.075], [fit.chinWidth * 0.68, top - 0.16],
        [0, fit.chinBottomY], [-fit.chinWidth * 0.68, top - 0.16],
        [-fit.chinWidth, top - 0.075], [-fit.chinWidth * 0.82, top + 0.025]
      ]
      addSurfaceShape(group, 'goatee-chin', outline, [], hair, {
        depth: fit.thickness, bevel: 0.006, offset: fit.surfaceOffset, levels: 2
      })
      addTube(group, 'goatee-groove', [
        [0, top - 0.045], [0.006, top - 0.13], [0, fit.chinBottomY + 0.055]
      ], 0.0045, accent, { surface: true, offset: fit.surfaceOffset + fit.thickness + 0.008, segments: 18 })
    }
    return group
  }

  const mouth = ellipsePoints(fit.mouthX, fit.mouthY, fit.mouthRX, fit.mouthRY, 56)
  addSurfaceShape(group, `${item}-body-with-mouth-opening`, fit.outline, [mouth], hair, {
    depth: fit.thickness, bevel: 0.005, offset: fit.surfaceOffset, levels: 2
  })
  addTube(group, 'beard-mouth-rim', mouth, 0.0055, mouthRim, {
    closed: true, surface: true, offset: fit.surfaceOffset + fit.thickness + 0.006, segments: 48
  })
  const long = item === 'beard-long'
  const grooves = long ? [-0.18, 0, 0.18] : [-0.20, 0, 0.20]
  grooves.forEach((x, index) => {
    const startY = long ? -0.56 - Math.abs(x) * 0.12 : -0.53 - Math.abs(x) * 0.08
    const endY = long ? -0.91 + Math.abs(x) * 0.12 : -0.67 + Math.abs(x) * 0.06
    addTube(group, `beard-groove-${index}`, [
      [x, startY], [x + (index - 1) * 0.008, (startY + endY) / 2], [x * 0.92, endY]
    ], 0.0045, accent, {
      surface: true, offset: fit.surfaceOffset + fit.thickness + 0.007, segments: 20
    })
  })
  return group
}

function addEyeHoles(fit) {
  return [-1, 1].map((side) => ellipsePoints(side * fit.eyeX, fit.eyeY, fit.eyeRX, fit.eyeRY, 48))
}

function addEyeRims(group, fit, material, radius = 0.008) {
  for (const side of [-1, 1]) {
    const points = ellipsePoints(side * fit.eyeX, fit.eyeY, fit.eyeRX + 0.004, fit.eyeRY + 0.004, 48)
    addTube(group, `mask-eye-rim-${side}`, points, radius, material, {
      closed: true, surface: true, offset: 0.071, segments: 44
    })
  }
}

function addOuterRim(group, outline, material, radius = 0.01) {
  addTube(group, 'mask-outer-rim', outline, radius, material, {
    closed: true, surface: true, offset: 0.07, segments: 64
  })
}

function addMaskStraps(group, fit, material) {
  for (const side of [-1, 1]) {
    addTube(group, `mask-side-strap-${side}`, [
      [side * 0.515, 0.01, legacyFaceSurfaceZ(side * 0.515, 3.11) + 0.065],
      [side * 0.59, 0.005, 0.61],
      [side * 0.635, -0.018, 0.48]
    ], 0.012, material, { segments: 20 })
  }
}

function buildEyeMask(fit) {
  const group = new THREE.Group()
  const mask = standard(fit.color, { roughness: 0.76 })
  const edge = standard(fit.edgeColor, { roughness: 0.74 })
  const accent = standard(fit.accent, { roughness: 0.7 })
  addSurfaceShape(group, 'eye-mask-curved-shell', fit.outline, addEyeHoles(fit), mask, {
    depth: fit.thickness, bevel: 0.005, offset: fit.surfaceOffset, levels: 2
  })
  addEyeRims(group, fit, edge, 0.009)
  addMaskStraps(group, fit, edge)
  for (const side of [-1, 1]) {
    addTube(group, `eye-mask-brow-accent-${side}`, [
      [side * 0.34, 0.155], [side * 0.43, 0.145], [side * 0.49, 0.08]
    ], 0.006, accent, { surface: true, offset: 0.073, segments: 16 })
  }
  return group
}

function buildButterflyMask(fit) {
  const group = new THREE.Group()
  const mask = standard(fit.color, { roughness: 0.74 })
  const edge = standard(fit.edgeColor, { roughness: 0.74 })
  const accent = standard(fit.accent, { roughness: 0.7 })
  const gold = standard(fit.gold, { metalness: 0.38, roughness: 0.34 })
  addSurfaceShape(group, 'butterfly-mask-curved-shell', fit.outline, addEyeHoles(fit), mask, {
    depth: fit.thickness, bevel: 0.005, offset: fit.surfaceOffset, levels: 2
  })
  addEyeRims(group, fit, edge, 0.008)
  addOuterRim(group, fit.outline, edge, 0.008)
  for (const side of [-1, 1]) {
    const veins = [
      [[0.075, 0.105], [0.22, 0.185], [0.38, 0.225], [0.50, 0.235]],
      [[0.085, -0.045], [0.22, -0.105], [0.36, -0.155], [0.48, -0.115]],
      [[0.365, 0.205], [0.405, 0.075], [0.455, -0.035]]
    ]
    veins.forEach((points, index) => {
      addTube(group, `butterfly-vein-${side}-${index}`,
        points.map(([x, y]) => [side * x, y]), 0.0055, accent,
        { surface: true, offset: 0.074, segments: 22 })
    })
  }
  addFaceGem(group, 'butterfly-gold-center-bead', 0, 0.025, fit.beadRadius, gold, 0.083, 0.025)
  addMaskStraps(group, fit, edge)
  return group
}

function fullOutline(fit) {
  return ellipsePoints(0, fit.centerY, fit.radiusX, fit.radiusY, 72)
}

function buildFullMask(fit) {
  const group = new THREE.Group()
  const mask = standard(fit.color, { roughness: 0.76 })
  const edge = standard(fit.edgeColor, { roughness: 0.76 })
  const accent = standard(fit.accent, { metalness: 0.12, roughness: 0.56 })
  const outline = fullOutline(fit)
  const mouth = roundedRectPoints(0, fit.mouthY, fit.mouthWidth, fit.mouthHeight, fit.mouthHeight * 0.42, 6)
  addSurfaceShape(group, 'full-mask-curved-shell', outline, [...addEyeHoles(fit), mouth], mask, {
    depth: fit.thickness, bevel: 0.006, offset: fit.surfaceOffset, levels: 2
  })
  addEyeRims(group, fit, edge, 0.009)
  addOuterRim(group, outline, edge, 0.011)
  addTube(group, 'full-mask-mouth-rim', mouth, 0.008, accent, {
    closed: true, surface: true, offset: 0.073, segments: 36
  })
  addTube(group, 'full-mask-mouth-horizontal-grille', [
    [-fit.mouthWidth * 0.43, fit.mouthY], [0, fit.mouthY + 0.004], [fit.mouthWidth * 0.43, fit.mouthY]
  ], 0.007, accent, { surface: true, offset: 0.077, segments: 20 })
  for (let index = 0; index < fit.grilleBars; index += 1) {
    const x = -fit.mouthWidth * 0.30 + index * (fit.mouthWidth * 0.60 / (fit.grilleBars - 1))
    addTube(group, `full-mask-mouth-vertical-grille-${index}`, [
      [x, fit.mouthY - fit.mouthHeight * 0.30],
      [x + 0.006, fit.mouthY],
      [x + 0.012, fit.mouthY + fit.mouthHeight * 0.30]
    ], 0.006, accent, { surface: true, offset: 0.078, segments: 12 })
  }
  addMaskStraps(group, fit, edge)
  return group
}

function buildCompanionMask(fit) {
  const group = new THREE.Group()
  const mask = standard(fit.color, { roughness: 0.74 })
  const edge = standard(fit.edgeColor, { roughness: 0.75 })
  const gold = standard(fit.gold, { metalness: 0.4, roughness: 0.32 })
  const outline = fullOutline(fit)
  addSurfaceShape(group, 'companion-mask-curved-shell', outline, addEyeHoles(fit), mask, {
    depth: fit.thickness, bevel: 0.006, offset: fit.surfaceOffset, levels: 2
  })
  addEyeRims(group, fit, edge, 0.009)
  addOuterRim(group, outline, edge, 0.011)
  const star = starPoints(0, fit.starY, fit.starOuter, fit.starInner)
  addSurfaceShape(group, 'companion-forehead-star', star, [], gold, {
    depth: 0.014, bevel: 0.004, offset: 0.071, levels: 1
  })
  addFaceGem(group, 'companion-gold-dot-left', -0.245, -0.185, fit.dotRadius, gold, 0.079)
  addFaceGem(group, 'companion-gold-dot-right', 0.245, -0.185, fit.dotRadius, gold, 0.079)
  addFaceGem(group, 'companion-gold-dot-chin', 0, -0.30, fit.dotRadius, gold, 0.079)
  addMaskStraps(group, fit, edge)
  return group
}

function buildFaceItem(id, fit) {
  if (id === 'glass-sun') return buildSunGlasses(fit)
  if (id.startsWith('ear-')) return buildEar(id, fit)
  if (id.startsWith('beard-')) return buildBeard(id, fit)
  if (id === 'mask-eye') return buildEyeMask(fit)
  if (id === 'mask-butterfly') return buildButterflyMask(fit)
  if (id === 'mask-full') return buildFullMask(fit)
  if (id === 'mask-companion') return buildCompanionMask(fit)
  return null
}

function applyRoot(group, fit) {
  group.position.set(...fit.position)
  group.rotation.set(...fit.rotation)
  group.scale.set(...fit.scale)
  group.userData.fit = fit
  return group
}

export function buildFaceLegacyModel(item) {
  const id = typeof item === 'string' ? item : item?.id
  const fit = FACE_DESIGNS[id]
  if (!fit) return null
  const object = buildFaceItem(id, fit)
  if (!object) return null
  object.name = `wear-${id}`
  object.userData.itemId = id
  object.userData.slot = fit.slot
  object.userData.visibility = fit.visibility
  return applyRoot(object, fit)
}
