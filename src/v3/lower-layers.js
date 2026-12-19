/**
 * 裤装 / 鞋与基础身体的 UV 合成（包内 source/lower-layers.js 的运行时移植）。
 *
 * 基础 avatar 仍是单一 GLB + 单张贴图；裤装与鞋不替换基础模型，
 * 而是在上衣染色（recolorXingyaImageData）之后，用补充下半身蒙版
 * （static/xingya-lower-mask.png，pants=2 / boots=3）覆盖下半身色相：
 * - 长裤 + 低帮鞋：原靴筒区域继续涂裤色，避免露出旧靴；
 * - 短裤 + 低帮鞋：原裤区涂肤色、原靴区涂袜子色/肤色，避免露出原长裤或旧靴；
 * - 仅鞋：原裤区涂肤色；空装扮或仅上衣：不调用本模块，保留原有基础/学科配色。
 * 原 xingya-mask.png 与基础 GLB 不做任何修改（头发 role5 等仍读原蒙版）。
 */

export const LOWER_MASK_PART = Object.freeze({ 2: 'pants', 3: 'boots' })
export const LOWER_SKIN_COLOR = '#f0c3a7'

export function hexToRgb(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return null
  return [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16))
}

/** 保留原贴图 AO/褶皱明暗，只替换下半身裤/靴色相 */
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
  for (let index = 0; index < data.length; index += 4) {
    const part = LOWER_MASK_PART[maskData[index]]
    const target = part && rgb[part]
    if (!target) continue
    const luminance = 0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2]
    const shade = Math.max(0.72, Math.min(1.24, 0.76 + luminance / 560))
    data[index] = Math.min(255, target[0] * shade)
    data[index + 1] = Math.min(255, target[1] * shade)
    data[index + 2] = Math.min(255, target[2] * shade)
  }
  return image
}

/**
 * 按当前可见的 { bottom, shoes } 计算下半身两区应涂的颜色。
 * look 为空（无裤无鞋）→ mode='unchanged'，保留基础形象。
 */
export function resolveLowerRecolor(look = {}, catalog = new Map()) {
  const get = (id) => catalog instanceof Map
    ? catalog.get(id)
    : Array.isArray(catalog)
      ? catalog.find((entry) => entry.id === id)
      : catalog[id]
  const bottom = look.bottom ? get(look.bottom) : null
  const shoes = look.shoes ? get(look.shoes) : null
  const result = { pants: null, boots: null, mode: 'unchanged' }
  if (bottom?.baseRecolor?.pants) {
    result.pants = bottom.exposeThighs ? (bottom.skinColor || LOWER_SKIN_COLOR) : bottom.baseRecolor.pants
    // 只穿下装不穿鞋：原靴区用下装自带 boots 色（长裤延续深裤色 / 短裤奶白袜色），不露默认棕靴
    result.boots = bottom.baseRecolor.boots || null
    result.mode = bottom.exposeThighs ? 'shorts' : 'long-pants'
  } else if (shoes) {
    // 仅穿鞋不穿下装：露出腿部肤色
    result.pants = LOWER_SKIN_COLOR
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
