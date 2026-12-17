import * as THREE from 'three'
import { XingyaScene } from '/src/v3/scene.js'
import { ITEM_MAP } from '/src/v3/catalog.js'
import { LEGACY_DESIGNS } from '/src/v3/legacy-design.js'

const ITEMS = [
  { id: 'glass-round', name: '圆框眼镜', slot: 'glasses', shot: 'face' },
  { id: 'glass-square', name: '方框眼镜', slot: 'glasses', shot: 'face' },
  { id: 'back-pack', name: '双肩包', slot: 'back', shot: 'pack' },
  { id: 'hat-cap', name: '鸭舌帽', slot: 'headwear', shot: 'hat' },
  { id: 'hat-graduate', name: '学士帽', slot: 'headwear', shot: 'hat' }
]

const params = new URLSearchParams(location.search)
const stage = document.querySelector('#stage')
const status = document.querySelector('#stage-status')
const fitData = document.querySelector('#fit-data')
const boundsText = document.querySelector('#bounds')
const root = document.querySelector('#stage-card')
if (params.has('capture')) document.body.classList.add('capture-mode')
const requestedId = params.get('id')
const state = {
  id: LEGACY_DESIGNS[requestedId] ? requestedId : 'glass-round',
  view: ['head', 'bust', 'full'].includes(params.get('view')) ? params.get('view') : 'head',
  angle: ['front', 'quarter', 'side'].includes(params.get('angle')) ? params.get('angle') : 'front',
  shot: params.get('shot') || ''
}

let scene
let captureReady = false
const wait = (frames = 3) => new Promise((resolve) => {
  let left = frames
  const tick = () => { left -= 1; if (left <= 0) resolve(); else requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
})

function itemDefinition(id) {
  const meta = ITEMS.find((item) => item.id === id)
  return { ...meta, ...ITEM_MAP.get(id), name: meta.name }
}

function renderList() {
  const list = document.querySelector('#item-list')
  list.innerHTML = ''
  ITEMS.forEach((item, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `item-button${item.id === state.id ? ' active' : ''}`
    button.innerHTML = `<span class="item-index">0${index + 1}</span><span><span class="item-name">${item.name}</span><span class="item-id">${item.id}</span></span>`
    button.addEventListener('click', () => selectItem(item.id))
    list.append(button)
  })
}

function row(label, value) {
  const div = document.createElement('div')
  const dt = document.createElement('dt')
  const dd = document.createElement('dd')
  dt.textContent = label
  dd.textContent = value
  div.append(dt, dd)
  return div
}

function vector(value) {
  return Array.isArray(value) ? `[${value.map((n) => Number(n.toFixed(4))).join(', ')}]` : String(value)
}

function renderFit() {
  const fit = LEGACY_DESIGNS[state.id]
  const item = itemDefinition(state.id)
  document.querySelector('#fit-title').textContent = state.id
  document.querySelector('#stage-item-name').textContent = item.name
  fitData.replaceChildren(
    row('锚点', `${fit.anchor} / ${fit.slot}`),
    row('position', vector(fit.position)),
    row('rotation', vector(fit.rotation)),
    row('scale', vector(fit.scale)),
    row('取景', fit.visibility),
    row('颜色', fit.color),
    row('镜头', `${state.view} / ${state.angle}`)
  )
  document.querySelectorAll('#view-buttons button').forEach((button) => button.classList.toggle('active', button.dataset.view === state.view))
  document.querySelectorAll('#angle-buttons button').forEach((button) => button.classList.toggle('active', button.dataset.angle === state.angle))
}

function objectBounds() {
  const object = scene?.wearables.root.getObjectByName(`wear-${state.id}`)
  if (!object) return null
  object.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(object)
  return {
    min: box.min.toArray().map((n) => Number(n.toFixed(3))),
    max: box.max.toArray().map((n) => Number(n.toFixed(3))),
    size: box.getSize(new THREE.Vector3()).toArray().map((n) => Number(n.toFixed(3)))
  }
}

function updateBounds() {
  const box = objectBounds()
  if (!box) return
  boundsText.textContent = `world box min  ${vector(box.min)}\nworld box max  ${vector(box.max)}\nsize           ${vector(box.size)}\n瞳孔基准 y=3.10 · 面朝 +z`
}

function applyThumbnailCamera() {
  if (!scene) return
  const pack = state.slot === 'back' || state.id === 'back-pack'
  const hat = state.id.startsWith('hat-')
  const targetY = pack ? 2.40 : hat ? 3.88 : 3.15
  const height = pack ? 1.85 : hat ? 1.65 : 1.30
  scene.controls.target.set(0, targetY, 0)
  scene.camera.position.set(0, targetY + 0.08, 10)
  scene.camera.left = -height * stage.clientWidth / stage.clientHeight / 2
  scene.camera.right = height * stage.clientWidth / stage.clientHeight / 2
  scene.camera.top = height / 2
  scene.camera.bottom = -height / 2
  scene.camera.updateProjectionMatrix()
  scene.controls.update()
}

function applyCamera() {
  if (!scene) return
  scene.controls.minPolarAngle = 0
  scene.controls.maxPolarAngle = Math.PI
  scene.controls.enableDamping = false
  scene.controls.enableRotate = true
  scene.setWardrobeView(state.view)
  scene.setCamera(state.view, state.angle)
  if (params.has('thumb') && !state.shot) {
    applyThumbnailCamera()
  } else if (params.has('capture') && !state.shot) {
    const full = state.view === 'full'
    const targetY = full ? 2.30 : 3.08
    const height = full ? 5.05 : 3.82
    const direction = state.angle === 'side' ? { x: 1, z: 0 } : { x: 0, z: 1 }
    scene.controls.target.set(0, targetY, 0)
    scene.camera.position.set(direction.x * 10, targetY + 0.08, direction.z * 10)
    scene.camera.left = -height * stage.clientWidth / stage.clientHeight / 2
    scene.camera.right = height * stage.clientWidth / stage.clientHeight / 2
    scene.camera.top = height / 2
    scene.camera.bottom = -height / 2
    scene.camera.updateProjectionMatrix()
    scene.controls.update()
  }
  if (state.shot) {
    const shots = {
      face: { target: [0, 3.10, 0.35], height: 0.88, cameraY: 3.22 },
      hat: { target: [0, 4.08, 0.02], height: 1.18, cameraY: 4.28 },
      pack: { target: [0, 2.40, -0.05], height: 1.48, cameraY: 2.65 }
    }
    const shot = shots[state.shot]
    const direction = state.angle === 'side' ? { x: 1, z: 0 } : { x: 0, z: 1 }
    scene.controls.target.set(...shot.target)
    scene.camera.position.set(direction.x * 10, shot.cameraY, direction.z * 10)
    const aspect = stage.clientWidth / stage.clientHeight
    const height = Math.max(shot.height, (state.shot === 'pack' ? 1.65 : 1.0) / aspect)
    scene.camera.left = -height * aspect / 2
    scene.camera.right = height * aspect / 2
    scene.camera.top = height / 2
    scene.camera.bottom = -height / 2
    scene.camera.zoom = 1
    scene.camera.updateProjectionMatrix()
    scene.controls.update()
  }
  updateBounds()
}

async function selectItem(id) {
  state.id = id
  state.shot = ''
  renderList()
  renderFit()
  if (!scene) return
  scene.setLook({ [itemDefinition(id).slot]: id, mood: 'happy' })
  scene.setWardrobeView(state.view)
  await wait(4)
  applyCamera()
  const url = new URL(location.href)
  url.searchParams.set('id', id)
  url.searchParams.set('view', state.view)
  url.searchParams.set('angle', state.angle)
  url.searchParams.delete('shot')
  history.replaceState(null, '', url)
}

function setView(view) {
  state.view = view
  state.shot = ''
  renderFit()
  applyCamera()
}

function setAngle(angle) {
  state.angle = angle
  renderFit()
  applyCamera()
}

function setShot(shot) {
  state.shot = state.shot === shot ? '' : shot
  if (state.shot === 'pack') state.view = 'bust'
  if (state.shot === 'face') state.view = 'head'
  if (state.shot === 'hat') state.view = 'head'
  renderFit()
  applyCamera()
}

document.querySelectorAll('#view-buttons button').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)))
document.querySelectorAll('#angle-buttons button').forEach((button) => button.addEventListener('click', () => setAngle(button.dataset.angle)))
document.querySelectorAll('[data-shot]').forEach((button) => button.addEventListener('click', () => setShot(button.dataset.shot)))

renderList()
renderFit()

try {
  scene = new XingyaScene(stage, { mood: 'happy', outfit: 'base', view: state.view, angle: state.angle }, { wardrobe: true })
  // 固定呼吸与摆动，截图才有可复现性。
  const originalAnimate = scene.animate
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
      const item = itemDefinition(state.id)
      scene.setLook({ [item.slot]: state.id, mood: 'happy' })
      scene.setWardrobeView(state.view)
      await wait(6)
      applyCamera()
      status.textContent = 'GLB READY / 0 CONSOLE ERRORS'
      captureReady = true
      document.documentElement.dataset.ready = 'true'
      if (params.has('capture')) {
        await wait(3)
        const canvas = scene.renderer.domElement
        window.__CAPTURE__ = canvas.toDataURL('image/png')
        document.documentElement.dataset.capture = 'ready'
      }
      return
    }
    if (stage.dataset.ready === 'error') {
      status.textContent = 'GLB LOAD ERROR'
      document.documentElement.dataset.ready = 'error'
      return
    }
    if (performance.now() - started > 30000) {
      status.textContent = 'LOAD TIMEOUT'
      return
    }
    requestAnimationFrame(poll)
  }
  requestAnimationFrame(poll)
} catch (error) {
  console.error(error)
  status.textContent = 'WEBGL INIT ERROR'
}

window.__FITTING__ = {
  get ready() { return captureReady },
  get state() { return { ...state } },
  get items() { return ITEMS.map((item) => ({ ...item })) },
  scene: () => scene,
  selectItem,
  setView,
  setAngle,
  setShot,
  thumbnailCamera: applyThumbnailCamera,
  bounds: objectBounds,
  camera: () => ({ position: scene.camera.position.toArray(), target: scene.controls.target.toArray(), zoom: scene.camera.zoom, left: scene.camera.left, right: scene.camera.right, top: scene.camera.top, bottom: scene.camera.bottom }),
  profile() {
    const source = scene.avatar?.children[0]
    if (!source) return null
    const result = {}
    const raycaster = new THREE.Raycaster()
    const directions = { front: new THREE.Vector3(0, 0, -1), back: new THREE.Vector3(0, 0, 1), right: new THREE.Vector3(-1, 0, 0), left: new THREE.Vector3(1, 0, 0) }
    for (const y of [2.05, 2.2, 2.35, 2.5, 2.65, 2.8, 3.4, 3.6, 3.8, 3.95, 4.05]) {
      result[y] = {}
      for (const [name, direction] of Object.entries(directions)) {
        const origin = name === 'front' ? new THREE.Vector3(0, y, 4)
          : name === 'back' ? new THREE.Vector3(0, y, -4)
            : name === 'right' ? new THREE.Vector3(4, y, 0) : new THREE.Vector3(-4, y, 0)
        raycaster.set(origin, direction)
        const hits = raycaster.intersectObject(source, true)
        result[y][name] = hits[0] ? hits[0].point.toArray().map((n) => Number(n.toFixed(3))) : null
      }
    }
    return result
  },
  canvasData: () => scene?.renderer.domElement.toDataURL('image/png'),
  thumbData: () => scene?.renderer.domElement.toDataURL('image/webp', 0.86),
  async capture() {
    scene.controls.update()
    scene.renderer.render(scene.scene, scene.camera)
    await wait(2)
    scene.renderer.render(scene.scene, scene.camera)
    return this.canvasData()
  }
}
