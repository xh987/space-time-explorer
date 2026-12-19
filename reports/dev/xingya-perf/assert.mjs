/**
 * 星芽 3D 性能优化后浏览器功能断言（430×932 / 375×812）。
 * 覆盖：伙伴页首帧/缩略图、放大预览复用同一舞台、8 头饰、20 配饰、答题页头像、收藏 3D。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const PORT = 8875
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, 'shots')
fs.mkdirSync(SHOTS, { recursive: true })

const HEADWEAR = [
  'hat-paper-boat', 'hat-magnifier', 'hat-hourglass', 'hat-rain-cloud',
  'helm-diver', 'hat-rocket', 'hat-lighthouse', 'hat-moon-cradle'
]
const ACCESSORIES = [
  ['b6-hat-antenna', 'headwear'], ['b6-hat-perfect-orbit', 'headwear'], ['b6-glass-bolt', 'glasses'],
  ['b6-mask-lucky-star', 'mask'], ['b6-badge-perfect-star', 'badge'], ['b6-tool-pencil', 'tool'],
  ['b6-hat-open-book', 'headwear'], ['b6-hat-planet-phone', 'headwear'], ['b6-glass-heart', 'glasses'],
  ['b6-glass-check-visor', 'glasses'], ['b6-mask-check-blush', 'mask'], ['b6-mask-rainbow', 'mask'],
  ['b6-glass-monocle', 'glasses'], ['b6-glass-cat-eye', 'glasses'], ['b6-mask-fox', 'mask'],
  ['b6-mask-moon-blindfold', 'mask'], ['b6-mask-peacock', 'mask'], ['b6-mask-meteor-tear', 'mask'],
  ['b6-iris-galaxy', 'iris'], ['b6-iris-amber-cat', 'iris']
]
const VIEWPORTS = [
  { name: '430x932', width: 430, height: 932, catalog: true },
  { name: '375x812', width: 375, height: 812, catalog: false }
]

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT), SITE_ROOT: path.join(ROOT, 'dist/build/h5') },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => reject(new Error(`serve timeout ${out}`)), 10000)
    child.stdout.on('data', (chunk) => {
      out += chunk.toString()
      if (out.includes('[serve-site]')) {
        clearTimeout(timer)
        resolve(child)
      }
    })
  })
}

async function thumbUrls(page) {
  return page.evaluate(() => [...document.querySelectorAll('.xt-img')].map((el) => {
    const div = el.querySelector('div')
    const inner = el.querySelector('img')
    return (div && div.style && div.style.backgroundImage) || (inner && inner.src) || ''
  }))
}

async function waitThumbsLoaded(page, min = 4, timeout = 25000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const urls = await thumbUrls(page)
    if (urls.length >= min && urls.filter((url) => url.includes('data:image')).length >= min) return true
    await page.waitForTimeout(80)
  }
  return false
}

async function waitHero(page, expected = {}, timeout = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const ok = await page.evaluate((exp) => {
      const dbg = window.__xingya3d
      if (!dbg || !dbg.instances) return false
      const scene = [...dbg.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
      if (!scene || !scene.look) return false
      for (const [key, value] of Object.entries(exp)) {
        if ((scene.look[key] || '') !== (value || '')) return false
      }
      return !(scene.wearables && scene.wearables.loading && scene.wearables.loading.size > 0)
    }, expected)
    if (ok) return true
    await page.waitForTimeout(50)
  }
  return false
}

async function runViewport(browser, viewport) {
  const result = { viewport: viewport.name, checks: {}, failures: [] }
  const fail = (key, detail) => {
    result.failures.push(`${key}: ${detail}`)
  }
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    serviceWorkers: 'block'
  })
  const page = await context.newPage()
  const errors = []
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('pageerror', (err) => errors.push(String(err)))
  try {
    await page.goto(`${BASE}/#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.xa-stage.is-ready')), null, { timeout: 40000 })
    const thumbsCold = await waitThumbsLoaded(page, 4, 25000)
    result.checks.thumbsCold = thumbsCold
    if (!thumbsCold) fail('thumbsCold', '冷启动缩略图未全部就绪')

    await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      const layers = { top: 'history-robe', headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }
      user.companionOutfits = {
        ...(user.companionOutfits || {}),
        layers,
        owned: [...Object.values(layers), 'geography-jacket']
      }
      if (typeof user.saveToStorage === 'function') user.saveToStorage()
    })
    const heroSeeded = await waitHero(page, { top: 'history-robe', headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' })
    result.checks.heroSeeded = heroSeeded
    if (!heroSeeded) fail('heroSeeded', '伙伴页主舞台未应用到整套 look')
    const thumbsSeeded = await waitThumbsLoaded(page, 4, 25000)
    result.checks.thumbsSeeded = thumbsSeeded
    if (!thumbsSeeded) fail('thumbsSeeded', '换装后缩略图未全部就绪')
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(SHOTS, `${viewport.name}-companion.png`) })

    const beforePreview = await page.evaluate(() => ({
      created: window.__xingya3d.created,
      active: window.__xingya3d.active,
      contexts: window.__perfContexts ? window.__perfContexts : null,
      canvases: document.querySelectorAll('canvas').length,
      stages: document.querySelectorAll('.xa-stage').length
    }))
    await page.evaluate(() => {
      const btn = document.querySelector('.partner-sticky-btn') || document.querySelector('.partner-sticky-main')
      if (btn) btn.click()
    })
    await page.waitForFunction(() => Boolean(document.querySelector('.partner-preview-panel .xa-stage.is-ready')), null, { timeout: 5000 })
    await page.waitForTimeout(400)
    const preview = await page.evaluate(() => ({
      created: window.__xingya3d.created,
      active: window.__xingya3d.active,
      canvases: document.querySelectorAll('canvas').length,
      stageCanvasesInPreview: document.querySelectorAll('.partner-preview-panel .xa-stage canvas').length,
      stageCount: document.querySelectorAll('.xa-stage').length
    }))
    result.checks.preview = {
      sameScene: preview.created === beforePreview.created && preview.active === beforePreview.active,
      movedCanvas: preview.stageCanvasesInPreview === 1,
      ...preview
    }
    if (preview.created !== beforePreview.created || preview.active !== beforePreview.active) {
      fail('preview', `预览新建了场景/上下文 created ${beforePreview.created}->${preview.created}`)
    }
    if (preview.stageCanvasesInPreview !== 1) fail('preview', '预览舞台内没有复用同一 canvas')
    await page.screenshot({ path: path.join(SHOTS, `${viewport.name}-preview.png`) })
    await page.evaluate(() => {
      const btn = document.querySelector('.partner-preview-close')
      if (btn) btn.click()
    })
    await page.waitForTimeout(500)
    const restored = await page.evaluate(() => ({
      canvasInHeroHome: Boolean(document.querySelector('.companion-hero .xa-stage canvas')),
      previewClosed: !document.querySelector('.partner-preview-panel'),
      active: window.__xingya3d.active
    }))
    result.checks.previewRestored = restored
    if (!restored.canvasInHeroHome || !restored.previewClosed) fail('previewRestore', '关闭预览后主舞台未恢复')

    if (viewport.catalog) {
      const heroScene = await page.evaluate(() => {
        const scene = [...window.__xingya3d.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
        if (!scene) return false
        window.__assertScene = scene
        return true
      })
      if (!heroScene) fail('catalog', '未找到主舞台场景')
      if (heroScene) {
        const headwearResults = []
        for (const id of HEADWEAR) {
          const res = await page.evaluate(async (hatId) => {
            const scene = window.__assertScene
            scene.setLook({ headwear: hatId })
            const start = performance.now()
            while (scene.wearables.loading.size > 0 && performance.now() - start < 8000) {
              await new Promise((resolve) => setTimeout(resolve, 30))
            }
            await new Promise((resolve) => setTimeout(resolve, 30))
            const child = scene.wearables.root.children.find((node) => (node.userData && node.userData.itemId) === hatId)
            let meshes = 0
            if (child) child.traverse((node) => { if (node.isMesh) meshes += 1 })
            const sprout = scene.accessories && scene.accessories.root.getObjectByName('sprout')
            return {
              id: hatId,
              loaded: Boolean(child) && meshes > 0,
              sproutHidden: Boolean(sprout) && sprout.visible === false,
              hairVisible: window.__xingya3d.hairVisible,
              expectedHair: hatId !== 'helm-diver',
              look: scene.look && scene.look.headwear
            }
          }, id)
          const ok = res.loaded && res.sproutHidden && res.hairVisible === res.expectedHair && res.look === id
          res.ok = ok
          headwearResults.push(res)
          if (!ok) fail('headwear', JSON.stringify(res))
        }
        result.checks.headwear = headwearResults
        const accessoryResults = []
        for (const [id, slot] of ACCESSORIES) {
          const res = await page.evaluate(async ([itemId, itemSlot]) => {
            const scene = window.__assertScene
            scene.setLook({ [itemSlot]: itemId })
            const start = performance.now()
            while (scene.wearables.loading.size > 0 && performance.now() - start < 8000) {
              await new Promise((resolve) => setTimeout(resolve, 30))
            }
            await new Promise((resolve) => setTimeout(resolve, 30))
            const child = scene.wearables.root.children.find((node) => (node.userData && node.userData.itemId) === itemId)
            let meshes = 0
            if (child) child.traverse((node) => { if (node.isMesh) meshes += 1 })
            return { id: itemId, slot: itemSlot, loaded: Boolean(child) && meshes > 0, meshes, look: scene.look && scene.look[itemSlot] }
          }, [id, slot])
          const ok = res.loaded && res.look === id
          res.ok = ok
          accessoryResults.push(res)
          if (!ok) fail('accessory', JSON.stringify(res))
        }
        result.checks.accessories = accessoryResults
        await page.evaluate(() => {
          const scene = window.__assertScene
          scene.setLook({ top: 'history-robe', headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' })
        })
      }
    }

    // 答题页头像
    await page.evaluate(() => {
      const gp = document.querySelector('#app').__vue_app__.config.globalProperties
      gp.$router.push('/packageQuiz/game/game?mode=random&subject=history')
    })
    let quizReady = false
    try {
      await page.waitForFunction(() => {
        const el = document.querySelector('.companion-mascot .xt-img')
        if (!el) return false
        const div = el.querySelector('div')
        const inner = el.querySelector('img')
        const bg = (div && div.style && div.style.backgroundImage) || ''
        const src = (inner && inner.src) || ''
        return bg.includes('data:image') || src.startsWith('data:image')
      }, null, { timeout: 20000 })
      quizReady = true
    } catch (error) { quizReady = false }
    result.checks.quizAvatar = quizReady
    if (!quizReady) fail('quizAvatar', '答题页挂件头像未显示快照')
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(SHOTS, `${viewport.name}-quiz.png`) })

    // 收藏 3D（v1.1 静态 286/512 WebP 列表）
    await page.evaluate(() => {
      const gp = document.querySelector('#app').__vue_app__.config.globalProperties
      gp.$router.push('/packageQuiz/collection/collection')
    })
    await page.waitForSelector('.collection-section', { timeout: 15000 })
    await page.evaluate(() => {
      const head = document.querySelector('.collection-section-head')
      if (head) head.click()
    })
    await page.waitForTimeout(800)
    const collection = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('.collection-object-image img, .collection-object-image')]
      const sources = []
      document.querySelectorAll('.collection-object-image').forEach((el) => {
        const img = el.tagName === 'IMG' ? el : el.querySelector('img')
        const src = (img && img.src) || el.getAttribute('src') || ''
        if (src) sources.push(src)
      })
      const backgroundEls = [...document.querySelectorAll('.collection-object-image div')].map((el) => el.style.backgroundImage || '')
      const all = [...sources, ...backgroundEls].filter(Boolean)
      return {
        showcaseCards: document.querySelectorAll('.collection-showcase .collection-object-image, .collection-showcase .collectible-card').length,
        objectImages: all.length,
        v11Count: all.filter((src) => src.includes('collection-3d/v1.1/assets')).length,
        broken: [...document.querySelectorAll('.collection-object-image img')].filter((img) => img.complete && img.naturalWidth === 0).length,
        has2dCompare: document.body.innerText.includes('2D 对照')
      }
    })
    result.checks.collection = collection
    if (collection.showcaseCards < 4) fail('collection', `3D 陈列卡片不足：${collection.showcaseCards}`)
    if (collection.objectImages === 0) fail('collection', '收藏物图片未渲染')
    if (collection.v11Count < 4) fail('collection', `未检测到 v1.1 3D 收藏图：${collection.v11Count}`)
    if (collection.broken > 0) fail('collection', `收藏图破图：${collection.broken}`)
    if (collection.has2dCompare) fail('collection', '出现 2D 对照残留')
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(SHOTS, `${viewport.name}-collection.png`) })

    result.consoleErrors = errors.slice(0, 10)
    if (errors.length) fail('console', errors.slice(0, 3).join(' | '))
  } catch (error) {
    result.error = String((error && error.stack) || error)
    result.consoleErrors = errors.slice(0, 10)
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
    executablePath: '/opt/google/chrome/chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
  })
  const out = { at: new Date().toISOString(), results: [] }
  for (const viewport of VIEWPORTS) {
    process.stdout.write(`[assert] ${viewport.name} ... `)
    const row = await runViewport(browser, viewport)
    out.results.push(row)
    process.stdout.write(row.failures.length ? `FAIL ${row.failures.length}\n` : 'PASS\n')
  }
  fs.writeFileSync(path.join(__dirname, 'assert-results.json'), JSON.stringify(out, null, 2))
  for (const row of out.results) {
    if (row.failures.length) console.log(row.viewport, row.failures)
    if (row.error) console.log(row.viewport, row.error)
  }
} finally {
  if (browser) await browser.close().catch(() => {})
  if (server) server.kill('SIGTERM')
}
