/**
 * beta.10：藏品改服装饰品（cw2）按实际佩戴位置确定的互斥规则。
 *
 * 位置依据（v1-normalized-avatar-root 坐标，模型顶点级穿插检测 + 包围盒复核）：
 * - hairClip 位于头侧上方 y≈3.40–4.19；ear 位于耳部 y≈2.76–3.34（垂直间距 ≥0.06），可共存；
 * - glasses y≤3.45、mask y≤3.47 与 hairClip 实测无三角面穿插，可共存；
 * - 仅以下头饰与对应发夹实际穿插或全包遮挡：全包 helmet/hood 一律互斥，其余按件判定；
 * - ear-crystal 与 mask-butterfly 在右颊/右耳处实际穿插，二者互斥；
 * - 背饰 / 手持与其他背饰、手持自然同槽互斥（由槽位与穿戴流程保证）。
 */

export const FULL_COVERAGE_HEADWEAR = Object.freeze(['helm-diver', 'hat-hood', 'helm-knight'])

// 各发夹与头饰的实测穿插表（包含全包头盔/帽兜）
export const HAIRCLIP_HEADWEAR_CONFLICTS = Object.freeze({
  'cw2-clip-satellite': Object.freeze(['hat-paper-boat', 'hat-magnifier', 'helm-diver', 'hat-hood', 'helm-knight']),
  'cw2-clip-constitution': Object.freeze(['geography-hat', 'hat-paper-boat', 'helm-diver', 'hat-rocket', 'hat-hood', 'helm-knight']),
  'cw2-clip-molecule': Object.freeze(['geography-hat', 'hat-paper-boat', 'hat-magnifier', 'helm-diver', 'cw2-hat-fox', 'hat-hood', 'helm-knight']),
  'cw2-clip-coin': Object.freeze(['helm-diver', 'hat-hood', 'helm-knight'])
})

export function headwearBlocksHairClip(headwearId, hairClipId) {
  if (!headwearId || !hairClipId) return false
  if (FULL_COVERAGE_HEADWEAR.includes(headwearId)) return true
  const blockers = HAIRCLIP_HEADWEAR_CONFLICTS[hairClipId]
  return Boolean(blockers && blockers.includes(headwearId))
}

/**
 * 新件优先的冲突槽位收集：返回当前 layers 中需要被摘下的槽位。
 * 与 resolveWearableConflicts 共用同一份位置矩阵。
 */
export function wearableConflictSlots(layers, slot, id) {
  const current = layers || {}
  const cleared = []
  const has = (key) => typeof current[key] === 'string' && current[key]
  if (slot === 'headwear') {
    if (has('hairClip') && headwearBlocksHairClip(id, current.hairClip)) cleared.push('hairClip')
  } else if (slot === 'hairClip') {
    if (has('headwear') && headwearBlocksHairClip(current.headwear, id)) cleared.push('headwear')
  } else if (slot === 'mask') {
    if (id === 'cw2-mask-butterfly' && current.ear === 'cw2-ear-crystal') cleared.push('ear')
  } else if (slot === 'ear') {
    if (id === 'cw2-ear-crystal' && current.mask === 'cw2-mask-butterfly') cleared.push('mask')
  }
  return cleared
}

/**
 * 读档 / 渲染时的确定性归一：
 * - 头饰占先：会穿插或全包遮挡的发夹被隐藏；
 * - 面饰占先：蝶翼侧颊面具与明矾晶簇耳坠冲突时保留面饰。
 */
export function resolveWearableConflicts(layers = {}) {
  const out = { ...(layers || {}) }
  if (out.headwear && out.hairClip && headwearBlocksHairClip(out.headwear, out.hairClip)) out.hairClip = ''
  if (out.mask === 'cw2-mask-butterfly' && out.ear === 'cw2-ear-crystal') out.ear = ''
  return out
}
