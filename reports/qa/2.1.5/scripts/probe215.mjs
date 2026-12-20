/** 2.1.5 独立探针：39 条 UI 项 + QA beta.14 三条 实测数据采集（430/375 DPR2） */
import fs from 'node:fs'
import path from 'node:path'
import { ensureServer, launchBrowser, newContext, instrumentContexts, shot, sleep, waitFor } from './lib.mjs'

await ensureServer()
const browser = await launchBrowser()
const BASE = `http://127.0.0.1:${process.env.QA_PORT || 8975}`
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
const rectExpr = `(el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) } }`
async function seed(page, cfg = {}) {
  await page.goto(`${BASE}/?seed=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
  await sleep(600)
  const today = todayStr()
  await page.evaluate(({ c, today }) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const game = pinia._s.get('game'); const user = pinia._s.get('user')
    game.achievements = c.achievements || []
    game.achievementRewardPaid = []; game.achievementItemRewardPaid = []; game.achievementRewardVersion = 2
    game.challengeStars = c.challengeStars || {}; game.completedChapters = []; game.readEvents = []; game.masteredQuestionIds = []; game.questionStats = {}; game.cardReview = {}; game.levelProgress = {}
    user.nickname = c.nickname || '星芽同学'; user.level = c.level ?? 3; user.exp = c.exp ?? 180; user.coins = c.coins ?? 260
    user.studyDays = c.studyDays ?? 12; user.totalAnswered = c.totalAnswered ?? 128; user.totalCorrect = c.totalCorrect ?? 96
    user.lastStudyDate = c.lastStudyDate === undefined ? today : c.lastStudyDate
    user.ownedBadges = c.ownedBadges || []; user.activeBadge = c.activeBadge || ''; user.ownedAvatars = c.ownedAvatars || []; user.avatar = c.avatar || ''
    if (c.outfits) user.companionOutfits = { ...(user.companionOutfits || {}), ...c.outfits, legacyItemRefunds: {} }
    else { user.companionOutfits = { ...(user.companionOutfits || {}), owned: [], layers: {}, legacyItemRefunds: {} } }
    user.companionCollection = { owned: c.collectionOwned || [], fragments: c.fragments ?? 0, exclusive: c.exclusive || {}, weekly: user.companionCollection?.weekly || {} }
    const mood = user.companionMood || {}; user.companionMood = { ...mood, date: today, value: c.mood ?? 60, feeds: c.feeds ?? 0 }
    const exp = user.companionExpedition || {}; user.companionExpedition = { ...exp, date: today, freeUsed: 0, paidUsed: 0 }
    user.companionExp = c.companionExp ?? 0; user.companionLevel = c.companionLevel ?? 1
    if (game.saveToStorage) game.saveToStorage(); if (user.saveToStorage) user.saveToStorage()
  }, { c: cfg, today })
  await sleep(250)
}
async function open(page, hash) { await page.goto(`${BASE}/?t=${Date.now()}${hash}`, { waitUntil: 'commit', timeout: 30000 }) }
async function pauseHero(page) { await sleep(800); await page.evaluate(() => { const dbg = window.__xingya3d; if (!dbg || !dbg.instances) return 0; for (const s of dbg.instances) if (s && !s.renderOnDemand && s.frame) { cancelAnimationFrame(s.frame); s.frame = 0 } }).catch(() => 0) }

const out = {}
const SAVE = () => fs.writeFileSync(path.join(process.cwd(), 'reports/qa/2.1.5/data/probe215.json'), JSON.stringify(out, null, 2))
for (const vp of [{ width: 430, height: 932, dpr: 2, tag: '430' }, { width: 375, height: 812, dpr: 2, tag: '375' }]) {
  const R = out[vp.tag] = {}
  const ctx = await newContext(browser, { width: vp.width, height: vp.height, dpr: vp.dpr })
  let page = await ctx.newPage(); await instrumentContexts(page)
  const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)))
  const S = (n) => shot(page, `probe-${vp.tag}-${n}.png`)

  // ===== HOME H03 H04 H01 H02 QA-B14-03 =====
  await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12, totalAnswered: 16, totalCorrect: 12, lastStudyDate: todayStr() })
  await open(page, '#/'); await page.waitForFunction(() => Boolean(document.querySelector('.home') && document.querySelector('.four-card')), null, { timeout: 30000, polling: 100 }); await sleep(450)
  await S('home')
  R.home = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const ent = (sel) => { const el = document.querySelector(sel); if (!el) return null; const t = el.querySelector('.collect-entry-title'); const d = el.querySelector('.collect-entry-desc'); const a = el.querySelector('.collect-entry-arrow'); return { rect: rect(el), bg: cs(el, 'backgroundColor'), title: t ? [t.textContent.trim(), cs(t, 'color'), cs(t, 'fontSize')] : null, desc: d ? [d.textContent.trim(), cs(d, 'color'), cs(d, 'fontSize')] : null, arrow: a ? [a.textContent.trim(), cs(a, 'color'), cs(a, 'fontSize'), rect(a)?.w] : null } }
    const four = [...document.querySelectorAll('.four-item')].map((el) => { const s = el.querySelector('.four-status'); const vis = [...s.querySelectorAll('*')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).display !== 'none' }).map((x) => ({ cls: x.className, text: x.textContent.trim(), w: +x.getBoundingClientRect().width.toFixed(1) })); return { name: el.querySelector('.four-name')?.textContent.trim(), status: s?.innerText.replace(/\s+/g, ' ').trim(), statusH: +(s?.getBoundingClientRect().height || 0).toFixed(1), statusSW: s?.scrollWidth, statusCW: s?.clientWidth, vis, full: el.querySelector('.four-status-full') ? { text: el.querySelector('.four-status-full').textContent.trim(), display: cs(el.querySelector('.four-status-full'), 'display') } : null, short: el.querySelector('.four-status-short') ? { text: el.querySelector('.four-status-short').textContent.trim(), display: cs(el.querySelector('.four-status-short'), 'display') } : null } })
    const lockCards = [...document.querySelectorAll('.grid-item.locked')].map((el) => { const t = el.querySelector('.grid-lock-text'); const h = el.querySelector('.grid-lock-hint'); const ic = el.querySelector('.grid-lock-icon'); const ti = el.querySelector('.grid-title'); return { cls: el.className, text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 80), title: ti ? { text: ti.textContent.trim(), color: cs(ti, 'color'), font: cs(ti, 'fontSize') } : null, lockText: t ? { text: t.textContent.trim(), color: cs(t, 'color'), font: cs(t, 'fontSize'), lh: cs(t, 'lineHeight'), h: +t.getBoundingClientRect().height.toFixed(1) } : null, hint: h ? { text: h.textContent.trim(), color: cs(h, 'color'), font: cs(h, 'fontSize'), h: +h.getBoundingClientRect().height.toFixed(1), sw: h.scrollWidth, cw: h.clientWidth } : null, icon: ic ? { w: +ic.getBoundingClientRect().width.toFixed(1), h: +ic.getBoundingClientRect().height.toFixed(1), tag: ic.tagName } : null, overlap: t && h ? (() => { const a = t.getBoundingClientRect(), b = h.getBoundingClientRect(); return !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top) })() : null } })
    return {
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
      taskTop: +(document.querySelector('.task-group')?.getBoundingClientRect().top + window.scrollY).toFixed(1),
      partner: ent('.collect-entry-partner'), atlas: ent('.collect-entry-atlas'),
      fourCardCls: document.querySelector('.four-card')?.className, four,
      lockOverlayCount: document.querySelectorAll('.lock-overlay').length, lockCards
    }
  }, { rectExpr })

  SAVE()
  // ===== COMPANION C03 + C01/C02 + QA-B14-02 =====
  await seed(page, { coins: 0, mood: 60, feeds: 0, lastStudyDate: null, level: 3, exp: 180 })
  await open(page, '#/packageQuiz/companion/companion'); await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw') && document.querySelector('.companion-vital')), null, { timeout: 30000, polling: 100 }); await pauseHero(page); await sleep(300)
  await page.evaluate(() => { document.querySelector('.ssp')?.scrollIntoView({ block: 'start' }) }); await sleep(450)
  await S('companion-vital')
  R.companion = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const v = document.querySelector('.companion-vital')
    const rowInfo = (sel) => { const row = document.querySelector(sel); if (!row) return null; const tr = row.querySelector('.companion-vital-row-track, .companion-vital-track'); const fl = row.querySelector('.companion-vital-row-fill, .companion-vital-fill'); const lab = row.querySelector('.companion-vital-label'); const val = row.querySelector('.companion-vital-value'); return { row: rect(row), text: row.innerText.replace(/\s+/g, ' ').trim(), label: lab ? [lab.textContent.trim(), cs(lab, 'color'), cs(lab, 'fontSize')] : null, value: val ? [val.textContent.trim(), cs(val, 'color'), cs(val, 'fontSize')] : null, trackH: tr ? +tr.getBoundingClientRect().height.toFixed(1) : null, fill: fl ? { h: +fl.getBoundingClientRect().height.toFixed(1), bg: cs(fl, 'backgroundColor'), w: +fl.getBoundingClientRect().width.toFixed(1) } : null } }
    const scan = (sel) => { const els = [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().height > 0); return { n: els.length, fonts: [...new Set(els.map((e) => cs(e, 'fontSize')))], swOver: els.filter((e) => e.scrollWidth > e.clientWidth + 0.5).length, maxH: Math.max(...els.map((e) => e.getBoundingClientRect().height)) } }
    const act = document.querySelector('.companion-action'); const link = document.querySelector('.companion-action-link')
    return {
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
      hero: rect(document.querySelector('.companion-hero-wrap')),
      vital: { rect: rect(v), h: +(v?.getBoundingClientRect().height || 0).toFixed(1), text: v?.innerText.replace(/\s+/g, ' ').trim(), head: rect(document.querySelector('.companion-vital-head')), lv: (() => { const e = document.querySelector('.companion-vital-lv'); return e ? [e.textContent.trim(), cs(e, 'color'), cs(e, 'fontSize')] : null })(), exp: (() => { const e = document.querySelector('.companion-vital-exp'); return e ? [e.textContent.trim(), cs(e, 'color'), cs(e, 'fontSize')] : null })(), trackH: +document.querySelector('.companion-vital-track')?.getBoundingClientRect().height.toFixed(1), rows: [...document.querySelectorAll('.companion-vital-row')].map((r) => ({ text: r.innerText.replace(/\s+/g, ' ').trim(), trackH: +r.querySelector('.companion-vital-row-track')?.getBoundingClientRect().height.toFixed(1), fillBg: cs(r.querySelector('.companion-vital-row-fill'), 'backgroundColor'), rowH: +r.getBoundingClientRect().height.toFixed(1) })) },
      quick: [...document.querySelectorAll('.companion-quick-item')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()),
      actionsH: [...document.querySelectorAll('.companion-action')].map((e) => +e.getBoundingClientRect().height.toFixed(1)),
      disabled: act ? { bg: cs(act, 'backgroundColor'), border: cs(act, 'borderTopColor'), opacity: cs(act, 'opacity'), title: [cs(act.querySelector('.companion-action-title'), 'color'), cs(act.querySelector('.companion-action-title'), 'fontSize')], sub: [cs(act.querySelector('.companion-action-sub'), 'color')] } : null,
      link: link ? { text: link.textContent.trim(), color: cs(link, 'color'), font: cs(link, 'fontSize') } : null,
      ssp: { state: scan('.ssp-piece-state'), reward: scan('.ssp-reward'), piece: scan('.ssp-piece'), card: scan('.ssp-card'), docOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth },
      wardTop: (() => { const e = document.querySelector('.partner-wardrobe'); return e ? +(e.getBoundingClientRect().top + window.scrollY).toFixed(1) : null })()
    }
  }, { rectExpr })

  // ===== WARDROBE W04 W05 W06 QA-B14-01 W02/W03 =====
  await seed(page, { coins: 500, mood: 60, feeds: 0, lastStudyDate: todayStr(), level: 3, exp: 180, outfits: { owned: ['hat-paper-boat'], layers: { headwear: 'hat-paper-boat' } } })
  await open(page, '#/packageQuiz/companion/companion'); await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 }); await pauseHero(page); await sleep(300)
  await page.evaluate(() => { document.querySelector('.pw')?.scrollIntoView() }); await sleep(300)
  R.overview = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const rows = [...document.querySelectorAll('.pw-cat')].map((e) => { const st = e.querySelector('.pw-cat-status-text'); const dot = e.querySelector('.pw-cat-status-dot'); const cur = e.querySelector('.pw-cat-current'); const name = e.querySelector('.pw-cat-name'); const cnt = e.querySelector('.pw-cat-count'); return { key: e.getAttribute('data-category'), h: +e.getBoundingClientRect().height.toFixed(1), name: name?.textContent.trim(), count: cnt?.textContent.trim(), current: cur ? { text: cur.textContent.trim(), color: cs(cur, 'color'), font: cs(cur, 'fontSize') } : null, status: st ? { text: st.textContent.trim(), color: cs(st, 'color'), font: cs(st, 'fontSize'), h: +st.getBoundingClientRect().height.toFixed(1) } : null, dot: dot ? { w: +dot.getBoundingClientRect().width.toFixed(1), h: +dot.getBoundingClientRect().height.toFixed(1), bg: cs(dot, 'backgroundColor') } : null, sideOverflow: (() => { const s = e.querySelector('.pw-cat-side'); return s ? s.scrollWidth - s.clientWidth : null })() } })
    return { doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, count: rows.length, rows, missingCount: document.querySelectorAll('.pw-cat-missing').length, hintCount: document.querySelectorAll('.pw-cat-hint').length }
  }, { rectExpr })
  // open first category via click index 0 (headwear), load more
  await page.evaluate(() => { document.querySelectorAll('.pw-cat')[0]?.click() }); await page.waitForFunction(() => Boolean(document.querySelector('.pw-grid')), null, { timeout: 8000, polling: 60 }); await sleep(350)
  for (let i = 0; i < 8; i += 1) { const more = await page.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(230) }
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.pw-grid')?.getBoundingClientRect().top + window.scrollY - 100)); await sleep(300)
  await S('wardrobe-headwear')
  R.wardrobe = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const sum = document.querySelector('.pw-summary'); const sumName = document.querySelector('.pw-summary-name'); const sumSub = document.querySelector('.pw-summary-sub')
    const chips = [...document.querySelectorAll('.pw-status-chip')].map((e) => ({ text: e.textContent.trim(), cls: e.className, title: e.getAttribute('title') || '', rect: rect(e), font: cs(e, 'fontSize'), bg: cs(e, 'backgroundColor'), color: cs(e, 'color'), radius: cs(e, 'borderRadius'), active: e.classList.contains('is-active') }))
    const filters = [...document.querySelectorAll('.pw-filter-btn')].map((e) => ({ text: e.textContent.trim(), h: +e.getBoundingClientRect().height.toFixed(1), cls: e.className }))
    const cards = [...document.querySelectorAll('.pw-card')].map((c) => ({ id: c.getAttribute('data-item-id'), cls: c.className, state: c.getAttribute('data-state'), owned: c.getAttribute('data-owned'), name: c.querySelector('.pw-card-name')?.textContent.trim(), sub: c.querySelector('.pw-card-sub')?.textContent.trim() || null, flag: c.querySelector('.pw-flag') ? { text: c.querySelector('.pw-flag').textContent.trim(), bg: cs(c.querySelector('.pw-flag'), 'backgroundColor'), color: cs(c.querySelector('.pw-flag'), 'color'), rect: rect(c.querySelector('.pw-flag')) } : null, action: c.querySelector('.pw-action') ? { text: c.querySelector('.pw-action').textContent.trim(), cls: c.querySelector('.pw-action').className, rect: rect(c.querySelector('.pw-action')) } : null, border: cs(c, 'borderTopColor'), borderStyle: cs(c, 'borderTopStyle'), bg: cs(c, 'backgroundColor'), shadow: cs(c, 'boxShadow') }))
    const a = document.querySelector('.pw-card .pw-action'); let hitRange = null
    if (a) { const r = a.getBoundingClientRect(); const cx = r.left + r.width / 2; const af = getComputedStyle(a, '::after'); let up = 0, down = 0; for (let d = 1; d <= 10; d += 1) { const el = document.elementFromPoint(cx, r.top - d + 0.5); if (el && el.closest('.pw-action') === a) up = d; else break } for (let d = 1; d <= 10; d += 1) { const el = document.elementFromPoint(cx, r.bottom + d - 0.5); if (el && el.closest('.pw-action') === a) down = d; else break } hitRange = { visual: { w: +r.width.toFixed(1), h: +r.height.toFixed(1) }, pseudo: { content: af.content, position: af.position, top: af.top, height: af.height, left: af.left, right: af.right }, extendUp: up, extendDown: down, effectiveH: +(r.height + up + down).toFixed(1) } }
    return {
      summary: sum ? { text: sum.innerText.replace(/\s+/g, ' ').trim(), name: sumName ? [sumName.textContent.trim(), cs(sumName, 'fontSize'), cs(sumName, 'lineHeight'), +sumName.getBoundingClientRect().height.toFixed(1), sumName.scrollWidth - sumName.clientWidth] : null, sub: sumSub ? [sumSub.textContent.trim(), cs(sumSub, 'fontSize'), cs(sumSub, 'lineHeight'), +sumSub.getBoundingClientRect().height.toFixed(1)] : null } : null,
      statusRow: rect(document.querySelector('.pw-status-row')), chips, filters,
      cards: cards.slice(0, 40), cardsCount: cards.length, hitRange,
      toolTitles: [...document.querySelectorAll('.pw-filter-btn')].map((e) => e.getAttribute('title') || '')
    }
  }, { rectExpr })
  // W05: click coin card action (trying) + locked card action
  R.w05 = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const cards = [...document.querySelectorAll('.pw-card')]
    const coin = cards.find((c) => c.getAttribute('data-state') === 'coins' && c.getAttribute('data-owned') !== 'true' && c.querySelector('.pw-action'))
    const locked = cards.find((c) => ['achievement', 'review', 'pending', 'suit'].includes(c.getAttribute('data-state')) && c.querySelector('.pw-action'))
    const read = (c) => { const fl = c.querySelector('.pw-flag, .pw-card-flag'); return { id: c.getAttribute('data-item-id'), cls: c.className, border: cs(c, 'borderTopColor'), borderStyle: cs(c, 'borderTopStyle'), borderW: cs(c, 'borderTopWidth'), bg: cs(c, 'backgroundColor'), shadow: cs(c, 'boxShadow'), flag: fl ? { text: fl.textContent.trim(), cls: fl.className, bg: cs(fl, 'backgroundColor'), color: cs(fl, 'color'), rect: rect(fl), position: cs(fl, 'position') } : null, sub: c.querySelector('.pw-card-sub') ? { text: c.querySelector('.pw-card-sub').textContent.trim(), display: cs(c.querySelector('.pw-card-sub'), 'display'), h: +c.querySelector('.pw-card-sub').getBoundingClientRect().height.toFixed(1) } : null, subExists: Boolean(c.querySelector('.pw-card-sub')), action: c.querySelector('.pw-action') ? { text: c.querySelector('.pw-action').textContent.trim(), underline: cs(c.querySelector('.pw-action'), 'textDecorationLine'), bg: cs(c.querySelector('.pw-action'), 'backgroundColor'), color: cs(c.querySelector('.pw-action'), 'color'), h: +c.querySelector('.pw-action').getBoundingClientRect().height.toFixed(1), font: cs(c.querySelector('.pw-action'), 'fontSize') } : null } }
    const before = { coinId: coin?.getAttribute('data-item-id'), lockedId: locked?.getAttribute('data-item-id') }
    if (coin) coin.querySelector('.pw-action').click()
    return { before, readSrc: read.toString(), pre: coin ? read(coin) : null, lockedPre: locked ? read(locked) : null }
  }, { rectExpr })
  await sleep(450)
  R.w05.afterCoin = await page.evaluate(({ rectExpr, id }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const c = document.querySelector(`.pw-card[data-item-id="${id}"]`); if (!c) return null
    const fl = c.querySelector('.pw-flag, .pw-card-flag')
    return { cls: c.className, border: cs(c, 'borderTopColor'), borderStyle: cs(c, 'borderTopStyle'), borderW: cs(c, 'borderTopWidth'), bg: cs(c, 'backgroundColor'), shadow: cs(c, 'boxShadow'), flag: fl ? { text: fl.textContent.trim(), cls: fl.className, bg: cs(fl, 'backgroundColor'), color: cs(fl, 'color'), rect: rect(fl), position: cs(fl, 'position') } : null, subExists: Boolean(c.querySelector('.pw-card-sub')), subText: c.querySelector('.pw-card-sub')?.textContent.trim() || null, action: c.querySelector('.pw-action') ? { text: c.querySelector('.pw-action').textContent.trim(), underline: cs(c.querySelector('.pw-action'), 'textDecorationLine'), bg: cs(c.querySelector('.pw-action'), 'backgroundColor'), color: cs(c.querySelector('.pw-action'), 'color'), h: +c.querySelector('.pw-action').getBoundingClientRect().height.toFixed(1), font: cs(c.querySelector('.pw-action'), 'fontSize') } : null, tryingCards: document.querySelectorAll('.pw-card.is-trying').length }
  }, { rectExpr, id: R.w05.before.coinId })
  await S('wardrobe-trying')
  // worn card (owned headwear hat-paper-boat) — switch to filter/all? It's in headwear list
  R.w05.worn = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const c = document.querySelector('.pw-card[data-item-id="hat-paper-boat"]'); if (!c) return null
    const fl = c.querySelector('.pw-flag, .pw-card-flag')
    return { cls: c.className, border: cs(c, 'borderTopColor'), bg: cs(c, 'backgroundColor'), flag: fl ? { text: fl.textContent.trim(), bg: cs(fl, 'backgroundColor'), color: cs(fl, 'color') } : null, action: c.querySelector('.pw-action') ? { text: c.querySelector('.pw-action').textContent.trim(), color: cs(c.querySelector('.pw-action'), 'color'), bg: cs(c.querySelector('.pw-action'), 'backgroundColor') } : null }
  }, { rectExpr })
  // W04 chip click: click review chip
  const chipCls = R.wardrobe.chips.map((c) => c.cls)
  R.w04click = await page.evaluate(() => { const chips = [...document.querySelectorAll('.pw-status-chip')]; const rev = chips.find((c) => /审核/.test(c.textContent)); if (!rev) return null; const before = rev.className; rev.click(); return { clicked: rev.textContent.trim(), before } })
  await sleep(400)
  R.w04after = await page.evaluate(() => ({ active: [...document.querySelectorAll('.pw-status-chip.is-active')].map((e) => e.textContent.trim()), cards: [...document.querySelectorAll('.pw-card')].map((c) => ({ id: c.getAttribute('data-item-id'), state: c.getAttribute('data-state') })) }))
  await page.close(); page = await ctx.newPage(); await instrumentContexts(page)

  SAVE()
  // ===== PROFILE + SHOP S02 S03 S04 P03 P04 =====
  await seed(page, { coins: 1280, level: 3, exp: 180, studyDays: 12 })
  await open(page, '#/pages/profile/profile'); await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 }); await sleep(400)
  await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200); await S('profile')
  R.profile = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const items = [...document.querySelectorAll('.menu-item')].map((el) => { const aft = getComputedStyle(el, '::after'); const ic = el.querySelector('.menu-icon-text'); const t = el.querySelector('.menu-text'); const v = el.querySelector('.menu-value, .menu-about-version'); const r = el.querySelector('.menu-reason'); return { text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 40), h: +el.getBoundingClientRect().height.toFixed(1), opacity: cs(el, 'opacity'), iconSlot: ic ? { w: cs(ic, 'width'), h: cs(ic, 'height'), font: cs(ic, 'fontSize'), text: ic.textContent.trim() } : null, title: t ? [cs(t, 'fontSize'), cs(t, 'color')] : null, value: v ? [v.textContent.trim(), cs(v, 'fontSize')] : null, reason: r ? { text: r.textContent.trim(), color: cs(r, 'color'), font: cs(r, 'fontSize') } : null, after: aft.content !== 'none' ? { h: aft.height, left: aft.left, bg: aft.backgroundColor } : null, cls: el.className } })
    const about = document.querySelector('[data-entry="about-update"]'); const adv = document.querySelector('.advanced-card')
    return {
      userCard: rect(document.querySelector('.user-card')), titleCard: rect(document.querySelector('.title-card')), resources: rect(document.querySelector('.resources-card')), firstMenu: rect(document.querySelector('.menu-section')),
      badges: [...document.querySelectorAll('.menu-badge')].map((e) => [e.textContent.trim(), cs(e, 'backgroundColor'), cs(e, 'color')]),
      items, aboutEntry: about ? { text: about.innerText.replace(/\s+/g, ' ').trim(), h: +about.getBoundingClientRect().height.toFixed(1), rect: rect(about), ver: about.querySelector('.menu-about-version')?.textContent.trim() } : null,
      advHasAbout: adv ? /关于|应用更新/.test(adv.innerText) : null, advText: adv?.innerText.replace(/\s+/g, ' ').trim().slice(0, 120),
      resourceTexts: [...document.querySelectorAll('.resources-card *')].filter((e) => e.childElementCount === 0 && e.textContent.trim()).map((e) => [e.textContent.trim(), cs(e, 'backgroundColor'), cs(e, 'color')]).slice(0, 12)
    }
  }, { rectExpr })
  SAVE()
  // open about
  await page.evaluate(() => { document.querySelector('[data-entry="about-update"]')?.click() }); await sleep(500)
  R.about = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const sheet = document.querySelector('.about-sheet')
    return { open: Boolean(sheet), hero: document.querySelector('.about-hero-version')?.textContent.trim(), rows: [...document.querySelectorAll('.about-row')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), hasDiagBody: Boolean(document.querySelector('.diag-body')), diagHead: document.querySelector('.diag-head')?.innerText.replace(/\s+/g, ' ').trim(), updateBtn: document.querySelector('[data-action="open-update"]')?.textContent.trim() }
  }, { rectExpr })
  await S('about')
  await page.evaluate(() => { document.querySelector('[data-action="toggle-diag"]')?.click() }); await sleep(350)
  R.aboutDiag = await page.evaluate(() => { const cs = (el, p) => el ? getComputedStyle(el)[p] : null; const ms = [...document.querySelectorAll('.diag-mono')]; return { hasDiagBody: Boolean(document.querySelector('.diag-body')), mono: ms.map((e) => ({ text: e.textContent.trim(), font: cs(e, 'fontSize'), lh: cs(e, 'lineHeight'), family: cs(e, 'fontFamily').slice(0, 40), color: cs(e, 'color') })) } })
  await page.evaluate(() => { document.querySelector('[data-action="copy-diag"]')?.click() }); await sleep(350)
  R.aboutCopy = await page.evaluate(() => { const t = document.querySelector('.uni-sample-toast'); if (!t) return null; const r = t.getBoundingClientRect(); const c = getComputedStyle(t); return { text: t.textContent.trim(), visible: r.width > 0 && r.height > 0 && Number(c.opacity) > 0, z: c.zIndex } })
  await page.evaluate(() => { document.querySelector('[data-action="open-update"]')?.click() }); await sleep(800)
  R.afterOpenUpdate = await page.evaluate(() => ({ hash: location.hash, aboutOpen: Boolean(document.querySelector('.about-sheet')), update: Boolean(document.querySelector('.update-page')) }))
  // update page U01
  await page.waitForFunction(() => Boolean(document.querySelector('.update-page')), null, { timeout: 10000, polling: 100 }); await sleep(500)
  await S('update-idle')
  R.updateIdle = await page.evaluate(() => {
    const cs = (el, p) => el ? getComputedStyle(el)[p] : null; const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { h: +b.height.toFixed(1), w: +b.width.toFixed(1), y: +b.top.toFixed(1) } }
    return { text: document.querySelector('.update-page')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 400), title: document.querySelector('[data-role="update-title"]')?.textContent.trim(), hasLatest: /已是最新/.test(document.querySelector('.update-page')?.innerText || ''), btns: [...document.querySelectorAll('.update-page .btn')].map((b) => { const bb = b.getBoundingClientRect(); return { text: b.innerText.trim(), action: b.getAttribute('data-action'), rect: { h: +bb.height.toFixed(1), w: +bb.width.toFixed(1), y: +bb.top.toFixed(1) } } }), notes: document.querySelectorAll('.notes-item').length, notesH: r('.notes-list')?.h || r('.update-notes')?.h || null, meta: [...document.querySelectorAll('.meta-label, .meta-value')].map((e) => e.textContent.trim()) }
  })
  await page.evaluate(() => { document.querySelector('[data-action="check-update"]')?.click() })
  await waitFor(page, async () => page.evaluate(() => { const t = document.querySelector('.update-page')?.innerText || ''; return !/暂无下载任务/.test(t) || /最近检查/.test(t) && !/尚未检查/.test(t) }), { timeout: 12000, interval: 200 })
  await sleep(600); await S('update-checked')
  R.updateChecked = await page.evaluate(() => ({ text: document.querySelector('.update-page')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 450), title: document.querySelector('[data-role="update-title"]')?.textContent.trim(), meta: [...document.querySelectorAll('.meta-label, .meta-value')].map((e) => e.textContent.trim()) }))
  // back → profile
  await page.evaluate(() => { document.querySelector('[data-action="update-back"]')?.click() }); await sleep(800)
  R.afterBack = await page.evaluate(() => ({ hash: location.hash, profile: Boolean(document.querySelector('.profile')), update: Boolean(document.querySelector('.update-page')) }))
  // Shop drawer S02 S03 S04
  await page.evaluate(() => { document.querySelector('.shop-entry')?.click() }); await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 }); await sleep(450)
  await S('shop')
  R.shop = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const sc = document.querySelector('.shop-layer-scroll'); const tabs = [...document.querySelectorAll('.shop-tab')].map((t) => ({ text: t.innerText.replace(/\s+/g, ' ').trim(), tab: t.getAttribute('data-tab'), cls: t.className, rect: rect(t) }))
    const groups = [...document.querySelectorAll('.shop-group')].map((g) => ({ text: (g.querySelector('.shop-group-title, .group-title, .shop-section-title')?.textContent || g.innerText.split('\n')[0] || '').trim(), rect: rect(g) }))
    const head = document.querySelector('.shop-layer-head'); const close = document.querySelector('.shop-layer-close, [data-action="close-shop"]'); const get = document.querySelector('.shop-balance-get'); const num = document.querySelector('.shop-balance-num'); const ico = document.querySelector('.shop-balance-icon')
    const btns = [...document.querySelectorAll('.shop-btn')].map((b) => ({ text: b.innerText.replace(/\s+/g, ' ').trim(), repeatable: b.getAttribute('data-repeatable'), cls: b.className }))
    return {
      tabsRect: rect(document.querySelector('.shop-tabs')), scrollRect: rect(sc), tabs, groups: groups.map((g) => g.text), groupRects: groups.map((g) => g.rect),
      headText: head?.innerText.replace(/\s+/g, ' ').trim(), close: rect(close), closeSize: close ? [cs(close, 'width'), cs(close, 'height')] : null,
      balance: num ? { text: num.textContent.trim(), font: cs(num, 'fontSize'), color: cs(num, 'color'), rect: rect(num) } : document.querySelector('.shop-balance')?.innerText.replace(/\s+/g, ' ').trim(),
      get: get ? { text: get.innerText.replace(/\s+/g, ' ').trim(), rect: rect(get), h: +get.getBoundingClientRect().height.toFixed(1), marginRight: cs(get, 'marginRight'), gapToClose: close && get ? +(close.getBoundingClientRect().left - get.getBoundingClientRect().right).toFixed(1) : null, font: cs(get, 'fontSize') } : null,
      icon: ico ? { w: +ico.getBoundingClientRect().width.toFixed(1), h: +ico.getBoundingClientRect().height.toFixed(1), cls: ico.className } : null,
      btnCount: btns.length, repeatTrue: btns.filter((b) => b.repeatable === 'true').length, repeatFalse: btns.filter((b) => b.repeatable === 'false').length, firstBtns: btns.slice(0, 6),
      partnerEntry: document.querySelector('.shop-partner-entry')?.innerText.replace(/\s+/g, ' ').trim(),
      footer: document.querySelector('.shop-layer-foot, .shop-dock')?.innerText.replace(/\s+/g, ' ').trim() || null, allTextHasQty: /数量/.test(document.querySelector('.shop-layer')?.innerText || '')
    }
  }, { rectExpr })
  // click avatars tab
  R.shopTabClick = await page.evaluate(() => { const t = document.querySelector('.shop-tab[data-tab="avatars"]'); if (!t) return null; t.click(); return t.innerText.trim() })
  await sleep(700)
  R.shopAfterTab = await page.evaluate(({ rectExpr }) => { const rect = eval(rectExpr); const t = document.querySelector('.shop-tab.is-active'); const sc = document.querySelector('.shop-layer-scroll'); const groups = [...document.querySelectorAll('.shop-group')]; const av = groups.find((g) => /头像/.test(g.innerText)); return { active: t ? { text: t.innerText.trim(), tab: t.getAttribute('data-tab') } : null, avTop: av && sc ? +(av.getBoundingClientRect().top - sc.getBoundingClientRect().top).toFixed(1) : null, scrollTop: sc?.scrollTop, groupTitles: groups.map((g) => g.innerText.replace(/\s+/g, ' ').trim().slice(0, 30)) } }, { rectExpr })
  // click 获取 → earn panel
  await page.evaluate(() => { document.querySelector('.shop-balance-get')?.click() }); await sleep(450); await S('shop-earn')
  R.shopEarn = await page.evaluate(({ rectExpr }) => { const rect = eval(rectExpr); const p = document.querySelector('.shop-earn-panel'); return { open: Boolean(p), rect: rect(p), text: p?.innerText.replace(/\s+/g, ' ').trim(), links: p ? [...p.querySelectorAll('.shop-earn-link, .shop-earn-panel view, .shop-earn-panel text')].filter((e) => /去答题|赚金币/.test(e.innerText || '')).map((e) => e.innerText.replace(/\s+/g, ' ').trim()).slice(0, 5) : [] } }, { rectExpr })
  // click earn go quiz link
  const earnClicked = await page.evaluate(() => { const p = document.querySelector('.shop-earn-panel'); if (!p) return null; const els = [...p.querySelectorAll('*')].filter((e) => /去答题赚金币/.test(e.textContent) && e.children.length <= 2); const t = els[els.length - 1]; if (!t) return null; t.click(); return t.textContent.trim().slice(0, 20) }); await sleep(900)
  R.shopEarnNav = { earnClicked, ...(await page.evaluate(() => ({ hash: location.hash, shopOpen: Boolean(document.querySelector('.shop-layer')), home: Boolean(document.querySelector('.home')) }))) }
  // reopen shop, buy first badge 80
  await open(page, '#/pages/profile/profile'); await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 20000, polling: 100 }); await sleep(350)
  await page.evaluate(() => { document.querySelector('.shop-entry')?.click() }); await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 }); await sleep(400)
  R.shopReopen = await page.evaluate(() => ({ layer: Boolean(document.querySelector('.shop-layer')), entryVisible: Boolean(document.querySelector('.shop-entry')) }))
  R.buy = await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); const before = { coins: u.coins, badges: [...(u.ownedBadges || [])] }; const btn = [...document.querySelectorAll('.shop-btn')].find((b) => /80 金币/.test(b.innerText)); const idx = [...document.querySelectorAll('.shop-btn')].indexOf(btn); btn?.click(); return { before, btnText: btn?.innerText.trim(), idx, repeatable: btn?.getAttribute('data-repeatable') } })
  await sleep(650)
  R.buyAfter = await page.evaluate((idx) => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); const btns = [...document.querySelectorAll('.shop-btn')]; const b = btns[idx]; return { coins: u.coins, badges: [...(u.ownedBadges || [])], qtyMask: Boolean(document.querySelector('.shop-qty-mask')), qtyPanel: Boolean(document.querySelector('.shop-qty-panel')), btnText: b?.innerText.replace(/\s+/g, ' ').trim(), btnCls: b?.className, btnBg: b ? getComputedStyle(b).backgroundColor : null } }, R.buy.idx)
  await S('shop-after-buy')
  // partner entry from shop
  await page.evaluate(() => { document.querySelector('.shop-partner-entry')?.click() }); await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw')), null, { timeout: 8000, polling: 100 }); await sleep(450)
  R.shopPartner = await page.evaluate(() => ({ view: Boolean(document.querySelector('.shop-partner-view .pw')), cats: document.querySelectorAll('.shop-partner-view .pw-cat').length, legacyCat: document.querySelectorAll('.shop-partner-view .pw-cat[data-category="legacy"]').length, dock: document.querySelector('.shop-partner-view .pw-dock')?.innerText.replace(/\s+/g, ' ').trim() }))
  await page.close(); page = await ctx.newPage(); await instrumentContexts(page)

  SAVE()
  // ===== GAME Q03 + Q04 story =====
  await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12 })
  await open(page, '#/packageQuiz/game/game?levelId=1-1&volume=upper')
  await page.waitForFunction(() => Boolean(document.querySelector('.story-overlay') || document.querySelector('.question-section') || document.querySelector('.option-item')), null, { timeout: 30000, polling: 100 }); await sleep(600)
  await S('story')
  R.story = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const o = document.querySelector('.story-overlay'); if (!o) return { found: false }
    const clues = [...document.querySelectorAll('.story-clue')].map((c) => ({ text: c.textContent.trim().slice(0, 24), display: cs(c, 'display'), h: +c.getBoundingClientRect().height.toFixed(1), visible: c.getBoundingClientRect().height > 0 }))
    const tog = document.querySelector('.story-clues-toggle'); const st = document.querySelector('.story-start-btn'); const sk = document.querySelector('.story-skip-btn'); const tx = document.querySelector('.story-text')
    return { found: true, overlayBg: cs(o, 'backgroundColor'), blur: cs(o, 'backdropFilter') || cs(o, 'webkitBackdropFilter'), z: cs(o, 'zIndex'), text: tx ? { font: cs(tx, 'fontSize'), lh: cs(tx, 'lineHeight'), text: tx.textContent.trim().slice(0, 40) } : null, clues, clueCount: clues.length, visibleClues: clues.filter((c) => c.visible).length, toggle: tog ? { text: tog.innerText.replace(/\s+/g, ' ').trim(), h: +tog.getBoundingClientRect().height.toFixed(1) } : null, start: st ? { text: st.innerText.trim(), h: +st.getBoundingClientRect().height.toFixed(1) } : null, skip: sk ? { text: sk.innerText.trim(), h: +sk.getBoundingClientRect().height.toFixed(1) } : null, doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth } }
  }, { rectExpr })
  await page.evaluate(() => { document.querySelector('.story-clues-toggle')?.click() }); await sleep(350); await S('story-clues')
  R.storyAfterToggle = await page.evaluate(() => { const clueEls = [...document.querySelectorAll('.story-clue')]; return { visible: clueEls.filter((c) => c.getBoundingClientRect().height > 0).length, total: clueEls.length, toggleText: document.querySelector('.story-clues-toggle')?.innerText.replace(/\s+/g, ' ').trim() } })
  await page.evaluate(() => { document.querySelector('.story-start-btn')?.click() }); await sleep(900)
  R.storyAfterStart = await page.evaluate(() => ({ overlay: Boolean(document.querySelector('.story-overlay')), question: Boolean(document.querySelector('.question-section')), doc: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth }))
  // Q03 wrong answer
  for (let tries = 0; tries < 10; tries += 1) {
    const kind = await page.evaluate(() => { if (document.querySelector('.option-item')) return 'choice'; if (document.querySelector('.judge-option')) return 'judge'; if (document.querySelector('.fill-input input')) return 'fill'; if (document.querySelector('.submit-btn')) return 'submit'; return 'none' })
    if (kind === 'none') { await sleep(400); continue }
    if (kind === 'choice') await page.evaluate(() => { document.querySelector('.option-item')?.click() })
    else if (kind === 'judge') await page.evaluate(() => { document.querySelector('.judge-option')?.click() })
    else if (kind === 'fill') { await page.evaluate(() => { const input = document.querySelector('.fill-input input'); if (input) { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(input, '错'); input.dispatchEvent(new Event('input', { bubbles: true })) } }); await sleep(100); await page.evaluate(() => { document.querySelector('.submit-btn')?.click() }) }
    else await page.evaluate(() => { document.querySelector('.submit-btn')?.click() })
    await waitFor(page, async () => (await page.locator('.result-section').count()) > 0, { timeout: 8000 }); await sleep(450)
    const wrong = await page.evaluate(() => Boolean(document.querySelector('.option-item.wrong, .judge-option.wrong')))
    if (wrong) break
    await page.evaluate(() => { (document.querySelector('.answer-footer .next-btn') || document.querySelector('.next-btn'))?.click() }); await sleep(900)
    await waitFor(page, async () => (await page.locator('.question-section').count()) > 0 && (await page.locator('.result-section').count()) === 0, { timeout: 8000 })
  }
  await sleep(400); await S('game-wrong')
  R.q03 = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const wrong = document.querySelector('.option-item.wrong, .judge-option.wrong'); const dim = document.querySelector('.option-item.dim')
    const line = document.querySelector('.result-line'); const mark = document.querySelector('.result-mark'); const rtext = document.querySelector('.result-text'); const exTitle = document.querySelector('.explanation-title'); const enc = document.querySelector('.result-encourage, .encourage-bar, .result-tip')
    return {
      isChoice: Boolean(document.querySelector('.option-item')),
      wrong: wrong ? { cls: wrong.className, border: cs(wrong, 'borderTopColor'), bg: cs(wrong, 'backgroundColor'), labelBg: wrong.querySelector('.option-label') ? cs(wrong.querySelector('.option-label'), 'backgroundColor') : null, labelColor: wrong.querySelector('.option-label') ? cs(wrong.querySelector('.option-label'), 'color') : null, textColor: wrong.querySelector('.option-text') ? cs(wrong.querySelector('.option-text'), 'color') : cs(wrong, 'color'), text: wrong.innerText.replace(/\s+/g, ' ').trim().slice(0, 40) } : null,
      correctBlock: document.querySelectorAll('.correct-answer').length,
      line: line ? { text: line.innerText.replace(/\s+/g, ' ').trim(), h: +line.getBoundingClientRect().height.toFixed(1), display: cs(line, 'display'), lines: Math.round(line.getBoundingClientRect().height / parseFloat(cs(line, 'lineHeight') || '1')) } : null,
      mark: mark ? { text: mark.textContent.trim(), border: cs(mark, 'borderTopColor'), borderW: cs(mark, 'borderTopWidth'), bg: cs(mark, 'backgroundColor'), rect: rect(mark) } : null,
      rtext: rtext ? { text: rtext.textContent.trim().slice(0, 80), font: cs(rtext, 'fontSize'), color: cs(rtext, 'color') } : null,
      explanationTitle: exTitle ? { text: exTitle.textContent.trim(), color: cs(exTitle, 'color'), font: cs(exTitle, 'fontSize') } : null,
      encourage: enc ? { text: enc.innerText.replace(/\s+/g, ' ').trim(), bg: cs(enc, 'backgroundColor'), color: cs(enc, 'color'), borderLeft: cs(enc, 'borderLeftColor'), borderLeftW: cs(enc, 'borderLeftWidth') } : null,
      allResultText: document.querySelector('.result-section')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 320),
      resultH: +document.querySelector('.result-section')?.getBoundingClientRect().height.toFixed(1)
    }
  }, { rectExpr })

  SAVE()
  R.pageErrorsMid = errs.slice()
  // ===== COLLECTION K03 (+ K01/K04 regression) =====
  await seed(page, { coins: 260, collectionOwned: ['his-001'], fragments: 0, exclusive: {} })
  await open(page, '#/packageQuiz/collection/collection'); await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell')), null, { timeout: 30000, polling: 100 }); await sleep(500)
  await S('collection')
  R.k03 = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const cells = [...document.querySelectorAll('.collection-cell')].slice(0, 12).map((c) => { const n = c.querySelector('.collection-name'); const r = c.querySelector('.collection-rarity'); return { cls: c.className, locked: c.classList.contains('is-locked'), rect: rect(c), name: n ? { text: n.textContent.trim(), font: cs(n, 'fontSize'), lh: cs(n, 'lineHeight'), h: +n.getBoundingClientRect().height.toFixed(1), color: cs(n, 'color'), sw: n.scrollWidth, cw: n.clientWidth, clamp: cs(n, '-webkit-line-clamp'), ls: cs(n, 'letterSpacing') } : null, rarity: r ? { text: r.textContent.trim(), font: cs(r, 'fontSize'), lh: cs(r, 'lineHeight'), h: +r.getBoundingClientRect().height.toFixed(1), color: cs(r, 'color') } : null, imgs: c.querySelectorAll('img, uni-image, image').length } })
    return { doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, headH: +document.querySelector('.collection-head')?.getBoundingClientRect().height.toFixed(1), firstCell: rect(document.querySelector('.collection-cell')), cells, rowGap: cells.length > 5 ? +(cells[5].rect.y - cells[0].rect.y).toFixed(1) : null }
  }, { rectExpr })

  // ===== ACHIEVEMENTS A01 A03 =====
  await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12, totalAnswered: 128, totalCorrect: 96 })
  await open(page, '#/packageQuiz/achievements/achievements'); await page.waitForFunction(() => Boolean(document.querySelector('.weekly-entry') || document.querySelector('.panel') || document.querySelector('.achievement-overlay')), null, { timeout: 30000, polling: 100 }); await sleep(700)
  await S('ach-initial')
  R.a03 = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const ov = document.querySelector('.achievement-overlay'); if (!ov) return { overlay: false, pageText: document.querySelector('#app')?.innerText.slice(0, 200) }
    const tr = (ov.querySelector('.unlock-title, .summary-title, .achievement-summary-title')?.textContent || '').trim()
    const items = [...ov.querySelectorAll('.summary-item')].map((e) => ({ text: e.innerText.replace(/\s+/g, ' ').trim().slice(0, 30), rect: rect(e) }))
    const btns = [...ov.querySelectorAll('.unlock-action, .unlock-btn, .summary-btn, button, uni-button, .achievement-btn')].filter((b) => b.getBoundingClientRect().height > 0).map((b) => ({ text: b.innerText.replace(/\s+/g, ' ').trim(), cls: b.className, h: +b.getBoundingClientRect().height.toFixed(1), rect: rect(b) }))
    const close = ov.querySelector('.unlock-close')
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const store = pinia._s.get('game')
    return { overlay: true, text: ov.innerText.replace(/\s+/g, ' ').trim().slice(0, 320), title: tr, items, listCount: items.length, btns, close: close ? rect(close) : null, storeAch: (store.achievements || []).length, summaryMode: Boolean(ov.querySelector('.summary-list')) }
  }, { rectExpr })
  // click 全部收下 or 继续探索
  R.a03click = await page.evaluate(() => { const ov = document.querySelector('.achievement-overlay'); if (!ov) return null; const all = [...ov.querySelectorAll('*')].find((e) => /全部收下/.test(e.textContent || '') && e.children.length <= 2); const one = [...ov.querySelectorAll('*')].find((e) => /继续探索/.test(e.textContent || '') && e.children.length <= 2); const t = all || one; if (!t) return null; const txt = t.textContent.trim(); t.click(); return { clicked: txt } })
  await sleep(700)
  R.a03after = await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const store = pinia._s.get('game'); return { overlay: Boolean(document.querySelector('.achievement-overlay')), storeAch: (store.achievements || []).length, hash: location.hash } })
  await S('ach-main')
  R.a01 = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const prim = [...document.querySelectorAll('.primary-chip, .filter-primary')].map((e) => ({ text: e.innerText.replace(/\s+/g, ' ').trim(), cls: e.className, rect: rect(e), font: cs(e, 'fontSize') }))
    const rail = document.querySelector('.rail-inner'); const wrap = document.querySelector('.series-rail-wrap'); const fade = document.querySelector('.rail-fade'); const railEl = document.querySelector('.series-rail')
    const chips = [...document.querySelectorAll('.filter-chip, .category-chip, .series-rail .chip')].map((e) => ({ text: e.textContent.trim(), h: +e.getBoundingClientRect().height.toFixed(1) }))
    const allChips = [...document.querySelectorAll('.rail-inner > *')].map((e) => ({ text: e.innerText.replace(/\s+/g, ' ').trim().slice(0, 12), h: +e.getBoundingClientRect().height.toFixed(1) }))
    return {
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, primaries: prim,
      rail: rail ? { sw: rail.scrollWidth, cw: rail.clientWidth, rect: rect(rail) } : null, wrap: rect(wrap), fade: fade ? { rect: rect(fade), display: cs(fade, 'display'), opacity: cs(fade, 'opacity') } : null,
      chipCount: allChips.length, allChips: allChips.slice(0, 8), seriesCards: document.querySelectorAll('.series-card').length, cards: document.querySelectorAll('.achievement-card, .tile, .series-card').length, railText: document.querySelector('.series-rail-wrap')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 60)
    }
  }, { rectExpr })
  SAVE()
  // click recent chip & unlocked chip
  R.a01recent = await page.evaluate(() => { const c = document.querySelector('.primary-chip[data-series="recent"], .filter-primary[data-series="recent"]'); if (!c) return null; c.click(); return c.innerText.trim() }); await sleep(600)
  R.a01recentAfter = await page.evaluate(() => ({ active: document.querySelector('.primary-chip.active, .filter-primary.active')?.innerText.trim(), seriesCards: document.querySelectorAll('.series-card').length, cards: document.querySelectorAll('.achievement-card, .tile, .series-card').length }))
  await S('ach-recent')
  R.a01unlocked = await page.evaluate(() => { const c = document.querySelector('.primary-chip[data-series="unlocked"], .filter-primary[data-series="unlocked"]'); if (!c) return null; c.click(); return c.innerText.trim() }); await sleep(600)
  R.a01unlockedAfter = await page.evaluate(() => ({ active: document.querySelector('.primary-chip.active, .filter-primary.active')?.innerText.trim(), seriesCards: document.querySelectorAll('.series-card').length, cards: document.querySelectorAll('.achievement-card, .tile, .series-card').length, text: document.querySelector('.rail-inner')?.innerText.slice(0, 80) || null }))
  SAVE()
  R.pageErrors = errs
  await ctx.close()
}
SAVE()
console.log('PROBE OK', Object.keys(out))
for (const [k, v] of Object.entries(out)) console.log(k, 'pageErrors', v.pageErrors?.length, 'keys', Object.keys(v).join(','))
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(0)
