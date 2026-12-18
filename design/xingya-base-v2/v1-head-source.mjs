/**
 * 从 v1 GLB 只读提取已定稿的头脸组件。
 * v1 原始索引在 UV/法线接缝处有 515 个碎片，因此按三角形连通组件筛选，
 * 不按单个三角形颜色挖洞，避免误删眼睛高光、瞳孔或皮肤碎片。
 *
 * 顶点先复现 normalizeAvatar(source, 4.15) 的根空间变换，再围绕既定头部
 * 参考点做 0.90 适配。位置与 TEXCOORD_0 不做手绘修改。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import * as THREE from 'three'

const require = createRequire(import.meta.url)
const jpeg = require('jpeg-js')
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const V1 = path.join(ROOT, 'src/static/xingya-base.glb')
const HEAD_PIVOT = new THREE.Vector3(0, 3.08, 0.06)
const HEAD_SCALE = 0.9

function readGlb(buffer) {
  let offset = 12
  let json = null
  let bin = null
  while (offset < buffer.length) {
    const length = buffer.readUInt32LE(offset)
    const type = buffer.toString('ascii', offset + 4, offset + 8)
    const data = buffer.subarray(offset + 8, offset + 8 + length)
    if (type === 'JSON') json = JSON.parse(data.toString('utf8'))
    if (type === 'BIN\0') bin = data
    offset += 8 + length
  }
  if (!json || !bin) throw new Error('v1 GLB 缺少 JSON/BIN chunk')
  return { json, bin }
}

function readAccessor(json, bin, index) {
  const accessor = json.accessors[index]
  const view = json.bufferViews[accessor.bufferView]
  const start = (view.byteOffset || 0) + (accessor.byteOffset || 0)
  const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type]
  const bytes = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[accessor.componentType]
  if (!components || !bytes) throw new Error(`不支持的 v1 accessor ${index}`)
  const stride = view.byteStride || components * bytes
  const result = new Float64Array(accessor.count * components)
  for (let i = 0; i < accessor.count; i++) {
    for (let c = 0; c < components; c++) {
      const at = start + i * stride + c * bytes
      if (accessor.componentType === 5126) result[i * components + c] = bin.readFloatLE(at)
      else if (accessor.componentType === 5125) result[i * components + c] = bin.readUInt32LE(at)
      else if (accessor.componentType === 5123) result[i * components + c] = bin.readUInt16LE(at)
      else result[i * components + c] = bin.readUInt8(at)
    }
  }
  return { data: result, count: accessor.count, components }
}

export function extractV1HeadComponents() {
  const buffer = fs.readFileSync(V1)
  const { json, bin } = readGlb(buffer)
  const primitive = json.meshes[0].primitives[0]
  const positions = readAccessor(json, bin, primitive.attributes.POSITION)
  const normals = readAccessor(json, bin, primitive.attributes.NORMAL)
  const uvs = readAccessor(json, bin, primitive.attributes.TEXCOORD_0)
  const indices = readAccessor(json, bin, primitive.indices)
  const p = positions.data
  const normal = normals.data
  const uv = uvs.data
  const ids = indices.data

  const rawMin = [Infinity, Infinity, Infinity]
  const rawMax = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < positions.count; i++) {
    for (let k = 0; k < 3; k++) {
      rawMin[k] = Math.min(rawMin[k], p[i * 3 + k])
      rawMax[k] = Math.max(rawMax[k], p[i * 3 + k])
    }
  }
  const scale = 4.15 / (rawMax[1] - rawMin[1])
  const translation = [
    -(rawMin[0] + rawMax[0]) * 0.5 * scale,
    -rawMin[1] * scale,
    -(rawMin[2] + rawMax[2]) * 0.5 * scale
  ]
  const world = (id) => [
    p[id * 3] * scale + translation[0],
    p[id * 3 + 1] * scale + translation[1],
    p[id * 3 + 2] * scale + translation[2]
  ]

  const image = json.images[0]
  const imageView = json.bufferViews[image.bufferView]
  const imageStart = imageView.byteOffset || 0
  const diffuseBytes = bin.subarray(imageStart, imageStart + imageView.byteLength)
  const atlas = jpeg.decode(diffuseBytes, { useTArray: true, formatAsRGBA: true })
  const sample = (id) => {
    const u = uv[id * 2]
    const v = uv[id * 2 + 1]
    const x = Math.max(0, Math.min(atlas.width - 1, Math.floor(u * atlas.width)))
    // glTF 贴图按顶层首行上传；保持与 GLTFLoader 的 flipY=false 一致。
    const y = Math.max(0, Math.min(atlas.height - 1, Math.floor(v * atlas.height)))
    const offset = (y * atlas.width + x) * 4
    return [atlas.data[offset], atlas.data[offset + 1], atlas.data[offset + 2]]
  }

  const parents = Array.from({ length: positions.count }, (_, i) => i)
  const find = (a) => {
    while (parents[a] !== a) {
      parents[a] = parents[parents[a]]
      a = parents[a]
    }
    return a
  }
  const union = (a, b) => {
    a = find(a); b = find(b)
    if (a !== b) parents[b] = a
  }
  for (let i = 0; i < ids.length; i += 3) {
    union(ids[i], ids[i + 1])
    union(ids[i + 1], ids[i + 2])
  }

  const components = new Map()
  for (let triangle = 0; triangle < ids.length / 3; triangle++) {
    const triangleIds = [ids[triangle * 3], ids[triangle * 3 + 1], ids[triangle * 3 + 2]]
    const root = find(triangleIds[0])
    if (!components.has(root)) {
      components.set(root, {
        root, triangles: 0, samples: 0, yellow: 0, hair: 0,
        min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity]
      })
    }
    const component = components.get(root)
    component.triangles++
    for (const id of triangleIds) {
      const xyz = world(id)
      for (let k = 0; k < 3; k++) {
        component.min[k] = Math.min(component.min[k], xyz[k])
        component.max[k] = Math.max(component.max[k], xyz[k])
      }
      const [r, g, b] = sample(id)
      if (r > 190 && g > 155 && b < 170 && r - b > 55 && g / Math.max(1, b) > 1.2) component.yellow++
      if (r > 55 && r < 175 && r > g * 1.18 && g > b * 1.12 && b < 105) component.hair++
      component.samples++
    }
  }

  const selected = []
  const excluded = []
  for (const component of components.values()) {
    // 与已确认的“v1 原脸壳 + v2 身体”评审帧一致：按完整连通件保留，
    // 不做逐三角形黄色/绿色剔除，以免删掉眼睛高光、皮肤或帽口。
    // 与用户已确认的定稿评审帧完全一致：仅这一条组件筛选条件。
    if (component.max[1] > 2.72 && component.min[1] > 1.95) selected.push(component)
    else if (component.triangles >= 10 && component.max[1] > 2.2) excluded.push(component)
  }
  const roots = new Set(selected.map(c => c.root))
  // 仅补与定稿组件共位的 <=20 三角微碎片；不补整件上衣 12814/12600。
  const selectedPositionKeys = new Set()
  const positionKey = xyz => xyz.map(v => Math.round(v * 20000)).join(',')
  for (let id = 0; id < positions.count; id++) {
    if (roots.has(find(id))) selectedPositionKeys.add(positionKey(world(id)))
  }
  for (const component of components.values()) {
    if (roots.has(component.root) || component.triangles > 20) continue
    if ([12814, 12600, 12473].includes(component.root)) continue
    const absX = Math.max(Math.abs(component.min[0]), Math.abs(component.max[0]))
    if (component.max[1] < 2.18 || component.max[1] > 2.92 || absX > 0.98) continue
    let adjacent = false
    for (let id = 0; id < positions.count && !adjacent; id++) {
      if (find(id) === component.root && selectedPositionKeys.has(positionKey(world(id)))) adjacent = true
    }
    if (adjacent) roots.add(component.root)
  }
  const rimComponent = selected.find(c =>
    c.triangles >= 400 && c.triangles <= 600 &&
    c.max[1] > 3.8 && c.min[1] > 2.0 && c.max[2] > 0.65 &&
    c.yellow / c.samples > 0.5
  )
  const rimCenterline = []
  if (rimComponent) {
    const bins = Array.from({ length: 72 }, () => ({ count: 0, sum: [0, 0, 0] }))
    const seen = new Set()
    for (let triangle = 0; triangle < ids.length / 3; triangle++) {
      if (find(ids[triangle * 3]) !== rimComponent.root) continue
      for (let corner = 0; corner < 3; corner++) {
        const id = ids[triangle * 3 + corner]
        if (seen.has(id)) continue
        seen.add(id)
        const xyz = world(id)
        const angle = Math.atan2((xyz[1] - 3.12) / 0.78, xyz[0] / 0.68)
        const bin = (Math.round((angle + Math.PI) / (Math.PI * 2) * 72) % 72 + 72) % 72
        bins[bin].count++
        for (let k = 0; k < 3; k++) bins[bin].sum[k] += xyz[k]
      }
    }
    const points = bins.map((b, i) => b.count
      ? b.sum.map(v => v / b.count)
      : [Math.cos(i / 72 * Math.PI * 2 - Math.PI) * 0.68, 3.12 + Math.sin(i / 72 * Math.PI * 2 - Math.PI) * 0.78, 0.60])
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < points.length; i++) {
        for (let k = 0; k < 3; k++) {
          points[i][k] = (points[(i + points.length - 1) % points.length][k] + points[i][k] * 2 + points[(i + 1) % points.length][k]) / 4
        }
      }
    }
    for (const xyz of points) {
      rimCenterline.push([
        HEAD_PIVOT.x + (xyz[0] - HEAD_PIVOT.x) * HEAD_SCALE,
        HEAD_PIVOT.y + (xyz[1] - HEAD_PIVOT.y) * HEAD_SCALE,
        HEAD_PIVOT.z + (xyz[2] - HEAD_PIVOT.z) * HEAD_SCALE + 0.006
      ])
    }
  }
  const byPart = { face: [], hair: [], hood: [] }
  const skinSum = [0, 0, 0]
  const hoodSum = [0, 0, 0]
  let skinSamples = 0
  let hoodSamples = 0
  for (let triangle = 0; triangle < ids.length / 3; triangle++) {
    const a = ids[triangle * 3]
    const root = find(a)
    const component = components.get(root)
    const i0 = triangle * 3
    const diagnosticPositions = [0, 1, 2].map(k => world(ids[i0 + k]))
    const maxY = Math.max(...diagnosticPositions.map(v => v[1]))
    const minY = Math.min(...diagnosticPositions.map(v => v[1]))
    const maxAbsX = Math.max(...diagnosticPositions.map(v => Math.abs(v[0])))
    const maxZ = Math.max(...diagnosticPositions.map(v => v[2]))
    const centralPlacketTop = !roots.has(root) && root === 12814 &&
      minY >= 2.19 && maxY <= 2.34 && maxAbsX < 0.25 && maxZ > 0.47
    if (!roots.has(root) && !centralPlacketTop) continue
    const yellow = component.yellow / component.samples > 0.52
    const hair = component.hair / component.samples > 0.32
    const part = yellow ? 'hood' : hair ? 'hair' : 'face'
    byPart[part].push(triangle)
    if (part === 'hood') {
      for (let corner = 0; corner < 3; corner++) {
        const [r, g, b] = sample(ids[i0 + corner])
        hoodSum[0] += r; hoodSum[1] += g; hoodSum[2] += b; hoodSamples++
      }
    }
    if (part === 'face') {
      for (let corner = 0; corner < 3; corner++) {
        const id = ids[i0 + corner]
        const xyz = world(id)
        const [r, g, b] = sample(id)
        // 额头/鼻梁亮肤色：排除腮红、阴影、眉眼和衣物。
        if (Math.abs(xyz[0]) < 0.34 && xyz[1] > 3.16 && xyz[2] > 0.56 &&
            r > 205 && g > 165 && b > 135 && r > g * 1.06 && g > b * 1.08) {
          skinSum[0] += r; skinSum[1] += g; skinSum[2] += b; skinSamples++
        }
      }
    }
  }

  function makeGeometry(triangles, part) {
    const remap = new Map()
    const positionArray = []
    const uvArray = []
    const normalArray = []
    const indicesArray = []
    for (const triangle of triangles) {
      for (let corner = 0; corner < 3; corner++) {
        const oldId = ids[triangle * 3 + corner]
        if (!remap.has(oldId)) {
          const id = remap.size
          remap.set(oldId, id)
          const xyz = world(oldId)
          positionArray.push(
            HEAD_PIVOT.x + (xyz[0] - HEAD_PIVOT.x) * HEAD_SCALE,
            HEAD_PIVOT.y + (xyz[1] - HEAD_PIVOT.y) * HEAD_SCALE,
            HEAD_PIVOT.z + (xyz[2] - HEAD_PIVOT.z) * HEAD_SCALE
          )
          uvArray.push(uv[oldId * 2], uv[oldId * 2 + 1])
          const sourceId = oldId * 3
          normalArray.push(normal[sourceId], normal[sourceId + 1], normal[sourceId + 2])
        }
        indicesArray.push(remap.get(oldId))
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positionArray, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvArray, 2))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normalArray, 3))
    geometry.setIndex(indicesArray)
    if (part !== 'hood') smoothSeamNormals(geometry)
    geometry.computeBoundingSphere()
    return geometry
  }

  const hex = (sum, count, fallback) => count
    ? '#' + sum.map(v => Math.round(v / count).toString(16).padStart(2, '0')).join('')
    : fallback
  const skinHex = hex(skinSum, skinSamples, '#efc1a2')
  const hoodHex = hex(hoodSum, hoodSamples, '#f4dc86')

  return {
    geometries: {
      face: makeGeometry(byPart.face, 'face'),
      hair: makeGeometry(byPart.hair, 'hair'),
      hood: makeGeometry(byPart.hood, 'hood')
    },
    diffuseBytes,
    imageData: { data: atlas.data, width: atlas.width, height: atlas.height },
    skinColor: skinHex,
    hoodColor: hoodHex,
    rimCenterline,
    transform: { scale, translation, headPivot: HEAD_PIVOT.toArray(), headScale: HEAD_SCALE },
    componentCount: components.size,
    selectedComponents: selected.length,
    excluded,
    triangles: byPart.face.length + byPart.hair.length + byPart.hood.length,
    skinSamples
  }
}

/** UV 接缝保留，但同一位置的法线跨碎片共享，消除中缝明暗断裂；不移动顶点。 */
function smoothSeamNormals(geometry) {
  const position = geometry.attributes.position
  const index = geometry.index
  const normalSums = new Map()
  const keyAt = (i) => `${Math.round(position.getX(i) * 1e5)},${Math.round(position.getY(i) * 1e5)},${Math.round(position.getZ(i) * 1e5)}`
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), faceNormal = new THREE.Vector3()
  for (let i = 0; i < index.count; i += 3) {
    const ia = index.getX(i), ib = index.getX(i + 1), ic = index.getX(i + 2)
    a.fromBufferAttribute(position, ia); b.fromBufferAttribute(position, ib); c.fromBufferAttribute(position, ic)
    ab.subVectors(b, a); ac.subVectors(c, a); faceNormal.crossVectors(ab, ac)
    for (const id of [ia, ib, ic]) {
      const key = keyAt(id)
      const sum = normalSums.get(key) || new THREE.Vector3()
      sum.add(faceNormal)
      normalSums.set(key, sum)
    }
  }
  const normals = new Float32Array(position.count * 3)
  const normal = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    normal.copy(normalSums.get(keyAt(i))).normalize()
    normals[i * 3] = normal.x
    normals[i * 3 + 1] = normal.y
    normals[i * 3 + 2] = normal.z
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
}
