/**
 * 发奖账本：同一份奖励在多个标签页之间只发一次。
 *
 * 判据顺序（先落盘再判）：
 *   1. H5 优先用 Web Locks 申请独占锁 ste_grant_lock_<id>，锁内读账本；
 *   2. 未命中才写 token；
 *   3. 让出一次事件循环后回读，token 仍一致才算抢到。
 * 无 Web Locks 时退化到同一套「写 token → 让出 → 回读」，
 * 极窄窗口内两个标签仍可能各自读到自己的 token；彻底解决需服务端幂等键。
 *
 * 存储不可用时返回 true，不因账本故障阻断正常发奖。
 */

const LEDGER_KEY = 'ste_grant_ledger_v1'
const LOCK_PREFIX = 'ste_grant_lock_'
const TTL_MS = 7 * 24 * 60 * 60 * 1000

function readLedger() {
  try {
    if (typeof uni === 'undefined' || !uni.getStorageSync) return { ok: false, map: {} }
    const raw = uni.getStorageSync(LEDGER_KEY)
    if (!raw) return { ok: true, map: {} }
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return { ok: true, map: parsed && typeof parsed === 'object' ? parsed : {} }
  } catch (e) {
    return { ok: false, map: {} }
  }
}

function writeLedger(map) {
  try {
    if (typeof uni === 'undefined' || !uni.setStorageSync) return false
    uni.setStorageSync(LEDGER_KEY, JSON.stringify(map))
    return true
  } catch (e) {
    return false
  }
}

function prune(map, now) {
  const next = {}
  Object.keys(map).forEach((id) => {
    const entry = map[id]
    const at = Number(entry && entry.at) || 0
    if (at && now - at <= TTL_MS) next[id] = entry
  })
  return next
}

function makeToken() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

// 账本按账号隔离：同一设备换号后，新账号的同一任务不应被上一账号的领取记录挡住。
// 存储有两种形态：旧档明文平铺、新档 { __signedData, __signature } 包装。
// 两种形态必须取到同一个作用域，否则同一份结算会先按真实 id、再按 anon 各发一次。
function unwrapProfile(raw) {
  let parsed = raw
  if (typeof parsed === 'string') parsed = JSON.parse(parsed)
  if (parsed && typeof parsed === 'object' && parsed.__signedData) {
    const inner = parsed.__signedData
    parsed = typeof inner === 'string' ? JSON.parse(inner) : inner
  }
  return parsed && typeof parsed === 'object' ? parsed : null
}

function readGrantScope() {
  try {
    if (typeof uni === 'undefined' || !uni.getStorageSync) return 'anon'
    const raw = uni.getStorageSync('ste_user_profile')
    if (!raw) return 'anon'
    const profile = unwrapProfile(raw)
    return String((profile && (profile.userId || profile.uid)) || 'anon')
  } catch (e) {
    return 'anon'
  }
}

function scopeId(id) {
  return `${readGrantScope()}:${id}`
}

function nextTick() {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

async function claimUnderLock(id) {
  const now = Date.now()
  const { ok, map } = readLedger()
  if (!ok) return true
  if (map[id]) return false
  const token = makeToken()
  const next = prune(map, now)
  next[id] = { t: token, at: now }
  if (!writeLedger(next)) return true
  // 先落盘再判：让出一次事件循环，给另一个标签写入的机会
  await nextTick()
  const after = readLedger()
  return !!(after.ok && after.map[id] && after.map[id].t === token)
}

/**
 * 抢占一份奖励的发放资格。
 * @param {string} id 奖励唯一键
 * @returns {Promise<boolean>} true 表示本次可以发放
 */
export async function claimGrant(id) {
  if (!id) return true
  const scoped = scopeId(id)
  if (
    typeof navigator !== 'undefined' &&
    navigator.locks &&
    typeof navigator.locks.request === 'function'
  ) {
    try {
      return await navigator.locks.request(
        LOCK_PREFIX + scoped,
        { mode: 'exclusive' },
        () => claimUnderLock(scoped)
      )
    } catch (e) {
      // Web Locks 不可用/被拒绝时走本地回读兜底
    }
  }
  return claimUnderLock(scoped)
}

/**
 * 同步查询某份奖励是否已记账（不写盘、不加锁），给页面做重进短路用。
 * @param {string} id 奖励唯一键
 */
export function hasGrant(id) {
  if (!id) return false
  const { ok, map } = readLedger()
  if (!ok) return false
  return !!map[scopeId(id)]
}

/**
 * 释放一份奖励的发放资格：入账失败时撤销账本记录，允许下次重试，
 * 避免「账本已记、奖励没进账」把奖励永久判为已发。
 * @param {string} id 奖励唯一键
 */
export function releaseGrant(id) {
  if (!id) return
  const scoped = scopeId(id)
  const { ok, map } = readLedger()
  if (!ok || !map[scoped]) return
  delete map[scoped]
  writeLedger(prune(map, Date.now()))
}
