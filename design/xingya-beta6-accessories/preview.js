import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { XingyaScene } from '/src/v3/scene.js'
import { ACCESSORY_DRAFTS, DRAFT_MAP, buildDraftAccessory, disposeObject, resolveDraftTransform } from './accessories.js'
import { validateFaceCombination } from './face-rules.js'

const stage = document.querySelector('#stage')
const status = document.querySelector('#status')
const params = new URLSearchParams(location.search)
const ASSET_BASE = '/design/xingya-beta6-accessories'
const state = {
  id: DRAFT_MAP.has(params.get('id')) ? params.get('id') : ACCESSORY_DRAFTS[0].id,
  view: 'head', angle: 'front', base: 'clean', variant: 'pocket', ready: false, fallback: false
}
let scene
let current = null
let currentTriangles = 0
const wait = (frames = 3) => new Promise((resolve) => {
  let left = frames
  const tick = () => { left -= 1; if (left <= 0) resolve(); else requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
})

function cleanLook() {
  const look = { mood: 'happy' }
  for (const slot of ['headwear', 'glasses', 'mask', 'ear', 'beard', 'top', 'back', 'bottom', 'shoes', 'gloves', 'tool', 'badge', 'bg']) look[slot] = null
  if (state.base !== 'clean') look.top = state.base
  return look
}

function vector(value) {
  return `[${value.map((n) => Number(n.toFixed(3))).join(', ')}]`
}

function updateInfo() {
  const item = DRAFT_MAP.get(state.id)
  document.querySelector('#name').textContent = item.name
  document.querySelector('#id').textContent = item.id
  document.querySelector('#hook').textContent = item.hook
  document.querySelector('#price').textContent = item.price ? `${item.price} 金币` : '成就解锁'
  document.querySelector('#acquisition').textContent = item.acquisition
  document.querySelector('#anchor').textContent = `${item.slot} / ${item.anchor}（v1 root-space）`
  const transform = resolveDraftTransform(item, { top: state.base, variant: state.variant })
  document.querySelector('#position').textContent = vector(transform.position)
  document.querySelector('#rotation').textContent = `${vector(transform.rotation)} / ${vector(transform.scale)}`
  document.querySelector('#camera').textContent = item.camera === 'head' ? 'head（答题头像可见）' : 'bust / full（头部圆裁中不可见或仅少量可见）'
  document.querySelector('#triangles').textContent = currentTriangles
    ? `${currentTriangles.toLocaleString()} triangles · 程序化 MeshStandardMaterial`
    : 'GLB 已导出并通过重载校验 · 当前为静态评审图'
  const staticSuffix = state.angle === 'quarter' ? 'quarter' : 'front'
  const staticImage = document.querySelector('#stage-static')
  staticImage.src = `${ASSET_BASE}/previews/${item.id}-${staticSuffix}.png`
  staticImage.alt = `${item.name}${state.angle === 'quarter' ? '45°' : '正面'}静态评审图`
  document.querySelector('#img-front').src = `${ASSET_BASE}/previews/${item.id}-front.png`
  document.querySelector('#img-quarter').src = `${ASSET_BASE}/previews/${item.id}-quarter.png`
  document.querySelector('#img-thumb').src = `${ASSET_BASE}/thumbnails/${item.id}.webp`
  for (const size of [36, 48, 64]) document.querySelector(`#avatar-${size}`).src = `${ASSET_BASE}/avatar48/${item.id}-${size}.png`
  const download = document.querySelector('#download-glb')
  download.href = `${ASSET_BASE}/models/${item.id}.glb`
  download.download = `${item.id}.glb`
  document.querySelector('#warning').textContent = item.slot === 'iris'
    ? '虹膜是独立覆盖层，不改原始贴图；可与透明镜片或有眼孔面具共存，不可与遮光眼罩、不透明墨镜叠加。眨眼/表情需改贴图或做眼部形变。'
    : item.faceCategory === 'half-face' || item.faceCategory === 'blindfold'
      ? '与当前 glasses/mask 二选一规则一致；眼罩禁止虹膜，狐具有真实眼孔可允许虹膜。外缘与动态仍需真机/多发型复核。'
      : item.slot === 'mask'
    ? '与眼镜共用面部显眼区域，建议正式规则中 glasses/mask 二选一；面绘/眼影与旧 face-mark、腮红互斥，需随头部动画逐帧贴合，当前仅验证 v1 固定站姿。'
    : item.slot === 'tool'
      ? '默认是衣襟/口袋固定位，带口袋夹；grip 是无手指骨骼下的静态近似握点，不会随手臂动作，也不代表真实握持动画通过。'
      : item.slot === 'badge'
        ? `当前上衣 z=${transform.position[2].toFixed(3)}；outfitZ 已覆盖基础衣和 7 件学科/扩展上衣，仍需真机复核。头部圆裁基本看不到。`
        : item.slot === 'headwear'
          ? '保留原帽兜和嫩芽；若后续与帽子/耳机同槽，直接替换。当前仅验证 v1 固定站姿，不随头部独立转动。'
          : '透明镜片和粗框在 48px 下以框形/闪电为主；与全脸面具需互斥，镜腿仍需侧视复核。'
  document.querySelectorAll('.item').forEach((button) => button.classList.toggle('active', button.dataset.id === state.id))
  document.querySelectorAll('#views button').forEach((button) => button.classList.toggle('active', button.dataset.view === state.view))
  document.querySelectorAll('#angles button').forEach((button) => button.classList.toggle('active', button.dataset.angle === state.angle))
  document.querySelectorAll('#base button').forEach((button) => button.classList.toggle('active', button.dataset.base === state.base))
  const variantBar = document.querySelector('#tool-variant')
  variantBar.hidden = !item.variants
  document.querySelectorAll('#tool-variant button').forEach((button) => button.classList.toggle('active', button.dataset.variant === state.variant))
}

function renderList() {
  const list = document.querySelector('#list')
  for (const item of ACCESSORY_DRAFTS) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'item'
    button.dataset.id = item.id
    button.innerHTML = `<span class="slot">${item.slot} · ${item.price ? `${item.price} 金币` : '成就'}</span><b>${item.name}</b><small>${item.hook}</small>`
    button.addEventListener('click', () => select(item.id))
    list.append(button)
  }
}

function frameCamera(view = state.view, angle = state.angle, portrait = false) {
  const targetY = view === 'full' ? 2.20 : view === 'bust' ? 2.55 : 3.34
  const height = view === 'full' ? 4.85 : view === 'bust' ? 2.42 : 2.52
  const quarter = angle === 'quarter'
  scene.controls.target.set(0, targetY, 0)
  scene.camera.position.set(quarter ? 4.35 : 0, targetY + 0.06, quarter ? 9.1 : 10)
  const aspect = portrait ? 1 : stage.clientWidth / stage.clientHeight
  scene.camera.left = -height * aspect / 2
  scene.camera.right = height * aspect / 2
  scene.camera.top = height / 2
  scene.camera.bottom = -height / 2
  scene.camera.zoom = 1
  scene.camera.updateProjectionMatrix()
  scene.controls.update()
}

function renderNow() {
  scene.controls.update()
  scene.renderer.render(scene.scene, scene.camera)
}

function canvasData() {
  renderNow()
  return scene.renderer.domElement.toDataURL('image/png')
}

async function select(id) {
  state.id = id
  const spec = DRAFT_MAP.get(id)
  state.view = spec.camera
  if (!scene) {
    currentTriangles = 0
    updateInfo()
    return
  }
  if (current) {
    scene.avatar.remove(current)
    disposeObject(current)
  }
  current = buildDraftAccessory(id, { top: state.base, variant: state.variant })
  currentTriangles = 0
  current.traverse((object) => {
    if (object.isMesh) currentTriangles += (object.geometry.index?.count || object.geometry.attributes.position.count) / 3
  })
  scene.avatar.add(current)
  scene.setLook(cleanLook())
  scene.setWardrobeView(state.view)
  await wait(3)
  frameCamera()
  updateInfo()
}

async function exportGlb(id, options = {}) {
  const root = buildDraftAccessory(id, options)
  const exporter = new GLTFExporter()
  try {
    return await new Promise((resolve, reject) => exporter.parse(root, resolve, reject, { binary: true, onlyVisible: true }))
  } finally {
    disposeObject(root)
  }
}

const api = {
  drafts: ACCESSORY_DRAFTS,
  get ready() { return state.ready },
  get state() { return { ...state } },
  scene: () => scene,
  select,
  async setView(view) { if (!scene) return; state.view = view; frameCamera(); updateInfo(); await wait(2) },
  async setAngle(angle) { state.angle = angle; if (scene) frameCamera(); updateInfo(); await wait(scene ? 2 : 0) },
  async setBase(base) {
    state.base = base
    if (!scene) { updateInfo(); return }
    await select(state.id)
  },
  async setToolVariant(variant) {
    if (!DRAFT_MAP.get(state.id).variants?.[variant]) return
    state.variant = variant
    if (scene) await select(state.id)
    else updateInfo()
  },
  frame: frameCamera,
  canvas: canvasData,
  async glb(id = state.id, options = {}) { return exportGlb(id, options) },
  bounds() {
    if (!current) return null
    current.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(current)
    return { min: box.min.toArray(), max: box.max.toArray(), size: box.getSize(new THREE.Vector3()).toArray() }
  },
  faceRules: validateFaceCombination,
  async renderCombination(ids = []) {
    const validation = validateFaceCombination(ids)
    if (!validation.ok) return { ...validation, rendered: false }
    for (const child of [...scene.avatar.children]) {
      if (child.userData?.draft) {
        scene.avatar.remove(child)
        disposeObject(child)
      }
    }
    const roots = ids.map(id => {
      const root = buildDraftAccessory(id, { top: state.base })
      scene.avatar.add(root)
      return root
    })
    scene.setLook(cleanLook())
    scene.setWardrobeView('head')
    await wait(3)
    frameCamera('head', 'front')
    return { ...validation, rendered: true, ids, canvas: canvasData(), roots: roots.map(root => root.name) }
  }
}
function enableFallback(message) {
  state.fallback = true
  state.ready = true
  status.textContent = message
  document.documentElement.dataset.ready = 'fallback'
  document.querySelector('#stage-static').hidden = false
  document.querySelectorAll('#views button, #base button, #tool-variant button').forEach((button) => { button.disabled = true })
  updateInfo()
}
window.__B6__ = api

document.querySelectorAll('#views button').forEach((button) => button.addEventListener('click', () => api.setView(button.dataset.view)))
document.querySelectorAll('#angles button').forEach((button) => button.addEventListener('click', () => api.setAngle(button.dataset.angle)))
document.querySelectorAll('#base button').forEach((button) => button.addEventListener('click', () => api.setBase(button.dataset.base)))
document.querySelectorAll('#tool-variant button').forEach((button) => button.addEventListener('click', () => api.setToolVariant(button.dataset.variant)))

renderList()
updateInfo()
try {
  scene = new XingyaScene(stage, { mood: 'happy', outfit: 'base', view: 'head', angle: 'front' }, { wardrobe: true, hideCompanionAccessories: true })
  scene.animate = () => {
    if (scene.disposed) return
    scene.frame = requestAnimationFrame(scene.animate)
    scene.controls.update()
    if (scene.avatar) scene.avatar.position.y = 0
    scene.renderer.render(scene.scene, scene.camera)
  }
  const started = performance.now()
  const poll = async () => {
    if (stage.dataset.ready === 'true' && scene.avatar) {
      await select(state.id)
      state.ready = true
      document.documentElement.dataset.ready = 'true'
      status.textContent = 'V1 READY / DRAFT ONLY'
      updateInfo()
      return
    }
    if (stage.dataset.ready === 'error') {
      enableFallback('V1 模型加载失败 / 静态评审模式')
      return
    }
    if (performance.now() - started > 45000) {
      enableFallback('V1 加载超时 / 静态评审模式')
      return
    }
    requestAnimationFrame(poll)
  }
  requestAnimationFrame(poll)
} catch (error) {
  console.warn('WebGL unavailable; using captured review images.', error.message)
  enableFallback('WEBGL 不可用 / 静态评审模式')
}
