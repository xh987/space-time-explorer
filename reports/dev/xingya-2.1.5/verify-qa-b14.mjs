#!/usr/bin/env node
/**
 * QA beta.14 三条复验：QA-B14-01 / QA-B14-02 / QA-B14-03
 * 4 档：430×932 / 375×812 × DPR2 / DPR3；输出 qa-b14-results.json 与 qa-b14-shots/
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const SITE = path.join(ROOT, 'dist/build/h5')
const OUT = __dirname
const SHOTS = path.join(OUT, 'qa-b14-shots')
const PORT = 8989
const BASE = `http://127.0.0.1:${PORT}`

const PROFILES = [
  { name: '430x932-dpr2', width: 430, height: 932, dpr: 2 },
  { name: '430x932-dpr3', width: 430, height: 932, dpr: 3 },
  { name: '375x812-dpr2', width: 375, height: 812, dpr: 2 },
  { name: '375x812-dpr3', width: 375, height: 812, dpr: 3 }
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function startServer() {
  const server = spawn(process.execPath, ['scripts/serve-site.cjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), SITE_ROOT: SITE },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('serve-site start timeout')), 15000)
    server.stdout.on('data', (d) => {
      if (String(d).includes('[serve-site]')) { clearTimeout(timer); resolve() }
    })
    server.stderr.on('data', (d) => process.stderr.write(String(d)))
    server.on('exit', (code) => { clearTimeout(timer); reject(new Error(`serve-site exited ${code}`)) })
  })
  return server
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

async function measureHome(page) {
  return page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.four-item')).map((item) => {
      const status = item.querySelector('.four-status')
      if (!status) return null
      const rect = status.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(status)
      const tops = [...new Set(Array.from(range.getClientRects()).map((r) => Math.round(r.top)))]
      const full = status.querySelector('.four-status-full')
      const short = status.querySelector('.four-status-short')
      return {
        name: item.querySelector('.four-name')?.textContent.trim() || '',
        text: status.textContent.replace(/\s+/g, ' ').trim(),
        visibleText: status.innerText.replace(/\s+/g, ' ').trim(),
        fontSize: getComputedStyle(status).fontSize,
        lineHeight: getComputedStyle(status).lineHeight,
        whiteSpace: getComputedStyle(status).whiteSpace,
        height: +rect.height.toFixed(2),
        width: +rect.width.toFixed(2),
        scrollWidth: status.scrollWidth,
        clientWidth: status.clientWidth,
        lines: tops.length,
        fullDisplay: full ? getComputedStyle(full).display : null,
        shortDisplay: short ? getComputedStyle(short).display : null
      }
    }).filter(Boolean)
    const daily = items.find((it) => it.name === '闯关') || items[1]
    const allSingle = items.every((it) => it.lines <= 1 && it.height <= 16 && it.scrollWidth <= it.clientWidth + 1)
    return {
      items,
      daily,
      allSingle,
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
    }
  })
}

async function measureSuitPanel(page) {
  return page.evaluate(() => {
    const read = (selector) => Array.from(document.querySelectorAll(selector)).map((el) => {
      const rect = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return {
        text: el.textContent.trim(),
        fontSize: cs.fontSize,
        lineHeight: cs.lineHeight,
        width: +rect.width.toFixed(1),
        height: +rect.height.toFixed(1),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        overflow: el.scrollWidth > el.clientWidth + 1
      }
    })
    const states = read('.ssp-piece-state')
    const rewards = read('.ssp-reward')
    const pieces = Array.from(document.querySelectorAll('.ssp-piece')).map((el) => ({
      sw: el.scrollWidth, cw: el.clientWidth
    }))
    const cards = Array.from(document.querySelectorAll('.ssp-card')).map((el) => ({
      sw: el.scrollWidth, cw: el.clientWidth
    }))
    return {
      states,
      rewards,
      counts: { states: states.length, rewards: rewards.length },
      minStateFont: Math.min(...states.map((s) => parseFloat(s.fontSize))),
      minRewardFont: Math.min(...rewards.map((s) => parseFloat(s.fontSize))),
      overflowStates: states.filter((s) => s.overflow).length,
      overflowRewards: rewards.filter((s) => s.overflow).length,
      overflowPieces: pieces.filter((p) => p.sw > p.cw + 1).length,
      overflowCards: cards.filter((c) => c.sw > c.cw + 1).length,
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
    }
  })
}

async function measureActions(page) {
  return page.evaluate(() => {
    const actions = Array.from(document.querySelectorAll('.pw-card .pw-action'))
    const out = []
    for (const el of actions.slice(0, 6)) {
      el.scrollIntoView({ block: 'center', inline: 'nearest' })
      const rect = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      const after = getComputedStyle(el, '::after')
      const cx = rect.left + rect.width / 2
      const start = Math.floor(rect.top - 8)
      const end = Math.ceil(rect.bottom + 8)
      const hits = []
      for (let y = start; y <= end; y += 1) {
        const hit = document.elementFromPoint(cx, y)
        if (hit && hit.closest('.pw-action') === el) hits.push(y)
      }
      const minHit = hits.length ? Math.min(...hits) : null
      const maxHit = hits.length ? Math.max(...hits) : null
      out.push({
        label: el.textContent.trim(),
        width: +rect.width.toFixed(2),
        height: +rect.height.toFixed(2),
        top: +rect.top.toFixed(2),
        bottom: +rect.bottom.toFixed(2),
        position: cs.position,
        overflow: cs.overflow,
        afterContent: after.content,
        afterHeight: after.height,
        afterTop: after.top,
        hitHeight: minHit == null ? 0 : maxHit - minHit + 1,
        hitMin: minHit,
        hitMax: maxHit
      })
    }
    return {
      totalCards: document.querySelectorAll('.pw-card').length,
      totalActions: actions.length,
      actions: out,
      minVisualHeight: out.length ? Math.min(...out.map((a) => a.height)) : 0,
      minHitHeight: out.length ? Math.min(...out.map((a) => a.hitHeight)) : 0,
      afterHeights: [...new Set(out.map((a) => a.afterHeight))],
      doc: { sw: document.documentElement.scrollWidth, inner: window.innerWidth }
    }
  })
}

async function runProfile(browser, profile) {
  fs.mkdirSync(SHOTS, { recursive: true })
  const context = await browser.newContext({
    viewport: { width: profile.width, height: profile.height },
    deviceScaleFactor: profile.dpr,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
    reducedMotion: 'reduce'
  })
  const page = await context.newPage()
  const consoleErrors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text()
      if (!/favicon|Failed to load resource/i.test(text)) consoleErrors.push(text)
    }
  })
  page.on('pageerror', (err) => consoleErrors.push(String(err)))

  const result = { profile, steps: [] }
  const record = (name, value) => result.steps.push({ step: name, value })

  // QA-B14-03：首页每日任务，375「闯关」单行，430 维持原“还差N关”
  await page.goto(`${BASE}/?qa=${Date.now()}#/`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('.four-grid')), null, { timeout: 30000, polling: 100 })
  await sleep(600)
  await shot(page, `${profile.name}-qa-b14-home`)
  record('home_four_tasks', await measureHome(page))

  // QA-B14-02 / 01：伙伴页套装面板与衣橱卡片按钮
  await page.goto(`${BASE}/?qa=${Date.now()}#/packageQuiz/companion/companion`, { waitUntil: 'commit', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('.companion-page') && document.querySelector('.pw') && document.querySelector('.ssp')), null, { timeout: 30000, polling: 100 })
  await sleep(1000)
  await page.evaluate(() => {
    try {
      const stage = window.__xingya3d?.instances?.companion?.stage
      if (stage && stage.frame) { cancelAnimationFrame(stage.frame); stage.frame = 0 }
    } catch (e) { /* 忽略 */ }
  })
  await page.evaluate(() => document.querySelector('.ssp')?.scrollIntoView({ block: 'start' }))
  await sleep(400)
  await shot(page, `${profile.name}-qa-b14-suit`)
  record('suit_panel_typography', await measureSuitPanel(page))

  await page.evaluate(() => document.querySelector('.pw')?.scrollIntoView({ block: 'start' }))
  await sleep(300)
  if (await page.evaluate(() => Boolean(document.querySelector('.pw .pw-cat')))) {
    await page.evaluate(() => document.querySelector('.pw .pw-cat')?.click())
    await sleep(500)
  }
  await page.waitForFunction(() => Boolean(document.querySelector('.pw-card .pw-action')), null, { timeout: 10000, polling: 100 })
  await page.evaluate(() => document.querySelector('.pw')?.scrollIntoView({ block: 'start' }))
  await sleep(350)
  await shot(page, `${profile.name}-qa-b14-wardrobe`)
  record('wardrobe_action_hit_area', await measureActions(page))

  result.consoleErrors = consoleErrors
  result.ok = consoleErrors.length === 0 &&
    result.steps.every((s) => s.value.doc.sw === s.value.doc.inner) &&
    result.steps[0].value.allSingle &&
    result.steps[1].value.minStateFont >= 11 &&
    result.steps[1].value.minRewardFont >= 11 &&
    result.steps[1].value.overflowStates === 0 &&
    result.steps[1].value.overflowRewards === 0 &&
    result.steps[1].value.overflowPieces === 0 &&
    result.steps[1].value.overflowCards === 0 &&
    result.steps[2].value.minVisualHeight === 38 &&
    result.steps[2].value.minHitHeight >= 44
  await context.close()
  return result
}

async function main() {
  const server = await startServer()
  const browser = await chromium.launch({
    executablePath: '/opt/google/chrome/chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  })
  const out = {}
  try {
    for (const profile of PROFILES) {
      const res = await runProfile(browser, profile)
      out[profile.name] = res
      const [home, suit, action] = res.steps
      console.log(`${profile.name} ok=${res.ok} errors=${res.consoleErrors.length} | home daily="${home.value.daily.visibleText}" lines=${home.value.daily.lines} h=${home.value.daily.height} | suit fs state=${suit.value.minStateFont} reward=${suit.value.minRewardFont} counts=${suit.value.counts.states}/${suit.value.counts.rewards} overflow=${suit.value.overflowStates}/${suit.value.overflowRewards}/${suit.value.overflowPieces} | action visual=${action.value.actions[0]?.width}×${action.value.minVisualHeight} hit=${action.value.minHitHeight} after=${action.value.afterHeights.join(',')}`)
    }
  } finally {
    await browser.close()
    server.kill()
  }
  fs.writeFileSync(path.join(OUT, 'qa-b14-results.json'), JSON.stringify(out, null, 2))
  console.log('WROTE', path.join(OUT, 'qa-b14-results.json'))
  if (Object.values(out).some((v) => !v.ok)) process.exitCode = 1
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
