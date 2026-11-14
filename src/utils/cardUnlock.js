/**
 * 知识卡解锁（新规则）：一课一张，299 课 299 张，本课第 3 关（BOSS）≥1 星通关必得。
 * 唯一判定字段 levelProgress[buildLevelId(chapter, 3, subject)].completed，不新增存档字段。
 * 旧的「首次答对 / 三关满星 / 全册通关 / 连击 / 周常 / 打卡 / 收录」规则全部取消，
 * 里程碑不再占卡位；已拥有的卡只追加不回收。
 */
import { buildLevelId } from './levelUtils'
import { getChapterStars, buildAtlasChapterTag } from './knowledgeAtlas'
import { getCardPool } from './companion'

// 化学八上由占位课 7 拆成 17–20 后，老档仍可能持有占位卡 id；
// 映射到拆课后的首课，避免老用户进度被计数剔除。
const LEGACY_CARD_ID_ALIAS = {
  'chemistry:grade8a:7': 'chemistry:grade8a:17'
}

/** 单课是否已通关 BOSS 关（第 3 关 ≥1 星） */
export function isBossCleared(levelProgress, chapter, subjectId = 'history') {
  const progress = levelProgress && typeof levelProgress === 'object' ? levelProgress : {}
  const boss = progress[buildLevelId(chapter, 3, subjectId)]
  return !!(boss && boss.completed)
}

/** 全部已通关 BOSS 的卡 id；结果页、图鉴、个人页共用同一口径 */
export function getBossClearedCardIds(levelProgress) {
  return getCardPool()
    .filter((card) => isBossCleared(levelProgress, card.chapter, card.subject))
    .map((card) => card.id)
}

/**
 * 实际拥有的卡：只认 companionCards.owned（含答题解锁与伙伴出游白得卡），
 * 只保留仍在卡池里的 id 并去重，保证首页/图鉴/个人页三处数字一致。
 */
export function getOwnedCardIds(owned) {
  const valid = new Set(getCardPool().map((card) => card.id))
  const seen = new Set()
  ;(Array.isArray(owned) ? owned : []).forEach((id) => {
    const next = LEGACY_CARD_ID_ALIAS[id] || id
    if (typeof next === 'string' && valid.has(next)) seen.add(next)
  })
  return Array.from(seen)
}

export function countOwnedCards(owned) {
  return getOwnedCardIds(owned).length
}

/**
 * 299 张卡的当前状态。
 * 传入 owned 时以「实际拥有」为唯一口径（图鉴页、首页、个人页）；
 * 不传时按 BOSS 通关计算，保留给解锁入口与每日计划判断。
 */
export function buildCardUnlockState(store, owned) {
  const levelProgress = (store && store.levelProgress) || {}
  const ownedSet = Array.isArray(owned) ? new Set(getOwnedCardIds(owned)) : null
  const cards = getCardPool().map((card) => {
    const bossDone = isBossCleared(levelProgress, card.chapter, card.subject)
    const done = ownedSet ? ownedSet.has(card.id) : bossDone
    const cleared = getChapterStars(levelProgress, card.chapter, card.subject).levelStars.filter((n) => n >= 1).length
    return {
      ...card,
      chapterTag: buildAtlasChapterTag(card.chapter, card.subject),
      unlock: {
        type: 'boss',
        current: bossDone ? 3 : cleared,
        target: 3,
        done,
        bossDone,
        shortText: done ? '已收录' : '通过第 3 关后收录',
        text: done
          ? (bossDone ? '本课第 3 关已通关，卡面已解锁' : '已拥有该知识卡')
          : '通过第 3 关后收录'
      }
    }
  })
  const unlocked = cards.filter((card) => card.unlock.done).length
  return {
    cards,
    total: cards.length,
    unlocked,
    byType: { boss: { total: cards.length, done: unlocked } }
  }
}

/**
 * 结算入口：结果页、速通、个人页与图鉴页统一调用。
 * 只补未拥有的卡，不发任何金币。
 */
export function unlockCardsFromProgress(store, userStore) {
  if (!userStore || typeof userStore.unlockKnowledgeCards !== 'function') return null
  const state = buildCardUnlockState(store)
  const ids = state.cards.filter((card) => card.unlock.done).map((card) => card.id)
  const res = userStore.unlockKnowledgeCards(ids)
  if (!res) return null
  const nameMap = {}
  state.cards.forEach((card) => { nameMap[card.id] = card.name })
  res.addedNames = (res.added || []).map((id) => nameMap[id]).filter(Boolean)
  return res
}
