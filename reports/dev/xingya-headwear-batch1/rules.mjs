import { ITEM_MAP } from './items.mjs'

export const SPROUT_NODE = 'Sprout'
export const HAIR_NODES = ['hair', 'hairFront', 'hairBack']

/**
 * 设计参考实现：输入现有 layers，返回新 layers 与被真正摘下的槽位。
 * 不读写 owned / achievements / storage；正式接入应并入 applyFaceConflicts，
 * 并让试穿预览复用同一函数。
 */
export function wearDesignHeadwear(layers, id) {
  const item = ITEM_MAP[id]
  if (!item) {
    return { ok: false, reason: 'unknown-item', layers: { ...(layers || {}) }, removed: [], replaced: null }
  }
  const next = { ...(layers || {}) }
  const removed = []
  const replaced = next.headwear && next.headwear !== id ? next.headwear : null
  for (const slot of item.clearSlots) {
    if (next[slot]) {
      removed.push({ slot, itemId: next[slot] })
      next[slot] = ''
    }
  }
  next.headwear = id
  return { ok: true, layers: next, removed, replaced }
}

/** 卸下头饰：只恢复由头饰控制的嫩芽/头发可见性，不自动恢复被摘下的眼镜等。 */
export function removeDesignHeadwear(layers) {
  const next = { ...(layers || {}), headwear: '' }
  return {
    ok: true,
    layers: next,
    visibility: visibilityForLook(next),
    restoredNodes: [SPROUT_NODE, ...HAIR_NODES],
    note: '眼镜、面具、耳饰不会自动重新穿上。'
  }
}

/** 渲染层可见性；返回的是隐藏节点，不修改 layers 或拥有数据。 */
export function visibilityForLook(layers) {
  const id = layers && layers.headwear
  const item = ITEM_MAP[id]
  const hidden = new Set()
  if (item) {
    hidden.add(SPROUT_NODE)
    item.suppressVisualSlots.forEach((slot) => {
      if (slot === 'hair') HAIR_NODES.forEach((node) => hidden.add(node))
      else hidden.add(slot)
    })
  }
  return { hidden: [...hidden], sproutVisible: !hidden.has(SPROUT_NODE), hairVisible: !hidden.has('hair') }
}

/** 试穿/穿戴前提示；同槽帽兜只会被替换，不会与本批帽子共存。 */
export function describeDesignConflicts(id) {
  const item = ITEM_MAP[id]
  if (!item) return null
  return {
    sameSlotReplaced: ['headwear'],
    removedSlots: item.clearSlots,
    visuallySuppressedSlots: item.suppressVisualSlots,
    hiddenNodes: [SPROUT_NODE, ...(id === 'helm-diver' ? HAIR_NODES : [])],
    restoreOnRemove: [SPROUT_NODE, ...(id === 'helm-diver' ? HAIR_NODES : [])],
    restoreClearedGearOnRemove: false,
    ownedItemsChanged: false
  }
}
