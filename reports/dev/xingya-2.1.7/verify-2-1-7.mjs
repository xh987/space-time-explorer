/**
 * 2.1.7 验收（含 2.1.6 回归）：430/375 × DPR2/DPR3 四档
 * 5b) 试穿页浮动小预览点击打开试穿放大弹层，不改变 scrollY，关闭后留在原位继续选件（2.1.7）
 * 1) 新档初始 owned/layers 全空、3D look 只有 mood、罗盘隐藏、答题页头像快照 r10；
 * 2) 老档（截图同款：owned=历史5件默认拥有遗留 + layers.top=history-robe）启动迁移清层并落盘，
 *    保留 owned/已购件，3D 不再出现绿外套/徽章，答题页头像同步；
 * 3) 表情选择器无“思考”，旧 think 调用回退平静；
 * 4) 旅途收藏预览三件（his-004/his-014/his-018）请求 256 WebP 且 0 旧 2D 请求。
 * 输出 results.json 与 shots/。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const args = process.argv.slice(2).reduce((map, item, i, all) => {
  if (item.startsWith('--')) map[item.slice(2)] = all[i + 1]
  return map
}, {})
const SITE = path.resolve(args.site || path.join(ROOT, 'dist/build/h5'))
const PORT = Number(args.port || 8996)
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, args.shots || 'shots')
const OUT = args.out ? path.resolve(args.out) : path.join(__dirname, 'results.json')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const PROFILES = [
  { name: '430x932-dpr2', width: 430, height: 932, dpr: 2 },
  { name: '430x932-dpr3', width: 430, height: 932, dpr: 3 },
  { name: '375x812-dpr2', width: 375, height: 812, dpr: 2 },
  { name: '375x812-dpr3', width: 375, height: 812, dpr: 3 }
]
const HISTORY_PAID = ['history-cap', 'history-glasses', 'history-robe', 'history-scroll', 'history-scrollpack']
const EXPECT_PREVIEW_256 = [
  '/static/collection-3d/v1.1/images/list-256/his-004.webp',
  '/static/collection-3d/v1.1/images/list-256/his-014.webp',
  '/static/collection-3d/v1.1/images/list-256/his-018.webp'
]
const COMPANION = '#/packageQuiz/companion/companion'
const QUIZ = '#/packageQuiz/game/game?mode=level&subject=history&levelId=1-1&chapter=' + encodeURIComponent('第1课') + '&volume=upper'

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT), SITE_ROOT: SITE },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => reject(new Error('serve timeout ' + out)), 10000)
    child.stdout.on('data', (chunk) => {
      out += chunk.toString()
      if (out.includes('[serve-site]')) { clearTimeout(timer); resolve(child) }
    })
    child.stderr.on('data', (chunk) => { out += chunk.toString() })
  })
}

async function waitReady(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('.companion-page')), null, { timeout: 30000, polling: 100 })
  await page.waitForFunction(() => Boolean(document.querySelector('.companion-hero canvas')), null, { timeout: 30000, polling: 100 }).catch(() => {})
  // 存储引擎异步水合：等伙伴页 3D 首帧稳定后再多等一拍，避免读到水合前的默认空档
  await sleep(2800)
}

async function readState(page) {
  return page.evaluate(() => {
    const pinia = document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia
    const user = pinia?._s?.get('user')
    const outfits = user?.companionOutfits || {}
    const snapshot = (() => { try { const parsed = JSON.parse(localStorage.getItem('ste_look_snapshot_v1') || 'null'); return parsed && parsed.data ? parsed.data : null } catch (e) { return null } })()
    const raw = (() => {
      try {
        const stored = typeof uni !== 'undefined' && typeof uni.getStorageSync === 'function'
          ? uni.getStorageSync('ste_user_profile')
          : null
        const parsed = typeof stored === 'string' ? JSON.parse(stored) : stored
        const data = parsed && parsed.data && parsed.data.data ? parsed.data.data : (parsed && parsed.data ? parsed.data : parsed)
        return data && data.companionOutfits ? data.companionOutfits : null
      } catch (e) { return null }
    })()
    const dbg = window.__xingya3d || {}
    const instances = Array.from(dbg.instances || []).map((s) => {
      const compass = s.accessories?.root?.getObjectByName('seed-compass')
      return {
        inHero: Boolean(s.container && s.container.closest && s.container.closest('.companion-hero')),
        look: s.look ? { ...s.look } : null,
        compassVisible: compass ? Boolean(compass.visible) : null,
        expression: s.expression || '',
        mouthThink: Boolean(s.accessories?.root?.getObjectByName('mouth-think'))
      }
    })
    const chips = Array.from(document.querySelectorAll('.companion-faces .companion-face-chip')).map((el) => el.textContent.trim())
    const previewImgs = Array.from(document.querySelectorAll('.collection-entry-img img, .collection-entry-img .collection-object-image__img'))
      .map((img) => ({
        src: (img.getAttribute('src') || '').replace(/^\.\//, '/'),
        w: +img.getBoundingClientRect().width.toFixed(1),
        h: +img.getBoundingClientRect().height.toFixed(1)
      }))
      .filter((row) => Boolean(row.src))
    return {
      coins: Number(user?.coins) || 0,
      owned: Array.isArray(outfits.owned) ? [...outfits.owned].sort() : [],
      layers: outfits.layers || {},
      rawLayers: raw && raw.layers ? raw.layers : null,
      collectionOwned: Array.isArray(user?.companionCollection?.owned) ? [...user.companionCollection.owned] : [],
      snapshot: snapshot ? { sig: snapshot.sig || '' } : null,
      debugLook: dbg.look ? { ...dbg.look } : null,
      instances,
      chips,
      previewImgs,
      companionText: (document.querySelector('.companion-section .companion-section-title')?.parentElement?.parentElement?.parentElement?.innerText || '').slice(0, 400),
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
    }
  })
}

async function seedAndReload(page, mutate, arg) {
  await page.evaluate(mutate, arg)
  // IndexedDB 异步写队列需要 pagehide flush（main.js 注册）后留足提交时间
  await page.evaluate(() => { try { window.dispatchEvent(new Event('pagehide')) } catch (e) { /* flush */ } })
  await sleep(1800)
  const buster = Date.now()
  await page.goto(`${BASE}/?t=${buster}${COMPANION}`, { waitUntil: 'commit', timeout: 30000 })
  await waitReady(page)
}

async function main() {
  let server = null
  let browser = null
  const results = { site: SITE, profiles: {} }
  try {
    server = await startServer()
    browser = await chromium.launch({
      executablePath: '/opt/google/chrome/chrome',
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage']
    })
    for (const profile of PROFILES) {
      if (args.only && profile.name !== args.only) continue
      const consoleErrors = []
      const requests = []
      const context = await browser.newContext({
        viewport: { width: profile.width, height: profile.height },
        deviceScaleFactor: profile.dpr,
        isMobile: true,
        hasTouch: true,
        serviceWorkers: 'block',
        reducedMotion: 'reduce'
      })
      const page = await context.newPage()
      // 自动化种子存档用同步 localStorage 后端（应用支持的回退路径），避免 IDB 异步写队列导致的种子竞态；
      // 迁移/回退/预览等业务逻辑与后端无关，独立单测另行覆盖 pure 函数。
      await page.addInitScript(() => {
        try { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }) } catch (e) { /* ignore */ }
      })
      page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push({ step: 'console', text: msg.text().slice(0, 300) }) })
      page.on('pageerror', (err) => consoleErrors.push({ step: 'pageerror', text: String((err && err.message) || err).slice(0, 300) }))
      page.on('request', (req) => {
        const url = req.url()
        if (url.includes('/collection-3d/v1.1/images/list-256/') || url.includes('/static/collect/')) requests.push(url)
      })
      const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${profile.name}-${name}.png`) })
      const steps = []
      const step = async (name, fn) => {
        const t0 = Date.now()
        try {
          const value = await fn()
          steps.push({ step: name, ok: true, ms: Date.now() - t0, value })
          return value
        } catch (e) {
          const message = String((e && (e.stack || e.message)) || e).slice(0, 900)
          steps.push({ step: name, ok: false, ms: Date.now() - t0, error: message })
          console.log(`[FAIL] ${profile.name} ${name}: ${message.split('\n')[0]}`)
          return null
        }
      }

      // 1) 全新用户
      await page.goto(`${BASE}/?fresh=${Date.now()}${COMPANION}`, { waitUntil: 'commit', timeout: 30000 })
      await waitReady(page)
      await step('fresh_initial_look', async () => {
        await shot('fresh-companion')
        const state = await readState(page)
        const hero = state.instances.find((row) => row.inHero) || state.instances[0] || null
        return {
          owned: state.owned,
          layerCount: Object.values(state.layers).filter(Boolean).length,
          layers: state.layers,
          debugLook: state.debugLook,
          heroLook: hero && hero.look,
          compassVisible: hero && hero.compassVisible,
          snapshotSig: state.snapshot && state.snapshot.sig,
          doc: state.doc,
          chips: state.chips
        }
      })

      // 2) 答题页头像（新档）
      await step('fresh_quiz_avatar', async () => {
        await page.goto(`${BASE}/?t=${Date.now()}${QUIZ}`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.story-overlay') || document.querySelector('.question-section')), null, { timeout: 15000, polling: 100 })
        if (await page.evaluate(() => Boolean(document.querySelector('.story-skip-btn')))) {
          await page.evaluate(() => { document.querySelector('.story-skip-btn')?.click() })
        }
        await page.waitForFunction(() => Boolean(document.querySelector('.question-section')), null, { timeout: 15000, polling: 100 }).catch(() => {})
        await sleep(1400)
        await shot('fresh-quiz')
        const state = await readState(page)
        return {
          questionVisible: await page.evaluate(() => Boolean(document.querySelector('.question-section'))),
          snapshotSig: state.snapshot && state.snapshot.sig,
          layers: { top: state.layers.top },
          doc: state.doc
        }
      })

      // 3) 老档（截图同款）：历史 5 件默认拥有遗留 + layers.top=history-robe
      await page.goto(`${BASE}/?t=${Date.now()}${COMPANION}`, { waitUntil: 'commit', timeout: 30000 })
      await waitReady(page)
      await step('legacy_green_save', async () => {
        const seedRet = await page.evaluate((owned) => {
          const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
          const user = pinia._s.get('user')
          user.nickname = '老玩家'
          user.coins = 1775
          user.companionLevel = 5
          user.totalAnswered = 12
          user.totalCorrect = 8
          user.companionOutfits = {
            owned: [...owned].sort(),
            wearing: '',
            wearingCharacter: '',
            illustrationRefunded: false,
            outfitRefunds: {},
            legacyItemRefunds: {},
            layers: { top: 'history-robe' }
          }
          const ret = user.saveToStorage ? user.saveToStorage() : 'no-save'
          return { ret, owned: user.companionOutfits.owned, top: user.companionOutfits.layers.top, coins: user.coins }
        }, HISTORY_PAID)
        // IndexedDB 异步写队列需要 pagehide flush（main.js 注册）后留足提交时间
        await page.evaluate(() => { try { window.dispatchEvent(new Event('pagehide')) } catch (e) { /* flush */ } })
        await sleep(1800)
        await page.goto(`${BASE}/?t=${Date.now()}${COMPANION}`, { waitUntil: 'commit', timeout: 30000 })
        await waitReady(page)
        await shot('legacy-after-companion')
        const state = await readState(page)
        const hero = state.instances.find((row) => row.inHero) || state.instances[0] || null
        return {
          owned: state.owned,
          layers: { top: state.layers.top, glasses: state.layers.glasses, headwear: state.layers.headwear, badge: state.layers.badge },
          rawTop: state.rawLayers ? state.rawLayers.top : null,
          heroLook: hero && hero.look,
          debugLook: state.debugLook,
          compassVisible: hero && hero.compassVisible,
          snapshotSig: state.snapshot && state.snapshot.sig,
          doc: state.doc
        }
      })

      // 4) 老档答题页头像同步
      await step('legacy_quiz_avatar', async () => {
        await page.goto(`${BASE}/?t=${Date.now()}${QUIZ}`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.story-overlay') || document.querySelector('.question-section')), null, { timeout: 15000, polling: 100 })
        if (await page.evaluate(() => Boolean(document.querySelector('.story-skip-btn')))) {
          await page.evaluate(() => { document.querySelector('.story-skip-btn')?.click() })
        }
        await page.waitForFunction(() => Boolean(document.querySelector('.question-section')), null, { timeout: 15000, polling: 100 }).catch(() => {})
        await sleep(1400)
        await shot('legacy-after-quiz')
        const state = await readState(page)
        return {
          questionVisible: await page.evaluate(() => Boolean(document.querySelector('.question-section'))),
          snapshotSig: state.snapshot && state.snapshot.sig,
          layers: { top: state.layers.top },
          doc: state.doc
        }
      })

      // 5) 表情：选择器无思考、旧 think 调用回退 calm
      await page.goto(`${BASE}/?t=${Date.now()}${COMPANION}`, { waitUntil: 'commit', timeout: 30000 })
      await waitReady(page)
      await step('expression_delist_think', async () => {
        const before = await readState(page)
        const chips = before.chips
        const clickResult = await page.evaluate(() => {
          const chips = Array.from(document.querySelectorAll('.companion-faces .companion-face-chip'))
          const calm = chips.find((el) => el.textContent.trim() === '平静')
          if (calm) calm.click()
          return { clicked: Boolean(calm), chips: chips.map((el) => el.textContent.trim()) }
        })
        await sleep(600)
        const legacyCall = await page.evaluate(() => {
          const dbg = window.__xingya3d || {}
          const stages = Array.from(dbg.instances || [])
          const stage = stages.find((s) => s.container && s.container.closest && s.container.closest('.companion-hero')) || stages[0]
          if (!stage || typeof stage.setFaceExpression !== 'function') return null
          stage.setFaceExpression('think')
          const mouths = {}
          stage.accessories?.root?.traverse((node) => {
            if (/^mouth-/.test(node.name)) mouths[node.name] = Boolean(node.visible)
          })
          return { expression: stage.expression, mouths, hasThinkMesh: Boolean(stage.accessories?.root?.getObjectByName('mouth-think')) }
        })
        await sleep(300)
        await shot('expression-calm')
        return { chips, clickResult, legacyCall }
      })

      // 5b) 试穿页浮动小预览（2.1.7）：滚动选款时保留、实时跟随 look、避让底部 dock/按钮；
      //     点浮窗在当前滚动位置打开试穿放大弹层（当前 look 实时 3D + 关闭），关闭后 scrollY 不变并可继续选件
      await step('tryon_float_preview', async () => {
        await page.goto(`${BASE}/?t=${Date.now()}${COMPANION}`, { waitUntil: 'commit', timeout: 30000 })
        await waitReady(page)
        // 打开「头饰」分类并选一件未拥有的金币件试穿（老档金币 1775，能出现「购买并穿戴」dock）
        await page.evaluate(() => { document.querySelector('.pw-cat')?.click() })
        await sleep(700)
        const beforeSrc = await page.evaluate(() => document.querySelector('.partner-float img')?.getAttribute('src') || '')
        const picked = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('.pw-card'))
          const card = cards.find((c) => {
            const act = c.querySelector('.pw-action')
            return c.dataset.owned === 'false' && act && act.textContent.trim() === '试穿'
          })
          if (!card) return null
          const act = card.querySelector('.pw-action')
          act.click()
          return { id: card.dataset.itemId, label: act.textContent.trim() }
        })
        await sleep(2100)
        const readFloat = () => {
          const f = document.querySelector('.partner-float')
          if (!f) return { missing: true }
          const fr = f.getBoundingClientRect()
          const cs = getComputedStyle(f)
          const hit = document.elementFromPoint(fr.left + fr.width / 2, fr.top + fr.height / 2)
          const dock = document.querySelector('.pw-dock')
          const dr = dock ? dock.getBoundingClientRect() : null
          const buttons = Array.from(document.querySelectorAll('.pw-dock-btn')).map((el) => {
            const r = el.getBoundingClientRect()
            return { x: r.x, y: r.y, w: r.width, h: r.height, text: (el.textContent || '').trim() }
          })
          const overlap = (a, b) => Boolean(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
          const frObj = { left: fr.left, right: fr.right, top: fr.top, bottom: fr.bottom }
          const vh = window.innerHeight || document.documentElement.clientHeight
          const vw = window.innerWidth || document.documentElement.clientWidth
          const dockOnScreen = dr ? (dr.bottom > 0 && dr.top < vh) : false
          const buttonOverlap = buttons.some((b) => b.w > 0 && b.h > 0 && overlap(frObj, { left: b.x, right: b.x + b.w, top: b.y, bottom: b.y + b.h }))
          return {
            scrollY: Math.round(window.scrollY),
            vh,
            vw,
            float: { x: +fr.x.toFixed(1), y: +fr.y.toFixed(1), w: +fr.width.toFixed(1), h: +fr.height.toFixed(1), z: cs.zIndex, pos: cs.position, opacity: cs.opacity, visibility: cs.visibility, bottom: +fr.bottom.toFixed(1) },
            dock: dr ? { top: +dr.top.toFixed(1), bottom: +dr.bottom.toFixed(1), h: +dr.height.toFixed(1) } : null,
            dockOnScreen,
            overlapDock: dockOnScreen ? overlap(frObj, { left: dr.left, right: dr.right, top: dr.top, bottom: dr.bottom }) : false,
            overlapButtons: buttonOverlap,
            inView: fr.left >= 0 && fr.top >= 0 && fr.right <= vw && fr.bottom <= vh,
            hitFloat: Boolean(hit && hit.closest && hit.closest('.partner-float')),
            hitDockButton: buttons.every((b) => {
              if (!(b.w > 0 && b.h > 0)) return true
              const target = document.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2)
              return Boolean(target && target.closest && target.closest('.pw-dock-btn'))
            }),
            dockText: dock ? (dock.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 100) : '',
            trying: document.querySelectorAll('.pw-card.is-trying').length,
            source: document.querySelector('.partner-float img')?.getAttribute('src') || ''
          }
        }
        // 列表中部
        await page.evaluate(() => {
          const cards = document.querySelectorAll('.pw-card')
          cards[Math.floor(cards.length / 2)]?.scrollIntoView({ block: 'center' })
        })
        await sleep(600)
        const mid = await page.evaluate(readFloat)
        // 列表底部（最后一张卡居中，dock 回到文档末尾）
        await page.evaluate(() => {
          const cards = document.querySelectorAll('.pw-card')
          cards[cards.length - 1]?.scrollIntoView({ block: 'center' })
        })
        await sleep(650)
        const bottom = await page.evaluate(readFloat)
        await shot('tryon-float-bottom')
        // 整页底部
        await page.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight) })
        await sleep(650)
        const pageBottom = await page.evaluate(readFloat)
        await shot('tryon-float-page-bottom')
        // 2.1.7：在当前滚动位置点击浮窗 -> 打开试穿放大弹层，不回顶部、不改筛选/试穿状态
        const readPreview = () => {
          const mask = document.querySelector('.partner-preview-mask')
          const panel = document.querySelector('.partner-preview-panel')
          const stage = document.querySelector('.partner-preview-stage')
          const canvas = stage ? stage.querySelector('canvas') : null
          const cr = canvas ? canvas.getBoundingClientRect() : null
          const sr = stage ? stage.getBoundingClientRect() : null
          const pr = panel ? panel.getBoundingClientRect() : null
          const vh = window.innerHeight || document.documentElement.clientHeight
          const vw = window.innerWidth || document.documentElement.clientWidth
          return {
            scrollY: Math.round(window.scrollY),
            modalOpen: Boolean(mask),
            floatVisible: Boolean(document.querySelector('.partner-float')),
            panelInView: Boolean(pr && pr.width > 0 && pr.height > 0 && pr.left >= 0 && pr.top >= 0 && pr.right <= vw && pr.bottom <= vh),
            title: document.querySelector('.partner-preview-title')?.textContent?.trim() || '',
            meta: document.querySelector('.partner-preview-meta')?.textContent?.trim() || '',
            closeBtn: Boolean(document.querySelector('.partner-preview-close')),
            hasCanvas: Boolean(canvas),
            canvas: cr ? { w: +cr.width.toFixed(1), h: +cr.height.toFixed(1), top: +cr.top.toFixed(1), bottom: +cr.bottom.toFixed(1) } : null,
            stage: sr ? { w: +sr.width.toFixed(1), h: +sr.height.toFixed(1) } : null,
            canvasInStage: Boolean(cr && sr && cr.width > 100 && cr.height > 100),
            openCategory: document.querySelector('.pw-summary-name')?.textContent?.trim() || '',
            activeFilter: Array.from(document.querySelectorAll('.pw-filter-btn.is-active, .pw-status-chip.is-active')).map((el) => (el.textContent || '').trim()).join('|'),
            trying: document.querySelectorAll('.pw-card.is-trying').length,
            tryingIds: Array.from(document.querySelectorAll('.pw-card.is-trying')).map((el) => el.dataset.itemId || ''),
            dockText: document.querySelector('.pw-dock') ? (document.querySelector('.pw-dock').innerText || '').replace(/\s+/g, ' ').trim().slice(0, 100) : '',
            floatSrc: document.querySelector('.partner-float img')?.getAttribute('src') || ''
          }
        }
        const clickFloat = () => page.evaluate(() => {
          const el = document.querySelector('.partner-float')
          if (!el) return false
          const r = el.getBoundingClientRect()
          const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          ;(target && target.closest && target.closest('.partner-float') ? target.closest('.partner-float') : el).click()
          return true
        })
        const preOpen = await page.evaluate(readPreview)
        const clicked = await clickFloat()
        await page.waitForFunction(() => Boolean(document.querySelector('.partner-preview-mask')), null, { timeout: 4000, polling: 50 }).catch(() => {})
        await sleep(900)
        const opened = await page.evaluate(readPreview)
        await shot('tryon-preview-open')
        // 点关闭按钮：弹层消失、滚动位置/筛选/试穿状态均不变、浮窗恢复
        await page.evaluate(() => { document.querySelector('.partner-preview-close')?.click() })
        await page.waitForFunction(() => !document.querySelector('.partner-preview-mask'), null, { timeout: 4000, polling: 50 }).catch(() => {})
        await sleep(700)
        const closed = await page.evaluate(readPreview)
        await shot('tryon-preview-closed')
        // 再次打开（点浮窗）后点空白遮罩关闭：同样保持 scrollY
        await clickFloat()
        await page.waitForFunction(() => Boolean(document.querySelector('.partner-preview-mask')), null, { timeout: 4000, polling: 50 }).catch(() => {})
        await sleep(700)
        const opened2 = await page.evaluate(readPreview)
        await page.mouse.click(8, 8)
        await page.waitForFunction(() => !document.querySelector('.partner-preview-mask'), null, { timeout: 4000, polling: 50 }).catch(() => {})
        await sleep(700)
        const closedByMask = await page.evaluate(readPreview)
        // 关闭后留在原位继续选下一件未拥有单品试穿
        const picked2 = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('.pw-card'))
          const card = cards.find((c) => {
            const act = c.querySelector('.pw-action')
            return c.dataset.owned === 'false' && !c.classList.contains('is-trying') && act && act.textContent.trim() === '试穿'
          })
          if (!card) return null
          const act = card.querySelector('.pw-action')
          act.click()
          return { id: card.dataset.itemId, label: act.textContent.trim() }
        })
        await sleep(2200)
        const afterNext = await page.evaluate(() => ({
          scrollY: Math.round(window.scrollY),
          modalOpen: Boolean(document.querySelector('.partner-preview-mask')),
          floatVisible: Boolean(document.querySelector('.partner-float')),
          floatSrc: document.querySelector('.partner-float img')?.getAttribute('src') || '',
          floatTag: document.querySelector('.partner-float-tag')?.textContent?.trim() || '',
          trying: document.querySelectorAll('.pw-card.is-trying').length,
          tryingIds: Array.from(document.querySelectorAll('.pw-card.is-trying')).map((el) => el.dataset.itemId || ''),
          dockText: document.querySelector('.pw-dock') ? (document.querySelector('.pw-dock').innerText || '').replace(/\s+/g, ' ').trim().slice(0, 100) : '',
          openCategory: document.querySelector('.pw-summary-name')?.textContent?.trim() || '',
          activeFilter: Array.from(document.querySelectorAll('.pw-filter-btn.is-active, .pw-status-chip.is-active')).map((el) => (el.textContent || '').trim()).join('|')
        }))
        await shot('tryon-after-next-pick')
        const strip = (row) => {
          const { source, ...rest } = row
          return { ...rest, sourceChanged: source !== beforeSrc, sourceLen: source.length }
        }
        return {
          picked,
          beforeSrcLen: beforeSrc.length,
          mid: strip(mid),
          bottom: strip(bottom),
          pageBottom: strip(pageBottom),
          midSrcChanged: mid.source !== beforeSrc,
          bottomSrcChanged: bottom.source !== beforeSrc,
          preview: {
            clicked,
            preOpen: { scrollY: preOpen.scrollY, openCategory: preOpen.openCategory, activeFilter: preOpen.activeFilter, trying: preOpen.trying, dockText: preOpen.dockText },
            opened,
            closed,
            opened2,
            closedByMask,
            picked2,
            afterNext: { ...afterNext, srcChangedFromBefore: afterNext.floatSrc !== beforeSrc, srcChangedFromClosed: afterNext.floatSrc !== closed.floatSrc }
          }
        }
      })

      // 5c) 商店页伙伴单品不出现试穿浮窗
      await step('shop_no_floating_preview', async () => {
        await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
        await sleep(400)
        await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
        await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
        await sleep(400)
        await page.evaluate(() => { document.querySelector('.shop-tab[data-tab="partner"]')?.click() })
        await sleep(500)
        await page.evaluate(() => { document.querySelector('[data-entry="partner-wardrobe"]')?.click() })
        await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw')), null, { timeout: 8000, polling: 100 })
        await sleep(600)
        const state = await page.evaluate(() => ({
          shopVisible: Boolean(document.querySelector('.shop-partner-view .pw')),
          floatCount: document.querySelectorAll('.partner-float').length
        }))
        await shot('shop-partner-no-float')
        return state
      })

      // 6) 旅途收藏预览三件走 256 WebP，0 旧 2D 请求
      await page.goto(`${BASE}/?t=${Date.now()}${COMPANION}`, { waitUntil: 'commit', timeout: 30000 })
      await waitReady(page)
      await step('collection_preview_256', async () => {
        requests.length = 0
        await seedAndReload(page, () => {
          const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
          const user = pinia._s.get('user')
          user.companionCollection = {
            ...(user.companionCollection || {}),
            owned: ['his-001', 'his-004', 'his-014', 'his-018'],
            ownedSeq: { 'his-001': 1, 'his-004': 2, 'his-014': 3, 'his-018': 4 }
          }
          if (user.saveToStorage) user.saveToStorage()
        })
        await sleep(1200)
        // 滚动到旅途收藏区域，确保图片加载
        await page.evaluate(() => {
          const el = Array.from(document.querySelectorAll('.companion-section-title')).find((node) => (node.textContent || '').includes('旅途收藏'))
          if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' })
        })
        await sleep(900)
        await shot('collection-preview')
        const state = await readState(page)
        const list256 = Array.from(new Set(requests.filter((u) => u.includes('/collection-3d/v1.1/images/list-256/')).map((u) => new URL(u).pathname)))
        const old2d = requests.filter((u) => u.includes('/static/collect/his-'))
        return {
          previewImgs: state.previewImgs,
          list256,
          old2d,
          allRequests: requests.map((u) => { try { return new URL(u).pathname } catch (e) { return u } }),
          doc: state.doc
        }
      })

      // 7) 收藏页对照截图
      await step('collection_page_compare', async () => {
        requests.length = 0
        await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.collection-section-head')), null, { timeout: 15000, polling: 100 }).catch(() => {})
        await sleep(1800)
        // 历史分区默认展开；直接展开“显示全部”以看到 his-004 / his-014 / his-018
        await page.locator('.collection-more').first().click({ timeout: 3000 }).catch(() => {})
        await sleep(1600)
        await page.locator('.collection-section-head').filter({ hasText: '历史' }).first().scrollIntoViewIfNeeded().catch(() => {})
        await shot('collection-page')
        const state = await readState(page)
        const historyCells = await page.evaluate(() => Array.from(document.querySelectorAll('.collection-cell')).map((el) => ({
          name: el.querySelector('.collection-name')?.textContent || '',
          img: (el.querySelector('img')?.getAttribute('src') || '').replace(/^\.\//, '/')
        })))
        const targetCells = historyCells.filter((row) => /半两钱|郑和宝船|青铜爵/.test(row.name) || /his-00[4]\.webp|his-01[48]\.webp/.test(row.img))
        return {
          historyCells: historyCells.slice(0, 6),
          targetCells,
          list256: Array.from(new Set(requests.filter((u) => u.includes('/collection-3d/v1.1/images/list-256/')).map((u) => new URL(u).pathname))).slice(0, 12),
          doc: state.doc
        }
      })

      results.profiles[profile.name] = { steps, consoleErrors }
      await context.close()
    }
  } finally {
    if (browser) await browser.close().catch(() => {})
    if (server) server.kill()
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
  console.log('RESULTS', OUT)
  for (const [name, data] of Object.entries(results.profiles)) {
    const fails = data.steps.filter((s) => !s.ok)
    console.log(`${name}: ${data.steps.length - fails.length}/${data.steps.length} steps ok, consoleErrors=${data.consoleErrors.length}`)
    for (const f of fails) console.log(`  FAIL ${f.step}: ${(f.error || '').split('\n')[0]}`)
  }
}

main().catch((e) => { console.error(e); process.exit(1) })
