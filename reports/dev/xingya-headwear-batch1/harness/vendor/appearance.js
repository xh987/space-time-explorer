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
  const parts = ['coat', 'pants', 'boots', 'iris']
  for (let index = 0; index < image.data.length; index += 4) {
    const id = mask.data[index]
    const part = parts.find((entry) => PART_ID[entry] === id)
    const pixel = image.data.subarray(index, index + 4)
    pixel.set(recolorXingyaPixel(pixel, outfit, part, (!part || part === 'coat') ? coatColor : undefined))
  }
  return image
}
