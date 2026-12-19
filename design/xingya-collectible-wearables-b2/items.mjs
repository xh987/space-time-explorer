export const BATCH = 'xingya-collectible-wearables-b2'
export const COORDINATE_SPACE = 'v1-normalized-avatar-root'

export const ITEMS = [
  {
    id: 'cw2-hat-nest', name: '栖枝鸟巢帽', slot: 'headwear', anchor: 'hat', sourceId: 'bio-014', sourceName: '鸟巢模型',
    conversion: '保留巢体、枝编与三枚蛋；删除长展示枝，叶片缩为侧芽；新增隐藏式头套弧带与两枚固定夹。',
    recognition: '棕色圆巢、三枚奶白蛋、小片绿叶', priceSuggestion: 220, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: true,
    defaultTransform: { position: [0, 3.91, 0.02], rotation: [0.035, 0, 0], scale: [1, 1, 1] }
  },
  {
    id: 'cw2-hat-fox', name: '趴趴狐头顶帽', slot: 'headwear', anchor: 'hat', sourceId: 'geo-013', sourceName: '北极狐挂件',
    conversion: '删除顶部金属挂环；保留狐脸、耳朵、前爪和大尾；缩短身体并加贴顶弧垫与隐藏发夹。',
    recognition: '白色尖耳、黑鼻、前爪与弯曲大尾', priceSuggestion: 260, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: true,
    defaultTransform: { position: [0.06, 3.58, 0.42], rotation: [0.04, -0.10, -0.10], scale: [0.72, 0.72, 0.72] }
  },
  {
    id: 'cw2-clip-satellite', name: '东方红卫星发夹', slot: 'hairClip', anchor: 'hair-right', sourceId: 'his-020', sourceName: '东方红一号模型',
    conversion: '保留球体、金环和四根天线，删除底座；整体缩至侧顶，背面加扁平鸭嘴夹。',
    recognition: '银灰多面球、金环、四根带金端天线', priceSuggestion: 200, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    defaultTransform: { position: [0.70, 3.48, 0.54], rotation: [0.08, -0.12, -0.20], scale: [0.82, 0.82, 0.82] }
  },
  {
    id: 'cw2-clip-constitution', name: '宪法书签流苏发夹', slot: 'hairClip', anchor: 'hair-left-back', sourceId: 'mor-001', sourceName: '宪法书签',
    conversion: '缩短红色牌身，保留金星、打开的书和红金流苏；背面由书签槽改为鸭嘴夹。',
    recognition: '红金长牌、金星、白书页与流苏', priceSuggestion: 180, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.66, 3.49, 0.48], rotation: [0.04, 0.12, 0.11], scale: [0.88, 0.88, 0.88] }
  },
  {
    id: 'cw2-clip-molecule', name: '分子彩球发夹', slot: 'hairClip', anchor: 'hair-right', sourceId: 'che-011', sourceName: '分子模型',
    conversion: '保留中央深球和蓝、绿、紫、白四色原子球及连杆；删去展示环，缩成侧顶簇并加贴发夹。',
    recognition: '四色球、深灰连杆和中央球', priceSuggestion: 160, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    defaultTransform: { position: [0.71, 3.54, 0.54], rotation: [0.08, -0.08, 0.12], scale: [0.88, 0.88, 0.88] }
  },
  {
    id: 'cw2-clip-coin', name: '半两方孔发扣', slot: 'hairClip', anchor: 'hair-left', sourceId: 'his-004', sourceName: '半两钱',
    conversion: '保留铜钱外圆、方孔与“半两”字面；减薄钱体，背面加弧形发夹和防磨软垫。',
    recognition: '黄铜圆钱、方孔、半两字形', priceSuggestion: 180, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    defaultTransform: { position: [-0.72, 3.47, 0.52], rotation: [0.02, 0.18, -0.08], scale: [0.84, 0.84, 0.84] }
  },
  {
    id: 'cw2-ear-leaf', name: '叶脉垂坠耳饰', slot: 'ear', anchor: 'ear-pair', sourceId: 'bio-001', sourceName: '叶脉书签',
    conversion: '保留叶片、凸起叶脉和底部圆环，删除长流苏；做左右一对，加耳钩与防磨透明垫。',
    recognition: '浅金叶片、对称叶脉、绿色小环', priceSuggestion: 140, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    defaultTransform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }
  },
  {
    id: 'cw2-ear-crystal', name: '明矾晶簇耳坠', slot: 'ear', anchor: 'ear-pair', sourceId: 'che-004', sourceName: '明矾晶体',
    conversion: '移除岩石底座，选一大一小两个浅蓝晶体组成一对；提高实体可读性，加金质包边和耳钩。',
    recognition: '浅蓝透明多面晶体、金色耳钩', priceSuggestion: 160, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    defaultTransform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }
  },
  {
    id: 'cw2-mask-butterfly', name: '蝶翼侧颊面具', slot: 'mask', anchor: 'face-right-cheek', sourceId: 'bio-009', sourceName: '蝴蝶翅',
    conversion: '使用单片橙黑蝶翼，去掉标本夹并补薄壳厚度；下移至右颊外侧，加细透明固定丝和软垫，不遮瞳孔。',
    recognition: '橙底黑边、白色斑点与放射翅脉', priceSuggestion: 180, acquisitionSuggestion: '金币购买', camera: 'head', hideSprout: false,
    faceCategory: 'face-accessory', eyeCoverage: 'none', mutex: ['glasses'],
    defaultTransform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }
  },
  {
    id: 'cw2-back-yarn', name: '毛线团小背包', slot: 'back', anchor: 'back-torso', sourceId: 'geo-004', sourceName: '羊毛线',
    conversion: '保留蓝灰线球、绕线和木织针；缩短散线，加贴背软垫、双肩带、顶部提手与织针固定套。',
    recognition: '蓝灰绕线球、木织针和垂落线头', priceSuggestion: 240, acquisitionSuggestion: '金币购买', camera: 'full', hideSprout: false,
    defaultTransform: { position: [0, 1.70, -0.88], rotation: [0, 0, 0], scale: [0.94, 0.94, 0.94] }
  },
  {
    id: 'cw2-tool-compass', name: '航海罗盘握具', slot: 'tool', anchor: 'handR-legacy-plusX', sourceId: 'geo-020', sourceName: '环球航海罗盘',
    conversion: '保留金环、表盘和星形指针；减薄背面，加皮质握环、腕带和防滑垫，沿用 v1 右手 +X 视觉位。',
    recognition: '金色圆环、浅色表盘、红蓝星形指针', priceSuggestion: 200, acquisitionSuggestion: '金币购买', camera: 'full', hideSprout: false,
    defaultTransform: { position: [0.72, 1.57, 0.64], rotation: [0.10, -0.12, -0.12], scale: [1, 1, 1] }
  },
  {
    id: 'cw2-tool-sand', name: '撒哈拉沙瓶握具', slot: 'tool', anchor: 'handR-legacy-plusX', sourceId: 'geo-017', sourceName: '撒哈拉沙瓶',
    conversion: '保留瓶形、软木塞、沙层和纸标签；缩小至掌侧，加皮质防脱瓶套、短握带与腕绳。',
    recognition: '半透明瓶、金色沙层、软木塞和纸标签', priceSuggestion: 180, acquisitionSuggestion: '金币购买', camera: 'full', hideSprout: false,
    defaultTransform: { position: [0.69, 1.43, 0.62], rotation: [0.06, -0.10, 0.10], scale: [1, 1, 1] }
  }
]

export const ITEM_MAP = new Map(ITEMS.map((item) => [item.id, item]))

export const SLOT_RULES = {
  headwear: '与现有 headwear 互斥；戴全包头盔时隐藏 hairClip。',
  hairClip: '新增独立渲染层，不占用 hairstyle/hair 前后发；同槽互斥，可与 headwear/ear 组合，全包头盔除外。',
  ear: '一对资产占用一个 ear 槽，与现有耳饰互斥。',
  mask: '与现有 mask 互斥；按现有 R1 规则卸下 glasses；不遮眼、不吞嘴，因此不清空 mouth/beard。',
  back: '与现有 back 互斥；背包肩带需随上衣做 outfitZ 微调。',
  tool: '与现有 tool/手持互斥；v1 沿用 +X 右手视觉坐标，不要套用 v2 handR 局部变换。'
}
