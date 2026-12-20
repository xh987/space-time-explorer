/** beta.14 补测：430×932 DPR3 收藏残片足够兑换成功（修正种子竞态后复验） */
import { ensureServer, launchBrowser, createRound, newContext, instrumentContexts, waitFor, shot, saveRound, sleep } from './lib.mjs'

const round = createRound('round1b-k-dpr3')
await ensureServer()
const browser = await launchBrowser()
const BASE = `http://127.0.0.1:${process.env.QA_PORT || 8974}`
const ctx = await newContext(browser, { width: 430, height: 932, dpr: 3 })
const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
await round.check('B14-R1-K-430x932-dpr3-RETEST', '430 DPR3 收藏：残片足够兑换（确认按钮品牌紫/成功 toast topmost/owned 写回/残片清零）', async (assert, item) => {
  await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell')), null, { timeout: 30000, polling: 100 }); await sleep(500)
  await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); u.coins = 260; u.companionCollection = { owned: ['his-001'], fragments: 0, exclusive: { 'his-002': 24 }, weekly: u.companionCollection?.weekly || {} }; u.saveToStorage() })
  await sleep(450)
  const pre = await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); return { owned: [...u.companionCollection.owned], exclusive: { ...u.companionCollection.exclusive }, cells: document.querySelectorAll('.collection-cell').length } })
  item.detail = { pre }
  assert(pre.exclusive['his-002'] === 24 && pre.cells >= 9, '种子写入 exclusive his-002=24', pre)
  await page.evaluate(() => { document.querySelectorAll('.collection-cell')[1]?.click() })
  await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 }); await sleep(350)
  const lockedText = await page.evaluate(() => (document.querySelector('.collection-detail')?.textContent || '').replace(/\s+/g, ' ').trim())
  assert(/未发现/.test(lockedText), '第二格为未获得藏品', lockedText.slice(0, 40))
  await page.evaluate(() => { document.querySelector('[data-action="exchange-exclusive"]')?.click() })
  await waitFor(page, async () => (await page.locator('.exchange-panel').count()) > 0, { timeout: 3000, interval: 60 }); await sleep(200)
  await shot(page, 'r1b-430x932-dpr3-k06-exchange-enough-retest.png')
  const enough = await page.evaluate(() => { const panel = document.querySelector('.exchange-panel'); const btn = panel?.querySelector('.exchange-confirm'); return { desc: panel?.querySelector('.exchange-desc')?.textContent.trim(), label: btn?.textContent.trim(), cls: btn?.className, bg: btn ? getComputedStyle(btn).backgroundColor : null, color: btn ? getComputedStyle(btn).color : null, opacity: btn ? getComputedStyle(btn).opacity : null } })
  await page.evaluate(() => { document.querySelector('.exchange-confirm')?.click() })
  const tOk = await waitFor(page, async () => page.evaluate(() => { const el = document.querySelector('.uni-sample-toast'); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && /已兑换/.test(el.textContent || '') }), { timeout: 5000, interval: 60 })
  await sleep(150)
  await shot(page, 'r1b-430x932-dpr3-toast-collection-success-retest.png')
  const toast = await page.evaluate(() => {
    const t = document.querySelector('.uni-sample-toast'); if (!t) return null
    const r = t.getBoundingClientRect(); const c = getComputedStyle(t); const cx = r.left + r.width / 2; const cy = r.top + r.height / 2
    const touched = []; let node = t; while (node && node !== document.body) { if (getComputedStyle(node).pointerEvents === 'none') { touched.push([node, node.style.pointerEvents]); node.style.pointerEvents = 'auto' } node = node.parentElement }
    const top = document.elementFromPoint(cx, cy); const topmost = Boolean(top && (top === t || t.contains(top) || top.contains(t))); for (const [el, prev] of touched) el.style.pointerEvents = prev
    return { text: t.textContent.trim(), zIndex: c.zIndex, opacity: c.opacity, topmost, visible: r.width > 0 && r.height > 0 && Number(c.opacity) > 0 && topmost }
  })
  const afterEx = await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); return { owned: (u.companionCollection?.owned || []).includes('his-002'), exclusiveLeft: u.companionCollection?.exclusive?.['his-002'] ?? null } })
  await sleep(1500)
  await page.evaluate(() => { document.querySelector('.collection-detail-close')?.click() }); await sleep(300)
  item.detail = { pre, enough, tOk, toast, afterEx }
  assert(enough.desc === '需要专属残片 24 片（现有 24 片，数量足够）。' && enough.label === '确认兑换' && enough.bg === 'rgb(90, 103, 216)' && enough.opacity === '1', '确认层“现有 24 片，数量足够”、按钮“确认兑换”品牌紫', enough)
  assert(tOk && toast && toast.text === '已兑换「彩陶罐」' && toast.zIndex === '3000' && toast.visible && toast.topmost, '成功 toast “已兑换「彩陶罐」” z=3000 visible/topmost', toast)
  assert(afterEx.owned === true && (afterEx.exclusiveLeft === 0 || afterEx.exclusiveLeft === null), 'owned 写入 his-002、exclusive 清零', afterEx)
})
const saved = saveRound(round, 'round1b-k-dpr3')
console.log('counts', JSON.stringify(round.counts), 'failed', round.checks.filter((c) => !c.passed).map((c) => [c.id, c.failures]))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(0)
