/**
 * questionConfig.js — 题库轻量配置（主包）
 *
 * 从 questionLoader.js 拆出：册别/章节/题型等纯配置与工具函数，
 * 供首页、个人中心、时间轴等非答题页面使用（不触达数 MB 的题库数据）。
 * 题库数据本体在 questionLoader.js，仅被答题链路页面（小程序分包）引用。
 */

export {
  subjects,
  volumeConfig,
  moralityVolumeConfig,
  geographyVolumeConfig,
  getVolumeConfig,
  historyChapterNames,
  moralityChapterNames,
  geographyChapterNames,
  getChapterNames,
  historyChapterLevelNames,
  moralityChapterLevelNames,
  geographyChapterLevelNames,
  getChapterLevelNames,
  historyUnitGroups,
  moralityUnitGroups,
  geographyUnitGroups,
  getUnitGroups,
  unitGroups,
  chapterNames,
  chapterLevelNames
} from './chapterConfig'

export {
  isLowerVolume,
  getVolumeType,
  getChapterNumber,
  parseLevelId,
  buildLevelId,
  getChapterLevels,
  getLevelQuestions,
  calculateStars,
  getUnlockedChapters,
  filterUnlockedQuestions
} from './levelUtils'

export const typeNames = {
  choice: '选择题',
  fill: '填空题',
  judge: '判断题'
}

export const difficultyNames = {
  1: '简单',
  2: '中等',
  3: '困难',
  4: '挑战'
}

/**
 * 题目图片路径解析：题库里只存相对 static 的路径（如 geo-map/q01.png）
 * H5 用相对路径，避免部署在子目录时 404；小程序必须用 /static/ 绝对路径
 */
export function getImageUrl(path) {
  if (!path) return ''
  const p = String(path)
  if (/^(https?:|data:|blob:)/.test(p)) return p
  const clean = p.replace(/^\/?(static\/)?/, '')
  // 地理底图已转无损 WebP，题库与清单仍保留 .png 路径，在此统一映射
  const asset = clean.replace(/^geo-map\/(.+)\.png$/, 'geo-map/$1.webp')
  // #ifdef H5
  return './static/' + asset
  // #endif
  // #ifndef H5
  return '/static/' + asset
  // #endif
}
