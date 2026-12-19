/**
 * beta.9 收藏页验证（430×932 DPR2 / 375×812 DPR3）：
 * A. 详情实时 3D：复现并验证画布尺寸修复（DPR>1 时 canvas CSS 尺寸=槽位尺寸），
 *    记录 canvas、相机、模型包围盒、NDC、像素采样、上下文创建/释放；开关开合、关闭弹层释放。
 * B. 列表小厚卡：五列 124.4rpx、正面 136/含厚 140rpx、开窗 108.4×112rpx、三层纸坯 4rpx、
 *    圆角 15/10rpx、名称 24/30 单行省略、品质 22/28、整格约 206rpx、行距 12rpx；
 *    只加载 list-256 且懒加载、768 仅详情；未获得统一星印不露名称/编号/轮廓；
 *    列表零 canvas/GLB；移除顶部大卡区域；详情保持大图舞台。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'
import { COLLECTIBLES, COLLECT_RARITIES } from '../../../src/data/collectibles.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const args = Object.fromEntries(process.argv.slice(2).reduce((rows, item, i, all) => {
  if (item.startsWith('--')) rows.push([item.slice(2), all[i + 1]])
  return rows
}, []))
const SITE = path.resolve(args.site || path.join(ROOT, 'dist/build/h5'))
const PORT = Number(args.port || 8955)
const BASE = `http://127.0.0.1:${PORT}`
const TAG = args.tag || 'small'
const SHOTS = path.join(__dirname, 'collection-small-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const OWNED = ['his-001', 'his-005', 'his-009', 'che-020']
const LIVE_ITEMS = ['his-001', 'his-005', 'his-009', 'che-020']
const ITEM_BY_ID = Object.fromEntries(COLLECTIBLES.map((item) => [item.id, item]))
const RARITY_LABEL = (rarity) => (COLLECT_RARITIES[rarity] && COLLECT_RARITIES[rarity].label) || rarity
const VIEWPORTS = [
  { name: '430x932', width: 430, height: 932, dpr: 2 },
  { name: '375x812', width: 375, height: 812, dpr: 3 }
]

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT), SITE_ROOT: SITE },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => reject(new Error('serve timeout ' + out)), 10000)
    child.stdout.on('data', (c) => {
      out += c.toString()
      if (out.includes('[serve-site]')) { clearTimeout(timer); resolve(child) }
    })
    child.stderr.on('data', (c) => { out += c.toString() })
  })
}

const INIT_SCRIPT = `(() => {
  window.__ctxStats = { created: 0, lost: 0 };
  const origGet = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
    const c = origGet.call(this, type, ...args);
    if (c && /webgl/i.test(String(type))) {
      window.__ctxStats.created += 1;
      if (!c.__wrapped) {
        c.__wrapped = true;
        const oe = c.getExtension.bind(c);
        c.getExtension = function(name) {
          const ext = oe(name);
          if (name === 'WEBGL_lose_context' && ext && !ext.__lose) {
            ext.__lose = true;
            const ol = ext.loseContext.bind(ext);
            ext.loseContext = function() { window.__ctxStats.lost += 1; return ol(); };
          }
          return ext;
        };
      }
    }
    return c;
  };
})();`

const approx = (a, b, tol) => Math.abs(a - b) <= tol
const r2 = (n) => Math.round(n * 100) / 100

async function waitImages(page, selector, timeout = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const ok = await page.evaluate((sel) => {
      const els = [...document.querySelectorAll(sel)]
      return els.length > 0 && els.every((el) => {
        const img = el.tagName === 'IMG' ? el : el.querySelector('img')
        return img && img.complete && img.naturalWidth > 0
      })
    }, selector).catch(() => false)
    if (ok) return true
    await sleep(100)
  }
  return false
}

async function runViewport(browser, vp) {
  const R = vp.width / 750
  const result = { viewport: vp.name, dpr: vp.dpr, rpxPx: r2(R), checks: {}, layout: {}, live: [], failures: [], consoleErrors: [], requests: {} }
  const fail = (key, detail) => { result.failures.push(`${key}: ${detail}`) }
  const shot = (name) => path.join(SHOTS, `${TAG}-${vp.name}-${name}.png`)

  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_SCRIPT)
  const page = await ctx.newPage()
  const requests = []
  page.on('request', (req) => requests.push(req.url()))
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text().slice(0, 240)) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err).slice(0, 240)))

  try {
    await page.goto(`${BASE}/#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('#app')?.__vue_app__), null, { timeout: 30000 })
    await page.evaluate((owned) => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      user.companionCollection = {
        ...(user.companionCollection || {}),
        owned,
        fragments: 72,
        exclusive: {}
      }
      if (typeof user.saveToStorage === 'function') user.saveToStorage()
    }, OWNED)
    await page.waitForFunction(() => document.querySelectorAll('.collection-cell').length > 0, null, { timeout: 15000 })
    await sleep(500)

    // ---------- 顶部不再有大卡区域 ----------
    const top = await page.evaluate(() => ({
      showcase: document.querySelectorAll('.collection-showcase, .showcase-grid, .card-object').length,
      textHasShowcase: document.body.innerText.includes('3D 藏品陈列'),
      canvases: document.querySelectorAll('canvas').length,
      liveSlots: document.querySelectorAll('.collection-live-slot').length
    }))
    result.checks.noShowcase = top.showcase === 0 && !top.textHasShowcase
    result.checks.listNoCanvas = top.canvases === 0 && top.liveSlots === 0
    if (!result.checks.noShowcase) fail('showcase', `仍存在大卡区域 ${JSON.stringify(top)}`)
    if (!result.checks.listNoCanvas) fail('listCanvas', `列表出现 canvas/live-slot ${JSON.stringify(top)}`)

    // 展开全部 5 个学科 + 显示全部 20 件（不滚动，用 DOM click），共 100 格
    await page.evaluate(() => {
      for (const section of document.querySelectorAll('.collection-section')) {
        if (!section.querySelector('.collection-grid')) {
          const head = section.querySelector('.collection-section-head')
          if (head) head.click()
        }
      }
    })
    await page.waitForFunction(() => document.querySelectorAll('.collection-section .collection-grid').length === 5, null, { timeout: 10000 })
    await page.evaluate(() => {
      for (const btn of document.querySelectorAll('.collection-more')) btn.click()
    })
    await page.waitForFunction(() => document.querySelectorAll('.collection-cell').length === 100, null, { timeout: 10000 })
    await sleep(900)

    // ---------- 懒加载：初始只加载视口附近；远端化学区未加载 ----------
    const lazyBefore = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.collection-cell')]
      const sections = [...document.querySelectorAll('.collection-section')]
      const chem = sections.find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === '化学')
      const chemCells = chem ? [...chem.querySelectorAll('.collection-cell')] : []
      const loaded = (list) => list.filter((c) => c.querySelector('.collection-object-image img')).length
      return {
        cells: cells.length,
        loaded: loaded(cells),
        chemCells: chemCells.length,
        chemLoaded: loaded(chemCells),
        scrollY: window.scrollY
      }
    })
    result.checks.lazyInitial = lazyBefore.loaded > 0 && lazyBefore.loaded < lazyBefore.cells && lazyBefore.chemLoaded === 0
    result.lazy = { before: lazyBefore, after: null }
    if (!result.checks.lazyInitial) fail('lazy', `懒加载初始状态异常 ${JSON.stringify(lazyBefore)}`)

    // 依次滚动每个学科，等该区图片加载完成
    for (const subject of ['历史', '地理', '道德与法治', '生物', '化学']) {
      const scrolled = await page.evaluate((name) => {
        const section = [...document.querySelectorAll('.collection-section')].find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === name)
        if (!section) return false
        section.scrollIntoView({ block: 'start' })
        return true
      }, subject)
      if (!scrolled) { fail('section', `找不到学科 ${subject}`); continue }
      await sleep(250)
      await page.waitForFunction((name) => {
        const section = [...document.querySelectorAll('.collection-section')].find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === name)
        if (!section) return false
        const cells = [...section.querySelectorAll('.collection-cell')]
        return cells.length > 0 && cells.every((c) => {
          const img = c.querySelector('.collection-object-image img')
          return img && img.complete && img.naturalWidth > 0
        })
      }, subject, { timeout: 15000, polling: 100 }).catch(() => { fail('lazyLoad', `${subject} 区滚动后图片未加载`) })
    }
    const lazyAfter = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.collection-cell')]
      const sections = [...document.querySelectorAll('.collection-section')]
      const chem = sections.find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === '化学')
      const chemCells = chem ? [...chem.querySelectorAll('.collection-cell')] : []
      const loaded = (list) => list.filter((c) => c.querySelector('.collection-object-image img')).length
      return { loaded: loaded(cells), chemLoaded: loaded(chemCells) }
    })
    result.lazy.after = lazyAfter
    result.checks.lazyLoad = lazyAfter.loaded > lazyBefore.loaded && lazyAfter.chemLoaded > 0
    if (!result.checks.lazyLoad) fail('lazyLoad', `滚动后懒加载未触发 ${JSON.stringify({ lazyBefore, lazyAfter })}`)

    // 回到顶部截图（列表）
    await page.evaluate(() => window.scrollTo(0, 0))
    await sleep(350)
    await page.screenshot({ path: shot('list'), fullPage: false })

    // ---------- 列表布局与内容断言 ----------
    const listInfo = await page.evaluate(() => {
      const px = (v) => Math.round(parseFloat(v) * 100) / 100
      const rect = (el) => { const r = el.getBoundingClientRect(); return { x: px(r.x), y: px(r.y), w: px(r.width), h: px(r.height), bottom: px(r.bottom), right: px(r.right) } }
      const style = (el) => getComputedStyle(el)
      const cells = [...document.querySelectorAll('.collection-cell')]
      const first = cells[0]
      const rows = []
      const seenY = new Set()
      for (const cell of cells) {
        const r = cell.getBoundingClientRect()
        const key = Math.round(r.y)
        if (!seenY.has(key)) { seenY.add(key); rows.push(key) }
      }
      rows.sort((a, b) => a - b)
      const rowCells = (y) => cells.filter((c) => Math.abs(c.getBoundingClientRect().y - y) < 2).map((c) => ({ rect: rect(c), id: c.querySelector('.small-card')?.getAttribute('aria-label') || '' }))
      const firstRow = rowCells(rows[0])
      const card = first.querySelector('.small-card')
      const face = first.querySelector('.sc-face')
      const windowEl = first.querySelector('.sc-window')
      const sheets = [...first.querySelectorAll('.sc-sheet')]
      const name = first.querySelector('.collection-name')
      const rarity = first.querySelector('.collection-rarity')
      const cardRect = rect(card)
      const faceRect = rect(face)
      const winRect = rect(windowEl)
      const sheetRects = sheets.map(rect)
      const cellRect = rect(first)
      const secondRowY = rows[1]
      const allCards = cells.map((c) => {
      const cRect = c.getBoundingClientRect()
        const sc = c.querySelector('.small-card')
        const scRect = sc ? sc.getBoundingClientRect() : null
        const ownImg = c.querySelector('.collection-object-image img')
        const objectRoot = c.querySelector('.collection-object-image')
        return {
          text: c.innerText.trim(),
          locked: c.classList.contains('is-locked'),
          name: c.querySelector('.collection-name')?.textContent?.trim() || '',
          rarity: c.querySelector('.collection-rarity')?.textContent?.trim() || '',
          aria: sc ? sc.getAttribute('aria-label') : '',
          cellRect: { y: px(cRect.y), w: px(cRect.width), h: px(cRect.height) },
          cardRect: scRect ? { w: px(scRect.width), h: px(scRect.height) } : null,
          img: ownImg ? { src: ownImg.getAttribute('src') || '', currentSrc: ownImg.currentSrc || '', nw: ownImg.naturalWidth, nh: ownImg.naturalHeight, complete: ownImg.complete } : null,
          hasImageChild: Boolean(c.querySelector('.collection-object-image img')),
          objectChildCount: objectRoot ? objectRoot.children.length : 0,
          canvases: c.querySelectorAll('canvas').length
        }
      })
      return {
        count: cells.length,
        firstRow: firstRow.map((x) => x.rect),
        rowCount: rows.length,
        rowGap: px(rows[1] - rows[0] - cellRect.h),
        colGap: firstRow.length > 1 ? px(firstRow[1].rect.x - firstRow[0].rect.right) : null,
        cellRect,
        cardRect,
        faceRect,
        winRect,
        sheetRects,
        sheets: sheets.length,
        faceRadius: px(style(face).borderTopLeftRadius),
        winRadius: px(style(windowEl).borderTopLeftRadius),
        winOffsetX: px(winRect.x - faceRect.x),
        winOffsetY: px(winRect.y - faceRect.y),
        thickness: px(sheetRects[sheetRects.length - 1].bottom - faceRect.bottom),
        nameFont: px(style(name).fontSize),
        nameLine: px(style(name).lineHeight),
        nameWhiteSpace: style(name).whiteSpace,
        nameOverflow: style(name).overflow,
        nameEllipsis: style(name).textOverflow,
        rarityFont: px(style(rarity).fontSize),
        rarityLine: px(style(rarity).lineHeight),
        gridCols: style(first.parentElement).gridTemplateColumns,
        cards: allCards
      }
    })

    // 记录期望值并断言
    const exp = {
      cardW: 124.4 * R, cardH: 140 * R, faceH: 136 * R, winW: 108.4 * R, winH: 112 * R,
      radiusFace: 15 * R, radiusWin: 10 * R, winOffX: 8 * R, winOffY: 12 * R,
      thickness: 4 * R, nameFont: 24 * R, nameLine: 30 * R, rarityFont: 22 * R, rarityLine: 28 * R,
      cellH: 206 * R, rowGap: 12 * R, sheetOffsets: [1.33 * R, 2.67 * R, 4 * R]
    }
    result.layout.expected = Object.fromEntries(Object.entries(exp).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v.map(r2)]))
    result.layout.actual = {
      cardW: listInfo.cardRect.w, cardH: listInfo.cardRect.h, faceH: listInfo.faceRect.h,
      winW: listInfo.winRect.w, winH: listInfo.winRect.h,
      radiusFace: listInfo.faceRadius, radiusWin: listInfo.winRadius,
      winOffX: listInfo.winOffsetX, winOffY: listInfo.winOffsetY,
      thickness: listInfo.thickness,
      nameFont: listInfo.nameFont, nameLine: listInfo.nameLine,
      rarityFont: listInfo.rarityFont, rarityLine: listInfo.rarityLine,
      cellH: listInfo.cellRect.h, rowGap: listInfo.rowGap, colGap: listInfo.colGap,
      sheetOffsets: listInfo.sheetRects.map((r, i) => r2(r.bottom - listInfo.faceRect.bottom)),
      rowCount: listInfo.rowCount, firstRowCount: listInfo.firstRow.length, gridCols: listInfo.gridCols
    }
    const layoutChecks = [
      ['五列', listInfo.firstRow.length === 5 && listInfo.rowCount === 20],
      ['卡宽124.4rpx', approx(listInfo.cardRect.w, exp.cardW, 0.8)],
      ['正面高136rpx', approx(listInfo.faceRect.h, exp.faceH, 0.8)],
      ['含厚140rpx', approx(listInfo.cardRect.h, exp.cardH, 0.8)],
      ['开窗108.4x112rpx', approx(listInfo.winRect.w, exp.winW, 0.8) && approx(listInfo.winRect.h, exp.winH, 0.8)],
      ['开窗居中', approx(listInfo.winOffsetX, exp.winOffX, 0.8) && approx(listInfo.winOffsetY, exp.winOffY, 0.8)],
      ['三层纸坯', listInfo.sheets === 3],
      ['纸坯厚度4rpx', approx(listInfo.thickness, exp.thickness, 0.6)],
      ['纸坯层偏移', listInfo.sheetRects.every((r, i) => approx(r.bottom - listInfo.faceRect.bottom, exp.sheetOffsets[i], 0.6))],
      ['外壳圆角15rpx', approx(listInfo.faceRadius, exp.radiusFace, 0.4)],
      ['开窗圆角10rpx', approx(listInfo.winRadius, exp.radiusWin, 0.4)],
      ['名称24/30rpx', approx(listInfo.nameFont, exp.nameFont, 0.4) && approx(listInfo.nameLine, exp.nameLine, 0.5)],
      ['名称单行省略', listInfo.nameWhiteSpace === 'nowrap' && listInfo.nameOverflow === 'hidden' && listInfo.nameEllipsis === 'ellipsis'],
      ['品质22/28rpx', approx(listInfo.rarityFont, exp.rarityFont, 0.4) && approx(listInfo.rarityLine, exp.rarityLine, 0.5)],
      ['整格约206rpx', approx(listInfo.cellRect.h, exp.cellH, 1.2)],
      ['行距12rpx', approx(listInfo.rowGap, exp.rowGap, 0.8)],
      ['五列列距均衡', listInfo.firstRow.length === 5 && listInfo.firstRow.slice(1).every((x, i) => approx(x.x - listInfo.firstRow[i].x - listInfo.firstRow[i].w, listInfo.firstRow[1].x - listInfo.firstRow[0].x - listInfo.firstRow[0].w, 0.8) && x.x - listInfo.firstRow[i].x - listInfo.firstRow[i].w > 0)]
    ]
    for (const [key, ok] of layoutChecks) {
      if (!ok) fail('layout', `${key} 不符`)
    }
    result.checks.layout = layoutChecks.every(([, ok]) => ok)

    // 内容/图片/未获得星印
    const cells = listInfo.cards
    const ownedNames = Object.fromEntries(OWNED.map((id) => [ITEM_BY_ID[id].name, ITEM_BY_ID[id]]))
    const ownedCells = cells.filter((c) => c.name !== '未发现')
    const lockedCells = cells.filter((c) => c.name === '未发现')
    result.checks.ownedCells = ownedCells.length === OWNED.length
    if (!result.checks.ownedCells) fail('owned', `拥有格数量 ${ownedCells.length}/${OWNED.length}`)
    for (const [name, item] of Object.entries(ownedNames)) {
      const cell = ownedCells.find((c) => c.name === name)
      if (!cell) { fail('owned', `未找到拥有藏品 ${name}`); continue }
      if (cell.locked) fail('owned', `${name} 错误标记 locked`)
      if (cell.rarity !== RARITY_LABEL(item.rarity)) fail('owned', `${name} 品质 ${cell.rarity} != ${RARITY_LABEL(item.rarity)}`)
      if (!cell.img || !cell.img.src.includes(`/images/list-256/${item.id}.webp`)) fail('image256', `${name} 列表图不是 list-256: ${cell.img && cell.img.src}`)
      else if (cell.img.nw !== 256) fail('image256', `${name} naturalWidth=${cell.img.nw}`)
    }
    const lockedNames = new Set(lockedCells.map((c) => c.name))
    const lockedSrcs = new Set(lockedCells.map((c) => c.img && c.img.src))
    result.checks.lockedCount = lockedCells.length === 96
    result.checks.lockedStar = lockedCells.length === 96 && lockedSrcs.size === 1 && [...lockedSrcs][0].includes('/assets/list/locked.webp')
    if (!result.checks.lockedStar) fail('locked', `未获得星印不统一 ${JSON.stringify([...lockedSrcs])}`)
    const realNames = new Set(COLLECTIBLES.map((item) => item.id))
    const leaked = lockedCells.filter((c) => /his-\d+|geo-\d+|mor-\d+|bio-\d+|che-\d+/.test(`${c.text} ${c.aria}`) || Object.keys(ownedNames).some((n) => c.text.includes(n)))
    if (leaked.length) fail('lockedLeak', `未获得泄露名称/编号 ${JSON.stringify(leaked[0])}`)
    const liveDom = await page.evaluate(() => ({
      hasLiveSlot: document.querySelectorAll('.collection-live-slot').length,
      canvases: document.querySelectorAll('canvas').length,
      cardCanvases: document.querySelectorAll('.small-card canvas').length
    }))
    result.checks.listZeroCanvas = liveDom.canvases === 0 && liveDom.cardCanvases === 0 && liveDom.hasLiveSlot === 0
    if (!result.checks.listZeroCanvas) fail('listZeroCanvas', JSON.stringify(liveDom))

    const collectionGlbUrls = () => requests.filter((u) => u.includes('collection-3d') && u.includes('.glb'))
    const reqSummary = {
      list256: new Set(requests.filter((u) => u.includes('/images/list-256/'))).size,
      list256All: requests.filter((u) => u.includes('/images/list-256/')).length,
      list256Urls: [...new Set(requests.filter((u) => u.includes('/images/list-256/')).map((u) => u.split('/').pop()))],
      detail768: requests.filter((u) => u.includes('/images/detail-768/')).length,
      glb: collectionGlbUrls().length,
      glbUrls: requests.filter((u) => u.includes('.glb')).map((u) => u.split('/').slice(-2).join('/')),
      locked: requests.filter((u) => u.includes('/assets/list/locked.webp')).length,
      legacyCollect: requests.filter((u) => /\/static\/collect\/(his|geo|mor|bio|che)-\d+\.webp/.test(u)).length,
      lockedRealHits: requests.filter((u) => ['/images/list-256/his-002.webp', '/images/list-256/his-003.webp', '/images/list-256/geo-001.webp', '/static/collect/his-002.webp'].some((p) => u.includes(p))).length
    }
    result.requests.list = reqSummary
    result.checks.listOnly256 = reqSummary.list256 === OWNED.length && reqSummary.detail768 === 0 && reqSummary.glb === 0 && reqSummary.legacyCollect === 0 && reqSummary.lockedRealHits === 0
    if (!result.checks.listOnly256) fail('listImages', `列表请求异常 ${JSON.stringify(reqSummary)}`)

    // ---------- 详情实时 3D ----------
    const openDetail = async (id) => {
      const name = ITEM_BY_ID[id].name
      await page.evaluate((itemName) => {
        const cell = [...document.querySelectorAll('.collection-cell')].find((c) => (c.querySelector('.collection-name')?.textContent || '').trim() === itemName)
        if (cell) cell.click()
      }, name)
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000, polling: 80 })
      await page.waitForFunction(() => {
        const img = document.querySelector('.collection-detail .collection-object-image img')
        return Boolean(img && img.complete && img.naturalWidth > 0)
      }, null, { timeout: 10000, polling: 100 })
      await sleep(150)
    }
    const closeDetail = async () => {
      await page.locator('.collection-detail-btn').first().click()
      await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000, polling: 80 })
      await sleep(350)
    }
    const readDetailCard = async () => page.evaluate(() => {
      const modal = document.querySelector('.collection-detail')
      const card = modal.querySelector('.collection-detail-card')
      const face = modal.querySelector('.cd-face')
      const win = modal.querySelector('.cd-window')
      const stageEl = modal.querySelector('.collection-detail-img')
      const sheets = [...modal.querySelectorAll('.cd-sheet')]
      const px = (v) => Math.round(parseFloat(v) * 100) / 100
      const rect = (el) => { const r = el.getBoundingClientRect(); return { x: px(r.x), y: px(r.y), w: px(r.width), h: px(r.height), right: px(r.right), bottom: px(r.bottom) } }
      const cs = (el) => getComputedStyle(el)
      const modalRect = rect(modal)
      const cardRect = rect(card)
      const faceRect = rect(face)
      const winRect = rect(win)
      const stageRect = rect(stageEl)
      const sheetRects = sheets.map(rect)
      return {
        viewport: { w: innerWidth, h: innerHeight },
        modal: modalRect,
        modalOverflowY: cs(modal).overflowY,
        card: cardRect,
        face: faceRect,
        win: winRect,
        stage: stageRect,
        sheets: sheets.length,
        sheetRects: sheetRects.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, bottom: r.bottom })),
        thickness: px(sheetRects[sheetRects.length - 1].bottom - faceRect.bottom),
        sheetOffsets: sheetRects.map((r) => px(r.bottom - faceRect.bottom)),
        faceRadius: px(cs(face).borderTopLeftRadius),
        windowRadius: px(cs(win).borderTopLeftRadius),
        sheetRadius: sheets.length ? px(cs(sheets[0]).borderTopLeftRadius) : null,
        winOffX: px(winRect.x - faceRect.x),
        winOffY: px(winRect.y - faceRect.y),
        stageOffX: px(stageRect.x - winRect.x),
        stageOffY: px(stageRect.y - winRect.y)
      }
    })
    const checkDetailCard = (info) => {
      const exp = {
        cardW: 702 * R, cardH: 620 * R, faceW: 702 * R, faceH: 608 * R,
        winW: 654 * R, winH: 560 * R, stageW: 536 * R, stageH: 536 * R,
        winOff: 24 * R, stageOffX: 59 * R, stageOffY: 12 * R,
        thickness: 12 * R, sheetOffsets: [4 * R, 8 * R, 12 * R], radius: 32 * R
      }
      const msgs = []
      const check = (ok, msg) => { if (!ok) msgs.push(msg) }
      check(approx(info.card.w, exp.cardW, 0.8), `大厚卡卡体宽=${info.card.w}，应=${r2(exp.cardW)}`)
      check(approx(info.card.h, exp.cardH, 0.8), `大厚卡卡体高=${info.card.h}，应=${r2(exp.cardH)}`)
      check(approx(info.face.w, exp.faceW, 0.8), `正面宽=${info.face.w}，应=${r2(exp.faceW)}`)
      check(approx(info.face.h, exp.faceH, 0.8), `正面高=${info.face.h}，应=${r2(exp.faceH)}`)
      check(approx(info.faceRadius, exp.radius, 0.4), `外壳圆角=${info.faceRadius}，应=${r2(exp.radius)}`)
      check(approx(info.sheetRadius, exp.radius, 0.4), `纸坯圆角=${info.sheetRadius}，应=${r2(exp.radius)}`)
      check(info.sheets === 3, `纸坯层数=${info.sheets}，应=3`)
      check(approx(info.thickness, exp.thickness, 0.6), `底部厚度=${info.thickness}，应=${r2(exp.thickness)}`)
      check(exp.sheetOffsets.every((v, i) => approx(info.sheetOffsets[i], v, 0.6)), `纸坯偏移=${JSON.stringify(info.sheetOffsets)}，应=${JSON.stringify(exp.sheetOffsets.map(r2))}`)
      check(approx(info.win.w, exp.winW, 0.8) && approx(info.win.h, exp.winH, 0.8), `开窗=${info.win.w}x${info.win.h}，应=${r2(exp.winW)}x${r2(exp.winH)}`)
      check(approx(info.winOffX, exp.winOff, 1), `开窗横向留白=${info.winOffX}，应=${r2(exp.winOff)}`)
      check(approx(info.winOffY, exp.winOff, 1), `开窗纵向留白=${info.winOffY}，应=${r2(exp.winOff)}`)
      check(approx(info.stage.w, exp.stageW, 0.8) && approx(info.stage.h, exp.stageH, 0.8), `方形舞台=${info.stage.w}x${info.stage.h}，应=${r2(exp.stageW)}x${r2(exp.stageH)}`)
      check(approx(info.stageOffX, exp.stageOffX, 1.2), `舞台横向居中=${info.stageOffX}，应=${r2(exp.stageOffX)}`)
      check(approx(info.stageOffY, exp.stageOffY, 1.2), `舞台纵向居中=${info.stageOffY}，应=${r2(exp.stageOffY)}`)
      check(info.modal.x >= 0 && info.modal.y >= 0 && info.modal.right <= info.viewport.w + 0.5 && info.modal.bottom <= info.viewport.h + 0.5, `弹层越界 ${JSON.stringify(info.modal)} 视口=${JSON.stringify(info.viewport)}`)
      return msgs
    }
    const readLive = async () => page.evaluate(() => {
      const modal = document.querySelector('.collection-detail')
      const stage = modal.querySelector('.collection-detail-img')
      const slot = modal.querySelector('.collection-live-slot')
      const canvas = modal.querySelector('canvas')
      const rect = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x * 100) / 100, y: Math.round(r.y * 100) / 100, w: Math.round(r.width * 100) / 100, h: Math.round(r.height * 100) / 100 } }
      return {
        canvases: document.querySelectorAll('canvas').length,
        modalCanvases: modal.querySelectorAll('canvas').length,
        slotReady: Boolean(slot && slot.classList.contains('is-ready')),
        slot: slot ? { clientW: slot.clientWidth, clientH: slot.clientHeight, display: getComputedStyle(slot).display, rect: rect(slot) } : null,
        stage: rect(stage),
        canvas: canvas ? {
          rect: rect(canvas), attrW: canvas.width, attrH: canvas.height,
          clientW: canvas.clientWidth, clientH: canvas.clientHeight,
          styleWidth: getComputedStyle(canvas).width, styleHeight: getComputedStyle(canvas).height,
          display: getComputedStyle(canvas).display
        } : null,
        toggleText: (modal.querySelector('.collection-live-toggle')?.textContent || '').trim(),
        ctx: { ...window.__ctxStats },
        debug: typeof window.__collection3dDebug === 'function' ? window.__collection3dDebug() : null,
        sample: typeof window.__collection3dSample === 'function' ? window.__collection3dSample() : null,
        staticImg: (() => { const img = modal.querySelector('.collection-detail-img > .collection-object-image') || modal.querySelector('.collection-detail-img .collection-object-image'); return img ? { display: getComputedStyle(img).display } : null })()
      }
    })

    let first = true
    for (const id of LIVE_ITEMS) {
      const item = ITEM_BY_ID[id]
      const row = { id, name: item.name, failures: [] }
      const rowFail = (msg) => { row.failures.push(msg); fail(`live:${id}`, msg) }
      const glbBefore = collectionGlbUrls().length
      const ctxBefore = await page.evaluate(() => ({ ...window.__ctxStats }))
      await openDetail(id)
      const detailBefore = await page.evaluate(() => {
        const modal = document.querySelector('.collection-detail')
        const img = modal.querySelector('.collection-object-image img')
        const toggle = modal.querySelector('.collection-live-toggle')
        return {
          title: (modal.querySelector('.collection-detail-title')?.textContent || '').trim(),
          name: (modal.querySelector('.collection-detail-name')?.textContent || '').trim(),
          text: modal.innerText.slice(0, 200),
          img: img ? { src: img.getAttribute('src'), nw: img.naturalWidth, nh: img.naturalHeight } : null,
          toggle: toggle ? toggle.textContent.trim() : null,
          canvases: document.querySelectorAll('canvas').length,
          slot: document.querySelectorAll('.collection-live-slot').length
        }
      })
      row.detailBefore = detailBefore
      const cardInfo = await readDetailCard()
      row.detailCard = cardInfo
      for (const msg of checkDetailCard(cardInfo)) rowFail(msg)
      if (!detailBefore.img || !detailBefore.img.src.includes(`/images/detail-768/${id}.webp`) || detailBefore.img.nw !== 768) rowFail(`详情静态图不是 768: ${JSON.stringify(detailBefore.img)}`)
      if (!detailBefore.toggle || !detailBefore.toggle.includes('实时 3D（实验）')) rowFail(`实验开关文案异常: ${detailBefore.toggle}`)
      if (detailBefore.canvases !== 0) rowFail(`开关打开前不应有 canvas: ${detailBefore.canvases}`)
      if (collectionGlbUrls().length !== glbBefore) rowFail('打开详情静态时不应加载 GLB')
      if (first) await page.screenshot({ path: shot('detail-static') })

      // 开启实验开关
      await page.locator('.collection-live-toggle').click()
      await page.waitForFunction(() => {
        const canvas = document.querySelector('.collection-detail canvas')
        const dbg = typeof window.__collection3dDebug === 'function' ? window.__collection3dDebug() : null
        return Boolean(canvas && dbg && dbg.modelBounds && dbg.render && dbg.render.triangles > 0)
      }, null, { timeout: 20000, polling: 100 })
      await sleep(300)
      const live = await readLive()
      row.live = live
      row.glbDelta = collectionGlbUrls().length - glbBefore
      row.ctxDelta = { created: live.ctx.created - ctxBefore.created, lost: live.ctx.lost - ctxBefore.lost }

      if (live.canvases !== 1 || live.modalCanvases !== 1) rowFail(`详情画布数量=${live.canvases}/${live.modalCanvases}，应为 1`)
      if (!live.slotReady || !live.slot) rowFail('实时槽位未就绪')
      if (row.glbDelta !== 1) rowFail(`GLB 加载次数=${row.glbDelta}，应为 1`)
      if (row.ctxDelta.created !== 1) rowFail(`WebGL 上下文创建=${row.ctxDelta.created}，应为 1`)
      if (!live.toggleText.includes('关闭实时 3D')) rowFail(`开启后开关文案=${live.toggleText}`)
      if (live.staticImg && live.staticImg.display !== 'none') rowFail(`开启后静态图未隐藏 ${live.staticImg.display}`)
      if (live.debug && live.debug.failed) rowFail('实时查看器 failed=true')
      if (live.debug && live.debug.canvases !== 1) rowFail(`页面总 canvas=${live.debug.canvases}`)
      if (live.canvas && live.slot) {
        const cw = live.canvas.rect.w
        const ch = live.canvas.rect.h
        const sw = live.slot.rect.w
        const sh = live.slot.rect.h
        if (!approx(cw, sw, 1.2) || !approx(ch, sh, 1.2)) rowFail(`canvas CSS 尺寸 ${cw}x${ch} 不等于槽位 ${sw}x${sh}`)
        if (!approx(live.canvas.rect.x, live.slot.rect.x, 1.2) || !approx(live.canvas.rect.y, live.slot.rect.y, 1.2)) rowFail('canvas 位置偏离槽位')
        const ratio = Math.min(vp.dpr, 2)
        if (!approx(live.canvas.attrW, sw * ratio, 2) || !approx(live.canvas.attrH, sh * ratio, 2)) rowFail(`canvas 像素缓冲 ${live.canvas.attrW}x${live.canvas.attrH} 不符合 ${ratio}x 槽位`)
        if (live.canvas.display !== 'block') rowFail(`canvas display=${live.canvas.display}`)
        if (!approx(parseFloat(live.canvas.styleWidth), sw, 1.2) || !approx(parseFloat(live.canvas.styleHeight), sh, 1.2)) rowFail(`canvas 计算尺寸 ${live.canvas.styleWidth}x${live.canvas.styleHeight} != ${sw}x${sh}`)
        // 不能超出详情舞台
        if (live.canvas.rect.x < live.stage.x - 1 || live.canvas.rect.y < live.stage.y - 1 || live.canvas.rect.x + cw > live.stage.x + live.stage.w + 1 || live.canvas.rect.y + ch > live.stage.y + live.stage.h + 1) rowFail('canvas 超出详情舞台边界')
      }
      if (live.debug) {
        const { camera, modelBounds, ndc, render, slot, canvas } = live.debug
        if (!camera || !approx(camera.fov, 35, 0.01) || !approx(camera.aspect, 1, 0.02) || camera.near !== 0.05 || camera.far !== 100) rowFail(`相机参数异常 ${JSON.stringify(camera)}`)
        if (camera && !approx(camera.poseDistance, camera.specDistance, 0.02)) rowFail(`相机距离异常 pose=${camera.poseDistance} spec=${camera.specDistance}`)
        if (camera && camera.position.some((v) => !Number.isFinite(v))) rowFail('相机位置非有限数')
        if (!modelBounds || modelBounds.size.some((v) => !Number.isFinite(v) || v <= 0)) rowFail(`模型包围盒异常 ${JSON.stringify(modelBounds)}`)
        if (modelBounds && Math.max(...modelBounds.size) > 5) rowFail(`模型包围盒过大 ${JSON.stringify(modelBounds)}`)
        if (!ndc || ndc.minX < -0.95 || ndc.maxX > 0.95 || ndc.minY < -0.95 || ndc.maxY > 0.95 || ndc.width < 0.4 || ndc.height < 0.4) rowFail(`模型投影超出安全范围/过小 ${JSON.stringify(ndc)}`)
        if (!render || render.calls <= 0 || render.triangles <= 0) rowFail(`渲染统计异常 ${JSON.stringify(render)}`)
        if (slot && canvas && canvas.attrW && !approx(slot.clientW, parseFloat(canvas.cssWidth), 1.2)) rowFail('debug 槽位与 canvas 不一致')
      } else rowFail('缺少 __collection3dDebug')
      if (live.sample) {
        if (live.sample.glError !== 0) rowFail(`WebGL 错误 ${live.sample.glError}`)
        if (!live.sample.content || live.sample.content.touchesEdge) rowFail(`画面为空或贴边裁切 ${JSON.stringify(live.sample.content)}`)
        if (live.sample.nonEmptyRatio < 0.02 || live.sample.bright <= 0 || live.sample.avgLuminance < 14) rowFail(`画面疑似黑屏/过暗 ${JSON.stringify(live.sample)}`)
      } else rowFail('缺少 __collection3dSample')

      if (first) await page.screenshot({ path: shot('detail-live') })
      // 实时 canvas 必须与 536×536rpx 方形舞台完全重合
      if (live.canvas && (!approx(live.canvas.rect.w, 536 * R, 0.8) || !approx(live.canvas.rect.h, 536 * R, 0.8))) rowFail(`实时 canvas 尺寸=${live.canvas.rect.w}x${live.canvas.rect.h}，应=${r2(536 * R)}x${r2(536 * R)}`)
      if (live.canvas && live.stage && (!approx(live.canvas.rect.x, live.stage.x, 1) || !approx(live.canvas.rect.y, live.stage.y, 1) || !approx(live.canvas.rect.w, live.stage.w, 1) || !approx(live.canvas.rect.h, live.stage.h, 1))) rowFail(`实时 canvas 未与舞台重合 canvas=${JSON.stringify(live.canvas.rect)} stage=${JSON.stringify(live.stage)}`)

      if (first) {
        // 开关关闭：回到静态图，释放上下文（槽位 DOM 保留但移除 is-ready）
        await page.locator('.collection-live-toggle').click()
        await page.waitForFunction(() => {
          const canvas = document.querySelector('.collection-detail canvas')
          const slot = document.querySelector('.collection-detail .collection-live-slot')
          return !canvas && Boolean(slot) && !slot.classList.contains('is-ready')
        }, null, { timeout: 5000, polling: 100 })
        await sleep(300)
        const off = await readLive()
        row.toggleOff = off
        if (off.canvases !== 0 || off.toggleText.includes('关闭')) rowFail(`关闭开关后仍残留 canvas/文案 ${off.canvases}/${off.toggleText}`)
        if (off.ctx.lost - ctxBefore.lost !== 1) rowFail(`关闭开关释放上下文次数=${off.ctx.lost - ctxBefore.lost}，应为 1`)
        if (off.staticImg && off.staticImg.display === 'none') rowFail('关闭开关后静态图未恢复')
        // 再开一次，然后直接关闭弹层释放
        await page.locator('.collection-live-toggle').click()
        await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail canvas') && window.__collection3dDebug && window.__collection3dDebug()?.render?.triangles > 0), null, { timeout: 20000, polling: 100 })
        await sleep(200)
        const again = await readLive()
        row.toggleAgain = { canvases: again.canvases, ctx: again.ctx, glbDelta: collectionGlbUrls().length - glbBefore }
        if (again.canvases !== 1 || again.ctx.created - ctxBefore.created !== 2) rowFail(`二次开启异常 canvas=${again.canvases} created=${again.ctx.created - ctxBefore.created}`)
        first = false
      }
      const lostBeforeClose = (await page.evaluate(() => window.__ctxStats.lost))
      await closeDetail()
      const afterClose = await page.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats } }))
      row.afterClose = afterClose
      if (afterClose.canvases !== 0 || afterClose.slots !== 0) rowFail(`关闭弹层后残留 canvas/槽位 ${afterClose.canvases}/${afterClose.slots}`)
      if (afterClose.ctx.lost !== lostBeforeClose + 1) rowFail(`关闭弹层释放上下文次数=${afterClose.ctx.lost - lostBeforeClose}，应为 1`)
      check: {
        if (row.failures.length) result.live.push(row)
        else result.live.push(row)
      }
    }

    // ---------- 未获得详情：大厚卡 + 通用星印 + 残片进度/兑换按钮，无实时 3D ----------
    {
      const glbBeforeLocked = collectionGlbUrls().length
      await page.evaluate(() => {
        const section = [...document.querySelectorAll('.collection-section')].find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === '历史')
        const cells = [...section.querySelectorAll('.collection-cell')]
        cells[1].click()
      })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000, polling: 80 })
      await page.waitForFunction(() => {
        const img = document.querySelector('.collection-detail .collection-object-image img')
        return Boolean(img && img.complete && img.naturalWidth > 0)
      }, null, { timeout: 10000, polling: 100 })
      await sleep(200)
      const lockedInfo = await page.evaluate((realName) => {
        const modal = document.querySelector('.collection-detail')
        const img = modal.querySelector('.collection-object-image img')
        return {
          name: (modal.querySelector('.collection-detail-name')?.textContent || '').trim(),
          meta: (modal.querySelector('.collection-detail-meta')?.textContent || '').trim(),
          intro: (modal.querySelector('.collection-detail-intro')?.textContent || '').trim(),
          frags: (modal.querySelector('.collection-detail-frags')?.textContent || '').trim(),
          actionButtons: [...modal.querySelectorAll('.collection-detail-actions .collection-detail-btn')].map((b) => (b.textContent || '').trim()),
          toggle: modal.querySelectorAll('.collection-live-toggle').length,
          slot: modal.querySelectorAll('.collection-live-slot').length,
          canvases: document.querySelectorAll('canvas').length,
          lockedClass: modal.classList.contains('is-locked'),
          img: img ? { src: img.getAttribute('src'), nw: img.naturalWidth, nh: img.naturalHeight } : null,
          hasRealName: modal.innerText.includes(realName),
          text: modal.innerText.replace(/\s+/g, ' ').slice(0, 300)
        }
      }, ITEM_BY_ID['his-002'].name)
      const lockedCard = await readDetailCard()
      const lockedFails = checkDetailCard(lockedCard)
      const lockedCheck = (ok, msg) => { if (!ok) lockedFails.push(msg) }
      lockedCheck(lockedInfo.lockedClass, '未获得详情缺少 is-locked 风格')
      lockedCheck(lockedInfo.name === '未发现', `未获得详情名称=${lockedInfo.name}`)
      lockedCheck(lockedInfo.img && lockedInfo.img.src.includes('/assets/rendered/locked.webp') && lockedInfo.img.nw === 512, `未获得详情不是通用星印 512: ${JSON.stringify(lockedInfo.img)}`)
      lockedCheck(!lockedInfo.hasRealName, '未获得详情泄露真实藏品名称')
      lockedCheck(lockedInfo.toggle === 0 && lockedInfo.slot === 0 && lockedInfo.canvases === 0, `未获得详情不应有实时 3D: toggle=${lockedInfo.toggle} slot=${lockedInfo.slot} canvas=${lockedInfo.canvases}`)
      lockedCheck(lockedInfo.meta.includes('历史') && lockedInfo.meta.includes('普通'), `未获得详情元信息=${lockedInfo.meta}`)
      lockedCheck(lockedInfo.intro.includes('尚未发现'), `未获得详情简介=${lockedInfo.intro}`)
      lockedCheck(lockedInfo.frags.includes('专属残片') && lockedInfo.frags.includes('通用残片'), `残片进度=${lockedInfo.frags}`)
      lockedCheck(lockedInfo.actionButtons.length === 3 && lockedInfo.actionButtons.some((t) => t.includes('专属兑换')), `兑换按钮=${JSON.stringify(lockedInfo.actionButtons)}`)
      lockedCheck(collectionGlbUrls().length === glbBeforeLocked, '未获得详情打开了 GLB')
      await page.screenshot({ path: shot('detail-locked') })
      await page.evaluate(() => { const mask = document.querySelector('.collection-mask'); if (mask) mask.click() })
      await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000, polling: 80 })
      await sleep(200)
      result.lockedDetail = { info: lockedInfo, card: lockedCard, failures: lockedFails }
      if (lockedFails.length) fail('lockedDetail', lockedFails.join('; '))
    }

    const afterAll = await page.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats } }))
    result.requests.afterLive = {
      glb: collectionGlbUrls().length,
      detail768: requests.filter((u) => u.includes('/images/detail-768/')).length,
      glbUrls: collectionGlbUrls().map((u) => u.split('/').pop())
    }
    result.checks.afterAllReleased = afterAll.canvases === 0 && afterAll.slots === 0 && afterAll.ctx.created === afterAll.ctx.lost && afterAll.ctx.created === 5
    result.checks.detailCard = !result.live.some((row) => row.failures.some((f) => /大厚卡|正面|外壳|纸坯|底部厚度|开窗|方形舞台|舞台横向|舞台纵向|弹层越界|实时 canvas 尺寸|实时 canvas 未与舞台/.test(f)))
    result.checks.lockedDetail = Boolean(result.lockedDetail && result.lockedDetail.failures.length === 0)
    if (!result.checks.afterAllReleased) fail('release', `全部关闭后上下文未完全释放 ${JSON.stringify(afterAll)}`)
  } catch (error) {
    fail('run', String(error && error.stack || error).slice(0, 500))
  } finally {
    await ctx.close().catch(() => {})
  }
  return result
}

const server = await startServer()
const browser = await chromium.launch({
  executablePath: '/opt/google/chrome/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
})
const results = []
try {
  for (const vp of VIEWPORTS) {
    const res = await runViewport(browser, vp)
    results.push(res)
    process.stdout.write(`[collection] ${vp.name} dpr=${vp.dpr} failures=${res.failures.length}\n`)
    for (const [key, ok] of Object.entries(res.checks)) {
      process.stdout.write(`  ${ok ? 'OK' : 'FAIL'} ${key}\n`)
    }
    for (const row of res.live) {
      const d = row.live && row.live.debug
      const s = row.live && row.live.sample
      process.stdout.write(`  live ${row.id} ${row.failures.length ? 'FAIL' : 'OK'} canvas=${row.live?.canvas?.rect?.w}x${row.live?.canvas?.rect?.h} attr=${row.live?.canvas?.attrW}x${row.live?.canvas?.attrH} bounds=${JSON.stringify(d?.modelBounds?.size)} ndc=${JSON.stringify(d?.ndc && { minX: d.ndc.minX, maxX: d.ndc.maxX, minY: d.ndc.minY, maxY: d.ndc.maxY })} pixels=${s?.nonEmptyRatio}/${s?.avgLuminance}\n`)
    }
    for (const f of res.failures) process.stdout.write(`  ! ${f}\n`)
    if (res.consoleErrors.length) process.stdout.write(`  consoleErrors=${JSON.stringify(res.consoleErrors.slice(0, 5))}\n`)
  }
  fs.writeFileSync(path.join(__dirname, `collection-small-results-${TAG}.json`), JSON.stringify({ generatedAt: new Date().toISOString(), site: SITE, results }, null, 2))
} finally {
  await browser.close().catch(() => {})
  server.kill()
}
const failed = results.reduce((n, r) => n + r.failures.length, 0)
process.stdout.write(`[collection] total failures=${failed}\n`)
process.exit(failed ? 1 : 0)
