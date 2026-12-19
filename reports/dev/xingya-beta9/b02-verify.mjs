/**
 * B02 收藏接入浏览器断言（430×932 / 375×812）。
 * - 历史 20 件列表：五列、全部 256 静态图、列表零 canvas/WebGL/GLB；B01 10 件不回归
 * - 详情 3 件截图（his-007 / his-012 / his-016）：768 静态图；实验开关默认关；开启单 canvas、关闭释放
 * - 未获得：通用星印、不露名称/编号、不请求真实列表/详情图或 GLB
 * - 弱网：B02 WebP 失败 → 原 2D → 占位；GLB 失败保留静态图
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const SHOTS = path.join(__dirname, 'b02-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const PORT = 8899
const BASE = `http://127.0.0.1:${PORT}`
const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
const VIEWPORTS = [{ name: '430x932', width: 430, height: 932 }, { name: '375x812', width: 375, height: 812 }]
const ALL_HIS = Array.from({ length: 20 }, (_, i) => `his-${String(i + 1).padStart(3, '0')}`)
const NAMES = {
  'his-007': '丝绸卷', 'his-012': '将军俑', 'his-016': '五四传单'
}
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

async function seedAndOpen(page, { owned = ALL_HIS, fragments = 42, exclusive = {}, achievements = ['challenge_star_300'] } = {}) {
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

async function expandHistory20(page, expand = true) {
  const section = page.locator('.collection-section').first()
  await section.scrollIntoViewIfNeeded()
  if (expand) {
    const more = section.locator('.collection-more')
    if (await more.count()) {
      await more.click()
      await page.waitForFunction(() => document.querySelectorAll('.collection-section .collection-grid .collection-cell').length >= 20, null, { timeout: 5000 })
    }
  }
  await sleep(900)
}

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
    await seedAndOpen(page, { exclusive: { 'geo-001': 5 } })

    // 顶部厚卡仍保留：竹简/指南针 768，成就/通用星印 512
    const cards = await page.evaluate(() => [...document.querySelectorAll('.card-object')].map((card) => {
      const img = card.querySelector('.collection-object-image img')
      return {
        title: (card.querySelector('.card-title')?.textContent || '').trim(),
        src: img ? (img.getAttribute('src') || '') : '',
        nw: img ? img.naturalWidth : 0,
        sheets: card.querySelectorAll('.paper-sheet').length,
        fixed: card.getAttribute('data-fixed-view'),
        locked: card.classList.contains('is-locked')
      }
    }))
    result.checks.cards = cards
    if (cards.length !== 4 || cards.some((c) => c.sheets !== 8 || c.fixed !== '7/-22/0')) fail('cards', `厚卡回归 ${JSON.stringify(cards)}`)
    cards.forEach((card, i) => {
      if (i <= 1 && (!card.src.includes('/images/detail-768/his-') || card.nw !== 768)) fail('cards', `B01 厚卡 ${card.title} ${card.src} nw=${card.nw}`)
      if (i === 2 && (!card.src.includes('achievement.webp') || card.nw !== 512)) fail('cards', `成就卡 ${card.src} nw=${card.nw}`)
      if (i === 3 && (!card.src.includes('locked.webp') || card.nw !== 512)) fail('cards', `星印卡 ${card.src} nw=${card.nw}`)
    })

    // ---- 历史 20 件列表：全 20 件 256 静态图、五列、零实时 3D ----
    await expandHistory20(page)
    const cells = await page.evaluate(() => [...document.querySelectorAll('.collection-section .collection-cell')].map((cell) => {
      const img = cell.querySelector('.collection-object-image img')
      return {
        id: (cell.textContent || '').trim(),
        name: (cell.querySelector('.collection-name')?.textContent || '').trim(),
        src: img ? (img.getAttribute('src') || '') : '',
        nw: img ? img.naturalWidth : 0,
        locked: cell.classList.contains('is-locked')
      }
    }))
    result.checks.history20 = {
      count: cells.length,
      firstRows: cells.slice(0, 5).map((c) => c.name),
      two056: cells.filter((c) => c.nw === 256 && /\/images\/list-256\/his-\d{3}\.webp/.test(c.src)).length,
      locked: cells.filter((c) => c.locked).length,
      sample: cells.filter((c) => ['丝绸卷', '五四传单', '东方红一号模型'].includes(c.name))
    }
    if (cells.length !== 20) fail('history20', `数量 ${cells.length}`)
    const ok256 = cells.filter((c) => !c.locked && c.nw === 256 && /\/images\/list-256\/his-\d{3}\.webp/.test(c.src))
    if (ok256.length !== 20) fail('history20', `256 静态图数量 ${ok256.length}，样本 ${JSON.stringify(cells.slice(0, 4))}`)
    if (cells.some((c) => c.locked)) fail('history20', '全部已拥有时不应有锁定格')
    const firstRowX = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.collection-section .collection-grid .collection-cell')]
      const rows = cells.map((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) } })
      return [...new Set(rows.filter((r) => r.y === rows[0].y).map((r) => r.x))].sort((a, b) => a - b)
    })
    result.checks.firstRowX = firstRowX
    if (firstRowX.length !== 5) fail('columns', `首行不是 5 列 ${JSON.stringify(firstRowX)}`)
    const listStats = {
      canvases: await page.evaluate(() => document.querySelectorAll('canvas').length),
      ctx: await ctxStats(),
      glbRequests: glbUrls().length,
      liveSlots: await page.locator('.collection-live-slot').count()
    }
    result.checks.listStats = listStats
    if (listStats.canvases !== 0 || listStats.ctx.created !== 0 || listStats.glbRequests !== 0 || listStats.liveSlots !== 0) {
      fail('list', `列表层创建实时 3D ${JSON.stringify(listStats)}`)
    }
    // 历史 20 件整段截图（元素截图，完整包含 20 格）
    await page.locator('.collection-section').first().screenshot({ path: path.join(SHOTS, `${tag}-history20-list.png`) })

    // ---- 详情 3 件：his-007（+实时）/ his-012 / his-016 薄片 ----
    for (const id of ['his-007', 'his-012', 'his-016']) {
      const name = NAMES[id]
      const glbBefore = glbUrls().length
      await openDetailByName(name)
      const info = await page.evaluate(() => {
        const img = document.querySelector('.collection-detail .collection-object-image img')
        const stage = document.querySelector('.collection-detail-img')
        const toggle = document.querySelector('.collection-live-toggle')
        return {
          src: img ? (img.getAttribute('src') || '') : '',
          nw: img ? img.naturalWidth : 0,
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
      if (id === 'his-007') {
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
        await sleep(300)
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
        result.checks.live007 = { ...live, ready, readyMs: Date.now() - t0, newGlb: glbUrls().length - glbBefore, glbUrls: glbUrls().slice(glbBefore), ctxBefore, ctxOpen }
        if (!ready || !live.ready) fail('live007', `未就绪 ${JSON.stringify(live)}`)
        if (live.canvases !== 1 || live.modalCanvases !== 1) fail('live007', `canvas 数量 ${live.canvases}/${live.modalCanvases}`)
        if (live.staticDisplay !== 'none' || live.toggle !== '关闭实时 3D') fail('live007', `静态图/开关 ${JSON.stringify(live)}`)
        if (result.checks.live007.newGlb !== 1 || !result.checks.live007.glbUrls[0].endsWith('/models/his-007.glb')) fail('live007', `GLB 请求 ${JSON.stringify(result.checks.live007.glbUrls)}`)
        if (ctxOpen.created - ctxBefore.created !== 1) fail('live007', `上下文新增 ${ctxOpen.created - ctxBefore.created}`)
        await page.screenshot({ path: path.join(SHOTS, `${tag}-detail-his-007-live.png`) })
        await page.locator('.collection-live-toggle').click()
        await page.waitForFunction(() => !document.querySelector('canvas'), null, { timeout: 5000 })
        await sleep(250)
        const off = await page.evaluate(() => {
          const img = document.querySelector('.collection-detail .collection-object-image')
          return { canvases: document.querySelectorAll('canvas').length, staticDisplay: img ? getComputedStyle(img).display : '', toggle: (document.querySelector('.collection-live-toggle')?.textContent || '').trim() }
        })
        const ctxOff = await ctxStats()
        result.checks.liveOff007 = { ...off, ctx: ctxOff }
        if (off.canvases !== 0 || off.staticDisplay === 'none' || !off.toggle.includes('实时 3D（实验）')) fail('liveOff007', JSON.stringify(off))
        if (ctxOff.lost - ctxBefore.lost !== 1) fail('liveOff007', `未释放 ${JSON.stringify(ctxOff)}`)
      }
      await closeOwnedDetail()
      const closed = { canvases: await page.evaluate(() => document.querySelectorAll('canvas').length), liveSlots: await page.locator('.collection-live-slot').count() }
      if (closed.canvases !== 0 || closed.liveSlots !== 0) fail(id, `关闭残留 ${JSON.stringify(closed)}`)
    }
    const ctxMainEnd = await ctxStats()
    // 主流程仅 his-007 打开实时：created 1 / lost 1
    result.checks.mainEnd = { canvases: await page.evaluate(() => document.querySelectorAll('canvas').length), ctx: ctxMainEnd, glbUrls: glbUrls() }
    if (ctxMainEnd.created !== 1 || ctxMainEnd.lost !== 1) fail('mainEnd', `上下文计数 ${JSON.stringify(ctxMainEnd)}`)

    // 老存档结构不变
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
    if (JSON.stringify([...saved.owned].sort()) !== JSON.stringify([...ALL_HIS].sort())) fail('saved', `owned 变化`)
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
    // 仅拥有 his-007；其余 19 件（含 B02 his-016）未获得
    await seedAndOpen(page, { owned: ['his-007'], fragments: 10, achievements: [] })
    await expandHistory20(page)
    const cells = await page.evaluate(() => [...document.querySelectorAll('.collection-section .collection-cell')].map((cell) => {
      const img = cell.querySelector('.collection-object-image img')
      return {
        name: (cell.querySelector('.collection-name')?.textContent || '').trim(),
        src: img ? (img.getAttribute('src') || '') : '',
        nw: img ? img.naturalWidth : 0,
        locked: cell.classList.contains('is-locked'),
        badge: Boolean(cell.querySelector('.collection-lock')),
        frag: (cell.querySelector('.collection-frag')?.textContent || '').trim()
      }
    }))
    const ownedCells = cells.filter((c) => !c.locked)
    const lockedCells = cells.filter((c) => c.locked)
    out.owned = ownedCells
    out.lockedCount = lockedCells.length
    out.lockedSample = lockedCells.slice(0, 3)
    if (cells.length !== 20) out.failures.push(`数量 ${cells.length}`)
    if (ownedCells.length !== 1 || !ownedCells[0].src.includes('/images/list-256/his-007.webp') || ownedCells[0].nw !== 256) out.failures.push(`已拥有 ${JSON.stringify(ownedCells)}`)
    if (lockedCells.length !== 19) out.failures.push(`未获得数量 ${lockedCells.length}`)
    for (const cell of lockedCells) {
      if (cell.name !== '未发现' || !cell.src.includes('/assets/list/locked.webp') || cell.nw !== 286 || !cell.badge || !cell.frag) {
        out.failures.push(`未获得格异常 ${JSON.stringify(cell)}`)
        break
      }
    }
    const listLeaks = out.requests.filter((url) => /\/images\/(list-256|detail-768)\/his-(008|010|012|013|015|016|017|019|020)\.webp/.test(url))
    out.listLeaks = listLeaks
    if (listLeaks.length) out.failures.push(`未获得列表请求真实图 ${JSON.stringify(listLeaks)}`)
    // 点击第 16 格 = his-016（未获得）；不显示真实名称/编号，不请求 768/GLB
    const reqStart = out.requests.length
    const target = page.locator('.collection-section .collection-grid .collection-cell').nth(15)
    await target.scrollIntoViewIfNeeded()
    await target.click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000 })
    await sleep(500)
    const detail = await page.evaluate(() => {
      const img = document.querySelector('.collection-detail .collection-object-image img')
      const el = document.querySelector('.collection-detail')
      return {
        src: img ? (img.getAttribute('src') || '') : '',
        nw: img ? img.naturalWidth : 0,
        name: (document.querySelector('.collection-detail-name')?.textContent || '').trim(),
        canvases: document.querySelectorAll('canvas').length,
        toggles: document.querySelectorAll('.collection-live-toggle').length,
        text: el ? el.textContent.replace(/\s+/g, ' ').trim() : ''
      }
    })
    const newReqs = out.requests.slice(reqStart)
    out.detail = { ...detail, newReqs: newReqs.filter((u) => /his-016|五四传单/.test(u)) }
    out.newGlb = newReqs.filter((u) => /\.glb(\?|$)/.test(u)).length
    if (!detail.src.includes('/assets/rendered/locked.webp') || detail.nw !== 512) out.failures.push(`星印 ${detail.src} nw=${detail.nw}`)
    if (detail.name !== '未发现' || /五四传单|his-016|NO\./i.test(detail.text)) out.failures.push(`泄露真实信息 ${detail.text.slice(0, 100)}`)
    if (detail.canvases !== 0 || detail.toggles !== 0 || out.newGlb !== 0) out.failures.push(`出现实时 3D ${JSON.stringify({ ...detail, newGlb: out.newGlb })}`)
    if (out.detail.newReqs.length) out.failures.push(`请求真实资源 ${JSON.stringify(out.detail.newReqs)}`)
    // 未获得详情截图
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
  const out = { name, blocked: blockPatterns.concat(blockGLB ? ['his-007.glb'] : []), failures: [], consoleErrors: [], list: null, detail: null, liveFail: null }
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_CTX_STATS)
  await ctx.route((url) => {
    const target = url.href
    if (blockPatterns.some((part) => target.includes(part))) return true
    if (blockGLB && /\/models\/his-007\.glb(\?|$)/.test(target)) return true
    return false
  }, (route) => route.abort('failed'))
  const page = await ctx.newPage()
  const requests = []
  page.on('request', (req) => requests.push(req.url()))
  page.on('console', (msg) => { if (msg.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(msg.text())) out.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => out.consoleErrors.push(String(err)))
  try {
    await seedAndOpen(page, { owned: ['his-007'], fragments: 10, achievements: [] })
    const section = page.locator('.collection-section').first()
    await section.scrollIntoViewIfNeeded()
    const cell = page.locator('.collection-cell', { hasText: '丝绸卷' }).first()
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
        return {
          canvases: document.querySelectorAll('canvas').length,
          toggle: toggle ? toggle.textContent.trim() : '',
          imgDisplay: img ? getComputedStyle(img).display : '',
          imgSrc: img ? (img.querySelector('img')?.getAttribute('src') || '') : ''
        }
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
    process.stdout.write(`[b02] ${viewport.name} ... `)
    const r = await runViewport(browser, viewport)
    results.push(r)
    process.stdout.write(`${r.failures.length ? 'FAIL ' + r.failures.length : 'PASS'}\n`)
    for (const f of r.failures) process.stdout.write(`  - ${f}\n`)
    for (const e of r.consoleErrors.slice(0, 4)) process.stdout.write(`  console: ${e.slice(0, 200)}\n`)
    process.stdout.write(`[b02] unowned ${viewport.name} ... `)
    const u = await runUnownedCheck(browser, viewport)
    unowned.push(u)
    process.stdout.write(`${u.failures.length ? 'FAIL ' + u.failures.length : 'PASS'}\n`)
    for (const f of u.failures) process.stdout.write(`  - ${f}\n`)
  }
  const fb1 = await runFallback(browser, 'B02 webp blocked → legacy 2D; glb blocked → static', [
    '/static/collection-3d/v1.1/images/list-256/his-007.webp',
    '/static/collection-3d/v1.1/images/detail-768/his-007.webp'
  ], { blockGLB: true })
  if (!fb1.list || !fb1.list.src.includes('/static/collect/his-007.webp') || fb1.list.nw <= 0) fb1.failures.push(`list fallback ${JSON.stringify(fb1.list)}`)
  if (!fb1.detail || !fb1.detail.src.includes('/static/collect/his-007.webp') || fb1.detail.nw <= 0) fb1.failures.push(`detail fallback ${JSON.stringify(fb1.detail)}`)
  if (!fb1.liveFail || fb1.liveFail.canvases !== 0 || fb1.liveFail.imgDisplay === 'none' || !fb1.liveFail.toggle.includes('实时 3D（实验）')) fb1.failures.push(`glb fail ${JSON.stringify(fb1.liveFail)}`)
  fallbacks.push(fb1)
  const fb2 = await runFallback(browser, 'B02 webp blocked → legacy blocked → placeholder', [
    '/static/collection-3d/v1.1/images/list-256/his-007.webp',
    '/static/collection-3d/v1.1/images/detail-768/his-007.webp',
    '/static/collect/his-007.webp'
  ])
  if (!fb2.list || !fb2.list.src.includes('/static/collect/placeholder.webp') || fb2.list.nw <= 0) fb2.failures.push(`list placeholder ${JSON.stringify(fb2.list)}`)
  if (!fb2.detail || !fb2.detail.src.includes('/static/collect/placeholder.webp') || fb2.detail.nw <= 0) fb2.failures.push(`detail placeholder ${JSON.stringify(fb2.detail)}`)
  fallbacks.push(fb2)
  for (const fb of fallbacks) process.stdout.write(`[b02] fallback ${fb.name} ... ${fb.failures.length ? 'FAIL ' + fb.failures.join('; ') : 'PASS'}\n`)
  fs.writeFileSync(path.join(__dirname, 'b02-results.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    viewports: results,
    unowned,
    fallbacks
  }, null, 2))
  const failed = results.some((r) => r.failures.length) || unowned.some((u) => u.failures.length) || fallbacks.some((f) => f.failures.length)
  process.exitCode = failed ? 1 : 0
} finally {
  await browser.close()
  server.kill()
}
