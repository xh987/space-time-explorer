#!/usr/bin/env node
/** 只读审计 xingya-base.glb；不写模型、不提取或修改贴图。 */
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

const ROOT = path.resolve(__dirname, '../..')
const file = path.join(ROOT, 'src/static/xingya-base.glb')
const bytes = fs.readFileSync(file)
let offset = 12
let gltf
let bin
while (offset < bytes.length) {
  const length = bytes.readUInt32LE(offset)
  const type = bytes.toString('ascii', offset + 4, offset + 8)
  const data = bytes.subarray(offset + 8, offset + 8 + length)
  if (type === 'JSON') gltf = JSON.parse(data.toString('utf8'))
  if (type === 'BIN\0') bin = data
  offset += 8 + length
}
function accessor(index) {
  const a = gltf.accessors[index]
  const view = gltf.bufferViews[a.bufferView]
  const start = (view.byteOffset || 0) + (a.byteOffset || 0)
  const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]
  const read = a.componentType === 5125 ? (o) => bin.readUInt32LE(start + o * 4)
    : a.componentType === 5123 ? (o) => bin.readUInt16LE(start + o * 2)
      : a.componentType === 5121 ? (o) => bin.readUInt8(start + o)
        : (o) => bin.readFloatLE(start + o * 4)
  const values = []
  for (let i = 0; i < a.count; i++) {
    const row = []
    for (let c = 0; c < components; c++) row.push(read(i * components + c))
    values.push(components === 1 ? row[0] : row)
  }
  return { definition: a, values }
}
const primitive = gltf.meshes[0].primitives[0]
const positions = accessor(primitive.attributes.POSITION).values
const indices = accessor(primitive.indices).values
function componentCount(weldPositions) {
  const parent = Array.from({ length: positions.length }, (_, i) => i)
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a] } return a }
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a }
  if (weldPositions) {
    const map = new Map()
    positions.forEach((p, i) => {
      const key = p.map(v => Math.round(v * 1e6)).join(',')
      if (map.has(key)) union(i, map.get(key))
      else map.set(key, i)
    })
  }
  for (let i = 0; i < indices.length; i += 3) {
    union(indices[i], indices[i + 1])
    union(indices[i + 1], indices[i + 2])
  }
  return new Set(positions.map((_, i) => find(i))).size
}
const position = gltf.accessors[primitive.attributes.POSITION]
const output = {
  source: 'src/static/xingya-base.glb',
  sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  bytes: bytes.length,
  generator: gltf.asset.generator,
  scenes: gltf.scenes.length,
  scene: gltf.scene,
  nodes: gltf.nodes.map((node, index) => ({ index, name: node.name, mesh: node.mesh, skin: node.skin, children: node.children })),
  meshes: gltf.meshes.length,
  primitives: gltf.meshes.reduce((sum, mesh) => sum + mesh.primitives.length, 0),
  materials: gltf.materials.length,
  skins: gltf.skins?.length || 0,
  joints: gltf.skins?.reduce((sum, skin) => sum + skin.joints.length, 0) || 0,
  animations: gltf.animations?.length || 0,
  morphTargets: gltf.meshes.reduce((sum, mesh) => sum + mesh.primitives.reduce((n, p) => n + (p.targets?.length || 0), 0), 0),
  vertices: positions.length,
  triangles: indices.length / 3,
  attributes: Object.keys(primitive.attributes),
  positionMin: position.min,
  positionMax: position.max,
  normalizedHeight: 4.15,
  normalizedTopY: 4.15,
  handoffHoodTopY: 4.09,
  hoodTopDiscrepancy: 0.06,
  originalIndexComponents: componentCount(false),
  positionWeldedComponentsAt1e6: componentCount(true),
  textures: (gltf.images || []).map(image => ({ name: image.name, mimeType: image.mimeType, bufferView: image.bufferView })),
  conclusion: 'No semantic node/material/skin separation. Index components and UV islands are not reliable part names; source .blend or named part/rig exchange file required.'
}
fs.writeFileSync(path.join(__dirname, 'glb-anatomy.json'), JSON.stringify(output, null, 2) + '\n')
console.log(JSON.stringify({ vertices: output.vertices, triangles: output.triangles, originalIndexComponents: output.originalIndexComponents, welded: output.positionWeldedComponentsAt1e6, skins: output.skins }, null, 2))
