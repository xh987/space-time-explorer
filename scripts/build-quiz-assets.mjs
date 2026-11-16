#!/usr/bin/env node
/**
 * build-quiz-assets.mjs — 把题库按册切成独立 JSON 资源
 *
 * 输出：src/static/quiz/<id>.<hash>.json（以及 .gz / .br）
 *       src/static/quiz/manifest.json
 *
 * 内容哈希进文件名：改一册只会换这一册的文件名，其余册的 URL 不变，
 * 浏览器与 SW 缓存可继续命中，不需要整包重下。
 *
 * 由 package.json 的 dev:h5 / build:h5 在构建前调用。
 */
import { createHash } from 'node:crypto'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = join(ROOT, 'src', 'data')
const OUT_DIR = join(ROOT, 'src', 'static', 'quiz')
const SEARCH_DIR = join(ROOT, 'src', 'static', 'search')
const CARDS_DIR = join(ROOT, 'src', 'static', 'cards')
const GRAPH_DIR = join(ROOT, 'src', 'static', 'graph')
const MAP_PATH = join(ROOT, 'src', 'packageQuiz', 'quizKit', 'quiz-book-map.json')

const bookMap = JSON.parse(readFileSync(MAP_PATH, 'utf8'))

if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })
if (!existsSync(SEARCH_DIR)) mkdirSync(SEARCH_DIR, { recursive: true })
if (!existsSync(GRAPH_DIR)) mkdirSync(GRAPH_DIR, { recursive: true })

// 先清掉上一版按册产物，避免「同 id 多份不同哈希」无限堆积
for (const name of readdirSync(OUT_DIR)) {
  if (/\.(json|gz|br)$/.test(name) && name !== 'manifest.json') {
    unlinkSync(join(OUT_DIR, name))
  }
}

const books = {}
const rows = []
let totalRaw = 0
let totalGz = 0
let totalBr = 0

// 知识点检索轻索引：只放可搜字段（题 id 后缀、标签、12 字题干摘要），
// 选项与解析仍留在分册文件里，点开单题时再按册取。
const kpLabels = new Map() // 原子标签 -> 标签 id
const kpBlocks = new Map() // 题号前缀（如 ls-7a）-> { subject, volume, records }
let kpMs = 0
const kpChapterFallback = 0

function splitKpTags(tags) {
  const out = []
  if (!Array.isArray(tags)) return out
  for (const tag of tags) {
    if (typeof tag !== 'string') continue
    // 兼容带册前缀的学科 tag（如化学「八上第17节」），避免章节被拆成伪知识点
    if (/^(?:[^\d第]*)?第\d+[课节]$/.test(tag)) continue
    for (const part of tag.split('|')) {
      const name = part.trim()
      if (name) out.push(name)
    }
  }
  return out
}

for (const item of bookMap) {
  const src = join(DATA_DIR, item.source)
  if (!existsSync(src)) throw new Error(`缺少题库源文件：${src}`)

  const raw = JSON.parse(readFileSync(src, 'utf8'))
  const text = JSON.stringify(raw)
  const hash = createHash('sha256').update(text).digest('hex').slice(0, 10)
  const base = item.source.replace(/\.json$/, '')
  const fileName = `${base}.${hash}.json`
  const filePath = join(OUT_DIR, fileName)

  const buf = Buffer.from(text, 'utf8')
  const gz = gzipSync(buf, { level: 9 })
  const br = brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } })
  writeFileSync(filePath, buf)
  writeFileSync(filePath + '.gz', gz)
  writeFileSync(filePath + '.br', br)

  // 轻量索引：只存课号标签的题数（选册页算关卡数只需这一项），几百字节，
  // 避免为了显示进度把整册题库下载下来
  const counts = {}
  for (const q of raw) {
    if (!q) continue
    let matched = false
    if (Array.isArray(q.tags)) {
      for (const tag of q.tags) {
        // 兼容带册前缀的学科 tag（如化学「八上第17节」）；与 questionLoader 的册索引口径保持一致
        if (typeof tag !== 'string' || !/^(?:[^\d第]*)?第\d+[课节]$/.test(tag)) continue
        counts[tag] = (counts[tag] || 0) + 1
        matched = true
      }
    }
    // 无标准标签时按显式 lesson 字段归课（如化学八上 17–20）
    if (!matched) {
      const n = Number(q.lesson)
      if (Number.isInteger(n) && n > 0) counts[`第${n}课`] = (counts[`第${n}课`] || 0) + 1
    }
  }
  const indexText = JSON.stringify({ counts })
  const indexHash = createHash('sha256').update(indexText).digest('hex').slice(0, 10)
  const indexName = `${base}.${indexHash}.index.json`
  writeFileSync(join(OUT_DIR, indexName), indexText)

  // 检索索引：按题号前缀分块，副标题取题干前 12 字（去空白）
  const t0 = process.hrtime.bigint()
  for (const q of raw) {
    if (!q || typeof q.id !== 'string') continue
    const parts = q.id.split('-')
    const prefix = parts.length > 2 ? `${parts[0]}-${parts[1]}` : ''
    if (!prefix) continue
    const suffix = q.id.slice(prefix.length + 1)
    const first = suffix.split('-')[0]
    const record = [
      suffix,
      splitKpTags(q.tags).map((label) => {
        if (!kpLabels.has(label)) kpLabels.set(label, kpLabels.size)
        return kpLabels.get(label)
      }),
      String(q.content || '').replace(/\s+/g, '').slice(0, 12)
    ]
    // 课号口径与 parseQuestionLesson 一致：explicit lesson 优先，其次题号第三段，
    // 最后用「第N课/第N节」标签兜底，保证聚合到正确的课。
    let chapter = Number(q.lesson)
    if (!Number.isInteger(chapter) || chapter <= 0) {
      chapter = /^\d+$/.test(first) ? Number(first) : 0
    }
    if (!chapter) {
      // 与上面按 tag 计题的规则对齐：允许「八上第17节」这类带册前缀的写法。
      // 之前只认裸「第N课/节」，化学八上 3 道 sup 题（无 lesson、题号第三段是 sup）
      // 因此落入 kpChapterFallback=0，知识点与按课聚合都被跳过。
      const tag = (q.tags || []).find((t) => typeof t === 'string' && /^(?:[^\d第]*)?第\d+[课节]$/.test(t))
      chapter = tag ? Number(tag.replace(/\D/g, '')) : kpChapterFallback
    }
    record.push(chapter)
    if (!kpBlocks.has(prefix)) {
      kpBlocks.set(prefix, { subject: item.subject, volume: item.volume, records: [] })
    }
    kpBlocks.get(prefix).records.push(record)
  }
  kpMs += Number(process.hrtime.bigint() - t0) / 1e6

  books[item.id] = {
    f: fileName, h: hash, b: buf.length, gz: gz.length, br: br.length,
    i: indexName, ib: Buffer.byteLength(indexText)
  }
  totalRaw += buf.length
  totalGz += gz.length
  totalBr += br.length
  rows.push([item.subject, item.volume, raw.length, buf.length, gz.length, br.length, hash])
}

// 清单版本：由各册内容哈希派生（FNV-1a 32），改一册即换版本；
// quizAssetLoader 对历史静态清单用同一算法回退，保证版本比对与「题库版本」不空
function versionOfBooks(map) {
  const text = Object.keys(map).sort().map((id) => `${id}:${map[id] && map[id].h}`).join('|')
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return 'v' + h.toString(16).padStart(8, '0')
}

writeFileSync(
  join(OUT_DIR, 'manifest.json'),
  JSON.stringify({ version: versionOfBooks(books), generatedAt: new Date().toISOString(), books }, null, 2),
  'utf8'
)

// 知识点检索索引：标签字典 + 题号前缀分块；进搜索页才取，不进首屏
const kpVolumes = {}
const kpV = []
let kpQuestions = 0
for (const [prefix, block] of kpBlocks) {
  kpVolumes[prefix] = block.volume
  kpV.push([prefix, block.subject, block.records])
  kpQuestions += block.records.length
}
const kpText = JSON.stringify({ l: [...kpLabels.keys()], b: kpVolumes, v: kpV })
const kpBuf = Buffer.from(kpText, 'utf8')
const kpGz = gzipSync(kpBuf, { level: 9 })
const kpBr = brotliCompressSync(kpBuf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } })
writeFileSync(join(SEARCH_DIR, 'kp-index.json'), kpBuf)
// 预压缩产物随源文件一起落盘：宿主开启 gzip_static/brotli_static 时直接下发，
// 否则检索页会按明文 894 KB 传输（比 br 大约 4.3 倍）。
writeFileSync(join(SEARCH_DIR, 'kp-index.json.gz'), kpGz)
writeFileSync(join(SEARCH_DIR, 'kp-index.json.br'), kpBr)
console.log(
  `[quiz-assets] 检索索引 kp-index.json：${kpQuestions} 题 / ${kpLabels.size} 标签 / ${kpV.length} 块，` +
  `raw ${kpBuf.length} B / gzip ${kpGz.length} B / br ${kpBr.length} B，生成耗时 ${kpMs.toFixed(1)} ms`
)

// 关联索引：只存课卡的标签与相关课，供「关联课」页懒加载。
// 标签只在字典里出现一次，卡记录只存下标；课名/册名由页面从卡池取，不重复存。
const graphTags = new Map()
const graphNodes = []
if (existsSync(CARDS_DIR)) {
  const entries = []
  for (const name of readdirSync(CARDS_DIR)) {
    if (!name.endsWith('.json')) continue
    let data = null
    try {
      data = JSON.parse(readFileSync(join(CARDS_DIR, name), 'utf8'))
    } catch (e) {
      continue
    }
    const subject = typeof data.subject === 'string' ? data.subject : ''
    const collect = (volumeKey, book) => {
      const cards = book && book.cards && typeof book.cards === 'object' ? book.cards : {}
      for (const key of Object.keys(cards)) {
        const id = key.indexOf(':') !== -1 ? key : subject && volumeKey ? `${subject}:${volumeKey}:${key}` : ''
        if (!id) continue
        const card = cards[key] || {}
        entries.push([
          id,
          (Array.isArray(card.tags) ? card.tags : []).filter((t) => typeof t === 'string' && t.trim()),
          (Array.isArray(card.related) ? card.related : []).filter((t) => typeof t === 'string' && t.trim())
        ])
      }
    }
    if (data.volumes && typeof data.volumes === 'object') {
      for (const volumeKey of Object.keys(data.volumes)) collect(volumeKey, data.volumes[volumeKey])
    } else if (data.cards) {
      collect(typeof data.volume === 'string' ? data.volume : '', data)
    }
  }
  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  for (const [id, tags, related] of entries) {
    const tagIds = tags.map((tag) => {
      if (!graphTags.has(tag)) graphTags.set(tag, graphTags.size)
      return graphTags.get(tag)
    })
    graphNodes.push([id, tagIds, related])
  }
}
const graphText = JSON.stringify({ t: [...graphTags.keys()], n: graphNodes })
const graphBuf = Buffer.from(graphText, 'utf8')
const graphGz = gzipSync(graphBuf, { level: 9 })
const graphBr = brotliCompressSync(graphBuf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } })
writeFileSync(join(GRAPH_DIR, 'atlas-graph.json'), graphBuf)
writeFileSync(join(GRAPH_DIR, 'atlas-graph.json.gz'), graphGz)
writeFileSync(join(GRAPH_DIR, 'atlas-graph.json.br'), graphBr)
console.log(
  `[quiz-assets] 关联索引 atlas-graph.json：${graphNodes.length} 卡 / ${graphTags.size} 标签，` +
  `raw ${graphBuf.length} B / gzip ${graphGz.length} B / br ${graphBr.length} B`
)

rows.sort((a, b) => b[3] - a[3])
console.log('[quiz-assets] 学科       册别       题数      raw        gzip       br         hash')
for (const r of rows) {
  console.log(
    `[quiz-assets] ${r[0].padEnd(9)} ${r[1].padEnd(10)} ${String(r[2]).padStart(5)}  ` +
    `${String(r[3]).padStart(8)}  ${String(r[4]).padStart(9)}  ${String(r[5]).padStart(8)}  ${r[6]}`
  )
}
console.log(`[quiz-assets] 合计 ${rows.length} 册：raw ${totalRaw} B / gzip ${totalGz} B / br ${totalBr} B`)
console.log(`[quiz-assets] 输出目录：${OUT_DIR}`)
