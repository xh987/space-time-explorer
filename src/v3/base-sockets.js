/**
 * 星芽基础模型 v2 · 固定点位契约。
 *
 * 数据来自 design/xingya-base-v2/socket-map.json。v2 GLB 含 24 骨和 47 个
 * 同名 socket/bone 节点；createSocketRig 仍只用于旧 v1 的静态预览兼容。
 * 坐标是 normalizeAvatar 后的根空间：脚底 y=0、+Y 向上、+Z 为脸朝向、
 * +X 为角色左侧。父局部坐标只在 bind 姿态、单位旋转/缩放下成立。
 */
import socketContract from './base-socket-map.js'

export const SOCKET_MAP = Object.freeze(socketContract.sockets)
export const SOCKET_NAMES = Object.freeze(Object.keys(SOCKET_MAP))
export const SOCKET_SCHEMA = socketContract.schema

export function getSocket(name) {
  const socket = SOCKET_MAP[name]
  if (!socket) throw new Error(`未知星芽点位：${name}`)
  return socket
}

/** 返回从根到指定点的父链，根在前。 */
export function socketLineage(name) {
  const chain = []
  let current = name
  const seen = new Set()
  while (current) {
    if (seen.has(current)) throw new Error(`星芽点位父级成环：${current}`)
    seen.add(current)
    chain.unshift(current)
    current = getSocket(current).parent
  }
  return chain
}

/**
 * 旧商品的 position 是 normalized-avatar 根空间坐标。
 * 迁移到 socket 父节点时必须使用本函数，不能把旧坐标直接赋给子节点。
 * 若商品几何内部仍使用绝对 y，还必须先把几何顶点/子组烘焙为相对原点。
 */
export function rootPositionToSocketLocal(name, rootPosition) {
  const socket = getSocket(name)
  if (!Array.isArray(rootPosition) || rootPosition.length !== 3) {
    throw new Error('rootPosition 必须为 [x,y,z]')
  }
  return rootPosition.map((value, axis) => value - socket.worldPosition[axis])
}

/** 仅供静态预览/v1：把商品挂在根节点，并保留旧 worldPosition。 */
export function applyV1Fallback(object, name) {
  const socket = getSocket(name)
  object.position.fromArray(socket.v1FallbackPosition)
  object.rotation.set(0, 0, 0)
  object.scale.set(1, 1, 1)
  object.userData.socket = name
  object.userData.socketBinding = 'v1-root-space'
  return object
}

/**
 * 为旧 v1 创建纯 THREE.Group 空节点。这里的 bone 类型只是语义候选，
 * actualBone=false；v2 的真实 Bone 由 loadBaseV2 从 GLB 收集。
 */
export function createSocketRig(THREE, options = {}) {
  const root = new THREE.Group()
  root.name = 'xingya-socket-rig-v2-draft'
  root.userData.schema = SOCKET_SCHEMA
  const nodes = new Map()
  for (const name of SOCKET_NAMES) {
    const spec = getSocket(name)
    const node = new THREE.Group()
    node.name = `socket-${name}`
    node.position.fromArray(spec.localPosition)
    node.rotation.fromArray(spec.rotation)
    node.scale.fromArray(spec.scale)
    node.userData.socket = name
    node.userData.kind = spec.kind
    node.userData.actualBone = false
    node.userData.confidence = spec.confidence
    nodes.set(name, node)
  }
  for (const [name, node] of nodes) {
    const parentName = getSocket(name).parent
    const parent = parentName ? nodes.get(parentName) : root
    parent.add(node)
  }
  if (options.scene) options.scene.add(root)
  root.updateMatrixWorld(true)
  return { root, nodes, get: (name) => nodes.get(getSocket(name)) }
}

/** 检查父子链、局部坐标求和与左右成对；测试和构建期审计共用。 */
export function validateSocketMap(contract = socketContract) {
  const errors = []
  const sockets = contract.sockets
  const names = Object.keys(sockets)
  const vector = (value) => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite)
  for (const name of names) {
    const socket = sockets[name]
    if (!vector(socket.localPosition) || !vector(socket.worldPosition)) errors.push(`${name}: 坐标无效`)
    if (!vector(socket.rotation) || !vector(socket.scale)) errors.push(`${name}: 旋转/缩放无效`)
    if (socket.parent && !sockets[socket.parent]) errors.push(`${name}: 缺少父节点 ${socket.parent}`)
    try {
      const lineage = socketLineageFrom(sockets, name)
      let sum = [0, 0, 0]
      for (const current of lineage) {
        sum = sum.map((value, axis) => value + sockets[current].localPosition[axis])
      }
      if (sum.some((value, axis) => Math.abs(value - socket.worldPosition[axis]) > 1e-5)) {
        errors.push(`${name}: 父链局部坐标之和不等于 worldPosition`)
      }
    } catch (error) {
      errors.push(`${name}: ${error.message}`)
    }
  }
  for (const base of ['ear', 'eye', 'shoulder', 'upperArm', 'elbow', 'wrist', 'hand', 'ring', 'handheld', 'thigh', 'knee', 'ankle', 'foot']) {
    for (const side of ['L', 'R']) if (!sockets[`${base}${side}`]) errors.push(`缺少左右点 ${base}${side}`)
  }
  return { valid: errors.length === 0, errors, count: names.length }
}

function socketLineageFrom(sockets, name) {
  const chain = []
  const seen = new Set()
  let current = name
  while (current) {
    if (seen.has(current)) throw new Error(`父级成环：${current}`)
    seen.add(current)
    chain.unshift(current)
    const row = sockets[current]
    if (!row) throw new Error(`未知点位 ${current}`)
    current = row.parent
  }
  return chain
}
