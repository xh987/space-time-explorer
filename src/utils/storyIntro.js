/**
 * 剧情引子：各学科各册的课前开场与课末收束。
 * 文案按册独立存放，不写入题库 JSON；收束标记单独存储，不改动游戏存档字段。
 */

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
import { buildLevelId } from './levelUtils'
import { notifyLayerDirty } from './dataManager'

export const STORY_CLOSE_KEY = 'ste_story_closes'

// 学科 → 册配置 key（地图页传入的 volume）→ 文案文件与收束标记前缀
const STORY_BOOKS = {
  history: {
    upper: { key: 'history-7a', data: history7a },
    lower: { key: 'history-7b', data: history7b },
    grade8a: { key: 'history-8a', data: history8a },
    grade8b: { key: 'history-8b', data: history8b },
    grade9a: { key: 'history-9a', data: history9a },
    grade9b: { key: 'history-9b', data: history9b }
  },
  geography: {
    upper: { key: 'geography-7a', data: geography7a },
    lower: { key: 'geography-7b', data: geography7b },
    grade8a: { key: 'geography-8a', data: geography8a },
    grade8b: { key: 'geography-8b', data: geography8b }
  },
  morality: {
    upper: { key: 'morality-7a', data: morality7a },
    lower: { key: 'morality-7b', data: morality7b },
    grade8a: { key: 'morality-8a', data: morality8a },
    grade8b: { key: 'morality-8b', data: morality8b },
    grade9a: { key: 'morality-9a', data: morality9a },
    grade9b: { key: 'morality-9b', data: morality9b }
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
 */
export function getStoryIntro(subjectId, volume, chapterTag) {
  const book = resolveBook(subjectId, volume)
  if (!book || !chapterTag) return null
  const item = book.data[chapterTag]
  if (!item || !item.open || !item.close) return null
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
