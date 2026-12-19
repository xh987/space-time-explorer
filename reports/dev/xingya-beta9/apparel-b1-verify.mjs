/**
 * 头面部 18 件（xingya-apparel-head-b1）+ 身体足部 18 件（xingya-apparel-body-b1）浏览器验收。
 * 430×932 / 375×812 × DPR2 / DPR3（4 组）：
 * - 伙伴页角色货架：36 件上架、名称/状态（头面部成就待定、身体足部金币价）
 * - 36 件逐件点选试穿：主舞台 look + 子对象/网格数 + 试穿条合计 + 截图（${tag}-tryon-${id}.jpg）
 * - 锁定件试穿后购买被拒；身体上衣金币购买成功扣款入库
 * - 商店（个人页）：36 行名称/价格/按钮 + 逐行截图（${tag}-shop-${id}.jpg），锁定件点击不扣款
 * - 头像：18 件 36/48/64/@2x 图片可在浏览器解码；答题页头像快照（新头部+身体全搭配）生成、
 *   含 renderVersion 缓存键、换发夹后失效重绘 + 截图
 * - 重点组合截图：6 上衣 UV 图案/接缝、短裤+低帮、长裤+低帮、长裤+高帮/短靴、面具隐藏发夹、潜水盔清件
 * - 旧批次回归：8 头饰 / 20 配饰 / 8 裤鞋 / 8 发色 / B2 12 件 / 关键互斥
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const SHOTS = path.join(__dirname, 'apparel-b1-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const PORT = 8913
const BASE = `http://127.0.0.1:${PORT}`
const SITE = path.join(ROOT, 'dist/build/h5')
const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']

const HEADS = [
  ['ah1-hat-crane', '纸鹤侧戴小帽', 'headwear', 180, '头饰'],
  ['ah1-hat-windmill', '四叶风车小帽', 'headwear', 180, '头饰'],
  ['ah1-hat-strawberry', '草莓甜心小帽', 'headwear', 180, '头饰'],
  ['ah1-hat-acorn', '圆顶橡果小帽', 'headwear', 180, '头饰'],
  ['ah1-hat-teapot', '暖暖小茶壶帽', 'headwear', 180, '头饰'],
  ['ah1-hat-kite', '菱格风筝小帽', 'headwear', 180, '头饰'],
  ['ah1-glass-hex', '蜂巢六边镜', 'glasses', 220, '眼镜'],
  ['ah1-glass-browline', '复古眉线半框镜', 'glasses', 220, '眼镜'],
  ['ah1-glass-rimless', '轻量无框椭圆镜', 'glasses', 220, '眼镜'],
  ['ah1-glass-shutter', '圆钝百叶镜', 'glasses', 220, '眼镜'],
  ['ah1-clip-music', '音符发夹', 'hairClip', 160, '发夹'],
  ['ah1-clip-bow', '圆角蝴蝶结发夹', 'hairClip', 160, '发夹'],
  ['ah1-clip-daisy', '小雏菊发夹', 'hairClip', 160, '发夹'],
  ['ah1-clip-pearl', '三珍珠发夹', 'hairClip', 160, '发夹'],
  ['ah1-clip-key', '小圆钥匙发夹', 'hairClip', 160, '发夹'],
  ['ah1-clip-brush', '小画笔画夹', 'hairClip', 160, '发夹'],
  ['ah1-ear-cherry', '樱桃耳坠', 'ear', 170, '耳饰'],
  ['ah1-ear-bell', '圆铃耳坠', 'ear', 160, '耳饰']
]
const BODY = [
  ['b7-coat-cloud', '云纹研学衣', 'top', 190, '上衣'],
  ['b7-coat-orbit', '星轨探索衣', 'top', 210, '上衣'],
  ['b7-coat-wave', '海浪考察衣', 'top', 200, '上衣'],
  ['b7-coat-leaf', '叶脉自然衣', 'top', 190, '上衣'],
  ['b7-coat-atom', '原子实验衣', 'top', 220, '上衣'],
  ['b7-coat-sun', '暖阳骑行衣', 'top', 200, '上衣'],
  ['b7-bottom-wide-denim', '宽腿牛仔裤', 'bottom', 200, '下衣'],
  ['b7-bottom-side-track', '星条运动裤', 'bottom', 180, '下衣'],
  ['b7-bottom-corduroy', '灯芯绒直筒裤', 'bottom', 190, '下衣'],
  ['b7-bottom-winter-cargo', '御寒工装裤', 'bottom', 220, '下衣'],
  ['b7-shoe-mary-jane', '星扣玛丽珍', 'shoes', 160, '鞋'],
  ['b7-shoe-high-canvas', '高帮星纹帆布鞋', 'shoes', 170, '鞋'],
  ['b7-shoe-loafer', '复古乐福鞋', 'shoes', 180, '鞋'],
  ['b7-shoe-trail', '山野登山短靴', 'shoes', 210, '鞋'],
  ['b7-back-orbit-pack', '星轨探索包', 'back', 360, '背饰'],
  ['b7-back-cloud-cape', '云朵短斗篷', 'back', 340, '背饰'],
  ['b7-tool-star-chart', '星图卷轴', 'tool', 150, '手持'],
  ['b7-tool-field-lens', '山野观察镜', 'tool', 160, '手持']
]
const ALL = [...HEADS.map((row) => ({ locked: true, row })), ...BODY.map((row) => ({ locked: false, row }))]

const OLD_HEADWEAR = ['hat-paper-boat', 'hat-magnifier', 'hat-hourglass', 'hat-rain-cloud', 'helm-diver', 'hat-rocket', 'hat-lighthouse', 'hat-moon-cradle']
const OLD_ACCESSORIES = [
  ['b6-hat-antenna', 'headwear'], ['b6-hat-perfect-orbit', 'headwear'], ['b6-glass-bolt', 'glasses'],
  ['b6-mask-lucky-star', 'mask'], ['b6-badge-perfect-star', 'badge'], ['b6-tool-pencil', 'tool'],
  ['b6-hat-open-book', 'headwear'], ['b6-hat-planet-phone', 'headwear'], ['b6-glass-heart', 'glasses'],
  ['b6-glass-check-visor', 'glasses'], ['b6-mask-check-blush', 'mask'], ['b6-mask-rainbow', 'mask'],
  ['b6-glass-monocle', 'glasses'], ['b6-glass-cat-eye', 'glasses'], ['b6-mask-fox', 'mask'],
  ['b6-mask-moon-blindfold', 'mask'], ['b6-mask-peacock', 'mask'], ['b6-mask-meteor-tear', 'mask'],
  ['b6-iris-galaxy', 'iris'], ['b6-iris-amber-cat', 'iris']
]
const OLD_LOWER = [
  ['bot-pants', 'bottom'], ['bot-cargo', 'bottom'], ['b7-bottom-cloud-jogger', 'bottom'], ['b7-bottom-star-shorts', 'bottom'],
  ['shoe-sneaker', 'shoes'], ['shoe-boot', 'shoes'], ['shoe-tall', 'shoes'], ['b7-shoe-orbit-runner', 'shoes']
]
const OLD_B2 = [
  ['cw2-hat-nest', 'headwear'], ['cw2-hat-fox', 'headwear'],
  ['cw2-clip-satellite', 'hairClip'], ['cw2-clip-constitution', 'hairClip'],
  ['cw2-clip-molecule', 'hairClip'], ['cw2-clip-coin', 'hairClip'],
  ['cw2-ear-leaf', 'ear'], ['cw2-ear-crystal', 'ear'],
  ['cw2-mask-butterfly', 'mask'], ['cw2-back-yarn', 'back'],
  ['cw2-tool-compass', 'tool'], ['cw2-tool-sand', 'tool']
]
const HAIR_COLORS = ['hc-ink', 'hc-chestnut', 'hc-honey', 'hc-mint', 'hc-silver', 'hc-flame', 'hc-mist', 'hc-violet']

const COMBOS = [
  {
    name: 'full-new-outfit',
    look: {
      top: 'b7-coat-orbit', bottom: 'b7-bottom-side-track', shoes: 'b7-shoe-high-canvas',
      back: 'b7-back-orbit-pack', tool: 'b7-tool-star-chart',
      headwear: 'ah1-hat-crane', glasses: 'ah1-glass-hex', hairClip: 'ah1-clip-music', ear: 'ah1-ear-cherry',
      iris: 'b6-iris-galaxy', hairColor: 'hc-ink'
    },
    expect: ['top', 'bottom', 'shoes', 'back', 'tool', 'headwear', 'glasses', 'hairClip', 'ear', 'iris'],
    absent: []
  },
  {
    name: 'coat-cloud-wide-denim-sneaker',
    look: { top: 'b7-coat-cloud', bottom: 'b7-bottom-wide-denim', shoes: 'shoe-sneaker' },
    expect: ['top', 'bottom', 'shoes'], absent: []
  },
  {
    name: 'coat-wave-side-track-high-canvas',
    look: { top: 'b7-coat-wave', bottom: 'b7-bottom-side-track', shoes: 'b7-shoe-high-canvas' },
    expect: ['top', 'bottom', 'shoes'], absent: []
  },
  {
    name: 'coat-atom-corduroy-loafer',
    look: { top: 'b7-coat-atom', bottom: 'b7-bottom-corduroy', shoes: 'b7-shoe-loafer' },
    expect: ['top', 'bottom', 'shoes'], absent: []
  },
  {
    name: 'shorts-mary-jane',
    look: { top: 'b7-coat-orbit', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-mary-jane' },
    expect: ['top', 'bottom', 'shoes'], absent: []
  },
  {
    name: 'shorts-trail-boot',
    look: { top: 'b7-coat-sun', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-trail' },
    expect: ['top', 'bottom', 'shoes'], absent: []
  },
  {
    name: 'cargo-trail-boot',
    look: { top: 'b7-coat-leaf', bottom: 'b7-bottom-winter-cargo', shoes: 'b7-shoe-trail' },
    expect: ['top', 'bottom', 'shoes'], absent: []
  },
  {
    name: 'mask-hides-clip',
    look: { top: 'history-robe', headwear: 'ah1-hat-kite', hairClip: 'ah1-clip-daisy', mask: 'cw2-mask-butterfly' },
    expect: ['headwear', 'mask'], absent: ['hairClip']
  },
  {
    name: 'diver-clears-ah1',
    look: { top: 'history-robe', headwear: 'helm-diver', glasses: 'ah1-glass-hex', ear: 'ah1-ear-bell', hairClip: 'ah1-clip-bow', mask: 'cw2-mask-butterfly' },
    expect: ['headwear'], absent: ['glasses', 'ear', 'hairClip', 'mask']
  },
  {
    name: 'back-tool-cloud-cape-lens',
    look: { top: 'b7-coat-cloud', bottom: 'b7-bottom-wide-denim', shoes: 'b7-shoe-loafer', back: 'b7-back-cloud-cape', tool: 'b7-tool-field-lens' },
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
  await locator.screenshot({ path: file, type: 'jpeg', quality, scale: 'css', timeout: 8000 })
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
    for (const { locked, row: [id, name, , price, groupName] } of ALL) {
      const row = rowOf(groupName)
      const chip = row && row.chips.find((entry) => entry.name === name)
      if (!chip) { fail('shelf', `${id}/${name} 未上架在「${groupName}」行`); continue }
      const expectedState = locked ? '成就待定' : `${price} 金币`
      if (chip.state !== expectedState) fail('shelf', `${id}/${name} 状态应为 ${expectedState}，实际 ${chip.state}`)
      if (!chip.thumb || !chip.thumb.includes(`/static/xingya-thumbs/${id}.webp`)) fail('shelf', `${id}/${name} 缩略图路径异常：${chip.thumb}`)
    }
    const hairRow = rowOf('发色')
    if (!hairRow || hairRow.chips.length !== 8) fail('shelf', `发色行应仍为 8 件：${hairRow && hairRow.chips.length}`)
    for (const legacy of ['小纸船航海帽', '探索放大镜', '时光沙漏帽', '积雨云小帽', '深海潜水盔', '冲刺火箭帽', '领航灯塔帽', '月牙摇篮帽']) {
      if (!rowOf('头饰')?.chips.some((chip) => chip.name === legacy)) fail('shelf', `旧头饰 ${legacy} 不在头饰行`)
    }

    // ===== 2. 36 件逐件试穿 + 场景校验 + 截图 =====
    const tryOn = {}
    for (const { locked, row: [id, name, slot, price] } of ALL) {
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
        continue
      }
      const ok = await waitHeroLook(page, { [slot]: id }, 12000)
      const info = await page.evaluate(([chipName, expectedSlot, expectedId]) => {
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
          child: child ? { itemId: child.userData.itemId || '', meshes, visible: child.visible } : null,
          expectedId
        }
      }, [name, slot, id])
      const isCoat = id.startsWith('b7-coat-')
      const expectedState = locked ? '试穿中 · 成就待定' : `试穿中 · ${price} 金币`
      const childOk = Boolean(info.child && info.child.itemId === id && (isCoat ? info.child.meshes === 0 : info.child.meshes > 0) && info.child.visible)
      const checkOk = ok && info.trying && info.state === expectedState && info.tryTitle.includes(`合计 ${price} 金币`) && info.look === id && childOk
      if (!ok) fail('tryOn', `${name} 试穿未作用到主舞台`)
      if (!info.trying || info.state !== expectedState) fail('tryOn', `${name} 试穿态异常：${JSON.stringify(info)}`)
      if (!info.tryTitle.includes(`合计 ${price} 金币`)) fail('tryOn', `${name} 试穿合计不符：${info.tryTitle}`)
      if (!info.child || info.child.itemId !== id) fail('tryOn', `${name} 场景子对象缺失：${JSON.stringify(info.child)}`)
      if (isCoat && info.child && info.child.meshes !== 0) fail('tryOn', `${name} UV-only 上衣不应生成网格：${info.child.meshes}`)
      if (!isCoat && info.child && info.child.meshes < 1) fail('tryOn', `${name} 无网格`)
      try {
        const bytes = await shot(page, heroLocator, path.join(SHOTS, `${tag}-tryon-${id}.jpg`))
        tryOn[id] = { ok: checkOk, slot, price, locked, meshes: info.child?.meshes ?? null, bytes }
      } catch (error) {
        fail('tryOn', `${name} 试穿截图失败：${error.message}`)
        tryOn[id] = { ok: checkOk, slot, price, locked, meshes: info.child?.meshes ?? null, bytes: 0 }
      }
      // 锁定件：点「全部购买」应被拒绝，不扣币、不入库、不穿戴
      if (id === 'ah1-hat-crane') {
        const before = await readUser(page)
        await page.evaluate(() => document.querySelector('.partner-trybar-btn')?.click())
        await sleep(300)
        const after = await readUser(page)
        const blocked = !after.owned.includes(id) && after.coins === before.coins && after.layers[slot] !== id
        result.checks.lockedBuyBlocked = { beforeCoins: before.coins, afterCoins: after.coins, owned: after.owned.includes(id), ok: blocked }
        if (!blocked) fail('locked', `成就待定件不应可购买/入库：${JSON.stringify(after)}`)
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

    // 可购买身体上衣：试穿 + 全部购买成功扣款入库
    await seed(page, baseLayers, baseOwned, 1000)
    await waitHeroLook(page, baseLayers)
    {
      const name = '云纹研学衣'
      await page.evaluate((chipName) => {
        const el = [...document.querySelectorAll('.partner-chip')].find((node) => (node.querySelector('.partner-chip-name')?.textContent || '').trim() === chipName)
        if (el) el.click()
      }, name)
      await waitHeroLook(page, { top: 'b7-coat-cloud' }, 12000)
      const before = await readUser(page)
      await page.evaluate(() => document.querySelector('.partner-trybar-btn')?.click())
      await sleep(400)
      const after = await readUser(page)
      const bought = after.coins === before.coins - 190 && after.owned.includes('b7-coat-cloud') && after.layers.top === 'b7-coat-cloud'
      result.checks.buyBodyCoat = { beforeCoins: before.coins, afterCoins: after.coins, owned: after.owned.includes('b7-coat-cloud'), worn: after.layers.top === 'b7-coat-cloud', ok: bought }
      if (!bought) fail('buy', `身体上衣应可购买并穿戴：${JSON.stringify(after)}`)
      await page.screenshot({ path: path.join(SHOTS, `${tag}-companion-bought.jpg`), type: 'jpeg', quality: 60, timeout: 8000 }).catch(() => {})
    }
    await seed(page, baseLayers, baseOwned, 1000)
    await waitHeroLook(page, baseLayers)

    // 头像静态资源可在浏览器解码（18×6）
    const avatarProbe = await page.evaluate(async (ids) => {
      const jobs = []
      for (const id of ids) {
        for (const size of [36, 48, 64]) {
          for (const [suffix, mul] of [['', 1], ['@2x', 4]]) {
            const url = `/static/xingya-apparel-head-b1/avatars/${id}-${size}${suffix}.png`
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
    }, HEADS.map(([id]) => id))
    result.checks.avatars = { total: avatarProbe.total, bad: avatarProbe.bad.slice(0, 5), ok: avatarProbe.bad.length === 0 }
    if (avatarProbe.bad.length) fail('avatars', `头像解码异常：${JSON.stringify(avatarProbe.bad.slice(0, 5))}`)

    // ===== 3. 重点组合场景校验 + 截图 =====
    const comboResults = []
    for (const combo of COMBOS) {
      try {
        const res = await setSceneLook(page, combo.look)
        const reasons = []
        for (const slot of combo.expect) {
          const child = res.children[slot]
          const isCoat = String(combo.look[slot] || '').startsWith('b7-coat-')
          const wantMeshes = (slot === 'top' || slot === 'bottom' || slot === 'shoes' || slot === 'back' || slot === 'tool' || slot === 'headwear' || slot === 'hairClip' || slot === 'glasses' || slot === 'ear' || slot === 'iris' || slot === 'mask' || slot === 'badge') ? (isCoat ? 0 : 1) : 0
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
    for (const { locked, row: [id, name, , price, groupName] } of ALL) {
      const group = shop.find((entry) => entry.name === groupName)
      const row = group && group.rows.find((entry) => entry.name === name)
      if (!row) { fail('shop', `${id}/${name} 未出现在商店「${groupName}」分组`); continue }
      const expectedBtn = locked ? '成就待定' : '购买'
      if (row.price !== String(price)) fail('shop', `${name} 价格应为 ${price}，实际 ${row.price}`)
      if (row.btn !== expectedBtn) fail('shop', `${name} 按钮应为 ${expectedBtn}，实际 ${row.btn}`)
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
    // 点击成就待定件：不扣币/不入库/不穿戴
    {
      const before = await readUser(page)
      const row = page.locator('.shop-slot-group').filter({ has: page.locator('.shop-slot-name', { hasText: /^头饰$/ }) })
        .locator('.shop-row').filter({ has: page.locator('.shop-row-name', { hasText: /^纸鹤侧戴小帽$/ }) }).first()
      await row.scrollIntoViewIfNeeded()
      await row.locator('.shop-btn').click({ timeout: 5000 })
      await sleep(300)
      const after = await readUser(page)
      const ok = after.coins === before.coins && !after.owned.includes('ah1-hat-crane') && after.layers.headwear !== 'ah1-hat-crane'
      result.checks.shopLockedTap = { ok, beforeCoins: before.coins, afterCoins: after.coins }
      if (!ok) fail('shop', `点击成就待定件不应扣币/入库/穿戴：${JSON.stringify(after)}`)
    }
    // 金币购买身体上衣
    {
      const before = await readUser(page)
      const row = page.locator('.shop-slot-group').filter({ has: page.locator('.shop-slot-name', { hasText: /^上衣$/ }) })
        .locator('.shop-row').filter({ has: page.locator('.shop-row-name', { hasText: /^云纹研学衣$/ }) }).first()
      await row.scrollIntoViewIfNeeded()
      await row.locator('.shop-btn').click({ timeout: 5000 })
      await sleep(400)
      const after = await readUser(page)
      const ok = after.coins === before.coins - 190 && after.owned.includes('b7-coat-cloud')
      result.checks.shopBuyCoat = { ok, beforeCoins: before.coins, afterCoins: after.coins, owned: after.owned.includes('b7-coat-cloud') }
      if (!ok) fail('shop', `商店购买云纹研学衣异常：${JSON.stringify(after)}`)
    }
    await page.screenshot({ path: path.join(SHOTS, `${tag}-shop-overlay.jpg`), type: 'jpeg', quality: 60, timeout: 8000 }).catch(() => {})

    // ===== 6. 答题页头像快照 =====
    const quizLayers = {
      top: 'b7-coat-orbit', bottom: 'b7-bottom-side-track', shoes: 'b7-shoe-high-canvas',
      back: 'b7-back-orbit-pack', tool: 'b7-tool-star-chart',
      headwear: 'ah1-hat-crane', glasses: 'ah1-glass-hex', hairClip: 'ah1-clip-music', ear: 'ah1-ear-cherry',
      iris: 'b6-iris-galaxy', hairColor: 'hc-ink'
    }
    const quizOwned = [
      'history-robe', 'hc-ink', 'b7-coat-orbit', 'b7-bottom-side-track', 'b7-shoe-high-canvas',
      'b7-back-orbit-pack', 'b7-tool-star-chart', 'ah1-hat-crane', 'ah1-glass-hex',
      'ah1-clip-music', 'ah1-clip-bow', 'ah1-ear-cherry', 'b6-iris-galaxy'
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
        if (value.includes('r6-apparel-head-body-b1')) return { key, hit: true }
      }
      return { key: '', hit: false }
    })
    await sleep(250)
    await page.locator('.companion-mascot').first().screenshot({ path: path.join(SHOTS, `${tag}-quiz-avatar-a.jpg`), type: 'jpeg', quality: 75, scale: 'css', timeout: 8000 }).catch(() => {})
    // 换新发夹：快照缓存键应失效重绘
    await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      user.companionOutfits.layers = { ...(user.companionOutfits.layers || {}), hairClip: 'ah1-clip-bow' }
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
    await page.locator('.companion-mascot').first().screenshot({ path: path.join(SHOTS, `${tag}-quiz-avatar-b.jpg`), type: 'jpeg', quality: 75, scale: 'css', timeout: 8000 }).catch(() => {})
    await page.screenshot({ path: path.join(SHOTS, `${tag}-quiz-page.jpg`), type: 'jpeg', quality: 55, timeout: 8000 }).catch(() => {})
    result.checks.quizAvatar = {
      hasA: mascotA.includes('data:image'), changed,
      aLen: mascotA.length, bLen: mascotB.length,
      renderVersionInStorage: storedVersion.hit
    }
    if (!mascotA.includes('data:image')) {
      await page.screenshot({ path: path.join(SHOTS, `${tag}-quiz-debug.png`), timeout: 8000 }).catch(() => {})
      fail('quizAvatar', `答题页头像未生成新形象快照：${await page.evaluate(() => document.body.innerText.slice(0, 160))}`)
    }
    if (!changed) fail('quizAvatar', '换发夹后答题页头像快照未失效重绘')
    if (!storedVersion.hit) fail('quizAvatar', '本地快照缓存未带 r6-apparel-head-body-b1 渲染版本')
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
  for (const viewport of VIEWPORTS) {
    for (const dpr of DPRS) {
      const res = await runContext(browser, viewport, dpr)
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
    quizAvatar: res.checks.quizAvatar
  }
}
output.summary = Object.fromEntries(output.viewports.map((res) => [res.tag, totalChecks(res)]))
fs.writeFileSync(path.join(__dirname, 'apparel-b1-results.json'), JSON.stringify(output, null, 2))
console.log(`RESULT ok=${output.ok} failures=${output.failures.length} contexts=${output.viewports.length} shots=${fs.readdirSync(SHOTS).length}`)
for (const failure of output.failures.slice(0, 40)) console.log('FAIL', failure)
for (const res of output.viewports) {
  if (res.consoleErrors.length) console.log(`CONSOLE ${res.tag}`, res.consoleErrors.slice(0, 8))
  if (res.failedRequests.length) console.log(`REQ ${res.tag}`, res.failedRequests.slice(0, 8))
}
process.exit(output.ok ? 0 : 1)
