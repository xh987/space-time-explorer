/**
 * 上报身份：uid（登录账号的哈希）+ did（设备标识），两者独立。
 * uid 不含账号原文；同账号在任意设备得到同一值。未登录时 uid 为 null。
 * did 只存本机，不参与云同步；重装或清空存储后会变。
 */
import { storage } from './cloudbase'

export const DEVICE_KEY = 'ste_device_id'
export const UID_SALT = 'ste-uid-v1|'
export const FALLBACK_UID_KEY = 'ste_uid_fallback_v1'
const SESSION_KEY = 'ste_account_session'

let cachedDid = ''

function parse(raw) {
  if (!raw) return null
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch (e) {
    return null
  }
}

function randomHex(bytes) {
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const arr = new Uint8Array(bytes)
      crypto.getRandomValues(arr)
      return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('')
    }
  } catch (e) {
    /* 落到下方兜底 */
  }
  let out = ''
  for (let i = 0; i < bytes * 2; i++) out += Math.floor(Math.random() * 16).toString(16)
  return out
}

// 本地摘要（非加密）：只为在同一设备上给同一账号稳定分配兜底 uid
function localHash(str) {
  let a = 2166136261 >>> 0
  let b = 5381 >>> 0
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i)
    a = Math.imul(a ^ code, 16777619) >>> 0
    b = (Math.imul(b, 33) + code) >>> 0
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')
}

// 非安全上下文（http 局域网、旧内核）：没有 crypto.subtle，降级为本地随机 uid 并持久化
function getFallbackUid(account) {
  const seed = localHash(UID_SALT + account)
  let map = parse(storage.getItem(FALLBACK_UID_KEY))
  if (!map || typeof map !== 'object') map = {}
  const saved = map[seed]
  if (typeof saved === 'string' && /^[0-9a-f]{32}$/.test(saved)) return saved
  const uid = randomHex(16)
  map[seed] = uid
  try {
    storage.setItem(FALLBACK_UID_KEY, map)
  } catch (e) {
    /* 写失败则本次内存可用 */
  }
  return uid
}

export function getDeviceId() {
  if (cachedDid) return cachedDid
  try {
    const saved = parse(storage.getItem(DEVICE_KEY))
    const id = saved && typeof saved === 'object' ? saved.id : ''
    if (id && /^d_[0-9a-f]{32}$/.test(id)) {
      cachedDid = id
      return cachedDid
    }
  } catch (e) {
    /* 读失败时重新生成，保证本次可用 */
  }
  cachedDid = 'd_' + randomHex(16)
  try {
    storage.setItem(DEVICE_KEY, { id: cachedDid })
  } catch (e) {
    /* 写失败则本次内存可用 */
  }
  return cachedDid
}

// 账号 → 32 位十六进制哈希；无账号返回 null；无 WebCrypto 时用本地随机 uid 兜底
export async function getAccountUid() {
  try {
    const session = parse(storage.getItem(SESSION_KEY))
    const account = session && session.account ? String(session.account).trim().toLowerCase() : ''
    if (!account) return null
    if (typeof crypto === 'undefined' || !crypto.subtle) return getFallbackUid(account)
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(UID_SALT + account))
    return Array.from(new Uint8Array(digest)).slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('')
  } catch (e) {
    try {
      const session = parse(storage.getItem(SESSION_KEY))
      const account = session && session.account ? String(session.account).trim().toLowerCase() : ''
      if (account) return getFallbackUid(account)
    } catch (inner) {
      /* 兜底也失败时保持匿名 */
    }
    return null
  }
}

// 账号归属（同步）：优先用会话里的 uid（不受手机号/邮箱等登录别名影响），
// 没有 uid 时退回账号串的本地摘要。两者都拿不到时返回空串 = 不做账号隔离，
// 读写都不过滤桶，宁可少隔离也不丢数据。
export function getAccountScope() {
  try {
    const session = parse(storage.getItem(SESSION_KEY))
    if (!session) return ''
    const uid = session.uid ? String(session.uid).trim() : ''
    if (uid) return 'uid_' + uid
    const account = session.account ? String(session.account).trim().toLowerCase() : ''
    if (!account) return ''
    return 'acc_' + localHash(UID_SALT + account)
  } catch (e) {
    return ''
  }
}

// 旧式账号作用域（只有账号串摘要，不含 uid）：用于识别升级前写入的旧桶
export function getLegacyAccountScope() {
  try {
    const session = parse(storage.getItem(SESSION_KEY))
    const account = session && session.account ? String(session.account).trim().toLowerCase() : ''
    return account ? 'acc_' + localHash(UID_SALT + account) : ''
  } catch (e) {
    return ''
  }
}

export async function resolveIdentity() {
  return { did: getDeviceId(), uid: await getAccountUid() }
}
