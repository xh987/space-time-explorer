/**
 * 剧情引子：各学科各册的课前开场与课末收束。
 * 文案按册独立存放，不写入题库 JSON；收束标记单独存储，不改动游戏存档字段。
 */

// #ifndef H5
import history7a from '../data/story-intros/history-7a.json'
import history7b from '../data/story-intros/history-7b.json'
import history8a from '../data/story-intros/history-8a.json'
import history8b from '../data/story-intros/history-8b.json'
import history9a from '../data/story-intros/history-9a.json'
import history9b from '../data/story-intros/history-9b.json'
import geography7a from '../data/story-intros/geography-7a.json'
import geography7b from '../data/story-intros/geography-7b.json'
import geography8a from '../data/story-intros/geography-8a.json'
import geography8b from '../data/story-intros/geography-8b.json'
import morality7a from '../data/story-intros/morality-7a.json'
import morality7b from '../data/story-intros/morality-7b.json'
import morality8a from '../data/story-intros/morality-8a.json'
import morality8b from '../data/story-intros/morality-8b.json'
import morality9a from '../data/story-intros/morality-9a.json'
import morality9b from '../data/story-intros/morality-9b.json'
import biology7a from '../data/story-intros/biology-7a.json'
import biology7b from '../data/story-intros/biology-7b.json'
import biology8b from '../data/story-intros/biology-8b.json'
import biology9a from '../data/story-intros/biology-9a.json'
import biology9b from '../data/story-intros/biology-9b.json'
import chemistry7b from '../data/story-intros/chemistry-7b.json'
import chemistry8a from '../data/story-intros/chemistry-8a.json'
import chemistry8b from '../data/story-intros/chemistry-8b.json'
import chemistry9a from '../data/story-intros/chemistry-9a.json'
// #endif

import { buildLevelId } from './levelUtils'
import { notifyLayerDirty } from './dataManager'
// #ifdef H5
import { readContentText, onContentChanged } from './appUpdate/contentStore'
// #endif

export const STORY_CLOSE_KEY = 'ste_story_closes'

// #ifndef H5
const STORY_BOOK_DATA = {
  'history-7a': history7a,
  'history-7b': history7b,
  'history-8a': history8a,
  'history-8b': history8b,
  'history-9a': history9a,
  'history-9b': history9b,
  'geography-7a': geography7a,
  'geography-7b': geography7b,
  'geography-8a': geography8a,
  'geography-8b': geography8b,
  'morality-7a': morality7a,
  'morality-7b': morality7b,
  'morality-8a': morality8a,
  'morality-8b': morality8b,
  'morality-9a': morality9a,
  'morality-9b': morality9b,
  'biology-7a': biology7a,
  'biology-7b': biology7b,
  'biology-8b': biology8b,
  'biology-9a': biology9a,
  'biology-9b': biology9b,
  'chemistry-7b': chemistry7b,
  'chemistry-8a': chemistry8a,
  'chemistry-8b': chemistry8b,
  'chemistry-9a': chemistry9a
}

// 小程序端数据在包内，永远即时可用
export function loadStoryBook(subjectId, volume) {
  const book = resolveBook(subjectId, volume)
  return Promise.resolve(book ? (STORY_BOOK_DATA[book.key] || null) : null)
}
// #endif

// #ifdef H5
const STORY_BOOK_DATA = {}
const storyBookLoading = {}

/**
 * H5 端按册懒取剧情引子，避免 25 册文案进首屏外壳。
 * 失败（离线 / 404 / 坏数据）返回 null，调用方按无剧情处理，不抛错。
 */
export function loadStoryBook(subjectId, volume) {
  const book = resolveBook(subjectId, volume)
  if (!book) return Promise.resolve(null)
  if (STORY_BOOK_DATA[book.key]) return Promise.resolve(STORY_BOOK_DATA[book.key])
  if (!storyBookLoading[book.key]) {
    storyBookLoading[book.key] = (async () => {
      // 内容包优先；没有包或文件缺失时回落到随包 static/story-intros/
      const localText = await readContentText('story-intros/' + book.key + '.json')
      if (localText) {
        try {
          const localData = JSON.parse(localText)
          if (localData && typeof localData === 'object') {
            STORY_BOOK_DATA[book.key] = localData
            return localData
          }
        } catch (e) {
          /* 内容包文件异常，继续走包内资源 */
        }
      }
      const res = await fetch('./static/story-intros/' + book.key + '.json', { cache: 'default' })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const data = await res.json()
      if (!data || typeof data !== 'object') throw new Error('bad story data')
      STORY_BOOK_DATA[book.key] = data
      return data
    })().catch((err) => {
      storyBookLoading[book.key] = null
      console.warn('[storyIntro] 引子加载失败，按无剧情处理：', err && err.message)
      return null
    })
  }
  return storyBookLoading[book.key]
}

// 内容包切换后丢弃已读引子，下次按新文案加载
onContentChanged(() => {
  Object.keys(STORY_BOOK_DATA).forEach((key) => { delete STORY_BOOK_DATA[key] })
  Object.keys(storyBookLoading).forEach((key) => { delete storyBookLoading[key] })
})
// #endif

// 学科 → 册配置 key（地图页传入的 volume）
const STORY_BOOKS = {
  history: {
    upper: { key: 'history-7a' },
    lower: { key: 'history-7b' },
    grade8a: { key: 'history-8a' },
    grade8b: { key: 'history-8b' },
    grade9a: { key: 'history-9a' },
    grade9b: { key: 'history-9b' }
  },
  geography: {
    upper: { key: 'geography-7a' },
    lower: { key: 'geography-7b' },
    grade8a: { key: 'geography-8a' },
    grade8b: { key: 'geography-8b' }
  },
  morality: {
    upper: { key: 'morality-7a' },
    lower: { key: 'morality-7b' },
    grade8a: { key: 'morality-8a' },
    grade8b: { key: 'morality-8b' },
    grade9a: { key: 'morality-9a' },
    grade9b: { key: 'morality-9b' }
  },
  biology: {
    upper: { key: 'biology-7a' },
    lower: { key: 'biology-7b' },
    grade8b: { key: 'biology-8b' },
    grade9a: { key: 'biology-9a' },
    grade9b: { key: 'biology-9b' }
  },
  chemistry: {
    lower: { key: 'chemistry-7b' },
    grade8a: { key: 'chemistry-8a' },
    grade8b: { key: 'chemistry-8b' },
    grade9a: { key: 'chemistry-9a' }
  }
}

const DEFAULT_SUBJECT = 'history'
const DEFAULT_BOOK_KEY = STORY_BOOKS.history.upper.key

function resolveBook(subjectId, volume) {
  if (!volume) return null
  const books = STORY_BOOKS[subjectId || DEFAULT_SUBJECT]
  return books ? (books[volume] || null) : null
}

function bookKeyOf(subjectId, volume) {
  const book = resolveBook(subjectId, volume)
  return book ? book.key : ''
}

function readClosedMap() {
  try {
    const raw = uni.getStorageSync(STORY_CLOSE_KEY)
    if (!raw) return {}
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch (e) {
    return {}
  }
}

/**
 * 按学科与册别取该课文案；无对应册或无该课次时返回 null，页面按无剧情处理。
 * 生物 / 化学只提供开场引子，close 缺省时由调用方按无收束处理。
 */
export function getStoryIntro(subjectId, volume, chapterTag) {
  const book = resolveBook(subjectId, volume)
  if (!book || !chapterTag) return null
  const data = STORY_BOOK_DATA[book.key]
  if (!data) return null
  const item = data[chapterTag]
  if (!item || !item.open) return null
  return item
}

export function hasSeenStoryClose(chapterTag, volume = 'upper', subjectId = DEFAULT_SUBJECT) {
  if (!chapterTag) return false
  const bookKey = bookKeyOf(subjectId, volume)
  if (!bookKey) return false
  return !!readClosedMap()[bookKey + ':' + chapterTag]
}

export function markStoryCloseSeen(chapterTag, volume = 'upper', subjectId = DEFAULT_SUBJECT) {
  if (!chapterTag) return
  const bookKey = bookKeyOf(subjectId, volume) || bookKeyOf(DEFAULT_SUBJECT, volume) || DEFAULT_BOOK_KEY
  const map = readClosedMap()
  const key = bookKey + ':' + chapterTag
  if (map[key]) return
  map[key] = true
  try {
    uni.setStorageSync(STORY_CLOSE_KEY, JSON.stringify(map))
  } catch (e) {}
  // 剧情收束标记并入 study 层同步
  notifyLayerDirty('study')
}

/**
 * 该课 3 关是否都至少 1 星（与关卡完成口径一致）。
 */
export function isChapterStoryCompleted(levelProgress, chapterNum, subjectId = 'history') {
  if (!chapterNum) return false
  const progress = levelProgress && typeof levelProgress === 'object' ? levelProgress : {}
  for (let level = 1; level <= 3; level++) {
    const item = progress[buildLevelId(chapterNum, level, subjectId)]
    if (!item || (item.stars || 0) < 1) return false
  }
  return true
}
