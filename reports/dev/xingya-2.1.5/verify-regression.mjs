/**
 * 2.1.5 回归验收（beta.14 已修 22 条 + QA-B13-01）：430/375 × DPR2/DPR3 四档回归
 * + W01 衣橱滚到底末项不被 dock 遮挡 + S01 商店三态 + K05 DPR 缓冲 + K06 兑换确认层
 * + P01/P02/K02 等关键数值实测。输出 regression-results.json 与 regression-shots/。
 * 用法：node reports/dev/xingya-beta14/verify-regression.mjs [--site dist/build/h5]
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
const PORT = Number(args.port || 8986)
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, 'regression-shots')
const OUT = path.join(__dirname, 'regression-results.json')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const PROFILES = [
  { name: '430x932-dpr2', width: 430, height: 932, dpr: 2 },
  { name: '430x932-dpr3', width: 430, height: 932, dpr: 3 },
  { name: '375x812-dpr2', width: 375, height: 812, dpr: 2 },
  { name: '375x812-dpr3', width: 375, height: 812, dpr: 3 }
]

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
  await sleep(800)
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
    user.ownedBadges = c.ownedBadges || []
    user.activeBadge = c.activeBadge || ''
    user.ownedAvatars = c.ownedAvatars || []
    user.avatar = c.avatar || ''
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
  await sleep(300)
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

const steps = []
let currentStep = 'init'
async function step(profile, name, fn) {
  const t0 = Date.now()
  currentStep = name
  try {
    const value = await fn()
    steps.push({ profile: profile.name, step: name, ok: true, ms: Date.now() - t0, value })
    return value
  } catch (e) {
    const message = String(e && (e.stack || e.message) || e).slice(0, 600)
    steps.push({ profile: profile.name, step: name, ok: false, ms: Date.now() - t0, error: message })
    console.log(`[FAIL] ${profile.name} ${name}: ${message.split('\n')[0]}`)
    return null
  }
}

function toastProbe() {
  return (label) => {
    // H5 icon:'none' → .uni-sample-toast（fixed 节点）；icon toast → .uni-toast；容器 → uni-toast
    const toast = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast') || document.querySelector('uni-toast')
    if (!toast) return { label, found: false, text: '', visible: false }
    const r = toast.getBoundingClientRect()
    const c = getComputedStyle(toast)
    const cx = Math.min(window.innerWidth - 1, Math.max(0, r.left + r.width / 2))
    const cy = Math.min(window.innerHeight - 1, Math.max(0, r.top + r.height / 2))
    // uni toast 默认 pointer-events:none，elementFromPoint 会穿透；测量时临时打开以判断层叠顺序
    const touched = []
    let node = toast
    while (node && node !== document.body) {
      if (getComputedStyle(node).pointerEvents === 'none') {
        touched.push([node, node.style.pointerEvents])
        node.style.pointerEvents = 'auto'
      }
      node = node.parentElement
    }
    const top = r.width > 0 && r.height > 0 ? document.elementFromPoint(cx, cy) : null
    const topmost = Boolean(top && (top === toast || toast.contains(top) || top.contains(toast)))
    for (const [el, prev] of touched) el.style.pointerEvents = prev
    let ancestorZ = 0
    let cur = toast
    while (cur && cur !== document.body) {
      const z = parseInt(getComputedStyle(cur).zIndex, 10)
      if (Number.isFinite(z)) ancestorZ = Math.max(ancestorZ, z)
      cur = cur.parentElement
    }
    return {
      label,
      found: true,
      text: (toast.textContent || '').trim(),
      zIndex: c.zIndex,
      pointerEvents: c.pointerEvents,
      ancestorZ,
      rect: { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
      topTag: top ? `${top.tagName.toLowerCase()}.${String(top.className || '').split(/\s+/).join('.')}` : null,
      topmost,
      visible: r.width > 0 && r.height > 0 && Number(c.opacity) > 0 && c.display !== 'none' && c.visibility !== 'hidden' && topmost,
      modalOpen: Boolean(document.querySelector('.pw-modal-mask, .shop-layer, .shop-partner-view, .collection-mask')),
      overlayZ: Array.from(document.querySelectorAll('.pw-modal-mask, .shop-layer-mask, .collection-mask, .exchange-mask, .companion-rules-mask, .collection-rules-mask'))
        .map((el) => parseInt(getComputedStyle(el).zIndex, 10) || 0),
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
    }
  }
}

async function waitToast(page) {
  await page.waitForFunction(() => {
    const el = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast')
    if (!el) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && (el.textContent || '').trim().length > 0
  }, null, { timeout: 4000, polling: 50 })
  await sleep(120)
}

async function closeAnyDetail(page) {
  await page.evaluate(() => {
    const btn = document.querySelector('.pw-detail-actions [data-action="close-detail"]') || document.querySelector('.pw-detail-close')
    if (btn) btn.click()
  })
  await sleep(220)
}

async function collectPageHealth(page) {
  return page.evaluate(() => ({
    doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth, sh: document.documentElement.scrollHeight },
    overflow: document.documentElement.scrollWidth - window.innerWidth
  }))
}

const results = {}
let server = null
let browser = null
try {
  server = await startServer()
  browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  for (const profile of PROFILES) {
    console.log(`\n=== ${profile.name} ===`)
    const context = await browser.newContext({
      viewport: { width: profile.width, height: profile.height },
      deviceScaleFactor: profile.dpr,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
      reducedMotion: 'reduce'
    })
    const page = await context.newPage()
    const consoleErrors = []
    page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push({ step: currentStep, text: msg.text().slice(0, 300) }) })
    page.on('pageerror', (err) => consoleErrors.push({ step: currentStep, text: String(err && err.message || err).slice(0, 300) }))
    const shot = async (name) => page.screenshot({ path: path.join(SHOTS, `${profile.name}-${name}.png`) })
    const probe = toastProbe()

    // 1) 首页回归
    await step(profile, 'home', async () => {
      await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12 })
      await page.goto(`${BASE}/?t=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.home') && document.querySelector('.four-card')), null, { timeout: 30000, polling: 100 })
      await sleep(300)
      const health = await collectPageHealth(page)
      const m = await page.evaluate(() => {
        const cs = (s, p) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : null }
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        return {
          taskTop: rect('.task-group')?.y,
          collect: rect('.collect-row'),
          collectTitle: cs('.collect-entry-title', 'fontSize'),
          collectDesc: cs('.collect-entry-desc', 'fontSize'),
          fourName: cs('.four-name', 'fontSize'),
          fourStatus: cs('.four-status', 'fontSize'),
          fourStatusH: rect('.four-status')?.h,
          allOpacity: cs('.four-card.all .four-item', 'opacity'),
          entries: document.querySelectorAll('.collect-entry').length
        }
      })
      return { ...health, ...m }
    })

    // 2) 伙伴页 + 衣橱 W01/W02/W03
    await step(profile, 'companion+wardrobe', async () => {
      await seed(page, { coins: 260, mood: 60, feeds: 0, lastStudyDate: null })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 })
      await pauseHero(page)
      await sleep(200)
      // 规则弹层：能开能关
      await page.evaluate(() => { document.querySelector('.companion-rule-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.companion-rules-mask')), null, { timeout: 3000, polling: 50 })
      const rulesText = await page.evaluate(() => (document.querySelector('.companion-rules-mask')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160))
      await page.evaluate(() => { document.querySelector('[data-action="close-rules"]')?.click() })
      await sleep(200)
      const comp = await page.evaluate(() => {
        const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const hero = document.querySelector('.companion-hero-wrap')
        const actions = Array.from(document.querySelectorAll('.companion-action')).map((el) => {
          const t = el.querySelector('.companion-action-title')
          const s = el.querySelector('.companion-action-sub')
          const link = el.querySelector('.companion-action-link')
          const head = el.querySelector('.companion-action-head')
          return {
            cls: el.className,
            rect: rect(el),
            opacity: getComputedStyle(el).opacity,
            bg: getComputedStyle(el).backgroundColor,
            titleColor: t ? getComputedStyle(t).color : null,
            subColor: s ? getComputedStyle(s).color : null,
            headOverflow: head ? head.scrollWidth - head.clientWidth : null,
            linkText: link ? link.textContent.trim() : null,
            linkVisible: link ? link.getBoundingClientRect().width > 0 : false
          }
        })
        const heroStatus = document.querySelector('.companion-hero-status')
        const heroTag = document.querySelector('.companion-hero-tag')
        const overlap = heroStatus && heroTag ? (() => {
          const a = heroStatus.getBoundingClientRect(); const b = heroTag.getBoundingClientRect()
          return !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)
        })() : false
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          hero: rect(hero),
          heroWrapHeight: hero ? getComputedStyle(hero).height : null,
          heroOverlap: overlap,
          quick: rect(document.querySelector('.companion-quick')),
          quickCount: document.querySelectorAll('.companion-quick-item').length,
          vital: rect(document.querySelector('.companion-vital')),
          actions,
          wardrobeTop: (() => { const el = document.querySelector('.partner-wardrobe'); return el ? +(el.getBoundingClientRect().top + window.scrollY).toFixed(1) : null })(),
          tips: document.querySelectorAll('.companion-tip').length
        }
      })

      // 衣橱总览 → 展开第一个分类 → 加载全部 → 选一件试穿
      await page.locator('.pw').scrollIntoViewIfNeeded()
      await sleep(150)
      await page.evaluate(() => { document.querySelector('.pw-cat')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll')), null, { timeout: 8000, polling: 50 })
      await sleep(300)
      for (let i = 0; i < 6; i += 1) {
        const more = await page.evaluate(() => {
          const btn = document.querySelector('.pw-more')
          if (btn) { btn.click(); return true }
          return false
        })
        if (!more) break
        await sleep(300)
      }
      const cardsMeta = await page.evaluate(() => {
        const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const cards = Array.from(document.querySelectorAll('.pw-card')).map((c) => {
          const name = c.querySelector('.pw-card-name')
          const sub = c.querySelector('.pw-card-sub')
          const action = c.querySelector('.pw-action')
          return {
            state: c.getAttribute('data-state'),
            name: name ? name.textContent.trim() : '',
            nameFont: name ? getComputedStyle(name).fontSize : null,
            nameLh: name ? getComputedStyle(name).lineHeight : null,
            nameH: name ? +name.getBoundingClientRect().height.toFixed(1) : null,
            subFont: sub ? getComputedStyle(sub).fontSize : null,
            subOverflow: sub ? sub.scrollWidth - sub.clientWidth : null,
            actionH: action ? +action.getBoundingClientRect().height.toFixed(1) : null,
            actionText: action ? action.textContent.trim() : ''
          }
        })
        const heads = Array.from(document.querySelectorAll('.pw-card')).slice(0, 6).map((c) => ({ rect: rect(c), actionBottom: c.querySelector('.pw-action') ? +c.querySelector('.pw-action').getBoundingClientRect().bottom.toFixed(1) : null }))
        const art = document.querySelector('.pw-art')
        return { count: cards.length, cards: cards.slice(0, 10), heads, artRatio: art ? +(art.getBoundingClientRect().width / art.getBoundingClientRect().height).toFixed(2) : null }
      })
      // 选一件金币件试穿
      const picked = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('.pw-card'))
        const c = cards.find((card) => card.getAttribute('data-state') === 'coins' && card.querySelector('.pw-action'))
        if (!c) return false
        const btn = c.querySelector('.pw-action')
        btn.click()
        return { name: c.querySelector('.pw-card-name')?.textContent.trim(), action: btn.textContent.trim() }
      })
      await sleep(400)
      const dock = await page.evaluate(() => {
        const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), sw: el.scrollWidth, cw: el.clientWidth } }
        const dockEl = document.querySelector('.pw-dock')
        const sub = document.querySelector('.pw-dock-sub')
        const btns = Array.from(document.querySelectorAll('.pw-dock-btn')).map((b) => ({ text: b.textContent.trim(), rect: rect(b), bg: getComputedStyle(b).backgroundColor, color: getComputedStyle(b).color, dataDisabled: b.getAttribute('data-disabled') }))
        return {
          dock: rect(dockEl),
          title: document.querySelector('.pw-dock-title')?.textContent.trim(),
          total: document.querySelector('.pw-dock-total')?.textContent.trim(),
          sub: sub ? { text: sub.textContent.trim(), sw: sub.scrollWidth, cw: sub.clientWidth, overflow: sub.scrollWidth - sub.clientWidth } : null,
          btns,
          stickyTitle: document.querySelector('.partner-sticky-title')?.textContent.trim(),
          stickySub: document.querySelector('.partner-sticky-sub')?.textContent.trim(),
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      // W01：滚到衣橱最后一排靠近吸底 dock 的位置（dock 吸附在视口底部），
      // 检查最后一排价格/按钮完整位于 dock 上方、不被遮挡
      await page.evaluate(() => window.scrollTo(0, 0))
      await sleep(200)
      const bottom = await page.evaluate(async () => {
        const cards = Array.from(document.querySelectorAll('.pw-card'))
        const last = cards[cards.length - 1]
        const dock = document.querySelector('.pw-dock')
        const lastDocBottom = last.getBoundingClientRect().bottom + window.scrollY
        const dockH = dock ? dock.getBoundingClientRect().height : 0
        const target = Math.max(0, lastDocBottom - (window.innerHeight - dockH - 24))
        window.scrollTo(0, target)
        await new Promise((r) => setTimeout(r, 350))
        const lr = last.getBoundingClientRect()
        const dr = dock.getBoundingClientRect()
        const lastAction = last.querySelector('.pw-action')
        const ar = lastAction ? lastAction.getBoundingClientRect() : null
        return {
          scrollY: +window.scrollY.toFixed(1),
          targetY: +target.toFixed(1),
          scrollHeight: document.documentElement.scrollHeight,
          lastCard: { top: +lr.top.toFixed(1), bottom: +lr.bottom.toFixed(1), h: +lr.height.toFixed(1) },
          lastAction: ar ? { top: +ar.top.toFixed(1), bottom: +ar.bottom.toFixed(1), h: +ar.height.toFixed(1) } : null,
          dock: { top: +dr.top.toFixed(1), bottom: +dr.bottom.toFixed(1), h: +dr.height.toFixed(1) },
          dockAtViewportBottom: Math.abs(dr.bottom - window.innerHeight) < 1.5,
          lastActionVisibleAboveDock: ar ? ar.bottom <= dr.top + 0.5 : false,
          lastCardAboveDock: lr.bottom <= dr.top + 0.5,
          gapAboveDock: +(dr.top - lr.bottom).toFixed(1),
          cardInViewport: lr.top >= 0 && lr.bottom <= window.innerHeight && (ar ? ar.top >= 0 && ar.bottom <= dr.top : false),
          viewport: window.innerHeight,
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      return { rulesText, comp, cardsMeta, picked, dock, bottom }
    })

    // 3) 伙伴页禁用态
    await step(profile, 'companion-disabled', async () => {
      await seed(page, { coins: 0, lastStudyDate: null, feeds: 0, mood: 60 })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.companion-page')), null, { timeout: 30000, polling: 100 })
      await pauseHero(page)
      await sleep(150)
      return page.evaluate(() => {
        const out = Array.from(document.querySelectorAll('.companion-action')).map((el) => {
          const t = el.querySelector('.companion-action-title')
          const s = el.querySelector('.companion-action-sub')
          const link = el.querySelector('.companion-action-link')
          const ico = el.querySelector('.companion-action-icon')
          const head = el.querySelector('.companion-action-head')
          return {
            rect: (() => { const r = el.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } })(),
            opacity: getComputedStyle(el).opacity,
            bg: getComputedStyle(el).backgroundColor,
            border: getComputedStyle(el).borderTopColor,
            title: t ? { text: t.textContent.trim(), color: getComputedStyle(t).color, font: getComputedStyle(t).fontSize } : null,
            sub: s ? { text: s.textContent.trim(), color: getComputedStyle(s).color, font: getComputedStyle(s).fontSize } : null,
            icon: ico ? { opacity: getComputedStyle(ico).opacity, filter: getComputedStyle(ico).filter } : null,
            link: link ? { text: link.textContent.trim(), visible: link.getBoundingClientRect().width > 0, color: getComputedStyle(link).color } : null,
            headOverflow: head ? head.scrollWidth - head.clientWidth : null
          }
        })
        return { actions: out, doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth } }
      })
    })

    // 4) 个人页 + S01 商店三态
    await step(profile, 'profile+shop', async () => {
      await seed(page, { coins: 100, level: 3, exp: 180, studyDays: 12 })
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
      await sleep(300)
      const prof = await page.evaluate(() => {
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const badges = Array.from(document.querySelectorAll('.menu-badge')).map((el) => ({ text: el.textContent.trim(), bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color }))
        const redZero = badges.some((b) => b.text === '0' && /rgb\((185, 28, 28|220, 38, 38)\)/.test(b.bg))
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          userCard: rect('.user-card'),
          titleCard: rect('.title-card'),
          resourceCard: rect('.resources-card'),
          firstMenu: rect('.menu-section'),
          headerBlockBottom: rect('.resources-card') ? +(rect('.resources-card').y + rect('.resources-card').h).toFixed(1) : null,
          avatar: rect('.avatar'),
          titleOverlap: (() => { const u = rect('.user-card'); const t = rect('.title-card'); return u && t ? +(u.y + u.h - t.y).toFixed(1) : null })(),
          badges,
          redZero,
          menuIcon: (() => { const el = document.querySelector('.menu-icon-text'); return el ? { w: getComputedStyle(el).width, h: getComputedStyle(el).height, lh: getComputedStyle(el).lineHeight } : null })(),
          menuText: (() => { const el = document.querySelector('.menu-text'); return el ? getComputedStyle(el).fontSize : null })()
        }
      })
      // S01 不足态：coins 100 → 80 可买 / 120 差20 / 180 差80
      await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
      await sleep(350)
      const shopPoor = await page.evaluate(() => {
        const rows = Array.from(document.querySelectorAll('.shop-row')).slice(0, 3).map((row) => {
          const btn = row.querySelector('.shop-btn')
          const state = row.querySelector('.shop-btn-state')
          const earn = row.querySelector('.shop-row-earn')
          const c = btn ? getComputedStyle(btn) : null
          const sc = state ? getComputedStyle(state) : null
          return {
            name: row.querySelector('.shop-row-name')?.textContent.trim(),
            h: +row.getBoundingClientRect().height.toFixed(1),
            btnText: state ? state.textContent.trim() : '',
            cls: btn ? btn.className : '',
            bg: c ? c.backgroundColor : null,
            border: c ? c.borderTopColor : null,
            color: sc ? sc.color : null,
            hBtn: btn ? +btn.getBoundingClientRect().height.toFixed(1) : null,
            earn: earn ? { text: earn.textContent.trim(), color: getComputedStyle(earn).color, font: getComputedStyle(earn).fontSize } : null,
            oldPrice: Boolean(row.querySelector('.shop-row-price')),
            oldOwned: Boolean(row.querySelector('.shop-row-owned'))
          }
        })
        return { rows, doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth } }
      })
      // 点“去赚金币” → 关闭商店并切回首页
      await page.evaluate(() => { document.querySelector('.shop-row-earn')?.click() })
      await sleep(700)
      const earnNav = await page.evaluate(() => ({
        hash: location.hash,
        shopOpen: Boolean(document.querySelector('.shop-layer')),
        homeVisible: Boolean(document.querySelector('.home'))
      }))

      // 已拥有 + 使用中
      await seed(page, { coins: 260, ownedBadges: ['badge_castle'], activeBadge: 'badge_castle' })
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
      await sleep(250)
      await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
      await sleep(300)
      const shopOwnedActive = await page.evaluate(() => {
        const row = document.querySelector('.shop-row')
        const btn = row?.querySelector('.shop-btn')
        const state = row?.querySelector('.shop-btn-state')
        return {
          name: row?.querySelector('.shop-row-name')?.textContent.trim(),
          text: state?.textContent.trim(),
          cls: btn?.className,
          bg: btn ? getComputedStyle(btn).backgroundColor : null,
          color: state ? getComputedStyle(state).color : null,
          earn: Boolean(row?.querySelector('.shop-row-earn'))
        }
      })
      // 已拥有未佩戴（activeBadge 空）
      await seed(page, { coins: 260, ownedBadges: ['badge_castle'], activeBadge: '' })
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
      await sleep(250)
      await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
      await sleep(300)
      const shopOwnedIdle = await page.evaluate(() => {
        const row = document.querySelector('.shop-row')
        const btn = row?.querySelector('.shop-btn')
        const state = row?.querySelector('.shop-btn-state')
        return { name: row?.querySelector('.shop-row-name')?.textContent.trim(), text: state?.textContent.trim(), cls: btn?.className, earn: Boolean(row?.querySelector('.shop-row-earn')) }
      })
      return { prof, shopPoor, earnNav, shopOwnedActive, shopOwnedIdle }
    })

    // 5) 收藏：网格 K01/K02 + 已获得详情 K04/K05（DPR 缓冲）
    await step(profile, 'collection+live3d', async () => {
      await seed(page, { coins: 260, collectionOwned: ['his-001'], fragments: 5, exclusive: { 'his-002': 2 } })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell')), null, { timeout: 30000, polling: 100 })
      await sleep(400)
      const grid = await page.evaluate(() => {
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const cells = Array.from(document.querySelectorAll('.collection-cell')).slice(0, 3).map((c) => ({
          locked: c.classList.contains('is-locked'),
          name: c.querySelector('.collection-name')?.textContent.trim(),
          rarity: c.querySelector('.collection-rarity')?.textContent.trim(),
          imgs: c.querySelectorAll('image, img, uni-image').length,
          h: +c.getBoundingClientRect().height.toFixed(1)
        }))
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          head: rect('.collection-head'),
          firstSection: rect('.collection-section'),
          firstCell: rect('.collection-cell'),
          cells,
          hint: Boolean(document.querySelector('.collection-hint')),
          foot: Boolean(document.querySelector('.collection-foot'))
        }
      })
      // 已获得详情 + 实时 3D
      await page.evaluate(() => { document.querySelector('.collection-cell')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
      await sleep(500)
      // 等 3D ready（最多 8s），失败也记录状态
      let liveState = 'idle'
      try {
        await page.waitForFunction(() => {
          const chip = document.querySelector('.collection-live-chip')
          return chip && (chip.classList.contains('is-ready') || chip.classList.contains('is-retry'))
        }, null, { timeout: 9000, polling: 100 })
        liveState = await page.evaluate(() => {
          const chip = document.querySelector('.collection-live-chip')
          return chip ? (chip.classList.contains('is-ready') ? 'ready' : 'failed') : 'none'
        })
      } catch (e) { liveState = 'timeout' }
      await sleep(200)
      if (profile.name.includes('dpr3') || profile.name.includes('375')) await shot('collection-owned-detail')
      const ownedDetail = await page.evaluate(() => {
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const canvas = document.querySelector('.collection-live-slot canvas')
        const slot = document.querySelector('.collection-live-slot')
        const sr = slot ? slot.getBoundingClientRect() : null
        const cr = canvas ? canvas.getBoundingClientRect() : null
        const cs = (s) => { const el = document.querySelector(s); return el ? getComputedStyle(el) : null }
        const card = rect('.collection-detail-card')
        const intro = rect('.collection-detail-intro')
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          card,
          intro,
          gap: card && intro ? +(intro.y - (card.y + card.h)).toFixed(1) : null,
          rotor: cs('.cd-rotor')?.transform,
          nameFont: cs('.cd-name')?.fontSize,
          serialFont: cs('.cd-serial')?.fontSize,
          introFont: cs('.collection-detail-intro')?.fontSize,
          close: rect('.collection-detail-close'),
          liveStatus: document.querySelector('.collection-live-status')?.textContent.trim() || null,
          liveHint: document.querySelector('.collection-live-gesture')?.textContent.trim() || null,
          dpr: window.devicePixelRatio,
          canvas: canvas ? { width: canvas.width, height: canvas.height, css: cr ? { w: +cr.width.toFixed(1), h: +cr.height.toFixed(1) } : null } : null,
          slotCss: sr ? { w: +sr.width.toFixed(1), h: +sr.height.toFixed(1) } : null,
          bufferExpected: sr ? { w: Math.round(Math.round(sr.width) * Math.min(Math.max(window.devicePixelRatio || 1, 1), 3)), h: Math.round(Math.round(sr.height) * Math.min(Math.max(window.devicePixelRatio || 1, 1), 3)) } : null,
          canvasFillsSlot: canvas && sr && cr ? Math.abs(cr.width - sr.width) < 1.5 && Math.abs(cr.height - sr.height) < 1.5 : false
        }
      })
      // 触摸旋转/缩放手势（pointer 事件）后仍 ready、无报错
      const gesture = await page.evaluate(() => {
        const slot = document.querySelector('.collection-live-slot')
        if (!slot) return { ran: false }
        const r = slot.getBoundingClientRect()
        const cx = r.left + r.width / 2
        const cy = r.top + r.height / 2
        const fire = (type, id, x, y) => slot.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, isPrimary: id === 1, buttons: 1 }))
        fire('pointerdown', 1, cx, cy)
        fire('pointermove', 1, cx + 40, cy + 12)
        fire('pointerup', 1, cx + 40, cy + 12)
        return { ran: true, touchAction: slot.style.touchAction, cursor: getComputedStyle(slot).cursor }
      })
      await page.evaluate(() => { document.querySelector('.collection-detail-close')?.click() })
      await sleep(300)

      // 未获得详情：K02 隐私 + K06 兑换确认层
      await page.evaluate(() => { document.querySelectorAll('.collection-cell')[1]?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
      await sleep(400)
      const lockedDetail = await page.evaluate(() => {
        const sd = document.querySelector('.collection-detail')
        const text = (sd?.textContent || '').replace(/\s+/g, ' ').trim()
        const imgs = sd ? sd.querySelectorAll('.cd-face image, .cd-face img, .collection-detail-img img, .collection-detail-img uni-image').length : -1
        const btns = Array.from(document.querySelectorAll('.collection-detail-actions .collection-detail-btn')).map((el) => ({ text: el.textContent.trim(), h: +el.getBoundingClientRect().height.toFixed(1), radius: getComputedStyle(el).borderRadius, bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color }))
        const links = Array.from(document.querySelectorAll('.collection-detail-link')).map((el) => el.textContent.trim())
        const canvas = Boolean(sd?.querySelector('canvas'))
        return {
          text, imgs, btns, links, canvas,
          hasRarity: /◆\s*(普通|稀有|史诗|传说|神话)/.test(text),
          hasSerial: /NO\.\s*\??|NO\.\s+[A-Z0-9]/i.test(text),
          hasCost: /\b(24|72)\b|专属兑换|通用兑换/.test(text),
          fragmentText: document.querySelector('.collection-detail-frags')?.textContent.replace(/\s+/g, ' ').trim(),
          close: (() => { const el = document.querySelector('.collection-detail-close'); if (!el) return null; const r = el.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } })(),
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      // 0 专属残片：打开兑换确认层 → 说明 + 按钮可读；点确认触发 toast 且 toast 可见
      await page.evaluate(() => { document.querySelector('[data-action="exchange-exclusive"]')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.exchange-panel')), null, { timeout: 3000, polling: 50 })
      await sleep(200)
      if (profile.name === '430x932-dpr2' || profile.name === '375x812-dpr2') await shot('k06-exchange-short')
      const confirmShort = await page.evaluate(() => {
        const panel = document.querySelector('.exchange-panel')
        const btn = panel?.querySelector('.exchange-confirm')
        const c = btn ? getComputedStyle(btn) : null
        return {
          title: panel?.querySelector('.exchange-title')?.textContent.trim(),
          desc: panel?.querySelector('.exchange-desc')?.textContent.trim(),
          label: btn?.textContent.trim(),
          cls: btn?.className,
          bg: c?.backgroundColor,
          color: c?.color,
          opacity: c?.opacity,
          h: btn ? +btn.getBoundingClientRect().height.toFixed(1) : null,
          radius: c?.borderRadius
        }
      })
      await page.evaluate(() => { document.querySelector('.exchange-confirm')?.click() })
      await waitToast(page)
      if (profile.name === '430x932-dpr2' || profile.name === '375x812-dpr2') await shot('qa-collection-exchange-toast')
      const qaCollectionToast = await page.evaluate(probe, 'collection-exchange-short')
      // 关闭确认层与详情
      await page.evaluate(() => { document.querySelector('[data-action="exchange-cancel"]')?.click() })
      await sleep(150)
      await page.evaluate(() => { document.querySelector('.collection-detail-close')?.click() })
      await sleep(300)

      // 残片足够：确认层按钮变“确认兑换”，确认后真正兑换并可见 toast
      await seed(page, { coins: 260, collectionOwned: ['his-001'], fragments: 0, exclusive: { 'his-002': 24 } })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell')), null, { timeout: 30000, polling: 100 })
      await sleep(350)
      await page.evaluate(() => { document.querySelectorAll('.collection-cell')[1]?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
      await sleep(350)
      await page.evaluate(() => { document.querySelector('[data-action="exchange-exclusive"]')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.exchange-panel')), null, { timeout: 3000, polling: 50 })
      await sleep(180)
      const confirmEnough = await page.evaluate(() => {
        const panel = document.querySelector('.exchange-panel')
        const btn = panel?.querySelector('.exchange-confirm')
        return { desc: panel?.querySelector('.exchange-desc')?.textContent.trim(), label: btn?.textContent.trim(), cls: btn?.className, bg: btn ? getComputedStyle(btn).backgroundColor : null }
      })
      await page.evaluate(() => { document.querySelector('.exchange-confirm')?.click() })
      await waitToast(page)
      const qaExchangeSuccess = await page.evaluate(probe, 'collection-exchange-success')
      const afterExchange = await page.evaluate(() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const user = pinia._s.get('user')
        return {
          owned: (user.companionCollection?.owned || []).includes('his-002'),
          exclusiveLeft: user.companionCollection?.exclusive?.['his-002'] ?? null,
          maskOpen: Boolean(document.querySelector('.collection-mask'))
        }
      })
      await sleep(1700)
      return { grid, liveState, ownedDetail, gesture, lockedDetail, confirmShort, qaCollectionToast, confirmEnough, qaExchangeSuccess, afterExchange }
    })

    // 6) K05 失败回退 + 重试（仅 dpr2 两档跑，拦截 GLB 请求）
    if (profile.name.includes('dpr2')) {
      await step(profile, 'k05-fail-retry', async () => {
        await seed(page, { coins: 260, collectionOwned: ['his-001'] })
        await page.route('**/*.glb', (route) => route.abort())
        await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell')), null, { timeout: 30000, polling: 100 })
        await page.evaluate(async () => {
          if (typeof caches !== 'undefined') {
            for (const key of await caches.keys()) await caches.delete(key)
          }
        })
        await sleep(300)
        await page.evaluate(() => { document.querySelector('.collection-cell')?.click() })
        await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
        let failState = 'timeout'
        try {
          await page.waitForFunction(() => Boolean(document.querySelector('.collection-live-chip.is-retry')), null, { timeout: 10000, polling: 100 })
          failState = 'retry-chip'
        } catch (e) { failState = 'timeout' }
        await sleep(200)
        await shot('k05-failed')
        const failInfo = await page.evaluate(() => {
          const chip = document.querySelector('.collection-live-chip.is-retry')
          const img = document.querySelector('.collection-detail-img img, .collection-detail-img uni-image')
          return {
            chip: chip ? chip.textContent.trim() : null,
            chipH: chip ? +chip.getBoundingClientRect().height.toFixed(1) : null,
            staticImg: Boolean(img),
            staticVisible: img ? getComputedStyle(img).display !== 'none' : false,
            canvasHidden: (() => { const c = document.querySelector('.collection-live-slot canvas'); return c ? c.hidden || getComputedStyle(c).visibility === 'hidden' || getComputedStyle(c).display === 'none' : null })()
          }
        })
        await page.unroute('**/*.glb')
        let retryState = 'not-clicked'
        if (failState === 'retry-chip') {
          await page.evaluate(() => { document.querySelector('[data-action="retry-live"]')?.click() })
          retryState = 'waiting'
          try {
            await page.waitForFunction(() => Boolean(document.querySelector('.collection-live-chip.is-ready')), null, { timeout: 9000, polling: 100 })
            retryState = 'ready'
          } catch (e) { retryState = 'timeout' }
        }
        await page.evaluate(() => { document.querySelector('.collection-detail-close')?.click() })
        await sleep(250)
        return { failState, failInfo, retryState }
      })
    }

    // 7) QA-B13-01：商店伙伴单品详情内三种 toast 实测可见
    await step(profile, 'qa-b13-01-toasts', async () => {
      await seed(page, { coins: 0, collectionOwned: ['his-001'] })
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
      await sleep(250)
      await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
      await sleep(250)
      await page.evaluate(() => { document.querySelector('.shop-partner-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw')), null, { timeout: 8000, polling: 100 })
      await sleep(300)
      // 上下文里可能沿用上次展开的分类（localStorage 偏好）：先回到分类总览
      const collapseToOverview = async () => {
        const hasCats = await page.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length > 0)
        if (hasCats) return
        await page.evaluate(() => {
          const back = document.querySelector('.shop-partner-view .pw-back-categories') || document.querySelector('.shop-partner-view [data-action="back-categories"]') || document.querySelector('.shop-partner-view [data-action="collapse"]')
          if (back) back.click()
        })
        await page.waitForFunction(() => document.querySelectorAll('.shop-partner-view .pw-cat').length > 0, null, { timeout: 4000, polling: 100 }).catch(() => {})
        await sleep(250)
      }
      await collapseToOverview()
      const catCount = await page.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length)
      const found = { review: null, pending: null, coins: null }
      const evaluated = []

      const readCards = () => page.evaluate(() => Array.from(document.querySelectorAll('.shop-partner-view .pw-card')).map((c) => ({
        state: c.getAttribute('data-state'),
        id: c.getAttribute('data-item-id'),
        name: c.querySelector('.pw-card-name')?.textContent.trim(),
        price: Number(c.querySelector('.pw-price-num')?.textContent || 0),
        sub: c.querySelector('.pw-card-sub')?.textContent.trim()
      })))

      const testCard = async (state, card) => {
        // 重新定位卡片并点主体打开详情
        const clicked = await page.evaluate(({ state, id }) => {
          const c = document.querySelector(`.shop-partner-view .pw-card[data-state="${state}"][data-item-id="${id}"]`) || document.querySelector(`.shop-partner-view .pw-card[data-state="${state}"]`)
          if (!c) return false
          const main = c.querySelector('.pw-card-main')
          if (main) main.click()
          return true
        }, { state, id: card.id })
        if (!clicked) return { ok: false, reason: 'card-missing' }
        await page.waitForFunction(() => Boolean(document.querySelector('.pw-modal-mask .pw-detail-sheet')), null, { timeout: 4000, polling: 50 })
        await sleep(250)
        const detailText = await page.evaluate(() => ({
          name: document.querySelector('.pw-detail-name')?.textContent.trim(),
          status: document.querySelector('.pw-detail-status')?.textContent.trim(),
          primary: document.querySelector('.pw-detail-actions [data-modal-action="primary"]')?.textContent.trim()
        }))
        await page.evaluate(() => {
          const btn = document.querySelector('.pw-detail-actions [data-modal-action="primary"]')
          if (btn) btn.click()
        })
        await waitToast(page)
        if (profile.name === '430x932-dpr2' || profile.name === '375x812-dpr2') await shot(`qa-toast-${state}`)
        const toast = await page.evaluate(probe, `shop-${state}`)
        await closeAnyDetail(page)
        return { ok: true, card, detailText, toast }
      }

      for (let i = 0; i < catCount && (!found.review || !found.pending || !found.coins); i += 1) {
        // 每个分类开始前回到总览，确保能点到第 i 个分类
        await collapseToOverview()
        await page.evaluate((idx) => {
          const cats = document.querySelectorAll('.shop-partner-view .pw-cat')
          const target = cats[idx]
          if (!target) return
          target.click()
        }, i)
        // 等待该分类展开（不要求当前已展开）
        await sleep(350)
        try {
          await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw-detail-scroll')), null, { timeout: 2500, polling: 100 })
        } catch (e) { continue }
        // 加载全部
        for (let k = 0; k < 6; k += 1) {
          const more = await page.evaluate(() => {
            const btn = document.querySelector('.shop-partner-view .pw-more')
            if (btn) { btn.click(); return true }
            return false
          })
          if (!more) break
          await sleep(220)
        }
        const cards = await readCards()
        for (const state of ['coins', 'review', 'pending']) {
          if (found[state]) continue
          const card = state === 'coins'
            ? cards.find((c) => c.state === 'coins' && c.price > 0)
            : cards.find((c) => c.state === state)
          if (!card) continue
          const res = await testCard(state, card)
          evaluated.push({ state, ...res })
          if (res.ok) found[state] = res
          // 如果打开失败也记录，避免卡死
          if (!res.ok) found[state] = { ok: false, reason: res.reason }
          // 每次弹完 toast 等待消失，避免下次读到旧 toast
          await sleep(1800)
        }
      }
      // 额外：若审核/待定不在可上架分类中，记录
      return {
        catCount,
        evaluated,
        review: found.review,
        pending: found.pending,
        coins: found.coins,
        missing: Object.entries(found).filter(([, v]) => !v).map(([k]) => k)
      }
    })

    // 8) 答题页 + 成就页回归
    await step(profile, 'game+achievements', async () => {
      await seed(page, { coins: 260 })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/game/game?mode=daily`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.question-section') || document.querySelector('.story-overlay') || document.querySelector('.option-item') || document.querySelector('.fill-input')), null, { timeout: 30000, polling: 100 })
      await sleep(250)
      for (let i = 0; i < 3; i += 1) {
        const hadStory = await page.evaluate(() => Boolean(document.querySelector('.story-overlay')))
        if (!hadStory) break
        await page.evaluate(() => {
          const btn = document.querySelector('.story-start-btn') || document.querySelector('.story-skip-btn') || document.querySelector('.story-actions button, .story-actions uni-button')
          if (btn) btn.click()
        })
        await sleep(450)
      }
      // 每日挑战会混排选择/判断/填空：先作答并进入下一题，直到遇到选择题再测 Q02 选项规格
      for (let tries = 0; tries < 7; tries += 1) {
        const kind = await page.evaluate(() => {
          if (document.querySelector('.option-item')) return 'choice'
          if (document.querySelector('.judge-option')) return 'judge'
          if (document.querySelector('.fill-input input')) return 'fill'
          if (document.querySelector('.submit-btn')) return 'skip'
          return 'none'
        })
        if (kind === 'choice') break
        if (kind === 'none') {
          await sleep(400)
          continue
        }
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
      await page.waitForFunction(() => Boolean(document.querySelector('.option-item')), null, { timeout: 10000, polling: 100 })
      await sleep(350)
      const before = await page.evaluate(() => {
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) } }
        const opts = Array.from(document.querySelectorAll('.option-item')).map((el) => { const r = el.getBoundingClientRect(); return { y: +r.y.toFixed(1), h: +r.height.toFixed(1), bottom: +r.bottom.toFixed(1) } })
        const q = document.querySelector('.question-section')
        const qr = q ? q.getBoundingClientRect() : null
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          navTitle: rect('.nav-title') || rect('uni-page-head .uni-page-head__title'),
          progress: rect('.progress-section'),
          dock: rect('.companion-dock'),
          lineRow: rect('.companion-line-row'),
          options: opts,
          optionsRelQ: qr ? opts.map((o) => +(o.y - qr.y).toFixed(1)) : null,
          gaps: opts.slice(1).map((o, i) => +(o.y - opts[i].bottom).toFixed(1)),
          footerPad: (() => { const el = document.querySelector('.answer-footer'); return el ? getComputedStyle(el).padding : null })(),
          gamePadBottom: (() => { const el = document.querySelector('.game'); return el ? getComputedStyle(el).paddingBottom : null })()
        }
      })
      await page.evaluate(() => { document.querySelector('.option-item')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.result-section') || document.querySelector('.game.has-result')), null, { timeout: 8000, polling: 100 })
      await sleep(500)
      const after = await page.evaluate(() => {
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) } }
        const opts = Array.from(document.querySelectorAll('.option-item')).map((el) => { const r = el.getBoundingClientRect(); return { y: +r.y.toFixed(1), h: +r.height.toFixed(1), bottom: +r.bottom.toFixed(1) } })
        const dim = document.querySelector('.option-item.dim')
        const result = rect('.result-section')
        const footer = rect('.answer-footer')
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          options: opts,
          optH: opts.map((o) => o.h),
          gaps: opts.slice(1).map((o, i) => +(o.y - opts[i].bottom).toFixed(1)),
          dimOpacity: dim ? getComputedStyle(dim).opacity : null,
          dimBg: dim ? getComputedStyle(dim).backgroundColor : null,
          result,
          footer,
          footerPad: (() => { const el = document.querySelector('.answer-footer'); return el ? getComputedStyle(el).padding : null })(),
          gamePadBottom: (() => { const el = document.querySelector('.game'); return el ? getComputedStyle(el).paddingBottom : null })(),
          resultBottomVsFooter: result && footer ? +(result.bottom - footer.y).toFixed(1) : null
        }
      })
      // 成就页
      await seed(page, { coins: 260 })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/achievements/achievements`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.weekly-entry') || document.querySelector('.panel') || document.querySelector('.series-card')), null, { timeout: 30000, polling: 100 })
      await sleep(500)
      for (let i = 0; i < 5; i += 1) {
        const closed = await page.evaluate(() => {
          const btns = Array.from(document.querySelectorAll('button, uni-button, .ach-celebrate-btn, .celebrate-btn, .unlock-btn, [role="button"]'))
          const b = btns.find((el) => /继续探索|下一个|全部收下|查看成就墙|稍后再看|关闭|逐个查看|一次带过/.test(el.textContent || ''))
          if (b) { b.click(); return true }
          return false
        })
        if (!closed) break
        await sleep(250)
      }
      await sleep(300)
      if (profile.name === '430x932-dpr2') await shot('achievements')
      const ach = await page.evaluate(() => {
        const cs = (s, p) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : null }
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          weeklyRadius: cs('.weekly-entry', 'borderRadius'),
          panelRadius: cs('.panel', 'borderRadius'),
          panelShadow: cs('.panel', 'boxShadow'),
          seriesRadius: cs('.series-card', 'borderRadius'),
          tileRadius: cs('.tile', 'borderRadius'),
          fills: Array.from(document.querySelectorAll('.fill')).slice(0, 12).map((el) => ({ cls: el.className, bg: getComputedStyle(el).backgroundColor, width: el.style.width }))
        }
      })
      return { before, after, ach }
    })

    // 9) 汇总 console error / 横向溢出扫描
    results[profile.name] = {
      consoleErrors,
      // K05 失败回退用例会主动 abort GLB，该 step 内的 ERR_FAILED 属于预期
      consoleErrorsUnexpected: consoleErrors.filter((e) => e.step !== 'k05-fail-retry'),
      steps: steps.filter((s) => s.profile === profile.name)
    }
    console.log(`${profile.name} consoleErrors=${consoleErrors.length} unexpected=${consoleErrors.filter((e) => e.step !== 'k05-fail-retry').length}`)
    await context.close()
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 1))
  console.log('WROTE', OUT)
} finally {
  if (browser) await browser.close().catch(() => {})
  if (server) server.kill()
}
