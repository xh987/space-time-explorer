/**
 * beta.14 UI 审查修复 改前/改后同视口同状态截图 + 实测数值采集。
 * 用法：node reports/dev/xingya-beta14/capture-ui.mjs --site /tmp/baseline-h5 --tag before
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
const TAG = args.tag || 'before'
const ONLY = args.only || ''
const PORT = Number(args.port || 8981)
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, 'shots', TAG)
const OUT = path.join(__dirname, `metrics-${TAG}.json`)
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function todayStr() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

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

async function seed(page, cfg = {}) {
  await page.goto(`${BASE}/?seed=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
  await sleep(850)
  const today = todayStr()
  await page.evaluate(({ c, today }) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const game = pinia._s.get('game')
    const user = pinia._s.get('user')
    game.achievements = c.achievements || []
    game.achievementRewardPaid = []
    game.achievementItemRewardPaid = []
    game.achievementRewardVersion = 2
    game.challengeStars = {}
    game.completedChapters = []
    game.readEvents = []
    game.masteredQuestionIds = []
    game.questionStats = {}
    game.cardReview = {}
    user.nickname = c.nickname || '星芽同学'
    user.level = c.level ?? 3
    user.exp = c.exp ?? 180
    user.coins = c.coins ?? 260
    user.studyDays = c.studyDays ?? 12
    user.totalAnswered = c.totalAnswered ?? 128
    user.totalCorrect = c.totalCorrect ?? 96
    user.lastStudyDate = c.lastStudyDate === undefined ? null : c.lastStudyDate
    user.companionOutfits = c.outfits || { owned: ['history-glasses', 'top-robe'], layers: { glasses: 'history-glasses', top: 'top-robe' } }
    user.companionCollection = {
      owned: c.collectionOwned || [],
      fragments: c.fragments ?? 0,
      exclusive: c.exclusive || {},
      weekly: user.companionCollection?.weekly || {}
    }
    const mood = user.companionMood || {}
    user.companionMood = { ...mood, date: today, value: c.mood ?? 60, feeds: c.feeds ?? 0 }
    const exp = user.companionExpedition || {}
    user.companionExpedition = { ...exp, date: today, freeUsed: 0, paidUsed: 0 }
    user.companionExp = c.companionExp ?? 0
    user.companionLevel = c.companionLevel ?? 1
    if (game.saveToStorage) game.saveToStorage()
    if (user.saveToStorage) user.saveToStorage()
  }, { c: cfg, today })
  await sleep(350)
}

async function pauseHero(page) {
  // 等 3D 首帧渲染完再暂停，避免截到空白舞台
  await sleep(1000)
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

const results = {}
let server = null
let browser = null

try {
  server = await startServer()
  browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  const profiles = [
    { name: '430x932-dpr2', width: 430, height: 932, dpr: 2 },
    { name: '375x812-dpr2', width: 375, height: 812, dpr: 2 }
  ].filter((p) => !ONLY || p.name.includes(ONLY))

  for (const profile of profiles) {
    const context = await browser.newContext({ viewport: { width: profile.width, height: profile.height }, deviceScaleFactor: profile.dpr, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' })
    const page = await context.newPage()
    const consoleErrors = []
    page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 300)) })
    page.on('pageerror', (err) => consoleErrors.push(String(err && err.message || err).slice(0, 300)))
    const shot = async (name) => {
      await page.screenshot({ path: path.join(SHOTS, `${profile.name}-${name}.png`) })
    }
    const P = (results[profile.name] = { consoleErrors })

    // ---------- 首页 ----------
    try {
      await seed(page, { coins: 260, lastStudyDate: null, level: 3, exp: 180 })
      await page.goto(`${BASE}/?t=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.home') && document.querySelector('.four-card')), null, { timeout: 30000, polling: 100 })
      await sleep(300)
      await shot('home')
      P.home = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const box = (s) => {
          const el = q(s)
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
        }
        const cs = (s, props) => {
          const el = q(s)
          if (!el) return null
          const c = getComputedStyle(el)
          const out = {}
          props.forEach((p) => { out[p] = c[p] })
          return out
        }
        const taskGroup = q('.task-group')
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth, sh: document.documentElement.scrollHeight },
          userHeader: box('.user-header'),
          cta: box('.continue-cta'),
          fourCard: box('.four-card'),
          fourName: cs('.four-name', ['fontSize', 'lineHeight', 'color']),
          fourStatus: (() => {
            const el = q('.four-status')
            if (!el) return null
            const c = getComputedStyle(el)
            return { fontSize: c.fontSize, lineHeight: c.lineHeight, color: c.color, whiteSpace: c.whiteSpace, overflow: c.overflow, textOverflow: c.textOverflow, h: +el.getBoundingClientRect().height.toFixed(1), sh: el.scrollHeight }
          })(),
          allOpacity: getComputedStyle(q('.four-card')).opacity,
          companionEntry: box('.companion-entry'),
          atlasEntry: box('.atlas-entry'),
          collectRow: box('.collect-row'),
          collectTitle: cs('.collect-entry-title', ['fontSize', 'lineHeight', 'color']),
          collectDesc: cs('.collect-entry-desc', ['fontSize', 'lineHeight', 'color']),
          gridSection: box('.grid-section'),
          taskGroup: taskGroup ? { top: +(taskGroup.getBoundingClientRect().top + window.scrollY).toFixed(1), h: +taskGroup.getBoundingClientRect().height.toFixed(1) } : null,
          firstScreenBottom: window.innerHeight
        }
      })
    } catch (e) { P.homeError = String(e && e.message || e) }

    // ---------- 伙伴页顶部 / 衣橱 ----------
    try {
      const today = todayStr()
      await seed(page, { coins: 2000, lastStudyDate: today, feeds: 1, mood: 60, level: 3, exp: 180, collectionOwned: ['his-001'], fragments: 6 })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 })
      await pauseHero(page)
      await sleep(250)
      await shot('companion-top')
      P.companion = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const box = (s) => {
          const el = q(s)
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
        }
        const cs = (s, props) => {
          const el = q(s)
          if (!el) return null
          const c = getComputedStyle(el)
          const out = {}
          props.forEach((p) => { out[p] = c[p] })
          return out
        }
        const pw = q('.partner-wardrobe')
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth, sh: document.documentElement.scrollHeight },
          head: box('.companion-head'),
          hero: box('.companion-hero-wrap'),
          quick: box('.companion-quick'),
          vital: box('.companion-vital') || box('.companion-bars'),
          bars: box('.companion-bars'),
          actions: Array.from(document.querySelectorAll('.companion-action')).map((el) => {
            const r = el.getBoundingClientRect()
            const c = getComputedStyle(el)
            const t = el.querySelector('.companion-action-title')
            const s = el.querySelector('.companion-action-sub')
            return {
              box: { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
              opacity: c.opacity, bg: c.backgroundColor, border: c.borderTopColor,
              title: t ? { text: t.textContent, fontSize: getComputedStyle(t).fontSize, color: getComputedStyle(t).color } : null,
              sub: s ? { text: s.textContent, fontSize: getComputedStyle(s).fontSize, color: getComputedStyle(s).color } : null
            }
          }),
          tips: Array.from(document.querySelectorAll('.companion-tip')).map((el) => +el.getBoundingClientRect().height.toFixed(1)),
          wardrobeTop: pw ? +(pw.getBoundingClientRect().top + window.scrollY).toFixed(1) : null,
          collectionTop: (() => { const el = q('.collection-entry'); return el ? +(el.getBoundingClientRect().top + window.scrollY).toFixed(1) : null })(),
          stickyTitle: (() => { const el = q('.partner-sticky-title'); return el ? el.textContent.trim() : null })(),
          stickySub: (() => { const el = q('.partner-sticky-sub'); return el ? el.textContent.trim() : null })()
        }
      })

      // 衣橱总览
      await page.locator('.pw').scrollIntoViewIfNeeded()
      await sleep(200)
      await shot('wardrobe-overview')
      P.wardrobeOverview = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const box = (s) => {
          const el = q(s)
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight }
        }
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          root: box('.pw'),
          scroll: box('.pw-overview'),
          cats: document.querySelectorAll('.pw-cat').length,
          dock: box('.pw-dock')
        }
      })
      // 展开第一个分类
      await page.evaluate(() => { document.querySelector('.pw-cat')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll')), null, { timeout: 8000, polling: 50 })
      await sleep(300)
      await page.locator('.pw').scrollIntoViewIfNeeded()
      await sleep(150)
      await shot('wardrobe-detail')
      const detailMetrics = () => page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const box = (el) => {
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight }
        }
        const cs = (el, props) => {
          if (!el) return null
          const c = getComputedStyle(el)
          const o = {}
          props.forEach((p) => { o[p] = c[p] })
          return o
        }
        const root = q('.pw')
        const scroll = q('.pw-detail-scroll')
        const dock = q('.pw-dock')
        const cards = Array.from(document.querySelectorAll('.pw-card')).slice(0, 9).map((card) => {
          const cr = card.getBoundingClientRect()
          const main = card.querySelector('.pw-card-main')
          const art = card.querySelector('.pw-art')
          const name = card.querySelector('.pw-card-name')
          const sub = card.querySelector('.pw-card-sub')
          const price = card.querySelector('.pw-price')
          const action = card.querySelector('.pw-action')
          const press = card.querySelector('.pw-action text')
          return {
            rect: { x: +cr.x.toFixed(1), y: +cr.y.toFixed(1), w: +cr.width.toFixed(1), h: +cr.height.toFixed(1) },
            mainH: main ? +main.getBoundingClientRect().height.toFixed(1) : null,
            art: box(art),
            name: name ? { text: name.textContent.trim(), ...cs(name, ['fontSize', 'lineHeight', 'fontWeight', 'webkitLineClamp']), h: +name.getBoundingClientRect().height.toFixed(1), sh: name.scrollHeight } : null,
            sub: sub ? { text: sub.textContent.trim(), ...cs(sub, ['fontSize', 'lineHeight', 'color', 'whiteSpace', 'textOverflow', 'overflow']), h: +sub.getBoundingClientRect().height.toFixed(1), sh: sub.scrollHeight, sw: sub.scrollWidth, cw: sub.clientWidth } : null,
            price: price ? { text: price.textContent.trim(), ...cs(price, ['fontSize', 'fontWeight', 'color']), rect: box(price) } : null,
            priceText: price ? price.textContent.trim() : '',
            action: action ? { text: action.textContent.trim(), rect: box(action), ...cs(action, ['backgroundColor', 'color', 'fontSize']) } : null,
            pressFont: press ? cs(press, ['fontSize']).fontSize : null
          }
        })
        // 同排按钮底边
        const rows = {}
        cards.forEach((c) => { const key = Math.round(c.rect.y / 10); (rows[key] = rows[key] || []).push(c.action ? +(c.action.rect.y + c.action.rect.h).toFixed(1) : null) })
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          root: box(root),
          scroll: box(scroll),
          dock: dock ? { ...box(dock), padding: getComputedStyle(dock).padding, opacity: getComputedStyle(dock).opacity } : null,
          dockTitle: (() => { const el = q('.pw-dock-title'); return el ? { text: el.textContent.trim(), fontSize: getComputedStyle(el).fontSize } : null })(),
          dockSub: (() => { const el = q('.pw-dock-sub'); return el ? { text: el.textContent.trim(), fontSize: getComputedStyle(el).fontSize, rect: box(el) } : null })(),
          dockBtns: Array.from(document.querySelectorAll('.pw-dock .pw-dock-btn')).map((el) => ({ text: el.textContent.trim(), rect: box(el), font: getComputedStyle(el).fontSize, bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color })),
          cards,
          actionBottomRows: rows,
          cardsTotal: document.querySelectorAll('.pw-card').length,
          hasLoadMore: Boolean(q('.pw-more')),
          overflowX: document.documentElement.scrollWidth > window.innerWidth
        }
      })
      P.wardrobeDetail = await detailMetrics()
      // 试穿第一件未拥有商品
      const tryonClicked = await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('.pw-card[data-owned="false"] .pw-action'))
        const target = btns.find((b) => b.textContent.includes('试穿')) || btns[0]
        if (!target) return false
        target.click()
        return true
      })
      await sleep(350)
      await page.locator('.pw').scrollIntoViewIfNeeded()
      await sleep(150)
      await shot('wardrobe-tryon')
      P.wardrobeTryon = tryonClicked ? await detailMetrics() : null
      P.wardrobeTryonPreview = await page.evaluate(() => {
        const el = document.querySelector('.partner-sticky-info')
        const pre = document.querySelector('.partner-preview-meta')
        return {
          stickyTitle: document.querySelector('.partner-sticky-title')?.textContent.trim() || null,
          stickySub: document.querySelector('.partner-sticky-sub')?.textContent.trim() || null,
          previewMeta: pre ? pre.textContent.trim() : null,
          previewTitle: document.querySelector('.partner-preview-title')?.textContent.trim() || null
        }
      })

      // 试穿底部 dock 滚到可见（若还在下方）
      // 店铺内伙伴单品视图
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
      await sleep(250)
      await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 10000, polling: 100 })
      await sleep(300)
      await page.evaluate(() => { document.querySelector('.shop-partner-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw')), null, { timeout: 8000, polling: 100 })
      await sleep(400)
      await page.evaluate(() => {
        const cat = document.querySelector('.shop-partner-view .pw-cat')
        if (cat) cat.click()
      })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw-detail-scroll')), null, { timeout: 8000, polling: 50 })
      await sleep(300)
      await shot('wardrobe-shop-detail')
      P.wardrobeShop = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const box = (el) => {
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), sw: el.scrollWidth, cw: el.clientWidth }
        }
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          root: box(q('.shop-partner-view .pw')),
          scroll: (() => { const el = q('.shop-partner-view .pw-detail-scroll'); return el ? { ...box(el), sh: el.scrollHeight, ch: el.clientHeight, oy: getComputedStyle(el).overflowY } : null })(),
          cards: Array.from(document.querySelectorAll('.shop-partner-view .pw-card')).slice(0, 6).map((c) => ({ w: +c.getBoundingClientRect().width.toFixed(1), actionBottom: c.querySelector('.pw-action') ? +(c.querySelector('.pw-action').getBoundingClientRect().bottom).toFixed(1) : null, sub: c.querySelector('.pw-card-sub')?.textContent.trim() || '' }))
        }
      })
    } catch (e) { P.companionError = String(e && e.message || e) }

    // ---------- 伙伴页禁用态 ----------
    try {
      await seed(page, { coins: 0, lastStudyDate: null, feeds: 0, mood: 60 })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.companion-page')), null, { timeout: 30000, polling: 100 })
      await pauseHero(page)
      await sleep(300)
      await shot('companion-disabled')
      P.companionDisabled = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('.companion-action')).map((el) => {
          const c = getComputedStyle(el)
          const t = el.querySelector('.companion-action-title')
          const s = el.querySelector('.companion-action-sub')
          const ico = el.querySelector('.companion-action-icon')
          return {
            cls: el.className,
            opacity: c.opacity, bg: c.backgroundColor, border: c.borderTopColor,
            title: t ? { text: t.textContent.trim(), fontSize: getComputedStyle(t).fontSize, color: getComputedStyle(t).color } : null,
            sub: s ? { text: s.textContent.trim(), fontSize: getComputedStyle(s).fontSize, color: getComputedStyle(s).color } : null,
            icon: ico ? { opacity: getComputedStyle(ico).opacity, filter: getComputedStyle(ico).filter } : null,
            hasStudyLink: Boolean(el.querySelector('[data-action="go-study"]'))
          }
        })
      })
    } catch (e) { P.companionDisabledError = String(e && e.message || e) }

    // ---------- 个人页 + 金币商店 ----------
    try {
      await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12 })
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.user-card')), null, { timeout: 30000, polling: 100 })
      await sleep(350)
      await shot('profile')
      P.profile = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const box = (s) => {
          const el = q(s)
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
        }
        const cs = (s, props) => {
          const el = q(s)
          if (!el) return null
          const c = getComputedStyle(el)
          const o = {}
          props.forEach((p) => { o[p] = c[p] })
          return o
        }
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          userCard: box('.user-card'),
          avatar: box('.avatar'),
          titleCard: box('.title-card'),
          resourceCard: box('.resources-card'),
          firstMenu: box('.menu-section'),
          badges: Array.from(document.querySelectorAll('.menu-badge, .atlas-badge')).map((el) => {
            const r = el.getBoundingClientRect()
            return { cls: el.className, text: el.textContent.trim(), bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
          }).slice(0, 10),
          iconSlot: cs('.menu-icon-text', ['width', 'height', 'fontSize', 'lineHeight', 'backgroundColor']),
          menuText: cs('.menu-text', ['fontSize'])
        }
      })
      await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 10000, polling: 100 })
      await sleep(350)
      await shot('shop')
      P.shop = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const rows = Array.from(document.querySelectorAll('.shop-layer-scroll .shop-row')).slice(0, 12).map((row) => {
          const name = row.querySelector('.shop-row-name')
          const sub = row.querySelector('.shop-row-sub')
          const price = row.querySelector('.shop-row-price')
          const owned = row.querySelector('.shop-row-owned')
          const btn = row.querySelector('.shop-btn')
          const state = row.querySelector('.shop-btn-state')
          const earn = row.querySelector('.shop-row-earn')
          const r = row.getBoundingClientRect()
          const cs = (el, p) => el ? getComputedStyle(el)[p] : null
          return {
            name: name?.textContent.trim() || '',
            h: +r.height.toFixed(1),
            priceText: price?.textContent.replace(/\s+/g, ' ').trim() || null,
            ownedText: owned?.textContent.trim() || null,
            btnText: state?.textContent.trim() || btn?.textContent.trim() || '',
            btnBg: cs(btn, 'backgroundColor'),
            btnColor: cs(state || btn, 'color'),
            btnBorder: cs(btn, 'borderTopColor'),
            btnW: btn ? +btn.getBoundingClientRect().width.toFixed(1) : null,
            btnH: btn ? +btn.getBoundingClientRect().height.toFixed(1) : null,
            btnFont: cs(state || btn, 'fontSize'),
            earn: earn?.textContent.trim() || null,
            docSw: document.documentElement.scrollWidth
          }
        })
        return { doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, rows }
      })
    } catch (e) { P.profileError = String(e && e.message || e) }

    // ---------- 收藏页 + 详情 ----------
    try {
      await seed(page, { coins: 260, collectionOwned: ['his-001'], fragments: 5, exclusive: { 'his-002': 2 } })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell')), null, { timeout: 30000, polling: 100 })
      await sleep(400)
      await shot('collection-grid')
      P.collection = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const box = (s) => {
          const el = q(s)
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
        }
        const cells = Array.from(document.querySelectorAll('.collection-cell')).slice(0, 10).map((c) => ({
          locked: c.classList.contains('is-locked'),
          name: c.querySelector('.collection-name')?.textContent.trim() || '',
          rarity: c.querySelector('.collection-rarity')?.textContent.trim() || '',
          h: +c.getBoundingClientRect().height.toFixed(1),
          images: c.querySelectorAll('image, img, uni-image').length
        }))
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          head: box('.collection-head'),
          help: box('.collection-help-btn'),
          firstSection: box('.collection-section'),
          firstCell: box('.collection-cell'),
          cellH: +q('.collection-cell')?.getBoundingClientRect().height.toFixed(1) || null,
          cells,
          hintVisible: Boolean(q('.collection-hint')),
          foot: box('.collection-foot')
        }
      })
      // 已获得详情 his-001
      await page.evaluate(() => { document.querySelector('.collection-cell')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
      await sleep(500)
      await shot('collection-detail-owned')
      P.collectionOwnedDetail = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const box = (s) => {
          const el = q(s)
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
        }
        const cs = (s, props) => {
          const el = q(s)
          if (!el) return null
          const c = getComputedStyle(el)
          const o = {}
          props.forEach((p) => { o[p] = c[p] })
          return o
        }
        const card = box('.collection-detail-card')
        const intro = box('.collection-detail-intro')
        const rotor = cs('.cd-rotor', ['transform'])
        return {
          mask: box('.collection-mask'),
          detail: box('.collection-detail'),
          card,
          intro,
          gap: card && intro ? +(intro.y - (card.y + card.h)).toFixed(1) : null,
          rotor,
          name: cs('.cd-name', ['fontSize', 'lineHeight']),
          serial: cs('.cd-serial', ['fontSize', 'lineHeight']),
          introStyle: cs('.collection-detail-intro', ['fontSize', 'lineHeight']),
          close: box('.collection-detail-close'),
          liveStatus: q('.collection-live-status')?.textContent.trim() || null,
          liveHint: q('.collection-live-gesture')?.textContent.trim() || null
        }
      })
      // 关闭已获得详情
      await page.evaluate(() => { const c = document.querySelector('.collection-detail-close'); if (c) c.click(); else document.querySelector('.collection-mask')?.click() })
      await sleep(300)
      // 未获得详情 his-002
      await page.evaluate(() => { document.querySelectorAll('.collection-cell')[1]?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
      await sleep(400)
      await shot('collection-detail-locked')
      P.collectionLockedDetail = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const sd = q('.collection-detail')
        const box = (el) => {
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }
        }
        const buttons = Array.from(document.querySelectorAll('.collection-detail-actions .collection-detail-btn')).map((el) => {
          const c = getComputedStyle(el)
          return { text: el.textContent.trim(), bg: c.backgroundColor, color: c.color, opacity: c.opacity, h: +el.getBoundingClientRect().height.toFixed(1), rect: box(el) }
        })
        const links = Array.from(document.querySelectorAll('.collection-detail-link')).map((el) => ({ text: el.textContent.trim(), color: getComputedStyle(el).color }))
        return {
          className: sd?.className,
          cardClass: q('.collection-detail-card')?.className,
          topText: q('.cd-top')?.textContent.replace(/\s+/g, ' ').trim(),
          name: q('.cd-name')?.textContent.trim(),
          bottomText: q('.cd-bottom')?.textContent.replace(/\s+/g, ' ').trim(),
          intro: q('.collection-detail-intro')?.textContent.trim(),
          frags: q('.collection-detail-frags')?.textContent.replace(/\s+/g, ' ').trim(),
          fullText: sd?.textContent.replace(/\s+/g, ' ').trim().slice(0, 400),
          buttons,
          links,
          close: box(q('.collection-detail-close')),
          confirmPanel: Boolean(q('.exchange-panel'))
        }
      })
    } catch (e) { P.collectionError = String(e && e.message || e) }

    // ---------- 答题页 ----------
    try {
      await seed(page, { coins: 260 })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/game/game?mode=daily`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.question-section') || document.querySelector('.story-overlay') || document.querySelector('.option-item') || document.querySelector('.fill-input')), null, { timeout: 30000, polling: 100 })
      await sleep(300)
      // 剧情层：点开始/跳过
      for (let i = 0; i < 3; i += 1) {
        const hadStory = await page.evaluate(() => Boolean(document.querySelector('.story-overlay')))
        if (!hadStory) break
        await page.evaluate(() => {
          const btn = document.querySelector('.story-start-btn') || document.querySelector('.story-skip-btn') || document.querySelector('.story-actions button, .story-actions uni-button')
          if (btn) btn.click()
        })
        await sleep(500)
      }
      // 每日挑战混排选择/判断/填空：先作答进入下一题，直到遇到选择题再采集 Q02 选项规格
      for (let tries = 0; tries < 7; tries += 1) {
        const kind = await page.evaluate(() => {
          if (document.querySelector('.option-item')) return 'choice'
          if (document.querySelector('.judge-option')) return 'judge'
          if (document.querySelector('.fill-input input')) return 'fill'
          if (document.querySelector('.submit-btn')) return 'skip'
          return 'none'
        })
        if (kind === 'choice') break
        if (kind === 'none') { await sleep(400); continue }
        if (kind === 'fill') {
          await page.evaluate(() => {
            const input = document.querySelector('.fill-input input')
            if (input) {
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
              setter.call(input, '测试')
              input.dispatchEvent(new Event('input', { bubbles: true }))
            }
          })
          await sleep(100)
          await page.evaluate(() => { document.querySelector('.submit-btn')?.click() })
        } else if (kind === 'judge') {
          await page.evaluate(() => { document.querySelector('.judge-option')?.click() })
        } else {
          await page.evaluate(() => { document.querySelector('.submit-btn')?.click() })
        }
        await page.waitForFunction(() => Boolean(document.querySelector('.answer-footer .next-btn') || document.querySelector('.next-btn')), null, { timeout: 10000, polling: 100 })
        await sleep(350)
        await page.evaluate(() => { (document.querySelector('.answer-footer .next-btn') || document.querySelector('.next-btn'))?.click() })
        await sleep(900)
        await page.waitForFunction(() => Boolean(document.querySelector('.question-section') && !document.querySelector('.answer-footer')), null, { timeout: 10000, polling: 100 })
      }
      await page.waitForFunction(() => Boolean(document.querySelector('.option-item')), null, { timeout: 15000, polling: 100 })
      await sleep(400)
      await shot('game-question')
      const gameMetrics = () => page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const box = (s) => {
          const el = q(s)
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +(r.x + r.width).toFixed(1), bottom: +(r.y + r.height).toFixed(1) }
        }
        const navTitle = document.querySelector('.nav-title') || document.querySelector('uni-page-head .uni-page-head__title')
        const navBox = navTitle ? (() => { const r = navTitle.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +(r.x + r.width).toFixed(1) } })() : null
        const options = Array.from(document.querySelectorAll('.option-item')).map((el) => {
          const r = el.getBoundingClientRect()
          const c = getComputedStyle(el)
          const label = el.querySelector('.option-label')
          const lr = label ? label.getBoundingClientRect() : null
          const txt = el.querySelector('.option-text, .option-content, .option-main')
          const tr = txt ? txt.getBoundingClientRect() : null
          const tc = txt ? getComputedStyle(txt) : null
          return {
            rect: { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), bottom: +(r.y + r.height).toFixed(1) },
            radius: c.borderRadius, opacity: c.opacity, bg: c.backgroundColor,
            label: lr ? { w: +lr.width.toFixed(1), h: +lr.height.toFixed(1) } : null,
            text: tc ? { fontSize: tc.fontSize, whiteSpace: tc.whiteSpace, textOverflow: tc.textOverflow, overflow: tc.overflow, h: tr ? +tr.height.toFixed(1) : null, sh: txt.scrollHeight } : null
          }
        })
        const gaps = []
        for (let i = 1; i < options.length; i += 1) gaps.push(+(options[i].rect.y - options[i - 1].rect.bottom).toFixed(1))
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth, sh: document.documentElement.scrollHeight },
          navTitle: navBox,
          progress: box('.progress-section'),
          dock: box('.companion-dock'),
          line: box('.companion-line'),
          lineRow: box('.companion-line-row'),
          question: box('.question-section'),
          options,
          gaps,
          result: box('.result-section'),
          footer: box('.answer-footer'),
          footerPad: (() => { const el = q('.answer-footer'); return el ? getComputedStyle(el).padding : null })(),
          gamePadBottom: (() => { const el = q('.game'); return el ? getComputedStyle(el).paddingBottom : null })()
        }
      })
      P.gameQuestion = await gameMetrics()
      // 作答第一项
      await page.evaluate(() => { const el = document.querySelector('.option-item'); if (el) el.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.result-section') || document.querySelector('.game.has-result')), null, { timeout: 8000, polling: 100 })
      await sleep(600)
      await shot('game-feedback')
      P.gameFeedback = await gameMetrics()
    } catch (e) { P.gameError = String(e && e.message || e) }

    // ---------- 成就页 ----------
    try {
      await seed(page, { coins: 260 })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/achievements/achievements`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.weekly-entry') || document.querySelector('.panel') || document.querySelector('.series-card')), null, { timeout: 30000, polling: 100 })
      await sleep(500)
      // 关掉可能出现的解锁庆祝层
      for (let i = 0; i < 4; i += 1) {
        const closed = await page.evaluate(() => {
          const btns = Array.from(document.querySelectorAll('button, uni-button, .ach-celebrate-btn, .celebrate-btn, .unlock-btn, [role="button"]'))
          const b = btns.find((el) => /继续探索|下一个|全部收下|查看成就墙|稍后再看|关闭|逐个查看|一次带过/.test(el.textContent || ''))
          if (b) { b.click(); return true }
          return false
        })
        if (!closed) break
        await sleep(300)
      }
      await sleep(300)
      await shot('achievements')
      P.achievements = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)
        const cs = (s, props) => {
          const el = q(s)
          if (!el) return null
          const c = getComputedStyle(el)
          const o = {}
          props.forEach((p) => { o[p] = c[p] })
          return o
        }
        const fills = Array.from(document.querySelectorAll('.fill')).slice(0, 12).map((el) => ({ bg: getComputedStyle(el).backgroundColor, w: getComputedStyle(el).width, cls: el.className, inline: el.getAttribute('style') || '' }))
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          weekly: cs('.weekly-entry', ['borderRadius']),
          panel: cs('.panel', ['borderRadius', 'boxShadow', 'borderTopWidth']),
          seriesCard: cs('.series-card', ['borderRadius']),
          tile: cs('.tile', ['borderRadius']),
          filter: cs('.filter', ['borderRadius']),
          focusItem: cs('.focus-item', ['borderRadius']),
          fills
        }
      })
    } catch (e) { P.achievementsError = String(e && e.message || e) }

    await context.close()
  }
} finally {
  if (browser) await browser.close().catch(() => {})
  if (server) server.kill()
}

fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
console.log('WROTE', OUT)
for (const [name, val] of Object.entries(results)) {
  console.log(name, Object.keys(val).filter((k) => k !== 'consoleErrors').join(','), 'consoleErrors', (val.consoleErrors || []).length)
}
