/**
 * 星芽 3D 头饰第一批：设计契约，不是正式商品配置。
 * 坐标：Head 骨骼中心为原点，+Y 向上，+Z 朝脸；1 = 参考头模水平半径。
 * 正式接入时必须用实际 Head 骨骼与头模重新校准，不能直接复制到生产配置。
 */

export const BATCH = 'xingya-headwear-batch1'
export const DESIGN_VERSION = '1.0.0'

export const HEAD_RIG = {
  origin: 'HeadCenter',
  unit: 'reference-head-radius',
  axes: { up: '+Y', face: '+Z', right: '+X', handedness: 'right-handed' },
  headCenter: [0, -0.03, 0],
  headRadii: [1, 1.13, 0.92],
  anchors: {
    Head: [0, 0, 0],
    HeadTop: [0, 1.1, 0.02],
    Sprout: [0.12, 1.12, 0.04],
    Glasses: [0, 0.16, 0.91],
    EarL: [-1.02, -0.08, 0.08],
    EarR: [1.02, -0.08, 0.08],
    Hood: [0, 0.02, -0.08]
  },
  sprout: {
    hideWhenHeadwear: true,
    restoreWhenHeadwearRemoved: true,
    mutation: 'visibility-only'
  },
  // 从仓库现有 512×768 分层素材实测，不是 3D 自动标定结果。
  canvas2d: {
    width: 512,
    height: 768,
    headCenterPx: [266, 300],
    pixelsPerUnit: 109,
    crownY: 180,
    chinY: 420,
    glassesBoxPx: [165, 270, 367, 331],
    earBoxPx: [133, 298, 397, 420],
    roundCropPx: [86, 76, 360, 360],
    headCropPx: [128, 61, 256, 371]
  }
}

export const PALETTE = {
  ink: '#403A35',
  skin: '#F2D2B4',
  skinShade: '#E4B995',
  sprout: '#76B85C',
  sproutLight: '#9BD376',
  paper: '#F7F1E4',
  paperShade: '#DCE8E6',
  blue: '#4D8DB7',
  navy: '#344A68',
  teal: '#4E9C94',
  gold: '#D9A84E',
  copper: '#C77B4D',
  coral: '#D96555',
  cloud: '#758DA8',
  cloudDark: '#536B88',
  glass: '#A9DCE5',
  white: '#FFF9EC',
  red: '#C95349',
  sand: '#E7C277',
  moon: '#F2C55C',
  moonShade: '#D69E3E',
  mint: '#80BFA3',
  light: '#FFE69A'
}

export const ITEMS = [
  {
    id: 'hat-paper-boat',
    name: '小纸船航海帽',
    shortName: '纸船',
    silhouette: '宽船舷 + 单侧纸帆',
    price: 260,
    acquisition: { type: 'coins', suggestion: '常规金币上架，定价 260；首批低门槛轮廓款。' },
    concept: '把折纸船的宽船舷和一面偏置纸帆放大成帽子，非对称轮廓避开三尖王冠，48px 仍能认出船形。',
    transform: { translation: [0, 0, 0], rotation: [0, 0, -0.035], scale: [1, 1, 1] },
    clearSlots: [],
    suppressVisualSlots: [],
    hoodPolicy: 'same-slot-replace',
    glasses: 'coexist',
    ear: 'coexist',
    minAvatarSize: 36,
    risk: '纸折结构在侧视会变薄；船底与头顶是有意相接，不能再下移，否则遮住眼睛。'
  },
  {
    id: 'hat-magnifier',
    name: '探索放大镜',
    shortName: '放大镜',
    silhouette: '偏置圆环 + 斜手柄',
    price: 320,
    acquisition: { type: 'coins', suggestion: '常规金币上架，定价 320；与探索/地图主题搭配。' },
    concept: '把放大镜推到额前，单侧大圆和斜柄形成不对称轮廓，不与圆框眼镜混在同一高度。',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0.04], scale: [1, 1, 1] },
    clearSlots: [],
    suppressVisualSlots: [],
    hoodPolicy: 'same-slot-replace',
    glasses: 'coexist',
    ear: 'coexist',
    minAvatarSize: 36,
    risk: '透明镜片在深色背景上可能丢失，需要保留浅色反光和深色外圈；实际镜腿要避开头发。'
  },
  {
    id: 'hat-hourglass',
    name: '时光沙漏帽',
    shortName: '沙漏',
    silhouette: '上下圆盘 + 收腰玻璃',
    price: 0,
    acquisition: { type: 'achievement', achievement: 'review_50', condition: '复习队列毕业 50 题', suggestion: '复用现有 review_50；当前未绑定头饰，不新增成就字段。' },
    concept: '纵向收腰的沙漏与学科帽、王冠完全不同，作为复习闭环的可见奖励。',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    clearSlots: [],
    suppressVisualSlots: [],
    hoodPolicy: 'same-slot-replace',
    glasses: 'coexist',
    ear: 'coexist',
    minAvatarSize: 36,
    risk: '玻璃与细沙在 36px 会弱化，因此用宽木盘和双锥轮廓识别；整体偏高，需检查圆形头像安全区。'
  },
  {
    id: 'hat-rain-cloud',
    name: '积雨云小帽',
    shortName: '雨云',
    silhouette: '团块云冠 + 垂落雨滴',
    price: 360,
    acquisition: { type: 'coins', suggestion: '常规金币上架，定价 360；可与天气/地理内容做活动陈列。' },
    concept: '用五团云朵形成水平蓬松轮廓，雨滴停在太阳穴以上，不挡眼睛也不与耳饰重叠。',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    clearSlots: [],
    suppressVisualSlots: [],
    hoodPolicy: 'same-slot-replace',
    glasses: 'coexist',
    ear: 'coexist',
    minAvatarSize: 36,
    risk: '云团之间需要明暗分界；雨滴不能继续加长，否则会打到眼镜上沿或被误看成耳坠。'
  },
  {
    id: 'helm-diver',
    name: '深海潜水盔',
    shortName: '潜水盔',
    silhouette: '全罩圆盔 + 正面圆窗',
    price: 720,
    acquisition: { type: 'coins', suggestion: '高价金币款，定价 720；作为首批“完整轮廓”收藏目标。' },
    concept: '铜色全罩头盔覆盖头部两侧，圆窗和螺栓在小尺寸下仍是一个明确的头盔，而不是耳机。',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    clearSlots: ['glasses', 'mask', 'ear'],
    suppressVisualSlots: ['hair'],
    hoodPolicy: 'same-slot-replace',
    glasses: 'remove-on-wear',
    ear: 'remove-on-wear',
    minAvatarSize: 48,
    risk: '参考头模已验证额前空间，但正式发型和胡子厚度未知；面罩与眼镜必须自动摘下，头发只做视觉隐藏、不改拥有状态。'
  },
  {
    id: 'hat-rocket',
    name: '冲刺火箭帽',
    shortName: '火箭',
    silhouette: '竖立箭体 + 三片尾翼',
    price: 0,
    acquisition: { type: 'achievement', achievement: 'sprint_12', condition: '抢答赛答对 12 题', suggestion: '复用现有 sprint_12；与速度、冲刺语义直接对应。' },
    concept: '火箭垂直指向画面上方，底部三片尾翼像帽座；不用星形或轨道，避开近期灵感双星与全对星环。',
    transform: { translation: [0, 0, 0], rotation: [0, 0, -0.08], scale: [1, 1, 1] },
    clearSlots: [],
    suppressVisualSlots: [],
    hoodPolicy: 'same-slot-replace',
    glasses: 'coexist',
    ear: 'coexist',
    minAvatarSize: 36,
    risk: '倾斜后可能超出旧圆形头像 crop；建议头像框给头饰增加 8% 顶部安全区。尾翼尖端需做圆角，避免显得尖锐。'
  },
  {
    id: 'hat-lighthouse',
    name: '领航灯塔帽',
    shortName: '灯塔',
    silhouette: '下宽塔座 + 灯室 + 横向光束',
    price: 0,
    acquisition: { type: 'achievement', achievement: 'level_50', condition: '通关 50 个关卡', suggestion: '复用现有 level_50；当前未绑定头饰，适合中期目标。' },
    concept: '以塔座、灯室和一束侧光组成“领航”剪影，和火箭的细长箭体通过宽灯廊与光束区分。',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    clearSlots: [],
    suppressVisualSlots: [],
    hoodPolicy: 'same-slot-replace',
    glasses: 'coexist',
    ear: 'coexist',
    minAvatarSize: 36,
    risk: '横向光束在 36px 可能只剩一个小点，不能承担主要识别；识别依赖塔身边廓。灯室玻璃同样需要深色框。'
  },
  {
    id: 'hat-moon-cradle',
    name: '月牙摇篮帽',
    shortName: '月牙',
    silhouette: '侧抱头部的弯月 + 单颗挂星',
    price: 420,
    acquisition: { type: 'coins', suggestion: '常规金币上架，定价 420；挂星不可做成第二圈轨道，避开全对星环。' },
    concept: '一弯厚月牙从一侧抱住头顶，缺口朝右，只有一颗垂星；与对称王冠、双星天线拉开差异。',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0.03], scale: [1, 1, 1] },
    clearSlots: [],
    suppressVisualSlots: [],
    hoodPolicy: 'same-slot-replace',
    glasses: 'coexist',
    ear: 'coexist',
    minAvatarSize: 36,
    risk: '月牙下端靠近左耳上沿，长耳线仍可能穿插；正式耳饰需逐件复测。垂星不使用细链，避免小尺寸消失。'
  }
]

export const ITEM_MAP = Object.fromEntries(ITEMS.map((item) => [item.id, item]))

export const GLOBAL_RULES = {
  sameSlot: 'headwear',
  hood: 'hat-hood 与本批头饰同在 headwear 槽，新件戴上即同槽替换；不支持帽兜与帽子叠戴。若未来帽兜迁移独立 hood 槽，本批默认策略为 replace：戴新帽时摘下帽兜。',
  sprout: '任何本批头饰戴上时仅隐藏 Sprout 节点；摘下或换回无头饰状态时恢复。不得删除嫩芽骨骼、拥有状态或存档字段。',
  glasses: '除 helm-diver 外均保留眼镜；helm-diver 戴上时自动摘下 glasses 与 mask。',
  ear: '除 helm-diver 外均保留耳饰；helm-diver 戴上时自动摘下 ear。',
  restore: '被自动摘下的眼镜/面具/耳饰保留 owned，不自动恢复；用户可重新穿戴。嫩芽与头发属于视觉抑制，卸下头盔后自动恢复。',
  hair: 'helm-diver 仅在渲染时抑制 hair / hairFront / hairBack，不修改 hair 存档；其余款保留头发，正式发型厚度需校准。',
  unknownId: '未知头饰 ID 不改变任何槽位，防止旧档或云同步脏数据误清装扮。'
}
