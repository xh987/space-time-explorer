/**
 * 旅途收藏品清单：100 件，5 学科 × 20 件（普通 10 / 稀有 7 / 史诗 1 / 传说 1 / 神话 1）。
 * 由 reports/20261113_收集品清单.csv 生成，id 与 src/static/collect/<id>.webp 一一对应。
 * 运行时只读 asset 路径，不 import 图片、不进预加载清单。
 */

export const COLLECT_SUBJECTS = [
  { id: 'his', name: '历史', short: '历史' },
  { id: 'geo', name: '地理', short: '地理' },
  { id: 'mor', name: '道德与法治', short: '道法' },
  { id: 'bio', name: '生物', short: '生物' },
  { id: 'che', name: '化学', short: '化学' }
]

// weight = 单次出游命中该档的百分比（口径是「每次出游」，不是「出新内」）；
// 五档合计 15%，其余 85% 不出新件，转专属/通用残片。
// dupFragments = 重复到已拥有件时转的通用残片；exchange = 专属残片兑换整件的需求。
export const COLLECT_RARITIES = {
  common: { key: 'common', label: '普通', weight: 8, dupFragments: 1, exchange: 24 },
  rare: { key: 'rare', label: '稀有', weight: 4.5, dupFragments: 2, exchange: 42 },
  epic: { key: 'epic', label: '史诗', weight: 2, dupFragments: 4, exchange: 72 },
  legendary: { key: 'legendary', label: '传说', weight: 0.4, dupFragments: 8, exchange: 135 },
  mythic: { key: 'mythic', label: '神话', weight: 0.1, dupFragments: 15, exchange: 270 }
}

// 通用残片换专属 3:1；通用直接换整件 = 专属需求 × 3
export const GENERIC_TO_EXCLUSIVE_RATE = 3

// 集齐奖励：只用称号、收藏册边框、主页徽记，零金币零经验
export const COLLECT_REWARDS = {
  his: { title: '历史拾光者', frame: 'frame-his', badge: 'badge-his' },
  geo: { title: '地理远行者', frame: 'frame-geo', badge: 'badge-geo' },
  mor: { title: '法治守约人', frame: 'frame-mor', badge: 'badge-mor' },
  bio: { title: '生命观察者', frame: 'frame-bio', badge: 'badge-bio' },
  che: { title: '化学实验家', frame: 'frame-che', badge: 'badge-che' }
}

export const COLLECT_ALL_REWARD = { title: '万物收藏家', frame: 'frame-all', badge: 'badge-all' }

export const PLACEHOLDER_ASSET = '/static/collect/placeholder.webp'

export const COLLECTIBLES = [
  { id: 'his-001', subject: 'his', subjectName: '历史', rarity: 'common', name: '燧石火种', intro: '旧石器时代用燧石相击取火，火让人类走出寒冷与黑暗。', asset: '/static/collect/his-001.webp' },
  { id: 'his-002', subject: 'his', subjectName: '历史', rarity: 'common', name: '彩陶罐', intro: '仰韶文化常见器物，红陶黑彩，记录先民的农耕与生活。', asset: '/static/collect/his-002.webp' },
  { id: 'his-003', subject: 'his', subjectName: '历史', rarity: 'common', name: '甲骨片', intro: '商代刻在龟甲兽骨上的文字，是汉字最早的成熟形态之一。', asset: '/static/collect/his-003.webp' },
  { id: 'his-004', subject: 'his', subjectName: '历史', rarity: 'common', name: '半两钱', intro: '秦统一后通行全国的圆形方孔钱，见证货币与大一统。', asset: '/static/collect/his-004.webp' },
  { id: 'his-005', subject: 'his', subjectName: '历史', rarity: 'common', name: '竹简', intro: '战国至秦汉的书写材料，一片片编连成册，保存典籍。', asset: '/static/collect/his-005.webp' },
  { id: 'his-006', subject: 'his', subjectName: '历史', rarity: 'common', name: '兵马俑残片', intro: '秦始皇陵陪葬坑的陶俑碎片，可见秦代军阵与工艺。', asset: '/static/collect/his-006.webp' },
  { id: 'his-007', subject: 'his', subjectName: '历史', rarity: 'common', name: '丝绸卷', intro: '汉代丝织品，经丝绸之路西传，是东西交流的见证。', asset: '/static/collect/his-007.webp' },
  { id: 'his-008', subject: 'his', subjectName: '历史', rarity: 'common', name: '青花瓷片', intro: '元代以后景德镇青花瓷的代表，白地蓝花，远销海外。', asset: '/static/collect/his-008.webp' },
  { id: 'his-009', subject: 'his', subjectName: '历史', rarity: 'common', name: '指南针', intro: '宋代用于航海的磁针装置，帮助船队辨认方向。', asset: '/static/collect/his-009.webp' },
  { id: 'his-010', subject: 'his', subjectName: '历史', rarity: 'common', name: '老式电话机', intro: '近代传入中国的通信设备，改变了人们传递消息的方式。', asset: '/static/collect/his-010.webp' },
  { id: 'his-011', subject: 'his', subjectName: '历史', rarity: 'rare', name: '青铜鼎', intro: '商周礼器，用于祭祀与宴飨，纹饰与铭文记录礼制。', asset: '/static/collect/his-011.webp' },
  { id: 'his-012', subject: 'his', subjectName: '历史', rarity: 'rare', name: '将军俑', intro: '秦陵出土的高级军吏俑，铠甲与发式显示等级。', asset: '/static/collect/his-012.webp' },
  { id: 'his-013', subject: 'his', subjectName: '历史', rarity: 'rare', name: '活字块', intro: '北宋毕昇发明的泥活字，一版一版排印，提高印刷效率。', asset: '/static/collect/his-013.webp' },
  { id: 'his-014', subject: 'his', subjectName: '历史', rarity: 'rare', name: '郑和宝船模型', intro: '明代远洋船队的代表船型，见证七下西洋。', asset: '/static/collect/his-014.webp' },
  { id: 'his-015', subject: 'his', subjectName: '历史', rarity: 'rare', name: '蒸汽机模型', intro: '第一次工业革命的动力装置，推动工厂与铁路。', asset: '/static/collect/his-015.webp' },
  { id: 'his-016', subject: 'his', subjectName: '历史', rarity: 'rare', name: '五四传单', intro: '1919 年学生散发的印刷品，记录爱国运动的声音。', asset: '/static/collect/his-016.webp' },
  { id: 'his-017', subject: 'his', subjectName: '历史', rarity: 'rare', name: '开国大典纪念章', intro: '1949 年中华人民共和国成立的纪念物，象征新起点。', asset: '/static/collect/his-017.webp' },
  { id: 'his-018', subject: 'his', subjectName: '历史', rarity: 'epic', name: '青铜爵', intro: '商周祭祀用酒器，三足两柱，是礼制与青铜工艺的结晶。', asset: '/static/collect/his-018.webp' },
  { id: 'his-019', subject: 'his', subjectName: '历史', rarity: 'legendary', name: '敦煌经卷', intro: '莫高窟藏经洞出土的写本，保存宗教、文学与日常生活。', asset: '/static/collect/his-019.webp' },
  { id: 'his-020', subject: 'his', subjectName: '历史', rarity: 'mythic', name: '东方红一号模型', intro: '中国第一颗人造地球卫星的模型，象征自主创新的起点。', asset: '/static/collect/his-020.webp' },
  { id: 'geo-001', subject: 'geo', subjectName: '地理', rarity: 'common', name: '椰枣', intro: '西亚与北非绿洲的常见果实，耐旱，是当地重要食物。', asset: '/static/collect/geo-001.webp' },
  { id: 'geo-002', subject: 'geo', subjectName: '地理', rarity: 'common', name: '咖啡豆', intro: '热带高地经济作物，从非洲传播到美洲与亚洲。', asset: '/static/collect/geo-002.webp' },
  { id: 'geo-003', subject: 'geo', subjectName: '地理', rarity: 'common', name: '橡胶块', intro: '热带雨林中的橡胶树割胶凝固而成，是工业原料。', asset: '/static/collect/geo-003.webp' },
  { id: 'geo-004', subject: 'geo', subjectName: '地理', rarity: 'common', name: '羊毛线', intro: '澳大利亚等畜牧业发达地区的代表畜产品。', asset: '/static/collect/geo-004.webp' },
  { id: 'geo-005', subject: 'geo', subjectName: '地理', rarity: 'common', name: '茶叶罐', intro: '中国南方丘陵茶区的产物，经海陆贸易走向世界。', asset: '/static/collect/geo-005.webp' },
  { id: 'geo-006', subject: 'geo', subjectName: '地理', rarity: 'common', name: '香料包', intro: '东南亚群岛的丁香、胡椒等香料，曾推动远洋贸易。', asset: '/static/collect/geo-006.webp' },
  { id: 'geo-007', subject: 'geo', subjectName: '地理', rarity: 'common', name: '荷兰木鞋', intro: '低地国家传统鞋履，适应潮湿多水的环境。', asset: '/static/collect/geo-007.webp' },
  { id: 'geo-008', subject: 'geo', subjectName: '地理', rarity: 'common', name: '考拉玩偶', intro: '澳大利亚特有有袋类动物，依赖桉树林生存。', asset: '/static/collect/geo-008.webp' },
  { id: 'geo-009', subject: 'geo', subjectName: '地理', rarity: 'common', name: '企鹅摆件', intro: '南极周边寒流海域的鸟类，适应极寒与游泳。', asset: '/static/collect/geo-009.webp' },
  { id: 'geo-010', subject: 'geo', subjectName: '地理', rarity: 'common', name: '骆驼玩偶', intro: '撒哈拉与中亚荒漠的运输伙伴，耐旱耐热。', asset: '/static/collect/geo-010.webp' },
  { id: 'geo-011', subject: 'geo', subjectName: '地理', rarity: 'rare', name: '风车模型', intro: '荷兰利用盛行西风排水磨谷的装置，是低地治理的象征。', asset: '/static/collect/geo-011.webp' },
  { id: 'geo-012', subject: 'geo', subjectName: '地理', rarity: 'rare', name: '波斯地毯', intro: '伊朗高原传统手织地毯，图案记录地域与家族。', asset: '/static/collect/geo-012.webp' },
  { id: 'geo-013', subject: 'geo', subjectName: '地理', rarity: 'rare', name: '北极狐挂件', intro: '北极苔原动物，冬季换白毛适应雪地环境。', asset: '/static/collect/geo-013.webp' },
  { id: 'geo-014', subject: 'geo', subjectName: '地理', rarity: 'rare', name: '大堡礁珊瑚', intro: '澳大利亚东北海岸的珊瑚礁，生物多样性极高。', asset: '/static/collect/geo-014.webp' },
  { id: 'geo-015', subject: 'geo', subjectName: '地理', rarity: 'rare', name: '亚马孙树叶标本', intro: '热带雨林典型阔叶，体现高温多雨环境。', asset: '/static/collect/geo-015.webp' },
  { id: 'geo-016', subject: 'geo', subjectName: '地理', rarity: 'rare', name: '青藏牦牛毛', intro: '高原牧民的生活原料，耐寒反刍动物所产。', asset: '/static/collect/geo-016.webp' },
  { id: 'geo-017', subject: 'geo', subjectName: '地理', rarity: 'rare', name: '撒哈拉沙瓶', intro: '沙漠风沙堆积的样本，展示干旱区地貌特征。', asset: '/static/collect/geo-017.webp' },
  { id: 'geo-018', subject: 'geo', subjectName: '地理', rarity: 'epic', name: '极地冰芯模型', intro: '从冰盖钻取的冰样，记录古代大气与气候变化。', asset: '/static/collect/geo-018.webp' },
  { id: 'geo-019', subject: 'geo', subjectName: '地理', rarity: 'legendary', name: '死海盐晶', intro: '内陆咸水湖蒸发结晶，体现干旱区盐湖特征。', asset: '/static/collect/geo-019.webp' },
  { id: 'geo-020', subject: 'geo', subjectName: '地理', rarity: 'mythic', name: '环球航海罗盘', intro: '大航海时代的导航工具，连接各大洲的航线。', asset: '/static/collect/geo-020.webp' },
  { id: 'mor-001', subject: 'mor', subjectName: '道德与法治', rarity: 'common', name: '宪法书签', intro: '印有宪法条文的书签，提醒公民权利与义务。', asset: '/static/collect/mor-001.webp' },
  { id: 'mor-002', subject: 'mor', subjectName: '道德与法治', rarity: 'common', name: '天平模型', intro: '象征公平正义，用于理解法律面前人人平等。', asset: '/static/collect/mor-002.webp' },
  { id: 'mor-003', subject: 'mor', subjectName: '道德与法治', rarity: 'common', name: '志愿徽章', intro: '志愿者佩戴的标识，记录服务他人与社区的经历。', asset: '/static/collect/mor-003.webp' },
  { id: 'mor-004', subject: 'mor', subjectName: '道德与法治', rarity: 'common', name: '家风木牌', intro: '家庭悬挂的家训牌，传递勤俭、诚信与和睦。', asset: '/static/collect/mor-004.webp' },
  { id: 'mor-005', subject: 'mor', subjectName: '道德与法治', rarity: 'common', name: '诚信印章', intro: '传统印信，提醒言而有信、遵守契约。', asset: '/static/collect/mor-005.webp' },
  { id: 'mor-006', subject: 'mor', subjectName: '道德与法治', rarity: 'common', name: '法槌模型', intro: '法庭使用的木槌，象征规则与程序的权威。', asset: '/static/collect/mor-006.webp' },
  { id: 'mor-007', subject: 'mor', subjectName: '道德与法治', rarity: 'common', name: '国旗徽章', intro: '代表国家认同的徽章，提醒维护国家尊严。', asset: '/static/collect/mor-007.webp' },
  { id: 'mor-008', subject: 'mor', subjectName: '道德与法治', rarity: 'common', name: '社区地图', intro: '标注社区公共设施，帮助理解基层自治与公共服务。', asset: '/static/collect/mor-008.webp' },
  { id: 'mor-009', subject: 'mor', subjectName: '道德与法治', rarity: 'common', name: '环保徽章', intro: '垃圾分类与低碳行动的标识，倡导绿色生活。', asset: '/static/collect/mor-009.webp' },
  { id: 'mor-010', subject: 'mor', subjectName: '道德与法治', rarity: 'common', name: '感恩信', intro: '写给父母或师长的手写信，练习表达感谢与责任。', asset: '/static/collect/mor-010.webp' },
  { id: 'mor-011', subject: 'mor', subjectName: '道德与法治', rarity: 'rare', name: '时间胶囊', intro: '封存写给未来的信物，记录个人与集体的成长愿望。', asset: '/static/collect/mor-011.webp' },
  { id: 'mor-012', subject: 'mor', subjectName: '道德与法治', rarity: 'rare', name: '班级公约卷轴', intro: '全班共同制定并签名的规则，体现民主与契约。', asset: '/static/collect/mor-012.webp' },
  { id: 'mor-013', subject: 'mor', subjectName: '道德与法治', rarity: 'rare', name: '民族团结徽章', intro: '多民族元素组合的徽章，象征平等团结互助。', asset: '/static/collect/mor-013.webp' },
  { id: 'mor-014', subject: 'mor', subjectName: '道德与法治', rarity: 'rare', name: '未成年人保护手册', intro: '记录家庭、学校、社会与司法保护的读物。', asset: '/static/collect/mor-014.webp' },
  { id: 'mor-015', subject: 'mor', subjectName: '道德与法治', rarity: 'rare', name: '网络文明书签', intro: '提醒理性发言、保护隐私与抵制谣言。', asset: '/static/collect/mor-015.webp' },
  { id: 'mor-016', subject: 'mor', subjectName: '道德与法治', rarity: 'rare', name: '劳动工具模型', intro: '缩小版的锄头与扳手，理解劳动创造价值。', asset: '/static/collect/mor-016.webp' },
  { id: 'mor-017', subject: 'mor', subjectName: '道德与法治', rarity: 'rare', name: '红色故事连环画', intro: '记录革命先辈事迹的读物，传递理想信念。', asset: '/static/collect/mor-017.webp' },
  { id: 'mor-018', subject: 'mor', subjectName: '道德与法治', rarity: 'epic', name: '民法典卷轴', intro: '以卷轴形式呈现的民法典摘录，理解民事权利体系。', asset: '/static/collect/mor-018.webp' },
  { id: 'mor-019', subject: 'mor', subjectName: '道德与法治', rarity: 'legendary', name: '和平鸽徽章', intro: '象征和平与反战的纪念徽章，联系世界和平主题。', asset: '/static/collect/mor-019.webp' },
  { id: 'mor-020', subject: 'mor', subjectName: '道德与法治', rarity: 'mythic', name: '共和国勋章模型', intro: '国家最高荣誉的模型，致敬为国家作出贡献的人。', asset: '/static/collect/mor-020.webp' },
  { id: 'bio-001', subject: 'bio', subjectName: '生物', rarity: 'common', name: '叶脉书签', intro: '经过碱煮与漂白的叶片，留下清晰的叶脉结构。', asset: '/static/collect/bio-001.webp' },
  { id: 'bio-002', subject: 'bio', subjectName: '生物', rarity: 'common', name: '昆虫标本', intro: '固定展翅的昆虫，便于观察足、翅与触角。', asset: '/static/collect/bio-002.webp' },
  { id: 'bio-003', subject: 'bio', subjectName: '生物', rarity: 'common', name: '鸟羽', intro: '不同鸟类的羽毛，展示保温、飞行与求偶功能。', asset: '/static/collect/bio-003.webp' },
  { id: 'bio-004', subject: 'bio', subjectName: '生物', rarity: 'common', name: '松果', intro: '裸子植物松树的球果，种子藏在鳞片之间。', asset: '/static/collect/bio-004.webp' },
  { id: 'bio-005', subject: 'bio', subjectName: '生物', rarity: 'common', name: '蘑菇标本', intro: '真菌的子实体，提醒区分可食与有毒种类。', asset: '/static/collect/bio-005.webp' },
  { id: 'bio-006', subject: 'bio', subjectName: '生物', rarity: 'common', name: '种子袋', intro: '收集菜豆、玉米等种子，观察种皮与胚。', asset: '/static/collect/bio-006.webp' },
  { id: 'bio-007', subject: 'bio', subjectName: '生物', rarity: 'common', name: '贝壳', intro: '软体动物的外壳，记录潮间带与海洋环境。', asset: '/static/collect/bio-007.webp' },
  { id: 'bio-008', subject: 'bio', subjectName: '生物', rarity: 'common', name: '蜂巢块', intro: '蜜蜂用蜂蜡筑成的六边形巢房，体现群体分工。', asset: '/static/collect/bio-008.webp' },
  { id: 'bio-009', subject: 'bio', subjectName: '生物', rarity: 'common', name: '蝴蝶翅', intro: '鳞翅目昆虫的翅膀，鳞片构成颜色与花纹。', asset: '/static/collect/bio-009.webp' },
  { id: 'bio-010', subject: 'bio', subjectName: '生物', rarity: 'common', name: '苔藓瓶', intro: '微型苔藓生态瓶，观察阴湿环境中的小型植物。', asset: '/static/collect/bio-010.webp' },
  { id: 'bio-011', subject: 'bio', subjectName: '生物', rarity: 'rare', name: '珊瑚枝', intro: '珊瑚虫分泌的石灰质骨骼，构成珊瑚礁的基础。', asset: '/static/collect/bio-011.webp' },
  { id: 'bio-012', subject: 'bio', subjectName: '生物', rarity: 'rare', name: '蛙类标本', intro: '两栖动物代表，展示皮肤、四肢与水陆两栖生活。', asset: '/static/collect/bio-012.webp' },
  { id: 'bio-013', subject: 'bio', subjectName: '生物', rarity: 'rare', name: '鱼鳞片', intro: '鱼体表面的鳞片，可推测年龄与生活环境。', asset: '/static/collect/bio-013.webp' },
  { id: 'bio-014', subject: 'bio', subjectName: '生物', rarity: 'rare', name: '鸟巢模型', intro: '模拟鸟类筑巢，理解繁殖行为与栖息地选择。', asset: '/static/collect/bio-014.webp' },
  { id: 'bio-015', subject: 'bio', subjectName: '生物', rarity: 'rare', name: '化石拓片', intro: '古生物遗骸在岩层中留下的印痕，连接地质与演化。', asset: '/static/collect/bio-015.webp' },
  { id: 'bio-016', subject: 'bio', subjectName: '生物', rarity: 'rare', name: '显微切片', intro: '植物茎或叶的永久切片，观察细胞与组织。', asset: '/static/collect/bio-016.webp' },
  { id: 'bio-017', subject: 'bio', subjectName: '生物', rarity: 'rare', name: '生态瓶', intro: '密封小生态系，观察生产者、消费者与分解者。', asset: '/static/collect/bio-017.webp' },
  { id: 'bio-018', subject: 'bio', subjectName: '生物', rarity: 'epic', name: '恐龙化石模型', intro: '中生代爬行动物的骨骼复原，理解灭绝与地层。', asset: '/static/collect/bio-018.webp' },
  { id: 'bio-019', subject: 'bio', subjectName: '生物', rarity: 'legendary', name: '人体骨骼模型', intro: '缩小的人体骨架，认识运动系统与器官位置。', asset: '/static/collect/bio-019.webp' },
  { id: 'bio-020', subject: 'bio', subjectName: '生物', rarity: 'mythic', name: '细胞模型', intro: '动植物细胞的三维模型，展示细胞膜、核与细胞器。', asset: '/static/collect/bio-020.webp' },
  { id: 'che-001', subject: 'che', subjectName: '化学', rarity: 'common', name: '元素方块', intro: '印有元素符号与原子序数的方块，帮助记忆周期表。', asset: '/static/collect/che-001.webp' },
  { id: 'che-002', subject: 'che', subjectName: '化学', rarity: 'common', name: '试管', intro: '实验室常用玻璃容器，用于少量试剂的反应。', asset: '/static/collect/che-002.webp' },
  { id: 'che-003', subject: 'che', subjectName: '化学', rarity: 'common', name: '烧瓶', intro: '圆底或锥形玻璃容器，适合加热与混合液体。', asset: '/static/collect/che-003.webp' },
  { id: 'che-004', subject: 'che', subjectName: '化学', rarity: 'common', name: '明矾晶体', intro: '明矾溶液结晶形成的规则晶体，观察结晶过程。', asset: '/static/collect/che-004.webp' },
  { id: 'che-005', subject: 'che', subjectName: '化学', rarity: 'common', name: 'pH 试纸', intro: '遇酸碱变色的试纸，用于粗略测定溶液酸碱性。', asset: '/static/collect/che-005.webp' },
  { id: 'che-006', subject: 'che', subjectName: '化学', rarity: 'common', name: '酒精灯', intro: '实验室常用加热工具，使用灯帽与外焰。', asset: '/static/collect/che-006.webp' },
  { id: 'che-007', subject: 'che', subjectName: '化学', rarity: 'common', name: '火柴', intro: '早期取火工具，了解燃烧条件与安全用火。', asset: '/static/collect/che-007.webp' },
  { id: 'che-008', subject: 'che', subjectName: '化学', rarity: 'common', name: '活性炭', intro: '多孔碳材料，用于吸附色素与异味。', asset: '/static/collect/che-008.webp' },
  { id: 'che-009', subject: 'che', subjectName: '化学', rarity: 'common', name: '比色卡', intro: '与试纸颜色对照的卡片，帮助判断酸碱强弱。', asset: '/static/collect/che-009.webp' },
  { id: 'che-010', subject: 'che', subjectName: '化学', rarity: 'common', name: '矿石标本', intro: '含金属或非金属矿物的岩石，认识自然资源。', asset: '/static/collect/che-010.webp' },
  { id: 'che-011', subject: 'che', subjectName: '化学', rarity: 'rare', name: '分子模型', intro: '用小球与短杆搭出的分子结构，理解原子连接方式。', asset: '/static/collect/che-011.webp' },
  { id: 'che-012', subject: 'che', subjectName: '化学', rarity: 'rare', name: '电解装置', intro: '通电分解物质的实验装置，连接电与化学反应。', asset: '/static/collect/che-012.webp' },
  { id: 'che-013', subject: 'che', subjectName: '化学', rarity: 'rare', name: '蒸馏装置', intro: '利用沸点差异分离液体的玻璃装置。', asset: '/static/collect/che-013.webp' },
  { id: 'che-014', subject: 'che', subjectName: '化学', rarity: 'rare', name: '天平砝码', intro: '实验室称量工具，理解质量与精确测量。', asset: '/static/collect/che-014.webp' },
  { id: 'che-015', subject: 'che', subjectName: '化学', rarity: 'rare', name: '试剂瓶', intro: '盛放酸碱盐溶液的棕色或透明瓶，注意标签与安全。', asset: '/static/collect/che-015.webp' },
  { id: 'che-016', subject: 'che', subjectName: '化学', rarity: 'rare', name: '燃烧匙', intro: '用于在气体中燃烧少量固体的金属工具。', asset: '/static/collect/che-016.webp' },
  { id: 'che-017', subject: 'che', subjectName: '化学', rarity: 'rare', name: '过滤漏斗', intro: '分离固体与液体的常用仪器，配合滤纸使用。', asset: '/static/collect/che-017.webp' },
  { id: 'che-018', subject: 'che', subjectName: '化学', rarity: 'epic', name: '门捷列夫周期表', intro: '元素周期表的早期版本，展示元素性质的规律。', asset: '/static/collect/che-018.webp' },
  { id: 'che-019', subject: 'che', subjectName: '化学', rarity: 'legendary', name: '侯氏制碱模型', intro: '侯德榜改进制碱工艺的装置模型，连接民族工业。', asset: '/static/collect/che-019.webp' },
  { id: 'che-020', subject: 'che', subjectName: '化学', rarity: 'mythic', name: '炼金瓶', intro: '古代炼金术使用的蒸馏瓶，象征化学从炼金术走来。', asset: '/static/collect/che-020.webp' }
]

export const COLLECT_TOTAL = COLLECTIBLES.length

export const COLLECT_BY_ID = COLLECTIBLES.reduce((map, item) => {
  map[item.id] = item
  return map
}, {})

export function collectibleById(id) {
  return COLLECT_BY_ID[id] || null
}

export function collectiblesOfSubject(subject) {
  return COLLECTIBLES.filter((item) => item.subject === subject)
}

export function collectiblesOfRarity(rarity) {
  return COLLECTIBLES.filter((item) => item.rarity === rarity)
}

export function subjectNameOf(subject) {
  const hit = COLLECT_SUBJECTS.find((item) => item.id === subject)
  return hit ? hit.name : ''
}
