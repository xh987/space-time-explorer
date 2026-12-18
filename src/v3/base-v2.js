/**
 * Base v2 运行时：加载重建 GLB、收集固定 socket、重定向旧商品。
 * 旧商品根坐标是 normalized-avatar 根空间；bind 姿态下保持其世界变换，
 * 因此不会因为换父节点而发生二次位移。动画后随 socket 父级运动。
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { SOCKET_MAP } from './base-sockets.js'

const ITEM_SOCKET = {
  'hat-cap': 'hat', 'hat-graduate': 'hat',
  'back-pack': 'backpack',
  'glass-round': 'glasses', 'glass-square': 'glasses', 'glass-sun': 'glasses',
  'glove-ring': 'fingerRingL', 'ear-stud': 'earringL'
}
const EARS = new Set(['ear-stud', 'ear-hoop', 'ear-wing', 'ear-chain', 'ear-peak', 'ear-day300'])
const SHOES = new Set(['shoe-sneaker', 'shoe-boot', 'shoe-tall'])
const SUBJECT_HATS = new Set(['history-cap', 'geography-hat', 'morality-beret', 'biology-leafhat', 'chemistry-beret'])
// 通用头饰根节点原本位于 y=4.02；reparent 后以下是相对 hat(4.00,0,0.02)
// 的最终局部坐标，不是再次叠加的世界坐标。帽兜外壳顶约 4.136。
const SUBJECT_HAT_FIT = Object.freeze({
  'history-cap': { position: [0, 0.24, -0.02], hideSprout: true, seat: [0.57, 0.18, 0.55] },
  'geography-hat': { position: [0, 0.16, 0.00], crownScaleXZ: 1.38, hideSprout: true, seat: [0.62, 0.17, 0.60] },
  'morality-beret': { position: [0, 0.24, -0.01], hideSprout: true, seat: [0.58, 0.17, 0.55] },
  'biology-leafhat': { position: [0, 0.24, 0.00], hideSprout: true, seat: [0.58, 0.18, 0.55] },
  'chemistry-beret': { position: [0, 0.24, -0.01], hideSprout: true, seat: [0.58, 0.17, 0.55] }
})
const SUBJECT_HAT_COLORS = Object.freeze({
  'history-cap': '#5f9e83', 'geography-hat': '#5c9fbd', 'morality-beret': '#d18475',
  'biology-leafhat': '#72a96b', 'chemistry-beret': '#8c7eb6'
})

/** 帽兜比 v1 更高更圆：补一个同色浅帽座填充帽冠与帽兜顶面之间的空隙。 */
function addHoodSeat(object, id, fit) {
  const geometry = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)
  const material = new THREE.MeshStandardMaterial({
    color: SUBJECT_HAT_COLORS[id], roughness: 0.86, metalness: 0.01
  })
  const seat = new THREE.Mesh(geometry, material)
  seat.name = `v2-hood-seat-${id}`
  seat.scale.fromArray(fit.seat)
  seat.position.set(0, -0.14, -0.02)
  seat.castShadow = true
  object.add(seat)
  object.userData.v2Seat = { scale: fit.seat, localPosition: seat.position.toArray() }
}

/** 与 wearables.outfitColor 保持一致；放在这里避免适配器反向依赖整个商品系统。 */
export const TOP_DYE_COLORS = Object.freeze({
  'history-robe': '#5f9e83',
  'geography-jacket': '#5c9fbd',
  'morality-vest': '#d18475',
  'biology-coat': '#72a96b',
  'chemistry-robe': '#8c7eb6',
  'top-robe': '#7661b8',
  'top-jacket': '#d67b50'
})

const originalVertexColors = new WeakMap()

/**
 * 用 GLB 的 _DYE_ROLE（加载后为 _dye_role）重建衣身 COLOR_0。
 * role=1 主衣身，2 深色镶边，3 浅色袖口/镶边；0 与其余顶点原样保留。
 * color=null 恢复模型原始配色。重复调用不会在上一次结果上继续相乘。
 */
export function applyBaseTopColor(base, color) {
  if (!base?.root) throw new Error('applyBaseTopColor 需要 loadBaseV2 返回的 base')
  const reset = color == null
  const main = reset ? null : new THREE.Color(color)
  const dark = main?.clone().multiplyScalar(0.72)
  const light = main?.clone().lerp(new THREE.Color('#fff9e8'), 0.32)
  let affectedVertices = 0
  let meshes = 0
  base.root.traverse((object) => {
    if (!object.isMesh) return
    const geometry = object.geometry
    const colorAttribute = geometry?.getAttribute('color')
    const roles = geometry?.getAttribute('_dye_role')
    if (!colorAttribute || !roles) return
    const count = Math.min(colorAttribute.count, roles.count)
    let colors = colorAttribute
    if (!(colors.array instanceof Float32Array)) {
      const normalizedScale = colors.normalized ? (colors.array instanceof Uint8Array ? 255 : 65535) : 1
      const values = new Float32Array(colors.count * 3)
      for (let i = 0; i < colors.count; i++) {
        values[i * 3] = colors.getX(i) / normalizedScale
        values[i * 3 + 1] = colors.getY(i) / normalizedScale
        values[i * 3 + 2] = colors.getZ(i) / normalizedScale
      }
      colors = new THREE.BufferAttribute(values, 3)
      geometry.setAttribute('color', colors)
    }
    let original = originalVertexColors.get(geometry)
    if (!original) {
      original = new Float32Array(colors.array)
      originalVertexColors.set(geometry, original)
    }
    let touched = false
    for (let i = 0; i < count; i++) {
      const role = roles.getX(i)
      if (role < 1 || role > 3) continue
      const palette = role === 1 ? main : role === 2 ? dark : light
      if (!reset && !palette) continue
      colors.setXYZ(
        i,
        reset ? original[i * 3] : palette.r,
        reset ? original[i * 3 + 1] : palette.g,
        reset ? original[i * 3 + 2] : palette.b
      )
      touched = true
      affectedVertices += 1
    }
    if (touched) {
      colors.needsUpdate = true
      meshes += 1
    }
  })
  base.root.updateMatrixWorld(true)
  base.userData ||= {}
  base.userData.topDyeColor = reset ? null : new THREE.Color(color).getHexString()
  return { color: base.userData.topDyeColor, affectedVertices, meshes }
}

export function resetBaseTopColor(base) {
  return applyBaseTopColor(base, null)
}

/** 正式场景默认仍为 v1；v2 需显式选择。非法值也回退 v1。 */
export function resolveBaseAsset(version = 'v1') {
  return version === 'v2' ? '/static/xingya-base-v2.glb' : '/static/xingya-base.glb'
}

export async function loadBaseV2(url = '/static/xingya-base-v2.glb') {
  const gltf = await new GLTFLoader().loadAsync(url)
  const root = gltf.scene
  root.name = 'normalized-avatar-v2'
  const sockets = new Map()
  const bones = new Map()
  root.traverse((object) => {
    if (object.userData?.socket || SOCKET_MAP[object.name]) {
      const name = object.userData.socket || object.name
      if (SOCKET_MAP[name]) sockets.set(name, object)
    }
    if (object.isBone) bones.set(object.name, object)
    if (object.isSkinnedMesh) {
      // v1 手绘脸的碎片 UV 不宜接收实时自阴影，否则会出现条纹状明暗；
      // 身体、衣物和其他部件仍保持原有阴影。
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      const frozenFace = materials.some(material => material?.name === 'XingyaV1FaceUV')
      object.castShadow = !frozenFace
      object.receiveShadow = !frozenFace
      object.frustumCulled = false
    }
  })
  for (const name of Object.keys(SOCKET_MAP)) {
    if (!sockets.has(name)) throw new Error(`v2 GLB 缺少 socket：${name}`)
  }
  const box = new THREE.Box3().setFromObject(root)
  if (Math.abs(box.min.y) > 0.02) root.position.y -= box.min.y
  root.updateMatrixWorld(true)
  return { gltf, root, sockets, bones }
}

function worldToParent(object, parent) {
  parent.updateWorldMatrix(true, false)
  const inverse = parent.matrixWorld.clone().invert()
  object.matrixWorld.decompose(object.position, object.quaternion, object.scale)
  object.matrix.copy(object.matrixWorld)
  object.matrix.premultiply(inverse)
  object.matrix.decompose(object.position, object.quaternion, object.scale)
  object.matrixAutoUpdate = true
}

function reparentPreserveWorld(object, parent) {
  object.updateWorldMatrix(true, false)
  parent.updateWorldMatrix(true, false)
  const world = object.matrixWorld.clone()
  parent.attach(object)
  object.matrix.copy(world).premultiply(parent.matrixWorld.clone().invert())
  object.matrix.decompose(object.position, object.quaternion, object.scale)
  object.matrixAutoUpdate = true
}

function fitBackpackStraps(object, base) {
  // 旧肩带/调节扣按 v1 轮廓烘焙，整套隐藏；v2 新肩带从包体锚点沿外套表面生成。
  for (const child of object.children) {
    if (child.name.startsWith('shoulder-strap-') || child.name.startsWith('strap-adjuster-')) child.visible = false
  }
  object.updateWorldMatrix(true, false)
  base.root.updateMatrixWorld(true)
  const surfaces = []
  base.root.traverse((child) => {
    if (!child.isMesh) return
    if (child.name === 'body_1' || /^skinned-(upperArm|elbow)[LR]$/.test(child.name)) surfaces.push(child)
  })
  const raycaster = new THREE.Raycaster()
  const origin = new THREE.Vector3()
  const direction = new THREE.Vector3()
  const normalMatrix = new THREE.Matrix3()
  const strapRadius = 0.026
  const surfaceOffset = strapRadius + 0.009

  function hitSurface(start, dir) {
    raycaster.set(start, dir.clone().normalize())
    raycaster.far = 4
    const hit = raycaster.intersectObjects(surfaces, false)[0]
    if (!hit?.face) return null
    const normal = hit.face.normal.clone().applyMatrix3(normalMatrix.getNormalMatrix(hit.object.matrixWorld)).normalize()
    return { point: hit.point.clone(), normal, object: hit.object.name }
  }
  function front(x, y) {
    const hit = hitSurface(origin.set(x, y, 2), direction.set(0, 0, -1))
    if (hit) return hit
    return { point: new THREE.Vector3(x, y, 0.25), normal: new THREE.Vector3(0, 0, 1), object: 'fallback-front' }
  }
  function back(x, y) {
    const hit = hitSurface(origin.set(x, y, -2), direction.set(0, 0, 1))
    if (hit) return hit
    return { point: new THREE.Vector3(x, y, -0.24), normal: new THREE.Vector3(0, 0, -1), object: 'fallback-back' }
  }
  function top(x, z) {
    const hit = hitSurface(origin.set(x, 3.2, z), direction.set(0, -1, 0))
    if (hit) return hit
    return { point: new THREE.Vector3(x, 2.70, z), normal: new THREE.Vector3(0, 1, 0), object: 'fallback-top' }
  }
  function toPackLocal(hit) {
    const world = hit.point.clone().addScaledVector(hit.normal, surfaceOffset)
    return { world, local: object.worldToLocal(world.clone()), surfacePoint: hit.point.clone(), normal: hit.normal.clone(), surface: hit.object }
  }

  const material = new THREE.MeshStandardMaterial({ color: '#493a31', roughness: 0.82 })
  const buckleMaterial = new THREE.MeshStandardMaterial({ color: '#d0ae67', metalness: 0.35, roughness: 0.38 })
  const fitReport = []
  for (const side of [-1, 1]) {
    const tag = side > 0 ? 'L' : 'R'
    const samples = []
    const add = (hit) => { const sample = toPackLocal(hit); samples.push(sample); return sample }
    // 从包顶 → 后背 → 肩顶 → 前胸 → 腰侧 → 包底，形成连续受力路径。
    samples.push({ local: new THREE.Vector3(side * 0.25, 0.24, 0.145), world: object.localToWorld(new THREE.Vector3(side * 0.25, 0.24, 0.145)), normal: new THREE.Vector3(0, 0, 1), surface: 'pack-top-anchor' })
    add(back(side * 0.32, 2.50))
    // 靠内的三个点落在外套顶帽范围内；外侧由肩袖交点接续，避免射线落到腰侧。
    add(top(side * 0.32, -0.20))
    add(top(side * 0.39, 0))
    add(top(side * 0.43, 0.16))
    const frontSamples = [
      [0.40, 2.52], [0.39, 2.38], [0.37, 2.22], [0.36, 2.06], [0.345, 1.91]
    ]
    for (const [x, y] of frontSamples) add(front(side * x, y))
    const strap = new THREE.Group()
    strap.name = `v2-shoulder-strap-${tag}`
    const curve = new THREE.CatmullRomCurve3(samples.map(s => s.local), false, 'centripetal', 0.35)
    const shoulder = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, strapRadius, 8, false), material)
    shoulder.name = `v2-main-shoulder-${tag}`
    shoulder.castShadow = true
    strap.add(shoulder)
    // 不追加绕行腰侧的下固定带：当前外套/手臂之间没有稳定的可见通道，
    // 被身体遮挡后会在背面形成孤立短段。主肩带以前胸调节扣后的带尾结束。
    object.add(strap)

    // 方框扣由四根细杆组成，带子从中间穿过；法线对齐外套，避免实体扣压进衣服。
    const buckleSample = samples.find(s => Math.abs(s.world.y - 2.06) < 0.04 && s.world.z > 0) || samples[8]
    const buckle = new THREE.Group()
    buckle.name = `v2-strap-adjuster-${tag}`
    const bar = (name, position, size) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), buckleMaterial)
      mesh.name = name
      mesh.position.fromArray(position)
      buckle.add(mesh)
    }
    // 局部 Z 是外套法线；框条在带体前方，中间留空让深棕色肩带穿过。
    bar('buckle-top', [0, 0.061, 0.030], [0.108, 0.014, 0.014])
    bar('buckle-bottom', [0, -0.061, 0.030], [0.108, 0.014, 0.014])
    bar('buckle-left', [-0.047, 0, 0.030], [0.014, 0.110, 0.014])
    bar('buckle-right', [0.047, 0, 0.030], [0.014, 0.110, 0.014])
    const normal = buckleSample.normal.clone().normalize()
    const orientation = new THREE.Matrix4().lookAt(normal, new THREE.Vector3(), new THREE.Vector3(0, 1, 0))
    buckle.quaternion.setFromRotationMatrix(orientation)
    const buckleAnchor = buckleSample.surfacePoint || buckleSample.world
    const buckleLift = strapRadius + 0.017
    const buckleWorld = buckleAnchor.clone().addScaledVector(normal, buckleLift)
    buckle.position.copy(object.worldToLocal(buckleWorld.clone()))
    object.add(buckle)
    const frameInnerDistance = buckleLift + 0.030 - 0.014 / 2
    fitReport.push({
      side: tag, buckleWorld: buckleWorld.toArray(), buckleNormal: normal.toArray(),
      buckleLift, frameInnerDistanceFromCoat: frameInnerDistance,
      fallbackSamples: samples.filter(s => s.surface.startsWith('fallback')).length,
      crossesBodyMidline: samples.some(s => Math.sign(s.world.x) !== side),
      samples: samples.map(s => ({ world: s.world.toArray(), surface: s.surface }))
    })
  }
  object.userData.v2StrapFit = fitReport
}

function detachPairPart(root, childName, side) {
  const child = root.getObjectByName(childName)
  if (!child) return null
  child.updateWorldMatrix(true, false)
  root.remove(child)
  child.position.set(0, 0, 0)
  child.quaternion.identity()
  child.scale.setScalar(1)
  return child
}

/**
 * 将 buildWearable 生成的旧对象接入 v2。
 * 返回实际创建的 root 列表；调用方负责把它们加入一个统一商品层。
 */
export function mountLegacyOnV2(item, object, base) {
  const id = item.id
  const mounts = []
  const addSingle = (socketName, target = object) => {
    const socket = base.sockets.get(socketName)
    if (!socket) throw new Error(`缺少商品 socket ${socketName}`)
    reparentPreserveWorld(target, socket)
    target.userData.v2Socket = socketName
    mounts.push(target)
  }

  if (EARS.has(id)) {
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      const ear = object.getObjectByName(`ear-rig-${sign}`)
      if (!ear) continue
      object.updateMatrixWorld(true)
      object.remove(ear)
      // ear-rig 的旧 position 是根空间耳点；新 earring socket 已承接位置，
      // 因此只保留旧旋转/尺度，平移归零，避免旧耳点坐标二次叠加。
      ear.position.set(0, 0, 0)
      const socket = base.sockets.get(`earring${side}`)
      socket.add(ear)
      ear.userData.v2Socket = `earring${side}`
      mounts.push(ear)
    }
    object.visible = false
    return mounts
  }

  if (SHOES.has(id)) {
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      const shoe = object.getObjectByName(`shoe-${sign}`)
      if (!shoe) continue
      object.updateMatrixWorld(true)
      object.remove(shoe)
      const foot = base.sockets.get(`foot${side}`)
      // foot 是脚踝参考点（y≈0.1,z≈0.14）；保留旧鞋底的世界原点，
      // 局部补偿必须为 [0,-0.1,-0.14]，否则鞋底会悬空 0.1。
      reparentPreserveWorld(shoe, foot)
      shoe.userData.v2Socket = `foot${side}`
      mounts.push(shoe)
    }
    object.visible = false
    return mounts
  }

  if (id === 'glove-ring') {
    const ring = base.sockets.get('fingerRingL') || base.sockets.get('ringL')
    ring.add(object)
    object.position.set(0, 0, 0)
    object.quaternion.identity()
    object.scale.setScalar(1)
    object.userData.v2Socket = ring === base.sockets.get('fingerRingL') ? 'fingerRingL' : 'ringL'
    mounts.push(object)
    return mounts
  }
  if (item.slot === 'top') applyBaseTopColor(base, TOP_DYE_COLORS[id] || item.color || null)
  const fallbackSocket = { top: 'chest', bottom: 'hip', gloves: 'handL', tool: 'handR' }[item.slot] || 'chest'
  addSingle(ITEM_SOCKET[id] || (SUBJECT_HATS.has(id) ? 'hat' : fallbackSocket))
  if (id === 'hat-cap') {
    object.position.y -= 0.15
    object.position.z += 0.025
    object.userData.v2Fit = 'lowered-to-rebuilt-hair; sprout hidden by equipment policy'
  } else if (id === 'hat-graduate') {
    object.position.y -= 0.13
    object.position.z += 0.02
    object.userData.v2Fit = 'lowered-to-rebuilt-hair; sprout hidden by equipment policy'
  } else if (SUBJECT_HATS.has(id)) {
    const fit = SUBJECT_HAT_FIT[id]
    // 旧 group.position.y=4.02 是根空间坐标；hat 已位于 y=4.00，
    // 因此这里直接设置最终局部位置，不能在旧值上继续累加。
    object.position.fromArray(fit.position)
    object.rotation.set(0, 0, 0)
    object.scale.setScalar(1)
    addHoodSeat(object, id, fit)
    if (fit.crownScaleXZ) {
      for (const name of ['crown', 'hat-band']) {
        const part = object.getObjectByName(name)
        if (part) {
          part.scale.x *= fit.crownScaleXZ
          part.scale.z *= fit.crownScaleXZ
        }
      }
    }
    object.userData.v2Fit = { ...fit, policy: 'keep-hood-hide-sprout', socket: 'hat', coordinate: 'local-to-hat' }
    if (fit.hideSprout) setBasePartVisible(base, 'sprout', false)
  } else if (id === 'back-pack') {
    object.position.z += 0.18
    object.position.y -= 0.06
    fitBackpackStraps(object, base)
    object.userData.v2Fit = 'pack fitted to rebuilt coat; old straps/buckles replaced'
  }
  return mounts
}

export function setBaseFootwearHidden(base, hidden) {
  for (const side of ['L', 'R']) {
    for (const part of [`ankle${side}`, `foot${side}`]) {
      const mesh = base.root.getObjectByName(`skinned-${part}`)
      if (mesh) mesh.visible = !hidden
    }
  }
}

export function setBasePartVisible(base, part, visible) {
  const object = base.root.getObjectByName(part)
  const mesh = base.root.getObjectByName(`skinned-${part}`)
  if (!object && !mesh) return false
  // 刚性蒙皮网格由 rig 根统一持有，不是骨骼节点的子级；两处都要切换。
  if (object) object.visible = visible
  if (mesh) mesh.visible = visible
  return true
}

export function poseTest(base, pose = 'idle') {
  const setRotation = (name, axis, value) => {
    const bone = base.bones.get(name)
    if (bone) bone.rotation[axis] = value
  }
  if (pose === 'wave') {
    setRotation('shoulderL', 'z', -0.35)
    setRotation('upperArmL', 'z', -1.55)
    setRotation('elbowL', 'z', -0.85)
  } else if (pose === 'walk') {
    setRotation('thighL', 'x', 0.38)
    setRotation('thighR', 'x', -0.30)
    setRotation('kneeL', 'x', -0.22)
    setRotation('kneeR', 'x', 0.35)
    setRotation('upperArmL', 'x', -0.25)
    setRotation('upperArmR', 'x', 0.25)
  } else if (pose === 'reset') {
    for (const bone of base.bones.values()) bone.rotation.set(0, 0, 0)
  }
  base.root.updateMatrixWorld(true)
}
