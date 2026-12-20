/** beta.14 复验第一轮（B）：Q01/Q02/Q04/X04 答题页、K01/K02/K04/K05/K06 收藏、QA-B13-01 toast 四层、X01 字号扫描 */
import fs from 'node:fs'
import path from 'node:path'
import {
  ensureServer, launchBrowser, createRound, newContext, instrumentContexts, waitFor, shot, saveRound, sleep
} from './lib.mjs'

const round = createRound('r215b')
const log = (...a) => console.error('[r1b]', ...a)
await ensureServer()
const browser = await launchBrowser()
const BASE = `http://127.0.0.1:${process.env.QA_PORT || 8977}`
const rectExpr = `(el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) } }`
const PROFILES = [
  { name: '430x932-dpr2', width: 430, height: 932, dpr: 2 },
  { name: '375x812-dpr2', width: 375, height: 812, dpr: 2 },
  { name: '430x932-dpr3', width: 430, height: 932, dpr: 3 }
]
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }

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
    game.challengeStars = {}; game.completedChapters = []; game.readEvents = []; game.masteredQuestionIds = []; game.questionStats = {}; game.cardReview = {}
    user.nickname = c.nickname || '星芽同学'; user.level = c.level ?? 3; user.exp = c.exp ?? 180; user.coins = c.coins ?? 260
    user.studyDays = c.studyDays ?? 12; user.totalAnswered = c.totalAnswered ?? 128; user.totalCorrect = c.totalCorrect ?? 96
    user.lastStudyDate = c.lastStudyDate === undefined ? null : c.lastStudyDate
    user.ownedBadges = c.ownedBadges || []; user.activeBadge = c.activeBadge || ''; user.ownedAvatars = c.ownedAvatars || []; user.avatar = c.avatar || ''
    user.companionOutfits = c.outfits || { owned: ['history-glasses', 'top-robe'], layers: { glasses: 'history-glasses', top: 'top-robe' } }
    user.companionCollection = { owned: c.collectionOwned || [], fragments: c.fragments ?? 0, exclusive: c.exclusive || {}, weekly: user.companionCollection?.weekly || {} }
    const mood = user.companionMood || {}
    user.companionMood = { ...mood, date: today, value: c.mood ?? 60, feeds: c.feeds ?? 0 }
    const exp = user.companionExpedition || {}
    user.companionExpedition = { ...exp, date: today, freeUsed: 0, paidUsed: 0 }
    user.companionExp = c.companionExp ?? 0; user.companionLevel = c.companionLevel ?? 1
    if (game.saveToStorage) game.saveToStorage()
    if (user.saveToStorage) user.saveToStorage()
  }, { c: cfg, today })
  await sleep(250)
}
async function open(page, hash) { await page.goto(`${BASE}/?t=${Date.now()}${hash}`, { waitUntil: 'commit', timeout: 30000 }) }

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
  let ancestorZ = 0; let cur = toast
  while (cur && cur !== document.body) { const z = parseInt(getComputedStyle(cur).zIndex, 10); if (Number.isFinite(z)) ancestorZ = Math.max(ancestorZ, z); cur = cur.parentElement }
  const overlayZ = Array.from(document.querySelectorAll('.pw-modal-mask, .shop-layer-mask, .shop-layer, .collection-mask, .exchange-mask, .companion-rules-mask, .collection-rules-mask')).map((el) => ({ cls: el.className, z: parseInt(getComputedStyle(el).zIndex, 10) || 0 }))
  return { label, found: true, text: (toast.textContent || '').trim(), cls: toast.className, zIndex: c.zIndex, opacity: c.opacity, display: c.display, pointerEvents: c.pointerEvents, ancestorZ, rect: { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }, topTag: top ? top.tagName.toLowerCase() + '.' + String(top.className || '').split(/\\s+/).join('.') : null, topmost, visible: r.width > 0 && r.height > 0 && Number(c.opacity) > 0 && c.display !== 'none' && c.visibility !== 'hidden' && topmost, overlayZ, vh: window.innerHeight, vw: window.innerWidth }
}`
async function waitToast(page, { timeout = 4000 } = {}) {
  const ok = await waitFor(page, async () => page.evaluate(() => { const el = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast'); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (el.textContent || '').trim().length > 0 }), { timeout, interval: 50 })
  await sleep(120)
  return ok
}
async function fontScan(page) {
  return page.evaluate(() => {
    const out = []
    const walker = document.createTreeWalker(document.querySelector('#app') || document.body, NodeFilter.SHOW_TEXT)
    const seen = new Set()
    let n
    while ((n = walker.nextNode())) {
      const t = (n.nodeValue || '').replace(/\s+/g, ' ').trim(); if (!t) continue
      const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el)
      if (el.closest('script, style, noscript')) continue
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue
      const fs = parseFloat(cs.fontSize)
      if (fs < 11) out.push({ cls: String((el.className && typeof el.className === 'string' && el.className) || el.parentElement?.className || el.tagName).slice(0, 60), text: t.slice(0, 30), font: cs.fontSize })
    }
    return out
  })
}

for (const profile of PROFILES) {
  const ctx = await newContext(browser, { width: profile.width, height: profile.height, dpr: profile.dpr })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  const S = (n) => shot(page, `r215b-${profile.name}-${n}.png`)
  const glbLog = []
  page.on('request', (r) => { if (/\.glb(\?|$)/i.test(r.url())) glbLog.push(r.url()) })
  log('profile', profile.name)

  // ===== Q01 / Q02 / X04 答题页 =====
  await round.check(`X215-R1-Q01-Q02-${profile.name}`, '答题页：星芽挂件不遮导航、独立台词行、选项锁定 60px/12px、未选项不淡化、页脚安全区', async (assert, item) => {
    await seed(page, { coins: 260 })
    await open(page, '#/packageQuiz/game/game?mode=daily')
    await page.waitForFunction(() => Boolean(document.querySelector('.question-section') || document.querySelector('.story-overlay') || document.querySelector('.option-item') || document.querySelector('.fill-input')), null, { timeout: 30000, polling: 100 })
    await sleep(250)
    for (let i = 0; i < 3; i += 1) {
      const hadStory = await page.evaluate(() => Boolean(document.querySelector('.story-overlay')))
      if (!hadStory) break
      await page.evaluate(() => { const btn = document.querySelector('.story-start-btn') || document.querySelector('.story-skip-btn') || document.querySelector('.story-actions button, .story-actions uni-button'); if (btn) btn.click() })
      await sleep(450)
    }
    const judgeSeen = []
    for (let tries = 0; tries < 8; tries += 1) {
      const kind = await page.evaluate(() => { if (document.querySelector('.option-item')) return 'choice'; if (document.querySelector('.judge-option')) return 'judge'; if (document.querySelector('.fill-input input')) return 'fill'; if (document.querySelector('.submit-btn')) return 'skip'; return 'none' })
      if (kind === 'choice') break
      if (kind === 'none') { await sleep(400); continue }
      if (kind === 'judge') {
        const jm = await page.evaluate(() => { const els = Array.from(document.querySelectorAll('.judge-option')); return els.map((el) => ({ h: +el.getBoundingClientRect().height.toFixed(1), font: getComputedStyle(el).fontSize, text: el.textContent.trim().slice(0, 10) })) })
        judgeSeen.push({ h: jm.map((x) => x.h), font: jm.map((x) => x.font) })
        await page.evaluate(() => { document.querySelector('.judge-option')?.click() })
      } else if (kind === 'fill') {
        await page.evaluate(() => { const input = document.querySelector('.fill-input input'); if (input) { const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(input, '测试'); input.dispatchEvent(new Event('input', { bubbles: true })) } })
        await sleep(100); await page.evaluate(() => { document.querySelector('.submit-btn')?.click() })
      } else await page.evaluate(() => { document.querySelector('.submit-btn')?.click() })
      await waitFor(page, async () => (await page.locator('.answer-footer .next-btn, .next-btn').count()) > 0, { timeout: 10000 })
      await sleep(300)
      await page.evaluate(() => { (document.querySelector('.answer-footer .next-btn') || document.querySelector('.next-btn'))?.click() })
      await sleep(900)
      await waitFor(page, async () => (await page.locator('.question-section').count()) > 0 && (await page.locator('.answer-footer').count()) === 0, { timeout: 10000 })
    }
    const ready = await waitFor(page, async () => (await page.locator('.option-item').count()) > 0, { timeout: 10000 })
    assert(ready, '进入含选择题的题目', ready)
    await sleep(350)
    await S('game-question')
    const before = await page.evaluate(({ PROBE }) => {
      const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) } }
      const opts = Array.from(document.querySelectorAll('.option-item')).map((el) => { const r = el.getBoundingClientRect(); return { y: +r.y.toFixed(1), h: +r.height.toFixed(1), bottom: +r.bottom.toFixed(1) } })
      const nav = document.querySelector('.nav-title'); const nr = nav ? nav.getBoundingClientRect() : null
      const dock = document.querySelector('.companion-dock'); const dr = dock ? dock.getBoundingClientRect() : null
      const overlap = nr && dr ? !(nr.right <= dr.left || dr.right <= nr.left || nr.bottom <= dr.top || dr.bottom <= nr.top) : null
      return {
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
        navTitle: nr ? { x: +nr.left.toFixed(1), y: +nr.top.toFixed(1), right: +nr.right.toFixed(1), bottom: +nr.bottom.toFixed(1), w: +nr.width.toFixed(1), h: +nr.height.toFixed(1) } : null,
        dock: dr ? { x: +dr.left.toFixed(1), y: +dr.top.toFixed(1), right: +dr.right.toFixed(1), bottom: +dr.bottom.toFixed(1), w: +dr.width.toFixed(1), h: +dr.height.toFixed(1) } : null,
        navDockOverlap: overlap,
        dockInsideProgress: dock ? Boolean(dock.closest('.progress-section') || dock.parentElement?.classList.contains('progress-section')) : false,
        mascotCanvas: Boolean(document.querySelector('.companion-dock canvas')),
        progress: rect('.progress-section'), lineRow: rect('.companion-line-row'), lineText: document.querySelector('.companion-line')?.textContent.trim() || '',
        options: opts, gaps: opts.slice(1).map((o, i) => +(o.y - opts[i].bottom).toFixed(1)),
        optRadius: (() => { const el = document.querySelector('.option-item'); return el ? getComputedStyle(el).borderRadius : null })(),
        optPad: (() => { const el = document.querySelector('.option-item'); return el ? getComputedStyle(el).padding : null })(),
        optTextFont: (() => { const el = document.querySelector('.option-text'); return el ? getComputedStyle(el).fontSize : null })(),
        labelCircle: (() => { const el = document.querySelector('.option-label'); const r = el?.getBoundingClientRect(); return r ? { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } : null })(),
        optBg: (() => { const el = document.querySelector('.option-item'); return el ? getComputedStyle(el).backgroundColor : null })(),
        footerPad: (() => { const el = document.querySelector('.answer-footer'); return el ? getComputedStyle(el).padding : null })(),
        gamePadBottom: (() => { const el = document.querySelector('.game'); return el ? getComputedStyle(el).paddingBottom : null })()
      }
    }, { PROBE })
    item.detail = { before, judgeSeen }
    await page.evaluate(() => { document.querySelector('.option-item')?.click() })
    await waitFor(page, async () => (await page.locator('.result-section, .game.has-result').count()) > 0, { timeout: 8000 })
    await sleep(500)
    await S('game-feedback')
    const after = await page.evaluate(() => {
      const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) } }
      const opts = Array.from(document.querySelectorAll('.option-item')).map((el) => { const r = el.getBoundingClientRect(); return { y: +r.y.toFixed(1), h: +r.height.toFixed(1), bottom: +r.bottom.toFixed(1), cls: el.className } })
      const dims = Array.from(document.querySelectorAll('.option-item.dim')).map((el) => ({ opacity: getComputedStyle(el).opacity, bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el.querySelector('.option-text')).color, textFont: getComputedStyle(el.querySelector('.option-text')).fontSize, label: (() => { const l = el.querySelector('.option-label'); const r = l?.getBoundingClientRect(); return r ? { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } : null })() }))
      return {
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
        options: opts, optH: opts.map((o) => o.h), gaps: opts.slice(1).map((o, i) => +(o.y - opts[i].bottom).toFixed(1)), dims,
        result: rect('.result-section'), footer: rect('.answer-footer'),
        footerPad: (() => { const el = document.querySelector('.answer-footer'); return el ? getComputedStyle(el).padding : null })(),
        footerH: (() => { const el = document.querySelector('.answer-footer'); return el ? +el.getBoundingClientRect().height.toFixed(1) : null })(),
        gamePadBottom: (() => { const el = document.querySelector('.game'); return el ? getComputedStyle(el).paddingBottom : null })(),
        resultBottomVsFooter: (() => { const rs = document.querySelector('.result-section'); const ft = document.querySelector('.answer-footer'); if (!rs || !ft) return null; return +(rs.getBoundingClientRect().bottom - ft.getBoundingClientRect().top).toFixed(1) })(),
        gameDocBottom: document.documentElement.scrollHeight - window.innerHeight
      }
    })
    item.detail.after = after
    // Q01
    assert(before.doc.sw === before.doc.inner, '答题页无横向溢出', before.doc)
    assert(before.dock && Math.abs(before.dock.w - 40) <= 1 && Math.abs(before.dock.h - 40) <= 1, `星芽挂件 40×40（实测 ${before.dock?.w}×${before.dock?.h}）`, before.dock)
    assert(before.dock && before.dock.right <= profile.width - 6, '挂件位于进度行右侧（右留白≈8）', before.dock)
    assert(before.navDockOverlap === false, '挂件与导航标题不重叠', { nav: before.navTitle, dock: before.dock })
    assert(before.dockInsideProgress, '挂件嵌入进度行（非固定顶栏）', before.dockInsideProgress)
    assert(before.progress && before.progress.y > (before.navTitle ? before.navTitle.bottom : 0), '进度行位于导航下方', before.progress)
    assert(before.lineRow && Math.abs(before.lineRow.h - 34) <= 2, `独立台词行高≈34（实测 ${before.lineRow?.h}）`, before.lineRow)
    // Q02 作答前
    assert(before.options.length >= 2 && before.options.every((o) => o.h === 60), `作答前选项高度均为 60（${before.options.map((o) => o.h)}）`, before.options)
    assert(before.gaps.every((g) => g === 12), `作答前间距均为 12（${before.gaps}）`, before.gaps)
    assert(before.optTextFont === '15px' && before.labelCircle && before.labelCircle.w === 32 && before.labelCircle.h === 32, '选项文字 15px、字母圆 32px', { f: before.optTextFont, c: before.labelCircle })
    // 作答后
    assert(after.options.length >= 2 && after.options.every((o) => o.h === 60), `作答后选项高度仍为 60（${after.options.map((o) => o.h)}）`, after.options)
    assert(after.gaps.every((g) => g === 12), `作答后间距仍为 12（${after.gaps}）`, after.gaps)
    assert(after.dims.length >= 1, '存在未选项 .option-item.dim', after.dims.length)
    for (const d of after.dims) {
      assert(d.opacity === '1', '未选项 opacity=1（不淡化）', d.opacity)
      assert(d.bg === 'rgb(249, 250, 251)' || d.bg === 'rgb(249, 250, 251)', `未选项浅灰底 rgb(249,250,251)（实测 ${d.bg}）`, d.bg)
      assert(d.color === 'rgb(89, 97, 115)', `未选项文字 #596173（实测 ${d.color}）`, d.color)
      assert(d.label && d.label.w === 32 && d.label.h === 32, '未选项字母圆仍 32px', d.label)
    }
    // X04 / 页脚
    assert(/10px 20px/.test(after.footerPad || before.footerPad || ''), `answer-footer padding 10px 20px…（${after.footerPad}）`, after.footerPad)
    assert(after.footer && after.footerH >= 110 && after.footerH <= 135, `页脚高≈125（实测 ${after.footerH}）`, after.footer)
    // 视口未滚动时可能被固定页脚压住底部；滚到底后检查结果/解析区是否完整露出
    const afterScrolled = await page.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight); return new Promise((r) => setTimeout(() => { const rs = document.querySelector('.result-section'); const ft = document.querySelector('.answer-footer'); r({ scrollY: window.scrollY, maxY: document.documentElement.scrollHeight - window.innerHeight, resultBottom: rs ? +rs.getBoundingClientRect().bottom.toFixed(1) : null, footerTop: ft ? +ft.getBoundingClientRect().top.toFixed(1) : null, diff: rs && ft ? +(rs.getBoundingClientRect().bottom - ft.getBoundingClientRect().top).toFixed(1) : null }) }, 350)) })
    item.detail.afterScrolled = afterScrolled
    assert(afterScrolled.diff !== null && afterScrolled.diff <= 0.5, '滚到底后解析区/结果区不被页脚遮挡', afterScrolled)
    assert(/140px/.test(after.gamePadBottom || '') || parseFloat(after.gamePadBottom) >= 140, `.game.has-result 底部预留 ≥140px（${after.gamePadBottom}）`, after.gamePadBottom)
    if (judgeSeen.length) item.detail.judgeNote = '遇到判断题，见 judgeSeen'
  })

  // ===== K01 / K02 / K04 / K05 / K06 收藏 =====
  await round.check(`X215-R1-K-${profile.name}`, '收藏：页头 121、未获得隐私、已获得大卡 0°/名称20/间距20/关闭44、DPR 缓冲与阴影、上下文释放、残片兑换不足/成功', async (assert, item) => {
    item.detail = {}
    await seed(page, { coins: 260, collectionOwned: ['his-001'], fragments: 0, exclusive: {} })
    await open(page, '#/packageQuiz/collection/collection')
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell')), null, { timeout: 30000, polling: 100 })
    await sleep(450)
    await S('collection-grid')
    const grid = await page.evaluate(({ rectExpr }) => {
      const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
      const cells = Array.from(document.querySelectorAll('.collection-cell')).slice(0, 6).map((c, i) => ({
        i, cls: c.className, locked: c.classList.contains('is-locked'),
        name: c.querySelector('.collection-name')?.textContent.trim(), rarity: c.querySelector('.collection-rarity')?.textContent.trim(),
        imgs: c.querySelectorAll('image, img, uni-image').length, aria: c.getAttribute('aria-label') || c.querySelector('[aria-label]')?.getAttribute('aria-label') || null,
        h: +c.getBoundingClientRect().height.toFixed(1)
      }))
      const head = document.querySelector('.collection-head')
      return {
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
        head: { ...rect(head), h: +(head?.getBoundingClientRect().height || 0).toFixed(1) },
        headBg: cs(head, 'backgroundColor'),
        firstSection: rect(document.querySelector('.collection-section')),
        firstCell: rect(document.querySelector('.collection-cell')),
        cells,
        hint: Boolean(document.querySelector('.collection-hint')), foot: Boolean(document.querySelector('.collection-foot')),
        helpBtn: document.querySelector('.collection-help-btn')?.textContent.trim() || null,
        titleFont: cs(document.querySelector('.collection-head-title, .collection-title'), 'fontSize')
      }
    }, { rectExpr })
    item.detail.grid = grid
    assert(grid.doc.sw === grid.doc.inner, '收藏页无横向溢出', grid.doc)
    assert(Math.abs(grid.head.h - 121) <= 6, `收藏页头高≈121（实测 ${grid.head.h}）`, grid.head)
    assert(!grid.hint && !grid.foot, '旧 .collection-hint/.collection-foot 已移除', { hint: grid.hint, foot: grid.foot })
    assert(Boolean(grid.helpBtn && /玩法说明/.test(grid.helpBtn)), '页头有“玩法说明 ?”入口', grid.helpBtn)
    const lockedCells = grid.cells.filter((c) => c.locked)
    assert(lockedCells.length >= 3, '未获得卡带 is-locked', lockedCells.length)
    for (const c of lockedCells) {
      assert(c.name === '未发现' && /^专属残片 \d+$/.test(c.rarity || ''), `未获得卡名称“未发现”/“专属残片 N”（${c.name} / ${c.rarity}）`, c)
      assert(c.imgs === 0, '未获得卡不渲染真实图（img/uni-image=0）', c.imgs)
      assert(!/普通|稀有|史诗|传说|神话/.test(c.rarity || ''), '未获得卡不露稀有度', c.rarity)
    }
    // 玩法说明弹层
    await page.evaluate(() => { document.querySelector('[data-action="rules"]')?.click() })
    const rulesOpen = await waitFor(page, async () => (await page.locator('.collection-rules-mask').count()) > 0, { timeout: 3000, interval: 60 })
    const rulesText = await page.evaluate(() => (document.querySelector('.collection-rules-mask')?.textContent || '').replace(/\s+/g, ' ').trim())
    item.detail.rules = { rulesOpen, text: rulesText.slice(0, 220) }
    assert(rulesOpen && /概率/.test(rulesText) && /兑换/.test(rulesText) && /专属残片/.test(rulesText), '玩法说明弹层含概率/残片/兑换说明', rulesText.slice(0, 160))
    if (rulesOpen) await S('collection-rules')
    await page.evaluate(() => { document.querySelector('.collection-rules-mask [data-action="close-rules"]')?.click() })
    await waitFor(page, async () => (await page.locator('.collection-rules-mask').count()) === 0, { timeout: 3000, interval: 60 })
    // 已获得详情（his-001）
    const glb0 = glbLog.length
    await page.evaluate(() => { document.querySelector('.collection-cell')?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
    const liveReady = await waitFor(page, async () => (await page.locator('.collection-live-chip.is-ready, .collection-live-chip.is-retry').count()) > 0, { timeout: 15000 })
    await sleep(450)
    await S('collection-owned-detail')
    const owned = await page.evaluate(({ rectExpr }) => {
      const rect = eval(rectExpr); const cs = (s, p) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : null }
      const canvas = document.querySelector('.collection-live-slot canvas'); const slot = document.querySelector('.collection-live-slot')
      const sr = slot ? slot.getBoundingClientRect() : null; const cr = canvas ? canvas.getBoundingClientRect() : null
      const card = rect(document.querySelector('.collection-detail-card')); const intro = rect(document.querySelector('.collection-detail-intro'))
      const rotor = document.querySelector('.cd-rotor'); const rr = rotor ? getComputedStyle(rotor).transform : null
      const dbg = typeof window.__collection3dDebug === 'function' ? window.__collection3dDebug() : null
      const close = document.querySelector('.collection-detail-close'); const clr = close ? close.getBoundingClientRect() : null
      return {
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
        card, intro, gap: card && intro ? +(intro.y - (card.y + card.h)).toFixed(1) : null,
        rotorTransform: rr,
        nameFont: cs('.cd-name', 'fontSize'), serialFont: cs('.cd-serial', 'fontSize'), introFont: cs('.collection-detail-intro', 'fontSize'),
        nameText: document.querySelector('.cd-name')?.textContent.trim(), serialText: document.querySelector('.cd-serial')?.textContent.trim(),
        close: clr ? { x: +clr.left.toFixed(1), y: +clr.top.toFixed(1), w: +clr.width.toFixed(1), h: +clr.height.toFixed(1), right: +clr.right.toFixed(1) } : null,
        closeOutsideCard: clr && card ? (clr.left >= card.x + card.w - 1 || clr.bottom <= card.y) : null,
        liveChip: document.querySelector('.collection-live-chip')?.textContent.trim() || null,
        liveChipCls: document.querySelector('.collection-live-chip')?.className || null,
        liveGesture: document.querySelector('.collection-live-gesture')?.textContent.trim() || null,
        dpr: window.devicePixelRatio,
        canvas: canvas ? { attrW: canvas.width, attrH: canvas.height, cssW: cr ? +cr.width.toFixed(1) : null, cssH: cr ? +cr.height.toFixed(1) : null } : null,
        slotCss: sr ? { w: +sr.width.toFixed(1), h: +sr.height.toFixed(1) } : null,
        bufferExpected: sr ? { w: Math.round(Math.round(sr.width) * Math.min(Math.max(window.devicePixelRatio || 1, 1), 3)), h: Math.round(Math.round(sr.height) * Math.min(Math.max(window.devicePixelRatio || 1, 1), 3)) } : null,
        canvasFillsSlot: canvas && sr && cr ? Math.abs(cr.width - sr.width) < 1.5 && Math.abs(cr.height - sr.height) < 1.5 : false,
        shadow: dbg && dbg.shadow ? dbg.shadow : null,
        ctx: window.__ctxStats ? { ...window.__ctxStats } : null,
        touchAction: slot ? getComputedStyle(slot).touchAction : null,
        cursor: slot ? getComputedStyle(slot).cursor : null,
        slots: document.querySelectorAll('.collection-live-slot').length,
        canvases: document.querySelectorAll('.collection-detail canvas, .collection-live-slot canvas').length,
        glbRequests: 0,
        maskPadTop: cs('.collection-mask', 'paddingTop')
      }
    }, { rectExpr })
    owned.glbRequests = glbLog.length - glb0
    item.detail.owned = owned
    assert(liveReady, '实时 3D 进入 ready/retry 状态', owned.liveChipCls)
    assert(owned.nameText === '燧石火种' && owned.serialText === 'NO. HIS-001', 'his-001 已获得详情名称/编号正确', { n: owned.nameText, s: owned.serialText })
    // K04 几何
    const expCard = profile.width === 430 ? { w: 261.4, h: 383 } : { w: 228, h: 334 }
    assert(owned.card && Math.abs(owned.card.w - expCard.w) <= 3 && Math.abs(owned.card.h - expCard.h) <= 3, `大卡尺寸≈${expCard.w}×${expCard.h}（实测 ${owned.card?.w}×${owned.card?.h}）`, owned.card)
    assert(owned.rotorTransform === 'none' || owned.rotorTransform === 'matrix(1, 0, 0, 1, 0, 0)' || /^matrix\(1, 0, 0, 1, 0, 0\)$/.test(owned.rotorTransform), `大卡正面 0°（transform=${owned.rotorTransform}）`, owned.rotorTransform)
    assert(owned.nameFont === '20px', `名称 20px（实测 ${owned.nameFont}）`, owned.nameFont)
    assert(Math.abs(owned.gap - 20) <= 0.8, `卡底到简介 20px（实测 ${owned.gap}）`, owned.gap)
    assert(owned.close && owned.close.w === 44 && owned.close.h === 44, '关闭按钮 44×44', owned.close)
    assert(owned.close && owned.close.right >= profile.width - 14 && owned.close.y <= 16, '关闭按钮在右上角 safe-area 顶', owned.close)
    assert(owned.closeOutsideCard === true, '关闭按钮位于大卡外', { close: owned.close, card: owned.card })
    assert(/^calc\(72px/.test(owned.maskPadTop || '') || owned.maskPadTop === '72px', `遮罩顶部预留 72px（${owned.maskPadTop}）`, owned.maskPadTop)
    // K05 缓冲
    const expBuf = owned.bufferExpected
    assert(owned.canvas && owned.canvas.attrW === expBuf.w && owned.canvas.attrH === expBuf.h, `canvas 缓冲 ${expBuf.w}×${expBuf.h}（实测 ${owned.canvas?.attrW}×${owned.canvas?.attrH}）`, { canvas: owned.canvas, expBuf, slot: owned.slotCss })
    if (profile.dpr === 3 && profile.width === 430) assert(owned.canvas && owned.canvas.attrW === 426 && owned.canvas.attrH === 426, `DPR3 430 canvas 缓冲 426×426（实测 ${owned.canvas?.attrW}×${owned.canvas?.attrH}）`, owned.canvas)
    assert(owned.canvasFillsSlot, 'canvas CSS 尺寸与槽位一致', { canvas: owned.canvas, slot: owned.slotCss })
    assert(owned.liveChip === '3D · 可旋转' && owned.liveGesture === '单指旋转 · 双指缩放', '状态芯片“3D · 可旋转”+手势提示', { c: owned.liveChip, g: owned.liveGesture })
    assert(owned.shadow && owned.shadow.enabled === true && owned.shadow.groundVisible === true && (owned.shadow.casters || 0) > 0, '实时 3D 阴影启用且地面可见', owned.shadow)
    // 手势：单指旋转 + 双指缩放（pointer 事件）后仍 ready
    const gesture = await page.evaluate(() => {
      const slot = document.querySelector('.collection-live-slot'); if (!slot) return { ran: false }
      const r = slot.getBoundingClientRect(); const cx = r.left + r.width / 2; const cy = r.top + r.height / 2
      const fire = (type, id, x, y) => slot.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, isPrimary: id === 1, buttons: 1 }))
      fire('pointerdown', 1, cx, cy); fire('pointermove', 1, cx + 40, cy + 12); fire('pointerup', 1, cx + 40, cy + 12)
      fire('pointerdown', 1, cx - 20, cy); fire('pointerdown', 2, cx + 20, cy); fire('pointermove', 1, cx - 40, cy); fire('pointermove', 2, cx + 40, cy); fire('pointerup', 1, cx - 40, cy); fire('pointerup', 2, cx + 40, cy)
      return { ran: true, touchAction: getComputedStyle(slot).touchAction, cursor: getComputedStyle(slot).cursor, stillReady: Boolean(document.querySelector('.collection-live-chip.is-ready')), canvases: document.querySelectorAll('.collection-live-slot canvas').length }
    })
    await sleep(250)
    item.detail.gesture = gesture
    assert(gesture.touchAction === 'none' && gesture.cursor === 'grab', '舞台 touch-action none / cursor grab', gesture)
    assert(gesture.stillReady && gesture.canvases === 1, '手势后仍 ready 且仅 1 个 canvas', gesture)
    // 关闭释放
    await page.evaluate(() => { document.querySelector('.collection-detail-close')?.click() })
    const closed = await waitFor(page, async () => (await page.locator('.collection-mask').count()) === 0, { timeout: 4000 })
    await sleep(500)
    const afterClose = await page.evaluate(() => ({ detail: document.querySelectorAll('.collection-mask').length, canvas: document.querySelectorAll('canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: window.__ctxStats ? { ...window.__ctxStats } : null }))
    item.detail.afterClose = afterClose
    assert(closed && afterClose.detail === 0 && afterClose.canvas === 0 && afterClose.slots === 0, '关闭详情后无残留遮罩/canvas/slot', afterClose)
    assert(afterClose.ctx && afterClose.ctx.created === afterClose.ctx.lost, '关闭后 WebGL 上下文 created==lost', afterClose.ctx)

    // K02 未获得详情（第二格 his-002）
    const glb1 = glbLog.length
    await page.evaluate(() => { document.querySelectorAll('.collection-cell')[1]?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
    await sleep(650)
    await S('collection-locked-detail')
    const locked = await page.evaluate(({ rectExpr }) => {
      const rect = eval(rectExpr)
      const sd = document.querySelector('.collection-detail'); const text = (sd?.textContent || '').replace(/\s+/g, ' ').trim()
      const btns = Array.from(document.querySelectorAll('.collection-detail-actions .collection-detail-btn')).map((el) => ({ text: el.textContent.trim(), h: +el.getBoundingClientRect().height.toFixed(1), radius: getComputedStyle(el).borderRadius, bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color }))
      const links = Array.from(document.querySelectorAll('.collection-detail-link')).map((el) => el.textContent.trim())
      const imgWrap = document.querySelector('.collection-detail-img')
      return {
        text, btns, links,
        hasRarity: /◆\s*(普通|稀有|史诗|传说|神话)/.test(text), hasSerial: /NO\.\s*(\?|[A-Z0-9])/i.test(text), hasCostNum: /\b(24|42|72|135|270)\b/.test(text),
        canvas: Boolean(sd?.querySelector('canvas')), liveSlot: Boolean(sd?.querySelector('.collection-live-slot')),
        imgEls: imgWrap ? imgWrap.querySelectorAll('img, uni-image, image').length : -1,
        imgSrc: imgWrap ? Array.from(imgWrap.querySelectorAll('img')).map((im) => im.getAttribute('src') || '').slice(0, 3) : [],
        name: document.querySelector('.cd-name')?.textContent.trim(), serial: document.querySelector('.cd-serial')?.textContent.trim() || null,
        frags: document.querySelector('.collection-detail-frags')?.textContent.replace(/\s+/g, ' ').trim(),
        intro: document.querySelector('.collection-detail-intro')?.textContent.trim(),
        aria: document.querySelector('.collection-detail')?.getAttribute('aria-label') || null,
        close: rect(document.querySelector('.collection-detail-close')),
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
      }
    }, { rectExpr })
    locked.glbRequests = glbLog.length - glb1
    item.detail.locked = locked
    assert(locked.name === '未发现' && !locked.serial, '未获得详情名称为“未发现”且无编号', { name: locked.name, serial: locked.serial })
    assert(!locked.hasRarity && !locked.hasSerial, '未获得详情不露稀有度/编号', { rarity: locked.hasRarity, serial: locked.hasSerial })
    assert(!/成本|需要|消耗|金币/.test(locked.text) || !locked.hasCostNum, '未获得详情不露兑换成本数字', { hasCostNum: locked.hasCostNum })
    assert(!locked.canvas && !locked.liveSlot && locked.glbRequests === 0, '未获得详情无 3D/canvas/GLB 请求', { canvas: locked.canvas, slot: locked.liveSlot, glb: locked.glbRequests })
    assert(locked.btns.length === 1 && locked.btns[0].h === 48 && /兑换藏品/.test(locked.btns[0].text), '底部 1 个主按钮（48px“兑换藏品”）', locked.btns)
    assert(locked.links.length === 2 && locked.links.some((l) => /通用换专属 3:1/.test(l)) && locked.links.some((l) => /通用残片兑换/.test(l)), '两个文字次操作：通用换专属 3:1 / 通用残片兑换', locked.links)
    // K06 0 残片兑换确认层
    await page.evaluate(() => { document.querySelector('[data-action="exchange-exclusive"]')?.click() })
    const exOpen = await waitFor(page, async () => (await page.locator('.exchange-panel').count()) > 0, { timeout: 3000, interval: 50 })
    await sleep(200)
    await S('k06-exchange-short')
    const short = await page.evaluate(() => {
      const panel = document.querySelector('.exchange-panel'); const btn = panel?.querySelector('.exchange-confirm'); const c = btn ? getComputedStyle(btn) : null
      return {
        title: panel?.querySelector('.exchange-title')?.textContent.trim(), desc: panel?.querySelector('.exchange-desc')?.textContent.trim(), label: btn?.textContent.trim(), cls: btn?.className,
        bg: c?.backgroundColor, color: c?.color, opacity: c?.opacity, h: btn ? +btn.getBoundingClientRect().height.toFixed(1) : null, radius: c?.borderRadius,
        maskZ: parseInt(getComputedStyle(document.querySelector('.exchange-mask')).zIndex, 10) || 0
      }
    })
    item.detail.short = short
    assert(exOpen && short.desc && /需要专属残片\s*24\s*片/.test(short.desc) && /现有\s*0\s*片/.test(short.desc) && /还差\s*24\s*片/.test(short.desc), '确认层显示所需/现有/差额（24/0/24）', short.desc)
    assert(short.label === '还差 24 片' && short.bg === 'rgb(242, 244, 248)' && short.color === 'rgb(89, 97, 115)' && short.opacity === '1' && short.h === 48 && short.radius === '14px', '0 残片按钮灰字可读/高48/圆角14/opacity 1', short)
    // 点不足按钮 → toast 残片不足（收藏详情 + 确认层 1400 之上）
    await page.evaluate(() => { document.querySelector('.exchange-confirm')?.click() })
    const tOk = await waitToast(page)
    const tShort = await page.evaluate(new Function('label', `return (${PROBE})(label)`), 'collection-exchange-short')
    await S('toast-collection-short')
    item.detail.toastShort = { tOk, ...tShort }
    assert(tOk && tShort.found, '残片不足 toast 出现', { tOk, tShort })
    assert(tShort.text === '专属残片不足 · 还差 24', `残片不足 toast 文案（${tShort.text}）`, tShort.text)
    assert(tShort.zIndex === '3000' && tShort.visible === true && tShort.topmost === true, '残片不足 toast z=3000 且 visible/topmost', tShort)
    // 关闭确认层与详情
    await page.evaluate(() => { document.querySelector('[data-action="exchange-cancel"]')?.click() }); await sleep(160)
    await page.evaluate(() => { document.querySelector('.collection-detail-close')?.click() }); await sleep(350)

    // 足够残片：确认兑换成功
    await seed(page, { coins: 260, collectionOwned: ['his-001'], fragments: 0, exclusive: { 'his-002': 24 } })
    await open(page, '#/packageQuiz/collection/collection')
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell')), null, { timeout: 30000, polling: 100 })
    await sleep(400)
    // 直接写 Pinia 响应式状态并持久化，避免页面切换 unload 竞态覆盖种子
    await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); u.companionCollection = { ...(u.companionCollection || {}), owned: ['his-001'], fragments: 0, exclusive: { 'his-002': 24 }, weekly: u.companionCollection?.weekly || {} }; u.saveToStorage() })
    await sleep(350)
    await page.evaluate(() => { document.querySelectorAll('.collection-cell')[1]?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
    await sleep(350)
    await page.evaluate(() => { document.querySelector('[data-action="exchange-exclusive"]')?.click() })
    await waitFor(page, async () => (await page.locator('.exchange-panel').count()) > 0, { timeout: 3000, interval: 50 })
    await sleep(180)
    await S('k06-exchange-enough')
    const enough = await page.evaluate(() => { const panel = document.querySelector('.exchange-panel'); const btn = panel?.querySelector('.exchange-confirm'); return { desc: panel?.querySelector('.exchange-desc')?.textContent.trim(), label: btn?.textContent.trim(), cls: btn?.className, bg: btn ? getComputedStyle(btn).backgroundColor : null, color: btn ? getComputedStyle(btn).color : null, opacity: btn ? getComputedStyle(btn).opacity : null } })
    await page.evaluate(() => { document.querySelector('.exchange-confirm')?.click() })
    const tOk2 = await waitToast(page)
    const tSuccess = await page.evaluate(new Function('label', `return (${PROBE})(label)`), 'collection-exchange-success')
    await S('toast-collection-success')
    const afterEx = await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); return { owned: (u.companionCollection?.owned || []).includes('his-002'), exclusiveLeft: u.companionCollection?.exclusive?.['his-002'] ?? null, maskOpen: Boolean(document.querySelector('.collection-mask')) } })
    await sleep(1600)
    await page.evaluate(() => { document.querySelector('.collection-detail-close')?.click() }); await sleep(300)
    item.detail.enough = { enough, tOk2, tSuccess, afterEx }
    assert(enough.label === '确认兑换' && enough.bg === 'rgb(90, 103, 216)' && enough.opacity === '1', '残片足够：确认按钮“确认兑换”品牌紫', enough)
    assert(tOk2 && tSuccess.text === '已兑换「彩陶罐」' && tSuccess.visible === true && tSuccess.topmost === true, '兑换成功 toast 可见且 topmost', tSuccess)
    assert(afterEx.owned === true && (afterEx.exclusiveLeft === 0 || afterEx.exclusiveLeft === null), '兑换后写回 owned 且专属残片扣至 0（键删除）', afterEx)
  })

  // ===== QA-B13-01 商店伙伴详情 3 种 toast =====
  await round.check(`X215-R1-QAB13-01-${profile.name}`, 'QA-B13-01：商店伙伴详情内审核/待定/金币不足 toast 在遮罩之上 visible/topmost', async (assert, item) => {
    // 注意：归零累计作答/学习天数等，避免首页 onShow 成就补算异步回写存档覆盖本次 coins=0 种子（重负载下曾出现种子丢失）
    await seed(page, { coins: 0, collectionOwned: ['his-001'], totalAnswered: 0, totalCorrect: 0, studyDays: 0, streakDays: 0, maxCombo: 0 })
    await open(page, '#/pages/profile/profile')
    await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
    await sleep(250)
    await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
    await sleep(300)
    await page.evaluate(() => { document.querySelector('.shop-partner-entry')?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw')), null, { timeout: 8000, polling: 100 })
    await sleep(350)
    const collapseToOverview = async () => {
      const hasCats = await page.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length > 0)
      if (hasCats) return
      await page.evaluate(() => { const b = document.querySelector('.shop-partner-view .pw-back-categories') || document.querySelector('.shop-partner-view [data-action="back-categories"]'); if (b) b.click() })
      await waitFor(page, async () => page.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length > 0), { timeout: 4000, interval: 80 })
      await sleep(250)
    }
    await collapseToOverview()
    const catCount = await page.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length)
    const found = { review: null, pending: null, coins: null }
    const evaluated = []
    const readCards = () => page.evaluate(() => Array.from(document.querySelectorAll('.shop-partner-view .pw-card')).map((c) => ({ state: c.getAttribute('data-state'), id: c.getAttribute('data-item-id'), name: c.querySelector('.pw-card-name')?.textContent.trim(), price: Number(c.querySelector('.pw-price-num')?.textContent || 0) })))
    const testCard = async (state, card) => {
      const clicked = await page.evaluate(({ state, id }) => { const c = document.querySelector(`.shop-partner-view .pw-card[data-state="${state}"][data-item-id="${id}"]`) || document.querySelector(`.shop-partner-view .pw-card[data-state="${state}"]`); if (!c) return false; const m = c.querySelector('.pw-card-main'); if (m) m.click(); return true }, { state, id: card.id })
      if (!clicked) return { ok: false, reason: 'card-missing' }
      const opened = await waitFor(page, async () => (await page.locator('.pw-modal-mask .pw-detail-sheet').count()) > 0, { timeout: 4000, interval: 60 })
      if (!opened) return { ok: false, reason: 'detail-not-open' }
      await sleep(250)
      const detailText = await page.evaluate(() => ({ name: document.querySelector('.pw-detail-name')?.textContent.trim(), status: document.querySelector('.pw-detail-status')?.textContent.trim(), primary: document.querySelector('.pw-detail-actions [data-modal-action="primary"]')?.textContent.trim(), maskZ: parseInt(getComputedStyle(document.querySelector('.pw-modal-mask')).zIndex, 10) || 0 }))
      await page.evaluate(() => { document.querySelector('.pw-detail-actions [data-modal-action="primary"]')?.click() })
      const tOk = await waitToast(page)
      const toast = await page.evaluate(new Function('label', `return (${PROBE})(label)`), `shop-${state}`)
      await S(`toast-shop-${state}`)
      await page.evaluate(() => { const b = document.querySelector('.pw-detail-actions [data-action="close-detail"]') || document.querySelector('.pw-detail-close'); if (b) b.click() })
      await sleep(350)
      return { ok: true, card, detailText, tOk, toast }
    }
    for (let i = 0; i < catCount && (!found.review || !found.pending || !found.coins); i += 1) {
      await collapseToOverview()
      await page.evaluate((idx) => { document.querySelectorAll('.shop-partner-view .pw-cat')[idx]?.click() }, i)
      await sleep(350)
      const opened = await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.shop-partner-view .pw-detail-scroll')) && Boolean(document.querySelector('.shop-partner-view .pw-card'))), { timeout: 2500, interval: 100 })
      if (!opened) continue
      for (let k = 0; k < 7; k += 1) { const more = await page.evaluate(() => { const b = document.querySelector('.shop-partner-view .pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(220) }
      const cards = await readCards()
      for (const state of ['coins', 'review', 'pending']) {
        if (found[state]) continue
        const card = state === 'coins' ? cards.find((c) => c.state === 'coins' && c.price > 0) : cards.find((c) => c.state === state)
        if (!card) continue
        const res = await testCard(state, card)
        evaluated.push({ state, ...res })
        found[state] = res.ok ? res : { ok: false, reason: res.reason }
        await sleep(1700)
      }
    }
    item.detail = { catCount, evaluated: evaluated.map((e) => ({ state: e.state, ok: e.ok, name: e.card?.name, reason: e.reason })), found }
    const expect = { review: '内容审核中，暂不可购买', pending: '成就待定，暂不可获得', coins: /^金币不足 · 还差 \d+$/ }
    for (const state of ['review', 'pending', 'coins']) {
      const f = found[state]
      assert(Boolean(f && f.ok && f.tOk), `找到并触发 ${state} toast`, f ? { ok: f.ok, reason: f.reason } : 'missing')
      if (f && f.ok && f.toast) {
        const exp = expect[state]
        const textOk = exp instanceof RegExp ? exp.test(f.toast.text) : f.toast.text === exp
        assert(textOk, `${state} toast 文案正确（${f.toast.text}）`, { expected: String(exp), detail: f.detailText })
        assert(f.toast.zIndex === '3000' && f.toast.visible === true && f.toast.topmost === true, `${state} toast z=3000 且 visible/topmost（maskZ=${f.detailText.maskZ}）`, f.toast)
        assert(Number(f.toast.ancestorZ) >= Number(f.detailText.maskZ || 0) || Number(f.toast.zIndex) > Number(f.detailText.maskZ || 0), `${state} toast 层级高于遮罩`, { toastZ: f.toast.zIndex, ancestorZ: f.toast.ancestorZ, maskZ: f.detailText.maskZ })
      }
    }
  })

  // ===== X01 字号扫描（7 页）=====
  await round.check(`X215-R1-X01-${profile.name}`, 'X01：7 个目标页可见文字无 <11px（仅允许 game .story-figure-credit 10px 属 Q04）', async (assert, item) => {
    const pages = []
    const scan = async (name, hash, sig) => {
      await open(page, hash)
      await waitFor(page, async () => page.evaluate((s) => Boolean(document.querySelector(s)), sig), { timeout: 20000, interval: 150 })
      await sleep(400)
      const list = await fontScan(page)
      pages.push({ name, total: list.length, items: list.slice(0, 20) })
    }
    await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12, collectionOwned: ['his-001'] })
    await scan('home', '#/', '.home')
    await scan('game', '#/packageQuiz/game/game?mode=daily', '.question-section, .story-overlay, .option-item, .judge-option, .fill-input')
    await scan('collection', '#/packageQuiz/collection/collection', '.collection-cell')
    await scan('profile', '#/pages/profile/profile', '.profile .shop-entry')
    await scan('achievements', '#/packageQuiz/achievements/achievements', '.weekly-entry, .panel, .series-card')
    await page.evaluate(() => { const b = Array.from(document.querySelectorAll('button, uni-button, [role="button"]')).find((el) => /继续探索|全部收下|查看成就墙|稍后再看|关闭|一次带过|逐个查看/.test(el.textContent || '')); if (b) b.click() }); await sleep(400)
    const ach2 = await fontScan(page); pages.push({ name: 'achievements-after', total: ach2.length, items: ach2.slice(0, 20) })
    await scan('companion', '#/packageQuiz/companion/companion', '.companion-page .pw')
    await page.evaluate(() => { const dbg = window.__xingya3d; if (dbg && dbg.instances) for (const s of dbg.instances) if (s && !s.renderOnDemand && s.frame) { cancelAnimationFrame(s.frame); s.frame = 0 } })
    await page.evaluate(() => { document.querySelector('.pw')?.scrollIntoView() }); await sleep(250)
    await page.evaluate(() => { document.querySelector('.pw-cat')?.click() }); await sleep(700)
    const wardrobe = await fontScan(page); pages.push({ name: 'wardrobe', total: wardrobe.length, items: wardrobe.slice(0, 20) })
    // 收藏详情
    await open(page, '#/packageQuiz/collection/collection')
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-cell')), null, { timeout: 20000, polling: 100 }); await sleep(400)
    await page.evaluate(() => { document.querySelector('.collection-cell')?.click() }); await sleep(900)
    const cd = await fontScan(page); pages.push({ name: 'collection-detail', total: cd.length, items: cd.slice(0, 20) })
    item.detail = { pages }
    const all = pages.flatMap((p) => p.items.map((x) => ({ page: p.name, ...x })))
    const allowed = all.filter((x) => x.font === '10px' && /story-figure-credit/.test(x.cls))
    const bad = all.filter((x) => !(x.font === '10px' && /story-figure-credit/.test(x.cls)))
    item.detail.bad = bad; item.detail.allowedCredit = allowed.length
    assert(bad.length === 0, '7 页无 <11px 文字（除允许的 .story-figure-credit 10px）', bad.slice(0, 15))
  })

  await ctx.close()
}
const saved = saveRound(round, 'r215b')
console.log('counts', JSON.stringify(round.counts), 'failedTests', round.checks.filter((c) => !c.passed).map((c) => c.id))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(0)
