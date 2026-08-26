/**
 * 道德与法治学科配置
 * 七年级上下册关卡与知识点配置
 */

export const moralitySubject = {
  id: 'morality',
  name: '道德与法治',
  icon: '⚖️',
  theme: '人文守则探险',
  color: '#8B4513'
}

// 七年级上册单元配置
export const moralityUpperUnits = [
  {
    id: 'morality-7a-1',
    name: '第一单元 少年有梦',
    shortName: '少年有梦',
    chapters: ['第1课', '第2课', '第3课'],
    levelNames: ['成长启航', '认识自我', '梦想起航'],
    theme: '成长启航站'
  },
  {
    id: 'morality-7a-2',
    name: '第二单元 成长的时空',
    shortName: '成长的时空',
    chapters: ['第4课', '第5课', '第6课', '第7课'],
    levelNames: ['幸福家庭', '和谐师生', '友谊常青', '集体成长'],
    theme: '人际秘境'
  },
  {
    id: 'morality-7a-3',
    name: '第三单元 珍爱生命',
    shortName: '珍爱生命',
    chapters: ['第8课', '第9课', '第10课'],
    levelNames: ['生命可贵', '守护安全', '身心健康'],
    theme: '生命探险'
  },
  {
    id: 'morality-7a-4',
    name: '第四单元 追求美好人生',
    shortName: '追求美好人生',
    chapters: ['第11课', '第12课', '第13课'],
    levelNames: ['确立目标', '端正态度', '实现价值'],
    theme: '人生巅峰'
  }
]

// 七年级下册单元配置
export const moralityLowerUnits = [
  {
    id: 'morality-7b-1',
    name: '第一单元 珍惜青春时光',
    shortName: '珍惜青春',
    chapters: ['第14课', '第15课'],
    levelNames: ['青春邀约', '情绪管理'],
    theme: '青春情绪秘境'
  },
  {
    id: 'morality-7b-2',
    name: '第二单元 焕发青春活力',
    shortName: '焕发活力',
    chapters: ['第16课', '第17课', '第18课'],
    levelNames: ['人贵自尊', '自信力量', '人生自强'],
    theme: '青春自尊营地'
  },
  {
    id: 'morality-7b-3',
    name: '第三单元 传承中华优秀传统文化',
    shortName: '传承文化',
    chapters: ['第19课', '第20课', '第21课'],
    levelNames: ['核心思想', '人文精神', '传统美德'],
    theme: '文明传承关卡'
  },
  {
    id: 'morality-7b-4',
    name: '第四单元 生活在法治社会',
    shortName: '法治社会',
    chapters: ['第22课', '第23课', '第24课'],
    levelNames: ['法律护航', '走近民法', '远离犯罪'],
    theme: '法治护航营地'
  }
]

// 课程名称映射
export const moralityChapterNames = {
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
}

// 关卡配置生成函数
export function getMoralityLevelConfig(chapterTag) {
  const allUnits = [...moralityUpperUnits, ...moralityLowerUnits]
  const unit = allUnits.find(u => u.chapters.includes(chapterTag))
  if (!unit) return null

  const chapterIndex = unit.chapters.indexOf(chapterTag)
  const levelName = unit.levelNames[chapterIndex] || `第${chapterIndex + 1}关`

  return {
    unitName: unit.name,
    unitTheme: unit.theme,
    levelName: levelName,
    isBoss: chapterIndex === unit.chapters.length - 1
  }
}

// 获取单元列表（用于探险地图显示）
export function getMoralityUnits(volume) {
  if (volume === 'upper') return moralityUpperUnits
  if (volume === 'lower') return moralityLowerUnits
  return [...moralityUpperUnits, ...moralityLowerUnits]
}
