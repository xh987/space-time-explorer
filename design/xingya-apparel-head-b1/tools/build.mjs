import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { build } from 'esbuild'
import { ITEMS, GLB_BUDGET_BYTES, TRIANGLE_BUDGET } from '../items.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const BUNDLE = '/tmp/ah1-build-bundle.js'
await build({ entryPoints: [path.join(HERE, 'export-browser-entry.js')], bundle: true, format: 'iife', outfile: BUNDLE, minify: false })
fs.mkdirSync(path.join(ROOT, 'models'), { recursive: true })
const browser = await puppeteer.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
page.on('pageerror', (e) => console.error('PAGEERROR', e.message))
await page.setContent('<html><body></body></html>')
await page.addScriptTag({ path: BUNDLE })
const only = process.env.ONLY ? process.env.ONLY.split(',') : null
const selected = only ? ITEMS.filter((x) => only.includes(x.id)) : ITEMS
if (only && selected.length !== only.length) throw new Error('unknown ONLY id')
const results = []
for (const item of selected) {
  const r = await page.evaluate((id) => window.__AH1_BUILD__.exportItem(id), item.id)
  console.log('candidate', item.id, r.bytes, 'bytes', r.triangles, 'triangles', r.vertices, 'vertices')
  if (r.bytes > GLB_BUDGET_BYTES) throw new Error(`${item.id}: GLB ${r.bytes}`)
  if (r.triangles > TRIANGLE_BUDGET) throw new Error(`${item.id}: triangles ${r.triangles}`)
  fs.writeFileSync(path.join(ROOT, 'models', `${item.id}.glb`), Buffer.from(r.base64, 'base64'))
  results.push({ id: item.id, ...r, base64: undefined })
  console.log(item.id, r.bytes, 'bytes', r.triangles, 'triangles')
}
await browser.close()
const reportPath = path.join(ROOT, 'qa/build-stats.json')
fs.mkdirSync(path.dirname(reportPath), { recursive: true })
let previous = []
if (only && fs.existsSync(reportPath)) previous = JSON.parse(fs.readFileSync(reportPath, 'utf8')).results
const map = new Map([...previous, ...results].map((x) => [x.id, x]))
fs.writeFileSync(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), triangleBudget: TRIANGLE_BUDGET, glbBudgetBytes: GLB_BUDGET_BYTES, results: ITEMS.map((x) => map.get(x.id)).filter(Boolean) }, null, 2) + '\n')
