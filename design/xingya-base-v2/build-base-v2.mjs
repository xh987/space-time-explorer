/**
 * 星芽 Base v2 · 视觉近似重建（非原 GLB 逐顶点拆分）。
 * 运行：node design/xingya-base-v2/build-base-v2.mjs
 * 输出：src/static/xingya-base-v2.glb
 */
import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import contract from '../../src/v3/base-socket-map.js'
import { extractV1HeadComponents } from './v1-head-source.mjs'

// Node 22 的 Blob 可用，但 GLTFExporter 仍使用 FileReader 读取 ArrayBuffer。
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    onloadend = null
    result = null
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = buffer
        this.onloadend?.({ target: this })
      }).catch((error) => { this.onerror?.(error) })
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(buffer).toString('base64')}`
        this.onloadend?.({ target: this })
      }).catch((error) => { this.onerror?.(error) })
    }
  }
}

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const OUT = path.join(ROOT, 'src/static/xingya-base-v2.glb')
const C = {
  cream: '#f1ecd8', creamShade: '#dcd5bd', creamLight: '#fff9e8',
  skin: '#efc1a2', blush: '#df8f88', ear: '#e6ad96',
  hair: '#76503d', hairLight: '#91634a', hairDark: '#593b31',
  green: '#78b96d', greenLight: '#9bcf86', greenDark: '#57945b', boot: '#594035', bootLight: '#765444',
  sole: '#332c2a', gold: '#d4aa58', eyeWhite: '#f8f5e9', iris: '#d69b32',
  pupil: '#172321', mouth: '#75434a', tongue: '#e58d91',
  leaf: '#83c78d', leafLight: '#a2d99d', stem: '#347f6d', cord: '#594438'
}

const sockets = contract.sockets
const V = (p) => new THREE.Vector3(...p)
const material = new THREE.MeshStandardMaterial({
  name: 'XingyaVertexColor', vertexColors: true, roughness: 0.84, metalness: 0.015,
  side: THREE.DoubleSide
})
const v1Head = extractV1HeadComponents()
// 贴图在 GLB 导出后直接嵌入 v1 原始 JPEG，避免 Node canvas 二次编码。
const headMaterial = new THREE.MeshStandardMaterial({
  name: 'XingyaV1FaceUV', roughness: 0.86, metalness: 0,
  side: THREE.DoubleSide
})
const neckMaterial = new THREE.MeshStandardMaterial({
  name: 'XingyaNeckSkin', color: v1Head.skinColor, roughness: 0.88, metalness: 0,
  side: THREE.DoubleSide
})
const rig = new THREE.Group()
rig.name = 'xingya-base-v2'
rig.userData = {
  schema: 'xingya.base-v2/1.0', source: 'procedural visual rebuild; not original mesh split',
  coordinates: 'feet y=0; +Z face; +X character left; model units not asserted as meters',
  triangleBudget: 24000, lod: 0
}
const nodes = new Map()
const boneNames = new Set(['root', ...Object.entries(sockets).filter(([, s]) => s.kind === 'bone').map(([n]) => n)])

// root 在重建版中是实际根骨。
for (const name of Object.keys(sockets)) {
  const spec = sockets[name]
  const node = boneNames.has(name) ? new THREE.Bone() : new THREE.Group()
  node.name = name
  node.position.fromArray(spec.localPosition)
  node.rotation.fromArray(spec.rotation)
  node.scale.fromArray(spec.scale)
  node.userData = {
    socket: name, kind: boneNames.has(name) ? 'bone' : spec.kind,
    actualBone: boneNames.has(name), confidence: spec.confidence,
    mutexGroup: spec.mutexGroup || null
  }
  nodes.set(name, node)
}
for (const [name, node] of nodes) {
  const parent = sockets[name].parent
  ;(parent ? nodes.get(parent) : rig).add(node)
}
// body 是额外的语义分件节点，不是第48个商品 socket。
const bodyNode = new THREE.Group()
bodyNode.name = 'body'
bodyNode.userData = { part: 'body', actualBone: false }
nodes.get('chest').add(bodyNode)
nodes.set('body', bodyNode)
rig.updateMatrixWorld(true)

const partBuckets = new Map()
function colorGeometry(geometry, color, dyeRole = 0) {
  const c = new THREE.Color(color)
  const count = geometry.attributes.position.count
  const colors = new Float32Array(count * 3)
  // dye_role 导出为 _DYE_ROLE，GLTFLoader 加载为 _dye_role。
  // 每顶点一个字节：0=不染，1=衣身主色，2=深色镶边，3=浅色袖口/镶边。
  const roles = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    colors.set([c.r, c.g, c.b], i * 3)
    roles[i] = dyeRole
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('dye_role', new THREE.BufferAttribute(roles, 1))
  geometry.deleteAttribute('uv')
  return geometry
}
function queue(bucket, geometry, color, dyeRole = 0) {
  const g = geometry
  // 所有来源统一为索引几何，避免 toNonIndexed 把顶点数放大到三角形数的三倍。
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
  colorGeometry(g, color, dyeRole)
  if (!partBuckets.has(bucket)) partBuckets.set(bucket, [])
  partBuckets.get(bucket).push(g)
}
function transformed(geometry, position, scale, rotation) {
  const matrix = new THREE.Matrix4()
    .compose(V(position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rotation || [0, 0, 0]))), V(scale || [1, 1, 1]))
  geometry.applyMatrix4(matrix)
  return geometry
}
function ellipsoid(bucket, name, position, scale, color, segments = 20, rings = 14, rotation, dyeRole = 0) {
  const g = new THREE.SphereGeometry(1, segments, rings)
  g.name = name
  queue(bucket, transformed(g, position, scale, rotation), color, dyeRole)
}
function box(bucket, name, position, size, color, radius = 0, rotation, dyeRole = 0) {
  const g = radius > 0
    ? new (class extends THREE.BoxGeometry {}) (...size)
    : new THREE.BoxGeometry(...size)
  // 圆角由后续统一法线与小尺寸视觉弱化；避免额外 RoundedBox 依赖与面数。
  queue(bucket, transformed(g, position, [1, 1, 1], rotation), color, dyeRole)
}
function cylinderBetween(bucket, a, b, rA, rB, color, radial = 16, dyeRole = 0) {
  const start = V(a), end = V(b)
  const direction = end.clone().sub(start)
  const length = direction.length()
  const g = new THREE.CylinderGeometry(rB, rA, length, radial, 1, false)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  const matrix = new THREE.Matrix4().compose(start.add(end).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))
  g.applyMatrix4(matrix)
  queue(bucket, g, color, dyeRole)
}
function tube(bucket, points, radius, color, segments = 24, radial = 7, closed = false, dyeRole = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map(V), closed, 'centripetal')
  queue(bucket, new THREE.TubeGeometry(curve, segments, radius, radial, closed), color, dyeRole)
}
function loft(bucket, profile, radial, color, dyeRole = 0, capTop = true) {
  const positions = [], indices = []
  for (const [y, rx, rz, z = 0] of profile) {
    for (let i = 0; i < radial; i++) {
      const a = i / radial * Math.PI * 2
      positions.push(Math.cos(a) * rx, y, z + Math.sin(a) * rz)
    }
  }
  for (let row = 0; row < profile.length - 1; row++) {
    for (let i = 0; i < radial; i++) {
      const a = row * radial + i, b = row * radial + (i + 1) % radial
      const c = (row + 1) * radial + i, d = (row + 1) * radial + (i + 1) % radial
      indices.push(a, c, b, b, c, d)
    }
  }
  const bottomCenter = positions.length / 3
  positions.push(0, profile[0][0], profile[0][3] || 0)
  const topCenter = positions.length / 3
  const last = profile[profile.length - 1]
  positions.push(0, last[0], last[3] || 0)
  for (let i = 0; i < radial; i++) {
    const n = (i + 1) % radial
    indices.push(bottomCenter, i, n)
    if (capTop) {
      const start = (profile.length - 1) * radial
      indices.push(topCenter, start + n, start + i)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  queue(bucket, g, color, dyeRole)
}

// 身体：绿色长外套与袖管、奶白裤腿、棕色靴；颜色参照 v1 实机截图。
// dyeRole: 1 主衣身，2 深色镶边，3 浅色袖口；金扣/纽扣保持独立颜色。
loft('body', [[1.14, 0.66, 0.43], [1.48, 0.59, 0.40], [2.10, 0.51, 0.35], [2.50, 0.48, 0.32], [2.62, 0.38, 0.25]], 32, C.green, 1, false)
box('body', 'coat-front-seam', [0, 1.72, 0.405], [0.018, 1.05, 0.018], C.greenDark, 0, undefined, 2)
for (const y of [2.27, 2.08, 1.72]) ellipsoid('body', 'coat-button', [0, y, y === 2.27 ? 0.385 : 0.405], [0.065, 0.065, 0.027], C.creamLight, 16, 10)
for (const side of [-1, 1]) {
  box('body', 'patch-pocket', [side * 0.43, 1.48, 0.385], [0.28, 0.31, 0.09], C.green, 0.05, undefined, 1)
  box('body', 'pocket-top', [side * 0.43, 1.63, 0.438], [0.27, 0.035, 0.025], C.greenDark, 0, undefined, 2)
}
loft('hip', [[0.68, 0.56, 0.34], [1.30, 0.57, 0.35], [1.38, 0.50, 0.32]], 20, C.cream)

for (const side of [-1, 1]) {
  const x = side * 0.30
  cylinderBetween(`thigh${side > 0 ? 'L' : 'R'}`, [x, 0.72, 0], [x, 1.34, 0.015], 0.245, 0.26, C.cream, 18)
  cylinderBetween(`knee${side > 0 ? 'L' : 'R'}`, [x, 0.16, 0.04], [x, 0.73, 0.01], 0.205, 0.225, C.boot, 18)
  cylinderBetween(`ankle${side > 0 ? 'L' : 'R'}`, [x, 0.10, 0.08], [x, 0.30, 0.08], 0.19, 0.20, C.boot, 16)
  ellipsoid(`foot${side > 0 ? 'L' : 'R'}`, 'base-boot-foot', [x, 0.14, 0.16], [0.245, 0.14, 0.39], C.boot, 20, 12)
  ellipsoid(`foot${side > 0 ? 'L' : 'R'}`, 'base-boot-sole', [x, 0.045, 0.16], [0.255, 0.045, 0.40], C.sole, 18, 10)
  // 袖管分上下两段，肩点与肘点对应真实骨骼。
  const shoulder = [side * 0.52, 2.62, 0.04], elbow = [side * 0.72, 2.08, 0.14], wrist = [side * 0.63, 1.61, 0.33]
  cylinderBetween(`upperArm${side > 0 ? 'L' : 'R'}`, shoulder, elbow, 0.235, 0.205, C.green, 18, 1)
  cylinderBetween(`elbow${side > 0 ? 'L' : 'R'}`, elbow, wrist, 0.205, 0.17, C.green, 18, 1)
  ellipsoid(`elbow${side > 0 ? 'L' : 'R'}`, 'elbow-joint-fill', elbow, [0.207, 0.207, 0.207], C.green, 18, 12, undefined, 1)
  ellipsoid(`wrist${side > 0 ? 'L' : 'R'}`, 'coat-cuff', wrist, [0.18, 0.12, 0.17], C.greenLight, 18, 12, undefined, 3)
  const handTag = side > 0 ? 'L' : 'R'
  ellipsoid(`hand${handTag}`, 'palm', [side * 0.60, 1.45, 0.42], [0.137, 0.13, 0.108], C.skin, 18, 12)
  // 四根短指只补 silhouette；仍全部属于现有 hand 骨，不增加指骨关节或权重层。
  for (const [offset, length, radius] of [[-0.086, 0.105, 0.034], [-0.029, 0.125, 0.037], [0.030, 0.118, 0.036], [0.087, 0.096, 0.033]]) {
    ellipsoid(`hand${handTag}`, `finger-${offset}`, [side * 0.60 + offset, 1.345, 0.49], [radius, length, radius * 1.06], C.skin, 12, 8, [-0.48, 0, 0])
  }
  ellipsoid(`hand${handTag}`, 'thumb', [side * 0.47, 1.43, 0.47], [0.047, 0.085, 0.047], C.skin, 12, 8, [-0.55, 0, side * 0.35])
}

// 已定稿的 v1 原头脸、头发和帽口：保留原 positions/UV，不重画五官。
// 旧程序化眼/鼻/嘴/耳/头发与头底球不再叠加；对应 socket 空节点全部保留。
const uvBuckets = new Set(['face', 'hair', 'hood'])
for (const bucket of uvBuckets) {
  if (!partBuckets.has(bucket)) partBuckets.set(bucket, [])
  if (v1Head.geometries[bucket].index.count) partBuckets.get(bucket).push(v1Head.geometries[bucket])
}
// 颈部分段皮肤：下摆藏入胸口，上段进入头部；权重在下方单独写入。
loft('neck', [
  [2.38, 0.285, 0.235, 0.035],
  [2.55, 0.260, 0.210, 0.040],
  [2.76, 0.225, 0.185, 0.045],
  [2.94, 0.235, 0.195, 0.050],
  [3.10, 0.265, 0.215, 0.055]
], 32, v1Head.skinColor)

// 嫩芽是独立节点，和帽子的出芽孔/显隐规则解耦。
tube('sprout', [[0,3.82,-.06],[0,3.98,-.03],[.012,4.055,0],[.032,4.095,.012]], .014, C.stem, 18, 6)
ellipsoid('sprout', 'leaf-left', [-0.065,4.075,.03], [.045,.085,.018], C.leaf, 16, 10, [0.16,0,.86])
ellipsoid('sprout', 'leaf-right', [0.095,4.085,.015], [.05,.095,.019], C.leafLight, 16, 10, [-0.1,0,-.82])

// 合并普通节点几何；body/hips 和四肢保留各自节点，便于独立显隐。
const skinnedBones = [...boneNames]
const boneIndex = new Map(skinnedBones.map((name, index) => [name, index]))
const bones = skinnedBones.map(name => nodes.get(name))
const skeleton = new THREE.Skeleton(bones)
let totalTriangles = 0
let totalVertices = 0
for (const [bucket, geometries] of partBuckets) {
  const merged = mergeGeometries(geometries, false)
  geometries.forEach(g => g.dispose())
  if (!merged) throw new Error(`合并失败 ${bucket}`)
  const tri = (merged.index?.count || merged.attributes.position.count) / 3
  totalTriangles += tri
  totalVertices += merged.attributes.position.count
  const isUV = uvBuckets.has(bucket)
  const meshMaterial = isUV ? headMaterial : bucket === 'neck' ? neckMaterial : material
  const skinned = boneNames.has(bucket) || isUV
  if (skinned) {
    const indices = new Uint16Array(merged.attributes.position.count * 4)
    const weights = new Float32Array(merged.attributes.position.count * 4)
    const index = boneIndex.get(bucket) ?? boneIndex.get('head')
    const headIndex = boneIndex.get('head')
    const neckIndex = boneIndex.get('neck')
    const chestIndex = boneIndex.get('chest')
    for (let i = 0; i < merged.attributes.position.count; i++) {
      if (bucket === 'neck') {
        // 2.38–2.55 随 chest/neck，2.55–2.82 由 neck 过渡到 head。
        // 不把整根脖子绑到 head，避免转头拉扯衣领和肩膀。
        const y = merged.attributes.position.getY(i)
        if (y < 2.55) {
          indices[i * 4] = chestIndex; indices[i * 4 + 1] = neckIndex
          weights[i * 4] = 0.35; weights[i * 4 + 1] = 0.65
        } else if (y < 2.82) {
          const t = THREE.MathUtils.smoothstep(y, 2.55, 2.82)
          indices[i * 4] = neckIndex; indices[i * 4 + 1] = headIndex
          weights[i * 4] = 1 - t; weights[i * 4 + 1] = t
        } else {
          indices[i * 4] = headIndex; weights[i * 4] = 1
        }
      } else {
        indices[i * 4] = index
        weights[i * 4] = 1
      }
    }
    merged.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4))
    merged.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
    const mesh = new THREE.SkinnedMesh(merged, meshMaterial)
    mesh.name = `skinned-${bucket}`
    mesh.castShadow = !isUV
    mesh.receiveShadow = !isUV
    mesh.bind(skeleton, new THREE.Matrix4())
    mesh.userData.part = bucket
    rig.add(mesh)
  } else {
    const parent = nodes.get(bucket) || nodes.get('face')
    parent.updateWorldMatrix(true, false)
    merged.applyMatrix4(parent.matrixWorld.clone().invert())
    const mesh = new THREE.Mesh(merged, meshMaterial)
    mesh.name = bucket
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
  }
}

/** 每个 SkinnedMesh 会被导出一份 skin；数据一致时合并为共享 skin。 */
function shareIdenticalSkins(input) {
  const chunks = []
  let offset = 12
  while (offset < input.length) {
    const length = input.readUInt32LE(offset)
    const type = input.toString('ascii', offset + 4, offset + 8)
    chunks.push({ type, data: input.subarray(offset + 8, offset + 8 + length) })
    offset += 8 + length
  }
  const jsonChunk = chunks.find(chunk => chunk.type === 'JSON')
  const binChunk = chunks.find(chunk => chunk.type === 'BIN\0')
  if (!jsonChunk || !binChunk) return input
  const json = JSON.parse(jsonChunk.data.toString('utf8'))
  if (!Array.isArray(json.skins) || json.skins.length < 2) return input
  const accessorBytes = (index) => {
    const accessor = json.accessors[index]
    const view = json.bufferViews[accessor.bufferView]
    const start = (view.byteOffset || 0) + (accessor.byteOffset || 0)
    return binChunk.data.subarray(start, start + accessor.count * 16 * 4)
  }
  const first = json.skins[0]
  const firstIBM = accessorBytes(first.inverseBindMatrices)
  const identical = json.skins.every(skin =>
    JSON.stringify(skin.joints) === JSON.stringify(first.joints) &&
    skin.skeleton === first.skeleton &&
    accessorBytes(skin.inverseBindMatrices).equals(firstIBM)
  )
  if (!identical) throw new Error('skins 不一致，拒绝自动合并')
  for (const node of json.nodes) if (Number.isInteger(node.skin)) node.skin = 0
  json.skins = [first]
  let jsonData = Buffer.from(JSON.stringify(json), 'utf8')
  const padding = (4 - jsonData.length % 4) % 4
  if (padding) jsonData = Buffer.concat([jsonData, Buffer.alloc(padding, 0x20)])
  jsonChunk.data = jsonData
  const bodyLength = chunks.reduce((sum, chunk) => sum + 8 + chunk.data.length, 0)
  const output = Buffer.alloc(12 + bodyLength)
  output.writeUInt32LE(0x46546c67, 0)
  output.writeUInt32LE(2, 4)
  output.writeUInt32LE(output.length, 8)
  offset = 12
  for (const chunk of chunks) {
    output.writeUInt32LE(chunk.data.length, offset)
    output.write(chunk.type, offset + 4, 'ascii')
    chunk.data.copy(output, offset + 8)
    offset += 8 + chunk.data.length
  }
  return output
}

/** 将 v1 原始 diffuse JPEG 字节直接嵌入，避免二次编码改变已定稿五官。 */
function embedFrozenDiffuse(input, jpegBytes) {
  const chunks = []
  let offset = 12
  while (offset < input.length) {
    const length = input.readUInt32LE(offset)
    const type = input.toString('ascii', offset + 4, offset + 8)
    chunks.push({ type, data: input.subarray(offset + 8, offset + 8 + length) })
    offset += 8 + length
  }
  const jsonChunk = chunks.find(chunk => chunk.type === 'JSON')
  const binChunk = chunks.find(chunk => chunk.type === 'BIN\0')
  const json = JSON.parse(jsonChunk.data.toString('utf8'))
  const imageOffset = binChunk.data.length
  const padding = (4 - jpegBytes.length % 4) % 4
  binChunk.data = Buffer.concat([binChunk.data, jpegBytes, Buffer.alloc(padding)])
  const bufferViewIndex = json.bufferViews.length
  json.bufferViews.push({ buffer: 0, byteOffset: imageOffset, byteLength: jpegBytes.length })
  const imageIndex = (json.images ||= []).length
  json.images.push({ name: 'XingyaV1DiffuseFrozenFace', mimeType: 'image/jpeg', bufferView: bufferViewIndex })
  const samplerIndex = (json.samplers ||= []).length
  json.samplers.push({ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 })
  const textureIndex = (json.textures ||= []).length
  json.textures.push({ name: 'XingyaV1DiffuseFrozenFace', source: imageIndex, sampler: samplerIndex })
  const faceMaterial = json.materials.find(m => m.name === 'XingyaV1FaceUV')
  if (!faceMaterial) throw new Error('缺少 XingyaV1FaceUV 材质')
  faceMaterial.pbrMetallicRoughness ||= {}
  faceMaterial.pbrMetallicRoughness.baseColorTexture = { index: textureIndex }
  faceMaterial.pbrMetallicRoughness.metallicFactor = 0
  faceMaterial.pbrMetallicRoughness.roughnessFactor = 0.86
  json.buffers[0].byteLength = binChunk.data.length
  let jsonData = Buffer.from(JSON.stringify(json), 'utf8')
  const jsonPadding = (4 - jsonData.length % 4) % 4
  if (jsonPadding) jsonData = Buffer.concat([jsonData, Buffer.alloc(jsonPadding, 0x20)])
  jsonChunk.data = jsonData
  const bodyLength = chunks.reduce((sum, chunk) => sum + 8 + chunk.data.length, 0)
  const output = Buffer.alloc(12 + bodyLength)
  output.writeUInt32LE(0x46546c67, 0)
  output.writeUInt32LE(2, 4)
  output.writeUInt32LE(output.length, 8)
  offset = 12
  for (const chunk of chunks) {
    output.writeUInt32LE(chunk.data.length, offset)
    output.write(chunk.type, offset + 4, 'ascii')
    chunk.data.copy(output, offset + 8)
    offset += 8 + chunk.data.length
  }
  return output
}

rig.updateMatrixWorld(true)
const exporter = new GLTFExporter()
const arrayBuffer = await exporter.parseAsync(rig, {
  binary: true, onlyVisible: false, trs: true, maxTextureSize: 1024
})
let glb = shareIdenticalSkins(Buffer.from(arrayBuffer))
glb = embedFrozenDiffuse(glb, v1Head.diffuseBytes)
fs.writeFileSync(OUT, glb)
const manifest = {
  output: 'src/static/xingya-base-v2.glb', bytes: fs.statSync(OUT).size,
  actualBones: bones.length, nodes: nodes.size + 1, socketNodes: Object.keys(sockets).length, extraPartNodes: nodes.size - Object.keys(sockets).length,
  triangles: Math.round(totalTriangles), vertices: totalVertices, meshBuckets: partBuckets.size,
  materials: 1, textures: 0, vertexColors: true,
  note: 'Procedural approximation. Eyes/mouth are separate node geometries; no facial blendshapes or finger bones. fingerRingL/R are empty sockets under handL/R, not bones.'
}
fs.writeFileSync(path.join(HERE, 'build-manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify(manifest, null, 2))
