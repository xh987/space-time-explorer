/**
 * beta.10 藏品改服装饰品 B2（12 件）+ 两个收藏页修复 浏览器验收。
 * 430×932 / 375×812：
 * - 伙伴页货架（独立发夹行 / 9 件头部头像 / 锁定态）
 * - 12 件逐件试穿 UI 点击 + 主舞台取帧截图（wearables-b2-shots/${tag}-tryon-${id}.png）
 * - 商店 12 件逐行截图 + 价格/成就待定锁定断言（${tag}-shop-${id}.png）
 * - 答题页头像（新头部件快照 / 换件失效）
 * - 收藏联动（伙伴页旅途收藏入口 + 收集册页面）
 * - 全量组合回归：8 头饰 / 20 配饰 / 8 裤鞋 / 8 发色 / 潜水盔 / 12 B2 / 关键互斥组合
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const SHOTS = path.join(__dirname, 'wearables-b2-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const PORT = 8904
const BASE = `http://127.0.0.1:${PORT}`
const SITE = path.join(ROOT, 'dist/build/h5')
const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']

const B2 = [
  ['cw2-hat-nest', '栖枝鸟巢帽', 'headwear', 220, '头饰'],
  ['cw2-hat-fox', '趴趴狐头顶帽', 'headwear', 260, '头饰'],
  ['cw2-clip-satellite', '东方红卫星发夹', 'hairClip', 200, '发夹'],
  ['cw2-clip-constitution', '宪法书签流苏发夹', 'hairClip', 180, '发夹'],
  ['cw2-clip-molecule', '分子彩球发夹', 'hairClip', 160, '发夹'],
  ['cw2-clip-coin', '半两方孔发扣', 'hairClip', 180, '发夹'],
  ['cw2-ear-leaf', '叶脉垂坠耳饰', 'ear', 140, '耳饰'],
  ['cw2-ear-crystal', '明矾晶簇耳坠', 'ear', 160, '耳饰'],
  ['cw2-mask-butterfly', '蝶翼侧颊面具', 'mask', 180, '面具'],
  ['cw2-back-yarn', '毛线团小背包', 'back', 240, '背饰'],
  ['cw2-tool-compass', '航海罗盘握具', 'tool', 200, '手持'],
  ['cw2-tool-sand', '撒哈拉沙瓶握具', 'tool', 180, '手持']
]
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
const LOWER = [
  ['bot-pants', 'bottom'], ['bot-cargo', 'bottom'], ['b7-bottom-cloud-jogger', 'bottom'], ['b7-bottom-star-shorts', 'bottom'],
  ['shoe-sneaker', 'shoes'], ['shoe-boot', 'shoes'], ['shoe-tall', 'shoes'], ['b7-shoe-orbit-runner', 'shoes']
]
const HAIR_COLORS = ['hc-ink', 'hc-chestnut', 'hc-honey', 'hc-mint', 'hc-silver', 'hc-flame', 'hc-mist', 'hc-violet']
const VIEWPORTS = [
  { name: '430x932', width: 430, height: 932 },
  { name: '375x812', width: 375, height: 812 }
]
// 12 件 B2 商品来源藏品（先放 3 件用于伙伴页「最近 3 件」展示，全部 12 件用于收集册联动）
const SOURCE_ALL = [
  ['bio-014', '鸟巢模型'], ['geo-013', '北极狐挂件'], ['his-020', '东方红一号模型'],
  ['mor-001', '宪法书签'], ['che-011', '分子模型'], ['his-004', '半两钱'],
  ['bio-001', '叶脉书签'], ['che-004', '明矾晶体'], ['bio-009', '蝴蝶翅'],
  ['geo-004', '羊毛线'], ['geo-020', '环球航海罗盘'], ['geo-017', '撒哈拉沙瓶']
]
const SOURCE_COLLECTIBLES = SOURCE_ALL.slice(0, 3)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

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
      if (out.includes('[serve-site]')) {
        clearTimeout(timer)
        resolve(child)
      }
    })
    child.stderr.on('data', (chunk) => { out += chunk.toString() })
  })
}

function saveDataUrl(file, dataUrl) {
  const m = /^data:image\/png;base64,(.*)$/.exec(dataUrl || '')
  if (!m) throw new Error(`bad dataURL for ${file}`)
  const buf = Buffer.from(m[1], 'base64')
  fs.writeFileSync(file, buf)
  return { bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') }
}

async function seed(page, layers, owned, coins = 1000, extra = {}) {
  await page.evaluate(([nextLayers, nextOwned, nextCoins, extraFields]) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    user.coins = nextCoins
    user.companionOutfits = {
      ...(user.companionOutfits || {}),
      layers: { ...nextLayers },
      owned: Array.from(new Set(nextOwned))
    }
    Object.entries(extraFields || {}).forEach(([key, value]) => {
      if (key === 'companionCollection') {
        user.companionCollection = { ...(user.companionCollection || {}), ...value }
      }
    })
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
  }, [layers, owned, coins, extra])
}

async function readUser(page) {
  return page.evaluate(() => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    return {
      coins: user.coins,
      owned: [...(user.companionOutfits?.owned || [])],
      layers: { ...(user.companionOutfits?.layers || {}) },
      collectionOwned: [...(user.companionCollection?.owned || [])]
    }
  })
}

async function waitHeroLook(page, expected = {}, timeout = 9000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const ok = await page.evaluate((exp) => {
      const dbg = window.__xingya3d
      if (!dbg || !dbg.instances) return false
      const scene = [...dbg.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
      if (!scene || !scene.look) return false
      for (const [key, value] of Object.entries(exp)) {
        if ((scene.look[key] || '') !== (value || '')) return false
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
    return { dataUrl: canvas ? canvas.toDataURL('image/png') : '', look: scene.look }
  })
  if (!res || !res.dataUrl) throw new Error(`capture failed ${file}`)
  const info = saveDataUrl(file, res.dataUrl)
  return { ...info, file: path.basename(file), look: res.look }
}

async function setSceneLook(page, look) {
  return page.evaluate(async (nextLook) => {
    const scene = window.__b2Scene
    scene.setLook(nextLook)
    const t0 = performance.now()
    while (scene.wearables && scene.wearables.loading.size > 0 && performance.now() - t0 < 12000) {
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    await new Promise((resolve) => setTimeout(resolve, 40))
    const slots = ['headwear', 'hairClip', 'glasses', 'mask', 'ear', 'iris', 'top', 'bottom', 'shoes', 'back', 'tool', 'badge', 'bg']
    const children = {}
    for (const slot of slots) {
      const child = scene.wearables.root.children.find((node) => node.userData && node.userData.slot === slot)
      if (!child) continue
      let meshes = 0
      child.traverse((node) => { if (node.isMesh) meshes += 1 })
      children[slot] = { itemId: child.userData.itemId || '', meshes, visible: child.visible }
    }
    const sprout = scene.accessories && scene.accessories.root.getObjectByName('sprout')
    return {
      // scene.look 是调用方传入的原始 look；Rig 内部的 resolvedLook 才是按互斥规则实际生效的结果
      look: { ...(scene.wearables.look || {}) },
      children,
      dbg: {
        hairColor: window.__xingya3d.hairColor,
        hairHidden: window.__xingya3d.hairHidden,
        hairVisible: window.__xingya3d.hairVisible,
        sproutVisible: sprout ? sprout.visible : null
      }
    }
  }, look)
}

async function runViewport(browser, viewport) {
  const result = { viewport: viewport.name, checks: {}, frames: {}, failures: [], consoleErrors: [], failedRequests: [] }
  const fail = (key, detail) => result.failures.push(`${key}: ${detail}`)
  const tag = viewport.name
  const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err)))
  page.on('response', (res) => { if (res.status() >= 400) result.failedRequests.push(`${res.status()} ${res.url()}`) })
  try {
    // ===== 1. 伙伴页 =====
    await page.goto(`${BASE}/#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.xa-stage.is-ready')), null, { timeout: 40000 })
    await page.waitForFunction(() => Boolean(window.__xingya3d && window.__xingya3d.instances && window.__xingya3d.instances.size), null, { timeout: 20000 })
    const baseLayers = { top: 'history-robe', hairColor: 'hc-ink' }
    const baseOwned = ['history-robe', 'hc-ink']
    await seed(page, baseLayers, baseOwned, 1000)
    if (!(await waitHeroLook(page, baseLayers))) fail('companion', '主舞台基础形象未就绪')

    const sceneReady = await page.evaluate(() => {
      const dbg = window.__xingya3d
      const scene = [...dbg.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
      if (!scene) return false
      window.__b2Scene = scene
      return true
    })
    if (!sceneReady) fail('companion', '未找到主舞台场景')

    // 货架：发夹独立行 4 件，头饰/耳饰/面饰/背饰/手持包含 B2，旧 8 头饰/8 发色仍在
    const shelf = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.partner-slot')].map((row) => ({
        name: (row.querySelector('.partner-slot-name')?.textContent || '').trim(),
        chips: [...row.querySelectorAll('.partner-chip')].map((chip) => ({
          name: (chip.querySelector('.partner-chip-name')?.textContent || '').trim(),
          state: (chip.querySelector('.partner-chip-state')?.textContent || '').trim(),
          hint: (chip.querySelector('.partner-chip-hint')?.textContent || '').trim(),
          thumb: (() => {
            const fill = chip.querySelector('.partner-thumb-fill')
            if (!fill) return ''
            const img = fill.querySelector('img')
            const div = fill.querySelector('div')
            return (img && img.src) || (div && div.style && div.style.backgroundImage) || ''
          })()
        }))
      }))
      return rows
    })
    result.checks.shelfRows = shelf.map((row) => `${row.name}:${row.chips.length}`)
    const rowOf = (name) => shelf.find((row) => row.name === name)
    const clipRow = rowOf('发夹')
    if (!clipRow || clipRow.chips.length !== 4) fail('shelf', `发夹行缺失或数量 !== 4：${JSON.stringify(clipRow)}`)
    if (clipRow) {
      const names = clipRow.chips.map((chip) => chip.name).join('|')
      if (names !== '东方红卫星发夹|宪法书签流苏发夹|分子彩球发夹|半两方孔发扣') fail('shelf', `发夹行名称/顺序不符：${names}`)
      if (clipRow.chips.some((chip) => chip.state !== '成就待定')) fail('shelf', `发夹锁定态异常：${JSON.stringify(clipRow.chips.map((c) => c.state))}`)
    }
    const hairRow = rowOf('发色')
    if (!hairRow || hairRow.chips.length !== 8) fail('shelf', `发色行应仍为 8 件：${hairRow && hairRow.chips.length}`)
    const headRow = rowOf('头饰')
    if (!headRow) fail('shelf', '头饰行缺失')
    if (headRow) {
      for (const name of ['小纸船航海帽', '探索放大镜', '时光沙漏帽', '积雨云小帽', '深海潜水盔', '冲刺火箭帽', '领航灯塔帽', '月牙摇篮帽']) {
        if (!headRow.chips.some((chip) => chip.name === name)) fail('shelf', `旧头饰 ${name} 不在头饰行`)
      }
    }
    for (const [id, name, slot, price] of B2) {
      const rowName = { headwear: '头饰', hairClip: '发夹', ear: '耳饰', mask: '面具', back: '背饰', tool: '手持' }[slot]
      const row = rowOf(rowName)
      const chip = row && row.chips.find((entry) => entry.name === name)
      if (!chip) { fail('shelf', `${name} 未上架在 ${rowName} 行`); continue }
      if (chip.state !== '成就待定') fail('shelf', `${name} 状态应为成就待定，实际 ${chip.state}`)
      if (price > 0 && !chip.thumb) fail('shelf', `${name} 缩略图未加载`)
    }
    result.checks.hairRowClips = hairRow ? hairRow.chips.map((c) => c.name) : []

    // 12 件逐件点选试穿：主舞台即时显示 + 试穿条价格 + 取帧
    const tryOn = {}
    for (let index = 0; index < B2.length; index += 1) {
      const [id, name, slot, price] = B2[index]
      const chip = page.locator('.partner-chip').filter({ hasText: name }).first()
      try {
        await chip.scrollIntoViewIfNeeded({ timeout: 5000 })
        await chip.click({ timeout: 5000 })
      } catch (error) {
        fail('tryOn', `${name} 点击失败：${error.message}`)
        continue
      }
      const ok = await waitHeroLook(page, { [slot]: id }, 10000)
      const info = await page.evaluate(([chipName, expectedPrice]) => {
        const target = [...document.querySelectorAll('.partner-chip')].find((el) => (el.querySelector('.partner-chip-name')?.textContent || '').trim() === chipName)
        return {
          trying: target ? target.classList.contains('trying') : false,
          tag: target ? (target.querySelector('.partner-chip-tag')?.textContent || '').trim() : '',
          tryTitle: (document.querySelector('.partner-trybar-title')?.textContent || '').trim(),
          expectedPrice
        }
      }, [name, price])
      if (!ok) fail('tryOn', `${name} 试穿未作用到主舞台`)
      if (!info.trying || info.tag !== '试穿') fail('tryOn', `${name} 未进入试穿态：${JSON.stringify(info)}`)
      if (!info.tryTitle.includes(`合计 ${price} 金币`)) fail('tryOn', `${name} 试穿合计不符：${info.tryTitle}`)
      if (index === 0) {
        // 锁定件试穿后点「全部购买」应被拒绝，不扣币、不入库
        const before = await readUser(page)
        await page.locator('.partner-trybar-btn').click({ timeout: 5000 })
        await sleep(250)
        const after = await readUser(page)
        const lockedBlock = !after.owned.includes(id) && after.coins === before.coins && after.layers[slot] !== id
        result.checks.lockedBuyBlocked = { beforeCoins: before.coins, afterCoins: after.coins, owned: after.owned.includes(id), ok: lockedBlock }
        if (!lockedBlock) fail('locked', '成就待定件不应可购买/入库')
      }
      await captureHeroFrame(page, path.join(SHOTS, `${tag}-tryon-${id}.png`))
      if (index === 2) {
        await page.screenshot({ path: path.join(SHOTS, `${tag}-companion-tryon-ui.png`) })
      }
      tryOn[id] = { ok, slot, price, trying: info.trying, tryTitle: info.tryTitle }
      const cancel = page.locator('.partner-trybar-cancel')
      if (await cancel.count()) {
        await cancel.click({ timeout: 5000 })
        await page.waitForFunction(() => !document.querySelector('.partner-trybar'), null, { timeout: 5000 }).catch(() => {})
      }
      await sleep(120)
    }
    result.checks.tryOn = tryOn
    await seed(page, baseLayers, baseOwned, 1000)
    await waitHeroLook(page, baseLayers)

    // 放大预览复用同一场景
    const beforePreview = await page.evaluate(() => ({ created: window.__xingya3d.created, active: window.__xingya3d.active, canvases: document.querySelectorAll('canvas').length }))
    await page.evaluate(() => {
      const btn = document.querySelector('.partner-sticky-btn') || document.querySelector('.partner-sticky-main')
      if (btn) btn.click()
    })
    await page.waitForFunction(() => Boolean(document.querySelector('.partner-preview-panel .xa-stage.is-ready')), null, { timeout: 6000 })
    await sleep(300)
    const preview = await page.evaluate(() => ({
      created: window.__xingya3d.created,
      active: window.__xingya3d.active,
      canvases: document.querySelectorAll('canvas').length,
      inPreview: document.querySelectorAll('.partner-preview-panel .xa-stage canvas').length
    }))
    result.checks.preview = { sameScene: preview.created === beforePreview.created && preview.active === beforePreview.active, ...preview }
    if (preview.created !== beforePreview.created || preview.inPreview !== 1) fail('preview', `放大预览未复用同一场景：${JSON.stringify(preview)}`)
    await page.evaluate(() => { const btn = document.querySelector('.partner-preview-close'); if (btn) btn.click() })
    await sleep(300)

    // ===== 2. 全量旧批次 + B2 3D 加载回归（直接驱动主舞台场景） =====
    const hwResults = []
    for (const id of HEADWEAR) {
      const res = await setSceneLook(page, { top: 'history-robe', headwear: id, hairColor: 'hc-violet' })
      const child = res.children.headwear
      const ok = Boolean(child && child.itemId === id && child.meshes > 0) && res.dbg.hairColor === 'hc-violet' && res.dbg.sproutVisible === false && res.dbg.hairVisible === (id !== 'helm-diver') && res.dbg.hairHidden === (id === 'helm-diver')
      hwResults.push({ id, ok, child, dbg: res.dbg })
      if (!ok) fail('oldHeadwear', JSON.stringify({ id, child, dbg: res.dbg }))
    }
    result.checks.oldHeadwear = hwResults

    const accResults = []
    for (const [id, slot] of ACCESSORIES) {
      const res = await setSceneLook(page, { top: 'history-robe', [slot]: id, hairColor: 'hc-honey' })
      const child = res.children[slot]
      const ok = Boolean(child && child.itemId === id && child.meshes > 0) && res.look[slot] === id && res.dbg.hairColor === 'hc-honey' && res.dbg.hairHidden === false
      accResults.push({ id, slot, ok, meshes: child ? child.meshes : 0 })
      if (!ok) fail('oldAccessories', JSON.stringify({ id, slot, child, look: res.look[slot] }))
    }
    result.checks.oldAccessories = accResults

    const lowerResults = []
    for (const [id, slot] of LOWER) {
      const res = await setSceneLook(page, { top: 'history-robe', [slot]: id })
      const child = res.children[slot]
      const ok = Boolean(child && child.itemId === id && child.meshes > 0) && res.look[slot] === id
      lowerResults.push({ id, slot, ok, meshes: child ? child.meshes : 0 })
      if (!ok) fail('oldLower', JSON.stringify({ id, slot, child, look: res.look[slot] }))
    }
    result.checks.oldLower = lowerResults

    const hairResults = []
    for (const id of HAIR_COLORS) {
      const res = await setSceneLook(page, { top: 'history-robe', hairColor: id })
      const ok = res.dbg.hairColor === id && res.dbg.hairVisible === true && res.dbg.hairHidden === false
      hairResults.push({ id, ok, dbg: res.dbg })
      if (!ok) fail('oldHairColors', JSON.stringify({ id, dbg: res.dbg }))
    }
    result.checks.oldHairColors = hairResults

    const b2SceneResults = []
    for (const [id, name, slot] of B2) {
      const res = await setSceneLook(page, { top: 'history-robe', [slot]: id })
      const child = res.children[slot]
      const ok = Boolean(child && child.itemId === id && child.meshes > 0 && child.visible) && res.look[slot] === id
      b2SceneResults.push({ id, slot, ok, meshes: child ? child.meshes : 0, look: res.look[slot] || '' })
      if (!ok) fail('b2Scene', JSON.stringify({ id, slot, child, look: res.look[slot] }))
    }
    result.checks.b2Scene = b2SceneResults

    // 关键组合互斥（场景层同样生效）
    const combos = [
      {
        name: 'nest+satellite+bolt+earLeaf',
        look: { top: 'history-robe', headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-satellite', glasses: 'b6-glass-bolt', ear: 'cw2-ear-leaf' },
        expect: { headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-satellite', glasses: 'b6-glass-bolt', ear: 'cw2-ear-leaf' },
        absent: []
      },
      {
        name: 'nest+satellite+butterfly+earLeaf',
        look: { top: 'history-robe', headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-satellite', mask: 'cw2-mask-butterfly', ear: 'cw2-ear-leaf' },
        expect: { headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-satellite', mask: 'cw2-mask-butterfly', ear: 'cw2-ear-leaf' },
        absent: []
      },
      {
        name: 'magnifier x satellite(clip hidden)',
        look: { top: 'history-robe', headwear: 'hat-magnifier', hairClip: 'cw2-clip-satellite' },
        expect: { headwear: 'hat-magnifier' },
        absent: ['hairClip']
      },
      {
        name: 'rocket + satellite(coexist)',
        look: { top: 'history-robe', headwear: 'hat-rocket', hairClip: 'cw2-clip-satellite' },
        expect: { headwear: 'hat-rocket', hairClip: 'cw2-clip-satellite' },
        absent: []
      },
      {
        name: 'rocket x constitution(clip hidden)',
        look: { top: 'history-robe', headwear: 'hat-rocket', hairClip: 'cw2-clip-constitution' },
        expect: { headwear: 'hat-rocket' },
        absent: ['hairClip']
      },
      {
        name: 'fox x molecule(clip hidden)',
        look: { top: 'history-robe', headwear: 'cw2-hat-fox', hairClip: 'cw2-clip-molecule' },
        expect: { headwear: 'cw2-hat-fox' },
        absent: ['hairClip']
      },
      {
        name: 'fox + coin(coexist)',
        look: { top: 'history-robe', headwear: 'cw2-hat-fox', hairClip: 'cw2-clip-coin' },
        expect: { headwear: 'cw2-hat-fox', hairClip: 'cw2-clip-coin' },
        absent: []
      },
      {
        name: 'nest + molecule(coexist)',
        look: { top: 'history-robe', headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-molecule' },
        expect: { headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-molecule' },
        absent: []
      },
      {
        name: 'butterfly x earCrystal(ear hidden)',
        look: { top: 'history-robe', mask: 'cw2-mask-butterfly', ear: 'cw2-ear-crystal' },
        expect: { mask: 'cw2-mask-butterfly' },
        absent: ['ear']
      },
      {
        name: 'diver clears hairClip/ear',
        look: { top: 'history-robe', headwear: 'helm-diver', hairClip: 'cw2-clip-coin', ear: 'cw2-ear-crystal' },
        expect: { headwear: 'helm-diver' },
        absent: ['hairClip', 'ear']
      },
      {
        name: 'back+tool coexist then same-slot swap',
        look: { top: 'history-robe', back: 'cw2-back-yarn', tool: 'cw2-tool-compass' },
        expect: { back: 'cw2-back-yarn', tool: 'cw2-tool-compass' },
        absent: []
      },
      {
        name: 'back/tool same-slot replace',
        look: { top: 'history-robe', back: 'back-expedition', tool: 'cw2-tool-sand' },
        expect: { back: 'back-expedition', tool: 'cw2-tool-sand' },
        absent: []
      }
    ]
    const comboResults = []
    for (const combo of combos) {
      const res = await setSceneLook(page, combo.look)
      let ok = true
      const reasons = []
      for (const [slot, id] of Object.entries(combo.expect)) {
        const child = res.children[slot]
        if (!(child && child.itemId === id && child.meshes > 0 && res.look[slot] === id)) { ok = false; reasons.push(`${slot} 应=${id} 实=${res.look[slot]}/${child && child.itemId}`) }
      }
      for (const slot of combo.absent) {
        if (res.look[slot] || res.children[slot]) { ok = false; reasons.push(`${slot} 应隐藏 实=${res.look[slot] || res.children[slot]?.itemId}`) }
      }
      comboResults.push({ name: combo.name, ok, reasons })
      if (!ok) fail('combo', `${combo.name}: ${reasons.join('; ')}`)
    }
    result.checks.combos = comboResults

    // ===== 3. 收藏联动：伙伴页旅途收藏入口（12 件来源藏品均已收录，最近 3 件展示前 3 件）=====
    const collectionIds = SOURCE_ALL.map(([id]) => id)
    await page.evaluate(([ids]) => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      user.companionCollection = { ...(user.companionCollection || {}), owned: [...ids], fragments: 18 }
      if (typeof user.saveToStorage === 'function') user.saveToStorage()
    }, [collectionIds])
    await page.waitForFunction((names) => {
      const texts = [...document.querySelectorAll('.collection-entry-name')].map((el) => (el.textContent || '').trim())
      return names.every((name) => texts.includes(name))
    }, SOURCE_COLLECTIBLES.map(([, name]) => name), { timeout: 6000 }).catch(() => {})
    const entry = await page.evaluate(() => ({
      owned: [...document.querySelectorAll('.collection-entry-name')].map((el) => (el.textContent || '').trim()),
      link: (document.querySelector('.companion-section-sub')?.textContent || '').trim()
    }))
    result.checks.collectionEntry = entry
    for (const [, name] of SOURCE_COLLECTIBLES) {
      if (!entry.owned.includes(name)) fail('collectionEntry', `伙伴页旅途收藏未显示来源藏品 ${name}：${JSON.stringify(entry.owned)}`)
    }

    // ===== 4. 答题页头像：新头部件快照 + 换件失效 =====
    const quizLayers = { top: 'history-robe', hairColor: 'hc-ink', headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-satellite', ear: 'cw2-ear-leaf', mask: 'cw2-mask-butterfly' }
    const quizOwned = ['history-robe', 'hc-ink', 'cw2-hat-nest', 'cw2-clip-satellite', 'cw2-clip-coin', 'cw2-ear-leaf', 'cw2-mask-butterfly']
    await seed(page, quizLayers, quizOwned, 1000)
    // 先停掉伙伴页主舞台 rAF，避免 SwiftShader 队列积压拖慢答题页题库加载与头像快照
    await page.evaluate(() => { try { window.__b2Scene.dispose() } catch (error) {} })
    await sleep(150)
    await page.evaluate(() => {
      const gp = document.querySelector('#app').__vue_app__.config.globalProperties
      gp.$router.push('/packageQuiz/game/game?mode=random&subject=history')
    })
    const readMascot = () => page.evaluate(() => {
      const el = document.querySelector('.companion-mascot .xt-img')
      if (!el) return ''
      const div = el.querySelector('div')
      const inner = el.querySelector('img')
      return ((div && div.style && div.style.backgroundImage) || '') + '|' + ((inner && inner.src) || '')
    })
    await page.waitForFunction(() => Boolean(document.querySelector('.companion-mascot .xt-img')), null, { timeout: 90000 }).catch(() => {})
    await page.waitForFunction(() => {
      const el = document.querySelector('.companion-mascot .xt-img')
      if (!el) return false
      const div = el.querySelector('div')
      const inner = el.querySelector('img')
      const bg = (div && div.style && div.style.backgroundImage) || ''
      const src = (inner && inner.src) || ''
      return bg.includes('data:image') || src.startsWith('data:image')
    }, null, { timeout: 60000 }).catch(() => {})
    const mascotA = await readMascot()
    await sleep(300)
    await page.screenshot({ path: path.join(SHOTS, `${tag}-quiz-avatar.png`) })
    await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      user.companionOutfits.layers = { ...(user.companionOutfits.layers || {}), hairClip: 'cw2-clip-coin' }
      if (typeof user.saveToStorage === 'function') user.saveToStorage()
    })
    let mascotB = mascotA
    let changed = false
    const quizStart = Date.now()
    while (Date.now() - quizStart < 45000) {
      mascotB = await readMascot()
      if (mascotB && mascotB.includes('data:image') && mascotB !== mascotA) { changed = true; break }
      await sleep(150)
    }
    result.checks.quizAvatar = { hasA: mascotA.includes('data:image'), changed, aLen: mascotA.length, bLen: mascotB.length }
    if (!mascotA.includes('data:image')) {
      await page.screenshot({ path: path.join(SHOTS, `${tag}-quiz-debug.png`) })
      fail('quizAvatar', `答题页头像未生成新形象快照：${await page.evaluate(() => document.body.innerText.slice(0, 120))}`)
    }
    if (!changed) fail('quizAvatar', '换发夹后答题页头像快照未失效重绘')

    // ===== 5. 商店（个人页金币商店）：12 件条目/价格/锁定态 + 逐行截图 =====
    await page.goto(`${BASE}/#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
    await page.reload({ waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.shop-entry')), null, { timeout: 30000 })
    await seed(page, { top: 'history-robe', hairColor: 'hc-ink' }, ['history-robe', 'hc-ink'], 1000)
    await page.locator('.shop-entry').click()
    await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 6000 })
    await sleep(400)
    const shopInfo = await page.evaluate(() => {
      const groups = [...document.querySelectorAll('.shop-slot-group')].map((group) => ({
        name: (group.querySelector('.shop-slot-name')?.textContent || '').trim(),
        meta: (group.querySelector('.shop-slot-meta')?.textContent || '').trim(),
        rows: [...group.querySelectorAll('.shop-row')].map((row) => ({
          name: (row.querySelector('.shop-row-name')?.textContent || '').trim(),
          sub: (row.querySelector('.shop-row-sub')?.textContent || '').trim(),
          price: (row.querySelector('.shop-row-price-num')?.textContent || '').trim(),
          btn: (row.querySelector('.shop-btn-state')?.textContent || '').trim()
        }))
      }))
      return groups
    })
    result.checks.shopGroups = shopInfo.map((group) => `${group.name}:${group.rows.length}`)
    const clipGroup = shopInfo.find((group) => group.name === '发夹')
    if (!clipGroup || clipGroup.rows.length !== 4) fail('shop', `商店发夹分组缺失/数量异常：${JSON.stringify(clipGroup)}`)
    for (const [id, name, slot, price, groupName] of B2) {
      const group = shopInfo.find((entry) => entry.name === groupName)
      const row = group && group.rows.find((entry) => entry.name === name)
      if (!row) { fail('shop', `${name} 未出现在商店 ${groupName} 分组`); continue }
      if (row.price !== String(price)) fail('shop', `${name} 价格应为 ${price}，实际 ${row.price}`)
      if (row.btn !== '成就待定') fail('shop', `${name} 按钮应为锁定态成就待定，实际 ${row.btn}`)
      const rowLocator = page.locator('.shop-slot-group').filter({ has: page.locator('.shop-slot-name', { hasText: groupName }) })
        .locator('.shop-row').filter({ has: page.locator('.shop-row-name', { hasText: name }) }).first()
      try {
        await rowLocator.scrollIntoViewIfNeeded({ timeout: 5000 })
        await sleep(220)
        await rowLocator.screenshot({ path: path.join(SHOTS, `${tag}-shop-${id}.png`) })
      } catch (error) {
        fail('shop', `${name} 商店截图失败：${error.message}`)
      }
    }
    // 点击锁定件按钮：不扣币、不入库、不穿戴
    const beforeShopTap = await readUser(page)
    const lockedRow = page.locator('.shop-slot-group').filter({ has: page.locator('.shop-slot-name', { hasText: '发夹' }) })
      .locator('.shop-row').filter({ has: page.locator('.shop-row-name', { hasText: '东方红卫星发夹' }) }).first()
    await lockedRow.scrollIntoViewIfNeeded()
    await lockedRow.locator('.shop-btn').click({ timeout: 5000 })
    await sleep(300)
    const afterShopTap = await readUser(page)
    result.checks.shopLockedTap = {
      coinsBefore: beforeShopTap.coins,
      coinsAfter: afterShopTap.coins,
      owned: afterShopTap.owned.includes('cw2-clip-satellite'),
      worn: afterShopTap.layers.hairClip === 'cw2-clip-satellite'
    }
    if (afterShopTap.coins !== beforeShopTap.coins || afterShopTap.owned.includes('cw2-clip-satellite') || afterShopTap.layers.hairClip === 'cw2-clip-satellite') {
      fail('shop', `点击成就待定件不应扣币/入库/穿戴：${JSON.stringify(result.checks.shopLockedTap)}`)
    }
    await page.screenshot({ path: path.join(SHOTS, `${tag}-shop-overlay.png`) })

    // ===== 6. 收藏页回归 =====
    await page.goto(`${BASE}/#/packageQuiz/collection/collection`, { waitUntil: 'commit', timeout: 30000 })
    await page.reload({ waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.collection-page')), null, { timeout: 60000 }).catch(async () => {
      await page.screenshot({ path: path.join(SHOTS, `${tag}-collection-debug.png`) })
      fail('collection', `收藏页未就绪 url=${page.url()} text=${(await page.evaluate(() => document.body.innerText.slice(0, 160))).replace(/\n/g, ' ')}`)
    })
    await sleep(600)
    const headerBefore = await page.evaluate(() => (document.querySelector('.collection-sub')?.textContent || '').trim())
    if (!headerBefore.includes('已收集 12/')) fail('collection', `收藏页联动统计异常：${headerBefore}`)
    // 依次展开 5 个学科并显示全部，核对 12 件来源藏品均以「已拥有」状态展示
    const heads = await page.locator('.collection-section-head').all()
    for (const head of heads) {
      const state = (await head.locator('.collection-section-state').textContent().catch(() => '')) || ''
      if (state.includes('展开')) await head.click()
    }
    await sleep(500)
    for (let round = 0; round < 4; round += 1) {
      const more = page.locator('.collection-more')
      const count = await more.count()
      if (!count) break
      for (let i = 0; i < count; i += 1) await more.nth(i).click().catch(() => {})
      await sleep(250)
    }
    await sleep(400)
    const collection = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.collection-cell')]
      return {
        sections: document.querySelectorAll('.collection-section').length,
        canvases: document.querySelectorAll('canvas').length,
        cells: cells.length,
        owned: cells.filter((cell) => !cell.classList.contains('is-locked')).map((cell) => (cell.querySelector('.collection-name')?.textContent || '').trim())
      }
    })
    result.checks.collectionPage = { ...collection, header: headerBefore, ownedCount: collection.owned.length }
    if (collection.sections < 5 || collection.canvases !== 0) fail('collection', JSON.stringify(collection))
    for (const [id, name] of SOURCE_ALL) {
      if (!collection.owned.includes(name)) fail('collection', `来源藏品 ${id}/${name} 未在收集册中显示已拥有`)
    }
    await page.screenshot({ path: path.join(SHOTS, `${tag}-collection.png`) })
  } catch (error) {
    fail('script', error.stack || String(error))
  } finally {
    await ctx.close()
  }
  return result
}

const server = await startServer()
const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: LAUNCH_ARGS })
const output = { startedAt: new Date().toISOString(), viewports: [], failures: [] }
try {
  for (const viewport of VIEWPORTS) {
    const res = await runViewport(browser, viewport)
    output.viewports.push(res)
    output.failures.push(...res.failures.map((item) => `[${viewport.name}] ${item}`))
    console.log(`[${viewport.name}] failures=${res.failures.length} consoleErrors=${res.consoleErrors.length} failedRequests=${res.failedRequests.length}`)
  }
} finally {
  await browser.close()
  server.kill()
}
output.finishedAt = new Date().toISOString()
output.ok = output.failures.length === 0 && output.viewports.every((v) => v.consoleErrors.length === 0 && v.failedRequests.length === 0)
fs.writeFileSync(path.join(__dirname, 'wearables-b2-results.json'), JSON.stringify(output, null, 2))
console.log(`RESULT ok=${output.ok} failures=${output.failures.length}`)
for (const failure of output.failures.slice(0, 30)) console.log('FAIL', failure)
for (const vp of output.viewports) {
  if (vp.consoleErrors.length) console.log(`CONSOLE ${vp.viewport}`, vp.consoleErrors.slice(0, 10))
  if (vp.failedRequests.length) console.log(`REQ ${vp.viewport}`, vp.failedRequests.slice(0, 10))
}
process.exit(output.ok ? 0 : 1)
