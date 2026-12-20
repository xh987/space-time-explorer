/**
 * beta.13 第一轮：A 方案衣橱 / 商店抽屉重点测试
 * 口径：生产 H5 归档（/tmp/beta13-h5/h5，commit 7e9092f，SW v2.1.5-beta.13-9908293d），服务 http://127.0.0.1:8973/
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
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const round = createRound('round1')
const srv = await ensureServer()
round.environment = {
  baseUrl: BASE, archive: '/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-beta13/xingya-h5-beta13-7e9092f.tar.gz',
  commit: execSync('git rev-parse HEAD', { cwd: REPO_ROOT }).toString().trim(),
  branch: execSync('git rev-parse --abbrev-ref HEAD', { cwd: REPO_ROOT }).toString().trim(),
  node: process.version, adb: (() => { try { return execSync('which adb 2>&1 || true').toString().trim() || 'adb not found' } catch (e) { return 'adb not found' } })(),
  serverVersionJson: srv.version || null,
  packageVersion: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf-8')).version,
  manifest: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src/manifest.json'), 'utf-8')),
  gradle: execSync('grep -E "versionCode|versionName" android/app/build.gradle', { cwd: REPO_ROOT }).toString().trim().split('\n'),
  updatesVersion: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'updates/version.json'), 'utf-8')),
  checkVersionLog: fs.readFileSync(path.join(ROOT_LOGS(), 'check-version.log'), 'utf-8'),
  unitTestLogTail: fs.readFileSync(path.join(ROOT_LOGS(), 'unit-test.log'), 'utf-8').trim().split('\n').slice(-12)
}
function ROOT_LOGS() { return path.resolve(path.dirname(new URL(import.meta.url).pathname), '../logs') }
const browser = await launchBrowser()
const cardByName = (page, name) => page.locator('.pw-card').filter({ has: page.locator('.pw-card-name', { hasText: new RegExp(`^${esc(name)}$`) }) }).first()
const cardById = (page, id) => page.locator(`.pw-card[data-item-id="${id}"]`).first()
const dockInfo = (page) => page.evaluate(() => {
  const d = document.querySelector('.pw-dock')
  if (!d) return null
  const btns = [...d.querySelectorAll('.pw-dock-btn')].map((b) => ({
    text: b.innerText.replace(/\s+/g, ' ').trim(), action: b.getAttribute('data-action'), disabled: b.getAttribute('data-disabled'), aria: b.getAttribute('aria-disabled'), cls: b.className,
    rect: (() => { const r = b.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) } })()
  }))
  return { text: d.innerText.replace(/\s+/g, ' ').trim(), mode: d.getAttribute('data-dock'), btns }
})
async function resetPref(page) { await page.evaluate(() => localStorage.removeItem('ste.partner.wardrobe.ui.v1')) }
async function gotoItem(page, key, name) {
  if (await page.locator('.pw-detail-scroll').count()) await collapsePw(page)
  await openPwCategory(page, key)
  let c = cardByName(page, name)
  if (!(await c.count())) { await pwSearch(page, name); c = cardByName(page, name) }
  await c.scrollIntoViewIfNeeded().catch(() => {})
  await sleep(200)
  return c
}
async function detailOpen(page) { await page.locator('[data-modal="detail"]').waitFor({ timeout: 4000 }); await sleep(250) }
async function detailClose(page) { await page.locator('[data-modal="detail"] [data-action="close-detail"]').first().click(); await sleep(250) }

// ============ 1. 数据口径 + 默认全收起 + 分类行信息 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B13-R1-1', '205 上架/258 登记/19 槽位口径；衣橱默认全收起；分类行含当前穿戴、已得/总数、未得、获取提示', async (assert, item) => {
    const t = CONTRACT.totals
    assert(CONTRACT.slots === 19 && CONTRACT.registered === 258, '19 个登记槽位 / 258 条登记', { slots: CONTRACT.slots, registered: CONTRACT.registered })
    assert(CONTRACT.shelfCount === 205 && CONTRACT.categories.length === 14, '上架 205 件 / 14 个展开分类', { shelf: CONTRACT.shelfCount, cats: CONTRACT.categories.length })
    assert(t.total === 205 && t.coinCount === 86 && t.achievementCount === 99 && t.reviewCount === 13 && t.pendingCount === 2 && t.suitCount === 5, '205 = 金币 86 + 成就 99 + 审核 13 + 待定 2 + 套装 5', t)
    const sum = CONTRACT.categories.reduce((a, c) => ({ total: a.total + c.total, coin: a.coin + c.coinCount, review: a.review + c.reviewCount, pending: a.pending + c.pendingCount, suit: a.suit + c.suitCount, ach: a.ach + c.achievementCount }), { total: 0, coin: 0, review: 0, pending: 0, suit: 0, ach: 0 })
    assert(sum.total === 205 && sum.coin === 86 && sum.review === 13 && sum.pending === 2 && sum.suit === 5 && sum.ach === 99, '各分类分项求和与总数一致', sum)
    assert(CONTRACT.new118.total === 118 && CONTRACT.new118.onShelf === 117 && CONTRACT.new118.hidden.length === 1 && CONTRACT.new118.hidden[0].id === 'cw4-clip-flag', '118 新服饰：117 在架，仅 mor-007(cw4-clip-flag) 隐藏', CONTRACT.new118)

    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(350)
    await enterCompanion(page)
    const meta = (await page.locator('.pw-overview-meta').innerText()).replace(/\s+/g, ' ').trim()
    const toolsSub = (await page.locator('.pw-tools-sub').innerText()).trim()
    const rows = await pwRows(page)
    const groups = await page.evaluate(() => [...document.querySelectorAll('.pw-group-heading')].map((g) => g.innerText.replace(/\s+/g, ' ').trim()))
    const st = await page.evaluate(() => ({
      overview: Boolean(document.querySelector('.pw-overview')), detail: document.querySelectorAll('.pw-detail-scroll').length,
      cards: document.querySelectorAll('.pw-card').length, grids: document.querySelectorAll('.pw-grid').length,
      collapseCls: document.querySelector('.pw-collapse-all')?.className || '', lastEntry: document.querySelectorAll('.pw-last-entry').length,
      old: { slotList: document.querySelectorAll('.partner-slot-list').length, trybar: document.querySelectorAll('.partner-trybar').length, chip: document.querySelectorAll('.partner-chip').length, scrollX: document.querySelectorAll('.partner-slot-scroll').length }
    }))
    const expectedMeta = `上架 205 件 · 86 件金币 · 112 件成就/审核 · 2 件待定 · 5 件套装`
    item.detail = { meta, toolsSub, groups, rows, st }
    assert(meta === expectedMeta, '总览口径条：205/86/112/2/5', { meta })
    assert(toolsSub === '已拥有 0/205 · 一次只展开一类', '工具条副标题：已拥有 0/205 · 一次只展开一类', toolsSub)
    assert(rows.length === 14 && CONTRACT.categories.every((c) => { const r = rows.find((x) => x.key === c.key); return r && r.name === c.name && r.count === `0/${c.total}` && r.missing === `未得 ${c.total}` && r.current === '未穿戴' && r.hint === c.hint && r.hintCls.includes('tone-' + c.hintTone) }), '14 行分类逐行：名称/计数/未得数/当前未穿戴/获取提示与色调均与数据层一致', rows.map((r) => `${r.key}:${r.count}:${r.missing}:${r.hint}`))
    assert(groups.length === 4 && groups[0] === '头部造型 0/120' && groups[1] === '身上穿搭 0/29' && groups[2] === '随行搭配 0/43' && groups[3] === '更多细节 0/13', '4 个分组及合计 120/29/43/13', groups)
    assert(rows.every((r) => r.aria === 'false') && st.overview && st.detail === 0 && st.cards === 0 && st.grids === 0, '首次进入默认全收起：14 行 aria-expanded=false、无展开面板、0 卡片/0 网格', st)
    assert(st.collapseCls.includes('is-disabled') && st.lastEntry === 0, '未展开时「全部收起」禁用、无「回到上次」入口', { c: st.collapseCls, last: st.lastEntry })
    assert(st.old.slotList === 0 && st.old.trybar === 0 && st.old.chip === 0 && st.old.scrollX === 0, '旧横向 chips/浮条均已移除（无残留 DOM）', st.old)
    await shot(page, 'round1/01-collapsed-430.jpg', { quality: 70 })
  })
  await ctx.close()
}

// ============ 2. 单开手风琴 / 切换 / 全部收起 / 上次分类记忆 / 跨试穿-商店偏好 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B13-R1-2', '同时只展开一类；切换/全部收起/回到上次/上次分类记忆/跨试穿-商店偏好保持（分类+筛选）', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
    await enterCompanion(page)
    // 打开发夹
    await openPwCategory(page, 'hairClip')
    const o1 = await page.evaluate(() => ({
      summary: (document.querySelector('.pw-summary-name')?.textContent || '').trim(), summarySub: (document.querySelector('.pw-summary-sub')?.textContent || '').trim(),
      cards: document.querySelectorAll('.pw-card').length, grids: document.querySelectorAll('.pw-grid').length, details: document.querySelectorAll('.pw-detail-scroll').length,
      overview: Boolean(document.querySelector('.pw-overview')), cats: document.querySelectorAll('.pw-cat').length,
      cols: getComputedStyle(document.querySelector('.pw-grid')).gridTemplateColumns.split(' ').length,
      note: (document.querySelector('.pw-grid-note')?.innerText || '').trim(),
      pref: JSON.parse(localStorage.getItem('ste.partner.wardrobe.ui.v1') || 'null'),
      collapseDisabled: (document.querySelector('.pw-collapse-all')?.className || '').includes('is-disabled')
    }))
    assert(o1.summary === '发夹 · 0/46' && /已得 0\/46 · 8 件审核中，暂不可购买 · 38 件成就/.test(o1.summarySub), '打开发夹：概要「发夹 · 0/46」与分项摘要', o1)
    assert(o1.cards === 12 && o1.grids === 1 && o1.details === 1 && o1.cols === 3, '展开后三列网格 + 首批仅 12 张卡', o1)
    assert(!o1.overview && o1.cats === 0, '展开时总览行不渲染（同时只存在一个展开面板）', { overview: o1.overview, cats: o1.cats })
    assert(o1.note === '共 46 件 · 已显示 12 件 · 继续下滑加载更多' && !o1.collapseDisabled, '底部提示与可用的「全部收起」', o1.note)
    assert(o1.pref && o1.pref.openCategory === 'hairClip' && o1.pref.lastCategory === 'hairClip', '展开即持久化 openCategory/lastCategory=hairClip', o1.pref)
    await scrollDetailBottom(page)
    const afterScroll = await page.locator('.pw-card').count()
    assert(afterScroll === 24, '滚动到底自动追加一批：12 → 24', { afterScroll })
    // 回到全部分类
    await page.locator('.pw-back-categories').click(); await sleep(450)
    let st = await page.evaluate(() => ({ last: (document.querySelector('.pw-last-entry')?.innerText || '').replace(/\s+/g, ' ').trim(), cards: document.querySelectorAll('.pw-card').length, overview: Boolean(document.querySelector('.pw-overview')), pref: JSON.parse(localStorage.getItem('ste.partner.wardrobe.ui.v1') || 'null'), collapseDisabled: (document.querySelector('.pw-collapse-all')?.className || '').includes('is-disabled') }))
    assert(st.overview && st.cards === 0 && st.last === '回到上次：发夹 ›' && st.pref.openCategory === null && st.pref.lastCategory === 'hairClip' && st.collapseDisabled, '「‹ 全部分类」收起：总览恢复、卡片清零、「回到上次：发夹」、openCategory=null', st)
    // 切换到眼镜
    await openPwCategory(page, 'glasses')
    const s2 = await page.evaluate(() => ({ name: document.querySelector('.pw-summary-name')?.textContent.trim(), details: document.querySelectorAll('.pw-detail-scroll').length, summaries: document.querySelectorAll('.pw-summary').length, cards: document.querySelectorAll('.pw-card').length, pref: JSON.parse(localStorage.getItem('ste.partner.wardrobe.ui.v1') || 'null') }))
    assert(s2.name === '眼镜 · 0/15' && s2.details === 1 && s2.summaries === 1 && s2.cards === 12 && s2.pref.openCategory === 'glasses' && s2.pref.lastCategory === 'glasses', '切换到眼镜：仅一个面板/概要「眼镜 · 0/15」/首批 12 张', s2)
    // 全部收起
    await collapsePw(page)
    st = await page.evaluate(() => ({ last: (document.querySelector('.pw-last-entry')?.innerText || '').replace(/\s+/g, ' ').trim(), pref: JSON.parse(localStorage.getItem('ste.partner.wardrobe.ui.v1') || 'null'), overview: Boolean(document.querySelector('.pw-overview')) }))
    assert(st.overview && st.last === '回到上次：眼镜 ›' && st.pref.openCategory === null && st.pref.lastCategory === 'glasses', '「全部收起」：持久化 openCategory=null 且保留 lastCategory=眼镜', st)
    // 刷新后保持收起 + 回到上次
    await page.reload({ waitUntil: 'load' }); await waitCompanion(page); await sleep(500)
    const r1 = await page.evaluate(() => ({ detail: document.querySelectorAll('.pw-detail-scroll').length, cards: document.querySelectorAll('.pw-card').length, last: (document.querySelector('.pw-last-entry')?.innerText || '').replace(/\s+/g, ' ').trim(), overview: Boolean(document.querySelector('.pw-overview')) }))
    assert(r1.overview && r1.detail === 0 && r1.cards === 0 && r1.last === '回到上次：眼镜 ›', '刷新后保持收起（显式收起不被自动展开），保留「回到上次：眼镜」', r1)
    await page.locator('.pw-last-entry').click(); await sleep(450)
    const r2 = await page.evaluate(() => ({ name: document.querySelector('.pw-summary-name')?.textContent.trim(), cards: document.querySelectorAll('.pw-card').length }))
    assert(r2.name === '眼镜 · 0/15' && r2.cards === 12, '点「回到上次：眼镜」重新打开眼镜', r2)
    // 展开态刷新自动恢复上次展开的分类
    await page.reload({ waitUntil: 'load' }); await waitCompanion(page); await sleep(500)
    const r3 = await page.evaluate(() => ({ name: document.querySelector('.pw-summary-name')?.textContent.trim(), detail: document.querySelectorAll('.pw-detail-scroll').length, cards: document.querySelectorAll('.pw-card').length, pref: JSON.parse(localStorage.getItem('ste.partner.wardrobe.ui.v1') || 'null') }))
    assert(r3.detail === 1 && r3.cards === 12 && r3.name === '眼镜 · 0/15' && r3.pref.openCategory === 'glasses', '展开态刷新自动恢复上次分类（openCategory=glasses）', r3)
    // 切到上衣并设置筛选「未得」，验证跨页偏好
    await collapsePw(page); await openPwCategory(page, 'top')
    await page.locator('.pw-filter-btn[data-filter="missing"]').click(); await sleep(400)
    const prefTry = await page.evaluate(() => ({ pref: JSON.parse(localStorage.getItem('ste.partner.wardrobe.ui.v1') || 'null'), cards: document.querySelectorAll('.pw-card').length, name: document.querySelector('.pw-summary-name')?.textContent.trim(), active: document.querySelector('.pw-filter-btn.is-active')?.getAttribute('data-filter') }))
    assert(prefTry.pref.openCategory === 'top' && prefTry.pref.filter === 'missing' && prefTry.active === 'missing' && prefTry.cards === 12 && prefTry.name === '上衣 · 0/13', '试穿页切到上衣 + 未得筛选并持久化', prefTry)
    // 进入商店抽屉：继承试穿页共享偏好
    await openShopDrawer(page)
    const shop1 = await page.evaluate(() => ({ name: document.querySelector('.shop-partner-view .pw-summary-name')?.textContent.trim(), cards: document.querySelectorAll('.shop-partner-view .pw-card').length, active: document.querySelector('.shop-partner-view .pw-filter-btn.is-active')?.getAttribute('data-filter'), mode: document.querySelector('.shop-partner-view .pw')?.getAttribute('data-mode') }))
    assert(shop1.mode === 'shop' && shop1.name === '上衣 · 0/13' && shop1.cards === 12 && shop1.active === 'missing', '商店抽屉继承共享偏好：自动展开上衣 + 未得筛选', shop1)
    // 商店里切到耳饰 + 已得筛选（空），保持展开，再回伙伴页
    await page.locator('.shop-partner-view .pw-back-categories').click(); await sleep(350)
    await page.locator('.shop-partner-view .pw-cat[data-category="ear"]').click(); await sleep(450)
    await page.locator('.shop-partner-view .pw-filter-btn[data-filter="owned"]').click(); await sleep(400)
    const shop2 = await page.evaluate(() => ({ name: document.querySelector('.shop-partner-view .pw-summary-name')?.textContent.trim(), cards: document.querySelectorAll('.shop-partner-view .pw-card').length, empty: (document.querySelector('.shop-partner-view .pw-empty-title')?.textContent || '').trim(), pref: JSON.parse(localStorage.getItem('ste.partner.wardrobe.ui.v1') || 'null') }))
    assert(shop2.name === '耳饰 · 0/8' && shop2.cards === 0 && shop2.empty === '这一栏暂时没有单品' && shop2.pref.openCategory === 'ear' && shop2.pref.filter === 'owned', '商店抽屉切到耳饰+已得筛选：空态文案正确并写回共享偏好', shop2)
    // 回伙伴页（模拟真实路径：整页重载后从首页入口点击进入，伙伴页为新实例）：应恢复耳饰 + 已得筛选
    await gotoHash(page, '#/pages/index/index'); await page.reload({ waitUntil: 'load' }); await waitHome(page); await sleep(400)
    await page.locator('.companion-entry').click(); await waitCompanion(page); await sleep(600)
    const back = await page.evaluate(() => ({ name: document.querySelector('.pw-summary-name')?.textContent.trim(), empty: (document.querySelector('.pw-empty-title')?.textContent || '').trim(), active: document.querySelector('.pw-filter-btn.is-active')?.getAttribute('data-filter'), cards: document.querySelectorAll('.pw-card').length }))
    assert(back.name === '耳饰 · 0/8' && back.active === 'owned' && back.cards === 0 && back.empty === '这一栏暂时没有单品', '商店→重新进入伙伴页：分类与筛选偏好均保持（耳饰 + 已得）', back)
    // 收起后保留上次分类
    await collapsePw(page)
    const last = (await page.locator('.pw-last-entry').innerText()).replace(/\s+/g, ' ').trim()
    assert(last === '回到上次：耳饰 ›', '跨页返回后收起：回到上次：耳饰', last)
    await shot(page, 'round1/02-accordion-last-entry.jpg', { quality: 70 })
    item.detail = { o1, afterScroll, shop1, shop2, back }
  })
  await ctx.close()
}

// ============ 3. 搜索 / 筛选 / 分批懒加载（不一次挂满） ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B13-R1-3', '只渲染展开分类、滚动分批追加不一次挂满；筛选（全部/已得/未得）与搜索（名称/获取方式）及空态清理', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
    await seedState(page, { owned: ['history-glasses'], layers: { glasses: 'history-glasses' } }); await sleep(400)
    await enterCompanion(page)
    const rows = await pwRows(page)
    const glassesRow = rows.find((r) => r.key === 'glasses')
    const headGroup = await page.evaluate(() => document.querySelector('.pw-group-heading')?.innerText.replace(/\s+/g, ' ').trim())
    assert(glassesRow && glassesRow.current === '当前 · 史官明镜' && glassesRow.count === '1/15' && glassesRow.missing === '未得 14' && glassesRow.hint === '10 件可购', '已穿戴分类行显示「当前 · 史官明镜」/1/15/未得 14/10 件可购', glassesRow)
    assert(headGroup === '头部造型 1/120', '分组计数随拥有数变化（头部造型 1/120）', headGroup)
    // 眼镜筛选
    await openPwCategory(page, 'glasses')
    let c = await pwCards(page)
    assert(c.length === 12, '眼镜首批分页渲染 12 张', { n: c.length })
    await pwSearch(page, '史官明镜')
    c = await pwCards(page)
    assert(c.length === 1 && c[0].id === 'history-glasses' && c[0].owned === 'true' && c[0].flag === '穿着中' && c[0].action === '使用中', '已穿戴件（搜索史官明镜）标「穿着中/使用中」', c[0])
    await collapsePw(page); await openPwCategory(page, 'glasses')
    await page.locator('.pw-filter-btn[data-filter="owned"]').click(); await sleep(400)
    c = await pwCards(page)
    assert(c.length === 1 && c[0].id === 'history-glasses' && c[0].owned === 'true', '筛选「已得 1」只剩史官明镜', c)
    await page.locator('.pw-filter-btn[data-filter="missing"]').click(); await sleep(400)
    const miss0 = await page.evaluate(() => ({ cards: document.querySelectorAll('.pw-card').length, note: (document.querySelector('.pw-grid-note')?.innerText || '').trim(), more: document.querySelector('.pw-more')?.innerText.trim() || '' }))
    assert(miss0.cards === 12 && miss0.note.includes('共 14 件 · 已显示 12 件 · 继续下滑加载更多') && miss0.more.includes('剩余 2 件'), '筛选「未得 14」仍分页：12 张 + 剩余 2 件', miss0)
    await scrollDetailBottom(page)
    const miss1 = await page.evaluate(() => ({ cards: document.querySelectorAll('.pw-card').length, note: (document.querySelector('.pw-grid-note')?.innerText || '').trim(), more: document.querySelectorAll('.pw-more').length }))
    assert(miss1.cards === 14 && miss1.more === 0 && miss1.note === '共 14 件 · 已显示 14 件', '未得筛选滚动后补全 14 件并移除加载更多', miss1)
    await page.locator('.pw-filter-btn[data-filter="all"]').click(); await sleep(400)
    assert(await page.locator('.pw-card').count() === 12, '切回「全部 15」重置为首批 12 张')

    // 发夹 46 件分批加载
    await collapsePw(page); await openPwCategory(page, 'hairClip')
    const prog = []
    const initialImgs = await page.evaluate(() => ({ cards: document.querySelectorAll('.pw-card').length, arts: document.querySelectorAll('.pw-card .pw-art-fill').length, imgs: document.querySelectorAll('.pw-card img').length }))
    prog.push(await page.locator('.pw-card').count())
    for (let i = 0; i < 5; i += 1) {
      await scrollDetailBottom(page)
      const n = await page.locator('.pw-card').count(); prog.push(n)
      if (n >= 46) break
    }
    const lazy = await page.evaluate(() => ({ note: (document.querySelector('.pw-grid-note')?.innerText || '').trim(), more: document.querySelectorAll('.pw-more').length }))
    assert(prog[0] === 12 && prog.join(',') === '12,24,36,46' && initialImgs.cards === 12 && initialImgs.arts <= 12, '46 件发夹按 12 一批追加：12→24→36→46，首屏仅挂 12 张卡', { prog, initialImgs })
    assert(lazy.more === 0 && lazy.note === '共 46 件 · 已显示 46 件', '全部加载后底部提示「共 46 件 · 已显示 46 件」且无「加载更多」', lazy)
    await shot(page, 'round1/03-hairclip-expanded.jpg', { quality: 70 })

    // 搜索：名称
    await pwSearch(page, '宪法')
    let sc = await pwCards(page)
    assert(sc.length === 1 && sc[0].id === 'cw2-clip-constitution' && sc[0].state === 'review' && sc[0].flag === '审核中' && sc[0].action === '审核预览', '搜索名称「宪法」→ 唯一命中宪法书签流苏发夹（审核中/审核预览）', sc)
    // 搜索：获取方式（条件）
    await pwSearch(page, '审核')
    sc = await pwCards(page)
    assert(sc.length === 8 && sc.every((x) => x.state === 'review'), '搜索获取方式「审核」→ 8 件审核件', { n: sc.length, ids: sc.map((x) => x.id) })
    await pwSearch(page, '三百星远征')
    sc = await pwCards(page)
    assert(sc.length === 2 && sc.some((x) => x.id === 'cw2-clip-satellite') && sc.every((x) => x.state === 'achievement' && x.action === '成就预览'), '搜索获取方式「三百星远征」→ 2 件成就发夹（含东方红卫星发夹）', { n: sc.length, ids: sc.map((x) => x.id) })
    // 空态与清空
    await pwSearch(page, 'zzzz-no-such')
    const empty = await page.evaluate(() => ({ cards: document.querySelectorAll('.pw-card').length, title: (document.querySelector('.pw-empty-title')?.textContent || '').trim(), desc: (document.querySelector('.pw-empty-desc')?.textContent || '').trim(), btn: (document.querySelector('.pw-empty-btn')?.textContent || '').trim() }))
    assert(empty.cards === 0 && empty.title === '没找到这个名字' && /换个关键词/.test(empty.desc) && empty.btn === '清空筛选', '无结果空态：「没找到这个名字」+ 清空筛选按钮', empty)
    await page.locator('.pw-empty-btn[data-action="clear-filter"]').click(); await sleep(400)
    const cleared = await page.evaluate(() => ({ cards: document.querySelectorAll('.pw-card').length, value: document.querySelector('.pw-search-field input')?.value || '', active: document.querySelector('.pw-filter-btn.is-active')?.getAttribute('data-filter'), note: (document.querySelector('.pw-grid-note')?.innerText || '').trim() }))
    assert(cleared.cards === 12 && cleared.value === '' && cleared.active === 'all' && cleared.note.includes('共 46 件 · 已显示 12 件'), '清空筛选：输入框清空、回到全部 46 件且重新分页 12', cleared)
    // mor-007 搜索不可见
    await pwSearch(page, '五星红旗')
    const mor = await page.evaluate(() => ({ cards: document.querySelectorAll('.pw-card').length, title: (document.querySelector('.pw-empty-title')?.textContent || '').trim(), dom: document.querySelectorAll('[data-item-id="cw4-clip-flag"]').length }))
    assert(mor.cards === 0 && mor.dom === 0 && mor.title === '没找到这个名字', '搜索「五星红旗」(mor-007) 无结果且 DOM 不存在 cw4-clip-flag', mor)
    // 收起后不渲染任何分类卡片
    await collapsePw(page)
    const collapsed = await page.evaluate(() => ({ cards: document.querySelectorAll('.pw-card').length, grids: document.querySelectorAll('.pw-grid').length }))
    assert(collapsed.cards === 0 && collapsed.grids === 0, '收起后不渲染任何卡片/网格', collapsed)
    item.detail = { prog, initialImgs, lazy, cleared, mor }
  })
  await ctx.close()
}

// ============ 4. 版式：三列纵向网格、375/430 无横向溢出、底部按钮不被遮挡 ============
{
  for (const vp of [{ width: 375, height: 812, dpr: 2 }, { width: 430, height: 932, dpr: 2 }]) {
    const tag = `${vp.width}x${vp.height}`
    const ctx = await newContext(browser, vp)
    const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
    await round.check(`B13-R1-4-${tag}`, `版式 ${tag}：三列纵向网格、无横向溢出、底部 dock 按钮不被浮钮/吸顶条遮挡`, async (assert, item) => {
      await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
      await seedState(page, { coins: 5000 }); await sleep(250)
      await enterCompanion(page)
      const over = () => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth)
      const ov0 = await over()
      assert(ov0 <= 1, '收起态页面无横向溢出', { ov0 })
      const overviewGeo = await page.evaluate(() => { const pw = document.querySelector('.pw'); const r = pw.getBoundingClientRect(); const rows = [...document.querySelectorAll('.pw-cat')]; const side = rows.map((x) => x.querySelector('.pw-cat-side')?.getBoundingClientRect()); return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), maxRowR: Math.max(...rows.map((x) => Math.round(x.getBoundingClientRect().right))), minSideL: Math.min(...side.filter(Boolean).map((s) => Math.round(s.left))), scrollW: pw.querySelector('.pw-overview')?.scrollWidth, clientW: pw.querySelector('.pw-overview')?.clientWidth } })
      assert(overviewGeo.l >= 0 && overviewGeo.r <= vp.width + 1 && overviewGeo.maxRowR <= vp.width + 1, '分类行不超出视口', overviewGeo)
      await shot(page, `round1/04-${tag}-collapsed.jpg`, { quality: 68 })
      // 展开 46 件发夹
      await openPwCategory(page, 'hairClip')
      const geo = await page.evaluate(() => {
        const pw = document.querySelector('.pw'); const grid = document.querySelector('.pw-grid'); const cards = [...document.querySelectorAll('.pw-card')]; const sc = document.querySelector('.pw-detail-scroll')
        const pr = pw.getBoundingClientRect(); const gr = grid.getBoundingClientRect()
        const lefts = [...new Set(cards.map((c) => Math.round(c.getBoundingClientRect().left)))]
        const cols = getComputedStyle(grid).gridTemplateColumns.split(' ')
        return {
          cols, lefts, cards: cards.length, gridL: Math.round(gr.left), gridR: Math.round(gr.right), pwL: Math.round(pr.left), pwR: Math.round(pr.right),
          cardMinW: Math.min(...cards.map((c) => c.getBoundingClientRect().width)), cardMaxR: Math.max(...cards.map((c) => Math.round(c.getBoundingClientRect().right))),
          scScrollW: sc.scrollWidth, scClientW: sc.clientWidth, bodyOv: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
          actionMinH: Math.min(...[...document.querySelectorAll('.pw-card .pw-action')].map((a) => Math.round(a.getBoundingClientRect().height)))
        }
      })
      assert(geo.cols.length === 3 && geo.lefts.length === 3 && geo.gridL >= geo.pwL && geo.gridR <= geo.pwR + 1, '三列纵向网格（3 条列轨道 / 3 个列左边界）且不超出面板', { cols: geo.cols, lefts: geo.lefts })
      assert(geo.bodyOv <= 1 && geo.scScrollW <= geo.scClientW + 1 && geo.cardMaxR <= vp.width + 1, '展开长网格无横向溢出（页面/滚动容器/卡片右缘）', { bodyOv: geo.bodyOv, sw: geo.scScrollW, cw: geo.scClientW, maxR: geo.cardMaxR })
      assert(geo.cardMinW >= 90 && geo.actionMinH >= 44, '卡片宽度合理且操作热区 ≥44px 高', { minW: Math.round(geo.cardMinW), actionH: geo.actionMinH })
      await shot(page, `round1/05-${tag}-expanded-hairclip.jpg`, { quality: 68 })
      // 选中试穿（潜水盔），检查带试穿态的 dock 可点击、不被浮钮遮挡
      await collapsePw(page)
      const helm = await gotoItem(page, 'headwear', '深海潜水盔')
      await helm.locator('.pw-action').click(); await sleep(600)
      await page.locator('.pw').scrollIntoViewIfNeeded(); await sleep(350)
      const dockGeo = await page.evaluate(() => {
        const dock = document.querySelector('.pw-dock'); const dr = dock.getBoundingClientRect(); const float = document.querySelector('.partner-float'); const fr = float ? float.getBoundingClientRect() : null
        const btns = [...dock.querySelectorAll('.pw-dock-btn')].map((b) => {
          const r = b.getBoundingClientRect(); const cx = Math.round(r.left + r.width / 2); const cy = Math.round(r.top + r.height / 2); const hit = document.elementFromPoint(cx, cy)
          return { text: b.innerText.trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), hitInBtn: Boolean(hit && hit.closest('.pw-dock-btn') === b), hitTag: hit ? (hit.className || hit.tagName).toString().slice(0, 60) : null }
        })
        return { dock: { l: Math.round(dr.left), r: Math.round(dr.right), t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height) }, float: fr ? { l: Math.round(fr.left), r: Math.round(fr.right), t: Math.round(fr.top), b: Math.round(fr.bottom) } : null, btns, vh: window.innerHeight, vw: window.innerWidth, innerText: dock.innerText.replace(/\s+/g, ' ').trim() }
      })
      assert(dockGeo.dock.l >= 0 && dockGeo.dock.r <= vp.width + 1 && dockGeo.dock.b <= vp.height + 1 && dockGeo.dock.h >= 60, '底部 dock 在视口内且高度 ≥60', dockGeo.dock)
      assert(dockGeo.btns.length >= 2 && dockGeo.btns.every((b) => b.hitInBtn && b.b <= vp.height + 1), 'dock 每个按钮命中测试均落在按钮自身（不被浮钮/吸顶条遮挡）', dockGeo.btns)
      const overlap = dockGeo.float && !(dockGeo.float.r <= dockGeo.dock.l || dockGeo.float.l >= dockGeo.dock.r || dockGeo.float.b <= dockGeo.dock.t || dockGeo.float.t >= dockGeo.dock.b)
      if (overlap) assert(dockGeo.btns.every((b) => b.hitInBtn), '浮钮与 dock 区域相交时按钮仍可命中（z 层级正确）', { dock: dockGeo.dock, float: dockGeo.float })
      // 实际点击「清空」按钮验证可点
      await page.locator('.pw-dock-btn[data-action="clear-tryon"]').click(); await sleep(450)
      const afterClear = await dockInfo(page)
      assert(!afterClear.text.includes('试穿 1 件') && afterClear.text.includes('全部分类'), '真实点击 dock「清空」生效（按钮可点）', afterClear.text)
      await shot(page, `round1/06-${tag}-tryon-dock.jpg`, { quality: 68 })
      item.detail = { vp, overviewGeo, geo, dockGeo, overlap, afterClear: afterClear.text }
    })
    await ctx.close()
  }
}

// ============ 5. 试穿 / 穿戴 / 购买 / 金币不足 / 取下（伙伴页 tryon 模式） ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B13-R1-5', '试穿/穿戴/购买/取下/金币不足：试穿不落档、购买扣款入库并穿上、取下保留拥有权', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
    await seedState(page, { coins: 5000, owned: ['history-glasses'], layers: { glasses: 'history-glasses' } }); await sleep(400)
    await enterCompanion(page)
    const before = await readState(page)
    assert(before.coins === 5000 && before.owned.includes('history-glasses') && before.layers.glasses === 'history-glasses', '基线：5000 金币、已拥有并穿戴史官明镜', { c: before.coins, o: before.owned, l: before.layers.glasses })
    // 打开眼镜，试穿另一件金币眼镜
    await openPwCategory(page, 'glasses')
    let cards = await pwCards(page)
    const target = cards.find((c) => c.state === 'coins' && c.owned === 'false')
    assert(Boolean(target), '眼镜分类存在未拥有的金币件可试穿', target)
    const targetCard = cardById(page, target.id)
    await targetCard.locator('.pw-action').click(); await sleep(500)
    let st = await readState(page)
    let d = await dockInfo(page)
    let after = await pwCards(page)
    const trying = after.find((x) => x.id === target.id)
    assert(trying.cls.includes('is-trying') && trying.flag === '试穿中' && trying.action === '取消试穿', '点金币件 → 试穿态（试穿中/取消试穿）', { cls: trying.cls, flag: trying.flag, action: trying.action })
    assert(st.layers.glasses === 'history-glasses' && st.coins === 5000 && !st.owned.includes(target.id), '试穿只预览不落档（layers/coins/owned 未变）', { layer: st.layers.glasses, coins: st.coins })
    const price = Number((trying.price.match(/\d+/) || [0])[0])
    assert(d.text.includes(`试穿 1 件 · 可购 1 件 · ${price} 金币`) && d.btns.some((b) => b.action === 'clear-tryon') && d.btns.some((b) => b.action === 'buy-all' && b.text === `购买 ${price}`), 'dock 汇总「试穿 1 件 · 可购 1 件 · 价格金币」+ 清空/购买', { dock: d.text, btns: d.btns.map((b) => b.text) })
    // 点购买：金币足够 → 立即扣款入库并穿上
    await page.locator('.pw-dock-btn[data-action="buy-all"]').click(); await sleep(700)
    st = await readState(page); d = await dockInfo(page); after = await pwCards(page)
    const bought = after.find((x) => x.id === target.id)
    assert(st.coins === 5000 - price && st.owned.includes(target.id) && st.layers.glasses === target.id, `购买扣款 ${price}、入库并立即穿上`, { coins: st.coins, layer: st.layers.glasses, owned: st.owned.length })
    assert(bought.owned === 'true' && bought.flag === '穿着中' && bought.action === '使用中' && !d.text.includes('试穿 1 件') && d.text.includes('已拥有 2/205 件'), '购买后卡片转「穿着中/使用中」，试穿态清空、拥有数 2/205', { flag: bought.flag, action: bought.action, dock: d.text })
    const toasts1 = await toastTexts(page)
    assert(toasts1.some((t) => t.includes('已购入 1 件') && t.includes(`${price} 金币`)), '购买成功 toast「已购入 1 件 · X 金币」', toasts1)
    // 已拥有未穿戴件 → 穿戴
    const other = (await pwCards(page)).find((c) => c.state === 'coins' && c.owned === 'true' && c.action === '穿戴')
    assert(Boolean(other), '分类内存在已拥有未穿戴的金币件可「穿戴」', other && other.name)
    const coinsBeforeWear = (await readState(page)).coins
    await cardById(page, other.id).locator('.pw-action').click(); await sleep(550)
    st = await readState(page)
    assert(st.layers[other.id === 'history-glasses' ? 'glasses' : 'glasses'] === other.id && st.coins === coinsBeforeWear, '点「穿戴」换上已拥有件且不扣金币', { layer: st.layers.glasses, coins: st.coins })
    // 打开详情 → 取下当前件
    const wornCard = cardById(page, other.id)
    await wornCard.locator('.pw-card-main').click(); await detailOpen(page)
    const detailTxt = (await page.locator('[data-modal="detail"]').innerText()).replace(/\s+/g, ' ')
    assert(/当前穿着中/.test(detailTxt) && detailTxt.includes('取下当前件') && detailTxt.includes('史官明镜'), '详情半屏显示当前穿着中与「取下当前件」', detailTxt.slice(0, 160))
    await page.locator('[data-modal="detail"] [data-modal-action="remove"]').click(); await sleep(550)
    st = await readState(page)
    const toasts2 = await toastTexts(page)
    assert(st.layers.glasses === '' && st.owned.includes(other.id) && toasts2.some((t) => /已取下/.test(t) && /拥有权已保留/.test(t)), '「取下当前件」清空该槽且保留拥有权', { layer: st.layers.glasses, owned: st.owned.includes(other.id), toasts2 })
    // 金币不足：试穿仍可预览，购买被拒
    await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; pinia._s.get('user').coins = 10; pinia._s.get('user').saveToStorage() }); await sleep(300)
    await collapsePw(page)
    const topItem = await gotoItem(page, 'top', '云纹研学衣')
    const topMeta = await pwCards(page)
    const topCard = topMeta.find((x) => x.name === '云纹研学衣')
    assert(topCard && topCard.state === 'coins' && topCard.owned === 'false' && topCard.sub.includes('还差'), '金币不足时卡片副文案提示「还差 X 金币」', topCard)
    await topItem.locator('.pw-action').click(); await sleep(450)
    d = await dockInfo(page)
    assert(d.text.includes(`购买 ${topCard.price.replace(/金币/, '')}`) || /购买 \d+/.test(d.text), '金币不足仍可试穿预览并显示购买按钮', d.text)
    const coinsBeforeFail = (await readState(page)).coins
    await page.locator('.pw-dock-btn[data-action="buy-all"]').click(); await sleep(400)
    const failToast = await toastTexts(page); st = await readState(page)
    assert(failToast.some((t) => /金币不足 · 整单还差/.test(t)) && st.coins === coinsBeforeFail && !st.owned.includes('b7-coat-cloud') && !st.owned.includes(topCard.id), '金币不足点购买：toast「金币不足 · 整单还差 X」，不扣款不入库', { failToast, coins: st.coins })
    await shot(page, 'round1/07-tryon-poor.jpg', { quality: 68 })
    item.detail = { target, price, other: other?.id, detailTxt, failToast }
  })
  await ctx.close()
}

// ============ 6. 商店抽屉：入口/返回/购买/金币不足/成就待定/内容审核中/套装/mor-007/P3-1 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B13-R1-6', '商店抽屉：入口与返回保留滚动、分类购买/金币不足/成就待定/审核中/套装、mor-007 不可见、审核拒绝 toast=内容审核中', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
    await seedState(page, { coins: 5000, owned: [], layers: {} }); await sleep(350)
    await gotoHash(page, '#/pages/profile/profile'); await page.locator('.profile').waitFor({ timeout: 20000 }); await sleep(400)
    await page.locator('.shop-entry').scrollIntoViewIfNeeded(); await page.locator('.shop-entry').click(); await page.locator('.shop-layer').waitFor({ timeout: 10000 }); await sleep(500)
    const entryInfo = await page.evaluate(() => ({ entry: (document.querySelector('.shop-partner-entry')?.innerText || '').replace(/\s+/g, ' ').trim(), rows: document.querySelectorAll('.shop-layer .shop-row').length }))
    assert(/进入伙伴单品衣橱/.test(entryInfo.entry) && /14 个分类 · 205 件在售/.test(entryInfo.entry), '商店总览显示「伙伴单品」入口卡片（14 分类 · 205 件在售）', entryInfo)
    // 记录总览滚动位置后进入抽屉
    await page.evaluate(() => { const s = document.querySelector('.shop-layer-scroll'); s.scrollTop = 260 }); await sleep(250)
    const scrollBefore = await page.evaluate(() => document.querySelector('.shop-layer-scroll').scrollTop)
    await page.locator('.shop-partner-entry').click(); await page.locator('.shop-partner-view .pw.is-shop').waitFor({ timeout: 6000 }); await sleep(450)
    const shopInit = await page.evaluate(() => ({ back: (document.querySelector('.pw-shop-back')?.innerText || '').replace(/\s+/g, ' ').trim(), toolsSub: (document.querySelector('.shop-partner-view .pw-tools-sub')?.innerText || '').trim(), meta: (document.querySelector('.shop-partner-view .pw-overview-meta')?.innerText || '').replace(/\s+/g, ' ').trim(), dock: (document.querySelector('.shop-partner-view .pw-dock[data-dock="shop"]')?.innerText || '').replace(/\s+/g, ' ').trim(), cats: document.querySelectorAll('.shop-partner-view .pw-cat').length, overviewVisible: (() => { const s = document.querySelector('.shop-layer-scroll'); return s ? getComputedStyle(s).display !== 'none' : null })(), pwMode: document.querySelector('.shop-partner-view .pw')?.getAttribute('data-mode') }))
    item.detail = { entryInfo, shopInit }
    assert(shopInit.back === '‹ 返回商品总览' && shopInit.pwMode === 'shop', '抽屉顶栏「‹ 返回商品总览」+ mode=shop', shopInit)
    assert(shopInit.toolsSub === '已拥有 0/205 · 按分类购买与穿戴' && shopInit.meta.includes('上架 205 件 · 86 件金币 · 112 件成就/审核 · 2 件待定 · 5 件套装'), '商店抽屉工具条与总览口径', { sub: shopInit.toolsSub, meta: shopInit.meta })
    assert(shopInit.dock.includes('余额 5000 金币') && shopInit.dock.includes('完成') && shopInit.cats === 14 && shopInit.overviewVisible === false, '抽屉显示余额/完成，14 分类，总览滚动区隐藏', shopInit)
    await shot(page, 'round1/08-shop-drawer-collapsed.jpg', { quality: 70 })
    // 返回商品总览 → 商店仍开着且滚动位置保留
    await page.locator('.pw-shop-back').click(); await sleep(500)
    const backInfo = await page.evaluate(() => ({ view: document.querySelectorAll('.shop-partner-view').length, layer: Boolean(document.querySelector('.shop-layer')), scrollTop: document.querySelector('.shop-layer-scroll')?.scrollTop, rows: document.querySelectorAll('.shop-layer .shop-row').length, visible: (() => { const s = document.querySelector('.shop-layer-scroll'); return s ? getComputedStyle(s).display !== 'none' : null })() }))
    assert(backInfo.view === 0 && backInfo.layer && backInfo.visible !== 'none' && backInfo.rows > 0, '「返回商品总览」关闭子视图、商店仍打开', backInfo)
    assert(Math.abs(backInfo.scrollTop - scrollBefore) <= 2, '返回后商品总览滚动位置保留', { before: scrollBefore, after: backInfo.scrollTop })
    // 再次进入抽屉
    await page.locator('.shop-partner-entry').click(); await page.locator('.shop-partner-view .pw.is-shop').waitFor({ timeout: 6000 }); await sleep(400)
    // --- 金币件购买 ---
    await openPwCategory(page, 'glasses')
    const coinCard = (await pwCards(page)).find((c) => c.state === 'coins' && c.owned === 'false')
    assert(Boolean(coinCard) && coinCard.action === '购买' && coinCard.price.includes('金币'), '金币件在商店抽屉显示价格与「购买」', coinCard)
    const price = Number((coinCard.price.match(/\d+/) || [0])[0])
    await cardById(page, coinCard.id).locator('.pw-action').click(); await sleep(750)
    let st = await readState(page)
    const bought = (await pwCards(page)).find((c) => c.id === coinCard.id)
    const toastBuy = await toastTexts(page)
    assert(st.coins === 5000 - price && st.owned.includes(coinCard.id) && st.layers[coinCard.id === 'history-glasses' ? 'glasses' : 'glasses'] === coinCard.id, `购买 ${coinCard.name} 扣 ${price} 金币、入库并穿上`, { coins: st.coins, layer: st.layers.glasses })
    assert(bought.owned === 'true' && bought.flag === '穿着中' && bought.action === '使用中' && toastBuy.some((t) => t.includes('已获得')), '购买后卡片显示「穿着中/使用中」，toast「已获得」', { flag: bought.flag, toastBuy })
    const dockAfterBuy = await dockInfo(page)
    assert(dockAfterBuy.text.includes(`余额 ${5000 - price} 金币`), '商店 dock 余额实时更新', dockAfterBuy.text)

    // --- 内容审核中（P3-1） ---
    await collapsePw(page); await openPwCategory(page, 'hairClip')
    const reviewCard = (await pwCards(page)).find((c) => c.state === 'review')
    assert(reviewCard && reviewCard.flag === '审核中' && reviewCard.action === '审核中', '审核件卡片：flag 审核中 / 按钮 审核中', reviewCard)
    await cardById(page, reviewCard.id).locator('.pw-action').click(); await detailOpen(page)
    const rDetail = (await page.locator('[data-modal="detail"]').innerText()).replace(/\s+/g, ' ')
    assert(/内容审核中/.test(rDetail) && /不能购买、正式穿戴或视为已拥有/.test(rDetail), '审核件详情说明「内容审核中…不能购买/穿戴」', rDetail.slice(0, 140))
    const stBeforeR = await readState(page)
    await page.locator('[data-modal="detail"] [data-modal-action="primary"]').click(); await sleep(300)
    const toastR = await toastTexts(page); st = await readState(page)
    assert(toastR.includes('内容审核中，暂不可购买') && !toastR.some((t) => t.includes('成就待定')), 'P3-1：审核件被拒 toast=「内容审核中，暂不可购买」（不含旧词「成就待定」）', toastR)
    assert(st.coins === stBeforeR.coins && !st.owned.includes(reviewCard.id), '审核件点击不扣款不入库', { coins: st.coins })
    await shot(page, 'round1/09-shop-review-toast.jpg', { quality: 70 })
    await detailClose(page)

    // --- 成就待定 ---
    await collapsePw(page)
    const pendingCard = (await openPwCategory(page, 'badge'), await pwCards(page)).find((c) => c.id === 'b6-badge-perfect-star')
    assert(pendingCard && pendingCard.flag === '待定' && pendingCard.action === '成就待定', '待定件卡片：flag 待定 / 按钮 成就待定', pendingCard)
    await cardById(page, pendingCard.id).locator('.pw-action').click(); await detailOpen(page)
    const pDetail = (await page.locator('[data-modal="detail"]').innerText()).replace(/\s+/g, ' ')
    assert(/成就待定/.test(pDetail) && /只可预览，不会出售或发放/.test(pDetail), '待定件详情：只可预览不会出售或发放', pDetail.slice(0, 140))
    const stBeforeP = await readState(page)
    await page.locator('[data-modal="detail"] [data-modal-action="primary"]').click(); await sleep(300)
    const toastP = await toastTexts(page); st = await readState(page)
    assert(toastP.some((t) => t.includes('成就待定，暂不可获得')) && st.coins === stBeforeP.coins && !st.owned.includes(pendingCard.id), '待定件点击 → toast「成就待定，暂不可获得」，不扣款不入库', toastP)
    await detailClose(page)

    // --- 套装 ---
    await collapsePw(page); await openPwCategory(page, 'bg')
    const suitCard = (await pwCards(page)).find((c) => c.state === 'suit')
    assert(suitCard && suitCard.flag === '套装' && suitCard.action === '集满解锁', '套装背景卡片：flag 套装 / 按钮 集满解锁', suitCard)
    await cardById(page, suitCard.id).locator('.pw-action').click(); await detailOpen(page)
    const sDetail = (await page.locator('[data-modal="detail"]').innerText()).replace(/\s+/g, ' ')
    assert(/套装解锁/.test(sDetail) && /集齐.*6 件外观/.test(sDetail), '套装件详情展示解锁条件', sDetail.slice(0, 150))
    const stBeforeS = await readState(page)
    await page.locator('[data-modal="detail"] [data-modal-action="primary"]').click(); await sleep(300)
    const toastS = await toastTexts(page); st = await readState(page)
    assert(toastS.some((t) => /集齐.*6 件外观/.test(t)) && st.coins === stBeforeS.coins && !st.owned.includes(suitCard.id), '套装件点击仅提示条件，不扣款不入库', toastS)
    await detailClose(page)

    // --- 金币不足（商店） ---
    await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; pinia._s.get('user').coins = 5; pinia._s.get('user').saveToStorage() }); await sleep(350)
    await collapsePw(page); await openPwCategory(page, 'top')
    const poorCard = await pwCards(page)
    const targetPoor = poorCard.find((c) => c.state === 'coins' && c.owned === 'false')
    assert(targetPoor && targetPoor.action === '金币不足' && targetPoor.actionCls.includes('is-poor'), '金币不足时商店卡片按钮显示「金币不足」(poor 样式)', { action: targetPoor?.action, cls: targetPoor?.actionCls })
    await cardById(page, targetPoor.id).locator('.pw-action').click(); await sleep(400)
    const toastPoor = await toastTexts(page); st = await readState(page)
    assert(toastPoor.some((t) => /^金币不足 · 还差 \d+$/.test(t)) && st.coins === 5 && !st.owned.includes(targetPoor.id), '金币不足点击 → toast「金币不足 · 还差 X」，不扣款不入库', toastPoor)
    await cardById(page, targetPoor.id).locator('.pw-card-main').click(); await detailOpen(page)
    const poorDetail = (await page.locator('[data-modal="detail"]').innerText()).replace(/\s+/g, ' ')
    assert(new RegExp(`金币不足 · 还差 \\d+`).test(poorDetail), '金币不足详情主按钮显示「金币不足 · 还差 X」', poorDetail.slice(0, 160))
    await detailClose(page)

    // --- mor-007 隐藏（搜索无结果，DOM 不存在） ---
    await pwSearch(page, '五星红旗')
    const mor = await page.evaluate(() => ({ cards: document.querySelectorAll('.shop-partner-view .pw-card').length, title: (document.querySelector('.shop-partner-view .pw-empty-title')?.textContent || '').trim(), dom: document.querySelectorAll('[data-item-id="cw4-clip-flag"]').length, rowsMor: [...document.querySelectorAll('.shop-layer .shop-row-name')].filter((e) => e.textContent.includes('五星红旗')).length }))
    assert(mor.cards === 0 && mor.dom === 0 && mor.rowsMor === 0 && mor.title === '没找到这个名字', 'mor-007 在商店抽屉搜索不可见且 DOM 不存在', mor)

    // --- 完成关闭抽屉 ---
    await page.locator('.shop-partner-view .pw-dock-btn[data-action="done"]').click(); await sleep(450)
    const fin = await page.evaluate(() => ({ view: document.querySelectorAll('.shop-partner-view').length, layer: Boolean(document.querySelector('.shop-layer')), rows: document.querySelectorAll('.shop-layer .shop-row').length }))
    assert(fin.view === 0 && fin.layer && fin.rows > 0, '「完成」关闭抽屉回到商品总览', fin)
    // 源码/产物文案核查（P3-1）
    const built = execSync(`grep -l "成就待定件，无法购买" ${JSON.stringify('/tmp/beta13-h5/h5/assets')}/*.js 2>/dev/null | wc -l`).toString().trim()
    const newCopy = execSync(`grep -l "含内容审核中或已锁定的件，无法购买" ${JSON.stringify('/tmp/beta13-h5/h5/assets')}/*.js 2>/dev/null | wc -l`).toString().trim()
    assert(built === '0' && Number(newCopy) >= 1, '构建产物：旧文案「成就待定件，无法购买」0 处，新文案「含内容审核中或已锁定的件，无法购买」存在', { built, newCopy })
    item.detail.fin = fin
  })
  await ctx.close()
}

// ============ 7. 试穿汇总/潜水盔清件/锁定件预览 + P3-2 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await round.check('B13-R1-7', '潜水盔试穿隐藏→确认购买清件；锁定件仅预览不计金额；P3-2：无可购项时「购买」禁用且不提交', async (assert, item) => {
    await gotoHash(page, '#/pages/index/index'); await waitHome(page); await sleep(300)
    await seedState(page, { coins: 5000, owned: ['history-glasses'], layers: { glasses: 'history-glasses' } }); await sleep(400)
    await enterCompanion(page)
    // 试穿潜水盔
    const helm = await gotoItem(page, 'headwear', '深海潜水盔')
    await helm.locator('.pw-action').click(); await sleep(650)
    const banner = (await page.locator('.pw-banner').innerText().catch(() => '')).trim()
    let st = await readState(page)
    assert(/试穿潜水盔会暂时隐藏眼镜、面饰、耳饰、发夹；购买后才会真正取下。/.test(banner), '潜水盔试穿横幅说明隐藏范围', banner)
    assert(st.layers.glasses === 'history-glasses' && st.layers.headwear === '' && st.coins === 5000 && !st.owned.includes('helm-diver'), '试穿不落档：眼镜仍穿着、潜水盔未入库未扣款', { g: st.layers.glasses, h: st.layers.headwear, c: st.coins })
    // 眼镜分类行/卡片显示试穿中隐藏
    await collapsePw(page)
    const rows = await pwRows(page)
    const gRow = rows.find((r) => r.key === 'glasses')
    assert(gRow.current === '试穿中隐藏 · 史官明镜', '分类行显示「试穿中隐藏 · 史官明镜」', gRow)
    await openPwCategory(page, 'glasses')
    const gCard = (await pwCards(page)).find((c) => c.id === 'history-glasses')
    assert(gCard.cls.includes('is-hidden') && gCard.flag === '试穿隐藏' && gCard.sub === '试穿时隐藏，未改存档' && gCard.action === '使用中', '被隐藏件卡片：is-hidden/试穿隐藏/未改存档/使用中', { cls: gCard.cls, flag: gCard.flag, sub: gCard.sub })
    // dock 汇总
    let d = await dockInfo(page)
    assert(d.text.includes('试穿 1 件 · 可购 1 件 · 720 金币'), 'dock：试穿 1 件 · 可购 1 件 · 720 金币', d.text)
    // 购买 → 确认弹层 → 确认
    await page.locator('.pw-dock-btn[data-action="buy-all"]').click(); await sleep(350)
    const confirmTxt = (await page.locator('[data-modal="confirm"]').innerText()).replace(/\s+/g, ' ')
    assert(/整单含潜水盔/.test(confirmTxt) && /确认购买 1 件？/.test(confirmTxt) && /合计 720 金币/.test(confirmTxt) && /潜水盔会真正取下眼镜、面饰、耳饰、发夹/.test(confirmTxt), '购买潜水盔弹出确认层：整单含潜水盔/合计 720 金币/清件说明', confirmTxt.slice(0, 200))
    st = await readState(page)
    assert(st.coins === 5000 && st.layers.headwear === '' && st.layers.glasses === 'history-glasses', '确认前不扣款不改档', { c: st.coins, h: st.layers.headwear })
    await shot(page, 'round1/10-diver-confirm.jpg', { quality: 70 })
    await page.locator('[data-modal="confirm"] [data-action="confirm-ok"]').click(); await sleep(750)
    st = await readState(page)
    const toasts1 = await toastTexts(page)
    assert(st.coins === 4280 && st.owned.includes('helm-diver') && st.layers.headwear === 'helm-diver' && st.layers.glasses === '', '确认购买：扣 720 → 4280，潜水盔入库并穿上，真正取下眼镜', { coins: st.coins, h: st.layers.headwear, g: st.layers.glasses })
    assert(st.owned.includes('history-glasses'), '被清下的眼镜保留拥有权', st.owned.includes('history-glasses'))
    assert(toasts1.some((t) => /已购入 1 件 · 720 金币/.test(t) && /已自动摘下史官明镜/.test(t)), 'toast 说明自动摘下史官明镜', toasts1)
    // 取下潜水盔，眼镜不自动恢复
    await collapsePw(page)
    const helmCard = await gotoItem(page, 'headwear', '深海潜水盔')
    await helmCard.locator('.pw-card-main').click(); await detailOpen(page)
    await page.locator('[data-modal="detail"] [data-modal-action="remove"]').click(); await sleep(600)
    st = await readState(page)
    assert(st.layers.headwear === '' && st.layers.glasses === '' && st.owned.includes('helm-diver') && st.owned.includes('history-glasses'), '取下潜水盔后眼镜不自动恢复，双方拥有权保留', { h: st.layers.headwear, g: st.layers.glasses })
    await shot(page, 'round1/11-after-diver-remove.jpg', { quality: 68 })

    // --- P3-2：仅锁定件试穿（审核+成就/待定/套装）→ 可购 0 → 购买禁用且不提交 ---
    await collapsePw(page)
    // 审核发夹
    const reviewCard = (await openPwCategory(page, 'hairClip'), await pwCards(page)).find((c) => c.state === 'review')
    await cardById(page, reviewCard.id).locator('.pw-action').click(); await sleep(350)
    // 待定徽章
    await collapsePw(page); await openPwCategory(page, 'badge')
    const pendCard = cardById(page, 'b6-badge-perfect-star'); await pendCard.locator('.pw-action').click(); await sleep(350)
    // 套装背景
    await collapsePw(page); await openPwCategory(page, 'bg')
    const suitCard = (await pwCards(page)).find((c) => c.state === 'suit'); await cardById(page, suitCard.id).locator('.pw-action').click(); await sleep(350)
    // 成就耳饰
    await collapsePw(page); await openPwCategory(page, 'ear')
    const achCard = (await pwCards(page)).find((c) => c.state === 'achievement'); await cardById(page, achCard.id).locator('.pw-action').click(); await sleep(450)
    d = await dockInfo(page)
    const buyBtn = d.btns.find((b) => b.action === 'buy-all')
    assert(d.text.includes('试穿 4 件 · 可购 0 件 · 0 金币') && d.text.includes('另有 4 件仅预览，不计入金额'), '仅锁定件试穿：试穿 4 件 · 可购 0 件 · 0 金币 · 另有 4 件仅预览', d.text)
    assert(buyBtn && buyBtn.disabled === 'true' && buyBtn.aria === 'true' && buyBtn.cls.includes('is-disabled') && buyBtn.text === '购买 0', 'P3-2：可购为 0 时「购买」按钮禁用（data-disabled/aria-disabled/is-disabled）', buyBtn)
    const stBefore = await readState(page)
    const confirmBefore = await page.locator('.pw-dock-btn[data-action="buy-all"]').evaluate((b) => b.click())
    await sleep(500)
    st = await readState(page)
    const confirmCount = await page.locator('[data-modal="confirm"]').count()
    const toastsAfter = await toastTexts(page)
    assert(st.coins === stBefore.coins && JSON.stringify(st.owned) === JSON.stringify(stBefore.owned) && confirmCount === 0, 'P3-2：点击禁用的「购买」不提交事务（不扣款/不入库/不弹确认）', { coins: st.coins, confirmCount, toastsAfter })
    const tryFlags = await page.evaluate(() => ({ trying: document.querySelectorAll('.pw-card.is-trying').length }))
    assert((await dockInfo(page)).text.includes('试穿 4 件 · 可购 0 件'), '禁用点击后 4 件试穿预览仍保留', tryFlags)
    await shot(page, 'round1/12-locked-only-dock.jpg', { quality: 70 })

    // 追加 1 件金币件 → 可购 1；确认层提示锁定件保留；确认后只买金币件
    await collapsePw(page)
    const coinCard = await gotoItem(page, 'top', '云纹研学衣')
    await coinCard.locator('.pw-action').click(); await sleep(500)
    d = await dockInfo(page)
    assert(d.text.includes('试穿 5 件 · 可购 1 件 · 190 金币') && d.text.includes('另有 4 件仅预览，不计入金额'), '追加金币件后：试穿 5 件 · 可购 1 件 · 190 金币 · 另有 4 件仅预览', d.text)
    await page.locator('.pw-dock-btn[data-action="buy-all"]').click(); await sleep(400)
    const confirm2 = await page.locator('[data-modal="confirm"]').count()
    if (confirm2) { await page.locator('[data-modal="confirm"] [data-action="confirm-ok"]').click(); await sleep(750) }
    st = await readState(page)
    const toasts2 = await toastTexts(page)
    assert(st.coins === 4280 - 190 && st.owned.includes('b7-coat-cloud') && !st.owned.includes(reviewCard.id) && !st.owned.includes(achCard.id) && !st.owned.includes(pendCard.id) && !st.owned.includes(suitCard.id), '混合试穿购买：只扣金币件 190，4 件锁定件不入库', { coins: st.coins, ownedNew: st.owned.filter((x) => [reviewCard.id, achCard.id, pendCard.id, suitCard.id].includes(x)) })
    assert(toasts2.some((t) => /另有 4 件仅预览保留/.test(t)) || (await dockInfo(page)).text.includes('试穿 4 件'), '购买后锁定件预览保留（toast/dock 提示）', { toasts2, dock: (await dockInfo(page)).text })
    // API 事务闸门
    const api = await page.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const user = pinia._s.get('user'); const r1 = user.buyPartnerLayer('hairClip', 'cw2-clip-constitution'); const r2 = user.buyPartnerLayers([{ slot: 'hairClip', id: 'cw2-clip-constitution' }]); const r3 = user.buyPartnerLayer('bg', 'history-bg'); return { r1: r1.ok, r2: r2.ok, r3: r3.ok, reasons: [r1.reason, r2.reason, r3.reason] } })
    assert(!api.r1 && !api.r2 && !api.r3 && api.reasons.every((x) => x === 'locked'), '事务层闸门：审核/套装件单买与批量均 locked', api)
    item.detail = { reviewCard: reviewCard.id, achCard: achCard.id, pendCard: pendCard.id, suitCard: suitCard.id, api }
  })
  await ctx.close()
}

await browser.close()
const saved = saveRound(round, 'round1')
console.log(`ROUND1 saved ${saved.out}`)
console.log(`ROUND1 summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.slice(0, 16).join('\n  '))
process.exit(0)
