/**
 * 历史时间轴六册课轴数据
 *
 * 只做「接线」：把已有的事件数据（七上/七下 timelineData.js、
 * 八上 timelineDataGrade8Upper.js、八下 timelineDataGrade8Lower.js、
 * 九上/九下 timelineDataGrade9.js）与已有插图
 * （static/geo-map/history-timeline/）按课号对齐，
 * 并给出每课真实第 1 关 levelId。不新增图片。
 */

import { timelineEvents } from './timelineData'
import { timelineDataGrade8Upper } from './timelineDataGrade8Upper'
import { timelineDataGrade8Lower } from './timelineDataGrade8Lower'
import { timelineDataGrade9 } from './timelineDataGrade9'
import { historyChapterNames } from './chapterConfig'
import { buildLevelId } from './levelUtils'

// 六册已存在的插图文件（每课 1 张，共 81 张）
const TIMELINE_IMAGE_FILES = {
  4: 'hist-7a-04-01_xiazhou.png',
  6: 'hist-7a-06-01_zhanguo.png',
  9: 'hist-7a-09-01_qintongyi.png',
  10: 'hist-7a-10-01_qinmo.png',
  13: 'hist-7a-13-01_donghan.png',
  14: 'hist-7a-14-01_sichou.png',
  16: 'hist-7a-16-01_sanguo.png',
  17: 'hist-7a-17-01_xijin.png',
  18: 'hist-7a-18-01_dongjin.png',
  19: 'hist-7a-19-01_beiwei.png',
  21: 'hist-7b-21-01_sui.png',
  22: 'hist-7b-22-01_zhenguan.png',
  24: 'hist-7b-24-01_anshi.png',
  25: 'hist-7b-25-01_minzu.png',
  29: 'hist-7b-29-01_liaosong.png',
  30: 'hist-7b-30-01_yuan.png',
  34: 'hist-7b-34-01_ming.png',
  35: 'hist-7b-35-01_mingwai.png',
  36: 'hist-7b-36-01_mingqing.png',
  37: 'hist-7b-37-01_bianjiang.png',
  41: 'hist-8a-41-01_yapian.png',
  42: 'hist-8a-42-01_yapian2.png',
  43: 'hist-8a-43-01_taiping.png',
  44: 'hist-8a-44-01_yangwu.png',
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
  95: 'hist-9a-95-01_xinhanglu.png',
  96: 'hist-9a-96-01_zhibo.png',
  97: 'hist-9a-97-01_uk.png',
  98: 'hist-9a-98-01_independence.png',
  99: 'hist-9a-99-01_france.png',
  100: 'hist-9a-100-01_gongye.png',
  101: 'hist-9a-101-01_marx.png',
  102: 'hist-9b-102-01_fankang.png',
  104: 'hist-9b-104-01_neizhan.png',
  105: 'hist-9b-105-01_mingzhi.png',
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
  122: 'hist-9b-122-01_shijie.png'
}

// 六册事件数据合并：第 1-80 课沿用既有数据，81-123 由九年级数据补齐
const ALL_TIMELINE_EVENTS = {
  ...timelineEvents,
  ...timelineDataGrade8Upper,
  ...timelineDataGrade8Lower,
  ...timelineDataGrade9
}

const BOOK_CONFIGS = [
  { key: 'grade7a', name: '七年级上册', shortName: '七上', volume: 'upper', range: [1, 20] },
  { key: 'grade7b', name: '七年级下册', shortName: '七下', volume: 'lower', range: [21, 40] },
  { key: 'grade8a', name: '八年级上册', shortName: '八上', volume: 'grade8a', range: [41, 60] },
  { key: 'grade8b', name: '八年级下册', shortName: '八下', volume: 'grade8b', range: [61, 80] },
  { key: 'grade9a', name: '九年级上册', shortName: '九上', volume: 'grade9a', range: [81, 101] },
  { key: 'grade9b', name: '九年级下册', shortName: '九下', volume: 'grade9b', range: [102, 123] }
]

function buildChapter(chapterNum) {
  const chapterTag = `第${chapterNum}课`
  const events = ALL_TIMELINE_EVENTS[chapterTag] || []
  const imageFile = TIMELINE_IMAGE_FILES[chapterNum]
  return {
    chapterTag,
    chapterNum,
    name: historyChapterNames[chapterTag] || '',
    eventCount: events.length,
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
