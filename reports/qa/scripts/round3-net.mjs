/**
 * 第三轮（补充）：弱网（CDP 限速）下首页加载与收藏详情实时 3D / 占位
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, BASE, ensureServer, launchBrowser, createRound, newContext, instrumentContexts,
  gotoHash, seedState, readState, waitFor, waitHome, shot, saveRound, sleep
} from './lib.mjs'

const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const round = createRound('round3-net')
await ensureServer()
const browser = await launchBrowser()
// 阻断 SW，确保 CDP 限速命中首屏资源与 GLB 请求
const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 }, { serviceWorkers: 'block' })
const page = await ctx.newPage()
await instrumentContexts(page)
round.attachListeners(page, round)
const cdp = await ctx.newCDPSession(page)
await cdp.send('Network.enable')
const THROTTLE = { offline: false, latency: 400, downloadThroughput: 400 * 1024, uploadThroughput: 200 * 1024, connectionType: 'cellular4g' }

await round.check('R3-NET1', '弱网（延迟 400ms / 下行 400KB/s）冷启首页与收藏详情实时 3D 占位', async (assert, item) => {
  await cdp.send('Network.emulateNetworkConditions', THROTTLE)
  const t0 = Date.now()
  let loadMs = null
  await page.goto(`${BASE}/#/pages/index/index`, { waitUntil: 'load', timeout: 60000 })
  loadMs = Date.now() - t0
  const homeOk = await waitHome(page, 20000)
  await sleep(800)
  const homeText = (await page.locator('body').innerText()).slice(0, 140)
  await shot(page, 'round3/05-weaknet-home.jpg', { quality: 68 })
  assert(homeOk === true, '弱网下首页可正常渲染', { loadMs })
  assert(loadMs < 30000, '弱网首页 load 时间在 30s 内', { loadMs })
  assert(/开始第一关|每日一题|伙伴/.test(homeText), '弱网首页关键内容可见', { homeText })
  item.detail = { throttle: THROTTLE, loadMs, homeText }

  // 准备藏品数据并进入详情
  await seedState(page, { collection: { owned: ['his-006'], fragments: 8, exclusive: {} } })
  await sleep(500)
  await page.close()
  const p2 = await ctx.newPage()
  await instrumentContexts(p2)
  round.attachListeners(p2, round)
  const cdp2 = await ctx.newCDPSession(p2)
  await cdp2.send('Network.enable')
  await cdp2.send('Network.emulateNetworkConditions', THROTTLE)
  const target = COLL.items.find((x) => x.id === 'his-006')
  await p2.goto(`${BASE}/#/packageQuiz/collection/collection`, { waitUntil: 'load', timeout: 60000 })
  await p2.locator('.collection-cell').first().waitFor({ timeout: 20000 })
  await sleep(700)
  const snap = () => p2.evaluate(() => {
    const imgEl = document.querySelector('.collection-detail-stage .collection-object-image')
    const img = imgEl ? (imgEl.querySelector('img') || imgEl) : null
    const slot = document.querySelector('.collection-detail .collection-live-slot')
    return {
      staticVisible: imgEl ? getComputedStyle(imgEl).display !== 'none' : false,
      imgNaturalWidth: img && img.naturalWidth ? img.naturalWidth : 0,
      liveReady: Boolean(slot && slot.classList.contains('is-ready')),
      canvasCount: document.querySelectorAll('.collection-detail canvas').length,
      name: (document.querySelector('.collection-detail .cd-name')?.textContent || '').trim(),
      switchText: document.body.innerText.includes('实时 3D'),
      ctx: { ...window.__ctxStats }
    }
  })
  const cell = p2.locator('.collection-cell').filter({ has: p2.locator('.collection-name', { hasText: new RegExp(`^${target.name}$`) }) }).first()
  await cell.scrollIntoViewIfNeeded()
  const t1 = Date.now()
  await cell.click()
  await p2.locator('.collection-detail').waitFor({ timeout: 8000 })
  await sleep(450)
  const during = await snap()
  await shot(p2, 'round3/06-weaknet-detail-placeholder.jpg', { quality: 68 })
  assert(during.name === target.name, '弱网下详情已打开并显示名称', { name: during.name })
  assert(during.switchText === false, '弱网加载中无「实时 3D」开关')
  await sleep(250)
  const during2 = await snap()
  assert(during2.staticVisible === true && during2.imgNaturalWidth >= 512, '弱网加载期间显示静态 768 占位图', { staticVisible: during2.staticVisible, imgNaturalWidth: during2.imgNaturalWidth, liveReady: during2.liveReady, canvas: during2.canvasCount })
  assert(during2.canvasCount <= 1, '弱网加载期间 canvas ≤1', { canvas: during2.canvasCount })
  const ready = await waitFor(p2, async () => (await snap()).liveReady === true, { timeout: 9000 })
  const elapsed = Date.now() - t1
  await sleep(350)
  const after = await snap()
  await shot(p2, 'round3/07-weaknet-detail-final.jpg', { quality: 68 })
  item.detail.weakDetail = { target: target.name, elapsedMs: elapsed, ready, during, during2, after }
  if (ready) {
    assert(after.liveReady === true && after.canvasCount === 1, '弱网下 GLB 最终加载成功（实时 3D 单 canvas）', { elapsedMs: elapsed, after })
    assert(after.staticVisible === false, '就绪后静态占位图隐藏', { staticVisible: after.staticVisible })
  } else {
    // 若弱网超过 4s 超时则必须干净回退
    const fell = await waitFor(p2, async () => { const s = await snap(); return !s.liveReady && s.canvasCount === 0 }, { timeout: 5000 })
    const fb = await snap()
    assert(fell === true && fb.staticVisible === true && fb.imgNaturalWidth >= 512, '弱网 GLB 超时后干净回退静态图', { fell, fb })
  }
  await cdp2.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
  await p2.locator('.collection-detail > .collection-detail-btn').click()
  await sleep(350)
  const closed = await p2.evaluate(() => ({ canvases: document.querySelectorAll('.collection-detail canvas').length, ctx: { ...window.__ctxStats } }))
  assert(closed.canvases === 0 && closed.ctx.created === closed.ctx.lost, '弱网详情关闭后 canvas=0 且上下文平衡', closed)
  item.detail.closed = closed
  await p2.close()
})

await browser.close()
await ctx.close()
const saved = saveRound(round, 'round3-net')
console.log(`ROUND3-NET saved ${saved.out}`)
console.log(`ROUND3-NET summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 12).join('\n  '))
