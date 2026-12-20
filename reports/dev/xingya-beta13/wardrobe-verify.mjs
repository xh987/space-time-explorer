/**
 * beta.13 A 方案衣橱验收（430×932 / 375×812 × DPR2/DPR3）。
 * 覆盖：伙伴页试穿衣橱 + 金币商店伙伴单品子视图，折叠态/单开/切换/搜索/筛选/
 * 试穿/购买/互斥确认/审核文案/无可购项禁用/205 件口径/旧批次回归/无横向溢出/0 console error。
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
const PORT = Number(args.port || 8974)
const BASE = `http://127.0.0.1:${PORT}`
const ONLY = args.only || ''
const SHOTS = path.join(__dirname, 'wardrobe-shots')
const T0 = Date.now()
const mark = (label) => console.log(`[step] +${Date.now() - T0}ms ${label}`)
const RESULTS = path.join(__dirname, 'wardrobe-results.json')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const PROFILES = [
  { name: '430x932-dpr2', width: 430, height: 932, dpr: 2 },
  { name: '430x932-dpr3', width: 430, height: 932, dpr: 3 },
  { name: '375x812-dpr2', width: 375, height: 812, dpr: 2 },
  { name: '375x812-dpr3', width: 375, height: 812, dpr: 3 }
]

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

async function seedAccount(page) {
  await page.goto(`${BASE}/?seed=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
  await sleep(900)
  await page.evaluate(() => {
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
    user.coins = 2000
    user.totalAnswered = 0
    user.totalCorrect = 0
    user.studyDays = 0
    user.companionOutfits = {
      owned: ['history-glasses', 'top-robe'],
      layers: { glasses: 'history-glasses', top: 'top-robe' }
    }
    user.companionCollection = { ...(user.companionCollection || {}), owned: [], fragments: 0, exclusive: {} }
    if (typeof game.saveToStorage === 'function') game.saveToStorage()
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
  })
  await sleep(400)
}

async function pauseHero(page) {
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

async function gotoCompanion(page) {
  await page.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 })
  await pauseHero(page)
  await page.locator('.pw').scrollIntoViewIfNeeded()
  await sleep(200)
}

async function gotoProfileShop(page) {
  await page.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
  await page.locator('.shop-entry').scrollIntoViewIfNeeded()
  await page.locator('.shop-entry').click({ force: true })
  await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 10000, polling: 100 })
  await sleep(250)
}

async function readStore(page) {
  return page.evaluate(() => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    const pref = (() => { try { return JSON.parse(localStorage.getItem('ste.partner.wardrobe.ui.v1') || 'null') } catch (e) { return null } })()
    return {
      coins: user.coins,
      owned: (user.companionOutfits?.owned || []).slice(),
      layers: { ...(user.companionOutfits?.layers || {}) },
      pref
    }
  })
}

async function metrics(page) {
  return page.evaluate(() => {
    const q = (sel) => document.querySelector(sel)
    const root = q('.pw')
    const scroll = q('.pw-detail-scroll') || q('.pw-overview')
    const rect = (el) => (el ? { w: el.clientWidth, sw: el.scrollWidth } : null)
    return {
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
      root: rect(root),
      scroll: rect(scroll),
      overview: Boolean(q('.pw-overview')),
      detail: Boolean(q('.pw-detail-scroll')),
      cards: document.querySelectorAll('.pw-card').length,
      cats: document.querySelectorAll('.pw-cat').length
    }
  })
}

const results = []
let server = null
let browser = null

try {
  server = await startServer()
  browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })

  for (const profile of PROFILES.filter((item) => !ONLY || item.name.includes(ONLY))) {
    const row = { profile: profile.name, failures: [], checks: {}, consoleErrors: [], pageErrors: [], shots: [] }
    const fail = (message) => { row.failures.push(message); console.error(`[wardrobe] ${profile.name} FAIL ${message}`) }
    const check = (condition, message) => { if (!condition) fail(message) }
    const context = await browser.newContext({ viewport: { width: profile.width, height: profile.height }, deviceScaleFactor: profile.dpr, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' })
    const page = await context.newPage()
    page.on('console', (msg) => { if (msg.type() === 'error') row.consoleErrors.push(msg.text().slice(0, 400)) })
    page.on('pageerror', (error) => row.pageErrors.push(String(error && error.message || error).slice(0, 400)))
    const shot = async (name) => {
      const file = path.join(SHOTS, `${profile.name}-${name}.png`)
      await page.screenshot({ path: file })
      row.shots.push(file)
    }
    const assertNoOverflow = async (label) => {
      const m = await metrics(page)
      const okDoc = m.doc.sw <= m.doc.inner + 1
      const okRoot = !m.root || m.root.sw <= m.root.w + 1
      const okScroll = !m.scroll || m.scroll.sw <= m.scroll.w + 1
      check(okDoc && okRoot && okScroll, `${label} 横向溢出 doc=${m.doc.sw}/${m.doc.inner} root=${JSON.stringify(m.root)} scroll=${JSON.stringify(m.scroll)}`)
    }
    const openCat = async (key) => {
      await page.locator(`.pw-cat[data-category="${key}"]`).click({ force: true })
      await page.waitForFunction((categoryKey) => {
        const name = document.querySelector('.pw-summary-name')
        return Boolean(name && name.textContent && document.querySelector('.pw-detail-scroll')) && !document.querySelector('.pw-overview')
      }, key, { timeout: 10000, polling: 50 })
      await sleep(120)
    }
    const collapse = async () => {
      await page.locator('.pw-collapse-all').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-overview') && !document.querySelector('.pw-detail-scroll')), null, { timeout: 10000, polling: 50 })
      await sleep(100)
    }
    const search = async (text) => {
      const input = page.locator('.pw-search-field input')
      await input.fill(text)
      await sleep(150)
    }
    const clearTryOn = async () => {
      const clear = page.locator('.pw-dock-btn[data-action="clear-tryon"]')
      if (await clear.count()) {
        await clear.click({ force: true })
        await sleep(120)
      }
    }

    try {
      await seedAccount(page)
      await gotoCompanion(page)

      // 1. 收起态：14 个分类、0 卡片、205 总数、分类行信息完整、无横向溢出
      mark('collapsed-read')
      const collapsed = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('.pw-cat')].map((el) => ({
          key: el.getAttribute('data-category'),
          text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
          current: (el.querySelector('.pw-cat-current')?.textContent || '').trim(),
          count: (el.querySelector('.pw-cat-count')?.textContent || '').trim(),
          missing: (el.querySelector('.pw-cat-missing')?.textContent || '').trim(),
          hint: (el.querySelector('.pw-cat-hint')?.textContent || '').trim()
        }))
        return {
          toolsSub: (document.querySelector('.pw-tools-sub')?.textContent || '').trim(),
          meta: (document.querySelector('[data-meta="overview"]')?.textContent || '').trim(),
          rows,
          groups: document.querySelectorAll('.pw-group').length,
          cards: document.querySelectorAll('.pw-card').length,
          grid: document.querySelectorAll('.pw-grid').length,
          overview: Boolean(document.querySelector('.pw-overview'))
        }
      })
      row.checks.collapsed = { cats: collapsed.rows.length, toolsSub: collapsed.toolsSub, groups: collapsed.groups }
      check(collapsed.overview, '首次进入应默认收起')
      check(collapsed.cards === 0 && collapsed.grid === 0, `收起态不应渲染商品卡片（cards=${collapsed.cards}）`)
      check(collapsed.rows.length === 14, `收起态应显示 14 个上架分类（实际 ${collapsed.rows.length}）`)
      check(collapsed.groups === 4, `收起态应有 4 个分组（实际 ${collapsed.groups}）`)
      check(/已拥有 2\/205/.test(collapsed.toolsSub), `总览应为已拥有 2/205（实际 ${collapsed.toolsSub}）`)
      check(collapsed.meta.includes('上架 205 件') && collapsed.meta.includes('86 件金币') && collapsed.meta.includes('112 件成就/审核') && collapsed.meta.includes('2 件待定') && collapsed.meta.includes('5 件套装'), `总览口径条错误：${collapsed.meta}`)
      const totalFromRows = collapsed.rows.reduce((sum, item) => sum + Number((item.count.split('/')[1] || 0)), 0)
      check(totalFromRows === 205, `14 个分类分母合计应为 205（实际 ${totalFromRows}）`)
      const byKey = Object.fromEntries(collapsed.rows.map((item) => [item.key, item]))
      check(byKey.hairClip && byKey.hairClip.count === '0/46' && byKey.hairClip.missing.includes('46') && byKey.hairClip.hint.includes('8 件审核中'), `发夹分类行口径错误：${JSON.stringify(byKey.hairClip)}`)
      check(byKey.glasses && byKey.glasses.count === '1/15' && byKey.glasses.missing.includes('14') && byKey.glasses.hint.includes('10 件可购') && byKey.glasses.current.includes('史官明镜'), `眼镜分类行口径错误：${JSON.stringify(byKey.glasses)}`)
      check(byKey.headwear && byKey.headwear.hint.includes('13 件可购') && byKey.headwear.count === '0/34', `头饰分类行口径错误：${JSON.stringify(byKey.headwear)}`)
      check(byKey.ear && byKey.ear.hint.includes('8 件成就') && byKey.bg && byKey.bg.hint.includes('5 件套装解锁') && byKey.badge && byKey.badge.hint.includes('1 件待定'), '成就/套装/待定获取提示不正确')
      check(byKey.hairClip && byKey.hairClip.hint.includes('审核中') && !byKey.hairClip.hint.includes('成就待定'), '审核提示不应写成成就待定')
      await assertNoOverflow('收起态')
      await shot('01-collapsed')

      // 2. 单开 + 懒渲染 12 + 三列网格 + 底部续载
      mark('open-hairclip')
      await openCat('hairClip')
      mark('hairclip-opened')
      const opened = await page.evaluate(() => {
        const grid = document.querySelector('.pw-grid')
        const cards = [...document.querySelectorAll('.pw-card')]
        const firstRowTop = cards.slice(0, 3).map((el) => Math.round(el.getBoundingClientRect().top))
        const fourthTop = cards[3] ? Math.round(cards[3].getBoundingClientRect().top) : null
        const scroll = document.querySelector('.pw-detail-scroll')
        return {
          summary: (document.querySelector('.pw-summary-name')?.textContent || '').trim(),
          summarySub: (document.querySelector('.pw-summary-sub')?.textContent || '').trim(),
          cards: cards.length,
          ids: cards.map((el) => el.getAttribute('data-item-id')),
          cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length : 0,
          firstRowTop,
          fourthTop,
          scrollable: scroll ? scroll.scrollHeight > scroll.clientHeight : false,
          note: (document.querySelector('.pw-grid-note')?.textContent || '').replace(/\s+/g, ' ').trim(),
          cats: document.querySelectorAll('.pw-cat').length
        }
      })
      row.checks.opened = { summary: opened.summary, cards: opened.cards, cols: opened.cols }
      check(opened.summary.includes('发夹 · 0/46'), `展开概要错误：${opened.summary}`)
      check(opened.summarySub.includes('8 件审核中，暂不可购买') && opened.summarySub.includes('38 件成就'), `展开概要子行口径错误：${opened.summarySub}`)
      check(opened.cats === 0, '展开分类后不应再叠未展开分类列表')
      check(opened.cards === 12, `首屏应只渲染 12 张卡片（实际 ${opened.cards}）`)
      check(new Set(opened.ids).size === 12, '首屏卡片不应重复')
      check(opened.cols === 3, `网格应为三列（实际 ${opened.cols}）`)
      check(opened.firstRowTop.every((top) => top === opened.firstRowTop[0]) && opened.fourthTop === null || opened.fourthTop > opened.firstRowTop[0], '应为三列纵向排布而非横向长拖')
      check(opened.scrollable, '展开网格应使用内部纵向滚动容器')
      check(opened.note.includes('共 46 件') && opened.note.includes('已显示 12 件'), `懒加载说明错误：${opened.note}`)
      await assertNoOverflow('展开态')
      await shot('02-expanded-hairclip')

      mark('before-scroll')
      // 滚动到底自动续载一批（12 → 24）
      await page.evaluate(() => {
        const el = document.querySelector('.pw-detail-scroll')
        el.scrollTop = el.scrollHeight
        el.dispatchEvent(new Event('scroll'))
      })
      await page.waitForFunction(() => document.querySelectorAll('.pw-card').length >= 24, null, { timeout: 5000, polling: 50 }).catch(() => {})
      mark('scroll-waited')
      const afterScroll = await page.locator('.pw-card').count()
      check(afterScroll >= 24, `滚动到底应自动续载（实际 ${afterScroll}）`)
      // 继续加载到全部 46
      for (let i = 0; i < 5; i++) {
        const more = page.locator('.pw-more')
        if (!(await more.count())) break
        await page.evaluate(() => {
          const el = document.querySelector('.pw-detail-scroll')
          if (el) el.scrollTop = el.scrollHeight
        })
        await sleep(60)
        if (!(await page.locator('.pw-more').count())) break
        await page.locator('.pw-more').evaluate((el) => el.click({ force: true }))
        await sleep(80)
      }
      const allCount = await page.locator('.pw-card').count()
      check(allCount === 46, `加载全部后应渲染 46 张（实际 ${allCount}）`)
      const docReqs = await page.evaluate(() => performance.getEntriesByType('resource').filter((entry) => entry.name.includes('/static/xingya-thumbs/')).length)
      row.checks.lazy = { afterScroll, allCount, thumbRequests: docReqs }

      mark('after-loadall')
      // 筛选：未得 / 已得 / 清除
      await page.locator('.pw-filter-btn[data-filter="owned"]').click({ force: true })
      await sleep(120)
      const ownedEmpty = await page.evaluate(() => ({
        cards: document.querySelectorAll('.pw-card').length,
        empty: (document.querySelector('.pw-empty-title')?.textContent || '').trim(),
        summary: (document.querySelector('.pw-summary-sub')?.textContent || '').trim()
      }))
      check(ownedEmpty.cards === 0 && ownedEmpty.empty.includes('这一栏暂时没有单品'), `已得筛选空态错误：${JSON.stringify(ownedEmpty)}`)
      await page.locator('.pw-empty-btn[data-action="clear-filter"]').click({ force: true })
      await sleep(120)
      check(await page.locator('.pw-card').count() === 12, '清空筛选后应回到全部并重新分页')
      await page.locator('.pw-filter-btn[data-filter="missing"]').click({ force: true })
      await sleep(100)
      check(await page.locator('.pw-card').count() === 12, '未得筛选应保留 46 件分页')
      await page.locator('.pw-filter-btn[data-filter="all"]').click({ force: true })
      await sleep(100)

      mark('after-filter')
      // 搜索：命中、空态、清空
      await page.locator('.pw-search-toggle').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-search-field input')), null, { timeout: 5000, polling: 50 })
      await search('东方红')
      const searchHit = await page.evaluate(() => ({
        cards: [...document.querySelectorAll('.pw-card')].map((el) => el.getAttribute('data-item-id')),
        name: (document.querySelector('.pw-card-name')?.textContent || '').trim()
      }))
      check(searchHit.cards.length === 1 && searchHit.cards[0] === 'cw2-clip-satellite', `搜索“东方红”应命中发夹（实际 ${JSON.stringify(searchHit)}）`)
      await search('zzzz不存在')
      const searchEmpty = await page.evaluate(() => ({
        cards: document.querySelectorAll('.pw-card').length,
        title: (document.querySelector('.pw-empty-title')?.textContent || '').trim(),
        desc: (document.querySelector('.pw-empty-desc')?.textContent || '').trim()
      }))
      check(searchEmpty.cards === 0 && searchEmpty.title.includes('没找到这个名字'), `搜索空态错误：${JSON.stringify(searchEmpty)}`)
      await page.locator('.pw-empty-btn[data-action="clear-filter"]').click({ force: true })
      await sleep(120)
      const afterClear = await page.evaluate(() => ({ cards: document.querySelectorAll('.pw-card').length, value: document.querySelector('.pw-search-field input')?.value || '' }))
      check(afterClear.cards === 12 && afterClear.value === '', `清空搜索筛选错误：${JSON.stringify(afterClear)}`)
      await page.locator('.pw-search-toggle').click({ force: true })
      await sleep(80)
      check(await page.locator('.pw-search-field').count() === 0, '收起搜索应隐藏搜索框')

      mark('after-search')
      // 全部收起 / 回到上次 / 切换分类
      await collapse()
      const lastEntry1 = (await page.locator('.pw-last-entry').textContent() || '').trim()
      check(lastEntry1.includes('回到上次：发夹'), `全部收起后应保留上次分类快捷入口：${lastEntry1}`)
      const prefCollapsed = (await readStore(page)).pref
      check(prefCollapsed && prefCollapsed.openCategory === null && prefCollapsed.lastCategory === 'hairClip', `收起后偏好应为 open=null/last=hairClip：${JSON.stringify(prefCollapsed)}`)
      await page.locator('.pw-last-entry').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll')), null, { timeout: 5000, polling: 50 })
      check(((await page.locator('.pw-summary-name').textContent()) || '').includes('发夹'), '回到上次应重新打开发夹')
      await collapse()
      await openCat('glasses')
      const glasses = await page.evaluate(() => ({
        summary: (document.querySelector('.pw-summary-name')?.textContent || '').trim(),
        summarySub: (document.querySelector('.pw-summary-sub')?.textContent || '').trim(),
        cards: document.querySelectorAll('.pw-card').length
      }))
      check(glasses.summary.includes('眼镜 · 1/15'), `切换眼镜分类错误：${glasses.summary}`)
      check(glasses.summarySub.includes('10 件可购') && glasses.summarySub.includes('5 件成就'), `眼镜概要错误：${glasses.summarySub}`)
      await page.locator('.pw-filter-btn[data-filter="owned"]').click({ force: true })
      await sleep(120)
      const ownedGlasses = await page.evaluate(() => ({
        cards: [...document.querySelectorAll('.pw-card')].map((el) => ({ id: el.getAttribute('data-item-id'), action: (el.querySelector('.pw-action')?.textContent || '').trim(), cls: el.querySelector('.pw-card')?.className || el.className })),
        count: document.querySelectorAll('.pw-card').length
      }))
      check(ownedGlasses.count === 1 && ownedGlasses.cards[0].id === 'history-glasses' && ownedGlasses.cards[0].action === '使用中', `已得筛选/当前穿戴错误：${JSON.stringify(ownedGlasses)}`)
      await page.locator('.pw-filter-btn[data-filter="missing"]').click({ force: true })
      await sleep(120)
      const missingGlasses = await page.locator('.pw-card').count()
      check(missingGlasses === 12, `眼镜未得筛选首屏应 12（实际 ${missingGlasses}）`)
      await page.locator('.pw-filter-btn[data-filter="all"]').click({ force: true })
      await sleep(100)

      mark('after-category-switch')
      // 3. 试穿：潜水盔预览、互斥隐藏、锁定预览不计金额、无可购禁用
      await collapse()
      await openCat('headwear')
      await page.locator('.pw-search-toggle').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-search-field input')), null, { timeout: 5000, polling: 50 })
      await search('潜水盔')
      const diverCard = await page.evaluate(() => {
        const el = document.querySelector('.pw-card[data-item-id="helm-diver"]')
        return el ? { action: (el.querySelector('.pw-action')?.textContent || '').trim(), price: (el.querySelector('.pw-price')?.textContent || '').replace(/\s+/g, ' ').trim() } : null
      })
      check(diverCard && diverCard.action === '试穿' && diverCard.price.includes('720'), `潜水盔卡片错误：${JSON.stringify(diverCard)}`)
      await page.locator('.pw-card[data-item-id="helm-diver"] .pw-action').click({ force: true })
      await page.waitForFunction(() => {
        const title = document.querySelector('.pw-dock-title')
        return Boolean(title && title.textContent.includes('试穿 1 件') && title.textContent.includes('可购 1 件'))
      }, null, { timeout: 5000, polling: 50 })
      const try1 = await page.evaluate(() => ({
        title: (document.querySelector('.pw-dock-title')?.textContent || '').trim(),
        sub: (document.querySelector('.pw-dock-sub')?.textContent || '').trim(),
        banner: (document.querySelector('.pw-banner')?.textContent || '').trim(),
        buyAll: document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.getAttribute('data-disabled')
      }))
      check(try1.title.includes('720 金币') && try1.title.includes('可购 1 件'), `潜水盔试穿汇总错误：${JSON.stringify(try1)}`)
      check(try1.banner.includes('试穿潜水盔会暂时隐藏眼镜、面饰、耳饰、发夹'), `试穿潜水盔顶部提示缺失：${try1.banner}`)
      check(try1.buyAll === 'false', '有可购项时购买按钮应可用')
      const storeAfterTry = await readStore(page)
      check(!storeAfterTry.owned.includes('helm-diver') && storeAfterTry.layers.glasses === 'history-glasses' && storeAfterTry.coins === 2000, '试穿不应写拥有权/穿戴层或扣币')

      // 分类行标记已穿眼镜被试穿隐藏
      await page.locator('.pw-search-toggle').click({ force: true }).catch(() => {})
      await collapse()
      const hiddenRow = (await page.locator('.pw-cat[data-category="glasses"] .pw-cat-current').textContent() || '').trim()
      check(hiddenRow.includes('试穿中隐藏 · 史官明镜'), `分类行应显示试穿隐藏：${hiddenRow}`)
      await openCat('glasses')
      await page.locator('.pw-search-toggle').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-search-field input')), null, { timeout: 5000, polling: 50 })
      await search('史官明镜')
      const hiddenCard = await page.evaluate(() => {
        const el = document.querySelector('.pw-card[data-item-id="history-glasses"]')
        return el ? { cls: el.className, flag: (el.querySelector('.pw-flag')?.textContent || '').trim(), sub: (el.querySelector('.pw-card-sub')?.textContent || '').trim() } : null
      })
      check(hiddenCard && hiddenCard.cls.includes('is-hidden') && hiddenCard.flag.includes('试穿隐藏') && hiddenCard.sub.includes('未改存档'), `试穿隐藏卡片错误：${JSON.stringify(hiddenCard)}`)
      await page.locator('.pw-search-toggle').click({ force: true }).catch(() => {})
      await collapse()

      // 加入不冲突的锁定成就件预览（握具）：仍可购 1 件，锁定 1 件不计金额；再只留锁定件，购买禁用
      await openCat('tool')
      await page.locator('.pw-search-toggle').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-search-field input')), null, { timeout: 5000, polling: 50 })
      await search('航海罗盘')
      await page.locator('.pw-card[data-item-id="cw2-tool-compass"] .pw-action').click({ force: true })
      await sleep(200)
      const mixed = await page.evaluate(() => ({
        title: (document.querySelector('.pw-dock-title')?.textContent || '').trim(),
        sub: (document.querySelector('.pw-dock-sub')?.textContent || '').trim()
      }))
      check(mixed.title.includes('试穿 2 件 · 可购 1 件 · 720 金币'), `混合试穿汇总不应把成就件计入金额：${JSON.stringify(mixed)}`)
      check(mixed.sub.includes('另有 1 件仅预览，不计入金额'), `锁定预览说明缺失：${mixed.sub}`)
      await clearTryOn()
      await page.locator('.pw-card[data-item-id="cw2-tool-compass"] .pw-action').click({ force: true })
      await sleep(200)
      const onlyLocked = await page.evaluate(() => ({
        title: (document.querySelector('.pw-dock-title')?.textContent || '').trim(),
        disabled: document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.getAttribute('data-disabled'),
        cls: document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.className || ''
      }))
      check(onlyLocked.title.includes('试穿 1 件 · 可购 0 件 · 0 金币'), `仅预览试穿汇总错误：${JSON.stringify(onlyLocked)}`)
      check(onlyLocked.disabled === 'true' && /is-disabled/.test(onlyLocked.cls), '没有可购买项时“购买”按钮应禁用')
      await page.locator('.pw-dock-btn[data-action="buy-all"]').click({ force: true })
      await sleep(200)
      const afterDisabledClick = await readStore(page)
      check(afterDisabledClick.coins === 2000 && !afterDisabledClick.owned.includes('helm-diver'), '禁用购买按钮不应提交事务')
      check(await page.locator('.pw-modal-mask').count() === 0, '禁用购买按钮不应弹出确认层')
      await clearTryOn()
      const afterClearTryOn = await page.locator('.pw-dock-btn[data-action="buy-all"]').count()
      check(afterClearTryOn === 0, '清空试穿后不应显示购买按钮')

      // 只试穿潜水盔并整单购买（含潜水盔确认层）
      await page.locator('.pw-search-toggle').click({ force: true }).catch(() => {})
      await collapse()
      await openCat('headwear')
      await page.locator('.pw-search-toggle').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-search-field input')), null, { timeout: 5000, polling: 50 })
      await search('潜水盔')
      await page.locator('.pw-card[data-item-id="helm-diver"] .pw-action').click({ force: true })
      await sleep(200)
      await page.locator('.pw-dock-btn[data-action="buy-all"]').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-modal-sheet[data-modal="confirm"]')), null, { timeout: 5000, polling: 50 })
      const confirm1 = await page.evaluate(() => ({
        title: (document.querySelector('.pw-confirm-title')?.textContent || '').trim(),
        text: (document.querySelector('[data-modal="confirm"]')?.textContent || '').replace(/\s+/g, ' ').trim()
      }))
      check(confirm1.title.includes('确认购买 1 件？') && confirm1.text.includes('整单含潜水盔') && confirm1.text.includes('合计 720 金币'), `潜水盔整单确认层错误：${JSON.stringify(confirm1)}`)
      await page.locator('[data-modal="confirm"] [data-action="confirm-ok"]').click({ force: true })
      await page.waitForFunction(() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const user = pinia._s.get('user')
        return user.coins === 1280 && user.companionOutfits.layers.headwear === 'helm-diver'
      }, null, { timeout: 8000, polling: 100 })
      await sleep(200)
      const afterBuy = await readStore(page)
      check(afterBuy.coins === 1280 && afterBuy.owned.includes('helm-diver') && afterBuy.owned.includes('history-glasses'), `购买潜水盔后金币/拥有权错误：${JSON.stringify(afterBuy)}`)
      check(afterBuy.layers.headwear === 'helm-diver' && afterBuy.layers.glasses === '', `佩戴潜水盔应取下眼镜并保留拥有权：${JSON.stringify(afterBuy.layers)}`)
      const toast1 = await page.evaluate(() => document.body.innerText.includes('已购入 1 件'))
      check(toast1, '购买成功应有提示')
      check(await page.locator('.pw-dock-btn[data-action="buy-all"]').count() === 0, '购买成功后试穿应清空')

      // 4. 商店子视图：共享分类偏好（在伙伴页最后打开眼镜并保留）
      await collapse()
      await openCat('glasses')
      const prefShared = (await readStore(page)).pref
      check(prefShared && prefShared.openCategory === 'glasses', `伙伴页应持久化 openCategory=glasses：${JSON.stringify(prefShared)}`)
      await shot('03-tryon-glasses-selected')

      mark('before-profile')
      await gotoProfileShop(page)
      mark('profile-shop-open')
      const entry = await page.evaluate(() => {
        const el = document.querySelector('[data-entry="partner-wardrobe"]')
        return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''
      })
      check(entry.includes('进入伙伴单品衣橱') && entry.includes('14 个分类') && entry.includes('205 件'), `商店伙伴入口文案错误：${entry}`)
      await page.locator('[data-entry="partner-wardrobe"]').scrollIntoViewIfNeeded()
      await page.locator('[data-entry="partner-wardrobe"]').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw[data-mode="shop"]')), null, { timeout: 8000, polling: 100 })
      await sleep(250)
      const shopOpen = await page.evaluate(() => ({
        back: (document.querySelector('.pw-shop-back')?.textContent || '').replace(/\s+/g, ' ').trim(),
        summary: (document.querySelector('.pw-summary-name')?.textContent || '').trim(),
        dock: (document.querySelector('.pw-dock-title')?.textContent || '').trim(),
        mode: document.querySelector('.pw')?.getAttribute('data-mode'),
        cards: document.querySelectorAll('.pw-card').length,
        shopOverviewVisible: (() => { const el = document.querySelector('.shop-layer-scroll'); return Boolean(el && el.offsetParent !== null) })()
      }))
      row.checks.shopOpen = shopOpen
      check(shopOpen.mode === 'shop' && shopOpen.back.includes('返回商品总览'), '商店子视图应提示返回商品总览')
      check(shopOpen.summary.includes('眼镜 · 1/15'), `商店应共享上次打开的眼镜分类：${shopOpen.summary}`)
      check(shopOpen.dock.includes('余额 1280 金币'), `商店底部余额错误：${shopOpen.dock}`)
      check(shopOpen.shopOverviewVisible === false, '进入子视图应隐藏商品总览')
      await assertNoOverflow('商店子视图')
      await shot('04-shop-glasses')

      mark('shop-opened')
      // 商店操作分开：已拥有→穿戴；穿戴冲突确认
      await page.locator('.pw-filter-btn[data-filter="owned"]').click({ force: true })
      await sleep(120)
      const shopOwnedAction = (await page.locator('.pw-card[data-item-id="history-glasses"] .pw-action').textContent() || '').trim()
      check(shopOwnedAction === '穿戴', `商店已拥有件应显示“穿戴”（实际 ${shopOwnedAction}）`)
      await page.locator('.pw-card[data-item-id="history-glasses"] .pw-action').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-modal-sheet[data-modal="confirm"]')), null, { timeout: 5000, polling: 50 })
      const wearConfirm = await page.evaluate(() => ({
        title: (document.querySelector('.pw-confirm-title')?.textContent || '').trim(),
        text: (document.querySelector('[data-modal="confirm"]')?.textContent || '').replace(/\s+/g, ' ').trim()
      }))
      check(wearConfirm.title.includes('确认戴上史官明镜') && wearConfirm.text.includes('深海潜水盔'), `穿戴互斥确认层错误：${JSON.stringify(wearConfirm)}`)
      await page.locator('[data-modal="confirm"] [data-action="confirm-cancel"]').click({ force: true })
      await sleep(120)
      let st = await readStore(page)
      check(st.layers.headwear === 'helm-diver' && st.layers.glasses === '', '取消冲突确认不应改变穿戴')
      await page.locator('.pw-card[data-item-id="history-glasses"] .pw-action').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-modal-sheet[data-modal="confirm"]')), null, { timeout: 5000, polling: 50 })
      await page.locator('[data-modal="confirm"] [data-action="confirm-ok"]').click({ force: true })
      await page.waitForFunction(() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const user = pinia._s.get('user')
        return user.companionOutfits.layers.glasses === 'history-glasses' && user.companionOutfits.layers.headwear === ''
      }, null, { timeout: 8000, polling: 100 })
      st = await readStore(page)
      check(st.owned.includes('helm-diver') && st.coins === 1280, '穿戴互斥只换层，不丢拥有权/金币')

      mark('shop-wear-done')
      // 商店购买 + 冲突确认：面具替换已戴眼镜
      await collapse()
      await openCat('mask')
      await page.locator('.pw-search-toggle').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-search-field input')), null, { timeout: 5000, polling: 50 })
      await search('赤狐')
      const maskCard = await page.evaluate(() => {
        const el = document.querySelector('.pw-card[data-item-id="b6-mask-fox"]')
        return el ? { action: (el.querySelector('.pw-action')?.textContent || '').trim(), state: el.getAttribute('data-state'), price: (el.querySelector('.pw-price')?.textContent || '').replace(/\s+/g, ' ').trim() } : null
      })
      check(maskCard && maskCard.action === '购买' && maskCard.state === 'coins' && maskCard.price.includes('280'), `商店金币件卡片错误：${JSON.stringify(maskCard)}`)
      await page.locator('.pw-card[data-item-id="b6-mask-fox"] .pw-action').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-modal-sheet[data-modal="confirm"]')), null, { timeout: 5000, polling: 50 })
      const buyConfirm = await page.evaluate(() => ({
        title: (document.querySelector('.pw-confirm-title')?.textContent || '').trim(),
        text: (document.querySelector('[data-modal="confirm"]')?.textContent || '').replace(/\s+/g, ' ').trim()
      }))
      check(buyConfirm.title.includes('确认购买赤狐半脸面具') && buyConfirm.text.includes('史官明镜') && buyConfirm.text.includes('280 金币'), `购买冲突确认层错误：${JSON.stringify(buyConfirm)}`)
      await page.locator('[data-modal="confirm"] [data-action="confirm-cancel"]').click({ force: true })
      await sleep(100)
      st = await readStore(page)
      check(st.coins === 1280 && !st.owned.includes('b6-mask-fox'), '取消购买不应扣币/入库')
      await page.locator('.pw-card[data-item-id="b6-mask-fox"] .pw-action').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-modal-sheet[data-modal="confirm"]')), null, { timeout: 5000, polling: 50 })
      await page.locator('[data-modal="confirm"] [data-action="confirm-ok"]').click({ force: true })
      await page.waitForFunction(() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        const user = pinia._s.get('user')
        return user.coins === 1000 && user.companionOutfits.layers.mask === 'b6-mask-fox'
      }, null, { timeout: 8000, polling: 100 })
      st = await readStore(page)
      check(st.owned.includes('b6-mask-fox') && st.owned.includes('history-glasses') && st.layers.glasses === '', '购买面具后应入库穿上并保留眼镜拥有权')
      await shot('05-shop-after-buy')

      mark('shop-buy-done')
      // 商店锁定状态文案：审核中（非成就待定）、成就待定、成就解锁、集满解锁、待发放
      await page.locator('.pw-search-toggle').click({ force: true }).catch(() => {})
      await collapse()
      await openCat('hairClip')
      await page.locator('.pw-search-toggle').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-search-field input')), null, { timeout: 5000, polling: 50 })
      await search('宪法书签')
      const reviewCard = await page.evaluate(() => {
        const el = document.querySelector('.pw-card[data-item-id="cw2-clip-constitution"]')
        return el ? { action: (el.querySelector('.pw-action')?.textContent || '').trim(), state: el.getAttribute('data-state'), flag: (el.querySelector('.pw-flag')?.textContent || '').trim(), sub: (el.querySelector('.pw-card-sub')?.textContent || '').trim() } : null
      })
      check(reviewCard && reviewCard.action === '审核中' && reviewCard.state === 'review' && reviewCard.flag.includes('审核中'), `审核件卡片应显示审核中：${JSON.stringify(reviewCard)}`)
      check(reviewCard && !reviewCard.action.includes('成就待定') && !reviewCard.sub.includes('成就待定'), '审核件不应显示成就待定')
      await page.locator('.pw-card[data-item-id="cw2-clip-constitution"] .pw-action').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-modal-sheet[data-modal="detail"]')), null, { timeout: 5000, polling: 50 })
      const reviewDetail = await page.evaluate(() => ({
        title: (document.querySelector('.pw-detail-name')?.textContent || '').trim(),
        status: (document.querySelector('.pw-detail-status')?.textContent || '').trim(),
        primary: (document.querySelector('[data-modal="detail"] [data-modal-action="primary"]')?.textContent || '').trim()
      }))
      check(reviewDetail.title === '宪法书签流苏发夹' && reviewDetail.status.includes('内容审核中') && reviewDetail.primary === '审核中', `审核详情错误：${JSON.stringify(reviewDetail)}`)
      await page.locator('[data-modal="detail"] [data-modal-action="primary"]').click({ force: true })
      await page.waitForFunction(() => document.body.innerText.includes('内容审核中，暂不可购买'), null, { timeout: 5000, polling: 50 }).catch(() => {})
      const reviewToastShown = await page.evaluate(() => document.body.innerText.includes('内容审核中，暂不可购买'))
      check(reviewToastShown, '审核件被拒 toast 应为“内容审核中，暂不可购买”')
      await page.locator('[data-modal="detail"] [data-action="close-detail"]').first().click({ force: true })
      await sleep(120)
      st = await readStore(page)
      check(st.coins === 1000 && !st.owned.includes('cw2-clip-constitution'), '审核件被拒不应扣币/入库')

      // 其他状态：成就待定 / 成就解锁 / 集满解锁
      await collapse()
      await openCat('headwear')
      await page.locator('.pw-search-toggle').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-search-field input')), null, { timeout: 5000, polling: 50 })
      await search('全对星环')
      const pendingCard = await page.evaluate(() => {
        const el = document.querySelector('.pw-card[data-item-id="b6-hat-perfect-orbit"]')
        return el ? { action: (el.querySelector('.pw-action')?.textContent || '').trim(), state: el.getAttribute('data-state'), sub: (el.querySelector('.pw-card-sub')?.textContent || '').trim() } : null
      })
      check(pendingCard && pendingCard.action === '成就待定' && pendingCard.state === 'pending' && pendingCard.sub.includes('成就规则待定'), `待定件状态错误：${JSON.stringify(pendingCard)}`)
      await page.locator('.pw-search-toggle').click({ force: true }).catch(() => {})
      await collapse()
      await openCat('hairClip')
      await page.locator('.pw-search-toggle').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-search-field input')), null, { timeout: 5000, polling: 50 })
      await search('东方红')
      const achCard = await page.evaluate(() => {
        const el = document.querySelector('.pw-card[data-item-id="cw2-clip-satellite"]')
        return el ? { action: (el.querySelector('.pw-action')?.textContent || '').trim(), state: el.getAttribute('data-state') } : null
      })
      check(achCard && achCard.action === '成就解锁' && achCard.state === 'achievement', `成就件状态错误：${JSON.stringify(achCard)}`)
      await page.locator('.pw-search-toggle').click({ force: true }).catch(() => {})
      await collapse()
      await openCat('bg')
      const suitCard = await page.evaluate(() => {
        const el = document.querySelector('.pw-card[data-item-id="history-bg"]')
        return el ? { action: (el.querySelector('.pw-action')?.textContent || '').trim(), state: el.getAttribute('data-state'), sub: (el.querySelector('.pw-card-sub')?.textContent || '').trim() } : null
      })
      check(suitCard && suitCard.action === '集满解锁' && suitCard.state === 'suit', `套装背景状态错误：${JSON.stringify(suitCard)}`)

      mark('shop-states-done')
      // 金币不足态（商店）：动作显示“金币不足”，点击 toast 差额，不扣币/入库
      await collapse()
      await openCat('headwear')
      await page.locator('.pw-search-toggle').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.pw-search-field input')), null, { timeout: 5000, polling: 50 })
      await search('纸船')
      await page.evaluate(() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        pinia._s.get('user').coins = 100
      })
      await sleep(180)
      const poorCard = await page.evaluate(() => {
        const el = document.querySelector('.pw-card[data-item-id="hat-paper-boat"]')
        return el ? { action: (el.querySelector('.pw-action')?.textContent || '').trim(), sub: (el.querySelector('.pw-card-sub')?.textContent || '').trim(), poor: Boolean(el.querySelector('.pw-price.is-poor')) } : null
      })
      check(poorCard && poorCard.action === '金币不足' && poorCard.sub.includes('还差 160') && poorCard.poor, `金币不足卡片状态错误：${JSON.stringify(poorCard)}`)
      await page.locator('.pw-card[data-item-id="hat-paper-boat"] .pw-action').click({ force: true })
      await page.waitForFunction(() => document.body.innerText.includes('金币不足 · 还差 160'), null, { timeout: 5000, polling: 50 }).catch(() => {})
      const poorToastShown = await page.evaluate(() => document.body.innerText.includes('金币不足 · 还差 160'))
      check(poorToastShown, '金币不足点击应 toast 差额')
      const poorStore = await readStore(page)
      check(poorStore.coins === 100 && !poorStore.owned.includes('hat-paper-boat'), '金币不足不应购买成功')

      // 商店全部收起 + 返回商品总览 + 关闭商店
      await collapse()
      const shopLast = (await page.locator('.pw-last-entry').textContent() || '').trim()
      check(shopLast.includes('回到上次：头饰'), `商店全部收起后应保留上次分类：${shopLast}`)
      await page.locator('.pw-shop-back').click({ force: true })
      await page.waitForFunction(() => !document.querySelector('.shop-partner-view') && (() => { const el = document.querySelector('.shop-layer-scroll'); return Boolean(el && el.offsetParent !== null) })(), null, { timeout: 5000, polling: 50 })
      await page.locator('.shop-layer-close').click({ force: true })
      await page.waitForFunction(() => !document.querySelector('.shop-layer'), null, { timeout: 5000, polling: 50 })

      mark('shop-closed')
      // 5. 回到伙伴页：显式收起(null)保持收起，不自动展开，回到上次快捷入口在
      await gotoCompanion(page)
      const backState = await page.evaluate(() => ({
        overview: Boolean(document.querySelector('.pw-overview')),
        detail: Boolean(document.querySelector('.pw-detail-scroll')),
        last: (document.querySelector('.pw-last-entry')?.textContent || '').trim(),
        sub: (document.querySelector('.pw-tools-sub')?.textContent || '').trim()
      }))
      check(backState.overview && !backState.detail, '上次全部收起后再次进入应保持收起')
      check(backState.last.includes('回到上次：头饰'), `再次进入应显示上次分类快捷入口：${backState.last}`)
      check(backState.sub.includes('已拥有 4/205'), `拥有数应随购买更新：${backState.sub}`)
      await assertNoOverflow('收起态回归')

      mark('companion-back')
      // 6. 旧批次回归：五学科套装面板、吸顶预览/放大预览、卡片/旅途收藏仍在
      const regression = await page.evaluate(() => ({
        ssp: document.querySelectorAll('.ssp .ssp-card').length,
        sticky: Boolean(document.querySelector('.partner-sticky')),
        mini: Boolean(document.querySelector('.partner-mini')),
        float: Boolean(document.querySelector('.partner-float')),
        sections: document.querySelectorAll('.companion-section').length,
        collection: Boolean(document.querySelector('.collection-entry')),
        cards: Boolean(document.querySelector('.companion-section')),
        summaryCats: document.querySelectorAll('.pw-cat').length
      }))
      row.checks.regression = regression
      check(regression.ssp === 5, `五学科套装面板应保留 5 张（实际 ${regression.ssp}）`)
      check(regression.sticky && regression.mini && regression.float && regression.collection, `伙伴页旧模块缺失：${JSON.stringify(regression)}`)
      check(regression.summaryCats === 14, `回归后应仍为 14 个分类（实际 ${regression.summaryCats}）`)
      await page.locator('.partner-sticky-btn').click({ force: true })
      await page.waitForFunction(() => Boolean(document.querySelector('.partner-preview-mask')), null, { timeout: 5000, polling: 50 })
      const previewMeta = (await page.locator('.partner-preview-meta').textContent() || '').trim()
      check(Boolean(previewMeta), '放大预览应正常打开并显示搭配文案')
      await page.locator('.partner-preview-close').click({ force: true }).catch(() => {})
      await sleep(120)
      await shot('06-companion-regressed')

      check(row.consoleErrors.length === 0, `console error 不为 0：${JSON.stringify(row.consoleErrors.slice(0, 3))}`)
      check(row.pageErrors.length === 0, `page error 不为 0：${JSON.stringify(row.pageErrors.slice(0, 3))}`)
    } catch (error) {
      fail(`异常中断：${error && error.stack ? error.stack.slice(0, 500) : error}`)
      try { await shot('99-error') } catch (e) {}
    }
    row.ok = row.failures.length === 0
    results.push(row)
    console.log(`[wardrobe] ${profile.name} ${row.ok ? 'PASS' : 'FAIL'} failures=${row.failures.length} console=${row.consoleErrors.length} pageErrors=${row.pageErrors.length}`)
    await context.close()
  }
} finally {
  if (browser) await browser.close().catch(() => {})
  if (server) server.kill('SIGTERM')
}

const summary = {
  ok: results.length > 0 && results.every((row) => row.ok),
  totalProfiles: results.length,
  failedProfiles: results.filter((row) => !row.ok).length,
  totalConsoleErrors: results.reduce((sum, row) => sum + row.consoleErrors.length, 0),
  totalPageErrors: results.reduce((sum, row) => sum + row.pageErrors.length, 0),
  results
}
fs.writeFileSync(RESULTS, JSON.stringify(summary, null, 2))
console.log(`[wardrobe] summary ${summary.ok ? 'PASS' : 'FAIL'} profiles=${summary.totalProfiles} failed=${summary.failedProfiles} console=${summary.totalConsoleErrors} pageErrors=${summary.totalPageErrors}`)
process.exit(summary.ok ? 0 : 1)
