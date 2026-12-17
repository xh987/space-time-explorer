/**
 * 知识卡套与收藏称号（纯函数，不读存档、不发奖励）。
 *
 * 一套 = 一册全部课卡：25 册套 + 5 学科套 = 30 枚称号。
 * 判定只读 companionCards.owned（subject:volume:chapter），
 * 老存档按现有卡实时补显示，不新增解锁字段、不补发金币。
 */
import { ATLAS_SUBJECTS } from './knowledgeAtlas'
import { canonicalCardId } from './cardIds'
import { SUBJECT_SUITS, suitProgress } from './subjectSuits'

// 学科主色/浅底：25 册套共用这 5 组，不为每册单写皮肤
// ink 为白字角标专用深色底（白字 ≥4.5:1），浅色主题不可直接用 accent 当角标底
export const CARD_SET_SKINS = {
  history: { accent: '#8B4513', tint: '#F8EFE6', ink: '#8B4513' },
  geography: { accent: '#1E88E5', tint: '#EAF3FD', ink: '#1565C0' },
  morality: { accent: '#2E7D32', tint: '#EAF4EA', ink: '#1B5E20' },
  biology: { accent: '#00897B', tint: '#E6F5F2', ink: '#00695C' },
  chemistry: { accent: '#C62828', tint: '#FBECEC', ink: '#B71C1C' }
}

const SUBJECT_TITLE_SUFFIX = '藏书家'
const VOLUME_TITLE_SUFFIX = '藏家'

function buildTitles() {
  const titles = []
  ATLAS_SUBJECTS.forEach((subject) => {
    const skin = CARD_SET_SKINS[subject.id] || CARD_SET_SKINS.history
    titles.push({
      id: `set:${subject.id}`,
      kind: 'subject',
      subject: subject.id,
      subjectName: subject.name,
      volume: '',
      name: `${subject.name} ${SUBJECT_TITLE_SUFFIX}`,
      short: subject.name,
      icon: subject.icon,
      accent: skin.accent,
      tint: skin.tint
    })
    subject.volumes.forEach((volume) => {
      const total = (subject.chapters[volume.key] || []).length
      if (!total) return
      titles.push({
        id: `set:${subject.id}:${volume.key}`,
        kind: 'volume',
        subject: subject.id,
        subjectName: subject.name,
        volume: volume.key,
        volumeName: volume.name,
        name: `${subject.name}·${volume.shortName} ${VOLUME_TITLE_SUFFIX}`,
        short: `${subject.name}·${volume.shortName}`,
        icon: volume.icon || subject.icon,
        accent: skin.accent,
        tint: skin.tint
      })
    })
  })
  return titles
}

const CARD_TITLES = buildTitles()
const CARD_TITLE_MAP = new Map(CARD_TITLES.map((item) => [item.id, item]))

export const CARD_TITLE_TOTAL = CARD_TITLES.length

// 成就称号：达成对应成就即解锁，与集卡称号共用同一个佩戴位
export const ACHIEVEMENT_TITLES = [
  { id: 'ach:sprint_combo_8', kind: 'achievement', name: '连击新芽', short: '连击新芽', icon: '🌱', accent: '#5A67D8', tint: '#EEF0FF', achievement: 'sprint_combo_8', requirement: '抢答赛达成 8 连击' },
  { id: 'ach:sprint_combo_12', kind: 'achievement', name: '连击好手', short: '连击好手', icon: '🌪️', accent: '#5A67D8', tint: '#EEF0FF', achievement: 'sprint_combo_12', requirement: '抢答赛达成 12 连击' },
  { id: 'ach:challenge_star_10', kind: 'achievement', name: '挑战探路', short: '挑战探路', icon: '🧭', accent: '#C0392B', tint: '#FBECEC', achievement: 'challenge_star_10', requirement: '挑战关累计 10 星' },
  { id: 'ach:challenge_star_50', kind: 'achievement', name: '星芒', short: '星芒', icon: '🌟', accent: '#C0392B', tint: '#FBECEC', achievement: 'challenge_star_50', requirement: '挑战关累计 50 星' },
  { id: 'ach:exam_1', kind: 'achievement', name: '首卷', short: '首卷', icon: '📄', accent: '#2E7D32', tint: '#EAF4EA', achievement: 'exam_1', requirement: '完成第一份限时小卷' }
]

// 学科外观套装称号：集满该科 6 件外观（4 衣帽/背饰 + 手持 + 学科制霸徽章）解锁。
// 与收藏册边框、学科背景共用 subjectSuits 的同一判定，不新增成就或存档字段。
export const SUIT_TITLES = SUBJECT_SUITS.map((suit) => ({
  id: `suit:${suit.id}`,
  kind: 'suit',
  subject: suit.id,
  subjectName: suit.name,
  name: suit.title,
  short: suit.title,
  icon: suit.icon,
  accent: suit.accent,
  tint: suit.tint,
  frameClass: suit.frameClass,
  requirement: `集满${suit.shortName || suit.name}科 6 件外观（含学科制霸徽章）`
}))

const ALL_TITLE_MAP = new Map([...CARD_TITLES, ...ACHIEVEMENT_TITLES, ...SUIT_TITLES].map((item) => [item.id, item]))

export function listCardTitles() {
  return CARD_TITLES.slice()
}

export function getCardTitle(id) {
  return ALL_TITLE_MAP.get(id) || null
}

/**
 * 套卡状态：按「学科:册」给出 owned/total、是否集齐、还差几张。
 * groups 供图鉴册头与课格套框使用，bySubject 供称号半屏分组。
 */
export function buildCardTitleState(owned, achievements = [], outfitOwned = []) {
  const ownedSet = new Set(Array.isArray(owned) ? owned.filter((id) => typeof id === 'string').map(canonicalCardId) : [])
  const achievementSet = new Set(Array.isArray(achievements) ? achievements.filter((id) => typeof id === 'string') : [])
  const outfitOwnedSet = Array.isArray(outfitOwned) ? outfitOwned.filter((id) => typeof id === 'string') : []
  const groups = {}
  const bySubject = []

  ATLAS_SUBJECTS.forEach((subject) => {
    const skin = CARD_SET_SKINS[subject.id] || CARD_SET_SKINS.history
    const title = getCardTitle(`set:${subject.id}`)
    const volumes = []
    let subjectOwned = 0
    let subjectTotal = 0
    let allComplete = true

    subject.volumes.forEach((volume) => {
      const chapters = subject.chapters[volume.key] || []
      if (!chapters.length) return
      let ownedCount = 0
      chapters.forEach((num) => {
        if (ownedSet.has(`${subject.id}:${volume.key}:${num}`)) ownedCount++
      })
      const total = chapters.length
      const complete = ownedCount >= total
      const group = {
        key: `${subject.id}:${volume.key}`,
        subject: subject.id,
        subjectName: subject.name,
        volume: volume.key,
        volumeName: volume.name,
        short: `${subject.name}·${volume.shortName}`,
        total,
        owned: ownedCount,
        remaining: Math.max(0, total - ownedCount),
        complete,
        accent: skin.accent,
        tint: skin.tint,
        ink: skin.ink,
        titleId: `set:${subject.id}:${volume.key}`
      }
      groups[group.key] = group
      volumes.push(group)
      subjectOwned += ownedCount
      subjectTotal += total
      if (!complete) allComplete = false
    })

    bySubject.push({
      subject: subject.id,
      subjectName: subject.name,
      icon: subject.icon,
      accent: skin.accent,
      title: {
        ...(title || {}),
        total: subjectTotal,
        owned: subjectOwned,
        remaining: Math.max(0, subjectTotal - subjectOwned),
        complete: subjectTotal > 0 && allComplete
      },
      volumes
    })
  })

  const titles = []
  const titlesById = {}
  bySubject.forEach((row) => {
    titles.push(row.title)
    titlesById[row.title.id] = row.title
    row.volumes.forEach((volume) => {
      const base = getCardTitle(volume.titleId)
      if (!base) return
      const title = {
        ...base,
        total: volume.total,
        owned: volume.owned,
        remaining: volume.remaining,
        complete: volume.complete
      }
      titles.push(title)
      titlesById[title.id] = title
    })
  })

  const achievementTitles = ACHIEVEMENT_TITLES.map((base) => {
    const complete = achievementSet.has(base.achievement)
    return {
      ...base,
      total: 1,
      owned: complete ? 1 : 0,
      remaining: complete ? 0 : 1,
      complete
    }
  })
  achievementTitles.forEach((title) => {
    titles.push(title)
    titlesById[title.id] = title
  })

  // 学科外观套装称号：拥有金币件 + 学科制霸成就实时推导
  const suitTitles = SUIT_TITLES.map((base) => {
    const suit = SUBJECT_SUITS.find((entry) => entry.id === base.subject)
    const progress = suitProgress(suit, { owned: outfitOwnedSet, achievements: [...achievementSet] })
    return {
      ...base,
      total: progress.requiredCount,
      owned: progress.ownedCount,
      remaining: progress.remaining,
      complete: progress.complete,
      progress
    }
  })
  suitTitles.forEach((title) => {
    titles.push(title)
    titlesById[title.id] = title
  })

  return {
    groups,
    bySubject,
    achievementTitles,
    suitTitles,
    titles,
    titlesById,
    totalTitles: CARD_TITLE_TOTAL + ACHIEVEMENT_TITLES.length + SUIT_TITLES.length,
    unlockedTitles: bySubject.reduce(
      (sum, item) => sum + (item.title.complete ? 1 : 0) + item.volumes.filter((v) => v.complete).length,
      0
    ) + achievementTitles.filter((item) => item.complete).length
      + suitTitles.filter((item) => item.complete).length
  }
}

export function isCardTitleUnlocked(id, owned, achievements = [], outfitOwned = []) {
  const title = getCardTitle(id)
  if (!title) return false
  if (title.kind === 'achievement') {
    return Array.isArray(achievements) && achievements.includes(title.achievement)
  }
  if (title.kind === 'suit') {
    const suit = SUBJECT_SUITS.find((entry) => entry.id === title.subject)
    return suitProgress(suit, { owned: Array.isArray(outfitOwned) ? outfitOwned : [], achievements: Array.isArray(achievements) ? achievements : [] }).complete
  }
  const state = buildCardTitleState(owned, achievements, outfitOwned)
  if (title.kind === 'subject') {
    const row = state.bySubject.find((item) => item.subject === title.subject)
    return !!(row && row.title.complete)
  }
  const group = state.groups[`${title.subject}:${title.volume}`]
  return !!(group && group.complete)
}
