/**
 * Design reference for runtime composition, not the production wearer.
 * The v1 base remains one mesh and one GLB. pants=2 / boots=3 in xingya-lower-mask.png.
 * Compose AFTER recolorXingyaImageData(), because applyTopColor() rebuilds from the
 * original diffuse and would otherwise wipe the lower-layer recolor.
 */

export const LOWER_MASK_PART = Object.freeze({ 2: 'pants', 3: 'boots' })

export function hexToRgb(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return null
  return [1, 3, 5].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16))
}

/** Preserve diffuse AO/folds while replacing the old pants/boot hue. */
export function paintLowerRegions(image, mask, colors = {}) {
  if (!image?.data || !mask?.data || image.width !== mask.width || image.height !== mask.height) {
    throw new Error('lower layer image and UV mask must have equal dimensions')
  }
  const rgb = {
    pants: hexToRgb(colors.pants),
    boots: hexToRgb(colors.boots)
  }
  if (!rgb.pants && !rgb.boots) return image
  const data = image.data
  const maskData = mask.data
  for (let i = 0; i < data.length; i += 4) {
    const part = LOWER_MASK_PART[maskData[i]]
    const target = part && rgb[part]
    if (!target) continue
    const luminance = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
    const shade = Math.max(0.72, Math.min(1.24, 0.76 + luminance / 560))
    data[i] = Math.min(255, target[0] * shade)
    data[i + 1] = Math.min(255, target[1] * shade)
    data[i + 2] = Math.min(255, target[2] * shade)
  }
  return image
}

/**
 * look: final visible { bottom, shoes } IDs.
 * catalog: Map/object whose entries expose baseRecolor.
 * Long pants continue through the old boot region when low shoes are worn;
 * shorts expose the old pants region as skin and use socks/boots on the old boot region.
 */
export function resolveLowerRecolor(look = {}, catalog = new Map()) {
  const get = id => catalog instanceof Map
    ? catalog.get(id)
    : Array.isArray(catalog)
      ? catalog.find(entry => entry.id === id)
      : catalog[id]
  const bottom = look.bottom ? get(look.bottom) : null
  const shoes = look.shoes ? get(look.shoes) : null
  const result = { pants: null, boots: null, mode: 'unchanged' }
  if (bottom?.baseRecolor?.pants) {
    result.pants = bottom.exposeThighs ? (bottom.skinColor || '#f0c3a7') : bottom.baseRecolor.pants
    result.mode = bottom.exposeThighs ? 'shorts' : 'long-pants'
  } else if (shoes) {
    // Bare legs when shoes are worn without bottoms; empty look retains the
    // original base colors for the default avatar fallback.
    result.pants = '#f0c3a7'
    result.mode = 'shoes-only'
  }
  if (shoes?.baseRecolor?.boots) {
    result.boots = shoes.coversBootShaft
      ? shoes.baseRecolor.boots
      : bottom && !bottom.exposeThighs
        ? bottom.baseRecolor.pants
        : shoes.bootRegionWithShorts || shoes.baseRecolor.boots
    result.mode += '+shoes'
  }
  return result
}
