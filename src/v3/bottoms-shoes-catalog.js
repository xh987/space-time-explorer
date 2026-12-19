/**
 * 裤装与鞋首批 8 件（xingya-bottoms-shoes-batch1）：
 * - 5 件旧商品（bot-pants / bot-cargo / shoe-sneaker / shoe-boot / shoe-tall）
 *   复用 partnerItems.js 现有条目，不重复上架、不改价；
 * - 3 件新设计（b7-bottom-cloud-jogger / b7-bottom-star-shorts / b7-shoe-orbit-runner）
 *   按包内 items.json 建议价登记为新商品；
 * - GLB 根坐标已是 normalized-v1-avatar-root（feet y=0），不再套 position/rotation/scale；
 * - baseRecolor 只用于上衣染色后的下层 UV 合成，不改基础 GLB 与原 xingya-mask.png。
 */

export const BOTTOMS_SHOES_VERSION = 'b7-bottoms-shoes-batch1'

export const BOTTOMS_SHOES_DESIGN = Object.freeze({
  batch: 'bottoms-shoes-batch1',
  packageSha256: '95f46377b57018f561ebd373d7dfb7cb1da82c16d5bf1b988f31efebbdb08c0c',
  baseGlbSha256: 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51',
  originalMaskSha256: '3f50fcd76e0cc33edb0edc6adbd1fe1d697a5665254c7915682bc7644834895c',
  lowerMaskSha256: 'c6643cf53bf9cf8deb53f31cdfa189dc83d671582916d3c5b162520dd68c4bf6',
  lowerMaskPath: 'static/xingya-lower-mask.png',
  skinColor: '#f0c3a7'
})

const raw = [
  {
    id: 'bot-pants',
    name: '长裤',
    slot: 'bottom',
    price: 150,
    legacyFormalId: true,
    palette: { cloth: '#45617d', deep: '#344b63', seam: '#6f89a2', accent: '#e7d7a6' },
    baseRecolor: { pants: '#45617d', boots: '#344b63' },
    exposeThighs: false,
    coversBootShaft: false,
    bootRegionWithShorts: null,
    triangles: 1452
  },
  {
    id: 'bot-cargo',
    name: '工装裤',
    slot: 'bottom',
    price: 190,
    legacyFormalId: true,
    palette: { cloth: '#78864d', deep: '#596739', seam: '#a4ae76', accent: '#e4c46d' },
    baseRecolor: { pants: '#78864d', boots: '#596739' },
    exposeThighs: false,
    coversBootShaft: false,
    bootRegionWithShorts: null,
    triangles: 3252
  },
  {
    id: 'b7-bottom-cloud-jogger',
    name: '云朵束脚裤',
    slot: 'bottom',
    price: 180,
    legacyFormalId: false,
    palette: { cloth: '#86c8b4', deep: '#559b8b', seam: '#d8f0df', accent: '#f4e5b3' },
    baseRecolor: { pants: '#86c8b4', boots: '#559b8b' },
    exposeThighs: false,
    coversBootShaft: false,
    bootRegionWithShorts: null,
    triangles: 3484
  },
  {
    id: 'b7-bottom-star-shorts',
    name: '星章短裤套装',
    slot: 'bottom',
    price: 170,
    legacyFormalId: false,
    palette: { cloth: '#687db2', deep: '#4c5f91', seam: '#aab8dc', accent: '#f2ca5c', sock: '#f3ecd9', stripe: '#4b9d95' },
    baseRecolor: { pants: '#f0c3a7', boots: '#f3ecd9' },
    exposeThighs: true,
    coversBootShaft: false,
    bootRegionWithShorts: null,
    triangles: 1792
  },
  {
    id: 'shoe-sneaker',
    name: '帆布鞋',
    slot: 'shoes',
    price: 120,
    legacyFormalId: true,
    palette: { cloth: '#f1ecdf', deep: '#3d8fbd', sole: '#f7f0dc', outsole: '#397fa7', lace: '#425c72', accent: '#e8c66b' },
    baseRecolor: { boots: '#f1ecdf' },
    exposeThighs: false,
    coversBootShaft: false,
    bootRegionWithShorts: '#f3ecd9',
    triangles: 4264
  },
  {
    id: 'shoe-boot',
    name: '短靴',
    slot: 'shoes',
    price: 150,
    legacyFormalId: true,
    palette: { cloth: '#76503b', deep: '#50362b', sole: '#3f302a', outsole: '#2f2724', lace: '#d3b174', accent: '#d9b35f' },
    baseRecolor: { boots: '#76503b' },
    exposeThighs: false,
    coversBootShaft: true,
    bootRegionWithShorts: null,
    triangles: 3648
  },
  {
    id: 'shoe-tall',
    name: '长靴',
    slot: 'shoes',
    price: 180,
    legacyFormalId: true,
    palette: { cloth: '#41434f', deep: '#2e303a', sole: '#302d31', outsole: '#25242a', lace: '#777b91', accent: '#e5c36a' },
    baseRecolor: { boots: '#41434f' },
    exposeThighs: false,
    coversBootShaft: true,
    bootRegionWithShorts: null,
    triangles: 3936
  },
  {
    id: 'b7-shoe-orbit-runner',
    name: '星轨运动鞋',
    slot: 'shoes',
    price: 200,
    legacyFormalId: false,
    palette: { cloth: '#4d9f9a', deep: '#5d5b91', sole: '#f1e8d4', outsole: '#514d79', lace: '#e9e4d7', accent: '#f0c75b', coral: '#ed8068' },
    baseRecolor: { boots: '#4d9f9a' },
    exposeThighs: false,
    coversBootShaft: false,
    bootRegionWithShorts: '#f0c3a7',
    triangles: 6208
  }
]

export const BOTTOMS_SHOES_ITEMS = Object.freeze(raw.map((entry) => Object.freeze({
  ...entry,
  theme: 'b7',
  kind: 'buy',
  visibility: 'full',
  color: entry.palette.cloth,
  renderOrder: entry.slot === 'shoes' ? 2 : 1,
  model: `static/xingya-bottoms-shoes/${entry.id}.glb`,
  productImage: `/static/xingya-bottoms-shoes/products/${entry.id}-176.png`,
  thumbImage: `/static/xingya-thumbs/${entry.id}.webp`,
  baseRecolor: Object.freeze({ ...entry.baseRecolor }),
  palette: Object.freeze({ ...entry.palette })
})))

export const BOTTOMS_SHOES_ITEM_MAP = new Map(BOTTOMS_SHOES_ITEMS.map((item) => [item.id, item]))
