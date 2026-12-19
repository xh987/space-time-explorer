import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { normalizeAvatar, buildStarSproutAccessories } from '../harness/model-character.js'
import { recolorXingyaImageData } from '../harness/appearance.js'
import { ITEMS, ITEM_MAP } from '../items.mjs'

const stage = document.querySelector('#stage')
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(1)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.08
renderer.setClearColor(0x000000, 0)
stage.appendChild(renderer.domElement)
const scene = new THREE.Scene()
scene.add(new THREE.HemisphereLight(0xf4fff4, 0xa88f80, 2.2))
const key = new THREE.DirectionalLight(0xfff0dc, 3.0); key.position.set(-3.5, 9, 7); scene.add(key)
const fill = new THREE.DirectionalLight(0xc6e5ff, 1.0); fill.position.set(5, 4, 5); scene.add(fill)
const rim = new THREE.DirectionalLight(0xe4ffdc, 1.2); rim.position.set(1, 5, -6); scene.add(rim)
const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 60)
const loader = new GLTFLoader()
let avatar, avatarMesh, accessories, itemRoot, current, uvMask
const cache = new Map()
const state = { id: ITEMS[0].id, view: 'auto', angle: 'front', width: 430, height: 430, clear: 'opaque', avatarVisible: true, sprout: false }
const HEAD = { targetY: 3.43, viewHeight: 2.55, cameraHeight: 0.30 }
const HERO = { targetY: 2.18, viewHeight: 5.15, cameraHeight: 1.85 }
const BUST = { targetY: 3.02, viewHeight: 3.45, cameraHeight: 0.85 }

async function loadMask() {
  const image = new Image(); image.src = '/harness/assets/xingya-mask.png'; await image.decode()
  const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.drawImage(image, 0, 0)
  return ctx.getImageData(0, 0, image.width, image.height)
}

async function loadAvatar() {
  const gltf = await loader.loadAsync('/harness/assets/xingya-base.glb')
  gltf.scene.traverse((object) => {
    if (!object.isMesh) return
    avatarMesh = object
    const mats = Array.isArray(object.material) ? object.material : [object.material]
    for (const mat of mats) {
      mat.side = THREE.FrontSide
      if (mat.map) {
        const original = mat.map
        const image = original.image
        const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height
        const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.drawImage(image, 0, 0)
        const source = ctx.getImageData(0, 0, image.width, image.height)
        const copy = new ImageData(new Uint8ClampedArray(source.data), image.width, image.height)
        recolorXingyaImageData(copy, 'base', uvMask)
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace; texture.flipY = original.flipY
        texture.wrapS = original.wrapS; texture.wrapT = original.wrapT; texture.anisotropy = 4
        mat.map = texture; mat.needsUpdate = true
      }
    }
  })
  avatar = normalizeAvatar(gltf.scene, 4.15)
  scene.add(avatar)
  accessories = buildStarSproutAccessories(); accessories.setMood('happy'); avatar.add(accessories.root)
  itemRoot = new THREE.Group(); itemRoot.name = 'cw2-item-root'; avatar.add(itemRoot)
}

async function getItem(id) {
  if (!cache.has(id)) cache.set(id, loader.loadAsync(`/models/${id}.glb`))
  return cache.get(id)
}

function clearItem() {
  while (itemRoot.children.length) itemRoot.remove(itemRoot.children[0])
  current = null
}

async function setItem(id) {
  state.id = id
  clearItem()
  if (!id) return
  const gltf = await getItem(id)
  current = gltf.scene.clone(true)
  current.name = `worn-${id}`
  itemRoot.add(current)
  const spec = ITEM_MAP.get(id)
  const hide = spec?.hideSprout ?? ['headwear'].includes(spec?.slot)
  accessories.root.getObjectByName('sprout').visible = state.sprout || !hide
  avatarMesh.visible = state.avatarVisible
  return current
}

function setCamera(spec = {}) {
  Object.assign(state, spec)
  const width = state.width, height = state.height
  renderer.setSize(width, height, false)
  const transparent = state.clear === 'transparent'
  renderer.setClearColor(transparent ? 0x000000 : 0xf1efe6, transparent ? 0 : 1)
  const view = state.view === 'auto' ? (ITEM_MAP.get(state.id)?.camera || 'full') : state.view
  let preset = view === 'head' ? HEAD : view === 'bust' ? BUST : HERO
  if (view === 'custom') {
    preset = { targetY: state.targetY ?? 3.4, viewHeight: state.viewHeight ?? 3, cameraHeight: state.cameraHeight ?? 0.4 }
  }
  const aspect = width / height
  const minFraming = view === 'custom' ? 0.01 : (view === 'head' ? 1.55 : view === 'bust' ? 2.4 : 3.25)
  const viewHeight = Math.max(preset.viewHeight, minFraming / Math.max(aspect, 0.2))
  camera.left = -viewHeight * aspect / 2; camera.right = viewHeight * aspect / 2
  camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2
  const angles = { front: 0, quarter: 0.48, side45: Math.PI / 4, side: Math.PI / 2, sideNeg: -0.65, back: Math.PI }
  const angle = typeof state.angle === 'number' ? state.angle : (angles[state.angle] ?? 0)
  const targetX = state.targetX ?? 0
  camera.position.set(Math.sin(angle) * 10 + targetX, preset.targetY + preset.cameraHeight, Math.cos(angle) * 10)
  camera.lookAt(targetX, preset.targetY, 0); camera.updateProjectionMatrix()
  renderer.render(scene, camera)
}

function render() {
  setCamera({})
  // preserveDrawingBuffer keeps the displayed frame; readback is unreliable under
  // some SwiftShader builds, so capture the WebGL canvas directly after a render.
  renderer.render(scene, camera)
  return renderer.domElement.toDataURL('image/png')
}

function worldBox(object) {
  object.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(object)
  if (box.isEmpty()) return null
  return { min: box.min.toArray(), max: box.max.toArray(), size: box.getSize(new THREE.Vector3()).toArray() }
}

function geometryStats() {
  let vertices = 0, triangles = 0
  current?.traverse((object) => {
    if (!object.isMesh) return
    const p = object.geometry.getAttribute('position')
    vertices += p.count
    triangles += (object.geometry.index?.count || p.count) / 3
  })
  return { vertices, triangles: Math.round(triangles) }
}

function analyze() {
  if (!current) return null
  const v = new THREE.Vector3()
  const ellipsoid = { x: 0, y: 3.08, z: 0, rx: 0.958, ry: 1.07, rz: 0.90 }
  let headInsideVertices = 0, minHeadSigned = Infinity, maxY = -Infinity, minY = Infinity, maxX = -Infinity, minX = Infinity
  current.updateMatrixWorld(true)
  current.traverse((object) => {
    if (!object.isMesh) return
    const attr = object.geometry.getAttribute('position')
    for (let i = 0; i < attr.count; i += 1) {
      v.fromBufferAttribute(attr, i).applyMatrix4(object.matrixWorld)
      maxY = Math.max(maxY, v.y); minY = Math.min(minY, v.y); maxX = Math.max(maxX, v.x); minX = Math.min(minX, v.x)
      const d = Math.sqrt(((v.x - ellipsoid.x) / ellipsoid.rx) ** 2 + ((v.y - ellipsoid.y) / ellipsoid.ry) ** 2 + ((v.z - ellipsoid.z) / ellipsoid.rz) ** 2)
      minHeadSigned = Math.min(minHeadSigned, d)
      if (d < 0.96) headInsideVertices += 1
    }
  })
  const topY = 4.6005, bottomY = 1.203, halfW = 1.854, cy = (topY + bottomY) / 2, radius = 1.7015
  let outsideRect = 0, outsideCircle = 0, quizVertices = 0
  current.traverse((object) => {
    if (!object.isMesh) return
    const attr = object.geometry.getAttribute('position')
    for (let i = 0; i < attr.count; i += 1) {
      v.fromBufferAttribute(attr, i).applyMatrix4(object.matrixWorld); quizVertices += 1
      if (v.y > topY || v.y < bottomY || Math.abs(v.x) > halfW) outsideRect += 1
      if (Math.hypot(v.x, v.y - cy) > radius) outsideCircle += 1
    }
  })
  return {
    box: worldBox(current), avatarBox: worldBox(avatar), stats: geometryStats(),
    headInsideVertices, minHeadSigned, maxY, minY, maxX, minX,
    quiz: { topY, hero327TopY: 4.755, outsideRect, outsideCircle, topOver: Math.max(0, maxY - topY), heroOver: Math.max(0, maxY - 4.755) }
  }
}

function probeBodyIntersections() {
  if (!current || !avatarMesh) return null
  const raycaster = new THREE.Raycaster()
  const direction = new THREE.Vector3(0, 0, 1)
  const origin = new THREE.Vector3()
  const originalMaterials = avatarMesh.material
  const materials = (Array.isArray(originalMaterials) ? originalMaterials : [originalMaterials]).map((mat) => {
    const copy = mat.clone(); copy.side = THREE.DoubleSide; return copy
  })
  avatarMesh.material = Array.isArray(originalMaterials) ? materials : materials[0]
  avatarMesh.updateMatrixWorld(true)
  const rows = []
  let sourceInside = 0, sourceSampled = 0, connectorInside = 0, connectorSampled = 0
  current.updateMatrixWorld(true)
  current.traverse((object) => {
    if (!object.isMesh) return
    const position = object.geometry.getAttribute('position')
    const isConnector = /connector|recessed-square-hole|glyph-decal|soft-pad|filament/i.test(object.name)
    const stride = Math.max(1, Math.floor(position.count / 28))
    let meshInside = 0, meshSampled = 0
    for (let index = 0; index < position.count; index += stride) {
      origin.fromBufferAttribute(position, index).applyMatrix4(object.matrixWorld)
      raycaster.set(origin, direction)
      const hits = raycaster.intersectObject(avatarMesh, false)
      const inside = hits.length % 2 === 1
      meshSampled += 1
      if (inside) meshInside += 1
    }
    if (isConnector) { connectorInside += meshInside; connectorSampled += meshSampled }
    else { sourceInside += meshInside; sourceSampled += meshSampled }
    rows.push({ name: object.name, isConnector, sampled: meshSampled, inside: meshInside })
  })
  avatarMesh.material = originalMaterials
  for (const mat of materials) mat.dispose()
  return { method: 'up-to-28-stratified-vertices-per-mesh, +Z parity against base body, DoubleSide raycast', sourceInside, sourceSampled, connectorInside, connectorSampled, rows }
}

async function exportGlb() {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js')
  const exporter = new GLTFExporter()
  return new Promise((resolve, reject) => exporter.parse(current, resolve, reject, { binary: true, onlyVisible: true }))
}

window.__CW3__ = {
  items: ITEMS,
  get state() { return { ...state } },
  get ready() { return readyPromise },
  async select(id) { await setItem(id); setCamera({}); return analyze() },
  setCamera, render, analyze, worldBox,
  setAvatarVisible(value) { avatarMesh.visible = value },
  setSprout(value) { accessories.root.getObjectByName('sprout').visible = value },
  setLegacyCompassVisible(value) { const compass = accessories.root.getObjectByName('seed-compass'); if (compass) compass.visible = value },
  setItemVisible(value) { current.visible = value },
  probeBodyIntersections,
  clearItem,
  async glb() { return exportGlb() },
  internals: () => ({ THREE, scene, camera, renderer, avatar, avatarMesh, accessories, itemRoot, current })
}

const readyPromise = (async () => {
  uvMask = await loadMask()
  await loadAvatar()
  await setItem(state.id)
  setCamera({})
  render()
  document.documentElement.dataset.ready = 'true'
  return true
})().catch((error) => { console.error(error); document.documentElement.dataset.ready = 'error'; throw error })
