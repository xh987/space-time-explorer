/**
 * 册别索引（不含题库内容）
 *
 * 真正的题库 JSON 由 scripts/build-quiz-assets.mjs 按册切分到 static/quiz/，
 * 运行时按需加载；本文件只保留「学科 + 册别 → 资源 id」的轻量映射，
 * 保证主包不再内联任何题目数据。
 */
import bookMap from './quiz-book-map.json'

const byKey = {}
const bySubject = {}

for (const item of bookMap) {
  byKey[`${item.subject}:${item.volume}`] = item
  if (!bySubject[item.subject]) bySubject[item.subject] = []
  bySubject[item.subject].push(item)
}

/** 递归取数：兼容默认导入被包一层 default 的情况 */
export function unwrapBook(raw) {
  return Array.isArray(raw) ? raw : (raw && raw.default) || []
}

export function getBookEntry(subjectId, volume) {
  return byKey[`${subjectId}:${volume}`] || null
}

export function getSubjectVolumes(subjectId) {
  return bySubject[subjectId] || []
}

export function getBookAvailability(subjectId, volume) {
  const entry = getBookEntry(subjectId, volume)
  if (!entry) return 'missing'
  return entry.empty ? 'empty' : 'ready'
}
