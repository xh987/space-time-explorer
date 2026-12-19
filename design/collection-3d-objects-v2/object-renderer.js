/* 单例 WebGL 查看器：固定相机、按需绘制、无 OrbitControls / 无动画循环。 */
(() => {
  'use strict'
  const T = window.THREE
  const CAMERA = { fov: 32, position: [0, 0, 6.7], rotation: [8, -28, 0] }

  class ObjectRenderer {
    constructor(container) {
      this.container = container
      this.cache = new Map()
      this.current = null
      this.failed = false
      this.canvas = document.createElement('canvas')
      this.canvas.className = 'object-canvas'
      this.canvas.setAttribute('aria-hidden', 'true')
      container.appendChild(this.canvas)
      try {
        this.renderer = new T.WebGLRenderer({
          canvas: this.canvas, alpha: true, antialias: true,
          preserveDrawingBuffer: true, powerPreference: 'low-power'
        })
      } catch (error) {
        this.failed = true
        throw error
      }
      this.renderer.setClearColor(0x000000, 0)
      this.renderer.outputEncoding = T.sRGBEncoding
      this.renderer.toneMapping = T.LinearToneMapping
      this.renderer.toneMappingExposure = 1.0
      this.renderer.shadowMap.enabled = false

      this.scene = new T.Scene()
      this.camera = new T.PerspectiveCamera(CAMERA.fov, 1, .1, 50)
      const pitch = T.MathUtils.degToRad(CAMERA.rotation[0])
      const yaw = T.MathUtils.degToRad(CAMERA.rotation[1])
      const radius = CAMERA.position[2]
      this.camera.position.set(
        -Math.sin(yaw) * Math.cos(pitch) * radius,
        Math.sin(pitch) * radius,
        Math.cos(yaw) * Math.cos(pitch) * radius
      )
      this.camera.lookAt(0, 0, 0)

      const hemi = new T.HemisphereLight(0xfff8e9, 0x665d4f, .48)
      const key = new T.DirectionalLight(0xfff0d2, 1.38)
      key.position.set(-3.5, 4.5, 5.5)
      const fill = new T.DirectionalLight(0xdde9ff, .20)
      fill.position.set(4, 1.2, 3.5)
      const rim = new T.DirectionalLight(0xffffff, .34)
      rim.position.set(2.5, 3, -4)
      this.scene.add(hemi, key, fill, rim)
      this.root = new T.Group()
      this.scene.add(this.root)

      this.resizeObserver = new ResizeObserver(() => this.resize())
      this.resizeObserver.observe(container)
      this.canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault()
        this.failed = true
        document.dispatchEvent(new CustomEvent('object-webgl-lost'))
      }, false)
      this.resize()
    }

    getModel(id) {
      if (!this.cache.has(id)) this.cache.set(id, window.SteObjectModels.create(id))
      return this.cache.get(id)
    }

    applyLightPreset(locked) {
      const lights = this.scene.children.filter(node => node.isLight)
      const values = locked ? [.24, .62, .10, .16] : [.48, 1.38, .20, .34]
      lights.forEach((light, index) => { light.intensity = values[index] })
      this.renderer.toneMappingExposure = locked ? .66 : 1.0
    }

    show(id) {
      if (this.failed) return
      if (this.current) this.root.remove(this.current)
      this.current = this.getModel(id)
      this.root.add(this.current)
      // 锁定态单独降低照度；已解锁的材质/灯光调整不把它一起提亮。
      this.applyLightPreset(id === 'locked')
      this.resize()
      this.render()
      return this.stats(this.current)
    }

    stats(model = this.current) {
      let triangles = 0
      let meshes = 0
      const materials = new Set()
      model?.traverse((node) => {
        if (!node.isMesh) return
        meshes++
        const g = node.geometry
        triangles += Math.round((g.index ? g.index.count : g.attributes.position.count) / 3)
        const list = Array.isArray(node.material) ? node.material : [node.material]
        list.forEach(m => materials.add(m.uuid))
      })
      return { triangles, meshes, materials: materials.size }
    }

    resize() {
      if (!this.renderer || this.failed) return
      const w = Math.max(1, this.container.clientWidth)
      const h = Math.max(1, this.container.clientHeight)
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      this.renderer.setSize(w, h, false)
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
      this.render()
    }

    render() {
      if (!this.renderer || this.failed || !this.current) return
      this.renderer.render(this.scene, this.camera)
      this.renderRequested = false
    }

    capture(id, size = 512) {
      const previous = this.current
      if (id && id !== this.current?.userData.objectId) this.show(id)
      const oldRatio = this.renderer.getPixelRatio()
      this.renderer.setPixelRatio(1)
      this.renderer.setSize(size, size, false)
      this.camera.aspect = 1
      this.camera.updateProjectionMatrix()
      this.renderer.render(this.scene, this.camera)
      const url = this.canvas.toDataURL('image/png')
      this.renderer.setPixelRatio(oldRatio)
      if (previous && previous !== this.current) {
        this.root.remove(this.current)
        this.current = previous
        this.root.add(previous)
        this.applyLightPreset(previous.userData.objectId === 'locked')
      }
      this.resize()
      return url
    }

    exportGLB(id) {
      return new Promise((resolve, reject) => {
        const model = this.getModel(id)
        const exporter = new T.GLTFExporter()
        exporter.parse(model, resolve, { binary: true, onlyVisible: true })
      })
    }

    dispose() {
      this.resizeObserver.disconnect()
      this.cache.forEach((model) => {
        model.traverse((node) => {
          if (node.isMesh) {
            node.geometry.dispose()
            const materials = Array.isArray(node.material) ? node.material : [node.material]
            materials.forEach((mat) => {
              if (mat.map) mat.map.dispose()
            })
          }
        })
      })
      this.cache.clear()
      this.renderer.dispose()
      this.canvas.remove()
    }
  }

  window.SteObjectRenderer = ObjectRenderer
  window.OBJECT_CAMERA = CAMERA
})()
