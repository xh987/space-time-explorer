/**
 * 星芽成就解锁（23 成就 / 100 件饰品）浏览器验收：
 * 430/375 × DPR2/DPR3：成就页（锁定）、达成后（普通发放 + 内容审核中 + 神话样式 + 奖励）、
 * 解锁件试穿/穿戴、未批准审核件不可拥有/试穿为已拥有、旧成就系列回归、老存档首次进入补算补发。
 *
 * 用法：node reports/dev/xingya-beta9/achievement-unlock-verify.mjs [--port 8969] [--site dist/build/h5]
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const ROOT = '/workspace/space-time-explorer-rbcsle3h'
const args = process.argv.slice(2)
const argOf = (name, fallback) => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const PORT = Number(argOf('--port', '8969'))
const SITE = argOf('--site', 'dist/build/h5')
const ONLY = argOf('--only', '')
const BASE = `http://127.0.0.1:${PORT}`
const SHOT_DIR = path.join(ROOT, 'reports/dev/xingya-beta9/achievement-unlock-shots')
const RESULTS_PATH = path.join(ROOT, 'reports/dev/xingya-beta9/achievement-unlock-results.json')
fs.mkdirSync(SHOT_DIR, { recursive: true })

const PROFILES = [
  { name: '430x932-dpr2', width: 430, height: 932, dpr: 2 },
  { name: '430x932-dpr3', width: 430, height: 932, dpr: 3 },
  { name: '375x812-dpr2', width: 375, height: 812, dpr: 2 },
  { name: '375x812-dpr3', width: 375, height: 812, dpr: 3 }
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT), SITE_ROOT: path.resolve(ROOT, SITE) },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => reject(new Error(`serve-site timeout: ${out}`)), 12000)
    child.stdout.on('data', (c) => {
      out += c.toString()
      if (out.includes('[serve-site]')) {
        clearTimeout(timer)
        resolve(child)
      }
    })
    child.stderr.on('data', (c) => { out += c.toString() })
  })
}

const piniaReady = () => Boolean(
  document.querySelector('#app') &&
  document.querySelector('#app').__vue_app__ &&
  document.querySelector('#app').__vue_app__.config.globalProperties.$pinia &&
  document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('user') &&
  document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('game')
)

async function waitApp(page) {
  await page.waitForFunction(piniaReady, null, { timeout: 30000 })
}

async function dismissUnlockOverlay(page) {
  for (let i = 0; i < 40; i++) {
    const visible = await page.evaluate(() => Boolean(document.querySelector('.achievement-overlay')))
    if (!visible) return
    await page.evaluate(() => {
      const skip = document.querySelector('.achievement-overlay .skip-btn')
      if (skip) { skip.click(); return }
      const btn = document.querySelector('.achievement-overlay .continue-btn')
      if (btn) btn.click()
    })
    await sleep(120)
  }
}

async function clickSeries(page, name) {
  await page.evaluate((seriesName) => {
    const chips = [...document.querySelectorAll('.series-chip')]
    const chip = chips.find((el) => (el.querySelector('.chip-name')?.textContent || '').trim() === seriesName)
    if (chip) chip.click()
  }, name)
  await page.waitForFunction((seriesName) => {
    const detail = document.querySelector('.detail-name')
    return detail && detail.textContent.trim() === seriesName
  }, name, { timeout: 10000, polling: 50 })
  await dismissUnlockOverlay(page)
}

async function readAchievementPage(page) {
  return page.evaluate(() => {
    const tiles = [...document.querySelectorAll('.tile')]
    const readTile = (el) => ({
      name: (el.querySelector('.name')?.textContent || '').trim(),
      tag: (el.querySelector('.tag')?.textContent || '').trim(),
      tagColor: el.querySelector('.tag') ? getComputedStyle(el.querySelector('.tag')).color : '',
      desc: (el.querySelector('.desc')?.textContent || '').trim(),
      detail: (el.querySelector('.detail')?.textContent || '').trim(),
      num: (el.querySelector('.num')?.textContent || '').trim(),
      state: (el.querySelector('.state')?.textContent || '').trim(),
      locked: el.classList.contains('locked'),
      hasLock: Boolean(el.querySelector('.lock')),
      rewards: [...el.querySelectorAll('.reward-chip')].map((r) => ({
        text: r.textContent.trim(),
        owned: r.classList.contains('owned'),
        pending: r.classList.contains('pending')
      })),
      hasRewards: Boolean(el.querySelector('.rewards'))
    })
    const find = (name) => {
      const el = tiles.find((t) => (t.querySelector('.name')?.textContent || '').trim() === name)
      return el ? readTile(el) : null
    }
    const seriesChips = [...document.querySelectorAll('.series-chip .chip-name')]
      .map((n) => n.textContent.trim())
      .filter((name) => name !== '系列总览')
    return {
      heroTitle: (document.querySelector('.hero-title')?.textContent || '').trim(),
      heroSub: (document.querySelector('.hero-sub')?.textContent || '').trim(),
      detailCount: (document.querySelector('.detail-count')?.textContent || '').trim(),
      detailDesc: (document.querySelector('.detail-desc')?.textContent || '').trim(),
      seriesChips,
      tileCount: tiles.length,
      lockedCount: tiles.filter((el) => el.classList.contains('locked')).length,
      tiles: tiles.map(readTile),
      firstAnswers: find('开学新装扮'),
      studySeven: find('七日共读'),
      fragments: find('残片储蓄罐'),
      contentCivic: find('法治与公共记忆·审核后发放'),
      contentHistory: find('历史记忆与文字·审核后发放'),
      mythic: find('三百星远征'),
      accuracy75: find('稳准第一步'),
      accuracy90: find('严谨学者'),
      fragmentsChip: [...document.querySelectorAll('.series-chip')]
        .find((c) => (c.querySelector('.chip-name')?.textContent || '').trim() === '星芽装扮')
        ? [...document.querySelectorAll('.series-chip')]
          .find((c) => (c.querySelector('.chip-name')?.textContent || '').trim() === '星芽装扮')
          .querySelector('.chip-count')?.textContent.trim()
        : '',
      store: (() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const game = pinia._s.get('game')
        const user = pinia._s.get('user')
        return {
          achievements: (game.achievements || []).slice(),
          rewardPaid: (game.achievementRewardPaid || []).slice(),
          itemRewardPaid: (game.achievementItemRewardPaid || []).slice(),
          owned: (user.companionOutfits && user.companionOutfits.owned) ? user.companionOutfits.owned.slice() : [],
          layers: { ...((user.companionOutfits && user.companionOutfits.layers) || {}) },
          coins: user.coins,
          totalAnswered: user.totalAnswered,
          fragments: user.companionCollection && user.companionCollection.fragments
        }
      })()
    }
  })
}

async function resetFresh(page) {
  await page.evaluate(() => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const game = pinia._s.get('game')
    const user = pinia._s.get('user')
    game.achievements = []
    game.achievementRewardPaid = []
    game.achievementItemRewardPaid = []
    game.streakDays = 0
    game.masteredQuestionIds = []
    game.questionStats = {}
    game.cardReview = {}
    game.levelProgress = {}
    game.challengeStars = {}
    game.completedChapters = []
    game.readEvents = []
    game.achievementRewardVersion = 2
    user.companionOutfits = { owned: [], layers: {} }
    user.companionCollection = { ...(user.companionCollection || {}), owned: [], fragments: 0, exclusive: {} }
    user.totalAnswered = 0
    user.totalCorrect = 0
    user.studyDays = 0
    user.questionStats = {}
    user.cardReview = {}
    user.masteredQuestionIds = []
    user.coins = 100
    user.exp = 0
    user.level = 1
    game.saveToStorage()
    user.saveToStorage()
  })
}

async function seedUnlocked(page) {
  await page.evaluate(() => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const game = pinia._s.get('game')
    const user = pinia._s.get('user')
    game.achievements = []
    game.achievementRewardPaid = []
    game.achievementItemRewardPaid = []
    game.streakDays = 0
    game.masteredQuestionIds = []
    game.questionStats = {}
    game.cardReview = {}
    game.levelProgress = {}
    game.challengeStars = {}
    game.completedChapters = []
    game.readEvents = []
    game.achievementRewardVersion = 2
    user.companionOutfits = { owned: [], layers: {} }
    const ownedCollectibles = []
    for (const prefix of ['his', 'geo']) {
      for (let i = 1; i <= 20; i++) ownedCollectibles.push(`${prefix}-${String(i).padStart(3, '0')}`)
    }
    user.companionCollection = {
      ...(user.companionCollection || {}),
      owned: ownedCollectibles,
      fragments: 120,
      exclusive: {}
    }
    user.totalAnswered = 30
    user.totalCorrect = 24
    user.studyDays = 7
    user.lastStudyDate = new Date().toISOString().slice(0, 10)
    const qs = {}
    const now = Date.now()
    for (let i = 0; i < 150; i++) {
      qs[`ls-ach-${i}`] = { count: 1, correct: 1, lastAnswered: now, lesson: 'ach' }
      qs[`md-ach-${i}`] = { count: 1, correct: 1, lastAnswered: now, lesson: 'ach' }
    }
    user.cardReview = {}
    game.questionStats = qs
    user.coins = 100
    user.exp = 0
    user.level = 1
    game.saveToStorage()
    user.saveToStorage()
  })
}

const failures = []
const results = []
const server = await startServer()
const browser = await chromium.launch({
  executablePath: '/opt/google/chrome/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
})

try {
  for (const profile of PROFILES.filter((p) => !ONLY || p.name.includes(ONLY))) {
    const row = {
      profile: profile.name,
      failures: [],
      consoleErrors: [],
      locked: null,
      unlocked: null,
      companion: null,
      oldSeries: null,
      oldSaveBackfill: null
    }
    const t0 = Date.now()
    const ctx = await browser.newContext({
      viewport: { width: profile.width, height: profile.height },
      deviceScaleFactor: profile.dpr,
      serviceWorkers: 'block'
    })
    const page = await ctx.newPage()
    page.on('console', (msg) => {
      if (msg.type() === 'error') row.consoleErrors.push(msg.text().slice(0, 300))
    })
    page.on('pageerror', (err) => row.consoleErrors.push(`pageerror: ${String(err).slice(0, 300)}`))
    const fail = (msg) => row.failures.push(msg)
    const expect = (ok, msg) => { if (!ok) fail(msg) }
    const shot = async (name, opts = {}) => {
      const file = path.join(SHOT_DIR, `${profile.name}-${name}.jpg`)
      if (opts.locator) {
        await opts.locator.scrollIntoViewIfNeeded()
        await sleep(120)
        await opts.locator.screenshot({ path: file, type: 'jpeg', quality: 90, timeout: 30000 })
      } else {
        await page.screenshot({ path: file, type: 'jpeg', quality: 90, timeout: 30000 })
      }
      return path.relative(ROOT, file)
    }

    // ---------- A. 达成前（全新档） ----------
    await page.goto(`${BASE}/#/packageQuiz/achievements/achievements`, { waitUntil: 'commit', timeout: 30000 })
    await waitApp(page)
    await page.waitForFunction(() => Boolean(document.querySelector('.page .hero-title')), null, { timeout: 15000 })
    await resetFresh(page)
    await page.reload({ waitUntil: 'commit', timeout: 30000 })
    await waitApp(page)
    await page.waitForFunction(() => Boolean(document.querySelector('.series-chip') && document.querySelectorAll('.series-chip').length > 20), null, { timeout: 15000 })
    const overviewSeries = await page.evaluate(() => [...document.querySelectorAll('.series-chip .chip-name')]
      .map((n) => n.textContent.trim())
      .filter((name) => name !== '系列总览'))
    await clickSeries(page, '星芽装扮')
    await page.waitForFunction(() => document.querySelectorAll('.tile').length === 23, null, { timeout: 10000 })
    await dismissUnlockOverlay(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    await sleep(200)
    const locked = await readAchievementPage(page)
    row.locked = {
      tileCount: locked.tileCount,
      lockedCount: locked.lockedCount,
      firstAnswers: locked.firstAnswers,
      mythic: locked.mythic,
      accuracy75: locked.accuracy75,
      seriesChips: locked.seriesChips,
      overviewSeriesCount: overviewSeries.length,
      firstShot: await shot('ach-locked')
    }
    expect(overviewSeries.length === 31, `overview series count expected 31 got ${overviewSeries.length}`)
    expect(overviewSeries.includes('答题量') && overviewSeries.includes('旅途收藏'), 'overview 应保留旧成就系列')
    expect(overviewSeries.includes('星芽装扮'), 'overview 应含星芽装扮系列')
    expect(locked.tileCount === 23 && locked.lockedCount === 23, `locked tiles expected 23/23 got ${locked.tileCount}/${locked.lockedCount}`)
    expect(locked.firstAnswers && locked.firstAnswers.name === '开学新装扮' && locked.firstAnswers.desc.includes('累计作答 30'), '开学新装扮名称/描述缺失')
    expect(locked.firstAnswers && locked.firstAnswers.num === '0/30', `开学新装扮初始进度应为 0/30，实际 ${locked.firstAnswers && locked.firstAnswers.num}`)
    expect(locked.firstAnswers && locked.firstAnswers.state === '未获得' && locked.firstAnswers.locked, '未达成件应显示未获得并锁定')
    expect(locked.firstAnswers && locked.firstAnswers.tag === '普通', '稀有度标签应为普通')
    expect(locked.firstAnswers && locked.firstAnswers.rewards.length === 5, `开学新装扮应显示 5 件奖励，实际 ${locked.firstAnswers && locked.firstAnswers.rewards.length}`)
    expect(locked.firstAnswers && locked.firstAnswers.rewards.every((r) => !r.owned && r.text && !r.text.includes('审核中')), '未达成普通奖励不应显示已拥有/审核中')
    expect(locked.firstAnswers && locked.firstAnswers.rewards.some((r) => r.text.includes('音符发夹')), '奖励应显示物品名称（音符发夹）')
    expect(locked.mythic && locked.mythic.tag === '神话', `神话标签/样式缺失，实际 ${locked.mythic && locked.mythic.tag}`)
    expect(locked.mythic && locked.mythic.tagColor === 'rgb(184, 50, 128)', `神话颜色不符：${locked.mythic && locked.mythic.tagColor}`)
    expect(locked.mythic && locked.mythic.rewards.length === 4 && locked.mythic.num === '0/300', '神话成就应显示 4 件奖励与 0/300 进度')
    expect(locked.accuracy75 && locked.accuracy75.detail.includes('首通 0/100 题') && locked.accuracy75.detail.includes('正确率 0%'), `双条件进度展示异常：${locked.accuracy75 && locked.accuracy75.detail}`)
    expect(locked.accuracy90 && locked.accuracy90.detail.includes('首通 0/500 题') && locked.accuracy90.detail.includes('≥90%'), '严谨学者应显示样本+正确率双条件')
    expect(locked.contentCivic && locked.contentCivic.rewards.length === 5 && locked.contentCivic.rewards.filter((r) => r.pending && r.text.includes('审核中')).length === 5, '审核成就在未达成时奖励应标审核中')
    expect(locked.contentCivic && locked.contentCivic.state === '未获得' && locked.contentCivic.locked, '未达成审核成就应锁定显示未获得')
    expect(locked.detailDesc.includes('100 件') && locked.detailCount === '0/23', `系列头部计数异常：${locked.detailCount} ${locked.detailDesc}`)
    expect(locked.seriesChips.length === 31 && locked.seriesChips.includes('星芽装扮'), '系列导航应含星芽装扮')

    // ---------- B. 达成后（普通发放 + 内容审核中） ----------
    await seedUnlocked(page)
    await sleep(400)
    await page.reload({ waitUntil: 'commit', timeout: 30000 })
    await waitApp(page)
    await page.waitForFunction(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const u = pinia._s.get('user')
      return u.totalAnswered === 30 && (u.companionCollection?.fragments || 0) === 120
    }, null, { timeout: 10000, polling: 100 })
    await page.waitForFunction(() => Boolean(document.querySelector('.series-chip') && document.querySelectorAll('.series-chip').length > 20), null, { timeout: 15000 })
    await dismissUnlockOverlay(page)
    await clickSeries(page, '星芽装扮')
    await page.waitForFunction(() => document.querySelectorAll('.tile').length === 23, null, { timeout: 10000 })
    await dismissUnlockOverlay(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    await sleep(250)
    const unlocked = await readAchievementPage(page)
    const rewardItemsOfView = (tile) => (tile ? tile.rewards.map((r) => r.text) : [])
    row.unlocked = {
      detailCount: unlocked.detailCount,
      firstAnswers: unlocked.firstAnswers,
      studySeven: unlocked.studySeven,
      fragments: unlocked.fragments,
      contentCivic: unlocked.contentCivic,
      contentHistory: unlocked.contentHistory,
      mythic: unlocked.mythic,
      store: unlocked.store,
      topShot: await shot('ach-unlocked')
    }
    // 7 个普通成就（含首次收藏 10 种）+ 2 个审核成就进度达成闩锁 = 9/23
    expect(unlocked.detailCount === '9/23', `星芽解锁计数应为 9/23（7 普通 + 2 审核闩锁），实际 ${unlocked.detailCount}`)
    for (const name of ['ach-first-answers', 'ach-study-seven-days', 'ach-fragments-120', 'ach-collection-forty', 'ach-subject-history-100', 'ach-subject-morality-100', 'ach-content-civic-law-review', 'ach-content-history-print-review']) {
      expect(unlocked.store.achievements.includes(name), `达成后应闩锁成就 ${name}`)
    }
    expect(unlocked.store.achievements.includes('first_blood'), '旧成就 first_blood 应仍可正常解锁')
    expect(unlocked.store.rewardPaid.includes('first_blood'), '旧成就金币/经验账本应仍写入')
    expect(unlocked.store.coins > 100, `旧成就金币奖励应仍发放，coins=${unlocked.store.coins}`)
    expect(unlocked.firstAnswers && unlocked.firstAnswers.state === '已获得' && !unlocked.firstAnswers.locked, `开学新装扮应显示已获得，实际 ${unlocked.firstAnswers && unlocked.firstAnswers.state}`)
    expect(unlocked.firstAnswers && unlocked.firstAnswers.rewards.length === 5 && unlocked.firstAnswers.rewards.every((r) => r.owned && !r.pending), '开学新装扮 5 件奖励应显示已发放')
    expect(unlocked.firstAnswers && unlocked.firstAnswers.num === '30/30', '开学新装扮进度应 30/30')
    // 普通成就奖励入 owned + 账本；审核成就奖励全部不入账
    const firstRewardIds = ['ah1-clip-music', 'ah1-clip-bow', 'ah1-clip-daisy', 'ah1-clip-pearl', 'ah1-clip-key']
    for (const id of firstRewardIds) {
      expect(unlocked.store.owned.includes(id), `普通成就奖励应发放入 owned：${id}`)
      expect(unlocked.store.itemRewardPaid.includes(`ach-first-answers:${id}`), `普通成就奖励应记幂等账本：${id}`)
    }
    for (const id of ['cw6-clip-ore', 'cw8-tool-weight', 'cw6-tool-protection-handbook', 'cw6-tool-red-storybook']) {
      expect(unlocked.store.owned.includes(id), `残片储蓄罐奖励应发放：${id}`)
    }
    const holdIds = [
      'cw4-clip-flag', 'cw2-clip-constitution', 'cw7-clip-class-scroll', 'cw7-back-civil-code-scroll', 'cw4-clip-medal-rays',
      'cw4-clip-founding-medal', 'cw5-clip-typeblock', 'cw5-back-scroll', 'cw7-clip-may-fourth', 'cw7-back-bamboo-roll'
    ]
    for (const id of holdIds) {
      expect(!unlocked.store.owned.includes(id), `内容审核件不得提前发放进 owned：${id}`)
    }
    expect(!unlocked.store.itemRewardPaid.some((k) => k.startsWith('ach-content-')), '内容审核件不得写入发放账本')
    // 审核成就 UI：只显示进度已达成 / 内容审核中，不显示已拥有
    expect(unlocked.contentCivic && unlocked.contentCivic.state === '内容审核中', `审核成就状态应为内容审核中，实际 ${unlocked.contentCivic && unlocked.contentCivic.state}`)
    expect(unlocked.contentCivic && unlocked.contentCivic.detail.includes('进度已达成') && unlocked.contentCivic.detail.includes('内容审核中'), `审核成就详情应含进度已达成/内容审核中：${unlocked.contentCivic && unlocked.contentCivic.detail}`)
    expect(unlocked.contentCivic && unlocked.contentCivic.rewards.length === 5 && unlocked.contentCivic.rewards.every((r) => !r.owned && r.pending && r.text.includes('审核中')), '审核成就 5 件奖励应全部待审核且非已拥有')
    expect(unlocked.contentCivic && !rewardItemsOfView(unlocked.contentCivic).some((t) => t.includes('已拥有')), '审核成就不得显示已拥有')
    expect(unlocked.contentHistory && unlocked.contentHistory.state === '内容审核中' && unlocked.contentHistory.rewards.every((r) => !r.owned && r.pending), '历史记忆审核成就显示异常')
    expect(unlocked.mythic && unlocked.mythic.tag === '神话' && unlocked.mythic.tagColor === 'rgb(184, 50, 128)', '神话样式在达成前后应保持')
    expect(unlocked.studySeven && unlocked.studySeven.rewards.every((r) => r.owned), '七日共读奖励应全部已发放')
    expect(unlocked.fragments && unlocked.fragments.state === '已获得' && unlocked.fragments.rewards.every((r) => r.owned), '残片储蓄罐应已达成并发放')
    // 截图：审核中成就卡、神话成就卡
    const civicTile = page.locator('.tile', { hasText: '法治与公共记忆' }).first()
    row.unlocked.civicShot = await shot('ach-contenthold', { locator: civicTile })
    const mythicTile = page.locator('.tile', { hasText: '三百星远征' }).first()
    row.unlocked.mythicShot = await shot('ach-mythic', { locator: mythicTile })

    // ---------- C. 解锁件穿戴 + 审核件不可拥有/预览状态 ----------
    await page.goto(`${BASE}/#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
    await waitApp(page)
    await page.waitForFunction(() => document.querySelectorAll('.partner-chip').length > 20, null, { timeout: 15000 })
    await sleep(400)
    const beforeWear = await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      return {
        layers: { ...(pinia._s.get('user').companionOutfits.layers || {}) },
        owned: pinia._s.get('user').companionOutfits.owned.slice()
      }
    })
    const musicInfo = await page.evaluate(() => {
      const chip = [...document.querySelectorAll('.partner-chip')].find((c) => (c.querySelector('.partner-chip-name')?.textContent || '').trim() === '音符发夹')
      if (!chip) return null
      const info = {
        state: (chip.querySelector('.partner-chip-state')?.textContent || '').trim(),
        ownedClass: chip.classList.contains('owned'),
        active: chip.classList.contains('active')
      }
      chip.click()
      return info
    })
    expect(musicInfo && musicInfo.state === '已拥有' && musicInfo.ownedClass, `解锁件音符发夹应显示已拥有，实际 ${JSON.stringify(musicInfo)}`)
    await page.waitForFunction(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      return pinia._s.get('user').companionOutfits.layers.hairClip === 'ah1-clip-music'
    }, null, { timeout: 5000, polling: 50 })
    await sleep(400)
    const afterWear = await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      const chip = [...document.querySelectorAll('.partner-chip')].find((c) => (c.querySelector('.partner-chip-name')?.textContent || '').trim() === '音符发夹')
      return {
        layers: { ...(user.companionOutfits.layers || {}) },
        owned: user.companionOutfits.owned.slice(),
        state: chip ? (chip.querySelector('.partner-chip-state')?.textContent || '').trim() : '',
        active: chip ? chip.classList.contains('active') : false,
        ownedClass: chip ? chip.classList.contains('owned') : false
      }
    })
    expect(afterWear.layers.hairClip === 'ah1-clip-music' && afterWear.state === '使用中' && afterWear.active, `解锁件穿戴状态异常：${JSON.stringify(afterWear)}`)
    const musicChip = page.locator('.partner-chip', { hasText: '音符发夹' }).first()
    await musicChip.scrollIntoViewIfNeeded()
    await sleep(200)
    row.companion = {
      beforeWear,
      musicInfo,
      afterWear,
      wornShot: await shot('worn-unlocked')
    }
    // 审核件：可见但显示内容审核中；点击只进入试穿预览，不写 owned / layers
    const auditInfo = await page.evaluate(() => {
      const chip = [...document.querySelectorAll('.partner-chip')].find((c) => (c.querySelector('.partner-chip-name')?.textContent || '').trim() === '宪法书签流苏发夹')
      if (!chip) return null
      const info = {
        state: (chip.querySelector('.partner-chip-state')?.textContent || '').trim(),
        ownedClass: chip.classList.contains('owned'),
        active: chip.classList.contains('active')
      }
      chip.click()
      return info
    })
    await sleep(350)
    const auditAfter = await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      const chip = [...document.querySelectorAll('.partner-chip')].find((c) => (c.querySelector('.partner-chip-name')?.textContent || '').trim() === '宪法书签流苏发夹')
      return {
        state: chip ? (chip.querySelector('.partner-chip-state')?.textContent || '').trim() : '',
        trying: chip ? chip.classList.contains('trying') : false,
        owned: user.companionOutfits.owned.includes('cw2-clip-constitution'),
        hairClip: user.companionOutfits.layers.hairClip
      }
    })
    expect(auditInfo && auditInfo.state === '内容审核中' && !auditInfo.ownedClass, `审核件应显示内容审核中且非拥有：${JSON.stringify(auditInfo)}`)
    expect(auditAfter.state === '试穿中 · 内容审核中' && auditAfter.trying, `审核件试穿状态应为试穿中·内容审核中：${JSON.stringify(auditAfter)}`)
    expect(auditAfter.owned === false && auditAfter.hairClip === 'ah1-clip-music', '审核件点击后不得写 owned 或覆盖穿戴层')
    const auditChip = page.locator('.partner-chip', { hasText: '宪法书签流苏发夹' }).first()
    await auditChip.scrollIntoViewIfNeeded()
    await sleep(200)
    row.companion.auditInfo = auditInfo
    row.companion.auditAfter = auditAfter
    row.companion.auditShot = await shot('audit-pending')

    // ---------- D. 旧批次回归：旧成就系列 + 旧成就墙入口 ----------
    await page.goto(`${BASE}/#/packageQuiz/achievements/achievements`, { waitUntil: 'commit', timeout: 30000 })
    await waitApp(page)
    await page.waitForFunction(() => document.querySelectorAll('.series-chip').length > 20, null, { timeout: 15000 })
    await dismissUnlockOverlay(page)
    await clickSeries(page, '答题量')
    await page.waitForFunction(() => {
      const detail = document.querySelector('.detail-name')
      return detail && detail.textContent.trim() === '答题量' && document.querySelectorAll('.tile').length > 0
    }, null, { timeout: 10000 })
    await page.evaluate(() => window.scrollTo(0, 0))
    await sleep(200)
    const oldSeries = await page.evaluate(() => ({
      detailName: (document.querySelector('.detail-name')?.textContent || '').trim(),
      detailCount: (document.querySelector('.detail-count')?.textContent || '').trim(),
      tileCount: document.querySelectorAll('.tile').length,
      tileNames: [...document.querySelectorAll('.tile .name')].map((n) => n.textContent.trim()),
      firstState: (document.querySelector('.tile .state')?.textContent || '').trim()
    }))
    expect(oldSeries.detailName === '答题量' && oldSeries.tileCount > 3 && oldSeries.tileNames.length > 3, `旧答题量系列回归异常：${JSON.stringify(oldSeries)}`)
    expect(oldSeries.tileNames[0] === '初出茅庐', `旧成就首档应为初出茅庐，实际 ${oldSeries.tileNames[0]}`)
    row.oldSeries = {
      ...oldSeries,
      shot: await shot('old-series')
    }

    // ---------- E. 老存档首次进入补算补发（新上下文模拟旧档首次启动；首页 onShow 静默回填） ----------
    await ctx.close()
    const oldCtx = await browser.newContext({
      viewport: { width: profile.width, height: profile.height },
      deviceScaleFactor: profile.dpr,
      serviceWorkers: 'block'
    })
    const oldPage = await oldCtx.newPage()
    oldPage.on('console', (msg) => {
      if (msg.type() === 'error') row.consoleErrors.push(msg.text().slice(0, 300))
    })
    oldPage.on('pageerror', (err) => row.consoleErrors.push(`pageerror: ${String(err).slice(0, 300)}`))
    await oldPage.goto(`${BASE}/#/`, { waitUntil: 'commit', timeout: 30000 })
    await waitApp(oldPage)
    await oldPage.waitForFunction(() => Boolean(document.querySelector('.home')), null, { timeout: 15000 })
    await sleep(600)
    await oldPage.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const game = pinia._s.get('game')
      const user = pinia._s.get('user')
      game.achievements = ['total_100', 'suit_history']
      game.achievementRewardPaid = ['total_100']
      game.achievementItemRewardPaid = []
      game.streakDays = 0
      game.masteredQuestionIds = []
      game.questionStats = {}
      game.cardReview = {}
      game.levelProgress = {}
      game.challengeStars = {}
      game.completedChapters = []
      game.readEvents = []
      game.achievementRewardVersion = 2
      user.companionOutfits = { owned: ['history-robe'], layers: {} }
      user.companionCollection = { ...(user.companionCollection || {}), owned: [], fragments: 0, exclusive: {} }
      user.totalAnswered = 30
      user.totalCorrect = 24
      user.studyDays = 0
      user.questionStats = {}
      user.cardReview = {}
      user.coins = 500
      user.exp = 0
      user.level = 1
      game.saveToStorage()
      user.saveToStorage()
    })
    await sleep(300)
    await oldPage.reload({ waitUntil: 'commit', timeout: 30000 })
    await waitApp(oldPage)
    await oldPage.waitForFunction(() => Boolean(document.querySelector('.home')), null, { timeout: 15000 })
    await oldPage.waitForFunction(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      return (user.companionOutfits.owned || []).includes('ah1-clip-music')
    }, null, { timeout: 10000, polling: 100 })
    await sleep(250)
    const backfill = await oldPage.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const game = pinia._s.get('game')
      const user = pinia._s.get('user')
      return {
        achievements: game.achievements.slice(),
        rewardPaid: game.achievementRewardPaid.slice(),
        itemRewardPaid: game.achievementItemRewardPaid.slice(),
        owned: user.companionOutfits.owned.slice(),
        coins: user.coins,
        fragments: user.companionCollection && user.companionCollection.fragments
      }
    })
    expect(backfill.achievements.includes('total_100') && backfill.achievements.includes('suit_history'), '老存档旧成就应保留')
    expect(backfill.achievements.includes('ach-first-answers'), '老存档首次进入应补算并闩锁 ach-first-answers')
    expect(!backfill.achievements.includes('first_blood'), '首页静默回填不应顺带结算旧成就')
    expect(JSON.stringify(backfill.rewardPaid) === JSON.stringify(['total_100']), `旧成就金币账本不应被改动：${JSON.stringify(backfill.rewardPaid)}`)
    expect(backfill.coins === 500, `老存档补发饰品不应新增金币：${backfill.coins}`)
    expect(backfill.owned.includes('history-robe') && backfill.owned.includes('ah1-clip-music') && backfill.owned.length === 6, `老存档补发 owned 异常：${JSON.stringify(backfill.owned)}`)
    expect(backfill.itemRewardPaid.length === 5 && backfill.itemRewardPaid.every((k) => k.startsWith('ach-first-answers:')), `老存档发放账本应 5 条：${JSON.stringify(backfill.itemRewardPaid)}`)
    await oldPage.goto(`${BASE}/#/packageQuiz/achievements/achievements`, { waitUntil: 'commit', timeout: 30000 })
    await waitApp(oldPage)
    await oldPage.waitForFunction(() => document.querySelectorAll('.series-chip').length > 20, null, { timeout: 15000 })
    await dismissUnlockOverlay(oldPage)
    await clickSeries(oldPage, '星芽装扮')
    await oldPage.waitForFunction(() => document.querySelectorAll('.tile').length === 23, null, { timeout: 10000 })
    await dismissUnlockOverlay(oldPage)
    const afterVisit = await oldPage.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const game = pinia._s.get('game')
      const user = pinia._s.get('user')
      const tile = [...document.querySelectorAll('.tile')].find((t) => (t.querySelector('.name')?.textContent || '').trim() === '开学新装扮')
      return {
        ownedCount: user.companionOutfits.owned.length,
        ledgerCount: game.achievementItemRewardPaid.length,
        tileState: tile ? (tile.querySelector('.state')?.textContent || '').trim() : '',
        rewardOwned: tile ? tile.querySelectorAll('.reward-chip.owned').length : 0
      }
    })
    expect(afterVisit.ownedCount === 6 && afterVisit.ledgerCount === 5, `老存档再次进入成就页不应重复发放：${JSON.stringify(afterVisit)}`)
    expect(afterVisit.tileState === '已获得' && afterVisit.rewardOwned === 5, `老存档补发后成就页应显示已获得且奖励已拥有：${JSON.stringify(afterVisit)}`)
    await oldPage.evaluate(() => window.scrollTo(0, 0))
    await sleep(200)
    const oldSaveShot = path.join(SHOT_DIR, `${profile.name}-old-save-backfill.jpg`)
    await oldPage.screenshot({ path: oldSaveShot, type: 'jpeg', quality: 90, timeout: 30000 })
    row.oldSaveBackfill = {
      ...backfill,
      afterVisit,
      shot: path.relative(ROOT, oldSaveShot)
    }
    await oldCtx.close()

    row.consoleErrors = Array.from(new Set(row.consoleErrors))
    row.failures = Array.from(new Set(row.failures))
    row.elapsedMs = Date.now() - t0
    results.push(row)
    console.log(`[achievement-unlock] ${profile.name} failures=${row.failures.length} consoleErrors=${row.consoleErrors.length} elapsedMs=${row.elapsedMs}`)
    for (const f of row.failures) console.log('  FAIL:', f)
    for (const e of row.consoleErrors) console.log('  CONSOLE:', e)
    await ctx.close()
  }
} finally {
  await browser.close()
  server.kill('SIGTERM')
}

const totalFailures = results.reduce((sum, r) => sum + r.failures.length + r.consoleErrors.length, 0)
const payload = {
  ok: totalFailures === 0,
  totalFailures,
  generatedAt: new Date().toISOString(),
  packageSha256: '42915c4fa1268e1d746464cc5e3ff5d48044657aea5c7fda234a60cbb8ac5f3e',
  results
}
fs.writeFileSync(RESULTS_PATH, JSON.stringify(payload, null, 2))
console.log(`[achievement-unlock] total failures=${totalFailures}`)
process.exit(totalFailures === 0 ? 0 : 1)
