import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  WARDROBE_GROUPS,
  WARDROBE_CATEGORY_ORDER,
  WARDROBE_PREF_KEY,
  itemAccessState,
  categoryHint,
  categorySummary,
  categoryTopStatus,
  categoryCurrentText,
  buildWardrobeViewModel,
  summarizeTryOn,
  previewConflicts,
  readWardrobePref,
  writeWardrobePref
} from '../src/utils/wardrobeCategories.js'
import {
  WARDROBE_SLOTS,
  SLOT_ITEMS,
  itemById,
  layerOwnedBy
} from '../src/utils/partnerItems.js'
import { shelfItemsOfSlot } from '../src/utils/partnerShelf.js'
import {
  removeLayer,
  wearLayer,
  buyLayer,
  buyLayers,
  normalizeCompanionFields
} from '../src/utils/companion.js'
import { APPAREL_BODY_B1_IDS } from '../src/v3/apparel-body-b1.js'
import { SUBJECT_SUITS } from '../src/utils/subjectSuits.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)) },
    removeItem: (key) => { map.delete(key) },
    dump: () => Object.fromEntries(map.entries())
  }
}

test('真实数据口径：19 槽 258 条登记、14 个上架分类 205 件（金币 86 / 审核 13 / 待定 2 / 套装 5 / 成就 99）', () => {
  assert.equal(WARDROBE_SLOTS.length, 19)
  const registered = WARDROBE_SLOTS.reduce((sum, slot) => sum + (SLOT_ITEMS[slot] || []).length, 0)
  assert.equal(registered, 258)

  const vm = buildWardrobeViewModel({})
  assert.equal(vm.categories.length, 14)
  assert.deepEqual(vm.categories.map((category) => category.key), [
    'headwear', 'hairClip', 'glasses', 'ear', 'mask', 'hairColor',
    'top', 'bottom', 'shoes', 'back', 'tool', 'iris', 'badge', 'bg'
  ])
  assert.deepEqual(WARDROBE_CATEGORY_ORDER.slice(0, 14), vm.categories.map((category) => category.key))
  assert.equal(vm.groups.length, 4)
  assert.equal(vm.legacyCategory, null)
  assert.equal(vm.totals.total, 205)
  assert.equal(vm.totals.coinCount, 86)
  assert.equal(vm.totals.reviewCount, 13)
  assert.equal(vm.totals.pendingCount, 2)
  assert.equal(vm.totals.suitCount, 5)
  assert.equal(vm.totals.achievementCount, 99)
  assert.equal(vm.totals.achievementReviewCount, 112)
  assert.equal(vm.totals.coinCount + vm.totals.achievementReviewCount + vm.totals.pendingCount + vm.totals.suitCount, 205)

  const sum = vm.categories.reduce((acc, category) => {
    acc.total += category.total
    acc.coins += category.coinCount
    acc.review += category.reviewCount
    acc.pending += category.pendingCount
    acc.suit += category.suitCount
    acc.ach += category.achievementCount
    return acc
  }, { total: 0, coins: 0, review: 0, pending: 0, suit: 0, ach: 0 })
  assert.deepEqual(sum, { total: 205, coins: 86, review: 13, pending: 2, suit: 5, ach: 99 })

  // 发夹 46（审核 8）、眼镜 15（金币 10 · 180–220 左右）、头饰 34
  const hairClip = vm.categories.find((category) => category.key === 'hairClip')
  assert.equal(hairClip.total, 46)
  assert.equal(hairClip.reviewCount, 8)
  assert.equal(hairClip.coinCount, 0)
  assert.equal(hairClip.hint, '8 件审核中')
  assert.equal(hairClip.hintTone, 'warning')
  // W04：展开摘要首行只保留“已得 x/y · n 件可购”，不再塞价格区间/审核/成就长句
  assert.equal(hairClip.summary, '已得 0/46')
  assert.equal(categorySummary(hairClip).includes('审核中'), false)
  // W06：收起态最高优先级状态
  assert.deepEqual(categoryTopStatus(hairClip), { text: '审核中 8', tone: 'warning' })
  const glasses = vm.categories.find((category) => category.key === 'glasses')
  assert.equal(glasses.total, 15)
  assert.equal(glasses.coinCount, 10)
  assert.equal(glasses.hint, '10 件可购')
  assert.equal(glasses.hintTone, 'gold')
  assert.equal(glasses.coinMin, 180)
  assert.equal(glasses.coinMax, 220)
  assert.equal(glasses.summary, '已得 0/15 · 10 件可购')
  assert.equal(glasses.summary.includes('金币'), false)
  assert.deepEqual(categoryTopStatus(glasses), { text: '可购 10', tone: 'gold' })
  const headwear = vm.categories.find((category) => category.key === 'headwear')
  assert.equal(headwear.total, 34)
  assert.equal(headwear.coinCount, 13)
  assert.equal(headwear.reviewCount, 1)
  assert.equal(headwear.pendingCount, 1)
  assert.equal(headwear.achievementCount, 19)
  assert.equal(headwear.summary, '已得 0/34 · 13 件可购')
  // 优先级：审核中 > 待定 > 可购 > 成就
  assert.deepEqual(categoryTopStatus(headwear), { text: '审核中 1', tone: 'warning' })

  // 身体足部 B1 的 18 件金币商品仍全部在架可购
  assert.equal(APPAREL_BODY_B1_IDS.length, 18)
  for (const id of APPAREL_BODY_B1_IDS) {
    const item = vm.byId.get(id)
    assert.ok(item, `${id} 应在上架分类`)
    assert.equal(item.accessState, 'coins', id)
    assert.equal(item.owned, false, id)
    assert.ok(item.price > 0, id)
  }
})

test('隐藏与审核规则：shelfHidden（cw4-clip-flag / mor-007）不进入任何分类与搜索，脏档 owned 也不当作已拥有', () => {
  const vm = buildWardrobeViewModel({ owned: ['cw4-clip-flag', 'mor-007', 'cw4-clip-test'], layers: { hairClip: 'cw4-clip-flag' } })
  assert.equal(vm.byId.has('cw4-clip-flag'), false)
  assert.equal(vm.byId.has('mor-007'), false)
  assert.equal(vm.categories.some((category) => category.items.some((item) => item.id === 'cw4-clip-flag')), false)
  assert.equal(Boolean(vm.legacyCategory && vm.legacyCategory.items.some((item) => item.id === 'cw4-clip-flag')), false)
  assert.equal(vm.totals.total, 205)

  const reviewItems = WARDROBE_SLOTS.flatMap((slot) => shelfItemsOfSlot(slot).filter((item) => item.contentHold && !item.contentApproved))
  assert.equal(reviewItems.length, 13)
  for (const raw of reviewItems) {
    const item = vm.byId.get(raw.id)
    assert.ok(item, raw.id)
    assert.equal(item.accessState, 'review', raw.id)
  }
  const firstReview = reviewItems[0]
  const dirty = buildWardrobeViewModel({ owned: [firstReview.id], layers: {} })
  const dirtyItem = dirty.byId.get(firstReview.id)
  assert.equal(dirtyItem.accessState, 'review')
  assert.equal(dirtyItem.owned, false, '未批准审核件即使脏档 owned 也不可视为已拥有')
  assert.equal(layerOwnedBy(firstReview.id, [firstReview.id], []), false)
  assert.equal(layerOwnedBy('cw4-clip-flag', ['cw4-clip-flag'], []), false)

  // 已批准但未发放：状态为待发放，不再显示“审核中”
  assert.equal(itemAccessState({ contentHold: true, contentApproved: true, achievement: true, price: 200 }), 'review-pending')
  assert.equal(itemAccessState({ contentHold: true, contentApproved: false, achievement: true, price: 200 }), 'review')
})

test('状态优先级互斥：审核 > 已拥有 > 待定 > 套装 > 成就 > 金币；审核/成就不可被金币购买覆盖', () => {
  assert.equal(itemAccessState({ contentHold: true, contentApproved: false, achievementPending: true, price: 200 }), 'review')
  assert.equal(itemAccessState({ achievementPending: true, achievement: true, price: 200 }), 'pending')
  assert.equal(itemAccessState({ suitUnlock: true, price: 200 }), 'suit')
  assert.equal(itemAccessState({ achievement: true, price: 200 }), 'achievement')
  assert.equal(itemAccessState({ price: 120 }), 'coins')
  assert.equal(itemAccessState({ price: 0 }), 'unavailable')

  const vm = buildWardrobeViewModel({
    owned: ['history-glasses', 'helm-diver'],
    achievements: ['ach-challenge-stars-300'],
    layers: { headwear: 'helm-diver', glasses: 'history-glasses' }
  })
  assert.equal(vm.byId.get('history-glasses').accessState, 'coins')
  assert.equal(vm.byId.get('history-glasses').owned, true)
  assert.equal(vm.byId.get('history-glasses').worn, true)
  assert.equal(vm.byId.get('helm-diver').owned, true)
  assert.equal(vm.byId.get('b6-hat-perfect-orbit').accessState, 'pending')
  assert.equal(vm.byId.get('b6-badge-perfect-star').accessState, 'pending')
  assert.equal(vm.byId.get('cw2-clip-satellite').accessState, 'achievement')
  assert.equal(vm.byId.get('history-bg').accessState, 'suit')

  const glasses = vm.categories.find((category) => category.key === 'glasses')
  assert.equal(glasses.total, 15)
  assert.equal(glasses.ownedCount, 1)
  assert.equal(glasses.missingCount, 14)
  assert.equal(glasses.wornItem.id, 'history-glasses')
  assert.equal(categoryCurrentText(glasses, 'shop'), '当前 · 史官明镜')

  // 套装背景：集齐本科 6 件后由 layerOwnedBy 派生为已拥有
  const suit = SUBJECT_SUITS[0]
  const ach = [suit.achievementId]
  const owned = [...suit.pieceIds]
  const suitVm = buildWardrobeViewModel({ owned, achievements: ach })
  assert.equal(suitVm.byId.get(suit.backgroundId).owned, true)
  assert.equal(suitVm.byId.get(suit.backgroundId).accessState, 'suit')

  // 已全部拥有时右侧提示转为已全部拥有
  const allGlasses = shelfItemsOfSlot('glasses').map((item) => item.id)
  const fullVm = buildWardrobeViewModel({ owned: allGlasses, achievements: [] })
  const fullGlasses = fullVm.categories.find((category) => category.key === 'glasses')
  assert.equal(fullGlasses.missingCount, 0)
  assert.equal(fullGlasses.hint, '已全部拥有')
  assert.equal(fullGlasses.hintTone, 'owned')
  assert.equal(categoryHint(fullGlasses), '已全部拥有')
  assert.match(categorySummary(fullGlasses), /已得 15\/15/)
})

test('我的旧款：仅已拥有或当前穿着的旧件进入条件组，不计数入 205，不泄露未拥有旧件', () => {
  const empty = buildWardrobeViewModel({})
  assert.equal(empty.groups.some((group) => group.key === 'legacy'), false)

  const vm = buildWardrobeViewModel({
    owned: ['face-glasses', 'hair-short', 'b6-hat-perfect-orbit'],
    layers: { glasses: 'face-glasses', face: 'face-mark', mouth: 'mouth-smile' }
  })
  assert.ok(vm.legacyCategory)
  assert.equal(vm.legacyCategory.name, '我的旧款')
  assert.equal(vm.legacyCategory.legacyOnly, true)
  assert.equal(vm.legacyCategory.missingCount, 0)
  assert.equal(vm.legacyCategory.hint, '仅已拥有')
  assert.match(vm.legacyCategory.summary, /旧款不再出售/)
  assert.deepEqual(categoryTopStatus(vm.legacyCategory), { text: '仅已拥有', tone: 'default' })
  assert.equal(vm.totals.total, 205, '旧款不重复计入上架 205 件')
  assert.equal(vm.categories[vm.categories.length - 1].key, 'legacy')
  assert.equal(vm.groups[vm.groups.length - 1].key, 'legacy')
  const legacyIds = vm.legacyCategory.items.map((item) => item.id)
  assert.ok(legacyIds.includes('face-glasses'))
  assert.ok(legacyIds.includes('hair-short'))
  assert.ok(legacyIds.includes('face-mark'), '当前穿着的未拥有旧件也要回显以便取下')
  assert.ok(legacyIds.includes('mouth-smile'))
  assert.equal(legacyIds.includes('b6-hat-perfect-orbit'), false, '在售待定件不属于旧款')
  assert.equal(legacyIds.includes('hair-galaxy'), false, '未拥有/未穿着的旧件不回显')
  const faceGlasses = vm.legacyCategory.items.find((item) => item.id === 'face-glasses')
  assert.equal(faceGlasses.accessState, 'legacy')
  assert.equal(faceGlasses.owned, true)
  const faceMark = vm.legacyCategory.items.find((item) => item.id === 'face-mark')
  assert.equal(faceMark.owned, false)
  assert.equal(faceMark.worn, true)
  assert.ok(['face-glasses', 'face-mark', 'mouth-smile'].includes(vm.legacyCategory.wornItem.id))
  assert.ok(vm.legacyCategory.items.filter((item) => item.worn).length >= 3)

  // 只穿在平台上但未拥有的旧件也进入旧款组
  const wornOnly = buildWardrobeViewModel({ layers: { face: 'face-mark' } })
  const wornIds = wornOnly.legacyCategory ? wornOnly.legacyCategory.items.map((item) => item.id) : []
  assert.ok(wornIds.includes('face-mark'))
})

test('试穿与商店共享计数/拥有权，但试穿隐藏与试穿金额只影响试穿模式', () => {
  const layers = { glasses: 'history-glasses', mask: 'mask-companion', headwear: 'hat-hourglass' }
  const tryOnMap = {
    headwear: { slot: 'headwear', item: itemById('helm-diver') },
    glasses: { slot: 'glasses', item: itemById('cw2-clip-satellite') }
  }
  const vm = buildWardrobeViewModel({
    owned: ['history-glasses', 'hat-hourglass'],
    achievements: [],
    layers,
    tryOnMap,
    mode: 'tryon'
  })
  assert.ok(vm.hiddenIds.has('history-glasses'), '潜水盔试穿隐藏已穿眼镜')
  assert.ok(vm.hiddenIds.has('mask-companion'), '潜水盔试穿隐藏已穿面具')
  const head = vm.categories.find((category) => category.key === 'headwear')
  assert.equal(head.tryingItem.id, 'helm-diver')
  assert.equal(head.currentText, '试穿 · 深海潜水盔')
  const glasses = vm.categories.find((category) => category.key === 'glasses')
  assert.equal(glasses.currentText, '试穿中隐藏 · 史官明镜')
  const hiddenGlasses = glasses.items.find((item) => item.id === 'history-glasses')
  assert.equal(hiddenGlasses.worn, true)
  assert.equal(hiddenGlasses.hiddenByTryOn, true)

  const shopVm = buildWardrobeViewModel({
    owned: ['history-glasses', 'hat-hourglass'],
    achievements: [],
    layers,
    tryOnMap,
    mode: 'shop'
  })
  assert.equal(shopVm.hiddenIds.size, 0, '商店模式不受伙伴页试穿态影响')
  const shopGlasses = shopVm.categories.find((category) => category.key === 'glasses')
  assert.equal(shopGlasses.currentTextShop, '当前 · 史官明镜')
  assert.equal(shopGlasses.items.some((item) => item.hiddenByTryOn || item.trying), false)

  // 试穿汇总：只统计未拥有的金币件；成就/审核等只算预览
  const reviewItem = shelfItemsOfSlot('headwear').find((item) => item.contentHold)
  const summary = summarizeTryOn([
    { slot: 'headwear', item: itemById('helm-diver') },
    { slot: 'glasses', item: itemById('cw2-clip-satellite') },
    { slot: 'headwear', item: reviewItem },
    { slot: 'glasses', item: itemById('history-glasses') }
  ], vm)
  assert.equal(summary.count, 4)
  assert.equal(summary.buyableCount, 1)
  assert.equal(summary.lockedCount, 3)
  assert.equal(summary.total, 720)
  assert.equal(summary.buyableEntries[0].id, 'helm-diver')
  assert.equal(summary.lockedEntries.some((entry) => entry.id === 'history-glasses'), true, '已拥有件不算可购')

  // 互斥探测与事务层同一口径
  const conflicts = previewConflicts(layers, 'headwear', 'helm-diver')
  const names = conflicts.map((entry) => entry.itemId).sort()
  assert.deepEqual(names, ['history-glasses', 'mask-companion'].sort())
  assert.deepEqual(previewConflicts({ glasses: 'history-glasses' }, 'mask', 'b6-mask-lucky-star').map((entry) => entry.itemId), ['history-glasses'])
  assert.deepEqual(previewConflicts({ mask: 'b6-mask-lucky-star' }, 'glasses', 'history-glasses').map((entry) => entry.itemId), ['b6-mask-lucky-star'])
})

test('记住分类偏好：首次默认收起；收起保留 lastCategory；显式收起状态不被自动展开', () => {
  const storage = makeStorage()
  const fresh = readWardrobePref(storage)
  assert.equal(fresh.initialized, false)
  assert.equal(fresh.openCategory, null)
  assert.equal(fresh.lastCategory, '')
  assert.equal(fresh.filter, 'all')

  assert.equal(writeWardrobePref({ openCategory: 'hairClip', lastCategory: 'hairClip', filter: 'owned' }, storage), true)
  const open = readWardrobePref(storage)
  assert.equal(open.initialized, true)
  assert.equal(open.openCategory, 'hairClip')
  assert.equal(open.lastCategory, 'hairClip')
  assert.equal(open.filter, 'owned')
  assert.ok(storage.dump()[WARDROBE_PREF_KEY])

  // 点“全部收起”：openCategory = null 被持久化，lastCategory 保留作为快捷入口
  writeWardrobePref({ openCategory: null, lastCategory: 'hairClip', filter: 'all' }, storage)
  const collapsed = readWardrobePref(storage)
  assert.equal(collapsed.initialized, true)
  assert.equal(collapsed.openCategory, null)
  assert.equal(collapsed.lastCategory, 'hairClip')
  assert.equal(collapsed.filter, 'all')

  const bad = makeStorage({ [WARDROBE_PREF_KEY]: '{oops' })
  assert.equal(readWardrobePref(bad).initialized, false)
  const weird = makeStorage({ [WARDROBE_PREF_KEY]: JSON.stringify({ openCategory: 123, lastCategory: null, filter: 'x' }) })
  const parsed = readWardrobePref(weird)
  assert.equal(parsed.openCategory, null)
  assert.equal(parsed.lastCategory, '')
  assert.equal(parsed.filter, 'all')
})

test('removeLayer 最小 action：只清指定槽，不恢复冲突件、不动拥有权与金币', () => {
  const base = normalizeCompanionFields({
    coins: 500,
    companionOutfits: {
      owned: ['helm-diver', 'top-robe', 'back-cape'],
      layers: { headwear: 'helm-diver', top: 'top-robe', back: 'back-cape' }
    }
  })
  const removed = removeLayer(base, 'headwear')
  assert.equal(removed.result.ok, true)
  assert.equal(removed.result.slot, 'headwear')
  assert.equal(removed.result.itemId, 'helm-diver')
  assert.equal(removed.data.companionOutfits.layers.headwear, '')
  assert.equal(removed.data.companionOutfits.layers.top, 'top-robe')
  assert.equal(removed.data.companionOutfits.layers.back, 'back-cape')
  assert.deepEqual(removed.data.companionOutfits.owned, base.companionOutfits.owned)
  assert.equal(removed.data.coins, 500)
  assert.equal(base.companionOutfits.layers.headwear, 'helm-diver', '不改写入参')

  const again = removeLayer(removed.data, 'headwear')
  assert.equal(again.result.ok, false)
  assert.equal(again.result.reason, 'empty')

  // 戴上潜水盔会摘下已有眼镜/面具（事务层），取下头盔不自动戴回
  const withGlasses = normalizeCompanionFields({
    coins: 500,
    companionOutfits: {
      owned: ['helm-diver', 'history-glasses'],
      layers: { glasses: 'history-glasses' }
    }
  })
  const helmWorn = wearLayer(withGlasses, 'headwear', 'helm-diver', true)
  assert.equal(helmWorn.result.ok, true)
  assert.ok(helmWorn.result.removed.some((entry) => entry.itemId === 'history-glasses'))
  assert.equal(helmWorn.data.companionOutfits.layers.glasses, '')
  assert.ok(helmWorn.data.companionOutfits.owned.includes('history-glasses'), '拥有权保留')
  const off = removeLayer(helmWorn.data, 'headwear')
  assert.equal(off.result.ok, true)
  assert.equal(off.data.companionOutfits.layers.glasses, '', '摘下头盔不自动恢复眼镜')
})

test('保留既有购买/穿戴/审核事务闸门：审核件与待定/成就件不可金币购买或正式穿戴', () => {
  const review = shelfItemsOfSlot('headwear').find((item) => item.contentHold)
  const user = normalizeCompanionFields({ coins: 5000, companionOutfits: { owned: [], layers: {} } })
  assert.equal(buyLayer(user, review.slot, review.id).result.ok, false)
  assert.equal(buyLayer(user, review.slot, review.id).result.reason, 'locked')
  assert.equal(buyLayers(user, [{ slot: review.slot, id: review.id }]).result.reason, 'locked')
  assert.equal(wearLayer(user, review.slot, review.id, true).result.reason, 'locked')
  assert.equal(buyLayer(user, 'headwear', 'b6-hat-perfect-orbit').result.reason, 'locked')
  assert.equal(buyLayer(user, 'hairClip', 'cw2-clip-satellite').result.reason, 'locked')
  assert.equal(buyLayer(user, 'bg', 'history-bg').result.reason, 'locked')

  // 金币件仍可正常购买并穿上（含身体足部 18 件）
  const bodyId = APPAREL_BODY_B1_IDS[0]
  const body = itemById(bodyId)
  const bought = buyLayer(user, body.slot, bodyId)
  assert.equal(bought.result.ok, true)
  assert.equal(bought.data.coins, 5000 - body.price)
  assert.ok(bought.data.companionOutfits.owned.includes(bodyId))
  assert.equal(bought.data.companionOutfits.layers[body.slot], bodyId)

  // 批量购买：只处理提交的金币条目；整单成功、扣一次总价；已拥有不重复扣费
  const entries = [{ slot: 'headwear', id: 'helm-diver' }, { slot: 'glasses', id: 'history-glasses' }]
  const batchUser = normalizeCompanionFields({ coins: 5000, companionOutfits: { owned: ['history-glasses'], layers: {} } })
  const batch = buyLayers(batchUser, entries)
  assert.equal(batch.result.ok, true)
  assert.equal(batch.result.cost, 720)
  assert.equal(batch.data.coins, 5000 - 720)
  assert.ok(batch.data.companionOutfits.owned.includes('helm-diver'))
  assert.ok(batch.data.companionOutfits.owned.includes('history-glasses'))
})

test('A 方案组件与两页接线：单开手风琴、默认收起、三列纵向网格、按需渲染 12、共享偏好、操作分离', () => {
  const comp = read('src/components/PartnerWardrobe.vue')
  const companion = read('src/packageQuiz/companion/companion.vue')
  const profile = read('src/pages/profile/profile.vue')
  const css = comp.slice(comp.indexOf('<style'))
  const template = comp.slice(0, comp.indexOf('<script'))

  // 单开手风琴：一次只存一个 openCategory；点击同一行收起；全部收起置 null 并保留 lastCategory
  assert.match(comp, /const openCategory = ref\(null\)/)
  assert.match(comp, /if \(openCategory\.value === key\) \{\s*collapseAll\(\)/)
  assert.match(comp, /openCategory\.value = null/)
  assert.match(comp, /lastCategory\.value = key/)
  assert.match(comp, /回到上次/)
  assert.match(comp, /全部收起/)
  // 首次默认收起：未初始化偏好时不自动展开；显式收起(null)也保持收起
  assert.match(comp, /const pref = readWardrobePref\(\)/)
  assert.match(comp, /if \(pref\.initialized\)/)
  // 三列纵向网格，无横向长拖
  assert.match(css, /\.pw-grid \{ display: grid; grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/)
  assert.equal(/scroll-x/.test(comp), false)
  assert.equal(/scroll-x/.test(companion), false)
  assert.equal(/partner-slot-scroll/.test(companion), false)

  // W06：分类行展示当前穿戴、已得/总数；右侧只保留最高优先级状态（12px 中性文字 + 8px 状态点）
  assert.match(template, /pw-cat-current/)
  assert.match(template, /pw-cat-count.*ownedCount.*total/)
  assert.match(template, /data-role="cat-status"/)
  assert.match(template, /topStatus\(category\)\.text/)
  assert.match(template, /pw-cat-status-dot/)
  assert.equal(template.includes('pw-cat-missing'), false)
  assert.equal(template.includes('pw-cat-hint'), false)
  assert.match(template, /data-category=/)
  assert.match(template, /上架 \{\{ viewModel\.totals\.total \}\} 件 · \{\{ viewModel\.totals\.coinCount \}\} 件金币 · \{\{ viewModel\.totals\.achievementReviewCount \}\} 件成就\/审核 · \{\{ viewModel\.totals\.pendingCount \}\} 件待定 · \{\{ viewModel\.totals\.suitCount \}\} 件套装/)

  // 只渲染展开分类 + 首屏 12 + 底部续载 12 + 懒加载
  assert.match(comp, /const INITIAL_BATCH = 12/)
  assert.match(comp, /const BATCH_STEP = 12/)
  assert.match(comp, /v-for="item in visibleItems"/)
  assert.match(comp, /v-if="currentCategory"/)
  assert.match(template, /lazy-load/)
  assert.match(comp, /visibleLimit\.value \+ BATCH_STEP/)
  // 未展开时不渲染任何卡片网格（收起态只渲染分类行）
  assert.ok(template.indexOf('class="pw-grid"') > template.indexOf('v-if="currentCategory"'))
  assert.ok(template.indexOf('class="pw-cat"') > template.indexOf('v-else'))

  // 搜索：展开后工具条入口、名称/获取方式过滤、空态可清空
  assert.match(template, /pw-search-toggle/)
  assert.match(template, /placeholder="搜索名称或获取方式"/)
  assert.match(comp, /item\.name \|\| ''\} \$\{item\.condition/)
  assert.match(template, /没找到这个名字/)
  assert.match(comp, /const clearFilters = \(\) => \{[\s\S]*?filter\.value = 'all'[\s\S]*?query\.value = ''/)
  // 筛选：全部 / 已得 / 未得；旧款不显示“未得”
  assert.match(template, /data-filter="all"/)
  assert.match(template, /data-filter="owned"/)
  assert.match(template, /data-filter="missing"/)
  assert.match(template, /v-if="!currentCategory\.legacyOnly"/)

  // 两页共享分类状态、操作分开
  assert.match(companion, /<PartnerWardrobe[\s\S]*?mode="tryon"/)
  assert.match(companion, /@tryon="pickLayer"/)
  assert.match(companion, /@wear="onWardrobeWear"/)
  assert.match(companion, /@remove="onWardrobeRemove"/)
  assert.match(companion, /@buy-all="buyAllTryOn"/)
  assert.match(profile, /<PartnerWardrobe[\s\S]*?mode="shop"/)
  assert.match(profile, /@wear="onWardrobeWear"/)
  assert.match(profile, /@buy="onWardrobeBuy"/)
  assert.match(profile, /@remove="onWardrobeRemove"/)
  assert.match(profile, /@done="closeShopPartner"/)
  assert.match(comp, /返回商品总览/)
  assert.match(comp, /shared|writeWardrobePref|readWardrobePref/)
  // 试穿/商店按钮文案区分
  assert.match(comp, /label: '试穿'/)
  assert.match(comp, /label: '购买'/)
  assert.match(comp, /label: '穿戴'/)
  assert.match(comp, /审核预览/)
  assert.match(comp, /审核中/)
  assert.match(comp, /待发放/)
  assert.match(comp, /成就预览/)
  assert.match(comp, /成就解锁/)
  assert.match(comp, /套装预览/)
  assert.match(comp, /集满解锁/)

  // 详情/取下/冲突确认：复用事务层互斥探测
  assert.match(comp, /previewConflicts\(props\.layers, item\.slot, item\.id\)/)
  assert.match(comp, /取下当前件/)
  assert.match(comp, /确认戴上/)
  assert.match(comp, /确认购买/)
  assert.match(comp, /整单含潜水盔/)
  assert.match(comp, /试穿潜水盔会暂时隐藏眼镜、面饰、耳饰、发夹/)
})

test('P3：审核件拒绝文案统一为内容审核中；无可购项时全部购买禁用且不提交事务', () => {
  const comp = read('src/components/PartnerWardrobe.vue')
  const companion = read('src/packageQuiz/companion/companion.vue')
  const profile = read('src/pages/profile/profile.vue')

  // P3-1：不再用“成就待定”描述审核件被拒
  assert.equal(/成就待定件，无法购买/.test(companion), false)
  assert.match(companion, /含内容审核中或已锁定的件，无法购买/)
  assert.match(comp, /内容审核中，暂不可购买/)
  assert.match(profile, /内容审核中，暂不可购买/)
  // 审核件优先于成就件判定（W04 新增状态筛选分支后，取 actionFor 的审核段检查）
  const shopReviewCheck = comp.slice(comp.indexOf("if (item.accessState === 'review') return { label: '审核中'"), comp.indexOf("if (item.accessState === 'pending') return { label: '成就待定'"))
  assert.match(shopReviewCheck, /审核中/)
  assert.match(comp, /item\.accessState === 'review-pending'\) return \{ label: '待发放'/)

  // P3-2：试穿汇总只提交可购金币件；可购为 0 时“购买”按钮禁用且 handler 直接 return
  assert.match(companion, /const tryOnBuyableEntries = computed/)
  assert.match(companion, /itemAccessState\(entry\.item\) === 'coins'/)
  assert.match(companion, /const entries = tryOnBuyableEntries\.value\.map/)
  assert.match(companion, /if \(!entries\.length\) return/)
  assert.match(companion, /boughtIds/)
  assert.match(companion, /const boughtIds = new Set\(entries\.map/)
  assert.match(companion, /另有 \$\{lockedLeft\} 件仅预览保留/)
  assert.match(comp, /'is-disabled': !tryOnSummary\.buyableCount/)
  assert.match(comp, /:data-disabled="tryOnSummary\.buyableCount \? 'false' : 'true'"/)
  assert.match(comp, /const requestBuyAll = \(\) => \{\s*const summary = tryOnSummary\.value\s*if \(!summary\.buyableCount\) return/)
  // 试穿价格只按 buyable 汇总（不再把所有锁定预览件计入金额）
  assert.match(comp, /summarizeTryOn\(tryOnEntries\.value, viewModel\.value\)/)
  assert.match(comp, /另有 \$\{summary\.lockedCount\} 件仅预览，不计入金额/)

  // 旧“全部购买”浮条与按槽横向长条已移除
  assert.equal(/partner-trybar/.test(companion.slice(0, companion.indexOf('<script'))), false)
  assert.equal(/partner-slot-list/.test(companion.slice(0, companion.indexOf('<script'))), false)
})
