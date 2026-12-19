import * as THREE from 'three'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { SimplifyModifier } from 'three/addons/modifiers/SimplifyModifier.js'
import { COORDINATE_SPACE } from '../items.mjs'

const loader = new GLTFLoader()
const sourceCache = new Map()
const materialCache = new Map()
const GOLD = 0xd8b36a, LEATHER = 0x76513e, PAD = 0x5b4a43, ROPE = 0x5d4630

export function material(color, options = {}) {
  const key = `${color}:${JSON.stringify(options)}`
  if (!materialCache.has(key)) materialCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.02, ...options }))
  return materialCache.get(key)
}
export async function loadSource(id, url) {
  if (!sourceCache.has(id)) sourceCache.set(id, loader.loadAsync(url))
  const gltf = await sourceCache.get(id)
  const source = gltf.scene.getObjectByName(id) || gltf.scene
  const parts = []
  source.traverse((child) => { if (child.isMesh) parts.push(child) })
  if (!parts.length) throw new Error(`${id}: no meshes`)
  return { gltf, source, parts }
}
function clonePart(part) { const copy = part.clone(true); copy.geometry = part.geometry; copy.material = part.material; return copy }

// Filter whole source triangles in local source coordinates. All b7 source
// nodes have identity transforms; the preserved world matrix is still copied
// below so this remains safe if an intermediate transform is introduced.
function filterTriangles(geometry, predicate, name) {
  const position = geometry.getAttribute('position')
  const index = geometry.index
  const src = index ? Array.from(index.array) : Array.from({ length: position.count }, (_, i) => i)
  const kept = []
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), center = new THREE.Vector3()
  for (let i = 0; i + 2 < src.length; i += 3) {
    a.fromBufferAttribute(position, src[i]); b.fromBufferAttribute(position, src[i + 1]); c.fromBufferAttribute(position, src[i + 2])
    center.copy(a).add(b).add(c).multiplyScalar(1 / 3)
    if (predicate(center, a, b, c)) kept.push(src[i], src[i + 1], src[i + 2])
  }
  if (!kept.length) throw new Error(`filter removed all triangles: ${name}`)
  const result = geometry.clone()
  // Always create a real index. Merely assigning an index to a non-indexed
  // source leaves the original position count and draw range intact.
  result.setIndex(kept)
  result.computeBoundingBox(); result.computeBoundingSphere()
  return result
}
function deformPositions(geometry, fn) {
  const position = geometry.getAttribute('position')
  const v = new THREE.Vector3()
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i); fn(v, i); position.setXYZ(i, v.x, v.y, v.z)
  }
  position.needsUpdate = true
  geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere()
}
function soften(geometry) {
  const copy = mergeVertices(geometry, 1e-4)
  copy.computeVertexNormals()
  return copy
}
function decimate(geometry, removeRatio) {
  const triangles = (geometry.index?.count || geometry.attributes.position.count) / 3
  const remove = Math.floor(triangles * removeRatio)
  if (remove < 12 || remove >= triangles - 24) return geometry
  try {
    const result = new SimplifyModifier().modify(geometry, remove)
    result.computeBoundingBox(); result.computeBoundingSphere()
    return result
  } catch (error) {
    console.warn('simplify skipped:', error.message)
    return geometry
  }
}

export async function sourceGroup(id, url, indices, size, options = {}) {
  const { parts } = await loadSource(id, url)
  const group = new THREE.Group(); group.name = `source-${id}-parts-${indices.join('-')}`
  for (const index of indices) {
    if (!parts[index]) throw new Error(`${id}: missing part ${index}`)
    const original = parts[index]
    const copy = clonePart(original)
    original.updateWorldMatrix(true, false)
    copy.matrixAutoUpdate = false
    copy.matrix.copy(original.matrixWorld)
    copy.name = `${id}-part-${index}-${copy.name || 'mesh'}`
    if (options.filter) {
      const filtered = options.filter(index, copy)
      if (filtered === false) continue
      if (filtered) copy.geometry = filtered
    }
    if (options.deform) copy.geometry = copy.geometry.clone(), options.deform(index, copy.geometry, copy)
    if (options.softenParts?.includes(index)) copy.geometry = soften(copy.geometry)
    const ratio = options.simplify?.[index]
    if (ratio) copy.geometry = decimate(copy.geometry, ratio)
    group.add(copy)
  }
  if (!group.children.length) throw new Error(`${id}: no retained parts`)
  if (options.materials) group.traverse((object) => {
    if (!object.isMesh) return
    const mats = Array.isArray(object.material) ? object.material : [object.material]
    object.material = mats.map((mat) => options.materials(mat, object.name) || mat)
    if (object.material.length === 1) object.material = object.material[0]
  })
  group.updateMatrixWorld(true)
  const raw = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3())
  const scales = []
  if (size.width) scales.push(size.width / raw.x)
  if (size.height) scales.push(size.height / raw.y)
  if (size.depth) scales.push(size.depth / raw.z)
  const scale = size.mode === 'all' ? Math.max(...scales) : Math.min(...scales)
  if (!Number.isFinite(scale) || scale <= 0) throw new Error(`${id}: invalid bounds ${raw.toArray()}`)
  group.scale.setScalar(scale); group.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(group), center = box.getCenter(new THREE.Vector3())
  group.position.set(-center.x, options.anchor === 'center' ? -center.y : -box.min.y, -center.z)
  group.updateMatrixWorld(true)
  return group
}
export function addMesh(parent, name, geometry, mat, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
  const object = new THREE.Mesh(geometry, mat); object.name = name; object.position.fromArray(position); object.rotation.set(...rotation); object.scale.fromArray(scale); object.castShadow = true; object.receiveShadow = true; parent.add(object); return object
}
export function sphere(parent, name, pos, scale, mat, width = 16, height = 10) { return addMesh(parent, name, new THREE.SphereGeometry(1, width, height), mat, pos, [0, 0, 0], scale) }
export function tube(parent, name, points, radius, mat, segments = 20) { return addMesh(parent, name, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, radius, 7, false), mat) }
export function clip(parent, y, z, width = 0.16) {
  const group = new THREE.Group(); group.name = 'connector-hidden-duckbill-clip'; parent.add(group)
  const gold = material(GOLD, { metalness: 0.48, roughness: 0.36 }), dark = material(PAD, { roughness: 0.9 })
  addMesh(group, 'clip-upper-gold', new THREE.CapsuleGeometry(0.024, width, 3, 8), gold, [0, y + 0.025, z], [Math.PI / 2, 0, 0])
  addMesh(group, 'clip-lower-gold', new THREE.CapsuleGeometry(0.020, width * 0.88, 3, 8), gold, [0, y - 0.026, z - 0.018], [Math.PI / 2, 0, 0])
  addMesh(group, 'clip-soft-pad', new THREE.CapsuleGeometry(0.024, width * 0.82, 3, 8), dark, [0, y - 0.047, z + 0.008], [Math.PI / 2, 0, 0])
}
function fileTexture(id, index) {
  const file = fileURLToPath(new URL(`../source/${id}-texture-${index}.png`, import.meta.url))
  const buffer = fs.readFileSync(file)
  const png = PNG.sync.read(buffer)
  const texture = new THREE.DataTexture(new Uint8Array(png.data), png.width, png.height, THREE.RGBAFormat)
  texture.colorSpace = THREE.SRGBColorSpace; texture.flipY = false; texture.needsUpdate = true
  return texture
}
function replaceSourceTextures(group, id, textureForPart) {
  let count = 0
  group.traverse((object) => {
    if (!object.isMesh) return
    const part = Number(object.name.match(/-part-(\d+)-/)?.[1])
    const index = textureForPart(part, object)
    if (index === null || index === undefined) return
    const mats = Array.isArray(object.material) ? object.material : [object.material]
    for (const mat of mats) { mat.map = fileTexture(id, index); mat.transparent = true; mat.alphaTest = 0.02; mat.depthWrite = true; mat.needsUpdate = true; count += 1 }
    if (object.material.length === 1) object.material = object.material[0]
  })
  if (!count) throw new Error(`${id}: texture replacement failed`)
}
async function sourcedClip(root, id, url, parts, size, clipY, options = {}) {
  const body = await sourceGroup(id, url(id), parts, size, options)
  if (options.textures) replaceSourceTextures(body, id, options.textures)
  root.add(body)
  if (options.backplate !== false) addMesh(root, `${id}-soft-thin-backplate`, new RoundedBoxGeometry(options.width || 0.46, options.height || 0.54, 0.045, 4, 0.035), material(options.backColor || 0x725c46, { roughness: 0.9 }), [0, options.backY ?? 0.34, options.backZ ?? -0.085])
  clip(root, clipY, options.clipZ ?? -0.14, options.clipWidth || 0.16)
  return body
}
async function backpackStraps(root, yCenter = 0.36, zFront = 0.31) {
  const strap = material(0x6b5144, { roughness: 0.9 }), leather = material(LEATHER, { roughness: 0.88 }), gold = material(GOLD, { metalness: 0.45, roughness: 0.4 })
  addMesh(root, 'connector-back-soft-panel', new RoundedBoxGeometry(0.40, 0.43, 0.065, 3, 0.055), leather, [0, yCenter, zFront])
  for (const side of [-1, 1]) {
    tube(root, `connector-shoulder-strap-${side}`, [[side * 0.22, yCenter + 0.27, zFront], [side * 0.31, yCenter + 0.43, zFront + 0.15], [side * 0.34, yCenter + 0.32, zFront + 0.29], [side * 0.32, yCenter + 0.08, zFront + 0.18], [side * 0.29, yCenter - 0.18, zFront + 0.05]], 0.034, strap, 16)
    addMesh(root, `connector-strap-buckle-${side}`, new RoundedBoxGeometry(0.078, 0.055, 0.018, 2, 0.009), gold, [side * 0.30, yCenter - 0.02, zFront + 0.15])
  }
}
function outwardGroup(root, name) {
  const group = new THREE.Group(); group.name = name; group.rotation.y = Math.PI; root.add(group); return group
}

async function buildBamboo(root, url) {
  const outward = outwardGroup(root, 'his-005-outward-half-roll')
  const body = await sourceGroup('his-005', url('his-005'), [0, 1, 2, 3, 4], { width: 0.70, height: 0.72, depth: 0.34 }, {
    deform(_part, geometry) { deformPositions(geometry, (v) => { v.z += 0.78 * v.x * v.x }); },
    simplify: { 0: 0.35, 2: 0.35, 3: 0.35, 4: 0.45 }
  })
  outward.add(body)
  const ropeEnd = material(0x4b3422, { roughness: 0.96 })
  for (const x of [-0.30, 0.30]) for (const y of [0.18, 0.54]) {
    sphere(outward, `his-005-rounded-rope-end-${x}-${y}`, [x, y, 0.105], [0.030, 0.026, 0.030], ropeEnd, 10, 6)
  }
  await backpackStraps(root, 0.36, 0.25)
}
async function buildMayFourth(root, url) {
  await sourcedClip(root, 'his-016', url, [0, 1, 2], { width: 0.56, height: 0.68 }, 0.22, {
    textures: () => 0, backplate: false, clipWidth: 0.18, clipZ: -0.10
  })
  const clear = material(0xffffff, { transparent: true, opacity: 0.14, roughness: 0.24, depthWrite: false })
  addMesh(root, 'connector-may-fourth-rounded-clear-envelope', new RoundedBoxGeometry(0.60, 0.73, 0.026, 4, 0.026), clear, [0, 0.35, -0.045])
  addMesh(root, 'connector-may-fourth-thin-back-seat', new RoundedBoxGeometry(0.30, 0.12, 0.045, 3, 0.025), material(0x8b7254, { roughness: 0.9 }), [0, 0.10, -0.085])
}
async function buildClassScroll(root, url) {
  const blue = material(0x244c6b, { roughness: 0.72 }), gold = material(GOLD, { metalness: 0.42, roughness: 0.42 }), paper = material(0xeee6d3, { roughness: 0.96 })
  // Only the original title decal is retained. All desktop rods, long paper,
  // star and lower ornament are deliberately excluded.
  const title = await sourceGroup('mor-012', url('mor-012'), [6], { width: 0.58, height: 0.12 }, { anchor: 'center' })
  replaceSourceTextures(title, 'mor-012', (part) => part === 6 ? 0 : null)
  title.name = 'mor-012-original-title-only'
  title.traverse((object) => { if (object.isMesh) { object.renderOrder = 2; object.material.polygonOffset = true; object.material.polygonOffsetFactor = -2 } })
  addMesh(root, 'mor-012-rounded-short-paper', new RoundedBoxGeometry(0.68, 0.205, 0.032, 3, 0.025), paper, [0, 0, -0.018])
  root.add(title)
  for (const y of [-0.125, 0.125]) {
    addMesh(root, `mor-012-horizontal-roll-${y}`, new THREE.CylinderGeometry(0.028, 0.028, 0.70, 14), blue, [0, y, 0], [0, 0, Math.PI / 2])
    for (const side of [-1, 1]) {
      addMesh(root, `mor-012-round-axle-end-${y}-${side}`, new THREE.SphereGeometry(0.043, 12, 8), gold, [side * 0.37, y, 0])
    }
  }
  addMesh(root, 'mor-012-thin-clip-seat', new RoundedBoxGeometry(0.30, 0.10, 0.04, 3, 0.022), material(0x31465a, { roughness: 0.9 }), [0, -0.025, -0.075])
  clip(root, -0.04, -0.115, 0.15)
}
async function buildCivilCode(root, url) {
  const outward = outwardGroup(root, 'mor-018-outward-short-scroll')
  const red = material(0x8e332b, { roughness: 0.72 }), gold = material(GOLD, { metalness: 0.44, roughness: 0.4 })
  const body = await sourceGroup('mor-018', url('mor-018'), [0, 1, 2, 3, 4, 5, 6, 8], { width: 0.68, height: 0.58 }, {
    filter(part, object) {
      if ([0, 1].includes(part)) return filterTriangles(object.geometry, (c) => c.y > -0.48, `mor-018-part-${part}-short-paper`)
      if ([2, 3].includes(part)) return object.geometry
      if (part === 6) return filterTriangles(object.geometry, (c) => c.y > -0.56, 'mor-018-existing-rule')
      return object.geometry
    },
    deform(part, geometry) {
      if ([2, 3].includes(part)) deformPositions(geometry, (v) => { if (v.y < 0) v.y += 0.57 })
      if (part === 8) deformPositions(geometry, (v) => { v.y += 0.34 })
    }
  })
  replaceSourceTextures(body, 'mor-018', (part) => part === 4 ? 0 : null)
  outward.add(body)
  await backpackStraps(root, 0.30, 0.25)
}
async function buildCarpet(root, url) {
  const outward = outwardGroup(root, 'geo-012-outward-folded-carpet')
  const red = material(0x8d382d, { roughness: 0.98 }), fringe = material(0xd8c79d, { roughness: 1 }), strap = material(0x664536, { roughness: 0.94 })
  const body = await sourceGroup('geo-012', url('geo-012'), [0, 1, 2, 3], { width: 0.78, height: 0.46 }, {
    deform(_part, geometry) { deformPositions(geometry, (v) => { v.y *= 0.55 }) },
    softenParts: [0, 1],
    simplify: { 0: 0.55, 1: 0.45, 2: 0.62, 3: 0.42 }
  })
  outward.add(body)
  addMesh(outward, 'geo-012-soft-folded-thick-back', new RoundedBoxGeometry(0.77, 0.43, 0.15, 3, 0.065), red, [0, 0.245, -0.055])
  addMesh(outward, 'geo-012-rounded-top-fold', new THREE.CapsuleGeometry(0.055, 0.62, 3, 10), red, [0, 0.48, -0.005], [0, 0, Math.PI / 2])
  for (const side of [-1, 1]) addMesh(outward, `geo-012-fixed-compression-strap-${side}`, new RoundedBoxGeometry(0.052, 0.43, 0.024, 2, 0.012), strap, [side * 0.24, 0.25, 0.065])
  for (let i = 0; i < 8; i += 1) {
    const x = -0.315 + i * 0.09
    addMesh(outward, `geo-012-short-rounded-fringe-bundle-${i}`, new THREE.CapsuleGeometry(0.014, 0.045, 2, 6), fringe, [x, 0.015, -0.005], [0, 0, (i % 2 ? 0.05 : -0.05)])
  }
  await backpackStraps(root, 0.30, 0.29)
}
async function buildCamel(root, url) {
  const camel = material(0xb98a4d, { roughness: 0.96 }), dark = material(0x5a3c25, { roughness: 0.96 })
  const body = await sourceGroup('geo-010', url('geo-010'), [0, 1, 2, 3, 4, 5, 6], { width: 0.78, height: 0.64, depth: 0.58 }, {
    filter(part, object) {
      if (part === 1) return filterTriangles(object.geometry, (c) => c.y > 0.86, 'geo-010-ears-only')
      return object.geometry
    },
    softenParts: [0],
    simplify: { 0: 0.58, 2: 0.38, 3: 0.42, 4: 0.45, 5: 0.35, 6: 0.55 }
  })
  root.add(body)
  for (const x of [-0.24, 0.24]) for (const z of [-0.15, 0.18]) {
    sphere(root, `geo-010-round-prone-leg-${x}-${z}`, [x, 0.075, z], [0.14, 0.085, 0.17], camel, 12, 8)
    sphere(root, `geo-010-rounded-hoof-${x}-${z}`, [x, 0.055, z + 0.12], [0.105, 0.052, 0.07], dark, 10, 6)
  }
  sphere(root, 'connector-camel-soft-hat-base', [0, 0.035, -0.03], [0.43, 0.105, 0.33], material(0x80613f, { roughness: 0.96 }), 16, 10)
  clip(root, 0.12, -0.31, 0.22)
}
async function buildInsect(root, url) {
  const body = await sourcedClip(root, 'bio-002', url, [3, 5, 6], { width: 0.76, height: 0.52 }, 0.20, {
    backplate: false, clipWidth: 0.15, clipZ: -0.09,
    filter(part, object) {
      if (part === 3) {
        const geometry = object.geometry.clone()
        const mats = Array.isArray(object.material) ? object.material : [object.material]
        for (const mat of mats) { mat.transparent = true; mat.opacity = 0.72; mat.depthWrite = false; mat.side = THREE.DoubleSide; mat.roughness = 0.8 }
        object.renderOrder = 2
        return geometry
      }
      return object.geometry
    },
    softenParts: [5, 6]
  })
  const green = material(0x244b35, { roughness: 0.82 })
  // Six fine legs per side are collapsed into one blunt ventral pad per side.
  for (const side of [-1, 1]) {
    const leg = sphere(root, `bio-002-six-legs-merged-ventral-pad-${side}`, [side * 0.105, 0.245, 0.065], [0.085, 0.225, 0.050], green, 14, 9)
    leg.rotation.z = side * -0.16
  }
  sphere(root, 'bio-002-blunt-abdomen-tip', [0, 0.035, 0.035], [0.085, 0.07, 0.075], green, 12, 8)
  addMesh(root, 'connector-insect-small-back-pad', new RoundedBoxGeometry(0.25, 0.15, 0.04, 3, 0.025), material(0x314536, { roughness: 0.9 }), [0, 0.12, -0.075])
}
async function buildFrog(root, url) {
  const head = await sourceGroup('bio-012', url('bio-012'), [3, 4, 5, 6], { width: 0.68, height: 0.32 }, {
    filter(part, object) {
      if (part === 3) return filterTriangles(object.geometry, (c) => c.y > 0.27, 'bio-012-rounded-head-only')
      if (part === 4) return filterTriangles(object.geometry, (c) => c.y > 0.50, 'bio-012-eye-rims-only')
      if (part === 6) return filterTriangles(object.geometry, (c) => Math.abs(c.x) < 0.20 && c.y > 0.35, 'bio-012-mouth-line-only')
      return object.geometry
    },
    softenParts: [3], simplify: { 3: 0.25 }
  })
  head.name = 'bio-012-preserved-head-eyes-mouth'; head.position.y = 0.20
  root.add(head)
  const green = material(0x4f8d3d, { roughness: 0.92 }), light = material(0x8cab5b, { roughness: 0.94 }), black = material(0x101b13, { roughness: 0.55 })
  sphere(root, 'bio-012-round-prone-body', [0, 0.18, -0.075], [0.35, 0.19, 0.29], green, 20, 12)
  sphere(root, 'bio-012-wide-rounded-head', [0, 0.32, 0.075], [0.34, 0.15, 0.22], green, 20, 12)
  for (const side of [-1, 1]) {
    sphere(root, `bio-012-rounded-eye-rim-${side}`, [side * 0.205, 0.435, 0.155], [0.100, 0.083, 0.075], light, 16, 10)
    sphere(root, `bio-012-black-eye-${side}`, [side * 0.205, 0.442, 0.218], [0.050, 0.052, 0.026], black, 14, 9)
  }
  for (const side of [-1, 1]) {
    sphere(root, `bio-012-front-rounded-leg-${side}`, [side * 0.28, 0.095, 0.13], [0.20, 0.085, 0.15], green, 14, 9)
    sphere(root, `bio-012-hind-rounded-leg-${side}`, [side * 0.32, 0.10, -0.13], [0.19, 0.10, 0.18], green, 14, 9)
    sphere(root, `bio-012-merged-toe-pad-${side}`, [side * 0.28, 0.055, 0.245], [0.17, 0.045, 0.075], light, 12, 8)
  }
  sphere(root, 'connector-frog-soft-hat-base', [0, 0.04, -0.04], [0.41, 0.085, 0.31], material(0x3f6f35, { roughness: 0.96 }), 16, 10)
  clip(root, 0.12, -0.29, 0.20)
}
async function buildDing(root, url) {
  const body = await sourcedClip(root, 'his-011', url, [0, 1, 2], { width: 0.60, height: 0.56, depth: 0.54 }, 0.27, {
    filter(part, object) {
      if (part === 0) return filterTriangles(object.geometry, (c) => c.y < 0.60, 'his-011-bowl-only-old-ears-and-posts-removed')
      if (part === 2) return filterTriangles(object.geometry, (c) => c.y > -0.31, 'his-011-bottom-seat-only-old-legs-removed')
      return object.geometry
    },
    softenParts: [0, 1, 2], simplify: { 0: 0.25, 1: 0.30, 2: 0.20 }, backplate: false, clipWidth: 0.13, clipZ: -0.14
  })
  const bronze = material(0x8a5a24, { metalness: 0.42, roughness: 0.48 }), dark = material(0x583719, { metalness: 0.32, roughness: 0.58 })
  // Continuous source-coordinate ear arcs overlap the preserved rim posts.
  for (const side of [-1, 1]) {
    const x = side * 0.43
    tube(body, `his-011-continuous-round-ear-${side}`, [[x - 0.12, 0.53, 0], [x - 0.12, 0.94, 0], [x - 0.09, 1.06, 0], [x, 1.10, 0], [x + 0.09, 1.06, 0], [x + 0.12, 0.94, 0], [x + 0.12, 0.53, 0]], 0.052, bronze, 30)
    for (const dx of [-0.12, 0.12]) sphere(body, `his-011-ear-rim-joint-${side}-${dx}`, [x + dx, 0.56, 0], [0.066, 0.070, 0.066], bronze, 12, 8)
  }
  for (const [x, z] of [[-0.21, 0.14], [0.21, 0.14], [0, -0.18]]) {
    addMesh(root, `his-011-short-attached-leg-${x}-${z}`, new THREE.CapsuleGeometry(0.043, 0.035, 3, 9), bronze, [x, 0.064, z])
    sphere(root, `his-011-small-rounded-foot-${x}-${z}`, [x, 0.027, z + 0.008], [0.052, 0.027, 0.058], dark, 10, 7)
  }
}
async function buildBalance(root, url) {
  // The source's separate rods were visually ambiguous at hair-clip scale.
  // Preserve only its blue/gold identity and rebuild one clean static balance.
  const gold = material(0xc49a45, { metalness: 0.42, roughness: 0.4 }), blue = material(0x244c70, { roughness: 0.74 }), darkGold = material(0x8d6a2d, { metalness: 0.36, roughness: 0.48 })
  addMesh(root, 'mor-002-single-central-column', new THREE.CylinderGeometry(0.032, 0.038, 0.43, 14), gold, [0, 0.285, 0])
  addMesh(root, 'mor-002-single-blue-crossbeam', new RoundedBoxGeometry(0.76, 0.058, 0.070, 3, 0.026), blue, [0, 0.505, 0])
  sphere(root, 'mor-002-central-round-finial', [0, 0.56, 0], [0.055, 0.055, 0.055], gold, 14, 9)
  addMesh(root, 'mor-002-column-foot-joint', new THREE.CylinderGeometry(0.085, 0.070, 0.055, 16), gold, [0, 0.083, 0])
  for (const side of [-1, 1]) {
    const x = side * 0.29
    tube(root, `mor-002-pan-${side}-shallow-bowl`, [[x - 0.145, 0.255, 0], [x - 0.10, 0.215, 0], [x, 0.198, 0], [x + 0.10, 0.215, 0], [x + 0.145, 0.255, 0]], 0.022, gold, 22)
    addMesh(root, `mor-002-pan-${side}-dish`, new THREE.CylinderGeometry(0.137, 0.090, 0.036, 20), darkGold, [x, 0.225, 0], [0, 0, 0], [1, 1, 0.68])
    for (const offset of [-0.055, 0.055]) {
      tube(root, `mor-002-pan-${side}-fixed-hanger-${offset}`, [[x + offset, 0.486, 0], [x + offset * 1.45, 0.25, 0]], 0.012, gold, 8)
      sphere(root, `mor-002-hanger-beam-joint-${side}-${offset}`, [x + offset, 0.486, 0], [0.024, 0.024, 0.024], gold, 10, 6)
    }
  }
  addMesh(root, 'mor-002-thin-base-connected-clip-seat', new RoundedBoxGeometry(0.32, 0.075, 0.22, 3, 0.032), blue, [0, 0.035, -0.015])
  clip(root, 0.035, -0.145, 0.14)
}

const BUILDERS = {
  'cw7-back-bamboo-roll': buildBamboo,
  'cw7-clip-may-fourth': buildMayFourth,
  'cw7-clip-class-scroll': buildClassScroll,
  'cw7-back-civil-code-scroll': buildCivilCode,
  'cw7-back-folded-carpet': buildCarpet,
  'cw7-hat-camel': buildCamel,
  'cw7-clip-insect': buildInsect,
  'cw7-hat-frog': buildFrog,
  'cw7-clip-bronze-ding': buildDing,
  'cw7-clip-balance': buildBalance
}
export async function buildItem(item, sourceUrl) {
  const root = new THREE.Group(); root.name = item.id
  root.position.fromArray(item.defaultTransform.position); root.rotation.set(...item.defaultTransform.rotation); root.scale.fromArray(item.defaultTransform.scale)
  root.userData = { itemId: item.id, sourceId: item.sourceId, slot: item.slot, anchor: item.anchor, coordinateSpace: COORDINATE_SPACE, glbRoot: 'default transform baked; do not apply twice', conversion: item.conversion, recognition: item.recognition, contentReview: ['his-016', 'mor-012', 'mor-018', 'his-005', 'his-011'].includes(item.sourceId) ? 'historical-or-civic-theme-review-before-publish' : null }
  await BUILDERS[item.id](root, sourceUrl)
  root.updateMatrixWorld(true)
  return root
}
