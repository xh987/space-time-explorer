/** beta.12 QA 共享工具（仅测试用，不改业务代码） */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

export const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const QA_ROOT = path.resolve(__dirname, '..')
export const REPO_ROOT = path.resolve(QA_ROOT, '../../..')
export const SITE = '/tmp/215-final-h5/h5'
export const SHOTS = path.join(QA_ROOT, 'screenshots')
export const DATA = path.join(QA_ROOT, 'data')
export const LOGS = path.join(QA_ROOT, 'logs')
export const PORT = Number(process.env.QA_PORT || 8976)
export const BASE = `http://127.0.0.1:${PORT}`
export const CHROME = '/opt/google/chrome/chrome'
export const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--enable-precise-memory-info']
for (const dir of [SHOTS, DATA, LOGS]) fs.mkdirSync(dir, { recursive: true })
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const INIT = `(() => {
  window.__ctxStats = { created: 0, lost: 0 };
  const origGet = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
    const ctx = origGet.call(this, type, ...args);
    if (ctx && /webgl/i.test(String(type)) && !this.__qaCtxCounted) {
      this.__qaCtxCounted = true; window.__ctxStats.created += 1;
      try { const ext = ctx.getExtension('WEBGL_lose_context');
        if (ext && !ext.__qaWrapped) { ext.__qaWrapped = true; const ol = ext.loseContext.bind(ext);
          ext.loseContext = function() { window.__ctxStats.lost += 1; return ol(); }; }
      } catch (e) {}
    }
    return ctx;
  };
})();`

export async function ensureServer() {
  try { const r = await fetch(`${BASE}/version.json`, { cache: 'no-store' }); if (r.ok) return { started: false, version: await r.json() } } catch (e) {}
  const child = spawn(process.execPath, ['scripts/serve-site.cjs'], { cwd: REPO_ROOT, env: { ...process.env, PORT: String(PORT), SITE_ROOT: SITE }, stdio: 'ignore' })
  await sleep(800)
  const version = await (await fetch(`${BASE}/version.json`)).json()
  return { started: true, child, version }
}
export async function launchBrowser() { return chromium.launch({ executablePath: CHROME, headless: true, args: LAUNCH_ARGS }) }
export function createRound(name) {
  const round = { name, startedAt: new Date().toISOString(), environment: {}, checks: [],
    counts: { tests: 0, assertions: 0, failedTests: 0, failedAssertions: 0, consoleErrors: 0, failedResponses: 0, pageErrors: 0, failedRequests: 0 },
    consoleErrors: [], failedResponses: [], pageErrors: [], failedRequests: [], notes: [] }
  round.check = (id, nameText, fn) => {
    const item = { id, name: nameText, assertions: [], failures: [], passed: true }
    const assert = (cond, msg, detail) => {
      const ok = Boolean(cond); round.counts.assertions += 1
      if (!ok) { round.counts.failedAssertions += 1; item.failures.push(detail !== undefined ? `${msg} :: ${JSON.stringify(detail).slice(0, 800)}` : msg); item.passed = false }
      item.assertions.push({ ok, msg }); return ok
    }
    round.checks.push(item); round.counts.tests += 1
    const done = (v) => { if (!item.passed) round.counts.failedTests += 1; return v }
    try {
      const out = fn(assert, item)
      if (out && typeof out.then === 'function') return out.then(done).catch((e) => { item.passed = false; item.failures.push('THROW: ' + (e?.stack || e).toString().split('\n').slice(0, 3).join(' | ')); round.counts.failedTests += 1; round.counts.assertions += 1; round.counts.failedAssertions += 1 })
      return done(out)
    } catch (e) { item.passed = false; item.failures.push('THROW: ' + (e?.stack || e).toString().split('\n').slice(0, 3).join(' | ')); round.counts.failedTests += 1; round.counts.assertions += 1; round.counts.failedAssertions += 1 }
  }
  round.attachListeners = (page, bucket) => {
    page.on('console', (m) => { if (m.type() === 'error') bucket.consoleErrors.push({ at: new Date().toISOString(), text: m.text(), location: m.location() }) })
    page.on('pageerror', (e) => bucket.pageErrors.push({ at: new Date().toISOString(), message: e.message }))
    page.on('requestfailed', (r) => bucket.failedRequests.push({ at: new Date().toISOString(), url: r.url(), method: r.method(), resourceType: r.resourceType(), error: r.failure()?.errorText || '' }))
    page.on('response', (r) => { if (r.status() >= 400) bucket.failedResponses.push({ at: new Date().toISOString(), url: r.url(), status: r.status(), resourceType: r.request().resourceType() }) })
  }
  round.finalize = () => {
    round.finishedAt = new Date().toISOString()
    round.counts.consoleErrors = round.consoleErrors.length; round.counts.failedResponses = round.failedResponses.length
    round.counts.pageErrors = round.pageErrors.length; round.counts.failedRequests = round.failedRequests.length
    round.passed = round.counts.failedAssertions === 0; return round
  }
  return round
}
export async function newContext(browser, { width = 430, height = 932, dpr = 2 } = {}, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, locale: 'zh-CN', ...extra })
  ctx.setDefaultTimeout(15000)
  ctx.setDefaultNavigationTimeout(60000)
  return ctx
}
export async function instrumentContexts(page) { await page.addInitScript(INIT) }
export async function seedLegacySave(page, layers) {
  const payload = {
    ste_user_profile: JSON.stringify({ ...layers.user, _dataVersion: 4, _updatedAt: Date.now() - 86400000 }),
    ste_game_data: JSON.stringify({ ...layers.game, _dataVersion: 4, _updatedAt: Date.now() - 86400000 }),
    ste_study_records: JSON.stringify({ ...(layers.study || {}), _dataVersion: 4, _updatedAt: Date.now() - 86400000 }),
    ste_app_settings: JSON.stringify({ ...(layers.settings || {}), _dataVersion: 4, _updatedAt: Date.now() - 86400000 })
  }
  await page.addInitScript((data) => {
    try {
      if (localStorage.getItem('__qa_legacy_seeded')) return
      localStorage.setItem('ste_data_epoch', '2')
      Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, v))
      localStorage.setItem('__qa_legacy_seeded', '1')
    } catch (e) {}
  }, payload)
}
export async function gotoHash(page, hash, waitUntil = 'load') { await page.goto(`${BASE}/${hash}`, { waitUntil, timeout: 60000 }) }
export async function seedState(page, patch = {}) {
  await page.evaluate((p) => {
    const app = document.querySelector('#app'); const pinia = app.__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user'); const store = pinia._s.get('game')
    if (p.coins !== undefined) user.coins = p.coins
    if (p.owned) user.companionOutfits = { ...(user.companionOutfits || {}), owned: Array.from(new Set([...(user.companionOutfits?.owned || []), ...p.owned])) }
    if (p.replaceOwned) user.companionOutfits = { ...(user.companionOutfits || {}), owned: Array.from(new Set(p.replaceOwned)) }
    if (p.layers) user.companionOutfits = { ...(user.companionOutfits || {}), layers: { ...(user.companionOutfits?.layers || {}), ...p.layers } }
    if (p.collection) user.companionCollection = { ...(user.companionCollection || {}), ...p.collection }
    if (p.achievements) { store.achievements = Array.from(new Set([...(store.achievements || []), ...p.achievements])); if (store.saveToStorage) store.saveToStorage() }
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
  }, patch); await sleep(250)
}
export async function readState(page) {
  return page.evaluate(() => {
    const app = document.querySelector('#app'); const pinia = app.__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user'); const store = pinia._s.get('game'); const dbg = window.__xingya3d
    return {
      coins: user.coins, exp: user.exp, level: user.level, totalAnswered: user.totalAnswered, totalCorrect: user.totalCorrect,
      owned: [...(user.companionOutfits?.owned || [])], layers: { ...(user.companionOutfits?.layers || {}) },
      collectionOwned: [...(user.companionCollection?.owned || [])], fragments: user.companionCollection?.fragments || 0,
      achievements: [...(store.achievements || [])], achievementItemRewardPaid: [...(store.achievementItemRewardPaid || [])], achievementRewardPaid: [...(store.achievementRewardPaid || [])],
      levelProgressKeys: Object.keys(store.levelProgress || {}), questionStatsKeys: Object.keys(store.questionStats || {}).length,
      canvases: document.querySelectorAll('canvas').length, ctx: window.__ctxStats ? { ...window.__ctxStats } : null,
      xingya: dbg ? { created: dbg.created, disposed: dbg.disposed, active: dbg.active, meshes: dbg.meshes, look: dbg.look ? { ...dbg.look } : null, hairColor: dbg.hairColor, hairHidden: dbg.hairHidden, hairVisible: dbg.hairVisible } : null,
      hash: location.hash
    }
  })
}
export async function waitFor(page, fn, { timeout = 15000, interval = 100 } = {}) {
  const start = Date.now()
  while (Date.now() - start < timeout) { try { if (await fn()) return true } catch (e) {} await sleep(interval) }
  return false
}
export const waitHome = (page, timeout = 20000) => waitFor(page, async () => await page.locator('.home .continue-cta, .home .top-section, .home').first().isVisible().catch(() => false), { timeout })
export async function waitCompanion(page, timeout = 25000) {
  return waitFor(page, async () => {
    const ok = await page.locator('.companion-page .pw[data-mode="tryon"]').first().isVisible().catch(() => false)
    if (!ok) return false
    return page.evaluate(() => { const d = window.__xingya3d; if (!d) return false; return d.active >= 1 && [...d.instances].some((s) => s && s.container && s.container.closest && s.container.closest('.companion-hero')) }).catch(() => false)
  }, { timeout, interval: 200 })
}
export const pw = (page, sel) => page.locator(sel).first()
export const toastTexts = async (page) => (await page.locator('uni-toast, .uni-toast').allTextContents().catch(() => [])).map((x) => x.trim()).filter(Boolean)
export async function enterCompanion(page, { scroll = true } = {}) {
  await gotoHash(page, '#/packageQuiz/companion/companion')
  await page.locator('.companion-page .pw[data-mode="tryon"]').first().waitFor({ timeout: 25000 })
  if (scroll) { await page.locator('.pw[data-mode="tryon"]').scrollIntoViewIfNeeded(); await sleep(350) }
  await sleep(300)
}
export async function openShopDrawer(page) {
  await gotoHash(page, '#/pages/profile/profile')
  await page.locator('.profile').waitFor({ timeout: 20000 })
  await sleep(350)
  await page.locator('.shop-entry').scrollIntoViewIfNeeded()
  await page.locator('.shop-entry').click()
  await page.locator('.shop-layer').waitFor({ timeout: 10000 })
  await sleep(450)
  const entry = page.locator('.shop-partner-entry')
  await entry.scrollIntoViewIfNeeded().catch(() => {})
  await entry.click()
  await page.locator('.shop-partner-view .pw.is-shop').waitFor({ timeout: 8000 })
  await sleep(450)
}
export async function pwRows(page) {
  return page.evaluate(() => [...document.querySelectorAll('.pw-cat')].map((el) => ({
    key: el.getAttribute('data-category'), aria: el.getAttribute('aria-expanded'),
    name: (el.querySelector('.pw-cat-name')?.textContent || '').trim(),
    count: (el.querySelector('.pw-cat-count')?.textContent || '').trim(),
    current: (el.querySelector('.pw-cat-current')?.textContent || '').trim(),
    missing: (el.querySelector('.pw-cat-missing')?.textContent || '').trim(),
    hint: (el.querySelector('.pw-cat-hint')?.textContent || '').trim(),
    hintCls: el.querySelector('.pw-cat-hint')?.className || ''
  })))
}
export async function pwCards(page) {
  return page.evaluate(() => [...document.querySelectorAll('.pw-card')].map((c) => ({
    id: c.getAttribute('data-item-id'), state: c.getAttribute('data-state'), owned: c.getAttribute('data-owned'),
    cls: c.className,
    name: (c.querySelector('.pw-card-name')?.textContent || '').trim(),
    sub: (c.querySelector('.pw-card-sub')?.textContent || '').trim(),
    flag: (c.querySelector('.pw-flag')?.textContent || '').trim(),
    price: (c.querySelector('.pw-price')?.textContent || '').replace(/\s+/g, '').trim(),
    action: (c.querySelector('.pw-action')?.textContent || '').trim(),
    actionCls: c.querySelector('.pw-action')?.className || ''
  })))
}
export async function openPwCategory(page, key) {
  await page.locator(`.pw-cat[data-category="${key}"]`).first().click()
  await page.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll') || document.querySelector('.pw-grid')), null, { timeout: 6000, polling: 60 }).catch(() => {})
  await sleep(350)
}
export async function collapsePw(page) {
  await page.locator('.pw-collapse-all').first().click()
  await page.waitForFunction(() => Boolean(document.querySelector('.pw-overview')) && !document.querySelector('.pw-detail-scroll') && !document.querySelector('.pw-grid'), null, { timeout: 6000, polling: 60 }).catch(() => {})
  await sleep(300)
}
export async function scrollDetailBottom(page) {
  await page.evaluate(() => {
    const sc = document.querySelector('.pw-detail-scroll')
    if (sc) { sc.scrollTop = sc.scrollHeight; sc.dispatchEvent(new Event('scroll')); return }
    window.scrollTo(0, document.documentElement.scrollHeight); window.dispatchEvent(new Event('scroll'))
  })
  await sleep(450)
}
export async function pwSearch(page, q) {
  if (!(await page.locator('.pw-search-field input').count())) { await page.locator('.pw-search-toggle').first().click(); await page.locator('.pw-search-field input').waitFor({ timeout: 4000 }); await sleep(200) }
  const input = page.locator('.pw-search-field input').first()
  await input.fill(q); await sleep(450)
}
export async function waitLook(page, expected = {}, timeout = 12000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const ok = await page.evaluate((exp) => {
      const d = window.__xingya3d; if (!d || !d.instances) return false
      const scene = [...d.instances].find((x) => x && x.container && x.container.closest && x.container.closest('.companion-hero'))
      if (!scene || !scene.look) return false
      for (const [k, v] of Object.entries(exp)) if ((scene.look[k] || '') !== (v || '')) return false
      return !(scene.wearables && scene.wearables.loading && scene.wearables.loading.size > 0)
    }, expected)
    if (ok) return true; await sleep(100)
  }
  return false
}
export async function sceneSnapshot(page, selector = '.companion-hero') {
  return page.evaluate((sel) => {
    const d = window.__xingya3d; if (!d || !d.instances) return null
    const scene = [...d.instances].find((x) => x && x.container && x.container.closest && x.container.closest(sel))
    if (!scene) return null
    const children = {}
    if (scene.wearables && scene.wearables.root) {
      for (const child of scene.wearables.root.children) {
        const slot = child.userData && child.userData.slot; if (!slot) continue
        let meshes = 0; child.traverse((n) => { if (n.isMesh) meshes += 1 })
        children[slot] = { itemId: child.userData.itemId || '', meshes, visible: child.visible }
      }
    }
    return { look: scene.look ? { ...scene.look } : null, children,
      dbg: { created: d.created, disposed: d.disposed, active: d.active, meshes: d.meshes, hairColor: d.hairColor, hairHidden: d.hairHidden, hairVisible: d.hairVisible },
      canvases: document.querySelectorAll('canvas').length, heroCanvases: document.querySelectorAll('.companion-hero canvas').length }
  }, selector)
}
export async function shot(page, file, opts = {}) {
  const fullPath = path.isAbsolute(file) ? file : path.join(SHOTS, file)
  fs.mkdirSync(path.dirname(fullPath), { recursive: true })
  await page.screenshot({ path: fullPath, type: fullPath.endsWith('.png') ? 'png' : 'jpeg', ...(fullPath.endsWith('.png') ? {} : { quality: opts.quality || 72 }), fullPage: Boolean(opts.fullPage), timeout: opts.timeout || 60000 })
  return fullPath
}
export function saveRound(round, prefix) {
  round.finalize()
  const out = path.join(DATA, `${prefix}.json`); fs.writeFileSync(out, JSON.stringify(round, null, 2))
  const lines = [`[${prefix}] ${round.startedAt} → ${round.finishedAt}`, `counts=${JSON.stringify(round.counts)}`]
  for (const c of round.checks) { lines.push(`${c.passed ? 'PASS' : 'FAIL'} ${c.id} ${c.name} (assertions=${c.assertions.length})`); for (const f of c.failures) lines.push(`  FAIL: ${f}`) }
  if (round.consoleErrors.length) lines.push('consoleErrors:\n' + round.consoleErrors.map((e) => '  ' + e.text + ' @ ' + (e.location?.url || '')).join('\n'))
  if (round.failedResponses.length) lines.push('failedResponses:\n' + round.failedResponses.map((e) => `  ${e.status} ${e.url}`).join('\n'))
  if (round.pageErrors.length) lines.push('pageErrors:\n' + round.pageErrors.map((e) => '  ' + e.message).join('\n'))
  if (round.failedRequests.length) lines.push('failedRequests:\n' + round.failedRequests.map((e) => '  ' + e.error + ' ' + e.url).join('\n'))
  fs.writeFileSync(path.join(LOGS, `${prefix}.log`), lines.join('\n') + '\n')
  return { out }
}
