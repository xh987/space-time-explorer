/**
 * 知识卡内容与复习状态。
 *
 * 卡面正文按学科分片，落在 src/static/cards/，运行时按学科 fetch，
 * 不进主包；会话内按学科缓存，失败时保持空内容，页面走既有空态。
 * 一个学科可以拆成多个文件（历史 history.json + history-grade9.json），
 * 统一按卡片自己的 key 聚合；文件名不参与学科判断。
 * 世界史不是独立学科，它就是历史 subject 下的九上/九下两册，卡 id 形如 history:grade9a:81。
 *
 * 单条卡内容：
 * {
 *   "history:upper:1": {
 *     "intro": "一句话导读",
 *     "points": [{ "title": "核心考点标题", "detail": "一两句解释" }],
 *     "conclusion": "一句话关键结论",
 *     "mastery": ["能说清……", "能判断……"],
 *     "pitfalls": ["本课最常见的易错提示"],
 *     "time": ["约170万年前", { "label": "北京人", "time": "约70-20万年前", "detail": "天然火 · 群居" }],
 *     "place": "云南元谋 · 北京周口店",
 *     "people": "元谋人 / 北京人 / 山顶洞人",
 *     "causes": "……",
 *     "process": ["……"],
 *     "result": "……",
 *     "background": "……",
 *     "purpose": "……",
 *     "impact": "……",
 *     "figure": "……",
 *     "tags": ["……"],
 *     "related": ["……"]
 *   }
 * }
 *
 * 兼容三种落盘形态：
 * 1. 扁平映射：{ "history:upper:1": {...} }
 * 2. 带 cards 的包裹：{ "cards": { "history:upper:1": {...} } }
 * 3. 老结构：{ "subject": "history", "volume": "upper", "cards": { "第1课": {...} } }
 * 文件未就位时返回空对象，页面显示空态，不生成任何占位文案。
 */
import { ref } from 'vue'
import { getStoryIntro, loadStoryBook } from './storyIntro'
import { buildChapterTag } from './levelUtils'
import { parseQuestionLesson } from './masteryHeat'
import { getImageUrl } from './questionConfig'
import { readContentText, onContentChanged } from './appUpdate/contentStore'

// 学科 → 运行时分片；历史拆两个文件（七-八年级 / 九上九下），共 6 个文件
const SHARD_FILES = {
  history: ['history.json', 'history-grade9.json'],
  geography: ['geography.json'],
  morality: ['politics.json'],
  biology: ['biology.json'],
  chemistry: ['chemistry.json']
}
const SHARD_BASE = './static/cards/'

/**
 * 分片可以按学科拆成多个文件，统一按卡片自己的 key 聚合。
 * 完整 key 原样保留；只有老结构（cards 里是「第N课」）才用顶层 subject/volume 补全。
 * 不按文件名反推学科，也不维护学科 id 映射表。
 */
function normalizeContentKey(rawKey, fallbackSubject, fallbackVolume) {
  const key = String(rawKey || '').trim()
  if (!key) return ''
  if (key.indexOf(':') !== -1) return key
  return fallbackSubject && fallbackVolume ? `${fallbackSubject}:${fallbackVolume}:${key}` : key
}

function mergeCards(target, cards, subject, volume) {
  if (!cards || typeof cards !== 'object') return
  Object.keys(cards).forEach((rawKey) => {
    const key = normalizeContentKey(rawKey, subject, volume)
    if (key && cards[rawKey] && typeof cards[rawKey] === 'object') target[key] = cards[rawKey]
  })
}

function mergeContentFile(target, mod) {
  const data = mod && (mod.default || mod)
  if (!data || typeof data !== 'object') return
  const subject = typeof data.subject === 'string' ? data.subject : ''
  const volume = typeof data.volume === 'string' ? data.volume : ''
  if (data.volumes && typeof data.volumes === 'object') {
    Object.keys(data.volumes).forEach((volumeKey) => {
      const book = data.volumes[volumeKey] || {}
      mergeCards(target, book.cards, subject, volumeKey)
    })
    return
  }
  if (data.cards && typeof data.cards === 'object') {
    mergeCards(target, data.cards, subject, volume)
    return
  }
  Object.keys(data).forEach((key) => {
    if (key === 'subject' || key === 'volume' || key === 'volumeName' || key === 'totalCards' || key === 'source') return
    const value = data[key]
    if (value && typeof value === 'object' && key.indexOf(':') !== -1) target[key] = value
  })
}

const CARD_CONTENT = {}
const loadedSubjects = new Set()
const loadingSubjects = new Map()
// 内容包切换代际：切换后旧分片即使晚到也不再合并
let contentEpoch = 0

// 异步写入后递增，供卡面 computed 重新取数
export const cardContentVersion = ref(0)

/** 该学科分片是否已在本会话取到（失败不算就绪，可再次触发） */
export function isCardContentReady(subject) {
  return loadedSubjects.has(subject)
}

/**
 * 按学科懒取分片：同一学科并发只发一次请求，成功后会话内缓存。
 * 失败返回 false，不抛错、不写占位内容，页面走既有空态。
 */
export function loadCardContent(subject) {
  const key = typeof subject === 'string' ? subject : ''
  const files = SHARD_FILES[key]
  if (!files || !files.length) return Promise.resolve(false)
  if (loadedSubjects.has(key)) return Promise.resolve(true)
  if (loadingSubjects.has(key)) return loadingSubjects.get(key)
  const epoch = contentEpoch
  const task = Promise.all(files.map(async (name) => {
    // 内容包优先；缺失或损坏时回落到随包 static/cards/
    const localText = await readContentText('cards/' + name)
    if (localText) {
      try {
        return JSON.parse(localText)
      } catch (e) {
        /* 内容包文件异常，继续走包内资源 */
      }
    }
    const res = await fetch(`${SHARD_BASE}${name}`, { cache: 'no-cache' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  })).then((list) => {
    if (epoch === contentEpoch) {
      list.forEach((data) => mergeContentFile(CARD_CONTENT, data))
      loadedSubjects.add(key)
      cardContentVersion.value++
    }
    return true
  }).catch(() => false).finally(() => {
    loadingSubjects.delete(key)
  })
  loadingSubjects.set(key, task)
  return task
}

/** 内容包切换：清掉学科分片缓存，卡面 computed 通过版本号重新取数 */
function resetCardContentCache() {
  contentEpoch++
  Object.keys(CARD_CONTENT).forEach((key) => { delete CARD_CONTENT[key] })
  loadedSubjects.clear()
  loadingSubjects.clear()
  cardContentVersion.value++
}

onContentChanged(resetCardContentCache)

/**
 * 题 → 归属（学科 / 册 / 课）。统一走 parseQuestionLesson：explicit lesson 优先，
 * 再看题号第三段，最后回退「第N课/第N节」标签。
 * 归属无法判定返回 null，调用方一律按不匹配处理，宁可少算也不跨学科串题。
 */
function questionScope(question) {
  const key = parseQuestionLesson(
    question && question.id,
    question && question.tags,
    question && question.lesson
  )
  if (!key) return null
  const [subject, volume, chapter] = key.split(':')
  return { subject, volume, chapter: Number(chapter) }
}

/**
 * 题是否属于本卡：学科必须相同，课号必须相同；册能判出时也必须相同。
 * 课号在同一学科内唯一（历史 1-123、地理 1-74…），册判不出时按课号归属。
 */
export function questionBelongsToCard(card, question) {
  if (!card) return false
  const scope = questionScope(question)
  if (!scope) return false
  if (scope.subject !== card.subject) return false
  if (scope.chapter !== Number(card.chapter)) return false
  if (scope.volume && card.volume && scope.volume !== card.volume) return false
  return true
}

function chapterTagOf(card) {
  return card.chapterTag || buildChapterTag(card.chapter, card.subject)
}

function contentKeys(card) {
  const tag = chapterTagOf(card)
  const keys = [card.id, `${card.subject}:${card.volume}:${card.chapter}`, `${card.subject}:${card.volume}:${tag}`]
  return keys.filter((key, index) => key && keys.indexOf(key) === index)
}

/** 读取单张卡的原始内容；文件缺失或 key 不匹配时返回空对象 */
export function getCardItem(card) {
  if (!card) return {}
  const keys = contentKeys(card)
  for (let i = 0; i < keys.length; i++) {
    const item = CARD_CONTENT[keys[i]]
    if (item && typeof item === 'object') return item
  }
  return {}
}

function asText(value) {
  if (value == null) return ''
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(' / ')
  if (typeof value === 'object') {
    return asText(value.text || value.detail || value.value || value.label || value.title || value.name || '')
  }
  return ''
}

function asList(value) {
  if (value == null || value === '') return []
  if (Array.isArray(value)) return value
  return [value]
}

function textList(value) {
  return asList(value).map(asText).filter(Boolean)
}

function isImageRef(value) {
  return typeof value === 'string' && /^(https?:|data:|\/|static\/|\.\/|@\/)/.test(value.trim())
}

function figureInfo(value) {
  if (!value) return { src: '', text: '', pair: [] }
  if (typeof value === 'string') {
    return isImageRef(value) ? { src: value.trim(), text: '', pair: [] } : { src: '', text: value.trim(), pair: [] }
  }
  if (Array.isArray(value)) {
    if (value.length >= 2 && value.every((item) => item && typeof item === 'object')) {
      return { src: '', text: '', pair: value.slice(0, 2).map(pairItem) }
    }
    return { src: '', text: asText(value), pair: [] }
  }
  if (typeof value === 'object') {
    const src = value.src || value.url || value.image || ''
    if (src) return { src: String(src), text: asText(value.caption || value.label || value.alt || ''), pair: [] }
    if (value.left && value.right) {
      return { src: '', text: '', pair: [pairItem(value.left), pairItem(value.right)] }
    }
    if (Array.isArray(value.items) && value.items.length >= 2) {
      return { src: '', text: '', pair: value.items.slice(0, 2).map(pairItem) }
    }
    return { src: '', text: asText(value), pair: [] }
  }
  return { src: '', text: '', pair: [] }
}

function pairItem(item) {
  if (!item || typeof item !== 'object') return { title: '', text: asText(item) }
  return {
    title: asText(item.title || item.label || item.name),
    text: asText(item.text || item.detail || item.value || item.desc)
  }
}

function railItem(value, index) {
  if (typeof value === 'string') return { label: value, time: '', detail: '' }
  if (!value || typeof value !== 'object') return null
  return {
    label: asText(value.label || value.title || value.name || value.event || value.phase) || `阶段${index + 1}`,
    time: asText(value.time || value.date || value.era || value.period),
    detail: asText(value.detail || value.desc || value.feature || value.text || value.value || value.result)
  }
}

function splitProcessText(value) {
  if (typeof value !== 'string') return []
  return value
    .split(/\s*(?:→|->|—>|⇒|；|;|\n)\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
}

function buildRail(item) {
  let source = item.time
  if (source && typeof source === 'object' && !Array.isArray(source) && Array.isArray(source.events)) source = source.events
  if (!Array.isArray(source)) source = Array.isArray(item.process) ? item.process : splitProcessText(item.process)
  if (!Array.isArray(source)) return []
  return source.map(railItem).filter((entry) => entry && (entry.label || entry.time || entry.detail))
}

function buildSteps(item) {
  const source = Array.isArray(item.process) ? item.process : splitProcessText(item.process)
  if (!source.length) return []
  return source
    .map((value, index) => {
      if (typeof value === 'string') return { no: String(index + 1).padStart(2, '0'), text: value }
      if (!value || typeof value !== 'object') return null
      return {
        no: String(index + 1).padStart(2, '0'),
        text: asText(value.text || value.title || value.label || value.detail || value.value)
      }
    })
    .filter((entry) => entry && entry.text)
}

function buildFormulas(item) {
  const source = Array.isArray(item.process) ? item.process : splitProcessText(item.process)
  return source
    .map((value) => {
      if (typeof value === 'string') {
        const matched = /^([^：:]{1,10})[：:]\s*(.+)$/.exec(value)
        return matched ? { label: matched[1], text: matched[2] } : { label: '', text: value }
      }
      if (!value || typeof value !== 'object') return null
      return {
        label: asText(value.label || value.type),
        text: asText(value.text || value.detail || value.value || value.formula)
      }
    })
    .filter((entry) => entry && entry.text)
}

function buildJudge(item) {
  if (!Array.isArray(item.process)) return []
  const out = []
  item.process.forEach((value) => {
    if (typeof value === 'string') {
      let matched = /^(对|正确|√|✓)[：:\s]*(.*)$/.exec(value)
      if (matched) {
        out.push({ ok: true, text: matched[2] })
        return
      }
      matched = /^(错|错误|×|✗)[：:\s]*(.*)$/.exec(value)
      if (matched) out.push({ ok: false, text: matched[2] })
      return
    }
    if (!value || typeof value !== 'object') return
    const flag = typeof value.ok === 'boolean' ? value.ok : typeof value.correct === 'boolean' ? value.correct : null
    const text = asText(value.text || value.detail || value.value)
    if (flag != null && text) out.push({ ok: flag, text })
  })
  return out
}

function subjectTemplate(card) {
  if (card.subject === 'history') {
    return card.volume === 'grade9a' || card.volume === 'grade9b' ? 'world' : 'history'
  }
  if (card.subject === 'morality') return 'politics'
  return card.subject
}

/**
 * 卡面渲染用的结构化内容。
 * 只做字段到模块的映射，不补写任何文案；字段缺失时对应模块为空。
 */
export function getCardDetail(card) {
  const item = getCardItem(card)
  const template = subjectTemplate(card)
  const figure = figureInfo(item.figure)
  const figureMeta = item.figure && typeof item.figure === 'object' && !Array.isArray(item.figure) ? item.figure : {}
  const figureSrc = figure.src ? getImageUrl(figure.src) : ''
  const facts = []
  if (asText(item.place)) facts.push({ label: template === 'world' ? '流域' : '地点', value: asText(item.place) })
  if (asText(item.people)) facts.push({ label: template === 'world' ? '代表' : '人物', value: asText(item.people) })
  if (figure.text && !figureSrc) facts.push({ label: '图示', value: figure.text })

  const rail = template === 'history' || template === 'world' ? buildRail(item) : []
  const formulas = template === 'chemistry' ? buildFormulas(item) : []
  const safety = template === 'chemistry' ? asText(item.safety) : ''
  const judge = template === 'politics' ? buildJudge(item) : []
  const steps = template === 'biology' || template === 'geography'
    ? buildSteps(item)
    : template === 'politics' && !judge.length
      ? buildSteps(item)
      : []
  const pair = template === 'biology' ? figure.pair : []
  const map = template === 'geography' && figureSrc
    ? { src: figureSrc, label: figure.text, credit: asText(figureMeta.credit) }
    : null
  const media = figureSrc && template !== 'geography'
    ? { src: figureSrc, caption: figure.text || asText(figureMeta.caption), credit: asText(figureMeta.credit) }
    : null
  const chips = template === 'politics' ? textList(item.tags) : []

  const extra = [
    { label: '导读', value: asText(item.intro) },
    { label: '背景', value: asText(item.background) },
    { label: '原因', value: asText(item.causes) },
    { label: '目的', value: asText(item.purpose) },
    { label: '结果', value: asText(item.result) },
    { label: '影响', value: asText(item.impact) }
  ].filter((row) => row.value)

  const hasTimeText = typeof item.time === 'string' && item.time.trim()
  const era = hasTimeText ? item.time.trim() : ''

  return {
    template,
    era,
    intro: asText(item.intro),
    facts,
    rail,
    steps,
    formulas,
    safety,
    pair,
    map,
    figure: media,
    chips,
    judge,
    mastery: textList(item.mastery),
    extra,
    tags: textList(item.tags),
    related: textList(item.related),
    eventCount: rail.length || steps.length
  }
}

/** 是否存在需要收进展开区的字段；没有时不显示展开入口 */
export function hasCardMore(card, content) {
  const detail = getCardDetail(card)
  return !!(
    detail.facts.length ||
    detail.rail.length ||
    detail.steps.length ||
    detail.formulas.length ||
    detail.safety ||
    detail.pair.length ||
    detail.map ||
    detail.figure ||
    detail.chips.length ||
    detail.judge.length ||
    detail.extra.length ||
    detail.tags.length ||
    detail.related.length ||
    (content && content.points && content.points.length > 1) ||
    (content && content.pitfalls && content.pitfalls.length)
  )
}

/** 本课错题（未掌握的题）：必须同学科、同册、同课，单靠「第N课」标签会串学科 */
export function getChapterWrongQuestions(card, wrongQuestions) {
  return (Array.isArray(wrongQuestions) ? wrongQuestions : []).filter((q) => questionBelongsToCard(card, q))
}

function filePitfallsOf(item) {
  const list = textList(item.pitfalls)
  if (list.length) return list
  return asText(item.pitfall) ? [asText(item.pitfall)] : []
}

/** 卡面正文：考点 / 结论 / 易错点；结论优先用数据文件，其次取本课历史小剧场收尾 */
export function buildCardContent(card, wrongQuestions) {
  const item = getCardItem(card)
  const points = (Array.isArray(item.points) ? item.points : [])
    .filter((p) => p && p.title)
    .slice(0, 5)
    .map((p) => ({ title: String(p.title), detail: String(p.detail || '') }))
  const wrongs = getChapterWrongQuestions(card, wrongQuestions)
  const pitfalls = wrongs.slice(0, 3).map((q) => ({
    id: q.id,
    question: String(q.content || ''),
    answerText: Array.isArray(q.options) && q.options[q.answer] != null ? String(q.options[q.answer]) : '',
    explanation: String(q.explanation || '')
  }))
  const filePitfalls = filePitfallsOf(item)
  return {
    points,
    conclusion: String(item.conclusion || ''),
    tip: filePitfalls[0] || '',
    filePitfalls,
    pitfalls,
    wrongCount: wrongs.length,
    hasFile: points.length > 0 || !!item.conclusion || filePitfalls.length > 0,
    source: Object.keys(item).length ? 'file' : 'none'
  }
}

/** 结论可能是异步加载的历史小剧场，打开卡时再补 */
export async function loadCardConclusion(card) {
  const item = getCardItem(card)
  if (item.conclusion) return String(item.conclusion)
  try {
    await loadStoryBook(card.subject, card.volume)
    const intro = getStoryIntro(card.subject, card.volume, chapterTagOf(card))
    return (intro && intro.close) || ''
  } catch (e) {
    return ''
  }
}

let totalsPromise = null

/** 每课题目总数：25 个索引文件很小，只取一次，失败时返回空表 */
export function loadChapterTotals() {
  if (totalsPromise) return totalsPromise
  totalsPromise = (async () => {
    const totals = {}
    try {
      const manifest = await fetch('./static/quiz/manifest.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null))
      const books = manifest && manifest.books ? manifest.books : {}
      await Promise.all(Object.keys(books).map(async (key) => {
        const targets = bookTargets(key)
        if (!targets.length || !books[key].i) return
        try {
          const counts = await fetch(`./static/quiz/${books[key].i}`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null))
          const map = counts && counts.counts ? counts.counts : {}
          targets.forEach(([subject, volume]) => {
            Object.keys(map).forEach((tag) => {
              totals[`${subject}:${volume}:${tag}`] = map[tag]
            })
          })
        } catch (e) {
          /* 单个索引失败不影响其它册 */
        }
      }))
    } catch (e) {
      /* 离线：掌握度降级为「复习中」 */
    }
    return totals
  })()
  return totalsPromise
}

function bookTargets(key) {
  if (key === 'history-grade7-complete') return [['history', 'upper'], ['history', 'lower']]
  const subject = key.indexOf('world-history') === 0 ? 'history' : key.split('-')[0]
  const grade = (/grade(\d)/.exec(key) || [])[1]
  const term = key.endsWith('-upper') ? 'upper' : key.endsWith('-lower') ? 'lower' : ''
  const volume = {
    '7upper': 'upper',
    '7lower': 'lower',
    '8upper': 'grade8a',
    '8lower': 'grade8b',
    '9upper': 'grade9a',
    '9lower': 'grade9b'
  }[`${grade}${term}`]
  return volume ? [[subject, volume]] : []
}

/**
 * 掌握状态：
 * - 未解锁：第 3 关未通关
 * - 未复习：解锁了但没打开过卡
 * - 已掌握：本课题目全部至少答对过一次，且当前无未掌握错题
 * - 复习中：其余
 */
export function getMastery(card, { views, wrongCount, questionStats, total, tag }) {
  if (!card.unlock.done) return { key: 'locked', text: '未解锁' }
  const review = card.unlock.done && views > 0
  if (!review) return { key: 'new', text: '未复习' }
  let correctOnce = 0
  const stats = questionStats || {}
  Object.keys(stats).forEach((id) => {
    if (!questionBelongsToCard(card, { id, lesson: stats[id] && stats[id].lesson })) return
    if (stats[id] && stats[id].correct > 0) correctOnce++
  })
  const covered = total > 0 ? correctOnce >= total : false
  if (covered && wrongCount === 0) return { key: 'mastered', text: '已掌握' }
  return { key: 'reviewing', text: '复习中' }
}

export function totalOf(totals, card) {
  const tag = chapterTagOf(card)
  return (totals && totals[`${card.subject}:${card.volume}:${tag}`]) || 0
}
