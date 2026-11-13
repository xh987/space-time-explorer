/**
 * 伙伴分层装扮：渲染目录（P0）。
 * 只放渲染必需内容；商品名称/价格/缩略图在 partnerItems.js。
 * 素材全部走运行时字符串 /static/partner/*.png，禁止构建期 import。
 */

export const BASE_ID = 'base-1'

export const LAYER_KEYS = ['back', 'hair', 'face', 'top', 'bottom', 'shoes', 'gloves', 'headwear', 'bg', 'hairColor']

// 已知条目：云同步或未来版本带来的未知 id 直接跳过，避免 404 破图
const KNOWN = new Set([
  'hair-short', 'hair-wave', 'hair-pony',
  'hat-beret', 'hat-crown', 'hat-phones', 'hat-hood',
  'face-glasses', 'face-mask', 'face-mark',
  'top-tee', 'top-tunic', 'top-robe', 'top-jacket',
  'bot-pants', 'bot-skirt', 'bot-cargo',
  'shoe-sneaker', 'shoe-boot', 'shoe-tall',
  'glove-knit', 'glove-bracelet', 'glove-ring',
  'back-pack', 'back-cape', 'back-halo',
  'hc-ink', 'hc-chestnut', 'hc-honey', 'hc-mint',
  'bg-dawn', 'bg-forest', 'bg-night', 'bg-paper'
])
const knownSrc = (id) => (id && KNOWN.has(id) ? `/static/partner/${id}.png` : '')

export const HAIR_COLORS = [
  ['hc-ink', '墨黑', 60, 'brightness(.5) saturate(.5)', '#2f2b27'],
  ['hc-chestnut', '栗棕', 60, 'sepia(.3) saturate(1.4) hue-rotate(-10deg) brightness(.95)', '#7a4f32'],
  ['hc-honey', '蜜金', 80, 'sepia(.55) saturate(1.8) hue-rotate(8deg) brightness(1.15)', '#c99a4e'],
  ['hc-mint', '薄荷', 80, 'sepia(.35) saturate(1.6) hue-rotate(115deg) brightness(1.05)', '#79c7a5']
]

export const BACKGROUNDS = [
  ['bg-dawn', '晨曦', 80, 'linear-gradient(160deg,#ffd9a8,#ffb3c1 55%,#7fb3ff)'],
  ['bg-forest', '林间', 80, 'linear-gradient(160deg,#cfe8c9,#7fbf8f 55%,#2f6b4f)'],
  ['bg-night', '星夜', 100, 'linear-gradient(160deg,#2b3157,#4a3f78 55%,#12162c)'],
  ['bg-paper', '素纸', 60, 'linear-gradient(160deg,#fbf7ee,#efe6d6 60%,#d9cdb8)']
]

export function lookHasLayers(layers) {
  if (!layers) return false
  return LAYER_KEYS.some((key) => KNOWN.has(layers[key]))
}

export function colorFilter(id) {
  const row = HAIR_COLORS.find((r) => r[0] === id)
  return row ? row[3] : ''
}

export function exprId(mood) {
  const v = Number.isFinite(Number(mood)) ? Math.max(0, Math.min(100, Math.round(Number(mood)))) : 60
  if (v < 20) return 'expr-tired'
  if (v < 40) return 'expr-low'
  if (v >= 80) return 'expr-happy'
  return 'expr-calm'
}

export function bgStyle(layers) {
  const row = layers && BACKGROUNDS.find((r) => r[0] === layers.bg)
  return row ? { backgroundImage: row[3] } : null
}
/**
 * 分层渲染顺序：背饰 → 后发 → 底模 → 下衣 → 上衣 → 鞋 → 手饰 → 表情 → 脸饰 → 前发 → 头饰。
 * filter 只用于发型两层（发色），0 张额外图片。
 * view 决定请求哪些层：head 只留头肩可见层，bust 多一件上衣，full 全量；不可见的层不建请求。
 */
export function layerStack(layers, mood, view = 'full') {
  const l = layers || {}
  const stack = []
  const push = (key, src, filter) => {
    if (src) stack.push({ key, src, filter: filter || '' })
  }
  const showTop = view !== 'head'
  const showLower = view === 'full'
  push('back', knownSrc(l.back))
  const hf = colorFilter(l.hairColor)
  const hasHair = KNOWN.has(l.hair)
  if (hasHair) push('hairBack', `/static/partner/${l.hair}-back.png`, hf)
  push('base', `/static/partner/${BASE_ID}.png`)
  push('bottom', showLower ? knownSrc(l.bottom) : '')
  push('top', showTop ? knownSrc(l.top) : '')
  push('shoes', showLower ? knownSrc(l.shoes) : '')
  push('gloves', showLower ? knownSrc(l.gloves) : '')
  push('expr', `/static/partner/${exprId(mood)}.png`)
  push('face', knownSrc(l.face))
  if (hasHair) push('hairFront', `/static/partner/${l.hair}-front.png`, hf)
  push('headwear', knownSrc(l.headwear))
  return stack
}
