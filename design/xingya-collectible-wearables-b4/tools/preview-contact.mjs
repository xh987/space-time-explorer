import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const browser = await puppeteer.launch({
  executablePath: '/opt/google/chrome/chrome', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
})
const page = await browser.newPage({ viewport: { width: 700, height: 700 }, deviceScaleFactor: 1 })
page.on('pageerror', (error) => console.error('PAGEERROR', error.message))
page.on('console', (message) => { if (message.type() === 'error') console.error('CONSOLE', message.text()) })
await page.goto('http://127.0.0.1:8853/', { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__CW4__)
await page.evaluate(() => window.__CW4__.ready)
fs.mkdirSync('/tmp/cw4-contact', { recursive: true })
const ids = process.argv.slice(2).length ? process.argv.slice(2) : null
const items = await page.evaluate(() => window.__CW4__.items.map((item) => ({ id: item.id, camera: item.camera })))
for (const item of items) {
  if (ids && !ids.includes(item.id)) continue
  const result = await page.evaluate(async (item) => {
    const api = window.__CW4__
    await api.select(item.id)
    api.setCamera({ view: item.camera, angle: 'front', width: 520, height: 520, clear: 'opaque' })
    api.render()
    await new Promise((resolve) => setTimeout(resolve, 80))
    const front = await api.analyze()
    api.setCamera({ view: item.camera, angle: 'quarter', width: 520, height: 520, clear: 'opaque' })
    api.render()
    await new Promise((resolve) => setTimeout(resolve, 80))
    return { analysis: front }
  }, item)
  for (const angle of ['front', 'quarter']) {
    await page.evaluate(({ item, angle }) => {
      const api = window.__CW4__
      api.setCamera({ view: item.camera, angle, width: 520, height: 520, clear: 'opaque' })
      api.render()
    }, { item, angle })
    await new Promise((resolve) => setTimeout(resolve, 100))
    await page.screenshot({ path: `/tmp/cw4-contact/${item.id}-${angle}.png`, clip: { x: 0, y: 0, width: 520, height: 520 } })
  }
  const a = result.analysis
  console.log(item.id, JSON.stringify({ box: a.box, quiz: a.quiz, headInside: a.headInsideVertices, minHeadSigned: a.minHeadSigned }))
}
await browser.close()
