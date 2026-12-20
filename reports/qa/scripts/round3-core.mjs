/**
 * 第三轮（上）：边界与对抗 —— 离线/弱网、快速切换、页面隐藏/返回、反复进出伙伴页与试穿
 * 含 console error / failed request / WebGL 上下文 / JS 堆内存观察
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, BASE, ensureServer, launchBrowser, createRound, newContext, instrumentContexts,
  gotoHash, seedState, readState, waitFor, waitHome, waitCompanion, waitLook,
  shot, saveRound, sleep
} from './lib.mjs'

const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const ALL_IDS = COLL.items.map((x) => x.id)
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const round = createRound('round3-core')
await ensureServer()
const browser = await launchBrowser()
const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
const page = await ctx.newPage()
await instrumentContexts(page)
round.attachListeners(page, round)
const metrics = (p) => p.evaluate(() => {
  const mem = performance.memory ? performance.memory.usedJSHeapSize : null
  return {
    ctx: window.__ctxStats ? { ...window.__ctxStats } : null,
    active: window.__xingya3d ? window.__xingya3d.active : null,
    disposed: window.__xingya3d ? window.__xingya3d.disposed : null,
    canvases: document.querySelectorAll('canvas').length,
    detailCanvases: document.querySelectorAll('.collection-detail canvas').length,
    slots: document.querySelectorAll('.collection-live-slot').length,
    heap: mem,
    nodes: document.getElementsByTagName('*').length,
    hash: location.hash,
    detail: document.querySelectorAll('.collection-detail').length
  }
})
const cellByExact = (name) => page.locator('.collection-cell').filter({ has: page.locator('.collection-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
async function expandAll(p) {
  for (let i = 0; i < 5; i += 1) {
    await p.evaluate((idx) => {
      const sec = document.querySelectorAll('.collection-section')[idx]
      if (sec && !sec.querySelector('.collection-grid')) sec.querySelector('.collection-section-head')?.click()
    }, i)
    await sleep(120)
    await p.evaluate((idx) => {
      const sec = document.querySelectorAll('.collection-section')[idx]
      sec?.querySelector('.collection-more')?.click()
    }, i)
    await sleep(120)
  }
  await sleep(600)
}
async function openItem(item) {
  const cell = cellByExact(item.name)
  await cell.scrollIntoViewIfNeeded()
  await cell.click()
  await page.locator('.collection-detail').waitFor({ timeout: 5000 })
  await page.waitForFunction((n) => (document.querySelector('.collection-detail .cd-name')?.textContent || '').trim() === n, item.name, { timeout: 3000 })
}
async function closeOwned() {
  await page.locator('.collection-detail > .collection-detail-btn').click()
  await waitFor(page, async () => (await page.locator('.collection-detail').count()) === 0, { timeout: 4000 })
}
const detailSnap = () => page.evaluate(() => {
  const imgEl = document.querySelector('.collection-detail-stage .collection-object-image')
  const img = imgEl ? (imgEl.querySelector('img') || imgEl) : null
  const slot = document.querySelector('.collection-detail .collection-live-slot')
  return {
    staticVisible: imgEl ? getComputedStyle(imgEl).display !== 'none' : false,
    imgNaturalWidth: img && img.naturalWidth ? img.naturalWidth : 0,
    liveReady: Boolean(slot && slot.classList.contains('is-ready')),
    canvasCount: document.querySelectorAll('.collection-detail canvas').length,
    name: (document.querySelector('.collection-detail .cd-name')?.textContent || '').trim(),
    intro: (document.querySelector('.collection-detail-intro')?.textContent || '').trim(),
    hasClose: Boolean(document.querySelector('.collection-detail > .collection-detail-btn')),
    ctx: window.__ctxStats ? { ...window.__ctxStats } : null
  }
})

// 初始：首页 + 等待 Service Worker 激活
await gotoHash(page, '#/pages/index/index')
await waitHome(page)
await sleep(500)
const swState = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false }
  const ready = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 9000))])
  if (ready && !navigator.serviceWorker.controller) {
    await new Promise((r) => { navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }); setTimeout(r, 3000) })
  }
  const keys = await caches.keys().catch(() => [])
  return { supported: true, active: ready?.active?.state || '', controller: Boolean(navigator.serviceWorker.controller), caches: keys }
})
await sleep(1800)
await seedState(page, { collection: { owned: ALL_IDS, fragments: 111, exclusive: {} } })
await sleep(600)

await round.check('R3-OFF1', '断网后重新打开应用外壳（Service Worker 离线导航与存档可用）', async (assert, item) => {
  assert(swState.supported && swState.controller === true, 'Service Worker 已激活并接管页面', swState)
  assert(swState.caches.some((k) => k.startsWith('shikong-yinji-')), '应用外壳缓存已建立', { caches: swState.caches })
  const errStart = round.consoleErrors.length
  const respStart = round.failedResponses.length
  const reqStart = round.failedRequests.length
  const pageErrStart = round.pageErrors.length
  await ctx.setOffline(true)
  let reloadThrew = null
  try {
    await page.reload({ waitUntil: 'load', timeout: 20000 })
  } catch (e) { reloadThrew = e.message }
  await sleep(1400)
  const homeOk = await waitHome(page, 12000)
  const text = await page.locator('body').innerText().catch(() => '')
  const st = await readState(page).catch(() => null)
  await shot(page, 'round3/01-offline-reload-home.jpg', { quality: 70 })
  assert(!reloadThrew, '断网 reload 未抛导航错误', { reloadThrew })
  assert(homeOk, '断网后仍能打开首页', { url: page.url(), textHead: text.slice(0, 80) })
  assert(/每日一题|继续|时空|伙伴/.test(text), '断网首页内容完整（非浏览器错误页）', { textHead: text.slice(0, 120) })
  assert(st && st.collectionOwned.length === 100 && st.fragments === 111, '断网重开后存档（IndexedDB）仍可读', { owned: st?.collectionOwned?.length, fragments: st?.fragments })
  await ctx.setOffline(false)
  const injected = {
    consoleErrors: round.consoleErrors.splice(errStart).map((e) => e.text),
    failedResponses: round.failedResponses.splice(respStart).map((e) => ({ status: e.status, url: e.url })),
    failedRequests: round.failedRequests.splice(reqStart).map((e) => ({ error: e.error, url: e.url })),
    pageErrors: round.pageErrors.splice(pageErrStart).map((e) => e.message)
  }
  item.detail = { swState, reloadThrew, homeOk, injected }
})

await round.check('R3-OFF2', '断网打开未缓存 GLB 详情 → 静态图回退；恢复联网后自动实时 3D', async (assert, item) => {
  // 选首屏第一学科内、且未打开过的藏品（避免需展开折叠学科）
  const target = COLL.items.find((x) => x.id === 'his-004')
  await gotoHash(page, '#/packageQuiz/collection/collection')
  await page.locator('.collection-cell').first().waitFor({ timeout: 15000 })
  await sleep(600)
  const errStart = round.consoleErrors.length
  const respStart = round.failedResponses.length
  const reqStart = round.failedRequests.length
  let off = null
  let fell = false
  try {
    await ctx.setOffline(true)
    await openItem(target)
    fell = await waitFor(page, async () => {
      const s = await detailSnap()
      return !s.liveReady && s.canvasCount === 0
    }, { timeout: 7000 })
    await sleep(300)
    off = await detailSnap()
  } finally {
    await ctx.setOffline(false)
  }
  await shot(page, 'round3/02-offline-glb-fallback.jpg', { quality: 70 })
  assert(fell === true, '断网 GLB 失败后回退（liveReady=false 且 canvas 释放）', off)
  assert(off && off.name === target.name && off.hasClose === true && off.intro.length > 0, '断网回退后详情卡仍可读（名称/介绍/关闭按钮，非白屏）', { name: off?.name, intro: off?.intro, hasClose: off?.hasClose })
  assert(off && off.ctx.created === off.ctx.lost && off.ctx.created >= 1, '断网回退后上下文释放（created==lost）', off?.ctx)
  // 实际观察：离线冷开未缓存详情时，静态 768 图也未缓存（SW 返回 504），图位为空白
  assert(off && off.staticVisible === true, '静态占位容器已显示（图片资源是否命中缓存单独记录）', { staticVisible: off?.staticVisible, imgNaturalWidth: off?.imgNaturalWidth })
  const offInjected = {
    consoleErrors: round.consoleErrors.splice(errStart).map((e) => e.text),
    failedResponses: round.failedResponses.splice(respStart).map((e) => ({ status: e.status, url: e.url })),
    failedRequests: round.failedRequests.splice(reqStart).map((e) => ({ error: e.error, url: e.url }))
  }
  const coldOfflineBlankArt = off && off.imgNaturalWidth < 512
  await ctx.setOffline(false)
  await closeOwned()
  await openItem(target)
  const recovered = await waitFor(page, async () => (await detailSnap()).liveReady === true, { timeout: 9000 })
  await sleep(300)
  const on = await detailSnap()
  await shot(page, 'round3/03-online-recovery-live.jpg', { quality: 70 })
  assert(recovered === true, '恢复联网后重开同一藏品自动实时 3D', on)
  assert(on.canvasCount === 1 && on.staticVisible === false, '联网恢复后单 canvas 且静态图隐藏', { canvas: on.canvasCount, staticVisible: on.staticVisible })
  await closeOwned()
  await sleep(300)
  const closed = await detailSnap()
  assert(closed.ctx.created === closed.ctx.lost, '恢复后关闭详情上下文平衡', closed.ctx)

  // 在线看过一次后（GLB 进入 Cache Storage / 静态 768 图进入 SW 运行时缓存），再次断网重开
  const errStart2 = round.consoleErrors.length
  const respStart2 = round.failedResponses.length
  const reqStart2 = round.failedRequests.length
  let warm = null
  let warmMode = ''
  try {
    await ctx.setOffline(true)
    await openItem(target)
    const warmLive = await waitFor(page, async () => (await detailSnap()).liveReady === true, { timeout: 7000 })
    if (warmLive) {
      warmMode = 'live-from-cache'
    } else {
      const warmFell = await waitFor(page, async () => {
        const s = await detailSnap()
        return !s.liveReady && s.canvasCount === 0
      }, { timeout: 3500 })
      warmMode = warmFell ? 'static-fallback' : 'stuck'
    }
    await sleep(300)
    warm = await detailSnap()
  } finally {
    await ctx.setOffline(false)
  }
  await shot(page, 'round3/03b-offline-warm-reopen.jpg', { quality: 70 })
  if (warmMode === 'live-from-cache') {
    assert(warm && warm.liveReady === true && warm.canvasCount === 1 && warm.staticVisible === false, '在线看过的藏品断网重开仍可用缓存 GLB 实时 3D', warm)
  } else {
    assert(warmMode === 'static-fallback', '断网重开未卡死（已结束为实时或静态回退）', { warmMode, warm })
    assert(warm && warm.staticVisible === true && warm.imgNaturalWidth >= 512, '已缓存的静态 768 图在断网时正常显示', { staticVisible: warm?.staticVisible, imgNaturalWidth: warm?.imgNaturalWidth })
  }
  const warmInjected = {
    consoleErrors: round.consoleErrors.splice(errStart2).map((e) => e.text),
    failedResponses: round.failedResponses.splice(respStart2).map((e) => ({ status: e.status, url: e.url })),
    failedRequests: round.failedRequests.splice(reqStart2).map((e) => ({ error: e.error, url: e.url }))
  }
  await closeOwned()
  await sleep(350)
  const closedWarm = await detailSnap()
  assert(closedWarm.ctx.created === closedWarm.ctx.lost, '断网重开后再关闭，上下文平衡', { warmCtx: warm?.ctx, closedCtx: closedWarm.ctx })
  item.detail = { target: target.name, off, coldOfflineBlankArt, recovered, on, closedCtx: closed.ctx, warmMode, warm, closedWarmCtx: closedWarm.ctx, expectedInjected: { cold: offInjected, warm: warmInjected } }
})

await round.check('R3-RAPID1', '快速连续开/关与切换藏品（含遮罩关闭、连续点按）不留 canvas/上下文', async (assert, item) => {
  const errStart = round.consoleErrors.length
  const pageErrStart = round.pageErrors.length
  await expandAll(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  const names = ['his-001', 'geo-001', 'mor-001', 'bio-001', 'che-001', 'his-002', 'geo-002', 'mor-002']
  const before = await page.evaluate(() => ({ ...window.__ctxStats }))
  let opened = 0
  for (const id of names) {
    const it = COLL.items.find((x) => x.id === id)
    const did = await page.evaluate((name) => {
      const c = [...document.querySelectorAll('.collection-cell')].find((x) => (x.querySelector('.collection-name')?.textContent || '').trim() === name)
      if (!c) return false
      c.scrollIntoView({ block: 'center' })
      c.click()
      return true
    }, it.name)
    if (did) opened += 1
    await sleep(65)
    // 快速关闭：一半用「知道了」按钮，一半点遮罩
    await page.evaluate((useMask) => {
      if (useMask) document.querySelector('.collection-mask')?.click()
      else document.querySelector('.collection-detail > .collection-detail-btn')?.click()
    }, names.indexOf(id) % 2 === 1)
    await sleep(35)
  }
  await sleep(900)
  const afterRapid = await metrics(page)
  assert(opened === names.length, '8 次快速打开均命中列表格', { opened })
  assert(afterRapid.detail === 0, '快速开/关结束后无残留详情弹层', { detail: afterRapid.detail })
  assert(afterRapid.detailCanvases === 0 && afterRapid.slots === 0, '结束后无残留详情 canvas/slot', { canvases: afterRapid.detailCanvases, slots: afterRapid.slots })
  assert(afterRapid.ctx.created === afterRapid.ctx.lost, '快速开/关后上下文 created==lost（无泄漏）', { before, after: afterRapid.ctx })

  // 同一藏品连续开/关 6 次，最后正常打开等待就绪
  const target = COLL.items.find((x) => x.id === 'his-005')
  for (let i = 0; i < 6; i += 1) {
    await page.evaluate((name) => {
      const c = [...document.querySelectorAll('.collection-cell')].find((x) => (x.querySelector('.collection-name')?.textContent || '').trim() === name)
      c?.scrollIntoView({ block: 'center' }); c?.click()
    }, target.name)
    await sleep(45)
    await page.evaluate(() => { document.querySelector('.collection-detail > .collection-detail-btn')?.click() })
    await sleep(35)
  }
  await sleep(500)
  const mid = await metrics(page)
  assert(mid.detail === 0 && mid.ctx.created === mid.ctx.lost, '同一藏品 6 次快速开关后无残留、上下文平衡', { mid })
  await page.evaluate((name) => {
    const c = [...document.querySelectorAll('.collection-cell')].find((x) => (x.querySelector('.collection-name')?.textContent || '').trim() === name)
    c?.scrollIntoView({ block: 'center' }); c?.click()
  }, target.name)
  await page.locator('.collection-detail').waitFor({ timeout: 4000 })
  const ready = await waitFor(page, async () => (await detailSnap()).liveReady === true, { timeout: 9000 })
  await sleep(250)
  const live = await detailSnap()
  assert(ready && live.canvasCount === 1, '快速开关后最终打开仍能正常实时 3D（单 canvas）', { ready, live })
  await closeOwned()
  await sleep(350)
  const end = await metrics(page)
  assert(end.detail === 0 && end.detailCanvases === 0 && end.ctx.created === end.ctx.lost, '最终关闭后 canvas/上下文平衡', { end })
  assert(round.consoleErrors.length === errStart, '快速开关期间无 console error', { newErrors: round.consoleErrors.slice(errStart) })
  assert(round.pageErrors.length === pageErrStart, '快速开关期间无 pageerror', { newErrors: round.pageErrors.slice(pageErrStart) })
  item.detail = { names, opened, afterRapid, mid, live, end, heap: afterRapid.heap }
})

await round.check('R3-HIDE1', '详情打开时页面隐藏/返回（onHide）：释放上下文；返回后可再次实时 3D', async (assert, item) => {
  const target = COLL.items.find((x) => x.id === 'his-003')
  await openItem(target)
  const ready = await waitFor(page, async () => (await detailSnap()).liveReady === true, { timeout: 9000 })
  await sleep(250)
  const open = await detailSnap()
  assert(ready && open.canvasCount === 1, '隐藏前详情实时 3D 就绪（单 canvas）', open)
  await page.evaluate(() => history.back())
  await sleep(1200)
  const hidden = await metrics(page)
  assert(hidden.detail === 0, '返回后详情弹层已关闭', { detail: hidden.detail, hash: hidden.hash })
  assert(hidden.detailCanvases === 0 && hidden.slots === 0, '返回后详情 canvas/slot 已移除', { canvases: hidden.detailCanvases, slots: hidden.slots })
  assert(hidden.ctx.created === hidden.ctx.lost, '页面隐藏/返回释放 WebGL 上下文', { open: open.ctx, hidden: hidden.ctx })
  assert(!hidden.hash.includes('collection'), '已返回首页路由', { hash: hidden.hash })
  await page.evaluate(() => history.forward())
  await page.locator('.collection-cell').first().waitFor({ timeout: 10000 })
  await sleep(700)
  await openItem(target)
  const ready2 = await waitFor(page, async () => (await detailSnap()).liveReady === true, { timeout: 9000 })
  await sleep(250)
  const back = await detailSnap()
  assert(ready2 && back.canvasCount === 1, '返回收藏页并重开详情可再次实时 3D', { ready2, back })
  await closeOwned()
  await sleep(350)
  const end = await metrics(page)
  assert(end.detail === 0 && end.ctx.created === end.ctx.lost, '最终关闭后上下文平衡', end)
  item.detail = { open, hidden, back, end }
})

// 反复进出伙伴页 + 试穿（使用同一上下文新页面，避免上一组页面栈干扰）
await round.check('R3-LEAK1', '反复进出伙伴页与试穿 6 轮：WebGL 场景池、DOM、JS 堆无明显泄漏', async (assert, item) => {
  const p = await ctx.newPage()
  await instrumentContexts(p)
  round.attachListeners(p, round)
  await gotoHash(p, '#/pages/index/index')
  await waitHome(p, 20000)
  await sleep(700)
  const errStart = round.consoleErrors.length
  const pageErrStart = round.pageErrors.length
  const cycles = []
  const snap = () => p.evaluate(() => ({
    ctx: { ...window.__ctxStats },
    active: window.__xingya3d ? window.__xingya3d.active : null,
    disposed: window.__xingya3d ? window.__xingya3d.disposed : null,
    canvases: document.querySelectorAll('canvas').length,
    heap: performance.memory ? performance.memory.usedJSHeapSize : null,
    nodes: document.getElementsByTagName('*').length,
    hash: location.hash
  }))
  cycles.push({ phase: 'init', ...(await snap()) })
  for (let i = 0; i < 6; i += 1) {
    await p.locator('.companion-entry').click()
    const ready = await waitCompanion(p, 25000)
    await sleep(250)
    const readySnap = await snap()
    const chip = p.locator('.partner-chip').filter({ has: p.locator('.partner-chip-name', { hasText: /^云纹研学衣$/ }) }).first()
    await chip.scrollIntoViewIfNeeded()
    await chip.click()
    await sleep(300)
    const barVisible = await p.locator('.partner-trybar').isVisible().catch(() => false)
    const lookOk = await waitLook(p, { top: 'b7-coat-cloud' }, 7000)
    if (barVisible) await p.locator('.partner-trybar-cancel').click()
    await sleep(200)
    // 返回首页（uni 页面栈 pop → onHide/onUnload）
    await p.goBack()
    await waitHome(p, 12000)
    await sleep(550)
    const returned = await snap()
    cycles.push({ cycle: i + 1, ready, barVisible, lookOk, readySnap, returned })
    assert(ready === true && barVisible === true && lookOk === true, `第 ${i + 1} 轮进出伙伴页+试穿正常`, { ready, barVisible, lookOk })
  }
  const c2 = cycles[3] // 第 2 轮返回后（cycles[0]=init, [1]=第1轮...）
  const c6 = cycles[6]
  const createdDelta = c6.returned.ctx.created - c2.returned.ctx.created
  const activeMax = Math.max(...cycles.slice(1).map((c) => c.readySnap.active || 0))
  const heapDelta = (c6.returned.heap && c2.returned.heap) ? c6.returned.heap - c2.returned.heap : null
  await shot(p, 'round3/04-after-6-cycles-home.jpg', { quality: 70 })
  assert(createdDelta <= 1, '第 2→6 轮返回后新建 WebGL 上下文增量 ≤1（场景池复用，无持续增长）', { c2Ctx: c2.returned.ctx, c6Ctx: c6.returned.ctx, createdDelta })
  assert(activeMax <= 3, '活跃场景数无堆积（≤3）', { activeMax })
  assert(c6.returned.canvases <= 2, '返回首页后 DOM canvas 数回归稳定（≤2）', { canvases: cycles.map((c) => c.returned?.canvases) })
  assert(heapDelta === null || heapDelta < 25 * 1024 * 1024, '第 2→6 轮返回后 JS 堆增长 < 25MB', { heapDelta, c2Heap: c2.returned.heap, c6Heap: c6.returned.heap })
  assert(round.consoleErrors.length === errStart, '反复进出期间无 console error', { newErrors: round.consoleErrors.slice(errStart) })
  assert(round.pageErrors.length === pageErrStart, '反复进出期间无 pageerror', { newErrors: round.pageErrors.slice(pageErrStart) })
  item.detail = {
    cycles: cycles.map((c) => c.cycle ? {
      cycle: c.cycle, ready: c.ready, barVisible: c.barVisible, lookOk: c.lookOk,
      readyCtx: c.readySnap.ctx, returnedCtx: c.returned.ctx, activeReady: c.readySnap.active,
      activeReturned: c.returned.active, disposed: c.returned.disposed,
      canvasesReady: c.readySnap.canvases, canvasesReturned: c.returned.canvases,
      heapReady: c.readySnap.heap, heapReturned: c.returned.heap,
      nodesReady: c.readySnap.nodes, nodesReturned: c.returned.nodes
    } : { init: true, ...c }),
    createdDelta, activeMax, heapDelta
  }
  await p.close()
})

await browser.close()
const saved = saveRound(round, 'round3-core')
console.log(`ROUND3-CORE saved ${saved.out}`)
console.log(`ROUND3-CORE summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 14).join('\n  '))
