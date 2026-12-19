import * as THREE from 'three'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const loader = new GLTFLoader()
const sourceCache = new Map()
const materialCache = new Map()
const GOLD = 0xd8b36a
const LEATHER = 0x76513e
const PAD = 0x5b4a43

export function material(color, options = {}) {
  const key = `${color}:${JSON.stringify(options)}`
  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.02, ...options }))
  }
  return materialCache.get(key)
}

export async function loadSource(id, url) {
  if (!sourceCache.has(id)) sourceCache.set(id, loader.loadAsync(url))
  const gltf = await sourceCache.get(id)
  const named = gltf.scene.getObjectByName(id)
  const source = named || gltf.scene
  const parts = []
  source.traverse((child) => { if (child.isMesh) parts.push(child) })
  if (!parts.length) throw new Error(`source ${id} has no mesh descendants`)
  return { gltf, source, parts }
}

function clonePart(part) {
  const copy = part.clone(true)
  copy.geometry = part.geometry
  copy.material = part.material
  return copy
}

export async function sourceGroup(id, url, indices, size, options = {}) {
  const { parts } = await loadSource(id, url)
  const group = new THREE.Group()
  group.name = `source-${id}-parts-${indices.join('-')}`
  for (const index of indices) {
    if (!parts[index]) throw new Error(`${id}: missing part ${index}`)
    const copy = clonePart(parts[index])
    copy.name = `${id}-part-${index}-${copy.name || 'mesh'}`
    group.add(copy)
  }
  if (options.materials) {
    group.traverse((object) => {
      if (!object.isMesh) return
      const mats = Array.isArray(object.material) ? object.material : [object.material]
      object.material = mats.map((mat) => options.materials(mat, object.name) || mat)
      if (object.material.length === 1) object.material = object.material[0]
    })
  }
  group.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(group)
  const raw = box.getSize(new THREE.Vector3())
  const scales = []
  if (size.width) scales.push(size.width / raw.x)
  if (size.height) scales.push(size.height / raw.y)
  if (size.depth) scales.push(size.depth / raw.z)
  const scale = size.mode === 'all' ? Math.max(...scales) : Math.min(...scales)
  if (!Number.isFinite(scale) || scale <= 0) throw new Error(`${id}: invalid bounds ${raw.toArray()}`)
  group.scale.setScalar(scale)
  group.updateMatrixWorld(true)
  const scaledBox = new THREE.Box3().setFromObject(group)
  const center = scaledBox.getCenter(new THREE.Vector3())
  if (options.anchor === 'center') group.position.set(-center.x, -center.y, -center.z)
  else group.position.set(-center.x, -scaledBox.min.y, -center.z)
  group.updateMatrixWorld(true)
  return group
}

export function addMesh(parent, name, geometry, mat, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
  const object = new THREE.Mesh(geometry, mat)
  object.name = name
  object.position.fromArray(position)
  object.rotation.set(...rotation)
  object.scale.fromArray(scale)
  object.castShadow = true
  object.receiveShadow = true
  parent.add(object)
  return object
}

export function sphere(parent, name, pos, scale, mat, width = 20, height = 14) {
  return addMesh(parent, name, new THREE.SphereGeometry(1, width, height), mat, pos, [0, 0, 0], scale)
}

export function tube(parent, name, points, radius, mat, segments = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)))
  return addMesh(parent, name, new THREE.TubeGeometry(curve, segments, radius, 7, false), mat)
}

export function clip(parent, y, z, width = 0.18) {
  const group = new THREE.Group()
  group.name = 'connector-hidden-duckbill-clip'
  parent.add(group)
  const gold = material(GOLD, { metalness: 0.48, roughness: 0.36 })
  const dark = material(PAD, { roughness: 0.9 })
  addMesh(group, 'clip-upper-gold', new THREE.CapsuleGeometry(0.024, width, 4, 10), gold, [0, y + 0.025, z], [Math.PI / 2, 0, 0])
  addMesh(group, 'clip-lower-gold', new THREE.CapsuleGeometry(0.020, width * 0.88, 4, 10), gold, [0, y - 0.026, z - 0.018], [Math.PI / 2, 0, 0])
  addMesh(group, 'clip-soft-pad', new THREE.CapsuleGeometry(0.024, width * 0.82, 4, 10), dark, [0, y - 0.047, z + 0.008], [Math.PI / 2, 0, 0])
  return group
}

function earHook(parent, y, side) {
  const gold = material(GOLD, { metalness: 0.5, roughness: 0.34 })
  addMesh(parent, `connector-ear-hook-${side}`, new THREE.TorusGeometry(0.058, 0.010, 7, 22, Math.PI * 1.48), gold, [0, y + 0.060, -0.008], [0, 0, side * 0.28])
  addMesh(parent, `connector-jump-ring-${side}`, new THREE.TorusGeometry(0.024, 0.007, 6, 18), gold, [0, y + 0.006, 0])
}

function fileTexture(id, index) {
  const file = fileURLToPath(new URL(`../source/${id}-texture-${index}.png`, import.meta.url))
  const png = PNG.sync.read(fs.readFileSync(file))
  const texture = new THREE.DataTexture(new Uint8Array(png.data), png.width, png.height, THREE.RGBAFormat)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.flipY = false
  texture.needsUpdate = true
  return texture
}

function replaceFileTextures(group, id) {
  const replaced = []
  group.traverse((object) => {
    if (!object.isMesh) return
    const part = Number(object.name.match(/-part-(\d+)-/)?.[1])
    const textureIndex = id === 'his-003' ? 0 : part - 1
    if (id === 'che-001' && ![1, 2, 3].includes(part)) return
    const mats = Array.isArray(object.material) ? object.material : [object.material]
    for (const mat of mats) {
      mat.map = fileTexture(id, textureIndex)
      mat.needsUpdate = true
      replaced.push(`${object.name}:${textureIndex}`)
    }
    if (object.material.length === 1) object.material = object.material[0]
  })
  if (!replaced.length) throw new Error(`${id}: no source textures replaced`)
}

function extrudedShape(name, shape, depth, mat, bevel = 0.015) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, curveSegments: 14,
    bevelEnabled: true, bevelSegments: 3, bevelSize: bevel, bevelThickness: bevel
  })
  geometry.translate(0, 0, -depth / 2)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, mat)
  mesh.name = name
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function roundedPlaqueShape() {
  const s = new THREE.Shape()
  s.moveTo(-0.25, 0.03)
  s.bezierCurveTo(-0.34, 0.16, -0.31, 0.47, -0.19, 0.61)
  s.bezierCurveTo(-0.08, 0.73, 0.15, 0.70, 0.25, 0.57)
  s.bezierCurveTo(0.35, 0.43, 0.31, 0.17, 0.22, 0.05)
  s.bezierCurveTo(0.10, -0.04, -0.12, -0.05, -0.25, 0.03)
  return s
}

async function buildFeather(root) {
  const vane = new THREE.Shape()
  vane.moveTo(0, 0.02)
  vane.bezierCurveTo(-0.20, 0.20, -0.25, 0.55, -0.055, 0.93)
  vane.quadraticCurveTo(-0.018, 1.015, 0, 1.055)
  vane.quadraticCurveTo(0.030, 1.00, 0.070, 0.92)
  vane.bezierCurveTo(0.255, 0.54, 0.20, 0.20, 0, 0.02)
  const featherMat = material(0xded9c8, { roughness: 0.96, side: THREE.DoubleSide })
  const edgeMat = material(0xf0ecdf, { roughness: 0.96 })
  const shaftMat = material(0xb99b63, { roughness: 0.82 })
  addMesh(root, 'bio-003-rounded-merged-feather-vane', new THREE.ExtrudeGeometry(vane, {
    depth: 0.026, curveSegments: 18, bevelEnabled: true, bevelSegments: 3, bevelSize: 0.012, bevelThickness: 0.012
  }), featherMat)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      const y = 0.22 + i * 0.115
      const reach = 0.16 * Math.sin(Math.PI * (y / 1.02)) + 0.035
      tube(root, `bio-003-merged-barb-${side}-${i}`, [
        [0, y, 0.027], [side * reach * 0.52, y + 0.055, 0.034], [side * reach, y + 0.105, 0.025]
      ], 0.0065, i % 2 ? edgeMat : shaftMat, 14)
    }
  }
  tube(root, 'bio-003-blunt-central-rachis', [[0, -0.055, 0.040], [0.006, 0.40, 0.046], [0, 0.99, 0.038], [0, 1.055, 0.028]], 0.014, shaftMat, 28)
  sphere(root, 'bio-003-rounded-quill-tip', [0, -0.055, 0.035], [0.022, 0.034, 0.020], shaftMat, 14, 10)
  sphere(root, 'connector-feather-head-pad', [0, 0.10, -0.065], [0.16, 0.12, 0.055], material(PAD, { roughness: 0.94 }))
  clip(root, 0.13, -0.105, 0.18)
}

async function buildOracle(root, url) {
  const body = await sourceGroup('his-003', url('his-003'), [0], { width: 0.56, height: 0.68, depth: 0.10 })
  replaceFileTextures(body, 'his-003')
  root.add(body)
  // A slightly larger rounded bone-colored back rim hides the fragile original
  // silhouette edge while the existing glyph texture remains untouched.
  const rim = extrudedShape('connector-oracle-rounded-back-rim', roundedPlaqueShape(), 0.055, material(0xc7ab78, { roughness: 0.9 }), 0.026)
  rim.scale.set(1.055, 1.04, 1)
  rim.position.set(0, -0.015, -0.030)
  root.add(rim)
  clip(root, 0.54, -0.10, 0.16)
}

function crystalGeometry(radius, height) {
  const points = [
    new THREE.Vector2(0, 0), new THREE.Vector2(radius * 0.82, 0.015),
    new THREE.Vector2(radius, height * 0.12), new THREE.Vector2(radius, height * 0.70),
    new THREE.Vector2(radius * 0.88, height * 0.88), new THREE.Vector2(radius * 0.52, height * 0.97),
    new THREE.Vector2(radius * 0.18, height), new THREE.Vector2(0, height)
  ]
  return new THREE.LatheGeometry(points, 6)
}

async function buildSalt(root) {
  const crystalMat = material(0x8fc8c4, { roughness: 0.38, metalness: 0.04, flatShading: true })
  const lightMat = material(0xb9ddd8, { roughness: 0.44, metalness: 0.02, flatShading: true })
  const definitions = [
    [-0.14, 0.05, -0.02, 0.105, 0.43, -0.10, lightMat],
    [0.03, 0.04, 0.02, 0.135, 0.64, 0.03, crystalMat],
    [0.18, 0.04, -0.03, 0.095, 0.40, 0.12, lightMat]
  ]
  for (let i = 0; i < definitions.length; i += 1) {
    const [x, y, z, r, h, rz, mat] = definitions[i]
    const crystal = addMesh(root, `geo-019-rounded-crystal-${i}`, crystalGeometry(r, h), mat, [x, y, z], [0.02, i * 0.34, rz])
    crystal.name = `geo-019-rounded-crystal-${i}`
  }
  addMesh(root, 'connector-salt-oval-gold-cup', new THREE.CylinderGeometry(0.28, 0.23, 0.085, 18), material(GOLD, { metalness: 0.46, roughness: 0.38 }), [0.015, 0.035, -0.015])
  addMesh(root, 'connector-salt-soft-backplate', new RoundedBoxGeometry(0.47, 0.48, 0.06, 4, 0.055), material(0x806b4d, { roughness: 0.82 }), [0.02, 0.31, -0.11])
  clip(root, 0.34, -0.16, 0.17)
}

async function buildEco(root, url) {
  const body = await sourceGroup('mor-009', url('mor-009'), [0, 1, 2, 3, 4], { height: 0.58, width: 0.58, depth: 0.12 })
  root.add(body)
  clip(root, 0.46, -0.085, 0.16)
}

async function buildLetter(root, url) {
  const body = await sourceGroup('mor-010', url('mor-010'), [0, 1, 2, 3], { height: 0.50, width: 0.66, depth: 0.14 })
  root.add(body)
  const paperMat = material(0xeee5cf, { roughness: 0.94 })
  addMesh(root, 'connector-letter-rounded-back-seal', new RoundedBoxGeometry(0.60, 0.40, 0.035, 4, 0.035), paperMat, [0, 0.23, -0.075])
  clip(root, 0.36, -0.11, 0.18)
}

async function buildPinecone(root, url) {
  const body = await sourceGroup('bio-004', url('bio-004'), [0, 1, 2, 3], { height: 0.62, width: 0.38, depth: 0.34 })
  root.add(body)
  addMesh(root, 'connector-pinecone-rounded-clip-cup', new THREE.SphereGeometry(1, 18, 12), material(0x76513e, { roughness: 0.9 }), [0, 0.29, -0.18], [0, 0, 0], [0.17, 0.23, 0.065])
  clip(root, 0.33, -0.23, 0.16)
}

async function buildElement(root, url) {
  const body = await sourceGroup('che-001', url('che-001'), [0, 1, 2, 3], { height: 0.55, width: 0.55, depth: 0.55 })
  replaceFileTextures(body, 'che-001')
  root.add(body)
  clip(root, 0.30, -0.285, 0.16)
}

function scallopShape() {
  const s = new THREE.Shape()
  s.moveTo(0, 0.015)
  s.bezierCurveTo(-0.10, 0.10, -0.31, 0.24, -0.31, 0.39)
  s.bezierCurveTo(-0.31, 0.48, -0.22, 0.50, -0.16, 0.46)
  s.bezierCurveTo(-0.10, 0.54, -0.035, 0.52, 0, 0.48)
  s.bezierCurveTo(0.04, 0.53, 0.11, 0.54, 0.17, 0.46)
  s.bezierCurveTo(0.24, 0.51, 0.32, 0.47, 0.31, 0.38)
  s.bezierCurveTo(0.30, 0.23, 0.10, 0.09, 0, 0.015)
  return s
}

async function buildShellEarrings(root) {
  const shellMat = material(0xd97945, { roughness: 0.84, side: THREE.DoubleSide })
  const ribMat = material(0xefaa70, { roughness: 0.86 })
  const hingeMat = material(0xf0d6ae, { roughness: 0.8 })
  for (const side of [-1, 1]) {
    const pair = new THREE.Group()
    pair.name = side > 0 ? 'ear-left-plusX' : 'ear-right-minusX'
    pair.position.set(side * 0.97, 2.73, 0.36)
    pair.rotation.set(0.02, side * 0.68, side * 0.04)
    const shell = extrudedShape(`bio-007-rounded-scallop-${side}`, scallopShape(), 0.032, shellMat, 0.015)
    pair.add(shell)
    for (let i = -3; i <= 3; i += 1) {
      const endX = i * 0.078
      const endY = 0.43 - Math.abs(i) * 0.018
      tube(pair, `bio-007-radial-rib-${side}-${i}`, [[0, 0.055, 0.030], [endX * 0.45, endY * 0.55, 0.038], [endX, endY, 0.028]], 0.0065, ribMat, 16)
    }
    sphere(pair, `bio-007-rounded-hinge-${side}`, [0, 0.028, 0.025], [0.070, 0.041, 0.035], hingeMat, 16, 10)
    earHook(pair, 0.50, side)
    root.add(pair)
  }
}

function fishScaleShape() {
  const s = new THREE.Shape()
  s.moveTo(0, -0.03)
  s.bezierCurveTo(-0.16, 0.06, -0.32, 0.22, -0.31, 0.39)
  s.quadraticCurveTo(-0.30, 0.49, -0.20, 0.47)
  s.quadraticCurveTo(-0.12, 0.54, -0.04, 0.49)
  s.quadraticCurveTo(0.04, 0.54, 0.12, 0.49)
  s.quadraticCurveTo(0.23, 0.53, 0.29, 0.44)
  s.bezierCurveTo(0.34, 0.27, 0.17, 0.08, 0, -0.03)
  return s
}

async function buildScaleMask(root) {
  const pivot = new THREE.Group()
  pivot.name = 'mask-right-cheek-pivot'
  pivot.position.set(0.77, 2.76, 0.61)
  pivot.rotation.set(-0.04, 0.60, -0.25)
  const pearl = material(0xc8d2bd, { roughness: 0.46, metalness: 0.08, side: THREE.DoubleSide })
  const rimMat = material(0xe7e6cd, { roughness: 0.58, metalness: 0.04 })
  const growth = material(0x879781, { roughness: 0.62 })
  const outer = extrudedShape('bio-013-rounded-scale-outer-rim', fishScaleShape(), 0.035, rimMat, 0.014)
  pivot.add(outer)
  const inner = extrudedShape('bio-013-pearl-scale-face', fishScaleShape(), 0.018, pearl, 0.010)
  inner.scale.set(0.91, 0.91, 1)
  inner.position.set(0, 0.018, 0.025)
  pivot.add(inner)
  for (let i = 0; i < 5; i += 1) {
    const y = 0.085 + i * 0.071
    const width = 0.10 + i * 0.035
    tube(pivot, `bio-013-concentric-growth-ring-${i}`, [
      [-width, y + 0.015, 0.047], [-width * 0.48, y + 0.052, 0.052],
      [0, y + 0.064, 0.054], [width * 0.48, y + 0.052, 0.052], [width, y + 0.015, 0.047]
    ], 0.0055, growth, 20)
  }
  sphere(pivot, 'connector-cheek-soft-pad', [-0.19, 0.10, -0.050], [0.040, 0.025, 0.018], material(0xe7c6a6, { transparent: true, opacity: 0.42, roughness: 0.95 }))
  root.add(pivot)
  const filament = material(0xf1dfc7, { transparent: true, opacity: 0.30, roughness: 0.6 })
  tube(root, 'connector-transparent-ear-filament', [[1.00, 2.98, 0.40], [1.08, 3.03, 0.20], [0.98, 3.10, 0.02]], 0.008, filament, 16)
}

async function buildSeedBag(root, url) {
  const product = new THREE.Group()
  product.name = 'bio-006-outward-facing-pouch'
  product.rotation.y = Math.PI
  const body = await sourceGroup('bio-006', url('bio-006'), [0, 4, 5], { width: 0.66, height: 0.76, depth: 0.48 })
  product.add(body)
  root.add(product)
  const leather = material(LEATHER, { roughness: 0.88 })
  const rope = material(0x5d4630, { roughness: 0.94 })
  const strap = material(0x6b5144, { roughness: 0.9 })
  const seed = material(0xb78036, { roughness: 0.92 })
  addMesh(root, 'connector-seedbag-rolled-cuff', new THREE.TorusGeometry(0.245, 0.034, 8, 24), rope, [0, 0.70, 0], [Math.PI / 2, 0, 0], [1, 0.76, 1])
  tube(root, 'connector-seedbag-fixed-drawstring', [[-0.22, 0.67, 0.16], [-0.08, 0.62, 0.24], [0.10, 0.64, 0.24], [0.23, 0.69, 0.15]], 0.018, rope, 20)
  for (let i = 0; i < 3; i += 1) {
    const x = -0.10 + i * 0.10
    sphere(root, `bio-006-attached-seed-relief-${i}`, [x, 0.73 + (i % 2) * 0.025, 0.10], [0.052, 0.035, 0.030], seed, 14, 10)
  }
  tube(root, 'connector-seedbag-short-blunt-rope-end-a', [[0.17, 0.65, 0.20], [0.27, 0.55, 0.25], [0.25, 0.46, 0.25]], 0.017, rope, 16)
  sphere(root, 'connector-rope-end-cap-a', [0.25, 0.45, 0.25], [0.024, 0.030, 0.024], rope, 12, 8)
  sphere(root, 'connector-back-soft-panel', [0, 0.43, 0.31], [0.31, 0.34, 0.065], strap)
  tube(root, 'connector-top-carry-handle', [[-0.16, 0.73, 0.03], [-0.12, 0.91, 0.07], [0.12, 0.91, 0.07], [0.16, 0.73, 0.03]], 0.032, leather)
  for (const side of [-1, 1]) {
    tube(root, `connector-shoulder-strap-${side}`, [
      [side * 0.23, 0.68, 0.31], [side * 0.30, 0.88, 0.45], [side * 0.34, 0.84, 0.64],
      [side * 0.33, 0.62, 0.51], [side * 0.31, 0.34, 0.39], [side * 0.28, 0.08, 0.34]
    ], 0.038, strap, 24)
    addMesh(root, `connector-strap-buckle-${side}`, new RoundedBoxGeometry(0.085, 0.060, 0.020, 3, 0.012), material(GOLD, { metalness: 0.45, roughness: 0.4 }), [side * 0.32, 0.40, 0.43])
  }
}

function grip(root, y = -0.25, z = 0.02) {
  const leather = material(LEATHER, { roughness: 0.86 })
  addMesh(root, 'connector-hand-grip', new THREE.CapsuleGeometry(0.055, 0.17, 5, 12), leather, [0, y, z])
  const gold = material(GOLD, { metalness: 0.45, roughness: 0.38 })
  addMesh(root, 'connector-grip-collar', new THREE.CylinderGeometry(0.073, 0.073, 0.042, 16), gold, [0, y + 0.12, z])
  tube(root, 'connector-wrist-loop', [[-0.06, y - 0.07, z], [0.16, y - 0.14, z - 0.02], [0.20, y + 0.03, z - 0.08], [0.06, y + 0.07, z - 0.04]], 0.018, leather, 20)
}

async function buildGavel(root, url) {
  const body = await sourceGroup('mor-006', url('mor-006'), [3, 4, 5], { height: 0.62, width: 0.50, depth: 0.30 }, { anchor: 'center' })
  root.add(body)
  const leather = material(LEATHER, { roughness: 0.86 })
  const collar = material(GOLD, { metalness: 0.45, roughness: 0.38 })
  // The source handle runs diagonally from the head to its rounded butt.
  // Wrap that handle itself instead of adding a second vertical shaft.
  const handleWrap = new THREE.Group()
  handleWrap.name = 'connector-gavel-handle-sleeve-and-wrist-loop'
  handleWrap.position.set(0.16, -0.17, 0)
  handleWrap.rotation.z = -0.43
  root.add(handleWrap)
  addMesh(handleWrap, 'connector-hand-grip', new THREE.CapsuleGeometry(0.047, 0.14, 5, 12), leather, [0, 0, 0])
  addMesh(handleWrap, 'connector-grip-collar', new THREE.CylinderGeometry(0.057, 0.057, 0.035, 14), collar, [0, 0.095, 0])
  tube(root, 'connector-wrist-loop', [[0.22, -0.27, 0], [0.39, -0.34, -0.02], [0.40, -0.17, -0.07], [0.25, -0.13, -0.04]], 0.016, leather, 20)
}

function starGeometry() {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? 0.035 : 0.082
    const angle = Math.PI / 2 + i * Math.PI / 5
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius
    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }
  s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 })
}

async function buildPotion(root, url) {
  const body = await sourceGroup('che-020', url('che-020'), [1, 3], { height: 0.62, width: 0.40, depth: 0.40 }, {
    anchor: 'center',
    materials: (mat) => {
      if (mat.transparent) {
        const copy = mat.clone()
        copy.transparent = true
        copy.opacity = 0.40
        copy.depthWrite = false
        copy.side = THREE.DoubleSide
        copy.roughness = 0.26
        return copy
      }
      return mat
    }
  })
  body.traverse((object) => { if (/part-1-/.test(object.name)) object.renderOrder = 3 })
  root.add(body)
  const glass = material(0xc5e1dc, { transparent: true, opacity: 0.34, roughness: 0.28, depthWrite: false, side: THREE.DoubleSide })
  addMesh(root, 'source-recreated-glass-neck-rim', new THREE.TorusGeometry(0.060, 0.010, 7, 20), glass, [0, 0.285, 0], [Math.PI / 2, 0, 0])
  addMesh(root, 'che-020-fixed-rounded-stopper', new THREE.CylinderGeometry(0.060, 0.052, 0.105, 14), material(0x8b6337, { roughness: 0.88 }), [0, 0.35, 0])
  addMesh(root, 'che-020-gold-neck-collar', new THREE.CylinderGeometry(0.075, 0.075, 0.042, 16), material(GOLD, { metalness: 0.48, roughness: 0.36 }), [0, 0.295, 0])
  const starMat = material(GOLD, { metalness: 0.42, roughness: 0.4 })
  addMesh(root, 'che-020-blunt-star-relief-front', starGeometry(), starMat, [0, -0.055, 0.205])
  const leather = material(LEATHER, { roughness: 0.88 })
  addMesh(root, 'connector-bottle-lower-sleeve', new THREE.CylinderGeometry(0.151, 0.137, 0.16, 18, 1, true), leather, [0, -0.225, 0])
  addMesh(root, 'connector-bottle-grip-band', new THREE.TorusGeometry(0.143, 0.020, 7, 24), leather, [0, -0.145, 0], [Math.PI / 2, 0, 0])
  tube(root, 'connector-bottle-wrist-loop', [[0.12, -0.16, 0], [0.29, -0.20, -0.02], [0.28, -0.35, -0.05], [0.10, -0.34, -0.02]], 0.017, leather, 22)
}

const BUILDERS = {
  'cw3-hat-feather': buildFeather,
  'cw3-clip-oracle': buildOracle,
  'cw3-clip-salt': buildSalt,
  'cw3-clip-eco': buildEco,
  'cw3-clip-letter': buildLetter,
  'cw3-clip-pinecone': buildPinecone,
  'cw3-clip-element': buildElement,
  'cw3-ear-shell': buildShellEarrings,
  'cw3-mask-scale': buildScaleMask,
  'cw3-back-seedbag': buildSeedBag,
  'cw3-tool-gavel': buildGavel,
  'cw3-tool-potion': buildPotion
}

export async function buildItem(item, sourceUrl) {
  const root = new THREE.Group()
  root.name = item.id
  root.position.fromArray(item.defaultTransform.position)
  root.rotation.set(...item.defaultTransform.rotation)
  root.scale.fromArray(item.defaultTransform.scale)
  root.userData = {
    itemId: item.id, sourceId: item.sourceId, sourceName: item.sourceName,
    slot: item.slot, anchor: item.anchor, coordinateSpace: 'v1-normalized-avatar-root',
    glbRoot: 'Do not apply defaultTransform again when loading this GLB.',
    conversion: item.conversion, recognition: item.recognition,
    slotAdjustment: item.slotAdjustment || null
  }
  await BUILDERS[item.id](root, sourceUrl)
  root.updateMatrixWorld(true)
  return root
}
