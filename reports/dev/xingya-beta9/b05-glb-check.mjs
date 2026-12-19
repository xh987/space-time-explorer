/**
 * B05 十件 GLB 逐件加载校验（430×932 / 375×812）：
 * - 静态 768 图先出；打开实验开关后仅 1 个 canvas / 1 次 GLB 请求
 * - 记录每件 GLB 响应字节（与映射 source.glbBytes 核对）、加载首帧耗时
 * - 关闭详情后 canvas=0、WebGL 上下文释放
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const MAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/packageQuiz/collection/collection-object-map.json'), 'utf8'))
const IDS = MAP.batches[4].ids
const PORT = 8905
const BASE = `http://127.0.0.1:${PORT}`
const VIEWPORTS = [{ name: '430x932', width: 430, height: 932 }, { name: '375x812', width: 375, height: 812 }]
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

async function runViewport(browser, viewport) {
  const result = { viewport: viewport.name, items: [], failures: [], consoleErrors: [] }
  const fail = (key, detail) => result.failures.push(`${key}: ${detail}`)
  const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_CTX_STATS)
  const page = await ctx.newPage()
  const glbRequests = []
  const glbResponses = []
  page.on('request', (req) => {
    if (/collection-3d\/v1\.1\/models\/.+\.glb(\?|$)/.test(req.url())) glbRequests.push(req.url())
  })
  page.on('response', (res) => {
    if (!/collection-3d\/v1\.1\/models\/.+\.glb(\?|$)/.test(res.url())) return
    const entry = { url: res.url(), status: res.status(), bytes: null }
    glbResponses.push(entry)
    res.body().then((buf) => { entry.bytes = buf ? buf.length : null }).catch(() => { entry.bytes = null })
  })
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err)))
  try {
    await page.goto(`${BASE}/#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('#app').__vue_app__), null, { timeout: 30000 })
    await page.waitForFunction(() => document.querySelectorAll('.card-object').length === 4, null, { timeout: 15000 })
    await page.evaluate((owned) => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      const game = pinia._s.get('game')
      user.companionCollection = { ...(user.companionCollection || {}), owned, fragments: 100, exclusive: {} }
      if (typeof user.saveToStorage === 'function') user.saveToStorage()
      if (game) game.achievements = ['challenge_star_300']
    }, IDS)
    await sleep(700)
    // B03 道德与法治在第二个学科折叠区：先展开道德与法治学科，再显示全部 20 件（geo-001..010 已映射 + geo-011..020 占位）
    const geo = page.locator('.collection-section').filter({ has: page.locator('.collection-section-title', { hasText: '道德与法治' }) }).first()
    await geo.scrollIntoViewIfNeeded()
    if (!(await geo.locator('.collection-cell').count())) {
      await geo.locator('.collection-section-head').click()
      await page.waitForFunction(() => {
        const sections = [...document.querySelectorAll('.collection-section')]
        const target = sections.find((el) => (el.querySelector('.collection-section-title')?.textContent || '').trim() === '道德与法治')
        return Boolean(target && target.querySelectorAll('.collection-cell').length > 0)
      }, null, { timeout: 5000 })
      await sleep(400)
    }
    const more = geo.locator('.collection-more')
    if (await more.count()) {
      await more.click()
      await page.waitForFunction(() => {
        const sections = [...document.querySelectorAll('.collection-section')]
        const target = sections.find((el) => (el.querySelector('.collection-section-title')?.textContent || '').trim() === '道德与法治')
        return Boolean(target && target.querySelectorAll('.collection-cell').length >= 20)
      }, null, { timeout: 5000 })
    }
    await sleep(600)
    for (const id of IDS) {
      process.stdout.write(`[item ${id}] `)
      const meta = MAP.items[id]
      const row = { id, name: meta.name, expectedBytes: meta.source.glbBytes, triangles: meta.source.triangles, camera: meta.camera, ok: false }
      try {
        const cell = page.locator('.collection-cell', { hasText: meta.name }).first()
        await cell.scrollIntoViewIfNeeded()
        await cell.click()
        await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 5000 })
        await sleep(350)
        const staticImg = await page.evaluate(() => {
          const img = document.querySelector('.collection-detail .collection-object-image img')
          return img ? { src: img.getAttribute('src') || '', nw: img.naturalWidth } : null
        })
        row.static = staticImg
        if (!staticImg || !staticImg.src.includes(`/images/detail-768/${id}.webp`) || staticImg.nw !== 768) fail(id, `静态 768 图异常 ${JSON.stringify(staticImg)}`)
        const reqStart = glbRequests.length
        const respStart = glbResponses.length
        const ctxStart = await page.evaluate(() => ({ ...(window.__ctxStats || { created: 0, lost: 0 }) }))
        const t0 = Date.now()
        await page.locator('.collection-live-toggle').click()
        await page.waitForFunction(() => {
          const slot = document.querySelector('.collection-live-slot')
          const canvas = slot && slot.querySelector('canvas')
          return Boolean(slot && slot.classList.contains('is-ready') && canvas && canvas.width > 0)
        }, null, { timeout: 10000 })
        row.openMs = Date.now() - t0
        await sleep(150)
        // 等响应体大小读完
        for (let i = 0; i < 30; i += 1) {
          if (glbResponses.slice(respStart).some((entry) => entry.bytes != null)) break
          await sleep(50)
        }
        const view = await page.evaluate(() => {
          const slot = document.querySelector('.collection-live-slot')
          const canvas = slot ? slot.querySelector('canvas') : null
          const img = document.querySelector('.collection-detail .collection-object-image')
          return {
            canvases: document.querySelectorAll('canvas').length,
            canvas: canvas ? { w: canvas.width, h: canvas.height } : null,
            staticDisplay: img ? getComputedStyle(img).display : '',
            toggle: (document.querySelector('.collection-live-toggle')?.textContent || '').trim(),
            ctx: { ...(window.__ctxStats || { created: 0, lost: 0 }) }
          }
        })
        const newResp = glbResponses.slice(respStart)
        row.glblUrl = glbRequests.slice(reqStart)
        row.responses = newResp
        row.canvases = view.canvases
        row.canvasSize = view.canvas
        row.staticDisplay = view.staticDisplay
        row.ctxBefore = ctxStart
        row.ctxAfter = view.ctx
        const resp = newResp[0]
        row.bytes = resp ? resp.bytes : null
        row.ok = true
        if (row.glblUrl.length !== 1 || !row.glblUrl[0].endsWith(`/models/${id}.glb`)) fail(id, `GLB 请求 ${JSON.stringify(row.glblUrl)}`)
        if (!resp || resp.status !== 200 || resp.bytes !== meta.source.glbBytes) fail(id, `GLB 响应 ${JSON.stringify(resp)}`)
        if (view.canvases !== 1 || !view.canvas || view.staticDisplay !== 'none') fail(id, `实时画面异常 ${JSON.stringify(view)}`)
        if (view.toggle !== '关闭实时 3D') fail(id, `开关 ${view.toggle}`)
        if (view.ctx.created - ctxStart.created !== 1) fail(id, `上下文新增 ${view.ctx.created - ctxStart.created}`)
        await page.locator('.collection-detail-btn', { hasText: '知道了' }).click()
        await page.waitForFunction(() => !document.querySelector('.collection-detail') && !document.querySelector('canvas'), null, { timeout: 5000 })
        await sleep(120)
        const afterClose = await page.evaluate(() => ({
          canvases: document.querySelectorAll('canvas').length,
          ctx: { ...(window.__ctxStats || { created: 0, lost: 0 }) },
          slots: document.querySelectorAll('.collection-live-slot').length
        }))
        row.afterClose = afterClose
        if (afterClose.ctx.lost - ctxStart.lost !== 1) fail(id, `关闭未释放 ${JSON.stringify(afterClose)}`)
      } catch (error) {
        row.error = String(error && error.message || error).slice(0, 240)
        fail(id, row.error)
        await page.locator('.collection-mask').click({ position: { x: 8, y: 8 } }).catch(() => {})
        await sleep(200)
      }
      result.items.push(row)
    }
    const glbOnList = glbRequests.length - result.items.filter((row) => row.responses && row.responses.length).length
    // 每次打开只应有 1 个请求；含失败项时总请求可能多于成功项，按逐项记录判断即可
    result.totals = {
      glbRequests: glbRequests.length,
      contextsCreated: (await page.evaluate(() => window.__ctxStats?.created || 0)),
      contextsLost: (await page.evaluate(() => window.__ctxStats?.lost || 0)),
      canvases: await page.locator('canvas').count(),
      glbOnListCheck: glbOnList
    }
  } catch (error) {
    fail('exception', String(error && error.stack || error).slice(0, 500))
  } finally {
    await ctx.close()
  }
  return result
}

const server = await startServer()
const browser = await chromium.launch({
  executablePath: '/opt/google/chrome/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
})
browser.on('disconnected', () => process.stdout.write('[browser disconnected]\n'))
const results = []
try {
  for (const viewport of VIEWPORTS) {
    process.stdout.write(`[b05-glb] ${viewport.name} ... `)
    const r = await runViewport(browser, viewport)
    results.push(r)
    process.stdout.write(`${r.failures.length ? 'FAIL ' + r.failures.length : 'PASS'} (${r.items.filter((x) => x.ok).length}/${IDS.length})\n`)
    for (const f of r.failures) process.stdout.write(`  - ${f}\n`)
    for (const e of r.consoleErrors.slice(0, 3)) process.stdout.write(`  console: ${e.slice(0, 200)}\n`)
  }
  fs.writeFileSync(path.join(__dirname, 'b05-glb-results.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    viewports: results
  }, null, 2))
  process.exitCode = results.some((r) => r.failures.length) ? 1 : 0
} finally {
  await browser.close()
  server.kill()
}
