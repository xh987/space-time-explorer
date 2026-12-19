export const BATCH = 'xingya-bottoms-shoes-batch1'
export const SCHEMA = 'xingya.bottoms-shoes-integration-package/v1'

// 旧商品的名称/价格来自 src/utils/partnerItems.js @ 4a546c7。
// 新增款价格仅为设计建议，不是正式商品配置。
export const ITEM_SPECS = [
  {
    id: 'bot-pants', name: '长裤', slot: 'bottom', anchor: 'root', legacy: true,
    price: 150, priceStatus: 'formal-catalog-existing', sourceId: 'bot-pants',
    hook: '靛蓝直筒裤 + 同色腰头，裤脚盖住原靴筒上沿',
    baseRecolor: { pants: '#45617d', boots: '#344b63' },
    exposeThighs: false,
    palette: { cloth: '#45617d', deep: '#344b63', seam: '#6f89a2', accent: '#e7d7a6' },
    suggestedBatch: 1
  },
  {
    id: 'bot-cargo', name: '工装裤', slot: 'bottom', anchor: 'root', legacy: true,
    price: 190, priceStatus: 'formal-catalog-existing', sourceId: 'bot-cargo',
    hook: '橄榄绿宽松裤腿 + 双侧立体工装袋与袋盖',
    baseRecolor: { pants: '#78864d', boots: '#596739' },
    exposeThighs: false,
    palette: { cloth: '#78864d', deep: '#596739', seam: '#a4ae76', accent: '#e4c46d' },
    suggestedBatch: 1
  },
  {
    id: 'b7-bottom-cloud-jogger', name: '云朵束脚裤', slot: 'bottom', anchor: 'root', legacy: false,
    price: 180, priceStatus: 'design-suggestion-only',
    hook: '薄荷色蓬松裤腿 + 奶白侧条、云朵贴布和收紧裤脚',
    baseRecolor: { pants: '#86c8b4', boots: '#559b8b' },
    exposeThighs: false,
    palette: { cloth: '#86c8b4', deep: '#559b8b', seam: '#d8f0df', accent: '#f4e5b3' },
    suggestedBatch: 1
  },
  {
    id: 'b7-bottom-star-shorts', name: '星章短裤套装', slot: 'bottom', anchor: 'root', legacy: false,
    price: 170, priceStatus: 'design-suggestion-only',
    hook: '雾蓝卷边短裤 + 金星贴布，搭配奶白短袜；运行时恢复裤区为腿部肤色',
    baseRecolor: { pants: '#f0c3a7', boots: '#f3ecd9' },
    exposeThighs: true,
    skinColor: '#f0c3a7',
    palette: { cloth: '#687db2', deep: '#4c5f91', seam: '#aab8dc', accent: '#f2ca5c', sock: '#f3ecd9', stripe: '#4b9d95' },
    suggestedBatch: 1
  },
  {
    id: 'shoe-sneaker', name: '帆布鞋', slot: 'shoes', anchor: 'root', legacy: true,
    price: 120, priceStatus: 'formal-catalog-existing', sourceId: 'shoe-sneaker',
    hook: '奶白低帮帆布鞋 + 蓝色橡胶底边和深色鞋带',
    baseRecolor: { boots: '#f1ecdf' },
    bootRegionWithShorts: '#f3ecd9',
    palette: { cloth: '#f1ecdf', deep: '#3d8fbd', sole: '#f7f0dc', outsole: '#397fa7', lace: '#425c72', accent: '#e8c66b' },
    suggestedBatch: 1
  },
  {
    id: 'shoe-boot', name: '短靴', slot: 'shoes', anchor: 'root', legacy: true,
    price: 150, priceStatus: 'formal-catalog-existing', sourceId: 'shoe-boot',
    hook: '棕色圆头短靴 + 深色鞋底、靴口和金色侧扣',
    baseRecolor: { boots: '#76503b' },
    coversBootShaft: true,
    palette: { cloth: '#76503b', deep: '#50362b', sole: '#3f302a', outsole: '#2f2724', lace: '#d3b174', accent: '#d9b35f' },
    suggestedBatch: 1
  },
  {
    id: 'shoe-tall', name: '长靴', slot: 'shoes', anchor: 'root', legacy: true,
    price: 180, priceStatus: 'formal-catalog-existing', sourceId: 'shoe-tall',
    hook: '炭黑长筒靴 + 灰紫靴口、踝部绑带和小金星',
    baseRecolor: { boots: '#41434f' },
    coversBootShaft: true,
    palette: { cloth: '#41434f', deep: '#2e303a', sole: '#302d31', outsole: '#25242a', lace: '#777b91', accent: '#e5c36a' },
    suggestedBatch: 1
  },
  {
    id: 'b7-shoe-orbit-runner', name: '星轨运动鞋', slot: 'shoes', anchor: 'root', legacy: false,
    price: 200, priceStatus: 'design-suggestion-only',
    hook: '青绿/雾紫厚底跑鞋 + 金色星轨侧饰和珊瑚色鞋舌',
    baseRecolor: { boots: '#4d9f9a' },
    bootRegionWithShorts: '#f0c3a7',
    palette: { cloth: '#4d9f9a', deep: '#5d5b91', sole: '#f1e8d4', outsole: '#514d79', lace: '#e9e4d7', accent: '#f0c75b', coral: '#ed8068' },
    suggestedBatch: 1
  }
]

export const SPEC_MAP = new Map(ITEM_SPECS.map(item => [item.id, item]))

export const V1_FIT = Object.freeze({
  units: 'normalized-v1-avatar-units',
  feetY: 0,
  face: '+Z',
  characterLeft: '+X',
  legCenterX: 0.285,
  waist: { y: 0.96, radiusX: 0.525, radiusZ: 0.315 },
  longPantsHemY: 0.31,
  shortsHemY: 0.515,
  sneakerTopY: 0.29,
  ankleBootTopY: 0.455,
  tallBootTopY: 0.635,
  sourceBaseSha256: 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51',
  sourceMaskSha256: 'ab3e2dc808cc9492d111b19c8282f1f330b0b73fd9b06bd96d1d308e216ab2f8'
})
