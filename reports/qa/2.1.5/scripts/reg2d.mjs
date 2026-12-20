/** 2.1.5 第二轮 D：整单结算（普通多件 / 含潜水盔确认 / 金币不足）、商店徽章购买、C02 去答题跳转 */
import fs from 'node:fs'
import path from 'node:path'
import { ensureServer, launchBrowser, createRound, newContext, instrumentContexts, gotoHash, waitHome, waitFor, shot, saveRound, sleep, enterCompanion, openPwCategory, collapsePw, pwCards } from './lib.mjs'

const round = createRound('reg2d')
await ensureServer()
const browser = await launchBrowser()
const BASE = `http://127.0.0.1:${process.env.QA_PORT || 8974}`
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
async function seed(page, cfg = {}) {
  await page.goto(`${BASE}/?seed=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
  await sleep(600)
  const today = todayStr()
  await page.evaluate(({ c, today }) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const game = pinia._s.get('game'); const user = pinia._s.get('user')
    game.achievements = []; game.achievementRewardPaid = []; game.achievementItemRewardPaid = []
    user.coins = c.coins ?? 5000; user.level = 3; user.exp = 180; user.studyDays = 12; user.lastStudyDate = today
    user.ownedBadges = c.ownedBadges || []; user.activeBadge = c.activeBadge || ''
    user.companionOutfits = c.outfits || { owned: ['history-glasses', 'top-robe'], layers: { glasses: 'history-glasses', top: 'top-robe' }, outfitRefunds: {}, legacyItemRefunds: {}, wearing: '', wearingCharacter: '' }
    user.companionCollection = { owned: [], fragments: 0, exclusive: {}, weekly: {} }
    const mood = user.companionMood || {}; user.companionMood = { ...mood, date: today, value: 60, feeds: 0 }
    const exp = user.companionExpedition || {}; user.companionExpedition = { ...exp, date: today, freeUsed: 0, paidUsed: 0 }
    if (game.saveToStorage) game.saveToStorage(); if (user.saveToStorage) user.saveToStorage()
  }, { c: cfg, today })
  await sleep(250)
}
async function open(page, hash) { await page.goto(`${BASE}/?t=${Date.now()}${hash}`, { waitUntil: 'commit', timeout: 30000 }) }
async function pauseHero(page) { await sleep(700); await page.evaluate(() => { const dbg = window.__xingya3d; if (!dbg || !dbg.instances) return 0; for (const s of dbg.instances) if (s && !s.renderOnDemand && s.frame) { cancelAnimationFrame(s.frame); s.frame = 0 } }).catch(() => 0) }
const state = (page) => page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); return { coins: u.coins, owned: [...(u.companionOutfits?.owned || [])], layers: { ...(u.companionOutfits?.layers || {}) }, badges: [...(u.ownedBadges || [])], activeBadge: u.activeBadge || '' } })
async function openCatAndLoad(page, key) {
  await page.locator('.pw').scrollIntoViewIfNeeded(); await sleep(200)
  await openPwCategory(page, key)
  await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.pw-card'))), { timeout: 5000, interval: 100 })
  for (let i = 0; i < 8; i += 1) { const more = await page.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(240) }
  await sleep(250)
}
async function pickCoin(page, key) {
  await openCatAndLoad(page, key)
  const picked = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.pw-card')].filter((c) => c.getAttribute('data-state') === 'coins' && c.getAttribute('data-owned') !== 'true' && c.querySelector('.pw-action'))
    const c = cards[0]; if (!c) return { error: 'no-coin-card', total: document.querySelectorAll('.pw-card').length }
    const o = { id: c.getAttribute('data-item-id'), name: c.querySelector('.pw-card-name')?.textContent.trim(), price: Number(c.querySelector('.pw-price-num')?.textContent || 0), action: c.querySelector('.pw-action')?.textContent.trim() }
    c.querySelector('.pw-action').click(); return o
  })
  await sleep(450)
  return picked
}
const toastText = (page) => page.evaluate(() => (document.querySelector('.uni-sample-toast')?.textContent || document.querySelector('.uni-toast')?.textContent || '').trim())
const waitToastText = (page, re, timeout = 4000) => waitFor(page, async () => { const t = await toastText(page); return re.test(t) }, { timeout, interval: 60 })

const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
const S = (n) => shot(page, `reg2d-${n}.png`)

// 1) 普通多件整单结算（不含潜水盔，直接购买）
await round.check('X215-R2-11', '衣橱试穿整单：2 件金币件直接购买并穿戴（扣款=合计、owned/layers 写回）', async (assert, item) => {
  await seed(page, { coins: 5000 })
  await open(page, '#/packageQuiz/companion/companion')
  await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 })
  await pauseHero(page); await sleep(250)
  const before = await state(page)
  const pick1 = await pickCoin(page, 'shoes')
  await collapsePw(page)
  const pick2 = await pickCoin(page, 'top')
  const picks = [pick1, pick2].filter((x) => x && !x.error)
  const dock1 = await page.evaluate(() => ({ title: document.querySelector('.pw-dock-title')?.textContent.trim(), total: document.querySelector('.pw-dock-total')?.textContent.trim(), btn: document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.textContent.trim() }))
  const sum = picks.reduce((s, p) => s + p.price, 0)
  item.detail = { before: { coins: before.coins, owned: before.owned.length }, picks, dock1, sum }
  assert(picks.length === 2 && picks.every((p) => p.action === '试穿'), '选中 2 件金币件进入试穿', picks)
  assert(dock1.title === '已选 2 件' && dock1.total === `合计 ${sum}` && dock1.btn === `购买并穿戴·${sum}`, 'dock 主行/按钮与合计一致', dock1)
  await page.evaluate(() => { document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.click() })
  const bought = await waitFor(page, async () => { const s = await state(page); return picks.every((p) => s.owned.includes(p.id)) && s.coins === before.coins - sum }, { timeout: 6000 })
  await sleep(300)
  const after = await state(page)
  const toast = await toastText(page)
  item.detail.after = { coins: after.coins, ownedDelta: after.owned.filter((x) => !before.owned.includes(x)), layers: after.layers, toast }
  assert(bought, '2 件写入 owned 且金币扣除等于合计', { before: before.coins, after: after.coins, sum })
  assert(picks.every((p) => after.owned.includes(p.id)), 'owned 包含所选 2 件', after.owned)
  assert(picks.every((p) => Object.values(after.layers).includes(p.id)), 'layers 已穿戴所购件', after.layers)
  await S('buy-all-plain')
})
await ctx.close()

// 2) 含潜水盔确认 + 取消/确认；3) 金币不足
{
  const ctx2 = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const p = await ctx2.newPage(); await instrumentContexts(p); round.attachListeners(p, round)
  const S2 = (n) => shot(p, `reg2d-${n}.png`)
  await round.check('X215-R2-12', '衣橱试穿整单含潜水盔：弹确认层（含已选件数/合计/互斥说明），取消不变、确认后扣款穿戴并摘镜', async (assert, item) => {
    await seed(p, { coins: 5000 })
    await open(p, '#/packageQuiz/companion/companion')
    await p.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 })
    await pauseHero(p); await sleep(250)
    const hair = await pickCoin(p, 'hairColor')
    await collapsePw(p)
    await openCatAndLoad(p, 'headwear')
    let diverCard = await p.evaluate(() => { const c = document.querySelector('.pw-card[data-item-id="helm-diver"]'); if (!c) return null; return { id: 'helm-diver', name: c.querySelector('.pw-card-name')?.textContent.trim(), price: Number(c.querySelector('.pw-price-num')?.textContent || 0), action: c.querySelector('.pw-action')?.textContent.trim() } })
    if (!diverCard) {
      await p.locator('.pw-search-toggle').first().click(); await sleep(200)
      await p.locator('.pw-search-field input').first().fill('潜水'); await sleep(450)
      diverCard = await p.evaluate(() => { const c = document.querySelector('.pw-card[data-item-id="helm-diver"]'); if (!c) return null; return { id: 'helm-diver', name: c.querySelector('.pw-card-name')?.textContent.trim(), price: Number(c.querySelector('.pw-price-num')?.textContent || 0), action: c.querySelector('.pw-action')?.textContent.trim() } })
      await p.evaluate(() => { document.querySelector('.pw-card[data-item-id="helm-diver"] .pw-action')?.click() })
      await sleep(450)
    } else { await p.locator('.pw-card[data-item-id="helm-diver"] .pw-action').first().click(); await sleep(450) }
    const before = await state(p)
    const dock = await p.evaluate(() => ({ title: document.querySelector('.pw-dock-title')?.textContent.trim(), total: document.querySelector('.pw-dock-total')?.textContent.trim(), btn: document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.textContent.trim(), banner: (document.querySelector('.pw-banner')?.innerText || '').trim() }))
    item.detail = { hair, diverCard, before: { coins: before.coins, layers: before.layers }, dock }
    assert(Boolean(hair && !hair.error && diverCard), '选中 发色金币件 + 潜水盔', { hair, diverCard })
    assert(dock.banner.includes('试穿潜水盔会暂时隐藏眼镜、面饰、耳饰、发夹'), '潜水盔互斥横幅出现', dock.banner)
    const sum = hair.price + diverCard.price
    assert(dock.title === '已选 2 件' && dock.total === `合计 ${sum}` && dock.btn === `购买并穿戴·${sum}`, 'dock 显示已选 2 件/合计/购买并穿戴', dock)
    // 点主按钮 → 确认层
    await p.evaluate(() => { document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.click() })
    const cOpen = await waitFor(p, async () => (await p.locator('.pw-confirm-sheet').count()) > 0, { timeout: 3000, interval: 60 }); await sleep(200)
    const confirm = await p.evaluate(() => ({ kicker: document.querySelector('.pw-confirm-kicker')?.textContent.trim(), title: document.querySelector('.pw-confirm-title')?.textContent.trim(), text: document.querySelector('.pw-confirm-sheet .pw-detail-status')?.textContent.trim(), ok: document.querySelector('.pw-confirm-sheet [data-action="confirm-ok"]')?.textContent.trim(), cancel: document.querySelector('.pw-confirm-sheet [data-action="confirm-cancel"]')?.textContent.trim() }))
    item.detail.confirm = confirm
    await S2('buy-all-diver-confirm')
    assert(cOpen && confirm.kicker === '整单含潜水盔' && confirm.title === '确认购买 2 件？' && confirm.text.includes(`合计 ${sum} 金币`) && confirm.text.includes('潜水盔会真正取下眼镜、面饰、耳饰、发夹') && confirm.ok === '确认购买', '确认层文案完整（件数/合计/互斥说明）', confirm)
    // 取消 → 不变
    await p.evaluate(() => { document.querySelector('.pw-confirm-sheet [data-action="confirm-cancel"]')?.click() }); await sleep(300)
    const afterCancel = await state(p)
    assert(afterCancel.coins === before.coins && !afterCancel.owned.includes(hair.id) && !afterCancel.owned.includes('helm-diver'), '取消确认：金币与拥有不变', { coins: afterCancel.coins, ownedDelta: afterCancel.owned.filter((x) => !before.owned.includes(x)) })
    // 再次确认 → 购买
    await p.evaluate(() => { document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.click() })
    await waitFor(p, async () => (await p.locator('.pw-confirm-sheet [data-action="confirm-ok"]').count()) > 0, { timeout: 3000, interval: 60 }); await sleep(150)
    await p.evaluate(() => { document.querySelector('.pw-confirm-sheet [data-action="confirm-ok"]')?.click() })
    const bought = await waitFor(p, async () => { const s = await state(p); return s.owned.includes('helm-diver') && s.owned.includes(hair.id) && s.coins === before.coins - sum }, { timeout: 6000 })
    await sleep(400)
    const after = await state(p)
    item.detail.after = { coins: after.coins, ownedDelta: after.owned.filter((x) => !before.owned.includes(x)), layers: after.layers }
    assert(bought, '确认后扣款=合计且两件均入库', { before: before.coins, after: after.coins, sum })
    assert(after.layers.glasses !== 'history-glasses' && after.layers.headwear === 'helm-diver', '戴上潜水盔后摘除原眼镜（glasses 层已清空），headwear=helm-diver', after.layers)
    assert(after.owned.includes('history-glasses'), '原眼镜仍保留拥有权', after.owned)
    await S2('buy-all-diver-done')
    // 3) 金币不足整单：coins=100 选 2 件（>100）
    await sleep(1700)
    await p.evaluate(() => { const b = document.querySelector('.pw-dock-btn[data-action="clear-tryon"]'); if (b) b.click() }); await sleep(400)
    await p.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); u.coins = 100; u.saveToStorage() }); await sleep(300)
    if (await p.locator('.pw-detail-scroll, .pw-grid').count()) await collapsePw(p)
    const poor1 = await pickCoin(p, 'shoes'); await collapsePw(p)
    const poor2 = await pickCoin(p, 'top')
    const picks = [poor1, poor2].filter((x) => x && !x.error)
    const dockPoor = await p.evaluate(() => ({ title: document.querySelector('.pw-dock-title')?.textContent.trim(), total: document.querySelector('.pw-dock-total')?.textContent.trim(), btn: document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.textContent.trim() }))
    const sumPoor = picks.reduce((s, x) => s + x.price, 0)
    const st0 = await state(p)
    await p.evaluate(() => { document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.click() })
    const tOk = await waitToastText(p, /金币不足 · 整单还差 \d+/)
    await S2('buy-all-poor')
    const tTxt = await toastText(p)
    const st1 = await state(p)
    item.detail.poor = { picks, sumPoor, dockPoor, tOk, tTxt, coins: [st0.coins, st1.coins], ownedDelta: st1.owned.length - st0.owned.length }
    assert(picks.length === 2 && sumPoor > 100, '选中 2 件合计 >100（100 金币不足）', { picks, sumPoor })
    assert(tOk && tTxt === `金币不足 · 整单还差 ${sumPoor - 100}`, '点击主按钮 → “金币不足 · 整单还差 X” toast', { tTxt, expect: `金币不足 · 整单还差 ${sumPoor - 100}` })
    assert(st1.coins === 100 && st1.owned.length === st0.owned.length, '金币不足不扣款、不入库', { coins: st1.coins, ownedDelta: st1.owned.length - st0.owned.length })
  })
  await ctx2.close()
}

// 4) 商店徽章购买 & 去答题跳转
{
  const ctx3 = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const p = await ctx3.newPage(); await instrumentContexts(p); round.attachListeners(p, round)
  await round.check('X215-R2-13', '商店徽章 80 金币购买：扣款/入库/按钮变使用中；伙伴页禁用态“去答题”跳转答题页', async (assert, item) => {
    await seed(p, { coins: 100, ownedBadges: [], activeBadge: '' })
    await open(p, '#/pages/profile/profile')
    await p.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 }); await sleep(300)
    await p.evaluate(() => { document.querySelector('.shop-entry')?.click() })
    await p.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 }); await sleep(350)
    const before = await state(p)
    const btn = p.locator('.shop-row .shop-btn').filter({ hasText: /80 金币/ }).first()
    const rowInfo = await p.evaluate(() => { const rows = [...document.querySelectorAll('.shop-row')]; const idx = rows.findIndex((r) => /80 金币/.test(r.textContent)); return { idx, name: rows[idx]?.querySelector('.shop-row-name')?.textContent.trim() || '' } })
    const rowName = rowInfo.name
    await btn.click(); await sleep(700)
    const after = await state(p)
    const rowAfter = await p.evaluate((idx) => { const rows = [...document.querySelectorAll('.shop-row')]; const row = rows[idx]; const btn = row?.querySelector('.shop-btn'); return btn ? { text: (btn.querySelector('.shop-btn-state')?.textContent || btn.textContent).trim(), cls: btn.className, bg: getComputedStyle(btn).backgroundColor } : null }, rowInfo.idx)
    item.detail = { rowName, before: { coins: before.coins, badges: before.badges, active: before.activeBadge }, after: { coins: after.coins, badges: after.badges, active: after.activeBadge }, rowAfter }
    assert(after.coins === before.coins - 80 && after.badges.length === before.badges.length + 1, '购买 80 金币徽章：金币 -80、徽章入库', { before: before.coins, after: after.coins, badges: after.badges })
    assert(after.activeBadge === after.badges[after.badges.length - 1], '购买后自动佩戴（activeBadge 更新）', after)
    assert(rowAfter && /使用中/.test(rowAfter.text) && rowAfter.cls.includes('is-owned') && rowAfter.bg === 'rgb(236, 253, 245)', '行按钮变为“使用中”浅绿', rowAfter)
  })
  await p.close()
  const p2 = await ctx3.newPage(); await instrumentContexts(p2); round.attachListeners(p2, round)
  await p2.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
  await p2.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.companion-action')), null, { timeout: 30000, polling: 100 }); await sleep(500)
  const today = todayStr()
  await p2.evaluate(({ today }) => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); u.coins = 0; u.lastStudyDate = null; u.companionMood = { ...(u.companionMood || {}), date: today, value: 60, feeds: 0 }; u.companionExpedition = { ...(u.companionExpedition || {}), date: today, freeUsed: 0, paidUsed: 0 }; u.saveToStorage() }, { today })
  await waitFor(p2, async () => p2.evaluate(() => Boolean(document.querySelector('.companion-action-link'))), { timeout: 5000, interval: 120 })
  await sleep(300)
  await p2.evaluate(() => { const dbg = window.__xingya3d; if (dbg && dbg.instances) for (const s of dbg.instances) if (s && !s.renderOnDemand && s.frame) { cancelAnimationFrame(s.frame); s.frame = 0 } }).catch(() => 0)
  await round.check('X215-R2-14', '伙伴页禁用态“去答题 ›”点击 switchTab 回首页（首页进入每日答题）', async (assert, item) => {
    const link = await p2.evaluate(() => { const el = document.querySelector('.companion-action-link'); const r = el?.getBoundingClientRect(); return el ? { text: el.textContent.trim(), w: r.width, h: r.height, x: r.x, y: r.y } : null })
    assert(Boolean(link && /去答题/.test(link.text)), '禁用态存在“去答题 ›”', link)
    if (link) {
      await p2.evaluate(() => { document.querySelector('.companion-action-link')?.click() })
      await sleep(1100)
      const nav = await p2.evaluate(() => ({ hash: location.hash, home: Boolean(document.querySelector('.home')), cta: document.querySelector('.continue-cta, .start-btn, .home-cta')?.textContent.trim() || '', question: Boolean(document.querySelector('.question-section, .story-overlay, .option-item, .fill-input')), companion: Boolean(document.querySelector('.companion-page')) }))
      item.detail = nav
      // 源码 goStudy = uni.switchTab({ url: '/pages/index/index' }) → 回到首页（首页主按钮进入每日答题）
      assert(nav.hash === '#/' && nav.home === true && nav.question === false, '点击“去答题 ›” switchTab 回到首页（可由首页主按钮开始答题）', nav)
    }
  })
  await ctx3.close()
}

const saved = saveRound(round, 'reg2d')
console.log('counts', JSON.stringify(round.counts), 'failedTests', round.checks.filter((c) => !c.passed).map((c) => c.id))
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.failures.join(' | '))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(0)
