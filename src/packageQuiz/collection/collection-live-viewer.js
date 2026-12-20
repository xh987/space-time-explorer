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
  DESIGN_CAMERA, DESIGN_LIGHTING, DESIGN_SHADOW, computeCameraPose, normalizeCamera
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
    shadow: viewer.shadowInfo ? {
      enabled: Boolean(viewer.renderer && viewer.renderer.shadowMap.enabled),
      type: viewer.renderer ? viewer.renderer.shadowMap.type : null,
      opacity: viewer.shadowInfo.opacity,
      color: viewer.shadowInfo.color,
      mapSize: viewer.shadowInfo.mapSize,
      radius: viewer.shadowInfo.radius,
      groundY: viewer.shadowInfo.groundY,
      groundVisible: Boolean(viewer.shadowGround && viewer.shadowGround.visible),
      casters: viewer.shadowInfo.casters,
      halfExtent: viewer.shadowInfo.halfExtent,
      lightPosition: viewer.keyLight ? viewer.keyLight.position.toArray().map(round4) : null,
      lightTarget: viewer.keyLight ? viewer.keyLight.target.position.toArray().map(round4) : null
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
  let modelMinX = width
  let modelMaxX = -1
  let modelMinY = height
  let modelMaxY = -1
  let shadowPixels = 0
  let shadowLowerRight = 0
  let shadowAlphaSum = 0
  let shadowAlphaMax = 0
  let shadowMinX = width
  let shadowMaxX = -1
  let shadowMinY = height
  let shadowMaxY = -1
  for (let row = 0; row < height; row += 1) {
    const y = height - 1 - row
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      const alpha = pixels[i + 3]
      if (alpha <= 8) continue
      nonEmpty += 1
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (row < minY) minY = row
      if (row > maxY) maxY = row
      const lum = 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]
      luminance += lum
      if (lum > 24) bright += 1
      // 地面投影（ShadowMaterial）是固定暖褐色的预乘半透明像素：R/G/B 与 alpha 比例恒定，
      // 据此把投影与不透明模型、偏冷半透明玻璃区分开，统计投影像素与包围盒。
      const r = pixels[i]
      const g = pixels[i + 1]
      const b = pixels[i + 2]
      const isShadow = alpha > 12 && alpha < 140 &&
        r >= g && g >= b &&
        r >= alpha * 0.12 && r <= alpha * 0.22 &&
        g >= alpha * 0.085 && g <= alpha * 0.15 &&
        b >= alpha * 0.04 && b <= alpha * 0.1
      if (isShadow) {
        shadowPixels += 1
        if (x * 2 > width && row * 2 > height) shadowLowerRight += 1
        shadowAlphaSum += alpha
        if (alpha > shadowAlphaMax) shadowAlphaMax = alpha
        if (x < shadowMinX) shadowMinX = x
        if (x > shadowMaxX) shadowMaxX = x
        if (row < shadowMinY) shadowMinY = row
        if (row > shadowMaxY) shadowMaxY = row
      } else if (alpha > 25) {
        if (x < modelMinX) modelMinX = x
        if (x > modelMaxX) modelMaxX = x
        if (row < modelMinY) modelMinY = row
        if (row > modelMaxY) modelMaxY = row
      }
    }
  }
  const bboxOf = (a, b, c, d) => (a <= b ? {
    minX: round4(a / width),
    maxX: round4((b + 1) / width),
    minY: round4(c / height),
    maxY: round4((d + 1) / height),
    centerX: round4((a + b + 1) / 2 / width),
    centerY: round4((c + d + 1) / 2 / height),
    widthRatio: round4((b - a + 1) / width),
    heightRatio: round4((d - c + 1) / height),
    touchesEdge: a <= 1 || b >= width - 2 || c <= 1 || d >= height - 2
  } : null)
  const content = nonEmpty > 0 ? bboxOf(minX, maxX, minY, maxY) : null
  const model = modelMinX <= modelMaxX ? bboxOf(modelMinX, modelMaxX, modelMinY, modelMaxY) : null
  const shadow = shadowPixels > 0 ? {
    pixels: shadowPixels,
    ratio: round4(shadowPixels / (width * height)),
    lowerRightRatio: round4(shadowLowerRight / shadowPixels),
    alphaAvg: round4(shadowAlphaSum / shadowPixels),
    alphaMax: shadowAlphaMax,
    ...bboxOf(shadowMinX, shadowMaxX, shadowMinY, shadowMaxY)
  } : { pixels: 0, ratio: 0, alphaAvg: 0, alphaMax: 0, minX: null, maxX: null, minY: null, maxY: null, centerX: null, centerY: null, touchesEdge: false }
  return {
    width,
    height,
    total: width * height,
    nonEmpty,
    nonEmptyRatio: round4(nonEmpty / (width * height)),
    bright,
    avgLuminance: nonEmpty ? round4(luminance / nonEmpty) : 0,
    content,
    model,
    shadow,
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
      timeoutMs: options.fetchTimeoutMs || 18000,
      usePersistentCache: options.usePersistentCache !== false
    })
    this.renderer = null
    this.scene = null
    this.camera = null
    this.root = null
    this.lights = []
    this.keyLight = null
    this.shadowGround = null
    this.shadowInfo = null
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
    renderer.shadowMap.enabled = DESIGN_SHADOW.enabled
    renderer.shadowMap.type = THREE.PCFShadowMap
    // 只在模型载入/切换时更新一次阴影贴图，后续 resize/draw 不重复渲染阴影通道
    renderer.shadowMap.autoUpdate = false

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
    if (DESIGN_SHADOW.enabled) {
      key.castShadow = true
      key.shadow.mapSize.set(DESIGN_SHADOW.mapSize, DESIGN_SHADOW.mapSize)
      key.shadow.radius = DESIGN_SHADOW.radius
      key.shadow.bias = DESIGN_SHADOW.bias
      key.shadow.normalBias = 0
    }
    this.keyLight = key
    const fill = new THREE.DirectionalLight(DESIGN_LIGHTING.fill.color, DESIGN_LIGHTING.fill.intensity)
    fill.position.fromArray(DESIGN_LIGHTING.fill.position)
    const rim = new THREE.DirectionalLight(DESIGN_LIGHTING.rim.color, DESIGN_LIGHTING.rim.intensity)
    rim.position.fromArray(DESIGN_LIGHTING.rim.position)
    this.lights = [hemi, key, fill, rim]
    this.scene.add(hemi, key, key.target, fill, rim)
    if (DESIGN_SHADOW.enabled) {
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.ShadowMaterial({
          color: DESIGN_SHADOW.color,
          opacity: DESIGN_SHADOW.opacity,
          transparent: true,
          depthWrite: false
        })
      )
      ground.rotation.x = -Math.PI / 2
      ground.receiveShadow = true
      ground.visible = false
      ground.renderOrder = -1
      this.shadowGround = ground
      this.scene.add(ground)
    }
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
    this.bindGestures(container)
  }

  /**
   * K05：详情舞台支持单指旋转、双指缩放（以及桌面滚轮缩放）。
   * 只改 root 的旋转/缩放，不参与相机拟合与阴影计算，避免影响既有 3D 验收指标。
   */
  bindGestures(container) {
    if (!container || typeof window === 'undefined' || this._gestureCleanup) return
    const pointers = new Map()
    const state = { lastX: 0, lastY: 0, pinch: 0, baseScale: 1 }
    const onDown = (event) => {
      if (!this.root || !this.renderer || this.failed) return
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (pointers.size === 1) {
        state.lastX = event.clientX
        state.lastY = event.clientY
      } else if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values())
        state.pinch = Math.hypot(a.x - b.x, a.y - b.y) || 1
        state.baseScale = this.root.scale.x || 1
      }
      try { container.setPointerCapture(event.pointerId) } catch (error) { /* noop */ }
    }
    const onMove = (event) => {
      if (!this.root || !this.renderer || this.failed || !pointers.has(event.pointerId)) return
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (pointers.size === 1) {
        const dx = event.clientX - state.lastX
        const dy = event.clientY - state.lastY
        state.lastX = event.clientX
        state.lastY = event.clientY
        if (!dx && !dy) return
        this.root.rotation.y += dx * 0.012
        this.root.rotation.x = Math.max(-0.7, Math.min(0.7, this.root.rotation.x + dy * 0.008))
        this.draw()
      } else if (pointers.size === 2 && state.pinch > 0) {
        const [a, b] = Array.from(pointers.values())
        const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1
        this.root.scale.setScalar(Math.max(0.75, Math.min(1.6, state.baseScale * distance / state.pinch)))
        this.draw()
      }
    }
    const onUp = (event) => {
      pointers.delete(event.pointerId)
      if (pointers.size === 1) {
        const only = Array.from(pointers.values())[0]
        state.lastX = only.x
        state.lastY = only.y
      }
      if (pointers.size < 2) state.pinch = 0
    }
    const onWheel = (event) => {
      if (!this.root || !this.renderer || this.failed) return
      event.preventDefault()
      const next = (this.root.scale.x || 1) * (event.deltaY > 0 ? 0.92 : 1.08)
      this.root.scale.setScalar(Math.max(0.75, Math.min(1.6, next)))
      this.draw()
    }
    container.addEventListener('pointerdown', onDown)
    container.addEventListener('pointermove', onMove)
    container.addEventListener('pointerup', onUp)
    container.addEventListener('pointercancel', onUp)
    container.addEventListener('wheel', onWheel, { passive: false })
    container.__collectionLiveBound = true
    this._gestureCleanup = () => {
      container.removeEventListener('pointerdown', onDown)
      container.removeEventListener('pointermove', onMove)
      container.removeEventListener('pointerup', onUp)
      container.removeEventListener('pointercancel', onUp)
      container.removeEventListener('wheel', onWheel)
      container.__collectionLiveBound = false
      this._gestureCleanup = null
    }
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
    const rect = this.container.getBoundingClientRect ? this.container.getBoundingClientRect() : null
    const width = Math.max(1, Math.round((rect && rect.width) || this.container.clientWidth || 280))
    const height = Math.max(1, Math.round((rect && rect.height) || this.container.clientHeight || 280))
    this.cameraAspect = width / height
    this.applyCameraPose(this.cameraAspect)
    // K05：缓冲 = 实际舞台 CSS 尺寸 × DPR（上限 3），DPR2/3 不再固定按 2 倍或 344×376 渲染
    const ratio = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3)
    this.renderer.setPixelRatio(ratio)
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
    this.root.rotation.set(0, 0, 0)
    this.root.scale.setScalar(1)
    this.modelBounds = null
    this.shadowInfo = null
    if (this.shadowGround) this.shadowGround.visible = false
    if (this.container) this.container.style.touchAction = ''
    this.hideCanvas()
  }

  /**
   * 模型载入后按包围盒摆放地面并拟合主光阴影相机：
   * 主光方向沿用 DESIGN_LIGHTING.key 相对模型中心的偏移，地面只显示投影（ShadowMaterial）。
   */
  setupShadow(scene, box) {
    if (!DESIGN_SHADOW.enabled || !this.shadowGround || !this.keyLight || !box || box.isEmpty()) return
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    const sphere = new THREE.Sphere()
    box.getSize(size)
    box.getCenter(center)
    box.getBoundingSphere(sphere)
    const maxDim = Math.max(size.x, size.y, size.z) || 1
    const radius = Math.max(sphere.radius || maxDim * 0.5, 0.1)
    const groundY = box.min.y - maxDim * DESIGN_SHADOW.groundOffsetScale
    const span = maxDim * DESIGN_SHADOW.groundSpanScale
    this.shadowGround.position.set(center.x, groundY, center.z)
    this.shadowGround.scale.set(span, span, 1)
    this.shadowGround.visible = true
    this.shadowGround.material.opacity = DESIGN_SHADOW.opacity
    this.shadowGround.material.color.setHex(DESIGN_SHADOW.color)

    const keyOffset = new THREE.Vector3().fromArray(DESIGN_LIGHTING.key.position)
    const offsetLength = keyOffset.length()
    const key = this.keyLight
    key.target.position.copy(center)
    key.target.updateMatrixWorld()
    key.position.copy(center).add(keyOffset)
    const halfExtent = radius * DESIGN_SHADOW.boundsScale
    const cam = key.shadow.camera
    cam.left = -halfExtent
    cam.right = halfExtent
    cam.top = halfExtent
    cam.bottom = -halfExtent
    cam.near = Math.max(0.1, offsetLength - radius * 3)
    cam.far = offsetLength + radius * DESIGN_SHADOW.farScale
    cam.updateProjectionMatrix()

    let casters = 0
    scene.traverse((node) => {
      if (!node.isMesh) return
      node.castShadow = true
      casters += 1
    })
    if (this.renderer) this.renderer.shadowMap.needsUpdate = true
    this.shadowInfo = {
      opacity: DESIGN_SHADOW.opacity,
      color: `#${DESIGN_SHADOW.color.toString(16).padStart(6, '0')}`,
      mapSize: DESIGN_SHADOW.mapSize,
      radius: DESIGN_SHADOW.radius,
      groundY: round4(groundY),
      casters,
      halfExtent: round4(halfExtent)
    }
  }

  close() {
    this.requestSeq++
    if (this.abortController) {
      this.abortController.abort()
      this.abortController = null
    }
    this.clearModel()
    if (this._gestureCleanup) this._gestureCleanup()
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
    const { url, container, model = '', timeoutMs = 18000, camera = null } = options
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
        this.setupShadow(scene, box)
      } else {
        this.modelBounds = null
        this.shadowInfo = null
        if (this.shadowGround) this.shadowGround.visible = false
      }
      this.resize()
      this.renderer.domElement.hidden = false
      // 模型就绪后舞台允许拖拽旋转/双指缩放
      if (this.container) this.container.style.touchAction = 'none'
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
    if (this.shadowGround) {
      if (this.shadowGround.geometry) this.shadowGround.geometry.dispose()
      if (this.shadowGround.material) this.shadowGround.material.dispose()
      if (this.scene) this.scene.remove(this.shadowGround)
      this.shadowGround = null
    }
    if (this.renderer) {
      this.renderer.dispose()
      try { this.renderer.forceContextLoss() } catch (error) { /* noop */ }
      this.renderer = null
    }
    this.scene = null
    this.camera = null
    this.lights = []
    this.keyLight = null
    this.shadowInfo = null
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
