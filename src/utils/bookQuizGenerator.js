/**
 * 知识词书测试题生成器（v5 - 预生成题库优先策略）
 *
 * 核心改进：
 * 1. 优先从预生成题库（knowledgeBookWords.js）中获取题目
 * 2. 如果没有预生成题目，回退到自动生成逻辑（v4反推干扰项策略）
 * 3. 时间类干扰项：通过正确答案的数字变换反推生成（缩放、偏移、数字位交换）
 * 4. 地点类干扰项：混合策略（同课地点 > 其他课地点 > 修改地名关键词）
 * 5. 概念类干扰项：保持不变，从同课其他概念中选取
 * 6. 所有干扰项均以正确答案为基础反推，确保选项具有迷惑性
 *
 * 题目形式：
 * - 时间类："元谋人发现于哪一年？" 选项通过数字变换生成
 * - 地点类："元谋人发现于哪个地点？" 选项从同课/其他课地点或修改地名生成
 * - 概念类："我国境内目前已确认的最早的古人类是？" 选项从同课概念中选取
 */

import { getQuizzesByWordId } from './knowledgeBookWords.js'

// ==================== 属性类型识别 ====================

/**
 * 属性类型定义
 */
const ATTRIBUTE_TYPES = {
  TIME: 'time',           // 时间、年代、时期
  LOCATION: 'location',   // 地点、位置、发现地
  PERSON: 'person',       // 人物、人物相关
  CONCEPT: 'concept',     // 概念定义
  TECHNOLOGY: 'technology', // 技术、工具
  FEATURE: 'feature',     // 特征、特点
  EVENT: 'event',         // 事件
  MEANING: 'meaning',     // 意义、影响
  OTHER: 'other'          // 其他
}

/**
 * 属性类型关键词映射
 */
const TYPE_KEYWORDS = {
  [ATTRIBUTE_TYPES.TIME]: ['时间', '年代', '时期', '距今'],
  [ATTRIBUTE_TYPES.LOCATION]: ['地点', '位置', '发现地', '遗址'],
  [ATTRIBUTE_TYPES.PERSON]: ['人物', '首领', '统治者', '帝王', '皇帝', '君主', '将领', '学者'],
  [ATTRIBUTE_TYPES.TECHNOLOGY]: ['技术', '工具', '石器', '陶器', '青铜器', '铁器', '种植', '养殖', '纺织', '建筑'],
  [ATTRIBUTE_TYPES.FEATURE]: ['特征', '特点', '体质', '外貌', '头部', '脑容量', '身高'],
  [ATTRIBUTE_TYPES.EVENT]: ['事件', '战争', '起义', '变法', '改革', '革命', '战役', '运动'],
  [ATTRIBUTE_TYPES.MEANING]: ['意义', '影响', '作用', '地位', '贡献', '价值']
}

/**
 * 识别词条的属性类型
 * @param {Object} point - 词条对象 { term, definition, tags }
 * @returns {string} 属性类型
 */
function detectAttributeType(point) {
  if (!point) return ATTRIBUTE_TYPES.OTHER

  var term = point.term || ''
  var definition = point.definition || ''
  var tags = point.tags || []

  // 1. 根据 term 中的关键词判断
  for (var type in TYPE_KEYWORDS) {
    var keywords = TYPE_KEYWORDS[type]
    for (var i = 0; i < keywords.length; i++) {
      if (term.indexOf(keywords[i]) !== -1) {
        return type
      }
    }
  }

  // 2. 根据 tags 判断
  for (var j = 0; j < tags.length; j++) {
    var tag = tags[j]
    if (tag === '时间' || tag === '年代') return ATTRIBUTE_TYPES.TIME
    if (tag === '地点' || tag === '位置') return ATTRIBUTE_TYPES.LOCATION
    if (tag === '人物') return ATTRIBUTE_TYPES.PERSON
    if (tag === '技术' || tag === '工具') return ATTRIBUTE_TYPES.TECHNOLOGY
    if (tag === '特征') return ATTRIBUTE_TYPES.FEATURE
    if (tag === '事件') return ATTRIBUTE_TYPES.EVENT
    if (tag === '意义' || tag === '影响') return ATTRIBUTE_TYPES.MEANING
  }

  // 3. 默认：概念类
  return ATTRIBUTE_TYPES.CONCEPT
}

/**
 * 从 term 中提取核心概念（去掉属性后缀）
 * "元谋人发现地点" -> "元谋人"
 * "北京人生活年代" -> "北京人"
 * "商鞅变法时间" -> "商鞅变法"
 */
function extractCoreConcept(term) {
  if (!term) return ''

  var suffixes = [
    '生活年代', '发现时间', '发现地点', '生活地点',
    '时间', '年代', '时期', '地点', '位置', '发现地',
    '贡献', '主张', '思想', '著作', '特点', '特征',
    '意义', '影响', '结果', '内容', '措施', '目的',
    '原因', '表现', '地位', '作用', '职责', '路线',
    '起止', '范围', '别称', '原名', '尊称',
    '头部特征', '体质特征', '磨光钻孔技术',
    '打制石器', '人工取火', '骨针',
    '用火', '石器', '火'
  ]

  var core = term
  for (var i = 0; i < suffixes.length; i++) {
    var suffix = suffixes[i]
    var idx = term.indexOf(suffix)
    if (idx !== -1 && idx === term.length - suffix.length) {
      core = term.substring(0, idx)
      break
    }
  }

  return core
}

/**
 * 从 term 中提取属性描述
 * "元谋人发现地点" -> "发现地点"
 * "北京人生活年代" -> "生活年代"
 */
function extractAttribute(term) {
  if (!term) return ''

  var core = extractCoreConcept(term)
  if (!core) return term
  return term.substring(core.length)
}

// ==================== 题目生成主入口 ====================

/**
 * 生成测试题
 * 优先从预生成题库中获取题目，如果没有则回退到自动生成逻辑
 * @param {Object} targetPoint - 当前要测试的词条
 * @param {Array} allPoints - 该词书的所有词条
 * @returns {Object} 测试题对象 { question, options, correctIndex, explanation }
 */
export function generateQuiz(targetPoint, allPoints) {
  if (!targetPoint || !allPoints || allPoints.length === 0) {
    return null
  }

  // 1. 尝试从预生成题库中获取题目
  var quiz = getQuizFromBank(targetPoint)
  if (quiz) return quiz

  // 2. 如果没有预生成题目，回退到自动生成逻辑
  return generateAutoQuiz(targetPoint, allPoints)
}

/**
 * 从预生成题库中获取题目
 * @param {Object} targetPoint - 当前要测试的词条
 * @returns {Object|null} 测试题对象或null
 */
function getQuizFromBank(targetPoint) {
  var wordId = targetPoint.id || targetPoint.wordId || ''
  var quizzes = getQuizzesByWordId(wordId)
  if (quizzes.length === 0) return null

  var idx = Math.floor(Math.random() * quizzes.length)
  var q = quizzes[idx]

  var correctAnswer = ''
  if (q.options && q.correctIndex != null && q.correctIndex < q.options.length) {
    correctAnswer = q.options[q.correctIndex]
  } else if (q.correctAnswer) {
    correctAnswer = q.correctAnswer
  }

  return {
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    correctAnswer: correctAnswer,
    explanation: q.explanation || buildExplanation(targetPoint)
  }
}

/**
 * 自动生成测试题（回退方案）
 * @param {Object} targetPoint - 当前要测试的词条
 * @param {Array} allPoints - 该词书的所有词条
 * @returns {Object} 测试题对象 { question, options, correctIndex, explanation }
 */
function generateAutoQuiz(targetPoint, allPoints) {
  // 统一数据格式
  var normalizedTarget = normalizePoint(targetPoint)
  var normalizedAll = []
  for (var i = 0; i < allPoints.length; i++) {
    normalizedAll.push(normalizePoint(allPoints[i]))
  }

  // 识别目标词条的属性类型
  var targetType = detectAttributeType(normalizedTarget)

  // 根据属性类型生成对应的题目
  if (targetType === ATTRIBUTE_TYPES.TIME) {
    return generateTimeQuiz(normalizedTarget, normalizedAll)
  } else if (targetType === ATTRIBUTE_TYPES.LOCATION) {
    return generateLocationQuiz(normalizedTarget, normalizedAll)
  } else if (targetType === ATTRIBUTE_TYPES.CONCEPT ||
             targetType === ATTRIBUTE_TYPES.PERSON ||
             targetType === ATTRIBUTE_TYPES.FEATURE ||
             targetType === ATTRIBUTE_TYPES.MEANING ||
             targetType === ATTRIBUTE_TYPES.TECHNOLOGY ||
             targetType === ATTRIBUTE_TYPES.EVENT) {
    return generateConceptQuiz(normalizedTarget, normalizedAll)
  } else {
    // 其他类型：尝试找同类型干扰项，找不到则用通用策略
    return generateGenericQuiz(normalizedTarget, normalizedAll, targetType)
  }
}

// ==================== 时间类反推干扰项生成 ====================

/**
 * 从字符串中提取所有数字
 * @param {string} str - 输入字符串
 * @returns {Array} 数字数组，每个元素 { value, start, end, original }
 */
function extractNumbers(str) {
  var results = []
  var regex = /\d+/g
  var match
  while ((match = regex.exec(str)) !== null) {
    results.push({
      value: parseInt(match[0]),
      start: match.index,
      end: match.index + match[0].length,
      original: match[0]
    })
  }
  return results
}

/**
 * 数字位交换变换
 * "170" -> "071" -> "71" -> "56"（简单变换示例）
 * 实际策略：将数字的各位重新排列，生成一个不同的数字
 * @param {number} num - 原始数字
 * @returns {number} 变换后的数字
 */
function digitSwap(num) {
  var str = String(num)
  if (str.length <= 1) return num + 10

  // 将数字各位打乱
  var digits = str.split('')
  var shuffled = shuffleArray(digits)

  // 确保结果与原数字不同
  var result = parseInt(shuffled.join(''))
  if (result === num && digits.length > 1) {
    // 如果碰巧相同，交换前两位
    if (digits.length >= 2) {
      var temp = digits[0]
      digits[0] = digits[1]
      digits[1] = temp
      result = parseInt(digits.join(''))
    }
  }

  // 确保结果为正数且合理
  if (result <= 0) return num + 10
  return result
}

/**
 * 生成时间类干扰项（核心：通过正确答案反推）
 *
 * 策略：
 * 1. "距今约X万年" 格式 → 缩放/偏移/数字位交换
 * 2. "距今约X万—Y万年" 范围格式 → 整体缩放/偏移
 * 3. "XXXX年..." 带年份的描述 → 只改数字部分
 * 4. "XXXX年" 纯年份 → 数字变换
 *
 * @param {string} correctAnswer - 正确答案文本
 * @returns {Array} 干扰项数组（最多3个）
 */
function generateTimeDistractors(correctAnswer) {
  var distractors = []

  // 策略1：处理 "距今约X万—Y万年" 范围格式
  var rangeMatch = correctAnswer.match(/距今约(\d+)万[—\-](\d+)万年/)
  if (rangeMatch) {
    var num1 = parseInt(rangeMatch[1])
    var num2 = parseInt(rangeMatch[2])

    // 乘2
    distractors.push(correctAnswer.replace(
      /距今约\d+万[—\-]\d+万年/,
      '距今约' + (num1 * 2) + '万—' + (num2 * 2) + '万年'
    ))

    // 除2
    if (num1 >= 2 && num2 >= 2) {
      distractors.push(correctAnswer.replace(
        /距今约\d+万[—\-]\d+万年/,
        '距今约' + Math.floor(num1 / 2) + '万—' + Math.floor(num2 / 2) + '万年'
      ))
    }

    // 偏移
    var offset1 = num1 + 50
    var offset2 = num2 + 50
    distractors.push(correctAnswer.replace(
      /距今约\d+万[—\-]\d+万年/,
      '距今约' + offset1 + '万—' + offset2 + '万年'
    ))

    // 去重并返回
    return deduplicateDistractors(distractors, correctAnswer).slice(0, 3)
  }

  // 策略2：处理 "距今约X万年" 格式
  var singleMatch = correctAnswer.match(/距今约(\d+)万年/)
  if (singleMatch) {
    var num = parseInt(singleMatch[1])

    // 缩小10倍
    if (num >= 10) {
      distractors.push(correctAnswer.replace(
        /距今约\d+万年/,
        '距今约' + Math.floor(num / 10) + '万年'
      ))
    }

    // 放大10倍
    distractors.push(correctAnswer.replace(
      /距今约\d+万年/,
      '距今约' + (num * 10) + '万年'
    ))

    // 偏移-50
    if (num > 50) {
      distractors.push(correctAnswer.replace(
        /距今约\d+万年/,
        '距今约' + (num - 50) + '万年'
      ))
    }

    // 偏移+50
    distractors.push(correctAnswer.replace(
      /距今约\d+万年/,
      '距今约' + (num + 50) + '万年'
    ))

    // 数字位交换
    var swapped = digitSwap(num)
    distractors.push(correctAnswer.replace(
      /距今约\d+万年/,
      '距今约' + swapped + '万年'
    ))

    // 去重并返回
    return deduplicateDistractors(distractors, correctAnswer).slice(0, 3)
  }

  // 策略3：处理 "XXXX年" 纯年份格式（4位数字 + 年）
  var pureYearMatch = correctAnswer.match(/^(\d{3,4})年$/)
  if (pureYearMatch) {
    var year = parseInt(pureYearMatch[1])

    // 数字位交换
    var yearSwapped = digitSwap(year)
    distractors.push(yearSwapped + '年')

    // +10
    distractors.push((year + 10) + '年')

    // -10
    if (year > 10) {
      distractors.push((year - 10) + '年')
    }

    // -100
    if (year > 100) {
      distractors.push((year - 100) + '年')
    }

    // +100
    distractors.push((year + 100) + '年')

    // +1
    distractors.push((year + 1) + '年')

    // -1
    if (year > 1) {
      distractors.push((year - 1) + '年')
    }

    // 去重并返回
    return deduplicateDistractors(distractors, correctAnswer).slice(0, 3)
  }

  // 策略4：处理包含年份的描述文本（如 "1929年裴文中发现第一个北京人头盖骨化石"）
  var descYearMatch = correctAnswer.match(/(\d{3,4})年/)
  if (descYearMatch) {
    var descYear = parseInt(descYearMatch[1])
    var yearStr = descYearMatch[0]

    // -10
    if (descYear > 10) {
      distractors.push(correctAnswer.replace(yearStr, (descYear - 10) + '年'))
    }

    // +10
    distractors.push(correctAnswer.replace(yearStr, (descYear + 10) + '年'))

    // -20
    if (descYear > 20) {
      distractors.push(correctAnswer.replace(yearStr, (descYear - 20) + '年'))
    }

    // +20
    distractors.push(correctAnswer.replace(yearStr, (descYear + 20) + '年'))

    // -100
    if (descYear > 100) {
      distractors.push(correctAnswer.replace(yearStr, (descYear - 100) + '年'))
    }

    // 数字位交换
    var descSwapped = digitSwap(descYear)
    distractors.push(correctAnswer.replace(yearStr, descSwapped + '年'))

    // 去重并返回
    return deduplicateDistractors(distractors, correctAnswer).slice(0, 3)
  }

  // 策略5：处理 "距今约X年" 格式（不带"万"）
  var plainYearsMatch = correctAnswer.match(/距今约(\d+)年/)
  if (plainYearsMatch) {
    var plainNum = parseInt(plainYearsMatch[1])

    // 缩小10倍
    if (plainNum >= 10) {
      distractors.push(correctAnswer.replace(
        /距今约\d+年/,
        '距今约' + Math.floor(plainNum / 10) + '年'
      ))
    }

    // 放大10倍
    distractors.push(correctAnswer.replace(
      /距今约\d+年/,
      '距今约' + (plainNum * 10) + '年'
    ))

    // 偏移
    distractors.push(correctAnswer.replace(
      /距今约\d+年/,
      '距今约' + (plainNum + Math.floor(plainNum * 0.3)) + '年'
    ))

    // 数字位交换
    var plainSwapped = digitSwap(plainNum)
    distractors.push(correctAnswer.replace(
      /距今约\d+年/,
      '距今约' + plainSwapped + '年'
    ))

    // 去重并返回
    return deduplicateDistractors(distractors, correctAnswer).slice(0, 3)
  }

  // 策略6：处理 "约公元前X年" 格式
  var aboutBcMatch = correctAnswer.match(/约?公元前(\d+)年/)
  if (aboutBcMatch) {
    var bcNum = parseInt(aboutBcMatch[1])

    // +10
    distractors.push(correctAnswer.replace(
      /约?公元前\d+年/,
      '公元前' + (bcNum + 10) + '年'
    ))

    // -10
    if (bcNum > 10) {
      distractors.push(correctAnswer.replace(
        /约?公元前\d+年/,
        '公元前' + (bcNum - 10) + '年'
      ))
    }

    // +100
    distractors.push(correctAnswer.replace(
      /约?公元前\d+年/,
      '公元前' + (bcNum + 100) + '年'
    ))

    // -100
    if (bcNum > 100) {
      distractors.push(correctAnswer.replace(
        /约?公元前\d+年/,
        '公元前' + (bcNum - 100) + '年'
      ))
    }

    // 数字位交换
    var bcSwapped = digitSwap(bcNum)
    distractors.push(correctAnswer.replace(
      /约?公元前\d+年/,
      '公元前' + bcSwapped + '年'
    ))

    // 去重并返回
    return deduplicateDistractors(distractors, correctAnswer).slice(0, 3)
  }

  // 策略7：处理 "公元X年" 格式（无前缀）
  var adMatch = correctAnswer.match(/公元(\d+)年/)
  if (adMatch) {
    var adNum = parseInt(adMatch[1])

    // +10
    distractors.push(correctAnswer.replace(
      /公元\d+年/,
      '公元' + (adNum + 10) + '年'
    ))

    // -10
    if (adNum > 10) {
      distractors.push(correctAnswer.replace(
        /公元\d+年/,
        '公元' + (adNum - 10) + '年'
      ))
    }

    // +100
    distractors.push(correctAnswer.replace(
      /公元\d+年/,
      '公元' + (adNum + 100) + '年'
    ))

    // -100
    if (adNum > 100) {
      distractors.push(correctAnswer.replace(
        /公元\d+年/,
        '公元' + (adNum - 100) + '年'
      ))
    }

    // 数字位交换
    var adSwapped = digitSwap(adNum)
    distractors.push(correctAnswer.replace(
      /公元\d+年/,
      '公元' + adSwapped + '年'
    ))

    // 去重并返回
    return deduplicateDistractors(distractors, correctAnswer).slice(0, 3)
  }

  // 策略8：处理 "约X年" 格式（有约字但无公元/公元前）
  var aboutYearMatch = correctAnswer.match(/约(\d+)年/)
  if (aboutYearMatch) {
    var aboutNum = parseInt(aboutYearMatch[1])

    // +10
    distractors.push(correctAnswer.replace(
      /约\d+年/,
      '约' + (aboutNum + 10) + '年'
    ))

    // -10
    if (aboutNum > 10) {
      distractors.push(correctAnswer.replace(
        /约\d+年/,
        '约' + (aboutNum - 10) + '年'
      ))
    }

    // +100
    distractors.push(correctAnswer.replace(
      /约\d+年/,
      '约' + (aboutNum + 100) + '年'
    ))

    // -100
    if (aboutNum > 100) {
      distractors.push(correctAnswer.replace(
        /约\d+年/,
        '约' + (aboutNum - 100) + '年'
      ))
    }

    // 数字位交换
    var aboutSwapped = digitSwap(aboutNum)
    distractors.push(correctAnswer.replace(
      /约\d+年/,
      '约' + aboutSwapped + '年'
    ))

    // 去重并返回
    return deduplicateDistractors(distractors, correctAnswer).slice(0, 3)
  }

  // 策略9：处理 "X末年/X初期" 格式（如"东汉末年"）
  var periodEndMatch = correctAnswer.match(/(.+?)(末年|初期|中期|晚期|前期|后期)/)
  if (periodEndMatch) {
    // 无法生成数字干扰项，返回空数组，由调用方补充同课其他时间类词条
    return []
  }

  // 兜底：如果以上都不匹配，尝试提取所有数字并逐个变换
  var numbers = extractNumbers(correctAnswer)
  if (numbers.length > 0) {
    // 优先变换第一个数字
    var firstNum = numbers[0]
    var candidates = []

    // 偏移+10%
    candidates.push(correctAnswer.substring(0, firstNum.start) +
      Math.round(firstNum.value * 1.1) +
      correctAnswer.substring(firstNum.end))

    // 偏移-10%
    if (firstNum.value > 10) {
      candidates.push(correctAnswer.substring(0, firstNum.start) +
        Math.round(firstNum.value * 0.9) +
        correctAnswer.substring(firstNum.end))
    }

    // 数字位交换
    var fallbackSwapped = digitSwap(firstNum.value)
    candidates.push(correctAnswer.substring(0, firstNum.start) +
      fallbackSwapped +
      correctAnswer.substring(firstNum.end))

    return deduplicateDistractors(candidates, correctAnswer).slice(0, 3)
  }

  // 最终兜底：无法反推，返回空数组
  return []
}

/**
 * 去重干扰项，排除与正确答案相同的项
 * @param {Array} distractors - 干扰项数组
 * @param {string} correctAnswer - 正确答案
 * @returns {Array} 去重后的干扰项
 */
function deduplicateDistractors(distractors, correctAnswer) {
  var seen = {}
  var result = []
  seen[correctAnswer] = true

  for (var i = 0; i < distractors.length; i++) {
    var d = distractors[i]
    if (d && !seen[d] && d !== correctAnswer) {
      seen[d] = true
      result.push(d)
    }
  }
  return result
}

// ==================== 地点类混合干扰项生成 ====================

/**
 * 地名替换映射表
 * 用于策略3：通过修改正确答案中的地名关键词生成干扰项
 */
var LOCATION_REPLACEMENTS = {
  '云南': ['陕西', '河南', '浙江', '甘肃', '贵州', '四川', '湖北', '山东'],
  '陕西': ['云南', '河南', '浙江', '甘肃', '山西', '四川'],
  '河南': ['陕西', '云南', '河北', '山东', '湖北', '山西'],
  '北京': ['陕西', '河南', '浙江', '甘肃', '河北', '山西'],
  '浙江': ['云南', '陕西', '河南', '江苏', '福建', '江西'],
  '甘肃': ['云南', '陕西', '宁夏', '青海', '新疆', '四川'],
  '河北': ['河南', '山东', '山西', '北京', '辽宁'],
  '山东': ['河南', '河北', '山西', '江苏', '安徽'],
  '山西': ['陕西', '河南', '河北', '山东'],
  '元谋': ['蓝田', '渑池', '余姚', '丁村', '马坝', '长阳'],
  '蓝田': ['元谋', '渑池', '余姚', '丁村', '马坝'],
  '渑池': ['元谋', '蓝田', '余姚', '丁村', '马坝'],
  '余姚': ['元谋', '蓝田', '渑池', '河姆渡', '马坝'],
  '周口店': ['蓝田', '公主岭', '小屯', '仰韶', '半坡'],
  '龙骨山': ['公主岭', '小屯', '虎头山', '鸡公山'],
  '公主岭': ['龙骨山', '小屯', '虎头山'],
  '小屯': ['龙骨山', '公主岭', '半坡', '仰韶'],
  '安阳': ['洛阳', '开封', '郑州', '西安', '咸阳'],
  '西安': ['安阳', '洛阳', '开封', '郑州', '南京'],
  '洛阳': ['安阳', '西安', '开封', '南京', '杭州'],
  '半坡': ['仰韶', '河姆渡', '大汶口', '龙山', '红山'],
  '仰韶': ['半坡', '河姆渡', '大汶口', '龙山', '红山'],
  '河姆渡': ['半坡', '仰韶', '大汶口', '龙山', '红山'],
  '大汶口': ['半坡', '仰韶', '河姆渡', '龙山', '红山'],
  '龙山': ['半坡', '仰韶', '河姆渡', '大汶口', '红山']
}

/**
 * 获取同课的其他地点类词条
 * @param {Object} targetPoint - 目标词条
 * @param {Array} allPoints - 所有词条
 * @returns {Array} 同课地点类词条
 */
function getSameChapterLocations(targetPoint, allPoints) {
  var results = []
  for (var i = 0; i < allPoints.length; i++) {
    var p = allPoints[i]
    if (p.id !== targetPoint.id && p.chapter === targetPoint.chapter) {
      var pType = detectAttributeType(p)
      if (pType === ATTRIBUTE_TYPES.LOCATION) {
        var def = p.definition || ''
        if (def && def !== targetPoint.definition) {
          results.push(p)
        }
      }
    }
  }
  return results
}

/**
 * 获取其他课的地点类词条
 * @param {Object} targetPoint - 目标词条
 * @param {Array} allPoints - 所有词条
 * @returns {Array} 其他课地点类词条
 */
function getOtherChapterLocations(targetPoint, allPoints) {
  var results = []
  for (var i = 0; i < allPoints.length; i++) {
    var p = allPoints[i]
    if (p.id !== targetPoint.id && p.chapter !== targetPoint.chapter) {
      var pType = detectAttributeType(p)
      if (pType === ATTRIBUTE_TYPES.LOCATION) {
        var def = p.definition || ''
        if (def && def !== targetPoint.definition) {
          results.push(p)
        }
      }
    }
  }
  return results
}

/**
 * 通过修改地名关键词生成干扰地点（策略3）
 * @param {string} correctAnswer - 正确答案（地点文本）
 * @param {number} count - 需要生成的数量
 * @returns {Array} 生成的干扰地点
 */
function generateModifiedLocations(correctAnswer, count) {
  var results = []
  var usedReplacements = {}

  for (var key in LOCATION_REPLACEMENTS) {
    if (LOCATION_REPLACEMENTS.hasOwnProperty(key)) {
      var replacements = LOCATION_REPLACEMENTS[key]

      // 检查正确答案是否包含这个关键词
      if (correctAnswer.indexOf(key) !== -1) {
        for (var j = 0; j < replacements.length; j++) {
          var replacement = replacements[j]
          var newLocation = correctAnswer.replace(key, replacement)

          // 确保替换后与原答案不同，且未被使用过
          if (newLocation !== correctAnswer && !usedReplacements[newLocation]) {
            usedReplacements[newLocation] = true
            results.push(newLocation)

            if (results.length >= count) {
              return results
            }
          }
        }
      }
    }
  }

  // 如果映射表没有匹配到，尝试通用替换策略
  if (results.length < count) {
    // 尝试替换省名
    var provinceMatch = correctAnswer.match(/(.+?)省/)
    if (provinceMatch) {
      var province = provinceMatch[1]
      var otherProvinces = ['陕西', '河南', '浙江', '甘肃', '河北', '山东', '山西', '湖北', '四川', '贵州']
      for (var k = 0; k < otherProvinces.length; k++) {
        if (otherProvinces[k] !== province) {
          var newLoc = correctAnswer.replace(province + '省', otherProvinces[k] + '省')
          if (!usedReplacements[newLoc]) {
            usedReplacements[newLoc] = true
            results.push(newLoc)
            if (results.length >= count) break
          }
        }
      }
    }
  }

  return results
}

/**
 * 生成地点类干扰项（混合策略）
 *
 * 策略1：优先从同课的其他地点类词条中选取
 * 策略2：不够时从其他课的地点类词条中选取
 * 策略3：还不够时通过修改正确答案中的地名关键词生成
 *
 * @param {Object} targetPoint - 目标词条
 * @param {Array} allPoints - 所有词条
 * @returns {Array} 干扰项数组（最多3个）
 */
function generateLocationDistractors(targetPoint, allPoints) {
  var distractors = []
  var correctAnswer = targetPoint.definition || ''

  // 策略1：从同课的其他地点类词条中选取
  var sameChapterLocs = getSameChapterLocations(targetPoint, allPoints)
  var shuffledSame = shuffleArray(sameChapterLocs)
  for (var i = 0; i < shuffledSame.length && distractors.length < 3; i++) {
    distractors.push(shuffledSame[i].definition || '')
  }

  // 策略2：不够时从其他课的地点类词条中选取
  if (distractors.length < 3) {
    var otherChapterLocs = getOtherChapterLocations(targetPoint, allPoints)
    var shuffledOther = shuffleArray(otherChapterLocs)
    for (var j = 0; j < shuffledOther.length && distractors.length < 3; j++) {
      var def = shuffledOther[j].definition || ''
      // 确保不与已有选项重复
      if (distractors.indexOf(def) === -1 && def !== correctAnswer) {
        distractors.push(def)
      }
    }
  }

  // 策略3：还不够时通过修改地名关键词生成
  if (distractors.length < 3) {
    var needed = 3 - distractors.length
    var modified = generateModifiedLocations(correctAnswer, needed)
    for (var k = 0; k < modified.length; k++) {
      if (distractors.indexOf(modified[k]) === -1 && modified[k] !== correctAnswer) {
        distractors.push(modified[k])
      }
    }
  }

  // 去重
  var uniqueDistractors = []
  for (var d = 0; d < distractors.length; d++) {
    if (uniqueDistractors.indexOf(distractors[d]) === -1) {
      uniqueDistractors.push(distractors[d])
    }
  }

  return uniqueDistractors.slice(0, 3)
}

// ==================== 各类题目生成器 ====================

/**
 * 生成时间类题目
 * 题目："元谋人发现于哪一年？" / "北京人生活在什么年代？"
 * 选项：通过正确答案的数字变换反推生成
 */
function generateTimeQuiz(targetPoint, allPoints) {
  var coreConcept = extractCoreConcept(targetPoint.term)
  var attribute = extractAttribute(targetPoint.term)
  var correctAnswer = targetPoint.definition || ''

  // 通过反推策略生成干扰项
  var distractors = generateTimeDistractors(correctAnswer)

  // 如果反推生成的干扰项不足3个，从同课其他时间类词条补充
  if (distractors.length < 3) {
    var sameTypePoints = findSameTypeDistractors(targetPoint, allPoints, ATTRIBUTE_TYPES.TIME, 3 - distractors.length)
    for (var i = 0; i < sameTypePoints.length; i++) {
      var def = sameTypePoints[i].definition || ''
      if (def && def !== correctAnswer && distractors.indexOf(def) === -1) {
        distractors.push(def)
      }
    }
  }

  // 构建选项
  var options = [correctAnswer]
  for (var j = 0; j < distractors.length; j++) {
    options.push(distractors[j])
  }

  // 如果不足4个，从同课所有词条中补充干扰项
  if (options.length < 4) {
    var sameChapterAll = []
    for (var s = 0; s < allPoints.length; s++) {
      var sp = allPoints[s]
      if (sp.id !== targetPoint.id && sp.chapter === targetPoint.chapter) {
        var spDef = sp.definition || ''
        if (spDef && spDef !== correctAnswer && options.indexOf(spDef) === -1) {
          sameChapterAll.push(spDef)
        }
      }
    }
    var extraOpts = shuffleArray(sameChapterAll)
    for (var e = 0; e < extraOpts.length && options.length < 4; e++) {
      options.push(extraOpts[e])
    }
  }

  // 如果仍不足4个，从其他课补充
  if (options.length < 4) {
    var otherChapterAll = []
    for (var o = 0; o < allPoints.length; o++) {
      var op = allPoints[o]
      if (op.id !== targetPoint.id && op.chapter !== targetPoint.chapter) {
        var opDef = op.definition || ''
        if (opDef && opDef !== correctAnswer && options.indexOf(opDef) === -1) {
          otherChapterAll.push(opDef)
        }
      }
    }
    var extraOther = shuffleArray(otherChapterAll)
    for (var p = 0; p < extraOther.length && options.length < 4; p++) {
      options.push(extraOther[p])
    }
  }

  options = options.slice(0, 4)

  // 打乱顺序
  var shuffled = shuffleArrayWithTracking(options)

  var correctIndex = -1
  for (var k = 0; k < shuffled.items.length; k++) {
    if (shuffled.items[k] === correctAnswer) {
      correctIndex = k
      break
    }
  }
  if (correctIndex === -1) correctIndex = 0

  var question = buildQuestion(coreConcept, attribute, correctAnswer, 'time')

  return {
    question: question,
    options: shuffled.items,
    correctIndex: correctIndex,
    correctAnswer: correctAnswer,
    explanation: buildExplanation(targetPoint)
  }
}

/**
 * 生成地点类题目
 * 题目："元谋人发现于哪个地点？" / "北京人遗址位于哪里？"
 * 选项：混合策略（同课地点 > 其他课地点 > 修改地名关键词）
 */
function generateLocationQuiz(targetPoint, allPoints) {
  var coreConcept = extractCoreConcept(targetPoint.term)
  var attribute = extractAttribute(targetPoint.term)
  var correctAnswer = targetPoint.definition || ''

  // 混合策略生成干扰项
  var distractors = generateLocationDistractors(targetPoint, allPoints)

  // 构建选项
  var options = [correctAnswer]
  for (var i = 0; i < distractors.length; i++) {
    options.push(distractors[i])
  }

  // 去重
  var uniqueOptions = []
  for (var u = 0; u < options.length; u++) {
    if (uniqueOptions.indexOf(options[u]) === -1) {
      uniqueOptions.push(options[u])
    }
  }
  options = uniqueOptions

  // 不足4个时从同课所有词条补充
  if (options.length < 4) {
    for (var s = 0; s < allPoints.length; s++) {
      var sp = allPoints[s]
      if (sp.id !== targetPoint.id && sp.chapter === targetPoint.chapter) {
        var spDef = sp.definition || ''
        if (spDef && spDef !== correctAnswer && options.indexOf(spDef) === -1) {
          options.push(spDef)
          if (options.length >= 4) break
        }
      }
    }
  }

  // 仍不足则从其他课补充
  if (options.length < 4) {
    for (var o = 0; o < allPoints.length; o++) {
      var op = allPoints[o]
      if (op.id !== targetPoint.id && op.chapter !== targetPoint.chapter) {
        var opDef = op.definition || ''
        if (opDef && opDef !== correctAnswer && options.indexOf(opDef) === -1) {
          options.push(opDef)
          if (options.length >= 4) break
        }
      }
    }
  }

  options = options.slice(0, 4)

  var shuffled = shuffleArrayWithTracking(options)

  var correctIndex = -1
  for (var j = 0; j < shuffled.items.length; j++) {
    if (shuffled.items[j] === correctAnswer) {
      correctIndex = j
      break
    }
  }
  if (correctIndex === -1) correctIndex = 0

  var question = buildQuestion(coreConcept, attribute, correctAnswer, 'location')

  return {
    question: question,
    options: shuffled.items,
    correctIndex: correctIndex,
    correctAnswer: correctAnswer,
    explanation: buildExplanation(targetPoint)
  }
}

/**
 * 生成概念/人物类题目
 * 题目："我国境内目前已确认的最早的古人类是？"
 * 选项：同课的其他概念/人物（保持不变）
 */
function getSubjectName(bookId) {
  if (!bookId) return '历史'
  if (bookId.indexOf('history') === 0) return '历史'
  if (bookId.indexOf('morality') === 0) return '道德与法治'
  if (bookId.indexOf('geography') === 0) return '地理'
  if (bookId.indexOf('biology') === 0) return '生物'
  if (bookId.indexOf('chemistry') === 0) return '化学'
  return '历史'
}

function generateConceptQuiz(targetPoint, allPoints) {
  var correctAnswer = targetPoint.term || ''
  var description = targetPoint.definition || ''
  var subjectName = getSubjectName(targetPoint.bookId)

  var sameChapter = []
  for (var i = 0; i < allPoints.length; i++) {
    var p = allPoints[i]
    if (p.id !== targetPoint.id && p.chapter === targetPoint.chapter) {
      var pType = detectAttributeType(p)
      if (pType === ATTRIBUTE_TYPES.CONCEPT || pType === ATTRIBUTE_TYPES.PERSON || pType === ATTRIBUTE_TYPES.OTHER) {
        sameChapter.push(p)
      }
    }
  }

  var shuffledDistractors = shuffleArray(sameChapter).slice(0, 3)

  var options = [correctAnswer]
  for (var j = 0; j < shuffledDistractors.length; j++) {
    var dTerm = shuffledDistractors[j].term || ''
    if (dTerm && dTerm !== correctAnswer && options.indexOf(dTerm) === -1) {
      options.push(dTerm)
    }
  }

  // 不足4个时从同课所有词条补充
  if (options.length < 4) {
    for (var s = 0; s < allPoints.length; s++) {
      var sp = allPoints[s]
      if (sp.id !== targetPoint.id && sp.chapter === targetPoint.chapter) {
        var spTerm = sp.term || ''
        if (spTerm && spTerm !== correctAnswer && options.indexOf(spTerm) === -1) {
          options.push(spTerm)
          if (options.length >= 4) break
        }
      }
    }
  }

  // 仍不足则从其他课补充
  if (options.length < 4) {
    for (var o = 0; o < allPoints.length; o++) {
      var op = allPoints[o]
      if (op.id !== targetPoint.id && op.chapter !== targetPoint.chapter) {
        var opTerm = op.term || ''
        if (opTerm && opTerm !== correctAnswer && options.indexOf(opTerm) === -1) {
          options.push(opTerm)
          if (options.length >= 4) break
        }
      }
    }
  }

  options = options.slice(0, 4)

  var shuffled = shuffleArrayWithTracking(options)

  var correctIndex = -1
  for (var k = 0; k < shuffled.items.length; k++) {
    if (shuffled.items[k] === correctAnswer) {
      correctIndex = k
      break
    }
  }
  if (correctIndex === -1) correctIndex = 0

  return {
    question: '以下描述对应的' + subjectName + '概念是？\n\n"' + description + '"',
    options: shuffled.items,
    correctIndex: correctIndex,
    correctAnswer: correctAnswer,
    explanation: buildExplanation(targetPoint)
  }
}

/**
 * 通用题目生成器（其他类型）
 * 使用反推策略：优先通过数字变换生成干扰项，不够时从同类型词条补充
 */
function generateGenericQuiz(targetPoint, allPoints, targetType) {
  var coreConcept = extractCoreConcept(targetPoint.term)
  var attribute = extractAttribute(targetPoint.term)
  var correctAnswer = targetPoint.definition || ''

  var distractors = []

  // 如果答案中包含数字，尝试反推策略
  if (/\d/.test(correctAnswer)) {
    distractors = generateTimeDistractors(correctAnswer)
  }

  // 如果反推不够，尝试找同类型干扰项
  if (distractors.length < 3) {
    var sameType = findSameTypeDistractors(targetPoint, allPoints, targetType, 3 - distractors.length)
    for (var i = 0; i < sameType.length; i++) {
      var def = sameType[i].definition || ''
      if (def && def !== correctAnswer && distractors.indexOf(def) === -1) {
        distractors.push(def)
      }
    }
  }

  // 如果同类型不够，找同课的
  if (distractors.length < 3) {
    var sameChapter = []
    for (var j = 0; j < allPoints.length; j++) {
      var p = allPoints[j]
      if (p.id !== targetPoint.id && p.chapter === targetPoint.chapter) {
        sameChapter.push(p)
      }
    }
    var extra = shuffleArray(sameChapter).slice(0, 3 - distractors.length)
    for (var k = 0; k < extra.length; k++) {
      var extraDef = extra[k].definition || ''
      if (extraDef && extraDef !== correctAnswer && distractors.indexOf(extraDef) === -1) {
        distractors.push(extraDef)
      }
    }
  }

  // 构建选项
  var options = [correctAnswer]
  for (var m = 0; m < distractors.length; m++) {
    options.push(distractors[m])
  }

  // 不足4个时从其他课补充
  if (options.length < 4) {
    for (var oo = 0; oo < allPoints.length; oo++) {
      var oop = allPoints[oo]
      if (oop.id !== targetPoint.id && oop.chapter !== targetPoint.chapter) {
        var oopDef = oop.definition || ''
        if (oopDef && oopDef !== correctAnswer && options.indexOf(oopDef) === -1) {
          options.push(oopDef)
          if (options.length >= 4) break
        }
      }
    }
  }

  options = options.slice(0, 4)

  var shuffled = shuffleArrayWithTracking(options)

  var correctIndex = -1
  for (var n = 0; n < shuffled.items.length; n++) {
    if (shuffled.items[n] === correctAnswer) {
      correctIndex = n
      break
    }
  }
  if (correctIndex === -1) correctIndex = 0

  var question = buildQuestion(coreConcept, attribute, correctAnswer, 'generic')

  return {
    question: question,
    options: shuffled.items,
    correctIndex: correctIndex,
    correctAnswer: correctAnswer,
    explanation: buildExplanation(targetPoint)
  }
}

// ==================== 辅助函数 ====================

/**
 * 找同类型的干扰项
 * @param {Object} targetPoint - 目标词条
 * @param {Array} allPoints - 所有词条
 * @param {string} targetType - 目标类型
 * @param {number} count - 需要数量
 * @returns {Array} 干扰项词条数组
 */
function findSameTypeDistractors(targetPoint, allPoints, targetType, count) {
  var candidates = []

  for (var i = 0; i < allPoints.length; i++) {
    var p = allPoints[i]
    if (p.id === targetPoint.id) continue

    var pType = detectAttributeType(p)
    if (pType === targetType) {
      // 确保 definition 不为空且与正确答案不同
      var def = p.definition || ''
      if (def && def !== targetPoint.definition) {
        candidates.push(p)
      }
    }
  }

  // 打乱并取指定数量
  return shuffleArray(candidates).slice(0, count)
}

/**
 * 构建问题文本
 */
function buildQuestion(coreConcept, attribute, correctAnswer, questionType) {
  if (questionType === 'time') {
    if (attribute.indexOf('发现时间') !== -1) {
      return '「' + coreConcept + '」的发现时间是？'
    } else if (attribute.indexOf('生活年代') !== -1 || attribute.indexOf('年代') !== -1) {
      return '「' + coreConcept + '」生活在什么年代？'
    } else {
      return '「' + coreConcept + '」的' + attribute + '是？'
    }
  } else if (questionType === 'location') {
    if (attribute.indexOf('发现地点') !== -1) {
      return '「' + coreConcept + '」的发现地点是？'
    } else if (attribute.indexOf('地点') !== -1 || attribute.indexOf('位置') !== -1) {
      return '「' + coreConcept + '」位于哪里？'
    } else {
      return '「' + coreConcept + '」的' + attribute + '是？'
    }
  } else {
    return '「' + coreConcept + '」的' + attribute + '是？'
  }
}

/**
 * 构建解析文本
 */
function buildExplanation(targetPoint) {
  var text = '【' + (targetPoint.term || '') + '】\n'
  text += (targetPoint.definition || '') || (targetPoint.keyPoints && targetPoint.keyPoints[0]) || ''
  if (targetPoint.example) {
    text += '\n\n例证：' + targetPoint.example
  }
  return text
}

/**
 * 统一词条数据格式
 */
function normalizePoint(point) {
  if (!point) return null

  if (point.term && point.definition) {
    return point
  }

  if (point.wordData) {
    return {
      id: point.id,
      bookId: point.bookId,
      chapter: point.chapter,
      term: point.wordData.term || point.title || '',
      definition: point.wordData.definition || (point.keyPoints && point.keyPoints[0]) || '',
      example: point.wordData.example || point.example || '',
      tags: point.wordData.tags || point.tags || [],
      difficulty: point.wordData.difficulty || point.difficulty || 1
    }
  }

  return {
    id: point.id,
    bookId: point.bookId,
    chapter: point.chapter,
    term: point.title || point.term || '',
    definition: (point.keyPoints && point.keyPoints[0]) || point.definition || '',
    example: (point.keyPoints && point.keyPoints[1]) || point.example || '',
    tags: point.tags || [],
    difficulty: point.difficulty || 1
  }
}

/**
 * 打乱数组（Fisher-Yates算法）
 */
function shuffleArray(array) {
  var arr = array.slice()
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1))
    var temp = arr[i]
    arr[i] = arr[j]
    arr[j] = temp
  }
  return arr
}

/**
 * 打乱数组并追踪原索引
 */
function shuffleArrayWithTracking(array) {
  var arr = array.slice()
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1))
    var temp = arr[i]
    arr[i] = arr[j]
    arr[j] = temp
  }
  return { items: arr }
}

// ==================== 判断题生成器（保留） ====================

/**
 * 生成"判断题"模式的测试
 */
export function generateTrueFalseQuiz(targetPoint) {
  var isTrue = Math.random() > 0.5
  var statement

  if (isTrue) {
    statement = (targetPoint.definition || '') || (targetPoint.keyPoints && targetPoint.keyPoints[0]) || ''
  } else {
    statement = generateFalseStatement(targetPoint)
  }

  return {
    question: '以下关于「' + (targetPoint.term || '') + '」的描述是否正确？',
    statement: statement,
    isTrue: isTrue,
    explanation: buildExplanation(targetPoint)
  }
}

/**
 * 生成一个故意错误的陈述（用于判断题）
 */
function generateFalseStatement(point) {
  var original = (point.definition || '') || (point.keyPoints && point.keyPoints[0]) || ''
  var falseStmt = original

  // 尝试替换年份（加/减100年）
  var yearMatches = original.match(/(\d{3,4})年/)
  if (yearMatches) {
    var year = parseInt(yearMatches[1])
    var wrongYear = year + (Math.random() > 0.5 ? 100 : -100)
    falseStmt = falseStmt.replace(yearMatches[0], wrongYear + '年')
    return falseStmt
  }

  // 尝试替换"最早"等绝对词
  if (original.indexOf('最早') !== -1) {
    return original.replace('最早', '较晚')
  }
  if (original.indexOf('第一') !== -1) {
    return original.replace('第一', '第二')
  }

  // 默认：添加否定词
  if (original.indexOf('是') !== -1 && original.indexOf('不是') === -1) {
    return original.replace('是', '不是')
  }

  return original + '（此描述不准确）'
}
