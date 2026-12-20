/**
 * 详情实时 3D 常开验证脚本（430×932、375×812 × DPR2/DPR3）：
 * A. 列表小卡回归：100 格五列、零 canvas、零 GLB、仅 list-256
 * B. 自动出图：H5 已拥有有映射藏品打开详情即自动创建 canvas + 加载 GLB；无开关；
 *    768 静态图只在加载中占位（用请求闸门截取 placeholder 截图）→ 实时渲染后隐藏
 * C. 释放：关闭弹层释放 canvas 与 WebGL 上下文（created === lost）
 * D. 失败回退：GLB HTTP 500 / 超时 18s → 保留静态图、无 canvas、不白屏、上下文已释放
 * E. 竞态：快速连续切换藏品 + 快速开/关 → 始终最多 1 个 canvas、仅最新藏品渲染、结束后全部释放
 * F. 未获得：保持静态灰卡 + 通用星印，无 canvas/slot/GLB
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
const PORT = Number(args.port || 8967)
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, 'detail-live-auto-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const OWNED = ['his-001', 'his-005', 'his-009', 'che-020']
const LIVE_ITEMS = ['his-001', 'his-005', 'his-009', 'che-020']
const EXTRA_OWNED = ['geo-001', 'geo-002', 'geo-003', 'geo-004', 'geo-005']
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
    checks: {}, layout: {}, live: [], placeholder: null, failure: null, timeout: null,
    race: null, lockedDetail: null, failures: [], consoleErrors: [], requests: {}
  }
  const fail = (key, detail) => { result.failures.push(`${key}: ${detail}`) }
  const shot = (name) => path.join(SHOTS, `auto-${tag}-${name}.png`)

  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_SCRIPT)
  const page = await ctx.newPage()
  const requests = []
  page.on('request', (req) => requests.push(req.url()))
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text().slice(0, 240)) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err).slice(0, 240)))
  const glbRequests = () => requests.filter((u) => u.includes('collection-3d') && u.includes('.glb'))
  const glbRequestOf = (id) => requests.filter((u) => u.endsWith(`/models/${id}.glb`)).length

  try {
    await page.goto(`${BASE}/#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('#app')?.__vue_app__), null, { timeout: 30000 })
    const seedOwned = async (owned) => {
      await page.evaluate((list) => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const user = pinia._s.get('user')
        user.companionCollection = {
          ...(user.companionCollection || {}),
          owned: list,
          fragments: 72,
          exclusive: {}
        }
        if (typeof user.saveToStorage === 'function') user.saveToStorage()
      }, owned)
    }
    await seedOwned(OWNED)
    await page.waitForFunction(() => document.querySelectorAll('.collection-cell').length > 0, null, { timeout: 15000 })
    await sleep(400)

    // ---------- A. 列表回归：零 canvas、零 GLB、小卡规格不变 ----------
    const top = await page.evaluate(() => ({
      showcase: document.querySelectorAll('.collection-showcase, .showcase-grid, .card-object').length,
      canvases: document.querySelectorAll('canvas').length,
      liveSlots: document.querySelectorAll('.collection-live-slot').length
    }))
    result.checks.listNoShowcase = top.showcase === 0
    result.checks.listZeroCanvas = top.canvases === 0 && top.liveSlots === 0
    if (!result.checks.listNoShowcase) fail('listShowcase', JSON.stringify(top))
    if (!result.checks.listZeroCanvas) fail('listCanvas', JSON.stringify(top))

    await page.evaluate(() => {
      for (const section of document.querySelectorAll('.collection-section')) {
        if (!section.querySelector('.collection-grid')) {
          const head = section.querySelector('.collection-section-head')
          if (head) head.click()
        }
      }
    })
    await page.waitForFunction(() => document.querySelectorAll('.collection-section .collection-grid').length === 5, null, { timeout: 10000 })
    await page.evaluate(() => { for (const btn of document.querySelectorAll('.collection-more')) btn.click() })
    await page.waitForFunction(() => document.querySelectorAll('.collection-cell').length === 100, null, { timeout: 10000 })
    await sleep(500)

    const lazyBefore = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.collection-cell')]
      const sections = [...document.querySelectorAll('.collection-section')]
      const chem = sections.find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === '化学')
      const chemCells = chem ? [...chem.querySelectorAll('.collection-cell')] : []
      const loaded = (list) => list.filter((c) => c.querySelector('.collection-object-image img')).length
      return { cells: cells.length, loaded: loaded(cells), chemCells: chemCells.length, chemLoaded: loaded(chemCells) }
    })
    result.checks.listLazyInitial = lazyBefore.loaded > 0 && lazyBefore.loaded < lazyBefore.cells && lazyBefore.chemLoaded === 0
    if (!result.checks.listLazyInitial) fail('listLazy', JSON.stringify(lazyBefore))

    for (const subject of ['历史', '地理', '道德与法治', '生物', '化学']) {
      await page.evaluate((name) => {
        const section = [...document.querySelectorAll('.collection-section')].find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === name)
        if (section) section.scrollIntoView({ block: 'start' })
      }, subject)
      await sleep(180)
      await page.waitForFunction((name) => {
        const section = [...document.querySelectorAll('.collection-section')].find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === name)
        if (!section) return false
        const cells = [...section.querySelectorAll('.collection-cell')]
        return cells.length > 0 && cells.every((c) => {
          const img = c.querySelector('.collection-object-image img')
          return img && img.complete && img.naturalWidth > 0
        })
      }, subject, { timeout: 15000, polling: 100 }).catch(() => { fail('listLazyLoad', `${subject} 未加载`) })
    }
    const listInfo = await page.evaluate(() => {
      const px = (v) => Math.round(parseFloat(v) * 100) / 100
      const rect = (el) => { const r = el.getBoundingClientRect(); return { x: px(r.x), y: px(r.y), w: px(r.width), h: px(r.height) } }
      const style = (el) => getComputedStyle(el)
      const cells = [...document.querySelectorAll('.collection-cell')]
      const first = cells[0]
      const card = first.querySelector('.small-card')
      const face = first.querySelector('.sc-face')
      const win = first.querySelector('.sc-window')
      const sheets = [...first.querySelectorAll('.sc-sheet')]
      const rows = new Set()
      for (const cell of cells) rows.add(Math.round(cell.getBoundingClientRect().y))
      const firstRow = cells.filter((c) => Math.abs(c.getBoundingClientRect().y - cells[0].getBoundingClientRect().y) < 2)
      const cardRect = rect(card)
      const faceRect = rect(face)
      const winRect = rect(win)
      const all = cells.map((c) => {
        const sc = c.querySelector('.small-card')
        const img = c.querySelector('.collection-object-image img')
        return {
          text: c.innerText.trim(),
          name: c.querySelector('.collection-name')?.textContent?.trim() || '',
          aria: sc ? sc.getAttribute('aria-label') : '',
          img: img ? { src: img.getAttribute('src') || '', nw: img.naturalWidth } : null,
          canvases: c.querySelectorAll('canvas').length
        }
      })
      return {
        count: cells.length,
        firstRowCount: firstRow.length,
        rowCount: rows.size,
        cardRect,
        faceH: faceRect.h,
        faceRadius: px(style(face).borderTopLeftRadius),
        winW: winRect.w,
        winH: winRect.h,
        winRadius: px(style(win).borderTopLeftRadius),
        sheets: sheets.length,
        thickness: px(sheets.at(-1).getBoundingClientRect().bottom - (faceRect.y + faceRect.h)),
        nameFont: px(style(first.querySelector('.collection-name')).fontSize),
        rarityFont: px(style(first.querySelector('.collection-rarity')).fontSize),
        cards: all
      }
    })
    const listChecks = [
      ['五列100格', listInfo.count === 100 && listInfo.firstRowCount === 5 && listInfo.rowCount === 20],
      ['卡宽124.4/高140rpx', approx(listInfo.cardRect.w, 124.4 * R, 0.8) && approx(listInfo.cardRect.h, 140 * R, 0.8)],
      ['正面136rpx', approx(listInfo.faceH, 136 * R, 0.8) && approx(listInfo.faceRadius, 15 * R, 0.4)],
      ['开窗108.4x112rpx', approx(listInfo.winW, 108.4 * R, 0.8) && approx(listInfo.winH, 112 * R, 0.8) && approx(listInfo.winRadius, 10 * R, 0.4)],
      ['三层纸坯4rpx', listInfo.sheets === 3 && approx(listInfo.thickness, 4 * R, 0.6)],
      ['名称24/品质22rpx', approx(listInfo.nameFont, 24 * R, 0.4) && approx(listInfo.rarityFont, 22 * R, 0.4)]
    ]
    for (const [key, ok] of listChecks) if (!ok) fail('listLayout', `${key} 不符`)
    result.checks.listLayout = listChecks.every(([, ok]) => ok)
    result.layout.list = {
      card: listInfo.cardRect, faceH: listInfo.faceH, winW: listInfo.winW, winH: listInfo.winH,
      sheets: listInfo.sheets, thickness: listInfo.thickness, nameFont: listInfo.nameFont, rarityFont: listInfo.rarityFont
    }
    const listCells = listInfo.cards
    const lockedCells = listCells.filter((c) => c.name === '未发现')
    const ownedCells = listCells.filter((c) => c.name !== '未发现')
    const lockedSrcs = new Set(lockedCells.map((c) => c.img && c.img.src))
    result.checks.listLockedStar = lockedCells.length === 96 && lockedSrcs.size === 1 && [...lockedSrcs][0].includes('/assets/list/locked.webp')
    if (!result.checks.listLockedStar) fail('listLocked', `未获得星印异常 ${lockedCells.length}/${JSON.stringify([...lockedSrcs])}`)
    let listOwnedOk = ownedCells.length === OWNED.length
    for (const id of OWNED) {
      const item = ITEM_BY_ID[id]
      const cell = ownedCells.find((c) => c.name === item.name)
      if (!cell || !cell.img || !cell.img.src.includes(`/images/list-256/${id}.webp`) || cell.img.nw !== 256) listOwnedOk = false
    }
    result.checks.listOwned256 = listOwnedOk
    if (!listOwnedOk) fail('listOwned', '拥有格/列表 256 图异常')
    const leaked = lockedCells.filter((c) => /his-\d+|geo-\d+|mor-\d+|bio-\d+|che-\d+/.test(`${c.text} ${c.aria}`))
    if (leaked.length) fail('listLeak', JSON.stringify(leaked[0]))
    const listReq = {
      list256: new Set(requests.filter((u) => u.includes('/images/list-256/'))).size,
      detail768: requests.filter((u) => u.includes('/images/detail-768/')).length,
      glb: glbRequests().length
    }
    result.requests.list = listReq
    result.checks.listNoGlb = listReq.list256 === OWNED.length && listReq.detail768 === 0 && listReq.glb === 0
    if (!result.checks.listNoGlb) fail('listRequests', JSON.stringify(listReq))
    await page.evaluate(() => window.scrollTo(0, 0))
    await sleep(250)
    await page.screenshot({ path: shot('list') })

    // ---------- 详情读取辅助 ----------
    const readCard = async () => page.evaluate((rpx) => {
      const modal = document.querySelector('.collection-detail')
      const card = modal.querySelector('.collection-detail-card')
      const rotor = modal.querySelector('.cd-rotor')
      const face = modal.querySelector('.cd-face')
      const win = modal.querySelector('.cd-window')
      const stage = modal.querySelector('.collection-detail-img')
      const img = stage.querySelector('img')
      const objWrap = stage.querySelector('.collection-object-image')
      const slot = modal.querySelector('.collection-live-slot')
      const canvas = modal.querySelector('canvas')
      const sheets = [...modal.querySelectorAll('.cd-sheet')]
      const name = modal.querySelector('.cd-name')
      const serial = modal.querySelector('.cd-serial')
      const px = (v) => Math.round(v * 100) / 100
      const rect = (el) => { const r = el.getBoundingClientRect(); return { x: px(r.x), y: px(r.y), w: px(r.width), h: px(r.height), right: px(r.right), bottom: px(r.bottom) } }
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
      const refTransform = getComputedStyle(probe).transform
      probe.remove()
      return {
        rpx,
        viewport: { w: innerWidth, h: innerHeight },
        modal: {
          rect: rect(modal), overflowY: cs(modal).overflowY,
          scrollW: modal.scrollWidth, clientW: modal.clientWidth,
          scrollH: modal.scrollHeight, clientH: modal.clientHeight,
          isLocked: modal.classList.contains('is-locked')
        },
        card: { offsetW: card.offsetWidth, offsetH: card.offsetHeight, rect: rect(card), overflow: cs(card).overflow },
        rotor: { offsetW: rotor.offsetWidth, offsetH: rotor.offsetHeight, transform: cs(rotor).transform, refTransform, transformStyle: cs(rotor).transformStyle },
        face: { offsetW: face.offsetWidth, offsetH: face.offsetHeight, radius: px(parseFloat(cs(face).borderTopLeftRadius)), overflow: cs(face).overflow, rect: rect(face) },
        sheets: sheets.map((s, i) => ({ index: i + 1, offsetW: s.offsetWidth, offsetH: s.offsetHeight, translate: parse3d(cs(s).transform), rect: rect(s) })),
        win: { offsetW: win.offsetWidth, offsetH: win.offsetHeight, radius: px(parseFloat(cs(win).borderTopLeftRadius)), rect: rect(win) },
        stage: { offsetW: stage.offsetWidth, offsetH: stage.offsetHeight, clientW: stage.clientWidth, clientH: stage.clientHeight, rect: rect(stage) },
        img: img ? {
          rect: rect(img), nw: img.naturalWidth, nh: img.naturalHeight, complete: img.complete,
          src: img.getAttribute('src') || '',
          wrapDisplay: objWrap ? cs(objWrap).display : null,
          wrapOpacity: objWrap ? cs(objWrap).opacity : null,
          wrapFilter: objWrap ? cs(objWrap).filter : null
        } : null,
        slot: slot ? { ready: slot.classList.contains('is-ready'), display: cs(slot).display, clientW: slot.clientWidth, clientH: slot.clientHeight, rect: rect(slot) } : null,
        canvas: canvas ? {
          rect: rect(canvas), attrW: canvas.width, attrH: canvas.height,
          clientW: canvas.clientWidth, clientH: canvas.clientHeight, display: cs(canvas).display
        } : null,
        toggleCount: modal.querySelectorAll('.collection-live-toggle').length,
        toggleTextCount: (modal.innerText.match(/实时 3D|关闭实时/g) || []).length,
        name: (name?.textContent || '').trim(),
        nameFontRpx: px(parseFloat(cs(name).fontSize) / rpx),
        serial: (serial?.textContent || '').trim(),
        serialAria: serial ? serial.getAttribute('aria-hidden') : null,
        modalText: modal.innerText.replace(/\s+/g, ' ').trim(),
        modalHtml: modal.innerHTML,
        ctx: { ...window.__ctxStats },
        debug: typeof window.__collection3dDebug === 'function' ? window.__collection3dDebug() : null,
        sample: typeof window.__collection3dSample === 'function' ? window.__collection3dSample() : null,
        totalCanvases: document.querySelectorAll('canvas').length,
        totalSlots: document.querySelectorAll('.collection-live-slot').length
      }
    }, R)

    const checkCardGeometry = (info) => {
      const msgs = []
      const check = (ok, msg) => { if (!ok) msgs.push(msg) }
      const c = info.card
      check(approx(c.offsetW, 572 * R, 1) && approx(c.offsetH, 827 * R, 1), `外层=${c.offsetW}x${c.offsetH}，应=${r2(572 * R)}x${r2(827 * R)}`)
      check(c.overflow === 'visible', `外层 overflow=${c.overflow}`)
      check(info.rotor.transform === info.rotor.refTransform && info.rotor.transformStyle === 'preserve-3d', 'rotor 机位/3D 异常')
      check(approx(info.rotor.offsetW, 440 * R, 1) && approx(info.rotor.offsetH, 640 * R, 1), `rotor=${info.rotor.offsetW}x${info.rotor.offsetH}`)
      check(approx(info.face.offsetW, 440 * R, 1) && approx(info.face.offsetH, 640 * R, 1) && approx(info.face.radius, 40 * R, 0.5) && info.face.overflow === 'hidden', '卡面规格异常')
      check(info.sheets.length === 8 && info.sheets.every((s) => approx(s.offsetW, 440 * R, 1) && approx(s.offsetH, 640 * R, 1) && s.translate && approx(s.translate.tx, s.index * 1.14 * R, 0.06) && approx(s.translate.ty, s.index * 1.58 * R, 0.06) && approx(s.translate.tz, -s.index * 1.88 * R, 0.06)), '8 层纸坯异常')
      check(approx(info.win.offsetW, 386 * R, 1) && approx(info.win.offsetH, 324 * R, 1) && approx(info.win.radius, 21 * R, 0.5), '开窗规格异常')
      check(approx(info.stage.offsetW, 236 * R, 1) && approx(info.stage.offsetH, 236 * R, 1), `舞台=${info.stage.offsetW}x${info.stage.offsetH}`)
      check(info.modal.rect.x >= -0.5 && info.modal.rect.y >= -0.5 && info.modal.rect.right <= info.viewport.w + 0.5 && info.modal.rect.bottom <= info.viewport.h + 0.5, '弹层越界')
      check(info.modal.overflowY === 'auto' && info.modal.scrollW <= info.modal.clientW + 1, '弹层滚动设置异常')
      // 倾斜后不裁切：卡面/8 层纸坯都落在外层预留框内；舞台在开窗内
      const cr = c.rect
      const inOuter = (r, name) => check(r.x >= cr.x - 1.5 && r.right <= cr.right + 1.5 && r.y >= cr.y - 1.5 && r.bottom <= cr.bottom + 1.5, `${name}超出外层预留框`)
      inOuter(info.face.rect, '卡面')
      info.sheets.forEach((s) => inOuter(s.rect, `纸坯${s.index}`))
      const stR = info.stage.rect
      check(stR.x >= info.win.rect.x - 0.5 && stR.right <= info.win.rect.right + 0.5 && stR.y >= info.win.rect.y - 0.5 && stR.bottom <= info.win.rect.bottom + 0.5, '舞台超出开窗')
      return msgs
    }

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
    }
    const waitLiveReady = async () => {
      await page.waitForFunction(() => {
        const modal = document.querySelector('.collection-detail')
        const slot = modal && modal.querySelector('.collection-live-slot.is-ready')
        const canvas = modal && modal.querySelector('canvas')
        const dbg = typeof window.__collection3dDebug === 'function' ? window.__collection3dDebug() : null
        return Boolean(slot && canvas && dbg && !dbg.failed && dbg.modelBounds && dbg.render && dbg.render.triangles > 0)
      }, null, { timeout: 20000, polling: 100 })
      await sleep(250)
    }
    const closeDetail = async (byMask = false) => {
      if (byMask) await page.evaluate(() => { const mask = document.querySelector('.collection-mask'); if (mask) mask.click() })
      else await page.locator('.collection-detail .collection-detail-btn').first().click()
      await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000, polling: 80 })
      await page.waitForFunction(() => document.querySelectorAll('.collection-detail canvas').length === 0 && document.querySelectorAll('.collection-live-slot').length === 0, null, { timeout: 5000, polling: 80 }).catch(() => {})
      await sleep(200)
    }

    // ---------- B/C. 自动出图 + 静态占位 -> 实时 + 关闭释放 ----------
    let releaseGate
    const gate = new Promise((resolve) => { releaseGate = resolve })
    let gateUsed = false
    const gateHandler = async (route) => {
      if (!gateUsed) {
        gateUsed = true
        await gate
      }
      await route.continue().catch(() => {})
    }
    await page.route('**/models/his-001.glb', gateHandler)

    let first = true
    for (const id of LIVE_ITEMS) {
      const item = ITEM_BY_ID[id]
      const row = { id, name: item.name, failures: [] }
      const rowFail = (msg) => { row.failures.push(msg); fail(`live:${id}`, msg) }
      const ctxBefore = await page.evaluate(() => ({ ...window.__ctxStats }))
      const glbBefore = glbRequestOf(id)
      await openDetail(id)

      if (first) {
        // 等路线闸门被命中（请求已发起但被挂起），此时应显示 768 静态占位
        for (let i = 0; i < 60 && !gateUsed; i += 1) await sleep(50)
        await sleep(150)
        const placeholder = await readCard()
        result.placeholder = {
          info: placeholder,
          gateHit: gateUsed,
          checks: {}
        }
        const pCheck = (ok, msg) => { if (!ok) { fail('placeholder', msg); rowFail(`占位: ${msg}`) } }
        pCheck(gateUsed, 'GLB 请求未被挂起（闸门未命中）')
        pCheck(placeholder.img && placeholder.img.wrapDisplay !== 'none', `加载中静态图未显示 display=${placeholder.img && placeholder.img.wrapDisplay}`)
        pCheck(placeholder.img && placeholder.img.nw === 768 && placeholder.img.src.includes(`/images/detail-768/${id}.webp`), `占位图不是 768 detail-768/${id}: ${JSON.stringify(placeholder.img && { nw: placeholder.img.nw, src: placeholder.img.src })}`)
        pCheck(placeholder.slot && !placeholder.slot.ready && placeholder.slot.display === 'none', `加载中槽位状态异常 ${JSON.stringify(placeholder.slot && { ready: placeholder.slot.ready, display: placeholder.slot.display })}`)
        pCheck(placeholder.toggleCount === 0 && placeholder.toggleTextCount === 0, `仍存在实时 3D 开关/文案 ${placeholder.toggleCount}/${placeholder.toggleTextCount}`)
        pCheck(placeholder.totalCanvases <= 1, `加载中出现多个 canvas: ${placeholder.totalCanvases}`)
        for (const msg of checkCardGeometry(placeholder)) pCheck(false, msg)
        result.placeholder.checks = {
          staticVisible: placeholder.img && placeholder.img.wrapDisplay !== 'none',
          static768: placeholder.img && placeholder.img.nw === 768,
          slotNotReady: placeholder.slot && !placeholder.slot.ready,
          canvases: placeholder.totalCanvases,
          toggleCount: placeholder.toggleCount
        }
        // 闸门持有期间用弹层裁剪 + CSS 分辨率 JPEG，几百毫秒内完成，避免触发 18s 加载超时
        const modalBox = await page.evaluate(() => {
          const r = document.querySelector('.collection-detail').getBoundingClientRect()
          return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: r.width, height: r.height }
        })
        await page.screenshot({
          path: path.join(SHOTS, `auto-${tag}-detail-placeholder.jpg`),
          type: 'jpeg',
          quality: 85,
          clip: modalBox,
          scale: 'css'
        })
        releaseGate()
      }

      await waitLiveReady()
      const live = await readCard()
      row.live = live
      row.glbDelta = glbRequestOf(id) - glbBefore
      row.ctxDelta = { created: live.ctx.created - ctxBefore.created, lost: live.ctx.lost - ctxBefore.lost }
      if (live.modal.isLocked) rowFail('已拥有详情被标记 locked')
      if (live.totalCanvases !== 1) rowFail(`页面 canvas 数量=${live.totalCanvases}，应为 1`)
      if (live.toggleCount !== 0 || live.toggleTextCount !== 0) rowFail(`开关未移除 toggle=${live.toggleCount} text=${live.toggleTextCount}`)
      if (!live.slot || !live.slot.ready) rowFail('实时槽位未就绪')
      if (!live.img || live.img.wrapDisplay !== 'none') rowFail(`实时就绪后静态图未隐藏 ${live.img && live.img.wrapDisplay}`)
      if (row.glbDelta !== 1) rowFail(`自动加载 GLB 次数=${row.glbDelta}，应为 1`)
      if (row.ctxDelta.created !== 1 || row.ctxDelta.lost !== 0) rowFail(`自动创建上下文异常 created=${row.ctxDelta.created} lost=${row.ctxDelta.lost}`)
      if (!live.canvas || !live.slot) rowFail('缺少 canvas/槽位')
      else {
        const cv = live.canvas
        const st = live.stage
        if (!approx(cv.clientW, 236 * R, 1.2) || !approx(cv.clientH, 236 * R, 1.2)) rowFail(`canvas 布局尺寸=${cv.clientW}x${cv.clientH}，应=${r2(236 * R)}`)
        if (!approx(cv.clientW, st.clientW, 1) || !approx(cv.clientH, st.clientH, 1)) rowFail('canvas 布局尺寸不等于舞台')
        if (!approx(cv.clientW, live.slot.clientW, 1) || !approx(cv.clientH, live.slot.clientH, 1)) rowFail('canvas 布局尺寸不等于槽位')
        if (!approx(cv.rect.x, st.rect.x, 1) || !approx(cv.rect.y, st.rect.y, 1) || !approx(cv.rect.w, st.rect.w, 1) || !approx(cv.rect.h, st.rect.h, 1)) rowFail(`canvas 投影未与舞台重合 canvas=${JSON.stringify(cv.rect)} stage=${JSON.stringify(st.rect)}`)
        if (!approx(cv.rect.x, live.slot.rect.x, 1) || !approx(cv.rect.y, live.slot.rect.y, 1) || !approx(cv.rect.w, live.slot.rect.w, 1) || !approx(cv.rect.h, live.slot.rect.h, 1)) rowFail('canvas 投影未与槽位重合')
        const ratio = Math.min(vp.dpr, 2)
        if (!approx(cv.attrW, st.clientW * ratio, 2.5) || !approx(cv.attrH, st.clientH * ratio, 2.5)) rowFail(`canvas 缓冲=${cv.attrW}x${cv.attrH}，应≈${ratio}x ${st.clientW}x${st.clientH}`)
        if (cv.display !== 'block') rowFail(`canvas display=${cv.display}`)
      }
      for (const msg of checkCardGeometry(live)) rowFail(msg)
      if (live.name !== item.name) rowFail(`卡内名称=${live.name}，应=${item.name}`)
      if (live.serial !== `NO. ${id.toUpperCase()}`) rowFail(`卡内编号=${live.serial}`)
      if (!live.debug) rowFail('缺少 __collection3dDebug')
      else {
        const { camera, modelBounds, ndc, render, canvases } = live.debug
        if (!camera || !approx(camera.fov, 35, 0.01) || !approx(camera.aspect, 1, 0.02) || camera.near !== 0.05 || camera.far !== 100) rowFail(`相机参数异常 ${JSON.stringify(camera)}`)
        if (camera && (!approx(camera.yawDegrees, -18, 0.01) || !approx(camera.pitchDegrees, 11, 0.01) || !approx(camera.rollDegrees, 0, 0.01))) rowFail('相机角度被改动')
        if (!modelBounds || modelBounds.size.some((v) => !Number.isFinite(v) || v <= 0)) rowFail(`模型包围盒异常 ${JSON.stringify(modelBounds)}`)
        if (!ndc || ndc.minX < -0.95 || ndc.maxX > 0.95 || ndc.minY < -0.95 || ndc.maxY > 0.95 || ndc.width < 0.4 || ndc.height < 0.4) rowFail(`模型投影异常 ${JSON.stringify(ndc)}`)
        if (!render || render.calls <= 0 || render.triangles <= 0) rowFail(`渲染统计异常 ${JSON.stringify(render)}`)
        if (canvases !== 1) rowFail(`debug canvas=${canvases}`)
      }
      // 加地面投影后 content 包围盒含投影（his-005 投影与原 768 静态一样抵到舞台右缘），模型本体以 model 包围盒判定不裁切
      if (!live.sample || live.sample.glError !== 0 || !live.sample.content || !live.sample.model || live.sample.model.touchesEdge || live.sample.nonEmptyRatio < 0.02 || live.sample.avgLuminance < 14) rowFail(`画面采样异常 ${JSON.stringify(live.sample && { glError: live.sample.glError, nonEmptyRatio: live.sample.nonEmptyRatio, avg: live.sample.avgLuminance, content: live.sample.content, model: live.sample.model })}`)
      if (first) await page.screenshot({ path: shot('detail-live') })

      const lostBefore = await page.evaluate(() => window.__ctxStats.lost)
      await closeDetail()
      const afterClose = await readClosedState(page)
      row.afterClose = afterClose
      if (afterClose.canvases !== 0 || afterClose.slots !== 0) rowFail(`关闭弹层后残留 canvas/slot ${afterClose.canvases}/${afterClose.slots}`)
      if (afterClose.ctx.lost !== lostBefore + 1) rowFail(`关闭弹层释放上下文=${afterClose.ctx.lost - lostBefore}，应=1`)
      if (afterClose.ctx.created !== afterClose.ctx.lost) rowFail(`关闭后 created=${afterClose.ctx.created} lost=${afterClose.ctx.lost} 未平衡`)
      result.live.push(row)
      first = false
    }
    await page.unroute('**/models/his-001.glb', gateHandler).catch(() => {})
    result.checks.autoLive = result.live.length === 4 && result.live.every((row) => row.failures.length === 0)
    result.checks.placeholder = Boolean(result.placeholder && result.placeholder.checks.staticVisible && result.placeholder.checks.static768 && result.placeholder.checks.slotNotReady)

    // ---------- F. 未获得详情：保持静态灰卡 + 通用星印，无 GLB/canvas ----------
    {
      const glbBefore = glbRequests().length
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
      await sleep(700)
      const locked = await readCard()
      const lockedFails = checkCardGeometry(locked)
      const lCheck = (ok, msg) => { if (!ok) lockedFails.push(msg) }
      lCheck(locked.modal.isLocked, '未获得缺少 is-locked')
      lCheck(locked.name === '未发现', `名称=${locked.name}`)
      lCheck(locked.serial === 'NO. ??????', `编号=${locked.serial}`)
      lCheck(locked.img && locked.img.src.includes('/assets/rendered/locked.webp') && locked.img.nw === 512 && locked.img.wrapDisplay !== 'none', `未获得图异常 ${JSON.stringify(locked.img && { src: locked.img.src, nw: locked.img.nw, display: locked.img.wrapDisplay })}`)
      lCheck(locked.totalCanvases === 0 && (!locked.slot) && locked.toggleCount === 0, `未获得出现实时节点 canvas=${locked.totalCanvases} slot=${Boolean(locked.slot)} toggle=${locked.toggleCount}`)
      lCheck(locked.modalText.includes('尚未发现') && locked.modalText.includes('专属残片 0/24') && locked.modalText.includes('通用残片 72'), '未获得简介/残片异常')
      lCheck(!locked.modalText.includes(ITEM_BY_ID['his-002'].name) && !/his-002/i.test(locked.modalText) && !/his-002/i.test(locked.modalHtml), '未获得泄露真名/编号')
      lCheck(glbRequests().length === glbBefore, '未获得请求了 GLB')
      lCheck(locked.img && approx(parseFloat(locked.img.wrapOpacity), 0.52, 0.02) && locked.img.wrapFilter.includes('grayscale(0.85)'), '未获得对象灰调异常')
      await page.screenshot({ path: shot('detail-locked') })
      result.lockedDetail = { info: locked, failures: lockedFails }
      if (lockedFails.length) fail('lockedDetail', lockedFails.join('; '))
      await closeDetail(true)
      const afterMask = await readClosedState(page)
      if (afterMask.canvases !== 0 || afterMask.slots !== 0) fail('lockedClose', JSON.stringify(afterMask))
    }

    // 追加地理 5 件用于失败/超时/竞态验证
    await seedOwned([...OWNED, ...EXTRA_OWNED])
    await page.waitForFunction((names) => {
      const cells = [...document.querySelectorAll('.collection-cell')]
      return names.every((n) => cells.some((c) => (c.querySelector('.collection-name')?.textContent || '').trim() === n))
    }, EXTRA_OWNED.map((id) => ITEM_BY_ID[id].name), { timeout: 8000, polling: 100 })
    await sleep(150)

    // ---------- D1. GLB 加载失败（HTTP 500）：保留静态图，不白屏 ----------
    {
      let failHitResolve
      const failHit = new Promise((resolve) => { failHitResolve = resolve })
      const failHandler = async (route) => {
        await route.fulfill({ status: 500, contentType: 'text/plain', body: 'forced glb failure' }).catch(() => {})
        failHitResolve()
      }
      await page.route('**/models/geo-001.glb', failHandler)
      const ctxBefore = await page.evaluate(() => ({ ...window.__ctxStats }))
      const glbBefore = glbRequestOf('geo-001')
      await openDetail('geo-001')
      await failHit
      await page.waitForFunction(() => {
        const modal = document.querySelector('.collection-detail')
        if (!modal) return false
        const slot = modal.querySelector('.collection-live-slot')
        const wrap = modal.querySelector('.collection-detail-stage > .collection-object-image')
        return Boolean(slot && !slot.classList.contains('is-ready') && modal.querySelectorAll('canvas').length === 0 && wrap && getComputedStyle(wrap).display !== 'none')
      }, null, { timeout: 6000, polling: 100 })
      await sleep(350)
      const state = await readCard()
      const fails = checkCardGeometry(state)
      const fCheck = (ok, msg) => { if (!ok) fails.push(msg) }
      fCheck(state.name === ITEM_BY_ID['geo-001'].name, `失败后藏品名称=${state.name}`)
      fCheck(state.img && state.img.wrapDisplay !== 'none', `失败后静态图未显示 display=${state.img && state.img.wrapDisplay}`)
      fCheck(state.img && state.img.complete && state.img.nw === 768 && state.img.src.includes('/images/detail-768/geo-001.webp'), `失败后静态图异常 ${JSON.stringify(state.img && { nw: state.img.nw, src: state.img.src })}`)
      fCheck(state.totalCanvases === 0 && state.canvas === null, `失败后 canvas 未清理 ${state.totalCanvases}`)
      fCheck(state.slot && !state.slot.ready && state.slot.display === 'none', `失败后槽位状态异常 ${JSON.stringify(state.slot && { ready: state.slot.ready, display: state.slot.display })}`)
      fCheck(state.toggleCount === 0, '失败后出现开关')
      fCheck(state.ctx.created - ctxBefore.created === 1 && state.ctx.lost - ctxBefore.lost === 1, `失败回退上下文未平衡 created=${state.ctx.created - ctxBefore.created} lost=${state.ctx.lost - ctxBefore.lost}`)
      fCheck(glbRequestOf('geo-001') - glbBefore === 1, `失败场景 GLB 请求次数=${glbRequestOf('geo-001') - glbBefore}`)
      fCheck(state.modalText.includes(ITEM_BY_ID['geo-001'].name), '失败后卡片内容异常')
      await page.screenshot({ path: shot('detail-failed') })
      result.failure = {
        state: { name: state.name, img: state.img && { src: state.img.src, nw: state.img.nw, display: state.img.wrapDisplay }, canvases: state.totalCanvases, slot: state.slot, ctx: state.ctx, ctxBefore, failures: fails }
      }
      if (fails.length) fail('failureFallback', fails.join('; '))
      await closeDetail()
      await page.unroute('**/models/geo-001.glb', failHandler).catch(() => {})
    }

    // ---------- D2. GLB 超时（18s）：保留静态图，不白屏 ----------
    {
      let timeoutHitResolve
      const timeoutHit = new Promise((resolve) => { timeoutHitResolve = resolve })
      const timeoutHandler = async (route) => {
        timeoutHitResolve()
        await sleep(18600)
        await route.abort().catch(() => {})
      }
      await page.route('**/models/geo-002.glb', timeoutHandler)
      const ctxBefore = await page.evaluate(() => ({ ...window.__ctxStats }))
      const glbBefore = glbRequestOf('geo-002')
      const t0 = Date.now()
      await openDetail('geo-002')
      await timeoutHit
      await page.waitForFunction(() => {
        const modal = document.querySelector('.collection-detail')
        if (!modal) return false
        const slot = modal.querySelector('.collection-live-slot')
        const wrap = modal.querySelector('.collection-detail-stage > .collection-object-image')
        return Boolean(slot && !slot.classList.contains('is-ready') && modal.querySelectorAll('canvas').length === 0 && wrap && getComputedStyle(wrap).display !== 'none')
      }, null, { timeout: 26000, polling: 100 })
      const elapsed = Date.now() - t0
      await sleep(250)
      const state = await readCard()
      const fails = checkCardGeometry(state)
      const tCheck = (ok, msg) => { if (!ok) fails.push(msg) }
      tCheck(elapsed >= 17800, `超时回退过快 elapsed=${elapsed}ms`)
      tCheck(state.name === ITEM_BY_ID['geo-002'].name, `超时后藏品名称=${state.name}`)
      tCheck(state.img && state.img.wrapDisplay !== 'none', `超时后静态图未显示 display=${state.img && state.img.wrapDisplay}`)
      tCheck(state.img && state.img.complete && state.img.nw === 768 && state.img.src.includes('/images/detail-768/geo-002.webp'), `超时后静态图异常 ${JSON.stringify(state.img && { nw: state.img.nw, src: state.img.src })}`)
      tCheck(state.totalCanvases === 0 && state.canvas === null, `超时后 canvas 未清理 ${state.totalCanvases}`)
      tCheck(state.slot && !state.slot.ready && state.slot.display === 'none', '超时后槽位状态异常')
      tCheck(state.ctx.created - ctxBefore.created === 1 && state.ctx.lost - ctxBefore.lost === 1, `超时回退上下文未平衡 created=${state.ctx.created - ctxBefore.created} lost=${state.ctx.lost - ctxBefore.lost}`)
      tCheck(glbRequestOf('geo-002') - glbBefore === 1, `超时场景 GLB 请求次数=${glbRequestOf('geo-002') - glbBefore}`)
      await page.screenshot({ path: shot('detail-timeout') })
      result.timeout = {
        elapsedMs: elapsed,
        state: { name: state.name, img: state.img && { src: state.img.src, nw: state.img.nw, display: state.img.wrapDisplay }, canvases: state.totalCanvases, slot: state.slot, ctx: state.ctx, ctxBefore, failures: fails }
      }
      if (fails.length) fail('timeoutFallback', fails.join('; '))
      await closeDetail()
      await page.unroute('**/models/geo-002.glb', timeoutHandler).catch(() => {})
      await sleep(500)
    }

    // ---------- E. 快速连开/切换竞态：始终最多 1 个 canvas ----------
    {
      const raceItems = ['geo-003', 'geo-004', 'geo-005']
      const delayHandler = async (route) => {
        await sleep(650)
        await route.continue().catch(() => {})
      }
      for (const id of raceItems) await page.route(`**/models/${id}.glb`, delayHandler)
      const ctxBefore = await page.evaluate(() => ({ ...window.__ctxStats }))
      const glbBefore = glbRequests().length
      const clickCellById = async (id) => page.evaluate(({ subject, index }) => {
        const section = [...document.querySelectorAll('.collection-section')].find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === subject)
        const cells = section ? [...section.querySelectorAll('.collection-cell')] : []
        if (cells[index]) cells[index].click()
      }, { subject: ITEM_BY_ID[id].subjectName, index: Number(id.split('-')[1]) - 1 })

      await clickCellById('geo-003')
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000, polling: 60 })
      await sleep(60)
      await clickCellById('geo-004')
      await sleep(60)
      await clickCellById('geo-005')
      await page.waitForFunction((name) => (document.querySelector('.collection-detail .cd-name')?.textContent || '').trim() === name, ITEM_BY_ID['geo-005'].name, { timeout: 5000, polling: 60 })
      await waitLiveReady()
      await sleep(900)
      const state = await readCard()
      const raceFails = checkCardGeometry(state)
      const rCheck = (ok, msg) => { if (!ok) raceFails.push(msg) }
      rCheck(state.name === ITEM_BY_ID['geo-005'].name, `竞态后名称=${state.name}，应=${ITEM_BY_ID['geo-005'].name}`)
      rCheck(state.serial === 'NO. GEO-005', `竞态后编号=${state.serial}`)
      rCheck(state.totalCanvases === 1, `竞态后 canvas 数量=${state.totalCanvases}，应=1`)
      rCheck(state.totalSlots === 1, `竞态后槽位数量=${state.totalSlots}，应=1`)
      rCheck(state.slot && state.slot.ready && state.img && state.img.wrapDisplay === 'none', '竞态后最终藏品未进入实时态')
      rCheck(state.debug && !state.debug.failed && state.debug.canvases === 1 && state.debug.render && state.debug.render.triangles > 0, `竞态后 debug 异常 ${JSON.stringify(state.debug && { failed: state.debug.failed, canvases: state.debug.canvases, triangles: state.debug.render && state.debug.render.triangles })}`)
      rCheck(state.ctx.created - state.ctx.lost === 1, `竞态后活跃上下文数=${state.ctx.created - state.ctx.lost}，应=1 (created=${state.ctx.created} lost=${state.ctx.lost})`)
      rCheck(state.ctx.created - ctxBefore.created >= 1, '竞态未创建上下文')
      rCheck(glbRequests().length - glbBefore >= 1, '竞态未请求 GLB')
      await page.screenshot({ path: shot('detail-race') })
      const raceSummary = {
        finalName: state.name, serial: state.serial, canvases: state.totalCanvases, slots: state.totalSlots,
        slotReady: state.slot && state.slot.ready,
        ctxDuring: { ...state.ctx }, ctxBefore, aliveContexts: state.ctx.created - state.ctx.lost,
        activeModelTriangles: state.debug && state.debug.render && state.debug.render.triangles,
        failures: raceFails
      }
      if (raceFails.length) fail('race', raceFails.join('; '))

      // 关闭 → 全部释放
      await closeDetail()
      const afterClose = await readClosedState(page)
      raceSummary.afterClose = afterClose
      if (afterClose.canvases !== 0 || afterClose.slots !== 0 || afterClose.ctx.created !== afterClose.ctx.lost) {
        fail('raceRelease', `竞态关闭后未释放 ${JSON.stringify(afterClose)}`)
      }

      // 快速开→立即关：等延迟响应回来后仍无残留
      await clickCellById('geo-004')
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000, polling: 40 })
      await page.evaluate(() => { const mask = document.querySelector('.collection-mask'); if (mask) mask.click() })
      await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000, polling: 40 })
      await sleep(950)
      const afterQuick = await readClosedState(page)
      raceSummary.afterQuickOpenClose = afterQuick
      if (afterQuick.canvases !== 0 || afterQuick.slots !== 0 || afterQuick.ctx.created !== afterQuick.ctx.lost) {
        fail('raceQuickClose', `快速开/关后未释放 ${JSON.stringify(afterQuick)}`)
      }
      result.race = raceSummary
      for (const id of raceItems) await page.unroute(`**/models/${id}.glb`, delayHandler).catch(() => {})
    }

    // ---------- G. 页面隐藏/离开（onHide + onUnmounted）：释放 canvas 与上下文 ----------
    {
      const ctxBefore = await page.evaluate(() => ({ ...window.__ctxStats }))
      await page.evaluate(({ subject, index }) => {
        const section = [...document.querySelectorAll('.collection-section')].find((s) => (s.querySelector('.collection-section-title')?.textContent || '').trim() === subject)
        const cells = section ? [...section.querySelectorAll('.collection-cell')] : []
        if (cells[index]) cells[index].click()
      }, { subject: ITEM_BY_ID['geo-005'].subjectName, index: 4 })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000, polling: 60 })
      await waitLiveReady()
      const before = await page.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats } }))
      await page.evaluate(() => { window.location.hash = '#/pages/update/update' })
      await page.waitForFunction(() => !document.querySelector('.collection-page'), null, { timeout: 10000, polling: 100 })
      await sleep(500)
      const after = await page.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats }, hash: location.hash }))
      const pageHideFails = []
      if (before.canvases !== 1 || before.slots !== 1) pageHideFails.push(`离开前 canvas/slot=${before.canvases}/${before.slots}`)
      if (after.canvases !== 0 || after.slots !== 0) pageHideFails.push(`离开后残留 canvas/slot=${after.canvases}/${after.slots}`)
      if (after.ctx.lost !== ctxBefore.lost + 1) pageHideFails.push(`离开页面释放上下文=${after.ctx.lost - ctxBefore.lost}，应=1`)
      if (after.ctx.created !== after.ctx.lost) pageHideFails.push(`离开后上下文未平衡 ${after.ctx.created}/${after.ctx.lost}`)
      result.pageHide = { before, after, ctxBefore, failures: pageHideFails }
      if (pageHideFails.length) fail('pageHide', pageHideFails.join('; '))
    }

    const afterAll = await readClosedState(page)
    result.requests.afterAll = {
      glb: glbRequests().length,
      glbUrls: [...new Set(glbRequests().map((u) => u.split('/').pop()))],
      detail768: [...new Set(requests.filter((u) => u.includes('/images/detail-768/')).map((u) => u.split('/').pop()))]
    }
    result.checks.failureFallback = Boolean(result.failure && result.failure.state.failures.length === 0)
    result.checks.timeoutFallback = Boolean(result.timeout && result.timeout.state.failures.length === 0)
    result.checks.race = Boolean(result.race && result.race.failures.length === 0 && result.race.afterClose.canvases === 0 && result.race.afterClose.ctx.created === result.race.afterClose.ctx.lost && result.race.afterQuickOpenClose.canvases === 0 && result.race.afterQuickOpenClose.ctx.created === result.race.afterQuickOpenClose.ctx.lost)
    result.checks.pageHide = Boolean(result.pageHide && result.pageHide.failures.length === 0)
    result.checks.lockedDetail = Boolean(result.lockedDetail && result.lockedDetail.failures.length === 0)
    result.checks.afterAllReleased = afterAll.canvases === 0 && afterAll.slots === 0 && afterAll.ctx.created === afterAll.ctx.lost
    if (!result.checks.afterAllReleased) fail('release', `全部结束仍有残留 ${JSON.stringify(afterAll)}`)
    // 失败/超时回退会触发浏览器对 500/中止请求的网络类 console 报错，属预期；其余报错不允许
    const expectedConsole = result.consoleErrors.filter((text) => /Failed to load resource.*\b500\b/.test(text) || /net::ERR_ABORTED/.test(text) || /Failed to fetch|fetch.*abort/i.test(text))
    const unexpectedConsole = result.consoleErrors.filter((text) => !expectedConsole.includes(text))
    result.expectedConsoleErrors = expectedConsole
    result.unexpectedConsoleErrors = unexpectedConsole
    result.checks.noConsoleErrors = unexpectedConsole.length === 0
    if (unexpectedConsole.length) fail('console', JSON.stringify(unexpectedConsole.slice(0, 3)))
  } catch (error) {
    fail('run', String(error && error.stack || error).slice(0, 700))
  } finally {
    await ctx.close().catch(() => {})
  }
  return result
}

async function readClosedState(page) {
  return page.evaluate(() => ({
    canvases: document.querySelectorAll('canvas').length,
    slots: document.querySelectorAll('.collection-live-slot').length,
    detailOpen: Boolean(document.querySelector('.collection-detail')),
    ctx: { ...window.__ctxStats }
  }))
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
    process.stdout.write(`[detail-auto] ${res.profile} failures=${res.failures.length}\n`)
    for (const [key, ok] of Object.entries(res.checks)) process.stdout.write(`  ${ok ? 'OK' : 'FAIL'} ${key}\n`)
    if (res.placeholder) process.stdout.write(`  placeholder: gate=${res.placeholder.gateHit} checks=${JSON.stringify(res.placeholder.checks)}\n`)
    for (const row of res.live) {
      const d = row.live && row.live.debug
      const s = row.live && row.live.sample
      process.stdout.write(`  live ${row.id} ${row.failures.length ? 'FAIL' : 'OK'} canvasClient=${row.live?.canvas?.clientW}x${row.live?.canvas?.clientH} attr=${row.live?.canvas?.attrW}x${row.live?.canvas?.attrH} rect=${row.live?.canvas?.rect?.w}x${row.live?.canvas?.rect?.h} stage=${row.live?.stage?.rect?.w} glbDelta=${row.glbDelta} ctx=${row.ctxDelta.created}/${row.ctxDelta.lost} pixels=${s?.nonEmptyRatio}/${s?.avgLuminance}\n`)
    }
    if (res.failure) process.stdout.write(`  failure: canvases=${res.failure.state.canvases} static=${res.failure.state.img?.display} nw=${res.failure.state.img?.nw} ctx=${res.failure.state.ctx.created}/${res.failure.state.ctx.lost}\n`)
    if (res.timeout) process.stdout.write(`  timeout: elapsed=${res.timeout.elapsedMs}ms canvases=${res.timeout.state.canvases} static=${res.timeout.state.img?.display} ctx=${res.timeout.state.ctx.created}/${res.timeout.state.ctx.lost}\n`)
    if (res.race) process.stdout.write(`  race: final=${res.race.finalName} canvases=${res.race.canvases} slots=${res.race.slots} aliveCtx=${res.race.aliveContexts} afterClose=${res.race.afterClose.canvases}/${res.race.afterClose.ctx.created - res.race.afterClose.ctx.lost} quickClose=${res.race.afterQuickOpenClose.canvases}/${res.race.afterQuickOpenClose.ctx.created - res.race.afterQuickOpenClose.ctx.lost}\n`)
    if (res.pageHide) process.stdout.write(`  pageHide: before=${res.pageHide.before.canvases}/${res.pageHide.before.slots} after=${res.pageHide.after.canvases}/${res.pageHide.after.slots} ctx=${res.pageHide.after.ctx.created}/${res.pageHide.after.ctx.lost} hash=${res.pageHide.after.hash}\n`)
    if (res.lockedDetail) process.stdout.write(`  locked: name=${res.lockedDetail.info.name} serial=${res.lockedDetail.info.serial} canvases=${res.lockedDetail.info.totalCanvases}\n`)
    for (const f of res.failures) process.stdout.write(`  ! ${f}\n`)
  }
  fs.writeFileSync(path.join(__dirname, 'detail-live-auto-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), site: SITE, results }, null, 2))
} finally {
  await browser.close().catch(() => {})
  server.kill()
}
const failed = results.reduce((n, r) => n + r.failures.length, 0)
process.stdout.write(`[detail-auto] total failures=${failed}\n`)
process.exit(failed ? 1 : 0)
