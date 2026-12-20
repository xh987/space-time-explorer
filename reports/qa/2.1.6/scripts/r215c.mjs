/** 2.1.6 正式版闸门：17 条剩余 UI 项 + QA beta.14 三条 独立实测（430/375 DPR2） */
import fs from 'node:fs'
import path from 'node:path'
import { DATA, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, shot, saveRound, sleep, waitFor } from './lib.mjs'

const round = createRound('r215c')
const chk = async (id, name, fn) => { await round.check(id, name, fn); const c = round.checks[round.checks.length - 1]; console.log(c.passed ? 'PASS' : 'FAIL', c.id, 'a=' + c.assertions.length, c.passed ? '' : JSON.stringify(c.failures.slice(0, 5))); return c }
const BASE = `http://127.0.0.1:${process.env.QA_PORT || 8977}`
const log = (...a) => console.error('[r215c]', ...a)
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
const parseRgb = (s) => { const m = String(s || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 } }
const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
const contrast = (a, b) => { const l1 = lum(parseRgb(a)), l2 = lum(parseRgb(b)); if (!l1 || !l2) return null; const hi = Math.max(l1, l2), lo = Math.min(l1, l2); return +((hi + 0.05) / (lo + 0.05)).toFixed(2) }
const rectExpr = `(el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) } }`

await ensureServer()
const browser = await launchBrowser()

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
    else user.companionOutfits = { ...(user.companionOutfits || {}), owned: [], layers: {}, legacyItemRefunds: {} }
    user.companionCollection = { owned: c.collectionOwned || [], fragments: c.fragments ?? 0, exclusive: c.exclusive || {}, weekly: user.companionCollection?.weekly || {} }
    const mood = user.companionMood || {}; user.companionMood = { ...mood, date: today, value: c.mood ?? 60, feeds: c.feeds ?? 0 }
    const exp = user.companionExpedition || {}; user.companionExpedition = { ...exp, date: today, freeUsed: 0, paidUsed: 0 }
    user.companionExp = c.companionExp ?? 0; user.companionLevel = c.companionLevel ?? 1
    if (c.streakDays !== undefined) user.streakDays = c.streakDays
    if (c.maxCombo !== undefined) user.maxCombo = c.maxCombo
    if (game.saveToStorage) game.saveToStorage(); if (user.saveToStorage) user.saveToStorage()
  }, { c: cfg, today })
  await sleep(250)
}
async function open(page, hash) { await page.goto(`${BASE}/?t=${Date.now()}${hash}`, { waitUntil: 'commit', timeout: 30000 }) }
async function pauseHero(page) { await sleep(800); await page.evaluate(() => { const dbg = window.__xingya3d; if (!dbg || !dbg.instances) return 0; for (const s of dbg.instances) if (s && !s.renderOnDemand && s.frame) { cancelAnimationFrame(s.frame); s.frame = 0 } }).catch(() => 0) }
const FONT_SCAN = `() => {
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.children.length > 0) continue;
    const txt = (el.textContent || '').trim(); if (!txt) continue;
    const tag = el.tagName; if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') continue;
    const c = getComputedStyle(el); if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) === 0) continue;
    const r = el.getBoundingClientRect(); if (r.width <= 0 || r.height <= 0) continue;
    const fs = parseFloat(c.fontSize); if (fs < 11) out.push({ font: c.fontSize, cls: String(el.className || ''), text: txt.slice(0, 30) });
  }
  return out;
}`

for (const vp of [{ width: 430, height: 932, dpr: 2, tag: '430' }, { width: 375, height: 812, dpr: 2, tag: '375' }]) {
  const tag = vp.tag
  log('viewport', tag)
  const ctx = await newContext(browser, { width: vp.width, height: vp.height, dpr: vp.dpr })
  let page = await ctx.newPage()
  const freshPage = async () => { try { await page.close() } catch (e) {} page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round) }
  await instrumentContexts(page); round.attachListeners(page, round)
  const S = (n) => shot(page, `c215-${tag}-${n}.png`)

  // ===== HOME: H01 H02 H03 H04 QA-B14-03 =====
  await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12, totalAnswered: 16, totalCorrect: 12, lastStudyDate: todayStr() })
  await open(page, '#/')
  await page.waitForFunction(() => Boolean(document.querySelector('.home') && document.querySelector('.four-card') && document.querySelector('.task-group') && document.querySelector('.collect-entry')), null, { timeout: 30000, polling: 100 })
  await sleep(450); await S('home')
  const home = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const ent = (sel) => { const el = document.querySelector(sel); if (!el) return null; const t = el.querySelector('.collect-entry-title'); const d = el.querySelector('.collect-entry-desc'); const a = el.querySelector('.collect-entry-arrow'); return { rect: rect(el), bg: cs(el, 'backgroundColor'), title: t ? [t.textContent.trim(), cs(t, 'color'), cs(t, 'fontSize')] : null, desc: d ? [d.textContent.trim(), cs(d, 'color'), cs(d, 'fontSize')] : null, arrow: a ? [a.textContent.trim(), cs(a, 'color'), cs(a, 'fontSize'), rect(a)?.w] : null } }
    const four = [...document.querySelectorAll('.four-item')].map((el) => { const s = el.querySelector('.four-status'); const full = el.querySelector('.four-status-full'); const short = el.querySelector('.four-status-short'); return { name: el.querySelector('.four-name')?.textContent.trim(), nameFont: cs(el.querySelector('.four-name'), 'fontSize'), statusFont: cs(s, 'fontSize'), statusColor: cs(s, 'color'), status: s?.innerText.replace(/\s+/g, ' ').trim(), statusH: +(s?.getBoundingClientRect().height || 0).toFixed(1), statusSW: s?.scrollWidth, statusCW: s?.clientWidth, opacity: cs(el, 'opacity'), full: full ? { text: full.textContent.trim(), display: cs(full, 'display') } : null, short: short ? { text: short.textContent.trim(), display: cs(short, 'display') } : null } })
    const lockCards = [...document.querySelectorAll('.grid-item.locked')].map((el) => { const t = el.querySelector('.grid-lock-text'); const h = el.querySelector('.grid-lock-hint'); const ic = el.querySelector('.grid-lock-icon'); const ti = el.querySelector('.grid-title'); return { cls: el.className, text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 60), title: ti ? { text: ti.textContent.trim(), color: cs(ti, 'color'), font: cs(ti, 'fontSize'), rect: rect(ti) } : null, lockText: t ? { text: t.textContent.trim(), color: cs(t, 'color'), font: cs(t, 'fontSize'), lh: cs(t, 'lineHeight'), h: +t.getBoundingClientRect().height.toFixed(1) } : null, hint: h ? { rect: rect(h), sw: h.scrollWidth, cw: h.clientWidth } : null, icon: ic ? { w: +ic.getBoundingClientRect().width.toFixed(1), h: +ic.getBoundingClientRect().height.toFixed(1) } : null } })
    return {
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
      taskTop: +(document.querySelector('.task-group').getBoundingClientRect().top + window.scrollY).toFixed(1),
      taskVisible: rect(document.querySelector('.task-group')).y < window.innerHeight,
      collectTitleFont: cs(document.querySelector('.collect-entry-title'), 'fontSize'), collectDescFont: cs(document.querySelector('.collect-entry-desc'), 'fontSize'),
      partner: ent('.collect-entry-partner'), atlas: ent('.collect-entry-atlas'),
      oldEntries: document.querySelectorAll('.companion-entry, .atlas-entry').length,
      fourCardBg: cs(document.querySelector('.four-card'), 'backgroundColor'), fourCardCls: document.querySelector('.four-card')?.className, four,
      lockOverlayCount: document.querySelectorAll('.lock-overlay').length, lockCards,
      allColors: [...document.querySelectorAll('.home *')].slice(0, 200).map((e) => cs(e, 'color') + '|' + cs(e, 'backgroundColor')).filter((x) => /122, 75, 0|154, 107, 18/.test(x))
    }
  }, { rectExpr })
  home.allForced = await page.evaluate(() => { const card = document.querySelector('.four-card'); if (!card) return null; const had = card.classList.contains('all'); card.classList.add('all'); const ops = [...document.querySelectorAll('.four-item')].map((el) => getComputedStyle(el).opacity); if (!had) card.classList.remove('all'); return ops })

  await chk(`X215-R1-H01-H02-${tag}`, 'H01/H02 首页：双入口横排首屏、任务区位置与字号对比度、全完成不降透明', (assert, item) => {
    item.detail = { doc: home.doc, taskTop: home.taskTop, taskVisible: home.taskVisible, collectTitleFont: home.collectTitleFont, collectDescFont: home.collectDescFont, entries: [home.partner, home.atlas], oldEntries: home.oldEntries, four: home.four, fourCardBg: home.fourCardBg, allForced: home.allForced }
    assert(home.oldEntries === 0, '旧 .companion-entry/.atlas-entry 计数 0', home.oldEntries)
    assert(home.partner && home.atlas, '收藏区双入口（学习伙伴/知识图鉴）存在')
    assert(home.partner.rect && home.atlas.rect && Math.abs(home.partner.rect.y - home.atlas.rect.y) < 1.5 && home.partner.rect.w > 100 && home.atlas.rect.w > 100, '两入口横排同一行', [home.partner.rect, home.atlas.rect])
    assert(home.partner.rect.bottom <= vp.height && home.atlas.rect.bottom <= vp.height, '两入口均在首屏内', { bottom: [home.partner.rect.bottom, home.atlas.rect.bottom], vh: vp.height })
    assert(/学习伙伴/.test(home.partner.title[0]) && /装扮/.test(home.partner.desc[0]) && /知识图鉴/.test(home.atlas.title[0]) && /已收录 \d+\/299/.test(home.atlas.desc[0]), '入口文案正确', [home.partner.title[0], home.partner.desc[0], home.atlas.title[0], home.atlas.desc[0]])
    assert(home.collectTitleFont === '16px' && home.collectDescFont === '12px', '入口标题 16px / 说明 12px', [home.collectTitleFont, home.collectDescFont])
    assert(home.taskVisible && home.taskTop < vp.height, `每日任务区在首屏（top=${home.taskTop}）`, { top: home.taskTop, vh: vp.height })
    assert(home.doc.sw === home.doc.inner, '首页无横向溢出', home.doc)
    assert(home.four.length === 4 && home.four.every((f) => f.nameFont === '12px'), '每日任务 4 项，名称 12px', home.four.map((f) => [f.name, f.nameFont]))
    assert(home.four.every((f) => f.statusFont === '11px'), '任务状态 11px', home.four.map((f) => f.statusFont))
    assert(home.four.every((f) => f.opacity === '1') && home.allForced && home.allForced.every((o) => o === '1'), '任务卡 opacity=1（含强制 all 态）', { ops: home.four.map((f) => f.opacity), allForced: home.allForced })
    const cDefault = contrast(home.four[0].statusColor, home.fourCardBg)
    assert(cDefault !== null && cDefault >= 4.5, `状态文字对比度 ≥4.5（${cDefault}）`, { fg: home.four[0].statusColor, bg: home.fourCardBg })
  })

  await chk(`X215-R1-H03-${tag}`, 'H03 首页收藏入口配色：伙伴淡蓝/图鉴淡金、标题/描述/箭头色与字号、旧色消失', (assert, item) => {
    item.detail = { partner: home.partner, atlas: home.atlas, oldColors: home.allColors }
    assert(home.partner.bg === 'rgb(238, 240, 255)', `伙伴入口底 rgb(238,240,255)（${home.partner.bg}）`, home.partner.bg)
    assert(home.atlas.bg === 'rgb(255, 247, 230)', `图鉴入口底 rgb(255,247,230)（${home.atlas.bg}）`, home.atlas.bg)
    for (const [name, e] of [['伙伴', home.partner], ['图鉴', home.atlas]]) {
      assert(e.title[1] === 'rgb(47, 50, 56)' && e.title[2] === '16px', `${name}标题 rgb(47,50,56) 16px`, e.title)
      assert(e.desc[1] === 'rgb(97, 104, 117)' && e.desc[2] === '12px', `${name}描述 rgb(97,104,117) 12px`, e.desc)
      assert(e.arrow[1] === 'rgb(138, 144, 156)' && e.arrow[2] === '16px', `${name}箭头 › rgb(138,144,156) 16px`, e.arrow)
      const ct = contrast(e.title[1], e.bg); const cd = contrast(e.desc[1], e.bg)
      assert(ct >= 7 && cd >= 4.5, `${name}标题/描述对比度达标（${ct}/${cd}）`, { ct, cd })
    }
    assert(home.allColors.length === 0, '旧色 #7A4B00/#9A6B12 在首页首屏消失', home.allColors)
  })

  await chk(`X215-R1-H04-${tag}`, 'H04 首页锁定卡：无白遮罩、原标题与单行解锁原因、颜色/字号/图标、不重叠', (assert, item) => {
    item.detail = { lockOverlayCount: home.lockOverlayCount, lockCards: home.lockCards }
    assert(home.lockOverlayCount === 0, '.lock-overlay 数量 0', home.lockOverlayCount)
    assert(home.lockCards.length === 2, '两张锁定卡（历史时间轴/地理探索图谱）', home.lockCards.length)
    for (const c of home.lockCards) {
      assert(c.title && c.title.color === 'rgb(107, 114, 128)', `锁定卡标题 rgb(107,114,128)（${c.title?.text}）`, c.title)
      assert(c.lockText && c.lockText.text === '答对18道题解锁', `解锁提示文案（${c.lockText?.text}）`, c.lockText)
      assert(c.lockText.color === 'rgb(107, 114, 128)' && c.lockText.font === '12px' && c.lockText.lh === '16px' && c.lockText.h === 16, '提示 12px/16px 高 16 rgb(107,114,128)', c.lockText)
      assert(c.hint && c.hint.sw <= c.hint.cw, '提示横向不溢出', c.hint)
      assert(c.icon && c.icon.w === 14 && c.icon.h === 14, '锁图标 14×14', c.icon)
      assert(c.title.rect.bottom <= c.hint.rect.y + 0.5, '标题与解锁提示不重叠', { title: c.title.rect, hint: c.hint.rect })
    }
  })

  await chk(`X215-R1-QAB14-03-${tag}`, 'QA-B14-03：每日任务「闯关」状态单行（375 显示短句差60关）', (assert, item) => {
    item.detail = { four: home.four.map((f) => ({ name: f.name, status: f.status, h: f.statusH, full: f.full, short: f.short, sw: f.statusSW, cw: f.statusCW })) }
    assert(home.four.every((f) => f.statusH >= 14 && f.statusH <= 16.5), '四项状态均单行（高≈15px）', home.four.map((f) => [f.name, f.statusH]))
    assert(home.four.every((f) => f.statusSW <= f.statusCW), '状态文本不横向溢出', home.four.map((f) => [f.name, f.statusSW, f.statusCW]))
    const gk = home.four.find((f) => f.name === '闯关')
    const expGk = vp.width <= 400 ? '0/60 · 差60关' : '0/60 · 还差60关'
    assert(gk && gk.status === expGk, `闯关 0/60 状态文案单行（${gk?.status}）`, gk)
    if (vp.width <= 400) {
      assert(home.four.every((f) => f.full.display === 'none' && f.short.display === 'inline'), '≤400 隐藏 full 显示 short', home.four.map((f) => [f.full.display, f.short.display]))
    } else {
      assert(gk && gk.full.display === 'inline' && gk.full.text === '0/60 · 还差60关', '430 使用完整文案 0/60 · 还差60关', gk?.full)
    }
  })
  // ===== COMPANION: C03 + QA-B14-02 (+ 字号扫描) =====
  await freshPage()
  await seed(page, { coins: 0, mood: 60, feeds: 0, lastStudyDate: null, level: 3, exp: 180 })
  await open(page, '#/packageQuiz/companion/companion')
  await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw') && document.querySelector('.companion-vital')), null, { timeout: 30000, polling: 100 })
  await pauseHero(page); await sleep(300)
  await page.evaluate(() => { document.querySelector('.ssp')?.scrollIntoView({ block: 'start' }) }); await sleep(450); await S('companion-vital')
  const comp = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const v = document.querySelector('.companion-vital')
    const rows = [...document.querySelectorAll('.companion-vital-row')].map((r) => { const bar = r.querySelector('.companion-vital-bar'); const fill = r.querySelector('.companion-vital-fill'); return { text: r.innerText.replace(/\s+/g, ' ').trim(), label: r.querySelector('.companion-vital-label')?.textContent.trim(), val: r.querySelector('.companion-vital-val')?.textContent.trim(), rowH: +r.getBoundingClientRect().height.toFixed(1), barH: bar ? +bar.getBoundingClientRect().height.toFixed(1) : null, barW: bar ? +bar.getBoundingClientRect().width.toFixed(1) : null, fillH: fill ? +fill.getBoundingClientRect().height.toFixed(1) : null, fillW: fill ? +fill.getBoundingClientRect().width.toFixed(1) : null, fillBg: cs(fill, 'backgroundColor'), fillCls: fill?.className || '' } })
    const scan = (sel) => { const els = [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().height > 0); return { n: els.length, fonts: [...new Set(els.map((e) => cs(e, 'fontSize')))], swOver: els.filter((e) => e.scrollWidth > e.clientWidth + 0.5).length, maxH: +Math.max(0, ...els.map((e) => e.getBoundingClientRect().height)).toFixed(1) } }
    return {
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
      vitalCount: document.querySelectorAll('.companion-vital').length,
      vitalH: +(v?.getBoundingClientRect().height || 0).toFixed(1),
      headText: document.querySelector('.companion-vital-head')?.innerText.replace(/\s+/g, ' ').trim(),
      lv: (() => { const e = document.querySelector('.companion-vital-lv'); return e ? { text: e.textContent.trim(), font: cs(e, 'fontSize') } : null })(),
      exp: (() => { const e = document.querySelector('.companion-vital-exp'); return e ? { text: e.textContent.trim(), font: cs(e, 'fontSize') } : null })(),
      rows, bars: document.querySelectorAll('.companion-vital-bar').length,
      ssp: { state: scan('.ssp-piece-state'), reward: scan('.ssp-reward'), piece: scan('.ssp-piece'), card: scan('.ssp-card') },
      docOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth
    }
  }, { rectExpr })
  comp.badFonts = await page.evaluate(new Function(`return (${FONT_SCAN})()`))

  await chk(`X215-R1-C03-${tag}`, 'C03 伙伴状态卡：单卡高 93、Lv/经验文案、两条 6px 进度条与品牌紫/心情珊瑚色', (assert, item) => {
    item.detail = { vitalCount: comp.vitalCount, vitalH: comp.vitalH, headText: comp.headText, lv: comp.lv, exp: comp.exp, rows: comp.rows, bars: comp.bars }
    assert(comp.vitalCount === 1 && comp.vitalH === 93, `单张 .companion-vital 高 93（实测 ${comp.vitalH}）`, comp.vitalH)
    assert(comp.lv && comp.lv.text === 'Lv.1 初识' && comp.exp && comp.exp.text === '经验 0/40 · 还差 40', '卡头 Lv.1 初识 + 经验 0/40 · 还差 40', { lv: comp.lv, exp: comp.exp })
    assert(comp.rows.length === 2 && comp.rows[0].label === '升级' && comp.rows[1].label === '心情', '两条进度行（升级/心情）', comp.rows.map((r) => r.label))
    assert(comp.bars === 2 && comp.rows.every((r) => r.barH === 6 && r.fillH === 6), '两条进度条与填充高均 6px', comp.rows.map((r) => [r.barH, r.fillH]))
    assert(comp.rows[0].val === '0%' && comp.rows[1].val === '60/100', '行值 升级 0% / 心情 60/100', comp.rows.map((r) => r.val))
    assert(/companion-vital-fill/.test(comp.rows[0].fillCls) && comp.rows[0].fillBg === 'rgb(90, 103, 216)', `升级条品牌紫 rgb(90,103,216)（${comp.rows[0].fillBg}）`, comp.rows[0])
    assert(/companion-vital-fill/.test(comp.rows[1].fillCls) && comp.rows[1].fillBg === 'rgb(233, 112, 95)', `心情条 rgb(233,112,95)（${comp.rows[1].fillBg}）`, comp.rows[1])
    const moodRatio = comp.rows[1].barW ? comp.rows[1].fillW / comp.rows[1].barW : 0
    assert(moodRatio >= 0.54 && moodRatio <= 0.66, `心情填充比例≈60%（${moodRatio.toFixed(2)}）`, comp.rows[1])
    assert(comp.rows[0].fillW <= 0.6, `升级填充 0%（宽 ${comp.rows[0].fillW}）`, comp.rows[0])
  })

  await chk(`X215-R1-QAB14-02-${tag}`, 'QA-B14-02：伙伴页「五学科外观套装」小字 ≥11px（375 两处修复）且无溢出', (assert, item) => {
    item.detail = { ssp: comp.ssp, docOverflow: comp.docOverflow, badFonts: comp.badFonts.slice(0, 20), badFontCount: comp.badFonts.length }
    assert(comp.ssp.state.n > 0 && comp.ssp.state.fonts.every((f) => parseFloat(f) >= 11), `.ssp-piece-state 可见文本 ≥11px（${comp.ssp.state.fonts.join(',')}，n=${comp.ssp.state.n}）`, comp.ssp.state)
    assert(comp.ssp.reward.n > 0 && comp.ssp.reward.fonts.every((f) => parseFloat(f) >= 11), `.ssp-reward 可见文本 ≥11px（${comp.ssp.reward.fonts.join(',')}，n=${comp.ssp.reward.n}）`, comp.ssp.reward)
    assert(comp.ssp.state.swOver === 0 && comp.ssp.reward.swOver === 0 && comp.ssp.piece.swOver === 0, 'SSP 面板无横向文字溢出', { state: comp.ssp.state.swOver, reward: comp.ssp.reward.swOver, piece: comp.ssp.piece.swOver })
    assert(comp.docOverflow <= 0, '伙伴页无横向溢出', comp.docOverflow)
    const bad = comp.badFonts.filter((x) => !(x.font === '10px' && /story-figure-credit/.test(x.cls)))
    assert(bad.length === 0, `伙伴页整页无 <11px 可见文字（剩余 ${bad.length}）`, bad.slice(0, 12))
    if (vp.width === 375) {
      assert(comp.ssp.state.fonts.every((f) => parseFloat(f) <= 11.5) && comp.ssp.reward.fonts.every((f) => parseFloat(f) <= 11.5), '375 两处小字实测 11px', { state: comp.ssp.state.fonts, reward: comp.ssp.reward.fonts })
    }
  })
  // ===== WARDROBE: W06 overview + W04 expanded =====
  await freshPage()
  // 注意：此处种子把累计作答/学习天数归零，避免首页 onShow 的成就补算在固定 sleep 内异步发放 10 件成就饰品（ach-first-answers / ach-study-seven-days），导致 owned 计数竞态
  await seed(page, { coins: 500, mood: 60, feeds: 0, lastStudyDate: todayStr(), level: 3, exp: 180, totalAnswered: 0, totalCorrect: 0, studyDays: 0, streakDays: 0, maxCombo: 0, outfits: { owned: ['hat-paper-boat'], layers: { headwear: 'hat-paper-boat' } } })
  await open(page, '#/packageQuiz/companion/companion')
  await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw') && document.querySelector('.pw-cat')), null, { timeout: 30000, polling: 100 })
  await pauseHero(page); await sleep(300)
  await page.evaluate(() => { document.querySelector('.pw')?.scrollIntoView() }); await sleep(350); await S('wardrobe-overview')
  const overview = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const rows = [...document.querySelectorAll('.pw-cat')].map((e) => { const st = e.querySelector('.pw-cat-status-text'); const dot = e.querySelector('.pw-cat-status-dot'); const cur = e.querySelector('.pw-cat-current'); const side = e.querySelector('.pw-cat-side'); return { key: e.getAttribute('data-category'), h: +e.getBoundingClientRect().height.toFixed(1), name: e.querySelector('.pw-cat-name')?.textContent.trim(), count: e.querySelector('.pw-cat-count')?.textContent.trim(), current: cur ? { text: cur.textContent.trim(), font: cs(cur, 'fontSize') } : null, status: st ? { text: st.textContent.trim(), font: cs(st, 'fontSize'), h: +st.getBoundingClientRect().height.toFixed(1) } : null, dot: dot ? { w: +dot.getBoundingClientRect().width.toFixed(1), h: +dot.getBoundingClientRect().height.toFixed(1), bg: cs(dot, 'backgroundColor') } : null, sideOverflow: side ? side.scrollWidth - side.clientWidth : null } })
    return { doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, meta: document.querySelector('.pw-overview-meta')?.innerText.replace(/\s+/g, ' ').trim(), count: rows.length, rows, missingCount: document.querySelectorAll('.pw-cat-missing').length, hintCount: document.querySelectorAll('.pw-cat-hint').length }
  }, { rectExpr })

  await chk(`X215-R1-W06-${tag}`, 'W06 衣橱分类总览：14 行高 72、当前件/状态点色/字号、旧缺失/提示节点为 0', (assert, item) => {
    item.detail = overview
    assert(overview.doc.sw === overview.doc.inner, '总览无横向溢出', overview.doc)
    assert(overview.count === 14, `14 个分类行（实测 ${overview.count}）`, overview.count)
    assert(overview.rows.every((r) => Math.abs(r.h - 72) <= 0.6), '分类行高均 72px', overview.rows.map((r) => [r.key, r.h]))
    assert(overview.rows.every((r) => r.name && r.count && r.status && r.status.text), '每行含名称/计数/状态', overview.rows.filter((r) => !r.status?.text).map((r) => r.key))
    assert(overview.rows.every((r) => r.status.font === '12px' && Math.abs(r.status.h - 16.2) <= 0.6), '状态文字 12px 高≈16.2', overview.rows.map((r) => [r.key, r.status?.font, r.status?.h]))
    assert(overview.rows.every((r) => r.dot && r.dot.w === 8 && r.dot.h === 8), '状态点 8×8', overview.rows.map((r) => [r.key, r.dot?.w, r.dot?.h]))
    assert(overview.rows.every((r) => r.sideOverflow === 0), '侧栏无溢出', overview.rows.map((r) => [r.key, r.sideOverflow]))
    const dotOf = (t) => /审核|待定/.test(t) ? 'rgb(217, 119, 6)' : /可购/.test(t) ? 'rgb(192, 138, 62)' : /成就/.test(t) ? 'rgb(154, 160, 166)' : /套装/.test(t) ? 'rgb(90, 103, 216)' : null
    assert(overview.rows.every((r) => dotOf(r.status.text) === r.dot.bg), '状态点色与语义匹配（审核/待定橙、可购金、成就灰、套装紫）', overview.rows.map((r) => [r.key, r.status.text, r.dot.bg]))
    const by = Object.fromEntries(overview.rows.map((r) => [r.key, r]))
    assert(by.headwear && by.headwear.name === '头饰' && by.headwear.count === '1/34' && by.headwear.current.text === '当前 · 小纸船航海帽' && by.headwear.status.text === '审核中 1' && by.headwear.dot.bg === 'rgb(217, 119, 6)', '头饰：1/34 · 当前·小纸船航海帽 · 审核中 1（橙点）', by.headwear)
    assert(by.glasses && by.glasses.count === '0/15' && by.glasses.status.text === '可购 10' && by.glasses.dot.bg === 'rgb(192, 138, 62)', '眼镜：0/15 · 可购 10（金点）', by.glasses)
    assert(by.ear && by.ear.count === '0/8' && by.ear.status.text === '成就 8' && by.ear.dot.bg === 'rgb(154, 160, 166)', '耳饰：0/8 · 成就 8（灰点）', by.ear)
    assert(by.badge && by.badge.status.text === '待定 1' && by.badge.dot.bg === 'rgb(217, 119, 6)', '徽章：待定 1（橙点）', by.badge)
    assert(by.bg && by.bg.status.text === '套装 5' && by.bg.dot.bg === 'rgb(90, 103, 216)', '背景：套装 5（紫点）', by.bg)
    assert(overview.missingCount === 0 && overview.hintCount === 0, '旧 .pw-cat-missing/.pw-cat-hint 数量为 0', { missing: overview.missingCount, hint: overview.hintCount })
    assert(/上架 205 件/.test(overview.meta || ''), `总览 meta 显示上架 205 件（${overview.meta}）`, overview.meta)
  })

  // 展开头饰（首个分类）
  await page.evaluate(() => { document.querySelectorAll('.pw-cat')[0]?.click() })
  await page.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll') && document.querySelector('.pw-grid')), null, { timeout: 8000, polling: 60 })
  await sleep(350)
  for (let i = 0; i < 8; i += 1) { const more = await page.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(230) }
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.pw-grid')?.getBoundingClientRect().top + window.scrollY - 100)); await sleep(350); await S('wardrobe-headwear')
  const w04before = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const sum = document.querySelector('.pw-summary'); const sumName = document.querySelector('.pw-summary-name'); const sumSub = document.querySelector('.pw-summary-sub')
    const chips = [...document.querySelectorAll('.pw-status-chip')].map((e) => ({ text: e.textContent.trim(), cls: e.className, title: e.getAttribute('title') || '', rect: rect(e), font: cs(e, 'fontSize') }))
    const filters = [...document.querySelectorAll('.pw-filter-btn')].map((e) => ({ text: e.innerText.replace(/\s+/g, ' ').trim(), h: +e.getBoundingClientRect().height.toFixed(1) }))
    const cards = [...document.querySelectorAll('.pw-card')]
    return {
      summary: sum ? { text: sum.innerText.replace(/\s+/g, ' ').trim(), name: sumName ? { text: sumName.textContent.trim(), font: cs(sumName, 'fontSize') } : null, sub: sumSub ? { text: sumSub.textContent.trim(), font: cs(sumSub, 'fontSize'), lh: cs(sumSub, 'lineHeight'), h: +sumSub.getBoundingClientRect().height.toFixed(1), over: sumSub.scrollWidth - sumSub.clientWidth } : null } : null,
      statusRow: rect(document.querySelector('.pw-status-row')), chips, filters, cardsCount: cards.length
    }
  }, { rectExpr })
  await page.evaluate(() => { const chips = [...document.querySelectorAll('.pw-status-chip')]; const rev = chips.find((c) => /审核/.test(c.textContent)); rev?.click() })
  await sleep(450); await S('wardrobe-review')
  const w04after = await page.evaluate(() => ({ active: [...document.querySelectorAll('.pw-status-chip.is-active')].map((e) => e.textContent.trim()), cards: [...document.querySelectorAll('.pw-card')].map((c) => ({ id: c.getAttribute('data-item-id'), state: c.getAttribute('data-state') })) }))
  const restored = await page.evaluate(() => { const active = document.querySelector('.pw-status-chip.is-active'); if (active) active.click(); return Boolean(active) })
  await sleep(350)
  const loadMoreAll = async () => { for (let i = 0; i < 10; i += 1) { const more = await page.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(190) } }
  await loadMoreAll()
  let restoredCount = await page.evaluate(() => document.querySelectorAll('.pw-card').length)
  if (restoredCount !== 34) { await page.evaluate(() => { document.querySelector('.pw-filter-btn[data-filter="all"]')?.click() }); await sleep(350); await loadMoreAll(); restoredCount = await page.evaluate(() => document.querySelectorAll('.pw-card').length) }
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.pw-grid')?.getBoundingClientRect().top + window.scrollY - 100)); await sleep(250)

  await chk(`X215-R1-W04-${tag}`, 'W04 衣橱分类展开：摘要单行、状态 chip 4 枚与提示、筛选/状态行高度、点审核仅余 1 件', (assert, item) => {
    item.detail = { before: w04before, after: w04after, restored, restoredCount }
    const s = w04before.summary
    assert(s && s.name.text === '头饰', '摘要名称“头饰”', s?.name)
    assert(s && /已得 1\/34 · 13 件可购/.test(s.sub.text) && s.sub.font === '12px' && s.sub.lh === '16.2px' && Math.abs(s.sub.h - 16.2) <= 0.5 && s.sub.over <= 0, '摘要副行 12px/16.2 单行高 16.2 不溢出', s?.sub)
    assert(w04before.statusRow && Math.abs(w04before.statusRow.h - 37) <= 1, `状态行高 37（实测 ${w04before.statusRow?.h}）`, w04before.statusRow)
    assert(w04before.chips.map((c) => c.text).join(',') === '审核1,待定1,可购13,成就19', '状态 chip 审核1/待定1/可购13/成就19', w04before.chips.map((c) => c.text))
    assert(w04before.chips.every((c) => c.font === '12px' && Math.abs(c.rect.h - 30) <= 0.6), 'chip 12px 高 30', w04before.chips.map((c) => [c.font, c.rect.h]))
    const buyChip = w04before.chips.find((c) => /可购/.test(c.text))
    assert(buyChip && buyChip.title === '可购 13 件 · 180–720 金币', `可购 chip title 完整（${buyChip?.title}）`, buyChip?.title)
    assert(w04before.filters.length === 3 && w04before.filters.map((f) => f.text).join('|') === '全部 34|已得 1|未得 33' && w04before.filters.every((f) => f.h === 34), '筛选按钮 3 枚高 34', w04before.filters)
    assert(w04before.cardsCount === 34, `头饰分类全部 34 件已加载（实测 ${w04before.cardsCount}）`, w04before.cardsCount)
    assert(w04after.active.join(',') === '审核1', '点审核 chip 后仅审核 chip 激活', w04after.active)
    assert(w04after.cards.length === 1 && w04after.cards[0].state === 'review', '审核筛选仅显示 1 件 review 卡', w04after.cards)
    assert(restored && restoredCount === 34, '取消审核筛选后恢复 34 件（供 W02/W05 复测）', { restored, restoredCount })
  })
  // ===== WARDROBE: W02 + QA-B14-01 =====
  const w02 = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const cards = [...document.querySelectorAll('.pw-card')]
    const meta = cards.map((c) => { const name = c.querySelector('.pw-card-name'); const sub = c.querySelector('.pw-card-sub'); const price = c.querySelector('.pw-price'); const pnum = c.querySelector('.pw-price-num'); const action = c.querySelector('.pw-action'); const art = c.querySelector('.pw-art'); const after = action ? getComputedStyle(action, '::after') : null; return { id: c.getAttribute('data-item-id'), state: c.getAttribute('data-state'), cardRect: rect(c), artRect: rect(art), name: name ? { text: name.textContent.trim(), font: cs(name, 'fontSize'), lh: cs(name, 'lineHeight'), h: +name.getBoundingClientRect().height.toFixed(1), clamp: cs(name, '-webkit-line-clamp'), over: name.scrollWidth - name.clientWidth } : null, sub: sub ? { text: sub.textContent.trim(), font: cs(sub, 'fontSize'), lh: cs(sub, 'lineHeight'), h: +sub.getBoundingClientRect().height.toFixed(1), title: sub.getAttribute('title') || '', over: sub.scrollWidth - sub.clientWidth, ws: cs(sub, 'whiteSpace'), ell: cs(sub, 'textOverflow'), ov: cs(sub, 'overflow') } : null, price: price ? { text: price.innerText.replace(/\s+/g, ' ').trim(), numFont: cs(pnum, 'fontSize'), coinIcon: Boolean(c.querySelector('.pw-coin-icon')), hasWord: /金币/.test(price.textContent || '') } : null, action: action ? { text: action.textContent.trim(), font: cs(action, 'fontSize'), radius: cs(action, 'borderRadius'), rect: rect(action), after: after ? { content: after.content, position: after.position, top: after.top, height: after.height, left: after.left, right: after.right } : null } : null } })
    const hits = []
    for (const sel of ['.pw-card:first-child .pw-action', '.pw-card[data-state="coins"] .pw-action', '.pw-card[data-item-id="hat-paper-boat"] .pw-action']) {
      const a = document.querySelector(sel); if (!a) continue
      a.scrollIntoView({ block: 'center' })
      const r = a.getBoundingClientRect(); const cx = r.left + r.width / 2
      const belongs = (el) => Boolean(el && (el === a || a.contains(el)))
      let up = 0, down = 0
      for (let d = 1; d <= 10; d += 1) { if (belongs(document.elementFromPoint(cx, r.top - d + 0.5))) up = d; else break }
      for (let d = 1; d <= 10; d += 1) { if (belongs(document.elementFromPoint(cx, r.bottom + d - 0.5))) down = d; else break }
      const hitUp2 = belongs(document.elementFromPoint(cx, r.top - 2))
      const hitDown2 = belongs(document.elementFromPoint(cx, r.bottom + 2))
      hits.push({ sel, visual: { w: +r.width.toFixed(1), h: +r.height.toFixed(1) }, extendUp: up, extendDown: down, effectiveH: +(r.height + up + down).toFixed(1), hitUp2, hitDown2 })
    }
    return { gridAlign: cs(document.querySelector('.pw-grid'), 'alignItems'), doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, cardCount: cards.length, firstRowBottoms: cards.slice(0, 3).map((c) => rect(c).bottom), meta, hits }
  }, { rectExpr })

  await chk(`X215-R1-W02-${tag}`, 'W02 商品卡：图区比例/名称14px两行/状态11px单行/价格13px+金币图标/网格拉伸/按钮视觉38px', (assert, item) => {
    item.detail = { gridAlign: w02.gridAlign, firstRowBottoms: w02.firstRowBottoms, meta: w02.meta.slice(0, 6), hits: w02.hits }
    assert(w02.doc.sw === w02.doc.inner, '衣橱无横向溢出', w02.doc)
    assert(w02.gridAlign === 'stretch' && Math.max(...w02.firstRowBottoms) - Math.min(...w02.firstRowBottoms) <= 0.5, '网格 align-items:stretch 且首排卡底对齐', { align: w02.gridAlign, bottoms: w02.firstRowBottoms })
    assert(w02.meta.every((m) => m.name && m.name.font === '14px' && m.name.lh === '20px' && m.name.h >= 19 && m.name.h <= 41), '商品名 14px/20px、最多两行（高≤41）', w02.meta.filter((m) => !(m.name && m.name.font === '14px' && m.name.lh === '20px' && m.name.h >= 19 && m.name.h <= 41)).map((m) => [m.id, m.name]).slice(0, 6))
    const withSub = w02.meta.filter((m) => m.sub)
    assert(withSub.length > 0 && withSub.every((m) => m.sub.font === '11px' && m.sub.lh === '16px' && m.sub.h === 16 && m.sub.ws === 'nowrap' && m.sub.ell === 'ellipsis' && m.sub.ov === 'hidden'), '状态副行 11px/16px 单行省略（高 16px）', withSub.filter((m) => !(m.sub.font === '11px' && m.sub.lh === '16px' && m.sub.h === 16 && m.sub.ws === 'nowrap' && m.sub.ell === 'ellipsis' && m.sub.ov === 'hidden')).map((m) => [m.id, m.sub]).slice(0, 4))
    const withPrice = w02.meta.filter((m) => m.state === 'coins' && m.price && m.price.numFont)
    assert(withPrice.length > 0 && withPrice.every((m) => m.price.numFont === '13px' && m.price.coinIcon && !m.price.hasWord && /\d/.test(m.price.text)), '金币件（未拥有）价格 13px + 金币图标且无“金币”文字', { n: withPrice.length, bad: withPrice.filter((m) => !(m.price.numFont === '13px' && m.price.coinIcon && !m.price.hasWord && /\d/.test(m.price.text))).slice(0, 5).map((m) => [m.id, m.price]) })
    const first = w02.meta[0]
    assert(first.artRect && first.artRect.h > 0 && first.artRect.w / first.artRect.h >= 1.18 && first.artRect.w / first.artRect.h <= 1.26, `图区比例≈1:0.82（${(first.artRect.w / first.artRect.h).toFixed(2)}）`, first.artRect)
    assert(w02.meta.every((m) => m.action && Math.abs(m.action.rect.h - 38) <= 0.5 && m.action.font === '12px' && m.action.radius === '999px'), '操作按钮视觉高 38px / 12px / 圆角 999', w02.meta.filter((m) => !(m.action && Math.abs(m.action.rect.h - 38) <= 0.5)).map((m) => [m.id, m.action]).slice(0, 4))
  })

  await chk(`X215-R1-QAB14-01-${tag}`, 'QA-B14-01：.pw-action 有效触控热区 ≥44px（::after 透明扩展、elementFromPoint 命中探测）', (assert, item) => {
    item.detail = { hits: w02.hits, actionsWithPseudo: w02.meta.filter((m) => m.action && m.action.after).map((m) => [m.id, m.action.after]) }
    const allPseudo = w02.meta.filter((m) => m.action)
    assert(allPseudo.length > 0 && allPseudo.every((m) => m.action.after && m.action.after.content !== 'none' && m.action.after.position === 'absolute' && m.action.after.top === '-3px' && m.action.after.height === '44px' && m.action.after.left === '0px' && m.action.after.right === '0px'), '全部 .pw-action 具备 ::after 透明扩展（absolute top -3px height 44px）', allPseudo.filter((m) => !(m.action.after && m.action.after.height === '44px' && m.action.after.top === '-3px')).map((m) => m.id).slice(0, 8))
    assert(w02.hits.length === 3, '抽样 3 类操作按钮（首卡/金币件/已穿戴件）', w02.hits.map((h) => h.sel))
    for (const h of w02.hits) {
      assert(Math.abs(h.visual.h - 38) <= 0.5, `${h.sel} 视觉高 38px`, h.visual)
      assert(h.effectiveH >= 44, `${h.sel} 有效命中高 ≥44px（实测 ${h.effectiveH}）`, h)
      assert(h.hitUp2 && h.hitDown2, `${h.sel} 视觉上下各 2px 仍命中按钮`, h)
    }
  })

  // ===== WARDROBE: W05 试穿中 / 穿戴中卡片 =====
  const coinPick = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.pw-card')]
    const c = cards.find((x) => x.getAttribute('data-state') === 'coins' && x.getAttribute('data-owned') !== 'true' && x.getAttribute('data-state') !== 'suit' && x.querySelector('.pw-action'))
    if (!c) return null
    const id = c.getAttribute('data-item-id'); const price = Number(c.querySelector('.pw-price-num')?.textContent || 0); const name = c.querySelector('.pw-card-name')?.textContent.trim()
    c.querySelector('.pw-action').click()
    return { id, price, name }
  })
  await sleep(500); await S('wardrobe-trying')
  const w05 = await page.evaluate(({ rectExpr, coinId }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const read = (c) => { if (!c) return null; const fl = c.querySelector('.pw-flag'); const cr = c.getBoundingClientRect(); const ar = c.querySelector('.pw-art')?.getBoundingClientRect() || cr; const fr = fl ? fl.getBoundingClientRect() : null; return { id: c.getAttribute('data-item-id'), cls: c.className, border: cs(c, 'borderTopColor'), borderStyle: cs(c, 'borderTopStyle'), borderW: cs(c, 'borderTopWidth'), bg: cs(c, 'backgroundColor'), shadow: cs(c, 'boxShadow'), flag: fl ? { text: fl.textContent.trim(), cls: fl.className, bg: cs(fl, 'backgroundColor'), color: cs(fl, 'color'), pos: cs(fl, 'position'), insetRight: +(ar.right - fr.right).toFixed(1), insetTop: +(fr.top - ar.top).toFixed(1), cardInsetRight: +(cr.right - fr.right).toFixed(1), cardInsetTop: +(fr.top - cr.top).toFixed(1), h: +fr.height.toFixed(1) } : null, subExists: Boolean(c.querySelector('.pw-card-sub')), subText: c.querySelector('.pw-card-sub')?.textContent.trim() || null, action: c.querySelector('.pw-action') ? { text: c.querySelector('.pw-action').textContent.trim(), underline: cs(c.querySelector('.pw-action'), 'textDecorationLine'), bg: cs(c.querySelector('.pw-action'), 'backgroundColor'), color: cs(c.querySelector('.pw-action'), 'color'), h: +c.querySelector('.pw-action').getBoundingClientRect().height.toFixed(1), font: cs(c.querySelector('.pw-action'), 'fontSize') } : null } }
    return { coinId, card: read(coinId ? document.querySelector(`.pw-card[data-item-id="${coinId}"]`) : null), tryingCards: document.querySelectorAll('.pw-card.is-trying').length, worn: read(document.querySelector('.pw-card.is-worn')), wornCount: document.querySelectorAll('.pw-card.is-worn').length }
  }, { rectExpr, coinId: coinPick?.id })

  await chk(`X215-R1-W05-${tag}`, 'W05 卡片状态：试穿中（品牌紫描边/底/内阴影/胶囊右上 4px/仅取消下划线）、穿戴中（浅绿）', (assert, item) => {
    item.detail = { picked: coinPick, ...w05 }
    assert(Boolean(coinPick), '选中一件未拥有的金币件', coinPick)
    const c = w05.card
    assert(c && /is-trying/.test(c.cls) && w05.tryingCards === 1, '卡片进入 .is-trying 且同时仅 1 件', { cls: c?.cls, n: w05.tryingCards })
    assert(c.borderStyle === 'solid' && c.border === 'rgb(90, 103, 216)' && c.borderW === '1px', `试穿中描边 solid rgb(90,103,216)（${c.border}）`, c)
    assert(c.bg === 'rgb(240, 243, 255)', `试穿中底 rgb(240,243,255)（${c.bg}）`, c.bg)
    assert(/rgb\(90, 103, 216\) 0px 0px 0px 1px inset/.test(c.shadow || ''), `试穿中内阴影（${c.shadow}）`, c.shadow)
    assert(c.flag && c.flag.text === '试穿中' && c.flag.bg === 'rgb(90, 103, 216)' && c.flag.color === 'rgb(255, 255, 255)' && c.flag.pos === 'absolute', '“试穿中”胶囊品牌紫/白字/绝对定位', c.flag)
    assert(c.flag && Math.abs(c.flag.insetRight - 4) <= 0.6 && Math.abs(c.flag.insetTop - 4) <= 0.6, '胶囊距图区(.pw-art)右/上各 4px', { insetRight: c.flag?.insetRight, insetTop: c.flag?.insetTop, cardInset: [c.flag?.cardInsetRight, c.flag?.cardInsetTop] })
    assert(c.subExists === false && c.subText === null, '试穿中以胶囊替代副文案（.pw-card-sub 隐藏）', { exists: c.subExists, text: c.subText })
    assert(c.action && c.action.text === '取消' && c.action.underline === 'underline' && c.action.bg === 'rgba(0, 0, 0, 0)' && c.action.color === 'rgb(30, 58, 138)' && c.action.h === 38 && c.action.font === '12px', '操作仅“取消”透明底下划线 12px 高 38', c.action)
    const w = w05.worn
    assert(w && /is-worn/.test(w.cls) && w05.wornCount === 1, '已穿戴卡 .is-worn', w?.cls)
    assert(w.border === 'rgb(167, 220, 198)' && w.bg === 'rgb(244, 251, 247)', `穿戴中描边/底（${w.border} / ${w.bg}）`, w)
    assert(w.flag && w.flag.text === '穿戴中' && w.flag.bg === 'rgb(236, 253, 245)' && w.flag.color === 'rgb(4, 120, 87)', '“穿戴中”浅绿胶囊', w.flag)
    assert(w.action && w.action.text === '使用中' && w.action.bg === 'rgb(239, 241, 248)', '穿戴中操作“使用中”', w.action)
  })

  // ===== W03 整单 dock（已确认口径：不做数量步进；多件含预览副行；44px；仅预览；空态；金币不足） =====
  const dockProbe = () => page.evaluate(() => {
    const d = document.querySelector('.pw-dock'); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const btn = (sel) => { const b = d?.querySelector(sel); return b ? { text: b.innerText.replace(/\s+/g, ' ').trim(), h: +b.getBoundingClientRect().height.toFixed(1), bg: cs(b, 'backgroundColor'), color: cs(b, 'color'), opacity: cs(b, 'opacity'), disabled: b.getAttribute('data-disabled'), ariaDisabled: b.getAttribute('aria-disabled'), cls: b.className } : null }
    return { present: Boolean(d), title: d?.querySelector('.pw-dock-title')?.textContent.trim() || '', total: d?.querySelector('.pw-dock-total')?.textContent.trim() || '', sub: d?.querySelector('.pw-dock-sub')?.textContent.trim() || '', buyAll: btn('[data-action="buy-all"]'), clear: btn('[data-action="clear-tryon"]'), collapse: btn('[data-action="collapse-dock"]'), qtyControls: d ? d.querySelectorAll('[data-action="qty-plus"], [data-action="qty-minus"], .shop-qty-stepper, .pw-qty').length : 0, hasQtyWord: /数量|步进|−\s*1\s*\+/.test(d?.innerText || ''), stickyTitle: document.querySelector('.partner-sticky-title')?.textContent.trim() || '', stickySub: document.querySelector('.partner-sticky-sub')?.textContent.trim() || '', tryingCount: document.querySelectorAll('.pw-card.is-trying').length, tryingIds: [...document.querySelectorAll('.pw-card.is-trying')].map((c) => c.getAttribute('data-item-id')) }
  })
  const gotoCat = async (key) => {
    await page.evaluate(() => { (document.querySelector('.pw-back-categories') || document.querySelector('.pw-collapse-all'))?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.pw-overview') && document.querySelectorAll('.pw-cat').length), null, { timeout: 6000, polling: 80 }); await sleep(250)
    const idx = await page.evaluate((k) => [...document.querySelectorAll('.pw-cat')].findIndex((e) => e.getAttribute('data-category') === k), key)
    await page.evaluate((i) => { document.querySelectorAll('.pw-cat')[i]?.click() }, idx)
    await page.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll') && document.querySelector('.pw-grid')), null, { timeout: 8000, polling: 80 }); await sleep(320)
    for (let i = 0; i < 9; i += 1) { const more = await page.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(180) }
    await page.evaluate(() => window.scrollTo(0, document.querySelector('.pw-grid')?.getBoundingClientRect().top + window.scrollY - 100)); await sleep(280)
  }
  const dock1 = await dockProbe()
  // 换到眼镜分类选一件成就预览件（不同槽位，不替换头饰金币件）
  await gotoCat('glasses')
  const lockedPick = await page.evaluate(() => { const c = document.querySelector('.pw-card[data-state="achievement"] .pw-action'); if (!c) return null; const card = c.closest('.pw-card'); const id = card?.getAttribute('data-item-id'); c.click(); return { id } })
  await sleep(450); const dock2 = await dockProbe()
  // 回头饰取消金币件 → 仅剩眼镜预览件
  await gotoCat('headwear')
  await page.evaluate((id) => { document.querySelector(`.pw-card[data-item-id="${id}"] .pw-action`)?.click() }, coinPick?.id)
  await sleep(450); const dock3 = await dockProbe(); await S('wardrobe-preview-only')
  // 回眼镜取消预览件 → 空选
  await gotoCat('glasses')
  await page.evaluate((id) => { const c = document.querySelector(`.pw-card[data-item-id="${id}"]`); (c?.querySelector('.pw-action') || document.querySelector('.pw-card.is-trying .pw-action'))?.click() }, lockedPick?.id)
  await sleep(450); const dock0 = await dockProbe()
  // 金币不足：coins 置 0，选眼镜金币件点主按钮
  await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); u.coins = 0; u.saveToStorage() })
  await sleep(200)
  const poorPick = await page.evaluate(() => { const c = [...document.querySelectorAll('.pw-card')].find((x) => x.getAttribute('data-state') === 'coins' && x.querySelector('.pw-action')); if (!c) return null; const id = c.getAttribute('data-item-id'); const price = Number(c.querySelector('.pw-price-num')?.textContent || 0); c.querySelector('.pw-action').click(); return { id, price } })
  await sleep(450); const dockPoor = await dockProbe()
  await page.evaluate(() => { document.querySelector('.pw-dock [data-action="buy-all"]')?.click() })
  const toastOk = await waitFor(page, async () => page.evaluate(() => { const t = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast'); return Boolean(t && t.getBoundingClientRect().height > 0 && (t.textContent || '').trim()) }), { timeout: 4000, interval: 80 })
  const poor = await page.evaluate(() => { const t = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast'); const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); return { toast: t ? t.textContent.trim() : null, coins: u.coins, owned: [...(u.companionOutfits?.owned || [])] } })

  await chk(`X215-R1-W03-${tag}`, 'W03 整单试穿 dock（确认口径）：无数量步进、已选/合计/仅预览副行、主按钮44px/仅预览禁用、金币不足不扣款', (assert, item) => {
    item.detail = { picked: coinPick, lockedPick, poorPick, dock1, dock2, dock3, dock0, dockPoor, poor, toastOk }
    const price = coinPick?.price || 0
    assert(dock1.present && dock1.title === '已选 1 件' && dock1.total === `合计 ${price}`, `已选 1 件 / 合计 ${price}`, { title: dock1.title, total: dock1.total })
    assert(dock1.sub === '预览不保存，购买后自动穿上', `单件副行默认文案（${dock1.sub}）`, dock1.sub)
    assert(dock1.qtyControls === 0 && dock1.hasQtyWord === false, 'W03 确认口径：不做数量步进（dock 无 qty 控件/数量字样）', { ctrl: dock1.qtyControls, word: dock1.hasQtyWord })
    assert(dock1.buyAll && dock1.buyAll.text === `购买并穿戴·${price}` && dock1.buyAll.h === 44 && dock1.buyAll.bg === 'rgb(90, 103, 216)' && dock1.buyAll.color === 'rgb(255, 255, 255)', '主按钮“购买并穿戴·X”高 44 品牌紫白字', dock1.buyAll)
    assert(/试穿中 1 件/.test(dock1.stickyTitle), `顶栏只显试穿中 1 件（${dock1.stickyTitle}）`, dock1.stickyTitle)
    assert(Boolean(lockedPick) && dock2.title === '已选 2 件' && dock2.total === `合计 ${price}`, '跨槽位多选含仅预览件：已选 2 件且合计不变', { title: dock2.title, total: dock2.total, lockedPick })
    assert(dock2.sub === '另有 1 件仅预览，不计入金额', `多件副行“另有 1 件仅预览，不计入金额”（${dock2.sub}）`, dock2.sub)
    assert(dock2.buyAll && dock2.buyAll.text === `购买并穿戴·${price}` && dock2.buyAll.h === 44 && dock2.buyAll.disabled === 'false', '多选可购时主按钮仍为购买并穿戴且高 44', dock2.buyAll)
    assert(dock3.title === '已选 1 件' && dock3.sub === '另有 1 件仅预览，不计入金额', '仅剩预览件：已选 1 件 + 预览副行', { title: dock3.title, sub: dock3.sub })
    assert(dock3.buyAll && dock3.buyAll.text === '仅预览' && dock3.buyAll.disabled === 'true' && dock3.buyAll.ariaDisabled === 'true' && /is-disabled/.test(dock3.buyAll.cls) && dock3.buyAll.opacity === '1' && dock3.buyAll.h === 44, '仅预览：主按钮禁用文案“仅预览”、opacity 1、高 44', dock3.buyAll)
    assert(dock0.present && /已拥有 \d+\/205 件/.test(dock0.title) && dock0.collapse && dock0.collapse.text === '全部分类' && !dock0.buyAll, '清空后 dock 回到空态（已拥有 N/205 件 + 全部分类）', { title: dock0.title, collapse: dock0.collapse, buyAll: dock0.buyAll })
    const pprice = poorPick?.price || 0
    assert(dockPoor.buyAll && dockPoor.buyAll.text === `购买并穿戴·${pprice}`, '金币不足前主按钮可点', { poorPick, buyAll: dockPoor.buyAll })
    assert(toastOk && poor.toast === `金币不足 · 整单还差 ${pprice}`, `金币不足 toast（${poor.toast}）`, poor)
    assert(poor.coins === 0 && poor.owned.join(',') === 'hat-paper-boat' && poorPick && !poor.owned.includes(poorPick.id), '金币不足不扣款不入库', poor)
  })
  // ===== PROFILE + ABOUT + UPDATE: P03 P04 U01 =====
  await freshPage()
  await seed(page, { coins: 1280, level: 3, exp: 180, studyDays: 12 })
  await open(page, '#/pages/profile/profile')
  await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry') && document.querySelector('.menu-item')), null, { timeout: 30000, polling: 100 })
  await sleep(400); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200); await S('profile')
  const prof = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const items = [...document.querySelectorAll('.menu-item')].map((el) => { const aft = getComputedStyle(el, '::after'); const ic = el.querySelector('.menu-icon-text'); const t = el.querySelector('.menu-text'); const v = el.querySelector('.menu-value, .menu-about-version'); const r = el.querySelector('.menu-reason'); return { cls: el.className, text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 36), h: +el.getBoundingClientRect().height.toFixed(1), opacity: cs(el, 'opacity'), iconSlot: ic ? { w: cs(ic, 'width'), h: cs(ic, 'height') } : null, title: t ? { font: cs(t, 'fontSize'), color: cs(t, 'color') } : null, value: v ? { text: v.textContent.trim(), font: cs(v, 'fontSize') } : null, reason: r ? { text: r.textContent.trim(), color: cs(r, 'color'), font: cs(r, 'fontSize') } : null, after: aft.content !== 'none' && aft.display !== 'none' ? { h: aft.height, left: aft.left, bg: aft.backgroundColor, display: aft.display } : null, afterDisplay: aft.display } })
    const about = document.querySelector('[data-entry="about-update"]'); const adv = document.querySelector('.advanced-card')
    return { userCard: rect(document.querySelector('.user-card')), titleCard: rect(document.querySelector('.title-card')), resources: rect(document.querySelector('.resources-card')), firstMenu: rect(document.querySelector('.menu-section')), badges: [...document.querySelectorAll('.menu-badge')].map((e) => ({ text: e.textContent.trim(), bg: cs(e, 'backgroundColor'), color: cs(e, 'color') })), items, aboutEntry: about ? { text: about.innerText.replace(/\s+/g, ' ').trim(), h: +about.getBoundingClientRect().height.toFixed(1), ver: about.querySelector('.menu-about-version')?.textContent.trim(), verFont: cs(about.querySelector('.menu-about-version'), 'fontSize') } : null, advHasAbout: adv ? /关于|应用更新/.test(adv.innerText) : null, advText: adv?.innerText.replace(/\s+/g, ' ').trim() }
  }, { rectExpr })

  await chk(`X215-R1-P03-${tag}`, 'P03 个人页菜单：行高 60/图标槽 24/标题 16/值 13/分隔线左 72、禁用行 opacity 1 与灰字原因、0 摘录徽章', (assert, item) => {
    item.detail = prof
    assert(prof.userCard.h === 138 && prof.titleCard.y === 122 && prof.resources.bottom === 277 && prof.firstMenu.y === 289, '头部 138 / 重叠 16 / 总高 277 / 首菜单 289（P01 回归）', { userCard: prof.userCard, titleCard: prof.titleCard, resources: prof.resources, firstMenu: prof.firstMenu })
    assert(prof.items.length >= 8 && prof.items.every((i) => i.h === 60), `菜单项行高均 60（共 ${prof.items.length} 项）`, prof.items.map((i) => [i.text.slice(0, 8), i.h]))
    assert(prof.items.every((i) => i.iconSlot && i.iconSlot.w === '24px' && i.iconSlot.h === '24px'), '图标槽 24×24', prof.items.filter((i) => !(i.iconSlot && i.iconSlot.w === '24px')).map((i) => i.text.slice(0, 8)))
    assert(prof.items.every((i) => i.title && i.title.font === '16px'), '菜单标题 16px', prof.items.map((i) => i.title?.font))
    assert(prof.aboutEntry && prof.aboutEntry.ver === 'v2.1.6' && prof.aboutEntry.verFont === '13px', '关于与更新版本值 v2.1.6 / 13px', prof.aboutEntry)
    const withSep = prof.items.filter((i) => i.after); const noSep = prof.items.filter((i) => !i.after)
    assert(withSep.length === prof.items.length - 2 && withSep.every((i) => i.after.h === '1px' && i.after.left === '72px'), '除末项外 ::after 分隔线 1px 左 72px', withSep.filter((i) => !(i.after.h === '1px' && i.after.left === '72px')).map((i) => i.text.slice(0, 8)))
    assert(noSep.length === 2 && /清除错题本/.test(noSep[0].text) && /关于与更新/.test(noSep[1].text), '分组末项（清除错题本）与“关于与更新”分隔线隐藏', noSep.map((i) => i.text.slice(0, 12)))
    const dis = prof.items.filter((i) => /disabled/.test(i.cls))
    assert(dis.length === 2 && dis.every((i) => i.opacity === '1' && i.title.color === 'rgb(154, 160, 166)' && i.reason && i.reason.color === 'rgb(154, 160, 166)' && i.reason.font === '13px'), '禁用行 opacity 1、标题/原因 rgb(154,160,166) 13px', dis)
    assert(dis.some((i) => /错题重练/.test(i.text) && i.reason.text === '暂无错题') && dis.some((i) => /清除错题本/.test(i.text) && i.reason.text === '暂无可清'), '禁用原因：错题重练“暂无错题” / 清除错题本“暂无可清”', dis.map((i) => [i.text.slice(0, 8), i.reason?.text]))
    assert(prof.badges.length === 2 && prof.badges.every((b) => b.bg === 'rgb(240, 243, 255)' && b.color === 'rgb(30, 58, 138)') && !prof.badges.some((b) => /^0$/.test(b.text)), '0 摘录无红底 0 徽章，进度胶囊紫底蓝字（P02 回归）', prof.badges)
  })

  // About 半屏
  await page.evaluate(() => { document.querySelector('[data-entry="about-update"]')?.click() })
  await page.waitForFunction(() => Boolean(document.querySelector('.about-sheet')), null, { timeout: 8000, polling: 100 }); await sleep(450); await S('about')
  const about1 = await page.evaluate(() => ({ open: Boolean(document.querySelector('.about-sheet')), hero: document.querySelector('.about-hero-version')?.textContent.trim(), rows: [...document.querySelectorAll('.about-row')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), hasDiagBody: Boolean(document.querySelector('.diag-body')), diagHead: document.querySelector('.diag-head')?.innerText.replace(/\s+/g, ' ').trim(), updateBtn: document.querySelector('[data-action="open-update"]')?.textContent.trim() }))
  await page.evaluate(() => { document.querySelector('[data-action="toggle-diag"]')?.click() }); await sleep(400); await S('about-diag')
  const aboutDiag = await page.evaluate(() => { const cs = (el, p) => el ? getComputedStyle(el)[p] : null; const ms = [...document.querySelectorAll('.diag-mono')]; return { hasDiagBody: Boolean(document.querySelector('.diag-body')), mono: ms.map((e) => ({ text: e.textContent.trim(), font: cs(e, 'fontSize'), lh: cs(e, 'lineHeight'), family: cs(e, 'fontFamily').slice(0, 32), color: cs(e, 'color') })) } })
  await page.evaluate(() => { document.querySelector('[data-action="copy-diag"]')?.click() })
  const copyOk = await waitFor(page, async () => page.evaluate(() => { const t = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast'); return Boolean(t && t.getBoundingClientRect().height > 0 && /已复制/.test(t.textContent || '')) }), { timeout: 3000, interval: 80 })
  const aboutCopy = await page.evaluate(() => { const t = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast'); if (!t) return null; const r = t.getBoundingClientRect(); const c = getComputedStyle(t); return { text: t.textContent.trim(), visible: r.width > 0 && r.height > 0 && Number(c.opacity) > 0, z: c.zIndex } }); await S('about-toast')
  await page.evaluate(() => { document.querySelector('[data-action="open-update"]')?.click() })
  await page.waitForFunction(() => Boolean(document.querySelector('.update-page')), null, { timeout: 10000, polling: 100 }); await sleep(500)
  const afterOpenUpdate = await page.evaluate(() => ({ hash: location.hash, aboutOpen: Boolean(document.querySelector('.about-sheet')), update: Boolean(document.querySelector('.update-page')) }))

  await chk(`X215-R1-P04-${tag}`, 'P04 关于与更新：入口行 60、高级设置无重复、关于层版本/诊断折叠展开/复制 toast/跳更新页', (assert, item) => {
    item.detail = { aboutEntry: prof.aboutEntry, advHasAbout: prof.advHasAbout, advText: prof.advText, about1, aboutDiag, aboutCopy, copyOk, afterOpenUpdate }
    assert(prof.aboutEntry && prof.aboutEntry.h === 60 && /关于与更新/.test(prof.aboutEntry.text) && /v2\.1\.6/.test(prof.aboutEntry.text), '入口行“关于与更新 v2.1.6”高 60', prof.aboutEntry)
    assert(prof.advHasAbout === false, '高级设置卡内无“关于/应用更新”重复入口', prof.advText)
    assert(about1.open && about1.hero === 'v2.1.6', '关于半屏打开且版本 v2.1.6', about1)
    assert(about1.hasDiagBody === false && /诊断信息/.test(about1.diagHead || ''), '诊断信息默认折叠（.diag-body 不存在）', about1)
    assert(aboutDiag.hasDiagBody && aboutDiag.mono.length === 3 && aboutDiag.mono.every((m) => m.font === '12px' && m.lh === '18px' && m.color === 'rgb(89, 97, 115)' && /Mono|Menlo|Consolas/.test(m.family)), '诊断信息展开后 3 条 12px/18px 等宽 rgb(89,97,115)', aboutDiag)
    assert(copyOk && aboutCopy && aboutCopy.text === '已复制诊断信息' && aboutCopy.visible && aboutCopy.z === '3000', '复制诊断 toast 可见且 z=3000', aboutCopy)
    assert(afterOpenUpdate.hash === '#/pages/update/update' && afterOpenUpdate.update && !afterOpenUpdate.aboutOpen, '点“应用更新”跳更新页且关于层关闭', afterOpenUpdate)
  })

  // U01 更新页
  const updIdle = await page.evaluate(() => { const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { h: +b.height.toFixed(1), w: +b.width.toFixed(1), y: +b.top.toFixed(1) } }; return { title: document.querySelector('[data-role="update-title"]')?.textContent.trim(), text: document.querySelector('.update-page')?.innerText.replace(/\s+/g, ' ').trim(), btns: [...document.querySelectorAll('.update-page .btn')].map((b) => ({ text: b.innerText.trim(), action: b.getAttribute('data-action'), rect: r(b) })), notes: document.querySelectorAll('.notes-item').length, notesH: r(document.querySelector('.update-notes, .notes-list'))?.h || null, meta: [...document.querySelectorAll('.meta-label, .meta-value')].map((e) => e.textContent.trim()), latestExact: [...document.querySelectorAll('.update-page *')].filter((e) => e.children.length === 0 && e.textContent.trim() === '已是最新版本').length } }); await S('update-idle')
  await page.evaluate(() => { document.querySelector('[data-action="check-update"]')?.click() })
  const changed = await waitFor(page, async () => page.evaluate(() => { const t = document.querySelector('[data-role="update-title"]')?.textContent.trim() || ''; return t !== '暂无下载任务' }), { timeout: 12000, interval: 150 })
  await sleep(600); await S('update-checked')
  const updChecked = await page.evaluate(() => ({ title: document.querySelector('[data-role="update-title"]')?.textContent.trim(), text: document.querySelector('.update-page')?.innerText.replace(/\s+/g, ' ').trim(), meta: [...document.querySelectorAll('.meta-label, .meta-value')].map((e) => e.textContent.trim()) }))
  await page.evaluate(() => { document.querySelector('[data-action="update-back"]')?.click() })
  const backOk = await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.profile') && !document.querySelector('.update-page'))), { timeout: 8000, interval: 100 }); await sleep(300)
  const afterBack = await page.evaluate(() => ({ ok: true, hash: location.hash, profile: Boolean(document.querySelector('.profile')), update: Boolean(document.querySelector('.update-page')) }))
  await open(page, '#/pages/update/update'); await page.waitForFunction(() => Boolean(document.querySelector('.update-page')), null, { timeout: 20000, polling: 100 }); await sleep(600)
  const updReload = await page.evaluate(() => ({ title: document.querySelector('[data-role="update-title"]')?.textContent.trim(), text: document.querySelector('.update-page')?.innerText.replace(/\s+/g, ' ').trim(), meta: [...document.querySelectorAll('.meta-label, .meta-value')].map((e) => e.textContent.trim()) }))

  await chk(`X215-R1-U01-${tag}`, 'U01 应用更新页：暂无任务初始态/版本/最近检查未检查/说明4条/46px按钮、检查后 H5 不支持提示与时间持久、返回', (assert, item) => {
    item.detail = { updIdle: { ...updIdle, text: updIdle.text.slice(0, 260) }, changed, updChecked: { ...updChecked, text: updChecked.text.slice(0, 300) }, updReload: { ...updReload, text: updReload.text.slice(0, 300) }, afterBack }
    assert(updIdle.title === '暂无下载任务' && updIdle.latestExact === 0, '初始标题“暂无下载任务”，页面无“已是最新版本”', { title: updIdle.title, exact: updIdle.latestExact })
    assert(/当前 v2\.1\.6/.test(updIdle.text) && updIdle.meta.join('|') === '当前版本|v2.1.6|最近检查|尚未检查', '当前版本 v2.1.6、最近检查“尚未检查”', updIdle.meta)
    assert(updIdle.btns.length === 2 && updIdle.btns.every((b) => b.rect.h === 46), '返回/检查更新按钮高 46', updIdle.btns)
    assert(updIdle.notes === 4, `更新说明 4 条（实测 ${updIdle.notes}）`, updIdle.notes)
    assert(updIdle.notesH >= 175 && updIdle.notesH <= 220, `说明区高≈190（实测 ${updIdle.notesH}）`, updIdle.notesH)
    assert(changed && updChecked.title === '当前环境不支持应用内更新' && /仅 Android 客户端支持/.test(updChecked.text), 'H5 检查后进入“当前环境不支持应用内更新”+说明', { changed, title: updChecked.title })
    assert(/最近检查/.test(updChecked.meta.join('|')) && /\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(updChecked.meta.join('|')), `最近检查写入时间（${updChecked.meta.slice(-1)}）`, updChecked.meta)
    assert(updReload.title === '当前环境不支持应用内更新' && /\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(updReload.meta.join('|')), '刷新后保留检查结果与最近检查时间', updReload.meta)
    assert(!/暂无下载任务/.test(updReload.title || ''), '刷新后不退回“暂无下载任务”', updReload.title)
    assert(backOk && afterBack.hash === '#/pages/profile/profile' && afterBack.profile && !afterBack.update, '点返回回到个人页', { backOk, afterBack })
  })
  // ===== SHOP: S02 S03 S04 =====
  await freshPage()
  await seed(page, { coins: 1280, level: 3, exp: 180, studyDays: 12 })
  await open(page, '#/pages/profile/profile')
  await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 }); await sleep(350)
  await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
  await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer') && document.querySelector('.shop-tab')), null, { timeout: 8000, polling: 100 }); await sleep(450); await S('shop')
  const shopMain = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const sc = document.querySelector('.shop-layer-scroll'); const close = document.querySelector('.shop-layer-close'); const bal = document.querySelector('.shop-balance'); const num = document.querySelector('.shop-balance-num'); const ico = document.querySelector('.shop-balance-icon'); const get = document.querySelector('.shop-balance-get')
    return {
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
      tabsRect: rect(document.querySelector('.shop-tabs')), scrollRect: rect(sc),
      tabs: [...document.querySelectorAll('.shop-tab')].map((t) => ({ text: t.innerText.replace(/\s+/g, ' ').trim(), tab: t.getAttribute('data-tab'), cls: t.className, rect: rect(t) })),
      groupTitles: [...document.querySelectorAll('.shop-group')].map((g) => g.innerText.replace(/\s+/g, ' ').trim().slice(0, 60)),
      balance: bal ? { rect: rect(bal), h: +bal.getBoundingClientRect().height.toFixed(1), marginRight: cs(bal, 'marginRight'), num: { text: num?.textContent.trim(), font: cs(num, 'fontSize'), color: cs(num, 'color') }, icon: ico ? { w: +ico.getBoundingClientRect().width.toFixed(1), h: +ico.getBoundingClientRect().height.toFixed(1) } : null, get: { text: get?.textContent.trim(), font: cs(get, 'fontSize') }, gapToClose: close && bal ? +(close.getBoundingClientRect().left - bal.getBoundingClientRect().right).toFixed(1) : null, text: bal.innerText.replace(/\s+/g, ' ').trim() } : null,
      close: close ? { rect: rect(close), w: cs(close, 'width'), h: cs(close, 'height') } : null,
      partnerEntry: document.querySelector('.shop-partner-entry')?.innerText.replace(/\s+/g, ' ').trim()
    }
  }, { rectExpr })
  await page.evaluate(() => { document.querySelector('.shop-tab[data-tab="avatars"]')?.click() }); await sleep(800)
  const shopTab = await page.evaluate(({ rectExpr }) => { const rect = eval(rectExpr); const sc = document.querySelector('.shop-layer-scroll'); const active = document.querySelector('.shop-tab.is-active'); const groups = [...document.querySelectorAll('.shop-group')]; const av = groups.find((g) => /个人头像/.test(g.innerText)); const last = groups[groups.length - 1]; return { active: active ? { text: active.innerText.replace(/\s+/g, ' ').trim(), tab: active.getAttribute('data-tab') } : null, avTop: av && sc ? +(av.getBoundingClientRect().top - sc.getBoundingClientRect().top).toFixed(1) : null, titles: groups.map((g) => g.innerText.replace(/\s+/g, ' ').trim().slice(0, 24)), collectiblesText: last?.innerText.replace(/\s+/g, ' ').trim().slice(0, 80) || '' } }, { rectExpr })

  await chk(`X215-R1-S02-${tag}`, 'S02 商店四段页签：徽章/头像/伙伴单品/主题、页签在滚动区上方、点头像定位到分组、藏品独立分组', (assert, item) => {
    item.detail = { shopMain, shopTab }
    assert(shopMain.doc.sw === shopMain.doc.inner, '商店抽屉无横向溢出', shopMain.doc)
    assert(shopMain.tabs.map((t) => t.text).join(',') === '徽章,头像,伙伴单品,主题', '四个页签文案与顺序', shopMain.tabs.map((t) => t.text))
    assert(shopMain.tabsRect && shopMain.scrollRect && shopMain.tabsRect.bottom <= shopMain.scrollRect.y + 0.5, `页签位于滚动区上方（tabs.bottom=${shopMain.tabsRect?.bottom} ≤ scroll.y=${shopMain.scrollRect?.y}）`, { tabs: shopMain.tabsRect, scroll: shopMain.scrollRect })
    assert(shopTab.active && shopTab.active.tab === 'avatars' && shopTab.active.text === '头像', '点头像后 active=头像', shopTab.active)
    assert(shopTab.avTop !== null && shopTab.avTop >= -2 && shopTab.avTop <= 8, `头像分组滚到滚动区顶部（偏移 ${shopTab.avTop}px）`, shopTab.avTop)
    assert(/徽章/.test(shopTab.titles[0] || '') && /个人头像/.test(shopTab.titles[1] || '') && /伙伴单品/.test(shopTab.titles[2] || '') && /主题/.test(shopTab.titles[3] || '') && /成就 \/ 藏品|成就\/藏品/.test(shopTab.titles[4] || shopTab.collectiblesText), '分组顺序 徽章→头像→伙伴单品→主题→成就/藏品', shopTab.titles)
    assert(/已收录 0\/3 · 仅展示不出售/.test(shopTab.collectiblesText || ''), '藏品组标题/说明“已收录 0/3 · 仅展示不出售”', shopTab.collectiblesText)
    assert(/14 个分类 · 205 件在售/.test(shopMain.partnerEntry || ''), '伙伴入口显示 14 个分类 · 205 件在售', shopMain.partnerEntry)
  })

  await page.evaluate(() => { document.querySelector('.shop-balance')?.click() })
  await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.shop-earn-panel'))), { timeout: 3000, interval: 80 }); await sleep(450); await S('shop-earn')
  const shopEarn = await page.evaluate(({ rectExpr }) => { const rect = eval(rectExpr); const p = document.querySelector('.shop-earn-panel'); return { open: Boolean(p), rect: rect(p), h: +p?.getBoundingClientRect().height.toFixed(1), text: p?.innerText.replace(/\s+/g, ' ').trim() || '' } }, { rectExpr })
  await page.evaluate(() => { document.querySelector('[data-action="shop-go-earn"]')?.click() })
  await waitFor(page, async () => page.evaluate(() => location.hash === '#/' && Boolean(document.querySelector('.home'))), { timeout: 5000, interval: 150 }); await sleep(350)
  const earnNav = await page.evaluate(() => ({ hash: location.hash, shopOpen: Boolean(document.querySelector('.shop-layer')), home: Boolean(document.querySelector('.home')) }))

  await chk(`X215-R1-S03-${tag}`, 'S03 商店余额/获取：1,280 15px + 18px 金币图标、含获取、高≥44、距关闭 24px、获取面板展开与回首页', (assert, item) => {
    item.detail = { balance: shopMain.balance, close: shopMain.close, shopEarn, earnNav }
    const b = shopMain.balance
    assert(b && b.num.text === '1,280' && b.num.font === '15px', `余额千分位 1,280 / 15px（${b?.num.text} ${b?.num.font}）`, b?.num)
    assert(b.icon && b.icon.w === 18 && b.icon.h === 18, '金币图标 18×18', b?.icon)
    assert(b && /获取/.test(b.text) && b.get.text === '获取', '余额区含“获取”入口', b?.text)
    assert(b && b.h >= 44 && b.marginRight === '24px', `余额区最小高≥44 且 margin-right 24px（h=${b?.h} mr=${b?.marginRight}）`, b)
    assert(shopMain.close && shopMain.close.w === '44px' && shopMain.close.h === '44px', '关闭按钮 44×44', shopMain.close)
    assert(b && Math.abs(b.gapToClose - 24) <= 0.6, `余额区与关闭按钮间距 24px（实测 ${b?.gapToClose}）`, b?.gapToClose)
    assert(shopEarn.open && shopEarn.h >= 110 && shopEarn.h <= 140 && /怎么获得金币/.test(shopEarn.text) && /每日一题/.test(shopEarn.text) && /去答题赚金币/.test(shopEarn.text), '获取面板展开（高≈123，含途径与去答题入口）', shopEarn)
    assert(earnNav.hash === '#/' && earnNav.home && !earnNav.shopOpen, '点“去答题赚金币”回首页且商店关闭', earnNav)
  })

  // 重开商店 → S04
  await open(page, '#/pages/profile/profile')
  await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 20000, polling: 100 }); await sleep(350)
  await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
  await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer') && document.querySelector('.shop-btn')), null, { timeout: 8000, polling: 100 }); await sleep(400)
  const s04before = await page.evaluate(() => { const btns = [...document.querySelectorAll('.shop-btn')]; const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); const b = btns.find((x) => /80 金币/.test(x.innerText)); return { coins: u.coins, badges: [...(u.ownedBadges || [])], btnCount: btns.length, repeatTrue: btns.filter((x) => x.getAttribute('data-repeatable') === 'true').length, repeatFalse: btns.filter((x) => x.getAttribute('data-repeatable') === 'false').length, hasQtyText: /数量/.test(document.querySelector('.shop-layer')?.innerText || ''), idx: btns.indexOf(b), btnText: b?.innerText.replace(/\s+/g, ' ').trim(), repeatable: b?.getAttribute('data-repeatable') } })
  await page.evaluate((idx) => { const btns = [...document.querySelectorAll('.shop-btn')]; btns[idx]?.click() }, s04before.idx)
  await sleep(700); await S('shop-after-buy')
  const s04after = await page.evaluate((idx) => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); const b = [...document.querySelectorAll('.shop-btn')][idx]; return { coins: u.coins, badges: [...(u.ownedBadges || [])], qtyMask: Boolean(document.querySelector('.shop-qty-mask')), qtyPanel: Boolean(document.querySelector('.shop-qty-panel')), btnText: b?.innerText.replace(/\s+/g, ' ').trim(), btnCls: b?.className, btnBg: b ? getComputedStyle(b).backgroundColor : null } }, s04before.idx)
  await page.evaluate(() => { document.querySelector('.shop-partner-entry')?.click() })
  await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw')), null, { timeout: 8000, polling: 100 }); await sleep(350)
  let partnerCats = await page.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length)
  if (partnerCats === 0) { await page.evaluate(() => { (document.querySelector('.shop-partner-view .pw-back-categories') || document.querySelector('.shop-partner-view [data-action="back-categories"]'))?.click() }); await waitFor(page, async () => page.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length > 0), { timeout: 4000, interval: 80 }); await sleep(250); partnerCats = await page.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length) }
  const shopPartner = await page.evaluate(() => ({ cats: document.querySelectorAll('.shop-partner-view .pw-cat').length, legacyCat: document.querySelectorAll('.shop-partner-view .pw-cat[data-category="legacy"]').length, hasLegacyWord: /旧件|旧款/.test(document.querySelector('.shop-partner-view .pw')?.innerText || ''), dock: document.querySelector('.shop-partner-view .pw-dock')?.innerText.replace(/\s+/g, ' ').trim() })); await S('shop-partner')

  await chk(`X215-R1-S04-${tag}`, 'S04 商店购买：43 按钮均不可重复购买、无数量层；80 金币徽章直购扣款/入库/使用中；伙伴单品 14 分类 205 件无旧件', (assert, item) => {
    item.detail = { before: s04before, after: s04after, partnerCats, shopPartner }
    assert(s04before.btnCount === 43 && s04before.repeatTrue === 0 && s04before.repeatFalse === 43, `43 个购买按钮全部 data-repeatable=false（${s04before.btnCount}/${s04before.repeatFalse}）`, { n: s04before.btnCount, t: s04before.repeatTrue, f: s04before.repeatFalse })
    assert(s04before.hasQtyText === false, '商店内无“数量”字样/可重复商品', s04before.hasQtyText)
    assert(s04before.btnText === '80 金币' && s04before.repeatable === 'false', '首徽章按钮 80 金币且不可重复', { text: s04before.btnText, rep: s04before.repeatable })
    assert(s04after.coins === 1200 && s04before.coins === 1280, `扣款 80：1280→1200（${s04before.coins}→${s04after.coins}）`, { before: s04before.coins, after: s04after.coins })
    assert(s04after.badges.join(',') === 'badge_castle', '徽章 badge_castle 入库', s04after.badges)
    assert(s04after.qtyMask === false && s04after.qtyPanel === false, '唯一商品不出现数量确认层', { mask: s04after.qtyMask, panel: s04after.qtyPanel })
    assert(s04after.btnText === '使用中' && /is-owned/.test(s04after.btnCls) && /is-active/.test(s04after.btnCls) && s04after.btnBg === 'rgb(236, 253, 245)', '按钮变“使用中”浅绿（is-owned is-active rgb(236,253,245)）', s04after)
    assert(partnerCats === 14 && shopPartner.legacyCat === 0 && shopPartner.hasLegacyWord === false, '商店伙伴视图 14 个分类且无 legacy/旧件', { partnerCats, shopPartner })
    assert(/余额 1200 金币/.test(shopPartner.dock || '') && /完成/.test(shopPartner.dock || ''), '伙伴视图 dock 显示余额 1200 金币与完成', shopPartner.dock)
  })
  // ===== GAME Q03 + Q04 =====
  await freshPage()
  await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12, totalAnswered: 128, totalCorrect: 96 })
  await open(page, '#/packageQuiz/game/game?mode=daily')
  await page.waitForFunction(() => Boolean(document.querySelector('.question-section') || document.querySelector('.option-item') || document.querySelector('.judge-option') || document.querySelector('.fill-input') || document.querySelector('.story-overlay')), null, { timeout: 30000, polling: 100 })
  await sleep(400)
  let q03 = null; let attempts = 0
  for (let tries = 0; tries < 10 && !q03; tries += 1) {
    attempts += 1
    const kind = await page.evaluate(() => { if (document.querySelector('.story-overlay')) return 'story'; if (document.querySelector('.option-item')) return 'choice'; if (document.querySelector('.judge-option')) return 'judge'; if (document.querySelector('.fill-input input')) return 'fill'; if (document.querySelector('.submit-btn')) return 'submit'; return 'none' })
    if (kind === 'story') { await page.evaluate(() => { (document.querySelector('.story-start-btn') || document.querySelector('.story-skip-btn'))?.click() }); await sleep(450); continue }
    if (kind === 'none') { await sleep(400); continue }
    if (kind === 'choice') await page.evaluate(() => { document.querySelector('.option-item')?.click() })
    else if (kind === 'judge') await page.evaluate(() => { document.querySelector('.judge-option')?.click() })
    else if (kind === 'fill') { await page.evaluate(() => { const input = document.querySelector('.fill-input input'); if (input) { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(input, '不对的答案xyz'); input.dispatchEvent(new Event('input', { bubbles: true })) } }); await sleep(100); await page.evaluate(() => { document.querySelector('.submit-btn')?.click() }) }
    else await page.evaluate(() => { document.querySelector('.submit-btn')?.click() })
    const got = await waitFor(page, async () => (await page.locator('.result-section').count()) > 0, { timeout: 8000, interval: 80 })
    if (!got) continue
    await sleep(180)
    const m = await page.evaluate(({ rectExpr }) => {
      const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
      const wrong = document.querySelector('.option-item.wrong'); const judgeWrong = document.querySelector('.judge-option.wrong'); const tip = document.querySelector('.companion-tip'); const line = document.querySelector('.result-line'); const mark = document.querySelector('.result-mark'); const rtext = document.querySelector('.result-text')
      const isWrong = /回答错误/.test(rtext?.textContent || '')
      if (!isWrong) return { wrongAnswer: false }
      const wl = wrong?.querySelector('.option-label'); const wt = wrong?.querySelector('.option-text')
      return { wrongAnswer: true, kind: wrong ? 'choice' : judgeWrong ? 'judge' : 'other', doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, correctBlock: document.querySelectorAll('.correct-answer').length, wrong: wrong ? { cls: wrong.className, border: cs(wrong, 'borderTopColor'), bg: cs(wrong, 'backgroundColor'), labelBg: wl ? cs(wl, 'backgroundColor') : null, labelColor: wl ? cs(wl, 'color') : null, textColor: wt ? cs(wt, 'color') : null } : null, judgeWrong: judgeWrong ? { border: cs(judgeWrong, 'borderTopColor'), bg: cs(judgeWrong, 'backgroundColor') } : null, line: line ? { text: line.innerText.replace(/\s+/g, ' ').trim(), display: cs(line, 'display'), h: +line.getBoundingClientRect().height.toFixed(1) } : null, mark: mark ? { text: mark.textContent.trim(), borderColor: cs(mark, 'borderTopColor'), borderW: cs(mark, 'borderTopWidth'), bg: cs(mark, 'backgroundColor'), color: cs(mark, 'color'), w: +mark.getBoundingClientRect().width.toFixed(1), h: +mark.getBoundingClientRect().height.toFixed(1) } : null, rtext: rtext ? { text: rtext.textContent.replace(/\s+/g, ' ').trim(), font: cs(rtext, 'fontSize'), color: cs(rtext, 'color') } : null, tip: tip ? { text: tip.textContent.trim(), cls: tip.className, bg: cs(tip, 'backgroundColor'), color: cs(tip, 'color'), borderLeft: cs(tip, 'borderLeftColor'), borderLeftW: cs(tip, 'borderLeftWidth'), font: cs(tip, 'fontSize') } : null, explanationTitle: (() => { const e = document.querySelector('.explanation-title'); return e ? { text: e.textContent.trim(), color: cs(e, 'color'), font: cs(e, 'fontSize') } : null })(), resultH: +(document.querySelector('.result-section')?.getBoundingClientRect().height || 0).toFixed(1), resultText: document.querySelector('.result-section')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 260) }
    }, { rectExpr })
    if (m.wrongAnswer) { q03 = { ...m, attempts }; await S('game-wrong'); break }
    await page.evaluate(() => { (document.querySelector('.answer-footer .next-btn') || document.querySelector('.next-btn'))?.click() }); await sleep(900)
    await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.question-section') && !document.querySelector('.answer-footer'))), { timeout: 8000, interval: 100 })
  }

  await chk(`X215-R1-Q03-${tag}`, 'Q03 答错反馈：无独立正确答案块、单行红叉+正确答案 18px、错项红描边/字母红、鼓励条中性色、解析标题品牌紫', (assert, item) => {
    item.detail = { attempts, q03 }
    assert(q03 && q03.wrongAnswer, '命中答错结果页', !!q03)
    if (!q03) return
    assert(q03.doc.sw === q03.doc.inner, '答题页无横向溢出', q03.doc)
    assert(q03.correctBlock === 0, '.correct-answer 独立块数量 0（正确答案并入一行）', q03.correctBlock)
    assert(q03.line && q03.line.display === 'flex' && /^✗ 回答错误 · 正确答案：/.test(q03.line.text), `结果行单行 flex“✗ 回答错误 · 正确答案：…”（${q03.line?.text}）`, q03.line)
    assert(q03.rtext && q03.rtext.font === '18px' && q03.rtext.color === 'rgb(31, 41, 55)', `结果文案 18px rgb(31,41,55)（${q03.rtext?.font} ${q03.rtext?.color}）`, q03.rtext)
    assert(q03.mark && q03.mark.text === '✗' && q03.mark.bg === 'rgba(0, 0, 0, 0)' && q03.mark.borderColor === 'rgb(185, 28, 28)' && (q03.mark.borderW === '1.5px' || q03.mark.borderW === '1px'), `叉号透明底 + 红描边 rgb(185,28,28)（CSS 1.5px，计算值 ${q03.mark?.borderW}）`, q03.mark)
    if (q03.kind === 'choice') {
      assert(q03.wrong && q03.wrong.border === 'rgb(185, 28, 28)' && q03.wrong.bg === 'rgb(254, 242, 242)' && q03.wrong.labelBg === 'rgb(185, 28, 28)' && q03.wrong.labelColor === 'rgb(255, 255, 255)' && q03.wrong.textColor === 'rgb(31, 41, 55)', '错误选项红描边/浅红底 rgb(254,242,242)/字母圆红底白字', q03.wrong)
    }
    assert(q03.tip && q03.tip.text === '看看解析，下一题再试' && /tone-bad/.test(q03.tip.cls) && q03.tip.bg === 'rgb(249, 250, 251)' && q03.tip.color === 'rgb(89, 97, 115)' && q03.tip.borderLeft === 'rgba(0, 0, 0, 0)' && q03.tip.borderLeftW === '4px', '鼓励条中性底 rgb(249,250,251)/字 rgb(89,97,115)/左框透明', q03.tip || { note: 'companion-tip 2.6s 内未捕获', resultText: q03.resultText })
    assert(q03.explanationTitle && q03.explanationTitle.text === '📖 解析' && q03.explanationTitle.color === 'rgb(90, 103, 216)', '解析标题品牌紫 rgb(90,103,216)', q03.explanationTitle)
  })

  await freshPage()
  await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12 })
  await open(page, `#/packageQuiz/game/game?mode=level&subject=history&levelId=1-1&chapter=${encodeURIComponent('第1课')}&volume=upper`)
  const storyShown = await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.story-overlay'))), { timeout: 15000, interval: 100 })
  await sleep(500); if (storyShown) await S('story')
  const story1 = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const o = document.querySelector('.story-overlay'); if (!o) return { found: false, hash: location.hash, text: document.body.innerText.replace(/\s+/g, ' ').trim().slice(0, 160) }
    const clues = [...document.querySelectorAll('.story-clue')].map((c) => ({ text: c.textContent.trim().slice(0, 20), display: cs(c, 'display'), h: +c.getBoundingClientRect().height.toFixed(1), visible: c.getBoundingClientRect().height > 0 }))
    const tog = document.querySelector('.story-clues-toggle'); const st = document.querySelector('.story-start-btn'); const sk = document.querySelector('.story-skip-btn'); const tx = document.querySelector('.story-text')
    return { found: true, doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, overlayBg: cs(o, 'backgroundColor'), blur: cs(o, 'backdropFilter') || cs(o, '-webkit-backdrop-filter') || cs(o, 'webkitBackdropFilter'), z: cs(o, 'zIndex'), text: tx ? { font: cs(tx, 'fontSize'), lh: cs(tx, 'lineHeight'), len: tx.textContent.trim().length } : null, clues, clueCount: clues.length, visibleClues: clues.filter((c) => c.visible).length, toggle: tog ? { text: tog.innerText.replace(/\s+/g, ' ').trim(), h: +tog.getBoundingClientRect().height.toFixed(1) } : null, start: st ? { text: st.innerText.trim(), h: +st.getBoundingClientRect().height.toFixed(1) } : null, skip: sk ? { text: sk.innerText.trim(), h: +sk.getBoundingClientRect().height.toFixed(1) } : null }
  }, { rectExpr })
  if (storyShown) {
    await page.evaluate(() => { document.querySelector('.story-clues-toggle')?.click() }); await sleep(400); await S('story-clues')
    story1.expanded = await page.evaluate(() => ({ visible: [...document.querySelectorAll('.story-clue')].filter((c) => c.getBoundingClientRect().height > 0).length, total: document.querySelectorAll('.story-clue').length, toggleText: document.querySelector('.story-clues-toggle')?.innerText.replace(/\s+/g, ' ').trim(), overlayOpen: Boolean(document.querySelector('.story-overlay')) }))
    await page.evaluate(() => { document.querySelector('.story-start-btn')?.click() }); await sleep(900)
    story1.dismissed = await page.evaluate(() => ({ overlay: Boolean(document.querySelector('.story-overlay')), question: Boolean(document.querySelector('.question-section') || document.querySelector('.option-item') || document.querySelector('.judge-option')), doc: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth }))
  } else story1.expanded = null

  await chk(`X215-R1-Q04-${tag}`, 'Q04 剧情引子：遮罩 rgba(17,24,39,.68)+blur(3px) z9998、正文 17/29、线索默认 1/3 可展开收起、开始46/跳过44、关闭进答题', (assert, item) => {
    item.detail = { storyShown, story1 }
    assert(storyShown && story1.found, 'LEVEL 1-1 显示剧情引子遮罩', { storyShown, hash: story1.hash })
    if (!story1.found) return
    assert(story1.overlayBg === 'rgba(17, 24, 39, 0.68)' && /blur\(3px\)/.test(story1.blur || '') && story1.z === '9998', `遮罩 rgba(17,24,39,0.68) + blur(3px) + z-index 9998（${story1.overlayBg} / ${story1.blur} / ${story1.z}）`, { bg: story1.overlayBg, blur: story1.blur, z: story1.z })
    assert(story1.doc.sw === story1.doc.inner, '引子层无横向溢出', story1.doc)
    assert(story1.text && story1.text.font === '17px' && story1.text.lh === '29px' && story1.text.len > 10, `正文 17px/29px（${story1.text?.font}/${story1.text?.lh}）`, story1.text)
    assert(story1.clueCount === 3 && story1.visibleClues === 1, `线索共 3 条默认仅展示第 1 条（${story1.visibleClues}/${story1.clueCount}）`, story1.clues)
    assert(story1.toggle && /查看线索（共 3 条）/.test(story1.toggle.text) && story1.toggle.h === 44, `线索按钮“查看线索（共 3 条）”高 44（${story1.toggle?.text} ${story1.toggle?.h}）`, story1.toggle)
    assert(story1.start && story1.start.text === '开始答题' && story1.start.h === 46, `开始答题按钮高 46（${story1.start?.h}）`, story1.start)
    assert(story1.skip && story1.skip.text === '跳过' && story1.skip.h === 44, `跳过按钮高 44（${story1.skip?.h}）`, story1.skip)
    assert(story1.expanded && story1.expanded.visible === 3 && story1.expanded.total === 3 && /收起线索/.test(story1.expanded.toggleText || '') && story1.expanded.overlayOpen, '点“查看线索”展开 3/3 且按钮变“收起线索”', story1.expanded)
    assert(story1.dismissed && !story1.dismissed.overlay && story1.dismissed.question && story1.dismissed.doc <= 0, '点“开始答题”关闭遮罩并进入答题', story1.dismissed)
  })
  // ===== COLLECTION K03 =====
  await freshPage()
  await seed(page, { coins: 260, collectionOwned: ['his-001'], fragments: 0, exclusive: {} })
  await open(page, '#/packageQuiz/collection/collection')
  await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell')), null, { timeout: 30000, polling: 100 }); await sleep(550); await S('collection')
  const k03 = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const all = [...document.querySelectorAll('.collection-cell')]
    const cells = all.slice(0, 12).map((c) => { const n = c.querySelector('.collection-name'); const r = c.querySelector('.collection-rarity'); return { cls: c.className, locked: c.classList.contains('is-locked'), rect: rect(c), name: n ? { text: n.textContent.trim(), font: cs(n, 'fontSize'), lh: cs(n, 'lineHeight'), h: +n.getBoundingClientRect().height.toFixed(1), color: cs(n, 'color'), sw: n.scrollWidth, cw: n.clientWidth, ws: cs(n, 'whiteSpace'), ov: cs(n, 'overflow'), ell: cs(n, 'textOverflow'), over: n.scrollWidth - n.clientWidth } : null, rarity: r ? { text: r.textContent.trim(), font: cs(r, 'fontSize'), lh: cs(r, 'lineHeight'), h: +r.getBoundingClientRect().height.toFixed(1), color: cs(r, 'color') } : null, imgs: c.querySelectorAll('img, uni-image, image').length } })
    const pitch = cells.length > 5 ? +(cells[5].rect.y - cells[0].rect.y).toFixed(1) : null
    return { doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, totalCells: all.length, headH: +document.querySelector('.collection-head')?.getBoundingClientRect().height.toFixed(1), firstRowY: cells.slice(0, 5).map((c) => c.rect.y), cellH: cells[0]?.rect.h, pitch, rowGap: pitch !== null ? +(pitch - cells[0].rect.h).toFixed(1) : null, cells }
  }, { rectExpr })

  await chk(`X215-R1-K03-${tag}`, 'K03 收藏网格：已获得名称 12/16 #3D3F45 单行省略、稀有度 11/14、未获得统一灰、行距 11.5/10、格高 113.3/103、未获得 0 图', (assert, item) => {
    item.detail = { doc: k03.doc, headH: k03.headH, cellH: k03.cellH, pitch: k03.pitch, rowGap: k03.rowGap, firstRowY: k03.firstRowY, renderedCells: k03.cells.length, cells: k03.cells.slice(0, 3) }
    assert(k03.doc.sw === k03.doc.inner, '收藏页无横向溢出', k03.doc)
    assert(k03.headH === 121, `页头高 121（${k03.headH}）`, k03.headH)
    assert(new Set(k03.firstRowY).size === 1 && k03.firstRowY.length === 5, '5 列首排对齐', k03.firstRowY)
    const expH = vp.width === 430 ? 113.3 : 103
    const expGap = vp.width === 430 ? 11.5 : 10
    assert(Math.abs(k03.cellH - expH) <= 1, `整格高≈${expH}（实测 ${k03.cellH}）`, k03.cellH)
    assert(Math.abs(k03.rowGap - expGap) <= 1, `网格行距≈${expGap}（实测 ${k03.rowGap}）`, k03.rowGap)
    const got = k03.cells.find((c) => !c.locked); const locked = k03.cells.filter((c) => c.locked)
    assert(got && got.name.font === '12px' && got.name.lh === '16px' && got.name.h === 16 && got.name.color === 'rgb(61, 63, 69)', '已获得名称 12px/16px 高 16 rgb(61,63,69)', got?.name)
    assert(got && got.name.ell === 'ellipsis' && got.name.ov === 'hidden' && got.name.over <= 0, '已获得名称单行省略且不溢出', got?.name)
    assert(got && got.rarity.font === '11px' && got.rarity.lh === '14px' && got.rarity.color === 'rgb(111, 114, 108)', '已获得稀有度 11px/14px rgb(111,114,108)', got?.rarity)
    assert(k03.cells.length >= 8 && locked.length === k03.cells.length - 1 && locked.every((c) => c.name.text === '未发现' && c.name.color === 'rgb(125, 128, 125)' && c.rarity.text === '专属残片 0' && c.rarity.color === 'rgb(125, 128, 125)' && c.rarity.font === '11px' && c.rarity.lh === '14px'), '未获得统一 rgb(125,128,125)（未发现 / 专属残片 0 11px/14）', locked.slice(0, 3))
    assert(locked.every((c) => c.imgs === 0), '未获得卡图片数 0', locked.map((c) => c.imgs))
  })

  // ===== ACHIEVEMENTS A03 + A01 =====
  await freshPage()
  await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12, totalAnswered: 128, totalCorrect: 96 })
  await open(page, '#/packageQuiz/achievements/achievements')
  await page.waitForFunction(() => Boolean(document.querySelector('.achievement-overlay') || document.querySelector('.filter-primary')), null, { timeout: 30000, polling: 100 }); await sleep(700); await S('ach-initial')
  const a03read = () => page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const ov = document.querySelector('.achievement-overlay')
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const store = pinia._s.get('game')
    if (!ov) return { overlay: false, storeAch: (store.achievements || []).length, hash: location.hash, wall: Boolean(document.querySelector('.filter-primary')) }
    const items = [...ov.querySelectorAll('.summary-item')].map((e) => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 24))
    const btns = [...ov.querySelectorAll('.continue-btn, .skip-btn')].map((b) => ({ text: b.innerText.replace(/\s+/g, ' ').trim(), cls: b.className, h: +b.getBoundingClientRect().height.toFixed(1), rect: rect(b) }))
    const close = ov.querySelector('.unlock-close')
    return { overlay: true, title: ov.querySelector('.unlock-title')?.textContent.trim(), text: ov.innerText.replace(/\s+/g, ' ').trim().slice(0, 260), summaryMode: Boolean(ov.querySelector('.summary-list')), items, listCount: items.length, moreText: ov.querySelector('.summary-more')?.textContent.trim() || null, btns, close: close ? rect(close) : null, storeAch: (store.achievements || []).length, hash: location.hash }
  }, { rectExpr })
  const a03init = await a03read()
  await page.evaluate(() => { document.querySelector('.achievement-overlay .continue-btn')?.click() }); await sleep(700); await S('ach-main')
  const a03afterAccept = await a03read()
  // 重置成就后重载，验证“查看成就墙”按钮
  await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const g = pinia._s.get('game'); g.achievements = []; g.achievementRewardPaid = []; g.achievementItemRewardPaid = []; g.achievementRewardVersion = 2; g.saveToStorage() })
  await open(page, '#/packageQuiz/achievements/achievements')
  await page.waitForFunction(() => Boolean(document.querySelector('.achievement-overlay') || document.querySelector('.filter-primary')), null, { timeout: 30000, polling: 100 }); await sleep(650)
  await page.evaluate(() => { document.querySelector('.achievement-overlay .skip-btn')?.click() }); await sleep(650)
  const a03afterWall = await a03read()
  // 单枚成就：独立上下文
  const ctx2 = await newContext(browser, { width: vp.width, height: vp.height, dpr: vp.dpr })
  const p2 = await ctx2.newPage(); await instrumentContexts(p2); round.attachListeners(p2, round)
  await seed(p2, { coins: 0, totalAnswered: 1, totalCorrect: 1, studyDays: 0, level: 1, exp: 0, achievements: ['timeline_first', 'timeline_10'], streakDays: 0, maxCombo: 0, lastStudyDate: null })
  await open(p2, '#/packageQuiz/achievements/achievements')
  await p2.waitForFunction(() => Boolean(document.querySelector('.achievement-overlay') || document.querySelector('.filter-primary')), null, { timeout: 30000, polling: 100 }); await sleep(600)
  await shot(p2, `c215-${tag}-ach-single.png`)
  const single = await p2.evaluate(({ rectExpr }) => { const rect = eval(rectExpr); const ov = document.querySelector('.achievement-overlay'); if (!ov) return { visible: false }; const nxt = ov.querySelector('[data-action="unlock-next"], .continue-btn'); const close = ov.querySelector('.unlock-close'); return { visible: true, summaryMode: Boolean(ov.querySelector('.summary-list')), title: ov.querySelector('.unlock-title')?.textContent.trim(), name: ov.querySelector('.achievement-name')?.textContent.trim(), desc: ov.querySelector('.achievement-desc')?.textContent.trim() || null, next: nxt ? { text: nxt.innerText.replace(/\s+/g, ' ').trim(), h: +nxt.getBoundingClientRect().height.toFixed(1) } : null, close: close ? rect(close) : null, text: ov.innerText.replace(/\s+/g, ' ').trim().slice(0, 160) } }, { rectExpr })
  await p2.evaluate(() => { document.querySelector('.achievement-overlay [data-action="unlock-next"], .achievement-overlay .continue-btn')?.click() }); await sleep(450)
  const singleAfter = await p2.evaluate(() => ({ overlay: Boolean(document.querySelector('.achievement-overlay')), wall: Boolean(document.querySelector('.filter-primary')) }))
  await ctx2.close()

  await chk(`X215-R1-A03-${tag}`, 'A03 成就庆祝层：默认 12 枚批量摘要（5+7更多）、关闭 44、全部收下写入 store、查看成就墙停留、单枚保留逐条样式', (assert, item) => {
    item.detail = { init: a03init, afterAccept: a03afterAccept, afterWall: a03afterWall, single, singleAfter }
    assert(a03init.overlay && a03init.summaryMode === true && a03init.title === '成就解锁', '默认种子触发批量成就解锁摘要层', { overlay: a03init.overlay, summaryMode: a03init.summaryMode, title: a03init.title })
    assert(/获得 12 枚成就/.test(a03init.text || '') && /展示前 5 枚，完整列表见成就墙/.test(a03init.text || ''), '摘要文案“获得 12 枚成就 / 展示前 5 枚，完整列表见成就墙”', a03init.text)
    assert(a03init.listCount === 6 && a03init.items.length === 6 && /\+7 更多/.test(a03init.items[5] || '') && a03init.items.slice(0, 5).every((t) => !/更多/.test(t)), '展示 5 枚 + “+7 更多”（共 6 项）', a03init.items)
    assert(a03init.close && a03init.close.w === 44 && a03init.close.h === 44, '关闭按钮 44×44', a03init.close)
    const cont = a03init.btns.find((b) => /全部收下/.test(b.text)); const wall = a03init.btns.find((b) => /查看成就墙/.test(b.text))
    const expCont = vp.width === 430 ? 63.9 : 55.8; const expWall = vp.width === 430 ? 57 : 49.9
    assert(cont && Math.abs(cont.h - expCont) <= 1 && wall && Math.abs(wall.h - expWall) <= 1, `按钮高 全部收下≈${expCont}/查看成就墙≈${expWall}（实测 ${cont?.h}/${wall?.h}）`, a03init.btns)
    assert(a03init.storeAch === 12, '解锁 12 枚写入 store.achievements', a03init.storeAch)
    assert(a03afterAccept.overlay === false && a03afterAccept.storeAch === 12 && a03afterAccept.hash === '#/packageQuiz/achievements/achievements' && a03afterAccept.wall, '点“全部收下”关闭、12 枚保留并停留成就墙', a03afterAccept)
    assert(a03afterWall.overlay === false && a03afterWall.wall && a03afterWall.storeAch === 12, '点“查看成就墙”关闭并停留成就墙', a03afterWall)
    assert(single.visible && single.summaryMode === false && single.name === '初出茅庐' && /完成首次答题/.test(single.desc || '') && single.next && single.next.text === '继续探索' && single.next.h >= 50 && single.next.h <= 66, '单枚成就保留逐条样式（初出茅庐/完成首次答题/继续探索）', single)
    assert(singleAfter.overlay === false && singleAfter.wall, '单枚点“继续探索”后关闭并显示成就墙', singleAfter)
  })

  // A01 主筛选 + 第二行 chips + 切换分支
  const a01init = await page.evaluate(({ rectExpr }) => {
    const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
    const chips = [...document.querySelectorAll('.primary-chip')].map((e) => ({ text: e.innerText.replace(/\s+/g, ' ').trim(), name: e.querySelector('.primary-chip-name')?.textContent.trim(), count: e.querySelector('.primary-chip-count')?.textContent.trim() || null, series: e.getAttribute('data-series'), active: e.classList.contains('active'), rect: rect(e), font: cs(e, 'fontSize') }))
    const inner = document.querySelector('.rail-inner'); const rail = document.querySelector('.series-rail'); const wrap = document.querySelector('.series-rail-wrap'); const fade = document.querySelector('.rail-fade'); const scroller = rail ? [...rail.querySelectorAll('*')].find((e) => ['auto', 'scroll'].includes(getComputedStyle(e).overflowX)) : null; let maxScroll = 0; if (scroller) { scroller.scrollLeft = 220; maxScroll = scroller.scrollLeft; scroller.scrollLeft = 0 }
    const seriesChips = [...document.querySelectorAll('.rail-inner .series-chip')].map((e) => ({ text: e.innerText.replace(/\s+/g, ' ').trim().slice(0, 14), h: +e.getBoundingClientRect().height.toFixed(1) }))
    return { doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, chips, rail: scroller ? { sw: scroller.scrollWidth, cw: scroller.clientWidth, rect: rect(scroller), cls: String(scroller.className).slice(0, 50), maxScroll } : null, inner: inner ? { w: +inner.getBoundingClientRect().width.toFixed(1), sw: inner.scrollWidth, cw: inner.clientWidth } : null, wrap: rect(wrap), fade: fade ? { rect: rect(fade), opacity: cs(fade, 'opacity'), display: cs(fade, 'display') } : null, seriesChatCount: seriesChips.length, seriesChipH: seriesChips.slice(0, 3).map((c) => c.h), seriesCards: document.querySelectorAll('.series-card').length }
  }, { rectExpr })
  const a01click = (series) => page.evaluate((s) => { document.querySelector(`.primary-chip[data-series="${s}"]`)?.click() }, series)
  await a01click('recent'); await sleep(650); await S('ach-recent')
  const a01recent = await page.evaluate(() => ({ active: document.querySelector('.primary-chip.active')?.getAttribute('data-series'), focusItems: document.querySelectorAll('.focus-item').length, seriesCards: document.querySelectorAll('.series-card').length, panelSub: document.querySelector('.panel-sub')?.textContent.trim() || null }))
  await a01click('unlocked'); await sleep(650)
  const a01unlocked = await page.evaluate(() => ({ active: document.querySelector('.primary-chip.active')?.getAttribute('data-series'), focusItems: document.querySelectorAll('.focus-item').length, seriesCards: document.querySelectorAll('.series-card').length, panelSub: document.querySelector('.panel-sub')?.textContent.trim() || null }))

  await chk(`X215-R1-A01-${tag}`, 'A01 成就墙筛选：主筛选 3 枚、第二行 31 枚 chips 横滑+16px 渐隐、最近可拿/已获得切换结果正确', (assert, item) => {
    item.detail = { init: a01init, recent: a01recent, unlocked: a01unlocked }
    assert(a01init.doc.sw === a01init.doc.inner, '成就页无横向溢出', a01init.doc)
    assert(a01init.chips.length === 3 && a01init.chips.map((c) => c.name).join(',') === '全部系列,最近可拿,已获得', '主筛选 3 枚：全部系列/最近可拿/已获得', a01init.chips.map((c) => c.text))
    assert(a01init.chips.every((c) => c.rect.h === 36) && new Set(a01init.chips.map((c) => c.rect.y)).size === 1, '主筛选同一行且高 36', a01init.chips.map((c) => [c.rect.y, c.rect.h]))
    const wExp = vp.width === 430 ? 127.3 : 109
    assert(a01init.chips.every((c) => Math.abs(c.rect.w - wExp) <= 1.5), `主筛选各宽≈${wExp}（${a01init.chips.map((c) => c.rect.w)}）`, a01init.chips.map((c) => c.rect.w))
    assert(a01init.chips[0].count === null && a01init.chips[2].count === '12' && Number(a01init.chips[1].count) > 0, '全部系列无计数、已获得 12、最近可拿有计数', a01init.chips.map((c) => [c.name, c.count]))
    const recentN = Number(a01init.chips[1].count)
    assert(a01init.seriesChatCount === 31, `第二行 31 个系列 chip（${a01init.seriesChatCount}）`, a01init.seriesChatCount)
    const chipH = vp.width === 430 ? 36.7 : 32
    assert(a01init.seriesChipH.every((h) => Math.abs(h - chipH) <= 0.6), `第二行 chip 高≈${chipH}（${a01init.seriesChipH}）`, a01init.seriesChipH)
    const innerExp = vp.width === 430 ? 3439.2 : 3012.7
    const wrapExp = vp.width === 430 ? 358 : 303
    assert(a01init.inner && Math.abs(a01init.inner.w - innerExp) <= 2, `横向内容宽≈${innerExp}（${a01init.inner?.w}）`, a01init.inner)
    assert(a01init.rail && a01init.rail.sw > a01init.rail.cw && Math.abs(a01init.rail.sw - innerExp) <= 5 && a01init.rail.maxScroll > 0 && a01init.wrap && Math.abs(a01init.wrap.w - wrapExp) <= 1.5, `页签内可横滑（${a01init.rail?.sw}>${a01init.rail?.cw}，scrollLeft 实测 ${a01init.rail?.maxScroll}），可视宽≈${wrapExp}（${a01init.wrap?.w}）`, { rail: a01init.rail, wrap: a01init.wrap })
    assert(a01init.fade && Math.abs(a01init.fade.rect.w - 16) <= 0.5 && Math.abs(a01init.fade.rect.right - vp.width) <= 1 && Number(a01init.fade.opacity) > 0, '右缘 16px 渐隐（.rail-fade）', a01init.fade)
    assert(a01init.seriesCards === 31, '全部系列总览 31 张系列卡', a01init.seriesCards)
    assert(a01recent.active === 'recent' && a01recent.seriesCards === 0 && a01recent.focusItems === recentN, `最近可拿显示 ${recentN} 项且无系列卡（实测 ${a01recent.focusItems}）`, a01recent)
    assert(a01unlocked.active === 'unlocked' && a01unlocked.seriesCards === 0 && a01unlocked.focusItems === 12, `已获得显示 12 枚且无系列卡（实测 ${a01unlocked.focusItems}）`, a01unlocked)
  })

  await ctx.close()
}
const saved = saveRound(round, 'r215c')
console.log('counts', JSON.stringify(round.counts))
console.log('failedTests', round.checks.filter((c) => !c.passed).map((c) => ({ id: c.id, failures: c.failures })))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(round.counts.failedAssertions ? 2 : 0)
