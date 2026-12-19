/**
 * 正式脸部互斥规则（从 beta.6 设计包 face-rules.js 迁入）。
 *
 * - 同槽：glasses / mask / face / iris 各只能保留一件；
 * - glasses + 任意 mask 沿用 v1 保守互斥；
 * - face-mark（face 槽）与 mask 槽的面绘/腮红/眼影/面具互斥；
 * - iris 可与透明镜片、有真实眼孔的面具、不遮瞳面绘共存；
 * - iris 与遮光眼罩、不透明墨镜、眼部覆盖未知的旧眼镜/旧面具/五学科眼镜保守拒绝；
 * - 老存档 face-glasses / face-mask 分别占用 glasses / mask，覆盖未知。
 */

import { resolveWearableConflicts } from './wearable-conflicts.js'

const OLD_FACE_PROFILES = {
  'glass-sun': { slot: 'glasses', eyeCoverage: 'opaque-lenses' },
  'glass-round': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'glass-square': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'glass-star': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'face-glasses': { slot: 'glasses', faceCategory: 'legacy-glasses', eyeCoverage: 'unknown' },
  'face-mask': { slot: 'mask', faceCategory: 'legacy-cloth-mask', eyeCoverage: 'unknown' },
  'mask-eye': { slot: 'mask', faceCategory: 'half-face', eyeCoverage: 'eye-openings' },
  'mask-butterfly': { slot: 'mask', faceCategory: 'half-face', eyeCoverage: 'eye-openings' },
  'mask-full': { slot: 'mask', faceCategory: 'full-face', eyeCoverage: 'eye-openings' },
  'mask-companion': { slot: 'mask', faceCategory: 'full-face', eyeCoverage: 'eye-openings' },
  'face-mark': { slot: 'face', faceCategory: 'face-paint', eyeCoverage: 'none' }
}

const B6_FACE_PROFILES = {
  'b6-glass-bolt': { slot: 'glasses', faceCategory: 'glasses', eyeCoverage: 'transparent-lenses' },
  'b6-glass-heart': { slot: 'glasses', faceCategory: 'glasses', eyeCoverage: 'transparent-lenses' },
  'b6-glass-check-visor': { slot: 'glasses', faceCategory: 'glasses', eyeCoverage: 'transparent-lenses' },
  'b6-glass-monocle': { slot: 'glasses', faceCategory: 'glasses', eyeCoverage: 'transparent-lenses' },
  'b6-glass-cat-eye': { slot: 'glasses', faceCategory: 'glasses', eyeCoverage: 'transparent-lenses' },
  'b6-mask-lucky-star': { slot: 'mask', faceCategory: 'face-paint', eyeCoverage: 'none' },
  'b6-mask-check-blush': { slot: 'mask', faceCategory: 'face-paint', eyeCoverage: 'none' },
  'b6-mask-rainbow': { slot: 'mask', faceCategory: 'face-paint', eyeCoverage: 'none' },
  'b6-mask-fox': { slot: 'mask', faceCategory: 'half-face', eyeCoverage: 'eye-openings' },
  'b6-mask-moon-blindfold': { slot: 'mask', faceCategory: 'blindfold', eyeCoverage: 'opaque' },
  'b6-mask-peacock': { slot: 'mask', faceCategory: 'eye-makeup', eyeCoverage: 'none' },
  'b6-mask-meteor-tear': { slot: 'mask', faceCategory: 'face-paint', eyeCoverage: 'none' },
  'b6-iris-galaxy': { slot: 'iris', faceCategory: 'iris', eyeCoverage: 'iris-only' },
  'b6-iris-amber-cat': { slot: 'iris', faceCategory: 'iris', eyeCoverage: 'iris-only' },
  // beta.10 藏品改服装饰品：蝶翼侧颊面具不遮眼，可与 iris 共存
  'cw2-mask-butterfly': { slot: 'mask', faceCategory: 'face-accessory', eyeCoverage: 'none' },
  // beta.11 藏品改服装饰品 B3：珠光鱼鳞侧颊面饰不遮眼/嘴，R1 清 glasses，可与 iris 共存
  'cw3-mask-scale': { slot: 'mask', faceCategory: 'face-accessory', eyeCoverage: 'none' }
}

export const FACE_MUTEX_RULES = Object.freeze({
  sameSlot: ['glasses', 'mask', 'face', 'iris'],
  glassesMask: '任意 mask 均抑制 glasses（当前 v1 保守规则）',
  facePaint: 'face-mark、面绘、腮红、眼影不能叠加；mask 单槽也阻止两件 mask',
  iris: 'iris 可配透明镜片与有眼孔面具；遮光/不透明/未知覆盖拒绝',
  legacy: 'face-glasses / face-mask 占 glasses / mask 槽，眼覆盖未知，与 iris 保守拒绝'
})

export function getFaceProfile(id) {
  if (typeof id !== 'string' || !id) return null
  if (B6_FACE_PROFILES[id]) return { id, ...B6_FACE_PROFILES[id] }
  if (OLD_FACE_PROFILES[id]) return { id, ...OLD_FACE_PROFILES[id] }
  if (id === 'cw2-mask-butterfly') return { id, slot: 'mask', faceCategory: 'face-accessory', eyeCoverage: 'none' }
  if (id.startsWith('b6-iris-')) return { id, slot: 'iris', faceCategory: 'iris', eyeCoverage: 'iris-only' }
  if (id.startsWith('b6-glass-')) return { id, slot: 'glasses', faceCategory: 'glasses', eyeCoverage: 'transparent-lenses' }
  // 头面部 B1：4 件眼镜均为透明镜片，可与 iris 共存
  if (id.startsWith('ah1-glass-')) return { id, slot: 'glasses', faceCategory: 'glasses', eyeCoverage: 'transparent-lenses' }
  if (id.startsWith('b6-mask-')) return { id, slot: 'mask', faceCategory: 'unknown', eyeCoverage: 'unknown' }
  if (/^(history|geography|morality|biology|chemistry)-(glasses|goggles)$/.test(id)) {
    return { id, slot: 'glasses', faceCategory: 'theme-eyewear', eyeCoverage: 'unknown' }
  }
  return null
}

export function faceConflict(a, b) {
  const left = typeof a === 'string' ? getFaceProfile(a) : a
  const right = typeof b === 'string' ? getFaceProfile(b) : b
  if (!left || !right) return null
  if (left.slot === right.slot && ['glasses', 'mask', 'face', 'iris'].includes(left.slot)) {
    return { code: `same-${left.slot}`, ids: [left.id, right.id], reason: `同一 ${left.slot} 层只能保留一件` }
  }
  const slots = new Set([left.slot, right.slot])
  if (slots.has('glasses') && slots.has('mask')) {
    return { code: 'glasses-mask-current-v1-mutex', ids: [left.id, right.id], reason: '当前 v1 规则为有 mask 时不显示 glasses' }
  }
  if (slots.has('face') && slots.has('mask')) {
    return { code: 'face-paint-layers-overlap', ids: [left.id, right.id], reason: '旧 face-mark 与新面绘/腮红/眼影不能叠加' }
  }
  if (slots.has('iris')) {
    const other = left.slot === 'iris' ? right : left
    if (other.slot === 'glasses' && other.eyeCoverage === 'opaque-lenses') {
      return { code: 'iris-hidden-by-opaque-lenses', ids: [left.id, right.id], reason: '不透明镜片会遮住虹膜' }
    }
    if (other.slot === 'glasses' && other.eyeCoverage !== 'transparent-lenses') {
      return { code: 'iris-hidden-by-unknown-glasses', ids: [left.id, right.id], reason: '旧眼镜眼部覆盖未知，禁止与 iris 共存' }
    }
    if (other.slot === 'mask') {
      if (other.eyeCoverage === 'opaque' || other.eyeCoverage === 'unknown') {
        return { code: 'iris-hidden-by-mask', ids: [left.id, right.id], reason: '遮光或眼部覆盖未知的面具会遮住虹膜' }
      }
    }
  }
  return null
}

export function validateFaceCombination(ids = []) {
  const profiles = ids.map(getFaceProfile).filter(Boolean)
  const conflicts = []
  for (let i = 0; i < profiles.length; i += 1) {
    for (let j = i + 1; j < profiles.length; j += 1) {
      const conflict = faceConflict(profiles[i], profiles[j])
      if (conflict) conflicts.push(conflict)
    }
  }
  return { ok: conflicts.length === 0, conflicts, rules: FACE_MUTEX_RULES }
}

/**
 * 读取/渲染时的确定性归一（不依赖穿戴顺序）：
 * - 任意 mask 抑制 glasses；
 * - mask 与 face-mark 冲突时保留 mask；
 * - iris 与不透明/未知覆盖的 glasses 或 mask 冲突时丢弃 iris（遮挡物在视觉上占先）。
 * 返回新对象，不修改入参。
 */
export function resolveFaceMutex(layers = {}) {
  const out = { ...(layers || {}) }
  if (out.mask) {
    if (out.glasses) out.glasses = ''
    if (out.face && faceConflict(out.face, out.mask)) out.face = ''
  }
  if (out.iris) {
    const glassesProfile = out.glasses
      ? (getFaceProfile(out.glasses) || { id: out.glasses, slot: 'glasses', eyeCoverage: 'unknown' })
      : null
    if (glassesProfile && faceConflict(out.iris, glassesProfile)) out.iris = ''
    const maskProfile = out.mask
      ? (getFaceProfile(out.mask) || { id: out.mask, slot: 'mask', eyeCoverage: 'unknown' })
      : null
    if (out.iris && maskProfile && faceConflict(out.iris, maskProfile)) out.iris = ''
  }
  // beta.10：发夹/头饰按实际位置互斥，蝶翼侧颊面具与晶簇耳坠互斥
  return resolveWearableConflicts(out)
}

/**
 * 穿戴/购买时的「新件优先」冲突收集：返回旧槽位里需要被摘下的 slot 列表。
 * 与 resolveFaceMutex 用同一套 faceConflict 规则；mouth/beard 等旧规则仍由调用方处理。
 */
export function faceConflictSlots(layers = {}, slot, id) {
  const current = layers || {}
  const cleared = []
  const has = (key) => typeof current[key] === 'string' && current[key]
  if (slot === 'mask') {
    if (has('glasses')) cleared.push('glasses')
    if (has('face') && faceConflict(current.face, id)) cleared.push('face')
    if (has('iris') && faceConflict(current.iris, id)) cleared.push('iris')
  } else if (slot === 'glasses') {
    if (has('mask')) cleared.push('mask')
    if (has('iris') && faceConflict(id, current.iris)) cleared.push('iris')
  } else if (slot === 'iris') {
    if (has('glasses') && faceConflict(id, current.glasses)) cleared.push('glasses')
    if (has('mask') && faceConflict(id, current.mask)) cleared.push('mask')
  } else if (slot === 'face') {
    if (has('mask') && faceConflict(id, current.mask)) cleared.push('mask')
  }
  return [...new Set(cleared)]
}
