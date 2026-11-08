/**
 * 章节与单元配置模块
 * 包含：学科配置、册别配置、章节名称、关卡名称、单元分组
 */

import {
  biologyVolumeConfig,
  biologyChapterNames,
  biologyChapterLevelNames,
  biologyUnitGroups,
  chemistryVolumeConfig,
  chemistryChapterNames,
  chemistryChapterLevelNames,
  chemistryUnitGroups
} from './chapterConfigBioChem'
import { chapterLevelNamesCache, subjectUnitGroupsCache } from './chapterConfigRuntime'

export const historyChapterLevelNames = chapterLevelNamesCache.history
export const moralityChapterLevelNames = chapterLevelNamesCache.morality
export const geographyChapterLevelNames = chapterLevelNamesCache.geography
export const moralityUnitGroups = subjectUnitGroupsCache.morality
export const geographyUnitGroups = subjectUnitGroupsCache.geography


// ==================== 学科配置 ====================

export const subjects = {
  history: {
    id: 'history',
    name: '历史',
    icon: '\uD83C\uDFDB\uFE0F',
    theme: '时空探险',
    color: '#8B4513'
  },
  morality: {
    id: 'morality',
    name: '道德与法治',
    icon: '\u2696\uFE0F',
    theme: '人文守则探险',
    color: '#2E7D32'
  },
  geography: {
    id: 'geography',
    name: '地理',
    icon: '\uD83C\uDF0D',
    theme: '地球探险',
    color: '#1E88E5'
  },
  biology: {
    id: 'biology',
    name: '生物',
    icon: '\uD83E\uDDEC',
    theme: '生命科学探险',
    color: '#00897B'
  },
  chemistry: {
    id: 'chemistry',
    name: '化学',
    icon: '\u2697\uFE0F',
    theme: '物质科学探险',
    color: '#C62828'
  }
}

// ==================== 册别配置 ====================

export const volumeConfig = {
  upper: {
    id: 'upper',
    name: '七年级上册',
    shortName: '七上',
    chapterRange: [1, 20],
    prefix: '' // 关卡ID前缀，上册无前缀保持兼容
  },
  lower: {
    id: 'lower',
    name: '七年级下册',
    shortName: '七下',
    chapterRange: [21, 40], // 下册第1课映射为21-40
    prefix: 'L' // 关卡ID前缀，如 L21-1
  },
  grade8a: {
    id: 'grade8a',
    name: '八年级上册',
    shortName: '八上',
    color: '#E74C3C',
    icon: '🏛️',
    chapterRange: [41, 60],
    prefix: ''
  },
  grade8b: {
    id: 'grade8b',
    name: '八年级下册',
    shortName: '八下',
    color: '#C0392B',
    icon: '📖',
    chapterRange: [61, 80],
    prefix: 'L'
  },
  grade9a: {
    id: 'grade9a',
    name: '九年级上册',
    shortName: '九上',
    color: '#8E44AD',
    icon: '🌍',
    chapterRange: [81, 101],
    prefix: ''
  },
  grade9b: {
    id: 'grade9b',
    name: '九年级下册',
    shortName: '九下',
    color: '#6C3483',
    icon: '🌐',
    chapterRange: [102, 123],
    prefix: 'L'
  }
}

// 道德与法治册别配置
export const moralityVolumeConfig = {
  upper: {
    id: 'upper',
    name: '七年级上册',
    shortName: '七上',
    chapterRange: [1, 13],
    prefix: ''
  },
  lower: {
    id: 'lower',
    name: '七年级下册',
    shortName: '七下',
    chapterRange: [14, 24],
    prefix: 'L'
  },
  grade8a: {
    id: 'grade8a',
    name: '八年级上册',
    shortName: '八上',
    chapterRange: [25, 36],
    prefix: ''
  },
  grade8b: {
    id: 'grade8b',
    name: '八年级下册',
    shortName: '八下',
    chapterRange: [37, 50],
    prefix: 'L'
  },
  grade9a: {
    id: 'grade9a',
    name: '九年级上册',
    shortName: '九上',
    chapterRange: [51, 58],
    prefix: ''
  },
  grade9b: {
    id: 'grade9b',
    name: '九年级下册',
    shortName: '九下',
    chapterRange: [59, 65],
    prefix: 'L'
  }
}

// 地理册别配置
export const geographyVolumeConfig = {
  upper: {
    id: 'upper',
    name: '七年级上册',
    shortName: '七上',
    chapterRange: [1, 17],
    prefix: ''
  },
  lower: {
    id: 'lower',
    name: '七年级下册',
    shortName: '七下',
    chapterRange: [18, 30],
    prefix: 'L'
  },
  grade8a: {
    id: 'grade8a',
    name: '八年级上册',
    shortName: '八上',
    chapterRange: [41, 55],
    prefix: ''
  },
  grade8b: {
    id: 'grade8b',
    name: '八年级下册',
    shortName: '八下',
    chapterRange: [61, 74],
    prefix: 'L'
  }
}

/**
 * 获取指定学科的册别配置
 */
export function getVolumeConfig(subjectId) {
  if (subjectId === 'morality') return moralityVolumeConfig
  if (subjectId === 'geography') return geographyVolumeConfig
  if (subjectId === 'biology') return biologyVolumeConfig
  if (subjectId === 'chemistry') return chemistryVolumeConfig
  return volumeConfig
}

// ==================== 章节名称 ====================

export const historyChapterNames = {
  // ===== 七年级上册（第1-20课）=====
  '第1课': '远古时期的人类活动',
  '第2课': '原始农业与史前社会',
  '第3课': '中华文明的起源',
  '第4课': '夏商西周王朝的更替',
  '第5课': '动荡变化中的春秋时期',
  '第6课': '战国时期的社会变革',
  '第7课': '百家争鸣',
  '第8课': '夏商周时期的科技与文化',
  '第9课': '秦统一中国',
  '第10课': '秦末农民大起义',
  '第11课': '西汉建立和文景之治',
  '第12课': '大一统王朝的巩固',
  '第13课': '东汉的兴衰',
  '第14课': '丝绸之路的开通与经营西域',
  '第15课': '秦汉时期的科技与文化',
  '第16课': '三国鼎立',
  '第17课': '西晋的短暂统一和北方各族的内迁',
  '第18课': '东晋南朝政治和江南地区开发',
  '第19课': '北朝政治和北方民族大交融',
  '第20课': '三国两晋南北朝时期的科技与文化',
  // ===== 七年级下册（第21-40课，映射自下册第1-20课）=====
  '第21课': '隋朝统一与灭亡',
  '第22课': '唐朝的建立与"贞观之治"',
  '第23课': '"开元盛世"与唐朝经济的繁荣',
  '第24课': '安史之乱与唐朝衰亡',
  '第25课': '隋唐时期的民族交往与交融',
  '第26课': '隋唐时期的中外交流',
  '第27课': '隋唐时期的科技与文化',
  '第28课': '北宋的政治',
  '第29课': '辽宋夏金元时期的政权更替',
  '第30课': '元朝的统治',
  '第31课': '辽宋夏金元时期的经济',
  '第32课': '辽宋夏金元时期的科技与文化',
  '第33课': '辽宋夏金元时期的对外交流',
  '第34课': '明朝的建立与统治',
  '第35课': '明朝的对外关系',
  '第36课': '明朝的灭亡和清朝的建立',
  '第37课': '清朝的边疆治理',
  '第38课': '清朝君主专制的强化',
  '第39课': '明清时期社会经济的发展',
  '第40课': '明清时期的科技与文化',
  // ===== 八年级上册（第41-60课）=====
  '第41课': '鸦片战争',
  '第42课': '第二次鸦片战争',
  '第43课': '太平天国运动',
  '第44课': '洋务运动',
  '第45课': '甲午中日战争',
  '第46课': '戊戌变法',
  '第47课': '抗击八国联军',
  '第48课': '革命先驱孙中山',
  '第49课': '辛亥革命',
  '第50课': '中华民国的创建',
  '第51课': '北洋政府的统治与军阀割据',
  '第52课': '新文化运动',
  '第53课': '五四运动',
  '第54课': '中国共产党诞生',
  '第55课': '北伐战争',
  '第56课': '毛泽东开辟井冈山道路',
  '第57课': '红军长征',
  '第58课': '从九一八到西安事变',
  '第59课': '七七事变与全民族抗战',
  '第60课': '正面战场的抗战',
  // ===== 八年级下册（第61-80课）=====
  '第61课': '中华人民共和国成立',
  '第62课': '抗美援朝',
  '第63课': '土地改革',
  '第64课': '工业化的起步和人民代表大会制度的确立',
  '第65课': '三大改造',
  '第66课': '艰辛探索与建设成就',
  '第67课': '伟大的历史转折',
  '第68课': '经济体制改革',
  '第69课': '对外开放',
  '第70课': '建设中国特色社会主义',
  '第71课': '中国梦',
  '第72课': '民族大团结',
  '第73课': '香港和澳门回归祖国',
  '第74课': '钢铁长城',
  '第75课': '独立自主的和平外交',
  '第76课': '外交事业的发展',
  '第77课': '科学技术成就',
  '第78课': '文化体育事业',
  '第79课': '社会生活的变迁',
  '第80课': '走向未来的中国',
  // ===== 九年级上册·世界历史（第81-101课）=====
  '第81课': '古代埃及',
  '第82课': '古代两河流域',
  '第83课': '古代印度',
  '第84课': '希腊城邦和亚历山大帝国',
  '第85课': '罗马城邦和罗马帝国',
  '第86课': '希腊罗马古典文化',
  '第87课': '基督教的兴起和法兰克王国',
  '第88课': '西欧庄园',
  '第89课': '中世纪城市和大学的兴起',
  '第90课': '拜占庭帝国和《查士丁尼法典》',
  '第91课': '古代日本',
  '第92课': '阿拉伯帝国',
  '第93课': '西欧经济和社会的发展',
  '第94课': '文艺复兴运动',
  '第95课': '探寻新航路',
  '第96课': '早期殖民掠夺',
  '第97课': '君主立宪制的英国',
  '第98课': '美国的独立',
  '第99课': '法国大革命和拿破仑帝国',
  '第100课': '第一次工业革命',
  '第101课': '马克思主义的诞生和国际共产主义运动的兴起',
  // ===== 九年级下册·世界历史（第102-123课）=====
  '第102课': '殖民地人民的反抗斗争',
  '第103课': '俄国的改革',
  '第104课': '美国内战',
  '第105课': '日本明治维新',
  '第106课': '第二次工业革命',
  '第107课': '工业化国家的社会变化',
  '第108课': '近代科学与文化',
  '第109课': '第一次世界大战',
  '第110课': '列宁与十月革命',
  '第111课': '《凡尔赛条约》和《九国公约》',
  '第112课': '苏联的社会主义建设',
  '第113课': '亚非拉民族民主运动的高涨',
  '第114课': '罗斯福新政',
  '第115课': '法西斯国家的侵略扩张',
  '第116课': '第二次世界大战',
  '第117课': '冷战',
  '第118课': '二战后资本主义的新变化',
  '第119课': '社会主义的发展与挫折',
  '第120课': '亚非拉国家的新发展',
  '第121课': '联合国与世界贸易组织',
  '第122课': '冷战后的世界格局',
  '第123课': '不断发展的现代社会'
}

export const moralityChapterNames = {
  // ===== 七年级上册（第1-13课）=====
  '第1课': '开启初中生活',
  '第2课': '正确认识自我',
  '第3课': '梦想始于当下',
  '第4课': '幸福和睦的家庭',
  '第5课': '和谐的师生关系',
  '第6课': '友谊之树常青',
  '第7课': '在集体中成长',
  '第8课': '生命可贵',
  '第9课': '守护生命安全',
  '第10课': '保持身心健康',
  '第11课': '确立人生目标',
  '第12课': '端正人生态度',
  '第13课': '实现人生价值',
  // ===== 七年级下册（第14-24课）=====
  '第14课': '青春的邀约',
  '第15课': '做情绪情感的主人',
  '第16课': '人贵自尊',
  '第17课': '自信给人力量',
  '第18课': '人生当自强',
  '第19课': '传承核心思想理念',
  '第20课': '弘扬中华人文精神',
  '第21课': '践行中华传统美德',
  '第22课': '法律为我们护航',
  '第23课': '走近民法典',
  '第24课': '远离违法犯罪'
,
  // ===== 八年级上册·社会生活与法治（第25-36课）=====
  '第25课': '丰富的社会生活',
  '第26课': '在社会中健康成长',
  '第27课': '共建网络美好家园',
  '第28课': '遵守社会规则',
  '第29课': '社会生活讲道德',
  '第30课': '提升法治素养',
  '第31课': '追求自由平等',
  '第32课': '维护公平正义',
  '第33课': '积极奉献社会',
  '第34课': '国家利益至上',
  '第35课': '军强才能国安',
  '第36课': '树立总体国家安全观',
  // ===== 八年级下册·宪法与国家机构（第37-50课）=====
  '第37课': '治国安邦的总章程',
  '第38课': '维护宪法权威',
  '第39课': '公民的基本权利和义务',
  '第40课': '依法行使权利和履行义务',
  '第41课': '我国的政治制度',
  '第42课': '我国的基本经济制度',
  '第43课': '国家权力机关',
  '第44课': '中华人民共和国主席',
  '第45课': '国家行政机关',
  '第46课': '中央军事委员会',
  '第47课': '国家监察机关',
  '第48课': '国家司法机关',
  '第49课': '坚持全面依法治国',
  '第50课': '以法治推进国家治理现代化',
  // ===== 九年级上册·富强民主文明和谐（第51-58课）=====
  '第51课': '踏上强国之路',
  '第52课': '创新驱动发展',
  '第53课': '追求民主价值',
  '第54课': '建设法治中国',
  '第55课': '守望精神家园',
  '第56课': '建设美丽中国',
  '第57课': '中华一家亲',
  '第58课': '中国人 中国梦',
  // ===== 九年级下册·世界与未来（第59-65课）=====
  '第59课': '同住地球村',
  '第60课': '构建人类命运共同体',
  '第61课': '与世界紧相连',
  '第62课': '与世界共发展',
  '第63课': '少年的担当',
  '第64课': '我的毕业季',
  '第65课': '从这里出发' 
}

// ==================== 关卡名称 ====================





export const geographyChapterNames = {
  // ===== 七年级上册·地球与世界地理（第1-17课）=====
  '第1课': '地球的宇宙环境',
  '第2课': '地球与地球仪',
  '第3课': '地球的运动',
  '第4课': '地图的阅读',
  '第5课': '地形图的判读',
  '第6课': '地图的选择和应用',
  '第7课': '大洲和大洋',
  '第8课': '世界的地形',
  '第9课': '海陆的变迁',
  '第10课': '多变的天气',
  '第11课': '气温的变化与分布',
  '第12课': '降水的变化与分布',
  '第13课': '世界的气候',
  '第14课': '人口与人种',
  '第15课': '城镇与乡村',
  '第16课': '多样的文化',
  '第17课': '发展中国家与发达国家',
  // ===== 七年级下册·世界区域地理（第18-25课）=====
  '第18课': '东南亚',
  '第19课': '印度',
  '第20课': '俄罗斯',
  '第21课': '中东',
  '第22课': '欧洲西部',
  '第23课': '撒哈拉以南非洲',
  '第24课': '美国',
  '第25课': '巴西',
  '第26课': '亚洲·自然环境',
  '第27课': '亚洲·人文环境',
  '第28课': '日本',
  '第29课': '澳大利亚',
  '第30课': '极地地区',
  // ===== 八年级上册·中国地理总论（第41-55课）=====
  '第41课': '疆域',
  '第42课': '人口',
  '第43课': '民族',
  '第44课': '地形',
  '第45课': '气候',
  '第46课': '河流与湖泊',
  '第47课': '土地资源',
  '第48课': '水资源',
  '第49课': '矿产资源',
  '第50课': '海洋资源',
  '第51课': '农业',
  '第52课': '工业',
  '第53课': '交通运输',
  '第54课': '自然灾害与防灾减灾',
  '第55课': '环境保护与发展',
  // ===== 八年级下册·中国地理分区（第61-74课）=====
  '第61课': '中国的地理差异',
  '第62课': '北方地区自然特征与农业',
  '第63课': '东北三省',
  '第64课': '黄土高原',
  '第65课': '北京',
  '第66课': '南方地区自然特征与农业',
  '第67课': '长江三角洲地区',
  '第68课': '香港和澳门',
  '第69课': '台湾省',
  '第70课': '西北地区自然特征与农业',
  '第71课': '塔里木盆地',
  '第72课': '青藏地区自然特征与农业',
  '第73课': '三江源地区',
  '第74课': '中国在世界中' 
}



/**
 * 获取指定学科的关卡名称映射
 */
export function getChapterLevelNames(subjectId) {
  if (subjectId === 'morality') return moralityChapterLevelNames
  if (subjectId === 'geography') return geographyChapterLevelNames
  if (subjectId === 'biology') return biologyChapterLevelNames
  if (subjectId === 'chemistry') return chemistryChapterLevelNames
  return historyChapterLevelNames
}

// ==================== 单元分组 ====================

export const historyUnitGroups = [
  // ===== 七年级上册 =====
  {
    name: '第一单元 史前时期',
    volume: 'upper',
    chapters: ['第1课', '第2课', '第3课']
  },
  {
    name: '第二单元 夏商周时期',
    volume: 'upper',
    chapters: ['第4课', '第5课', '第6课', '第7课', '第8课']
  },
  {
    name: '第三单元 秦汉时期',
    volume: 'upper',
    chapters: ['第9课', '第10课', '第11课', '第12课', '第13课', '第14课', '第15课']
  },
  {
    name: '第四单元 三国两晋南北朝时期',
    volume: 'upper',
    chapters: ['第16课', '第17课', '第18课', '第19课', '第20课']
  },
  // ===== 七年级下册 =====
  {
    name: '第五单元 隋唐时期',
    volume: 'lower',
    chapters: ['第21课', '第22课', '第23课', '第24课', '第25课', '第26课', '第27课']
  },
  {
    name: '第六单元 辽宋夏金元时期',
    volume: 'lower',
    chapters: ['第28课', '第29课', '第30课', '第31课', '第32课', '第33课']
  },
  {
    name: '第七单元 明清时期',
    volume: 'lower',
    chapters: ['第34课', '第35课', '第36课', '第37课', '第38课', '第39课', '第40课']
  },
  // ===== 八年级上册 =====
  {
    name: '第一单元 中国开始沦为半殖民地半封建社会',
    volume: 'grade8a',
    chapters: ['第41课', '第42课', '第43课']
  },
  {
    name: '第二单元 近代化的早期探索与民族危机的加剧',
    volume: 'grade8a',
    chapters: ['第44课', '第45课', '第46课', '第47课']
  },
  {
    name: '第三单元 资产阶级民主革命与中华民国的建立',
    volume: 'grade8a',
    chapters: ['第48课', '第49课', '第50课', '第51课']
  },
  {
    name: '第四单元 新民主主义革命的开始',
    volume: 'grade8a',
    chapters: ['第52课', '第53课', '第54课']
  },
  {
    name: '第五单元 从国共合作到国共对立',
    volume: 'grade8a',
    chapters: ['第55课', '第56课', '第57课']
  },
  {
    name: '第六单元 中华民族的抗日战争',
    volume: 'grade8a',
    chapters: ['第58课', '第59课', '第60课']
  },
  // ===== 八年级下册 =====
  {
    name: '第一单元 中华人民共和国的成立和巩固',
    volume: 'grade8b',
    chapters: ['第61课', '第62课', '第63课']
  },
  {
    name: '第二单元 社会主义制度的建立与社会主义建设的探索',
    volume: 'grade8b',
    chapters: ['第64课', '第65课', '第66课']
  },
  {
    name: '第三单元 中国特色社会主义道路',
    volume: 'grade8b',
    chapters: ['第67课', '第68课', '第69课', '第70课']
  },
  {
    name: '第四单元 民族团结与祖国统一',
    volume: 'grade8b',
    chapters: ['第71课', '第72课', '第73课']
  },
  {
    name: '第五单元 国防建设与外交成就',
    volume: 'grade8b',
    chapters: ['第74课', '第75课', '第76课']
  },
  {
    name: '第六单元 科技文化与社会生活',
    volume: 'grade8b',
    chapters: ['第77课', '第78课', '第79课', '第80课']
  },
  // ===== 九年级上册（世界历史）=====
  {
    name: '第一单元 古代亚非文明',
    volume: 'grade9a',
    chapters: ['第81课', '第82课', '第83课']
  },
  {
    name: '第二单元 古代欧洲文明',
    volume: 'grade9a',
    chapters: ['第84课', '第85课', '第86课']
  },
  {
    name: '第三单元 封建时代的欧洲',
    volume: 'grade9a',
    chapters: ['第87课', '第88课', '第89课', '第90课']
  },
  {
    name: '第四单元 封建时代的亚洲国家',
    volume: 'grade9a',
    chapters: ['第91课', '第92课']
  },
  {
    name: '第五单元 走向近代',
    volume: 'grade9a',
    chapters: ['第93课', '第94课', '第95课', '第96课']
  },
  {
    name: '第六单元 资本主义制度的初步确立',
    volume: 'grade9a',
    chapters: ['第97课', '第98课', '第99课']
  },
  {
    name: '第七单元 工业革命和国际共产主义运动的兴起',
    volume: 'grade9a',
    chapters: ['第100课', '第101课']
  },
  // ===== 九年级下册（世界历史）=====
  {
    name: '第一单元 殖民地人民的反抗与资本主义制度的扩展',
    volume: 'grade9b',
    chapters: ['第102课', '第103课', '第104课', '第105课']
  },
  {
    name: '第二单元 第二次工业革命和近代科学文化',
    volume: 'grade9b',
    chapters: ['第106课', '第107课', '第108课']
  },
  {
    name: '第三单元 第一次世界大战和战后初期的世界',
    volume: 'grade9b',
    chapters: ['第109课', '第110课', '第111课', '第112课', '第113课']
  },
  {
    name: '第四单元 经济大危机和第二次世界大战',
    volume: 'grade9b',
    chapters: ['第114课', '第115课', '第116课']
  },
  {
    name: '第五单元 二战后的世界变化',
    volume: 'grade9b',
    chapters: ['第117课', '第118课', '第119课', '第120课']
  },
  {
    name: '第六单元 走向和平发展的世界',
    volume: 'grade9b',
    chapters: ['第121课', '第122课', '第123课']
  }
]





/**
 * 获取指定学科的单元分组
 */
export function getUnitGroups(subjectId) {
  if (subjectId === 'morality') return moralityUnitGroups
  if (subjectId === 'geography') return geographyUnitGroups
  if (subjectId === 'biology') return biologyUnitGroups
  if (subjectId === 'chemistry') return chemistryUnitGroups
  return historyUnitGroups
}

/**
 * 获取指定学科的章节名称映射
 */
export function getChapterNames(subjectId) {
  if (subjectId === 'morality') return moralityChapterNames
  if (subjectId === 'geography') return geographyChapterNames
  if (subjectId === 'biology') return biologyChapterNames
  if (subjectId === 'chemistry') return chemistryChapterNames
  return historyChapterNames
}

// 兼容旧接口
export const unitGroups = historyUnitGroups
export const chapterNames = historyChapterNames
export const chapterLevelNames = historyChapterLevelNames
