import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { HAT_DESIGNS, HAT_3D_IDS } from '../src/v3/legacy-hat-design.js'
import { buildHatLegacyModel } from '../src/v3/legacy-hat-models.js'
import { WearableRig } from '../src/v3/wearables.js'

const EXPECTED_IDS = [
  'hat-beret', 'hat-crown', 'hat-phones', 'hat-hood',
  'hat-beret2', 'headband-bunny', 'headset-cat', 'helm-knight'
]

function build(id) {
  const object = buildHatLegacyModel({ id })
  object.updateMatrixWorld(true)
  return object
}

function meshes(object) {
  const result = []
  object.traverse((child) => { if (child.isMesh) result.push(child) })
  return result
}

function worldBox(object) {
  return new THREE.Box3().setFromObject(object)
}

function disposeObject(object) {
  const geometries = new Set()
  const materials = new Set()
  meshes(object).forEach((mesh) => {
    geometries.add(mesh.geometry)
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    list.forEach((mat) => materials.add(mat))
  })
  geometries.forEach((geometry) => geometry.dispose())
  materials.forEach((material) => material.dispose())
  // 模拟接入层误重复释放；Three.js 的 dispose 事件可重复发送，但不能访问已销毁 GL 状态。
  assert.doesNotThrow(() => {
    geometries.forEach((geometry) => geometry.dispose())
    materials.forEach((material) => material.dispose())
  })
  return { geometries, materials }
}

test('八顶旧帽参数完整，ID 与根节点语义一致', () => {
  assert.deepEqual([...HAT_3D_IDS].sort(), [...EXPECTED_IDS].sort())
  for (const id of EXPECTED_IDS) {
    const fit = HAT_DESIGNS[id]
    assert.ok(fit, id)
    assert.equal(fit.anchor, 'crown', id)
    assert.equal(fit.slot, 'headwear', id)
    assert.equal(fit.visibility, 'head', id)
    assert.equal(fit.position.length, 3, id)
    assert.equal(fit.rotation.length, 3, id)
    assert.deepEqual(fit.scale, [1, 1, 1], id)
    assert.match(fit.color, /^#[0-9a-f]{6}$/i, id)
    assert.ok(fit.caveat.length > 20, `${id} 必须记录贴合限制`)
    assert.equal(fit.hidesSprout, false, id)
    assert.equal(fit.hidesBaseHood, false, id)

    const object = build(id)
    assert.equal(object.name, `wear-${id}`)
    assert.equal(object.userData.itemId, id)
    assert.equal(object.userData.anchor, 'crown')
    assert.equal(object.userData.slot, 'headwear')
    assert.equal(object.userData.visibility, 'head')
    assert.equal(object.userData.color, fit.color)
    assert.equal(object.userData.caveat, fit.caveat)
    assert.equal(object.userData.hidesSprout, false)
    assert.equal(object.userData.hidesBaseHood, false)
    assert.equal(object.userData.fit, fit)
    assert.deepEqual(object.position.toArray(), fit.position)
    assert.ok(meshes(object).length >= 4, `${id} 应有多个可识别部件`)
  }
  assert.equal(HAT_DESIGNS['hat-hood'].integrationDecision, 'pending-base-hood')
  assert.equal(HAT_DESIGNS['helm-knight'].integrationDecision, 'pending-base-hood')
})

test('两款贝雷帽颜色与格纹识别不同，出芽口是真实开孔', () => {
  const red = build('hat-beret')
  const plaid = build('hat-beret2')
  assert.equal(HAT_DESIGNS['hat-beret'].color, '#c85b58')
  assert.equal(HAT_DESIGNS['hat-beret2'].color, '#29476f')
  assert.ok(red.getObjectByName('beret-small-stem'))
  assert.ok(plaid.getObjectByName('beret-small-stem'))
  assert.ok(plaid.getObjectByName('beret2-light-cross-0'))
  assert.ok(meshes(plaid).some((mesh) => mesh.name.startsWith('beret-plaid-')))

  for (const id of ['hat-beret', 'hat-beret2']) {
    const object = build(id)
    const dome = object.getObjectByName(`${id}-dome-true-sprout-hole`)
    assert.ok(dome, id)
    const position = dome.geometry.attributes.position
    const fit = HAT_DESIGNS[id]
    const holeY = Math.sqrt(1 - (fit.sproutHoleRadius / fit.radiusX) ** 2) * fit.radiusY
    let boundaryVertices = 0
    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index)
      const y = position.getY(index)
      const z = position.getZ(index)
      assert.ok(x * x + z * z > 0.01, `${id} 帽顶不能被顶点封死`)
      const ellipseRadius = Math.hypot(x / fit.radiusX, z / fit.radiusZ) * fit.radiusX
      if (Math.abs(y - holeY) < 1e-4 &&
          Math.abs(ellipseRadius - fit.sproutHoleRadius) < 1e-3) {
        boundaryVertices += 1
      }
    }
    assert.ok(boundaryVertices >= 24, `${id} 缺少真实孔洞边缘`)
    assert.ok(fit.sproutHoleRadius >= 0.18)
  }
})

test('三尖金冠沿前弧排列，不形成遮住眼睛的整圈高冠', () => {
  const crown = build('hat-crown')
  for (let index = 1; index <= 3; index += 1) {
    assert.ok(crown.getObjectByName(`crown-point-${index}`))
    assert.ok(crown.getObjectByName(`crown-triangular-spike-${index}`))
  }
  assert.ok(crown.getObjectByName('crown-center-gem'))
  const center = crown.getObjectByName('crown-point-2')
  const side = crown.getObjectByName('crown-point-1')
  assert.ok(center.position.y === side.position.y)
  const centerGeometry = crown.getObjectByName('crown-triangular-spike-2').geometry
  centerGeometry.computeBoundingBox()
  assert.ok(centerGeometry.boundingBox.max.y > 0.40)
  const box = worldBox(crown)
  assert.ok(box.min.y > 3.75, '冠圈应位于前额/帽兜上部，不能压到眉眼')
  assert.ok(box.min.z > 0.25, '冠齿应主要位于前侧')
})

test('两款耳机左右耳罩外置且对称，浅蓝款与猫耳款特征明确', () => {
  for (const [id, prefix] of [['hat-phones', 'phones'], ['headset-cat', 'cat']]) {
    const object = build(id)
    const fit = HAT_DESIGNS[id]
    for (const side of [-1, 1]) {
      const cup = object.getObjectByName(`${prefix}-ear-cup-${side}`)
      const anchor = object.getObjectByName(`${prefix}-anchor-${side}`)
      assert.ok(cup && anchor, `${id}/${side}`)
      const cupWorld = cup.getWorldPosition(new THREE.Vector3())
      const anchorWorld = anchor.getWorldPosition(new THREE.Vector3())
      assert.ok(Math.abs(anchorWorld.x - side * 0.65) < 1e-6)
      assert.ok(Math.abs(anchorWorld.y - 3.30) < 1e-6)
      assert.ok(anchorWorld.z >= 0.15 && anchorWorld.z <= 0.35)
      assert.ok(cupWorld.x * side >= 0.79, `${id} 耳罩不能埋在 x=0.65 的帽兜内`)
      assert.ok(cupWorld.z >= 0.15 && cupWorld.z <= 0.40)
      assert.ok(cupWorld.y >= 3.2 && cupWorld.y <= 3.5)
      assert.equal(cup.position.x, side * fit.cupX)
    }
    assert.ok(object.getObjectByName(`${prefix}-over-crown-band`) ||
      object.getObjectByName('cat-headset-band'))
  }
  assert.equal(HAT_DESIGNS['hat-phones'].color, '#86c9e8')
  assert.ok(build('headset-cat').getObjectByName('cat-outer-triangle--1'))
  assert.ok(build('headset-cat').getObjectByName('cat-outer-triangle-1'))
  assert.ok(build('headset-cat').getObjectByName('cat-pink-inner-triangle-1'))
})

test('兔耳发箍有长耳和粉色内耳，猫耳为独立三角结构', () => {
  const bunny = build('headband-bunny')
  assert.ok(bunny.getObjectByName('bunny-covered-headband'))
  for (const side of [-1, 1]) {
    assert.ok(bunny.getObjectByName(`bunny-outer-ear-${side}`))
    assert.ok(bunny.getObjectByName(`bunny-pink-inner-ear-${side}`))
    const ear = bunny.getObjectByName(`bunny-ear-${side}`)
    assert.ok(ear.position.y + HAT_DESIGNS['headband-bunny'].position[1] > 4.1)
  }
  const bunnyBox = worldBox(bunny)
  assert.ok(bunnyBox.max.y <= 4.755)
  assert.ok(bunnyBox.min.y >= 3.55)
})

test('hat-hood 是开放前脸的外叠壳，不用大直筒或封脸面板', () => {
  const hood = build('hat-hood')
  assert.ok(hood.getObjectByName('hood-open-face-thick-rim'))
  assert.ok(hood.getObjectByName('hood-back-and-side-shell-open-front'))
  assert.equal(hood.getObjectByName('hood-face-covering-panel'), undefined)
  const rim = hood.getObjectByName('hood-open-face-thick-rim')
  const curve = rim.geometry.parameters.path
  assert.equal(curve.closed, true)
  const points = curve.getPoints(80)
  const top = points.reduce((a, b) => a.y > b.y ? a : b)
  const bottom = points.reduce((a, b) => a.y < b.y ? a : b)
  assert.ok(top.y > 0.20, '帽兜开口上缘应位于前额上方')
  assert.ok(bottom.y < -0.9, '开口下缘可到下颌，但不应横贯眼睛')
  for (const point of points) {
    if (point.y > -0.20) assert.ok(point.z > 0.20, '上半开口应露出面部，而不是盖住眼睛')
  }
  const box = worldBox(hood)
  assert.ok(box.min.y >= 2.55, '固定帽兜不应延伸到胸口以下')
  assert.ok(box.max.y <= 4.755)
})

test('骑士盔保留灰蓝盔壳、额带、金饰与红缨，不封眼且不超取景', () => {
  const knight = build('helm-knight')
  for (const name of [
    'knight-dome-true-sprout-hole', 'knight-dark-front-band',
    'knight-silver-brow-stripe', 'knight-gold-forehead-boss', 'knight-red-plume'
  ]) assert.ok(knight.getObjectByName(name), name)
  for (const side of [-1, 1]) assert.ok(knight.getObjectByName(`knight-cheek-guard-${side}`))
  const box = worldBox(knight)
  assert.ok(box.min.y >= 2.85, `护颊不应落到肩部：${box.min.y}`)
  assert.ok(box.min.y > 3.0, `盔体任何部分都不应遮住眼睛：${box.min.y}`)
  assert.ok(box.max.y <= 4.755, `红缨超出全身取景：${box.max.y}`)
  assert.ok(box.max.z <= 1.05, `额饰异常前伸：${box.max.z}`)
  const dome = knight.getObjectByName('knight-dome-true-sprout-hole')
  const position = dome.geometry.attributes.position
  const fit = HAT_DESIGNS['helm-knight']
  const thetaStart = Math.asin(fit.sproutHoleRadius / fit.radiusX)
  const holeY = Math.cos(thetaStart) * fit.radiusY
  let edge = 0
  for (let index = 0; index < position.count; index += 1) {
    const localY = position.getY(index) * dome.scale.y
    if (Math.abs(localY - holeY) < 1e-4) edge += 1
  }
  assert.ok(edge >= 24, '骑士盔必须有真实出芽孔')
})

test('全部模型顶点有限、索引有效、包围盒可计算且尺寸合理', () => {
  for (const id of EXPECTED_IDS) {
    const object = build(id)
    for (const mesh of meshes(object)) {
      const geometry = mesh.geometry
      const position = geometry.attributes.position
      assert.ok(position && position.count > 0, `${id}/${mesh.name} 缺少位置顶点`)
      for (const value of position.array) {
        assert.ok(Number.isFinite(value), `${id}/${mesh.name} 存在非有限顶点`)
      }
      if (geometry.index) {
        for (const index of geometry.index.array) {
          assert.ok(index < position.count, `${id}/${mesh.name} 索引越界`)
        }
      }
      geometry.computeBoundingBox()
      assert.ok(geometry.boundingBox && Number.isFinite(geometry.boundingBox.min.x))
      geometry.computeBoundingSphere()
      assert.ok(Number.isFinite(geometry.boundingSphere.radius))
      const materialList = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const mat of materialList) {
        assert.ok(mat && mat.isMaterial, `${id}/${mesh.name} 材质无效`)
      }
    }
    const box = worldBox(object)
    assert.ok(Number.isFinite(box.min.x) && Number.isFinite(box.max.z), id)
    const size = box.getSize(new THREE.Vector3())
    assert.ok(size.x > 0.2 && size.y > 0.15 && size.z > 0.1, `${id} 包围盒尺寸异常`)
    assert.ok(box.min.y >= 2.55, `${id} 不应进入身体/地面：${box.min.y}`)
    assert.ok(box.max.y <= 4.755, `${id} 超过取景上界：${box.max.y}`)
  }
})

test('同槽替换与清空释放几何/材质，未知 ID 返回 null', () => {
  assert.equal(buildHatLegacyModel('not-a-hat'), null)
  assert.equal(buildHatLegacyModel(null), null)
  const rig = new WearableRig()
  const tracked = []
  for (const id of EXPECTED_IDS) {
    const item = { id, slot: 'headwear', visibility: 'head' }
    rig.applyLook({ headwear: id })
    const object = rig.root.getObjectByName(`wear-${id}`)
    assert.ok(object, id)
    assert.equal(object.userData.anchor, 'crown')
    const resources = { geometries: new Set(), materials: new Set(), events: new Set() }
    meshes(object).forEach((mesh) => {
      resources.geometries.add(mesh.geometry)
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      list.forEach((mat) => resources.materials.add(mat))
    })
    for (const geometry of resources.geometries) {
      geometry.addEventListener('dispose', () => resources.events.add(geometry))
    }
    for (const mat of resources.materials) {
      mat.addEventListener('dispose', () => resources.events.add(mat))
    }
    tracked.push({ id, rig, object, resources })
    if (tracked.length > 1) {
      const previous = tracked[tracked.length - 2]
      assert.equal(rig.root.getObjectByName(`wear-${previous.id}`), undefined)
      assert.deepEqual(previous.resources.events,
        new Set([...previous.resources.geometries, ...previous.resources.materials]))
    }
  }
  rig.dispose()
  rig.dispose()
  assert.equal(rig.root.children.length, 0)
  const last = tracked.at(-1)
  assert.deepEqual(last.resources.events,
    new Set([...last.resources.geometries, ...last.resources.materials]))
  for (const { object } of tracked) assert.doesNotThrow(() => object.updateMatrixWorld(true))
})

test('独立 dispose 可重复执行且不共享跨件几何或材质', () => {
  const a = build('hat-beret')
  const b = build('hat-beret2')
  const aResources = disposeObject(a)
  const bResources = disposeObject(b)
  for (const geometry of aResources.geometries) {
    assert.ok(!bResources.geometries.has(geometry))
  }
  for (const material of aResources.materials) {
    assert.ok(!bResources.materials.has(material))
  }
})
