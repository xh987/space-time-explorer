/**
 * 生物 / 化学学科（浙教版科学拆分）章节 / 词书 / 关卡配置 —— 自动生成，请勿手改
 * 生成脚本：scripts/gen_biochem_framework.py（规格：scripts/biochem_spec.py）
 *
 * 生物 5 册 33 节、化学 4 册 16 节；每学科「节」全局连续编号保证 levelId 跨册唯一；
 * 章在书内重编号，章名沿用教材。
 */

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

export const biologyChapterLevelNames = {
  '第1节': ['生物的共同特征', '显微镜的使用', '细胞结构与装片'],
  '第2节': ['藻类与苔藓植物', '蕨类与种子植物', '被子植物与种子传播'],
  '第3节': ['无脊椎动物类群', '节肢动物与鱼类', '哺乳动物与保护'],
  '第4节': ['分类依据与检索表', '分类等级与亲缘关系', '双名制与分类地位'],
  '第5节': ['生态因素与食物链', '生态系统与生物圈', '生物多样性保护'],
  '第6节': ['细胞分裂与分化', '动物体的结构层次', '植物体的结构层次'],
  '第7节': ['人的生殖与胚胎发育', '胎生哺乳与青春期', '两栖鸟类生殖发育'],
  '第8节': ['花的结构与传粉受精', '种子萌发与营养繁殖', '植物生殖实验探究'],
  '第9节': ['病毒与细菌结构', '真菌生殖与细菌作用', '微生物培养与观察'],
  '第10节': ['长骨结构与骨成分', '关节与骨骼肌', '动作产生与运动保健'],
  '第11节': ['营养素与能量测定', '消化系统与营养吸收', '酶与膳食健康'],
  '第12节': ['血液组成与血型', '心脏结构与血管', '血液循环与血压'],
  '第13节': ['呼吸运动与气体交换', '呼吸作用与排泄途径', '尿液形成与水盐平衡'],
  '第14节': ['神经系统的组成', '反射与反射弧', '条件反射与大脑皮层'],
  '第15节': ['内分泌腺与胰岛素', '血糖调节与激素异常', '体温调节与激素协调'],
  '第16节': ['先天性行为与学习行为', '植物感应性与向性运动', '向地性与感性运动'],
  '第17节': ['原始地球与自然发生说', '巴斯德与米勒实验', '海洋化学起源说'],
  '第18节': ['化石与进化证据', '自然选择学说', '进化趋势与桦尺蛾'],
  '第19节': ['孟德尔与分离定律', '染色体与性别决定', '遗传病与育种技术'],
  '第20节': ['地球演化与巴斯德实验', '米勒模拟实验', '化学进化与原始海洋'],
  '第21节': ['化石类型与马的进化', '生物进化历程与自然选择', '人类演化与过渡化石'],
  '第22节': ['遗传变异与DNA结构', '基因控制性状', '育种技术与优生'],
  '第23节': ['非生物因素与生物因素', '环境适应与保护色', '生物影响环境'],
  '第24节': ['种群概念与密度', '种群数量特征', '酵母种群观察'],
  '第25节': ['群落组成与垂直结构', '群落的水平结构', '群落时间结构与整体性'],
  '第26节': ['生态系统的成分', '食物链与能量流动', '物质循环与氮循环'],
  '第27节': ['自动调节能力', '生态系统的调节限度', '生态球与生态保护'],
  '第28节': ['健康的含义与表现', '亚健康与社会适应', '影响健康的因素'],
  '第29节': ['细菌性疾病与抗生素', '病毒与传染病特点', '传染病预防与青蒿素'],
  '第30节': ['非特异性与特异性免疫', '体液免疫与细胞免疫', '计划免疫与免疫功能'],
  '第31节': ['恶性肿瘤与致癌因素', '冠心病与动脉硬化', '糖尿病与疾病控制'],
  '第32节': ['运动系统与骨骼组成', '骨的成分与关节', '骨骼肌协作与保健'],
  '第33节': ['健康生活方式与食品安全', '吸烟与安全用药', '急救与心肺复苏'],
}

export const biologyUnitGroups = [
  { name: '第1章 丰富多彩的生命世界', volume: 'upper', chapters: ['第1节', '第2节', '第3节', '第4节', '第5节'] },
  { name: '第1章 生物的结构与生殖', volume: 'lower', chapters: ['第6节', '第7节', '第8节', '第9节'] },
  { name: '第1章 人体的系统', volume: 'grade8b', chapters: ['第10节', '第11节', '第12节', '第13节'] },
  { name: '第1章 生命的稳态与调节', volume: 'grade9a', chapters: ['第14节', '第15节', '第16节'] },
  { name: '第2章 生命的起源与进化', volume: 'grade9a', chapters: ['第17节', '第18节', '第19节'] },
  { name: '第1章 演化的自然', volume: 'grade9b', chapters: ['第20节', '第21节', '第22节'] },
  { name: '第2章 生物与环境', volume: 'grade9b', chapters: ['第23节', '第24节', '第25节', '第26节', '第27节'] },
  { name: '第3章 人的健康', volume: 'grade9b', chapters: ['第28节', '第29节', '第30节', '第31节', '第32节', '第33节'] },
]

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
  grade8a: { id: 'grade8a', name: '八年级上册', shortName: '八上', chapterRange: [7, 7], prefix: '' },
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
}

export const chemistryChapterLevelNames = {
  '第1节': ['分子与分子间隙', '分子热运动与扩散', '分子模型与现象解释'],
  '第2节': ['分子由原子构成', '电解水与化学变化', '化学变化的微观实质'],
  '第3节': ['原子结构的探索', '相对原子质量与电子排布', '离子的形成'],
  '第4节': ['元素与物质组成', '单质化合物与元素符号', '元素周期表探究'],
  '第5节': ['化学式的含义与书写', '化合价与化学式', '相对分子质量计算'],
  '第6节': ['物理变化与化学变化', '物质性质与结构', '硫酸铜加热实验'],
  '第7节': ['溶液与浊液判别', '溶解度与饱和溶液', '溶液配制与溶质质量分数'],
  '第8节': ['空气成分与氧气含量测定', '氧气的性质与氧化反应', '氧气的制取与反应类型'],
  '第9节': ['燃烧条件与着火点', '缓慢氧化与爆炸', '灭火原理与火灾自救'],
  '第10节': ['质量守恒定律', '化学方程式的书写', '化学方程式计算'],
  '第11节': ['空气污染与来源', '空气质量指数', '空气污染防治'],
  '第12节': ['二氧化碳的性质与检验', '二氧化碳的实验室制取', '二氧化碳用途与灭火'],
  '第13节': ['酸和碱与指示剂', 'pH与酸碱性强弱', '酸碱检验与酸雨'],
  '第14节': ['盐酸与稀硫酸的性质', '酸的通性与浓硫酸', '浓硫酸稀释与酸的鉴别'],
  '第15节': ['氢氧化钠与氢氧化钙', '碱的通性与反应', '中和反应与应用'],
  '第16节': ['盐的组成与常见盐', '碳酸盐与复分解反应', '化肥与侯氏制碱'],
}

export const chemistryUnitGroups = [
  { name: '第1章 物质的微观结构', volume: 'lower', chapters: ['第1节', '第2节', '第3节', '第4节', '第5节'] },
  { name: '第2章 物质的特性', volume: 'lower', chapters: ['第6节'] },
  { name: '第1章 水与人类', volume: 'grade8a', chapters: ['第7节'] },
  { name: '第1章 我们呼吸的空气', volume: 'grade8b', chapters: ['第8节', '第9节', '第10节', '第11节'] },
  { name: '第2章 大气与气候变化', volume: 'grade8b', chapters: ['第12节'] },
  { name: '第1章 酸碱盐的性质及其变化', volume: 'grade9a', chapters: ['第13节', '第14节', '第15节', '第16节'] },
]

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
    totalPoints: 1,
    chapters: ['第7节'],
    chapterGroups: [
      { group: '第1章', title: '水与人类', sections: ['第7节'] },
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
