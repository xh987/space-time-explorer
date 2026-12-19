/**
 * B01 收藏接入浏览器断言（430×932 / 375×812）。
 * - 列表：五列图鉴；B01 已获得用 list-256；未获得通用星印且零 GLB/零真实详情请求；未映射旧件继续 2D
 * - 详情：B01 静态图 768；实验开关默认关；开启后单 canvas + 单 GLB 请求；关闭释放上下文
 * - 未获得：不请求 GLB / 真实 768 图，不露真实名称
 * - 弱网：B01 WebP 失败 → 原 2D → 占位；GLB 失败/弱网 → 保留静态图不白屏
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const SHOTS = path.join(__dirname, 'b01-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const PORT = 8896
const BASE = `http://127.0.0.1:${PORT}`
const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
const VIEWPORTS = [{ name: '430x932', width: 430, height: 932 }, { name: '375x812', width: 375, height: 812 }]
// 已拥有：9 件 B01（覆盖已映射 3D）+ his-007（未映射旧 2D）；保留 his-004 / his-006 未获得
const OWNED = ['his-001', 'his-002', 'his-003', 'his-005', 'his-007', 'his-009', 'his-011', 'his-014', 'his-018']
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

async function seedAndOpen(page, { owned = OWNED, fragments = 42, exclusive = {}, achievements = ['challenge_star_300'] } = {}) {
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

async function runViewport(browser, viewport) {
  const result = { viewport: viewport.name, checks: {}, failures: [], consoleErrors: [] }
  const fail = (key, detail) => result.failures.push(`${key}: ${detail}`)
  const tag = viewport.name
  const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_CTX_STATS)
  const page = await ctx.newPage()
  const requests = []
  const responses = []
  page.on('request', (req) => requests.push(req.url()))
  page.on('response', (res) => {
    const url = res.url()
    if (/collection-3d\/v1\.1\/.*\.glb(\?|$)/.test(url)) {
      responses.push({ url, status: res.status(), bytes: Number(res.headers()['content-length'] || 0), t: Date.now() })
    }
  })
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err)))
  const ctxStats = () => page.evaluate(() => ({ ...(window.__ctxStats || { created: 0, lost: 0 }) }))
  const canvasCount = () => page.evaluate(() => document.querySelectorAll('canvas').length)
  const glbUrls = () => requests.filter((url) => /collection-3d\/v1\.1\/.*\.glb(\?|$)/.test(url))
  const openDetailByName = async (name) => {
    const cell = page.locator('.collection-cell', { hasText: name }).first()
    await cell.scrollIntoViewIfNeeded()
    await cell.click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000 })
    await sleep(450)
  }
  try {
    await seedAndOpen(page, { exclusive: { 'his-004': 5 } })

    // ---- 厚卡保留：4 张、8 层、7/-22/0；his-005 / his-009 顶部厚卡走新 768 详情图 ----
    const cards = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.style.transform = 'rotateX(7deg) rotateY(-22deg)'
      document.body.appendChild(probe)
      const expected = getComputedStyle(probe).transform
      probe.remove()
      return [...document.querySelectorAll('.card-object')].map((card) => {
        const rotor = card.querySelector('.card-rotor')
        const img = card.querySelector('.collection-object-image img')
        return {
          title: (card.querySelector('.card-title')?.textContent || '').trim(),
          serial: (card.querySelector('.card-serial')?.textContent || '').trim(),
          sheets: card.querySelectorAll('.paper-sheet').length,
          fixed: card.getAttribute('data-fixed-view'),
          transformMatch: getComputedStyle(rotor).transform === expected,
          locked: card.classList.contains('is-locked'),
          src: img ? (img.getAttribute('src') || '') : '',
          nw: img ? img.naturalWidth : 0
        }
      })
    })
    result.checks.cards = cards
    const titles = ['竹简', '指南针', '挑战三百星', '未发现']
    if (cards.length !== 4) fail('cards', `数量 ${cards.length}`)
    cards.forEach((card, i) => {
      if (card.title !== titles[i]) fail('cards', `第 ${i} 张标题 ${card.title}`)
      if (card.sheets !== 8 || card.fixed !== '7/-22/0' || !card.transformMatch) fail('cards', `第 ${i} 张厚卡参数 ${JSON.stringify(card)}`)
      if (i === 2) {
        // 挑战三百星保持旧 achievement 512，不动
        if (!card.src.includes('assets/rendered/achievement.webp') || card.nw !== 512) fail('cards', `成就厚卡 ${card.src} nw=${card.nw}`)
      } else if (card.locked) {
        if (card.serial !== 'NO. ???' || !card.src.includes('assets/rendered/locked.webp') || card.nw !== 512) fail('cards', '未获得厚卡异常')
      } else {
        if (!card.src.includes('images/detail-768/') || card.nw !== 768) fail('cards', `第 ${i} 张详情图 ${card.src} nw=${card.nw}`)
      }
    })

    // ---- 列表：首屏 9 件 → 展开 20 件；五列；B01 256 列表图；未映射旧 2D；未获得通用星印 ----
    const firstSection = page.locator('.collection-section').first()
    await firstSection.scrollIntoViewIfNeeded()
    await sleep(250)
    const initialCount = await firstSection.locator('.collection-cell').count()
    result.checks.gridInitial = initialCount
    if (initialCount !== 9) fail('grid', `首屏初始数量 ${initialCount}`)
    const firstRowX = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.collection-section .collection-grid .collection-cell')].slice(0, 10)
      const rows = cells.map((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) } })
      return [...new Set(rows.filter((r) => r.y === rows[0].y).map((r) => r.x))].sort((a, b) => a - b)
    })
    result.checks.firstRowX = firstRowX
    if (firstRowX.length !== 5) fail('columns', `首行不是 5 列：${JSON.stringify(firstRowX)}`)
    await page.screenshot({ path: path.join(SHOTS, `${tag}-list.png`) })
    const moreBtn = firstSection.locator('.collection-more')
    if (await moreBtn.count()) {
      await moreBtn.click()
      await page.waitForFunction(() => document.querySelectorAll('.collection-section .collection-grid .collection-cell').length >= 20, null, { timeout: 5000 })
    }
    const allCount = await firstSection.locator('.collection-cell').count()
    result.checks.gridAll = allCount
    if (allCount !== 20) fail('grid', `展开后数量 ${allCount}`)
    await sleep(800)
    const cellsInfo = await page.evaluate(() => [...document.querySelectorAll('.collection-section .collection-cell')].map((cell) => {
      const img = cell.querySelector('.collection-object-image img')
      return {
        name: (cell.querySelector('.collection-name')?.textContent || '').trim(),
        src: img ? (img.getAttribute('src') || '') : '',
        nw: img ? img.naturalWidth : 0,
        locked: cell.classList.contains('is-locked'),
        lockBadge: Boolean(cell.querySelector('.collection-lock')),
        frag: (cell.querySelector('.collection-frag')?.textContent || '').trim()
      }
    }))
    result.checks.listSample = cellsInfo.filter((c) => ['燧石火种', '竹简', '指南针', '未发现'].includes(c.name)).slice(0, 8)
    const byName = (name) => cellsInfo.find((c) => c.name === name)
    const stone = byName('燧石火种')
    const bamboo = byName('竹简')
    const legacy = byName('his-007') || byName('旧石器时代') || null
    if (!stone || !stone.src.includes('/images/list-256/his-001.webp') || stone.nw !== 256) fail('list', `燧石火种 ${JSON.stringify(stone)}`)
    if (!bamboo || !bamboo.src.includes('/images/list-256/his-005.webp') || bamboo.nw !== 256) fail('list', `竹简 ${JSON.stringify(bamboo)}`)
    const lockedCells = cellsInfo.filter((c) => c.locked)
    result.checks.lockedListCount = lockedCells.length
    if (lockedCells.length < 2) fail('list', `未获得数量 ${lockedCells.length}`)
    for (const cell of lockedCells) {
      if (cell.name !== '未发现') fail('list', `未获得泄露名称 ${cell.name}`)
      if (!cell.src.includes('/assets/list/locked.webp') || cell.nw !== 286) fail('list', `未获得未用通用星印 ${cell.src}`)
      if (!cell.lockBadge || !cell.frag) fail('list', '未获得锁定角标/残片缺失')
      if (/his-00[46]|半两钱|兵马俑/.test(cell.src + cell.name)) fail('list', '未获得泄露真实资源')
    }
    // his-007 未映射旧件（2D）仍显示原图
    const legacyCell = cellsInfo.find((c) => c.src.includes('/static/collect/his-007.webp'))
    result.checks.legacy2d = legacyCell || null
    // 列表层零实时 3D
    const listStats = {
      canvases: await canvasCount(),
      ctx: await ctxStats(),
      glbRequests: glbUrls().length,
      liveSlots: await page.locator('.collection-live-slot').count(),
      liveCanvases: await page.locator('.collection-live-slot canvas').count()
    }
    result.checks.listStats = listStats
    if (listStats.canvases !== 0 || listStats.ctx.created !== 0 || listStats.glbRequests !== 0 || listStats.liveSlots !== 0) {
      fail('list', `列表层创建了实时 3D：${JSON.stringify(listStats)}`)
    }

    // ---- 已获得详情：静态 768 大图 + 实验开关默认关 + 开启单 canvas + 关闭释放 ----
    await openDetailByName('竹简')
    const detailStatic = await page.evaluate(() => {
      const img = document.querySelector('.collection-detail .collection-object-image img')
      const stage = document.querySelector('.collection-detail-img')
      const thumb = document.querySelector('.collection-cell .collection-object-image img')
      const toggle = document.querySelector('.collection-live-toggle')
      const slot = document.querySelector('.collection-live-slot')
      return {
        src: img ? (img.getAttribute('src') || '') : '',
        nw: img ? img.naturalWidth : 0,
        stageW: Math.round(stage.getBoundingClientRect().width),
        thumbW: thumb ? Math.round(thumb.getBoundingClientRect().width) : 0,
        toggle: toggle ? toggle.textContent.trim() : '',
        toggleCount: document.querySelectorAll('.collection-live-toggle').length,
        canvases: document.querySelectorAll('canvas').length,
        liveSlotClass: slot ? slot.className : '',
        name: (document.querySelector('.collection-detail-name')?.textContent || '').trim()
      }
    })
    result.checks.detailStatic = detailStatic
    if (!detailStatic.src.includes('/images/detail-768/his-005.webp') || detailStatic.nw !== 768) fail('detail', `竹简静态图 ${detailStatic.src} nw=${detailStatic.nw}`)
    if (detailStatic.stageW < detailStatic.thumbW * 3) fail('detail', `详情图未明显大于列表 ${detailStatic.stageW}/${detailStatic.thumbW}`)
    if (detailStatic.toggle !== '实时 3D（实验）' || detailStatic.canvases !== 0) fail('detail', `默认状态异常 ${JSON.stringify(detailStatic)}`)
    if (detailStatic.name !== '竹简') fail('detail', `名称 ${detailStatic.name}`)
    if (glbUrls().some((url) => url.includes('/models/his-005.glb'))) fail('detail', '默认关闭时已请求 GLB')
    await page.screenshot({ path: path.join(SHOTS, `${tag}-detail-owned.png`) })

    const glbBefore = glbUrls().length
    const ctxBefore = await ctxStats()
    const liveStart = Date.now()
    await page.locator('.collection-live-toggle').click()
    let liveReady = false
    try {
      await page.waitForFunction(() => {
        const slot = document.querySelector('.collection-live-slot')
        const canvas = slot && slot.querySelector('canvas')
        return Boolean(slot && slot.classList.contains('is-ready') && canvas && canvas.width > 0 && canvas.height > 0)
      }, null, { timeout: 10000 })
      liveReady = true
    } catch (error) { /* 下方记录失败 */ }
    await sleep(350)
    const liveMs = Date.now() - liveStart
    const live = await page.evaluate(() => {
      const slot = document.querySelector('.collection-live-slot')
      const canvas = slot ? slot.querySelector('canvas') : null
      const img = document.querySelector('.collection-detail .collection-object-image')
      return {
        liveReady: Boolean(slot && slot.classList.contains('is-ready')),
        canvases: document.querySelectorAll('canvas').length,
        modalCanvases: document.querySelectorAll('.collection-detail canvas').length,
        canvas: canvas ? { w: canvas.width, h: canvas.height } : null,
        staticDisplay: img ? getComputedStyle(img).display : '',
        toggle: (document.querySelector('.collection-live-toggle')?.textContent || '').trim()
      }
    })
    const liveResp = responses.filter((r) => r.url.includes('/models/his-005.glb'))
    const ctxAfterOpen = await ctxStats()
    result.checks.live = {
      ready: liveReady,
      readyMs: liveMs,
      ...live,
      ctxBefore,
      ctxAfterOpen,
      glbResponses: liveResp,
      newGlbRequests: glbUrls().length - glbBefore,
      glbUrls: glbUrls().slice(glbBefore)
    }
    if (!liveReady || !live.liveReady) fail('live', `Bob 实时 3D 未就绪 ${JSON.stringify(live)}`)
    if (live.canvases !== 1 || live.modalCanvases !== 1) fail('live', `canvas 数量 ${live.canvases}/${live.modalCanvases}`)
    if (live.toggle !== '关闭实时 3D') fail('live', `开关文案 ${live.toggle}`)
    if (live.staticDisplay !== 'none') fail('live', `实时成功后静态图未隐藏 display=${live.staticDisplay}`)
    if (result.checks.live.newGlbRequests !== 1 || !glbUrls().at(-1).includes('/models/his-005.glb')) fail('live', `GLB 请求 ${JSON.stringify(result.checks.live.glbUrls)}`)
    if (ctxAfterOpen.created - ctxBefore.created !== 1) fail('live', `WebGL 上下文新增 ${ctxAfterOpen.created - ctxBefore.created}`)
    await page.screenshot({ path: path.join(SHOTS, `${tag}-detail-live.png`) })

    // 关闭开关：释放 canvas/上下文，回到静态图
    await page.locator('.collection-live-toggle').click()
    await page.waitForFunction(() => !document.querySelector('canvas'), null, { timeout: 5000 })
    await sleep(250)
    const afterOff = await page.evaluate(() => {
      const img = document.querySelector('.collection-detail .collection-object-image')
      return {
        canvases: document.querySelectorAll('canvas').length,
        staticDisplay: img ? getComputedStyle(img).display : '',
        toggle: (document.querySelector('.collection-live-toggle')?.textContent || '').trim()
      }
    })
    const ctxOff = await ctxStats()
    result.checks.liveOff = { ...afterOff, ctx: ctxOff }
    if (afterOff.canvases !== 0 || afterOff.toggle !== '实时 3D（实验）' || afterOff.staticDisplay === 'none') fail('liveOff', JSON.stringify(afterOff))
    if (ctxOff.lost - ctxBefore.lost !== 1) fail('liveOff', `上下文未释放 lost=${ctxOff.lost}`)
    // 关闭弹层
    await page.locator('.collection-detail-btn', { hasText: '知道了' }).click()
    await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000 })
    await sleep(250)
    const closed = { canvases: await canvasCount(), liveSlots: await page.locator('.collection-live-slot').count(), ctx: await ctxStats() }
    result.checks.detailClosed = closed
    if (closed.canvases !== 0 || closed.liveSlots !== 0) fail('closed', JSON.stringify(closed))

    // ---- 未获得详情：通用星印、无真实名称/编号/GLB/768 图、兑换按钮保留 ----
    const glbBeforeLocked = glbUrls().length
    const reqBeforeLocked = requests.length
    // 未拥有：列表统一显示“未发现”，按首科顺序第 4 格 = his-004（未获得）
    const lockedCell = page.locator('.collection-section .collection-grid .collection-cell.is-locked').first()
    await lockedCell.scrollIntoViewIfNeeded()
    await lockedCell.click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000 })
    await sleep(450)
    const locked = await page.evaluate(() => {
      const img = document.querySelector('.collection-detail .collection-object-image img')
      const detail = document.querySelector('.collection-detail')
      const buttons = [...document.querySelectorAll('.collection-detail-btn')].map((el) => el.textContent.trim())
      return {
        src: img ? (img.getAttribute('src') || '') : '',
        nw: img ? img.naturalWidth : 0,
        canvases: document.querySelectorAll('canvas').length,
        toggles: document.querySelectorAll('.collection-live-toggle').length,
        name: (document.querySelector('.collection-detail-name')?.textContent || '').trim(),
        intro: (document.querySelector('.collection-detail-intro')?.textContent || '').trim(),
        buttons,
        text: detail ? detail.textContent.replace(/\s+/g, ' ').trim() : ''
      }
    })
    const newReqs = requests.slice(reqBeforeLocked)
    result.checks.lockedDetail = {
      ...locked,
      newGlb: glbUrls().length - glbBeforeLocked,
      leakedRequests: newReqs.filter((url) => /his-004|half|images\/detail-768\/his-004|images\/list-256\/his-004/.test(url))
    }
    if (!locked.src.includes('/assets/rendered/locked.webp') || locked.nw !== 512) fail('locked', `详情未用通用星印 ${locked.src} nw=${locked.nw}`)
    if (locked.name !== '未发现') fail('locked', `泄露名称 ${locked.name}`)
    if (/半两钱|his-004|NO\./i.test(locked.text)) fail('locked', `详情泄露真实信息：${locked.text.slice(0, 120)}`)
    if (locked.canvases !== 0 || locked.toggles !== 0) fail('locked', `未获得出现实时开关/canvas ${JSON.stringify(locked)}`)
    if (result.checks.lockedDetail.newGlb !== 0) fail('locked', `请求了 GLB ${result.checks.lockedDetail.newGlb}`)
    if (result.checks.lockedDetail.leakedRequests.length) fail('locked', `请求了真实资源 ${JSON.stringify(result.checks.lockedDetail.leakedRequests)}`)
    if (locked.buttons.length !== 3) fail('locked', `兑换按钮数量 ${locked.buttons.length}`)
    await page.screenshot({ path: path.join(SHOTS, `${tag}-detail-unowned.png`) })
    // 点击遮罩关闭
    await page.locator('.collection-mask').click({ position: { x: 8, y: 8 } })
    await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000 })

    // ---- 老存档结构不变 ----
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
    if (JSON.stringify([...saved.owned].sort()) !== JSON.stringify([...OWNED].sort())) fail('saved', `owned 变化 ${JSON.stringify(saved.owned)}`)
    if (saved.fragments !== 42) fail('saved', `fragments 变化 ${saved.fragments}`)
    if (saved.achievements.includes('challenge_star_300') !== true) fail('saved', 'achievements 变化')
    if (saved.owned.includes('challenge_star_300')) fail('saved', 'challenge_star_300 不应写入 owned')
  } catch (error) {
    result.error = String(error && error.stack || error)
    fail('exception', result.error.slice(0, 400))
  } finally {
    await ctx.close()
  }
  return result
}

async function runFallback(browser, name, blockPatterns, seedOwned = ['his-005'], { blockGLB = false } = {}) {
  const out = { name, blocked: blockPatterns.concat(blockGLB ? ['his-005.glb'] : []), failures: [], consoleErrors: [], list: null, detail: null, liveFail: null }
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_CTX_STATS)
  await ctx.route((url) => {
    const target = url.href
    if (blockPatterns.some((part) => target.includes(part))) return true
    if (blockGLB && /\/models\/his-005\.glb(\?|$)/.test(target)) return true
    return false
  }, (route) => route.abort('failed'))
  const page = await ctx.newPage()
  const requests = []
  page.on('request', (req) => requests.push(req.url()))
  page.on('console', (msg) => { if (msg.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(msg.text())) out.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => out.consoleErrors.push(String(err)))
  try {
    await seedAndOpen(page, { owned: seedOwned, fragments: 10, achievements: [] })
    const firstSection = page.locator('.collection-section').first()
    await firstSection.scrollIntoViewIfNeeded()
    const cell = page.locator('.collection-cell', { hasText: '竹简' }).first()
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
      // 弱网/GLB 失败：点击实验开关后保持静态图，无残留 canvas，不白屏
      const beforeGlb = requests.filter((u) => /\.glb(\?|$)/.test(u)).length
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
      out.liveFail.glbRequests = requests.filter((u) => /\.glb(\?|$)/.test(u)).length - beforeGlb
      out.liveFail.glsl = out.liveFail.glbRequests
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
try {
  for (const viewport of VIEWPORTS) {
    process.stdout.write(`[b01] ${viewport.name} ... `)
    const r = await runViewport(browser, viewport)
    results.push(r)
    process.stdout.write(`${r.failures.length ? 'FAIL ' + r.failures.length : 'PASS'}\n`)
    for (const f of r.failures) process.stdout.write(`  - ${f}\n`)
    for (const e of r.consoleErrors.slice(0, 5)) process.stdout.write(`  console: ${e.slice(0, 200)}\n`)
  }
  const fallbacks = []
  // 1) B01 WebP 失败 → 原 2D；同时 GLB 失败 → 保留静态图
  const fb1 = await runFallback(browser, 'b01 webp blocked → legacy 2D; glb blocked → static', [
    '/static/collection-3d/v1.1/images/list-256/his-005.webp',
    '/static/collection-3d/v1.1/images/detail-768/his-005.webp'
  ], ['his-005'], { blockGLB: true })
  if (!fb1.list || !fb1.list.src.includes('/static/collect/his-005.webp') || fb1.list.nw <= 0) fb1.failures.push(`list fallback ${JSON.stringify(fb1.list)}`)
  if (!fb1.detail || !fb1.detail.src.includes('/static/collect/his-005.webp') || fb1.detail.nw <= 0) fb1.failures.push(`detail fallback ${JSON.stringify(fb1.detail)}`)
  if (!fb1.liveFail || fb1.liveFail.canvases !== 0 || fb1.liveFail.imgDisplay === 'none' || !fb1.liveFail.toggle.includes('实时 3D（实验）')) fb1.failures.push(`glb fail fallback ${JSON.stringify(fb1.liveFail)}`)
  fallbacks.push(fb1)
  // 2) B01 WebP + 原 2D 都失败 → 占位
  const fb2 = await runFallback(browser, 'b01 webp blocked → legacy blocked → placeholder', [
    '/static/collection-3d/v1.1/images/list-256/his-005.webp',
    '/static/collection-3d/v1.1/images/detail-768/his-005.webp',
    '/static/collect/his-005.webp'
  ], ['his-005'])
  if (!fb2.list || !fb2.list.src.includes('/static/collect/placeholder.webp') || fb2.list.nw <= 0) fb2.failures.push(`list placeholder ${JSON.stringify(fb2.list)}`)
  if (!fb2.detail || !fb2.detail.src.includes('/static/collect/placeholder.webp') || fb2.detail.nw <= 0) fb2.failures.push(`detail placeholder ${JSON.stringify(fb2.detail)}`)
  fallbacks.push(fb2)
  for (const fb of fallbacks) process.stdout.write(`[b01] fallback ${fb.name} ... ${fb.failures.length ? 'FAIL ' + fb.failures.join('; ') : 'PASS'}\n`)
  const payload = {
    generatedAt: new Date().toISOString(),
    viewports: results,
    fallbacks
  }
  fs.writeFileSync(path.join(__dirname, 'b01-results.json'), JSON.stringify(payload, null, 2))
  const failed = results.some((r) => r.failures.length) || fallbacks.some((f) => f.failures.length)
  process.exitCode = failed ? 1 : 0
} finally {
  await browser.close()
  server.kill()
}
