/**
 * 小程序端题库静态导入（H5 构建会通过条件编译排除本文件）
 *
 * H5 走 quizAssetLoader 按册下载；小程序无法运行时读取包内 JSON，
 * 因此继续在分包里静态导入，保证小程序行为与之前一致。
 */
import historyGrade7Complete from '../quizData/history-grade7-complete.js'
import historyGrade7Lower from '../quizData/history-grade7-lower.js'
import historyGrade8Upper from '../quizData/history-grade8-upper.js'
import historyGrade8Lower from '../quizData/history-grade8-lower.js'
import moralityGrade7Upper from '../quizData/morality-grade7-upper.js'
import moralityGrade7Lower from '../quizData/morality-grade7-lower.js'
import moralityGrade8Upper from '../quizData/morality-grade8-upper.js'
import moralityGrade8Lower from '../quizData/morality-grade8-lower.js'
import moralityGrade9Upper from '../quizData/morality-grade9-upper.js'
import moralityGrade9Lower from '../quizData/morality-grade9-lower.js'
import geographyGrade7Upper from '../quizData/geography-grade7-upper.js'
import geographyGrade7Lower from '../quizData/geography-grade7-lower.js'
import geographyGrade8Upper from '../quizData/geography-grade8-upper.js'
import geographyGrade8Lower from '../quizData/geography-grade8-lower.js'
import worldHistoryGrade9Upper from '../quizData/world-history-grade9-upper.js'
import worldHistoryGrade9Lower from '../quizData/world-history-grade9-lower.js'
import biologyGrade7Upper from '../quizData/biology-grade7-upper.js'
import biologyGrade7Lower from '../quizData/biology-grade7-lower.js'
import biologyGrade8Lower from '../quizData/biology-grade8-lower.js'
import biologyGrade9Upper from '../quizData/biology-grade9-upper.js'
import biologyGrade9Lower from '../quizData/biology-grade9-lower.js'
import chemistryGrade7Lower from '../quizData/chemistry-grade7-lower.js'
import chemistryGrade8Upper from '../quizData/chemistry-grade8-upper.js'
import chemistryGrade8Lower from '../quizData/chemistry-grade8-lower.js'
import chemistryGrade9Upper from '../quizData/chemistry-grade9-upper.js'

const dataMap = {
  'history-grade7-complete': historyGrade7Complete,
  'history-grade7-lower': historyGrade7Lower,
  'history-grade8-upper': historyGrade8Upper,
  'history-grade8-lower': historyGrade8Lower,
  'world-history-grade9-upper': worldHistoryGrade9Upper,
  'world-history-grade9-lower': worldHistoryGrade9Lower,
  'morality-grade7-upper': moralityGrade7Upper,
  'morality-grade7-lower': moralityGrade7Lower,
  'morality-grade8-upper': moralityGrade8Upper,
  'morality-grade8-lower': moralityGrade8Lower,
  'morality-grade9-upper': moralityGrade9Upper,
  'morality-grade9-lower': moralityGrade9Lower,
  'geography-grade7-upper': geographyGrade7Upper,
  'geography-grade7-lower': geographyGrade7Lower,
  'geography-grade8-upper': geographyGrade8Upper,
  'geography-grade8-lower': geographyGrade8Lower,
  'biology-grade7-upper': biologyGrade7Upper,
  'biology-grade7-lower': biologyGrade7Lower,
  'biology-grade8-lower': biologyGrade8Lower,
  'biology-grade9-upper': biologyGrade9Upper,
  'biology-grade9-lower': biologyGrade9Lower,
  'chemistry-grade7-lower': chemistryGrade7Lower,
  'chemistry-grade8-upper': chemistryGrade8Upper,
  'chemistry-grade8-lower': chemistryGrade8Lower,
  'chemistry-grade9-upper': chemistryGrade9Upper
}

export function loadStaticBook(bookId) {
  const raw = dataMap[bookId]
  return Array.isArray(raw) ? raw : (raw && raw.default) || []
}
