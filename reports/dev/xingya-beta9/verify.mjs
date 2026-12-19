/**
 * beta.9 发色 + 潜水盔隐藏头发浏览器验证（430×932 / 375×812）。
 * 同时对比优化前构建（/tmp/h5-before-beta9，8ad1476）与新构建：
 * - strength=0 像素 diff
 * - 8 个发色截图、潜水盔前后对比、换帽恢复
 * - 货架/拥有/价格/试穿购买、答题页头像换发色失效
 * - 8 头饰 / 20 配饰 / 收藏 3D / 放大预览回归
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const SHOTS = path.join(__dirname, 'shots')
fs.mkdirSync(SHOTS, { recursive: true })
const NEW_PORT = 8891
const OLD_PORT = 8892
const NEW_BASE = `http://127.0.0.1:${NEW_PORT}`
const OLD_BASE = `http://127.0.0.1:${OLD_PORT}`
const OLD_ROOT = '/tmp/h5-before-beta9'
const CHROME = '/opt/google/chrome/chrome'
const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
const HAIR_IDS = ['hc-ink', 'hc-chestnut', 'hc-honey', 'hc-mint', 'hc-silver', 'hc-flame', 'hc-mist', 'hc-violet']
const HAIR_NAMES = { 'hc-ink': '墨黑', 'hc-chestnut': '栗棕', 'hc-honey': '蜜金', 'hc-mint': '薄荷', 'hc-silver': '雪银', 'hc-flame': '焰红', 'hc-mist': '雾蓝', 'hc-violet': '星紫' }
const USB_LIKE = { top: 'history-robe', headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' }
const HEADWEAR = ['hat-paper-boat', 'hat-magnifier', 'hat-hourglass', 'hat-rain-cloud', 'helm-diver', 'hat-rocket', 'hat-lighthouse', 'hat-moon-cradle']
const ACCESSORIES = [
  ['b6-hat-antenna', 'headwear'], ['b6-hat-perfect-orbit', 'headwear'], ['b6-glass-bolt', 'glasses'],
  ['b6-mask-lucky-star', 'mask'], ['b6-badge-perfect-star', 'badge'], ['b6-tool-pencil', 'tool'],
  ['b6-hat-open-book', 'headwear'], ['b6-hat-planet-phone', 'headwear'], ['b6-glass-heart', 'glasses'],
  ['b6-glass-check-visor', 'glasses'], ['b6-mask-check-blush', 'mask'], ['b6-mask-rainbow', 'mask'],
  ['b6-glass-monocle', 'glasses'], ['b6-glass-cat-eye', 'glasses'], ['b6-mask-fox', 'mask'],
  ['b6-mask-moon-blindfold', 'mask'], ['b6-mask-peacock', 'mask'], ['b6-mask-meteor-tear', 'mask'],
  ['b6-iris-galaxy', 'iris'], ['b6-iris-amber-cat', 'iris']
]
const VIEWPORTS = [
  { name: '430x932', width: 430, height: 932, catalog: true },
  { name: '375x812', width: 375, height: 812, catalog: false }
]

function startServer(port, siteRoot) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(port), SITE_ROOT: siteRoot },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => reject(new Error(`serve timeout ${out}`)), 10000)
    child.stdout.on('data', (chunk) => {
      out += chunk.toString()
      if (out.includes('[serve-site]')) {
        clearTimeout(timer)
        resolve(child)
      }
    })
    child.stderr.on('data', (chunk) => { out += chunk.toString() })
  })
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function saveDataUrl(file, dataUrl) {
  const m = /^data:image\/png;base64,(.*)$/.exec(dataUrl || '')
  if (!m) throw new Error(`bad dataURL for ${file}`)
  const buf = Buffer.from(m[1], 'base64')
  fs.writeFileSync(file, buf)
  return { bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') }
}

async function thumbUrls(page) {
  return page.evaluate(() => [...document.querySelectorAll('.xt-img')].map((el) => {
    const div = el.querySelector('div')
    const inner = el.querySelector('img')
    return (div && div.style && div.style.backgroundImage) || (inner && inner.src) || ''
  }))
}

async function waitThumbsLoaded(page, min = 4, timeout = 25000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const urls = await thumbUrls(page)
    if (urls.length >= min && urls.filter((url) => url.includes('data:image')).length >= min) return true
    await sleep(80)
  }
  return false
}

async function seed(page, layers, owned, coins = 500) {
  await page.evaluate(([nextLayers, nextOwned, nextCoins]) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    user.coins = nextCoins
    user.companionOutfits = {
      ...(user.companionOutfits || {}),
      layers: { ...nextLayers },
      owned: Array.from(new Set(nextOwned))
    }
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
  }, [layers, owned, coins])
}

async function waitHeroState(page, expected = {}, timeout = 20000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const ok = await page.evaluate((exp) => {
      const dbg = window.__xingya3d
      if (!dbg || !dbg.instances) return false
      const scene = [...dbg.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
      if (!scene || !scene.look) return false
      for (const [key, value] of Object.entries(exp.look || {})) {
        if ((scene.look[key] || '') !== (value || '')) return false
      }
      for (const [key, value] of Object.entries(exp.debug || {})) {
        if (dbg[key] !== value) return false
      }
      return !(scene.wearables && scene.wearables.loading && scene.wearables.loading.size > 0)
    }, expected)
    if (ok) return true
    await sleep(50)
  }
  return false
}

async function captureHeroFrame(page, file) {
  const res = await page.evaluate(() => {
    const dbg = window.__xingya3d
    const scene = dbg && dbg.instances && [...dbg.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
    if (!scene) return null
    if (scene.avatar) {
      scene.avatar.position.y = 0
      scene.avatar.rotation.z = 0
    }
    if (scene.accessories) scene.accessories.root.rotation.z = 0
    const canvas = scene.renderSnapshotFrame()
    return {
      dataUrl: canvas ? canvas.toDataURL('image/png') : '',
      debug: {
        hairColor: dbg.hairColor,
        hairHidden: dbg.hairHidden,
        hairVisible: dbg.hairVisible,
        sproutVisible: dbg.sproutVisible,
        look: scene.look
      }
    }
  })
  if (!res || !res.dataUrl) throw new Error(`capture failed ${file}`)
  const info = saveDataUrl(file, res.dataUrl)
  return { ...info, file: path.basename(file), debug: res.debug }
}

async function runViewport(browser, viewport) {
  const result = { viewport: viewport.name, checks: {}, frames: {}, failures: [], consoleErrors: [] }
  const fail = (key, detail) => { result.failures.push(`${key}: ${detail}`) }
  const tag = viewport.name

  // ---- 旧构建：strength=0 对照 + 潜水盔优化前 ----
  const oldCtx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  const oldPage = await oldCtx.newPage()
  oldPage.on('pageerror', (err) => result.consoleErrors.push(`old:${String(err)}`))
  await oldPage.goto(`${OLD_BASE}/#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
  await oldPage.waitForFunction(() => Boolean(document.querySelector('.xa-stage.is-ready')), null, { timeout: 40000 })
  await seed(oldPage, USB_LIKE, Object.values(USB_LIKE), 500)
  await waitHeroState(oldPage, { look: USB_LIKE })
  await sleep(400)
  result.frames['strength0Before'] = await captureHeroFrame(oldPage, path.join(SHOTS, `${tag}-strength0-before.png`))
  const diverOld = { top: 'history-robe', headwear: 'helm-diver' }
  await seed(oldPage, diverOld, Object.values(diverOld), 500)
  await waitHeroState(oldPage, { look: diverOld })
  await sleep(500)
  result.frames['diverBefore'] = await captureHeroFrame(oldPage, path.join(SHOTS, `${tag}-diver-before.png`))
  await oldCtx.close()

  // ---- 新构建 ----
  const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err)))
  try {
    await page.goto(`${NEW_BASE}/#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.xa-stage.is-ready')), null, { timeout: 40000 })
    const coldThumbs = await waitThumbsLoaded(page, 4, 25000)
    result.checks.coldThumbs = coldThumbs
    if (!coldThumbs) fail('coldThumbs', '冷启缩略图未全部出图')

    // strength=0 对照
    await seed(page, USB_LIKE, Object.values(USB_LIKE), 500)
    await waitHeroState(page, { look: USB_LIKE })
    await waitThumbsLoaded(page, 4, 25000)
    await sleep(400)
    result.frames['strength0After'] = await captureHeroFrame(page, path.join(SHOTS, `${tag}-strength0-after.png`))

    // ---- 货架发色 UI：显示 / 拥有 / 价格 / 选中即时生效 / 试穿购买 ----
    const ownedBase = [...Object.values(USB_LIKE), 'hc-ink', 'hc-honey', 'hc-mint', 'hc-silver']
    await seed(page, { top: 'history-robe', hairColor: 'hc-ink' }, ownedBase, 500)
    await waitHeroState(page, { look: { top: 'history-robe', hairColor: 'hc-ink' }, debug: { hairColor: 'hc-ink', hairHidden: false } })
    await sleep(200)
    const hairRowInfo = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.partner-slot')]
      const row = rows.find((el) => (el.querySelector('.partner-slot-name')?.textContent || '').trim() === '发色')
      if (!row) return { found: false }
      const chips = [...row.querySelectorAll('.partner-chip')].map((chip) => ({
        name: (chip.querySelector('.partner-chip-name')?.textContent || '').trim(),
        state: (chip.querySelector('.partner-chip-state')?.textContent || '').trim(),
        active: chip.classList.contains('active'),
        owned: chip.classList.contains('owned'),
        swatch: chip.querySelector('.partner-swatch')?.getAttribute('style') || ''
      }))
      return { found: true, chips }
    })
    result.checks.hairShelf = hairRowInfo
    if (!hairRowInfo.found || hairRowInfo.chips.length !== 8) fail('hairShelf', `发色行缺失或数量不是 8：${JSON.stringify(hairRowInfo).slice(0, 120)}`)
    const chipOf = (name) => hairRowInfo.chips.find((c) => c.name === name)
    if (!chipOf('墨黑') || !chipOf('墨黑').active || chipOf('墨黑').state !== '使用中') fail('hairShelf', '墨黑未显示使用中/选中')
    if (!chipOf('蜜金') || !chipOf('蜜金').owned || chipOf('蜜金').state !== '已拥有') fail('hairShelf', '蜜金未显示已拥有')
    if (!chipOf('焰红') || chipOf('焰红').state !== '120 金币') fail('hairShelf', '焰红未显示价格 120 金币')

    // 点击已拥有的「蜜金」→ 即时换色
    const tHairClick = Date.now()
    const honeyChip = page.locator('.partner-chip', { hasText: '蜜金' }).first()
    await honeyChip.scrollIntoViewIfNeeded()
    await honeyChip.click()
    const honeyOk = await waitHeroState(page, { look: { hairColor: 'hc-honey' }, debug: { hairColor: 'hc-honey', hairHidden: false } }, 5000)
    const hairSelectMs = Date.now() - tHairClick
    result.checks.hairSelect = { ok: honeyOk, ms: hairSelectMs }
    if (!honeyOk) fail('hairSelect', '点击蜜金后主舞台未即时换色')
    result.frames['hairHoneyFromClick'] = await captureHeroFrame(page, path.join(SHOTS, `${tag}-hair-from-click-honey.png`))

    // 点击未拥有的「焰红」→ 试穿 + 全部购买
    const flameChip = page.locator('.partner-chip', { hasText: '焰红' }).first()
    await flameChip.scrollIntoViewIfNeeded()
    await flameChip.click()
    await page.waitForFunction(() => {
      const bar = document.querySelector('.partner-trybar-title')
      return Boolean(bar && bar.textContent.includes('焰红') === false && bar.textContent.includes('试穿 1 件'))
    }, null, { timeout: 5000 }).catch(() => {})
    const tryingInfo = await page.evaluate(() => {
      const chip = [...document.querySelectorAll('.partner-chip')].find((el) => (el.querySelector('.partner-chip-name')?.textContent || '').trim() === '焰红')
      return {
        trying: chip ? chip.classList.contains('trying') : false,
        tag: chip ? (chip.querySelector('.partner-chip-tag')?.textContent || '').trim() : '',
        tryTitle: (document.querySelector('.partner-trybar-title')?.textContent || '').trim()
      }
    })
    result.checks.hairTryOn = tryingInfo
    if (!tryingInfo.trying || tryingInfo.tag !== '试穿' || !tryingInfo.tryTitle.includes('合计 120 金币')) {
      fail('hairTryOn', `未进入试穿/试穿合计异常：${JSON.stringify(tryingInfo)}`)
    }
    const buyBtn = page.locator('.partner-trybar-btn').first()
    await buyBtn.scrollIntoViewIfNeeded()
    await buyBtn.click()
    const buyOk = await waitHeroState(page, { look: { hairColor: 'hc-flame' }, debug: { hairColor: 'hc-flame' } }, 5000)
    const buyInfo = await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      return {
        coins: user.coins,
        owned: (user.companionOutfits.owned || []).includes('hc-flame'),
        hairColor: user.companionOutfits.layers.hairColor,
        trybarGone: !document.querySelector('.partner-trybar')
      }
    })
    result.checks.hairBuy = { ok: buyOk, ...buyInfo }
    if (!buyOk || buyInfo.coins !== 380 || !buyInfo.owned || buyInfo.hairColor !== 'hc-flame' || !buyInfo.trybarGone) {
      fail('hairBuy', `购买发色异常：${JSON.stringify(buyInfo)}`)
    }

    // ---- 8 发色截图（无帽基础形象，role5 头发完整可见）----
    const hairFrames = {}
    const allHairOwned = [...new Set([...ownedBase, ...HAIR_IDS])]
    for (const id of HAIR_IDS) {
      const t0 = Date.now()
      await seed(page, { hairColor: id }, allHairOwned, 500)
      const ok = await waitHeroState(page, { look: { hairColor: id }, debug: { hairColor: id, hairHidden: false } }, 5000)
      const ms = Date.now() - t0
      await sleep(120)
      const frame = await captureHeroFrame(page, path.join(SHOTS, `${tag}-hair-${id}.png`))
      hairFrames[id] = { ok, ms, ...frame }
      if (!ok) fail('hairColors', `${id} 未生效`)
    }
    result.frames.hairColors = hairFrames

    // ---- 潜水盔隐藏头发 + 换普通帽恢复 ----
    const diverFlame = { top: 'history-robe', headwear: 'helm-diver', hairColor: 'hc-flame' }
    await seed(page, diverFlame, allHairOwned, 500)
    const diverOk = await waitHeroState(page, { look: diverFlame, debug: { hairVisible: false, hairHidden: true, hairColor: 'hc-flame' } }, 6000)
    await sleep(300)
    result.frames.diverAfter = await captureHeroFrame(page, path.join(SHOTS, `${tag}-diver-after.png`))
    const diverMint = { top: 'history-robe', headwear: 'helm-diver', hairColor: 'hc-mint' }
    await seed(page, diverMint, allHairOwned, 500)
    await waitHeroState(page, { look: diverMint, debug: { hairVisible: false, hairHidden: true, hairColor: 'hc-mint' } }, 6000)
    await sleep(250)
    result.frames.diverAfterMint = await captureHeroFrame(page, path.join(SHOTS, `${tag}-diver-after-mint.png`))
    const diverHat = { top: 'history-robe', headwear: 'hat-paper-boat', hairColor: 'hc-flame' }
    await seed(page, diverHat, allHairOwned, 500)
    const restoredOk = await waitHeroState(page, { look: diverHat, debug: { hairVisible: true, hairHidden: false, hairColor: 'hc-flame', sproutVisible: false } }, 6000)
    await sleep(300)
    result.frames.diverHatRestored = await captureHeroFrame(page, path.join(SHOTS, `${tag}-diver-hat-restored.png`))
    result.checks.diver = { diverOk, restoredOk }
    if (!diverOk) fail('diver', '潜水盔未进入 hairHidden=true / hairVisible=false')
    if (!restoredOk) fail('diver', '换普通帽后头发/发色未恢复')

    // ---- 回归：8 头饰 / 20 配饰 / 放大预览复用同一场景 ----
    const beforePreview = await page.evaluate(() => ({
      created: window.__xingya3d.created,
      active: window.__xingya3d.active,
      canvases: document.querySelectorAll('canvas').length
    }))
    await page.evaluate(() => {
      const btn = document.querySelector('.partner-sticky-btn') || document.querySelector('.partner-sticky-main')
      if (btn) btn.click()
    })
    await page.waitForFunction(() => Boolean(document.querySelector('.partner-preview-panel .xa-stage.is-ready')), null, { timeout: 5000 })
    await sleep(300)
    const preview = await page.evaluate(() => ({
      created: window.__xingya3d.created,
      active: window.__xingya3d.active,
      canvases: document.querySelectorAll('canvas').length,
      stageCanvasesInPreview: document.querySelectorAll('.partner-preview-panel .xa-stage canvas').length
    }))
    result.checks.preview = { sameScene: preview.created === beforePreview.created && preview.active === beforePreview.active, ...preview }
    if (preview.created !== beforePreview.created || preview.stageCanvasesInPreview !== 1) fail('preview', '预览未复用同一场景')
    await page.evaluate(() => { const btn = document.querySelector('.partner-preview-close'); if (btn) btn.click() })
    await sleep(300)

    if (viewport.catalog) {
      const heroScene = await page.evaluate(() => {
        const scene = [...window.__xingya3d.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
        if (!scene) return false
        window.__assertScene = scene
        return true
      })
      if (!heroScene) fail('catalog', '未找到主舞台场景')
      if (heroScene) {
        const headwearResults = []
        for (const id of HEADWEAR) {
          const res = await page.evaluate(async (hatId) => {
            const scene = window.__assertScene
            scene.setLook({ headwear: hatId, hairColor: 'hc-violet' })
            const start = performance.now()
            while (scene.wearables.loading.size > 0 && performance.now() - start < 8000) await new Promise((r) => setTimeout(r, 30))
            await new Promise((r) => setTimeout(r, 30))
            const child = scene.wearables.root.children.find((node) => (node.userData && node.userData.itemId) === hatId)
            let meshes = 0
            if (child) child.traverse((node) => { if (node.isMesh) meshes += 1 })
            const sprout = scene.accessories && scene.accessories.root.getObjectByName('sprout')
            const uniforms = (() => {
              let found = null
              scene.avatar.traverse((obj) => { if (!found && obj.isMesh && obj.material?.userData?.xingyaHairUniforms) found = obj.material.userData.xingyaHairUniforms })
              return found ? { strength: found.uHairStrength.value, hide: found.uHairHide.value, color: found.uHairColor.value.getHexString() } : null
            })()
            return {
              id: hatId,
              loaded: Boolean(child) && meshes > 0,
              sproutHidden: Boolean(sprout) && sprout.visible === false,
              hairVisible: window.__xingya3d.hairVisible,
              hairHidden: window.__xingya3d.hairHidden,
              expectedHair: hatId !== 'helm-diver',
              hairColor: scene.look && scene.look.hairColor,
              uniforms
            }
          }, id)
          const ok = res.loaded && res.sproutHidden && res.hairVisible === res.expectedHair && res.hairHidden === !res.expectedHair && res.hairColor === 'hc-violet' && res.uniforms && res.uniforms.strength === 1 && res.uniforms.hide === (res.expectedHair ? 0 : 1)
          res.ok = ok
          headwearResults.push(res)
          if (!ok) fail('headwear', JSON.stringify(res))
        }
        result.checks.headwear = headwearResults
        const accessoryResults = []
        for (const [id, slot] of ACCESSORIES) {
          const res = await page.evaluate(async ([itemId, itemSlot]) => {
            const scene = window.__assertScene
            scene.setLook({ [itemSlot]: itemId, hairColor: 'hc-honey' })
            const start = performance.now()
            while (scene.wearables.loading.size > 0 && performance.now() - start < 8000) await new Promise((r) => setTimeout(r, 30))
            await new Promise((r) => setTimeout(r, 30))
            const child = scene.wearables.root.children.find((node) => (node.userData && node.userData.itemId) === itemId)
            let meshes = 0
            if (child) child.traverse((node) => { if (node.isMesh) meshes += 1 })
            return { id: itemId, slot: itemSlot, loaded: Boolean(child) && meshes > 0, hairColor: scene.look && scene.look.hairColor }
          }, [id, slot])
          const ok = res.loaded && res.hairColor === 'hc-honey'
          res.ok = ok
          accessoryResults.push(res)
          if (!ok) fail('accessory', JSON.stringify(res))
        }
        result.checks.accessories = accessoryResults
        await page.evaluate(() => {
          const scene = window.__assertScene
          scene.setLook({ top: 'history-robe', headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy', hairColor: 'hc-ink' })
        })
      }
    }

    // ---- 答题页头像换发色失效重绘 ----
    await seed(page, { top: 'history-robe', hairColor: 'hc-ink' }, ownedBase, 500)
    await waitHeroState(page, { look: { top: 'history-robe', hairColor: 'hc-ink' } })
    await page.evaluate(() => {
      const gp = document.querySelector('#app').__vue_app__.config.globalProperties
      gp.$router.push('/packageQuiz/game/game?mode=random&subject=history')
    })
    const readMascotSrc = () => page.evaluate(() => {
      const el = document.querySelector('.companion-mascot .xt-img')
      if (!el) return ''
      const div = el.querySelector('div')
      const inner = el.querySelector('img')
      return ((div && div.style && div.style.backgroundImage) || '') + '|' + ((inner && inner.src) || '')
    })
    await page.waitForFunction(() => {
      const el = document.querySelector('.companion-mascot .xt-img')
      if (!el) return false
      const div = el.querySelector('div')
      const inner = el.querySelector('img')
      const bg = (div && div.style && div.style.backgroundImage) || ''
      const src = (inner && inner.src) || ''
      return bg.includes('data:image') || src.startsWith('data:image')
    }, null, { timeout: 20000 })
    const mascotA = await readMascotSrc()
    await page.screenshot({ path: path.join(SHOTS, `${tag}-quiz-hair-ink.png`) })
    const tQuiz = Date.now()
    await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      user.companionOutfits.layers = { ...(user.companionOutfits.layers || {}), hairColor: 'hc-honey' }
      user.companionOutfits.owned = Array.from(new Set([...(user.companionOutfits.owned || []), 'hc-honey']))
      if (typeof user.saveToStorage === 'function') user.saveToStorage()
    })
    let mascotB = mascotA
    let changed = false
    while (Date.now() - tQuiz < 20000) {
      mascotB = await readMascotSrc()
      if (mascotB && mascotB !== mascotA && !mascotB.startsWith('|')) { changed = true; break }
      await sleep(100)
    }
    const quizHairMs = Date.now() - tQuiz
    await page.screenshot({ path: path.join(SHOTS, `${tag}-quiz-hair-honey.png`) })
    result.checks.quizHair = { changed, ms: quizHairMs, lenA: mascotA.length, lenB: mascotB.length }
    if (!changed) fail('quizHair', '答题页头像换发色后未失效重绘')

    // ---- 收藏 3D 回归 ----
    await page.evaluate(() => {
      const gp = document.querySelector('#app').__vue_app__.config.globalProperties
      gp.$router.push('/packageQuiz/collection/collection')
    })
    await page.waitForFunction(() => document.querySelectorAll('.collection-object-image').length >= 4, null, { timeout: 15000 }).catch(() => {})
    await sleep(500)
    const collection = await page.evaluate(() => {
      const all = [...document.querySelectorAll('.collection-object-image img, .collection-object-image')].map((el) => el.src || el.getAttribute('src') || '')
      const imgs = [...document.querySelectorAll('.collection-object-image img')]
      return {
        showcaseCards: document.querySelectorAll('.collection-showcase .collection-object-image, .collection-showcase .collectible-card').length,
        v11Count: imgs.filter((img) => (img.src || '').includes('collection-3d/v1.1/assets')).length,
        broken: imgs.filter((img) => img.complete && img.naturalWidth === 0).length,
        has2dCompare: document.body.innerText.includes('2D 对照')
      }
    })
    result.checks.collection = collection
    if (collection.showcaseCards < 4 || collection.v11Count < 4 || collection.broken > 0 || collection.has2dCompare) fail('collection', JSON.stringify(collection))
    await page.screenshot({ path: path.join(SHOTS, `${tag}-collection.png`) })
  } catch (error) {
    fail('script', String(error && error.stack ? error.stack.split('\n')[0] : error))
  } finally {
    await ctx.close().catch(() => {})
  }
  return result
}

let newServer = null
let oldServer = null
let browser = null
try {
  newServer = await startServer(NEW_PORT, path.join(ROOT, 'dist/build/h5'))
  oldServer = await startServer(OLD_PORT, OLD_ROOT)
  browser = await chromium.launch({ executablePath: CHROME, args: LAUNCH_ARGS })
  const out = { at: new Date().toISOString(), results: [] }
  for (const viewport of VIEWPORTS) {
    process.stdout.write(`[beta9] ${viewport.name} ... `)
    const res = await runViewport(browser, viewport)
    out.results.push(res)
    fs.writeFileSync(path.join(__dirname, 'verify-results.json'), JSON.stringify(out, null, 2))
    process.stdout.write(res.failures.length ? `FAIL ${res.failures.length}\n` : 'PASS\n')
    res.failures.forEach((f) => console.log('  -', f))
  }
} finally {
  if (browser) await browser.close().catch(() => {})
  if (newServer) newServer.kill('SIGTERM')
  if (oldServer) oldServer.kill('SIGTERM')
}
