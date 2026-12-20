/**
 * beta.13 第二轮 A：版本/归档、205 上架与 118 服饰回归、成就发放与幂等、旧档升级/补算补发
 */
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import {
  DATA, REPO_ROOT, BASE, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, seedLegacySave,
  gotoHash, seedState, readState, waitFor, waitHome, waitCompanion, waitLook, sceneSnapshot, shot, saveRound, sleep,
  enterCompanion, openShopDrawer, pwRows, pwCards, openPwCategory, collapsePw, scrollDetailBottom, pwSearch, toastTexts
} from './lib.mjs'

const CONTRACT = JSON.parse(fs.readFileSync(path.join(DATA, 'wardrobe-contract.json'), 'utf-8'))
const NEW = JSON.parse(fs.readFileSync(path.join(DATA, 'new-items.json'), 'utf-8'))
const ACH = JSON.parse(fs.readFileSync(path.join(DATA, 'achievements.json'), 'utf-8'))
const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const ROOT_LOGS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../logs')
const round = createRound('reg2a')
const srv = await ensureServer()
const ARCHIVE = '/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.6/xingya-h5-2.1.6-c19831b.tar.gz'
const updates = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'updates/version.json'), 'utf-8'))
round.environment = {
  baseUrl: BASE, archive: ARCHIVE,
  commit: execSync('git rev-parse HEAD', { cwd: REPO_ROOT }).toString().trim(),
  branch: execSync('git rev-parse --abbrev-ref HEAD', { cwd: REPO_ROOT }).toString().trim(),
  node: process.version,
  serverVersionJson: srv.version || null,
  packageVersion: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf-8')).version,
  manifest: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src/manifest.json'), 'utf-8')),
  gradle: execSync('grep -E "versionCode|versionName" android/app/build.gradle', { cwd: REPO_ROOT }).toString().trim().split('\n'),
  updatesTop: { apkVersionName: updates.apkVersionName, apkVersion: updates.apkVersion, contentVersion: updates.contentVersion },
  apkPointer: updates.packages?.apk || null
}
const browser = await launchBrowser()
const log = (...a) => console.error('[r2a]', new Date().toISOString().slice(11, 19), ...a)
const cardById = (page, id) => page.locator(`.pw-card[data-item-id="${id}"]`).first()
const inShop = (page, fn, arg) => page.evaluate(({ fnSrc, arg }) => { const root = '.shop-partner-view'; return (new Function('root', 'arg', fnSrc))(root, arg) }, { fnSrc: fn, arg })

// ============ 1. 版本基线 + 归档完整性 + 仓库检查 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('X215-R2-1', '版本 2.1.6/2029；H5 归档 sha256/大小/文件数；check-version 与单测 222/222；updates 顶层与 APK 指针（已知待办）', async (assert, item) => {
    const env = round.environment
    const sha = execSync(`sha256sum ${JSON.stringify(ARCHIVE)}`).toString().split(/\s+/)[0]
    const size = Number(execSync(`stat -c %s ${JSON.stringify(ARCHIVE)}`).toString().trim())
    const files = Number(execSync(`tar -tzf ${JSON.stringify(ARCHIVE)} | grep -v '/$' | wc -l`).toString().trim())
    const cvLog = fs.readFileSync(path.join(ROOT_LOGS, 'check-version.log'), 'utf-8')
    const utLog = fs.readFileSync(path.join(ROOT_LOGS, 'unit-test.log'), 'utf-8')
    const pass = Number((utLog.match(/# pass (\d+)/) || [])[1] || 0); const fail = Number((utLog.match(/# fail (\d+)/) || [])[1] || 0)
    await gotoHash(page, '#/pages/profile/profile'); await page.locator('.profile').waitFor({ timeout: 20000 })
    await page.locator('[data-entry="about-update"]').click(); await page.locator('.about-sheet').waitFor({ timeout: 10000 }); await sleep(350)
    const about = (await page.locator('.about-sheet').innerText()).replace(/\n/g, ' | ')
    const uiVer = (await page.locator('.about-hero-version').innerText()).trim().replace(/^v/, '')
    item.detail = { sha, size, files, uiVer, cv: cvLog.trim().split('\n').slice(-4), ut: { pass, fail }, env }
    assert(env.commit === 'c19831bf94daa9badae6d61984df418406a5e034', '被测 commit=c19831bf94daa9badae6d61984df418406a5e034', env.commit)
    assert(env.packageVersion === '2.1.6', 'package.json version=2.1.6', env.packageVersion)
    assert(env.manifest.versionName === '2.1.6' && String(env.manifest.versionCode) === '2029', 'src/manifest.json=2.1.6 / 2029', { v: env.manifest.versionName, c: env.manifest.versionCode })
    assert(/versionName\s+"?2\.1\.6"?/.test(env.gradle.join(' ')) && /versionCode\s+2029/.test(env.gradle.join(' ')), 'android/app/build.gradle=2.1.6 / 2029', env.gradle)
    assert(uiVer === '2.1.6', '运行期「关于」显示 v2.1.6', { uiVer })
    assert(String(env.serverVersionJson?.sw || '').includes('v2.1.6-7eb02750') && env.serverVersionJson?.version === '7eb02750a955', 'H5 归档 version.json / SW 为 2.1.6（7eb02750）', { version: env.serverVersionJson?.version, sw: env.serverVersionJson?.sw })
    assert(env.updatesTop.apkVersionName === '2.1.6' && String(env.updatesTop.apkVersion) === '2029', 'updates/version.json 顶层=2.1.6 / 2029', env.updatesTop)
    assert(env.apkPointer?.url === 'apk/spacetime-2.1.4-2014.apk' && env.apkPointer?.size === 14139420, '已知发布前待办：packages.apk 仍指 2.1.4/2014（本轮不计新缺陷，仅记录）', env.apkPointer)
    assert(sha === '71b45d36718587cc421d758f65262671ac0d6e4248067cd206ef349697a0f42c' && size === 44799815 && files === 2212, 'H5 归档 sha256=71b45d36…f42c / 44,799,815 B / 2212 文件（2286 条目）', { sha, size, files })
    assert(/OK/.test(cvLog) && /EXIT=0/.test(cvLog) && /2\.1\.6/.test(cvLog) && /2029/.test(cvLog) && /contentVersion 2026121503/.test(cvLog), 'npm run check-version 通过（2.1.6 / 2029 / 2026121503）', cvLog.trim().split('\n').slice(-6))
    assert(pass === 222 && fail === 0 && /EXIT=0/.test(utLog), 'npm run test:xingya：222 tests / 0 fail（含 2.1.5 退款/UI 审查、QA-215 与 2.1.6 修复测试）', { pass, fail })
    assert(fs.existsSync(path.join(REPO_ROOT, 'tests/xingya-2-1-5-legacy-refund.test.js')) && fs.existsSync(path.join(REPO_ROOT, 'tests/xingya-qa-b14-fixes.test.js')) && fs.existsSync(path.join(REPO_ROOT, 'tests/xingya-2-1-5-gate-fixes.test.js')) && fs.existsSync(path.join(REPO_ROOT, 'tests/xingya-2-1-6-fixes.test.js')), '2.1.5/2.1.6 退款与修复单测文件存在', 'tests/xingya-2-1-5-*')
    await shot(page, 'reg2/01-about-216.jpg', { quality: 70 })
  })
  await ctx.close()
}

// ============ 2. 205 件全量分类核对（商店抽屉）+ 118 新服饰覆盖 + 14 槽位抽样试穿（伙伴页） ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('X215-R2-2', '205 件上架逐分类全量渲染（分批 12）与 118 新服饰覆盖；14 槽位各抽样 1 件试穿预览', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
    await seedState(page, { coins: 5000 }); await sleep(350)
    await openShopDrawer(page)
    log('R2-2 shop drawer open')
    const census = {}
    const union = new Set()
    for (const cat of CONTRACT.categories) {
      if (await page.locator('.shop-partner-view .pw-detail-scroll').count()) {
        await page.locator('.shop-partner-view .pw-back-categories').click(); await sleep(280)
      }
      await page.locator(`.shop-partner-view .pw-cat[data-category="${cat.key}"]`).click(); await sleep(420)
      const batches = []
      let last = -1
      for (let guard = 0; guard < 12; guard += 1) {
        const cards = await page.evaluate(() => [...document.querySelectorAll('.shop-partner-view .pw-card')].map((c) => c.getAttribute('data-item-id')))
        cards.forEach((id) => union.add(id))
        if (cards.length === last) break
        batches.push(cards.length)
        if (cards.length >= cat.total) break
        last = cards.length
        await scrollDetailBottom(page)
      }
      const cs = await pwCards(page)
      const states = cs.reduce((m, c) => { m[c.state] = (m[c.state] || 0) + 1; return m }, {})
      const statesSorted = Object.fromEntries(Object.entries(states).sort())
      const expStates = Object.fromEntries(Object.entries(cat.stateCounts).sort())
      log('census', cat.key, cs.length, JSON.stringify(batches))
      census[cat.key] = { total: cat.total, rendered: cs.length, batches, states: statesSorted, expectedStates: expStates, ids: cs.map((c) => c.id) }
      assert(new Set(cs.map((c) => c.id)).size === cat.total && cs.length === cat.total, `${cat.name}（${cat.key}）全量渲染 ${cat.total} 件不重不漏`, { rendered: cs.length, batches })
      assert(JSON.stringify(statesSorted) === JSON.stringify(expStates), `${cat.name} 状态分布与数据契约一致`, { states: statesSorted, expected: expStates })
    }
    const unionArr = [...union]
    const contractIds = new Set(CONTRACT.shelfIds)
    assert(unionArr.length === 205 && CONTRACT.shelfIds.every((id) => union.has(id)), '14 分类并集=205 件，与数据契约 205 个 id 完全一致', { union: unionArr.length })
    const new117 = NEW.all.filter((x) => x.id !== 'cw4-clip-flag').map((x) => x.id)
    assert(CONTRACT.new118.total === 118 && new117.length === 117 && new117.every((id) => union.has(id)), '118 件新服饰：117 件全部在架可见，mor-007 按设计隐藏', { missing: new117.filter((id) => !union.has(id)) })
    assert(!union.has('cw4-clip-flag') && !union.has('mor-007'), 'mor-007(cw4-clip-flag) 不在任何分类 DOM 中', { has: union.has('cw4-clip-flag') })
    await shot(page, 'reg2/02-shop-drawer-census.jpg', { quality: 68 })

    // 伙伴页 14 槽位各抽样 1 件预览
    await gotoHash(page, '#/pages/index/index'); await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(350)
    await enterCompanion(page)
    const samples = []
    log('R2-2 companion samples start')
    for (const cat of CONTRACT.categories) {
      if (await page.locator('.pw-detail-scroll').count()) await collapsePw(page)
      await openPwCategory(page, cat.key)
      log('sample open', cat.key)
      const cards = await pwCards(page)
      assert(cards.length > 0, `${cat.name} 展开后首批有卡片`, { n: cards.length })
      const first = cards.find((c) => c.id !== 'helm-diver') || cards[0]
      await cardById(page, first.id).locator('.pw-action').click(); await sleep(450)
      const after = await pwCards(page)
      const c0 = after.find((x) => x.id === first.id)
      const tryingTotal = after.filter((x) => x.cls.includes('is-trying')).length
      samples.push({ cat: cat.key, id: first.id, name: first.name, state: first.state, action: first.action, flag: c0.flag, trying: c0.cls.includes('is-trying'), tryingTotal })
      assert(c0.cls.includes('is-trying') && c0.flag === '试穿中' && c0.action === '取消', `${cat.name} 抽样「${first.name}」(${first.state}) 点「${first.action}」→ 试穿中/取消`, { id: first.id, flag: c0.flag, action: c0.action, tryingTotal })
      await collapsePw(page)
    }
    assert(new Set(samples.map((s) => s.id)).size === 14 && new Set(samples.map((s) => s.cat)).size === 14, '14 个槽位各抽样 1 件（14 个不同单品）', samples.length)
    await openPwCategory(page, 'top')
    const dockTxt = await page.evaluate(() => document.querySelector('.pw-dock')?.innerText.replace(/\s+/g, ' ').trim())
    // 14 槽位依次加入试穿；mask（b6-mask-lucky-star）与 glasses（glass-star）按既有面部互斥规则自动替换，最终保留 13 件
    assert(dockTxt.includes('已选 13 件') && dockTxt.includes('合计 1410') && dockTxt.includes('另有 5 件仅预览，不计入金额'), '14 槽位抽样试穿：mask↔glasses 互斥替换 1 件后 dock=已选 13 件 · 合计 1410 · 另有 5 件仅预览', dockTxt)
    await shot(page, 'reg2/03-tryon-14-slots.jpg', { quality: 68 })
    item.detail = { union: unionArr.length, census: Object.fromEntries(Object.entries(census).map(([k, v]) => [k, { total: v.total, rendered: v.rendered, batches: v.batches, states: v.states }])), samples, dockTxt, conflictNote: '加入 mask b6-mask-lucky-star 时按 applyFaceConflicts 自动替换 glasses glass-star（既有互斥规则），故 14 槽位预览最终保留 13 件' }
  })
  await ctx.close()
}

await browser.close()
const saved = saveRound(round, 'reg2a')
console.log(`REG2A saved ${saved.out}`)
console.log(`REG2A summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 16).join('\n  '))
process.exit(0)
