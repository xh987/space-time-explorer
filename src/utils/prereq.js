/**
 * 跨章先修（prereq）配置：按需拉取 src/static/config/prereq.json。
 *
 * 只描述「概念依赖」，不负责教材顺序的上一课→下一课——那部分由关卡解锁链承担。
 * 数据不并入题库，首次用到时单独 fetch，成功后会话内缓存；失败返回空索引，页面保持原样。
 */

import { ATLAS_SUBJECTS } from './knowledgeAtlas'
import { buildChapterTag, buildLevelId } from './levelUtils'
import { getCardDetail, loadCardContent } from './cardContent'
import { readContentText, onContentChanged } from './appUpdate/contentStore'

const INDEX_URL = './static/config/prereq.json'

const META_CACHE = {}
let indexTask = null

function buildIndex(data) {
  const index = {}
  const edges = Array.isArray(data && data.edges) ? data.edges : []
  edges.forEach((edge) => {
    if (!edge || typeof edge.from !== 'string' || typeof edge.to !== 'string' || edge.from === edge.to) return
    if (!index[edge.to]) index[edge.to] = []
    index[edge.to].push({
      from: edge.from,
      to: edge.to,
      strength: edge.strength === 'hard' ? 'hard' : 'soft',
      reason: typeof edge.reason === 'string' ? edge.reason : ''
    })
  })
  // 同一课有多条前置时，hard 排在 soft 前面；同级保持配置文件中的顺序
  Object.keys(index).forEach((key) => {
    index[key].sort((a, b) => (a.strength === b.strength ? 0 : a.strength === 'hard' ? -1 : 1))
  })
  return index
}

/**
 * 前置索引：{ [目标卡 id]: [{ from, to, strength, reason }] }。
 * 只发一次请求；失败或环境不支持 fetch 时返回空对象，调用方按“无前置”处理。
 */
export function loadPrereqIndex() {
  if (indexTask) return indexTask
  indexTask = (async () => {
    // 内容包优先；缺失或损坏时回落到随包 static/config/prereq.json
    const localText = await readContentText('config/prereq.json')
    if (localText) {
      try {
        return buildIndex(JSON.parse(localText))
      } catch (e) {
        /* 内容包文件异常，继续走包内资源 */
      }
    }
    if (typeof fetch !== 'function') return {}
    try {
      const res = await fetch(INDEX_URL, { cache: 'no-cache' })
      if (!res.ok) return {}
      return buildIndex(await res.json())
    } catch (e) {
      return {}
    }
  })()
  return indexTask
}

// 内容包切换后丢弃旧索引，下次取用时按新内容重建
onContentChanged(() => {
  indexTask = null
})

/**
 * 卡 id → 展示用元信息。名称与课次标签统一走图鉴同源配置，
 * 不另存一份映射，避免 prereq 与图鉴/关卡出现两套编号。
 */
export function describeCard(cardId) {
  const key = typeof cardId === 'string' ? cardId : ''
  if (!key) return null
  if (META_CACHE[key]) return META_CACHE[key]
  const parts = key.split(':')
  if (parts.length < 3) return null
  const subjectId = parts[0]
  const volume = parts[1]
  const chapter = Number(parts[2])
  if (!subjectId || !volume || !chapter) return null
  const subject = ATLAS_SUBJECTS.find((item) => item.id === subjectId)
  if (!subject) return null
  const volumeItem = subject.volumes.find((item) => item.key === volume)
  const chapterTag = buildChapterTag(chapter, subjectId)
  const meta = {
    id: key,
    subject: subjectId,
    volume,
    volumeName: volumeItem ? volumeItem.name : volume,
    chapter,
    chapterTag,
    name: (subject.names && subject.names[chapterTag]) || chapterTag,
    levelId: buildLevelId(chapter, 1, subjectId),
    unit: subjectId === 'biology' || subjectId === 'chemistry' ? '节' : '课'
  }
  META_CACHE[key] = meta
  return meta
}

/**
 * 错题 → 前置提示：取该课第一条前置边（hard 在前），返回
 * { card: 前置卡元信息, mastery: 该卡掌握标准的第一条 }。
 * 无前置边、配置取不到、卡 id 解析失败一律返回 null，调用方不渲染。
 * 卡面正文按学科懒取，取不到时只给前置课次，不补写任何文案。
 */
export async function loadPrereqHint(cardId) {
  const key = typeof cardId === 'string' ? cardId : ''
  if (!key) return null
  const index = await loadPrereqIndex()
  const edges = (index && index[key]) || []
  if (!edges.length) return null
  const card = describeCard(edges[0].from)
  if (!card) return null
  let mastery = ''
  const loaded = await loadCardContent(card.subject)
  if (loaded) {
    const list = getCardDetail(card).mastery
    mastery = list.length ? list[0] : ''
  }
  return { card, mastery }
}

/** 前置卡深链：直接打开那张知识卡 */
export function prereqCardUrl(card) {
  if (!card) return ''
  return `/packageQuiz/knowledge-atlas/knowledge-atlas?subject=${card.subject}&volume=${card.volume}&chapter=${card.chapter}`
}
