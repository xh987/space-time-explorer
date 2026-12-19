import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAvatarStageGuard } from '../src/v3/avatar-stage-guard.js'
import { layersToLook } from '../src/v3/look-adapter.js'
import { lookSignature, lookSnapshotKey } from '../src/v3/look-snapshot.js'
import { normalizeCompanionOutfits } from '../src/utils/layerMerge.js'
import { wearLayer } from '../src/utils/companion.js'
import { HAIR_COLORS } from '../src/utils/partnerCatalog.js'
import { HEADWEAR_BATCH1_ITEMS } from '../src/v3/headwear-batch1.js'
import { ACCESSORY_ITEMS } from '../src/v3/accessory-catalog.js'
import { BOTTOMS_SHOES_ITEMS } from '../src/v3/bottoms-shoes-catalog.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const AVATAR = path.join(ROOT, 'src/components/Xingya3DAvatar.vue')
const sleep = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))

// 对照组件 setup 的简化舞台：并发 setup（onMounted + onActivated）+ 场景池 + 单飞闸门
function createStageHarness(pool) {
  const guard = createAvatarStageGuard()
  let scene = null
  let created = 0
  const makeScene = (id) => ({
    id,
    look: null,
    attachedHost: null,
    attach(host) { this.attachedHost = host; host.canvases.push(this); return true },
    detach() {
      if (this.attachedHost) {
        this.attachedHost.canvases = this.attachedHost.canvases.filter((c) => c !== this)
        this.attachedHost = null
      }
    },
    setLook(look) { this.look = { ...look } }
  })
  async function setup(host, look) {
    if (scene) return null
    const token = guard.begin()
    await sleep(0)
    // 与组件一致：nextTick 后先做代数围栏，再取池场景 / 新建场景
    if (!guard.isCurrent(token) || scene) return null
    const pooled = pool.take()
    if (pooled && pooled.attach(host)) {
      scene = pooled
      scene.setLook(look)
      return scene
    }
    await sleep(0)
    if (!guard.isCurrent(token)) return null
    created += 1
    const fresh = makeScene(`new-${created}`)
    fresh.attach(host)
    scene = fresh
    scene.setLook(look)
    return scene
  }
  function teardown() {
    guard.invalidate()
    if (scene) {
      scene.detach()
      pool.put(scene)
      scene = null
    }
  }
  return {
    setup,
    teardown,
    refresh(look) { if (scene) scene.setLook(look) },
    getScene: () => scene,
    getCreated: () => created
  }
}

function createPool() {
  const items = []
  return {
    take() { return items.pop() || null },
    put(scene) { items.push(scene) },
    size: () => items.length
  }
}

test('重启后换装：二次进入并发 setup 只挂一个场景，换装更新的是可见池场景（防双 canvas 旧 look 回归）', async () => {
  const pool = createPool()
  const stage = createStageHarness(pool)
  const host = { canvases: [] }
  const lookA = { top: 'history-robe', hairColor: 'hc-ink', headwear: 'hat-paper-boat' }
  // 首次进入：空池 + onMounted/onActivated 并发触发
  await Promise.all([stage.setup(host, lookA), stage.setup(host, lookA)])
  assert.equal(host.canvases.length, 1, '首次进入只能有一块舞台画布')
  assert.equal(stage.getCreated(), 1, '首次进入只新建一个场景')
  assert.deepEqual(stage.getScene().look, lookA)
  // 首次试穿立即更新
  const lookB = { ...lookA, hairColor: 'hc-honey' }
  stage.refresh(lookB)
  assert.equal(stage.getScene().look.hairColor, 'hc-honey')

  // 退出页面：场景放回池
  stage.teardown()
  assert.equal(pool.size(), 1)
  assert.equal(host.canvases.length, 0)

  // 再次进入（重启后）：池里有旧场景，同时 onMounted/onActivated 并发调用 setup
  await Promise.all([stage.setup(host, lookB), stage.setup(host, lookB)])
  assert.equal(host.canvases.length, 1, '二次进入不能叠第二块画布')
  assert.equal(stage.getCreated(), 1, '二次进入应复用池场景，不应新建第二个场景')
  assert.equal(stage.getScene().id, 'new-1', '复用首次进入的池场景')
  assert.deepEqual(stage.getScene().look, lookB)

  // 重启后换装：refresh 必须作用在可见的池场景上
  const lookC = { ...lookB, hairColor: 'hc-violet' }
  stage.refresh(lookC)
  assert.equal(host.canvases[0].look.hairColor, 'hc-violet', '可见画布应立刻变成新 look')

  // 再次退出/进入再换：仍保持单场景
  stage.teardown()
  await Promise.all([stage.setup(host, lookC), stage.setup(host, lookC)])
  assert.equal(host.canvases.length, 1)
  const lookD = { ...lookC, headwear: 'hat-rocket' }
  stage.refresh(lookD)
  assert.equal(host.canvases[0].look.headwear, 'hat-rocket')
})

test('单飞闸门语义：并发 begin 只有最后一次有效，invalidate 使未完成初始化失效', () => {
  const guard = createAvatarStageGuard()
  const a = guard.begin()
  const b = guard.begin()
  assert.equal(guard.isCurrent(a), false)
  assert.equal(guard.isCurrent(b), true)
  guard.invalidate()
  assert.equal(guard.isCurrent(b), false)
  const c = guard.begin()
  assert.equal(guard.isCurrent(c), true)
  assert.equal(guard.isCurrent(a), false)
})

test('Xingya3DAvatar 接入单飞闸门：nextTick 之后、取池场景之前校验代数', () => {
  const source = fs.readFileSync(AVATAR, 'utf8')
  assert.ok(source.includes("import { createAvatarStageGuard } from '../v3/avatar-stage-guard.js'"))
  assert.ok(source.includes('const setupGuard = createAvatarStageGuard()'))
  assert.ok(source.includes('const token = setupGuard.begin()'))
  assert.ok(source.includes('setupGuard.invalidate()'))
  assert.equal(/\bgeneration\b|\bmyGeneration\b/.test(source.replace(/\/\/.*$/gm, '')), false, '不应残留旧 generation 变量')
  const setupStart = source.indexOf('async function setup()')
  const setupEnd = source.indexOf('function refresh()', setupStart)
  const setupBody = source.slice(setupStart, setupEnd)
  const awaitAt = setupBody.indexOf('await nextTick()')
  const guardAt = setupBody.indexOf('setupGuard.isCurrent(token)')
  const pooledAt = setupBody.indexOf('acquirePooledScene()')
  assert.ok(awaitAt > 0 && guardAt > awaitAt, 'await nextTick 之后必须校验 isCurrent')
  assert.ok(pooledAt > guardAt, '必须先校验代数再取池场景')
  assert.ok(setupBody.includes('onReady: () => {\n        if (!setupGuard.isCurrent(token)) return'))
  assert.ok(setupBody.includes('onError: () => {\n        if (!setupGuard.isCurrent(token)) return'))
})

test('重启后换装数据路径：存档恢复后 8 头饰 / 8 裤鞋 / 8 发色 / 20 配饰逐件更新 look 与快照缓存键', () => {
  const baseLayers = { top: 'history-robe', headwear: 'hat-paper-boat', bottom: 'bot-pants', shoes: 'shoe-sneaker', hairColor: 'hc-ink' }
  const allItems = [
    ...HEADWEAR_BATCH1_ITEMS,
    ...BOTTOMS_SHOES_ITEMS,
    ...ACCESSORY_ITEMS
  ]
  const owned = Array.from(new Set([
    ...baseLayers.top ? [baseLayers.top] : [],
    ...Object.values(baseLayers),
    ...HAIR_COLORS.map((row) => row[0]),
    ...allItems.map((item) => item.id)
  ]))
  // 模拟写入本地存档 → 重启归一化恢复
  const saved = JSON.parse(JSON.stringify({
    coins: 5000,
    companionOutfits: { owned, layers: baseLayers, wearing: 'outfit-old', wearingCharacter: 'char-old' }
  }))
  const restored = normalizeCompanionOutfits(saved.companionOutfits)
  assert.equal(restored.wearing, '', '整套旧 wearing 字段归一化为空（老档兼容，不代表换装状态）')
  assert.equal(restored.layers.hairColor, 'hc-ink')
  assert.equal(restored.layers.headwear, 'hat-paper-boat')
  assert.equal(restored.layers.bottom, 'bot-pants')
  assert.equal(restored.layers.shoes, 'shoe-sneaker')

  let user = { coins: 5000, companionOutfits: restored }
  let look = layersToLook(user.companionOutfits.layers, 60, 'history')
  let sig = lookSignature(look)
  let key = lookSnapshotKey(look, 'quiz', 192, 1)
  assert.equal(look.hairColor, 'hc-ink')
  assert.equal(look.headwear, 'hat-paper-boat')

  const changed = []
  const wearAndCheck = (item, checkKey) => {
    assert.ok(user.companionOutfits.owned.includes(item.id), `${item.id} 已拥有`)
    const beforeSig = sig
    const beforeKey = key
    user = wearLayer(user, item.slot, item.id).data
    look = layersToLook(user.companionOutfits.layers, 60, 'history')
    if (checkKey === 'hairColor') assert.equal(look.hairColor, item.id)
    else if (checkKey) assert.equal(look[checkKey], item.id, `${item.id} 应在 look.${checkKey} 生效`)
    sig = lookSignature(look)
    key = lookSnapshotKey(look, 'quiz', 192, 1)
    assert.notEqual(sig, beforeSig, `${item.id} 换装后 look 签名应变化`)
    assert.notEqual(key, beforeKey, `${item.id} 换装后快照缓存键应变化（不命中旧值）`)
    // 重启再恢复应保留刚换的件
    const again = normalizeCompanionOutfits(JSON.parse(JSON.stringify(user.companionOutfits)))
    assert.equal(again.layers[item.slot], item.id, `${item.id} 存档往返后仍生效`)
    const restoredLook = layersToLook(again.layers, 60, 'history')
    assert.equal(lookSnapshotKey(restoredLook, 'quiz', 192, 1), key, `${item.id} 重启恢复后快照键一致`)
    changed.push(item.id)
  }

  const headwear = HEADWEAR_BATCH1_ITEMS.filter((item) => item.slot === 'headwear')
  const bottoms = BOTTOMS_SHOES_ITEMS.filter((item) => item.slot === 'bottom')
  const shoes = BOTTOMS_SHOES_ITEMS.filter((item) => item.slot === 'shoes')
  assert.equal(headwear.length, 8, '8 头饰')
  assert.equal(bottoms.length, 4, '4 裤')
  assert.equal(shoes.length, 4, '4 鞋')
  assert.equal(HAIR_COLORS.length, 8, '8 发色')
  assert.equal(ACCESSORY_ITEMS.length, 20, '20 配饰')

  // 基准 look 已戴 hat-paper-boat，先换其余 7 件再切回第 1 件，保证 8 件都产生变化
  for (const item of [...headwear.slice(1), headwear[0]]) wearAndCheck(item, 'headwear')
  // 基准已穿 bot-pants / shoe-sneaker / hc-ink，各槽位轮换到其余件后再切回首件
  for (const item of [...bottoms.slice(1), bottoms[0]]) wearAndCheck(item, 'bottom')
  for (const item of [...shoes.slice(1), shoes[0]]) wearAndCheck(item, 'shoes')
  for (const row of [...HAIR_COLORS.slice(1), HAIR_COLORS[0]]) {
    wearAndCheck({ id: row[0], slot: 'hairColor', name: row[1] }, 'hairColor')
  }
  // 配饰按槽位顺序：头饰配饰 → 虹膜（无镜/面具时生效）→ 眼镜 → 面具（覆盖眼镜）→ 徽章/手持
  const bySlot = (slot) => ACCESSORY_ITEMS.filter((item) => item.slot === slot)
  for (const item of bySlot('headwear')) wearAndCheck(item, 'headwear')
  for (const item of bySlot('iris')) wearAndCheck(item, 'iris')
  for (const item of bySlot('glasses')) wearAndCheck(item, 'glasses')
  for (const item of bySlot('mask')) wearAndCheck(item, 'mask')
  for (const item of bySlot('badge')) wearAndCheck(item, 'badge')
  for (const item of bySlot('tool')) wearAndCheck(item, 'tool')
  assert.equal(changed.length, 8 + 4 + 4 + 8 + 20, '覆盖 8 头饰 + 8 裤鞋 + 8 发色 + 20 配饰')
})
