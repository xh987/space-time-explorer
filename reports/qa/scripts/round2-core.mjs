/**
 * 第二轮（上）：服饰/商品/组合功能深度
 * - 118 件新增服饰：运行时货架/商店覆盖、排除 mor-007
 * - 逐槽位抽样 31 件试穿（3D look / GLB 子对象 / 不落盘）
 * - 商店：身体足部 18 件全量金币购买；100 件成就待定不可购买；mor-007 不可见不可购买
 * - 发色、发夹/眼镜/耳饰/面具/背饰/手持组合、面具清眼镜与遮蔽发夹、潜水盔清件与头发隐藏
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, ensureServer, launchBrowser, createRound, newContext, instrumentContexts,
  gotoHash, seedState, readState, waitFor, waitHome, waitCompanion, waitLook, sceneSnapshot,
  shot, saveRound, sleep
} from './lib.mjs'

const META = JSON.parse(fs.readFileSync(path.join(DATA, 'new-items.json'), 'utf-8'))
const ALL = META.all
const BY_ID = new Map(ALL.map((x) => [x.id, x]))
const SLOT_LABEL = {
  hairColor: '发色', headwear: '头饰', hairClip: '发夹', ear: '耳饰', mask: '面具', glasses: '眼镜',
  iris: '虹膜', top: '上衣', bottom: '下衣', shoes: '鞋', back: '背饰', tool: '手持'
}
const BODY = ALL.filter((x) => x.batch === 'apparel-body')
const PENDING = ALL.filter((x) => x.achievementPending)
const SAMPLE_IDS = [
  'cw2-hat-nest', 'cw3-hat-feather', 'cw5-hat-koala', 'ah1-hat-crane',
  'cw2-clip-molecule', 'cw3-clip-oracle', 'cw4-clip-founding-medal', 'cw6-clip-coral', 'cw8-clip-armor', 'ah1-clip-daisy',
  'cw2-ear-leaf', 'cw3-ear-shell', 'ah1-ear-cherry',
  'cw2-mask-butterfly', 'cw3-mask-scale',
  'cw2-back-yarn', 'cw4-back-icecore', 'cw8-back-closed-bottle', 'b7-back-orbit-pack',
  'cw2-tool-compass', 'cw3-tool-gavel', 'cw6-tool-honesty-seal', 'b7-tool-field-lens',
  'ah1-glass-browline', 'ah1-glass-shutter',
  'b7-coat-cloud', 'b7-coat-sun',
  'b7-bottom-wide-denim', 'b7-bottom-winter-cargo',
  'b7-shoe-mary-jane', 'b7-shoe-trail'
].map((id) => BY_ID.get(id))

const round = createRound('round2-core')
await ensureServer()
const browser = await launchBrowser()
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const chipByName = (page, name) => page.locator('.partner-chip').filter({ has: page.locator('.partner-chip-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
const chipState = async (page, name) => {
  const chip = chipByName(page, name)
  if (!(await chip.count())) return null
  return (await chip.locator('.partner-chip-state').innerText()).trim()
}
const shopRowByName = (page, name) => page.locator('.shop-layer .shop-row').filter({ has: page.locator('.shop-row-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()

// ---------- S1: 货架 / 商店覆盖 ----------
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage()
  await instrumentContexts(page)
  round.attachListeners(page, round)
  await round.check('R2-S1', '118 件新服饰在伙伴货架与商店的覆盖/排除（运行时 DOM 逐件核对）', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index')
    await waitHome(page)
    await sleep(400)
    await seedState(page, { coins: 10000 })
    await gotoHash(page, '#/packageQuiz/companion/companion')
    await waitCompanion(page)
    await sleep(500)
    const shelfRows = await page.evaluate(() => [...document.querySelectorAll('.partner-slot')].map((r) => ({
      row: (r.querySelector('.partner-slot-name')?.textContent || '').trim(),
      chips: [...r.querySelectorAll('.partner-chip')].map((c) => ({
        name: (c.querySelector('.partner-chip-name')?.textContent || '').trim(),
        state: (c.querySelector('.partner-chip-state')?.textContent || '').trim()
      }))
    })))
    const shelfByName = new Map()
    for (const r of shelfRows) for (const c of r.chips) shelfByName.set(c.name, { ...c, row: r.row })
    const shelfMissing = []
    const shelfStateBad = []
    const shelfSlotBad = []
    for (const it of ALL) {
      const found = shelfByName.get(it.name)
      if (it.id === 'cw4-clip-flag') {
        if (found) shelfMissing.push({ id: it.id, reason: 'mor-007 不应出现在货架' })
        continue
      }
      if (!found) { shelfMissing.push({ id: it.id, name: it.name }); continue }
      const expected = it.achievementPending ? '成就待定' : `${it.price} 金币`
      if (found.state !== expected) shelfStateBad.push({ id: it.id, name: it.name, actual: found.state, expected })
      if (found.row !== SLOT_LABEL[it.slot]) shelfSlotBad.push({ id: it.id, slot: it.slot, actualRow: found.row, expectedRow: SLOT_LABEL[it.slot] })
    }
    assert(shelfMissing.length === 0, '117 件可见新服饰全部在货架（仅 mor-007 排除）', { shelfMissing })
    assert(shelfStateBad.length === 0, '货架新件状态标签全部正确（成就待定 / 金币价）', { shelfStateBad: shelfStateBad.slice(0, 10), count: shelfStateBad.length })
    assert(shelfSlotBad.length === 0, '新件出现在正确槽位行', { shelfSlotBad: shelfSlotBad.slice(0, 10), count: shelfSlotBad.length })
    const totalNewChips = ALL.filter((it) => it.id !== 'cw4-clip-flag' && shelfByName.has(it.name)).length
    assert(totalNewChips === 117, '货架命中新件数 = 117', { totalNewChips })
    await shot(page, 'round2/01-companion-shelf-full.png')

    // 商店
    const page2 = await ctx.newPage()
    await instrumentContexts(page2)
    round.attachListeners(page2, round)
    await gotoHash(page2, '#/pages/profile/profile')
    await page2.locator('.shop-entry').waitFor({ timeout: 15000 })
    await page2.locator('.shop-entry').click()
    await page2.locator('.shop-layer').waitFor({ timeout: 10000 })
    await sleep(600)
    const shopRows = await page2.evaluate(() => [...document.querySelectorAll('.shop-layer .shop-row')].map((r) => ({
      name: (r.querySelector('.shop-row-name')?.textContent || '').trim(),
      btn: (r.querySelector('.shop-btn-state')?.textContent || '').trim(),
      price: (r.querySelector('.shop-row-price-num')?.textContent || '').trim(),
      owned: (r.querySelector('.shop-row-owned')?.textContent || '').trim()
    })))
    const shopByName = new Map(shopRows.map((r) => [r.name, r]))
    const shopMissing = []
    const shopBad = []
    for (const it of ALL) {
      const row = shopByName.get(it.name)
      if (it.id === 'cw4-clip-flag') {
        if (row) shopMissing.push({ id: it.id, reason: 'mor-007 不应出现在商店' })
        continue
      }
      if (!row) { shopMissing.push({ id: it.id, name: it.name }); continue }
      if (it.achievementPending) {
        if (row.btn !== '成就待定') shopBad.push({ id: it.id, name: it.name, actualBtn: row.btn, expected: '成就待定' })
        if (it.price > 0 && row.price !== String(it.price)) shopBad.push({ id: it.id, name: it.name, actualPrice: row.price, expected: it.price })
      } else {
        if (row.btn !== '购买') shopBad.push({ id: it.id, name: it.name, actualBtn: row.btn, expected: '购买' })
        if (row.price !== String(it.price)) shopBad.push({ id: it.id, name: it.name, actualPrice: row.price, expected: it.price })
      }
    }
    assert(shopMissing.length === 0, '117 件可见新服饰全部在商店（仅 mor-007 排除）', { shopMissing })
    assert(shopBad.length === 0, '商店新件按钮/价格全部正确（100 待定 / 18 购买）', { shopBad: shopBad.slice(0, 10), count: shopBad.length })
    assert(shopByName.size >= 200, '商店行总数正常', { shopRows: shopRows.length })
    const morText = await page2.locator('.shop-layer').innerText()
    assert(!morText.includes('五星红旗圆角封装发夹'), '商店 DOM 文本不含 mor-007 名称')
    item.detail = {
      shelfRows: shelfRows.map((r) => `${r.row}:${r.chips.length}`), shelfNewCount: totalNewChips,
      shopRows: shopRows.length, newPending: PENDING.length, newBody: BODY.length
    }
    await shot(page2, 'round2/02-shop-overview.jpg')
    await page2.close()
  })
  await ctx.close()
}

// ---------- T1: 逐槽位抽样试穿 ----------
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage()
  await instrumentContexts(page)
  round.attachListeners(page, round)
  await round.check('R2-T1', `逐槽位抽样试穿 ${SAMPLE_IDS.length} 件（3D 切换 / 状态 / 不落盘 / 清空）`, async (assert, item) => {
    await gotoHash(page, '#/pages/index/index')
    await waitHome(page)
    await sleep(400)
    await seedState(page, { coins: 10000 })
    await gotoHash(page, '#/packageQuiz/companion/companion')
    await waitCompanion(page)
    await sleep(600)
    const before = await readState(page)
    const results = []
    for (const it of SAMPLE_IDS) {
      const r = { id: it.id, name: it.name, slot: it.slot, ok: true, issues: [] }
      try {
        const chip = chipByName(page, it.name)
        if (!(await chip.count())) { r.ok = false; r.issues.push('货架缺少该件'); assert(false, `[${it.name}] 货架存在`, r); continue }
        await chip.scrollIntoViewIfNeeded()
        const expectedState = it.achievementPending ? '成就待定' : `${it.price} 金币`
        const st0 = (await chip.locator('.partner-chip-state').innerText()).trim()
        if (st0 !== expectedState) r.issues.push(`初始状态 ${st0} != ${expectedState}`)
        await chip.click()
        await sleep(350)
        const bar = page.locator('.partner-trybar')
        const barVisible = await bar.isVisible().catch(() => false)
        const barText = barVisible ? (await bar.innerText()).replace(/\n/g, ' | ') : ''
        if (!barVisible) r.issues.push('试穿条未出现')
        if (!/试穿 1 件/.test(barText)) r.issues.push('试穿条未显示 1 件: ' + barText)
        if (it.price > 0 && !barText.includes(String(it.price))) r.issues.push('试穿条未显示价格 ' + it.price)
        const st1 = (await chip.locator('.partner-chip-state').innerText()).trim()
        r.tryState = st1
        if (!st1.startsWith('试穿中')) r.issues.push('芯片状态未变试穿中: ' + st1)
        const lookOk = await waitLook(page, { [it.slot]: it.id }, 9000)
        if (!lookOk) r.issues.push('场景 look 未切到 ' + it.id)
        await sleep(150)
        const snap = await sceneSnapshot(page)
        r.look = snap?.look ? snap.look[it.slot] || '' : null
        r.child = snap?.children?.[it.slot] || null
        if (['headwear', 'hairClip', 'ear', 'mask', 'glasses', 'back', 'tool'].includes(it.slot)) {
          if (!snap?.children?.[it.slot] || snap.children[it.slot].itemId !== it.id) r.issues.push('GLB 子对象未挂载: ' + JSON.stringify(snap?.children?.[it.slot]))
          else if (!(snap.children[it.slot].meshes > 0)) r.issues.push('GLB 网格数为 0')
        } else if (snap?.children?.[it.slot]) {
          // 上衣（coat UV）为基底重绘，子对象 meshes=0 属设计预期；下衣/鞋为独立 GLB，需网格 > 0
          const needMesh = it.slot !== 'top'
          if (snap.children[it.slot].itemId !== it.id || (needMesh && !(snap.children[it.slot].meshes > 0))) r.issues.push('身体槽位子对象异常: ' + JSON.stringify(snap.children[it.slot]))
        }
        const mid = await readState(page)
        if (mid.owned.includes(it.id)) r.issues.push('试穿写入 owned')
        if ((mid.layers[it.slot] || '') === it.id) r.issues.push('试穿写入 layers')
        await shot(page, `round2/tryon-${it.id}.jpg`, { quality: 68 })
        await page.locator('.partner-trybar-cancel').click()
        await sleep(350)
        if (await bar.isVisible().catch(() => false)) r.issues.push('清空后试穿条仍在')
        const cleared = await waitLook(page, { [it.slot]: '' }, 4000)
        if (!cleared) r.issues.push('清空后 look 未恢复')
        r.ok = r.issues.length === 0
        if (!r.ok) r.issues.forEach((msg) => assert(false, `[${it.id} ${it.name}] ${msg}`, { slot: it.slot, look: r.look, child: r.child }))
        else assert(true, `[${it.id} ${it.name}] ${it.slot} 试穿/渲染/清空正常`, { look: r.look, child: r.child })
      } catch (e) {
        r.ok = false; r.issues.push('THROW ' + e.message)
        assert(false, `[${it.id} ${it.name}] 试穿过程异常`, { error: e.message })
      }
      results.push(r)
    }
    const after = await readState(page)
    assert(after.owned.length === before.owned.length, '全部试穿后 owned 未增加', { before: before.owned.length, after: after.owned.length })
    assert(after.coins === before.coins, '全部试穿后金币未变化', { before: before.coins, after: after.coins })
    const okCount = results.filter((r) => r.ok).length
    assert(okCount === SAMPLE_IDS.length, `抽样 ${SAMPLE_IDS.length} 件全部通过`, { okCount, failed: results.filter((r) => !r.ok).map((r) => ({ id: r.id, issues: r.issues })) })
    item.detail = { total: SAMPLE_IDS.length, ok: okCount, slotsCovered: [...new Set(SAMPLE_IDS.map((x) => x.slot))], results }
  })
  await ctx.close()
}

// ---------- SH1: 身体 18 件全量购买 / 待定不可购买 / mor-007 ----------
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage()
  await instrumentContexts(page)
  round.attachListeners(page, round)
  await round.check('R2-SH1', '商店：身体足部 18 件全量金币购买；成就待定件不可购买；mor-007 不可购买', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index')
    await waitHome(page)
    await sleep(400)
    await seedState(page, { coins: 10000 })
    await gotoHash(page, '#/pages/profile/profile')
    await page.locator('.shop-entry').waitFor({ timeout: 15000 })
    await page.locator('.shop-entry').click()
    await page.locator('.shop-layer').waitFor({ timeout: 10000 })
    await sleep(500)
    const totalBodyPrice = BODY.reduce((a, b) => a + b.price, 0)
    await shot(page, 'round2/03-shop-body-before.jpg', { quality: 70 })
    const buyResults = []
    for (const it of BODY) {
      const row = shopRowByName(page, it.name)
      if (!(await row.count())) { buyResults.push({ id: it.id, ok: false, issue: '行不存在' }); continue }
      await row.scrollIntoViewIfNeeded()
      const beforeState = await readState(page)
      await row.locator('.shop-btn').click()
      await sleep(320)
      const afterState = await readState(page)
      const ok = afterState.coins === beforeState.coins - it.price && afterState.owned.includes(it.id)
      buyResults.push({ id: it.id, name: it.name, slot: it.slot, price: it.price, ok, beforeCoins: beforeState.coins, afterCoins: afterState.coins, wore: afterState.layers[it.slot] === it.id })
      if (!ok) assert(false, `[${it.name}] 购买失败`, buyResults[buyResults.length - 1])
    }
    const badBuys = buyResults.filter((r) => !r.ok)
    assert(badBuys.length === 0, '18 件身体服饰均可金币购买', { badBuys })
    const stAfterBody = await readState(page)
    assert(BODY.every((it) => stAfterBody.owned.includes(it.id)), '18 件身体服饰全部进入 owned', { missing: BODY.filter((it) => !stAfterBody.owned.includes(it.id)).map((x) => x.id) })
    assert(stAfterBody.coins === 10000 - totalBodyPrice, `扣除金币 = ${totalBodyPrice}`, { expected: 10000 - totalBodyPrice, actual: stAfterBody.coins })
    assert(buyResults.every((r) => r.wore), '每次购买后立即穿戴到对应槽位', { notWorn: buyResults.filter((r) => r.wore === false).map((r) => r.id) })
    await page.locator('.shop-layer').evaluate((el) => { el.scrollTop = el.scrollHeight })
    await sleep(200)
    await shot(page, 'round2/04-shop-body-after.jpg', { quality: 70 })

    // 成就待定：全量按钮核对 + 抽样点击 + 批量购买整单拒绝
    const rowsNow = await page.evaluate(() => [...document.querySelectorAll('.shop-layer .shop-row')].map((r) => ({
      name: (r.querySelector('.shop-row-name')?.textContent || '').trim(),
      btn: (r.querySelector('.shop-btn-state')?.textContent || '').trim()
    })))
    const byName = new Map(rowsNow.map((r) => [r.name, r]))
    const PENDING_VISIBLE = PENDING.filter((it) => !it.contentHold)
    const pendingNotLocked = PENDING_VISIBLE.filter((it) => (byName.get(it.name)?.btn || '') !== '成就待定')
    assert(pendingNotLocked.length === 0, '99 件可见成就待定件商店按钮均为「成就待定」（另 mor-007 整体隐藏）', { pendingNotLocked: pendingNotLocked.slice(0, 10), count: pendingNotLocked.length, expectedVisible: PENDING_VISIBLE.length })
    const samplePending = ['cw3-hat-feather', 'cw3-clip-oracle', 'cw3-ear-shell', 'cw3-mask-scale', 'cw3-back-seedbag', 'cw3-tool-gavel', 'ah1-hat-crane', 'ah1-glass-hex', 'cw4-clip-founding-medal', 'cw8-tool-weight'].map((id) => BY_ID.get(id))
    const pendingClicks = []
    for (const it of samplePending) {
      const row = shopRowByName(page, it.name)
      await row.scrollIntoViewIfNeeded()
      const b = await readState(page)
      await row.locator('.shop-btn').click()
      await sleep(180)
      const a = await readState(page)
      const locked = a.coins === b.coins && !a.owned.includes(it.id)
      pendingClicks.push({ id: it.id, name: it.name, locked, coinsBefore: b.coins, coinsAfter: a.coins })
      if (!locked) assert(false, `[${it.name}] 成就待定件点击后不应扣款/入库`, pendingClicks[pendingClicks.length - 1])
    }
    assert(pendingClicks.every((r) => r.locked), '抽样 10 件成就待定点击后金币/owned 不变', { pendingClicks })

    const api = await page.evaluate(() => {
      const app = document.querySelector('#app')
      const pinia = app.__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      const snap = () => ({ coins: user.coins, owned: [...(user.companionOutfits?.owned || [])], layers: { ...(user.companionOutfits?.layers || {}) } })
      const out = {}
      const s0 = snap()
      out.pendingBuy = user.buyPartnerLayer('headwear', 'cw3-hat-feather')
      out.afterPending = snap()
      out.batchBuy = user.buyPartnerLayers([{ slot: 'headwear', id: 'cw3-hat-feather' }, { slot: 'top', id: 'top-jacket' }])
      out.afterBatch = snap()
      out.morBuy = user.buyPartnerLayer('hairClip', 'cw4-clip-flag')
      out.afterMorBuy = snap()
      out.morWear = user.wearPartnerLayer('hairClip', 'cw4-clip-flag', true)
      out.afterMorWear = snap()
      return { s0, out }
    })
    assert(!api.out.pendingBuy.ok && api.out.afterPending.coins === api.s0.coins && !api.out.afterPending.owned.includes('cw3-hat-feather'), 'API 单件购买成就待定返回失败且不扣款', api.out.pendingBuy)
    assert(!api.out.batchBuy.ok && api.out.afterBatch.coins === api.s0.coins && !api.out.afterBatch.owned.includes('top-jacket') && !api.out.afterBatch.owned.includes('cw3-hat-feather'), 'API 批量购买含成就待定整单拒绝', api.out.batchBuy)
    assert(!api.out.morBuy.ok && api.out.afterMorBuy.coins === api.s0.coins && !api.out.afterMorBuy.owned.includes('cw4-clip-flag'), 'API mor-007 不可购买', { result: api.out.morBuy, reason: api.out.morBuy?.reason })
    assert(!api.out.morWear.ok && api.out.afterMorWear.layers.hairClip !== 'cw4-clip-flag', 'API mor-007 即使强制 owned 也不可穿戴', { result: api.out.morWear })
    item.detail = {
      totalBodyPrice, afterBodyCoins: stAfterBody.coins, buyResults,
      pendingClicks, apiResults: { pending: api.out.pendingBuy, batch: api.out.batchBuy, morBuy: api.out.morBuy, morWear: api.out.morWear }
    }
  })
  await ctx.close()
}

// ---------- C1: 发色/组合/面具/潜水盔 ----------
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage()
  await instrumentContexts(page)
  round.attachListeners(page, round)
  const OWNED = ['hc-ink', 'hc-honey', 'b6-hat-antenna', 'b6-glass-bolt', 'b6-iris-galaxy', 'cw2-clip-molecule', 'b6-ear-leaf', 'cw3-clip-oracle', 'cw3-ear-shell', 'cw3-back-seedbag', 'cw3-tool-gavel', 'cw3-mask-scale', 'b6-mask-fox', 'ah1-glass-hex', 'ah1-clip-daisy', 'helm-diver', 'hat-paper-boat', 'hat-lighthouse']
  const clickChip = async (name, wait = 550) => {
    const chip = chipByName(page, name)
    await chip.scrollIntoViewIfNeeded()
    await chip.click()
    await sleep(wait)
  }
  await round.check('R2-C1', '发色、配饰组合、面具冲突、透明镜片与虹膜、潜水盔清件与头发隐藏', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index')
    await waitHome(page)
    await sleep(400)
    await seedState(page, { coins: 5000, owned: OWNED })
    await gotoHash(page, '#/packageQuiz/companion/companion')
    await waitCompanion(page)
    await sleep(600)

    // 发色
    await clickChip('蜜金')
    let snap = await sceneSnapshot(page)
    assert(snap?.dbg.hairColor === 'hc-honey' && snap?.dbg.hairVisible === true, '发色切换 hc-honey 生效且头发可见', snap?.dbg)
    await shot(page, 'round2/05-hair-honey.jpg', { quality: 68 })
    await clickChip('墨黑')
    snap = await sceneSnapshot(page)
    assert(snap?.dbg.hairColor === 'hc-ink', '发色切回 hc-ink 生效', snap?.dbg)

    // 组合：头饰+发夹+眼镜+虹膜+耳饰+背饰+手持
    for (const n of ['灰羽侧戴头饰', '甲骨刻符圆边发夹', '蜂巢六边镜', '星澜虹膜', '橙红扇贝耳坠', '自然种子小背袋', '圆边木法槌握具']) await clickChip(n)
    const comboSettled = await waitLook(page, { headwear: 'cw3-hat-feather', hairClip: 'cw3-clip-oracle', glasses: 'ah1-glass-hex', iris: 'b6-iris-galaxy', ear: 'cw3-ear-shell', back: 'cw3-back-seedbag', tool: 'cw3-tool-gavel' }, 10000)
    await sleep(500)
    snap = await sceneSnapshot(page)
    item.detail = { comboLook: snap?.look, comboChildren: snap?.children }
    assert(comboSettled, '7 槽位组合 look 全部生效', { look: snap?.look })
    for (const [slot, id] of Object.entries({ headwear: 'cw3-hat-feather', hairClip: 'cw3-clip-oracle', glasses: 'ah1-glass-hex', iris: 'b6-iris-galaxy', ear: 'cw3-ear-shell', back: 'cw3-back-seedbag', tool: 'cw3-tool-gavel' })) {
      const child = snap?.children?.[slot]
      assert(child && child.itemId === id && child.meshes > 0 && child.visible !== false, `组合槽位 ${slot} 3D 子对象可见且网格 > 0`, child)
    }
    await shot(page, 'round2/06-combo-7slots.jpg', { quality: 68 })

    // 珠光鱼鳞侧颊面饰：清眼镜，与发夹/虹膜共存
    await clickChip('珠光鱼鳞侧颊面饰')
    await sleep(400)
    let st = await readState(page)
    snap = await sceneSnapshot(page)
    assert(st.layers.mask === 'cw3-mask-scale' && (st.layers.glasses || '') === '', 'cw3-mask-scale 佩戴后清空眼镜（R1）', { layers: { mask: st.layers.mask, glasses: st.layers.glasses } })
    assert(st.layers.hairClip === 'cw3-clip-oracle' && snap?.children?.hairClip && snap.children.hairClip.visible !== false, 'cw3-mask-scale 与发夹共存', { hairClip: st.layers.hairClip, child: snap?.children?.hairClip })
    assert(st.layers.iris === 'b6-iris-galaxy' && snap?.children?.iris && snap.children.iris.visible !== false, 'cw3-mask-scale 与虹膜共存', { iris: st.layers.iris, child: snap?.children?.iris })
    assert(snap?.children?.mask?.itemId === 'cw3-mask-scale' && snap.children.mask.meshes > 0, '面饰 3D 子对象已挂载', snap?.children?.mask)
    await shot(page, 'round2/07-mask-scale-coexist.jpg', { quality: 68 })

    // 赤狐半脸面具：隐藏发夹渲染但保留发夹 ID
    await clickChip('赤狐半脸面具')
    await sleep(400)
    st = await readState(page)
    snap = await sceneSnapshot(page)
    const foxHairClipChild = snap?.children?.hairClip
    assert(st.layers.mask === 'b6-mask-fox' && st.layers.hairClip === 'cw3-clip-oracle', '赤狐面具不删除存档中的发夹 ID', { mask: st.layers.mask, hairClip: st.layers.hairClip })
    assert(!foxHairClipChild || foxHairClipChild.visible === false, '赤狐面具下隐藏发夹渲染层', { child: foxHairClipChild })
    assert(snap?.children?.mask?.itemId === 'b6-mask-fox' && snap.children.mask.meshes > 0, '赤狐面具 3D 子对象已挂载', snap?.children?.mask)
    await shot(page, 'round2/08-mask-fox-hides-clip.jpg', { quality: 68 })

    // 潜水盔：清发夹/眼镜/耳饰/面具/虹膜，隐藏头发，保留背饰/手持/owned
    const ownedBeforeDiver = (await readState(page)).owned.slice()
    await clickChip('深海潜水盔', 700)
    st = await readState(page)
    snap = await sceneSnapshot(page)
    const diverCleared = ['hairClip', 'glasses', 'ear', 'mask']
    const notCleared = diverCleared.filter((slot) => (st.layers[slot] || '') !== '')
    assert(st.layers.headwear === 'helm-diver', '潜水盔已穿戴', { headwear: st.layers.headwear })
    assert(notCleared.length === 0, '潜水盔清空 hairClip/glasses/ear/mask', { notCleared, layers: st.layers })
    assert(diverCleared.every((slot) => !snap?.children?.[slot] || snap.children[slot].visible === false), '潜水盔下相关配件 3D 子对象不再渲染', { children: snap?.children })
    assert(st.layers.iris === 'b6-iris-galaxy' && snap?.children?.iris?.visible !== false && snap?.children?.iris?.meshes > 0, '潜水盔保留虹膜并可透过面罩渲染（实际观察）', { iris: st.layers.iris, child: snap?.children?.iris })
    assert(st.layers.back === 'cw3-back-seedbag' && st.layers.tool === 'cw3-tool-gavel', '潜水盔不影响背饰/手持', { back: st.layers.back, tool: st.layers.tool })
    assert(ownedBeforeDiver.every((id) => st.owned.includes(id)), '清件不改 owned（物品仍拥有）', { ownedCount: st.owned.length })
    assert(st.layers.hairColor === 'hc-ink' && snap?.dbg.hairColor === 'hc-ink', '潜水盔下保留发色字段', { hairColor: st.layers.hairColor, dbg: snap?.dbg })
    assert(snap?.dbg.hairHidden === true && snap?.dbg.hairVisible === false, '潜水盔隐藏头发渲染', snap?.dbg)
    assert(snap?.children?.headwear?.itemId === 'helm-diver' && snap.children.headwear.meshes > 0, '潜水盔 3D 子对象已挂载', snap?.children?.headwear)
    await shot(page, 'round2/09-diver-helm-clears.jpg', { quality: 68 })

    // 换小纸船帽：头发恢复；被清空配件不自动恢复
    await clickChip('小纸船航海帽', 700)
    st = await readState(page)
    snap = await sceneSnapshot(page)
    assert(st.layers.headwear === 'hat-paper-boat', '换戴小纸船航海帽', { headwear: st.layers.headwear })
    assert(snap?.dbg.hairHidden === false && snap?.dbg.hairVisible === true, '非全遮罩头饰下头发恢复显示', snap?.dbg)
    assert(['hairClip', 'glasses', 'ear', 'mask'].every((slot) => (st.layers[slot] || '') === ''), '潜水盔清掉的配件不会换帽后自动恢复', { layers: st.layers })
    assert(st.layers.iris === 'b6-iris-galaxy', '潜水盔未清的虹膜保持穿戴', { iris: st.layers.iris })
    await shot(page, 'round2/10-after-diver-cap.jpg', { quality: 68 })

    // 透明镜片 + 虹膜共存
    await clickChip('星澜虹膜')
    await clickChip('蜂巢六边镜')
    await waitLook(page, { iris: 'b6-iris-galaxy', glasses: 'ah1-glass-hex' }, 9000)
    await sleep(400)
    snap = await sceneSnapshot(page)
    st = await readState(page)
    assert(st.layers.iris === 'b6-iris-galaxy' && st.layers.glasses === 'ah1-glass-hex', '透明镜片与虹膜同时穿戴', { iris: st.layers.iris, glasses: st.layers.glasses })
    assert(snap?.children?.iris?.meshes > 0 && snap?.children?.iris?.visible !== false, '虹膜 3D 子对象可见', snap?.children?.iris)
    assert(snap?.children?.glasses?.meshes > 0 && snap?.children?.glasses?.visible !== false, '镜片 3D 子对象可见', snap?.children?.glasses)
    await shot(page, 'round2/11-glass-iris-coexist.jpg', { quality: 68 })
  })
  await ctx.close()
}

await browser.close()
const saved = saveRound(round, 'round2-core')
console.log(`ROUND2-CORE saved ${saved.out}`)
console.log(`ROUND2-CORE summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 12).join('\n  '))
