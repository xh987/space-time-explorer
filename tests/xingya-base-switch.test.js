import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { resolveBaseVersion } from '../src/v3/base-select.js'
import { V2Wardrobe, V2_SOCKET_BY_ITEM } from '../src/v3/v2-mount.js'

function fakeBase() {
  const root = new THREE.Group()
  const sockets = new Map()
  for (const [name, position] of [
    ['hat', [0, 4, 0.02]],
    ['glasses', [0, 3.1, 0.88]],
    ['chest', [0, 2.18, 0.02]],
    ['back', [0, 2.3, -0.47]],
    ['backpack', [0, 2.29, -0.7]],
    ['handL', [0.6, 1.4, 0.46]]
  ]) {
    const socket = new THREE.Group()
    socket.name = name
    socket.position.set(...position)
    root.add(socket)
    sockets.set(name, socket)
  }
  const scene = new THREE.Group()
  scene.add(root)
  return { root, sockets, scene }
}

test('基础模型版本选择：默认 v1，URL/本地开关显式启用 v2，非法值回退 v1', () => {
  assert.equal(resolveBaseVersion({}), 'v1')
  assert.equal(resolveBaseVersion({ search: '' }), 'v1')
  assert.equal(resolveBaseVersion({ search: '?xingyaBase=v2' }), 'v2')
  assert.equal(resolveBaseVersion({ search: '?xingyaBase=v1' }), 'v1')
  assert.equal(resolveBaseVersion({ stored: 'v2' }), 'v2')
  assert.equal(resolveBaseVersion({ search: '?xingyaBase=foo' }), 'v1')
  assert.equal(resolveBaseVersion({ stored: 'foo' }), 'v1')
  // 显式场景参数优先，且非法参数不会回落到本地存储的 v2。
  assert.equal(resolveBaseVersion({ option: 'v1', search: '?xingyaBase=v2', stored: 'v2' }), 'v1')
  assert.equal(resolveBaseVersion({ option: 'v2', search: '?xingyaBase=v1' }), 'v2')
  assert.equal(resolveBaseVersion({ option: 'bad', stored: 'v2' }), 'v1')
})

test('V2Wardrobe 把可代码适配的 39 件挂到 socket，并保持 bind 世界位置', () => {
  const adapted = Object.keys(V2_SOCKET_BY_ITEM)
  assert.equal(adapted.length, 39)
  for (const id of ['crown-cards', 'crown-atlas', 'headwear-fivecrown', 'glass-star', 'history-glasses', 'morality-glasses', 'top-robe', 'top-jacket', 'back-cape', 'back-halo', 'back-expedition',
    'history-scrollpack', 'geography-backpack', 'morality-satchel', 'biology-leafpack', 'chemistry-flaskpack',
    'history-scroll', 'geography-compass', 'morality-book', 'biology-lens', 'chemistry-flask',
    'history-badge', 'geography-badge', 'morality-badge', 'biology-badge', 'chemistry-badge',
    'history-cap', 'geography-hat', 'morality-beret', 'biology-leafhat', 'chemistry-beret',
    'geography-glasses', 'biology-goggles', 'chemistry-goggles']) {
    assert.ok(adapted.includes(id), `${id} 应已适配`)
  }
  const covers = new Set(Object.values(V2_SOCKET_BY_ITEM))
  for (const socket of ['hat', 'glasses', 'chest', 'back', 'backpack', 'handL']) assert.ok(covers.has(socket))

  const base = fakeBase()
  const wardrobe = new V2Wardrobe(base)
  base.scene.add(wardrobe.root)
  wardrobe.applyLook({ headwear: 'crown-cards' })
  const record = wardrobe.slots.get('headwear')
  assert.equal(record.object.parent, base.sockets.get('hat'))
  assert.equal(record.object.userData.v2Socket, 'hat')
  const world = record.object.getWorldPosition(new THREE.Vector3())
  assert.ok(Math.abs(world.x) < 1e-9)
  assert.ok(Math.abs(world.y - 4.16) < 1e-9, `crown y=${world.y}`)
  assert.ok(Math.abs(world.z) < 1e-9)
  assert.deepEqual(wardrobe.stats(), { slots: ['headwear'], mounted: 1, rootSpace: 0, dye: null })
})

test('同槽替换会释放旧挂件并重新挂到 socket，不叠加残留', () => {  const base = fakeBase()
  const wardrobe = new V2Wardrobe(base)
  base.scene.add(wardrobe.root)
  wardrobe.applyLook({ headwear: 'crown-cards' })
  const first = wardrobe.slots.get('headwear').object
  wardrobe.applyLook({ headwear: 'crown-atlas' })
  const second = wardrobe.slots.get('headwear').object
  assert.notEqual(first, second)
  assert.equal(first.parent, null)
  assert.equal(second.parent, base.sockets.get('hat'))
  const hatChildren = base.sockets.get('hat').children.filter((child) => child.userData.slot === 'headwear')
  assert.equal(hatChildren.length, 1)
  wardrobe.applyLook({})
  assert.equal(wardrobe.slots.size, 0)
  assert.equal(base.sockets.get('hat').children.filter((child) => child.userData.slot === 'headwear').length, 0)
})

test('未适配商品仍按根空间渲染并在 stats 中标记，取景切换只改可见性', () => {
  const base = fakeBase()
  const wardrobe = new V2Wardrobe(base)
  base.scene.add(wardrobe.root)
  wardrobe.applyLook({ bg: 'history-bg' })
  assert.equal(wardrobe.stats().rootSpace, 1)
  assert.equal(wardrobe.stats().mounted, 0)
  for (const record of wardrobe.slots.values()) assert.equal(record.object.parent, wardrobe.root)
  wardrobe.setView('head')
  for (const record of wardrobe.slots.values()) {
    assert.equal(record.object.visible, record.visibility === 'head')
  }
  wardrobe.dispose()
  assert.equal(wardrobe.slots.size, 0)
  assert.equal(wardrobe.root.children.length, 0)
})

test('v2 版式微调只作用于背包/披风/远征包，并保持眼镜原世界坐标', () => {
  const base = fakeBase()
  const wardrobe = new V2Wardrobe(base)
  base.scene.add(wardrobe.root)
  wardrobe.applyLook({ back: 'back-cape' })
  const cape = wardrobe.slots.get('back').object
  // back socket 在 (0,2.3,-0.47)，披风原世界 z=-0.58 → 局部 -0.11，再 +0.08 贴背。
  assert.ok(Math.abs(cape.position.z + 0.03) < 1e-9, `cape local z=${cape.position.z}`)
  wardrobe.applyLook({ back: 'back-expedition' })
  const pack = wardrobe.slots.get('back').object
  // 远征包原世界 z=-0.56 → 局部 -0.09，再 +0.12。
  assert.ok(Math.abs(pack.position.z - 0.03) < 1e-9, `pack local z=${pack.position.z}`)
  wardrobe.applyLook({ glasses: 'glass-star' })
  const glasses = wardrobe.slots.get('glasses').object
  // 眼镜不加偏移：世界变换与 v1 根空间一致（星镜组自身 y=-0.09）。
  const world = glasses.getWorldPosition(new THREE.Vector3())
  assert.ok(Math.abs(world.y + 0.09) < 1e-9, `glasses world y=${world.y}`)
  wardrobe.dispose()
})

test('v2 上衣切换会调用 _DYE_ROLE 染色并在脱衣时复位', () => {
  const base = fakeBase()
  const wardrobe = new V2Wardrobe(base)
  base.scene.add(wardrobe.root)
  wardrobe.applyLook({ top: 'top-robe' })
  assert.equal(wardrobe.stats().dye, '7661b8')
  wardrobe.applyLook({ top: 'geography-jacket' })
  assert.equal(wardrobe.stats().dye, '5c9fbd')
  // 反复换色仍按调色板取值，不累积。
  wardrobe.applyLook({ top: 'top-robe' })
  wardrobe.applyLook({ top: 'geography-jacket' })
  assert.equal(wardrobe.stats().dye, '5c9fbd')
  wardrobe.applyLook({})
  assert.equal(wardrobe.stats().dye, null)
  wardrobe.dispose()
})

test('5 件背包挂 backpack socket 并重建肩带；手持随 handL、徽章随 chest 运动', () => {
  const base = fakeBase()
  const wardrobe = new V2Wardrobe(base)
  base.scene.add(wardrobe.root)

  wardrobe.applyLook({ back: 'history-scrollpack' })
  const pack = wardrobe.slots.get('back').object
  assert.equal(pack.parent, base.sockets.get('backpack'))
  assert.equal(pack.userData.v2Socket, 'backpack')
  // v1 旧肩带隐藏，新肩带与调节扣按 v2 表面生成。
  const oldStraps = pack.children.filter((child) => child.name.startsWith('shoulder-strap-'))
  assert.ok(oldStraps.length >= 2)
  assert.ok(oldStraps.every((child) => child.visible === false))
  assert.ok(pack.children.some((child) => child.name === 'v2-shoulder-strap-L'))
  assert.ok(pack.children.some((child) => child.name === 'v2-shoulder-strap-R'))

  wardrobe.applyLook({ tool: 'history-scroll' })
  const tool = wardrobe.slots.get('tool').object
  assert.equal(tool.parent, base.sockets.get('handL'))
  const toolBefore = tool.getWorldPosition(new THREE.Vector3())
  base.sockets.get('handL').rotation.z = -0.8
  base.sockets.get('handL').updateWorldMatrix(true, true)
  const toolAfter = tool.getWorldPosition(new THREE.Vector3())
  assert.ok(toolBefore.distanceTo(toolAfter) > 0.1, '抬手后手持物应世界位移')

  wardrobe.applyLook({ badge: 'history-badge' })
  const badge = wardrobe.slots.get('badge').object
  assert.equal(badge.parent, base.sockets.get('chest'))
  const badgeBefore = badge.getWorldPosition(new THREE.Vector3())
  base.sockets.get('chest').rotation.y = 0.5
  base.sockets.get('chest').updateWorldMatrix(true, true)
  const badgeAfter = badge.getWorldPosition(new THREE.Vector3())
  assert.ok(badgeBefore.distanceTo(badgeAfter) > 0.1, '转体后徽章应世界位移')
  wardrobe.dispose()
})
