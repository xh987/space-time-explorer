/**
 * 关卡名 / 非历史单元组运行时缓存
 *
 * H5：数据外置到 static/config/chapter-extra.json，启动后预取并写入缓存；
 * 小程序：由条件编译静态导入包内数据，行为与改造前一致。
 */
import { reactive } from 'vue'
import { readContentText, onContentChanged } from './appUpdate/contentStore'

// 必须响应式：H5 数据在首屏渲染之后才落地，computed 若先读到空缓存会一直沿用旧值。
// 深度响应式保证 applyChapterExtra 的就地写入（Object.assign / length 重置 / push）能触发重算。
export const chapterLevelNamesCache = reactive({
  history: {},
  morality: {},
  geography: {},
  biology: {},
  chemistry: {}
})

export const subjectUnitGroupsCache = reactive({
  morality: [],
  geography: [],
  biology: [],
  chemistry: []
})

function applyChapterExtra(data) {
  if (!data) return
  Object.keys(chapterLevelNamesCache).forEach((subject) => {
    // 重新应用时先清空旧键，避免内容包删掉的关卡名继续残留
    Object.keys(chapterLevelNamesCache[subject]).forEach((key) => { delete chapterLevelNamesCache[subject][key] })
    Object.assign(chapterLevelNamesCache[subject], (data.levelNames || {})[subject] || {})
  })
  Object.keys(subjectUnitGroupsCache).forEach((subject) => {
    const groups = (data.unitGroups || {})[subject] || []
    subjectUnitGroupsCache[subject].length = 0
    groups.forEach((group) => subjectUnitGroupsCache[subject].push(group))
  })
}

let preloadPromise = null

// #ifndef H5
import * as chapterExtra from './chapterConfigExtraData'
// #endif

// #ifndef H5
function applyLocal() {
  Object.keys(chapterLevelNamesCache).forEach((subject) => {
    Object.assign(chapterLevelNamesCache[subject], chapterExtra[`${subject}ChapterLevelNames`] || {})
  })
  const localGroups = {
    morality: chapterExtra.moralityUnitGroups || [],
    geography: chapterExtra.geographyUnitGroups || [],
    biology: chapterExtra.biologyUnitGroups || [],
    chemistry: chapterExtra.chemistryUnitGroups || []
  }
  Object.keys(subjectUnitGroupsCache).forEach((subject) => {
    subjectUnitGroupsCache[subject].length = 0
    ;(localGroups[subject] || []).forEach((group) => subjectUnitGroupsCache[subject].push(group))
  })
}
applyLocal()
preloadPromise = Promise.resolve(true)
// #endif

/**
 * 预取章节扩展配置；重复调用复用同一个 Promise，失败后允许重试。
 */
export function preloadChapterConfig() {
  if (preloadPromise) return preloadPromise

  // #ifdef H5
  preloadPromise = (async () => {
    // 内容包优先；缺失或损坏时回落到随包 static/config/chapter-extra.json
    const localText = await readContentText('config/chapter-extra.json')
    if (localText) {
      try {
        applyChapterExtra(JSON.parse(localText))
        return true
      } catch (e) {
        /* 内容包文件异常，继续走包内资源 */
      }
    }
    const res = await fetch('./static/config/chapter-extra.json', { cache: 'default' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    applyChapterExtra(await res.json())
    return true
  })().catch((err) => {
    console.warn('[chapterConfig] 扩展配置加载失败：', err && err.message)
    preloadPromise = null
    return false
  })
  // #endif

  return preloadPromise
}

// #ifdef H5
// 内容包切换后重新预取一次章节扩展配置（缓存清空在 applyChapterExtra 内完成）
onContentChanged(() => {
  preloadPromise = null
  preloadChapterConfig()
})
// #endif
