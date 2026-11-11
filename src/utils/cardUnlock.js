/**
 * 知识卡答题解锁：296 张卡各绑定一个可判定条件，只读现有存档字段，不新增字段。
 * 条件源：answerHistory / levelProgress / weeklyClaimed / masteredQuestionIds /
 *        streakDays / sprintBest.maxCombo / 图鉴收录数。
 * 解锁结果只追加 companionCards.owned；已拥有的卡不回收，也不参与任何扣费。
 */
import { buildChapterTag } from './levelUtils'
import { countAtlasCollected, getChapterStars } from './knowledgeAtlas'
import { getCardPool } from './companion'

// 老存档首次运行只补卡、不补发成套金币；标记写本地存储，不写存档字段
const RETRO_KEY = 'card_unlock_retro_v1'

// 15 张里程碑卡：均匀分布在非「全册通关」卡位上
const MILESTONES = [
  { type: 'combo', target: 10 },
  { type: 'combo', target: 20 },
  { type: 'weekly', target: 'weekly_answer_30' },
  { type: 'weekly', target: 'weekly_correct_20' },
  { type: 'weekly', target: 'weekly_level_3' },
  { type: 'weekly', target: 'weekly_star_6' },
  { type: 'wrong', target: 5 },
  { type: 'wrong', target: 15 },
  { type: 'wrong', target: 30 },
  { type: 'streak', target: 3 },
  { type: 'streak', target: 7 },
  { type: 'streak', target: 14 },
  { type: 'atlas', target: 50 },
  { type: 'atlas', target: 150 },
  { type: 'atlas', target: 296 }
]

let SPEC_CACHE = null

/**
 * 每张卡的解锁规则，纯静态派生，首次调用后缓存。
 * 规则顺序：册内最后一张 → 全册通关；均匀抽 15 张 → 里程碑；其余按课序 %3 轮换。
 */
export function getCardUnlockSpecs() {
  if (SPEC_CACHE) return SPEC_CACHE
  const pool = getCardPool()
  const groups = {}
  pool.forEach((card) => {
    if (!groups[card.group]) groups[card.group] = []
    groups[card.group].push(card)
  })
  const candidates = pool.filter((card) => {
    const list = groups[card.group]
    return card !== list[list.length - 1]
  })
  const milestones = {}
  MILESTONES.forEach((spec, i) => {
    const idx = Math.min(candidates.length - 1, Math.floor(((i + 0.5) * candidates.length) / MILESTONES.length))
    milestones[candidates[idx].id] = spec
  })
  const specs = {}
  pool.forEach((card) => {
    const list = groups[card.group]
    if (card === list[list.length - 1]) {
      specs[card.id] = { type: 'volume', target: list.length }
    } else if (milestones[card.id]) {
      specs[card.id] = milestones[card.id]
    } else {
      specs[card.id] = { type: ['first', 'clear', 'perfect'][list.indexOf(card) % 3] }
    }
  })
  SPEC_CACHE = specs
  return specs
}

function maxComboOf(levelProgress, sprintBest) {
  let max = Number((sprintBest && sprintBest.bestCombo) || 0)
  Object.keys(levelProgress || {}).forEach((key) => {
    const value = Number((levelProgress[key] && levelProgress[key].maxCombo) || 0)
    if (value > max) max = value
  })
  return max
}

function weeklyName(taskId) {
  if (taskId === 'weekly_answer_30') return '本周答题 30 道'
  if (taskId === 'weekly_correct_20') return '本周答对 20 道'
  if (taskId === 'weekly_level_3') return '本周通关 3 关'
  return '本周累计 6 星'
}

// 答题历史的 chapter 标签跨学科重复（历史/地理/道法都用「第N课」），
// 用题号前缀补回学科：ls/geo/md/bio/chem，未知前缀按历史处理。
const SUBJECT_PREFIX = { geo: 'geography', md: 'morality', bio: 'biology', chem: 'chemistry' }

function subjectOfQuestion(id) {
  if (typeof id !== 'string') return 'history'
  return SUBJECT_PREFIX[id.split('-')[0]] || 'history'
}

function buildContext(store) {
  const levelProgress = (store && store.levelProgress) || {}
  const correctTags = new Set()
  ;((store && store.answerHistory) || []).forEach((item) => {
    if (item && item.isCorrect && typeof item.chapter === 'string') {
      correctTags.add(`${subjectOfQuestion(item.questionId)}:${item.chapter}`)
    }
  })
  const groupCollected = {}
  const starsByCard = {}
  getCardPool().forEach((card) => {
    const stars = getChapterStars(levelProgress, card.chapter, card.subject)
    starsByCard[card.id] = stars
    groupCollected[card.group] = (groupCollected[card.group] || 0) + (stars.collected ? 1 : 0)
  })
  return {
    levelProgress,
    correctTags,
    starsByCard,
    groupCollected,
    maxCombo: maxComboOf(levelProgress, store && store.sprintBest),
    weeklyClaimed: new Set((store && store.weeklyClaimed) || []),
    mastered: ((store && store.masteredQuestionIds) || []).length,
    streak: Number((store && store.streakDays) || 0),
    atlas: countAtlasCollected(levelProgress)
  }
}

function evaluate(spec, card, ctx) {
  const tag = buildChapterTag(card.chapter, card.subject)
  const stars = ctx.starsByCard[card.id] || getChapterStars(ctx.levelProgress, card.chapter, card.subject)
  let current = 0
  let target = 1
  let shortText = ''
  if (spec.type === 'first') {
    current = ctx.correctTags.has(`${card.subject}:${tag}`) || stars.total > 0 ? 1 : 0
    shortText = '首次答对'
  } else if (spec.type === 'clear') {
    current = stars.levelStars.filter((n) => n >= 1).length
    target = 3
    shortText = `三关通关 ${current}/3`
  } else if (spec.type === 'perfect') {
    current = stars.perfect
    target = 3
    shortText = `三关满星 ${current}/3`
  } else if (spec.type === 'volume') {
    current = ctx.groupCollected[card.group] || 0
    target = spec.target
    shortText = `全册通关 ${current}/${target}`
  } else if (spec.type === 'combo') {
    current = Math.min(ctx.maxCombo, spec.target)
    target = spec.target
    shortText = `${spec.target} 连击`
  } else if (spec.type === 'weekly') {
    current = ctx.weeklyClaimed.has(spec.target) ? 1 : 0
    shortText = '完成周常'
  } else if (spec.type === 'wrong') {
    current = Math.min(ctx.mastered, spec.target)
    target = spec.target
    shortText = `攻克错题 ${current}/${target}`
  } else if (spec.type === 'streak') {
    current = Math.min(ctx.streak, spec.target)
    target = spec.target
    shortText = `连续打卡 ${current}/${target}`
  } else {
    current = Math.min(ctx.atlas, spec.target)
    target = spec.target
    shortText = `收录 ${current}/${target}`
  }
  const done = current >= target
  let text = shortText
  if (spec.type === 'first') text = `首次答对「${card.name}」的题目`
  else if (spec.type === 'clear') text = `「${card.name}」三关全部通关 ${current}/3`
  else if (spec.type === 'perfect') text = `「${card.name}」三关全部 3 星 ${current}/3`
  else if (spec.type === 'volume') text = `${card.volumeName}全册 ${target} 课三关通关 ${current}/${target}`
  else if (spec.type === 'combo') text = `单局最高 ${spec.target} 连击`
  else if (spec.type === 'weekly') text = `完成周常「${weeklyName(spec.target)}」`
  else if (spec.type === 'wrong') text = `累计攻克错题 ${target} 道`
  else if (spec.type === 'streak') text = `连续打卡 ${target} 天`
  else if (spec.type === 'atlas') text = `图鉴收录 ${target} 课`
  return { type: spec.type, current, target, done, shortText, text }
}

/** 296 张卡的当前解锁状态；byType 供口径统计与页面展示。 */
export function buildCardUnlockState(store) {
  const ctx = buildContext(store)
  const specs = getCardUnlockSpecs()
  const byType = {}
  const cards = getCardPool().map((card) => {
    const unlock = evaluate(specs[card.id] || { type: 'first' }, card, ctx)
    if (!byType[unlock.type]) byType[unlock.type] = { total: 0, done: 0 }
    byType[unlock.type].total++
    if (unlock.done) byType[unlock.type].done++
    return { ...card, unlock }
  })
  return {
    cards,
    total: cards.length,
    unlocked: cards.filter((card) => card.unlock.done).length,
    byType
  }
}

/**
 * 结算入口：结果页、速通、个人页与图鉴页统一调用。
 * 首次运行（老存档）只补卡并标记成套已领，避免补发金币；之后正常发成套奖励。
 */
export function unlockCardsFromProgress(store, userStore) {
  if (!userStore || typeof userStore.unlockKnowledgeCards !== 'function') return null
  const state = buildCardUnlockState(store)
  const ids = state.cards.filter((card) => card.unlock.done).map((card) => card.id)
  let retro = false
  try {
    retro = typeof uni !== 'undefined' && !uni.getStorageSync(RETRO_KEY)
  } catch (e) {
    retro = false
  }
  const res = userStore.unlockKnowledgeCards(ids, !retro)
  try {
    if (typeof uni !== 'undefined') uni.setStorageSync(RETRO_KEY, 1)
  } catch (e) {}
  if (!res) return null
  const nameMap = {}
  state.cards.forEach((card) => { nameMap[card.id] = card.name })
  res.addedNames = (res.added || []).map((id) => nameMap[id]).filter(Boolean)
  return res
}
