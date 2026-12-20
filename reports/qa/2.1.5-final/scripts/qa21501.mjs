/** QA-215 定向复验：QA-215-01 375 宽 AchievementUnlock 批量摘要 6 个 .summary-item-name ≥11px；430 不回归、无溢出 */
import { ensureServer, launchBrowser, createRound, newContext, instrumentContexts, shot, saveRound, sleep } from './lib.mjs'

const round = createRound('qa21501')
const BASE = `http://127.0.0.1:${process.env.QA_PORT || 8976}`
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
await ensureServer()
const browser = await launchBrowser()

for (const vp of [{ width: 375, height: 812, dpr: 2, tag: '375x812-dpr2', expectFont: 11 }, { width: 430, height: 932, dpr: 2, tag: '430x932-dpr2', expectFont: 12.6 }]) {
  const ctx = await newContext(browser, { width: vp.width, height: vp.height, dpr: vp.dpr })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check(`QA215-F-03-summary-name-${vp.tag}`, `QA-215-01：${vp.width} 宽 AchievementUnlock 批量摘要 6 个 .summary-item-name 全部 ≥11px、无溢出${vp.width === 430 ? '、430 不回归' : ''}`, async (assert, item) => {
    // 与 r215c A03 相同默认种子：触发 12 枚批量解锁摘要层
    await page.goto(`${BASE}/?seed=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
    await sleep(600)
    const today = todayStr()
    await page.evaluate(({ today }) => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const game = pinia._s.get('game'); const user = pinia._s.get('user')
      game.achievements = []; game.achievementRewardPaid = []; game.achievementItemRewardPaid = []; game.achievementRewardVersion = 2
      game.challengeStars = {}; game.completedChapters = []; game.readEvents = []; game.masteredQuestionIds = []; game.questionStats = {}; game.cardReview = {}; game.levelProgress = {}
      user.nickname = '星芽同学'; user.level = 3; user.exp = 180; user.coins = 260; user.studyDays = 12; user.totalAnswered = 128; user.totalCorrect = 96; user.lastStudyDate = today
      user.ownedBadges = []; user.activeBadge = ''; user.companionOutfits = { ...(user.companionOutfits || {}), owned: [], layers: {}, legacyItemRefunds: {} }
      user.companionCollection = { owned: [], fragments: 0, exclusive: {}, weekly: user.companionCollection?.weekly || {} }
      const mood = user.companionMood || {}; user.companionMood = { ...mood, date: today, value: 60, feeds: 0 }
      const exp = user.companionExpedition || {}; user.companionExpedition = { ...exp, date: today, freeUsed: 0, paidUsed: 0 }
      user.companionExp = 0; user.companionLevel = 1
      if (game.saveToStorage) game.saveToStorage(); if (user.saveToStorage) user.saveToStorage()
    }, { today })
    await sleep(300)
    await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/achievements/achievements`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.achievement-overlay') || document.querySelector('.filter-primary')), null, { timeout: 30000, polling: 100 })
    await sleep(750)
    const m = await page.evaluate(() => {
      const ov = document.querySelector('.achievement-overlay')
      if (!ov) return { overlay: false, hash: location.hash }
      const names = [...ov.querySelectorAll('.summary-item-name')].map((el) => {
        const c = getComputedStyle(el); const r = el.getBoundingClientRect()
        return { text: el.textContent.trim(), font: c.fontSize, fontPx: +parseFloat(c.fontSize).toFixed(4), w: +r.width.toFixed(1), h: +r.height.toFixed(1), sw: el.scrollWidth, cw: el.clientWidth, overflowX: c.overflowX, whiteSpace: c.whiteSpace, textOverflow: c.textOverflow, truncated: el.scrollWidth > el.clientWidth + 1 }
      })
      const list = ov.querySelector('.summary-list'); const lr = list ? list.getBoundingClientRect() : null
      const panel = ov.querySelector('.unlock-panel, .summary-sheet, .unlock-sheet, .unlock-card') || list?.parentElement
      const pr = panel ? panel.getBoundingClientRect() : null
      const items = [...ov.querySelectorAll('.summary-item')].map((e) => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 30))
      const overlayOverflow = ov.scrollWidth - ov.clientWidth
      return {
        overlay: true, hash: location.hash,
        title: ov.querySelector('.unlock-title')?.textContent.trim() || null,
        text: ov.innerText.replace(/\s+/g, ' ').trim().slice(0, 180),
        names, itemCount: items.length, items,
        list: lr ? { x: +lr.x.toFixed(1), right: +lr.right.toFixed(1), w: +lr.width.toFixed(1) } : null,
        panel: pr ? { x: +pr.x.toFixed(1), right: +pr.right.toFixed(1), w: +pr.width.toFixed(1) } : null,
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth, bodySw: document.body.scrollWidth },
        overlayOverflow,
        close: (() => { const c = ov.querySelector('.unlock-close'); if (!c) return null; const r = c.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } })()
      }
    })
    item.detail = { viewport: vp, measured: m }
    await shot(page, `qa21501/${vp.tag}-summary.png`, { quality: 72 })
    assert(m.overlay === true && m.names.length === 6 && m.itemCount === 6, '批量摘要层展示 6 个 .summary-item-name（5 枚成就名 + 更多）', { overlay: m.overlay, n: m.names?.length, items: m.items })
    const minFont = Math.min(...m.names.map((n) => n.fontPx))
    if (vp.width === 375) {
      assert(m.names.every((n) => n.fontPx >= 11), '375：6 个 .summary-item-name 全部 ≥11px', m.names)
      assert(m.names.every((n) => Math.abs(n.fontPx - 11) < 0.05), '375：实测 22rpx=11px（全部 11px，无 10px）', m.names.map((n) => [n.text, n.font]))
    } else {
      assert(m.names.every((n) => n.fontPx >= 11.4), '430：不回归（22rpx 实测≈12.61px，全部 ≥11.4px；原 20rpx=11.4667px 亦 ≥11px）', m.names.map((n) => [n.text, n.font]))
    }
    assert(m.names.every((n) => !n.truncated && n.sw <= n.cw + 1), '6 个名称均未溢出容器（scrollWidth ≤ clientWidth，单行省略属性保留）', m.names)
    assert(m.doc.sw === m.doc.inner && m.overlayOverflow <= 0 && m.panel && m.panel.x >= 0 && m.panel.right <= vp.width + 0.5, '摘要层与页面无横向溢出（面板在视口内）', { doc: m.doc, overlayOverflow: m.overlayOverflow, panel: m.panel, list: m.list })
    assert(m.close && m.close.w === 44 && m.close.h === 44, '关闭按钮 44×44 未回归', m.close)
  })
  await ctx.close()
}

const saved = saveRound(round, 'qa21501')
console.log('counts', JSON.stringify(round.counts))
console.log('failed', round.checks.filter((c) => !c.passed).map((c) => ({ id: c.id, failures: c.failures })))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(round.counts.failedAssertions ? 2 : 0)
