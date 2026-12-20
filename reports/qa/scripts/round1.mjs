/**
 * 第一轮：冒烟与升级
 * A. 全新安装冷启 → 首页 → 完整每日一题（10 题）→ 伙伴页 3D → 试穿 → 商店购买 → 收藏列表/详情 → 关闭页面重启持久化
 * B. beta.10 形态旧存档（owned/fragments/achievements/外观字段）打开 beta.11：旧数据不丢、新件状态正确
 * C. 版本/环境核对（无 Android 设备/模拟器，仅生产 H5 等价功能验证）
 */
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import {
  QA_ROOT, DATA, REPO_ROOT, BASE,
  ensureServer, launchBrowser, createRound, newContext, instrumentContexts,
  seedLegacySave, gotoHash, seedState, readState, waitFor, waitHome, waitCompanion, waitLook, sceneSnapshot,
  shot, saveRound, sleep
} from './lib.mjs'

const NEW_META = JSON.parse(fs.readFileSync(path.join(DATA, 'new-items.json'), 'utf-8'))
const ALL_NEW = NEW_META.all
const COLL_META = JSON.parse(fs.readFileSync(path.join(DATA, 'collectibles.json'), 'utf-8'))
const NEW_NON_B2 = ALL_NEW.filter((item) => item.batch !== 'B2')

const round = createRound('round1')
const srv = await ensureServer()
round.environment = {
  baseUrl: BASE,
  commit: execSync('git rev-parse HEAD', { cwd: REPO_ROOT }).toString().trim(),
  branch: execSync('git rev-parse --abbrev-ref HEAD', { cwd: REPO_ROOT }).toString().trim(),
  node: process.version,
  chrome: '/opt/google/chrome/chrome',
  android: (() => {
    try { return execSync('which adb emulator 2>&1 || true').toString().trim() || 'adb/emulator not found' } catch (e) { return 'adb/emulator not found' }
  })(),
  serverVersionJson: srv.version ? { version: srv.version.version, sw: srv.version.sw } : null,
  packageVersion: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf-8')).version,
  manifestVersion: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src/manifest.json'), 'utf-8')).versionName,
  manifestVersionCode: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src/manifest.json'), 'utf-8')).versionCode,
  updatesVersionJson: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'updates/version.json'), 'utf-8')),
  buildTime: fs.statSync(path.join(REPO_ROOT, 'dist/build/h5/index.html')).mtime.toISOString()
}

// ==================== A. 全新安装冒烟 ====================
const browser = await launchBrowser()
const ctxA = await newContext(browser, { width: 375, height: 812, dpr: 2 })
let pageA = await ctxA.newPage()
await instrumentContexts(pageA)
round.attachListeners(pageA, round)

let smokeStart = null
await round.check('R1-A1', '全新安装冷启动进入首页（375×812 DPR2）', async (assert, item) => {
  const t0 = Date.now()
  await gotoHash(pageA, '#/pages/index/index')
  const ok = await waitHome(pageA, 25000)
  smokeStart = Date.now() - t0
  assert(ok, '首页在 25s 内完成渲染', { elapsedMs: smokeStart })
  await sleep(600)
  const text = await pageA.locator('body').innerText()
  assert(/继续|开始第一关|下一关|去探险地图/.test(await pageA.locator('.continue-cta').innerText()), '首页主 CTA 文案可见')
  assert(await pageA.locator('.four-card').isVisible(), '今日任务四格可见')
  assert(await pageA.locator('.task-item-daily').isVisible(), '每日一题入口可见')
  assert(await pageA.locator('.companion-entry').isVisible(), '学习伙伴入口可见')
  assert(await pageA.locator('.atlas-entry').isVisible(), '知识图鉴入口可见')
  assert(/每日一题|时空探险家|金币/.test(text), '首页主体文本渲染')
  item.detail = { elapsedMs: smokeStart, bodyHead: text.slice(0, 220) }
  await shot(pageA, 'round1/01-home-coldstart.png')
})

let afterQuiz = null
await round.check('R1-A2', '首页 → 每日一题完整作答 10 题并结算', async (assert, item) => {
  const before = await readState(pageA)
  await pageA.locator('.task-item-daily').click()
  await sleep(1500)
  assert(await pageA.locator('.question-section').first().isVisible(), '进入答题页并显示题目', { url: pageA.url() })
  let answered = 0
  for (let i = 0; i < 16; i += 1) {
    if (pageA.url().includes('/result/')) break
    const story = pageA.locator('.story-start-btn')
    if (await story.count() && await story.first().isVisible()) { await story.first().click(); await sleep(250); continue }
    if (await pageA.locator('.option-item').count()) {
      await pageA.locator('.option-item').first().click(); await sleep(420)
    } else if (await pageA.locator('.judge-option').count()) {
      await pageA.locator('.judge-option').first().click(); await sleep(420)
    } else if (await pageA.locator('.submit-btn').count() && await pageA.locator('input').count()) {
      await pageA.locator('input').first().fill('测试'); await pageA.locator('.submit-btn').first().click(); await sleep(420)
    } else {
      item.failures.push(`第 ${i + 1} 题缺少可作答控件`)
      break
    }
    answered += 1
    const next = pageA.locator('.next-btn')
    if (await next.count() && await next.first().isVisible()) {
      const label = await next.first().innerText()
      await next.first().click()
      await sleep(650)
      if (label.includes('查看结果')) break
    }
  }
  await sleep(1400)
  assert(answered === 10, '完成 10 道题作答', { answered })
  assert(pageA.url().includes('/result/'), '进入结算结果页', { url: pageA.url() })
  await shot(pageA, 'round1/02-quiz-result.png')
  const resultText = await pageA.locator('body').innerText()
  assert(/答题结果|本次得分/.test(resultText), '结果页展示得分')
  const after = await readState(pageA)
  afterQuiz = { before, after }
  assert(after.totalAnswered === before.totalAnswered + 10, '累计答题数 +10 并落盘', { before: before.totalAnswered, after: after.totalAnswered })
  assert(after.coins >= before.coins && after.exp > before.exp, '答题奖励已发放（经验增加，金币不减少）', { beforeCoins: before.coins, afterCoins: after.coins, beforeExp: before.exp, afterExp: after.exp })
  item.detail = { answered, url: pageA.url(), before: { coins: before.coins, exp: before.exp, totalAnswered: before.totalAnswered }, after: { coins: after.coins, exp: after.exp, totalAnswered: after.totalAnswered, totalCorrect: after.totalCorrect } }
})

await round.check('R1-A3', '伙伴页实时 3D 加载（首页入口进入）', async (assert, item) => {
  await gotoHash(pageA, '#/pages/index/index')
  await waitHome(pageA)
  await pageA.locator('.companion-entry').click()
  const ok = await waitCompanion(pageA, 25000)
  assert(ok, '伙伴页 3D 舞台就绪', { url: pageA.url() })
  await sleep(500)
  const snap = await sceneSnapshot(pageA)
  assert(snap && snap.heroCanvases >= 1, '伙伴页主舞台存在 1 个 canvas', { heroCanvases: snap?.heroCanvases, canvases: snap?.canvases })
  assert(snap && snap.dbg.active >= 1, '__xingya3d 存在活跃场景', snap?.dbg)
  assert(snap && snap.dbg.meshes > 0, '场景网格数 > 0', { meshes: snap?.dbg?.meshes })
  const rows = await pageA.evaluate(() => [...document.querySelectorAll('.partner-slot')].map((r) => ({ name: r.querySelector('.partner-slot-name')?.textContent, n: r.querySelectorAll('.partner-chip').length })))
  assert(rows.length >= 12, '装扮货架槽位行渲染', { rows: rows.length, names: rows.map((r) => r.name) })
  const placeholderVisible = await pageA.locator('.companion-hero .xa-placeholder').isVisible().catch(() => false)
  assert(!placeholderVisible, '就绪后不再显示加载占位')
  item.detail = { snap, rows }
  await shot(pageA, 'round1/03-companion-3d.png')
})

await round.check('R1-A4', '未拥有身体服饰试穿（不写入存档）', async (assert, item) => {
  const before = await readState(pageA)
  const chip = pageA.locator('.partner-chip').filter({ hasText: '云纹研学衣' }).first()
  assert(await chip.count() > 0, '货架存在「云纹研学衣」')
  await chip.scrollIntoViewIfNeeded()
  await chip.click()
  await sleep(600)
  const bar = pageA.locator('.partner-trybar')
  assert(await bar.isVisible(), '出现试穿结算条')
  const barText = await bar.innerText()
  assert(/试穿 1 件/.test(barText) && /190/.test(barText), '试穿条显示 1 件 / 190 金币', { barText })
  await shot(pageA, 'round1/04-companion-tryon.png')
  const lookOk = await waitLook(pageA, { top: 'b7-coat-cloud' }, 8000)
  assert(lookOk, '场景 top 切到试穿件 b7-coat-cloud')
  const after = await readState(pageA)
  assert(!after.owned.includes('b7-coat-cloud'), '试穿不写入 owned')
  assert(after.layers.top !== 'b7-coat-cloud', '试穿不写入已穿戴 layers', { top: after.layers.top })
  await pageA.locator('.partner-trybar-cancel').click()
  await sleep(300)
  assert(!(await bar.isVisible()), '清空试穿后结算条消失')
  const reset = await readState(pageA)
  assert(reset.layers.top === before.layers.top, '清空试穿后外观回到原状态', { before: before.layers.top, after: reset.layers.top })
  item.detail = { barText, beforeOwned: before.owned.length, afterOwned: after.owned.length }
})

await round.check('R1-A5', '个人页金币商店：新件行、购买身体服饰并落盘', async (assert, item) => {
  await seedState(pageA, { coins: 1000 })
  await gotoHash(pageA, '#/pages/profile/profile')
  await pageA.locator('.shop-entry').waitFor({ timeout: 15000 })
  await pageA.locator('.shop-entry').click()
  await pageA.locator('.shop-layer').waitFor({ timeout: 10000 })
  await sleep(500)
  const layerText = await pageA.locator('.shop-layer').innerText()
  assert(/伙伴单品/.test(layerText), '商店包含「伙伴单品」分组')
  const bodyRow = pageA.locator('.shop-row').filter({ hasText: '云纹研学衣' }).first()
  await bodyRow.scrollIntoViewIfNeeded()
  assert(await bodyRow.count() > 0, '商店存在「云纹研学衣」行')
  const rowText = await bodyRow.innerText()
  assert(/190/.test(rowText) && /购买/.test(rowText), '身体服饰行显示 190 金币 + 购买', { rowText })
  const headRow = pageA.locator('.shop-row').filter({ hasText: '纸鹤侧戴小帽' }).first()
  await headRow.scrollIntoViewIfNeeded()
  const headText = await headRow.innerText()
  assert(/成就待定/.test(headText), '头面部新件行显示「成就待定」', { headText })
  await shot(pageA, 'round1/05-shop.png')
  const before = await readState(pageA)
  await bodyRow.locator('.shop-btn').click()
  await sleep(700)
  const after = await readState(pageA)
  assert(after.coins === before.coins - 190, '购买扣款 190 金币', { before: before.coins, after: after.coins })
  assert(after.owned.includes('b7-coat-cloud'), '购买后入库 owned')
  assert(after.layers.top === 'b7-coat-cloud', '购买后立即穿戴 top', { top: after.layers.top })
  item.detail = { beforeCoins: before.coins, afterCoins: after.coins, rowText, headText }
  await pageA.locator('.shop-layer-close').click().catch(async () => {
    await pageA.evaluate(() => { const el = document.querySelector('.shop-layer-close'); if (el) el.click() })
  })
  await sleep(300)
})

await round.check('R1-A6', '收藏列表与详情：常开实时 3D、关闭释放', async (assert, item) => {
  await pageA.close()
  // 用同一上下文新开页面：沿用 IndexedDB 存档，同时避免 uni 页面栈残留上一页 canvas
  pageA = await ctxA.newPage()
  await instrumentContexts(pageA)
  round.attachListeners(pageA, round)
  await gotoHash(pageA, '#/pages/index/index')
  await waitHome(pageA, 20000)
  await sleep(400)
  await seedState(pageA, { collection: { owned: ['his-001', 'his-005'], fragments: 12 } })
  await sleep(500)
  await pageA.close()
  pageA = await ctxA.newPage()
  await instrumentContexts(pageA)
  round.attachListeners(pageA, round)
  await gotoHash(pageA, '#/packageQuiz/collection/collection')
  await pageA.locator('.collection-cell').first().waitFor({ timeout: 15000 })
  await sleep(700)
  const cells = await pageA.locator('.collection-cell').count()
  assert(cells === 9, '首个学科默认展开 9 格', { cells })
  const listState = await pageA.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, text: document.body.innerText.includes('实时 3D') }))
  assert(listState.canvases === 0, '列表页无 canvas')
  const cell = pageA.locator('.collection-cell').filter({ hasText: '燧石火种' }).first()
  assert(await cell.count() > 0, '已拥有藏品显示真实名称')
  await cell.click()
  await pageA.locator('.collection-detail').waitFor({ timeout: 8000 })
  await sleep(150)
  const placeholder = await pageA.evaluate(() => ({
    imgVisible: (() => { const el = document.querySelector('.collection-detail-stage .collection-object-image'); return el ? getComputedStyle(el).display !== 'none' : false })(),
    canvases: document.querySelectorAll('.collection-detail canvas').length,
    switchText: document.body.innerText.includes('实时 3D')
  }))
  assert(!placeholder.switchText, '详情不存在「实时 3D」开关/文案')
  assert(placeholder.canvases <= 1, '详情页 canvas 不超过 1 个', placeholder)
  const ready = await waitFor(pageA, async () => (await pageA.locator('.collection-live-slot.is-ready').count()) > 0 && (await pageA.locator('.collection-detail canvas').count()) === 1, { timeout: 10000 })
  assert(ready, '已拥有藏品打开即自动出实时 3D（无需点击开关）')
  await sleep(400)
  const liveState = await pageA.evaluate(() => ({
    imgVisible: (() => { const el = document.querySelector('.collection-detail-stage .collection-object-image'); return el ? getComputedStyle(el).display !== 'none' : false })(),
    canvases: document.querySelectorAll('.collection-detail canvas').length,
    ctx: window.__ctxStats ? { ...window.__ctxStats } : null
  }))
  assert(liveState.imgVisible === false, '实时 3D 就绪后静态 768 占位图隐藏', liveState)
  await shot(pageA, 'round1/06-collection-detail-live.png')
  await pageA.locator('.collection-detail-btn').click()
  await sleep(500)
  const closed = await pageA.evaluate(() => ({ canvases: document.querySelectorAll('.collection-detail canvas').length, slots: document.querySelectorAll('.collection-live-slot').length, ctx: { ...window.__ctxStats } }))
  assert(closed.canvases === 0 && closed.slots === 0, '关闭详情后 canvas/slot 归零', closed)
  assert(closed.ctx.created === closed.ctx.lost, '关闭详情后 WebGL 上下文已释放（created == lost）', closed.ctx)
  item.detail = { cells, placeholder, liveState, closed }
})

await round.check('R1-A7', '关闭页面重启后持久化（同一浏览器上下文新开页面）', async (assert, item) => {
  await pageA.close()
  const pageA2 = await ctxA.newPage()
  await instrumentContexts(pageA2)
  round.attachListeners(pageA2, round)
  await gotoHash(pageA2, '#/pages/index/index')
  await waitHome(pageA2, 20000)
  await sleep(900)
  const state = await readState(pageA2)
  assert(state.coins === 810, '重启后金币保持 810', { coins: state.coins })
  assert(state.owned.includes('b7-coat-cloud'), '重启后已购服饰仍在 owned')
  assert(state.layers.top === 'b7-coat-cloud', '重启后已穿戴 top 保持', { top: state.layers.top })
  assert(state.totalAnswered >= 10, '重启后累计答题数保持', { totalAnswered: state.totalAnswered })
  assert(state.collectionOwned.includes('his-001') && state.collectionOwned.includes('his-005'), '重启后收藏拥有保持', { owned: state.collectionOwned })
  assert(state.fragments === 12, '重启后残片保持 12', { fragments: state.fragments })
  const homeText = await pageA2.locator('body').innerText()
  assert(/810/.test(homeText), '首页金币显示 810', { head: homeText.slice(0, 120) })
  await shot(pageA2, 'round1/07-restart-home.png')
  await pageA.close().catch(() => {})
  item.detail = { coins: state.coins, ownedCount: state.owned.length, layers: state.layers, totalAnswered: state.totalAnswered, collectionOwned: state.collectionOwned, fragments: state.fragments }
  await ctxA.close()
}).catch((e) => { round.notes.push('A7 error ' + e.message) })

// ==================== C. 版本信息（放在旧存档前，独立上下文） ====================
{
  const ctxV = await newContext(browser, { width: 430, height: 932, dpr: 2 })
  const pv = await ctxV.newPage()
  await instrumentContexts(pv)
  round.attachListeners(pv, round)
  await round.check('R1-C1', '版本与发布一致性核对（被测 commit 951c614 / 生产 H5）', async (assert, item) => {
    await gotoHash(pv, '#/pages/profile/profile')
    await pv.locator('.profile').waitFor({ timeout: 20000 })
    await pv.locator('.advanced-card .card-collapse-head').click()
    await pv.locator('.about-card').waitFor({ timeout: 10000 })
    await sleep(400)
    const aboutText = await pv.locator('.about-card').innerText()
    const versionMatch = aboutText.match(/v([^\n]+)/)
    const uiVersion = versionMatch ? versionMatch[1].trim() : ''
    item.detail = {
      uiVersion,
      aboutText: aboutText.replace(/\n/g, ' | '),
      packageVersion: round.environment.packageVersion,
      manifestVersion: round.environment.manifestVersion,
      manifestVersionCode: round.environment.manifestVersionCode,
      updatesVersionName: round.environment.updatesVersionJson.apkVersionName,
      updatesVersionCode: round.environment.updatesVersionJson.apkVersion,
      sw: round.environment.serverVersionJson?.sw
    }
    assert(uiVersion === '2.1.5-beta.4', '页面「关于」显示构建版本 2.1.5-beta.4（真实读取）', { uiVersion })
    assert(round.environment.packageVersion === '2.1.5-beta.11' && round.environment.manifestVersion === '2.1.5-beta.11' && String(round.environment.manifestVersionCode) === '2024',
      '被测 commit 源码版本应为任务口径 2.1.5-beta.11 / 2024（实际为 2.1.5-beta.4 / 2018）',
      { packageVersion: round.environment.packageVersion, manifestVersion: round.environment.manifestVersion, manifestVersionCode: round.environment.manifestVersionCode })
    assert(round.environment.updatesVersionJson.apkVersionName === '2.1.5-beta.11' && String(round.environment.updatesVersionJson.apkVersion) === '2024',
      'updates/version.json apkVersion 应为 2.1.5-beta.11 / 2024（实际为 2.1.4 / 2014）',
      { apkVersion: round.environment.updatesVersionJson.apkVersion, apkVersionName: round.environment.updatesVersionJson.apkVersionName })
    await shot(pv, 'round1/00-profile-about.png')
  })
  await ctxV.close()
}

// ==================== B. beta.10 旧存档升级 ====================
const OLD_OWNED = [
  'hat-paper-boat', 'hat-hourglass', 'hat-rocket', 'hat-lighthouse', 'helm-diver',
  'b6-hat-antenna', 'b6-glass-bolt', 'b6-glass-heart', 'b6-iris-galaxy', 'b6-mask-lucky-star', 'b6-tool-pencil',
  'back-cape', 'back-pack', 'top-robe', 'top-jacket', 'bot-pants', 'bot-skirt',
  'b7-bottom-star-shorts', 'shoe-sneaker', 'b7-shoe-orbit-runner',
  'hc-ink', 'hc-honey', 'mouth-smile', 'hair-short', 'hair-wave',
  'cw2-hat-nest', 'cw2-hat-fox', 'cw2-clip-satellite', 'cw2-clip-constitution', 'cw2-clip-molecule', 'cw2-clip-coin',
  'cw2-ear-leaf', 'cw2-ear-crystal', 'cw2-mask-butterfly', 'cw2-back-yarn', 'cw2-tool-compass', 'cw2-tool-sand'
]
const OLD_LAYERS = {
  headwear: 'b6-hat-antenna', hairClip: 'cw2-clip-molecule', ear: 'cw2-ear-leaf', glasses: 'b6-glass-bolt',
  mask: '', iris: 'b6-iris-galaxy', top: 'top-robe', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-orbit-runner',
  back: 'back-cape', tool: 'b6-tool-pencil', hairColor: 'hc-ink', mouth: 'mouth-smile', hair: 'hair-wave',
  face: '', beard: '', gloves: '', badge: '', bg: ''
}
const OLD_COLLECTION = { owned: ['his-001', 'his-005', 'geo-001', 'mor-004', 'bio-008', 'che-012'], fragments: 23, exclusive: { 'his-002': 2 } }
const OLD_ACHIEVEMENTS = ['first_blood', 'answer_30', 'correct_30', 'combo_5', 'review_50']

const ctxB = await newContext(browser, { width: 430, height: 932, dpr: 2 })
const pageB = await ctxB.newPage()
await instrumentContexts(pageB)
round.attachListeners(pageB, round)
await seedLegacySave(pageB, {
  user: {
    userId: 'qa_beta10_user', nickname: '老玩家', coins: 1234, level: 5, exp: 430,
    totalAnswered: 88, totalCorrect: 70, studyDays: 6, lastStudyDate: '2026-12-19',
    companionMood: { value: 72, date: '', feeds: 0 }, companionLevel: 3, companionExp: 120,
    companionOutfits: { owned: OLD_OWNED, layers: OLD_LAYERS, wearingCharacter: '', outfitRefunds: {} },
    companionCollection: OLD_COLLECTION,
    companionCards: { owned: [], dup: {} }
  },
  game: {
    achievements: OLD_ACHIEVEMENTS,
    unlockedLevels: ['1-1', '1-2'], levelProgress: { '1-1': { stars: 3, bestScore: 100, completed: true } },
    answerHistory: [], wrongQuestions: [], questionStats: {}
  },
  study: {}, settings: {}
})

await round.check('R1-B1', 'beta.10 旧存档首次打开 beta.11：旧数据完整保留', async (assert, item) => {
  await gotoHash(pageB, '#/pages/index/index')
  assert(await waitHome(pageB, 25000), '旧档启动后首页渲染')
  await sleep(1000)
  const st = await readState(pageB)
  item.detail = { coins: st.coins, level: st.level, exp: st.exp, totalAnswered: st.totalAnswered, ownedCount: st.owned.length, layers: st.layers, collectionOwned: st.collectionOwned, fragments: st.fragments, achievements: st.achievements, levelProgressKeys: st.levelProgressKeys }
  assert(st.coins === 1234, '金币保留 1234', { coins: st.coins })
  assert(st.level === 5 && st.exp === 430, '等级/经验保留', { level: st.level, exp: st.exp })
  assert(st.totalAnswered === 88 && st.totalCorrect === 70, '答题累计保留', { totalAnswered: st.totalAnswered, totalCorrect: st.totalCorrect })
  const missing = OLD_OWNED.filter((id) => !st.owned.includes(id))
  assert(missing.length === 0, '旧 owned 全部保留（不丢数据）', { missing, expected: OLD_OWNED.length, actual: st.owned.length })
  const layerDiff = Object.entries(OLD_LAYERS).filter(([k, v]) => (st.layers[k] || '') !== v)
  assert(layerDiff.length === 0, '旧外观 layers 全部保留', { layerDiff })
  assert(OLD_COLLECTION.owned.every((id) => st.collectionOwned.includes(id)) && st.fragments === 23, '收藏 owned 与通用残片保留', { owned: st.collectionOwned, fragments: st.fragments })
  assert(OLD_ACHIEVEMENTS.every((id) => st.achievements.includes(id)), '成就列表保留', { achievements: st.achievements })
  assert(st.levelProgressKeys.includes('1-1'), '关卡进度保留', { keys: st.levelProgressKeys })
  assert(!st.owned.some((id) => NEW_NON_B2.some((n) => n.id === id)), 'beta.11 新增 106 件未自动拥有')
  await shot(pageB, 'round1/08-beta10-upgrade-home.png')
})

await round.check('R1-B2', '旧存档外观在 beta.11 正常渲染 3D', async (assert, item) => {
  await gotoHash(pageB, '#/packageQuiz/companion/companion')
  const ready = await waitCompanion(pageB, 25000)
  assert(ready, '伙伴页 3D 就绪')
  await sleep(700)
  const lookOk = await waitLook(pageB, { top: 'top-robe', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-orbit-runner', hairClip: 'cw2-clip-molecule' }, 12000)
  const snap = await sceneSnapshot(pageB)
  assert(lookOk, '场景 look 与旧档外观一致', { look: snap?.look })
  assert(snap && snap.children && snap.children.top && snap.children.top.meshes > 0, '旧上衣 top-robe 3D 子对象已渲染', snap?.children?.top)
  assert(snap && snap.children && snap.children.hairClip && snap.children.hairClip.itemId === 'cw2-clip-molecule', '旧发夹 cw2-clip-molecule 已渲染', snap?.children?.hairClip)
  assert(snap && snap.children && snap.children.glasses && snap.children.glasses.itemId === 'b6-glass-bolt', '旧眼镜 b6-glass-bolt 已渲染', snap?.children?.glasses)
  assert(snap.dbg.hairColor === 'hc-ink', '旧发色 hc-ink 生效', { hairColor: snap.dbg.hairColor })
  await shot(pageB, 'round1/09-beta10-upgrade-companion.png')
  item.detail = { snap }
})

await round.check('R1-B3', '旧存档下新件状态与 mor-007 隐藏', async (assert, item) => {
  const chipState = async (name) => {
    const chip = pageB.locator('.partner-chip').filter({ hasText: name }).first()
    if (!(await chip.count())) return null
    return (await chip.locator('.partner-chip-state').innerText()).trim()
  }
  const b3 = await chipState('灰羽侧戴头饰')
  const head = await chipState('纸鹤侧戴小帽')
  const body = await chipState('云纹研学衣')
  const mor = await pageB.locator('.partner-chip').filter({ hasText: '五星红旗圆角封装发夹' }).count()
  assert(b3 === '成就待定', 'B3 新头饰显示「成就待定」', { b3 })
  assert(head === '成就待定', '头面部新帽显示「成就待定」', { head })
  assert(body === '190 金币', '身体新上衣显示 190 金币', { body })
  assert(mor === 0, 'mor-007 不在伙伴页货架', { mor })
  const newOwned = (await readState(pageB)).owned.filter((id) => NEW_NON_B2.some((n) => n.id === id))
  assert(newOwned.length === 0, '新增 106 件均未自动拥有', { newOwned })
  item.detail = { b3, head, body, mor }
  await shot(pageB, 'round1/10-beta10-upgrade-shelf.png')
})

await round.check('R1-B4', '旧存档重启后仍持久（IndexedDB 二次启动）', async (assert, item) => {
  await pageB.reload({ waitUntil: 'load' })
  await sleep(1800)
  const st = await readState(pageB)
  assert(st.coins === 1234 && st.level === 5, '二次启动金币/等级仍在', { coins: st.coins, level: st.level })
  assert(OLD_OWNED.every((id) => st.owned.includes(id)), '二次启动旧 owned 仍在', { count: st.owned.length })
  assert(Object.entries(OLD_LAYERS).every(([k, v]) => (st.layers[k] || '') === v), '二次启动旧外观仍在', { layers: st.layers })
  assert(st.fragments === 23 && OLD_COLLECTION.owned.every((id) => st.collectionOwned.includes(id)), '二次启动收藏/残片仍在')
  assert(OLD_ACHIEVEMENTS.every((id) => st.achievements.includes(id)), '二次启动成就仍在')
  await pageB.close()
  const pageB2 = await ctxB.newPage()
  await instrumentContexts(pageB2)
  round.attachListeners(pageB2, round)
  await gotoHash(pageB2, '#/packageQuiz/collection/collection')
  await pageB2.locator('.collection-cell').first().waitFor({ timeout: 15000 })
  await sleep(700)
  const ownedNames = await pageB2.evaluate(() => [...document.querySelectorAll('.collection-cell .collection-name')].map((e) => e.textContent).filter((t) => t && t !== '未发现'))
  assert(ownedNames.length >= 2 && ownedNames.includes('燧石火种'), '旧存档收藏在列表显示为已拥有', { ownedNames })
  const cell = pageB2.locator('.collection-cell').filter({ hasText: '燧石火种' }).first()
  await cell.click()
  await pageB2.locator('.collection-detail').waitFor({ timeout: 8000 })
  const ready = await waitFor(pageB2, async () => (await pageB2.locator('.collection-live-slot.is-ready').count()) > 0, { timeout: 10000 })
  assert(ready, '旧存档藏品详情自动实时 3D')
  await shot(pageB2, 'round1/11-beta10-upgrade-collection-live.png')
  await pageB2.locator('.collection-detail-btn').click()
  await sleep(400)
  const closed = await pageB2.evaluate(() => ({ canvases: document.querySelectorAll('.collection-detail canvas').length, ctx: { ...window.__ctxStats } }))
  assert(closed.canvases === 0 && closed.ctx.created === closed.ctx.lost, '旧档详情关闭后上下文释放', closed)
  await pageB2.close()
})

await round.check('R1-C2', 'Android 设备/模拟器可用性（决定 APK 安装/覆盖升级是否可验证）', async (assert, item) => {
  const deviceInfo = await ctxB.newPage().then(async (p) => { const info = await p.evaluate(() => ({ ua: navigator.userAgent, touch: 'ontouchstart' in window })); await p.close(); return info })
  item.detail = { androidTooling: round.environment.android, ua: deviceInfo.ua, verified: 'H5 等价功能验证；APK 安装/覆盖升级未验证' }
  assert(/not found|adb.*not found|^$/.test(round.environment.android), '本环境无 adb/emulator，APK 安装/覆盖升级不在本轮实测范围', { androidTooling: round.environment.android })
  round.notes.push('设备限制：无 Android 设备/模拟器，APK 安装与 beta.10→beta.11 覆盖升级未验证；本轮所有功能结论基于 commit 951c614 构建的生产 H5。')
})

await browser.close()
const saved = saveRound(round, 'round1')
console.log(`ROUND1 saved ${saved.out}`)
console.log(`ROUND1 summary: tests=${round.counts.tests} assertions=${round.counts.assertions} failedTests=${round.counts.failedTests} failedAssertions=${round.counts.failedAssertions} consoleErrors=${round.counts.consoleErrors} failedResponses=${round.counts.failedResponses} pageErrors=${round.counts.pageErrors} failedRequests=${round.counts.failedRequests}`)
for (const c of round.checks) if (!c.passed) console.log('FAIL', c.id, c.name, '\n  ' + c.failures.join('\n  '))
