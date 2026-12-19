/**
 * beta.6 脸部变化设计评审规则，不是正式穿戴/支付逻辑。
 * 正式接入时需把这些声明迁入商品和 look-adapter，并补充动态验收。
 */

const OLD_FACE_PROFILES = {
  'glass-sun': { slot: 'glasses', eyeCoverage: 'opaque-lenses' },
  'glass-round': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'glass-square': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'glass-star': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'mask-eye': { slot: 'mask', faceCategory: 'half-face', eyeCoverage: 'eye-openings' },
  'mask-butterfly': { slot: 'mask', faceCategory: 'half-face', eyeCoverage: 'eye-openings' },
  'mask-full': { slot: 'mask', faceCategory: 'full-face', eyeCoverage: 'eye-openings' },
  'mask-companion': { slot: 'mask', faceCategory: 'full-face', eyeCoverage: 'eye-openings' },
  'face-mark': { slot: 'face', faceCategory: 'face-paint', eyeCoverage: 'none' }
}

const DRAFT_PROFILES = {
  'b6-glass-bolt': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'b6-glass-heart': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'b6-glass-check-visor': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'b6-mask-lucky-star': { slot: 'mask', faceCategory: 'face-paint', eyeCoverage: 'none' },
  'b6-mask-check-blush': { slot: 'mask', faceCategory: 'face-paint', eyeCoverage: 'none' },
  'b6-mask-rainbow': { slot: 'mask', faceCategory: 'face-paint', eyeCoverage: 'none' },
  'b6-glass-monocle': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'b6-glass-cat-eye': { slot: 'glasses', eyeCoverage: 'transparent-lenses' },
  'b6-mask-fox': { slot: 'mask', faceCategory: 'half-face', eyeCoverage: 'eye-openings' },
  'b6-mask-moon-blindfold': { slot: 'mask', faceCategory: 'blindfold', eyeCoverage: 'opaque' },
  'b6-mask-peacock': { slot: 'mask', faceCategory: 'eye-makeup', eyeCoverage: 'none' },
  'b6-mask-meteor-tear': { slot: 'mask', faceCategory: 'face-paint', eyeCoverage: 'none' },
  'b6-iris-galaxy': { slot: 'iris', faceCategory: 'iris', eyeCoverage: 'iris-only' },
  'b6-iris-amber-cat': { slot: 'iris', faceCategory: 'iris', eyeCoverage: 'iris-only' }
}

export const FACE_MUTEX_RULES = Object.freeze({
  sameSlot: ['glasses', 'mask', 'face', 'iris'],
  glassesMask: 'Current v1 adapter suppresses glasses whenever any mask is present; design package keeps this conservative rule for half/full masks, blindfolds, paint and eye makeup.',
  facePaint: 'face-mark, face-paint, blush and eye-makeup cannot stack; current single mask slot also prevents two mask items.',
  iris: 'Iris is an independent design layer. It may coexist with transparent lenses and masks with real eye openings; it is rejected with blindfolds, opaque lenses or unknown eye coverage.',
  integration: 'These are draft rules only. Formal implementation must update look-adapter and define render order/cache keys for iris + glasses and iris + eye-openings.'
})

export function getFaceProfile(id) {
  if (DRAFT_PROFILES[id]) return { id, ...DRAFT_PROFILES[id] }
  if (OLD_FACE_PROFILES[id]) return { id, ...OLD_FACE_PROFILES[id] }
  if (id?.startsWith?.('b6-iris-')) return { id, slot: 'iris', eyeCoverage: 'iris-only' }
  if (id?.startsWith?.('b6-glass-')) return { id, slot: 'glasses', eyeCoverage: 'transparent-lenses' }
  if (id?.startsWith?.('b6-mask-')) return { id, slot: 'mask', faceCategory: 'unknown', eyeCoverage: 'unknown' }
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
    return { code: 'glasses-mask-current-v1-mutex', ids: [left.id, right.id], reason: '当前 v1 规则为有 mask 时不显示 glasses；半脸/全脸面具也有实体遮挡' }
  }
  if (slots.has('face') && slots.has('mask')) {
    return { code: 'face-paint-layers-overlap', ids: [left.id, right.id], reason: '旧 face-mark 与新面绘/腮红/眼影不能叠加' }
  }
  if (slots.has('iris')) {
    const other = left.slot === 'iris' ? right : left
    if (other.slot === 'glasses' && other.eyeCoverage === 'opaque-lenses') {
      return { code: 'iris-hidden-by-opaque-lenses', ids: [left.id, right.id], reason: '不透明镜片会遮住虹膜，禁止同时装备' }
    }
    if (other.slot === 'mask') {
      if (other.eyeCoverage === 'opaque' || other.eyeCoverage === 'unknown') {
        return { code: 'iris-hidden-by-mask', ids: [left.id, right.id], reason: '遮光或眼部覆盖未知的面具会遮住虹膜，禁止同时装备' }
      }
      if (other.eyeCoverage === 'none') {
        // Paint/eye makeup does not cover the pupil and may conceptually coexist,
        // but the current glasses+mask rule does not prevent iris + paint.
        return null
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
