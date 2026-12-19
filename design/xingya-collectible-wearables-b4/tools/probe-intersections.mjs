import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const browser = await puppeteer.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] })
const page = await browser.newPage({ viewport: { width: 760, height: 760 } })
page.on('pageerror', (error) => console.error('PAGEERROR', error.message))
await page.goto('http://127.0.0.1:8853/', { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__CW4__)
await page.evaluate(() => window.__CW4__.ready)
const items = await page.evaluate(() => window.__CW4__.items)
const results = []
for (const item of items) {
  const probe = await page.evaluate(async (id) => {
    const api = window.__CW4__
    await api.select(id)
    api.setCamera({ view: 'auto', angle: 'front', width: 520, height: 520, clear: 'opaque' })
    api.render()
    await new Promise((resolve) => setTimeout(resolve, 60))
    return api.probeBodyIntersections()
  }, item.id)
  results.push({ id: item.id, probe })
  console.log(item.id, probe.sourceInside, probe.sourceSampled, 'connector', probe.connectorInside, probe.connectorSampled)
}
fs.writeFileSync(path.join(ROOT, 'qa/intersection-probes.json'), JSON.stringify({ generatedAt: new Date().toISOString(), scope: 'Up to 28 stratified vertices per mesh, +Z ray parity against the single avatar mesh. Risk index only; closed hood/hair and intentional connector seating can be counted as inside. Not proof of no triangle collision.', results }, null, 2))
await browser.close()
