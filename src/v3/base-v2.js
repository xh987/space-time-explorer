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
  'glove-ring': 'ringL', 'ear-stud': 'earringL'
}
const EARS = new Set(['ear-stud', 'ear-hoop', 'ear-wing', 'ear-chain', 'ear-peak', 'ear-day300'])
const SHOES = new Set(['shoe-sneaker', 'shoe-boot', 'shoe-tall'])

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
      object.castShadow = true
      object.receiveShadow = true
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

function fitBackpackStraps(object) {
  // 旧肩带使用旧帽兜/躯干的绝对轮廓；连带调节扣一起移除，避免留下空中碎片。
  for (const child of object.children) {
    if (child.name.startsWith('shoulder-strap-') || child.name.startsWith('strap-adjuster-')) child.visible = false
  }
  const material = new THREE.MeshStandardMaterial({ color: '#493a31', roughness: 0.82 })
  const buckleMaterial = new THREE.MeshStandardMaterial({ color: '#d0ae67', metalness: 0.35, roughness: 0.38 })
  for (const side of [-1, 1]) {
    // 背包根位于 z=-0.52；以下是包根局部坐标，转换到世界后前胸 z≈0.45…0.58。
    const points = [
      [side * 0.23, 0.27, 0.80], [side * 0.38, 0.43, 1.02],
      [side * 0.43, 0.32, 1.10], [side * 0.43, 0.08, 1.08],
      [side * 0.40, -0.18, 1.04], [side * 0.37, -0.34, 1.00]
    ].map(p => new THREE.Vector3(...p))
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
    const strap = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.027, 8, false), material)
    strap.name = `v2-shoulder-strap-${side}`
    strap.castShadow = true
    object.add(strap)
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.088, 0.024), buckleMaterial)
    buckle.name = `v2-strap-adjuster-${side}`
    buckle.position.set(side * 0.415, -0.10, 1.075)
    object.add(buckle)
  }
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
    const ring = base.sockets.get('ringL')
    ring.add(object)
    object.position.set(0, 0, 0)
    object.quaternion.identity()
    object.scale.setScalar(1)
    object.userData.v2Socket = 'ringL'
    mounts.push(object)
    return mounts
  }
  addSingle(ITEM_SOCKET[id] || ({ top: 'chest', bottom: 'hip', gloves: 'handL', tool: 'handR' }[item.slot] || 'chest'))
  if (id === 'hat-cap') {
    object.position.y -= 0.15
    object.position.z += 0.025
    object.userData.v2Fit = 'lowered-to-rebuilt-hair; sprout hidden by equipment policy'
  } else if (id === 'hat-graduate') {
    object.position.y -= 0.13
    object.position.z += 0.02
    object.userData.v2Fit = 'lowered-to-rebuilt-hair; sprout hidden by equipment policy'
  } else if (id === 'back-pack') {
    object.position.z += 0.18
    object.position.y -= 0.06
    fitBackpackStraps(object)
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
