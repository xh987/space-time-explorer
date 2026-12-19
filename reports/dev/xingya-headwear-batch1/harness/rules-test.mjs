/**
 * 头饰 batch1 · 互斥 / 嫩芽 / 帽兜 / 存档语义静态验证（不渲染）。
 *
 * 输入：
 *  - ../headwear-review.json（设计契约 mutualExclusion / globalRules）
 *  - ./vendor/catalog.js + look-adapter.js（feat/xingya-v1-enhance 5041575 的正式映射层）
 *
 * 说明：设计包 rules.mjs 依赖的 ./items.mjs 未随输入包提供，这里按 headwear-review.json
 * 的 mutualExclusion 字段重建等价规则，避免误用设计侧参考实现。
 * 输出：../out/rules-test.json
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ITEM_MAP, ALL_ITEMS, SLOT_ORDER, resolveLook, lookForTheme } from './vendor/catalog.js'
import { adaptLayers } from './vendor/look-adapter.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const review = JSON.parse(fs.readFileSync(path.join(ROOT, 'headwear-review.json'), 'utf8'))
const ITEMS = new Map(review.items.map((item) => [item.id, item]))
const SPROUT_NODE = 'Sprout'
const HAIR_NODES = ['hair', 'hairFront', 'hairBack']

function visibilityFor(layers) {
  const id = layers && layers.headwear
  const item = ITEMS.get(id)
  const hidden = new Set()
  if (item) {
    hidden.add(SPROUT_NODE)
    ;(item.mutualExclusion.suppressVisualSlots || []).forEach((slot) => {
      if (slot === 'hair') HAIR_NODES.forEach((node) => hidden.add(node))
      else hidden.add(slot)
    })
  }
  return { hidden: [...hidden], sproutVisible: !hidden.has(SPROUT_NODE), hairVisible: !hidden.has('hair') }
}

function wear(layers, id) {
  const item = ITEMS.get(id)
  if (!item) return { ok: false, reason: 'unknown-item', layers: { ...layers }, removed: [], replaced: null, visibility: visibilityFor(layers) }
  const next = { ...layers }
  const replaced = next.headwear && next.headwear !== id ? next.headwear : null
  const removed = []
  for (const slot of item.mutualExclusion.clearSlotsOnWear || []) {
    if (next[slot]) {
      removed.push({ slot, itemId: next[slot] })
      next[slot] = ''
    }
  }
  next.headwear = id
  return { ok: true, layers: next, removed, replaced, visibility: visibilityFor(next) }
}

function remove(layers, removedOnWear = []) {
  const next = { ...layers, headwear: '' }
  return {
    ok: true,
    layers: next,
    visibility: visibilityFor(next),
    restoredNodes: [SPROUT_NODE, ...HAIR_NODES],
    restoreClearedGearOnRemove: false,
    clearedStaysCleared: removedOnWear
  }
}

const results = []
const failures = []
function check(name, cond, detail) {
  const ok = Boolean(cond)
  results.push({ name, ok, detail })
  if (!ok) failures.push({ name, detail })
}

// ---------- A. 设计契约在正式 layers 形状上的语义验证 ----------
const baseGear = {
  headwear: 'hat-hood',
  glasses: 'history-glasses',
  mask: 'face-mask',
  ear: 'ear-hoop',
  hair: 'hair-long',
  top: 'history-robe',
  owned: ['hat-hood', 'history-glasses', 'face-mask', 'ear-hoop', 'hat-paper-boat']
}

for (const item of review.items) {
  const id = item.id
  const me = item.mutualExclusion
  const before = JSON.parse(JSON.stringify(baseGear))
  const w = wear(before, id)

  check(`${id}: 同槽替换 hat-hood`, w.ok && w.layers.headwear === id && w.replaced === 'hat-hood', { headwear: w.layers.headwear, replaced: w.replaced })
  check(`${id}: 戴帽隐藏 Sprout`, w.visibility.hidden.includes(SPROUT_NODE) && w.visibility.sproutVisible === false, w.visibility)

  const expectCleared = me.clearSlotsOnWear || []
  for (const slot of ['glasses', 'mask', 'ear']) {
    const shouldClear = expectCleared.includes(slot)
    const cleared = !w.layers[slot]
    check(`${id}: ${slot} ${shouldClear ? '戴帽真正清空' : '允许共存不清空'}`, shouldClear ? cleared : (w.layers[slot] === before[slot]), { slot, after: w.layers[slot], removed: w.removed })
  }
  check(`${id}: 仅渲染隐藏 hair 时不清 hair 存档`, w.layers.hair === before.hair, { hair: w.layers.hair, hidden: w.visibility.hidden })
  check(`${id}: 触摸 owned 不变`, JSON.stringify(w.layers.owned) === JSON.stringify(before.owned), w.layers.owned)
  check(`${id}: 其他槽位（top 等）不变`, w.layers.top === before.top, w.layers.top)
  const hidesHair = (me.suppressVisualSlots || []).includes('hair')
  check(`${id}: suppressVisualSlots 与 visibility 一致`, hidesHair ? !w.visibility.hairVisible : w.visibility.hairVisible, w.visibility)

  // 替换到另一件：嫩芽持续隐藏
  const other = review.items.find((x) => x.id !== id)
  const w2 = wear(w.layers, other.id)
  check(`${id}→${other.id}: 替换后嫩芽持续隐藏`, w2.visibility.sproutVisible === false && w2.visibility.hidden.includes(SPROUT_NODE), w2.visibility)
  check(`${id}→${other.id}: 替换后 headwear 为新件`, w2.layers.headwear === other.id, w2.layers.headwear)

  // 卸下：嫩芽恢复；被清空的眼镜/面具/耳饰不自动恢复；owned 不变
  const r = remove(w.layers, w.removed)
  check(`${id}: 卸下恢复 Sprout`, r.visibility.sproutVisible === true && r.visibility.hidden.length === 0, r.visibility)
  if (expectCleared.length) {
    check(`${id}: 卸下不自动恢复被清空槽位`, expectCleared.every((slot) => !r.layers[slot]), { cleared: expectCleared, layers: { glasses: r.layers.glasses, mask: r.layers.mask, ear: r.layers.ear } })
    check(`${id}: 卸下后已清空件仍保留在 owned`, JSON.stringify(r.layers.owned) === JSON.stringify(before.owned), r.layers.owned)
  } else {
    check(`${id}: 普通件卸下后眼镜/面具/耳饰仍在`, ['glasses', 'mask', 'ear'].every((slot) => r.layers[slot] === before[slot]), { glasses: r.layers.glasses, mask: r.layers.mask, ear: r.layers.ear })
  }

  // 未知 ID：拒绝且不改变 layers
  const snapshot = JSON.stringify(w.layers)
  const bad = wear(w.layers, 'hat-unknown-404')
  check(`${id}: 未知 ID 拒绝且不改 layers`, bad.ok === false && JSON.stringify(bad.layers) === snapshot, { reason: bad.reason })
  check(`${id}: design contract hideNodesOnWear 含 Sprout`, (me.hideNodesOnWear || []).includes('Sprout'), me.hideNodesOnWear)
  check(`${id}: preserveOwned=true`, me.preserveOwned === true && me.restoreClearedGearOnRemove === false, { preserveOwned: me.preserveOwned, restoreClearedGearOnRemove: me.restoreClearedGearOnRemove })
}

// ---------- B. 当前正式映射层（feat 5041575）实测 ----------
const formal = {}
formal.itemMapHasBatch = Object.fromEntries(review.items.map((item) => [item.id, ITEM_MAP.has(item.id)]))
formal.slotCounts = {}
for (const item of ITEM_MAP.values()) formal.slotCounts[item.slot] = (formal.slotCounts[item.slot] || 0) + 1
formal.slotOrder = SLOT_ORDER
formal.hasMaskItem = (formal.slotCounts.mask || 0) > 0
formal.hasEarSlot = SLOT_ORDER.includes('ear')
formal.hasHairSlot = SLOT_ORDER.includes('hair')

formal.adapt_hoodFallback = adaptLayers({ headwear: 'hat-hood', glasses: 'history-glasses' }, 60, 'history')
formal.adapt_batchFallback = adaptLayers({ headwear: 'hat-paper-boat' }, 60, 'history')
formal.adapt_maskSuppressesGlasses = adaptLayers({ glasses: 'history-glasses', mask: 'face-mask' }, 60, 'history')
formal.resolve_maskDeletesGlasses = resolveLook({ glasses: 'history-glasses', mask: 'face-mask' })
formal.resolve_glassesCoexist = resolveLook({ headwear: 'history-cap', glasses: 'history-glasses' })
formal.presetHeadwear = lookForTheme('history').headwear

check('正式映射层：8 件均尚未进入 ITEM_MAP（符合只复验不接商品）', review.items.every((item) => ITEM_MAP.has(item.id) === false), formal.itemMapHasBatch)
check('正式映射层：现有眼镜↔面具互斥仍生效（resolveLook 删 glasses）', !formal.resolve_maskDeletesGlasses.glasses && Boolean(formal.resolve_maskDeletesGlasses.mask), formal.resolve_maskDeletesGlasses)
check('正式映射层：adaptLayers 用 suppressed-by-mask 抑制眼镜', formal.adapt_maskSuppressesGlasses.resolutions.some((r) => r.slot === 'glasses' && r.status === 'suppressed-by-mask') && !formal.adapt_maskSuppressesGlasses.look.glasses, formal.adapt_maskSuppressesGlasses.resolutions)
check('正式映射层：眼镜与学科帽可共存', formal.resolve_glassesCoexist.headwear === 'history-cap' && formal.resolve_glassesCoexist.glasses === 'history-glasses', formal.resolve_glassesCoexist)
check('正式映射层：hat-hood 不在 3D ITEM_MAP（3D 下走学科主题 fallback，不叠 2D 帽兜）', ITEM_MAP.has('hat-hood') === false && formal.adapt_hoodFallback.look.headwear === formal.presetHeadwear, formal.adapt_hoodFallback.resolutions)
check('正式映射层：batch 一件当前按 theme-fallback 处理（接入前）', formal.adapt_batchFallback.resolutions.some((r) => r.slot === 'headwear' && r.status === 'theme-fallback'), formal.adapt_batchFallback.resolutions)

const formalGaps = []
if (formal.hasMaskItem === false) formalGaps.push('正式 3D catalog 无 mask 槽商品（slots: ' + SLOT_ORDER.join('/') + '）；面具互斥只能在映射层用层数据验证')
if (formal.hasEarSlot === false) formalGaps.push('正式 3D catalog 无 ear 槽与耳饰 3D 模型；潜水盔 clearSlots.ear 与长耳饰检查暂无 3D 对象')
if (formal.hasHairSlot === false) formalGaps.push('正式 v1 无独立 hair/hairFront/hairBack 3D 节点（base GLB 为单 Mesh，刘海烘焙在贴图）；长发/胡子/发型的渲染隐藏与穿插检查无可测几何')
formalGaps.push('正式 scene.js syncSproutVisibility 目前仅对 5 顶学科帽（ACADEMIC_HAT_IDS）隐藏嫩芽；接入 8 件前需把「任意隐藏嫩芽头饰」纳入统一判定，且 helm-diver 需同步隐藏 hair 节点（若未来 3D 化）')
formalGaps.push('正式 catalog.js resolveLook / look-adapter.adaptLayers 目前没有 headwear.clearSlotsOnWear 解析；helm-diver 的 glasses/mask/ear 清除与 tryOn 同解析需在接入时补入，且不能动 owned')
formalGaps.push('设计包 rules.mjs 依赖的 ./items.mjs 未随输入包提供（SHA256SUMS 中也没有），本验证改用 headwear-review.json 的 mutualExclusion 重建规则')

const out = {
  schema: 'xingya-headwear-batch1/rules-test/v1',
  generatedAt: new Date().toISOString(),
  source: { review: 'headwear-review.json', formalMapping: 'feat/xingya-v1-enhance@5041575 src/v3/{catalog,look-adapter}.js' },
  summary: { checks: results.length, passed: results.filter((r) => r.ok).length, failed: failures.length },
  failures,
  formal,
  formalGaps,
  contractChecks: results
}
fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true })
fs.writeFileSync(path.join(ROOT, 'out', 'rules-test.json'), JSON.stringify(out, null, 2))
console.log('rules-test:', out.summary.passed + '/' + out.summary.checks, 'failed', out.summary.failed)
for (const f of failures) console.log(' FAIL', f.name, JSON.stringify(f.detail))
console.log('formal gaps:', formalGaps.length)
for (const g of formalGaps) console.log(' -', g)
if (failures.length) process.exitCode = 1
