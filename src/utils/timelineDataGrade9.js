/**
 * 九年级世界历史时间轴事件（第 81-123 课）
 *
 * 只记录教材口径的时间与事件事实，不写评价性、观点性内容。
 * 每课 2-4 条，levelId 由 buildLevelId 生成，与题库关卡保持一致。
 */

import { buildLevelId } from './levelUtils'

const DEFAULT_COLORS = ['#8B4513', '#B8860B', '#2E8B57', '#4682B4', '#8B008B', '#CD5C5C']

function makeChapterEvents(chapterNum, items) {
  const chapterTag = `第${chapterNum}课`
  const bookKey = chapterNum <= 101 ? '9a' : '9b'
  return items.map((item, index) => ({
    id: `ls-${bookKey}-${chapterNum}-${index + 1}`,
    date: item.date,
    year: item.year,
    title: item.title,
    brief: item.brief,
    location: item.location,
    figures: item.figures || [],
    chapter: chapterTag,
    unlockLevel: buildLevelId(chapterNum, index + 1, 'history'),
    icon: item.icon,
    color: item.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length]
  }))
}

const GRADE9_CHAPTERS = {
  // ===== 九年级上册（第 81-101 课）=====
  81: [
    { date: '约公元前3100年', year: -3100, title: '古埃及初步统一', brief: '尼罗河流域的若干小国初步实现统一', location: '尼罗河流域', figures: ['美尼斯'], icon: '🏺' },
    { date: '约公元前2560年', year: -2560, title: '胡夫金字塔修建', brief: '古埃及国王胡夫在位期间修建金字塔', location: '吉萨', figures: ['胡夫'], icon: '🔺' },
    { date: '公元前525年', year: -525, title: '波斯占领埃及', brief: '波斯帝国出兵占领埃及，古埃及独立统治结束', location: '埃及', figures: ['冈比西斯二世'], icon: '⚔️' }
  ],
  82: [
    { date: '约公元前3500年', year: -3500, title: '两河流域出现城市国家', brief: '苏美尔人在两河流域南部建立若干城市国家', location: '两河流域南部', figures: ['苏美尔人'], icon: '🏙️' },
    { date: '约公元前18世纪', year: -1800, title: '汉谟拉比统一两河流域', brief: '巴比伦国王汉谟拉比统一两河流域', location: '巴比伦', figures: ['汉谟拉比'], icon: '👑' },
    { date: '公元前539年', year: -539, title: '波斯占领巴比伦', brief: '波斯帝国军队攻占巴比伦城', location: '巴比伦', figures: ['居鲁士二世'], icon: '⚔️' }
  ],
  83: [
    { date: '约公元前23世纪', year: -2300, title: '印度河流域城市文明', brief: '哈拉帕和摩亨佐·达罗等城市在印度河流域兴起', location: '印度河流域', figures: [], icon: '🏛️' },
    { date: '公元前1500年左右', year: -1500, title: '雅利安人进入印度', brief: '雅利安人进入印度河流域，种姓制度逐渐形成', location: '印度河流域', figures: ['雅利安人'], icon: '🐎' },
    { date: '公元前3世纪', year: -300, title: '阿育王统一印度', brief: '孔雀王朝国王阿育王统一印度半岛大部分地区', location: '印度', figures: ['阿育王'], icon: '☸️' }
  ],
  84: [
    { date: '公元前8世纪', year: -800, title: '希腊城邦出现', brief: '古希腊出现雅典、斯巴达等众多城邦', location: '希腊', figures: [], icon: '🏛️' },
    { date: '公元前5世纪', year: -500, title: '雅典民主政治达到高峰', brief: '伯里克利主政时期，雅典公民大会等机构运行', location: '雅典', figures: ['伯里克利'], icon: '🗳️' },
    { date: '公元前334年', year: -334, title: '亚历山大东征开始', brief: '马其顿国王亚历山大率军进攻波斯帝国', location: '小亚细亚', figures: ['亚历山大'], icon: '⚔️' }
  ],
  85: [
    { date: '公元前509年', year: -509, title: '罗马共和国建立', brief: '罗马废除君主制，建立共和国', location: '罗马', figures: [], icon: '🏛️' },
    { date: '公元前27年', year: -27, title: '罗马帝国建立', brief: '屋大维建立元首制，掌握罗马国家大权', location: '罗马', figures: ['屋大维'], icon: '👑' },
    { date: '公元476年', year: 476, title: '西罗马帝国灭亡', brief: '西罗马帝国末代皇帝被废黜', location: '罗马', figures: ['罗慕路斯·奥古斯都'], icon: '💥' }
  ],
  86: [
    { date: '公元前9—前8世纪', year: -800, title: '《荷马史诗》形成', brief: '《伊利亚特》和《奥德赛》在古希腊流传并整理', location: '古希腊', figures: ['荷马'], icon: '📜' },
    { date: '公元前450年左右', year: -450, title: '《十二铜表法》颁布', brief: '罗马颁布刻于铜板的成文法', location: '罗马', figures: [], icon: '⚖️' }
  ],
  87: [
    { date: '1世纪', year: 100, title: '基督教产生', brief: '基督教在巴勒斯坦地区产生', location: '巴勒斯坦', figures: ['耶稣'], icon: '✝️' },
    { date: '481年', year: 481, title: '法兰克王国建立', brief: '克洛维建立法兰克王国', location: '高卢', figures: ['克洛维'], icon: '👑' },
    { date: '800年', year: 800, title: '查理曼加冕', brief: '教皇为查理曼加冕称帝', location: '罗马', figures: ['查理曼'], icon: '⛪' }
  ],
  88: [
    { date: '8世纪', year: 700, title: '采邑制推行', brief: '法兰克王国推行采邑制，以土地分封为纽带', location: '法兰克王国', figures: ['查理·马特'], icon: '🌾' },
    { date: '9世纪', year: 800, title: '西欧庄园流行', brief: '西欧乡村普遍形成自给自足的庄园', location: '西欧', figures: [], icon: '🏘️' }
  ],
  89: [
    { date: '10世纪', year: 900, title: '西欧城市重新兴起', brief: '西欧出现一批商业和手工业城市', location: '西欧', figures: [], icon: '🏙️' },
    { date: '12世纪', year: 1100, title: '大学兴起', brief: '巴黎大学、牛津大学等中世纪大学建立', location: '西欧', figures: [], icon: '🎓' }
  ],
  90: [
    { date: '395年', year: 395, title: '罗马帝国分裂', brief: '罗马帝国分为东西两部分，拜占庭帝国延续东半部', location: '罗马', figures: ['狄奥多西一世'], icon: '🔱' },
    { date: '529年', year: 529, title: '《查士丁尼法典》编纂', brief: '拜占庭皇帝查士丁尼组织编纂法典', location: '君士坦丁堡', figures: ['查士丁尼'], icon: '⚖️' },
    { date: '1453年', year: 1453, title: '君士坦丁堡陷落', brief: '奥斯曼帝国军队攻占君士坦丁堡，拜占庭帝国灭亡', location: '君士坦丁堡', figures: ['穆罕默德二世'], icon: '💥' }
  ],
  91: [
    { date: '5世纪', year: 500, title: '大和政权统一日本', brief: '大和政权统一日本大部分地区', location: '日本', figures: [], icon: '🏯' },
    { date: '646年', year: 646, title: '大化改新开始', brief: '日本以唐朝制度为蓝本推行政治经济改革', location: '日本', figures: ['孝德天皇'], icon: '📜' },
    { date: '1192年', year: 1192, title: '镰仓幕府建立', brief: '源赖朝取得征夷大将军称号，建立幕府', location: '镰仓', figures: ['源赖朝'], icon: '⚔️' }
  ],
  92: [
    { date: '7世纪初', year: 600, title: '伊斯兰教创立', brief: '穆罕默德在阿拉伯半岛创立伊斯兰教', location: '麦加', figures: ['穆罕默德'], icon: '🕌' },
    { date: '622年', year: 622, title: '迁往麦地那', brief: '穆罕默德率信徒迁往麦地那，建立穆斯林公社', location: '麦地那', figures: ['穆罕默德'], icon: '🐪' },
    { date: '8世纪', year: 700, title: '阿拉伯帝国形成', brief: '阿拉伯帝国疆域扩展到亚、非、欧三洲', location: '西亚', figures: [], icon: '🗺️' }
  ],
  93: [
    { date: '11世纪', year: 1000, title: '租地农场出现', brief: '西欧农村出现租地农场，土地集中经营', location: '西欧', figures: [], icon: '🚜' },
    { date: '13世纪', year: 1200, title: '手工工场出现', brief: '西欧出现分散和集中的手工工场', location: '西欧', figures: [], icon: '🧵' }
  ],
  94: [
    { date: '14世纪', year: 1300, title: '文艺复兴兴起', brief: '文艺复兴运动在意大利兴起', location: '意大利', figures: [], icon: '🎨' },
    { date: '16世纪', year: 1500, title: '莎士比亚创作戏剧', brief: '莎士比亚创作《哈姆雷特》等戏剧作品', location: '英国', figures: ['莎士比亚'], icon: '🎭' }
  ],
  95: [
    { date: '1488年', year: 1488, title: '迪亚士到达好望角', brief: '迪亚士率船队到达非洲南端好望角', location: '好望角', figures: ['迪亚士'], icon: '⛵' },
    { date: '1492年', year: 1492, title: '哥伦布到达美洲', brief: '哥伦布率船队横渡大西洋到达美洲', location: '美洲', figures: ['哥伦布'], icon: '🚢' },
    { date: '1497—1498年', year: 1497, title: '达·伽马到达印度', brief: '达·伽马率船队绕过好望角到达印度', location: '印度', figures: ['达·伽马'], icon: '⛵' },
    { date: '1519—1522年', year: 1519, title: '麦哲伦船队环球航行', brief: '麦哲伦船队完成人类首次环球航行', location: '大西洋、太平洋', figures: ['麦哲伦'], icon: '🌍' }
  ],
  96: [
    { date: '16世纪', year: 1500, title: '葡萄牙、西班牙殖民扩张', brief: '葡萄牙和西班牙在美洲、亚洲建立殖民据点', location: '美洲、亚洲', figures: [], icon: '🏴' },
    { date: '1600年', year: 1600, title: '英国东印度公司成立', brief: '英国成立东印度公司，经营东方贸易', location: '伦敦', figures: [], icon: '🏢' },
    { date: '17世纪', year: 1600, title: '英国三角贸易', brief: '英国商船在欧洲、非洲、美洲之间开展三角贸易', location: '大西洋', figures: [], icon: '🚢' }
  ],
  97: [
    { date: '1640年', year: 1640, title: '英国议会重新召开', brief: '英国国王查理一世重新召开议会，革命开始', location: '伦敦', figures: ['查理一世'], icon: '🏛️' },
    { date: '1649年', year: 1649, title: '查理一世被处死', brief: '英国议会处死国王查理一世', location: '伦敦', figures: ['查理一世'], icon: '⚖️' },
    { date: '1688年', year: 1688, title: '光荣革命', brief: '英国议会邀请威廉和玛丽入主英国，推翻詹姆斯二世', location: '伦敦', figures: ['威廉三世', '玛丽二世'], icon: '🔄' },
    { date: '1689年', year: 1689, title: '《权利法案》颁布', brief: '英国议会通过《权利法案》，限制国王权力', location: '伦敦', figures: [], icon: '📜' }
  ],
  98: [
    { date: '1775年', year: 1775, title: '来克星顿枪声', brief: '北美民兵与英军在来克星顿交火，独立战争开始', location: '来克星顿', figures: [], icon: '💥' },
    { date: '1776年7月4日', year: 1776, title: '《独立宣言》发表', brief: '大陆会议通过《独立宣言》，宣布北美殖民地独立', location: '费城', figures: ['华盛顿', '杰斐逊'], icon: '📜' },
    { date: '1783年', year: 1783, title: '英国承认美国独立', brief: '英美签署《巴黎条约》，英国承认美国独立', location: '巴黎', figures: [], icon: '🤝' },
    { date: '1787年', year: 1787, title: '美国宪法制定', brief: '费城制宪会议制定美国联邦宪法', location: '费城', figures: ['华盛顿'], icon: '⚖️' }
  ],
  99: [
    { date: '1789年7月14日', year: 1789, title: '攻占巴士底狱', brief: '巴黎民众攻占巴士底狱，法国大革命爆发', location: '巴黎', figures: [], icon: '💥' },
    { date: '1792年', year: 1792, title: '法兰西第一共和国成立', brief: '法国废除君主制，建立共和国', location: '巴黎', figures: [], icon: '🏛️' },
    { date: '1804年', year: 1804, title: '拿破仑称帝', brief: '拿破仑建立法兰西第一帝国', location: '巴黎', figures: ['拿破仑'], icon: '👑' },
    { date: '1815年', year: 1815, title: '滑铁卢战役', brief: '拿破仑军队在滑铁卢战败', location: '滑铁卢', figures: ['拿破仑'], icon: '⚔️' }
  ],
  100: [
    { date: '1765年', year: 1765, title: '珍妮机发明', brief: '哈格里夫斯发明珍妮纺纱机', location: '英国', figures: ['哈格里夫斯'], icon: '🧵' },
    { date: '1785年', year: 1785, title: '改良蒸汽机投入使用', brief: '瓦特改良的蒸汽机开始用于纺织工厂', location: '英国', figures: ['瓦特'], icon: '⚙️' },
    { date: '1825年', year: 1825, title: '蒸汽机车试车', brief: '斯蒂芬森设计的蒸汽机车在铁路上试车', location: '英国', figures: ['斯蒂芬森'], icon: '🚂' },
    { date: '1840年前后', year: 1840, title: '英国工业革命完成', brief: '英国大机器生产基本取代手工劳动', location: '英国', figures: [], icon: '🏭' }
  ],
  101: [
    { date: '1848年', year: 1848, title: '《共产党宣言》发表', brief: '马克思、恩格斯发表《共产党宣言》', location: '伦敦', figures: ['马克思', '恩格斯'], icon: '📕' },
    { date: '1864年', year: 1864, title: '第一国际成立', brief: '国际工人协会在伦敦成立', location: '伦敦', figures: ['马克思'], icon: '🌍' },
    { date: '1871年', year: 1871, title: '巴黎公社建立', brief: '巴黎工人起义，建立巴黎公社', location: '巴黎', figures: [], icon: '🚩' }
  ],

  // ===== 九年级下册（第 102-123 课）=====
  102: [
    { date: '1810年', year: 1810, title: '拉丁美洲独立运动开始', brief: '拉丁美洲人民开始反抗西班牙殖民统治', location: '拉丁美洲', figures: ['玻利瓦尔', '圣马丁'], icon: '🌎' },
    { date: '1822年', year: 1822, title: '巴西独立', brief: '巴西脱离葡萄牙统治宣布独立', location: '巴西', figures: [], icon: '🇧🇷' },
    { date: '1857—1859年', year: 1857, title: '印度民族大起义', brief: '印度士兵和民众发动反英民族大起义', location: '印度', figures: [], icon: '⚔️' }
  ],
  103: [
    { date: '18世纪初', year: 1700, title: '彼得一世改革', brief: '俄国沙皇彼得一世推行军事、经济和社会改革', location: '俄国', figures: ['彼得一世'], icon: '👑' },
    { date: '1861年', year: 1861, title: '废除农奴制', brief: '俄国颁布法令废除农奴制', location: '俄国', figures: ['亚历山大二世'], icon: '📜' }
  ],
  104: [
    { date: '1861年', year: 1861, title: '美国内战爆发', brief: '美国南方与北方之间的内战爆发', location: '美国', figures: ['林肯'], icon: '💥' },
    { date: '1862年', year: 1862, title: '《解放黑人奴隶宣言》颁布', brief: '林肯颁布宣言，宣布解放南方叛乱各州奴隶', location: '华盛顿', figures: ['林肯'], icon: '📜' },
    { date: '1865年', year: 1865, title: '美国内战结束', brief: '南方军队投降，美国内战结束', location: '美国', figures: ['林肯'], icon: '🏳️' }
  ],
  105: [
    { date: '1868年', year: 1868, title: '明治维新开始', brief: '日本明治政府推行政治、经济、军事改革', location: '日本', figures: ['明治天皇'], icon: '📜' },
    { date: '1871年', year: 1871, title: '废藩置县', brief: '日本废除藩国，设立府县，加强中央集权', location: '日本', figures: [], icon: '🗺️' }
  ],
  106: [
    { date: '1866年', year: 1866, title: '发电机研制成功', brief: '西门子研制出实用发电机', location: '德国', figures: ['西门子'], icon: '⚡' },
    { date: '1879年', year: 1879, title: '电灯发明', brief: '爱迪生研制出耐用白炽灯', location: '美国', figures: ['爱迪生'], icon: '💡' },
    { date: '1885年', year: 1885, title: '汽车制造成功', brief: '本茨制造出内燃机驱动的汽车', location: '德国', figures: ['本茨'], icon: '🚗' }
  ],
  107: [
    { date: '19世纪中期', year: 1850, title: '工业化国家人口增长', brief: '工业化国家人口数量明显增加', location: '欧洲', figures: [], icon: '👥' },
    { date: '19世纪中期', year: 1850, title: '城市化推进', brief: '大量人口进入工业城市，城市规模扩大', location: '欧洲', figures: [], icon: '🏙️' }
  ],
  108: [
    { date: '1687年', year: 1687, title: '《自然哲学的数学原理》发表', brief: '牛顿发表著作，提出万有引力定律等', location: '英国', figures: ['牛顿'], icon: '🔭' },
    { date: '1859年', year: 1859, title: '《物种起源》发表', brief: '达尔文发表著作，提出生物进化论', location: '英国', figures: ['达尔文'], icon: '🧬' },
    { date: '1804年', year: 1804, title: '《英雄交响曲》完成', brief: '贝多芬完成第三交响曲《英雄交响曲》', location: '维也纳', figures: ['贝多芬'], icon: '🎼' }
  ],
  109: [
    { date: '1914年6月28日', year: 1914, title: '萨拉热窝事件', brief: '奥匈帝国皇储在萨拉热窝被刺杀', location: '萨拉热窝', figures: [], icon: '💥' },
    { date: '1914年7月', year: 1914, title: '第一次世界大战爆发', brief: '奥匈帝国对塞尔维亚宣战，欧洲大国相继参战', location: '欧洲', figures: [], icon: '⚔️' },
    { date: '1916年', year: 1916, title: '凡尔登战役', brief: '德国与法国军队在凡尔登展开长期激战', location: '凡尔登', figures: [], icon: '💣' },
    { date: '1918年11月', year: 1918, title: '德国投降', brief: '德国签署停战协定，第一次世界大战结束', location: '法国', figures: [], icon: '🏳️' }
  ],
  110: [
    { date: '1917年3月', year: 1917, title: '俄国二月革命', brief: '俄国爆发二月革命，沙皇尼古拉二世退位', location: '彼得格勒', figures: [], icon: '🔄' },
    { date: '1917年11月7日', year: 1917, title: '十月革命', brief: '布尔什维克党领导武装起义，建立苏维埃政权', location: '彼得格勒', figures: ['列宁'], icon: '🚩' }
  ],
  111: [
    { date: '1919年1—6月', year: 1919, title: '巴黎和会召开', brief: '战胜国在巴黎召开和会，讨论战后安排', location: '巴黎', figures: [], icon: '🏛️' },
    { date: '1919年6月', year: 1919, title: '《凡尔赛条约》签署', brief: '协约国与德国签署《凡尔赛条约》', location: '凡尔赛宫', figures: [], icon: '📜' },
    { date: '1921—1922年', year: 1921, title: '华盛顿会议召开', brief: '美国等国在华盛顿召开会议，讨论亚太秩序', location: '华盛顿', figures: [], icon: '🏛️' },
    { date: '1922年', year: 1922, title: '《九国公约》签署', brief: '九国代表签署公约，涉及中国问题', location: '华盛顿', figures: [], icon: '📜' }
  ],
  112: [
    { date: '1921年', year: 1921, title: '新经济政策开始', brief: '苏俄开始实行新经济政策', location: '苏俄', figures: ['列宁'], icon: '🌾' },
    { date: '1928年', year: 1928, title: '第一个五年计划开始', brief: '苏联开始实施第一个五年计划', location: '苏联', figures: ['斯大林'], icon: '🏭' },
    { date: '1936年', year: 1936, title: '苏联新宪法颁布', brief: '苏联颁布新宪法，确立社会主义制度', location: '苏联', figures: ['斯大林'], icon: '📜' }
  ],
  113: [
    { date: '1919年', year: 1919, title: '埃及华夫脱运动', brief: '埃及华夫脱党领导反英运动', location: '埃及', figures: [], icon: '✊' },
    { date: '1920—1922年', year: 1920, title: '印度非暴力不合作运动', brief: '甘地领导印度人民开展非暴力不合作运动', location: '印度', figures: ['甘地'], icon: '🕊️' },
    { date: '1934年', year: 1934, title: '墨西哥卡德纳斯改革', brief: '墨西哥总统卡德纳斯推行土地和石油改革', location: '墨西哥', figures: ['卡德纳斯'], icon: '🌽' }
  ],
  114: [
    { date: '1929—1933年', year: 1929, title: '资本主义世界经济大危机', brief: '资本主义世界爆发严重经济危机', location: '资本主义世界', figures: [], icon: '📉' },
    { date: '1933年', year: 1933, title: '罗斯福新政开始', brief: '美国总统罗斯福推行国家干预经济的新政', location: '美国', figures: ['罗斯福'], icon: '🏛️' }
  ],
  115: [
    { date: '1931年', year: 1931, title: '九一八事变', brief: '日本关东军发动九一八事变，侵占中国东北', location: '沈阳', figures: [], icon: '💥' },
    { date: '1933年', year: 1933, title: '希特勒出任德国总理', brief: '希特勒出任德国总理，纳粹党掌握政权', location: '柏林', figures: ['希特勒'], icon: '👤' },
    { date: '1938年', year: 1938, title: '慕尼黑协定签署', brief: '英、法、德、意签署慕尼黑协定', location: '慕尼黑', figures: [], icon: '📜' }
  ],
  116: [
    { date: '1939年9月1日', year: 1939, title: '德国突袭波兰', brief: '德国军队突袭波兰，第二次世界大战全面爆发', location: '波兰', figures: [], icon: '💥' },
    { date: '1941年12月7日', year: 1941, title: '日本偷袭珍珠港', brief: '日本军队偷袭珍珠港，太平洋战争爆发', location: '珍珠港', figures: [], icon: '💣' },
    { date: '1942—1943年', year: 1942, title: '斯大林格勒战役', brief: '苏联军队在斯大林格勒击败德国军队', location: '斯大林格勒', figures: [], icon: '⚔️' },
    { date: '1945年9月2日', year: 1945, title: '第二次世界大战结束', brief: '日本签署投降书，第二次世界大战结束', location: '东京湾', figures: [], icon: '🏳️' }
  ],
  117: [
    { date: '1947年', year: 1947, title: '杜鲁门主义出台', brief: '美国总统杜鲁门提出遏制共产主义的政策', location: '华盛顿', figures: ['杜鲁门'], icon: '📢' },
    { date: '1949年', year: 1949, title: '北约成立', brief: '美国等西方国家成立北大西洋公约组织', location: '华盛顿', figures: [], icon: '🛡️' },
    { date: '1955年', year: 1955, title: '华约成立', brief: '苏联等社会主义国家成立华沙条约组织', location: '华沙', figures: [], icon: '🛡️' },
    { date: '1991年', year: 1991, title: '冷战结束', brief: '苏联解体，两极格局结束', location: '苏联', figures: [], icon: '🔄' }
  ],
  118: [
    { date: '20世纪50—70年代', year: 1950, title: '资本主义国家经济快速发展', brief: '主要资本主义国家经济持续增长', location: '西欧、北美', figures: [], icon: '📈' },
    { date: '20世纪60年代', year: 1960, title: '社会福利制度扩展', brief: '主要资本主义国家完善社会福利制度', location: '西欧、北美', figures: [], icon: '🏥' }
  ],
  119: [
    { date: '1949年', year: 1949, title: '东欧社会主义国家建立', brief: '东欧多国走上社会主义道路', location: '东欧', figures: [], icon: '🚩' },
    { date: '1956年', year: 1956, title: '赫鲁晓夫改革开始', brief: '苏联领导人赫鲁晓夫推行经济和政治改革', location: '苏联', figures: ['赫鲁晓夫'], icon: '🔄' },
    { date: '1991年', year: 1991, title: '苏联解体', brief: '苏联解体，社会主义运动受到重大挫折', location: '苏联', figures: [], icon: '💥' }
  ],
  120: [
    { date: '1947年', year: 1947, title: '印巴分治', brief: '印度和巴基斯坦分别建立独立国家', location: '南亚', figures: [], icon: '🗺️' },
    { date: '1955年', year: 1955, title: '万隆会议召开', brief: '亚非国家在印度尼西亚万隆召开会议', location: '万隆', figures: [], icon: '🌏' },
    { date: '1960年', year: 1960, title: '非洲独立年', brief: '非洲有17个国家获得独立', location: '非洲', figures: [], icon: '🌍' },
    { date: '1990年', year: 1990, title: '纳米比亚独立', brief: '纳米比亚宣布独立，非洲殖民体系瓦解', location: '纳米比亚', figures: [], icon: '🏳️' }
  ],
  121: [
    { date: '1945年10月24日', year: 1945, title: '联合国成立', brief: '《联合国宪章》生效，联合国正式成立', location: '纽约', figures: [], icon: '🇺🇳' },
    { date: '1995年1月1日', year: 1995, title: '世界贸易组织成立', brief: '世界贸易组织正式成立，取代关贸总协定', location: '日内瓦', figures: [], icon: '🌐' }
  ],
  122: [
    { date: '1991年', year: 1991, title: '两极格局结束', brief: '苏联解体，世界向多极化方向发展', location: '世界', figures: [], icon: '🌍' },
    { date: '1999年', year: 1999, title: '科索沃战争', brief: '以美国为首的北约对南联盟发动空袭', location: '科索沃', figures: [], icon: '💥' },
    { date: '2001年', year: 2001, title: '九一一事件', brief: '美国纽约和华盛顿遭到恐怖袭击', location: '纽约、华盛顿', figures: [], icon: '💥' }
  ],
  123: [
    { date: '20世纪90年代', year: 1990, title: '互联网普及', brief: '互联网在全球范围内迅速普及', location: '世界', figures: [], icon: '🌐' },
    { date: '1979年', year: 1979, title: '《消除对妇女一切形式歧视公约》通过', brief: '联合国大会通过该公约', location: '纽约', figures: [], icon: '⚖️' },
    { date: '2015年', year: 2015, title: '《巴黎协定》通过', brief: '联合国气候变化大会通过《巴黎协定》', location: '巴黎', figures: [], icon: '🌱' }
  ]
}

export const timelineDataGrade9 = Object.keys(GRADE9_CHAPTERS).reduce((result, key) => {
  const chapterNum = Number(key)
  result[`第${chapterNum}课`] = makeChapterEvents(chapterNum, GRADE9_CHAPTERS[key])
  return result
}, {})
