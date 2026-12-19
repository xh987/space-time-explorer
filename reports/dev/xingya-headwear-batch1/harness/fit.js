/**
 * 星芽头饰 batch1 · 正式 v1 模型适配复验 harness
 *
 * 只做复验：加载正式 xingya-base.glb（sha256 c12e55...）与 8 个设计头饰 GLB，
 * 复用 feat/xingya-v1-enhance（5041575）的正式归一化 / 嫩芽 / 眼镜 / 基础贴图染色代码，
 * 挂到正式 v1 的头部位置并输出可复现截图与数值。不读写正式商品配置与存档。
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { normalizeAvatar, buildStarSproutAccessories } from './vendor/model-character.js'
import { buildWearable } from './vendor/wearables.js'
import { ITEM_MAP } from './vendor/catalog.js'
import { recolorXingyaImageData } from './vendor/appearance.js'

const BASE_GLB = '/reports/dev/xingya-headwear-batch1/assets/xingya-base.glb'
const MASK_PNG = '/reports/dev/xingya-headwear-batch1/assets/xingya-mask.png'
const MODEL_ROOT = '/reports/dev/xingya-headwear-batch1/models/'

// 设计参考单位（HeadCenter 原点，1 = 参考头半径）→ 正式 v1 归一化坐标（高 4.15）
// 映射：official = HAT_MOUNT + BASE_SCALE * design。取值依据见 fit-log.md 的头部实测。
export const HAT_MOUNT = new THREE.Vector3(0, 3.1, 0)
export const BASE_SCALE = 0.955

const HAT_IDS = [
  'hat-paper-boat', 'hat-magnifier', 'hat-hourglass', 'hat-rain-cloud',
  'helm-diver', 'hat-rocket', 'hat-lighthouse', 'hat-moon-cradle'
]

const loader = new GLTFLoader()
let renderer, scene, camera, avatar, avatarMesh, accessories, sprout, glassesRoot, hatRoot
let uvMask = null
let baseMaterialOriginalMap = null
let baseTexture = null
let originalTextures = []
const gltfCache = new Map()

const state = {
  hatId: '',
  hatTransform: null,
  glassesId: '',
  sproutVisible: true,
  accessoriesVisible: true,
  avatarVisible: true,
  glassesVisible: true,
  pose: { y: 0, rotZ: 0 },
  camera: { type: 'hero', angle: 'front', width: 430, height: 430, clear: 'opaque' }
}

function assetUrl(path) {
  return new URL(path, location.origin).href
}

async function loadUVMask() {
  const image = new Image()
  image.src = assetUrl(MASK_PNG)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, 0, 0)
  return ctx.getImageData(0, 0, image.width, image.height)
}

function buildBaseTexture(mat) {
  const original = mat.map
  if (!original || !original.image) return
  baseMaterialOriginalMap = original
  originalTextures = [original, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.aoMap].filter(Boolean)
  const image = original.image
  const width = image.width
  const height = image.height
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, 0, 0)
  const source = ctx.getImageData(0, 0, width, height)
  const copy = new ImageData(new Uint8ClampedArray(source.data), width, height)
  recolorXingyaImageData(copy, 'base', uvMask)
  ctx.putImageData(copy, 0, 0)
  baseTexture = new THREE.CanvasTexture(canvas)
  baseTexture.colorSpace = THREE.SRGBColorSpace
  baseTexture.flipY = original.flipY
  baseTexture.wrapS = original.wrapS
  baseTexture.wrapT = original.wrapT
  baseTexture.anisotropy = 4
  baseTexture.needsUpdate = true
  mat.map = baseTexture
  mat.needsUpdate = true
}

function setupScene() {
  const stage = document.getElementById('stage')
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(1)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.setClearColor(0xf1efe6, 1)
  renderer.domElement.style.display = 'block'
  stage.appendChild(renderer.domElement)

  scene = new THREE.Scene()
  const hemisphere = new THREE.HemisphereLight(0xf4fff4, 0xa88f80, 2.2)
  scene.add(hemisphere)
  const key = new THREE.DirectionalLight(0xfff0dc, 3.0)
  key.position.set(-3.5, 9, 7)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xc6e5ff, 1.0)
  fill.position.set(5, 4, 5)
  scene.add(fill)
  const rim = new THREE.DirectionalLight(0xe4ffdc, 1.2)
  rim.position.set(1, 5, -6)
  scene.add(rim)

  camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 60)
}

async function loadAvatar(source) {
  const gltf = await loader.loadAsync(assetUrl(BASE_GLB))
  const root = gltf.scene
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    avatarMesh = object
    object.castShadow = false
    object.receiveShadow = false
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.forEach((mat) => {
      if (mat instanceof THREE.MeshStandardMaterial && mat.map) buildBaseTexture(mat)
      mat.side = THREE.FrontSide
    })
  })
  avatar = normalizeAvatar(source || root, 4.15)
  scene.add(avatar)

  accessories = buildStarSproutAccessories()
  accessories.setMood('happy')
  sprout = accessories.root.getObjectByName('sprout')
  avatar.add(accessories.root)

  hatRoot = new THREE.Group()
  hatRoot.name = 'headwear-review-root'
  avatar.add(hatRoot)
}

function getGlb(id) {
  if (!gltfCache.has(id)) {
    const pending = loader.loadAsync(assetUrl(MODEL_ROOT + id + '.glb'))
      .then((gltf) => {
        gltfCache.set(id, gltf)
        return gltf
      })
    gltfCache.set(id, pending)
  }
  return gltfCache.get(id)
}

function clearHatRoot() {
  while (hatRoot.children.length) hatRoot.remove(hatRoot.children[0])
}

function applyHat() {
  clearHatRoot()
  if (!state.hatId) return
  const cached = gltfCache.get(state.hatId)
  if (!cached || !cached.__resolved) return
  const sceneClone = cached.scene.clone(true)
  const wrapper = new THREE.Group()
  wrapper.name = `fit-wrapper-${state.hatId}`
  const t = state.hatTransform || {}
  const pos = t.position || [HAT_MOUNT.x, HAT_MOUNT.y, HAT_MOUNT.z]
  const rot = t.rotation || [0, 0, 0]
  const sc = t.scale === undefined ? BASE_SCALE : t.scale
  wrapper.position.set(pos[0], pos[1], pos[2])
  wrapper.rotation.set(rot[0], rot[1], rot[2], 'XYZ')
  if (Array.isArray(sc)) wrapper.scale.set(sc[0], sc[1], sc[2])
  else wrapper.scale.setScalar(sc)
  wrapper.add(sceneClone)
  hatRoot.add(wrapper)
}

function applyGlasses() {
  if (!glassesRoot) {
    glassesRoot = new THREE.Group()
    glassesRoot.name = 'review-glasses-root'
    avatar.add(glassesRoot)
  }
  while (glassesRoot.children.length) glassesRoot.remove(glassesRoot.children[0])
  if (!state.glassesId) return
  const item = ITEM_MAP.get(state.glassesId)
  if (!item) throw new Error('unknown glasses item: ' + state.glassesId)
  const object = buildWearable(item, { themeColor: item.color, themeDeep: item.color })
  glassesRoot.add(object)
}

function applyPose() {
  if (!avatar) return
  avatar.position.y = state.pose.y
  avatar.rotation.z = state.pose.rotZ
}

function setCameraSpec(spec = {}) {
  state.camera = { ...state.camera, ...spec }
  const { width, height } = state.camera
  renderer.setSize(width, height, false)
  const transparent = state.camera.clear === 'transparent'
  renderer.setClearColor(transparent ? 0x000000 : 0xf1efe6, transparent ? 0 : 1)

  const aspect = width / height
  let targetY = 2.18
  let viewHeight = 5.15
  let cameraHeight = 1.85
  let angle = 0

  if (state.camera.type === 'hero') {
    targetY = 2.18
    viewHeight = Math.max(5.15, 3.25 / Math.max(aspect, 0.2))
    cameraHeight = 1.85
  } else if (state.camera.type === 'bust') {
    targetY = 3.02
    viewHeight = Math.max(3.45, 2.4 / Math.max(aspect, 0.2))
    cameraHeight = 0.85
  } else if (state.camera.type === 'head') {
    targetY = 3.43
    viewHeight = Math.max(2.55, 1.55 / Math.max(aspect, 0.2))
    cameraHeight = 0.3
  } else if (state.camera.type === 'quiz') {
    // beta.7 答题页快照口径：300×300，full 取景，angle=front，cameraHeight=1.85
    targetY = 2.18
    viewHeight = Math.max(5.15, 3.25 / Math.max(aspect, 0.2))
    cameraHeight = 1.85
  } else if (state.camera.type === 'custom') {
    targetY = state.camera.targetY ?? 3.5
    viewHeight = state.camera.viewHeight ?? 5
    cameraHeight = state.camera.cameraHeight ?? 0.6
  }

  const angleName = state.camera.angle
  const azimuths = { front: 0, quarter: 0.48, side45: Math.PI / 4, side: Math.PI / 2, sideNeg: -Math.PI / 4 }
  angle = typeof angleName === 'number' ? angleName : (azimuths[angleName] ?? 0)

  camera.left = (-viewHeight * aspect) / 2
  camera.right = (viewHeight * aspect) / 2
  camera.top = viewHeight / 2
  camera.bottom = -viewHeight / 2
  camera.position.set(Math.sin(angle) * 10, targetY + cameraHeight, Math.cos(angle) * 10)
  camera.lookAt(0, targetY, 0)
  camera.updateProjectionMatrix()
}

/**
 * 软件渲染（SwiftShader）下 canvas.toDataURL 偶发全零帧，改为：
 * gl.readPixels 强制同步取回像素 → 翻转到 2D canvas → PNG；空帧自动重渲重取。
 */
function renderNow() {
  const gl = renderer.getContext()
  const w = renderer.domElement.width
  const h = renderer.domElement.height
  const pixels = new Uint8Array(w * h * 4)
  let rendered = false
  for (let attempt = 0; attempt < 5; attempt += 1) {
    renderer.render(scene, camera)
    if (typeof gl.finish === 'function') gl.finish()
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    let nonzero = 0
    for (let i = 3; i < pixels.length; i += 4 * 101) {
      if (pixels[i] !== 0) { nonzero += 1; if (nonzero > 3) break }
    }
    if (nonzero > 3) { rendered = true; break }
  }
  if (!rendered) console.warn('[fit] render produced empty frame', w, h)
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const ctx = out.getContext('2d')
  const image = ctx.createImageData(w, h)
  const rowBytes = w * 4
  for (let y = 0; y < h; y += 1) {
    const src = (h - 1 - y) * rowBytes
    image.data.set(pixels.subarray(src, src + rowBytes), y * rowBytes)
  }
  ctx.putImageData(image, 0, 0)
  return out.toDataURL('image/png')
}

function worldBox(object) {
  object.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(object)
  if (box.isEmpty()) return null
  const min = box.min.toArray().map((v) => Number(v.toFixed(4)))
  const max = box.max.toArray().map((v) => Number(v.toFixed(4)))
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]].map((v) => Number(v.toFixed(4)))
  return { min, max, size }
}

function countHatVertices() {
  let count = 0
  const v = new THREE.Vector3()
  hatRoot.updateMatrixWorld(true)
  hatRoot.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const attr = object.geometry.getAttribute('position')
    if (!attr) return
    for (let i = 0; i < attr.count; i += 1) {
      v.fromBufferAttribute(attr, i).applyMatrix4(object.matrixWorld)
      // 仅统计头饰几何本体（远离原点的锚点无几何，天然不计）
      if (Number.isFinite(v.x)) count += 1
    }
  })
  return count
}

// 正式 v1 头部参考椭球（由 xingya-base.glb 归一化后顶点拟合，见 fit-log.md）
const HEAD_ELLIPSOID = { cx: 0, cy: 3.08, cz: 0, rx: 0.958, ry: 1.07, rz: 0.9 }

function hatHeadPenetration() {
  if (!state.hatId) return { insideCount: 0, maxDepth: 0, minSigned: 0 }
  let insideCount = 0
  let maxDepth = 0
  let minSigned = Infinity
  const v = new THREE.Vector3()
  const e = HEAD_ELLIPSOID
  hatRoot.updateMatrixWorld(true)
  hatRoot.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const attr = object.geometry.getAttribute('position')
    if (!attr) return
    for (let i = 0; i < attr.count; i += 1) {
      v.fromBufferAttribute(attr, i).applyMatrix4(object.matrixWorld)
      const dx = (v.x - e.cx) / e.rx
      const dy = (v.y - e.cy) / e.ry
      const dz = (v.z - e.cz) / e.rz
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
      if (dist < minSigned) minSigned = dist
      if (dist < 0.985) {
        insideCount += 1
        // 近似把椭球内深度换算成世界距离：1 - dist 乘以平均半径
        maxDepth = Math.max(maxDepth, (1 - dist) * 0.96)
      }
    }
  })
  return {
    insideCount,
    maxDepth: Number(maxDepth.toFixed(4)),
    minSigned: Number((minSigned === Infinity ? 0 : minSigned).toFixed(4))
  }
}

function cropDataUrl(dataUrl, crop, outW, outH) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = outW
      canvas.height = outH
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, outW, outH)
      const [cx, cy, cw, ch] = crop
      ctx.drawImage(
        image,
        Math.round(cx * image.width), Math.round(cy * image.height),
        Math.round(cw * image.width), Math.round(ch * image.height),
        0, 0, outW, outH
      )
      resolve(canvas.toDataURL('image/png'))
    }
    image.onerror = reject
    image.src = dataUrl
  })
}

window.__fit = {
  ready: (async () => {
    setupScene()
    uvMask = await loadUVMask()
    await loadAvatar()
    await Promise.all(HAT_IDS.map(async (id) => {
      try {
        const g = await getGlb(id)
        g.__resolved = true
      } catch (error) {
        console.error('load hat failed', id, error)
      }
    }))
    setCameraSpec({ type: 'hero', angle: 'front', width: 430, height: 430, clear: 'opaque' })
    // 首帧预热：避免软件渲染下首次 toDataURL 落在透明清屏帧上
    renderNow()
    window.__fit.__internals = { scene, avatar, avatarMesh, hatRoot, accessories, renderer, camera, THREE }
    return true
  })(),

  hats: HAT_IDS,
  mount: HAT_MOUNT.toArray(),
  baseScale: BASE_SCALE,

  setHat(id, transform) {
    state.hatId = id || ''
    state.hatTransform = transform || null
    applyHat()
    return true
  },

  setHatTransform(transform) {
    state.hatTransform = transform || null
    applyHat()
    return true
  },

  setGlasses(id) {
    state.glassesId = id || ''
    applyGlasses()
    return true
  },

  setSprout(visible) {
    state.sproutVisible = Boolean(visible)
    if (sprout) sprout.visible = state.sproutVisible
    return sprout ? sprout.visible : null
  },

  setVisibility({ avatarVisible, accessoriesVisible, glassesVisible, hatVisible } = {}) {
    if (avatarVisible !== undefined) {
      state.avatarVisible = Boolean(avatarVisible)
      if (avatarMesh) avatarMesh.visible = state.avatarVisible
    }
    if (accessoriesVisible !== undefined) {
      state.accessoriesVisible = Boolean(accessoriesVisible)
      if (accessories) accessories.root.visible = state.accessoriesVisible
    }
    if (glassesVisible !== undefined) {
      state.glassesVisible = Boolean(glassesVisible)
      if (glassesRoot) glassesRoot.visible = state.glassesVisible
    }
    if (hatVisible !== undefined) hatRoot.visible = Boolean(hatVisible)
    return true
  },

  setPose({ y = 0, rotZ = 0 } = {}) {
    state.pose = { y, rotZ }
    applyPose()
    return true
  },

  setCamera(spec) {
    setCameraSpec(spec)
    return { ...state.camera }
  },

  render() {
    setCameraSpec(state.camera)
    return renderNow()
  },

  /** beta.7 答题页快照口径：300×300 full/front，再裁 [0.14,0.03,0.72,0.66] → 192×192 */
  async snapshotQuiz(crop = [0.14, 0.03, 0.72, 0.66]) {
    const prev = { ...state.camera }
    setCameraSpec({ type: 'quiz', angle: 'front', width: 300, height: 300, clear: 'transparent' })
    const raw = renderNow()
    state.camera = prev
    setCameraSpec(prev)
    return cropDataUrl(raw, crop, 192, 192)
  },

  measure() {
    hatRoot.updateMatrixWorld(true)
    avatar.updateMatrixWorld(true)
    const avatarBox = worldBox(avatar)
    const hatBox = state.hatId ? worldBox(hatRoot) : null
    const sproutBox = sprout ? worldBox(sprout) : null
    const glassesBox = glassesRoot && glassesRoot.children.length ? worldBox(glassesRoot) : null
    return {
      hatId: state.hatId,
      avatarBox,
      hatBox,
      sproutBox,
      sproutVisible: sprout ? sprout.visible : null,
      glassesBox,
      hatVertices: state.hatId ? countHatVertices() : 0,
      penetration: hatHeadEllipsoid(),
      transform: state.hatTransform
    }
  },

  info() {
    return {
      mount: HAT_MOUNT.toArray(),
      baseScale: BASE_SCALE,
      hats: HAT_IDS,
      renderer: renderer ? renderer.capabilities.isWebGL2 : null,
      headEllipsoid: HEAD_ELLIPSOID
    }
  }
}

function hatHeadEllipsoid() {
  return hatHeadPenetration()
}

// 用竖直向下射线测正式模型帽兜/头顶表面高度，再与头饰顶点比较：
// gap = 头饰顶点 y - 该 (x,z) 处正式模型表面 y。负值 = 埋进帽兜/头部，正值 = 悬空。
function analyzeFit() {
  if (!state.hatId || !avatarMesh) return null
  avatar.updateMatrixWorld(true)
  hatRoot.updateMatrixWorld(true)
  const ray = new THREE.Raycaster()
  const down = new THREE.Vector3(0, -1, 0)
  const origin = new THREE.Vector3()
  const v = new THREE.Vector3()
  const topAt = (x, z) => {
    origin.set(x, 8, z)
    ray.set(origin, down)
    const hits = ray.intersectObject(avatarMesh, false)
    return hits.length ? hits[0].point.y : null
  }
  const hoodTop = topAt(0, 0)
  let belowCount = 0
  let maxEmbed = 0
  let contactMinGap = Infinity
  let contactMaxGap = -Infinity
  let contactCount = 0
  let minGapCap = Infinity
  let maxGapCap = -Infinity
  let samples = 0
  let below6cm = 0
  hatRoot.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const attr = object.geometry.getAttribute('position')
    if (!attr) return
    for (let i = 0; i < attr.count; i += 1) {
      v.fromBufferAttribute(attr, i).applyMatrix4(object.matrixWorld)
      const r = Math.hypot(v.x, v.z)
      if (r > 1.05) continue
      const surface = topAt(v.x, v.z)
      if (surface === null) continue
      const gap = v.y - surface
      samples += 1
      if (gap < -0.015) belowCount += 1
      if (gap < -0.06) below6cm += 1
      if (gap < maxEmbed) maxEmbed = gap
      if (r <= 0.62) {
        if (gap < minGapCap) minGapCap = gap
        if (gap > maxGapCap) maxGapCap = gap
        if (Math.abs(gap) <= 0.04) contactCount += 1
        if (gap < contactMinGap) contactMinGap = gap
        if (gap > contactMaxGap) contactMaxGap = gap
      }
    }
  })
  return {
    hoodTopY: Number((hoodTop ?? 0).toFixed(4)),
    samples,
    belowHoodCount: belowCount,
    below6cmCount: below6cm,
    maxEmbed: Number(maxEmbed.toFixed(4)),
    capMinGap: Number((minGapCap === Infinity ? 0 : minGapCap).toFixed(4)),
    capMaxGap: Number((maxGapCap === -Infinity ? 0 : maxGapCap).toFixed(4)),
    contactCount,
    contactMinGap: Number((contactMinGap === Infinity ? 0 : contactMinGap).toFixed(4)),
    contactMaxGap: Number((contactMaxGap === -Infinity ? 0 : contactMaxGap).toFixed(4))
  }
}

window.__fit.analyze = analyzeFit

// 坐实度：在帽兜顶部投影内按 0.05 网格从上往下打射线，区分
// 悬浮（帽底与帽兜之间有空气）、贴合（误差 ≤ 2.5cm）、嵌入（帽体穿进帽兜内壁）。
function seatMetrics() {
  if (!state.hatId || !avatarMesh) return null
  avatar.updateMatrixWorld(true)
  hatRoot.updateMatrixWorld(true)
  const ray = new THREE.Raycaster()
  const down = new THREE.Vector3(0, -1, 0)
  const origin = new THREE.Vector3()
  const hatMeshes = []
  hatRoot.traverse((o) => { if (o instanceof THREE.Mesh) hatMeshes.push(o) })
  // 射线需要穿透封闭件（云团、圆盘等）看到背面：临时切 DoubleSide，结束后还原
  const restoreSides = []
  const makeDouble = (mesh) => {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    mats.forEach((mat) => {
      if (!mat) return
      restoreSides.push([mat, mat.side])
      mat.side = THREE.DoubleSide
    })
  }
  makeDouble(avatarMesh)
  hatMeshes.forEach(makeDouble)
  let cols = 0
  let covered = 0
  let floating = 0
  let contact = 0
  let embedded = 0
  let uncovered = 0
  let floatMax = 0
  let gapMin = Infinity
  let gapMax = -Infinity
  let gapSum = 0
  const step = 0.05
  for (let x = -0.9; x <= 0.901; x += step) {
    for (let z = -0.9; z <= 0.901; z += step) {
      if (Math.hypot(x, z) > 0.9) continue
      origin.set(x, 8, z)
      ray.set(origin, down)
      const avatarHits = ray.intersectObject(avatarMesh, false)
      if (!avatarHits.length || avatarHits[0].point.y < 3.35) continue
      cols += 1
      const hoodY = avatarHits[0].point.y
      ray.set(origin, down)
      const allHits = ray.intersectObjects([avatarMesh, ...hatMeshes], false)
      const firstAvatarIdx = allHits.findIndex((h) => h.object === avatarMesh)
      const above = allHits.slice(0, firstAvatarIdx).filter((h) => h.object !== avatarMesh)
      const below = allHits.slice(firstAvatarIdx + 1).filter((h) => h.object !== avatarMesh)
      if (!above.length) {
        uncovered += 1
        if (below.length) embedded += 1
        continue
      }
      covered += 1
      const lowestHatY = above[above.length - 1].point.y
      const gap = lowestHatY - hoodY
      if (below.length || gap < -0.02) {
        embedded += 1
      } else if (gap > 0.025) {
        floating += 1
        floatMax = Math.max(floatMax, gap)
      } else {
        contact += 1
      }
      if (gap < gapMin) gapMin = gap
      if (gap > gapMax) gapMax = gap
      gapSum += gap
    }
  }
  restoreSides.forEach(([mat, side]) => { mat.side = side })
  return {
    cols,
    covered,
    contact,
    floating,
    floatMax: Number(floatMax.toFixed(4)),
    embedded,
    uncovered,
    gapMin: Number((gapMin === Infinity ? 0 : gapMin).toFixed(4)),
    gapMax: Number((gapMax === -Infinity ? 0 : gapMax).toFixed(4)),
    gapAvg: covered ? Number((gapSum / covered).toFixed(4)) : 0
  }
}

window.__fit.seat = seatMetrics

// 头部穿出检测（专用于全包式潜水盔）：从头部中心向帽兜顶点方向发射射线，
// 若该方向最远的头盔交点仍在顶点之内（或完全没有头盔），说明帽兜穿出了壳体。
// 排除面窗方向（z>0.5 的前脸区，面窗本就是开口）。
function avatarPoke() {
  if (!state.hatId || !avatarMesh) return null
  avatar.updateMatrixWorld(true)
  hatRoot.updateMatrixWorld(true)
  const center = new THREE.Vector3(0, 3.08, 0)
  const v = new THREE.Vector3()
  const dir = new THREE.Vector3()
  const ray = new THREE.Raycaster()
  const attr = avatarMesh.geometry.getAttribute('position')
  const vLocal = new THREE.Vector3()
  // 射线从盔内向外，需临时双面才能命中壳体内壁
  const restoreSides = []
  hatRoot.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      mats.forEach((mat) => {
        if (!mat) return
        restoreSides.push([mat, mat.side])
        mat.side = THREE.DoubleSide
      })
    }
  })
  let tested = 0
  let poked = 0
  let maxProtrusion = 0
  let worst = null
  const vw = new THREE.Vector3()
  for (let i = 0; i < attr.count; i += 1) {
    vLocal.fromBufferAttribute(attr, i)
    vw.copy(vLocal).applyMatrix4(avatarMesh.matrixWorld)
    const r = Math.hypot(vw.x, vw.z)
    if (vw.y < 2.55 || r > 1.15) continue
    if (vw.z > 0.45) continue
    tested += 1
    dir.copy(vw).sub(center)
    const dist = dir.length()
    if (dist < 1e-4) continue
    dir.divideScalar(dist)
    ray.set(center, dir)
    const hits = ray.intersectObject(hatRoot, true)
    const maxHit = hits.length ? hits[hits.length - 1].distance : -1
    if (maxHit < dist - 0.005) {
      poked += 1
      const protrusion = dist - Math.max(maxHit, 0)
      if (protrusion > maxProtrusion) {
        maxProtrusion = protrusion
        worst = { vertex: [Number(vw.x.toFixed(3)), Number(vw.y.toFixed(3)), Number(vw.z.toFixed(3))], protrusion: Number(protrusion.toFixed(3)) }
      }
    }
  }
  restoreSides.forEach(([mat, side]) => { mat.side = side })
  return { tested, poked, maxProtrusion: Number(maxProtrusion.toFixed(4)), worst }
}

window.__fit.poke = avatarPoke
