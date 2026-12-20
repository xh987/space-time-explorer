/**
 * 详情实时 3D 常开 + 地面投影验收（430×932、375×812 × DPR2/DPR3）。
 * 每组合逐件（his-001/his-005/his-009/che-020，已拥有）：
 * A. 静态对照组：拦截 GLB 返回无效体触发失败回退，确认原 768 静态图（含烘焙阴影）保持显示、无 canvas、上下文释放；
 *    读取 768 图像素计算静态投影覆盖率/透明度/包围盒，并截图。
 * B. 实时 3D 正常路径：不做任何点击/开关，打开详情自动加载；记录首帧时间、GLB 请求次数、
 *    单 canvas、canvas 尺寸与像素缓冲、静态图隐藏、相机/NDC、模型居中不裁切；
 *    校验 WebGL 地面投影配置与画面投影像素（覆盖率/透明度接近静态 768），并与静态逐项对比；截图。
 * C. 关闭释放：canvas/slot 归零、WebGL 上下文 lost +1 且 created === lost。
 * D. 全程 console error 为 0。
 * E. 弱网（480kbps/120ms）首开 his-001：超过旧 4s 阈值仍能出实时 3D（10s 容错）。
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
const PORT = Number(args.port || 8968)
const BASE = `http://127.0.0.1:${PORT}`
const ONLY = args.only || ''
const SHOTS = path.join(__dirname, 'detail-live-shadow-shots')
const RESULTS = path.join(__dirname, 'detail-live-shadow-results.json')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const ITEMS = ['his-001', 'his-005', 'his-009', 'che-020']
const ITEM_BY_ID = Object.fromEntries(COLLECTIBLES.map((item) => [item.id, item]))
const VIEWPORTS = [
  { name: '430x932', width: 430, height: 932, dpr: 2 },
  { name: '430x932', width: 430, height: 932, dpr: 3 },
  { name: '375x812', width: 375, height: 812, dpr: 2 },
  { name: '375x812', width: 375, height: 812, dpr: 3 }
]
const SHADOW = { opacity: 0.16, mapSize: 512, radius: 4, pcfType: 1 }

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
const r4 = (n) => Math.round(n * 10000) / 10000
const r2 = (n) => Math.round(n * 100) / 100

async function runProfile(browser, vp) {
  const R = vp.width / 750
  const tag = `${vp.name}-dpr${vp.dpr}`
  const result = {
    profile: tag, viewport: vp.name, dpr: vp.dpr, rpxPx: r2(R),
    items: [], slowShadowRef: null, checks: {}, consoleErrors: [], failures: [], requests: {}
  }
  const fail = (key, detail) => result.failures.push(`${key}: ${detail}`)
  const shotBase = (kind, id, part) => path.join(SHOTS, `${kind}-${tag}-${id}-${part}.jpg`)

  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_SCRIPT)
  const page = await ctx.newPage()
  const requests = []
  page.on('request', (req) => requests.push(req.url()))
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text().slice(0, 260)) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err).slice(0, 260)))
  const glbRequestOf = (id) => requests.filter((u) => u.endsWith(`/models/${id}.glb`)).length
  const readClosed = () => page.evaluate(() => ({
    canvases: document.querySelectorAll('canvas').length,
    slots: document.querySelectorAll('.collection-live-slot').length,
    detailOpen: Boolean(document.querySelector('.collection-detail')),
    ctx: { ...window.__ctxStats }
  }))

  const readState = () => page.evaluate((rpx) => {
    const px = (v) => Math.round(v * 100) / 100
    const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: px(b.x), y: px(b.y), w: px(b.width), h: px(b.height) } }
    const modal = document.querySelector('.collection-detail')
    if (!modal) return null
    const stage = modal.querySelector('.collection-detail-img')
    const slot = modal.querySelector('.collection-live-slot')
    const canvas = modal.querySelector('canvas')
    const wrap = modal.querySelector('.collection-detail-stage > .collection-object-image')
    const img = wrap ? wrap.querySelector('img') : null
    return {
      modal: { rect: rect(modal) },
      stage: { clientW: stage.clientWidth, clientH: stage.clientHeight, offsetW: stage.offsetWidth, offsetH: stage.offsetHeight, rect: rect(stage) },
      slot: slot ? { ready: slot.classList.contains('is-ready'), display: getComputedStyle(slot).display, clientW: slot.clientWidth, clientH: slot.clientHeight, rect: rect(slot) } : null,
      canvas: canvas ? {
        clientW: canvas.clientWidth, clientH: canvas.clientHeight, attrW: canvas.width, attrH: canvas.height,
        display: getComputedStyle(canvas).display, rect: rect(canvas)
      } : null,
      img: img ? {
        display: wrap ? getComputedStyle(wrap).display : null,
        src: img.getAttribute('src') || '', nw: img.naturalWidth, nh: img.naturalHeight, complete: img.complete, rect: rect(img)
      } : null,
      totalCanvases: document.querySelectorAll('canvas').length,
      totalSlots: document.querySelectorAll('.collection-live-slot').length,
      toggleCount: modal.querySelectorAll('.collection-live-toggle').length,
      toggleText: (modal.innerText.match(/实时\s*3D|关闭实时|2D\s*对照/g) || []).length,
      name: (modal.querySelector('.cd-name')?.textContent || '').trim(),
      serial: (modal.querySelector('.cd-serial')?.textContent || '').trim(),
      ctx: { ...window.__ctxStats },
      debug: typeof window.__collection3dDebug === 'function' ? window.__collection3dDebug() : null,
      sample: typeof window.__collection3dSample === 'function' ? window.__collection3dSample() : null,
      rpx
    }
  }, R)

  const analyzeStaticShadow = () => page.evaluate(() => {
    const img = document.querySelector('.collection-detail-stage > .collection-object-image img')
    if (!img || !img.naturalWidth) return null
    const w = img.naturalWidth
    const h = img.naturalHeight
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const c2 = canvas.getContext('2d', { willReadFrequently: true })
    c2.drawImage(img, 0, 0, w, h)
    const data = c2.getImageData(0, 0, w, h).data
    let pixels = 0
    let alphaSum = 0
    let alphaMax = 0
    let minX = w
    let maxX = -1
    let minY = h
    let maxY = -1
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        const a = data[i + 3]
        if (a <= 5 || a >= 200) continue
        if (!(r >= g && g >= b && (r - b) <= 60)) continue
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
        if (lum >= 180) continue
        pixels += 1
        alphaSum += a
        if (a > alphaMax) alphaMax = a
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
    return {
      width: w, height: h, pixels,
      ratio: pixels ? Math.round((pixels / (w * h)) * 10000) / 10000 : 0,
      alphaAvg: pixels ? Math.round((alphaSum / pixels) * 10) / 10 : 0,
      alphaMax,
      bbox: pixels ? { minX: minX / w, maxX: maxX / w, minY: minY / h, maxY: maxY / h } : null
    }
  })

  const clickCell = (id) => page.evaluate((name) => {
    const cell = [...document.querySelectorAll('.collection-cell')].find((c) => (c.querySelector('.collection-name')?.textContent || '').trim() === name)
    if (cell) cell.click()
    return Boolean(cell)
  }, ITEM_BY_ID[id].name)

  const waitModal = () => page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 6000, polling: 50 })
  const waitStatic = (ctxBefore) => page.waitForFunction((before) => {
    const modal = document.querySelector('.collection-detail')
    if (!modal) return false
    const slot = modal.querySelector('.collection-live-slot')
    const wrap = modal.querySelector('.collection-detail-stage > .collection-object-image')
    const img = wrap && wrap.querySelector('img')
    const ctxNow = window.__ctxStats
    return Boolean(slot && !slot.classList.contains('is-ready') && modal.querySelectorAll('canvas').length === 0 &&
      wrap && getComputedStyle(wrap).display !== 'none' && img && img.complete && img.naturalWidth === 768 &&
      ctxNow.created === before.created + 1 && ctxNow.lost === before.lost + 1)
  }, ctxBefore, { timeout: 8000, polling: 60 })
  const waitLive = () => page.waitForFunction(() => {
    const modal = document.querySelector('.collection-detail')
    const slot = modal && modal.querySelector('.collection-live-slot.is-ready')
    const canvas = modal && modal.querySelector('canvas')
    const dbg = typeof window.__collection3dDebug === 'function' ? window.__collection3dDebug() : null
    return Boolean(slot && canvas && dbg && !dbg.failed && dbg.modelBounds && dbg.render && dbg.render.triangles > 0 && dbg.shadow && dbg.shadow.groundVisible)
  }, null, { timeout: 20000, polling: 60 })

  const closeDetail = async () => {
    await page.evaluate(() => { const b = document.querySelector('.collection-detail .collection-detail-btn'); if (b) b.click() })
    await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 6000, polling: 60 })
    await page.waitForFunction(() => document.querySelectorAll('.collection-detail canvas').length === 0 && document.querySelectorAll('.collection-live-slot').length === 0, null, { timeout: 5000, polling: 60 }).catch(() => {})
    await sleep(220)
  }

  const clipStage = () => page.evaluate(() => {
    const r = document.querySelector('.collection-detail-img').getBoundingClientRect()
    const pad = 8
    const x = Math.max(0, r.x - pad)
    const y = Math.max(0, r.y - pad)
    return { x, y, width: Math.min(r.width + pad * 2, innerWidth - x), height: Math.min(r.height + pad * 2, innerHeight - y) }
  })
  const clipModal = () => page.evaluate(() => {
    const r = document.querySelector('.collection-detail').getBoundingClientRect()
    return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.min(r.width, innerWidth - Math.max(0, r.x)), height: Math.min(r.height, innerHeight - Math.max(0, r.y)) }
  })
  const takeShots = async (kind, id) => {
    // 舞台对比图保留设备像素（DPR2/DPR3 细节）；整卡弹层图用 CSS 像素即可（避免 DPR3 软件渲染截图过慢）
    await page.screenshot({ path: shotBase(kind, id, 'stage'), type: 'jpeg', quality: 95, clip: await clipStage(), timeout: 30000 })
    await page.screenshot({ path: shotBase(kind, id, 'modal'), type: 'jpeg', quality: 88, clip: await clipModal(), scale: 'css', timeout: 30000 })
  }

  try {
    await page.goto(`${BASE}/#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('#app')?.__vue_app__), null, { timeout: 30000 })
    await page.evaluate((owned) => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      user.companionCollection = { ...(user.companionCollection || {}), owned, fragments: 72, exclusive: {} }
      if (typeof user.saveToStorage === 'function') user.saveToStorage()
    }, ITEMS)
    await page.waitForFunction(() => (document.querySelector('.collection-name')?.textContent || '').trim() === '燧石火种', null, { timeout: 15000 })
    // 展开五个学科并「显示全部」，让 che-020 出现在可点击列表中（仅列表图，不触发 GLB/canvas）
    await page.evaluate(() => {
      for (const section of document.querySelectorAll('.collection-section')) {
        if (!section.querySelector('.collection-grid')) section.querySelector('.collection-section-head')?.click()
      }
    })
    await page.waitForFunction(() => document.querySelectorAll('.collection-section .collection-grid').length === 5, null, { timeout: 10000 })
    await page.evaluate(() => { for (const btn of document.querySelectorAll('.collection-more')) btn.click() })
    await page.waitForFunction(() => document.querySelectorAll('.collection-cell').length === 100, null, { timeout: 10000 })
    await sleep(500)

    for (const id of ITEMS) {
      const item = ITEM_BY_ID[id]
      const row = { id, name: item.name, failures: [], checks: {} }
      const rowFail = (msg) => { row.failures.push(msg); fail(`item:${id}`, msg) }
      const expectStage = 236 * R

      // ---- A. 静态对照组（GLB 返回无效体 → 失败回退到原 768 静态图） ----
      const badHandler = (route) => route.fulfill({ status: 200, contentType: 'model/gltf-binary', body: Buffer.from('x') }).catch(() => {})
      await page.route(`**/models/${id}.glb`, badHandler)
      const staticCtxBefore = await page.evaluate(() => ({ ...window.__ctxStats }))
      const staticGlbBefore = glbRequestOf(id)
      await clickCell(id)
      await waitModal()
      await waitStatic(staticCtxBefore)
      await sleep(220)
      const staticState = await readState()
      const staticShadow = await analyzeStaticShadow()
      await takeShots('static', id)
      row.static = {
        img: staticState.img && { display: staticState.img.display, src: staticState.img.src, nw: staticState.img.nw, nh: staticState.img.nh },
        canvases: staticState.totalCanvases,
        slot: staticState.slot && { ready: staticState.slot.ready, display: staticState.slot.display },
        ctx: staticState.ctx, ctxBefore: staticCtxBefore,
        glbDelta: glbRequestOf(id) - staticGlbBefore,
        shadow: staticShadow,
        failures: []
      }
      const sFail = (msg) => { row.static.failures.push(msg); rowFail(`静态: ${msg}`) }
      if (!staticState.img || staticState.img.display !== 'block') sFail(`静态图未显示 display=${staticState.img && staticState.img.display}`)
      if (!staticState.img || staticState.img.nw !== 768 || !/\/images\/detail-768\/.+\.webp$/.test(staticState.img.src)) sFail(`静态图非原 768 detail-768 ${JSON.stringify(staticState.img && { src: staticState.img.src, nw: staticState.img.nw })}`)
      if (staticState.totalCanvases !== 0) sFail(`失败回退后 canvas=${staticState.totalCanvases}`)
      if (!staticState.slot || staticState.slot.ready || staticState.slot.display !== 'none') sFail(`失败回退后槽位状态异常 ${JSON.stringify(staticState.slot)}`)
      if (staticState.ctx.created - staticCtxBefore.created !== 1 || staticState.ctx.lost - staticCtxBefore.lost !== 1) sFail(`失败回退上下文未平衡 created=${staticState.ctx.created - staticCtxBefore.created} lost=${staticState.ctx.lost - staticCtxBefore.lost}`)
      if (staticState.toggleCount !== 0 || staticState.toggleText !== 0) sFail('静态详情出现开关/2D 对照文案')
      if (!staticShadow || staticShadow.pixels < 1000) sFail(`静态 768 未检出烘焙阴影 ${JSON.stringify(staticShadow)}`)
      await closeDetail()
      const staticClosed = await readClosed()
      if (staticClosed.canvases !== 0 || staticClosed.slots !== 0 || staticClosed.ctx.created !== staticClosed.ctx.lost) sFail(`静态组关闭未释放 ${JSON.stringify(staticClosed)}`)
      await page.unroute(`**/models/${id}.glb`, badHandler).catch(() => {})

      // ---- B. 正常路径：常开实时 3D，自动加载、无开关、带地面投影 ----
      const ctxBefore = await page.evaluate(() => ({ ...window.__ctxStats }))
      const glbBefore = glbRequestOf(id)
      const t0 = Date.now()
      await clickCell(id)
      await waitModal()
      await waitLive()
      const firstLiveMs = Date.now() - t0
      await sleep(280)
      const liveState = await readState()
      await takeShots('live', id)
      const dbg = liveState.debug || {}
      const sample = liveState.sample || {}
      const shadowCfg = dbg.shadow || null
      const liveShadow = sample.shadow || null
      const modelPx = sample.model || null
      const ndc = dbg.ndc || null
      row.live = {
        firstLiveMs,
        glbDelta: glbRequestOf(id) - glbBefore,
        ctx: liveState.ctx, ctxBefore,
        canvas: liveState.canvas, stage: liveState.stage, slot: liveState.slot,
        img: liveState.img && { display: liveState.img.display, src: liveState.img.src },
        totalCanvases: liveState.totalCanvases,
        toggleCount: liveState.toggleCount, toggleText: liveState.toggleText,
        name: liveState.name, serial: liveState.serial,
        debug: {
          camera: dbg.camera, ndc, modelBounds: dbg.modelBounds, render: dbg.render, shadow: shadowCfg,
          canvases: dbg.canvases, failed: dbg.failed
        },
        sample: {
          glError: sample.glError, nonEmptyRatio: sample.nonEmptyRatio, avgLuminance: sample.avgLuminance,
          content: sample.content, model: modelPx, shadow: liveShadow
        },
        shadowCompare: staticShadow && liveShadow ? {
          ratioLive: liveShadow.ratio, ratioStatic: staticShadow.ratio,
          ratioRel: r4(liveShadow.ratio / staticShadow.ratio),
          alphaAvgLive: liveShadow.alphaAvg, alphaAvgStatic: staticShadow.alphaAvg,
          lowerRightRatio: liveShadow.lowerRightRatio
        } : null,
        failures: []
      }
      const lFail = (msg) => { row.live.failures.push(msg); rowFail(`实时: ${msg}`) }
      if (liveState.name !== item.name) lFail(`名称=${liveState.name}`)
      if (liveState.totalCanvases !== 1) lFail(`页面 canvas 数=${liveState.totalCanvases}，应为 1`)
      if (liveState.toggleCount !== 0 || liveState.toggleText !== 0) lFail(`出现开关/2D 对照 toggle=${liveState.toggleCount} text=${liveState.toggleText}`)
      if (!liveState.slot || !liveState.slot.ready) lFail('实时槽位未就绪')
      if (!liveState.img || liveState.img.display !== 'none') lFail(`实时就绪后静态图未隐藏 display=${liveState.img && liveState.img.display}`)
      if (row.live.glbDelta !== 1) lFail(`GLB 请求次数=${row.live.glbDelta}，应=1`)
      if (liveState.ctx.created - ctxBefore.created !== 1 || liveState.ctx.lost - ctxBefore.lost !== 0) lFail(`打开实时上下文异常 created=${liveState.ctx.created - ctxBefore.created} lost=${liveState.ctx.lost - ctxBefore.lost}`)
      if (!liveState.canvas || !liveState.slot) lFail('缺少 canvas/槽位')
      else {
        const cv = liveState.canvas
        const st = liveState.stage
        if (!approx(cv.clientW, expectStage, 1.2) || !approx(cv.clientH, expectStage, 1.2)) lFail(`canvas 布局=${cv.clientW}x${cv.clientH}，应=${r2(expectStage)}`)
        if (!approx(cv.clientW, st.clientW, 1) || !approx(cv.clientH, st.clientH, 1)) lFail('canvas 尺寸不等于舞台')
        if (!approx(cv.clientW, liveState.slot.clientW, 1) || !approx(cv.clientH, liveState.slot.clientH, 1)) lFail('canvas 尺寸不等于槽位')
        if (!approx(cv.rect.x, st.rect.x, 1) || !approx(cv.rect.y, st.rect.y, 1) || !approx(cv.rect.w, st.rect.w, 1) || !approx(cv.rect.h, st.rect.h, 1)) lFail('canvas 投影框与舞台不重合')
        const ratio = Math.min(vp.dpr, 2)
        if (!approx(cv.attrW, st.clientW * ratio, 2.5) || !approx(cv.attrH, st.clientH * ratio, 2.5)) lFail(`canvas 像素缓冲=${cv.attrW}x${cv.attrH}，应≈${ratio}x${st.clientW}`)
        if (cv.display !== 'block') lFail(`canvas display=${cv.display}`)
      }
      if (!dbg.camera || !approx(dbg.camera.fov, 35, 0.01) || !approx(dbg.camera.aspect, 1, 0.02) || dbg.camera.yawDegrees !== -18 || dbg.camera.pitchDegrees !== 11) lFail(`相机参数异常 ${JSON.stringify(dbg.camera)}`)
      if (!dbg.modelBounds || dbg.modelBounds.size.some((v) => !Number.isFinite(v) || v <= 0)) lFail(`模型包围盒异常 ${JSON.stringify(dbg.modelBounds)}`)
      if (!ndc || ndc.minX < -0.95 || ndc.maxX > 0.95 || ndc.minY < -0.95 || ndc.maxY > 0.95 || ndc.width < 0.4 || ndc.height < 0.4) lFail(`模型 NDC 越界/过小 ${JSON.stringify(ndc)}`)
      const ndcCenterX = ndc ? (ndc.minX + ndc.maxX) / 2 : 9
      const ndcCenterY = ndc ? (ndc.minY + ndc.maxY) / 2 : 9
      if (Math.abs(ndcCenterX) > 0.18 || Math.abs(ndcCenterY) > 0.18) lFail(`模型未居中 ndcCenter=${r4(ndcCenterX)},${r4(ndcCenterY)}`)
      if (!modelPx || modelPx.touchesEdge) lFail(`模型像素裁切/缺失 ${JSON.stringify(modelPx)}`)
      if (modelPx && (Math.abs(modelPx.centerX - 0.5) > 0.08 || Math.abs(modelPx.centerY - 0.5) > 0.08)) lFail(`模型像素中心偏移 ${modelPx.centerX},${modelPx.centerY}`)
      if (!dbg.render || dbg.render.calls <= 0 || dbg.render.triangles <= 0) lFail(`渲染统计异常 ${JSON.stringify(dbg.render)}`)
      if (dbg.failed !== false) lFail('viewer failed=true')
      if (sample.glError !== 0 || !sample.content || sample.nonEmptyRatio < 0.02 || sample.avgLuminance < 14) lFail(`画面采样异常 ${JSON.stringify({ glError: sample.glError, nonEmptyRatio: sample.nonEmptyRatio, avg: sample.avgLuminance })}`)
      // 阴影配置与像素
      if (!shadowCfg || shadowCfg.enabled !== true || shadowCfg.type !== SHADOW.pcfType || !shadowCfg.groundVisible || shadowCfg.casters <= 0) lFail(`阴影未启用 ${JSON.stringify(shadowCfg)}`)
      if (shadowCfg && (shadowCfg.opacity !== SHADOW.opacity || shadowCfg.mapSize !== SHADOW.mapSize || shadowCfg.radius !== SHADOW.radius)) lFail(`阴影参数偏离 ${JSON.stringify(shadowCfg)}`)
      if (!liveShadow || liveShadow.pixels < 600 || liveShadow.ratio < 0.012 || liveShadow.ratio > 0.06) lFail(`实时投影像素异常 ${JSON.stringify(liveShadow)}`)
      if (liveShadow && (liveShadow.alphaAvg < 15 || liveShadow.alphaAvg > 70)) lFail(`实时投影透明度异常 ${JSON.stringify(liveShadow)}`)
      if (liveShadow && liveShadow.lowerRightRatio < 0.5) lFail(`投影未落在模型右下侧 lowerRight=${liveShadow.lowerRightRatio}`)
      if (staticShadow && liveShadow) {
        const rel = liveShadow.ratio / staticShadow.ratio
        if (rel < 0.7 || rel > 1.35) lFail(`投影覆盖率偏离静态 768：live=${liveShadow.ratio} static=${staticShadow.ratio} rel=${r4(rel)}`)
        if (Math.abs(liveShadow.alphaAvg - staticShadow.alphaAvg) > 12) lFail(`投影透明度偏离静态 768：live=${liveShadow.alphaAvg} static=${staticShadow.alphaAvg}`)
      }
      // 关闭释放
      const lostBefore = liveState.ctx.lost
      await closeDetail()
      const afterClose = await readClosed()
      row.afterClose = afterClose
      if (afterClose.canvases !== 0 || afterClose.slots !== 0) lFail(`关闭后残留 canvas/slot ${afterClose.canvases}/${afterClose.slots}`)
      if (afterClose.ctx.lost !== lostBefore + 1) lFail(`关闭释放上下文 lost 增量=${afterClose.ctx.lost - lostBefore}，应=1`)
      if (afterClose.ctx.created !== afterClose.ctx.lost) lFail(`关闭后上下文未平衡 ${afterClose.ctx.created}/${afterClose.ctx.lost}`)

      row.checks = {
        staticFallback768: row.static.failures.length === 0,
        liveShown: row.live.failures.length === 0
      }
      result.items.push(row)
    }
    result.checks.allStatic = result.items.every((row) => row.static && row.static.failures.length === 0)
    result.checks.allLive = result.items.every((row) => row.live && row.live.failures.length === 0)
    result.checks.allReleased = result.items.every((row) => row.afterClose && row.afterClose.canvases === 0 && row.afterClose.slots === 0 && row.afterClose.ctx.created === row.afterClose.ctx.lost)
    const firstMs = result.items.map((row) => row.live.firstLiveMs)
    result.firstFrame = {
      perItem: Object.fromEntries(result.items.map((row) => [row.id, row.live.firstLiveMs])),
      min: Math.min(...firstMs), max: Math.max(...firstMs),
      avg: Math.round(firstMs.reduce((a, b) => a + b, 0) / firstMs.length)
    }
    result.checks.noConsoleErrors = result.consoleErrors.length === 0
    if (result.consoleErrors.length) fail('console', JSON.stringify(result.consoleErrors.slice(0, 4)))
    result.requests.glb = Object.fromEntries(ITEMS.map((id) => [id, glbRequestOf(id)]))
    const glbUrls = [...new Set(requests.filter((u) => u.includes('/collection-3d/') && u.includes('.glb')).map((u) => u.split('/').pop()))]
    result.requests.glbUrls = glbUrls
  } catch (error) {
    fail('run', String((error && error.stack) || error).slice(0, 800))
  } finally {
    await ctx.close().catch(() => {})
  }
  return result
}

async function runSlowNetwork(browser) {
  const vp = { name: '430x932', width: 430, height: 932, dpr: 2 }
  const result = { viewport: vp.name, dpr: vp.dpr, kbps: 480, latencyMs: 120, consoleErrors: [], failures: [] }
  const fail = (msg) => result.failures.push(msg)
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
    await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      user.companionCollection = { ...(user.companionCollection || {}), owned: ['his-001'], fragments: 72, exclusive: {} }
      if (typeof user.saveToStorage === 'function') user.saveToStorage()
    })
    await page.waitForFunction(() => (document.querySelector('.collection-name')?.textContent || '').trim() === '燧石火种', null, { timeout: 15000 })
    await sleep(300)
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Network.enable')
    const bytesPerSec = Math.round((480 * 1024) / 8)
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 120, downloadThroughput: bytesPerSec, uploadThroughput: bytesPerSec })
    const t0 = Date.now()
    await page.evaluate(() => {
      const cell = [...document.querySelectorAll('.collection-cell')].find((c) => (c.querySelector('.collection-name')?.textContent || '').trim() === '燧石火种')
      if (cell) cell.click()
    })
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-detail')), null, { timeout: 6000, polling: 60 })
    let outcome = 'pending'
    while (Date.now() - t0 < 22000) {
      const st = await page.evaluate(() => {
        const modal = document.querySelector('.collection-detail')
        const slot = modal && modal.querySelector('.collection-live-slot')
        const wrap = modal && modal.querySelector('.collection-detail-stage > .collection-object-image')
        return {
          ready: Boolean(slot && slot.classList.contains('is-ready')),
          staticShown: Boolean(wrap && getComputedStyle(wrap).display !== 'none'),
          canvases: modal ? modal.querySelectorAll('canvas').length : 0,
          ctx: { ...window.__ctxStats }
        }
      })
      if (st.ready) { outcome = 'live'; break }
      if (st.ctx.lost > 0 && st.staticShown && st.canvases === 0) { outcome = 'fallback'; break }
      await sleep(100)
    }
    result.elapsedMs = Date.now() - t0
    result.outcome = outcome
    result.glbRequests = requests.filter((u) => u.endsWith('/models/his-001.glb')).length
    if (outcome !== 'live') fail(`480kbps 下未出实时 3D（outcome=${outcome} elapsed=${result.elapsedMs}）`)
    if (result.elapsedMs <= 4000) fail(`弱网首帧=${result.elapsedMs}ms，未覆盖旧 4s 阈值场景`)
    if (result.consoleErrors.length) fail(`console error: ${JSON.stringify(result.consoleErrors.slice(0, 3))}`)
    await page.evaluate(() => { const b = document.querySelector('.collection-detail .collection-detail-btn'); if (b) b.click() })
    await page.waitForFunction(() => !document.querySelector('.collection-detail'), null, { timeout: 6000 }).catch(() => {})
    await sleep(250)
    result.afterClose = await page.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, ctx: { ...window.__ctxStats } }))
    if (result.afterClose.canvases !== 0 || result.afterClose.ctx.created !== result.afterClose.ctx.lost) fail(`弱网关闭未释放 ${JSON.stringify(result.afterClose)}`)
  } catch (error) {
    fail(String((error && error.stack) || error).slice(0, 600))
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
let previous = null
if (ONLY && fs.existsSync(RESULTS)) {
  try { previous = JSON.parse(fs.readFileSync(RESULTS, 'utf8')) } catch (error) { previous = null }
}
const results = []
let failed = 0
try {
  for (const vp of VIEWPORTS) {
    const tag = `${vp.name}-dpr${vp.dpr}`
    if (ONLY && ONLY !== tag) {
      const old = previous && previous.results && previous.results.find((r) => r.profile === tag)
      if (old) results.push(old)
      continue
    }
    const res = await runProfile(browser, vp)
    results.push(res)
    failed += res.failures.length
    process.stdout.write(`[detail-shadow] ${res.profile} failures=${res.failures.length} firstMs=${JSON.stringify(res.firstFrame && { min: res.firstFrame.min, avg: res.firstFrame.avg, max: res.firstFrame.max })} consoleErrors=${res.consoleErrors.length}\n`)
    for (const row of res.items) {
      const live = row.live || {}
      const cmp = live.shadowCompare || {}
      process.stdout.write(`  ${row.id} firstMs=${live.firstLiveMs} canvas=${live.canvas?.clientW}x${live.canvas?.clientH} attr=${live.canvas?.attrW}x${live.canvas?.attrH} shadowLive=${cmp.ratioLive} shadowStatic=${cmp.ratioStatic} alphaLive=${cmp.alphaAvgLive} alphaStatic=${cmp.alphaAvgStatic} lowerRight=${cmp.lowerRightRatio} model=${JSON.stringify(live.sample?.model && { c: [live.sample.model.centerX, live.sample.model.centerY], edge: live.sample.model.touchesEdge })} failures=${row.failures.length}\n`)
      for (const f of row.failures) process.stdout.write(`    ! ${f}\n`)
    }
    for (const f of res.failures.filter((x) => !x.startsWith('item:'))) process.stdout.write(`  ! ${f}\n`)
  }
  let slow = previous && previous.slowNetwork
  const slowIncluded = !ONLY || ONLY === '430x932-dpr2'
  if (!ONLY || ONLY === '430x932-dpr2') {
    slow = await runSlowNetwork(browser)
    failed += slow.failures.length
    process.stdout.write(`[detail-shadow] slowNetwork(480kbps) outcome=${slow.outcome} elapsedMs=${slow.elapsedMs} failures=${slow.failures.length}\n`)
    for (const f of slow.failures) process.stdout.write(`  ! ${f}\n`)
  }
  const payload = {
    generatedAt: new Date().toISOString(), site: SITE, branch: 'feat/xingya-beta9',
    baseCommit: '951c614', shadow: SHADOW, results, slowNetwork: slowIncluded ? slow : (slow || null)
  }
  fs.writeFileSync(RESULTS, JSON.stringify(payload, null, 2))
  results.sort((a, b) => VIEWPORTS.findIndex((v) => `${v.name}-dpr${v.dpr}` === a.profile) - VIEWPORTS.findIndex((v) => `${v.name}-dpr${v.dpr}` === b.profile))
  fs.writeFileSync(RESULTS, JSON.stringify(payload, null, 2))
} finally {
  await browser.close().catch(() => {})
  server.kill()
}
process.stdout.write(`[detail-shadow] total failures=${failed}\n`)
process.exit(failed ? 1 : 0)
