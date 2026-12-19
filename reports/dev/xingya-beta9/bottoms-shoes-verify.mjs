/**
 * 裤装与鞋首批接入浏览器校验（430×932 / 375×812）：
 * - 货架/试穿：种子已拥有 8 件，点击「下衣 / 鞋」货架 chip 立即换装
 * - 全部 7 件上衣 × 4 裤 × 4 鞋 = 112 组合：检查 GLB 子节点、UV 下半身合成颜色（不露原长裤/旧靴）、
 *   衣摆（coat=1）像素不被下半身覆盖，材质 map 指向新贴图
 * - 8 件裤鞋逐一落地/腰线贴合（包围盒）
 * - 发色、答题页头像（quiz）、收藏页无报错
 * - 430/375 关键组合与货架截图
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const PORT = 8907
const BASE = `http://127.0.0.1:${PORT}`
const SHOTS = path.join(__dirname, 'bottoms-shoes-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const TOPS = ['history-robe', 'geography-jacket', 'morality-vest', 'biology-coat', 'chemistry-robe', 'top-robe', 'top-jacket']
const BOTTOMS = [
  { id: 'bot-pants', name: '长裤', pants: '#45617d', boots: '#344b63', exposeThighs: false, price: 150 },
  { id: 'bot-cargo', name: '工装裤', pants: '#78864d', boots: '#596739', exposeThighs: false, price: 190 },
  { id: 'b7-bottom-cloud-jogger', name: '云朵束脚裤', pants: '#86c8b4', boots: '#559b8b', exposeThighs: false, price: 180 },
  { id: 'b7-bottom-star-shorts', name: '星章短裤套装', pants: '#f0c3a7', boots: '#f3ecd9', exposeThighs: true, price: 170 }
]
const SHOES = [
  { id: 'shoe-sneaker', name: '帆布鞋', color: '#f1ecdf', coversBootShaft: false, bootRegionWithShorts: '#f3ecd9', price: 120 },
  { id: 'shoe-boot', name: '短靴', color: '#76503b', coversBootShaft: true, bootRegionWithShorts: null, price: 150 },
  { id: 'shoe-tall', name: '长靴', color: '#41434f', coversBootShaft: true, bootRegionWithShorts: null, price: 180 },
  { id: 'b7-shoe-orbit-runner', name: '星轨运动鞋', color: '#4d9f9a', coversBootShaft: false, bootRegionWithShorts: '#f0c3a7', price: 200 }
]
const ALL_OWNED = [...TOPS, ...BOTTOMS.map((b) => b.id), ...SHOES.map((s) => s.id), 'hat-paper-boat', 'b6-glass-bolt', 'b6-iris-galaxy']

function expectedLower(bottom, shoes) {
  const pants = bottom.pants
  const boots = shoes.coversBootShaft
    ? shoes.color
    : bottom.exposeThighs
      ? (shoes.bootRegionWithShorts || shoes.color)
      : bottom.pants
  return { pants, boots }
}

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve-site.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT), SITE_ROOT: path.join(ROOT, 'dist/build/h5') },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => reject(new Error('serve timeout ' + out)), 10000)
    child.stdout.on('data', (chunk) => {
      out += chunk.toString()
      if (out.includes('[serve-site]')) { clearTimeout(timer); resolve(child) }
    })
  })
}

async function waitHero(page, expected = {}, timeout = 15000) {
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
    await sleep(60)
  }
  return false
}

async function waitThumbs(page, min = 2, timeout = 25000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const ok = await page.evaluate((m) => {
      const urls = [...document.querySelectorAll('.xt-img')].map((el) => {
        const div = el.querySelector('div')
        const inner = el.querySelector('img')
        return (div && div.style && div.style.backgroundImage) || (inner && inner.src) || ''
      })
      return urls.filter((url) => url.includes('data:image')).length >= m
    }, min)
    if (ok) return true
    await sleep(80)
  }
  return false
}

async function seedStore(page, layers) {
  await page.evaluate(({ layers: nextLayers, owned }) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const user = pinia._s.get('user')
    user.companionOutfits = {
      ...(user.companionOutfits || {}),
      layers: { ...nextLayers },
      owned: Array.from(new Set([...(owned || []), ...Object.values(nextLayers || {})]))
    }
    if (typeof user.saveToStorage === 'function') user.saveToStorage()
  }, { layers, owned: ALL_OWNED })
}

async function runViewport(browser, viewport) {
  const result = { viewport: viewport.name, checks: {}, failures: [], consoleErrors: [] }
  const fail = (key, detail) => result.failures.push(`${key}: ${detail}`)
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  const page = await context.newPage()
  const errors = []
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('response', (res) => {
    if (res.status() >= 400 && /xingya-bottoms-shoes|xingya-lower-mask|xingya-thumbs/.test(res.url())) {
      errors.push(`HTTP ${res.status()} ${res.url()}`)
    }
  })
  try {
    await page.goto(`${BASE}/#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(() => Boolean(document.querySelector('.xa-stage.is-ready')), null, { timeout: 40000 })
    await waitThumbs(page, 2, 20000)
    await seedStore(page, { top: 'history-robe' })
    await waitHero(page, { top: 'history-robe' })

    // 1) 货架：下衣 4 件 / 鞋 4 件，缩略图 176 WebP，点击已拥有 chip 立即试穿
    const shelfInfo = await page.evaluate(() => {
      const rows = {}
      for (const slot of ['bottom', 'shoes']) {
        const row = [...document.querySelectorAll('.partner-slot')].find((el) => (el.querySelector('.partner-slot-name')?.textContent || '').trim() === (slot === 'bottom' ? '下衣' : '鞋'))
        if (!row) { rows[slot] = null; continue }
        rows[slot] = [...row.querySelectorAll('.partner-chip')].map((chip) => {
          const fill = chip.querySelector('.partner-thumb-fill')
          const innerImg = fill ? fill.querySelector('img') : null
          const innerDiv = fill ? fill.querySelector('div') : null
          const img = (innerImg && (innerImg.getAttribute('src') || innerImg.src)) ||
            (innerDiv && innerDiv.style && innerDiv.style.backgroundImage) || ''
          return {
            name: (chip.querySelector('.partner-chip-name')?.textContent || '').trim(),
            state: (chip.querySelector('.partner-chip-state')?.textContent || '').trim(),
            img,
            hint: (chip.querySelector('.partner-chip-hint')?.textContent || '').trim()
          }
        })
      }
      return rows
    })
    result.checks.shelf = shelfInfo
    if (!shelfInfo.bottom || shelfInfo.bottom.length !== 4) fail('shelf-bottom', JSON.stringify(shelfInfo.bottom))
    if (!shelfInfo.shoes || shelfInfo.shoes.length !== 4) fail('shelf-shoes', JSON.stringify(shelfInfo.shoes))
    for (const slot of ['bottom', 'shoes']) {
      for (const chip of shelfInfo[slot] || []) {
        if (!chip.img.includes('/static/xingya-thumbs/') || !chip.img.endsWith('.webp')) fail('shelf-thumb', `${slot} ${chip.name} ${chip.img}`)
        if (!chip.state.includes('已拥有')) fail('shelf-owned', `${slot} ${chip.name} state=${chip.state}`)
        if (chip.hint !== '答题页不显示') fail('shelf-hint', `${slot} ${chip.name} hint=${chip.hint}`)
      }
    }
    // 点击试穿：星章短裤 + 帆布鞋（短裤 + 低帮鞋）
    const bottomRow = page.locator('.partner-slot').filter({ has: page.locator('.partner-slot-name', { hasText: '下衣' }) }).first()
    await bottomRow.scrollIntoViewIfNeeded()
    await bottomRow.locator('.partner-chip', { hasText: '星章短裤套装' }).first().click()
    const shoesRow = page.locator('.partner-slot').filter({ has: page.locator('.partner-slot-name', { hasText: '鞋' }) }).first()
    await shoesRow.locator('.partner-chip', { hasText: '帆布鞋' }).first().click()
    const uiWorn = await waitHero(page, { top: 'history-robe', bottom: 'b7-bottom-star-shorts', shoes: 'shoe-sneaker' })
    result.checks.uiTryOn = uiWorn
    if (!uiWorn) fail('ui-try-on', '点击货架 chip 后主舞台未换上星章短裤+帆布鞋')
    await page.screenshot({ path: path.join(SHOTS, `${viewport.name}-wardrobe.png`) })

    // 2) 112 组合：全部上衣 × 4 裤 × 4 鞋；读取贴图采样验证颜色与衣摆
    const combos = []
    for (const top of TOPS) {
      for (const bottom of BOTTOMS) {
        for (const shoes of SHOES) {
          combos.push({ top, bottom: bottom.id, shoes: shoes.id, expected: expectedLower(bottom, shoes) })
        }
      }
    }
    const comboResult = await page.evaluate(async (list) => {
      const scene = [...window.__xingya3d.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
      if (!scene|| !scene.avatar) return { error: 'hero scene missing' }
      // 读取补充下半身蒙版采样坐标（role 1/2/3）
      const image = new Image()
      image.src = '/static/xingya-lower-mask.png'
      await image.decode()
      const maskCanvas = document.createElement('canvas')
      maskCanvas.width = image.width
      maskCanvas.height = image.height
      const mctx = maskCanvas.getContext('2d', { willReadFrequently: true })
      mctx.drawImage(image, 0, 0)
      const maskData = mctx.getImageData(0, 0, image.width, image.height).data
      const coords = { 1: [], 2: [], 3: [] }
      const step = 1493
      for (let p = 0; p < image.width * image.height; p += step) {
        const role = maskData[p * 4]
        if (role >= 1 && role <= 3 && coords[role].length < 12) {
          coords[role].push([p % image.width, Math.floor(p / image.width)])
        }
      }
      if (!coords[2].length || !coords[3].length || !coords[1].length) return { error: 'mask sample missing' }
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
      const waitWear = async () => {
        const start = performance.now()
        while (scene.wearables.loading.size > 0 && performance.now() - start < 8000) await sleep(20)
        await sleep(25)
      }
      const sample = (texture, roles) => {
        const canvas = texture.image
        const ctx = canvas.getContext('2d')
        const full = ctx.getImageData(0, 0, canvas.width, canvas.height).data
        const out = {}
        for (const role of roles) {
          let r = 0, g = 0, b = 0
          for (const [x, y] of coords[role]) {
            const off = (y * canvas.width + x) * 4
            r += full[off]; g += full[off + 1]; b += full[off + 2]
          }
          const n = coords[role].length
          out[role] = [Math.round(r / n), Math.round(g / n), Math.round(b / n)]
        }
        return out
      }
      const rgb = (hex) => [1, 3, 5].map((o) => parseInt(hex.slice(o, o + 2), 16))
      const checkColor = (avg, hex) => {
        const exp = rgb(hex)
        // 比较色相排序：主通道/次通道顺序一致，且亮度与目标色相差不过大（保留明暗贴图）
        const order = (arr) => [...arr].map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]).join('')
        const expOrder = order(exp)
        const avgOrder = order(avg)
        const maxExp = Math.max(...exp), maxAvg = Math.max(...avg)
        const sumExp = exp[0] + exp[1] + exp[2], sumAvg = avg[0] + avg[1] + avg[2]
        return { exp: hex, avg, orderMatch: expOrder === avgOrder, brightnessRatio: sumAvg / sumExp }
      }
      const rows = []
      let okCount = 0
      let sampled = 0
      const coatBaseline = {}
      const firstTop = list[0].top
      const firstLower = `${list[0].bottom}|${list[0].shoes}`
      for (const combo of list) {
        scene.setLook({ top: combo.top, bottom: combo.bottom, shoes: combo.shoes })
        await waitWear()
        const texture = scene.outfitTextures.history
        const bottomChild = scene.wearables.root.children.find((node) => node.userData && node.userData.itemId === combo.bottom)
        const shoesChild = scene.wearables.root.children.find((node) => node.userData && node.userData.itemId === combo.shoes)
        let bottomMeshes = 0; let shoesMeshes = 0
        if (bottomChild) bottomChild.traverse((node) => { if (node.isMesh) bottomMeshes += 1 })
        if (shoesChild) shoesChild.traverse((node) => { if (node.isMesh) shoesMeshes += 1 })
        // 颜色采样：16 个下半身组合（固定上衣）+ 7 件上衣的衣摆/短裤组合
        const isLowerSample = combo.top === firstTop
        const isCoatSample = `${combo.bottom}|${combo.shoes}` === firstLower || (combo.bottom === 'b7-bottom-star-shorts' && combo.shoes === 'shoe-sneaker')
        let pants = { orderMatch: true, brightnessRatio: 1 }
        let boots = { orderMatch: true, brightnessRatio: 1 }
        let coatDrift = 0
        if (isLowerSample || isCoatSample) {
          sampled += 1
          const sampleData = sample(texture, [1, 2, 3])
          const avgPants = sampleData[2]
          const avgBoots = sampleData[3]
          const avgCoat = sampleData[1]
          pants = checkColor(avgPants, combo.expected.pants)
          boots = checkColor(avgBoots, combo.expected.boots)
          if (!coatBaseline[combo.top]) coatBaseline[combo.top] = avgCoat
          const coat = coatBaseline[combo.top]
          coatDrift = Math.max(...avgCoat.map((v, i) => Math.abs(v - coat[i])))
        }
        const mapOk = scene.avatar.children.length > 0 && (() => {
          let all = true
          scene.avatar.traverse((obj) => {
            if (!obj.isMesh) return
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
            for (const mat of mats) if (mat.userData && mat.userData.xingyaAvatarMaterial && mat.map !== texture) all = false
          })
          return all
        })()
        const ok = Boolean(bottomChild && shoesChild && bottomMeshes > 0 && shoesMeshes > 0) &&
          scene.look.top === combo.top && scene.look.bottom === combo.bottom && scene.look.shoes === combo.shoes &&
          pants.orderMatch && boots.orderMatch && pants.brightnessRatio > 0.55 && pants.brightnessRatio < 1.6 &&
          boots.brightnessRatio > 0.55 && boots.brightnessRatio < 1.6 && coatDrift <= 3 && mapOk &&
          scene.appliedOutfitKey === `${combo.top}|${combo.bottom}|${combo.shoes}`
        if (ok) okCount += 1
        else rows.push({ combo, bottomMeshes, shoesMeshes, pants, boots, coatDrift, mapOk, key: scene.appliedOutfitKey })
      }
      return { total: list.length, okCount, sampled, failures: rows.slice(0, 12), coords: { coat: coords[1].length, pants: coords[2].length, boots: coords[3].length } }
    }, combos)
    result.checks.combos = comboResult
    if (comboResult.error) fail('combos', comboResult.error)
    else if (comboResult.okCount !== comboResult.total) fail('combos', `仅 ${comboResult.okCount}/${comboResult.total} 通过: ${JSON.stringify(comboResult.failures.slice(0, 3))}`)

    // 3) 8 件裤鞋在场景内的真实包围盒（世界坐标），检查落地/腰线与面数
    const fitResult = await page.evaluate(async (items) => {
      const scene = [...window.__xingya3d.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
      const out = []
      for (const item of items) {
        const slot = item.slot
        scene.setLook({ top: '', bottom: slot === 'bottom' ? item.id : '', shoes: slot === 'shoes' ? item.id : '' })
        const start = performance.now()
        while (scene.wearables.loading.size > 0 && performance.now() - start < 8000) await sleep(20)
        await sleep(20)
        const child = scene.wearables.root.children.find((node) => node.userData && node.userData.itemId === item.id)
        if (!child) { out.push({ id: item.id, ok: false, reason: 'child missing' }); continue }
        child.updateMatrixWorld(true)
        // 角色 root 有呼吸浮动（avatar.position.y ±0.018）与微倾；测包围盒时扣除根位移动，得到 avatar root 局部坐标
        const rootOffset = scene.avatar ? scene.avatar.position : { x: 0, y: 0, z: 0 }
        let meshes = 0, triangles = 0
        let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
        child.traverse((node) => {
          if (!node.isMesh) return
          meshes += 1
          const geo = node.geometry
          const pos = geo.attributes.position
          const idx = geo.index ? geo.index.count : pos.count
          triangles += idx / 3
          const e = node.matrixWorld.elements
          // 逐顶点变换，避免节点旋转下包围盒角点膨胀
          for (let i = 0; i < pos.count; i += 1) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
            const wx = e[0] * x + e[4] * y + e[8] * z + e[12] - rootOffset.x
            const wy = e[1] * x + e[5] * y + e[9] * z + e[13] - rootOffset.y
            const wz = e[2] * x + e[6] * y + e[10] * z + e[14] - rootOffset.z
            if (wx < minX) minX = wx; if (wx > maxX) maxX = wx
            if (wy < minY) minY = wy; if (wy > maxY) maxY = wy
            if (wz < minZ) minZ = wz; if (wz > maxZ) maxZ = wz
          }
        })
        const fitOk = Math.abs(triangles - item.triangles) < 1 && meshes > 0 &&
          (slot === 'shoes' ? (minY >= 0 && minY <= 0.02) : (maxY > 0.97 && maxY < 0.99))
        out.push({ id: item.id, slot, ok: fitOk, meshes, triangles, bounds: { min: [minX, minY, minZ].map((v) => Number(v.toFixed(4))), max: [maxX, maxY, maxZ].map((v) => Number(v.toFixed(4))) } })
      }
      return out
    }, [
      ...BOTTOMS.map((b) => ({ id: b.id, slot: 'bottom', triangles: { 'bot-pants': 1452, 'bot-cargo': 3252, 'b7-bottom-cloud-jogger': 3484, 'b7-bottom-star-shorts': 1792 }[b.id] })),
      ...SHOES.map((s) => ({ id: s.id, slot: 'shoes', triangles: { 'shoe-sneaker': 4264, 'shoe-boot': 3648, 'shoe-tall': 3936, 'b7-shoe-orbit-runner': 6208 }[s.id] }))
    ])
    result.checks.fit = fitResult
    for (const row of fitResult) if (!row.ok) fail('fit', JSON.stringify(row))

    // 4) 关键组合截图 + 发色/配饰/头饰回归
    const shots = [
      { name: 'long-low', layers: { top: 'history-robe', bottom: 'bot-pants', shoes: 'shoe-sneaker' } },
      { name: 'jogger-runner', layers: { top: 'geography-jacket', bottom: 'b7-bottom-cloud-jogger', shoes: 'b7-shoe-orbit-runner' } },
      { name: 'shorts-low', layers: { top: 'history-robe', bottom: 'b7-bottom-star-shorts', shoes: 'shoe-sneaker', hairColor: 'hc-ink', headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', iris: 'b6-iris-galaxy' } },
      { name: 'shorts-tall', layers: { top: 'morality-vest', bottom: 'b7-bottom-star-shorts', shoes: 'shoe-tall' } },
      { name: 'cargo-boot', layers: { top: 'biology-coat', bottom: 'bot-cargo', shoes: 'shoe-boot' } },
      { name: 'shorts-runner', layers: { top: 'chemistry-robe', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-orbit-runner' } }
    ]
    for (const shot of shots) {
      await seedStore(page, shot.layers)
      const applied = await waitHero(page, shot.layers)
      if (!applied) fail(`shot-${shot.name}`, 'look 未应用')
      await sleep(350)
      await page.evaluate(() => window.scrollTo(0, 0))
      await sleep(150)
      await page.screenshot({ path: path.join(SHOTS, `${viewport.name}-${shot.name}.png`) })
    }
    const hairLayers = shots.find((shot) => shot.name === 'shorts-low').layers
    await seedStore(page, hairLayers)
    await waitHero(page, hairLayers)
    await sleep(250)
    const hairCheck = await page.evaluate(() => {
      const scene = [...window.__xingya3d.instances].find((item) => item && item.container && item.container.closest && item.container.closest('.companion-hero'))
      return {
        lookHair: scene?.look?.hairColor || '',
        debugHair: window.__xingya3d.hairVisible,
        heroStages: document.querySelectorAll('.companion-hero .xa-stage').length,
        heroCanvases: document.querySelectorAll('.companion-hero .xa-stage canvas').length,
        stages: document.querySelectorAll('.xa-stage').length
      }
    })
    result.checks.hairAndScene = hairCheck
    if (hairCheck.lookHair !== 'hc-ink') fail('hairColor', JSON.stringify(hairCheck))
    if (hairCheck.heroStages !== 1 || hairCheck.heroCanvases !== 1) fail('single-stage', JSON.stringify(hairCheck))
    const thumbsOk = await waitThumbs(page, 2, 15000)
    result.checks.thumbs = thumbsOk
    if (!thumbsOk) fail('thumbs', '缩略图未就绪')

    // 5) 答题页头像回归（quiz 取景不显示裤鞋）
    await page.evaluate(() => {
      const gp = document.querySelector('#app').__vue_app__.config.globalProperties
      gp.$router.push('/packageQuiz/game/game?mode=random&subject=history')
    })
    let quizReady = false
    try {
      await page.waitForFunction(() => {
        const el = document.querySelector('.companion-mascot .xt-img')
        if (!el) return false
        const div = el.querySelector('div')
        const inner = el.querySelector('img')
        const bg = (div && div.style && div.style.backgroundImage) || ''
        const src = (inner && inner.src) || ''
        return bg.includes('data:image') || src.startsWith('data:image')
      }, null, { timeout: 20000 })
      quizReady = true
    } catch (error) { quizReady = false }
    result.checks.quizAvatar = quizReady
    if (!quizReady) fail('quizAvatar', '答题页挂件头像未显示快照')
    await sleep(300)
    await page.screenshot({ path: path.join(SHOTS, `${viewport.name}-quiz.png`) })

    // 6) 收藏页回归：3D 陈列正常、无破图
    await page.evaluate(() => {
      const gp = document.querySelector('#app').__vue_app__.config.globalProperties
      gp.$router.push('/packageQuiz/collection/collection')
    })
    await page.waitForSelector('.collection-section', { timeout: 15000 })
    await sleep(1200)
    const collection = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('.collection-object-image img')]
      return {
        showcaseCards: document.querySelectorAll('.collection-showcase .card-object').length,
        objectImages: document.querySelectorAll('.collection-object-image').length,
        broken: imgs.filter((img) => img.complete && img.naturalWidth === 0).length
      }
    })
    result.checks.collection = collection
    if (collection.showcaseCards < 4) fail('collection', `3D 陈列卡片不足：${collection.showcaseCards}`)
    if (collection.objectImages === 0) fail('collection', '收藏物图片未渲染')
    if (collection.broken > 0) fail('collection', `收藏破图：${collection.broken}`)

    result.consoleErrors = errors.slice(0, 10)
    if (errors.length) fail('console', errors.slice(0, 3).join(' | '))
  } catch (error) {
    result.error = String((error && error.stack) || error)
    result.consoleErrors = errors.slice(0, 10)
  } finally {
    await context.close().catch(() => {})
  }
  return result
}

let browser = null
let server = null
try {
  server = await startServer()
  browser = await chromium.launch({
    executablePath: '/opt/google/chrome/chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
  })
  const out = { at: new Date().toISOString(), results: [] }
  for (const viewport of [{ name: '430x932', width: 430, height: 932 }, { name: '375x812', width: 375, height: 812 }]) {
    process.stdout.write(`[bottoms-shoes] ${viewport.name} ... `)
    const row = await runViewport(browser, viewport)
    out.results.push(row)
    fs.writeFileSync(path.join(__dirname, 'bottoms-shoes-results.json'), JSON.stringify(out, null, 2))
    process.stdout.write(row.failures.length ? `FAIL ${row.failures.length}\n` : 'PASS\n')
  }
  for (const row of out.results) {
    if (row.checks.combos) console.log(row.viewport, 'combos', row.checks.combos.okCount + '/' + row.checks.combos.total, 'sampled', row.checks.combos.sampled)
    if (row.checks.fit) console.log(row.viewport, 'fit', row.checks.fit.filter((x) => x.ok).length + '/' + row.checks.fit.length)
    if (row.failures.length) console.log(row.viewport, JSON.stringify(row.failures))
    if (row.error) console.log(row.viewport, row.error)
  }
} finally {
  if (browser) await browser.close().catch(() => {})
  if (server) server.kill('SIGTERM')
}
