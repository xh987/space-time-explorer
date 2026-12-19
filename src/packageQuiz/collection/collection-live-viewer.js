/**
 * H5-only 单模型 GLB 查看器（旅途收藏详情实验开关）。
 * 由 collection.vue 在 H5 下动态 import；默认关闭，不进入小程序/主包同步路径。
 * 相机与灯光按设计 B01 mapping.policy 统一机位/灯光：
 *   fov 35 / yaw -18° / pitch +11° / 每件独立 target+distance / ACESFilmic 曝光 1.04。
 * 实时 3D 始终复用单个共享查看器；每次打开/切换先释放旧模型，关闭弹层销毁上下文。
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createGLBFetcher } from './collection-glb-cache.js'
import {
  DESIGN_CAMERA, DESIGN_LIGHTING, computeCameraPose, normalizeCamera
} from './collection-camera.mjs'

function round4(value) {
  return Math.round(Number(value) * 10000) / 10000
}

function rectInfo(el) {
  if (!el) return null
  const rect = el.getBoundingClientRect()
  return { x: round4(rect.x), y: round4(rect.y), w: round4(rect.width), h: round4(rect.height) }
}

function debugSnapshot(viewer) {
  if (!viewer) return null
  const canvas = viewer.renderer && viewer.renderer.domElement
  const canvasStyle = canvas ? getComputedStyle(canvas) : null
  const slot = viewer.container
  const pose = computeCameraPose(viewer.cameraSpec, viewer.cameraAspect || 1)
  let ndc = null
  if (viewer.modelBounds && viewer.camera) {
    const { min, max } = viewer.modelBounds
    viewer.camera.updateMatrixWorld()
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (let i = 0; i < 8; i += 1) {
      const corner = new THREE.Vector3(
        i & 1 ? max[0] : min[0],
        i & 2 ? max[1] : min[1],
        i & 4 ? max[2] : min[2]
      ).project(viewer.camera)
      minX = Math.min(minX, corner.x)
      maxX = Math.max(maxX, corner.x)
      minY = Math.min(minY, corner.y)
      maxY = Math.max(maxY, corner.y)
    }
    ndc = {
      minX: round4(minX), maxX: round4(maxX), minY: round4(minY), maxY: round4(maxY),
      width: round4(maxX - minX), height: round4(maxY - minY)
    }
  }
  return {
    failed: Boolean(viewer.failed),
    canvas: canvas ? {
      attrW: canvas.width,
      attrH: canvas.height,
      clientW: canvas.clientWidth,
      clientH: canvas.clientHeight,
      cssWidth: canvasStyle.width,
      cssHeight: canvasStyle.height,
      display: canvasStyle.display,
      rect: rectInfo(canvas)
    } : null,
    slot: slot ? { clientW: slot.clientWidth, clientH: slot.clientHeight, rect: rectInfo(slot) } : null,
    camera: viewer.camera ? {
      fov: round4(viewer.camera.fov),
      aspect: round4(viewer.camera.aspect),
      near: viewer.camera.near,
      far: viewer.camera.far,
      pixelRatio: viewer.renderer ? viewer.renderer.getPixelRatio() : null,
      position: viewer.camera.position.toArray().map(round4),
      target: [...viewer.cameraSpec.target],
      yawDegrees: viewer.cameraSpec.yawDegrees,
      pitchDegrees: viewer.cameraSpec.pitchDegrees,
      rollDegrees: viewer.cameraSpec.rollDegrees,
      specDistance: viewer.cameraSpec.distance,
      poseDistance: round4(pose.distance)
    } : null,
    modelBounds: viewer.modelBounds,
    ndc,
    render: viewer.renderer ? {
      calls: viewer.renderer.info.render.calls,
      triangles: viewer.renderer.info.render.triangles
    } : null,
    models: viewer.root ? viewer.root.children.length : 0,
    canvases: typeof document !== 'undefined' ? document.querySelectorAll('canvas').length : 0
  }
}

function sampleCanvas(viewer) {
  if (!viewer || !viewer.renderer || !viewer.root || !viewer.camera) return null
  viewer.draw()
  const canvas = viewer.renderer.domElement
  const gl = viewer.renderer.getContext()
  const width = canvas.width
  const height = canvas.height
  if (!width || !height) return null
  const pixels = new Uint8Array(width * height * 4)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  let nonEmpty = 0
  let bright = 0
  let luminance = 0
  let minX = width
  let maxX = -1
  let minY = height
  let maxY = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      if (pixels[i + 3] <= 8) continue
      nonEmpty += 1
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
      const lum = 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]
      luminance += lum
      if (lum > 24) bright += 1
    }
  }
  const content = nonEmpty > 0 ? {
    minX: round4(minX / width),
    maxX: round4((maxX + 1) / width),
    minY: round4(minY / height),
    maxY: round4((maxY + 1) / height),
    centerX: round4((minX + maxX + 1) / 2 / width),
    centerY: round4((minY + maxY + 1) / 2 / height),
    widthRatio: round4((maxX - minX + 1) / width),
    heightRatio: round4((maxY - minY + 1) / height),
    touchesEdge: minX <= 1 || maxX >= width - 2 || minY <= 1 || maxY >= height - 2
  } : null
  return {
    width,
    height,
    total: width * height,
    nonEmpty,
    nonEmptyRatio: round4(nonEmpty / (width * height)),
    bright,
    avgLuminance: nonEmpty ? round4(luminance / nonEmpty) : 0,
    content,
    glError: gl.getError()
  }
}

function disposeModel(root) {
  if (!root) return
  const textures = new Set()
  root.traverse((node) => {
    if (!node.isMesh) return
    if (node.geometry) node.geometry.dispose()
    const materials = Array.isArray(node.material) ? node.material : [node.material]
    materials.forEach((material) => {
      if (!material) return
      Object.keys(material).forEach((key) => {
        const value = material[key]
        if (value && value.isTexture) textures.add(value)
      })
      material.dispose()
    })
  })
  textures.forEach((texture) => texture.dispose())
}

export class CollectionLiveViewer {
  constructor(options = {}) {
    this.fetchGLB = options.fetchGLB || createGLBFetcher({
      timeoutMs: options.fetchTimeoutMs || 4000,
      usePersistentCache: options.usePersistentCache !== false
    })
    this.renderer = null
    this.scene = null
    this.camera = null
    this.root = null
    this.lights = []
    this.container = null
    this.resizeObserver = null
    this.requestSeq = 0
    this.abortController = null
    this.failed = false
    this.cameraSpec = normalizeCamera(options.camera)
    this.cameraAspect = 1
    this.modelBounds = null
    this.onFallback = options.onFallback || (() => {})
    this.onLive = options.onLive || (() => {})
    this.onContextLost = options.onContextLost || (() => {})
  }

  ensureRenderer(container) {
    if (this.failed) throw new Error('WebGL previously failed')
    if (this.renderer) {
      this.setContainer(container)
      return
    }
    const canvas = document.createElement('canvas')
    canvas.className = 'collection-object-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    // 动态创建的 canvas 不经过模板编译器（uni-app 会把模板里的 <canvas> 编译成 uni-canvas），
    // 不能依赖只匹配 uni-canvas 的 scoped 选择器；在宿主侧直接约束为铺满槽位，
    // 否则 DPR>1 时按绘图缓冲尺寸（逻辑宽 × pixelRatio）作为 CSS 尺寸撑出槽位。
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.pointerEvents = 'none'
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: false,
        powerPreference: 'low-power'
      })
    } catch (error) {
      canvas.remove()
      this.failed = true
      throw error
    }
    this.renderer = renderer
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = DESIGN_LIGHTING.exposure
    renderer.shadowMap.enabled = false

    this.scene = new THREE.Scene()
    const pose = computeCameraPose(this.cameraSpec, 1)
    this.camera = new THREE.PerspectiveCamera(pose.fov, 1, pose.near, pose.far)
    this.applyCameraPose(1)
    const hemi = new THREE.HemisphereLight(
      DESIGN_LIGHTING.hemisphere.sky,
      DESIGN_LIGHTING.hemisphere.ground,
      DESIGN_LIGHTING.hemisphere.intensity
    )
    const key = new THREE.DirectionalLight(DESIGN_LIGHTING.key.color, DESIGN_LIGHTING.key.intensity)
    key.position.fromArray(DESIGN_LIGHTING.key.position)
    const fill = new THREE.DirectionalLight(DESIGN_LIGHTING.fill.color, DESIGN_LIGHTING.fill.intensity)
    fill.position.fromArray(DESIGN_LIGHTING.fill.position)
    const rim = new THREE.DirectionalLight(DESIGN_LIGHTING.rim.color, DESIGN_LIGHTING.rim.intensity)
    rim.position.fromArray(DESIGN_LIGHTING.rim.position)
    this.lights = [hemi, key, fill, rim]
    this.scene.add(hemi, key, fill, rim)
    this.root = new THREE.Group()
    this.scene.add(this.root)

    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault()
      this.failed = true
      this.hideCanvas()
      this.onContextLost()
    }, false)

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize())
    }
    this.setContainer(container)
  }

  setCamera(camera) {
    this.cameraSpec = normalizeCamera(camera || DESIGN_CAMERA)
    if (this.camera) this.applyCameraPose(this.cameraAspect || 1)
  }

  applyCameraPose(aspect) {
    if (!this.camera) return
    const pose = computeCameraPose(this.cameraSpec, aspect)
    this.camera.fov = pose.fov
    this.camera.near = pose.near
    this.camera.far = pose.far
    this.camera.aspect = pose.aspect
    this.camera.position.fromArray(pose.position)
    const target = new THREE.Vector3().fromArray(pose.target)
    this.camera.lookAt(target)
    this.camera.updateProjectionMatrix()
  }

  setContainer(container) {
    if (!container) return
    this.container = container
    if (this.renderer) {
      container.appendChild(this.renderer.domElement)
      this.renderer.domElement.hidden = false
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect()
      this.resizeObserver.observe(container)
    }
    this.resize()
  }

  resize() {
    if (!this.renderer || !this.container || this.failed) return
    const width = Math.max(1, Math.round(this.container.clientWidth || 280))
    const height = Math.max(1, Math.round(this.container.clientHeight || 280))
    this.cameraAspect = width / height
    this.applyCameraPose(this.cameraAspect)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(width, height, false)
    this.draw()
  }

  draw() {
    if (!this.renderer || !this.root || this.failed) return
    this.renderer.render(this.scene, this.camera)
  }

  hideCanvas() {
    if (this.renderer && this.renderer.domElement) this.renderer.domElement.hidden = true
  }

  clearModel() {
    if (!this.root) return
    while (this.root.children.length) {
      const child = this.root.children[0]
      this.root.remove(child)
      disposeModel(child)
    }
    this.modelBounds = null
    this.hideCanvas()
  }

  close() {
    this.requestSeq++
    if (this.abortController) {
      this.abortController.abort()
      this.abortController = null
    }
    this.clearModel()
    if (this.resizeObserver) this.resizeObserver.disconnect()
    if (this.renderer && this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement)
    }
    this.container = null
  }

  parseGLB(buffer) {
    return new Promise((resolve, reject) => {
      const loader = new GLTFLoader()
      loader.parse(buffer, '', (gltf) => resolve(gltf.scene), reject)
    })
  }

  async open(options) {
    const { url, container, model = '', timeoutMs = 4000, camera = null } = options
    if (!url || !container || model === 'locked') return false
    const requestId = ++this.requestSeq
    if (this.abortController) this.abortController.abort()
    this.abortController = typeof AbortController !== 'undefined' ? new AbortController() : null
    const controller = this.abortController
    let timeoutId = null
    let timedOut = false
    try {
      this.setCamera(camera)
      this.ensureRenderer(container)
      this.clearModel()
      this.setContainer(container)
      const timeout = new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
          timedOut = true
          reject(new Error('GLB display timeout'))
        }, timeoutMs)
      })
      const loaded = (async () => {
        const buffer = await this.fetchGLB(url, { signal: controller && controller.signal })
        return this.parseGLB(buffer)
      })()
      loaded.then((lateScene) => {
        if (requestId !== this.requestSeq || timedOut) disposeModel(lateScene)
      }, () => {})
      const scene = await Promise.race([loaded, timeout])
      if (requestId !== this.requestSeq || timedOut) {
        disposeModel(scene)
        return false
      }
      clearTimeout(timeoutId)
      this.root.add(scene)
      const box = new THREE.Box3().setFromObject(scene)
      if (!box.isEmpty()) {
        const size = new THREE.Vector3()
        const center = new THREE.Vector3()
        box.getSize(size)
        box.getCenter(center)
        this.modelBounds = {
          min: box.min.toArray().map(round4),
          max: box.max.toArray().map(round4),
          size: size.toArray().map(round4),
          center: center.toArray().map(round4)
        }
      } else {
        this.modelBounds = null
      }
      this.resize()
      this.renderer.domElement.hidden = false
      this.draw()
      this.onLive(model)
      return true
    } catch (error) {
      clearTimeout(timeoutId)
      if (requestId === this.requestSeq) {
        this.requestSeq++
        this.clearModel()
        this.onFallback(timedOut ? 'timeout' : (error && error.message) || 'load-error')
      }
      return false
    } finally {
      clearTimeout(timeoutId)
      if (requestId === this.requestSeq) this.abortController = null
    }
  }

  destroy() {
    this.close()
    if (this.resizeObserver) {
      this.resizeObserver.disconnect()
      this.resizeObserver = null
    }
    if (this.renderer) {
      this.renderer.dispose()
      try { this.renderer.forceContextLoss() } catch (error) { /* noop */ }
      this.renderer = null
    }
    this.scene = null
    this.camera = null
    this.lights = []
    this.failed = false
    this.cameraSpec = normalizeCamera(null)
    this.cameraAspect = 1
    this.modelBounds = null
  }
}

let sharedViewer = null

function installDebugHooks() {
  if (typeof window === 'undefined') return
  window.__collection3dDebug = () => debugSnapshot(sharedViewer)
  window.__collection3dSample = () => sampleCanvas(sharedViewer)
}

export function getSharedCollectionViewer(options) {
  if (!sharedViewer || sharedViewer.failed) {
    if (sharedViewer && sharedViewer.failed) sharedViewer.destroy()
    sharedViewer = new CollectionLiveViewer(options)
  }
  installDebugHooks()
  return sharedViewer
}

export function destroySharedCollectionViewer() {
  if (sharedViewer) {
    sharedViewer.destroy()
    sharedViewer = null
  }
  installDebugHooks()
}
