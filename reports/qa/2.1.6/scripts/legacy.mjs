/** 2.1.5 旧件下架退款专项：源码清单核对、老档迁移、逐件退款、二次启动/中断重跑/云合并幂等、r9 快照、新用户静默、货架 0 残留 */
import fs from 'node:fs'
import path from 'node:path'
import { DATA, REPO_ROOT, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, shot, saveRound, sleep, waitFor } from './lib.mjs'

const round = createRound('legacy')
const BASE = `http://127.0.0.1:${process.env.QA_PORT || 8977}`
const log = (...a) => console.error('[legacy]', ...a)
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }

// ---------- 1) 由源码构建可独立导入的临时模块副本（不改仓库代码） ----------
const MOD = '/tmp/qa215-legacy-src'
function prepareModules() {
  const root = path.join(REPO_ROOT, 'src')
  fs.rmSync(MOD, { recursive: true, force: true })
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name)
      if (e.isDirectory()) { walk(r); continue }
      if (!e.name.endsWith('.js')) continue
      let s = fs.readFileSync(path.join(root, r), 'utf8')
      s = s.replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (m, a, spec, c) => {
        if (/\.(js|json|vue)$/.test(spec)) return m
        const abs = path.resolve(path.dirname(path.join(root, r)), spec)
        if (fs.existsSync(abs + '.js')) return a + spec + '.js' + c
        if (fs.existsSync(path.join(abs, 'index.js'))) return a + spec + '/index.js' + c
        return m
      })
      fs.mkdirSync(path.dirname(path.join(MOD, r)), { recursive: true })
      fs.writeFileSync(path.join(MOD, r), s)
    }
  }
  walk('.')
  fs.writeFileSync(path.join(MOD, 'package.json'), '{"type":"module"}')
  fs.mkdirSync(path.join(MOD, 'node_modules/vue'), { recursive: true })
  fs.writeFileSync(path.join(MOD, 'node_modules/vue/package.json'), '{"name":"vue","version":"0.0.0","type":"module","main":"index.js"}')
  fs.writeFileSync(path.join(MOD, 'node_modules/vue/index.js'), "const r=(v)=>({value:v});export const ref=r,shallowRef=r,reactive=(v)=>v,computed=(f)=>({get value(){return typeof f==='function'?f():f.get?.()}}),onMounted=()=>{},onUnmounted=()=>{},watch=()=>{},watchEffect=()=>{},nextTick=()=>Promise.resolve(),defineComponent=(x)=>x,createApp=(x)=>x,getCurrentInstance=()=>null,inject=(k,d)=>d,provide=()=>{},h=()=>{};export default {ref,reactive,computed,onMounted,onUnmounted,watch,nextTick};")
}
prepareModules()
const refundMod = await import(`file://${MOD}/utils/legacyWardrobeRefund.js`)
const mergeMod = await import(`file://${MOD}/utils/layerMerge.js`)
const { listLegacyWardrobeItems, applyLegacyWardrobeRefund, legacyWardrobeRefundAmount, normalizeLegacyWardrobeRefundLedger, legacyWardrobeRefundSum } = refundMod
const { normalizeLayerPayload, mergeLayerPayload } = mergeMod
const clone = (v) => JSON.parse(JSON.stringify(v))
const ledgerEq = (a, b) => JSON.stringify(Object.keys(a || {}).sort().map((k) => [k, a[k]])) === JSON.stringify(Object.keys(b || {}).sort().map((k) => [k, b[k]]))
const LEGACY = listLegacyWardrobeItems()
const LEGACY_IDS = LEGACY.map((i) => i.id)
const LEGACY_SET = new Set(LEGACY_IDS)
const COIN_ITEMS = LEGACY.filter((i) => i.source === 'coin').map((i) => ({ id: i.id, price: i.price, slot: i.slot, name: i.name }))
const FREE_IDS = ['hair-buns', 'hat-graduate', 'ear-chain', 'back-pack']
const ACH_IDS = ['hair-galaxy', 'ear-peak', 'ear-day300', 'beard-long', 'mask-companion']
const PRICE = Object.fromEntries(LEGACY.map((i) => [i.id, legacyWardrobeRefundAmount(i.id)]))

await round.check('X215-L-N1', '源码口径：旧件 54 件 = 45 金币（标价合计 10,840）+ 5 成就 + 4 免费', (assert, item) => {
  const sum = COIN_ITEMS.reduce((a, b) => a + b.price, 0)
  item.detail = { total: LEGACY.length, coinCount: COIN_ITEMS.length, coinSum: sum, coinItems: COIN_ITEMS, achievementIds: LEGACY.filter((i) => i.source === 'achievement').map((i) => i.id), freeIds: LEGACY.filter((i) => i.source === 'free').map((i) => i.id) }
  assert(LEGACY.length === 54, `旧件总数 54（实测 ${LEGACY.length}）`, LEGACY.length)
  assert(COIN_ITEMS.length === 45, `金币来源 45 件（实测 ${COIN_ITEMS.length}）`, COIN_ITEMS.length)
  assert(sum === 10840, `金币旧件标价合计 10,840（实测 ${sum}）`, sum)
  assert(LEGACY.filter((i) => i.source === 'achievement').map((i) => i.id).sort().join(',') === [...ACH_IDS].sort().join(','), '成就来源 5 件 id 匹配', LEGACY.filter((i) => i.source === 'achievement').map((i) => i.id))
  assert(LEGACY.filter((i) => i.source === 'free').map((i) => i.id).sort().join(',') === [...FREE_IDS].sort().join(','), '免费来源 4 件 id 匹配', LEGACY.filter((i) => i.source === 'free').map((i) => i.id))
  assert(COIN_ITEMS.every((i) => legacyWardrobeRefundAmount(i.id) === i.price && i.price > 0), '金币旧件退款额=原标价且 >0', COIN_ITEMS.filter((i) => PRICE[i.id] !== i.price).slice(0, 4))
  assert([...FREE_IDS, ...ACH_IDS].every((id) => legacyWardrobeRefundAmount(id) === 0), '免费/成就旧件退款额=0', [...FREE_IDS, ...ACH_IDS].map((id) => [id, legacyWardrobeRefundAmount(id)]))
})

// ---------- 2) 云合并 / 归一化（直接调用源码纯函数） ----------
const baseOutfits = { owned: [], layers: {}, outfitRefunds: {}, legacyItemRefunds: {}, wearing: '', wearingCharacter: '' }
const U = (coins, owned, layers, ledger) => ({ coins, companionOutfits: { ...baseOutfits, owned, layers, legacyItemRefunds: ledger || {} } })
const summarize = (u) => ({ coins: u.coins, owned: [...(u.companionOutfits?.owned || [])], layers: { ...(u.companionOutfits?.layers || {}) }, ledger: { ...(u.companionOutfits?.legacyItemRefunds || {}) }, ledgerSum: legacyWardrobeRefundSum(u.companionOutfits?.legacyItemRefunds) })

await round.check('X215-L-N2', '云合并/归一化幂等：单端旧档自动结清、base 缺失、两端旧档、双端已迁、远端迟到新增旧件、重复合并不重复退', (assert, item) => {
  const detail = {}
  // 归一化旧档：自动退 180 并清理
  const n1 = normalizeLayerPayload('user', clone(U(500, ['hair-short', 'hat-paper-boat'], { hair: 'hair-short' }, {})))
  detail.normalizeOld = summarize(n1)
  assert(n1.coins === 680 && n1.companionOutfits.owned.join(',') === 'hat-paper-boat' && !n1.companionOutfits.layers.hair && n1.companionOutfits.legacyItemRefunds['hair-short'] === 180, '归一化旧档：coins 500→680、清 owned/layers、账本 hair-short:180', summarize(n1))
  const n2 = normalizeLayerPayload('user', clone(n1))
  detail.normalizeAgain = summarize(n2)
  assert(n2.coins === 680 && n2.companionOutfits.legacyItemRefunds['hair-short'] === 180 && legacyWardrobeRefundSum(n2.companionOutfits.legacyItemRefunds) === 180, '重复归一化不再加币（幂等 680）', summarize(n2))
  // 账本清洗：未知 id 丢弃、金额按目录固定价、免费件保留 0，已记账不再退款
  const n3 = normalizeLayerPayload('user', clone({ coins: 1000, companionOutfits: { ...baseOutfits, owned: ['hair-short', 'hat-paper-boat'], layers: {}, legacyItemRefunds: { 'hair-short': 9999, nope: 100, 'hair-buns': 50 } } }))
  detail.normalizeLedger = summarize(n3)
  assert(n3.coins === 1000 && ledgerEq(n3.companionOutfits.legacyItemRefunds, { 'hair-short': 180, 'hair-buns': 0 }) && n3.companionOutfits.owned.join(',') === 'hat-paper-boat', '账本归一：未知 id 丢弃、hair-short 固定 180、免费件 0、已记账不重复退（coins 仍 1000）', summarize(n3))

  // 合并场景
  const baseOld = U(500, ['hair-short', 'hat-paper-boat'], { hair: 'hair-short' }, {})
  const localMig = U(680, ['hat-paper-boat'], { hair: '' }, { 'hair-short': 180 })
  const remoteOld = baseOld
  const m1 = mergeLayerPayload('user', clone(baseOld), clone(localMig), clone(remoteOld)); detail.case1_baseOld_localMig_remoteOld = summarize(m1)
  assert(m1.coins === 680 && m1.companionOutfits.owned.join(',') === 'hat-paper-boat' && !m1.companionOutfits.layers.hair && m1.companionOutfits.legacyItemRefunds['hair-short'] === 180, '场景1 base/remote 旧档 + local 已迁：合并后 coins 680 不重复退、owned 清旧', summarize(m1))
  const m2 = mergeLayerPayload('user', {}, clone(localMig), clone(remoteOld)); detail.case2_noBase = summarize(m2)
  assert(m2.coins === 680 && m2.companionOutfits.owned.join(',') === 'hat-paper-boat' && m2.companionOutfits.legacyItemRefunds['hair-short'] === 180, '场景2 base 缺失（{}）：coins 仍 680，不重复退', summarize(m2))
  const m3 = mergeLayerPayload('user', clone(baseOld), clone(baseOld), clone(baseOld)); detail.case3_bothOld = summarize(m3)
  assert(m3.coins === 680 && m3.companionOutfits.legacyItemRefunds['hair-short'] === 180 && m3.companionOutfits.owned.join(',') === 'hat-paper-boat' && !m3.companionOutfits.layers.hair, '场景3 两端均旧档：合并一次性退 180（500→680）并清旧', summarize(m3))
  const m4 = mergeLayerPayload('user', clone(baseOld), clone(localMig), clone(localMig)); detail.case4_bothMigrated = summarize(m4)
  assert(m4.coins === 680 && m4.companionOutfits.legacyItemRefunds['hair-short'] === 180 && legacyWardrobeRefundSum(m4.companionOutfits.legacyItemRefunds) === 180, '场景4 两端各自已迁（各 680）：合并后仍 680，不双退', summarize(m4))
  // 远端迟到：多买 ear-hoop 220，且多了 200 正常金币
  const remoteLate = U(700, ['hat-paper-boat', 'hair-short', 'ear-hoop'], { hair: 'hair-short', ear: 'ear-hoop' }, {})
  const m5 = mergeLayerPayload('user', clone(baseOld), clone(localMig), clone(remoteLate)); detail.case5_remoteLate = summarize(m5)
  assert(m5.coins === 1100 && m5.companionOutfits.owned.join(',') === 'hat-paper-boat' && m5.companionOutfits.legacyItemRefunds['hair-short'] === 180 && m5.companionOutfits.legacyItemRefunds['ear-hoop'] === 220 && legacyWardrobeRefundSum(m5.companionOutfits.legacyItemRefunds) === 400 && !m5.companionOutfits.layers.hair && !m5.companionOutfits.layers.ear, '场景5 远端迟到旧档新增 ear-hoop：并集退 180+220=400，coins=500+200+400=1100', summarize(m5))
  const m6 = mergeLayerPayload('user', clone(baseOld), clone(m5), clone(m5)); detail.case6_repeat = summarize(m6)
  assert(m6.coins === 1100 && legacyWardrobeRefundSum(m6.companionOutfits.legacyItemRefunds) === 400 && m6.companionOutfits.owned.join(',') === 'hat-paper-boat', '场景6 对已合并结果再次三方合并：coins 仍 1100、账本仍 400', summarize(m6))
  item.detail = detail
})
// ---------- 3) 浏览器老档迁移 ----------
await ensureServer()
const browser = await launchBrowser()

async function readTemplates(ctx) {
  const pg = await ctx.newPage()
  await pg.goto(`${BASE}/?t=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await pg.waitForFunction(() => Boolean(document.querySelector('.home')), null, { timeout: 30000, polling: 100 })
  await sleep(700)
  const tpl = await pg.evaluate(() => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; return { u: JSON.parse(JSON.stringify(pinia._s.get('user').$state)), g: JSON.parse(JSON.stringify(pinia._s.get('game').$state)) } })
  await pg.close(); return tpl
}
function makeUser(tpl, patch = {}) {
  const base = clone(tpl.u)
  return {
    ...base, userId: 'qa-old-user', nickname: '老档测试', level: 3, exp: 180, coins: 500, studyDays: 3, totalAnswered: 20, totalCorrect: 15, lastStudyDate: todayStr(),
    ownedBadges: [], activeBadge: '', ownedAvatars: [], avatar: '', ownedShopItems: [], activeThemeSkin: '', themeMode: 'system',
    ...patch,
    companionOutfits: { ...baseOutfits, ...(base.companionOutfits || {}), ...(patch.companionOutfits || {}) },
    companionCollection: { ...(base.companionCollection || {}), owned: ['his-001'], fragments: 3, exclusive: {}, ...(patch.companionCollection || {}) }
  }
}
function makeGame(tpl, patch = {}) { return { ...clone(tpl.g), achievements: ['timeline_first', 'timeline_10'], achievementRewardPaid: [], achievementItemRewardPaid: [], ...patch } }
async function openSeeded(ctx, user, game) {
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await page.addInitScript(({ u, g }) => {
    try {
      if (localStorage.getItem('__qa_old_seeded')) return
      localStorage.setItem('ste_data_epoch', '2')
      localStorage.setItem('ste_user_profile', JSON.stringify({ ...u, _dataVersion: 4, _updatedAt: Date.now() - 86400000 }))
      localStorage.setItem('ste_game_data', JSON.stringify({ ...g, _dataVersion: 4, _updatedAt: Date.now() - 86400000 }))
      localStorage.setItem('__qa_old_seeded', '1')
    } catch (e) {}
  }, { u: user, g: game })
  await page.goto(`${BASE}/?t=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.home'))), { timeout: 30000, interval: 100 })
  await sleep(1300)
  return page
}
const readModal = (page) => page.evaluate(() => {
  const modals = [...document.querySelectorAll('.uni-modal')].filter((m) => m.getBoundingClientRect().height > 0)
  const m = modals[0]; if (!m) return null
  const btns = [...m.querySelectorAll('.uni-modal__btn, .uni-modal__btn_primary, .uni-modal__btn_default')].map((b) => b.innerText.trim())
  return { title: m.querySelector('.uni-modal__title')?.textContent.trim() || '', content: m.querySelector('.uni-modal__bd')?.textContent.trim() || '', btns, text: m.innerText.replace(/\s+/g, ' ').trim() }
})
const dismissModal = async (page, label = '知道了') => { await page.evaluate((t) => { const m = [...document.querySelectorAll('.uni-modal')].find((x) => x.getBoundingClientRect().height > 0); if (!m) return; const b = [...m.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === t) || m.querySelector('.uni-modal__btn_primary'); b?.click() }, label); await sleep(500) }
const readPinia = (page) => page.evaluate(() => {
  const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = pinia._s.get('user'); const g = pinia._s.get('game'); const dbg = window.__xingya3d
  return { coins: u.coins, level: u.level, exp: u.exp, studyDays: u.studyDays, totalAnswered: u.totalAnswered, totalCorrect: u.totalCorrect, owned: [...(u.companionOutfits?.owned || [])], layers: { ...(u.companionOutfits?.layers || {}) }, ledger: { ...(u.companionOutfits?.legacyItemRefunds || {}) }, collectionOwned: [...(u.companionCollection?.owned || [])], fragments: u.companionCollection?.fragments, achievements: [...(g.achievements || [])], look: dbg && dbg.look ? { ...dbg.look } : null }
})
const hasLegacy = (arr) => (arr || []).filter((id) => LEGACY_SET.has(id))

for (const vp of [{ width: 430, height: 932, dpr: 2, tag: '430' }, { width: 375, height: 812, dpr: 2, tag: '375' }]) {
  const tag = vp.tag
  log('viewport', tag)
  const tplCtx = await newContext(browser, { width: vp.width, height: vp.height, dpr: vp.dpr })
  const tpl = await readTemplates(tplCtx); await tplCtx.close()

  // ---- 新用户：不弹迁移提示、无账本 ----
  const cNew = await newContext(browser, { width: vp.width, height: vp.height, dpr: vp.dpr })
  const pNew = await cNew.newPage(); await instrumentContexts(pNew); round.attachListeners(pNew, round)
  await pNew.goto(`${BASE}/?t=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await pNew.waitForFunction(() => Boolean(document.querySelector('.home')), null, { timeout: 30000, polling: 100 }); await sleep(1500)
  const newModal = await readModal(pNew); const newState = await readPinia(pNew); const newToast = await pNew.evaluate(() => [...document.querySelectorAll('.uni-toast, .uni-sample-toast')].map((t) => t.innerText.trim()).filter(Boolean)); await shot(pNew, `legacy-${tag}-newuser.png`)
  await cNew.close()
  await round.check(`X215-L-N3-newuser-${tag}`, '新用户首启：不弹“旧件下架”迁移提示、无退款账本、默认无旧件', (assert, item) => {
    item.detail = { modal: newModal, toast: newToast, state: { coins: newState.coins, owned: newState.owned, layers: newState.layers, ledger: newState.ledger } }
    assert(newModal === null, '无 .uni-modal 迁移弹窗', newModal)
    assert(newToast.every((t) => !/旧件下架/.test(t)), '无“旧件下架”toast', newToast)
    assert(Object.keys(newState.ledger).length === 0, 'legacyItemRefunds 为空', newState.ledger)
    assert(hasLegacy(newState.owned).length === 0 && !Object.values(newState.layers).some((v) => LEGACY_SET.has(v)), 'owned/layers 无旧件', { owned: newState.owned, layers: newState.layers })
  })

  // ---- 场景 A：部分拥有 + 部分穿戴 + 仅穿戴未购 + 成就/免费件 ----
  const boughtCoin = ['hair-short', 'hat-beret', 'ear-hoop', 'top-tee', 'face-mark', 'glass-round', 'mouth-smile', 'mask-eye', 'face-glasses', 'bot-skirt']
  const newOwned = ['hat-paper-boat', 'b7-coat-cloud', 'b7-bottom-wide-denim']
  const oldA = {
    coins: 500,
    companionOutfits: {
      owned: [...boughtCoin, ...FREE_IDS, ...ACH_IDS.filter((id) => id !== 'ear-day300'), ...newOwned],
      layers: { hair: 'hair-short', headwear: 'hat-beret', ear: 'ear-hoop', mouth: 'mouth-smile', face: 'face-mark', glasses: 'glass-round', gloves: 'glove-knit', mask: 'face-mask', top: 'b7-coat-cloud', bottom: 'b7-bottom-wide-denim' },
      legacyItemRefunds: {}
    }
  }
  const sumBought = boughtCoin.reduce((s, id) => s + PRICE[id], 0)
  const expectLedgerA = Object.fromEntries([...boughtCoin.map((id) => [id, PRICE[id]]), ...FREE_IDS.map((id) => [id, 0]), ...ACH_IDS.filter((id) => id !== 'ear-day300').map((id) => [id, 0])])
  const ctxA = await newContext(browser, { width: vp.width, height: vp.height, dpr: vp.dpr })
  const pA = await openSeeded(ctxA, makeUser(tpl, oldA), makeGame(tpl))
  const modalA = await readModal(pA); await shot(pA, `legacy-${tag}-a-first.png`)
  const stA1 = await readPinia(pA)
  await dismissModal(pA, '知道了'); await sleep(300)
  const modalGoneA = await readModal(pA)
  // r10 快照：写入 r9 假快照后进入答题页，等待重绘覆写
  await pA.evaluate(() => localStorage.setItem('ste_look_snapshot_v1', JSON.stringify({ type: 'object', data: { sig: 'r9-legacy-wardrobe-delist|happy|fakeoldhash', face: 'data:image/png;base64,FAKE_OLD_R9', bust: '', full: '', quiz: '' } })))
  await pA.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/game/game?mode=daily`, { waitUntil: 'commit', timeout: 30000 })
  const quizOk = await waitFor(pA, async () => pA.evaluate(() => Boolean(document.querySelector('.question-section') || document.querySelector('.option-item') || document.querySelector('.judge-option'))), { timeout: 25000, interval: 120 })
  let snap = null
  for (let i = 0; i < 45; i += 1) { snap = await pA.evaluate(() => { try { const raw = localStorage.getItem('ste_look_snapshot_v1'); if (!raw) return null; const w = JSON.parse(raw); const s = w && w.data ? w.data : w; if (!s || typeof s !== 'object') return null; return { sig: s.sig, faceLen: (s.face || '').length, bustLen: (s.bust || '').length, fullLen: (s.full || '').length, quizLen: (s.quiz || '').length, quizHead: (s.quiz || '').slice(0, 30), hasFake: raw.includes('FAKE_OLD_R9') } } catch (e) { return null } }); if (snap && /^r10-2\.1\.6-initial-look\|/.test(snap.sig || '') && !snap.hasFake && Math.max(snap.quizLen, snap.faceLen, snap.bustLen, snap.fullLen) > 1000) break; await sleep(400) }
  const quizAvatar = await pA.evaluate(() => ({ imgs: [...document.querySelectorAll('.avatar img, img')].map((i) => i.getAttribute('src') || '').filter(Boolean).slice(0, 3).map((s) => s.slice(0, 32)), hasFakeDom: document.documentElement.innerHTML.includes('FAKE_OLD_R9'), look: window.__xingya3d && window.__xingya3d.look ? { ...window.__xingya3d.look } : null }))
  await shot(pA, `legacy-${tag}-a-quiz.png`)
  // 二次启动
  await pA.goto(`${BASE}/?t=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await waitFor(pA, async () => pA.evaluate(() => Boolean(document.querySelector('.home'))), { timeout: 30000, interval: 100 }); await sleep(1400)
  const modalA2 = await readModal(pA); const stA2 = await readPinia(pA); await shot(pA, `legacy-${tag}-a-second.png`)
  await ctxA.close()

  await round.check(`X215-L-N4-firstlaunch-${tag}`, `场景A 老档首启：逐件退款 ${sumBought}、账本=标价之和、owned/旧穿戴层清空、新件与非外观进度保留、弹窗文案`, (assert, item) => {
    item.detail = { expected: { refund: sumBought, ledger: expectLedgerA, coins: 500 + sumBought, owned: [...newOwned].sort() }, modal: modalA, modalGone: modalGoneA, state: { coins: stA1.coins, owned: stA1.owned, layers: stA1.layers, ledger: stA1.ledger, level: stA1.level, exp: stA1.exp, studyDays: stA1.studyDays, totalAnswered: stA1.totalAnswered, totalCorrect: stA1.totalCorrect, collectionOwned: stA1.collectionOwned, fragments: stA1.fragments, achievements: stA1.achievements } }
    assert(modalA && modalA.title === '旧件下架', '首启弹出“旧件下架”提示', modalA)
    assert(modalA && modalA.content === `旧件下架，已返还 ${sumBought} 金币。已移除 20 件旧件并清空对应穿戴。`, `弹窗金额/件数正确（${modalA?.content}）`, modalA)
    assert(modalA && modalA.btns.length === 1 && modalA.btns[0] === '知道了', '仅一个“知道了”按钮（showCancel:false）', modalA?.btns)
    assert(modalGoneA === null, '点“知道了”后弹窗关闭', modalGoneA)
    assert(stA1.coins === 500 + sumBought, `coins 500→${500 + sumBought}（实测 ${stA1.coins}）`, stA1.coins)
    assert(ledgerEq(stA1.ledger, expectLedgerA), '账本逐件=标价之和（45 金币件中已拥有 10 件按原价，免费/成就记 0）', { got: stA1.ledger, expected: expectLedgerA })
    assert(legacyWardrobeRefundSum(stA1.ledger) === sumBought, `账本金额合计 ${sumBought}（实测 ${legacyWardrobeRefundSum(stA1.ledger)}）`, legacyWardrobeRefundSum(stA1.ledger))
    assert(hasLegacy(stA1.owned).length === 0 && stA1.owned.slice().sort().join(',') === [...newOwned].sort().join(','), 'owned 旧件全清、新 3D 件保留', stA1.owned)
    assert(hasLegacy(Object.values(stA1.layers)).length === 0 && !stA1.layers.hair && !stA1.layers.headwear && !stA1.layers.ear && !stA1.layers.mouth && !stA1.layers.face && !stA1.layers.glasses && !stA1.layers.gloves && !stA1.layers.mask, '已穿戴旧层（含仅穿戴未购 glove-knit/face-mask）全部清空', stA1.layers)
    assert(stA1.layers.top === 'b7-coat-cloud' && stA1.layers.bottom === 'b7-bottom-wide-denim', '新 3D 件穿戴层保留（top/bottom）', stA1.layers)
    assert(stA1.level === 3 && stA1.exp === 180 && stA1.studyDays === 3 && stA1.totalAnswered === 20 && stA1.totalCorrect === 15 && stA1.collectionOwned.join(',') === 'his-001' && stA1.fragments === 3 && stA1.achievements.join(',') === 'timeline_first,timeline_10', '等级/经验/学习天数/答题数/收藏/成就等非外观进度保留', { level: stA1.level, exp: stA1.exp, studyDays: stA1.studyDays, totalAnswered: stA1.totalAnswered, totalCorrect: stA1.totalCorrect, collectionOwned: stA1.collectionOwned, fragments: stA1.fragments, achievements: stA1.achievements })
  })

  await round.check(`X215-L-N5-secondlaunch-${tag}`, '场景A 二次启动：不重复弹窗、不重复退款、账本与状态不变', (assert, item) => {
    item.detail = { modal2: modalA2, coins: stA2.coins, ledger: stA2.ledger, owned: stA2.owned, layers: stA2.layers }
    assert(modalA2 === null, '二次启动无迁移弹窗', modalA2)
    assert(stA2.coins === 500 + sumBought, `coins 保持 ${500 + sumBought}（实测 ${stA2.coins}）`, stA2.coins)
    assert(ledgerEq(stA2.ledger, expectLedgerA), '账本不变', stA2.ledger)
    assert(hasLegacy(stA2.owned).length === 0 && stA2.owned.slice().sort().join(',') === [...newOwned].sort().join(','), 'owned 保持仅新件', stA2.owned)
    assert(hasLegacy(Object.values(stA2.layers)).length === 0 && stA2.layers.top === 'b7-coat-cloud', '旧层不再回来、新层保持', stA2.layers)
  })

  await round.check(`X215-L-N6-r10-snapshot-${tag}`, 'r10 头像缓存重绘：旧 r9 假快照被 r10-2.1.6-initial-look 签名覆盖、答题头像不读旧缓存', (assert, item) => {
    item.detail = { quizOk, snap, quizAvatar }
    assert(quizOk, '进入每日答题页', quizOk)
    assert(snap && /^r10-2\.1\.6-initial-look\|/.test(snap.sig || ''), `快照签名升级为 r10-2.1.6-initial-look|…（${snap?.sig}）`, snap)
    assert(snap && snap.hasFake === false && Math.max(snap.quizLen, snap.faceLen, snap.bustLen, snap.fullLen) > 1000, `快照已重绘（quiz 长度 ${snap?.quizLen}，不含 FAKE_OLD_R9）`, snap)
    assert(quizAvatar.hasFakeDom === false && quizAvatar.imgs.every((s) => !/FAKE_OLD/.test(s)), '答题页 DOM/头像不引用旧假快照', quizAvatar)
  })

  // ---- 场景 B：迁移中断重跑（部分已记账，旧件/旧层仍在） ----
  const oldB = { coins: 680, companionOutfits: { owned: ['hair-short', 'ear-hoop', 'hat-beret', 'hat-paper-boat', 'b7-coat-cloud'], layers: { hair: 'hair-short', ear: 'ear-hoop', gloves: 'glove-knit', top: 'b7-coat-cloud' }, legacyItemRefunds: { 'hair-short': 180 } } }
  const ctxB = await newContext(browser, { width: vp.width, height: vp.height, dpr: vp.dpr })
  const pB = await openSeeded(ctxB, makeUser(tpl, oldB), makeGame(tpl))
  const modalB = await readModal(pB); await shot(pB, `legacy-${tag}-b-rerun.png`); const stB1 = await readPinia(pB)
  await dismissModal(pB, '知道了'); await sleep(300)
  await pB.goto(`${BASE}/?t=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await waitFor(pB, async () => pB.evaluate(() => Boolean(document.querySelector('.home'))), { timeout: 30000, interval: 100 }); await sleep(1300)
  const modalB2 = await readModal(pB); const stB2 = await readPinia(pB)
  await ctxB.close()

  await round.check(`X215-L-N7-interrupted-${tag}`, '迁移中断重跑：仅补退未记账旧件（ear-hoop 220 + hat-beret 140 = 360）、账本并集 540、再次启动不再退', (assert, item) => {
    item.detail = { modal: modalB, first: { coins: stB1.coins, ledger: stB1.ledger, owned: stB1.owned, layers: stB1.layers }, modal2: modalB2, second: { coins: stB2.coins, ledger: stB2.ledger, owned: stB2.owned, layers: stB2.layers } }
    assert(modalB && modalB.content === '旧件下架，已返还 360 金币。已移除 4 件旧件并清空对应穿戴。', `弹窗仅返还未记账部分 360 金币（${modalB?.content}）`, modalB)
    assert(stB1.coins === 680 + 360, `coins 680→1040（实测 ${stB1.coins}）`, stB1.coins)
    assert(ledgerEq(stB1.ledger, { 'hair-short': 180, 'ear-hoop': 220, 'hat-beret': 140 }) && legacyWardrobeRefundSum(stB1.ledger) === 540, '账本 hair-short:180 + ear-hoop:220 + hat-beret:140 = 540', stB1.ledger)
    assert(stB1.owned.slice().sort().join(',') === 'b7-coat-cloud,hat-paper-boat' && hasLegacy(Object.values(stB1.layers)).length === 0 && !stB1.layers.hair && !stB1.layers.ear && !stB1.layers.gloves && stB1.layers.top === 'b7-coat-cloud', '旧件/旧层（含仅穿戴未购 glove-knit）清空、新件保留', { owned: stB1.owned, layers: stB1.layers })
    assert(modalB2 === null && stB2.coins === 1040 && ledgerEq(stB2.ledger, stB1.ledger), '再次启动不弹窗、不重复退款（仍 1040）', { modal2: modalB2, coins: stB2.coins, ledger: stB2.ledger })
  })
}
// ---------- 4) 货架 / 商店 / 我的 旧件 0 残留（14 分类 205 件全量扫描） ----------
log('shelf scan')
const cShelf = await newContext(browser, { width: 430, height: 932, dpr: 2 })
const pShelf = await cShelf.newPage(); await instrumentContexts(pShelf); round.attachListeners(pShelf, round)
await pShelf.goto(`${BASE}/?t=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
await pShelf.waitForFunction(() => Boolean(document.querySelector('.companion-page .pw .pw-cat')), null, { timeout: 30000, polling: 100 }); await sleep(600)
const shelfMeta = await pShelf.evaluate(() => document.querySelector('.pw-overview-meta')?.innerText.replace(/\s+/g, ' ').trim() || '')
const seen = {}; const ids = []
for (let i = 0; i < 14; i += 1) {
  const rows = await pShelf.evaluate(() => [...document.querySelectorAll('.pw-cat')].map((e) => ({ key: e.getAttribute('data-category'), name: e.querySelector('.pw-cat-name')?.textContent.trim() })))
  if (!rows.length) break
  const row = rows[i]
  if (!row) break
  await pShelf.evaluate((idx) => { document.querySelectorAll('.pw-cat')[idx]?.click() }, i)
  await pShelf.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll') && document.querySelector('.pw-grid')), null, { timeout: 8000, polling: 80 })
  await sleep(200)
  for (let k = 0; k < 9; k += 1) { const more = await pShelf.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(180) }
  const cards = await pShelf.evaluate(() => [...document.querySelectorAll('.pw-card')].map((c) => ({ id: c.getAttribute('data-item-id'), state: c.getAttribute('data-state') })))
  seen[row.key] = { name: row.name, count: cards.length, ids: cards.map((c) => c.id) }
  cards.forEach((c) => ids.push(c.id))
  await pShelf.evaluate(() => { (document.querySelector('.pw-back-categories') || document.querySelector('.pw-collapse-all'))?.click() })
  await pShelf.waitForFunction(() => Boolean(document.querySelector('.pw-overview') && document.querySelectorAll('.pw-cat').length === 14 && !document.querySelector('.pw-detail-scroll')), null, { timeout: 6000, polling: 80 }).catch(() => {})
  await sleep(250)
}
await shot(pShelf, 'legacy-shelf-overview.png')
const shelfUnique = [...new Set(ids)]
const shelfLegacy = shelfUnique.filter((id) => LEGACY_SET.has(id))
const shelfBySlotOverlap = {}
for (const it of LEGACY) { if (shelfUnique.includes(it.id)) shelfBySlotOverlap[it.id] = true }
// 商店伙伴视图
await pShelf.goto(`${BASE}/?t=${Date.now()}#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
await pShelf.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 20000, polling: 100 }); await sleep(350)
await pShelf.evaluate(() => { document.querySelector('.shop-entry')?.click() })
await pShelf.waitForFunction(() => Boolean(document.querySelector('.shop-layer') && document.querySelector('.shop-partner-entry')), null, { timeout: 8000, polling: 100 }); await sleep(350)
const shopEntryText = await pShelf.evaluate(() => document.querySelector('.shop-partner-entry')?.innerText.replace(/\s+/g, ' ').trim() || '')
await pShelf.evaluate(() => { document.querySelector('.shop-partner-entry')?.click() })
await pShelf.waitForFunction(() => Boolean(document.querySelector('.shop-partner-view .pw')), null, { timeout: 8000, polling: 100 }); await sleep(350)
let shopCats = await pShelf.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length)
if (shopCats === 0) { await pShelf.evaluate(() => { (document.querySelector('.shop-partner-view .pw-back-categories') || document.querySelector('.shop-partner-view .pw-collapse-all'))?.click() }); await waitFor(pShelf, async () => pShelf.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length > 0), { timeout: 5000, interval: 100 }); await sleep(250); shopCats = await pShelf.evaluate(() => document.querySelectorAll('.shop-partner-view .pw-cat').length) }
const shopInfo = await pShelf.evaluate(() => ({ cats: document.querySelectorAll('.shop-partner-view .pw-cat').length, legacyCat: document.querySelectorAll('.shop-partner-view .pw-cat[data-category="legacy"]').length, text: (document.querySelector('.shop-partner-view .pw')?.innerText || '').slice(0, 400), hasLegacyWord: /旧件|旧款/.test(document.querySelector('.shop-partner-view .pw')?.innerText || '') }))
await shot(pShelf, 'legacy-shop-partner.png')
await cShelf.close()

await round.check('X215-L-N8-shelf-shop-residue', '货架/商店 0 残留：14 分类共 205 件上架、命中旧件 54 清单 0 件、商店伙伴视图无 legacy 分类', (assert, item) => {
  item.detail = { shelfMeta, categories: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, v.count])), totalCards: ids.length, uniqueIds: shelfUnique.length, legacyHits: shelfLegacy, shop: { entry: shopEntryText, ...shopInfo } }
  assert(Object.keys(seen).length === 14, `14 个分类全部扫描（实测 ${Object.keys(seen).length}）`, Object.keys(seen))
  assert(!seen.legacy && !Object.keys(seen).some((k) => /legacy|old/i.test(k)), '无 legacy/old 分类', Object.keys(seen))
  assert(ids.length === 205 && shelfUnique.length === 205, `货架在售 205 件（卡片 ${ids.length}，去重 ${shelfUnique.length}）`, { total: ids.length, unique: shelfUnique.length })
  assert(/上架 205 件/.test(shelfMeta), `总览 meta 显示上架 205 件（${shelfMeta}）`, shelfMeta)
  assert(shelfLegacy.length === 0, '货架 205 件与旧件 54 清单交集 0', shelfLegacy)
  assert(/14 个分类 · 205 件在售/.test(shopEntryText), `商店伙伴入口 14 个分类 · 205 件在售（${shopEntryText}）`, shopEntryText)
  assert(shopInfo.cats === 14 && shopInfo.legacyCat === 0 && shopInfo.hasLegacyWord === false, '商店伙伴视图 14 分类、无 legacy 分类、无“旧件/旧款”字样', shopInfo)
})

const saved = saveRound(round, 'legacy')
console.log('counts', JSON.stringify(round.counts))
console.log('failed', round.checks.filter((c) => !c.passed).map((c) => ({ id: c.id, failures: c.failures })))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(round.counts.failedAssertions ? 2 : 0)

