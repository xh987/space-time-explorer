/**
 * B10 收尾全量校验（430×932 / 375×812）：
 * - Node 侧：100 件映射完整性（GLB SHA/字节/面数、列表 256 / 详情 768 WebP 尺寸与 SHA）、未映射 0、总面数/总字节
 * - 浏览器侧：五学科全部展开 20 件 = 100 件列表（名称顺序、256 静态图、零锁定/零 canvas/零 GLB）、100 件全量列表截图
 * - 抽检 10 件跨批次实时 3D（每学科 2 件）：静态 768 → 开关 → 1 canvas/1 GLB/1 上下文 → 关闭释放
 * 用法：node b10-final-verify.mjs [--port 8912]
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const MAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/packageQuiz/collection/collection-object-map.json'), 'utf8'))
const STATIC_ROOT = path.join(ROOT, 'src/static/collection-3d/v1.1')
const args = Object.fromEntries(process.argv.slice(2).reduce((rows, item, i, all) => {
  if (item.startsWith('--')) rows.push([item.slice(2), all[i + 1]])
  return rows
}, []))
const PORT = Number(args.port || 8912)
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, 'b10-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
const VIEWPORTS = [{ name: '430x932', width: 430, height: 932 }, { name: '375x812', width: 375, height: 812 }]
const SUBJECTS = [
  { id: 'his', prefix: 'his', name: '历史' },
  { id: 'geo', prefix: 'geo', name: '地理' },
  { id: 'mor', prefix: 'mor', name: '道德与法治' },
  { id: 'bio', prefix: 'bio', name: '生物' },
  { id: 'che', prefix: 'che', name: '化学' }
]
// 抽检 10 件：每学科 2 件，覆盖 B01–B10
const SAMPLE_IDS = ['his-001', 'his-019', 'geo-007', 'geo-018', 'mor-004', 'mor-018', 'bio-008', 'bio-020', 'che-012', 'che-019']
const ALL_IDS = MAP.batches.flatMap((batch) => batch.ids)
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

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function webpSize(buffer) {
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') return null
  let offset = 12
  while (offset + 8 <= buffer.length) {
    const type = buffer.toString('ascii', offset, offset + 4)
    const size = buffer.readUInt32LE(offset + 4)
    const data = offset + 8
    if (type === 'VP8X') {
      return { width: 1 + buffer.readUIntLE(data + 4, 3), height: 1 + buffer.readUIntLE(data + 7, 3) }
    }
    if (type === 'VP8 ') {
      return { width: buffer.readUInt16LE(data + 6) & 0x3fff, height: buffer.readUInt16LE(data + 8) & 0x3fff }
    }
    if (type === 'VP8L') {
      const bits = buffer.readUInt32LE(data + 1)
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
    }
    offset = data + size + (size % 2)
  }
  return null
}

function glbInfo(file) {
  const buffer = fs.readFileSync(file)
  if (buffer.readUInt32LE(0) !== 0x46546c67 || buffer.readUInt32LE(4) !== 2) return null
  const jsonLength = buffer.readUInt32LE(12)
  if (buffer.readUInt32LE(16) !== 0x4e4f534a) return null
  const json = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength))
  let triangles = 0
  for (const mesh of json.meshes || []) {
    for (const primitive of mesh.primitives || []) {
      const accessor = primitive.indices != null
        ? json.accessors[primitive.indices]
        : json.accessors[primitive.attributes.POSITION]
      if (accessor) triangles += Math.floor(accessor.count / 3)
    }
  }
  return { bytes: buffer.length, triangles, meshes: (json.meshes || []).length }
}

function checkAssetIntegrity() {
  const out = { mappedCount: 0, batches: MAP.batches.length, items: Object.keys(MAP.items).length, unmapped: MAP.unmappedCollectibles.count, failures: [], totals: { triangles: 0, glbBytes: 0, listBytes: 0, detailBytes: 0 } }
  const ids = Object.keys(MAP.items).filter((id) => id !== 'challenge_star_300')
  out.mappedCount = ids.length
  if (ids.length !== 100) out.failures.push(`映射件数 ${ids.length} 应为 100`)
  if (MAP.batches.length !== 10) out.failures.push(`批次数 ${MAP.batches.length} 应为 10`)
  if (MAP.unmappedCollectibles.count !== 0) out.failures.push(`未映射 ${MAP.unmappedCollectibles.count} 应为 0`)
  if (JSON.stringify([...ids].sort()) !== JSON.stringify([...ALL_IDS].sort())) out.failures.push('items 与 batches 汇总不一致')
  for (const id of ids) {
    const item = MAP.items[id]
    const glbPath = path.join(STATIC_ROOT, item.glb)
    const listPath = path.join(STATIC_ROOT, item.list.webp)
    const detailPath = path.join(STATIC_ROOT, item.detail.webp)
    for (const file of [glbPath, listPath, detailPath]) {
      if (!fs.existsSync(file)) out.failures.push(`缺文件 ${path.relative(ROOT, file)}`)
    }
    if (!fs.existsSync(glbPath) || !fs.existsSync(listPath) || !fs.existsSync(detailPath)) continue
    const glbBuf = fs.readFileSync(glbPath)
    const glb = glbInfo(glbPath)
    if (!glb) out.failures.push(`${id} GLB 非法`)
    if (sha256(glbPath) !== item.source.sha256.glb) out.failures.push(`${id} GLB sha 不符`)
    if (glbBuf.length !== item.source.glbBytes) out.failures.push(`${id} GLB 字节 ${glbBuf.length} != ${item.source.glbBytes}`)
    if (glb && glb.triangles !== item.source.triangles) out.failures.push(`${id} 面数 ${glb.triangles} != ${item.source.triangles}`)
    if (sha256(listPath) !== item.source.sha256.list) out.failures.push(`${id} 列表图 sha 不符`)
    if (sha256(detailPath) !== item.source.sha256.detail) out.failures.push(`${id} 详情图 sha 不符`)
    const listBuf = fs.readFileSync(listPath)
    const detailBuf = fs.readFileSync(detailPath)
    const ls = webpSize(listBuf)
    const ds = webpSize(detailBuf)
    if (!ls || ls.width !== 256 || ls.height !== 256) out.failures.push(`${id} 列表图尺寸 ${JSON.stringify(ls)}`)
    if (!ds || ds.width !== 768 || ds.height !== 768) out.failures.push(`${id} 详情图尺寸 ${JSON.stringify(ds)}`)
    out.totals.triangles += item.source.triangles
    out.totals.glbBytes += item.source.glbBytes
    out.totals.listBytes += listBuf.length
    out.totals.detailBytes += detailBuf.length
  }
  return out
}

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
    child.stderr.on('data', (chunk) => { out += chunk.toString() })
  })
}

async function seedAndOpen(page) {
  await page.goto(`${BASE}/#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('#app').__vue_app__), null, { timeout: 30000 })
  await page.waitForFunction(() => document.querySelectorAll('.card-object').length === 4, null, { timeout: 15000 })
  await page.evaluate((owned) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    const game = pinia._s.get('game')
    user.companionCollection = { ...(user.companionCollection || {}), owned, fragments: 42, exclusive: {} }
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
    if (game) game.achievements = ['challenge_star_300']
  }, ALL_IDS)
  await sleep(800)
}

async function expandAll(page) {
  for (let index = 0; index < SUBJECTS.length; index += 1) {
    const section = page.locator('.collection-section').nth(index)
    await section.scrollIntoViewIfNeeded()
    if (!(await section.locator('.collection-cell').count())) {
      await section.locator('.collection-section-head').click()
      await page.waitForFunction((i) => {
        const sec = document.querySelectorAll('.collection-section')[i]
        return Boolean(sec && sec.querySelectorAll('.collection-cell').length > 0)
      }, index, { timeout: 5000 })
      await sleep(350)
    }
    const more = section.locator('.collection-more')
    if (await more.count()) {
      await more.scrollIntoViewIfNeeded()
      await more.click()
      await page.waitForFunction((i) => {
        const sec = document.querySelectorAll('.collection-section')[i]
        return Boolean(sec && sec.querySelectorAll('.collection-cell').length >= 20)
      }, index, { timeout: 5000 })
      await sleep(500)
    }
  }
}

async function ensureAllListImages(page, result) {
  const total = await page.locator('.collection-section .collection-cell').count()
  result.loaded = 0
  for (let i = 0; i < total; i += 1) {
    const cell = page.locator('.collection-section .collection-cell').nth(i)
    await cell.scrollIntoViewIfNeeded()
    try {
      await page.waitForFunction((idx) => {
        const node = document.querySelectorAll('.collection-section .collection-cell')[idx]
        const img = node && node.querySelector('.collection-object-image img')
        return Boolean(img && img.complete && img.naturalWidth > 0)
      }, i, { timeout: 6000 })
      result.loaded += 1
    } catch (error) {
      result.failures.push(`列表图未加载 #${i}`)
    }
  }
  await sleep(400)
}

async function runViewport(browser, viewport) {
  const result = {
    viewport: viewport.name,
    checks: {},
    sample: [],
    failures: [],
    consoleErrors: [],
    brokenRequests: []
  }
  const fail = (key, detail) => result.failures.push(`${key}: ${detail}`)
  const tag = viewport.name
  const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_CTX_STATS)
  const page = await ctx.newPage()
  const requests = []
  page.on('request', (req) => requests.push(req.url()))
  page.on('response', (res) => { if (res.status() >= 400) result.brokenRequests.push({ url: res.url(), status: res.status() }) })
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err)))
  const ctxStats = () => page.evaluate(() => ({ ...(window.__ctxStats || { created: 0, lost: 0 }) }))
  const glbUrls = () => requests.filter((url) => /collection-3d\/v1\.1\/.*\.glb(\?|$)/.test(url))
  try {
    await seedAndOpen(page)
    await expandAll(page)
    const loadInfo = { loaded: 0, failures: [] }
    await ensureAllListImages(page, loadInfo)
    result.checks.listLoad = { cells: await page.locator('.collection-section .collection-cell').count(), loaded: loadInfo.loaded }
    for (const f of loadInfo.failures) fail('listLoad', f)

    // 五学科 20 件全量列表：名称/顺序/256 图/零锁定
    // 页面按 id 升序展示（his-001..020 与 COLLECTIBLES 池顺序一致），非批次交付顺序
    const expectedBySubject = SUBJECTS.map((subject) => ALL_IDS.filter((id) => id.startsWith(`${subject.prefix}-`)).sort())
    const sections = await page.evaluate((expected) => {
      return [...document.querySelectorAll('.collection-section')].map((sec, idx) => {
        const cells = [...sec.querySelectorAll('.collection-cell')].map((cell) => {
          const img = cell.querySelector('.collection-object-image img')
          return {
            name: (cell.querySelector('.collection-name')?.textContent || '').trim(),
            src: img ? (img.getAttribute('src') || '') : '',
            nw: img ? img.naturalWidth : 0,
            nh: img ? img.naturalHeight : 0,
            complete: img ? img.complete : false,
            locked: cell.classList.contains('is-locked'),
            lockBadge: Boolean(cell.querySelector('.collection-lock')),
            frag: (cell.querySelector('.collection-frag')?.textContent || '').trim()
          }
        })
        const rects = [...sec.querySelectorAll('.collection-cell')].slice(0, 5).map((el) => {
          const r = el.getBoundingClientRect()
          return { x: Math.round(r.x), y: Math.round(r.y) }
        })
        return {
          index: idx,
          title: (sec.querySelector('.collection-section-title')?.textContent || '').trim(),
          countText: (sec.querySelector('.collection-section-count')?.textContent || '').trim(),
          cells,
          firstRowX: [...new Set(rects.filter((r) => r.y === rects[0]?.y).map((r) => r.x))].sort((a, b) => a - b)
        }
      })
    }, expectedBySubject)
    result.checks.list = sections.map((sec) => ({
      index: sec.index,
      title: sec.title,
      countText: sec.countText,
      cells: sec.cells.length,
      ok256: sec.cells.filter((cell, i) => {
        const id = expectedBySubject[sec.index]?.[i]
        return cell.nw === 256 && cell.nh === 256 && cell.src.endsWith(`/images/list-256/${id}.webp`)
      }).length,
      locked: sec.cells.filter((cell) => cell.locked || cell.lockBadge || cell.frag).length,
      names: sec.cells.map((cell) => cell.name),
      firstRowX: sec.firstRowX
    }))
    if (sections.length !== 5) fail('sections', `学科区数量 ${sections.length}`)
    for (let idx = 0; idx < SUBJECTS.length; idx += 1) {
      const sec = sections[idx]
      const expectedIds = expectedBySubject[idx]
      const expectedNames = expectedIds.map((id) => MAP.items[id].name)
      if (!sec) { fail('subject', `缺少学科区 ${idx}`); continue }
      if (sec.cells.length !== 20) fail(`subject_${SUBJECTS[idx].id}`, `列表数量 ${sec.cells.length}`)
      if (sec.countText !== '20/20') fail(`subject_${SUBJECTS[idx].id}`, `进度 ${sec.countText}`)
      if (sec.cells.map((c) => c.name).join('|') !== expectedNames.join('|')) fail(`subject_${SUBJECTS[idx].id}`, `名称/顺序不符 ${JSON.stringify(sec.cells.map((c) => c.name))}`)
      if (sec.cells.some((c) => c.locked || c.lockBadge || c.frag)) fail(`subject_${SUBJECTS[idx].id}`, '已拥有列表出现锁定/残片')
      if (result.checks.list[idx].ok256 !== 20) fail(`subject_${SUBJECTS[idx].id}`, `256 静态图 ${result.checks.list[idx].ok256}/20`)
      if (sec.firstRowX.length !== 5) fail(`subject_${SUBJECTS[idx].id}`, `首行不是 5 列 ${JSON.stringify(sec.firstRowX)}`)
    }
    const totalCells = sections.reduce((sum, sec) => sum + sec.cells.length, 0)
    const totalOk256 = result.checks.list.reduce((sum, sec) => sum + sec.ok256, 0)
    const listStats = {
      cells: totalCells,
      ok256: totalOk256,
      canvases: await page.evaluate(() => document.querySelectorAll('canvas').length),
      ctx: await ctxStats(),
      glbRequests: glbUrls().length,
      liveSlots: await page.locator('.collection-live-slot').count(),
      listImgRequests: requests.filter((url) => /\/images\/list-256\/.+\.webp/.test(url)).length
    }
    result.checks.listStats = listStats
    if (totalCells !== 100 || totalOk256 !== 100) fail('list', `100 件统计 cells=${totalCells} ok256=${totalOk256}`)
    if (listStats.canvases !== 0 || listStats.ctx.created !== 0 || listStats.glbRequests !== 0 || listStats.liveSlots !== 0) fail('list', `列表层创建实时 3D ${JSON.stringify(listStats)}`)

    // 100 件全量列表截图（整页 + 分学科）
    await page.evaluate(() => window.scrollTo(0, 0))
    await sleep(400)
    await page.screenshot({ path: path.join(SHOTS, `${tag}-final-100-list.png`), fullPage: true })
    for (let idx = 0; idx < SUBJECTS.length; idx += 1) {
      await page.locator('.collection-section').nth(idx).screenshot({ path: path.join(SHOTS, `${tag}-final-list-${SUBJECTS[idx].id}.png`) })
    }

    // 抽检 10 件实时 3D
    let liveOpened = 0
    for (const id of SAMPLE_IDS) {
      const subject = SUBJECTS.find((s) => id.startsWith(`${s.prefix}-`))
      const subjectIndex = SUBJECTS.indexOf(subject)
      const subjectIds = expectedBySubject[subjectIndex]
      const cellIndex = subjectIds.indexOf(id)
      const meta = MAP.items[id]
      const row = { id, name: meta.name, expectedBytes: meta.source.glbBytes, failures: [] }
      const rowFail = (detail) => { row.failures.push(detail); fail(`sample_${id}`, detail) }
      try {
        const cell = page.locator('.collection-section').nth(subjectIndex).locator('.collection-cell').nth(cellIndex)
        await cell.scrollIntoViewIfNeeded()
        await cell.click()
        await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000 })
        await page.waitForFunction(() => {
          const img = document.querySelector('.collection-detail .collection-object-image img')
          return Boolean(img && img.complete && img.naturalWidth > 0)
        }, null, { timeout: 5000 })
        await sleep(350)
        const glbBefore = glbUrls().length
        const ctxBefore = await ctxStats()
        const staticInfo = await page.evaluate(() => {
          const img = document.querySelector('.collection-detail .collection-object-image img')
          const toggle = document.querySelector('.collection-live-toggle')
          return {
            src: img ? (img.getAttribute('src') || '') : '',
            nw: img ? img.naturalWidth : 0,
            nh: img ? img.naturalHeight : 0,
            canvases: document.querySelectorAll('canvas').length,
            toggle: toggle ? toggle.textContent.trim() : '',
            name: (document.querySelector('.collection-detail-name')?.textContent || '').trim()
          }
        })
        row.static = staticInfo
        if (!staticInfo.src.includes(`/images/detail-768/${id}.webp`) || staticInfo.nw !== 768 || staticInfo.nh !== 768) rowFail(`静态 768 异常 ${JSON.stringify(staticInfo)}`)
        if (staticInfo.name !== meta.name) rowFail(`名称 ${staticInfo.name}`)
        if (staticInfo.toggle !== '实时 3D（实验）' || staticInfo.canvases !== 0) rowFail(`默认应关且 0 canvas ${JSON.stringify(staticInfo)}`)
        if (glbUrls().length !== glbBefore) rowFail('默认关闭时请求了 GLB')
        const t0 = Date.now()
        await page.locator('.collection-live-toggle').click()
        await page.waitForFunction(() => {
          const slot = document.querySelector('.collection-live-slot')
          const canvas = slot && slot.querySelector('canvas')
          return Boolean(slot && slot.classList.contains('is-ready') && canvas && canvas.width > 0)
        }, null, { timeout: 12000 })
        const readyMs = Date.now() - t0
        await sleep(300)
        const live = await page.evaluate(() => {
          const slot = document.querySelector('.collection-live-slot')
          const canvas = slot ? slot.querySelector('canvas') : null
          const img = document.querySelector('.collection-detail .collection-object-image')
          return {
            canvases: document.querySelectorAll('canvas').length,
            modalCanvases: document.querySelectorAll('.collection-detail canvas').length,
            canvas: canvas ? { w: canvas.width, h: canvas.height } : null,
            staticDisplay: img ? getComputedStyle(img).display : '',
            toggle: (document.querySelector('.collection-live-toggle')?.textContent || '').trim(),
            ctx: { ...(window.__ctxStats || { created: 0, lost: 0 }) }
          }
        })
        const newGlbs = glbUrls().slice(glbBefore)
        row.live = { readyMs, ...live, newGlbs }
        if (live.canvases !== 1 || live.modalCanvases !== 1) rowFail(`canvas 数量 ${live.canvases}/${live.modalCanvases}`)
        if (live.staticDisplay !== 'none' || live.toggle !== '关闭实时 3D') rowFail(`静态图/开关 ${JSON.stringify(live)}`)
        if (newGlbs.length !== 1 || !newGlbs[0].endsWith(`/models/${id}.glb`)) rowFail(`GLB 请求 ${JSON.stringify(newGlbs)}`)
        if (live.ctx.created - ctxBefore.created !== 1) rowFail(`上下文新增 ${live.ctx.created - ctxBefore.created}`)
        await page.screenshot({ path: path.join(SHOTS, `${tag}-sample-${id}-live.png`) })
        await page.locator('.collection-live-slot canvas').screenshot({ path: path.join(SHOTS, `${tag}-sample-${id}-canvas.png`) })
        await page.locator('.collection-live-toggle').click()
        await page.waitForFunction(() => !document.querySelector('canvas'), null, { timeout: 5000 })
        await sleep(220)
        const off = await page.evaluate(() => {
          const img = document.querySelector('.collection-detail .collection-object-image')
          return {
            canvases: document.querySelectorAll('canvas').length,
            staticDisplay: img ? getComputedStyle(img).display : '',
            toggle: (document.querySelector('.collection-live-toggle')?.textContent || '').trim(),
            ctx: { ...(window.__ctxStats || { created: 0, lost: 0 }) }
          }
        })
        row.off = off
        if (off.canvases !== 0 || off.staticDisplay === 'none' || !off.toggle.includes('实时 3D（实验）')) rowFail(`关闭后状态 ${JSON.stringify(off)}`)
        if (off.ctx.lost - ctxBefore.lost !== 1) rowFail(`未释放 ${JSON.stringify(off.ctx)}`)
        await page.locator('.collection-detail-btn', { hasText: '知道了' }).click()
        await page.waitForFunction(() => !document.querySelector('.collection-detail') && !document.querySelector('canvas'), null, { timeout: 5000 })
        await sleep(150)
        liveOpened += 1
      } catch (error) {
        rowFail(String(error && error.message || error).slice(0, 240))
        await page.locator('.collection-mask').click({ position: { x: 8, y: 8 } }).catch(() => {})
        await sleep(250)
      }
      result.sample.push(row)
    }
    const ctxEnd = await ctxStats()
    result.checks.mainEnd = {
      canvases: await page.evaluate(() => document.querySelectorAll('canvas').length),
      ctx: ctxEnd,
      liveOpened,
      glbUrls: glbUrls()
    }
    if (ctxEnd.created !== liveOpened || ctxEnd.lost !== liveOpened) fail('mainEnd', `上下文计数 ${JSON.stringify({ ...ctxEnd, liveOpened })}`)
    if (glbUrls().length !== liveOpened) fail('mainEnd', `GLB 请求数 ${glbUrls().length} 应等于打开次数 ${liveOpened}`)
  } catch (error) {
    fail('exception', String(error && error.stack || error).slice(0, 500))
  } finally {
    await ctx.close()
  }
  return result
}

const assetIntegrity = checkAssetIntegrity()
process.stdout.write(`[b10-final] assetIntegrity mapped=${assetIntegrity.mappedCount} triangles=${assetIntegrity.totals.triangles} glbBytes=${assetIntegrity.totals.glbBytes} failures=${assetIntegrity.failures.length}\n`)
const server = await startServer()
const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', args: LAUNCH_ARGS })
browser.on('disconnected', () => process.stdout.write('[browser disconnected]\n'))
const results = []
try {
  for (const viewport of VIEWPORTS) {
    process.stdout.write(`[b10-final] ${viewport.name} ... `)
    const r = await runViewport(browser, viewport)
    results.push(r)
    const liveOk = r.sample.filter((row) => row.failures.length === 0 && row.live).length
    process.stdout.write(`${r.failures.length ? 'FAIL ' + r.failures.length : 'PASS'} (list ${r.checks.listStats?.ok256 ?? 0}/100, live ${liveOk}/${SAMPLE_IDS.length})\n`)
    for (const f of r.failures) process.stdout.write(`  - ${f}\n`)
    for (const e of r.consoleErrors.slice(0, 3)) process.stdout.write(`  console: ${e.slice(0, 200)}\n`)
  }
  fs.writeFileSync(path.join(__dirname, 'b10-final-results.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    assetIntegrity,
    sampleIds: SAMPLE_IDS,
    viewports: results
  }, null, 2))
  process.exitCode = (assetIntegrity.failures.length || results.some((r) => r.failures.length)) ? 1 : 0
} finally {
  await browser.close()
  server.kill()
}
