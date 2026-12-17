/**
 * 星芽旧件 A 档其余头饰 · 程序化低模。
 * 只读取 legacy-hat-design.js，不加载 PNG，不访问或修改基础 GLB / 嫩芽节点。
 * 所有模型面朝 +z；根变换由 HAT_DESIGNS 给出。
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { HAT_DESIGNS } from './legacy-hat-design.js'

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: 0.76, metalness: 0.025, ...options
  })
}

function addMesh(parent, name, geometry, mat, position = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, mat)
  object.name = name
  object.position.set(...position)
  object.castShadow = true
  object.receiveShadow = true
  if (parent) parent.add(object)
  return object
}

function sphere(parent, name, position, scale, mat, segments = 20) {
  const object = addMesh(
    parent, name, new THREE.SphereGeometry(1, segments, 14), mat, position
  )
  object.scale.set(...scale)
  return object
}

function box(parent, name, position, size, mat, radius = 0.025) {
  const safeRadius = Math.max(0.0001, Math.min(radius, ...size.map((v) => v * 0.45)))
  const geometry = radius > 0
    ? new RoundedBoxGeometry(...size, 3, safeRadius)
    : new THREE.BoxGeometry(...size)
  return addMesh(parent, name, geometry, mat, position)
}

function tube(parent, name, points, radius, mat, options = {}) {
  const { closed = false, segments = 32, radialSegments = 8 } = options
  const vectors = points.map((point) => new THREE.Vector3(...point))
  const curve = new THREE.CatmullRomCurve3(vectors, closed, 'centripetal')
  return addMesh(
    parent, name,
    new THREE.TubeGeometry(curve, segments, radius, radialSegments, closed), mat
  )
}

function extrudedPolygon(points, depth, bevel = 0.006) {
  const shape = new THREE.Shape()
  shape.moveTo(points[0][0], points[0][1])
  for (let index = 1; index < points.length; index += 1) {
    shape.lineTo(points[index][0], points[index][1])
  }
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSegments: 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 8
  })
  geometry.translate(0, 0, -depth / 2)
  geometry.computeVertexNormals()
  return geometry
}

function roundedRectangle(width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2)
  const x = -width / 2
  const y = 0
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

function extrudedShape(shape, depth, bevel = 0.006) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSegments: 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 10
  })
  geometry.translate(0, 0, -depth / 2)
  geometry.computeVertexNormals()
  return geometry
}

function beretDomeGeometry(rx, ry, rz, holeRadius) {
  const thetaStart = Math.asin(Math.min(0.9, holeRadius / rx))
  const points = []
  const rows = 20
  for (let index = 0; index <= rows; index += 1) {
    const theta = thetaStart + (Math.PI / 2 - thetaStart) * index / rows
    points.push(new THREE.Vector2(Math.sin(theta) * rx, Math.cos(theta) * ry))
  }
  const geometry = new THREE.LatheGeometry(points.reverse(), 48)
  geometry.scale(1, 1, rz / rx)
  return geometry
}

function beretSurfaceY(fit, x, z) {
  const q = (x / fit.radiusX) ** 2 + (z / fit.radiusZ) ** 2
  return fit.radiusY * Math.sqrt(Math.max(0.0001, 1 - q)) + 0.012
}

function addBeretPlaid(group, fit, lineMaterial) {
  const hole = fit.sproutHoleRadius + 0.035
  const addRun = (name, samples) => {
    if (samples.length < 2) return
    tube(group, name, samples, 0.0075, lineMaterial, { segments: 18, radialSegments: 6 })
  }
  // 三组纵向与三组横向凸线；靠近真实出芽孔时断开，而不是覆盖孔口。
  const offsets = [-0.36, 0, 0.36]
  offsets.forEach((offset, lineIndex) => {
    for (const direction of ['z', 'x']) {
      let run = []
      let runIndex = 0
      const limit = direction === 'z'
        ? fit.radiusZ * Math.sqrt(Math.max(0, 1 - (offset / fit.radiusX) ** 2)) * 0.88
        : fit.radiusX * Math.sqrt(Math.max(0, 1 - (offset / fit.radiusZ) ** 2)) * 0.88
      for (let step = 0; step <= 32; step += 1) {
        const v = -limit + limit * 2 * step / 32
        const x = direction === 'z' ? offset : v
        const z = direction === 'z' ? v : offset
        const inHole = x * x + z * z < hole * hole
        if (inHole) {
          addRun(`beret-plaid-${direction}-${lineIndex}-${runIndex}`, run)
          run = []
          runIndex += 1
        } else {
          run.push([x, beretSurfaceY(fit, x, z), z])
        }
      }
      addRun(`beret-plaid-${direction}-${lineIndex}-${runIndex}`, run)
    }
  })
}

function buildBeret(id, fit) {
  const group = new THREE.Group()
  const cloth = material(fit.color, { roughness: 0.94, side: THREE.DoubleSide })
  const band = material(fit.bandColor, { roughness: 0.92 })
  const stem = material(fit.stemColor, { roughness: 0.9 })
  const tilt = new THREE.Group()
  tilt.name = 'beret-soft-tilt-group'
  tilt.rotation.z = fit.tiltZ
  group.add(tilt)

  const domeGeometry = beretDomeGeometry(
    fit.radiusX, fit.radiusY, fit.radiusZ, fit.sproutHoleRadius
  )
  addMesh(tilt, `${id}-dome-true-sprout-hole`, domeGeometry, cloth)
  const holeY = Math.sqrt(1 - (fit.sproutHoleRadius / fit.radiusX) ** 2) * fit.radiusY
  const rim = addMesh(
    tilt, 'beret-sprout-hole-binding',
    new THREE.TorusGeometry(fit.sproutHoleRadius, 0.014, 8, 40), band,
    [0, holeY, 0]
  )
  rim.rotation.x = Math.PI / 2
  rim.scale.y = fit.radiusZ / fit.radiusX

  const lowerBand = addMesh(
    tilt, 'beret-rounded-band',
    new THREE.TorusGeometry(fit.bandRadius, fit.bandTube, 9, 48), band,
    [0, fit.bandY, 0]
  )
  lowerBand.rotation.x = Math.PI / 2
  lowerBand.scale.y = fit.radiusZ / fit.radiusX
  const stemX = 0.34
  const stemY = beretSurfaceY(fit, stemX, 0)
  const topStem = sphere(tilt, 'beret-small-stem', [stemX, stemY + 0.035, 0],
    [0.045, 0.065, 0.04], stem, 16)
  topStem.rotation.z = -0.22

  if (id === 'hat-beret2') {
    const plaid = material(fit.plaidColor, { roughness: 0.94 })
    const cross = material(fit.plaidCrossColor, { roughness: 0.94 })
    addBeretPlaid(tilt, fit, plaid)
    // 少量浅色细线形成深蓝格纹的交叉节点，不使用贴图或 PNG。
    for (const [index, x] of [-0.18, 0.18].entries()) {
      const z = index === 0 ? -0.20 : 0.20
      const y = beretSurfaceY(fit, x, z) + 0.006
      tube(tilt, `beret2-light-cross-${index}`, [
        [x - 0.10, y, z], [x, y + 0.008, z + 0.025], [x + 0.10, y, z]
      ], 0.005, cross, { segments: 12, radialSegments: 6 })
    }
  }
  return group
}

function buildCrown(fit) {
  const group = new THREE.Group()
  const gold = material(fit.color, { metalness: 0.42, roughness: 0.34 })
  const deepGold = material(fit.metalColor, { metalness: 0.46, roughness: 0.32 })
  const gem = material(fit.gemColor, { metalness: 0.12, roughness: 0.28 })
  const radiusZ = fit.bandRadius * fit.bandDepthScale
  const arcPoints = []
  for (let index = 0; index <= 36; index += 1) {
    const angle = -fit.arc + fit.arc * 2 * index / 36
    arcPoints.push([
      Math.sin(angle) * fit.bandRadius,
      fit.bandY,
      Math.cos(angle) * radiusZ
    ])
  }
  tube(group, 'crown-front-open-band', arcPoints, 0.055, deepGold,
    { segments: 48, radialSegments: 9 })
  for (const edge of [-0.045, 0.085]) {
    const points = arcPoints.map(([x, , z]) => [x, fit.bandY + edge, z])
    tube(group, `crown-band-rim-${edge}`, points, 0.018, gold,
      { segments: 40, radialSegments: 7 })
  }

  const tips = [
    { angle: -0.72, height: fit.sideHeight, width: 0.29 },
    { angle: 0, height: fit.centerHeight, width: 0.32 },
    { angle: 0.72, height: fit.sideHeight, width: 0.29 }
  ]
  tips.forEach((tip, index) => {
    const spike = new THREE.Group()
    spike.name = `crown-point-${index + 1}`
    spike.position.set(
      Math.sin(tip.angle) * fit.bandRadius,
      fit.bandY + 0.055,
      Math.cos(tip.angle) * radiusZ
    )
    spike.rotation.y = tip.angle
    group.add(spike)
    const geometry = extrudedPolygon([
      [-tip.width / 2, 0], [0, tip.height], [tip.width / 2, 0]
    ], 0.055, 0.008)
    addMesh(spike, `crown-triangular-spike-${index + 1}`, geometry, gold)
    sphere(spike, `crown-tip-bead-${index + 1}`, [0, tip.height, 0],
      [0.032, 0.032, 0.028], deepGold, 16)
  })
  const jewel = addMesh(group, 'crown-center-gem', new THREE.OctahedronGeometry(0.067, 0),
    gem, [0, fit.bandY + 0.018, radiusZ + 0.052])
  jewel.scale.set(1, 1, 0.48)
  for (const side of [-1, 1]) {
    sphere(group, `crown-side-rivet-${side}`,
      [side * 0.29, fit.bandY + 0.018, Math.cos(0.5) * radiusZ + 0.04],
      [0.025, 0.025, 0.018], deepGold, 14)
  }
  return group
}

function headphoneBand(group, mat, name) {
  const points = [
    [-0.76, -0.58, 0.20],
    [-0.72, -0.12, 0.10],
    [-0.50, 0.25, -0.02],
    [0, 0.39, -0.08],
    [0.50, 0.25, -0.02],
    [0.72, -0.12, 0.10],
    [0.76, -0.58, 0.20]
  ]
  return tube(group, name, points, 0.044, mat, { segments: 44, radialSegments: 9 })
}

function addEarCups(group, fit, rootPosition, shellMat, cushionMat, accentMat, prefix) {
  const rootY = rootPosition[1]
  const rootZ = rootPosition[2]
  for (const side of [-1, 1]) {
    const anchor = new THREE.Group()
    anchor.name = `${prefix}-anchor-${side}`
    anchor.position.set(side * fit.earX, fit.earY - rootY, fit.earZ - rootZ)
    group.add(anchor)
    sphere(anchor, `${prefix}-hinge-${side}`, [0, 0, 0],
      [0.075, 0.09, 0.07], cushionMat, 16)

    const cup = new THREE.Group()
    cup.name = `${prefix}-ear-cup-${side}`
    cup.position.set(side * fit.cupX, fit.cupY - rootY, fit.cupZ - rootZ)
    cup.rotation.z = side * 0.035
    group.add(cup)
    box(cup, `${prefix}-rounded-shell-${side}`, [0, 0, 0],
      [fit.cupWidth, fit.cupHeight, fit.cupDepth], shellMat, 0.075)
    box(cup, `${prefix}-inner-cushion-${side}`, [-side * 0.083, 0, -0.012],
      [0.045, fit.cupHeight * 0.76, fit.cupDepth * 0.78], cushionMat, 0.055)
    sphere(cup, `${prefix}-outer-accent-${side}`, [side * 0.096, 0, 0.012],
      [0.025, 0.092, 0.092], accentMat, 18)
    tube(group, `${prefix}-slider-${side}`, [
      [side * fit.earX, fit.earY - rootY + 0.04, fit.earZ - rootZ],
      [side * ((fit.earX + fit.cupX) / 2), fit.cupY - rootY + 0.24,
        (fit.earZ + fit.cupZ) / 2 - rootZ],
      [side * fit.cupX, fit.cupY - rootY + fit.cupHeight / 2 - 0.02,
        fit.cupZ - rootZ]
    ], 0.025, cushionMat, { segments: 18, radialSegments: 7 })
  }
}

function buildPhones(fit, rootPosition) {
  const group = new THREE.Group()
  const band = material(fit.bandColor, { roughness: 0.68 })
  const cushion = material(fit.cushionColor, { roughness: 0.9 })
  const shell = material(fit.color, { roughness: 0.56, metalness: 0.08 })
  const accent = material(fit.accentColor, { roughness: 0.42 })
  headphoneBand(group, band, 'phones-over-crown-band')
  addEarCups(group, fit, rootPosition, shell, cushion, accent, 'phones')
  return group
}

function hoodRimPoint(fit, angle) {
  const s = Math.sin(angle)
  const c = Math.cos(angle)
  const vertical = s >= 0 ? fit.ringTopY : fit.ringBottomY
  const z = s >= 0
    ? THREE.MathUtils.lerp(fit.ringSideZ, fit.ringTopZ, s ** 0.65)
    : THREE.MathUtils.lerp(fit.ringSideZ, fit.ringBottomZ, (-s) ** 0.65)
  return [c * fit.ringRadiusX, vertical * Math.abs(s) ** 0.72, z]
}

function hoodBackShellGeometry(fit) {
  const segments = 56
  const rings = 14
  const positions = []
  const indices = []
  for (let row = 0; row <= rings; row += 1) {
    const t = row / rings
    const shrink = Math.cos(t * Math.PI / 2)
    const depth = Math.sin(t * Math.PI / 2)
    for (let column = 0; column <= segments; column += 1) {
      const angle = column / segments * Math.PI * 2
      const rim = hoodRimPoint(fit, angle)
      const bulge = Math.sin(Math.PI * t) * fit.shellBulge * (0.45 + 0.55 * Math.abs(Math.cos(angle)))
      positions.push(
        rim[0] * shrink,
        THREE.MathUtils.lerp(rim[1], fit.shellBackY - fit.position[1], t) + bulge,
        rim[2] * (1 - t) + fit.shellBackZ * depth
      )
    }
  }
  for (let row = 0; row < rings; row += 1) {
    for (let column = 0; column < segments; column += 1) {
      const a = row * (segments + 1) + column
      const b = a + 1
      const c = a + segments + 1
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function buildHood(fit) {
  const group = new THREE.Group()
  const cloth = material(fit.color, { roughness: 0.94, side: THREE.DoubleSide })
  const edge = material(fit.edgeColor, { roughness: 0.94 })
  const seam = material(fit.seamColor, { roughness: 0.9 })
  const rimPoints = []
  for (let index = 0; index < 64; index += 1) {
    rimPoints.push(hoodRimPoint(fit, index / 64 * Math.PI * 2))
  }
  tube(group, 'hood-open-face-thick-rim', rimPoints, fit.ringTube, edge,
    { closed: true, segments: 96, radialSegments: 10 })

  addMesh(group, 'hood-back-and-side-shell-open-front', hoodBackShellGeometry(fit), cloth)

  // 下颌两侧的短连接带只沿开口下外侧走，不增加横跨脸部的布片。
  for (const side of [-1, 1]) {
    tube(group, `hood-jaw-side-binding-${side}`, [
      [side * 0.76, -0.62, 0.52],
      [side * 0.72, -0.88, 0.61],
      [side * 0.54, -1.00, 0.68]
    ], 0.065, cloth, { segments: 20, radialSegments: 8 })
    tube(group, `hood-side-seam-${side}`, [
      [side * 0.82, -0.10, 0.36],
      [side * 0.84, -0.43, 0.39],
      [side * 0.73, -0.73, 0.50]
    ], 0.012, seam, { segments: 20, radialSegments: 6 })
  }
  return group
}

function headbandArc(name, radius, mat) {
  const points = [
    [-0.61, -0.18, 0.30],
    [-0.50, 0.06, 0.43],
    [-0.27, 0.20, 0.51],
    [0, 0.245, 0.54],
    [0.27, 0.20, 0.51],
    [0.50, 0.06, 0.43],
    [0.61, -0.18, 0.30]
  ]
  return tube(null, name, points, radius, mat, { segments: 40, radialSegments: 8 })
}

function buildBunny(fit) {
  const group = new THREE.Group()
  const band = material(fit.color, { roughness: 0.9 })
  const cream = material(fit.earColor, { roughness: 0.92 })
  const pink = material(fit.innerEarColor, { roughness: 0.92 })
  const arc = headbandArc('bunny-covered-headband', fit.bandRadius, band)
  group.add(arc)

  for (const side of [-1, 1]) {
    const ear = new THREE.Group()
    ear.name = `bunny-ear-${side}`
    ear.position.set(side * fit.earX, fit.earBaseY, fit.earZ)
    ear.rotation.z = -side * 0.15
    group.add(ear)
    const outer = extrudedShape(
      roundedRectangle(fit.earWidth, fit.earHeight, fit.earWidth * 0.30), 0.04, 0.008
    )
    addMesh(ear, `bunny-outer-ear-${side}`, outer, cream)
    const inner = extrudedShape(
      roundedRectangle(fit.earWidth * 0.52, fit.earHeight * 0.70, fit.earWidth * 0.20),
      0.012, 0.004
    )
    addMesh(ear, `bunny-pink-inner-ear-${side}`, inner, pink,
      [0, fit.earHeight * 0.10, 0.029])
  }
  return group
}

function catEarGeometry(width, height, inset = 0) {
  const w = width - inset * 2
  const h = height - inset
  return extrudedPolygon([
    [-w / 2, inset],
    [-w * 0.10, h],
    [w / 2, inset + height * 0.08]
  ], 0.045, 0.007)
}

function buildCat(fit, rootPosition) {
  const group = new THREE.Group()
  const navy = material(fit.color, { roughness: 0.74 })
  const pink = material(fit.innerEarColor, { roughness: 0.86 })
  const cushion = material(fit.cushionColor, { roughness: 0.9 })
  const accent = material(fit.accentColor, { roughness: 0.62 })
  const arc = headbandArc('cat-headset-band', 0.043, navy)
  group.add(arc)
  for (const side of [-1, 1]) {
    const ear = new THREE.Group()
    ear.name = `cat-ear-${side}`
    ear.position.set(side * 0.30, fit.earBaseY, fit.earBaseZ)
    ear.rotation.z = -side * 0.18
    group.add(ear)
    addMesh(ear, `cat-outer-triangle-${side}`,
      catEarGeometry(fit.earWidth, fit.earHeight), navy)
    addMesh(ear, `cat-pink-inner-triangle-${side}`,
      catEarGeometry(fit.earWidth * 0.58, fit.earHeight * 0.58), pink,
      [0, fit.earHeight * 0.15, 0.034])
  }
  addEarCups(group, fit, rootPosition, navy, cushion, accent, 'cat')
  return group
}

function curvedBandGeometry(radiusX, radiusZ, centerZ, topY, bottomY, arc, segments = 48) {
  const positions = []
  const indices = []
  for (let row = 0; row < 2; row += 1) {
    const y = row === 0 ? topY : bottomY
    for (let index = 0; index <= segments; index += 1) {
      const angle = -arc + arc * 2 * index / segments
      positions.push(Math.sin(angle) * radiusX, y, Math.cos(angle) * radiusZ + centerZ)
    }
  }
  for (let index = 0; index < segments; index += 1) {
    const a = index
    const b = index + 1
    const c = index + segments + 1
    const d = c + 1
    indices.push(a, c, b, b, c, d)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function buildKnight(fit) {
  const group = new THREE.Group()
  const steel = material(fit.color, { metalness: 0.30, roughness: 0.44, side: THREE.DoubleSide })
  const navy = material(fit.bandColor, { roughness: 0.68, side: THREE.DoubleSide })
  const silver = material(fit.silverColor, { metalness: 0.48, roughness: 0.32 })
  const gold = material(fit.goldColor, { metalness: 0.44, roughness: 0.34 })
  const red = material(fit.plumeColor, { roughness: 0.88 })

  const thetaStart = Math.asin(Math.min(0.9, fit.sproutHoleRadius / fit.radiusX))
  const domeGeometry = new THREE.SphereGeometry(
    1, 40, 18, 0, Math.PI * 2, thetaStart, Math.PI / 2 - thetaStart
  )
  const dome = addMesh(group, 'knight-dome-true-sprout-hole', domeGeometry, steel,
    [0, 0, fit.domeCenterZ])
  dome.scale.set(fit.radiusX, fit.radiusY, fit.radiusZ)

  const band = addMesh(group, 'knight-dark-front-band',
    curvedBandGeometry(fit.radiusX * 1.012, fit.radiusZ * 1.012, fit.domeCenterZ,
      0.015, -0.18, 1.30), navy)
  band.name = 'knight-dark-front-band'
  const silverPoints = []
  for (let index = 0; index <= 28; index += 1) {
    const angle = -0.53 + 0.53 * 2 * index / 28
    silverPoints.push([
      Math.sin(angle) * fit.radiusX * 1.025,
      -0.092,
      Math.cos(angle) * fit.radiusZ * 1.025 + fit.domeCenterZ + 0.012
    ])
  }
  tube(group, 'knight-silver-brow-stripe', silverPoints, 0.014, silver,
    { segments: 32, radialSegments: 7 })
  sphere(group, 'knight-gold-forehead-boss',
    [0, 0.095, fit.radiusZ + fit.domeCenterZ + 0.012],
    [0.055, 0.055, 0.014], gold, 18)

  for (const side of [-1, 1]) {
    const guard = box(group, `knight-cheek-guard-${side}`,
      [side * fit.radiusX * 1.01, -0.34, 0.25],
      [0.18, 0.40, 0.23], steel, 0.045)
    guard.rotation.z = side * 0.10
    tube(group, `knight-cheek-ridge-${side}`, [
      [side * fit.radiusX * 1.02, -0.17, 0.37],
      [side * fit.radiusX * 1.04, -0.36, 0.38],
      [side * fit.radiusX * 0.98, -0.51, 0.34]
    ], 0.012, silver, { segments: 16, radialSegments: 6 })
  }

  const plumeShape = [
    [0.27, 0.39], [0.20, 0.59], [0.04, 0.72], [-0.17, 0.64],
    [-0.28, 0.42], [-0.08, 0.47], [0.08, 0.44]
  ]
  const plumeGeometry = extrudedPolygon(plumeShape, 0.075, 0.010)
  addMesh(group, 'knight-red-plume', plumeGeometry, red, [0, 0, 0.20])
  return group
}

function buildHat(id, fit) {
  if (id === 'hat-beret' || id === 'hat-beret2') return buildBeret(id, fit)
  if (id === 'hat-crown') return buildCrown(fit)
  if (id === 'hat-phones') return buildPhones(fit, fit.position)
  if (id === 'hat-hood') return buildHood(fit)
  if (id === 'headband-bunny') return buildBunny(fit)
  if (id === 'headset-cat') return buildCat(fit, fit.position)
  if (id === 'helm-knight') return buildKnight(fit)
  return null
}

export function buildHatLegacyModel(item) {
  const id = typeof item === 'string' ? item : item?.id
  const fit = HAT_DESIGNS[id]
  if (!fit) return null
  const object = buildHat(id, fit)
  if (!object) return null
  object.name = `wear-${id}`
  object.position.set(...fit.position)
  object.rotation.set(...fit.rotation)
  object.scale.set(...fit.scale)
  object.userData.itemId = id
  object.userData.anchor = fit.anchor
  object.userData.slot = fit.slot
  object.userData.visibility = fit.visibility
  object.userData.color = fit.color
  object.userData.caveat = fit.caveat
  object.userData.hidesSprout = false
  object.userData.hidesBaseHood = false
  object.userData.status = fit.status
  if (fit.integrationDecision) object.userData.integrationDecision = fit.integrationDecision
  object.userData.fit = fit
  return object
}
