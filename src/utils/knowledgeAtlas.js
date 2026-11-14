/**
 * 知识图鉴：历史 123 课 + 地理 59 课 + 道法 65 课 + 生物 33 节 + 化学 19 节。
 * 只读 levelProgress，不写入任何存档字段；文案在分包页面按需加载。
 * 与知识卡收集（companionCards.owned）共用同一套 299 课骨架，但两种进度互不写入：
 * 图鉴看「三关全部通关」，买卡只增加卡片 owned，不会改变图鉴收录数。
 * 本文件另提供 listCompletedCardGroups，仅用于老存档成套记录反推。
 */

import { historyChapterNames, geographyChapterNames, moralityChapterNames } from './chapterConfig'
import { biologyChapterNames, chemistryChapterNames, chemistryVolumeConfig } from './chapterConfigBioChem'
import { buildLevelId, buildChapterTag } from './levelUtils'

function range(start, end) {
  const list = []
  for (let num = start; num <= end; num++) list.push(num)
  return list
}

/**
 * 学科章节 tag：统一走 buildChapterTag（化学 17-20 已由 levelUtils 按题库实际写法返回带前缀 tag）。
 * 图鉴、关卡取题、成就统计共用同一函数，不再各存一份映射。
 */
export function buildAtlasChapterTag(chapterNum, subjectId) {
  return buildChapterTag(chapterNum, subjectId)
}

// 兼容历史无前缀写法（第17节）：老缓存/老存档仍可能带这种 tag，这里补一份别名避免课名回退成编号
const chemistryNames = { ...chemistryChapterNames }
Object.entries(chemistryChapterNames).forEach(([tag, name]) => {
  const short = (String(tag).match(/第\d+节$/) || [])[0]
  if (short && !chemistryNames[short]) chemistryNames[short] = name
})

// 只统计实际有题的课次，0 题与占位课不进图鉴
export const ATLAS_SUBJECTS = [
  {
    id: 'history',
    name: '历史',
    color: '#8B4513',
    icon: '🏺',
    volumes: [
      { key: 'upper', name: '七年级上册', shortName: '七上', color: '#8B4513', icon: '🏺' },
      { key: 'lower', name: '七年级下册', shortName: '七下', color: '#B45309', icon: '📜' },
      { key: 'grade8a', name: '八年级上册', shortName: '八上', color: '#C0392B', icon: '🏛️' },
      { key: 'grade8b', name: '八年级下册', shortName: '八下', color: '#B91C1C', icon: '📖' },
      { key: 'grade9a', name: '九年级上册', shortName: '九上', color: '#7C3AED', icon: '🌍' },
      { key: 'grade9b', name: '九年级下册', shortName: '九下', color: '#5B21B6', icon: '🌐' }
    ],
    chapters: {
      upper: range(1, 20),
      lower: range(21, 40),
      grade8a: range(41, 60),
      grade8b: range(61, 80),
      grade9a: range(81, 101),
      grade9b: range(102, 123)
    },
    names: historyChapterNames
  },
  {
    id: 'geography',
    name: '地理',
    color: '#1E88E5',
    icon: '🌍',
    volumes: [
      { key: 'upper', name: '七年级上册', shortName: '七上', color: '#1E88E5', icon: '🗺️' },
      { key: 'lower', name: '七年级下册', shortName: '七下', color: '#0F766E', icon: '🧭' },
      { key: 'grade8a', name: '八年级上册', shortName: '八上', color: '#0369A1', icon: '⛰️' },
      { key: 'grade8b', name: '八年级下册', shortName: '八下', color: '#075985', icon: '🌊' }
    ],
    chapters: {
      upper: range(1, 17),
      lower: range(18, 30),
      grade8a: range(41, 55),
      grade8b: range(61, 74)
    },
    names: geographyChapterNames
  },
  {
    id: 'morality',
    name: '道德与法治',
    color: '#2E7D32',
    icon: '⚖️',
    volumes: [
      { key: 'upper', name: '七年级上册', shortName: '七上', color: '#2E7D32', icon: '🌱' },
      { key: 'lower', name: '七年级下册', shortName: '七下', color: '#15803D', icon: '🫱' },
      { key: 'grade8a', name: '八年级上册', shortName: '八上', color: '#166534', icon: '🤝' },
      { key: 'grade8b', name: '八年级下册', shortName: '八下', color: '#065F46', icon: '📕' },
      { key: 'grade9a', name: '九年级上册', shortName: '九上', color: '#0F766E', icon: '🌟' },
      { key: 'grade9b', name: '九年级下册', shortName: '九下', color: '#115E59', icon: '🌏' }
    ],
    chapters: {
      upper: range(1, 13),
      lower: range(14, 24),
      grade8a: range(25, 36),
      grade8b: range(37, 50),
      grade9a: range(51, 58),
      grade9b: range(59, 65)
    },
    names: moralityChapterNames
  },
  {
    id: 'biology',
    name: '生物',
    color: '#00897B',
    icon: '🧬',
    volumes: [
      { key: 'upper', name: '七年级上册', shortName: '七上', color: '#00897B', icon: '🧬' },
      { key: 'lower', name: '七年级下册', shortName: '七下', color: '#00897B', icon: '🧬' },
      { key: 'grade8b', name: '八年级下册', shortName: '八下', color: '#00897B', icon: '🧬' },
      { key: 'grade9a', name: '九年级上册', shortName: '九上', color: '#00897B', icon: '🧬' },
      { key: 'grade9b', name: '九年级下册', shortName: '九下', color: '#00897B', icon: '🧬' }
    ],
    chapters: {
      upper: range(1, 5),
      lower: range(6, 9),
      grade8b: range(10, 13),
      grade9a: range(14, 19),
      grade9b: range(20, 33)
    },
    names: biologyChapterNames
  },
  {
    id: 'chemistry',
    name: '化学',
    color: '#C62828',
    icon: '⚗️',
    volumes: [
      { key: 'lower', name: '七年级下册', shortName: '七下', color: '#C62828', icon: '⚗️' },
      { key: 'grade8a', name: '八年级上册', shortName: '八上', color: '#C62828', icon: '⚗️' },
      { key: 'grade8b', name: '八年级下册', shortName: '八下', color: '#C62828', icon: '⚗️' },
      { key: 'grade9a', name: '九年级上册', shortName: '九上', color: '#C62828', icon: '⚗️' }
    ],
    chapters: {
      lower: range(...chemistryVolumeConfig.lower.chapterRange),
      grade8a: range(...chemistryVolumeConfig.grade8a.chapterRange),
      grade8b: range(...chemistryVolumeConfig.grade8b.chapterRange),
      grade9a: range(...chemistryVolumeConfig.grade9a.chapterRange)
    },
    names: chemistryNames
  }
]

// 图鉴总数由各学科实际课次汇总，与课次配置同源，避免两处写死脱节
export const ATLAS_TOTAL = ATLAS_SUBJECTS.reduce((total, subject) => (
  total + subject.volumes.reduce((sum, volume) => sum + (subject.chapters[volume.key] || []).length, 0)
), 0)

// 全库关卡总数：每课固定 3 关（现有课次题量均 ≥ 3），供「全关」类成就与文案共用
export const ATLAS_LEVEL_TOTAL = ATLAS_TOTAL * 3

/**
 * 知识卡收集分组：按「学科:册」给出键与总张数，共 25 组 / 299 张。
 * 与 companion.getCardPackGroups 同源（都来自 ATLAS_SUBJECTS），
 * 供存档合并时在无集齐记录的老存档上反推成套状态。
 */
export function listCardCollectionGroups() {
  const groups = []
  ATLAS_SUBJECTS.forEach(subject => {
    subject.volumes.forEach(volume => {
      const chapters = subject.chapters[volume.key] || []
      if (!chapters.length) return
      groups.push({ key: `${subject.id}:${volume.key}`, total: chapters.length })
    })
  })
  return groups
}

// 已拥有的卡 id 形如 subject:volume:chapter，按组前缀计数判断是否集齐
export function listCompletedCardGroups(owned) {
  const ids = Array.isArray(owned) ? owned : []
  return listCardCollectionGroups()
    .filter(group => {
      const prefix = group.key + ':'
      let count = 0
      ids.forEach(id => {
        if (typeof id === 'string' && id.startsWith(prefix)) count++
      })
      return group.total > 0 && count >= group.total
    })
    .map(group => group.key)
}

function readLevelStars(progress, chapterNum, level, subjectId) {
  const item = progress[buildLevelId(chapterNum, level, subjectId)]
  return Number((item && item.stars) || 0)
}

/**
 * 单课星数：total 为三关合计（满分 9），perfect 为已拿 3 星的关数（0-3）。
 */
export function getChapterStars(levelProgress, chapterNum, subjectId = 'history') {
  const progress = levelProgress && typeof levelProgress === 'object' ? levelProgress : {}
  const levelStars = [1, 2, 3].map(level => readLevelStars(progress, chapterNum, level, subjectId))
  return {
    levelStars,
    collected: levelStars.every(stars => stars >= 1),
    perfect: levelStars.filter(stars => stars === 3).length,
    total: levelStars.reduce((sum, stars) => sum + stars, 0),
    max: 9
  }
}

export function countAtlasCollected(levelProgress) {
  let count = 0
  ATLAS_SUBJECTS.forEach(subject => {
    subject.volumes.forEach(volume => {
      subject.chapters[volume.key].forEach(num => {
        if (getChapterStars(levelProgress, num, subject.id).collected) count++
      })
    })
  })
  return count
}

/**
 * 图鉴进度唯一口径：图鉴页、个人页入口、成就墙都调用这里。
 * 分母为 ATLAS_TOTAL（由 ATLAS_SUBJECTS 汇总），分子为三关全部通关的课数。
 */
export function getAtlasProgress(levelProgress) {
  const collected = countAtlasCollected(levelProgress)
  // 集齐与 100% 共用同一判定：未满一律向下取整，避免差一张时显示成 100%
  const complete = ATLAS_TOTAL > 0 && collected >= ATLAS_TOTAL
  return {
    collected,
    total: ATLAS_TOTAL,
    complete,
    percent: ATLAS_TOTAL > 0 ? (complete ? 100 : Math.floor((collected / ATLAS_TOTAL) * 100)) : 0
  }
}

/**
 * 按学科 → 册分组；未收录课只保留课次与课题，供灰卡渲染，不带任何剧情文案。
 */
export function buildAtlasGroups(levelProgress) {
  return ATLAS_SUBJECTS.map(subject => {
    const volumes = subject.volumes.map(volume => {
      const chapters = subject.chapters[volume.key].map(num => {
        const tag = buildAtlasChapterTag(num, subject.id)
        const stars = getChapterStars(levelProgress, num, subject.id)
        return {
          num,
          tag,
          name: subject.names[tag] || '',
          collected: stars.collected,
          levelStars: stars.levelStars,
          perfect: stars.perfect,
          totalStars: stars.total,
          max: stars.max
        }
      })
      return {
        key: volume.key,
        subject: subject.id,
        subjectName: subject.name,
        name: volume.name,
        shortName: volume.shortName,
        color: volume.color,
        icon: volume.icon,
        chapters,
        collected: chapters.filter(item => item.collected).length
      }
    })
    return {
      id: subject.id,
      name: subject.name,
      color: subject.color,
      icon: subject.icon,
      volumes,
      total: volumes.reduce((sum, volume) => sum + volume.chapters.length, 0),
      collected: volumes.reduce((sum, volume) => sum + volume.collected, 0)
    }
  })
}
