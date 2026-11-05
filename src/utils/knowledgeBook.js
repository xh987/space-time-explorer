/**
 * 知识词书数据模型
 * 定义词书、知识点、学习记录的数据结构
 * 参考百词斩词书模式，支持按学科、年级、版本筛选
 */

import { knowledgeCards } from './knowledgeCards'
import { knowledgeCardsMorality } from './knowledgeCardsMorality'
import { knowledgeCardsGeography } from './knowledgeCardsGeography'
import { getChapterNames, getChapterLevelNames } from './chapterConfig'
import { biologyBookEntries, chemistryBookEntries } from './chapterConfigBioChem'
import { getWordsByBookId, getBookWordCount } from './knowledgeBookWords'

// ==================== 词书定义 ====================

export const bookCategories = {
  subject: {
    history: { id: 'history', name: '历史', icon: '🏛️', color: '#8B4513' },
    morality: { id: 'morality', name: '道德与法治', icon: '⚖️', color: '#2E7D32' },
    geography: { id: 'geography', name: '地理', icon: '🌍', color: '#1E88E5' },
    biology: { id: 'biology', name: '生物', icon: '🧬', color: '#00897B' },
    chemistry: { id: 'chemistry', name: '化学', icon: '⚗️', color: '#C62828' }
  },
  grade: {
    grade7: { id: 'grade7', name: '七年级', icon: '7️⃣' },
    grade8: { id: 'grade8', name: '八年级', icon: '8️⃣' },
    grade9: { id: 'grade9', name: '九年级', icon: '9️⃣' }
  },
  volume: {
    upper: { id: 'upper', name: '上册', shortName: '上' },
    lower: { id: 'lower', name: '下册', shortName: '下' }
  },
  version: {
    renjiao: { id: 'renjiao', name: '人教版', publisher: '人民教育出版社' },
    bujian: { id: 'bujian', name: '部编版', publisher: '教育部统编' },
    zhejiao: { id: 'zhejiao', name: '浙教版', publisher: '浙江教育出版社' }
  }
}

// ==================== 词书列表 ====================

export const knowledgeBooks = [
  // 历史词书
  {
    id: 'history-7a',
    name: '七年级历史上册',
    subject: 'history',
    grade: 'grade7',
    volume: 'upper',
    version: 'bujian',
    icon: '🏛️',
    color: '#8B4513',
    description: '从远古人类到魏晋南北朝',
    totalPoints: 20,
    chapters: ['第1课', '第2课', '第3课', '第4课', '第5课', '第6课', '第7课', '第8课', '第9课', '第10课',
               '第11课', '第12课', '第13课', '第14课', '第15课', '第16课', '第17课', '第18课', '第19课', '第20课']
  },
  {
    id: 'history-7b',
    name: '七年级历史下册',
    subject: 'history',
    grade: 'grade7',
    volume: 'lower',
    version: 'bujian',
    icon: '🏛️',
    color: '#8B4513',
    description: '从隋唐到明清',
    totalPoints: 20,
    chapters: ['第21课', '第22课', '第23课', '第24课', '第25课', '第26课', '第27课', '第28课', '第29课', '第30课',
               '第31课', '第32课', '第33课', '第34课', '第35课', '第36课', '第37课', '第38课', '第39课', '第40课']
  },
  {
    id: 'history-8a',
    name: '八年级历史上册',
    subject: 'history',
    grade: 'grade8',
    volume: 'upper',
    version: 'bujian',
    icon: '🏛️',
    color: '#8B4513',
    description: '中国近现代史',
    totalPoints: 20,
    chapters: ['第41课', '第42课', '第43课', '第44课', '第45课', '第46课', '第47课', '第48课', '第49课', '第50课',
               '第51课', '第52课', '第53课', '第54课', '第55课', '第56课', '第57课', '第58课', '第59课', '第60课']
  },
  {
    id: 'history-8b',
    name: '八年级历史下册',
    subject: 'history',
    grade: 'grade8',
    volume: 'lower',
    version: 'bujian',
    icon: '🏛️',
    color: '#8B4513',
    description: '中国特色社会主义新时代',
    totalPoints: 20,
    chapters: ['第61课', '第62课', '第63课', '第64课', '第65课', '第66课', '第67课', '第68课', '第69课', '第70课',
               '第71课', '第72课', '第73课', '第74课', '第75课', '第76课', '第77课', '第78课', '第79课', '第80课']
  },
  {
    id: 'world-history-9a',
    name: '九年级世界历史上册',
    subject: 'history',
    grade: 'grade9',
    volume: 'upper',
    version: 'bujian',
    icon: '🌍',
    color: '#8B4513',
    description: '古代文明 → 工业革命与马克思主义',
    totalPoints: 21,
    chapters: ['第81课', '第82课', '第83课', '第84课', '第85课', '第86课', '第87课', '第88课', '第89课', '第90课',
               '第91课', '第92课', '第93课', '第94课', '第95课', '第96课', '第97课', '第98课', '第99课', '第100课',
               '第101课']
  },
  {
    id: 'world-history-9b',
    name: '九年级世界历史下册',
    subject: 'history',
    grade: 'grade9',
    volume: 'lower',
    version: 'bujian',
    icon: '🌐',
    color: '#8B4513',
    description: '殖民地斗争 → 和平发展的世界',
    totalPoints: 22,
    chapters: ['第102课', '第103课', '第104课', '第105课', '第106课', '第107课', '第108课', '第109课', '第110课', '第111课',
               '第112课', '第113课', '第114课', '第115课', '第116课', '第117课', '第118课', '第119课', '第120课', '第121课',
               '第122课', '第123课']
  },
  // 道法词书
  {
    id: 'morality-7a',
    name: '七年级道德与法治上册',
    subject: 'morality',
    grade: 'grade7',
    volume: 'upper',
    version: 'bujian',
    icon: '⚖️',
    color: '#2E7D32',
    description: '成长的节拍与友谊的天空',
    totalPoints: 13,
    chapters: ['第1课', '第2课', '第3课', '第4课', '第5课', '第6课', '第7课', '第8课', '第9课', '第10课',
               '第11课', '第12课', '第13课']
  },
  {
    id: 'morality-7b',
    name: '七年级道德与法治下册',
    subject: 'morality',
    grade: 'grade7',
    volume: 'lower',
    version: 'bujian',
    icon: '⚖️',
    color: '#2E7D32',
    description: '青春时光与法治天地',
    totalPoints: 11,
    chapters: ['第14课', '第15课', '第16课', '第17课', '第18课', '第19课', '第20课', '第21课', '第22课', '第23课', '第24课']
  },
  {
    id: 'morality-8a',
    name: '八年级道德与法治上册',
    subject: 'morality',
    grade: 'grade8',
    volume: 'upper',
    version: 'bujian',
    icon: '⚖️',
    color: '#2E7D32',
    description: '走进社会生活 维护国家利益',
    totalPoints: 12,
    chapters: ['第25课', '第26课', '第27课', '第28课', '第29课', '第30课', '第31课', '第32课', '第33课', '第34课',
               '第35课', '第36课']
  },
  {
    id: 'morality-8b',
    name: '八年级道德与法治下册',
    subject: 'morality',
    grade: 'grade8',
    volume: 'lower',
    version: 'bujian',
    icon: '⚖️',
    color: '#2E7D32',
    description: '坚持宪法至上 建设法治中国',
    totalPoints: 14,
    chapters: ['第37课', '第38课', '第39课', '第40课', '第41课', '第42课', '第43课', '第44课', '第45课', '第46课',
               '第47课', '第48课', '第49课', '第50课']
  },
  {
    id: 'morality-9a',
    name: '九年级道德与法治上册',
    subject: 'morality',
    grade: 'grade9',
    volume: 'upper',
    version: 'bujian',
    icon: '⚖️',
    color: '#2E7D32',
    description: '富强与创新 和谐与梦想',
    totalPoints: 8,
    chapters: ['第51课', '第52课', '第53课', '第54课', '第55课', '第56课', '第57课', '第58课']
  },
  {
    id: 'morality-9b',
    name: '九年级道德与法治下册',
    subject: 'morality',
    grade: 'grade9',
    volume: 'lower',
    version: 'bujian',
    icon: '⚖️',
    color: '#2E7D32',
    description: '我们共同的世界 走向未来的少年',
    totalPoints: 7,
    chapters: ['第59课', '第60课', '第61课', '第62课', '第63课', '第64课', '第65课']
  },
  // 地理词书
  {
    id: 'geography-7a',
    name: '七年级地理上册',
    subject: 'geography',
    grade: 'grade7',
    volume: 'upper',
    version: 'renjiao',
    icon: '🌍',
    color: '#1E88E5',
    description: '地球与地图、世界地理',
    totalPoints: 17,
    chapters: ['第1课', '第2课', '第3课', '第4课', '第5课', '第6课', '第7课', '第8课', '第9课', '第10课',
               '第11课', '第12课', '第13课', '第14课', '第15课', '第16课', '第17课']
  },
  {
    id: 'geography-7b',
    name: '七年级地理下册',
    subject: 'geography',
    grade: 'grade7',
    volume: 'lower',
    version: 'renjiao',
    icon: '🌍',
    color: '#1E88E5',
    description: '世界区域地理概览',
    totalPoints: 8,
    chapters: ['第18课', '第19课', '第20课', '第21课', '第22课', '第23课', '第24课', '第25课']
  },
  {
    id: 'geography-8a',
    name: '八年级地理上册',
    subject: 'geography',
    grade: 'grade8',
    volume: 'upper',
    version: 'renjiao',
    icon: '🌍',
    color: '#1E88E5',
    description: '从世界看中国到建设美丽中国',
    totalPoints: 15,
    chapters: ['第41课', '第42课', '第43课', '第44课', '第45课', '第46课', '第47课', '第48课', '第49课', '第50课',
               '第51课', '第52课', '第53课', '第54课', '第55课']
  },
  {
    id: 'geography-8b',
    name: '八年级地理下册',
    subject: 'geography',
    grade: 'grade8',
    volume: 'lower',
    version: 'renjiao',
    icon: '🌍',
    color: '#1E88E5',
    description: '四大地理区域与中国在世界中',
    totalPoints: 14,
    chapters: ['第61课', '第62课', '第63课', '第64课', '第65课', '第66课', '第67课', '第68课', '第69课', '第70课',
               '第71课', '第72课', '第73课', '第74课']
  },
  // 生物 / 化学词书（浙教版科学拆分，生物 5 册 33 节、化学 4 册 16 节；由 chapterConfigBioChem.js 生成）
  ...biologyBookEntries,
  ...chemistryBookEntries
]

// ==================== 知识点数据映射 ====================

const knowledgeCardMap = {
  history: knowledgeCards,
  morality: knowledgeCardsMorality,
  geography: knowledgeCardsGeography
}

// ==================== 获取词书知识点（细分词条） ====================

export function getBookKnowledgePoints(bookId) {
  // 获取词书信息以确定学科
  var book = knowledgeBooks.find(function(b) { return b.id === bookId })
  var subject = book ? book.subject : ''

  // 优先使用细分词条数据
  var words = getWordsByBookId(bookId)
  if (words.length > 0) {
    return words.map(function(w) {
      return {
        id: w.id,
        bookId: w.bookId,
        chapter: w.chapter,
        title: w.term,
        period: w.chapterTitle,
        keyPoints: [w.definition, w.example].filter(Boolean),
        summary: w.definition + '。' + (w.example || ''),
        tags: w.tags || [],
        difficulty: w.difficulty || 1,
        subject: subject,
        // 保留原始词条数据供学习页使用
        wordData: w
      }
    })
  }

  // 回退到旧的知识图卡数据（兼容尚未细分的词书）
  if (!book) return []

  var cards = knowledgeCardMap[book.subject]
  if (!cards) return []

  var points = []
  book.chapters.forEach(function(chapter, index) {
    var card = cards[chapter]
    if (card) {
      points.push({
        id: bookId + '-' + chapter,
        bookId: bookId,
        chapter: chapter,
        title: card.title,
        period: card.period,
        keyPoints: card.keyPoints,
        summary: card.summary,
        order: index + 1,
        difficulty: 1,
        subject: subject
      })
    }
  })

  return points
}

// ==================== 获取词书实际词数（细分词条数） ====================

export function getBookActualWordCount(bookId) {
  const count = getBookWordCount(bookId)
  if (count > 0) return count

  // 回退到旧数据
  const book = knowledgeBooks.find(b => b.id === bookId)
  return book ? book.totalPoints : 0
}

// ==================== 获取用户词书进度 ====================

export function getBookProgress(bookId, learnedPoints = []) {
  // 使用细分后的实际词数
  const total = getBookActualWordCount(bookId)
  const learned = learnedPoints.filter(p => p.bookId === bookId).length

  return {
    total,
    learned,
    percentage: total > 0 ? Math.round((learned / total) * 100) : 0
  }
}

// ==================== 筛选词书 ====================

export function filterBooks(filters = {}) {
  return knowledgeBooks.filter(book => {
    if (filters.subject && book.subject !== filters.subject) return false
    if (filters.grade && book.grade !== filters.grade) return false
    if (filters.volume && book.volume !== filters.volume) return false
    if (filters.version && book.version !== filters.version) return false
    return true
  })
}

// ==================== 获取推荐词书 ====================

export function getRecommendedBooks(userGrade = 'grade7') {
  return knowledgeBooks.filter(book => book.grade === userGrade).slice(0, 3)
}

// ==================== 错题词书ID ====================

export const MISTAKE_BOOK_ID = 'mistake-book'

export function getMistakeBook() {
  return {
    id: MISTAKE_BOOK_ID,
    name: '错题本',
    subject: 'all',
    grade: 'all',
    volume: 'all',
    version: 'all',
    icon: '📝',
    color: '#E53935',
    description: '收录所有答错的知识点',
    totalPoints: 0, // 动态计算
    isMistakeBook: true
  }
}
