/* 程序化藏品模型 · Three.js r128 · 无外部模型/贴图请求
   所有模型均以正面 +Z、底部约 Y=-1.35 构建，再统一归一化。 */
(() => {
  'use strict'
  const T = window.THREE

  const M = {
    bambooA: new T.MeshStandardMaterial({ color: 0x966024, roughness: .82, metalness: 0 }),
    bambooB: new T.MeshStandardMaterial({ color: 0xae742e, roughness: .8, metalness: 0 }),
    bambooC: new T.MeshStandardMaterial({ color: 0x7d4b1d, roughness: .86, metalness: 0 }),
    bambooMark: new T.MeshStandardMaterial({ color: 0x3f2917, roughness: .95 }),
    cord: new T.MeshStandardMaterial({ color: 0x3f2918, roughness: .95 }),
    brass: new T.MeshStandardMaterial({ color: 0xb47a27, roughness: .31, metalness: .68 }),
    brassLight: new T.MeshStandardMaterial({ color: 0xe7b958, roughness: .25, metalness: .62 }),
    brassDark: new T.MeshStandardMaterial({ color: 0x5f3e18, roughness: .43, metalness: .55 }),
    paper: new T.MeshStandardMaterial({ color: 0xf5ecd8, roughness: .92, metalness: 0 }),
    ink: new T.MeshStandardMaterial({ color: 0x34443d, roughness: .8 }),
    needleRed: new T.MeshStandardMaterial({ color: 0xa52f2c, roughness: .44, metalness: .12 }),
    needleLight: new T.MeshStandardMaterial({ color: 0xe7d6b7, roughness: .58 }),
    gold: new T.MeshStandardMaterial({ color: 0xd5a13a, roughness: .27, metalness: .7 }),
    goldLight: new T.MeshStandardMaterial({ color: 0xf3c85e, roughness: .22, metalness: .62 }),
    goldDark: new T.MeshStandardMaterial({ color: 0x825518, roughness: .38, metalness: .62 }),
    purple: new T.MeshStandardMaterial({ color: 0x45366a, roughness: .58, metalness: .08 }),
    purpleDark: new T.MeshStandardMaterial({ color: 0x241e36, roughness: .66 }),
    seal: new T.MeshStandardMaterial({ color: 0x9b9b90, roughness: .88, metalness: .04 }),
    sealDark: new T.MeshStandardMaterial({ color: 0x6f7169, roughness: .92 }),
    sealLight: new T.MeshStandardMaterial({ color: 0xc5c3b7, roughness: .86 })
  }

  function roundedRectShape(w, h, r) {
    const x = -w / 2, y = -h / 2
    const s = new T.Shape()
    s.moveTo(x + r, y)
    s.lineTo(x + w - r, y)
    s.quadraticCurveTo(x + w, y, x + w, y + r)
    s.lineTo(x + w, y + h - r)
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    s.lineTo(x + r, y + h)
    s.quadraticCurveTo(x, y + h, x, y + h - r)
    s.lineTo(x, y + r)
    s.quadraticCurveTo(x, y, x + r, y)
    return s
  }

  function extruded(shape, depth = .08, bevel = .025, curveSegments = 6) {
    const g = new T.ExtrudeGeometry(shape, {
      depth, steps: 1, bevelEnabled: bevel > 0,
      bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel,
      curveSegments
    })
    g.translate(0, 0, -depth / 2)
    return g
  }

  function box(w, h, d, material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material)
    mesh.position.set(x, y, z)
    return mesh
  }

  function disc(radius, depth, material, segments = 64) {
    const g = new T.CylinderGeometry(radius, radius, depth, segments, 1, false)
    g.rotateX(Math.PI / 2)
    return new T.Mesh(g, material)
  }

  function torus(radius, tube, material, radial = 16, tubular = 64) {
    return new T.Mesh(new T.TorusGeometry(radius, tube, radial, tubular), material)
  }

  function starShape(outer = 1, inner = .46, points = 5) {
    const shape = new T.Shape()
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner
      const a = Math.PI / 2 + i * Math.PI / points
      const x = Math.cos(a) * r, y = Math.sin(a) * r
      if (i === 0) shape.moveTo(x, y)
      else shape.lineTo(x, y)
    }
    shape.closePath()
    return shape
  }

  function tubeThrough(points, radius, material) {
    const curve = new T.CatmullRomCurve3(points)
    return new T.Mesh(new T.TubeGeometry(curve, 32, radius, 7, false), material)
  }

  function makeBamboo() {
    const root = new T.Group()
    const count = 9
    for (let i = 0; i < count; i++) {
      const t = (i - (count - 1) / 2) / ((count - 1) / 2)
      const h = 2.26 + (i % 3) * .055 - Math.abs(t) * .06
      const w = .225 + (i % 2) * .012
      const slat = new T.Mesh(
        extruded(roundedRectShape(w, h, .045), .105, .018, 4),
        [M.bambooA, M.bambooB, M.bambooC][i % 3]
      )
      slat.position.set((i - (count - 1) / 2) * .245, (i % 2) * .025, .16 * t * t)
      slat.rotation.y = -t * .24
      slat.rotation.z = t * .012
      root.add(slat)

      // 刻痕是几何短线，不是把 2D 图案贴在卡片上。
      const marks = 3 + (i % 2)
      for (let j = 0; j < marks; j++) {
        const my = .55 - j * .27 + (i % 2) * .025
        const mark = box(.09 + (j % 2) * .045, .018, .012, M.bambooMark, 0, my, .084)
        mark.position.x = (j % 2 ? .018 : -.012)
        slat.add(mark)
      }
      const nodeA = box(w * .72, .018, .012, M.bambooMark, 0, .83, .084)
      const nodeB = box(w * .62, .014, .012, M.bambooMark, 0, -.88, .084)
      slat.add(nodeA, nodeB)
    }
    for (const y of [.61, -.64]) {
      const points = []
      for (let i = 0; i < 17; i++) {
        const x = -1.04 + i * 2.08 / 16
        const t = x / 1.04
        points.push(new T.Vector3(x, y, .20 + .16 * t * t))
      }
      root.add(tubeThrough(points, .026, M.cord))
      for (const x of [-.73, .73]) {
        const knot = new T.Mesh(new T.SphereGeometry(.055, 10, 8), M.cord)
        knot.position.set(x, y, .28)
        knot.scale.set(1.2, .8, .7)
        root.add(knot)
      }
    }
    return root
  }

  function makeDialTexture() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    const ctx = canvas.getContext('2d')
    ctx.translate(512, 512)
    ctx.clearRect(-512, -512, 1024, 1024)
    ctx.fillStyle = '#e7d5b2'
    ctx.beginPath(); ctx.arc(0, 0, 492, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(112,80,35,.34)'
    ctx.lineWidth = 3
    for (const r of [455, 405, 318, 205]) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke()
    }
    for (let i = 0; i < 72; i++) {
      const a = i / 72 * Math.PI * 2
      const major = i % 18 === 0
      const middle = i % 6 === 0
      const outer = 438
      const inner = outer - (major ? 62 : middle ? 42 : 23)
      ctx.save(); ctx.rotate(a)
      ctx.strokeStyle = major ? '#4e3820' : 'rgba(78,56,32,.76)'
      ctx.lineWidth = major ? 8 : middle ? 4 : 2
      ctx.beginPath(); ctx.moveTo(0, -outer); ctx.lineTo(0, -inner); ctx.stroke()
      ctx.restore()
    }
    ctx.fillStyle = '#4e3820'
    ctx.font = '600 66px "Noto Serif CJK SC", "Songti SC", serif'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const chars = [['北', 0, -350], ['东', 350, 8], ['南', 0, 354], ['西', -350, 8]]
    for (const [text, x, y] of chars) ctx.fillText(text, x, y)
    ctx.font = '24px "SFMono-Regular", Consolas, monospace'
    ctx.fillStyle = 'rgba(105,80,45,.68)'
    ctx.fillText('TRAVEL · ORIENT · 03', 0, 250)
    // 罗盘八角星纹。
    for (let i = 0; i < 8; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 4)
      ctx.fillStyle = i % 2 ? 'rgba(180,118,42,.16)' : 'rgba(46,78,66,.20)'
      ctx.beginPath(); ctx.moveTo(0, -282); ctx.lineTo(30, -50); ctx.lineTo(0, -80); ctx.lineTo(-30, -50); ctx.closePath(); ctx.fill()
      ctx.restore()
    }
    const texture = new T.CanvasTexture(canvas)
    texture.encoding = T.sRGBEncoding
    texture.anisotropy = 4
    return texture
  }

  function makeCompass() {
    const root = new T.Group()
    const body = disc(1.18, .19, M.brassDark)
    root.add(body)
    const face = new T.Mesh(
      new T.CircleGeometry(1.035, 72),
      new T.MeshStandardMaterial({ map: makeDialTexture(), roughness: .9, metalness: 0 })
    )
    face.position.z = .104
    root.add(face)
    root.add(torus(1.105, .095, M.brass, 18, 72))
    const innerRing = torus(1.005, .022, M.brassLight, 10, 64)
    innerRing.position.z = .12
    root.add(innerRing)
    const loopRing = torus(.235, .052, M.brass, 12, 40)
    loopRing.position.set(0, 1.30, -.015)
    root.add(loopRing)
    const loopInner = disc(.145, .03, M.paper, 32)
    loopInner.position.set(0, 1.30, .075)
    root.add(loopInner)

    for (let i = 0; i < 36; i++) {
      const a = i / 36 * Math.PI * 2
      const major = i % 9 === 0
      const tick = box(major ? .035 : .018, major ? .14 : .085, .025, major ? M.brassDark : M.ink)
      tick.position.set(Math.sin(a) * .925, Math.cos(a) * .925, .137)
      tick.rotation.z = -a
      root.add(tick)
    }

    const needle = new T.Group()
    needle.rotation.z = -.38
    const north = new T.Mesh(extruded(starShape(1, .23, 4), .045, .012, 3), M.needleRed)
    north.scale.set(.54, .83, 1)
    north.position.z = .18
    const south = new T.Mesh(extruded(starShape(1, .23, 4), .04, .01, 3), M.needleLight)
    south.scale.set(.42, -.65, 1)
    south.position.z = .17
    needle.add(north, south)
    const cap = disc(.13, .09, M.brassLight, 32)
    cap.position.z = .235
    needle.add(cap)
    const capDot = disc(.052, .025, M.brassDark, 24)
    capDot.position.z = .292
    needle.add(capDot)
    root.add(needle)
    return root
  }

  function makeAchievement() {
    const root = new T.Group()
    // 紫色绶带在奖章后方，两条有厚度的折带。
    const ribbonL = box(.43, 1.24, .075, M.purple, -.31, -1.04, -.16)
    ribbonL.rotation.z = .16
    const ribbonR = box(.43, 1.24, .075, M.purpleDark, .31, -1.04, -.17)
    ribbonR.rotation.z = -.16
    root.add(ribbonL, ribbonR)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const a = -1.02 + i * .25
        const leaf = new T.Mesh(new T.SphereGeometry(.16, 12, 8), M.goldDark)
        leaf.scale.set(.55, 1.28, .28)
        leaf.position.set(side * (1.04 + Math.sin(i / 5 * Math.PI) * .12), -.62 + i * .25, -.02)
        leaf.rotation.z = side * (-.55 + i * .08)
        root.add(leaf)
      }
    }
    const medal = disc(1.08, .18, M.goldDark, 72)
    medal.position.z = .02
    root.add(medal)
    const inset = disc(.91, .08, M.purpleDark, 64)
    inset.position.z = .13
    root.add(inset)
    const medalRing = torus(.99, .065, M.goldLight, 16, 72)
    medalRing.position.z = .17
    root.add(medalRing)
    const starRing = torus(.79, .018, M.gold, 10, 64)
    starRing.position.z = .19
    root.add(starRing)

    const star = new T.Mesh(extruded(starShape(.69, .31), .13, .035, 6), M.gold)
    star.position.z = .27
    star.rotation.z = -.08
    root.add(star)
    const starInset = new T.Mesh(extruded(starShape(.48, .215), .035, .018, 5), M.goldLight)
    starInset.position.z = .355
    starInset.rotation.z = -.08
    root.add(starInset)
    for (let i = 0; i < 3; i++) {
      const small = new T.Mesh(extruded(starShape(.105, .047), .035, .008, 3), M.goldLight)
      small.position.set((i - 1) * .31, -.66, .24)
      root.add(small)
    }
    return root
  }

  function makeLocked() {
    const root = new T.Group()
    const seal = disc(1.02, .16, M.sealDark, 64)
    root.add(seal)
    const face = disc(.86, .07, M.seal, 64)
    face.position.z = .11
    root.add(face)
    const sealRing = torus(.94, .045, M.sealLight, 12, 64)
    sealRing.position.z = .15
    root.add(sealRing)
    // 通用星印与锁孔，不包含任何真实藏品的轮廓。
    const star = new T.Mesh(extruded(starShape(.5, .23), .08, .025, 5), M.sealLight)
    star.position.set(0, .16, .22)
    root.add(star)
    const keyCircle = disc(.115, .035, M.sealDark, 28)
    keyCircle.position.set(0, -.43, .225)
    const keyStem = box(.105, .28, .04, M.sealDark, 0, -.59, .225)
    root.add(keyCircle, keyStem)
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2
      const dot = new T.Mesh(new T.SphereGeometry(.035, 8, 6), M.sealLight)
      dot.position.set(Math.cos(a) * .75, Math.sin(a) * .75, .19)
      root.add(dot)
    }
    return root
  }

  const DEFINITIONS = {
    bamboo: { name: '竹简', create: makeBamboo, target: 2.42 },
    compass: { name: '指南针', create: makeCompass, target: 2.55 },
    achievement: { name: '挑战三百星', create: makeAchievement, target: 2.62 },
    locked: { name: '未获得 · 星印', create: makeLocked, target: 2.3 }
  }

  function mergeByMaterial(group) {
    if (!T.BufferGeometryUtils || !T.BufferGeometryUtils.mergeBufferGeometries) return group
    group.updateMatrixWorld(true)
    const buckets = new Map()
    group.traverse((node) => {
      if (!node.isMesh) return
      let geom = node.geometry.clone()
      if (geom.index) geom = geom.toNonIndexed()
      geom.clearGroups()
      geom.applyMatrix4(node.matrixWorld)
      const key = node.material.uuid
      if (!buckets.has(key)) buckets.set(key, { material: node.material, geometries: [] })
      buckets.get(key).geometries.push(geom)
    })
    const merged = new T.Group()
    buckets.forEach(({ material, geometries }) => {
      const geometry = T.BufferGeometryUtils.mergeBufferGeometries(geometries, false)
      if (geometry) {
        geometry.computeBoundingSphere()
        const mesh = new T.Mesh(geometry, material)
        mesh.castShadow = true
        mesh.receiveShadow = true
        merged.add(mesh)
      }
      geometries.forEach(g => g.dispose())
    })
    return merged
  }

  function create(id) {
    const def = DEFINITIONS[id] || DEFINITIONS.bamboo
    let model = def.create()
    if (id === 'locked') {
      const gray = new T.MeshStandardMaterial({ color: 0x85877e, roughness: .94, metalness: 0 })
      const grayDark = new T.MeshStandardMaterial({ color: 0x62655e, roughness: .96, metalness: 0 })
      model.traverse(node => {
        if (!node.isMesh) return
        node.material = node.material === M.sealDark ? grayDark : gray
      })
    }
    model.updateMatrixWorld(true)
    let box3 = new T.Box3().setFromObject(model)
    const size = box3.getSize(new T.Vector3())
    const center = box3.getCenter(new T.Vector3())
    // 保留 z 方向起伏，只按平面最大尺寸归一化。
    const scale = def.target / Math.max(size.x, size.y)
    model.scale.setScalar(scale)
    model.position.set(-center.x * scale, -center.y * scale + .03, -center.z * scale)
    const wrapper = new T.Group()
    wrapper.add(model)
    wrapper.updateMatrixWorld(true)
    model.updateMatrixWorld(true)
    model = mergeByMaterial(wrapper)
    model.userData.objectId = id
    return model
  }

  window.SteObjectModels = { create, definitions: DEFINITIONS, materials: M, rawCreate: id => DEFINITIONS[id].create() }
})()
