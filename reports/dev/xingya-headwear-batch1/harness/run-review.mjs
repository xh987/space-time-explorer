/**
 * 头饰 batch1 · 正式 v1 模型复验 runner
 *
 * 前置：
 *   1) 启动静态服务：PORT=8840 THREE_DIR=<three@0.161.0> node serve.mjs
 *   2) 安装 playwright-core + Chrome（可用 PLAYWRIGHT_CORE / CHROME 环境变量指定）
 *
 * 产出：
 *   ../screenshots/**  逐件多视角 / 多宽度 / 改前改后 / 嫩芽 / 眼镜 / 48px 截图
 *   ../out/measurements.json  全部实测数值（含 base 与 final transform）
 *
 * 用法：PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node run-review.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ? pathToFileURL(process.env.PLAYWRIGHT_CORE).href : 'playwright-core')
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const SHOTS = path.join(ROOT, 'screenshots')
const OUT = path.join(ROOT, 'out')
const URL = process.env.HARNESS_URL || 'http://127.0.0.1:8840/reports/dev/xingya-headwear-batch1/harness/index.html'
const CHROME = process.env.CHROME || '/opt/google/chrome/chrome'
const BASE_SCALE = 0.955
const MOUNT_Y = 3.10

const BASE = { position: [0, MOUNT_Y, 0], rotation: [0, 0, 0], scale: BASE_SCALE }
const ITEMS = [
  { id: 'hat-paper-boat', cn: '小纸船航海帽', base: BASE, final: BASE },
  { id: 'hat-magnifier', cn: '探索放大镜', base: BASE, final: BASE },
  { id: 'hat-hourglass', cn: '时光沙漏帽', base: BASE, final: BASE },
  { id: 'hat-rain-cloud', cn: '积雨云小帽', base: BASE, final: BASE },
  { id: 'helm-diver', cn: '深海潜水盔', base: BASE, final: { position: [0, MOUNT_Y, 0], rotation: [0, 0, 0], scale: 0.99 } },
  { id: 'hat-rocket', cn: '冲刺火箭帽', base: BASE, final: { position: [0, MOUNT_Y - 0.12, 0], rotation: [0, 0, 0], scale: BASE_SCALE } },
  { id: 'hat-lighthouse', cn: '领航灯塔帽', base: BASE, final: BASE },
  { id: 'hat-moon-cradle', cn: '月牙摇篮帽', base: BASE, final: BASE }
]
const ANGLES = [['front', 'front'], ['side45', '45'], ['side', 'side']]
const WIDTHS = [360, 375, 430]

for (const dir of ['full', 'closeup', 'before-after', '48px', 'sprout', 'glasses', 'issues', 'base']) {
  fs.mkdirSync(path.join(SHOTS, dir), { recursive: true })
}
fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
})
const page = await browser.newPage({ viewport: { width: 1000, height: 1000 } })
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
await page.goto(URL, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__fit)
await page.evaluate(() => window.__fit.ready)

// 渲染前先完成场景里的通用 helper（在页面上下文内定义一次）
await page.evaluate(() => {
  const fit = window.__fit
  const { THREE, hatRoot, avatar, avatarMesh, glassesRoot, accessories, avatar: _a } = fit.__internals

  window.__review = {
    _lastVisibility: null,
    renderSpec(spec) {
      const internals = fit.__internals
      if (internals.glassesRoot) internals.glassesRoot.visible = true
      if (internals.avatarMesh && spec.visibility && spec.visibility.avatarVisible !== undefined) {
        internals.avatarMesh.visible = spec.visibility.avatarVisible
      }
      if (internals.hatRoot && spec.visibility && spec.visibility.hatVisible !== undefined) {
        internals.hatRoot.visible = spec.visibility.hatVisible
      }
      if (internals.accessories && spec.visibility && spec.visibility.accessoriesVisible !== undefined) {
        internals.accessories.root.visible = spec.visibility.accessoriesVisible
      }
      fit.setGlasses(spec.glasses || '')
      fit.setHat(spec.id || '', spec.transform || null)
      fit.setSprout(spec.sprout !== false)
      fit.setPose(spec.pose || { y: 0, rotZ: 0 })
      let cam
      if (spec.camera) {
        cam = { ...spec.camera }
      } else {
        const m = spec.id ? fit.measure() : null
        const size = spec.size || 700
        const b = m && m.hatBox
        const top = Math.max(b ? b.max[1] : 4.35, 4.35) + (spec.padTop ?? 0.15)
        const bottom = spec.bottom !== undefined ? spec.bottom : Math.min(b ? b.min[1] : 2.5, 2.5)
        const widthW = b ? b.size[0] : 1.9
        const h = Math.max(top - bottom, widthW * 1.05, 3.2)
        cam = { type: 'custom', angle: spec.angle || 'front', width: size, height: size, cameraHeight: 0.5, targetY: (top + bottom) / 2, viewHeight: h }
      }
      cam.clear = spec.clear || 'opaque'
      fit.setCamera(cam)
      const restore = []
      if (spec.xray) {
        internals.hatRoot.traverse((o) => {
          if (o instanceof internals.THREE.Mesh && /shell/.test(o.name)) {
            if (!o.__origMat) o.__origMat = o.material
            const m = o.__origMat.clone()
            m.transparent = true
            m.opacity = 0.28
            m.depthWrite = false
            o.material = m
            restore.push(o)
          }
        })
      }
      const png = fit.render()
      restore.forEach((o) => { o.material = o.__origMat })
      // 还原可见性
      if (internals.avatarMesh) internals.avatarMesh.visible = true
      if (internals.hatRoot) internals.hatRoot.visible = true
      if (internals.accessories) internals.accessories.root.visible = true
      fit.setPose({ y: 0, rotZ: 0 })
      return png
    },

    async snapshotQuiz() {
      fit.setHat(fit.__lastHat || '', fit.__lastTransform || null)
      return fit.snapshotQuiz()
    },

    collect(spec) {
      const { THREE, hatRoot, avatar, avatarMesh, accessories } = fit.__internals
      fit.setGlasses('')
      fit.setHat(spec.id, spec.transform)
      fit.setSprout(false)
      fit.setPose({ y: 0, rotZ: 0 })
      avatar.updateMatrixWorld(true)
      hatRoot.updateMatrixWorld(true)
      let sprout = null
      if (accessories) sprout = accessories.root.getObjectByName('sprout')
      const m = fit.measure()
      const a = fit.analyze()
      const s = fit.seat()
      const p = spec.id === 'helm-diver' ? fit.poke() : null

      // 48px 答题页口径：300×300 full → crop [0.14,0.03,0.72,0.66] → 192 → 48 圆
      const topY = 4.755 - 0.03 * 5.15
      const bottomY = topY - 0.66 * 5.15
      const halfW = 0.36 * 5.15
      const cy = (topY + bottomY) / 2
      const radius = Math.min(halfW, (topY - bottomY) / 2)
      const v = new THREE.Vector3()
      let vcount = 0, outsideRect = 0, outsideCircle = 0
      let maxY = -Infinity, minY = Infinity, maxX = -Infinity, minX = Infinity
      hatRoot.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        const attr = o.geometry.getAttribute('position')
        if (!attr) return
        for (let i = 0; i < attr.count; i += 1) {
          v.fromBufferAttribute(attr, i).applyMatrix4(o.matrixWorld)
          vcount += 1
          if (v.y > maxY) maxY = v.y
          if (v.y < minY) minY = v.y
          if (v.x > maxX) maxX = v.x
          if (v.x < minX) minX = v.x
          if (v.y > topY || v.y < bottomY || Math.abs(v.x) > halfW) outsideRect += 1
          if (Math.hypot(v.x, v.y - cy) > radius) outsideCircle += 1
        }
      })
      // 头饰顶点是否穿入正式头部参考椭球
      const quiz = {
        topY: Number(topY.toFixed(4)), bottomY: Number(bottomY.toFixed(4)), halfW: Number(halfW.toFixed(4)), radius: Number(radius.toFixed(4)),
        vcount, maxY: Number(maxY.toFixed(4)), minY: Number(minY.toFixed(4)), maxX: Number(maxX.toFixed(4)), minX: Number(minX.toFixed(4)),
        outsideRect, outsideCircle, topOver: Number(Math.max(0, maxY - topY).toFixed(4)),
        hero327TopY: 4.755, hero327Over: Number(Math.max(0, maxY - 4.755).toFixed(4))
      }

      // 逐 mesh 世界包围盒（头部相关，作为复验记录）
      const parts = {}
      hatRoot.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        const box = new THREE.Box3().setFromObject(o)
        parts[o.name] = {
          min: box.min.toArray().map((n) => Number(n.toFixed(3))),
          max: box.max.toArray().map((n) => Number(n.toFixed(3))),
          count: o.geometry.getAttribute('position').count
        }
      })

      // 随 Head 运动：pose 后头饰与嫩芽在 avatar 局部坐标下应保持零漂移（同一父节点刚性跟随）
      let follow = null
      if (sprout && hatRoot.children[0]) {
        const wrapper = hatRoot.children[0]
        const localOf = (obj) => {
          const p = new THREE.Vector3()
          obj.getWorldPosition(p)
          p.applyMatrix4(new THREE.Matrix4().copy(avatar.matrixWorld).invert())
          return p
        }
        const hat0 = localOf(wrapper)
        const spr0 = localOf(sprout)
        fit.setPose({ y: 0.06, rotZ: 0.08 })
        avatar.updateMatrixWorld(true)
        const hat1 = localOf(wrapper)
        const spr1 = localOf(sprout)
        follow = {
          pose: { y: 0.06, rotZ: 0.08 },
          hatLocalBefore: hat0.toArray().map((n) => Number(n.toFixed(4))),
          hatLocalAfter: hat1.toArray().map((n) => Number(n.toFixed(4))),
          hatDrift: Number(hat0.distanceTo(hat1).toFixed(6)),
          sproutDrift: Number(spr0.distanceTo(spr1).toFixed(6)),
          hatRootParent: hatRoot.parent?.name || '(avatar)',
          sproutParentChain: sprout.parent?.name + ' → ' + (sprout.parent?.parent?.name || 'avatar')
        }
        fit.setPose({ y: 0, rotZ: 0 })
        avatar.updateMatrixWorld(true)
      }

      // 潜水盔：壳体外穿出分析
      let diver = null
      if (spec.id === 'helm-diver') {
        diver = {
          windowAperture: null, headVerts: 0, insideShell: 0, throughWindow: 0, backOpen: 0, outsideShell: 0, outsideSamples: [],
          shell: { minZ: null, top: null, bottom: null }, hoodBackZ: null, shellBackZ: null
        }
        let win = null
        hatRoot.traverse((o) => { if (o.name === 'window-inner-seal' && !win) win = o })
        const winCenter = new THREE.Vector3(0, 3.2, 0.95)
        if (win) { win.updateMatrixWorld(true); win.getWorldPosition(winCenter) }
        let aperture = 0.6
        if (win) {
          const p = win.geometry.getAttribute('position')
          const vv = new THREE.Vector3()
          let maxR = 0
          for (let i = 0; i < p.count; i += 1) {
            vv.fromBufferAttribute(p, i).applyMatrix4(win.matrixWorld)
            const r = Math.hypot(vv.x - winCenter.x, vv.y - winCenter.y)
            if (r > maxR) maxR = r
          }
          aperture = maxR
        }
        diver.windowAperture = Number(aperture.toFixed(3))
        let shellMinZ = Infinity, shellTop = -Infinity, shellBottom = Infinity
        hatRoot.traverse((o) => {
          if (!(o instanceof THREE.Mesh) || o.name !== 'open-face-shell') return
          const p = o.geometry.getAttribute('position')
          for (let i = 0; i < p.count; i += 1) {
            v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)
            if (v.z < shellMinZ) shellMinZ = v.z
            if (v.y > shellTop) shellTop = v.y
            if (v.y < shellBottom) shellBottom = v.y
          }
        })
        diver.shell = { minZ: Number(shellMinZ.toFixed(3)), top: Number(shellTop.toFixed(3)), bottom: Number(shellBottom.toFixed(3)) }
        const restoreSides = []
        hatRoot.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return
          const mats = Array.isArray(o.material) ? o.material : [o.material]
          mats.forEach((mat) => { if (mat) { restoreSides.push([mat, mat.side]); mat.side = THREE.DoubleSide } })
        })
        const center = new THREE.Vector3(0, 3.08, 0)
        const dir = new THREE.Vector3()
        const r1 = new THREE.Raycaster()
        const pos = avatarMesh.geometry.getAttribute('position')
        for (let i = 0; i < pos.count; i += 1) {
          v.fromBufferAttribute(pos, i).applyMatrix4(avatarMesh.matrixWorld)
          if (v.y < 2.45) continue
          if (Math.hypot(v.x, v.z) > 1.15) continue
          diver.headVerts += 1
          dir.copy(v).sub(center)
          const dist = dir.length()
          dir.divideScalar(dist)
          r1.set(center, dir)
          const hits = r1.intersectObject(hatRoot, true)
          const maxHit = hits.length ? hits[hits.length - 1].distance : -1
          if (maxHit >= dist - 0.004) { diver.insideShell += 1; continue }
          if (dir.z > 0.05) {
            const t = (winCenter.z - center.z) / dir.z
            const px = center.x + dir.x * t
            const py = center.y + dir.y * t
            if (Math.hypot(px - winCenter.x, py - winCenter.y) <= aperture * 1.02) { diver.throughWindow += 1; continue }
          }
          if (dir.z < -0.05) { diver.backOpen += 1; continue }
          diver.outsideShell += 1
          if (diver.outsideSamples.length < 6) diver.outsideSamples.push([Number(v.x.toFixed(2)), Number(v.y.toFixed(2)), Number(v.z.toFixed(2))])
        }
        restoreSides.forEach(([mat, side]) => { mat.side = side })
        // 兜帽最后点 z 与壳体最后点 z
        const hood = { minZ: Infinity }
        for (let i = 0; i < pos.count; i += 1) {
          v.fromBufferAttribute(pos, i).applyMatrix4(avatarMesh.matrixWorld)
          if (v.y < 2.6 || v.y > 4.2) continue
          if (v.z < hood.minZ) hood.minZ = v.z
        }
        diver.hoodBackZ = Number(hood.minZ.toFixed(3))
        diver.shellBackZ = Number(shellMinZ.toFixed(3))
        diver.hoodInsideShellBack = hood.minZ > shellMinZ
      }

      // 嫩芽：戴前 / 卸下恢复一致性 + 随 Head
      let sproutTest = null
      if (sprout) {
        fit.setHat('')
        fit.setSprout(true)
        avatar.updateMatrixWorld(true)
        const before = fit.measure().sproutBox
        fit.setHat(spec.id, spec.transform)
        fit.setSprout(false)
        const during = fit.measure().sproutVisible
        fit.setHat('')
        fit.setSprout(true)
        const after = fit.measure().sproutBox
        sproutTest = { before, after, identical: JSON.stringify(before) === JSON.stringify(after), hiddenWhileWorn: during === false }
        // 还原到当前头饰
        fit.setHat(spec.id, spec.transform)
        fit.setSprout(false)
      }

      return { measure: m, analyze: a, seat: s, poke: p, quiz, parts, follow, diver, sproutTest }
    },

    glassesDistance(id, transform) {
      const { THREE, hatRoot, avatar } = fit.__internals
      fit.setHat(id, transform)
      fit.setGlasses('history-glasses')
      fit.setSprout(false)
      const glassesRoot = avatar.children.find((c) => c.name === 'review-glasses-root')
      if (!glassesRoot) return { error: 'no-glasses-root' }
      hatRoot.updateMatrixWorld(true)
      glassesRoot.updateMatrixWorld(true)
      const points = []
      const gv = new THREE.Vector3()
      glassesRoot.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        const attr = o.geometry.getAttribute('position')
        for (let i = 0; i < attr.count; i += 1) {
          gv.fromBufferAttribute(attr, i).applyMatrix4(o.matrixWorld)
          points.push(gv.clone())
        }
      })
      // 先用眼镜 AABB 做下界剪枝，再对候选顶点求到眼镜顶点的精确最近距离
      const gb = new THREE.Box3().setFromObject(glassesRoot)
      const boxDist = (p) => {
        const dx = Math.max(gb.min.x - p.x, 0, p.x - gb.max.x)
        const dy = Math.max(gb.min.y - p.y, 0, p.y - gb.max.y)
        const dz = Math.max(gb.min.z - p.z, 0, p.z - gb.max.z)
        return Math.hypot(dx, dy, dz)
      }
      let min = Infinity
      let worst = null
      const hv = new THREE.Vector3()
      hatRoot.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        const attr = o.geometry.getAttribute('position')
        for (let i = 0; i < attr.count; i += 1) {
          hv.fromBufferAttribute(attr, i).applyMatrix4(o.matrixWorld)
          const lb = boxDist(hv)
          if (lb >= min) continue
          for (const p of points) {
            const d = hv.distanceTo(p)
            if (d < min) { min = d; worst = { hat: [Number(hv.x.toFixed(3)), Number(hv.y.toFixed(3)), Number(hv.z.toFixed(3))], glasses: [Number(p.x.toFixed(3)), Number(p.y.toFixed(3)), Number(p.z.toFixed(3))], hatMesh: o.name } }
          }
        }
      })
      const m = fit.measure()
      fit.setGlasses('')
      return { glassesVertices: points.length, glassesBox: m.glassesBox, minDistance: min === Infinity ? null : Number(min.toFixed(4)), contact: min < 0.01, worst }
    }
  }
})

const measurements = {
  schema: 'xingya-headwear-batch1/measurements/v1',
  generatedAt: new Date().toISOString(),
  harness: {
    url: URL,
    baseGlb: 'assets/xingya-base.glb',
    baseGlbSha256: 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51',
    maskPngSha256: 'ab3e2dc808cc9492d111b19c8282f1f330b0b73fd9b06bd96d1d308e216ab2f8',
    mount: [0, MOUNT_Y, 0],
    baseScale: BASE_SCALE,
    baseModel: 'feat/xingya-v1-enhance@5041575 src/v3 (catalog/look-adapter/wearables/model-character/appearance/state)',
    quizCrop: [0.14, 0.03, 0.72, 0.66],
    quizTopWorldY: 4.6005,
    hero327TopWorldY: 4.755
  },
  baseline: null,
  items: {}
}

// 裸头基准
const baseShot = async (name, spec) => {
  const png = await page.evaluate((spec) => window.__review.renderSpec(spec), spec)
  fs.writeFileSync(path.join(SHOTS, 'base', name), Buffer.from(png.split(',')[1], 'base64'))
}
await baseShot('base-front.png', { id: '', sprout: true, size: 640, angle: 'front' })
await baseShot('base-side45.png', { id: '', sprout: true, size: 640, angle: 'side45' })
await baseShot('base-side.png', { id: '', sprout: true, size: 640, angle: 'side' })
await baseShot('base-sprout-hidden.png', { id: '', sprout: false, size: 640, angle: 'front' })
measurements.baseline = await page.evaluate(() => {
  const fit = window.__fit
  fit.setHat('')
  fit.setGlasses('')
  fit.setSprout(true)
  const m = fit.measure()
  const { avatarMesh, accessories, THREE, hatRoot } = fit.__internals
  const pos = avatarMesh.geometry.getAttribute('position')
  const v = new THREE.Vector3()
  let meshTop = 0
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i).applyMatrix4(avatarMesh.matrixWorld)
    if (v.y > meshTop) meshTop = v.y
  }
  const sprout = accessories.root.getObjectByName('sprout')
  const box = new THREE.Box3().setFromObject(sprout)
  return {
    avatarBox: m.avatarBox,
    avatarMeshTopY: Number(meshTop.toFixed(4)),
    avatarMeshVertices: pos.count,
    sproutBox: m.sproutBox,
    sproutVisible: sprout?.visible,
    sproutName: sprout?.name,
    sproutParent: sprout?.parent?.name,
    avatarMeshName: avatarMesh?.name,
    avatarChildren: fit.__internals.avatar.children.map((c) => c.name)
  }
})
console.log('baseline', JSON.stringify(measurements.baseline))

const savePng = (rel, dataUrl) => {
  const file = path.join(SHOTS, rel)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'))
  return 'screenshots/' + rel
}

for (const item of ITEMS) {
  const id = item.id
  const rec = { id, cn: item.cn, baseTransform: item.base, finalTransform: item.final, adjusted: JSON.stringify(item.base) !== JSON.stringify(item.final), screenshots: {}, metrics: {} }
  console.log('== ' + id)
  // ---- 数值 ----
  rec.metrics.before = await page.evaluate((spec) => window.__review.collect(spec), { id, transform: item.base })
  rec.metrics.after = rec.adjusted
    ? await page.evaluate((spec) => window.__review.collect(spec), { id, transform: item.final })
    : rec.metrics.before
  rec.metrics.glassesAfter = await page.evaluate(({ id, t }) => window.__review.glassesDistance(id, t), { id, t: item.final })
  if (rec.adjusted) {
    rec.metrics.glassesBefore = await page.evaluate(({ id, t }) => window.__review.glassesDistance(id, t), { id, t: item.base })
  }
  console.log('   after box y[' + rec.metrics.after.measure.hatBox.min[1] + ',' + rec.metrics.after.measure.hatBox.max[1] + '] quizTopOver', rec.metrics.after.quiz.topOver, 'heroOver', rec.metrics.after.quiz.hero327Over,
    'analyze below', rec.metrics.after.analyze.belowHoodCount, 'maxEmbed', rec.metrics.after.analyze.maxEmbed, 'glassesMinDist', rec.metrics.glassesAfter.minDistance)

  // ---- 全宽 360/375/430 × front/45/side（正式 full/hero 机位，含全部几何） ----
  for (const [angle, key] of ANGLES) {
    for (const w of WIDTHS) {
      const spec = { id, transform: item.final, sprout: false, glasses: '', camera: { type: 'hero', angle, width: w, height: w, clear: 'opaque' } }
      const png = await page.evaluate((s) => window.__review.renderSpec(s), spec)
      rec.screenshots[`full_${key}_${w}`] = savePng(`full/${id}/${id}-${key}-${w}.png`, png)
    }
  }
  // ---- 720 近景（正面/45/侧面，改后；改前仅 ADJUSTED 另存） ----
  for (const [angle, key] of ANGLES) {
    const png = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.final, sprout: false, glasses: '', size: 700, angle })
    rec.screenshots[`closeup_${key}`] = savePng(`closeup/${id}-${key}.png`, png)
    if (rec.adjusted) {
      const pB = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.base, sprout: false, glasses: '', size: 700, angle })
      rec.screenshots[`before_${key}`] = savePng(`before-after/${id}-${key}-before.png`, pB)
      const pA = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.final, sprout: false, glasses: '', size: 700, angle })
      rec.screenshots[`after_${key}`] = savePng(`before-after/${id}-${key}-after.png`, pA)
    }
  }
  // ---- 答题页快照 192 / hero327 ----
  const quiz192 = await page.evaluate(async ({ id, t }) => {
    const fit = window.__fit
    fit.setGlasses('')
    fit.setHat(id, t)
    fit.setSprout(false)
    return fit.snapshotQuiz()
  }, { id, t: item.final })
  savePng(`48px/${id}-192.png`, quiz192)
  const hero = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.final, sprout: false, glasses: '', camera: { type: 'hero', angle: 'front', width: 327, height: 327, clear: 'opaque' } })
  savePng(`48px/${id}-hero327.png`, hero)
  // ---- 嫩芽：戴前 / 戴帽隐藏 / 戴帽但强制显示（证据） / 卸下恢复 ----
  const sproutStates = [
    ['bare-sprout', { id: '', sprout: true }],
    ['hat-sprout-hidden', { id, transform: item.final, sprout: false }],
    ['hat-sprout-visible-evidence', { id, transform: item.final, sprout: true }],
    ['removed-restored', { id: '', sprout: true }]
  ]
  for (const [name, spec] of sproutStates) {
    const png = await page.evaluate((s) => window.__review.renderSpec(s), { ...spec, glasses: '', size: 480, angle: 'front' })
    savePng(`sprout/${id}-${name}.png`, png)
  }
  // ---- 眼镜 coexist（history-glasses，正式眼镜件）；潜水盔按互斥规则为清除后状态 ----
  for (const angle of ['front', 'side45']) {
    const glasses = id === 'helm-diver' ? '' : 'history-glasses'
    const png = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.final, sprout: false, glasses, size: 480, angle })
    savePng(`glasses/${id}-${angle === 'front' ? 'front' : '45'}.png`, png)
  }
  if (id === 'helm-diver') {
    // 改前：戴盔未清眼镜（错误状态证据）；改后：按互斥规则清空眼镜（正常状态）
    const pB = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.base, sprout: false, glasses: 'history-glasses', size: 640, angle: 'front' })
    savePng('glasses/helm-diver-with-glasses-before.png', pB)
    const pB45 = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.base, sprout: false, glasses: 'history-glasses', size: 640, angle: 'side45' })
    savePng('glasses/helm-diver-with-glasses-before-45.png', pB45)
    const pA = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.final, sprout: false, glasses: '', size: 640, angle: 'front' })
    savePng('glasses/helm-diver-glasses-cleared-after.png', pA)
    // 壳体单看：后视 / 45 / 侧；xray 看内腔
    for (const [angle, name] of [['front', 'shell-front'], [Math.PI, 'shell-back'], ['side', 'shell-side']]) {
      const png = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.final, sprout: false, glasses: '', camera: { type: 'custom', angle, width: 640, height: 640, targetY: 3.25, viewHeight: 3.5, cameraHeight: 0.35, clear: 'opaque' }, visibility: { avatarVisible: false, accessoriesVisible: false } })
      savePng(`issues/helm-diver-${name}.png`, png)
    }
    for (const [angle, name] of [['side45', 'xray-45'], ['side', 'xray-side']]) {
      const png = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.final, sprout: false, glasses: '', xray: true, camera: { type: 'custom', angle, width: 640, height: 640, targetY: 3.25, viewHeight: 3.5, cameraHeight: 0.35, clear: 'opaque' } })
      savePng(`issues/helm-diver-${name}.png`, png)
    }
    const pBack = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.final, sprout: false, glasses: '', camera: { type: 'custom', angle: Math.PI, width: 640, height: 640, targetY: 3.25, viewHeight: 3.9, cameraHeight: 0.3, clear: 'opaque' } })
    savePng('issues/helm-diver-back.png', pBack)
  }
  // 随 Head 姿态测试截图（仅俯仰/侧倾最大件留证：火箭、潜水盔）
  if (id === 'hat-rocket' || id === 'helm-diver') {
    const png = await page.evaluate((s) => window.__review.renderSpec(s), { id, transform: item.final, sprout: false, glasses: '', size: 480, angle: 'front', pose: { y: 0.06, rotZ: 0.08 } })
    savePng(`issues/${id}-pose-tilt.png`, png)
  }
  measurements.items[id] = rec
}

measurements.renderErrors = errors
fs.writeFileSync(path.join(OUT, 'measurements.json'), JSON.stringify(measurements, null, 2))
console.log('errors', errors.length, errors.slice(0, 5).join(' | '))
await browser.close()
console.log('done; wrote', path.join(OUT, 'measurements.json'))
