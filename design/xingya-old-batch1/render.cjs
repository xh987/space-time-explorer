/**
 * 可选的离线验收截图工具。依赖本机 Chrome 与临时安装的 playwright-core：
 *   npm install --no-save playwright-core
 *   node design/xingya-old-batch1/render.cjs
 * 环境变量：XINGYA_URL / XINGYA_OUT / XINGYA_CHROME。
 */
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright-core')

const ROOT = path.resolve(__dirname, '../..')
const OUT = process.env.XINGYA_OUT || path.join(__dirname, 'screenshots')
const THUMBS = path.join(ROOT, 'src/static/xingya-thumbs')
const BASE = process.env.XINGYA_URL || 'http://127.0.0.1:4173/design/xingya-old-batch1/preview.html'
const CHROME = process.env.XINGYA_CHROME || '/opt/google/chrome/chrome'
const ONLY_IDS = (process.env.XINGYA_IDS || '').split(',').map((id) => id.trim()).filter(Boolean)
const SKIP_THUMBS = process.env.XINGYA_SKIP_THUMBS === '1'
const THUMBS_ONLY = process.env.XINGYA_THUMBS_ONLY === '1'
fs.mkdirSync(OUT, { recursive: true })
fs.mkdirSync(THUMBS, { recursive: true })

function pngSize(buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

;(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`) })
  await page.route('**/@vite/client*', (route) => route.fulfill({ contentType: 'application/javascript', body: 'export {}' }))
  await page.goto(`${BASE}?capture=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true', { timeout: 45000 })
  const allItems = await page.evaluate(() => window.__FITTING__.items)
  const items = ONLY_IDS.length ? allItems.filter((item) => ONLY_IDS.includes(item.id)) : allItems
  const manifest = { width: 430, height: 932, errors, shots: [] }

  async function capture(id, view, angle, shot, suffix) {
    await page.evaluate(async ({ id, view, angle, shot }) => {
      await window.__FITTING__.selectItem(id)
      window.__FITTING__.setView(view)
      window.__FITTING__.setAngle(angle)
      if (shot) window.__FITTING__.setShot(shot)
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }, { id, view, angle, shot })
    const data = await page.evaluate(async () => await window.__FITTING__.capture())
    const buffer = Buffer.from(data.split(',')[1], 'base64')
    const file = path.join(OUT, `${id}-${suffix}.png`)
    fs.writeFileSync(file, buffer)
    const dimensions = pngSize(buffer)
    if (dimensions.width !== 430 || dimensions.height !== 932) throw new Error(`${file} 尺寸错误 ${JSON.stringify(dimensions)}`)
    const record = { id, view, angle, shot: shot || null, file: path.relative(ROOT, file), dimensions, bounds: await page.evaluate(() => window.__FITTING__.bounds()), camera: await page.evaluate(() => window.__FITTING__.camera()) }
    manifest.shots.push(record)
    console.log('shot', path.basename(file))
  }

  for (const item of items) {
    const view = ['back', 'bottom', 'shoes'].includes(item.slot) || item.id === 'helm-knight' ? 'full' : ['top', 'gloves', 'beard'].includes(item.slot) ? 'bust' : 'head'
    if (!THUMBS_ONLY) {
      await capture(item.id, view, 'front', '', 'front')
      await capture(item.id, view, 'side', '', 'side')
      await capture(item.id, view, 'front', item.shot, 'fit-front')
      await capture(item.id, view, 'side', item.shot, 'fit-side')
    }

    if (SKIP_THUMBS) continue
    await page.evaluate(async ({ id, view }) => {
      await window.__FITTING__.selectItem(id)
      window.__FITTING__.setView(view)
      window.__FITTING__.thumbnailCamera()
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }, { id: item.id, view })
    const resized = await page.evaluate(async ({ id }) => {
      const fitting = window.__FITTING__
      const scene = fitting.scene()
      const renderer = scene.renderer
      // 货架图只展示商品本身；基础帽兜/外套会遮住耳饰并抢走近景主体。
      // 商品挂在 avatar 下，因此只隐藏基础 GLB 与教学附件，不能隐藏 avatar。
      // 穿戴关系仍由 screenshots/*-front/side/fit-* 完整保留。
      const hiddenRoots = []
      for (const child of scene.avatar.children) {
        if (child !== scene.wearables.root && child.visible) {
          child.visible = false
          hiddenRoots.push(child)
        }
      }
      const itemRoot = scene.wearables.root.getObjectByName(`wear-${id}`)
      const hiddenStraps = []
      if (id === 'back-pack' && itemRoot) {
        for (const child of itemRoot.children) {
          if (child.name.startsWith('shoulder-strap-') && child.visible) {
            child.visible = false
            hiddenStraps.push(child)
          }
        }
      }
      const oldWidth = renderer.domElement.width / renderer.getPixelRatio()
      const oldHeight = renderer.domElement.height / renderer.getPixelRatio()
      const oldPixelRatio = renderer.getPixelRatio()
      renderer.setPixelRatio(1)
      renderer.setSize(512, 512, false)
      fitting.thumbnailCamera()
      scene.controls.update()
      renderer.render(scene.scene, scene.camera)
      const source = renderer.domElement
      const canvas = document.createElement('canvas')
      canvas.width = 176
      canvas.height = 176
      const context = canvas.getContext('2d')
      context.fillStyle = '#eef0e6'
      context.fillRect(0, 0, 176, 176)
      context.drawImage(source, 0, 0, 512, 512, 0, 0, 176, 176)
      renderer.setPixelRatio(oldPixelRatio)
      renderer.setSize(oldWidth, oldHeight, false)
      hiddenStraps.forEach((child) => { child.visible = true })
      hiddenRoots.forEach((child) => { child.visible = true })
      fitting.setView(fitting.state.view)
      return canvas.toDataURL('image/webp', 0.88)
    }, { id: item.id })
    fs.writeFileSync(path.join(THUMBS, `${item.id}.webp`), Buffer.from(resized.split(',')[1], 'base64'))
  }
  if (!THUMBS_ONLY) fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
  await browser.close()
  if (errors.length) {
    console.error(errors)
    process.exitCode = 2
  }
})().catch((error) => { console.error(error); process.exit(1) })
