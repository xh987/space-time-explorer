/**
 * 周报快照：只读生成、不写 answerHistory、不改判定层输出。
 * 内容仅含数字、时间戳、题号/课键与枚举值，不含任何题干、选项、笔记或姓名。
 * 目标：gzip ≤ 8 KB；生成后复制到剪贴板，并在本地保留最近一份。
 */
import { storage } from './cloudbase'
import { getMetricsDays } from './metrics'
import { getRecentEvents } from './eventLog'
import { countAtlasCollected } from './knowledgeAtlas'
import { parseLevelId } from './levelUtils'
import { getChapterVolume } from './learnedScope'
import { parseQuestionLesson } from './masteryHeat'
import { LAST_VOLUME_KEY } from './volumeTitle'
import { resolveIdentity } from './identity'

export const SNAPSHOT_KEY = 'ste_weekly_snapshot_v1'
export const SNAPSHOT_DAY_LIMIT = 60
export const SNAPSHOT_LESSON_LIMIT = 30

function readCurrentVolume() {
  try {
    const raw = uni.getStorageSync(LAST_VOLUME_KEY)
    if (!raw) return ''
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (typeof data === 'string') return data
    return data && (data.volume || data.key || '') || ''
  } catch (e) {
    return ''
  }
}

function buildProgress(levelProgress) {
  const map = {}
  const source = levelProgress && typeof levelProgress === 'object' ? levelProgress : {}
  Object.keys(source).forEach((levelId) => {
    const parsed = parseLevelId(levelId)
    if (!parsed) return
    const volume = getChapterVolume(parsed.subjectId, parsed.chapter) || ''
    if (!volume) return
    const key = parsed.subjectId + ':' + volume
    if (!map[key]) map[key] = { v: key, c: 0, s: 0 }
    const p = source[levelId] || {}
    if (p.completed) map[key].c += 1
    map[key].s += Number(p.stars) || 0
  })
  return Object.keys(map)
    .sort()
    .map((k) => map[k])
    .filter((item) => item.c > 0 || item.s > 0)
}

function buildWrongByLesson(store) {
  const wrongs = Array.isArray(store && store.wrongQuestions) ? store.wrongQuestions : []
  const stats = (store && store.questionStats) || {}
  const map = {}
  wrongs.forEach((q) => {
    if (!q || !q.id) return
    const st = stats[q.id]
    const lesson = (st && st.lesson) || parseQuestionLesson(q.id, q.tags, q.lesson)
    if (!lesson) return
    map[lesson] = (map[lesson] || 0) + Math.max(1, Number(q.wrongCount) || 1)
  })
  return Object.keys(map)
    .map((lesson) => ({ l: lesson, n: map[lesson] }))
    .sort((a, b) => b.n - a.n)
    .slice(0, SNAPSHOT_LESSON_LIMIT)
}

function buildDays() {
  return getMetricsDays()
    .slice(-SNAPSHOT_DAY_LIMIT)
    .map((day) => {
      const answered = Number(day.answered) || 0
      return {
        d: day.key,
        v: Number(day.visits) || 0,
        f: Number(day.firstAt) || 0,
        l: Number(day.lastAt) || 0,
        s: Number(day.activeSec) || 0,
        a: answered,
        w: Number(day.wrong) || 0,
        st: answered > 0 ? 1 : 0,
        dv: day.d ? 1 : 0
      }
    })
}

export function buildWeeklySnapshot({ store, userStore, appVersion, theme }) {
  const missing = []
  const days = buildDays()
  if (!days.length) missing.push('days')

  const wrongs = Array.isArray(store && store.wrongQuestions) ? store.wrongQuestions : []
  const repeatTotal = wrongs.filter((q) => Number(q && q.wrongCount) >= 2).length

  const progress = buildProgress(store && store.levelProgress)
  if (!progress.length) missing.push('progress')
  const wrongByLesson = buildWrongByLesson(store)
  if (!wrongByLesson.length) missing.push('wrongByLesson')
  const events = getRecentEvents()
  if (!events.length) missing.push('events')

  let pwa = 0
  try {
    if (typeof window !== 'undefined') {
      pwa = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone ? 1 : 0
    }
  } catch (e) {
    pwa = 0
  }

  return {
    v: 1,
    at: Date.now(),
    env: { app: String(appVersion || ''), pwa, theme: String(theme || 'system') },
    days,
    repeat: { wrong: wrongs.length, repeat: repeatTotal },
    progress: {
      volumes: progress,
      cards: countAtlasCollected(store && store.levelProgress),
      achievements: Array.isArray(store && store.achievements) ? store.achievements.length : 0,
      streak: Number((store && store.streakDays) || (userStore && userStore.streakDays)) || 0,
      currentVolume: readCurrentVolume()
    },
    wrongByLesson,
    events: events.map((e) => ({ t: Number(e.t) || 0, p: String(e.p || ''), a: String(e.a || '') })),
    meta: {
      derivedDays: days.filter((day) => day.dv).length,
      missing
    }
  }
}

async function gzipBytes(text) {
  try {
    if (typeof CompressionStream !== 'function') return null
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
    const buf = await new Response(stream).arrayBuffer()
    return buf.byteLength
  } catch (e) {
    return null
  }
}

function utf8Bytes(text) {
  try {
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(text).length
    return text.length
  } catch (e) {
    return text.length
  }
}

/**
 * 生成 + 复制 + 本地留档。返回 { json, bytes, gzipBytes, tookMs }。
 * 旧存档字段缺失时按空值降级，不抛错。
 */
export async function generateWeeklySnapshot(options) {
  const started = Date.now()
  let snapshot
  try {
    snapshot = buildWeeklySnapshot(options)
  } catch (e) {
    snapshot = {
      v: 1,
      at: Date.now(),
      env: { app: String(options && options.appVersion || ''), pwa: 0, theme: 'system' },
      days: [],
      repeat: { wrong: 0, repeat: 0 },
      progress: { volumes: [], cards: 0, achievements: 0, streak: 0, currentVolume: '' },
      wrongByLesson: [],
      events: [],
      meta: { derivedDays: 0, missing: ['build'] }
    }
  }
  try {
    snapshot.identity = await resolveIdentity()
  } catch (e) {
    snapshot.identity = { did: '', uid: null }
  }
  const json = JSON.stringify(snapshot)
  const bytes = utf8Bytes(json)
  const gz = await gzipBytes(json)
  const tookMs = Date.now() - started
  const record = {
    at: snapshot.at,
    bytes,
    gzipBytes: gz,
    tookMs,
    json
  }
  try {
    storage.setItem(SNAPSHOT_KEY, JSON.stringify(record))
  } catch (e) {
    /* 本地留档失败不影响复制 */
  }
  return { json, bytes, gzipBytes: gz, tookMs }
}

export function readLastSnapshotMeta() {
  try {
    const raw = storage.getItem(SNAPSHOT_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data || !data.at) return null
    return { at: data.at, bytes: Number(data.bytes) || 0, gzipBytes: data.gzipBytes, tookMs: Number(data.tookMs) || 0 }
  } catch (e) {
    return null
  }
}

export function readLastSnapshotJson() {
  try {
    const raw = storage.getItem(SNAPSHOT_KEY)
    if (!raw) return ''
    const data = JSON.parse(raw)
    return data && typeof data.json === 'string' ? data.json : ''
  } catch (e) {
    return ''
  }
}
