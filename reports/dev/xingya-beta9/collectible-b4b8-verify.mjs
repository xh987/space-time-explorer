/**
 * 藏品改服装饰品 B4–B8 58 件（xingya-collectible-wearables-b4..b8）浏览器验收。
 * 430×932 / 375×812 × DPR2 / DPR3（4 组）：
 * - 伙伴页货架：57 件上架（成就待定）、mor-007 / cw4-clip-flag 内容审核前不上架且不在可售列表；旧头饰/发色不变
 * - 58 件逐件试穿：57 件从货架点选 + cw4-clip-flag 场景直载（因审核不上架）；主舞台 look/子对象/网格数/试穿条/截图
 * - 全部成就待定件购买被拒（抽样跨批次 5 件）；无金币购买入口回归
 * - 个人页商店：57 行名称/价格/成就待定按钮 + 逐行截图；cw4-clip-flag 不在任何商店分组；点击锁定件不扣款
 * - 头像：39 件头部 36/48/64 与 @2x 浏览器解码；答题页头像组合快照生成、r7 缓存键、换新发夹失效重绘 + 截图
 * - 重点组合：普通新帽与发夹共存、兜鍪隐藏发夹、面具隐藏新发夹、潜水盔清眼镜/耳饰/发夹/面具、背饰+手持
 * - 旧批次回归：8 头饰 / 20 配饰 / 8 裤鞋 / 8 发色 / B2 12 件 / apparel 36 件
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from '/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const SHOTS = path.join(__dirname, 'collectible-b4b8-shots')
fs.mkdirSync(SHOTS, { recursive: true })
const PORT = 8914
const BASE = `http://127.0.0.1:${PORT}`
const SITE = path.join(ROOT, 'dist/build/h5')
const LAUNCH_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']

const NEW_ITEMS = [
  { id: 'cw4-tool-compass-history', name: '旧学堂指南针对表握具', slot: 'tool', price: 190, batch: 4, groupName: '手持', hold: false },
  { id: 'cw4-clip-founding-medal', name: '红星庆典纪念章发夹', slot: 'hairClip', price: 200, batch: 4, groupName: '发夹', hold: false },
  { id: 'cw4-back-spicepouch', name: '香料色浮雕小背袋', slot: 'back', price: 220, batch: 4, groupName: '背饰', hold: false },
  { id: 'cw4-back-icecore', name: '极地冰层研究筒背包', slot: 'back', price: 240, batch: 4, groupName: '背饰', hold: false },
  { id: 'cw4-clip-volunteer-heart', name: '红心白星纪念发夹', slot: 'hairClip', price: 170, batch: 4, groupName: '发夹', hold: false },
  { id: 'cw4-clip-flag', name: '五星红旗圆角封装发夹', slot: 'hairClip', price: 0, batch: 4, groupName: '发夹', hold: true },
  { id: 'cw4-clip-unity', name: '红星彩珠团结纪念发夹', slot: 'hairClip', price: 190, batch: 4, groupName: '发夹', hold: false },
  { id: 'cw4-clip-civilized-web', name: '网络文明盾牌书签发夹', slot: 'hairClip', price: 170, batch: 4, groupName: '发夹', hold: false },
  { id: 'cw4-clip-dove', name: '和平鸽橄榄枝纪念发夹', slot: 'hairClip', price: 200, batch: 4, groupName: '发夹', hold: false },
  { id: 'cw4-clip-medal-rays', name: '金星放射纪念章发夹', slot: 'hairClip', price: 210, batch: 4, groupName: '发夹', hold: false },
  { id: 'cw4-clip-honeycomb', name: '圆润蜂巢块发夹', slot: 'hairClip', price: 170, batch: 4, groupName: '发夹', hold: false },
  { id: 'cw4-clip-ph-strip', name: '圆边色阶纸条发夹', slot: 'hairClip', price: 160, batch: 4, groupName: '发夹', hold: false },
  { id: 'cw5-back-paintedpot', name: '彩陶纹单罐小背包', slot: 'back', price: 230, batch: 5, groupName: '背饰', hold: false },
  { id: 'cw5-clip-silkroll', name: '米白双红带丝绸卷发夹', slot: 'hairClip', price: 180, batch: 5, groupName: '发夹', hold: false },
  { id: 'cw5-clip-porcelain', name: '青花随形圆角瓷片发夹', slot: 'hairClip', price: 200, batch: 5, groupName: '发夹', hold: false },
  { id: 'cw5-tool-telephone', name: '复古圆角电话静态握具', slot: 'tool', price: 220, batch: 5, groupName: '手持', hold: false },
  { id: 'cw5-clip-typeblock', name: '原字活字薄座发夹', slot: 'hairClip', price: 190, batch: 5, groupName: '发夹', hold: false },
  { id: 'cw5-back-scroll', name: '短纸面敦煌木轴卷背包', slot: 'back', price: 230, batch: 5, groupName: '背饰', hold: false },
  { id: 'cw5-clip-dates', name: '四果双叶椰枣发夹', slot: 'hairClip', price: 170, batch: 5, groupName: '发夹', hold: false },
  { id: 'cw5-ear-coffee', name: '双豆中线咖啡豆耳饰', slot: 'ear', price: 160, batch: 5, groupName: '耳饰', hold: false },
  { id: 'cw5-back-teatin', name: '绿叶标茶叶罐小背包', slot: 'back', price: 220, batch: 5, groupName: '背饰', hold: false },
  { id: 'cw5-clip-woodenshoe', name: '单只金黄木鞋发夹', slot: 'hairClip', price: 190, batch: 5, groupName: '发夹', hold: false },
  { id: 'cw5-hat-koala', name: '趴伏考拉低帽座头饰', slot: 'headwear', price: 240, batch: 5, groupName: '头饰', hold: false },
  { id: 'cw5-hat-penguin', name: '侧身趴伏红围巾企鹅帽', slot: 'headwear', price: 240, batch: 5, groupName: '头饰', hold: false },
  { id: 'cw6-clip-coral', name: '主枝珊瑚圆头发夹', slot: 'hairClip', price: 180, batch: 6, groupName: '发夹', hold: false },
  { id: 'cw6-clip-leaf', name: '绿叶叶脉圆角封边发夹', slot: 'hairClip', price: 170, batch: 6, groupName: '发夹', hold: false },
  { id: 'cw6-clip-family-house', name: '家风信字房屋木牌发夹', slot: 'hairClip', price: 190, batch: 6, groupName: '发夹', hold: false },
  { id: 'cw6-tool-honesty-seal', name: '诚信信字印章握具', slot: 'tool', price: 200, batch: 6, groupName: '手持', hold: false },
  { id: 'cw6-back-time-capsule', name: '心形窗时间胶囊背包', slot: 'back', price: 230, batch: 6, groupName: '背饰', hold: false },
  { id: 'cw6-tool-protection-handbook', name: '深蓝守护手册握具', slot: 'tool', price: 200, batch: 6, groupName: '手持', hold: false },
  { id: 'cw6-tool-labor-hammer', name: '圆钝劳动锤握具', slot: 'tool', price: 180, batch: 6, groupName: '手持', hold: false },
  { id: 'cw6-tool-red-storybook', name: '红星山形故事书握具', slot: 'tool', price: 190, batch: 6, groupName: '手持', hold: false },
  { id: 'cw6-clip-mushroom', name: '双颗圆润蘑菇发夹', slot: 'hairClip', price: 170, batch: 6, groupName: '发夹', hold: false },
  { id: 'cw6-back-moss-bottle', name: '封闭苔藓小瓶背包', slot: 'back', price: 220, batch: 6, groupName: '背饰', hold: false },
  { id: 'cw6-ear-blue-glass-pair', name: '蓝芯封闭玻璃管耳饰', slot: 'ear', price: 180, batch: 6, groupName: '耳饰', hold: false },
  { id: 'cw6-clip-ore', name: '灰黑母岩紫蓝晶点发夹', slot: 'hairClip', price: 180, batch: 6, groupName: '发夹', hold: false },
  { id: 'cw7-back-bamboo-roll', name: '编绳半卷竹简背饰', slot: 'back', price: 220, batch: 7, groupName: '背饰', hold: false },
  { id: 'cw7-clip-may-fourth', name: '五四印刷页透明封片发夹', slot: 'hairClip', price: 0, batch: 7, groupName: '发夹', hold: false },
  { id: 'cw7-clip-class-scroll', name: '班级公约短卷标题发夹', slot: 'hairClip', price: 180, batch: 7, groupName: '发夹', hold: false },
  { id: 'cw7-back-civil-code-scroll', name: '民法典短卷背饰', slot: 'back', price: 210, batch: 7, groupName: '背饰', hold: false },
  { id: 'cw7-back-folded-carpet', name: '红底菱纹折叠厚毯背饰', slot: 'back', price: 230, batch: 7, groupName: '背饰', hold: false },
  { id: 'cw7-hat-camel', name: '趴卧双峰骆驼帽', slot: 'headwear', price: 250, batch: 7, groupName: '头饰', hold: false },
  { id: 'cw7-clip-insect', name: '墨绿浅翅昆虫圆边发夹', slot: 'hairClip', price: 180, batch: 7, groupName: '发夹', hold: false },
  { id: 'cw7-hat-frog', name: '圆润趴蛙帽座头饰', slot: 'headwear', price: 220, batch: 7, groupName: '头饰', hold: false },
  { id: 'cw7-clip-bronze-ding', name: '圆腹青铜鼎发夹', slot: 'hairClip', price: 210, batch: 7, groupName: '发夹', hold: false },
  { id: 'cw7-clip-balance', name: '蓝金天平固定发夹', slot: 'hairClip', price: 190, batch: 7, groupName: '发夹', hold: false },
  { id: 'cw8-tool-weight', name: '双圆顶砝码掌侧握具', slot: 'tool', price: 170, batch: 8, groupName: '手持', hold: false },
  { id: 'cw8-hat-general-plume', name: '棕金兜鍪红缨头饰', slot: 'headwear', price: 210, batch: 8, groupName: '头饰', hold: false },
  { id: 'cw8-clip-armor', name: '圆边陶棕甲片发夹', slot: 'hairClip', price: 170, batch: 8, groupName: '发夹', hold: false },
  { id: 'cw8-tool-bronze-jue', name: '圆腹流影青铜握具', slot: 'tool', price: 190, batch: 8, groupName: '手持', hold: false },
  { id: 'cw8-clip-ammonite', name: '螺旋菊石印记圆角发夹', slot: 'hairClip', price: 170, batch: 8, groupName: '发夹', hold: false },
  { id: 'cw8-clip-cell-slide', name: '绿色细胞阵列透明封片发夹', slot: 'hairClip', price: 180, batch: 8, groupName: '发夹', hold: false },
  { id: 'cw8-back-closed-bottle', name: '空瓶植物浮雕小背包', slot: 'back', price: 230, batch: 8, groupName: '背饰', hold: false },
  { id: 'cw8-clip-plant-cell', name: '圆角植物细胞浮雕发夹', slot: 'hairClip', price: 180, batch: 8, groupName: '发夹', hold: false },
  { id: 'cw8-clip-rubber-drop', name: '米白橡胶液滴浮雕发夹', slot: 'hairClip', price: 160, batch: 8, groupName: '发夹', hold: false },
  { id: 'cw8-clip-charcoal', name: '圆孔灰黑炭块金属包边发夹', slot: 'hairClip', price: 160, batch: 8, groupName: '发夹', hold: false },
  { id: 'cw8-ear-yak-tassel', name: '深棕牦牛毛短束耳坠', slot: 'ear', price: 180, batch: 8, groupName: '耳饰', hold: false },
  { id: 'cw8-clip-color-chart', name: '圆环比色卡圆角发夹', slot: 'hairClip', price: 180, batch: 8, groupName: '发夹', hold: false }
]
const ALL = NEW_ITEMS
const HOLD_ITEM = NEW_ITEMS.find((item) => item.hold)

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
const OLD_APPAREL = [
  ['ah1-hat-crane', 'headwear', false], ['ah1-hat-windmill', 'headwear', false], ['ah1-hat-strawberry', 'headwear', false],
  ['ah1-hat-acorn', 'headwear', false], ['ah1-hat-teapot', 'headwear', false], ['ah1-hat-kite', 'headwear', false],
  ['ah1-glass-hex', 'glasses', false], ['ah1-glass-browline', 'glasses', false], ['ah1-glass-rimless', 'glasses', false], ['ah1-glass-shutter', 'glasses', false],
  ['ah1-clip-music', 'hairClip', false], ['ah1-clip-bow', 'hairClip', false], ['ah1-clip-daisy', 'hairClip', false],
  ['ah1-clip-pearl', 'hairClip', false], ['ah1-clip-key', 'hairClip', false], ['ah1-clip-brush', 'hairClip', false],
  ['ah1-ear-cherry', 'ear', false], ['ah1-ear-bell', 'ear', false],
  ['b7-coat-cloud', 'top', true], ['b7-coat-orbit', 'top', true], ['b7-coat-wave', 'top', true],
  ['b7-coat-leaf', 'top', true], ['b7-coat-atom', 'top', true], ['b7-coat-sun', 'top', true],
  ['b7-bottom-wide-denim', 'bottom', false], ['b7-bottom-side-track', 'bottom', false], ['b7-bottom-corduroy', 'bottom', false], ['b7-bottom-winter-cargo', 'bottom', false],
  ['b7-shoe-mary-jane', 'shoes', false], ['b7-shoe-high-canvas', 'shoes', false], ['b7-shoe-loafer', 'shoes', false], ['b7-shoe-trail', 'shoes', false],
  ['b7-back-orbit-pack', 'back', false], ['b7-back-cloud-cape', 'back', false],
  ['b7-tool-star-chart', 'tool', false], ['b7-tool-field-lens', 'tool', false]
]
const HAIR_COLORS = ['hc-ink', 'hc-chestnut', 'hc-honey', 'hc-mint', 'hc-silver', 'hc-flame', 'hc-mist', 'hc-violet']

const COMBOS = [
  {
    name: 'full-new-outfit',
    look: {
      top: 'b7-coat-orbit', bottom: 'b7-bottom-side-track', shoes: 'b7-shoe-high-canvas',
      back: 'cw7-back-folded-carpet', tool: 'cw6-tool-labor-hammer',
      headwear: 'cw5-hat-koala', hairClip: 'cw4-clip-dove', ear: 'cw8-ear-yak-tassel',
      glasses: 'ah1-glass-hex', iris: 'b6-iris-galaxy', hairColor: 'hc-ink'
    },
    expect: ['top', 'bottom', 'shoes', 'back', 'tool', 'headwear', 'hairClip', 'ear', 'glasses', 'iris'],
    absent: []
  },
  {
    name: 'hat-penguin-coexist-clip',
    look: { top: 'history-robe', headwear: 'cw5-hat-penguin', hairClip: 'cw7-clip-balance', ear: 'cw8-ear-yak-tassel' },
    expect: ['headwear', 'hairClip', 'ear'], absent: []
  },
  {
    name: 'hat-camel-coexist-clip',
    look: { top: 'history-robe', headwear: 'cw7-hat-camel', hairClip: 'cw4-clip-dove', ear: 'cw5-ear-coffee' },
    expect: ['headwear', 'hairClip', 'ear'], absent: []
  },
  {
    name: 'plume-hides-clip',
    look: { top: 'history-robe', headwear: 'cw8-hat-general-plume', hairClip: 'cw4-clip-dove', ear: 'cw8-ear-yak-tassel', glasses: 'ah1-glass-hex' },
    expect: ['headwear', 'ear', 'glasses'], absent: ['hairClip']
  },
  {
    name: 'mask-butterfly-hides-new-clip',
    look: { top: 'history-robe', headwear: 'cw7-hat-frog', mask: 'cw2-mask-butterfly', hairClip: 'cw8-clip-color-chart' },
    expect: ['headwear', 'mask'], absent: ['hairClip']
  },
  {
    name: 'mask-b6-hides-new-clip',
    look: { top: 'history-robe', mask: 'b6-mask-fox', hairClip: 'cw4-clip-dove', ear: 'cw5-ear-coffee' },
    expect: ['mask', 'ear'], absent: ['hairClip']
  },
  {
    name: 'diver-clears-b4b8',
    look: { top: 'history-robe', headwear: 'helm-diver', glasses: 'ah1-glass-hex', ear: 'cw8-ear-yak-tassel', hairClip: 'cw5-clip-typeblock', mask: 'b6-mask-fox' },
    expect: ['headwear'], absent: ['glasses', 'ear', 'hairClip', 'mask']
  },
  {
    name: 'b4-back-tool',
    look: { top: 'b7-coat-cloud', bottom: 'b7-bottom-wide-denim', shoes: 'b7-shoe-loafer', back: 'cw4-back-spicepouch', tool: 'cw4-tool-compass-history' },
    expect: ['top', 'bottom', 'shoes', 'back', 'tool'], absent: []
  },
  {
    name: 'b5-back-tool',
    look: { top: 'b7-coat-wave', bottom: 'b7-bottom-corduroy', shoes: 'b7-shoe-trail', back: 'cw5-back-teatin', tool: 'cw5-tool-telephone' },
    expect: ['top', 'bottom', 'shoes', 'back', 'tool'], absent: []
  },
  {
    name: 'b6-back-tool',
    look: { top: 'b7-coat-leaf', bottom: 'b7-bottom-winter-cargo', shoes: 'b7-shoe-high-canvas', back: 'cw6-back-moss-bottle', tool: 'cw6-tool-labor-hammer' },
    expect: ['top', 'bottom', 'shoes', 'back', 'tool'], absent: []
  },
  {
    name: 'b7-b8-back-tool',
    look: { top: 'b7-coat-sun', bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-mary-jane', back: 'cw7-back-folded-carpet', tool: 'cw8-tool-weight' },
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
      if (item.hold) {
        if (chip) fail('shelf', `${item.id}/${item.name} 内容审核前不应出现在货架`)
        if (allChips.some((entry) => entry.name === item.name)) fail('shelf', `${item.id}/${item.name} 不应出现在任何货架行`)
        continue
      }
      if (!chip) { fail('shelf', `${item.id}/${item.name} 未上架在「${item.groupName}」行`); continue }
      if (chip.state !== '成就待定') fail('shelf', `${item.id}/${item.name} 状态应为 成就待定，实际 ${chip.state}`)
      if (!chip.thumb || !chip.thumb.includes(`/static/xingya-thumbs/${item.id}.webp`)) fail('shelf', `${item.id}/${item.name} 缩略图路径异常：${chip.thumb}`)
    }
    result.checks.shelfHoldAbsent = !allChips.some((entry) => entry.name === HOLD_ITEM.name)
    const hairRow = rowOf('发色')
    if (!hairRow || hairRow.chips.length !== 8) fail('shelf', `发色行应仍为 8 件：${hairRow && hairRow.chips.length}`)
    for (const legacy of ['小纸船航海帽', '探索放大镜', '时光沙漏帽', '积雨云小帽', '深海潜水盔', '冲刺火箭帽', '领航灯塔帽', '月牙摇篮帽']) {
      if (!rowOf('头饰')?.chips.some((chip) => chip.name === legacy)) fail('shelf', `旧头饰 ${legacy} 不在头饰行`)
    }
    for (const legacy of ['纸鹤侧戴小帽', '云纹研学衣']) {
      if (!allChips.some((chip) => chip.name === legacy)) fail('shelf', `旧 apparel ${legacy} 不在货架`)
    }

    // ===== 2. 58 件逐件试穿 + 场景校验 + 截图 =====
    const tryOn = {}
    for (const item of ALL) {
      const { id, name, slot, price, hold } = item
      if (hold) {
        // 内容审核未上架：不从货架点选，直接验证资产可渲染（不上架、不可购买）
        try {
          const res = await setSceneLook(page, { hairClip: id })
          const child = res.children.hairClip
          const ok = Boolean(child && child.itemId === id && child.meshes > 0 && child.visible && res.look.hairClip === id)
          const bytes = await shot(page, heroLocator, path.join(SHOTS, `${tag}-tryon-${id}.jpg`))
          tryOn[id] = { ok, slot, price, locked: true, hold: true, mode: 'scene-direct', meshes: child?.meshes ?? null, bytes }
          result.checks.holdTryOn = { ok, child, look: res.look.hairClip }
          if (!ok) fail('tryOn', `${name} 场景直载失败：${JSON.stringify({ child, look: res.look.hairClip })}`)
        } catch (error) {
          fail('tryOn', `${name} 场景直载异常：${error.message}`)
          tryOn[id] = { ok: false, slot, price, locked: true, hold: true, mode: 'scene-direct', bytes: 0 }
        }
        continue
      }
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
      if (['cw5-hat-koala', 'cw4-clip-dove', 'cw6-ear-blue-glass-pair'].includes(id)) {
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
    // 再抽背饰与手持购买被拒（切到全屏场景点选后触发）
    for (const id of ['cw7-back-folded-carpet', 'cw6-tool-labor-hammer']) {
      const item = ALL.find((entry) => entry.id === id)
      await page.evaluate((chipName) => {
        const el = [...document.querySelectorAll('.partner-chip')].find((node) => (node.querySelector('.partner-chip-name')?.textContent || '').trim() === chipName)
        if (el) el.click()
      }, item.name)
      await waitHeroLook(page, { [item.slot]: id }, 12000)
      const before = await readUser(page)
      await page.evaluate(() => document.querySelector('.partner-trybar-btn')?.click())
      await sleep(300)
      const after = await readUser(page)
      const blocked = !after.owned.includes(id) && after.coins === before.coins && after.layers[item.slot] !== id
      result.checks.lockedBuyBlocked = { ...(result.checks.lockedBuyBlocked || {}), [id]: { beforeCoins: before.coins, afterCoins: after.coins, owned: after.owned.includes(id), ok: blocked } }
      if (!blocked) fail('locked', `成就待定背饰/手持不应可购买/入库：${id} ${JSON.stringify(after)}`)
      await page.evaluate(() => document.querySelector('.partner-trybar-cancel')?.click())
      await page.waitForFunction(() => !document.querySelector('.partner-trybar'), null, { timeout: 3000 }).catch(() => {})
      await sleep(60)
    }
    await seed(page, baseLayers, baseOwned, 1000)
    await waitHeroLook(page, baseLayers)

    // 头像静态资源可在浏览器解码（39 件头部 × 6 = 234 张）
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
    result.checks.avatars = { total: avatarProbe.total, bad: avatarProbe.bad.slice(0, 5), ok: avatarProbe.bad.length === 0 && avatarProbe.total === 234 }
    if (avatarProbe.bad.length || avatarProbe.total !== 234) fail('avatars', `头像解码异常：total=${avatarProbe.total} bad=${JSON.stringify(avatarProbe.bad.slice(0, 5))}`)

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
      const { id, name, price, groupName, hold } = item
      if (hold) {
        if (shopNames.has(name)) fail('shop', `${id}/${name} 内容审核前不应出现在商店可售列表`)
        continue
      }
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
    result.checks.shopHoldAbsent = !shopNames.has(HOLD_ITEM.name)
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
        .locator('.shop-row').filter({ has: page.locator('.shop-row-name', { hasText: /^趴伏考拉低帽座头饰$/ }) }).first()
      await row.scrollIntoViewIfNeeded()
      await row.locator('.shop-btn').click({ timeout: 5000 })
      await sleep(300)
      const after = await readUser(page)
      const ok = after.coins === before.coins && !after.owned.includes('cw5-hat-koala') && after.layers.headwear !== 'cw5-hat-koala'
      result.checks.shopLockedTap = { ok, beforeCoins: before.coins, afterCoins: after.coins }
      if (!ok) fail('shop', `点击成就待定件不应扣币/入库/穿戴：${JSON.stringify(after)}`)
    }
    await page.screenshot({ path: path.join(SHOTS, `${tag}-shop-overlay.jpg`), type: 'jpeg', quality: 60, timeout: 20000 }).catch(() => {})

    // ===== 6. 答题页头像快照 =====
    const quizLayers = {
      top: 'b7-coat-orbit', bottom: 'b7-bottom-side-track', shoes: 'b7-shoe-high-canvas',
      back: 'cw7-back-folded-carpet', tool: 'cw6-tool-labor-hammer',
      headwear: 'cw5-hat-koala', glasses: 'ah1-glass-hex', hairClip: 'cw4-clip-dove', ear: 'cw8-ear-yak-tassel',
      iris: 'b6-iris-galaxy', hairColor: 'hc-ink'
    }
    const quizOwned = [
      'history-robe', 'hc-ink', 'b7-coat-orbit', 'b7-bottom-side-track', 'b7-shoe-high-canvas',
      'cw7-back-folded-carpet', 'cw6-tool-labor-hammer', 'cw5-hat-koala', 'ah1-glass-hex',
      'cw4-clip-dove', 'cw8-clip-color-chart', 'cw8-ear-yak-tassel', 'b6-iris-galaxy'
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
        if (value.includes('r7-collectible-wearables-b4-b8')) return { key, hit: true }
      }
      return { key: '', hit: false }
    })
    await sleep(250)
    await page.locator('.companion-mascot').first().screenshot({ path: path.join(SHOTS, `${tag}-quiz-avatar-a.jpg`), type: 'jpeg', quality: 75, scale: 'css', timeout: 20000 }).catch(() => {})
    // 换新发夹：快照缓存键应失效重绘
    await page.evaluate(() => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const user = pinia._s.get('user')
      user.companionOutfits.layers = { ...(user.companionOutfits.layers || {}), hairClip: 'cw8-clip-color-chart' }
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
    if (!storedVersion.hit) fail('quizAvatar', '本地快照缓存未带 r7-collectible-wearables-b4-b8 渲染版本')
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
const resultPath = path.join(__dirname, 'collectible-b4b8-results.json')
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
    hold: res.checks.holdTryOn,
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
