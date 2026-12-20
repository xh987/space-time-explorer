/** QA-215 定向复验：QA-215-02 集卡旧赠品残留 3 条必测路径（430/375 DPR2） */
import {
  launchBrowser, createRound, newContext, instrumentContexts, seedLegacySave,
  gotoHash, waitHome, sleep, shot, saveRound
} from './lib.mjs'

const round = createRound('qa21502')
const LEGACY_GIFTS = ['hair-buns', 'hat-graduate', 'ear-chain', 'back-pack']
const LEGACY_NAMES = ['学士帽', '双肩包', '星垂长耳线', '双丸子']
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
const readModal = (page) => page.evaluate(() => {
  const ms = [...document.querySelectorAll('.uni-modal')].filter((x) => x.getBoundingClientRect().height > 0)
  const m = ms[0]
  return { count: ms.length, text: m ? m.innerText.replace(/\s+/g, ' ').trim().slice(0, 220) : null }
})
const dismissModal = async (page) => {
  await page.evaluate(() => {
    const m = [...document.querySelectorAll('.uni-modal')].find((x) => x.getBoundingClientRect().height > 0)
    const b = m && [...m.querySelectorAll('*')].find((e) => e.children.length === 0 && (e.textContent || '').trim() === '知道了')
    if (b) b.click()
  })
  await sleep(400)
}
const readUser = (page) => page.evaluate(() => {
  const p = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
  const u = p._s.get('user')
  return {
    coins: u.coins,
    owned: [...(u.companionOutfits?.owned || [])],
    layers: { ...(u.companionOutfits?.layers || {}) },
    ledger: { ...(u.companionOutfits?.legacyItemRefunds || {}) },
    cards: [...(u.companionCards?.owned || [])],
    cardSets: { ...(u.companionCardSets || {}) }
  }
})
const panelInfo = (page) => page.evaluate(({ names, ids }) => {
  const sec = document.querySelector('.companion-groups')
  const groups = [...document.querySelectorAll('.companion-group')].map((g) => ({
    text: g.innerText.replace(/\s+/g, ' ').trim().slice(0, 60),
    state: g.querySelector('.companion-group-state')?.textContent.trim() || '',
    imgs: [...g.querySelectorAll('img, uni-image')].map((i) => i.getAttribute('src') || i.getAttribute('data-src') || '')
  }))
  const sub = document.querySelector('.companion-section-sub')?.textContent.trim() || ''
  const cardPanel = sec ? sec.closest('.companion-card, .companion-section, section, view') || sec.parentElement : null
  const html = sec ? sec.innerHTML : ''
  const text = sec ? sec.innerText.replace(/\s+/g, ' ') : ''
  const iconHits = []
  if (sec) {
    sec.querySelectorAll('*').forEach((el) => {
      const attrs = ['src', 'data-src', 'style', 'class', 'aria-label', 'title'].map((a) => el.getAttribute(a) || '').join(' ')
      for (const n of [...names, ...ids]) if (attrs.includes(n)) iconHits.push({ tag: el.tagName, hit: n, attrs: attrs.slice(0, 120) })
    })
  }
  return {
    groups, sub, text: text.slice(0, 260), htmlLen: html.length,
    nameHits: [...names, ...ids].filter((n) => text.includes(n) || html.includes(n)),
    iconHits,
    doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
  }
}, { names: LEGACY_NAMES, ids: LEGACY_GIFTS })

await launchBrowser().then(async (browser) => {
  // ============ 1. 新用户：通关历史七上 1–5 课 BOSS 解锁 5 卡 ============
  for (const vp of [{ width: 430, height: 932, dpr: 2, tag: '430x932-dpr2' }, { width: 375, height: 812, dpr: 2, tag: '375x812-dpr2' }]) {
    const ctx = await newContext(browser, vp)
    const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
    const S = (n) => shot(page, `qa21502/${vp.tag}-${n}.jpg`, { quality: 68 })
    await round.check(`QA215-F-01-newuser-${vp.tag}`, 'QA-215-02① 新用户通关历史七上 1–5 课 BOSS 解锁 5 卡：owned 不含 4 件旧赠品；冷启动 2 次无「旧件下架 0 金币」弹窗；集卡面板无旧赠品名/图标', async (assert, item) => {
      await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(500)
      const fresh = await readUser(page)
      // 真实学习路径：历史七上第 1–5 课三关全通（含 BOSS 第 3 关）
      await page.evaluate(() => {
        const p = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const g = p._s.get('game'); const u = p._s.get('user')
        const lvl = {}
        for (let c = 1; c <= 5; c += 1) for (let l = 1; l <= 3; l += 1) lvl[`${c}-${l}`] = { stars: 1, bestScore: 60, completed: true }
        g.levelProgress = { ...(g.levelProgress || {}), ...lvl }; g.unlockedLevels = Object.keys(lvl)
        g.saveToStorage(); u.saveToStorage()
      })
      await gotoHash(page, '#/pages/profile/profile'); await sleep(1800)
      const afterProfile = await readUser(page)
      const modAfterProfile = await readModal(page)
      await gotoHash(page, '#/packageQuiz/companion/companion')
      await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.companion-groups')), null, { timeout: 30000, polling: 100 }).catch(() => {})
      await sleep(1100)
      const panel = await panelInfo(page)
      await S('01-companion-panel')
      const afterCompanion = await readUser(page)
      item.detail = { fresh: { coins: fresh.coins, owned: fresh.owned, cards: fresh.cards.length }, afterProfile, modAfterProfile, panel, afterCompanion }
      assert(afterProfile.cards.length === 5 && afterProfile.cards.every((c) => c.startsWith('history:upper:')), '解锁历史七上 5 张知识卡（history:upper:1..5）', afterProfile.cards)
      assert(afterProfile.owned.length === 0 && LEGACY_GIFTS.every((id) => !afterProfile.owned.includes(id)), '解锁 5 卡后 owned 不含 hair-buns/hat-graduate/ear-chain/back-pack（实测 owned=[]）', afterProfile.owned)
      assert(Object.keys(afterProfile.ledger).length === 0, '新用户无 legacyItemRefunds 账本记录', afterProfile.ledger)
      assert(modAfterProfile.count === 0, '解锁后无「旧件下架」弹窗', modAfterProfile)
      assert(panel.groups.length === 4 && panel.groups[0].state === '已集齐' && panel.groups.slice(1).every((g) => g.state === '未解锁'), '集卡面板 4 组状态：历史·七上 5/5「已集齐」，其余「未解锁」（不再显示“赠 学士帽”）', panel.groups)
      assert(panel.nameHits.length === 0 && panel.iconHits.length === 0 && !/赠/.test(panel.text) && !/赠指定单品/.test(panel.sub), '集卡面板无 4 件旧赠品名/图标与“赠”字样', { nameHits: panel.nameHits, iconHits: panel.iconHits, text: panel.text, sub: panel.sub })
      assert(panel.doc.sw === panel.doc.inner, '伙伴页无横向溢出', panel.doc)
      // 冷启动 #1（回首页整页加载）
      await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(1400)
      const m0 = await readModal(page); const s0 = await readUser(page)
      item.detail.launch0 = { modal: m0, state: s0 }
      assert(m0.count === 0 && !/旧件下架/.test(m0.text || '') && s0.owned.length === 0 && Object.keys(s0.ledger).length === 0, '冷启动 #1（从伙伴页回首页整页加载）无弹窗、owned=[]、账本为空', { modal: m0, owned: s0.owned, ledger: s0.ledger })
      await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1400)
      const m1 = await readModal(page); const s1 = await readUser(page)
      item.detail.launch1 = { modal: m1, state: s1 }
      assert(m1.count === 0 && !/旧件下架/.test(m1.text || ''), '冷启动 #1b（reload）无「旧件下架」弹窗', m1)
      assert(s1.owned.length === 0 && Object.keys(s1.ledger).length === 0, '冷启动 #1b owned=[]、账本为空（无 hat-graduate:0）', { owned: s1.owned, ledger: s1.ledger })
      // 再访问个人页 + 伙伴页（触发 settleCompanion / settleCardSets）后冷启动 #2 / #3
      await gotoHash(page, '#/pages/profile/profile'); await sleep(1400)
      const modProfile2 = await readModal(page)
      await gotoHash(page, '#/packageQuiz/companion/companion')
      await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.companion-groups')), null, { timeout: 30000, polling: 100 }).catch(() => {})
      await sleep(1000)
      const panel2 = await panelInfo(page)
      const afterRevisit = await readUser(page)
      await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(1400)
      const m2a = await readModal(page); const s2a = await readUser(page)
      await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1400)
      const m2 = await readModal(page); const s2 = await readUser(page)
      item.detail.revisit = afterRevisit; item.detail.panel2 = { state: panel2.groups.map((g) => g.state), nameHits: panel2.nameHits, iconHits: panel2.iconHits }; item.detail.launch2a = { modal: m2a, state: s2a }; item.detail.launch2 = { modal: m2, state: s2 }
      assert(modProfile2.count === 0, '再次访问个人页不弹「旧件下架」弹窗', modProfile2)
      assert(afterRevisit.owned.length === 0 && Object.keys(afterRevisit.ledger).length === 0, '再次访问个人页/伙伴页后 owned 仍为 []、未补发旧赠品、账本仍为空', { owned: afterRevisit.owned, ledger: afterRevisit.ledger })
      assert(panel2.nameHits.length === 0 && panel2.iconHits.length === 0, '再次进入伙伴页集卡面板仍无旧赠品名/图标', { nameHits: panel2.nameHits, iconHits: panel2.iconHits })
      assert(m2a.count === 0 && !/旧件下架/.test(m2a.text || '') && s2a.owned.length === 0 && Object.keys(s2a.ledger).length === 0, '冷启动 #2（回首页整页加载）无弹窗、owned=[]、账本为空', { modal: m2a, owned: s2a.owned, ledger: s2a.ledger })
      assert(m2.count === 0 && !/旧件下架/.test(m2.text || ''), '冷启动 #3（再次 reload）无「旧件下架」弹窗', m2)
      assert(s2.owned.length === 0 && Object.keys(s2.ledger).length === 0 && s2.coins === fresh.coins, '冷启动 #3 owned=[]、账本为空、金币不变', { owned: s2.owned, ledger: s2.ledger, coins: s2.coins })
    })
    await ctx.close()
  }

  // ============ 1b. 四组集卡全部集齐：4 件旧赠品均不发放、面板无旧名/图标 ============
  {
    const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
    const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
    await round.check('QA215-F-01b-all4groups', 'QA-215-02① 附：四个集卡组均集齐（历史七上/七下、地理七上、道法七上各 5 张）时 4 件旧赠品均不写入 owned，面板 4 组「已集齐」、无旧赠品名/图标', async (assert, item) => {
      await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(500)
      const allCards = []
      // 历史七下章节号为 21..40；其余三组从 1 起
      for (const g of ['history:upper', 'geography:upper', 'morality:upper']) for (let i = 1; i <= 5; i += 1) allCards.push(`${g}:${i}`)
      for (let i = 21; i <= 25; i += 1) allCards.push(`history:lower:${i}`)
      await page.evaluate(({ allCards }) => {
        const p = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const u = p._s.get('user')
        u.companionCards = { ...(u.companionCards || {}), owned: allCards, dup: {} }
        u.companionOutfits = { ...(u.companionOutfits || {}), owned: [], layers: {}, legacyItemRefunds: {} }
        u.saveToStorage()
      }, { allCards })
      await sleep(400)
      await gotoHash(page, '#/pages/profile/profile'); await sleep(1600)
      const afterProfile = await readUser(page)
      await gotoHash(page, '#/packageQuiz/companion/companion')
      await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.companion-groups')), null, { timeout: 30000, polling: 100 }).catch(() => {})
      await sleep(1000)
      const panel = await panelInfo(page)
      await shot(page, 'qa21502/01b-all4groups-panel.jpg', { quality: 68 })
      item.detail = { afterProfile, panel }
      assert(afterProfile.cards.length === 20, '拥有 4 组各 5 张知识卡（20 张）', afterProfile.cards.length)
      assert(afterProfile.owned.length === 0 && LEGACY_GIFTS.every((id) => !afterProfile.owned.includes(id)) && Object.keys(afterProfile.ledger).length === 0, '4 组集齐后 owned 仍为 []、legacyItemRefunds 仍为空（4 件旧赠品均不补发）', { owned: afterProfile.owned, ledger: afterProfile.ledger })
      assert(panel.groups.length === 4 && panel.groups.every((g) => g.state === '已集齐'), '集卡面板 4 组均显示「已集齐」', panel.groups)
      assert(panel.nameHits.length === 0 && panel.iconHits.length === 0 && !/赠/.test(panel.text), '面板无 4 件旧赠品名/图标与“赠”字样', { nameHits: panel.nameHits, iconHits: panel.iconHits, text: panel.text })
    })
    await ctx.close()
  }

  // ============ 2. 已迁移老档（含 6 张历史七上卡）：首启只弹一次汇总，访问个人/伙伴页后重载不再弹 ============
  for (const vp of [{ width: 430, height: 932, dpr: 2, tag: '430x932-dpr2' }, { width: 375, height: 812, dpr: 2, tag: '375x812-dpr2' }]) {
    const ctx = await newContext(browser, vp)
    const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
    const S = (n) => shot(page, `qa21502/${vp.tag}-${n}.jpg`, { quality: 68 })
    await seedLegacySave(page, {
      user: {
        userId: 'qa_old_gift_final', nickname: '老玩家', coins: 500, level: 5, exp: 430, studyDays: 3, totalAnswered: 20, totalCorrect: 18, lastStudyDate: todayStr(),
        companionCards: { owned: ['history:upper:1', 'history:upper:2', 'history:upper:3', 'history:upper:4', 'history:upper:5', 'history:upper:6'], dup: {} },
        companionCollection: { owned: ['his-001'], fragments: 0, exclusive: {} },
        companionOutfits: { owned: ['hair-short', 'hat-graduate', 'top-robe'], layers: { hair: 'hair-short', top: 'top-robe' }, outfitRefunds: {}, legacyItemRefunds: {} }
      },
      game: { achievements: [], achievementRewardPaid: [], levelProgress: { '1-1': { stars: 1, bestScore: 60, completed: true } }, unlockedLevels: ['1-1'] },
      study: {}, settings: {}
    })
    await round.check(`QA215-F-02-oldsave-${vp.tag}`, 'QA-215-02② 已迁移老档（含 6 张历史七上卡）首启仅弹一次汇总、账本=hair-short:180+hat-graduate:0、coins 500→680；访问个人/伙伴页后再重载 0 次弹窗、账本不变、金币不再增加、owned 不补发旧赠品', async (assert, item) => {
      await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(1600)
      const m1 = await readModal(page); const s1 = await readUser(page)
      await S('02-launch1-modal')
      item.detail = { launch1: { modal: m1, state: s1 } }
      assert(m1.count === 1 && /旧件下架/.test(m1.text || '') && /已返还 180 金币/.test(m1.text || '') && /已移除 2 件旧件/.test(m1.text || ''), '首启仅 1 个汇总弹窗：旧件下架，已返还 180 金币。已移除 2 件旧件并清空对应穿戴。', m1)
      assert(s1.coins === 680, '首启退款后金币 500→680（仅退 hair-short 180；hat-graduate 免费记 0）', s1.coins)
      assert(JSON.stringify(s1.ledger) === JSON.stringify({ 'hair-short': 180, 'hat-graduate': 0 }), '账本 {hair-short:180, hat-graduate:0}', s1.ledger)
      assert(s1.owned.length === 1 && s1.owned[0] === 'top-robe' && LEGACY_GIFTS.every((id) => !s1.owned.includes(id)), 'owned 仅保留新件 top-robe，无旧件/旧赠品', s1.owned)
      assert(s1.layers.hair === '' && s1.layers.top === 'top-robe', '旧穿戴层 hair 清空、新层 top 保留', { hair: s1.layers.hair, top: s1.layers.top })
      assert(s1.cards.length === 6 && s1.cards.every((c) => c.startsWith('history:upper:')), '6 张历史七上卡保留', s1.cards)
      // 关闭弹窗
      await dismissModal(page)
      const m1b = await readModal(page)
      assert(m1b.count === 0, '点「知道了」后汇总弹窗关闭', m1b)
      // 访问个人页（settleCompanion / settleCardSets / unlockCardsFromProgress）
      await gotoHash(page, '#/pages/profile/profile'); await page.locator('.profile, .menu-item').first().waitFor({ timeout: 20000 }).catch(() => {}); await sleep(1700)
      const mp = await readModal(page); const sp = await readUser(page)
      assert(mp.count === 0, '访问个人页不弹窗', mp)
      assert(sp.owned.length === 1 && sp.owned[0] === 'top-robe' && LEGACY_GIFTS.every((id) => !sp.owned.includes(id)), '访问个人页后 owned 仍仅 top-robe（hat-graduate 不再被补发）', sp.owned)
      assert(JSON.stringify(sp.ledger) === JSON.stringify(s1.ledger) && sp.coins === 680, '访问个人页后账本不变、金币仍 680', { ledger: sp.ledger, coins: sp.coins })
      // 访问伙伴页
      await gotoHash(page, '#/packageQuiz/companion/companion')
      await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.companion-groups')), null, { timeout: 30000, polling: 100 }).catch(() => {})
      await sleep(1100)
      const panel = await panelInfo(page); const mc = await readModal(page); const sc = await readUser(page)
      await S('02-companion-panel')
      item.detail.afterProfile = sp; item.detail.afterCompanion = sc; item.detail.panel = panel; item.detail.modalAfterCompanion = mc
      assert(mc.count === 0, '访问伙伴页不弹窗', mc)
      assert(sc.owned.length === 1 && sc.owned[0] === 'top-robe' && JSON.stringify(sc.ledger) === JSON.stringify(s1.ledger) && sc.coins === 680, '访问伙伴页后 owned/账本/金币均不变（680）', { owned: sc.owned, ledger: sc.ledger, coins: sc.coins })
      assert(panel.groups.length === 4 && panel.groups[0].state === '已集齐' && panel.groups.slice(1).every((g) => g.state === '未解锁'), '集卡面板显示「已集齐」，不出现“赠 学士帽”', panel.groups)
      assert(panel.nameHits.length === 0 && panel.iconHits.length === 0 && !/赠/.test(panel.text), '集卡面板无 4 件旧赠品名/图标', { nameHits: panel.nameHits, iconHits: panel.iconHits, text: panel.text })
      // 回首页（整页加载 = 冷启动 #2）
      await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(1500)
      const m2a = await readModal(page); const s2a = await readUser(page)
      await S('02-launch2-no-modal')
      item.detail.launch2a = { modal: m2a, state: s2a }
      assert(m2a.count === 0 && !/旧件下架/.test(m2a.text || ''), '访问个人页/伙伴页后回首页（冷启动 #2）0 次「旧件下架」弹窗', m2a)
      assert(s2a.coins === 680, '冷启动 #2 金币不二次增加（仍 680）', s2a.coins)
      assert(JSON.stringify(s2a.ledger) === JSON.stringify({ 'hair-short': 180, 'hat-graduate': 0 }), '冷启动 #2 账本不变（hair-short:180, hat-graduate:0）', s2a.ledger)
      assert(s2a.owned.length === 1 && s2a.owned[0] === 'top-robe' && s2a.layers.hair === '' && s2a.layers.top === 'top-robe', '冷启动 #2 owned 仍仅 top-robe、旧层仍清空、新层保留', { owned: s2a.owned, hair: s2a.layers.hair, top: s2a.layers.top })
      // 再 reload（冷启动 #3）
      await page.reload({ waitUntil: 'load' }); await waitHome(page, 25000); await sleep(1500)
      const m2 = await readModal(page); const s2 = await readUser(page)
      item.detail.launch3 = { modal: m2, state: s2 }
      assert(m2.count === 0 && s2.coins === 680 && JSON.stringify(s2.ledger) === JSON.stringify({ 'hair-short': 180, 'hat-graduate': 0 }) && s2.owned.length === 1 && s2.owned[0] === 'top-robe', '冷启动 #3（再次 reload）仍无弹窗、金币 680 与账本不变', { modal: m2, coins: s2.coins, ledger: s2.ledger, owned: s2.owned })
      // 再访问个人页后冷启动 #4（确认不会周期性复发）
      await gotoHash(page, '#/pages/profile/profile'); await sleep(1500)
      const sp3 = await readUser(page); const mp3 = await readModal(page)
      await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(1400)
      const m3 = await readModal(page); const s3 = await readUser(page)
      item.detail.launch4 = { afterProfileAgain: sp3, modalAfterProfile: mp3, modal: m3, state: s3 }
      assert(mp3.count === 0 && sp3.owned.length === 1 && sp3.owned[0] === 'top-robe', '再次访问个人页不弹窗、owned 不补发旧赠品', { modal: mp3, owned: sp3.owned })
      assert(m3.count === 0 && s3.coins === 680 && JSON.stringify(s3.ledger) === JSON.stringify(s2.ledger) && s3.owned.length === 1 && s3.owned[0] === 'top-robe', '再次访问个人页后冷启动 #4 仍无弹窗、账本与金币 680 不变、owned 不补发', { modal: m3, coins: s3.coins, ledger: s3.ledger, owned: s3.owned })
    })
    await ctx.close()
  }

  const saved = saveRound(round, 'qa21502')
  console.log('counts', JSON.stringify(round.counts))
  console.log('failed', round.checks.filter((c) => !c.passed).map((c) => ({ id: c.id, failures: c.failures })))
  console.log('WROTE', saved.out)
  await Promise.race([browser.close().catch(() => {}), sleep(3000)])
  process.exit(round.counts.failedAssertions ? 2 : 0)
})
