/**
 * 藏品改服装饰品 B3 12 件（xingya-collectible-wearables-b3）浏览器验收。
 * 430×932 / 375×812 × DPR2 / DPR3（4 组）：
 * - 伙伴页货架：12 件全部上架（成就待定）、不重复、旧头饰/发色/旧批次仍在
 * - 12 件逐件试穿 + 场景子对象/网格/试穿条合计/截图；抽样 5 件「全部购买」被拒（不扣币/不入库/不穿戴）
 * - 个人页商店：12 行名称/价格/成就待定按钮 + 逐行截图；旧批次商店行抽查；点击锁定件不扣款
 * - 头像：9 件头部 36/48/64 与 @2x 浏览器解码（54 张）；答题页头像快照生成、r8 缓存键、换新发夹失效重绘
 * - 组合：B3 全套、侧颊面饰×发夹共存×清眼镜×iris、B6 面具隐藏 B3 发夹、潜水盔清 B3 眼镜/耳饰/发夹/面具、背饰+手持、旧 B2 白名单
 * - 旧批次抽查：8 头饰 / 6 配饰 / 4 裤鞋 / 4 发色 / 4 B2 / 8 apparel 场景回归
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const SHOTS = path.join(__dirname, 'collectible-b3-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const PORT = 8915
const BASE = `http://127.0.0.1:${PORT}`
const SITE = path.join(ROOT, 'dist/build/h5')
const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']

const NEW_ITEMS = [
  { id: 'cw3-hat-feather', name: '灰羽侧戴头饰', slot: 'headwear', price: 180, batch: 3, groupName: '头饰', hold: false },
  { id: 'cw3-clip-oracle', name: '甲骨刻符圆边发夹', slot: 'hairClip', price: 190, batch: 3, groupName: '发夹', hold: false },
  { id: 'cw3-clip-salt', name: '死海晶簇圆尖发夹', slot: 'hairClip', price: 200, batch: 3, groupName: '发夹', hold: false },
  { id: 'cw3-clip-eco', name: '绿叶环保徽章发夹', slot: 'hairClip', price: 170, batch: 3, groupName: '发夹', hold: false },
  { id: 'cw3-clip-letter', name: '红心感恩信发夹', slot: 'hairClip', price: 170, batch: 3, groupName: '发夹', hold: false },
  { id: 'cw3-clip-pinecone', name: '松果鳞片发夹', slot: 'hairClip', price: 170, batch: 3, groupName: '发夹', hold: false },
  { id: 'cw3-clip-element', name: '碳氧元素方块发夹', slot: 'hairClip', price: 190, batch: 3, groupName: '发夹', hold: false },
  { id: 'cw3-ear-shell', name: '橙红扇贝耳坠', slot: 'ear', price: 150, batch: 3, groupName: '耳饰', hold: false },
  { id: 'cw3-mask-scale', name: '珠光鱼鳞侧颊面饰', slot: 'mask', price: 180, batch: 3, groupName: '面具', hold: false },
  { id: 'cw3-back-seedbag', name: '自然种子小背袋', slot: 'back', price: 230, batch: 3, groupName: '背饰', hold: false },
  { id: 'cw3-tool-gavel', name: '圆边木法槌握具', slot: 'tool', price: 190, batch: 3, groupName: '手持', hold: false },
  { id: 'cw3-tool-potion', name: '星纹紫晶装饰瓶握具', slot: 'tool', price: 200, batch: 3, groupName: '手持', hold: false }
]
const ALL = NEW_ITEMS

const OLD_HEADWEAR = ['hat-paper-boat', 'hat-magnifier', 'hat-hourglass', 'hat-rain-cloud', 'helm-diver', 'hat-rocket', 'hat-lighthouse', 'hat-moon-cradle']
const OLD_ACCESSORIES = [
  ['b6-hat-antenna', 'headwear'], ['b6-glass-bolt', 'glasses'], ['b6-mask-lucky-star', 'mask'],
  ['b6-tool-pencil', 'tool'], ['b6-glass-heart', 'glasses'], ['b6-iris-galaxy', 'iris']
]
const OLD_LOWER = [
  ['bot-pants', 'bottom'], ['b7-bottom-star-shorts', 'bottom'],
  ['shoe-sneaker', 'shoes'], ['b7-shoe-trail', 'shoes']
]
const OLD_B2 = [
  ['cw2-hat-nest', 'headwear'], ['cw2-clip-molecule', 'hairClip'],
  ['cw2-mask-butterfly', 'mask'], ['cw2-ear-crystal', 'ear']
]
const OLD_APPAREL = [
  ['ah1-hat-crane', 'headwear', false], ['ah1-clip-daisy', 'hairClip', false],
  ['ah1-glass-hex', 'glasses', false], ['ah1-ear-cherry', 'ear', false],
  ['b7-coat-orbit', 'top', true], ['b7-bottom-side-track', 'bottom', false],
  ['b7-shoe-high-canvas', 'shoes', false], ['b7-back-orbit-pack', 'back', false]
]
const HAIR_COLORS = ['hc-ink', 'hc-honey', 'hc-mint', 'hc-violet']

const COMBOS = [
  {
    name: 'full-b3-outfit',
    look: {
      top: 'b7-coat-orbit', bottom: 'b7-bottom-side-track', shoes: 'b7-shoe-high-canvas',
      back: 'cw3-back-seedbag', tool: 'cw3-tool-gavel',
      headwear: 'cw3-hat-feather', hairClip: 'cw3-clip-oracle', ear: 'cw3-ear-shell',
      mask: 'cw3-mask-scale', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy', hairColor: 'hc-ink'
    },
    expect: ['top', 'bottom', 'shoes', 'back', 'tool', 'headwear', 'hairClip', 'ear', 'mask', 'iris'],
    absent: ['glasses']
  },
  {
    name: 'mask-scale-coexist-clip',
    look: { top: 'history-robe', headwear: 'cw3-hat-feather', hairClip: 'cw3-clip-salt', mask: 'cw3-mask-scale', ear: 'cw3-ear-shell', iris: 'b6-iris-galaxy' },
    expect: ['headwear', 'hairClip', 'mask', 'ear', 'iris'], absent: ['glasses']
  },
  {
    name: 'mask-b6-hides-b3-clip',
    look: { top: 'history-robe', mask: 'b6-mask-fox', hairClip: 'cw3-clip-oracle' },
    expect: ['mask'], absent: ['hairClip']
  },
  {
    name: 'diver-clears-b3',
    look: { top: 'history-robe', headwear: 'helm-diver', glasses: 'ah1-glass-hex', ear: 'cw3-ear-shell', hairClip: 'cw3-clip-oracle', mask: 'cw3-mask-scale' },
    expect: ['headwear'], absent: ['glasses', 'ear', 'hairClip', 'mask']
  },
  {
    name: 'b3-back-tool',
    look: { top: 'b7-coat-cloud', bottom: 'b7-bottom-wide-denim', shoes: 'b7-shoe-loafer', back: 'cw3-back-seedbag', tool: 'cw3-tool-potion' },
    expect: ['top', 'bottom', 'shoes', 'back', 'tool'], absent: []
  },
  {
    name: 'old-combo-whitelist',
    look: { top: 'history-robe', headwear: 'cw2-hat-nest', hairClip: 'cw2-clip-molecule', mask: 'cw2-mask-butterfly', ear: 'cw2-ear-leaf' },
    expect: ['headwear', 'hairClip', 'mask', 'ear'], absent: []
  }
]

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
      if (key === 'companionCollection') user.companionCollection = { ...(user.companionCollection || {}), ...value }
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
      layers: { ...(user.companionOutfits?.layers || {}) }
    }
  })
}

async function waitHeroLook(page, expected = {}, timeout = 10000) {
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

async function hideToast(page) {
  await page.addStyleTag({ content: 'uni-toast,.uni-toast,.uni-sample-toast,uni-modal{display:none !important}' }).catch(() => {})
}

async function shot(page, locator, file, quality = 68) {
  await locator.screenshot({ path: file, type: 'jpeg', quality, scale: 'css', timeout: 30000 })
  return fs.statSync(file).size
}

async function setSceneLook(page, look) {
  return page.evaluate(async (nextLook) => {
    const scene = window.__scene
    scene.setLook(nextLook)
    const t0 = performance.now()
    while (scene.wearables && scene.wearables.loading.size > 0 && performance.now() - t0 < 15000) {
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    await new Promise((resolve) => setTimeout(resolve, 60))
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

async function runContext(browser, viewport, dpr) {
  const tag = `${viewport.name}-dpr${dpr}`
  const result = {
    tag, viewport: viewport.name, dpr, checks: {}, failures: [],
    consoleErrors: [], failedRequests: []
  }
  const fail = (key, detail) => result.failures.push(`${key}: ${detail}`)
  const ctx = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: dpr,
    serviceWorkers: 'block'
  })
  const page = await ctx.newPage()
  page.on('console', (msg) => { if (msg.type() === 'error') result.consoleErrors.push(msg.text()) })
  page.on('pageerror', (err) => result.consoleErrors.push(String(err)))
  page.on('response', (res) => { if (res.status() >= 400) result.failedRequests.push(`${res.status()} ${res.url()}`) })
  const heroLocator = page.locator('.companion-hero .xa-stage').first()
  try {
    // ===== 1. 伙伴页与货架 =====
    await page.goto(`${BASE}/#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.xa-stage.is-ready')), null, { timeout: 60000 })
    await page.waitForFunction(() => Boolean(window.__xingya3d && window.__xingya3d.instances && window.__xingya3d.instances.size), null, { timeout: 30000 })
    await hideToast(page)
    const baseLayers = { top: 'history-robe', hairColor: 'hc-ink' }
    const baseOwned = ['history-robe', 'hc-ink']
    await seed(page, baseLayers, baseOwned, 1000)
    const sceneReady = await page.evaluate(() => {
      const dbg = window.__xingya3d
      const scene = [...dbg.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
      if (!scene) return false
      window.__scene = scene
      return true
    })
    if (!sceneReady) fail('companion', '未找到主舞台场景')
    if (!(await waitHeroLook(page, baseLayers))) fail('companion', '主舞台基础形象未就绪')

    const shelf = await page.evaluate(() => [...document.querySelectorAll('.partner-slot')].map((row) => ({
      name: (row.querySelector('.partner-slot-name')?.textContent || '').trim(),
      chips: [...row.querySelectorAll('.partner-chip')].map((chip) => ({
        name: (chip.querySelector('.partner-chip-name')?.textContent || '').trim(),
        state: (chip.querySelector('.partner-chip-state')?.textContent || '').trim(),
        hint: (chip.querySelector('.partner-chip-hint')?.textContent || '').trim(),
        thumb: (() => {
          const fill = chip.querySelector('.partner-thumb-fill')
          if (fill) {
            const img = fill.querySelector('img')
            return (img && img.src) || ''
          }
          return ''
        })()
      }))
    })))
    result.checks.shelfRows = shelf.map((row) => `${row.name}:${row.chips.length}`)
    const rowOf = (name) => shelf.find((row) => row.name === name)
    const allChips = shelf.flatMap((row) => row.chips)
    for (const item of ALL) {
      const row = rowOf(item.groupName)
      const chip = row && row.chips.find((entry) => entry.name === item.name)
      if (!chip) { fail('shelf', `${item.id}/${item.name} 未上架在「${item.groupName}」行`); continue }
      if (chip.state !== '成就待定') fail('shelf', `${item.id}/${item.name} 状态应为 成就待定，实际 ${chip.state}`)
      if (!chip.thumb || !chip.thumb.includes(`/static/xingya-thumbs/${item.id}.webp`)) fail('shelf', `${item.id}/${item.name} 缩略图路径异常：${chip.thumb}`)
    }
    const hairRow = rowOf('发色')
    if (!hairRow || hairRow.chips.length !== 8) fail('shelf', `发色行应仍为 8 件：${hairRow && hairRow.chips.length}`)
    for (const legacy of ['小纸船航海帽', '探索放大镜', '时光沙漏帽', '积雨云小帽', '深海潜水盔', '冲刺火箭帽', '领航灯塔帽', '月牙摇篮帽']) {
      if (!rowOf('头饰')?.chips.some((chip) => chip.name === legacy)) fail('shelf', `旧头饰 ${legacy} 不在头饰行`)
    }
    for (const legacy of ['纸鹤侧戴小帽', '云纹研学衣']) {
      if (!allChips.some((chip) => chip.name === legacy)) fail('shelf', `旧 apparel ${legacy} 不在货架`)
    }

    // ===== 2. 12 件逐件试穿 + 场景校验 + 截图 =====
    const tryOn = {}
    for (const item of ALL) {
      const { id, name, slot, price } = item
      try {
        const clicked = await page.evaluate((chipName) => {
          const el = [...document.querySelectorAll('.partner-chip')].find((node) => (node.querySelector('.partner-chip-name')?.textContent || '').trim() === chipName)
          if (!el) return false
          el.click()
          return true
        }, name)
        if (!clicked) throw new Error('chip not found')
      } catch (error) {
        fail('tryOn', `${name} 点击失败：${error.message}`)
        tryOn[id] = { ok: false, slot, price, locked: true, bytes: 0 }
        continue
      }
      const ok = await waitHeroLook(page, { [slot]: id }, 12000)
      const info = await page.evaluate(([chipName, expectedSlot]) => {
        const target = [...document.querySelectorAll('.partner-chip')].find((el) => (el.querySelector('.partner-chip-name')?.textContent || '').trim() === chipName)
        const scene = window.__scene
        const child = scene?.wearables?.root?.children?.find((node) => node.userData && node.userData.slot === expectedSlot)
        let meshes = 0
        if (child) child.traverse((node) => { if (node.isMesh) meshes += 1 })
        return {
          trying: target ? target.classList.contains('trying') : false,
          state: target ? (target.querySelector('.partner-chip-state')?.textContent || '').trim() : '',
          tryTitle: (document.querySelector('.partner-trybar-title')?.textContent || '').trim(),
          look: scene ? (scene.look[expectedSlot] || '') : '',
          child: child ? { itemId: child.userData.itemId || '', meshes, visible: child.visible } : null
        }
      }, [name, slot])
      const expectedState = '试穿中 · 成就待定'
      const childOk = Boolean(info.child && info.child.itemId === id && info.child.meshes > 0 && info.child.visible)
      const checkOk = ok && info.trying && info.state === expectedState && info.tryTitle.includes(`合计 ${price} 金币`) && info.look === id && childOk
      if (!ok) fail('tryOn', `${name} 试穿未作用到主舞台`)
      if (!info.trying || info.state !== expectedState) fail('tryOn', `${name} 试穿态异常：${JSON.stringify(info)}`)
      if (!info.tryTitle.includes(`合计 ${price} 金币`)) fail('tryOn', `${name} 试穿合计不符：${info.tryTitle}`)
      if (!info.child || info.child.itemId !== id) fail('tryOn', `${name} 场景子对象缺失：${JSON.stringify(info.child)}`)
      if (info.child && info.child.meshes < 1) fail('tryOn', `${name} 无网格`)
      try {
        const bytes = await shot(page, heroLocator, path.join(SHOTS, `${tag}-tryon-${id}.jpg`))
        tryOn[id] = { ok: checkOk, slot, price, locked: true, meshes: info.child?.meshes ?? null, bytes }
      } catch (error) {
        fail('tryOn', `${name} 试穿截图失败：${error.message}`)
        tryOn[id] = { ok: checkOk, slot, price, locked: true, meshes: info.child?.meshes ?? null, bytes: 0 }
      }
      // 成就待定件：点「全部购买」应被拒绝，不扣币、不入库、不穿戴
      if (['cw3-hat-feather', 'cw3-clip-oracle', 'cw3-mask-scale', 'cw3-back-seedbag', 'cw3-tool-gavel'].includes(id)) {
        const before = await readUser(page)
        await page.evaluate(() => document.querySelector('.partner-trybar-btn')?.click())
        await sleep(300)
        const after = await readUser(page)
        const blocked = !after.owned.includes(id) && after.coins === before.coins && after.layers[slot] !== id
        result.checks.lockedBuyBlocked = { ...(result.checks.lockedBuyBlocked || {}), [id]: { beforeCoins: before.coins, afterCoins: after.coins, owned: after.owned.includes(id), ok: blocked } }
        if (!blocked) fail('locked', `成就待定件不应可购买/入库：${id} ${JSON.stringify(after)}`)
      }
      const cancelled = await page.evaluate(() => {
        const btn = document.querySelector('.partner-trybar-cancel')
        if (!btn) return false
        btn.click()
        return true
      })
      if (cancelled) {
        await page.waitForFunction(() => !document.querySelector('.partner-trybar'), null, { timeout: 3000 }).catch(() => {})
      }
      await sleep(40)
    }
    result.checks.tryOn = tryOn
    result.checks.tryOnCount = Object.keys(tryOn).length
    await seed(page, baseLayers, baseOwned, 1000)
    await waitHeroLook(page, baseLayers)

    // 头像静态资源可在浏览器解码（9 件头部 × 6 = 54 张）
    const avatarItems = ALL.filter((item) => !['back', 'tool'].includes(item.slot))
    const avatarProbe = await page.evaluate(async (items) => {
      const jobs = []
      for (const item of items) {
        for (const size of [36, 48, 64]) {
          for (const [suffix, mul] of [['', 1], ['@2x', 2]]) {
            const url = `/static/xingya-wearables-b${item.batch}/avatars/${item.id}-${size}${suffix}.png`
            jobs.push(new Promise((resolve) => {
              const img = new Image()
              img.onload = () => resolve({ url, ok: img.naturalWidth === size * mul && img.naturalHeight === size * mul, w: img.naturalWidth })
              img.onerror = () => resolve({ url, ok: false, w: 0 })
              img.src = url
            }))
          }
        }
      }
      const out = await Promise.all(jobs)
      return { total: out.length, bad: out.filter((item) => !item.ok) }
    }, avatarItems)
    result.checks.avatars = { total: avatarProbe.total, bad: avatarProbe.bad.slice(0, 5), ok: avatarProbe.bad.length === 0 && avatarProbe.total === 54 }
    if (avatarProbe.bad.length || avatarProbe.total !== 54) fail('avatars', `头像解码异常：total=${avatarProbe.total} bad=${JSON.stringify(avatarProbe.bad.slice(0, 5))}`)

    // ===== 3. 重点组合场景校验 + 截图 =====
    const comboResults = []
    for (const combo of COMBOS) {
      try {
        const res = await setSceneLook(page, combo.look)
        const reasons = []
        for (const slot of combo.expect) {
          const child = res.children[slot]
          const isCoat = String(combo.look[slot] || '').startsWith('b7-coat-')
          const ok = Boolean(child && child.itemId === combo.look[slot] && res.look[slot] === combo.look[slot] && child.visible && (isCoat ? child.meshes === 0 : child.meshes >= 1))
          if (!ok) reasons.push(`${slot} 应=${combo.look[slot]} 实=${res.look[slot] || ''}/${child && child.itemId}/${child && child.meshes}`)
        }
        for (const slot of combo.absent) {
          if (res.look[slot] || res.children[slot]) reasons.push(`${slot} 应隐藏 实=${res.look[slot] || res.children[slot]?.itemId}`)
        }
        await shot(page, heroLocator, path.join(SHOTS, `${tag}-combo-${combo.name}.jpg`))
        comboResults.push({ name: combo.name, ok: reasons.length === 0, reasons })
        if (reasons.length) fail('combo', `${combo.name}: ${reasons.join('; ')}`)
      } catch (error) {
        comboResults.push({ name: combo.name, ok: false, reasons: [error.message] })
        fail('combo', `${combo.name} 异常：${error.message}`)
      }
    }
    result.checks.combos = comboResults

    // ===== 4. 旧批次回归（场景层） =====
    const oldHeadwear = []
    for (const id of OLD_HEADWEAR) {
      const res = await setSceneLook(page, { top: 'history-robe', headwear: id, hairColor: 'hc-violet' })
      const child = res.children.headwear
      const ok = Boolean(child && child.itemId === id && child.meshes > 0) && res.dbg.hairColor === 'hc-violet' && res.dbg.sproutVisible === false && res.dbg.hairVisible === (id !== 'helm-diver') && res.dbg.hairHidden === (id === 'helm-diver')
      oldHeadwear.push({ id, ok })
      if (!ok) fail('oldHeadwear', JSON.stringify({ id, child, dbg: res.dbg }))
    }
    result.checks.oldHeadwear = { pass: oldHeadwear.filter((x) => x.ok).length, total: oldHeadwear.length }

    const oldAccessories = []
    for (const [id, slot] of OLD_ACCESSORIES) {
      const res = await setSceneLook(page, { top: 'history-robe', [slot]: id, hairColor: 'hc-honey' })
      const child = res.children[slot]
      const ok = Boolean(child && child.itemId === id && child.meshes > 0) && res.look[slot] === id && res.dbg.hairColor === 'hc-honey' && res.dbg.hairHidden === false
      oldAccessories.push({ id, slot, ok })
      if (!ok) fail('oldAccessories', JSON.stringify({ id, slot, child, look: res.look[slot] }))
    }
    result.checks.oldAccessories = { pass: oldAccessories.filter((x) => x.ok).length, total: oldAccessories.length }

    const oldLower = []
    for (const [id, slot] of OLD_LOWER) {
      const res = await setSceneLook(page, { top: 'history-robe', [slot]: id })
      const child = res.children[slot]
      const ok = Boolean(child && child.itemId === id && child.meshes > 0) && res.look[slot] === id
      oldLower.push({ id, slot, ok })
      if (!ok) fail('oldLower', JSON.stringify({ id, slot, child, look: res.look[slot] }))
    }
    result.checks.oldLower = { pass: oldLower.filter((x) => x.ok).length, total: oldLower.length }

    const oldHair = []
    for (const id of HAIR_COLORS) {
      const res = await setSceneLook(page, { top: 'history-robe', hairColor: id })
      const ok = res.dbg.hairColor === id && res.dbg.hairVisible === true && res.dbg.hairHidden === false
      oldHair.push({ id, ok })
      if (!ok) fail('oldHairColors', JSON.stringify({ id, dbg: res.dbg }))
    }
    result.checks.oldHairColors = { pass: oldHair.filter((x) => x.ok).length, total: oldHair.length }

    const oldB2 = []
    for (const [id, slot] of OLD_B2) {
      const res = await setSceneLook(page, { top: 'history-robe', [slot]: id })
      const child = res.children[slot]
      const ok = Boolean(child && child.itemId === id && child.meshes > 0 && child.visible) && res.look[slot] === id
      oldB2.push({ id, slot, ok })
      if (!ok) fail('oldB2', JSON.stringify({ id, slot, child, look: res.look[slot] }))
    }
    result.checks.oldB2 = { pass: oldB2.filter((x) => x.ok).length, total: oldB2.length }

    const oldApparel = []
    for (const [id, slot, empty] of OLD_APPAREL) {
      const look = slot === 'top' ? { top: id } : { top: 'history-robe', [slot]: id }
      const res = await setSceneLook(page, look)
      const child = res.children[slot]
      const ok = Boolean(child && child.itemId === id && child.visible && res.look[slot] === id && (empty ? child.meshes === 0 : child.meshes > 0))
      oldApparel.push({ id, slot, ok })
      if (!ok) fail('oldApparel', JSON.stringify({ id, slot, child, look: res.look[slot] }))
    }
    result.checks.oldApparel = { pass: oldApparel.filter((x) => x.ok).length, total: oldApparel.length }

    // ===== 5. 商店行 =====
    await page.goto(`${BASE}/#/pages/profile/profile`, { waitUntil: 'commit', timeout: 30000 })
    await page.reload({ waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.shop-entry')), null, { timeout: 40000 })
    await seed(page, { top: 'history-robe', hairColor: 'hc-ink' }, ['history-robe', 'hc-ink'], 1000)
    await page.locator('.shop-entry').click()
    await page.waitForFunction(() => Boolean(document.querySelector('.shop-layer')), null, { timeout: 8000 })
    await sleep(500)
    const shop = await page.evaluate(() => [...document.querySelectorAll('.shop-slot-group')].map((group) => ({
      name: (group.querySelector('.shop-slot-name')?.textContent || '').trim(),
      rows: [...group.querySelectorAll('.shop-row')].map((row) => ({
        name: (row.querySelector('.shop-row-name')?.textContent || '').trim(),
        price: (row.querySelector('.shop-row-price-num')?.textContent || '').trim(),
        btn: (row.querySelector('.shop-btn-state')?.textContent || '').trim()
      }))
    })))
    result.checks.shopGroups = shop.map((group) => `${group.name}:${group.rows.length}`)
    const shopRows = {}
    const shopNames = new Set(shop.flatMap((group) => group.rows.map((row) => row.name)))
    for (const item of ALL) {
      const { id, name, price, groupName } = item
      const group = shop.find((entry) => entry.name === groupName)
      const row = group && group.rows.find((entry) => entry.name === name)
      if (!row) { fail('shop', `${id}/${name} 未出现在商店「${groupName}」分组`); continue }
      if (price === 0) {
        // 0 价成就待定件按现有商店 UI 不显示金币价格，只显示「成就待定」状态（目录 price 仍为 0，单测覆盖）
        if (row.price !== '') fail('shop', `${name} 0 价成就待定行不应显示金币价格，实际 ${row.price}`)
      } else if (row.price !== String(price)) fail('shop', `${name} 价格应为 ${price}，实际 ${row.price}`)
      if (row.btn !== '成就待定') fail('shop', `${name} 按钮应为 成就待定，实际 ${row.btn}`)
      const rowLocator = page.locator('.shop-slot-group').filter({ has: page.locator('.shop-slot-name', { hasText: new RegExp(`^${groupName}$`) }) })
        .locator('.shop-row').filter({ has: page.locator('.shop-row-name', { hasText: new RegExp(`^${name}$`) }) }).first()
      try {
        await rowLocator.scrollIntoViewIfNeeded({ timeout: 6000 })
        await sleep(80)
        const bytes = await shot(page, rowLocator, path.join(SHOTS, `${tag}-shop-${id}.jpg`), 64)
        shopRows[id] = { name, price: row.price, btn: row.btn, bytes }
      } catch (error) {
        fail('shop', `${name} 商店截图失败：${error.message}`)
      }
    }
    result.checks.shopRows = shopRows
    // 旧批次商店回归抽样：旧 8 头饰之一、cw2 发夹、apparel 上衣、旧裤鞋仍可售
    for (const [name, groupName, price, btn] of [
      ['小纸船航海帽', '头饰', '260', '购买'],
      ['东方红卫星发夹', '发夹', '200', '成就待定'],
      ['云纹研学衣', '上衣', '190', '购买'],
      ['帆布鞋', '鞋', '120', '购买']
    ]) {
      const group = shop.find((entry) => entry.name === groupName)
      const row = group && group.rows.find((entry) => entry.name === name)
      if (!row) { fail('shopOld', `${name} 未出现在商店「${groupName}」分组`); continue }
      if (row.price !== price || row.btn !== btn) fail('shopOld', `${name} 价格/按钮应为 ${price}/${btn}，实际 ${row.price}/${row.btn}`)
    }
    // 点击成就待定件：不扣币/不入库/不穿戴（新批考拉帽）
    {
      const before = await readUser(page)
      const row = page.locator('.shop-slot-group').filter({ has: page.locator('.shop-slot-name', { hasText: /^头饰$/ }) })
        .locator('.shop-row').filter({ has: page.locator('.shop-row-name', { hasText: /^灰羽侧戴头饰$/ }) }).first()
      await row.scrollIntoViewIfNeeded()
      await row.locator('.shop-btn').click({ timeout: 5000 })
      await sleep(300)
      const after = await readUser(page)
      const ok = after.coins === before.coins && !after.owned.includes('cw3-hat-feather') && after.layers.headwear !== 'cw3-hat-feather'
      result.checks.shopLockedTap = { ok, beforeCoins: before.coins, afterCoins: after.coins }
      if (!ok) fail('shop', `点击成就待定件不应扣币/入库/穿戴：${JSON.stringify(after)}`)
    }
    await page.screenshot({ path: path.join(SHOTS, `${tag}-shop-overlay.jpg`), type: 'jpeg', quality: 60, timeout: 20000 }).catch(() => {})

    // ===== 6. 答题页头像快照 =====
    const quizLayers = {
      top: 'b7-coat-orbit', bottom: 'b7-bottom-side-track', shoes: 'b7-shoe-high-canvas',
      back: 'cw3-back-seedbag', tool: 'cw3-tool-gavel',
      headwear: 'cw3-hat-feather', glasses: 'b6-glass-bolt', hairClip: 'cw3-clip-oracle', ear: 'cw3-ear-shell',
      mask: 'cw3-mask-scale', iris: 'b6-iris-galaxy', hairColor: 'hc-ink'
    }
    const quizOwned = [
      'history-robe', 'hc-ink', 'b7-coat-orbit', 'b7-bottom-side-track', 'b7-shoe-high-canvas',
      'cw3-back-seedbag', 'cw3-tool-gavel', 'cw3-hat-feather', 'b6-glass-bolt',
      'cw3-clip-oracle', 'cw3-clip-letter', 'cw3-ear-shell', 'cw3-mask-scale', 'b6-iris-galaxy'
    ]
    await seed(page, quizLayers, quizOwned, 1000)
    await page.evaluate(() => { try { window.__scene.dispose() } catch (error) {} })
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
    await page.waitForFunction(() => Boolean(document.querySelector('.companion-mascot .xt-img')), null, { timeout: 120000 }).catch(() => {})
    await page.waitForFunction(() => {
      const el = document.querySelector('.companion-mascot .xt-img')
      if (!el) return false
      const div = el.querySelector('div')
      const inner = el.querySelector('img')
      const bg = (div && div.style && div.style.backgroundImage) || ''
      const src = (inner && inner.src) || ''
      return bg.includes('data:image') || src.startsWith('data:image')
    }, null, { timeout: 90000 }).catch(() => {})
    const mascotA = await readMascot()
    const storedVersion = await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i)
        const value = localStorage.getItem(key) || ''
        if (value.includes('r8-collectible-wearables-b3')) return { key, hit: true }
      }
      return { key: '', hit: false }
    })
    await sleep(250)
    await page.locator('.companion-mascot').first().screenshot({ path: path.join(SHOTS, `${tag}-quiz-avatar-a.jpg`), type: 'jpeg', quality: 75, scale: 'css', timeout: 20000 }).catch(() => {})
    // 换新发夹：快照缓存键应失效重绘
    await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      user.companionOutfits.layers = { ...(user.companionOutfits.layers || {}), hairClip: 'cw3-clip-letter' }
      if (typeof user.saveToStorage === 'function') user.saveToStorage()
    })
    let mascotB = mascotA
    let changed = false
    const quizStart = Date.now()
    while (Date.now() - quizStart < 60000) {
      mascotB = await readMascot()
      if (mascotB && mascotB.includes('data:image') && mascotB !== mascotA) { changed = true; break }
      await sleep(150)
    }
    await page.locator('.companion-mascot').first().screenshot({ path: path.join(SHOTS, `${tag}-quiz-avatar-b.jpg`), type: 'jpeg', quality: 75, scale: 'css', timeout: 20000 }).catch(() => {})
    await page.screenshot({ path: path.join(SHOTS, `${tag}-quiz-page.jpg`), type: 'jpeg', quality: 55, timeout: 20000 }).catch(() => {})
    result.checks.quizAvatar = {
      hasA: mascotA.includes('data:image'), changed,
      aLen: mascotA.length, bLen: mascotB.length,
      renderVersionInStorage: storedVersion.hit
    }
    if (!mascotA.includes('data:image')) {
      await page.screenshot({ path: path.join(SHOTS, `${tag}-quiz-debug.png`), timeout: 20000 }).catch(() => {})
      fail('quizAvatar', `答题页头像未生成新形象快照：${await page.evaluate(() => document.body.innerText.slice(0, 160))}`)
    }
    if (!changed) fail('quizAvatar', '换发夹后答题页头像快照未失效重绘')
    if (!storedVersion.hit) fail('quizAvatar', '本地快照缓存未带 r8-collectible-wearables-b3 渲染版本')
  } catch (error) {
    fail('script', error.stack || String(error))
  } finally {
    await ctx.close()
  }
  return result
}

const VIEWPORTS = [
  { name: '430x932', width: 430, height: 932 },
  { name: '375x812', width: 375, height: 812 }
]
const DPRS = [2, 3]
const server = await startServer()
const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: LAUNCH_ARGS })
const output = { startedAt: new Date().toISOString(), viewports: [], failures: [], summary: {} }
try {
  const only = (process.env.ONLY_CTX || '').split(',').filter(Boolean)
  const jobs = []
  for (const viewport of VIEWPORTS) {
    for (const dpr of DPRS) {
      const tag = `${viewport.name}-dpr${dpr}`
      if (only.length && !only.includes(tag)) continue
      jobs.push([viewport, dpr])
    }
  }
  // 2 个视口并行，降低 4 组合总耗时；每个 context 独立 storage/DPR，服务与浏览器共享。
  for (let i = 0; i < jobs.length; i += 2) {
    const batch = jobs.slice(i, i + 2)
    const results = await Promise.all(batch.map(([viewport, dpr]) => runContext(browser, viewport, dpr)))
    for (const res of results) {
      output.viewports.push(res)
      output.failures.push(...res.failures.map((item) => `[${res.tag}] ${item}`))
      console.log(`[${res.tag}] failures=${res.failures.length} consoleErrors=${res.consoleErrors.length} failedRequests=${res.failedRequests.length} tryOn=${res.checks.tryOnCount || 0}`)
      for (const failure of res.failures.slice(0, 20)) console.log(`  FAIL [${res.tag}] ${failure}`)
    }
  }
} finally {
  await browser.close()
  server.kill()
}
const resultPath = path.join(__dirname, 'collectible-b3-results.json')
if (process.env.MERGE_RESULTS) {
  try {
    const prev = JSON.parse(fs.readFileSync(resultPath, 'utf8'))
    if (prev && Array.isArray(prev.viewports)) {
      const byTag = new Map(prev.viewports.map((entry) => [entry.tag, entry]))
      for (const entry of output.viewports) byTag.set(entry.tag, entry)
      const order = ['430x932-dpr2', '430x932-dpr3', '375x812-dpr2', '375x812-dpr3']
      output.viewports = order.map((tag) => byTag.get(tag)).filter(Boolean)
      output.startedAt = prev.startedAt || output.startedAt
      output.failures = output.viewports.flatMap((entry) => entry.failures.map((item) => `[${entry.tag}] ${item}`))
    }
  } catch (error) { /* 首次运行无旧结果 */ }
}
output.finishedAt = new Date().toISOString()
output.ok = output.failures.length === 0 && output.viewports.every((v) => v.consoleErrors.length === 0 && v.failedRequests.length === 0)
const totalChecks = (res) => {
  const tryOns = Object.values(res.checks.tryOn || {})
  return {
    tryOn: tryOns.length,
    tryOnPass: tryOns.filter((x) => x.ok).length,
    shopRows: Object.keys(res.checks.shopRows || {}).length,
    avatarsBad: res.checks.avatars?.bad?.length ?? -1,
    combos: res.checks.combos?.length || 0,
    combosPass: (res.checks.combos || []).filter((x) => x.ok).length,
    oldHeadwear: `${res.checks.oldHeadwear?.pass || 0}/${res.checks.oldHeadwear?.total || 0}`,
    oldAccessories: `${res.checks.oldAccessories?.pass || 0}/${res.checks.oldAccessories?.total || 0}`,
    oldLower: `${res.checks.oldLower?.pass || 0}/${res.checks.oldLower?.total || 0}`,
    oldHairColors: `${res.checks.oldHairColors?.pass || 0}/${res.checks.oldHairColors?.total || 0}`,
    oldB2: `${res.checks.oldB2?.pass || 0}/${res.checks.oldB2?.total || 0}`,
    oldApparel: `${res.checks.oldApparel?.pass || 0}/${res.checks.oldApparel?.total || 0}`,
    quizAvatar: res.checks.quizAvatar
  }
}
output.summary = Object.fromEntries(output.viewports.map((res) => [res.tag, totalChecks(res)]))
fs.writeFileSync(resultPath, JSON.stringify(output, null, 2))
console.log(`RESULT ok=${output.ok} failures=${output.failures.length} contexts=${output.viewports.length} shots=${fs.readdirSync(SHOTS).length}`)
for (const failure of output.failures.slice(0, 40)) console.log('FAIL', failure)
for (const res of output.viewports) {
  if (res.consoleErrors.length) console.log(`CONSOLE ${res.tag}`, res.consoleErrors.slice(0, 8))
  if (res.failedRequests.length) console.log(`REQ ${res.tag}`, res.failedRequests.slice(0, 8))
}
process.exit(output.ok ? 0 : 1)
