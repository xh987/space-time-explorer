/**
 * beta.13 第二轮 C：四视口 430/375 × DPR2/DPR3（首页/伙伴+衣橱+试穿/商店抽屉/收藏详情含阴影/长列表）
 * 同时统计 consoleErrors / failedResponses / pageErrors 与 WebGL 上下文泄漏
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, gotoHash, seedState, readState,
  waitFor, waitHome, waitCompanion, shot, saveRound, sleep, enterCompanion, openShopDrawer, pwRows, pwCards, openPwCategory, collapsePw, pwSearch, scrollDetailBottom
} from './lib.mjs'

const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const ALL_IDS = COLL.items.map((x) => x.id)
const ONLY = process.env.R2C_ONLY || ''
const PREFIX = process.env.R2C_PREFIX || 'round2c'
const WANT = (k) => !ONLY || ONLY.split(',').includes(k)
const round = createRound(PREFIX)
await ensureServer()
const browser = await launchBrowser()
const closeDetail = async (page) => { await page.locator('.collection-detail > .collection-detail-btn').click(); await waitFor(page, async () => (await page.locator('.collection-detail').count()) === 0, { timeout: 4000 }) }
const expandAll = async (page) => { for (let i = 0; i < 5; i += 1) { await page.evaluate((idx) => { const s = document.querySelectorAll('.collection-section')[idx]; if (s && !s.querySelector('.collection-grid')) s.querySelector('.collection-section-head')?.click() }, i); await sleep(110); await page.evaluate((idx) => { document.querySelectorAll('.collection-section')[idx]?.querySelector('.collection-more')?.click() }, i); await sleep(110) } await sleep(400) }

const VIEWPORTS = [{ width: 430, height: 932, dpr: 2 }, { width: 430, height: 932, dpr: 3 }, { width: 375, height: 812, dpr: 2 }, { width: 375, height: 812, dpr: 3 }]
for (const vp of VIEWPORTS) {
  const tag = `${vp.width}x${vp.height}-dpr${vp.dpr}`
  if (!WANT(tag)) continue
  const ctx = await newContext(browser, vp)
  let page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check(`B13-R2-9-${tag}`, `视口 ${tag}：首页/伙伴 3D/衣橱抽屉（三列、无溢出、dock 可点）/试穿/商店抽屉/收藏详情含阴影；console/failedResponses 归零`, async (assert, item) => {
    const detail = { viewport: vp }
    const e0 = round.consoleErrors.length, fr0 = round.failedResponses.length, pe0 = round.pageErrors.length, fq0 = round.failedRequests.length
    const overflow = () => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth)
    const rect = (s) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) } }, s)
    // 首页
    await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(450)
    let ov = await overflow(); detail.homeOverflow = ov; assert(ov <= 1, '首页无横向溢出', { ov })
    const cta = await rect('.continue-cta'); assert(cta && cta.l >= -1 && cta.r <= vp.width + 1 && cta.w > 100, '首页 CTA 在视口内', cta)
    await shot(page, `round2/vp/${tag}-01-home.jpg`, { quality: 64 })
    // 伙伴页 + 衣橱收起/展开
    await seedState(page, { coins: 5000 }); await sleep(300)
    await enterCompanion(page)
    ov = await overflow(); detail.companionOverflow = ov; assert(ov <= 1, '伙伴页（衣橱总览）无横向溢出', { ov })
    const hero = await rect('.companion-hero canvas'); detail.hero = hero
    assert(hero && hero.w >= 280 && hero.h >= 160 && hero.l >= -1 && hero.r <= vp.width + 1, '3D 舞台 canvas 未溢出且尺寸合理', hero)
    const ovw = await page.evaluate(() => { const pw = document.querySelector('.pw'); const r = pw.getBoundingClientRect(); const rows = [...document.querySelectorAll('.pw-cat')]; return { l: Math.round(r.left), r: Math.round(r.right), rows: rows.length, maxRowR: Math.max(...rows.map((x) => Math.round(x.getBoundingClientRect().right))), minSideL: Math.min(...rows.map((x) => Math.round((x.querySelector('.pw-cat-side')?.getBoundingClientRect() || { left: 0 }).left))) } })
    detail.overview = ovw
    assert(ovw.rows === 14 && ovw.l >= 0 && ovw.r <= vp.width + 1 && ovw.maxRowR <= vp.width + 1 && ovw.minSideL >= 0, '衣橱总览 14 行在视口内且侧栏未越界', ovw)
    await shot(page, `round2/vp/${tag}-02-companion-overview.jpg`, { quality: 64 })
    await openPwCategory(page, 'hairClip')
    const grid = await page.evaluate(() => {
      const pw = document.querySelector('.pw'); const g = document.querySelector('.pw-grid'); const cards = [...document.querySelectorAll('.pw-card')]; const sc = document.querySelector('.pw-detail-scroll')
      const pr = pw.getBoundingClientRect(); const gr = g.getBoundingClientRect()
      return { cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, lefts: new Set(cards.map((c) => Math.round(c.getBoundingClientRect().left))).size, cards: cards.length, gridL: Math.round(gr.left), gridR: Math.round(gr.right), pwL: Math.round(pr.left), pwR: Math.round(pr.right), cardMaxR: Math.max(...cards.map((c) => Math.round(c.getBoundingClientRect().right))), cardMinW: Math.min(...cards.map((c) => c.getBoundingClientRect().width)), scSW: sc.scrollWidth, scCW: sc.clientWidth, ov: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth }
    })
    detail.grid = grid
    assert(grid.cols === 3 && grid.lefts === 3 && grid.cards === 12 && grid.gridL >= grid.pwL && grid.gridR <= grid.pwR + 1, '衣橱展开：三列网格 + 首批 12 张，不超出面板', { cols: grid.cols, lefts: grid.lefts, cards: grid.cards })
    assert(grid.ov <= 1 && grid.scSW <= grid.scCW + 1 && grid.cardMaxR <= vp.width + 1 && grid.cardMinW >= 88, '展开长网格无横向溢出、卡宽 ≥88', { ov: grid.ov, sw: grid.scSW, cw: grid.scCW, maxR: grid.cardMaxR, minW: Math.round(grid.cardMinW) })
    await shot(page, `round2/vp/${tag}-03-wardrobe-expanded.jpg`, { quality: 64 })
    await collapsePw(page)
    // 试穿 + dock 命中
    await openPwCategory(page, 'headwear')
    const cardsH = await pwCards(page)
    if (!cardsH.some((c) => c.id === 'helm-diver')) await pwSearch(page, '潜水')
    await page.locator('.pw-card[data-item-id="helm-diver"] .pw-action').first().click(); await sleep(550)
    await page.locator('.pw').scrollIntoViewIfNeeded(); await sleep(300)
    const dock = await page.evaluate(() => {
      const d = document.querySelector('.pw-dock'); const r = d.getBoundingClientRect()
      const btns = [...d.querySelectorAll('.pw-dock-btn')].map((b) => { const br = b.getBoundingClientRect(); const cx = Math.round(br.left + br.width / 2); const cy = Math.round(br.top + br.height / 2); const hit = document.elementFromPoint(cx, cy); const fl = document.querySelector('.partner-float')?.getBoundingClientRect(); return { text: b.innerText.trim(), action: b.getAttribute('data-action'), l: Math.round(br.left), r: Math.round(br.right), t: Math.round(br.top), b: Math.round(br.bottom), hitInBtn: Boolean(hit && hit.closest('.pw-dock-btn') === b) } })
      const fl = document.querySelector('.partner-float')?.getBoundingClientRect()
      return { dock: { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }, btns, float: fl ? { l: Math.round(fl.left), t: Math.round(fl.top), r: Math.round(fl.right), b: Math.round(fl.bottom) } : null, banner: (document.querySelector('.pw-banner')?.innerText || '').trim() }
    })
    detail.dock = dock
    assert(dock.banner.includes('试穿潜水盔会暂时隐藏眼镜、面饰、耳饰、发夹'), '潜水盔试穿横幅出现', dock.banner)
    assert(dock.dock.l >= 0 && dock.dock.r <= vp.width + 1 && dock.dock.b <= vp.height + 1 && dock.btns.length >= 2, '试穿 dock 在视口内且含 ≥2 按钮', dock.dock)
    assert(dock.btns.every((b) => b.hitInBtn && b.l >= 0 && b.r <= vp.width + 1 && b.b <= vp.height + 1), 'dock 每个按钮命中测试落在按钮自身（不被浮钮遮挡）', dock.btns)
    await shot(page, `round2/vp/${tag}-04-companion-tryon.jpg`, { quality: 64 })
    await page.locator('.pw-dock-btn[data-action="clear-tryon"]').click(); await sleep(400)
    await collapsePw(page)
    // 商店抽屉
    await openShopDrawer(page)
    ov = await overflow(); detail.shopOverflow = ov; assert(ov <= 1, '商店抽屉无横向溢出', { ov })
    const shop = await page.evaluate(() => {
      const pw = document.querySelector('.shop-partner-view .pw'); const r = pw.getBoundingClientRect(); const d = document.querySelector('.shop-partner-view .pw-dock'); const dr = d.getBoundingClientRect()
      const btns = [...d.querySelectorAll('.pw-dock-btn')].map((b) => { const br = b.getBoundingClientRect(); const hit = document.elementFromPoint(Math.round(br.left + br.width / 2), Math.round(br.top + br.height / 2)); return { text: b.innerText.trim().slice(0, 24), action: b.getAttribute('data-action'), b: Math.round(br.bottom), hitInBtn: Boolean(hit && hit.closest('.pw-dock-btn') === b) } })
      const back = document.querySelector('.pw-shop-back')?.getBoundingClientRect()
      return { pw: { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) }, dockText: d.innerText.replace(/\s+/g, ' ').trim().slice(0, 60), dockBottom: Math.round(dr.bottom), btns, back: back ? { l: Math.round(back.left), r: Math.round(back.right), t: Math.round(back.top), b: Math.round(back.bottom) } : null, cats: document.querySelectorAll('.shop-partner-view .pw-cat').length }
    })
    detail.shop = shop
    assert(shop.cats === 14 && shop.pw.l >= 0 && shop.pw.r <= vp.width + 1 && shop.back && shop.back.l >= 0 && shop.back.r <= vp.width + 1, '商店抽屉 14 分类、面板与返回按钮在视口内', { cats: shop.cats, pw: shop.pw, back: shop.back })
    assert(shop.dockBottom <= vp.height + 1 && shop.btns.length >= 1 && shop.btns.every((b) => b.hitInBtn && b.b <= vp.height + 1) && /余额 5000 金币/.test(shop.dockText), '商店抽屉底部「余额/完成」dock 在视口内且可命中', { dockText: shop.dockText, bottom: shop.dockBottom, btns: shop.btns })
    await page.locator('.shop-partner-view .pw-cat[data-category="glasses"]').click(); await sleep(420)
    const sg = await page.evaluate(() => { const g = document.querySelector('.shop-partner-view .pw-grid'); const cs = [...document.querySelectorAll('.shop-partner-view .pw-card')]; return { cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, cards: cs.length, maxR: Math.max(...cs.map((c) => Math.round(c.getBoundingClientRect().right))), ov: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth } })
    detail.shopGrid = sg
    assert(sg.cols === 3 && sg.cards === 12 && sg.maxR <= vp.width + 1 && sg.ov <= 1, '商店抽屉展开眼镜：三列 12 张、无溢出', sg)
    await shot(page, `round2/vp/${tag}-05-shop-drawer.jpg`, { quality: 64 })
    // 收藏详情（新页面，隔离路由栈）
    await page.close(); page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
    await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(250)
    await seedState(page, { collection: { owned: ALL_IDS, fragments: 20, exclusive: {} } }); await sleep(300)
    await gotoHash(page, '#/packageQuiz/collection/collection'); await page.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(550)
    ov = await overflow(); detail.collectionOverflow = ov; assert(ov <= 1, '收藏列表无横向溢出', { ov })
    const cgrid = await page.evaluate(() => { const cs = [...document.querySelectorAll('.collection-cell')]; return { n: cs.length, cols: new Set(cs.map((c) => Math.round(c.getBoundingClientRect().left))).size, maxR: Math.max(...cs.map((c) => c.getBoundingClientRect().right)), minW: Math.min(...cs.map((c) => c.getBoundingClientRect().width)) } })
    detail.cgrid = cgrid; assert(cgrid.n === 9 && cgrid.cols >= 3 && cgrid.maxR <= vp.width + 1 && cgrid.minW >= 60, '收藏 9 格/≥3 列/未溢出/宽≥60', cgrid)
    const firstCellName = (await page.locator('.collection-cell .collection-name').first().innerText().catch(() => '')).trim()
    const targetCell = page.locator('.collection-cell').filter({ has: page.locator('.collection-name', { hasText: /^燧石火种$/ }) }).first()
    if (await targetCell.count()) await targetCell.click(); else await page.locator('.collection-cell').first().click()
    detail.clickedCell = (await targetCell.count()) ? '燧石火种' : firstCellName
    await page.locator('.collection-detail').waitFor({ timeout: 6000 })
    const live = await waitFor(page, async () => (await page.locator('.collection-live-slot.is-ready').count()) > 0 && (await page.locator('.collection-detail canvas').count()) === 1, { timeout: 12000 }); await sleep(450)
    const card = await rect('.collection-detail'); const cv = await rect('.collection-detail canvas'); detail.card = card; detail.canvas = cv
    const sh = await page.evaluate(() => ({ enabled: Boolean(window.__collection3dDebug?.()?.shadow?.enabled), ground: Boolean(window.__collection3dDebug?.()?.shadow?.groundVisible), sw: document.body.innerText.includes('实时 3D'), rootVisible: (() => { const r = document.querySelector('.collection-detail-stage .collection-object-image'); return r ? getComputedStyle(r).display !== 'none' : null })() }))
    detail.shadow = sh
    assert(live === true, '收藏详情实时 3D 就绪'); assert(card && card.l >= -2 && card.r <= vp.width + 2 && card.t >= -2 && card.b <= vp.height + 2, '详情卡完整在视口内', card)
    assert(cv && cv.w >= 100 && cv.h >= 100 && cv.l >= card.l - 1 && cv.r <= card.r + 1, '3D canvas 在卡片内且尺寸合理', cv)
    assert(sh.enabled && sh.ground && sh.sw === false && sh.rootVisible === false, '阴影开启/无开关/静态层隐藏', sh)
    await shot(page, `round2/vp/${tag}-06-collection-detail.jpg`, { quality: 64 })
    await closeDetail(page); await sleep(350)
    const end = await page.evaluate(() => ({ canvas: document.querySelectorAll('.collection-detail canvas').length, ctx: { ...window.__ctxStats } }))
    detail.end = end; assert(end.canvas === 0 && end.ctx.created === end.ctx.lost && end.ctx.created >= 1, '关闭详情后 canvas=0 且 WebGL 上下文 created==lost', end)
    if (vp.width === 375 && vp.dpr === 3) {
      await expandAll(page)
      const li = await page.evaluate(() => ({ cells: document.querySelectorAll('.collection-cell').length, ov: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth, rendered: document.querySelectorAll('.collection-cell img').length }))
      detail.longList = li; assert(li.cells === 100 && li.ov <= 1, '375 DPR3 展开 100 格无溢出', li)
      const maxY = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight); const steps = []
      for (const r of [0.33, 0.66, 1]) { await page.evaluate((y) => window.scrollTo(0, y), Math.round(maxY * r)); await sleep(500); steps.push(await page.evaluate((rr) => ({ r: rr, rendered: document.querySelectorAll('.collection-cell img').length, broken: [...document.querySelectorAll('.collection-cell img')].filter((im) => (im.naturalWidth || 0) === 0).length }), r)) }
      detail.longList.steps = steps
      assert(steps[0].rendered < 100 && steps[2].rendered === 100 && steps[2].broken === 0, '375 DPR3 长列表逐段懒加载无破图', steps)
      await shot(page, 'round2/vp/375x812-dpr3-07-list-bottom.jpg', { quality: 64 })
    }
    detail.errors = { console: round.consoleErrors.length - e0, failedResponses: round.failedResponses.length - fr0, pageErrors: round.pageErrors.length - pe0, failedRequests: round.failedRequests.length - fq0 }
    assert(detail.errors.console === 0 && detail.errors.failedResponses === 0 && detail.errors.pageErrors === 0, '本视口 consoleErrors / failedResponses / pageErrors 均为 0', detail.errors)
    item.detail = detail
  })
  await ctx.close()
}

await browser.close()
const saved = saveRound(round, PREFIX)
console.log(`ROUND2C saved ${saved.out}`)
console.log(`ROUND2C summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 16).join('\n  '))
process.exit(0)
