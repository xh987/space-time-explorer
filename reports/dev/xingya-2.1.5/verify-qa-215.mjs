#!/usr/bin/env node
/**
 * 2.1.5 最终闸门 QA-215 验收：430/375 × DPR2/DPR3 四档
 * - QA-215-02 新用户：历史七上 1–5 课 BOSS 解锁 5 张卡后，owned 不含 4 件旧赠品；
 *   伙伴页集卡面板无旧赠品名/奖励图标；冷启动 2 次 0 迁移弹窗。
 * - QA-215-02 老档：首次启动迁移一次并弹汇总；访问个人页/伙伴页再重载 0 二次弹窗；
 *   不补发旧赠品、账本不动、不重复退款。
 * - QA-215-01 375 宽 AchievementUnlock 批量摘要 .summary-item-name 实测 ≥11px，430 不回归。
 * 输出 qa-215-results.json 与 qa-215-shots/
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
const PORT = Number(args.port || 8990)
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, 'qa-215-shots')
const OUT = path.join(__dirname, 'qa-215-results.json')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const PROFILES = [
  { name: '430x932-dpr2', width: 430, height: 932, dpr: 2 },
  { name: '430x932-dpr3', width: 430, height: 932, dpr: 3 },
  { name: '375x812-dpr2', width: 375, height: 812, dpr: 2 },
  { name: '375x812-dpr3', width: 375, height: 812, dpr: 3 }
]
const OLD_GIFTS = ['hair-buns', 'hat-graduate', 'ear-chain', 'back-pack']
const OLD_GIFT_NAMES = ['双丸子', '学士帽', '星垂长耳线', '双肩包']
const HISTORY_UPPER_CARDS = ['history:upper:1', 'history:upper:2', 'history:upper:3', 'history:upper:4', 'history:upper:5']
const BOSS_LEVEL_IDS = ['1-3', '2-3', '3-3', '4-3', '5-3']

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
    return {
      found: true,
      hasLegacyNotice,
      text: modal.textContent.replace(/\s+/g, ' ').trim(),
      title: modal.querySelector('.uni-modal__hd')?.textContent.trim() || null,
      content: modal.querySelector('.uni-modal__bd')?.textContent.replace(/\s+/g, ' ').trim() || null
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
    return {
      coins: Number(user?.coins) || 0,
      owned: Array.isArray(outfits.owned) ? [...outfits.owned].sort() : [],
      layers: outfits.layers || {},
      ledger: outfits.legacyItemRefunds || {},
      cards: Array.isArray(user?.companionCards?.owned) ? [...user.companionCards.owned].sort() : [],
      cardSets: user?.companionCardSets || {},
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
    }
  })
}

async function waitPinia(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
  await sleep(1200)
}

async function readCardPanel(page) {
  return page.evaluate(({ oldGifts, oldNames }) => {
    const panel = Array.from(document.querySelectorAll('.companion-section')).find((el) => el.querySelector('.companion-groups'))
    const sectionSubs = Array.from(document.querySelectorAll('.companion-section-sub')).map((el) => el.textContent.replace(/\s+/g, ' ').trim())
    const groups = panel
      ? Array.from(panel.querySelectorAll('.companion-group')).map((el) => ({
        name: el.querySelector('.companion-group-name')?.textContent.trim() || '',
        count: el.querySelector('.companion-group-count')?.textContent.trim() || '',
        state: el.querySelector('.companion-group-state')?.textContent.trim() || '',
        text: el.innerText.replace(/\s+/g, ' ').trim()
      }))
      : []
    const panelText = panel ? panel.innerText.replace(/\s+/g, ' ').trim() : ''
    const iconCount = panel ? panel.querySelectorAll('.companion-groups image, .companion-groups img, .companion-group .companion-group-icon, .companion-group .companion-group-reward').length : 0
    return {
      found: Boolean(panel),
      panelText,
      sectionSubs,
      groups,
      iconCount,
      hasOldGiftId: oldGifts.some((id) => panelText.includes(id)),
      hasOldGiftName: oldNames.some((name) => panelText.includes(name)),
      hasGiftWording: /赠\s*指定单品|赠\s*\S+帽|赠\s*\S+包/.test(panelText) || panelText.includes('指定单品'),
      historyGroup: groups.find((g) => g.name.includes('历史')) || null,
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
    }
  }, { oldGifts: OLD_GIFTS, oldNames: OLD_GIFT_NAMES })
}

async function seedAchievements(page, cfg = {}) {
  const today = todayStr()
  await page.goto(`${BASE}/?achseed=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await waitPinia(page)
  await page.evaluate(({ c, today }) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const game = pinia._s.get('game')
    const user = pinia._s.get('user')
    game.achievements = []
    game.achievementRewardPaid = []
    game.achievementItemRewardPaid = []
    game.achievementRewardVersion = 2
    game.challengeStars = {}
    game.completedChapters = []
    game.readEvents = []
    game.masteredQuestionIds = []
    game.questionStats = {}
    game.cardReview = {}
    game.wrongPracticeCorrect = 0
    game.reviewGraduatedTotal = 0
    game.perfectRounds = 0
    game.fastRounds = 0
    game.streakDays = 0
    game.maxCombo = 0
    user.nickname = '星芽同学'
    user.level = c.level ?? 3
    user.exp = c.exp ?? 180
    user.coins = c.coins ?? 260
    user.studyDays = c.studyDays ?? 12
    user.totalAnswered = c.totalAnswered ?? 128
    user.totalCorrect = c.totalCorrect ?? 96
    user.lastStudyDate = c.lastStudyDate === undefined ? null : c.lastStudyDate
    user.ownedBadges = []
    user.activeBadge = ''
    user.ownedAvatars = []
    user.avatar = ''
    const mood = user.companionMood || {}
    user.companionMood = { ...mood, date: today, value: 60, feeds: 0 }
    const exp = user.companionExpedition || {}
    user.companionExpedition = { ...exp, date: today, freeUsed: 0, paidUsed: 0 }
    if (game.saveToStorage) game.saveToStorage()
    if (user.saveToStorage) user.saveToStorage()
    try { window.dispatchEvent(new Event('pagehide')) } catch (e) { /* 触发异步落盘 */ }
  }, { c: cfg, today })
  await sleep(900)
}

async function measureSummaryNames(page) {
  return page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('.summary-item-name'))
    const items = nodes.map((el) => {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return {
        text: el.textContent.trim(),
        fontSize: cs.fontSize,
        px: +parseFloat(cs.fontSize).toFixed(2),
        lineHeight: cs.lineHeight,
        w: +r.width.toFixed(1),
        h: +r.height.toFixed(1),
        scrollW: el.scrollWidth,
        clientW: el.clientWidth,
        whiteSpace: cs.whiteSpace,
        overflow: cs.textOverflow
      }
    })
    return {
      visible: Boolean(document.querySelector('.achievement-overlay')),
      summaryMode: Boolean(document.querySelector('.summary-list')),
      count: nodes.length,
      items,
      minPx: items.length ? Math.min(...items.map((i) => i.px)) : 0,
      maxPx: items.length ? Math.max(...items.map((i) => i.px)) : 0,
      allSingleLine: items.every((i) => i.whiteSpace === 'nowrap' && i.h <= parseFloat(i.lineHeight || '0') * 2.2 + 2 || i.h <= 24),
      card: (() => { const el = document.querySelector('.achievement-card'); if (!el) return null; const r = el.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), sw: el.scrollWidth, cw: el.clientWidth } })(),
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

      // ==================== QA-215-02 新用户 ====================
      // 1) 新用户首次打开：无迁移弹窗
      await step('fresh_no_modal', async () => {
        await page.goto(`${BASE}/?fresh=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
        await waitPinia(page)
        const modal = await readModal(page)
        const state = await readUserState(page)
        return { modal, state: { coins: state.coins, owned: state.owned, ledger: state.ledger, cards: state.cards, doc: state.doc } }
      })

      // 2) 构造历史七上 1–5 课 BOSS 已通关；进入个人页触发 unlockCardsFromProgress 解锁 5 张卡
      await step('new_user_boss_5_cards', async () => {
        await page.evaluate(({ levelIds }) => {
          const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
          const game = pinia._s.get('game')
          const user = pinia._s.get('user')
          const progress = { ...(game.levelProgress || {}) }
          levelIds.forEach((id) => {
            progress[id] = { ...(progress[id] || {}), completed: true, stars: 1, bestScore: 60, lastPlayed: Date.now() }
          })
          game.levelProgress = progress
          user.companionCards = { owned: [], dup: {} }
          user.companionCardSets = { claimed: [], seeded: false }
          if (game.saveToStorage) game.saveToStorage()
          if (user.saveToStorage) user.saveToStorage()
          try { window.dispatchEvent(new Event('pagehide')) } catch (e) { /* 触发异步落盘 */ }
        }, { levelIds: BOSS_LEVEL_IDS })
        await sleep(900)
        await page.goto(`${BASE}/?boss=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
        await waitPinia(page)
        await page.waitForFunction(() => Boolean(document.querySelector('.profile')), null, { timeout: 15000, polling: 100 })
        await sleep(900)
        const modal = await readModal(page)
        const state = await readUserState(page)
        await shot('new-profile-after-boss')
        return {
          modal: { found: modal.found, hasLegacyNotice: modal.hasLegacyNotice },
          cards: state.cards,
          owned: state.owned,
          ledger: state.ledger,
          checks: {
            noLegacyModal: !modal.hasLegacyNotice,
            unlocked5: HISTORY_UPPER_CARDS.every((id) => state.cards.includes(id)),
            cardCount: state.cards.length,
            noOldGifts: OLD_GIFTS.every((id) => !state.owned.includes(id))
          }
        }
      })

      // 3) 伙伴页：集卡面板无旧赠品名/图标；settleCompanion 不补发旧赠品
      await step('new_companion_card_panel', async () => {
        await page.goto(`${BASE}/?panel=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.companion-groups')), null, { timeout: 30000, polling: 100 })
        await sleep(1400)
        await pauseHero(page)
        await page.evaluate(() => document.querySelector('.companion-groups')?.scrollIntoView({ block: 'center' }))
        await sleep(300)
        await shot('new-companion-card-panel')
        const panel = await readCardPanel(page)
        const state = await readUserState(page)
        return {
          panel,
          owned: state.owned,
          ledger: state.ledger,
          checks: {
            panelFound: panel.found,
            noOldGiftId: !panel.hasOldGiftId,
            noOldGiftName: !panel.hasOldGiftName,
            noGiftWording: !panel.hasGiftWording && panel.panelText.includes('集齐 5 张成套'),
            noRewardIcon: panel.iconCount === 0,
            historyState: panel.historyGroup?.state === '已集齐' && panel.historyGroup?.count === '5/5',
            noOldGiftsOwned: OLD_GIFTS.every((id) => !state.owned.includes(id)),
            ownedMin: state.owned
          }
        }
      })

      // 4) 新用户冷启动 1：0 迁移弹窗
      await step('new_cold_start_1', async () => {
        await page.goto(`${BASE}/?cold1=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
        await waitPinia(page)
        const modal = await readModal(page)
        const state = await readUserState(page)
        await shot('new-cold-start-1')
        return {
          modal: { found: modal.found, hasLegacyNotice: modal.hasLegacyNotice, text: modal.content || '' },
          owned: state.owned,
          cards: state.cards,
          ledger: state.ledger,
          checks: {
            noModal: !modal.found && !modal.hasLegacyNotice,
            noOldGifts: OLD_GIFTS.every((id) => !state.owned.includes(id)),
            kept5Cards: HISTORY_UPPER_CARDS.every((id) => state.cards.includes(id))
          }
        }
      })

      // 5) 新用户冷启动 2：0 迁移弹窗
      await step('new_cold_start_2', async () => {
        await page.goto(`${BASE}/?cold2=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
        await waitPinia(page)
        const modal = await readModal(page)
        const state = await readUserState(page)
        await shot('new-cold-start-2')
        return {
          modal: { found: modal.found, hasLegacyNotice: modal.hasLegacyNotice, text: modal.content || '' },
          owned: state.owned,
          cards: state.cards,
          ledger: state.ledger,
          checks: {
            noModal: !modal.found && !modal.hasLegacyNotice,
            noOldGifts: OLD_GIFTS.every((id) => !state.owned.includes(id)),
            kept5Cards: HISTORY_UPPER_CARDS.every((id) => state.cards.includes(id))
          }
        }
      })

      // ==================== QA-215-02 老档迁移 ====================
      // 6) 构造老档：含旧赠品 + 金币旧件 + 已完成历史七上 5 张卡
      await step('seed_old_save', async () => {
        const seeded = await page.evaluate(({ cards }) => {
          const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
          const user = pinia._s.get('user')
          user.nickname = '老玩家'
          user.coins = 500
          user.totalAnswered = 12
          user.totalCorrect = 8
          user.companionCards = { owned: [...cards], dup: {} }
          user.companionCardSets = { claimed: [], seeded: false }
          user.companionOutfits = {
            owned: ['hair-short', ...['hair-buns', 'hat-graduate'], 'hat-paper-boat'].sort(),
            wearing: '',
            wearingCharacter: '',
            illustrationRefunded: false,
            outfitRefunds: {},
            legacyItemRefunds: {},
            layers: { hair: 'hair-short', headwear: 'hat-paper-boat' }
          }
          if (user.saveToStorage) user.saveToStorage()
          try { window.dispatchEvent(new Event('pagehide')) } catch (e) { /* 触发异步落盘 */ }
          return {
            coins: user.coins,
            owned: user.companionOutfits.owned,
            ledger: user.companionOutfits.legacyItemRefunds
          }
        }, { cards: HISTORY_UPPER_CARDS })
        await sleep(1000)
        return seeded
      })

      // 7) 老档首次启动：迁移一次并弹汇总（退 hair-short 180；旧赠品记 0）
      await step('old_first_launch_migration', async () => {
        await page.goto(`${BASE}/?old=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
        await waitPinia(page)
        await sleep(400)
        const modal = await readModal(page)
        await shot('old-migration-modal')
        if (modal.found) await dismissLegacyModal(page)
        await sleep(300)
        const state = await readUserState(page)
        const expectedLedger = { 'hair-buns': 0, 'hair-short': 180, 'hat-graduate': 0 }
        return {
          modal,
          state: { coins: state.coins, owned: state.owned, ledger: state.ledger, cards: state.cards, layers: { hair: state.layers.hair, headwear: state.layers.headwear }, doc: state.doc },
          checks: {
            legacyModalShown: modal.found && modal.hasLegacyNotice && modal.title === '旧件下架',
            refunded180: state.coins === 680 && /已返还 180 金币/.test(modal.content || ''),
            expectedOwned: sameJson(state.owned, ['hat-paper-boat']),
            expectedLedger: sameJson(state.ledger, expectedLedger),
            hairLayerCleared: state.layers.hair === '',
            newLayerKept: state.layers.headwear === 'hat-paper-boat',
            noOldGifts: OLD_GIFTS.every((id) => !state.owned.includes(id))
          }
        }
      })

      // 8) 迁移后访问个人页：settleCompanion/settleCardSetRewards/unlock 不补发旧赠品、不改账本
      await step('old_visit_profile', async () => {
        await page.goto(`${BASE}/?oldprofile=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
        await waitPinia(page)
        await page.waitForFunction(() => Boolean(document.querySelector('.profile')), null, { timeout: 15000, polling: 100 })
        await sleep(900)
        const modal = await readModal(page)
        const state = await readUserState(page)
        await shot('old-profile-after-migration')
        const expectedLedger = { 'hair-buns': 0, 'hair-short': 180, 'hat-graduate': 0 }
        return {
          modal: { found: modal.found, hasLegacyNotice: modal.hasLegacyNotice },
          owned: state.owned,
          coins: state.coins,
          ledger: state.ledger,
          checks: {
            noSecondModal: !modal.found && !modal.hasLegacyNotice,
            noOldGifts: OLD_GIFTS.every((id) => !state.owned.includes(id)),
            expectedOwned: sameJson(state.owned, ['hat-paper-boat']),
            expectedLedger: sameJson(state.ledger, expectedLedger),
            coinsKept: state.coins === 680
          }
        }
      })

      // 9) 迁移后访问伙伴页：集卡面板无旧赠品名/图标，仍不补发
      await step('old_visit_companion', async () => {
        await page.goto(`${BASE}/?oldcompanion=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.companion-groups')), null, { timeout: 30000, polling: 100 })
        await sleep(1400)
        await pauseHero(page)
        await page.evaluate(() => document.querySelector('.companion-groups')?.scrollIntoView({ block: 'center' }))
        await sleep(300)
        await shot('old-companion-card-panel')
        const modal = await readModal(page)
        const panel = await readCardPanel(page)
        const state = await readUserState(page)
        const expectedLedger = { 'hair-buns': 0, 'hair-short': 180, 'hat-graduate': 0 }
        return {
          modal: { found: modal.found, hasLegacyNotice: modal.hasLegacyNotice },
          panel,
          owned: state.owned,
          ledger: state.ledger,
          checks: {
            noSecondModal: !modal.found && !modal.hasLegacyNotice,
            noOldGiftId: !panel.hasOldGiftId,
            noOldGiftName: !panel.hasOldGiftName,
            noGiftWording: !panel.hasGiftWording && panel.panelText.includes('集齐 5 张成套'),
            noRewardIcon: panel.iconCount === 0,
            historyState: panel.historyGroup?.state === '已集齐',
            noOldGifts: OLD_GIFTS.every((id) => !state.owned.includes(id)),
            expectedLedger: sameJson(state.ledger, expectedLedger)
          }
        }
      })

      // 10) 重载：0 第二次迁弹窗、不重复退款
      await step('old_reload_no_second_modal', async () => {
        await page.goto(`${BASE}/?oldreload=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
        await waitPinia(page)
        const modal = await readModal(page)
        const state = await readUserState(page)
        await shot('old-reload')
        const expectedLedger = { 'hair-buns': 0, 'hair-short': 180, 'hat-graduate': 0 }
        return {
          modal: { found: modal.found, hasLegacyNotice: modal.hasLegacyNotice, text: modal.content || '' },
          coins: state.coins,
          owned: state.owned,
          ledger: state.ledger,
          checks: {
            noSecondModal: !modal.found && !modal.hasLegacyNotice,
            noDoubleRefund: state.coins === 680,
            expectedOwned: sameJson(state.owned, ['hat-paper-boat']),
            expectedLedger: sameJson(state.ledger, expectedLedger),
            noOldGifts: OLD_GIFTS.every((id) => !state.owned.includes(id))
          }
        }
      })

      // ==================== QA-215-01 A03 批量摘要字号 ====================
      await step('qa_215_01_summary_item_name', async () => {
        await seedAchievements(page, { coins: 260, totalAnswered: 128, totalCorrect: 96, studyDays: 12, level: 3, exp: 180 })
        await page.goto(`${BASE}/?summary=${Date.now()}#/packageQuiz/achievements/achievements`, { waitUntil: 'commit', timeout: 30000 })
        await page.waitForFunction(() => Boolean(document.querySelector('.achievement-overlay')), null, { timeout: 15000, polling: 100 }).catch(() => {})
        await sleep(500)
        await shot('achievement-unlock-summary')
        const measured = await measureSummaryNames(page)
        return {
          ...measured,
          checks: {
            summaryVisible: measured.visible && measured.summaryMode,
            minPxAtLeast11: measured.minPx >= 11,
            count: measured.count,
            noOverflow: measured.doc.sw === measured.doc.inner
          }
        }
      })

      const unexpectedErrors = consoleErrors.filter((e) => !/favicon|Failed to load resource/i.test(e.text || ''))
      const allChecks = steps.every((s) => s.ok && (!s.value || !s.value.checks || Object.values(s.value.checks).every(Boolean)))
      results[profile.name] = {
        steps,
        consoleErrors,
        consoleErrorsUnexpected: unexpectedErrors,
        allOk: steps.every((s) => s.ok),
        allChecks,
        docNoOverflow: steps.filter((s) => s.ok && s.value && s.value.doc).every((s) => s.value.doc.sw === s.value.doc.inner)
      }
      console.log(`${profile.name} steps=${steps.filter((s) => s.ok).length}/${steps.length} checks=${allChecks} consoleErrors=${consoleErrors.length}`)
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
