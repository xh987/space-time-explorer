import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ITEM_SPECS, V1_FIT } from './catalog.mjs'

// GLTFExporter binary mode still uses FileReader in Three 0.160; Node 22 has Blob but not FileReader.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then(result => { this.result = result; this.onloadend?.() }).catch(error => this.onerror?.(error))
    }
  }
}

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const OUT = path.join(ROOT, 'models')
const GOLD = '#e7c365'

function mat(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.74, metalness: 0.025, side: THREE.DoubleSide, ...options })
}

function addMesh(root, name, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, material)
  object.name = name
  object.position.set(...position)
  object.rotation.set(...rotation)
  object.castShadow = true
  object.receiveShadow = true
  root.add(object)
  return object
}

function rounded(root, name, size, position, material, radius = 0.035, segments = 2, rotation = [0, 0, 0]) {
  const safeRadius = Math.min(radius, ...size.map(v => v * 0.45))
  const geometry = new RoundedBoxGeometry(size[0], size[1], size[2], Math.min(segments, 2), safeRadius)
  return addMesh(root, name, geometry, material, position, rotation)
}

function ellipsoid(root, name, position, scale, material, width = 16, height = 10) {
  const geometry = new THREE.SphereGeometry(1, width, height)
  const object = addMesh(root, name, geometry, material, position)
  object.scale.set(...scale)
  return object
}

/** Elliptical leg/boot loft. Rings are bottom-to-top and already in v1 root space. */
function loft(root, name, rings, material, segments = 24, caps = false) {
  const positions = []
  const uvs = []
  const indices = []
  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r]
    for (let i = 0; i <= segments; i += 1) {
      const a = i / segments * Math.PI * 2
      positions.push(
        ring.cx + Math.cos(a) * ring.rx,
        ring.y,
        (ring.cz || 0) + Math.sin(a) * ring.rz
      )
      uvs.push(i / segments, r / (rings.length - 1))
    }
  }
  const stride = segments + 1
  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let i = 0; i < segments; i += 1) {
      const a = r * stride + i
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  if (caps) {
    for (const [ringIndex, top] of [[0, false], [rings.length - 1, true]]) {
      const ring = rings[ringIndex]
      const center = positions.length / 3
      positions.push(ring.cx, ring.y, ring.cz || 0)
      uvs.push(0.5, 0.5)
      const start = ringIndex * stride
      for (let i = 0; i < segments; i += 1) {
        if (top) indices.push(center, start + i + 1, start + i)
        else indices.push(center, start + i, start + i + 1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return addMesh(root, name, geometry, material)
}

function ellipseTube(root, name, ring, tubeRadius, material, tubularSegments = 28, radialSegments = 6) {
  const points = []
  for (let i = 0; i < tubularSegments; i += 1) {
    const a = i / tubularSegments * Math.PI * 2
    points.push(new THREE.Vector3(
      ring.cx + Math.cos(a) * ring.rx,
      ring.y,
      (ring.cz || 0) + Math.sin(a) * ring.rz
    ))
  }
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal')
  const geometry = new THREE.TubeGeometry(curve, tubularSegments, tubeRadius, radialSegments, true)
  return addMesh(root, name, geometry, material)
}

function starGeometry(outer = 0.075, inner = 0.034, depth = 0.018) {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner
    const a = Math.PI / 2 + i * Math.PI / 5
    const x = Math.cos(a) * radius
    const y = Math.sin(a) * radius
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004,
    bevelSegments: 1, curveSegments: 1
  })
}

function star(root, name, position, scale, material, rotation = [0, 0, 0]) {
  const object = addMesh(root, name, starGeometry(), material, position, rotation)
  object.scale.setScalar(scale)
  return object
}

function sideStar(root, name, side, x, y, z, scale, material) {
  return star(root, name, [side * x, y, z], scale, material, [0, side * Math.PI / 2, 0])
}

function makePants(root, spec) {
  const p = spec.palette
  const cloth = mat(p.cloth)
  const deep = mat(p.deep)
  const seam = mat(p.seam)
  const accent = mat(p.accent)
  const isCargo = spec.id === 'bot-cargo'
  const isJogger = spec.id === 'b7-bottom-cloud-jogger'
  const isShorts = spec.id === 'b7-bottom-star-shorts'
  const hemY = isShorts ? 0.675 : isJogger ? 0.335 : 0.315
  const topY = 0.965
  const ease = isShorts ? 0.030 : 0.026
  const centers = [0.285, -0.285]

  // Horizontal waist closure is hidden by the coat; it avoids an empty hole
  // in product view without adding a front crotch panel.
  addMesh(root, 'waist-closure', new THREE.CylinderGeometry(1, 1, 0.024, 28), cloth, [0, 0.944, 0.005]).scale.set(0.535, 1, 0.330)
  loft(root, 'waistband', [
    { y: 0.900, cx: 0, cz: 0.005, rx: 0.558, rz: 0.350 },
    { y: 0.968, cx: 0, cz: 0.005, rx: 0.552, rz: 0.343 }
  ], deep, 28, false)

  for (const sign of [1, -1]) {
    const cx = sign * centers[0]
    const side = sign > 0 ? 'L' : 'R'
    const topRx = (isShorts || isCargo ? 0.345 : 0.330) + ease
    const hemRx = (isShorts ? 0.305 : isCargo ? 0.260 : isJogger ? 0.232 : 0.238) + ease
    const hemRz = (isShorts ? 0.296 : isCargo ? 0.255 : 0.238) + ease
    const rings = []
    const count = isShorts ? 5 : 7
    // Upper rings lean inward, so the legs meet at the crotch rather than leaving a gap.
    const innerTop = topRx * 0.10
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1)
      const y = hemY + (0.925 - hemY) * t
      const bulge = Math.sin(t * Math.PI) * 0.012
      rings.push({
        y,
        cx: cx - sign * innerTop * Math.pow(t, 2.2),
        cz: 0.004,
        rx: hemRx + (topRx - hemRx) * t + bulge,
        rz: hemRz + (0.296 - hemRz) * t + bulge
      })
    }
    loft(root, `leg-${side}`, rings, cloth, 24, false)

    if (isShorts) {
      // Bare-leg shell covers the original tall boot shaft above low shoes;
      // tall-boot geometry is deliberately slightly larger and wins outside it.
      const skin = mat(spec.skinColor || '#f0c3a7', { roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
      loft(root, `bare-leg-${side}`, [
        { y: 0.335, cx, cz: 0.008, rx: 0.230, rz: 0.224 },
        { y: 0.545, cx, cz: 0.008, rx: 0.264, rz: 0.256 },
        { y: 0.685, cx, cz: 0.008, rx: 0.282, rz: 0.276 }
      ], skin, 22, true)
    }

    if (isShorts) {
      loft(root, `rolled-cuff-${side}`, [
        { y: hemY - 0.018, cx, cz: 0.004, rx: hemRx + 0.012, rz: hemRz + 0.012 },
        { y: hemY + 0.042, cx, cz: 0.004, rx: hemRx + 0.010, rz: hemRz + 0.010 }
      ], seam, 24, false)
      ellipseTube(root, `cuff-edge-${side}`, { y: hemY - 0.012, cx, cz: 0.004, rx: hemRx + 0.014, rz: hemRz + 0.014 }, 0.009, deep, 24, 5)
    } else if (isJogger) {
      loft(root, `elastic-cuff-${side}`, [
        { y: hemY - 0.025, cx, cz: 0.004, rx: hemRx + 0.005, rz: hemRz + 0.005 },
        { y: hemY + 0.052, cx, cz: 0.004, rx: hemRx + 0.016, rz: hemRz + 0.016 }
      ], deep, 24, false)
      for (let k = 0; k < 3; k += 1) {
        ellipseTube(root, `cuff-rib-${side}-${k}`, {
          y: hemY - 0.010 + k * 0.020, cx, cz: 0.004,
          rx: hemRx + 0.010, rz: hemRz + 0.010
        }, 0.0045, seam, 24, 4)
      }
    } else {
      ellipseTube(root, `hem-stitch-${side}`, {
        y: hemY + 0.018, cx, cz: 0.004, rx: hemRx + 0.004, rz: hemRz + 0.004
      }, 0.006, seam, 24, 4)
    }

    if (isCargo) {
      const outerX = sign * (Math.abs(cx) + 0.267)
      rounded(root, `cargo-pocket-${side}`, [0.075, 0.205, 0.225], [outerX, 0.625, 0.015], deep, 0.028, 2)
      rounded(root, `cargo-pocket-flap-${side}`, [0.083, 0.060, 0.238], [outerX + sign * 0.006, 0.744, 0.015], cloth, 0.018, 2)
      rounded(root, `cargo-button-${side}`, [0.018, 0.030, 0.030], [outerX + sign * 0.048, 0.724, 0.015], accent, 0.010, 2)
    }

    if (isJogger) {
      const stripePoints = []
      for (let i = 0; i < 6; i += 1) {
        const t = i / 5
        const y = 0.405 + t * 0.420
        const rx = 0.238 + t * 0.050
        const rz = 0.244 + t * 0.040
        stripePoints.push(new THREE.Vector3(sign * (Math.abs(cx) + rx * 0.70), y, rz * 0.72))
      }
      const curve = new THREE.CatmullRomCurve3(stripePoints)
      addMesh(root, `side-stripe-${side}`, new THREE.TubeGeometry(curve, 14, 0.014, 5, false), seam)
    }

    if (isShorts && sign > 0) {
      star(root, 'shorts-star-patch', [0.425, 0.790, 0.263], 0.78, accent, [0, 0.42, -0.08])
    }
    if (isJogger && sign > 0) {
      // Cloud applique is a shallow relief sitting on the front-left thigh.
      ellipsoid(root, 'cloud-puff-a', [0.385, 0.650, 0.284], [0.072, 0.047, 0.018], seam, 14, 8)
      ellipsoid(root, 'cloud-puff-b', [0.443, 0.668, 0.273], [0.060, 0.065, 0.018], seam, 14, 8)
      ellipsoid(root, 'cloud-puff-c', [0.487, 0.642, 0.255], [0.047, 0.040, 0.016], seam, 14, 8)
      rounded(root, 'cloud-base', [0.155, 0.047, 0.025], [0.430, 0.630, 0.273], seam, 0.020, 2, [0, 0.30, 0])
    }
  }

  // A restrained fly and belt loops; most disappear under the coat, avoiding a fake oversized belt.
  rounded(root, 'fly-seam', [0.012, 0.145, 0.012], [0, 0.835, 0.333], seam, 0.004, 1)
  for (const x of [-0.39, 0.39]) {
    rounded(root, `belt-loop-${x < 0 ? 'R' : 'L'}`, [0.045, 0.090, 0.025], [x, 0.936, 0.326], deep, 0.010, 1)
  }
}

function footprintPoints(cx, scale = 1) {
  // Smooth closed footprint in XZ: narrow heel, broad forefoot, round toe.
  const controls = [
    [0.000, -0.265], [0.125, -0.250], [0.192, -0.180],
    [0.180, -0.060], [0.185, 0.110], [0.228, 0.300],
    [0.220, 0.430], [0.145, 0.520], [0.000, 0.548],
    [-0.145, 0.520], [-0.220, 0.430], [-0.228, 0.300],
    [-0.185, 0.110], [-0.180, -0.060], [-0.192, -0.180],
    [-0.125, -0.250]
  ].map(([x, z]) => new THREE.Vector3(cx + x * scale, 0, z * scale))
  const curve = new THREE.CatmullRomCurve3(controls, true, 'centripetal')
  return curve.getPoints(32).slice(0, -1).map(p => [p.x, p.z])
}

function footprintLoft(root, name, cx, layers, material) {
  const positions = []
  const indices = []
  const count = footprintPoints(cx, 1).length
  for (const layer of layers) {
    const points = footprintPoints(cx, layer.scale)
    for (const [x, z] of points) positions.push(x, layer.y, z)
  }
  for (let l = 0; l < layers.length - 1; l += 1) {
    for (let i = 0; i < count; i += 1) {
      const n = (i + 1) % count
      const a = l * count + i
      const b = l * count + n
      const c = (l + 1) * count + i
      const d = (l + 1) * count + n
      indices.push(a, c, b, b, c, d)
    }
  }
  // Caps prevent see-through soles and shadow artifacts.
  const bottomCenter = positions.length / 3
  positions.push(cx, layers[0].y, 0.13)
  const topCenter = positions.length / 3
  const topStart = (layers.length - 1) * count
  positions.push(cx, layers.at(-1).y, 0.13)
  for (let i = 0; i < count; i += 1) {
    const n = (i + 1) % count
    indices.push(bottomCenter, i, n)
    indices.push(topCenter, topStart + n, topStart + i)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return addMesh(root, name, geometry, material)
}

function shoeUpper(root, name, cx, material, runner = false) {
  const controls = [
    { z: -0.270, rx: 0.090, cy: 0.245, ry: 0.115 },
    { z: -0.215, rx: 0.225, cy: 0.245, ry: 0.155 },
    { z: -0.105, rx: 0.225, cy: 0.235, ry: 0.150 },
    { z: 0.040, rx: 0.218, cy: 0.225, ry: 0.142 },
    { z: 0.205, rx: 0.232, cy: 0.215, ry: 0.140 },
    { z: 0.355, rx: 0.242, cy: 0.205, ry: 0.138 },
    { z: 0.465, rx: 0.205, cy: 0.195, ry: 0.112 },
    { z: 0.540, rx: 0.115, cy: 0.180, ry: 0.070 },
    { z: 0.565, rx: 0.025, cy: 0.170, ry: 0.030 }
  ]
  const seg = 20
  const positions = []
  const indices = []
  for (const ring of controls) {
    for (let i = 0; i <= seg; i += 1) {
      const a = i / seg * Math.PI * 2
      positions.push(cx + Math.cos(a) * ring.rx, ring.cy + Math.sin(a) * ring.ry, ring.z)
    }
  }
  const stride = seg + 1
  for (let r = 0; r < controls.length - 1; r += 1) {
    for (let i = 0; i < seg; i += 1) {
      const a = r * stride + i
      const b = a + 1
      const c = a + stride
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  const firstCenter = positions.length / 3
  positions.push(cx, controls[0].cy, controls[0].z)
  const lastCenter = positions.length / 3
  positions.push(cx, controls.at(-1).cy, controls.at(-1).z)
  const lastStart = (controls.length - 1) * stride
  for (let i = 0; i < seg; i += 1) {
    const n = i + 1
    indices.push(firstCenter, i, n)
    indices.push(lastCenter, lastStart + n, lastStart + i)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return addMesh(root, name, geometry, material)
}

function makeSole(root, spec, cx, side, runner = false) {
  const p = spec.palette
  const outsole = mat(p.outsole)
  const sole = mat(p.sole)
  footprintLoft(root, `outsole-${side}`, cx, [
    { y: 0.012, scale: 0.94 }, { y: 0.038, scale: 1.02 }, { y: 0.067, scale: 1.00 }
  ], outsole)
  footprintLoft(root, `midsole-${side}`, cx, [
    { y: 0.062, scale: 0.98 }, { y: runner ? 0.135 : 0.108, scale: 0.98 }, { y: runner ? 0.160 : 0.126, scale: 0.91 }
  ], sole)
  if (runner) {
    for (let i = 0; i < 4; i += 1) {
      rounded(root, `tread-${side}-${i}`, [0.30, 0.020, 0.042], [cx, 0.014, -0.145 + i * 0.180], outsole, 0.010, 1)
    }
  }
}

function makeLaces(root, spec, cx, side, y, zValues, width = 0.235) {
  const lace = mat(spec.palette.lace)
  zValues.forEach((z, i) => {
    rounded(root, `lace-${side}-${i}`, [width - i * 0.012, 0.018, 0.030], [cx, y - i * 0.008, z], lace, 0.008, 1, [-0.10, 0, 0])
  })
}

function makeShoes(root, spec) {
  const p = spec.palette
  const cloth = mat(p.cloth)
  const deep = mat(p.deep)
  const accent = mat(p.accent, { metalness: 0.16, roughness: 0.48 })
  const isSneaker = spec.id === 'shoe-sneaker'
  const isShort = spec.id === 'shoe-boot'
  const isTall = spec.id === 'shoe-tall'
  const isRunner = spec.id === 'b7-shoe-orbit-runner'
  const topY = isTall ? V1_FIT.tallBootTopY : isShort ? V1_FIT.ankleBootTopY : isRunner ? 0.385 : 0.335

  for (const sign of [1, -1]) {
    const cx = sign * 0.320
    const side = sign > 0 ? 'L' : 'R'
    makeSole(root, spec, cx, side, isRunner)

    shoeUpper(root, `upper-${side}`, cx, cloth, isRunner)
    // Rounded toe overlay removes the last exposed original-foot highlight.
    ellipsoid(root, `toe-round-${side}`, [cx, 0.215, 0.405], [0.220, 0.126, 0.172], cloth, 16, 10)

    if (isSneaker || isRunner) {
      const sock = mat(isRunner ? p.deep : '#efe6d2')
      const sockTop = topY + 0.035
      loft(root, `ankle-sock-${side}`, [
        { y: 0.205, cx, cz: -0.035, rx: 0.232, rz: 0.228 },
        { y: sockTop, cx, cz: -0.035, rx: 0.238, rz: 0.232 }
      ], sock, 22, true)
      ellipseTube(root, `collar-${side}`, { y: topY, cx, cz: -0.035, rx: 0.240, rz: 0.234 }, isRunner ? 0.025 : 0.021, isRunner ? deep : cloth, 26, 6)
      rounded(root, `tongue-${side}`, [0.205, 0.040, 0.270], [cx, isRunner ? 0.382 : 0.350, 0.095], isRunner ? mat(p.coral) : deep, 0.020, 2, [-0.12, 0, 0])
      makeLaces(root, spec, cx, side, isRunner ? 0.390 : 0.368, [0.025, 0.100, 0.175], isRunner ? 0.255 : 0.230)
      if (isSneaker) {
        sideStar(root, `canvas-star-${side}`, sign, Math.abs(cx) + 0.232, 0.225, 0.055, 0.66, accent)
      } else {
        sideStar(root, `orbit-star-${side}`, sign, Math.abs(cx) + 0.235, 0.225, 0.075, 0.86, accent)
        const orbit = addMesh(root, `orbit-ring-${side}`, new THREE.TorusGeometry(0.105, 0.010, 5, 24), accent, [sign * (Math.abs(cx) + 0.226), 0.225, 0.075], [0, sign * Math.PI / 2, 0.22])
        orbit.scale.y = 0.58
        rounded(root, `heel-counter-${side}`, [0.045, 0.135, 0.235], [sign * (Math.abs(cx) + 0.195), 0.225, -0.070], deep, 0.020, 2)
      }
    } else {
      const shaftBottom = 0.205
      const rings = []
      const ringCount = isTall ? 7 : 5
      for (let i = 0; i < ringCount; i += 1) {
        const t = i / (ringCount - 1)
        const y = shaftBottom + (topY - shaftBottom) * t
        rings.push({
          y, cx, cz: 0.025,
          rx: (isTall ? 0.300 : 0.292) + t * (isTall ? 0.040 : 0.034),
          rz: (isTall ? 0.330 : 0.320) + t * (isTall ? 0.038 : 0.032)
        })
      }
      loft(root, `shaft-${side}`, rings, cloth, 24, false)
      const topRx = isTall ? 0.344 : 0.332
      const topRz = isTall ? 0.360 : 0.348
      loft(root, `cuff-${side}`, [
        { y: topY - 0.052, cx, cz: 0.025, rx: topRx + 0.006, rz: topRz + 0.006 },
        { y: topY + 0.008, cx, cz: 0.025, rx: topRx + 0.010, rz: topRz + 0.010 }
      ], deep, 24, false)
      ellipseTube(root, `top-rim-${side}`, { y: topY + 0.006, cx, cz: 0.025, rx: topRx + 0.010, rz: topRz + 0.010 }, 0.012, isTall ? mat('#777b91') : accent, 26, 5)

      if (isShort) {
        makeLaces(root, spec, cx, side, 0.365, [0.060, 0.125], 0.205)
        sideStar(root, `boot-side-stud-${side}`, sign, Math.abs(cx) + 0.236, 0.335, -0.020, 0.48, accent)
      } else {
        const strapY = topY - 0.145
        loft(root, `strap-${side}`, [
          { y: strapY - 0.027, cx, cz: -0.035, rx: 0.248, rz: 0.248 },
          { y: strapY + 0.027, cx, cz: -0.035, rx: 0.250, rz: 0.250 }
        ], deep, 24, false)
        const bx = sign * (Math.abs(cx) + 0.245)
        rounded(root, `buckle-${side}`, [0.025, 0.082, 0.075], [bx, strapY, 0.010], accent, 0.010, 1)
        rounded(root, `buckle-hole-${side}`, [0.029, 0.040, 0.035], [bx + sign * 0.014, strapY, 0.010], deep, 0.006, 1)
        sideStar(root, `tall-boot-star-${side}`, sign, Math.abs(cx) + 0.252, topY - 0.075, 0.050, 0.43, accent)
      }
    }
  }
}

function countTriangles(root) {
  let triangles = 0
  const meshes = []
  root.traverse(object => {
    if (!object.isMesh) return
    const count = (object.geometry.index?.count || object.geometry.attributes.position.count) / 3
    triangles += count
    meshes.push({ name: object.name, triangles: Math.round(count) })
  })
  return { triangles: Math.round(triangles), meshes }
}

async function main() {
  await fs.mkdir(OUT, { recursive: true })
  const report = []
  for (const spec of ITEM_SPECS) {
    const root = new THREE.Group()
    root.name = spec.id
    root.userData = {
      designId: spec.id,
      slot: spec.slot,
      coordinates: 'normalized-v1-root; feet y=0; +Z face; +X character-left',
      rootTransform: 'identity; child geometry already placed in v1 root space',
      baseGlbModified: false
    }
    if (spec.slot === 'bottom') makePants(root, spec)
    else makeShoes(root, spec)
    root.updateMatrixWorld(true)
    const exporter = new GLTFExporter()
    const buffer = await exporter.parseAsync(root, { binary: true, onlyVisible: true, trs: false })
    const file = path.join(OUT, `${spec.id}.glb`)
    await fs.writeFile(file, Buffer.from(buffer))
    const box = new THREE.Box3().setFromObject(root)
    const size = box.getSize(new THREE.Vector3())
    report.push({
      id: spec.id,
      bytes: (await fs.stat(file)).size,
      ...countTriangles(root),
      bounds: { min: box.min.toArray(), max: box.max.toArray(), size: size.toArray() }
    })
    console.log(spec.id, report.at(-1).triangles, 'tris', report.at(-1).bytes, 'bytes')
  }
  await fs.writeFile(path.join(ROOT, 'qa', 'geometry-report.json'), JSON.stringify({ generatedAt: new Date().toISOString(), items: report }, null, 2))
}

main().catch(error => { console.error(error); process.exitCode = 1 })
