import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  unlockKnowledgeCards,
  settleCompanion,
  settleCardSetRewards,
  normalizeCompanionFields,
  getGroupCards,
  cardSetGiftId
} from '../src/utils/companion.js'
import { LEGACY_GIFT_ITEM_IDS, applyLegacyWardrobeRefund } from '../src/utils/legacyWardrobeRefund.js'
import { migrateLegacyWardrobe } from '../src/utils/companion.js'
import { normalizeLayerPayload } from '../src/utils/layerMerge.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')
const clone = (value) => JSON.parse(JSON.stringify(value))

const OLD_GIFTS = ['hair-buns', 'hat-graduate', 'ear-chain', 'back-pack']
const HISTORY_UPPER_CARDS = getGroupCards('history:upper').slice(0, 5).map((card) => card.id)

function completedHistoryUser(extra = {}) {
  return {
    coins: 0,
    companionCards: { owned: [], dup: {} },
    companionCardSets: { claimed: [], seeded: false },
    companionOutfits: { owned: [], layers: {}, legacyItemRefunds: {}, outfitRefunds: {}, wearing: '', wearingCharacter: '' },
    ...extra
  }
}

function assertNoOldGifts(user) {
  const owned = user.companionOutfits.owned || []
  for (const id of OLD_GIFTS) {
    assert.equal(owned.includes(id), false, `owned 不应包含旧赠品 ${id}`)
  }
}

test('QA-215-02 新用户 5 卡解锁：不发放 4 件旧赠品；探索+结算链路过滤；2 次冷启动 0 迁移弹窗', () => {
  let user = completedHistoryUser()
  const unlocked = unlockKnowledgeCards(user, HISTORY_UPPER_CARDS)
  assert.equal(unlocked.result.ok, true)
  assert.equal(unlocked.result.count, 5)
  assert.deepEqual(unlocked.result.added.sort(), [...HISTORY_UPPER_CARDS].sort())
  assert.deepEqual(unlocked.result.newlyUnlockedGifts, [])
  user = unlocked.data
  assertNoOldGifts(user)
  assert.deepEqual(user.companionOutfits.legacyItemRefunds, {})

  // 访问个人页/伙伴页：settleCompanion / settleCardSetRewards / 再次 unlock 均不得补发旧赠品
  user = settleCompanion(user, '2026-12-20').user
  user = settleCardSetRewards(user).data
  user = unlockKnowledgeCards(user, HISTORY_UPPER_CARDS).data
  assertNoOldGifts(user)
  assert.deepEqual(user.companionOutfits.legacyItemRefunds, {})

  // 2 次冷启动：启动迁移均为 nochange，不触发迁移弹窗
  for (let i = 0; i < 2; i++) {
    const cold = migrateLegacyWardrobe(clone(user))
    assert.equal(cold.reason, 'nochange', `第 ${i + 1} 次冷启动不应触发迁移`)
    assert.equal(cold.result.migrated, false)
    assert.equal(cold.result.refunded, 0)
    assert.equal(cold.result.skipped, true)
  }
  // 进入存储/云端归一也不得写入旧赠品
  const normalized = normalizeLayerPayload('user', clone(user))
  assertNoOldGifts(normalized)
  assert.equal(normalized.coins, 0)
})

test('QA-215-02 老档迁移后访问个人/伙伴页再重载：不补发旧赠品、不二次弹窗、账本不动', () => {
  const oldSave = {
    coins: 500,
    nickname: '老玩家',
    companionCards: { owned: [...HISTORY_UPPER_CARDS], dup: {} },
    companionCardSets: { claimed: ['history:upper'], seeded: true },
    companionOutfits: {
      owned: ['hair-short', ...OLD_GIFTS, 'hat-paper-boat'],
      layers: { hair: 'hair-short', headwear: 'hat-paper-boat' },
      legacyItemRefunds: {},
      outfitRefunds: {}
    }
  }
  const first = migrateLegacyWardrobe(clone(oldSave))
  assert.equal(first.result.ok, true)
  assert.equal(first.result.migrated, true)
  assert.equal(first.result.refunded, 180)
  assertNoOldGifts(first.data)
  assert.deepEqual(first.data.companionOutfits.owned, ['hat-paper-boat'])
  const ledgerAfterFirst = clone(first.data.companionOutfits.legacyItemRefunds)
  for (const id of OLD_GIFTS) {
    assert.equal(ledgerAfterFirst[id], 0, `旧赠品 ${id} 账本记 0 不退款`)
  }

  // 访问个人页/伙伴页：老档已集齐 5 张，settle/unlock 走全链路，不得把旧赠品写回 owned
  let afterVisit = clone(first.data)
  afterVisit = settleCompanion(afterVisit, '2026-12-20').user
  afterVisit = settleCardSetRewards(afterVisit).data
  afterVisit = unlockKnowledgeCards(afterVisit, HISTORY_UPPER_CARDS).data
  assertNoOldGifts(afterVisit)
  assert.deepEqual(afterVisit.companionOutfits.owned, ['hat-paper-boat'])
  assert.deepEqual(afterVisit.companionOutfits.legacyItemRefunds, ledgerAfterFirst, '访问页面不得改动退款账本')

  // 再重载：0 第二次迁移弹窗、不重复退款
  const reload = migrateLegacyWardrobe(clone(afterVisit))
  assert.equal(reload.reason, 'nochange')
  assert.equal(reload.result.migrated, false)
  assert.equal(reload.result.refunded, 0)
  assert.deepEqual(afterVisit.companionOutfits.legacyItemRefunds, ledgerAfterFirst)
  assert.equal(afterVisit.coins, 500 + 180)
})

test('QA-215-02 读档/结算全链路过滤 owned 旧件；已记账残留静默清理不再弹 0 金币', () => {
  // normalizeCompanionFields 读档过滤 owned/layers，账本原样保留
  const raw = {
    coins: 300,
    companionOutfits: {
      owned: [...OLD_GIFTS, 'hat-paper-boat'],
      layers: { headwear: 'hat-graduate', top: 'top-robe' },
      legacyItemRefunds: { 'hair-short': 180 }
    }
  }
  const norm = normalizeCompanionFields(raw)
  assert.deepEqual(norm.companionOutfits.owned, ['hat-paper-boat'])
  assert.equal(norm.companionOutfits.layers.headwear, '')
  assert.equal(norm.companionOutfits.layers.top, '')
  assert.deepEqual(norm.companionOutfits.legacyItemRefunds, { 'hair-short': 180 })

  // 旧版集卡赠品残留且账本已有记录：静默清理 owned，不产生新的迁移提示、不再退 0 金币
  const residue = {
    coins: 300,
    companionOutfits: {
      owned: ['hat-graduate', 'hat-paper-boat'],
      layers: { headwear: 'hat-paper-boat' },
      legacyItemRefunds: { 'hat-graduate': 0 }
    }
  }
  const pure = applyLegacyWardrobeRefund(residue)
  assert.equal(pure.changed, true)
  assert.equal(pure.migrated, false)
  assert.equal(pure.refunded, 0)
  assert.deepEqual(pure.outfitsPatch.owned, ['hat-paper-boat'])
  assert.deepEqual(pure.outfitsPatch.legacyItemRefunds, { 'hat-graduate': 0 })
  const cleaned = migrateLegacyWardrobe(residue)
  assert.equal(cleaned.result.migrated, false)
  assert.equal(cleaned.data.coins, 300)
  assert.deepEqual(cleaned.data.companionOutfits.owned, ['hat-paper-boat'])

  // cardSetGiftId 不返回旧件；集卡赠品映射仍保留但发放入口跳过旧件
  for (const key of ['history:upper', 'history:lower', 'geography:upper', 'morality:upper']) {
    assert.equal(cardSetGiftId(key), '')
  }
  assert.deepEqual([...LEGACY_GIFT_ITEM_IDS].sort(), [...OLD_GIFTS].sort())
  const companionSource = read('src/utils/companion.js')
  assert.match(companionSource, /isLegacyWardrobeItem\(giftId\)/)
})

test('QA-215-02 集卡/成套面板不展示旧赠品名与奖励图标，完成文案不带旧赠品；不伪造替代商品', () => {
  const companion = read('src/packageQuiz/companion/companion.vue')
  assert.equal(companion.includes('giftName'), false)
  assert.equal(companion.includes('cardSetGiftId'), false)
  assert.equal(companion.includes('指定单品'), false)
  assert.equal(companion.includes('赠指定单品'), false)
  assert.equal(companion.includes("'赠 '"), false)
  for (const id of OLD_GIFTS) assert.equal(companion.includes(id), false, id)
  for (const name of ['学士帽', '双肩包', '星垂长耳线', '双丸子']) {
    assert.equal(companion.includes(name), false, name)
  }
  assert.match(companion, /闯关解锁 · 集齐 5 张成套/)
  assert.match(companion, /group\.unlocked \? '已集齐' : '未解锁'/)
})

test('QA-215-01 A03 批量摘要 .summary-item-name 字号 20rpx → 22rpx（375 实测 ≥11px）', () => {
  const source = read('src/components/AchievementUnlock.vue')
  const start = source.indexOf('.summary-item-name {')
  assert.ok(start >= 0)
  const block = source.slice(start, source.indexOf('}', start))
  assert.match(block, /font-size:\s*22rpx;/)
  assert.equal(/font-size:\s*20rpx;/.test(block), false)
})
