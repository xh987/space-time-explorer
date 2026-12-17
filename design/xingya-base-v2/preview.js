import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { SOCKET_MAP, SOCKET_NAMES, createSocketRig } from '/src/v3/base-sockets.js'

const stage = document.getElementById('stage')
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.setSize(stage.clientWidth, stage.clientHeight)
stage.appendChild(renderer.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color('#e9ece1')
const camera = new THREE.OrthographicCamera(-2, 2, 3, -3, 0.01, 100)
camera.position.set(0, 2.6, 10)
const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true
controls.target.set(0, 2.35, 0)
scene.add(new THREE.HemisphereLight(0xffffff, 0x667766, 2.5))
const key = new THREE.DirectionalLight(0xfff3dd, 2.4)
key.position.set(3, 7, 5)
scene.add(key)
const rim = new THREE.DirectionalLight(0xd7eddd, 1.4)
rim.position.set(-4, 4, -5)
scene.add(rim)

const gltf = await new GLTFLoader().loadAsync('/static/xingya-base.glb')
const source = gltf.scene.children[0]
const rawBox = new THREE.Box3().setFromObject(source)
const rawSize = rawBox.getSize(new THREE.Vector3())
const rawCenter = rawBox.getCenter(new THREE.Vector3())
const scale = 4.15 / rawSize.y
source.scale.multiplyScalar(scale)
source.position.x = (source.position.x - rawCenter.x) * scale
source.position.z = (source.position.z - rawCenter.z) * scale
source.position.y = (source.position.y - rawBox.min.y) * scale
scene.add(source)
source.updateMatrixWorld(true)
const aligned = new THREE.Box3().setFromObject(source)
source.position.y -= aligned.min.y
source.updateMatrixWorld(true)

const rig = createSocketRig(THREE)
scene.add(rig.root)
rig.root.visible = true
const pointObjects = new Map()
for (const [name, node] of rig.nodes) {
  const blocked = SOCKET_MAP[name].confidence === 'blocked-source'
  const bone = SOCKET_MAP[name].kind === 'bone'
  const color = blocked ? 0xc65d35 : bone ? 0xb58a45 : 0x397c66
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(name === 'root' ? 0.035 : 0.023, 12, 8),
    new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95 })
  )
  dot.renderOrder = 20
  dot.name = `socket-dot-${name}`
  node.add(dot)
  pointObjects.set(name, dot)
}
// 只画主要骨骼链，明确这些线是语义父子关系，不是已存在的骨架。
const linePositions = []
for (const [name, spec] of Object.entries(SOCKET_MAP)) {
  if (!spec.parent) continue
  if (!['head', 'neck', 'chest', 'spine', 'hip', 'upperArmL', 'upperArmR', 'elbowL', 'elbowR', 'wristL', 'wristR', 'handL', 'handR', 'thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'footL', 'footR'].includes(name)) continue
  const child = rig.nodes.get(name).getWorldPosition(new THREE.Vector3())
  const parent = rig.nodes.get(spec.parent).getWorldPosition(new THREE.Vector3())
  linePositions.push(...parent.toArray(), ...child.toArray())
}
const lineGeo = new THREE.BufferGeometry()
lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3))
const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x557d68, transparent: true, opacity: 0.38, depthTest: false }))
lines.renderOrder = 19
scene.add(lines)

const GROUPS = {
  all: ['全部', () => true],
  head: ['头脸帽发', n => /^(head|hat|hair|sprout|hood|face|eye|mouth|ear|glasses|earring)/.test(n)],
  body: ['躯干肩背', n => /^(neck|chest|back|waist|hip|spine|shoulder|necklace|backpack|cape)/.test(n)],
  arm: ['手臂手持', n => /^(upperArm|elbow|wrist|hand|ring|handheld)/.test(n)],
  leg: ['腿足鞋点', n => /^(thigh|knee|ankle|foot|feet)/.test(n)]
}
let activeGroup = 'all'
let selected = null
let view = 'full'
let angle = 'front'
const list = document.getElementById('socket-list')
const detail = document.getElementById('detail')

function setGroup(group) {
  activeGroup = group
  document.querySelectorAll('#groups button').forEach(button => button.classList.toggle('active', button.dataset.group === group))
  const names = SOCKET_NAMES.filter(name => GROUPS[group][1](name))
  list.innerHTML = names.map(name => {
    const spec = SOCKET_MAP[name]
    const cls = spec.confidence === 'blocked-source' ? 'blocked' : spec.kind === 'bone' ? 'bone' : ''
    return `<button type="button" class="${cls}${selected === name ? ' active' : ''}" data-name="${name}">${name}</button>`
  }).join('')
  list.querySelectorAll('button').forEach(button => button.addEventListener('click', () => selectSocket(button.dataset.name)))
  for (const [name, dot] of pointObjects) dot.visible = names.includes(name)
}
function selectSocket(name) {
  selected = name
  const spec = SOCKET_MAP[name]
  list.querySelectorAll('button').forEach(button => button.classList.toggle('active', button.dataset.name === name))
  const blocked = spec.confidence === 'blocked-source'
  detail.innerHTML = `<span class="badge ${blocked ? 'blocked' : ''}">${spec.kind} / ${spec.confidence}</span>
    <dl><dt>parent</dt><dd>${spec.parent || 'root'}</dd><dt>local</dt><dd>[${spec.localPosition.join(', ')}]</dd><dt>world</dt><dd>[${spec.worldPosition.join(', ')}]</dd><dt>mutex</dt><dd>${spec.mutexGroup || '—'}</dd><dt>source</dt><dd>${spec.source || 'runtime empty'}</dd></dl>
    ${spec.note || '固定命名；v1 静态参考坐标。'}<br><strong>v1 preview: actualBone=false；v2 GLB 骨骼见 preview-v2</strong>`
}
document.getElementById('groups').innerHTML = Object.entries(GROUPS).map(([key, [label]]) => `<button type="button" data-group="${key}" class="${key === 'all' ? 'active' : ''}">${label}</button>`).join('')
document.querySelectorAll('#groups button').forEach(button => button.addEventListener('click', () => setGroup(button.dataset.group)))

const VIEWS = {
  head: { target: [0, 3.35, 0], height: 1.75 },
  bust: { target: [0, 2.55, 0], height: 2.35 },
  full: { target: [0, 2.12, 0], height: 4.55 }
}
function applyCamera() {
  const preset = VIEWS[view]
  const aspect = stage.clientWidth / stage.clientHeight
  const height = preset.height
  camera.left = -height * aspect / 2
  camera.right = height * aspect / 2
  camera.top = height / 2
  camera.bottom = -height / 2
  const target = new THREE.Vector3(...preset.target)
  const direction = angle === 'side' ? new THREE.Vector3(1, 0.04, 0) : new THREE.Vector3(0, 0.04, 1)
  controls.target.copy(target)
  camera.position.copy(target).addScaledVector(direction, 10)
  camera.lookAt(target)
  camera.updateProjectionMatrix()
  controls.update()
  document.getElementById('view-label').textContent = angle === 'side' ? 'SIDE / +X' : 'FRONT / +Z'
}
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
  view = button.dataset.view
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b === button))
  applyCamera()
}))
document.querySelectorAll('[data-angle]').forEach(button => button.addEventListener('click', () => {
  angle = button.dataset.angle
  document.querySelectorAll('[data-angle]').forEach(b => b.classList.toggle('active', b === button))
  applyCamera()
}))
document.getElementById('capture').addEventListener('click', () => {
  renderer.render(scene, camera)
  const link = document.createElement('a')
  link.download = `xingya-sockets-${view}-${angle}.png`
  link.href = renderer.domElement.toDataURL('image/png')
  link.click()
})
const resize = new ResizeObserver(() => {
  renderer.setSize(stage.clientWidth, stage.clientHeight)
  applyCamera()
})
resize.observe(stage)
setGroup('all')
selectSocket('head')
applyCamera()
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera) })
window.__SOCKET_PREVIEW__ = {
  ready: true, scene, camera, source, rig, contracts: SOCKET_MAP,
  selectSocket, setGroup,
  setView(next) { view = next; applyCamera() },
  setAngle(next) { angle = next; applyCamera() },
  capture() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png') }
}
document.documentElement.dataset.ready = 'true'
