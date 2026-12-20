/** 2.1.5 回归 E：成就 23 项/审核件、老存档升级、老档自动补算补发且幂等 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, BASE, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, seedLegacySave,
  gotoHash, readState, waitFor, waitHome, waitCompanion, waitLook, sceneSnapshot, shot, saveRound, sleep, enterCompanion
} from './lib.mjs'

const ACH = JSON.parse(fs.readFileSync(path.join(DATA, 'achievements.json'), 'utf-8'))
const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const round = createRound('reg2e')
const log = (...a) => console.error('[reg2e]', ...a)
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
const readModal = (page) => page.evaluate(() => { const m = [...document.querySelectorAll('.uni-modal')].find((x) => x.getBoundingClientRect().height > 0); return m ? m.innerText.replace(/\s+/g, ' ').trim().slice(0, 160) : null })

await ensureServer()
const browser = await launchBrowser()

// ============ E1 成就 23 项 / 审核件不发放 / 幂等 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('X215-R2-E1-achievements', '成就 23 项：3 个普通成就发 13 件入账、审核 4 件只闩锁不发放；成就墙 23 卡含“内容审核中”；二次启动幂等', async (assert, item) => {
    log('E1 start')
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(400)
    const lvl = {}; for (let c = 1; c <= 10; c += 1) for (let l = 1; l <= 3; l += 1) lvl[`${c}-${l}`] = { stars: 1, bestScore: 60, completed: true }
    const tenCol = COLL.items.slice(0, 10).map((x) => x.id)
    await page.evaluate(({ lvl, tenCol }) => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user'); const store = pinia._s.get('game')
      user.coins = 500; user.exp = 120; user.totalAnswered = 30; user.totalCorrect = 20; user.studyDays = 6; user.lastStudyDate = new Date().toISOString().slice(0, 10)
      user.companionCollection = { ...(user.companionCollection || {}), owned: tenCol, fragments: 120, exclusive: {} }
      user.companionOutfits = { ...(user.companionOutfits || {}), owned: [], layers: {}, outfitRefunds: {}, legacyItemRefunds: {} }
      store.achievements = []; store.achievementItemRewardPaid = []; store.levelProgress = lvl; store.unlockedLevels = Object.keys(lvl)
      user.saveToStorage(); store.saveToStorage()
    }, { lvl, tenCol })
    await sleep(500); await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(2000)
    const st = await readState(page)
    const byId = new Map(ACH.defs.map((d) => [d.id, d]))
    const expectedNormal = ['ach-first-answers', 'ach-fragments-120', 'ach-first-ten-collectibles']
    const holdDef = byId.get('ach-content-bronze-review'); const holdItems = holdDef.rewardItemIds
    const expectedItems = expectedNormal.flatMap((id) => byId.get(id).rewardItemIds)
    const expLedger = expectedNormal.flatMap((id) => byId.get(id).rewardItemIds.map((it) => `${id}:${it}`))
    item.detail = { achievements: st.achievements, ownedCount: st.owned.length, ledgerCount: st.achievementItemRewardPaid.length, coins: st.coins, exp: st.exp }
    assert(ACH.defs.length === 23 && ACH.items.length === 100, '成就数据 23 项 / 绑定奖励 100 件', { defs: ACH.defs.length, items: ACH.items.length })
    assert(st.achievements.includes('ach-content-bronze-review') && expectedNormal.every((id) => st.achievements.includes(id)), '4 个成就已闩锁（3 普通 + 1 审核）', st.achievements)
    assert(expectedItems.every((id) => st.owned.includes(id)), '普通成就奖励 13 件全部入库', { owned: st.owned.length, missing: expectedItems.filter((id) => !st.owned.includes(id)) })
    assert(holdItems.every((id) => !st.owned.includes(id) && !st.achievementItemRewardPaid.some((k) => k.endsWith(':' + id))), '审核 4 件不发放、不写账本', holdItems)
    assert(expLedger.every((k) => st.achievementItemRewardPaid.includes(k)) && st.achievementItemRewardPaid.length === 13, '发放账本 13 条（achId:itemId）', st.achievementItemRewardPaid.length)
    assert(st.coins === 500 && st.exp === 120, '成就发放不改金币/经验（500/120）', { coins: st.coins, exp: st.exp })
    // 成就墙 23 卡
    await gotoHash(page, '#/packageQuiz/achievements/achievements'); await page.locator('.series-chip').first().waitFor({ timeout: 15000 }); await sleep(600)
    const wall0 = await page.evaluate(() => ({ overlay: Boolean(document.querySelector('.achievement-overlay')), tiles: document.querySelectorAll('.tile').length }))
    if (wall0.overlay) { await page.evaluate(() => { document.querySelector('.achievement-overlay .continue-btn, .achievement-overlay [data-action="unlock-next"]')?.click() }); await sleep(500) }
    const chip = page.locator('.series-chip').filter({ hasText: '星芽装扮' }).first(); if (await chip.count()) { await chip.click({ timeout: 20000 }); await sleep(500) }
    const tiles = await page.evaluate(() => [...document.querySelectorAll('.tile')].map((t) => ({ name: t.querySelector('.name')?.textContent.trim(), state: t.querySelector('.state')?.textContent.trim(), detail: t.querySelector('.detail')?.textContent.trim(), unlocked: t.classList.contains('unlocked'), rewards: [...t.querySelectorAll('.reward-chip')].map((r) => ({ t: r.textContent.trim(), cls: r.className })) })))
    const normalNames = expectedNormal.map((id) => byId.get(id).name)
    const normalTiles = tiles.filter((t) => normalNames.includes(t.name))
    item.detail.wall = { tiles: tiles.length, normalTiles: normalTiles.map((t) => [t.name, t.state]) }
    assert(tiles.length === 23, `成就墙「星芽装扮」23 卡（实测 ${tiles.length}）`, tiles.length)
    assert(normalTiles.length === 3 && normalTiles.every((t) => t.state === '已获得' && t.rewards.every((r) => r.cls.includes('owned'))), '3 个普通成就显示已获得且奖励 chip 已拥有', normalTiles.map((t) => [t.name, t.state, t.rewards]))
    const holdTile = tiles.find((t) => t.state === '内容审核中' && /进度已达成/.test(t.detail || ''))
    assert(holdTile && holdTile.rewards.every((r) => r.cls.includes('pending') && /审核中/.test(r.t)), '审核成就卡：进度已达成 · 内容审核中，奖励未拥有', holdTile && { n: holdTile.name, s: holdTile.state, r: holdTile.rewards })
    await shot(page, 'reg2e/01-achievements-after-grant.jpg', { quality: 68 })
    // 幂等
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1800)
    const st2 = await readState(page)
    const legacyAfter = await page.evaluate(() => { const p = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = p._s.get('user'); return { ...(u.companionOutfits?.legacyItemRefunds || {}) } })
    const modal2 = await readModal(page)
    item.detail.afterReload = {
      owned: st2.owned.length, firstOwned: st.owned.length, ledger: st2.achievementItemRewardPaid.length, coins: st2.coins, exp: st2.exp, achievements: st2.achievements.length,
      removedOnRelaunch: st.owned.filter((id) => !st2.owned.includes(id)), legacyItemRefunds: legacyAfter, modal: modal2
    }
    const ledgerSame = st2.achievementItemRewardPaid.length === 13 && new Set(st2.achievementItemRewardPaid).size === 13 && st.achievementItemRewardPaid.every((k) => st2.achievementItemRewardPaid.includes(k))
    assert(st2.owned.length === st.owned.length && ledgerSame && !holdItems.some((id) => st2.owned.includes(id)), '二次启动幂等：owned 数不变、发饰账本 13 条不重复、审核件仍未发', item.detail.afterReload)
    assert(Object.keys(legacyAfter).length === 0 && modal2 === null, '二次启动不出现旧件迁移弹窗、不写 legacyItemRefunds（QA-215-02）', { legacyAfter, modal2 })
  })
  await ctx.close()
}

// ============ E2 老存档升级（新版 3D 旧档，不触发旧件退款、不误发） ============
{
  const OLD_OWNED = ['hat-paper-boat', 'b6-hat-antenna', 'b6-glass-bolt', 'b6-iris-galaxy', 'b6-mask-lucky-star', 'b6-tool-pencil', 'back-cape', 'top-robe', 'top-jacket', 'bot-pants', 'b7-bottom-star-shorts', 'shoe-sneaker', 'b7-shoe-orbit-runner', 'hc-ink', 'cw2-ear-leaf', 'b7-coat-cloud', 'b7-bottom-wide-denim']
  const OLD_LAYERS = { headwear: 'b6-hat-antenna', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy', mask: '', top: 'top-robe', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-orbit-runner', back: 'back-cape', tool: 'b6-tool-pencil', hairColor: 'hc-ink', ear: 'cw2-ear-leaf', hairClip: '', mouth: '', hair: '', face: '', beard: '', gloves: '', badge: '', bg: '' }
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await seedLegacySave(page, {
    user: { userId: 'qa_old_215', nickname: '老玩家', coins: 1234, level: 5, exp: 430, studyDays: 3, totalAnswered: 20, totalCorrect: 18, lastStudyDate: todayStr(), companionOutfits: { owned: OLD_OWNED, layers: OLD_LAYERS, outfitRefunds: {}, legacyItemRefunds: {} }, companionCollection: { owned: ['his-001', 'his-005', 'geo-001', 'mor-004', 'bio-008', 'che-012'], fragments: 23, exclusive: { 'his-002': 2 } }, companionCards: { owned: [], dup: {} } },
    game: { achievements: ['first_blood', 'answer_30', 'correct_30', 'combo_5', 'review_50'], achievementRewardPaid: ['first_blood'], unlockedLevels: ['1-1', '1-2'], levelProgress: { '1-1': { stars: 3, bestScore: 100, completed: true } } },
    study: {}, settings: {}
  })
  await round.check('X215-R2-E2-oldsave', '老存档升级：金币/等级/经验/owned/11 层外观/6 收藏/23 残片/旧成就保留、不误发 88 件、无旧件弹窗、3D 正常渲染、二次启动持久', async (assert, item) => {
    log('E2 start')
    await gotoHash(page, '#/pages/index/index'); assert(await waitHome(page, 25000), '旧档首页渲染'); await sleep(1700)
    const modal = await readModal(page); const st = await readState(page)
    const boundIds = ACH.items.map((x) => x.itemId); const newNotOld = boundIds.filter((id) => !OLD_OWNED.includes(id))
    item.detail = { modal, coins: st.coins, level: st.level, exp: st.exp, totalAnswered: st.totalAnswered, ownedCount: st.owned.length, collectionOwned: st.collectionOwned, fragments: st.fragments, achievements: st.achievements, layers: st.layers }
    assert(modal === null, '无“旧件下架”弹窗（该老档无旧 2D 件）', modal)
    assert(st.coins === 1234 && st.level === 5 && st.exp === 430 && st.totalAnswered === 20, '金币 1234 / 等级 5 / 经验 430 / 答题 20 保留', { c: st.coins, lv: st.level, e: st.exp, ta: st.totalAnswered })
    const extraOld = st.owned.filter((id) => !OLD_OWNED.includes(id))
    assert(OLD_OWNED.every((id) => st.owned.includes(id)) && extraOld.length === 0, '老档 17 件 owned 全保留且无额外误发', { extraOld, missing: OLD_OWNED.filter((id) => !st.owned.includes(id)) })
    assert(Object.entries(OLD_LAYERS).every(([k, v]) => (st.layers[k] || '') === v), '10 个非空旧外观槽位全部保留（mask 为空）', Object.entries(OLD_LAYERS).filter(([k, v]) => (st.layers[k] || '') !== v))
    assert(['his-001', 'his-005', 'geo-001', 'mor-004', 'bio-008', 'che-012'].every((id) => st.collectionOwned.includes(id)) && st.fragments === 23, '收藏 6 件 + 残片 23 保留', { c: st.collectionOwned, f: st.fragments })
    assert(['first_blood', 'answer_30', 'correct_30', 'combo_5', 'review_50'].every((id) => st.achievements.includes(id)) && st.achievementRewardPaid.includes('first_blood'), '5 项旧成就与旧账本保留', st.achievements)
    assert(!st.achievements.includes('ach-first-answers') && !st.owned.some((id) => newNotOld.includes(id)), 'totalAnswered=20 不触发补算补发，88 件成就绑定件未自动拥有', { gained: st.owned.filter((id) => newNotOld.includes(id)).length })
    await enterCompanion(page)
    const lookOk = await waitLook(page, { top: 'top-robe', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-orbit-runner', ear: 'cw2-ear-leaf' }, 10000)
    const snap = await sceneSnapshot(page)
    item.detail.look = { lookOk, hairColor: snap?.dbg?.hairColor, look: snap?.look }
    assert(lookOk && snap?.dbg.hairColor === 'hc-ink', '旧外观在 3D 中正常渲染（含发色 hc-ink）', item.detail.look)
    await shot(page, 'reg2e/02-oldsave-companion.jpg', { quality: 68 })
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1500)
    const st2 = await readState(page); const modal2 = await readModal(page)
    item.detail.afterReload = { coins: st2.coins, owned: st2.owned.length, fragments: st2.fragments, modal: modal2 }
    assert(OLD_OWNED.every((id) => st2.owned.includes(id)) && st2.owned.length === st.owned.length && st2.fragments === 23 && st2.coins === 1234 && modal2 === null, '二次启动旧档持久、无退款/弹窗', item.detail.afterReload)
  })
  await ctx.close()
}

// ============ E3 老存档首次进入补算补发（30 题→5 件音符发夹）且不重复 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await seedLegacySave(page, {
    user: { userId: 'qa_old_215b', nickname: '老玩家', coins: 500, level: 5, exp: 430, studyDays: 4, totalAnswered: 30, totalCorrect: 20, lastStudyDate: todayStr(), companionCollection: { owned: ['his-001'], fragments: 0, exclusive: {} }, companionOutfits: { owned: ['hat-paper-boat', 'top-robe'], layers: { top: 'top-robe' }, outfitRefunds: {}, legacyItemRefunds: {} } },
    game: { achievements: ['total_100', 'suit_history'], achievementRewardPaid: ['total_100'], levelProgress: { '1-1': { stars: 3, bestScore: 100, completed: true } }, unlockedLevels: ['1-1'], answerHistory: [], wrongQuestions: [], questionStats: {} },
    study: {}, settings: {}
  })
  await round.check('X215-R2-E3-backfill', '老存档补算补发：30 题→成就 ach-first-answers 与 5 件音符发夹入库、旧账本/金币/经验保留、抽屉计数 5/46、二次启动不重复', async (assert, item) => {
    log('E3 start')
    await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(2000)
    const modal = await readModal(page); const st = await readState(page)
    const def = ACH.defs.find((d) => d.id === 'ach-first-answers'); const expKeys = def.rewardItemIds.map((id) => `ach-first-answers:${id}`)
    item.detail = { modal, achievements: st.achievements, owned: st.owned, coins: st.coins, exp: st.exp, ledger: st.achievementItemRewardPaid, oldLedger: st.achievementRewardPaid }
    assert(modal === null, '无旧件弹窗', modal)
    assert(st.achievements.includes('total_100') && st.achievements.includes('suit_history') && st.achievements.includes('ach-first-answers'), '旧成就保留 + 补算闩锁 ach-first-answers', st.achievements)
    assert(def.rewardItemIds.every((id) => st.owned.includes(id)) && st.owned.includes('hat-paper-boat') && st.owned.includes('top-robe'), '补发 5 件音符发夹入库，旧 owned 保留', st.owned)
    assert((st.achievementRewardPaid || []).includes('total_100') && expKeys.every((k) => st.achievementItemRewardPaid.includes(k)) && st.achievementItemRewardPaid.length === 5, '旧金币账本 total_100 保留；新发饰账本 5 条', { old: st.achievementRewardPaid, ledger: st.achievementItemRewardPaid })
    assert(st.coins === 500 && st.exp === 430, '补发不改金币/经验（500/430）', { c: st.coins, e: st.exp })
    await enterCompanion(page); await sleep(350)
    const row = await page.evaluate(() => { const r = document.querySelector('.pw-cat[data-category="hairClip"]'); return r ? { count: r.querySelector('.pw-cat-count')?.textContent.trim(), status: r.querySelector('.pw-cat-status-text')?.textContent.trim() } : null })
    item.detail.hairClipRow = row
    assert(row && row.count === '5/46' && row.status === '审核中 8', '衣橱分类行联动：发夹 5/46（审核中 8）', row)
    await shot(page, 'reg2e/03-backfill-wardrobe.jpg', { quality: 68 })
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1700)
    const st2 = await readState(page)
    item.detail.afterReload = { owned: st2.owned.length, firstOwned: st.owned.length, ledger: st2.achievementItemRewardPaid.length, coins: st2.coins, exp: st2.exp }
    assert(st2.owned.length === st.owned.length && st2.achievementItemRewardPaid.length === 5 && new Set(st2.achievementItemRewardPaid).size === 5 && (st2.achievementRewardPaid || []).includes('total_100') && st2.coins === 500 && st2.exp === 430, '二次启动不重复发放/记账，旧账本与金币/经验不变', item.detail.afterReload)
  })
  await ctx.close()
}

// ============ E4 QA-215-02：集卡成套赠品仍发放已下架旧件，新用户下次启动弹“旧件下架”且每次启动重复 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  const giftDbg = () => page.evaluate(() => { const p = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = p._s.get('user'); return { owned: [...(u.companionOutfits?.owned || [])], ledger: { ...(u.companionOutfits?.legacyItemRefunds || {}) }, cards: [...(u.companionCards?.owned || [])], coins: u.coins } })
  await round.check('X215-R2-E4-cardset-gift', '【QA-215-02】新用户通过 BOSS 关解锁 5 张历史七上知识卡：集卡赠品仍写已下架旧件 hat-graduate，下次启动弹“旧件下架 已返还 0 金币”，再进个人页反复补发（复现缺陷，期望：新用户不弹迁移提示、旧件 0 残留）', async (assert, item) => {
    log('E4 start')
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(500)
    await page.evaluate(() => {
      const p = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const g = p._s.get('game'); const u = p._s.get('user')
      const lvl = {}
      for (let c = 1; c <= 5; c += 1) for (let l = 1; l <= 3; l += 1) lvl[`${c}-${l}`] = { stars: 1, bestScore: 60, completed: true }
      g.levelProgress = { ...(g.levelProgress || {}), ...lvl }; g.unlockedLevels = Object.keys(lvl); g.saveToStorage(); u.saveToStorage()
    })
    // 进入个人页：onShow 走 unlockCardsFromProgress → unlockKnowledgeCards → 集齐 5 张发赠品
    await gotoHash(page, '#/pages/profile/profile'); await sleep(1800)
    const s1 = await giftDbg()
    // 伙伴页集卡面板仍展示已下架旧件名称
    await gotoHash(page, '#/packageQuiz/companion/companion')
    await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 }).catch(() => {}); await sleep(1200)
    const groups = await page.evaluate(() => [...document.querySelectorAll('.companion-group')].map((g) => g.innerText.replace(/\s+/g, ' ').trim()))
    item.detail = { afterProfile: s1, cardSetPanel: groups }
    assert(s1.cards.length === 5 && s1.owned.length === 0, '解锁 5 张历史七上知识卡后 owned 不应写入已下架旧件（实际写入 hat-graduate）', { cards: s1.cards, owned: s1.owned })
    assert(!groups.some((t) => /赠\s*学士帽/.test(t)), '集卡面板不应再宣传已下架旧件奖励（实际显示“赠 学士帽”）', groups)
    // 回首页模拟下次冷启动
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(800)
    item.detail.beforeLaunch2 = await giftDbg()
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1300)
    const modal2 = await readModal(page); const s2 = await giftDbg()
    item.detail.launch2 = { modal: modal2, state: s2 }
    assert(modal2 === null, '新用户下次启动不应弹“旧件下架”迁移提示（实际弹出：已返还 0 金币。已移除 1 件旧件）', { modal: modal2, state: s2 })
    await shot(page, 'reg2e/04-qa215-02-launch2-modal.jpg', { quality: 70 })
    // 关闭弹窗 → 再进个人页 → 赠品被再次补发 → 第三次启动再次弹窗
    await page.evaluate(() => { const m = [...document.querySelectorAll('.uni-modal')].find((x) => x.getBoundingClientRect().height > 0); const b = m && [...m.querySelectorAll('*')].find((e) => e.innerText && e.innerText.trim() === '知道了'); if (b) b.click() }); await sleep(400)
    await gotoHash(page, '#/pages/profile/profile'); await sleep(1500)
    const s3 = await giftDbg()
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(600)
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1300)
    const modal3 = await readModal(page); const s4 = await giftDbg()
    item.detail.launch3 = { afterProfileAgain: s3, modal: modal3, state: s4 }
    assert(modal3 === null && s3.owned.length === 0, '二次进入个人页后再次启动仍不弹迁移提示（实际每次启动都弹）', { afterProfileAgain: s3, modal: modal3, state: s4 })
  })
  await ctx.close()
}

const saved = saveRound(round, 'reg2e')
console.log('counts', JSON.stringify(round.counts))
console.log('failed', round.checks.filter((c) => !c.passed).map((c) => ({ id: c.id, failures: c.failures })))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(round.counts.failedAssertions ? 2 : 0)
