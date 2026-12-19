/**
 * beta.9 重启后换装回归验证（生产 H5 构建）。
 *
 * 流程：冷启动首页（带已保存 look）→ 进入伙伴页 → 首次换装（正常路径）
 *      → 返回首页 → 二次进入伙伴页（场景池命中，复现/验证 bug 点）
 *      → 重启后换装并校验 立绘 / 试穿页 / 答题页头像 即时变化
 *
 * 参数：
 *   --site <dir>         H5 构建根目录（默认 dist/build/h5）
 *   --tag <name>         结果与截图前缀（before / after）
 *   --port <n>           静态服务端口（默认 8925）
 *   --viewport <WxH>     视口（默认 430x932）
 *   --mode diagnose|full diagnose 只跑冷启动/二次进入诊断与对比截图；full 追加 8 头饰/8 裤鞋/8 发色/20 配饰矩阵
 *   --max-per-group <n>  矩阵每组最多测几件（默认 0 = 全部）
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'
import { HEADWEAR_BATCH1_ITEMS } from '../../../src/v3/headwear-batch1.js'
import { ACCESSORY_ITEMS } from '../../../src/v3/accessory-catalog.js'
import { BOTTOMS_SHOES_ITEMS } from '../../../src/v3/bottoms-shoes-catalog.js'
import { HAIR_COLORS } from '../../../src/utils/partnerCatalog.js'
import { lookSignature } from '../../../src/v3/look-snapshot.js'
import { layersToLook } from '../../../src/v3/look-adapter.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const args = Object.fromEntries(process.argv.slice(2).reduce((rows, item, i, all) => {
  if (item.startsWith('--')) rows.push([item.slice(2), all[i + 1]])
  return rows
}, []))
const SITE = path.resolve(args.site || path.join(ROOT, 'dist/build/h5'))
const TAG = args.tag || 'after'
const PORT = Number(args.port || 8925)
const BASE = `http://127.0.0.1:${PORT}`
const [VW, VH] = (args.viewport || '430x932').split('x').map(Number)
const VP = `${VW}x${VH}`
const MODE = args.mode || 'diagnose'
const MAX_PER_GROUP = Number(args['max-per-group'] || 0)
const SHOTS = path.join(__dirname, 'restart-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const ROW_OF_SLOT = { headwear: '头饰', hairColor: '发色', glasses: '眼镜', mask: '面具', iris: '虹膜', bottom: '下衣', shoes: '鞋', badge: '徽章', tool: '手持' }
const HEADWEAR = HEADWEAR_BATCH1_ITEMS.map((item) => ({ id: item.id, name: item.name, slot: 'headwear', group: '头饰' }))
const BOTTOMS = BOTTOMS_SHOES_ITEMS.map((item) => ({ id: item.id, name: item.name, slot: item.slot, group: '裤鞋' }))
const HAIRS = HAIR_COLORS.map((row) => ({ id: row[0], name: row[1], slot: 'hairColor', group: '发色' }))
const ACCESSORIES = ACCESSORY_ITEMS.map((item) => ({ id: item.id, name: item.name, slot: item.slot, group: '配饰' }))
const ALL_OWNED = Array.from(new Set([
  'history-robe',
  ...HEADWEAR.map((x) => x.id),
  ...BOTTOMS.map((x) => x.id),
  ...HAIRS.map((x) => x.id),
  ...ACCESSORIES.map((x) => x.id)
]))
const BASE_LAYERS = { top: 'history-robe', headwear: 'hat-paper-boat', bottom: 'bot-pants', shoes: 'shoe-sneaker', hairColor: 'hc-ink' }
const ACHIEVEMENTS = ['review_50', 'sprint_12', 'level_50', 'answer_4500', 'cards_296', 'atlas_247', 'accuracy_95', 'streak_300', 'study_365', 'star_888', 'companion_exp4000', 'challenge_star_150', 'subject_balance_1000', 'subject_history', 'subject_geography', 'subject_morality', 'subject_biology', 'subject_chemistry']

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT), SITE_ROOT: SITE },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => reject(new Error('serve timeout ' + out)), 10000)
    child.stdout.on('data', (c) => {
      out += c.toString()
      if (out.includes('[serve-site]')) { clearTimeout(timer); resolve(child) }
    })
    child.stderr.on('data', (c) => { out += c.toString() })
  })
}

const INIT_SCRIPT = `
(() => {
  window.__diag = { storageReads: [], sceneCreates: [] }
  window.__diagSeq = 0
  const origGet = Storage.prototype.getItem
  Storage.prototype.getItem = function (key) {
    if (typeof key === 'string' && /user|profile|companion|snapshot/.test(key) && window.__diag.storageReads.length < 20) {
      window.__diag.storageReads.push({ key, at: Math.round(performance.now() * 10) / 10 })
    }
    return origGet.apply(this, arguments)
  }
  let lastCreated = 0
  setInterval(() => {
    const dbg = window.__xingya3d
    if (dbg && dbg.created > lastCreated) {
      lastCreated = dbg.created
      window.__diag.sceneCreates.push({ created: dbg.created, at: Math.round(performance.now() * 10) / 10 })
    }
  }, 8)
})()
`

const PAGE_HELPERS = `
(() => {
  const hash = (s) => {
    let h = 5381
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
    return h.toString(16) + ':' + s.length
  }
  const thumb = (rootSel) => {
    const root = document.querySelector(rootSel)
    if (!root) return { present: false }
    const el = root.querySelector('.xt-img')
    if (!el) return { present: true, src: false, hash: 'none' }
    const div = el.querySelector('div')
    const img = el.querySelector('img')
    const bg = (div && div.style && div.style.backgroundImage) || ''
    const src = (img && img.src) || ''
    const joined = bg + '|' + src
    const hasData = joined.includes('data:image') && !joined.startsWith('|')
    return { present: true, src: hasData, len: joined.length, hash: hasData ? hash(joined) : 'none' }
  }
  const snap = () => {
    try {
      const raw = localStorage.getItem('ste_look_snapshot_v1')
      if (!raw) return null
      const parsed = JSON.parse(raw)
      const obj = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed
      return { sig: obj.sig || '', face: Boolean(obj.face), bust: Boolean(obj.bust), full: Boolean(obj.full), quiz: Boolean(obj.quiz), len: raw.length }
    } catch (e) { return null }
  }
  const ensureId = (s) => {
    if (!s) return 0
    if (!s.__diagId) s.__diagId = (window.__diagSeq = (window.__diagSeq || 0) + 1)
    const canvas = s.renderer && s.renderer.domElement
    if (canvas && canvas.dataset.diagId !== String(s.__diagId)) canvas.dataset.diagId = String(s.__diagId)
    return s.__diagId
  }
  window.__diagEnsureId = ensureId
  const scenes = () => {
    const dbg = window.__xingya3d
    const arr = dbg && dbg.instances ? [...dbg.instances] : []
    return arr.map((s, i) => {
      const id = ensureId(s)
      if (s.renderer && s.renderer.domElement) s.renderer.domElement.dataset.diagIdx = String(i)
      return {
        idx: i,
        id,
        isSnapshot: Boolean(s.renderOnDemand),
        disposed: Boolean(s.disposed),
        attached: Boolean(s.container),
        inHero: Boolean(s.container && s.container.closest && s.container.closest('.companion-hero')),
        inPreview: Boolean(s.container && s.container.closest && s.container.closest('.partner-preview-panel')),
        look: s.look ? { ...s.look } : null,
        kids: s.wearables ? [...s.wearables.root.children].map((c) => ({ id: c.userData.itemId, visible: c.visible })) : null,
        canvasInDom: Boolean(s.renderer && s.renderer.domElement && document.body.contains(s.renderer.domElement))
      }
    })
  }
  const stageInfo = (stageSel) => {
    const stage = document.querySelector(stageSel)
    if (!stage) return { present: false }
    const canvases = [...stage.querySelectorAll('canvas')].map((c) => {
      const r = c.getBoundingClientRect()
      return { diagId: c.dataset.diagId ?? null, diagIdx: c.dataset.diagIdx ?? null, w: c.width, h: c.height, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } }
    })
    const sr = stage.getBoundingClientRect()
    return { present: true, canvases, stageRect: { x: Math.round(sr.x), y: Math.round(sr.y), w: Math.round(sr.width), h: Math.round(sr.height) } }
  }
  window.__readState = () => {
    const pinia = document.querySelector('#app') && document.querySelector('#app').__vue_app__ && document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const user = pinia && pinia._s.get('user')
    const dbg = window.__xingya3d
    const trace = window.__trace || []
    return {
      route: location.hash,
      diag: window.__diag,
      store: user ? {
        layers: { ...(user.companionOutfits && user.companionOutfits.layers || {}) },
        wearing: user.companionOutfits && user.companionOutfits.wearing,
        wearingCharacter: user.companionOutfits && user.companionOutfits.wearingCharacter,
        ownedCount: (user.companionOutfits && user.companionOutfits.owned || []).length,
        mood: user.companionMood && typeof user.companionMood === 'object' && 'value' in user.companionMood ? user.companionMood.value : user.companionMood,
        coins: user.coins
      } : null,
      scenes: scenes(),
      heroStage: stageInfo('.companion-hero .xa-stage'),
      previewStage: stageInfo('.partner-preview-panel .xa-stage'),
      debug: dbg ? { created: dbg.created, disposed: dbg.disposed, active: dbg.active, look: dbg.look ? { ...dbg.look } : null, hairColor: dbg.hairColor, hairHidden: dbg.hairHidden } : null,
      thumbs: { mini: thumb('.partner-mini'), sticky: thumb('.partner-sticky'), head: thumb('.companion-head-avatar') },
      snap: snap(),
      trace: trace.slice(-12),
      traceLen: trace.length,
      previewOpen: Boolean(document.querySelector('.partner-preview-panel')),
      trybar: (document.querySelector('.partner-trybar-title')?.textContent || '').trim(),
      active: [...document.querySelectorAll('.partner-chip.active')].map((c) => (c.querySelector('.partner-chip-name')?.textContent || '').trim()),
      trying: [...document.querySelectorAll('.partner-chip.trying')].map((c) => (c.querySelector('.partner-chip-name')?.textContent || '').trim())
    }
  }
  window.__instrument = () => {
    const dbg = window.__xingya3d
    const arr = dbg && dbg.instances ? [...dbg.instances] : []
    window.__trace = []
    arr.forEach((s, i) => {
      if (!s || s.__diagWrapped) return
      s.__diagWrapped = true
      const sceneId = ensureId(s)
      if (typeof s.setLook === 'function') {
        const orig = s.setLook.bind(s)
        s.setLook = function (look) {
          window.__trace.push({ at: Math.round(performance.now()), fn: 'scene.setLook', sceneId, sceneIdx: i, isSnapshot: Boolean(s.renderOnDemand), look: { ...look } })
          return orig(look)
        }
      }
      if (s.wearables && typeof s.wearables.applyLook === 'function') {
        const origApply = s.wearables.applyLook.bind(s.wearables)
        s.wearables.applyLook = function (look) {
          window.__trace.push({ at: Math.round(performance.now()), fn: 'wearables.applyLook', sceneId, sceneIdx: i, isSnapshot: Boolean(s.renderOnDemand), look: { ...look } })
          return origApply(look)
        }
      }
    })
    return arr.length
  }
})();
`

async function getState(page) {
  return page.evaluate(() => window.__readState())
}

function thumbOk(t) { return Boolean(t && t.present && t.src && t.hash && t.hash !== 'none') }

async function waitHeroReady(page, timeout = 25000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const ok = await page.evaluate(() => {
      const dbg = window.__xingya3d
      if (!dbg || !dbg.instances) return false
      const hero = [...dbg.instances].find((s) => s && s.container && s.container.closest && s.container.closest('.companion-hero'))
      return Boolean(hero && hero.avatar && hero.look && hero.renderer && hero.container.querySelector('canvas'))
    })
    if (ok) return true
    await sleep(100)
  }
  return false
}

async function waitHome(page, timeout = 15000) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__ && document.querySelector('.companion-entry')), null, { timeout })
  await page.waitForFunction(() => !document.querySelector('.companion-page') || document.querySelector('.companion-page').getBoundingClientRect().width === 0, null, { timeout: 8000 }).catch(() => {})
}

async function enterCompanion(page) {
  await page.locator('.companion-entry').scrollIntoViewIfNeeded()
  await page.locator('.companion-entry').click()
  await page.waitForFunction(() => {
    const el = document.querySelector('.companion-page')
    return Boolean(el && el.getBoundingClientRect().width > 0 && document.querySelector('.companion-hero'))
  }, null, { timeout: 15000 })
  const heroOk = await waitHeroReady(page)
  await sleep(700)
  return heroOk
}

// SwiftShader 下英雄场景持续 rAF 会让 WebGL 命令队列积压，拖慢后续 evaluate/snapshot 读回；
// 测试只校验场景状态与 renderSnapshotFrame 输出，暂停连续动画不影响换装链路。
async function pauseHeroAnimation(page) {
  await page.evaluate(() => {
    const dbg = window.__xingya3d
    if (!dbg || !dbg.instances) return 0
    let paused = 0
    for (const s of dbg.instances) {
      if (s && !s.renderOnDemand && s.frame) {
        cancelAnimationFrame(s.frame)
        s.frame = 0
        paused += 1
      }
    }
    return paused
  }).catch(() => 0)
}

async function clickChip(page, rowName, chipName) {
  const res = await page.evaluate(([slot, chipName]) => {
    const rows = [...document.querySelectorAll('.partner-slot')]
    const row = rows.find((r) => (r.querySelector('.partner-slot-name')?.textContent || '').trim() === slot)
    if (!row) return { ok: false, reason: 'no row', rows: rows.map((r) => (r.querySelector('.partner-slot-name')?.textContent || '').trim()) }
    const chip = [...row.querySelectorAll('.partner-chip')].find((c) => (c.querySelector('.partner-chip-name')?.textContent || '').trim() === chipName)
    if (!chip) return { ok: false, reason: 'no chip', chips: [...row.querySelectorAll('.partner-chip')].map((c) => (c.querySelector('.partner-chip-name')?.textContent || '').trim()) }
    chip.scrollIntoView({ block: 'center', inline: 'center' })
    chip.click()
    return { ok: true }
  }, [rowName, chipName])
  if (!res.ok) return res
  await sleep(120)
  // 等配饰 GLB 挂载完成：按真实耗时限制，避免单次 evaluate 变慢时迭代数失控
  const waitStart = Date.now()
  while (Date.now() - waitStart < 6000) {
    const busy = await page.evaluate(() => {
      const dbg = window.__xingya3d
      const hero = dbg && dbg.instances && [...dbg.instances].find((s) => s && s.container && s.container.closest && s.container.closest('.companion-hero'))
      return Boolean(hero && hero.wearables && hero.wearables.loading.size > 0)
    })
    if (!busy) break
    await sleep(80)
  }
  await sleep(220)
  return res
}

// 通过场景 renderSnapshotFrame() 直接取 WebGL 帧，避开修复路径下截图/点击等待动画稳定的超时
async function captureStageDataUrl(page, stage) {
  return page.evaluate((kind) => {
    const dbg = window.__xingya3d
    if (!dbg || !dbg.instances) return ''
    const sel = kind === 'preview' ? '.partner-preview-panel' : '.companion-hero'
    const scene = [...dbg.instances].find((s) => s && s.container && s.container.closest && s.container.closest(sel))
    if (!scene) return ''
    if (scene.avatar) {
      scene.avatar.position.y = 0
      scene.avatar.rotation.z = 0
    }
    if (scene.accessories) scene.accessories.root.rotation.z = 0
    const canvas = typeof scene.renderSnapshotFrame === 'function' ? scene.renderSnapshotFrame() : null
    return canvas ? canvas.toDataURL('image/png') : ''
  }, stage)
}

async function saveStageShot(page, stage, file) {
  const dataUrl = await captureStageDataUrl(page, stage)
  if (!dataUrl || !dataUrl.startsWith('data:image')) {
    process.stdout.write(`[restart] stage shot failed ${path.basename(file)}\n`)
    return false
  }
  fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'))
  return true
}

async function openPreview(page) {
  await page.evaluate(() => { const el = document.querySelector('.partner-sticky-btn'); if (el) el.click() })
  await page.waitForFunction(() => Boolean(document.querySelector('.partner-preview-panel')), null, { timeout: 5000, polling: 100 })
  await sleep(420)
}
async function closePreview(page) {
  await page.evaluate(() => { const el = document.querySelector('.partner-preview-close'); if (el) el.click() })
  await page.waitForFunction(() => !document.querySelector('.partner-preview-panel'), null, { timeout: 5000, polling: 100 })
  await sleep(320)
}

function stageVisible(page, stageSel) {
  return page.evaluate((stageSel) => {
    const stage = document.querySelector(stageSel)
    if (!stage) return null
    const dbg = window.__xingya3d
    const arr = dbg ? [...dbg.instances] : []
    const ensure = (s) => {
      if (!s) return 0
      if (!s.__diagId) s.__diagId = (window.__diagSeq = (window.__diagSeq || 0) + 1)
      const canvas = s.renderer && s.renderer.domElement
      if (canvas && canvas.dataset.diagId !== String(s.__diagId)) canvas.dataset.diagId = String(s.__diagId)
      return s.__diagId
    }
    arr.forEach(ensure)
    const canvases = [...stage.querySelectorAll('canvas')]
    const first = canvases[0]
    const r = first ? first.getBoundingClientRect() : null
    const sr = stage.getBoundingClientRect()
    const idx = first ? first.dataset.diagIdx : null
    const id = first ? (first.dataset.diagId ?? null) : null
    const scene = id != null ? arr.find((s) => s && String(ensure(s)) === String(id)) : null
    return {
      canvases: canvases.length,
      canvasIds: canvases.map((c) => c.dataset.diagId ?? null),
      firstId: id,
      firstIdx: idx,
      firstRect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
      stageRect: sr ? { x: Math.round(sr.x), y: Math.round(sr.y), w: Math.round(sr.width), h: Math.round(sr.height) } : null,
      firstInStage: Boolean(r && sr && r.width > 0 && r.height > 0 && r.y < sr.bottom && r.bottom > sr.y),
      firstLook: scene && scene.look ? { ...scene.look } : null,
      firstKids: scene && scene.wearables ? [...scene.wearables.root.children].map((c) => ({ id: c.userData.itemId, visible: c.visible })) : null
    }
  }, stageSel)
}
const heroVisible = (page) => stageVisible(page, '.companion-hero .xa-stage')
const previewVisible = (page) => stageVisible(page, '.partner-preview-panel .xa-stage')

async function waitLookUpdated(page, slot, id, beforeTime, timeout = 6000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const info = await heroVisible(page)
    const look = info && info.firstLook
    const ok = info && info.canvases === 1 && look && (look[slot] === id || (slot === 'hairColor' && look.hairColor === id))
    if (ok) return { ok: true, info, ms: Date.now() - start }
    await sleep(100)
  }
  return { ok: false, info: await heroVisible(page), ms: Date.now() - start }
}

async function waitThumbsAndSig(page, before, timeout = 15000) {
  // 快照缓存按 look 签名建键：新 look 应写入与 lookSignature(新 look) 一致的 sig，
  // 不能停留在旧 look 的 sig。不能只比较 before.snap.sig !== after.snap.sig：
  // 同一个新 look 可能在进入前就有正确的持久化缓存（命中正确键而不是旧值）。
  const sigFor = (st) => {
    if (!st || !st.store || !st.store.layers) return ''
    const mood = st.store.mood == null ? 60 : st.store.mood
    return lookSignature(layersToLook(st.store.layers, mood, 'history'))
  }
  const evaluate = (state) => {
    const expectedSig = sigFor(state)
    const miniThumbChanged = Boolean(state && thumbOk(state.thumbs.mini) && state.thumbs.mini.hash !== before.thumbs.mini.hash)
    const stickyThumbChanged = Boolean(state && thumbOk(state.thumbs.sticky) && state.thumbs.sticky.hash !== before.thumbs.sticky.hash)
    // 新 look 若已在内存快照缓存中（例如切回之前看过的基准 look），缩略图立即换图
    // 但不会再次 writeStored，本地存储 sig 仍是上一次写入的 look；此时以缩略图确实换新为准。
    // 反之，衣服/手持等在当前取景里可能完全不可见（像素相同、hash 不变），
    // 此时本地 sig 已写入新 look 签名即证明走了新缓存键而非旧值。
    const sigMatched = Boolean(state && state.snap && state.snap.sig && expectedSig && state.snap.sig === expectedSig)
    const miniOk = Boolean(state && thumbOk(state.thumbs.mini) && (miniThumbChanged || sigMatched))
    const stickyOk = Boolean(state && thumbOk(state.thumbs.sticky) && (stickyThumbChanged || sigMatched))
    return { expectedSig, miniThumbChanged, stickyThumbChanged, sigMatched, miniOk, stickyOk, sigOk: sigMatched || (miniThumbChanged && stickyThumbChanged) }
  }
  const start = Date.now()
  let state = null
  while (Date.now() - start < timeout) {
    state = await getState(page)
    const info = evaluate(state)
    if (info.miniOk && info.stickyOk && info.sigOk) return { ok: true, state, ms: Date.now() - start, ...info }
    await sleep(100)
  }
  return { ok: false, state, ms: Date.now() - start, ...evaluate(state) }
}

async function seedAndReloadHome(page) {
  await page.goto(`${BASE}/`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__ && document.querySelector('.companion-entry')), null, { timeout: 30000 })
  await page.evaluate(([owned, layers, achievements]) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    const game = pinia._s.get('game')
    user.coins = 5000
    user.companionOutfits = { ...(user.companionOutfits || {}), owned: Array.from(new Set(owned)), layers: { ...layers } }
    if (game) game.achievements = achievements
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
    if (game && typeof game.saveToStorage === 'function') game.saveToStorage()
  }, [ALL_OWNED, BASE_LAYERS, ACHIEVEMENTS])
  await sleep(400)
  await page.reload({ waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__ && document.querySelector('.companion-entry')), null, { timeout: 30000 })
  await sleep(500)
}

async function runDiagnose(browser, result) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_SCRIPT)
  const page = await ctx.newPage()
  page.on('pageerror', (err) => result.consoleErrors.push(String(err).slice(0, 200)))
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text().slice(0, 200)) })
  await seedAndReloadHome(page)
  await page.addScriptTag({ content: PAGE_HELPERS }).catch(() => {})
  // addScriptTag 在页面 CSP 下可能失败，改为每个 evaluate 前注入
  const ensureHelpers = async () => {
    const has = await page.evaluate(() => typeof window.__readState === 'function')
    if (!has) await page.evaluate(PAGE_HELPERS)
  }
  await ensureHelpers()

  // ---------- 冷启动（首次进入伙伴页） ----------
  await enterCompanion(page)
  await page.waitForFunction(() => {
    const img = document.querySelector('.partner-mini .xt-img img')
    return Boolean(img && img.src && img.src.startsWith('data:image'))
  }, null, { timeout: 20000 }).catch(() => {})
  await ensureHelpers()
  await pauseHeroAnimation(page)
  await page.evaluate(() => window.__instrument())
  await sleep(300)
  const coldBefore = await getState(page)
  await saveStageShot(page, 'hero', path.join(SHOTS, `${TAG}-${VP}-cold-hero-before.png`))
  const coldClick = await clickChip(page, '发色', '蜜金')
  const coldLook = await waitLookUpdated(page, 'hairColor', 'hc-honey', Date.now(), 6000)
  const coldSnapWait = await waitThumbsAndSig(page, coldBefore, 15000)
  const coldAfter = coldSnapWait.state || await getState(page)
  await saveStageShot(page, 'hero', path.join(SHOTS, `${TAG}-${VP}-cold-hero-after-honey.png`))
  await openPreview(page)
  await saveStageShot(page, 'preview', path.join(SHOTS, `${TAG}-${VP}-cold-preview-after-honey.png`))
  await closePreview(page)
  const cold = {
    storeReads: coldBefore.diag.storageReads,
    sceneCreates: coldBefore.diag.sceneCreates,
    storeBefore: coldBefore.store,
    storeAfter: coldAfter.store,
    sceneCountBefore: coldBefore.scenes.length,
    scenesBefore: coldBefore.scenes,
    heroStageBefore: coldBefore.heroStage,
    heroVisibleAfter: coldLook.info,
    lookUpdated: coldLook.ok,
    lookMs: coldLook.ms,
    trace: coldAfter.trace,
    snapshotBefore: coldBefore.snap,
    snapshotAfter: coldAfter.snap,
    thumbMiniBefore: coldBefore.thumbs.mini,
    thumbMiniAfter: coldAfter.thumbs.mini,
    thumbStickyBefore: coldBefore.thumbs.sticky,
    thumbStickyAfter: coldAfter.thumbs.sticky,
    thumbChanged: coldSnapWait,
    clickResult: coldClick,
    failures: []
  }
  if (!cold.lookUpdated) cold.failures.push('冷启动首次换装立绘未更新')
  if (!coldSnapWait.miniOk) cold.failures.push('冷启动答题页预览快照未更新')
  if (!coldSnapWait.stickyOk) cold.failures.push('冷启动试穿预览快照未更新')
  if (!coldSnapWait.sigOk) cold.failures.push('冷启动快照签名未更新')
  if (coldBefore.heroStage.canvases.length !== 1) cold.failures.push(`冷启动立绘舞台画布数异常 canvases=${coldBefore.heroStage.canvases.length}`)
  result.cold = cold

  // 恢复基准发色 hc-ink，再退出页面回到首页
  await clickChip(page, '发色', '墨黑')
  await sleep(900)
  await page.goBack()
  await waitHome(page)
  await sleep(400)

  // ---------- 二次进入伙伴页（退出页面后重进，场景池命中） ----------
  await enterCompanion(page)
  await page.waitForFunction(() => {
    const img = document.querySelector('.partner-mini .xt-img img')
    return Boolean(img && img.src && img.src.startsWith('data:image'))
  }, null, { timeout: 20000 }).catch(() => {})
  await ensureHelpers()
  await pauseHeroAnimation(page)
  const wrappedCount = await page.evaluate(() => window.__instrument())
  await sleep(300)
  const entryBefore = await getState(page)
  const heroBefore = await heroVisible(page)
  await saveStageShot(page, 'hero', path.join(SHOTS, `${TAG}-${VP}-reentry-hero-before.png`))
  await openPreview(page)
  await saveStageShot(page, 'preview', path.join(SHOTS, `${TAG}-${VP}-reentry-preview-before.png`))
  const previewBefore = await getState(page)
  await closePreview(page)

  // 重启后换装：hc-ink → hc-honey
  const entryClick = await clickChip(page, '发色', '蜜金')
  const entryLook = await waitLookUpdated(page, 'hairColor', 'hc-honey', Date.now(), 6000)
  const entrySnapWait = await waitThumbsAndSig(page, entryBefore, 15000)
  const entryAfter = entrySnapWait.state || await getState(page)
  const heroAfter = await heroVisible(page)
  await saveStageShot(page, 'hero', path.join(SHOTS, `${TAG}-${VP}-reentry-hero-after-honey.png`))
  await openPreview(page)
  await saveStageShot(page, 'preview', path.join(SHOTS, `${TAG}-${VP}-reentry-preview-after-honey.png`))
  const previewAfter = await getState(page)
  const previewHeroAfter = await previewVisible(page)
  await closePreview(page)

  const reentry = {
    wrappedScenes: wrappedCount,
    storeBefore: entryBefore.store,
    scenesBefore: entryBefore.scenes,
    heroStageBefore: entryBefore.heroStage,
    previewStageBefore: previewBefore.previewStage,
    previewScenesBefore: previewBefore.scenes,
    heroVisibleBefore: heroBefore,
    storeAfter: entryAfter.store,
    scenesAfter: entryAfter.scenes,
    trace: entryAfter.trace,
    heroStageAfter: entryAfter.heroStage,
    heroVisibleAfter: heroAfter,
    previewStageAfter: previewAfter.previewStage,
    previewScenesAfter: previewAfter.scenes,
    previewHeroVisibleAfter: previewHeroAfter,
    snapshotBefore: entryBefore.snap,
    snapshotAfter: entryAfter.snap,
    thumbMiniBefore: entryBefore.thumbs.mini,
    thumbMiniAfter: entryAfter.thumbs.mini,
    thumbStickyBefore: entryBefore.thumbs.sticky,
    thumbStickyAfter: entryAfter.thumbs.sticky,
    thumbChanged: entrySnapWait,
    lookUpdated: entryLook.ok,
    lookMs: entryLook.ms,
    clickResult: entryClick,
    failures: []
  }
  const visibleId = heroAfter && heroAfter.firstId != null ? String(heroAfter.firstId) : null
  const traceSetLook = entryAfter.trace.filter((row) => row.fn === 'scene.setLook' && !row.isSnapshot)
  const traceUpdatedVisible = traceSetLook.some((row) => String(row.sceneId) === visibleId && row.look.hairColor === 'hc-honey')
  const traceUpdatedOther = traceSetLook.some((row) => String(row.sceneId) !== visibleId && row.look.hairColor === 'hc-honey')
  reentry.traceUpdatedVisible = traceUpdatedVisible
  reentry.traceUpdatedOther = traceUpdatedOther
  reentry.staleLook = Boolean(heroAfter && heroAfter.canvases > 1 && heroAfter.firstLook && heroAfter.firstLook.hairColor !== 'hc-honey' && entryAfter.store && entryAfter.store.layers.hairColor === 'hc-honey')
  if (!reentry.lookUpdated) reentry.failures.push(`重启换装后可见立绘未更新（canvases=${heroAfter && heroAfter.canvases}, 可见 look=${JSON.stringify(heroAfter && heroAfter.firstLook)}）`)
  if (heroAfter && heroAfter.canvases !== 1) reentry.failures.push(`二次进入舞台画布数量=${heroAfter.canvases}，应为 1`)
  if (heroAfter && !heroAfter.firstInStage) reentry.failures.push('立绘画布不在舞台可视区域')
  if (!traceUpdatedVisible) reentry.failures.push('scene.setLook 未作用在可见画布场景上')
  if (reentry.previewStageAfter && reentry.previewStageAfter.canvases.length !== 1) reentry.failures.push(`试穿页画布数量=${reentry.previewStageAfter.canvases.length}，应为 1`)
  if (!reentry.previewHeroVisibleAfter || reentry.previewHeroVisibleAfter.firstLook?.hairColor !== 'hc-honey') reentry.failures.push('试穿页未显示新 look')
  if (!entrySnapWait.miniOk) reentry.failures.push('答题页预览快照未更新')
  if (!entrySnapWait.stickyOk) reentry.failures.push('试穿预览快照未更新')
  if (!entrySnapWait.sigOk) reentry.failures.push('快照签名未换新（命中旧缓存）')
  if (!entryAfter.store || entryAfter.store.layers.hairColor !== 'hc-honey') reentry.failures.push('store.layers 未更新')
  if (entryAfter.trace.filter((row) => row.fn === 'wearables.applyLook').length === 0) reentry.failures.push('look-adapter/wearables.applyLook 未收到更新')
  result.reentry = reentry
  await ctx.close()
  return reentry.staleLook
}

async function runMatrix(browser, result) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(INIT_SCRIPT)
  const page = await ctx.newPage()
  page.on('pageerror', (err) => result.consoleErrors.push(String(err).slice(0, 200)))
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text().slice(0, 200)) })
  await seedAndReloadHome(page)
  await enterCompanion(page)
  await page.waitForFunction(() => {
    const img = document.querySelector('.partner-mini .xt-img img')
    return Boolean(img && img.src && img.src.startsWith('data:image'))
  }, null, { timeout: 20000 }).catch(() => {})
  const ensureHelpers = async () => {
    const has = await page.evaluate(() => typeof window.__readState === 'function')
    if (!has) await page.evaluate(PAGE_HELPERS)
  }
  await ensureHelpers()
  await pauseHeroAnimation(page)
  // 退出再进入，确保后续矩阵在“重启后（场景池命中）”路径上执行
  await page.goBack()
  await waitHome(page)
  await sleep(300)
  await enterCompanion(page)
  await page.waitForFunction(() => {
    const img = document.querySelector('.partner-mini .xt-img img')
    return Boolean(img && img.src && img.src.startsWith('data:image'))
  }, null, { timeout: 20000 }).catch(() => {})
  await ensureHelpers()
  await pauseHeroAnimation(page)
  await page.evaluate(() => window.__instrument())
  await sleep(300)

  let currentLayers = (await getState(page)).store.layers
  const groups = []
  const runGroup = async (name, items, pickShot) => {
    const group = { name, items: [], failures: [] }
    // 每个槽位内把当前已穿件轮换到末尾，保证逐件点击都产生真实变化；--max-per-group 按槽位截取
    const bySlot = new Map()
    for (const item of items) {
      if (!bySlot.has(item.slot)) bySlot.set(item.slot, [])
      bySlot.get(item.slot).push(item)
    }
    const list = []
    for (const [slot, arr] of bySlot) {
      let slotItems = arr.slice()
      const activeId = currentLayers[slot]
      if (slotItems.length > 1 && activeId) {
        const idx = slotItems.findIndex((x) => x.id === activeId)
        if (idx >= 0) slotItems = [...slotItems.slice(0, idx), ...slotItems.slice(idx + 1), slotItems[idx]]
      }
      if (MAX_PER_GROUP > 0) slotItems = slotItems.slice(0, MAX_PER_GROUP)
      list.push(...slotItems)
    }
    for (const item of list) {
      const row = { id: item.id, name: item.name, slot: item.slot, group: name, failures: [] }
      const rowFail = (msg) => { row.failures.push(msg); group.failures.push(`${item.id}: ${msg}`) }
      const before = await getState(page)
      const t0 = Date.now()
      const click = await clickChip(page, ROW_OF_SLOT[item.slot], item.name)
      if (!click.ok) rowFail(`点击失败 ${JSON.stringify(click).slice(0, 160)}`)
      const lookWait = await waitLookUpdated(page, item.slot, item.id, t0, 6000)
      row.lookMs = Date.now() - t0
      row.hero = lookWait.info
      if (!lookWait.ok) rowFail(`立绘未即时更新（canvases=${lookWait.info && lookWait.info.canvases} look=${JSON.stringify(lookWait.info && lookWait.info.firstLook)}）`)
      if (lookWait.info && lookWait.info.canvases !== 1) rowFail(`立绘画布数量=${lookWait.info.canvases}`)
      if (lookWait.info && !lookWait.info.firstInStage) rowFail('立绘画布不在舞台可视区域')
      const snapWait = await waitThumbsAndSig(page, before, 15000)
      row.thumbChanged = { ok: snapWait.ok, miniOk: snapWait.miniOk, stickyOk: snapWait.stickyOk, sigOk: snapWait.sigOk, ms: snapWait.ms }
      if (!snapWait.miniOk) rowFail('答题页预览快照未更新')
      if (!snapWait.stickyOk) rowFail('试穿预览缩略图未更新')
      if (!snapWait.sigOk) rowFail('快照签名未更新（命中旧缓存）')
      const after = snapWait.state || await getState(page)
      currentLayers = after.store.layers
      if (currentLayers[item.slot] !== item.id) rowFail(`store.layers.${item.slot}=${currentLayers[item.slot]} 应为 ${item.id}`)
      if (item.slot !== 'hairColor') {
        const heroId = lookWait.info && lookWait.info.firstId != null ? String(lookWait.info.firstId) : null
        const kids = (after.scenes.find((s) => String(s.id) === heroId)?.kids || [])
        if (!kids.some((k) => k.id === item.id && k.visible)) rowFail(`3D 场景未显示 ${item.id}`)
      }
      // 试穿页（预览浮层）：复用同一 3D 舞台，立绘/预览必须都是新 look 且单画布
      await openPreview(page)
      const previewState = await getState(page)
      const previewStageInfo = await previewVisible(page)
      const previewRow = {
        canvases: previewStageInfo ? previewStageInfo.canvases : 0,
        look: previewStageInfo ? previewStageInfo.firstLook : null,
        stage: previewState.previewStage
      }
      row.preview = previewRow
      if (!previewState.previewStage.present || previewState.previewStage.canvases.length !== 1) rowFail(`试穿页画布数量=${previewState.previewStage ? previewState.previewStage.canvases.length : 'none'}`)
      const previewLook = previewStageInfo && previewStageInfo.firstLook
      if (!previewLook || previewLook[item.slot] !== item.id) rowFail(`试穿页 look.${item.slot}=${previewLook && previewLook[item.slot]} 应为 ${item.id}`)
      if (pickShot) {
        await saveStageShot(page, 'preview', path.join(SHOTS, `${TAG}-${VP}-preview-${item.id}.png`))
        await closePreview(page)
        await saveStageShot(page, 'hero', path.join(SHOTS, `${TAG}-${VP}-hero-${item.id}.png`))
      } else {
        await closePreview(page)
      }
      row.ok = row.failures.length === 0
      group.items.push(row)
      process.stdout.write(`[restart] ${VP} ${name} ${item.id} ${row.ok ? 'ok' : 'FAIL'} ${row.lookMs}ms\n`)
      await sleep(80)
    }
    groups.push(group)
  }

  await runGroup('头饰', HEADWEAR, true)
  await runGroup('裤鞋', BOTTOMS, true)
  await runGroup('发色', HAIRS, true)
  // 配饰按槽位顺序分组，保证互斥规则下每件都实际生效
  const accBySlot = (slot) => ACCESSORIES.filter((x) => x.slot === slot)
  const accOrder = [...accBySlot('headwear'), ...accBySlot('iris'), ...accBySlot('glasses'), ...accBySlot('mask'), ...accBySlot('badge'), ...accBySlot('tool')]
  await runGroup('配饰', accOrder, true)

  // 实际答题页头像（每组 2 件，覆盖 4 组）。
  // uni-app H5 在同一文档内连续 3 次直接 $router.push/$router.back 会破坏内置页面栈
  // （第 3 次返回后 hash 回伙伴页但页面仍停在答题页并报 $page 未定义），
  // 因此每个用例开始前用带 query 的完整导航重载到伙伴页，再走一次真实的应用内跳转。
  const quiz = { items: [], failures: [] }
  const quizTargets = [
    HEADWEAR[1], BOTTOMS.filter((x) => x.slot === 'bottom')[1], BOTTOMS.filter((x) => x.slot === 'shoes')[1],
    HAIRS[1], HAIRS[2], accBySlot('headwear')[0], accBySlot('glasses')[0], accBySlot('mask')[0]
  ]
  const loadCompanion = async () => {
    await page.goto(`${BASE}/?quiz=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__ && document.querySelector('.companion-page') && document.querySelector('.companion-hero')), null, { timeout: 30000, polling: 100 })
    await page.waitForFunction(() => Boolean(document.querySelector('.companion-hero .xa-stage.is-ready canvas')), null, { timeout: 30000, polling: 100 })
    await page.waitForFunction(() => {
      const img = document.querySelector('.partner-mini .xt-img img')
      return Boolean(img && img.src && img.src.startsWith('data:image'))
    }, null, { timeout: 20000, polling: 100 }).catch(() => {})
    await ensureHelpers()
    await pauseHeroAnimation(page)
    await sleep(250)
  }
  await loadCompanion()
  for (const item of quizTargets) {
    const row = { id: item.id, name: item.name, group: item.group, failures: [] }
    const rowFail = (msg) => { row.failures.push(msg); quiz.failures.push(`${item.id}: ${msg}`) }
    try {
      const beforeClick = await getState(page)
      const click = await clickChip(page, ROW_OF_SLOT[item.slot], item.name)
      if (!click.ok) rowFail(`点击失败 ${JSON.stringify(click).slice(0, 160)}`)
      const lookWait = await waitLookUpdated(page, item.slot, item.id, Date.now(), 6000)
      if (!lookWait.ok) rowFail(`重启后答题页目标件立绘未更新（look=${JSON.stringify(lookWait.info && lookWait.info.firstLook)}）`)
      const snapWait = await waitThumbsAndSig(page, beforeClick, 15000)
      row.thumbChanged = { ok: snapWait.ok, miniOk: snapWait.miniOk, stickyOk: snapWait.stickyOk, sigOk: snapWait.sigOk, sigMatched: snapWait.sigMatched, ms: snapWait.ms }
      if (!snapWait.miniOk) rowFail('答题页预览快照未更新')
      if (!snapWait.stickyOk) rowFail('试穿预览快照未更新')
      const before = snapWait.state || await getState(page)
      const miniHash = before.thumbs.mini.hash
      await page.evaluate(async () => {
        const gp = document.querySelector('#app').__vue_app__.config.globalProperties
        await gp.$router.push('/packageQuiz/game/game?mode=random&subject=history')
      })
      await page.waitForFunction(() => {
        if (!location.hash.startsWith('#/packageQuiz/game/game')) return false
        const el = document.querySelector('.companion-mascot .xt-img')
        if (!el) return false
        const r = el.getBoundingClientRect()
        if (!(r.width > 0 && r.height > 0)) return false
        const div = el.querySelector('div')
        const img = el.querySelector('img')
        return Boolean((div && div.style && div.style.backgroundImage && div.style.backgroundImage.includes('data:image')) || (img && img.src && img.src.startsWith('data:image')))
      }, null, { timeout: 20000, polling: 100 })
      await sleep(450)
      const mascot = await page.evaluate(() => {
        const el = document.querySelector('.companion-mascot .xt-img')
        if (!el) return { hasData: false, len: 0, hash: 'none' }
        const div = el.querySelector('div')
        const img = el.querySelector('img')
        const bg = (div && div.style && div.style.backgroundImage) || ''
        const src = (img && img.src) || ''
        const joined = bg + '|' + src
        const hasData = joined.includes('data:image') && !joined.startsWith('|')
        let h = 5381
        for (let i = 0; i < joined.length; i++) h = ((h * 33) ^ joined.charCodeAt(i)) >>> 0
        return { hasData, len: joined.length, hash: hasData ? h.toString(16) + ':' + joined.length : 'none' }
      })
      row.mascot = mascot
      row.miniHash = miniHash
      row.matchMini = mascot.hash === miniHash
      if (!mascot.hasData) rowFail('答题页头像未显示快照')
      if (!row.matchMini) rowFail(`答题页头像与答题页预览快照不一致（可能仍是旧 look）mascot=${mascot.hash} mini=${miniHash}`)
      const quizImg = await page.evaluate(() => {
        const el = document.querySelector('.companion-mascot .xt-img')
        if (!el) return ''
        const img = el.querySelector('img')
        if (img && img.src && img.src.startsWith('data:image')) return img.src
        const div = el.querySelector('div')
        const bg = (div && div.style && div.style.backgroundImage) || ''
        const match = bg.match(/url\(["']?(data:image[^"')]+)["']?\)/)
        return match ? match[1] : ''
      })
      if (quizImg.startsWith('data:image')) fs.writeFileSync(path.join(SHOTS, `${TAG}-${VP}-quiz-${item.id}.png`), Buffer.from(quizImg.split(',')[1], 'base64'))
      // 重新加载伙伴页：确认存档恢复的是刚换的件，且重启后仍单画布
      await loadCompanion()
      const backHero = await heroVisible(page)
      row.afterBack = { canvases: backHero && backHero.canvases, look: backHero && backHero.firstLook }
      if (!backHero || backHero.canvases !== 1) rowFail(`重新进入伙伴页后立绘画布数量=${backHero && backHero.canvases}`)
      if (!backHero || backHero.firstLook?.[item.slot] !== item.id) rowFail('重新进入伙伴页后立绘 look 不是刚换的件')
    } catch (error) {
      rowFail(String(error && error.message || error).slice(0, 240))
      await loadCompanion().catch(() => {})
    }
    quiz.items.push(row)
  }
  result.matrix = { groups, quiz, totalItems: groups.reduce((sum, g) => sum + g.items.length, 0), failures: [...groups.flatMap((g) => g.failures), ...quiz.failures] }
  for (const g of groups) {
    process.stdout.write(`[restart] ${VP} ${g.name}: ${g.items.filter((x) => x.ok).length}/${g.items.length} ok\n`)
    for (const row of g.items) for (const f of row.failures) process.stdout.write(`  - ${row.id}: ${f}\n`)
  }
  process.stdout.write(`[restart] ${VP} 答题页头像: ${quiz.items.filter((x) => x.failures.length === 0).length}/${quiz.items.length} ok\n`)
  await ctx.close()
}

const server = await startServer()
const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] })
const result = {
  generatedAt: new Date().toISOString(),
  site: SITE,
  tag: TAG,
  viewport: VP,
  mode: MODE,
  cold: null,
  reentry: null,
  matrix: null,
  consoleErrors: [],
  failures: []
}
try {
  process.stdout.write(`[restart] ${TAG} ${VP} mode=${MODE} site=${SITE}\n`)
  const stale = await runDiagnose(browser, result)
  if (result.cold && result.cold.failures.length) result.failures.push(...result.cold.failures.map((f) => 'cold: ' + f))
  if (result.reentry) result.failures.push(...result.reentry.failures.map((f) => 'reentry: ' + f))
  process.stdout.write(`[restart] 冷启动: sceneCreates=${result.cold.sceneCreates.length} canvas=${result.cold.heroStageBefore.canvases.length} lookUpdated=${result.cold.lookUpdated} snapSigOk=${result.cold.thumbChanged.sigOk} miniChanged=${result.cold.thumbChanged.miniOk}\n`)
  process.stdout.write(`[restart] 二次进入: canvasesBefore=${result.reentry.heroVisibleBefore.canvases} canvasesAfter=${result.reentry.heroVisibleAfter.canvases} staleLook=${stale} visibleLook=${JSON.stringify(result.reentry.heroVisibleAfter.firstLook)} traceUpdatedVisible=${result.reentry.traceUpdatedVisible} traceUpdatedOther=${result.reentry.traceUpdatedOther} snapSigOk=${result.reentry.thumbChanged.sigOk} miniChanged=${result.reentry.thumbChanged.miniOk}\n`)
  if (MODE === 'full') {
    await runMatrix(browser, result)
    result.failures.push(...result.matrix.failures)
  }
  if (result.consoleErrors.length) result.failures.push(...result.consoleErrors.slice(0, 5).map((e) => 'console: ' + e))
  fs.writeFileSync(path.join(__dirname, `restart-${TAG}-results.json`), JSON.stringify(result, null, 2))
  process.stdout.write(`[restart] failures=${result.failures.length}\n`)
  for (const f of result.failures.slice(0, 12)) process.stdout.write(`  ! ${f}\n`)
  process.exitCode = result.failures.length ? 1 : 0
} finally {
  await browser.close()
  server.kill()
}
