/**
 * 正式 18 槽（含五学科 tool/badge 与 beta.8 iris）+ 0-100 心情 → 3D look + mood enum 的只读映射层。
 *
 * 心情校准依据 utils/companionPersona.js：答题最多回补到 60，喂食一次 +25。
 * 商品原则：已建模的正式 ID 原样保留；未建模的头饰/眼镜/上衣/背饰才使用
 * 当前学科主题件，并在 resolutions 中明确标记 theme-fallback。
 * 五学科 35 件（含 tool/badge/bg）与 beta.8 20 件配饰已升格为正式商品 ID。
 *
 * beta.7 起：没有显式穿戴的槽位一律留空——空装扮渲染模型自带的基础身体与初始服装。
 * beta.8 起：保留 mask 到渲染（不再 delete look.mask），新增 iris 独立槽；
 * 脸部互斥走 v3/face-rules.js：任意 mask 抑制 glasses；iris 与不透明/未知覆盖的
 * glasses/mask 保守拒绝（含老存档 face-glasses / face-mask 与五学科眼镜）。
 */

import { lookForTheme, resolveLook, lookItem } from './catalog.js'
import { faceConflict, getFaceProfile } from './face-rules.js'
import { headwearBlocksHairClip, maskHidesHairClip } from './wearable-conflicts.js'
import { HAIR_COLORS } from '../utils/partnerCatalog.js'

// beta.9：2D 已有 8 个发色（hc-*）透传到 3D look；未知/脏值安全回退为无发色。
const HAIR_COLOR_HEX = new Map(HAIR_COLORS.map((row) => [row[0], row[4]]))

export function hairColorHex(id) {
  return typeof id === 'string' ? (HAIR_COLOR_HEX.get(id) || '') : ''
}

const THEME_ALIASES = {
  his: 'history', history: 'history',
  geo: 'geography', geography: 'geography',
  mor: 'morality', morality: 'morality', dao: 'morality',
  bio: 'biology', biology: 'biology',
  che: 'chemistry', chemistry: 'chemistry'
}

const THEME_SLOTS = ['headwear', 'top', 'back']

export function normalizeThemeId(theme) {
  return THEME_ALIASES[theme] || 'history'
}

export function moodNumberToEnum(value) {
  const raw = Number(value)
  const v = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 60
  // 2.1.6：思考（think）与平静共用同一张脸，已下架并回退平静；心情 20-39 同样回落平静
  if (v < 40) return 'calm'
  if (v < 80) return 'happy'
  return 'surprise'
}

/**
 * 手动表情归一。v1 模型没有面部骨骼/morph，只保留三档 3D 嘴型
 * （calm / happy / surprise），未知值与空值一律回落到“跟随心情”。
 * 旧 2D 立绘的 thinking / surprised / sad 在这里做别名；思考（think）已下架，
 * 旧存档或旧调用传入的 think/thinking/sad/low/down 一律回退 calm。
 */
const EXPRESSION_ALIASES = {
  calm: 'calm', neutral: 'calm', peace: 'calm',
  think: 'calm', thinking: 'calm', sad: 'calm', low: 'calm', down: 'calm',
  happy: 'happy', joy: 'happy', smile: 'happy',
  surprise: 'surprise', surprised: 'surprise', wow: 'surprise'
}

export function normalizeExpression(value) {
  const key = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return EXPRESSION_ALIASES[key] || ''
}

// 未建模或未知眼镜按未知眼部覆盖处理（宁可保守拒绝 iris，也不默认透明）
function glassesProfileOf(id) {
  if (typeof id !== 'string' || !id) return null
  const profile = getFaceProfile(id)
  if (profile && profile.slot === 'glasses') return profile
  const item = lookItem(id)
  if (item && item.slot !== 'glasses') return null
  return { id, slot: 'glasses', eyeCoverage: 'unknown' }
}

function maskProfileOf(id) {
  if (typeof id !== 'string' || !id) return null
  const profile = getFaceProfile(id)
  if (profile && profile.slot === 'mask') return profile
  return { id, slot: 'mask', eyeCoverage: 'unknown' }
}

export function adaptLayers(layers = {}, moodValue = 60, theme = 'history') {
  const themeId = normalizeThemeId(theme)
  const preset = lookForTheme(themeId)
  const source = layers || {}
  // 空装扮 = 基础身体 + 初始服装：只带心情，不填任何槽位
  const look = { mood: moodNumberToEnum(moodValue) }
  const resolutions = []

  for (const slot of THEME_SLOTS) {
    const formalId = source[slot]
    if (!formalId) continue
    const item = lookItem(formalId)
    if (item && item.slot === slot && !item.renderless) {
      look[slot] = formalId
      resolutions.push({ slot, formalId, modelId: formalId, status: 'exact' })
    } else {
      look[slot] = preset[slot]
      resolutions.push({ slot, formalId, modelId: preset[slot], status: 'theme-fallback' })
    }
  }

  // 头饰互斥：深海潜水盔戴上会清 glasses / mask / ear；其余普通帽保留。
  const requestedHeadwear = typeof source.headwear === 'string' ? source.headwear : ''
  const headwearItem = lookItem(requestedHeadwear)
  const headwearActive = headwearItem && headwearItem.slot === 'headwear' ? headwearItem : null
  const clearedByHeadwear = new Set((headwearActive && headwearActive.clearSlotsOnWear) || [])

  // beta.10 独立 hairClip 层（不复用 hair / hairstyle 槽）：只接受 cw2 / ah1 精确模型；
  // 按实际佩戴位置，与穿插/全包遮挡的头饰互斥；任意 mask 保守隐藏渲染（保留佩戴 ID）；
  // 与耳饰、眼镜可共存。
  const requestedMask = typeof source.mask === 'string' ? source.mask.trim() : ''
  const requestedMaskItem = requestedMask ? lookItem(requestedMask) : null
  const requestedHairClip = typeof source.hairClip === 'string' ? source.hairClip.trim() : ''
  if (requestedHairClip) {
    const clipItem = lookItem(requestedHairClip)
    if (!clipItem || clipItem.slot !== 'hairClip' || clipItem.renderless) {
      resolutions.push({ slot: 'hairClip', formalId: requestedHairClip, modelId: null, status: 'not-3d' })
    } else {
      const headwearForClip = look.headwear || requestedHeadwear
      const blocked = clearedByHeadwear.has('hairClip')
        || headwearBlocksHairClip(requestedHeadwear, requestedHairClip)
        || headwearBlocksHairClip(headwearForClip, requestedHairClip)
      const maskHides = !blocked && Boolean(requestedMaskItem && requestedMaskItem.slot === 'mask')
        && !clearedByHeadwear.has('mask')
        && maskHidesHairClip(requestedMask, requestedHairClip)
      if (blocked) {
        resolutions.push({ slot: 'hairClip', formalId: requestedHairClip, modelId: null, status: 'suppressed-by-headwear', headwear: headwearForClip || null })
      } else if (maskHides) {
        resolutions.push({ slot: 'hairClip', formalId: requestedHairClip, modelId: null, status: 'suppressed-by-mask', mask: requestedMask })
      } else {
        look.hairClip = requestedHairClip
        resolutions.push({ slot: 'hairClip', formalId: requestedHairClip, modelId: requestedHairClip, status: 'exact' })
      }
    }
  }

  // beta.10 独立 ear 层：cw2 一对耳饰占一个耳饰槽；全包头盔清耳饰；老 2D 耳饰不进 3D。
  const requestedEar = typeof source.ear === 'string' ? source.ear.trim() : ''
  if (requestedEar) {
    const earItem = lookItem(requestedEar)
    if (!earItem || earItem.slot !== 'ear' || earItem.renderless) {
      resolutions.push({ slot: 'ear', formalId: requestedEar, modelId: null, status: 'not-3d' })
    } else if (clearedByHeadwear.has('ear')) {
      resolutions.push({ slot: 'ear', formalId: requestedEar, modelId: null, status: 'suppressed-by-headwear', headwear: headwearActive.id })
    } else {
      look.ear = requestedEar
      resolutions.push({ slot: 'ear', formalId: requestedEar, modelId: requestedEar, status: 'exact' })
    }
  }

  // mask：保留到渲染，任意 mask（含老存档 face-mask / 旧面罩）都抑制 glasses。
  const activeMask = requestedMask && !clearedByHeadwear.has('mask') ? requestedMask : ''
  const maskProfile = activeMask ? maskProfileOf(activeMask) : null
  if (requestedMask) {
    if (clearedByHeadwear.has('mask')) {
      resolutions.push({ slot: 'mask', formalId: requestedMask, modelId: null, status: 'suppressed-by-headwear', headwear: headwearActive.id })
    } else {
      const maskItem = lookItem(requestedMask)
      if (maskItem && maskItem.slot === 'mask') {
        look.mask = requestedMask
        const exact = !maskItem.renderless
        resolutions.push({ slot: 'mask', formalId: requestedMask, modelId: exact ? requestedMask : null, status: exact ? 'exact' : 'not-3d' })
      } else {
        resolutions.push({ slot: 'mask', formalId: requestedMask, modelId: null, status: 'not-3d' })
      }
    }
  }

  // 旧 face 槽（face-mark 等）只参与互斥判定，不进 3D look。
  const requestedFace = typeof source.face === 'string' ? source.face : ''
  if (requestedFace && maskProfile && faceConflict(requestedFace, maskProfile)) {
    resolutions.push({ slot: 'face', formalId: requestedFace, modelId: null, status: 'suppressed-by-mask' })
  }

  // glasses：mask 存在时一律抑制；未建模走学科主题回退（beta.7 行为）。
  const requestedGlasses = typeof source.glasses === 'string' ? source.glasses : ''
  if (requestedGlasses) {
    if (clearedByHeadwear.has('glasses')) {
      resolutions.push({ slot: 'glasses', formalId: requestedGlasses, modelId: null, status: 'suppressed-by-headwear', headwear: headwearActive.id })
    } else if (requestedMask) {
      resolutions.push({ slot: 'glasses', formalId: requestedGlasses, modelId: null, status: 'suppressed-by-mask' })
    } else {
      const glassesItem = lookItem(requestedGlasses)
      if (glassesItem && glassesItem.slot === 'glasses' && !glassesItem.renderless) {
        look.glasses = requestedGlasses
        resolutions.push({ slot: 'glasses', formalId: requestedGlasses, modelId: requestedGlasses, status: 'exact' })
      } else {
        // 未建模眼镜（含老 face-glasses）沿用同学科主题镜；覆盖声明仍按原 ID 计算。
        look.glasses = preset.glasses
        resolutions.push({ slot: 'glasses', formalId: requestedGlasses, modelId: preset.glasses, status: 'theme-fallback' })
      }
    }
  }

  // iris：独立槽。与不透明/未知覆盖的 glasses 或 mask 保守拒绝。
  // 允许的 iris 在校验后显式保留：旧透明镜 glass-round 会回退渲染成同学科主题镜
  // （主题镜按 unknown 处理），但互斥应按请求商品的透明声明判定。
  const requestedIris = typeof source.iris === 'string' ? source.iris : ''
  let allowedIris = ''
  if (requestedIris) {
    const irisItem = lookItem(requestedIris)
    if (!irisItem || irisItem.slot !== 'iris') {
      resolutions.push({ slot: 'iris', formalId: requestedIris, modelId: null, status: 'not-3d' })
    } else if (clearedByHeadwear.has('iris')) {
      resolutions.push({ slot: 'iris', formalId: requestedIris, modelId: null, status: 'suppressed-by-headwear', headwear: headwearActive.id })
    } else {
      let conflict = null
      const activeGlasses = clearedByHeadwear.has('glasses') ? '' : requestedGlasses
      if (activeMask) {
        conflict = faceConflict(requestedIris, maskProfile)
      } else if (activeGlasses) {
        conflict = faceConflict(requestedIris, glassesProfileOf(activeGlasses))
      }
      if (conflict) {
        resolutions.push({
          slot: 'iris',
          formalId: requestedIris,
          modelId: null,
          status: 'suppressed-by-face-cover',
          conflict: conflict.code
        })
      } else {
        look.iris = requestedIris
        allowedIris = requestedIris
        resolutions.push({ slot: 'iris', formalId: requestedIris, modelId: requestedIris, status: 'exact' })
      }
    }
  }

  // tool/badge 是正式槽位：显式传入有效正式 ID 时精确穿戴，未建模的 ID 回退同槽主题件；
  // 未穿戴时留空，不再用学科套装冒充已穿戴。
  for (const slot of ['tool', 'badge']) {
    const requestedId = source[slot]
    if (!requestedId) continue
    const item = lookItem(requestedId)
    if (item && item.slot === slot && !item.renderless) {
      look[slot] = requestedId
      resolutions.push({ slot, formalId: requestedId, modelId: requestedId, status: 'exact' })
    } else {
      look[slot] = preset[slot]
      resolutions.push({ slot, formalId: requestedId, modelId: preset[slot], status: 'theme-fallback' })
    }
  }

  // 裤装 / 鞋：独立双槽，只接受 3D 目录中已建模的正式 ID（5 件老商品 + 3 件新设计）；
  // 未知值忽略，保留基础形象，不走学科主题替代。
  for (const slot of ['bottom', 'shoes']) {
    const requestedId = source[slot]
    if (!requestedId) continue
    const item = lookItem(requestedId)
    if (item && item.slot === slot && !item.renderless) {
      look[slot] = requestedId
      resolutions.push({ slot, formalId: requestedId, modelId: requestedId, status: 'exact' })
    } else {
      resolutions.push({ slot, formalId: requestedId, modelId: null, status: 'not-3d' })
    }
  }

  // 发色：只接受 2D 正式目录里的 hc-*；未知值不进入 look，渲染回退基础发色。
  const requestedHairColor = typeof source.hairColor === 'string' ? source.hairColor.trim() : ''
  if (requestedHairColor) {
    if (hairColorHex(requestedHairColor)) {
      look.hairColor = requestedHairColor
      resolutions.push({ slot: 'hairColor', formalId: requestedHairColor, modelId: requestedHairColor, status: 'exact' })
    } else {
      resolutions.push({ slot: 'hairColor', formalId: requestedHairColor, modelId: null, status: 'invalid' })
    }
  }

  // 场景背景不随学科套装自动套用；只有显式选择有效正式背景时才进入场景。
  const backgroundId = source.bg
  const background = backgroundId ? lookItem(backgroundId) : null
  if (background && background.slot === 'bg' && !background.renderless) {
    look.bg = backgroundId
    resolutions.push({ slot: 'bg', formalId: backgroundId, modelId: backgroundId, status: 'exact' })
  } else if (backgroundId) {
    resolutions.push({ slot: 'bg', formalId: backgroundId, modelId: null, status: 'not-3d' })
  }

  const finalLook = resolveLook(look)
  if (allowedIris) finalLook.iris = allowedIris
  // 按位置互斥在 resolveLook 中兜底：记录被压下的发夹/耳饰，便于回归断言
  if (look.hairClip && !finalLook.hairClip) {
    const byMask = Boolean(finalLook.mask) && maskHidesHairClip(finalLook.mask, look.hairClip)
    resolutions.push({
      slot: 'hairClip',
      formalId: look.hairClip,
      modelId: null,
      status: byMask ? 'suppressed-by-mask' : 'suppressed-by-headwear'
    })
  }
  if (look.ear && !finalLook.ear) {
    resolutions.push({ slot: 'ear', formalId: look.ear, modelId: null, status: 'suppressed-by-mask' })
  }
  return { look: finalLook, theme: themeId, resolutions }
}

export function layersToLook(layers = {}, moodValue = 60, theme = 'history') {
  return adaptLayers(layers, moodValue, theme).look
}
