import * as THREE from 'three'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const loader = new GLTFLoader()
const sourceCache = new Map()
const materialCache = new Map()
const GOLD = 0xd8b36a
const DARK_GOLD = 0x9c743d
const LEATHER = 0x76513e
const PAD = 0x5b4a43
const MINT = 0x74b8a2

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
  const parts = source.children.filter((child) => child.isMesh)
  if (!parts.length) throw new Error(`source ${id} has no direct mesh children`)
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
  if (options.anchor === 'center') {
    group.position.set(-center.x, -center.y, -center.z)
  } else {
    group.position.set(-center.x, -scaledBox.min.y, -center.z)
  }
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

export function clip(parent, y, z, width = 0.20) {
  const group = new THREE.Group()
  group.name = 'connector-hidden-duckbill-clip'
  parent.add(group)
  const gold = material(GOLD, { metalness: 0.48, roughness: 0.36 })
  const dark = material(PAD, { roughness: 0.9 })
  addMesh(group, 'clip-upper-gold', new THREE.CapsuleGeometry(0.025, width, 4, 10), gold, [0, y + 0.025, z], [Math.PI / 2, 0, 0])
  addMesh(group, 'clip-lower-gold', new THREE.CapsuleGeometry(0.021, width * 0.88, 4, 10), gold, [0, y - 0.026, z - 0.018], [Math.PI / 2, 0, 0])
  addMesh(group, 'clip-soft-pad', new THREE.CapsuleGeometry(0.026, width * 0.82, 4, 10), dark, [0, y - 0.047, z + 0.008], [Math.PI / 2, 0, 0])
  return group
}

function earHook(parent, y, side) {
  const gold = material(GOLD, { metalness: 0.5, roughness: 0.34 })
  addMesh(parent, `connector-ear-hook-${side}`, new THREE.TorusGeometry(0.060, 0.010, 7, 22, Math.PI * 1.48), gold, [0, y + 0.065, -0.005], [0, 0, side * 0.28])
  addMesh(parent, `connector-jump-ring-${side}`, new THREE.TorusGeometry(0.026, 0.007, 6, 18), gold, [0, y + 0.008, 0])
}

function glassMaterial(mat, opacity = 0.82) {
  const clone = mat.clone()
  clone.transparent = true
  clone.opacity = opacity
  clone.depthWrite = false
  clone.side = THREE.DoubleSide
  clone.roughness = 0.24
  return clone
}

async function buildNest(root, url) {
  const body = await sourceGroup('bio-014', url('bio-014'), [1, 2, 3], { width: 1.34, height: 0.66, depth: 1.02 })
  const eggs = body.getObjectByName('bio-014-part-3-mesh_3')
  if (eggs) { eggs.position.y += 0.13; eggs.position.z += 0.16 }
  root.add(body)
  const twig = material(0x9a6837, { roughness: 0.95 })
  tube(root, 'connector-nest-back-band', [[-0.48, 0.12, -0.30], [-0.30, -0.03, -0.47], [0, -0.08, -0.52], [0.30, -0.03, -0.47], [0.48, 0.12, -0.30]], 0.032, twig)
  clip(root, 0.18, -0.37, 0.24)
  const leaf = material(0x6f9c4c, { roughness: 0.9, side: THREE.DoubleSide })
  sphere(root, 'source-recreated-small-leaf-a', [0.55, 0.34, 0.19], [0.13, 0.047, 0.025], leaf).rotation.z = 0.42
  sphere(root, 'source-recreated-small-leaf-b', [0.47, 0.30, 0.22], [0.11, 0.040, 0.022], leaf).rotation.z = -0.35
}

async function buildFox(root, url) {
  const body = await sourceGroup('geo-013', url('geo-013'), [1, 2, 3, 4], { width: 1.06, height: 1.22, depth: 0.88 })
  root.add(body)
  const cream = material(0xe9e4d4, { roughness: 0.96 })
  sphere(root, 'connector-fox-head-pad', [0, 0.66, -0.28], [0.43, 0.35, 0.18], cream)
  clip(root, 0.65, -0.43, 0.25)
}

async function buildSatellite(root, url) {
  const body = await sourceGroup('his-020', url('his-020'), [0, 1, 2, 3, 4], { width: 0.76, height: 0.66, depth: 0.58 })
  root.add(body)
  clip(root, 0.32, -0.16, 0.18)
}

async function buildConstitution(root, url) {
  const { parts } = await loadSource('mor-001', url('mor-001'))
  const group = new THREE.Group()
  group.name = 'source-mor-001-shortened-card-and-tassel'
  // Keep the top fixed and compress only the long card body; move tassel up to the new bottom.
  const top = 1.2
  const yScale = 0.68
  for (const index of [0, 1, 2, 3]) {
    const copy = clonePart(parts[index])
    const matrix = new THREE.Matrix4().makeTranslation(0, top, 0)
      .multiply(new THREE.Matrix4().makeScale(1, yScale, 1))
      .multiply(new THREE.Matrix4().makeTranslation(0, -top, 0))
    copy.matrixAutoUpdate = false
    copy.matrix.copy(matrix)
    group.add(copy)
  }
  for (const index of [4, 5]) {
    const copy = clonePart(parts[index])
    copy.position.y += 0.57
    group.add(copy)
  }
  root.add(group)
  group.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(group)
  const size = box.getSize(new THREE.Vector3())
  const scale = Math.min(0.34 / size.x, 0.88 / size.y)
  const center = box.getCenter(new THREE.Vector3())
  group.scale.setScalar(scale)
  group.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale)
  clip(root, 0.60, -0.075, 0.16)
}

async function buildMolecule(root, url) {
  const body = await sourceGroup('che-011', url('che-011'), [0, 1, 2, 3, 4, 5], { width: 0.70, height: 0.58, depth: 0.52 })
  root.add(body)
  clip(root, 0.30, -0.17, 0.17)
}

function sourceGlyphTexture(id) {
  const file = fileURLToPath(new URL(`../source/${id}-banliang-glyphs-cropped.png`, import.meta.url))
  const buffer = fs.readFileSync(file)
  const png = PNG.sync.read(buffer)
  const texture = new THREE.DataTexture(new Uint8Array(png.data), png.width, png.height, THREE.RGBAFormat)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.flipY = false
  texture.needsUpdate = true
  return texture
}

function urlForSource(id) {
  const subject = id.split('-')[0]
  const root = process.env.COLLECTIBLES_ROOT || new URL('../source/collectibles/', import.meta.url).pathname
  return new URL(`file://${root}/${subject}/models/${id}.glb`)
}

async function buildCoin(root, url) {
  // Nodes 0–2 are the coin body. Node 3 is the source's full-face glyph UV
  // plane; use only its cropped RGBA glyphs on a new shallow decal instead.
  const body = await sourceGroup('his-004', url('his-004'), [0, 1, 2], { height: 0.55, depth: 0.07 })
  const glyphMap = sourceGlyphTexture('his-004')
  const glyphMaterial = new THREE.MeshStandardMaterial({
    map: glyphMap, transparent: true, alphaTest: 0.06, depthWrite: false,
    roughness: 0.62, metalness: 0.22, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
  })
  const holeMat = material(0x3a2817, { metalness: 0.12, roughness: 0.86 })
  addMesh(body, 'connector-recessed-square-hole', new THREE.BoxGeometry(0.60, 0.60, 0.010), holeMat, [0, 0, 0.180])
  addMesh(body, 'source-his-004-banliang-glyph-decal', new THREE.PlaneGeometry(1.50, 0.64), glyphMaterial, [0, 0, 0.198])
  root.add(body)
  clip(root, 0.28, -0.075, 0.16)
}

async function buildLeafEarrings(root, url) {
  for (const side of [-1, 1]) {
    const pair = new THREE.Group()
    pair.name = side > 0 ? 'ear-left-plusX' : 'ear-right-minusX'
    pair.position.set(side * 0.96, 2.76, 0.36)
    pair.rotation.set(0.02, side * 0.68, side * 0.04)
    const leaf = await sourceGroup('bio-001', url('bio-001'), [0, 1, 2], { height: 0.43, width: 0.24 })
    pair.add(leaf)
    earHook(pair, 0.43, side)
    root.add(pair)
  }
}

async function buildCrystalEarrings(root, url) {
  for (const side of [-1, 1]) {
    const pair = new THREE.Group()
    pair.name = side > 0 ? 'ear-left-plusX' : 'ear-right-minusX'
    pair.position.set(side * 0.98, 2.77, 0.36)
    pair.rotation.set(0.02, side * 0.68, side * 0.04)
    const crystal = await sourceGroup('che-004', url('che-004'), [1, 2], { height: 0.37, width: 0.31 }, {
      materials: (mat) => glassMaterial(mat, 0.9)
    })
    pair.add(crystal)
    const gold = material(GOLD, { metalness: 0.5, roughness: 0.34 })
    addMesh(pair, `connector-crystal-cup-${side}`, new THREE.CylinderGeometry(0.075, 0.045, 0.055, 12), gold, [0, 0.035, 0])
    earHook(pair, 0.37, side)
    root.add(pair)
  }
}

async function buildButterflyMask(root, url) {
  const pivot = new THREE.Group()
  pivot.name = 'mask-right-cheek-pivot'
  pivot.position.set(0.76, 2.88, 0.61)
  pivot.rotation.set(-0.04, 0.60, -0.28)
  const wing = await sourceGroup('bio-009', url('bio-009'), [0, 1, 2], { width: 0.58, height: 0.60 }, { anchor: 'center' })
  wing.traverse((object) => {
    if (!object.isMesh) return
    const mats = Array.isArray(object.material) ? object.material : [object.material]
    object.material = mats.map((mat) => {
      const copy = mat.clone()
      copy.side = THREE.DoubleSide
      copy.roughness = 0.84
      return copy
    })
    if (object.material.length === 1) object.material = object.material[0]
  })
  pivot.add(wing)
  sphere(pivot, 'connector-cheek-soft-pad', [-0.19, -0.18, -0.045], [0.040, 0.024, 0.018], material(0xe7c6a6, { transparent: true, opacity: 0.42, roughness: 0.95 }))
  root.add(pivot)
  const filament = material(0xf1dfc7, { transparent: true, opacity: 0.28, roughness: 0.6 })
  tube(root, 'connector-transparent-ear-filament', [[1.00, 2.98, 0.40], [1.08, 3.03, 0.20], [0.98, 3.10, 0.02]], 0.008, filament, 16)
}

async function buildYarnBackpack(root, url) {
  const ball = await sourceGroup('geo-004', url('geo-004'), [0, 1], { width: 0.82, height: 0.82, depth: 0.74 }, { anchor: 'center' })
  ball.position.set(0, 0.49, 0)
  root.add(ball)
  const needle = await sourceGroup('geo-004', url('geo-004'), [3], { height: 0.46 })
  needle.position.set(0.34, 0.54, 0.10)
  needle.rotation.z = -0.22
  root.add(needle)
  const leather = material(LEATHER, { roughness: 0.86 })
  const strap = material(0x6b5144, { roughness: 0.9 })
  sphere(root, 'connector-back-soft-panel', [0, 0.47, 0.34], [0.34, 0.36, 0.07], strap)
  tube(root, 'connector-top-carry-handle', [[-0.18, 0.83, 0.05], [-0.14, 1.02, 0.08], [0.14, 1.02, 0.08], [0.18, 0.83, 0.05]], 0.035, leather)
  for (const side of [-1, 1]) {
    tube(root, `connector-shoulder-strap-${side}`, [
      [side * 0.25, 0.76, 0.34], [side * 0.31, 0.94, 0.46], [side * 0.35, 0.92, 0.65],
      [side * 0.36, 0.70, 0.52], [side * 0.34, 0.38, 0.40], [side * 0.31, 0.10, 0.36]
    ], 0.040, strap, 26)
    addMesh(root, `connector-strap-buckle-${side}`, new THREE.BoxGeometry(0.09, 0.065, 0.022), material(GOLD, { metalness: 0.45, roughness: 0.4 }), [side * 0.35, 0.43, 0.45])
  }
  tube(root, 'connector-short-yarn-tail', [[0.31, 0.19, 0.10], [0.43, 0.06, 0.16], [0.39, -0.08, 0.20], [0.28, -0.06, 0.22]], 0.018, material(0x78a7b3, { roughness: 0.95 }))
}

function grip(root, y = -0.25, z = 0.02) {
  const leather = material(LEATHER, { roughness: 0.86 })
  addMesh(root, 'connector-hand-grip', new THREE.CapsuleGeometry(0.055, 0.19, 5, 12), leather, [0, y, z])
  const gold = material(GOLD, { metalness: 0.45, roughness: 0.38 })
  addMesh(root, 'connector-grip-collar', new THREE.CylinderGeometry(0.075, 0.075, 0.045, 16), gold, [0, y + 0.13, z])
  tube(root, 'connector-wrist-loop', [[-0.06, y - 0.08, z], [0.16, y - 0.15, z - 0.02], [0.20, y + 0.03, z - 0.08], [0.06, y + 0.08, z - 0.04]], 0.018, leather, 20)
}

async function buildCompass(root, url) {
  const body = await sourceGroup('geo-020', url('geo-020'), [0, 1, 2, 3, 4, 5, 6], { height: 0.50, width: 0.46 }, { anchor: 'center' })
  root.add(body)
  grip(root, -0.31, -0.015)
}

async function buildSandBottle(root, url) {
  const body = await sourceGroup('geo-017', url('geo-017'), [0, 1, 2, 3, 4, 5, 6], { height: 0.60, width: 0.30 }, {
    anchor: 'center',
    materials: (mat) => mat.transparent ? glassMaterial(mat, 0.42) : mat
  })
  body.traverse((object) => { if (/part-0-/.test(object.name)) object.renderOrder = 3 })
  root.add(body)
  // The source glass envelope can sort behind the opaque sand in a single-item
  // hand render. A small solid rim/neck and opaque sand preserve the silhouette.
  const glass = material(0xc5e1dc, { transparent: true, opacity: 0.34, roughness: 0.28, depthWrite: false, side: THREE.DoubleSide })
  addMesh(root, 'source-recreated-glass-neck-rim', new THREE.TorusGeometry(0.052, 0.009, 7, 20), glass, [0, 0.245, 0], [Math.PI / 2, 0, 0])
  const leather = material(LEATHER, { roughness: 0.88 })
  addMesh(root, 'connector-bottle-lower-sleeve', new THREE.CylinderGeometry(0.145, 0.13, 0.18, 18, 1, true), leather, [0, -0.17, 0])
  addMesh(root, 'connector-bottle-grip-band', new THREE.TorusGeometry(0.139, 0.022, 7, 24), leather, [0, -0.09, 0], [Math.PI / 2, 0, 0])
  grip(root, -0.39, 0.0)
  tube(root, 'connector-bottle-wrist-cord', [[0.12, -0.11, 0], [0.25, -0.20, -0.02], [0.22, -0.36, -0.04], [0.07, -0.34, -0.02]], 0.014, leather)
}

const BUILDERS = {
  'cw2-hat-nest': buildNest,
  'cw2-hat-fox': buildFox,
  'cw2-clip-satellite': buildSatellite,
  'cw2-clip-constitution': buildConstitution,
  'cw2-clip-molecule': buildMolecule,
  'cw2-clip-coin': buildCoin,
  'cw2-ear-leaf': buildLeafEarrings,
  'cw2-ear-crystal': buildCrystalEarrings,
  'cw2-mask-butterfly': buildButterflyMask,
  'cw2-back-yarn': buildYarnBackpack,
  'cw2-tool-compass': buildCompass,
  'cw2-tool-sand': buildSandBottle
}

export async function buildItem(item, sourceUrl) {
  const root = new THREE.Group()
  root.name = item.id
  root.position.fromArray(item.defaultTransform.position)
  root.rotation.set(...item.defaultTransform.rotation)
  root.scale.fromArray(item.defaultTransform.scale)
  root.userData = {
    itemId: item.id,
    sourceId: item.sourceId,
    sourceName: item.sourceName,
    slot: item.slot,
    anchor: item.anchor,
    coordinateSpace: 'v1-normalized-avatar-root',
    glbRoot: 'Do not apply defaultTransform again when loading this GLB.',
    conversion: item.conversion,
    recognition: item.recognition
  }
  await BUILDERS[item.id](root, sourceUrl)
  root.updateMatrixWorld(true)
  return root
}
