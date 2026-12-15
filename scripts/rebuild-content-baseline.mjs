#!/usr/bin/env node
/**
 * rebuild-content-baseline.mjs — 从「发布版 static + 线上内容包」重建内容发布基线
 *
 * 用途：干净克隆没有 .local/content-baseline/ 时，不能直接做增量发布。
 * 本脚本按发布脚本的同一套文件口径，把「该版本 APK 内置 static」和
 * 「线上当前内容包」叠加成设备上的最终内容，再写入：
 *   .local/content-baseline/files/   各文本文件副本
 *   .local/content-baseline/meta.json  contentVersion / files 哈希 / 题库源指纹
 *
 * 用法：
 *   node scripts/rebuild-content-baseline.mjs \
 *     --static /tmp/ste-2.1.3/src/static \
 *     --pack /tmp/content-pack-2026120116.zip \
 *     --content-version 2026120116
 *
 * 参数：
 *   --static <dir>        发布版 static 目录；默认 src/static
 *   --pack <zip>          线上当前内容包；可选。不传则只用 static
 *   --content-version <n> 内容版本；默认读 updates/version.json
 *   --force               已存在基线时允许覆盖
 *   --dry-run             只统计，不写任何文件
 *   -h, --help            查看帮助
 */
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_STATIC = join(ROOT, 'src', 'static')
const BASELINE_DIR = join(ROOT, '.local', 'content-baseline')
const BASELINE_FILES_DIR = join(BASELINE_DIR, 'files')
const BASELINE_META = join(BASELINE_DIR, 'meta.json')
const VERSION_FILE = join(ROOT, 'updates', 'version.json')
const BOOK_MAP = join(ROOT, 'src', 'packageQuiz', 'quizKit', 'quiz-book-map.json')
const DATA_DIR = join(ROOT, 'src', 'data')

const opts = {
  staticDir: DEFAULT_STATIC,
  pack: null,
  contentVersion: null,
  force: false,
  dryRun: false
}

function fail(message) {
  console.error(`[baseline] ${message}`)
  process.exit(1)
}

function parseArgs(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') {
      console.log(`用法：node scripts/rebuild-content-baseline.mjs [--static <dir>] [--pack <zip>] [--content-version <n>] [--force] [--dry-run]`)
      process.exit(0)
    }
    if (arg === '--force') opts.force = true
    else if (arg === '--dry-run') opts.dryRun = true
    else if (arg === '--static' || arg === '--pack' || arg === '--content-version') {
      const value = argv[i + 1]
      if (!value || value.startsWith('--')) fail(`${arg} 缺少参数值`)
      i += 1
      if (arg === '--static') opts.staticDir = resolve(process.cwd(), value)
      else if (arg === '--pack') opts.pack = resolve(process.cwd(), value)
      else opts.contentVersion = Number(value)
    } else {
      fail(`未知参数：${arg}（--help 查看用法）`)
    }
  }
}

function sha256File(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

function readJson(file, label) {
  if (!existsSync(file)) fail(`缺少 ${label}：${file}`)
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (err) {
    fail(`${label} 不是合法 JSON：${file}（${err.message}）`)
  }
}

function listJson(dir, { exclude = [] } = {}) {
  if (!existsSync(dir)) return []
  const skip = new Set(exclude)
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json') && !skip.has(name))
    .sort()
}

/** 与 publish-content.mjs 的 collectTrackedFiles 保持同一口径 */
function collectTracked(root) {
  const files = []
  for (const name of listJson(join(root, 'quiz'), { exclude: ['manifest.json'] })) {
    files.push(`quiz/${name}`)
  }
  for (const dir of ['config', 'cards', 'story-intros', 'search']) {
    const exclude = dir === 'config' ? ['image-overrides.json'] : []
    for (const name of listJson(join(root, dir), { exclude })) {
      files.push(`${dir}/${name}`)
    }
  }
  return files.sort()
}

/** 与 publish-content.mjs 的 sourceFingerprint 保持同一口径 */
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

parseArgs(process.argv.slice(2))

if (!existsSync(opts.staticDir) || !statSync(opts.staticDir).isDirectory()) {
  fail(`static 目录不存在：${opts.staticDir}`)
}
if (opts.pack && !existsSync(opts.pack)) fail(`内容包不存在：${opts.pack}`)
if (existsSync(BASELINE_DIR) && !opts.force && !opts.dryRun) {
  fail(`基线已存在：${BASELINE_DIR}\n如需重建请加 --force；删除基线会让下一次发布退化为全量包`)
}

const versionData = readJson(VERSION_FILE, 'updates/version.json')
const contentVersion = opts.contentVersion ?? Number(versionData.contentVersion)
if (!Number.isInteger(contentVersion) || contentVersion <= 0) {
  fail(`contentVersion 不是正整数：${JSON.stringify(opts.contentVersion ?? versionData.contentVersion)}`)
}

const tmpDir = join(ROOT, '.local', `.tmp-baseline-${process.pid}`)
rmSync(tmpDir, { recursive: true, force: true })
mkdirSync(tmpDir, { recursive: true })

try {
  // 1) 以发布版 static 为底（只拷贝需要的目录）
  for (const dir of ['quiz', 'config', 'cards', 'story-intros', 'search']) {
    const src = join(opts.staticDir, dir)
    if (existsSync(src)) cpSync(src, join(tmpDir, dir), { recursive: true })
  }

  // 2) 叠加线上内容包（zip 根目录与 static 对齐）
  if (opts.pack) {
    try {
      execFileSync('unzip', ['-o', '-q', opts.pack, '-d', tmpDir], { stdio: 'pipe' })
    } catch (err) {
      const detail = err && err.stderr ? String(err.stderr).trim() : (err && err.message) || String(err)
      fail(`解压内容包失败（需要系统 unzip）：${detail}`)
    }
  }

  // 3) 按发布脚本口径收集文件并计算哈希
  const files = collectTracked(tmpDir)
  if (!files.length) fail(`在 ${tmpDir} 下没有找到可发布文本文件；检查 --static 是否指向 static 目录`)

  const hashes = {}
  for (const rel of files) hashes[rel] = sha256File(join(tmpDir, rel))

  const meta = {
    contentVersion,
    publishedAt: versionData.publishedAt || new Date().toISOString(),
    files: hashes,
    sourceFingerprint: sourceFingerprint()
  }

  console.log(`[baseline] 来源：${opts.staticDir}${opts.pack ? ` + ${opts.pack}` : ''}`)
  console.log(`[baseline] contentVersion：${contentVersion}`)
  console.log(`[baseline] 文本文件：${files.length} 个`)

  if (opts.dryRun) {
    console.log('[baseline] dry-run：未写入任何文件')
    for (const rel of files) console.log(`  - ${rel}`)
    process.exit(0)
  }

  // 4) 成功后再替换旧基线，避免中途失败把旧基线删掉
  rmSync(BASELINE_DIR, { recursive: true, force: true })
  mkdirSync(BASELINE_FILES_DIR, { recursive: true })
  for (const rel of files) {
    const dest = join(BASELINE_FILES_DIR, rel)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(join(tmpDir, rel), dest)
  }
  writeFileSync(BASELINE_META, `${JSON.stringify(meta, null, 2)}\n`)

  console.log(`[baseline] 已写入：${BASELINE_DIR}`)
  console.log('[baseline] 下一步：npm run publish:content -- --dry-run --no-build（期望 0 变更或只列真实改动）')
} finally {
  rmSync(tmpDir, { recursive: true, force: true })
}
