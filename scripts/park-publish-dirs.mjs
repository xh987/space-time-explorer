#!/usr/bin/env node
// 发布前把大目录预移出工程目录，发布后一条命令还原。
// 背景：发布沙箱把工程目录整体打包上传（只排除 dist 之外的硬规则不覆盖 backups/ 等），
// 体积过大会被网关直接 413。这里只移动、不删除，走 rename（同卷秒级），中断也能还原。
//
//   node scripts/park-publish-dirs.mjs --dry-run          # 只列清单与体积，不动文件
//   node scripts/park-publish-dirs.mjs                    # 移出到 ../publish-work/parked-v<版本>/
//   node scripts/park-publish-dirs.mjs --restore          # 还原（可重复执行）
//
// 可选：--version 1.5.11  --park-root <目录>  --dirs backups,outputs,...
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// 固定清单：报告/备份/构建产物/临时包，以及依赖目录（体积占比最大且与发布无关）
const DEFAULT_DIRS = ['backups', 'outputs', 'reports', 'dist', 'unpackage', 'node_modules']

function argValue(name) {
  const i = process.argv.indexOf(name)
  return i > -1 ? process.argv[i + 1] : ''
}

const VERSION = argValue('--version') || JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8')).version
const PARK_ROOT = path.resolve(PROJECT_ROOT, argValue('--park-root') || '../publish-work')
const PARK_DIR = path.join(PARK_ROOT, `parked-v${VERSION}`)
const MANIFEST = path.join(PARK_DIR, 'park-manifest.json')
const DIRS = (argValue('--dirs') || DEFAULT_DIRS.join(',')).split(',').map((s) => s.trim()).filter(Boolean)
const DRY = process.argv.includes('--dry-run')
const RESTORE = process.argv.includes('--restore')

const mb = (n) => (n / 1024 / 1024).toFixed(2) + ' MiB'

function walk(p) {
  let files = 0
  let bytes = 0
  const stack = [p]
  while (stack.length) {
    const cur = stack.pop()
    for (const e of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, e.name)
      if (e.isDirectory()) stack.push(full)
      else {
        files++
        try { bytes += fs.statSync(full).size } catch (err) {}
      }
    }
  }
  return { files, bytes }
}

function isDirEmpty(p) {
  if (!fs.existsSync(p)) return true
  return fs.readdirSync(p).length === 0
}

function readManifest() {
  if (!fs.existsSync(MANIFEST)) return { version: VERSION, entries: [] }
  try { return JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) } catch (err) { return { version: VERSION, entries: [] } }
}

function writeManifest(data) {
  fs.mkdirSync(PARK_DIR, { recursive: true })
  fs.writeFileSync(MANIFEST, JSON.stringify(data, null, 2) + '\n')
}

// rename 优先；跨卷时退化为复制→校验文件数→删源
function moveDir(src, dest) {
  try {
    fs.renameSync(src, dest)
    return 'rename'
  } catch (err) {
    if (err.code !== 'EXDEV') throw err
    const before = walk(src)
    fs.cpSync(src, dest, { recursive: true, preserveTimestamps: true })
    const after = walk(dest)
    if (after.files !== before.files) throw new Error(`复制后文件数不一致：${before.files} -> ${after.files}`)
    fs.rmSync(src, { recursive: true, force: true })
    return 'copy'
  }
}

function plan() {
  const rows = []
  for (const name of DIRS) {
    const src = path.join(PROJECT_ROOT, name)
    if (!fs.existsSync(src)) {
      rows.push({ name, exists: false, files: 0, bytes: 0 })
      continue
    }
    const { files, bytes } = walk(src)
    rows.push({ name, exists: true, files, bytes })
  }
  return rows
}

function printPlan(rows, title) {
  console.log(title)
  console.log('目录'.padEnd(14) + '文件数'.padStart(8) + '体积'.padStart(14))
  let tf = 0
  let tb = 0
  for (const r of rows) {
    if (!r.exists) {
      console.log(r.name.padEnd(14) + '（不存在，跳过）')
      continue
    }
    tf += r.files
    tb += r.bytes
    console.log(r.name.padEnd(14) + String(r.files).padStart(8) + mb(r.bytes).padStart(14))
  }
  console.log('合计'.padEnd(12) + String(tf).padStart(8) + mb(tb).padStart(14))
  return { tf, tb }
}

if (RESTORE) {
  const data = readManifest()
  if (!data.entries.length) {
    console.log(`[park] 无需还原：${MANIFEST} 没有待还原条目`)
    process.exit(0)
  }
  let moved = 0
  let skipped = 0
  for (const entry of [...data.entries]) {
    const from = path.join(PARK_DIR, entry.name)
    const to = path.join(PROJECT_ROOT, entry.name)
    if (!fs.existsSync(from)) { skipped++; continue }
    if (isDirEmpty(from)) { fs.rmSync(from, { recursive: true, force: true }); skipped++; continue }
    if (fs.existsSync(to) && !isDirEmpty(to)) {
      console.log(`[park] 跳过 ${entry.name}：工程目录已有同名非空目录，未覆盖`)
      skipped++
      continue
    }
    if (fs.existsSync(to)) fs.rmSync(to, { recursive: true, force: true })
    const how = moveDir(from, to)
    console.log(`[park] 还原 ${entry.name}（${how}，${entry.files} 文件 / ${mb(entry.bytes)}）`)
    data.entries = data.entries.filter((e) => e.name !== entry.name)
    writeManifest(data)
    moved++
  }
  if (isDirEmpty(PARK_DIR)) fs.rmSync(PARK_DIR, { recursive: true, force: true })
  console.log(`[park] 还原完成：${moved} 个目录，跳过 ${skipped} 个`)
  process.exit(0)
}

const rows = plan()
if (DRY) {
  printPlan(rows, `[park] dry-run（不移动）：工程目录 ${PROJECT_ROOT}`)
  console.log(`[park] 计划落点：${PARK_DIR}`)
  console.log(`[park] 落点状态：${fs.existsSync(PARK_DIR) ? '已存在' : '不存在'}，${isDirEmpty(PARK_DIR) ? '为空' : '非空'}`)
  process.exit(0)
}

if (!isDirEmpty(PARK_DIR)) {
  console.error(`[park] 中止：落点目录非空，避免套娃 -> ${PARK_DIR}`)
  console.error('[park] 先执行 --restore 还原上一次，再重新移出')
  process.exit(1)
}

const data = readManifest()
data.version = VERSION
fs.mkdirSync(PARK_DIR, { recursive: true })
writeManifest(data)
printPlan(rows, `[park] 移出到 ${PARK_DIR}`)
for (const r of rows) {
  if (!r.exists) continue
  const src = path.join(PROJECT_ROOT, r.name)
  const dest = path.join(PARK_DIR, r.name)
  const how = moveDir(src, dest)
  data.entries.push({ name: r.name, files: r.files, bytes: r.bytes, movedAt: new Date().toISOString() })
  writeManifest(data)
  console.log(`[park] 已移出 ${r.name}（${how}，${r.files} 文件 / ${mb(r.bytes)}）`)
}
console.log('[park] 完成。发布后执行：node scripts/park-publish-dirs.mjs --restore')
