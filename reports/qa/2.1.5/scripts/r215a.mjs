/** beta.14 复验第一轮（A）：H01/H02 首页、C01/C02 伙伴页、W01/W02/W03 衣橱、S01 商店、P01/P02/X03 个人页、X02/X03 样式、A02 成就 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DATA, REPO_ROOT, ensureServer, launchBrowser, createRound, newContext, instrumentContexts, gotoHash, waitFor, shot, saveRound, sleep
} from './lib.mjs'

const round = createRound('r215a')
const log = (...a) => console.error('[r1a]', ...a)
await ensureServer()
const browser = await launchBrowser()
const BASE = `http://127.0.0.1:${process.env.QA_PORT || 8975}`
const PROFILES = [
  { name: '430x932-dpr2', width: 430, height: 932, dpr: 2 },
  { name: '375x812-dpr2', width: 375, height: 812, dpr: 2 }
]
const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
const parseRgb = (s) => { const m = String(s || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 } }
const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
const contrast = (a, b) => { const l1 = lum(parseRgb(a)), l2 = lum(parseRgb(b)); if (!l1 || !l2) return null; const hi = Math.max(l1, l2), lo = Math.min(l1, l2); return +((hi + 0.05) / (lo + 0.05)).toFixed(2) }

async function seed(page, cfg = {}) {
  await page.goto(`${BASE}/?seed=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia), null, { timeout: 30000, polling: 100 })
  await sleep(600)
  const today = todayStr()
  await page.evaluate(({ c, today }) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const game = pinia._s.get('game'); const user = pinia._s.get('user')
    game.achievements = c.achievements || []
    game.achievementRewardPaid = []; game.achievementItemRewardPaid = []; game.achievementRewardVersion = 2
    game.challengeStars = {}; game.completedChapters = []; game.readEvents = []; game.masteredQuestionIds = []; game.questionStats = {}; game.cardReview = {}
    user.nickname = c.nickname || '星芽同学'; user.level = c.level ?? 3; user.exp = c.exp ?? 180; user.coins = c.coins ?? 260
    user.studyDays = c.studyDays ?? 12; user.totalAnswered = c.totalAnswered ?? 128; user.totalCorrect = c.totalCorrect ?? 96
    user.lastStudyDate = c.lastStudyDate === undefined ? null : c.lastStudyDate
    user.ownedBadges = c.ownedBadges || []; user.activeBadge = c.activeBadge || ''; user.ownedAvatars = c.ownedAvatars || []; user.avatar = c.avatar || ''
    user.companionOutfits = c.outfits || { owned: ['history-glasses', 'top-robe'], layers: { glasses: 'history-glasses', top: 'top-robe' } }
    user.companionCollection = { owned: c.collectionOwned || [], fragments: c.fragments ?? 0, exclusive: c.exclusive || {}, weekly: user.companionCollection?.weekly || {} }
    const mood = user.companionMood || {}
    user.companionMood = { ...mood, date: today, value: c.mood ?? 60, feeds: c.feeds ?? 0 }
    const exp = user.companionExpedition || {}
    user.companionExpedition = { ...exp, date: today, freeUsed: 0, paidUsed: 0 }
    user.companionExp = c.companionExp ?? 0; user.companionLevel = c.companionLevel ?? 1
    if (game.saveToStorage) game.saveToStorage()
    if (user.saveToStorage) user.saveToStorage()
  }, { c: cfg, today })
  await sleep(250)
}
async function open(page, hash) { await page.goto(`${BASE}/?t=${Date.now()}${hash}`, { waitUntil: 'commit', timeout: 30000 }) }
async function pauseHero(page) {
  await sleep(700)
  await page.evaluate(() => { const dbg = window.__xingya3d; if (!dbg || !dbg.instances) return 0; let n = 0; for (const s of dbg.instances) { if (s && !s.renderOnDemand && s.frame) { cancelAnimationFrame(s.frame); s.frame = 0; n += 1 } } return n }).catch(() => 0)
}
const rectExpr = `(el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) } }`

// ---------- 静态源码检查（X02 tokens / X04 safe-area）----------
await round.check('X215-R1-X02', 'X02 设计令牌：tokens.scss 新增圆角/边框/阴影变量且目标页引用', async (assert, item) => {
  const tokens = fs.readFileSync(path.join(REPO_ROOT, 'src/styles/tokens.scss'), 'utf-8')
  const vars = ['$r-sm', '$r-card', '$r-lg', '$r-sheet', '$border-token', '$shadow-token']
  const found = Object.fromEntries(vars.map((v) => [v, new RegExp('\\' + v + '\\s*:').test(tokens)]))
  item.detail = { found }
  for (const v of vars) assert(found[v], `tokens.scss 定义 ${v}`)
  const files = ['src/components/PartnerWardrobe.vue', 'src/packageQuiz/collection/collection.vue', 'src/packageQuiz/achievements/achievements.vue', 'src/packageQuiz/game/game.vue', 'src/packageQuiz/collection/CollectibleSmallCard.vue']
  const usage = {}
  for (const f of files) { const s = fs.readFileSync(path.join(REPO_ROOT, f), 'utf-8'); usage[f] = vars.filter((v) => s.includes(v)) }
  item.detail.usage = usage
  assert(Object.values(usage).some((a) => a.length > 0), '至少一个目标文件引用令牌', usage)
})

for (const profile of PROFILES) {
  const ctx = await newContext(browser, { width: profile.width, height: profile.height, dpr: profile.dpr })
  const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  const S = (n) => shot(page, `r215a-${profile.name}-${n}.png`)
  log('profile', profile.name)

  // ===== H01 / H02 首页 =====
  await round.check(`X215-R1-H01-H02-${profile.name}`, '首页：每日任务区上移入首屏、收藏双入口横排、任务字号与对比度、全完成不降透明', async (assert, item) => {
    await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12, lastStudyDate: todayStr() })
    await open(page, '#/')
    await page.waitForFunction(() => Boolean(document.querySelector('.home') && document.querySelector('.four-card') && document.querySelector('.task-group')), null, { timeout: 30000, polling: 100 })
    await sleep(400)
    await S('home')
    const m = await page.evaluate(({ rectExpr }) => {
      const rect = eval(rectExpr)
      const cs = (s, p) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : null }
      const entries = Array.from(document.querySelectorAll('.collect-entry')).map((el) => ({ cls: el.className, rect: rect(el), title: el.querySelector('.collect-entry-title')?.textContent.trim(), desc: el.querySelector('.collect-entry-desc')?.textContent.trim(), bg: getComputedStyle(el).backgroundImage || getComputedStyle(el).backgroundColor }))
      const four = Array.from(document.querySelectorAll('.four-item')).map((el) => ({ cls: el.className, name: el.querySelector('.four-name')?.textContent.trim(), nameFont: cs('.four-name', 'fontSize'), nameLh: cs('.four-name', 'lineHeight'), status: el.querySelector('.four-status')?.textContent.trim(), statusFont: el.querySelector('.four-status')?.fontSize || (el.querySelector('.four-status') ? getComputedStyle(el.querySelector('.four-status')).fontSize : null), statusH: +(el.querySelector('.four-status')?.getBoundingClientRect().height || 0).toFixed(1), opacity: getComputedStyle(el).opacity }))
      return {
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth, sh: document.documentElement.scrollHeight },
        taskTop: +(document.querySelector('.task-group').getBoundingClientRect().top + window.scrollY).toFixed(1),
        taskTopViewport: rect(document.querySelector('.task-group'))?.y,
        taskVisibleFirstScreen: rect(document.querySelector('.task-group'))?.y < window.innerHeight,
        collectRow: rect(document.querySelector('.collect-row')),
        collectTitle: cs('.collect-entry-title', 'fontSize'), collectDesc: cs('.collect-entry-desc', 'fontSize'),
        entries,
        oldCompanionEntry: document.querySelectorAll('.companion-entry').length,
        oldAtlasEntry: document.querySelectorAll('.atlas-entry').length,
        fourCardCls: document.querySelector('.four-card')?.className,
        fourCardBg: cs('.four-card', 'backgroundColor'),
        four,
        fourStatusColor: cs('.four-item:not(.done) .four-status', 'color'), fourStatusDoneColor: cs('.four-item.done .four-status', 'color'),
        fourNameColor: cs('.four-name', 'color'),
        firstScreenBottom: window.innerHeight
      }
    }, { rectExpr })
    // H02：强制 all 类验证“全完成卡不降透明”的样式规则（仅 DOM 探测，不改业务逻辑）
    m.allForced = await page.evaluate(() => {
      const card = document.querySelector('.four-card'); if (!card) return null
      const had = card.classList.contains('all'); card.classList.add('all')
      const ops = Array.from(document.querySelectorAll('.four-item')).map((el) => getComputedStyle(el).opacity)
      const c = getComputedStyle(card)
      const out = { had, ops, bg: c.backgroundColor, paddingTop: c.paddingTop }
      if (!had) card.classList.remove('all')
      return out
    })
    item.detail = m
    // 2.1.5 基线：430 top 452.5（beta14 基线一致）；375 top 412.0（QA-B14-03 修复后闯关状态不再折行，整体上移 15px；beta14 旧基线为 427.0）
    const expectTop = profile.width === 430 ? 452.5 : 412.0
    assert(m.oldCompanionEntry === 0 && m.oldAtlasEntry === 0, '旧 .companion-entry/.atlas-entry 已移除', { c: m.oldCompanionEntry, a: m.oldAtlasEntry })
    assert(m.entries.length === 2, '收藏区双入口共 2 枚', m.entries.length)
    assert(m.entries.every((e) => e.rect && e.rect.w > 100 && Math.abs(e.rect.y - m.entries[0].rect.y) < 1.5), '两枚入口横排（同一行）', m.entries.map((e) => e.rect))
    assert(m.entries.every((e) => e.rect.bottom <= m.firstScreenBottom), '两枚入口均在首屏内', { bottom: m.entries.map((e) => e.rect.bottom), vh: m.firstScreenBottom })
    assert(m.entries[0].title === '学习伙伴' && /装扮/.test(m.entries[0].desc) && m.entries[1].title === '知识图鉴' && /已收录 \d+\/299/.test(m.entries[1].desc), '入口文案：学习伙伴/装扮·出游、知识图鉴/已收录 N/299', m.entries.map((e) => [e.title, e.desc]))
    assert(Math.abs(m.taskTop - expectTop) <= 8, `每日任务区 top≈${expectTop}（实测 ${m.taskTop}）`, m.taskTop)
    assert(m.taskTopViewport < m.firstScreenBottom, '每日任务区位于首屏内', { top: m.taskTopViewport, vh: m.firstScreenBottom })
    assert(m.doc.sw === m.doc.inner, '首页无横向溢出', m.doc)
    assert(m.collectTitle === '16px' && m.collectDesc === '12px', '收藏入口标题 16px / 说明 12px', { t: m.collectTitle, d: m.collectDesc })
    assert(m.four.every((f) => f.nameFont === '11px' || f.nameFont === '12px') && m.four.every((f) => f.nameFont === '12px'), '.four-name 12px', m.four.map((f) => f.nameFont))
    assert(m.four.every((f) => f.statusFont === '11px'), '.four-status 11px', m.four.map((f) => f.statusFont))
    assert(m.four.every((f) => f.statusH >= 14 && f.statusH <= 17), '任务状态单行（高≈15px）', m.four.map((f) => f.statusH))
    const c1 = contrast(m.fourStatusColor, m.fourCardBg)
    const c2 = m.fourStatusDoneColor ? contrast(m.fourStatusDoneColor, m.fourCardBg) : contrast('rgb(107,114,128)', m.fourCardBg)
    item.detail.contrast = { default: c1, done: c2, cardBg: m.fourCardBg, statusColor: m.fourStatusColor, doneColor: m.fourStatusDoneColor }
    assert(c1 >= 4.5, `默认状态对比度 ≥4.5（${c1}）`, { color: m.fourStatusColor, bg: m.fourCardBg, c: c1 })
    assert(c2 >= 4.5, `完成状态对比度 ≥4.5（${c2}）`, { doneColor: m.fourStatusDoneColor, c: c2 })
    // 全完成卡不再整卡降透明（当前可能未全完成：检查样式表/计算值均不为 <1）
    assert(m.four.every((f) => Number(f.opacity) === 1), '任务卡 opacity=1（不整卡降透明）', m.four.map((f) => f.opacity))
    assert(m.allForced && m.allForced.ops.every((o) => o === '1'), '强制 .four-card.all 下任务卡 opacity 仍为 1', m.allForced)
  })

  // ===== C01 / C02 伙伴页 =====
  await round.check(`X215-R1-C01-C02-${profile.name}`, '伙伴页：舞台 300×300、三入口、vital 高、喂食/出游 87px、规则弹层、禁用态可读', async (assert, item) => {
    await seed(page, { coins: 0, mood: 60, feeds: 0, lastStudyDate: null, level: 3, exp: 180 })
    await open(page, '#/packageQuiz/companion/companion')
    await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 })
    await pauseHero(page)
    await sleep(250)
    await S('companion-disabled')
    const m = await page.evaluate(({ rectExpr }) => {
      const rect = eval(rectExpr)
      const cs = (el, p) => el ? getComputedStyle(el)[p] : null
      const hero = document.querySelector('.companion-hero-wrap')
      const heroStatus = document.querySelector('.companion-hero-status'); const heroTag = document.querySelector('.companion-hero-tag')
      const overlap = heroStatus && heroTag ? (() => { const a = heroStatus.getBoundingClientRect(), b = heroTag.getBoundingClientRect(); return !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top) })() : false
      const actions = Array.from(document.querySelectorAll('.companion-action')).map((el) => {
        const t = el.querySelector('.companion-action-title'); const s = el.querySelector('.companion-action-sub'); const link = el.querySelector('.companion-action-link'); const ico = el.querySelector('.companion-action-icon'); const head = el.querySelector('.companion-action-head')
        return { cls: el.className, rect: rect(el), opacity: cs(el, 'opacity'), bg: cs(el, 'backgroundColor'), border: cs(el, 'borderTopColor'), title: t ? { text: t.textContent.trim(), color: cs(t, 'color'), font: cs(t, 'fontSize') } : null, sub: s ? { text: s.textContent.trim(), color: cs(s, 'color'), font: cs(s, 'fontSize') } : null, icon: ico ? { opacity: cs(ico, 'opacity'), filter: cs(ico, 'filter') } : null, link: link ? { text: link.textContent.trim(), visible: link.getBoundingClientRect().width > 0, color: cs(link, 'color') } : null, headOverflow: head ? head.scrollWidth - head.clientWidth : null }
      })
      return {
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
        hero: rect(hero), heroOverlap: overlap,
        heroCanvas: rect(document.querySelector('.companion-hero canvas')),
        quick: rect(document.querySelector('.companion-quick')), quickCount: document.querySelectorAll('.companion-quick-item').length,
        quickTexts: Array.from(document.querySelectorAll('.companion-quick-item')).map((e) => e.textContent.replace(/\s+/g, ' ').trim()),
        vital: rect(document.querySelector('.companion-vital')),
        actions,
        wardrobeDocTop: (() => { const el = document.querySelector('.partner-wardrobe'); return el ? +(el.getBoundingClientRect().top + window.scrollY).toFixed(1) : null })(),
        tips: document.querySelectorAll('.companion-tip').length,
        ruleEntry: Boolean(document.querySelector('.companion-rule-entry')),
        ruleEntryText: document.querySelector('.companion-rule-entry')?.textContent.trim(),
        vh: window.innerHeight
      }
    }, { rectExpr })
    item.detail = m
    assert(m.doc.sw === m.doc.inner, '伙伴页无横向溢出', m.doc)
    assert(Math.abs(m.hero.w - 300) <= 1 && Math.abs(m.hero.h - 300) <= 1, `舞台 300×300（实测 ${m.hero.w}×${m.hero.h}）`, m.hero)
    assert(!m.heroOverlap, '舞台底部标签与状态不重叠', m.heroOverlap)
    assert(m.quickCount === 3, '舞台下三入口（衣橱/收藏/商店）', m.quickCount)
    assert(m.vital && Math.abs(m.vital.h - 93) <= 6, `vital 双行卡高≈93（实测 ${m.vital?.h}）`, m.vital)
    assert(m.actions.length >= 2 && m.actions.every((a) => Math.abs(a.rect.h - 87) <= 3), `喂食/出游按钮高≈87（实测 ${m.actions.map((a) => a.rect.h)}）`, m.actions.map((a) => a.rect))
    assert(m.tips === 0 && m.ruleEntry, '长 tip 移除，规则入口存在', { tips: m.tips, ruleEntry: m.ruleEntry })
    if (profile.width === 430) assert(m.wardrobeDocTop < m.vh, `衣橱入口（.partner-wardrobe）首屏可达（docTop ${m.wardrobeDocTop} < 932）`, m.wardrobeDocTop)
    else assert(m.wardrobeDocTop > m.vh && m.wardrobeDocTop < m.vh * 2, `衣橱入口在 375 第二屏（docTop ${m.wardrobeDocTop}）`, m.wardrobeDocTop)
    // 禁用态
    const d1 = m.actions.find((a) => a.rect.h > 80) || m.actions[0]
    assert(d1.opacity === '1', '禁用态容器 opacity=1', d1.opacity)
    assert(d1.bg === 'rgb(242, 244, 248)' && d1.border === 'rgb(226, 230, 239)', '禁用态背景/边框色符合', { bg: d1.bg, border: d1.border })
    const ct = contrast(d1.title.color, d1.bg); const cs2 = contrast(d1.sub.color, d1.bg)
    item.detail.contrast = { title: ct, sub: cs2, titleColor: d1.title.color, subColor: d1.sub.color }
    assert(ct >= 4.5, `禁用标题对比度 ≥4.5（${ct}）`, d1.title)
    assert(cs2 >= 4.5, `禁用原因对比度 ≥4.5（${cs2}）`, d1.sub)
    assert(d1.headOverflow !== null && d1.headOverflow <= 0, '禁用态标题行不溢出', d1.headOverflow)
    assert(Boolean(d1.link && d1.link.visible && /去答题/.test(d1.link.text)), '禁用态保留“去答题 ›”', d1.link)

    // 规则弹层开关
    await page.evaluate(() => { document.querySelector('.companion-rule-entry')?.click() })
    const rulesOpened = await waitFor(page, async () => (await page.locator('.companion-rules-mask').count()) > 0, { timeout: 3000, interval: 60 })
    const rulesText = await page.evaluate(() => (document.querySelector('.companion-rules-mask')?.textContent || '').replace(/\s+/g, ' ').trim())
    item.detail.rules = { rulesOpened, len: rulesText.length, text: rulesText.slice(0, 200) }
    assert(rulesOpened && /概率|保底|出游/.test(rulesText), '规则弹层可打开并含概率/保底/出游说明', rulesText.slice(0, 120))
    if (rulesOpened) await S('companion-rules')
    await page.evaluate(() => { document.querySelector('.companion-rules-mask [data-action="close-rules"]')?.click() })
    const rulesClosed = await waitFor(page, async () => (await page.locator('.companion-rules-mask').count()) === 0, { timeout: 3000, interval: 60 })
    assert(rulesClosed, '规则弹层可关闭', rulesClosed)
  })

  // ===== W01 / W02 / W03 衣橱 =====
  await round.check(`X215-R1-W01-W02-W03-${profile.name}`, '衣橱试穿：整页滚动、末排不被 dock 遮挡、卡片字号/状态/热区、dock 文案与颜色', async (assert, item) => {
    item.detail = {}
    await seed(page, { coins: 260, mood: 60, feeds: 0, lastStudyDate: todayStr(), level: 3, exp: 180 })
    await open(page, '#/packageQuiz/companion/companion')
    await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 })
    await pauseHero(page)
    await sleep(250)
    await page.locator('.pw').scrollIntoViewIfNeeded(); await sleep(200)
    // 展开第一个分类并加载全部
    await page.evaluate(() => { document.querySelector('.pw-cat')?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll')), null, { timeout: 8000, polling: 50 })
    await sleep(300)
    for (let i = 0; i < 8; i += 1) { const more = await page.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(260) }
    const w01 = await page.evaluate(({ rectExpr }) => {
      const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
      const pw = document.querySelector('.pw')
      const head = document.querySelector('.pw-head')
      const scroll = document.querySelector('.pw-scroll')
      const dock = document.querySelector('.pw-dock')
      const cards = Array.from(document.querySelectorAll('.pw-card'))
      const first = cards[0]
      const name = first?.querySelector('.pw-card-name'); const sub = first?.querySelector('.pw-card-sub'); const action = first?.querySelector('.pw-action'); const price = first?.querySelector('.pw-price'); const art = first?.querySelector('.pw-art')
      const meta = cards.slice(0, 12).map((c) => ({
        id: c.getAttribute('data-item-id'), state: c.getAttribute('data-state'), name: c.querySelector('.pw-card-name')?.textContent.trim(), sub: c.querySelector('.pw-card-sub')?.textContent.trim(), subTitle: c.querySelector('.pw-card-sub')?.getAttribute('title'), subOverflow: (() => { const el = c.querySelector('.pw-card-sub'); return el ? el.scrollWidth - el.clientWidth : null })(),
        priceText: c.querySelector('.pw-price')?.textContent.replace(/\s+/g, ' ').trim(), priceFont: cs(c.querySelector('.pw-price'), 'fontSize'), actionText: c.querySelector('.pw-action')?.textContent.trim(), actionH: +(c.querySelector('.pw-action')?.getBoundingClientRect().height || 0).toFixed(1), actionRect: rect(c.querySelector('.pw-action')), actionFont: cs(c.querySelector('.pw-action'), 'fontSize'), actionRadius: cs(c.querySelector('.pw-action'), 'borderRadius'), bottom: rect(c)?.bottom
      }))
      return {
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
        pw: { ...rect(pw), height: cs(pw, 'height'), overflow: cs(pw, 'overflow') },
        head: { ...rect(head), position: cs(head, 'position'), top: cs(head, 'top') },
        scroll: { ...rect(scroll), overflowY: cs(scroll, 'overflowY'), scrollH: scroll?.scrollHeight, clientH: scroll?.clientHeight },
        dock: { ...rect(dock), position: cs(dock, 'position'), bottom: cs(dock, 'bottom'), paddingBottom: cs(dock, 'paddingBottom'), h: +(dock?.getBoundingClientRect().height || 0).toFixed(1) },
        cardCount: cards.length,
        first: { nameFont: cs(name, 'fontSize'), nameLh: cs(name, 'lineHeight'), nameH: +(name?.getBoundingClientRect().height || 0).toFixed(1), nameClamp: cs(name, '-webkit-line-clamp'), subFont: cs(sub, 'fontSize'), subH: +(sub?.getBoundingClientRect().height || 0).toFixed(1), priceFont: cs(price, 'fontSize'), priceH: +(price?.getBoundingClientRect().height || 0).toFixed(1), actionH: +(action?.getBoundingClientRect().height || 0).toFixed(1), actionFont: cs(action, 'fontSize'), actionRadius: cs(action, 'borderRadius'), artRatio: art ? +(art.getBoundingClientRect().width / art.getBoundingClientRect().height).toFixed(2) : null, artRect: rect(art), cardRect: rect(first) },
        gridAlign: cs(document.querySelector('.pw-grid'), 'alignItems'),
        meta,
        stickyTitle: document.querySelector('.partner-sticky-title')?.textContent.trim(),
        stickySub: document.querySelector('.partner-sticky-sub')?.textContent.trim(),
        hasPriceWord: cards.some((c) => /金币/.test(c.querySelector('.pw-price')?.textContent || '')),
        coinIcon: cards.some((c) => Boolean(c.querySelector('.pw-coin-icon')))
      }
    }, { rectExpr })
    item.detail.w01 = w01
    assert(w01.doc.sw === w01.doc.inner, '衣橱无横向溢出', w01.doc)
    assert(w01.pw.height !== '400px' && w01.scroll.scrollH - w01.scroll.clientH <= 2, '试穿态无内部滚动（整页滚动）', { pwH: w01.pw.height, scroll: w01.scroll })
    assert(w01.head.position === 'sticky', '顶栏 sticky 吸顶', w01.head)
    assert(w01.dock.position === 'sticky' && w01.dock.bottom === '0px', 'dock sticky bottom:0', w01.dock)
    assert(w01.cardCount >= 12, '展开首分类并加载多批卡片', w01.cardCount)
    assert(w01.first.nameFont === '14px' && w01.first.nameLh === '20px' && w01.first.nameH >= 39.5 && w01.first.nameH <= 41, '商品卡名 14px/20px、两行区高 40px', w01.first)
    assert(w01.first.subFont === '11px' && w01.first.subH === 16, '状态行 11px/16px 单行', { f: w01.first.subFont, h: w01.first.subH })
    assert(Math.abs(w01.first.actionH - 38) <= 1, '操作按钮高 38px（报告值）', w01.first.actionH)
    assert(w01.first.actionFont === '12px' && w01.first.actionRadius === '999px', '操作按钮 12px/圆角 999', { f: w01.first.actionFont, r: w01.first.actionRadius })
    assert(w01.first.priceFont === '13px' && w01.coinIcon && !w01.hasPriceWord, '价格 13px + 金币图标且无“金币”文字', { f: w01.first.priceFont, icon: w01.coinIcon, word: w01.hasPriceWord })
    assert(w01.first.artRatio >= 1.18 && w01.first.artRatio <= 1.26, '图区比例≈1:0.82', w01.first.artRatio)
    assert(w01.gridAlign === 'stretch', '.pw-grid align-items:stretch', w01.gridAlign)
    // 44px 热区评估：操作按钮实测 38px，检查是否存在伪元素/外层扩展热区
    const hit = await page.evaluate(() => {
      const btn = document.querySelector('.pw-card .pw-action'); if (!btn) return null
      const r = btn.getBoundingClientRect(); const cx = r.left + r.width / 2; const cy = r.top + r.height / 2
      const after = getComputedStyle(btn, '::after'); const before = getComputedStyle(btn, '::before')
      const above = document.elementFromPoint(cx, r.top - 6); const below = document.elementFromPoint(cx, r.bottom + 6)
      const hitAbove = above && (above === btn || btn.contains(above) || above.closest('.pw-card') === btn.closest('.pw-card'))
      const hitBelow = below && (below === btn || btn.contains(below) || below.closest('.pw-card') === btn.closest('.pw-card'))
      return { rect: { w: +r.width.toFixed(1), h: +r.height.toFixed(1) }, padding: getComputedStyle(btn).padding, pseudoBefore: before.content, pseudoAfter: after.content, hitAtMinus6: Boolean(hitAbove), hitAtPlus6: Boolean(hitBelow), aboveCls: above?.className || null, belowCls: below?.className || null }
    }).catch(() => null)
    item.detail.hit = hit
    // 选一件金币件试穿
    const picked = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.pw-card'))
      const c = cards.find((card) => card.getAttribute('data-state') === 'coins' && card.querySelector('.pw-action'))
      if (!c) return null
      const btn = c.querySelector('.pw-action'); const name = c.querySelector('.pw-card-name')?.textContent.trim(); btn.click()
      return { name, action: btn.textContent.trim(), price: c.querySelector('.pw-price')?.textContent.replace(/\s+/g, ' ').trim() }
    })
    await sleep(450)
    const dock = await page.evaluate(({ rectExpr }) => {
      const rect = eval(rectExpr); const cs = (el, p) => el ? getComputedStyle(el)[p] : null
      const d = document.querySelector('.pw-dock'); const sub = document.querySelector('.pw-dock-sub')
      const btns = Array.from(document.querySelectorAll('.pw-dock-btn')).map((b) => ({ text: b.textContent.trim(), cls: b.className, dataDisabled: b.getAttribute('data-disabled'), rect: rect(b), bg: cs(b, 'backgroundColor'), color: cs(b, 'color'), font: cs(b, 'fontSize') }))
      return { dock: rect(d), title: document.querySelector('.pw-dock-title')?.textContent.trim(), total: document.querySelector('.pw-dock-total')?.textContent.trim(), sub: sub ? { text: sub.textContent.trim(), sw: sub.scrollWidth, cw: sub.clientWidth, overflow: sub.scrollWidth - sub.clientWidth, font: cs(sub, 'fontSize') } : null, btns, stickyTitle: document.querySelector('.partner-sticky-title')?.textContent.trim(), stickySub: document.querySelector('.partner-sticky-sub')?.textContent.trim(), stickyH: rect(document.querySelector('.partner-sticky-head'))?.h }
    }, { rectExpr })
    item.detail.dock = { picked, ...dock }
    assert(Boolean(picked), '成功选中一件金币件试穿', picked)
    assert(/已选\s*1\s*件/.test(dock.title || ''), `dock 主行显示已选 1 件（${dock.title}）`, dock.title)
    assert(/合计\s*\d+/.test(dock.total || ''), `dock 显示合计（${dock.total}）`, dock.total)
    const expectedSub = profile.width === 430 ? 210 : 160
    assert(dock.sub && dock.sub.text.includes('预览不保存，购买后自动穿上') && dock.sub.overflow <= 0, 'dock 副行文案完整且不换行/不截断', dock.sub)
    assert(dock.sub && dock.sub.cw >= expectedSub - 20 && dock.sub.cw <= expectedSub + 30, `dock 副行可用宽≈${expectedSub}（实测 ${dock.sub?.cw}）`, dock.sub)
    const primary = dock.btns.find((b) => /购买并穿戴/.test(b.text))
    assert(Boolean(primary), '主按钮文案“购买并穿戴·X”', dock.btns.map((b) => b.text))
    if (primary) {
      assert(primary.bg === 'rgb(90, 103, 216)' && primary.color === 'rgb(255, 255, 255)', '主按钮品牌紫实心白字', { bg: primary.bg, color: primary.color })
      assert(primary.rect.h === 44, '主按钮高 44px', primary.rect)
    }
    assert(/试穿中 1 件/.test(dock.stickyTitle || '') && /预览不保存/.test(dock.stickySub || ''), '顶栏形象卡只显“试穿中 1 件 / 预览不保存…”', { t: dock.stickyTitle, s: dock.stickySub })
    // 滚到底：末排按钮完整在 dock 上方且距 dock≈24
    await S('wardrobe-tryon')
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(150)
    const bottom = await page.evaluate(async () => {
      const cards = Array.from(document.querySelectorAll('.pw-card')); const last = cards[cards.length - 1]
      const dock = document.querySelector('.pw-dock')
      const lastDocBottom = last.getBoundingClientRect().bottom + window.scrollY
      const dockH = dock ? dock.getBoundingClientRect().height : 0
      const maxY = document.documentElement.scrollHeight - window.innerHeight
      const target = Math.min(maxY, Math.max(0, lastDocBottom - (window.innerHeight - dockH - 24)))
      window.scrollTo(0, target)
      await new Promise((r) => setTimeout(r, 500))
      const lr = last.getBoundingClientRect(); const dr = dock.getBoundingClientRect()
      const acts = Array.from(last.querySelectorAll('.pw-action, .pw-price')).map((el) => { const r = el.getBoundingClientRect(); return { cls: el.className, top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), h: +r.height.toFixed(1) } })
      const maxActBottom = Math.max(...acts.map((a) => a.bottom), -1)
      return { scrollY: +window.scrollY.toFixed(1), target: +target.toFixed(1), maxY: +maxY.toFixed(1), lastDocBottom: +lastDocBottom.toFixed(1), lastCard: { top: +lr.top.toFixed(1), bottom: +lr.bottom.toFixed(1), h: +lr.height.toFixed(1) }, acts, maxActBottom, dock: { top: +dr.top.toFixed(1), bottom: +dr.bottom.toFixed(1), h: +dr.height.toFixed(1) }, dockAtViewportBottom: Math.abs(dr.bottom - window.innerHeight) < 1.5, gap: +(dr.top - Math.max(lr.bottom, maxActBottom)).toFixed(1), actionVisibleAboveDock: maxActBottom <= dr.top + 0.5, cardAboveDock: lr.bottom <= dr.top + 0.5, vh: window.innerHeight }
    })
    item.detail.bottom = bottom
    await S('wardrobe-bottom')
    assert(bottom.dockAtViewportBottom, '滚到底 dock 吸附视口底部', bottom.dock)
    assert(bottom.actionVisibleAboveDock, '末排价格/按钮完整位于 dock 上方', bottom)
    assert(bottom.gap >= 16 && bottom.gap <= 34, `末排与 dock 间距≈24（实测 ${bottom.gap}）`, bottom)
    // 搜索态：按钮变“收起搜索”
    const search = await page.evaluate(async () => {
      const tog = document.querySelector('.pw-search-toggle'); if (!tog) return { ran: false }
      tog.click(); await new Promise((r) => setTimeout(r, 250))
      const txtOpen = tog.textContent.trim(); const hasInput = Boolean(document.querySelector('.pw-search-field input'))
      tog.click(); await new Promise((r) => setTimeout(r, 250))
      const txtClose = tog.textContent.trim(); const hasInputAfter = Boolean(document.querySelector('.pw-search-field input'))
      return { ran: true, txtOpen, txtClose, hasInput, hasInputAfter }
    })
    item.detail.search = search
    if (search.ran) assert(/收起搜索/.test(search.txtOpen) && !search.hasInputAfter, '搜索态按钮为“收起搜索”且收起后输入框移除', search)

    // 不可购件试穿（buyable=0 → “仅预览”+data-disabled）；金币件 coins=0 → 主按钮整单提示金币不足
    await seed(page, { coins: 0, mood: 60, feeds: 0, lastStudyDate: todayStr(), level: 3, exp: 180 })
    await open(page, '#/packageQuiz/companion/companion')
    await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw')), null, { timeout: 30000, polling: 100 })
    await pauseHero(page); await sleep(250)
    await page.locator('.pw').scrollIntoViewIfNeeded(); await sleep(200)
    await page.evaluate(() => { document.querySelector('.pw-cat')?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.pw-detail-scroll') || document.querySelector('.pw-grid')), null, { timeout: 8000, polling: 50 })
    await sleep(300)
    for (let i = 0; i < 8; i += 1) { const more = await page.evaluate(() => { const b = document.querySelector('.pw-more'); if (b) { b.click(); return true } return false }); if (!more) break; await sleep(240) }
    const broke = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.pw-card'))
      const c = cards.find((card) => ['review', 'pending', 'suit', 'achievement', 'legacy'].includes(card.getAttribute('data-state')) && card.querySelector('.pw-action'))
      if (!c) return null
      const t = c.querySelector('.pw-action').textContent.trim(); const st = c.getAttribute('data-state'); c.querySelector('.pw-action').click(); return { name: c.querySelector('.pw-card-name')?.textContent.trim(), action: t, state: st }
    })
    await sleep(450)
    const dockBroke = await page.evaluate(() => {
      const cs = (el, p) => el ? getComputedStyle(el)[p] : null
      return Array.from(document.querySelectorAll('.pw-dock-btn')).map((b) => ({ text: b.textContent.trim(), cls: b.className, dataDisabled: b.getAttribute('data-disabled'), bg: cs(b, 'backgroundColor'), color: cs(b, 'color'), opacity: cs(b, 'opacity'), h: +(b.getBoundingClientRect().height || 0).toFixed(1) }))
    })
    item.detail.broke = { broke, dockBroke }
    assert(Boolean(broke), '选中不可购件（审核/待定/套装/成就）试穿', broke)
    const only = dockBroke.find((b) => /仅预览/.test(b.text))
    assert(Boolean(only && only.dataDisabled === 'true' && only.cls.includes('is-disabled') && only.opacity === '1'), 'buyable=0 时主按钮“仅预览”+data-disabled=true', dockBroke)
    // 清空后选金币件（coins=0）→ 点主按钮 → toast 整单金币不足
    if (only) {
      await page.evaluate(() => { document.querySelector('.pw-dock-btn[data-action="clear-tryon"]')?.click() }); await sleep(350)
      const coinPick = await page.evaluate(() => {
        const c = [...document.querySelectorAll('.pw-card')].find((card) => card.getAttribute('data-state') === 'coins' && card.querySelector('.pw-action'))
        if (!c) return null
        const t = c.querySelector('.pw-action').textContent.trim(); c.querySelector('.pw-action').click(); return { name: c.querySelector('.pw-card-name')?.textContent.trim(), action: t }
      })
      await sleep(400)
      await page.evaluate(() => { document.querySelector('.pw-dock-btn[data-action="buy-all"]')?.click() })
      const tOk = await waitFor(page, async () => page.evaluate(() => { const el = document.querySelector('.uni-sample-toast') || document.querySelector('.uni-toast'); return Boolean(el && el.getBoundingClientRect().width > 0 && /金币不足/.test(el.textContent || '')) }), { timeout: 4000, interval: 50 })
      const toastText = await page.evaluate(() => (document.querySelector('.uni-sample-toast')?.textContent || document.querySelector('.uni-toast')?.textContent || '').trim())
      item.detail.coinBroke = { coinPick, tOk, toastText }
      assert(Boolean(coinPick) && tOk && /金币不足 · 整单还差 \d+/.test(toastText), 'coins=0 选金币件点主按钮 → “金币不足 · 整单还差 X” toast', { coinPick, tOk, toastText })
      await sleep(1600)
    }
    await page.evaluate(() => { if (typeof scrollTo === 'function') window.scrollTo(0, 0) })
  })

  // ===== S01 商店三态 =====
  await round.check(`X215-R1-S01-${profile.name}`, '金币商店：单按钮三态（可买/金币不足/使用中/佩戴）+ 去赚金币回首页', async (assert, item) => {
    item.detail = {}
    await seed(page, { coins: 100, level: 3, exp: 180, studyDays: 12 })
    await open(page, '#/pages/profile/profile')
    await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
    await sleep(300)
    await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
    await sleep(350)
    await S('shop-poor')
    const poor = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('.shop-row')).slice(0, 3).map((row) => {
        const btn = row.querySelector('.shop-btn'); const state = row.querySelector('.shop-btn-state'); const earn = row.querySelector('.shop-row-earn')
        return { name: row.querySelector('.shop-row-name')?.textContent.trim(), h: +row.getBoundingClientRect().height.toFixed(1), btnText: state?.textContent.trim(), cls: btn?.className, bg: btn ? getComputedStyle(btn).backgroundColor : null, border: btn ? getComputedStyle(btn).borderTopColor : null, color: state ? getComputedStyle(state).color : null, hBtn: +(btn?.getBoundingClientRect().height || 0).toFixed(1), earn: earn ? { text: earn.textContent.trim(), color: getComputedStyle(earn).color, font: getComputedStyle(earn).fontSize } : null, oldPrice: Boolean(row.querySelector('.shop-row-price')), oldOwned: Boolean(row.querySelector('.shop-row-owned')) }
      })
      return { rows, doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth } }
    })
    item.detail.poor = poor
    assert(poor.doc.sw === poor.doc.inner, '商店抽屉无横向溢出', poor.doc)
    assert(poor.rows.length === 3, '至少 3 个商店行（徽章）', poor.rows.length)
    const r80 = poor.rows.find((r) => /^80/.test(r.btnText || ''))
    assert(Boolean(r80 && r80.bg === 'rgb(255, 246, 228)' && r80.color === 'rgb(180, 83, 9)' && r80.hBtn === 44 && r80.h === 64 && !r80.earn), '80 金币：金底/字、高 44px、行高 64、无赚币入口', r80)
    const poorRows = poor.rows.filter((r) => /金币不足/.test(r.btnText || ''))
    assert(poorRows.length >= 1, '存在金币不足行', poor.rows.map((r) => r.btnText))
    for (const r of poorRows) {
      assert(/金币不足·差\d+/.test(r.btnText) && r.cls.includes('is-poor') && r.bg === 'rgb(255, 255, 255)' && r.border === 'rgb(216, 220, 229)', `不足行样式（${r.btnText}）`, r)
      const c = contrast(r.color, r.bg)
      assert(c >= 4.5, `不足行文字对比度 ≥4.5（${c}）`, { color: r.color, bg: r.bg })
      assert(Boolean(r.earn && /去赚金币/.test(r.earn.text) && r.earn.font === '12px'), '不足行含“去赚金币 ›”12px', r.earn)
    }
    assert(poor.rows.every((r) => !r.oldPrice && !r.oldOwned), '旧 .shop-row-price/.shop-row-owned 已移除', poor.rows.map((r) => [r.oldPrice, r.oldOwned]))
    // 点击去赚金币 → 回首页
    await page.evaluate(() => { document.querySelector('.shop-row-earn')?.click() })
    await sleep(700)
    const nav = await page.evaluate(() => ({ hash: location.hash, shopOpen: Boolean(document.querySelector('.shop-layer')), homeVisible: Boolean(document.querySelector('.home')) }))
    item.detail.nav = nav
    assert(nav.hash === '#/' && !nav.shopOpen && nav.homeVisible, '点击“去赚金币”关闭商店并回首页', nav)
    // 已拥有 + 使用中
    await seed(page, { coins: 260, ownedBadges: ['badge_castle'], activeBadge: 'badge_castle' })
    await open(page, '#/pages/profile/profile')
    await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
    await sleep(250)
    await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
    await sleep(300)
    const active = await page.evaluate(() => { const row = document.querySelector('.shop-row'); const btn = row?.querySelector('.shop-btn'); const state = row?.querySelector('.shop-btn-state'); return { name: row?.querySelector('.shop-row-name')?.textContent.trim(), text: state?.textContent.trim(), cls: btn?.className, bg: btn ? getComputedStyle(btn).backgroundColor : null, color: state ? getComputedStyle(state).color : null, earn: Boolean(row?.querySelector('.shop-row-earn')) } })
    item.detail.active = active
    assert(active.text === '使用中' && active.cls.includes('is-owned') && active.cls.includes('is-active') && active.bg === 'rgb(236, 253, 245)' && active.color === 'rgb(4, 120, 87)' && !active.earn, '已拥有+当前：使用中浅绿无赚币入口', active)
    // 已拥有未佩戴
    await seed(page, { coins: 260, ownedBadges: ['badge_castle'], activeBadge: '' })
    await open(page, '#/pages/profile/profile')
    await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
    await sleep(250)
    await page.evaluate(() => { document.querySelector('.shop-entry')?.click() })
    await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000, polling: 100 })
    await sleep(300)
    const idle = await page.evaluate(() => { const row = document.querySelector('.shop-row'); const btn = row?.querySelector('.shop-btn'); const state = row?.querySelector('.shop-btn-state'); return { text: state?.textContent.trim(), cls: btn?.className, earn: Boolean(row?.querySelector('.shop-row-earn')) } })
    item.detail.idle = idle
    assert(idle.text === '佩戴' && !idle.earn, '已拥有未佩戴：单动作“佩戴”', idle)
  })

  // ===== P01 / P02 / X03 个人页 =====
  await round.check(`X215-R1-P01-P02-X03-${profile.name}`, '个人页：头部 138/重叠 16/总高 277/首菜单≈289、0 摘录无红 0、进度胶囊、菜单图标 24', async (assert, item) => {
    await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12 })
    await open(page, '#/pages/profile/profile')
    await page.waitForFunction(() => Boolean(document.querySelector('.profile') && document.querySelector('.shop-entry')), null, { timeout: 30000, polling: 100 })
    await sleep(350)
    await S('profile')
    const m = await page.evaluate(({ rectExpr }) => {
      const rect = eval(rectExpr); const cs = (s, p) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : null }
      const u = rect(document.querySelector('.user-card')); const t = rect(document.querySelector('.title-card')); const rc = rect(document.querySelector('.resources-card')); const fm = rect(document.querySelector('.menu-section'))
      const badges = Array.from(document.querySelectorAll('.menu-badge')).map((el) => ({ text: el.textContent.trim(), bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, cls: el.className }))
      const excerptRow = Array.from(document.querySelectorAll('.menu-item')).find((el) => /我的摘录/.test(el.textContent))
      const pill = Array.from(document.querySelectorAll('.resources-card *')).map((el) => ({ cls: el.className, text: el.textContent.trim(), bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color })).filter((x) => /胶囊|pill|progress|exp/i.test(String(x.cls)))
      const icon = document.querySelector('.menu-icon-text')
      return {
        doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth },
        userCard: u, titleCard: t, resources: rc, firstMenu: fm,
        avatar: rect(document.querySelector('.avatar')),
        titleOverlap: u && t ? +(u.bottom - t.y).toFixed(1) : null,
        headerTotal: rc ? +(rc.bottom).toFixed(1) : null,
        badges, redZero: badges.some((b) => b.text === '0' && /rgb\((185, 28, 28|220, 38, 38|239, 68, 68)\)/.test(b.bg)),
        excerptText: excerptRow?.textContent.replace(/\s+/g, ' ').trim() || null,
        excerptBadge: excerptRow?.querySelector('.menu-badge') ? { text: excerptRow.querySelector('.menu-badge').textContent.trim(), cls: excerptRow.querySelector('.menu-badge').className, bg: getComputedStyle(excerptRow.querySelector('.menu-badge')).backgroundColor } : null,
        pills: pill.slice(0, 12),
        icon: icon ? { w: cs('.menu-icon-text', 'width'), h: cs('.menu-icon-text', 'height'), lh: cs('.menu-icon-text', 'lineHeight'), font: cs('.menu-icon-text', 'fontSize') } : null,
        menuTextFont: cs('.menu-text', 'fontSize'),
        resourceTexts: Array.from(document.querySelectorAll('.resources-card *')).map((el) => ({ cls: el.className, text: el.childElementCount === 0 ? el.textContent.trim() : '', bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color })).filter((x) => x.text).slice(0, 20)
      }
    }, { rectExpr })
    item.detail = m
    assert(m.doc.sw === m.doc.inner, '个人页无横向溢出', m.doc)
    assert(Math.abs(m.userCard.h - 138) <= 3, `user-card 高≈138（实测 ${m.userCard.h}）`, m.userCard)
    assert(Math.abs(m.avatar.h - 68) <= 3 && Math.abs(m.avatar.w - 68) <= 3, `头像 68×68（实测 ${m.avatar?.w}×${m.avatar?.h}）`, m.avatar)
    assert(Math.abs(m.titleOverlap - 16) <= 3, `称号卡与头部重叠≈16（实测 ${m.titleOverlap}）`, m.titleOverlap)
    assert(m.headerTotal >= 250 && m.headerTotal <= 285, `头部总高 250–285（实测 ${m.headerTotal}）`, m.headerTotal)
    assert(Math.abs(m.firstMenu.y - 289) <= 15, `首菜单 y≈289（实测 ${m.firstMenu.y}）`, m.firstMenu)
    assert(!m.redZero, '无红色 0 徽章', m.badges)
    // P02：0 摘录不应显示红 0；进度胶囊颜色
    if (m.excerptBadge) assert(!(m.excerptBadge.text === '0' && /rgb\((185, 28, 28|220, 38, 38)\)/.test(m.excerptBadge.bg)), '0 摘录不显示红 0', m.excerptBadge)
    assert(m.icon && m.icon.w === '24px' && m.icon.h === '24px', '菜单图标槽 24×24', m.icon)
    assert(m.menuTextFont === '16px', '菜单文字 16px', m.menuTextFont)
  })

  // ===== A02 成就页 =====
  await round.check(`X215-R1-A02-${profile.name}`, '成就页：圆角 12/18、统一阴影、进度条颜色（高进度金/低进度紫）', async (assert, item) => {
    await seed(page, { coins: 260, level: 3, exp: 180, studyDays: 12 })
    await open(page, '#/packageQuiz/achievements/achievements')
    await page.waitForFunction(() => Boolean(document.querySelector('.weekly-entry') || document.querySelector('.panel') || document.querySelector('.series-card')), null, { timeout: 30000, polling: 100 })
    await sleep(500)
    for (let i = 0; i < 5; i += 1) {
      const closed = await page.evaluate(() => { const btns = Array.from(document.querySelectorAll('button, uni-button, .ach-celebrate-btn, .celebrate-btn, .unlock-btn, [role="button"]')); const b = btns.find((el) => /继续探索|下一个|全部收下|查看成就墙|稍后再看|关闭|逐个查看|一次带过/.test(el.textContent || '')); if (b) { b.click(); return true } return false })
      if (!closed) break; await sleep(250)
    }
    await sleep(300)
    await S('achievements')
    const m = await page.evaluate(() => {
      const cs = (s, p) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : null }
      const fills = Array.from(document.querySelectorAll('.fill')).map((el) => ({ cls: el.className, bg: getComputedStyle(el).backgroundColor, width: el.style.width || getComputedStyle(el).width }))
      return { doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }, weeklyRadius: cs('.weekly-entry', 'borderRadius'), panelRadius: cs('.panel', 'borderRadius'), panelShadow: cs('.panel', 'boxShadow'), seriesRadius: cs('.series-card', 'borderRadius'), tileRadius: cs('.tile', 'borderRadius'), fills, seriesCount: document.querySelectorAll('.series-card').length, panelCount: document.querySelectorAll('.panel').length }
    })
    item.detail = m
    assert(m.doc.sw === m.doc.inner, '成就页无横向溢出', m.doc)
    assert(m.weeklyRadius === '12px' && m.panelRadius === '18px' && m.seriesRadius === '12px', '圆角 周常12/面板18/系列12', { w: m.weeklyRadius, p: m.panelRadius, s: m.seriesRadius })
    assert(m.panelShadow && /rgba\(31, 41, 55, 0\.05\)/.test(m.panelShadow), '面板统一阴影 0 2px 8px rgba(31,41,55,.05)', m.panelShadow)
    assert(m.fills.length > 0, '存在进度条 .fill', m.fills.length)
    // 82%+ 金 / <80% 品牌紫
    const parsed = m.fills.map((f) => ({ ...f, pct: parseFloat(f.width) || 0 }))
    const high = parsed.filter((f) => f.pct >= 80), low = parsed.filter((f) => f.pct > 0 && f.pct < 80)
    item.detail.fillAnalysis = { high: high.slice(0, 5), low: low.slice(0, 5), total: parsed.length }
    assert(high.every((f) => f.bg === 'rgb(242, 169, 59)' || /is-near/.test(f.cls) || /is-done/.test(f.cls)), '≥80% 进度条金色/完成态', high.slice(0, 6).map((f) => [f.pct, f.bg, f.cls]))
  })

  await ctx.close()
}
const saved = saveRound(round, 'r215a')
console.log('counts', JSON.stringify(round.counts), 'failedTests', round.checks.filter((c) => !c.passed).map((c) => c.id))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(0)
