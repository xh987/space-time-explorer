/**
 * 身体与足部服饰 B1（18 件，来源 xingya-apparel-body-b1）。
 *
 * - 6 件上衣走 coat role=1 UV 配色/图案，不建独立网格（model=null、coatUvOnly=true），
 *   合成顺序：原 diffuse 副本 → 现有上衣重染 → 本件 pattern（仅 mask=1）→ 裤鞋下半身染色；
 * - 4 裤 + 4 鞋为独立 GLB（根 identity 已烘焙，不再叠加 transform），
 *   与裤装鞋首批共用 xingya-lower-mask.png 的 pants=2 / boots=3 规则；
 * - 2 背饰 + 2 手持为独立 GLB（根 identity，手持已固定在右手坐标），与现有同槽互斥；
 * - 名称 / 槽位 / 建议价以包内 items.json 为准；items.json 无 achievementId 字段，
 *   按金币建议价商品上架（与裤装鞋首批 b7 新设计同口径），不伪造任何成就。
 */

export const APPAREL_BODY_B1_TAG = 'b7'

const MODEL_BASE = 'static/xingya-apparel-body-b1/models'
const PRODUCT_BASE = '/static/xingya-apparel-body-b1/products'
const PATTERN_BASE = 'static/xingya-apparel-body-b1/coat/overlays'

const COAT_SEEDS = [
  {
    id: 'b7-coat-cloud', name: '云纹研学衣', price: 190,
    coatColor: '#74b9a5', patternColor: '#f5edda', motif: 'cloud'
  },
  {
    id: 'b7-coat-orbit', name: '星轨探索衣', price: 210,
    coatColor: '#5e83b8', patternColor: '#f1cd68', motif: 'orbit'
  },
  {
    id: 'b7-coat-wave', name: '海浪考察衣', price: 200,
    coatColor: '#4f9fb4', patternColor: '#d9f0ec', motif: 'wave'
  },
  {
    id: 'b7-coat-leaf', name: '叶脉自然衣', price: 190,
    coatColor: '#79a96b', patternColor: '#f2e7bc', motif: 'leaf'
  },
  {
    id: 'b7-coat-atom', name: '原子实验衣', price: 220,
    coatColor: '#8878b8', patternColor: '#bfe7e2', motif: 'atom'
  },
  {
    id: 'b7-coat-sun', name: '暖阳骑行衣', price: 200,
    coatColor: '#d48a61', patternColor: '#ffe6a3', motif: 'sun'
  }
]

const LOWER_SEEDS = [
  {
    id: 'b7-bottom-wide-denim', name: '宽腿牛仔裤', slot: 'bottom', price: 200,
    palette: { cloth: '#527aa3', deep: '#3f5d7d', seam: '#9bb5cc', accent: '#e7d7a6' },
    baseRecolor: { pants: '#527aa3', boots: '#3f5d7d' },
    exposeThighs: false, coversBootShaft: false, bootRegionWithShorts: null,
    triangles: 2648,
    glbSha256: '4ab925b3a355a57a8998e2362849aed1d6138b45436e52a809ebb7b59aeb27e8'
  },
  {
    id: 'b7-bottom-side-track', name: '星条运动裤', slot: 'bottom', price: 180,
    palette: { cloth: '#4f8e87', deep: '#3b6e69', seam: '#efe7cf', accent: '#f0c75b' },
    baseRecolor: { pants: '#4f8e87', boots: '#3b6e69' },
    exposeThighs: false, coversBootShaft: false, bootRegionWithShorts: null,
    triangles: 2600,
    glbSha256: 'c669b872d488974ebc4cdb65cb2eb2131572c7bea431fa1402661ff7ddab6512'
  },
  {
    id: 'b7-bottom-corduroy', name: '灯芯绒直筒裤', slot: 'bottom', price: 190,
    palette: { cloth: '#9a7251', deep: '#73543d', seam: '#c4a17b', accent: '#e7d7a6' },
    baseRecolor: { pants: '#9a7251', boots: '#73543d' },
    exposeThighs: false, coversBootShaft: false, bootRegionWithShorts: null,
    triangles: 3568,
    glbSha256: '912508b739d5e8de3bb746c449697ac4214fbd89a803494217d5cefa5f1db34e'
  },
  {
    id: 'b7-bottom-winter-cargo', name: '御寒工装裤', slot: 'bottom', price: 220,
    palette: { cloth: '#6b7552', deep: '#4d563d', seam: '#a7ad83', accent: '#e0bd68' },
    baseRecolor: { pants: '#6b7552', boots: '#4d563d' },
    exposeThighs: false, coversBootShaft: false, bootRegionWithShorts: null,
    triangles: 2768,
    glbSha256: 'a197a914cab14a3f8efe5ede249b0aaddefe422dc5874fb44167258a6bb99bbd'
  },
  {
    id: 'b7-shoe-mary-jane', name: '星扣玛丽珍', slot: 'shoes', price: 160,
    palette: { cloth: '#8d5c72', deep: '#653f52', sole: '#efe4cf', outsole: '#5b4050', lace: '#e8c66b', accent: '#f0cb66' },
    baseRecolor: { boots: '#8d5c72' },
    exposeThighs: false, coversBootShaft: false, bootRegionWithShorts: '#f3ecd9',
    triangles: 3632,
    glbSha256: 'a9600cc6025f0d5e04862098fa41deb0e0f0caee7c4d5c06796a4009d7d4df46'
  },
  {
    id: 'b7-shoe-high-canvas', name: '高帮星纹帆布鞋', slot: 'shoes', price: 170,
    palette: { cloth: '#e4dcc8', deep: '#4d7895', sole: '#f5eddc', outsole: '#4d7895', lace: '#52677a', accent: '#e8c45e' },
    baseRecolor: { boots: '#e4dcc8' },
    exposeThighs: false, coversBootShaft: true, bootRegionWithShorts: '#e4dcc8',
    triangles: 6640,
    glbSha256: 'f831ccc8646a5bfdb9062a2544c544745c9bb91feeb54b11211cc77a6826ef05'
  },
  {
    id: 'b7-shoe-loafer', name: '复古乐福鞋', slot: 'shoes', price: 180,
    palette: { cloth: '#6b4b3d', deep: '#49332b', sole: '#d8c3a2', outsole: '#3d2d28', lace: '#c6a16a', accent: '#d9b35f' },
    baseRecolor: { boots: '#6b4b3d' },
    exposeThighs: false, coversBootShaft: false, bootRegionWithShorts: '#f3ecd9',
    triangles: 3544,
    glbSha256: 'f75fdf0a8125a921fd781b6328ea92adf05b475a59e2cf3f5f5ed6947ff0038f'
  },
  {
    id: 'b7-shoe-trail', name: '山野登山短靴', slot: 'shoes', price: 210,
    palette: { cloth: '#526f62', deep: '#384f47', sole: '#ddd4bd', outsole: '#303d38', lace: '#d8c493', accent: '#e0b95e' },
    baseRecolor: { boots: '#526f62' },
    exposeThighs: false, coversBootShaft: true, bootRegionWithShorts: '#526f62',
    triangles: 7120,
    glbSha256: '2e13ef7f6c9ec68d52d5ff55b0fd782ba2321d2993b2d542e0c57eff8a40270f'
  }
]

const ACCESSORY_SEEDS = [
  {
    id: 'b7-back-orbit-pack', name: '星轨探索包', slot: 'back', price: 360, renderOrder: 0,
    color: '#527b83',
    palette: { cloth: '#527b83', deep: '#385b63', seam: '#9fc4bd', accent: '#efc862' },
    triangles: 2172,
    glbSha256: '8bb76485d406e6b39bf34098f719d28f4c3df9303403b3d3ee2ffb5b695d0144'
  },
  {
    id: 'b7-back-cloud-cape', name: '云朵短斗篷', slot: 'back', price: 340, renderOrder: 0,
    color: '#a9d7cb',
    palette: { cloth: '#a9d7cb', deep: '#70a99c', seam: '#edf3df', accent: '#f0ca68' },
    triangles: 2180,
    glbSha256: 'f127928d1c9b033afdd431fc541740f863d9ddacebc71c2224082eaab584b54e'
  },
  {
    id: 'b7-tool-star-chart', name: '星图卷轴', slot: 'tool', price: 150, renderOrder: 2,
    color: '#efe2bd',
    palette: { cloth: '#efe2bd', deep: '#76533c', seam: '#c5a46b', accent: '#e8bd55' },
    triangles: 1348,
    glbSha256: 'f3c34d881eeda7e942242411a9fbccd55d04dcf4567715bd923ff1ff3c4b4a1b'
  },
  {
    id: 'b7-tool-field-lens', name: '山野观察镜', slot: 'tool', price: 160, renderOrder: 2,
    color: '#c58b50',
    palette: { cloth: '#c58b50', deep: '#49665e', seam: '#e1c28a', accent: '#e9c35e', lens: '#8fd3d5' },
    triangles: 824,
    glbSha256: '66a0b690fd309cef628ec163242303c80616b73ff80c27bb0e531275cdb18e44'
  }
]

const COAT_ITEMS = COAT_SEEDS.map((seed) => Object.freeze({
  id: seed.id,
  name: seed.name,
  slot: 'top',
  theme: APPAREL_BODY_B1_TAG,
  kind: 'buy',
  price: seed.price,
  color: seed.coatColor,
  coatColor: seed.coatColor,
  patternColor: seed.patternColor,
  motif: seed.motif,
  unlock: `金币购买 · ${seed.price}`,
  // 只走现有衣身 role=1 UV 配色/图案，没有独立上衣 GLB
  renderMethod: 'coat-uv',
  coatUvOnly: true,
  independentMesh: false,
  coatRole: 1,
  model: null,
  visibility: 'bust',
  renderOrder: 1,
  productImage: `${PRODUCT_BASE}/${seed.id}-176.png`,
  thumbImage: `/static/xingya-thumbs/${seed.id}.webp`,
  patternOverlay: `${PATTERN_BASE}/${seed.id}-pattern.png`
}))

const LOWER_ITEMS = LOWER_SEEDS.map((seed) => Object.freeze({
  ...seed,
  theme: APPAREL_BODY_B1_TAG,
  kind: 'buy',
  unlock: `金币购买 · ${seed.price}`,
  color: seed.palette.cloth,
  visibility: 'full',
  renderOrder: seed.slot === 'shoes' ? 2 : 1,
  model: `${MODEL_BASE}/${seed.id}.glb`,
  productImage: `${PRODUCT_BASE}/${seed.id}-176.png`,
  thumbImage: `/static/xingya-thumbs/${seed.id}.webp`,
  baseRecolor: Object.freeze({ ...seed.baseRecolor }),
  palette: Object.freeze({ ...seed.palette })
}))

const ACCESSORY_ITEMS = ACCESSORY_SEEDS.map((seed) => Object.freeze({
  ...seed,
  theme: APPAREL_BODY_B1_TAG,
  kind: 'buy',
  unlock: `金币购买 · ${seed.price}`,
  visibility: 'full',
  model: `${MODEL_BASE}/${seed.id}.glb`,
  productImage: `${PRODUCT_BASE}/${seed.id}-176.png`,
  thumbImage: `/static/xingya-thumbs/${seed.id}.webp`,
  palette: Object.freeze({ ...seed.palette })
}))

export const APPAREL_BODY_B1_ITEMS = Object.freeze([...COAT_ITEMS, ...LOWER_ITEMS, ...ACCESSORY_ITEMS])
export const APPAREL_BODY_B1_IDS = Object.freeze(APPAREL_BODY_B1_ITEMS.map((item) => item.id))
export const APPAREL_BODY_B1_MAP = new Map(APPAREL_BODY_B1_ITEMS.map((item) => [item.id, item]))
export const APPAREL_BODY_B1_COAT_ITEMS = Object.freeze(COAT_ITEMS)
export const APPAREL_BODY_B1_GLB_ITEMS = Object.freeze([...LOWER_ITEMS, ...ACCESSORY_ITEMS])
