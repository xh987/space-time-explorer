/**
 * 历史「时间轴排序」试点题库。
 *
 * 内容摘自 src/static/timeline/history-grade*.json 里的事件（id、标题、日期、简介一致），
 * 只保留试点需要的 4 组共 16 个事件，避免把整册 200KB+ 的时间轴数据打进分包。
 * 每组事件按正确的时间先后排列，whyAfter 说明「它为什么排在上一个事件之后」。
 *
 * 入口挂在每组最后一个事件的所属课：学生学完这一串，正好用来整理顺序。
 */

export const TIMELINE_SEQUENCE_SETS = [
  {
    id: 'modernization',
    title: '近代化探索的四步',
    subtitle: '器物 → 制度 → 思想',
    volume: 'grade8a',
    lessons: [52],
    summary: '从学技术（洋务运动）到改制度（戊戌变法、辛亥革命）再到变思想（新文化运动），近代化探索一层比一层深入。',
    events: [
      {
        id: 'ls-8a-44-1',
        title: '安庆内军械所创办',
        date: '1861年',
        icon: '⚙️',
        brief: '曾国藩创办近代第一家军事工业，标志洋务运动开始',
        whyAfter: ''
      },
      {
        id: 'ls-8a-46-1',
        title: '公车上书',
        date: '1895年5月',
        icon: '📜',
        brief: '甲午战败后康有为、梁启超联合举人上书，拉开维新变法序幕',
        whyAfter: '洋务运动只学西方技术、不改制度，甲午战败说明器物层面走不通，才有维新派要求变法。'
      },
      {
        id: 'ls-8a-49-1',
        title: '武昌起义',
        date: '1911年10月10日',
        icon: '🔥',
        brief: '革命党人发动武装起义，辛亥革命爆发',
        whyAfter: '戊戌变法被镇压，说明改良道路走不通，革命派转而用武力推翻清朝。'
      },
      {
        id: 'ls-8a-52-1',
        title: '《新青年》创办',
        date: '1915年9月',
        icon: '📖',
        brief: '陈独秀创办《新青年》，标志新文化运动兴起',
        whyAfter: '辛亥革命后共和制度有名无实，先进知识分子认识到还要改造思想，才有新文化运动。'
      }
    ]
  },
  {
    id: 'invasion-wars',
    title: '列强侵华的四场战争',
    subtitle: '侵略一次比一次深入',
    volume: 'grade8a',
    lessons: [47],
    summary: '四次侵华战争从沿海打到北京，中国半殖民地半封建社会的程度一步步加深。',
    events: [
      {
        id: 'ls-8a-41-2',
        title: '鸦片战争爆发',
        date: '1840年6月',
        icon: '⚔️',
        brief: '英国以虎门销烟为借口发动侵华战争',
        whyAfter: ''
      },
      {
        id: 'ls-8a-42-1',
        title: '英法联军攻占广州',
        date: '1856年10月',
        icon: '🏰',
        brief: '英法联合发动第二次鸦片战争，攻占广州',
        whyAfter: '第一次鸦片战争后列强不满足已得特权，为进一步打开中国市场，发动第二次鸦片战争。'
      },
      {
        id: 'ls-8a-45-1',
        title: '甲午中日战争爆发',
        date: '1894年7月',
        icon: '⚔️',
        brief: '日本蓄意挑起侵华战争',
        whyAfter: '列强侵略从沿海深入内地，日本明治维新后积极对外扩张，发动甲午中日战争。'
      },
      {
        id: 'ls-8a-47-2',
        title: '八国联军侵华',
        date: '1900年6月',
        icon: '🌍',
        brief: '英、美、俄、日、法、德、意、奥八国联合侵华',
        whyAfter: '甲午战败后列强掀起瓜分中国狂潮，中国人民反抗引发义和团运动，八国联军借机侵华。'
      }
    ]
  },
  {
    id: 'age-of-discovery',
    title: '新航路开辟的四个航程',
    subtitle: '从好望角到环球航行',
    volume: 'grade9a',
    lessons: [95],
    summary: '四次远航把世界连成一体，也开启了欧洲殖民扩张和世界市场的雏形。',
    events: [
      {
        id: 'ls-9a-95-1',
        title: '迪亚士到达好望角',
        date: '1488年',
        icon: '⛵',
        brief: '迪亚士率船队到达非洲南端好望角',
        whyAfter: ''
      },
      {
        id: 'ls-9a-95-2',
        title: '哥伦布到达美洲',
        date: '1492年',
        icon: '🧭',
        brief: '哥伦布率船队横渡大西洋到达美洲',
        whyAfter: '迪亚士打开了绕非洲南端航行的方向，哥伦布则向西横渡大西洋，寻找通往东方的新航路。'
      },
      {
        id: 'ls-9a-95-3',
        title: '达·伽马到达印度',
        date: '1497—1498年',
        icon: '🚢',
        brief: '达·伽马率船队绕过好望角到达印度',
        whyAfter: '哥伦布到达的是美洲，达·伽马沿着迪亚士的航线绕过好望角，真正到达了印度。'
      },
      {
        id: 'ls-9a-95-4',
        title: '麦哲伦船队环球航行',
        date: '1519—1522年',
        icon: '🌍',
        brief: '麦哲伦船队完成人类首次环球航行',
        whyAfter: '前三次航行分别到达非洲南端、美洲和印度，麦哲伦船队继续向西，最终证明了地球是圆的。'
      }
    ]
  },
  {
    id: 'wwi',
    title: '第一次世界大战的进程',
    subtitle: '从导火线到停战',
    volume: 'grade9b',
    lessons: [109],
    summary: '萨拉热窝事件点燃战火，大战陷入僵持，凡尔登战役后德国元气大伤，最终在 1918 年投降。',
    events: [
      {
        id: 'ls-9b-109-1',
        title: '萨拉热窝事件',
        date: '1914年6月28日',
        icon: '🔫',
        brief: '奥匈帝国皇储在萨拉热窝被刺杀',
        whyAfter: ''
      },
      {
        id: 'ls-9b-109-2',
        title: '第一次世界大战爆发',
        date: '1914年7月',
        icon: '⚔️',
        brief: '奥匈帝国对塞尔维亚宣战，欧洲大国相继参战',
        whyAfter: '萨拉热窝事件成为导火线，奥匈帝国借此对塞尔维亚宣战，欧洲大国相继卷入。'
      },
      {
        id: 'ls-9b-109-3',
        title: '凡尔登战役',
        date: '1916年',
        icon: '💥',
        brief: '德国与法国军队在凡尔登展开长期激战',
        whyAfter: '大战爆发后战线长期僵持，1916 年德军进攻凡尔登，企图打破僵局。'
      },
      {
        id: 'ls-9b-109-4',
        title: '德国投降',
        date: '1918年11月',
        icon: '🏳️',
        brief: '德国签署停战协定，第一次世界大战结束',
        whyAfter: '凡尔登战役后德军元气大伤，协约国转入反攻，德国最终投降，一战结束。'
      }
    ]
  }
]

function chapterNo(value) {
  const matched = String(value == null ? '' : value).match(/(\d+)/)
  return matched ? Number(matched[1]) : 0
}

/**
 * 按「学科 + 册 + 课」取可用的排序题。
 * 非历史、册不匹配、或本课没有配置时返回空数组，页面据此不显示入口。
 */
export function getTimelineSequencePuzzles({ subject, volume, chapter } = {}) {
  if (subject !== 'history') return []
  const key = String(volume || '')
  const no = chapterNo(chapter)
  if (!no) return []
  return TIMELINE_SEQUENCE_SETS.filter((set) => {
    if (set.volume !== key) return false
    return set.lessons.indexOf(no) !== -1
  })
}
