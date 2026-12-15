#!/usr/bin/env node
/**
 * publish-content.mjs — 一键发布内容更新
 *
 * 流程：
 *   1. 重建题库分片（调用 scripts/build-quiz-assets.mjs，可用 --no-build 跳过）
 *   2. 对比 src/static 中可热更新的内容与上一次发布基线（.local/content-baseline/）
 *   3. 把变更文件按站点 static/ 结构打成内容包 zip
 *   4. 计算 zip / APK 的 sha256 与大小，写回 updates/version.json（contentVersion 按当天日期顺延）
 *   5. 更新基线快照，供下次对比
 *
 * 配图热更：
 *   原生插件只能按 UTF-8 读文本，图片不能以二进制入包。这里把「自当前 APK 构建后
 *   改过的图」转成 base64 data URI 收进 config/image-overrides.json，随内容包下发；
 *   累积状态存 .local/image-overrides/state.json，APK 版本变化时自动清空。
 *   该清单在内容包里是「全量快照」：只要还有覆盖图，每次发布的包都会带上完整清单。
 *
 * 用法：
 *   npm run publish:content
 *   npm run publish:content -- --notes "修正历史 7 上 12 道题"
 *   npm run publish:content -- --dry-run
 *   npm run publish:content -- --apk ../dist/app-release.apk
 *
 * 参数：
 *   --dry-run      只打印会打包哪些文件，不写 zip / version.json / 基线
 *   --apk <path>   顺带把新 APK 加入 version.json（不改 apkVersion / apkVersionName）
 *   --notes <text> 覆盖 version.json 的 notes
 *   --no-build     跳过题库分片重建（直接使用当前 src/static）
 *   --full         忽略文本基线，全量打包当前所有可热更新文本内容（配图仍只含累积变更）
 *   -h, --help     查看帮助
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkContentPack, formatReport, LIMITS } from './check-content-pack.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const STATIC_DIR = join(ROOT, 'src', 'static')
const DATA_DIR = join(ROOT, 'src', 'data')
const QUIZ_DIR = join(STATIC_DIR, 'quiz')
const BOOK_MAP = join(ROOT, 'src', 'packageQuiz', 'quizKit', 'quiz-book-map.json')
const UPDATES_DIR = join(ROOT, 'updates')
const VERSION_FILE = join(UPDATES_DIR, 'version.json')
const CONTENT_DIR = join(UPDATES_DIR, 'content')
const BASELINE_DIR = join(ROOT, '.local', 'content-baseline')
const BASELINE_FILES_DIR = join(BASELINE_DIR, 'files')
const BASELINE_META = join(BASELINE_DIR, 'meta.json')
const RELEASE_HISTORY_DIR = join(UPDATES_DIR, 'history')
const IMAGE_STATE_DIR = join(ROOT, '.local', 'image-overrides')
const IMAGE_STATE_FILE = join(IMAGE_STATE_DIR, 'state.json')

// 文本内容包内固定对齐站点 static/ 的四个目录：quiz、config、cards、story-intros
// 配图只收通过 getImageUrl 解析的目录：geo-map / media（含 story 子目录）
const IMAGE_DIRS = ['geo-map', 'media', 'partner-art', 'images/history', 'icons']
const IMAGE_EXT_RE = /\.(webp|png|jpe?g|svg)$/i
const OVERRIDE_REL = 'config/image-overrides.json'
const AUDIO_DIR = 'audio'
const AUDIO_EXT_RE = /\.(m4a|mp3|ogg|wav|aac)$/i
const AUDIO_OVERRIDE_REL = 'config/audio-overrides.json'

const opts = {
  dryRun: false,
  apk: null,
  notes: null,
  build: true,
  full: false
}

function fail(message) {
  console.error(`[publish] 失败：${message}`)
  process.exit(1)
}

function printHelp() {
  console.log(`用法：node scripts/publish-content.mjs [options]

  --dry-run      只打印会打包哪些文件，不写任何文件
  --apk <path>   顺带发布新 APK（不改 apkVersion / apkVersionName）
  --notes <text> 更新说明，写入 version.json 的 notes
  --no-build     跳过题库分片重建
  --full         忽略文本基线，全量打包文本内容（配图仍只含累积变更）
  -h, --help     显示帮助`)
}

function parseArgs(argv) {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--dry-run') opts.dryRun = true
    else if (arg === '--full') opts.full = true
    else if (arg === '--no-build') opts.build = false
    else if (arg === '--help' || arg === '-h') {
      printHelp()
      process.exit(0)
    } else if (arg === '--apk' || arg === '--notes') {
      const value = argv[++i]
      if (!value || value.startsWith('--')) fail(`${arg} 缺少参数值`)
      if (arg === '--apk') opts.apk = value
      else opts.notes = value
    } else if (arg.startsWith('--apk=')) {
      opts.apk = arg.slice('--apk='.length) || fail('--apk 需要文件路径')
    } else if (arg.startsWith('--notes=')) {
      opts.notes = arg.slice('--notes='.length)
    } else {
      fail(`未知参数：${arg}（--help 查看用法）`)
    }
  }
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

function sha256File(file) {
  return sha256(readFileSync(file))
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

/**
 * contentVersion 采用「当天日期 + 两位序号」：
 * 2026-12-15 的第一次发布为 2026121501，同一天再发为 2026121502。
 * 若旧值已经大于等于当天日期段（例如系统时间回拨），仍保证严格 +1。
 */
function nextContentVersion(oldVersion) {
  const now = new Date()
  const dateCode = Number(
    `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  )
  const todayBase = dateCode * 100
  return Math.max(oldVersion + 1, todayBase + 1)
}

function readJson(file, label) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (err) {
    fail(`${label} 读取失败：${file}（${err.message}）`)
  }
}

/** 列出所有可热更新的文件（相对 src/static 的 POSIX 路径） */
function collectTrackedFiles() {
  const files = []

  if (existsSync(QUIZ_DIR)) {
    for (const name of readdirSync(QUIZ_DIR)) {
      // 只收明文分片与索引：App 内容包通过 readContentFile 读原文，不需要 .gz/.br
      if (!name.endsWith('.json') || name === 'manifest.json') continue
      files.push(`quiz/${name}`)
    }
  }
  // config 下除发布脚本生成的 image-overrides.json 外全部可热更，新增配置无需改代码
  for (const dir of ['config', 'cards', 'story-intros', 'search']) {
    const abs = join(STATIC_DIR, dir)
    if (!existsSync(abs)) continue
    for (const name of readdirSync(abs)) {
      if (!name.endsWith('.json')) continue
      if (dir === 'config' && name === 'image-overrides.json') continue
      files.push(`${dir}/${name}`)
    }
  }
  return files.sort()
}

/** 递归列出目录下匹配的资源（相对 src/static 的 POSIX 路径） */
function collectFilesRecursive(dir, pattern) {
  const files = []
  const walk = (absDir, relDir) => {
    if (!existsSync(absDir)) return
    for (const name of readdirSync(absDir)) {
      if (name.startsWith('.')) continue
      const abs = join(absDir, name)
      const rel = relDir ? `${relDir}/${name}` : name
      if (statSync(abs).isDirectory()) walk(abs, rel)
      else if (pattern.test(name)) files.push(rel)
    }
  }
  walk(join(STATIC_DIR, dir), dir)
  return files.sort()
}

/** 可配图覆盖的图片（含 CSS mask 图标与伙伴立绘） */
function collectImageFiles() {
  return IMAGE_DIRS.flatMap((dir) => collectFilesRecursive(dir, IMAGE_EXT_RE)).sort()
}

/** 可音效覆盖的音频 */
function collectAudioFiles() {
  return collectFilesRecursive(AUDIO_DIR, AUDIO_EXT_RE)
}

function imageMime(rel) {
  const ext = rel.split('.').pop().toLowerCase()
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg'
  if (ext === 'png') return 'image/png'
  if (ext === 'svg') return 'image/svg+xml'
  return 'image/webp'
}

function audioMime(rel) {
  const ext = rel.split('.').pop().toLowerCase()
  if (ext === 'mp3') return 'audio/mpeg'
  if (ext === 'ogg') return 'audio/ogg'
  if (ext === 'wav') return 'audio/wav'
  if (ext === 'aac') return 'audio/aac'
  return 'audio/mp4'
}

function readImageState() {
  if (!existsSync(IMAGE_STATE_FILE)) return null
  try {
    return JSON.parse(readFileSync(IMAGE_STATE_FILE, 'utf8'))
  } catch (err) {
    console.warn(`[publish] 配图状态无法读取，按首次记录处理：${err.message}`)
    return null
  }
}

/** 题库源文件指纹：用于发现「src/data 改了但没重建分片」 */
function sourceFingerprint() {
  const bookMap = readJson(BOOK_MAP, '题库册映射')
  const hash = createHash('sha256')
  const sources = bookMap.map((item) => item.source).filter(Boolean).sort()
  for (const source of sources) {
    const file = join(DATA_DIR, source)
    hash.update(`${source}:`)
    hash.update(existsSync(file) ? sha256File(file) : 'missing')
    hash.update('\n')
  }
  return hash.digest('hex')
}

/** 从清单反向匹配：哪些册的分片/索引在本次打包列表里 */
function buildPartialManifest(fullManifest, quizFiles) {
  const books = fullManifest.books || {}
  const ids = new Set()
  const matched = new Set()
  for (const [id, entry] of Object.entries(books)) {
    if (!entry) continue
    const shard = entry.f ? `quiz/${entry.f}` : ''
    const index = entry.i ? `quiz/${entry.i}` : ''
    if (quizFiles.includes(shard) || (index && quizFiles.includes(index))) {
      ids.add(id)
      if (shard) matched.add(shard)
      if (index) matched.add(index)
    }
  }
  // 出现无法归册的分片时退回完整清单，避免增量清单指向不存在的册
  const unknown = quizFiles.filter((file) => !matched.has(file))
  if (!ids.size || unknown.length) return fullManifest

  const partialBooks = {}
  for (const id of ids) partialBooks[id] = books[id]
  return { ...fullManifest, books: partialBooks }
}

function writeStagingFile(stagingDir, rel, content) {
  const dest = join(stagingDir, rel)
  mkdirSync(dirname(dest), { recursive: true })
  if (Buffer.isBuffer(content)) writeFileSync(dest, content)
  else writeFileSync(dest, content, 'utf8')
}

function createZip(stagingDir, zipPath) {
  try {
    execFileSync('zip', ['-q', '-X', '-r', zipPath, '.'], { cwd: stagingDir })
  } catch (err) {
    fail(`调用系统 zip 失败（需要 zip 命令）：${err.message}`)
  }
}

function main() {
  parseArgs(process.argv.slice(2))

  if (opts.build && !opts.dryRun) {
    console.log('[publish] 重建题库分片…')
    execFileSync(process.execPath, [join(ROOT, 'scripts', 'build-quiz-assets.mjs')], {
      cwd: ROOT,
      stdio: 'inherit'
    })
  }

  if (!existsSync(VERSION_FILE)) fail(`缺少 ${VERSION_FILE}`)
  const versionData = readJson(VERSION_FILE, 'version.json')
  const oldVersion = Number(versionData.contentVersion)
  if (!Number.isFinite(oldVersion)) fail('version.json 的 contentVersion 不是数字')

  const tracked = collectTrackedFiles()
  if (!tracked.length) fail('src/static 下没有找到可打包内容')

  const currentHashes = {}
  for (const rel of tracked) currentHashes[rel] = sha256File(join(STATIC_DIR, rel))

  const baselineMeta = existsSync(BASELINE_META) ? readJson(BASELINE_META, '基线元数据') : null
  const baselineFiles = baselineMeta && baselineMeta.files ? baselineMeta.files : null
  const hasBaseline = !!baselineFiles && Object.keys(baselineFiles).length > 0
  const full = opts.full || !hasBaseline

  const changed = full ? [...tracked] : tracked.filter((rel) => baselineFiles[rel] !== currentHashes[rel])
  const removed = hasBaseline
    ? Object.keys(baselineFiles).filter((rel) => !(rel in currentHashes))
    : []

  // —— 配图覆盖：只累积「自当前 APK 构建后」改过的图 ——
  const imageFiles = collectImageFiles()
  const audioFiles = collectAudioFiles()
  const imageHashes = {}
  for (const rel of imageFiles) imageHashes[rel] = sha256File(join(STATIC_DIR, rel))
  const audioHashes = {}
  for (const rel of audioFiles) audioHashes[rel] = sha256File(join(STATIC_DIR, rel))
  const assetHashes = { ...imageHashes, ...audioHashes }
  const assetFiles = [...imageFiles, ...audioFiles]

  const apkVersion = versionData.apkVersion != null ? String(versionData.apkVersion) : ''
  const prevImageState = readImageState()
  const prevApkVersion = prevImageState && prevImageState.apkVersion != null ? String(prevImageState.apkVersion) : ''
  let assetOverrides = Array.isArray(prevImageState && prevImageState.overrides) ? [...prevImageState.overrides] : []
  const prevPublishedOverrides = Array.isArray(prevImageState && prevImageState.publishedOverrides)
    ? [...prevImageState.publishedOverrides].sort()
    : []
  let assetsChanged = false
  const changedAssets = []

  if (!prevImageState || prevApkVersion !== apkVersion) {
    // 首次启用或换了 APK：内置资源已包含当前资源，累积从零开始
    assetOverrides = []
    if (prevImageState) {
      console.log(`[publish] APK 版本变化（${prevApkVersion || '未知'} → ${apkVersion || '未知'}），清空配图/音效累积`)
    } else {
      console.log('[publish] 首次记录资源基线：当前图片/音效视为已随 APK 内置')
    }
  } else {
    const keep = new Set(assetOverrides)
    const prevHashes = prevImageState.hashes || {}
    // 音频首次纳入管理时只记基线，避免把整包音效重发一遍
    const audioSeeded = Object.keys(prevHashes).some((rel) => rel.startsWith('audio/'))
    for (const rel of assetFiles) {
      if (rel.startsWith('audio/') && !audioSeeded) continue
      if (prevHashes[rel] !== assetHashes[rel]) {
        keep.add(rel)
        changedAssets.push(rel)
        assetsChanged = true
      }
    }
    for (const rel of Array.from(keep)) {
      if (!(rel in assetHashes)) {
        keep.delete(rel)
        assetsChanged = true
      }
    }
    assetOverrides = Array.from(keep).sort()
  }

  // 覆盖清单与上次已发布的不一致（新增、删除或 APK 换代清空）时也要发新包
  const snapshotChanged = assetOverrides.join('\n') !== prevPublishedOverrides.join('\n')
  const publishContent = full || changed.length > 0 || assetsChanged || snapshotChanged
  const nextVersion = publishContent ? nextContentVersion(oldVersion) : oldVersion

  if (!publishContent && !opts.apk) {
    console.log('[publish] 没有检测到内容变更，未生成内容包。')
    if (removed.length) {
      console.log(`[publish] 注意：以下文件在基线中存在、当前已删除（内容包无法表达删除，App 会回落到内置资源）：`)
      removed.forEach((rel) => console.log(`  - ${rel}`))
    }
    return
  }

  // 题库分片变更时，附上只包含改动册的 manifest.json
  const quizChanged = changed.filter((rel) => rel.startsWith('quiz/'))
  let partialManifestText = null
  if (quizChanged.length) {
    const fullManifest = readJson(join(QUIZ_DIR, 'manifest.json'), '题库清单')
    const partial = full ? fullManifest : buildPartialManifest(fullManifest, quizChanged)
    partialManifestText = JSON.stringify(partial, null, 2) + '\n'
  }

  // 覆盖清单在内容包里是全量快照：只要还有覆盖项，每次发布的包都带上完整清单
  const overrideImages = {}
  const overrideAudioAssets = {}
  for (const rel of assetOverrides) {
    const abs = join(STATIC_DIR, rel)
    if (!existsSync(abs)) continue
    const base64 = readFileSync(abs).toString('base64')
    if (rel.startsWith('audio/')) {
      overrideAudioAssets[rel] = `data:${audioMime(rel)};base64,${base64}`
    } else {
      overrideImages[rel] = `data:${imageMime(rel)};base64,${base64}`
    }
  }
  const imageOverrideCount = Object.keys(overrideImages).length
  const audioOverrideCount = Object.keys(overrideAudioAssets).length
  const imageOverrideText = imageOverrideCount
    ? JSON.stringify({ schemaVersion: 1, contentVersion: nextVersion, images: overrideImages }, null, 2) + '\n'
    : ''
  const audioOverrideText = audioOverrideCount
    ? JSON.stringify({ schemaVersion: 1, contentVersion: nextVersion, assets: overrideAudioAssets }, null, 2) + '\n'
    : ''
  const overrideBytes = Buffer.byteLength(imageOverrideText) + Buffer.byteLength(audioOverrideText)
  if (overrideBytes > 20 * 1024 * 1024) {
    console.warn(`[publish] 警告：资源覆盖清单已达 ${formatSize(overrideBytes)}，尽快随版发布 APK 以清空累积。`)
  }

  let packFiles = publishContent ? [...changed] : []
  if (partialManifestText) packFiles.push('quiz/manifest.json')
  if (imageOverrideText) packFiles.push(OVERRIDE_REL)
  if (audioOverrideText) packFiles.push(AUDIO_OVERRIDE_REL)
  packFiles = Array.from(new Set(packFiles)).sort()
  // 只删了资源、没有其它变更时增量包会为空：退化为全量文本包，避免发布空内容包
  if (publishContent && !packFiles.length) {
    packFiles = [...tracked]
    if (!partialManifestText) {
      partialManifestText = JSON.stringify(readJson(join(QUIZ_DIR, 'manifest.json'), '题库清单'), null, 2) + '\n'
      packFiles.push('quiz/manifest.json')
    }
    packFiles = Array.from(new Set(packFiles)).sort()
  }
  const packModeLabel = packFiles.length >= tracked.length ? '全量打包' : '增量打包'

  // 汇总打包内容
  let rawTotal = 0
  const sizes = new Map()
  for (const rel of packFiles) {
    if (rel === OVERRIDE_REL) {
      sizes.set(rel, Buffer.byteLength(imageOverrideText))
    } else if (rel === AUDIO_OVERRIDE_REL) {
      sizes.set(rel, Buffer.byteLength(audioOverrideText))
    } else if (rel === 'quiz/manifest.json' && partialManifestText) {
      sizes.set(rel, Buffer.byteLength(partialManifestText))
    } else {
      sizes.set(rel, statSync(join(STATIC_DIR, rel)).size)
    }
    rawTotal += sizes.get(rel)
  }

  if (publishContent) {
    console.log(`[publish] ${packModeLabel}：${packFiles.length} 个文件，未压缩 ${formatSize(rawTotal)}`)
    for (const rel of packFiles) {
      console.log(`  ${rel}  ${formatSize(sizes.get(rel))}`)
    }
    console.log(
      `[publish] 资源覆盖：图片 ${imageOverrideCount} 张` +
        `${imageOverrideCount ? `（清单 ${formatSize(Buffer.byteLength(imageOverrideText))}）` : '（无，回落内置）'}` +
        `；音效 ${audioOverrideCount} 个${audioOverrideCount ? `（清单 ${formatSize(Buffer.byteLength(audioOverrideText))}）` : '（无，回落内置）'}`
    )
    if (changedAssets.length) {
      console.log('[publish] 本次新变更资源：')
      changedAssets.forEach((rel) => console.log(`  - ${rel}  ${formatSize(statSync(join(STATIC_DIR, rel)).size)}`))
    }
  } else {
    console.log('[publish] 没有内容变更，仅发布 APK。')
  }
  if (removed.length) {
    console.log('[publish] 已删除（不在本次包内，App 会回落到内置资源）：')
    removed.forEach((rel) => console.log(`  - ${rel}`))
  }
  if (hasBaseline && baselineMeta.sourceFingerprint && baselineMeta.sourceFingerprint !== sourceFingerprint() && !quizChanged.length) {
    console.warn('[publish] 警告：src/data 题库源有变更，但 static/quiz 分片没变，可能跳过了分片重建（去掉 --no-build 或先运行 npm run quiz:assets）。')
  }

  // 发布前门禁：先按文本大小估算，真正 zip 生成后还会再检查一次
  let estimatedBytes = 0
  for (const rel of packFiles) {
    if (rel === OVERRIDE_REL) estimatedBytes += Buffer.byteLength(imageOverrideText)
    else if (rel === AUDIO_OVERRIDE_REL) estimatedBytes += Buffer.byteLength(audioOverrideText)
    else if (rel === 'quiz/manifest.json' && partialManifestText) estimatedBytes += Buffer.byteLength(partialManifestText)
    else if (existsSync(join(STATIC_DIR, rel))) estimatedBytes += statSync(join(STATIC_DIR, rel)).size
  }
  if (packFiles.length > LIMITS.maxEntries) {
    fail(`预计 zip 条目 ${packFiles.length} 超过上限 ${LIMITS.maxEntries}`)
  }
  if (estimatedBytes > LIMITS.maxUncompressed) {
    fail(`预计解压总量 ${formatSize(estimatedBytes)} 超过上限 ${formatSize(LIMITS.maxUncompressed)}`)
  }
  if (publishContent) {
    console.log(`[publish] 预计 ${packFiles.length} 个文件 / ${formatSize(estimatedBytes)}（未压缩）`)
  }

  if (opts.dryRun) {
    if (publishContent) {
      console.log(`[publish] dry-run：未写入任何文件；正式发布将生成 content/content-pack-${nextVersion}.zip，contentVersion ${oldVersion} → ${nextVersion}`)
    } else {
      console.log(`[publish] dry-run：未写入任何文件；contentVersion 保持 ${oldVersion}`)
    }
    if (opts.apk) console.log(`[publish] dry-run：将加入 APK ${opts.apk}`)
    return
  }

  // 1) 打 zip
  let zipName = ''
  let zipSha = ''
  let zipSize = 0
  let packGate = null
  if (publishContent) {
    mkdirSync(CONTENT_DIR, { recursive: true })
    zipName = `content-pack-${nextVersion}.zip`
    const zipPath = join(CONTENT_DIR, zipName)
    const stagingDir = mkdtempSync(join(tmpdir(), 'content-pack-'))
    try {
      for (const rel of packFiles) {
        if (rel === OVERRIDE_REL) {
          writeStagingFile(stagingDir, rel, imageOverrideText)
        } else if (rel === AUDIO_OVERRIDE_REL) {
          writeStagingFile(stagingDir, rel, audioOverrideText)
        } else if (rel === 'quiz/manifest.json' && partialManifestText) {
          writeStagingFile(stagingDir, rel, partialManifestText)
        } else {
          writeStagingFile(stagingDir, rel, readFileSync(join(STATIC_DIR, rel)))
        }
      }
      createZip(stagingDir, zipPath)
    } finally {
      rmSync(stagingDir, { recursive: true, force: true })
    }
    zipSha = sha256File(zipPath)
    zipSize = statSync(zipPath).size

    const zipCount = readdirSync(CONTENT_DIR).filter((name) => name.endsWith('.zip')).length
    if (zipCount > 3) {
      rmSync(zipPath, { force: true })
      fail(`updates/content/ 下已有 ${zipCount} 个 zip，平台预检最多 3 个；请先把旧包移到 .local/content-archive/`)
    }
    packGate = checkContentPack({ zipPath })
    if (!packGate.ok) {
      rmSync(zipPath, { force: true })
      fail(`内容包门禁失败：\n${formatReport(packGate)}`)
    }
    console.log(`[publish] 内容包门禁通过：${packGate.stats.entries} 条目 / ${formatSize(packGate.stats.uncompressed)}（解压）`)
  }

  // 2) APK（可选）
  let apkPackage = versionData.packages && versionData.packages.apk ? { ...versionData.packages.apk } : null
  let apkUpdated = false
  if (opts.apk) {
    const apkSource = resolve(process.cwd(), opts.apk)
    if (!existsSync(apkSource) || !statSync(apkSource).isFile()) fail(`APK 不存在：${apkSource}`)
    const versionName = versionData.apkVersionName || 'app'
    const versionCode = versionData.apkVersion != null ? versionData.apkVersion : ''
    const apkName = `spacetime-${versionName}-${versionCode}.apk`
    const apkTarget = join(UPDATES_DIR, 'apk', apkName)
    if (resolve(apkTarget) !== apkSource) {
      mkdirSync(dirname(apkTarget), { recursive: true })
      copyFileSync(apkSource, apkTarget)
    }
    apkPackage = {
      url: `apk/${apkName}`,
      sha256: sha256File(apkTarget),
      size: statSync(apkTarget).size
    }
    apkUpdated = true
  }

  // 3) 写回 version.json（保留 schemaVersion / apkVersion / apkVersionName）
  const nextData = {
    ...versionData,
    publishedAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString().replace('Z', '+08:00'),
    packages: { ...versionData.packages }
  }
  if (publishContent) {
    nextData.contentVersion = nextVersion
    nextData.packages.content = {
      url: `content/${zipName}`,
      sha256: zipSha,
      size: zipSize
    }
  }
  if (opts.notes != null) nextData.notes = opts.notes
  if (apkUpdated) nextData.packages.apk = apkPackage
  writeFileSync(VERSION_FILE, JSON.stringify(nextData, null, 2) + '\n')

  // 3.1) 发布记录：条目、hash、包体，供审计/回滚（不入内容包）
  if (publishContent) {
    mkdirSync(RELEASE_HISTORY_DIR, { recursive: true })
    const history = {
      schemaVersion: 1,
      contentVersion: nextVersion,
      publishedAt: nextData.publishedAt,
      versionName: versionData.apkVersionName || null,
      versionCode: versionData.apkVersion != null ? versionData.apkVersion : null,
      content: {
        url: `content/${zipName}`,
        sha256: zipSha,
        size: zipSize,
        entries: packGate ? packGate.stats.entries : null,
        uncompressed: packGate ? packGate.stats.uncompressed : null
      },
      apk: apkUpdated ? apkPackage : null,
      files: packFiles.map((rel) => {
        let hash = null
        if (rel === OVERRIDE_REL) hash = sha256(Buffer.from(imageOverrideText))
        else if (rel === AUDIO_OVERRIDE_REL) hash = sha256(Buffer.from(audioOverrideText))
        else if (rel === 'quiz/manifest.json' && partialManifestText) hash = sha256(Buffer.from(partialManifestText))
        else if (existsSync(join(STATIC_DIR, rel))) hash = sha256File(join(STATIC_DIR, rel))
        return { path: rel, sha256: hash }
      })
    }
    writeFileSync(
      join(RELEASE_HISTORY_DIR, `${nextVersion}.json`),
      JSON.stringify(history, null, 2) + '\n'
    )
    console.log(`[publish] 发布记录：updates/history/${nextVersion}.json`)
  }

  // 4) 更新基线快照（只在内容包发布时推进）
  if (publishContent) {
    rmSync(BASELINE_FILES_DIR, { recursive: true, force: true })
    for (const rel of tracked) {
      const dest = join(BASELINE_FILES_DIR, rel)
      mkdirSync(dirname(dest), { recursive: true })
      copyFileSync(join(STATIC_DIR, rel), dest)
    }
    writeFileSync(
      BASELINE_META,
      JSON.stringify(
        {
          contentVersion: nextVersion,
          publishedAt: nextData.publishedAt,
          files: currentHashes,
          sourceFingerprint: sourceFingerprint()
        },
        null,
        2
      ) + '\n'
    )
  }

  // 5) 记录配图累积状态：APK 版本、全部图片哈希、待覆盖清单
  mkdirSync(IMAGE_STATE_DIR, { recursive: true })
  writeFileSync(
    IMAGE_STATE_FILE,
    JSON.stringify(
      {
        apkVersion,
        updatedAt: nextData.publishedAt,
        hashes: assetHashes,
        overrides: assetOverrides,
        // 只在真正发了内容包时推进：否则旧包仍在设备上生效，不能假装已同步
        publishedOverrides: publishContent ? assetOverrides : prevPublishedOverrides
      },
      null,
      2
    ) + '\n'
  )

  if (publishContent) {
    console.log(`[publish] 已生成 content/${zipName}（${formatSize(zipSize)}，sha256 ${zipSha}）`)
    console.log(`[publish] version.json：contentVersion ${oldVersion} → ${nextVersion}`)
    console.log(`[publish] 基线已更新：${BASELINE_DIR}（${tracked.length} 个文本文件）`)
    console.log(`[publish] 资源累积：${assetOverrides.length} 项，状态 ${IMAGE_STATE_FILE}`)
  }
  if (apkUpdated) console.log(`[publish] 已更新 APK：${apkPackage.url}（${formatSize(apkPackage.size)}）`)
  console.log('[publish] 下一步：部署 updates/ 目录，并确认线上 version.json 已刷新。')
}

main()
