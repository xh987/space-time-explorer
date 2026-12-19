export const BATCH = 'xingya-apparel-head-b1'
export const DESIGN_VERSION = '1.0.0'
export const COORDINATE_SPACE = 'v1-normalized-avatar-root'
export const TRIANGLE_BUDGET = 8000
export const GLB_BUDGET_BYTES = 1048576

const hat = (id, name, anchor, position, recognition, risk = '') => ({
  id, name, slot: 'headwear', anchor, recognition, risk,
  priceSuggestion: 180, acquisitionSuggestion: '金币购买建议', camera: 'head', hideSprout: true,
  defaultTransform: { position, rotation: [0, 0, 0], scale: [1, 1, 1] }
})
const glass = (id, name, recognition, risk = '') => ({
  id, name, slot: 'glasses', anchor: 'glasses-standard', recognition, risk,
  priceSuggestion: 220, acquisitionSuggestion: '金币购买建议', camera: 'head', hideSprout: false,
  defaultTransform: { position: [0, 3.08, 0.88], rotation: [0, 0, 0], scale: [1, 1, 1] }
})
const clip = (id, name, anchor, position, rotation, recognition, risk = '', scale = 0.82) => ({
  id, name, slot: 'hairClip', anchor, recognition, risk,
  priceSuggestion: 160, acquisitionSuggestion: '金币购买建议', camera: 'head', hideSprout: false,
  defaultTransform: { position, rotation, scale: [scale, scale, scale] }
})

export const ITEMS = [
  hat('ah1-hat-crane', '纸鹤侧戴小帽', 'hat-side-right', [0, 3.96, 0.03], '展开的双翅、短鹤颈、折面尾羽', '纸鹤翅膀与月牙/灯塔侧饰需按 pair 检查；不是旧纸船的船帆结构。'),
  hat('ah1-hat-windmill', '四叶风车小帽', 'hat-crown', [0, 3.94, 0.03], '四片圆钝风叶、中心圆钮、短立杆', '风叶为固定装饰，不做旋转动画；与高马尾的后侧距离需动态复验。'),
  hat('ah1-hat-strawberry', '草莓甜心小帽', 'hat-crown', [0, 3.94, 0.02], '红色圆果、绿色萼片、浅色籽点', '籽点仅做少量正面浮雕；不使用尖锐果刺。'),
  hat('ah1-hat-acorn', '圆顶橡果小帽', 'hat-crown', [0, 3.94, 0.01], '棕色橡果帽盖、浅金果身、短圆果柄', '帽盖鳞片用低对比浮雕，不做密集尖片。'),
  hat('ah1-hat-teapot', '暖暖小茶壶帽', 'hat-crown', [0, 3.92, 0.02], '圆壶身、侧壶把、短圆壶嘴、盖钮', '壶嘴与壶把均为固定圆管；侧戴发夹需避开壶把和壶嘴。'),
  hat('ah1-hat-kite', '菱格风筝小帽', 'hat-side-left', [0, 3.96, 0.02], '圆角菱形风筝、短尾带、两只小蝴蝶结', '尾带固定在左侧后方；不做长线、不垂到眼睛。'),

  glass('ah1-glass-hex', '蜂巢六边镜', '六边圆角镜框、浅色透明镜片、细金鼻梁', '六边外轮廓与圆框/猫眼/闪电镜不同；仍需实际发型与面具组合回归。'),
  glass('ah1-glass-browline', '复古眉线半框镜', '深色上眉线、细金属下框、透明镜片', '粗上缘不能遮挡眉毛；与帽檐的上下间距已在静态 v1 检查。'),
  glass('ah1-glass-rimless', '轻量无框椭圆镜', '无外圈镜片、四点金色固定扣、细镜腿', '无框镜片边缘仍有厚度；固定扣不能被误看成面饰。'),
  glass('ah1-glass-shutter', '圆钝百叶镜', '两片圆角百叶框、三条横向叶片、无透明镜片', '遮光风格不表示具有太阳镜之外的功能；任何面具按现有 R1 清空 glasses。'),

  clip('ah1-clip-music', '音符发夹', 'hair-left-front', [-0.53, 3.53, 0.70], [0.04, 0.10, -0.12], '双音符、圆头符杆、金色夹背', '独立 hairClip 层；左侧月牙和覆盖式帽兜可能遮住，不改变拥有状态。', 0.68),
  clip('ah1-clip-bow', '圆角蝴蝶结发夹', 'hair-right-front', [0.54, 3.52, 0.69], [0.03, -0.10, 0.10], '左右饱满蝶翼、中央圆结、短燕尾', '不替代 hair 层；高马尾和火箭/灯塔右侧结构需按 pair 隐藏或回归。', 0.68),
  clip('ah1-clip-daisy', '小雏菊发夹', 'hair-left-front', [-0.55, 3.50, 0.74], [0.03, 0.08, 0.08], '六片白色圆瓣、金色花心、绿色背托', '与环保徽章的叶片题材不同；尺寸更小且无圆形徽章底。', 0.68),
  clip('ah1-clip-pearl', '三珍珠发夹', 'hair-right-front', [0.55, 3.45, 0.71], [0.04, -0.08, -0.08], '三颗大小错落的奶白圆珠、细金托', '避免与圆珠耳钉同槽误解；本件只占 hairClip。', 0.68),
  clip('ah1-clip-key', '小圆钥匙发夹', 'hair-left-side', [-0.57, 3.52, 0.72], [0.03, 0.14, -0.10], '圆环钥匙头、短钥匙杆、两颗圆齿', '位于左侧后方；长发可能遮挡，不承诺所有发型均可见。', 0.68),
  clip('ah1-clip-brush', '小画笔画夹', 'hair-right-front', [0.57, 3.52, 0.72], [0.04, -0.10, 0.16], '木色笔杆、金色笔箍、圆钝蓝色笔头', '与满分铅笔工具不同：短画笔固定在发侧，不占 tool，也不可握持使用。', 0.68),

  {
    id: 'ah1-ear-cherry', name: '樱桃耳坠', slot: 'ear', anchor: 'ear-pair', recognition: '左右一对红樱桃、金色短梗、圆耳钩', risk: '与月牙/羽叶/晶簇/贝壳耳饰不同；长耳线和面具绑带仍按 ear/mask 规则处理。',
    priceSuggestion: 170, acquisitionSuggestion: '金币购买建议', camera: 'head', hideSprout: false,
    defaultTransform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }
  },
  {
    id: 'ah1-ear-bell', name: '圆铃耳坠', slot: 'ear', anchor: 'ear-pair', recognition: '左右一对黄铜圆铃、短环、圆钝铃舌', risk: '固定无声装饰，不添加摇晃动画；潜水盔按 b1 清空 ear。',
    priceSuggestion: 160, acquisitionSuggestion: '金币购买建议', camera: 'head', hideSprout: false,
    defaultTransform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }
  }
]

export const ITEM_MAP = new Map(ITEMS.map((item) => [item.id, item]))

export const DUPLICATE_AUDIT = {
  existingHeadwear: ['hat-beret', 'hat-crown', 'hat-phones', 'hat-hood', 'hat-cap', 'hat-beret2', 'headband-bunny', 'hat-graduate', 'headset-cat', 'helm-knight', 'crown-cards', 'crown-atlas', 'headwear-fivecrown', 'hat-paper-boat', 'hat-magnifier', 'hat-hourglass', 'hat-rain-cloud', 'helm-diver', 'hat-rocket', 'hat-lighthouse', 'hat-moon-cradle', 'b6-hat-antenna', 'b6-hat-perfect-orbit', 'b6-hat-open-book', 'b6-hat-planet-phone', 'cw2-hat-nest', 'cw2-hat-fox', 'cw3-hat-feather'],
  existingGlasses: ['glass-round', 'glass-square', 'glass-sun', 'glass-star', 'face-glasses', 'b6-glass-bolt', 'b6-glass-heart', 'b6-glass-check-visor', 'b6-glass-monocle', 'b6-glass-cat-eye', 'history-glasses', 'geography-glasses', 'morality-glasses', 'biology-goggles', 'chemistry-goggles'],
  existingHairClips: ['cw2-clip-satellite', 'cw2-clip-constitution', 'cw2-clip-molecule', 'cw2-clip-coin', 'cw3-clip-oracle', 'cw3-clip-salt', 'cw3-clip-eco', 'cw3-clip-letter', 'cw3-clip-pinecone', 'cw3-clip-element'],
  existingEar: ['ear-stud', 'ear-hoop', 'ear-wing', 'ear-chain', 'ear-peak', 'ear-day300', 'cw2-ear-leaf', 'cw2-ear-crystal', 'cw3-ear-shell'],
  excludedNearbyThemes: ['纸船/纸帆 ≠ 纸鹤', '满分铅笔 tool ≠ 短画笔 hairClip', '圆珠耳钉 ear ≠ 三珍珠 hairClip', '月牙耳环/月牙帽 ≠ 樱桃与圆铃', '环保绿叶发夹 ≠ 白瓣雏菊'],
  result: '18 个新 ID 均未出现在现有目录或 b6/b2/b3 清单；主轮廓和槽位均通过名称/题材人工排重。'
}
