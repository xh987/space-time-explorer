/** 2.1.5 第二轮（B）：100 件收藏详情实时 3D/阴影、GLB 6 种故障、断网占位重试、弱网 480kbps */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, gotoHash, seedState, readState,
  waitFor, waitHome, shot, saveRound, sleep
} from './lib.mjs'

const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const ALL_IDS = COLL.items.map((x) => x.id)
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const round = createRound('reg2b')
await ensureServer()
const browser = await launchBrowser()
const cellBy = (page, name) => page.locator('.collection-cell').filter({ has: page.locator('.collection-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
const closeDetail = async (page) => { await page.locator('.collection-detail-close, [data-action="close-detail"]').first().click(); await waitFor(page, async () => (await page.locator('.collection-detail').count()) === 0, { timeout: 4000 }) }
const expandAll = async (page) => { for (let i = 0; i < 5; i += 1) { await page.evaluate((idx) => { const s = document.querySelectorAll('.collection-section')[idx]; if (s && !s.querySelector('.collection-grid')) s.querySelector('.collection-section-head')?.click() }, i); await sleep(110); await page.evaluate((idx) => { document.querySelectorAll('.collection-section')[idx]?.querySelector('.collection-more')?.click() }, i); await sleep(110) } await sleep(400) }

// ---------- 100 件收藏详情 ----------
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('X215-R2-6', '100 件收藏：列表展开/懒加载 + 逐件详情实时 3D（含阴影/单 canvas/关闭释放）', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(350)
    await seedState(page, { collection: { owned: ALL_IDS, fragments: 999, exclusive: {} } }); await sleep(500)
    await page.close(); const p = await ctx.newPage(); await instrumentContexts(p); round.attachListeners(p, round)
    await gotoHash(p, '#/packageQuiz/collection/collection'); await p.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(600)
    const list0 = await p.evaluate(() => ({ cells: document.querySelectorAll('.collection-cell').length, imgs: document.querySelectorAll('.collection-cell img').length, canvas: document.querySelectorAll('canvas').length }))
    await expandAll(p)
    const list1 = await p.evaluate(() => ({ cells: document.querySelectorAll('.collection-cell').length, names: [...document.querySelectorAll('.collection-cell .collection-name')].map((e) => e.textContent.trim()), canvas: document.querySelectorAll('canvas').length, imgs: document.querySelectorAll('.collection-cell img').length }))
    assert(list0.cells === 9, '首屏仅渲染首学科 9 格', list0)
    assert(list1.cells === 100 && new Set(list1.names).size === 100 && list1.canvas === 0, '展开后 100 格名称唯一且列表无 canvas', { cells: list1.cells, unique: new Set(list1.names).size, canvas: list1.canvas })
    assert(list0.imgs < 100, '顶部未滚动时列表图按需渲染（懒加载）', { renderedAtTop: list0.imgs })
    const maxY = await p.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    const steps = []
    for (const r of [0.25, 0.5, 0.75, 1]) {
      await p.evaluate((y) => window.scrollTo(0, y), Math.round(maxY * r)); await sleep(500)
      // 重负载下懒加载渲染/解码可能超过固定 500ms：最多再等 8s 直到本段可见图渲染完成（不改变懒加载语义）
      await waitFor(p, async () => p.evaluate(() => document.querySelectorAll('.collection-cell img').length === 100), { timeout: 8000, interval: 150 }).catch(() => {})
      steps.push(await p.evaluate((rr) => ({ r: rr, rendered: document.querySelectorAll('.collection-cell img').length, broken: [...document.querySelectorAll('.collection-cell img')].filter((im) => (im.naturalWidth || 0) === 0).length }), r))
      await sleep(250)
    }
    assert(steps[0].rendered > list0.imgs && steps[3].rendered === 100 && steps[3].broken === 0, '滚动逐段懒加载且无破图', { atTop: list0.imgs, steps })
    await p.evaluate(() => window.scrollTo(0, 0)); await sleep(250)

    const results = []; const failures = []; let maxReady = 0; let sumReady = 0
    const subjectShot = new Set()
    for (let i = 0; i < COLL.items.length; i += 1) {
      const it = COLL.items[i]; const t0 = Date.now(); const r = { id: it.id, name: it.name }
      try {
        const cell = cellBy(p, it.name); await cell.scrollIntoViewIfNeeded(); await cell.click()
        await p.locator('.collection-detail').waitFor({ timeout: 5000 })
        await p.waitForFunction((n) => (document.querySelector('.collection-detail .cd-name')?.textContent || '').trim() === n, it.name, { timeout: 3000 })
        const ready = await waitFor(p, async () => (await p.locator('.collection-live-slot.is-ready').count()) > 0, { timeout: 10000 })
        const elapsed = Date.now() - t0; maxReady = Math.max(maxReady, elapsed); sumReady += elapsed
        await sleep(110)
        const s = await p.evaluate(() => {
          const root = document.querySelector('.collection-detail-stage .collection-object-image'); const slot = document.querySelector('.collection-detail .collection-live-slot')
          return { canvas: document.querySelectorAll('.collection-detail canvas').length, rootVisible: root ? getComputedStyle(root).display !== 'none' : null, switchText: document.body.innerText.includes('实时 3D'), shadow: window.__collection3dDebug ? (window.__collection3dDebug()?.shadow || null) : null, sample: window.__collection3dSample ? window.__collection3dSample() : null }
        })
        r.ready = ready; r.elapsed = elapsed; r.canvas = s.canvas; r.shadow = s.shadow ? { enabled: s.shadow.enabled, groundVisible: s.shadow.groundVisible, casters: s.shadow.casters } : null
        if (!ready) failures.push(r.id + ': not ready')
        else if (s.canvas !== 1) failures.push(r.id + ': canvas=' + s.canvas)
        else if (s.rootVisible) failures.push(r.id + ': static not hidden')
        else if (s.switchText) failures.push(r.id + ': switch text')
        if (i % 10 === 0) {
          if (!s.shadow || !s.shadow.enabled || !s.shadow.groundVisible || !(s.shadow.casters > 0)) failures.push(r.id + ': shadow off')
          if (!s.sample || !(s.sample.shadow?.pixels > 250)) failures.push(r.id + ': shadow sample weak')
          r.shadowSample = s.sample?.shadow ? { pixels: s.sample.shadow.pixels, ratio: s.sample.shadow.ratio, alphaAvg: s.sample.shadow.alphaAvg } : null
        }
        if (!subjectShot.has(it.subject)) { subjectShot.add(it.subject); await shot(p, `reg2/collection/detail-${it.subject}-${it.id}.jpg`, { quality: 64 }) }
        assert(ready === true, `[${it.id} ${it.name}] 自动实时 3D`, { elapsed })
        assert(!s.switchText && s.canvas === 1 && s.rootVisible === false, `[${it.id}] 单 canvas/无开关/静态层隐藏`, { canvas: s.canvas, rootVisible: s.rootVisible, sw: s.switchText })
      } catch (e) { r.error = e.message; failures.push(r.id + ': ' + e.message); assert(false, `[${it.id}] 异常`, { e: e.message }) }
      try {
        await closeDetail(p); await sleep(90)
        const c = await p.evaluate(() => ({ canvas: document.querySelectorAll('.collection-detail canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats } }))
        r.released = c.canvas === 0 && c.slots === 0 && c.ctx.created === c.ctx.lost
        if (!r.released) { failures.push(r.id + ': not released ' + JSON.stringify(c)); assert(false, `[${it.id}] 关闭未释放`, c) } else assert(true, `[${it.id}] 关闭释放`, { ctx: c.ctx.created })
      } catch (e) { failures.push(r.id + ': close ' + e.message); assert(false, `[${it.id}] 关闭异常`, { e: e.message }) }
      results.push(r)
    }
    assert(failures.length === 0, '100 件详情全部通过（实时 3D/阴影/释放）', { passed: results.filter((r) => r.ready && r.released).length, failures })
    item.detail = { list0, list1: { cells: list1.cells, unique: new Set(list1.names).size }, lazy: { atTop: list0.imgs, steps }, total: 100, passed: results.filter((r) => r.ready && r.released).length, avgReadyMs: Math.round(sumReady / 100), maxReadyMs: maxReady, failures, shadowSamples: results.filter((r) => r.shadowSample).map((r) => ({ id: r.id, ...r.shadowSample })) }
    await p.close()
  })
  await ctx.close()
}

// ---------- GLB 故障 6 种（含 18s 超时） ----------
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 }, { serviceWorkers: 'block' })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('X215-R2-7', 'GLB 故障 6 种：500/超时 18s/畸形/中断/空包/204 → 回退静态图 + “静态图 · 重试 3D” 并可重试恢复', async (assert, item) => {
    const cases = [{ id: 'his-006', mode: '500' }, { id: 'his-007', mode: 'timeout' }, { id: 'his-008', mode: 'malformed' }, { id: 'his-009', mode: 'abort' }, { id: 'his-010', mode: 'empty200' }, { id: 'his-011', mode: '204' }]
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
    await seedState(page, { collection: { owned: cases.map((c) => c.id), fragments: 30, exclusive: {} } }); await sleep(450)
    await gotoHash(page, '#/packageQuiz/collection/collection'); await page.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(500)
    await page.evaluate(() => document.querySelector('.collection-section .collection-more')?.click()); await sleep(500)
    const snap = () => page.evaluate(() => { const root = document.querySelector('.collection-detail-stage .collection-object-image'); const img = root?.querySelector('img'); const chip = document.querySelector('.collection-live-chip'); const slot = document.querySelector('.collection-detail .collection-live-slot'); const cv = document.querySelector('.collection-detail canvas'); return { rootVisible: root ? getComputedStyle(root).display !== 'none' : false, imgNw: img?.naturalWidth || 0, chipText: chip ? chip.textContent.trim() : '', chipRetry: Boolean(document.querySelector('.collection-live-chip.is-retry')), chipH: chip ? +chip.getBoundingClientRect().height.toFixed(1) : null, ready: Boolean(slot?.classList.contains('is-ready')), canvas: document.querySelectorAll('.collection-detail canvas').length, canvasHidden: cv ? (cv.hidden || getComputedStyle(cv).visibility === 'hidden' || getComputedStyle(cv).display === 'none') : null, name: (document.querySelector('.collection-detail .cd-name')?.textContent || '').trim(), switchText: document.body.innerText.includes('实时 3D'), ctx: { ...window.__ctxStats } } })
    const results = []
    for (const c of cases) {
      const target = COLL.items.find((x) => x.id === c.id); const pattern = `**/static/collection-3d/v1.1/models/${c.id}.glb`; let seen = 0; let timer = null
      const handler = async (route) => { seen += 1; try { if (c.mode === '500') await route.fulfill({ status: 500, body: 'qa 500' }); else if (c.mode === 'timeout') timer = setTimeout(() => route.continue().catch(() => {}), 20000); else if (c.mode === 'malformed') await route.fulfill({ status: 200, contentType: 'application/octet-stream', body: 'NOT-GLB'.repeat(20) }); else if (c.mode === 'abort') await route.abort('failed'); else if (c.mode === 'empty200') await route.fulfill({ status: 200, body: '' }); else if (c.mode === '204') await route.fulfill({ status: 204, body: '' }) } catch (e) {} }
      await page.route(pattern, handler)
      const e0 = round.consoleErrors.length, r0 = round.failedResponses.length, q0 = round.failedRequests.length
      const t0 = Date.now(); const cell = cellBy(page, target.name); await cell.scrollIntoViewIfNeeded(); await cell.click(); await page.locator('.collection-detail').waitFor({ timeout: 5000 })
      await sleep(400)
      const fell = await waitFor(page, async () => { const s = await snap(); return !s.ready && s.canvas === 0 && s.chipRetry }, { timeout: c.mode === 'timeout' ? 21000 : 6000, interval: 120 })
      const elapsed = Date.now() - t0; await sleep(250); const s = await snap()
      if (['500', 'timeout', 'malformed'].includes(c.mode)) await shot(page, `reg2/fault-${c.mode}-${c.id}.png`)
      const expected = { consoleErrors: round.consoleErrors.splice(e0).map((e) => e.text), failedResponses: round.failedResponses.splice(r0).map((e) => ({ status: e.status, url: e.url })), failedRequests: round.failedRequests.splice(q0).map((e) => ({ error: e.error, url: e.url })) }
      await page.unroute(pattern, handler).catch(() => {}); if (timer) clearTimeout(timer)
      results.push({ id: c.id, mode: c.mode, seen, elapsedMs: elapsed, fell, snap: s, expected })
      assert(seen >= 1 && fell === true, `[${c.mode}] 命中注入并回退静态图+重试芯片`, { seen, elapsed, s })
      assert(s.rootVisible === true && s.imgNw >= 512, `[${c.mode}] 静态图完整显示（naturalWidth>=512）`, { rootVisible: s.rootVisible, nw: s.imgNw })
      assert(s.chipText === '静态图 · 重试 3D' && s.chipH === 28, `[${c.mode}] 失败芯片“静态图 · 重试 3D”高 28px`, { t: s.chipText, h: s.chipH })
      assert(s.name === target.name && s.switchText === false, `[${c.mode}] 名称正确/无开关`)
      assert(s.ctx.created === s.ctx.lost, `[${c.mode}] 失败后上下文平衡`, s.ctx)
      if (c.mode === 'timeout') assert(elapsed >= 17500 && elapsed <= 21500, '[timeout] 18s 超时窗口内回退', { elapsed })
      // 解除故障后点重试芯片恢复实时 3D
      await page.evaluate(() => { document.querySelector('[data-action="retry-live"]')?.click() })
      const retried = await waitFor(page, async () => (await page.locator('.collection-live-slot.is-ready').count()) > 0, { timeout: 12000, interval: 120 })
      const afterRetry = await snap()
      assert(retried === true && afterRetry.canvas === 1 && afterRetry.rootVisible === false, `[${c.mode}] 点“重试 3D”后恢复实时 3D`, { retried, afterRetry })
      await closeDetail(page); await sleep(250)
      const closed = await page.evaluate(() => ({ canvas: document.querySelectorAll('.collection-detail canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats } }))
      assert(closed.canvas === 0 && closed.slots === 0 && closed.ctx.created === closed.ctx.lost, `[${c.mode}] 关闭后上下文平衡`, closed)
    }
    item.detail = { results }
  })
  await ctx.close()
}

// ---------- 断网占位/重试（回归） + 弱网 480kbps ----------
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('X215-R2-8', '断网未缓存详情：本地占位+重试不空白；联网重试实时 3D；弱网 480kbps 回归', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
    await seedState(page, { collection: { owned: ['his-004'], fragments: 5, exclusive: {} } }); await sleep(450)
    await page.close(); let p = await ctx.newPage(); await instrumentContexts(p); round.attachListeners(p, round)
    const e0 = round.consoleErrors.length, r0 = round.failedResponses.length, q0 = round.failedRequests.length
    await gotoHash(p, '#/packageQuiz/collection/collection'); await p.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(600)
    const snap = () => p.evaluate(() => { const root = document.querySelector('.collection-detail-stage .collection-object-image'); const img = root?.querySelector('img'); const retry = root?.querySelector('.collection-object-image__retry'); const slot = document.querySelector('.collection-detail .collection-live-slot'); return { cls: root?.className || '', rootVisible: root ? getComputedStyle(root).display !== 'none' : false, nw: img?.naturalWidth || 0, retry: retry ? retry.innerText.replace(/\n/g, '|') : '', retryVisible: retry ? getComputedStyle(retry).display !== 'none' : false, ready: Boolean(slot?.classList.contains('is-ready')), canvas: document.querySelectorAll('.collection-detail canvas').length, ctx: { ...window.__ctxStats } } })
    await ctx.setOffline(true)
    let off, retryOff, on
    try {
      await cellBy(p, '半两钱').click(); await p.locator('.collection-detail').waitFor({ timeout: 6000 })
      await waitFor(p, async () => (await snap()).cls.includes('is-local-fallback'), { timeout: 5000 }); await sleep(300); off = await snap()
      assert(off.cls.includes('is-local-fallback') && off.nw === 192 && off.retryVisible && /图片加载失败/.test(off.retry) && /重试/.test(off.retry), '断网回退到本地占位图+「图片加载失败/重试」', off)
      assert(off.canvas === 0 && off.ctx.created === off.ctx.lost, '断网回退上下文平衡', off.ctx)
      await p.locator('.collection-object-image__retry').click(); await sleep(800); retryOff = await snap()
      assert(retryOff.nw === 192 && retryOff.retryVisible, '离线重试仍为占位+重试（不空白）', retryOff)
    } finally { await ctx.setOffline(false) }
    await p.locator('.collection-object-image__retry').click()
    let rec = await waitFor(p, async () => (await snap()).ready === true, { timeout: 5000 }); await sleep(350)
    if (!rec && (await p.locator('[data-action="retry-live"]').count()) > 0) {
      await p.evaluate(() => { document.querySelector('[data-action="retry-live"]')?.click() })
      rec = await waitFor(p, async () => (await snap()).ready === true, { timeout: 12000 })
    }
    await sleep(350); on = await snap()
    assert(rec === true && on.canvas === 1 && on.rootVisible === false, '联网重试恢复实时 3D', on)
    await closeDetail(p); await sleep(250)
    const closed = await p.evaluate(() => ({ canvas: document.querySelectorAll('.collection-detail canvas').length, ctx: { ...window.__ctxStats } }))
    assert(closed.canvas === 0 && closed.ctx.created === closed.ctx.lost, '关闭后上下文平衡', closed)
    const injected = { consoleErrors: round.consoleErrors.splice(e0).map((e) => e.text), failedResponses: round.failedResponses.splice(r0).map((e) => ({ status: e.status, url: e.url })), failedRequests: round.failedRequests.splice(q0).map((e) => ({ error: e.error, url: e.url })) }
    await p.close()

    // 弱网 480kbps 回归（SW 阻断，页面加载后限速）
    const ctxW = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
    const pw = await ctxW.newPage(); await instrumentContexts(pw); round.attachListeners(pw, round)
    await gotoHash(pw, '#/packageQuiz/collection/collection', 'commit')
    await pw.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('#app')?.__vue_app__), null, { timeout: 30000 })
    await pw.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); u.companionCollection = { ...(u.companionCollection || {}), owned: ['his-001'], fragments: 72, exclusive: {} }; if (u.saveToStorage) u.saveToStorage() })
    await pw.waitForFunction(() => (document.querySelector('.collection-name')?.textContent || '').trim() === '燧石火种', null, { timeout: 15000 }); await sleep(300)
    const cdp = await ctxW.newCDPSession(pw); await cdp.send('Network.enable'); const bps = Math.round(480 * 1024 / 8)
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 120, downloadThroughput: bps, uploadThroughput: bps })
    const t0 = Date.now(); await pw.evaluate(() => { const c = [...document.querySelectorAll('.collection-cell')].find((x) => (x.querySelector('.collection-name')?.textContent || '').trim() === '燧石火种'); c?.click() })
    await pw.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 6000, polling: 50 })
    const readyW = await waitFor(pw, async () => (await pw.locator('.collection-live-slot.is-ready').count()) > 0, { timeout: 24000, interval: 80 })
    const elapsedW = Date.now() - t0
    assert(readyW === true, '480kbps 弱网成功出实时 3D', { elapsedW })
    if (elapsedW > 18000) round.notes.push(`R2-6 弱网本次 ${elapsedW}ms > 18s（回归仅记录，见第一轮多次测量）`)
    await closeDetail(pw); await sleep(300)
    const closedW = await pw.evaluate(() => ({ canvas: document.querySelectorAll('.collection-detail canvas').length, ctx: { ...window.__ctxStats } }))
    assert(closedW.canvas === 0 && closedW.ctx.created === closedW.ctx.lost, '弱网关闭后上下文平衡', closedW)
    item.detail = { off, retryOff, on, closed, expectedInjected: injected, weak: { ready: readyW, elapsedMs: elapsedW } }
    await ctxW.close()
  })
  await ctx.close()
}

await browser.close()
const saved = saveRound(round, 'reg2b')
console.log(`ROUND2B saved ${saved.out}`)
console.log(`ROUND2B summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 12).join('\n  '))
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(0)
