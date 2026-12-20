import test from 'node:test'
import assert from 'node:assert/strict'
import { ACHIEVEMENT_ITEM_BINDINGS } from '../src/utils/achievementUnlocks.js'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import {
  ITEM_MAP, SLOT_ORDER, SLOT_NAMES, lookItem, resolveLook, visibleLayers
} from '../src/v3/catalog.js'
import {
  COLLECTIBLE_WEARABLES_B4_B8_ITEMS, COLLECTIBLE_WEARABLES_B4_B8_IDS,
  COLLECTIBLE_WEARABLES_B4_B8_MAP, COLLECTIBLE_WEARABLES_B4_B8_PACKAGES,
  COLLECTIBLE_WEARABLES_B4_B8_CONTENT_HOLD_IDS,
  COLLECTIBLE_WEARABLES_B4_ITEMS, COLLECTIBLE_WEARABLES_B5_ITEMS,
  COLLECTIBLE_WEARABLES_B6_ITEMS, COLLECTIBLE_WEARABLES_B7_ITEMS,
  COLLECTIBLE_WEARABLES_B8_ITEMS
} from '../src/v3/collectible-wearables-b4-b8.js'
import { COLLECTIBLE_WEARABLES_B2_ITEMS } from '../src/v3/collectible-wearables-b2.js'
import { APPAREL_HEAD_B1_ITEMS } from '../src/v3/apparel-head-b1.js'
import { APPAREL_BODY_B1_ITEMS } from '../src/v3/apparel-body-b1.js'
import { HEADWEAR_BATCH1_ITEMS } from '../src/v3/headwear-batch1.js'
import { ACCESSORY_ITEMS } from '../src/v3/accessory-catalog.js'
import { BOTTOMS_SHOES_ITEMS } from '../src/v3/bottoms-shoes-catalog.js'
import {
  FULL_COVERAGE_HEADWEAR, HAIRCLIP_SUPPRESS_HEADWEAR, headwearBlocksHairClip,
  maskHidesHairClip, wearableConflictSlots, resolveWearableConflicts
} from '../src/v3/wearable-conflicts.js'
import {
  SLOT_ITEMS, WARDROBE_SLOTS, SLOT_NAMES as SHOP_SLOT_NAMES, itemsOfSlot, itemById, layerOwnedBy
} from '../src/utils/partnerItems.js'
import { shelfItemsOfSlot } from '../src/utils/partnerShelf.js'
import {
  DEFAULT_COMPANION, normalizeCompanionLayers, normalizeCompanionOutfits, mergeLayerPayload
} from '../src/utils/layerMerge.js'
import { adaptLayers, layersToLook } from '../src/v3/look-adapter.js'
import { applyFaceConflicts, buyLayer, buyLayers, wearLayer, composeTryOnLayers } from '../src/utils/companion.js'
import { AVATAR_RENDER_VERSION, lookSignature, lookSnapshotKey } from '../src/v3/look-snapshot.js'
import { createAvatarCacheKey, outfitHash } from '../src/v3/avatar-cache-key.js'
import { WearableRig, parseAccessoryGlb } from '../src/v3/wearables.js'
import {
  createItemMapping, mappingSummary, WEARABLES_B4_B8_MODEL_IDS, EXACT_MODEL_IDS
} from '../src/v3/item-mapping.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// Node 下解析带贴图 GLB：GLTFLoader 依赖浏览器全局 self/URL
globalThis.self = globalThis
if (!globalThis.URL.createObjectURL) globalThis.URL.createObjectURL = () => ''
if (!globalThis.URL.revokeObjectURL) globalThis.URL.revokeObjectURL = () => ''

// 各包 items.json 验收快照：id / 名称 / 槽位 / 价格 / 批次 / 来源藏品 / 取景 / renderOrderHint / hideSprout / GLB SHA256 / 字节
const EXPECTED = {
  'cw4-tool-compass-history': { name: '旧学堂指南针对表握具', slot: 'tool', price: 190, batch: 4, source: 'his-009', visibility: 'full', ro: 30, hideSprout: false, sha: '9a3c1e0a4b8c6cf97c58b69944b3b17403394eff64e7125e0255ca0a8dabe2f8', bytes: 726916 },
  'cw4-clip-founding-medal': { name: '红星庆典纪念章发夹', slot: 'hairClip', price: 200, batch: 4, source: 'his-017', visibility: 'head', ro: 34, hideSprout: false, sha: '8d83da32f9c381e71f618436b8a4c78a909fee745d401f38ef7d539ad103aa52', bytes: 426892 },
  'cw4-back-spicepouch': { name: '香料色浮雕小背袋', slot: 'back', price: 220, batch: 4, source: 'geo-006', visibility: 'full', ro: -20, hideSprout: false, sha: '5837b2e1cbb5b6e0a512eb4b3dcff819bcd9b99060661cd769d5c0fd37319272', bytes: 316764 },
  'cw4-back-icecore': { name: '极地冰层研究筒背包', slot: 'back', price: 240, batch: 4, source: 'geo-018', visibility: 'full', ro: -20, hideSprout: false, sha: '1358c8191318dfc649c8fad2b074cc7e00d2f8088f8f12e20dfe44346f56c8b1', bytes: 409612 },
  'cw4-clip-volunteer-heart': { name: '红心白星纪念发夹', slot: 'hairClip', price: 170, batch: 4, source: 'mor-003', visibility: 'head', ro: 34, hideSprout: false, sha: '825dfa328992308df205db1a011c90b735ac4aefc18b7e58b7f9d7a24a3b2a02', bytes: 434188 },
  'cw4-clip-flag': { name: '五星红旗圆角封装发夹', slot: 'hairClip', price: 0, batch: 4, source: 'mor-007', visibility: 'head', ro: 34, hideSprout: false, sha: 'a9c82ae9e84125b2cee4a23e105714c0d6466721b20cc18d5d4d6328f66ee0ff', bytes: 171248 },
  'cw4-clip-unity': { name: '红星彩珠团结纪念发夹', slot: 'hairClip', price: 190, batch: 4, source: 'mor-013', visibility: 'head', ro: 34, hideSprout: false, sha: '2e93d4f69c15a4b8db53e46bde11f4c33454917af53b13906a1b5493eec4bc4f', bytes: 440932 },
  'cw4-clip-civilized-web': { name: '网络文明盾牌书签发夹', slot: 'hairClip', price: 170, batch: 4, source: 'mor-015', visibility: 'head', ro: 34, hideSprout: false, sha: 'efa3c5a81bc84ba66b39ec1baaf61dcf7134b3d17a86989a1878f8db624b81a2', bytes: 326780 },
  'cw4-clip-dove': { name: '和平鸽橄榄枝纪念发夹', slot: 'hairClip', price: 200, batch: 4, source: 'mor-019', visibility: 'head', ro: 34, hideSprout: false, sha: '9115405a3667219612712c2ddf86310012f5cd60ad8b42526bb4de5284dacf97', bytes: 373944 },
  'cw4-clip-medal-rays': { name: '金星放射纪念章发夹', slot: 'hairClip', price: 210, batch: 4, source: 'mor-020', visibility: 'head', ro: 34, hideSprout: false, sha: 'bf5488cc88e9088adc98328b2f172749777eb440029859f0e768ec7334109113', bytes: 257932 },
  'cw4-clip-honeycomb': { name: '圆润蜂巢块发夹', slot: 'hairClip', price: 170, batch: 4, source: 'bio-008', visibility: 'head', ro: 34, hideSprout: false, sha: '579de2c3f12728d4e5d57aa8a3cd2eb86ee2c42dbcf7f4967b6a1c95a557342a', bytes: 400824 },
  'cw4-clip-ph-strip': { name: '圆边色阶纸条发夹', slot: 'hairClip', price: 160, batch: 4, source: 'che-005', visibility: 'head', ro: 34, hideSprout: false, sha: 'ca47663027cfa585b14bf517f00d4dde29d399639ef816c46bbe593832ba4189', bytes: 460792 },
  'cw5-back-paintedpot': { name: '彩陶纹单罐小背包', slot: 'back', price: 230, batch: 5, source: 'his-002', visibility: 'full', ro: -20, hideSprout: false, sha: 'e7dd39f3844191b91e3ad71bdf016fa8f695cd3e26246161ac1f005b36a55220', bytes: 383580 },
  'cw5-clip-silkroll': { name: '米白双红带丝绸卷发夹', slot: 'hairClip', price: 180, batch: 5, source: 'his-007', visibility: 'head', ro: 34, hideSprout: false, sha: '9c2a1dccf6f5710541c8ba2b4861194528d06b2b0d3ac9ad2e3b5c3b40837f45', bytes: 365012 },
  'cw5-clip-porcelain': { name: '青花随形圆角瓷片发夹', slot: 'hairClip', price: 200, batch: 5, source: 'his-008', visibility: 'head', ro: 34, hideSprout: false, sha: '4e99f0f787dd164f8b19b142052cefc37e3c203fef7446035db0e144663a8f58', bytes: 174656 },
  'cw5-tool-telephone': { name: '复古圆角电话静态握具', slot: 'tool', price: 220, batch: 5, source: 'his-010', visibility: 'full', ro: 30, hideSprout: false, sha: '32d8529e182de78479b3fc42f5a922caef4d4f57e6ad3e03bbde93560b564d50', bytes: 631528 },
  'cw5-clip-typeblock': { name: '原字活字薄座发夹', slot: 'hairClip', price: 190, batch: 5, source: 'his-013', visibility: 'head', ro: 34, hideSprout: false, sha: 'c58bed09fc37676b2b7b3db21f086886b0bef6fc0c809f55b02d730a92eb1cc5', bytes: 258564 },
  'cw5-back-scroll': { name: '短纸面敦煌木轴卷背包', slot: 'back', price: 230, batch: 5, source: 'his-019', visibility: 'full', ro: -20, hideSprout: false, sha: '29d44024627d62675143a7792e233071aad2760853a0b342856081f7824c7a9b', bytes: 366420 },
  'cw5-clip-dates': { name: '四果双叶椰枣发夹', slot: 'hairClip', price: 170, batch: 5, source: 'geo-001', visibility: 'head', ro: 34, hideSprout: false, sha: '7cb0763ccc030bd230265bb4592a62d9236a163ad33036f00839845ce362920f', bytes: 527748 },
  'cw5-ear-coffee': { name: '双豆中线咖啡豆耳饰', slot: 'ear', price: 160, batch: 5, source: 'geo-002', visibility: 'head', ro: 36, hideSprout: false, sha: 'e58a4abae593560dce31089474aa6b3ff1d4d3d24ba077ffcc593f3a199adea9', bytes: 206960 },
  'cw5-back-teatin': { name: '绿叶标茶叶罐小背包', slot: 'back', price: 220, batch: 5, source: 'geo-005', visibility: 'full', ro: -20, hideSprout: false, sha: '004ca3d25f44992d2de444ecfc40966fae7aafe7357dcc9b82a79b38f159a048', bytes: 449776 },
  'cw5-clip-woodenshoe': { name: '单只金黄木鞋发夹', slot: 'hairClip', price: 190, batch: 5, source: 'geo-007', visibility: 'head', ro: 34, hideSprout: false, sha: '4eb68d258cb24baf5e8f722e8ce552a08b94a0333392d4e07a601db88faf65d8', bytes: 455812 },
  'cw5-hat-koala': { name: '趴伏考拉低帽座头饰', slot: 'headwear', price: 240, batch: 5, source: 'geo-008', visibility: 'head', ro: 42, hideSprout: true, sha: 'f212bb4af39ace3e830321d60c4bc9229a2ba2fa1b81234329ac142dcf4a1b90', bytes: 179424 },
  'cw5-hat-penguin': { name: '侧身趴伏红围巾企鹅帽', slot: 'headwear', price: 240, batch: 5, source: 'geo-009', visibility: 'head', ro: 42, hideSprout: true, sha: 'db3ac4057b5efabd338cbc483f6d5e9ba327b3395d29d91cd83ca2a2e13890b1', bytes: 275992 },
  'cw6-clip-coral': { name: '主枝珊瑚圆头发夹', slot: 'hairClip', price: 180, batch: 6, source: 'geo-014', visibility: 'head', ro: 34, hideSprout: false, sha: '8a6a5c9ea04819403c9b8bbc75f2bd2d4f302e8cae1524a08059a71bd0d4872a', bytes: 88220 },
  'cw6-clip-leaf': { name: '绿叶叶脉圆角封边发夹', slot: 'hairClip', price: 170, batch: 6, source: 'geo-015', visibility: 'head', ro: 34, hideSprout: false, sha: '03cd44ac15a1af530ad97773785e9702fd4b43df696e62cf686887036d67d8d7', bytes: 331232 },
  'cw6-clip-family-house': { name: '家风信字房屋木牌发夹', slot: 'hairClip', price: 190, batch: 6, source: 'mor-004', visibility: 'head', ro: 34, hideSprout: false, sha: '5c44daf7706075641fc52d8748f1a0b4ce2c50bdb036c7755baf94e5eb611360', bytes: 254700 },
  'cw6-tool-honesty-seal': { name: '诚信信字印章握具', slot: 'tool', price: 200, batch: 6, source: 'mor-005', visibility: 'full', ro: 30, hideSprout: false, sha: '66d10af5967e34b3c627274ad40944330f99da92d1fa9c12d4464130cb15f01d', bytes: 169632 },
  'cw6-back-time-capsule': { name: '心形窗时间胶囊背包', slot: 'back', price: 230, batch: 6, source: 'mor-011', visibility: 'full', ro: -20, hideSprout: false, sha: '34cb8c41e4476646374cc49e886919c35afb48212c8be7d23ae4d96b9f0a59c8', bytes: 696848 },
  'cw6-tool-protection-handbook': { name: '深蓝守护手册握具', slot: 'tool', price: 200, batch: 6, source: 'mor-014', visibility: 'full', ro: 30, hideSprout: false, sha: 'f947c3e20e3425f51611e26a8d3e57a01bac7239bed4232ed7d49474d98f5fb5', bytes: 330292 },
  'cw6-tool-labor-hammer': { name: '圆钝劳动锤握具', slot: 'tool', price: 180, batch: 6, source: 'mor-016', visibility: 'full', ro: 30, hideSprout: false, sha: '659173713d80a704cf6bcbe19f32372f55e30f62e3315f40ca570df552182bda', bytes: 245688 },
  'cw6-tool-red-storybook': { name: '红星山形故事书握具', slot: 'tool', price: 190, batch: 6, source: 'mor-017', visibility: 'full', ro: 30, hideSprout: false, sha: 'd4bbb68db8666b8e785fecdc92caa8c921acec2cfaf179909a682726c4d183d0', bytes: 256664 },
  'cw6-clip-mushroom': { name: '双颗圆润蘑菇发夹', slot: 'hairClip', price: 170, batch: 6, source: 'bio-005', visibility: 'head', ro: 34, hideSprout: false, sha: 'f67643c23f4406e6d8552d57b5ba8f5cde1d32229177d0308628a476709ee545', bytes: 100924 },
  'cw6-back-moss-bottle': { name: '封闭苔藓小瓶背包', slot: 'back', price: 220, batch: 6, source: 'bio-010', visibility: 'full', ro: -20, hideSprout: false, sha: '3ff03c605d5d0033f9b5640dec88263ecf9639c730008d9512698f2205e392f4', bytes: 427424 },
  'cw6-ear-blue-glass-pair': { name: '蓝芯封闭玻璃管耳饰', slot: 'ear', price: 180, batch: 6, source: 'che-002', visibility: 'head', ro: 36, hideSprout: false, sha: 'e5db8367f5b17014f939112ecf891ee63eb3e15af0e70b499400f99a323ae851', bytes: 88364 },
  'cw6-clip-ore': { name: '灰黑母岩紫蓝晶点发夹', slot: 'hairClip', price: 180, batch: 6, source: 'che-010', visibility: 'head', ro: 34, hideSprout: false, sha: 'dd2abdbd8d9a3594761492d544b0a293e9e01f0feef2837a91e86b5b25b8aa7a', bytes: 65400 },
  'cw7-back-bamboo-roll': { name: '编绳半卷竹简背饰', slot: 'back', price: 220, batch: 7, source: 'his-005', visibility: 'full', ro: -20, hideSprout: false, sha: '9f82c916dc9f91824741528ab0a18cf4ce7944e7c270902981ce60bbf69e4a9c', bytes: 513628 },
  'cw7-clip-may-fourth': { name: '五四印刷页透明封片发夹', slot: 'hairClip', price: 0, batch: 7, source: 'his-016', visibility: 'head', ro: 34, hideSprout: false, sha: '5137361a2b22dd2f178966ef03e9f85ff89df4f8736760912c972a302373428c', bytes: 341888 },
  'cw7-clip-class-scroll': { name: '班级公约短卷标题发夹', slot: 'hairClip', price: 180, batch: 7, source: 'mor-012', visibility: 'head', ro: 34, hideSprout: false, sha: 'ff35a198e8928f36cee8c040c54e0ace253904f28b37483c54b79b0e924fd752', bytes: 185428 },
  'cw7-back-civil-code-scroll': { name: '民法典短卷背饰', slot: 'back', price: 210, batch: 7, source: 'mor-018', visibility: 'full', ro: -20, hideSprout: false, sha: 'a1ce2b15c90f82371015fac2712d9a9924dcd0eae3a83d2aa25ff243d8cb79a9', bytes: 566896 },
  'cw7-back-folded-carpet': { name: '红底菱纹折叠厚毯背饰', slot: 'back', price: 230, batch: 7, source: 'geo-012', visibility: 'full', ro: -20, hideSprout: false, sha: 'c0b98dfef6e24e992c6984a2d039e5ac974aeae48dc8d36dd5453cce353e5aaa', bytes: 530776 },
  'cw7-hat-camel': { name: '趴卧双峰骆驼帽', slot: 'headwear', price: 250, batch: 7, source: 'geo-010', visibility: 'head', ro: 42, hideSprout: true, sha: 'abfb2a32827dcb8a166c5b48bad0dab21da02aadee2932b1a396998953ad45f5', bytes: 348764 },
  'cw7-clip-insect': { name: '墨绿浅翅昆虫圆边发夹', slot: 'hairClip', price: 180, batch: 7, source: 'bio-002', visibility: 'head', ro: 34, hideSprout: false, sha: '201d18513609da0a31bdb3b9c06c1e1c2a3123a8de1d0631e0ffc1955aa41f53', bytes: 357160 },
  'cw7-hat-frog': { name: '圆润趴蛙帽座头饰', slot: 'headwear', price: 220, batch: 7, source: 'bio-012', visibility: 'head', ro: 42, hideSprout: true, sha: 'aaa31205c6bc5eeacc39e38c7d13159de0aded8ae5f7f222f8fa0d6ff534e06b', bytes: 342696 },
  'cw7-clip-bronze-ding': { name: '圆腹青铜鼎发夹', slot: 'hairClip', price: 210, batch: 7, source: 'his-011', visibility: 'head', ro: 34, hideSprout: false, sha: '925221280f5c6d97e432f5c882227d7c188ec76fb50e6246e30c9d8b6bb82e0a', bytes: 175844 },
  'cw7-clip-balance': { name: '蓝金天平固定发夹', slot: 'hairClip', price: 190, batch: 7, source: 'mor-002', visibility: 'head', ro: 34, hideSprout: false, sha: 'f6438b0ea34bc15c8bf144a8f996ce48a75f0c754cc2967d31025d3d68d243ea', bytes: 212748 },
  'cw8-tool-weight': { name: '双圆顶砝码掌侧握具', slot: 'tool', price: 170, batch: 8, source: 'che-014', visibility: 'full', ro: 30, hideSprout: false, sha: 'c6396156903dd561167a6f1f243fb9929fec6e6d7836a2e5aec2a0eb784ad91c', bytes: 81948 },
  'cw8-hat-general-plume': { name: '棕金兜鍪红缨头饰', slot: 'headwear', price: 210, batch: 8, source: 'his-012', visibility: 'head', ro: 42, hideSprout: true, sha: '71cc55b2bc113f0a50568e30cbb89045eb514e44ee8f1c05a64861081aeacda3', bytes: 141972 },
  'cw8-clip-armor': { name: '圆边陶棕甲片发夹', slot: 'hairClip', price: 170, batch: 8, source: 'his-006', visibility: 'head', ro: 34, hideSprout: false, sha: 'd63607d46e425cdf1e941e21c2321dcb744be103f879d461116c092c27f3d3eb', bytes: 274208 },
  'cw8-tool-bronze-jue': { name: '圆腹流影青铜握具', slot: 'tool', price: 190, batch: 8, source: 'his-018', visibility: 'full', ro: 30, hideSprout: false, sha: '269d62592498de1e464f7b0433d9624ac34611d1a52dd43631e3b0ad7cedcb9e', bytes: 156304 },
  'cw8-clip-ammonite': { name: '螺旋菊石印记圆角发夹', slot: 'hairClip', price: 170, batch: 8, source: 'bio-015', visibility: 'head', ro: 34, hideSprout: false, sha: 'd08446a30a95cdf24030c701a4e1c41774fdddf77af28c995b9c102e9c620868', bytes: 150576 },
  'cw8-clip-cell-slide': { name: '绿色细胞阵列透明封片发夹', slot: 'hairClip', price: 180, batch: 8, source: 'bio-016', visibility: 'head', ro: 34, hideSprout: false, sha: 'd579e1dd11b73b78c798a6eb3361d3bafcee579353fdb956ab3e03f95171312c', bytes: 421252 },
  'cw8-back-closed-bottle': { name: '空瓶植物浮雕小背包', slot: 'back', price: 230, batch: 8, source: 'bio-017', visibility: 'full', ro: -20, hideSprout: false, sha: '5de5a96f46a33707956dea192605b3a86a5e17b83e723f3760cdf13f9199230c', bytes: 489860 },
  'cw8-clip-plant-cell': { name: '圆角植物细胞浮雕发夹', slot: 'hairClip', price: 180, batch: 8, source: 'bio-020', visibility: 'head', ro: 34, hideSprout: false, sha: '81039d7afae1120b77d0dab385cab4e62c1eeae816a1267c864de6eb9cd8adc2', bytes: 102504 },
  'cw8-clip-rubber-drop': { name: '米白橡胶液滴浮雕发夹', slot: 'hairClip', price: 160, batch: 8, source: 'geo-003', visibility: 'head', ro: 34, hideSprout: false, sha: 'eb400713ea07549f5effd501bebba962d52dd02375c2a8c85703d48c1ef325b7', bytes: 134784 },
  'cw8-clip-charcoal': { name: '圆孔灰黑炭块金属包边发夹', slot: 'hairClip', price: 160, batch: 8, source: 'che-008', visibility: 'head', ro: 34, hideSprout: false, sha: 'fc13ad7f9453227c9accaa7a78b0aeed6c61fe2818144e0a765d87ca3bc2caad', bytes: 109156 },
  'cw8-ear-yak-tassel': { name: '深棕牦牛毛短束耳坠', slot: 'ear', price: 180, batch: 8, source: 'geo-016', visibility: 'head', ro: 36, hideSprout: false, sha: '473161f46499ce4d89e6ce673109637c6e4ba83241a2e7374034a3f309055a18', bytes: 215924 },
  'cw8-clip-color-chart': { name: '圆环比色卡圆角发夹', slot: 'hairClip', price: 180, batch: 8, source: 'che-009', visibility: 'head', ro: 34, hideSprout: false, sha: 'f03ac22b58e5384911c6241f8d61e895f69339964ac0b8eac6b326979d91a47c', bytes: 172792 },
}

const ALL_IDS = Object.keys(EXPECTED)
const HOLD_ID = 'cw4-clip-flag'

test('B4–B8 58 件进入 catalog / 商店 / 3D 目录，名称/槽位/价格/来源按各包 items.json；绑定星芽成就', () => {
  assert.equal(COLLECTIBLE_WEARABLES_B4_B8_ITEMS.length, 58)
  assert.equal(COLLECTIBLE_WEARABLES_B4_B8_IDS.length, 58)
  assert.equal(new Set(COLLECTIBLE_WEARABLES_B4_B8_IDS).size, 58)
  assert.equal(Object.keys(EXPECTED).length, 58)
  assert.equal(WEARABLES_B4_B8_MODEL_IDS.length, 58)
  assert.deepEqual(
    COLLECTIBLE_WEARABLES_B4_B8_PACKAGES.map((p) => [p.batch, p.bytes, p.sha256, p.items]),
    [
      [4, 12629314, 'f827084ebef5d0d5a483deabbba63a4329d3286b182c64b39fa60229a5d6b3eb', 12],
      [5, 13747257, 'b6a14409c82d5aca36f98ff21bb1d1e143469152b9d87e640dc644202a2b8bd3', 12],
      [6, 10764326, '918deed12c80fc63c3de4083d9712f1667641e8b61a134656132688410c5faf2', 12],
      [7, 10630040, 'b57180c8532871d2066dc146c03e42de36ed4a974edfdb2c6220805568e76234', 10],
      [8, 13572986, 'b876ba60f18a22380cc01cef264ed4c407d3e732d40a92fd635ef4715169878d', 12]
    ]
  )
  // b7 包实际 10 件：b4–b8 合计 58 件（不是 60）
  assert.deepEqual(
    [COLLECTIBLE_WEARABLES_B4_ITEMS, COLLECTIBLE_WEARABLES_B5_ITEMS, COLLECTIBLE_WEARABLES_B6_ITEMS, COLLECTIBLE_WEARABLES_B7_ITEMS, COLLECTIBLE_WEARABLES_B8_ITEMS].map((list) => list.length),
    [12, 12, 12, 10, 12]
  )
  const bySlot = (slot) => COLLECTIBLE_WEARABLES_B4_B8_ITEMS.filter((item) => item.slot === slot).length
  assert.equal(bySlot('headwear'), 5)
  assert.equal(bySlot('hairClip'), 31)
  assert.equal(bySlot('ear'), 3)
  assert.equal(bySlot('back'), 11)
  assert.equal(bySlot('tool'), 8)
  assert.equal(COLLECTIBLE_WEARABLES_B4_B8_ITEMS.filter((item) => item.visibility === 'head').length, 39)
  assert.equal(COLLECTIBLE_WEARABLES_B4_B8_ITEMS.filter((item) => item.visibility === 'full').length, 19)
  assert.equal(COLLECTIBLE_WEARABLES_B4_B8_ITEMS.filter((item) => item.avatars).length, 39)
  assert.deepEqual(
    [...COLLECTIBLE_WEARABLES_B4_B8_CONTENT_HOLD_IDS],
    COLLECTIBLE_WEARABLES_B4_B8_ITEMS.filter((item) => ACHIEVEMENT_ITEM_BINDINGS[item.id].contentHold).map((item) => item.id)
  )
  assert.equal(COLLECTIBLE_WEARABLES_B4_B8_CONTENT_HOLD_IDS.length, 13)
  assert.ok(COLLECTIBLE_WEARABLES_B4_B8_CONTENT_HOLD_IDS.includes(HOLD_ID))

  // 不与现有 B2 / 头饰 / 配饰 / 裤鞋 / apparel 36 件重复
  const existing = new Set([
    ...COLLECTIBLE_WEARABLES_B2_ITEMS, ...HEADWEAR_BATCH1_ITEMS, ...ACCESSORY_ITEMS,
    ...BOTTOMS_SHOES_ITEMS, ...APPAREL_HEAD_B1_ITEMS, ...APPAREL_BODY_B1_ITEMS
  ].map((item) => item.id))
  assert.equal(COLLECTIBLE_WEARABLES_B4_B8_ITEMS.filter((item) => existing.has(item.id)).length, 0)
  // 仅使用现有槽位
  for (const item of COLLECTIBLE_WEARABLES_B4_B8_ITEMS) {
    assert.ok(SLOT_ORDER.includes(item.slot), item.id)
    assert.equal(SLOT_NAMES[item.slot], SHOP_SLOT_NAMES[item.slot], item.id)
  }

  const collectibleSource = fs.readFileSync(path.join(ROOT, 'src/data/collectibles.js'), 'utf8')
  for (const [id, expected] of Object.entries(EXPECTED)) {
    const item = COLLECTIBLE_WEARABLES_B4_B8_MAP.get(id)
    assert.ok(item, id)
    assert.equal(item.name, expected.name, id)
    assert.equal(item.slot, expected.slot, id)
    assert.equal(item.price, expected.price, id)
    assert.equal(item.batch, expected.batch, id)
    assert.equal(item.theme, `cw${expected.batch}`, id)
    assert.equal(item.visibility, expected.visibility, id)
    assert.equal(item.renderOrder, expected.ro, id)
    assert.equal(item.hideSprout, expected.hideSprout, id)
    assert.equal(item.sourceCollectibleId, expected.source, id)
    assert.equal(item.glbSha256, expected.sha, id)
    assert.equal(item.glbBytes, expected.bytes, id)
    assert.ok(item.model.endsWith(`xingya-wearables-b${expected.batch}/models/${id}.glb`), id)
    assert.equal(item.placement, undefined, `${id} GLB 根变换已烘焙，不得重复叠加`)
    // 绑定星芽成就：不可金币购买；内容审核组未批准前不发放
    const binding = ACHIEVEMENT_ITEM_BINDINGS[id]
    assert.ok(binding, `${id} 应有星芽成就绑定`)
    assert.equal(item.achievement, binding.achievementId, id)
    assert.equal(item.achievementPending, false, id)
    assert.equal(item.kind, 'achievement', id)
    assert.equal(Boolean(item.contentHold), binding.contentHold, id)
    assert.ok(item.condition.includes(binding.achievementName), id)
    assert.ok(collectibleSource.includes(`id: '${expected.source}'`), `${id} 来源藏品 ${expected.source}`)

    const formal = itemById(id)
    assert.ok(formal, `${id} 应在正式目录`)
    assert.equal(formal.name, expected.name, id)
    assert.equal(formal.slot, expected.slot, id)
    assert.equal(formal.price, expected.price, id)
    assert.equal(formal.achievement, binding.achievementId, id)
    assert.equal(formal.achievementPending, undefined, id)
    assert.equal(formal.kind, 'achievement', id)
    assert.equal(formal.theme, `cw${expected.batch}`, id)
    assert.equal(formal.thumbImage, `/static/xingya-thumbs/${id}.webp`, id)
    assert.equal(formal.sourceCollectibleId, expected.source, id)
    assert.equal(formal.minSize, expected.visibility === 'head' ? 56 : 327, id)
    assert.equal(formal.minAvatarSize, expected.visibility === 'head' ? 36 : undefined, id)
    assert.ok(SLOT_ITEMS[expected.slot].some((row) => row[0] === id), `${id} 应在槽位列表`)
    assert.ok(ITEM_MAP.has(id), `${id} 应在 3D 目录`)
    assert.equal(ITEM_MAP.get(id), item, id)
    assert.equal(layerOwnedBy(id, [], []), false, `${id} 未拥有时锁定`)

    const before = { coins: 10000, companionOutfits: { layers: {}, owned: [] } }
    const bought = buyLayer(before, expected.slot, id)
    assert.equal(bought.result.ok, false, id)
    assert.equal(bought.result.reason, 'locked', id)
    assert.equal(bought.data.coins, 10000, id)
    const batch = buyLayers(before, [{ slot: expected.slot, id }])
    assert.equal(batch.result.ok, false, id)
    assert.equal(batch.result.reason, 'locked', id)
    assert.equal(batch.data.coins, 10000, id)
    assert.equal(wearLayer(before, expected.slot, id, false).result.ok, false, id)
    assert.equal(wearLayer(before, expected.slot, id, true).result.ok, false, id)

    const onShelf = shelfItemsOfSlot(expected.slot).some((entry) => entry.id === id)
    if (id === HOLD_ID) {
      assert.equal(item.contentHold, true, id)
      assert.equal(item.shelfHidden, true, id)
      assert.equal(item.achievement, 'ach-content-civic-law-review', id)
      assert.equal(formal.contentHold, true, id)
      assert.equal(formal.shelfHidden, true, id)
      assert.equal(formal.achievement, 'ach-content-civic-law-review', id)
      assert.equal(onShelf, false, `${id} 内容审核前不得出现在可售列表`)
      assert.equal(shelfItemsOfSlot(expected.slot, { onlyNewLayers: false }).some((entry) => entry.id === id), false, id)
      // 即使伪造已拥有/授权，未逐件批准前也不可穿戴
      const ownedHold = { coins: 100, companionOutfits: { owned: [id], layers: {} } }
      assert.equal(wearLayer(ownedHold, expected.slot, id, true).result.ok, false, id)
      assert.equal(layerOwnedBy(id, [id], ['ach-content-civic-law-review']), false, id)
    } else {
      assert.equal(Boolean(item.contentHold), binding.contentHold, id)
      assert.equal(item.shelfHidden, undefined, id)
      assert.equal(onShelf, true, `${id} 应上架`)
      if (item.contentHold) {
        assert.equal(formal.contentHold, true, id)
        const ownedHold = { coins: 100, companionOutfits: { owned: [id], layers: {} } }
        assert.equal(wearLayer(ownedHold, expected.slot, id, true).result.ok, false, id)
        assert.equal(layerOwnedBy(id, [id], [binding.achievementId]), false, id)
      }
    }
  }
  assert.equal(shelfItemsOfSlot('hairClip').length, 46)
  assert.equal(shelfItemsOfSlot('hairClip').filter((item) => /^cw[4-8]-clip-/.test(item.id)).length, 30)
  assert.equal(SLOT_ITEMS.hairClip.filter((row) => row[0] === HOLD_ID).length, 1)
})

test('mor-007 五星红旗发夹（cw4-clip-flag）内容审核前不上架：不可购买、不在可售/货架列表、不伪造成就', () => {
  const item = COLLECTIBLE_WEARABLES_B4_B8_MAP.get(HOLD_ID)
  assert.ok(item)
  assert.equal(item.sourceCollectibleId, 'mor-007')
  assert.equal(item.name, '五星红旗圆角封装发夹')
  assert.equal(item.slot, 'hairClip')
  assert.equal(item.price, 0)
  assert.equal(item.achievement, 'ach-content-civic-law-review')
  assert.equal(item.achievementPending, false)
  assert.equal(item.kind, 'achievement')
  assert.equal(item.contentHold, true)
  assert.equal(item.shelfHidden, true)
  // 可售列表/货架（伙伴页与个人页共用 shelfItemsOfSlot）完全不显示；底层目录与资产保留等待审核放行
  for (const onlyNewLayers of [true, false]) {
    assert.equal(shelfItemsOfSlot('hairClip', { onlyNewLayers }).some((row) => row.id === HOLD_ID), false)
  }
  assert.ok(WARDROBE_SLOTS.every((slot) => shelfItemsOfSlot(slot).every((row) => row.id !== HOLD_ID)))
  assert.ok(itemsOfSlot('hairClip').some((row) => row.id === HOLD_ID))
  const formal = itemById(HOLD_ID)
  assert.ok(formal)
  assert.equal(formal.price, 0)
  assert.equal(formal.contentHold, true)
  const res = buyLayer({ coins: 99999, companionOutfits: { owned: [], layers: {} } }, 'hairClip', HOLD_ID)
  assert.equal(res.result.ok, false)
  assert.equal(res.result.reason, 'locked')
  assert.equal(res.data.coins, 99999)
  // 同批其他 cw4 发夹仍上架（成就待定锁定）
  for (const id of COLLECTIBLE_WEARABLES_B4_ITEMS.filter((entry) => entry.slot === 'hairClip' && entry.id !== HOLD_ID).map((entry) => entry.id)) {
    assert.ok(shelfItemsOfSlot('hairClip').some((row) => row.id === id), id)
  }
})

test('同槽互斥 / 面具隐藏发夹 / 潜水盔清件 / 兜鍪隐藏发夹 / 普通头饰与眼镜耳饰共存', () => {
  assert.deepEqual([...FULL_COVERAGE_HEADWEAR], ['helm-diver', 'hat-hood', 'helm-knight'])
  assert.deepEqual([...HAIRCLIP_SUPPRESS_HEADWEAR], ['cw8-hat-general-plume'])
  assert.ok(SLOT_ORDER.includes('hairClip'))
  assert.equal(DEFAULT_COMPANION.companionOutfits.layers.hairClip, '')
  const newClips = COLLECTIBLE_WEARABLES_B4_B8_ITEMS.filter((item) => item.slot === 'hairClip')
  const newHats = COLLECTIBLE_WEARABLES_B4_B8_ITEMS.filter((item) => item.slot === 'headwear')
  const newEars = COLLECTIBLE_WEARABLES_B4_B8_ITEMS.filter((item) => item.slot === 'ear')
  assert.equal(newClips.length, 31)
  assert.equal(newHats.length, 5)
  assert.equal(newEars.length, 3)

  // 发夹独立层：不占 hair 槽，发型/发色共存
  for (const clip of newClips) {
    assert.equal(itemById(clip.id).slot, 'hairClip', clip.id)
    assert.equal(SLOT_ITEMS.hair.some((row) => row[0] === clip.id), false, clip.id)
    const withHair = adaptLayers({ hair: 'hair-wave', hairColor: 'hc-ink', hairClip: clip.id }, 60, 'history')
    assert.equal(withHair.look.hairClip, clip.id, clip.id)
    assert.equal(withHair.look.hairColor, 'hc-ink', clip.id)
    assert.equal(withHair.resolutions.find((row) => row.slot === 'hairClip').status, 'exact', clip.id)
  }
  assert.equal(itemsOfSlot('hair').length, 9)
  // 发夹同槽互斥：试穿/穿戴新件替换旧件（跨批次）
  const swapClip = composeTryOnLayers({ hairClip: 'cw4-clip-dove' }, [{ slot: 'hairClip', id: 'cw8-clip-color-chart' }])
  assert.equal(swapClip.layers.hairClip, 'cw8-clip-color-chart')
  assert.equal(swapClip.layers.hair, undefined)
  // 面具隐藏所有新发夹渲染层，但保留已拥有/佩戴 ID
  const masks = ['cw2-mask-butterfly', 'b6-mask-fox', 'b6-mask-lucky-star', 'mask-eye', 'mask-full']
  for (const clip of newClips) {
    assert.equal(maskHidesHairClip('b6-mask-fox', clip.id), true, clip.id)
    for (const mask of masks) {
      assert.equal(layersToLook({ mask, hairClip: clip.id }).hairClip, undefined, `${mask} × ${clip.id}`)
      assert.equal(layersToLook({ mask, hairClip: clip.id }).mask, mask, `${mask} × ${clip.id}`)
    }
    const adapted = adaptLayers({ mask: 'b6-mask-fox', hairClip: clip.id }, 60, 'history')
    assert.equal(adapted.look.hairClip, undefined, clip.id)
    assert.equal(adapted.resolutions.find((row) => row.slot === 'hairClip').status, 'suppressed-by-mask', clip.id)
    assert.equal(adaptLayers({ mask: 'cw2-mask-butterfly', hairClip: clip.id }, 60, 'history').look.hairClip, undefined, `${clip.id} × 蝶翼面具`)
    // 读档归一化不删除发夹层（只隐藏渲染）
    const kept = normalizeCompanionOutfits({ owned: ['b6-mask-fox', clip.id], layers: { mask: 'b6-mask-fox', hairClip: clip.id } }).layers
    assert.equal(kept.mask, 'b6-mask-fox', clip.id)
    assert.equal(kept.hairClip, clip.id, clip.id)
  }
  // B2 白名单保留：cw2 发夹 × 蝶翼侧颊面具共存
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', hairClip: 'cw2-clip-molecule' }).hairClip, 'cw2-clip-molecule')

  // 全包头盔/帽兜 + 兜鍪：隐藏新发夹
  for (const clip of newClips) {
    for (const helmet of [...FULL_COVERAGE_HEADWEAR, ...HAIRCLIP_SUPPRESS_HEADWEAR]) {
      assert.equal(headwearBlocksHairClip(helmet, clip.id), true, `${helmet} × ${clip.id}`)
      assert.equal(layersToLook({ headwear: helmet, hairClip: clip.id }).hairClip, undefined, `${helmet} × ${clip.id}`)
    }
  }
  // 潜水盔清眼镜/耳饰/发夹/面具：读档归一与穿戴互斥口径一致
  for (const ear of newEars) {
    const diver = layersToLook({ headwear: 'helm-diver', hairClip: 'cw4-clip-dove', ear: ear.id, glasses: 'b6-glass-bolt', mask: 'b6-mask-fox' })
    assert.equal(diver.headwear, 'helm-diver')
    assert.equal(diver.hairClip, undefined)
    assert.equal(diver.ear, undefined)
    assert.equal(diver.glasses, undefined)
    assert.equal(diver.mask, undefined)
    const diverAdapt = adaptLayers({ headwear: 'helm-diver', hairClip: 'cw4-clip-dove', ear: ear.id, glasses: 'b6-glass-bolt' }, 60, 'history')
    assert.equal(diverAdapt.look.ear, undefined)
    assert.equal(diverAdapt.resolutions.find((row) => row.slot === 'ear').status, 'suppressed-by-headwear')
    assert.equal(diverAdapt.resolutions.find((row) => row.slot === 'hairClip').status, 'suppressed-by-headwear')
  }
  const diverLayers = { headwear: '', glasses: 'b6-glass-bolt', mask: 'b6-mask-fox', ear: 'cw8-ear-yak-tassel', hairClip: 'cw5-clip-silkroll' }
  const removed = applyFaceConflicts({ layers: diverLayers }, 'headwear', 'helm-diver')
  assert.deepEqual(removed.map((row) => row.slot).sort(), ['ear', 'glasses', 'hairClip', 'mask'])
  assert.equal(diverLayers.hairClip, '')

  // 普通新头饰（考拉/企鹅/骆驼/趴蛙）与发夹/眼镜/耳饰共存；兜鍪只隐藏发夹、保留眼镜与耳饰
  for (const hat of ['cw5-hat-koala', 'cw5-hat-penguin', 'cw7-hat-camel', 'cw7-hat-frog']) {
    assert.equal(headwearBlocksHairClip(hat, 'cw4-clip-dove'), false, hat)
    const look = layersToLook({ headwear: hat, hairClip: 'cw4-clip-dove', glasses: 'b6-glass-bolt', ear: 'cw8-ear-yak-tassel' })
    assert.equal(look.headwear, hat, hat)
    assert.equal(look.hairClip, 'cw4-clip-dove', hat)
    assert.equal(look.glasses, 'b6-glass-bolt', hat)
    assert.equal(look.ear, 'cw8-ear-yak-tassel', hat)
  }
  const plume = layersToLook({ headwear: 'cw8-hat-general-plume', hairClip: 'cw4-clip-dove', glasses: 'b6-glass-bolt', ear: 'cw8-ear-yak-tassel' })
  assert.equal(plume.headwear, 'cw8-hat-general-plume')
  assert.equal(plume.hairClip, undefined)
  assert.equal(plume.glasses, 'b6-glass-bolt')
  assert.equal(plume.ear, 'cw8-ear-yak-tassel')
  const plumeAdapt = adaptLayers({ headwear: 'cw8-hat-general-plume', hairClip: 'cw4-clip-dove' }, 60, 'history')
  assert.equal(plumeAdapt.resolutions.find((row) => row.slot === 'hairClip').status, 'suppressed-by-headwear')
  const plumeConflict = { layers: { hairClip: 'cw4-clip-dove' } }
  assert.deepEqual(applyFaceConflicts(plumeConflict, 'headwear', 'cw8-hat-general-plume').map((row) => row.slot), ['hairClip'])

  // 耳饰/背饰/手持同槽替换；背饰与手持可共存，并与裤鞋独立
  const ears = composeTryOnLayers({ ear: 'cw5-ear-coffee' }, [{ slot: 'ear', id: 'cw8-ear-yak-tassel' }])
  assert.equal(ears.layers.ear, 'cw8-ear-yak-tassel')
  const full = layersToLook({
    back: 'cw7-back-folded-carpet', tool: 'cw6-tool-labor-hammer',
    bottom: 'b7-bottom-wide-denim', shoes: 'b7-shoe-trail'
  })
  assert.equal(full.back, 'cw7-back-folded-carpet')
  assert.equal(full.tool, 'cw6-tool-labor-hammer')
  assert.equal(full.bottom, 'b7-bottom-wide-denim')
  assert.equal(full.shoes, 'b7-shoe-trail')
  const swapBack = composeTryOnLayers({ back: 'cw4-back-spicepouch', tool: 'cw5-tool-telephone' }, [{ slot: 'back', id: 'cw8-back-closed-bottle' }])
  assert.equal(swapBack.layers.back, 'cw8-back-closed-bottle')
  assert.equal(swapBack.layers.tool, 'cw5-tool-telephone')
  assert.equal(visibleLayers({ back: 'cw4-back-icecore', tool: 'cw4-tool-compass-history' }, 'head').includes('back'), false)
  assert.ok(visibleLayers({ back: 'cw4-back-icecore', tool: 'cw4-tool-compass-history' }, 'full').includes('back'))
  assert.ok(visibleLayers({ back: 'cw4-back-icecore', tool: 'cw4-tool-compass-history' }, 'full').includes('tool'))

  // 未知发夹 / 老 2D 耳饰不进 3D look；B2 旧互斥不回归
  assert.equal(adaptLayers({ hairClip: 'cw4-clip-unknown' }, 60, 'history').resolutions.find((row) => row.slot === 'hairClip').status, 'not-3d')
  assert.equal(adaptLayers({ ear: 'ear-hoop' }, 60, 'history').resolutions.find((row) => row.slot === 'ear').status, 'not-3d')
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', ear: 'cw2-ear-crystal' }).ear, undefined)
  assert.deepEqual(resolveWearableConflicts({ mask: 'cw2-mask-butterfly', ear: 'cw2-ear-crystal' }).ear, '')
})

test('适配器 / WearableRig / 快照缓存键：58 件精确进入 look，renderVersion 提升且隐藏附件不污染缓存键', async () => {
  for (const item of COLLECTIBLE_WEARABLES_B4_B8_ITEMS) {
    const adapted = adaptLayers({ [item.slot]: item.id }, 60, 'history')
    assert.equal(adapted.look[item.slot], item.id, item.id)
    assert.equal(adapted.resolutions.find((row) => row.slot === item.slot).status, 'exact', item.id)
  }
  // 头部件 head 可见；背饰/手持仅 full 可见
  const headLook = { headwear: 'cw5-hat-koala', hairClip: 'cw4-clip-dove', ear: 'cw8-ear-yak-tassel' }
  for (const slot of ['headwear', 'hairClip', 'ear']) assert.ok(visibleLayers(headLook, 'head').includes(slot))
  const fullLook = { back: 'cw7-back-folded-carpet', tool: 'cw6-tool-labor-hammer' }
  assert.equal(visibleLayers(fullLook, 'head').includes('back'), false)
  assert.equal(visibleLayers(fullLook, 'head').includes('tool'), false)
  assert.ok(visibleLayers(fullLook, 'full').includes('back'))
  assert.ok(visibleLayers(fullLook, 'full').includes('tool'))

  // 缓存键 / 签名：每件新衣都会改变签名；renderVersion 已提升
  assert.equal(AVATAR_RENDER_VERSION, 'r8-collectible-wearables-b3')
  const baseLook = layersToLook({}, 60, 'history')
  const baseSig = lookSignature(baseLook)
  const baseKey = lookSnapshotKey(baseLook, 'quiz', 64)
  for (const item of COLLECTIBLE_WEARABLES_B4_B8_ITEMS) {
    const look = layersToLook({ [item.slot]: item.id }, 60, 'history')
    assert.notEqual(lookSignature(look), baseSig, item.id)
    assert.notEqual(lookSnapshotKey(look, 'quiz', 64), baseKey, item.id)
  }
  assert.ok(lookSignature(layersToLook({ hairClip: 'cw4-clip-dove' }, 60, 'history')).startsWith(`${AVATAR_RENDER_VERSION}|`))
  assert.ok(lookSnapshotKey(baseLook, 'quiz', 64).includes(AVATAR_RENDER_VERSION))
  assert.ok(lookSnapshotKey(baseLook, 'quiz', 64).includes(outfitHash({})))
  // 旧 r6 缓存键必然失效
  const oldKey = createAvatarCacheKey({ view: 'quiz', outfit: {}, mood: 'happy', size: 192, dpr: 1, renderVersion: 'r6-apparel-head-body-b1' })
  assert.notEqual(oldKey, lookSnapshotKey(layersToLook({ mood: 'happy' }, 60, 'history'), 'quiz', 192))
  // 面具/兜鍪隐藏发夹时，缓存键只反映最终可见搭配
  const maskOnly = layersToLook({ mask: 'b6-mask-fox' }, 60, 'history')
  const maskClip = layersToLook({ mask: 'b6-mask-fox', hairClip: 'cw4-clip-dove' }, 60, 'history')
  assert.equal(lookSignature(maskClip), lookSignature(maskOnly))
  const plumeOnly = layersToLook({ headwear: 'cw8-hat-general-plume' }, 60, 'history')
  const plumeClip = layersToLook({ headwear: 'cw8-hat-general-plume', hairClip: 'cw4-clip-dove' }, 60, 'history')
  assert.equal(lookSignature(plumeClip), lookSignature(plumeOnly))

  // WearableRig：新槽位建对象、同槽替换、遮挡移除、视口过滤
  const scenes = new Map()
  const loader = async (item) => {
    const scene = new THREE.Group()
    scene.name = `scene-${item.id}`
    scene.add(new THREE.Group())
    scene.children[0].name = item.id
    scenes.set(item.id, scene)
    return scene
  }
  const rig = new WearableRig({ loadAccessory: loader })
  rig.setView('head')
  rig.applyLook(resolveLook({
    headwear: 'cw5-hat-koala', hairClip: 'cw4-clip-dove', ear: 'cw8-ear-yak-tassel',
    back: 'cw7-back-folded-carpet', tool: 'cw6-tool-labor-hammer'
  }))
  await rig.whenReady()
  for (const id of ['cw5-hat-koala', 'cw4-clip-dove', 'cw8-ear-yak-tassel', 'cw7-back-folded-carpet', 'cw6-tool-labor-hammer']) {
    assert.ok(rig.root.getObjectByName(`wear-${id}`), id)
  }
  assert.equal(rig.root.children.find((child) => child.userData.slot === 'back').visible, false)
  assert.equal(rig.root.children.find((child) => child.userData.slot === 'tool').visible, false)
  rig.setView('full')
  assert.equal(rig.root.children.find((child) => child.userData.slot === 'back').visible, true)
  assert.equal(rig.root.children.find((child) => child.userData.slot === 'tool').visible, true)
  rig.applyLook({ headwear: 'cw7-hat-frog', hairClip: 'cw7-clip-balance', ear: 'cw5-ear-coffee', tool: 'cw8-tool-weight' })
  await rig.whenReady()
  assert.equal(rig.root.getObjectByName('wear-cw5-hat-koala'), undefined)
  assert.equal(rig.root.getObjectByName('wear-cw4-clip-dove'), undefined)
  assert.equal(rig.root.getObjectByName('wear-cw8-ear-yak-tassel'), undefined)
  assert.equal(rig.root.getObjectByName('wear-cw6-tool-labor-hammer'), undefined)
  assert.ok(rig.root.getObjectByName('wear-cw7-hat-frog'))
  assert.ok(rig.root.getObjectByName('wear-cw7-clip-balance'))
  assert.ok(rig.root.getObjectByName('wear-cw5-ear-coffee'))
  assert.ok(rig.root.getObjectByName('wear-cw8-tool-weight'))
  rig.applyLook({ headwear: 'cw8-hat-general-plume', hairClip: 'cw7-clip-balance' })
  await rig.whenReady()
  assert.equal(rig.root.getObjectByName('wear-cw7-clip-balance'), undefined)
  assert.ok(rig.root.getObjectByName('wear-cw8-hat-general-plume'))
  rig.dispose()
})

test('云合并 / 旧存档兼容：新槽位读档保留、串槽清空、缺省补空、三方合并保留新件', () => {
  // 每件都能在自己的槽位读档；串槽/未知清空；发型槽独立
  for (const item of COLLECTIBLE_WEARABLES_B4_B8_ITEMS) {
    const normalized = normalizeCompanionLayers({ [item.slot]: item.id })
    assert.equal(normalized[item.slot], item.id, item.id)
    const otherSlot = item.slot === 'back' ? 'tool' : 'back'
    assert.equal(normalizeCompanionLayers({ [otherSlot]: item.id })[otherSlot], '', `${item.id} 串槽应清空`)
  }
  assert.equal(normalizeCompanionLayers({ hairClip: 'unknown-clip' }).hairClip, '')
  assert.equal(normalizeCompanionLayers({ hair: 'hair-wave', hairClip: 'cw4-clip-dove' }).hair, 'hair-wave')
  // 老存档缺省补齐新槽位
  const legacy = normalizeCompanionOutfits({ owned: ['hat-paper-boat'], layers: { headwear: 'hat-paper-boat' } })
  for (const slot of ['hairClip', 'ear', 'back', 'tool', 'headwear']) assert.equal(typeof legacy.layers[slot], 'string', slot)
  assert.equal(legacy.layers.hairClip, '')
  assert.equal(legacy.layers.ear, '')
  assert.equal(legacy.layers.back, '')
  assert.equal(legacy.layers.tool, '')
  // 已拥有 + 已穿：保留；未拥有：清空
  const owned = ['cw4-clip-dove', 'cw5-ear-coffee', 'cw7-hat-camel', 'cw6-back-moss-bottle', 'cw8-tool-bronze-jue']
  const kept = normalizeCompanionOutfits({
    owned,
    layers: { hairClip: 'cw4-clip-dove', ear: 'cw5-ear-coffee', headwear: 'cw7-hat-camel', back: 'cw6-back-moss-bottle', tool: 'cw8-tool-bronze-jue' }
  }).layers
  assert.equal(kept.hairClip, 'cw4-clip-dove')
  assert.equal(kept.ear, 'cw5-ear-coffee')
  assert.equal(kept.headwear, 'cw7-hat-camel')
  assert.equal(kept.back, 'cw6-back-moss-bottle')
  assert.equal(kept.tool, 'cw8-tool-bronze-jue')
  const dropped = normalizeCompanionOutfits({
    owned: [],
    layers: { hairClip: 'cw4-clip-dove', ear: 'cw5-ear-coffee', headwear: 'cw7-hat-camel', back: 'cw6-back-moss-bottle', tool: 'cw8-tool-bronze-jue' }
  }).layers
  assert.equal(dropped.hairClip, '')
  assert.equal(dropped.ear, '')
  assert.equal(dropped.headwear, '')
  assert.equal(dropped.back, '')
  assert.equal(dropped.tool, '')
  // 云同步三方合并：各端新增不同新槽位，合并后全部保留
  const base = normalizeCompanionOutfits({ owned: [], layers: {} })
  const local = normalizeCompanionOutfits({
    owned: ['cw4-clip-dove', 'cw7-back-folded-carpet', 'cw6-back-moss-bottle', 'cw8-tool-bronze-jue'],
    layers: { hairClip: 'cw4-clip-dove', back: 'cw6-back-moss-bottle' }
  })
  const remote = normalizeCompanionOutfits({
    owned: ['cw5-ear-coffee', 'cw6-tool-labor-hammer', 'cw7-hat-camel'],
    layers: { ear: 'cw5-ear-coffee', tool: 'cw6-tool-labor-hammer', headwear: 'cw7-hat-camel' }
  })
  const merged = mergeLayerPayload('user', { companionOutfits: base }, { companionOutfits: local }, { companionOutfits: remote })
  assert.equal(merged.companionOutfits.layers.hairClip, 'cw4-clip-dove')
  assert.equal(merged.companionOutfits.layers.back, 'cw6-back-moss-bottle')
  assert.equal(merged.companionOutfits.layers.ear, 'cw5-ear-coffee')
  assert.equal(merged.companionOutfits.layers.tool, 'cw6-tool-labor-hammer')
  assert.equal(merged.companionOutfits.layers.headwear, 'cw7-hat-camel')
  for (const id of [...owned, 'cw5-ear-coffee', 'cw6-tool-labor-hammer', 'cw7-hat-camel']) {
    assert.ok(merged.companionOutfits.owned.includes(id), id)
  }
  // 内容审核锁定件（cw4-clip-flag）读档仍可识别槽位，但不可购买/不可穿戴
  assert.equal(normalizeCompanionLayers({ hairClip: 'cw4-clip-flag' }).hairClip, 'cw4-clip-flag')
})

test('58 件资产入库校验：GLB SHA256/字节/包围盒/渲染顺序/透明件；176 商品图；39 件头像 1× 与 2×', async () => {
  for (const [id, expected] of Object.entries(EXPECTED)) {
    const item = COLLECTIBLE_WEARABLES_B4_B8_MAP.get(id)
    const glbPath = path.join(ROOT, 'src', item.model)
    assert.ok(fs.existsSync(glbPath), `${id} 缺少 GLB`)
    const buf = fs.readFileSync(glbPath)
    assert.equal(buf.length, expected.bytes, `${id} GLB 字节`)
    assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), expected.sha, `${id} GLB SHA256 应与包内一致`)
    // 商品图 176×176 WebP
    const thumbPath = path.join(ROOT, 'src/static/xingya-thumbs', `${id}.webp`)
    assert.ok(fs.existsSync(thumbPath), `${id} 缺少商品图`)
    const thumb = fs.readFileSync(thumbPath)
    assert.equal(thumb.subarray(0, 4).toString('ascii'), 'RIFF')
    assert.equal(thumb.subarray(8, 12).toString('ascii'), 'WEBP')
    assert.equal(thumb.subarray(12, 16).toString('ascii'), 'VP8X')
    assert.equal(1 + thumb.readUIntLE(24, 3), 176, `${id} 商品图宽`)
    assert.equal(1 + thumb.readUIntLE(27, 3), 176, `${id} 商品图高`)
    // 解析 GLB：根变换已烘焙（不叠加 placement），网格 renderOrder 与包围盒符合包内 validation.bounds
    const scene = await parseAccessoryGlb(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), item)
    assert.equal(item.placement, undefined, `${id} 不应重复叠加 placement`)
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(scene)
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(box.min.getComponent(i) - item.bounds.min[i]) < 5e-3, `${id} min[${i}]`)
      assert.ok(Math.abs(box.max.getComponent(i) - item.bounds.max[i]) < 5e-3, `${id} max[${i}]`)
    }
    let meshes = 0
    scene.traverse((object) => {
      if (!object.isMesh) return
      meshes += 1
      assert.equal(object.renderOrder, item.renderOrder, `${id} renderOrder`)
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((mat) => {
        if (mat && mat.transparent) assert.equal(mat.depthWrite, false, `${id} 透明件不写深度`)
      })
    })
    assert.ok(meshes > 0, `${id} 无网格`)
    // 头部 39 件带 36/48/64 和 2× 头像；背饰/手持无头像
    if (expected.visibility === 'head') {
      for (const size of [36, 48, 64]) {
        for (const [suffix, scale] of [['', 1], ['@2x', 2]]) {
          const file = path.join(ROOT, `src/static/xingya-wearables-b${expected.batch}/avatars/${id}-${size}${suffix}.png`)
          assert.ok(fs.existsSync(file), `${id}-${size}${suffix}.png 缺失`)
          const png = fs.readFileSync(file)
          assert.equal(png.readUInt32BE(0), 0x89504e47, `${id}-${size}${suffix} PNG 签名`)
          assert.equal(png.readUInt32BE(16), size * scale, `${id}-${size}${suffix} 宽`)
          assert.equal(png.readUInt32BE(20), size * scale, `${id}-${size}${suffix} 高`)
          assert.equal(png[25], 6, `${id}-${size}${suffix} 应为 RGBA`)
        }
      }
      assert.equal(item.avatars[48], `/static/xingya-wearables-b${expected.batch}/avatars/${id}-48.png`)
      assert.equal(item.avatars2x[48], `/static/xingya-wearables-b${expected.batch}/avatars/${id}-48@2x.png`)
      assert.equal(item.minAvatarSize, 36)
    } else {
      assert.equal(item.avatars, undefined, `${id} 背饰/手持不带头像`)
      assert.equal(item.avatars2x, undefined, id)
    }
  }
})

test('映射汇总与旧批次回归：58 件精确呈现；旧 8 头饰 / 20 配饰 / 8 裤鞋 / 8 发色 / B2 12 件不回归', () => {
  assert.equal(HEADWEAR_BATCH1_ITEMS.length, 8)
  assert.equal(ACCESSORY_ITEMS.length, 20)
  assert.equal(BOTTOMS_SHOES_ITEMS.length, 8)
  assert.equal(COLLECTIBLE_WEARABLES_B2_ITEMS.length, 12)
  assert.equal(EXACT_MODEL_IDS.length, 163)
  assert.equal(WEARABLES_B4_B8_MODEL_IDS.length, 58)
  assert.equal(itemsOfSlot('hairColor').length, 8)
  // 潜水盔旧规则保留 + 新批沿用
  const diver = ITEM_MAP.get('helm-diver')
  assert.deepEqual(diver.clearSlotsOnWear, ['glasses', 'mask', 'ear', 'hairClip'])
  assert.equal(resolveLook({ headwear: 'hat-paper-boat', glasses: 'b6-glass-bolt', ear: 'cw2-ear-leaf' }).glasses, 'b6-glass-bolt')
  // 旧 B2 互斥不回归
  assert.equal(headwearBlocksHairClip('hat-magnifier', 'cw2-clip-satellite'), true)
  assert.equal(headwearBlocksHairClip('hat-rocket', 'cw2-clip-satellite'), false)
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', hairClip: 'cw2-clip-molecule' }).hairClip, 'cw2-clip-molecule')
  assert.equal(layersToLook({ mask: 'cw2-mask-butterfly', ear: 'cw2-ear-leaf' }).ear, 'cw2-ear-leaf')
  assert.equal(wearableConflictSlots({ hairClip: 'cw2-clip-molecule' }, 'headwear', 'cw2-hat-fox').includes('hairClip'), true)
  // 映射汇总：旧 128 + 新 58 = 186 精确；成就待定 32 + 58 = 90
  const rows = createItemMapping()
  const summary = mappingSummary(rows)
  assert.equal(summary.exact, 198)
  assert.equal(summary.accessAchievement, 118)
  assert.equal(summary.suitUnlock, 5)
  assert.equal(summary.achievementPending, 2)
  assert.equal(summary.definitionNeeded, 2)
  assert.equal(summary.previewOnly, 0)
  assert.equal(summary.prototypeOnly, 0)
  assert.equal(summary.themePrototypeOnly, 0)
  for (const [id, expected] of Object.entries(EXPECTED)) {
    const row = rows.find((entry) => entry.formalId === id)
    assert.ok(row, id)
    assert.equal(row.modelId, id, id)
    assert.equal(row.renderStatus, 'exact', id)
    assert.equal(row.achievement, ACHIEVEMENT_ITEM_BINDINGS[id].achievementId, id)
    assert.equal(row.accessStatus, 'achievement', id)
    assert.equal(row.achievementStatus, 'linked', id)
    assert.equal(row.price, expected.price, id)
  }
})
