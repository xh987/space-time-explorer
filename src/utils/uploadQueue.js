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
import { COLLECT_TABLE, COLLECT_TOKEN, UPLOAD_RULES, isReportEnabled, setReportEnabled } from './collectionConfig'

export { UPLOAD_RULES }

export const QUEUE_KEY = 'ste_upload_queue_v1'
const CURSOR_KEY = 'ste_upload_cursor_v1'

let ctx = { store: null, userStore: null, appVersion: '' }
let timer = null
let sending = false
let attached = false
let lastTriggerAt = 0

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
  } catch (e) {
    /* 队列写失败不影响主流程 */
  }
}

function readCursor() {
  try {
    const raw = storage.getItem(CURSOR_KEY)
    return raw ? JSON.parse(raw) : null
  } catch (e) {
    return null
  }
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

// 当日计数增量 + 强度快照；无增量时不生成空包
function buildPack(trigger, identity) {
  const started = Date.now()
  const day = todayDay()
  const cursor = readCursor()
  const base = cursor && cursor.d === day.key ? cursor : { d: day.key, v: 0, a: 0, w: 0, s: 0 }
  const delta = {
    v: Math.max(0, (Number(day.visits) || 0) - base.v),
    a: Math.max(0, (Number(day.answered) || 0) - base.a),
    w: Math.max(0, (Number(day.wrong) || 0) - base.w),
    s: Math.max(0, (Number(day.activeSec) || 0) - base.s)
  }
  writeCursor({
    d: day.key,
    v: Number(day.visits) || 0,
    a: Number(day.answered) || 0,
    w: Number(day.wrong) || 0,
    s: Number(day.activeSec) || 0
  })
  if (!delta.v && !delta.a && !delta.w && !delta.s) return null

  const store = ctx.store || {}
  const userStore = ctx.userStore || {}
  const days = getMetricsDays()
  const wrongs = Array.isArray(store.wrongQuestions) ? store.wrongQuestions : []
  const levelProgress = store.levelProgress || {}
  const at = Date.now()
  return {
    v: 1,
    // 幂等键带毫秒时间戳：同一天两段相同增量也不会撞键；入队后不再变化，重试沿用
    id: day.key + ':' + at,
    at,
    trig: trigger,
    app: String(ctx.appVersion || ''),
    did: (identity && identity.did) || '',
    uid: (identity && identity.uid) || null,
    token: COLLECT_TOKEN,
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

// 同源 SDK 写入：只写不读；error 为空且响应形态符合预期即成功
async function writePack(pack) {
  if (!COLLECT_TOKEN) return false
  let timer = null
  try {
    const request = cloud.database
      .from(COLLECT_TABLE)
      .upsert(
        {
          id: pack.id,
          at: pack.at,
          trig: pack.trig,
          app: pack.app,
          did: pack.did,
          uid: pack.uid,
          payload: pack,
          received_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      )
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve({ timeout: true }), UPLOAD_RULES.timeoutMs)
    })
    const result = await Promise.race([request, timeout])
    if (timer) clearTimeout(timer)
    if (!result || typeof result !== 'object' || result.timeout) return false
    if (result.error) return false
    // 不要求读权限：data 正常为 null；非 null 时只接受数组，字符串/HTML 一律判失败
    const data = result.data
    if (data !== null && data !== undefined && !Array.isArray(data)) return false
    return true
  } catch (e) {
    return false
  } finally {
    if (timer) clearTimeout(timer)
  }
}

// 按入队顺序补发；任一条失败即停，留待下次触发
export async function flushUploadQueue() {
  if (!isReportEnabled() || !COLLECT_TOKEN || sending) return { sent: 0 }
  sending = true
  let sent = 0
  try {
    while (true) {
      const state = readState()
      const head = state.items[0]
      if (!head) break
      const ok = await writePack(head)
      if (!ok) break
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
  } catch (e) {
    /* 清空失败留待下次启动再清 */
  }
}

/**
 * 一次触发：先落增量包，再尝试补发。失败静默，不弹提示、不阻塞。
 * @param {'tick'|'hide'|'open'} trigger
 */
export async function triggerUpload(trigger) {
  if (!isReportEnabled()) return
  const now = Date.now()
  if (now - lastTriggerAt < UPLOAD_RULES.dedupeWindowMs) return
  lastTriggerAt = now
  const state = readState()
  const identity = await resolveIdentity()
  const pack = buildPack(trigger, identity)
  const next = enqueue(pack, state)
  next.lastGenMs = pack ? pack.genMs : 0
  writeState(next)
  await flushUploadQueue()
}

export function startUploadTimer() {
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
  startUploadTimer()
  triggerUpload('open')
}

export function onAppBackground() {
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
