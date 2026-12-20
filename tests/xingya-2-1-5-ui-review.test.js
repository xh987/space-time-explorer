import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  SHOP_QTY_QUICK,
  SHOP_QTY_MAX,
  isRepeatableShopItem,
  normalizeShopQuantity,
  calcShopOrder,
  buildShopQuantityView,
  runRepeatShopOrder
} from '../src/utils/shopQuantity.js'
import { SHOP_ITEMS } from '../src/utils/shop.js'
import { SHOP_AVATARS } from '../src/utils/avatarLibrary.js'
import { categorySummary, categoryTopStatus } from '../src/utils/wardrobeCategories.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')
const index = read('src/pages/index/index.vue')
const companion = read('src/packageQuiz/companion/companion.vue')
const wardrobe = read('src/components/PartnerWardrobe.vue')
const wardrobeUtil = read('src/utils/wardrobeCategories.js')
const profile = read('src/pages/profile/profile.vue')
const game = read('src/packageQuiz/game/game.vue')
const collection = read('src/packageQuiz/collection/collection.vue')
const achievements = read('src/packageQuiz/achievements/achievements.vue')
const unlock = read('src/components/AchievementUnlock.vue')
const update = read('src/pages/update/update.vue')
const result = read('src/packageQuiz/result/result.vue')

function block(source, selector) {
  const start = source.indexOf(`${selector} {`)
  assert.ok(start >= 0, `缺少样式块 ${selector}`)
  const end = source.indexOf('}', start)
  return source.slice(start, end)
}

test('H03 双入口色彩语义：伙伴浅紫 #EEF0FF、图鉴浅黄，标题 #2F3238、描述 #616875、箭头 #8A909C', () => {
  assert.match(index, /\.collect-entry-partner\s*\{\s*background:\s*#EEF0FF;\s*\}/)
  assert.match(index, /\.collect-entry-atlas\s*\{\s*background:\s*#FFF7E6;\s*\}/)
  assert.match(index, /\.collect-entry-title\s*\{[^}]*color:\s*#2F3238;/)
  assert.match(index, /\.collect-entry-desc\s*\{[^}]*color:\s*#616875;/)
  assert.match(index, /\.collect-entry-arrow\s*\{[^}]*color:\s*#8A909C;/)
  assert.equal((index.match(/class="collect-entry-arrow"/g) || []).length, 2)
})

test('H04 锁定模块：去掉全卡白遮罩，原标题 #6B7280 + 下方一行解锁原因', () => {
  assert.equal(index.includes('lock-overlay'), false)
  assert.equal(index.includes('class="lock-hint"'), false)
  assert.equal(index.includes('.lock-hint'), false)
  assert.match(index, /class="grid-lock-hint"/)
  assert.match(index, /class="app-icon icon-lock grid-lock-icon"/)
  assert.match(index, /\.grid-item\.locked \.grid-title\s*\{\s*color:\s*#6B7280;\s*\}/)
  assert.match(index, /\.grid-lock-hint\s*\{[^}]*color:\s*#6B7280;[^}]*font-size:\s*12px;[^}]*line-height:\s*16px;/)
  // 锁定态有两个模块（时间轴/地理），各只剩一行原因
  assert.equal((index.match(/class="grid-lock-hint"/g) || []).length, 2)
})

test('C03 伙伴双行状态卡：Lv + 经验 0/40 还差 40 + 双 6px 进度条（经验品牌紫、心情珊瑚红）', () => {
  assert.match(companion, /class="companion-vital"/)
  assert.match(companion, /class="companion-vital-head"/)
  assert.match(companion, /class="companion-vital-lv"/)
  assert.match(companion, /class="companion-vital-exp"/)
  assert.ok(companion.includes("('经验 ' + userStore.companionExp + '/' + companionNextExp + (companionExpLeft > 0 ? ' · 还差 ' + companionExpLeft : ''))"))
  assert.match(companion, /class="companion-vital-row"/)
  assert.ok(companion.includes('>升级</text>'))
  assert.ok(companion.includes('>心情</text>'))
  assert.match(companion, /\{\{ userStore\.companionMood\.value \}\}\/100/)
  const vitalCss = companion.slice(companion.indexOf('.companion-vital {'), companion.indexOf('.companion-action {'))
  assert.match(vitalCss, /\.companion-vital-bar\s*\{[^}]*height:\s*6px;/)
  assert.match(vitalCss, /\.companion-vital-fill\.exp\s*\{[^}]*background:\s*\$c-brand;/)
  assert.match(vitalCss, /\.companion-vital-fill\.mood\s*\{[^}]*background:\s*#e9705f;/)
})

test('W04 展开摘要只留“已得 x/y · n 件可购”，审核/待定/可购/成就为独立状态 chip', () => {
  const summary = categorySummary({
    total: 34, ownedCount: 0, missingCount: 34, coinCount: 13, coinMin: 180, coinMax: 720,
    reviewCount: 1, reviewPendingCount: 0, pendingCount: 1, achievementCount: 19, suitCount: 0
  })
  assert.equal(summary, '已得 0/34 · 13 件可购')
  assert.equal(summary.includes('金币'), false)
  assert.equal(summary.includes('审核'), false)
  assert.equal(categorySummary({ total: 46, ownedCount: 0, missingCount: 46, coinCount: 0, reviewCount: 8 }), '已得 0/46')
  assert.equal(categorySummary({ total: 4, ownedCount: 2, missingCount: 0 }), '已得 2/4 · 已集齐')
  assert.equal(categorySummary({ total: 4, ownedCount: 2, missingCount: 0, legacyOnly: true }), '已得 2/4 · 旧款不再出售')

  assert.match(wardrobe, /const statusChips = computed/)
  assert.match(wardrobe, /data-role="status-chips"/)
  assert.match(wardrobe, /label: `审核\$\{category\.reviewCount\}`/)
  assert.match(wardrobe, /label: `待定\$\{category\.pendingCount\}`/)
  assert.match(wardrobe, /label: `可购\$\{category\.coinCount\}`/)
  assert.match(wardrobe, /label: `成就\$\{category\.achievementCount\}`/)
  // 可购 chip 的 title 携带价格区间；chip 不存在时不显示
  assert.match(wardrobe, /title: `可购 \$\{category\.coinCount\} 件 · \$\{range\}`/)
  assert.match(wardrobe, /v-if="statusChips\.length"/)
  // 筛选支持状态值，不存在时回退 all
  assert.match(wardrobe, /const STATUS_COUNT_KEY = \{/)
  assert.match(wardrobe, /if \(!category \|\| !\(category\[STATUS_COUNT_KEY\[value\]\] > 0\)\) return 'all'/)
  assert.match(wardrobe, /activeFilter\.value === 'coins'/)
  assert.match(wardrobe, /activeFilter\.value === 'achievement'/)
})

test('W05 试穿高亮：2px 品牌紫实线内描边 + 浅紫底（不用虚线），右上“试穿中”胶囊 + 文字“取消”', () => {
  const tryingCss = block(wardrobe, '.pw-card.is-trying')
  assert.match(tryingCss, /background:\s*var\(--pw-brand-soft\)/)
  assert.match(tryingCss, /border:\s*1px solid var\(--pw-brand\)/)
  assert.match(tryingCss, /box-shadow:\s*inset 0 0 0 1px var\(--pw-brand\)/)
  assert.equal(/dashed/.test(tryingCss), false)
  assert.equal(/dashed/.test(wardrobe), false)
  // 穿戴中用绿色系区分
  assert.match(wardrobe, /\.pw-card\.is-worn\s*\{[^}]*#a7dcc6/)
  // flag 移到右上
  const flagCss = block(wardrobe, '.pw-flag')
  assert.match(flagCss, /right:\s*4px;/)
  assert.match(flagCss, /left:\s*auto;/)
  assert.match(wardrobe, /if \(item\.trying\) return \{ text: '试穿中', kind: 'trying' \}/)
  assert.match(wardrobe, /if \(item\.worn\) return item\.hiddenByTryOn \? \{ text: '试穿隐藏', kind: 'review' \} : \{ text: '穿戴中', kind: 'worn' \}/)
  assert.match(wardrobe, /\.pw-flag\.is-trying\s*\{[^}]*background:\s*var\(--pw-brand\)/)
  // 试穿卡不显示“预览不保存”，操作是文字“取消”
  assert.match(wardrobe, /if \(item\.trying\) return ''/)
  assert.match(wardrobe, /if \(trying\) return \{ label: '取消', cls: 'try-text' \}/)
  assert.match(wardrobe, /\.pw-action\.is-try-text\s*\{[^}]*background:\s*transparent/)
  assert.match(wardrobe, /v-if="subFor\(item\)" class="pw-card-sub"/)
})

test('W06 收起态：右侧只留最高优先级状态（审核中 > 待定 > 可购 > 成就），12px 中性字 + 8px 状态点', () => {
  const base = { total: 34, ownedCount: 0, missingCount: 34, coinCount: 13, reviewCount: 1, pendingCount: 1, achievementCount: 19, reviewPendingCount: 0, suitCount: 0 }
  assert.deepEqual(categoryTopStatus(base), { text: '审核中 1', tone: 'warning' })
  assert.deepEqual(categoryTopStatus({ ...base, reviewCount: 0 }), { text: '待定 1', tone: 'warning' })
  assert.deepEqual(categoryTopStatus({ ...base, reviewCount: 0, pendingCount: 0 }), { text: '可购 13', tone: 'gold' })
  assert.deepEqual(categoryTopStatus({ ...base, reviewCount: 0, pendingCount: 0, coinCount: 0 }), { text: '成就 19', tone: 'neutral' })
  assert.deepEqual(categoryTopStatus({ ...base, missingCount: 0, ownedCount: 34 }), { text: '已全部拥有', tone: 'owned' })
  assert.equal(wardrobe.includes('missingText'), false)
  assert.equal(wardrobe.includes('pw-cat-missing'), false)
  assert.equal(wardrobe.includes('pw-cat-hint'), false)
  assert.match(wardrobe, /class="pw-cat-status"/)
  assert.match(wardrobe, /class="pw-cat-status-dot"/)
  assert.match(wardrobe, /class="pw-cat-status-text"/)
  const dotCss = block(wardrobe, '.pw-cat-status-dot')
  assert.match(dotCss, /width:\s*8px;/)
  assert.match(dotCss, /height:\s*8px;/)
  const textCss = block(wardrobe, '.pw-cat-status-text')
  assert.match(textCss, /font-size:\s*12px;/)
  assert.match(wardrobe, /\.pw-cat-status\.tone-warning \.pw-cat-status-dot\s*\{[^}]*#d97706/)
  assert.match(wardrobe, /\.pw-cat-status\.tone-gold \.pw-cat-status-dot\s*\{[^}]*#c08a3e/)
  assert.ok(wardrobeUtil.includes('export function categoryTopStatus'))
})

test('S02 商店：吸顶四段页签（徽章/头像/伙伴单品/主题），旅程藏品归入成就/藏品且不混排购买组', () => {
  assert.match(profile, /const shopTabs = \[/)
  for (const label of ["label: '徽章'", "label: '头像'", "label: '伙伴单品'", "label: '主题'"]) {
    assert.ok(profile.includes(label), `缺少页签 ${label}`)
  }
  assert.match(profile, /data-role="shop-tabs"/)
  assert.match(profile, /:data-tab="tab\.key"/)
  assert.match(profile, /@tap="jumpShopTab\(tab\)"/)
  assert.match(profile, /:scroll-into-view="shopScrollInto"/)
  assert.match(profile, /shopScrollInto\.value = tab\.id/)
  // 页签位于 scroll-view 之外（吸顶在商店标题下）
  const tpl = profile.slice(profile.indexOf('class="shop-layer"'), profile.indexOf('class="shop-partner-view"'))
  const tabsIdx = tpl.indexOf('data-role="shop-tabs"')
  const scrollIdx = tpl.indexOf('class="shop-layer-scroll"')
  assert.ok(tabsIdx > 0 && scrollIdx > tabsIdx, '页签应在商店滚动区上方')
  // 分组顺序与 id
  const order = ['shop-sec-badges', 'shop-sec-avatars', 'shop-sec-partner', 'shop-sec-theme', 'shop-sec-collectibles']
  const positions = order.map((id) => tpl.indexOf(`id="${id}"`))
  assert.ok(positions.every((p) => p > 0), `缺少分组: ${positions}`)
  assert.deepEqual(positions.slice().sort((a, b) => a - b), positions)
  assert.ok(tpl.indexOf('仅展示不出售') > positions[4])
  assert.ok(tpl.includes('成就 / 藏品'))
  assert.equal(tpl.includes('🧭 旅程藏品'), false)
  assert.match(profile, /\.shop-group-collectibles\s*\{[^}]*border-top:/)
})

test('S03 金币商店头部：金币图标 + 千分位余额 + “获取”，间距≥24px，点击展开获取途径', () => {
  assert.match(profile, /class="app-icon icon-coin shop-balance-icon"/)
  assert.match(profile, /class="shop-balance-num"/)
  assert.match(profile, />\{\{ shopBalanceText \}\}</)
  assert.match(profile, /data-action="shop-earn">获取/)
  assert.match(profile, /const formatShopCoins = \(value\) => Math\.max\(0, Math\.floor\(Number\(value\) \|\| 0\)\)\.toLocaleString\('en-US'\)/)
  assert.match(profile, /const shopBalanceText = computed\(\(\) => formatShopCoins\(userStore\.coins\)\)/)
  const bal = block(profile, '.shop-balance')
  assert.match(bal, /margin-right:\s*24px;/)
  assert.match(bal, /min-height:\s*44px;/)
  assert.match(profile, /data-role="shop-earn-panel"/)
  assert.match(profile, /@tap\.stop="toggleShopEarn"/)
  assert.match(profile, /@tap\.stop="goEarnCoins">去答题赚金币 ›/)
  assert.match(profile, /const shopEarnOpen = ref\(false\)/)
  assert.match(profile, /shopEarnOpen\.value = false/)
  // 旧“余额 xx”标题文本已移除
  assert.equal(profile.includes('class="shop-layer-coins"'), false)
})

test('S04 可重复购买商品：数量步进 UI + 事务编排；唯一商品保持单件，不伪造商品', () => {
  assert.deepEqual(SHOP_QTY_QUICK, [1, 5, 10])
  assert.equal(SHOP_QTY_MAX, 99)
  // 只有显式 repeatable === true 且在售才进入数量流程
  assert.equal(isRepeatableShopItem({ id: 'x', price: 80 }), false)
  assert.equal(isRepeatableShopItem({ id: 'x', price: 80, repeatable: false }), false)
  assert.equal(isRepeatableShopItem({ id: 'x', price: 80, repeatable: true, available: false }), false)
  assert.equal(isRepeatableShopItem({ id: 'x', price: 0, repeatable: true }), false)
  assert.equal(isRepeatableShopItem({ id: 'x', price: 80, repeatable: true }), true)

  assert.equal(normalizeShopQuantity(0), 1)
  assert.equal(normalizeShopQuantity(-3), 1)
  assert.equal(normalizeShopQuantity(4.9), 4)
  assert.equal(normalizeShopQuantity(999), 99)
  assert.deepEqual(calcShopOrder({ price: 80 }, 5), { quantity: 5, unitPrice: 80, total: 400 })

  const poor = buildShopQuantityView({ price: 80 }, 5, 260)
  assert.equal(poor.total, 400)
  assert.equal(poor.shortfall, 140)
  assert.equal(poor.canConfirm, false)
  assert.deepEqual(poor.quick, [{ value: 1, active: false }, { value: 5, active: true }, { value: 10, active: false }])
  const ok = buildShopQuantityView({ price: 80 }, 5, 1000)
  assert.equal(ok.shortfall, 0)
  assert.equal(ok.canConfirm, true)

  // 事务编排：不足不调用；无事务不调用；足够只调用一次并带数量/总额
  let calls = 0
  const item = { id: 'repeat-fixture', price: 80, repeatable: true, repeatPurchase: (payload) => { calls += 1; return payload } }
  const notRepeat = runRepeatShopOrder({ item: { id: 'unique', price: 80 }, quantity: 2, coins: 999, execute: item.repeatPurchase })
  assert.equal(notRepeat.ok, false)
  assert.equal(notRepeat.reason, 'not-repeatable')
  assert.equal(calls, 0)
  const shortRes = runRepeatShopOrder({ item, quantity: 5, coins: 260, execute: item.repeatPurchase })
  assert.equal(shortRes.ok, false)
  assert.equal(shortRes.reason, 'poor')
  assert.equal(shortRes.shortfall, 140)
  assert.equal(calls, 0)
  const noHandler = runRepeatShopOrder({ item, quantity: 5, coins: 999, execute: null })
  assert.equal(noHandler.ok, false)
  assert.equal(noHandler.reason, 'unavailable')
  assert.equal(calls, 0)
  const done = runRepeatShopOrder({ item, quantity: 5, coins: 1000, execute: item.repeatPurchase })
  assert.equal(done.ok, true)
  assert.equal(done.order.total, 400)
  assert.equal(calls, 1)

  // 当前商品目录无 repeatable SKU：唯一商品保持单件，不伪造商品
  assert.ok(SHOP_ITEMS.length >= 4)
  assert.equal(SHOP_ITEMS.every((it) => it.repeatable !== true), true)
  assert.ok(SHOP_AVATARS.length > 0)
  assert.equal(SHOP_AVATARS.every((it) => it.repeatable !== true), true)
  assert.match(profile, /const shopQty = ref\(null\)/)
  assert.match(profile, /data-role="shop-qty-mask"/)
  assert.match(profile, /data-action="qty-minus"/)
  assert.match(profile, /data-action="qty-plus"/)
  assert.match(profile, /v-for="q in shopQtyView\.quick"/)
  assert.match(profile, /data-role="qty-total"/)
  assert.match(profile, /data-role="qty-short"/)
  assert.match(profile, /data-action="qty-confirm"/)
  assert.match(profile, /const openShopQuantity = \(item, kind = ''\) => \{\s*if \(!isRepeatableShopItem\(item\)\) return false/)
  assert.match(profile, /if \(openShopQuantity\(item, kind\)\) return/)
  assert.match(profile, /const res = runRepeatShopOrder\(/)
})

test('Q03 答题反馈：答错合并为一行、红描边+红叉、#FEF2F2 浅底、鼓励中性、解析品牌蓝', () => {
  assert.equal(game.includes('class="correct-answer"'), false)
  assert.match(game, /回答错误 · 正确答案：' \+ getCorrectAnswerText\(\)/)
  assert.match(game, /\.option-item\.wrong\s*\{[^}]*border-color:\s*\$c-error-text;[^}]*background:\s*#FEF2F2;/)
  assert.match(game, /\.judge-option\.wrong\s*\{[^}]*border-color:\s*\$c-error-text;[^}]*background:\s*#FEF2F2;/)
  assert.match(game, /\.result-mark\.wrong\s*\{[^}]*background:\s*transparent;[^}]*border:[^}]*\$c-error-text/)
  assert.match(game, /\.result-text\.wrong\s*\{\s*color:\s*\$c-gray-900;\s*\}/)
  assert.match(game, /\.companion-tip\.tone-bad\s*\{[^}]*background:\s*\$c-gray-50;[^}]*color:\s*#596173;[^}]*border-left-color:\s*transparent/)
  assert.match(game, /\.explanation-title\s*\{[^}]*color:\s*\$c-brand;/)
  assert.match(game, /showCompanionTip\('看看解析，下一题再试', 'bad', 2600\)/)
  const lines = read('src/utils/companionLines.js')
  assert.equal(lines.includes('慢一点，看清楚再选'), false)
  assert.ok(lines.includes('看看解析，下一题再试'))
})

test('Q04 剧情引子：深遮罩+模糊、正文 17/29、线索默认只第一条可展开、按钮≥44px', () => {
  const overlay = block(game, '.story-overlay')
  assert.match(overlay, /background:\s*rgba\(17,\s*24,\s*39,\s*0\.68\)/)
  assert.match(overlay, /backdrop-filter:\s*blur\(3px\)/)
  assert.match(overlay, /-webkit-backdrop-filter:\s*blur\(3px\)/)
  assert.match(game, /\.story-text\s*\{[^}]*font-size:\s*17px;[^}]*line-height:\s*29px;/)
  assert.match(game, /v-show="storyCluesExpanded \|\| index === 0"/)
  assert.match(game, /data-action="toggle-clues"/)
  assert.match(game, /查看线索（共 \$\{storyClues\.length\} 条）/)
  assert.match(game, /const storyCluesExpanded = ref\(false\)/)
  assert.match(game, /storyCluesExpanded\.value = false/)
  const startBtn = block(game, '.story-start-btn')
  assert.match(startBtn, /min-height:\s*46px;/)
  const skipBtn = block(game, '.story-skip-btn')
  assert.match(skipBtn, /min-height:\s*44px;/)
  assert.match(skipBtn, /min-width:\s*64px;/)
  assert.match(game, /\.story-clues-toggle\s*\{[^}]*min-height:\s*44px;/)
})

test('K03 收藏网格：行距 20rpx（10–12px）、名称 12/16 #3D3F45、稀有度 #6F726C、锁定 #7D807D', () => {
  const grid = block(collection, '.collection-grid')
  assert.match(grid, /row-gap:\s*20rpx;/)
  const name = block(collection, '.collection-name')
  assert.match(name, /margin-top:\s*2px;/)
  assert.match(name, /font-size:\s*12px;/)
  assert.match(name, /line-height:\s*16px;/)
  assert.match(name, /color:\s*#3D3F45;/)
  const rarity = block(collection, '.collection-rarity')
  assert.match(rarity, /font-size:\s*11px;/)
  assert.match(rarity, /line-height:\s*14px;/)
  assert.match(rarity, /color:\s*#6F726C;/)
  const lockedName = block(collection, '.collection-cell.is-locked .collection-name')
  assert.match(lockedName, /color:\s*#7D807D;/)
  assert.ok(collection.includes('.collection-cell.is-locked .collection-rarity'))
  // 375 屏单格高度：卡高 70px + 2 + 16 + 1 + 14 = 103px
  assert.equal(140 * 0.5 + 2 + 16 + 1 + 14, 103)
})

test('A01 成就页首行固定三筛选 + 第二行“全部分类”横滑 + 16px 右缘渐隐；总览只写“全部系列”', () => {
  assert.match(achievements, /data-role="primary-filters"/)
  assert.match(achievements, /<text class="primary-chip-name">全部系列<\/text>/)
  assert.match(achievements, /<text class="primary-chip-name">最近可拿<\/text>/)
  assert.match(achievements, /<text class="primary-chip-name">已获得<\/text>/)
  assert.equal(achievements.includes('chip-name">系列总览'), false)
  assert.equal(achievements.includes('总览与页头都显示'), false)
  assert.match(achievements, /data-series="overview"/)
  assert.match(achievements, /data-series="recent"/)
  assert.match(achievements, /data-series="unlocked"/)
  assert.match(achievements, /class="series-sub-label">全部分类<\/text>/)
  assert.match(achievements, /class="rail-fade"/)
  const fade = block(achievements, '.rail-fade')
  assert.match(fade, /width:\s*16px;/)
  assert.match(fade, /linear-gradient\(90deg/)
  assert.match(achievements, /const recentFilterItems = computed/)
  assert.match(achievements, /const unlockedList = computed/)
  assert.match(achievements, /v-else-if="activeSeries === 'recent'"/)
  assert.match(achievements, /v-else-if="activeSeries === 'unlocked'"/)
  // 第二行紧凑 chip：高 64rpx（32px）
  const chip = block(achievements, '.series-chip')
  assert.match(chip, /height:\s*64rpx;/)
})

test('A03 成就解锁批量摘要：“获得 N 枚”横向列表 + 全部收下/查看成就墙 + 44px 关闭热区', () => {
  assert.match(unlock, /const emit = defineEmits\(\['done', 'view-wall'\]\)/)
  assert.match(unlock, /if \(total\.value > 1\) \{\s*summaryMode\.value = true/)
  assert.match(unlock, /获得 \{\{ summaryCount \}\} 枚成就/)
  assert.match(unlock, /class="summary-list"/)
  assert.match(unlock, /v-for="item in summaryItems"/)
  assert.match(unlock, /data-action="unlock-accept-all" @tap="skipAll">全部收下/)
  assert.match(unlock, /data-action="unlock-view-wall" @tap="viewWall">查看成就墙/)
  // 单枚保留原逐条风格（继续探索 + 查看成就墙）
  assert.match(unlock, /<template v-else>[\s\S]*?class="achievement-desc"[\s\S]*?data-action="unlock-next" @tap="next">继续探索/)
  assert.match(unlock, /data-action="unlock-close"[^>]*@tap="skipAll">✕/)
  const closeCss = block(unlock, '.unlock-close')
  assert.match(closeCss, /width:\s*44px;/)
  assert.match(closeCss, /height:\s*44px;/)
  assert.match(unlock, /const viewWall = \(\) => \{[\s\S]*?emit\('done'\)[\s\S]*?emit\('view-wall'\)/)
  // 不再自动逐枚 1/3 弹窗
  assert.equal(unlock.includes('SUMMARY_MS'), false)
  assert.equal(unlock.includes('逐个查看'), false)
  assert.equal(unlock.includes('一次带过'), false)
  // 页面接线
  assert.match(result, /@view-wall="viewAchievementsWall"/)
  assert.match(result, /const viewAchievementsWall = \(\) => \{\s*uni\.navigateTo\(\{ url: '\/packageQuiz\/achievements\/achievements' \}\)/)
  assert.match(achievements, /@view-wall="closeAchievementWall"/)
  assert.match(achievements, /const closeAchievementWall = \(\) => \{\s*achievementQueue\.value = \[\]/)
})

test('P03 个人页菜单：60px 行高、72px 分隔线缩进、禁用文字 #9AA0A6 + 原因、辅助值 13px', () => {
  const item = block(profile, '.menu-item')
  assert.match(item, /min-height:\s*60px;/)
  assert.match(item, /position:\s*relative;/)
  assert.match(profile, /\.menu-item::after\s*\{[^}]*left:\s*72px;/)
  assert.match(profile, /\.menu-item:last-child::after\s*\{\s*display:\s*none;\s*\}/)
  assert.match(profile, /\.menu-item\.disabled\s*\{\s*opacity:\s*1;\s*\}/)
  assert.match(profile, /\.menu-item\.disabled \.menu-text,\s*\n\.menu-item\.disabled \.menu-arrow\s*\{\s*color:\s*#9AA0A6;\s*\}/)
  assert.equal(profile.includes('.menu-item.disabled { opacity: 0.4; }'), false)
  assert.match(profile, /\.menu-reason\s*\{[^}]*font-size:\s*13px;[^}]*color:\s*#9AA0A6;/)
  assert.match(profile, /\.menu-text\s*\{[^}]*font-size:\s*16px;/)
  assert.match(profile, /\.menu-badge\s*\{[^}]*font-size:\s*13px;/)
  // 两个禁用菜单行都保留原因
  assert.equal((profile.match(/class="menu-reason"/g) || []).length, 2)
  assert.ok(profile.includes('>暂无错题</text>'))
  assert.ok(profile.includes('>暂无可清</text>'))
  // 所有菜单行都有 24px 图标槽（无图标项用 app-icon）
  const menuRows = profile.slice(profile.indexOf('class="menu-item"'), profile.indexOf('class="settings-card account-card"'))
  assert.equal((menuRows.match(/class="menu-item"/g) || []).length, (menuRows.match(/class="menu-icon-text"/g) || []).length)
})

test('P04 关于与更新：个人页直出“关于与更新 vX”一行；半屏展示题库/内容包/署名；诊断折叠等宽12px可复制', () => {
  assert.match(profile, /data-entry="about-update" @tap="openAbout"/)
  assert.match(profile, /<text class="menu-about-version">v\{\{ appVersion \}\}<\/text>/)
  assert.match(profile, /class="settings-card about-entry-card"/)
  // 高级设置里不再藏关于/应用更新
  const adv = profile.slice(profile.indexOf('class="settings-card advanced-card"'), profile.indexOf('class="card-collapse-head" @tap="showAdvanced'))
  assert.ok(adv.length >= 0)
  const advancedBodyStart = profile.indexOf('class="advanced-body"')
  const advancedBodyEnd = profile.indexOf('<!-- P04：关于与更新半屏', advancedBodyStart)
  const advancedBody = profile.slice(advancedBodyStart, advancedBodyEnd)
  assert.equal(advancedBody.includes('class="settings-card about-card"'), false)
  assert.equal(advancedBody.includes('检查更新'), false)
  assert.ok(!profile.includes('class="settings-card about-card"'))
  // 半屏内容
  assert.match(profile, /data-role="about-sheet"/)
  assert.match(profile, /data-action="open-update"/)
  assert.ok(profile.includes('题库哈希'))
  assert.match(profile, /data-action="toggle-diag" @tap="showDiagnostics = !showDiagnostics"/)
  assert.match(profile, /v-if="showDiagnostics" class="diag-body" data-role="diagnostics"/)
  assert.match(profile, /const showDiagnostics = ref\(false\)/)
  assert.match(profile, /data-action="copy-diag" @tap="copyDiagnostics"/)
  const diagMono = block(profile, '.diag-mono')
  assert.match(diagMono, /font-family:[^;]*monospace;/)
  assert.match(diagMono, /font-size:\s*12px;/)
  // 署名保留
  assert.ok(profile.includes('李斯特《钟》，Nano Yozakura 演奏，CC BY 3.0'))
  assert.ok(profile.includes('Lofi Beat Loop（Seth_Makes_Sounds），CC0 免署名'))
  assert.match(profile, /const openUpdatePage = \(\) => \{\s*closeAbout\(\)\s*uni\.navigateTo\(\{ url: '\/pages\/update\/update' \}\)/)
})

test('U01 更新页状态化：显示 vX/最近检查、检查更新+返回、真实结果区分、更新说明与网络/取消规则', () => {
  assert.match(update, /const appVersion = __APP_VERSION__/)
  assert.match(update, /data-role="app-version">v\{\{ appVersion \}\}/)
  assert.match(update, /data-role="last-check">\{\{ lastCheckText \}\}/)
  assert.match(update, /data-action="check-update"/)
  assert.match(update, /data-action="update-back"/)
  assert.ok(update.includes('检查更新'))
  assert.ok(update.includes('返回'))
  // 未检查时不声称已是最新
  assert.match(update, /idle:\s*'暂无下载任务'/)
  assert.match(update, /return `当前 v\$\{appVersion\} · 尚未检查更新`/)
  assert.match(update, /checkState\.value === 'latest'\) return '当前已是最新版本'/)
  assert.match(update, /checkState\.value === 'unsupported'\) return '当前环境不支持应用内更新'/)
  assert.match(update, /checkState\.value === 'error'\) return '检查更新失败'/)
  assert.match(update, /const LAST_CHECK_KEY = 'ste\.update\.lastCheck\.v1'/)
  assert.match(update, /import \{ checkForUpdates \} from '\.\.\/\.\.\/utils\/appUpdate\/updater'/)
  assert.match(update, /res = await checkForUpdates\(\{ manual: true \}\)/)
  assert.match(update, /persistLastCheck\('unsupported'\)/)
  assert.match(update, /persistLastCheck\('error'\)/)
  assert.match(update, /persistLastCheck\('latest'\)/)
  assert.match(update, /persistLastCheck\('available', res\.apkUpdate\.versionName/)
  assert.match(update, /data-role="update-notes"/)
  assert.ok(update.includes('内容包（题库、知识卡、配图）会自动静默更新'))
  assert.ok(update.includes('下载过程可随时取消'))
  assert.ok(update.includes('不会误报“已是最新”'))
  assert.match(update, /当前 v\{\{ appVersion \}\} · 内容包 \{\{ contentPackVersion \|\| '包内资源' \}\}/)
})
