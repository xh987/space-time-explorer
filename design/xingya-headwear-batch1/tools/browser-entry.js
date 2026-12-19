import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createHeadwear, createReferenceHead, exportGlb } from './scene-source.mjs'

function setSuppressed(root, id) {
  const hide = new Set(['Sprout'])
  if (id === 'helm-diver') ['Hair', 'Glasses', 'EarAccessories'].forEach((name) => hide.add(name))
  root.traverse((obj) => {
    if (hide.has(obj.name)) obj.visible = false
  })
}

function makeCamera(aspect, height, target, direction) {
  const camera = new THREE.OrthographicCamera(-height * aspect / 2, height * aspect / 2, height / 2, -height / 2, 0.01, 100)
  camera.position.copy(target).add(direction.clone().normalize().multiplyScalar(12))
  camera.lookAt(target)
  camera.updateProjectionMatrix()
  return camera
}

function fitCamera(camera, box, direction, padding = 1.14) {
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const height = Math.max(size.y, size.x) * padding
  camera.left = -height / 2
  camera.right = height / 2
  camera.top = height / 2
  camera.bottom = -height / 2
  camera.near = 0.01
  camera.far = 100
  camera.position.copy(center).add(direction.clone().normalize().multiplyScalar(12))
  camera.lookAt(center)
  camera.updateProjectionMatrix()
  return { center: center.toArray(), orthoHeight: height }
}

function disposeScene(scene, renderer) {
  scene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose()
  })
  renderer.dispose()
}

async function render(options) {
  const { id, mode = 'head', view = 'front', outputSize = 720, state = 'worn' } = options
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(outputSize, outputSize)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.setClearColor(0x000000, 0)

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xfff8e9, 0x718096, 2.5))
  const key = new THREE.DirectionalLight(0xffffff, 3.0)
  key.position.set(-4, 7, 8)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xb9ddff, 1.35)
  fill.position.set(5, 2, 5)
  scene.add(fill)
  const rim = new THREE.DirectionalLight(0xffdfaa, 1.6)
  rim.position.set(2, 4, -6)
  scene.add(rim)

  const root = new THREE.Group()
  const item = createHeadwear(id)
  const head = createReferenceHead()
  root.add(item, head)
  scene.add(root)

  const direction = view === 'side'
    ? new THREE.Vector3(1, 0.035, 0)
    : view === 'three-quarter'
      ? new THREE.Vector3(1, 0.09, 1)
      : new THREE.Vector3(0, 0.035, 1)

  let camera
  let fit = null
  if (mode === 'product') {
    head.visible = false
    item.traverse((obj) => {
      if (obj.name.startsWith('ANCHOR_') || obj.name === 'ATTACH_Head') obj.visible = false
    })
    root.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(item)
    camera = makeCamera(1, 4, new THREE.Vector3(), direction)
    fit = fitCamera(camera, box, direction, 1.20)
  } else if (mode === 'contract') {
    // Maps HeadCenter y=0 to the measured 2D point (266,300) at 512×768,
    // with 109 canvas pixels per reference unit. Square canvas is 512×512.
    head.visible = false
    item.traverse((obj) => {
      if (obj.name.startsWith('ANCHOR_') || obj.name === 'ATTACH_Head') obj.visible = false
    })
    camera = makeCamera(1, 512 / 109, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1))
  } else {
    if (state === 'before' || state === 'removed') item.visible = false
    if (state === 'removed') {
      const sprout = head.getObjectByName('Sprout')
      if (sprout) sprout.visible = true
    }
    if (state === 'before') {
      const sprout = head.getObjectByName('Sprout')
      if (sprout) sprout.visible = true
    }
    if (state === 'worn') setSuppressed(root, id)
    // Same scale and target for every item: tall hats do not shrink the face.
    camera = makeCamera(1, 4.55, new THREE.Vector3(0, 0.48, 0), direction)
  }

  renderer.render(scene, camera)
  const data = renderer.domElement.toDataURL('image/png')
  disposeScene(scene, renderer)
  return { data, fit }
}

window.XingyaRender = render

window.XingyaExport = async function exportOne(id) {
  const result = await exportGlb(id)
  const loader = new GLTFLoader()
  const buffer = Uint8Array.from(atob(result.base64), (c) => c.charCodeAt(0)).buffer
  const gltf = await loader.parseAsync(buffer, '')
  let meshes = 0
  let vertices = 0
  let nodes = 0
  gltf.scene.traverse((obj) => {
    nodes += 1
    if (obj.isMesh) {
      meshes += 1
      const p = obj.geometry.getAttribute('position')
      if (p) vertices += p.count
    }
  })
  return { ...result, reload: { ok: true, meshes, vertices, nodes } }
}
