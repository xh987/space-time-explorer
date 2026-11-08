/**
 * 历史时间轴六册课轴数据
 *
 * 只做「接线」：把已有的事件数据（七上/七下 timelineData.js、
 * 八上 timelineDataGrade8Upper.js、八下 timelineDataGrade8Lower.js、
 * 九上/九下 timelineDataGrade9.js）与已有插图
 * （static/geo-map/history-timeline/）按课号对齐，
 * 并给出每课真实第 1 关 levelId。
 */

import { historyChapterNames } from './chapterConfig'
import { buildLevelId } from './levelUtils'
import { timelineEventCounts } from './timelineMeta'
// #ifndef H5
import { timelineEvents } from './timelineData'
import { timelineDataGrade8Upper } from './timelineDataGrade8Upper'
import { timelineDataGrade8Lower } from './timelineDataGrade8Lower'
import { timelineDataGrade9 } from './timelineDataGrade9'
// #endif

// 六册插图文件（每课 1 张，共 123 张）
const TIMELINE_IMAGE_FILES = {
  1: 'hist-7a-01-01_yuanmou.png',
  2: 'hist-7a-02-01_nongye.png',
  3: 'hist-7a-03-01_yanhuang.png',
  4: 'hist-7a-04-01_xiazhou.png',
  5: 'hist-7a-05-01_chunqiu.png',
  6: 'hist-7a-06-01_zhanguo.png',
  7: 'hist-7a-07-01_baijia.png',
  8: 'hist-7a-08-01_shangzhou.png',
  9: 'hist-7a-09-01_qintongyi.png',
  10: 'hist-7a-10-01_qinmo.png',
  11: 'hist-7a-11-01_xihan.png',
  12: 'hist-7a-12-01_datongyi.png',
  13: 'hist-7a-13-01_donghan.png',
  14: 'hist-7a-14-01_sichou.png',
  15: 'hist-7a-15-01_qinhanwenhua.png',
  16: 'hist-7a-16-01_sanguo.png',
  17: 'hist-7a-17-01_xijin.png',
  18: 'hist-7a-18-01_dongjin.png',
  19: 'hist-7a-19-01_beiwei.png',
  20: 'hist-7a-20-01_nanbeichao.png',
  21: 'hist-7b-21-01_sui.png',
  22: 'hist-7b-22-01_zhenguan.png',
  23: 'hist-7b-23-01_kaiyuan.png',
  24: 'hist-7b-24-01_anshi.png',
  25: 'hist-7b-25-01_minzu.png',
  26: 'hist-7b-26-01_zhongwai.png',
  27: 'hist-7b-27-01_suitang.png',
  28: 'hist-7b-28-01_beisong.png',
  29: 'hist-7b-29-01_liaosong.png',
  30: 'hist-7b-30-01_yuan.png',
  31: 'hist-7b-31-01_songjingji.png',
  32: 'hist-7b-32-01_songkeji.png',
  33: 'hist-7b-33-01_songwaijiao.png',
  34: 'hist-7b-34-01_ming.png',
  35: 'hist-7b-35-01_mingwai.png',
  36: 'hist-7b-36-01_mingqing.png',
  37: 'hist-7b-37-01_bianjiang.png',
  38: 'hist-7b-38-01_junjichu.png',
  39: 'hist-7b-39-01_qingjingji.png',
  40: 'hist-7b-40-01_mingqingwen.png',
  41: 'hist-8a-41-01_yapian.png',
  42: 'hist-8a-42-01_yapian2.png',
  43: 'hist-8a-43-01_taiping.png',
  44: 'hist-8a-44-01_yangwu.png',
  45: 'hist-8a-45-01_jiawu.png',
  46: 'hist-8a-46-01_wuxu.png',
  47: 'hist-8a-47-01_yihetuan.png',
  48: 'hist-8a-48-01_sunzhongshan.png',
  49: 'hist-8a-49-01_xinhai.png',
  50: 'hist-8a-50-01_minguo.png',
  51: 'hist-8a-51-01_beiyang.png',
  52: 'hist-8a-52-01_xinwenhua.png',
  53: 'hist-8a-53-01_wusi.png',
  54: 'hist-8a-54-01_dang.png',
  55: 'hist-8a-55-01_beifa.png',
  56: 'hist-8a-56-01_jinggang.png',
  57: 'hist-8a-57-01_changzheng.png',
  58: 'hist-8a-58-01_kangzhan.png',
  59: 'hist-8a-59-01_quanminzu.png',
  60: 'hist-8a-60-01_zhengmian.png',
  61: 'hist-8b-61-01_jianguo.png',
  62: 'hist-8b-62-01_kangmei.png',
  63: 'hist-8b-63-01_tugai.png',
  64: 'hist-8b-64-01_gongye.png',
  65: 'hist-8b-65-01_sanda.png',
  66: 'hist-8b-66-01_jianxin.png',
  67: 'hist-8b-67-01_zhuanzhe.png',
  68: 'hist-8b-68-01_jingji.png',
  69: 'hist-8b-69-01_kaifang.png',
  70: 'hist-8b-70-01_zhongte.png',
  71: 'hist-8b-71-01_zhongguomeng.png',
  72: 'hist-8b-72-01_minzu.png',
  73: 'hist-8b-73-01_huigui.png',
  74: 'hist-8b-74-01_gangtie.png',
  75: 'hist-8b-75-01_waijiao.png',
  76: 'hist-8b-76-01_waijiao.png',
  77: 'hist-8b-77-01_keji.png',
  78: 'hist-8b-78-01_wenti.png',
  79: 'hist-8b-79-01_shenghuo.png',
  80: 'hist-8b-80-01_weilai.png',
  81: 'hist-9a-81-01_egypt.png',
  82: 'hist-9a-82-01_lianghe.png',
  83: 'hist-9a-83-01_india.png',
  84: 'hist-9a-84-01_greece.png',
  85: 'hist-9a-85-01_rome.png',
  86: 'hist-9a-86-01_greekroman.png',
  87: 'hist-9a-87-01_frank.png',
  88: 'hist-9a-88-01_manor.png',
  89: 'hist-9a-89-01_medcity.png',
  90: 'hist-9a-90-01_byzantium.png',
  91: 'hist-9a-91-01_japan.png',
  92: 'hist-9a-92-01_arab.png',
  93: 'hist-9a-93-01_westeurope.png',
  94: 'hist-9a-94-01_renaissance.png',
  95: 'hist-9a-95-01_xinhanglu.png',
  96: 'hist-9a-96-01_zhibo.png',
  97: 'hist-9a-97-01_uk.png',
  98: 'hist-9a-98-01_independence.png',
  99: 'hist-9a-99-01_france.png',
  100: 'hist-9a-100-01_gongye.png',
  101: 'hist-9a-101-01_marx.png',
  102: 'hist-9b-102-01_fankang.png',
  103: 'hist-9b-103-01_russia.png',
  104: 'hist-9b-104-01_neizhan.png',
  105: 'hist-9b-105-01_mingzhi.png',
  106: 'hist-9b-106-01_dianqi.png',
  107: 'hist-9b-107-01_gongyehua.png',
  108: 'hist-9b-108-01_science.png',
  109: 'hist-9b-109-01_yizhan.png',
  110: 'hist-9b-110-01_shiyue.png',
  111: 'hist-9b-111-01_fanersai.png',
  112: 'hist-9b-112-01_sulian.png',
  113: 'hist-9b-113-01_minzu.png',
  114: 'hist-9b-114-01_xinzheng.png',
  115: 'hist-9b-115-01_faxisi.png',
  116: 'hist-9b-116-01_wwii.png',
  117: 'hist-9b-117-01_coldwar.png',
  118: 'hist-9b-118-01_zibenzhuyi.png',
  119: 'hist-9b-119-01_shehui.png',
  120: 'hist-9b-120-01_afroasia.png',
  121: 'hist-9b-121-01_un_wto.png',
  122: 'hist-9b-122-01_shijie.png',
  123: 'hist-9b-123-01_modern.png'
}

// 小程序：六册事件数据在包内，直接静态合并
// #ifndef H5
const ALL_TIMELINE_EVENTS = {
  ...timelineEvents,
  ...timelineDataGrade8Upper,
  ...timelineDataGrade8Lower,
  ...timelineDataGrade9
}
// #endif

const BOOK_CONFIGS = [
  { key: 'grade7a', name: '七年级上册', shortName: '七上', volume: 'upper', range: [1, 20], assetFile: 'history-grade7a.json' },
  { key: 'grade7b', name: '七年级下册', shortName: '七下', volume: 'lower', range: [21, 40], assetFile: 'history-grade7b.json' },
  { key: 'grade8a', name: '八年级上册', shortName: '八上', volume: 'grade8a', range: [41, 60], assetFile: 'history-grade8a.json' },
  { key: 'grade8b', name: '八年级下册', shortName: '八下', volume: 'grade8b', range: [61, 80], assetFile: 'history-grade8b.json' },
  { key: 'grade9a', name: '九年级上册', shortName: '九上', volume: 'grade9a', range: [81, 101], assetFile: 'history-grade9a.json' },
  { key: 'grade9b', name: '九年级下册', shortName: '九下', volume: 'grade9b', range: [102, 123], assetFile: 'history-grade9b.json' }
]

function buildChapter(chapterNum) {
  const chapterTag = `第${chapterNum}课`
  const imageFile = TIMELINE_IMAGE_FILES[chapterNum]
  // #ifndef H5
  const events = ALL_TIMELINE_EVENTS[chapterTag] || []
  // #endif
  // #ifdef H5
  const events = []
  // #endif
  return {
    chapterTag,
    chapterNum,
    name: historyChapterNames[chapterTag] || '',
    eventCount: timelineEventCounts[chapterNum] || 0,
    events,
    // 真实第 1 关 id（下册自动带 L 前缀）
    levelId: buildLevelId(chapterNum, 1, 'history'),
    // 传给探险地图的册别参数
    image: imageFile ? `geo-map/history-timeline/${imageFile}` : ''
  }
}

export const historyTimelineBooks = BOOK_CONFIGS.map(book => {
  const chapters = []
  for (let n = book.range[0]; n <= book.range[1]; n++) {
    chapters.push(buildChapter(n))
  }
  return {
    ...book,
    chapters,
    chapterCount: chapters.length,
    eventCount: chapters.reduce((sum, ch) => sum + ch.eventCount, 0),
    imageCount: chapters.filter(ch => ch.image).length
  }
})

export const historyTimelineBookMap = historyTimelineBooks.reduce((map, book) => {
  map[book.key] = book
  return map
}, {})

/**
 * 按册读取事件：H5 走 static/timeline 外置 JSON，小程序直接用包内数据。
 * 返回「课号 → 事件数组」对象；失败时返回空对象，交给页面走空态。
 */
const BOOK_EVENT_CACHE = new Map()

export async function loadBookEvents(bookKey) {
  const book = historyTimelineBookMap[bookKey]
  if (!book) return {}
  if (BOOK_EVENT_CACHE.has(bookKey)) return BOOK_EVENT_CACHE.get(bookKey)

  // #ifndef H5
  const local = {}
  book.chapters.forEach((chapter) => {
    local[chapter.chapterTag] = chapter.events || []
  })
  BOOK_EVENT_CACHE.set(bookKey, local)
  return local
  // #endif

  // #ifdef H5
  try {
    const res = await fetch(`./static/timeline/${book.assetFile}`, { cache: 'default' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    BOOK_EVENT_CACHE.set(bookKey, data)
    return data
  } catch (err) {
    console.warn('[timeline] 本册事件加载失败：', err && err.message)
    return {}
  }
  // #endif
}

/**
 * 按事件 id 读取单条事件；id 前缀（ls-7a/7b/8a/8b/9a/9b）决定所属册。
 */
export async function loadEventById(eventId) {
  const match = /^ls-(7a|7b|8a|8b|9a|9b)-/.exec(String(eventId || ''))
  if (!match) return null
  const bookKey = `grade${match[1]}`
  const data = await loadBookEvents(bookKey)
  const chapters = Object.keys(data)
  for (const chapterTag of chapters) {
    const hit = (data[chapterTag] || []).find(event => event.id === eventId)
    if (hit) return hit
  }
  return null
}
