/** 2.1.6 定向复验④：试穿页浮动小预览（可见/跟随 look/避让 dock/点击回顶不弹放大层/商店无浮窗）四档 430/375 × DPR2/DPR3 */
import { launchBrowser, createRound, newContext, instrumentContexts, seedLegacySave, gotoHash, sleep, shot, saveRound, waitFor } from './lib.mjs'

const round = createRound('qa216float')
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
const seedUser = () => ({
  userId: 'qa_216_float', nickname: '试穿同学', coins: 5000, level: 3, exp: 180, studyDays: 3, totalAnswered: 20, totalCorrect: 15, lastStudyDate: todayStr(),
  companionCards: { owned: [], dup: {} }, companionCollection: { owned: [], fragments: 0, exclusive: {}, weekly: {} },
  companionOutfits: { owned: [], layers: {}, outfitRefunds: {}, legacyItemRefunds: {} }
})
const seedGame = () => ({ achievements: [], achievementRewardPaid: [], levelProgress: { '1-1': { stars: 1, bestScore: 60, completed: true } }, unlockedLevels: ['1-1'] })

const openCompanion = async (page) => {
  await gotoHash(page, '#/packageQuiz/companion/companion')
  await waitFor(page, async () => page.evaluate(() => { const d = window.__xingya3d; return Boolean(document.querySelector('.companion-hero canvas') && document.querySelector('.pw') && d && [...d.instances].some((s) => s && s.container && s.container.closest && s.container.closest('.companion-hero'))) }), { timeout: 30000, interval: 150 })
  await sleep(1500)
}
const floatImg = (page) => page.evaluate(() => {
  const f = document.querySelector('.partner-float'); const im = f?.querySelector('.xt-img'); const div = im?.querySelector('div'); const bg = (div && div.style && div.style.backgroundImage) || ''
  let h = 0; for (let i = 0; i < bg.length; i += 1) h = ((h * 31) + bg.charCodeAt(i)) >>> 0
  return { present: !!f, bgLen: bg.length, hash: h, isData: bg.includes('data:image'), hasPh: !!f?.querySelector('.xt-ph'), tag: f?.querySelector('.partner-float-tag')?.textContent.trim() || null }
})
const waitFloatImg = async (page, prevHash, timeout = 9000) => {
  let last = null
  await waitFor(page, async () => { last = await floatImg(page); return last.present && last.isData && last.bgLen > 1000 && last.hash !== prevHash }, { timeout, interval: 200 })
  return last
}
const openCatJs = async (page, cat) => {
  await page.evaluate(() => { const b = document.querySelector('.pw-back-categories'); if (b) b.click() }); await sleep(350)
  await page.evaluate((c) => { document.querySelector(`.pw-cat[data-category="${c}"]`)?.click() }, cat); await sleep(450)
  for (let i = 0; i < 8; i += 1) { const more = await page.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(220) }
  await sleep(250)
}
const pickFirstCoin = async (page) => {
  const o = await page.evaluate(() => { const c = [...document.querySelectorAll('.pw-card')].find((x) => x.getAttribute('data-state') === 'coins' && x.getAttribute('data-owned') !== 'true' && x.querySelector('.pw-action')); if (!c) return null; const r = { id: c.getAttribute('data-item-id'), name: c.querySelector('.pw-card-name')?.textContent.trim(), price: Number(c.querySelector('.pw-price-num')?.textContent || 0) }; c.querySelector('.pw-action').click(); return r })
  await sleep(450); return o
}
const readState = (page) => page.evaluate(() => {
  const p = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = p._s.get('user'); const dbg = window.__xingya3d || {}
  const hero = [...(dbg.instances || [])].find((s) => s.container && s.container.closest && s.container.closest('.companion-hero'))
  return { coins: u.coins, owned: [...(u.companionOutfits?.owned || [])], layers: { ...(u.companionOutfits?.layers || {}) }, heroLook: hero && hero.look ? { ...hero.look } : null }
})
const geom = (page) => page.evaluate(() => {
  const R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) } }
  const inter = (a, b) => Boolean(a && b && a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y)
  const f = document.querySelector('.partner-float'); const d = document.querySelector('.pw-dock'); const buy = document.querySelector('.pw-dock-btn[data-action="buy-all"]')
  const btns = [...document.querySelectorAll('.pw-dock-btn')]
  const fr = R(f), dr = R(d), br = R(buy); const cs = f ? getComputedStyle(f) : null
  const hit = (r) => { if (!r) return null; const x = Math.min(innerWidth - 1, Math.max(0, r.x + r.w / 2)); const y = Math.min(innerHeight - 1, Math.max(0, r.y + r.h / 2)); const el = document.elementFromPoint(x, y); if (!el) return null; return { tag: el.tagName, cls: String(el.className || '').slice(0, 50), inFloat: !!el.closest('.partner-float'), inDockBtn: !!el.closest('.pw-dock-btn'), inDock: !!el.closest('.pw-dock'), btnText: el.closest('.pw-dock-btn')?.textContent.trim() || null } }
  return {
    sy: Math.round(window.scrollY), maxSy: Math.round(document.documentElement.scrollHeight - innerHeight), ih: innerHeight, iw: innerWidth,
    float: fr, floatStyle: f?.getAttribute('style') || '', floatPos: cs?.position, floatZ: cs?.zIndex, floatBottomCss: cs?.bottom,
    dock: dr, dockText: d?.innerText.replace(/\s+/g, ' ').trim().slice(0, 100) || null,
    btns: btns.map((b) => ({ text: b.textContent.trim(), rect: R(b), hit: hit(R(b)) })),
    floatOverDock: inter(fr, dr), floatOverAnyBtn: btns.some((b) => inter(fr, R(b))),
    hitFloat: hit(fr), hitBuy: hit(br),
    mask: Boolean(document.querySelector('.partner-preview-mask')),
    hero: R(document.querySelector('.companion-hero')),
    doc: { sw: document.documentElement.scrollWidth, inner: innerWidth }
  }
})
const scrollWardBottom = async (page) => {
  await page.evaluate(() => { const ward = document.querySelector('.partner-wardrobe'); const top = ward.getBoundingClientRect().top + window.scrollY; window.scrollTo(0, Math.max(0, top + ward.offsetHeight - window.innerHeight + 2)) })
  await sleep(900)
}

const browser = await launchBrowser()
for (const vp of [{ width: 430, height: 932, dpr: 2, tag: '430x932-dpr2' }, { width: 430, height: 932, dpr: 3, tag: '430x932-dpr3' }, { width: 375, height: 812, dpr: 2, tag: '375x812-dpr2' }, { width: 375, height: 812, dpr: 3, tag: '375x812-dpr3' }]) {
  const ctx = await newContext(browser, vp); const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await seedLegacySave(page, { user: seedUser(), game: seedGame(), study: {}, settings: {} })
  await openCompanion(page)
  const top0 = await geom(page); const img0 = await floatImg(page)
  await shot(page, `qa216float/01-top-${vp.tag}.jpg`, { quality: 78 })

  await openCatJs(page, 'shoes'); const pick1 = await pickFirstCoin(page)
  const img1 = await waitFloatImg(page, img0.hash)
  const st1 = await readState(page); const top1 = await geom(page)
  await page.evaluate(() => { document.querySelector('.pw-back-categories')?.click() }); await sleep(300)
  await openCatJs(page, 'headwear'); const pick2 = await pickFirstCoin(page)
  const img2 = await waitFloatImg(page, img1.hash)
  const st2 = await readState(page)
  await scrollWardBottom(page)
  const bot = await geom(page); const imgBot = await floatImg(page)
  await shot(page, `qa216float/02-wardrobe-bottom-${vp.tag}.jpg`, { quality: 78 })

  // 点击浮窗回顶部（真实点击，验证可点击且不被遮挡）
  let clickErr = null
  try { await page.locator('.partner-float').click({ timeout: 6000 }) } catch (e) { clickErr = String(e).slice(0, 160) }
  await sleep(900)
  const afterClick = await geom(page); const imgAfter = await floatImg(page)
  await shot(page, `qa216float/03-after-click-top-${vp.tag}.jpg`, { quality: 78 })

  // 回列表底部按坐标真实点击「购买并穿戴」验证不遮挡购买
  await scrollWardBottom(page)
  const bot2 = await geom(page)
  let buyErr = null
  const buyRect = bot2.btns.find((b) => /购买并穿戴/.test(b.text))?.rect
  if (buyRect && buyRect.y >= 0 && buyRect.bottom <= vp.height) {
    try { await page.mouse.click(buyRect.x + buyRect.w / 2, buyRect.y + buyRect.h / 2) } catch (e) { buyErr = String(e).slice(0, 160) }
  } else { buyErr = 'buy button not in viewport: ' + JSON.stringify(buyRect) }
  await sleep(1200)
  const stAfterBuy = await readState(page)
  const expectedSum = (pick1?.price || 0) + (pick2?.price || 0)
  await shot(page, `qa216float/04-after-buy-${vp.tag}.jpg`, { quality: 78 })

  // 商店页无浮窗
  await gotoHash(page, '#/pages/profile/profile')
  await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry'))), { timeout: 25000, interval: 120 })
  await sleep(300)
  await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
  await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.shop-layer'))), { timeout: 8000, interval: 100 })
  await sleep(350)
  await page.evaluate(() => { document.querySelector('.shop-partner-entry')?.click() })
  await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.shop-partner-view .pw'))), { timeout: 10000, interval: 120 })
  await sleep(500)
  const shop = await page.evaluate(() => ({ float: document.querySelectorAll('.partner-float').length, floatRole: document.querySelectorAll('[data-role="tryon-float"]').length, shopView: Boolean(document.querySelector('.shop-partner-view .pw')), floatVisible: [...document.querySelectorAll('.partner-float')].filter((e) => e.getBoundingClientRect().width > 0).length, doc: { sw: document.documentElement.scrollWidth, inner: innerWidth } }))
  await shot(page, `qa216float/05-shop-${vp.tag}.jpg`, { quality: 78 })

  await round.check(`QA216-F-12-float-${vp.tag}`, `④试穿页浮动小预览（${vp.tag}）：顶部可见、跟随两次换装 look、滚到列表底部避让 dock 且不挡购买按钮、点浮窗回顶部不弹放大层、商店页无浮窗`, async (assert, item) => {
    item.detail = { picks: [pick1, pick2], img: { top: img0, after1: img1, after2: img2, atBottom: imgBot, afterClick: imgAfter }, top0: { float: top0.float, floatZ: top0.floatZ, floatPos: top0.floatPos, floatBottomCss: top0.floatBottomCss, doc: top0.doc }, top1Float: top1.float, st1, st2, bot: { sy: bot.sy, float: bot.float, floatStyle: bot.floatStyle, floatBottomCss: bot.floatBottomCss, dock: bot.dock, dockText: bot.dockText, btns: bot.btns, floatOverDock: bot.floatOverDock, floatOverAnyBtn: bot.floatOverAnyBtn, hitFloat: bot.hitFloat, hitBuy: bot.hitBuy, doc: bot.doc }, clickErr, afterClick: { sy: afterClick.sy, mask: afterClick.mask, float: afterClick.float, hero: afterClick.hero, floatStyle: afterClick.floatStyle }, buyErr, bot2: { float: bot2.float, dock: bot2.dock, buyHit: bot2.hitBuy, floatOverAnyBtn: bot2.floatOverAnyBtn }, expectedSum, stAfterBuy, shop }
    // 顶部可见
    assert(top0.float && top0.float.w === 64 && top0.float.h === 80 && top0.floatPos === 'fixed' && top0.floatZ === '24', '顶部浮窗 64×80、fixed、z-index 24', top0.float && { ...top0.float, pos: top0.floatPos, z: top0.floatZ })
    assert(top0.float && Math.abs(top0.ih - top0.float.bottom - 88) <= 1.5 && top0.float.x >= 0 && top0.float.right <= top0.iw, '顶部右下角（距底 88px）、视口内', top0.float)
    assert(top0.hitFloat && top0.hitFloat.inFloat === true, '顶部浮窗可命中（未被遮挡）', top0.hitFloat)
    assert(img0.present === true, '顶部浮窗显示 XingyaThumb 小预览', img0)
    assert(st1.heroLook && st1.heroLook.shoes === pick1?.id, '试穿第 1 件（鞋）后 hero look 含 shoes', { picked: pick1, look: st1.heroLook })
    assert(img1 && img1.isData && img1.bgLen > 1000 && img1.tag === '1' && img1.hash !== img0.hash, '第 1 次试穿后浮窗小预览重绘（data:image 生成、角标 1）', img1)
    assert(st2.heroLook && st2.heroLook.shoes === pick1?.id && st2.heroLook.headwear === pick2?.id, '试穿第 2 件（头饰）后 hero look 同时含 shoes+headwear（试穿不写回用户 layers，符合既有口径）', { pick1, pick2, look: st2.heroLook })
    assert(img2 && img2.isData && img2.tag === '2' && img2.hash !== img1.hash, '第 2 次试穿后浮窗小预览再次重绘（跟随当前 look、角标 2）', img2)
    // 列表底部避让 dock
    assert(bot.sy > 100 && bot.dock && bot.dock.y >= 0 && bot.dock.bottom <= bot.ih + 1, '已滚到衣橱列表底部且 dock 位于视口内底部', { sy: bot.sy, dock: bot.dock, ih: bot.ih })
    assert(bot.float && bot.float.y >= 0 && bot.float.bottom <= bot.ih && bot.float.x >= 0 && bot.float.right <= bot.iw && bot.hitFloat?.inFloat, '列表底部浮窗仍完整可见并可命中', { float: bot.float, hit: bot.hitFloat })
    assert(bot.floatOverDock === false && bot.floatOverAnyBtn === false && bot.float.bottom <= bot.dock.y - 6, '浮窗避开底部 dock：与 dock 及所有 dock 按钮无交集、在 dock 上方留 ≥6px', { float: bot.float, dock: bot.dock, gap: +(bot.dock.y - bot.float.bottom).toFixed(1), overDock: bot.floatOverDock, overBtn: bot.floatOverAnyBtn })
    assert(bot.hitBuy && bot.hitBuy.inDockBtn === true && bot.btns.every((b) => b.hit && b.hit.inDockBtn), 'dock 全部按钮（含购买并穿戴）中心命中按钮自身、不被浮窗遮挡', { hitBuy: bot.hitBuy, btns: bot.btns.map((b) => ({ t: b.text, hit: b.hit })) })
    assert(bot.doc.sw === bot.doc.inner, '列表底部无横向溢出', bot.doc)
    // 点击回顶部
    assert(clickErr === null, '真实点击浮窗成功（未被遮挡/可点击）', clickErr)
    assert(afterClick.sy <= 2, `点击浮窗回到页面顶部（scrollY=${afterClick.sy}）`, afterClick.sy)
    assert(afterClick.mask === false && afterClick.float && afterClick.float.y >= 0, '点击后不弹放大层（.partner-preview-mask 不存在），主预览 hero 回到视口', { mask: afterClick.mask, hero: afterClick.hero, float: afterClick.float })
    assert(afterClick.doc.sw === afterClick.doc.inner, '回顶部后无横向溢出', afterClick.doc)
    // 不遮挡购买：实际点击购买
    assert(buyErr === null && stAfterBuy.owned.includes(pick1?.id) && stAfterBuy.owned.includes(pick2?.id) && stAfterBuy.coins === 5000 - expectedSum && stAfterBuy.layers.shoes === pick1?.id && stAfterBuy.layers.headwear === pick2?.id, `底部坐标点击「购买并穿戴」成功：2 件入库并穿戴、金币 5000→${5000 - expectedSum}（不被浮窗遮挡）`, { buyErr, owned: stAfterBuy.owned, coins: stAfterBuy.coins, layers: { shoes: stAfterBuy.layers.shoes, headwear: stAfterBuy.layers.headwear }, expectedSum })
    // 商店无浮窗
    assert(shop.shopView === true && shop.float === 0 && shop.floatRole === 0 && shop.floatVisible === 0, '商店伙伴页无浮窗（.partner-float 0 个）', shop)
    assert(shop.doc.sw === shop.doc.inner, '商店页无横向溢出', shop.doc)
  })
  await ctx.close()
}

round.environment = { commit: 'c19831bf94daa9badae6d61984df418406a5e034' }
round.finalize()
const saved = saveRound(round, 'qa216float')
console.log('counts', JSON.stringify(round.counts))
console.log('failed', JSON.stringify(round.checks.filter((c) => !c.passed).map((c) => ({ id: c.id, failures: c.failures }))))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(round.counts.failedAssertions ? 2 : 0)
