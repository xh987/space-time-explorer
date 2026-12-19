/** beta.9 发色切换耗时实测：主舞台 uniform 生效 + 缩略图快照全部重绘 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const PORT = 8893
const BASE = `http://127.0.0.1:${PORT}`
const CHROME = '/opt/google/chrome/chrome'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT), SITE_ROOT: path.join(ROOT, 'dist/build/h5') },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => reject(new Error('serve timeout ' + out)), 10000)
    child.stdout.on('data', (c) => {
      out += c.toString()
      if (out.includes('[serve-site]')) { clearTimeout(timer); resolve(child) }
    })
  })
}

const server = await startServer()
const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] })
const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1, serviceWorkers: 'block' })
const page = await ctx.newPage()
await page.goto(`${BASE}/#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
await page.waitForFunction(() => Boolean(document.querySelector('.xa-stage.is-ready')), null, { timeout: 40000 })
await page.waitForTimeout(800)
await page.evaluate(() => {
  const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
  const user = pinia._s.get('user')
  user.companionOutfits = { ...(user.companionOutfits || {}), layers: { top: 'history-robe' }, owned: ['top', 'history-robe', 'hc-ink', 'hc-honey', 'hc-mint', 'hc-silver', 'hc-flame', 'hc-violet', 'hc-chestnut', 'hc-mist'] }
  if (typeof user.saveToStorage === 'function') user.saveToStorage()
})
await page.waitForTimeout(1500)
const res = await page.evaluate(async () => {
  const find = () => [...window.__xingya3d.instances].find((s) => s && s.container && s.container.closest && s.container.closest('.companion-hero'))
  const thumbs = () => [...document.querySelectorAll('.xt-img')].map((el) => {
    const div = el.querySelector('div')
    const img = el.querySelector('img')
    return (div && div.style && div.style.backgroundImage) || (img && img.src) || ''
  })
  const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
  const user = pinia._s.get('user')
  const out = []
  for (const id of ['hc-ink', 'hc-honey', 'hc-flame', 'hc-silver']) {
    const scene = find()
    // 1) 同步 setLook：只改 uniform，不重染 2048 贴图
    const tSync0 = performance.now()
    scene.setLook({ ...scene.look, hairColor: id })
    const syncMs = performance.now() - tSync0
    const tApply0 = performance.now()
    scene.applyHairColor()
    const applyMs = performance.now() - tApply0
    // 2) 经 store 切换（Vue 响应式 → watcher → scene），量到 __xingya3d.hairColor 生效
    const before = thumbs()
    const t0 = performance.now()
    user.companionOutfits.layers = { ...user.companionOutfits.layers, hairColor: id }
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
    let heroMs = -1
    while (performance.now() - t0 < 4000) {
      if (window.__xingya3d.hairColor === id) { heroMs = performance.now() - t0; break }
      await new Promise((r) => requestAnimationFrame(r))
    }
    let allThumbsMs = -1
    let changedCount = 0
    while (performance.now() - t0 < 8000) {
      const now = thumbs()
      changedCount = now.filter((url, i) => url.includes('data:image') && url !== before[i]).length
      if (now.length >= 4 && changedCount >= 4) { allThumbsMs = performance.now() - t0; break }
      await new Promise((r) => setTimeout(r, 30))
    }
    out.push({
      id,
      syncSetLookMs: Number(syncMs.toFixed(2)),
      applyHairColorMs: Number(applyMs.toFixed(2)),
      storeToHeroMs: Number(heroMs.toFixed(1)),
      storeToAllThumbsMs: Number(allThumbsMs.toFixed(1)),
      changedThumbs: changedCount
    })
  }
  return out
})
fs.writeFileSync(path.join(__dirname, 'timing-results.json'), JSON.stringify({ at: new Date().toISOString(), viewport: '430x932', rows: res }, null, 2))
console.log(JSON.stringify(res, null, 1))
await ctx.close()
await browser.close()
server.kill('SIGTERM')
