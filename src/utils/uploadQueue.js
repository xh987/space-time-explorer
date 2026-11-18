/**
 * 增量上报队列（客户端侧，收件地址未定）
 * 触发：前台每 30 分钟 / 切后台瞬间 / 下次打开应用。
 * 队列上限 20，超出丢最旧并计丢弃数。传成功才出队；失败留在队列等下次触发。
 * 本地数据为唯一权威：上报永不删除本地记录，也不写 answerHistory。
 */
import { storage } from './cloudbase'
import { cloud } from './cloudClient'
import { getMetricsDays } from './metrics'
import { getLocalDateKey } from './dailyQuiz'
import { countAtlasCollected } from './knowledgeAtlas'
import { resolveIdentity } from './identity'
import { getLessonDay } from './lessonStats'
import { getCollectTable, getCollectToken, UPLOAD_RULES, isReportEnabled, setReportEnabled } from './collectionConfig'

export { UPLOAD_RULES }

export const QUEUE_KEY = 'ste_upload_queue_v1'
const CURSOR_KEY = 'ste_upload_cursor_v1'
// 复用缓冲要落盘并与账号绑定：只在内存里的话，重启后重新组包会换新 id，
// 同一段增量会被服务端当新包重复计数；换号时也不能把上一账号那批包带进当前队列
const UNSAVED_KEY = 'ste_upload_unsaved_v1'

let ctx = { store: null, userStore: null, appVersion: '' }
let timer = null
let sending = false
let attached = false
let lastTriggerAt = 0
// C1 手动同步：关闭全部自动上报触发（30 分钟 tick、切前台/后台、pagehide）。
// 队列与本地增量生成逻辑保留；后续如需恢复上报，把开关改 true 即可。
const AUTO_UPLOAD_ENABLED = false
// 会话内单调递增，避免同一毫秒的两次触发生成相同 id 被 enqueue 当成重复包
let packSeq = 0
// 队列写盘失败时缓存已生成的增量包：下一轮沿用同一批包 id，避免新 id 绕过服务端去重
// 内存缓冲同样要绑定账号，换号后不能把上一账号的包带进当前队列
let unsavedBuilt = null
let unsavedAccount = ''

function readUnsaved(account) {
  try {
    const raw = storage.getItem(UNSAVED_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || parsed.account !== account) {
      // 缓冲属于别的账号：直接丢弃，不能写进当前队列
      storage.removeItem(UNSAVED_KEY)
      return null
    }
    return parsed.built || null
  } catch (e) {
    return null
  }
}

function writeUnsaved(account, built) {
  try {
    storage.setItem(UNSAVED_KEY, JSON.stringify({ account, built }))
  } catch (e) {
    /* 落盘失败仍保留内存缓冲，至少本会话不换包 id */
  }
}

function clearUnsaved() {
  unsavedBuilt = null
  unsavedAccount = ''
  try {
    storage.removeItem(UNSAVED_KEY)
  } catch (e) {
    /* 忽略 */
  }
}

function readState() {
  try {
    const raw = storage.getItem(QUEUE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    if (!parsed || typeof parsed !== 'object') return { items: [], dropped: 0, lastAt: 0, lastGenMs: 0 }
    if (!Array.isArray(parsed.items)) parsed.items = []
    parsed.dropped = Number(parsed.dropped) || 0
    parsed.lastAt = Number(parsed.lastAt) || 0
    parsed.lastGenMs = Number(parsed.lastGenMs) || 0
    return parsed
  } catch (e) {
    return { items: [], dropped: 0, lastAt: 0, lastGenMs: 0 }
  }
}

function writeState(state) {
  try {
    storage.setItem(QUEUE_KEY, JSON.stringify(state))
    // storage 会吞掉写入异常，回读确认后再算成功：写不进去就不能推进游标
    const back = storage.getItem(QUEUE_KEY)
    if (back === null || back === undefined) return false
    const parsed = JSON.parse(back)
    const ok = Array.isArray(parsed && parsed.items) && parsed.items.length === (state.items || []).length
    return ok
  } catch (e) {
    return false
  }
}

// 游标按自然日分片：{ days: { 'YYYY-MM-DD': {v,a,w,s} } }。
// 旧版单日游标 {d,v,a,w,s} 读入时迁移到对应日期分片，避免升级当天重发全天增量。
const CURSOR_KEEP_DAYS = 7

function readCursor() {
  try {
    const raw = storage.getItem(CURSOR_KEY)
    if (!raw) return { days: {} }
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object') return { days: {} }
    if (parsed.days && typeof parsed.days === 'object') return { days: parsed.days }
    if (typeof parsed.d === 'string' && parsed.d) {
      return {
        days: {
          [parsed.d]: {
            v: Number(parsed.v) || 0,
            a: Number(parsed.a) || 0,
            w: Number(parsed.w) || 0,
            s: Number(parsed.s) || 0
          }
        },
        // 旧游标只有一天的基线：升级首轮把更早的日期视为已发送，避免一次性重发历史增量
        legacyDay: parsed.d
      }
    }
    return { days: {} }
  } catch (e) {
    return { days: {} }
  }
}

function pruneCursorDays(days, todayKey) {
  const keys = Object.keys(days || {}).sort()
  const keep = new Set(keys.slice(-CURSOR_KEEP_DAYS))
  if (todayKey) keep.add(todayKey)
  const next = {}
  keys.forEach((key) => {
    if (keep.has(key)) next[key] = days[key]
  })
  return next
}

function writeCursor(cursor) {
  try {
    storage.setItem(CURSOR_KEY, JSON.stringify(cursor))
  } catch (e) {
    /* 游标写失败时下次会重发同一段增量，服务端按 id 覆盖 */
  }
}

function todayDay() {
  const key = getLocalDateKey()
  const days = getMetricsDays()
  const hit = days.find((d) => d.key === key)
  return hit || { key, visits: 0, firstAt: 0, lastAt: 0, activeSec: 0, answered: 0, wrong: 0 }
}

function sumRecent(days, field) {
  return days.slice(-UPLOAD_RULES.last7Days).reduce((n, d) => n + (Number(d[field]) || 0), 0)
}

// 当日按课计数：读即时累加结构；升级当天桶为空时用 answerHistory 回填一次
function lessonsToday(store, dayKey) {
  return getLessonDay(dayKey, store && store.answerHistory)
}

// 当日计数增量 + 强度快照；无增量时不生成空包
function buildPackForDay(trigger, identity, day, delta, started, seq) {
  const store = ctx.store || {}
  const userStore = ctx.userStore || {}
  const days = getMetricsDays()
  const wrongs = Array.isArray(store.wrongQuestions) ? store.wrongQuestions : []
  const levelProgress = store.levelProgress || {}
  const lessons = lessonsToday(store, day.key)
  const at = Date.now()
  const pack = {
    schema: 2,
    v: 1,
    // 幂等键带毫秒时间戳与序号：同一天多段增量也不会撞键；入队后不再变化，重试沿用
    id: day.key + ':' + at + ':' + seq + ':' + (packSeq++),
    at,
    trig: trigger,
    app: String(ctx.appVersion || ''),
    did: (identity && identity.did) || '',
    uid: (identity && identity.uid) || null,
    day: { d: day.key, ...delta },
    intensity: {
      a7: sumRecent(days, 'answered'),
      w7: sumRecent(days, 'wrong'),
      s7: sumRecent(days, 'activeSec')
    },
    prog: {
      cards: countAtlasCollected(levelProgress),
      ach: Array.isArray(store.achievements) ? store.achievements.length : 0,
      streak: Number(store.streakDays || userStore.streakDays) || 0
    },
    repeat: {
      wrong: wrongs.length,
      repeat: wrongs.filter((q) => Number(q && q.wrongCount) >= 2).length
    },
    genMs: Date.now() - started
  }
  // 只传当日有作答的课；旧包无此字段，服务端按可选处理
  if (lessons.length) pack.lessons = lessons
  return pack
}

/**
 * 按自然日分片生成增量包：跨 0 点后仍能把前一自然日的尾巴补发出去。
 * 每个分片独立游标，最近 CURSOR_KEEP_DAYS 天保留；无增量的日期不生成空包。
 */
function buildPacks(trigger, identity) {
  const started = Date.now()
  const today = todayDay()
  const byKey = new Map()
  getMetricsDays().forEach((day) => {
    if (day && day.key && day.key <= today.key) byKey.set(day.key, day)
  })
  byKey.set(today.key, today)
  const keys = Array.from(byKey.keys()).sort().slice(-CURSOR_KEEP_DAYS)
  const cursor = readCursor()
  const nextDays = { ...cursor.days }
  if (cursor.legacyDay) {
    // 旧版单日游标升级：更早日期按当前值落一份基线，首轮不重发历史增量
    keys.forEach((key) => {
      if (key === cursor.legacyDay || key === today.key || nextDays[key]) return
      const day = byKey.get(key)
      nextDays[key] = {
        v: Number(day.visits) || 0,
        a: Number(day.answered) || 0,
        w: Number(day.wrong) || 0,
        s: Number(day.activeSec) || 0
      }
    })
  }
  const packs = []

  keys.forEach((key) => {
    const day = byKey.get(key)
    const base = nextDays[key] || { v: 0, a: 0, w: 0, s: 0 }
    const delta = {
      v: Math.max(0, (Number(day.visits) || 0) - (Number(base.v) || 0)),
      a: Math.max(0, (Number(day.answered) || 0) - (Number(base.a) || 0)),
      w: Math.max(0, (Number(day.wrong) || 0) - (Number(base.w) || 0)),
      s: Math.max(0, (Number(day.activeSec) || 0) - (Number(base.s) || 0))
    }
    nextDays[key] = {
      v: Number(day.visits) || 0,
      a: Number(day.answered) || 0,
      w: Number(day.wrong) || 0,
      s: Number(day.activeSec) || 0
    }
    if (!delta.v && !delta.a && !delta.w && !delta.s) return
    packs.push(buildPackForDay(trigger, identity, day, delta, started, packs.length))
  })

  // 游标不在这里落盘：必须等调用方确认队列写成功后再推进，否则写失败就丢当日增量
  return { packs, nextCursor: { days: pruneCursorDays(nextDays, today.key) } }
}

// 入队：同 id 直接跳过（客户端容忍重复）；超上限丢最旧并计丢弃
function enqueue(pack, state) {
  if (!pack) return state
  if (state.items.some((item) => item && item.id === pack.id)) return state
  state.items.push(pack)
  while (state.items.length > UPLOAD_RULES.maxQueue) {
    state.items.shift()
    state.dropped += 1
  }
  return state
}

// 失败退避：token 被拒 24 小时；通道未就绪 1 小时；其余按正常周期
const RETRY_KEY = 'ste_upload_retry_v1'
const RETRY_COOLDOWN = { token: 24 * 60 * 60 * 1000, notReady: 60 * 60 * 1000 }

function readRetry() {
  try {
    const raw = storage.getItem(RETRY_KEY)
    if (!raw) return {}
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw
    return data && typeof data === 'object' ? data : {}
  } catch (e) {
    return {}
  }
}

function tokenFingerprint(token) {
  const text = String(token || '')
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function setRetry(kind, code) {
  try {
    storage.setItem(RETRY_KEY, {
      kind,
      code: String(code || ''),
      until: Date.now() + RETRY_COOLDOWN[kind],
      at: Date.now(),
      tf: tokenFingerprint(getCollectToken())
    })
  } catch (e) {
    /* 忽略 */
  }
}

function clearRetry() {
  try {
    storage.removeItem(RETRY_KEY)
  } catch (e) {
    /* 忽略 */
  }
}

export function getUploadRetryState() {
  return readRetry()
}

// 退避中且 token 未变才拦截；token 变了立即清退避，允许马上重试一次
function cooldownBlocks() {
  const retry = readRetry()
  if (!retry.until || Date.now() >= retry.until) return false
  const fingerprint = tokenFingerprint(getCollectToken())
  if (retry.tf && retry.tf !== fingerprint) {
    clearRetry()
    return false
  }
  return true
}

function classifyError(error) {
  const raw = String((error && error.code) || '') + ' ' + String((error && error.message) || '')
  if (raw.indexOf('28000') >= 0) return 'token'
  if (raw.indexOf('PGRST202') >= 0 || raw.indexOf('PGRST205') >= 0) return 'notReady'
  return 'normal'
}

// 同源 SDK 调 RPC 写入：只写不读；无 error 且返回 id 与包一致才算成功
async function writePack(pack) {
  const token = getCollectToken()
  if (!token) return { ok: false, kind: 'normal', code: 'empty-token' }
  let timer = null
  try {
    const request = cloud.database.rpc('collect_upsert', {
      p_id: pack.id,
      p_at: pack.at,
      p_trig: pack.trig,
      p_app: pack.app,
      p_did: pack.did,
      p_uid: pack.uid,
      p_payload: pack,
      p_token: token
    })
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve({ timeout: true }), UPLOAD_RULES.timeoutMs)
    })
    const result = await Promise.race([request, timeout])
    if (timer) clearTimeout(timer)
    if (!result || typeof result !== 'object' || result.timeout) return { ok: false, kind: 'normal', code: 'timeout' }
    if (result.error) return { ok: false, kind: classifyError(result.error), code: result.error.code || '' }
    // 约定函数返回 text id；数组或字符串形态都接受，其余判失败
    const data = result.data
    if (typeof data === 'string') return data === pack.id ? { ok: true } : { ok: false, kind: 'normal', code: 'bad-shape' }
    if (Array.isArray(data) && data.length === 1 && String(data[0]) === String(pack.id)) return { ok: true }
    return { ok: false, kind: 'normal', code: 'bad-shape' }
  } catch (e) {
    return { ok: false, kind: 'normal', code: 'exception' }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

// 外部可调：空 token 时返回配置缺失，而不是函数不存在
export function probeUploadChannel() {
  const token = getCollectToken()
  return {
    ok: !!token,
    reason: token ? 'ready' : 'config-missing',
    table: getCollectTable(),
    rpc: 'collect_upsert',
    retry: readRetry()
  }
}

// 按入队顺序补发；任一条失败即停，留待下次触发
export async function flushUploadQueue() {
  if (!isReportEnabled() || !getCollectToken() || sending) return { sent: 0 }
  if (cooldownBlocks()) return { sent: 0 }
  sending = true
  let sent = 0
  try {
    while (true) {
      const state = readState()
      const head = state.items[0]
      if (!head) break
      const outcome = await writePack(head)
      if (!outcome || !outcome.ok) {
        if (outcome && outcome.kind === 'token') setRetry('token', outcome.code)
        else if (outcome && outcome.kind === 'notReady') setRetry('notReady', outcome.code)
        break
      }
      clearRetry()
      const latest = readState()
      latest.items = latest.items.filter((item) => !item || item.id !== head.id)
      latest.lastAt = Date.now()
      writeState(latest)
      sent += 1
    }
  } finally {
    sending = false
  }
  return { sent }
}

// 关闭上报：清空队列与游标（本地统计数据不删）
export function clearUploadQueue() {
  try {
    writeState({ items: [], dropped: 0, lastAt: 0, lastGenMs: 0 })
    storage.removeItem(CURSOR_KEY)
    // 复用缓冲一并清掉：关闭上报/换号后不能把上一账号的包继续带进队列
    clearUnsaved()
  } catch (e) {
    /* 清空失败留待下次启动再清 */
  }
}

/**
 * 一次触发：先落增量包，再尝试补发。失败静默，不弹提示、不阻塞。
 * @param {'tick'|'hide'|'open'} trigger
 */
export async function triggerUpload(trigger) {
  if (!AUTO_UPLOAD_ENABLED) return
  if (!isReportEnabled()) return
  const now = Date.now()
  if (now - lastTriggerAt < UPLOAD_RULES.dedupeWindowMs) return
  lastTriggerAt = now
  const state = readState()
  const identity = await resolveIdentity()
  const account = (identity && (identity.uid || identity.did)) || ''
  // 上一轮队列没写成功：沿用同一批包（含同一批 id 与 nextCursor），
  // 否则重新组包会换新 id，同一段增量会被服务端当成新包重复计数。
  // 优先读落盘缓冲（重启后仍有效），且只认当前账号那批；
  // 内存缓冲也只在账号一致时复用，换号后重新组包
  const memoryBuilt = unsavedAccount && unsavedAccount === account ? unsavedBuilt : null
  const built = readUnsaved(account) || memoryBuilt || buildPacks(trigger, identity)
  const packs = built.packs
  let next = state
  packs.forEach((pack) => { next = enqueue(pack, next) })
  next.lastGenMs = packs.length ? packs[packs.length - 1].genMs : 0
  // 先写队列、确认写成功，再推进游标：反过来的话写失败/被杀会让当日增量永久丢
  const queued = writeState(next)
  if (!queued) {
    unsavedBuilt = built
    unsavedAccount = account
    writeUnsaved(account, built)
    return
  }
  unsavedBuilt = null
  clearUnsaved()
  writeCursor(built.nextCursor)
  await flushUploadQueue()
}

export function startUploadTimer() {
  if (!AUTO_UPLOAD_ENABLED) return
  if (timer || UPLOAD_RULES.tickMs <= 0 || !isReportEnabled()) return
  timer = setInterval(() => {
    triggerUpload('tick')
  }, UPLOAD_RULES.tickMs)
}

export function stopUploadTimer() {
  if (!timer) return
  clearInterval(timer)
  timer = null
}

export function initUploadQueue(options) {
  ctx = {
    store: (options && options.store) || null,
    userStore: (options && options.userStore) || null,
    appVersion: (options && options.appVersion) || ''
  }
  // 便于线上静态/运行时核查发送通道是否存在
  try {
    if (typeof window !== 'undefined') window.__steUploadProbe = probeUploadChannel
  } catch (e) {
    /* 忽略 */
  }
  if (!AUTO_UPLOAD_ENABLED) return
  if (attached || typeof document === 'undefined') return
  attached = true
  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      startUploadTimer()
    } else {
      stopUploadTimer()
      triggerUpload('hide')
    }
  }
  document.addEventListener('visibilitychange', onVisibility)
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => {
      stopUploadTimer()
      triggerUpload('hide')
    })
  }
}

export function onAppForeground() {
  if (!AUTO_UPLOAD_ENABLED) return
  startUploadTimer()
  triggerUpload('open')
}

export function onAppBackground() {
  if (!AUTO_UPLOAD_ENABLED) return
  stopUploadTimer()
  triggerUpload('hide')
}

// 开关落库并立即生效：关闭时停表、清空队列；开启时启动定时并补发一次
export function applyReportSwitch(enabled) {
  setReportEnabled(enabled)
  if (!enabled) {
    stopUploadTimer()
    clearUploadQueue()
    return
  }
  startUploadTimer()
  triggerUpload('open')
}

// 验收与本地排查用：只读队列表
export function readUploadState() {
  return readState()
}
