/**
 * 伙伴整套立绘主题映射（纯逻辑，无运行时依赖，便于单测）。
 *
 * 配置结构：
 *   {
 *     fallbackTheme: "school",
 *     themePriority: ["festival", "winter", "outing"],   // 同时命中时取靠前的
 *     slots: { <槽位>: { <物品 id>: "school"|"winter"|"outing"|"festival" } }
 *   }
 * 同一件物品只归属一个主题，不做多主题摇摆；无法归类的槽位统一归 school。
 */

export const THEME_IDS = ['school', 'winter', 'outing', 'festival']

// 15 个装扮槽逐槽归属。注释写清每个非校服归属的语义理由，便于内容包维护。
export const DEFAULT_THEME_MAP = {
  fallbackTheme: 'school',
  themePriority: ['festival', 'winter', 'outing'],
  slots: {
    // 发型/发色是角色本体特征，不承担服装主题：一律归校服，避免换个发型误切整套衣服
    hair: {
      'hair-short': 'school',
      'hair-wave': 'school',
      'hair-pony': 'school',
      'hair-short2': 'school',
      'hair-pony2': 'school',
      'hair-buns': 'school',
      'hair-braid': 'school',
      'hair-long': 'school',
      'hair-galaxy': 'school'
    },
    hairColor: {
      'hc-ink': 'school',
      'hc-chestnut': 'school',
      'hc-honey': 'school',
      'hc-mint': 'school',
      'hc-silver': 'school',
      'hc-flame': 'school',
      'hc-mist': 'school',
      'hc-violet': 'school'
    },
    // 头饰：头冠/庆典扮演归节日；兜帽/贝雷帽等保暖归冬装；鸭舌帽等户外归出游；其余归校服
    headwear: {
      'hat-beret': 'winter',
      'hat-crown': 'festival',
      'hat-phones': 'school',
      'hat-hood': 'winter',
      'hat-cap': 'outing',
      'hat-beret2': 'winter',
      'headband-bunny': 'festival',
      'hat-graduate': 'school',
      'headset-cat': 'school',
      'helm-knight': 'festival',
      'crown-cards': 'festival',
      'crown-atlas': 'festival',
      'headwear-fivecrown': 'festival'
    },
    // 耳饰：金属垂饰/耳环属节日金饰，其余归校服
    ear: {
      'ear-stud': 'school',
      'ear-hoop': 'festival',
      'ear-wing': 'school',
      'ear-chain': 'festival',
      'ear-peak': 'school',
      'ear-day300': 'school'
    },
    // 面纹/嘴型/胡子：只改脸部表情，不影响服装主题
    face: {
      'face-mark': 'school'
    },
    mouth: {
      'mouth-smile': 'school',
      'mouth-press': 'school',
      'mouth-laugh': 'school',
      'mouth-pout': 'school'
    },
    beard: {
      'beard-stache': 'school',
      'beard-goatee': 'school',
      'beard-full': 'school',
      'beard-long': 'school'
    },
    // 眼镜：墨镜是户外单品归出游，其余学业/装饰镜归校服
    glasses: {
      'glass-round': 'school',
      'glass-square': 'school',
      'glass-sun': 'outing',
      'glass-star': 'school',
      'face-glasses': 'school'
    },
    // 面具：舞台/角色扮演道具，不分四季，归校服
    mask: {
      'mask-eye': 'school',
      'mask-butterfly': 'school',
      'mask-full': 'school',
      'mask-companion': 'school',
      'face-mask': 'school'
    },
    // 上衣：短袖清凉归出游；夹克保暖归冬装；长袍/长衫礼服归节日
    top: {
      'top-tee': 'outing',
      'top-tunic': 'festival',
      'top-robe': 'festival',
      'top-jacket': 'winter'
    },
    // 下衣：长裤保暖归冬装；短裙/工装裤轻装户外归出游
    bottom: {
      'bot-pants': 'winter',
      'bot-skirt': 'outing',
      'bot-cargo': 'outing'
    },
    // 鞋：帆布鞋运动鞋归出游；短靴/长靴保暖归冬装
    shoes: {
      'shoe-sneaker': 'outing',
      'shoe-boot': 'winter',
      'shoe-tall': 'winter'
    },
    // 手饰：针织手套保暖归冬装；戒指金饰归节日；手环日常配饰归校服
    gloves: {
      'glove-knit': 'winter',
      'glove-bracelet': 'school',
      'glove-ring': 'festival'
    },
    // 背饰：双肩包/远征背包户外归出游；披风保暖归冬装；光环庆典装饰归节日
    back: {
      'back-pack': 'outing',
      'back-cape': 'winter',
      'back-halo': 'festival',
      'back-expedition': 'outing'
    },
    // 背景是场景，不参与服装主题判定，一律归校服
    bg: {
      'bg-dawn': 'school',
      'bg-forest': 'school',
      'bg-night': 'school',
      'bg-paper': 'school'
    }
  }
}

const DEFAULT_PRIORITY = DEFAULT_THEME_MAP.themePriority
const FALLBACK_THEME = DEFAULT_THEME_MAP.fallbackTheme

function isTheme(value) {
  return THEME_IDS.indexOf(value) >= 0
}

function cloneSlots(slots) {
  const out = {}
  Object.keys(slots).forEach((slot) => {
    out[slot] = { ...slots[slot] }
  })
  return out
}

/**
 * 归一化任意来源的配置：
 * - 非对象/字段缺失 → 用默认值补齐，绝不抛错；
 * - 主题值非法 → 丢弃该条，保留默认；
 * - 未知槽位/物品照单接收（方便内容包扩展）；
 * - 优先级过滤后补齐所有非 fallback 主题，避免某个主题永远命中不了。
 */
export function normalizeThemeMap(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const fallbackTheme = isTheme(src.fallbackTheme) ? src.fallbackTheme : FALLBACK_THEME

  const slots = cloneSlots(DEFAULT_THEME_MAP.slots)
  const rawSlots = src.slots && typeof src.slots === 'object' && !Array.isArray(src.slots) ? src.slots : {}
  Object.keys(rawSlots).forEach((slot) => {
    const map = rawSlots[slot]
    if (!map || typeof map !== 'object' || Array.isArray(map)) return
    const target = slots[slot] || (slots[slot] = {})
    Object.keys(map).forEach((id) => {
      const theme = map[id]
      // 非法值不覆盖默认，保证同一物品始终有确定归属
      if (isTheme(theme)) target[id] = theme
    })
  })

  const provided = Array.isArray(src.themePriority) ? src.themePriority : []
  const priority = []
  provided.forEach((theme) => {
    if (isTheme(theme) && theme !== fallbackTheme && priority.indexOf(theme) < 0) priority.push(theme)
  })
  // 内容包可调整顺序，但不能漏掉主题，否则该主题的命中会被静默吞掉
  DEFAULT_PRIORITY.forEach((theme) => {
    if (theme !== fallbackTheme && priority.indexOf(theme) < 0) priority.push(theme)
  })

  return { fallbackTheme, themePriority: priority, slots }
}

/**
 * 按当前装扮层解析整套立绘主题。
 * 只看配置里声明过的槽位；命中多个主题时按 themePriority 取第一个，否则回落 fallback。
 */
export function resolveFigureTheme(layers, config) {
  const cfg = config || DEFAULT_THEME_MAP
  const l = layers || {}
  const hitSet = {}
  const slots = cfg.slots || {}
  Object.keys(slots).forEach((slot) => {
    const id = l[slot]
    if (!id) return
    const theme = slots[slot][id]
    if (theme && theme !== cfg.fallbackTheme) hitSet[theme] = true
  })
  const priority = Array.isArray(cfg.themePriority) ? cfg.themePriority : DEFAULT_PRIORITY
  for (let i = 0; i < priority.length; i += 1) {
    if (hitSet[priority[i]]) return priority[i]
  }
  return cfg.fallbackTheme
}
