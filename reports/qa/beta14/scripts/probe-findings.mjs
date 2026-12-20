/** beta.14 缺陷取证：375 学科套装面板 10/10.5px 文字；衣橱操作按钮 38px 热区 */
import fs from 'node:fs'
import path from 'node:path'
import { ensureServer, launchBrowser, newContext, instrumentContexts, gotoHash, waitFor, shot, sleep } from './lib.mjs'

await ensureServer()
const browser = await launchBrowser()
const BASE = `http://127.0.0.1:${process.env.QA_PORT || 8974}`
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
async function seed(page) {
  await page.goto(`${BASE}/?seed=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 }); await sleep(600)
  const today = todayStr()
  await page.evaluate(({ today }) => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); const g = pinia._s.get('game'); g.achievements = []; u.coins = 5000; u.level = 3; u.exp = 180; u.studyDays = 12; u.lastStudyDate = today; u.companionOutfits = { owned: ['history-glasses', 'top-robe'], layers: { glasses: 'history-glasses', top: 'top-robe' } }; u.companionMood = { ...(u.companionMood || {}), date: today, value: 60, feeds: 0 }; u.saveToStorage(); g.saveToStorage() }, { today })
  await sleep(250)
}
const out = {}
for (const vp of [{ width: 375, height: 812, dpr: 2 }, { width: 430, height: 932, dpr: 2 }]) {
  const ctx = await newContext(browser, vp)
  const page = await ctx.newPage(); await instrumentContexts(page)
  await seed(page)
  await gotoHash(page, '#/packageQuiz/companion/companion')
  await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.ssp')), null, { timeout: 30000, polling: 100 })
  await sleep(900)
  await page.evaluate(() => { const dbg = window.__xingya3d; if (dbg && dbg.instances) for (const s of dbg.instances) if (s && !s.renderOnDemand && s.frame) { cancelAnimationFrame(s.frame); s.frame = 0 } }).catch(() => 0)
  await page.evaluate(() => { document.querySelector('.ssp')?.scrollIntoView({ block: 'start' }) }); await sleep(500)
  const ssp = await page.evaluate(() => {
    const scan = (sel) => { const els = [...document.querySelectorAll(sel)]; const items = els.map((e) => ({ sel, font: getComputedStyle(e).fontSize, lh: getComputedStyle(e).lineHeight, text: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 26), visible: e.getBoundingClientRect().height > 0 })).filter((x) => x.visible); return { sel, count: items.length, under11: items.filter((x) => parseFloat(x.font) < 11).length, fonts: [...new Set(items.map((x) => x.font))], samples: items.filter((x) => parseFloat(x.font) < 11).slice(0, 4) } }
    return { reward: scan('.ssp-reward'), pieceState: scan('.ssp-piece-state'), titleFont: getComputedStyle(document.querySelector('.ssp-title')).fontSize, rect: (() => { const r = document.querySelector('.ssp').getBoundingClientRect(); return { y: +r.top.toFixed(1), h: +r.height.toFixed(1) } })() }
  })
  await shot(page, `findings-${vp.width}x${vp.height}-ssp.png`)
  // 衣橱卡片操作按钮 38px 证据截图
  await page.evaluate(() => { document.querySelector('.pw')?.scrollIntoView() }); await sleep(250)
  await page.evaluate(() => { document.querySelector('.pw-cat')?.click() }); await sleep(650)
  const act = await page.evaluate(() => {
    const c = [...document.querySelectorAll('.pw-card')].find((x) => x.querySelector('.pw-action')); if (!c) return null
    const b = c.querySelector('.pw-action'); const r = b.getBoundingClientRect(); const cr = c.getBoundingClientRect()
    const card = c; const above = document.elementFromPoint(r.left + r.width / 2, r.top - 3); const below = document.elementFromPoint(r.left + r.width / 2, r.bottom + 3)
    return { actionText: b.textContent.trim(), action: { w: +r.width.toFixed(1), h: +r.height.toFixed(1), x: +r.left.toFixed(1), y: +r.top.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) }, padding: getComputedStyle(b).padding, before: getComputedStyle(b, '::before').content, after: getComputedStyle(b, '::after').content, card: { x: +cr.left.toFixed(1), y: +cr.top.toFixed(1), w: +cr.width.toFixed(1), h: +cr.height.toFixed(1) }, atMinus3: above ? String(above.className || above.tagName).slice(0, 40) : null, atPlus3: below ? String(below.className || below.tagName).slice(0, 40) : null, minus3IsAction: Boolean(above && above.closest('.pw-action') === b), plus3IsAction: Boolean(below && below.closest('.pw-action') === b) }
  })
  await shot(page, `findings-${vp.width}x${vp.height}-wardrobe-card.png`, { clip: act ? { x: Math.max(0, act.card.x - 4), y: Math.max(0, act.card.y - 4), width: act.card.w + 8, height: act.card.h + 8 } : undefined })
  out[`${vp.width}x${vp.height}-dpr${vp.dpr}`] = { ssp, act }
  await ctx.close()
}
fs.writeFileSync(path.join(process.cwd(), 'reports/qa/beta14/data/findings-probe.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify(out, null, 1).slice(0, 3500))
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(0)
