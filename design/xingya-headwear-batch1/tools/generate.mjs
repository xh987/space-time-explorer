import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { ITEMS, HEAD_RIG, BATCH, DESIGN_VERSION } from '../items.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const REPO = path.resolve(ROOT, '../..')
const BUNDLE = '/tmp/xingya-tools-browser-bundle.js'

await build({
  entryPoints: [path.join(HERE, 'browser-entry.js')],
  bundle: true,
  format: 'iife',
  outfile: BUNDLE,
  minify: false
})

const dirs = {
  models: path.join(ROOT, 'models'),
  product: path.join(ROOT, 'product'),
  avatars: path.join(ROOT, 'avatars'),
  views: path.join(ROOT, 'views'),
  contact: path.join(ROOT, 'contact-sheets'),
  params: path.join(ROOT, 'parameters'),
  qa: path.join(ROOT, 'qa', 'raw'),
  source2d: path.join(ROOT, 'qa', '2d-source'),
  reference: path.join(ROOT, 'reference')
}
for (const dir of Object.values(dirs)) await fs.mkdir(dir, { recursive: true })

const browser = await puppeteer.launch({
  executablePath: '/opt/google/chrome/chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars']
})
const page = await browser.newPage()
page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message))
await page.setContent('<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent}</style></head><body></body></html>')
await page.addScriptTag({ path: BUNDLE })
await page.waitForFunction('typeof window.XingyaRender === "function"')

async function saveDataUrl(dataUrl, file) {
  await fs.writeFile(file, Buffer.from(dataUrl.split(',')[1], 'base64'))
}

await fs.writeFile(path.join(dirs.params, 'design-items.json'), JSON.stringify({
  batch: BATCH, version: DESIGN_VERSION, headRig: HEAD_RIG, items: ITEMS
}, null, 2) + '\n')

const only = process.env.ONLY_ID
const reportPath = path.join(dirs.params, 'render-report.json')
const previousReport = only ? JSON.parse(await fs.readFile(reportPath, 'utf8').catch(() => 'null')) : null
const report = previousReport || {
  batch: BATCH,
  version: DESIGN_VERSION,
  generatedAt: new Date().toISOString(),
  prototypeNotice: 'No production Xingya GLB or sprout rig exists at main 4a546c7. Fit coordinates are design baselines for a reference head, not verified production rigging.',
  sourceRevision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim(),
  sourceBranch: execFileSync('git', ['branch', '--show-current'], { cwd: REPO, encoding: 'utf8' }).trim(),
  headRig: HEAD_RIG,
  items: []
}
report.items = report.items || []

const onlyIds = only ? only.split(',').map((x) => x.trim()).filter(Boolean) : null
const selectedItems = onlyIds ? ITEMS.filter((item) => onlyIds.includes(item.id)) : ITEMS
if (onlyIds && selectedItems.length !== onlyIds.length) throw new Error(`Unknown ONLY_ID: ${only}`)
for (const [index, item] of selectedItems.entries()) {
  console.log(`[${index + 1}/${ITEMS.length}] ${item.id}`)
  const glb = await page.evaluate((id) => window.XingyaExport(id), item.id)
  await fs.writeFile(path.join(dirs.models, `${item.id}.glb`), Buffer.from(glb.base64, 'base64'))
  const { base64, ...glbInfo } = glb
  if (!only) {
    const reference = await page.evaluate(() => window.XingyaExport('reference-head'))
    await fs.writeFile(path.join(dirs.reference, 'REFERENCE-ONLY-head.glb'), Buffer.from(reference.base64, 'base64'))
  }

  const product = await page.evaluate((id) => window.XingyaRender({ id, mode: 'product', view: 'front', outputSize: 720 }), item.id)
  await saveDataUrl(product.data, path.join(dirs.qa, `${item.id}-product-720.png`))
  const contract = await page.evaluate((id) => window.XingyaRender({ id, mode: 'contract', view: 'front', outputSize: 720 }), item.id)
  await saveDataUrl(contract.data, path.join(dirs.qa, `${item.id}-contract-720.png`))

  for (const view of ['front', 'three-quarter', 'side']) {
    const shot = await page.evaluate((id, view) => window.XingyaRender({ id, mode: 'head', view, outputSize: 720 }), item.id, view)
    await saveDataUrl(shot.data, path.join(dirs.qa, `${item.id}-${view}-720.png`))
  }
  const before = await page.evaluate((id) => window.XingyaRender({ id, mode: 'head', view: 'front', outputSize: 720, state: 'before' }), item.id)
  await saveDataUrl(before.data, path.join(dirs.qa, `${item.id}-sprout-before.png`))
  const removed = await page.evaluate((id) => window.XingyaRender({ id, mode: 'head', view: 'front', outputSize: 720, state: 'removed' }), item.id)
  await saveDataUrl(removed.data, path.join(dirs.qa, `${item.id}-sprout-removed.png`))

  const record = { ...item, glb: glbInfo, productRender: product.fit, headRender: null }
  const existingIndex = report.items.findIndex((x) => x.id === item.id)
  if (existingIndex >= 0) report.items[existingIndex] = record
  else report.items.push(record)
}

report.items.sort((a, b) => ITEMS.findIndex((x) => x.id === a.id) - ITEMS.findIndex((x) => x.id === b.id))
if (only) report.heightRevision = { at: new Date().toISOString(), ids: onlyIds, note: 'Partial regeneration; unselected item records and GLBs are preserved.' }
await browser.close()
await fs.writeFile(path.join(dirs.params, 'render-report.json'), JSON.stringify(report, null, 2) + '\n')
console.log('Raw renders and GLB exports complete.')
