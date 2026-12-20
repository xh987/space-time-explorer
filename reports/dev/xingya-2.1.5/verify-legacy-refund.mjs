/**
 * 2.1.5 旧服装配饰下架退款验收：430/375 × DPR2/DPR3 四档
 * - 新用户不弹迁移提示；
 * - 构造含多件旧件（部分穿戴、部分未购、部分成就/免费）的老存档，重载后校验逐件退款/汇总提示/清层；
 * - 二次启动不重复退款、不重复弹窗；
 * - 伙伴货架/衣橱、金币商店、「我的旧款」0 残留；旧穿戴层清空；r9 头像缓存失效重绘。
 * 输出 legacy-refund-results.json 与 legacy-shots/。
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
const PORT = Number(args.port || 8988)
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, 'legacy-shots')
const OUT = path.join(__dirname, 'legacy-refund-results.json')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const PROFILES = [
  { name: '430x932-dpr2', width: 430, height: 932, dpr: 2 },
  { name: '430x932-dpr3', width: 430, height: 932, dpr: 3 },
  { name: '375x812-dpr2', width: 375, height: 812, dpr: 2 },
  { name: '375x812-dpr3', width: 375, height: 812, dpr: 3 }
]
const INVENTORY = JSON.parse(fs.readFileSync(path.join(__dirname, 'legacy-inventory.json'), 'utf8'))
const LEGACY_IDS = INVENTORY.items.map((item) => item.id)
const LEGACY_NAMES = INVENTORY.items.map((item) => item.name)

const EXPECT_OWNED_OLD = [
  'hair-short', // 180 金币，穿戴 hair
  'hat-beret', // 140 金币，未穿戴
  'ear-hoop', // 220 金币，未穿戴
  'mouth-smile', // 120 金币，穿戴 mouth
  'face-glasses', // 120 金旧版兼容，穿戴 glasses
  'beard-stache', // 140 金币，未穿戴
  'hair-buns', // 420 标价，集卡免费赠品 -> 0
  'hair-galaxy', // 成就件 -> 0
  'hat-graduate' // 420 标价，集卡免费赠品 -> 0
]
const EXPECT_NEW_OWNED = ['hat-paper-boat', 'cw2-ear-leaf']
const EXPECT_LAYERS = {
  hair: 'hair-short',
  glasses: 'face-glasses',
  mouth: 'mouth-smile',
  face: 'face-mark', // 未购买旧件，只清层不退
  mask: 'face-mask', // 未购买旧件，只清层不退
  headwear: 'hat-paper-boat',
  ear: 'cw2-ear-leaf'
}
const EXPECT_REFUND = 920
const EXPECT_COINS = 500 + EXPECT_REFUND
const EXPECT_LEDGER = {
  'beard-stache': 140,
  'ear-hoop': 220,
  'face-glasses': 120,
  'hair-buns': 0,
  'hair-galaxy': 0,
  'hair-short': 180,
  'hat-beret': 140,
  'hat-graduate': 0,
  'mouth-smile': 120
}
const EXPECT_OWNED_AFTER = [...EXPECT_NEW_OWNED].sort()
const OLD_SNAPSHOT = 'data:image/png;base64,T0xEX1NOQVBTSE9U'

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

function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b)
}

async function pauseHero(page) {
  await sleep(900)
  await page.evaluate(() => {
    const dbg = window.__xingya3d
    if (!dbg || !dbg.instances) return 0
    let paused = 0
    for (const stage of dbg.instances) {
      if (stage && !stage.renderOnDemand && stage.frame) {
        cancelAnimationFrame(stage.frame)
        stage.frame = 0
        paused += 1
      }
    }
    return paused
  }).catch(() => 0)
}

async function readModal(page) {
  return page.evaluate(() => {
    const candidates = Array.from(document.querySelectorAll('.uni-modal, uni-modal, [class*="uni-modal"]'))
    const modal = candidates.find((el) => el.getBoundingClientRect().height > 0) || null
    const text = document.body.innerText || ''
    const hasLegacyNotice = text.includes('旧件下架') && text.includes('已返还')
    if (!modal) {
      return { found: false, hasLegacyNotice, bodyHasOldModal: hasLegacyNotice }
    }
    const r = modal.getBoundingClientRect()
    const btns = Array.from(modal.querySelectorAll('button, .uni-modal__btn, [class*="uni-modal__btn"]')).map((el) => ({
      text: el.textContent.replace(/\s+/g, ' ').trim(),
      cls: String(el.className || ''),
      h: +el.getBoundingClientRect().height.toFixed(1)
    }))
    return {
      found: true,
      hasLegacyNotice,
      cls: String(modal.className || ''),
      text: modal.textContent.replace(/\s+/g, ' ').trim(),
      rect: { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
      title: modal.querySelector('.uni-modal__hd')?.textContent.trim() || null,
      content: modal.querySelector('.uni-modal__bd')?.textContent.replace(/\s+/g, ' ').trim() || null,
      btns
    }
  })
}

async function dismissLegacyModal(page) {
  await page.evaluate(() => {
    const modal = Array.from(document.querySelectorAll('.uni-modal, uni-modal, [class*="uni-modal"]')).find((el) => el.getBoundingClientRect().height > 0)
    if (!modal) return
    const btn = modal.querySelector('.uni-modal__btn_primary') || Array.from(modal.querySelectorAll('button, .uni-modal__btn, [class*="uni-modal__btn"]')).find((el) => /知道了|确定/.test(el.textContent || ''))
    if (btn) btn.click()
  })
  await page.waitForFunction(() => {
    const modal = Array.from(document.querySelectorAll('.uni-modal, uni-modal, [class*="uni-modal"]')).find((el) => el.getBoundingClientRect().height > 0)
    return !modal
  }, null, { timeout: 4000, polling: 50 }).catch(() => {})
  await sleep(300)
}

async function readUserState(page) {
  return page.evaluate(() => {
    const pinia = document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia
    const user = pinia?._s?.get('user')
    const outfits = user?.companionOutfits || {}
    const snapshot = (() => { try { const parsed = JSON.parse(localStorage.getItem('ste_look_snapshot_v1') || 'null'); return parsed && parsed.data ? parsed.data : null } catch (e) { return null } })()
    const imgSrcs = Array.from(document.querySelectorAll('img')).map((img) => img.getAttribute('src') || '').filter(Boolean)
    return {
      coins: Number(user?.coins) || 0,
      nickname: user?.nickname || '',
      totalAnswered: Number(user?.totalAnswered) || 0,
      owned: Array.isArray(outfits.owned) ? [...outfits.owned].sort() : [],
      layers: outfits.layers || {},
      ledger: outfits.legacyItemRefunds || {},
      outfitRefunds: outfits.outfitRefunds || {},
      snapshot: snapshot ? { sig: snapshot.sig || '', facePrefix: String(snapshot.face || '').slice(0, 64), hasStaleOld: JSON.stringify(snapshot).includes('T0xEX1NOQVBTSE9U') } : null,
      oldSnapshotImgUsed: imgSrcs.some((src) => src.includes('T0xEX1NOQVBTSE9U')),
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
    }
  })
}

async function main() {
  let server = null
  let browser = null
  const results = {}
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
      const context = await browser.newContext({
        viewport: { width: profile.width, height: profile.height },
        deviceScaleFactor: profile.dpr,
        isMobile: true,
        hasTouch: true,
        serviceWorkers: 'block',
        reducedMotion: 'reduce'
      })
      const page = await context.newPage()
      page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push({ step: 'console', text: msg.text().slice(0, 300) }) })
      page.on('pageerror', (err) => consoleErrors.push({ step: 'pageerror', text: String((err && err.message) || err).slice(0, 300) }))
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

      // 1) 新用户：不显示旧件迁移提示
      await step('fresh_user_no_notice', async () => {
        await page.goto(`${BASE}/?fresh=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
        await sleep(1600)
        const modal = await readModal(page)
        const state = await readUserState(page)
        return { modal, state: { coins: state.coins, owned: state.owned, ledger: state.ledger } }
      })

      // 2) 构造老存档（多件旧件/部分穿戴/部分未购/免费/成就），设置 r8 旧头像快照缓存
      await step('seed_old_save', async () => {
        const seeded = await page.evaluate(({ owned, layers }) => {
          const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
          const user = pinia._s.get('user')
          user.nickname = '老玩家'
          user.coins = 500
          // 低于任何成就门槛，避免启动时触发无关的新成就饰品发放，保证旧件退款断言确定
          user.totalAnswered = 12
          user.totalCorrect = 8
          user.companionOutfits = {
            owned: [...owned].sort(),
            wearing: '',
            wearingCharacter: '',
            illustrationRefunded: false,
            outfitRefunds: {},
            legacyItemRefunds: {},
            layers: { ...layers }
          }
          if (user.saveToStorage) user.saveToStorage()
          try { window.dispatchEvent(new Event('pagehide')) } catch (e) { /* 触发异步落盘 */ }
          let snapshotSet = false
          try {
            localStorage.setItem('ste_look_snapshot_v1', JSON.stringify({
              type: 'object',
              data: {
                sig: 'r8-collectible-wearables-b3|happy|legacy-old',
                face: 'data:image/png;base64,T0xEX1NOQVBTSE9U',
                bust: '',
                full: '',
                quiz: ''
              }
            }))
            snapshotSet = true
          } catch (e) { /* 忽略 */ }
          return {
            coins: user.coins,
            owned: user.companionOutfits.owned,
            layers: user.companionOutfits.layers,
            ledger: user.companionOutfits.legacyItemRefunds,
            snapshotSet
          }
        }, { owned: [...EXPECT_OWNED_OLD, ...EXPECT_NEW_OWNED], layers: EXPECT_LAYERS })
        await sleep(900)
        return seeded
      })

      // 3) 重载：App 启动迁移一次，弹汇总提示，逐件退款并清层
      await step('first_launch_migration', async () => {
        await page.goto(`${BASE}/?legacy=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
        await sleep(1800)
        const modal = await readModal(page)
        await shot('migration-modal')
        if (modal.found) await dismissLegacyModal(page)
        await sleep(400)
        const afterDismiss = await readModal(page)
        const state = await readUserState(page)
        return {
          modal,
          afterDismiss: { found: afterDismiss.found, hasLegacyNotice: afterDismiss.hasLegacyNotice },
          state,
          checks: {
            refunded: state.coins - 500,
            refundMatchesLedger: Object.values(state.ledger).reduce((s, v) => s + (Number(v) || 0), 0) === state.coins - 500,
            expectedCoins: state.coins === EXPECT_COINS,
            expectedOwned: sameJson(state.owned, EXPECT_OWNED_AFTER),
            expectedLedger: sameJson(state.ledger, EXPECT_LEDGER),
            oldLayersCleared: ['hair', 'glasses', 'mouth', 'face', 'mask'].every((slot) => (state.layers[slot] || '') === ''),
            newLayersKept: state.layers.headwear === 'hat-paper-boat' && state.layers.ear === 'cw2-ear-leaf',
            otherProgressKept: state.nickname === '老玩家' && state.totalAnswered === 12,
            docNoOverflow: state.doc.sw === state.doc.inner
          }
        }
      })

      // 4) 二次启动：不重复退款、不再弹窗
      await step('second_launch_idempotent', async () => {
        await page.goto(`${BASE}/?second=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
        await sleep(1800)
        const modal = await readModal(page)
        const state = await readUserState(page)
        await shot('second-launch')
        return {
          modal: { found: modal.found, hasLegacyNotice: modal.hasLegacyNotice },
          coins: state.coins,
          ledgerSum: Object.values(state.ledger).reduce((s, v) => s + (Number(v) || 0), 0),
          checks: {
            noModal: !modal.hasLegacyNotice,
            noDoubleRefund: state.coins === EXPECT_COINS,
            ledgerKept: sameJson(state.ledger, EXPECT_LEDGER),
            ownedKept: sameJson(state.owned, EXPECT_OWNED_AFTER)
          }
        }
      })

      // 5) 伙伴页 + 衣橱：旧件 0 残留；头像缓存 r9 重绘
      await step('companion_wardrobe_no_legacy', async () => {
        await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 })
        await sleep(1500)
        await pauseHero(page)
        await shot('companion-after')
        const compOverview = await page.evaluate(() => ({
          catNames: Array.from(document.querySelectorAll('.pw-cat-name')).map((el) => el.textContent.trim()),
          legacyCatCount: document.querySelectorAll('.pw-cat[data-category="legacy"]').length
        }))
        // 打开首个分类，核对伙伴货架商品卡也没有旧件
        await page.evaluate(() => { document.querySelector('.pw-cat')?.click() })
        await sleep(450)
        // 等待头像快照暖机重绘（r9）
        await page.waitForFunction(() => {
          try {
            const parsed = JSON.parse(localStorage.getItem('ste_look_snapshot_v1') || 'null')
            return Boolean(parsed && parsed.data && typeof parsed.data.sig === 'string' && parsed.data.sig.startsWith('r9-legacy-wardrobe-delist|'))
          } catch (e) { return false }
        }, null, { timeout: 8000, polling: 200 }).catch(() => {})
        await sleep(300)
        await shot('companion-avatar-redraw')
        return page.evaluate(({ legacyIds, legacyNames, compOverview }) => {
          const legacySet = new Set(legacyIds)
          const nameSet = new Set(legacyNames)
          const catNames = Array.from(document.querySelectorAll('.pw-cat-name')).map((el) => el.textContent.trim())
          const domIds = Array.from(document.querySelectorAll('[data-item-id]')).map((el) => el.getAttribute('data-item-id')).filter(Boolean)
          const cards = Array.from(document.querySelectorAll('.pw-card')).map((el) => ({ id: el.getAttribute('data-item-id'), name: el.querySelector('.pw-card-name')?.textContent.trim() || '' }))
          const leftoverIds = [...new Set([...domIds, ...cards.map((c) => c.id)].filter((id) => legacySet.has(id)))]
          const leftoverCardNames = cards.filter((c) => nameSet.has(c.name)).map((c) => c.name)
          const text = document.body.innerText || ''
          const snapshot = (() => { try { const parsed = JSON.parse(localStorage.getItem('ste_look_snapshot_v1') || 'null'); return parsed && parsed.data ? parsed.data : null } catch (e) { return null } })()
          const imgSrcs = Array.from(document.querySelectorAll('img')).map((img) => img.getAttribute('src') || '')
          const state = (() => {
            const pinia = document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia
            const u = pinia?._s?.get('user')
            return { layers: u?.companionOutfits?.layers || {}, owned: u?.companionOutfits?.owned || [] }
          })()
          return {
            catNames,
            overviewCatNames: compOverview.catNames,
            hasLegacyCategory: [...compOverview.catNames, ...catNames].some((n) => /旧款|旧件/.test(n)),
            hasLegacyText: text.includes('我的旧款'),
            legacyCatCount: compOverview.legacyCatCount + document.querySelectorAll('.pw-cat[data-category="legacy"]').length,
            leftoverIds,
            leftoverCardNames,
            cardCount: cards.length,
            state,
            snapshot: snapshot ? { sig: snapshot.sig || '', facePrefix: String(snapshot.face || '').slice(0, 48), hasStaleOld: JSON.stringify(snapshot).includes('T0xEX1NOQVBTSE9U') } : null,
            oldSnapshotImgUsed: imgSrcs.some((src) => src.includes('T0xEX1NOQVBTSE9U')),
            doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
          }
        }, { legacyIds: LEGACY_IDS, legacyNames: LEGACY_NAMES, compOverview })
      })

      // 6) 金币商店「伙伴单品」：旧件 0 残留、无「我的旧款」
      await step('coin_shop_partner_no_legacy', async () => {
        await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
        await sleep(300)
        await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
        await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
        await sleep(400)
        await page.evaluate(() => { document.querySelector('.shop-tab[data-tab="partner"]')?.click() })
        await sleep(500)
        const entryText = await page.evaluate(() => document.querySelector('[data-entry="partner-wardrobe"]')?.innerText.replace(/\s+/g, ' ').trim() || '')
        await page.evaluate(() => { document.querySelector('[data-entry="partner-wardrobe"]')?.click() })
        await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw')), null, { timeout: 8000, polling: 100 })
        await sleep(500)
        // 上次分类偏好可能把商店直接带到某个分类详情，先回到分类总览
        if (await page.evaluate(() => Boolean(document.querySelector('.shop-partner-view [data-action="back-categories"]')))) {
          await page.evaluate(() => { document.querySelector('.shop-partner-view [data-action="back-categories"]')?.click() })
          await sleep(350)
        }
        await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw-cat')), null, { timeout: 8000, polling: 100 })
        const shopOverview = await page.evaluate(() => ({
          catNames: Array.from(document.querySelectorAll('.shop-partner-view .pw-cat-name')).map((el) => el.textContent.trim()),
          catCount: document.querySelectorAll('.shop-partner-view .pw-cat').length,
          legacyCatCount: document.querySelectorAll('.shop-partner-view .pw-cat[data-category="legacy"]').length
        }))
        const catCountBeforeOpen = shopOverview.catCount
        await shot('shop-partner-overview')
        // 打开首个分类，核对商品卡中也没有旧件
        await page.evaluate(() => { document.querySelector('.shop-partner-view .pw-cat')?.click() })
        await sleep(500)
        await shot('shop-partner-after')
        return page.evaluate(({ legacyIds, legacyNames, entryText, catCountBeforeOpen, shopOverview }) => {
          const legacySet = new Set(legacyIds)
          const nameSet = new Set(legacyNames)
          const shop = document.querySelector('.shop-layer')
          const view = document.querySelector('.shop-partner-view')
          const scoped = view || shop || document
          const text = scoped.innerText || ''
          const catNames = Array.from(scoped.querySelectorAll('.pw-cat-name')).map((el) => el.textContent.trim())
          const domIds = Array.from(scoped.querySelectorAll('[data-item-id]')).map((el) => el.getAttribute('data-item-id')).filter(Boolean)
          const cards = Array.from(scoped.querySelectorAll('.pw-card')).map((el) => ({ id: el.getAttribute('data-item-id'), name: el.querySelector('.pw-card-name')?.textContent.trim() || '' }))
          const leftoverIds = [...new Set([...domIds, ...cards.map((c) => c.id)].filter((id) => legacySet.has(id)))]
          const leftoverCardNames = cards.filter((c) => nameSet.has(c.name)).map((c) => c.name)
          return {
            shopOpen: Boolean(shop),
            partnerViewOpen: Boolean(view),
            entryText,
            catCountBeforeOpen,
            overviewCatNames: shopOverview.catNames,
            activeTab: document.querySelector('.shop-tab.is-active')?.getAttribute('data-tab') || null,
            catNames,
            hasLegacyCategory: [...shopOverview.catNames, ...catNames].some((n) => /旧款|旧件/.test(n)),
            hasLegacyText: text.includes('我的旧款'),
            legacyCatCount: shopOverview.legacyCatCount + scoped.querySelectorAll('.pw-cat[data-category="legacy"]').length,
            leftoverIds,
            leftoverCardNames,
            cardCount: cards.length,
            doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
          }
        }, { legacyIds: LEGACY_IDS, legacyNames: LEGACY_NAMES, entryText, catCountBeforeOpen, shopOverview })
      })

      // 7) 答题页头像：使用清层后的 look 快照，不复用旧缓存
      await step('quiz_avatar_redraw', async () => {
        await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/game/game?mode=level&subject=history&levelId=1-1&chapter=${encodeURIComponent('第1课')}&volume=upper`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.story-overlay') || document.querySelector('.question-section')), null, { timeout: 12000, polling: 100 })
        if (await page.evaluate(() => Boolean(document.querySelector('.story-skip-btn')))) {
          await page.evaluate(() => { document.querySelector('.story-skip-btn')?.click() })
        }
        await page.waitForFunction(() => Boolean(document.querySelector('.question-section')), null, { timeout: 12000, polling: 100 }).catch(() => {})
        await sleep(1200)
        await pauseHero(page)
        await shot('quiz-avatar-after')
        return page.evaluate(() => {
          const pinia = document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia
          const u = pinia?._s?.get('user')
          const snapshot = (() => { try { const parsed = JSON.parse(localStorage.getItem('ste_look_snapshot_v1') || 'null'); return parsed && parsed.data ? parsed.data : null } catch (e) { return null } })()
          const imgSrcs = Array.from(document.querySelectorAll('img')).map((img) => img.getAttribute('src') || '')
          const text = document.body.innerText || ''
          return {
            questionVisible: Boolean(document.querySelector('.question-section')),
            oldSnapshotImgUsed: imgSrcs.some((src) => src.includes('T0xEX1NOQVBTSE9U')),
            snapshot: snapshot ? { sig: snapshot.sig || '', hasStaleOld: JSON.stringify(snapshot).includes('T0xEX1NOQVBTSE9U') } : null,
            layers: u?.companionOutfits?.layers || {},
            owned: u?.companionOutfits?.owned || [],
            doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
          }
        })
      })

      // 8) 模拟迁移中断重跑：账本已记 hair-short 180，但 owned/层仍残留旧件；不得二次退 hair-short
      await step('interrupted_rerun_no_double_refund', async () => {
        await page.evaluate(() => {
          const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
          const user = pinia._s.get('user')
          user.nickname = '老玩家'
          user.coins = 720 // 500 + 已记账的 hair-short 180
          user.companionOutfits = {
            owned: ['hair-short', 'ear-hoop', 'hat-paper-boat'].sort(),
            wearing: '',
            wearingCharacter: '',
            illustrationRefunded: false,
            outfitRefunds: {},
            legacyItemRefunds: { 'hair-short': 180 },
            layers: { hair: 'hair-short', headwear: 'hat-paper-boat' }
          }
          if (user.saveToStorage) user.saveToStorage()
          try { window.dispatchEvent(new Event('pagehide')) } catch (e) { /* 触发异步落盘 */ }
        })
        await sleep(900)
        await page.goto(`${BASE}/?partial=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
        await sleep(1800)
        const modal = await readModal(page)
        await shot('interrupted-rerun-modal')
        if (modal.found) await dismissLegacyModal(page)
        const state = await readUserState(page)
        return {
          modal: { found: modal.found, title: modal.title, content: modal.content },
          coins: state.coins,
          owned: state.owned,
          ledger: state.ledger,
          layers: { hair: state.layers.hair, headwear: state.layers.headwear },
          checks: {
            refundedOnlyEarHoops: state.coins === 940,
            hairShortNotRefundedTwice: state.ledger['hair-short'] === 180 && Object.values(state.ledger).reduce((s, v) => s + (Number(v) || 0), 0) === 400,
            earHoopsRefundedOnce: state.ledger['ear-hoop'] === 220,
            hairLayerCleared: state.layers.hair === '',
            newLayerKept: state.layers.headwear === 'hat-paper-boat',
            ownedCleaned: sameJson(state.owned, ['hat-paper-boat'])
          }
        }
      })

      const unexpectedErrors = consoleErrors.filter((e) => !/favicon|Failed to load resource/i.test(e.text || ''))
      results[profile.name] = {
        steps,
        consoleErrors,
        consoleErrorsUnexpected: unexpectedErrors,
        allOk: steps.every((s) => s.ok),
        docNoOverflow: steps.filter((s) => s.ok && s.value && s.value.doc).every((s) => {
          if (s.value.doc) return s.value.doc.sw === s.value.doc.inner
          if (s.value.state?.doc) return s.value.state.doc.sw === s.value.state.doc.inner
          return true
        })
      }
      console.log(`${profile.name} steps=${steps.filter((s) => s.ok).length}/${steps.length} consoleErrors=${consoleErrors.length} overflow=${results[profile.name].docNoOverflow ? 'none' : 'YES'}`)
      await context.close()
    }
    fs.writeFileSync(OUT, JSON.stringify(results, null, 1))
    console.log('WROTE', OUT)
  } finally {
    if (browser) await browser.close().catch(() => {})
    if (server) server.kill()
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
