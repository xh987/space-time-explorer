/**
 * 通用收藏批次浏览器断言（B04 地理后 10 / B05 道法前 10 等）。
 * 用法：node batch-verify.mjs --batch B04 --subject 地理 --batchIndex 3 --details geo-011,geo-012 --live geo-011 --port 8902
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const MAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/packageQuiz/collection/collection-object-map.json'), 'utf8'))
const args = Object.fromEntries(process.argv.slice(2).reduce((rows, item, i, all) => {
  if (item.startsWith('--')) rows.push([item.slice(2), all[i + 1]])
  return rows
}, []))
const BATCH = args.batch
const SUBJECT = args.subject
const BATCH_INDEX = Number(args.batchIndex)
const DETAILS = (args.details || '').split(',').filter(Boolean)
const LIVE = new Set((args.live || '').split(',').filter(Boolean))
const PORT = Number(args.port || 8902)
const PREFIX = BATCH.toLowerCase()
const SHOTS = path.join(__dirname, `${PREFIX}-shots`)
fs.mkdirSync(SHOTS, { recursive: true })
const BASE = `http://127.0.0.1:${PORT}`
const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
const VIEWPORTS = [{ name: '430x932', width: 430, height: 932 }, { name: '375x812', width: 375, height: 812 }]
const SUBJECT_POOL = 20
const SUBJECT_PREFIX = { 历史: 'his', 地理: 'geo', 道法: 'mor', 道德与法治: 'mor', 生物: 'bio', 化学: 'che' }
const BATCH_IDS = MAP.batches[BATCH_INDEX].ids
const ALL_OWNED = MAP.batches.slice(0, BATCH_INDEX + 1).flatMap((b) => b.ids)
// 学科池内已映射的件（按批次顺序累计），如地理 B04 后为 geo-001..geo-020
const SUBJECT_MAPPED_IDS = MAP.batches.flatMap((b) => b.ids).filter((id) => id.startsWith(`${SUBJECT_PREFIX[SUBJECT]}-`))
if (SUBJECT_MAPPED_IDS.length > SUBJECT_POOL) throw new Error(`${SUBJECT} 映射数超过 ${SUBJECT_POOL}`)
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const INIT_CTX_STATS = `(() => {
  const stats = window.__ctxStats = { created: 0, lost: 0 };
  const origGet = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
    const ctx = origGet.call(this, type, ...args);
    if (ctx && /webgl/i.test(String(type))) {
      stats.created += 1;
      if (!ctx.__xingyaWrapped) {
        ctx.__xingyaWrapped = true;
        const origExt = ctx.getExtension.bind(ctx);
        ctx.getExtension = function(name) {
          const ext = origExt(name);
          if (name === 'WEBGL_lose_context' && ext && !ext.__xingyaLose) {
            ext.__xingyaLose = true;
            const origLose = ext.loseContext.bind(ext);
            ext.loseContext = function() { stats.lost += 1; return origLose(); };
          }
          return ext;
        };
      }
    }
    return ctx;
  };
})();`

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT), SITE_ROOT: path.join(ROOT, 'dist/build/h5') },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => reject(new Error('serve timeout ' + out)), 10000)
    child.stdout.on('data', (chunk) => {
      out += chunk.toString()
      if (out.includes('[serve-site]')) { clearTimeout(timer); resolve(child) }
    })
  })
}

async function seedAndOpen(page, { owned = ALL_OWNED, fragments = 42, exclusive = {}, achievements = ['challenge_star_300'] } = {}) {
  await page.goto(`${BASE}/#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('#app').__vue_app__), null, { timeout: 30000 })
  await page.waitForFunction(() => document.querySelectorAll('.card-object').length === 4, null, { timeout: 15000 })
  await page.evaluate(([nextOwned, nextFragments, nextExclusive, nextAchievements]) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    const game = pinia._s.get('game')
    user.companionCollection = {
      ...(user.companionCollection || {}),
      owned: [...nextOwned],
      fragments: nextFragments,
      exclusive: { ...nextExclusive }
    }
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
    if (game) game.achievements = [...nextAchievements]
  }, [owned, fragments, exclusive, achievements])
  await sleep(700)
}

function subjectSection(page) {
  return page.locator('.collection-section').filter({ has: page.locator('.collection-section-title', { hasText: SUBJECT }) }).first()
}

async function openSubject(page, expandAll = true) {
  const section = subjectSection(page)
  await section.scrollIntoViewIfNeeded()
  if (!(await section.locator('.collection-cell').count())) {
    await section.locator('.collection-section-head').click()
    await page.waitForFunction((subject) => {
      const sections = [...document.querySelectorAll('.collection-section')]
      const target = sections.find((el) => (el.querySelector('.collection-section-title')?.textContent || '').trim() === subject)
      return Boolean(target && target.querySelectorAll('.collection-cell').length > 0)
    }, SUBJECT, { timeout: 5000 })
    await sleep(500)
  }
  if (expandAll) {
    const more = section.locator('.collection-more')
    if (await more.count()) {
      await more.click()
      await page.waitForFunction(([subject, total]) => {
        const sections = [...document.querySelectorAll('.collection-section')]
        const target = sections.find((el) => (el.querySelector('.collection-section-title')?.textContent || '').trim() === subject)
        return Boolean(target && target.querySelectorAll('.collection-cell').length >= total)
      }, [SUBJECT, SUBJECT_POOL], { timeout: 5000 })
    }
  }
  await sleep(900)
  return section
}

const readCells = (page) => page.evaluate((subject) => {
  const sections = [...document.querySelectorAll('.collection-section')]
  const target = sections.find((el) => (el.querySelector('.collection-section-title')?.textContent || '').trim() === subject)
  if (!target) return []
  return [...target.querySelectorAll('.collection-cell')].map((cell) => {
    const img = cell.querySelector('.collection-object-image img')
    return {
      name: (cell.querySelector('.collection-name')?.textContent || '').trim(),
      src: img ? (img.getAttribute('src') || '') : '',
      nw: img ? img.naturalWidth : 0,
      locked: cell.classList.contains('is-locked'),
      badge: Boolean(cell.querySelector('.collection-lock')),
      frag: (cell.querySelector('.collection-frag')?.textContent || '').trim()
    }
  })
}, SUBJECT)

async function runViewport(browser, viewport) {
  const result = { viewport: viewport.name, checks: {}, failures: [], consoleErrors: [] }
  const fail = (key, detail) => result.failures.push(`${key}: ${detail}`)
  const tag = viewport.name
  const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_CTX_STATS)
  const page = await ctx.newPage()
  const requests = []
  page.on('request', (req) => requests.push(req.url()))
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err)))
  const ctxStats = () => page.evaluate(() => ({ ...(window.__ctxStats || { created: 0, lost: 0 }) }))
  const glbUrls = () => requests.filter((url) => /collection-3d\/v1\.1\/.*\.glb(\?|$)/.test(url))
  const openDetailByName = async (name) => {
    const cell = page.locator('.collection-cell', { hasText: name }).first()
    await cell.scrollIntoViewIfNeeded()
    await cell.click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000 })
    await sleep(450)
  }
  const closeOwnedDetail = async () => {
    await page.locator('.collection-detail-btn', { hasText: '知道了' }).click()
    await page.waitForFunction(() => !document.querySelector('.collection-detail') && !document.querySelector('canvas'), null, { timeout: 5000 })
    await sleep(200)
  }
  try {
    await seedAndOpen(page)

    // 顶部四张厚卡回归
    const cards = await page.evaluate(() => [...document.querySelectorAll('.card-object')].map((card) => {
      const img = card.querySelector('.collection-object-image img')
      return { title: (card.querySelector('.card-title')?.textContent || '').trim(), src: img ? (img.getAttribute('src') || '') : '', nw: img ? img.naturalWidth : 0, sheets: card.querySelectorAll('.paper-sheet').length, fixed: card.getAttribute('data-fixed-view'), locked: card.classList.contains('is-locked') }
    }))
    result.checks.cards = cards
    if (cards.length !== 4 || cards.some((c) => c.sheets !== 8 || c.fixed !== '7/-22/0')) fail('cards', `厚卡回归 ${JSON.stringify(cards)}`)

    // 学科列表
    const section = await openSubject(page)
    const cells = await readCells(page)
    const mappedCount = SUBJECT_MAPPED_IDS.length
    const tail = cells.slice(mappedCount)
    const expectedNames = SUBJECT_MAPPED_IDS.map((id) => MAP.items[id].name)
    const mappedImages = cells.slice(0, Math.min(mappedCount, 20)).filter((c) => c.nw === 256 && new RegExp(`/images/list-256/(${SUBJECT_MAPPED_IDS.join('|')})\\.webp`).test(c.src))
    result.checks.list = {
      count: cells.length,
      namesHead: cells.slice(0, mappedCount).map((c) => c.name),
      ok256: mappedImages.length,
      mappedCount,
      tailLocked: tail.filter((c) => c.locked && c.name === '未发现' && c.src.includes('/assets/list/locked.webp') && c.nw === 286 && c.badge && c.frag).length,
      tailCount: tail.length
    }
    if (cells.length !== SUBJECT_POOL) fail('list', `学科总数 ${cells.length} 应为 ${SUBJECT_POOL}`)
    if (mappedCount <= SUBJECT_POOL) {
      const head = cells.slice(0, mappedCount)
      if (head.map((c) => c.name).join('|') !== expectedNames.join('|')) fail('list', `前 ${mappedCount} 件名称/顺序不符 ${JSON.stringify(head.map((c) => c.name))}`)
      if (head.some((c) => c.locked)) fail('list', `前 ${mappedCount} 件已拥有不应锁定`)
      if (result.checks.list.ok256 !== mappedCount) fail('list', `256 静态图数量 ${result.checks.list.ok256}/${mappedCount}`)
      // 全部已拥有场景下，未映射尾件（如 geo-021.. / mor-011..）为未获得通用星印
      const expectedTail = SUBJECT_POOL - mappedCount
      if (result.checks.list.tailCount !== expectedTail) fail('list', `尾件数量 ${result.checks.list.tailCount} 应为 ${expectedTail}`)
      if (result.checks.list.tailLocked !== expectedTail) fail('list', `尾件通用星印 ${result.checks.list.tailLocked}/${expectedTail}`)
    }
    const firstRowX = await page.evaluate((subject) => {
      const sections = [...document.querySelectorAll('.collection-section')]
      const target = sections.find((el) => (el.querySelector('.collection-section-title')?.textContent || '').trim() === subject)
      const cells = [...target.querySelectorAll('.collection-grid .collection-cell')].slice(0, 5)
      const rows = cells.map((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) } })
      return [...new Set(rows.filter((r) => r.y === rows[0].y).map((r) => r.x))].sort((a, b) => a - b)
    }, SUBJECT)
    result.checks.firstRowX = firstRowX
    if (firstRowX.length !== 5) fail('columns', `首行不是 5 列 ${JSON.stringify(firstRowX)}`)
    const listStats = {
      canvases: await page.evaluate(() => document.querySelectorAll('canvas').length),
      ctx: await ctxStats(),
      glbRequests: glbUrls().length,
      liveSlots: await page.locator('.collection-live-slot').count()
    }
    result.checks.listStats = listStats
    if (listStats.canvases !== 0 || listStats.ctx.created !== 0 || listStats.glbRequests !== 0 || listStats.liveSlots !== 0) fail('list', `列表层创建实时 3D ${JSON.stringify(listStats)}`)
    await section.screenshot({ path: path.join(SHOTS, `${tag}-${PREFIX}-list.png`) })

    // 详情
    let liveOpened = 0
    for (const id of DETAILS) {
      const name = MAP.items[id].name
      const glbBefore = glbUrls().length
      await openDetailByName(name)
      const info = await page.evaluate(() => {
        const img = document.querySelector('.collection-detail .collection-object-image img')
        const stage = document.querySelector('.collection-detail-img')
        const toggle = document.querySelector('.collection-live-toggle')
        return {
          src: img ? (img.getAttribute('src') || '') : '', nw: img ? img.naturalWidth : 0,
          stageW: Math.round(stage.getBoundingClientRect().width),
          canvases: document.querySelectorAll('canvas').length,
          toggle: toggle ? toggle.textContent.trim() : '',
          name: (document.querySelector('.collection-detail-name')?.textContent || '').trim()
        }
      })
      result.checks[`detail_${id}`] = { ...info, newGlb: glbUrls().length - glbBefore }
      if (!info.src.includes(`/images/detail-768/${id}.webp`) || info.nw !== 768) fail(id, `静态 768 异常 ${JSON.stringify(info)}`)
      if (info.name !== name) fail(id, `名称 ${info.name}`)
      if (info.toggle !== '实时 3D（实验）' || info.canvases !== 0) fail(id, `默认应关且 0 canvas ${JSON.stringify(info)}`)
      if (result.checks[`detail_${id}`].newGlb !== 0) fail(id, '默认关闭时请求了 GLB')
      await page.screenshot({ path: path.join(SHOTS, `${tag}-detail-${id}.png`) })
      if (LIVE.has(id)) {
        const ctxBefore = await ctxStats()
        const t0 = Date.now()
        await page.locator('.collection-live-toggle').click()
        let ready = false
        try {
          await page.waitForFunction(() => {
            const slot = document.querySelector('.collection-live-slot')
            const canvas = slot && slot.querySelector('canvas')
            return Boolean(slot && slot.classList.contains('is-ready') && canvas && canvas.width > 0)
          }, null, { timeout: 10000 })
          ready = true
        } catch (error) { /* 记录失败 */ }
        await sleep(350)
        const live = await page.evaluate(() => {
          const slot = document.querySelector('.collection-live-slot')
          const canvas = slot ? slot.querySelector('canvas') : null
          const img = document.querySelector('.collection-detail .collection-object-image')
          return {
            ready: Boolean(slot && slot.classList.contains('is-ready')),
            canvases: document.querySelectorAll('canvas').length,
            modalCanvases: document.querySelectorAll('.collection-detail canvas').length,
            canvas: canvas ? { w: canvas.width, h: canvas.height } : null,
            staticDisplay: img ? getComputedStyle(img).display : '',
            toggle: (document.querySelector('.collection-live-toggle')?.textContent || '').trim()
          }
        })
        const ctxOpen = await ctxStats()
        result.checks[`live_${id}`] = { ...live, ready, readyMs: Date.now() - t0, newGlb: glbUrls().length - glbBefore, glbUrls: glbUrls().slice(glbBefore), ctxBefore, ctxOpen }
        if (!ready || !live.ready) fail(`live_${id}`, `未就绪 ${JSON.stringify(live)}`)
        if (live.canvases !== 1 || live.modalCanvases !== 1) fail(`live_${id}`, `canvas 数量 ${live.canvases}/${live.modalCanvases}`)
        if (live.staticDisplay !== 'none' || live.toggle !== '关闭实时 3D') fail(`live_${id}`, `静态图/开关 ${JSON.stringify(live)}`)
        if (result.checks[`live_${id}`].newGlb !== 1 || !result.checks[`live_${id}`].glbUrls[0].endsWith(`/models/${id}.glb`)) fail(`live_${id}`, `GLB 请求 ${JSON.stringify(result.checks[`live_${id}`].glbUrls)}`)
        if (ctxOpen.created - ctxBefore.created !== 1) fail(`live_${id}`, `上下文新增 ${ctxOpen.created - ctxBefore.created}`)
        await page.screenshot({ path: path.join(SHOTS, `${tag}-detail-${id}-live.png`) })
        await page.locator('.collection-live-slot canvas').screenshot({ path: path.join(SHOTS, `${tag}-live-canvas-${id}.png`) })
        await page.locator('.collection-live-toggle').click()
        await page.waitForFunction(() => !document.querySelector('canvas'), null, { timeout: 5000 })
        await sleep(250)
        const off = await page.evaluate(() => {
          const img = document.querySelector('.collection-detail .collection-object-image')
          return { canvases: document.querySelectorAll('canvas').length, staticDisplay: img ? getComputedStyle(img).display : '', toggle: (document.querySelector('.collection-live-toggle')?.textContent || '').trim() }
        })
        const ctxOff = await ctxStats()
        result.checks[`liveOff_${id}`] = { ...off, ctx: ctxOff }
        if (off.canvases !== 0 || off.staticDisplay === 'none' || !off.toggle.includes('实时 3D（实验）')) fail(`liveOff_${id}`, JSON.stringify(off))
        if (ctxOff.lost - ctxBefore.lost !== 1) fail(`liveOff_${id}`, `未释放 ${JSON.stringify(ctxOff)}`)
        liveOpened += 1
      }
      await closeOwnedDetail()
      const closed = { canvases: await page.evaluate(() => document.querySelectorAll('canvas').length), liveSlots: await page.locator('.collection-live-slot').count() }
      if (closed.canvases !== 0 || closed.liveSlots !== 0) fail(id, `关闭残留 ${JSON.stringify(closed)}`)
    }
    const ctxMainEnd = await ctxStats()
    result.checks.mainEnd = { canvases: await page.evaluate(() => document.querySelectorAll('canvas').length), ctx: ctxMainEnd, glbUrls: glbUrls() }
    if (ctxMainEnd.created !== liveOpened || ctxMainEnd.lost !== liveOpened) fail('mainEnd', `上下文计数 ${JSON.stringify({ ...ctxMainEnd, liveOpened })}`)

    const saved = await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      const game = pinia._s.get('game')
      return {
        owned: [...((user.companionCollection && user.companionCollection.owned) || [])],
        fragments: user.companionCollection && user.companionCollection.fragments,
        exclusive: { ...((user.companionCollection && user.companionCollection.exclusive) || {}) },
        achievements: [...(game.achievements || [])]
      }
    })
    result.checks.saved = saved
    if (JSON.stringify([...saved.owned].sort()) !== JSON.stringify([...ALL_OWNED].sort())) fail('saved', 'owned 变化')
    if (saved.fragments !== 42 || saved.achievements.includes('challenge_star_300') !== true) fail('saved', `存档字段变化 ${JSON.stringify(saved)}`)
  } catch (error) {
    result.error = String(error && error.stack || error)
    fail('exception', result.error.slice(0, 400))
  } finally {
    await ctx.close()
  }
  return result
}

async function runUnownedCheck(browser, viewport) {
  const out = { viewport: viewport.name, failures: [], consoleErrors: [], requests: [] }
  const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_CTX_STATS)
  const page = await ctx.newPage()
  page.on('request', (req) => out.requests.push(req.url()))
  page.on('console', (msg) => { if (msg.type() === 'error') out.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => out.consoleErrors.push(String(err)))
  try {
    await seedAndOpen(page, { owned: [BATCH_IDS[0]], fragments: 10, achievements: [] })
    const section = await openSubject(page)
    await sleep(700)
    const cells = await readCells(page)
    const ownedCells = cells.filter((c) => !c.locked)
    const lockedCells = cells.filter((c) => c.locked)
    out.owned = ownedCells
    out.lockedCount = lockedCells.length
    out.lockedSample = lockedCells.slice(0, 3)
    if (cells.length !== SUBJECT_POOL) out.failures.push(`数量 ${cells.length}`)
    if (ownedCells.length !== 1 || !ownedCells[0].src.includes(`/images/list-256/${BATCH_IDS[0]}.webp`) || ownedCells[0].nw !== 256) out.failures.push(`已拥有 ${JSON.stringify(ownedCells)}`)
    if (lockedCells.length !== SUBJECT_POOL - 1) out.failures.push(`未获得数量 ${lockedCells.length}`)
    for (const cell of lockedCells) {
      if (cell.name !== '未发现' || !cell.src.includes('/assets/list/locked.webp') || cell.nw !== 286 || !cell.badge || !cell.frag) {
        out.failures.push(`未获得格异常 ${JSON.stringify(cell)}`)
        break
      }
    }
    const unownedIds = SUBJECT_MAPPED_IDS.filter((id) => id !== BATCH_IDS[0])
    const listLeaks = out.requests.filter((url) => new RegExp(`/\\/images\\/(list-256|detail-768)\\/(${unownedIds.join('|')})\\.webp`).test(url))
    out.listLeaks = listLeaks
    if (listLeaks.length) out.failures.push(`未获得列表请求真实图 ${JSON.stringify(listLeaks)}`)
    const targetIndex = SUBJECT_MAPPED_IDS.length - 1
    const targetId = SUBJECT_MAPPED_IDS[targetIndex]
    const reqStart = out.requests.length
    const target = section.locator('.collection-grid .collection-cell').nth(targetIndex)
    await target.scrollIntoViewIfNeeded()
    await target.click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000 })
    await sleep(500)
    const detail = await page.evaluate(() => {
      const img = document.querySelector('.collection-detail .collection-object-image img')
      const el = document.querySelector('.collection-detail')
      return {
        src: img ? (img.getAttribute('src') || '') : '', nw: img ? img.naturalWidth : 0,
        name: (document.querySelector('.collection-detail-name')?.textContent || '').trim(),
        canvases: document.querySelectorAll('canvas').length,
        toggles: document.querySelectorAll('.collection-live-toggle').length,
        text: el ? el.textContent.replace(/\s+/g, ' ').trim() : ''
      }
    })
    const newReqs = out.requests.slice(reqStart)
    const targetName = MAP.items[targetId].name
    out.detail = { ...detail, targetId, newReqs: newReqs.filter((u) => u.includes(targetId) || u.includes(encodeURIComponent(targetName))) }
    out.newGlb = newReqs.filter((u) => /\.glb(\?|$)/.test(u)).length
    if (!detail.src.includes('/assets/rendered/locked.webp') || detail.nw !== 512) out.failures.push(`星印 ${detail.src} nw=${detail.nw}`)
    if (detail.name !== '未发现' || detail.text.includes(targetName) || detail.text.includes(targetId) || /NO\./.test(detail.text)) out.failures.push(`泄露真实信息 ${detail.text.slice(0, 120)}`)
    if (detail.canvases !== 0 || detail.toggles !== 0 || out.newGlb !== 0) out.failures.push(`出现实时 3D ${JSON.stringify({ ...detail, newGlb: out.newGlb })}`)
    if (out.detail.newReqs.length) out.failures.push(`请求真实资源 ${JSON.stringify(out.detail.newReqs)}`)
    await page.screenshot({ path: path.join(SHOTS, `${viewport.name}-detail-unowned.png`) })
    await page.locator('.collection-mask').click({ position: { x: 8, y: 8 } })
    await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000 })
  } catch (error) {
    out.failures.push(String(error && error.stack || error).slice(0, 300))
  } finally {
    await ctx.close()
  }
  return out
}

async function runFallback(browser, name, blockPatterns, { blockGLB = false } = {}) {
  const firstId = BATCH_IDS[0]
  const firstName = MAP.items[firstId].name
  const out = { name, blocked: blockPatterns.concat(blockGLB ? [firstId + '.glb'] : []), failures: [], consoleErrors: [], list: null, detail: null, liveFail: null }
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_CTX_STATS)
  await ctx.route((url) => {
    const target = url.href
    if (blockPatterns.some((part) => target.includes(part))) return true
    if (blockGLB && target.includes(`/models/${firstId}.glb`)) return true
    return false
  }, (route) => route.abort('failed'))
  const page = await ctx.newPage()
  const requests = []
  page.on('request', (req) => requests.push(req.url()))
  page.on('console', (msg) => { if (msg.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(msg.text())) out.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => out.consoleErrors.push(String(err)))
  try {
    await seedAndOpen(page, { owned: [firstId], fragments: 10, achievements: [] })
    await openSubject(page, true)
    const cell = page.locator('.collection-cell', { hasText: firstName }).first()
    await cell.scrollIntoViewIfNeeded()
    let list = null
    const start = Date.now()
    while (Date.now() - start < 6000) {
      list = await cell.evaluate((el) => {
        const img = el.querySelector('.collection-object-image img')
        return img ? { src: img.getAttribute('src') || '', nw: img.naturalWidth } : null
      })
      if (list && list.nw > 0) break
      await sleep(100)
    }
    out.list = list
    await cell.click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000 })
    await sleep(700)
    let detail = null
    const dstart = Date.now()
    while (Date.now() - dstart < 6000) {
      detail = await page.evaluate(() => {
        const img = document.querySelector('.collection-detail .collection-object-image img')
        return img ? { src: img.getAttribute('src') || '', nw: img.naturalWidth } : null
      })
      if (detail && detail.nw > 0) break
      await sleep(100)
    }
    out.detail = detail
    if (blockGLB) {
      const before = requests.filter((u) => /\.glb(\?|$)/.test(u)).length
      await page.locator('.collection-live-toggle').click()
      await page.waitForFunction(() => {
        const toggle = document.querySelector('.collection-live-toggle')
        return toggle && toggle.textContent.includes('实时 3D（实验）') && !document.querySelector('canvas')
      }, null, { timeout: 8000 })
      await sleep(300)
      out.liveFail = await page.evaluate(() => {
        const img = document.querySelector('.collection-detail .collection-object-image')
        const toggle = document.querySelector('.collection-live-toggle')
        return { canvases: document.querySelectorAll('canvas').length, toggle: toggle ? toggle.textContent.trim() : '', imgDisplay: img ? getComputedStyle(img).display : '', imgSrc: img ? (img.querySelector('img')?.getAttribute('src') || '') : '' }
      })
      out.liveFail.glbRequests = requests.filter((u) => /\.glb(\?|$)/.test(u)).length - before
    }
  } catch (error) {
    out.error = String(error && error.stack || error)
    out.failures.push(out.error.slice(0, 300))
  } finally {
    await ctx.close()
  }
  return out
}

const server = await startServer()
const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', args: LAUNCH_ARGS })
const results = []
const unowned = []
const fallbacks = []
try {
  for (const viewport of VIEWPORTS) {
    process.stdout.write(`[${PREFIX}] ${viewport.name} ... `)
    const r = await runViewport(browser, viewport)
    results.push(r)
    process.stdout.write(`${r.failures.length ? 'FAIL ' + r.failures.length : 'PASS'}\n`)
    for (const f of r.failures) process.stdout.write(`  - ${f}\n`)
    for (const e of r.consoleErrors.slice(0, 4)) process.stdout.write(`  console: ${e.slice(0, 200)}\n`)
    process.stdout.write(`[${PREFIX}] unowned ${viewport.name} ... `)
    const u = await runUnownedCheck(browser, viewport)
    unowned.push(u)
    process.stdout.write(`${u.failures.length ? 'FAIL ' + u.failures.length : 'PASS'}\n`)
    for (const f of u.failures) process.stdout.write(`  - ${f}\n`)
  }
  const firstId = BATCH_IDS[0]
  const fb1 = await runFallback(browser, `${BATCH} webp blocked → legacy 2D; glb blocked → static`, [
    `/static/collection-3d/v1.1/images/list-256/${firstId}.webp`,
    `/static/collection-3d/v1.1/images/detail-768/${firstId}.webp`
  ], { blockGLB: true })
  if (!fb1.list || !fb1.list.src.includes(`/static/collect/${firstId}.webp`) || fb1.list.nw <= 0) fb1.failures.push(`list fallback ${JSON.stringify(fb1.list)}`)
  if (!fb1.detail || !fb1.detail.src.includes(`/static/collect/${firstId}.webp`) || fb1.detail.nw <= 0) fb1.failures.push(`detail fallback ${JSON.stringify(fb1.detail)}`)
  if (!fb1.liveFail || fb1.liveFail.canvases !== 0 || fb1.liveFail.imgDisplay === 'none' || !fb1.liveFail.toggle.includes('实时 3D（实验）')) fb1.failures.push(`glb fail ${JSON.stringify(fb1.liveFail)}`)
  fallbacks.push(fb1)
  const fb2 = await runFallback(browser, `${BATCH} webp blocked → legacy blocked → placeholder`, [
    `/static/collection-3d/v1.1/images/list-256/${firstId}.webp`,
    `/static/collection-3d/v1.1/images/detail-768/${firstId}.webp`,
    `/static/collect/${firstId}.webp`
  ])
  if (!fb2.list || !fb2.list.src.includes('/static/collect/placeholder.webp') || fb2.list.nw <= 0) fb2.failures.push(`list placeholder ${JSON.stringify(fb2.list)}`)
  if (!fb2.detail || !fb2.detail.src.includes('/static/collect/placeholder.webp') || fb2.detail.nw <= 0) fb2.failures.push(`detail placeholder ${JSON.stringify(fb2.detail)}`)
  fallbacks.push(fb2)
  for (const fb of fallbacks) process.stdout.write(`[${PREFIX}] fallback ${fb.name} ... ${fb.failures.length ? 'FAIL ' + fb.failures.join('; ') : 'PASS'}\n`)
  fs.writeFileSync(path.join(__dirname, `${PREFIX}-results.json`), JSON.stringify({ generatedAt: new Date().toISOString(), batch: BATCH, viewports: results, unowned, fallbacks }, null, 2))
  const failed = results.some((r) => r.failures.length) || unowned.some((u) => u.failures.length) || fallbacks.some((f) => f.failures.length)
  process.exitCode = failed ? 1 : 0
} finally {
  await browser.close()
  server.kill()
}
