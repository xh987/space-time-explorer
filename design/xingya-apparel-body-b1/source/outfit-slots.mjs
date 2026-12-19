/**
 * Minimal slot policy for integration review.  A look carries at most one ID
 * per slot.  Replacing back/tool must unload the previous GLB; bottom/shoes do
 * not suppress each other or top.
 */
export const EXCLUSIVE_SLOTS = Object.freeze(['top', 'bottom', 'shoes', 'back', 'tool'])

export function wearItem(look, item) {
  if (!item?.slot || !EXCLUSIVE_SLOTS.includes(item.slot)) {
    throw new TypeError(`unsupported design slot: ${item?.slot}`)
  }
  return { ...look, [item.slot]: item.id }
}

export function removeItem(look, slot) {
  const next = { ...look }
  delete next[slot]
  return next
}

export function visibleModelIds(look, catalog) {
  const get = id => catalog instanceof Map ? catalog.get(id) : catalog.find(x => x.id === id)
  return EXCLUSIVE_SLOTS.flatMap(slot => {
    const id = look[slot]
    if (!id) return []
    const item = get(id)
    return item?.model ? [item.model] : []
  })
}
