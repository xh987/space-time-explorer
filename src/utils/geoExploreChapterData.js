/**
 * 地理探索图谱 · 四册课节点数据
 *
 * 只做接线：课名取 chapterConfig 现有 geographyChapterNames；
 * 代表图取该课已有图题的第一张 image（离线从题库提取，不在页面加载题库）；
 * levelId 用 buildLevelId 生成的真实第 1 关 id。不新增图、不改题库。
 */

import { geographyChapterNames } from './chapterConfig'
import { buildLevelId } from './levelUtils'

// 各课已有图题的第一张（共 44 课有图，15 课无图题）
const GEO_CHAPTER_FIRST_IMAGE = {
  5: 'q05_contour_landform.png',
  13: 'q01_climate_mediterranean.png',
  18: 'geo7b-18-01_regions.png',
  19: 'geo7b-19-01_regions.png',
  20: 'geo7b-20-01_regions.png',
  21: 'geo7b-21-01_regions.png',
  22: 'geo7b-22-01_regions.png',
  23: 'geo7b-23-01_regions.png',
  24: 'geo7b-24-01_regions.png',
  25: 'geo7b-25-01_regions.png',
  26: 'geo7b-26-01_asia_terrain.png',
  27: 'geo7b-27-01_asia_pop.png',
  28: 'geo7b-28-01_japan_location.png',
  29: 'geo7b-29-01_au_terrain.png',
  30: 'geo7b-30-01_polar_compare.png',
  41: 'geo8a-41-01_seas.png',
  42: 'geo8a-42-01_population_growth.png',
  43: 'geo8a-43-01_ethnic_regions.png',
  44: 'geo8a-44-01_steps.png',
  45: 'geo8a-45-01_climate_bj.png',
  46: 'geo8a-46-01_inland_flow.png',
  47: 'geo8a-47-01_land_use_pie.png',
  48: 'geo8a-48-01_water_land.png',
  49: 'geo8a-49-01_minerals.png',
  50: 'geo8a-50-01_ocean_res.png',
  51: 'geo8a-51-01_crops.png',
  52: 'geo8a-52-01_bases.png',
  53: 'geo8a-53-01_railway.png',
  54: 'geo8a-54-01_hazards.png',
  55: 'geo8a-55-01_air_quality.png',
  61: 'geo8b-61-01_regions.png',
  62: 'geo8b-62-01_landforms.png',
  63: 'geo8b-63-01_landforms.png',
  64: 'geo8b-64-01_plateaus.png',
  65: 'geo8b-65-01_terrain.png',
  66: 'geo8b-66-01_landforms.png',
  67: 'geo8b-67-01_routes.png',
  68: 'geo8b-68-01_location.png',
  69: 'geo8b-69-01_terrain.png',
  70: 'geo8b-70-01_landforms.png',
  71: 'geo8b-71-01_oasis.png',
  72: 'geo8b-72-01_landforms.png',
  73: 'geo8b-73-01_sources.png',
  74: 'geo8b-74-01_trade.png'
}

const BOOK_CONFIGS = [
  { key: 'grade7a', name: '七年级上册', shortName: '七上', volume: 'upper', range: [1, 17] },
  { key: 'grade7b', name: '七年级下册', shortName: '七下', volume: 'lower', range: [18, 30] },
  { key: 'grade8a', name: '八年级上册', shortName: '八上', volume: 'grade8a', range: [41, 55] },
  { key: 'grade8b', name: '八年级下册', shortName: '八下', volume: 'grade8b', range: [61, 74] }
]

function buildChapter(chapterNum) {
  const chapterTag = `第${chapterNum}课`
  const imageFile = GEO_CHAPTER_FIRST_IMAGE[chapterNum]
  return {
    chapterTag,
    chapterNum,
    name: geographyChapterNames[chapterTag] || '',
    levelId: buildLevelId(chapterNum, 1, 'geography'),
    image: imageFile ? `geo-map/${imageFile}` : ''
  }
}

export const geoExploreBooks = BOOK_CONFIGS.map(book => {
  const chapters = []
  for (let n = book.range[0]; n <= book.range[1]; n++) {
    chapters.push(buildChapter(n))
  }
  return {
    ...book,
    chapters,
    chapterCount: chapters.length,
    imageChapterCount: chapters.filter(ch => ch.image).length
  }
})

export const geoExploreTotalChapters = geoExploreBooks.reduce((sum, book) => sum + book.chapterCount, 0)
export const geoExploreImageChapterCount = geoExploreBooks.reduce((sum, book) => sum + book.imageChapterCount, 0)
