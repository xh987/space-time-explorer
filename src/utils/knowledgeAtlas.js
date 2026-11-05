/**
 * 知识图鉴：历史 123 课的派生视图。
 * 只读 levelProgress，不写入任何存档字段；文案在分包页面按需加载。
 */

import { historyChapterNames } from './chapterConfig'
import { buildLevelId } from './levelUtils'

export const ATLAS_TOTAL = 123

export const ATLAS_VOLUMES = [
  { key: 'upper', name: '七年级上册', shortName: '七上', range: [1, 20], color: '#8B4513', icon: '🏺' },
  { key: 'lower', name: '七年级下册', shortName: '七下', range: [21, 40], color: '#B45309', icon: '📜' },
  { key: 'grade8a', name: '八年级上册', shortName: '八上', range: [41, 60], color: '#C0392B', icon: '🏛️' },
  { key: 'grade8b', name: '八年级下册', shortName: '八下', range: [61, 80], color: '#B91C1C', icon: '📖' },
  { key: 'grade9a', name: '九年级上册', shortName: '九上', range: [81, 101], color: '#7C3AED', icon: '🌍' },
  { key: 'grade9b', name: '九年级下册', shortName: '九下', range: [102, 123], color: '#5B21B6', icon: '🌐' }
]

function readLevelStars(progress, chapterNum, level) {
  const item = progress[buildLevelId(chapterNum, level, 'history')]
  return Number((item && item.stars) || 0)
}

/**
 * 单课星数：total 为三关合计（满分 9），perfect 为已拿 3 星的关数（0-3）。
 */
export function getChapterStars(levelProgress, chapterNum) {
  const progress = levelProgress && typeof levelProgress === 'object' ? levelProgress : {}
  const levelStars = [1, 2, 3].map(level => readLevelStars(progress, chapterNum, level))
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
  for (let chapter = 1; chapter <= ATLAS_TOTAL; chapter++) {
    if (getChapterStars(levelProgress, chapter).collected) count++
  }
  return count
}

/**
 * 按册分组；未收录课只保留课次与课题，供灰卡渲染，不带任何剧情文案。
 */
export function buildAtlasGroups(levelProgress) {
  return ATLAS_VOLUMES.map(volume => {
    const chapters = []
    for (let num = volume.range[0]; num <= volume.range[1]; num++) {
      const tag = `第${num}课`
      const stars = getChapterStars(levelProgress, num)
      chapters.push({
        num,
        tag,
        name: historyChapterNames[tag] || '',
        collected: stars.collected,
        levelStars: stars.levelStars,
        perfect: stars.perfect,
        totalStars: stars.total,
        max: stars.max
      })
    }
    return {
      key: volume.key,
      name: volume.name,
      shortName: volume.shortName,
      color: volume.color,
      icon: volume.icon,
      chapters,
      collected: chapters.filter(item => item.collected).length
    }
  })
}
