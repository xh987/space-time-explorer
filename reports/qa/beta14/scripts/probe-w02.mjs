/** beta.14 取证：W02 卡片状态短句/省略/title 全量收集（商店抽屉 14 分类） */
import fs from 'node:fs'
import path from 'node:path'
import { ensureServer, launchBrowser, newContext, instrumentContexts, gotoHash, waitHome, waitFor, shot, sleep, scrollDetailBottom, openShopDrawer } from './lib.mjs'

await ensureServer()
const browser = await launchBrowser()
const ctx = await newContext(browser, { width: 375, height: 812, dpr: 2 })
const page = await ctx.newPage(); await instrumentContexts(page)
await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(400)
await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); u.coins = 1234; u.lastStudyDate = null; u.saveToStorage() })
await sleep(250)
await openShopDrawer(page)
const cats = await page.evaluate(() => [...document.querySelectorAll('.shop-partner-view .pw-cat')].map((e) => ({ key: e.getAttribute('data-category'), name: e.querySelector('.pw-cat-name')?.textContent.trim() })))
const byState = {}
const allSubs = new Set(); const allActions = {}
for (let i = 0; i < cats.length; i += 1) {
  if (await page.locator('.shop-partner-view .pw-detail-scroll').count()) { await page.locator('.shop-partner-view .pw-back-categories').click(); await sleep(280) }
  await page.locator(`.shop-partner-view .pw-cat[data-category="${cats[i].key}"]`).click(); await sleep(380)
  let last = -1
  for (let g = 0; g < 10; g += 1) {
    const n = await page.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-card').length)
    if (n === last) break; last = n
    await scrollDetailBottom(page)
  }
  const cards = await page.evaluate(() => [...document.querySelectorAll('.shop-partner-view .pw-card')].map((c) => { const s = c.querySelector('.pw-card-sub'); return { state: c.getAttribute('data-state'), owned: c.getAttribute('data-owned'), sub: s?.textContent.trim() || '', title: s?.getAttribute('title') || '', sw: s ? s.scrollWidth : 0, cw: s ? s.clientWidth : 0, action: c.querySelector('.pw-action')?.textContent.trim() || '', flag: c.querySelector('.pw-flag')?.textContent.trim() || '', name: c.querySelector('.pw-card-name')?.textContent.trim() || '' } }))
  for (const c of cards) {
    const key = (c.state === 'coins' && c.owned === 'true') ? 'owned-coins' : c.state
    byState[key] = byState[key] || { n: 0, subs: {}, actions: {}, flags: {}, titleMatches: 0, overflowCount: 0, overflowTitle: 0 }
    const b = byState[key]; b.n += 1
    b.subs[c.sub || '(空)'] = (b.subs[c.sub || '(空)'] || 0) + 1
    b.actions[c.action] = (b.actions[c.action] || 0) + 1
    if (c.flag) b.flags[c.flag] = (b.flags[c.flag] || 0) + 1
    if (c.sub) { if (c.sw > c.cw) { b.overflowCount += 1; if (c.title === c.sub) b.overflowTitle += 1 } allSubs.add(c.sub) }
    allActions[c.action] = (allActions[c.action] || 0) + 1
  }
}
await shot(page, 'findings-375x812-w02-shop-states.png')
const out = { cats: cats.length, byState, allSubs: [...allSubs], allActions }
fs.writeFileSync(path.join(process.cwd(), 'reports/qa/beta14/data/probe-w02.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ cats: cats.length, byState: Object.fromEntries(Object.entries(byState).map(([k, v]) => [k, { n: v.n, subs: v.subs, actions: v.actions, flags: v.flags, ov: v.overflowCount, ovTitle: v.overflowTitle }])) }, null, 1))
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(0)
