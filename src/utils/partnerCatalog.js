/**
 * 伙伴分层装扮：渲染目录（P0）。
 * 只放渲染必需内容；商品名称/价格/缩略图在 partnerItems.js。
 * 素材全部走运行时字符串 /static/partner/*.png，禁止构建期 import。
 */
import { resolveFaceMutex } from '../v3/face-rules.js'
import { lookItem } from '../v3/catalog.js'

export const BASE_ID = 'base-1'

// 15 个装扮槽：脸部拆成 face / mouth / beard / glasses / mask 五层，耳饰独立成 ear
export const LAYER_KEYS = [
  'back', 'hair', 'face', 'mouth', 'beard', 'glasses', 'mask', 'ear',
  'top', 'bottom', 'shoes', 'gloves', 'headwear', 'bg', 'hairColor'
]

// 已知条目：云同步或未来版本带来的未知 id 直接跳过，避免 404 破图
// face-glasses / face-mask 为老档案兼容 id，迁移后仍可渲染
const KNOWN = new Set([
  'hair-short', 'hair-wave', 'hair-pony',
  'hair-short2', 'hair-pony2', 'hair-buns', 'hair-braid', 'hair-long', 'hair-galaxy',
  'hat-beret', 'hat-crown', 'hat-phones', 'hat-hood',
  'hat-cap', 'hat-beret2', 'headband-bunny', 'hat-graduate', 'headset-cat', 'helm-knight', 'crown-cards', 'crown-atlas', 'headwear-fivecrown',
  'face-glasses', 'face-mask', 'face-mark',
  'ear-stud', 'ear-hoop', 'ear-wing', 'ear-chain', 'ear-peak', 'ear-day300',
  'mouth-smile', 'mouth-press', 'mouth-laugh', 'mouth-pout',
  'beard-stache', 'beard-goatee', 'beard-full', 'beard-long',
  'glass-round', 'glass-square', 'glass-sun', 'glass-star',
  'mask-eye', 'mask-butterfly', 'mask-full', 'mask-companion',
  'top-tee', 'top-tunic', 'top-robe', 'top-jacket',
  'bot-pants', 'bot-skirt', 'bot-cargo',
  'shoe-sneaker', 'shoe-boot', 'shoe-tall',
  'glove-knit', 'glove-bracelet', 'glove-ring',
  'back-pack', 'back-cape', 'back-halo', 'back-expedition',
  'hc-ink', 'hc-chestnut', 'hc-honey', 'hc-mint',
  'hc-silver', 'hc-flame', 'hc-mist', 'hc-violet',
  'bg-dawn', 'bg-forest', 'bg-night', 'bg-paper'
])
const knownSrc = (id) => (id && KNOWN.has(id) ? `/static/partner/${id}.png` : '')

export const HAIR_COLORS = [
  ['hc-ink', '墨黑', 60, 'brightness(.5) saturate(.5)', '#2f2b27'],
  ['hc-chestnut', '栗棕', 60, 'sepia(.3) saturate(1.4) hue-rotate(-10deg) brightness(.95)', '#7a4f32'],
  ['hc-honey', '蜜金', 80, 'sepia(.55) saturate(1.8) hue-rotate(8deg) brightness(1.15)', '#c99a4e'],
  ['hc-mint', '薄荷', 80, 'sepia(.35) saturate(1.6) hue-rotate(115deg) brightness(1.05)', '#79c7a5'],
  ['hc-silver', '雪银', 100, 'saturate(0) brightness(1.55) contrast(.95)', '#e3e8ee'],
  ['hc-flame', '焰红', 120, 'sepia(.6) saturate(3) hue-rotate(-35deg) brightness(1.05)', '#d9482f'],
  ['hc-mist', '雾蓝', 160, 'sepia(.4) saturate(1.6) hue-rotate(180deg) brightness(1.1)', '#8fb6d9'],
  ['hc-violet', '星紫', 200, 'sepia(.5) saturate(2) hue-rotate(245deg) brightness(.98)', '#8a6bbf']
]

export const BACKGROUNDS = [
  ['bg-dawn', '晨曦', 80, 'linear-gradient(160deg,#ffd9a8,#ffb3c1 55%,#7fb3ff)'],
  ['bg-forest', '林间', 80, 'linear-gradient(160deg,#cfe8c9,#7fbf8f 55%,#2f6b4f)'],
  ['bg-night', '星夜', 100, 'linear-gradient(160deg,#2b3157,#4a3f78 55%,#12162c)'],
  ['bg-paper', '素纸', 60, 'linear-gradient(160deg,#fbf7ee,#efe6d6 60%,#d9cdb8)']
]

/**
 * 面部/耳饰的档位与覆盖声明：渲染与发请求共用同一份判定。
 * minSize：低于该尺寸不发请求、不渲染；coverage：面具半脸/全脸；hidesMouth：胡子吞嘴。
 */
const ITEM_META = {
  'ear-stud': { minSize: 72 },
  'ear-hoop': { minSize: 72 },
  'mouth-press': { minSize: 72 },
  'mouth-pout': { minSize: 72 },
  'glass-square': { minSize: 72 },
  'face-mask': { coverage: 'full' },
  'mask-full': { coverage: 'full' },
  'mask-companion': { coverage: 'full' },
  'beard-full': { hidesMouth: true },
  'beard-long': { hidesMouth: true }
}

export function itemMeta(id) {
  return ITEM_META[id] || null
}

export function minSizeOf(id) {
  const meta = ITEM_META[id]
  return (meta && meta.minSize) || 0
}

/**
 * 脸部互斥与覆盖（纯函数，渲染与商店共用）：
 * R1 戴面具一律卸下眼镜；
 * R2 全脸面具再吞掉嘴型与胡子；
 * R3 胡子声明 hidesMouth 时吞嘴（络腮胡 / 长须）；
 * R4 minSize 过滤在 layerStack 构建时完成，不产生多余请求。
 */
export function resolveFace(layers) {
  const out = { ...(layers || {}) }
  const hasMask = KNOWN.has(out.mask)
  const mask = hasMask ? itemMeta(out.mask) : null
  // R1：只要戴了面具（半脸/全脸）就卸下眼镜
  if (hasMask) out.glasses = ''
  // R2：全脸面具再吞掉嘴型与胡子
  if (mask && mask.coverage === 'full') {
    out.mouth = ''
    out.beard = ''
  }
  const beard = KNOWN.has(out.beard) ? itemMeta(out.beard) : null
  if (beard && beard.hidesMouth) out.mouth = ''
  // beta.8 Phase 2：深海潜水盔戴盔真删 glasses / mask / ear（不改 owned，不自动恢复）
  const headwear = lookItem(out.headwear)
  if (headwear && headwear.slot === 'headwear') {
    ;(headwear.clearSlotsOnWear || []).forEach((slot) => { out[slot] = '' })
  }
  // beta.8 正式脸部规则：mask 抑制 glasses/face-mark；iris 与不透明/未知覆盖保守互斥
  return resolveFaceMutex(out)
}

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
 * 分层渲染顺序：背饰 → 后发 → 底模 → 下衣 → 上衣 → 鞋 → 手饰 → 表情
 * → 面纹 → 嘴型 → 胡子 → 眼镜 → 面具 → 前发 → 耳饰 → 头饰。
 * filter 只用于发型两层（发色），0 张额外图片。
 * view 决定请求哪些层：head 只留头肩可见层，bust 多一件上衣，full 全量；
 * size（展示宽度 CSS px）决定 minSize 过滤：本档不可见的层不建请求。
 */
export function layerStack(layers, mood, view = 'full', size = 0) {
  const l = resolveFace(layers)
  const stack = []
  const push = (key, src, filter) => {
    if (src) stack.push({ key, src, filter: filter || '' })
  }
  // 本档不可见的层直接返回空串，后续不创建 image 节点，也就不发请求
  const sized = (id) => {
    const src = knownSrc(id)
    if (!src) return ''
    return size > 0 && minSizeOf(id) > size ? '' : src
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
  push('face', sized(l.face))
  push('mouth', sized(l.mouth))
  push('beard', sized(l.beard))
  push('glasses', sized(l.glasses))
  push('mask', sized(l.mask))
  if (hasHair) push('hairFront', `/static/partner/${l.hair}-front.png`, hf)
  push('ear', sized(l.ear))
  push('headwear', sized(l.headwear))
  return stack
}
