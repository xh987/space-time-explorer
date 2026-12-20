/**
 * 第三轮（下）：多视口版式（375/430 × DPR2/3）与对抗性 GLB 故障（500/超时/畸形/中断/空包/204）
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, BASE, ensureServer, launchBrowser, createRound, newContext, instrumentContexts,
  gotoHash, seedState, readState, waitFor, waitHome, waitCompanion, waitLook,
  shot, saveRound, sleep
} from './lib.mjs'

const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const round = createRound('round3-edge')
await ensureServer()
const browser = await launchBrowser()

const chipByName = (page, name) => page.locator('.partner-chip').filter({ has: page.locator('.partner-chip-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
const cellByName = (page, name) => page.locator('.collection-cell').filter({ has: page.locator('.collection-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
const layoutMetrics = (page) => page.evaluate(() => {
  const doc = document.documentElement
  return {
    innerW: window.innerWidth, innerH: window.innerHeight,
    scrollW: doc.scrollWidth, bodyScrollW: document.body.scrollWidth,
    overflowX: Math.max(doc.scrollWidth, document.body.scrollWidth) - window.innerWidth,
    dpr: window.devicePixelRatio,
    hash: location.hash
  }
})
const rectOf = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }
}, sel)

// ==================== V. 四档视口版式 ====================
const VIEWPORTS = [
  { width: 375, height: 812, dpr: 2 },
  { width: 375, height: 812, dpr: 3 },
  { width: 430, height: 932, dpr: 2 },
  { width: 430, height: 932, dpr: 3 }
]
for (const vp of VIEWPORTS) {
  const tag = `${vp.width}x${vp.height}-dpr${vp.dpr}`
  const ctx = await newContext(browser, vp)
  let page = await ctx.newPage()
  await instrumentContexts(page)
  round.attachListeners(page, round)
  const freshPage = async () => {
    await page.close()
    page = await ctx.newPage()
    await instrumentContexts(page)
    round.attachListeners(page, round)
  }
  await round.check(`R3-V-${tag}`, `视口 ${tag}：首页/伙伴 3D/试穿/商店/收藏详情版式与触控布局`, async (assert, item) => {
    const detail = { viewport: { ...vp }, metrics: {} }
    // 首页
    await gotoHash(page, '#/pages/index/index')
    assert(await waitHome(page, 25000), '首页加载')
    await sleep(500)
    let m = await layoutMetrics(page)
    detail.metrics.home = m
    assert(m.overflowX <= 1, '首页无横向溢出', m)
    const cta = await rectOf(page, '.continue-cta')
    assert(cta && cta.left >= -1 && cta.right <= vp.width + 1 && cta.w > 100 && cta.h >= 32, '首页主 CTA 完整落在视口内且可点', cta)
    await shot(page, `round3/${tag}-01-home.jpg`, { quality: 66 })

    await seedState(page, { coins: 5000, collection: { owned: ['his-001', 'geo-001'], fragments: 20, exclusive: {} } })
    await sleep(300)

    // 伙伴页 3D
    await gotoHash(page, '#/packageQuiz/companion/companion')
    const ready = await waitCompanion(page, 25000)
    assert(ready, '伙伴 3D 就绪')
    await sleep(500)
    m = await layoutMetrics(page)
    detail.metrics.companion = m
    assert(m.overflowX <= 1, '伙伴页无横向溢出', m)
    const hero = await rectOf(page, '.companion-hero canvas')
    detail.hero = hero
    assert(hero && hero.w >= Math.min(vp.width * 0.6, 280) && hero.h >= 160 && hero.left >= -1 && hero.right <= vp.width + 1, '3D 舞台 canvas 尺寸合理且未溢出视口', hero)
    await shot(page, `round3/${tag}-02-companion.jpg`, { quality: 66 })

    // 试穿条
    const chip = chipByName(page, '云纹研学衣')
    await chip.scrollIntoViewIfNeeded()
    await chip.click()
    await page.locator('.partner-trybar').waitFor({ timeout: 5000 })
    await sleep(350)
    const barRect = await rectOf(page, '.partner-trybar')
    detail.trybar = barRect
    assert(barRect && barRect.left >= -1 && barRect.right <= vp.width + 1 && barRect.w >= vp.width * 0.7, '试穿结算条落在视口内', barRect)
    assert(await waitLook(page, { top: 'b7-coat-cloud' }, 8000), '试穿层已切到 b7-coat-cloud')
    await shot(page, `round3/${tag}-03-tryon.jpg`, { quality: 66 })
    await page.locator('.partner-trybar-cancel').click()
    await sleep(300)

    // 商店（新开页面沿用同一存档，隔离上一页 3D 上下文）
    await freshPage()
    await gotoHash(page, '#/pages/profile/profile')
    await page.locator('.shop-entry').waitFor({ timeout: 4000 })
    await page.locator('.shop-entry').click()
    await page.locator('.shop-layer').waitFor({ timeout: 10000 })
    await sleep(500)
    m = await layoutMetrics(page)
    detail.metrics.shop = m
    assert(m.overflowX <= 1, '商店打开后无横向溢出', m)
    const layerRect = await rectOf(page, '.shop-layer')
    detail.shopLayer = layerRect
    assert(layerRect && layerRect.left >= -1 && layerRect.right <= vp.width + 1 && layerRect.bottom <= vp.height + 1, '商店弹层完整落在视口内', layerRect)
    const closeRect = await rectOf(page, '.shop-layer-close')
    assert(closeRect && closeRect.w >= 24 && closeRect.h >= 24 && closeRect.right <= vp.width + 1, '商店关闭按钮在视口内且热区 ≥24px', closeRect)
    await shot(page, `round3/${tag}-04-shop.jpg`, { quality: 66 })

    // 收藏列表 + 详情实时 3D
    await freshPage()
    await gotoHash(page, '#/packageQuiz/collection/collection')
    await page.locator('.collection-cell').first().waitFor({ timeout: 15000 })
    await sleep(600)
    m = await layoutMetrics(page)
    detail.metrics.collection = m
    assert(m.overflowX <= 1, '收藏列表无横向溢出', m)
    const gridInfo = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.collection-cell')]
      const lefts = [...new Set(cells.map((c) => Math.round(c.getBoundingClientRect().left)))]
      const rects = cells.map((c) => { const r = c.getBoundingClientRect(); return { left: r.left, right: r.right, w: r.width } })
      return { cells: cells.length, columns: lefts.length, maxRight: Math.max(...rects.map((r) => r.right)), minWidth: Math.min(...rects.map((r) => r.w)) }
    })
    detail.grid = gridInfo
    assert(gridInfo.columns >= 3 && gridInfo.cells === 9, '收藏网格默认 9 格且 ≥3 列', gridInfo)
    assert(gridInfo.maxRight <= vp.width + 1, '收藏格未超出视口右边界', gridInfo)
    assert(gridInfo.minWidth >= 60, '收藏格宽度可读（≥60px）', gridInfo)

    await cellByName(page, '燧石火种').click()
    await page.locator('.collection-detail').waitFor({ timeout: 6000 })
    const live = await waitFor(page, async () => (await page.locator('.collection-live-slot.is-ready').count()) > 0 && (await page.locator('.collection-detail canvas').count()) === 1, { timeout: 9000 })
    await sleep(350)
    const cardRect = await rectOf(page, '.collection-detail')
    const canvasRect = await rectOf(page, '.collection-detail canvas')
    detail.cardRect = cardRect
    detail.canvasRect = canvasRect
    assert(live === true, '收藏详情实时 3D 就绪')
    assert(cardRect && cardRect.left >= -2 && cardRect.right <= vp.width + 2 && cardRect.top >= -2 && cardRect.bottom <= vp.height + 2, '详情卡完整落在视口内', cardRect)
    assert(canvasRect && canvasRect.w >= 100 && canvasRect.h >= 100 && canvasRect.left >= cardRect.left - 1 && canvasRect.right <= cardRect.right + 1, '实时 3D canvas 位于详情卡内且尺寸合理', canvasRect)
    const sw = await page.evaluate(() => document.body.innerText.includes('实时 3D'))
    assert(sw === false, '无「实时 3D」开关文案')
    await shot(page, `round3/${tag}-05-collection-detail.jpg`, { quality: 66 })
    await page.locator('.collection-detail > .collection-detail-btn').click()
    await sleep(350)
    const ctxEnd = await page.evaluate(() => ({ ...window.__ctxStats, canvases: document.querySelectorAll('.collection-detail canvas').length }))
    assert(ctxEnd.canvases === 0 && ctxEnd.created === ctxEnd.lost, '关闭详情后上下文释放', ctxEnd)

    // 375 DPR3 额外做 100 件长列表滚动与懒加载
    if (vp.width === 375 && vp.dpr === 3) {
      for (let i = 0; i < 5; i += 1) {
        await page.evaluate((idx) => {
          const sec = document.querySelectorAll('.collection-section')[idx]
          if (sec && !sec.querySelector('.collection-grid')) sec.querySelector('.collection-section-head')?.click()
        }, i)
        await sleep(140)
        await page.evaluate((idx) => { document.querySelectorAll('.collection-section')[idx]?.querySelector('.collection-more')?.click() }, i)
        await sleep(140)
      }
      await sleep(800)
      // 仅拥有 2 件，其余显示未发现；验证长列表（隔离存档不影响本检查）→ 先把 collection 补全为 100 件并刷新页面
      // 为避免刷新丢失展开状态，这里直接以未拥有态验证 100 格列表的滚动版式与懒加载
      const listInfo = await page.evaluate(() => ({
        cells: document.querySelectorAll('.collection-cell').length,
        renderedImgs: document.querySelectorAll('.collection-cell img').length,
        locked: document.querySelectorAll('.collection-cell.is-locked').length,
        scrollW: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
      }))
      detail.longList = listInfo
      assert(listInfo.cells === 100, '375 DPR3 展开后 100 格长列表', listInfo)
      assert(listInfo.scrollW - vp.width <= 1, '展开 100 格后仍无横向溢出', listInfo)
      const maxY = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
      const steps = []
      for (const ratio of [0.33, 0.66, 1]) {
        await page.evaluate((y) => window.scrollTo(0, y), Math.round(maxY * ratio))
        await sleep(550)
        steps.push(await page.evaluate(() => ({ y: Math.round(window.scrollY), rendered: document.querySelectorAll('.collection-cell img').length, broken: [...document.querySelectorAll('.collection-cell img')].filter((im) => (im.naturalWidth || 0) === 0).length })))
      }
      detail.longList.steps = steps
      assert(steps[2].y >= maxY - 4, '375 DPR3 可滚动到列表底部', { y: steps[2].y, maxY })
      assert(steps[0].rendered < 100 && steps[2].rendered === 100, '滚动过程中列表图按需渲染（懒加载）', steps)
      assert(steps[2].broken === 0, '滚动到底部无破图', { broken: steps[2].broken })
      await shot(page, 'round3/375x812-dpr3-06-list-bottom.jpg', { quality: 66 })
    }
    item.detail = detail
  })
  await ctx.close()
}

// ==================== F. 对抗性 GLB 故障（SW 阻断以便 Playwright 路由可注入） ====================
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 }, { serviceWorkers: 'block' })
  const page = await ctx.newPage()
  await instrumentContexts(page)
  round.attachListeners(page, round)
  const cases = [
    { id: 'his-006', mode: '500', desc: 'GLB 500' },
    { id: 'his-007', mode: 'timeout', desc: 'GLB 超时（>4s）' },
    { id: 'his-008', mode: 'malformed', desc: 'GLB 200 但内容畸形' },
    { id: 'his-009', mode: 'abort', desc: 'GLB 请求中断' },
    { id: 'his-010', mode: 'empty200', desc: 'GLB 200 空响应体' },
    { id: 'his-011', mode: '204', desc: 'GLB 204 No Content' }
  ]
  await round.check('R3-F1', '对抗性 GLB 故障 6 种：全部回退静态图、释放上下文、无白屏', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index')
    await waitHome(page)
    await sleep(400)
    const owned = cases.map((c) => c.id)
    await seedState(page, { collection: { owned, fragments: 30, exclusive: {} } })
    await sleep(500)
    await gotoHash(page, '#/packageQuiz/collection/collection')
    await page.locator('.collection-cell').first().waitFor({ timeout: 15000 })
    await sleep(600)
    // 展开第一学科全部 20 件，确保 his-006..his-011 在网格内
    await page.evaluate(() => { document.querySelector('.collection-section .collection-more')?.click() })
    await sleep(500)
    const snap = () => page.evaluate(() => {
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
    const results = []
    for (const c of cases) {
      const target = COLL.items.find((x) => x.id === c.id)
      const pattern = `**/static/collection-3d/v1.1/models/${c.id}.glb`
      let seen = 0
      let timer = null
      const handler = async (route) => {
        seen += 1
        try {
          if (c.mode === '500') await route.fulfill({ status: 500, contentType: 'text/plain', body: 'qa 500' })
          else if (c.mode === 'timeout') { timer = setTimeout(() => { route.continue().catch(() => {}) }, 6500) }
          else if (c.mode === 'malformed') await route.fulfill({ status: 200, contentType: 'application/octet-stream', body: 'NOT-A-GLB-CONTENT-'.repeat(4) })
          else if (c.mode === 'abort') await route.abort('failed')
          else if (c.mode === 'empty200') await route.fulfill({ status: 200, contentType: 'application/octet-stream', body: '' })
          else if (c.mode === '204') await route.fulfill({ status: 204, body: '' })
        } catch (e) { /* 请求可能已被页面取消 */ }
      }
      await page.route(pattern, handler)
      const errStart = round.consoleErrors.length
      const respStart = round.failedResponses.length
      const reqStart = round.failedRequests.length
      const pageErrStart = round.pageErrors.length
      const t0 = Date.now()
      const cell = cellByName(page, target.name)
      await cell.scrollIntoViewIfNeeded()
      await cell.click()
      await page.locator('.collection-detail').waitFor({ timeout: 5000 })
      await sleep(500)
      const fell = await waitFor(page, async () => {
        const s = await snap()
        return !s.liveReady && s.canvasCount === 0
      }, { timeout: 6000, interval: 120 })
      const elapsed = Date.now() - t0
      await sleep(250)
      const s = await snap()
      if (c.mode === '500' || c.mode === 'timeout' || c.mode === 'malformed') {
        await shot(page, `round3/fault-${c.mode}-${c.id}.jpg`, { quality: 68 })
      }
      const expected = {
        consoleErrors: round.consoleErrors.splice(errStart).map((e) => e.text),
        failedResponses: round.failedResponses.splice(respStart).map((e) => ({ status: e.status, url: e.url })),
        failedRequests: round.failedRequests.splice(reqStart).map((e) => ({ error: e.error, url: e.url })),
        pageErrors: round.pageErrors.splice(pageErrStart).map((e) => e.message)
      }
      const r = { id: c.id, name: target.name, mode: c.mode, desc: c.desc, seen, elapsedMs: elapsed, fell, snap: s, expected }
      results.push(r)
      assert(seen >= 1, `[${c.desc}] 注入路由命中`, { seen })
      assert(fell === true, `[${c.desc}] 回退到静态占位（liveReady=false 且 canvas 释放）`, { elapsedMs: elapsed, snap: s })
      assert(s.staticVisible === true && s.imgNaturalWidth >= 512, `[${c.desc}] 回退后静态 768 图完整显示（非白屏）`, { staticVisible: s.staticVisible, imgNaturalWidth: s.imgNaturalWidth })
      assert(s.name === target.name, `[${c.desc}] 详情名称正确`, { name: s.name })
      assert(s.switchText === false, `[${c.desc}] 无实时 3D 开关文案`)
      assert(s.ctx.created === s.ctx.lost, `[${c.desc}] 失败回退后上下文 created==lost`, s.ctx)
      if (c.mode === 'timeout') assert(elapsed >= 3600 && elapsed <= 6200, '[GLB 超时] 回退在 ~4s 超时窗口', { elapsedMs: elapsed })
      // 关闭详情，进入下一种故障
      await page.locator('.collection-detail > .collection-detail-btn').click()
      await waitFor(page, async () => (await page.locator('.collection-detail').count()) === 0, { timeout: 4000 })
      await sleep(250)
      const closed = await page.evaluate(() => ({ detailCanvases: document.querySelectorAll('.collection-detail canvas').length, ctx: { ...window.__ctxStats } }))
      assert(closed.detailCanvases === 0 && closed.ctx.created === closed.ctx.lost, `[${c.desc}] 关闭后 canvas=0 且上下文平衡`, closed)
      await page.unroute(pattern, handler).catch(() => {})
      if (timer) clearTimeout(timer)
    }
    const after = await page.evaluate(() => ({
      ctx: { ...window.__ctxStats },
      canvases: document.querySelectorAll('canvas').length,
      heap: performance.memory ? performance.memory.usedJSHeapSize : null,
      nodes: document.getElementsByTagName('*').length
    }))
    assert(results.every((r) => r.fell), '6 种故障全部干净回退', { failed: results.filter((r) => !r.fell).map((r) => r.mode) })
    assert(after.ctx.created === after.ctx.lost && after.canvases === 0, '故障序列结束后无上下文/canvas 残留', after)
    item.detail = { results, after }
  })
  await ctx.close()
}

await browser.close()
const saved = saveRound(round, 'round3-edge')
console.log(`ROUND3-EDGE saved ${saved.out}`)
console.log(`ROUND3-EDGE summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 14).join('\n  '))
