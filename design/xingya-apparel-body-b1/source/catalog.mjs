export const BATCH = 'xingya-apparel-body-b1'
export const SCHEMA = 'xingya.apparel-body-integration-package/v1'
export const BASE_SHA256 = 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51'
export const LOWER_MASK_SHA256 = 'c6643cf53bf9cf8deb53f31cdfa189dc83d671582916d3c5b162520dd68c4bf6'

const top = (id, name, price, coat, pattern, motif, hook) => ({
  id, name, slot: 'top', renderMethod: 'coat-uv', role: 1, legacy: false,
  price, priceStatus: 'design-suggestion-only', coatColor: coat, patternColor: pattern, motif,
  pattern: `coat/overlays/${id}-pattern.png`, colorCard: `coat/cards/${id}-card.png`,
  hook, independentMesh: false, suggestedBatch: 2
})

export const ITEM_SPECS = [
  top('b7-coat-cloud', '云纹研学衣', 190, '#74b9a5', '#f5edda', 'cloud', '青绿 coat 底色 + 奶白云纹，沿用原衣身与衣摆'),
  top('b7-coat-orbit', '星轨探索衣', 210, '#5e83b8', '#f1cd68', 'orbit', '雾蓝 coat 底色 + 金色星轨与小星'),
  top('b7-coat-wave', '海浪考察衣', 200, '#4f9fb4', '#d9f0ec', 'wave', '海蓝 coat 底色 + 三层奶白浪纹'),
  top('b7-coat-leaf', '叶脉自然衣', 190, '#79a96b', '#f2e7bc', 'leaf', '叶绿 coat 底色 + 浅金叶脉'),
  top('b7-coat-atom', '原子实验衣', 220, '#8878b8', '#bfe7e2', 'atom', '雾紫 coat 底色 + 青色原子轨迹'),
  top('b7-coat-sun', '暖阳骑行衣', 200, '#d48a61', '#ffe6a3', 'sun', '暖橙 coat 底色 + 小太阳与射线'),

  { id: 'b7-bottom-wide-denim', name: '宽腿牛仔裤', slot: 'bottom', legacy: false, price: 200, priceStatus: 'design-suggestion-only', baseRecolor: { pants: '#527aa3', boots: '#3f5d7d' }, exposeThighs: false, palette: { cloth: '#527aa3', deep: '#3f5d7d', seam: '#9bb5cc', accent: '#e7d7a6' }, hook: '宽腿牛仔轮廓 + 明线裤缝和前后贴袋' },
  { id: 'b7-bottom-side-track', name: '星条运动裤', slot: 'bottom', legacy: false, price: 180, priceStatus: 'design-suggestion-only', baseRecolor: { pants: '#4f8e87', boots: '#3b6e69' }, exposeThighs: false, palette: { cloth: '#4f8e87', deep: '#3b6e69', seam: '#efe7cf', accent: '#f0c75b' }, hook: '青绿针织运动裤 + 双侧奶白星条和束脚' },
  { id: 'b7-bottom-corduroy', name: '灯芯绒直筒裤', slot: 'bottom', legacy: false, price: 190, priceStatus: 'design-suggestion-only', baseRecolor: { pants: '#9a7251', boots: '#73543d' }, exposeThighs: false, palette: { cloth: '#9a7251', deep: '#73543d', seam: '#c4a17b', accent: '#e7d7a6' }, hook: '暖棕直筒裤 + 细灯芯绒凸条和皮质腰牌' },
  { id: 'b7-bottom-winter-cargo', name: '御寒工装裤', slot: 'bottom', legacy: false, price: 220, priceStatus: 'design-suggestion-only', baseRecolor: { pants: '#6b7552', boots: '#4d563d' }, exposeThighs: false, palette: { cloth: '#6b7552', deep: '#4d563d', seam: '#a7ad83', accent: '#e0bd68' }, hook: '加厚橄榄工装裤 + 大侧袋、膝盖拼接和防风裤口' },

  { id: 'b7-shoe-mary-jane', name: '星扣玛丽珍', slot: 'shoes', legacy: false, price: 160, priceStatus: 'design-suggestion-only', baseRecolor: { boots: '#8d5c72' }, bootRegionWithShorts: '#f3ecd9', palette: { cloth: '#8d5c72', deep: '#653f52', sole: '#efe4cf', outsole: '#5b4050', lace: '#e8c66b', accent: '#f0cb66' }, hook: '莓紫圆头玛丽珍 + 金色星扣和奶白鞋底' },
  { id: 'b7-shoe-high-canvas', name: '高帮星纹帆布鞋', slot: 'shoes', legacy: false, price: 170, priceStatus: 'design-suggestion-only', baseRecolor: { boots: '#e4dcc8' }, coversBootShaft: true, bootRegionWithShorts: '#e4dcc8', palette: { cloth: '#e4dcc8', deep: '#4d7895', sole: '#f5eddc', outsole: '#4d7895', lace: '#52677a', accent: '#e8c45e' }, hook: '奶白高帮帆布 + 蓝色橡胶边、星纹和系带' },
  { id: 'b7-shoe-loafer', name: '复古乐福鞋', slot: 'shoes', legacy: false, price: 180, priceStatus: 'design-suggestion-only', baseRecolor: { boots: '#6b4b3d' }, bootRegionWithShorts: '#f3ecd9', palette: { cloth: '#6b4b3d', deep: '#49332b', sole: '#d8c3a2', outsole: '#3d2d28', lace: '#c6a16a', accent: '#d9b35f' }, hook: '棕色乐福鞋 + 马鞍带、金扣和低跟鞋底' },
  { id: 'b7-shoe-trail', name: '山野登山短靴', slot: 'shoes', legacy: false, price: 210, priceStatus: 'design-suggestion-only', baseRecolor: { boots: '#526f62' }, coversBootShaft: true, bootRegionWithShorts: '#526f62', palette: { cloth: '#526f62', deep: '#384f47', sole: '#ddd4bd', outsole: '#303d38', lace: '#d8c493', accent: '#e0b95e' }, hook: '青绿登山靴 + 防撞鞋头、深齿底和金色鞋眼' },

  { id: 'b7-back-orbit-pack', name: '星轨探索包', slot: 'back', anchor: 'back', legacy: false, price: 360, priceStatus: 'design-suggestion-only', palette: { cloth: '#527b83', deep: '#385b63', seam: '#9fc4bd', accent: '#efc862' }, hook: '居中贴背的轻量背包 + 星轨圆徽、侧袋和卷毯' },
  { id: 'b7-back-cloud-cape', name: '云朵短斗篷', slot: 'back', anchor: 'back', legacy: false, price: 340, priceStatus: 'design-suggestion-only', palette: { cloth: '#a9d7cb', deep: '#70a99c', seam: '#edf3df', accent: '#f0ca68' }, hook: '奶白云边短斗篷 + 金星领扣，背长不过裤腰' },

  { id: 'b7-tool-star-chart', name: '星图卷轴', slot: 'tool', anchor: 'right-hand', legacy: false, price: 150, priceStatus: 'design-suggestion-only', palette: { cloth: '#efe2bd', deep: '#76533c', seam: '#c5a46b', accent: '#e8bd55' }, hook: '单手持握的半开星图，短握柄固定在右手前侧，金色星点' },
  { id: 'b7-tool-field-lens', name: '山野观察镜', slot: 'tool', anchor: 'right-hand', legacy: false, price: 160, priceStatus: 'design-suggestion-only', palette: { cloth: '#c58b50', deep: '#49665e', seam: '#e1c28a', accent: '#e9c35e', lens: '#8fd3d5' }, hook: '单筒观察镜 + 皮握柄、金色镜圈和腕带；前移至衣面外侧减少遮挡' }
]

// The previous batch is only a rendering/runtime dependency, not part of the 18.
export const DEPENDENCY_BOTTOMS_SHOES = [
  { id: 'bot-pants', name: '长裤', slot: 'bottom', baseRecolor: { pants: '#45617d', boots: '#344b63' }, exposeThighs: false },
  { id: 'bot-cargo', name: '工装裤', slot: 'bottom', baseRecolor: { pants: '#78864d', boots: '#596739' }, exposeThighs: false },
  { id: 'b7-bottom-cloud-jogger', name: '云朵束脚裤', slot: 'bottom', baseRecolor: { pants: '#86c8b4', boots: '#559b8b' }, exposeThighs: false },
  { id: 'b7-bottom-star-shorts', name: '星章短裤', slot: 'bottom', baseRecolor: { pants: '#f0c3a7', boots: '#f3ecd9' }, exposeThighs: true, skinColor: '#f0c3a7' },
  { id: 'shoe-sneaker', name: '帆布鞋', slot: 'shoes', baseRecolor: { boots: '#f1ecdf' }, bootRegionWithShorts: '#f3ecd9', coversBootShaft: false },
  { id: 'shoe-boot', name: '短靴', slot: 'shoes', baseRecolor: { boots: '#76503b' }, coversBootShaft: true },
  { id: 'shoe-tall', name: '长靴', slot: 'shoes', baseRecolor: { boots: '#41434f' }, coversBootShaft: true },
  { id: 'b7-shoe-orbit-runner', name: '星轨运动鞋', slot: 'shoes', baseRecolor: { boots: '#4d9f9a' }, bootRegionWithShorts: '#f0c3a7', coversBootShaft: false }
]

export const ALL_LOOK_ITEMS = [...ITEM_SPECS, ...DEPENDENCY_BOTTOMS_SHOES]
export const SPEC_MAP = new Map(ALL_LOOK_ITEMS.map(item => [item.id, item]))
