/**
 * 星芽 3D 页面性能基准（优化前后同口径）。
 * 用法：node reports/dev/xingya-perf/bench.mjs <label>
 * 输出：reports/dev/xingya-perf/bench-<label>.json
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const LABEL = process.argv[2] || 'before'
const PORT = Number(process.env.PERF_PORT || 8871)
const SITE_ROOT = path.join(ROOT, 'dist/build/h5')
const BASE = `http://127.0.0.1:${PORT}`
const CHROME = '/opt/google/chrome/chrome'
const VIEWPORTS = [
  { name: '430x932', width: 430, height: 932 },
  { name: '375x812', width: 375, height: 812 }
]
const COMPANION = '/#/packageQuiz/companion/companion'
const INDEX = '/#/pages/index/index'
const GAME = '/#/packageQuiz/game/game?mode=random&subject=history'

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT), SITE_ROOT },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => reject(new Error(`serve-site timeout: ${out}`)), 10000)
    child.stdout.on('data', (chunk) => {
      out += chunk.toString()
      if (out.includes('[serve-site]')) {
        clearTimeout(timer)
        resolve(child)
      }
    })
    child.stderr.on('data', (chunk) => { out += chunk.toString() })
    child.on('exit', (code) => {
      if (!out.includes('[serve-site]')) {
        clearTimeout(timer)
        reject(new Error(`serve-site exit ${code}: ${out}`))
      }
    })
  })
}

function initScript() {
  const P = window.__perf = {
    t0: performance.now(),
    longtasks: [],
    frames: [],
    webgl: { contexts: [], active: 0, maxActive: 0 },
    gl: { compile: [], link: [], draws: 0, lastDraw: 0, firstDraw: 0 },
    canvas: { toDataURL: [], getImageData: [], putImageData: [], heavyDraw: [] },
    image: { decode: [], bitmap: [] },
    errors: [],
    _probe: false
  }
  window.addEventListener('error', (event) => {
    P.errors.push(String((event && event.message) || event))
  })
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        P.longtasks.push({ t: entry.startTime, dur: entry.duration })
      }
    }).observe({ entryTypes: ['longtask'] })
  } catch (error) { /* 不支持 longtask 时忽略 */ }

  const frameProbe = (ts) => {
    P.frames.push(ts)
    if (P.frames.length > 20000) P.frames.shift()
    requestAnimationFrame(frameProbe)
  }
  requestAnimationFrame(frameProbe)

  const hookProto = (proto) => {
    if (!proto || proto.__perfHooked) return
    proto.__perfHooked = true
    const compile = proto.compileShader
    if (compile) {
      proto.compileShader = function shaderHook() {
        const t = performance.now()
        const result = compile.apply(this, arguments)
        P.gl.compile.push({ t, ms: performance.now() - t })
        return result
      }
    }
    const link = proto.linkProgram
    if (link) {
      proto.linkProgram = function linkHook() {
        const t = performance.now()
        const result = link.apply(this, arguments)
        P.gl.link.push({ t, ms: performance.now() - t })
        return result
      }
    }
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const fn = proto[name]
      if (!fn) continue
      proto[name] = function drawHook() {
        const t = performance.now()
        if (!P.gl.firstDraw) P.gl.firstDraw = t
        P.gl.lastDraw = t
        P.gl.draws += 1
        return fn.apply(this, arguments)
      }
    }
  }

  const rawGetContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function getContextHook(type) {
    const ctx = rawGetContext.apply(this, arguments)
    if (ctx && /webgl/i.test(String(type))) {
      P.webgl.contexts.push({ t: performance.now(), w: this.width, h: this.height, type: String(type) })
      P.webgl.active += 1
      if (P.webgl.active > P.webgl.maxActive) P.webgl.maxActive = P.webgl.active
      const canvas = this
      canvas.addEventListener('webglcontextlost', () => {
        P.webgl.active = Math.max(0, P.webgl.active - 1)
        P.webgl.lost = (P.webgl.lost || []).concat([{ t: performance.now() }])
      })
      hookProto(Object.getPrototypeOf(ctx))
    }
    return ctx
  }

  const rawToDataURL = HTMLCanvasElement.prototype.toDataURL
  P._rawToDataURL = rawToDataURL
  HTMLCanvasElement.prototype.toDataURL = function toDataURLHook() {
    const t = performance.now()
    const result = rawToDataURL.apply(this, arguments)
    const ms = performance.now() - t
    if (!P._probe) {
      P.canvas.toDataURL.push({ t, ms, w: this.width, h: this.height })
    }
    return result
  }

  const c2d = CanvasRenderingContext2D.prototype
  for (const name of ['getImageData', 'putImageData']) {
    const fn = c2d[name]
    if (!fn) continue
    c2d[name] = function imageDataHook() {
      const t = performance.now()
      const result = fn.apply(this, arguments)
      if (!P._probe) {
        const data = name === 'putImageData' ? arguments[1] : null
        P.canvas[name].push({
          t,
          ms: performance.now() - t,
          w: this.canvas.width,
          h: this.canvas.height,
          dw: data ? data.width : null,
          dh: data ? data.height : null
        })
      }
      return result
    }
  }
  const rawDrawImage = c2d.drawImage
  if (rawDrawImage) {
    c2d.drawImage = function drawImageHook(src) {
      const t = performance.now()
      const result = rawDrawImage.apply(this, arguments)
      const ms = performance.now() - t
      if (!P._probe && src && src.tagName === 'CANVAS' && src.width >= 1024) {
        P.canvas.heavyDraw.push({ t, ms, sw: src.width, sh: src.height, dw: this.canvas.width, dh: this.canvas.height })
      }
      return result
    }
  }

  if (typeof window.createImageBitmap === 'function') {
    const raw = window.createImageBitmap
    window.createImageBitmap = function bitmapHook() {
      const t = performance.now()
      const promise = raw.apply(this, arguments)
      if (promise && promise.then) {
        promise.then(
          () => { P.image.bitmap.push({ t, ms: performance.now() - t }) },
          () => {}
        )
      }
      return promise
    }
  }
  if (window.HTMLImageElement && HTMLImageElement.prototype.decode) {
    const raw = HTMLImageElement.prototype.decode
    HTMLImageElement.prototype.decode = function decodeHook() {
      const t = performance.now()
      const promise = raw.apply(this, arguments)
      if (promise && promise.then) {
        promise.then(
          () => { P.image.decode.push({ t, ms: performance.now() - t }) },
          () => {}
        )
      }
      return promise
    }
  }

  P.slice = (t0, t1) => {
    const within = (entries) => entries.filter((entry) => entry.t >= t0 && entry.t <= t1)
    const sum = (entries, key = 'ms') => entries.reduce((acc, entry) => acc + (entry[key] || 0), 0)
    const total = (entries) => entries.length ? sum(entries) : 0
    const max = (entries) => entries.reduce((acc, entry) => Math.max(acc, entry.ms || 0), 0)
    const longtasks = within(P.longtasks)
    const frames = P.frames.filter((ts) => ts >= t0 && ts <= t1)
    let maxGap = 0
    let gapsOver50 = 0
    let gapsOver100 = 0
    for (let i = 1; i < frames.length; i += 1) {
      const gap = frames[i] - frames[i - 1]
      if (gap > maxGap) maxGap = gap
      if (gap > 50) gapsOver50 += 1
      if (gap > 100) gapsOver100 += 1
    }
    const resources = performance.getEntriesByType('resource')
      .filter((entry) => entry.startTime >= t0 && entry.startTime <= t1)
      .filter((entry) => /\.glb(\?|$)|xingya-mask\.png|xingya-base/.test(entry.name))
      .map((entry) => ({
        name: entry.name.replace(/^.*\/static\//, 'static/'),
        start: Math.round(entry.startTime),
        duration: Math.round(entry.duration),
        transfer: entry.transferSize,
        encoded: entry.encodedBodySize,
        decoded: entry.decodedBodySize
      }))
    const compile = within(P.gl.compile)
    const link = within(P.gl.link)
    const toDataURL = within(P.canvas.toDataURL)
    const getImageData = within(P.canvas.getImageData)
    const putImageData = within(P.canvas.putImageData)
    const bitmap = within(P.image.bitmap)
    const decode = within(P.image.decode)
    const contexts = within(P.webgl.contexts)
    const debug = window.__xingya3d
      ? {
          created: window.__xingya3d.created,
          disposed: window.__xingya3d.disposed,
          active: window.__xingya3d.active,
          instances: window.__xingya3d.instances ? window.__xingya3d.instances.size : null,
          meshes: window.__xingya3d.meshes
        }
      : null
    return {
      window: [Math.round(t0), Math.round(t1)],
      longtasks: {
        count: longtasks.length,
        totalMs: Math.round(sum(longtasks, 'dur')),
        maxMs: Math.round(longtasks.reduce((acc, entry) => Math.max(acc, entry.dur), 0)),
        list: longtasks.map((entry) => ({ t: Math.round(entry.t), dur: Math.round(entry.dur) }))
      },
      frames: {
        count: frames.length,
        maxGapMs: Math.round(maxGap),
        gapsOver50,
        gapsOver100
      },
      gl: {
        compileCount: compile.length,
        compileMs: Math.round(sum(compile)),
        linkCount: link.length,
        linkMs: Math.round(sum(link)),
        draws: P.gl.draws,
        firstDraw: P.gl.firstDraw ? Math.round(P.gl.firstDraw) : null,
        lastDraw: P.gl.lastDraw ? Math.round(P.gl.lastDraw) : null
      },
      webgl: {
        contexts: contexts.map((entry) => ({ t: Math.round(entry.t), w: entry.w, h: entry.h })),
        createdCount: contexts.length,
        active: P.webgl.active,
        maxActive: P.webgl.maxActive,
        totalCreated: P.webgl.contexts.length,
        lost: (P.webgl.lost || []).filter((entry) => entry.t >= t0 && entry.t <= t1).length
      },
      snapshot: {
        toDataURLCount: toDataURL.length,
        toDataURLMs: Math.round(sum(toDataURL)),
        toDataURLMaxMs: Math.round(max(toDataURL)),
        toDataURLSizes: toDataURL.map((entry) => `${entry.w}x${entry.h}`),
        getImageDataCount: getImageData.length,
        getImageDataMs: Math.round(sum(getImageData)),
        putImageDataCount: putImageData.length,
        putImageDataMs: Math.round(sum(putImageData)),
        heavy2048Count: getImageData.filter((entry) => entry.w >= 1024 || entry.h >= 1024).length,
        heavy2048Ms: Math.round(sum(getImageData.filter((entry) => entry.w >= 1024 || entry.h >= 1024))),
        heavyDrawCount: within(P.canvas.heavyDraw).length
      },
      image: {
        bitmapCount: bitmap.length,
        bitmapMs: Math.round(total(bitmap)),
        bitmapMaxMs: Math.round(max(bitmap)),
        decodeCount: decode.length,
        decodeMs: Math.round(total(decode))
      },
      resources,
      debug
    }
  }
}

async function collect(page, t0, t1) {
  return page.evaluate(([a, b]) => window.__perf.slice(a, b), [t0, t1])
}

async function waitReady(page, timeout = 30000) {
  await page.waitForFunction(() => Boolean(document.querySelector('.xa-stage.is-ready')), null, { timeout })
}

async function thumbUrls(page) {
  return page.evaluate(() => [...document.querySelectorAll('.xt-img')].map((el) => {
    const div = el.querySelector('div')
    const inner = el.querySelector('img')
    return (div && div.style && div.style.backgroundImage) || (inner && inner.src) || ''
  }))
}

async function waitThumbs(page, minCount = 1, timeout = 20000, before = null, minChanged = 0) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const urls = await thumbUrls(page)
    const loaded = urls.filter((url) => url.includes('data:image')).length
    if (urls.length >= minCount && loaded >= minCount) {
      if (!before || !minChanged) return true
      const prev = new Set(before.filter(Boolean))
      const changed = urls.filter((url) => url.includes('data:image') && !prev.has(url)).length
      if (changed >= minChanged) return true
    }
    await page.waitForTimeout(80)
  }
  return false
}

async function seedLook(page, layers, extraOwned = []) {
  await page.evaluate(([nextLayers, extra]) => {
    const app = document.querySelector('#app')
    const pinia = app.__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    const owned = [...Object.values(nextLayers).filter(Boolean), ...extra]
    user.companionOutfits = {
      ...(user.companionOutfits || {}),
      layers: { ...nextLayers },
      owned: Array.from(new Set([...((user.companionOutfits && user.companionOutfits.owned) || []), ...owned]))
    }
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
  }, [layers, extraOwned])
}

async function waitHeroSettled(page, expect = {}, timeout = 25000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const ok = await page.evaluate((expected) => {
      const debug = window.__xingya3d
      if (!debug || !debug.instances) return false
      const scenes = [...debug.instances].filter((scene) => scene && scene.container && scene.container.closest && scene.container.closest('.companion-hero'))
      if (!scenes.length) return false
      const scene = scenes[0]
      if (!scene.look) return false
      for (const [key, value] of Object.entries(expected)) {
        if ((scene.look[key] || '') !== (value || '')) return false
      }
      if (scene.wearables && scene.wearables.loading && scene.wearables.loading.size > 0) return false
      if (scene.wearables && scene.wearables.root) {
        const bad = scene.wearables.root.children.some((child) => {
          const item = child.userData && child.userData.itemId
          if (!item) return false
          const hasModel = child.children.length > 0
          const isGlb = /^b6-|^hat-|^helm-/.test(item)
          return isGlb && !hasModel
        })
        if (bad) return false
      }
      return true
    }, expect)
    if (ok) return true
    await page.waitForTimeout(50)
  }
  return false
}

async function navigateRoute(page, route) {
  await page.evaluate((target) => {
    const gp = document.querySelector('#app').__vue_app__.config.globalProperties
    if (gp && gp.$router) gp.$router.push(target)
    else location.hash = '#' + target
  }, route)
}

async function clickChip(page, name) {
  const chip = page.locator('.partner-chip', { hasText: name }).first()
  await chip.scrollIntoViewIfNeeded()
  await chip.waitFor({ state: 'visible', timeout: 8000 })
  return chip
}

async function runScenario(viewport) {
  const viewportName = viewport.name
  const result = { viewport: viewportName }
  const logStep = (step) => process.stdout.write(`[${viewportName}] ${step} ${Math.round(Date.now() - tStart)}ms\n`)
  const tStart = Date.now()
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    serviceWorkers: 'block'
  })
  await context.addInitScript(initScript)
  const page = await context.newPage()
  const consoleErrors = []
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => consoleErrors.push(String(err)))

  try {
    logStep('open')
    // 1) 冷启动：全新 context 直达伙伴页
    const tCold = Date.now()
    await page.goto(`${BASE}${COMPANION}`, { waitUntil: 'commit', timeout: 30000 })
    await waitReady(page, 40000)
    logStep('cold-ready')
    const readyT = await page.evaluate(() => performance.now())
    await waitThumbs(page, 4, 30000).catch(() => false)
    await page.waitForTimeout(1500)
    const endCold = await page.evaluate(() => performance.now())
    logStep('cold-thumbs')
    const coldStats = await collect(page, 0, endCold)
    const nav = await page.evaluate(() => {
      const entry = performance.getEntriesByType('navigation')[0]
      const perf = window.__perf
      return {
        t0: Math.round(perf.t0),
        readyAt: null,
        domContentLoaded: entry ? Math.round(entry.domContentLoadedEventEnd) : null,
        loadEventEnd: entry ? Math.round(entry.loadEventEnd) : null,
        xingyaReadyAt: Math.round(performance.now()),
        canvases: document.querySelectorAll('canvas').length,
        thumbs: [...document.querySelectorAll('.xt-img')].map((img) => ({
          src: (img.src || '').slice(0, 40),
          w: img.naturalWidth,
          complete: img.complete
        })),
        initScriptAt: Math.round(perf.t0)
      }
    })
    result.cold = {
      wallMs: Date.now() - tCold,
      readyMs: Math.round(readyT),
      readyAfterNavMs: Math.round(readyT - nav.t0),
      stats: coldStats,
      nav
    }

    logStep('seed-look')
    // 2) 首次换整套 look（含 2 件 GLB 配饰 + 上衣换色）
    const seedBefore = await thumbUrls(page)
    await seedLook(page, { top: 'history-robe', headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt' }, ['geography-jacket'])
    const tSeed0 = await page.evaluate(() => performance.now())
    const heroOk = await waitHeroSettled(page, { top: 'history-robe', headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt' }, 25000)
    logStep('seed-hero' + (heroOk ? '' : '-timeout'))
    const tHeroReady = await page.evaluate(() => performance.now())
    const seedThumbsOk = await waitThumbs(page, 4, 25000, seedBefore, 4).catch(() => false)
    await page.waitForTimeout(500)
    const tSeedEnd = await page.evaluate(() => performance.now())
    result.seedLook = {
      heroSettled: heroOk,
      thumbsOk: seedThumbsOk,
      heroReadyMs: Math.round(tHeroReady - tSeed0),
      totalMs: Math.round(tSeedEnd - tSeed0),
      stats: await collect(page, tSeed0, tSeedEnd)
    }

    logStep('seed-done')
    // 3) 换上衣：点击「山河冲锋衣」
    const topBefore = await page.evaluate(() => performance.now())
    const topThumbBefore = await thumbUrls(page)
    const clickStart = await page.evaluate(() => performance.now())
    const syncClick = await page.evaluate(() => {
      const el = [...document.querySelectorAll('.partner-chip')].find((node) => node.textContent.includes('山河冲锋衣'))
      if (!el) return { ok: false }
      const t = performance.now()
      el.click()
      return { ok: true, dur: performance.now() - t }
    })
    await waitHeroSettled(page, { top: 'geography-jacket' }, 20000)
    const heroAt = await page.evaluate(() => performance.now())
    logStep('top-hero')
    const topThumbsOk = await waitThumbs(page, 4, 20000, topThumbBefore, 4).catch(() => false)
    const topThumbAt = await page.evaluate(() => performance.now())
    await page.waitForTimeout(800)
    const topEnd = await page.evaluate(() => performance.now())
    result.changeTop = {
      clickOk: syncClick.ok,
      clickHandlerMs: Math.round(syncClick.dur || 0),
      heroSettledMs: Math.round(heroAt - clickStart),
      thumbsOk: topThumbsOk,
      thumbsUpdatedMs: Math.round(topThumbAt - clickStart),
      totalMs: Math.round(topEnd - clickStart),
      stats: await collect(page, topBefore, topEnd)
    }

    logStep('top-done')
    // 4) 试穿头饰（GLB）：点击「灵感双星天线帽」
    const hatThumbBefore = await thumbUrls(page)
    const hatStart = await page.evaluate(() => performance.now())
    const hatClick = await page.evaluate(() => {
      const el = [...document.querySelectorAll('.partner-chip')].find((node) => node.textContent.includes('灵感双星天线帽'))
      if (!el) return { ok: false }
      const t = performance.now()
      el.click()
      return { ok: true, dur: performance.now() - t }
    })
    const heroHatOk = await waitHeroSettled(page, { headwear: 'b6-hat-antenna' }, 20000)
    logStep('hat-hero' + (heroHatOk ? '' : '-timeout'))
    const hatHeroAt = await page.evaluate(() => performance.now())
    const hatThumbsOk = await waitThumbs(page, 4, 20000, hatThumbBefore, 2).catch(() => false)
    const hatThumbAt = await page.evaluate(() => performance.now())
    await page.waitForTimeout(800)
    const hatEnd = await page.evaluate(() => performance.now())
    result.tryOnHat = {
      clickOk: hatClick.ok,
      clickHandlerMs: Math.round(hatClick.dur || 0),
      heroSettled: heroHatOk,
      heroSettledMs: Math.round(hatHeroAt - hatStart),
      thumbsOk: hatThumbsOk,
      thumbsUpdatedMs: Math.round(hatThumbAt - hatStart),
      totalMs: Math.round(hatEnd - hatStart),
      stats: await collect(page, hatStart, hatEnd)
    }

    logStep('hat-done')
    // 5) 打开放大预览（第二个实时 3D 舞台）
    const previewStart = await page.evaluate(() => performance.now())
    await page.evaluate(() => {
      const btn = document.querySelector('.partner-sticky-btn') || document.querySelector('.partner-sticky-main')
      if (btn) btn.click()
    })
    await page.waitForSelector('.partner-preview-panel', { timeout: 8000 }).catch(() => {})
    logStep('preview-open')
    let previewReady = false
    try {
      await page.waitForFunction(() => Boolean(document.querySelector('.partner-preview-panel .xa-stage.is-ready')), null, { timeout: 20000 })
      previewReady = true
    } catch (error) { previewReady = false }
    logStep('preview-ready')
    const previewReadyAt = await page.evaluate(() => performance.now())
    await page.waitForTimeout(800)
    const previewEnd = await page.evaluate(() => performance.now())
    result.preview = {
      ready: previewReady,
      readyMs: Math.round(previewReadyAt - previewStart),
      totalMs: Math.round(previewEnd - previewStart),
      stats: await collect(page, previewStart, previewEnd)
    }
    logStep('preview-done')
    await page.evaluate(() => { const btn = document.querySelector('.partner-preview-close'); if (btn) btn.click() })
    await page.waitForTimeout(500)

    logStep('spa-nav')
    // 6) SPA 切页离开再进入（检验是否重建 renderer/场景）
    await navigateRoute(page, '/pages/index/index')
    await page.waitForFunction(() => !document.querySelector('.companion-page'), null, { timeout: 10000 }).catch(() => {})
    await page.waitForTimeout(800)
    const reentryStart = await page.evaluate(() => performance.now())
    await navigateRoute(page, '/packageQuiz/companion/companion')
    await page.waitForFunction(() => Boolean(document.querySelector('.companion-page')), null, { timeout: 10000 }).catch(() => {})
    await waitReady(page, 30000)
    logStep('spa-ready')
    const reentryReady = await page.evaluate(() => performance.now())
    await waitThumbs(page, 4, 20000).catch(() => false)
    await page.waitForTimeout(1200)
    const reentryEnd = await page.evaluate(() => performance.now())
    result.spaReentry = {
      readyMs: Math.round(reentryReady - reentryStart),
      totalMs: Math.round(reentryEnd - reentryStart),
      stats: await collect(page, reentryStart, reentryEnd)
    }

    logStep('spa-done')
    // 7) 同 context 刷新（二次冷启动：HTTP 缓存 + 本机快照缓存命中）
    const reloadWallStart = Date.now()
    await page.reload({ waitUntil: 'commit' })
    await waitReady(page, 30000)
    const reloadWallReady = Date.now() - reloadWallStart
    logStep('reload-ready')
    await waitThumbs(page, 4, 20000).catch(() => false)
    await page.waitForTimeout(1200)
    const reloadWallEnd = Date.now() - reloadWallStart
    const reloadEnd = await page.evaluate(() => performance.now())
    result.reloadWarm = {
      readyMs: reloadWallReady,
      totalMs: reloadWallEnd,
      stats: await collect(page, 0, reloadEnd)
    }

    logStep('reload-done')
    // 8) 答题页头像
    const gameWallStart = Date.now()
    await page.goto(`${BASE}${GAME}`, { waitUntil: 'commit', timeout: 30000 })
    let gameReady = false
    try {
      await page.waitForFunction(() => {
        const el = document.querySelector('.companion-mascot .xt-img')
        if (!el) return false
        const div = el.querySelector('div')
        const inner = el.querySelector('img')
        const bg = (div && div.style && div.style.backgroundImage) || ''
        const src = (inner && inner.src) || ''
        return bg.includes('data:image') || src.startsWith('data:image')
      }, null, { timeout: 30000 })
      gameReady = true
    } catch (error) { gameReady = false }
    const gameWallReady = Date.now() - gameWallStart
    logStep('game-ready' + (gameReady ? '' : '-timeout'))
    await page.waitForTimeout(1500)
    const gameWallEnd = Date.now() - gameWallStart
    const gameEnd = await page.evaluate(() => performance.now())
    result.quizPage = {
      avatarReady: gameReady,
      avatarMs: gameWallReady,
      dock: await page.evaluate(() => Boolean(document.querySelector('.companion-dock'))),
      totalMs: gameWallEnd,
      stats: await collect(page, 0, gameEnd)
    }
    result.consoleErrors = consoleErrors.slice(0, 10)
  } catch (error) {
    result.error = String(error && error.stack || error)
    result.consoleErrors = consoleErrors.slice(0, 10)
    try {
      result.failState = await page.evaluate(() => ({
        href: location.href,
        companion: Boolean(document.querySelector('.companion-page')),
        stages: [...document.querySelectorAll('.xa-stage')].map((node) => node.className),
        canvases: document.querySelectorAll('canvas').length,
        dbg: window.__xingya3d ? { created: window.__xingya3d.created, disposed: window.__xingya3d.disposed, active: window.__xingya3d.active } : null
      }))
    } catch (e) { /* page closed */ }
  } finally {
    await context.close().catch(() => {})
  }
  return result
}

let browser = null
let server = null
try {
  server = await startServer()
  browser = await chromium.launch({
    executablePath: CHROME,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
      '--use-angle=swiftshader'
    ]
  })
  const out = { label: LABEL, at: new Date().toISOString(), results: [] }
  for (const viewport of VIEWPORTS) {
    process.stdout.write(`[bench] ${LABEL} ${viewport.name} ... `)
    const row = await runScenario(viewport)
    out.results.push(row)
    fs.writeFileSync(path.join(__dirname, `bench-${LABEL}.json`), JSON.stringify(out, null, 2))
    process.stdout.write(row.error ? `ERR ${row.error.split('\n')[0]}\n` : `cold=${row.cold && row.cold.readyMs}ms spa=${row.spaReentry && row.spaReentry.readyMs}ms reload=${row.reloadWarm && row.reloadWarm.readyMs}ms\n`)
  }
  const file = path.join(__dirname, `bench-${LABEL}.json`)
  fs.writeFileSync(file, JSON.stringify(out, null, 2))
  console.log(`[bench] wrote ${file}`)
} finally {
  if (browser) await browser.close().catch(() => {})
  if (server) server.kill('SIGTERM')
}
