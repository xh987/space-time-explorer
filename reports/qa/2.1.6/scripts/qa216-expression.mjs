/** 2.1.6 定向复验②：表情选择器（无「思考」，保留 平静/开心/惊讶；旧值 think/thinking/sad/low/down 回退平静） */
import { launchBrowser, createRound, newContext, instrumentContexts, gotoHash, sleep, shot, saveRound, waitFor } from './lib.mjs'

const round = createRound('qa216expr')
const openCompanion = async (page) => {
  await gotoHash(page, '#/packageQuiz/companion/companion')
  await waitFor(page, async () => page.evaluate(() => { const d = window.__xingya3d; return Boolean(document.querySelector('.companion-hero canvas') && d && [...d.instances].some((s) => s && s.container && s.container.closest && s.container.closest('.companion-hero'))) }), { timeout: 30000, interval: 150 })
  await sleep(1500)
}
const heroExpr = (page) => page.evaluate(() => {
  const hero = [...(window.__xingya3d?.instances || [])].find((s) => s.container && s.container.closest && s.container.closest('.companion-hero')) || window.__xingya3d?.instances?.[0]
  const mouths = {}; const mouthNodes = []
  hero.accessories?.root?.traverse((n) => { if (/^mouth-/.test(n.name)) { mouths[n.name] = n.visible; mouthNodes.push(n.name) } })
  const chips = [...document.querySelectorAll('.companion-faces .companion-face-chip')].map((e) => ({ t: e.textContent.trim(), on: e.classList.contains('on') }))
  const facesText = document.querySelector('.companion-faces')?.innerText.replace(/\s+/g, ' ').trim() || ''
  return { expression: hero.expression, look: hero.look ? { ...hero.look } : null, mouths, mouthNodes, chips, facesText }
})
const browser = await launchBrowser()

for (const vp of [{ width: 430, height: 932, dpr: 2, tag: '430x932-dpr2' }, { width: 375, height: 812, dpr: 2, tag: '375x812-dpr2' }]) {
  const ctx = await newContext(browser, vp); const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await openCompanion(page)
  const base = await heroExpr(page)
  await shot(page, `qa216expr/01-picker-${vp.tag}.jpg`, { quality: 78 })
  await round.check(`QA216-F-06-picker-${vp.tag}`, '②表情选择器：仅「平静/开心/惊讶」，无「思考」；点击三态口型/表情正确、再次点击可取消', async (assert, item) => {
    const clicks = []
    for (const label of ['平静', '开心', '惊讶']) {
      await page.evaluate((lb) => { const c = [...document.querySelectorAll('.companion-faces .companion-face-chip')].find((e) => e.textContent.trim() === lb); c?.click() }, label)
      await sleep(650)
      clicks.push({ label, ...(await heroExpr(page)) })
    }
    await shot(page, `qa216expr/02-surprise-${vp.tag}.jpg`, { quality: 78 })
    // 再点「惊讶」取消
    await page.evaluate(() => { const c = [...document.querySelectorAll('.companion-faces .companion-face-chip')].find((e) => e.textContent.trim() === '惊讶'); c?.click() })
    await sleep(650)
    const off = await heroExpr(page)
    item.detail = { base, clicks: clicks.map((c) => ({ label: c.label, expression: c.expression, mouths: c.mouths, chips: c.chips })), off: { expression: off.expression, mouths: off.mouths, chips: off.chips } }
    assert(JSON.stringify(base.chips.map((c) => c.t)) === JSON.stringify(['平静', '开心', '惊讶']), '选择器仅「平静/开心/惊讶」3 项', base.chips)
    assert(!/思考/.test(base.facesText) && !base.mouthNodes.some((n) => /think/.test(n)), '选择器无「思考」文案、口型集合无 mouth-think', { facesText: base.facesText, mouthNodes: base.mouthNodes })
    assert(JSON.stringify(base.mouthNodes.slice().sort()) === JSON.stringify(['mouth-calm', 'mouth-happy', 'mouth-surprise']), '3D 口型仅 mouth-calm/mouth-happy/mouth-surprise', base.mouthNodes)
    const [calm, happy, surprise] = clicks
    assert(calm.chips.filter((c) => c.on).map((c) => c.t).join(',') === '平静' && calm.expression === 'calm' && calm.mouths['mouth-calm'] === true && calm.mouths['mouth-happy'] === false && calm.mouths['mouth-surprise'] === false, '点「平静」→ on=平静、expression=calm、仅 mouth-calm 可见', { chips: calm.chips, expr: calm.expression, mouths: calm.mouths })
    assert(happy.chips.filter((c) => c.on).map((c) => c.t).join(',') === '开心' && happy.expression === 'happy' && happy.mouths['mouth-happy'] === true && happy.mouths['mouth-calm'] === false, '点「开心」→ on=开心、expression=happy、仅 mouth-happy 可见', { chips: happy.chips, expr: happy.expression, mouths: happy.mouths })
    assert(surprise.chips.filter((c) => c.on).map((c) => c.t).join(',') === '惊讶' && surprise.expression === 'surprise' && surprise.mouths['mouth-surprise'] === true && surprise.mouths['mouth-happy'] === false, '点「惊讶」→ on=惊讶、expression=surprise、仅 mouth-surprise 可见', { chips: surprise.chips, expr: surprise.expression, mouths: surprise.mouths })
    assert(off.chips.every((c) => !c.on) && ['happy', '', undefined].includes(off.expression) && off.mouths['mouth-happy'] === true, '再点「惊讶」取消选择，回退 mood 默认 happy 口型', { chips: off.chips, expr: off.expression, mouths: off.mouths })
  })

  await round.check(`QA216-F-07-legacy-values-${vp.tag}`, '②旧档存 think/thinking/sad/low/down → 均回退「平静」(calm/mouth-calm)，不报错；无 mouth-think', async (assert, item) => {
    const res = await page.evaluate(() => {
      const hero = [...(window.__xingya3d?.instances || [])].find((s) => s.container && s.container.closest && s.container.closest('.companion-hero')) || window.__xingya3d?.instances?.[0]
      const out = {}
      for (const v of ['think', 'thinking', 'sad', 'low', 'down']) {
        try {
          hero.setFaceExpression(v)
          const mouths = {}
          hero.accessories?.root?.traverse((n) => { if (/^mouth-/.test(n.name)) mouths[n.name] = n.visible })
          out[v] = { expression: hero.expression, mouths }
        } catch (e) { out[v] = { error: String(e && e.stack ? e.stack : e) } }
      }
      return out
    })
    item.detail = res
    for (const v of ['think', 'thinking', 'sad', 'low', 'down']) {
      const r = res[v]
      assert(!r.error && r.expression === 'calm' && r.mouths['mouth-calm'] === true && r.mouths['mouth-happy'] === false && r.mouths['mouth-surprise'] === false && !('mouth-think' in r.mouths), `旧值 ${v} → 回退平静：expression=calm、仅 mouth-calm 可见、无异常`, r)
    }
    assert(round.pageErrors.length === 0 && round.consoleErrors.length === 0, '旧值调用过程无 pageErrors/consoleErrors', { pe: round.pageErrors.length, ce: round.consoleErrors.length })
  })
  await ctx.close()
}

// ============ 旧心情值 20-39（旧 think 档）→ calm ============
{
  const ctx = await newContext(browser, { width: 430, height: 932, dpr: 2 }); const page = await ctx.newPage(); await instrumentContexts(page); round.attachListeners(page, round)
  await openCompanion(page)
  await page.evaluate(() => { const p = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const u = p._s.get('user'); u.companionMood = { ...(u.companionMood || {}), value: 30 }; u.saveToStorage(); if (u.persistToIDB) u.persistToIDB() })
  await sleep(400)
  await page.reload({ waitUntil: 'load' }); await sleep(1500)
  const m = await heroExpr(page); await shot(page, 'qa216expr/03-mood30-calm.jpg', { quality: 78 })
  const sig = await page.evaluate(() => { try { const w = JSON.parse(localStorage.getItem('ste_look_snapshot_v1') || 'null'); const s = w && w.data ? w.data : w; return s ? s.sig : null } catch (e) { return null } })
  await round.check('QA216-F-08-mood30-fallback', '②旧心情值 30（旧「思考」档）：立绘回退 calm、仅 mouth-calm 可见，快照签名含 |calm|，无报错', async (assert, item) => {
    item.detail = { mood: 30, hero: m, sig }
    assert(m.look && m.look.mood === 'calm', 'look.mood=calm（mood 30 落入 20-39 档回退平静）', m.look)
    assert(m.expression === '' && m.mouths['mouth-calm'] === true && m.mouths['mouth-happy'] === false && m.mouths['mouth-surprise'] === false, '仅 mouth-calm 可见', { expr: m.expression, mouths: m.mouths })
    assert(typeof sig === 'string' && /\|calm\|/.test(sig) && /^r10-2\.1\.6-initial-look\|calm\|/.test(sig), '头像快照签名 r10-2.1.6-initial-look|calm|…', sig)
    assert(JSON.stringify(m.chips.map((c) => c.t)) === JSON.stringify(['平静', '开心', '惊讶']), '选择器仍仅 3 项无思考', m.chips)
  })
  await ctx.close()
}

round.environment = { commit: 'c19831bf94daa9badae6d61984df418406a5e034' }
round.finalize()
const saved = saveRound(round, 'qa216expr')
console.log('counts', JSON.stringify(round.counts))
console.log('failed', JSON.stringify(round.checks.filter((c) => !c.passed).map((c) => ({ id: c.id, failures: c.failures }))))
console.log('WROTE', saved.out)
await Promise.race([browser.close().catch(() => {}), sleep(3000)])
process.exit(round.counts.failedAssertions ? 2 : 0)
