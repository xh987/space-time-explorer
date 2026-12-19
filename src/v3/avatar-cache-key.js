/**
 * 组合头像缓存键：xingya-avatar-v1:{baseVersion}:{view}:{outfitHash}:{mood}:{size}@{dpr}:{renderVersion}
 *
 * 纯 JS SHA-256，H5 / 小程序 / Node 测试通用。规范化与哈希语义与设计包
 * avatar-cache-key.mjs 一致：槽位固定顺序、对象键排序、去空值、iris 独立进 hash。
 */

export const AVATAR_KEY_SCHEMA = 'xingya-avatar-v1'

export const OUTFIT_SLOT_ORDER = Object.freeze([
  'hair', 'hairColor', 'headwear', 'hairClip', 'ear', 'face', 'mouth', 'beard',
  'glasses', 'mask', 'iris', 'top', 'bottom', 'shoes', 'gloves',
  'back', 'tool', 'badge', 'bg'
])

function sortDeep(value) {
  if (Array.isArray(value)) return value.map(sortDeep)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortDeep(value[key])]))
  }
  return value
}

export function canonicalOutfit(outfit = {}) {
  const visible = {}
  for (const slot of OUTFIT_SLOT_ORDER) {
    const value = outfit[slot]
    if (value === undefined || value === null || value === '') continue
    visible[slot] = typeof value === 'object' ? sortDeep(value) : value
  }
  for (const slot of Object.keys(outfit || {}).sort()) {
    if (Object.hasOwn(visible, slot)) continue
    const value = outfit[slot]
    if (value === undefined || value === null || value === '') continue
    visible[slot] = sortDeep(value)
  }
  return visible
}

function utf8Bytes(text) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text)
  const bytes = []
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    if (code < 0x80) bytes.push(code)
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
    else bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
  }
  return Uint8Array.from(bytes)
}

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]

function sha256Hex(text) {
  const bytes = utf8Bytes(text)
  const bitLength = bytes.length * 8
  const padded = new Uint8Array((((bytes.length + 9) + 63) >> 6) << 6)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(padded.length - 8, Math.floor(bitLength / 0x100000000))
  view.setUint32(padded.length - 4, bitLength >>> 0)
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
  const w = new Uint32Array(64)
  const rotr = (value, bits) => (value >>> bits) | (value << (32 - bits))
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4)
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let [a, b, c, d, e, f, g, hh] = h
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const temp1 = (hh + S1 + ch + K[i] + w[i]) >>> 0
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (S0 + maj) >>> 0
      hh = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }
    h[0] = (h[0] + a) >>> 0
    h[1] = (h[1] + b) >>> 0
    h[2] = (h[2] + c) >>> 0
    h[3] = (h[3] + d) >>> 0
    h[4] = (h[4] + e) >>> 0
    h[5] = (h[5] + f) >>> 0
    h[6] = (h[6] + g) >>> 0
    h[7] = (h[7] + hh) >>> 0
  }
  return h.map((value) => value.toString(16).padStart(8, '0')).join('')
}

export function outfitHash(outfit = {}, { full = true } = {}) {
  const hash = sha256Hex(JSON.stringify(canonicalOutfit(outfit)))
  return full ? hash : hash.slice(0, 16)
}

export function createAvatarCacheKey({
  baseVersion = 'v1-unknown',
  view = 'head',
  outfit = {},
  mood = 'neutral',
  size = 48,
  dpr = 1,
  renderVersion = 'r1',
  schema = AVATAR_KEY_SCHEMA
} = {}) {
  if (!Number.isFinite(Number(size)) || !Number.isFinite(Number(dpr))) throw new TypeError('size and dpr must be numeric')
  return `${schema}:${baseVersion}:${view}:${outfitHash(outfit)}:${mood}:${size}@${dpr}:${renderVersion}`
}
