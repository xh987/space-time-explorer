import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import contract from '../src/v3/base-socket-map.js'
import { SOCKET_MAP, rootPositionToSocketLocal } from '../src/v3/base-sockets.js'

const glbPath = new URL('../src/static/xingya-base-v2.glb', import.meta.url)
const bytes = readFileSync(glbPath)
function readGlbJson(buffer) {
  let offset = 12
  while (offset < buffer.length) {
    const length = buffer.readUInt32LE(offset)
    const type = buffer.toString('ascii', offset + 4, offset + 8)
    if (type === 'JSON') return JSON.parse(buffer.subarray(offset + 8, offset + 8 + length).toString('utf8'))
    offset += 8 + length
  }
  throw new Error('no JSON chunk')
}
const gltf = readGlbJson(bytes)

test('zip 中的 v1 与当前 v1 完全一致，v2 是独立重建文件', () => {
  const v1 = readFileSync(new URL('../src/static/xingya-base.glb', import.meta.url))
  const hash = data => createHash('sha256').update(data).digest('hex')
  assert.equal(hash(v1), 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51')
  assert.notEqual(hash(v1), hash(bytes))
  assert.ok(bytes.length > 100000)
})

test('v2 GLB 含24骨/47固定点/独立部件/蒙皮，单材质且无外部贴图', () => {
  assert.equal(gltf.skins.length, 1, '所有 skinned mesh 共享同一份24关节 skin')
  assert.equal(gltf.skins[0].joints.length, 24)
  assert.equal(gltf.animations, undefined)
  // GLTFExporter 会为 SkinnedMesh 与普通 Mesh 各复制一份同一顶点色材质。
  assert.ok(gltf.materials.length >= 1 && gltf.materials.length <= 2)
  assert.ok(gltf.materials.every(m => m.name.startsWith('XingyaVertexColor')))
  assert.equal(gltf.textures, undefined)
  assert.equal(gltf.images, undefined)
  const names = new Set(gltf.nodes.map(n => n.name))
  for (const name of Object.keys(SOCKET_MAP)) assert.ok(names.has(name), `GLB 缺 node ${name}`)
  for (const part of ['body', 'head', 'face', 'hair', 'hood', 'sprout', 'earL', 'earR', 'eyeL', 'eyeR', 'mouth']) assert.ok(names.has(part), `缺独立部件 ${part}`)
  const skinned = gltf.meshes.flatMap(m => m.primitives).filter(p => p.attributes.JOINTS_0 && p.attributes.WEIGHTS_0)
  assert.ok(skinned.length >= 10)
  const positions = gltf.accessors[gltf.meshes.flatMap(m => m.primitives)[0].attributes.POSITION]
  assert.ok(positions.count > 0)
})

test('v2 几何预算约1.28万顶点/1.97万三角形，不超过24k三角形', () => {
  let triangles = 0
  let vertices = 0
  for (const mesh of gltf.meshes) {
    for (const primitive of mesh.primitives) {
      vertices += gltf.accessors[primitive.attributes.POSITION].count
      if (primitive.indices !== undefined) triangles += gltf.accessors[primitive.indices].count / 3
      else triangles += gltf.accessors[primitive.attributes.POSITION].count / 3
    }
  }
  assert.ok(triangles > 15000 && triangles < 24000, `triangles=${triangles}`)
  assert.ok(vertices > 10000 && vertices < 16000, `vertices=${vertices}; 防止非索引合并导致顶点膨胀`)
})

test('部件显隐同时作用于节点和 rig 下的 skinned mesh，鞋类隐藏左右基础足', async () => {
  const { setBasePartVisible, setBaseFootwearHidden } = await import('../src/v3/base-v2.js')
  const root = new THREE.Group()
  const hood = new THREE.Group(); hood.name = 'hood'
  const hoodMesh = new THREE.Mesh(); hoodMesh.name = 'skinned-hood'
  root.add(hood, hoodMesh)
  const base = { root }
  assert.equal(setBasePartVisible(base, 'hood', false), true)
  assert.equal(hood.visible, false)
  assert.equal(hoodMesh.visible, false)
  setBasePartVisible(base, 'hood', true)
  assert.equal(hood.visible, true)
  assert.equal(hoodMesh.visible, true)
  for (const side of ['L', 'R']) {
    const foot = new THREE.Mesh(); foot.name = `skinned-foot${side}`
    const ankle = new THREE.Mesh(); ankle.name = `skinned-ankle${side}`
    root.add(foot, ankle)
  }
  setBaseFootwearHidden(base, true)
  assert.equal(root.getObjectByName('skinned-footL').visible, false)
  assert.equal(root.getObjectByName('skinned-ankleR').visible, false)
  setBaseFootwearHidden(base, false)
  assert.equal(root.getObjectByName('skinned-footR').visible, true)
})

test('47点契约仍闭合，耳/戒指/脚使用重建后的新坐标', () => {
  assert.equal(Object.keys(SOCKET_MAP).length, 47)
  assert.equal(contract.counts.actualBonesIncluded, 24)
  assert.deepEqual(SOCKET_MAP.earL.worldPosition, [0.6, 3.17, 0.51])
  assert.deepEqual(SOCKET_MAP.earR.worldPosition, [-0.6, 3.17, 0.51])
  assert.deepEqual(SOCKET_MAP.earringL.localPosition, [0.06, -0.04, 0.07])
  assert.deepEqual(SOCKET_MAP.earringR.localPosition, [-0.06, -0.04, 0.07])
  assert.deepEqual(SOCKET_MAP.mouth.worldPosition, [0, 2.68, 0.56])
  assert.equal(SOCKET_MAP.ringL.worldPosition[1], 1.33)
  assert.equal(SOCKET_MAP.footL.worldPosition[0], 0.32)
  assert.deepEqual(rootPositionToSocketLocal('footL', [0.32, 0, 0]), [0, -0.1, -0.14])
  const hatOffset = rootPositionToSocketLocal('hat', [0, 3.85, 0.045])
  assert.ok(Math.abs(hatOffset[1] + 0.15) < 1e-9)
  assert.ok(Math.abs(hatOffset[2] - 0.025) < 1e-9)
})

test('资源选择器默认/非法版本使用 v1，显式 v2 才返回新 GLB；尚未接入正式场景自动降级', async () => {
  // 纯函数策略，避免在 Node 中实例化 WebGLRenderer。
  const { resolveBaseAsset } = await import('../src/v3/base-v2.js')
  assert.equal(resolveBaseAsset('v1'), '/static/xingya-base.glb')
  assert.equal(resolveBaseAsset('v2'), '/static/xingya-base-v2.glb')
  assert.equal(resolveBaseAsset('invalid'), '/static/xingya-base.glb')
})
