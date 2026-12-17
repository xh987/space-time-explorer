import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadBaseV2, mountLegacyOnV2, setBasePartVisible, setBaseFootwearHidden, poseTest, resetBaseTopColor } from '/src/v3/base-v2.js'
import { buildWearable } from '/src/v3/wearables.js'
import { ITEM_MAP } from '/src/v3/catalog.js'

const stage = document.getElementById('stage')
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
stage.appendChild(renderer.domElement)
const scene = new THREE.Scene(); scene.background = new THREE.Color('#e9ece1')
const camera = new THREE.OrthographicCamera(-2, 2, 3, -3, 0.01, 100)
const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true; controls.target.set(0, 2.2, 0)
scene.add(new THREE.HemisphereLight(0xffffff, 0x6d7a65, 2.7))
const key = new THREE.DirectionalLight(0xfff1db, 2.7); key.position.set(-3, 8, 6); key.castShadow = true
key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -3; key.shadow.camera.right = 3; key.shadow.camera.top = 5; key.shadow.camera.bottom = -1
scene.add(key)
const fill = new THREE.DirectionalLight(0xd7e9ff, 1.1); fill.position.set(5, 4, 4); scene.add(fill)
const rim = new THREE.DirectionalLight(0xd8f0d4, 1.4); rim.position.set(1, 5, -5); scene.add(rim)
const floor = new THREE.Mesh(new THREE.CircleGeometry(1.35, 48), new THREE.MeshStandardMaterial({ color: '#dfe5d4', roughness: 1 }))
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.012; floor.receiveShadow = true; scene.add(floor)

const base = await loadBaseV2()
scene.add(base.root)
const wear = new THREE.Group(); wear.name = 'v2-items'; scene.add(wear)
let activeObject = null
let activeMounts = []
let activeId = null
const hidden = new Set()
const equipmentHidden = new Set()
const PARTS = ['body', 'head', 'face', 'hair', 'hood', 'sprout', 'earL', 'earR', 'eyeL', 'eyeR', 'mouth']
const ITEMS = [
  ['none', '无商品 / 基础模型'], ['hat-cap', '鸭舌帽'], ['hat-graduate', '学士帽'],
  ['ear-stud', '圆珠耳钉（双）'], ['glove-ring', '指根戒指 L'],
  ['back-pack', '双肩包'], ['shoe-sneaker', '帆布鞋（双）'],
  ['history-robe', '历史 · 长袍染色'], ['geography-jacket', '地理 · 夹克染色'],
  ['morality-vest', '道法 · 背心染色'], ['biology-coat', '生物 · 外套染色'],
  ['chemistry-robe', '化学 · 长袍染色'], ['top-robe', '基础 · 长袍染色'],
  ['top-jacket', '基础 · 夹克染色'],
  ['history-cap', '历史 · 学科帽'], ['geography-hat', '地理 · 宽檐帽'],
  ['morality-beret', '道法 · 贝雷帽'], ['biology-leafhat', '生物 · 叶帽'],
  ['chemistry-beret', '化学 · 贝雷帽']
]
const facts = document.getElementById('facts')
let triangleCount = 0, meshCount = 0
base.root.traverse(o => { if (o.isMesh) { meshCount++; triangleCount += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3 } })
facts.innerHTML = `<span>${Math.round(triangleCount).toLocaleString()} triangles</span><span>${base.bones.size} bones</span><span>${base.sockets.size} sockets</span><span>${meshCount} mesh nodes</span><span>1 vertex-color material</span><span>0 texture downloads</span>`

const partsEl = document.getElementById('parts')
partsEl.innerHTML = PARTS.map(p => `<button type="button" data-part="${p}" class="${p === 'hood' || p === 'hair' || p === 'sprout' ? '' : 'active'}">${p}</button>`).join('')
partsEl.querySelectorAll('button').forEach(button => {
  button.addEventListener('click', () => {
    const part = button.dataset.part
    const willHide = !hidden.has(part)
    if (willHide) hidden.add(part); else hidden.delete(part)
    // head/body 的 skinned mesh 与 bone/group 是 rig 下的兄弟节点，开关已同时处理；
    // face/eye/mouth/hair 是独立节点，隐藏 head 不会连带删除它们。
    setBasePartVisible(base, part, !willHide)
    button.classList.toggle('active', !willHide)
  })
})
function resetParts() {
  hidden.clear()
  equipmentHidden.clear()
  for (const part of PARTS) {
    setBasePartVisible(base, part, true)
    partsEl.querySelector(`[data-part="${part}"]`)?.classList.add('active')
  }
}
const itemsEl = document.getElementById('items')
itemsEl.innerHTML = ITEMS.map(([id, name], i) => `<button type="button" data-item="${id}" class="${i === 0 ? 'active' : ''}">${name}</button>`).join('')

function clearItem() {
  for (const root of new Set([...(activeObject ? [activeObject] : []), ...activeMounts])) {
    root.traverse(o => {
      if (!o.isMesh) return
      o.geometry.dispose()
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      mats.forEach(m => m.dispose())
    })
    root.removeFromParent()
  }
  activeObject = null
  activeMounts = []
  resetBaseTopColor(base)
  setBaseFootwearHidden(base, false)
  for (const part of equipmentHidden) {
    if (!hidden.has(part)) {
      setBasePartVisible(base, part, true)
      partsEl.querySelector(`[data-part="${part}"]`)?.classList.add('active')
    }
  }
  equipmentHidden.clear()
}
function makeRing() {
  const group = new THREE.Group(); group.name = 'wear-glove-ring'
  const gold = new THREE.MeshStandardMaterial({ color: '#d6ad5c', metalness: 0.5, roughness: 0.3 })
  const gem = new THREE.MeshStandardMaterial({ color: '#bfe7df', metalness: 0.1, roughness: 0.2 })
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, 9, 28), gold)
  ring.name = 'finger-root-ring-band'; ring.rotation.x = Math.PI / 2 - 0.48; ring.scale.y = 1.08; group.add(ring)
  const stone = new THREE.Mesh(new THREE.OctahedronGeometry(0.017, 0), gem); stone.position.set(0, 0.032, 0.047); group.add(stone)
  return group
}
async function selectItem(id) {
  clearItem(); activeId = id
  itemsEl.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.item === id))
  if (id === 'none') return
  let object
  if (id === 'glove-ring') object = makeRing()
  else object = buildWearable(ITEM_MAP.get(id), { themeColor: ITEM_MAP.get(id)?.color })
  object.name = `wear-${id}`
  wear.add(object)
  activeMounts = mountLegacyOnV2({ id, slot: ITEM_MAP.get(id)?.slot || 'gloves' }, object, base)
  activeObject = object
  if (id === 'hat-cap' || id === 'hat-graduate') {
    setBasePartVisible(base, 'hood', false)
    setBasePartVisible(base, 'sprout', false)
    equipmentHidden.add('hood'); equipmentHidden.add('sprout')
    partsEl.querySelector('[data-part="hood"]')?.classList.remove('active')
    partsEl.querySelector('[data-part="sprout"]')?.classList.remove('active')
  }
  if (object.userData.v2Fit?.policy === 'keep-hood-hide-sprout') {
    setBasePartVisible(base, 'sprout', false)
    equipmentHidden.add('sprout')
    partsEl.querySelector('[data-part="sprout"]')?.classList.remove('active')
  }
  if (id === 'shoe-sneaker') setBaseFootwearHidden(base, true)
  // 成对迁移后原空壳被隐藏，但子节点已转移到 socket；保留引用用于资源释放。
  const all = []
  function collect(o) { if (o.isMesh) all.push(o); o.children.forEach(collect) }
  collect(object)
  wear.traverse(o => { if (o.isMesh && !all.includes(o)) all.push(o) })
  document.getElementById('detail').innerHTML = `<span class="badge">${id}</span><dl><dt>binding</dt><dd>${id === 'ear-stud' ? 'earringL/R' : id === 'shoe-sneaker' ? 'footL/R' : id === 'glove-ring' ? 'fingerRingL / empty socket under hand bone' : id === 'back-pack' ? 'backpack' : 'hat'}</dd><dt>world</dt><dd>bind pose preserved; screenshot is static</dd></dl>真机与行走动态未验证。`
  base.root.updateMatrixWorld(true); scene.updateMatrixWorld(true); renderer.render(scene, camera)
}
itemsEl.querySelectorAll('button').forEach(b => b.addEventListener('click', () => selectItem(b.dataset.item)))

const VIEWS = {
  head: { target: [0, 3.35, 0], height: 1.85, minWidth: 1.72 },
  bust: { target: [0, 2.45, 0], height: 2.65, minWidth: 2.0 },
  full: { target: [0, 1.95, 0], height: 5.0, minWidth: 2.2 },
  ear: { target: [0, 3.15, 0.48], height: 1.45, minWidth: 1.55 },
  hand: { target: [0.61, 1.38, 0.47], height: 0.52, minWidth: 0.46 },
  foot: { target: [0, 0.35, 0.10], height: 1.15, minWidth: 1.25 },
  pack: { target: [0, 2.30, -0.20], height: 1.85, minWidth: 1.35 },
  buckle: { target: [0.36, 2.06, 0.25], height: 0.52, minWidth: 0.38 },
  'top-detail': { target: [0, 2.34, 0.28], height: 1.12, minWidth: 1.18 },
  'hat-detail': { target: [0, 4.03, 0.08], height: 0.88, minWidth: 1.22 }
}
if (new URLSearchParams(location.search).has('shot')) document.body.classList.add('shot-mode')
let view = 'full', angle = 'front'
function applyCamera() {
  const preset = VIEWS[view], aspect = stage.clientWidth / stage.clientHeight
  const h = Math.max(preset.height, (preset.minWidth || 0) / aspect)
  camera.left = -h * aspect / 2; camera.right = h * aspect / 2; camera.top = h / 2; camera.bottom = -h / 2
  const target = new THREE.Vector3(...preset.target)
  const dir = angle === 'right' ? new THREE.Vector3(-1, .03, 0) : angle === 'side' || angle === 'left' ? new THREE.Vector3(1, .03, 0) : angle === 'back' ? new THREE.Vector3(0, .03, -1) : new THREE.Vector3(0, .03, 1)
  controls.target.copy(target); camera.position.copy(target).addScaledVector(dir, 10); camera.lookAt(target)
  camera.updateProjectionMatrix(); controls.update()
  document.getElementById('view-label').textContent = `${view.toUpperCase()} / ${angle.toUpperCase()}`
}
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { view = b.dataset.view; document.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('active', x === b)); applyCamera() }))
document.querySelectorAll('[data-angle]').forEach(b => b.addEventListener('click', () => { angle = b.dataset.angle; document.querySelectorAll('[data-angle]').forEach(x => x.classList.toggle('active', x === b)); applyCamera() }))
document.getElementById('capture').addEventListener('click', () => { renderer.render(scene, camera); const a = document.createElement('a'); a.download = `xingya-v2-${activeId || 'base'}-${view}-${angle}.png`; a.href = renderer.domElement.toDataURL('image/png'); a.click() })
new ResizeObserver(() => { renderer.setSize(stage.clientWidth, stage.clientHeight); applyCamera() }).observe(stage)
window.__V2__ = {
  ready: true, THREE, base, scene, camera, renderer, controls, selectItem, resetParts, setPart: (p, v) => setBasePartVisible(base, p, v),
  pose: (name) => { poseTest(base, name); renderer.render(scene, camera) },
  setView: (v, a = 'front') => {
    view = v; angle = a
    if (v === 'buckle') {
      const buckle = activeObject?.getObjectByName('v2-strap-adjuster-L')
      if (buckle) {
        buckle.updateWorldMatrix(true, false)
        controls.target.setFromMatrixPosition(buckle.matrixWorld)
        const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(buckle.getWorldQuaternion(new THREE.Quaternion())).normalize()
        const viewDirection = a === 'left'
          ? normal.clone().add(new THREE.Vector3(0.8, 0.12, 0)).normalize()
          : normal.clone().add(new THREE.Vector3(0, 0.12, 0)).normalize()
        camera.position.copy(controls.target).addScaledVector(viewDirection, 2)
        camera.lookAt(controls.target)
        const h = 0.46, aspect = stage.clientWidth / stage.clientHeight
        camera.left = -h * aspect / 2; camera.right = h * aspect / 2; camera.top = h / 2; camera.bottom = -h / 2
        camera.updateProjectionMatrix(); controls.update()
        document.getElementById('view-label').textContent = `BUCKLE / ${a.toUpperCase()}`
        return
      }
    }
    applyCamera()
  },
  capture: () => { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png') },
  stats: () => ({ bones: base.bones.size, sockets: base.sockets.size, triangles: triangleCount, activeId }),
  measure: () => {
    base.root.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(base.root)
    const point = name => (base.sockets.get(name) || base.root.getObjectByName(name))?.getWorldPosition(new THREE.Vector3()).toArray()
    const parts = {}
    for (const name of PARTS) {
      const object = base.root.getObjectByName(name)
      const mesh = base.root.getObjectByName(`skinned-${name}`)
      const sources = [object, mesh].filter(Boolean)
      if (!sources.length) continue
      const boxes = sources.map(source => new THREE.Box3().setFromObject(source))
      const box = boxes[0]
      for (const other of boxes.slice(1)) box.union(other)
      parts[name] = {
        nodeVisible: object?.visible ?? null,
        meshVisible: mesh?.visible ?? null,
        min: box.min.toArray(), max: box.max.toArray()
      }
    }
    return { bounds: { min: bounds.min.toArray(), max: bounds.max.toArray() }, points: Object.fromEntries(['head', 'hat', 'hair', 'sprout', 'face', 'eyeL', 'eyeR', 'mouth', 'earL', 'earR', 'earringL', 'earringR', 'shoulderL', 'handL', 'ringL', 'fingerRingL', 'fingerRingR', 'footL', 'backpack'].map(name => [name, point(name)])), parts }
  }
}
applyCamera(); renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera) }); document.documentElement.dataset.ready = 'true'
