import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg'
import { HEAD_RIG, ITEM_MAP, PALETTE } from '../items.mjs'

const V = (p) => new THREE.Vector3(p[0], p[1], p[2])
const materialCache = new Map()
// Geometry creases are modeled by separate folded surfaces. Exported edge
// overlays add significant GLB weight and disappear at avatar size.
const INCLUDE_EDGE_LINES = false

function material(color, options = {}) {
  const key = JSON.stringify([color, options])
  if (materialCache.has(key)) return materialCache.get(key)
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.76,
    metalness: 0.035,
    ...options
  })
  materialCache.set(key, m)
  return m
}

function addMesh(parent, geometry, color, options = {}) {
  const { position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], materialOptions = {}, edges = false, name = '' } = options
  const mesh = new THREE.Mesh(geometry, material(color, materialOptions))
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  mesh.scale.set(...scale)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.name = name
  parent.add(mesh)
  if (edges && INCLUDE_EDGE_LINES) {
    const line = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry, 38),
      new THREE.LineBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: 0.23 })
    )
    line.name = `${name || 'part'}-edge`
    line.renderOrder = 2
    mesh.add(line)
  }
  return mesh
}

function sphere(parent, position, scale, color, options = {}) {
  return addMesh(parent, new THREE.SphereGeometry(1, 32, 20), color, { position, scale, ...options })
}

function cylinder(parent, radiusTop, radiusBottom, height, position, color, options = {}) {
  return addMesh(parent, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 40, 1, false), color, { position, ...options })
}

function torus(parent, radius, tube, position, color, options = {}) {
  return addMesh(parent, new THREE.TorusGeometry(radius, tube, 14, 48), color, { position, ...options })
}

function tube(parent, points, radius, color, options = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(V))
  return addMesh(parent, new THREE.TubeGeometry(curve, 24, radius, 8, false), color, options)
}

function extrude(parent, shape, depth, color, options = {}) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
    curveSegments: 20
  })
  geometry.translate(0, 0, -depth / 2)
  return addMesh(parent, geometry, color, options)
}

function polygonShape(points) {
  const shape = new THREE.Shape()
  shape.moveTo(points[0][0], points[0][1])
  points.slice(1).forEach(([x, y]) => shape.lineTo(x, y))
  shape.closePath()
  return shape
}

function starShape(outer = 0.2, inner = 0.09, points = 5) {
  const shape = new THREE.Shape()
  for (let i = 0; i < points * 2; i++) {
    const a = Math.PI / 2 + i * Math.PI / points
    const r = i % 2 === 0 ? outer : inner
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return shape
}

function anchor(parent, name, position) {
  const node = new THREE.Object3D()
  node.name = name
  node.position.set(...position)
  parent.add(node)
  return node
}

function createPaperBoat(root) {
  const g = new THREE.Group(); g.name = 'paper-boat'
  root.add(g)
  // One wide shallow hull and one offset sail deliberately avoid a three-point
  // crown silhouette. The raised bow/stern read as a boat even at 48px.
  // Phase 2: lower chine and overall X span frozen; only the raised bow/stern
  // top corners are eased inward in Y to clear the existing circular crop.
  extrude(g, polygonShape([[-1.30, 0.92], [-0.91, 0.73], [0.88, 0.73], [1.27, 0.92], [0.84, 0.91], [-0.84, 0.91]]), 0.82, PALETTE.paper, { position: [0, -0.00009, 0], edges: true, name: 'boat-hull' })
  // Phase 2: hull and lowest Y frozen; only the sail apex is lowered.
  extrude(g, polygonShape([[-0.30, 0.94], [0.02, 1.43], [0.55, 0.94]]), 0.16, '#C7DCE2', { position: [0, 0, 0.18], edges: true, name: 'single-paper-sail' })
  extrude(g, polygonShape([[-0.30, 0.94], [0.02, 1.43], [0.04, 0.94]]), 0.18, PALETTE.paper, { position: [0, 0, 0.20], edges: true, name: 'sail-fold-light' })
  extrude(g, polygonShape([[-0.86, 0.87], [0.84, 0.87], [0.76, 0.79], [-0.78, 0.79]]), 0.84, PALETTE.coral, { position: [0, 0, 0.02], name: 'hull-color-band' })
  tube(g, [[-0.83, 0.90, 0.44], [0, 0.85, 0.46], [0.83, 0.90, 0.44]], 0.014, '#8C8174', { name: 'boat-crease' })
}

function createMagnifier(root) {
  const g = new THREE.Group(); g.name = 'magnifier'
  root.add(g)
  // Phase 2: handle and head-band stay fixed; lens top is lowered and the
  // circular rim is modestly reduced without uniformly scaling the hat.
  torus(g, 0.36, 0.058, [0.27, 1.08, 0.66], PALETTE.copper, { edges: false, name: 'lens-rim' })
  addMesh(g, new THREE.CircleGeometry(0.310, 48), PALETTE.glass, {
    position: [0.27, 1.08, 0.655], materialOptions: { transparent: true, opacity: 0.36, roughness: 0.12, metalness: 0, depthWrite: false, side: THREE.DoubleSide }, name: 'lens-glass'
  })
  tube(g, [[0.03, 1.00, 0.57], [-0.22, 0.91, 0.34], [-0.48, 0.91, 0.05]], 0.055, PALETTE.navy, { name: 'head-band' })
  tube(g, [[0.63, 1.02, 0.64], [0.83, 0.83, 0.65], [1.04, 0.65, 0.57]], 0.065, PALETTE.copper, { name: 'handle' })
  cylinder(g, 0.078, 0.085, 0.3, [1.07, 0.61, 0.55], PALETTE.navy, { rotation: [0, 0, -0.72], name: 'handle-grip' })
  tube(g, [[0.12, 1.22, 0.73], [0.22, 1.31, 0.73], [0.34, 1.32, 0.73]], 0.020, PALETTE.white, { name: 'lens-highlight' })
}

function createHourglass(root) {
  const g = new THREE.Group(); g.name = 'hourglass'
  root.add(g)
  cylinder(g, 0.66, 0.69, 0.13, [0, 0.99, 0], PALETTE.copper, { edges: true, name: 'bottom-wood' })
  cylinder(g, 0.55, 0.52, 0.12, [0, 1.34, 0], PALETTE.copper, { edges: true, name: 'top-wood' })
  cylinder(g, 0.57, 0.57, 0.055, [0, 1.075, 0], PALETTE.gold, { name: 'bottom-rim' })
  cylinder(g, 0.46, 0.46, 0.045, [0, 1.272, 0], PALETTE.gold, { name: 'top-rim' })
  // v1 height revision: retain the wide lower dish and narrow waist, but reduce
  // only the upper vessel/stretch. X/Z radii are intentionally unchanged.
  const profile = [
    new THREE.Vector2(0.39, 0), new THREE.Vector2(0.34, 0.035), new THREE.Vector2(0.20, 0.070),
    new THREE.Vector2(0.075, 0.098), new THREE.Vector2(0.065, 0.108),
    new THREE.Vector2(0.075, 0.118), new THREE.Vector2(0.20, 0.146),
    new THREE.Vector2(0.34, 0.180), new THREE.Vector2(0.39, 0.212)
  ]
  addMesh(g, new THREE.LatheGeometry(profile, 40), PALETTE.glass, {
    position: [0, 1.085, 0], materialOptions: { transparent: true, opacity: 0.30, roughness: 0.08, metalness: 0, depthWrite: false, side: THREE.DoubleSide }, name: 'glass-double-cone'
  })
  addMesh(g, new THREE.ConeGeometry(0.25, 0.07, 32), PALETTE.sand, { position: [0, 1.235, 0], rotation: [Math.PI, 0, 0], name: 'upper-sand' })
  addMesh(g, new THREE.ConeGeometry(0.26, 0.06, 32), PALETTE.sand, { position: [0, 1.145, 0], name: 'lower-sand' })
  cylinder(g, 0.018, 0.018, 0.10, [0, 1.19, 0], PALETTE.sand, { name: 'sand-stream' })
  for (const x of [-0.45, 0.45]) {
    for (const z of [-0.25, 0.25]) {
      cylinder(g, 0.032, 0.036, 0.25, [x, 1.20, z], PALETTE.gold, { name: 'post' })
    }
  }
  sphere(g, [0, 1.425, 0], [0.09, 0.045, 0.09], PALETTE.gold, { name: 'top-knob' })
}

function createRainCloud(root) {
  const g = new THREE.Group(); g.name = 'rain-cloud'
  root.add(g)
  const blobs = [
    [-0.65, 1.30, 0.00, 0.40], [-0.32, 1.48, 0.03, 0.48], [0.08, 1.55, -0.02, 0.53],
    [0.48, 1.40, 0.02, 0.43], [0.76, 1.25, -0.03, 0.31], [-0.05, 1.24, 0.10, 0.46]
  ]
  // Phase 2: lower/side cloud masses and all raindrop positions are frozen;
  // upper lobes become shallower to reduce the crown height, not its width.
  const vertical = [0.65, 0.31, 0.33, 0.49, 0.65, 0.70]
  const horizontal = [0.74, 0.96, 0.96, 0.66, 0.82, 1.0]
  blobs.forEach(([x, y, z, r], i) => {
    const inwardX = i === 0 ? x + 0.15 : i === 3 ? x - 0.13 : i === 4 ? x - 0.06 : x
    const radiusY = r * vertical[i]
    const originalBottomY = y - r * 0.88
    const bottomLockedY = originalBottomY + radiusY
    sphere(g, [inwardX, bottomLockedY, z], [r * 1.08 * horizontal[i], radiusY, r], i % 2 ? PALETTE.cloud : PALETTE.cloudDark, { name: `cloud-${i}` })
  })
  const dropShape = new THREE.Shape()
  dropShape.moveTo(0, 0.18)
  dropShape.bezierCurveTo(0.12, 0.02, 0.14, -0.06, 0.10, -0.13)
  dropShape.bezierCurveTo(0.04, -0.23, -0.10, -0.22, -0.14, -0.12)
  dropShape.bezierCurveTo(-0.17, -0.04, -0.10, 0.05, 0, 0.18)
  for (const [x, y, z, s] of [[-0.58, 0.96, 0.91, 0.72], [0.03, 0.88, 0.96, 0.84], [0.60, 0.99, 0.88, 0.66]]) {
    extrude(g, dropShape, 0.10, PALETTE.blue, { position: [x, y, z], scale: [s, s, s], edges: true, name: 'rain-drop' })
  }
}

// 用圆柱布尔切出真实圆窗；避免逐三角形剔除造成锯齿边缘。
function createHelmetShell() {
  const shell = new Brush(new THREE.SphereGeometry(1, 64, 40), material(PALETTE.copper, { metalness: 0.22, roughness: 0.52 }))
  shell.scale.set(1.13, 1.25, 1.03)
  shell.position.set(0, 0.02, 0)
  shell.updateMatrixWorld(true)
  const cutter = new Brush(new THREE.CylinderGeometry(0.615, 0.615, 2.8, 64, 1, false))
  cutter.rotation.x = Math.PI / 2
  cutter.position.set(0, 0.10, 0)
  cutter.updateMatrixWorld(true)
  const evaluator = new Evaluator()
  evaluator.attributes = ['position', 'normal']
  evaluator.useGroups = false
  const result = evaluator.evaluate(shell, cutter, SUBTRACTION)
  result.name = 'open-face-shell'
  result.castShadow = true
  result.receiveShadow = true
  shell.geometry.dispose()
  cutter.geometry.dispose()
  return result
}

function createDiver(root) {
  const g = new THREE.Group(); g.name = 'diver-helmet'
  root.add(g)
  g.add(createHelmetShell())
  torus(g, 0.69, 0.09, [0, 0.10, 0.965], PALETTE.gold, { name: 'window-ring' })
  torus(g, 0.59, 0.025, [0, 0.10, 1.025], PALETTE.navy, { name: 'window-inner-seal' })
  addMesh(g, new THREE.CircleGeometry(0.585, 48), PALETTE.glass, {
    position: [0, 0.10, 1.012], materialOptions: { transparent: true, opacity: 0.16, roughness: 0.06, depthWrite: false, side: THREE.DoubleSide }, name: 'window-glass'
  })
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2
    sphere(g, [Math.cos(a) * 0.69, 0.10 + Math.sin(a) * 0.69, 1.055], [0.045, 0.045, 0.035], PALETTE.navy, { name: 'window-bolt' })
  }
  cylinder(g, 0.72, 0.78, 0.18, [0, -1.03, 0], PALETTE.navy, { name: 'neck-seal' })
  torus(g, 0.76, 0.075, [0, -0.94, 0], PALETTE.gold, { rotation: [Math.PI / 2, 0, 0], name: 'collar-ring' })
  cylinder(g, 0.20, 0.24, 0.25, [0, 1.28, 0], PALETTE.gold, { name: 'top-valve' })
  torus(g, 0.22, 0.045, [0, 1.43, 0], PALETTE.navy, { rotation: [Math.PI / 2, 0, 0], name: 'valve-handle' })
  for (const side of [-1, 1]) {
    cylinder(g, 0.23, 0.23, 0.18, [side * 1.08, -0.08, 0], PALETTE.gold, { rotation: [0, 0, Math.PI / 2], name: 'ear-port' })
    cylinder(g, 0.15, 0.15, 0.20, [side * 1.18, -0.08, 0], PALETTE.navy, { rotation: [0, 0, Math.PI / 2], name: 'ear-cap' })
  }
}

function createRocket(root) {
  const g = new THREE.Group(); g.name = 'rocket'
  g.position.set(0, 0.20, 0)
  root.add(g)
  // v1 height revision: base, band and fins stay at their fitted positions.
  // Only the body/nose above the seat is shortened; no uniform item scale.
  cylinder(g, 0.30, 0.34, 0.18, [0, 1.12, 0], PALETTE.paper, { edges: true, name: 'rocket-body' })
  addMesh(g, new THREE.ConeGeometry(0.31, 0.24, 40), PALETTE.coral, { position: [0, 1.32, 0], edges: true, name: 'nose' })
  cylinder(g, 0.36, 0.36, 0.12, [0, 1.02, 0], PALETTE.navy, { name: 'rocket-base' })
  torus(g, 0.38, 0.055, [0, 0.96, 0], PALETTE.gold, { rotation: [Math.PI / 2, 0, 0], name: 'hat-band' })
  torus(g, 0.145, 0.045, [0, 1.13, 0.337], PALETTE.navy, { scale: [0.72, 0.72, 0.72], name: 'rocket-window-frame' })
  addMesh(g, new THREE.CircleGeometry(0.112, 32), PALETTE.glass, { position: [0, 1.13, 0.346], scale: [0.72, 0.72, 0.72], name: 'rocket-window' })
  for (const side of [-1, 1]) {
    extrude(g, polygonShape([[side * 0.27, 1.24], [side * 0.76, 1.02], [side * 0.31, 1.02]]), 0.20, PALETTE.coral, { position: [0, 0, 0.42], edges: true, name: 'side-fin' })
  }
  extrude(g, polygonShape([[-0.12, 1.04], [0, 0.79], [0.12, 1.04]]), 0.16, PALETTE.gold, { position: [0, 0, -0.23], name: 'rear-fin' })
}

function createLighthouse(root) {
  const g = new THREE.Group(); g.name = 'lighthouse'
  root.add(g)
  // v1 height revision: same wide seat and lower y, shorter tower and lamp.
  cylinder(g, 0.48, 0.61, 0.34, [0, 1.07, 0], PALETTE.paper, { edges: true, name: 'tower' })
  cylinder(g, 0.565, 0.585, 0.13, [0, 1.01, 0], PALETTE.coral, { name: 'stripe-lower' })
  cylinder(g, 0.505, 0.535, 0.12, [0, 1.17, 0], PALETTE.coral, { name: 'stripe-upper' })
  cylinder(g, 0.64, 0.64, 0.10, [0, 1.27, 0], PALETTE.navy, { name: 'gallery' })
  cylinder(g, 0.40, 0.40, 0.18, [0, 1.39, 0], PALETTE.glass, { materialOptions: { transparent: true, opacity: 0.40, roughness: 0.1, depthWrite: false }, name: 'lamp-glass' })
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2
    cylinder(g, 0.023, 0.023, 0.20, [Math.cos(a) * 0.41, 1.39, Math.sin(a) * 0.41], PALETTE.navy, { name: 'lamp-mullion' })
  }
  sphere(g, [0, 1.39, 0], [0.12, 0.10, 0.12], PALETTE.light, { materialOptions: { emissive: PALETTE.gold, emissiveIntensity: 0.65 }, name: 'lamp' })
  addMesh(g, new THREE.ConeGeometry(0.50, 0.16, 40), PALETTE.coral, { position: [0, 1.42, 0], edges: true, name: 'roof' })
  sphere(g, [0, 1.49, 0], [0.045, 0.025, 0.045], PALETTE.gold, { name: 'roof-finial' })
  const beamGeometry = new THREE.ConeGeometry(0.12, 0.48, 32, 1, true)
  addMesh(g, beamGeometry, PALETTE.light, {
    position: [0.64, 1.30, 0], rotation: [0, 0, -Math.PI / 2], materialOptions: { transparent: true, opacity: 0.32, emissive: PALETTE.gold, emissiveIntensity: 0.35, depthWrite: false, side: THREE.DoubleSide }, name: 'light-beam'
  })
  cylinder(g, 0.66, 0.66, 0.08, [0, 0.94, 0], PALETTE.gold, { name: 'hat-brim' })
}

function createMoon(root) {
  const g = new THREE.Group(); g.name = 'moon-cradle'
  root.add(g)
  const shape = new THREE.Shape()
  shape.moveTo(0.40, 0.14)
  shape.bezierCurveTo(-0.40, 0.16, -0.78, -0.30, -0.12, -0.72)
  shape.bezierCurveTo(-0.39, -0.25, -0.18, 0.01, 0.40, 0.14)
  const moon = extrude(g, shape, 0.30, PALETTE.moon, { position: [-0.22, 1.3105, 0.02], rotation: [0, 0, -0.10], edges: true, name: 'crescent' })
  moon.scale.set(1.00, 1.08, 1.08)
  tube(g, [[0.23, 1.4305, 0.18], [0.46, 1.4105, 0.25], [0.60, 1.3605, 0.28], [0.65, 1.3005, 0.28]], 0.024, PALETTE.moonShade, { name: 'star-stem' })
  extrude(g, starShape(0.18, 0.088), 0.10, PALETTE.coral, { position: [0.66, 1.1605, 0.30], rotation: [0, 0, 0.12], edges: true, name: 'single-star' })
}

const FACTORIES = {
  'hat-paper-boat': createPaperBoat,
  'hat-magnifier': createMagnifier,
  'hat-hourglass': createHourglass,
  'hat-rain-cloud': createRainCloud,
  'helm-diver': createDiver,
  'hat-rocket': createRocket,
  'hat-lighthouse': createLighthouse,
  'hat-moon-cradle': createMoon
}

export function createHeadwear(id, withAnchors = true) {
  const item = ITEM_MAP[id]
  if (!item) throw new Error(`Unknown design item: ${id}`)
  const root = new THREE.Group()
  root.name = id
  root.userData = {
    designBatch: 'xingya-headwear-batch1',
    designVersion: '1.0.0',
    prototypeOnly: true,
    slot: 'headwear',
    attach: 'Head',
    transform: item.transform,
    rules: {
      hideSprout: true,
      clearSlots: item.clearSlots,
      suppressVisualSlots: item.suppressVisualSlots,
      hood: item.hoodPolicy,
      restoreSprout: true,
      restoreSuppressedVisuals: ['hair']
    }
  }
  const geometryRoot = new THREE.Group()
  geometryRoot.name = 'Geometry'
  geometryRoot.position.set(...item.transform.translation)
  geometryRoot.rotation.set(...item.transform.rotation)
  geometryRoot.scale.set(...item.transform.scale)
  root.add(geometryRoot)
  FACTORIES[id](geometryRoot)
  if (withAnchors) {
    anchor(root, 'ATTACH_Head', HEAD_RIG.anchors.Head)
    anchor(root, 'ANCHOR_Sprout', HEAD_RIG.anchors.Sprout)
    anchor(root, 'ANCHOR_Glasses', HEAD_RIG.anchors.Glasses)
    anchor(root, 'ANCHOR_EarL', HEAD_RIG.anchors.EarL)
    anchor(root, 'ANCHOR_EarR', HEAD_RIG.anchors.EarR)
  }
  // ATTACH_Head remains at rig origin; transform belongs to Geometry only.
  return root
}

export function createReferenceHead() {
  const root = new THREE.Group(); root.name = 'XingyaReferenceHead'
  const face = new THREE.Group(); face.name = 'Face'; root.add(face)
  sphere(face, [0, -0.03, 0], [1, 1.13, 0.92], PALETTE.skin, { name: 'head' })
  for (const side of [-1, 1]) {
    sphere(face, [side * 1.0, -0.08, 0.03], [0.17, 0.23, 0.13], PALETTE.skinShade, { name: 'ear' })
    const eyeCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(xForEye(side) - 0.11, 0.12, 0.855),
      new THREE.Vector3(xForEye(side), 0.20, 0.89),
      new THREE.Vector3(xForEye(side) + 0.11, 0.12, 0.855)
    )
    addMesh(face, new THREE.TubeGeometry(eyeCurve, 16, 0.025, 8, false), PALETTE.ink, { name: 'happy-eye' })
  }
  const smile = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.13, -0.35, 0.875), new THREE.Vector3(0, -0.48, 0.925), new THREE.Vector3(0.13, -0.35, 0.875)
  )
  addMesh(face, new THREE.TubeGeometry(smile, 20, 0.032, 8, false), PALETTE.coral, { name: 'smile' })

  const hair = new THREE.Group(); hair.name = 'Hair'; root.add(hair)
  const hairCapGeometry = new THREE.SphereGeometry(1.025, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.43)
  addMesh(hair, hairCapGeometry, '#8B6A4F', { position: [0, 0.02, -0.015], scale: [1.02, 1.10, 0.94], name: 'hair-cap' })
  for (const side of [-1, 1]) {
    sphere(hair, [side * 0.84, 0.34, 0.30], [0.20, 0.43, 0.20], '#8B6A4F', { name: 'side-lock' })
  }
  const fringeShape = polygonShape([[-0.73, 0.73], [-0.38, 0.52], [-0.12, 0.66], [0.12, 0.49], [0.38, 0.65], [0.70, 0.74], [0.56, 0.94], [-0.55, 0.95]])
  extrude(hair, fringeShape, 0.12, '#8B6A4F', { position: [0, 0, 0.73], name: 'fringe' })

  const sprout = new THREE.Group(); sprout.name = 'Sprout'; root.add(sprout)
  tube(sprout, [[0.10, 1.05, 0.02], [0.11, 1.30, 0.03], [0.08, 1.45, 0.04]], 0.035, PALETTE.sprout, { name: 'sprout-stem' })
  sphere(sprout, [-0.09, 1.43, 0.05], [0.24, 0.11, 0.10], PALETTE.sproutLight, { rotation: [0, 0, 0.45], name: 'sprout-leaf-l' })
  sphere(sprout, [0.28, 1.49, 0.04], [0.25, 0.12, 0.10], PALETTE.sprout, { rotation: [0, 0, -0.42], name: 'sprout-leaf-r' })

  const glasses = new THREE.Group(); glasses.name = 'Glasses'; root.add(glasses)
  for (const side of [-1, 1]) {
    torus(glasses, 0.235, 0.026, [side * 0.36, 0.10, 0.885], PALETTE.blue, { name: 'round-glasses' })
  }
  tube(glasses, [[-0.125, 0.11, 0.90], [0, 0.14, 0.925], [0.125, 0.11, 0.90]], 0.022, PALETTE.blue, { name: 'glasses-bridge' })

  const ears = new THREE.Group(); ears.name = 'EarAccessories'; root.add(ears)
  for (const side of [-1, 1]) {
    const ear = new THREE.Group(); ear.name = side < 0 ? 'EarL' : 'EarR'; ears.add(ear)
    torus(ear, 0.135, 0.025, [side * 1.03, -0.26, 0.08], PALETTE.gold, { name: 'ear-hoop' })
  }
  anchor(root, 'HeadTop', HEAD_RIG.anchors.HeadTop)
  return root
}

function xForEye(side) { return side * 0.36 }

export async function exportGlb(id) {
  const root = id === 'reference-head' ? createReferenceHead() : createHeadwear(id)
  root.updateMatrixWorld(true)
  const result = await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true, trs: false })
  let binary = ''
  const bytes = new Uint8Array(result)
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  const bounds = new THREE.Box3().setFromObject(root)
  const size = bounds.getSize(new THREE.Vector3())
  const center = bounds.getCenter(new THREE.Vector3())
  return {
    base64: btoa(binary),
    bytes: bytes.byteLength,
    bounds: { min: bounds.min.toArray(), max: bounds.max.toArray(), size: size.toArray(), center: center.toArray() }
  }
}

export function createSceneApi(THREEClass) {
  // Kept as a deterministic hook for future unit tests; rendering uses bundled module scope.
  return { THREE: THREEClass }
}
