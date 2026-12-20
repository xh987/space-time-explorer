/**
 * 第二轮（下）：旅途收藏 100 件列表与详情、常开实时 3D、占位与失败回退
 * - 100 件全量列表（展开/滚动/懒加载），全部详情自动实时 3D（无开关、单 canvas、关闭释放）
 * - 静态 768 占位（慢加载）、GLB 500 回退、GLB 超时回退、未拥有详情锁定
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, ensureServer, launchBrowser, createRound, newContext, instrumentContexts,
  gotoHash, seedState, readState, waitFor, waitHome, shot, saveRound, sleep
} from './lib.mjs'

const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const ALL_IDS = COLL.items.map((x) => x.id)
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const round = createRound('round2-collection')
await ensureServer()
const browser = await launchBrowser()
// serviceWorkers: 'block' 仅用于故障注入（否则 SW/缓存会绕过 Playwright route）；不影响业务代码
const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 }, { serviceWorkers: 'block' })
let page = await ctx.newPage()
await instrumentContexts(page)
round.attachListeners(page, round)
const glbRequests = []
const glbResponses = []
page.on('request', (req) => { if (/\.glb(\?|$)/.test(req.url())) glbRequests.push({ url: req.url(), at: Date.now() }) })
page.on('response', (res) => { if (/\.glb(\?|$)/.test(res.url())) glbResponses.push({ url: res.url(), status: res.status() }) })

const cellByName = (name) => page.locator('.collection-cell').filter({ has: page.locator('.collection-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
async function openCell(item) {
  const cell = cellByName(item.name)
  await cell.scrollIntoViewIfNeeded()
  await cell.click()
  await page.locator('.collection-detail').waitFor({ timeout: 5000 })
  await page.waitForFunction((n) => (document.querySelector('.collection-detail .cd-name')?.textContent || '').trim() === n, item.name, { timeout: 3000 })
}
async function closeDetail() {
  const btn = page.locator('.collection-detail > .collection-detail-btn')
  await btn.click()
  await waitFor(page, async () => (await page.locator('.collection-detail').count()) === 0, { timeout: 4000 })
}
async function detailSnapshot() {
  return page.evaluate(() => {
    const imgEl = document.querySelector('.collection-detail-stage .collection-object-image')
    const img = imgEl ? (imgEl.querySelector('img') || imgEl) : null
    const slot = document.querySelector('.collection-detail .collection-live-slot')
    const canvas = document.querySelectorAll('.collection-detail canvas')
    return {
      name: (document.querySelector('.collection-detail .cd-name')?.textContent || '').trim(),
      serial: (document.querySelector('.collection-detail .cd-serial')?.textContent || '').trim(),
      staticVisible: imgEl ? getComputedStyle(imgEl).display !== 'none' : false,
      imgNaturalWidth: img && img.naturalWidth ? img.naturalWidth : 0,
      liveReady: Boolean(slot && slot.classList.contains('is-ready')),
      hasSlot: Boolean(slot),
      canvasCount: canvas.length,
      switchText: document.body.innerText.includes('实时 3D'),
      ctx: window.__ctxStats ? { ...window.__ctxStats } : null
    }
  })
}

// 准备：全量拥有 100 件
await gotoHash(page, '#/pages/index/index')
await waitHome(page)
await sleep(400)
await seedState(page, { collection: { owned: ALL_IDS, fragments: 999, exclusive: {}, weekly: { weekKey: '', count: 0 } } })
await sleep(500)
await page.close()
const p2 = await ctx.newPage()
await instrumentContexts(p2)
round.attachListeners(p2, round)
// 重新绑定到 p2
page = p2
page.on('request', (req) => { if (/\.glb(\?|$)/.test(req.url())) glbRequests.push({ url: req.url(), at: Date.now() }) })
page.on('response', (res) => { if (/\.glb(\?|$)/.test(res.url())) glbResponses.push({ url: res.url(), status: res.status() }) })

await gotoHash(p2, '#/packageQuiz/collection/collection')
await p2.locator('.collection-cell').first().waitFor({ timeout: 15000 })
await sleep(700)

await round.check('R2-K1', '收藏列表 100 件展开、滚动与懒加载（无 canvas / 无 GLB 请求）', async (assert, item) => {
  const beforeGlb = glbRequests.length
  const initial = await p2.evaluate(() => ({
    cells: document.querySelectorAll('.collection-cell').length,
    sections: [...document.querySelectorAll('.collection-section')].map((s) => ({
      title: s.querySelector('.collection-section-title')?.textContent,
      state: s.querySelector('.collection-section-state')?.textContent,
      expanded: Boolean(s.querySelector('.collection-grid'))
    })),
    canvases: document.querySelectorAll('canvas').length
  }))
  assert(initial.cells === 9, '首屏仅展开第一学科 9 件（懒渲染）', { cells: initial.cells })
  assert(initial.sections.length === 5, '5 个学科章节', { sections: initial.sections })
  assert(initial.canvases === 0, '列表页无 canvas', { canvases: initial.canvases })
  // 展开所有章节并显示全部（用 DOM click 不滚动页面，保持视口在顶部以验证懒加载）
  for (let i = 0; i < 5; i += 1) {
    await p2.evaluate((idx) => {
      const sec = document.querySelectorAll('.collection-section')[idx]
      if (sec && !sec.querySelector('.collection-grid')) sec.querySelector('.collection-section-head')?.click()
    }, i)
    await sleep(180)
    await p2.evaluate((idx) => {
      const sec = document.querySelectorAll('.collection-section')[idx]
      sec?.querySelector('.collection-more')?.click()
    }, i)
    await sleep(180)
  }
  await sleep(900)
  assert(await p2.evaluate(() => window.scrollY) === 0, '展开后仍停留在列表顶部（未触发全量加载）')
  const full = await p2.evaluate(() => ({
    cells: document.querySelectorAll('.collection-cell').length,
    names: [...document.querySelectorAll('.collection-cell .collection-name')].map((e) => (e.textContent || '').trim()),
    lockedCount: document.querySelectorAll('.collection-cell.is-locked').length,
    canvases: document.querySelectorAll('canvas').length,
    headText: document.querySelector('.collection-sub')?.textContent || '',
    scrollHeight: document.documentElement.scrollHeight,
    viewportH: window.innerHeight,
    imgs: [...document.querySelectorAll('.collection-cell img')].map((im) => ({ src: im.getAttribute('src') || '', nw: im.naturalWidth || 0, lazy: im.getAttribute('loading') || '' })),
    imageSlots: document.querySelectorAll('.collection-cell .collection-object-image').length
  }))
  assert(full.cells === 100, '展开后列表渲染 100 格', { cells: full.cells })
  assert(full.names.length === 100 && new Set(full.names).size === 100, '100 个名称唯一', { count: full.names.length, unique: new Set(full.names).size })
  const expectedNames = COLL.items.map((x) => x.name)
  const missingNames = expectedNames.filter((n) => !full.names.includes(n))
  assert(missingNames.length === 0, '100 件藏品名称与数据源一致', { missingNames })
  assert(full.lockedCount === 0, '全量拥有时无锁定格', { lockedCount: full.lockedCount })
  assert(/已收集\s*100\s*\/\s*100/.test(full.headText), '头部显示已收集 100/100', { headText: full.headText })
  assert(full.canvases === 0, '展开 100 件后列表仍无 canvas', { canvases: full.canvases })
  assert(glbRequests.length === beforeGlb, '列表阶段不请求任何 GLB', { before: beforeGlb, after: glbRequests.length })
  const loadedBeforeScroll = full.imgs.filter((i) => i.nw > 0).length
  assert(full.imgs.length > 0 && full.imgs.length < 100, '顶部视口外单元格暂未渲染 <image>（按需懒加载）', { renderedImgs: full.imgs.length, imageSlots: full.imageSlots })
  // 逐步滚动到底部，观察懒加载数量递增
  const scrollSteps = []
  const maxY = await p2.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
  for (const ratio of [0.25, 0.5, 0.75, 1]) {
    await p2.evaluate((y) => window.scrollTo(0, y), Math.round(maxY * ratio))
    await sleep(600)
    scrollSteps.push(await p2.evaluate((r) => ({
      ratio: r,
      y: Math.round(window.scrollY),
      loaded: [...document.querySelectorAll('.collection-cell img')].filter((im) => (im.naturalWidth || 0) > 0).length,
      rendered: document.querySelectorAll('.collection-cell img').length
    }), ratio))
  }
  await sleep(800)
  const afterScroll = await p2.evaluate(() => ({
    y: window.scrollY,
    maxY: document.documentElement.scrollHeight - window.innerHeight,
    imgs: [...document.querySelectorAll('.collection-cell img')].map((im) => ({ src: im.getAttribute('src') || '', nw: im.naturalWidth || 0 })),
    brokenImgs: [...document.querySelectorAll('.collection-cell img')].filter((im) => (im.naturalWidth || 0) === 0).length,
    lastCell: (() => { const cells = document.querySelectorAll('.collection-cell'); const c = cells[cells.length - 1]; const r = c.getBoundingClientRect(); return { name: c.querySelector('.collection-name')?.textContent, top: r.top, bottom: r.bottom } })()
  }))
  const loadedAfter = afterScroll.imgs.filter((i) => i.nw > 0).length
  assert(afterScroll.y >= afterScroll.maxY - 4, '长列表可滚动到底部', { y: afterScroll.y, maxY: afterScroll.maxY })
  assert(afterScroll.lastCell.bottom <= 932 + 10 && afterScroll.lastCell.bottom > 0, '滚动后最后一格进入视口', afterScroll.lastCell)
  assert(scrollSteps[0].loaded > loadedBeforeScroll && loadedAfter > scrollSteps[0].loaded, '随滚动逐段加载（加载数递增）', { loadedBeforeScroll, scrollSteps })
  assert(afterScroll.brokenImgs === 0, '滚动后已渲染列表图无破图', { brokenImgs: afterScroll.brokenImgs, loadedAfter, total: afterScroll.imgs.length })
  await shot(p2, 'round2/collection/01-list-bottom.jpg', { quality: 70 })
  await p2.evaluate(() => window.scrollTo(0, 0))
  await sleep(300)
  item.detail = {
    initial: { cells: initial.cells, canvases: initial.canvases, sections: initial.sections },
    full: { cells: full.cells, unique: new Set(full.names).size, scrollHeight: full.scrollHeight, imgs: full.imgs.length, imageSlots: full.imageSlots },
    lazyLoading: { loadedBeforeScroll, scrollSteps, loadedAfter, total: afterScroll.imgs.length, brokenImgs: afterScroll.brokenImgs },
    glbRequestsDuringList: glbRequests.length - beforeGlb
  }
})

await round.check('R2-K2', '未拥有藏品详情：锁定态、无实时 3D、无 GLB/上下文', async (assert, item) => {
  // 另开上下文：仅拥有 his-001，查看 his-002 未拥有
  const ctxU = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const pu = await ctxU.newPage()
  await instrumentContexts(pu)
  round.attachListeners(pu, round)
  const uGlb = []
  pu.on('request', (req) => { if (/\/models\/[^/]+\.glb(\?|$)/.test(req.url())) uGlb.push(req.url()) })
  await gotoHash(pu, '#/pages/index/index')
  await waitHome(pu)
  await sleep(350)
  await seedState(pu, { collection: { owned: ['his-001'], fragments: 5, exclusive: {} } })
  await sleep(500)
  await pu.close()
  const pu2 = await ctxU.newPage()
  await instrumentContexts(pu2)
  round.attachListeners(pu2, round)
  pu2.on('request', (req) => { if (/\/models\/[^/]+\.glb(\?|$)/.test(req.url())) uGlb.push(req.url()) })
  await gotoHash(pu2, '#/packageQuiz/collection/collection')
  await pu2.locator('.collection-cell').first().waitFor({ timeout: 15000 })
  await sleep(600)
  const lockedCell = pu2.locator('.collection-cell').filter({ has: pu2.locator('.collection-name', { hasText: '未发现' }) }).first()
  assert(await lockedCell.count() > 0, '列表中存在「未发现」锁定格')
  const firstLockedName = await lockedCell.locator('.collection-name').innerText()
  await lockedCell.scrollIntoViewIfNeeded()
  await lockedCell.click()
  await pu2.locator('.collection-detail').waitFor({ timeout: 5000 })
  await sleep(1200)
  const snap = await pu2.evaluate(() => ({
    locked: document.querySelector('.collection-detail')?.classList.contains('is-locked'),
    name: (document.querySelector('.collection-detail .cd-name')?.textContent || '').trim(),
    serial: (document.querySelector('.collection-detail .cd-serial')?.textContent || '').trim(),
    hasSlot: Boolean(document.querySelector('.collection-detail .collection-live-slot')),
    canvases: document.querySelectorAll('.collection-detail canvas').length,
    ctx: window.__ctxStats ? { ...window.__ctxStats } : null,
    intro: (document.querySelector('.collection-detail-intro')?.textContent || '').trim()
  }))
  assert(snap.locked === true && snap.name === firstLockedName && snap.name === '未发现', '未拥有详情为锁定态且名称为「未发现」', snap)
  assert(snap.serial === 'NO. ??????', '未拥有详情编号为 NO. ??????', { serial: snap.serial })
  assert(snap.hasSlot === false && snap.canvases === 0, '未拥有详情无实时 3D 槽位/canvas', { hasSlot: snap.hasSlot, canvases: snap.canvases })
  assert(uGlb.length === 0, '未拥有详情不请求 GLB', { uGlb })
  assert((snap.ctx?.created || 0) === 0, '未拥有详情不创建 WebGL 上下文', snap.ctx)
  assert(/尚未发现/.test(snap.intro), '未拥有详情说明文案正确', { intro: snap.intro })
  await shot(pu2, 'round2/collection/02-unowned-detail.jpg', { quality: 70 })
  await ctxU.close()
  item.detail = { firstLockedName, snap, glbRequests: uGlb }
})

await round.check('R2-K3', 'GLB 500 失败回退：保留静态图、释放 canvas/上下文、无白屏', async (assert, item) => {
  const target = COLL.items.find((x) => x.id === 'geo-001')
  const pattern = '**/static/collection-3d/v1.1/models/geo-001.glb'
  const seen = []
  const handler = async (route) => { seen.push(route.request().url()); try { await route.fulfill({ status: 500, contentType: 'text/plain', body: 'qa injected 500' }) } catch (e) {} }
  await p2.route(pattern, handler)
  const errStart = round.consoleErrors.length
  const respStart = round.failedResponses.length
  const reqStart = round.failedRequests.length
  await p2.evaluate(() => window.scrollTo(0, 0))
  await openCell(target)
  const placeholder = await detailSnapshot()
  const fell = await waitFor(p2, async () => {
    const s = await detailSnapshot()
    return !s.liveReady && s.canvasCount === 0
  }, { timeout: 5000 })
  await sleep(300)
  const after = await detailSnapshot()
  await shot(p2, 'round2/collection/03-glb-500-fallback.jpg', { quality: 70 })
  assert(seen.length >= 1, 'GLB 请求命中注入路由', { seen })
  assert(placeholder.staticVisible === true, '加载/失败期间静态占位图可见', { placeholder })
  assert(fell === true, '500 后自动回退（liveReady=false 且 canvas 释放）', { after })
  assert(after.staticVisible === true && after.imgNaturalWidth >= 512, '回退后静态图完整显示（非白屏）', { staticVisible: after.staticVisible, imgNaturalWidth: after.imgNaturalWidth })
  assert(after.name === target.name, '详情仍显示正确藏品名称', { name: after.name })
  assert(after.switchText === false, '无「实时 3D」开关文案')
  assert(after.ctx.created === after.ctx.lost && after.ctx.created >= 1, '失败回退后 WebGL 上下文已释放（created==lost）', after.ctx)
  await closeDetail()
  await p2.unroute(pattern, handler).catch(() => {})
  // 归集注入导致的预期错误
  const injectedConsole = round.consoleErrors.splice(errStart)
  const injectedResp = round.failedResponses.splice(respStart)
  const injectedReqFail = round.failedRequests.splice(reqStart)
  item.detail = { target: target.name, seen, placeholder, after, expectedInjected: { consoleErrors: injectedConsole.map((e) => e.text), failedResponses: injectedResp.map((e) => ({ status: e.status, url: e.url })), failedRequests: injectedReqFail.map((e) => ({ error: e.error, url: e.url })) } }
})

await round.check('R2-K4', 'GLB 超时（>4s）回退：4s 左右回退静态图并释放上下文', async (assert, item) => {
  const target = COLL.items.find((x) => x.id === 'geo-002')
  const pattern = '**/static/collection-3d/v1.1/models/geo-002.glb'
  let seen = 0
  let timer = null
  const handler = async (route) => {
    seen += 1
    timer = setTimeout(() => { route.continue().catch(() => {}) }, 6500)
  }
  await p2.route(pattern, handler)
  const errStart = round.consoleErrors.length
  const respStart = round.failedResponses.length
  const reqStart = round.failedRequests.length
  await p2.evaluate(() => window.scrollTo(0, 0))
  const t0 = Date.now()
  await openCell(target)
  await sleep(350)
  const during = await detailSnapshot()
  await shot(p2, 'round2/collection/04-glb-timeout-placeholder.jpg', { quality: 70 })
  const fell = await waitFor(p2, async () => {
    const s = await detailSnapshot()
    return !s.liveReady && s.canvasCount === 0
  }, { timeout: 6500, interval: 120 })
  const elapsed = Date.now() - t0
  await sleep(250)
  const after = await detailSnapshot()
  await shot(p2, 'round2/collection/05-glb-timeout-fallback.jpg', { quality: 70 })
  assert(seen >= 1, '慢 GLB 请求命中注入路由', { seen })
  assert(during.staticVisible === true && during.liveReady === false, '超时等待期间显示静态占位图', during)
  assert(fell === true, '超时后回退（liveReady=false 且 canvas 释放）', { after, elapsed })
  assert(elapsed >= 3600 && elapsed <= 6200, '回退发生在 ~4s 超时窗口', { elapsedMs: elapsed })
  assert(after.staticVisible === true && after.imgNaturalWidth >= 512, '超时回退后静态图完整显示', { staticVisible: after.staticVisible, imgNaturalWidth: after.imgNaturalWidth })
  assert(after.ctx.created === after.ctx.lost, '超时回退后上下文已释放', after.ctx)
  await closeDetail()
  if (timer) clearTimeout(timer)
  await p2.unroute(pattern, handler).catch(() => {})
  const injectedConsole = round.consoleErrors.splice(errStart)
  const injectedResp = round.failedResponses.splice(respStart)
  const injectedReqFail = round.failedRequests.splice(reqStart)
  item.detail = { target: target.name, elapsedMs: elapsed, during, after, expectedInjected: { consoleErrors: injectedConsole.map((e) => e.text), failedResponses: injectedResp.map((e) => ({ status: e.status, url: e.url })), failedRequests: injectedReqFail.map((e) => ({ error: e.error, url: e.url })) } }
})

await round.check('R2-K5', '静态 768 占位（慢加载）→ 就绪后隐藏，无开关', async (assert, item) => {
  const target = COLL.items.find((x) => x.id === 'his-002')
  const pattern = '**/static/collection-3d/v1.1/models/his-002.glb'
  let seen = 0
  const handler = async (route) => { seen += 1; await sleep(1600); try { await route.continue() } catch (e) {} }
  await p2.route(pattern, handler)
  await openCell(target)
  await sleep(350)
  const during = await detailSnapshot()
  await shot(p2, 'round2/collection/06-static-placeholder.jpg', { quality: 70 })
  assert(seen >= 1, '慢加载 GLB 命中注入路由', { seen })
  assert(during.staticVisible === true && during.liveReady === false, '加载中显示静态占位图且 live 未就绪', during)
  assert(during.canvasCount <= 1, '加载中 canvas 数不超过 1', { canvasCount: during.canvasCount })
  assert(during.switchText === false, '加载中无「实时 3D」开关')
  const ready = await waitFor(p2, async () => (await detailSnapshot()).liveReady === true, { timeout: 8000 })
  await sleep(400)
  const after = await detailSnapshot()
  assert(ready === true, '加载完成后自动进入实时 3D', { after })
  assert(after.staticVisible === false, '就绪后静态占位图隐藏', { staticVisible: after.staticVisible })
  assert(after.canvasCount === 1, '就绪后仅 1 个 canvas', { canvasCount: after.canvasCount })
  await shot(p2, 'round2/collection/07-live-ready.jpg', { quality: 70 })
  await closeDetail()
  await sleep(350)
  const closed = await detailSnapshot()
  assert(closed.ctx.created === closed.ctx.lost, '慢加载成功后关闭仍释放上下文', closed.ctx)
  await p2.unroute(pattern, handler).catch(() => {})
  item.detail = { during, after: { ...after, staticVisible: after.staticVisible }, closedCtx: closed.ctx }
})

await round.check('R2-K6', '100 件藏品详情逐件打开：常开实时 3D、单 canvas、关闭释放', async (assert, item) => {
  const errStart = round.consoleErrors.length
  const respStart = round.failedResponses.length
  const results = []
  const failures = []
  await p2.evaluate(() => window.scrollTo(0, 0))
  const subjectFirst = new Set()
  for (let i = 0; i < COLL.items.length; i += 1) {
    const it = COLL.items[i]
    const t0 = Date.now()
    const r = { i, id: it.id, name: it.name, subject: it.subject }
    try {
      await openCell(it)
      const opening = await detailSnapshot()
      r.openingCanvas = opening.canvasCount
      const ready = await waitFor(p2, async () => (await detailSnapshot()).liveReady === true, { timeout: 7000, interval: 100 })
      r.elapsedMs = Date.now() - t0
      r.ready = ready
      await sleep(120)
      const s = await detailSnapshot()
      r.canvas = s.canvasCount
      r.staticVisible = s.staticVisible
      r.switchText = s.switchText
      r.serial = s.serial
      if (!ready) r.fail = 'live 未就绪'
      else if (s.canvasCount !== 1) r.fail = 'canvas 数=' + s.canvasCount
      else if (s.staticVisible) r.fail = '就绪后静态图未隐藏'
      else if (s.switchText) r.fail = '出现实时 3D 开关文案'
      else if (opening.canvasCount > 1) r.fail = '打开瞬间 canvas>1'
      if (!subjectFirst.has(it.subject)) {
        subjectFirst.add(it.subject)
        await shot(p2, `round2/collection/detail-${it.subject}-${it.id}.jpg`, { quality: 66 })
      }
      if (i === 49) await shot(p2, 'round2/collection/08-detail-50-live.jpg', { quality: 66 })
      assert(ready === true, `[${it.id} ${it.name}] 打开即自动实时 3D（常开）`, { ready, elapsedMs: r.elapsedMs })
      assert(!s.switchText, `[${it.id}] 详情无实时 3D 开关`, { switchText: s.switchText })
      assert(s.canvasCount === 1 && opening.canvasCount <= 1, `[${it.id}] 单 canvas`, { canvas: s.canvasCount, opening: opening.canvasCount })
      assert(ready && s.staticVisible === false, `[${it.id}] 就绪后静态占位隐藏`, { staticVisible: s.staticVisible })
    } catch (e) {
      r.fail = 'THROW ' + e.message
      failures.push(r)
      assert(false, `[${it.id} ${it.name}] 打开/渲染异常`, { error: e.message })
    }
    // 关闭并检查释放
    try {
      await closeDetail()
      await sleep(140)
      const c = await p2.evaluate(() => ({ canvases: document.querySelectorAll('.collection-detail canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats } }))
      r.afterClose = c
      const balanced = c.canvases === 0 && c.slots === 0 && c.ctx.created === c.ctx.lost
      r.released = balanced
      if (!balanced) {
        r.fail = (r.fail ? r.fail + '; ' : '') + `关闭未释放 canvases=${c.canvases} slots=${c.slots} ctx=${c.ctx.created}/${c.ctx.lost}`
        failures.push(r)
        assert(false, `[${it.id} ${it.name}] 关闭详情后 canvas/slot/上下文释放`, c)
      } else {
        assert(true, `[${it.id}] 关闭后 canvas=0 且上下文 created==lost`, c.ctx)
      }
    } catch (e) {
      r.fail = (r.fail ? r.fail + '; ' : '') + 'CLOSE THROW ' + e.message
      failures.push(r)
      assert(false, `[${it.id} ${it.name}] 关闭详情异常`, { error: e.message })
    }
    results.push(r)
  }
  const okAll = results.filter((r) => !r.fail)
  const maxElapsed = Math.max(...results.map((r) => r.elapsedMs || 0))
  const avgElapsed = Math.round(results.reduce((a, r) => a + (r.elapsedMs || 0), 0) / results.length)
  assert(okAll.length === COLL.items.length, `100 件详情全部通过（${okAll.length}/100）`, { failures: failures.map((f) => ({ id: f.id, name: f.name, fail: f.fail })) })
  const expectedConsole = round.consoleErrors.splice(errStart)
  const expectedResp = round.failedResponses.splice(respStart)
  item.detail = {
    total: COLL.items.length, passed: okAll.length, avgReadyMs: avgElapsed, maxReadyMs: maxElapsed,
    failures: failures.map((f) => ({ id: f.id, name: f.name, fail: f.fail })),
    expectedInjected: { consoleErrors: expectedConsole.map((e) => e.text), failedResponses: expectedResp.map((e) => ({ status: e.status, url: e.url })) },
    glbNetworkRequestsTotal: glbRequests.length,
    sample: results.filter((_, idx) => idx % 11 === 0)
  }
})

await browser.close()
const saved = saveRound(round, 'round2-collection')
console.log(`ROUND2-COLLECTION saved ${saved.out}`)
console.log(`ROUND2-COLLECTION summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 12).join('\n  '))
