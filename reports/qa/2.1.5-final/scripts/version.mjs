/** 2.1.5 / 2028 正式版本一致性 + 归档/开关校验（只读取证，不改代码） */
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { DATA, LOGS, REPO_ROOT, ensureServer, createRound, saveRound, sleep } from './lib.mjs'

const round = createRound('version')
const ARCHIVE = '/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.5/xingya-h5-2.1.5-4e7ce01.tar.gz'
const EXPECT = { size: 44827321, sha256: 'fe869f5224f56c77c00ed3dc73e87ed870349f201d82041dd4142a0ff6b224cc', files: 2206 }

const sha256File = (file) => new Promise((resolve, reject) => {
  const h = createHash('sha256'); const s = fs.createReadStream(file)
  s.on('data', (d) => h.update(d)); s.on('end', () => resolve(h.digest('hex'))); s.on('error', reject)
})

await round.check('X215-V1', '版本四处 + updates 顶层 + contentVersion + check-version（2.1.5 / 2028 / 2026121503）', (assert, item) => {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf-8'))
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src/manifest.json'), 'utf-8'))
  const gradle = fs.readFileSync(path.join(REPO_ROOT, 'android/app/build.gradle'), 'utf-8')
  const updates = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'updates/version.json'), 'utf-8'))
  const gName = (gradle.match(/versionName\s+"?([^"\n]+)"?/) || [])[1]
  const gCode = (gradle.match(/versionCode\s+(\d+)/) || [])[1]
  item.detail = { pkgVersion: pkg.version, manifest: { versionName: manifest.versionName, versionCode: manifest.versionCode }, gradle: { versionName: gName, versionCode: gCode }, updates: { apkVersionName: updates.apkVersionName, apkVersion: updates.apkVersion, contentVersion: updates.contentVersion }, packagesApk: updates.packages?.apk || updates.apk || null, content: updates.packages?.content || updates.content || null }
  assert(pkg.version === '2.1.5', `package.json version 2.1.5（${pkg.version}）`, pkg.version)
  assert(manifest.versionName === '2.1.5' && String(manifest.versionCode) === '2028', `manifest 2.1.5 / 2028（${manifest.versionName}/${manifest.versionCode}）`, manifest)
  assert(gName === '2.1.5' && gCode === '2028', `build.gradle 2.1.5 / 2028（${gName}/${gCode}）`, { gName, gCode })
  assert(updates.apkVersionName === '2.1.5' && String(updates.apkVersion) === '2028', `updates 顶层 2.1.5 / 2028（${updates.apkVersionName}/${updates.apkVersion}）`, updates)
  assert(String(updates.contentVersion) === '2026121503', `contentVersion 仍 2026121503（${updates.contentVersion}）`, updates.contentVersion)
  const cvLog = fs.readFileSync(path.join(LOGS, 'check-version.log'), 'utf-8')
  assert(/\[check-version\] OK/.test(cvLog) && /versionName\s+2\.1\.5/.test(cvLog) && /versionCode\s+2028/.test(cvLog) && /contentVersion 2026121503/.test(cvLog) && /EXIT=0/.test(cvLog), 'npm run check-version 通过（2.1.5 / 2028 / 2026121503）', cvLog.slice(0, 300))
})

await round.check('X215-V2', 'H5 归档：大小 44,827,321 / sha256 / 2206 普通文件 / 根 h5/ / SW v2.1.5-3233776e', async (assert, item) => {
  const st = fs.statSync(ARCHIVE)
  const sha = await sha256File(ARCHIVE)
  const list = execSync(`tar -tzf "${ARCHIVE}"`, { maxBuffer: 64 * 1024 * 1024 }).toString().trim().split('\n')
  const files = list.filter((l) => !l.endsWith('/')).length
  const rootH5 = list.filter((l) => l.startsWith('h5/')).length === list.length
  const ver = await (await fetch('http://127.0.0.1:8976/version.json', { cache: 'no-store' })).json()
  item.detail = { archive: ARCHIVE, size: st.size, sha256: sha, entries: list.length, files, dirs: list.length - files, rootH5, versionJson: { version: ver.version, sw: ver.sw, generatedAt: ver.generatedAt } }
  assert(st.size === EXPECT.size, `归档大小 ${EXPECT.size}（实测 ${st.size}）`, st.size)
  assert(sha === EXPECT.sha256, `sha256 匹配（${sha.slice(0, 16)}…）`, sha)
  assert(files === EXPECT.files, `普通文件 ${EXPECT.files}（实测 ${files}）`, files)
  assert(rootH5, '归档条目均在根 h5/ 下', list.slice(0, 3))
  assert(ver.version === '3233776e5e5d' && ver.sw === 'v2.1.5-3233776e', `线上 version.json：version 3233776e5e5d / sw v2.1.5-3233776e（${ver.version} / ${ver.sw}）`, ver)
})

await round.check('X215-V3', '单测 211/211 通过；packages.apk 仍指旧包按发布前待办记录（不算新缺陷）', (assert, item) => {
  const ut = fs.readFileSync(path.join(LOGS, 'unit-test.log'), 'utf-8')
  const updates = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'updates/version.json'), 'utf-8'))
  const apk = updates.packages?.apk || updates.apk
  const apkFile = path.join(REPO_ROOT, 'updates', apk.url)
  const apkStat = fs.existsSync(apkFile) ? { exists: true, size: fs.statSync(apkFile).size } : { exists: false }
  item.detail = { unitTestTail: ut.slice(-260), packagesApk: apk, apkFileExists: apkStat.exists, apkFileSize: apkStat.size || null }
  assert(/# tests 211/.test(ut) && /# pass 211/.test(ut) && /# fail 0/.test(ut) && /EXIT=0/.test(ut), 'npm run test:xingya 211 tests / 211 pass / 0 fail', ut.slice(-200))
  assert(apk && apk.url === 'apk/spacetime-2.1.4-2014.apk' && apk.size === 14139420 && /^2b9381796d0b2c4de87512a5b6db400434c0178fa67aaffc236e5cbb7a16789f$/.test(apk.sha256), 'packages.apk 指向旧包 apk/spacetime-2.1.4-2014.apk（14,139,420 B / 2b9381…789f）', apk)
  assert(apkStat.exists === false, `工作区 updates/apk 下尚无 APK 实体（${apk.url}）→ 发布前待办，不算新缺陷`, apkStat)
})

const saved = saveRound(round, 'version')
console.log('counts', JSON.stringify(round.counts))
console.log('failed', round.checks.filter((c) => !c.passed).map((c) => ({ id: c.id, failures: c.failures })))
console.log('WROTE', saved.out)
process.exit(round.counts.failedAssertions ? 2 : 0)
