import { createHash } from 'node:crypto'

export const AVATAR_KEY_SCHEMA = 'xingya-avatar-v1'
export const OUTFIT_SLOT_ORDER = Object.freeze([
  'hair', 'hairColor', 'headwear', 'ear', 'face', 'mouth', 'beard',
  'glasses', 'mask', 'iris', 'top', 'bottom', 'shoes', 'gloves',
  'back', 'tool', 'badge', 'bg'
])

function sortDeep(value) {
  if (Array.isArray(value)) return value.map(sortDeep)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, sortDeep(value[key])]))
  }
  return value
}

export function canonicalOutfit(outfit = {}) {
  const visible = {}
  for (const slot of OUTFIT_SLOT_ORDER) {
    const value = outfit[slot]
    if (value === undefined || value === null || value === '') continue
    visible[slot] = sortDeep(value)
  }
  for (const slot of Object.keys(outfit).sort()) {
    if (Object.hasOwn(visible, slot)) continue
    const value = outfit[slot]
    if (value === undefined || value === null || value === '') continue
    visible[slot] = sortDeep(value)
  }
  return visible
}

export function outfitHash(outfit = {}, { full = true } = {}) {
  const hash = createHash('sha256').update(JSON.stringify(canonicalOutfit(outfit))).digest('hex')
  return full ? hash : hash.slice(0, 16)
}

export function createAvatarCacheKey({
  baseVersion = 'v1-unknown', view = 'full', outfit = {}, mood = 'happy',
  size = 430, dpr = 1, renderVersion = 'r2-bottoms-shoes-b1', schema = AVATAR_KEY_SCHEMA
} = {}) {
  if (!Number.isFinite(Number(size)) || !Number.isFinite(Number(dpr))) throw new TypeError('size and dpr must be numeric')
  return `${schema}:${baseVersion}:${view}:${outfitHash(outfit)}:${mood}:${size}@${dpr}:${renderVersion}`
}
