/**
 * 2.1.5 第二轮 C：四视口 430/375 × DPR2/DPR3 全页面回归
 * 首页 / 伙伴+衣橱（总览/展开/试穿/末排）/ 商店抽屉 / 收藏+详情实时3D（缓冲/阴影/释放）/ 答题 / 个人+商店 / 成就
 * 统计 consoleErrors / failedResponses / pageErrors / WebGL 上下文
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, gotoHash, seedState,
  waitFor, waitHome, shot, saveRound, sleep, enterCompanion, openShopDrawer, pwRows, pwCards, openPwCategory, collapsePw, pwSearch
} from './lib.mjs'

const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const ALL_IDS = COLL.items.map((x) => x.id)
const ONLY = process.env.R2C_ONLY || ''
const PREFIX = process.env.R2C_PREFIX || 'reg2c'
const WANT = (k) => !ONLY || ONLY.split(',').includes(k)
const round = createRound(PREFIX)
await ensureServer()
const browser = await launchBrowser()
const closeDetail = async (page) => { await page.locator('.collection-detail-close, [data-action="close-detail"]').first().click(); await waitFor(page, async () => (await page.locator('.collection-detail').count()) === 0, { timeout: 4000 }) }
const expandAll = async (page) => { for (let i = 0; i < 5; i += 1) { await page.evaluate((idx) => { const s = document.querySelectorAll('.collection-section')[idx]; if (s && !s.querySelector('.collection-grid')) s.querySelector('.collection-section-head')?.click() }, i); await sleep(110); await page.evaluate((idx) => { document.querySelectorAll('.collection-section')[idx]?.querySelector('.collection-more')?.click() }, i); await sleep(110) } await sleep(400) }

const PROBE = `(label) => {
  const toast = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast') || document.querySelector('uni-toast')
  if (!toast) return { label, found: false, visible: false }
  const r = toast.getBoundingClientRect(); const c = getComputedStyle(toast)
  const cx = Math.min(window.innerWidth - 1, Math.max(0, r.left + r.width / 2)); const cy = Math.min(window.innerHeight - 1, Math.max(0, r.top + r.height / 2))
  const touched = []; let node = toast
  while (node && node !== document.body) { if (getComputedStyle(node).pointerEvents === 'none') { touched.push([node, node.style.pointerEvents]); node.style.pointerEvents = 'auto' } node = node.parentElement }
  const top = r.width > 0 && r.height > 0 ? document.elementFromPoint(cx, cy) : null
  const topmost = Boolean(top && (top === toast || toast.contains(top) || top.contains(toast)))
  for (const [el, prev] of touched) el.style.pointerEvents = prev
  return { label, found: true, text: (toast.textContent || '').trim(), zIndex: c.zIndex, opacity: c.opacity, rect: { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }, topTag: top ? top.tagName.toLowerCase() + '.' + String(top.className || '').split(/\\s+/).join('.') : null, topmost, visible: r.width > 0 && r.height > 0 && Number(c.opacity) > 0 && c.display !== 'none' && c.visibility !== 'hidden' && topmost }
}`
const waitToast = async (page, timeout = 4000) => { const ok = await waitFor(page, async () => page.evaluate(() => { const el = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast'); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (el.textContent || '').trim().length > 0 }), { timeout, interval: 50 }); await sleep(120); return ok }

const VIEWPORTS = [{ width: 430, height: 932, dpr: 2 }, { width: 430, height: 932, dpr: 3 }, { width: 375, height: 812, dpr: 2 }, { width: 375, height: 812, dpr: 3 }]
for (const vp of VIEWPORTS) {
  const tag = `${vp.width}x${vp.height}-dpr${vp.dpr}`
  if (!WANT(tag)) continue
  const ctx = await newContext(browser, vp)
  let page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  const S = (n) => shot(page, `reg2/vp/${tag}-${n}.jpg`, { quality: 64 })
  await round.check(`X215-R2-9-${tag}`, `视口 ${tag}：首页/伙伴 3D/衣橱整页滚动+末排/试穿 dock/商店/收藏详情（缓冲/阴影/释放）/答题/个人/成就；console/failedResponses 归零`, async (assert, item) => {
    const detail = { viewport: vp }
    const e0 = round.consoleErrors.length, fr0 = round.failedResponses.length, pe0 = round.pageErrors.length
    const overflow = (p = page) => p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth)
    const rect = (s, p = page) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }, s)

    // 首页
    await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(350)
    await seedState(page, { coins: 5000 }); await sleep(350)
    let ov = await overflow(); detail.homeOverflow = ov; assert(ov <= 1, '首页无横向溢出', { ov })
    const homeM = await page.evaluate(() => ({ taskTop: +(document.querySelector('.task-group')?.getBoundingClientRect().top + window.scrollY).toFixed(1), entries: document.querySelectorAll('.collect-entry').length, fourFonts: [...document.querySelectorAll('.four-name')].map((e) => getComputedStyle(e).fontSize), fourStatus: [...document.querySelectorAll('.four-status')].map((e) => ({ h: +e.getBoundingClientRect().height.toFixed(1), text: e.textContent.trim() })) }))
    detail.home = homeM
    assert(homeM.entries === 2 && homeM.fourFonts.every((f) => f === '12px'), '首页双入口与任务名 12px', homeM)
    await S('01-home')

    // 伙伴页 + 衣橱
    await enterCompanion(page)
    ov = await overflow(); detail.companionOverflow = ov; assert(ov <= 1, '伙伴页无横向溢出', { ov })
    const heroWrap = await rect('.companion-hero-wrap'); const hero = await rect('.companion-hero canvas')
    detail.hero = { heroWrap, hero }
    assert(heroWrap && Math.abs(heroWrap.w - 300) <= 1 && Math.abs(heroWrap.h - 300) <= 1, '舞台 300×300', heroWrap)
    assert(hero && hero.w >= 280 && hero.w <= 302 && hero.l >= -1 && hero.r <= vp.width + 1, '3D 舞台 canvas 未溢出且接近 300', hero)
    const ovw = await page.evaluate(() => { const pw = document.querySelector('.pw'); const r = pw.getBoundingClientRect(); const rows = [...document.querySelectorAll('.pw-cat')]; return { l: Math.round(r.left), r: Math.round(r.right), rows: rows.length, maxRowR: Math.max(...rows.map((x) => Math.round(x.getBoundingClientRect().right))), minSideL: Math.min(...rows.map((x) => Math.round((x.querySelector('.pw-cat-side')?.getBoundingClientRect() || { left: 0 }).left))) } })
    detail.overview = ovw
    assert(ovw.rows === 14 && ovw.l >= 0 && ovw.r <= vp.width + 1 && ovw.maxRowR <= vp.width + 1 && ovw.minSideL >= 0, '衣橱总览 14 行在视口内', ovw)
    await S('02-companion')
    await openPwCategory(page, 'hairClip')
    const grid = await page.evaluate(() => {
      const pw = document.querySelector('.pw'); const g = document.querySelector('.pw-grid'); const cards = [...document.querySelectorAll('.pw-card')]; const sc = document.querySelector('.pw-detail-scroll') || document.querySelector('.pw-scroll')
      const gr = g.getBoundingClientRect(); const pr = pw.getBoundingClientRect()
      return { cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, lefts: new Set(cards.map((c) => Math.round(c.getBoundingClientRect().left))).size, cards: cards.length, gridL: Math.round(gr.left), gridR: Math.round(gr.right), pwL: Math.round(pr.left), pwR: Math.round(pr.right), cardMaxR: Math.max(...cards.map((c) => Math.round(c.getBoundingClientRect().right))), cardMinW: Math.min(...cards.map((c) => c.getBoundingClientRect().width)), scSW: sc.scrollWidth, scCW: sc.clientWidth, ov: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth, actionMinH: Math.min(...cards.map((c) => +(c.querySelector('.pw-action')?.getBoundingClientRect().height || 0).toFixed(1))) }
    })
    detail.grid = grid
    assert(grid.cols === 3 && grid.lefts === 3 && grid.cards === 12 && grid.gridL >= grid.pwL - 1 && grid.gridR <= grid.pwR + 1, '衣橱展开：三列网格 + 首批 12 张', { cols: grid.cols, lefts: grid.lefts, cards: grid.cards })
    assert(grid.ov <= 1 && grid.cardMaxR <= vp.width + 1 && grid.cardMinW >= 88, '展开长网格无横向溢出、卡宽 ≥88', { ov: grid.ov, maxR: grid.cardMaxR, minW: Math.round(grid.cardMinW) })
    assert(Math.abs(grid.actionMinH - 38) <= 1, '卡片操作按钮 38px（各视口一致）', grid.actionMinH)
    await S('03-wardrobe-expanded')
    // 加载全部并滚到底：末排不被 dock 遮挡
    for (let i = 0; i < 8; i += 1) { const more = await page.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(240) }
    const bottom = await page.evaluate(async () => {
      const cards = [...document.querySelectorAll('.pw-card')]; const last = cards[cards.length - 1]; const dock = document.querySelector('.pw-dock')
      const lastDocBottom = last.getBoundingClientRect().bottom + window.scrollY
      const dockH = dock.getBoundingClientRect().height
      const maxY = document.documentElement.scrollHeight - window.innerHeight
      const target = Math.min(maxY, Math.max(0, lastDocBottom - (window.innerHeight - dockH - 24)))
      window.scrollTo(0, target); await new Promise((r) => setTimeout(r, 500))
      const lr = last.getBoundingClientRect(); const dr = dock.getBoundingClientRect(); const acts = [...last.querySelectorAll('.pw-action, .pw-price')].map((el) => el.getBoundingClientRect().bottom)
      const maxAct = Math.max(...acts)
      return { cards: cards.length, scrollY: Math.round(window.scrollY), target: Math.round(target), lastBottom: +lr.bottom.toFixed(1), maxAct: +maxAct.toFixed(1), dockTop: +dr.top.toFixed(1), dockBottom: +dr.bottom.toFixed(1), gap: +(dr.top - Math.max(lr.bottom, maxAct)).toFixed(1), vh: window.innerHeight, ok: maxAct <= dr.top + 0.5 && lr.bottom <= dr.top + 0.5, dockAtBottom: Math.abs(dr.bottom - window.innerHeight) < 1.5, overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth }
    })
    detail.bottom = bottom
    assert(bottom.ok && bottom.gap >= 16 && bottom.gap <= 34, '滚到底末排完整露出且距 dock≈24', bottom)
    assert(bottom.dockAtBottom && bottom.overflow <= 1, '滚到底 dock 吸底、无横向溢出', { atBottom: bottom.dockAtBottom, ov: bottom.overflow })
    await S('04-wardrobe-bottom')
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200)
    await collapsePw(page)
    // 试穿 + dock 命中（潜水盔）
    await openPwCategory(page, 'headwear')
    const cardsH = await pwCards(page)
    if (!cardsH.some((c) => c.id === 'helm-diver')) await pwSearch(page, '潜水')
    await page.locator('.pw-card[data-item-id="helm-diver"] .pw-action').first().click(); await sleep(550)
    await page.locator('.pw').scrollIntoViewIfNeeded(); await sleep(350)
    const dock = await page.evaluate(() => {
      const d = document.querySelector('.pw-dock'); const r = d.getBoundingClientRect()
      const btns = [...d.querySelectorAll('.pw-dock-btn')].map((b) => { const br = b.getBoundingClientRect(); const cx = Math.round(br.left + br.width / 2); const cy = Math.round(br.top + br.height / 2); const hit = document.elementFromPoint(cx, cy); return { text: b.innerText.trim(), action: b.getAttribute('data-action'), l: Math.round(br.left), r: Math.round(br.right), t: Math.round(br.top), b: Math.round(br.bottom), hitInBtn: Boolean(hit && hit.closest('.pw-dock-btn') === b) } })
      return { dock: { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }, btns, banner: (document.querySelector('.pw-banner')?.innerText || '').trim(), sub: document.querySelector('.pw-dock-sub')?.innerText.trim(), subOverflow: (() => { const el = document.querySelector('.pw-dock-sub'); return el ? el.scrollWidth - el.clientWidth : null })() }
    })
    detail.dock = dock
    assert(dock.banner.includes('试穿潜水盔会暂时隐藏眼镜、面饰、耳饰、发夹'), '潜水盔试穿横幅出现', dock.banner)
    assert(dock.dock.l >= 0 && dock.dock.r <= vp.width + 1 && dock.dock.b <= vp.height + 1 && dock.btns.length >= 2, '试穿 dock 在视口内且含 ≥2 按钮', dock.dock)
    assert(dock.btns.every((b) => b.hitInBtn && b.l >= 0 && b.r <= vp.width + 1 && b.b <= vp.height + 1), 'dock 每个按钮命中测试落在按钮自身', dock.btns)
    assert(dock.subOverflow !== null && dock.subOverflow <= 0, 'dock 副行不溢出（单行省略范围在自身内）', { sub: dock.sub, ov: dock.subOverflow })
    await S('05-companion-tryon')
    await page.locator('.pw-dock-btn[data-action="clear-tryon"]').click(); await sleep(400)
    await collapsePw(page)
    // 商店抽屉
    await openShopDrawer(page)
    ov = await overflow(); detail.shopOverflow = ov; assert(ov <= 1, '商店抽屉无横向溢出', { ov })
    const shop = await page.evaluate(() => {
      const pw = document.querySelector('.shop-partner-view .pw'); const r = pw.getBoundingClientRect(); const d = document.querySelector('.shop-partner-view .pw-dock'); const dr = d.getBoundingClientRect()
      const btns = [...d.querySelectorAll('.pw-dock-btn')].map((b) => { const br = b.getBoundingClientRect(); const hit = document.elementFromPoint(Math.round(br.left + br.width / 2), Math.round(br.top + br.height / 2)); return { text: b.innerText.trim().slice(0, 24), action: b.getAttribute('data-action'), b: Math.round(br.bottom), hitInBtn: Boolean(hit && hit.closest('.pw-dock-btn') === b) } })
      const back = document.querySelector('.pw-shop-back')?.getBoundingClientRect()
      return { pw: { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) }, dockText: d.innerText.replace(/\s+/g, ' ').trim().slice(0, 60), dockBottom: Math.round(dr.bottom), btns, back: back ? { l: Math.round(back.left), r: Math.round(back.right) } : null, cats: document.querySelectorAll('.shop-partner-view .pw-cat').length }
    })
    detail.shop = shop
    assert(shop.cats === 14 && shop.pw.l >= 0 && shop.pw.r <= vp.width + 1 && shop.back && shop.back.l >= 0 && shop.back.r <= vp.width + 1, '商店抽屉 14 分类、面板与返回按钮在视口内', { cats: shop.cats, pw: shop.pw, back: shop.back })
    assert(shop.dockBottom <= vp.height + 1 && shop.btns.length >= 1 && shop.btns.every((b) => b.hitInBtn && b.b <= vp.height + 1) && /余额 5000 金币/.test(shop.dockText), '商店抽屉底部 dock 可命中', shop)
    await page.locator('.shop-partner-view .pw-cat[data-category="glasses"]').click(); await sleep(420)
    const sg = await page.evaluate(() => { const g = document.querySelector('.shop-partner-view .pw-grid'); const cs = [...document.querySelectorAll('.shop-partner-view .pw-card')]; return { cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, cards: cs.length, maxR: Math.max(...cs.map((c) => Math.round(c.getBoundingClientRect().right))), ov: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth } })
    detail.shopGrid = sg
    assert(sg.cols === 3 && sg.cards === 12 && sg.maxR <= vp.width + 1 && sg.ov <= 1, '商店抽屉展开眼镜：三列 12 张、无溢出', sg)
    await S('06-shop-drawer')

    // 收藏 + 详情 3D（新页面隔离）
    await page.close(); page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
    await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(250)
    await seedState(page, { coins: 5000, collection: { owned: ALL_IDS, fragments: 20, exclusive: {} } }); await sleep(300)
    await gotoHash(page, '#/packageQuiz/collection/collection'); await page.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(550)
    ov = await overflow(); detail.collectionOverflow = ov; assert(ov <= 1, '收藏列表无横向溢出', { ov })
    const cgrid = await page.evaluate(() => { const cs = [...document.querySelectorAll('.collection-cell')]; const head = document.querySelector('.collection-head'); return { n: cs.length, cols: new Set(cs.map((c) => Math.round(c.getBoundingClientRect().left))).size, maxR: Math.max(...cs.map((c) => Math.round(c.getBoundingClientRect().right))), minW: Math.min(...cs.map((c) => Math.round(c.getBoundingClientRect().width))), headH: +(head?.getBoundingClientRect().height || 0).toFixed(1), firstCellY: +(cs[0]?.getBoundingClientRect().top || 0).toFixed(1), firstCellDocY: +(cs[0]?.getBoundingClientRect().top + window.scrollY || 0).toFixed(1), completeBanner: /已集齐全部收藏/.test(head?.textContent || '') } })
    detail.cgrid = cgrid; assert(cgrid.n === 9 && cgrid.cols >= 3 && cgrid.maxR <= vp.width + 1 && cgrid.minW >= 60, '收藏 9 格/≥3 列/未溢出/宽≥60', cgrid)
    // 100/100 时页头会额外包含“已集齐全部收藏”称号横幅（约 +72.5px），属正常内容；非全收集时为 121
    assert(Math.abs(cgrid.headH - 121) <= 6 || (cgrid.completeBanner && cgrid.headH >= 180 && cgrid.headH <= 205), '收藏页头≈121（100/100 含集齐横幅 ≤205）', { headH: cgrid.headH, banner: cgrid.completeBanner })
    await S('07-collection-grid')
    const targetCell = page.locator('.collection-cell').filter({ has: page.locator('.collection-name', { hasText: /^燧石火种$/ }) }).first()
    await targetCell.scrollIntoViewIfNeeded(); await targetCell.click()
    await page.locator('.collection-detail').waitFor({ timeout: 6000 })
    const live = await waitFor(page, async () => (await page.locator('.collection-live-slot.is-ready').count()) > 0 && (await page.locator('.collection-detail canvas').count()) === 1, { timeout: 15000 }); await sleep(450)
    const card = await rect('.collection-detail-card'); const cv = await rect('.collection-detail canvas'); const cvInfo = await page.evaluate(() => { const c = document.querySelector('.collection-detail canvas'); const slot = document.querySelector('.collection-live-slot'); const sr = slot.getBoundingClientRect(); const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3); return { attrW: c?.width, attrH: c?.height, slotW: +sr.width.toFixed(1), slotH: +sr.height.toFixed(1), expW: Math.round(Math.round(sr.width) * dpr), expH: Math.round(Math.round(sr.height) * dpr) } })
    detail.detail = { card, cv, cvInfo }
    const sh = await page.evaluate(() => ({ enabled: Boolean(window.__collection3dDebug?.()?.shadow?.enabled), ground: Boolean(window.__collection3dDebug?.()?.shadow?.groundVisible), sw: document.body.innerText.includes('实时 3D'), rootVisible: (() => { const r = document.querySelector('.collection-detail-stage .collection-object-image'); return r ? getComputedStyle(r).display !== 'none' : null })(), chip: document.querySelector('.collection-live-chip')?.textContent.trim() }))
    detail.shadow = sh
    assert(live === true, '收藏详情实时 3D 就绪')
    assert(card && card.l >= -2 && card.r <= vp.width + 2 && card.t >= -2 && card.b <= vp.height + 2, '详情大卡完整在视口内', card)
    assert(cvInfo.attrW === cvInfo.expW && cvInfo.attrH === cvInfo.expH, `canvas 缓冲=槽位 CSS×DPR（期望 ${cvInfo.expW}×${cvInfo.expH}，实测 ${cvInfo.attrW}×${cvInfo.attrH}）`, cvInfo)
    if (vp.width === 430 && vp.dpr === 3) assert(cvInfo.attrW === 426 && cvInfo.attrH === 426, '430 DPR3 canvas 缓冲 426×426', cvInfo)
    if (vp.width === 375 && vp.dpr === 3) assert(cvInfo.attrW === 372 && cvInfo.attrH === 372, '375 DPR3 canvas 缓冲 372×372', cvInfo)
    if (vp.dpr === 2 && vp.width === 430) assert(cvInfo.attrW === 284 && cvInfo.attrH === 284, '430 DPR2 canvas 缓冲 284×284', cvInfo)
    if (vp.dpr === 2 && vp.width === 375) assert(cvInfo.attrW === 248 && cvInfo.attrH === 248, '375 DPR2 canvas 缓冲 248×248', cvInfo)
    assert(sh.enabled && sh.ground && sh.sw === false && sh.rootVisible === false && sh.chip === '3D · 可旋转', '阴影开启/无开关/静态层隐藏/芯片就绪', sh)
    await S('08-collection-detail')
    await closeDetail(page); await sleep(350)
    const end = await page.evaluate(() => ({ canvas: document.querySelectorAll('canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats } }))
    detail.end = end; assert(end.canvas === 0 && end.slots === 0 && end.ctx.created === end.ctx.lost && end.ctx.created >= 1, '关闭详情后无残留 canvas 且上下文 created==lost', end)
    if (vp.width === 375 && vp.dpr === 3) {
      await expandAll(page)
      const li = await page.evaluate(() => ({ cells: document.querySelectorAll('.collection-cell').length, ov: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth, rendered: document.querySelectorAll('.collection-cell img').length }))
      detail.longList = li; assert(li.cells === 100 && li.ov <= 1, '375 DPR3 展开 100 格无溢出', li)
      const maxY = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight); const steps = []
      for (const r of [0.33, 0.66, 1]) {
        await page.evaluate((y) => window.scrollTo(0, y), Math.round(maxY * r))
        await sleep(500)
        if (r === 1) await waitFor(page, async () => page.evaluate(() => document.querySelectorAll('.collection-cell img').length === 100), { timeout: 5000, interval: 120 }).catch(() => {})
        steps.push(await page.evaluate((rr) => ({ r: rr, rendered: document.querySelectorAll('.collection-cell img').length, broken: [...document.querySelectorAll('.collection-cell img')].filter((im) => (im.naturalWidth || 0) === 0).length }), r))
      }
      detail.longList.steps = steps
      assert(steps[0].rendered < 100 && steps[2].rendered === 100 && steps[2].broken === 0, '375 DPR3 长列表逐段懒加载无破图', steps)
    }
    await page.close(); page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)

    // 答题页（先恢复单收藏状态，使个人页无“集齐称号”额外行，头部维持 138）
    await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(250)
    await seedState(page, { coins: 5000, collection: { owned: ['his-001'], fragments: 0, exclusive: {} } }); await sleep(300)
    await gotoHash(page, '#/packageQuiz/game/game?mode=daily'); await page.waitForFunction(() => Boolean(document.querySelector('.question-section') || document.querySelector('.story-overlay') || document.querySelector('.option-item') || document.querySelector('.fill-input')), null, { timeout: 30000, polling: 100 }); await sleep(250)
    for (let i = 0; i < 3; i += 1) { if (!(await page.evaluate(() => Boolean(document.querySelector('.story-overlay'))))) break; await page.evaluate(() => { const b = document.querySelector('.story-start-btn') || document.querySelector('.story-skip-btn') || document.querySelector('.story-actions button, .story-actions uni-button'); if (b) b.click() }); await sleep(450) }
    for (let tries = 0; tries < 8; tries += 1) {
      const kind = await page.evaluate(() => { if (document.querySelector('.option-item')) return 'choice'; if (document.querySelector('.judge-option')) return 'judge'; if (document.querySelector('.fill-input input')) return 'fill'; if (document.querySelector('.submit-btn')) return 'skip'; return 'none' })
      if (kind === 'choice') break
      if (kind === 'none') { await sleep(400); continue }
      if (kind === 'judge') await page.evaluate(() => { document.querySelector('.judge-option')?.click() })
      else if (kind === 'fill') { await page.evaluate(() => { const input = document.querySelector('.fill-input input'); if (input) { const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(input, '测试'); input.dispatchEvent(new Event('input', { bubbles: true })) } }); await sleep(100); await page.evaluate(() => { document.querySelector('.submit-btn')?.click() }) }
      else await page.evaluate(() => { document.querySelector('.submit-btn')?.click() })
      await waitFor(page, async () => (await page.locator('.answer-footer .next-btn, .next-btn').count()) > 0, { timeout: 10000 }); await sleep(300)
      await page.evaluate(() => { (document.querySelector('.answer-footer .next-btn') || document.querySelector('.next-btn'))?.click() }); await sleep(900)
      await waitFor(page, async () => (await page.locator('.question-section').count()) > 0 && (await page.locator('.answer-footer').count()) === 0, { timeout: 10000 })
    }
    await waitFor(page, async () => (await page.locator('.option-item').count()) > 0, { timeout: 10000 }); await sleep(300)
    ov = await overflow(); detail.gameOverflow = ov; assert(ov <= 1, '答题页无横向溢出', { ov })
    const gm = await page.evaluate(() => { const opts = [...document.querySelectorAll('.option-item')].map((e) => +e.getBoundingClientRect().height.toFixed(1)); const nav = document.querySelector('.nav-title')?.getBoundingClientRect(); const dock = document.querySelector('.companion-dock')?.getBoundingClientRect(); const overlap = nav && dock ? !(nav.right <= dock.left || dock.right <= nav.left || nav.bottom <= dock.top || dock.bottom <= nav.top) : null; return { opts, overlap, dock: dock ? { w: +dock.width.toFixed(1), h: +dock.height.toFixed(1), right: +dock.right.toFixed(1) } : null, footerPad: (() => { return null })() } })
    await page.evaluate(() => { document.querySelector('.option-item')?.click() }); await waitFor(page, async () => (await page.locator('.result-section, .game.has-result').count()) > 0, { timeout: 8000 }); await sleep(450)
    const gmAfter = await page.evaluate(() => { const opts = [...document.querySelectorAll('.option-item')].map((e) => +e.getBoundingClientRect().height.toFixed(1)); const dim = document.querySelector('.option-item.dim'); return { opts, dimOpacity: dim ? getComputedStyle(dim).opacity : null, dimBg: dim ? getComputedStyle(dim).backgroundColor : null, footerPad: (() => { const el = document.querySelector('.answer-footer'); return el ? getComputedStyle(el).padding : null })(), footerH: (() => { const el = document.querySelector('.answer-footer'); return el ? +el.getBoundingClientRect().height.toFixed(1) : null })() } })
    detail.game = { before: gm, after: gmAfter }
    assert(gm.opts.length >= 2 && gm.opts.every((h) => h === 60) && gmAfter.opts.every((h) => h === 60), '作答前后选项均 60px', { b: gm.opts, a: gmAfter.opts })
    assert(gm.overlap === false, '星芽挂件不遮导航标题', { nav: true })
    assert(gmAfter.dimOpacity === '1' && gmAfter.dimBg === 'rgb(249, 250, 251)', '未选项不淡化', { o: gmAfter.dimOpacity, bg: gmAfter.dimBg })
    await S('09-game')

    // 个人页 + 成就页
    await gotoHash(page, '#/pages/profile/profile'); await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 25000, polling: 100 }); await sleep(350)
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(250)
    ov = await overflow(); detail.profileOverflow = ov; assert(ov <= 1, '个人页无横向溢出', { ov })
    const pm = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { y: +b.top.toFixed(1), h: +b.height.toFixed(1), b: +b.bottom.toFixed(1) } }; const u = r('.user-card'), t = r('.title-card'), rc = r('.resources-card'); return { userCard: u, overlap: u && t ? +(u.b - t.y).toFixed(1) : null, headerTotal: rc ? +rc.b.toFixed(1) : null, firstMenuY: r('.menu-section')?.y, redZero: [...document.querySelectorAll('.menu-badge')].some((el) => el.textContent.trim() === '0' && /rgb\((185, 28, 28|220, 38, 38)\)/.test(getComputedStyle(el).backgroundColor)) } })
    detail.profile = pm
    assert(pm.userCard && Math.abs(pm.userCard.h - 138) <= 3 && Math.abs(pm.overlap - 16) <= 3 && pm.headerTotal >= 250 && pm.headerTotal <= 285 && !pm.redZero, '个人页头部 138/重叠 16/总高 277/无红 0', pm)
    await S('10-profile')
    await gotoHash(page, '#/packageQuiz/achievements/achievements'); await page.waitForFunction(() => Boolean(document.querySelector('.weekly-entry') || document.querySelector('.panel') || document.querySelector('.series-card')), null, { timeout: 25000, polling: 100 }); await sleep(450)
    for (let i = 0; i < 5; i += 1) { const closed = await page.evaluate(() => { const b = Array.from(document.querySelectorAll('button, uni-button, [role="button"]')).find((el) => /继续探索|下一个|全部收下|查看成就墙|稍后再看|关闭|逐个查看|一次带过/.test(el.textContent || '')); if (b) { b.click(); return true } return false }); if (!closed) break; await sleep(220) }
    await sleep(250)
    ov = await overflow(); detail.achOverflow = ov; assert(ov <= 1, '成就页无横向溢出', { ov })
    const am = await page.evaluate(() => { const cs = (s, p) => { const e = document.querySelector(s); return e ? getComputedStyle(e)[p] : null }; return { weeklyRadius: cs('.weekly-entry', 'borderRadius'), panelRadius: cs('.panel', 'borderRadius'), panelShadow: cs('.panel', 'boxShadow'), seriesRadius: cs('.series-card', 'borderRadius'), fills: [...document.querySelectorAll('.fill')].slice(0, 12).map((e) => ({ pct: parseFloat(e.style.width) || 0, bg: getComputedStyle(e).backgroundColor, cls: e.className })) } })
    detail.ach = am
    assert(am.weeklyRadius === '12px' && am.panelRadius === '18px' && am.panelShadow && /rgba\(31, 41, 55, 0\.05\)/.test(am.panelShadow), '成就页圆角/阴影规范', { w: am.weeklyRadius, p: am.panelRadius, s: am.panelShadow })
    await S('11-achievements')
    detail.errors = { console: round.consoleErrors.length - e0, failedResponses: round.failedResponses.length - fr0, pageErrors: round.pageErrors.length - pe0 }
    const errs = round.consoleErrors.slice(e0).map((e) => e.text).slice(0, 5)
    assert(detail.errors.console === 0 && detail.errors.failedResponses === 0 && detail.errors.pageErrors === 0, '本视口 consoleErrors / failedResponses / pageErrors 均为 0', { ...detail.errors, errs, failed: round.failedResponses.slice(fr0).map((x) => x.url + ' ' + x.status).slice(0, 5) })
    item.detail = detail
    await page.close()
  })

  // 375×DPR3 补齐 QA-B13-01 toast 四层（其余 3 档已在 round1b 覆盖）
  if (vp.width === 375 && vp.dpr === 3) {
    const page2 = await ctx.newPage(); await instrumentContexts(page2); round.attachListeners(page2, round)
    const S2 = (n) => shot(page2, `reg2/vp/${tag}-${n}.jpg`, { quality: 64 })
    await round.check(`X215-R2-10-${tag}`, '375 DPR3：QA-B13-01 商店审核/待定/金币不足 toast + 收藏残片不足 toast 均 visible/topmost', async (assert, item) => {
      const detail = {}
      const e0 = round.consoleErrors.length
      await gotoHash(page2, '#/pages/index/index'); await waitHome(page2); await sleep(300)
      await seedState(page2, { coins: 0, collection: { owned: ['his-001'], fragments: 0, exclusive: {} } }); await sleep(350)
      // 收藏残片不足
      await gotoHash(page2, '#/packageQuiz/collection/collection'); await page2.locator('.collection-cell').first().waitFor({ timeout: 15000 }); await sleep(450)
      await page2.evaluate(() => { document.querySelectorAll('.collection-cell')[1]?.click() })
      await page2.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 }); await sleep(350)
      await page2.evaluate(() => { document.querySelector('[data-action="exchange-exclusive"]')?.click() })
      await waitFor(page2, async () => (await page2.locator('.exchange-panel').count()) > 0, { timeout: 3000, interval: 60 }); await sleep(180)
      await page2.evaluate(() => { document.querySelector('.exchange-confirm')?.click() })
      const t1ok = await waitToast(page2)
      // 先读 toast 再截图：DPR3 截图耗时可能超过 toast 展示时长
      const t1 = await page2.evaluate(new Function('label', `return (${PROBE})(label)`), 'collection-short'); await S2('12-toast-collection-short')
      detail.collectionShort = { ok: t1ok, ...t1 }
      assert(t1ok && t1.text === '专属残片不足 · 还差 24' && t1.zIndex === '3000' && t1.visible && t1.topmost, '残片不足 toast visible/topmost/z=3000', t1)
      await page2.evaluate(() => { document.querySelector('[data-action="exchange-cancel"]')?.click() }); await sleep(150)
      await page2.evaluate(() => { document.querySelector('.collection-detail-close')?.click() }); await sleep(300)
      // 商店伙伴详情 3 种
      await gotoHash(page2, '#/pages/profile/profile'); await page2.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 25000, polling: 100 }); await sleep(250)
      await page2.evaluate(() => { document.querySelector('.shop-entry')?.click() }); await page2.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 }); await sleep(300)
      await page2.evaluate(() => { document.querySelector('.shop-partner-entry')?.click() }); await page2.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw')), null, { timeout: 8000, polling: 100 }); await sleep(350)
      const collapseToOverview = async () => { if (await page2.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length > 0)) return; await page2.evaluate(() => { const b = document.querySelector('.shop-partner-view .pw-back-categories'); if (b) b.click() }); await waitFor(page2, async () => page2.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length > 0), { timeout: 4000, interval: 80 }); await sleep(220) }
      await collapseToOverview()
      const catCount = await page2.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length)
      const found = { review: null, pending: null, coins: null }
      const readCards = () => page2.evaluate(() => [...document.querySelectorAll('.shop-partner-view .pw-card')].map((c) => ({ state: c.getAttribute('data-state'), id: c.getAttribute('data-item-id'), name: c.querySelector('.pw-card-name')?.textContent.trim(), price: Number(c.querySelector('.pw-price-num')?.textContent || 0) })))
      for (let i = 0; i < catCount && (!found.review || !found.pending || !found.coins); i += 1) {
        await collapseToOverview()
        await page2.evaluate((idx) => { document.querySelectorAll('.shop-partner-view .pw-cat')[idx]?.click() }, i); await sleep(320)
        const opened = await waitFor(page2, async () => page2.evaluate(() => Boolean(document.querySelector('.shop-partner-view .pw-detail-scroll')) && Boolean(document.querySelector('.shop-partner-view .pw-card'))), { timeout: 2500, interval: 100 })
        if (!opened) continue
        for (let k = 0; k < 7; k += 1) { const more = await page2.evaluate(() => { const b = document.querySelector('.shop-partner-view .pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(220) }
        const cards = await readCards()
        for (const state of ['coins', 'review', 'pending']) {
          if (found[state]) continue
          const card = state === 'coins' ? cards.find((c) => c.state === 'coins' && c.price > 0) : cards.find((c) => c.state === state)
          if (!card) continue
          await page2.evaluate(({ state, id }) => { const c = document.querySelector(`.shop-partner-view .pw-card[data-state="${state}"][data-item-id="${id}"]`) || document.querySelector(`.shop-partner-view .pw-card[data-state="${state}"]`); c?.querySelector('.pw-card-main')?.click() }, { state, id: card.id })
          const dOpened = await waitFor(page2, async () => (await page2.locator('.pw-modal-mask .pw-detail-sheet').count()) > 0, { timeout: 4000, interval: 60 })
          if (!dOpened) { found[state] = { ok: false, reason: 'detail-not-open' }; continue }
          await sleep(230)
          await page2.evaluate(() => { document.querySelector('.pw-detail-actions [data-modal-action="primary"]')?.click() })
          const tOk = await waitToast(page2)
          // 先读 toast 再截图：DPR3 截图耗时可能超过 toast 展示时长
          const toast = await page2.evaluate(new Function('label', `return (${PROBE})(label)`), `shop-${state}`); await S2(`13-toast-shop-${state}`)
          found[state] = { ok: true, name: card.name, tOk, toast }
          await page2.evaluate(() => { const b = document.querySelector('.pw-detail-actions [data-action="close-detail"]') || document.querySelector('.pw-detail-close'); if (b) b.click() }); await sleep(1700)
        }
      }
      detail.shop = found
      const expect = { review: '内容审核中，暂不可购买', pending: '成就待定，暂不可获得', coins: /^金币不足 · 还差 \d+$/ }
      for (const state of ['review', 'pending', 'coins']) {
        const f = found[state]
        assert(Boolean(f && f.ok && f.tOk), `找到并触发 ${state} toast`, f)
        if (f && f.ok && f.toast) {
          const exp = expect[state]
          assert(exp instanceof RegExp ? exp.test(f.toast.text) : f.toast.text === exp, `${state} 文案正确（${f.toast.text}）`, String(exp))
          assert(f.toast.zIndex === '3000' && f.toast.visible && f.toast.topmost, `${state} visible/topmost/z=3000`, f.toast)
        }
      }
      assert(round.consoleErrors.length - e0 === 0, 'toast 检查期间无 console error', round.consoleErrors.slice(e0).map((e) => e.text).slice(0, 4))
      item.detail = detail
    })
    await page2.close()
  }
  await ctx.close()
}

const saved = saveRound(round, PREFIX)
console.log(`ROUND2C saved ${saved.out}`)
console.log(`ROUND2C summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 16).join('\n  '))
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(0)
