/** beta.12 第二轮（C）：快速切换、隐藏/返回、反复进出伙伴页、375/430×DPR2/3 视口 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, gotoHash, seedState, readState,
  waitFor, waitHome, waitCompanion, waitLook, shot, saveRound, sleep
} from './lib.mjs'

const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const ALL_IDS = COLL.items.map((x) => x.id)
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const ONLY = process.env.R2C_ONLY || ''
const PREFIX = process.env.R2C_PREFIX || 'round2c'
const WANT = (k) => !ONLY || ONLY.split(',').includes(k)
const round = createRound(PREFIX)
const log = (...a) => console.error('[r2c]', ...a)
await ensureServer()
const browser = await launchBrowser()
const closeDetail = async (page) => { await page.locator('.collection-detail > .collection-detail-btn').click(); await waitFor(page, async () => (await page.locator('.collection-detail').count()) === 0, { timeout: 4000 }) }
const expandAll = async (page) => { for (let i = 0; i < 5; i += 1) { await page.evaluate((idx) => { const s = document.querySelectorAll('.collection-section')[idx]; if (s && !s.querySelector('.collection-grid')) s.querySelector('.collection-section-head')?.click() }, i); await sleep(110); await page.evaluate((idx) => { document.querySelectorAll('.collection-section')[idx]?.querySelector('.collection-more')?.click() }, i); await sleep(110) } await sleep(400) }
const metrics = (p) => p.evaluate(() => ({ ctx: { ...window.__ctxStats }, active: window.__xingya3d ? window.__xingya3d.active : null, disposed: window.__xingya3d ? window.__xingya3d.disposed : null, canvases: document.querySelectorAll('canvas').length, detailCanvases: document.querySelectorAll('.collection-detail canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, detail: document.querySelectorAll('.collection-detail').length, heap: performance.memory ? performance.memory.usedJSHeapSize : null, nodes: document.getElementsByTagName('*').length, hash: location.hash }))

// ---------- 快速切换 / 隐藏返回 ----------
if (WANT('7')) {
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const p = await ctx.newPage(); await instrumentContexts(p); round.attachListeners(p, round)
  log('start R2-7')
  await round.check('B12-R2-7', '快速连续开关/切换藏品 + 页面隐藏返回：无残留 canvas、上下文无泄漏', async (assert, item) => {
    await gotoHash(p, '#/pages/index/index'); await waitHome(p); await sleep(300)
    await seedState(p, { collection: { owned: ALL_IDS, fragments: 111, exclusive: {} } }); await sleep(450)
    await p.close(); const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
    await gotoHash(page, '#/packageQuiz/collection/collection'); await page.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(500)
    await expandAll(page); await page.evaluate(() => window.scrollTo(0, 0))
    const names = ['his-001', 'geo-001', 'mor-001', 'bio-001', 'che-001', 'his-002', 'geo-002', 'mor-002'].map((id) => COLL.items.find((x) => x.id === id).name)
    const e0 = round.consoleErrors.length, pe0 = round.pageErrors.length
    for (let i = 0; i < names.length; i += 1) {
      await page.evaluate(({ n, useMask }) => { const c = [...document.querySelectorAll('.collection-cell')].find((x) => (x.querySelector('.collection-name')?.textContent || '').trim() === n); c?.scrollIntoView({ block: 'center' }); c?.click(); setTimeout(() => { if (useMask) document.querySelector('.collection-mask')?.click(); else document.querySelector('.collection-detail > .collection-detail-btn')?.click() }, 65) }, { n: names[i], useMask: i % 2 === 1 })
      await sleep(140)
    }
    await sleep(800); const afterRapid = await metrics(page)
    assert(afterRapid.detail === 0 && afterRapid.detailCanvases === 0 && afterRapid.slots === 0, '8 次快速开关后无残留详情/canvas/slot', afterRapid)
    assert(afterRapid.ctx.created === afterRapid.ctx.lost, '快速开关后上下文 created==lost', afterRapid.ctx)
    // 同一藏品 6 次快速开关
    const target = COLL.items.find((x) => x.id === 'his-005')
    for (let i = 0; i < 6; i += 1) { await page.evaluate((n) => { const c = [...document.querySelectorAll('.collection-cell')].find((x) => (x.querySelector('.collection-name')?.textContent || '').trim() === n); c?.scrollIntoView({ block: 'center' }); c?.click() }, target.name); await sleep(45); await page.evaluate(() => document.querySelector('.collection-detail > .collection-detail-btn')?.click()); await sleep(35) }
    await sleep(500); const mid = await metrics(page)
    assert(mid.detail === 0 && mid.ctx.created === mid.ctx.lost, '同一藏品 6 次快速开关后平衡', mid.ctx)
    await page.evaluate((n) => { const c = [...document.querySelectorAll('.collection-cell')].find((x) => (x.querySelector('.collection-name')?.textContent || '').trim() === n); c?.scrollIntoView({ block: 'center' }); c?.click() }, target.name)
    await page.locator('.collection-detail').waitFor({ timeout: 4000 }); const ready = await waitFor(page, async () => (await page.locator('.collection-live-slot.is-ready').count()) > 0, { timeout: 10000 }); await sleep(250)
    const live = await page.evaluate(() => ({ canvas: document.querySelectorAll('.collection-detail canvas').length, shadow: Boolean(window.__collection3dDebug?.()?.shadow?.enabled) }))
    assert(ready && live.canvas === 1 && live.shadow, '快速开关后最终打开正常实时 3D+阴影', live)
    await closeDetail(page); await sleep(300); const end = await metrics(page)
    assert(end.detail === 0 && end.ctx.created === end.ctx.lost, '最终关闭后上下文平衡', end.ctx)
    assert(round.consoleErrors.length === e0 && round.pageErrors.length === pe0, '快速开关期间无 console error/pageerror')

    // 页面隐藏/返回
    await page.evaluate((n) => { const c = [...document.querySelectorAll('.collection-cell')].find((x) => (x.querySelector('.collection-name')?.textContent || '').trim() === n); c?.scrollIntoView({ block: 'center' }); c?.click() }, COLL.items.find((x) => x.id === 'his-003').name)
    await page.locator('.collection-detail').waitFor({ timeout: 4000 }); const r2 = await waitFor(page, async () => (await page.locator('.collection-live-slot.is-ready').count()) > 0, { timeout: 10000 }); await sleep(200)
    const open = await metrics(page); assert(r2 && open.detailCanvases === 1, '隐藏前实时 3D 就绪', { canvas: open.detailCanvases })
    await page.evaluate(() => history.back()).catch(() => {}); await sleep(1400); const hidden = await metrics(page)
    assert(hidden.detail === 0 && hidden.detailCanvases === 0 && hidden.slots === 0 && hidden.ctx.created === hidden.ctx.lost && !hidden.hash.includes('collection'), '返回触发 onHide：关闭详情并释放上下文', hidden)
    await page.goForward({ waitUntil: 'load', timeout: 8000 }).catch(() => {}); await page.locator('.collection-cell').first().waitFor({ timeout: 15000 }).catch(() => {}); await sleep(1200)
    for (let t = 0; t < 6; t += 1) {
      try {
        await page.evaluate((n) => { const c = [...document.querySelectorAll('.collection-cell')].find((x) => (x.querySelector('.collection-name')?.textContent || '').trim() === n); c?.scrollIntoView({ block: 'center' }); c?.click() }, COLL.items.find((x) => x.id === 'his-003').name)
        await page.locator('.collection-detail').waitFor({ timeout: 2500 }); break
      } catch (e) { await sleep(600) }
    }
    const r3 = await waitFor(page, async () => (await page.locator('.collection-live-slot.is-ready').count()) > 0, { timeout: 10000 }); await sleep(200)
    assert(r3 === true, '前进返回后可重开实时 3D'); await closeDetail(page); await sleep(300)
    const fin = await metrics(page); assert(fin.detail === 0 && fin.ctx.created === fin.ctx.lost, '返回重开并关闭后上下文平衡', fin.ctx)
    item.detail = { afterRapid, mid, end, open: open.ctx, hidden, fin: fin.ctx }
    await page.close()
  })
  await ctx.close(); log('done R2-7')
}

// ---------- 反复进出伙伴页 ----------
if (WANT('8')) {
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const p = await ctx.newPage(); await instrumentContexts(p); round.attachListeners(p, round)
  log('start R2-8')
  await round.check('B12-R2-8', '反复进出伙伴页+试穿 6 轮：WebGL 场景池/DOM/JS 堆无泄漏迹象', async (assert, item) => {
    await gotoHash(p, '#/pages/index/index'); await waitHome(p); await sleep(600)
    const e0 = round.consoleErrors.length, pe0 = round.pageErrors.length
    const snap = () => p.evaluate(() => ({ ctx: { ...window.__ctxStats }, active: window.__xingya3d ? window.__xingya3d.active : null, disposed: window.__xingya3d ? window.__xingya3d.disposed : null, canvases: document.querySelectorAll('canvas').length, heap: performance.memory ? performance.memory.usedJSHeapSize : null, nodes: document.getElementsByTagName('*').length }))
    const cycles = []
    for (let i = 0; i < 6; i += 1) {
      await p.locator('.companion-entry').click(); const ready = await waitCompanion(p, 25000); await sleep(250); const rSnap = await snap()
      const chip = p.locator('.partner-chip').filter({ has: p.locator('.partner-chip-name', { hasText: /^云纹研学衣$/ }) }).first(); await chip.scrollIntoViewIfNeeded(); await chip.click(); await sleep(300)
      const bar = await p.locator('.partner-trybar').isVisible().catch(() => false); const look = await waitLook(p, { top: 'b7-coat-cloud' }, 7000)
      if (bar) await p.locator('.partner-trybar-cancel').click(); await sleep(200)
      await p.goBack(); await waitHome(p, 12000); await sleep(550); const ret = await snap()
      cycles.push({ i: i + 1, ready, bar, look, rSnap, ret })
      assert(ready && bar && look, `第 ${i + 1} 轮伙伴 3D+试穿正常`, { ready, bar, look })
    }
    const c2 = cycles[1].ret, c6 = cycles[5].ret
    const createdDelta = c6.ctx.created - c2.ctx.created; const heapDelta = c6.heap && c2.heap ? c6.heap - c2.heap : null
    const activeMax = Math.max(...cycles.map((c) => c.rSnap.active || 0))
    assert(createdDelta <= 1, '第 2→6 轮返回后新建上下文增量 ≤1（场景池复用）', { c2: c2.ctx, c6: c6.ctx })
    assert(activeMax <= 3, '活跃场景 ≤3', { activeMax })
    assert(c6.canvases <= 2, '返回首页 canvas 数稳定 ≤2', { canvases: cycles.map((c) => c.ret.canvases) })
    assert(heapDelta === null || heapDelta < 25 * 1024 * 1024, '第 2→6 轮 JS 堆增长 <25MB', { heapDelta })
    assert(round.consoleErrors.length === e0 && round.pageErrors.length === pe0, '6 轮期间无 console error/pageerror')
    item.detail = { cycles: cycles.map((c) => ({ i: c.i, readyCtx: c.rSnap.ctx, retCtx: c.ret.ctx, activeR: c.rSnap.active, activeBack: c.ret.active, disposed: c.ret.disposed, cvR: c.rSnap.canvases, cvBack: c.ret.canvases, heapR: c.rSnap.heap, heapBack: c.ret.heap, nodesBack: c.ret.nodes })), createdDelta, activeMax, heapDelta }
    await p.close()
  })
  await ctx.close(); log('done R2-8')
}

// ---------- 四档视口 ----------
const VIEWPORTS = [{ width: 375, height: 812, dpr: 2 }, { width: 375, height: 812, dpr: 3 }, { width: 430, height: 932, dpr: 2 }, { width: 430, height: 932, dpr: 3 }]
for (const vp of (WANT('9') ? VIEWPORTS : [])) {
  const tag = `${vp.width}x${vp.height}-dpr${vp.dpr}`
  const ctx = await newContext(browser, vp)
  let page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  const fresh = async () => { await page.close(); page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round) }
  log('start', tag)
  await round.check(`B12-R2-9-${tag}`, `视口 ${tag}：首页/伙伴 3D/试穿/商店/收藏详情（含阴影）版式与溢出`, async (assert, item) => {
    const detail = { viewport: vp }
    const overflow = () => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth)
    const rect = (s) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) } }, s)
    await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(500)
    let ov = await overflow(); detail.homeOverflow = ov; assert(ov <= 1, '首页无横向溢出', { ov })
    const cta = await rect('.continue-cta'); assert(cta && cta.l >= -1 && cta.r <= vp.width + 1 && cta.w > 100, '首页 CTA 在视口内', cta)
    await shot(page, `round2/vp/${tag}-01-home.jpg`, { quality: 64 })
    await seedState(page, { coins: 5000, collection: { owned: ALL_IDS, fragments: 20, exclusive: {} } }); await sleep(300)
    await gotoHash(page, '#/packageQuiz/companion/companion'); assert(await waitCompanion(page, 25000), '伙伴 3D 就绪'); await sleep(400)
    ov = await overflow(); detail.companionOverflow = ov; assert(ov <= 1, '伙伴页无横向溢出', { ov })
    const hero = await rect('.companion-hero canvas'); detail.hero = hero
    assert(hero && hero.w >= 280 && hero.h >= 160 && hero.l >= -1 && hero.r <= vp.width + 1, '3D 舞台 canvas 未溢出且尺寸合理', hero)
    const chip = page.locator('.partner-chip').filter({ has: page.locator('.partner-chip-name', { hasText: /^云纹研学衣$/ }) }).first(); await chip.scrollIntoViewIfNeeded(); await chip.click(); await page.locator('.partner-trybar').waitFor({ timeout: 5000 }); await sleep(350)
    const bar = await rect('.partner-trybar'); detail.trybar = bar; assert(bar && bar.l >= -1 && bar.r <= vp.width + 1 && bar.w >= vp.width * 0.7, '试穿条落在视口内', bar)
    assert(await waitLook(page, { top: 'b7-coat-cloud' }, 8000), '试穿 3D 生效')
    await shot(page, `round2/vp/${tag}-02-companion-tryon.jpg`, { quality: 64 }); await page.locator('.partner-trybar-cancel').click(); await sleep(250)

    await fresh(); await gotoHash(page, '#/pages/profile/profile'); await page.locator('.shop-entry').waitFor({ timeout: 15000 }); await page.locator('.shop-entry').click(); await page.locator('.shop-layer').waitFor({ timeout: 10000 }); await sleep(450)
    ov = await overflow(); detail.shopOverflow = ov; assert(ov <= 1, '商店无横向溢出', { ov })
    const layer = await rect('.shop-layer'); detail.shopLayer = layer; assert(layer && layer.l >= -1 && layer.r <= vp.width + 1 && layer.b <= vp.height + 1, '商店弹层完整在视口内', layer)
    await shot(page, `round2/vp/${tag}-03-shop.jpg`, { quality: 64 })

    await fresh(); await gotoHash(page, '#/packageQuiz/collection/collection'); await page.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(600)
    ov = await overflow(); detail.collectionOverflow = ov; assert(ov <= 1, '收藏列表无横向溢出', { ov })
    const grid = await page.evaluate(() => { const cs = [...document.querySelectorAll('.collection-cell')]; return { n: cs.length, cols: new Set(cs.map((c) => Math.round(c.getBoundingClientRect().left))).size, maxR: Math.max(...cs.map((c) => c.getBoundingClientRect().right)), minW: Math.min(...cs.map((c) => c.getBoundingClientRect().width)) } })
    detail.grid = grid; assert(grid.n === 9 && grid.cols >= 3 && grid.maxR <= vp.width + 1 && grid.minW >= 60, '收藏 9 格/≥3 列/未溢出/宽≥60', grid)
    await page.locator('.collection-cell').filter({ has: page.locator('.collection-name', { hasText: /^燧石火种$/ }) }).first().click(); await page.locator('.collection-detail').waitFor({ timeout: 6000 })
    const live = await waitFor(page, async () => (await page.locator('.collection-live-slot.is-ready').count()) > 0 && (await page.locator('.collection-detail canvas').count()) === 1, { timeout: 10000 }); await sleep(450)
    const card = await rect('.collection-detail'); const cv = await rect('.collection-detail canvas'); detail.card = card; detail.canvas = cv
    const sh = await page.evaluate(() => ({ enabled: Boolean(window.__collection3dDebug?.()?.shadow?.enabled), ground: Boolean(window.__collection3dDebug?.()?.shadow?.groundVisible), sw: document.body.innerText.includes('实时 3D'), rootVisible: (() => { const r = document.querySelector('.collection-detail-stage .collection-object-image'); return r ? getComputedStyle(r).display !== 'none' : null })() }))
    detail.shadow = sh
    assert(live === true, '详情实时 3D 就绪'); assert(card && card.l >= -2 && card.r <= vp.width + 2 && card.t >= -2 && card.b <= vp.height + 2, '详情卡完整在视口内', card)
    assert(cv && cv.w >= 100 && cv.h >= 100 && cv.l >= card.l - 1 && cv.r <= card.r + 1, '3D canvas 在卡片内且尺寸合理', cv)
    assert(sh.enabled && sh.ground && sh.sw === false && sh.rootVisible === false, '阴影开启/无开关/静态层隐藏', sh)
    await shot(page, `round2/vp/${tag}-04-collection-detail.jpg`, { quality: 64 })
    await closeDetail(page); await sleep(350)
    const end = await page.evaluate(() => ({ canvas: document.querySelectorAll('.collection-detail canvas').length, ctx: { ...window.__ctxStats } }))
    assert(end.canvas === 0 && end.ctx.created === end.ctx.lost, '关闭详情上下文平衡', end)

    if (vp.width === 375 && vp.dpr === 3) {
      await expandAll(page)
      const li = await page.evaluate(() => ({ cells: document.querySelectorAll('.collection-cell').length, ov: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth, rendered: document.querySelectorAll('.collection-cell img').length }))
      detail.longList = li; assert(li.cells === 100 && li.ov <= 1, '375 DPR3 展开 100 格无溢出', li)
      const maxY = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight); const steps = []
      for (const r of [0.33, 0.66, 1]) { await page.evaluate((y) => window.scrollTo(0, y), Math.round(maxY * r)); await sleep(500); steps.push(await page.evaluate((rr) => ({ r: rr, rendered: document.querySelectorAll('.collection-cell img').length, broken: [...document.querySelectorAll('.collection-cell img')].filter((im) => (im.naturalWidth || 0) === 0).length }), r)) }
      detail.longList.steps = steps
      assert(steps[0].rendered < 100 && steps[2].rendered === 100 && steps[2].broken === 0, '375 DPR3 长列表逐段懒加载无破图', steps)
      await shot(page, 'round2/vp/375x812-dpr3-05-list-bottom.jpg', { quality: 64 })
    }
    item.detail = detail
  })
  await ctx.close(); log('done', tag)
}

await browser.close()
const saved = saveRound(round, PREFIX)
console.log(`ROUND2C saved ${saved.out}`)
console.log(`ROUND2C summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 12).join('\n  '))
process.exit(0)
