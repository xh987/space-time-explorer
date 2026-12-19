import * as THREE from 'three'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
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

export async function sourceGroup(id, url, indices, size, options = {}) {
  const { parts } = await loadSource(id, url)
  const group = new THREE.Group(); group.name = `source-${id}-parts-${indices.join('-')}`
  for (const index of indices) {
    if (!parts[index]) throw new Error(`${id}: missing part ${index}`)
    const original = parts[index]
    const copy = clonePart(original)
    // Preserve the complete source world matrix before reparenting. This is
    // required when a source mesh has a transformed intermediate node.
    original.updateWorldMatrix(true, false)
    copy.matrixAutoUpdate = false
    copy.matrix.copy(original.matrixWorld)
    copy.name = `${id}-part-${index}-${copy.name || 'mesh'}`
    group.add(copy)
  }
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
  if (!Number.isFinite(scale) || scale <= 0) throw new Error(`${id}: invalid bounds`)
  group.scale.setScalar(scale); group.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(group), center = box.getCenter(new THREE.Vector3())
  group.position.set(-center.x, options.anchor === 'center' ? -center.y : -box.min.y, -center.z)
  group.updateMatrixWorld(true)
  if (options.simplify) {
    const modifier = new SimplifyModifier()
    group.traverse((object) => {
      if (!object.isMesh) return
      const part = Number(object.name.match(/-part-(\d+)-/)?.[1])
      const ratio = options.simplify[part]
      if (!ratio) return
      const position = object.geometry.getAttribute('position')
      const count = object.geometry.index?.count || position.count
      const remove = Math.floor((count / 3) * ratio)
      if (remove > 0 && remove < count / 3 * 0.75) {
        object.geometry = modifier.modify(object.geometry, remove)
        object.geometry.computeVertexNormals()
      }
    })
  }
  return group
}
export function addMesh(parent, name, geometry, mat, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
  const object = new THREE.Mesh(geometry, mat); object.name = name; object.position.fromArray(position); object.rotation.set(...rotation); object.scale.fromArray(scale); object.castShadow = true; object.receiveShadow = true; parent.add(object); return object
}
export function sphere(parent, name, pos, scale, mat, width = 18, height = 12) { return addMesh(parent, name, new THREE.SphereGeometry(1, width, height), mat, pos, [0, 0, 0], scale) }
export function tube(parent, name, points, radius, mat, segments = 24) { return addMesh(parent, name, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, radius, 7, false), mat) }
export function clip(parent, y, z, width = 0.16) {
  const group = new THREE.Group(); group.name = 'connector-hidden-duckbill-clip'; parent.add(group)
  const gold = material(GOLD, { metalness: 0.48, roughness: 0.36 }), dark = material(PAD, { roughness: 0.9 })
  addMesh(group, 'clip-upper-gold', new THREE.CapsuleGeometry(0.024, width, 4, 10), gold, [0, y + 0.025, z], [Math.PI / 2, 0, 0])
  addMesh(group, 'clip-lower-gold', new THREE.CapsuleGeometry(0.020, width * 0.88, 4, 10), gold, [0, y - 0.026, z - 0.018], [Math.PI / 2, 0, 0])
  addMesh(group, 'clip-soft-pad', new THREE.CapsuleGeometry(0.024, width * 0.82, 4, 10), dark, [0, y - 0.047, z + 0.008], [Math.PI / 2, 0, 0])
}
function fileTexture(id, index) {
  const file = fileURLToPath(new URL(`../source/${id}-texture-${index}.png`, import.meta.url))
  let buffer = fs.readFileSync(file)
  if (id === 'his-009' || id === 'his-017' || id === 'mor-007') {
    const png = PNG.sync.read(buffer)
    const scale = id === 'his-009' ? 0.5 : 0.75
    const width = Math.round(png.width * scale), height = Math.round(png.height * scale)
    const resized = new PNG({ width, height })
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const sx = Math.min(png.width - 1, Math.floor(x / scale)), sy = Math.min(png.height - 1, Math.floor(y / scale))
      const src = (sy * png.width + sx) * 4, dst = (y * width + x) * 4
      resized.data[dst] = png.data[src]; resized.data[dst + 1] = png.data[src + 1]; resized.data[dst + 2] = png.data[src + 2]; resized.data[dst + 3] = png.data[src + 3]
    }
    buffer = PNG.sync.write(resized, { deflateLevel: 9 })
  }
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
    for (const mat of mats) { mat.map = fileTexture(id, index); mat.needsUpdate = true; count += 1 }
    if (object.material.length === 1) object.material = object.material[0]
  })
  if (!count) throw new Error(`${id}: texture replacement failed`)
}
async function sourcedClip(root, id, url, parts, size, clipY, options = {}) {
  const body = await sourceGroup(id, url(id), parts, size, options)
  if (options.textures) replaceSourceTextures(body, id, options.textures)
  root.add(body)
  if (options.backplate !== false) addMesh(root, `${id}-soft-thin-backplate`, new RoundedBoxGeometry(options.width || 0.46, options.height || 0.54, 0.055, 4, 0.045), material(0x725c46, { roughness: 0.9 }), [0, options.backY ?? 0.34, options.backZ ?? -0.085])
  clip(root, clipY, -0.14, options.clipWidth || 0.16)
  return body
}
async function backpackStraps(root, yCenter = 0.40) {
  const strap = material(0x6b5144, { roughness: 0.9 }), leather = material(LEATHER, { roughness: 0.88 }), gold = material(GOLD, { metalness: 0.45, roughness: 0.4 })
  sphere(root, 'connector-back-soft-panel', [0, yCenter, 0.31], [0.30, 0.36, 0.06], leather)
  for (const side of [-1, 1]) {
    tube(root, `connector-shoulder-strap-${side}`, [[side * 0.22, yCenter + 0.30, 0.30], [side * 0.31, yCenter + 0.48, 0.47], [side * 0.34, yCenter + 0.38, 0.63], [side * 0.32, yCenter + 0.12, 0.48], [side * 0.29, yCenter - 0.18, 0.36]], 0.036, strap, 24)
    addMesh(root, `connector-strap-buckle-${side}`, new RoundedBoxGeometry(0.082, 0.058, 0.018, 3, 0.010), gold, [side * 0.31, yCenter - 0.02, 0.43])
  }
}

async function buildCompass(root, url) {
  const body = await sourceGroup('his-009', url('his-009'), [0, 1, 2, 3, 4, 5, 6, 7], { height: 0.76, width: 0.62 }, { anchor: 'center' })
  replaceSourceTextures(body, 'his-009', (part) => part === 1 ? 0 : null)
  root.add(body)
  addMesh(root, 'connector-compass-leather-palm-sleeve', new RoundedBoxGeometry(0.25, 0.29, 0.12, 4, 0.055), material(LEATHER, { roughness: 0.9 }), [0, -0.40, -0.04])
  const loop = material(LEATHER, { roughness: 0.9 })
  tube(root, 'connector-compass-wrist-loop', [[0.10, -0.43, -0.03], [0.29, -0.48, -0.05], [0.30, -0.30, -0.10], [0.12, -0.27, -0.07]], 0.017, loop, 20)
}
async function buildFounding(root, url) {
  await sourcedClip(root, 'his-017', url, [0, 1, 2, 3, 4, 5], { height: 0.72, width: 0.52 }, 0.34, { textures: (part) => part === 5 ? 0 : null, width: 0.43, height: 0.34, backY: 0.21 })
}
async function buildSpice(root, url) {
  const outward = new THREE.Group(); outward.name = 'geo-006-outward-pouch'; outward.rotation.y = Math.PI; root.add(outward)
  const body = await sourceGroup('geo-006', url('geo-006'), [0, 1], { height: 0.74, width: 0.66, depth: 0.40 }); outward.add(body)
  const red = material(0xa4482f, { roughness: 0.9 }), dark = material(0x4b3022, { roughness: 0.95 })
  const positions = [[-0.16, 0.43], [-0.06, 0.50], [0.05, 0.43], [0.15, 0.51], [-0.10, 0.29], [0.04, 0.30], [0.15, 0.35], [-0.20, 0.23]]
  positions.forEach(([x, y], i) => sphere(outward, `geo-006-fixed-spice-relief-${i}`, [x, y, 0.225], [0.044, 0.027, 0.022], i % 3 === 0 ? dark : red, 12, 8))
  tube(outward, 'geo-006-fixed-top-cord', [[-0.27, 0.68, 0.02], [-0.12, 0.73, 0.08], [0.13, 0.73, 0.08], [0.27, 0.67, 0.02]], 0.019, material(ROPE, { roughness: 0.95 }))
  await backpackStraps(root, 0.38)
}
async function buildIcecore(root, url) {
  const outward = new THREE.Group(); outward.name = 'geo-018-outward-core'; outward.rotation.y = Math.PI; root.add(outward)
  const body = await sourceGroup('geo-018', url('geo-018'), [0, 1, 2, 3, 4], { height: 0.98, width: 0.48, depth: 0.48 })
  body.traverse((object) => {
    if (!object.isMesh) return
    const part = Number(object.name.match(/-part-(\d+)-/)?.[1])
    if ([1, 2, 3].includes(part)) {
      const mats = Array.isArray(object.material) ? object.material : [object.material]
      const copies = mats.map((mat) => { const copy = mat.clone(); copy.transparent = true; copy.depthWrite = false; copy.side = THREE.DoubleSide; copy.roughness = 0.36; return copy })
      object.material = copies.length === 1 ? copies[0] : copies
      object.renderOrder = 3
    }
  })
  outward.add(body)
  addMesh(outward, 'connector-fixed-clear-cylinder-cap', new THREE.CylinderGeometry(0.225, 0.225, 0.045, 24), material(0xb8d7d5, { transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.35 }), [0, 0.74, 0])
  await backpackStraps(root, 0.48)
}
async function buildVolunteer(root, url) {
  await sourcedClip(root, 'mor-003', url, [0, 1, 2, 3, 4, 5], { height: 0.68, width: 0.62 }, 0.32, { width: 0.48, height: 0.50, backY: 0.31 })
}
async function buildFlag(root, url) {
  // Only the original flag cloth (mesh 2) is retained. Its texture is not redrawn.
  const flag = await sourcedClip(root, 'mor-007', url, [2], { width: 0.68, height: 0.45 }, 0.22, {
    textures: () => 0, backplate: false, clipWidth: 0.20
  })
  flag.traverse((object) => { if (object.isMesh) { object.material = object.material.clone(); object.material.side = THREE.DoubleSide; object.material.roughness = 0.82 } })
  const clear = material(0xffffff, { transparent: true, opacity: 0.16, roughness: 0.25, depthWrite: false })
  addMesh(root, 'connector-flag-rounded-clear-envelope', new RoundedBoxGeometry(0.72, 0.49, 0.035, 4, 0.025), clear, [0, 0.235, -0.025])
}
async function buildUnity(root, url) {
  await sourcedClip(root, 'mor-013', url, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], { height: 0.74, width: 0.60 }, 0.39, { width: 0.44, height: 0.38, backY: 0.22, simplify: { 4: 0.55 } })
}
async function buildWeb(root, url) {
  await sourcedClip(root, 'mor-015', url, [0, 1, 2, 3, 4, 5], { height: 0.76, width: 0.32 }, 0.40, { width: 0.25, height: 0.60, backY: 0.39, clipWidth: 0.13 })
  addMesh(root, 'mor-015-rounded-blunt-tip-cap', new THREE.SphereGeometry(1, 16, 10), material(0x132f4c, { roughness: 0.8 }), [0, 0.018, 0.015], [0, 0, 0], [0.085, 0.050, 0.045])
}
async function buildDove(root, url) {
  await sourcedClip(root, 'mor-019', url, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], { height: 0.74, width: 0.64 }, 0.39, { width: 0.44, height: 0.38, backY: 0.22, simplify: { 7: 0.62, 4: 0.45, 6: 0.40, 9: 0.35 } })
}
function roundedRayGeometry(length) { return new THREE.CapsuleGeometry(0.024, Math.max(0.03, length - 0.048), 2, 6) }
async function buildMedalRays(root, url) {
  await sourcedClip(root, 'mor-020', url, [0, 1, 2, 3, 4], { height: 0.66, width: 0.58 }, 0.37, { width: 0.43, height: 0.36, backY: 0.21, simplify: { 2: 0.58, 3: 0.35 } })
  const gold = material(GOLD, { metalness: 0.48, roughness: 0.38 })
  for (let i = 0; i < 12; i += 1) {
    const angle = i * Math.PI * 2 / 12
    if (Math.sin(angle) < -0.55) continue
    const length = i % 2 ? 0.13 : 0.18
    const ray = addMesh(root, `mor-020-blunt-ray-${i}`, roundedRayGeometry(length), gold, [Math.cos(angle) * 0.34, 0.48 + Math.sin(angle) * 0.34, -0.055], [0, 0, angle - Math.PI / 2])
    ray.name = `mor-020-rounded-ray-${i}`
  }
}
async function buildHoneycomb(root, url) {
  await sourcedClip(root, 'bio-008', url, [0, 1, 2], { width: 0.74, height: 0.52 }, 0.29, { width: 0.52, height: 0.40, backY: 0.28, clipWidth: 0.18 })
}
async function buildPh(root, url) {
  await sourcedClip(root, 'che-005', url, [0, 1, 2, 3, 4, 5, 6, 7, 8], { height: 0.76, width: 0.26 }, 0.40, {
    textures: (part) => part === 2 ? 0 : null,
    width: 0.20, height: 0.62, backY: 0.39, clipWidth: 0.12
  })
  const clear = material(0xffffff, { transparent: true, opacity: 0.13, roughness: 0.28, depthWrite: false })
  addMesh(root, 'connector-ph-rounded-clear-edge-seal', new RoundedBoxGeometry(0.285, 0.79, 0.025, 4, 0.025), clear, [0, 0.39, -0.035])
}

const BUILDERS = {
  'cw4-tool-compass-history': buildCompass,
  'cw4-clip-founding-medal': buildFounding,
  'cw4-back-spicepouch': buildSpice,
  'cw4-back-icecore': buildIcecore,
  'cw4-clip-volunteer-heart': buildVolunteer,
  'cw4-clip-flag': buildFlag,
  'cw4-clip-unity': buildUnity,
  'cw4-clip-civilized-web': buildWeb,
  'cw4-clip-dove': buildDove,
  'cw4-clip-medal-rays': buildMedalRays,
  'cw4-clip-honeycomb': buildHoneycomb,
  'cw4-clip-ph-strip': buildPh
}
export async function buildItem(item, sourceUrl) {
  const root = new THREE.Group(); root.name = item.id
  root.position.fromArray(item.defaultTransform.position); root.rotation.set(...item.defaultTransform.rotation); root.scale.fromArray(item.defaultTransform.scale)
  root.userData = { itemId: item.id, sourceId: item.sourceId, slot: item.slot, anchor: item.anchor, coordinateSpace: COORDINATE_SPACE, glbRoot: 'default transform baked; do not apply twice', conversion: item.conversion, recognition: item.recognition, contentReview: item.id === 'cw4-clip-flag' || item.id === 'cw4-clip-founding-medal' || item.id === 'cw4-clip-medal-rays' ? 'required-before-publish' : null }
  await BUILDERS[item.id](root, sourceUrl)
  root.updateMatrixWorld(true)
  return root
}
