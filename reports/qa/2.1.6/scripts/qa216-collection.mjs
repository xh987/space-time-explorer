/** 2.1.6 定向复验③：旅途收藏预览三张（his-004/his-014/his-018）走 256 WebP、与收藏页一致、0 旧 2D 请求；未映射件才回退旧 2D */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { DATA, REPO_ROOT, launchBrowser, createRound, newContext, instrumentContexts, seedLegacySave, gotoHash, sleep, shot, saveRound, waitFor } from './lib.mjs'

const round = createRound('qa216col')
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
const IDS = ['his-004', 'his-014', 'his-018']
const NAMES = ['半两钱', '郑和宝船模型', '青铜爵']
const EXPECT_SRC = Object.fromEntries(IDS.map((id) => [id, `/static/collection-3d/v1.1/images/list-256/${id}.webp`]))
const browser = await launchBrowser()

const seedUser = () => ({
  userId: 'qa_216_col', nickname: '收藏家', coins: 200, level: 3, exp: 180, studyDays: 3, totalAnswered: 20, totalCorrect: 15, lastStudyDate: todayStr(),
  companionCards: { owned: [], dup: {} },
  companionCollection: { owned: ['his-001', 'his-004', 'his-014', 'his-018'], ownedSeq: { 'his-001': 1, 'his-004': 2, 'his-014': 3, 'his-018': 4 }, fragments: 0, exclusive: {}, weekly: {} },
  companionOutfits: { owned: [], layers: {}, outfitRefunds: {}, legacyItemRefunds: {} }
})
const seedGame = () => ({ achievements: [], achievementRewardPaid: [], levelProgress: { '1-1': { stars: 1, bestScore: 60, completed: true } }, unlockedLevels: ['1-1'] })

const imgBg = (el) => {
  if (!el) return ''
  const div = el.querySelector('div') || el
  const bg = (div.style && div.style.backgroundImage) || ''
  const m = bg.match(/url\(["']?([^"')]+)["']?\)/)
  return m ? m[1] : (el.querySelector('img')?.getAttribute('src') || el.getAttribute('src') || '')
}

for (const vp of [{ width: 430, height: 932, dpr: 2, tag: '430x932-dpr2' }, { width: 375, height: 812, dpr: 2, tag: '375x812-dpr2' }]) {
  const ctx = await newContext(browser, vp); const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  const reqs = []; page.on('request', (r) => reqs.push(r.url()))
  await seedLegacySave(page, { user: seedUser(), game: seedGame(), study: {}, settings: {} })
  await gotoHash(page, '#/packageQuiz/companion/companion')
  await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.collection-entry'))) , { timeout: 30000, interval: 120 })
  await sleep(800)
  // 等待三张预览图渲染完成（非占位）
  for (let i = 0; i < 40; i += 1) {
    const ok = await page.evaluate(({ ids }) => { const els = [...document.querySelectorAll('.collection-entry-item')]; if (els.length !== 3) return false; return els.every((e) => { const d = e.querySelector('.collection-object-image__img div') || e.querySelector('.collection-object-image__img'); const bg = (d && d.style && d.style.backgroundImage) || ''; return ids.some((id) => bg.includes(`/list-256/${id}.webp`)) }) }, { ids: IDS })
    if (ok) break
    await sleep(250)
  }
  await page.evaluate(() => document.querySelector('.collection-entry')?.scrollIntoView({ block: 'center' })); await sleep(500)
  const comp = await page.evaluate(({ imgBgSrc }) => {
    const imgBg = new Function('el', `return (${imgBgSrc})(el)`)
    const items = [...document.querySelectorAll('.collection-entry-item')].map((e) => {
      const img = e.querySelector('.collection-object-image__img'); const src = imgBg(img); const r = e.getBoundingClientRect()
      return { name: e.querySelector('.collection-entry-name')?.textContent.trim(), src, hasRetry: Boolean(e.querySelector('.collection-object-image__retry')), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
    })
    return { items, doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth } }
  }, { imgBgSrc: imgBg.toString() })
  await shot(page, `qa216col/01-companion-preview-${vp.tag}.jpg`, { quality: 80 })
  const compReqs = reqs.slice()
  // 解码尺寸
  const dims = {}
  for (const it of comp.items) dims[it.name] = await page.evaluate(async (src) => await new Promise((res) => { const im = new Image(); im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => res({ err: true }); im.src = src }), it.src)

  // ---- 收藏页对照（独立 context 避免 HTTP 缓存吞掉请求，网络统计干净） ----
  await ctx.close()
  const ctx2 = await newContext(browser, vp); const page2 = await ctx2.newPage(); await instrumentContexts(page2); round.attachListeners(page2, round)
  const reqs2 = []; page2.on('request', (r) => reqs2.push(r.url()))
  await seedLegacySave(page2, { user: seedUser(), game: seedGame(), study: {}, settings: {} })
  await gotoHash(page2, '#/packageQuiz/collection/collection')
  await waitFor(page2, async () => page2.evaluate(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell'))), { timeout: 30000, interval: 120 })
  await sleep(500)
  // 展开全部分组/更多，直到三件目标可见
  for (let round2 = 0; round2 < 10; round2 += 1) {
    const found = await page2.evaluate(({ names }) => names.every((n) => [...document.querySelectorAll('.collection-cell')].some((c) => (c.querySelector('.collection-name')?.textContent || '').includes(n))), { names: NAMES })
    if (found) break
    await page2.evaluate(() => {
      const secs = [...document.querySelectorAll('.collection-section')]
      secs.forEach((s) => { if (!s.querySelector('.collection-grid')) s.querySelector('.collection-section-head')?.click() })
      document.querySelectorAll('.collection-more').forEach((b) => b.click())
    })
    await sleep(450)
  }
  const colCells = {}
  for (const nm of NAMES) {
    const cell = page2.locator('.collection-cell').filter({ hasText: nm }).first()
    if (await cell.count()) {
      await cell.scrollIntoViewIfNeeded().catch(() => {})
      for (let i = 0; i < 24; i += 1) {
        const bg = await cell.evaluate((e, fn) => { const f = new Function('el', `return (${fn})(el)`); const img = e.querySelector('.collection-object-image__img'); return img ? f(img) : '' }, imgBg.toString())
        if (/\/list-256\/his-0(04|14|18)\.webp/.test(bg)) break
        await sleep(250)
      }
      colCells[nm] = await cell.evaluate((e, fn) => { const f = new Function('el', `return (${fn})(el)`); const img = e.querySelector('.collection-object-image__img'); const src = img ? f(img) : ''; const r = e.getBoundingClientRect(); return { name: e.querySelector('.collection-name')?.textContent.trim(), src, locked: e.classList.contains('is-locked'), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }, imgBg.toString())
      await sleep(150)
    }
  }
  await shot(page2, `qa216col/02-collection-grid-${vp.tag}.jpg`, { quality: 80, timeout: 30000 }).catch((e) => { round.notes.push('collection shot failed: ' + String(e).slice(0, 120)) })
  await sleep(400)
  const colReqs = reqs2.slice()
  const colDoc = await page2.evaluate(() => ({ sw: document.documentElement.scrollWidth, inner: window.innerWidth }))

  // 统计分析请求
  const summarize = (list) => ({
    list256: [...new Set(list.filter((u) => /\/static\/collection-3d\/v1\.1\/images\/list-256\//.test(u)).map((u) => u.split('/list-256/')[1]))],
    old2d: list.filter((u) => /\/static\/collect\//.test(u)).map((u) => u.split('/static/')[1]),
    detail: list.filter((u) => /detail-768/.test(u)).length,
    total: list.length
  })
  const compReq = summarize(compReqs); const colReq = summarize(colReqs)
  const normSrc = (s) => { const v = (s || '').replace(/^\.\//, '/'); return v.startsWith('/') ? v : '/' + v }
  const compIds = comp.items.map((it) => Object.entries(EXPECT_SRC).find(([, s]) => s === normSrc(it.src))?.[0] || null)

  await round.check(`QA216-F-09-companion-preview-${vp.tag}`, '③伙伴页旅途收藏预览三张（his-004 半两钱 / his-014 郑和宝船模型 / his-018 青铜爵）走 256 WebP，0 个旧 2D 请求', async (assert, item) => {
    item.detail = { items: comp.items, dims, requests: compReq, doc: comp.doc }
    assert(comp.items.length === 3, '旅途收藏预览 3 项', comp.items.length)
    assert(NAMES.every((n) => comp.items.some((x) => x.name === n)), '三张为 半两钱 / 郑和宝船模型 / 青铜爵', comp.items.map((x) => x.name))
    assert(IDS.every((id) => comp.items.some((x) => normSrc(x.src) === EXPECT_SRC[id])) && compIds.every(Boolean), '3 张 img src 均为 /static/collection-3d/v1.1/images/list-256/<id>.webp（256 WebP）', comp.items.map((x) => [x.name, x.src]))
    assert(comp.items.every((x) => !x.hasRetry), '无图片失败/重试占位', comp.items.map((x) => x.hasRetry))
    assert(NAMES.every((n) => dims[n] && dims[n].w === 256 && dims[n].h === 256), '三张 256 WebP 解码尺寸均 256×256', dims)
    assert(IDS.every((id) => compReq.list256.includes(`${id}.webp`)) && compReq.old2d.length === 0 && compReq.detail === 0, '请求仅 list-256 WebP（3 张）、0 个 /static/collect/ 旧 2D、0 detail-768', compReq)
    assert(comp.doc.sw === comp.doc.inner, '伙伴页无横向溢出', comp.doc)
  })

  await round.check(`QA216-F-10-collection-consistent-${vp.tag}`, '③收藏页同样三件使用相同 256 WebP（与伙伴页预览一致）、0 个旧 2D 请求、无溢出', async (assert, item) => {
    item.detail = { cells: colCells, requests: colReq, doc: colDoc }
    assert(NAMES.every((n) => colCells[n]), '收藏页找到三件藏品格子', Object.keys(colCells))
    assert(NAMES.every((n, i) => normSrc(colCells[n].src) === EXPECT_SRC[IDS[i]]), '收藏页三件格子 img src 与伙伴页预览完全一致（list-256/<id>.webp）', NAMES.map((n, i) => [n, colCells[n]?.src]))
    assert(NAMES.every((n) => !colCells[n].locked), '三件均为已拥有（非锁定占位）', NAMES.map((n) => colCells[n]?.locked))
    assert(IDS.every((id) => colReq.list256.includes(`${id}.webp`)) && colReq.old2d.length === 0 && colReq.detail === 0, '收藏页请求 list-256 WebP 含三件、0 个旧 2D 请求、0 detail-768', colReq)
    assert(colDoc.sw === colDoc.inner, '收藏页无横向溢出', colDoc)
  })
  await ctx2.close()
}

// ---- 未映射件才回退旧 2D（模块级独立核对） ----
{
  const mod = await import(pathToFileURL(path.join(REPO_ROOT, 'src/packageQuiz/collection/object-assets.mjs')).href)
  const COLL = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
  await round.check('QA216-F-11-unmapped-fallback', '③未映射件才回退旧 2D：100 件已映射藏品均解析为 list-256 WebP；未映射自定义件 kind=legacy-2d 且 src=item.asset（无 asset 回退 placeholder）', async (assert, item) => {
    const mappedBad = []; const mappedCount = {}
    for (const it of COLL.items) {
      for (const ctx of ['list', 'detail']) {
        const v = mod.resolveCollectionObject({ item: it, owned: true, context: ctx })
        mappedCount[ctx] = (mappedCount[ctx] || 0) + 1
        const dir = ctx === 'list' ? 'list-256' : 'detail-768'
        if (v.kind !== 'mapped' || !v.src || !new RegExp(`/images/${dir}/${it.id}\\.webp$`).test(v.src)) mappedBad.push({ id: it.id, ctx, kind: v.kind, src: v.src })
      }
    }
    const fake = { id: 'qa-unmapped-001', name: '未映射件', rarity: 'common', asset: '/static/collect/his-001.webp' }
    const vList = mod.resolveCollectionObject({ item: fake, owned: true, context: 'list' })
    const vDetail = mod.resolveCollectionObject({ item: fake, owned: true, context: 'detail' })
    const fakeNoAsset = { id: 'qa-unmapped-002', name: '未映射无资源', rarity: 'common' }
    const vNo = mod.resolveCollectionObject({ item: fakeNoAsset, owned: true, context: 'list' })
    item.detail = { total: COLL.items.length, mapSize: Object.keys(mod.OBJECT_3D_MAP).length, mappedBad: mappedBad.slice(0, 5), vList: { kind: vList.kind, src: vList.src, sources: vList.sources }, vDetail: { kind: vDetail.kind, src: vDetail.src }, vNo: { kind: vNo.kind, src: vNo.src, sources: vNo.sources } }
    assert(COLL.items.length === 100 && Object.keys(mod.OBJECT_3D_MAP).length >= 100 && mappedBad.length === 0, '100 件真实藏品均为 mapped：list→list-256/<id>.webp、detail→detail-768/<id>.webp', { bad: mappedBad.slice(0, 5) })
    assert(vList.kind === 'legacy-2d' && vList.src === fake.asset && vDetail.kind === 'legacy-2d' && vDetail.src === fake.asset, '未映射件（带旧 asset）→ kind=legacy-2d、src=/static/collect/his-001.webp（回退旧 2D）', { list: vList.kind, src: vList.src })
    assert(vNo.kind === 'legacy-2d' && /\/static\/collect\/placeholder\.webp$/.test(vNo.src), '未映射且无旧 asset → kind=legacy-2d、回退 placeholder.webp，不抛错', vNo)
  })
}

round.environment = { commit: 'c19831bf94daa9badae6d61984df418406a5e034' }
round.finalize()
const saved = saveRound(round, 'qa216col')
console.log('counts', JSON.stringify(round.counts))
console.log('failed', JSON.stringify(round.checks.filter((c) => !c.passed).map((c) => ({ id: c.id, failures: c.failures }))))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(round.counts.failedAssertions ? 2 : 0)
