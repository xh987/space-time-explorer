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
  }
}

let sharedViewer = null

export function getSharedCollectionViewer(options) {
  if (!sharedViewer || sharedViewer.failed) {
    if (sharedViewer && sharedViewer.failed) sharedViewer.destroy()
    sharedViewer = new CollectionLiveViewer(options)
  }
  return sharedViewer
}

export function destroySharedCollectionViewer() {
  if (sharedViewer) {
    sharedViewer.destroy()
    sharedViewer = null
  }
}
