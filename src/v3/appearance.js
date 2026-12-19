/** UV 部件蒙版染色（由原型 src/v3/appearance.ts 转译）。 */

const PART_ID = { coat: 1, pants: 2, boots: 3, iris: 4 }
const target = {
  history: {
    coat: [104, 184, 154],
    pants: [224, 216, 190],
    boots: [103, 70, 49],
    iris: [205, 137, 43]
  },
  base: {
    coat: [226, 216, 187],
    pants: [105, 172, 143],
    boots: [103, 70, 49],
    iris: [205, 137, 43]
  }
}

function paint(data, color, luminance) {
  // 保留原模型的 AO、衣褶、高光与瞳孔，仅替换色相。
  const shade = 0.64 + luminance / 600
  data[0] = Math.min(255, color[0] * shade)
  data[1] = Math.min(255, color[1] * shade)
  data[2] = Math.min(255, color[2] * shade)
}

export function recolorXingyaPixel(source, outfit, part, overrideColor) {
  const data = new Uint8ClampedArray(source)
  if (!part) {
    const [r, g, b] = data
    const isBrightYellowSeam = r > 205 && g > 180 && b < 178 && g > b * 1.28 && r - b > 52
    if (!isBrightYellowSeam) return data
    part = 'coat'
  }
  if (part === 'coat') {
    const [, g, b] = data
    // 皮肤、棕发和白纽扣的 G-B 都很小；黄色衣褶即使较暗仍有明显黄蓝差。
    const isSkinHairOrButton = g - b < 48 && b > g * 0.52
    if (isSkinHairOrButton) return data
  }
  if (part === 'iris') {
    const [r, g, b] = data
    const isCyanIris = b > r * 1.12 && g > r * 1.12 && b > 75 && g > 75 && r < 180
    if (!isCyanIris) return data
  }
  const luminance = 0.2126 * data[0] + 0.7152 * data[1] + 0.0722 * data[2]
  let color = target[outfit][part]
  if (overrideColor && /^#[0-9a-f]{6}$/i.test(overrideColor)) {
    color = [1, 3, 5].map((offset) => Number.parseInt(overrideColor.slice(offset, offset + 2), 16))
  }
  paint(data, color, luminance)
  return data
}

export function recolorXingyaImageData(image, outfit, mask, coatColor) {
  const data = image.data
  const maskData = mask.data
  const palette = target[outfit]
  const override = typeof coatColor === 'string' && /^#[0-9a-f]{6}$/i.test(coatColor)
    ? [1, 3, 5].map((offset) => Number.parseInt(coatColor.slice(offset, offset + 2), 16))
    : null
  const coatColorValue = override || palette.coat
  // 逐像素内联原 recolorXingyaPixel 的分支，避免 2048×2048 贴图逐像素创建 TypedArray 视图。
  for (let index = 0; index < data.length; index += 4) {
    const id = maskData[index]
    const r = data[index]
    const g = data[index + 1]
    const b = data[index + 2]
    let color = null
    if (id === 1) {
      if (!(g - b < 48 && b > g * 0.52)) color = coatColorValue
    } else if (id === 2) {
      color = palette.pants
    } else if (id === 3) {
      color = palette.boots
    } else if (id === 4) {
      if (b > r * 1.12 && g > r * 1.12 && b > 75 && g > 75 && r < 180) color = palette.iris
    } else if (r > 205 && g > 180 && b < 178 && g > b * 1.28 && r - b > 52) {
      if (!(g - b < 48 && b > g * 0.52)) color = coatColorValue
    }
    if (!color) continue
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
    const shade = 0.64 + luminance / 600
    data[index] = Math.min(255, color[0] * shade)
    data[index + 1] = Math.min(255, color[1] * shade)
    data[index + 2] = Math.min(255, color[2] * shade)
  }
  return image
}

/**
 * 身体服饰 B1：在上衣重染之后叠加 coat pattern，只写 mask=1 的衣身区域。
 * pattern = { indices: Uint32Array(像素序号), rgba: Uint8Array(每像素 4 字节) }，
 * 由 base-cache 在加载 overlay PNG 时预过滤出 alpha > 0 的像素，避免常驻整张 2048 RGBA。
 */
export function applyCoatPattern(image, mask, pattern) {
  if (!image?.data || !mask?.data || !pattern || !pattern.indices || !pattern.rgba) return image
  if (image.width !== mask.width || image.height !== mask.height) {
    throw new Error('coat pattern image and UV mask must have equal dimensions')
  }
  const data = image.data
  const maskData = mask.data
  const { indices, rgba } = pattern
  for (let i = 0; i < indices.length; i += 1) {
    const offset = indices[i] * 4
    if (maskData[offset] !== 1) continue
    const alpha = rgba[i * 4 + 3] / 255
    if (alpha <= 0) continue
    data[offset] = data[offset] * (1 - alpha) + rgba[i * 4] * alpha
    data[offset + 1] = data[offset + 1] * (1 - alpha) + rgba[i * 4 + 1] * alpha
    data[offset + 2] = data[offset + 2] * (1 - alpha) + rgba[i * 4 + 2] * alpha
  }
  return image
}
