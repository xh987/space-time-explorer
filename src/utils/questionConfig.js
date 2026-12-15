/**
 * questionConfig.js — 题库轻量配置（主包）
 *
 * 从 questionLoader.js 拆出：册别/章节/题型等纯配置与工具函数，
 * 供首页、个人中心、时间轴等非答题页面使用（不触达数 MB 的题库数据）。
 * 题库数据本体在 questionLoader.js，仅被答题链路页面（小程序分包）引用。
 */

import { getImageOverride } from './appUpdate/contentStore'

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

/** 统一图片资源相对路径：去掉 static 前缀，并把地理 PNG 旧路径映射到 WebP */
function normalizeImageAsset(path) {
  const clean = String(path).replace(/^\/?(static\/)?/, '')
  return clean.replace(/^geo-map\/(.+)\.png$/, 'geo-map/$1.webp')
}

/**
 * 内置图片地址（不查内容包覆盖）。
 *
 * H5 必须返回以 / 开头的绝对路径：uni-app 的 <image> 组件会用 getRealPath
 * 把「非绝对路径」按当前页面路由解析（如 packageQuiz/companion/ + ./static →
 * /packageQuiz/companion/static/…），嵌套页面会因此 404、立绘空白。
 * 传 /static/… 后，uni 会自动补上 router.base，开发态（base=/）和
 * 子目录部署（base=/app/）都能正确解析。
 */
export function getBundledImageUrl(path) {
  if (!path) return ''
  const p = String(path)
  if (/^(https?:|data:|blob:)/.test(p)) return p
  const asset = normalizeImageAsset(p)
  return '/static/' + asset
}

/**
 * 题目图片路径解析：题库里只存相对 static 的路径（如 geo-map/q01.png）。
 * 内容包有该图的覆盖清单时返回 data URI，否则回落内置资源。
 */
export function getImageUrl(path) {
  if (!path) return ''
  const p = String(path)
  if (/^(https?:|data:|blob:)/.test(p)) return p
  const asset = normalizeImageAsset(p)
  const override = getImageOverride(asset)
  if (override) return override
  return '/static/' + asset
}
