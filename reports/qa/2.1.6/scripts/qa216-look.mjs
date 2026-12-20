/** 2.1.6 定向复验①：初始形象（新档/老档历史5件默认拥有/已购成就保留/r10 快照重绘） */
import { launchBrowser, createRound, newContext, instrumentContexts, seedLegacySave, gotoHash, waitHome, sleep, shot, saveRound, waitFor } from './lib.mjs'

const round = createRound('qa216look')
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
const QUIZ = '#/packageQuiz/game/game?mode=level&subject=history&levelId=1-1&chapter=' + encodeURIComponent('第1课') + '&volume=upper'
const HISTORY5 = ['history-cap', 'history-glasses', 'history-robe', 'history-scrollpack', 'history-scroll']
const baseUser = (extra = {}) => ({
  userId: 'qa_216_look', nickname: '老玩家', coins: 1775, level: 5, exp: 430, studyDays: 3, totalAnswered: 20, totalCorrect: 12, lastStudyDate: todayStr(),
  companionCards: { owned: ['history:upper:1', 'history:upper:2', 'history:upper:3', 'history:upper:4', 'history:upper:5', 'history:upper:6'], dup: {} },
  companionCollection: { owned: ['his-001'], fragments: 0, exclusive: {} },
  companionOutfits: { owned: HISTORY5.slice(), layers: { top: 'history-robe' }, outfitRefunds: {}, legacyItemRefunds: {} },
  ...extra
})
const baseGame = (extra = {}) => ({ achievements: [], achievementRewardPaid: [], levelProgress: { '1-1': { stars: 1, bestScore: 60, completed: true } }, unlockedLevels: ['1-1'], ...extra })

const readPage = (page) => page.evaluate(() => {
  const p = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
  const u = p._s.get('user'); const dbg = window.__xingya3d || {}
  let snap = null
  try {
    const raw = JSON.parse(localStorage.getItem('ste_look_snapshot_v1') || 'null'); const d = raw && raw.data ? raw.data : raw
    if (d && typeof d === 'object') snap = { sig: d.sig, faceLen: (d.face || '').length, bustLen: (d.bust || '').length, fullLen: (d.full || '').length, quizLen: (d.quiz || '').length, hasFake: JSON.stringify(d).includes('FAKE_OLD_R9') }
  } catch (e) { snap = { err: String(e) } }
  const inst = [...(dbg.instances || [])].map((s) => {
    const compass = s.accessories?.root?.getObjectByName('seed-compass')
    const mouths = {}
    s.accessories?.root?.traverse((n) => { if (/^mouth-/.test(n.name)) mouths[n.name] = n.visible })
    return {
      inHero: !!(s.container && s.container.closest && s.container.closest('.companion-hero')),
      look: s.look ? { ...s.look } : null,
      compass: compass ? compass.visible : false,
      mouths,
      wearablesChildren: s.wearables?.root?.children?.length || 0
    }
  })
  const modal = [...document.querySelectorAll('.uni-modal')].find((x) => x.getBoundingClientRect().height > 0)
  const faces = [...document.querySelectorAll('.companion-faces .companion-face-chip')].map((e) => e.textContent.trim())
  return {
    owned: [...(u.companionOutfits?.owned || [])],
    layers: { ...(u.companionOutfits?.layers || {}) },
    nonEmptyLayers: Object.entries(u.companionOutfits?.layers || {}).filter(([, v]) => v),
    cards: (u.companionCards?.owned || []).length,
    snap, inst, faces,
    modal: modal ? modal.innerText.replace(/\s+/g, ' ').trim().slice(0, 120) : null,
    hasFakeDom: document.documentElement.innerHTML.includes('FAKE_OLD_R9'),
    doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
    hash: location.hash
  }
})
const openCompanion = async (page) => {
  await gotoHash(page, '#/packageQuiz/companion/companion')
  await waitFor(page, async () => page.evaluate(() => { const d = window.__xingya3d; return Boolean(document.querySelector('.companion-hero canvas') && d && [...d.instances].some((s) => s && s.container && s.container.closest && s.container.closest('.companion-hero'))) }), { timeout: 30000, interval: 150 })
  await sleep(1700)
}
const openQuiz = async (page) => {
  await gotoHash(page, QUIZ)
  await page.waitForFunction(() => Boolean(document.querySelector('.story-overlay') || document.querySelector('.question-section')), null, { timeout: 20000, polling: 100 }).catch(() => {})
  await page.evaluate(() => { const b = document.querySelector('.story-skip-btn'); if (b) b.click() })
  await waitFor(page, async () => page.evaluate(() => Boolean(document.querySelector('.question-section'))), { timeout: 15000, interval: 120 })
  await sleep(1800)
}

const browser = await launchBrowser()
const stats = {}

// ============ 1/2：四档视口 新档 + 老档历史 5 件默认拥有 ============
for (const vp of [{ width: 430, height: 932, dpr: 2, tag: '430x932-dpr2' }, { width: 430, height: 932, dpr: 3, tag: '430x932-dpr3' }, { width: 375, height: 812, dpr: 2, tag: '375x812-dpr2' }, { width: 375, height: 812, dpr: 3, tag: '375x812-dpr3' }]) {
  stats[vp.tag] = { fresh: {}, legacy: {} }
  // ---- 新档初始形象 ----
  {
    const ctx = await newContext(browser, vp); const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
    await openCompanion(page)
    const c = await readPage(page); await shot(page, `qa216look/01-fresh-companion-${vp.tag}.jpg`, { quality: 78 })
    const hero = c.inst.find((x) => x.inHero) || {}
    stats[vp.tag].fresh.companion = c.hero || { look: hero.look, compass: hero.compass, wearables: hero.wearablesChildren, faces: c.faces }
    await round.check(`QA216-F-01-fresh-companion-${vp.tag}`, '①新档首次进入伙伴页：owned/layers 全空；立绘仅 mood（无 history-robe/徽章/裤鞋）；快照 r10 初始签名；表情仅 平静/开心/惊讶', async (assert, item) => {
      item.detail = { owned: c.owned, nonEmpty: c.nonEmptyLayers, hero, faces: c.faces, snap: c.snap, doc: c.doc }
      assert(c.owned.length === 0, 'owned 为空', c.owned)
      assert(c.nonEmptyLayers.length === 0 && Object.values(c.layers).every((v) => !v), 'layers 19 槽全为空', c.nonEmptyLayers)
      assert(JSON.stringify(Object.keys(hero.look || {})) === JSON.stringify(['mood']) && hero.look.mood === 'happy', '3D scene.look 仅 mood=happy，无任何 item 层（无 history-robe/top/bottom/shoes/badge）', hero.look)
      assert(hero.compass === false && hero.wearablesChildren === 0, '胸前罗盘徽章隐藏（compass=false）且穿戴层 root 子节点 0', { compass: hero.compass, wearables: hero.wearablesChildren })
      assert(JSON.stringify(Object.keys(hero.mouths || {}).sort()) === JSON.stringify(['mouth-calm', 'mouth-happy', 'mouth-surprise']) && hero.mouths['mouth-happy'] === true, '口型仅有 calm/happy/surprise 三套，当前 mood=60 显示 happy', hero.mouths)
      assert(JSON.stringify(c.faces) === JSON.stringify(['平静', '开心', '惊讶']), '表情选择器仅「平静/开心/惊讶」', c.faces)
      assert(c.snap && /^r10-2\.1\.6-initial-look\|happy\|44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a$/.test(c.snap.sig || '') && c.snap.quizLen > 1000 && c.snap.faceLen > 1000 && c.snap.hasFake === false, '空 look 快照签名 r10-2.1.6-initial-look|happy|44136f…（空装哈希），头像已生成', c.snap)
      assert(c.doc.sw === c.doc.inner, '伙伴页无横向溢出', c.doc)
    })
    await openQuiz(page)
    const q = await readPage(page); await shot(page, `qa216look/02-fresh-quiz-${vp.tag}.jpg`, { quality: 78 })
    stats[vp.tag].fresh.quiz = { owned: q.owned, nonEmpty: q.nonEmptyLayers, hero: q.inst.map((x) => x.look), snap: q.snap }
    await round.check(`QA216-F-01b-fresh-quiz-${vp.tag}`, '①新档首次进入答题页：owned/layers 空；头像快照 r10 初始签名重绘；无旧 2D 默认形象', async (assert, item) => {
      item.detail = { owned: q.owned, nonEmpty: q.nonEmptyLayers, inst: q.inst, snap: q.snap, doc: q.doc, hash: q.hash }
      assert(q.hash.startsWith('#/packageQuiz/game/game') && q.inst.length >= 1, '进入答题页且 3D 实例已就绪', { hash: q.hash, inst: q.inst.length })
      assert(q.owned.length === 0 && q.nonEmptyLayers.length === 0, '答题页 owned=[]、layers 全空', { owned: q.owned, nonEmpty: q.nonEmptyLayers })
      assert(q.inst.every((x) => JSON.stringify(Object.keys(x.look || {})) === JSON.stringify(['mood'])), '答题页所有 3D 实例 look 仅 mood，无旧默认外套/徽章/裤鞋', q.inst.map((x) => x.look))
      assert(q.inst.every((x) => x.compass === false), '答题页无胸前罗盘徽章', q.inst.map((x) => x.compass))
      assert(q.snap && /^r10-2\.1\.6-initial-look\|happy\|44136f/.test(q.snap.sig || '') && q.snap.quizLen > 1000 && !q.snap.hasFake, '答题页头像快照 sig=r10-2.1.6-initial-look|happy|44136f… 且 quiz 图已生成', q.snap)
      assert(q.doc.sw === q.doc.inner, '答题页无横向溢出', q.doc)
    })
    await ctx.close()
  }
  // ---- 老档历史 5 件默认拥有（清历史穿戴层、库存保留） ----
  {
    const ctx = await newContext(browser, vp); const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
    await seedLegacySave(page, { user: baseUser(), game: baseGame(), study: {}, settings: {} })
    await openCompanion(page)
    const c = await readPage(page); await shot(page, `qa216look/03-legacy-companion-${vp.tag}.jpg`, { quality: 78 })
    const hero = c.inst.find((x) => x.inHero) || {}
    await page.reload({ waitUntil: 'load' }); await sleep(1600)
    const c2 = await readPage(page)
    stats[vp.tag].legacy.companion = { owned: c.owned, nonEmpty: c.nonEmptyLayers, hero, snap: c.snap, afterReload: { nonEmpty: c2.nonEmptyLayers, owned: c2.owned } }
    await round.check(`QA216-F-02-legacy-history5-${vp.tag}`, '①老档带“历史 5 件默认拥有”+穿 history-robe：迁移后清历史穿戴层（top=""）、库存 5 件保留、立绘无绿外套/徽章、快照 r10、无弹窗；重载持久', async (assert, item) => {
      item.detail = { owned: c.owned, layers: c.layers, nonEmpty: c.nonEmptyLayers, hero, snap: c.snap, reload: { owned: c2.owned, nonEmpty: c2.nonEmptyLayers, layers: c2.layers, modal: c2.modal }, modal: c.modal }
      assert(c.owned.slice().sort().join(',') === HISTORY5.slice().sort().join(','), 'owned 保留历史 5 件（不误删）', c.owned)
      assert(c.layers.top === '' && c.nonEmptyLayers.length === 0, '历史穿戴层 top history-robe 已清空（19 槽全空）', c.nonEmptyLayers)
      assert(JSON.stringify(Object.keys(hero.look || {})) === JSON.stringify(['mood']) && hero.compass === false && hero.wearablesChildren === 0, '3D look 仅 mood（无 history-robe）、compass=false、穿戴层 0 节点', { look: hero.look, compass: hero.compass, wearables: hero.wearablesChildren })
      assert(c.snap && /^r10-2\.1\.6-initial-look\|happy\|44136f/.test(c.snap.sig || '') && c.snap.quizLen > 1000 && !c.snap.hasFake, '旧档头像快照 r10 空装签名重绘（与初始形象一致）', c.snap)
      assert(c.modal === null, '无旧件下架等弹窗', c.modal)
      assert(c2.layers.top === '' && c2.nonEmptyLayers.length === 0 && c2.owned.slice().sort().join(',') === HISTORY5.slice().sort().join(','), '二次加载穿戴层仍空、库存 5 件仍保留（已持久化）', { layers: c2.nonEmptyLayers, owned: c2.owned })
    })
    await openQuiz(page)
    const q = await readPage(page); await shot(page, `qa216look/04-legacy-quiz-${vp.tag}.jpg`, { quality: 78 })
    await round.check(`QA216-F-02b-legacy-quiz-${vp.tag}`, '①老档迁移后答题页：无历史绿外套/徽章，头像快照 r10 空装签名重绘', async (assert, item) => {
      item.detail = { owned: q.owned, nonEmpty: q.nonEmptyLayers, inst: q.inst, snap: q.snap, doc: q.doc }
      assert(q.owned.slice().sort().join(',') === HISTORY5.slice().sort().join(','), '答题页 owned 仍保留历史 5 件', q.owned)
      assert(q.nonEmptyLayers.length === 0, '答题页 layers 仍为空', q.nonEmptyLayers)
      assert(q.inst.every((x) => JSON.stringify(Object.keys(x.look || {})) === JSON.stringify(['mood'])) && q.inst.every((x) => x.compass === false), '答题页 3D 实例无历史层、无罗盘徽章', q.inst.map((x) => ({ look: x.look, compass: x.compass })))
      assert(q.snap && /^r10-2\.1\.6-initial-look\|happy\|44136f/.test(q.snap.sig || '') && q.snap.quizLen > 1000 && !q.snap.hasFake, '答题页快照 r10 空装签名已重绘', q.snap)
      assert(q.doc.sw === q.doc.inner, '答题页无横向溢出', q.doc)
    })
    await ctx.close()
  }
}

// ============ 3：老档带历史 5 件默认 + 已购/成就件混合（清历史层、保留付费与成就件/层） ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 }); const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  const owned = [...HISTORY5, 'b7-coat-cloud', 'b7-bottom-wide-denim', 'ah1-clip-music']
  await seedLegacySave(page, {
    user: baseUser({ companionOutfits: { owned, layers: { top: 'b7-coat-cloud', headwear: 'history-cap', glasses: 'history-glasses', hairClip: 'ah1-clip-music', bottom: 'b7-bottom-wide-denim' }, outfitRefunds: {}, legacyItemRefunds: {} } }),
    game: baseGame({ achievements: ['timeline_first', 'ach-first-answers'] }), study: {}, settings: {}
  })
  await openCompanion(page)
  const c = await readPage(page); await shot(page, 'qa216look/05-mixed-paid-kept.jpg', { quality: 78 })
  const hero = c.inst.find((x) => x.inHero) || {}
  await page.reload({ waitUntil: 'load' }); await sleep(1500)
  const c2 = await readPage(page)
  await round.check('QA216-F-03-mixed-paid-kept', '①老档历史 5 件默认 + 付费件(b7-coat-cloud/b7-bottom-wide-denim) + 成就件(ah1-clip-music)：清历史层 headwear/glasses，保留付费/成就层与全部库存，无徽章', async (assert, item) => {
    item.detail = { owned: c.owned, layers: c.layers, hero, reload: { owned: c2.owned, layers: c2.layers }, modal: c.modal }
    assert(owned.every((id) => c.owned.includes(id)) && c.owned.length === owned.length, 'owned 保留全部 8 件（历史 5 + 付费 2 + 成就 1，不误删付费件）', c.owned)
    assert(c.layers.top === 'b7-coat-cloud' && c.layers.hairClip === 'ah1-clip-music' && c.layers.bottom === 'b7-bottom-wide-denim', '付费 top/bottom 与成就发夹层保留', { top: c.layers.top, hairClip: c.layers.hairClip, bottom: c.layers.bottom })
    assert(c.layers.headwear === '' && c.layers.glasses === '' && c.nonEmptyLayers.length === 3, '历史层 headwear/glasses 已清空（仅剩 3 个非空层）', c.nonEmptyLayers)
    assert(hero.look.top === 'b7-coat-cloud' && hero.look.hairClip === 'ah1-clip-music' && hero.look.bottom === 'b7-bottom-wide-denim' && hero.look.headwear === undefined && hero.look.glasses === undefined, '3D look 与保留层一致：top/hairClip/bottom，无 headwear/glasses', hero.look)
    assert(hero.compass === false, '胸前罗盘徽章隐藏', hero.compass)
    assert(c.modal === null && c2.layers.top === 'b7-coat-cloud' && c2.layers.headwear === '' && owned.every((id) => c2.owned.includes(id)), '无弹窗且二次加载保持（付费/成就层与库存保留、历史层仍清空）', { modal: c.modal, layers: c2.layers, owned: c2.owned })
  })
  await ctx.close()
}

// ============ 4：合法历史成就买家（含 history-badge）不被误清 ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 }); const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  const owned = [...HISTORY5, 'history-badge']
  const layers = { headwear: 'history-cap', glasses: 'history-glasses', top: 'history-robe', back: 'history-scrollpack', tool: 'history-scroll', badge: 'history-badge' }
  await seedLegacySave(page, {
    user: baseUser({ companionOutfits: { owned, layers, outfitRefunds: {}, legacyItemRefunds: {} } }),
    game: baseGame({ achievements: ['subject_history'] }), study: {}, settings: {}
  })
  await openCompanion(page)
  const c = await readPage(page)
  const hero = c.inst.find((x) => x.inHero) || {}
  await round.check('QA216-F-04-legit-history-badge', '①老档历史 5 件 + 成就徽章 history-badge（合规买家）：不参与自动清理，历史层与徽章保留、库存保留', async (assert, item) => {
    item.detail = { owned: c.owned, layers: c.layers, look: hero.look, modal: c.modal }
    assert(owned.every((id) => c.owned.includes(id)) && c.owned.length === 6, 'owned 保留 6 件（历史 5 + 徽章）', c.owned)
    assert(layers.top === c.layers.top && layers.badge === c.layers.badge && layers.headwear === c.layers.headwear && layers.glasses === c.layers.glasses, '历史穿戴层（cap/glasses/robe/badge）均保留，未被误清', c.layers)
    assert(c.modal === null, '无弹窗', c.modal)
  })
  await ctx.close()
}

// ============ 5：r10 头像缓存重绘（旧 r9 假快照，含 think 签名） ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 }); const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await seedLegacySave(page, { user: baseUser(), game: baseGame(), study: {}, settings: {} })
  await page.addInitScript(() => { try { if (sessionStorage.getItem('__qa_fake_r9_done')) return; localStorage.setItem('ste_look_snapshot_v1', JSON.stringify({ type: 'object', data: { sig: 'r9-legacy-wardrobe-delist|think|fakeoldhash', face: 'data:image/png;base64,FAKE_OLD_R9_FACE', bust: 'FAKE_OLD_R9_BUST', full: 'FAKE_OLD_R9_FULL', quiz: 'FAKE_OLD_R9_QUIZ' } })); sessionStorage.setItem('__qa_fake_r9_done', '1') } catch (e) {} })
  await openCompanion(page)
  const c = await readPage(page)
  await openQuiz(page)
  const q = await readPage(page); await shot(page, 'qa216look/06-r10-redraw-quiz.jpg', { quality: 78 })
  await round.check('QA216-F-05-r10-redraw', '①r10 头像缓存重绘：预置 r9 旧假快照（含 think 旧签名）→ 伙伴页/答题页均以 r10-2.1.6-initial-look 签名重绘，不读 FAKE_OLD_R9', async (assert, item) => {
    item.detail = { companion: { snap: c.snap, layers: c.nonEmptyLayers, owned: c.owned }, quiz: { snap: q.snap, hasFakeDom: q.hasFakeDom, layers: q.nonEmptyLayers } }
    assert(c.snap && /^r10-2\.1\.6-initial-look\|happy\|44136f/.test(c.snap.sig || ''), '伙伴页快照签名升级为 r10-2.1.6-initial-look|happy|44136f…', c.snap)
    assert(c.snap.hasFake === false && Math.max(c.snap.faceLen, c.snap.fullLen, c.snap.quizLen) > 1000, `伙伴页快照全部重绘（face ${c.snap.faceLen} / full ${c.snap.fullLen} / quiz ${c.snap.quizLen}），不含 FAKE_OLD_R9`, c.snap)
    assert(q.snap && /^r10-2\.1\.6-initial-look\|happy\|44136f/.test(q.snap.sig || '') && q.snap.hasFake === false && Math.max(q.snap.quizLen, q.snap.faceLen, q.snap.fullLen) > 1000, '答题页快照 r10 重绘且不含 FAKE_OLD_R9', q.snap)
    assert(q.hasFakeDom === false, '答题页 DOM 不引用旧假快照', q.hasFakeDom)
    assert(c.owned.slice().sort().join(',') === HISTORY5.slice().sort().join(',') && c.nonEmptyLayers.length === 0 && q.nonEmptyLayers.length === 0, '老档迁移与 r10 重绘同时生效：owned 保留 5 件、layers 空', { owned: c.owned, layers: c.nonEmptyLayers })
  })
  await ctx.close()
}

round.environment = { commit: 'c19831bf94daa9badae6d61984df418406a5e034', viewports: Object.keys(stats) }
round.finalize()
const saved = saveRound(round, 'qa216look')
console.log('counts', JSON.stringify(round.counts))
console.log('failed', JSON.stringify(round.checks.filter((c) => !c.passed).map((c) => ({ id: c.id, failures: c.failures }))))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(round.counts.failedAssertions ? 2 : 0)
