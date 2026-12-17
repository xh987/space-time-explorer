import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import contract from '../src/v3/base-socket-map.js'
import {
  SOCKET_MAP, SOCKET_NAMES, getSocket, socketLineage,
  rootPositionToSocketLocal, createSocketRig, validateSocketMap
} from '../src/v3/base-sockets.js'

test('49 个固定点位覆盖头脸/躯干/四肢/配件，父子链和局部坐标闭合', () => {
  const result = validateSocketMap()
  assert.deepEqual(result.errors, [])
  assert.equal(result.count, 49)
  assert.equal(SOCKET_NAMES.length, 49)
  assert.equal(contract.counts.actualBonesIncluded, 24)
  assert.equal(contract.counts.actualNodesWrittenToGlb, 49)
  assert.match(contract.status, /procedural-rebuild/)
  assert.equal(getSocket('footL').parent, 'ankleL')
  assert.equal(getSocket('earringL').parent, 'earL')
  assert.equal(getSocket('ringL').parent, 'handL')
  assert.equal(getSocket('backpack').parent, 'back')
  assert.deepEqual(socketLineage('fingerRingR'), ['root', 'hip', 'spine', 'chest', 'shoulderR', 'upperArmR', 'elbowR', 'wristR', 'handR', 'fingerRingR'])
  assert.equal(getSocket('fingerRingL').kind, 'empty')
  assert.equal(getSocket('ringL').confidence, 'legacy-palm-root-deprecated')
  assert.deepEqual(socketLineage('footL'), ['root', 'hip', 'thighL', 'kneeL', 'ankleL', 'footL'])
})

test('旧根坐标只转换一次为父局部坐标，避免二次叠加', () => {
  const near = (actual, expected) => actual.forEach((value, axis) => assert.ok(Math.abs(value - expected[axis]) < 1e-9))
  near(rootPositionToSocketLocal('glasses', [0, 3.1, 0.858]), [0, 0, -0.022])
  near(rootPositionToSocketLocal('backpack', [0, 2.29, -0.7]), [0, 0, 0])
  near(rootPositionToSocketLocal('back', [0, 2.29, -0.7]), [0, -0.01, -0.23])
  assert.throws(() => rootPositionToSocketLocal('head', [0, 3]), /必须为/)
  assert.throws(() => getSocket('earX'), /未知星芽点位/)
})

test('v1 运行时预览 rig 为49个契约点创建Group空节点，不伪装成Bone', () => {
  const rig = createSocketRig(THREE)
  assert.equal(rig.nodes.size, 49)
  let groups = 0
  rig.root.traverse((object) => {
    if (object.userData.socket) {
      groups += 1
      assert.ok(object.isGroup)
      assert.equal(object.isBone, undefined)
      assert.equal(object.userData.actualBone, false)
    }
  })
  assert.equal(groups, 49)
  rig.root.updateMatrixWorld(true)
  for (const [name, node] of rig.nodes) {
    const world = new THREE.Vector3().setFromMatrixPosition(node.matrixWorld)
    const expected = SOCKET_MAP[name].worldPosition
    for (let axis = 0; axis < 3; axis += 1) assert.ok(Math.abs(world.getComponent(axis) - expected[axis]) < 1e-5, `${name} world axis ${axis}`)
  }
})

test('源 GLB 保持原始单Mesh且哈希未被拆分流程改变', () => {
  const bytes = readFileSync(new URL('../src/static/xingya-base.glb', import.meta.url))
  const hash = createHash('sha256').update(bytes).digest('hex')
  assert.equal(bytes.length, 1440768)
  assert.equal(hash, 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51')
})
