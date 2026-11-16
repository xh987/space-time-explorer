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
// 备份恢复时账本必须与存档同代清空，供 cloudSync 复用同一个键名
export const GRANT_LEDGER_KEY = LEDGER_KEY
const LOCK_PREFIX = 'ste_grant_lock_'
const TTL_MS = 7 * 24 * 60 * 60 * 1000
// 周常键的保护周期不是 7 天：dailyStats 保留 30 天，回拨 2–4 周后仍能算出该周进度。
// 若旧占位按 7 天被后续写盘 prune，同一周 300 可被重领；保留 35 天覆盖整个 30 天窗口。
const WEEKLY_TTL_MS = 35 * 24 * 60 * 60 * 1000
// 占位超过这个时长仍未入账，视为「上次进程死在入账前」的死占位，允许接手
const DEAD_PLACEHOLDER_MS = 60000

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

function ttlFor(id) {
  return String(id).indexOf('weekly:') >= 0 ? WEEKLY_TTL_MS : TTL_MS
}

function prune(map, now) {
  const next = {}
  Object.keys(map).forEach((id) => {
    const entry = map[id]
    const at = Number(entry && entry.at) || 0
    if (at && now - at <= ttlFor(id)) next[id] = entry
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
  // paid 区分「已抢占」与「已入账」：只有真正加完经验/金币才置 true，
  // 进程在入账前后被杀时，补发路径据此判断该不该再发一次。
  next[id] = { t: token, at: now, paid: false }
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
 * 接手死占位：用新 token 覆盖旧占位并回读确认。
 * 与 claimUnderLock 共用一把锁；已入账或占位仍新鲜（对端正在发）时返回 false。
 */
async function takeOverUnderLock(id) {
  const now = Date.now()
  const { ok, map } = readLedger()
  if (!ok) return true
  const existing = map[id]
  if (existing) {
    if (existing.paid !== false) return false
    const at = Number(existing.at) || 0
    const age = now - at
    // 锁内复核：前一个标签刚接手会刷新 at，后来者必须让路。
    // age<0 说明系统时间回拨/占位在未来，按死占位处理，否则奖励永远补不回来
    if (at && age >= 0 && age < DEAD_PLACEHOLDER_MS) return false
  }
  const token = makeToken()
  const next = prune(map, now)
  next[id] = { t: token, at: now, paid: false }
  if (!writeLedger(next)) return true
  await nextTick()
  const after = readLedger()
  return !!(after.ok && after.map[id] && after.map[id].t === token)
}

/**
 * 接手一份「占了位但没入账」的旧占位。
 * 不能直接沿用 claimGrant 的失败结果去发奖：已存在 id 时 claim 恒返回 false，
 * 否则两个标签都会认为自己是接手方，各发一次。
 * @param {string} id 奖励唯一键
 * @returns {Promise<boolean>} true 表示本次已重新占位成功，可以入账
 */
export async function takeOverGrant(id) {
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
        () => takeOverUnderLock(scoped)
      )
    } catch (e) {
      // Web Locks 不可用/被拒绝时走本地回读兜底
    }
  }
  return takeOverUnderLock(scoped)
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
 * 标记某份奖励已经真正入账（经验/金币已加完）。
 * 与 claimGrant 分开：抢占只代表「这次由谁发」，入账成功才能挡住后续补发。
 * @param {string} id 奖励唯一键
 */
export function markGrantPaid(id) {
  if (!id) return false
  const scoped = scopeId(id)
  const { ok, map } = readLedger()
  if (!ok || !map[scoped]) return false
  map[scoped].paid = true
  return writeLedger(prune(map, Date.now()))
}

/**
 * 某份奖励是否已入账。老档账本没有 paid 字段（升级前写入的都已完成入账），按已发处理。
 * @param {string} id 奖励唯一键
 */
export function isGrantPaid(id) {
  if (!id) return false
  const { ok, map } = readLedger()
  if (!ok) return false
  const entry = map[scopeId(id)]
  return !!(entry && entry.paid !== false)
}

/**
 * 账本占位已经存在多久（毫秒）。用来区分「另一个标签正在发」和「上次进程死在发之前」：
 * 刚占位就抢不到 = 别人在跑，本轮得让路；占位很旧仍没入账 = 死占位，可以接手。
 * 没有占位返回 Infinity。
 * @param {string} id 奖励唯一键
 */
export function grantAge(id) {
  if (!id) return Infinity
  const { ok, map } = readLedger()
  if (!ok) return Infinity
  const entry = map[scopeId(id)]
  if (!entry) return Infinity
  const at = Number(entry.at || 0)
  // 保留负值：系统时间回拨到占位之前时，调用方要能识别「时间戳在未来」并按死占位接手；
  // 截成 0 会恒判「有人正在发」，补发永远让路
  return at > 0 ? Date.now() - at : Infinity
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
