/**
 * 星芽 3D 场景（由原型 src/v3/scene.ts 转译）。
 * 资源路径改为 uni-app 的 static 目录，并用 document.baseURI 解析，
 * 以同时适配 H5 dev / H5 构建产物 / Capacitor 的 https://localhost 容器。
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildStarSproutAccessories, normalizeAvatar } from './model-character.js'
import { DEFAULT_XINGYA_OPTIONS, VIEW_FRAMING, cameraDirection, resolveViewHeight } from './state.js'
import { WearableRig, outfitColor } from './wearables.js'
import { ITEM_MAP, headwearVisibility } from './catalog.js'
import { normalizeExpression, hairColorHex } from './look-adapter.js'
import { warmBaseAvatar, cloneBaseAvatar, getAvatarOutfitTextureSync, attachHairShader } from './base-cache.js'

// dispose 自测用：window.__xingya3d 暴露场景生命周期与网格计数，便于 DevTools 核对无残留。
export const xingyaDebug = {
  created: 0, disposed: 0, active: 0, meshes: 0, look: null, view: 'full',
  sproutVisible: true, hairVisible: true, hairColor: '', hairHidden: false, instances: new Set()
}
if (typeof window !== 'undefined') window.__xingya3d = xingyaDebug

/** 空闲预热入口：解析基础模型 + 蒙版/贴图并生成共享换装贴图（不创建 WebGL 上下文） */
export function warmXingyaAssets() {
  return warmBaseAvatar()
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
    this.renderOnDemand = Boolean(settings.renderOnDemand)
    this.options = { ...DEFAULT_XINGYA_OPTIONS, ...options }
    this.scene = new THREE.Scene()
    this.atmosphere = new THREE.Group()
    this.stageObjects = new THREE.Group()
    this.uvMask = null
    this.hairMaskTexture = null
    this.accessories = null
    this.expression = ''
    this.wearables = new WearableRig()
    this.look = null
    this.avatar = null
    this.outfitTextures = {}
    this.originalTextureData = null
    this.sourceFlipY = false
    this.appliedTopId = undefined
    this.appliedOutfitKey = undefined
    this.frame = 0
    this.elapsed = 0
    this.lastFrameTime = performance.now()
    this.disposed = false
    this.lastSize = null

    // 实时舞台不需要保留绘制缓冲；离屏快照场景（默认 true）仍可直接取图。
    this.renderer = new THREE.WebGLRenderer({
      antialias: settings.antialias !== false,
      alpha: true,
      preserveDrawingBuffer: settings.preserveDrawingBuffer !== false,
      powerPreference: 'high-performance'
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.pixelRatioCap || 1.8))
    this.renderer.shadowMap.enabled = settings.shadows !== false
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
    if (!this.renderOnDemand) this.animate()
    xingyaDebug.created += 1
    xingyaDebug.active += 1
    xingyaDebug.instances.add(this)
    void this.loadAvatar()
  }

  /** 复用已建好的场景：把同一块 WebGL 画布挂到新的舞台容器并恢复渲染循环 */
  attach(container) {
    if (this.disposed || !container) return false
    this.container = container
    container.append(this.renderer.domElement)
    container.dataset.ready = 'true'
    container.classList.add('is-ready')
    if (this.resizeObserver) this.resizeObserver.observe(container)
    this.lastSize = null
    this.resize()
    this.lastFrameTime = performance.now()
    if (!this.renderOnDemand && !this.frame) this.animate()
    return true
  }

  /** 暂存场景：脱离当前容器并停掉渲染循环，等待下次挂载复用；不释放 WebGL 上下文 */
  detach() {
    if (this.disposed) return
    cancelAnimationFrame(this.frame)
    this.frame = 0
    if (this.resizeObserver) this.resizeObserver.disconnect()
    this.renderer.domElement.remove()
    this.container = null
    this.lastSize = null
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

  async loadAvatar() {
    try {
      const assets = await warmBaseAvatar()
      if (this.disposed) return
      this.uvMask = assets.uvMask
      this.hairMaskTexture = assets.hairMaskTexture || null
      this.originalTextureData = assets.originalTextureData
      this.sourceFlipY = assets.flipY
      this.outfitTextures = { base: assets.baseTexture, history: assets.historyTexture }
      this.applyTextureAnisotropy()
      const source = cloneBaseAvatar(assets.template, assets)
      this.avatar = normalizeAvatar(source)
      this.scene.add(this.avatar)
      this.accessories = buildStarSproutAccessories()
      // 2.1.6：seed-compass 是基础模型自带装饰，不是已购徽章；默认隐藏，避免被误认作初始佩戴的胸章
      const compass = this.accessories.root.getObjectByName('seed-compass')
      if (compass) compass.visible = false
      this.applyExpression()
      this.avatar.add(this.accessories.root)
      this.avatar.add(this.wearables.root)
      this.applyOutfit(this.options.outfit)
      if (this.look) {
        this.wearables.applyLook(this.look)
        this.appliedOutfitKey = undefined
        this.applyTopColor()
        this.syncSproutVisibility()
      }
      xingyaDebug.meshes = countMeshes(this.scene)
      this.container.dataset.ready = 'true'
      this.container.classList.add('is-ready')
      this.renderer.domElement.dataset.ready = 'true'
      if (typeof this.settings.onReady === 'function') this.settings.onReady()
    } catch (error) {
      if (this.disposed) return
      this.container.dataset.ready = 'error'
      console.error('星芽 GLB 加载失败', error)
      if (typeof this.settings.onError === 'function') this.settings.onError(error)
    }
  }

  applyTextureAnisotropy() {
    const max = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    Object.values(this.outfitTextures).forEach((texture) => {
      if (texture && texture.anisotropy !== max) {
        texture.anisotropy = max
        texture.needsUpdate = true
      }
    })
  }

  applyOutfit(outfit) {
    if (!this.avatar) return
    const texture = this.outfitTextures[outfit]
    if (!texture) return
    this.avatar.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((mat) => {
        if (mat instanceof THREE.MeshStandardMaterial && mat.userData.xingyaAvatarMaterial) {
          if (mat.map !== texture) {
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
    if (compass) compass.visible = false
    this.syncSproutVisibility()
    this.applyTopColor()
    // 换上衣只重建 diffuse 贴图，嘴型是独立网格；这里显式补一次，避免任何重建流程清掉手动表情。
    this.applyExpression()
  }

  /** 等待 GLB 配饰加载完成（快照/截图前保证配饰已挂上） */
  whenWearablesReady() {
    return this.wearables.whenReady()
  }

  // v1 模型无面部骨骼/形变，手动表情只能切换四档 3D 嘴型；空值 = 跟随心情。
  setFaceExpression(name) {
    this.expression = normalizeExpression(name)
    this.applyExpression()
  }

  clearFaceExpression() {
    this.expression = ''
    this.applyExpression()
  }

  getFaceExpression() {
    return this.expression || this.options.mood
  }

  applyExpression() {
    if (!this.accessories) return
    this.accessories.setMood(this.expression || this.options.mood)
  }

  syncSproutVisibility() {
    // 装帽隐藏嫩芽（本批 8 件与既有 3D 头饰），卸帽恢复；潜水盔额外视觉隐藏头发，
    // 只改节点 visible 与发色 uniform，不动 layers / owned / 存档。
    const vis = headwearVisibility(this.look)
    const sprout = this.accessories?.root.getObjectByName('sprout')
    if (sprout) sprout.visible = vis.sproutVisible
    for (const name of ['hair', 'hairFront', 'hairBack']) {
      const node = this.avatar?.getObjectByName(name)
      if (node) node.visible = vis.hairVisible
    }
    xingyaDebug.sproutVisible = vis.sproutVisible
    xingyaDebug.hairVisible = vis.hairVisible
    this.applyHairColor()
  }

  /**
   * 发色 / 潜水盔隐藏头发：只更新材质 uniform（role5 遮罩），
   * 不重染 2048 diffuse、不重建贴图；换色即时生效。
   */
  applyHairColor() {
    if (!this.avatar) return
    const look = this.look || {}
    const id = typeof look.hairColor === 'string' ? look.hairColor : ''
    const hex = hairColorHex(id)
    const hidden = !headwearVisibility(look).hairVisible
    const needsHairShader = Boolean(hex) || hidden
    this.avatar.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((mat) => {
        if (!mat) return
        if (!mat.userData.xingyaHairUniforms) {
          if (!needsHairShader || !this.hairMaskTexture || !(mat instanceof THREE.MeshStandardMaterial)) return
          attachHairShader(mat, this.hairMaskTexture)
          mat.needsUpdate = true
        }
        const uniforms = mat.userData.xingyaHairUniforms
        if (hex) {
          uniforms.uHairColor.value.set(hex)
          uniforms.uHairStrength.value = 1
        } else {
          uniforms.uHairStrength.value = 0
        }
        uniforms.uHairHide.value = hidden ? 1 : 0
      })
    })
    xingyaDebug.hairColor = hex ? id : ''
    xingyaDebug.hairHidden = hidden
  }

  setWardrobeView(view) {
    xingyaDebug.view = view
    this.wearables.setView(view)
    this.update({ view })
  }

  /**
   * 按当前 look 的 top / bottom / shoes 合成基础贴图：
   * - 都未穿：base 贴图（模型自带基础形象）；
   * - 只穿上衣：沿用旧 history 染色贴图缓存（行为、性能不变）；
   * - 任一裤装/鞋：先上衣染色，再按补充下半身蒙版覆盖 pants=2 / boots=3。
   */
  applyTopColor() {
    const topId = this.look?.top || ''
    const bottomId = this.look?.bottom || ''
    const shoesId = this.look?.shoes || ''
    const key = `${topId}|${bottomId}|${shoesId}`
    if (key === this.appliedOutfitKey) return
    if (!topId && !bottomId && !shoesId) {
      this.appliedTopId = undefined
      this.appliedOutfitKey = key
      this.applyOutfit('base')
      return
    }
    if (!this.originalTextureData || !this.uvMask) return
    let topColor = ''
    if (topId) {
      const item = ITEM_MAP.get(topId)
      if (!item) return
      topColor = item.color || outfitColor(topId)
    }
    const texture = getAvatarOutfitTextureSync({ topId, topColor, bottomId, shoesId })
    if (!texture) return
    this.outfitTextures.history = texture
    this.applyTextureAnisotropy()
    this.appliedTopId = topId || undefined
    this.appliedOutfitKey = key
    this.applyOutfit('history')
  }

  update(patch) {
    this.options = { ...this.options, ...patch }
    this.applyOptions(patch, false)
  }

  applyOptions(patch, initial) {
    if (patch.mood) this.applyExpression()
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
    // renderer.setSize 会重设 canvas.width/height 并重建绘制缓冲；尺寸未变时必须跳过，
    // 否则每次换装/刷新都会清屏重分配一次 WebGL 缓冲。
    const pixelRatio = this.renderer.getPixelRatio()
    if (!this.lastSize || this.lastSize.width !== width || this.lastSize.height !== height || this.lastSize.pixelRatio !== pixelRatio) {
      this.renderer.setSize(width, height, false)
      this.lastSize = { width, height, pixelRatio }
    }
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

  renderSnapshotFrame() {
    const stageVisible = this.stageObjects.visible
    const atmosphereVisible = this.atmosphere.visible
    this.stageObjects.visible = false
    this.atmosphere.visible = false
    this.renderer.render(this.scene, this.camera)
    this.stageObjects.visible = stageVisible
    this.atmosphere.visible = atmosphereVisible
    return this.renderer.domElement
  }

  snapshot() {
    const canvas = this.renderSnapshotFrame()
    return canvas ? canvas.toDataURL('image/png') : ''
  }

  reset() {
    this.options = { ...DEFAULT_XINGYA_OPTIONS }
    this.applyExpression()
    this.appliedOutfitKey = undefined
    this.applyOutfit(this.options.outfit)
    this.controls.autoRotate = false
    this.setCamera(this.options.view, this.options.angle)
    this.resize()
  }

  disposeObject(root) {
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      // 基础模型几何与 GLB 配饰模板由模块缓存共享，不随单个场景释放。
      if (!(object.geometry && object.geometry.userData && object.geometry.userData.sharedAsset)) {
        object.geometry?.dispose?.()
      }
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((mat) => {
        if (mat && !(mat.userData && mat.userData.sharedAsset)) mat.dispose()
      })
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
    this.wearables.dispose()
    this.disposeObject(this.scene)
    // outfitTextures 由 base-cache 统一管理并跨场景共享，这里不再释放。
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
