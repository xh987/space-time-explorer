/**
 * 星芽 3D 场景（由原型 src/v3/scene.ts 转译）。
 * 资源路径改为 uni-app 的 static 目录，并用 document.baseURI 解析，
 * 以同时适配 H5 dev / H5 构建产物 / Capacitor 的 https://localhost 容器。
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { recolorXingyaImageData } from './appearance.js'
import { buildStarSproutAccessories, normalizeAvatar } from './model-character.js'
import { DEFAULT_XINGYA_OPTIONS, VIEW_FRAMING, cameraDirection, resolveViewHeight } from './state.js'
import { WearableRig, outfitColor } from './wearables.js'
import { ITEM_MAP } from './catalog.js'
import { currentBaseVersion } from './base-select.js'
import { loadBaseV2 } from './base-v2.js'
import { V2Wardrobe } from './v2-mount.js'

const GLB_PATH = 'static/xingya-base.glb'
const GLB_V2_PATH = 'static/xingya-base-v2.glb'
const MASK_PATH = 'static/xingya-mask.png'

// dispose 自测用：window.__xingya3d 暴露场景生命周期、基础模型版本与网格计数，便于 DevTools 核对无残留。
export const xingyaDebug = {
  created: 0, disposed: 0, active: 0, meshes: 0, look: null, view: 'full', instances: new Set(),
  base: { requested: 'v1', active: 'v1', fallback: false, error: null, sockets: 0 }
}
if (typeof window !== 'undefined') window.__xingya3d = xingyaDebug

function assetUrl(path) {
  try {
    return new URL(path, document.baseURI).href
  } catch (error) {
    return path
  }
}

function countMeshes(root) {
  let count = 0
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) count += 1
  })
  return count
}

export class XingyaScene {
  constructor(container, options = {}, settings = {}) {
    this.container = container
    this.settings = settings
    this.wardrobeMode = settings.wardrobe ?? false
    this.options = { ...DEFAULT_XINGYA_OPTIONS, ...options }
    this.scene = new THREE.Scene()
    this.atmosphere = new THREE.Group()
    this.stageObjects = new THREE.Group()
    this.loader = new GLTFLoader()
    this.uvMask = null
    this.accessories = null
    this.wearables = new WearableRig()
    this.look = null
    this.avatar = null
    this.outfitTextures = {}
    this.originalTextureData = null
    this.sourceFlipY = false
    this.appliedTopId = undefined
    this.frame = 0
    this.elapsed = 0
    this.lastFrameTime = performance.now()
    this.disposed = false
    // 默认 v1；只有 ?xingyaBase=v2、本地开关或显式 options.baseVersion 才请求 v2。
    this.base = { requested: currentBaseVersion(this.options), active: 'v1', fallback: false, error: null, sockets: 0 }
    xingyaDebug.base = this.base
    this.baseV2 = null

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.08
    this.renderer.setClearColor(0x000000, 0)
    const canvas = this.renderer.domElement
    canvas.setAttribute('aria-label', '可拖动旋转的 3D 星芽，使用下方按钮切换表情、服装和取景')
    canvas.setAttribute('role', 'img')
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    container.append(canvas)

    this.camera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 60)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.075
    this.controls.enablePan = false
    this.controls.minPolarAngle = 0.92
    this.controls.maxPolarAngle = 1.47
    this.controls.minZoom = 0.72
    this.controls.maxZoom = 2.35
    this.controls.rotateSpeed = 0.58
    this.controls.zoomSpeed = 0.7
    this.controls.autoRotateSpeed = 0.8

    this.addLightsAndStage()
    this.addAtmosphere()
    this.applyOptions(this.options, true)
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
    this.animate()
    xingyaDebug.created += 1
    xingyaDebug.active += 1
    xingyaDebug.instances.add(this)
    void this.loadAvatar()
  }

  addLightsAndStage() {
    const hemisphere = new THREE.HemisphereLight(0xf4fff4, 0xa88f80, 2.2)
    this.scene.add(hemisphere)
    const key = new THREE.DirectionalLight(0xfff0dc, 3.0)
    key.position.set(-3.5, 9, 7)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.left = -3.5
    key.shadow.camera.right = 3.5
    key.shadow.camera.top = 5.5
    key.shadow.camera.bottom = -1.5
    key.shadow.camera.near = 0.5
    key.shadow.camera.far = 20
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 0.02
    key.target.position.set(0, 1.8, 0)
    this.scene.add(key, key.target)
    const fill = new THREE.DirectionalLight(0xc6e5ff, 1.0)
    fill.position.set(5, 4, 5)
    this.scene.add(fill)
    const rim = new THREE.DirectionalLight(0xe4ffdc, 1.2)
    rim.position.set(1, 5, -6)
    this.scene.add(rim)

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.25, 0.12, 48),
      new THREE.MeshStandardMaterial({ color: 0xe8edda, roughness: 0.92 })
    )
    platform.position.y = -0.055
    platform.receiveShadow = true
    this.stageObjects.add(platform)
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ color: 0x536454, opacity: 0.1 }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.009
    shadow.receiveShadow = true
    this.stageObjects.add(shadow)
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.34, 1.355, 64),
      new THREE.MeshBasicMaterial({ color: 0xc5b781, transparent: true, opacity: 0.32, side: THREE.DoubleSide })
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.012
    this.stageObjects.add(ring)
    this.scene.add(this.stageObjects)
  }

  addAtmosphere() {
    const positions = [
      [-1.25, 2.05, -0.35, 0.055], [1.22, 2.8, -0.55, 0.045],
      [-1.02, 3.55, -0.65, 0.038], [1.03, 1.55, 0.1, 0.04],
      [0.92, 3.85, -0.7, 0.032], [-1.36, 2.85, -0.4, 0.028]
    ]
    positions.forEach(([x, y, z, size], index) => {
      const spark = new THREE.Mesh(
        new THREE.OctahedronGeometry(size, 0),
        new THREE.MeshBasicMaterial({ color: index % 2 ? 0xe0c27b : 0x91cdb0, transparent: true, opacity: 0.65 })
      )
      spark.position.set(x, y, z)
      spark.userData.baseY = y
      spark.userData.phase = index * 0.9
      this.atmosphere.add(spark)
    })
    this.scene.add(this.atmosphere)
  }

  markReady() {
    xingyaDebug.meshes = countMeshes(this.scene)
    this.container.dataset.ready = 'true'
    this.container.dataset.baseVersion = this.base.active
    this.container.classList.add('is-ready')
    this.renderer.domElement.dataset.ready = 'true'
    this.renderer.domElement.dataset.baseVersion = this.base.active
    if (typeof this.settings.onReady === 'function') this.settings.onReady()
  }

  /**
   * 资源选择：默认 v1；显式 v2 失败时自动回退 v1，不白屏、不阻断伙伴页。
   * 回退原因写入 window.__xingya3d.base，便于浏览器/DevTools 核对。
   */
  async loadAvatar() {
    this.container.dataset.baseVersion = this.base.requested
    if (this.base.requested === 'v2') {
      try {
        await this.loadAvatarV2()
        return
      } catch (error) {
        if (this.disposed) return
        this.base.fallback = true
        this.base.error = error?.message || String(error)
        this.base.active = 'v1'
        console.error('星芽 v2 基础模型加载失败，自动回退 v1', error)
        // 清理 v2 半成品，避免残留在场景里叠在 v1 上。
        if (this.avatar) {
          this.scene.remove(this.avatar)
          this.disposeObject(this.avatar)
          this.avatar = null
        }
        this.accessories = null
        this.baseV2 = null
        // 回退到 v1 时必须恢复原 WearableRig，避免把 socket 挂点层挂到 v1 根节点。
        this.wearables.dispose()
        this.wearables = new WearableRig()
      }
    }
    await this.loadAvatarV1()
  }

  async loadAvatarV1() {
    this.base.active = 'v1'
    this.container.dataset.baseVersion = 'v1'
    try {
      await this.loadUVMask()
      const gltf = await this.loader.loadAsync(assetUrl(GLB_PATH))
      if (this.disposed) {
        this.disposeObject(gltf.scene)
        return
      }
      const source = gltf.scene
      source.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = true
          object.receiveShadow = true
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((mat) => {
            if (mat instanceof THREE.MeshStandardMaterial && mat.map) this.prepareOutfitTextures(mat)
          })
        }
      })
      this.avatar = normalizeAvatar(source)
      this.scene.add(this.avatar)
      this.accessories = buildStarSproutAccessories()
      const compass = this.accessories.root.getObjectByName('seed-compass')
      if (compass) compass.visible = !this.wardrobeMode || !this.look?.badge
      this.accessories.setMood(this.options.mood)
      this.avatar.add(this.accessories.root)
      this.avatar.add(this.wearables.root)
      this.applyOutfit(this.options.outfit)
      if (this.look) {
        this.wearables.applyLook(this.look)
        this.applyTopColor()
      }
      this.markReady()
    } catch (error) {
      if (this.disposed) return
      this.container.dataset.ready = 'error'
      console.error('星芽 GLB 加载失败', error)
      if (typeof this.settings.onError === 'function') this.settings.onError(error)
    }
  }

  async loadAvatarV2() {
    // v2 自带 sprout/mouth/face 独立节点，不再叠加 v1 程序件；根高度已按 4.15 口径重建，禁止二次 normalize。
    const base = await loadBaseV2(assetUrl(GLB_V2_PATH))
    if (this.disposed) {
      this.disposeObject(base.root)
      return
    }
    const wrapper = new THREE.Group()
    wrapper.name = 'v2-avatar-wrapper'
    wrapper.add(base.root)
    this.avatar = wrapper
    this.baseV2 = base
    this.scene.add(wrapper)
    this.accessories = null
    // v1 的 UV 换装纹理对 v2 无意义，直接换成 socket 挂点层；v1 原 WearableRig 保持不变。
    this.wearables.dispose()
    this.wearables = new V2Wardrobe(base)
    wrapper.add(this.wearables.root)
    this.applyOutfit(this.options.outfit)
    if (this.look) this.wearables.applyLook(this.look)
    this.base.active = 'v2'
    this.base.sockets = base.sockets.size
    this.markReady()
  }

  async loadUVMask() {
    const image = new Image()
    image.src = assetUrl(MASK_PATH)
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('无法读取星芽 UV 蒙版')
    context.drawImage(image, 0, 0)
    this.uvMask = context.getImageData(0, 0, image.width, image.height)
  }

  prepareOutfitTextures(mat) {
    const original = mat.map
    this.sourceFlipY = original.flipY
    const image = original.image
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return
    context.drawImage(image, 0, 0)
    const source = context.getImageData(0, 0, canvas.width, canvas.height)
    this.originalTextureData = source
    if (!this.uvMask || this.uvMask.width !== source.width || this.uvMask.height !== source.height) {
      throw new Error('星芽 UV 蒙版与 diffuse 尺寸不一致')
    }
    for (const outfit of ['history', 'base']) {
      const copy = new ImageData(new Uint8ClampedArray(source.data), source.width, source.height)
      recolorXingyaImageData(copy, outfit, this.uvMask)
      const outfitCanvas = document.createElement('canvas')
      outfitCanvas.width = source.width
      outfitCanvas.height = source.height
      const outfitContext = outfitCanvas.getContext('2d')
      outfitContext.putImageData(copy, 0, 0)
      const texture = new THREE.CanvasTexture(outfitCanvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.flipY = original.flipY
      texture.wrapS = original.wrapS
      texture.wrapT = original.wrapT
      texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
      texture.needsUpdate = true
      this.outfitTextures[outfit] = texture
    }
    mat.userData.outfitTextures = this.outfitTextures
  }

  applyOutfit(outfit) {
    if (!this.avatar) return
    this.avatar.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((mat) => {
        if (mat instanceof THREE.MeshStandardMaterial && mat.userData.outfitTextures) {
          const texture = this.outfitTextures[outfit]
          if (texture) {
            mat.map = texture
            mat.needsUpdate = true
          }
        }
      })
    })
  }

  setLook(look) {
    this.look = look
    xingyaDebug.look = { ...look }
    this.wearables.applyLook(look)
    const compass = this.accessories?.root.getObjectByName('seed-compass')
    if (compass) compass.visible = !this.wardrobeMode || !look.badge
    this.applyTopColor()
  }

  setWardrobeView(view) {
    xingyaDebug.view = view
    this.wearables.setView(view)
    this.update({ view })
  }

  applyTopColor() {
    // v2 无贴图/UV，顶点色是唯一外观来源；套 v1 蒙版会洗掉顶点色，这里明确跳过。
    if (this.base.active === 'v2') return
    const topId = this.look?.top
    if (!topId) {
      this.appliedTopId = undefined
      this.applyOutfit('base')
      return
    }
    if (topId === this.appliedTopId) return
    const item = ITEM_MAP.get(topId)
    if (!item || !this.originalTextureData || !this.uvMask) return
    const source = this.originalTextureData
    const copy = new ImageData(new Uint8ClampedArray(source.data), source.width, source.height)
    recolorXingyaImageData(copy, 'history', this.uvMask, item.color || outfitColor(topId))
    const canvas = document.createElement('canvas')
    canvas.width = source.width
    canvas.height = source.height
    canvas.getContext('2d')?.putImageData(copy, 0, 0)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.flipY = this.sourceFlipY
    texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    this.outfitTextures.history?.dispose()
    this.outfitTextures.history = texture
    this.appliedTopId = topId
    this.applyOutfit('history')
  }

  update(patch) {
    this.options = { ...this.options, ...patch }
    this.applyOptions(patch, false)
  }

  applyOptions(patch, initial) {
    if (patch.mood) this.accessories?.setMood(this.options.mood)
    if (patch.outfit) this.applyOutfit(this.options.outfit)
    if (patch.autoRotate !== undefined) this.controls.autoRotate = this.options.autoRotate
    if (patch.view || patch.angle || initial) this.setCamera(this.options.view, this.options.angle)
    this.resize()
  }

  setCamera(view, angle) {
    const framing = VIEW_FRAMING[view]
    const direction = cameraDirection(angle)
    this.controls.target.set(0, framing.targetY, 0)
    const cameraHeight = view === 'head' ? 0.3 : view === 'bust' ? 0.85 : 1.85
    this.camera.position.set(direction.x * 10, framing.targetY + cameraHeight, direction.z * 10)
    this.camera.zoom = 1
    this.camera.updateProjectionMatrix()
    this.controls.minPolarAngle = view === 'head' ? 1.04 : 0.92
    this.controls.update()
  }

  resize() {
    const width = Math.max(1, this.container.clientWidth)
    const height = Math.max(1, this.container.clientHeight)
    const aspect = width / height
    const viewHeight = resolveViewHeight(this.options.view, aspect)
    this.camera.left = (-viewHeight * aspect) / 2
    this.camera.right = (viewHeight * aspect) / 2
    this.camera.top = viewHeight / 2
    this.camera.bottom = -viewHeight / 2
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
  }

  animate = () => {
    if (this.disposed) return
    this.frame = requestAnimationFrame(this.animate)
    const now = performance.now()
    const delta = Math.min((now - this.lastFrameTime) / 1000, 0.05)
    this.lastFrameTime = now
    this.elapsed += delta
    const t = this.elapsed
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.18 : 1
    this.controls.update()
    if (this.avatar) {
      this.avatar.position.y = Math.sin(t * 1.8) * 0.018 * motion
      this.avatar.rotation.z = Math.sin(t * 1.1) * 0.005 * motion
    }
    if (this.accessories) this.accessories.root.rotation.z = Math.sin(t * 1.1 + 0.4) * 0.006 * motion
    this.atmosphere.children.forEach((child) => {
      child.position.y = child.userData.baseY + Math.sin(t * 1.4 + child.userData.phase) * 0.05 * motion
      child.rotation.y += delta * 0.55 * motion
    })
    this.renderer.render(this.scene, this.camera)
  }

  snapshot() {
    const stageVisible = this.stageObjects.visible
    const atmosphereVisible = this.atmosphere.visible
    this.stageObjects.visible = false
    this.atmosphere.visible = false
    this.renderer.render(this.scene, this.camera)
    const data = this.renderer.domElement.toDataURL('image/png')
    this.stageObjects.visible = stageVisible
    this.atmosphere.visible = atmosphereVisible
    return data
  }

  reset() {
    this.options = { ...DEFAULT_XINGYA_OPTIONS }
    this.accessories?.setMood(this.options.mood)
    this.applyOutfit(this.options.outfit)
    this.controls.autoRotate = false
    this.setCamera(this.options.view, this.options.angle)
    this.resize()
  }

  disposeObject(root) {
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((mat) => mat.dispose())
    })
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    xingyaDebug.active -= 1
    xingyaDebug.disposed += 1
    xingyaDebug.instances.delete(this)
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    this.disposeObject(this.scene)
    Object.values(this.outfitTextures).forEach((texture) => texture?.dispose())
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
