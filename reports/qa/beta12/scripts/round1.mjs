/**
 * beta.12 第一轮：专测上轮问题
 * DEF-01/02 版本与 check-version、DEF-03 离线占位/重试、阴影与弱网 480kbps、成就系统
 */
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import {
  QA_ROOT, DATA, REPO_ROOT, BASE, ensureServer, launchBrowser, createRound, newContext, instrumentContexts,
  seedLegacySave, gotoHash, seedState, readState, waitFor, waitHome, waitCompanion, waitLook, sceneSnapshot,
  shot, saveRound, sleep
} from './lib.mjs'

const META = JSON.parse(fs.readFileSync(path.join(DATA, 'new-items.json'), 'utf-8'))
const ACH = JSON.parse(fs.readFileSync(path.join(DATA, 'achievements.json'), 'utf-8'))
const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const BOUND = META.all.filter((x) => x.achievement)
const REVIEW = META.all.filter((x) => x.contentHold)
const round = createRound('round1')
const srv = await ensureServer()
round.environment = {
  baseUrl: BASE, commit: execSync('git rev-parse HEAD', { cwd: REPO_ROOT }).toString().trim(),
  branch: execSync('git rev-parse --abbrev-ref HEAD', { cwd: REPO_ROOT }).toString().trim(),
  node: process.version, android: (() => { try { return execSync('which adb emulator 2>&1 || true').toString().trim() || 'adb/emulator not found' } catch (e) { return 'adb/emulator not found' } })(),
  serverVersionJson: srv.version || null,
  packageVersion: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf-8')).version,
  manifest: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src/manifest.json'), 'utf-8')),
  gradle: execSync('grep -E "versionCode|versionName" android/app/build.gradle', { cwd: REPO_ROOT }).toString().trim().split('\n'),
  updatesVersion: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'updates/version.json'), 'utf-8')),
  checkVersionLog: fs.existsSync('/tmp/qa-check-version-beta12.log') ? fs.readFileSync('/tmp/qa-check-version-beta12.log', 'utf-8') : ''
}
const browser = await launchBrowser()
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const chipByName = (page, name) => page.locator('.partner-chip').filter({ has: page.locator('.partner-chip-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
const rowByName = (page, name) => page.locator('.shop-layer .shop-row').filter({ has: page.locator('.shop-row-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
const cellByName = (page, name) => page.locator('.collection-cell').filter({ has: page.locator('.collection-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
const closeDetail = async (page) => { await page.locator('.collection-detail > .collection-detail-btn').click(); await waitFor(page, async () => (await page.locator('.collection-detail').count()) === 0, { timeout: 4000 }) }

// ============ 1. DEF-01/02 版本与更新清单 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B12-R1-1', 'DEF-01/02：四处版本 2.1.5-beta.12/2025、check-version 通过、updates/version.json 与 APK 包元数据', async (assert, item) => {
    const env = round.environment
    await gotoHash(page, '#/pages/profile/profile')
    await page.locator('.profile').waitFor({ timeout: 20000 })
    await page.locator('.advanced-card .card-collapse-head').click()
    await page.locator('.about-card').waitFor({ timeout: 10000 })
    await sleep(300)
    const about = (await page.locator('.about-card').innerText()).replace(/\n/g, ' | ')
    const uiVer = (about.match(/v([0-9][^\s|]*)/) || [])[1] || ''
    const u = env.updatesVersion
    item.detail = { uiVer, packageVersion: env.packageVersion, manifest: env.manifest.versionName + '/' + env.manifest.versionCode, gradle: env.gradle, serverSw: env.serverVersionJson?.sw, updatesTop: { versionName: u.versionName, versionCode: u.versionCode, apkVersionName: u.apkVersionName, apkVersion: u.apkVersion }, apkPkg: u.packages?.apk, checkVersionLog: env.checkVersionLog.trim().split('\n').slice(-3) }
    assert(env.packageVersion === '2.1.5-beta.12', 'package.json version=2.1.5-beta.12', env.packageVersion)
    assert(env.manifest.versionName === '2.1.5-beta.12' && String(env.manifest.versionCode) === '2025', 'src/manifest.json=2.1.5-beta.12 / 2025', { v: env.manifest.versionName, c: env.manifest.versionCode })
    assert(/versionName\s+"?2\.1\.5-beta\.12"?/.test(env.gradle.join(' ')) && /versionCode\s+2025/.test(env.gradle.join(' ')), 'android/app/build.gradle=2.1.5-beta.12 / 2025', env.gradle)
    assert(uiVer === '2.1.5-beta.12', '运行期「关于」显示 v2.1.5-beta.12', { uiVer, about })
    assert(String(env.serverVersionJson?.version || '').includes('2.1.5-beta.12') || String(env.serverVersionJson?.sw || '').includes('2.1.5-beta.12'), '构建产物 version.json / SW 缓存名含 beta.12', env.serverVersionJson)
    assert(u.apkVersionName === '2.1.5-beta.12' && String(u.apkVersion) === '2025', 'updates/version.json 顶层版本=2.1.5-beta.12 / 2025（不再停 2.1.4/2014）', { apkVersionName: u.apkVersionName, apkVersion: u.apkVersion })
    const cvOk = !/失败|error|不一致|不符/i.test(env.checkVersionLog) && !/失败|error|不一致/i.test(env.checkVersionLog)
    assert(cvOk && /通过|一致|ok|pass/i.test(env.checkVersionLog), 'npm run check-version 通过', env.checkVersionLog)
    // APK 包元数据（任务口径：2.1.5-beta.12 / 2025，41,853,922 B，sha256 c977a78e…c07c2aa）
    const apk = u.packages?.apk || {}
    assert(String(apk.url || '').includes('beta.12') || String(apk.url || '').includes('2025'), 'updates/version.json packages.apk.url 指向 beta.12/2025 包', apk)
    assert(apk.size === 41853922 && /^c977a78e/i.test(String(apk.sha256 || '')) && /c07c2aa$/i.test(String(apk.sha256 || '')), 'updates/version.json packages.apk 的大小与 sha256 与任务提供 APK 一致（41,853,922 B / c977a78e…c07c2aa）', { actualSize: apk.size, actualSha: apk.sha256, expectedSize: 41853922, expectedShaPrefix: 'c977a78e', expectedShaSuffix: 'c07c2aa' })
    await shot(page, 'round1/01-profile-about.png')
  })
  await ctx.close()
}

// ============ 2. DEF-03 离线占位/重试 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B12-R1-2', 'DEF-03：断网首开未见藏品详情→本地占位+「图片加载失败/重试」；离线重试不空白；联网重试回实时 3D', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(400)
    await seedState(page, { collection: { owned: ['his-004', 'his-005'], fragments: 10, exclusive: {} } }); await sleep(500)
    await page.close()
    const p2 = await ctx.newPage(); await instrumentContexts(p2); round.attachListeners(p2, round)
    const errStart = round.consoleErrors.length, respStart = round.failedResponses.length, reqStart = round.failedRequests.length
    await gotoHash(p2, '#/packageQuiz/collection/collection'); await p2.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(700)
    const target = COLL.items.find((x) => x.id === 'his-004')
    const snap = () => p2.evaluate(() => {
      const root = document.querySelector('.collection-detail-stage .collection-object-image')
      const img = root ? root.querySelector('img') : null
      const retry = root ? root.querySelector('.collection-object-image__retry') : null
      const slot = document.querySelector('.collection-detail .collection-live-slot')
      return {
        cls: root ? root.className : '', rootVisible: root ? getComputedStyle(root).display !== 'none' : false, imgVisible: img ? getComputedStyle(img).display !== 'none' : false,
        imgSrcHead: (img?.getAttribute('src') || '').slice(0, 28), imgNaturalWidth: img?.naturalWidth || 0,
        retryVisible: retry ? getComputedStyle(retry).display !== 'none' : false, retryText: retry ? retry.innerText.replace(/\n/g, ' | ') : '',
        liveReady: Boolean(slot && slot.classList.contains('is-ready')), canvasCount: document.querySelectorAll('.collection-detail canvas').length,
        name: (document.querySelector('.collection-detail .cd-name')?.textContent || '').trim(),
        switchText: document.body.innerText.includes('实时 3D'), ctx: { ...window.__ctxStats }
      }
    })
    await ctx.setOffline(true)
    let off = null, retryOff = null, on = null
    try {
      await cellByName(p2, target.name).click()
      await p2.locator('.collection-detail').waitFor({ timeout: 6000 })
      await waitFor(p2, async () => (await snap()).cls.includes('is-local-fallback'), { timeout: 5000 })
      await sleep(350)
      off = await snap()
      await shot(p2, 'round1/02-def03-offline-local-placeholder.jpg', { quality: 72 })
      assert(off.cls.includes('is-local-fallback'), '断网加载失败后切到本地占位态 is-local-fallback', { cls: off.cls })
      assert(off.imgSrcHead.startsWith('data:image/webp') && off.imgNaturalWidth === 192 && off.imgVisible, '本地占位图为内联 data:image/webp，实际渲染 192px（不空白）', { src: off.imgSrcHead, nw: off.imgNaturalWidth, visible: off.imgVisible })
      assert(off.retryVisible && /图片加载失败/.test(off.retryText) && /重试/.test(off.retryText), '显示「图片加载失败 / 重试」', { text: off.retryText })
      assert(off.liveReady === false && off.canvasCount === 0 && off.ctx.created === off.ctx.lost, 'GLB 失败后 canvas 释放、上下文平衡', { ctx: off.ctx, canvas: off.canvasCount })
      // 离线重试：仍必须停在占位+重试，不空白
      await p2.locator('.collection-object-image__retry').click(); await sleep(900)
      retryOff = await snap()
      await shot(p2, 'round1/03-def03-offline-retry.jpg', { quality: 72 })
      assert(retryOff.cls.includes('is-local-fallback') && retryOff.imgNaturalWidth === 192 && retryOff.retryVisible, '离线重试后仍显示本地占位图与重试（不空白）', { nw: retryOff.imgNaturalWidth, retry: retryOff.retryText })
      assert(retryOff.canvasCount === 0 && retryOff.ctx.created === retryOff.ctx.lost, '离线重试后 canvas=0 且上下文平衡', retryOff.ctx)
    } finally {
      await ctx.setOffline(false)
    }
    // 恢复网络点击重试 → 实时 3D
    const okClick = await p2.locator('.collection-object-image__retry').isVisible().catch(() => false)
    if (okClick) await p2.locator('.collection-object-image__retry').click()
    const ready = await waitFor(p2, async () => (await snap()).liveReady === true, { timeout: 10000 })
    await sleep(400)
    on = await snap()
    await shot(p2, 'round1/04-def03-online-retry-live.jpg', { quality: 72 })
    assert(ready === true && on.liveReady, '恢复网络点击重试后回到实时 3D', { ready, on })
    assert(on.canvasCount === 1 && on.rootVisible === false && on.retryVisible === false, '实时 3D 就绪后占位层隐藏、单 canvas', { canvas: on.canvasCount, rootVisible: on.rootVisible, retryVisible: on.retryVisible })
    assert(on.switchText === false, '无实时 3D 开关文案')
    await closeDetail(p2); await sleep(350)
    const closed = await p2.evaluate(() => ({ canvas: document.querySelectorAll('.collection-detail canvas').length, ctx: { ...window.__ctxStats } }))
    assert(closed.canvas === 0 && closed.ctx.created === closed.ctx.lost, '关闭后上下文释放', closed)
    const injected = { consoleErrors: round.consoleErrors.splice(errStart).map((e) => e.text), failedResponses: round.failedResponses.splice(respStart).map((e) => ({ status: e.status, url: e.url })), failedRequests: round.failedRequests.splice(reqStart).map((e) => ({ error: e.error, url: e.url })) }
    item.detail = { target: target.name, off, retryOff, on, closed, expectedInjected: injected }
    await p2.close()
  })
  await ctx.close()
}

// ============ 3. 阴影 + 弱网 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  let page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B12-R1-3', '阴影：实时 3D 地面投影（调试指标 + 4 件截图）与 768 静态图对比', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(350)
    const ids = ['his-001', 'his-005', 'his-009', 'che-020']
    await seedState(page, { collection: { owned: ids, fragments: 20, exclusive: {} } }); await sleep(450)
    await page.close(); page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
    await gotoHash(page, '#/packageQuiz/collection/collection'); await page.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(600)
    // 展开全部以便访问 che-020
    for (let i = 0; i < 5; i += 1) {
      await page.evaluate((idx) => { const s = document.querySelectorAll('.collection-section')[idx]; if (s && !s.querySelector('.collection-grid')) s.querySelector('.collection-section-head')?.click() }, i)
      await sleep(120)
      await page.evaluate((idx) => { document.querySelectorAll('.collection-section')[idx]?.querySelector('.collection-more')?.click() }, i)
      await sleep(120)
    }
    await sleep(500)
    const results = []
    for (const id of ids) {
      const it = COLL.items.find((x) => x.id === id)
      await cellByName(page, it.name).scrollIntoViewIfNeeded()
      await cellByName(page, it.name).click()
      await page.locator('.collection-detail').waitFor({ timeout: 6000 })
      const ready = await waitFor(page, async () => (await page.locator('.collection-live-slot.is-ready').count()) > 0, { timeout: 10000 })
      await sleep(500)
      const data = await page.evaluate(() => ({ dbg: window.__collection3dDebug ? window.__collection3dDebug() : null, sample: window.__collection3dSample ? window.__collection3dSample() : null }))
      const d = data.dbg || {}, s = data.sample || {}
      results.push({ id, name: it.name, ready, shadow: d.shadow || null, canvasRect: s && s.width ? { w: s.width, h: s.height } : null, sampleShadow: s.shadow || null, model: s.model || null, glError: s.glError })
      assert(ready === true, `[${id}] 实时 3D 就绪`)
      assert(d.shadow && d.shadow.enabled === true && d.shadow.groundVisible === true && d.shadow.casters > 0 && d.shadow.mapSize >= 512, `[${id}] 阴影启用/地面可见/有投射体`, d.shadow)
      assert(d.shadow && Math.abs(d.shadow.opacity - 0.16) < 0.02 && d.shadow.type === 1, `[${id}] 阴影类型 PCFSoft & opacity≈0.16`, { type: d.shadow?.type, opacity: d.shadow?.opacity })
      assert(s.shadow && s.shadow.pixels > 300 && s.shadow.ratio >= 0.01 && s.shadow.ratio <= 0.06 && s.shadow.alphaAvg >= 15 && s.shadow.alphaAvg <= 80, `[${id}] 画布采样检测到地面投影像素`, s.shadow)
      assert(s.shadow && s.shadow.lowerRightRatio >= 0.5 && (s.shadow.touchesEdge === false || id === 'his-005'), `[${id}] 投影位于右下方且不出画布`, { lr: s.shadow?.lowerRightRatio, edge: s.shadow?.touchesEdge })
      assert(s.model && s.model.touchesEdge === false && Math.abs((s.content?.centerX ?? 0) - 0.5) <= 0.12 && Math.abs((s.content?.centerY ?? 0) - 0.5) <= 0.12, `[${id}] 模型居中不出界`, { model: s.model, content: s.content })
      assert(s.glError === 0, `[${id}] 无 GL 错误`, { glError: s.glError })
      await shot(page, `round1/shadow-live-${id}.jpg`, { quality: 74 })
      await closeDetail(page); await sleep(250)
    }
    const allShadow = results.every((r) => r.shadow && r.shadow.enabled && r.sampleShadow && r.sampleShadow.pixels > 300)
    assert(allShadow, '4 件均检测到地面投影', results.map((r) => ({ id: r.id, ratio: r.sampleShadow?.ratio, alphaAvg: r.sampleShadow?.alphaAvg, pixels: r.sampleShadow?.pixels })))
    item.detail = { results }
  })

  await round.check('B12-R1-4', '阴影对比：768 静态图的投影观感对照（同 4 件，GLB 注入失败显示静态图）', async (assert, item) => {
    const ctxS = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
    const ps = await ctxS.newPage(); await instrumentContexts(ps); round.attachListeners(ps, round)
    const ids = ['his-001', 'his-005', 'his-009', 'che-020']
    await gotoHash(ps, '#/pages/index/index'); await waitHome(ps); await sleep(300)
    await seedState(ps, { collection: { owned: ids, fragments: 20, exclusive: {} } }); await sleep(450)
    await ps.close()
    const p3 = await ctxS.newPage(); await instrumentContexts(p3); round.attachListeners(p3, round)
    const errStart = round.consoleErrors.length, respStart = round.failedResponses.length
    await p3.route('**/static/collection-3d/v1.1/models/*.glb', (route) => route.abort('failed').catch(() => {}))
    await gotoHash(p3, '#/packageQuiz/collection/collection'); await p3.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(600)
    for (let i = 0; i < 5; i += 1) {
      await p3.evaluate((idx) => { const s = document.querySelectorAll('.collection-section')[idx]; if (s && !s.querySelector('.collection-grid')) s.querySelector('.collection-section-head')?.click() }, i)
      await sleep(100); await p3.evaluate((idx) => { document.querySelectorAll('.collection-section')[idx]?.querySelector('.collection-more')?.click() }, i); await sleep(100)
    }
    await sleep(400)
    const items = []
    for (const id of ids) {
      const it = COLL.items.find((x) => x.id === id)
      await cellByName(p3, it.name).scrollIntoViewIfNeeded(); await cellByName(p3, it.name).click()
      await p3.locator('.collection-detail').waitFor({ timeout: 6000 })
      const fell = await waitFor(p3, async () => (await p3.locator('.collection-detail canvas').count()) === 0 && (await p3.evaluate(() => { const e = document.querySelector('.collection-detail-stage .collection-object-image'); return e ? getComputedStyle(e).display !== 'none' && (e.querySelector('img')?.naturalWidth || 0) >= 512 : false })), { timeout: 12000 })
      await sleep(300)
      const info = await p3.evaluate(() => { const img = document.querySelector('.collection-detail-stage img'); return { nw: img?.naturalWidth || 0, src: (img?.getAttribute('src') || '').split('/').slice(-1)[0] } })
      items.push({ id, fell, ...info })
      assert(fell === true && info.nw >= 512, `[${id}] 静态 768 图正常显示`, { fell, info })
      await shot(p3, `round1/shadow-static-${id}.jpg`, { quality: 74 })
      await p3.locator('.collection-detail > .collection-detail-btn').click(); await sleep(250)
    }
    const injected = { consoleErrors: round.consoleErrors.splice(errStart).map((e) => e.text), failedResponses: round.failedResponses.splice(respStart).map((e) => ({ status: e.status, url: e.url })) }
    item.detail = { items, expectedInjected: injected }
    await ctxS.close()
  })

  await round.check('B12-R1-5', '弱网 480kbps/120ms：首开 his-001 在 18 秒内成功出实时 3D', async (assert, item) => {
    const ctxW = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
    const pw = await ctxW.newPage(); await instrumentContexts(pw); round.attachListeners(pw, round)
    const glb = []; pw.on('request', (r) => { if (r.url().endsWith('/models/his-001.glb')) glb.push(Date.now()) })
    await gotoHash(pw, '#/packageQuiz/collection/collection', 'commit')
    await pw.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('#app')?.__vue_app__), null, { timeout: 30000 })
    await pw.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const user = pinia._s.get('user')
      user.companionCollection = { ...(user.companionCollection || {}), owned: ['his-001'], fragments: 72, exclusive: {} }
      if (user.saveToStorage) user.saveToStorage()
    })
    await pw.waitForFunction(() => (document.querySelector('.collection-name')?.textContent || '').trim() === '燧石火种', null, { timeout: 15000 })
    await sleep(300)
    const cdp = await ctxW.newCDPSession(pw)
    await cdp.send('Network.enable')
    const bps = Math.round((480 * 1024) / 8)
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 120, downloadThroughput: bps, uploadThroughput: bps })
    const t0 = Date.now()
    await pw.evaluate(() => { const c = [...document.querySelectorAll('.collection-cell')].find((x) => (x.querySelector('.collection-name')?.textContent || '').trim() === '燧石火种'); c?.click() })
    await pw.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 6000, polling: 50 })
    await sleep(800)
    const during = await pw.evaluate(() => { const root = document.querySelector('.collection-detail-stage .collection-object-image'); const img = root?.querySelector('img'); const slot = document.querySelector('.collection-detail .collection-live-slot'); return { staticVisible: root ? getComputedStyle(root).display !== 'none' : false, imgNw: img?.naturalWidth || 0, ready: Boolean(slot?.classList.contains('is-ready')), canvas: document.querySelectorAll('.collection-detail canvas').length } })
    await shot(pw, 'round1/05-weaknet-480kbps-loading.jpg', { quality: 68 })
    let outcome = 'pending'
    while (Date.now() - t0 < 24000) {
      const st = await pw.evaluate(() => { const modal = document.querySelector('.collection-detail'); const slot = modal?.querySelector('.collection-live-slot'); return { ready: Boolean(slot && slot.classList.contains('is-ready')), ctx: { ...window.__ctxStats }, canvas: modal ? modal.querySelectorAll('canvas').length : 0 } })
      if (st.ready) { outcome = 'live'; break }
      await sleep(100)
    }
    const elapsed = Date.now() - t0
    await sleep(400)
    const after = await pw.evaluate(() => ({ ready: Boolean(document.querySelector('.collection-detail .collection-live-slot')?.classList.contains('is-ready')), canvas: document.querySelectorAll('.collection-detail canvas').length, shadowEnabled: window.__collection3dDebug ? Boolean(window.__collection3dDebug()?.shadow?.enabled) : null, imgDisp: document.querySelector('.collection-detail-stage .collection-object-image') ? getComputedStyle(document.querySelector('.collection-detail-stage .collection-object-image')).display : '' }))
    await shot(pw, 'round1/06-weaknet-480kbps-live.jpg', { quality: 68 })
    assert(outcome === 'live' && after.ready === true, '480kbps 下成功出实时 3D（非回退）', { outcome, elapsed, after })
    assert(elapsed <= 18000, '点击到实时 3D 就绪 ≤18s', { elapsedMs: elapsed })
    assert(during.staticVisible === true && during.ready === false, '弱网加载期间占位层可见且尚未就绪', during)
    assert(after.canvas === 1 && after.shadowEnabled === true, '弱网就绪后单 canvas 且阴影启用', after)
    await sleep(100)
    await pw.locator('.collection-detail > .collection-detail-btn').click(); await sleep(400)
    const closed = await pw.evaluate(() => ({ canvas: document.querySelectorAll('.collection-detail canvas').length, ctx: { ...window.__ctxStats } }))
    assert(closed.canvas === 0 && closed.ctx.created === closed.ctx.lost, '弱网关闭后上下文平衡', closed)
    item.detail = { outcome, elapsedMs: elapsed, glbRequests: glb.length, during, after, closed }
    await ctxW.close()
  })
  await ctx.close()
}

// ============ 4. 成就系统：数据/锁定/商店/发放/老档 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B12-R1-6', '成就数据契约：23 成就 / 100 绑定 / 14 审核件 / mor-007 隐藏', async (assert, item) => {
    const defs = ACH.defs
    const rewardIds = defs.flatMap((d) => d.rewardItemIds)
    assert(defs.length === 23, '23 个星芽装扮成就', { count: defs.length })
    assert(rewardIds.length === 100 && new Set(rewardIds).size === 100, '23 个成就共绑定 100 件且不重复', { total: rewardIds.length, unique: new Set(rewardIds).size })
    assert(BOUND.length === 100, '服饰目录中 100 件带 achievement 绑定', { bound: BOUND.length })
    assert(defs.every((d) => d.rewardItemIds.length >= 4 && d.rewardItemIds.length <= 5), '每个成就 4–5 件奖励', defs.map((d) => d.id + ':' + d.rewardItemIds.length))
    assert(REVIEW.length === 14, '审核中内容件 14 件', { count: REVIEW.length, ids: REVIEW.map((x) => x.id) })
    const holdAch = defs.filter((d) => d.contentHold)
    assert(holdAch.length === 3 && holdAch.reduce((a, d) => a + d.rewardItemIds.length, 0) === 14, '14 件审核件分属 3 个成就', holdAch.map((d) => d.id + ':' + d.rewardItemIds.length))
    const mor = META.all.find((x) => x.id === 'cw4-clip-flag')
    assert(mor && mor.contentHold === true && mor.achievement === 'ach-content-civic-law-review' && mor.shelfHidden !== false, 'mor-007 属于内容审核件并由法治成就绑定', mor)
    await gotoHash(page, '#/packageQuiz/achievements/achievements')
    await page.locator('.series-chip').first().waitFor({ timeout: 15000 }); await sleep(500)
    const chip = page.locator('.series-chip').filter({ hasText: '星芽装扮' }).first()
    await chip.scrollIntoViewIfNeeded(); await chip.click(); await sleep(450)
    const tiles = await page.evaluate(() => [...document.querySelectorAll('.tile')].map((t) => ({ name: t.querySelector('.name')?.textContent.trim(), locked: t.classList.contains('locked'), state: t.querySelector('.state')?.textContent.trim(), num: t.querySelector('.num')?.textContent.trim(), detail: t.querySelector('.detail')?.textContent.trim(), tag: t.querySelector('.tag')?.textContent.trim(), tagColor: t.querySelector('.tag') ? getComputedStyle(t.querySelector('.tag')).color : '', rewards: [...t.querySelectorAll('.reward-chip')].map((r) => ({ t: r.textContent.trim(), cls: r.className })) })))
    const byName = new Map(tiles.map((t) => [t.name, t]))
    item.detail = { tilesCount: tiles.length, locked: tiles.filter((t) => t.locked).length, sample: ['开学新装扮', '稳准第一步', '严谨学者', '三百星远征', '法治与公共记忆·审核后发放'].map((n) => byName.get(n)) }
    assert(tiles.length === 23, '成就页「星芽装扮」渲染 23 张卡', { tiles: tiles.length })
    assert(tiles.filter((t) => t.locked).length === 23, '新存档 23 张全部初始锁定', { locked: tiles.filter((t) => t.locked).length })
    const steady = byName.get('稳准第一步'); const rigor = byName.get('严谨学者'); const myth = byName.get('三百星远征'); const civic = byName.get('法治与公共记忆·审核后发放')
    assert(steady && steady.num === '0/100' && /首通 0\/100 题/.test(steady.detail) && /75%/.test(steady.detail), '「稳准第一步」双条件进度：0/100 题 · 正确率 0%（≥75%）', steady)
    assert(rigor && rigor.num === '0/500' && /首通 0\/500 题/.test(rigor.detail) && /90%/.test(rigor.detail), '「严谨学者」双条件进度：0/500 题 · 正确率 0%（≥90%）', rigor)
    assert(myth && myth.tag === '神话' && myth.tagColor === 'rgb(184, 50, 128)' && myth.num === '0/300', '「三百星远征」神话品质/颜色/0/300', myth)
    assert(civic && civic.rewards.length === 5 && civic.rewards.every((r) => r.cls.includes('pending') && /审核中/.test(r.t)), '审核成就 5 件奖励均标「审核中」', civic?.rewards)
    assert(tiles.every((t) => t.rewards.every((r) => !r.cls.includes('owned'))), '初始无任何奖励显示已拥有')
    await shot(page, 'round1/07-achievement-wall-locked.jpg', { quality: 70 })
  })

  await round.check('B12-R1-7', '成就锁定态：货架/商店标签与 mor-007 不可见不可购买', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
    await seedState(page, { coins: 10000 }); await sleep(350)
    await gotoHash(page, '#/packageQuiz/companion/companion'); await waitCompanion(page); await sleep(500)
    const shelf = await page.evaluate(() => [...document.querySelectorAll('.partner-chip')].map((c) => ({ name: (c.querySelector('.partner-chip-name')?.textContent || '').trim(), state: (c.querySelector('.partner-chip-state')?.textContent || '').trim() })))
    const sMap = new Map(shelf.map((c) => [c.name, c.state]))
    const shelfMissing = []; const shelfBad = []
    for (const it of BOUND) {
      if (it.id === 'cw4-clip-flag') { if (sMap.has(it.name)) shelfMissing.push('mor-007 不应可见'); continue }
      if (!sMap.has(it.name)) { shelfMissing.push(it.id + ':' + it.name); continue }
      const exp = it.contentHold ? '内容审核中' : '成就解锁'
      if (sMap.get(it.name) !== exp) shelfBad.push({ id: it.id, actual: sMap.get(it.name), expected: exp })
    }
    assert(shelfMissing.length === 0, '货架含 99 件可见绑定件且无 mor-007', { shelfMissing })
    assert(shelfBad.length === 0, '货架标签：86 件正常=成就解锁、13 件审核=内容审核中', { shelfBad: shelfBad.slice(0, 8), count: shelfBad.length })
    await shot(page, 'round1/08-shelf-achievement-locked.jpg', { quality: 70 })

    await gotoHash(page, '#/pages/profile/profile'); await page.locator('.shop-entry').waitFor({ timeout: 15000 }); await page.locator('.shop-entry').click(); await page.locator('.shop-layer').waitFor({ timeout: 10000 }); await sleep(500)
    const rows = await page.evaluate(() => [...document.querySelectorAll('.shop-layer .shop-row')].map((r) => ({ name: (r.querySelector('.shop-row-name')?.textContent || '').trim(), btn: (r.querySelector('.shop-btn-state')?.textContent || '').trim(), owned: (r.querySelector('.shop-row-owned')?.textContent || '').trim(), price: (r.querySelector('.shop-row-price-num')?.textContent || '').trim() })))
    const rMap = new Map(rows.map((r) => [r.name, r]))
    const shopMissing = []; const shopBad = []
    for (const it of BOUND) {
      if (it.id === 'cw4-clip-flag') { if (rMap.has(it.name)) shopMissing.push('mor-007 不应在商店'); continue }
      const row = rMap.get(it.name)
      if (!row) { shopMissing.push(it.id + ':' + it.name); continue }
      if (it.contentHold) { if (row.btn !== '审核中' || !/内容审核中/.test(row.owned)) shopBad.push({ id: it.id, row }) }
      else if (row.btn !== '成就解锁' || !/成就/.test(row.owned)) shopBad.push({ id: it.id, row })
    }
    assert(shopMissing.length === 0, '商店含 99 件可见绑定件且无 mor-007', { shopMissing })
    assert(shopBad.length === 0, '商店按钮/状态：正常件「成就解锁」、审核件「审核中/内容审核中」', { shopBad: shopBad.slice(0, 8), count: shopBad.length })
    const bodyNotBuy = BODY_NOT_BUY(rows)
    assert(bodyNotBuy.length === 0, '18 件身体足部件仍为金币购买', { bodyNotBuy })
    // 点击正常/审核件均不扣款、不入库
    const before = await readState(page)
    for (const id of ['ah1-clip-music', 'cw2-clip-constitution']) {
      const it = META.all.find((x) => x.id === id)
      const row = rowByName(page, it.name); await row.scrollIntoViewIfNeeded(); await row.locator('.shop-btn').click(); await sleep(200)
    }
    const after = await readState(page)
    assert(after.coins === before.coins && !after.owned.includes('ah1-clip-music') && !after.owned.includes('cw2-clip-constitution'), '点击成就解锁/审核中商店行不扣款不入库', { before: before.coins, after: after.coins })
    const api = await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const user = pinia._s.get('user'); const s0 = JSON.stringify({ c: user.coins, o: user.companionOutfits?.owned || [] })
      const r1 = user.buyPartnerLayer('hairClip', 'ah1-clip-music')
      const r2 = user.buyPartnerLayer('hairClip', 'cw4-clip-flag')
      const r3 = user.wearPartnerLayer('hairClip', 'cw2-clip-constitution', true)
      const s1 = JSON.stringify({ c: user.coins, o: user.companionOutfits?.owned || [] })
      return { r1, r2, r3, unchanged: s0 === s1 }
    })
    assert(!api.r1.ok && !api.r2.ok && !api.r3.ok && api.unchanged, 'API：成就未解锁件/mor-007 不可购买、审核件不可强制穿戴', api)
    await shot(page, 'round1/09-shop-achievement-locked.jpg', { quality: 70 })
    item.detail = { shelfCount: shelf.length, shelfMissing, shelfBad, shopRows: rows.length, shopMissing, shopBad, api, sample: { music: rMap.get('音符发夹'), law: rMap.get('宪法书签流苏发夹') } }
  })
  await ctx.close()
}

function BODY_NOT_BUY(rows) {
  const bodyNames = new Set(META.all.filter((x) => x.batch === 'apparel-body').map((x) => x.name))
  return rows.filter((r) => bodyNames.has(r.name) && r.btn !== '购买').map((r) => r.name + ':' + r.btn)
}

// 成就达成发放 / 24h? 使用进度注入触发 home onShow 补算
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B12-R1-8', '成就达成：达成前锁定→补算闩锁→普通 13 件发放；审核 4 件只闩锁不发放；不重复', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(400)
    const lvl = {}
    for (let c = 1; c <= 10; c += 1) for (let l = 1; l <= 3; l += 1) lvl[`${c}-${l}`] = { stars: 1, bestScore: 60, completed: true }
    const tenCol = COLL.items.slice(0, 10).map((x) => x.id)
    await page.evaluate(({ lvl, tenCol }) => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user'); const store = pinia._s.get('game')
      user.coins = 500; user.exp = 120; user.totalAnswered = 30; user.totalCorrect = 20
      user.companionCollection = { ...(user.companionCollection || {}), owned: tenCol, fragments: 120, exclusive: {} }
      user.companionOutfits = { ...(user.companionOutfits || {}), owned: [], layers: {}, outfitRefunds: {} }
      store.achievements = []; store.achievementItemRewardPaid = []; store.levelProgress = lvl; store.unlockedLevels = Object.keys(lvl)
      user.saveToStorage(); store.saveToStorage()
    }, { lvl, tenCol })
    await sleep(500)
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1800)
    const st = await readState(page)
    const defs = ACH.defs; const byId = new Map(defs.map((d) => [d.id, d]))
    const expectedNormal = ['ach-first-answers', 'ach-fragments-120', 'ach-first-ten-collectibles']
    const expectedHold = ['ach-content-bronze-review']
    const expectedItems = expectedNormal.flatMap((id) => byId.get(id).rewardItemIds)
    const holdItems = byId.get('ach-content-bronze-review').rewardItemIds
    const expLedger = expectedNormal.flatMap((id) => byId.get(id).rewardItemIds.map((it) => `${id}:${it}`))
    item.detail = { achievements: st.achievements, ownedCount: st.owned.length, ledger: st.achievementItemRewardPaid, coins: st.coins, exp: st.exp }
    assert(st.achievements.includes('ach-content-bronze-review'), '内容审核成就达成后已闩锁（achievements 记录）', st.achievements)
    assert(expectedNormal.every((id) => st.achievements.includes(id)), '3 个普通成就（30题/120残片/10藏品）已闩锁', st.achievements)
    assert(!st.achievements.includes('first_blood') && !st.achievements.includes('total_100'), '未顺带发放旧成就', st.achievements)
    assert(expectedItems.every((id) => st.owned.includes(id)), '普通成就奖励 13 件全部发放入库', { missing: expectedItems.filter((id) => !st.owned.includes(id)) })
    const extraOwned = st.owned.filter((id) => !expectedItems.includes(id)); assert(extraOwned.length <= 1 && extraOwned.every((id) => id === 'hat-graduate'), 'owned=13 件奖励（+默认初始件 hat-graduate，若存在）', { extraOwned, ownedCount: st.owned.length })
    assert(holdItems.every((id) => !st.owned.includes(id)), '审核成就 4 件达成后仍不发放', { holdItems })
    assert(expLedger.every((k) => st.achievementItemRewardPaid.includes(k)) && st.achievementItemRewardPaid.length === 13, '发放账本 13 条与普通奖励一致', { ledger: st.achievementItemRewardPaid })
    assert(holdItems.every((id) => !st.achievementItemRewardPaid.some((k) => k.endsWith(':' + id))), '审核 4 件不写发放账本')
    assert(st.coins === 500 && st.exp === 120, '成就发放不改动金币/经验', { coins: st.coins, exp: st.exp })
    // 二次刷新不重复
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1600)
    const st2 = await readState(page)
    assert(st2.owned.length === st.owned.length && st2.achievementItemRewardPaid.length === 13 && new Set(st2.achievementItemRewardPaid).size === 13, '二次进入不重复发放（owned 数不变、账本仍 13 且去重）', { owned: st2.owned.length, ledger: st2.achievementItemRewardPaid.length })
    assert(st2.coins === 500 && st2.exp === 120 && st2.achievements.length === st.achievements.length, '二次进入不改金币/经验/成就数', { achievements: st2.achievements.length })

    // 成就页展示
    await gotoHash(page, '#/packageQuiz/achievements/achievements'); await page.locator('.series-chip').first().waitFor({ timeout: 15000 }); await sleep(500)
    await page.locator('.series-chip').filter({ hasText: '星芽装扮' }).first().click(); await sleep(500)
    const tiles = await page.evaluate(() => [...document.querySelectorAll('.tile')].map((t) => ({ name: t.querySelector('.name')?.textContent.trim(), state: t.querySelector('.state')?.textContent.trim(), detail: t.querySelector('.detail')?.textContent.trim(), unlocked: t.classList.contains('unlocked'), rewards: [...t.querySelectorAll('.reward-chip')].map((r) => ({ t: r.textContent.trim(), cls: r.className })) })))
    const tMap = new Map(tiles.map((t) => [t.name, t]))
    const normalNames = expectedNormal.map((id) => byId.get(id).name); const normalTiles = tiles.filter((t) => normalNames.includes(t.name))
    item.detail.achievementPage = tiles.filter((t) => t.unlocked || t.state !== '未获得').map((t) => ({ name: t.name, state: t.state, detail: t.detail, rewards: t.rewards.map((r) => r.cls) }))
    assert(normalTiles.length === 3 && normalTiles.every((t) => t.state === '已获得' && t.rewards.every((r) => r.cls.includes('owned'))), '普通成就卡显示已获得且奖励已拥有', normalTiles.map((t) => ({ n: t.name, s: t.state })))
    const holdTile = tiles.find((t) => t.name === '科举与人才选拔·审核后发放' || (t.rewards || []).some((r) => /审核中/.test(r.t)) && t.state === '内容审核中')
    assert(holdTile && holdTile.state === '内容审核中' && holdTile.detail.includes('进度已达成 · 内容审核中') && holdTile.rewards.every((r) => r.cls.includes('pending') && /审核中/.test(r.t)), '内容审核成就卡显示「内容审核中」且奖励未拥有', holdTile)
    await shot(page, 'round1/10-achievement-wall-after-grant.jpg', { quality: 70 })

    // 货架：已发放件可穿戴，审核件仍锁定不可拥有
    await gotoHash(page, '#/packageQuiz/companion/companion'); await waitCompanion(page); await sleep(500)
    const grantedName = META.all.find((x) => x.id === 'ah1-clip-music')?.name
    const holdName = META.all.find((x) => x.id === 'cw2-clip-constitution')?.name
    const chipG = chipByName(page, grantedName); await chipG.scrollIntoViewIfNeeded()
    const stG = (await chipG.locator('.partner-chip-state').innerText()).trim()
    await chipG.click(); await sleep(700)
    const afterWear = await readState(page)
    assert(/已拥有|穿戴|使用中/.test(stG) && afterWear.layers.hairClip === 'ah1-clip-music', `已发放件「${grantedName}」货架已拥有且可穿戴`, { stG, top: afterWear.layers.hairClip })
    const chipH = chipByName(page, holdName); await chipH.scrollIntoViewIfNeeded()
    const beforeHold = await readState(page)
    const stH = (await chipH.locator('.partner-chip-state').innerText()).trim()
    await chipH.click(); await sleep(450)
    const tryH = await page.locator('.partner-trybar').innerText().catch(() => '')
    const buyBtn = page.locator('.partner-trybar').getByText('全部购买', { exact: true })
    if (await buyBtn.count()) await buyBtn.first().click()
    await sleep(500)
    const afterHold = await readState(page)
    const toastH = await page.locator('uni-toast, .uni-toast').allTextContents().catch(() => [])
    assert(stH === '内容审核中' && tryH.length > 0 && afterHold.coins === beforeHold.coins && !afterHold.owned.includes('cw2-clip-constitution'), '审核件货架仍锁定：点「全部购买」被拒绝，不入库不扣款', { stH, tryH, toastH })
    if (await page.locator('.partner-trybar-cancel').isVisible().catch(() => false)) await page.locator('.partner-trybar-cancel').click()
    assert((await readState(page)).owned.every((id) => !REVIEW.some((r) => r.id === id)), '14 件审核件仍未进入 owned')
    await shot(page, 'round1/11-shelf-after-grant.jpg', { quality: 70 })
  })
  await ctx.close()
}

// 老存档首次进入补算补发且不重复
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await seedLegacySave(page, {
    user: {
      userId: 'qa_old_b12', nickname: '老玩家', coins: 500, level: 5, exp: 430, totalAnswered: 30, totalCorrect: 20,
      companionCollection: { owned: ['his-001'], fragments: 0, exclusive: {} },
      companionOutfits: { owned: ['history-robe', 'top-robe'], layers: { top: 'top-robe' }, outfitRefunds: {} }
    },
    game: {
      achievements: ['total_100', 'suit_history'], achievementRewardPaid: ['total_100'],
      levelProgress: { '1-1': { stars: 3, bestScore: 100, completed: true } }, unlockedLevels: ['1-1'],
      answerHistory: [], wrongQuestions: [], questionStats: {}
    },
    study: {}, settings: {}
  })
  await round.check('B12-R1-9', '老存档首次进入：自动补算补发成就（30 题→5 件），保留旧成就/账本/金币，不重复', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(2000)
    const st = await readState(page)
    const def = ACH.defs.find((d) => d.id === 'ach-first-answers')
    const expKeys = def.rewardItemIds.map((id) => `ach-first-answers:${id}`)
    item.detail = { achievements: st.achievements, owned: st.owned.length, ledger: st.achievementItemRewardPaid, coins: st.coins, exp: st.exp }
    assert(st.achievements.includes('total_100') && st.achievements.includes('suit_history'), '旧成就保留（total_100/suit_history）', st.achievements)
    assert(st.achievements.includes('ach-first-answers'), '首次进入补算闩锁 ach-first-answers（30 题）', st.achievements)
    assert(!st.achievements.includes('ach-content-bronze-review') && !st.achievements.includes('ach-fragments-120'), '未达条件成就未被误发', st.achievements)
    assert(def.rewardItemIds.every((id) => st.owned.includes(id)), '补发 5 件音符系列发夹入库', { missing: def.rewardItemIds.filter((id) => !st.owned.includes(id)) })
    assert(st.owned.includes('history-robe') && st.owned.includes('top-robe'), '旧 owned（含 history-robe）保留', st.owned)
    assert((st.achievementRewardPaid || []).includes('total_100') && expKeys.every((k) => st.achievementItemRewardPaid.includes(k)) && st.achievementItemRewardPaid.length === 5, '旧成就金币账本 total_100 保留；新发饰账本 5 条', { old: st.achievementRewardPaid, itemLedger: st.achievementItemRewardPaid })
    assert(st.coins === 500 && st.exp === 430, '补发不改金币/经验', { coins: st.coins, exp: st.exp })
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1800)
    const st2 = await readState(page)
    assert(st2.owned.length === st.owned.length && st2.achievementItemRewardPaid.length === 5 && new Set(st2.achievementItemRewardPaid).size === 5 && (st2.achievementRewardPaid || []).includes('total_100'), '二次启动不重复发放/不重复记账，旧账本保留', { owned: st2.owned.length, ledger: st2.achievementItemRewardPaid.length, old: st2.achievementRewardPaid })
    assert(st2.coins === 500 && st2.exp === 430, '二次启动金币/经验保持不变')
    await shot(page, 'round1/12-legacy-backfill-home.jpg', { quality: 70 })
  })
  await ctx.close()
}

await browser.close()
const saved = saveRound(round, 'round1')
console.log(`ROUND1 saved ${saved.out}`)
console.log(`ROUND1 summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 12).join('\n  '))
