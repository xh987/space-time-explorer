/** beta.12 第二轮（A）：118 件服饰覆盖/抽样试穿/商店、组合/潜水盔、beta.10 旧存档升级 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, seedLegacySave,
  gotoHash, seedState, readState, waitFor, waitHome, waitCompanion, waitLook, sceneSnapshot, shot, saveRound, sleep
} from './lib.mjs'

const META = JSON.parse(fs.readFileSync(path.join(DATA, 'new-items.json'), 'utf-8'))
const ALL = META.all
const BY_ID = new Map(ALL.map((x) => [x.id, x]))
const SLOT_LABEL = { hairColor: '发色', headwear: '头饰', hairClip: '发夹', ear: '耳饰', mask: '面具', glasses: '眼镜', iris: '虹膜', top: '上衣', bottom: '下衣', shoes: '鞋', back: '背饰', tool: '手持' }
const BODY = ALL.filter((x) => x.batch === 'apparel-body')
const BOUND = ALL.filter((x) => x.achievement)
const SAMPLE = ['cw3-hat-feather', 'ah1-hat-crane', 'cw5-hat-koala', 'cw3-clip-oracle', 'ah1-clip-daisy', 'cw8-clip-armor', 'cw3-ear-shell', 'ah1-ear-cherry', 'cw3-mask-scale', 'cw2-mask-butterfly', 'cw3-back-seedbag', 'b7-back-orbit-pack', 'cw3-tool-gavel', 'b7-tool-field-lens', 'ah1-glass-hex', 'ah1-glass-browline', 'b7-coat-cloud', 'b7-coat-sun', 'b7-bottom-wide-denim', 'b7-bottom-winter-cargo', 'b7-shoe-mary-jane', 'b7-shoe-trail'].map((id) => BY_ID.get(id))
const round = createRound('round2a')
await ensureServer()
const browser = await launchBrowser()
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const chipByName = (page, name) => page.locator('.partner-chip').filter({ has: page.locator('.partner-chip-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
const rowByName = (page, name) => page.locator('.shop-layer .shop-row').filter({ has: page.locator('.shop-row-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()

// ---------- 1. 覆盖 + 试穿 + 商店 ----------
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B12-R2-1', '118 件新服饰：货架/商店覆盖、22 件逐槽位抽样试穿、商店购买与锁定', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(350)
    await seedState(page, { coins: 10000 }); await sleep(300)
    await gotoHash(page, '#/packageQuiz/companion/companion'); await waitCompanion(page); await sleep(500)
    const shelf = await page.evaluate(() => [...document.querySelectorAll('.partner-slot')].map((r) => ({ row: (r.querySelector('.partner-slot-name')?.textContent || '').trim(), chips: [...r.querySelectorAll('.partner-chip')].map((c) => ({ name: (c.querySelector('.partner-chip-name')?.textContent || '').trim(), state: (c.querySelector('.partner-chip-state')?.textContent || '').trim() })) })))
    const sMap = new Map(); for (const r of shelf) for (const c of r.chips) sMap.set(c.name, { ...c, row: r.row })
    const missing = [], badState = [], badSlot = []
    for (const it of ALL) {
      const f = sMap.get(it.name)
      if (it.id === 'cw4-clip-flag') { if (f) missing.push('mor-007 可见'); continue }
      if (!f) { missing.push(it.id); continue }
      const exp = it.achievement ? (it.contentHold ? '内容审核中' : '成就解锁') : `${it.price} 金币`
      if (f.state !== exp) badState.push({ id: it.id, a: f.state, e: exp })
      if (f.row !== SLOT_LABEL[it.slot]) badSlot.push({ id: it.id, row: f.row })
    }
    assert(missing.length === 0, '117 件可见新件全部在货架（仅 mor-007 排除）', { missing })
    assert(badState.length === 0, '货架标签：86 成就解锁 / 13 内容审核中 / 18 金币价', { badState: badState.slice(0, 8), count: badState.length })
    assert(badSlot.length === 0, '新件槽位行正确', { badSlot: badSlot.slice(0, 5) })
    await shot(page, 'round2/01-shelf-overview.jpg', { quality: 68 })

    // 22 件逐槽位抽样试穿
    const before = await readState(page); const tRes = []
    for (const it of SAMPLE) {
      const r = { id: it.id, name: it.name, slot: it.slot, issues: [] }
      try {
        const chip = chipByName(page, it.name); await chip.scrollIntoViewIfNeeded()
        const st0 = (await chip.locator('.partner-chip-state').innerText()).trim()
        const exp0 = it.achievement ? (it.contentHold ? '内容审核中' : '成就解锁') : `${it.price} 金币`
        if (st0 !== exp0) r.issues.push(`初始状态 ${st0} != ${exp0}`)
        await chip.click(); await sleep(320)
        const bar = page.locator('.partner-trybar'); const bt = (await bar.innerText().catch(() => '')).replace(/\n/g, ' | ')
        if (!/试穿 1 件/.test(bt)) r.issues.push('试穿条异常:' + bt)
        const st1 = (await chip.locator('.partner-chip-state').innerText()).trim()
        if (!st1.startsWith('试穿中')) r.issues.push('芯片未变试穿中:' + st1)
        if (!(await waitLook(page, { [it.slot]: it.id }, 9000))) r.issues.push('look 未切换')
        await sleep(120); const snap = await sceneSnapshot(page)
        if ((snap?.look?.[it.slot] || '') !== it.id) r.issues.push('look 值不符')
        if (['headwear', 'hairClip', 'ear', 'mask', 'glasses', 'back', 'tool'].includes(it.slot)) {
          const ch = snap?.children?.[it.slot]
          if (!ch || ch.itemId !== it.id || !(ch.meshes > 0)) r.issues.push('GLB 子对象异常:' + JSON.stringify(ch))
        } else if (snap?.children?.[it.slot]) {
          const ch = snap.children[it.slot]; if (ch.itemId !== it.id || (it.slot !== 'top' && !(ch.meshes > 0))) r.issues.push('身体槽异常:' + JSON.stringify(ch))
        }
        const mid = await readState(page)
        if (mid.owned.includes(it.id) || mid.layers[it.slot] === it.id) r.issues.push('试穿落盘')
        await page.locator('.partner-trybar-cancel').click(); await sleep(300)
        if (!(await waitLook(page, { [it.slot]: '' }, 4000))) r.issues.push('清空后 look 未恢复')
      } catch (e) { r.issues.push('THROW ' + e.message) }
      tRes.push(r)
      assert(r.issues.length === 0, `[${it.id} ${it.name}] 试穿/3D/清空`, r.issues)
    }
    const after = await readState(page)
    assert(after.owned.length === before.owned.length && after.coins === before.coins, '试穿不改 owned/金币', { o: after.owned.length, c: after.coins })
    assert(tRes.filter((r) => r.issues.length === 0).length === SAMPLE.length, `抽样 ${SAMPLE.length} 件全部通过`, { failed: tRes.filter((r) => r.issues.length) })

    // 商店
    await page.close(); const p2 = await ctx.newPage(); await instrumentContexts(p2); round.attachListeners(p2, round)
    await gotoHash(p2, '#/pages/profile/profile'); await p2.locator('.shop-entry').waitFor({ timeout: 15000 }); await p2.locator('.shop-entry').click(); await p2.locator('.shop-layer').waitFor({ timeout: 10000 }); await sleep(500)
    const rows = await p2.evaluate(() => [...document.querySelectorAll('.shop-layer .shop-row')].map((r) => ({ name: (r.querySelector('.shop-row-name')?.textContent || '').trim(), btn: (r.querySelector('.shop-btn-state')?.textContent || '').trim(), owned: (r.querySelector('.shop-row-owned')?.textContent || '').trim(), price: (r.querySelector('.shop-row-price-num')?.textContent || '').trim() })))
    const rMap = new Map(rows.map((r) => [r.name, r])); const sm = [], sb = []
    for (const it of ALL) {
      const row = rMap.get(it.name)
      if (it.id === 'cw4-clip-flag') { if (row) sm.push('mor-007 在商店可见'); continue }
      if (!row) { sm.push(it.id); continue }
      if (it.batch === 'apparel-body') { if (row.btn !== '购买' || row.price !== String(it.price)) sb.push({ id: it.id, row }) }
      else if (it.contentHold) { if (row.btn !== '审核中' || !/内容审核中/.test(row.owned)) sb.push({ id: it.id, row }) }
      else if (it.achievement) { if (row.btn !== '成就解锁' || !/成就/.test(row.owned)) sb.push({ id: it.id, row }) }
    }
    assert(sm.length === 0 && sb.length === 0, '商店 117 件新件状态正确、无 mor-007', { sm, sb: sb.slice(0, 8) })
    const bodyBuy = await readState(p2); const rowBody = rowByName(p2, '云纹研学衣'); await rowBody.scrollIntoViewIfNeeded(); await rowBody.locator('.shop-btn').click(); await sleep(600)
    const bodyAfter = await readState(p2)
    assert(bodyAfter.coins === bodyBuy.coins - 190 && bodyAfter.owned.includes('b7-coat-cloud') && bodyAfter.layers.top === 'b7-coat-cloud', '身体件云纹研学衣金币购买/穿戴', { c0: bodyBuy.coins, c1: bodyAfter.coins, top: bodyAfter.layers.top })
    const lockedBefore = await readState(p2)
    for (const id of ['ah1-clip-music', 'cw2-clip-constitution']) { const it = BY_ID.get(id); const row = rowByName(p2, it.name); await row.scrollIntoViewIfNeeded(); await row.locator('.shop-btn').click(); await sleep(180) }
    const lockedAfter = await readState(p2)
    assert(lockedAfter.coins === lockedBefore.coins && !lockedAfter.owned.includes('ah1-clip-music') && !lockedAfter.owned.includes('cw2-clip-constitution'), '成就解锁/审核中件点击不扣款不入库', { c0: lockedBefore.coins, c1: lockedAfter.coins })
    const api = await p2.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const user = pinia._s.get('user'); const s0 = JSON.stringify({ c: user.coins, o: user.companionOutfits?.owned || [] })
      const r = [user.buyPartnerLayer('hairClip', 'ah1-clip-music'), user.buyPartnerLayer('hairClip', 'cw4-clip-flag'), user.buyPartnerLayers([{ slot: 'hairClip', id: 'cw2-clip-constitution' }, { slot: 'top', id: 'top-jacket' }]), user.wearPartnerLayer('hairClip', 'cw4-clip-flag', true)]
      return { results: r, unchanged: s0 === JSON.stringify({ c: user.coins, o: user.companionOutfits?.owned || [] }) }
    })
    assert(api.results.every((r) => !r.ok) && api.unchanged, 'API：成就/审核/mor-007 不可购买、不可强制穿戴、批量整单拒绝', api.results.map((r) => r.reason))
    item.detail = { shelfRows: shelf.length, shelfNew: 117, shelfBad: badState.length, sample: tRes.length, sampleFail: tRes.filter((r) => r.issues.length), shopRows: rows.length, shopMissing: sm, shopBad: sb.length, api: api.results.map((r) => r.reason) }
    await p2.close()
  })
  await ctx.close()
}

// ---------- 2. 组合 / 发色 / 潜水盔 ----------
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  const OWNED = ['hc-ink', 'hc-honey', 'b6-hat-antenna', 'b6-glass-bolt', 'b6-iris-galaxy', 'cw3-clip-oracle', 'cw3-ear-shell', 'cw3-back-seedbag', 'cw3-tool-gavel', 'cw3-mask-scale', 'b6-mask-fox', 'ah1-glass-hex', 'helm-diver', 'hat-paper-boat']
  const clickChip = async (n, w = 500) => { const c = chipByName(page, n); await c.scrollIntoViewIfNeeded(); await c.click(); await sleep(w) }
  await round.check('B12-R2-2', '发色、7 槽位组合、面具冲突、透明镜片+虹膜、潜水盔清件', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
    await seedState(page, { coins: 5000, owned: OWNED }); await sleep(300)
    await gotoHash(page, '#/packageQuiz/companion/companion'); await waitCompanion(page); await sleep(500)
    await clickChip('蜜金'); let snap = await sceneSnapshot(page)
    assert(snap?.dbg.hairColor === 'hc-honey' && snap?.dbg.hairVisible === true, '发色 hc-honey 生效', snap?.dbg)
    await clickChip('墨黑'); snap = await sceneSnapshot(page); assert(snap?.dbg.hairColor === 'hc-ink', '发色切回 hc-ink')
    for (const n of ['灰羽侧戴头饰', '甲骨刻符圆边发夹', '蜂巢六边镜', '星澜虹膜', '橙红扇贝耳坠', '自然种子小背袋', '圆边木法槌握具']) await clickChip(n, 400)
    const exp = { headwear: 'cw3-hat-feather', hairClip: 'cw3-clip-oracle', glasses: 'ah1-glass-hex', iris: 'b6-iris-galaxy', ear: 'cw3-ear-shell', back: 'cw3-back-seedbag', tool: 'cw3-tool-gavel' }
    const settled = await waitLook(page, exp, 10000); await sleep(450); snap = await sceneSnapshot(page)
    assert(settled, '7 槽位组合 look 生效', snap?.look)
    for (const [slot, id] of Object.entries(exp)) { const ch = snap?.children?.[slot]; assert(ch && ch.itemId === id && ch.meshes > 0 && ch.visible !== false, `组合 ${slot} 子对象可见`, ch) }
    await clickChip('珠光鱼鳞侧颊面饰'); let st = await readState(page); snap = await sceneSnapshot(page)
    assert(st.layers.mask === 'cw3-mask-scale' && (st.layers.glasses || '') === '' && st.layers.hairClip === 'cw3-clip-oracle' && st.layers.iris === 'b6-iris-galaxy', 'scale 面具清眼镜且与发夹/虹膜共存', { m: st.layers.mask, g: st.layers.glasses, hc: st.layers.hairClip, i: st.layers.iris })
    await clickChip('赤狐半脸面具'); st = await readState(page); snap = await sceneSnapshot(page)
    assert(st.layers.mask === 'b6-mask-fox' && st.layers.hairClip === 'cw3-clip-oracle' && (!snap?.children?.hairClip || snap.children.hairClip.visible === false), '狐狸面具隐藏发夹渲染但保留 ID', { hc: st.layers.hairClip, ch: snap?.children?.hairClip })
    const ownedCount = (await readState(page)).owned.length
    await clickChip('深海潜水盔', 700); st = await readState(page); snap = await sceneSnapshot(page)
    assert(st.layers.headwear === 'helm-diver' && ['hairClip', 'glasses', 'ear', 'mask'].every((s) => (st.layers[s] || '') === ''), '潜水盔清发夹/眼镜/耳饰/面具', st.layers)
    assert(st.layers.iris === 'b6-iris-galaxy' && st.layers.back === 'cw3-back-seedbag' && st.layers.tool === 'cw3-tool-gavel', '潜水盔保留虹膜/背饰/手持', { i: st.layers.iris, b: st.layers.back, t: st.layers.tool })
    assert(st.owned.length === ownedCount && snap?.dbg.hairHidden === true && snap?.dbg.hairVisible === false, '潜水盔隐藏头发且 owned 不减', { owned: st.owned.length, dbg: snap?.dbg })
    await clickChip('小纸船航海帽', 650); st = await readState(page); snap = await sceneSnapshot(page)
    assert(st.layers.headwear === 'hat-paper-boat' && snap?.dbg.hairHidden === false && snap?.dbg.hairVisible === true, '换帽后头发恢复', snap?.dbg)
    assert(['hairClip', 'glasses', 'ear', 'mask'].every((s) => (st.layers[s] || '') === ''), '被清配件不自动恢复', st.layers)
    await clickChip('蜂巢六边镜'); await waitLook(page, { iris: 'b6-iris-galaxy', glasses: 'ah1-glass-hex' }, 9000); await sleep(350); snap = await sceneSnapshot(page)
    assert(snap?.children?.iris?.meshes > 0 && snap?.children?.glasses?.meshes > 0 && snap?.children?.iris?.visible !== false && snap?.children?.glasses?.visible !== false, '透明镜片与虹膜共存', { g: snap?.children?.glasses, i: snap?.children?.iris })
    await shot(page, 'round2/02-combo-diver-final.jpg', { quality: 68 })
    item.detail = { finalLook: snap?.look, children: snap?.children }
  })
  await ctx.close()
}

// ---------- 3. beta.10 旧存档升级（不触发补发，纯数据保留） ----------
const OLD_OWNED = ['hat-paper-boat', 'hat-hourglass', 'hat-rocket', 'hat-lighthouse', 'helm-diver', 'b6-hat-antenna', 'b6-glass-bolt', 'b6-glass-heart', 'b6-iris-galaxy', 'b6-mask-lucky-star', 'b6-tool-pencil', 'back-cape', 'back-pack', 'top-robe', 'top-jacket', 'bot-pants', 'bot-skirt', 'b7-bottom-star-shorts', 'shoe-sneaker', 'b7-shoe-orbit-runner', 'hc-ink', 'hc-honey', 'mouth-smile', 'hair-short', 'hair-wave', 'cw2-hat-nest', 'cw2-hat-fox', 'cw2-clip-satellite', 'cw2-clip-constitution', 'cw2-clip-molecule', 'cw2-clip-coin', 'cw2-ear-leaf', 'cw2-ear-crystal', 'cw2-mask-butterfly', 'cw2-back-yarn', 'cw2-tool-compass', 'cw2-tool-sand']
const OLD_LAYERS = { headwear: 'b6-hat-antenna', hairClip: 'cw2-clip-molecule', ear: 'cw2-ear-leaf', glasses: 'b6-glass-bolt', mask: '', iris: 'b6-iris-galaxy', top: 'top-robe', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-orbit-runner', back: 'back-cape', tool: 'b6-tool-pencil', hairColor: 'hc-ink', mouth: 'mouth-smile', hair: 'hair-wave', face: '', beard: '', gloves: '', badge: '', bg: '' }
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await seedLegacySave(page, {
    user: { userId: 'qa_b10_b12', nickname: '老玩家', coins: 1234, level: 5, exp: 430, totalAnswered: 20, totalCorrect: 18, companionOutfits: { owned: OLD_OWNED, layers: OLD_LAYERS, outfitRefunds: {} }, companionCollection: { owned: ['his-001', 'his-005', 'geo-001', 'mor-004', 'bio-008', 'che-012'], fragments: 23, exclusive: { 'his-002': 2 } }, companionCards: { owned: [], dup: {} } },
    game: { achievements: ['first_blood', 'answer_30', 'correct_30', 'combo_5', 'review_50'], achievementRewardPaid: ['first_blood'], unlockedLevels: ['1-1', '1-2'], levelProgress: { '1-1': { stars: 3, bestScore: 100, completed: true } } },
    study: {}, settings: {}
  })
  await round.check('B12-R2-3', 'beta.10 旧存档升级：旧数据不丢、新件状态正确、不误发成就、二次启动持久', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); assert(await waitHome(page, 25000), '旧档首页渲染'); await sleep(1800)
    const st = await readState(page)
    assert(st.coins === 1234 && st.level === 5 && st.exp === 430 && st.totalAnswered === 20, '金币/等级/经验/答题累计保留', { c: st.coins, lv: st.level, e: st.exp, ta: st.totalAnswered })
    assert(OLD_OWNED.every((id) => st.owned.includes(id)), '37 件旧 owned 全部保留', { missing: OLD_OWNED.filter((id) => !st.owned.includes(id)) })
    assert(Object.entries(OLD_LAYERS).every(([k, v]) => (st.layers[k] || '') === v), '19 个旧外观字段全部保留', { diff: Object.entries(OLD_LAYERS).filter(([k, v]) => (st.layers[k] || '') !== v) })
    assert(['his-001', 'his-005', 'geo-001', 'mor-004', 'bio-008', 'che-012'].every((id) => st.collectionOwned.includes(id)) && st.fragments === 23, '收藏 6 件 + 残片 23 保留', { c: st.collectionOwned, f: st.fragments })
    assert(['first_blood', 'answer_30', 'correct_30', 'combo_5', 'review_50'].every((id) => st.achievements.includes(id)) && st.achievementRewardPaid.includes('first_blood'), '5 项旧成就与旧账本保留', { a: st.achievements, p: st.achievementRewardPaid })
    const newNotOld = BOUND.filter((b) => !OLD_OWNED.includes(b.id)); assert(!st.achievements.includes('ach-first-answers') && !st.owned.some((id) => newNotOld.some((b) => b.id === id)), '未达 30 题不触发补发，非旧档持有的 88 件成就绑定件未自动拥有', { gained: st.owned.filter((id) => newNotOld.some((b) => b.id === id)) })
    await gotoHash(page, '#/packageQuiz/companion/companion'); await waitCompanion(page, 25000); await sleep(600)
    const lookOk = await waitLook(page, { top: 'top-robe', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-orbit-runner', hairClip: 'cw2-clip-molecule' }, 10000)
    const snap = await sceneSnapshot(page)
    assert(lookOk && snap?.children?.top && snap?.dbg.hairColor === 'hc-ink', '旧外观正常渲染 3D', { look: snap?.look, hair: snap?.dbg.hairColor })
    const chipState = async (name) => { const c = chipByName(page, name); return (await c.count()) ? (await c.locator('.partner-chip-state').innerText()).trim() : null }
    const sMusic = await chipState('音符发夹'); const sLaw = await chipState('宪法书签流苏发夹'); const sBody = await chipState('云纹研学衣'); const sMor = await page.locator('.partner-chip').filter({ hasText: '五星红旗圆角封装发夹' }).count()
    assert(sMusic === '成就解锁' && sLaw === '内容审核中' && sBody === '190 金币' && sMor === 0, '新件状态正确 & mor-007 货架隐藏', { sMusic, sLaw, sBody, sMor })
    await page.reload({ waitUntil: 'load' }); await sleep(1800)
    const st2 = await readState(page)
    assert(OLD_OWNED.every((id) => st2.owned.includes(id)) && st2.fragments === 23 && st2.coins === 1234, '二次启动旧档持久', { o: st2.owned.length, f: st2.fragments })
    item.detail = { owned: st.owned.length, layers: Object.keys(st.layers).length, achievements: st.achievements, newStates: { sMusic, sLaw, sBody, sMor } }
  })
  await ctx.close()
}

await browser.close()
const saved = saveRound(round, 'round2a')
console.log(`ROUND2A saved ${saved.out}`)
console.log(`ROUND2A summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 12).join('\n  '))
