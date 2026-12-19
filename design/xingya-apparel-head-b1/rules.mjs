export const SLOTS = ['headwear', 'glasses', 'hairClip', 'ear', 'mask']
export const RENDER_ORDER = {
  back: -20, hairBack: 10, hair: 20, facePaint: 24, ear: 28,
  hairClip: 30, glasses: 32, mask: 34, hairFront: 36, headwear: 40
}

// Only items physically reviewed in this batch are listed. Other full-coverage
// helmets/hoods must be audited before being added to this set.
export const FULL_COVERAGE_HEADWEAR = new Set(['helm-diver'])
export const COVERAGE_HOODS = new Set(['hat-hood'])
// No mask is whitelisted for clip visibility until its exact pair render is
// reviewed. This deliberately conservative default hides only the render
// layer; the equipped/owned hairClip ID is preserved.

export function resolveHeadApparel(equipped = {}) {
  const renderLayers = { ...equipped }
  const hidden = {}
  const reasons = []
  const hide = (slot, reason) => {
    if (renderLayers[slot]) {
      hidden[slot] = reason
      reasons.push({ slot, item: renderLayers[slot], reason })
    }
    renderLayers[slot] = ''
  }

  // Existing R1: any mask clears glasses for rendering, including face paint
  // only when its runtime metadata marks it as a mask. Callers must not pass
  // mask=face-paint IDs as full masks without that existing distinction.
  if (renderLayers.mask) hide('glasses', 'R1_MASK_REMOVES_GLASSES')

  if (FULL_COVERAGE_HEADWEAR.has(renderLayers.headwear)) {
    hide('glasses', 'R2_DIVER_FULL_COVERAGE')
    hide('ear', 'R2_DIVER_FULL_COVERAGE')
    hide('hairClip', 'R2_DIVER_FULL_COVERAGE')
  }
  if (COVERAGE_HOODS.has(renderLayers.headwear)) {
    hide('hairClip', 'HOOD_COVERS_HAIR_CLIP')
  }
  if (renderLayers.mask) hide('hairClip', 'MASK_PAIR_NOT_YET_WHITELISTED')
  return { renderLayers, hidden, reasons, preservedEquipped: { ...equipped } }
}

export function validateSingleSlot(items) {
  const seen = new Map()
  for (const item of items) {
    if (seen.has(item.slot)) throw new Error(`Multiple items in ${item.slot}: ${seen.get(item.slot)}, ${item.id}`)
    seen.set(item.slot, item.id)
  }
  return true
}
