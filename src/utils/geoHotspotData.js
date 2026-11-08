/**
 * 地理探索图谱 · 地图热点数据
 *
 * 底图全部直接引用 src/static/geo-map 已有图片，不新增、不复制、不重命名。
 * 热点为页面 DOM 圆点，x/y 为相对底图的百分比（0-100），坐标按图上位置逐一标定。
 * levelId 用 buildLevelId 生成真实第 1 关 id；地理仅 21-40、61-80 带 L。
 */

import { geographyChapterNames } from './chapterConfig'
import { buildLevelId } from './levelUtils'

// [标签, x%, y%, 课号]
const MAP_DEFINITIONS = [
  {
    key: 'asia-regions',
    name: '亚洲地理分区',
    shortName: '亚洲分区',
    image: 'geo-map/geo7b-27-03_asia_regions.webp',
    desc: '六个地理分区，点分区看对应区域课',
    points: [
      ['北亚', 49.5, 23.6, 20],
      ['东亚', 74.1, 35.4, 28],
      ['中亚', 49.35, 43.7, 26],
      ['西亚', 27.5, 47.5, 21],
      ['南亚', 53.0, 63.2, 19],
      ['东南亚', 78.7, 57.8, 18]
    ]
  },
  {
    key: 'japan',
    name: '日本位置与领土组成',
    shortName: '日本位置',
    image: 'geo-map/geo7b-28-01_japan_location.webp',
    desc: '四大岛、周边海域与板块位置',
    points: [
      ['北海道', 65.8, 26.5, 28],
      ['本州', 51.5, 41.1, 28],
      ['四国', 42.2, 50.2, 28],
      ['九州', 33.5, 59.5, 28],
      ['日本海', 33.0, 29.2, 28],
      ['太平洋', 84.5, 47.7, 28],
      ['东海', 29.2, 74.6, 28],
      ['亚欧板块', 22.0, 25.4, 9],
      ['太平洋板块', 80.5, 65.4, 9]
    ]
  },
  {
    key: 'railway',
    name: '我国部分铁路干线',
    shortName: '铁路干线',
    image: 'geo-map/geo8a-53-01_railway.webp',
    desc: '京广、京沪、陇海线主要枢纽',
    points: [
      ['北京', 69.0, 27.2, 65],
      ['武汉', 64.4, 50.6, 53],
      ['广州', 61.5, 65.4, 53],
      ['上海', 75.0, 46.6, 67],
      ['西安', 52.2, 41.2, 53]
    ]
  },
  {
    key: 'antarctic',
    name: '南极地区科考站',
    shortName: '南极科考',
    image: 'geo-map/geo7b-30-02_antarctic_stations.webp',
    desc: '中山、泰山、昆仑、长城四站',
    points: [
      ['中山站', 42.7, 28.9, 30],
      ['泰山站', 62.5, 36.0, 30],
      ['昆仑站', 54.0, 45.6, 30],
      ['长城站', 34.0, 60.6, 30]
    ]
  },
  {
    key: 'china-regions',
    name: '我国四大地理区域',
    shortName: '四大区域',
    image: 'geo-map/geo8b-61-01_regions.webp',
    desc: '北方、南方、西北、青藏四区',
    points: [
      ['西北地区', 33.5, 40.8, 70],
      ['北方地区', 65.0, 36.9, 62],
      ['青藏地区', 30.5, 68.0, 72],
      ['南方地区', 64.5, 65.4, 66]
    ]
  },
  {
    key: 'northeast',
    name: '东北三省地形',
    shortName: '东北三省',
    image: 'geo-map/geo8b-63-01_landforms.webp',
    desc: '大兴安岭、小兴安岭、长白山与东北平原',
    points: [
      ['大兴安岭', 37.2, 43.0, 63],
      ['小兴安岭', 62.0, 30.2, 63],
      ['长白山', 79.0, 43.8, 63],
      ['东北平原', 56.5, 55.4, 63]
    ]
  }
]

export const geoHotspotMaps = MAP_DEFINITIONS.map(({ points, ...map }) => ({
  ...map,
  hotspots: points.map(([label, x, y, chapter]) => ({
    image: map.image,
    label,
    x,
    y,
    chapter,
    chapterTag: `第${chapter}课`,
    chapterName: geographyChapterNames[`第${chapter}课`] || '',
    levelId: buildLevelId(chapter, 1, 'geography')
  }))
}))

// 当前底图覆盖的课次（按课号去重排序）
export function getMapCoverage(map) {
  const chapters = []
  map.hotspots.forEach(hotspot => {
    if (!chapters.includes(hotspot.chapter)) chapters.push(hotspot.chapter)
  })
  chapters.sort((a, b) => a - b)
  return chapters
    .map(chapter => `第${chapter}课 ${geographyChapterNames[`第${chapter}课`] || ''}`)
    .join(' · ')
}

export const geoHotspotTotal = geoHotspotMaps.reduce((sum, map) => sum + map.hotspots.length, 0)
