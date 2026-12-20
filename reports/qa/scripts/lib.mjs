/**
 * QA 共享工具：Playwright 启动、生产 H5 静态服检查、存档注入、3D/上下文探针与结果记录。
 * 仅测试用，不修改业务代码。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

export const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const QA_ROOT = path.resolve(__dirname, '..')
export const REPO_ROOT = path.resolve(QA_ROOT, '../..')
export const SITE = path.join(REPO_ROOT, 'dist/build/h5')
export const SHOTS = path.join(QA_ROOT, 'screenshots')
export const DATA = path.join(QA_ROOT, 'data')
export const LOGS = path.join(QA_ROOT, 'logs')
export const PORT = Number(process.env.QA_PORT || 8970)
export const BASE = `http://127.0.0.1:${PORT}`
export const CHROME = '/opt/google/chrome/chrome'
export const LAUNCH_ARGS = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--enable-unsafe-swiftshader',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-precise-memory-info'
]
for (const dir of [SHOTS, DATA, LOGS]) fs.mkdirSync(dir, { recursive: true })
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const INIT_INSTRUMENT = `(() => {
  window.__ctxStats = { created: 0, lost: 0 };
  const origGet = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
    const ctx = origGet.call(this, type, ...args);
    if (ctx && /webgl/i.test(String(type)) && !this.__qaCtxCounted) {
      this.__qaCtxCounted = true;
      window.__ctxStats.created += 1;
      try {
        const ext = ctx.getExtension('WEBGL_lose_context');
        if (ext && !ext.__qaWrapped) {
          ext.__qaWrapped = true;
          const origLose = ext.loseContext.bind(ext);
          ext.loseContext = function() { window.__ctxStats.lost += 1; return origLose(); };
        }
      } catch (e) {}
    }
    return ctx;
  };
})();`

export async function ensureServer() {
  try {
    const res = await fetch(`${BASE}/version.json`, { cache: 'no-store' })
    if (res.ok) return { started: false, version: await res.json() }
  } catch (e) { /* not up */ }
  const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
    cwd: REPO_ROOT,
    env: { ...process.env, PORT: String(PORT), SITE_ROOT: SITE },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  await new Promise((resolve, reject) => {
    let out = ''
    const timer = setTimeout(() => reject(new Error('serve-site start timeout: ' + out)), 12000)
    child.stdout.on('data', (chunk) => {
      out += chunk.toString()
      if (out.includes('[serve-site]')) { clearTimeout(timer); resolve() }
    })
    child.stderr.on('data', (chunk) => { out += chunk.toString() })
  })
  const version = await (await fetch(`${BASE}/version.json`)).json()
  return { started: true, child, version }
}

export async function launchBrowser() {
  return chromium.launch({ executablePath: CHROME, headless: true, args: LAUNCH_ARGS })
}

export function createRound(name) {
  const round = {
    name,
    startedAt: new Date().toISOString(),
    environment: {},
    checks: [],
    counts: { tests: 0, assertions: 0, failedTests: 0, failedAssertions: 0, consoleErrors: 0, failedResponses: 0, pageErrors: 0, failedRequests: 0 },
    consoleErrors: [],
    failedResponses: [],
    pageErrors: [],
    failedRequests: [],
    notes: [],
    artifacts: []
  }
  round.check = (id, nameText, fn) => {
    const item = { id, name: nameText, assertions: [], failures: [], passed: true }
    const assert = (cond, msg, detail) => {
      const ok = Boolean(cond)
      round.counts.assertions += 1
      if (!ok) { round.counts.failedAssertions += 1; item.failures.push(detail ? `${msg} :: ${JSON.stringify(detail)}` : msg); item.passed = false }
      item.assertions.push({ ok, msg, ...(detail !== undefined ? { detail } : {}) })
      return ok
    }
    item.assert = assert
    round.checks.push(item)
    round.counts.tests += 1
    try {
      const out = fn(assert, item)
      if (out && typeof out.then === 'function') {
        return out.then((v) => { if (!item.passed) round.counts.failedTests += 1; return v }).catch((e) => {
          item.passed = false; round.counts.failedTests += 1
          item.failures.push('THROW: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e)))
          round.counts.assertions += 1; round.counts.failedAssertions += 1
          return null
        })
      }
      if (!item.passed) round.counts.failedTests += 1
      return out
    } catch (e) {
      item.passed = false; round.counts.failedTests += 1
      item.failures.push('THROW: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e)))
      round.counts.assertions += 1; round.counts.failedAssertions += 1
    }
  }
  round.attachListeners = (page, bucket) => {
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return
      const text = msg.text()
      const entry = { at: new Date().toISOString(), text, location: msg.location() }
      bucket.consoleErrors.push(entry)
    })
    page.on('pageerror', (err) => {
      bucket.pageErrors.push({ at: new Date().toISOString(), message: err.message, stack: (err.stack || '').split('\n').slice(0, 4).join(' | ') })
    })
    page.on('requestfailed', (req) => {
      bucket.failedRequests.push({ at: new Date().toISOString(), url: req.url(), method: req.method(), resourceType: req.resourceType(), error: req.failure() ? req.failure().errorText : '' })
    })
    page.on('response', (res) => {
      if (res.status() >= 400) bucket.failedResponses.push({ at: new Date().toISOString(), url: res.url(), status: res.status(), resourceType: res.request().resourceType() })
    })
  }
  round.finalize = () => {
    round.finishedAt = new Date().toISOString()
    round.counts.consoleErrors = round.consoleErrors.length
    round.counts.failedResponses = round.failedResponses.length
    round.counts.pageErrors = round.pageErrors.length
    round.counts.failedRequests = round.failedRequests.length
    round.passed = round.counts.failedAssertions === 0
    return round
  }
  return round
}

export async function newContext(browser, { width = 430, height = 932, dpr = 2 } = {}, extra = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    ...extra
  })
  return context
}

/** 在页面脚本执行前安装 WebGL 上下文计数/丢失探针。必须在 goto 之前调用 */
export async function instrumentContexts(page) {
  await page.addInitScript(INIT_INSTRUMENT)
}

/** 首次加载前写入 beta.10 形态旧存档（localStorage 旧后端，首次启动会自动导入 IndexedDB） */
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
      // 数据代际标记：缺失时 ensureDataEpoch 会静默清空四层旧档
      localStorage.setItem('ste_data_epoch', '2')
      Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, v))
      localStorage.setItem('__qa_legacy_seeded', '1')
    } catch (e) { /* ignore */ }
  }, payload)
}

export async function gotoHash(page, hash, waitUntil = 'load') {
  await page.goto(`${BASE}/${hash}`, { waitUntil, timeout: 60000 })
}

export async function pinia(page) {
  return page.evaluate(() => {
    const app = document.querySelector('#app')
    const pinia = app && app.__vue_app__ && app.__vue_app__.config.globalProperties.$pinia
    return Boolean(pinia)
  })
}

/** 通过 Pinia 修改用户/游戏状态并落盘（等价于真实操作后的持久化结果） */
export async function seedState(page, patch = {}) {
  await page.evaluate((p) => {
    const app = document.querySelector('#app')
    const pinia = app.__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    const store = pinia._s.get('game')
    if (p.coins !== undefined) user.coins = p.coins
    if (p.owned) {
      user.companionOutfits = {
        ...(user.companionOutfits || {}),
        owned: Array.from(new Set([...(user.companionOutfits?.owned || []), ...p.owned]))
      }
    }
    if (p.replaceOwned) {
      user.companionOutfits = { ...(user.companionOutfits || {}), owned: Array.from(new Set(p.replaceOwned)) }
    }
    if (p.layers) {
      user.companionOutfits = {
        ...(user.companionOutfits || {}),
        layers: { ...(user.companionOutfits?.layers || {}), ...p.layers }
      }
    }
    if (p.collection) {
      user.companionCollection = { ...(user.companionCollection || {}), ...p.collection }
    }
    if (p.achievements) {
      store.achievements = Array.from(new Set([...(store.achievements || []), ...p.achievements]))
      if (typeof store.saveToStorage === 'function') store.saveToStorage()
    }
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
  }, patch)
  await sleep(250)
}

export async function readState(page) {
  return page.evaluate(() => {
    const app = document.querySelector('#app')
    const pinia = app.__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    const store = pinia._s.get('game')
    const dbg = window.__xingya3d
    return {
      coins: user.coins,
      exp: user.exp,
      level: user.level,
      totalAnswered: user.totalAnswered,
      totalCorrect: user.totalCorrect,
      owned: [...(user.companionOutfits?.owned || [])],
      layers: { ...(user.companionOutfits?.layers || {}) },
      wearingCharacter: user.companionOutfits?.wearingCharacter || '',
      collectionOwned: [...(user.companionCollection?.owned || [])],
      fragments: user.companionCollection?.fragments || 0,
      achievements: [...(store.achievements || [])],
      unlockedLevels: [...(store.unlockedLevels || [])],
      levelProgressKeys: Object.keys(store.levelProgress || {}),
      canvases: document.querySelectorAll('canvas').length,
      ctx: window.__ctxStats ? { ...window.__ctxStats } : null,
      xingya: dbg ? {
        created: dbg.created, disposed: dbg.disposed, active: dbg.active, meshes: dbg.meshes,
        look: dbg.look ? { ...dbg.look } : null,
        hairColor: dbg.hairColor, hairHidden: dbg.hairHidden, hairVisible: dbg.hairVisible,
        sproutVisible: dbg.sproutVisible
      } : null,
      hash: location.hash
    }
  })
}

export async function waitFor(page, fn, { timeout = 15000, interval = 100 } = {}) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try {
      if (await fn()) return true
    } catch (e) { /* retry */ }
    await sleep(interval)
  }
  return false
}

export async function waitHome(page, timeout = 20000) {
  return waitFor(page, async () => await page.locator('.home .continue-cta, .home .top-section, .home').first().isVisible().catch(() => false), { timeout })
}

export async function waitCompanion(page, timeout = 25000) {
  return waitFor(page, async () => {
    const ok = await page.locator('.companion-page .partner-slot').first().isVisible().catch(() => false)
    if (!ok) return false
    return await page.evaluate(() => {
      const d = window.__xingya3d
      if (!d) return false
      return d.active >= 1 && [...d.instances].some((s) => s && s.container && s.container.closest && s.container.closest('.companion-hero') && s.ready !== false)
    }).catch(() => false)
  }, { timeout, interval: 200 })
}

export async function waitLook(page, expected = {}, timeout = 12000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const ok = await page.evaluate((exp) => {
      const d = window.__xingya3d
      if (!d || !d.instances) return false
      const scene = [...d.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
      if (!scene || !scene.look) return false
      for (const [k, v] of Object.entries(exp)) {
        if ((scene.look[k] || '') !== (v || '')) return false
      }
      return !(scene.wearables && scene.wearables.loading && scene.wearables.loading.size > 0)
    }, expected)
    if (ok) return true
    await sleep(100)
  }
  return false
}

export async function sceneSnapshot(page, selector = '.companion-hero') {
  return page.evaluate((sel) => {
    const d = window.__xingya3d
    if (!d || !d.instances) return null
    const scene = [...d.instances].find((item) => item && item.container && item.container.closest && item.container.closest(sel))
    if (!scene) return null
    const slots = ['headwear', 'hairClip', 'glasses', 'mask', 'ear', 'iris', 'top', 'bottom', 'shoes', 'back', 'tool', 'badge', 'bg']
    const children = {}
    if (scene.wearables && scene.wearables.root) {
      for (const child of scene.wearables.root.children) {
        const slot = child.userData && child.userData.slot
        if (!slot) continue
        let meshes = 0
        child.traverse((node) => { if (node.isMesh) meshes += 1 })
        children[slot] = { itemId: child.userData.itemId || '', meshes, visible: child.visible }
      }
    }
    return {
      look: scene.look ? { ...scene.look } : null,
      children,
      dbg: {
        created: d.created, disposed: d.disposed, active: d.active, meshes: d.meshes,
        hairColor: d.hairColor, hairHidden: d.hairHidden, hairVisible: d.hairVisible
      },
      canvases: document.querySelectorAll('canvas').length,
      heroCanvases: document.querySelectorAll('.companion-hero canvas').length
    }
  }, selector)
}

export async function shot(page, file, opts = {}) {
  const fullPath = path.isAbsolute(file) ? file : path.join(SHOTS, file)
  fs.mkdirSync(path.dirname(fullPath), { recursive: true })
  await page.screenshot({ path: fullPath, type: fullPath.endsWith('.png') ? 'png' : 'jpeg', ...(fullPath.endsWith('.png') ? {} : { quality: opts.quality || 72 }), fullPage: Boolean(opts.fullPage) })
  return fullPath
}

export async function shotLocator(page, selector, file, opts = {}) {
  const fullPath = path.isAbsolute(file) ? file : path.join(SHOTS, file)
  fs.mkdirSync(path.dirname(fullPath), { recursive: true })
  const loc = page.locator(selector).first()
  await loc.screenshot({ path: fullPath, type: fullPath.endsWith('.png') ? 'png' : 'jpeg', quality: opts.quality || 72 })
  return fullPath
}

export function saveRound(round, prefix) {
  round.finalize()
  const out = path.join(DATA, `${prefix}.json`)
  fs.writeFileSync(out, JSON.stringify(round, null, 2))
  const log = path.join(LOGS, `${prefix}.log`)
  const lines = []
  lines.push(`[${prefix}] started ${round.startedAt} finished ${round.finishedAt}`)
  lines.push(`counts=${JSON.stringify(round.counts)}`)
  for (const c of round.checks) {
    lines.push(`${c.passed ? 'PASS' : 'FAIL'} ${c.id} ${c.name} (assertions=${c.assertions.length})`)
    for (const f of c.failures) lines.push(`  FAIL: ${f}`)
  }
  if (round.consoleErrors.length) lines.push('consoleErrors:\n' + round.consoleErrors.map((e) => '  ' + e.text + ' @ ' + (e.location?.url || '')).join('\n'))
  if (round.failedResponses.length) lines.push('failedResponses:\n' + round.failedResponses.map((e) => `  ${e.status} ${e.url}`).join('\n'))
  if (round.pageErrors.length) lines.push('pageErrors:\n' + round.pageErrors.map((e) => '  ' + e.message).join('\n'))
  if (round.failedRequests.length) lines.push('failedRequests:\n' + round.failedRequests.map((e) => '  ' + e.error + ' ' + e.url).join('\n'))
  if (round.notes.length) lines.push('notes:\n' + round.notes.map((n) => '  ' + n).join('\n'))
  fs.writeFileSync(log, lines.join('\n') + '\n')
  return { out, log }
}
