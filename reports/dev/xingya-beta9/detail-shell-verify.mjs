/**
 * 详情页厚卡改回原版（440×640rpx 倾斜厚卡）验证脚本。
 * 覆盖 430×932、375×812 两个视口 × DPR2/DPR3：
 * A. 列表小厚卡 / 100 件映射 / 懒加载 / 未获得星印回归（应保持不动）
 * B. 详情原版厚卡几何：外层 572×827、卡面 440×640、透视 2500rpx、固定 7°/−22°、
 *    8 层纸坯（每层 X +1.14 / Y +1.58 / Z −1.88rpx）、开窗 386×324 圆角 21、
 *    舞台 236×236、卡内学科/稀有度/名称/编号单行省略且字号 ≥20rpx、卡下简介/残片/按钮
 * C. 倾斜后不裁切、弹层可滚动、实时 canvas 与舞台重合、开关/关闭/二次开启释放
 * D. 未获得灰调卡面 + 通用星印 + 残片/兑换、无实时 3D、不泄露真名/编号
 * 截图输出：detail-shell-v1-shots/v1-{视口}-dpr{DPR}-{list|detail-static|detail-live|detail-locked}.png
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
const PORT = Number(args.port || 8965)
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, 'detail-shell-v1-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const OWNED = ['his-001', 'his-005', 'his-009', 'che-020']
const LIVE_ITEMS = ['his-001', 'his-005', 'his-009', 'che-020']
const ITEM_BY_ID = Object.fromEntries(COLLECTIBLES.map((item) => [item.id, item]))
const RARITY_LABEL = (rarity) => (COLLECT_RARITIES[rarity] && COLLECT_RARITIES[rarity].label) || rarity
const VIEWPORTS = [
  { name: '430x932', width: 430, height: 932, dpr: 2 },
  { name: '430x932', width: 430, height: 932, dpr: 3 },
  { name: '375x812', width: 375, height: 812, dpr: 2 },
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

async function runProfile(browser, vp) {
  const R = vp.width / 750
  const tag = `${vp.name}-dpr${vp.dpr}`
  const result = {
    profile: tag, viewport: vp.name, dpr: vp.dpr, rpxPx: r2(R),
    checks: {}, layout: {}, live: [], lockedDetail: null, scroll: null,
    failures: [], consoleErrors: [], requests: {}
  }
  const fail = (key, detail) => { result.failures.push(`${key}: ${detail}`) }
  const shot = (name) => path.join(SHOTS, `v1-${tag}-${name}.png`)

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

    // ---------- A. 列表回归：无顶部大卡、列表零 canvas ----------
    const top = await page.evaluate(() => ({
      showcase: document.querySelectorAll('.collection-showcase, .showcase-grid, .card-object').length,
      textHasShowcase: document.body.innerText.includes('3D 藏品陈列'),
      canvases: document.querySelectorAll('canvas').length,
      liveSlots: document.querySelectorAll('.collection-live-slot').length
    }))
    result.checks.listNoShowcase = top.showcase === 0 && !top.textHasShowcase
    result.checks.listNoCanvas = top.canvases === 0 && top.liveSlots === 0
    if (!result.checks.listNoShowcase) fail('listShowcase', `仍存在大卡区域 ${JSON.stringify(top)}`)
    if (!result.checks.listNoCanvas) fail('listCanvas', `列表出现 canvas/live-slot ${JSON.stringify(top)}`)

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

    const lazyBefore = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.collection-cell')]
      const sections = [...document.querySelectorAll('.collection-section')]
      const chem = sections.find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === '化学')
      const chemCells = chem ? [...chem.querySelectorAll('.collection-cell')] : []
      const loaded = (list) => list.filter((c) => c.querySelector('.collection-object-image img')).length
      return { cells: cells.length, loaded: loaded(cells), chemCells: chemCells.length, chemLoaded: loaded(chemCells) }
    })
    result.checks.lazyInitial = lazyBefore.loaded > 0 && lazyBefore.loaded < lazyBefore.cells && lazyBefore.chemLoaded === 0
    result.lazy = { before: lazyBefore, after: null }
    if (!result.checks.lazyInitial) fail('lazy', `懒加载初始状态异常 ${JSON.stringify(lazyBefore)}`)

    for (const subject of ['历史', '地理', '道德与法治', '生物', '化学']) {
      const scrolled = await page.evaluate((name) => {
        const section = [...document.querySelectorAll('.collection-section')].find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === name)
        if (!section) return false
        section.scrollIntoView({ block: 'start' })
        return true
      }, subject)
      if (!scrolled) { fail('section', `找不到学科 ${subject}`); continue }
      await sleep(200)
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

    await page.evaluate(() => window.scrollTo(0, 0))
    await sleep(300)
    await page.screenshot({ path: shot('list') })

    // 列表布局断言（与改造前一致）
    const listInfo = await page.evaluate(() => {
      const px = (v) => Math.round(parseFloat(v) * 100) / 100
      const rect = (el) => { const r = el.getBoundingClientRect(); return { x: px(r.x), y: px(r.y), w: px(r.width), h: px(r.height), right: px(r.right), bottom: px(r.bottom) } }
      const style = (el) => getComputedStyle(el)
      const cells = [...document.querySelectorAll('.collection-cell')]
      const first = cells[0]
      const rows = []
      const seenY = new Set()
      for (const cell of cells) {
        const key = Math.round(cell.getBoundingClientRect().y)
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
      const allCards = cells.map((c) => {
        const sc = c.querySelector('.small-card')
        const scRect = sc ? sc.getBoundingClientRect() : null
        const ownImg = c.querySelector('.collection-object-image img')
        return {
          text: c.innerText.trim(),
          locked: c.classList.contains('is-locked'),
          name: c.querySelector('.collection-name')?.textContent?.trim() || '',
          rarity: c.querySelector('.collection-rarity')?.textContent?.trim() || '',
          aria: sc ? sc.getAttribute('aria-label') : '',
          cardRect: scRect ? { w: px(scRect.width), h: px(scRect.height) } : null,
          img: ownImg ? { src: ownImg.getAttribute('src') || '', nw: ownImg.naturalWidth, complete: ownImg.complete } : null,
          canvases: c.querySelectorAll('canvas').length
        }
      })
      return {
        count: cells.length,
        firstRow: firstRow.map((x) => x.rect),
        rowCount: rows.length,
        rowGap: px(rows[1] - rows[0] - cellRect.h),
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
    const expList = {
      cardW: 124.4 * R, cardH: 140 * R, faceH: 136 * R, winW: 108.4 * R, winH: 112 * R,
      radiusFace: 15 * R, radiusWin: 10 * R, winOffX: 8 * R, winOffY: 12 * R,
      thickness: 4 * R, nameFont: 24 * R, nameLine: 30 * R, rarityFont: 22 * R, rarityLine: 28 * R,
      cellH: 206 * R, rowGap: 12 * R, sheetOffsets: [1.33 * R, 2.67 * R, 4 * R]
    }
    const layoutChecks = [
      ['五列', listInfo.firstRow.length === 5 && listInfo.rowCount === 20],
      ['卡宽124.4rpx', approx(listInfo.cardRect.w, expList.cardW, 0.8)],
      ['正面高136rpx', approx(listInfo.faceRect.h, expList.faceH, 0.8)],
      ['含厚140rpx', approx(listInfo.cardRect.h, expList.cardH, 0.8)],
      ['开窗108.4x112rpx', approx(listInfo.winRect.w, expList.winW, 0.8) && approx(listInfo.winRect.h, expList.winH, 0.8)],
      ['开窗居中', approx(listInfo.winOffsetX, expList.winOffX, 0.8) && approx(listInfo.winOffsetY, expList.winOffY, 0.8)],
      ['三层纸坯', listInfo.sheets === 3],
      ['纸坯厚度4rpx', approx(listInfo.thickness, expList.thickness, 0.6)],
      ['纸坯层偏移', listInfo.sheetRects.every((r, i) => approx(r.bottom - listInfo.faceRect.bottom, expList.sheetOffsets[i], 0.6))],
      ['外壳圆角15rpx', approx(listInfo.faceRadius, expList.radiusFace, 0.4)],
      ['开窗圆角10rpx', approx(listInfo.winRadius, expList.radiusWin, 0.4)],
      ['名称24/30rpx', approx(listInfo.nameFont, expList.nameFont, 0.4) && approx(listInfo.nameLine, expList.nameLine, 0.5)],
      ['名称单行省略', listInfo.nameWhiteSpace === 'nowrap' && listInfo.nameOverflow === 'hidden' && listInfo.nameEllipsis === 'ellipsis'],
      ['品质22/28rpx', approx(listInfo.rarityFont, expList.rarityFont, 0.4) && approx(listInfo.rarityLine, expList.rarityLine, 0.5)],
      ['整格约206rpx', approx(listInfo.cellRect.h, expList.cellH, 1.2)],
      ['行距12rpx', approx(listInfo.rowGap, expList.rowGap, 0.8)],
      ['五列列距均衡', listInfo.firstRow.length === 5 && listInfo.firstRow.slice(1).every((x, i) => approx(x.x - listInfo.firstRow[i].x - listInfo.firstRow[i].w, listInfo.firstRow[1].x - listInfo.firstRow[0].x - listInfo.firstRow[0].w, 0.8) && x.x - listInfo.firstRow[i].x - listInfo.firstRow[i].w > 0)]
    ]
    for (const [key, ok] of layoutChecks) if (!ok) fail('listLayout', `${key} 不符`)
    result.checks.listLayout = layoutChecks.every(([, ok]) => ok)
    result.layout.list = { expected: Object.fromEntries(Object.entries(expList).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v.map(r2)])), actual: { cardW: listInfo.cardRect.w, cardH: listInfo.cardRect.h, faceH: listInfo.faceRect.h, winW: listInfo.winRect.w, winH: listInfo.winRect.h, thickness: listInfo.thickness, nameFont: listInfo.nameFont, rarityFont: listInfo.rarityFont, rowCount: listInfo.rowCount, firstRowCount: listInfo.firstRow.length } }

    const listCells = listInfo.cards
    const ownedCells = listCells.filter((c) => c.name !== '未发现')
    const lockedCells = listCells.filter((c) => c.name === '未发现')
    result.checks.listOwnedCells = ownedCells.length === OWNED.length
    if (!result.checks.listOwnedCells) fail('listOwned', `拥有格数量 ${ownedCells.length}/${OWNED.length}`)
    for (const id of OWNED) {
      const item = ITEM_BY_ID[id]
      const cell = ownedCells.find((c) => c.name === item.name)
      if (!cell) { fail('listOwned', `未找到拥有藏品 ${item.name}`); continue }
      if (cell.locked) fail('listOwned', `${item.name} 错误标记 locked`)
      if (cell.rarity !== RARITY_LABEL(item.rarity)) fail('listOwned', `${item.name} 品质 ${cell.rarity} != ${RARITY_LABEL(item.rarity)}`)
      if (!cell.img || !cell.img.src.includes(`/images/list-256/${id}.webp`)) fail('listImage256', `${item.name} 列表图不是 list-256: ${cell.img && cell.img.src}`)
      else if (cell.img.nw !== 256) fail('listImage256', `${item.name} naturalWidth=${cell.img.nw}`)
    }
    const lockedSrcs = new Set(lockedCells.map((c) => c.img && c.img.src))
    result.checks.listLockedStar = lockedCells.length === 96 && lockedSrcs.size === 1 && [...lockedSrcs][0].includes('/assets/list/locked.webp')
    if (!result.checks.listLockedStar) fail('listLocked', `未获得星印不统一 ${JSON.stringify([...lockedSrcs])}`)
    const leaked = lockedCells.filter((c) => /his-\d+|geo-\d+|mor-\d+|bio-\d+|che-\d+/.test(`${c.text} ${c.aria}`) || OWNED.some((id) => c.text.includes(ITEM_BY_ID[id].name)))
    if (leaked.length) fail('listLockedLeak', `未获得泄露名称/编号 ${JSON.stringify(leaked[0])}`)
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
      detail768: requests.filter((u) => u.includes('/images/detail-768/')).length,
      glb: collectionGlbUrls().length,
      locked: requests.filter((u) => u.includes('/assets/list/locked.webp')).length,
      legacyCollect: requests.filter((u) => /\/static\/collect\/(his|geo|mor|bio|che)-\d+\.webp/.test(u)).length,
      lockedRealHits: requests.filter((u) => ['/images/list-256/his-002.webp', '/static/collect/his-002.webp'].some((p) => u.includes(p))).length
    }
    result.requests.list = reqSummary
    result.checks.listOnly256 = reqSummary.list256 === OWNED.length && reqSummary.detail768 === 0 && reqSummary.glb === 0 && reqSummary.legacyCollect === 0 && reqSummary.lockedRealHits === 0
    if (!result.checks.listOnly256) fail('listImages', `列表请求异常 ${JSON.stringify(reqSummary)}`)

    // ---------- B. 详情原版厚卡几何与实时 3D ----------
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
      await page.locator('.collection-detail .collection-detail-btn').first().click()
      await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000, polling: 80 })
      await sleep(350)
    }

    const readDetailCard = async () => page.evaluate((rpx) => {
      const modal = document.querySelector('.collection-detail')
      const card = modal.querySelector('.collection-detail-card')
      const scene = modal.querySelector('.cd-scene')
      const rotor = modal.querySelector('.cd-rotor')
      const face = modal.querySelector('.cd-face')
      const shadow = modal.querySelector('.cd-ground-shadow')
      const win = modal.querySelector('.cd-window')
      const stage = modal.querySelector('.collection-detail-img')
      const img = stage.querySelector('img')
      const objWrap = stage.querySelector('.collection-object-image')
      const sheets = [...modal.querySelectorAll('.cd-sheet')]
      const name = modal.querySelector('.cd-name')
      const subject = modal.querySelector('.cd-subject')
      const rarity = modal.querySelector('.cd-rarity')
      const titleMark = modal.querySelector('.cd-title-mark')
      const bottomRarity = modal.querySelector('.cd-bottom-rarity')
      const serial = modal.querySelector('.cd-serial')
      const emboss = modal.querySelector('.cd-win-emboss')
      const grid = modal.querySelector('.cd-win-grid')
      const sun = modal.querySelector('.cd-win-sun')
      const px = (v) => Math.round(parseFloat(v) * 100) / 100
      const rect = (el) => { const r = el.getBoundingClientRect(); return { x: px(r.x), y: px(r.y), w: px(r.width), h: px(r.height), right: px(r.right), bottom: px(r.bottom), cx: px(r.x + r.width / 2), cy: px(r.y + r.height / 2) } }
      const cs = (el) => getComputedStyle(el)
      const parse3d = (value) => {
        const m = /^matrix3d\((.+)\)$/.exec(value || '')
        if (!m) return null
        const v = m[1].split(',').map(Number)
        return { tx: v[12], ty: v[13], tz: v[14] }
      }
      const probe = document.createElement('div')
      probe.style.position = 'absolute'
      probe.style.visibility = 'hidden'
      probe.style.transform = 'rotateX(7deg) rotateY(-22deg) rotateZ(0deg)'
      document.body.appendChild(probe)
      const rotorReference = getComputedStyle(probe).transform
      probe.remove()
      const textEls = [...modal.querySelectorAll('.cd-face *')].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
      const faceRects = [rect(face), ...sheets.map(rect)]
      return {
        rpx,
        viewport: { w: innerWidth, h: innerHeight },
        modal: {
          rect: rect(modal),
          overflowY: cs(modal).overflowY,
          overflowX: cs(modal).overflowX,
          clientW: modal.clientWidth,
          clientH: modal.clientHeight,
          scrollW: modal.scrollWidth,
          scrollH: modal.scrollHeight,
          maxH: cs(modal).maxHeight,
          paddingLeft: px(cs(modal).paddingLeft),
          paddingRight: px(cs(modal).paddingRight),
          isLocked: modal.classList.contains('is-locked')
        },
        card: {
          rect: rect(card),
          offsetW: card.offsetWidth,
          offsetH: card.offsetHeight,
          overflow: cs(card).overflow,
          w: parseFloat(cs(card).width),
          h: parseFloat(cs(card).height)
        },
        scene: {
          rect: rect(scene),
          perspective: parseFloat(cs(scene).perspective),
          origin: cs(scene).perspectiveOrigin
        },
        rotor: {
          rect: rect(rotor),
          offsetW: rotor.offsetWidth,
          offsetH: rotor.offsetHeight,
          transform: cs(rotor).transform,
          rotorReference,
          transformStyle: cs(rotor).transformStyle,
          transformOrigin: cs(rotor).transformOrigin
        },
        face: {
          rect: rect(face),
          offsetW: face.offsetWidth,
          offsetH: face.offsetHeight,
          radius: px(cs(face).borderTopLeftRadius),
          borderWidth: px(cs(face).borderTopWidth),
          borderColor: cs(face).borderTopColor,
          transformTranslation: parse3d(cs(face).transform),
          backgroundImage: cs(face).backgroundImage,
          boxShadow: cs(face).boxShadow,
          overflow: cs(face).overflow
        },
        sheets: sheets.map((s, index) => ({
          index: index + 1,
          rect: rect(s),
          offsetW: s.offsetWidth,
          offsetH: s.offsetHeight,
          radius: px(cs(s).borderTopLeftRadius),
          borderWidth: px(cs(s).borderTopWidth),
          translate: parse3d(cs(s).transform),
          iVar: s.style.getPropertyValue('--i')
        })),
        shadow: { rect: rect(shadow) },
        visual: {
          left: Math.min(...faceRects.map((r) => r.x)),
          top: Math.min(...faceRects.map((r) => r.y)),
          right: Math.max(...faceRects.map((r) => r.right)),
          bottom: Math.max(...faceRects.map((r) => r.bottom)),
          faceRight: rect(face).right,
          faceBottom: rect(face).bottom
        },
        win: {
          rect: rect(win),
          offsetW: win.offsetWidth,
          offsetH: win.offsetHeight,
          clientW: win.clientWidth,
          clientH: win.clientHeight,
          radius: px(cs(win).borderTopLeftRadius),
          borderWidth: px(cs(win).borderTopWidth),
          borderColor: cs(win).borderTopColor,
          backgroundImage: cs(win).backgroundImage,
          boxShadow: cs(win).boxShadow,
          offsetLeft: win.offsetLeft,
          offsetTop: win.offsetTop,
          offsetParentClass: win.offsetParent ? win.offsetParent.className : ''
        },
        stage: {
          rect: rect(stage),
          offsetW: stage.offsetWidth,
          offsetH: stage.offsetHeight,
          clientW: stage.clientWidth,
          clientH: stage.clientHeight,
          computedW: parseFloat(cs(stage).width),
          computedH: parseFloat(cs(stage).height)
        },
        img: img ? {
          rect: rect(img),
          nw: img.naturalWidth,
          nh: img.naturalHeight,
          complete: img.complete,
          src: img.getAttribute('src') || '',
          wrapRect: objWrap ? rect(objWrap) : null,
          wrapOpacity: objWrap ? cs(objWrap).opacity : null,
          wrapFilter: objWrap ? cs(objWrap).filter : null,
          wrapDisplay: objWrap ? cs(objWrap).display : null
        } : null,
        text: {
          subject: (subject?.textContent || '').trim(),
          subjectFont: px(parseFloat(cs(subject).fontSize) / rpx),
          rarity: (rarity?.textContent || '').trim(),
          rarityFont: px(parseFloat(cs(rarity).fontSize) / rpx),
          name: (name?.textContent || '').trim(),
          nameFont: px(parseFloat(cs(name).fontSize) / rpx),
          nameLine: px(parseFloat(cs(name).lineHeight) / rpx),
          nameWhiteSpace: cs(name).whiteSpace,
          nameOverflow: cs(name).overflow,
          nameEllipsis: cs(name).textOverflow,
          nameColor: cs(name).color,
          nameRect: rect(name),
          titleMark: (titleMark?.textContent || '').trim(),
          bottomRarity: (bottomRarity?.textContent || '').trim(),
          bottomFont: px(parseFloat(cs(bottomRarity).fontSize) / rpx),
          serial: (serial?.textContent || '').trim(),
          serialFont: px(parseFloat(cs(serial).fontSize) / rpx),
          serialAriaHidden: serial ? serial.getAttribute('aria-hidden') : null,
          cardText: (modal.querySelector('.cd-face')?.innerText || '').replace(/\s+/g, ' ').trim(),
          modalText: modal.innerText.replace(/\s+/g, ' ').trim(),
          modalHtml: modal.innerHTML,
          fontSizes: textEls.map((el) => ({
            text: (el.textContent || '').trim().slice(0, 10),
            rpx: px(parseFloat(cs(el).fontSize) / rpx)
          }))
        },
        lockedStyles: {
          gridOpacity: Number(cs(grid).opacity),
          sunOpacity: Number(cs(sun).opacity),
          embossOpacity: Number(cs(emboss).opacity),
          embossColor: cs(emboss).color
        }
      }
    }, R)

    const checkDetailGeometry = (info, { locked = false } = {}) => {
      const msgs = []
      const check = (ok, msg) => { if (!ok) msgs.push(msg) }
      const m = info.modal
      const c = info.card
      // 弹层：视口内、可纵向滚动、横向不溢出
      check(m.rect.x >= -0.5 && m.rect.y >= -0.5 && m.rect.right <= info.viewport.w + 0.5 && m.rect.bottom <= info.viewport.h + 0.5, `弹层越界 ${JSON.stringify(m.rect)} 视口=${JSON.stringify(info.viewport)}`)
      check(m.overflowY === 'auto', `弹层 overflow-y=${m.overflowY}，应为 auto`)
      check(m.scrollW <= m.clientW + 1, `弹层横向溢出 scrollW=${m.scrollW} > clientW=${m.clientW}`)
      check(approx(m.rect.w, 596 * R, 1) || approx(m.rect.w, Math.min(596 * R, vp.width - 16 * R), 1), `弹层宽=${m.rect.w}，应≈${r2(596 * R)}`)
      // 外层容器 572×827rpx，且完整在弹层内（左右各留 12rpx 内边距）
      check(approx(c.offsetW, 572 * R, 1) && approx(c.rect.w, 572 * R, 0.9), `外层宽=${c.offsetW}/${c.rect.w}，应=${r2(572 * R)}`)
      check(approx(c.offsetH, 827 * R, 1) && approx(c.rect.h, 827 * R, 0.9), `外层高=${c.offsetH}/${c.rect.h}，应=${r2(827 * R)}`)
      check(approx(c.rect.x - m.rect.x, 12 * R, 1) && approx(m.rect.right - c.rect.right, 12 * R, 1), `外层未在弹层水平居中留白 12rpx: 左${r2(c.rect.x - m.rect.x)} 右${r2(m.rect.right - c.rect.right)}`)
      check(c.rect.x >= 0 && c.rect.right <= info.viewport.w + 0.5, `外层超出视口 ${JSON.stringify(c.rect)}`)
      check(c.overflow === 'visible', `外层 overflow=${c.overflow}，倾斜投影可能被裁`)
      // 场景透视 2500rpx，origin 50% 42%
      check(approx(info.scene.perspective, 2500 * R, 1), `perspective=${info.scene.perspective}，应=${r2(2500 * R)}`)
      const originParts = info.scene.origin.split(' ').map(parseFloat)
      check(originParts.length === 2 && approx(originParts[0], 0.5 * c.rect.w, 0.6) && approx(originParts[1], 0.42 * c.rect.h, 0.6), `perspective-origin=${info.scene.origin}，应≈(${r2(0.5 * c.rect.w)}, ${r2(0.42 * c.rect.h)})`)
      // 固定机位 rotateX(7deg) rotateY(-22deg) rotateZ(0)
      check(info.rotor.transform === info.rotor.rotorReference, `rotor transform=${info.rotor.transform}，应=${info.rotor.rotorReference}`)
      check(info.rotor.transformStyle === 'preserve-3d', `rotor transform-style=${info.rotor.transformStyle}`)
      check(approx(info.rotor.offsetW, 440 * R, 1) && approx(info.rotor.offsetH, 640 * R, 1), `rotor 尺寸=${info.rotor.offsetW}x${info.rotor.offsetH}，应=${r2(440 * R)}x${r2(640 * R)}`)
      const originXY = info.rotor.transformOrigin.split(' ').map(parseFloat)
      check(originXY.length === 2 && approx(originXY[0], 220 * R, 0.6) && approx(originXY[1], 320 * R, 0.6), `rotor origin=${info.rotor.transformOrigin}，应=(${r2(220 * R)}, ${r2(320 * R)})`)
      // 卡面 440×640、圆角 40、边框 2
      const f = info.face
      check(approx(f.offsetW, 440 * R, 1) && approx(f.offsetH, 640 * R, 1), `卡面=${f.offsetW}x${f.offsetH}，应=${r2(440 * R)}x${r2(640 * R)}`)
      check(approx(f.radius, 40 * R, 0.5), `卡面圆角=${f.radius}，应=${r2(40 * R)}`)
      check(approx(f.borderWidth, 2 * R, 0.2), `卡面边框=${f.borderWidth}，应=${r2(2 * R)}`)
      check(f.overflow === 'hidden', `卡面 overflow=${f.overflow}`)
      check(f.transformTranslation && approx(f.transformTranslation.tx, 0, 0.05) && approx(f.transformTranslation.ty, 0, 0.05) && approx(f.transformTranslation.tz, 1.76 * R, 0.06), `卡面 translateZ=${JSON.stringify(f.transformTranslation)}，应=1.76rpx(${r2(1.76 * R)})`)
      check(f.borderColor.includes(locked ? '112, 112, 101' : '91, 72, 45'), `卡面边框色=${f.borderColor}`)
      // 8 层纸坯
      check(info.sheets.length === 8, `纸坯层数=${info.sheets.length}，应=8`)
      check(info.sheets.every((s, i) => s.iVar === String(i + 1)), `纸坯 --i 序列=${info.sheets.map((s) => s.iVar).join(',')}`)
      check(info.sheets.every((s) => approx(s.offsetW, 440 * R, 1) && approx(s.offsetH, 640 * R, 1)), `纸坯尺寸异常 ${info.sheets.map((s) => `${s.offsetW}x${s.offsetH}`).join(',')}`)
      check(info.sheets.every((s) => approx(s.radius, 40 * R, 0.5) && approx(s.borderWidth, 2 * R, 0.2)), `纸坯圆角/边框异常`)
      info.sheets.forEach((s) => {
        const i = s.index
        if (!s.translate) { check(false, `纸坯 ${i} transform 无法解析`); return }
        check(approx(s.translate.tx, i * 1.14 * R, 0.06), `纸坯 ${i} X=${s.translate.tx}，应=${r2(i * 1.14 * R)}`)
        check(approx(s.translate.ty, i * 1.58 * R, 0.06), `纸坯 ${i} Y=${s.translate.ty}，应=${r2(i * 1.58 * R)}`)
        check(approx(s.translate.tz, -i * 1.88 * R, 0.06), `纸坯 ${i} Z=${s.translate.tz}，应=${r2(-i * 1.88 * R)}`)
      })
      // 倾斜后不裁切：卡面/纸坯/投影/rotor 的轴对齐包围盒都落在外层 572×827 预留框内
      const cr = c.rect
      const inOuter = (r, name, tol = 1.5) => check(r.x >= cr.x - tol && r.right <= cr.right + tol && r.y >= cr.y - tol && r.bottom <= cr.bottom + tol, `${name} 超出外层预留框 ${JSON.stringify(r)} 外层=${JSON.stringify(cr)}`)
      inOuter(info.face.rect, '卡面')
      info.sheets.forEach((s) => inOuter(s.rect, `纸坯${s.index}`))
      inOuter(info.rotor.rect, 'rotor')
      inOuter(info.shadow.rect, '地面投影', 2)
      const v = info.visual
      check(v.left >= cr.x - 1.5 && v.right <= cr.right + 1.5 && v.top >= cr.y - 1.5 && v.bottom <= cr.bottom + 1.5, `卡面+纸坯总包围盒超出外层 ${JSON.stringify(v)} 外层=${JSON.stringify(cr)}`)
      // 纸坯确实在右侧和下侧露出（厚度可见）
      check(v.right > v.faceRight + 1, `右侧纸边未露出 right=${v.right} faceRight=${v.faceRight}`)
      check(v.bottom > v.faceBottom + 1, `下侧纸边未露出 bottom=${v.bottom} faceBottom=${v.faceBottom}`)
      // 开窗 386×324、圆角 21、边框 2
      const w = info.win
      check(approx(w.offsetW, 386 * R, 1) && approx(w.offsetH, 324 * R, 1), `开窗=${w.offsetW}x${w.offsetH}，应=${r2(386 * R)}x${r2(324 * R)}`)
      check(approx(w.radius, 21 * R, 0.5), `开窗圆角=${w.radius}，应=${r2(21 * R)}`)
      check(approx(w.borderWidth, 2 * R, 0.2), `开窗边框=${w.borderWidth}，应=${r2(2 * R)}`)
      check(w.offsetParentClass.includes('cd-face'), `开窗 offsetParent=${w.offsetParentClass}`)
      check(approx(w.offsetLeft / R, 25, 1.5), `开窗左内距=${w.offsetLeft}px(${r2(w.offsetLeft / R)}rpx)，应≈25rpx（含边框共 27rpx）`)
      check(w.offsetTop > 0 && w.offsetTop < 110 * R, `开窗上位置异常 ${w.offsetTop}px`)
      check(w.rect.x >= info.face.rect.x - 0.5 && w.rect.right <= info.face.rect.right + 0.5 && w.rect.y >= info.face.rect.y - 0.5 && w.rect.bottom <= info.face.rect.bottom + 0.5, `开窗超出卡面 ${JSON.stringify(w.rect)}`)
      // 舞台 236×236，在开窗内居中不裁切
      const st = info.stage
      check(approx(st.offsetW, 236 * R, 1) && approx(st.offsetH, 236 * R, 1), `舞台=${st.offsetW}x${st.offsetH}，应=${r2(236 * R)}x${r2(236 * R)}`)
      check(approx(st.clientW, 236 * R, 1) && approx(st.clientH, 236 * R, 1), `舞台 client=${st.clientW}x${st.clientH}`)
      check(st.rect.x >= w.rect.x - 0.5 && st.rect.right <= w.rect.right + 0.5 && st.rect.y >= w.rect.y - 0.5 && st.rect.bottom <= w.rect.bottom + 0.5, `舞台超出开窗 ${JSON.stringify(st.rect)}`)
      check(approx(st.rect.cx, w.rect.cx, 3), `舞台横向未居中 stage=${st.rect.cx} win=${w.rect.cx}`)
      // 静态图：已获得 768 / 未获得 512 通用星印，CSS 尺寸与舞台一致
      if (!info.img) {
        check(false, '缺少详情静态图')
      } else {
        if (locked) {
          check(info.img.src.includes('/assets/rendered/locked.webp') && info.img.nw === 512 && info.img.nh === 512, `未获得静态图不是通用星印 512: ${JSON.stringify({ src: info.img.src, nw: info.img.nw })}`)
        } else {
          check(info.img.nw === 768 && info.img.nh === 768 && info.img.complete, `已获得静态图 natural=${info.img.nw}x${info.img.nh}，应=768x768`)
        }
        check(approx(info.img.rect.x, st.rect.x, 1) && approx(info.img.rect.y, st.rect.y, 1) && approx(info.img.rect.w, st.rect.w, 1.5) && approx(info.img.rect.h, st.rect.h, 1.5), `静态图未与舞台重合 img=${JSON.stringify(info.img.rect)} stage=${JSON.stringify(st.rect)}`)
        if (info.img.wrapRect) check(approx(info.img.wrapRect.x, st.rect.x, 1) && approx(info.img.wrapRect.w, st.rect.w, 1.5), '图片容器未铺满舞台')
      }
      // 卡内文字：学科/稀有度/名称/编号，单行省略，全部 ≥20rpx
      const t = info.text
      check(t.subject.length > 0, '卡内缺少学科')
      check(t.rarity.length > 0, '卡内缺少稀有度')
      check(t.name.length > 0, '卡内缺少名称')
      check(t.serial.length > 0, '卡内缺少编号')
      check(t.nameWhiteSpace === 'nowrap' && t.nameOverflow === 'hidden' && t.nameEllipsis === 'ellipsis', `名称单行省略异常 ${t.nameWhiteSpace}/${t.nameOverflow}/${t.nameEllipsis}`)
      check(t.nameFont >= 19.8, `名称字号=${t.nameFont}rpx`)
      check(t.fontSizes.length >= 6, `卡内文字节点不足 ${t.fontSizes.length}`)
      const smallFonts = t.fontSizes.filter((f) => f.rpx < 19.8)
      check(smallFonts.length === 0, `卡内存在 <20rpx 的文字: ${JSON.stringify(smallFonts)}`)
      check(t.serialAriaHidden === 'true', `编号未对读屏隐藏 aria-hidden=${t.serialAriaHidden}`)
      if (locked) {
        check(t.name === '未发现', `未获得名称=${t.name}`)
        check(t.serial === 'NO. ??????', `未获得编号=${t.serial}`)
        check(t.bottomRarity === '未获得', `未获得底部标签=${t.bottomRarity}`)
        check(!t.modalText.includes(ITEM_BY_ID['his-002'].name), '未获得详情泄露真实名称')
        check(!/his-002/i.test(t.modalText) && !/his-002/i.test(t.modalHtml), '未获得详情 DOM 泄露真实 id')
      }
      return msgs
    }

    const readLive = async () => page.evaluate(() => {
      const modal = document.querySelector('.collection-detail')
      const stage = modal.querySelector('.collection-detail-img')
      const slot = modal.querySelector('.collection-live-slot')
      const canvas = modal.querySelector('canvas')
      const px = (v) => Math.round(v * 100) / 100
      const rect = (el) => { const r = el.getBoundingClientRect(); return { x: px(r.x), y: px(r.y), w: px(r.width), h: px(r.height), right: px(r.right), bottom: px(r.bottom) } }
      return {
        canvases: document.querySelectorAll('canvas').length,
        modalCanvases: modal.querySelectorAll('canvas').length,
        slotReady: Boolean(slot && slot.classList.contains('is-ready')),
        slot: slot ? { clientW: slot.clientWidth, clientH: slot.clientHeight, display: getComputedStyle(slot).display, rect: rect(slot) } : null,
        stage: { rect: rect(stage), clientW: stage.clientWidth, clientH: stage.clientHeight, offsetW: stage.offsetWidth, offsetH: stage.offsetHeight },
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
        staticImg: (() => { const img = modal.querySelector('.collection-detail-stage > .collection-object-image') || modal.querySelector('.collection-detail-img .collection-object-image'); return img ? { display: getComputedStyle(img).display } : null })()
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

      // 静态态读取
      const detailCard = await readDetailCard()
      row.detailCard = detailCard
      for (const msg of checkDetailGeometry(detailCard)) rowFail(msg)
      const staticInfo = detailCard
      if (!staticInfo.modal.isLocked) { /* owned */ } else rowFail('已拥有详情被标记 is-locked')
      if (!staticInfo.text.subject.includes(item.subjectName)) rowFail(`卡内学科=${staticInfo.text.subject}，应含${item.subjectName}`)
      if (!staticInfo.text.rarity.includes(RARITY_LABEL(item.rarity))) rowFail(`卡内稀有度=${staticInfo.text.rarity}，应含${RARITY_LABEL(item.rarity)}`)
      if (staticInfo.text.name !== item.name) rowFail(`卡内名称=${staticInfo.text.name}，应=${item.name}`)
      if (staticInfo.text.serial !== `NO. ${id.toUpperCase()}`) rowFail(`卡内编号=${staticInfo.text.serial}，应=NO. ${id.toUpperCase()}`)
      if (!staticInfo.text.bottomRarity.includes(RARITY_LABEL(item.rarity))) rowFail(`卡底稀有度=${staticInfo.text.bottomRarity}`)
      if (!staticInfo.text.cardText.includes('◆')) rowFail('卡内缺少稀有度菱形标记')
      if (staticInfo.modal.scrollH < staticInfo.modal.clientH) {
        rowFail(`弹层内容高度异常 scrollH=${staticInfo.modal.scrollH} < clientH=${staticInfo.modal.clientH}`)
      }
      if (!staticInfo.img || !staticInfo.img.src.includes(`/images/detail-768/${id}.webp`)) rowFail(`详情静态图不是 detail-768/${id}: ${staticInfo.img && staticInfo.img.src}`)
      const toggle0 = await page.evaluate(() => {
        const toggle = document.querySelector('.collection-detail .collection-live-toggle')
        return {
          toggle: toggle ? toggle.textContent.trim() : null,
          canvases: document.querySelectorAll('canvas').length,
          slots: document.querySelectorAll('.collection-live-slot').length
        }
      })
      row.detailBefore = { toggle: toggle0, img: staticInfo.img && { src: staticInfo.img.src, nw: staticInfo.img.nw, nh: staticInfo.img.nh } }
      if (!toggle0.toggle || !toggle0.toggle.includes('实时 3D（实验）')) rowFail(`实验开关文案异常: ${toggle0.toggle}`)
      if (toggle0.canvases !== 0) rowFail(`开关打开前不应有 canvas: ${toggle0.canvases}`)
      if (collectionGlbUrls().length !== glbBefore) rowFail('打开详情静态时不应加载 GLB')
      if (first) await page.screenshot({ path: shot('detail-static') })

      // 开启实验开关
      await page.locator('.collection-detail .collection-live-toggle').click()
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

      const minR = (n) => r2(n * R)
      if (live.canvases !== 1 || live.modalCanvases !== 1) rowFail(`详情画布数量=${live.canvases}/${live.modalCanvases}，应为 1`)
      if (!live.slotReady || !live.slot) rowFail('实时槽位未就绪')
      if (row.glbDelta !== 1) rowFail(`GLB 加载次数=${row.glbDelta}，应为 1`)
      if (row.ctxDelta.created !== 1) rowFail(`WebGL 上下文创建=${row.ctxDelta.created}，应为 1`)
      if (!live.toggleText.includes('关闭实时 3D')) rowFail(`开启后开关文案=${live.toggleText}`)
      if (live.staticImg && live.staticImg.display !== 'none') rowFail(`开启后静态图未隐藏 ${live.staticImg.display}`)
      if (live.debug && live.debug.failed) rowFail('实时查看器 failed=true')
      if (live.debug && live.debug.canvases !== 1) rowFail(`页面总 canvas=${live.debug.canvases}`)
      if (live.canvas && live.slot) {
        // 布局尺寸：236×236rpx
        if (!approx(live.canvas.clientW, 236 * R, 1.2) || !approx(live.canvas.clientH, 236 * R, 1.2)) rowFail(`canvas 布局尺寸=${live.canvas.clientW}x${live.canvas.clientH}，应=${minR(236)}x${minR(236)}`)
        if (!approx(live.stage.clientW, 236 * R, 1.2) || !approx(live.stage.clientH, 236 * R, 1.2)) rowFail(`舞台布局尺寸=${live.stage.clientW}x${live.stage.clientH}，应=${minR(236)}x${minR(236)}`)
        if (!approx(live.canvas.clientW, live.stage.clientW, 1) || !approx(live.canvas.clientH, live.stage.clientH, 1)) rowFail(`canvas 布局尺寸 ${live.canvas.clientW}x${live.canvas.clientH} 不等于舞台 ${live.stage.clientW}x${live.stage.clientH}`)
        if (!approx(live.canvas.clientW, live.slot.clientW, 1) || !approx(live.canvas.clientH, live.slot.clientH, 1)) rowFail('canvas 布局尺寸不等于槽位')
        // 倾斜后：canvas 与舞台投影包围盒完全重合
        const cw = live.canvas.rect.w
        const ch = live.canvas.rect.h
        if (!approx(live.canvas.rect.x, live.stage.rect.x, 1) || !approx(live.canvas.rect.y, live.stage.rect.y, 1) || !approx(cw, live.stage.rect.w, 1) || !approx(ch, live.stage.rect.h, 1)) rowFail(`实时 canvas 未与舞台重合 canvas=${JSON.stringify(live.canvas.rect)} stage=${JSON.stringify(live.stage.rect)}`)
        if (!approx(live.canvas.rect.x, live.slot.rect.x, 1) || !approx(live.canvas.rect.y, live.slot.rect.y, 1) || !approx(cw, live.slot.rect.w, 1) || !approx(ch, live.slot.rect.h, 1)) rowFail(`实时 canvas 未与槽位重合 canvas=${JSON.stringify(live.canvas.rect)} slot=${JSON.stringify(live.slot.rect)}`)
        const ratio = Math.min(vp.dpr, 2)
        if (!approx(live.canvas.attrW, live.stage.clientW * ratio, 2.5) || !approx(live.canvas.attrH, live.stage.clientH * ratio, 2.5)) rowFail(`canvas 像素缓冲 ${live.canvas.attrW}x${live.canvas.attrH} 不符合 ${ratio}x 舞台 ${live.stage.clientW}x${live.stage.clientH}`)
        if (live.canvas.display !== 'block') rowFail(`canvas display=${live.canvas.display}`)
        if (!approx(parseFloat(live.canvas.styleWidth), live.canvas.clientW, 1) || !approx(parseFloat(live.canvas.styleHeight), live.canvas.clientH, 1)) rowFail(`canvas 计算尺寸 ${live.canvas.styleWidth}x${live.canvas.styleHeight} != ${live.canvas.clientW}x${live.canvas.clientH}`)
        if (live.canvas.rect.x < live.stage.rect.x - 1 || live.canvas.rect.y < live.stage.rect.y - 1 || live.canvas.rect.x + cw > live.stage.rect.x + live.stage.rect.w + 1 || live.canvas.rect.y + ch > live.stage.rect.y + live.stage.rect.h + 1) rowFail('canvas 超出详情舞台边界')
      } else rowFail('开启后缺少 canvas/槽位')
      if (live.debug) {
        const { camera, modelBounds, ndc, render, slot, canvas } = live.debug
        if (!camera || !approx(camera.fov, 35, 0.01) || !approx(camera.aspect, 1, 0.02) || camera.near !== 0.05 || camera.far !== 100) rowFail(`相机参数异常 ${JSON.stringify(camera)}`)
        if (camera && !approx(camera.yawDegrees, -18, 0.01) || camera && !approx(camera.pitchDegrees, 11, 0.01) || camera && !approx(camera.rollDegrees, 0, 0.01)) rowFail(`相机角度被改动 yaw=${camera && camera.yawDegrees} pitch=${camera && camera.pitchDegrees} roll=${camera && camera.rollDegrees}`)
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

      if (first) {
        // 开关关闭：回到静态图，释放上下文（槽位 DOM 保留但移除 is-ready）
        await page.locator('.collection-detail .collection-live-toggle').click()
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
        if (!off.staticImg || off.staticImg.display === 'none') rowFail('关闭开关后静态图未恢复')
        // 再开一次，然后直接关闭弹层释放
        await page.locator('.collection-detail .collection-live-toggle').click()
        await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail canvas') && window.__collection3dDebug && window.__collection3dDebug()?.render?.triangles > 0), null, { timeout: 20000, polling: 100 })
        await sleep(200)
        const again = await readLive()
        row.toggleAgain = { canvases: again.canvases, ctx: again.ctx, glbDelta: collectionGlbUrls().length - glbBefore }
        if (again.canvases !== 1 || again.ctx.created - ctxBefore.created !== 2) rowFail(`二次开启异常 canvas=${again.canvases} created=${again.ctx.created - ctxBefore.created}`)
        if (collectionGlbUrls().length - glbBefore !== 1) rowFail(`二次开启不应重复加载 GLB glbDelta=${collectionGlbUrls().length - glbBefore}`)
        first = false
      }
      const lostBeforeClose = await page.evaluate(() => window.__ctxStats.lost)
      await closeDetail()
      const afterClose = await page.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats } }))
      row.afterClose = afterClose
      if (afterClose.canvases !== 0 || afterClose.slots !== 0) rowFail(`关闭弹层后残留 canvas/槽位 ${afterClose.canvases}/${afterClose.slots}`)
      if (afterClose.ctx.lost !== lostBeforeClose + 1) rowFail(`关闭弹层释放上下文次数=${afterClose.ctx.lost - lostBeforeClose}，应为 1`)
      result.live.push(row)
    }

    // ---------- C. 弹层可滚动验证（未获得内容最长，用它验证真实可滚动与底部按钮可达） ----------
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

      const lockedInfo = await readDetailCard()
      const lockedFails = checkDetailGeometry(lockedInfo, { locked: true })
      const lockedCheck = (ok, msg) => { if (!ok) lockedFails.push(msg) }
      const t = lockedInfo.text
      lockedCheck(lockedInfo.modal.isLocked, '未获得详情缺少 is-locked 风格')
      lockedCheck(t.subject.includes('历史'), `未获得学科=${t.subject}`)
      lockedCheck(t.rarity.includes('普通'), `未获得稀有度=${t.rarity}`)
      lockedCheck(t.name === '未发现', `未获得名称=${t.name}`)
      lockedCheck(t.serial === 'NO. ??????', `未获得编号=${t.serial}`)
      lockedCheck(lockedInfo.img && lockedInfo.img.src.includes('/assets/rendered/locked.webp') && lockedInfo.img.nw === 512, `未获得详情不是通用星印 512: ${JSON.stringify(lockedInfo.img && { src: lockedInfo.img.src, nw: lockedInfo.img.nw })}`)
      const lockedDom = await page.evaluate(() => {
        const modal = document.querySelector('.collection-detail')
        const frags = modal.querySelector('.collection-detail-frags')?.textContent?.replace(/\s+/g, ' ').trim() || ''
        return {
          toggle: modal.querySelectorAll('.collection-live-toggle').length,
          slot: modal.querySelectorAll('.collection-live-slot').length,
          canvases: document.querySelectorAll('canvas').length,
          intro: modal.querySelector('.collection-detail-intro')?.textContent?.trim() || '',
          frags,
          actionButtons: [...modal.querySelectorAll('.collection-detail-actions .collection-detail-btn')].map((b) => (b.textContent || '').trim()),
          ownedBtn: modal.querySelectorAll('.collection-detail-actions').length === 0 ? (modal.querySelector('.collection-detail-btn')?.textContent || '').trim() : ''
        }
      })
      lockedCheck(lockedDom.toggle === 0 && lockedDom.slot === 0 && lockedDom.canvases === 0, `未获得详情不应有实时 3D: toggle=${lockedDom.toggle} slot=${lockedDom.slot} canvas=${lockedDom.canvases}`)
      lockedCheck(lockedDom.intro.includes('尚未发现'), `未获得简介=${lockedDom.intro}`)
      lockedCheck(lockedDom.frags.includes('专属残片 0/24') && lockedDom.frags.includes('通用残片 72'), `残片进度=${lockedDom.frags}`)
      lockedCheck(lockedDom.actionButtons.length === 3 && lockedDom.actionButtons.some((s) => s.includes('专属兑换')) && lockedDom.actionButtons.some((s) => s.includes('通用兑换')) && lockedDom.actionButtons.some((s) => s.includes('通用换专属')), `兑换按钮=${JSON.stringify(lockedDom.actionButtons)}`)
      lockedCheck(collectionGlbUrls().length === glbBeforeLocked, '未获得详情加载了 GLB')
      // 未获得独立灰调材质（v1.1）
      lockedCheck(lockedInfo.face.backgroundImage.includes('rgb(239, 235, 227)') && lockedInfo.face.backgroundImage.includes('rgb(216, 210, 198)'), `未获得卡面不是灰纸渐变: ${lockedInfo.face.backgroundImage}`)
      lockedCheck(lockedInfo.win.backgroundImage.includes('rgb(231, 227, 219)') && lockedInfo.win.backgroundImage.includes('rgb(213, 208, 198)'), `未获得开窗不是灰窗渐变: ${lockedInfo.win.backgroundImage}`)
      lockedCheck(lockedInfo.win.borderColor.includes('112, 112, 101'), `未获得开窗边框色=${lockedInfo.win.borderColor}`)
      lockedCheck(approx(lockedInfo.lockedStyles.gridOpacity, 0.2, 0.02) && approx(lockedInfo.lockedStyles.sunOpacity, 0.55, 0.02), `未获得网格/同心圆透明度=${lockedInfo.lockedStyles.gridOpacity}/${lockedInfo.lockedStyles.sunOpacity}`)
      lockedCheck(approx(lockedInfo.lockedStyles.embossOpacity, 0.12, 0.01) && lockedInfo.lockedStyles.embossColor.includes('127, 125, 115'), `未获得压印=${lockedInfo.lockedStyles.embossOpacity}/${lockedInfo.lockedStyles.embossColor}`)
      lockedCheck(lockedInfo.text.nameColor.includes('119, 118, 109'), `未获得名称颜色=${lockedInfo.text.nameColor}`)
      lockedCheck(lockedInfo.img && approx(parseFloat(lockedInfo.img.wrapOpacity), 0.52, 0.02) && lockedInfo.img.wrapFilter.includes('grayscale(0.85)'), `未获得对象透明度/灰度异常 ${lockedInfo.img && lockedInfo.img.wrapOpacity}/${lockedInfo.img && lockedInfo.img.wrapFilter}`)
      await page.screenshot({ path: shot('detail-locked') })
      result.lockedDetail = { info: lockedInfo, dom: lockedDom, failures: lockedFails }
      if (lockedFails.length) fail('lockedDetail', lockedFails.join('; '))

      // 弹层滚动：overflow-y auto + 真实滚轮能把底部按钮滚入可视区（内容不足 94vh 时临时压低 max-height 验证）
      const scrollPrep = await page.evaluate(() => {
        const modal = document.querySelector('.collection-detail')
        const cs = getComputedStyle(modal)
        const natural = modal.scrollHeight > modal.clientHeight + 1
        if (!natural) {
          modal.dataset.prevMaxHeight = modal.style.maxHeight || ''
          modal.style.maxHeight = Math.max(160, Math.round(innerHeight * 0.45)) + 'px'
        }
        modal.scrollTop = 0
        const r = modal.getBoundingClientRect()
        const lastBtn = [...modal.querySelectorAll('.collection-detail-btn')].at(-1)
        return {
          overflowY: cs.overflowY,
          overflowX: cs.overflowX,
          natural,
          clientW: modal.clientWidth,
          scrollW: modal.scrollWidth,
          clientH: modal.clientHeight,
          scrollH: modal.scrollHeight,
          cx: r.x + r.width / 2,
          cy: r.y + r.height / 2,
          lastBtnText: lastBtn ? lastBtn.textContent.trim() : '',
          modalRect: { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom },
          lastBtnBefore: lastBtn ? { top: lastBtn.getBoundingClientRect().top, bottom: lastBtn.getBoundingClientRect().bottom } : null
        }
      })
      await page.mouse.move(scrollPrep.cx, scrollPrep.cy)
      await page.mouse.wheel(0, 320)
      await sleep(300)
      const scrollAfter = await page.evaluate(() => {
        const modal = document.querySelector('.collection-detail')
        const mr = modal.getBoundingClientRect()
        const lastBtn = [...modal.querySelectorAll('.collection-detail-btn')].at(-1)
        const br = lastBtn ? lastBtn.getBoundingClientRect() : null
        const out = {
          scrollTop: modal.scrollTop,
          clientH: modal.clientHeight,
          scrollH: modal.scrollHeight,
          lastBtnVisible: br ? br.bottom <= mr.bottom + 1.5 && br.top >= mr.top - 1.5 : false,
          lastBtnRect: br ? { top: Math.round(br.top * 100) / 100, bottom: Math.round(br.bottom * 100) / 100 } : null,
          modalBottom: Math.round(mr.bottom * 100) / 100
        }
        modal.scrollTop = 0
        if ('prevMaxHeight' in modal.dataset) {
          modal.style.maxHeight = modal.dataset.prevMaxHeight
          delete modal.dataset.prevMaxHeight
        }
        out.restoredMaxHeight = getComputedStyle(modal).maxHeight
        return out
      })
      const scrollFails = []
      if (scrollPrep.overflowY !== 'auto') scrollFails.push(`弹层 overflow-y=${scrollPrep.overflowY}`)
      if (scrollPrep.scrollW > scrollPrep.clientW + 1) scrollFails.push(`弹层横向溢出 ${scrollPrep.scrollW}/${scrollPrep.clientW}`)
      if (!(scrollPrep.scrollH > scrollPrep.clientH + 1)) scrollFails.push(`弹层不可滚动 ${scrollPrep.scrollH}/${scrollPrep.clientH}`)
      if (!(scrollAfter.scrollTop > 0)) scrollFails.push(`滚轮后 scrollTop=${scrollAfter.scrollTop}`)
      if (!scrollAfter.lastBtnVisible) scrollFails.push(`滚动后底部按钮不可见 ${JSON.stringify(scrollAfter.lastBtnRect)} modalBottom=${scrollAfter.modalBottom}`)
      result.scroll = { mode: scrollPrep.natural ? 'natural' : 'constrained-45vh', prep: scrollPrep, after: scrollAfter, failures: scrollFails }
      if (scrollFails.length) fail('scroll', scrollFails.join('; '))

      await page.evaluate(() => { const mask = document.querySelector('.collection-mask'); if (mask) mask.click() })
      await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000, polling: 80 })
      await sleep(200)
    }

    const afterAll = await page.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats } }))
    result.requests.afterLive = {
      glb: collectionGlbUrls().length,
      detail768: requests.filter((u) => u.includes('/images/detail-768/')).length,
      glbUrls: collectionGlbUrls().map((u) => u.split('/').pop())
    }
    result.checks.afterAllReleased = afterAll.canvases === 0 && afterAll.slots === 0 && afterAll.ctx.created === afterAll.ctx.lost && afterAll.ctx.created === 5 && afterAll.ctx.lost === 5
    if (!result.checks.afterAllReleased) fail('release', `全部关闭后上下文未完全释放 ${JSON.stringify(afterAll)}`)
    result.checks.detailCard = !result.live.some((row) => row.failures.length > 0)
    result.checks.lockedDetail = Boolean(result.lockedDetail && result.lockedDetail.failures.length === 0)
    result.checks.scrollable = Boolean(result.scroll && result.scroll.failures.length === 0)
    result.checks.noConsoleErrors = result.consoleErrors.length === 0
    if (result.consoleErrors.length) fail('console', JSON.stringify(result.consoleErrors.slice(0, 3)))
  } catch (error) {
    fail('run', String(error && error.stack || error).slice(0, 600))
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
    const res = await runProfile(browser, vp)
    results.push(res)
    process.stdout.write(`[detail-shell] ${res.profile} failures=${res.failures.length}\n`)
    for (const [key, ok] of Object.entries(res.checks)) {
      process.stdout.write(`  ${ok ? 'OK' : 'FAIL'} ${key}\n`)
    }
    for (const row of res.live) {
      const d = row.live && row.live.debug
      const s = row.live && row.live.sample
      process.stdout.write(`  live ${row.id} ${row.failures.length ? 'FAIL' : 'OK'} canvasClient=${row.live?.canvas?.clientW}x${row.live?.canvas?.clientH} canvasRect=${row.live?.canvas?.rect?.w}x${row.live?.canvas?.rect?.h} stageRect=${row.live?.stage?.rect?.w}x${row.live?.stage?.rect?.h} attr=${row.live?.canvas?.attrW}x${row.live?.canvas?.attrH} yaw/pitch=${d?.camera?.yawDegrees}/${d?.camera?.pitchDegrees} pixels=${s?.nonEmptyRatio}/${s?.avgLuminance}\n`)
    }
    if (res.lockedDetail) process.stdout.write(`  lockedDetail failures=${res.lockedDetail.failures.length} name=${res.lockedDetail.info.text.name} serial=${res.lockedDetail.info.text.serial}\n`)
    if (res.scroll) process.stdout.write(`  scroll mode=${res.scroll.mode} overflowY=${res.scroll.prep.overflowY} scrollH/clientH=${res.scroll.prep.scrollH}/${res.scroll.prep.clientH} wheelScrollTop=${res.scroll.after.scrollTop} lastBtnVisible=${res.scroll.after.lastBtnVisible}\n`)
    for (const f of res.failures) process.stdout.write(`  ! ${f}\n`)
  }
  fs.writeFileSync(path.join(__dirname, 'detail-shell-v1-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), site: SITE, results }, null, 2))
} finally {
  await browser.close().catch(() => {})
  server.kill()
}
const failed = results.reduce((n, r) => n + r.failures.length, 0)
process.stdout.write(`[detail-shell] total failures=${failed}\n`)
process.exit(failed ? 1 : 0)
