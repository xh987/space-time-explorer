/**
 * DEF-03 断网占位与重试验收（430×932、375×812 × DPR2/DPR3）。
 * 场景：已拥有藏品详情从未打开过；768 详情图、旧 2D、GLB、网络 placeholder 全部返回 504。
 * 校验：
 * A. 详情/列表图位回退到内联本地占位图（data URI，192×192，非空白），不出现空白图位；
 * B. 详情显示「图片加载失败 / 重试」入口；实时 3D 失败释放 canvas/上下文并回退静态/占位；
 * C. 离线时再点重试仍保持本地占位与重试入口（不空白）；
 * D. 恢复网络后点重试：768 静态图与实时 3D 恢复成功，重试入口消失、单 canvas、关闭释放上下文；
 * E. 脚本错误/未捕获异常为 0；504 网络资源错误单独统计。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'
import { COLLECTIBLES } from '../../../src/data/collectibles.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const args = process.argv.slice(2).reduce((map, item, i, all) => {
  if (item.startsWith('--')) map[item.slice(2)] = all[i + 1]
  return map
}, {})
const SITE = path.resolve(args.site || path.join(ROOT, 'dist/build/h5'))
const PORT = Number(args.port || 8976)
const BASE = `http://127.0.0.1:${PORT}`
const ONLY = args.only || ''
const SHOTS = path.join(__dirname, 'def03-offline-shots')
const RESULTS = path.join(__dirname, 'def03-offline-results.json')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const TARGET = COLLECTIBLES.find((item) => item.id === 'his-001')
const PROFILE_LIST = [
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

const emulateOffline504 = async (page) => {
  const patterns = [
    '**/static/collection-3d/v1.1/images/detail-768/**',
    '**/static/collection-3d/v1.1/models/**',
    '**/static/collect/**'
  ]
  for (const pattern of patterns) {
    await page.route(pattern, (route) => route.fulfill({ status: 504, contentType: 'text/plain', body: 'Gateway Timeout (offline simulation)' }))
  }
  return patterns
}

async function readDetail(page) {
  return page.evaluate(() => {
    const px = (v) => Math.round(v * 100) / 100
    const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: px(b.x), y: px(b.y), w: px(b.width), h: px(b.height) } }
    const modal = document.querySelector('.collection-detail')
    const stage = modal && modal.querySelector('.collection-detail-img')
    const wrap = modal && modal.querySelector('.collection-detail-stage > .collection-object-image')
    const img = wrap && wrap.querySelector('img')
    const retry = modal && modal.querySelector('.collection-object-image__retry')
    const slot = modal && modal.querySelector('.collection-live-slot')
    return {
      modal: rect(modal),
      stage: rect(stage),
      wrap: wrap ? { rect: rect(wrap), cls: wrap.className, display: getComputedStyle(wrap).display } : null,
      img: img ? {
        srcPrefix: (img.getAttribute('src') || '').slice(0, 40),
        isData: (img.getAttribute('src') || '').startsWith('data:image/webp;base64,'),
        complete: img.complete,
        nw: img.naturalWidth,
        nh: img.naturalHeight,
        rect: rect(img),
        opacity: getComputedStyle(img).opacity,
        display: getComputedStyle(img).display
      } : null,
      retry: retry ? {
        visible: getComputedStyle(retry).display !== 'none' && retry.getBoundingClientRect().width > 0,
        text: retry.innerText.replace(/\s+/g, ' ').trim(),
        rect: rect(retry)
      } : null,
      slotReady: Boolean(slot && slot.classList.contains('is-ready')),
      canvases: modal ? modal.querySelectorAll('canvas').length : 0,
      totalCanvases: document.querySelectorAll('canvas').length,
      ctx: { ...window.__ctxStats },
      liveReadyText: false
    }
  })
}

async function analyzeImgNonBlank(page, selector) {
  return page.evaluate((sel) => {
    const img = document.querySelector(sel)
    if (!img) return null
    const w = img.naturalWidth
    const h = img.naturalHeight
    if (!w || !h) return { w, h, nonEmptyRatio: 0, alphaAvg: 0 }
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const c2 = canvas.getContext('2d', { willReadFrequently: true })
    c2.drawImage(img, 0, 0, w, h)
    const data = c2.getImageData(0, 0, w, h).data
    let nonEmpty = 0
    let alphaSum = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 8) { nonEmpty += 1; alphaSum += data[i + 3] }
    }
    return {
      w,
      h,
      nonEmptyRatio: Math.round((nonEmpty / (w * h)) * 10000) / 10000,
      alphaAvg: nonEmpty ? Math.round((alphaSum / nonEmpty) * 10) / 10 : 0
    }
  }, selector)
}

async function shotModal(page, file) {
  const box = await page.evaluate(() => {
    const r = document.querySelector('.collection-detail').getBoundingClientRect()
    const x = Math.max(0, r.x - 4)
    const y = Math.max(0, r.y - 4)
    return { x, y, width: Math.min(r.width + 8, innerWidth - x), height: Math.min(r.height + 8, innerHeight - y) }
  })
  await page.screenshot({ path: file, type: 'jpeg', quality: 92, clip: box, scale: 'css', timeout: 30000 })
}

async function runProfile(browser, vp) {
  const tag = `${vp.name}-dpr${vp.dpr}`
  const result = {
    profile: tag, viewport: vp.name, dpr: vp.dpr,
    requests: { detail768: [], glb: [], placeholder: [], legacy: [] },
    consoleErrors: [], network504Errors: [], pageErrors: [],
    failures: []
  }
  const fail = (key, detail) => result.failures.push(`${key}: ${detail}`)
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_SCRIPT)
  const page = await ctx.newPage()
  page.on('response', (res) => {
    const url = res.url()
    const info = { url: url.split('/').slice(-2).join('/'), status: res.status() }
    if (url.includes('/images/detail-768/his-001.webp')) result.requests.detail768.push(info)
    else if (url.endsWith('/models/his-001.glb')) result.requests.glb.push(info)
    else if (url.endsWith('/static/collect/placeholder.webp')) result.requests.placeholder.push(info)
    else if (url.endsWith('/static/collect/his-001.webp')) result.requests.legacy.push(info)
  })
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text().slice(0, 300)
    if (/Failed to load resource/.test(text) && /504/.test(text)) result.network504Errors.push(text)
    else result.consoleErrors.push(text)
  })
  page.on('pageerror', (err) => result.pageErrors.push(String(err).slice(0, 300)))

  await page.goto(`${BASE}/#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('#app')?.__vue_app__), null, { timeout: 30000 })
  await page.evaluate((owned) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    user.companionCollection = { ...(user.companionCollection || {}), owned, fragments: 72, exclusive: {} }
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
  }, [TARGET.id])
  await page.waitForFunction(() => (document.querySelector('.collection-name')?.textContent || '').trim() === '燧石火种', null, { timeout: 15000 })
  await sleep(500)

  // 打开前对 768/GLB/placeholder/旧 2D 全部返回 504（模拟断网首次打开详情）
  await emulateOffline504(page)
  await page.evaluate(() => {
    const cell = [...document.querySelectorAll('.collection-cell')].find((c) => (c.querySelector('.collection-name')?.textContent || '').trim() === '燧石火种')
    if (cell) cell.click()
  })
  await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 6000, polling: 50 })
  // 等待回退链走完：详情 768/旧图/placeholder 503 全部失败 -> 本地 data URI + 重试按钮 + GLB 失败释放上下文
  await page.waitForFunction(() => {
    const modal = document.querySelector('.collection-detail')
    const retry = modal && modal.querySelector('.collection-object-image__retry')
    const img = modal && modal.querySelector('.collection-detail-stage > .collection-object-image img')
    const ctx = window.__ctxStats
    return Boolean(retry && img && img.getAttribute('src')?.startsWith('data:image/webp;base64,') && img.complete && img.naturalWidth === 192 &&
      modal.querySelectorAll('canvas').length === 0 && ctx.created === ctx.lost)
  }, null, { timeout: 12000, polling: 80 })
  await sleep(350)

  const offline = await readDetail(page)
  offline.nonBlank = await analyzeImgNonBlank(page, '.collection-detail-stage > .collection-object-image img')
  offline.requests = JSON.parse(JSON.stringify(result.requests))
  result.offline = offline

  const expect504 = (name, list) => {
    if (!list.length || !list.every((x) => x.status === 504)) fail('offline504', `${name} 应全部 504，实际 ${JSON.stringify(list)}`)
  }
  expect504('detail-768', result.requests.detail768)
  expect504('glb', result.requests.glb)
  expect504('placeholder', result.requests.placeholder)
  if (!offline.img || !offline.img.isData || offline.img.nw !== 192 || offline.img.nh !== 192) {
    fail('localPlaceholder', `应回退到 192×192 本地 data URI 占位，实际 ${JSON.stringify(offline.img)}`)
  }
  if (!offline.nonBlank || offline.nonBlank.nonEmptyRatio <= 0.02) fail('nonBlank', `本地占位图渲染为空白：${JSON.stringify(offline.nonBlank)}`)
  if (!offline.retry || !offline.retry.visible || !/重试/.test(offline.retry.text) || !/图片加载失败/.test(offline.retry.text)) {
    fail('retryEntry', `应显示图片加载失败/重试入口，实际 ${JSON.stringify(offline.retry)}`)
  }
  if (offline.slotReady || offline.canvases !== 0 || offline.totalCanvases !== 0) {
    fail('liveFallback', `实时 3D 失败后应释放 canvas 并回退，实际 canvases=${offline.canvases}/${offline.totalCanvases} slotReady=${offline.slotReady}`)
  }
  if (offline.ctx.created !== offline.ctx.lost) fail('ctxRelease', `实时失败后上下文未释放：${JSON.stringify(offline.ctx)}`)
  if (!offline.img || !offline.img.rect || offline.img.rect.w <= 0 || offline.img.rect.h <= 0) fail('imgRect', '图位尺寸为 0（空白）')
  await shotModal(page, path.join(SHOTS, `def03-${tag}-offline-placeholder.jpg`))

  // 离线时再点重试：仍应回到本地占位 + 重试入口，不空白
  await page.locator('.collection-detail-stage .collection-object-image__retry').click({ timeout: 5000 })
  await page.waitForFunction(() => {
    const modal = document.querySelector('.collection-detail')
    const retry = modal && modal.querySelector('.collection-object-image__retry')
    const img = modal && modal.querySelector('.collection-detail-stage > .collection-object-image img')
    const ctx = window.__ctxStats
    return Boolean(retry && img && img.getAttribute('src')?.startsWith('data:image/webp;base64,') && img.complete && img.naturalWidth === 192 &&
      modal.querySelectorAll('canvas').length === 0 && ctx.created === ctx.lost)
  }, null, { timeout: 12000, polling: 80 })
  await sleep(250)
  const offlineRetry = await readDetail(page)
  offlineRetry.nonBlank = await analyzeImgNonBlank(page, '.collection-detail-stage > .collection-object-image img')
  result.offlineRetry = offlineRetry
  if (!offlineRetry.img || !offlineRetry.img.isData || offlineRetry.img.nw !== 192 || !offlineRetry.nonBlank || offlineRetry.nonBlank.nonEmptyRatio <= 0.02) {
    fail('offlineRetry', `离线重试后仍应显示本地占位图，实际 ${JSON.stringify({ img: offlineRetry.img, nonBlank: offlineRetry.nonBlank })}`)
  }
  if (!offlineRetry.retry || !offlineRetry.retry.visible) fail('offlineRetryEntry', '离线重试后丢失重试入口')

  // 恢复网络：解除 504，再点重试 → 静态 768 与实时 3D 恢复
  await page.unroute('**/static/collection-3d/v1.1/images/detail-768/**')
  await page.unroute('**/static/collection-3d/v1.1/models/**')
  await page.unroute('**/static/collect/**')
  const ctxBefore = await page.evaluate(() => ({ ...window.__ctxStats }))
  await page.locator('.collection-detail-stage .collection-object-image__retry').click({ timeout: 5000 })
  await page.waitForFunction(() => {
    const modal = document.querySelector('.collection-detail')
    const slot = modal && modal.querySelector('.collection-live-slot.is-ready')
    const canvas = modal && modal.querySelector('canvas')
    const img = modal && modal.querySelector('.collection-detail-stage > .collection-object-image img')
    const wrap = modal && modal.querySelector('.collection-detail-stage > .collection-object-image')
    const retry = modal && modal.querySelector('.collection-object-image__retry')
    const liveOk = Boolean(slot && canvas && wrap && getComputedStyle(wrap).display === 'none')
    const staticOk = Boolean(img && img.complete && img.naturalWidth === 768 && !retry)
    return liveOk || staticOk
  }, null, { timeout: 12000, polling: 80 })
  await sleep(400)
  const recovered = await readDetail(page)
  recovered.ctxBefore = ctxBefore
  result.recovered = recovered
  if (recovered.retry && recovered.retry.visible) fail('recoveredRetry', '恢复后重试入口应隐藏')
  if (!recovered.slotReady || recovered.canvases !== 1) fail('recoveredLive', `恢复后应出现实时 3D 单 canvas，实际 slotReady=${recovered.slotReady} canvases=${recovered.canvases}`)
  await shotModal(page, path.join(SHOTS, `def03-${tag}-after-retry-live.jpg`))

  // 关闭详情：canvas/上下文释放
  const beforeClose = await page.evaluate(() => ({ ...window.__ctxStats }))
  await page.evaluate(() => {
    const btn = document.querySelector('.collection-detail .collection-detail-btn')
    if (btn) btn.click()
  })
  await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 5000 })
  await sleep(300)
  const afterClose = await page.evaluate((before) => ({
    canvases: document.querySelectorAll('canvas').length,
    slots: document.querySelectorAll('.collection-live-slot').length,
    ctx: { ...window.__ctxStats },
    before
  }), beforeClose)
  result.afterClose = afterClose
  if (afterClose.canvases !== 0 || afterClose.slots !== 0) fail('closeRelease', `关闭后残留 canvas/slot：${afterClose.canvases}/${afterClose.slots}`)
  if (afterClose.ctx.created !== afterClose.ctx.lost) fail('closeCtx', `关闭后上下文未释放：${JSON.stringify(afterClose.ctx)}`)

  if (result.consoleErrors.length) fail('consoleErrors', `非网络 console error：${JSON.stringify(result.consoleErrors.slice(0, 3))}`)
  if (result.pageErrors.length) fail('pageErrors', `未捕获异常：${JSON.stringify(result.pageErrors.slice(0, 3))}`)
  await ctx.close()
  return result
}

const server = await startServer()
const browser = await chromium.launch({
  executablePath: '/opt/google/chrome/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
})
const results = []
try {
  for (const vp of PROFILE_LIST.filter((p) => !ONLY || `${p.name}-dpr${p.dpr}`.includes(ONLY))) {
    const t0 = Date.now()
    const row = await runProfile(browser, vp)
    row.elapsedMs = Date.now() - t0
    results.push(row)
    console.log(`[def03] ${row.profile} failures=${row.failures.length} consoleErrors=${row.consoleErrors.length} network504=${row.network504Errors.length} elapsedMs=${row.elapsedMs}`)
    for (const f of row.failures) console.log('  FAIL:', f)
    const off = row.offline || {}
    console.log(`  offline img=${off.img && off.img.srcPrefix} ${off.img && off.img.nw}x${off.img && off.img.nh} nonEmpty=${off.nonBlank && off.nonBlank.nonEmptyRatio} retry=${off.retry && off.retry.visible} canvases=${off.canvases} ctx=${off.ctx && off.ctx.created}/${off.ctx && off.ctx.lost}`)
    console.log(`  req detail768=${JSON.stringify(row.requests.detail768)} glb=${JSON.stringify(row.requests.glb)} placeholder=${JSON.stringify(row.requests.placeholder)} legacy=${JSON.stringify(row.requests.legacy)}`)
    console.log(`  recovered slotReady=${row.recovered && row.recovered.slotReady} canvases=${row.recovered && row.recovered.canvases} retry=${row.recovered && row.recovered.retry && row.recovered.retry.visible} closeCtx=${row.afterClose && row.afterClose.ctx.created}/${row.afterClose && row.afterClose.ctx.lost}`)
  }
  const totalFailures = results.reduce((sum, r) => sum + r.failures.length, 0)
  fs.writeFileSync(RESULTS, JSON.stringify({ ok: totalFailures === 0, totalFailures, results }, null, 2))
  console.log(`[def03] total failures=${totalFailures}`)
  process.exitCode = totalFailures ? 1 : 0
} finally {
  await browser.close()
  server.kill('SIGTERM')
}
