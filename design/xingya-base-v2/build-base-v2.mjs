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
function loft(bucket, profile, radial, color, dyeRole = 0) {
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
    const start = (profile.length - 1) * radial
    indices.push(topCenter, start + n, start + i)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  queue(bucket, g, color, dyeRole)
}

// 身体：绿色长外套与袖管、奶白裤腿、棕色靴；颜色参照 v1 实机截图。
// dyeRole: 1 主衣身，2 深色镶边，3 浅色袖口；金扣/纽扣保持独立颜色。
loft('body', [[1.14, 0.66, 0.43], [1.48, 0.59, 0.40], [2.10, 0.51, 0.35], [2.55, 0.46, 0.31], [2.70, 0.53, 0.32]], 24, C.green, 1)
box('body', 'coat-front-seam', [0, 1.88, 0.405], [0.018, 1.43, 0.018], C.greenDark, 0, undefined, 2)
for (const y of [2.43, 2.08, 1.72]) ellipsoid('body', 'coat-button', [0, y, 0.405], [0.065, 0.065, 0.027], C.creamLight, 16, 10)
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

// 头、脸、眼、嘴、耳：全部独立节点，不再共享原手绘贴图。
ellipsoid('head', 'head-back-and-base', [0, 3.08, 0.08], [0.625, 0.69, 0.55], C.skin, 28, 18)
const faceGeometry = new THREE.SphereGeometry(1, 28, 18, Math.PI / 2 - 1.13, 2.26, 0.58, 1.92)
queue('face', transformed(faceGeometry, [0, 3.08, 0.08], [0.632, 0.697, 0.558]), C.skin)
for (const side of [-1, 1]) {
  const tag = side > 0 ? 'L' : 'R'
  ellipsoid(`eye${tag}`, 'eye-white', [side * 0.275, 3.12, 0.602], [0.155, 0.195, 0.052], C.eyeWhite, 20, 14)
  ellipsoid(`eye${tag}`, 'iris', [side * 0.275, 3.115, 0.646], [0.096, 0.128, 0.025], C.iris, 20, 14)
  ellipsoid(`eye${tag}`, 'pupil', [side * 0.275, 3.115, 0.668], [0.052, 0.079, 0.014], C.pupil, 18, 12)
  ellipsoid(`eye${tag}`, 'eye-highlight', [side * 0.245, 3.165, 0.681], [0.024, 0.032, 0.008], C.eyeWhite, 12, 8)
  ellipsoid(`ear${tag}`, 'outer-ear', [side * 0.60, 3.17, 0.51], [0.105, 0.158, 0.072], C.ear, 18, 12)
  ellipsoid(`ear${tag}`, 'inner-ear', [side * 0.615, 3.17, 0.558], [0.057, 0.103, 0.025], C.blush, 16, 10)
}
ellipsoid('face', 'nose', [0, 2.96, 0.655], [0.067, 0.075, 0.055], C.skin, 16, 12)
for (const side of [-1, 1]) ellipsoid('face', 'cheek-blush', [side * 0.42, 2.91, 0.585], [0.13, 0.073, 0.018], C.blush, 16, 10)
tube('mouth', [ [[-0.055, 2.69, 0.535], [0, 2.675, 0.548], [0.055, 2.69, 0.535]] ][0], 0.009, C.mouth, 16, 6)

// 头发：后发、顶发和独立刘海。
ellipsoid('hair', 'hair-back', [0, 3.30, -0.10], [0.64, 0.53, 0.49], C.hair, 24, 16)
ellipsoid('hair', 'hair-top', [0, 3.51, 0.04], [0.645, 0.35, 0.57], C.hair, 24, 14)
for (const [x, y, z, rz, sx, sy] of [[-0.40,3.43,.48,-0.42,.18,.30],[-0.15,3.48,.57,-0.18,.20,.32],[0.13,3.47,.575,0.18,.19,.30],[0.39,3.41,.48,0.43,.17,.28]]) {
  ellipsoid('hair', 'hair-bang', [x, y, z], [sx, sy, 0.095], C.hairLight, 18, 12, [0.08, 0, rz])
}

// 帽兜：后侧开口壳 + 厚包边 + 帽绳；隐藏整个 hood 时三者一起消失。
const hoodShell = new THREE.SphereGeometry(1, 32, 20, Math.PI / 2 + 0.77, Math.PI * 2 - 1.54, 0.10, Math.PI - 0.10)
queue('hood', transformed(hoodShell, [0, 3.34, -0.08], [0.89, 0.75, 0.79]), C.green)
const rimPoints = []
for (let i = 0; i < 48; i++) {
  const a = i / 48 * Math.PI * 2
  rimPoints.push([Math.cos(a) * 0.715, 3.25 + Math.sin(a) * 0.82, 0.43 + Math.max(0, Math.sin(a)) * 0.15])
}
tube('hood', rimPoints, 0.067, C.greenLight, 48, 8, true)
for (const side of [-1, 1]) {
  tube('hood', [[side * 0.50,2.91,.58],[side * 0.53,2.66,.61],[side * 0.46,2.40,.53]], 0.022, C.cord, 18, 6)
  box('hood', 'cord-toggle', [side * 0.49, 2.60, 0.61], [0.09, 0.09, 0.055], C.gold)
}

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
  if (boneNames.has(bucket)) {
    const indices = new Uint16Array(merged.attributes.position.count * 4)
    const weights = new Float32Array(merged.attributes.position.count * 4)
    const index = boneIndex.get(bucket)
    for (let i = 0; i < merged.attributes.position.count; i++) {
      indices[i * 4] = index
      weights[i * 4] = 1
    }
    merged.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4))
    merged.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
    const mesh = new THREE.SkinnedMesh(merged, material)
    mesh.name = `skinned-${bucket}`
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.bind(skeleton, new THREE.Matrix4())
    mesh.userData.part = bucket
    rig.add(mesh)
  } else {
    const parent = nodes.get(bucket) || nodes.get('face')
    parent.updateWorldMatrix(true, false)
    merged.applyMatrix4(parent.matrixWorld.clone().invert())
    const mesh = new THREE.Mesh(merged, material)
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

rig.updateMatrixWorld(true)
const exporter = new GLTFExporter()
const arrayBuffer = await exporter.parseAsync(rig, {
  binary: true, onlyVisible: false, trs: true, maxTextureSize: 1024
})
const glb = shareIdenticalSkins(Buffer.from(arrayBuffer))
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
