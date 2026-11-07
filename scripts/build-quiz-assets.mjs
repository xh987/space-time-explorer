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
const MAP_PATH = join(ROOT, 'src', 'packageQuiz', 'quizKit', 'quiz-book-map.json')

const bookMap = JSON.parse(readFileSync(MAP_PATH, 'utf8'))

if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })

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
    if (!q || !Array.isArray(q.tags)) continue
    for (const tag of q.tags) {
      if (typeof tag !== 'string' || !/^第\d+[课节]$/.test(tag)) continue
      counts[tag] = (counts[tag] || 0) + 1
    }
  }
  const indexText = JSON.stringify({ counts })
  const indexHash = createHash('sha256').update(indexText).digest('hex').slice(0, 10)
  const indexName = `${base}.${indexHash}.index.json`
  writeFileSync(join(OUT_DIR, indexName), indexText)

  books[item.id] = {
    f: fileName, h: hash, b: buf.length, gz: gz.length, br: br.length,
    i: indexName, ib: Buffer.byteLength(indexText)
  }
  totalRaw += buf.length
  totalGz += gz.length
  totalBr += br.length
  rows.push([item.subject, item.volume, raw.length, buf.length, gz.length, br.length, hash])
}

writeFileSync(
  join(OUT_DIR, 'manifest.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), books }, null, 2),
  'utf8'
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
