/**
 * 2.1.5 正式版验收：17 条 UI 审查修复（H03/H04/C03/W04/W05/W06/S02/S03/S04/
 * Q03/Q04/K03/A01/A03/P03/P04/U01）+ QA-B13-01 + 全页面 4 档回归（430/375 × DPR2/DPR3）。
 * 输出 verify-2-1-5-results.json 与 shots/。
 * 用法：node reports/dev/xingya-2.1.5/verify-2-1-5.mjs [--site dist/build/h5]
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
const PORT = Number(args.port || 8987)
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, 'shots')
const OUT = path.resolve(args.out || path.join(__dirname, 'verify-2-1-5-results.json'))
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
    game.maxCombo = c.maxCombo ?? 0
    game.perfectRounds = c.perfectRounds ?? 0
    game.streakDays = c.streakDays ?? 0
    game.wrongPracticeCorrect = c.wrongPracticeCorrect ?? 0
    game.reviewGraduatedTotal = c.reviewGraduatedTotal ?? 0
    if (c.unlockedLevels !== undefined) game.unlockedLevels = c.unlockedLevels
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
    const message = String(e && (e.stack || e.message) || e).slice(0, 800)
    steps.push({ profile: profile.name, step: name, ok: false, ms: Date.now() - t0, error: message })
    console.log(`[FAIL] ${profile.name} ${name}: ${message.split('\n')[0]}`)
    return null
  }
}

function toastProbe() {
  return (label) => {
    const toast = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast') || document.querySelector('uni-toast')
    if (!toast) return { label, found: false, text: '', visible: false }
    const r = toast.getBoundingClientRect()
    const c = getComputedStyle(toast)
    const cx = Math.min(window.innerWidth - 1, Math.max(0, r.left + r.width / 2))
    const cy = Math.min(window.innerHeight - 1, Math.max(0, r.top + r.height / 2))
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
  const runProfiles = args.only ? PROFILES.filter((p) => p.name.includes(args.only)) : PROFILES
  for (const profile of runProfiles) {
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

    // 1) 首页 H03 / H04（含 H01 / H02 回归）
    await step(profile, 'home', async () => {
      await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12, totalAnswered: 20, totalCorrect: 12 })
      await page.goto(`${BASE}/?t=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.home') && document.querySelector('.four-card') && document.querySelector('.grid-lock-hint')), null, { timeout: 30000, polling: 100 })
      await sleep(350)
      await shot('home')
      const health = await collectPageHealth(page)
      const m = await page.evaluate(() => {
        const cs = (s, p) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : null }
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), bottom: +r.bottom.toFixed(1) } }
        const locked = Array.from(document.querySelectorAll('.grid-item.locked')).map((el) => {
          const title = el.querySelector('.grid-title')
          const hint = el.querySelector('.grid-lock-hint')
          const lockText = el.querySelector('.grid-lock-text')
          const lockIcon = el.querySelector('.grid-lock-icon')
          const tr = title ? title.getBoundingClientRect() : null
          const hr = hint ? hint.getBoundingClientRect() : null
          return {
            title: title?.textContent.trim(),
            titleColor: title ? getComputedStyle(title).color : null,
            hintText: lockText?.textContent.trim(),
            hintFont: lockText ? getComputedStyle(lockText).fontSize : null,
            hintColor: lockText ? getComputedStyle(lockText).color : null,
            hintH: hr ? +hr.height.toFixed(1) : null,
            hintOverflow: hint ? hint.scrollWidth - hint.clientWidth : null,
            iconW: lockIcon ? +lockIcon.getBoundingClientRect().width.toFixed(1) : null,
            titleHintOverlap: !!(tr && hr && !(tr.bottom <= hr.top + 0.5 || hr.bottom <= tr.top + 0.5 || tr.right <= hr.left || hr.right <= tr.left))
          }
        })
        const partner = document.querySelector('.collect-entry-partner')
        const atlas = document.querySelector('.collect-entry-atlas')
        return {
          partnerBg: partner ? getComputedStyle(partner).backgroundColor : null,
          atlasBg: atlas ? getComputedStyle(atlas).backgroundColor : null,
          titleColor: cs('.collect-entry-title', 'color'),
          titleFont: cs('.collect-entry-title', 'fontSize'),
          descColor: cs('.collect-entry-desc', 'color'),
          descFont: cs('.collect-entry-desc', 'fontSize'),
          arrow: (() => { const el = document.querySelector('.collect-entry-arrow'); return el ? { text: el.textContent.trim(), color: getComputedStyle(el).color, font: getComputedStyle(el).fontSize, visible: el.getBoundingClientRect().width > 0 } : null })(),
          lockOverlayCount: document.querySelectorAll('.lock-overlay').length,
          locked,
          // H01/H02 回归
          collect: rect('.collect-row'),
          entries: document.querySelectorAll('.collect-entry').length,
          fourName: cs('.four-name', 'fontSize'),
          fourStatus: cs('.four-status', 'fontSize'),
          allOpacity: cs('.four-card.all .four-item', 'opacity'),
          taskTop: (() => { const el = document.querySelector('.four-card'); return el ? +(el.getBoundingClientRect().top + window.scrollY).toFixed(1) : null })()
        }
      })
      return { ...health, ...m }
    })

    // 2) 伙伴页 C03 + 衣橱 W04 / W05 / W06（含 C01/C02/W01/W02/W03 回归）
    await step(profile, 'companion-wardrobe', async () => {
      await seed(page, { coins: 260, mood: 60, feeds: 0, lastStudyDate: null, companionExp: 0, companionLevel: 1 })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 })
      await pauseHero(page)
      await sleep(250)
      await shot('companion')
      const comp = await page.evaluate(() => {
        const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const vital = document.querySelector('.companion-vital')
        const rows = Array.from(document.querySelectorAll('.companion-vital-row')).map((row) => {
          const label = row.querySelector('.companion-vital-label')
          const value = row.querySelector('.companion-vital-value')
          const bar = row.querySelector('.companion-vital-bar, .companion-vital-track, .companion-vital-fill')
          const fill = row.querySelector('.companion-vital-fill') || row.querySelector('.companion-vital-row-fill')
          const track = row.querySelector('.companion-vital-track') || row.querySelector('.companion-vital-row-track')
          return {
            text: row.textContent.replace(/\s+/g, ' ').trim(),
            label: label?.textContent.trim(),
            value: value?.textContent.trim(),
            fillH: fill ? +fill.getBoundingClientRect().height.toFixed(1) : null,
            fillBg: fill ? getComputedStyle(fill).backgroundColor : null,
            trackH: track ? +track.getBoundingClientRect().height.toFixed(1) : null,
            trackBg: track ? getComputedStyle(track).backgroundColor : null
          }
        })
        const hero = document.querySelector('.companion-hero-wrap')
        const actions = Array.from(document.querySelectorAll('.companion-action')).map((el) => ({ rect: rect(el), opacity: getComputedStyle(el).opacity }))
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          vital: rect(vital),
          vitalHead: document.querySelector('.companion-vital-head')?.textContent.replace(/\s+/g, ' ').trim(),
          lv: document.querySelector('.companion-vital-lv')?.textContent.replace(/\s+/g, ' ').trim(),
          exp: document.querySelector('.companion-vital-exp')?.textContent.replace(/\s+/g, ' ').trim(),
          rows,
          hero: rect(hero),
          quickCount: document.querySelectorAll('.companion-quick-item').length,
          actions
        }
      })
      await page.locator('.pw').scrollIntoViewIfNeeded()
      await sleep(200)
      await shot('wardrobe-overview')
      const overview = await page.evaluate(() => {
        const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const cats = Array.from(document.querySelectorAll('.pw-cat')).map((el) => {
          const name = el.querySelector('.pw-cat-name')
          const count = el.querySelector('.pw-cat-count')
          const cur = el.querySelector('.pw-cat-current')
          const side = el.querySelector('[data-role="cat-status"]')
          const status = el.querySelector('.pw-cat-status')
          const dot = el.querySelector('.pw-cat-status-dot')
          const text = el.querySelector('.pw-cat-status-text')
          return {
            name: name?.textContent.trim(),
            count: count?.textContent.trim(),
            current: cur?.textContent.trim(),
            statusText: text?.textContent.trim(),
            statusTone: status ? Array.from(status.classList).find((c) => c.startsWith('tone-')) : null,
            statusColor: text ? getComputedStyle(text).color : null,
            statusFont: text ? getComputedStyle(text).fontSize : null,
            dotW: dot ? +dot.getBoundingClientRect().width.toFixed(1) : null,
            dotBg: dot ? getComputedStyle(dot).backgroundColor : null,
            sideOverflow: side ? side.scrollWidth - side.clientWidth : null,
            rowH: +el.getBoundingClientRect().height.toFixed(1)
          }
        })
        return {
          count: cats.length,
          cats,
          legacyMissing: document.querySelectorAll('.pw-cat-missing').length,
          legacyHint: document.querySelectorAll('.pw-cat-hint').length,
          headRect: rect(document.querySelector('.pw-head')),
          firstCatRect: rect(document.querySelector('.pw-cat'))
        }
      })
      // 逐个分类查找：带状态 chips 的分类作为 W04 样本
      const catKeys = await page.evaluate(() => Array.from(document.querySelectorAll('.pw-cat')).map((el) => el.getAttribute('data-category')))
      let w04 = null
      for (let i = 0; i < catKeys.length; i += 1) {
        const opened = await page.evaluate((idx) => {
          const cat = document.querySelectorAll('.pw-cat')[idx]
          if (!cat) return false
          cat.click()
          return true
        }, i)
        if (!opened) break
        await page.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll')), null, { timeout: 5000, polling: 50 }).catch(() => {})
        await sleep(260)
        const info = await page.evaluate(() => {
          const name = document.querySelector('.pw-summary-name')
          const sub = document.querySelector('.pw-summary-sub')
          const sr = sub ? sub.getBoundingClientRect() : null
          const chips = Array.from(document.querySelectorAll('.pw-status-chip')).map((el) => ({
            key: el.getAttribute('data-filter'),
            text: el.textContent.trim(),
            title: el.getAttribute('title') || '',
            cls: el.className,
            h: +el.getBoundingClientRect().height.toFixed(1),
            font: getComputedStyle(el).fontSize
          }))
          const filters = Array.from(document.querySelectorAll('.pw-filter-btn')).map((el) => el.textContent.trim())
          const summary = document.querySelector('.pw-summary')
          return {
            name: name?.textContent.trim(),
            sub: sub?.textContent.trim(),
            subFont: sub ? getComputedStyle(sub).fontSize : null,
            subLh: sub ? getComputedStyle(sub).lineHeight : null,
            subH: sr ? +sr.height.toFixed(1) : null,
            subOverflow: sub ? sub.scrollWidth - sub.clientWidth : null,
            summaryH: summary ? +summary.getBoundingClientRect().height.toFixed(1) : null,
            chips,
            filters,
            filterH: (() => { const el = document.querySelector('.pw-filter-btn'); return el ? +el.getBoundingClientRect().height.toFixed(1) : null })(),
            statusRowH: (() => { const el = document.querySelector('.pw-status-row'); return el ? +el.getBoundingClientRect().height.toFixed(1) : null })(),
            doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
          }
        })
        if (info.chips.length >= 2) { w04 = info; break }
        await page.evaluate(() => document.querySelector('.pw-back-categories')?.click())
        await sleep(250)
      }
      if (!w04) {
        w04 = await page.evaluate(() => {
          const sub = document.querySelector('.pw-summary-sub')
          return {
            note: 'no-multi-status-category',
            sub: sub?.textContent.trim(),
            chips: Array.from(document.querySelectorAll('.pw-status-chip')).map((el) => el.textContent.trim())
          }
        })
      }
      await page.locator('.pw').scrollIntoViewIfNeeded()
      await sleep(150)
      await shot('wardrobe-detail')
      // 加载该分类全部卡片，找 coins 卡试穿 → W05；找 worn 卡 → 穿戴中
      for (let i = 0; i < 6; i += 1) {
        const more = await page.evaluate(() => {
          const btn = document.querySelector('.pw-more')
          if (btn) { btn.click(); return true }
          return false
        })
        if (!more) break
        await sleep(220)
      }
      const beforeTry = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('.pw-card'))
        const worn = cards.find((c) => c.classList.contains('is-worn'))
        return {
          cardCount: cards.length,
          worn: worn ? {
            name: worn.querySelector('.pw-card-name')?.textContent.trim(),
            flag: worn.querySelector('.pw-flag')?.textContent.trim(),
            flagCls: worn.querySelector('.pw-flag')?.className,
            border: getComputedStyle(worn).borderTopColor,
            bg: getComputedStyle(worn).backgroundColor,
            flagBg: worn.querySelector('.pw-flag') ? getComputedStyle(worn.querySelector('.pw-flag')).backgroundColor : null,
            flagColor: worn.querySelector('.pw-flag') ? getComputedStyle(worn.querySelector('.pw-flag')).color : null
          } : null,
          coinsAction: (() => { const c = cards.find((x) => x.getAttribute('data-state') === 'coins' && x.querySelector('.pw-action')); return c ? { name: c.querySelector('.pw-card-name')?.textContent.trim(), action: c.querySelector('.pw-action').textContent.trim() } : null })()
        }
      })
      const picked = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('.pw-card'))
        const c = cards.find((card) => card.getAttribute('data-state') === 'coins' && card.querySelector('.pw-action'))
        if (!c) return null
        c.querySelector('.pw-action').click()
        return { id: c.getAttribute('data-item-id'), name: c.querySelector('.pw-card-name')?.textContent.trim() }
      })
      await sleep(450)
      if (picked) {
        await page.evaluate(() => {
          const c = document.querySelector('.pw-card.is-trying')
          if (c) c.scrollIntoView({ block: 'center' })
        })
        await sleep(200)
        await shot('wardrobe-trying')
      }
      const trying = await page.evaluate(() => {
        const card = document.querySelector('.pw-card.is-trying')
        if (!card) return { found: false }
        const flag = card.querySelector('.pw-flag')
        const action = card.querySelector('.pw-action')
        const sub = card.querySelector('.pw-card-sub')
        const cs = getComputedStyle(card)
        const art = card.querySelector('.pw-art')
        const ar = art ? art.getBoundingClientRect() : null
        const fr = flag ? flag.getBoundingClientRect() : null
        return {
          found: true,
          name: card.querySelector('.pw-card-name')?.textContent.trim(),
          borderStyle: cs.borderTopStyle,
          borderWidth: cs.borderTopWidth,
          borderColor: cs.borderTopColor,
          bg: cs.backgroundColor,
          boxShadow: cs.boxShadow,
          flag: flag ? { text: flag.textContent.trim(), cls: flag.className, bg: getComputedStyle(flag).backgroundColor, color: getComputedStyle(flag).color, right: +((ar ? ar.right : 0) - fr.right).toFixed(1), top: +((fr.top) - (ar ? ar.top : 0)).toFixed(1) } : null,
          sub: sub ? sub.textContent.trim() : null,
          action: action ? { text: action.textContent.trim(), cls: action.className, bg: getComputedStyle(action).backgroundColor, color: getComputedStyle(action).color, underline: getComputedStyle(action).textDecorationLine, h: +action.getBoundingClientRect().height.toFixed(1) } : null,
          cardsTrying: document.querySelectorAll('.pw-card.is-trying').length,
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      // W01 回归：试穿态滚到底，末卡操作不被 dock 遮挡
      await page.evaluate(() => window.scrollTo(0, 0))
      await sleep(200)
      const bottom = await page.evaluate(async () => {
        const cards = Array.from(document.querySelectorAll('.pw-card'))
        if (!cards.length) return { note: 'no-cards' }
        for (let i = 0; i < 6; i += 1) {
          const btn = document.querySelector('.pw-more')
          if (btn) { btn.click(); await new Promise((r) => setTimeout(r, 200)) } else break
        }
        const all = Array.from(document.querySelectorAll('.pw-card'))
        const last = all[all.length - 1]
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
          lastCard: { top: +lr.top.toFixed(1), bottom: +lr.bottom.toFixed(1) },
          lastAction: ar ? { top: +ar.top.toFixed(1), bottom: +ar.bottom.toFixed(1), h: +ar.height.toFixed(1) } : null,
          dock: { top: +dr.top.toFixed(1), bottom: +dr.bottom.toFixed(1), h: +dr.height.toFixed(1) },
          dockAtViewportBottom: Math.abs(dr.bottom - window.innerHeight) < 1.5,
          lastActionVisibleAboveDock: ar ? ar.bottom <= dr.top + 0.5 : false,
          gapAboveDock: +(dr.top - lr.bottom).toFixed(1),
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      // 再测试状态筛选 chip 可用：点第一个状态 chip 后卡片状态匹配
      const statusFilter = await page.evaluate(() => {
        const chip = document.querySelector('.pw-status-chip')
        if (!chip) return { note: 'no-chip' }
        const key = chip.getAttribute('data-filter')
        const label = chip.textContent.trim()
        chip.click()
        return { key, label }
      })
      await sleep(350)
      const statusFilterResult = await page.evaluate((key) => {
        if (!key) return null
        const shown = Array.from(document.querySelectorAll('.pw-card')).map((c) => c.getAttribute('data-state'))
        return { total: shown.length, states: Array.from(new Set(shown)), activeChip: document.querySelector('.pw-status-chip.is-active')?.textContent.trim() || null }
      }, statusFilter.key)
      // 再找含“当前 · xxx”的分类，验证穿戴中卡片样式与 flag
      let wornSample = null
      await page.evaluate(() => { document.querySelector('.pw-back-categories')?.click() })
      await page.waitForFunction(() => document.querySelectorAll('.pw-cat').length > 0, null, { timeout: 4000, polling: 100 }).catch(() => {})
      await sleep(250)
      const wornIdx = await page.evaluate(() => {
        const cats = Array.from(document.querySelectorAll('.pw-cat'))
        return cats.findIndex((c) => /当前 ·/.test(c.querySelector('.pw-cat-current')?.textContent || ''))
      })
      if (wornIdx >= 0) {
        await page.evaluate((idx) => { document.querySelectorAll('.pw-cat')[idx]?.click() }, wornIdx)
        await page.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll')), null, { timeout: 5000, polling: 50 }).catch(() => {})
        await sleep(300)
        for (let i = 0; i < 5; i += 1) {
          const more = await page.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false })
          if (!more) break
          await sleep(220)
        }
        wornSample = await page.evaluate(() => {
          const c = document.querySelector('.pw-card.is-worn')
          if (!c) return { found: false }
          const flag = c.querySelector('.pw-flag')
          const a = c.querySelector('.pw-action')
          const cs = getComputedStyle(c)
          return {
            found: true,
            name: c.querySelector('.pw-card-name')?.textContent.trim(),
            border: cs.borderTopColor,
            bg: cs.backgroundColor,
            boxShadow: cs.boxShadow,
            flag: flag ? { text: flag.textContent.trim(), cls: flag.className, bg: getComputedStyle(flag).backgroundColor, color: getComputedStyle(flag).color } : null,
            action: a ? { text: a.textContent.trim(), cls: a.className } : null,
            sub: c.querySelector('.pw-card-sub')?.textContent.trim() || null
          }
        })
        await shot('wardrobe-worn')
      }
      return { comp, overview, w04, beforeTry, picked, trying, wornSample, bottom, statusFilter: { ...statusFilter, result: statusFilterResult } }
    })

    // 3) 个人页 + 商店 + 关于 P03 / P04 / S02 / S03 / S04（含 P01/P02/X03/S01 回归）
    await step(profile, 'profile-shop-about', async () => {
      await seed(page, { coins: 1280, level: 3, exp: 180, studyDays: 12, ownedBadges: [], activeBadge: '', ownedAvatars: [], avatar: '' })
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry') && document.querySelector('[data-entry="about-update"]')), null, { timeout: 30000, polling: 100 })
      await sleep(350)
      await shot('profile')
      const prof = await page.evaluate(() => {
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const menuItems = Array.from(document.querySelectorAll('.menu-item')).map((el) => {
          const icon = el.querySelector('.menu-icon-text')
          const text = el.querySelector('.menu-text')
          const reason = el.querySelector('.menu-reason')
          const after = getComputedStyle(el, '::after')
          return {
            text: text?.textContent.trim(),
            h: +el.getBoundingClientRect().height.toFixed(1),
            disabled: el.classList.contains('disabled'),
            opacity: getComputedStyle(el).opacity,
            textColor: text ? getComputedStyle(text).color : null,
            textFont: text ? getComputedStyle(text).fontSize : null,
            iconW: icon ? +icon.getBoundingClientRect().width.toFixed(1) : null,
            iconH: icon ? +icon.getBoundingClientRect().height.toFixed(1) : null,
            iconFilter: icon ? getComputedStyle(icon).filter : null,
            iconColor: icon ? getComputedStyle(icon).color : null,
            reason: reason?.textContent.trim() || null,
            reasonColor: reason ? getComputedStyle(reason).color : null,
            afterH: after.height,
            afterLeft: after.left,
            afterDisplay: after.display
          }
        })
        const badges = Array.from(document.querySelectorAll('.menu-badge')).map((el) => ({ text: el.textContent.trim(), bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, font: getComputedStyle(el).fontSize }))
        const aboutEntry = document.querySelector('[data-entry="about-update"]')
        const advanced = document.querySelector('.advanced-card')
        const advancedText = advanced ? advanced.textContent.replace(/\s+/g, ' ').trim() : ''
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          headerBottom: (() => { const el = document.querySelector('.resources-card'); return el ? +(el.getBoundingClientRect().bottom).toFixed(1) : null })(),
          userCard: rect('.user-card'),
          avatar: rect('.avatar'),
          titleCard: rect('.title-card'),
          firstMenuTop: (() => { const el = document.querySelector('.menu-section'); return el ? +(el.getBoundingClientRect().top).toFixed(1) : null })(),
          redZero: badges.some((b) => b.text === '0' && /rgb\((185, 28, 28|220, 38, 38)\)/.test(b.bg)),
          badges,
          menuItems,
          menuTextFont: (() => { const el = document.querySelector('.menu-text'); return el ? getComputedStyle(el).fontSize : null })(),
          aboutEntry: aboutEntry ? {
            visible: aboutEntry.getBoundingClientRect().height > 0,
            text: aboutEntry.textContent.replace(/\s+/g, ' ').trim(),
            version: aboutEntry.querySelector('.menu-about-version')?.textContent.trim(),
            versionFont: (() => { const v = aboutEntry.querySelector('.menu-about-version'); return v ? getComputedStyle(v).fontSize : null })(),
            h: +aboutEntry.getBoundingClientRect().height.toFixed(1),
            y: +aboutEntry.getBoundingClientRect().top.toFixed(1)
          } : null,
          aboutCard: rect('.about-entry-card'),
          aboutInAdvanced: /关于|应用更新/.test(advancedText),
          advancedTextLen: advancedText.length,
          legacyBadgeFont: (() => { const el = document.querySelector('.menu-badge'); return el ? getComputedStyle(el).fontSize : null })()
        }
      })
      // P04：关于与更新半屏 + 诊断信息折叠/展开/复制
      await page.evaluate(() => { document.querySelector('[data-entry="about-update"]')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.about-sheet')), null, { timeout: 4000, polling: 50 })
      await sleep(300)
      await shot('about')
      const about = await page.evaluate(() => {
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const sheet = document.querySelector('.about-sheet')
        return {
          sheet: rect('.about-sheet'),
          text: sheet ? sheet.textContent.replace(/\s+/g, ' ').trim() : '',
          version: document.querySelector('.about-hero-version')?.textContent.trim(),
          rows: Array.from(document.querySelectorAll('.about-row')).map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
          diagDefaultOpen: Boolean(document.querySelector('.diag-body')),
          diagHead: document.querySelector('.diag-head')?.textContent.replace(/\s+/g, ' ').trim(),
          openUpdateBtn: (() => { const el = document.querySelector('[data-action="open-update"]'); return el ? { text: el.textContent.trim(), h: +el.getBoundingClientRect().height.toFixed(1) } : null })(),
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      await page.evaluate(() => { document.querySelector('[data-action="toggle-diag"]')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.diag-body')), null, { timeout: 3000, polling: 50 })
      await sleep(200)
      await shot('about-diag')
      const diag = await page.evaluate(() => {
        const monos = Array.from(document.querySelectorAll('.diag-mono')).map((el) => ({ text: el.textContent.trim(), font: getComputedStyle(el).fontSize, lh: getComputedStyle(el).lineHeight, family: getComputedStyle(el).fontFamily, color: getComputedStyle(el).color }))
        const copy = document.querySelector('[data-action="copy-diag"]')
        return { monos, copyText: copy?.textContent.trim(), copyH: copy ? +copy.getBoundingClientRect().height.toFixed(1) : null }
      })
      await page.evaluate(() => { document.querySelector('[data-action="copy-diag"]')?.click() })
      await sleep(400)
      const copyToast = await page.evaluate(probe, 'copy-diag').catch(() => null)
      await sleep(300)
      // 点击“应用更新”跳转更新页
      await page.evaluate(() => { document.querySelector('[data-action="open-update"]')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.update-page')), null, { timeout: 6000, polling: 100 })
      await sleep(350)
      const aboutToUpdate = await page.evaluate(() => ({ hash: location.hash, updateVisible: Boolean(document.querySelector('.update-page')), aboutOpen: Boolean(document.querySelector('.about-sheet')) }))
      await page.goBack().catch(() => {})
      await sleep(500)
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
      await sleep(300)
      // S02 / S03 / S04：打开商店（coins 1280）
      await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
      await sleep(400)
      await shot('shop')
      const shop = await page.evaluate(() => {
        const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) } }
        const balance = document.querySelector('[data-role="shop-balance"]')
        const close = document.querySelector('[data-action="close-shop"]')
        const br = balance ? balance.getBoundingClientRect() : null
        const cr = close ? close.getBoundingClientRect() : null
        const tabs = Array.from(document.querySelectorAll('.shop-tab')).map((el) => ({ key: el.getAttribute('data-tab'), text: el.textContent.trim(), active: el.classList.contains('is-active'), rect: rect(el) }))
        const scroll = document.querySelector('.shop-layer-scroll')
        const sen = document.querySelector('.shop-layer-scroll .uni-scroll-view') || scroll
        const secs = ['badges', 'avatars', 'partner', 'theme', 'collectibles'].map((k) => ({ key: k, el: document.getElementById('shop-sec-' + k), top: document.getElementById('shop-sec-' + k) ? +(document.getElementById('shop-sec-' + k).getBoundingClientRect().top).toFixed(1) : null }))
        const allBtns = Array.from(document.querySelectorAll('.shop-btn'))
        return {
          balance: balance ? {
            rect: rect(balance),
            minH: getComputedStyle(balance).minHeight,
            marginRight: getComputedStyle(balance).marginRight,
            iconW: (() => { const i = balance.querySelector('.shop-balance-icon'); return i ? +i.getBoundingClientRect().width.toFixed(1) : null })(),
            num: balance.querySelector('.shop-balance-num')?.textContent.trim(),
            numFont: (() => { const n = balance.querySelector('.shop-balance-num'); return n ? getComputedStyle(n).fontSize : null })(),
            getText: balance.querySelector('.shop-balance-get')?.textContent.trim(),
            gapToClose: br && cr ? +(cr.left - br.right).toFixed(1) : null
          } : null,
          close: rect(close),
          tabs: { count: tabs.length, items: tabs, rect: rect(document.querySelector('.shop-tabs')) },
          headRect: rect(document.querySelector('.shop-layer-head')),
          scrollRect: rect(scroll),
          scrollTop: sen ? sen.scrollTop : null,
          sections: secs,
          order: Array.from(document.querySelectorAll('.shop-group')).map((g) => g.id),
          collectibleMeta: document.querySelector('#shop-sec-collectibles .shop-group-meta')?.textContent.trim() || null,
          collectibleTitle: document.querySelector('#shop-sec-collectibles .shop-group-title')?.textContent.trim() || null,
          buttons: { count: allBtns.length, repeatableTrue: allBtns.filter((b) => b.getAttribute('data-repeatable') === 'true').length, repeatableFalse: allBtns.filter((b) => b.getAttribute('data-repeatable') === 'false').length }
        }
      })
      // S03：点“获取”展开赚金币途径
      await page.evaluate(() => { document.querySelector('[data-role="shop-balance"]')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-earn-panel')), null, { timeout: 3000, polling: 50 })
      await sleep(250)
      await shot('shop-earn')
      const earn = await page.evaluate(() => {
        const panel = document.querySelector('.shop-earn-panel')
        const go = document.querySelector('[data-action="shop-go-earn"]')
        return {
          panel: panel ? { text: panel.textContent.replace(/\s+/g, ' ').trim(), h: +panel.getBoundingClientRect().height.toFixed(1) } : null,
          go: go ? { text: go.textContent.trim(), h: +go.getBoundingClientRect().height.toFixed(1) } : null,
          layerClass: document.querySelector('.shop-layer')?.className
        }
      })
      // S02：点击页签“头像”滚动定位
      const beforeScroll = await page.evaluate(() => {
        const btn = document.querySelector('.shop-tab[data-tab="avatars"]')
        if (btn) btn.click()
        return true
      })
      await sleep(800)
      const tabJump = await page.evaluate(() => {
        const sen = document.querySelector('.shop-layer-scroll .uni-scroll-view') || document.querySelector('.shop-layer-scroll')
        const sec = document.getElementById('shop-sec-avatars')
        const scroll = document.querySelector('.shop-layer-scroll')
        return {
          active: document.querySelector('.shop-tab.is-active')?.textContent.trim(),
          scrollTop: sen ? +sen.scrollTop.toFixed(1) : null,
          secTopVsScrollTop: sec && scroll ? +(sec.getBoundingClientRect().top - scroll.getBoundingClientRect().top).toFixed(1) : null,
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      await shot('shop-tab-avatars')
      // S03：点“去答题赚金币”回首页
      await page.evaluate(() => { document.querySelector('[data-action="shop-go-earn"]')?.click() })
      await sleep(800)
      const earnNav = await page.evaluate(() => ({ hash: location.hash, shopOpen: Boolean(document.querySelector('.shop-layer')), homeVisible: Boolean(document.querySelector('.home')) }))

      // S04：唯一商品直接单件购买，不出现数量层
      await seed(page, { coins: 1280, level: 3, exp: 180, studyDays: 12 })
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
      await sleep(250)
      await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
      await sleep(300)
      const beforeBuy = await page.evaluate(() => {
        const btn = document.querySelector('.shop-row .shop-btn')
        const name = document.querySelector('.shop-row .shop-row-name')?.textContent.trim()
        const repeatable = btn?.getAttribute('data-repeatable')
        if (btn) btn.click()
        return { name, repeatable, coinsBefore: 1280 }
      })
      await sleep(500)
      const afterBuy = await page.evaluate(() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const user = pinia._s.get('user')
        return {
          qtyMaskEver: Boolean(document.querySelector('.shop-qty-mask')),
          qtyPanel: Boolean(document.querySelector('.shop-qty-panel')),
          coinsAfter: user.coins,
          ownedBadges: (user.ownedBadges || []).length,
          rowStateText: document.querySelector('.shop-row .shop-btn-state')?.textContent.trim() || null
        }
      })
      return { prof, about, diag, copyToast, aboutToUpdate, shop, earn, tabJump, earnNav, beforeBuy, afterBuy }
    })

    // 4) QA-B13-01：商店伙伴单品详情内三种 toast 仍可见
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
        await shot(`qa-toast-${state}`)
        const toast = await page.evaluate(probe, `shop-${state}`)
        await closeAnyDetail(page)
        return { ok: true, card, detailText, toast }
      }
      for (let i = 0; i < catCount && (!found.review || !found.pending || !found.coins); i += 1) {
        await collapseToOverview()
        await page.evaluate((idx) => {
          const cats = document.querySelectorAll('.shop-partner-view .pw-cat')
          const target = cats[idx]
          if (!target) return
          target.click()
        }, i)
        await sleep(350)
        try {
          await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw-detail-scroll')), null, { timeout: 2500, polling: 100 })
        } catch (e) { continue }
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
          if (!res.ok) found[state] = { ok: false, reason: res.reason }
          await sleep(1800)
        }
      }
      return {
        catCount,
        evaluated,
        review: found.review,
        pending: found.pending,
        coins: found.coins,
        missing: Object.entries(found).filter(([, v]) => !v).map(([k]) => k)
      }
    })

    // 5) 收藏 K03（含 K01/K02/K04/K05/K06 回归）
    await step(profile, 'collection', async () => {
      await seed(page, { coins: 260, collectionOwned: ['his-001'], fragments: 5, exclusive: { 'his-002': 2 } })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-page') && document.querySelector('.collection-cell')), null, { timeout: 30000, polling: 100 })
      await sleep(450)
      await shot('collection')
      const grid = await page.evaluate(() => {
        const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const gridEl = document.querySelector('.collection-grid')
        const cells = Array.from(document.querySelectorAll('.collection-cell')).slice(0, 6).map((c) => {
          const name = c.querySelector('.collection-name')
          const rarity = c.querySelector('.collection-rarity')
          const nr = name ? name.getBoundingClientRect() : null
          return {
            locked: c.classList.contains('is-locked'),
            name: name?.textContent.trim(),
            rarity: rarity?.textContent.trim(),
            h: +c.getBoundingClientRect().height.toFixed(1),
            nameFont: name ? getComputedStyle(name).fontSize : null,
            nameLh: name ? getComputedStyle(name).lineHeight : null,
            nameColor: name ? getComputedStyle(name).color : null,
            nameH: nr ? +nr.height.toFixed(1) : null,
            nameLines: name && nr ? Math.round(nr.height / parseFloat(getComputedStyle(name).lineHeight)) : null,
            rarityFont: rarity ? getComputedStyle(rarity).fontSize : null,
            rarityLh: rarity ? getComputedStyle(rarity).lineHeight : null,
            rarityColor: rarity ? getComputedStyle(rarity).color : null
          }
        })
        const firstRow = Array.from(document.querySelectorAll('.collection-cell')).slice(0, 5).map((c) => c.getBoundingClientRect())
        const secondRow = Array.from(document.querySelectorAll('.collection-cell')).slice(5, 10).map((c) => c.getBoundingClientRect())
        return {
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
          gridRect: rect(gridEl),
          rowGap: getComputedStyle(gridEl).rowGap,
          colGap: getComputedStyle(gridEl).columnGap,
          measuredRowGap: firstRow.length && secondRow.length ? +(secondRow[0].top - firstRow[0].bottom).toFixed(1) : null,
          cellCount: document.querySelectorAll('.collection-cell').length,
          cells,
          head: rect(document.querySelector('.collection-head')),
          firstCell: rect(document.querySelector('.collection-cell')),
          hiddenImgsInLocked: Array.from(document.querySelectorAll('.collection-cell.is-locked')).reduce((n, c) => n + c.querySelectorAll('image, img, uni-image').length, 0)
        }
      })
      // 已获得详情 + 3D 缓冲
      await page.evaluate(() => { document.querySelector('.collection-cell')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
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
      await sleep(250)
      await shot('collection-detail')
      const detail = await page.evaluate(() => {
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const canvas = document.querySelector('.collection-live-slot canvas')
        const slot = document.querySelector('.collection-live-slot')
        const sr = slot ? slot.getBoundingClientRect() : null
        const cr = canvas ? canvas.getBoundingClientRect() : null
        const card = rect('.collection-detail-card')
        const intro = rect('.collection-detail-intro')
        const close = rect('.collection-detail-close')
        return {
          card,
          intro,
          gap: card && intro ? +(intro.y - (card.y + card.h)).toFixed(1) : null,
          rotor: (() => { const el = document.querySelector('.cd-rotor'); return el ? getComputedStyle(el).transform : null })(),
          close,
          dpr: window.devicePixelRatio,
          canvas: canvas ? { width: canvas.width, height: canvas.height, css: cr ? { w: +cr.width.toFixed(1), h: +cr.height.toFixed(1) } : null } : null,
          slotCss: sr ? { w: +sr.width.toFixed(1), h: +sr.height.toFixed(1) } : null,
          bufferExpected: sr ? { w: Math.round(Math.round(sr.width) * Math.min(Math.max(window.devicePixelRatio || 1, 1), 3)), h: Math.round(Math.round(sr.height) * Math.min(Math.max(window.devicePixelRatio || 1, 1), 3)) } : null,
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      await page.evaluate(() => { document.querySelector('.collection-detail-close')?.click() })
      await sleep(300)
      // 未获得详情 + K06 确认层
      await page.evaluate(() => { document.querySelectorAll('.collection-cell')[1]?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.collection-mask')), null, { timeout: 8000, polling: 100 })
      await sleep(350)
      const locked = await page.evaluate(() => {
        const sd = document.querySelector('.collection-detail')
        const text = (sd?.textContent || '').replace(/\s+/g, ' ').trim()
        const imgs = sd ? sd.querySelectorAll('.cd-face image, .cd-face img, .collection-detail-img img, .collection-detail-img uni-image').length : -1
        return {
          text,
          imgs,
          canvas: Boolean(sd?.querySelector('canvas')),
          hasRarity: /◆\s*(普通|稀有|史诗|传说|神话)/.test(text),
          hasSerial: /NO\.\s*\??|NO\.\s+[A-Z0-9]/i.test(text)
        }
      })
      await page.evaluate(() => { document.querySelector('[data-action="exchange-exclusive"]')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.exchange-panel')), null, { timeout: 3000, polling: 50 })
      await sleep(200)
      const confirmShort = await page.evaluate(() => {
        const panel = document.querySelector('.exchange-panel')
        const btn = panel?.querySelector('.exchange-confirm')
        return { title: panel?.querySelector('.exchange-title')?.textContent.trim(), desc: panel?.querySelector('.exchange-desc')?.textContent.trim(), label: btn?.textContent.trim(), cls: btn?.className, h: btn ? +btn.getBoundingClientRect().height.toFixed(1) : null }
      })
      await page.evaluate(() => { document.querySelector('.exchange-confirm')?.click() })
      await waitToast(page)
      const qaCollectionToast = await page.evaluate(probe, 'collection-exchange-short')
      await dev_closeExchange(page)
      await page.evaluate(() => { document.querySelector('.collection-detail-close')?.click() })
      await sleep(250)
      return { grid, liveState, detail, locked, confirmShort, qaCollectionToast }
    })

    // 6) 更新页 U01
    await step(profile, 'update', async () => {
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/update/update`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.update-page') && document.querySelector('[data-action="check-update"]')), null, { timeout: 30000, polling: 100 })
      await sleep(350)
      await shot('update-idle')
      const idle = await page.evaluate(() => {
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const btns = Array.from(document.querySelectorAll('[data-role="idle-actions"] [data-action]')).map((el) => ({ action: el.getAttribute('data-action'), text: el.textContent.trim(), cls: el.className, rect: rectEl(el) }))
        function rectEl(el) { const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const notes = document.querySelector('[data-role="update-notes"]')
        return {
          title: document.querySelector('[data-role="update-title"]')?.textContent.trim(),
          subtitle: document.querySelector('.hero-sub')?.textContent.trim(),
          appVersion: document.querySelector('[data-role="app-version"]')?.textContent.trim(),
          lastCheck: document.querySelector('[data-role="last-check"]')?.textContent.trim(),
          note: document.querySelector('[data-role="check-note"]')?.textContent.trim() || null,
          btns,
          meta: rect('[data-role="update-meta"]'),
          notes: notes ? { text: notes.textContent.replace(/\s+/g, ' ').trim(), h: +notes.getBoundingClientRect().height.toFixed(1), count: notes.querySelectorAll('.notes-item').length } : null,
          pageH: document.documentElement.scrollHeight,
          hasLatestClaim: /已是最新版本/.test(document.querySelector('.update-page')?.textContent || ''),
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      await page.evaluate(() => { document.querySelector('[data-action="check-update"]')?.click() })
      await sleep(1200)
      await shot('update-checked')
      const checked = await page.evaluate(() => ({
        title: document.querySelector('[data-role="update-title"]')?.textContent.trim(),
        subtitle: document.querySelector('.hero-sub')?.textContent.trim(),
        lastCheck: document.querySelector('[data-role="last-check"]')?.textContent.trim(),
        note: document.querySelector('[data-role="check-note"]')?.textContent.trim() || null,
        btnText: document.querySelector('[data-action="check-update"]')?.textContent.trim(),
        tone: document.querySelector('.hero')?.className,
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
      }))
      // 刷新页面仍保留最近检查时间与状态
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/update/update`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.update-page') && document.querySelector('[data-role="last-check"]')), null, { timeout: 30000, polling: 100 })
      await sleep(400)
      const reloaded = await page.evaluate(() => ({
        title: document.querySelector('[data-role="update-title"]')?.textContent.trim(),
        lastCheck: document.querySelector('[data-role="last-check"]')?.textContent.trim(),
        note: document.querySelector('[data-role="check-note"]')?.textContent.trim() || null,
        appVersion: document.querySelector('[data-role="app-version"]')?.textContent.trim()
      }))
      // 返回按钮（从个人页关于入口进入，验证回到上一页）
      await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('[data-entry="about-update"]')), null, { timeout: 30000, polling: 100 })
      await sleep(300)
      await page.evaluate(() => { document.querySelector('[data-entry="about-update"]')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.about-sheet')), null, { timeout: 4000, polling: 50 })
      await sleep(200)
      await page.evaluate(() => { document.querySelector('[data-action="open-update"]')?.click() })
      await page.waitForFunction(() => Boolean(document.querySelector('.update-page') && document.querySelector('[data-action="update-back"]')), null, { timeout: 6000, polling: 100 })
      await sleep(350)
      const viaAbout = await page.evaluate(() => ({ hash: location.hash, updateVisible: Boolean(document.querySelector('.update-page')), title: document.querySelector('[data-role="update-title"]')?.textContent.trim(), lastCheck: document.querySelector('[data-role="last-check"]')?.textContent.trim() }))
      await page.evaluate(() => { document.querySelector('[data-action="update-back"]')?.click() })
      await sleep(800)
      const backNav = await page.evaluate(() => ({ hash: location.hash, updateVisible: Boolean(document.querySelector('.update-page')), profileVisible: Boolean(document.querySelector('.profile')) }))
      return { idle, checked, reloaded, viaAbout, backNav }
    })

    // 7) 答题 Q03（错误反馈层级）
    await step(profile, 'game-q03', async () => {
      await seed(page, { coins: 260, totalAnswered: 128, totalCorrect: 96 })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/game/game?mode=daily`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.question-section') || document.querySelector('.story-overlay') || document.querySelector('.option-item') || document.querySelector('.judge-option') || document.querySelector('.fill-input')), null, { timeout: 30000, polling: 100 })
      await sleep(300)
      let wrongInfo = null
      let attempts = 0
      for (let tries = 0; tries < 12 && !wrongInfo; tries += 1) {
        attempts += 1
        const kind = await page.evaluate(() => {
          if (document.querySelector('.story-overlay')) return 'story'
          if (document.querySelector('.option-item')) return 'choice'
          if (document.querySelector('.judge-option')) return 'judge'
          if (document.querySelector('.fill-input input')) return 'fill'
          if (document.querySelector('.submit-btn')) return 'submit'
          return 'none'
        })
        if (kind === 'story') {
          await page.evaluate(() => { (document.querySelector('.story-start-btn') || document.querySelector('.story-skip-btn'))?.click() })
          await sleep(450)
          continue
        }
        if (kind === 'none') { await sleep(400); continue }
        // 尝试读取当前题正确答案
        const correctIdx = await page.evaluate(() => {
          try {
            let c = document.querySelector('.game')?.__vueParentComponent
            while (c && !(c.setupState && c.setupState.currentQuestion)) c = c.parent
            const q = c?.setupState?.currentQuestion
            if (!q) return null
            return { answer: q.answer, type: q.type }
          } catch (e) { return null }
        })
        if (kind === 'choice') {
          const pick = await page.evaluate((ans) => {
            const opts = Array.from(document.querySelectorAll('.option-item'))
            let idx = 0
            if (ans !== null && ans !== undefined && opts.length > 1) idx = (Number(ans) + 1) % opts.length
            const text = opts[idx]?.querySelector('.option-text')?.textContent.trim()
            opts[idx]?.click()
            return { idx, text }
          }, correctIdx && correctIdx.type === 'choice' ? correctIdx.answer : null)
          await page.waitForFunction(() => Boolean(document.querySelector('.result-section') || document.querySelector('.game.has-result')), null, { timeout: 8000, polling: 100 })
          await sleep(450)
          const res = await page.evaluate(() => {
            const section = document.querySelector('.result-section')
            if (!section) return { found: false }
            const mark = section.querySelector('.result-mark')
            const text = section.querySelector('.result-text')
            const tip = section.querySelector('.companion-tip')
            const exp = section.querySelector('.explanation-title')
            const wrongOpt = document.querySelector('.option-item.wrong')
            const correctOpt = document.querySelector('.option-item.correct')
            const dimOpt = document.querySelector('.option-item.dim')
            const cs = (el, p) => el ? getComputedStyle(el)[p] : null
            return {
              found: true,
              resultText: text?.textContent.replace(/\s+/g, ' ').trim(),
              resultFont: cs(text, 'fontSize'),
              resultColor: cs(text, 'color'),
              markText: mark?.textContent.trim(),
              markCls: mark?.className,
              markBg: cs(mark, 'backgroundColor'),
              markBorder: cs(mark, 'borderTopColor'),
              markBorderStyle: cs(mark, 'borderTopStyle'),
              markColor: cs(mark, 'color'),
              correctAnswerBlock: Boolean(section.querySelector('.correct-answer')),
              sessionCorrectAnswerCount: section.querySelectorAll('.correct-answer').length,
              wrongOption: wrongOpt ? { border: cs(wrongOpt, 'borderTopColor'), bg: cs(wrongOpt, 'backgroundColor'), labelBg: cs(wrongOpt.querySelector('.option-label'), 'backgroundColor'), labelColor: cs(wrongOpt.querySelector('.option-label'), 'color') } : null,
              correctOption: correctOpt ? { border: cs(correctOpt, 'borderTopColor'), bg: cs(correctOpt, 'backgroundColor') } : null,
              dimCount: document.querySelectorAll('.option-item.dim').length,
              tip: tip ? { text: tip.textContent.trim(), bg: cs(tip, 'backgroundColor'), color: cs(tip, 'color'), borderLeft: cs(tip, 'borderLeftColor'), borderLeftWidth: cs(tip, 'borderLeftWidth') } : null,
              explanationTitle: exp ? { text: exp.textContent.trim(), color: cs(exp, 'color') } : null,
              resultLineH: (() => { const el = section.querySelector('.result-line'); return el ? +el.getBoundingClientRect().height.toFixed(1) : null })(),
              resultLineDisplay: cs(section.querySelector('.result-line'), 'display'),
              doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
            }
          })
          if (res.found && res.markCls && /wrong/.test(res.markCls)) {
            wrongInfo = { pick, res, attempts }
            await shot('game-wrong')
            break
          }
          // 答对了：下一题继续
          await page.evaluate(() => { (document.querySelector('.answer-footer .next-btn') || document.querySelector('.next-btn'))?.click() })
          await sleep(900)
          await page.waitForFunction(() => Boolean(document.querySelector('.question-section') && !document.querySelector('.answer-footer')), null, { timeout: 10000, polling: 100 }).catch(() => {})
          continue
        }
        if (kind === 'judge') {
          const reward = await page.evaluate(() => {
            const opts = Array.from(document.querySelectorAll('.judge-option'))
            opts[0]?.click()
            return true
          })
          await page.waitForFunction(() => Boolean(document.querySelector('.result-section') || document.querySelector('.game.has-result')), null, { timeout: 8000, polling: 100 })
          await sleep(400)
          const isWrong = await page.evaluate(() => Boolean(document.querySelector('.judge-option.wrong')))
          if (isWrong) {
            const res = await page.evaluate(() => {
              const section = document.querySelector('.result-section')
              const w = document.querySelector('.judge-option.wrong')
              const cs = (el, p) => el ? getComputedStyle(el)[p] : null
              return {
                found: true,
                resultText: section?.querySelector('.result-text')?.textContent.replace(/\s+/g, ' ').trim(),
                correctAnswerBlock: Boolean(section?.querySelector('.correct-answer')),
                wrongJudge: w ? { border: cs(w, 'borderTopColor'), bg: cs(w, 'backgroundColor'), color: cs(w, 'color') } : null,
                tip: section?.querySelector('.companion-tip')?.textContent.trim() || null
              }
            })
            wrongInfo = { kind: 'judge', res, attempts }
            await shot('game-wrong')
            break
          }
          await page.evaluate(() => { (document.querySelector('.answer-footer .next-btn') || document.querySelector('.next-btn'))?.click() })
          await sleep(900)
          await page.waitForFunction(() => Boolean(document.querySelector('.question-section') && !document.querySelector('.answer-footer')), null, { timeout: 10000, polling: 100 }).catch(() => {})
          continue
        }
        if (kind === 'fill') {
          await page.evaluate(() => {
            const input = document.querySelector('.fill-input input')
            if (input) {
              const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
              setter.call(input, '不对的答案xyz')
              input.dispatchEvent(new Event('input', { bubbles: true }))
            }
          })
          await sleep(100)
          await page.evaluate(() => { document.querySelector('.submit-btn')?.click() })
          await page.waitForFunction(() => Boolean(document.querySelector('.result-section')), null, { timeout: 8000, polling: 100 })
          await sleep(400)
          const isWrong = await page.evaluate(() => /回答错误/.test(document.querySelector('.result-text')?.textContent || ''))
          if (isWrong) {
            wrongInfo = { kind: 'fill', res: await page.evaluate(() => ({ found: true, resultText: document.querySelector('.result-text')?.textContent.replace(/\s+/g, ' ').trim(), tip: document.querySelector('.companion-tip')?.textContent.trim() || null, correctAnswerBlock: Boolean(document.querySelector('.correct-answer')) })), attempts }
            await shot('game-wrong')
            break
          }
          await page.evaluate(() => { (document.querySelector('.answer-footer .next-btn') || document.querySelector('.next-btn'))?.click() })
          await sleep(900)
          await page.waitForFunction(() => Boolean(document.querySelector('.question-section') && !document.querySelector('.answer-footer')), null, { timeout: 10000, polling: 100 }).catch(() => {})
          continue
        }
        await sleep(400)
      }
      return { wrongInfo, attempts }
    })

    // 8) 剧情引子 Q04
    await step(profile, 'story-q04', async () => {
      await seed(page, { coins: 260 })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/game/game?mode=level&subject=history&levelId=1-1&chapter=${encodeURIComponent('第1课')}&volume=upper`, { waitUntil: 'commit', timeout: 30000 })
      let overlayAppeared = true
      try {
        await page.waitForFunction(() => Boolean(document.querySelector('.story-overlay')), null, { timeout: 12000, polling: 100 })
      } catch (e) { overlayAppeared = false }
      if (!overlayAppeared) {
        const fallback = await page.evaluate(() => ({ hash: location.hash, text: document.body.textContent.replace(/\s+/g, ' ').trim().slice(0, 200) }))
        return { overlayAppeared: false, fallback }
      }
      await sleep(500)
      await shot('story')
      const initial = await page.evaluate(() => {
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const overlay = document.querySelector('.story-overlay')
        const cs = getComputedStyle(overlay)
        const text = document.querySelector('.story-text')
        const card = document.querySelector('.story-card')
        const backdrop = document.querySelector('.option-item, .question-section')
        const start = document.querySelector('.story-start-btn')
        const skip = document.querySelector('.story-skip-btn')
        const toggle = document.querySelector('.story-clues-toggle')
        const clues = Array.from(document.querySelectorAll('.story-clue'))
        return {
          overlayBg: cs.backgroundColor,
          overlayBackdrop: cs.backdropFilter || cs.webkitBackdropFilter,
          overlayZ: cs.zIndex,
          overlayRect: rect('.story-overlay'),
          cardRect: rect('.story-card'),
          textFont: text ? getComputedStyle(text).fontSize : null,
          textLh: text ? getComputedStyle(text).lineHeight : null,
          textLen: text ? text.textContent.length : 0,
          totalClues: clues.length,
          visibleClues: clues.filter((el) => el.getBoundingClientRect().height > 0).length,
          toggle: toggle ? { text: toggle.textContent.trim(), h: +toggle.getBoundingClientRect().height.toFixed(1), exists: true } : { exists: false },
          start: start ? { text: start.textContent.trim(), h: +start.getBoundingClientRect().height.toFixed(1) } : null,
          skip: skip ? { text: skip.textContent.trim(), h: +skip.getBoundingClientRect().height.toFixed(1) } : null,
          backgroundOptionVisible: backdrop ? +(backdrop.getBoundingClientRect().height).toFixed(1) : null,
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      await page.evaluate(() => { document.querySelector('.story-clues-toggle')?.click() })
      await sleep(250)
      await shot('story-clues')
      const expanded = await page.evaluate(() => {
        const clues = Array.from(document.querySelectorAll('.story-clue'))
        const toggle = document.querySelector('.story-clues-toggle')
        return {
          visibleClues: clues.filter((el) => el.getBoundingClientRect().height > 0).length,
          totalClues: clues.length,
          toggleText: toggle?.textContent.trim(),
          overlayStillOpen: Boolean(document.querySelector('.story-overlay')),
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      await page.evaluate(() => { document.querySelector('.story-start-btn')?.click() })
      await sleep(500)
      const dismissed = await page.evaluate(() => ({ overlayOpen: Boolean(document.querySelector('.story-overlay')), questionVisible: Boolean(document.querySelector('.question-section')) }))
      return { overlayAppeared: true, initial, expanded, dismissed }
    })

    // 9) 成就 A01 / A03
    await step(profile, 'achievements', async () => {
      // 默认种子（128 答/96 对/12 天）可触发多枚解锁 → A03 批量摘要
      await seed(page, { coins: 260, totalAnswered: 128, totalCorrect: 96, studyDays: 12, level: 3, exp: 180, achievements: [] })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/achievements/achievements`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.achievement-overlay') || document.querySelector('.filter-primary')), null, { timeout: 30000, polling: 100 })
      await sleep(500)
      const unlock = await page.evaluate(() => {
        const overlay = document.querySelector('.achievement-overlay')
        if (!overlay) return { visible: false }
        const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const cs = (s, p) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : null }
        const items = Array.from(document.querySelectorAll('.summary-item')).map((el) => ({ text: el.textContent.replace(/\s+/g, ' ').trim(), w: +el.getBoundingClientRect().width.toFixed(1) }))
        return {
          visible: true,
          summaryMode: Boolean(document.querySelector('.summary-list')),
          title: document.querySelector('.unlock-title')?.textContent.trim(),
          name: document.querySelector('.achievement-name')?.textContent.trim(),
          sub: document.querySelector('.summary-sub')?.textContent.trim() || null,
          items,
          icon: document.querySelector('.summary-icon')?.textContent.trim() || null,
          close: rect('.unlock-close'),
          closeFont: cs('.unlock-close', 'fontSize'),
          acceptAll: (() => { const el = document.querySelector('[data-action="unlock-accept-all"]'); return el ? { text: el.textContent.trim(), h: +el.getBoundingClientRect().height.toFixed(1), bg: getComputedStyle(el).backgroundImage || getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color } : null })(),
          viewWall: (() => { const el = document.querySelector('[data-action="unlock-view-wall"]'); return el ? { text: el.textContent.trim(), h: +el.getBoundingClientRect().height.toFixed(1), color: getComputedStyle(el).color } : null })(),
          card: rect('.achievement-card'),
          cardBg: cs('.achievement-card', 'backgroundColor'),
          cardRadius: cs('.achievement-card', 'borderRadius'),
          legacyNextBtn: Boolean(document.querySelector('[data-action="unlock-next"]')),
          legacyQueueTip: Boolean(document.querySelector('.queue-tip, .unlock-progress, .unlock-counter')),
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      if (unlock.visible) await shot('unlock-summary')
      // 查看成就墙：关闭摘要，留在成就墙
      await page.evaluate(() => { document.querySelector('[data-action="unlock-view-wall"]')?.click() })
      await sleep(400)
      const afterViewWall = await page.evaluate(() => ({ overlayOpen: Boolean(document.querySelector('.achievement-overlay')), wallVisible: Boolean(document.querySelector('.filter-primary')), hash: location.hash }))
      // A01：筛选结构
      const a01 = await page.evaluate(() => {
        const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
        const primary = Array.from(document.querySelectorAll('[data-role="primary-filters"] .primary-chip')).map((el) => ({ series: el.getAttribute('data-series'), text: el.textContent.replace(/\s+/g, ' ').trim(), active: el.classList.contains('active'), rect: rect(el) }))
        const sub = Array.from(document.querySelectorAll('.series-sub-row .series-chip')).map((el) => ({ series: el.getAttribute('data-series'), text: el.textContent.replace(/\s+/g, ' ').trim(), rect: rect(el) }))
        const rail = document.querySelector('.series-rail')
        const inner = document.querySelector('.rail-inner')
        const wrap = document.querySelector('.series-rail-wrap')
        const fade = document.querySelector('.rail-fade')
        return {
          primary,
          subCount: sub.length,
          subFirst: sub.slice(0, 3),
          subLabel: document.querySelector('.series-sub-label')?.textContent.trim(),
          rail: rail ? { clientW: wrap ? wrap.clientWidth : rail.clientWidth, innerW: inner ? +inner.getBoundingClientRect().width.toFixed(1) : null, overflow: inner && wrap ? +(inner.getBoundingClientRect().width - wrap.clientWidth).toFixed(1) : null } : null,
          fade: fade ? { w: +fade.getBoundingClientRect().width.toFixed(1), display: getComputedStyle(fade).display } : null,
          chipH: (() => { const el = document.querySelector('.series-sub-row .series-chip'); return el ? +el.getBoundingClientRect().height.toFixed(1) : null })(),
          hasOverviewChip: sub.some((s) => s.series === 'overview'),
          hasLegacyOverviewLabel: /系列总览/.test(document.querySelector('.filter-primary')?.textContent || ''),
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      await shot('achievements')
      // 最近可拿 / 已获得 切换
      await page.evaluate(() => { document.querySelector('.primary-chip[data-series="recent"]')?.click() })
      await sleep(350)
      await shot('achievements-recent')
      const recentView = await page.evaluate(() => ({
        active: document.querySelector('.primary-chip.active')?.getAttribute('data-series'),
        panelTitle: document.querySelector('.panel-title')?.textContent.trim(),
        focusCards: document.querySelectorAll('.focus-card, .focus-list > *, .recent-item').length,
        seriesCards: document.querySelectorAll('.series-card').length,
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
      }))
      await page.evaluate(() => { document.querySelector('.primary-chip[data-series="unlocked"]')?.click() })
      await sleep(350)
      const unlockedView = await page.evaluate(() => ({
        active: document.querySelector('.primary-chip.active')?.getAttribute('data-series'),
        panelTitle: document.querySelector('.panel-title')?.textContent.trim(),
        bodyText: document.querySelector('.panel')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) || null,
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
      }))
      // 全部收下：重新触发多枚解锁并确认一次收下
      await seed(page, { coins: 260, totalAnswered: 128, totalCorrect: 96, studyDays: 12, level: 3, exp: 180, achievements: [] })
      await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/achievements/achievements`, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => Boolean(document.querySelector('.achievement-overlay')), null, { timeout: 15000, polling: 100 }).catch(() => {})
      await sleep(400)
      const beforeAccept = await page.evaluate(() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const game = pinia._s.get('game')
        return { overlay: Boolean(document.querySelector('.achievement-overlay')), unlocked: (game.achievements || []).length, summary: Boolean(document.querySelector('.summary-list')) }
      })
      await page.evaluate(() => { document.querySelector('[data-action="unlock-accept-all"]')?.click() })
      await sleep(450)
      const afterAccept = await page.evaluate(() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const game = pinia._s.get('game')
        return {
          overlay: Boolean(document.querySelector('.achievement-overlay')),
          unlocked: (game.achievements || []).length,
          storageUnlocked: (() => { try { return (game.achievements || []).length } catch (e) { return -1 } })()
        }
      })
      // 单枚成就保留原逐条风格（独立新浏览器上下文 + 最小统计量，避免旧存档干扰）
      const ctx2 = await browser.newContext({
        viewport: { width: profile.width, height: profile.height },
        deviceScaleFactor: profile.dpr,
        isMobile: true,
        hasTouch: true,
        serviceWorkers: 'block',
        reducedMotion: 'reduce'
      })
      const p2 = await ctx2.newPage()
      p2.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push({ step: 'achievements-single', text: msg.text().slice(0, 300) }) })
      p2.on('pageerror', (err) => consoleErrors.push({ step: 'achievements-single', text: String(err && err.message || err).slice(0, 300) }))
      await seed(p2, { coins: 0, totalAnswered: 1, totalCorrect: 1, studyDays: 0, level: 1, exp: 0, achievements: ['timeline_first', 'timeline_10'], streakDays: 0, maxCombo: 0, lastStudyDate: null })
      await p2.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/achievements/achievements`, { waitUntil: 'commit', timeout: 30000 })
      await p2.waitForFunction(() => Boolean(document.querySelector('.achievement-overlay') || document.querySelector('.filter-primary')), null, { timeout: 30000, polling: 100 })
      await sleep(500)
      await p2.screenshot({ path: path.join(SHOTS, `${profile.name}-unlock-single.png`) })
      const single = await p2.evaluate(() => {
        const overlay = document.querySelector('.achievement-overlay')
        if (!overlay) return { visible: false }
        const next = document.querySelector('[data-action="unlock-next"]')
        const wall = document.querySelector('[data-action="unlock-view-wall"]')
        const close = document.querySelector('[data-action="unlock-close"]')
        return {
          visible: true,
          summaryMode: Boolean(document.querySelector('.summary-list')),
          title: document.querySelector('.unlock-title')?.textContent.trim(),
          name: document.querySelector('.achievement-name')?.textContent.trim(),
          desc: document.querySelector('.achievement-desc')?.textContent.trim() || null,
          summaryItems: Array.from(document.querySelectorAll('.summary-item')).map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
          next: next ? { text: next.textContent.trim(), h: +next.getBoundingClientRect().height.toFixed(1) } : null,
          viewWall: wall ? { text: wall.textContent.trim(), h: +wall.getBoundingClientRect().height.toFixed(1) } : null,
          close: close ? { w: +close.getBoundingClientRect().width.toFixed(1), h: +close.getBoundingClientRect().height.toFixed(1) } : null,
          doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
        }
      })
      if (single.visible) {
        await p2.evaluate(() => { document.querySelector('[data-action="unlock-next"]')?.click() })
        await sleep(350)
      }
      const afterSingle = await p2.evaluate(() => ({ overlay: Boolean(document.querySelector('.achievement-overlay')), wallVisible: Boolean(document.querySelector('.filter-primary')) }))
      await p2.close()
      await ctx2.close()
      return { unlock, afterViewWall, a01, recentView, unlockedView, beforeAccept, afterAccept, single, afterSingle }
    })

    // 10) 汇总
    results[profile.name] = {
      consoleErrors,
      consoleErrorsUnexpected: consoleErrors.filter((e) => e.step !== 'k05-fail-retry'),
      steps: steps.filter((s) => s.profile === profile.name)
    }
    console.log(`${profile.name} consoleErrors=${consoleErrors.length}`)
    await context.close()
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 1))
  console.log('WROTE', OUT)
} finally {
  if (browser) await browser.close().catch(() => {})
  if (server) server.kill()
}

async function dev_closeExchange(page) {
  await page.evaluate(() => { document.querySelector('[data-action="exchange-cancel"]')?.click() })
  await sleep(150)
}
