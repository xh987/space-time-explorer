/**
 * beta.9 收藏页形式 B：映射驱动的静态 3D 图 + 详情可选实时 3D。
 * Framework-neutral and uni-app safe: no window/document/fetch at module scope.
 *
 * 映射形状：collectible id -> { glb, list, detail, fit, camera, ... }
 * - glb / list.webp / list.png / detail.webp / detail.png 可写相对路径（拼到 root）或绝对 URL。
 * - list / detail 也可写字符串（按 WebP 处理），缺字段按 WebP -> PNG -> 原 2D -> 占位 回退。
 * - B01 十件按设计交付接入 256 列表图 / 768 详情图 / 统一机位（fov 35，yaw -18°，pitch 11°，
 *   每件独立 target/distance），其中 his-005 / his-009 已替换旧 286/512；
 *   challenge_star_300 与通用星印保留旧 286/512，不改尺寸。
 * - 新批次列表图省略 width/height 时默认按 256 接入，详情默认 512；容器只按 100% + aspectFit 自适应。
 */

import { LOCAL_PLACEHOLDER_SRC } from './local-placeholder.mjs'

export { LOCAL_PLACEHOLDER_SRC }

export const OBJECT_VERSION = '1.1.0'
export const DEFAULT_OBJECT_ROOT = '/static/collection-3d/v1.1'
export const PLACEHOLDER_ASSET = '/static/collect/placeholder.webp'
export const DEFAULT_LIST_IMAGE_SIZE = 256
export const DEFAULT_DETAIL_IMAGE_SIZE = 512
export const EXISTING_LIST_IMAGE_SIZE = 286
export const B01_LIST_IMAGE_SIZE = 256
export const B01_DETAIL_IMAGE_SIZE = 768

function existingList(model) {
  return Object.freeze({
    webp: `assets/list/${model}.webp`,
    png: `assets/list/${model}.png`,
    width: EXISTING_LIST_IMAGE_SIZE,
    height: EXISTING_LIST_IMAGE_SIZE
  })
}

function detailSet(model) {
  return Object.freeze({
    webp: `assets/rendered/${model}.webp`,
    png: `assets/rendered/${model}.png`,
    width: DEFAULT_DETAIL_IMAGE_SIZE,
    height: DEFAULT_DETAIL_IMAGE_SIZE
  })
}

function freezeCamera(camera) {
  return Object.freeze({
    ...camera,
    target: Object.freeze([...camera.target]),
    position: Object.freeze([...camera.position])
  })
}

function freezeSource(source) {
  return Object.freeze({
    ...source,
    sha256: Object.freeze({ ...source.sha256 })
  })
}

function mappedEntry(id, { name, rarity, camera, source, legacyAsset }) {
  return Object.freeze({
    model: id,
    glb: `models/${id}.glb`,
    list: Object.freeze({
      webp: `images/list-256/${id}.webp`,
      width: B01_LIST_IMAGE_SIZE,
      height: B01_LIST_IMAGE_SIZE
    }),
    detail: Object.freeze({
      webp: `images/detail-768/${id}.webp`,
      width: B01_DETAIL_IMAGE_SIZE,
      height: B01_DETAIL_IMAGE_SIZE
    }),
    name,
    kind: 'collectible',
    sourceRarity: rarity,
    fit: 'preferred',
    live3d: 'h5-experimental-toggle-default-off',
    legacyAsset,
    camera: freezeCamera(camera),
    source: freezeSource(source)
  })
}

export const OBJECT_3D_MAP = Object.freeze({
  'his-001': mappedEntry('his-001', {
    name: '燧石火种',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [-0.03156, 0, 0.03056], distance: 6.01821, position: [1.79401, 1.14833, 5.64906], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 2804, glbBytes: 277068, sha256: { glb: '455183df7e4c382c89c7d99de5a70f7f79ffaf7cf0f283f71e35287c1bc7cb84', list: '9b761cc9c90067fc86514b2f7c8e558f9e98741f15a9bf90e19de50662070077', detail: '35aee8ca4bfbdac27e1f90d26a2f5ca5a9f3ef44fe454abd8a6ad3092aa02117' } },
    legacyAsset: '/static/collect/his-001.webp'
  }),
  'his-002': mappedEntry('his-002', {
    name: '彩陶罐',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 6.57039, position: [1.99306, 1.25369, 6.134], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 4720, glbBytes: 499288, sha256: { glb: 'a048f96c4d2b346f5c857624460d3aa86c18f0dcb3cef77a0418e724972f2d36', list: '82facf6fbdee75596d5bebc4ccb20e7a55bb8789f09eb691fef688f459e87121', detail: '3d1878442124959a8f86b76f9d1d98cd86471a0176828ec7894306de6459b5cf' } },
    legacyAsset: '/static/collect/his-002.webp'
  }),
  'his-003': mappedEntry('his-003', {
    name: '甲骨片',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.20043, position: [1.57749, 0.99229, 4.85503], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 1724, glbBytes: 237504, sha256: { glb: '235c010e20f18954a8971da7534c834b118c2ede70771bf77a65b9d06828a2b9', list: 'aa23a9f886e665ffae72e5cfd61a489b3dd0e3167949e328ddc09d41fb82b0f0', detail: 'd4e9db7864353aa9ad68bc04377c9b33e89f9d8a28903cc49cd464fc67c43cc3' } },
    legacyAsset: '/static/collect/his-003.webp'
  }),
  'his-004': mappedEntry('his-004', {
    name: '半两钱',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.47146, position: [1.65971, 1.044, 5.10807], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 6338, glbBytes: 627712, sha256: { glb: 'b604f37baaf8eebc8916bf3ced792cf8a4bc3c978de85588f803850ad15ee77e', list: '2334e3a1c60a20f5b0f7089a1855aecee44d06edefdcabac2773431f6b753290', detail: 'd73b6c934f03605a40f0d9be3acf1a7c65eb50f90806ca9cf91b8676cfe5548a' } },
    legacyAsset: '/static/collect/his-004.webp'
  }),
  'his-005': mappedEntry('his-005', {
    name: '竹简',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.55184, position: [1.68409, 1.05934, 5.1831], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 4168, glbBytes: 405396, sha256: { glb: '1cca08a7264cd102f29ed11c04331352864b48d509a11612587e2b0761fa59d8', list: '03ed9547dd195d5c10879230ef116b78e326e1a303e197047d2996e83942bd67', detail: '07d6ab2107ecfcf0b0b2375a589636de0fdf0b3f5064cc9830ad1df3cd686249' } },
    legacyAsset: '/static/collect/his-005.webp'
  }),
  'his-006': mappedEntry('his-006', {
    name: '兵马俑残片',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0.07523, -0.04782], distance: 5.45124, position: [1.65358, 1.11538, 5.04137], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 4348, glbBytes: 421452, sha256: { glb: '39211342541c8bd121b14502d75484f7f74e342093bc6d9c7546568a05ba399a', list: 'd86e652e5d289d6f6954b905ade93bafe4d75b6e72a3a0e64bc2823a141da145', detail: '6cf78b9545dac193cbb1da89689366ddb8329988fe913914d7da564d5e62e363' } },
    legacyAsset: '/static/collect/his-006.webp'
  }),
  'his-009': mappedEntry('his-009', {
    name: '指南针',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.40949, position: [1.64091, 1.03218, 5.05021], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 6128, glbBytes: 677864, sha256: { glb: '98cff30883594eb819b8d997debc817928e29b1131fa77dd77ed5d5c40ef659f', list: '9adb37a000872ffc52a5245d224037055b3cfe5eb5d81327955fd89281bd7e25', detail: 'a1064c44cdb0069036d2a7c4eaadb6461e90319121f5107be410855c336ebb97' } },
    legacyAsset: '/static/collect/his-009.webp'
  }),
  'his-011': mappedEntry('his-011', {
    name: '青铜鼎',
    rarity: 'rare',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 6.30979, position: [1.91401, 1.20396, 5.89071], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 7304, glbBytes: 704236, sha256: { glb: '03bb858bdec10a0ee32cd3ec1a088c3d21c51e96185af2cb16b4c70f2d54d548', list: 'e0047b4f34b9c6c8137541d0b0015a1f1cff729095b95df74c1e6906c6ba4b33', detail: '1f5ed321c4375add7f49252f52aba63a871f55b0c440cda87c608a441bdb831b' } },
    legacyAsset: '/static/collect/his-011.webp'
  }),
  'his-014': mappedEntry('his-014', {
    name: '郑和宝船模型',
    rarity: 'rare',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.81638, position: [1.76434, 1.10982, 5.43008], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 7510, glbBytes: 737040, sha256: { glb: 'd9cf596514e9a3d6ac96dcbc39395d46ece20403735ecdcc9b24cfb5674fbc9f', list: '0af0ddd3ddcee9384240445841b7549cba26bc7ff2e4c79f1d2548d022a42b4c', detail: '9e65cabf08a7f53e3a2f5c09338eb159db961374bf20e4972bfa626b657c794b' } },
    legacyAsset: '/static/collect/his-014.webp'
  }),
  'his-018': mappedEntry('his-018', {
    name: '青铜爵',
    rarity: 'epic',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0.00336, 0.0017], distance: 6.03544, position: [1.83079, 1.15497, 5.63629], aspect: 1, coverage: 0.78 },
    source: { batch: 'B01', triangles: 5252, glbBytes: 507272, sha256: { glb: '90e140e3bb42e3b58aa67590b27f455f63682922f5221479b3ac45f5b2ff12b2', list: '38d3cdd98cca87ba803ecc5dbae8e35d794f264ef3cc8e9c19e2f7bf45a608ee', detail: '5efd4b938615615d5844db0d40422908608b4d09f2dc89823f20f0ac64f53168' } },
    legacyAsset: '/static/collect/his-018.webp'
  }),
  'his-007': mappedEntry('his-007', {
    name: '丝绸卷',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0.00127, 0], distance: 5.50323, position: [1.66935, 1.05134, 5.13772], aspect: 1, coverage: 0.78 },
    source: { batch: 'B02', triangles: 1868, glbBytes: 183352, sha256: { glb: 'bb2de30c9cdb1ed316a3f1e70cbf9af62a5457ec5ccda5c158f7bd57f5382064', list: '7e2a784b27d8250ad7220b3c131f7e184b6bef34ec365bcbb2f88c097380e70b', detail: '5b58fe8cd5cdeeede15748c4ea70d895c47346f52e91d00e68783b07048306fc' } },
    legacyAsset: '/static/collect/his-007.webp'
  }),
  'his-008': mappedEntry('his-008', {
    name: '青花瓷片',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.37388, position: [1.63011, 1.02538, 5.01696], aspect: 1, coverage: 0.78 },
    source: { batch: 'B02', triangles: 1212, glbBytes: 143164, sha256: { glb: 'd2b25dd665e4e9668762948c10e4ea307b33ec5ae64b4d0fbf1ca801a53799a0', list: 'ccf65dc8a88c2ef316a274fc59761d637078678af95754b489f5b4d72aa44e2a', detail: '5e24bb41a1580189b3ba18c92dedf5a8ba77e789234d1273faf57ddd7b774863' } },
    legacyAsset: '/static/collect/his-008.webp'
  }),
  'his-010': mappedEntry('his-010', {
    name: '老式电话机',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.96887, position: [1.81059, 1.13891, 5.57244], aspect: 1, coverage: 0.78 },
    source: { batch: 'B02', triangles: 4744, glbBytes: 459416, sha256: { glb: '48485498c8fbe8b1b19cfbff1a1587fcde118d5c74df14f8709401e2a275c337', list: '486d586e4dcc91f533d55a0a32068839841b3eaa571fd79f29bb1d8c59c6b26d', detail: '5b84fc6493e7ae156e5b6fa5f966507f3147a501b4abf7ef48ce3b494a8f30bb' } },
    legacyAsset: '/static/collect/his-010.webp'
  }),
  'his-012': mappedEntry('his-012', {
    name: '将军俑',
    rarity: 'rare',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.58383, position: [1.6938, 1.06545, 5.21297], aspect: 1, coverage: 0.78 },
    source: { batch: 'B02', triangles: 7700, glbBytes: 746052, sha256: { glb: '727c9dd07ecbeeea261ee84952cdf0d8e0c2ebba9f374c1bdd0cb4eb9cf172d3', list: 'b02f93f4654909be1bf671d8dca7099f27c56711d1959e1dc94e7c2c5149eb08', detail: '110814c58e4707bf5d2f71246d46b28c44743ce09155d5d6d4c1943058f8e094' } },
    legacyAsset: '/static/collect/his-012.webp'
  }),
  'his-013': mappedEntry('his-013', {
    name: '活字块',
    rarity: 'rare',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.66762, position: [1.71921, 1.08143, 5.29119], aspect: 1, coverage: 0.78 },
    source: { batch: 'B02', triangles: 1802, glbBytes: 196444, sha256: { glb: '07bb1ed1f7910b07b70877ada4a45632486493d04664aa609817bf6d635864d9', list: '51954bb7dc6bc1dda115d8eb21fe5f2dd09bcc3948807a5c537704493415e934', detail: 'd4e557d42dc840a02e6fad93d745555d201c288300550b50d700424b85feb44d' } },
    legacyAsset: '/static/collect/his-013.webp'
  }),
  'his-015': mappedEntry('his-015', {
    name: '蒸汽机模型',
    rarity: 'rare',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.72604, position: [1.73693, 1.09258, 5.34573], aspect: 1, coverage: 0.78 },
    source: { batch: 'B02', triangles: 6744, glbBytes: 653272, sha256: { glb: 'd6837c5e07ad6635d2cb5a3b21acfb145cfc0ba8869f02c158a1cbd729845b36', list: '254a01111c76266e57905e949d593f65e61e03f65de8954b1931afca33e5cfc4', detail: '73e3f4f17809ff6442a7f308474181e56ff0b5423e7e92d6c231b96ee1dc7a91' } },
    legacyAsset: '/static/collect/his-015.webp'
  }),
  'his-016': mappedEntry('his-016', {
    name: '五四传单',
    rarity: 'rare',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.34789, position: [1.62222, 1.02042, 4.99269], aspect: 1, coverage: 0.78 },
    source: { batch: 'B02', triangles: 604, glbBytes: 110292, sha256: { glb: 'f8a47f8eeee88a50511a526e5ba3b09f3fb3469a83fdf7e521a216ce29d486c8', list: 'e2178c008cdb0b7a352482fc90bccfe66aad0c6c3afc291b0f19c98b948cc991', detail: '8667d486e1c7e0ccc7a8179cd16ceaf377e6ba7a52f8a304f7916793d9e44697' } },
    legacyAsset: '/static/collect/his-016.webp'
  }),
  'his-017': mappedEntry('his-017', {
    name: '开国大典纪念章',
    rarity: 'rare',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.2535, position: [1.59359, 1.00241, 4.90458], aspect: 1, coverage: 0.78 },
    source: { batch: 'B02', triangles: 3046, glbBytes: 309844, sha256: { glb: 'c577f6daa678ee473dd15c02563d9bf621c46acefbb202aa60898b75a759a7dc', list: '000da0d37a32f54046be24b9d8f510adaceb36521db1e526a15d5d4f488a4f3b', detail: 'f87564e269e22eb6a92d62e8cb5aab64b5fa920e06e9d6f64eb345891dfa0d30' } },
    legacyAsset: '/static/collect/his-017.webp'
  }),
  'his-019': mappedEntry('his-019', {
    name: '敦煌经卷',
    rarity: 'legendary',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.27896, position: [1.60132, 1.00727, 4.92835], aspect: 1, coverage: 0.78 },
    source: { batch: 'B02', triangles: 2096, glbBytes: 275912, sha256: { glb: 'bf979d296395f7e51cf47299dfed19a541bac555f10573bc8ebe4b520996065e', list: '97ddf5d92a27feaf8d2199d4901d22088a317592820354be796792179cddaa23', detail: '93d1607c9f59ab8fcff12bb98da067800993642b1d5ab48a771a79bae384988d' } },
    legacyAsset: '/static/collect/his-019.webp'
  }),
  'his-020': mappedEntry('his-020', {
    name: '东方红一号模型',
    rarity: 'mythic',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 6.02295, position: [1.827, 1.14923, 5.62292], aspect: 1, coverage: 0.78 },
    source: { batch: 'B02', triangles: 4632, glbBytes: 449760, sha256: { glb: '25d44dcd632055b09515c10d8f0fe65686966325f69ea90b623a3862bfc65c43', list: '910c3eb1141fdf439f14fb42974ded4dc10fcb7eedba8715fdfea716cd460e5d', detail: '9ab389903835c28867745014176149905cdfe99e5cc02cb801f26930eb4ca016' } },
    legacyAsset: '/static/collect/his-020.webp'
  }),
  'geo-001': mappedEntry('geo-001', {
    name: '椰枣',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, -0.01629, 0], distance: 5.4876, position: [1.6646, 1.03079, 5.12313], aspect: 1, coverage: 0.78 },
    source: { batch: 'B03', triangles: 6124, glbBytes: 594244, sha256: { glb: '1a3737a6c6bdc686122d724342ddf8c5c53b6d833d165b30699422eda858c8dd', list: 'a5ab6cf6eaed4fe8ee193111e7d46b5b4caf4c314160701dc1636a67b427095c', detail: '61b30827520c532ca8b96e8b6bcb8e4dab0122f5f2b3cdc3ba734de6474f5837' } },
    legacyAsset: '/static/collect/geo-001.webp'
  }),
  'geo-002': mappedEntry('geo-002', {
    name: '咖啡豆',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0.00055, -0.04432, 0], distance: 5.50349, position: [1.66998, 1.00579, 5.13797], aspect: 1, coverage: 0.78 },
    source: { batch: 'B03', triangles: 5612, glbBytes: 542992, sha256: { glb: '22b9f4174f914f31fbee7e3498467f8e2134600ee9afa3a901ac0729dc8da7bc', list: '6da68c78a0c058a65eb2819b446bc5dc9ec6749ac39d0607693451ba1fad3367', detail: 'e7b71196fcfb3f1a7130e45b252718e598f6afed0bff7b2787a3746ab61e60f0' } },
    legacyAsset: '/static/collect/geo-002.webp'
  }),
  'geo-003': mappedEntry('geo-003', {
    name: '橡胶块',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [-0.02813, 0, 0], distance: 6.43475, position: [1.92378, 1.22781, 6.00737], aspect: 1, coverage: 0.78 },
    source: { batch: 'B03', triangles: 3116, glbBytes: 303256, sha256: { glb: 'bf7ea99887711c4dfef5e11656140d491530002a1902635f952e4d9e51dfb2fd', list: 'c5870782a73ee97cd0c17f61bea6f0cdb70734cad7e053a808b235cae03f3842', detail: '31e383cf651e3313ea5d09c271107446ac2c645927316b79720c68303bac367a' } },
    legacyAsset: '/static/collect/geo-003.webp'
  }),
  'geo-004': mappedEntry('geo-004', {
    name: '羊毛线',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 6.93096, position: [2.10243, 1.32249, 6.47062], aspect: 1, coverage: 0.78 },
    source: { batch: 'B03', triangles: 6860, glbBytes: 662700, sha256: { glb: 'be1e7111178057fcb8b184c1b120c88fa4f39def1db68a6399106be5e1c29018', list: 'e684b66a05c4091a4898b040af282122cfcf24c6de0fc7ca6c517ad85f45311e', detail: '2ca3c03a57f4660a6d4d946260c19aa4f44d79a86e92ed3b25d1be1aee69b678' } },
    legacyAsset: '/static/collect/geo-004.webp'
  }),
  'geo-005': mappedEntry('geo-005', {
    name: '茶叶罐',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 6.65235, position: [2.01792, 1.26933, 6.21052], aspect: 1, coverage: 0.78 },
    source: { batch: 'B03', triangles: 2964, glbBytes: 290520, sha256: { glb: '36f80621eab6a04cb0403c36457ed65c03af59a1d450e487a370d45e6259e3b5', list: '920574cf4bf971874bc3828915b9e24ccfaf1a2e0422a5a7132896602b60262f', detail: 'caf3e10eb96b0360eee31c284cbe81b7e1192451f9fd4a8a061872a67e1743df' } },
    legacyAsset: '/static/collect/geo-005.webp'
  }),
  'geo-006': mappedEntry('geo-006', {
    name: '香料包',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 6.54685, position: [1.98592, 1.2492, 6.11202], aspect: 1, coverage: 0.78 },
    source: { batch: 'B03', triangles: 8588, glbBytes: 829396, sha256: { glb: '6a4ee056c35927987385d5ebe0e58871ffd2c3ec8a5bfe6de272ff246451d878', list: '344e82d3b16a5c40d9b51ebd6cf92322c6e2008ce2e58386747b6620c41b091a', detail: '55b2f834707469010eb2949895f44a07aeba6e12113d37fb625abb6e490013fd' } },
    legacyAsset: '/static/collect/geo-006.webp'
  }),
  'geo-007': mappedEntry('geo-007', {
    name: '荷兰木鞋',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0.00146, 0, -0.02077], distance: 7.56327, position: [2.2957, 1.44314, 7.04017], aspect: 1, coverage: 0.78 },
    source: { batch: 'B03', triangles: 6752, glbBytes: 651456, sha256: { glb: 'db00a1ec87dd12347a28c6ea20c710f96b5cae4409c800d2489f0ac363406c52', list: '973ab8e1994f4e7f9c70bcae3c48017bd0627a302d0dbf3b4e900df64df221fc', detail: 'c232e04572c795f4e803250f0c1f9dcacb972dcb15ac27f98e76e87377088154' } },
    legacyAsset: '/static/collect/geo-007.webp'
  }),
  'geo-008': mappedEntry('geo-008', {
    name: '考拉玩偶',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [-0.02818, 0, 0], distance: 6.10884, position: [1.82487, 1.16562, 5.70311], aspect: 1, coverage: 0.78 },
    source: { batch: 'B03', triangles: 8668, glbBytes: 838084, sha256: { glb: '3b86c3aa543097117470ee7a48ef8285854612cca08bd1f544c9c66c7d69c988', list: '0402e08089aa0a2b4b6b57a2f7837f37fe02cf73e02fb85fe9b8dc5f7f00b97a', detail: '473a42e8d2e8f7ea66bb3461b531fe94452fdd9558b294c1d670896545bd64fe' } },
    legacyAsset: '/static/collect/geo-008.webp'
  }),
  'geo-009': mappedEntry('geo-009', {
    name: '企鹅摆件',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, 0, 0], distance: 5.9642, position: [1.80918, 1.13802, 5.56807], aspect: 1, coverage: 0.78 },
    source: { batch: 'B03', triangles: 6582, glbBytes: 636772, sha256: { glb: '6ae6762868dc0d5f37e71ee1cd926d7707998338d46823bbeb5ed99cbaf59488', list: '9eadc3f7b3716a29f20e34376e9fc66c6d76be9b3a0bf8999c4cae79c4e46797', detail: '38ae3fa593ede23139499e45075a8281d43042c3e90ecb9b100b1630a7693288' } },
    legacyAsset: '/static/collect/geo-009.webp'
  }),
  'geo-010': mappedEntry('geo-010', {
    name: '骆驼玩偶',
    rarity: 'common',
    camera: { fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0, target: [0, -0.00669, 0], distance: 6.18769, position: [1.87697, 1.17397, 5.77672], aspect: 1, coverage: 0.78 },
    source: { batch: 'B03', triangles: 8324, glbBytes: 805780, sha256: { glb: '839937bddf3fd9cf14619db8f554f6e9ef3e84e1af5b46637f5500aad84bd7cd', list: 'aa7a0f2ba41c09ba88d867ad353a2c3d23696c45a84c2e16d3c660218c4d9117', detail: '2fa8158e44799a4613198479c1244d8211912e17ae63c6907c165d7fa1cbb01e' } },
    legacyAsset: '/static/collect/geo-010.webp'
  }),
  'geo-011': mappedEntry('geo-011', {
    name: "风车模型",
    rarity: "rare",
    camera: {"fov":35,"near":0.05,"far":100,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,-0.00054,0],"distance":6.16274,"position":[1.8694,1.17536,5.75343],"aspect":1,"coverage":0.78},
    source: {"batch":"B04","triangles":9580,"glbBytes":925724,"sha256":{"glb":"771d5db8c09ec5f4a087062799ce25bc7a94b7564eccc38fb2067039c6779a89","list":"c804640205dc25e901a5d002b3ee71205da4df44f42920e26127ce33b1fa7344","detail":"be9b877f105d28e57cec1c16e8b1e5f88cd6cd319d4b795481350c9c7f49fab1"}},
    legacyAsset: "/static/collect/geo-011.webp"
  }),
  'geo-012': mappedEntry('geo-012', {
    name: "波斯地毯",
    rarity: "rare",
    camera: {"fov":35,"near":0.05,"far":100,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.1848,"position":[1.57275,0.98931,4.84044],"aspect":1,"coverage":0.78},
    source: {"batch":"B04","triangles":5376,"glbBytes":521168,"sha256":{"glb":"a10daa2c728b4d1703dd31aca23fb631745013ace3560935e27d9438187f0ead","list":"a86625d64e511b2718b499164918501a1ae3f3680d13d7f2e5b63bdf41efe55f","detail":"a49ae36398dc61cf0379ff607d108c98432a4449a9c162ed90f26ce3a3db48d0"}},
    legacyAsset: "/static/collect/geo-012.webp"
  }),
  'geo-013': mappedEntry('geo-013', {
    name: "北极狐挂件",
    rarity: "rare",
    camera: {"fov":35,"near":0.05,"far":100,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0.06319,0,0],"distance":6.15093,"position":[1.92901,1.17365,5.7424],"aspect":1,"coverage":0.78},
    source: {"batch":"B04","triangles":4956,"glbBytes":480720,"sha256":{"glb":"7ae8be3a9863cbab1458b476a47bd04f3dddeaaf65c0986b8e213e4a1006d9ca","list":"4c6e137c11b0e7aaedfe71ae51b2be03ea3e3e41089fdb688df6293bc52bf596","detail":"41645f904e0210a736dbbd3d72844dddabb77c6d1308b342cae2c75abbc33390"}},
    legacyAsset: "/static/collect/geo-013.webp"
  }),
  'geo-014': mappedEntry('geo-014', {
    name: "大堡礁珊瑚",
    rarity: "rare",
    camera: {"fov":35,"near":0.05,"far":100,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0.09239,0.01306],"distance":5.53735,"position":[1.6797,1.14896,5.18263],"aspect":1,"coverage":0.78},
    source: {"batch":"B04","triangles":6660,"glbBytes":643584,"sha256":{"glb":"8daedd94cf9e876ed9fcbfdb6eaf98dcda6daf44b9e0ca5d881f191fe590e6b1","list":"8a9bec73f48cc4fa828419727d0e3d8849e22e1711e021b587f16f71b92596bf","detail":"dbd4a60e77c0097ba38314e1f7a4f369758903cb9fb42290d3e533f90780a2dd"}},
    legacyAsset: "/static/collect/geo-014.webp"
  }),
  'geo-015': mappedEntry('geo-015', {
    name: "亚马孙树叶标本",
    rarity: "rare",
    camera: {"fov":35,"near":0.05,"far":100,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,-0.00501,0],"distance":5.38026,"position":[1.63205,1.02159,5.02292],"aspect":1,"coverage":0.78},
    source: {"batch":"B04","triangles":4228,"glbBytes":412016,"sha256":{"glb":"ab8481eb05bf59438d00ef5cc0fcb1dcec68201b83d786f261f0d58bc1c607a8","list":"adac167e1fe4d79a1129cc66e60328e13a352626a8b72f2e5a574cebd847828c","detail":"8b3108494e7aab54d74275f287798c771b085d660772243a59dd9a99f38b6a12"}},
    legacyAsset: "/static/collect/geo-015.webp"
  }),
  'geo-016': mappedEntry('geo-016', {
    name: "青藏牦牛毛",
    rarity: "rare",
    camera: {"fov":35,"near":0.05,"far":100,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.53741,"position":[1.67971,1.05659,5.16963],"aspect":1,"coverage":0.78},
    source: {"batch":"B04","triangles":6068,"glbBytes":586744,"sha256":{"glb":"d996d909e8baf9801ae8da28550a9fa6dc9a78fcb6a0872a652eb57c225e8d46","list":"80c1df292fbe589364e091f9ae187e117920835edf1e8a3165f6b63f24942514","detail":"85c36228e267eecbc364dd37d2a520228ad68b8eb0223ef8173b3831d61bd53b"}},
    legacyAsset: "/static/collect/geo-016.webp"
  }),
  'geo-017': mappedEntry('geo-017', {
    name: "撒哈拉沙瓶",
    rarity: "rare",
    camera: {"fov":35,"near":0.05,"far":100,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":6.13556,"position":[1.86116,1.17072,5.72805],"aspect":1,"coverage":0.78},
    source: {"batch":"B04","triangles":2688,"glbBytes":264964,"sha256":{"glb":"ad8d69c0739d9378cbeeefcbcc8d6e9622f1bcade9c38ae92af9afa844256106","list":"417a86cf05c5e9e95b318a65c654d86fe32510d3f2ebde7a922d6a8bd3a1ca9f","detail":"40e7ff27aaf56ad3ca5f881f72305cce94f0111c1e91530c93cfd7b8bc8dbfc2"}},
    legacyAsset: "/static/collect/geo-017.webp"
  }),
  'geo-018': mappedEntry('geo-018', {
    name: "极地冰芯模型",
    rarity: "epic",
    camera: {"fov":35,"near":0.05,"far":100,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.88664,"position":[1.78565,1.12322,5.49566],"aspect":1,"coverage":0.78},
    source: {"batch":"B04","triangles":2624,"glbBytes":256852,"sha256":{"glb":"48ee17f6c9c3e2460be12b1b2c77bd81af7e7738db6ca5dea43181ac9c184f75","list":"c4f8e23dd46b979ba072ee330ecf24a44d56051cc3b07319bb521489db487c68","detail":"3b35fd1de6de8a77284a50dc1bf59adf9633824374854ce17475b3d7ddf67c43"}},
    legacyAsset: "/static/collect/geo-018.webp"
  }),
  'geo-019': mappedEntry('geo-019', {
    name: "死海盐晶",
    rarity: "legendary",
    camera: {"fov":35,"near":0.05,"far":100,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0.07933,-0.03957],"distance":5.89954,"position":[1.78956,1.20502,5.46814],"aspect":1,"coverage":0.78},
    source: {"batch":"B04","triangles":1960,"glbBytes":191512,"sha256":{"glb":"2dd6b752a41f0e33d7d9cf094d8b1541f4ffe98a881840caabd968dd8c855619","list":"2e4b4a66e3d1f24c0b8e6cf8220d55ad512ed879c05f775a2c1b8056f8dbe228","detail":"3c8d9d0825d23e575652e03290d074d1119f1a9cb709d0cc2a9aeeb0e276b38e"}},
    legacyAsset: "/static/collect/geo-019.webp"
  }),
  'geo-020': mappedEntry('geo-020', {
    name: "环球航海罗盘",
    rarity: "mythic",
    camera: {"fov":35,"near":0.05,"far":100,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.52827,"position":[1.67694,1.05484,5.1611],"aspect":1,"coverage":0.78},
    source: {"batch":"B04","triangles":5736,"glbBytes":557704,"sha256":{"glb":"6f6dbffe595f3a52f25b2a9d6dd25baf4134529ae2b2e98cdab2675909681e1b","list":"ccda8f0195f7285f2392b1d7a69f6013f2ad4b0fd54bccc1c739adbdba080837","detail":"2319e0254ae13edede61de672a9a27fa174824602a7fecc6cbd4908bfaa83162"}},
    legacyAsset: "/static/collect/geo-020.webp"
  }),

  'mor-001': mappedEntry('mor-001', {
    name: "宪法书签",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.06263,"position":[1.5357,0.966,4.72639],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B05', triangles: 2232, glbBytes: 220396, sha256: { glb: 'eb3ce7530e2990e05665cad9264b3f6de7ec1c9420d45a7e55819ff4ef3da91b', list: 'db4379209294ffecc75b92de6a3ad2b329f1c78b2949ae83b3a139cd35391a3a', detail: '8644745943f2bb624c03bf80cef332569511e83460c8edb75927895fe22d13e5' } },
    legacyAsset: '/static/collect/mor-001.webp'
  }),
  'mor-002': mappedEntry('mor-002', {
    name: "天平模型",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.52085,"position":[1.67469,1.05343,5.15417],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B05', triangles: 4916, glbBytes: 476852, sha256: { glb: 'c9ce9e50fe369e33c7b7176f102705a42094292ae25fffb867e21920bdee0af4', list: '9f06a63686528b769311b9425a811f8585b88cc213c46b9324d6f46b98fc890f', detail: '19091c8ad83fcf64da035141f61dfe6b951f0552608c486230bf975aa083b5b4' } },
    legacyAsset: '/static/collect/mor-002.webp'
  }),
  'mor-003': mappedEntry('mor-003', {
    name: "志愿徽章",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.69932,"position":[1.72883,1.08748,5.32079],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B05', triangles: 3164, glbBytes: 309992, sha256: { glb: 'b808cb902d212c30fac48b02f80a897b56d612bf5095b0fb695c23d5fba764fe', list: '433c2e143dcd04bc6b6a7e311591a91ca24df42a18bcaad86227f526a2b138df', detail: '059a1e197d7a3ec1663419342515cb3c356881cfbeba3136e2909893fdcf3ccd' } },
    legacyAsset: '/static/collect/mor-003.webp'
  }),
  'mor-004': mappedEntry('mor-004', {
    name: "家风木牌",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.36606,"position":[1.62774,1.02389,5.00966],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B05', triangles: 1218, glbBytes: 135444, sha256: { glb: '27339062ea3782c9184c512e08508d7fe801244459bfd248a3c48286d499d180', list: '7476965ada7397a1b81c5447e446710f368f6af2acc440872258a49014239e36', detail: 'd79321c623d9b618d2690a22ca49c8a97595374f5628d42dc6a47b20199d341e' } },
    legacyAsset: '/static/collect/mor-004.webp'
  }),
  'mor-005': mappedEntry('mor-005', {
    name: "诚信印章",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.65108,"position":[1.71419,1.07828,5.27575],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B05', triangles: 1826, glbBytes: 201020, sha256: { glb: 'c844de5590c4a31ee1b803f626348dd747940c9bd43d42338ce3f78ef85ccd32', list: '6e798abf284874d4995d630b4cc17a74bd2673456fa2e34c13217ab8378d87a8', detail: 'ee78607af2c7314ae5eecdf77c04e37b4302b6c282b55c84d7dca959669ce06b' } },
    legacyAsset: '/static/collect/mor-005.webp'
  }),
  'mor-006': mappedEntry('mor-006', {
    name: "法槌模型",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.84129,"position":[1.77189,1.11457,5.45333],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B05', triangles: 1588, glbBytes: 158296, sha256: { glb: '63e39a59126eabbf2c7c8f2b56486d14b88d1a2dac42db3115c8d2538b7c694f', list: '2d3438b2671ef116f4f5d8ab86eb7f1ff1777b411e2a8fd57537ff36c1e15363', detail: '6dd895a2028b2821e4ceadf1bcd3c4ed0fff847f53fb2e458a6e9c07d58805a3' } },
    legacyAsset: '/static/collect/mor-006.webp'
  }),
  'mor-007': mappedEntry('mor-007', {
    name: "国旗徽章",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.18788,"position":[1.57369,0.98989,4.84332],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B05', triangles: 1092, glbBytes: 119320, sha256: { glb: '7df96d2be956e2de8f796d6687e203f4627d6d51a2edfcad6d3679fedcd9f1cb', list: '55c0def2749a224441d935e9e65ad75fb8bc1ec475711f1848a6f978672fc774', detail: 'f33a836c4d1a5f77c241801e36c7a3a4db065450b6bbd79dd9b99a6cf38a7451' } },
    legacyAsset: '/static/collect/mor-007.webp'
  }),
  'mor-008': mappedEntry('mor-008', {
    name: "社区地图",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.27692,"position":[1.6007,1.00688,4.92644],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B05', triangles: 1198, glbBytes: 143364, sha256: { glb: 'b96fd9610173fd7cb82a000576a99bf11714383ea7dd56905e749da846d92d82', list: '0a68ae34492fb6bdb92bd32eef79c7f129e18e02eafc2cd8c13f2c8ddd261ccd', detail: '8b805295da9641303d6703012d36350d766209b28131cba905e54031f66fa2e4' } },
    legacyAsset: '/static/collect/mor-008.webp'
  }),
  'mor-009': mappedEntry('mor-009', {
    name: "环保徽章",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.60576,"position":[1.70045,1.06963,5.23344],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B05', triangles: 2904, glbBytes: 283888, sha256: { glb: 'b4b6eac39ccc621cf3e723aa22bede1bc6bba68fbaf1c9c0de39a2df58f9c71b', list: '2072ddef1e89be6dc937f5261ce456b359d7db804b5938388ce061ba176c9f84', detail: 'b5689339971aaba3859c7687ff76edea1755215d89dfe49180ac79f12eba094b' } },
    legacyAsset: '/static/collect/mor-009.webp'
  }),
  'mor-010': mappedEntry('mor-010', {
    name: "感恩信",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.28672,"position":[1.60367,1.00875,4.93559],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B05', triangles: 3240, glbBytes: 315212, sha256: { glb: 'b746179ba16a7c205d5e38b2113562161729854b40bcb0204be23591edecae7e', list: '99f2062f71bb07d2921750cdff7c22655a56dbac6fba6497863b01279895aad5', detail: 'cf7c5c952601fa94c1d4960281293133a3189fc89cd3d4d8ea8a33ba27609b92' } },
    legacyAsset: '/static/collect/mor-010.webp'
  }),
  'mor-011': mappedEntry('mor-011', {
    name: "时间胶囊",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.97264,"position":[1.81174,1.13963,5.57595],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B06', triangles: 5644, glbBytes: 550468, sha256: { glb: '118a9a7bff641e96bb16ec661ab3086baa12276de7ddd0dd1f96c13d179dd05c', list: 'e2307d172e7c307636ee97983b1c696d18e99ae31ab06c3d6d5df41668994ddb', detail: '54d0e38ca218faa3802a45cc178b4d45cdc1f6577e25098aceeee441e71db96a' } },
    legacyAsset: '/static/collect/mor-011.webp'
  }),
  'mor-012': mappedEntry('mor-012', {
    name: "班级公约卷轴",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.60278,"position":[1.69955,1.06906,5.23066],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B06', triangles: 3422, glbBytes: 354468, sha256: { glb: 'fb988ee7d62e9b10361655a406d8bc1df5fdb40422d6291f4bc390588818774f', list: '7fe5260ad3b1c10f5a98cf2d08ea256e1b1ad21a4f1ddcdfe65843635ca7cd62', detail: '7cd8e9abf099a2b686860c97fdd15a744f3d176f0ca577d6738514687b17d818' } },
    legacyAsset: '/static/collect/mor-012.webp'
  }),
  'mor-013': mappedEntry('mor-013', {
    name: "民族团结徽章",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.36917,"position":[1.62868,1.02449,5.01257],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B06', triangles: 5456, glbBytes: 533552, sha256: { glb: '950fa445be20513c8cbafb523ae87827bc149bd880454de9e6222707f237d6fd', list: '1ef947d04060ab9ebced89806a4613ce04fa25a0df0869cf5be3ac096045b555', detail: '4fe240c124645adeec31e768facf97dcb8d73c08722b6cd34cf0498c7389a06d' } },
    legacyAsset: '/static/collect/mor-013.webp'
  }),
  'mor-014': mappedEntry('mor-014', {
    name: "未成年人保护手册",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.62363,"position":[1.70587,1.07304,5.25012],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B06', triangles: 2514, glbBytes: 272684, sha256: { glb: 'dfb1ef5c359ccd9f293d1282e9b760c448d56775dcecca931e587e0e65cd4bcf', list: '6d81ab51650904ecb36b6da0fa6d807158c82b14ab47d7033b70e3e53032d890', detail: 'cfdddb46d5db5d57a6061b9414f35ff44abcc050ffb00b84ca779852d50993d5' } },
    legacyAsset: '/static/collect/mor-014.webp'
  }),
  'mor-015': mappedEntry('mor-015', {
    name: "网络文明书签",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.07429,"position":[1.53923,0.96822,4.73727],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B06', triangles: 1956, glbBytes: 193816, sha256: { glb: 'fa7fa5e252ad4f5fcd7b86e515e688e354de451a5139cf1b7d29b30c7fb28871', list: '281a0005a50230bca66fd5c24eeccd15f9cbb22b3306a6ab9a1200bc8efbdaa3', detail: '50c7dd21b0d0e6215041e5279a70dd63640723811cc3f8a9639b417b2df1af48' } },
    legacyAsset: '/static/collect/mor-015.webp'
  }),
  'mor-016': mappedEntry('mor-016', {
    name: "劳动工具模型",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[-0.00218,-0.0035,0],"distance":5.57137,"position":[1.68783,1.05957,5.20133],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[-0.00218,-0.0035,0],"modelRotation":[0,0,0]},
    source: { batch: 'B06', triangles: 2728, glbBytes: 267768, sha256: { glb: '5b5bf7c4e7d2f21140d673eba94a222c5cb4c8b82a179c8b06550053e5a27500', list: 'd3fefec9942813ecedf128812d6c4043e40705ad8cb93629a8852f685af14a91', detail: '5912fb8e4ec29f2e00ab9a3f6c1682bdf9791bcbc8232eaa09856a0506b49ce6' } },
    legacyAsset: '/static/collect/mor-016.webp'
  }),
  'mor-017': mappedEntry('mor-017', {
    name: "红色故事连环画",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.59507,"position":[1.69721,1.06759,5.22346],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B06', triangles: 1862, glbBytes: 197088, sha256: { glb: 'f9ed3cf040f41a9a56f2ba80567bd77beb2c3204a0160cf2ebe86a9fa6906ba6', list: 'cbfb506a70321fe50d1aafc1d13d5b717b48f9faea7811030e4acd222e63257c', detail: 'c59ca92b1ddf596e94e14a2f78849dcfe1f429e3167c75e8e8d6a13ae1a6dcfe' } },
    legacyAsset: '/static/collect/mor-017.webp'
  }),
  'mor-018': mappedEntry('mor-018', {
    name: "民法典卷轴",
    rarity: 'epic',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.48026,"position":[1.66238,1.04568,5.11628],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B06', triangles: 4602, glbBytes: 463136, sha256: { glb: '184b7de02990bb0d4bf37f372f59694fa31fd4d3c5de9b686deee88e53d38553', list: 'd6b188aae8bc835f5c6be3c73d4e550ed8d71eb539553f3f81b1931965b795e6', detail: '74f1c7c6e6de65b22f1ddbbe7ca2dd35350e9a5bab620fc5d2a1428d78f6e966' } },
    legacyAsset: '/static/collect/mor-018.webp'
  }),
  'mor-019': mappedEntry('mor-019', {
    name: "和平鸽徽章",
    rarity: 'legendary',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.44674,"position":[1.65221,1.03929,5.08498],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B06', triangles: 6680, glbBytes: 651008, sha256: { glb: 'fbacd502d858f3baa39d830a8f585cc70792ce0b531ce57945dac4f082e7b461', list: '5d79525c75b003459e7d39683cc75c4490e1b1388fe150a494e5ef22e02a38b2', detail: '76cf0597889f026a0260e0814a419bfb910dfd8687bb860a4e41d92c5d8bac3d' } },
    legacyAsset: '/static/collect/mor-019.webp'
  }),
  'mor-020': mappedEntry('mor-020', {
    name: "共和国勋章模型",
    rarity: 'mythic',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.43405,"position":[1.64836,1.03687,5.07313],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B06', triangles: 6508, glbBytes: 629984, sha256: { glb: '50f0841a97ae24277551c447b462950edf32fc3b27be97546084b1a6584982ba', list: '4232f866e565f849048acdb104691039b582d0abe12179e3a2ac7c1e358acb53', detail: '28d91542da54260c4a5de5abc7dc3f0f071351380e6daba07c4c39beef054455' } },
    legacyAsset: '/static/collect/mor-020.webp'
  }),
  'bio-001': mappedEntry('bio-001', {
    name: "叶脉书签",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.06325,"position":[1.53588,0.96611,4.72696],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B07', triangles: 3756, glbBytes: 364884, sha256: { glb: '658b71809a77d1d1814c86cadf638c984cb35bb6296fa74f22eae5686405aeb6', list: '764c15b542a4d397644a97766115de0c0b1cebe86396801a0ff27c1659783f79', detail: '719b393c636fddf40291e15632c92f66ffa0ea3e39aa015b762d7e6514a8e84d' } },
    legacyAsset: '/static/collect/bio-001.webp'
  }),
  'bio-002': mappedEntry('bio-002', {
    name: "昆虫标本",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.7443,"position":[1.74247,1.09606,5.36278],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B07', triangles: 7456, glbBytes: 722648, sha256: { glb: '4c78c4dd4964ab519309401eef741a59c1ff9647f5d49733ff143a14507ce850', list: '019bc84de85a7ef44a6482496e21fda305978edda2ee5c942eb793f97b529fd0', detail: '13c9153f30dcec194c0a73e1657fd7666ad5cc90f155711aaa2c48e0d744e65c' } },
    legacyAsset: '/static/collect/bio-002.webp'
  }),
  'bio-003': mappedEntry('bio-003', {
    name: "鸟羽",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.05613,"position":[1.53372,0.96476,4.72032],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B07', triangles: 3084, glbBytes: 298476, sha256: { glb: '6218f9cb1a9b09eeb9abf3991bbdee944c429c8416d772ed55205ea2fe3d5fb1', list: 'c8f8ee8495b7d924af9937a12e25e70173c793bbcf8a435994e447cee192d0d3', detail: 'a8ca75641b708bb04ea1b57add2a75ec32e6e88d3956f5f34e95898903d3b691' } },
    legacyAsset: '/static/collect/bio-003.webp'
  }),
  'bio-004': mappedEntry('bio-004', {
    name: "松果",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0.00185,0],"distance":5.78717,"position":[1.75548,1.1061,5.4028],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0.00185,0],"modelRotation":[0,0,0]},
    source: { batch: 'B07', triangles: 6096, glbBytes: 589528, sha256: { glb: '54b24d4e8907c3c60dfc76a81f82710c907563a29aa41a6db799f37e253201a6', list: 'd981797c5d9b00d1bcb2257e6a2ea4d6a1296161447b9872d6334b1959a47e5a', detail: '166aa9278f9dae44ec656409704f9e2eaec2589780c10033100ee503764a8254' } },
    legacyAsset: '/static/collect/bio-004.webp'
  }),
  'bio-005': mappedEntry('bio-005', {
    name: "蘑菇标本",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":6.2271,"position":[1.88892,1.18819,5.81351],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B07', triangles: 8720, glbBytes: 842940, sha256: { glb: '18b9bd6f15fb92443c60e58b7e87515a194ac2e177488768dcb3d60b1e7aa7de', list: '4380c995a6252e119edc6b3c9b305621d546060487bad0042cb8308d9a4c9639', detail: '0d14163224050444d9c36536b40b3351eb9f52e76d430a3afeb5efc51bc0ee46' } },
    legacyAsset: '/static/collect/bio-005.webp'
  }),
  'bio-006': mappedEntry('bio-006', {
    name: "种子袋",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.96582,"position":[1.80967,1.13833,5.56958],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B07', triangles: 5860, glbBytes: 568492, sha256: { glb: '491efb8cfcbe48a64b8abf1f295840314a36fa3c7c6dca0cbed993dfc92eac66', list: '5ccf509b835de81c3c9e17d6c9be8123fa83441a6e94933922ca4ec8a42f764c', detail: '07f298af11bd8756a06a37f0bde5a0efe16b150b1302c85ad30703513ecee7b0' } },
    legacyAsset: '/static/collect/bio-006.webp'
  }),
  'bio-007': mappedEntry('bio-007', {
    name: "贝壳",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.44955,"position":[1.65306,1.03982,5.0876],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B07', triangles: 4208, glbBytes: 407272, sha256: { glb: 'd1e7125fa5129f8891eb653f528838f0f1e3236047ed99bad8d7b00d00d8d061', list: '6ac7e501275779cea5a8f35d6b581b71b46907675246a0f85864527edcd268cf', detail: '46d2e4d5b56dbdef4300c99ea2bc8eb246217e445aaaeeea4c8f658ab8f72c96' } },
    legacyAsset: '/static/collect/bio-007.webp'
  }),
  'bio-008': mappedEntry('bio-008', {
    name: "蜂巢块",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.26715,"position":[1.59773,1.00502,4.91732],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B07', triangles: 2848, glbBytes: 276764, sha256: { glb: 'a1f1365ad519395c4e7dc42dfb0541c4a1aeaa59ca589fea84920c68a3834125', list: '9a6f554ece4777c07b336fb78dc6891a13952a0774b1235d070fc690aef4ba18', detail: 'ef78fda2c0f6b188e66baf1acc11dc4a5b055218d79c7de93331a8ab113010cd' } },
    legacyAsset: '/static/collect/bio-008.webp'
  }),
  'bio-009': mappedEntry('bio-009', {
    name: "蝴蝶翅",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.36356,"position":[1.62698,1.02342,5.00733],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B07', triangles: 4616, glbBytes: 447408, sha256: { glb: '304ce2ad03671ad6c87c6f1385ce65116d9d130d4991c0e0505b40f6fb5f9550', list: '2bb8a047ae0c730f6671286a885c75c97be5502dc3105e2fc633dac091b0ff57', detail: 'b1cf7bad73e0c532116e52c1157921a20dfef907b515a0c58619d66f929c8f1a' } },
    legacyAsset: '/static/collect/bio-009.webp'
  }),
  'bio-010': mappedEntry('bio-010', {
    name: "苔藓瓶",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":6.00385,"position":[1.8212,1.14559,5.60509],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B07', triangles: 8708, glbBytes: 844680, sha256: { glb: '659d9e960b598f519b925f01c5c8af355b7b58885384339ebb05c3b3c42531ef', list: 'c36ede3bcb561855a6001f8cb18a6ceacb8ce322968debe69843000827da6d34', detail: 'e2afa0281e2e3b45c380912300160fa7305937c6e35acdae7d2ab2d24bd3bbfc' } },
    legacyAsset: '/static/collect/bio-010.webp'
  }),
  'bio-011': mappedEntry('bio-011', {
    name: "珊瑚枝",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.84926,"position":[1.77431,1.11609,5.46077],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B08', triangles: 6596, glbBytes: 637320, sha256: { glb: 'd8a1256e4864d909aff329facde33699ae62349ce5e41820f92042ea70c3caa4', list: '918e45b2f70a2a456d5c5e78b59965a5e3d6941ecffc52ed4192a04e2967fab9', detail: 'bee1d28328fe254534b235d65870031bfcf37e75f73b1c854768e797e55008d6' } },
    legacyAsset: '/static/collect/bio-011.webp'
  }),
  'bio-012': mappedEntry('bio-012', {
    name: "蛙类标本",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0.00026,0],"distance":5.31857,"position":[1.61333,1.01509,4.96533],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0.00026,0],"modelRotation":[0,0,0]},
    source: { batch: 'B08', triangles: 6656, glbBytes: 645756, sha256: { glb: 'a281eae2ddbbcc7be05c831ad7888827963b5d5894c4f0b12803a26b0c19100c', list: '3a96d9ac60524a96facb65e7a7faf5a2d3b553793ae2296b0accc236a751164d', detail: '4c80e3c7d303d660c9c065eabb3e118a2e3802216cbf537fc7715c550d02902c' } },
    legacyAsset: '/static/collect/bio-012.webp'
  }),
  'bio-013': mappedEntry('bio-013', {
    name: "鱼鳞片",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.35095,"position":[1.62315,1.02101,4.99556],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B08', triangles: 3236, glbBytes: 313908, sha256: { glb: '520310a9c83480042c332ef0d5b73d4e309cf221fcfe552d83d1ffd81845534a', list: 'a5b395cb4e00852a14f58f93135eeb470a3c28992671b6dfb2daf1b287df5ade', detail: '9ccc559f062408cff76b0838e2ae7260dfd66b075b5461895907bc381b2b8af8' } },
    legacyAsset: '/static/collect/bio-013.webp'
  }),
  'bio-014': mappedEntry('bio-014', {
    name: "鸟巢模型",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[-0.01164,-0.00171,0],"distance":6.24291,"position":[1.88208,1.18949,5.82827],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[-0.01164,-0.00171,0],"modelRotation":[0,0,0]},
    source: { batch: 'B08', triangles: 5688, glbBytes: 551296, sha256: { glb: '2d0851c907e4d4f5e5d93c890d2cfe81ea6be550342926173e57d5ab8066dc0f', list: '1217e4d1d6e3a02e4939fef4ea096012f733d7ab0c1d099f5c4cd00d390693c6', detail: '7a962df300f247f77252a57abdb69cb578576ce988115abf225dedc0ed3f7b81' } },
    legacyAsset: '/static/collect/bio-014.webp'
  }),
  'bio-015': mappedEntry('bio-015', {
    name: "化石拓片",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.22921,"position":[1.58623,0.99778,4.8819],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B08', triangles: 1852, glbBytes: 180160, sha256: { glb: 'bdad50ddd23eee7e19a9fd646d4120200de6dbf5305f24aaf84c4f3c3a1b8c37', list: '91694147c33454a0707d427716176fd61d0225578a03e1b40fc5e1345218ba00', detail: 'c10db0e5fcbe3e771f27b1c16ac3355074de06bfb49159a1cced07e61be41a59' } },
    legacyAsset: '/static/collect/bio-015.webp'
  }),
  'bio-016': mappedEntry('bio-016', {
    name: "显微切片",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.12817,"position":[1.55558,0.9785,4.78758],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B08', triangles: 4812, glbBytes: 467916, sha256: { glb: '4fe832c6f0e67e32ded5ce0d4fe2dec68adcfc9cd37753d5391077527cbab39a', list: 'a44e5398722e5786afa714080a60e4bcf649127193a29cdddd44e25b961417d1', detail: '43e473dac1c9e66169933c94ef5d678c15a6801ad6228568099fea1e5987aaa1' } },
    legacyAsset: '/static/collect/bio-016.webp'
  }),
  'bio-017': mappedEntry('bio-017', {
    name: "生态瓶",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":6.31521,"position":[1.91565,1.205,5.89577],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B08', triangles: 7336, glbBytes: 716016, sha256: { glb: '1945c775e07b20c3f84e14113077006595251d25533612805a24c43ca4bf71aa', list: 'f17e1e9c77e2f9e6648229a741317fbdc80445312e1b04bfbf762dba4ea1e84a', detail: '5e5166bc987eea29e2e7b0b276ed4dec296084b46673089d3bd3184d517ffc6e' } },
    legacyAsset: '/static/collect/bio-017.webp'
  }),
  'bio-018': mappedEntry('bio-018', {
    name: "恐龙化石模型",
    rarity: 'epic',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,-0.00153],"distance":5.26403,"position":[1.59679,1.00442,4.91288],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,-0.00153],"modelRotation":[0,0,0]},
    source: { batch: 'B08', triangles: 8410, glbBytes: 811544, sha256: { glb: '4be0f799c0479f3a6c9f222d495d194137c2b3e22718528e2de680de8b9fbf36', list: 'ca209e45aab8fe46723fdae6ba99c6c6f2de8b2af5317dcbd97064768b25a35c', detail: 'f04b6cca7f98d58c018844391b71bf022875391edbad9c8c5ffad0e60cfb2d4f' } },
    legacyAsset: '/static/collect/bio-018.webp'
  }),
  'bio-019': mappedEntry('bio-019', {
    name: "人体骨骼模型",
    rarity: 'legendary',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.42548,"position":[1.64576,1.03523,5.06514],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B08', triangles: 7968, glbBytes: 769952, sha256: { glb: '43d4a8b3aa12f6cc9535414210a156229d6bdb633d4fc739f60c9c5a6321a915', list: '3f3c0dd8269b6813ef5019991f42e54f837583cab6bf804af580dd9c21d49a14', detail: '9cb29f36ed6fae829b414a0544c8bbc77ae1da8f33989bc9d8248f071e5f4336' } },
    legacyAsset: '/static/collect/bio-019.webp'
  }),
  'bio-020': mappedEntry('bio-020', {
    name: "细胞模型",
    rarity: 'mythic',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.30044,"position":[1.60783,1.01137,4.9484],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B08', triangles: 8124, glbBytes: 827312, sha256: { glb: '6f37e7e230799ef6ef0c9beafddfb653485e5f7d71e366557f8e4dad2ac00a1f', list: 'f6114e7fc765ec33264ef3c1563ae3782f118a728b906f3222f390494644a8b3', detail: '2317d6632451d0ad0f0042c85ae2cf0353b6598beae24eec9e8c646fec547d9b' } },
    legacyAsset: '/static/collect/bio-020.webp'
  }),
  'che-001': mappedEntry('che-001', {
    name: "元素方块",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":7.21823,"position":[2.18957,1.3773,6.73882],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B09', triangles: 306, glbBytes: 86392, sha256: { glb: '475e323089c5ad585b140c6c2f28c3bd88a576897d4c90f95aaaa02936e11096', list: '63205937edf527fcf6de081d916cae5ab0be6140b0250a74fa8d15712c61bd70', detail: '2cf3fe3bd4790ba00904f6209c9c9930be0699055e2116fcbe39301c64acf06e' } },
    legacyAsset: '/static/collect/che-001.webp'
  }),
  'che-002': mappedEntry('che-002', {
    name: "试管",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.42962,"position":[1.64702,1.03602,5.069],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B09', triangles: 3344, glbBytes: 326100, sha256: { glb: '30a5ed8765d809a559c9f8fb437ef7acce78dbca9fb6d3995728b350ffec5b7b', list: '22788389400691cf57149dd39090e7cb0881598893f8b2a09bfb678688651479', detail: '03cd61735faff67df5678e46927e47fc9e60f3ef669bc7853197e3a00525a11e' } },
    legacyAsset: '/static/collect/che-002.webp'
  }),
  'che-003': mappedEntry('che-003', {
    name: "烧瓶",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":6.3909,"position":[1.93861,1.21944,5.96644],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B09', triangles: 3644, glbBytes: 354028, sha256: { glb: '8fd80141007c5ea1cec1b42bacbe7d282838b7b7c6810e20a2763c5c435ee660', list: 'dd327e0d203e284d2467d39b5f8e5a29fb3759ffbf8596524ece70bc12760769', detail: '79d05d3d885f0395029256dbacf750e5c6e2eb7692c678270760fee3336a4ef9' } },
    legacyAsset: '/static/collect/che-003.webp'
  }),
  'che-004': mappedEntry('che-004', {
    name: "明矾晶体",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[-0.04771,-0.04499,0.03474],"distance":5.5137,"position":[1.62481,1.00707,5.18223],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[-0.04771,-0.04499,0.03474],"modelRotation":[0,0,0]},
    source: { batch: 'B09', triangles: 220, glbBytes: 24536, sha256: { glb: '2deaa56843d1f6be46103c95eb04bfb848576a6b78df48b64c52ece0f34e7163', list: 'fc0432d6763033857ccfea9db303f2ed89b29d98500a56ed6bd8c252f968448f', detail: '7a7e29868d306986542f386ad678a6885818caff272da6ae51629c61aa672498' } },
    legacyAsset: '/static/collect/che-004.webp'
  }),
  'che-005': mappedEntry('che-005', {
    name: "pH 试纸",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.05324,"position":[1.53285,0.9642,4.71762],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B09', triangles: 2402, glbBytes: 245560, sha256: { glb: '91808c6f9dfe9e3b8d0aa78ac17f6f40f379303cdb647ce06547517e9370df2e', list: 'cbe433a42507ef083502fa63df875dd0f705cd064b84bdc7c5639ac60b90572f', detail: '17e3dce3965107f78f2b0f7ad0d0ea338390f03501807e6ae7283ed816008aea' } },
    legacyAsset: '/static/collect/che-005.webp'
  }),
  'che-006': mappedEntry('che-006', {
    name: "酒精灯",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":6.05558,"position":[1.8369,1.15546,5.65338],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B09', triangles: 3504, glbBytes: 343928, sha256: { glb: '6fed2e751fb1a72fb5c15f7d6613db341a8bf50634961738c648cd4a41aeba67', list: '973e9b8872f145f97c969efd3720c9268eebd91161879e3055c093bcc1f91cc4', detail: 'd34155b6eee357597ef5b157d6a871c2d338c9f75691b974cc75d2095f486d6a' } },
    legacyAsset: '/static/collect/che-006.webp'
  }),
  'che-007': mappedEntry('che-007', {
    name: "火柴",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.29466,"position":[1.60608,1.01027,4.943],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B09', triangles: 2044, glbBytes: 201136, sha256: { glb: '30919e9bffb64aaf6b843b42e3b2a1dea70301ca4427d2960fa531a8551e4ace', list: 'fa60413b21b70b7eebaff03a238064f0d3524223e474d0a90ef884ce83c523b0', detail: 'd79458200b2885bb43ce14e491852161a4bb3704605b5a9b9d4de746fece7a8b' } },
    legacyAsset: '/static/collect/che-007.webp'
  }),
  'che-008': mappedEntry('che-008', {
    name: "活性炭",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0.01982,0.01401,-0.00248],"distance":5.58601,"position":[1.71428,1.07987,5.21253],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0.01982,0.01401,-0.00248],"modelRotation":[0,0,0]},
    source: { batch: 'B09', triangles: 3060, glbBytes: 297108, sha256: { glb: 'a3fa06b4029e74f794930cfa2be74bfc130adb87a2acb48b8d50a3fb728a5927', list: 'd5e5162dcd52992495f0d4dc08e09fb42bbf1f1b8909139fcdf17e079f36aa58', detail: '36b2fa2ab8210da1106e92f34c0f383f9e7d25f2dd9800a58cc04687f389b399' } },
    legacyAsset: '/static/collect/che-008.webp'
  }),
  'che-009': mappedEntry('che-009', {
    name: "比色卡",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.30221,"position":[1.60837,1.01171,4.95005],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B09', triangles: 3166, glbBytes: 325960, sha256: { glb: '1701c6e38c1ffb49baaccedbd926f862899e8f4e7d7d7cbe8c77d819a029764a', list: '84c270ee83fa656a919e9498404fabf7c44936bd86a809760d9f6f8526e3f32c', detail: '5be528bb864e921ca18fd1ccd95048f81683ef852a5c831472674593ba3ba678' } },
    legacyAsset: '/static/collect/che-009.webp'
  }),
  'che-010': mappedEntry('che-010', {
    name: "矿石标本",
    rarity: 'common',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0.01813,0.01896,-0.03802],"distance":5.31549,"position":[1.63053,1.03321,4.92443],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0.01813,0.01896,-0.03802],"modelRotation":[0,0,0]},
    source: { batch: 'B09', triangles: 684, glbBytes: 70872, sha256: { glb: '160cdfe4132ac0b34ae3ac94a155d8c1727628fccd4f55a3f3a5966333c3f212', list: 'b6fa91b14339be34bf42b45fa4c0bbe3e5205a240b289eecb43a93f23ce02d9e', detail: '4360b9432e7570a2e116d029fcb9e8781a34289eefa2b5d42282985c4590793d' } },
    legacyAsset: '/static/collect/che-010.webp'
  }),
  'che-011': mappedEntry('che-011', {
    name: "分子模型",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.96082,"position":[1.80815,1.13738,5.56492],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B10', triangles: 2280, glbBytes: 225632, sha256: { glb: '9d320b14ddc782551abf6fa73d2540216c8c9cfb41de6c857bcb7ae9d2357c89', list: 'eb5f1efa891959f02a69dc91f98676625bb248e3247f8d4aaccb83547e48744d', detail: '5a6893454292701ffe378640225a8f4857ff7257b5c39f36028545fb7bf10c6e' } },
    legacyAsset: '/static/collect/che-011.webp'
  }),
  'che-012': mappedEntry('che-012', {
    name: "电解装置",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":6.0861,"position":[1.84615,1.16128,5.68188],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B10', triangles: 3322, glbBytes: 332412, sha256: { glb: '8db37890275fb33941ef6ebb310ebf5c119c822d57ed9690cde877cbe47e0958', list: 'a048638bbe92fbf478133c5c7e3070cb6c90effb6d27c8127178f81a7c1fb605', detail: '24a07f8240b592475917621a310d1f8c26b3489daff3de15765b4dfc9bc7b738' } },
    legacyAsset: '/static/collect/che-012.webp'
  }),
  'che-013': mappedEntry('che-013', {
    name: "蒸馏装置",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.56362,"position":[1.68766,1.06159,5.1941],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B10', triangles: 3400, glbBytes: 332392, sha256: { glb: 'b8733cf70473457ac30234d061b899b54124d484a7b4f55fcdc83def6d0cc9a0', list: '491de8e65cd4a978868e3a1914a4957a82770bafe127e481f3785e47a8f727d5', detail: '273e6a7a976edd1da0a64da55dc3a1368884c0c7182827c6dfb7d8ca0d688028' } },
    legacyAsset: '/static/collect/che-013.webp'
  }),
  'che-014': mappedEntry('che-014', {
    name: "天平砝码",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.54382,"position":[1.68166,1.05781,5.17562],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B10', triangles: 2828, glbBytes: 276444, sha256: { glb: '612241b1ce355e0e848b72226ce8d1c010e6aaacba293b4c8feb9b08029841f8', list: '575ebcc713e50a43d8018c1b4f06f16ee2d6f56f70f3c1ee25e37c03af5e1037', detail: '3dcd6cddfb1f841a72917b412048302a4b53ad1bef3f97a992a16b28cb1b626a' } },
    legacyAsset: '/static/collect/che-014.webp'
  }),
  'che-015': mappedEntry('che-015', {
    name: "试剂瓶",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.84767,"position":[1.77383,1.11579,5.45929],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B10', triangles: 2984, glbBytes: 292316, sha256: { glb: 'cc6a3433aec37becb792085466e92ecb691c1a383c08080437ad2d9055050e29', list: '8599dea7c405d54845115a9523f2cc55615f744496439222365ace3ba5143e23', detail: 'd8973043c47b0ad11aa1ec1675fce853ff33bcf028973187f7de62c769af50de' } },
    legacyAsset: '/static/collect/che-015.webp'
  }),
  'che-016': mappedEntry('che-016', {
    name: "燃烧匙",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0.00194,0.00307,0],"distance":5.73397,"position":[1.74128,1.09717,5.35314],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0.00194,0.00307,0],"modelRotation":[0,0,0]},
    source: { batch: 'B10', triangles: 856, glbBytes: 87240, sha256: { glb: '619749e5b83a3991806ff284375b6ce2ee0322bcc993073a1f92bd2ed7f9d9f0', list: '9d8528d7b2d4f8e60b39ab25cb7b34092ab5a22edea2be280854e7c89acd45b3', detail: '36942ddf6347b60a02c5734af64ff6b43a4b9afdd7cd6a161ff524caf8ab4322' } },
    legacyAsset: '/static/collect/che-016.webp'
  }),
  'che-017': mappedEntry('che-017', {
    name: "过滤漏斗",
    rarity: 'rare',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":6.22672,"position":[1.88881,1.18811,5.81316],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B10', triangles: 2676, glbBytes: 262860, sha256: { glb: '3c008deabd47c269accf3a0e38053784457a8c0296da8b62e537c1d38d4641c7', list: 'e228b9a21100d5a14a032578b535b451a983ba8a35c0d89e757757698a7d6a83', detail: 'c3af95a7c8c24d5837bd8818fcc9404400e2fe004042b333a6bac0e630e0131e' } },
    legacyAsset: '/static/collect/che-017.webp'
  }),
  'che-018': mappedEntry('che-018', {
    name: "门捷列夫周期表",
    rarity: 'epic',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":5.51174,"position":[1.67193,1.05169,5.14567],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B10', triangles: 1282, glbBytes: 159228, sha256: { glb: '5a83a69842ab9918c8e9df68577483a748afad64b778e7376e22b61864a23d8b', list: '1115918d57d77a2a13aabcd100582ddfd3b907ae182d9f6870c350ac8302de00', detail: 'aa5f4715704b328b2393ffd28e365cf14400736c0b5b72898111f4058e8129ef' } },
    legacyAsset: '/static/collect/che-018.webp'
  }),
  'che-019': mappedEntry('che-019', {
    name: "侯氏制碱模型",
    rarity: 'legendary',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0,0],"distance":6.29708,"position":[1.91015,1.20154,5.87884],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0,0],"modelRotation":[0,0,0]},
    source: { batch: 'B10', triangles: 4658, glbBytes: 468452, sha256: { glb: 'bb5837b585780d36d22d1eb9eb68fe5b03cf5fb749972bc03666986fa6a52838', list: '950995df74b4dcd77db0f1ed3bbd76c3ab76d0df9ef1aa5a97f149f2aed89c87', detail: '8c0dc6aaba88b0f3998e899d69ce3b25ecd7956ad605667e6f096073248edb85' } },
    legacyAsset: '/static/collect/che-019.webp'
  }),
  'che-020': mappedEntry('che-020', {
    name: "炼金瓶",
    rarity: 'mythic',
    camera: {"fov":35,"yawDegrees":-18,"pitchDegrees":11,"rollDegrees":0,"target":[0,0.00269,0],"distance":6.09726,"position":[1.84954,1.16611,5.6923],"near":0.05,"far":100,"aspect":1,"coverage":0.78,"modelRoot":"preserve exported root; target and distance are in normalized model units","orbitTarget":[0,0.00269,0],"modelRotation":[0,0,0]},
    source: { batch: 'B10', triangles: 3948, glbBytes: 383072, sha256: { glb: '1162ab963901c576d865d2c9d8b54082fda53d358b8cf5fa39bbdf733fb5c28a', list: 'b3f954df3691f4494dc38c0b8ca9db2e17afc31474935444d87513626d87e5fb', detail: 'd2daf490ee4756233b1985e636cad256d41574404c5bdeae8b37fcd926c24a2c' } },
    legacyAsset: '/static/collect/che-020.webp'
  }),
  challenge_star_300: Object.freeze({
    model: 'achievement',
    glb: 'models/achievement.glb',
    list: existingList('achievement'),
    detail: detailSet('achievement'),
    kind: 'achievement',
    fit: 'achievement-detail-only',
    legacyAsset: null,
    ownership: 'achievement-only; never write companionCollection.owned'
  })
})

export const COLLECTION_OBJECT_MAP = OBJECT_3D_MAP

export const LOCKED_OBJECT = Object.freeze({
  model: 'locked',
  // 未获得只走静态通用星印：不提供 GLB，避免任何实时 3D 请求。
  glb: null,
  list: existingList('locked'),
  detail: detailSet('locked'),
  kind: 'locked',
  fit: 'generic-seal',
  name: '未发现',
  liveEligible: false,
  bindsToRealItem: false
})

let configuredRoot = DEFAULT_OBJECT_ROOT

export function configureObjectRoot(root) {
  const next = String(root || '').trim().replace(/\/+$/, '')
  if (next) configuredRoot = next
  return configuredRoot
}

export function getObjectRoot(root) {
  return String(root || configuredRoot || DEFAULT_OBJECT_ROOT).replace(/\/+$/, '')
}

function joinRoot(base, value) {
  if (!value) return null
  const raw = String(value)
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('/')) return raw
  return `${base}/${raw.replace(/^\/+/, '')}`
}

export function objectAssetUrl(model, context, format, root) {
  const base = getObjectRoot(root)
  const folder = context === 'list' ? 'list' : 'rendered'
  return `${base}/assets/${folder}/${model}.${format}`
}

export function objectModelUrl(model, root) {
  return `${getObjectRoot(root)}/models/${model}.glb`
}

function unique(values) {
  return [...new Set(values.filter(Boolean))]
}

function imageSetOf(mapping, context) {
  if (!mapping) return null
  const raw = context === 'list' ? mapping.list : mapping.detail
  if (!raw) return null
  if (typeof raw === 'string') return { webp: raw }
  if (typeof raw === 'object') return raw
  return null
}

function resolveImageSet(mapping, context, base) {
  const set = imageSetOf(mapping, context)
  if (!set) {
    return { webp: null, png: null, width: null, height: null }
  }
  return {
    webp: joinRoot(base, set.webp),
    png: joinRoot(base, set.png),
    width: Number(set.width) > 0 ? Number(set.width) : null,
    height: Number(set.height) > 0 ? Number(set.height) : null
  }
}

function resolveGlbUrl(mapping, glbBase) {
  if (!mapping || !mapping.glb) return null
  return joinRoot(glbBase, mapping.glb)
}

/**
 * 纯映射解析：显式字段 + 逐级回退 WebP -> PNG -> 原 2D -> PLACEHOLDER_ASSET。
 * 列表/详情缺省尺寸：现有 4 件为 286/512；新映射未写 width 时列表默认 256、详情 512。
 */
export function resolveMappedImageSources(options = {}) {
  const {
    mapping,
    context = 'list',
    root = '',
    legacyAsset = '',
    legacyFailed = false
  } = options
  const safeContext = context === 'detail' ? 'detail' : 'list'
  const base = getObjectRoot(root)
  const image = resolveImageSet(mapping, safeContext, base)
  const legacy = legacyFailed ? null : (legacyAsset || (mapping && mapping.legacyAsset) || null)
  const sources = unique([image.webp, image.png, legacy, PLACEHOLDER_ASSET])
  const fallbackSize = safeContext === 'list' ? DEFAULT_LIST_IMAGE_SIZE : DEFAULT_DETAIL_IMAGE_SIZE
  const width = image.width || fallbackSize
  const height = image.height || width
  return {
    sources,
    src: sources[0] || PLACEHOLDER_ASSET,
    legacySrc: legacy,
    imageWidth: width,
    imageHeight: height
  }
}

/**
 * Returns a pure description of the visual to render.
 *
 * @param {object} options
 * @param {{id?: string, asset?: string}|null} options.item Original collection item.
 * @param {boolean} [options.owned] Read from companionCollection.owned by the caller.
 * @param {'list'|'detail'} [options.context] Selects list (286/256) or detail (512) images.
 * @param {string} [options.root] Versioned image root, local or CDN.
 * @param {string} [options.modelRoot] Optional separate GLB CDN root; defaults to root.
 * @param {boolean} [options.lockedSeal] Use the generic seal for every unowned item.
 * @param {boolean} [options.allowAchievementLive] Only the independent achievement entry may enable this.
 * @param {boolean} [options.legacyFailed] Skip a known-broken original 2D asset.
 */
export function resolveCollectionObject(options = {}) {
  const {
    item,
    owned = false,
    context = 'list',
    root = '',
    modelRoot = '',
    lockedSeal = true,
    allowAchievementLive = false,
    legacyFailed = false,
    objectMap = OBJECT_3D_MAP
  } = options
  const safeContext = context === 'detail' ? 'detail' : 'list'
  const base = getObjectRoot(root)
  const glbBase = modelRoot ? getObjectRoot(modelRoot) : base

  if (!item) {
    return {
      kind: 'placeholder',
      model: null,
      sources: [PLACEHOLDER_ASSET],
      src: PLACEHOLDER_ASSET,
      glbUrl: null,
      liveEligible: false,
      fit: null,
      camera: null,
      imageWidth: DEFAULT_LIST_IMAGE_SIZE,
      imageHeight: DEFAULT_LIST_IMAGE_SIZE
    }
  }

  if (!owned && lockedSeal) {
    const locked = resolveMappedImageSources({ mapping: LOCKED_OBJECT, context: safeContext, root: base })
    return {
      kind: 'locked',
      model: 'locked',
      sources: locked.sources,
      src: locked.src,
      glbUrl: null,
      liveEligible: false,
      bindsToRealItem: false,
      fit: LOCKED_OBJECT.fit,
      camera: null,
      imageWidth: locked.imageWidth,
      imageHeight: locked.imageHeight,
      // Keep the original item for rarity/fragments/exchange; never expose its asset/name.
      displayName: '未发现'
    }
  }

  const mapping = owned ? objectMap[item.id] : null
  const hasMappingResource = Boolean(mapping && mapping.model !== 'locked' && (mapping.glb || mapping.list || mapping.detail))
  if (hasMappingResource) {
    const legacy = mapping.legacyAsset || item.asset || ''
    const resolved = resolveMappedImageSources({
      mapping,
      context: safeContext,
      root: base,
      legacyAsset: legacy,
      legacyFailed
    })
    const glbUrl = resolveGlbUrl(mapping, glbBase)
    const objectKind = mapping.kind || 'collectible'
    return {
      kind: 'mapped',
      model: mapping.model || null,
      objectKind,
      fit: mapping.fit || 'preferred',
      sources: resolved.sources,
      src: resolved.src,
      legacySrc: resolved.legacySrc,
      glbUrl,
      camera: mapping.camera || null,
      source: mapping.source || null,
      imageWidth: resolved.imageWidth,
      imageHeight: resolved.imageHeight,
      // 新批次映射最小只需 { glb, list, detail, fit }；成就入口额外限制。
      liveEligible: safeContext === 'detail' && Boolean(glbUrl) &&
        (objectKind !== 'achievement' || allowAchievementLive),
      displayName: item.name
    }
  }

  const legacy = item.asset || (mapping && mapping.legacyAsset) || PLACEHOLDER_ASSET
  const sources = unique([
    legacyFailed ? PLACEHOLDER_ASSET : legacy,
    PLACEHOLDER_ASSET
  ])
  return {
    kind: owned ? 'legacy-2d' : 'placeholder',
    model: null,
    sources,
    src: sources[0],
    legacySrc: legacy,
    glbUrl: null,
    liveEligible: false,
    fit: null,
    camera: null,
    source: null,
    imageWidth: null,
    imageHeight: null,
    displayName: owned ? item.name : '未发现'
  }
}

/** Advance through WebP -> PNG -> original 2D -> placeholder without loops. */
export function nextImageSource(visual, currentSrc) {
  if (!visual || !Array.isArray(visual.sources)) return null
  const index = visual.sources.indexOf(currentSrc)
  if (index < 0) return visual.sources[0] || null
  return visual.sources[index + 1] || null
}

export function stripRetryQuery(src) {
  const raw = String(src || '')
  if (!raw.includes('_retry=')) return raw
  const [base, ...rest] = raw.split('?')
  if (!rest.length) return raw
  const params = rest.join('?').split('&').filter((part) => part && !part.startsWith('_retry='))
  return params.length ? `${base}?${params.join('&')}` : base
}

export function withRetryQuery(src, attempt) {
  const raw = String(src || '')
  const n = Math.max(0, Math.floor(Number(attempt) || 0))
  if (!n || !raw || raw.startsWith('data:')) return raw
  return `${raw}${raw.includes('?') ? '&' : '?'}_retry=${n}`
}

/**
 * 图片加载失败的下一步：先按映射逐级回退，占位路径也失败（离线/504）或来源耗尽时
 * 落到内联本地占位图（data URI，不发网络请求），source 永不为空。
 * 返回的 exhausted 表示已使用本地兜底，详情可据此显示重试入口。
 */
export function nextImageStep(visual, currentSrc = '') {
  if (currentSrc === LOCAL_PLACEHOLDER_SRC) {
    return { src: null, exhausted: true, usedLocalPlaceholder: true }
  }
  const normalized = stripRetryQuery(currentSrc)
  const sources = visual && Array.isArray(visual.sources) ? visual.sources : []
  const index = sources.indexOf(normalized)
  let next = index >= 0 ? sources[index + 1] : (sources[0] !== normalized ? sources[0] : sources[1])
  if (next) {
    return { src: next, exhausted: false, usedLocalPlaceholder: next === LOCAL_PLACEHOLDER_SRC }
  }
  next = LOCAL_PLACEHOLDER_SRC
  return { src: next, exhausted: true, usedLocalPlaceholder: true }
}
