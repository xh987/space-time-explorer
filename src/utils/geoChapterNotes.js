/**
 * 地理节点导读
 *
 * H5：数据外置到 static/geo/chapter-notes.json，节点展开时按需加载；
 * 小程序：由条件编译静态导入包内数据，行为与改造前一致。
 */
export const geoChapterNotes = {}

let notesPromise = null

// #ifndef H5
import { geoChapterNotes as staticGeoChapterNotes } from './geoChapterNotesData'
Object.assign(geoChapterNotes, staticGeoChapterNotes)
notesPromise = Promise.resolve(geoChapterNotes)
// #endif

export function loadGeoChapterNotes() {
  if (notesPromise) return notesPromise

  // #ifdef H5
  notesPromise = fetch('./static/geo/chapter-notes.json', { cache: 'default' })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
    })
    .then((data) => {
      Object.assign(geoChapterNotes, data)
      return geoChapterNotes
    })
    .catch((err) => {
      console.warn('[geo] 节点导读加载失败：', err && err.message)
      notesPromise = null
      return geoChapterNotes
    })
  // #endif

  return notesPromise
}
