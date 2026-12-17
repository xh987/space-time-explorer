/**
 * 旧件程序化几何 · 上衣 / 下衣 / 鞋 / 手饰。
 * 只引用 legacy-body-design.js；不加载 PNG，不读取或修改骨架。
 * 所有模型位于 avatar-wrapper 坐标，面朝 +z，脚底 y=0。
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { BODY_DESIGNS } from './legacy-body-design.js'

const Y_AXIS = new THREE.Vector3(0, 1, 0)

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.76, metalness: 0.025, ...options })
}

function addMesh(parent, name, geometry, mat, position = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, mat)
  object.name = name
  object.position.set(...position)
  object.castShadow = true
  object.receiveShadow = true
  parent.add(object)
  return object
}

function sphere(parent, name, position, scale, mat, segments = 20) {
  const object = addMesh(parent, name, new THREE.SphereGeometry(1, segments, 14), mat, position)
  object.scale.set(...scale)
  return object
}

function box(parent, name, position, size, mat, radius = 0.025) {
  const safeRadius = Math.max(0.0001, Math.min(radius, Math.min(...size) * 0.46))
  const geometry = radius > 0
    ? new RoundedBoxGeometry(...size, 3, safeRadius)
    : new THREE.BoxGeometry(...size)
  return addMesh(parent, name, geometry, mat, position)
}

function cylinder(parent, name, position, radiusTop, radiusBottom, height, mat, segments = 24, openEnded = false) {
  return addMesh(
    parent, name,
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments, 1, openEnded),
    mat, position
  )
}

function tube(parent, name, points, radius, mat, closed = false, tubularSegments = 28) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((point) => new THREE.Vector3(...point)), closed, 'centripetal'
  )
  return addMesh(parent, name, new THREE.TubeGeometry(curve, tubularSegments, radius, 7, closed), mat)
}

function ring(parent, name, position, radius, tubeRadius, mat, depthScale = 1) {
  const object = addMesh(parent, name, new THREE.TorusGeometry(radius, tubeRadius, 8, 36), mat, position)
  object.rotation.x = Math.PI / 2
  object.scale.set(1, depthScale, 1)
  return object
}

function profileAt(profile, y) {
  if (y <= profile[0][0]) return profile[0][1]
  for (let index = 1; index < profile.length; index += 1) {
    const upper = profile[index]
    const lower = profile[index - 1]
    if (y <= upper[0]) {
      const t = (y - lower[0]) / (upper[0] - lower[0])
      return THREE.MathUtils.lerp(lower[1], upper[1], t)
    }
  }
  return profile[profile.length - 1][1]
}

function neckTopAt(fit, x) {
  const q = Math.abs(x) / fit.neckHalfWidth
  const dip = q < 1 ? fit.neckDepth * (1 - q * q) : 0
  return fit.panelTop - dip
}

function frontZAt(fit, y, x) {
  return profileAt(fit.frontProfile, y) - fit.panelCurvature * x * x
}

function torsoPanelGeometry(fit) {
  const columns = 24
  const rows = 18
  const positions = []
  const indices = []
  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows
    for (let column = 0; column <= columns; column += 1) {
      const u = column / columns * 2 - 1
      const width = THREE.MathUtils.lerp(fit.halfWidthBottom, fit.halfWidthTop, v)
      const x = u * width
      const bottom = fit.panelBottom
      const top = neckTopAt(fit, x)
      const y = THREE.MathUtils.lerp(bottom, top, v)
      const z = frontZAt(fit, y, x)
      positions.push(x, y, z)
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = row * (columns + 1) + column
      const b = a + 1
      const c = a + columns + 1
      const d = c + 1
      indices.push(a, b, c, b, d, c)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function addSleeve(group, fit, side, cloth, cuffMaterial, long) {
  const start = new THREE.Vector3(...fit.sleeveStart)
  start.x *= side
  const end = new THREE.Vector3(...fit.sleeveEnd)
  end.x *= side
  const points = [start]
  if (long) {
    const elbow = new THREE.Vector3(...fit.elbow)
    elbow.x *= side
    points.push(elbow)
  }
  points.push(end)

  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]
    const b = points[index + 1]
    const radiusA = index === 0 ? fit.sleeveRadiusStart : fit.elbowRadius
    const radiusB = index === points.length - 2 ? fit.sleeveRadiusEnd : fit.elbowRadius
    const direction = b.clone().sub(a)
    const length = direction.length()
    const sleeve = cylinder(
      group, `sleeve-${side}-${index}`, a.clone().add(b).multiplyScalar(0.5).toArray(),
      radiusB, radiusA, length, cloth, 24
    )
    sleeve.quaternion.setFromUnitVectors(Y_AXIS, direction.normalize())
    sleeve.scale.z = fit.sleeveDepthScale
  }

  const shoulder = sphere(group, `shoulder-round-${side}`, start.toArray(),
    [fit.sleeveRadiusStart * 0.94, fit.sleeveRadiusStart * 0.90, fit.sleeveRadiusStart * fit.sleeveDepthScale], cloth)
  shoulder.rotation.z = side * -0.28
  if (long) {
    sphere(group, `elbow-round-${side}`, points[1].toArray(),
      [fit.elbowRadius, fit.elbowRadius, fit.elbowRadius * fit.sleeveDepthScale], cloth)
  }

  const cuffStart = end.clone().lerp(points[points.length - 2], fit.cuffLength / end.distanceTo(points[points.length - 2]))
  const cuffDirection = end.clone().sub(cuffStart)
  const cuff = cylinder(group, `cuff-${side}`, cuffStart.clone().add(end).multiplyScalar(0.5).toArray(),
    fit.sleeveRadiusEnd * 1.055, fit.sleeveRadiusEnd * 1.055, cuffDirection.length(), cuffMaterial, 24)
  cuff.quaternion.setFromUnitVectors(Y_AXIS, cuffDirection.normalize())
  cuff.scale.z = fit.sleeveDepthScale
}

function buildTop(item, fit) {
  const group = new THREE.Group()
  const cloth = material(fit.color, { roughness: 0.86, side: THREE.DoubleSide })
  const trim = material(item.id === 'top-tee' ? '#2d83b3' : '#399b76', { roughness: 0.84 })
  const seam = material(item.id === 'top-tee' ? '#70b9dc' : '#75d0aa', { roughness: 0.86 })
  const button = material('#f4e8cf', { roughness: 0.55 })

  addMesh(group, 'open-front-torso-shell', torsoPanelGeometry(fit), cloth)

  const neckPoints = []
  for (let index = 0; index <= 24; index += 1) {
    const x = THREE.MathUtils.lerp(-fit.neckHalfWidth, fit.neckHalfWidth, index / 24)
    const y = neckTopAt(fit, x) + 0.008
    neckPoints.push([x, y, frontZAt(fit, y, x) + 0.018])
  }
  tube(group, 'round-neck-binding', neckPoints, fit.collarRadius, trim, false, 36)

  for (const side of [-1, 1]) {
    const x = side * fit.neckHalfWidth
    const y = neckTopAt(fit, x)
    tube(group, `shoulder-seam-${side}`, [
      [x, y, frontZAt(fit, y, x) + 0.014],
      [side * fit.halfWidthTop * 0.68, fit.panelTop - 0.006, frontZAt(fit, fit.panelTop, side * fit.halfWidthTop * 0.68) + 0.014],
      [side * fit.halfWidthTop, fit.panelTop - 0.035, frontZAt(fit, fit.panelTop - 0.035, side * fit.halfWidthTop) + 0.014]
    ], 0.012, seam)
  }

  const hemPoints = []
  for (let index = 0; index <= 24; index += 1) {
    const x = THREE.MathUtils.lerp(-fit.halfWidthBottom, fit.halfWidthBottom, index / 24)
    const y = fit.panelBottom + 0.012
    hemPoints.push([x, y, frontZAt(fit, fit.panelBottom, x) + 0.018])
  }
  tube(group, 'bottom-hem', hemPoints, fit.hemRadius, trim, false, 36)

  for (const side of [-1, 1]) addSleeve(group, fit, side, cloth, trim, item.id === 'top-tunic')

  if (item.id === 'top-tunic') {
    const seamPoints = []
    for (let index = 0; index <= 10; index += 1) {
      const y = THREE.MathUtils.lerp(fit.centerSeamTop, fit.centerSeamBottom, index / 10)
      seamPoints.push([0.012, y, frontZAt(fit, y, 0.012) + 0.018])
    }
    tube(group, 'tunic-center-placket', seamPoints, 0.009, seam)
    for (let index = 0; index < 3; index += 1) {
      const y = 0.14 - index * 0.23
      sphere(group, `tunic-button-${index}`, [0.065, y, frontZAt(fit, y, 0.065) + 0.035],
        [0.025, 0.025, 0.013], button, 16)
    }
    for (const side of [-1, 1]) {
      const x = side * 0.20
      const y = fit.panelBottom + fit.ventHeight * 0.52
      tube(group, `tunic-side-vent-${side}`, [
        [x, fit.panelBottom + fit.ventHeight, frontZAt(fit, y, x) + 0.016],
        [x * 1.04, fit.panelBottom + fit.ventHeight * 0.45, frontZAt(fit, y, x * 1.04) + 0.016],
        [x * 1.07, fit.panelBottom + 0.015, frontZAt(fit, fit.panelBottom, x * 1.07) + 0.016]
      ], 0.008, trim)
    }
  } else {
    const chestY = 0.10
    const chestZ = frontZAt(fit, chestY, 0.19)
    box(group, 'tee-chest-pocket', [0.19, chestY - 0.055, chestZ + 0.025],
      [0.145, 0.135, 0.026], material('#348fbe', { roughness: 0.86 }), 0.018)
    tube(group, 'tee-pocket-topstitch', [
      [0.125, chestY + 0.008, chestZ + 0.043],
      [0.19, chestY + 0.002, chestZ + 0.047],
      [0.255, chestY + 0.008, chestZ + 0.043]
    ], 0.005, seam)
  }
  return group
}

function addTrouserLeg(group, fit, side, cloth, trim, cargo) {
  const centerX = side * fit.centerX
  const length = fit.legTopY - fit.legBottomY
  const centerY = (fit.legTopY + fit.legBottomY) / 2
  const leg = cylinder(group, `independent-leg-${side}`, [centerX, centerY, fit.legZ],
    fit.legBottomRadius, fit.legTopRadius, length, cloth, 28)
  leg.scale.z = fit.legDepthScale

  const cuff = cylinder(group, `ankle-cuff-${side}`,
    [centerX, fit.legBottomY + fit.cuffHeight / 2, fit.legZ],
    fit.legBottomRadius * 1.035, fit.legBottomRadius * 1.035, fit.cuffHeight, trim, 28)
  cuff.scale.z = fit.legDepthScale

  const creasePoints = [
    [centerX, -0.12, fit.legZ + fit.legTopRadius * fit.legDepthScale * 0.91],
    [centerX, -0.62, fit.legZ + THREE.MathUtils.lerp(fit.legTopRadius, fit.legBottomRadius, 0.5) * fit.legDepthScale * 0.94],
    [centerX, fit.legBottomY + 0.12, fit.legZ + fit.legBottomRadius * fit.legDepthScale * 0.94]
  ]
  tube(group, `front-crease-${side}`, creasePoints, 0.0065, trim, false, 18)

  if (!cargo) return
  const pocketX = centerX + side * fit.pocketX
  box(group, `cargo-side-pocket-${side}`, [pocketX, fit.pocketY, fit.pocketZ],
    [fit.pocketWidth, fit.pocketHeight, fit.pocketDepth], trim, 0.035)
  box(group, `cargo-pocket-flap-${side}`,
    [pocketX + side * 0.012, fit.pocketY + fit.pocketHeight * 0.34, fit.pocketZ],
    [fit.pocketWidth + 0.025, 0.065, fit.pocketDepth + 0.025], cloth, 0.018)
  const snap = cylinder(group, `cargo-pocket-snap-${side}`,
    [pocketX + side * (fit.pocketWidth / 2 + 0.012), fit.pocketY + 0.045, fit.pocketZ + 0.075],
    0.022, 0.022, 0.018, material('#c4a568', { metalness: 0.32, roughness: 0.42 }), 16)
  snap.rotation.z = Math.PI / 2
}

function buildTrousers(item, fit) {
  const group = new THREE.Group()
  const cargo = item.id === 'bot-cargo'
  const cloth = material(fit.color, { roughness: 0.88 })
  const trim = material(cargo ? '#626d3e' : '#354a64', { roughness: 0.88 })
  const waist = box(group, 'rounded-waistband', [0, fit.waistY, 0],
    [fit.waistWidth, fit.waistHeight, fit.waistDepth], cloth, 0.055)
  waist.name = 'trouser-waistband'

  for (const side of [-1, 1]) addTrouserLeg(group, fit, side, cloth, trim, cargo)

  const frontZ = fit.waistDepth / 2 + 0.014
  box(group, 'fly-seam', [0, fit.waistY - 0.075, frontZ], [0.018, 0.18, 0.014], trim, 0.005)
  sphere(group, 'waist-button', [0, fit.waistY + 0.035, frontZ + 0.012],
    [0.025, 0.025, 0.012], material('#b7a37c', { metalness: 0.25, roughness: 0.45 }), 16)
  for (const x of [-0.29, 0.29]) {
    box(group, `belt-loop-${x}`, [x, fit.waistY + 0.005, frontZ],
      [0.035, 0.14, 0.018], trim, 0.007)
  }
  return group
}

function skirtSurface(fit, theta, v) {
  const smooth = v * v * (3 - 2 * v)
  const rx = THREE.MathUtils.lerp(fit.waistRadiusX, fit.hemRadiusX, v)
  const rz = THREE.MathUtils.lerp(fit.waistRadiusZ, fit.hemRadiusZ, v)
  const pleat = Math.cos(theta * fit.pleats) * fit.pleatDepth * smooth
  return [
    (rx + pleat) * Math.cos(theta),
    THREE.MathUtils.lerp(fit.waistY - 0.025, fit.hemY, v),
    (rz + pleat) * Math.sin(theta)
  ]
}

function pleatedSkirtGeometry(fit) {
  const segments = fit.pleats * 4
  const rows = 8
  const positions = []
  const indices = []
  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows
    for (let index = 0; index <= segments; index += 1) {
      const theta = index / segments * Math.PI * 2
      positions.push(...skirtSurface(fit, theta, v))
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let index = 0; index < segments; index += 1) {
      const a = row * (segments + 1) + index
      const b = a + 1
      const c = a + segments + 1
      const d = c + 1
      indices.push(a, b, c, b, d, c)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function buildSkirt(fit) {
  const group = new THREE.Group()
  const cloth = material(fit.color, { roughness: 0.86, side: THREE.DoubleSide })
  const trim = material('#b74777', { roughness: 0.88 })
  addMesh(group, 'flared-pleated-skirt-shell', pleatedSkirtGeometry(fit), cloth)

  const waistband = cylinder(group, 'skirt-waistband', [0, fit.waistY + 0.015, 0],
    fit.waistRadiusX * 1.025, fit.waistRadiusX * 1.025, fit.waistbandHeight, trim, 48, true)
  waistband.scale.z = fit.waistRadiusZ / fit.waistRadiusX
  const waistRim = ring(group, 'skirt-top-piping', [0, fit.waistY + fit.waistbandHeight / 2, 0],
    fit.waistRadiusX * 1.02, 0.014, trim, fit.waistRadiusZ / fit.waistRadiusX)
  waistRim.scale.x = 1.0

  for (let pleat = 0; pleat < fit.pleats; pleat += 1) {
    const theta = pleat / fit.pleats * Math.PI * 2
    const points = [0.08, 0.48, 0.96].map((v) => {
      const point = skirtSurface(fit, theta, v)
      const radial = new THREE.Vector3(point[0], 0, point[2]).normalize()
      return [point[0] + radial.x * 0.009, point[1], point[2] + radial.z * 0.009]
    })
    tube(group, `raised-pleat-${pleat}`, points, 0.0065, trim, false, 14)
  }

  const hemPoints = []
  for (let index = 0; index < fit.pleats * 4; index += 1) {
    hemPoints.push(skirtSurface(fit, index / (fit.pleats * 4) * Math.PI * 2, 0.985))
  }
  tube(group, 'skirt-hem-binding', hemPoints, fit.hemBandHeight * 0.22, trim, true, 64)
  return group
}

function addShoeBase(group, fit, side, materials, tall) {
  const { sole, upper, trim, metal } = materials
  box(group, 'grounded-outsole', [0, fit.outsoleHeight / 2, fit.footCenterZ],
    [fit.footWidth, fit.outsoleHeight, fit.footLength], sole, 0.075)

  if (fit.midsoleHeight) {
    box(group, 'canvas-midsole', [0, fit.outsoleHeight + fit.midsoleHeight / 2, fit.footCenterZ],
      [fit.footWidth * 0.97, fit.midsoleHeight, fit.footLength * 0.96], trim, 0.055)
  }

  box(group, 'rounded-shoe-upper', [0, fit.upperBottomY + fit.upperHeight / 2, fit.footCenterZ - 0.055],
    [fit.footWidth * 0.94, fit.upperHeight, fit.footLength * 0.70], upper, 0.085)
  sphere(group, 'rounded-toe-box', [0, fit.upperBottomY + fit.upperHeight * 0.38, fit.footCenterZ + fit.footLength * 0.25],
    [fit.footWidth * 0.47, fit.upperHeight * 0.55, fit.footLength * 0.25], upper, 24)
  box(group, 'heel-counter', [0, fit.upperBottomY + fit.upperHeight * 0.52, fit.footCenterZ - fit.footLength * 0.34],
    [fit.footWidth * 0.88, fit.upperHeight * 0.84, fit.footLength * 0.19], trim, 0.055)

  const collar = box(group, 'ankle-collar', [0, fit.collarY || fit.shaftBottomY, -0.055],
    [fit.footWidth * 0.66, tall ? 0.10 : 0.085, fit.footLength * 0.40], trim, 0.038)
  collar.name = `ankle-collar-${side}`

  if (fit.shaftTopY) {
    const topRadius = fit.shaftRadiusTop || fit.shaftRadius
    const bottomRadius = fit.shaftRadiusBottom || fit.shaftRadius
    const shaftHeight = fit.shaftTopY - fit.shaftBottomY
    const shaftZ = fit.shaftZ ?? 0.02
    const shaftDepthScale = fit.shaftDepthScale ?? 1.08
    const shaft = cylinder(group, tall ? 'tall-boot-shaft' : 'short-boot-shaft',
      [0, fit.shaftBottomY + shaftHeight / 2, shaftZ], topRadius, bottomRadius, shaftHeight, upper, 28)
    shaft.scale.z = shaftDepthScale
    const topRing = ring(group, 'boot-top-cuff', [0, fit.shaftTopY, shaftZ], topRadius, 0.025, trim, shaftDepthScale)
    topRing.scale.x = 1.04

    const strapYs = fit.strapYs || [fit.shaftTopY - 0.12]
    strapYs.forEach((y, index) => {
      const t = THREE.MathUtils.clamp((y - fit.shaftBottomY) / shaftHeight, 0, 1)
      const radius = THREE.MathUtils.lerp(bottomRadius, topRadius, t)
      ring(group, `boot-strap-${index}`, [0, y, shaftZ], radius + 0.012, 0.018, trim, shaftDepthScale)
      const frontZ = shaftZ + (radius + 0.025) * shaftDepthScale
      box(group, `boot-buckle-${index}`, [side * 0.075, y, frontZ], [0.09, 0.066, 0.026], metal, 0.010)
      box(group, `boot-buckle-inset-${index}`, [side * 0.075, y, frontZ + 0.016],
        [0.045, 0.029, 0.009], sole, 0.004)
    })
  }
}

function buildShoes(item, fit) {
  const group = new THREE.Group()
  const sneaker = item.id === 'shoe-sneaker'
  const boot = item.id === 'shoe-boot'
  const materials = sneaker
    ? {
        upper: material(fit.color, { roughness: 0.88 }),
        sole: material('#3198cb', { roughness: 0.82 }),
        trim: material('#f7f2e5', { roughness: 0.86 }),
        metal: material('#c8cbd0', { metalness: 0.3, roughness: 0.4 })
      }
    : boot
      ? {
          upper: material(fit.color, { roughness: 0.82 }),
          sole: material('#392c27', { roughness: 0.88 }),
          trim: material('#8b6248', { roughness: 0.82 }),
          metal: material('#c3a15f', { metalness: 0.35, roughness: 0.4 })
        }
      : {
          upper: material(fit.color, { roughness: 0.84 }),
          sole: material('#292b33', { roughness: 0.9 }),
          trim: material('#626573', { roughness: 0.82 }),
          metal: material('#b7bbc3', { metalness: 0.42, roughness: 0.36 })
        }

  for (const side of [-1, 1]) {
    const foot = new THREE.Group()
    foot.name = `shoe-${side}`
    foot.position.x = side * fit.centerX
    group.add(foot)
    addShoeBase(foot, fit, side, materials, item.id === 'shoe-tall')

    if (sneaker) {
      for (let index = 0; index < fit.laceCount; index += 1) {
        const z = fit.footCenterZ + 0.02 + index * 0.085
        const y = fit.upperBottomY + fit.upperHeight + 0.005 - index * 0.018
        box(foot, `sneaker-lace-${side}-${index}`, [0, y, z],
          [0.205, 0.018, 0.032], materials.trim, 0.007)
      }
      box(foot, 'sneaker-blue-side-stripe', [side * (fit.footWidth / 2 + 0.004), 0.205, fit.footCenterZ - 0.02],
        [0.018, 0.052, 0.30], materials.sole, 0.008)
      tube(foot, `sneaker-toe-stitch-${side}`, [
        [-fit.footWidth * 0.31, 0.245, fit.footCenterZ + fit.footLength * 0.20],
        [0, 0.255, fit.footCenterZ + fit.footLength * 0.28],
        [fit.footWidth * 0.31, 0.245, fit.footCenterZ + fit.footLength * 0.20]
      ], 0.006, materials.sole)
    } else if (boot) {
      box(foot, 'boot-front-seam', [0, 0.255, fit.footCenterZ + fit.footLength * 0.20],
        [0.018, 0.20, 0.014], materials.trim, 0.005)
      box(foot, 'boot-pull-tab', [0, fit.shaftTopY + 0.035, -0.17],
        [0.10, 0.105, 0.035], materials.trim, 0.014)
    } else {
      box(foot, 'tall-boot-front-seam', [0, 0.66, 0.155],
        [0.016, 0.66, 0.014], materials.trim, 0.005)
      for (let index = 0; index < 4; index += 1) {
        box(foot, `tall-boot-sole-tread-${index}`,
          [0, 0.018, fit.footCenterZ - 0.25 + index * 0.17],
          [fit.footWidth * 0.82, 0.036, 0.055], materials.trim, 0.009)
      }
    }
  }
  return group
}

function buildKnitGloves(fit) {
  const group = new THREE.Group()
  const wool = material(fit.color, { roughness: 0.96 })
  const cuff = material('#bd593c', { roughness: 0.96 })
  const stitch = material('#f09a72', { roughness: 0.96 })
  for (const side of [-1, 1]) {
    const hand = new THREE.Group()
    hand.name = `knit-mitten-${side}`
    hand.position.x = side * fit.centerX
    group.add(hand)

    sphere(hand, 'connected-mitten-palm-and-fingers', [0, fit.handY, 0],
      [fit.handRadiusX, fit.handRadiusY, fit.handRadiusZ], wool, 24)
    const thumb = sphere(hand, 'single-mitten-thumb', [side * fit.thumbX, fit.thumbY, 0.025],
      [0.073, 0.092, 0.071], wool, 20)
    thumb.rotation.z = side * -0.36
    box(hand, 'ribbed-knit-cuff', [0, fit.cuffY, -0.005],
      [fit.cuffWidth, fit.cuffHeight, fit.cuffDepth], cuff, 0.035)

    for (let index = -2; index <= 2; index += 1) {
      box(hand, `cuff-rib-${index}`, [index * 0.041, fit.cuffY, fit.cuffDepth / 2 - 0.002],
        [0.012, fit.cuffHeight * 0.76, 0.012], stitch, 0.004)
    }
    for (let index = 0; index < 2; index += 1) {
      const y = fit.handY + 0.015 + index * 0.065
      tube(hand, `mitten-knit-row-${index}`, [
        [-0.085, y, 0.091],
        [0, y - 0.008, 0.108],
        [0.085, y, 0.091]
      ], 0.006, stitch, false, 14)
    }
  }
  return group
}

function buildBracelets(fit) {
  const group = new THREE.Group()
  const gold = material(fit.color, { metalness: 0.48, roughness: 0.30 })
  const blue = material('#80d5e5', { metalness: 0.12, roughness: 0.24 })
  for (const side of [-1, 1]) {
    const wrist = new THREE.Group()
    wrist.name = `bracelet-${side}`
    wrist.position.x = side * fit.centerX
    group.add(wrist)

    const band = addMesh(wrist, 'gold-wrist-ring',
      new THREE.TorusGeometry(fit.ringRadius, fit.ringTube, 10, 40), gold)
    band.rotation.x = Math.PI / 2 - 0.34
    band.scale.set(fit.ringScaleX, fit.ringScaleY, 1)
    sphere(wrist, 'bead-link', [0, fit.beadY + 0.058, fit.beadZ - 0.018],
      [0.026, 0.041, 0.026], gold, 16)
    sphere(wrist, 'light-blue-dangling-bead', [0, fit.beadY, fit.beadZ],
      [fit.beadRadius, fit.beadRadius, fit.beadRadius], blue, 20)
    ring(wrist, 'tiny-bead-collar', [0, fit.beadY + fit.beadRadius * 0.78, fit.beadZ],
      fit.beadRadius * 0.48, 0.008, gold, 1)
  }
  return group
}

export function buildBodyLegacyModel(item) {
  const fit = item && BODY_DESIGNS[item.id]
  if (!fit) return null
  let object
  if (item.id === 'top-tee' || item.id === 'top-tunic') object = buildTop(item, fit)
  else if (item.id === 'bot-pants' || item.id === 'bot-cargo') object = buildTrousers(item, fit)
  else if (item.id === 'bot-skirt') object = buildSkirt(fit)
  else if (item.id.startsWith('shoe-')) object = buildShoes(item, fit)
  else if (item.id === 'glove-knit') object = buildKnitGloves(fit)
  else if (item.id === 'glove-bracelet') object = buildBracelets(fit)
  else return null

  object.name = `wear-${item.id}`
  object.position.set(...fit.position)
  object.rotation.set(...fit.rotation)
  object.scale.set(...fit.scale)
  object.userData.itemId = item.id
  object.userData.slot = fit.slot
  object.userData.visibility = fit.visibility
  object.userData.anchor = fit.anchor
  object.userData.caveat = fit.caveat
  object.userData.fit = fit
  return object
}
