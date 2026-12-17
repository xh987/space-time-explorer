/**
 * 旧件程序化模型。所有尺寸来自 legacy-design.js；不加载旧 PNG。
 * 约定：模型面朝 +z，背饰外侧为 -z。
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { legacyFit } from './legacy-design.js'

function mat(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0.03, ...options })
}

function mesh(parent, name, geometry, material, position = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, material)
  object.name = name
  object.position.set(...position)
  object.castShadow = true
  object.receiveShadow = true
  parent.add(object)
  return object
}

function sphere(parent, name, position, scale, material, segments = 24) {
  const object = mesh(parent, name, new THREE.SphereGeometry(1, segments, 16), material, position)
  object.scale.set(...scale)
  return object
}

function box(parent, name, position, size, material, radius = 0) {
  const geometry = radius > 0
    ? new RoundedBoxGeometry(...size, 3, radius)
    : new THREE.BoxGeometry(...size)
  return mesh(parent, name, geometry, material, position)
}

function cylinder(parent, name, position, radiusTop, radiusBottom, height, material, segments = 32, openEnded = false) {
  return mesh(parent, name, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments, 1, openEnded), material, position)
}

function tube(parent, name, points, radius, material, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), closed, 'centripetal')
  return mesh(parent, name, new THREE.TubeGeometry(curve, 28, radius, 8, closed), material)
}

function roundedRectShape(width, height, radius) {
  const x = -width / 2
  const y = -height / 2
  const r = Math.min(radius, width / 2, height / 2)
  const shape = new THREE.Shape()
  shape.moveTo(x + r, y)
  shape.lineTo(x + width - r, y)
  shape.quadraticCurveTo(x + width, y, x + width, y + r)
  shape.lineTo(x + width, y + height - r)
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  shape.lineTo(x + r, y + height)
  shape.quadraticCurveTo(x, y + height, x, y + height - r)
  shape.lineTo(x, y + r)
  shape.quadraticCurveTo(x, y, x + r, y)
  return shape
}

function holedCrownGeometry(radius, height, holeRadius, radialSegments = 48) {
  // 从顶部孔沿球面走到下沿；孔半径是真实几何开口。
  const start = Math.asin(Math.min(0.92, holeRadius / radius))
  const points = []
  for (let index = 0; index <= 18; index += 1) {
    const endAngle = Math.PI / 2 + 0.10
    const theta = start + (endAngle - start) * index / 18
    points.push(new THREE.Vector2(Math.sin(theta) * radius, Math.cos(theta) * height))
  }
  // 从下沿走向顶部孔，保证法线朝外；反向会导致正面被剔除、帽兜从内侧透出。
  return new THREE.LatheGeometry(points.reverse(), radialSegments)
}

function addCrownHoleRim(parent, name, radius, y, z, material) {
  const rim = mesh(parent, name, new THREE.TorusGeometry(radius, 0.012, 8, 32), material, [0.02, y, z])
  rim.rotation.x = Math.PI / 2
  rim.scale.y = 0.82
  return rim
}

function applyRoot(group, fit) {
  group.position.set(...fit.position)
  group.rotation.set(...fit.rotation)
  group.scale.set(...fit.scale)
  group.userData.fit = fit
  return group
}

function buildGlasses(item, fit) {
  const group = new THREE.Group()
  const frame = mat(fit.color, { metalness: 0.24, roughness: 0.38 })
  const lens = mat(fit.lensColor, {
    transparent: true, opacity: fit.lensOpacity, roughness: 0.16,
    metalness: 0.04, side: THREE.DoubleSide, depthWrite: false
  })
  const screw = mat('#c8ad72', { metalness: 0.45, roughness: 0.32 })
  const z = fit.z

  for (const side of [-1, 1]) {
    const x = side * fit.centerX
    if (item.id === 'glass-round') {
      const rim = mesh(group, `round-rim-${side}`, new THREE.TorusGeometry(fit.radius, fit.tube, 9, 40), frame, [x, 0, z])
      rim.scale.y = 1.02
      mesh(group, `round-lens-${side}`, new THREE.CircleGeometry(fit.radius - fit.tube * 1.4, 40), lens, [x, 0, z - 0.006])
    } else {
      const shape = roundedRectShape(fit.width, fit.height, fit.corner)
      const points = shape.getPoints(10).map((point) => new THREE.Vector3(x + point.x, point.y, z))
      tube(group, `square-rim-${side}`, points, fit.frame, frame, true)
      mesh(group, `square-lens-${side}`, new THREE.ShapeGeometry(shape, 16), lens, [x, 0, z - 0.007])
    }
    tube(group, `temple-${side}`, [
      [side * (fit.centerX + (item.id === 'glass-round' ? fit.radius : fit.width / 2) - 0.006), 0.018, z - 0.025],
      [side * 0.505, 0.035, 0.65],
      [side * 0.565, 0.012, 0.38],
      [side * 0.595, -0.025, 0.16],
      [side * 0.585, -0.055, fit.templeEndZ]
    ], 0.0105, frame)
    sphere(group, `hinge-${side}`, [side * 0.433, 0.02, z - 0.005], [0.018, 0.014, 0.014], screw, 16)
    const pad = sphere(group, `nose-pad-${side}`, [side * 0.105, -0.035, z + 0.006], [0.022, 0.034, 0.012], lens, 16)
    pad.rotation.z = side * -0.25
  }
  tube(group, 'glasses-bridge', [
    [-0.135, fit.bridgeY - 0.008, z + 0.008],
    [-0.065, fit.bridgeY + 0.022, z + 0.022],
    [0, fit.bridgeY + 0.026, z + 0.026],
    [0.065, fit.bridgeY + 0.022, z + 0.022],
    [0.135, fit.bridgeY - 0.008, z + 0.008]
  ], 0.0115, frame)
  return group
}

function buildBackpack(fit) {
  const group = new THREE.Group()
  const cloth = mat(fit.color, { roughness: 0.82 })
  const edge = mat('#493a31', { roughness: 0.8 })
  const pocket = mat('#765034', { roughness: 0.84 })
  const stitch = mat('#c49a64', { roughness: 0.75 })
  const metal = mat('#d0ae67', { metalness: 0.35, roughness: 0.38 })
  const w = fit.width
  const h = fit.height
  const d = fit.depth

  box(group, 'pack-body', [0, 0, 0], [w, h, d], cloth, 0.085)
  box(group, 'pack-bottom-binding', [0, -h / 2 + 0.035, -0.012], [w - 0.055, 0.055, d + 0.006], edge, 0.025)
  // 两个竖袋位于背包装饰外侧（-z），不是朝向角色背部。
  for (const side of [-1, 1]) {
    box(group, `side-pocket-${side}`, [side * 0.205, -0.035, -d / 2 - 0.026], [0.145, 0.385, 0.072], pocket, 0.052)
    box(group, `pocket-binding-${side}`, [side * 0.205, 0.142, -d / 2 - 0.064], [0.142, 0.034, 0.018], edge, 0.012)
    tube(group, `pocket-stitch-${side}`, [
      [side * 0.205, 0.115, -d / 2 - 0.068],
      [side * 0.205, -0.03, -d / 2 - 0.071],
      [side * 0.205, -0.185, -d / 2 - 0.06]
    ], 0.005, stitch)
    box(group, `pack-side-compression-${side}`, [side * 0.315, -0.10, -0.055], [0.035, 0.055, 0.22], edge, 0.012)
  }
  box(group, 'rear-cross-strap', [0, -0.18, -d / 2 - 0.069], [0.52, 0.036, 0.025], edge, 0.01)
  box(group, 'rear-buckle', [0, -0.18, -d / 2 - 0.087], [0.085, 0.064, 0.025], metal, 0.012)
  box(group, 'rear-buckle-inner', [0, -0.18, -d / 2 - 0.102], [0.041, 0.027, 0.009], edge, 0.006)
  tube(group, 'top-handle', [
    [-0.145, h / 2 - 0.015, -0.025],
    [-0.13, h / 2 + 0.09, -0.035],
    [0, h / 2 + 0.115, -0.04],
    [0.13, h / 2 + 0.09, -0.035],
    [0.145, h / 2 - 0.015, -0.025]
  ], 0.025, edge)
  for (const side of [-1, 1]) {
    // z 从负到正跨过肩点；末端落在前胸上衣外侧。
    tube(group, `shoulder-strap-${side}`, [
      [side * 0.22, 0.28, 0.25],
      [side * 0.42, 0.38, 0.85],
      [side * 0.64, 0.43, 1.50],
      [side * 0.62, 0.28, 1.62],
      [side * 0.50, 0.00, 1.42],
      [side * 0.38, -0.26, 1.35]
    ], fit.strapRadius, edge)
    box(group, `strap-adjuster-${side}`, [side * 0.46, -0.04, 1.56], [0.068, 0.085, 0.026], metal, 0.009)
  }
  return group
}

function buildCap(fit) {
  const group = new THREE.Group()
  const cloth = mat(fit.color, { roughness: 0.84 })
  const dark = mat('#293d60', { roughness: 0.82 })
  const seam = mat('#91add0', { roughness: 0.8 })
  const ivory = mat('#f4ead6', { roughness: 0.72 })

  const band = cylinder(group, 'cap-band', [0, -0.045, 0], fit.crownRadius * 0.985, fit.crownRadius + 0.018, fit.bandHeight, dark, 48, true)
  band.scale.z = fit.crownDepth / fit.crownRadius
  const dome = mesh(group, 'cap-dome-with-sprout-port', holedCrownGeometry(fit.crownRadius, fit.crownHeight, fit.sproutHoleRadius), cloth, [0, 0, 0])
  dome.scale.z = fit.crownDepth / fit.crownRadius
  const holeY = Math.sqrt(1 - (fit.sproutHoleRadius / fit.crownRadius) ** 2) * fit.crownHeight
  addCrownHoleRim(group, 'cap-sprout-port-rim', fit.sproutHoleRadius, holeY, 0, seam)
  const brim = sphere(group, 'cap-brim', [0, fit.brimY, fit.brimZ - 0.10], [fit.brimWidth / 2, 0.033, fit.brimLength], cloth, 32)
  brim.rotation.x = -0.055
  const underside = sphere(group, 'cap-brim-underside', [0, fit.brimY - 0.022, fit.brimZ + 0.008], [fit.brimWidth / 2 - 0.012, 0.017, fit.brimLength - 0.012], dark, 32)
  underside.rotation.x = -0.055
  tube(group, 'cap-ivory-side-mark', [
    [-0.30, 0.005, 0.438],
    [-0.30, 0.055, 0.455],
    [-0.29, 0.105, 0.44]
  ], 0.012, ivory)
  sphere(group, 'cap-back-button', [0, 0.07, -0.525], [0.035, 0.035, 0.018], dark, 16)
  return group
}

function boardShape(size) {
  // 嫩芽采用显隐规则避让，方板保持旧素材的完整方形识别轮廓。
  return roundedRectShape(size, size, 0.018)
}

function buildGraduate(fit) {
  const group = new THREE.Group()
  const navy = mat(fit.color, { roughness: 0.8 })
  const edge = mat('#172238', { roughness: 0.82 })
  const gold = mat('#d7ae58', { metalness: 0.32, roughness: 0.4 })

  const graduateBand = cylinder(group, 'graduate-cap-band', [0, -0.04, 0], fit.capRadius * 0.985, fit.capRadius + 0.018, 0.14, navy, 48, true)
  graduateBand.scale.z = fit.capDepth / fit.capRadius
  const graduateDome = mesh(group, 'graduate-dome-with-sprout-port', holedCrownGeometry(fit.capRadius, fit.capHeight, fit.sproutHoleRadius), navy)
  graduateDome.scale.z = fit.capDepth / fit.capRadius
  const holeY = Math.sqrt(1 - (fit.sproutHoleRadius / fit.capRadius) ** 2) * fit.capHeight
  addCrownHoleRim(group, 'graduate-sprout-port-rim', fit.sproutHoleRadius, holeY, 0, edge)
  const graduateRim = cylinder(group, 'graduate-band-rim', [0, -0.13, 0], fit.capRadius + 0.018, fit.capRadius + 0.018, 0.035, edge, 48, true)
  graduateRim.scale.z = fit.capDepth / fit.capRadius
  const boardGroup = new THREE.Group()
  boardGroup.name = 'graduate-board-group'
  boardGroup.position.set(0, fit.boardY, fit.boardZ)
  boardGroup.rotation.x = fit.boardTiltX
  group.add(boardGroup)
  const boardOutline = boardShape(fit.boardSize)
  const sproutHole = new THREE.Path()
  sproutHole.absarc(0.02, -fit.sproutHoleZ, fit.sproutHoleRadius * 0.82, 0, Math.PI * 2, true)
  boardOutline.holes.push(sproutHole)
  const geometry = new THREE.ExtrudeGeometry(boardOutline, {
    depth: fit.boardThickness, bevelEnabled: true, bevelSegments: 2,
    bevelSize: 0.008, bevelThickness: 0.006, curveSegments: 20
  })
  const board = mesh(boardGroup, 'graduate-square-board-with-sprout-slot', geometry, navy)
  board.rotation.x = Math.PI / 2
  tube(boardGroup, 'graduate-board-gold-edge', [
    [-fit.boardSize / 2 + 0.025, 0.004, fit.boardSize / 2 - 0.025],
    [0, 0.004, fit.boardSize / 2 - 0.018],
    [fit.boardSize / 2 - 0.025, 0.004, fit.boardSize / 2 - 0.025]
  ], 0.009, gold)
  sphere(boardGroup, 'graduate-tassel-button', [fit.tasselX, 0.025, fit.tasselZ], [0.055, 0.025, 0.055], gold, 20)
  tube(group, 'graduate-tassel-cord', [
    [fit.tasselX, fit.boardY + 0.018, fit.tasselZ],
    [fit.tasselX - 0.04, fit.boardY + 0.025, fit.tasselZ + 0.04],
    [fit.tasselX, fit.boardY + 0.005, fit.tasselZ],
    [fit.tasselX - 0.015, 0.075, fit.tasselZ + 0.025],
    [fit.tasselX - 0.02, -0.055, fit.tasselZ + 0.035]
  ], 0.0105, gold)
  const tassel = cylinder(group, 'graduate-tassel', [fit.tasselX - 0.02, -0.14, fit.tasselZ + 0.04], 0.035, 0.058, 0.18, gold, 18)
  tassel.rotation.z = -0.08
  for (let index = -1; index <= 1; index += 1) {
    tube(group, `tassel-thread-${index + 1}`, [
      [fit.tasselX - 0.02 + index * 0.018, -0.07, fit.tasselZ + 0.075],
      [fit.tasselX - 0.025 + index * 0.023, -0.215, fit.tasselZ + 0.078]
    ], 0.0045, mat('#b9893d', { roughness: 0.7 }))
  }
  return group
}

export function buildLegacyModel(item) {
  const fit = legacyFit(item.id)
  if (!fit) return null
  let object
  if (item.id === 'glass-round' || item.id === 'glass-square') object = buildGlasses(item, fit)
  else if (item.id === 'back-pack') object = buildBackpack(fit)
  else if (item.id === 'hat-cap') object = buildCap(fit)
  else if (item.id === 'hat-graduate') object = buildGraduate(fit)
  else return null
  object.name = `wear-${item.id}`
  object.userData.itemId = item.id
  object.userData.slot = fit.slot
  object.userData.visibility = fit.visibility
  return applyRoot(object, fit)
}
