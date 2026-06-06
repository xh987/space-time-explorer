/**
 * 题库加载与筛选工具模块 - uni-app 版本
 * 支持多册题库（七年级上册 + 七年级下册）
 */

// 直接 import JSON 数据
import questionDataUpper from '../data/history-grade7-complete.json'
import questionDataLower from '../data/history-grade7-lower.json'

// 题库缓存
let questionCache = null

/**
 * 从JSON文件加载全部题目（上下册合并）
 * 七下题库的 tags 从 "第X课" 映射为 "第(X+20)课" 以区分上下册
 */
export async function loadAllQuestions() {
  if (questionCache) return questionCache

  try {
    const upper = Array.isArray(questionDataUpper) ? questionDataUpper : []
    const lower = Array.isArray(questionDataLower) ? questionDataLower : []

    // 将七下题库的章节tag映射为第21-40课，避免与七上冲突
    const mappedLower = lower.map(q => {
      if (q.tags) {
        const newTags = q.tags.map(tag => {
          const match = tag.match(/^第(\d+)课$/)
          if (match) {
            return `第${parseInt(match[1]) + 20}课`
          }
          return tag
        })
        return { ...q, tags: newTags }
      }
      return q
    })

    questionCache = [...upper, ...mappedLower]
    return questionCache
  } catch (error) {
    console.error('加载题库失败:', error)
    return []
  }
}

/**
 * 根据条件筛选题目
 */
export function filterQuestions(questions, options = {}) {
  let filtered = [...questions]

  if (options.chapter) {
    filtered = filtered.filter(q =>
      q.tags && q.tags.includes(options.chapter)
    )
  }

  if (options.difficulty) {
    filtered = filtered.filter(q => q.difficulty === options.difficulty)
  }

  if (options.type) {
    filtered = filtered.filter(q => q.type === options.type)
  }

  if (options.shuffle !== false) {
    filtered = shuffleArray(filtered)
  }

  if (options.count && options.count > 0) {
    filtered = filtered.slice(0, options.count)
  }

  return filtered
}

/**
 * 获取所有章节列表
 */
export function getChapterList(questions) {
  const chapterMap = new Map()

  questions.forEach(q => {
    if (!q.tags) return
    const chapterTag = q.tags.find(t => t.startsWith('第') && t.includes('课'))
    if (chapterTag && !chapterMap.has(chapterTag)) {
      chapterMap.set(chapterTag, { tag: chapterTag, count: 0 })
    }
    if (chapterTag) {
      chapterMap.get(chapterTag).count++
    }
  })

  return Array.from(chapterMap.values())
}

// ==================== 册别配置 ====================

export const volumeConfig = {
  upper: {
    id: 'upper',
    name: '七年级上册',
    shortName: '七上',
    chapterRange: [1, 20],
    prefix: '' // 关卡ID前缀，上册无前缀保持兼容
  },
  lower: {
    id: 'lower',
    name: '七年级下册',
    shortName: '七下',
    chapterRange: [21, 40], // 下册第1课映射为21-40
    prefix: 'L' // 关卡ID前缀，如 L21-1
  }
}

export const chapterNames = {
  // ===== 七年级上册（第1-20课）=====
  '第1课': '远古时期的人类活动',
  '第2课': '原始农业与史前社会',
  '第3课': '中华文明的起源',
  '第4课': '夏商西周王朝的更替',
  '第5课': '动荡变化中的春秋时期',
  '第6课': '战国时期的社会变革',
  '第7课': '百家争鸣',
  '第8课': '夏商周时期的科技与文化',
  '第9课': '秦统一中国',
  '第10课': '秦末农民大起义',
  '第11课': '西汉建立和文景之治',
  '第12课': '大一统王朝的巩固',
  '第13课': '东汉的兴衰',
  '第14课': '丝绸之路的开通与经营西域',
  '第15课': '秦汉时期的科技与文化',
  '第16课': '三国鼎立',
  '第17课': '西晋的短暂统一和北方各族的内迁',
  '第18课': '东晋南朝政治和江南地区开发',
  '第19课': '北朝政治和北方民族大交融',
  '第20课': '三国两晋南北朝时期的科技与文化',
  // ===== 七年级下册（第21-40课，映射自下册第1-20课）=====
  '第21课': '隋朝统一与灭亡',
  '第22课': '唐朝的建立与"贞观之治"',
  '第23课': '"开元盛世"与唐朝经济的繁荣',
  '第24课': '安史之乱与唐朝衰亡',
  '第25课': '隋唐时期的民族交往与交融',
  '第26课': '隋唐时期的中外交流',
  '第27课': '隋唐时期的科技与文化',
  '第28课': '北宋的政治',
  '第29课': '辽宋夏金元时期的政权更替',
  '第30课': '元朝的统治',
  '第31课': '辽宋夏金元时期的经济',
  '第32课': '辽宋夏金元时期的科技与文化',
  '第33课': '辽宋夏金元时期的对外交流',
  '第34课': '明朝的建立与统治',
  '第35课': '明朝的对外关系',
  '第36课': '明朝的灭亡和清朝的建立',
  '第37课': '清朝的边疆治理',
  '第38课': '清朝君主专制的强化',
  '第39课': '明清时期社会经济的发展',
  '第40课': '明清时期的科技与文化'
}

export const chapterLevelNames = {
  // ===== 七年级上册 =====
  '第1课': ['发现北京人', '山顶洞人探秘', '远古人类大挑战'],
  '第2课': ['河姆渡之旅', '半坡遗址探秘', '农耕文明挑战'],
  '第3课': ['炎黄传说', '尧舜禹故事', '文明起源挑战'],
  '第4课': ['夏朝建立', '商周更替', '王朝兴衰挑战'],
  '第5课': ['春秋五霸', '孔子与老子', '春秋风云挑战'],
  '第6课': ['战国七雄', '商鞅变法', '战国变革挑战'],
  '第7课': ['儒家思想', '道法墨兵', '百家争鸣挑战'],
  '第8课': ['甲骨文探秘', '青铜器文明', '科技文化挑战'],
  '第9课': ['秦始皇统一', '中央集权', '大秦帝国挑战'],
  '第10课': ['陈胜吴广', '楚汉争霸', '秦末风云挑战'],
  '第11课': ['西汉建立', '休养生息', '文景之治挑战'],
  '第12课': ['汉武帝改革', '丝绸之路', '大汉盛世挑战'],
  '第13课': ['光武中兴', '外戚宦官', '东汉兴衰挑战'],
  '第14课': ['张骞通西域', '丝路贸易', '西域经营挑战'],
  '第15课': ['造纸术发明', '医学成就', '秦汉科技挑战'],
  '第16课': ['官渡之战', '赤壁之战', '三国鼎立挑战'],
  '第17课': ['西晋统一', '五胡乱华', '民族迁徙挑战'],
  '第18课': ['东晋建立', '江南开发', '南朝风云挑战'],
  '第19课': ['北魏孝文帝', '民族融合', '北朝政治挑战'],
  '第20课': ['圆周率计算', '书法艺术', '魏晋文化挑战'],
  // ===== 七年级下册 =====
  '第21课': ['隋朝建立', '大运河开通', '隋朝兴亡挑战'],
  '第22课': ['唐朝建立', '贞观之治', '大唐初兴挑战'],
  '第23课': ['开元盛世', '经济繁荣', '盛唐气象挑战'],
  '第24课': ['安史之乱', '唐朝衰亡', '盛衰转折挑战'],
  '第25课': ['文成公主', '突厥归附', '民族交融挑战'],
  '第26课': ['鉴真东渡', '玄奘西行', '中外交流挑战'],
  '第27课': ['雕版印刷', '唐诗风采', '科技文化挑战'],
  '第28课': ['陈桥兵变', '王安石变法', '北宋政治挑战'],
  '第29课': ['辽宋并立', '岳飞抗金', '政权更替挑战'],
  '第30课': ['行省制度', '边疆治理', '元朝统治挑战'],
  '第31课': ['经济重心南移', '交子诞生', '经济繁荣挑战'],
  '第32课': ['活字印刷', '宋词元曲', '科技文化挑战'],
  '第33课': ['海上丝路', '泉州港口', '对外交流挑战'],
  '第34课': ['废丞相', '八股取士', '明朝统治挑战'],
  '第35课': ['郑和下西洋', '戚继光抗倭', '对外关系挑战'],
  '第36课': ['李自成起义', '清军入关', '明清易代挑战'],
  '第37课': ['收复台湾', '驻藏大臣', '边疆治理挑战'],
  '第38课': ['军机处', '闭关政策', '专制强化挑战'],
  '第39课': ['美洲作物', '商帮兴起', '经济发展挑战'],
  '第40课': ['本草纲目', '明清小说', '科技文化挑战']
}

export const unitGroups = [
  // ===== 七年级上册 =====
  {
    name: '第一单元 史前时期',
    volume: 'upper',
    chapters: ['第1课', '第2课', '第3课']
  },
  {
    name: '第二单元 夏商周时期',
    volume: 'upper',
    chapters: ['第4课', '第5课', '第6课', '第7课', '第8课']
  },
  {
    name: '第三单元 秦汉时期',
    volume: 'upper',
    chapters: ['第9课', '第10课', '第11课', '第12课', '第13课', '第14课', '第15课']
  },
  {
    name: '第四单元 三国两晋南北朝时期',
    volume: 'upper',
    chapters: ['第16课', '第17课', '第18课', '第19课', '第20课']
  },
  // ===== 七年级下册 =====
  {
    name: '第五单元 隋唐时期',
    volume: 'lower',
    chapters: ['第21课', '第22课', '第23课', '第24课', '第25课', '第26课', '第27课']
  },
  {
    name: '第六单元 辽宋夏金元时期',
    volume: 'lower',
    chapters: ['第28课', '第29课', '第30课', '第31课', '第32课', '第33课']
  },
  {
    name: '第七单元 明清时期',
    volume: 'lower',
    chapters: ['第34课', '第35课', '第36课', '第37课', '第38课', '第39课', '第40课']
  }
]

function shuffleArray(array) {
  const arr = [...array]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export const typeNames = {
  choice: '选择题',
  fill: '填空题',
  judge: '判断题'
}

export const difficultyNames = {
  1: '简单',
  2: '中等',
  3: '困难'
}

// ==================== 闯关模式工具函数 ====================

/**
 * 判断章节是否属于下册（第21-40课）
 */
export function isLowerVolume(chapterNum) {
  return chapterNum >= 21 && chapterNum <= 40
}

/**
 * 获取章节对应的册别
 */
export function getVolumeType(chapterNum) {
  return isLowerVolume(chapterNum) ? 'lower' : 'upper'
}

export function getChapterNumber(chapterTag) {
  const match = chapterTag.match(/第(\d+)课/)
  return match ? parseInt(match[1]) : 0
}

export function parseLevelId(levelId) {
  // 支持下册前缀格式：L21-1
  const isLower = levelId.startsWith('L')
  const cleanId = isLower ? levelId.substring(1) : levelId
  const [chapter, level] = cleanId.split('-').map(Number)
  return { chapter, level, isLower }
}

export function buildLevelId(chapter, level) {
  const prefix = isLowerVolume(chapter) ? 'L' : ''
  return `${prefix}${chapter}-${level}`
}

export function getChapterLevels(chapterTag, questions) {
  const chapterQuestions = questions.filter(q =>
    q.tags && q.tags.includes(chapterTag)
  )

  const chapterNum = getChapterNumber(chapterTag)
  const totalCount = chapterQuestions.length
  const questionsPerLevel = Math.ceil(totalCount / 3)
  const customNames = chapterLevelNames[chapterTag] || ['第一关', '第二关', '第三关']

  return [1, 2, 3].map(levelNum => {
    const startIndex = (levelNum - 1) * questionsPerLevel
    const endIndex = Math.min(startIndex + questionsPerLevel, totalCount)
    const count = endIndex - startIndex

    return {
      id: buildLevelId(chapterNum, levelNum),
      chapter: chapterTag,
      chapterNum,
      levelNum,
      name: customNames[levelNum - 1] || `第${levelNum}关`,
      questionCount: count,
      isBoss: levelNum === 3,
      startIndex,
      endIndex
    }
  }).filter(l => l.questionCount > 0)
}

export function getLevelQuestions(levelId, questions) {
  const { chapter, level } = parseLevelId(levelId)
  const chapterTag = `第${chapter}课`

  const chapterQuestions = questions.filter(q =>
    q.tags && q.tags.includes(chapterTag)
  )

  const levelConfig = getChapterLevels(chapterTag, questions)
    .find(l => l.levelNum === level)

  if (!levelConfig) return []

  return chapterQuestions.slice(levelConfig.startIndex, levelConfig.endIndex)
}

export function calculateStars(correctCount, totalCount) {
  const accuracy = totalCount > 0 ? correctCount / totalCount : 0
  if (accuracy >= 0.9) return 3
  if (accuracy >= 0.7) return 2
  if (accuracy >= 0.5) return 1
  return 0
}

export function getUnlockedChapters(unlockedLevels) {
  const chapters = new Set()
  unlockedLevels.forEach(levelId => {
    const { chapter } = parseLevelId(levelId)
    chapters.add(`第${chapter}课`)
  })
  return Array.from(chapters)
}

export function filterUnlockedQuestions(questions, unlockedLevels) {
  const unlockedChapters = getUnlockedChapters(unlockedLevels)
  return questions.filter(q =>
    q.tags && q.tags.some(tag => unlockedChapters.includes(tag))
  )
}
