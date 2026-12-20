/**
 * beta.13 第二轮 A：版本/归档、205 上架与 118 服饰回归、成就发放与幂等、旧档升级/补算补发
 */
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import {
  DATA, REPO_ROOT, BASE, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, seedLegacySave,
  gotoHash, seedState, readState, waitFor, waitHome, waitCompanion, waitLook, sceneSnapshot, shot, saveRound, sleep,
  enterCompanion, openShopDrawer, pwRows, pwCards, openPwCategory, collapsePw, scrollDetailBottom, pwSearch, toastTexts
} from './lib.mjs'

const CONTRACT = JSON.parse(fs.readFileSync(path.join(DATA, 'wardrobe-contract.json'), 'utf-8'))
const NEW = JSON.parse(fs.readFileSync(path.join(DATA, 'new-items.json'), 'utf-8'))
const ACH = JSON.parse(fs.readFileSync(path.join(DATA, 'achievements.json'), 'utf-8'))
const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const ROOT_LOGS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../logs')
const round = createRound('round2a2')
const srv = await ensureServer()
const ARCHIVE = '/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-beta14/xingya-h5-beta14-6ef5627.tar.gz'
const updates = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'updates/version.json'), 'utf-8'))
round.environment = {
  baseUrl: BASE, archive: ARCHIVE,
  commit: execSync('git rev-parse HEAD', { cwd: REPO_ROOT }).toString().trim(),
  branch: execSync('git rev-parse --abbrev-ref HEAD', { cwd: REPO_ROOT }).toString().trim(),
  node: process.version,
  serverVersionJson: srv.version || null,
  packageVersion: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf-8')).version,
  manifest: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src/manifest.json'), 'utf-8')),
  gradle: execSync('grep -E "versionCode|versionName" android/app/build.gradle', { cwd: REPO_ROOT }).toString().trim().split('\n'),
  updatesTop: { apkVersionName: updates.apkVersionName, apkVersion: updates.apkVersion, contentVersion: updates.contentVersion },
  apkPointer: updates.packages?.apk || null
}
const browser = await launchBrowser()
const log = (...a) => console.error('[r2a]', new Date().toISOString().slice(11, 19), ...a)
const cardById = (page, id) => page.locator(`.pw-card[data-item-id="${id}"]`).first()
const inShop = (page, fn, arg) => page.evaluate(({ fnSrc, arg }) => { const root = '.shop-partner-view'; return (new Function('root', 'arg', fnSrc))(root, arg) }, { fnSrc: fn, arg })

// ============ 3. 成就达成发放（13 件）+ 审核 4 件不发放 + 抽屉联动 + 幂等 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B14-R2-3', '成就达成：3 个普通成就 13 件发放并写入账本；审核 4 件只闩锁不发放；抽屉行/分组计数联动；二次进入幂等', async (assert, item) => {
    log('R2-3 start')
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(400)
    const lvl = {}; for (let c = 1; c <= 10; c += 1) for (let l = 1; l <= 3; l += 1) lvl[`${c}-${l}`] = { stars: 1, bestScore: 60, completed: true }
    const tenCol = COLL.items.slice(0, 10).map((x) => x.id)
    await page.evaluate(({ lvl, tenCol }) => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user'); const store = pinia._s.get('game')
      user.coins = 500; user.exp = 120; user.totalAnswered = 30; user.totalCorrect = 20
      user.companionCollection = { ...(user.companionCollection || {}), owned: tenCol, fragments: 120, exclusive: {} }
      user.companionOutfits = { ...(user.companionOutfits || {}), owned: [], layers: {}, outfitRefunds: {} }
      store.achievements = []; store.achievementItemRewardPaid = []; store.levelProgress = lvl; store.unlockedLevels = Object.keys(lvl)
      user.saveToStorage(); store.saveToStorage()
    }, { lvl, tenCol })
    await sleep(450); await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1800)
    const st = await readState(page)
    const byId = new Map(ACH.defs.map((d) => [d.id, d]))
    const expectedNormal = ['ach-first-answers', 'ach-fragments-120', 'ach-first-ten-collectibles']
    const holdItems = byId.get('ach-content-bronze-review').rewardItemIds
    const expectedItems = expectedNormal.flatMap((id) => byId.get(id).rewardItemIds)
    const expLedger = expectedNormal.flatMap((id) => byId.get(id).rewardItemIds.map((it) => `${id}:${it}`))
    item.detail = { achievements: st.achievements, ownedCount: st.owned.length, ledger: st.achievementItemRewardPaid, coins: st.coins }
    const extraOwned = st.owned.filter((id) => !expectedItems.includes(id))
    assert(st.achievements.includes('ach-content-bronze-review') && expectedNormal.every((id) => st.achievements.includes(id)), '4 个成就已闩锁（3 普通 + 1 审核）', st.achievements)
    assert(expectedItems.every((id) => st.owned.includes(id)) && extraOwned.every((id) => id === 'hat-graduate') && extraOwned.length <= 1, '普通成就奖励 13 件全部入库（仅允许默认件 hat-graduate 额外存在）', { owned: st.owned.length, extraOwned, missing: expectedItems.filter((id) => !st.owned.includes(id)) })
    assert(holdItems.every((id) => !st.owned.includes(id) && !st.achievementItemRewardPaid.some((k) => k.endsWith(':' + id))), '审核 4 件不发放、不写账本', holdItems)
    assert(expLedger.every((k) => st.achievementItemRewardPaid.includes(k)) && st.achievementItemRewardPaid.length === 13, '发放账本 13 条（`${achId}:${itemId}`）', st.achievementItemRewardPaid.length)
    assert(st.coins === 500 && st.exp === 120, '成就发放不改金币/经验', { coins: st.coins, exp: st.exp })
    // 抽屉行/分组联动
    await enterCompanion(page)
    const rows = await pwRows(page)
    const rmap = Object.fromEntries(rows.map((r) => [r.key, r]))
    const groups = await page.evaluate(() => [...document.querySelectorAll('.pw-group-heading')].map((g) => g.innerText.replace(/\s+/g, ' ').trim()))
    const toolsSub = (await page.locator('.pw-tools-sub').innerText()).trim()
    item.detail.rows = { ownedTotal: st.owned.length, hairClip: rmap.hairClip?.count, headwear: rmap.headwear?.count, ear: rmap.ear?.count, tool: rmap.tool?.count, missing: { hairClip: rmap.hairClip?.missing, ear: rmap.ear?.missing } }
    const reviewIds = ACH.items.filter((x) => x.contentHold).map((x) => x.itemId)
    const shelfOwned = st.owned.filter((id) => CONTRACT.shelfIds.includes(id) && !reviewIds.includes(id)).length
    const legacyOwnedCount = st.owned.filter((id) => !CONTRACT.shelfIds.includes(id)).length
    const catOwned = (key) => { const c = CONTRACT.categories.find((x) => x.key === key); return st.owned.filter((id) => c.itemIds.includes(id) && !reviewIds.includes(id)).length }
    const headOwned = ['headwear', 'hairClip', 'glasses', 'ear'].reduce((sum, k) => sum + catOwned(k), 0)
    const carryOwned = ['back', 'tool'].reduce((sum, k) => sum + catOwned(k), 0)
    item.detail.counts = { shelfOwned, legacyOwnedCount, headOwned, carryOwned }
    assert(rmap.hairClip?.count === '6/46' && rmap.ear?.count === '2/8' && rmap.tool?.count === '3/20' && rmap.headwear?.count === `${catOwned('headwear')}/34`, '抽屉行计数联动：发夹 6/46、耳饰 2/8、道具 3/20、头饰随已拥有件联动', { rows: item.detail.rows })
    assert(rmap.hairClip?.missing === '未得 40' && rmap.ear?.missing === '未得 6' && rmap.hairClip?.hint === '8 件审核中' && groups[0] === `头部造型 ${headOwned}/120` && groups[2] === `随行搭配 ${carryOwned}/43` && groups.includes(`我的旧款 ${legacyOwnedCount}/${legacyOwnedCount}`) && toolsSub === `已拥有 ${shelfOwned}/205 · 一次只展开一类`, '未得数/提示/分组/工具条计数与已拥有数联动正确（含默认初始件「我的旧款 1/1」）', { rows: item.detail.rows, groups, toolsSub })
    // 已发放件可试穿/穿戴，审核件仍不可购买
    await openPwCategory(page, 'hairClip')
    await pwSearch(page, '音符发夹')
    const music = await pwCards(page)
    const granted = music.find((c) => c.id === 'ah1-clip-music')
    assert(granted && granted.owned === 'true' && granted.action === '穿戴' && granted.flag !== '审核中', '已发放的「音符发夹」抽屉内已拥有且可穿戴', granted)
    await pwSearch(page, '宪法')
    const review = (await pwCards(page)).find((c) => c.id === 'cw2-clip-constitution')
    assert(review && review.state === 'review' && review.owned === 'false' && review.action === '审核预览', '审核件（宪法书签流苏发夹）仍未拥有、仅预览', review)
    // 成就页 23 卡
    await gotoHash(page, '#/packageQuiz/achievements/achievements'); await page.locator('.series-chip').first().waitFor({ timeout: 15000 }); await sleep(500)
    const chip = page.locator('.series-chip').filter({ hasText: '星芽装扮' }).first(); if (await chip.count()) { await chip.click({ timeout: 20000 }); await sleep(500) }
    const tiles = await page.evaluate(() => [...document.querySelectorAll('.tile')].map((t) => ({ name: t.querySelector('.name')?.textContent.trim(), state: t.querySelector('.state')?.textContent.trim(), detail: t.querySelector('.detail')?.textContent.trim(), unlocked: t.classList.contains('unlocked'), rewards: [...t.querySelectorAll('.reward-chip')].map((r) => ({ t: r.textContent.trim(), cls: r.className })) })))
    const normalNames = expectedNormal.map((id) => byId.get(id).name)
    const normalTiles = tiles.filter((t) => normalNames.includes(t.name))
    assert(tiles.length === 23 && normalTiles.length === 3 && normalTiles.every((t) => t.state === '已获得' && t.rewards.every((r) => r.cls.includes('owned'))), '成就页 23 卡：3 个普通成就显示已获得且奖励 chip 已拥有', { tiles: tiles.length, normalTiles: normalTiles.map((t) => ({ n: t.name, s: t.state })) })
    const holdTile = tiles.find((t) => t.state === '内容审核中' && t.detail.includes('进度已达成'))
    assert(holdTile && holdTile.rewards.every((r) => r.cls.includes('pending') && /审核中/.test(r.t)), '审核成就卡：进度已达成 · 内容审核中，奖励未拥有', holdTile && { n: holdTile.name, s: holdTile.state })
    await shot(page, 'round2/04-achievements-after-grant.jpg', { quality: 70 })
    // 幂等
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1700)
    const st2 = await readState(page)
    item.detail.afterReload = { owned: st2.owned.length, firstOwned: st.owned.length, ledger: st2.achievementItemRewardPaid.length, coins: st2.coins, exp: st2.exp, achievements: st2.achievements.length }
    const ledgerSame = st2.achievementItemRewardPaid.length === 13 && new Set(st2.achievementItemRewardPaid).size === 13 && st.achievementItemRewardPaid.every((k) => st2.achievementItemRewardPaid.includes(k))
    const normalSettlement = st2.achievements.length > st.achievements.length && st2.coins >= 500 && st2.exp >= 120
    assert(st2.owned.length === st.owned.length && ledgerSame && !st2.achievements.some((a) => a.startsWith('ach-content-') && st2.owned.some((id) => holdItems.includes(id))), '二次启动幂等：owned 数不变、发饰账本 13 条不重复；其余成就结算增加金币/经验/成就数属正常', { ...item.detail.afterReload, normalSettlement })
  })
  await ctx.close()
}

// ============ 4. beta.10 旧存档升级（不触发补发） ============
{
  const OLD_OWNED = ['hat-paper-boat', 'hat-hourglass', 'hat-rocket', 'hat-lighthouse', 'helm-diver', 'b6-hat-antenna', 'b6-glass-bolt', 'b6-glass-heart', 'b6-iris-galaxy', 'b6-mask-lucky-star', 'b6-tool-pencil', 'back-cape', 'back-pack', 'top-robe', 'top-jacket', 'bot-pants', 'bot-skirt', 'b7-bottom-star-shorts', 'shoe-sneaker', 'b7-shoe-orbit-runner', 'hc-ink', 'hc-honey', 'mouth-smile', 'hair-short', 'hair-wave', 'cw2-hat-nest', 'cw2-hat-fox', 'cw2-clip-satellite', 'cw2-clip-constitution', 'cw2-clip-molecule', 'cw2-clip-coin', 'cw2-ear-leaf', 'cw2-ear-crystal', 'cw2-mask-butterfly', 'cw2-back-yarn', 'cw2-tool-compass', 'cw2-tool-sand']
  const OLD_LAYERS = { headwear: 'b6-hat-antenna', hairClip: 'cw2-clip-molecule', ear: 'cw2-ear-leaf', glasses: 'b6-glass-bolt', mask: '', iris: 'b6-iris-galaxy', top: 'top-robe', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-orbit-runner', back: 'back-cape', tool: 'b6-tool-pencil', hairColor: 'hc-ink', mouth: 'mouth-smile', hair: 'hair-wave', face: '', beard: '', gloves: '', badge: '', bg: '' }
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await seedLegacySave(page, {
    user: { userId: 'qa_b10_b13', nickname: '老玩家', coins: 1234, level: 5, exp: 430, totalAnswered: 20, totalCorrect: 18, companionOutfits: { owned: OLD_OWNED, layers: OLD_LAYERS, outfitRefunds: {} }, companionCollection: { owned: ['his-001', 'his-005', 'geo-001', 'mor-004', 'bio-008', 'che-012'], fragments: 23, exclusive: { 'his-002': 2 } }, companionCards: { owned: [], dup: {} } },
    game: { achievements: ['first_blood', 'answer_30', 'correct_30', 'combo_5', 'review_50'], achievementRewardPaid: ['first_blood'], unlockedLevels: ['1-1', '1-2'], levelProgress: { '1-1': { stars: 3, bestScore: 100, completed: true } } },
    study: {}, settings: {}
  })
  await round.check('B14-R2-4', 'beta.10 旧存档升级：37 owned/19 层/6 收藏/23 残片/5 旧成就保留、不误发 88 件、抽屉「我的旧款」仅回显已拥有、3D 正常', async (assert, item) => {
    log('R2-4 start')
    await gotoHash(page, '#/pages/index/index'); assert(await waitHome(page, 25000), '旧档首页渲染'); await sleep(1800)
    const st = await readState(page)
    const boundIds = ACH.items.map((x) => x.itemId)
    const newNotOld = boundIds.filter((id) => !OLD_OWNED.includes(id))
    assert(st.coins === 1234 && st.level === 5 && st.exp === 430 && st.totalAnswered === 20, '金币/等级/经验/答题累计保留', { c: st.coins, lv: st.level, e: st.exp, ta: st.totalAnswered })
    const extraOld = st.owned.filter((id) => !OLD_OWNED.includes(id))
    assert(OLD_OWNED.every((id) => st.owned.includes(id)) && extraOld.every((id) => id === 'hat-graduate') && extraOld.length <= 1, '37 件旧 owned 全部保留且无误发（仅允许默认初始件 hat-graduate）', { n: st.owned.length, extraOld })
    assert(Object.entries(OLD_LAYERS).every(([k, v]) => (st.layers[k] || '') === v), '19 个旧外观字段全部保留', { diff: Object.entries(OLD_LAYERS).filter(([k, v]) => (st.layers[k] || '') !== v) })
    assert(['his-001', 'his-005', 'geo-001', 'mor-004', 'bio-008', 'che-012'].every((id) => st.collectionOwned.includes(id)) && st.fragments === 23, '收藏 6 件 + 残片 23 保留', { c: st.collectionOwned, f: st.fragments })
    assert(['first_blood', 'answer_30', 'correct_30', 'combo_5', 'review_50'].every((id) => st.achievements.includes(id)) && st.achievementRewardPaid.includes('first_blood'), '5 项旧成就与旧账本保留', { a: st.achievements })
    assert(!st.achievements.includes('ach-first-answers') && !st.owned.some((id) => newNotOld.includes(id)), 'totalAnswered=20 未触发补发；88 件非旧档持有的成就绑定件未自动拥有', { gained: st.owned.filter((id) => newNotOld.includes(id)).length })
    await enterCompanion(page)
    const lookOk = await waitLook(page, { top: 'top-robe', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-orbit-runner', hairClip: 'cw2-clip-molecule' }, 10000)
    const snap = await sceneSnapshot(page)
    assert(lookOk && snap?.dbg.hairColor === 'hc-ink', '旧外观在 3D 中正常渲染', { look: snap?.look, hair: snap?.dbg.hairColor })
    const rows = await pwRows(page)
    const legacy = rows.find((r) => r.key === 'legacy')
    const rmap = Object.fromEntries(rows.map((r) => [r.key, r]))
    const toolsSub = (await page.locator('.pw-tools-sub').innerText()).trim()
    const reviewIds = ACH.items.filter((x) => x.contentHold).map((x) => x.itemId)
    const expOwned = (c) => st.owned.filter((id) => c.itemIds.includes(id) && !reviewIds.includes(id)).length
    const catCountOk = CONTRACT.categories.every((c) => rmap[c.key]?.count === `${expOwned(c)}/${c.total}`)
    const shelfOwned = CONTRACT.categories.reduce((sum, c) => sum + expOwned(c), 0)
    const legacyOwned = st.owned.filter((id) => !CONTRACT.shelfIds.includes(id)).length
    const ownedReview = st.owned.filter((id) => reviewIds.includes(id)).length
    assert(legacy && legacy.name === '我的旧款' && legacy.hint === '仅已拥有' && legacy.count === `${legacyOwned}/${legacyOwned}`, `抽屉出现「我的旧款」分类行（仅已拥有，${legacyOwned} 件旧款）`, legacy)
    assert(toolsSub === `已拥有 ${shelfOwned}/205 · 一次只展开一类` && catCountOk && shelfOwned + legacyOwned + ownedReview === st.owned.length, `工具条 ${shelfOwned}/205；14 分类行计数与旧档持有逐一吻合（旧款 ${legacyOwned} + 审核旧持有 ${ownedReview} + 上架可计 ${shelfOwned} = ${st.owned.length}）`, { toolsSub, counts: CONTRACT.categories.map((c) => `${c.key}:${rmap[c.key]?.count}`), shelfOwned, legacyOwned, ownedReview })
    // 展开旧款：旧款条目可穿戴、无价格/购买按钮
    const legacyRow = page.locator('.pw-cat[data-category="legacy"]'); await legacyRow.scrollIntoViewIfNeeded(); await legacyRow.click(); await sleep(450)
    const legacyCards = await pwCards(page)
    const legacySummary = (await page.locator('.pw-summary').innerText()).replace(/\s+/g, ' ')
    item.detail = { legacyRow: legacy, legacyCount: legacyCards.length, legacySummary: legacySummary.slice(0, 120), toolsSub }
    assert(legacyCards.length === legacyCards.filter((c) => c.owned === 'true').length && legacyCards.every((c) => c.state === 'legacy' || c.owned === 'true') && legacyCards.every((c) => c.action === '穿戴' || c.action === '使用中'), '我的旧款仅含已拥有件，按钮为穿戴/使用中，无购买入口', { n: legacyCards.length, actions: [...new Set(legacyCards.map((c) => c.action))] })
    assert(/旧款仅回显已拥有，不再出售/.test(legacySummary), '旧款概要说明「旧款仅回显已拥有，不再出售」', legacySummary.slice(0, 120))
    await shot(page, 'round2/05-legacy-drawer.jpg', { quality: 68 })
    // 新分类状态
    await collapsePw(page); await openPwCategory(page, 'headwear')
    await pwSearch(page, '深海潜水盔')
    const helm = (await pwCards(page))[0]
    assert(helm && helm.owned === 'true' && helm.state === 'coins' && helm.action === '穿戴', '旧档已拥有的潜水盔在新抽屉内显示已拥有且可穿戴', helm && { id: helm.id, owned: helm.owned, flag: helm.flag, action: helm.action })
    // 新件状态抽样：未拥有的金币件/成就件/审核件/mor-007
    await collapsePw(page); await openPwCategory(page, 'glasses')
    await pwSearch(page, '史官明镜')
    const objGlass = (await pwCards(page))[0]
    assert(objGlass && objGlass.owned === 'false' && objGlass.state === 'coins' && objGlass.price.replace(/\s+/g, '') === '180', '未拥有的金币件（史官明镜）状态正确（W02：价格 180 + 金币图标，无“金币”文字）', objGlass)
    await collapsePw(page); await openPwCategory(page, 'hairClip'); await pwSearch(page, '五星红旗')
    const mor = await page.evaluate(() => ({ cards: document.querySelectorAll('.pw-card').length, dom: document.querySelectorAll('[data-item-id="cw4-clip-flag"]').length, title: document.querySelector('.pw-empty-title')?.textContent.trim() }))
    assert(mor.cards === 0 && mor.dom === 0 && mor.title === '没找到这个名字', 'mor-007 抽屉内不可见', mor)
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1600)
    const st2 = await readState(page)
    assert(OLD_OWNED.every((id) => st2.owned.includes(id)) && st2.owned.length === st.owned.length && st2.fragments === 23 && st2.coins === 1234, '二次启动旧档持久（owned 数不变/23 残片/1234 金币）', { o: st2.owned.length, f: st2.fragments, c: st2.coins })
  })
  await ctx.close()
}

// ============ 5. 老存档首次进入补算补发（30 题→5 件）且不重复 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await seedLegacySave(page, {
    user: { userId: 'qa_old_b13', nickname: '老玩家', coins: 500, level: 5, exp: 430, totalAnswered: 30, totalCorrect: 20, companionCollection: { owned: ['his-001'], fragments: 0, exclusive: {} }, companionOutfits: { owned: ['history-robe', 'top-robe'], layers: { top: 'top-robe' }, outfitRefunds: {} } },
    game: { achievements: ['total_100', 'suit_history'], achievementRewardPaid: ['total_100'], levelProgress: { '1-1': { stars: 3, bestScore: 100, completed: true } }, unlockedLevels: ['1-1'], answerHistory: [], wrongQuestions: [], questionStats: {} },
    study: {}, settings: {}
  })
  await round.check('B14-R2-5', '老存档首次进入自动补算补发（30 题→5 件音符发夹），保留旧成就/旧账本/金币，抽屉联动且二次进入不重复', async (assert, item) => {
    log('R2-5 start')
    await gotoHash(page, '#/pages/index/index'); await waitHome(page, 25000); await sleep(2000)
    const st = await readState(page)
    const def = ACH.defs.find((d) => d.id === 'ach-first-answers')
    const expKeys = def.rewardItemIds.map((id) => `ach-first-answers:${id}`)
    assert(st.achievements.includes('total_100') && st.achievements.includes('suit_history') && st.achievements.includes('ach-first-answers'), '旧成就保留 + 补算闩锁 ach-first-answers', st.achievements)
    assert(def.rewardItemIds.every((id) => st.owned.includes(id)) && st.owned.includes('history-robe') && st.owned.includes('top-robe'), '补发 5 件音符发夹入库，旧 owned 保留', { owned: st.owned })
    assert((st.achievementRewardPaid || []).includes('total_100') && expKeys.every((k) => st.achievementItemRewardPaid.includes(k)) && st.achievementItemRewardPaid.length === 5, '旧金币账本 total_100 保留；新发饰账本 5 条', { old: st.achievementRewardPaid, ledger: st.achievementItemRewardPaid })
    assert(st.coins === 500 && st.exp === 430, '补发不改金币/经验', { c: st.coins, e: st.exp })
    await enterCompanion(page)
    const rows = await pwRows(page)
    const rmap = Object.fromEntries(rows.map((r) => [r.key, r]))
    const toolsSub = (await page.locator('.pw-tools-sub').innerText()).trim()
    assert(rmap.hairClip?.count === '5/46' && rmap.hairClip?.missing === '未得 41' && rmap.hairClip?.hint === '8 件审核中' && toolsSub === `已拥有 ${st.owned.length}/205 · 一次只展开一类`, '抽屉联动：发夹 5/46、未得 41、总拥有数与状态一致', { hairClip: rmap.hairClip, toolsSub, owned: st.owned.length })
    await openPwCategory(page, 'hairClip')
    await pwSearch(page, '音符发夹')
    const music = await pwCards(page)
    assert(music.length === 1 && music[0].id === 'ah1-clip-music' && music[0].owned === 'true' && music[0].action === '穿戴', '补发的「音符发夹」在抽屉内已拥有且可穿戴', music[0])
    await page.locator('.pw-empty-btn[data-action="clear-filter"], .pw-search-clear').first().click().catch(() => {})
    await collapsePw(page); await openPwCategory(page, 'hairClip')
    await shot(page, 'round2/06-legacy-backfill-drawer.jpg', { quality: 68 })
    await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(1700)
    const st2 = await readState(page)
    assert(st2.owned.length === st.owned.length && st2.achievementItemRewardPaid.length === 5 && new Set(st2.achievementItemRewardPaid).size === 5 && (st2.achievementRewardPaid || []).includes('total_100') && st2.coins === 500 && st2.exp === 430, '二次启动不重复发放/记账，旧账本与金币/经验不变', { owned: st2.owned.length, firstOwned: st.owned.length, ledger: st2.achievementItemRewardPaid.length })
  })
  await ctx.close()
}

await browser.close()
const saved = saveRound(round, 'round2a2')
console.log(`ROUND2A saved ${saved.out}`)
console.log(`ROUND2A summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 16).join('\n  '))
process.exit(0)
