/**
 * 知识点配图映射
 * 支持多学科的配图获取策略
 */

import { searchImage } from './imageSearch'
import { getWordImageConfig } from './wordImageGenerator'

// 学科默认配图（当没有匹配到具体图片时使用）
var subjectDefaultImages = {
  'history': '/static/images/history/default.jpg',
  'geography': '/static/images/geography/default.jpg',
  'politics': '/static/images/politics/default.jpg',
  'default': '/static/images/history/default.jpg'
}

// 本地生成的知识点配图映射（前20课）
var localImages = {
  // 第1课 - 中国早期的人类
  '北京人': '/static/images/history/lesson01.jpg',
  '山顶洞人': '/static/images/history/lesson01.jpg',
  '元谋人': '/static/images/history/lesson01.jpg',
  '中国早期的人类': '/static/images/history/lesson01.jpg',
  
  // 第2课 - 原始农耕生活
  '河姆渡': '/static/images/history/lesson02.jpg',
  '半坡': '/static/images/history/lesson02.jpg',
  '原始农耕生活': '/static/images/history/lesson02.jpg',
  
  // 第3课 - 中华文明的起源
  '炎帝': '/static/images/history/lesson03.jpg',
  '黄帝': '/static/images/history/lesson03.jpg',
  '大禹': '/static/images/history/lesson03.jpg',
  '中华文明的起源': '/static/images/history/lesson03.jpg',
  
  // 第4课 - 夏商西周的更替
  '甲骨文': '/static/images/history/lesson04.jpg',
  '青铜器': '/static/images/history/lesson04.jpg',
  '分封制': '/static/images/history/lesson04.jpg',
  '夏商西周的更替': '/static/images/history/lesson04.jpg',
  
  // 第5课 - 春秋时期
  '春秋': '/static/images/history/lesson05.jpg',
  '齐桓公': '/static/images/history/lesson05.jpg',
  '孔子': '/static/images/history/lesson05.jpg',
  '老子': '/static/images/history/lesson05.jpg',
  '春秋时期': '/static/images/history/lesson05.jpg',
  
  // 第6课 - 战国时期
  '战国': '/static/images/history/lesson06.jpg',
  '商鞅': '/static/images/history/lesson06.jpg',
  '商鞅变法': '/static/images/history/lesson06.jpg',
  '都江堰': '/static/images/history/lesson06.jpg',
  '战国时期': '/static/images/history/lesson06.jpg',
  
  // 第7课 - 百家争鸣
  '百家争鸣': '/static/images/history/lesson07.jpg',
  '儒家': '/static/images/history/lesson07.jpg',
  '道家': '/static/images/history/lesson07.jpg',
  '墨家': '/static/images/history/lesson07.jpg',
  '法家': '/static/images/history/lesson07.jpg',
  
  // 第8课 - 夏商周时期的科技与文化
  '司母戊鼎': '/static/images/history/lesson08.jpg',
  '金文': '/static/images/history/lesson08.jpg',
  '诗经': '/static/images/history/lesson08.jpg',
  '夏商周时期的科技与文化': '/static/images/history/lesson08.jpg',
  
  // 第9课 - 秦统一中国
  '秦始皇': '/static/images/history/lesson09.jpg',
  '兵马俑': '/static/images/history/lesson09.jpg',
  '长城': '/static/images/history/lesson09.jpg',
  '秦统一中国': '/static/images/history/lesson09.jpg',
  
  // 第10课 - 秦末农民大起义
  '陈胜': '/static/images/history/lesson10.jpg',
  '吴广': '/static/images/history/lesson10.jpg',
  '大泽乡': '/static/images/history/lesson10.jpg',
  '秦末农民大起义': '/static/images/history/lesson10.jpg',
  
  // 第11课 - 西汉建立和文景之治
  '汉文帝': '/static/images/history/lesson11.jpg',
  '汉景帝': '/static/images/history/lesson11.jpg',
  '文景之治': '/static/images/history/lesson11.jpg',
  '西汉建立和文景之治': '/static/images/history/lesson11.jpg',
  
  // 第12课 - 大一统王朝的巩固
  '汉武帝': '/static/images/history/lesson12.jpg',
  '推恩令': '/static/images/history/lesson12.jpg',
  '丝绸之路': '/static/images/history/lesson12.jpg',
  '大一统王朝的巩固': '/static/images/history/lesson12.jpg',
  
  // 第13课 - 东汉的兴衰
  '光武帝': '/static/images/history/lesson13.jpg',
  '蔡伦': '/static/images/history/lesson13.jpg',
  '张仲景': '/static/images/history/lesson13.jpg',
  '华佗': '/static/images/history/lesson13.jpg',
  '东汉的兴衰': '/static/images/history/lesson13.jpg',
  
  // 第14课 - 丝绸之路
  '张骞': '/static/images/history/lesson14.jpg',
  '西域': '/static/images/history/lesson14.jpg',
  '丝绸之路': '/static/images/history/lesson14.jpg',
  
  // 第16课 - 三国鼎立
  '三国': '/static/images/history/lesson16.jpg',
  '赤壁': '/static/images/history/lesson16.jpg',
  '官渡': '/static/images/history/lesson16.jpg',
  '三国鼎立': '/static/images/history/lesson16.jpg',
  
  // 第19课 - 北朝政治和民族大交融
  '孝文帝': '/static/images/history/lesson19.jpg',
  '北魏': '/static/images/history/lesson19.jpg',
  '民族融合': '/static/images/history/lesson19.jpg',
  '北朝政治和民族大交融': '/static/images/history/lesson19.jpg',
  
  // 第20课 - 三国两晋南北朝的科技与文化
  '祖冲之': '/static/images/history/lesson20.jpg',
  '王羲之': '/static/images/history/lesson20.jpg',
  '顾恺之': '/static/images/history/lesson20.jpg',
  '三国两晋南北朝的科技与文化': '/static/images/history/lesson20.jpg'
}

// 已缓存的图片URL（内存缓存）
var imageCache = {}

/**
 * 获取知识点配图
 * 策略优先级：
 * 1. 知识点数据中的 image 字段（本地或网络图片）
 * 2. 缓存中的图片URL
 * 3. 本地生成的配图映射
 * 4. 图片搜索API
 * 5. 学科默认图
 * 
 * @param {Object} point - 知识点对象
 * @returns {string} 图片URL
 */
export function getKnowledgeImage(point) {
  if (!point) return subjectDefaultImages['default']

  var cacheKey = point.id || point.title || ''

  // 1. 优先使用知识点数据中的 image 字段
  if (point.image) {
    imageCache[cacheKey] = point.image
    return point.image
  }

  // 2. 检查缓存
  if (imageCache[cacheKey]) {
    return imageCache[cacheKey]
  }

  // 3. 使用词条级别的精准配图配置
  var wordConfig = getWordImageConfig(point.id)
  if (wordConfig && wordConfig.type === 'image' && wordConfig.src) {
    imageCache[cacheKey] = wordConfig.src
    return wordConfig.src
  }

  // 4. 使用本地生成的配图映射（按标题匹配）
  var localImage = matchLocalImage(point.title)
  if (localImage) {
    imageCache[cacheKey] = localImage
    return localImage
  }

  // 5. 异步搜索图片（首次加载时返回默认图，搜索完成后缓存）
  var defaultImage = getSubjectDefaultImage(point.subject)
  
  // 后台搜索并缓存
  if (point.title && !imageCache[cacheKey]) {
    searchImageAsync(point.title, cacheKey)
  }

  return defaultImage
}

/**
 * 匹配本地生成的配图
 */
function matchLocalImage(title) {
  if (!title) return null

  // 遍历关键词匹配
  var keywords = Object.keys(localImages)
  for (var i = 0; i < keywords.length; i++) {
    var keyword = keywords[i]
    if (title.indexOf(keyword) !== -1) {
      return localImages[keyword]
    }
  }

  return null
}

/**
 * 异步搜索图片并缓存
 */
function searchImageAsync(keyword, cacheKey) {
  searchImage(keyword).then(function(url) {
    if (url) {
      imageCache[cacheKey] = url
    }
  })
}

/**
 * 获取学科默认图
 */
function getSubjectDefaultImage(subject) {
  if (!subject) return subjectDefaultImages['default']
  return subjectDefaultImages[subject] || subjectDefaultImages['default']
}

/**
 * 清除图片缓存
 */
export function clearImageCache() {
  imageCache = {}
}
