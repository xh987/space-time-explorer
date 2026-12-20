import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ACHIEVEMENT_UNLOCK_DEFS,
  ACHIEVEMENT_UNLOCK_ITEM_LIST,
  ACHIEVEMENT_UNLOCK_ITEM_MAP,
  ACHIEVEMENT_UNLOCK_DEF_MAP,
  ACHIEVEMENT_ITEM_BINDINGS,
  ACHIEVEMENT_UNLOCK_PACKAGE,
  ACHIEVEMENT_CONTENT_APPROVED_IDS,
  computeAchievementUnlockRewardPlan,
  computeAchievementUnlockSettlement,
  evaluateUnlockCondition,
  getAchievementRewardItems,
  getUnlockAchievementProgress,
  isAchievementItemApproved,
  normalizeAchievementItemRewardPaid,
  settleAchievementUnlocks,
  summarizeUnlockStats
} from '../src/utils/achievementUnlocks.js'
import { itemById, layerOwnedBy } from '../src/utils/partnerItems.js'
import { shelfItemsOfSlot } from '../src/utils/partnerShelf.js'
import { buyLayer, wearLayer } from '../src/utils/companion.js'
import { normalizeLayerPayload, mergeLayerPayload } from '../src/utils/layerMerge.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

const RARITIES = new Set(['common', 'rare', 'epic', 'legendary', 'mythic'])
const SUBJECT_PREFIX = [
  ['his-', 'history'], ['geo-', 'geography'], ['mor-', 'morality'], ['bio-', 'biology'], ['che-', 'chemistry']
]
const mockSubjectOf = (qid) => {
  const hit = SUBJECT_PREFIX.find(([prefix]) => String(qid).startsWith(prefix))
  return hit ? hit[1] : null
}

function makeUserStore(owned = []) {
  return {
    coins: 888,
    exp: 999,
    companionOutfits: { owned: owned.slice(), layers: {} },
    saves: 0,
    grantCalls: [],
    saveToStorage() { this.saves += 1 },
    grantCompanionLayers(ids) {
      this.grantCalls.push(ids.slice())
      const added = []
      ids.forEach((id) => {
        if (!this.companionOutfits.owned.includes(id)) {
          this.companionOutfits.owned.push(id)
          added.push(id)
        }
      })
      if (added.length) this.saveToStorage()
      return { ok: true, added }
    }
  }
}

function makeGameStore(saved = {}) {
  return {
    achievements: Array.isArray(saved.achievements) ? saved.achievements.slice() : [],
    achievementItemRewardPaid: Array.isArray(saved.achievementItemRewardPaid) ? saved.achievementItemRewardPaid.slice() : [],
    achievementRewardPaid: Array.isArray(saved.achievementRewardPaid) ? saved.achievementRewardPaid.slice() : [],
    saves: 0,
    saveToStorage() { this.saves += 1 }
  }
}

test('100 件全覆盖：23 个成就、每件恰好绑定一个、奖励 4–5 件、分类/稀有度/审核分组与来源包一致', () => {
  assert.equal(ACHIEVEMENT_UNLOCK_PACKAGE.sha256, '42915c4fa1268e1d746464cc5e3ff5d48044657aea5c7fda234a60cbb8ac5f3e')
  assert.equal(ACHIEVEMENT_UNLOCK_PACKAGE.itemCount, 100)
  assert.equal(ACHIEVEMENT_UNLOCK_PACKAGE.achievementCount, 23)
  assert.equal(ACHIEVEMENT_UNLOCK_DEFS.length, 23)
  assert.equal(ACHIEVEMENT_UNLOCK_ITEM_LIST.length, 100)
  assert.equal(new Set(ACHIEVEMENT_UNLOCK_DEFS.map((def) => def.id)).size, 23)
  assert.equal(new Set(ACHIEVEMENT_UNLOCK_ITEM_LIST.map((item) => item.itemId)).size, 100)
  assert.equal(Object.keys(ACHIEVEMENT_ITEM_BINDINGS).length, 100)

  const rewardIds = []
  for (const def of ACHIEVEMENT_UNLOCK_DEFS) {
    assert.ok(def.name && def.desc, def.id)
    assert.ok(RARITIES.has(def.rarity), `${def.id} rarity=${def.rarity}`)
    assert.ok(def.rewardItemIds.length >= 4 && def.rewardItemIds.length <= 5, `${def.id} 奖励应 4–5 件`)
    rewardIds.push(...def.rewardItemIds)
  }
  // 每件恰好被一个成就奖励，总奖励池即 100 件
  assert.equal(rewardIds.length, 100)
  assert.equal(new Set(rewardIds).size, 100)
  assert.equal(new Set(rewardIds).size, ACHIEVEMENT_UNLOCK_ITEM_LIST.length)
  for (const item of ACHIEVEMENT_UNLOCK_ITEM_LIST) {
    const def = ACHIEVEMENT_UNLOCK_DEF_MAP[item.achievementId]
    assert.ok(def, `${item.itemId} 的成就 ${item.achievementId} 存在`)
    assert.ok(def.rewardItemIds.includes(item.itemId), `${item.itemId} 在成就奖励清单中`)
    assert.equal(item.contentHold, Boolean(def.contentHold), item.itemId)
  }
  // 内容审核分组：3 个成就共 14 件（5 + 5 + 4），其余 86 件正常发放
  const holdDefs = ACHIEVEMENT_UNLOCK_DEFS.filter((def) => def.contentHold)
  assert.equal(holdDefs.length, 3)
  const holdIds = ACHIEVEMENT_UNLOCK_ITEM_LIST.filter((item) => item.contentHold).map((item) => item.itemId)
  assert.equal(holdIds.length, 14)
  assert.equal(ACHIEVEMENT_UNLOCK_ITEM_LIST.filter((item) => !item.contentHold).length, 86)
  assert.ok(ACHIEVEMENT_UNLOCK_DEF_MAP['ach-content-civic-law-review'].contentHoldItemIds.includes('cw4-clip-flag'))
  assert.equal(ACHIEVEMENT_CONTENT_APPROVED_IDS.length, 0, '默认审核前不批准任何件')

  // 与正式目录 / 3D 目录逐件一致，且不可金币购买
  for (const item of ACHIEVEMENT_UNLOCK_ITEM_LIST) {
    const catalogItem = itemById(item.itemId)
    assert.ok(catalogItem, `${item.itemId} 应在正式目录`)
    const binding = ACHIEVEMENT_ITEM_BINDINGS[item.itemId]
    assert.ok(binding, item.itemId)
    assert.equal(catalogItem.achievement, item.achievementId, item.itemId)
    assert.equal(catalogItem.achievementPending, undefined, item.itemId)
    assert.equal(catalogItem.kind, 'achievement', item.itemId)
    assert.equal(Boolean(catalogItem.contentHold), item.contentHold, item.itemId)
    assert.equal(Boolean(catalogItem.achievementRewardOnly), true, item.itemId)
    assert.ok(catalogItem.condition.includes(item.achievementName), item.itemId)
    const before = { coins: 99999, companionOutfits: { owned: [], layers: {} } }
    const bought = buyLayer(before, catalogItem.slot, item.itemId)
    assert.equal(bought.result.ok, false, `${item.itemId} 不可金币购买`)
    assert.equal(bought.result.reason, 'locked', item.itemId)
    assert.equal(bought.data.coins, 99999, item.itemId)
    // 未发放入 owned 前，即使传 granted=true 也不能直接穿戴
    assert.equal(wearLayer(before, catalogItem.slot, item.itemId, true).result.ok, false, item.itemId)
  }

  // mor-007 保持 contentHold + shelfHidden，不在货架；其余审核件按成就锁定上架但不拥有
  const holdFlag = itemById('cw4-clip-flag')
  assert.equal(holdFlag.contentHold, true)
  assert.equal(holdFlag.shelfHidden, true)
  assert.equal(shelfItemsOfSlot('hairClip').some((row) => row.id === 'cw4-clip-flag'), false)
  assert.equal(layerOwnedBy('cw4-clip-flag', ['cw4-clip-flag'], ['ach-content-civic-law-review']), false)
  for (const id of holdIds.filter((itemId) => itemId !== 'cw4-clip-flag')) {
    const held = itemById(id)
    assert.equal(held.contentHold, true, id)
    assert.equal(held.shelfHidden, undefined, id)
    assert.ok(shelfItemsOfSlot(held.slot).some((row) => row.id === id), `${id} 审核组仍按锁定上架`)
    assert.equal(layerOwnedBy(id, [id], [held.achievement]), false, `${id} 未批准前不视为已拥有`)
  }
})

test('不与旧 10 件 ACHIEVEMENT_UNLOCK、旧 challenge_star_300 冲突', () => {
  const source = readSrc('src/utils/partnerItems.js')
  const block = source.slice(source.indexOf('const ACHIEVEMENT_UNLOCK = {'), source.indexOf('\n}\n', source.indexOf('const ACHIEVEMENT_UNLOCK = {')))
  const oldKeys = [...block.matchAll(/^\s*'([^']+)':\s*\{\s*achievement:/gm)].map((m) => m[1])
  const oldAchievementIds = [...block.matchAll(/achievement:\s*'([^']+)'/g)].map((m) => m[1])
  // ACHIEVEMENT_UNLOCK 当前共 18 项（旧 10 件 + beta.8 头饰/徽章复用），均与星芽 100 件不重叠
  assert.equal(oldKeys.length, 18)
  assert.equal(oldAchievementIds.length, 18)
  const newItemIds = new Set(ACHIEVEMENT_UNLOCK_ITEM_LIST.map((item) => item.itemId))
  for (const id of oldKeys) assert.equal(newItemIds.has(id), false, `${id} 与旧 10 件重叠`)
  const newAchIds = new Set(ACHIEVEMENT_UNLOCK_DEFS.map((def) => def.id))
  for (const id of oldAchievementIds) assert.equal(newAchIds.has(id), false, `${id} 与旧成就 ID 重叠`)
  assert.equal(newAchIds.has('challenge_star_300'), false)
  assert.ok(newAchIds.has('ach-challenge-stars-300'))
  const achSource = readSrc('src/utils/achievements.js')
  assert.ok(achSource.includes("id: 'challenge_star_300'"), '旧挑战星成就定义保留')
  assert.ok(achSource.includes('ACHIEVEMENT_UNLOCK_DEFS'), '新 23 个成就接入成就墙')
  assert.ok(achSource.includes("mythic: { color: '#b83280', name: '神话'"))
})

test('统计适配器：五科不同题正确数、近 30 日首通双条件、不同错题/收藏/残片、真实关卡与挑战星最佳记录', () => {
  const stats = summarizeUnlockStats({
    questionStats: {
      'his-1': { correct: 2, wrong: 1 },
      'his-2': { correct: 0, wrong: 2 },
      'his-3': { correct: 1, wrong: 0 },
      'geo-1': { correct: 1 },
      'geo-2': { correct: 3 },
      'mor-1': { correct: 1 },
      'bio-1': { correct: 1 },
      'che-1': { correct: 1 },
      'zz-1': { correct: 99 },
      bad: null
    },
    subjectOf: mockSubjectOf,
    atlasSubjects: ['history', 'geography', 'morality', 'biology', 'chemistry'],
    ownedCollectibles: ['his-001', 'his-001', 'che-020', 'not-exist', 42],
    collectibleLookup: (id) => id === 'his-001' || id === 'che-020',
    fragments: 138,
    masteredIds: ['q1', 'q1', 'q2', 'q2', 'q3', 7],
    firstPass: { answered: 100, correct: 75 }
  })
  assert.deepEqual(stats.subjectCorrectDistinct, { history: 2, geography: 2, morality: 1, biology: 1, chemistry: 1 })
  assert.equal(stats.subjectCorrectDistinctMin, 1)
  assert.deepEqual(stats.subjectCorrect, { history: 3, geography: 4, morality: 1, biology: 1, chemistry: 1 })
  assert.equal(stats.subjectCorrectMin, 1)
  assert.equal(stats.collectionUniqueOwned, 2)
  assert.equal(stats.fragmentsBalance, 138)
  assert.equal(stats.masteredCountDistinct, 3)
  assert.equal(stats.firstPassAnswered30d, 100)
  assert.equal(stats.firstPassCorrect30d, 75)
  assert.equal(stats.firstPassAccuracy30d, 75)
  assert.equal(summarizeUnlockStats({ fragments: 'abc', firstPass: { answered: 0, correct: 0 } }).firstPassAccuracy30d, 0)
  assert.equal(summarizeUnlockStats({ subjectOf: mockSubjectOf, atlasSubjects: [] }).subjectCorrectDistinctMin, 0)

  // 五科不同题：重复答对同题不重复计数，单科未达标不通过
  const historyDef = ACHIEVEMENT_UNLOCK_DEF_MAP['ach-subject-history-100']
  assert.equal(evaluateUnlockCondition(historyDef, { subjectCorrectDistinct: { history: 99 } }), false)
  assert.equal(evaluateUnlockCondition(historyDef, { subjectCorrectDistinct: { history: 100 } }), true)
  assert.equal(getUnlockAchievementProgress(historyDef, { subjectCorrectDistinct: { history: 100 } }).percentage, 100)
  const fiveDef = ACHIEVEMENT_UNLOCK_DEF_MAP['ach-five-subjects-300']
  assert.equal(evaluateUnlockCondition(fiveDef, { subjectCorrectDistinctMin: 299 }), false)
  assert.equal(evaluateUnlockCondition(fiveDef, { subjectCorrectDistinctMin: 300 }), true)
  // 五科均衡旧指标 subjectCorrectMin 不替代 different-question 口径
  assert.equal(evaluateUnlockCondition(fiveDef, { subjectCorrectMin: 300, subjectCorrectDistinctMin: 10 }), false)

  // 近 30 日首通：样本与正确率双条件，任一不满足不得 100%/不达成
  const accDef = ACHIEVEMENT_UNLOCK_DEF_MAP['ach-first-pass-accuracy-75']
  const failSample = getUnlockAchievementProgress(accDef, { firstPassAnswered30d: 99, firstPassCorrect30d: 99 })
  assert.equal(evaluateUnlockCondition(accDef, { firstPassAnswered30d: 99, firstPassCorrect30d: 99 }), false)
  assert.ok(failSample.percentage < 100)
  assert.equal(failSample.achieved, false)
  assert.ok(failSample.detail.includes('99/100') && failSample.detail.includes('100%'))
  const failRate = getUnlockAchievementProgress(accDef, { firstPassAnswered30d: 100, firstPassCorrect30d: 74 })
  assert.equal(evaluateUnlockCondition(accDef, { firstPassAnswered30d: 100, firstPassCorrect30d: 74 }), false)
  assert.ok(failRate.percentage < 100)
  assert.ok(failRate.detail.includes('74%'))
  const zero = getUnlockAchievementProgress(accDef, { firstPassAnswered30d: 0, firstPassCorrect30d: 0 })
  assert.equal(zero.achieved, false)
  assert.equal(zero.percentage, 0)
  assert.ok(zero.detail.includes('0%'))
  const passAcc = getUnlockAchievementProgress(accDef, { firstPassAnswered30d: 100, firstPassCorrect30d: 75 })
  assert.equal(passAcc.achieved, true)
  assert.equal(passAcc.percentage, 100)
  assert.equal(evaluateUnlockCondition(ACHIEVEMENT_UNLOCK_DEF_MAP['ach-first-pass-accuracy-90'], { firstPassAnswered30d: 500, firstPassCorrect30d: 449 }), false)
  assert.equal(evaluateUnlockCondition(ACHIEVEMENT_UNLOCK_DEF_MAP['ach-first-pass-accuracy-90'], { firstPassAnswered30d: 500, firstPassCorrect30d: 450 }), true)

  // 收藏种类 / 残片 / 掌握 / 关卡 / 三星 / 挑战星 / 研读
  const collectionDef = ACHIEVEMENT_UNLOCK_DEF_MAP['ach-first-ten-collectibles']
  assert.equal(evaluateUnlockCondition(collectionDef, { collectionUniqueOwned: 9, collectionOwned: 20 }), false)
  assert.equal(evaluateUnlockCondition(collectionDef, { collectionUniqueOwned: 10 }), true)
  const fragDef = ACHIEVEMENT_UNLOCK_DEF_MAP['ach-fragments-120']
  assert.equal(evaluateUnlockCondition(fragDef, { fragmentsBalance: 119 }), false)
  assert.equal(evaluateUnlockCondition(fragDef, { fragmentsBalance: 120 }), true)
  assert.equal(evaluateUnlockCondition(fragDef, { fragmentsBalance: 0 }), false)
  const masteredDef = ACHIEVEMENT_UNLOCK_DEF_MAP['ach-mastered-thirty']
  assert.equal(evaluateUnlockCondition(masteredDef, { masteredCountDistinct: 29, masteredCount: 99 }), false)
  assert.equal(evaluateUnlockCondition(masteredDef, { masteredCountDistinct: 30 }), true)
  assert.equal(evaluateUnlockCondition(ACHIEVEMENT_UNLOCK_DEF_MAP['ach-card-read-fifty'], { cardReadDistinct: 50 }), true)
  assert.equal(evaluateUnlockCondition(ACHIEVEMENT_UNLOCK_DEF_MAP['ach-card-read-fifty'], { cardReadDistinct: 49 }), false)
  assert.equal(evaluateUnlockCondition(ACHIEVEMENT_UNLOCK_DEF_MAP['ach-levels-100'], { completedLevels: 100 }), true)
  assert.equal(evaluateUnlockCondition(ACHIEVEMENT_UNLOCK_DEF_MAP['ach-three-star-50'], { threeStarLevels: 50 }), true)
  assert.equal(evaluateUnlockCondition(ACHIEVEMENT_UNLOCK_DEF_MAP['ach-challenge-stars-300'], { challengeStarsSum: 299 }), false)
  assert.equal(evaluateUnlockCondition(ACHIEVEMENT_UNLOCK_DEF_MAP['ach-challenge-stars-300'], { challengeStarsSum: 300 }), true)
})

test('达成即闩锁并幂等发放：不重复、不误发、残片消费不回收；持久化/云合并账本按并集去重', () => {
  const stats = {
    totalAnsweredAll: 30,
    studyDays: 7,
    fragmentsBalance: 120,
    completedLevels: 100,
    firstPassAnswered30d: 0,
    firstPassCorrect30d: 0
  }
  const game = makeGameStore()
  const user = makeUserStore()
  const first = settleAchievementUnlocks(game, user, stats)
  // completedLevels 100 同时满足审核成就 ach-content-bronze-review 的进度，但不发其审核件
  assert.deepEqual(first.newlyUnlockedIds.sort(), [
    'ach-content-bronze-review', 'ach-first-answers', 'ach-fragments-120', 'ach-levels-100', 'ach-study-seven-days'
  ])
  assert.equal(first.grantedItemIds.length, 18)
  assert.equal(first.grantedKeys.length, 18)
  assert.deepEqual(first.pendingContentItemIds.sort(), ['cw7-clip-bronze-ding', 'cw8-clip-armor', 'cw8-hat-general-plume', 'cw8-tool-bronze-jue'])
  assert.equal(game.achievements.length, 5)
  assert.equal(game.achievementItemRewardPaid.length, 18)
  assert.equal(user.companionOutfits.owned.length, 18)
  assert.equal(new Set(user.companionOutfits.owned).size, 18)
  for (const key of game.achievementItemRewardPaid) {
    const [achId, itemId] = key.split(':')
    assert.ok(ACHIEVEMENT_UNLOCK_DEF_MAP[achId].rewardItemIds.includes(itemId), key)
  }
  assert.equal(user.coins, 888, '不发金币')
  assert.equal(user.exp, 999, '不发经验')
  assert.equal(game.saves, 1)
  assert.equal(user.saves, 1)
  assert.equal(user.grantCalls.length, 1)

  // 第二次结算：全部已闩锁、账本已记、owned 已有 → 不重复发放，不再写盘
  const second = settleAchievementUnlocks(game, user, stats)
  assert.equal(second.newlyUnlockedIds.length, 0)
  assert.equal(second.grantedItemIds.length, 0)
  assert.equal(second.grantedKeys.length, 0)
  assert.equal(game.achievements.length, 5)
  assert.equal(game.achievementItemRewardPaid.length, 18)
  assert.equal(user.companionOutfits.owned.length, 18)
  assert.equal(user.grantCalls.length, 1)
  assert.equal(game.saves, 1)
  assert.equal(user.saves, 1)

  // 残片消费 / 统计回落不回收已得饰品，也不重新发放
  const afterSpend = settleAchievementUnlocks(game, user, { ...stats, fragmentsBalance: 0, totalAnsweredAll: 0 })
  assert.equal(afterSpend.newlyUnlockedIds.length, 0)
  assert.equal(afterSpend.grantedItemIds.length, 0)
  assert.equal(game.achievements.includes('ach-fragments-120'), true)
  assert.equal(game.achievements.includes('ach-first-answers'), true)
  assert.equal(user.companionOutfits.owned.length, 18)
  // 已拥有件可正常穿戴（旧闩锁成就不会因进度回落失效）
  const ownedItem = user.companionOutfits.owned.find((id) => itemById(id) && itemById(id).contentHold !== true)
  const worn = wearLayer({ coins: 0, companionOutfits: { owned: user.companionOutfits.owned, layers: {} } }, itemById(ownedItem).slot, ownedItem, false)
  assert.equal(worn.result.ok, true, ownedItem)

  // 重复/脏账本归一去重排序；纯计划函数可重复调用无新增
  assert.deepEqual(normalizeAchievementItemRewardPaid(['b:x', 'a:y', 'a:y', '', 3, 'no-colon']), ['a:y', 'b:x'])
  const plan = computeAchievementUnlockRewardPlan({
    achievedIds: game.achievements,
    owned: user.companionOutfits.owned,
    ledger: game.achievementItemRewardPaid
  })
  assert.equal(plan.grantedItemIds.length, 0)
  assert.equal(plan.grantedKeys.length, 0)
  assert.equal(plan.owned.length, 18)

  // 持久化读回：账本与 owned 原样保留；云同步 game 层按并集合并、去重排序
  const savedRaw = {
    achievements: game.achievements,
    achievementItemRewardPaid: [...game.achievementItemRewardPaid, 'bad', 'ach-first-answers:ah1-clip-music']
  }
  const normalized = normalizeLayerPayload('game', savedRaw)
  assert.equal(normalized.achievementItemRewardPaid.length, 18)
  assert.equal(new Set(normalized.achievementItemRewardPaid).size, 18)
  assert.deepEqual(normalized.achievementItemRewardPaid, [...normalized.achievementItemRewardPaid].sort())
  const base = normalizeLayerPayload('game', { achievements: [], achievementItemRewardPaid: [] })
  const local = normalizeLayerPayload('game', {
    achievements: ['ach-first-answers', 'ach-study-seven-days'],
    achievementItemRewardPaid: ['ach-first-answers:ah1-clip-music', 'ach-study-seven-days:ah1-glass-hex']
  })
  const remote = normalizeLayerPayload('game', {
    achievements: ['ach-study-seven-days', 'ach-fragments-120'],
    achievementItemRewardPaid: ['ach-study-seven-days:ah1-glass-hex', 'ach-fragments-120:cw6-clip-ore']
  })
  const mergedGame = mergeLayerPayload('game', base, local, remote)
  assert.deepEqual(mergedGame.achievements.sort(), ['ach-first-answers', 'ach-fragments-120', 'ach-study-seven-days'])
  assert.deepEqual(mergedGame.achievementItemRewardPaid, [
    'ach-first-answers:ah1-clip-music',
    'ach-fragments-120:cw6-clip-ore',
    'ach-study-seven-days:ah1-glass-hex'
  ])
  // user 层 owned 跨端并集
  const mergedUser = mergeLayerPayload(
    'user',
    { companionOutfits: { owned: [], layers: {} } },
    { companionOutfits: { owned: ['ah1-clip-music'], layers: {} } },
    { companionOutfits: { owned: ['cw6-clip-ore'], layers: {} } }
  )
  assert.ok(mergedUser.companionOutfits.owned.includes('ah1-clip-music'))
  assert.ok(mergedUser.companionOutfits.owned.includes('cw6-clip-ore'))
  // 新设备只有 game 账本 + 部分 owned 时，重算可自愈补齐且不重复
  const newUser = makeUserStore(['ah1-clip-music'])
  const healed = settleAchievementUnlocks(makeGameStore(savedRaw), newUser, { fragmentsBalance: 0, totalAnsweredAll: 0 })
  assert.equal(healed.grantedItemIds.length, 17)
  assert.equal(newUser.companionOutfits.owned.length, 18)
  assert.equal(new Set(newUser.companionOutfits.owned).size, 18)
})

test('老存档首次进入按当前进度补算：保留旧成就，已达成的星芽成就补发已批准奖励且不补旧金币/经验', () => {
  const oldGame = makeGameStore({ achievements: ['total_100', 'suit_history'], achievementRewardPaid: ['total_100'] })
  const oldUser = makeUserStore(['history-robe', 'cw2-hat-nest'])
  // 老存档旧字段没有 achievementItemRewardPaid；按当前进度补算
  const stats = {
    totalAnsweredAll: 30,
    completionLevels: 0,
    completedLevels: 30,
    subjectCorrectDistinct: { history: 150, geography: 0, morality: 150, biology: 0, chemistry: 0 },
    subjectCorrectDistinctMin: 0
  }
  const res = settleAchievementUnlocks(oldGame, oldUser, stats)
  assert.ok(res.newlyUnlockedIds.includes('ach-first-answers'))
  assert.ok(res.newlyUnlockedIds.includes('ach-subject-history-100'))
  assert.ok(res.newlyUnlockedIds.includes('ach-subject-morality-100'))
  assert.ok(res.newlyUnlockedIds.includes('ach-content-history-print-review'))
  assert.ok(res.newlyUnlockedIds.includes('ach-content-civic-law-review'))
  assert.ok(res.newlyUnlockedIds.includes('ach-content-bronze-review'))
  // 旧成就原样保留，不重复
  assert.ok(oldGame.achievements.includes('total_100'))
  assert.ok(oldGame.achievements.includes('suit_history'))
  assert.deepEqual(oldGame.achievementRewardPaid, ['total_100'], '不触碰旧成就金币/经验账本')
  // 普通成就奖励补发；内容审核件不发放（即使进度已达成）
  for (const def of ACHIEVEMENT_UNLOCK_DEFS) {
    if (!oldGame.achievements.includes(def.id)) continue
    for (const itemId of def.rewardItemIds) {
      if (def.contentHold) {
        assert.equal(oldUser.companionOutfits.owned.includes(itemId), false, `${itemId} 审核前不得发放`)
        assert.equal(oldGame.achievementItemRewardPaid.some((k) => k.endsWith(`:${itemId}`)), false, itemId)
      } else {
        assert.ok(oldUser.companionOutfits.owned.includes(itemId), `${itemId} 应补发`)
      }
    }
  }
  // 之前已有的 cw2-hat-nest（ach-card-read-fifty 奖励，但成就未达成）未被误发/误判
  assert.equal(oldGame.achievements.includes('ach-card-read-fifty'), false)
  // 再次进入不重复补发
  const again = settleAchievementUnlocks(oldGame, oldUser, stats)
  assert.equal(again.newlyUnlockedIds.length, 0)
  assert.equal(again.grantedItemIds.length, 0)
  assert.equal(oldGame.achievementItemRewardPaid.length, res.grantedKeys.length)
})

test('内容审核门：未批准不发、不可见为已拥有；按件批准只发该件；mor-007 独立审核', () => {
  const stats = {
    subjectCorrectDistinct: { history: 150, geography: 0, morality: 150, biology: 0, chemistry: 0 },
    completedLevels: 30
  }
  const game = makeGameStore()
  const user = makeUserStore()
  const first = settleAchievementUnlocks(game, user, stats)
  // 3 个审核成就已达成并闩锁（进度已达成），但 14 件奖励全部未发
  for (const def of ACHIEVEMENT_UNLOCK_DEFS.filter((d) => d.contentHold)) {
    assert.ok(game.achievements.includes(def.id), `${def.id} 进度已达成并闩锁`)
    for (const itemId of def.rewardItemIds) {
      assert.equal(user.companionOutfits.owned.includes(itemId), false, itemId)
      assert.ok(first.pendingContentItemIds.includes(itemId), itemId)
      const reward = getAchievementRewardItems(def.id, {
        achievements: game.achievements,
        owned: user.companionOutfits.owned,
        ledger: game.achievementItemRewardPaid
      }).find((row) => row.itemId === itemId)
      assert.ok(reward, itemId)
      assert.equal(reward.owned, false)
      assert.equal(reward.pendingContent, true)
      assert.equal(reward.approved, false)
    }
  }
  assert.equal(first.pendingContentItemIds.length, 14)
  assert.equal(game.achievementItemRewardPaid.some((key) => /^ach-content-/.test(key)), false)
  assert.equal(isAchievementItemApproved('cw4-clip-flag'), false)

  // 按件批准：只批准 cw2-clip-constitution → 只发这一件，同组其他件继续审核中
  const approved1 = ['cw2-clip-constitution']
  const second = settleAchievementUnlocks(game, user, stats, { approvedIds: approved1 })
  assert.equal(second.newlyUnlockedIds.length, 0)
  assert.deepEqual(second.grantedItemIds, ['cw2-clip-constitution'])
  assert.equal(user.companionOutfits.owned.includes('cw2-clip-constitution'), true)
  assert.equal(game.achievementItemRewardPaid.includes('ach-content-civic-law-review:cw2-clip-constitution'), true)
  assert.equal(second.pendingContentItemIds.length, 13)
  for (const itemId of ['cw4-clip-flag', 'cw4-clip-medal-rays', 'cw7-clip-class-scroll', 'cw7-back-civil-code-scroll']) {
    assert.equal(user.companionOutfits.owned.includes(itemId), false, itemId)
  }
  // 再次用同一批准名单结算：幂等，不重复
  const repeat = settleAchievementUnlocks(game, user, stats, { approvedIds: approved1 })
  assert.equal(repeat.grantedItemIds.length, 0)
  assert.equal(repeat.grantedKeys.length, 0)
  // 再批准第二件（不同组）：只发该件
  const approved2 = ['cw2-clip-constitution', 'cw8-clip-armor']
  const third = settleAchievementUnlocks(game, user, stats, { approvedIds: approved2 })
  assert.deepEqual(third.grantedItemIds, ['cw8-clip-armor'])
  assert.equal(user.companionOutfits.owned.includes('cw8-clip-armor'), true)
  assert.equal(user.companionOutfits.owned.includes('cw4-clip-flag'), false, 'mor-007 未单独批准不发')
  // 批准后的奖励展示为已发放，其余仍为审核中
  const civRewards = getAchievementRewardItems('ach-content-civic-law-review', {
    achievements: game.achievements,
    owned: user.companionOutfits.owned,
    ledger: game.achievementItemRewardPaid,
    approvedIds: approved2
  })
  assert.equal(civRewards.find((r) => r.itemId === 'cw2-clip-constitution').owned, true)
  assert.equal(civRewards.find((r) => r.itemId === 'cw4-clip-flag').owned, false)
  assert.equal(civRewards.find((r) => r.itemId === 'cw4-clip-flag').pendingContent, true)
  // 内容审核件在目录中仍按审核门锁定，不能因进度达成或伪造授权而穿戴/购买
  for (const itemId of ['cw4-clip-flag', 'cw8-clip-armor']) {
    const item = itemById(itemId)
    assert.equal(layerOwnedBy(itemId, [], [item.achievement]), false, itemId)
    assert.equal(wearLayer({ coins: 99999, companionOutfits: { owned: [], layers: {} } }, item.slot, itemId, true).result.ok, false, itemId)
    assert.equal(buyLayer({ coins: 99999, companionOutfits: { owned: [], layers: {} } }, item.slot, itemId).result.ok, false, itemId)
  }
  // 结算新旧混合：普通成就奖励不受审核门影响
  const normalKey = game.achievementItemRewardPaid.find((key) => key.startsWith('ach-subject-history-100:'))
  assert.ok(normalKey, '普通成就奖励照常发放')
})
