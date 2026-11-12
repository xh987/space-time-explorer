/**
 * accountAuth.js — 自建账号体系（管理员发放账号，不开放注册）
 *
 * 为什么不用平台账号：WorkBuddy 云服务的终端用户只能通过「邮箱/手机号 +
 * 验证码」注册，后台也没有管理员建号接口。本项目需要「由管理员发放账号、
 * 使用者只输账号密码」，因此改为自建账号表。
 *
 * 数据模型（云端两张表，见数据库迁移记录）：
 *   app_account(account, salt, verifier, display_name, active)
 *       前端只有 SELECT 权限 —— 从数据库层面硬性禁止自助注册。
 *   sync_vault(vault_key, layer, cipher, iv, updated_at)
 *       各层答题数据的密文，vault_key = SHA256(account + ':vault:v1')。
 *
 * 密码学设计（WebCrypto，PBKDF2-SHA256 15 万次）：
 *   verifier = PBKDF2(password, salt + ':verify')  —— 存云端，用于校验密码
 *   aesKey   = PBKDF2(password, salt + ':cipher')  —— 仅在本机内存/本地存储出现
 * 因此云端被拖库也只能拿到「不可逆的校验值 + 密文」，无法还原答题数据；
 * 密码本身也永远不上传。
 *
 * 已知边界：
 *   1. 忘记密码无法自助找回，需管理员重置（重新生成 verifier 写库）。
 *   2. 持有应用公开 key 的人可以读到账号列表与密文，也可覆盖某人的同步行；
 *      但读不出内容（无密钥）。这是放弃平台身份体系换来的代价。
 *   3. 依赖 crypto.subtle，需 HTTPS 或 localhost；HTTP 环境会给出提示。
 */

import { cloud } from './cloudClient'
import { storage } from './cloudbase'

const SESSION_KEY = 'ste_account_session'
const PBKDF2_ITERATIONS = 150000
const KEY_LEN = 256

let session = null        // { account, displayName, salt, vaultKey, keyRaw }
let activeKey = null      // CryptoKey（AES-GCM）

// ==================== 基础工具 ====================

function bytesToB64(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

function b64ToBytes(str) {
  const binary = atob(str)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i)
  return out
}

function getSubtle() {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('当前环境不支持账号登录（需要 HTTPS 访问），请用手机浏览器打开在线地址')
  }
  return crypto.subtle
}

function normalizeAccount(account) {
  return String(account || '').trim().toLowerCase()
}

async function deriveRawBits(password, salt, purpose) {
  const subtle = getSubtle()
  const enc = new TextEncoder()
  const material = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(`${salt}:${purpose}`),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256'
    },
    material,
    KEY_LEN
  )
  return new Uint8Array(bits)
}

/** 校验值：与 scripts/gen-accounts.mjs 的算法保持一致 */
export async function deriveVerifier(password, salt) {
  return bytesToB64(await deriveRawBits(password, salt, 'verify'))
}

async function deriveCipherKey(password, salt) {
  const raw = await deriveRawBits(password, salt, 'cipher')
  return getSubtle().importKey('raw', raw, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt'])
}

/** 云端行主键：不暴露账号明文 */
export async function computeVaultKey(account) {
  const digest = await getSubtle().digest('SHA-256', new TextEncoder().encode(`${account}:vault:v1`))
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

// ==================== 加解密 ====================

/** 加密任意 JSON 对象 → { cipher, iv }（均为 base64） */
export async function encryptPayload(payload) {
  if (!activeKey) throw new Error('未登录，无法加密')
  const subtle = getSubtle()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = new TextEncoder().encode(JSON.stringify(payload))
  const encrypted = await subtle.encrypt({ name: 'AES-GCM', iv }, activeKey, data)
  return { cipher: bytesToB64(new Uint8Array(encrypted)), iv: bytesToB64(iv) }
}

/** 解密云端密文 → 对象；密码/密钥不对时抛错 */
export async function decryptPayload(cipherB64, ivB64) {
  if (!activeKey) throw new Error('未登录，无法解密')
  const subtle = getSubtle()
  const decrypted = await subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(ivB64) },
    activeKey,
    b64ToBytes(cipherB64)
  )
  return JSON.parse(new TextDecoder().decode(decrypted))
}

// ==================== 会话 ====================

function persistSession() {
  if (!session) return
  try {
    storage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch (e) {
    console.warn('[Account] 会话保存失败', e)
  }
}

export function getSession() {
  return session
}

export function isLoggedIn() {
  return !!session && !!activeKey
}

/**
 * 启动时恢复上次登录（免重复输入密码）。
 * 恢复的是派生后的 AES 密钥，不是密码；本机同时已存放明文学习数据，
 * 因此这一层的安全边界与本地存储相同。
 */
export async function restoreSession() {
  if (session) return session
  let raw = null
  try {
    raw = storage.getItem(SESSION_KEY)
  } catch (e) {
    return null
  }
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || !parsed.keyRaw || !parsed.vaultKey || !parsed.account) return null
    const key = await getSubtle().importKey(
      'raw', b64ToBytes(parsed.keyRaw), { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']
    )
    activeKey = key
    session = parsed
    return session
  } catch (e) {
    console.warn('[Account] 会话恢复失败，需重新登录', e)
    return null
  }
}

export function clearSession() {
  session = null
  activeKey = null
  try {
    storage.removeItem(SESSION_KEY)
  } catch (e) { /* 忽略 */ }
}

// ==================== 登录 / 登出 ====================

/**
 * 只查账号状态（会话恢复后校验用）。
 * 返回 { state }：
 *   active   明确拿到 active=true
 *   inactive 明确拿到 active=false —— 只有这一种算「停用」
 *   missing  查询成功但查无此账号（含 PGRST116 零行）
 *   unknown  超时 / 断网 / 空响应 / 字段缺失 / 非 JSON —— 调用方不得据此踢人
 */
export async function fetchAccountState(account, timeoutMs = 6000) {
  const acc = normalizeAccount(account)
  if (!acc || !cloud) return { state: 'unknown' }
  let res
  try {
    res = await Promise.race([
      cloud.database.from('app_account').select('account,active').eq('account', acc).maybeSingle(),
      new Promise((resolve) => setTimeout(() => resolve({ __timeout: true }), timeoutMs))
    ])
  } catch (e) {
    return { state: 'unknown' }
  }
  if (!res || res.__timeout) return { state: 'unknown' }
  if (res.error) {
    if (/PGRST116|0 rows/i.test(JSON.stringify(res.error))) return { state: 'missing' }
    return { state: 'unknown' }
  }
  const data = res.data
  if (data === null || data === undefined) return { state: 'missing' }
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return { state: 'missing' }
  if (row.active === undefined || row.active === null) return { state: 'unknown' }
  return { state: row.active === false ? 'inactive' : 'active' }
}

function describeDbError(error) {
  if (!error) return '登录失败，请稍后重试'
  if (error.code === '42P01') return '账号表不存在，请联系应用管理员'
  if (error.code === '42501') return '没有读取账号的权限，请联系应用管理员'
  const msg = error.message || ''
  if (/network|fetch|Failed|timeout/i.test(msg)) return '网络异常，请检查网络后重试'
  return msg || '登录失败，请稍后重试'
}

/** 账号 + 密码登录（账号由管理员发放，无注册入口） */
export async function loginWithAccount(account, password) {
  if (!cloud) return { success: false, error: '云服务组件加载失败，请刷新页面重试' }

  const acc = normalizeAccount(account)
  const pwd = String(password || '')
  if (!acc) return { success: false, error: '请输入账号' }
  if (pwd.length < 6) return { success: false, error: '密码至少 6 位' }

  try {
    const { data, error } = await cloud.database
      .from('app_account')
      .select('account,salt,verifier,display_name,active')
      .eq('account', acc)
      .maybeSingle()

    if (error) return { success: false, error: describeDbError(error) }
    if (!data) return { success: false, error: '账号不存在，请联系管理员领取账号' }
    if (data.active === false) return { success: false, error: '该账号已停用，请联系管理员' }

    const verifier = await deriveVerifier(pwd, data.salt)
    if (verifier !== data.verifier) return { success: false, error: '账号或密码不正确' }

    const key = await deriveCipherKey(pwd, data.salt)
    const rawKey = await getSubtle().exportKey('raw', key)
    const vaultKey = await computeVaultKey(acc)

    activeKey = key
    session = {
      account: acc,
      displayName: data.display_name || acc,
      salt: data.salt,
      vaultKey,
      keyRaw: bytesToB64(new Uint8Array(rawKey)),
      loginAt: Date.now()
    }
    persistSession()
    return { success: true, session }
  } catch (e) {
    return { success: false, error: e.message || '登录失败，请稍后重试' }
  }
}

export function signOutAccount() {
  clearSession()
}

export default {
  loginWithAccount,
  restoreSession,
  signOutAccount,
  getSession,
  isLoggedIn,
  encryptPayload,
  decryptPayload,
  deriveVerifier,
  computeVaultKey,
  fetchAccountState
}
