/**
 * beta.9 收藏页形式 B 浏览器断言（430×932 / 375×812）。
 * - 顶部四张厚卡保留（角度/8 层/8px 总厚参数）
 * - 下面五列图鉴：静态 3D 列表图（286）+ 其余 2D；未获得通用星印且零 GLB/无泄露
 * - 详情大静态图 + 单 canvas 实验实时 3D（默认关，关闭释放上下文）
 * - 缺字段/加载失败逐级回退 WebP -> PNG -> 原 2D -> 占位
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const SHOTS = path.join(__dirname, 'collection-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const PORT = 8894
const BASE = `http://127.0.0.1:${PORT}`
const CHROME = '/opt/google/chrome/chrome'
const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
const VIEWPORTS = [{ name: '430x932', width: 430, height: 932 }, { name: '375x812', width: 375, height: 812 }]
const OWNED = ['his-005', 'his-009', 'his-001']
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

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
    child.stdout.on('data', (c) => {
      out += c.toString()
      if (out.includes('[serve-site]')) { clearTimeout(timer); resolve(child) }
    })
  })
}

async function seedAndOpen(page, { owned = OWNED, fragments = 42, exclusive = {}, achievements = ['challenge_star_300'] } = {}) {
  // 直接打开收藏页（不经过伙伴 3D 页），保证列表层 WebGL/canvas 统计从 0 开始
  await page.goto(`${BASE}/#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-page') && document.querySelector('#app').__vue_app__), null, { timeout: 30000 })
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
  await sleep(600)
}

async function imageInfos(page) {
  return page.evaluate(() => [...document.querySelectorAll('.collection-object-image img')].map((img) => {
    const rect = img.getBoundingClientRect()
    const holder = img.closest('.collection-object-image')
    const hrect = holder ? holder.getBoundingClientRect() : null
    return {
      src: img.getAttribute('src') || img.src || '',
      nw: img.naturalWidth,
      nh: img.naturalHeight,
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      holderW: hrect ? Math.round(hrect.width) : 0,
      holderH: hrect ? Math.round(hrect.height) : 0
    }
  }))
}

async function runViewport(browser, viewport) {
  const result = { viewport: viewport.name, checks: {}, failures: [], consoleErrors: [] }
  const fail = (key, detail) => result.failures.push(`${key}: ${detail}`)
  const tag = viewport.name
  const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_CTX_STATS)
  const page = await ctx.newPage()
  const glbRequests = []
  page.on('request', (req) => { if (/collection-3d\/.*\.glb(\?|$)/.test(req.url())) glbRequests.push(req.url()) })
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err)))
  const ctxStats = () => page.evaluate(() => ({ ...(window.__ctxStats || { created: 0, lost: 0 }) }))
  const canvasCount = () => page.evaluate(() => document.querySelectorAll('canvas').length)
  const openDetailByName = async (name) => {
    const cell = page.locator('.collection-cell', { hasText: name }).first()
    await cell.scrollIntoViewIfNeeded()
    await cell.click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000 })
    await sleep(450)
  }
  try {
    await seedAndOpen(page, { exclusive: { 'his-006': 5 } })

    // ---- 顶部四张精选厚卡 ----
    const cards = await page.evaluate(() => {
      const matrix = (el) => getComputedStyle(el).transform
      const probe = document.createElement('div')
      probe.style.transform = 'rotateX(7deg) rotateY(-22deg)'
      document.body.appendChild(probe)
      const expected = getComputedStyle(probe).transform
      probe.remove()
      return [...document.querySelectorAll('.card-object')].map((card) => {
        const rotor = card.querySelector('.card-rotor')
        const imgs = [...card.querySelectorAll('.collection-object-image img')].map((img) => ({
          src: img.getAttribute('src') || '',
          nw: img.naturalWidth,
          nh: img.naturalHeight
        }))
        return {
          fixed: card.getAttribute('data-fixed-view'),
          title: (card.querySelector('.card-title')?.textContent || '').trim(),
          serial: (card.querySelector('.card-serial')?.textContent || '').trim(),
          sheets: card.querySelectorAll('.paper-sheet').length,
          zOffsets: [...card.querySelectorAll('.paper-sheet')].map((s) => s.style.getPropertyValue('--i')),
          transform: matrix(rotor),
          expected,
          transformMatch: matrix(rotor) === expected,
          locked: card.classList.contains('is-locked'),
          imgs,
          text: card.textContent.replace(/\s+/g, ' ').trim()
        }
      })
    })
    result.checks.cards = cards.map((c) => ({ title: c.title, serial: c.serial, sheets: c.sheets, fixed: c.fixed, transformMatch: c.transformMatch, locked: c.locked, imgs: c.imgs }))
    if (cards.length !== 4) fail('cards', `厚卡数量 ${cards.length}`)
    const expectedTitles = ['竹简', '指南针', '挑战三百星', '未发现']
    cards.forEach((card, i) => {
      if (card.title !== expectedTitles[i]) fail('cards', `第 ${i} 张标题 ${card.title}`)
      if (card.sheets !== 8) fail('cards', `第 ${i} 张纸层 ${card.sheets}`)
      if (card.fixed !== '7/-22/0' || !card.transformMatch) fail('cards', `第 ${i} 张角度 ${card.transform}`)
      if (!card.locked && (!card.imgs[0] || card.imgs[0].nw !== 512)) fail('cards', `第 ${i} 张详情图 ${JSON.stringify(card.imgs)}`)
      if (card.locked && (card.serial !== 'NO. ???' || !card.imgs[0] || !card.imgs[0].src.includes('rendered/locked.webp'))) fail('cards', '未获得厚卡泄露或星印缺失')
    })
    const no2dCompare = await page.evaluate(() => ({
      oldArtifact: document.querySelectorAll('.old-artifact').length,
      text: document.body.innerText.includes('2D 对照') || document.body.innerText.includes('2D/3D')
    }))
    result.checks.no2dCompare = no2dCompare
    if (no2dCompare.oldArtifact || no2dCompare.text) fail('no2dCompare', JSON.stringify(no2dCompare))

    // ---- 列表层：五列图鉴 + 静态图 + 未获得不泄露 + 零实时 3D ----
    const firstSection = page.locator('.collection-section').first()
    await firstSection.scrollIntoViewIfNeeded()
    const initialCount = await page.locator('.collection-section').first().locator('.collection-cell').count()
    result.checks.gridInitial = initialCount
    if (initialCount !== 9) fail('grid', `首屏初始数量 ${initialCount}`)
    // 五列布局
    const cols = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.collection-section .collection-grid .collection-cell')].slice(0, 10)
      return cells.map((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) } })
    })
    const firstRowX = [...new Set(cols.filter((c) => c.y === cols[0].y).map((c) => c.x))].sort((a, b) => a - b)
    result.checks.columns = { firstRowX, widths: cols.slice(0, 5).map((c) => c.w) }
    if (firstRowX.length !== 5) fail('columns', `首行不是 5 列：${JSON.stringify(firstRowX)}`)
    // 显示全部 20 件（仍五列）
    const moreBtn = firstSection.locator('.collection-more')
    if (await moreBtn.count()) {
      await moreBtn.click()
      await page.waitForFunction(() => document.querySelectorAll('.collection-section .collection-grid .collection-cell').length >= 20, null, { timeout: 5000 })
    }
    const allCount = await firstSection.locator('.collection-cell').count()
    result.checks.gridAll = allCount
    if (allCount !== 20) fail('grid', `展开后数量 ${allCount}`)

    await sleep(500)
    const infos = await imageInfos(page)
    const cellsInfo = await page.evaluate(() => [...document.querySelectorAll('.collection-section .collection-cell')].map((cell) => {
      const img = cell.querySelector('.collection-object-image img')
      return {
        name: (cell.querySelector('.collection-name')?.textContent || '').trim(),
        src: img ? (img.getAttribute('src') || '') : '',
        nw: img ? img.naturalWidth : 0,
        locked: cell.classList.contains('is-locked'),
        lockBadge: Boolean(cell.querySelector('.collection-lock')),
        frag: (cell.querySelector('.collection-frag')?.textContent || '').trim(),
        text: cell.textContent.replace(/\s+/g, ' ').trim()
      }
    }))
    const byName = (n) => cellsInfo.find((c) => c.name === n)
    result.checks.listSample = cellsInfo.filter((c) => ['竹简', '指南针', '燧石火种', '彩陶罐', '未发现'].includes(c.name)).slice(0, 8)
    const bambooCell = cellsInfo.find((c) => c.name === '竹简')
    const compassCell = cellsInfo.find((c) => c.name === '指南针')
    const his001 = cellsInfo.find((c) => c.name === '燧石火种')
    if (!bambooCell || !bambooCell.src.includes('/static/collection-3d/v1.1/assets/list/bamboo.webp') || bambooCell.nw !== 286) fail('list', `竹简列表 ${JSON.stringify(bambooCell)}`)
    if (!compassCell || !compassCell.src.includes('/assets/list/compass.webp') || compassCell.nw !== 286) fail('list', `指南针列表 ${JSON.stringify(compassCell)}`)
    if (!his001 || !his001.src.includes('/static/collect/his-001.webp')) fail('list', `旧件回退 ${JSON.stringify(his001)}`)
    const unowned = cellsInfo.filter((c) => c.locked)
    if (unowned.length < 5) fail('list', `未获得格数量 ${unowned.length}`)
    for (const cell of unowned) {
      if (cell.name !== '未发现') fail('list', `未获得显示名称 ${cell.name}`)
      if (!cell.src.includes('/assets/list/locked.webp')) fail('list', `未获得图源 ${cell.src}`)
      if (cell.src.includes('/static/collect/')) fail('list', `未获得泄露旧图 ${cell.src}`)
      if (!cell.lockBadge) fail('list', '未获得锁标记缺失')
      if (!/^\d+\/\d+$/.test(cell.frag)) fail('list', `残片角标 ${cell.frag}`)
      if (/\bhis-0\d\d\b/.test(cell.text)) fail('list', `未获得泄露编号 ${cell.text}`)
    }
    // 容器自适应：列表图充满 96rpx 容器，286/旧图都不溢出
    const listImgs = infos.filter((info) => info.src.includes('/assets/list/') || info.src.includes('/static/collect/'))
    const badBox = listImgs.filter((info) => info.nw > 0 && (info.w > info.holderW + 1 || info.h > info.holderH + 1))
    result.checks.listContainers = { checked: listImgs.length, sample: listImgs.slice(0, 3), overflow: badBox.length }
    if (badBox.length > 0) fail('list', `列表图溢出容器 ${JSON.stringify(badBox.slice(0, 2))}`)
    if (glbRequests.length !== 0) fail('list', `列表层请求了 GLB ${glbRequests.join(',')}`)
    if ((await canvasCount()) !== 0) fail('list', '列表层创建 canvas')
    const noLiveSlot = await page.locator('.collection-live-slot').count()
    if (noLiveSlot !== 0) fail('list', '列表层出现实时槽')
    let stats = await ctxStats()
    if (stats.created !== 0) fail('list', `列表层创建 WebGL ${stats.created}`)
    await page.screenshot({ path: path.join(SHOTS, `${tag}-collection-list.png`) })

    // ---- 详情（已拥有映射件）：大静态图 + 实验开关默认关 + 单 canvas ----
    await openDetailByName('竹简')
    const detailStatic = await page.evaluate(() => {
      const modal = document.querySelector('.collection-detail')
      const stage = modal.querySelector('.collection-detail-img')
      const img = stage.querySelector('.collection-object-image img')
      const thumb = document.querySelector('.collection-cell .collection-thumb')
      const toggle = modal.querySelector('.collection-live-toggle')
      return {
        imgSrc: img ? (img.getAttribute('src') || '') : '',
        nw: img ? img.naturalWidth : 0,
        stage: stage.getBoundingClientRect().toJSON(),
        thumb: thumb ? thumb.getBoundingClientRect().toJSON() : null,
        toggle: toggle ? toggle.textContent.trim() : '',
        canvases: modal.querySelectorAll('canvas').length,
        hasLiveSlot: Boolean(modal.querySelector('.collection-live-slot')),
        name: (modal.querySelector('.collection-detail-name')?.textContent || '').trim()
      }
    })
    result.checks.detailStatic = { ...detailStatic, stageW: Math.round(detailStatic.stage.width), thumbW: detailStatic.thumb ? Math.round(detailStatic.thumb.width) : 0 }
    if (!detailStatic.imgSrc.includes('/assets/rendered/bamboo.webp') || detailStatic.nw !== 512) fail('detail', `静态图 ${detailStatic.imgSrc}/${detailStatic.nw}`)
    if (detailStatic.stage.width < 180 || (detailStatic.thumb && detailStatic.stage.width < detailStatic.thumb.width * 2.5)) fail('detail', `详情图未明显放大 stage=${detailStatic.stage.width} thumb=${detailStatic.thumb && detailStatic.thumb.width}`)
    if (detailStatic.toggle !== '实时 3D（实验）') fail('detail', `实验开关文案 ${detailStatic.toggle}`)
    if (detailStatic.canvases !== 0) fail('detail', '默认打开详情就创建 canvas')
    if (glbRequests.length !== 0) fail('detail', `默认打开详情请求 GLB ${glbRequests.join(',')}`)
    await page.screenshot({ path: path.join(SHOTS, `${tag}-detail-static.png`) })

    // 开启实时 3D → 恰好 1 canvas + 1 次 GLB
    const toggle = page.locator('.collection-live-toggle').first()
    await toggle.click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-live-slot.is-ready canvas')), null, { timeout: 15000 })
    await sleep(400)
    const liveOn = await page.evaluate(() => {
      const modal = document.querySelector('.collection-detail')
      const canvas = modal.querySelector('canvas')
      const rect = canvas ? canvas.getBoundingClientRect() : null
      return {
        canvases: document.querySelectorAll('canvas').length,
        modalCanvases: modal.querySelectorAll('canvas').length,
        canvas: rect ? { w: Math.round(rect.width), h: Math.round(rect.height) } : null,
        toggle: modal.querySelector('.collection-live-toggle')?.textContent.trim(),
        staticHidden: (() => {
          const holder = modal.querySelector('.collection-detail-img > .collection-object-image')
          return holder ? getComputedStyle(holder).display === 'none' : null
        })(),
        ctx: { ...window.__ctxStats }
      }
    })
    result.checks.liveOn = liveOn
    if (liveOn.canvases !== 1 || liveOn.modalCanvases !== 1) fail('live', `canvas 数量 ${liveOn.canvases}/${liveOn.modalCanvases}`)
    if (liveOn.toggle !== '关闭实时 3D') fail('live', `开启后文案 ${liveOn.toggle}`)
    if (!liveOn.canvas || liveOn.canvas.w < 180) fail('live', `canvas 尺寸 ${JSON.stringify(liveOn.canvas)}`)
    if (liveOn.ctx.created !== 1) fail('live', `WebGL 创建数 ${liveOn.ctx.created}`)
    if (glbRequests.filter((u) => u.endsWith('/models/bamboo.glb')).length !== 1) fail('live', `GLB 请求 ${glbRequests.join(',')}`)
    await page.screenshot({ path: path.join(SHOTS, `${tag}-detail-live.png`) })

    // 关闭实验开关 → canvas 移除 + 上下文释放
    await toggle.click()
    await page.waitForFunction(() => document.querySelectorAll('.collection-live-slot.is-ready').length === 0, null, { timeout: 5000 })
    await sleep(300)
    const liveOff = { canvases: await canvasCount(), ctx: await ctxStats() }
    result.checks.liveOff = liveOff
    if (liveOff.canvases !== 0) fail('live', `关闭开关后 canvas ${liveOff.canvases}`)
    if (liveOff.ctx.lost < 1) fail('live', `关闭开关未释放上下文 lost=${liveOff.ctx.lost}`)
    // 再次开启 → 新上下文仍只有 1 canvas
    await toggle.click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-live-slot.is-ready canvas')), null, { timeout: 15000 })
    await sleep(250)
    const liveOn2 = { canvases: await canvasCount(), ctx: await ctxStats() }
    result.checks.liveOn2 = liveOn2
    if (liveOn2.canvases !== 1 || liveOn2.ctx.created !== 2) fail('live', `重开异常 ${JSON.stringify(liveOn2)}`)
    // 关闭弹层 → 释放
    await page.locator('.collection-detail-btn', { hasText: '知道了' }).click()
    await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000 })
    await sleep(300)
    const closed = { canvases: await canvasCount(), ctx: await ctxStats(), liveSlots: await page.locator('.collection-live-slot').count() }
    result.checks.detailClosed = closed
    if (closed.canvases !== 0 || closed.ctx.lost < 2 || closed.liveSlots !== 0) fail('detail', `关闭弹层未释放 ${JSON.stringify(closed)}`)

    // 另一件映射件（指南针）单件实时 3D
    await openDetailByName('指南针')
    const detailCompass = await page.evaluate(() => {
      const img = document.querySelector('.collection-detail .collection-object-image img')
      return { src: img ? img.getAttribute('src') : '', nw: img ? img.naturalWidth : 0 }
    })
    if (!detailCompass.src.includes('/assets/rendered/compass.webp') || detailCompass.nw !== 512) fail('detail', `指南针详情 ${JSON.stringify(detailCompass)}`)
    await page.locator('.collection-live-toggle').first().click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-live-slot.is-ready canvas')), null, { timeout: 15000 })
    await sleep(250)
    const compassLive = { canvases: await canvasCount(), ctx: await ctxStats(), glb: glbRequests.filter((u) => u.endsWith('/models/compass.glb')).length }
    result.checks.compassLive = compassLive
    if (compassLive.canvases !== 1 || compassLive.ctx.created !== 3 || compassLive.glb !== 1) fail('live', `指南针实时异常 ${JSON.stringify(compassLive)}`)
    await page.locator('.collection-detail-btn', { hasText: '知道了' }).click()
    await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000 })
    await sleep(250)
    const compassClosed = { canvases: await canvasCount(), ctx: await ctxStats() }
    result.checks.compassClosed = compassClosed
    if (compassClosed.canvases !== 0 || compassClosed.ctx.lost < 3) fail('detail', `指南针关闭未释放 ${JSON.stringify(compassClosed)}`)

    // ---- 旧 2D 回退详情：无实验开关、无 canvas/GLB ----
    await openDetailByName('燧石火种')
    const legacyDetail = await page.evaluate(() => {
      const modal = document.querySelector('.collection-detail')
      const img = modal.querySelector('.collection-object-image img')
      return {
        src: img ? img.getAttribute('src') : '',
        toggle: modal.querySelectorAll('.collection-live-toggle').length,
        canvas: modal.querySelectorAll('canvas').length,
        name: modal.querySelector('.collection-detail-name')?.textContent.trim()
      }
    })
    result.checks.legacyDetail = legacyDetail
    if (!legacyDetail.src.includes('/static/collect/his-001.webp') || legacyDetail.toggle !== 0 || legacyDetail.canvas !== 0) fail('legacy', JSON.stringify(legacyDetail))
    await page.locator('.collection-detail-btn', { hasText: '知道了' }).click()
    await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000 })

    // ---- 未获得详情：通用星印、无 GLB/开关/名称编号/真实简介，兑换按钮保留 ----
    const glbBeforeLocked = glbRequests.length
    await openDetailByName('未发现')
    const lockedDetail = await page.evaluate(() => {
      const modal = document.querySelector('.collection-detail')
      const img = modal.querySelector('.collection-object-image img')
      return {
        src: img ? img.getAttribute('src') : '',
        nw: img ? img.naturalWidth : 0,
        toggle: modal.querySelectorAll('.collection-live-toggle').length,
        canvas: modal.querySelectorAll('canvas').length,
        text: modal.textContent.replace(/\s+/g, ' ').trim(),
        name: modal.querySelector('.collection-detail-name')?.textContent.trim(),
        intro: modal.querySelector('.collection-detail-intro')?.textContent.trim(),
        buttons: [...modal.querySelectorAll('.collection-detail-btn')].map((b) => b.textContent.trim()),
        frags: modal.querySelector('.collection-detail-frags')?.textContent.replace(/\s+/g, ' ').trim()
      }
    })
    result.checks.lockedDetail = lockedDetail
    if (!lockedDetail.src.includes('/assets/rendered/locked.webp') || lockedDetail.nw !== 512) fail('locked', `未获得详情图 ${lockedDetail.src}/${lockedDetail.nw}`)
    if (lockedDetail.toggle !== 0 || lockedDetail.canvas !== 0) fail('locked', '未获得详情出现实时 3D')
    if (glbRequests.length !== glbBeforeLocked) fail('locked', '未获得详情请求 GLB')
    if (lockedDetail.name !== '未发现') fail('locked', `未获得详情名称 ${lockedDetail.name}`)
    if (/his-00\d|geo-00\d|mor-00\d|bio-00\d|che-00\d/.test(lockedDetail.text)) fail('locked', '未获得详情泄露编号')
    if (/彩陶|仰韶|燧石|竹简|指南针/.test(lockedDetail.text)) fail('locked', `未获得详情泄露真实名称/简介 ${lockedDetail.text.slice(0, 80)}`)
    if (lockedDetail.buttons.length !== 3 || !lockedDetail.buttons.some((b) => b.includes('通用换专属 3:1')) || !lockedDetail.buttons.some((b) => b.includes('专属兑换')) || !lockedDetail.buttons.some((b) => b.includes('通用兑换'))) fail('locked', `兑换按钮 ${JSON.stringify(lockedDetail.buttons)}`)
    if (!/专属残片 \d+\/\d+/.test(lockedDetail.frags || '')) fail('locked', `残片信息 ${lockedDetail.frags}`)
    await page.screenshot({ path: path.join(SHOTS, `${tag}-detail-locked.png`) })
    await page.mouse.click(6, 6)
    await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000 })
    await sleep(200)

    // ---- 老存档结构不变 ----
    const saved = await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      const game = pinia._s.get('game')
      return {
        owned: user.companionCollection.owned,
        fragments: user.companionCollection.fragments,
        exclusive: user.companionCollection.exclusive,
        achievements: game.achievements
      }
    })
    result.checks.saved = saved
    if (JSON.stringify([...saved.owned].sort()) !== JSON.stringify([...OWNED].sort())) fail('saved', `owned 变化 ${JSON.stringify(saved.owned)}`)
    if (saved.fragments !== 42) fail('saved', `fragments 变化 ${saved.fragments}`)
    if (saved.owned.includes('challenge_star_300')) fail('saved', '成就写入 owned')
    if (glbRequests.some((u) => u.includes('locked.glb') || u.includes('achievement.glb'))) fail('glb', `不应请求 locked/achievement GLB ${glbRequests.join(',')}`)
    if (result.consoleErrors.length) fail('console', result.consoleErrors.slice(0, 3).join(' | '))
  } catch (error) {
    fail('script', String(error && error.stack ? error.stack.split('\n')[0] : error))
  } finally {
    await ctx.close().catch(() => {})
  }
  return result
}

// 回退浏览器实测：拦截资源观察 WebP -> PNG -> 原 2D -> 占位
async function runFallback(browser, blockPatterns, expectList, expectDetail) {
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  for (const pattern of blockPatterns) {
    await ctx.route((url) => url.href.includes(pattern), (route) => route.abort())
  }
  const out = { blocked: blockPatterns, list: null, detail: null, failures: [] }
  try {
    await seedAndOpen(page, { owned: ['his-005'], fragments: 10, achievements: [] })
    const firstSection = page.locator('.collection-section').first()
    await firstSection.scrollIntoViewIfNeeded()
    await sleep(900)
    const cell = page.locator('.collection-cell', { hasText: '竹简' }).first()
    await cell.scrollIntoViewIfNeeded()
    const listSrc = await new Promise(async (resolve) => {
      let last = null
      const start = Date.now()
      while (Date.now() - start < 6000) {
        last = await cell.evaluate((el) => {
          const img = el.querySelector('.collection-object-image img')
          return img ? { src: img.getAttribute('src') || '', nw: img.naturalWidth } : null
        })
        if (last && last.nw > 0 && expectList.every((part) => last.src.includes(part))) { resolve(last); return }
        await sleep(100)
      }
      resolve(last)
    })
    out.list = listSrc
    if (!listSrc || !expectList.every((part) => listSrc.src.includes(part))) out.failures.push(`list ${JSON.stringify(listSrc)}`)
    await cell.click()
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000 })
    let detailSrc = null
    const dstart = Date.now()
    while (Date.now() - dstart < 6000) {
      detailSrc = await page.evaluate(() => {
        const img = document.querySelector('.collection-detail .collection-object-image img')
        return img ? { src: img.getAttribute('src') || '', nw: img.naturalWidth } : null
      })
      if (detailSrc && detailSrc.nw > 0 && expectDetail.every((part) => detailSrc.src.includes(part))) break
      await sleep(100)
    }
    out.detail = detailSrc
    if (!detailSrc || !expectDetail.every((part) => detailSrc.src.includes(part))) out.failures.push(`detail ${JSON.stringify(detailSrc)}`)
    await page.locator('.collection-detail-btn', { hasText: '知道了' }).click().catch(() => {})
  } catch (error) {
    out.failures.push(String(error && error.stack ? error.stack.split('\n')[0] : error))
  } finally {
    await ctx.close().catch(() => {})
  }
  return out
}

let server = null
let browser = null
try {
  server = await startServer()
  browser = await chromium.launch({ executablePath: CHROME, args: LAUNCH_ARGS })
  const out = { at: new Date().toISOString(), results: [], fallbacks: [] }
  for (const viewport of VIEWPORTS) {
    process.stdout.write(`[collection] ${viewport.name} ... `)
    const res = await runViewport(browser, viewport)
    out.results.push(res)
    fs.writeFileSync(path.join(__dirname, 'collection-verify-results.json'), JSON.stringify(out, null, 2))
    process.stdout.write(res.failures.length ? `FAIL ${res.failures.length}\n` : 'PASS\n')
    res.failures.forEach((f) => console.log('  -', f))
  }
  // 回退：WebP 被拦截 → PNG；WebP/PNG 被拦截 → 原 2D；三项都失败 → 占位
  const fallbackCases = [
    { block: ['assets/list/bamboo.webp', 'assets/rendered/bamboo.webp'], list: ['assets/list/bamboo.png'], detail: ['assets/rendered/bamboo.png'] },
    { block: ['assets/list/bamboo.webp', 'assets/list/bamboo.png', 'assets/rendered/bamboo.webp', 'assets/rendered/bamboo.png'], list: ['/static/collect/his-005.webp'], detail: ['/static/collect/his-005.webp'] },
    { block: ['assets/list/bamboo.webp', 'assets/list/bamboo.png', 'assets/rendered/bamboo.webp', 'assets/rendered/bamboo.png', '/static/collect/his-005.webp'], list: ['/static/collect/placeholder.webp'], detail: ['/static/collect/placeholder.webp'] }
  ]
  for (const c of fallbackCases) {
    process.stdout.write(`[collection] fallback ${c.block.length} blocked ... `)
    const fb = await runFallback(browser, c.block, c.list, c.detail)
    out.fallbacks.push(fb)
    fs.writeFileSync(path.join(__dirname, 'collection-verify-results.json'), JSON.stringify(out, null, 2))
    process.stdout.write(fb.failures.length ? `FAIL ${fb.failures.join('; ')}\n` : 'PASS\n')
  }
} finally {
  if (browser) await browser.close().catch(() => {})
  if (server) server.kill('SIGTERM')
}
