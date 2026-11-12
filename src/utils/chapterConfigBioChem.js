/**
 * 生物 / 化学学科（浙教版科学拆分）章节 / 词书 / 关卡配置 —— 自动生成，请勿手改
 * 生成脚本：scripts/gen_biochem_framework.py（规格：scripts/biochem_spec.py）
 *
 * 生物 5 册 33 节、化学 4 册 16 节；每学科「节」全局连续编号保证 levelId 跨册唯一；
 * 章在书内重编号，章名沿用教材。
 */

import { chapterLevelNamesCache, subjectUnitGroupsCache } from './chapterConfigRuntime'
export const biologyChapterLevelNames = chapterLevelNamesCache.biology
export const chemistryChapterLevelNames = chapterLevelNamesCache.chemistry
export const biologyUnitGroups = subjectUnitGroupsCache.biology
export const chemistryUnitGroups = subjectUnitGroupsCache.chemistry

export const biologyVolumeConfig = {
  upper: { id: 'upper', name: '七年级上册', shortName: '七上', chapterRange: [1, 5], prefix: '' },
  lower: { id: 'lower', name: '七年级下册', shortName: '七下', chapterRange: [6, 9], prefix: '' },
  grade8b: { id: 'grade8b', name: '八年级下册', shortName: '八下', chapterRange: [10, 13], prefix: '' },
  grade9a: { id: 'grade9a', name: '九年级上册', shortName: '九上', chapterRange: [14, 19], prefix: '' },
  grade9b: { id: 'grade9b', name: '九年级下册', shortName: '九下', chapterRange: [20, 33], prefix: '' },
}

export const biologyChapterNames = {
  '第1节': '生物体的基本单位',
  '第2节': '形形色色的植物',
  '第3节': '多姿多彩的动物',
  '第4节': '生物的分类',
  '第5节': '生物多样性',
  '第6节': '生物体的结构层次',
  '第7节': '人和动物的生殖与发育',
  '第8节': '植物的生殖与发育',
  '第9节': '微生物的结构与生殖',
  '第10节': '运动与保健',
  '第11节': '食物与消化',
  '第12节': '血液与循环',
  '第13节': '呼吸与排泄',
  '第14节': '神经调节',
  '第15节': '人体的激素调节',
  '第16节': '动物行为和植物的感应性',
  '第17节': '生命的起源',
  '第18节': '生物的进化',
  '第19节': '遗传和变异',
  '第20节': '地球的演化和生命的起源',
  '第21节': '生物的进化',
  '第22节': '遗传与进化',
  '第23节': '生物与环境的相互关系',
  '第24节': '种群',
  '第25节': '生物群落',
  '第26节': '生态系统的结构和功能',
  '第27节': '生态系统的稳定性',
  '第28节': '健康',
  '第29节': '来自微生物的威胁',
  '第30节': '身体的防卫',
  '第31节': '非传染性疾病',
  '第32节': '人的运动系统和保健',
  '第33节': '健康生活',
}





export const biologyBookEntries = [
  {
    id: 'biology-7a', name: '七年级生物上册', subject: 'biology',
    grade: 'grade7', volume: 'upper', version: 'zhejiao',
    icon: '🧬', color: '#00897B', description: '丰富多彩的生命世界',
    totalPoints: 5,
    chapters: ['第1节', '第2节', '第3节', '第4节', '第5节'],
    chapterGroups: [
      { group: '第1章', title: '丰富多彩的生命世界', sections: ['第1节', '第2节', '第3节', '第4节', '第5节'] },
    ]
  },
  {
    id: 'biology-7b', name: '七年级生物下册', subject: 'biology',
    grade: 'grade7', volume: 'lower', version: 'zhejiao',
    icon: '🧬', color: '#00897B', description: '生物的结构与生殖',
    totalPoints: 4,
    chapters: ['第6节', '第7节', '第8节', '第9节'],
    chapterGroups: [
      { group: '第1章', title: '生物的结构与生殖', sections: ['第6节', '第7节', '第8节', '第9节'] },
    ]
  },
  {
    id: 'biology-8b', name: '八年级生物下册', subject: 'biology',
    grade: 'grade8', volume: 'grade8b', version: 'zhejiao',
    icon: '🧬', color: '#00897B', description: '人体的系统',
    totalPoints: 4,
    chapters: ['第10节', '第11节', '第12节', '第13节'],
    chapterGroups: [
      { group: '第1章', title: '人体的系统', sections: ['第10节', '第11节', '第12节', '第13节'] },
    ]
  },
  {
    id: 'biology-9a', name: '九年级生物上册', subject: 'biology',
    grade: 'grade9', volume: 'grade9a', version: 'zhejiao',
    icon: '🧬', color: '#00897B', description: '生命调节·起源与进化',
    totalPoints: 6,
    chapters: ['第14节', '第15节', '第16节', '第17节', '第18节', '第19节'],
    chapterGroups: [
      { group: '第1章', title: '生命的稳态与调节', sections: ['第14节', '第15节', '第16节'] },
      { group: '第2章', title: '生命的起源与进化', sections: ['第17节', '第18节', '第19节'] },
    ]
  },
  {
    id: 'biology-9b', name: '九年级生物下册', subject: 'biology',
    grade: 'grade9', volume: 'grade9b', version: 'zhejiao',
    icon: '🧬', color: '#00897B', description: '演化·生态·健康',
    totalPoints: 14,
    chapters: ['第20节', '第21节', '第22节', '第23节', '第24节', '第25节', '第26节', '第27节', '第28节', '第29节', '第30节', '第31节', '第32节', '第33节'],
    chapterGroups: [
      { group: '第1章', title: '演化的自然', sections: ['第20节', '第21节', '第22节'] },
      { group: '第2章', title: '生物与环境', sections: ['第23节', '第24节', '第25节', '第26节', '第27节'] },
      { group: '第3章', title: '人的健康', sections: ['第28节', '第29节', '第30节', '第31节', '第32节', '第33节'] },
    ]
  },
]

export const chemistryVolumeConfig = {
  lower: { id: 'lower', name: '七年级下册', shortName: '七下', chapterRange: [1, 6], prefix: '' },
  grade8a: { id: 'grade8a', name: '八年级上册', shortName: '八上', chapterRange: [17, 20], prefix: '' },
  grade8b: { id: 'grade8b', name: '八年级下册', shortName: '八下', chapterRange: [8, 12], prefix: '' },
  grade9a: { id: 'grade9a', name: '九年级上册', shortName: '九上', chapterRange: [13, 16], prefix: '' },
}

export const chemistryChapterNames = {
  '第1节': '走进微观世界',
  '第2节': '建构分子模型',
  '第3节': '建构原子模型',
  '第4节': '探究物质组成的奥秘',
  '第5节': '用化学式表示物质',
  '第6节': '物质的变化与性质',
  '第7节': '生活中的水溶液',
  '第8节': '空气的成分',
  '第9节': '燃烧的奥秘',
  '第10节': '化学反应中物质质量的关系',
  '第11节': '保护我们呼吸的空气',
  '第12节': '大气中的二氧化碳',
  '第13节': '物质的酸碱性',
  '第14节': '酸的性质及其变化',
  '第15节': '碱的性质及其变化',
  '第16节': '盐的性质及其变化',
  '八上第17节': '第九单元 课题1 溶液的形成',
  '八上第18节': '第九单元 课题2 溶解度',
  '八上第19节': '第九单元 课题3 溶液的浓度',
  '八上第20节': '第九单元 实验活动5 溶液的配制',
}





export const chemistryBookEntries = [
  {
    id: 'chemistry-7b', name: '七年级化学下册', subject: 'chemistry',
    grade: 'grade7', volume: 'lower', version: 'zhejiao',
    icon: '⚗️', color: '#C62828', description: '物质微观结构·变化与性质',
    totalPoints: 6,
    chapters: ['第1节', '第2节', '第3节', '第4节', '第5节', '第6节'],
    chapterGroups: [
      { group: '第1章', title: '物质的微观结构', sections: ['第1节', '第2节', '第3节', '第4节', '第5节'] },
      { group: '第2章', title: '物质的特性', sections: ['第6节'] },
    ]
  },
  {
    id: 'chemistry-8a', name: '八年级化学上册', subject: 'chemistry',
    grade: 'grade8', volume: 'grade8a', version: 'zhejiao',
    icon: '⚗️', color: '#C62828', description: '生活中的水溶液',
    totalPoints: 12,
    chapters: ['八上第17节', '八上第18节', '八上第19节', '八上第20节'],
    chapterGroups: [
      { group: '第九单元', title: '溶液', sections: ['八上第17节', '八上第18节', '八上第19节', '八上第20节'] },
    ]
  },
  {
    id: 'chemistry-8b', name: '八年级化学下册', subject: 'chemistry',
    grade: 'grade8', volume: 'grade8b', version: 'zhejiao',
    icon: '⚗️', color: '#C62828', description: '空气·二氧化碳',
    totalPoints: 5,
    chapters: ['第8节', '第9节', '第10节', '第11节', '第12节'],
    chapterGroups: [
      { group: '第1章', title: '我们呼吸的空气', sections: ['第8节', '第9节', '第10节', '第11节'] },
      { group: '第2章', title: '大气与气候变化', sections: ['第12节'] },
    ]
  },
  {
    id: 'chemistry-9a', name: '九年级化学上册', subject: 'chemistry',
    grade: 'grade9', volume: 'grade9a', version: 'zhejiao',
    icon: '⚗️', color: '#C62828', description: '酸碱盐的性质',
    totalPoints: 4,
    chapters: ['第13节', '第14节', '第15节', '第16节'],
    chapterGroups: [
      { group: '第1章', title: '酸碱盐的性质及其变化', sections: ['第13节', '第14节', '第15节', '第16节'] },
    ]
  },
]
