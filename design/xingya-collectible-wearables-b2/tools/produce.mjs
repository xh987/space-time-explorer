import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const RAW = '/tmp/cw2-final-renders'
fs.mkdirSync(RAW, { recursive: true })
const browser = await puppeteer.launch({
  executablePath: '/opt/google/chrome/chrome', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
})
const page = await browser.newPage({ viewport: { width: 760, height: 760 }, deviceScaleFactor: 1 })
page.on('pageerror', (error) => console.error('PAGEERROR', error.message))
await page.goto('http://127.0.0.1:8851/', { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__CW2__)
await page.evaluate(() => window.__CW2__.ready)
const items = await page.evaluate(() => window.__CW2__.items)
const report = []

async function shot(file, spec) {
  await page.evaluate((spec) => {
    const api = window.__CW2__
    api.setCamera(spec)
    document.documentElement.style.background = spec.clear === 'transparent' ? 'transparent' : '#f1efe6'
    document.body.style.background = spec.clear === 'transparent' ? 'transparent' : '#f1efe6'
    api.render()
  }, spec)
  await new Promise((resolve) => setTimeout(resolve, 90))
  await page.screenshot({ path: path.join(RAW, file), clip: { x: 0, y: 0, width: spec.width, height: spec.height }, omitBackground: spec.clear === 'transparent' })
}

for (const item of items) {
  await page.evaluate(async (id) => {
    const api = window.__CW2__
    await api.select(id)
    const i = api.internals()
    i.avatarMesh.visible = true
    i.accessories.root.visible = true
    api.setLegacyCompassVisible(false)
  }, item.id)
  const base = { view: item.camera, angle: 'front', clear: 'opaque' }
  await shot(`${item.id}-430.png`, { ...base, width: 430, height: 430 })
  await shot(`${item.id}-375.png`, { ...base, width: 375, height: 375 })
  await shot(`${item.id}-front520.png`, { ...base, width: 520, height: 520 })
  await shot(`${item.id}-quarter520.png`, { ...base, angle: 'quarter', width: 520, height: 520 })
  await shot(`${item.id}-side520.png`, { ...base, angle: 'side45', width: 520, height: 520 })
  if (item.slot === 'back' || item.slot === 'tool') await shot(`${item.id}-back520.png`, { ...base, angle: 'back', width: 520, height: 520 })
  if (item.slot === 'headwear' || item.slot === 'hairClip' || item.slot === 'ear' || item.slot === 'mask') {
    await shot(`${item.id}-hero327.png`, { ...base, view: 'full', width: 327, height: 327 })
    await shot(`${item.id}-quiz300.png`, { ...base, view: 'full', width: 300, height: 300, clear: 'transparent' })
    await shot(`${item.id}-avatar360.png`, { ...base, view: 'custom', targetY: 3.40, viewHeight: 2.60, cameraHeight: 0.36, width: 360, height: 360 })
  }
  // Transparent standalone product view. Hide avatar and expression/spray.
  const analysis = await page.evaluate(() => {
    const api = window.__CW2__
    const internals = api.internals()
    internals.avatarMesh.visible = false
    internals.accessories.root.visible = false
    const box = api.worldBox(internals.current)
    const center = box.min.map((value, index) => (value + box.max[index]) / 2)
    const size = box.max.map((value, index) => value - box.min[index])
    return { box, center, size }
  })
  const maxDim = Math.max(...analysis.size)
  const viewHeight = maxDim * 1.48
  const productData = await page.evaluate(({ center, viewHeight }) => {
    const api = window.__CW2__
    api.setCamera({ view: 'custom', targetY: center[1], viewHeight, cameraHeight: 0, angle: 'front', width: 512, height: 512, clear: 'transparent' })
    return api.render()
  }, { center: analysis.center, viewHeight })
  fs.writeFileSync(path.join(RAW, `${item.id}-product512.png`), Buffer.from(productData.split(',')[1], 'base64'))
  const validation = await page.evaluate(() => window.__CW2__.analyze())
  report.push({ id: item.id, ...analysis, validation })
  console.log('rendered', item.id)
}
fs.writeFileSync(path.join(ROOT, 'qa/render-analysis.json'), JSON.stringify({ generatedAt: new Date().toISOString(), report }, null, 2))
await browser.close()
console.log('raw renders', RAW)
