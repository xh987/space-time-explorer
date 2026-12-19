/**
 * H5-only single-model GLB viewer, Three.js r128 global build.
 * No OrbitControls, no pointer following, no continuous RAF.
 *
 * Required browser globals before use: THREE, THREE.GLTFLoader.
 * Mini Program/App: do not import as a cross-platform solution; ship images or
 * add and device-test the official platform canvas adapter first.
 */

import { createGLBFetcher } from './glb-cache.mjs'

const CAMERA = Object.freeze({
  fov: 32,
  near: 0.1,
  far: 50,
  distance: 6.7,
  pitchDegrees: 8,
  yawDegrees: -28
})

const LIGHTS = Object.freeze({
  unlocked: [
    { color: 0xfff8e9, ground: 0x665d4f, intensity: 0.48 },
    { color: 0xfff0d2, intensity: 1.38, position: [-3.5, 4.5, 5.5] },
    { color: 0xdde9ff, intensity: 0.20, position: [4, 1.2, 3.5] },
    { color: 0xffffff, intensity: 0.34, position: [2.5, 3, -4] }
  ],
  locked: [
    { intensity: 0.24 },
    { intensity: 0.62 },
    { intensity: 0.10 },
    { intensity: 0.16 }
  ]
})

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

export class H5ObjectViewer {
  constructor(options = {}) {
    this.THREE = options.THREE || (typeof window !== 'undefined' ? window.THREE : null)
    if (!this.THREE || !this.THREE.GLTFLoader) {
      throw new Error('THREE r128 + GLTFLoader global required')
    }
    this.fetchGLB = options.fetchGLB || createGLBFetcher({
      timeoutMs: options.fetchTimeoutMs || 4000,
      usePersistentCache: options.usePersistentCache !== false
    })
    this.renderer = null
    this.scene = null
    this.camera = null
    this.root = null
    this.current = null
    this.container = null
    this.resizeObserver = null
    this.requestSeq = 0
    this.abortController = null
    this.failed = false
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
    const T = this.THREE
    const canvas = document.createElement('canvas')
    canvas.className = 'collection-object-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    let renderer
    try {
      renderer = new T.WebGLRenderer({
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
    renderer.outputEncoding = T.sRGBEncoding
    renderer.toneMapping = T.LinearToneMapping
    renderer.toneMappingExposure = 1
    renderer.shadowMap.enabled = false

    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far)
    this.updateCamera()
    this.lights = []
    const hemi = new T.HemisphereLight(0xfff8e9, 0x665d4f, 0.48)
    const key = new T.DirectionalLight(0xfff0d2, 1.38)
    key.position.set(-3.5, 4.5, 5.5)
    const fill = new T.DirectionalLight(0xdde9ff, 0.20)
    fill.position.set(4, 1.2, 3.5)
    const rim = new T.DirectionalLight(0xffffff, 0.34)
    rim.position.set(2.5, 3, -4)
    this.lights = [hemi, key, fill, rim]
    this.scene.add(hemi, key, fill, rim)
    this.root = new T.Group()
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

  updateCamera() {
    const T = this.THREE
    const pitch = T.MathUtils.degToRad(CAMERA.pitchDegrees)
    const yaw = T.MathUtils.degToRad(CAMERA.yawDegrees)
    const r = CAMERA.distance
    this.camera.position.set(
      -Math.sin(yaw) * Math.cos(pitch) * r,
      Math.sin(pitch) * r,
      Math.cos(yaw) * Math.cos(pitch) * r
    )
    this.camera.lookAt(0, 0, 0)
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

  applyLightPreset(locked) {
    const values = LIGHTS[locked ? 'locked' : 'unlocked']
    this.lights.forEach((light, index) => {
      light.intensity = values[index].intensity
    })
    this.renderer.toneMappingExposure = locked ? 0.66 : 1
  }

  resize() {
    if (!this.renderer || !this.container || this.failed) return
    const width = Math.max(1, Math.round(this.container.clientWidth || 280))
    const height = Math.max(1, Math.round(this.container.clientHeight || 280))
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.draw()
  }

  draw() {
    if (!this.renderer || !this.current || this.failed) return
    this.renderer.render(this.scene, this.camera)
  }

  hideCanvas() {
    if (this.renderer && this.renderer.domElement) {
      this.renderer.domElement.hidden = true
    }
  }

  clearModel() {
    if (!this.root) return
    while (this.root.children.length) {
      const child = this.root.children[0]
      this.root.remove(child)
      disposeModel(child)
    }
    this.current = null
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

  async parseGLB(buffer) {
    return new Promise((resolve, reject) => {
      const loader = new this.THREE.GLTFLoader()
      loader.parse(buffer, '', (gltf) => resolve(gltf.scene), reject)
    })
  }

  /**
   * @returns {Promise<boolean>} true only when the live model is visible.
   * Any failure/timeout/race returns false after keeping the static image.
   */
  async open(options) {
    const { url, container, model = '', timeoutMs = 4000 } = options
    if (!url || !container || model === 'locked') return false
    const requestId = ++this.requestSeq
    if (this.abortController) this.abortController.abort()
    this.abortController = typeof AbortController !== 'undefined' ? new AbortController() : null
    const controller = this.abortController
    let timeoutId = null
    let timedOut = false

    try {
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
      // Abort cannot cancel GLTFLoader's synchronous parse. If a timeout/close
      // wins the race, requestSeq changes; dispose when parsing eventually ends.
      loaded.then((lateScene) => {
        if (requestId !== this.requestSeq || timedOut) disposeModel(lateScene)
      }, () => {})
      const scene = await Promise.race([loaded, timeout])
      if (requestId !== this.requestSeq || timedOut) return false
      clearTimeout(timeoutId)
      this.current = scene
      this.root.add(scene)
      this.applyLightPreset(false)
      this.resize()
      this.renderer.domElement.hidden = false
      this.draw()
      this.onLive(model)
      return true
    } catch (error) {
      clearTimeout(timeoutId)
      if (requestId === this.requestSeq) {
        this.requestSeq++ // invalidate a late parse result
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
  }
}

let sharedViewer = null

export function getSharedObjectViewer(options) {
  if (!sharedViewer || sharedViewer.failed) {
    if (sharedViewer && sharedViewer.failed) sharedViewer.destroy()
    sharedViewer = new H5ObjectViewer(options)
  }
  return sharedViewer
}

export function destroySharedObjectViewer() {
  if (sharedViewer) sharedViewer.destroy()
  sharedViewer = null
}
