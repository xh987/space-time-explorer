import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import {
  OBJECT_3D_MAP, COLLECTION_OBJECT_MAP, LOCKED_OBJECT, PLACEHOLDER_ASSET,
  DEFAULT_LIST_IMAGE_SIZE, DEFAULT_DETAIL_IMAGE_SIZE, EXISTING_LIST_IMAGE_SIZE,
  B01_LIST_IMAGE_SIZE, B01_DETAIL_IMAGE_SIZE,
  resolveCollectionObject, resolveMappedImageSources, nextImageSource
} from '../src/packageQuiz/collection/object-assets.mjs'
import { DESIGN_CAMERA, DESIGN_LIGHTING, computeCameraPose, normalizeCamera } from '../src/packageQuiz/collection/collection-camera.mjs'
import { COLLECTIBLES } from '../src/data/collectibles.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PAGE = path.join(ROOT, 'src/packageQuiz/collection/collection.vue')
const IMAGE = path.join(ROOT, 'src/packageQuiz/collection/CollectionObjectImage.vue')
const VIEWER = path.join(ROOT, 'src/packageQuiz/collection/collection-live-viewer.js')
const MAP_JSON = path.join(ROOT, 'src/packageQuiz/collection/collection-object-map.json')
const STATIC_ROOT = path.join(ROOT, 'src/static/collection-3d/v1.1')
const root = '/static/collection-3d/v1.1'

// 设计 B01 交付的 10 件：id, 名称, 稀有度, 面数, GLB 字节, target, distance, position
const B01 = [
  ['his-001', '燧石火种', 'common', 2804, 277068, [-0.03156, 0, 0.03056], 6.01821, [1.79401, 1.14833, 5.64906]],
  ['his-002', '彩陶罐', 'common', 4720, 499288, [0, 0, 0], 6.57039, [1.99306, 1.25369, 6.134]],
  ['his-003', '甲骨片', 'common', 1724, 237504, [0, 0, 0], 5.20043, [1.57749, 0.99229, 4.85503]],
  ['his-004', '半两钱', 'common', 6338, 627712, [0, 0, 0], 5.47146, [1.65971, 1.044, 5.10807]],
  ['his-005', '竹简', 'common', 4168, 405396, [0, 0, 0], 5.55184, [1.68409, 1.05934, 5.1831]],
  ['his-006', '兵马俑残片', 'common', 4348, 421452, [0, 0.07523, -0.04782], 5.45124, [1.65358, 1.11538, 5.04137]],
  ['his-009', '指南针', 'common', 6128, 677864, [0, 0, 0], 5.40949, [1.64091, 1.03218, 5.05021]],
  ['his-011', '青铜鼎', 'rare', 7304, 704236, [0, 0, 0], 6.30979, [1.91401, 1.20396, 5.89071]],
  ['his-014', '郑和宝船模型', 'rare', 7510, 737040, [0, 0, 0], 5.81638, [1.76434, 1.10982, 5.43008]],
  ['his-018', '青铜爵', 'epic', 5252, 507272, [0, 0.00336, 0.0017], 6.03544, [1.83079, 1.15497, 5.63629]]
]

// 设计 B02 交付的 10 件（历史科补齐 20/20）：id, 名称, 稀有度, 面数, GLB 字节, target, distance, position
const B02 = [
  ['his-007', '丝绸卷', 'common', 1868, 183352, [0, 0.00127, 0], 5.50323, [1.66935, 1.05134, 5.13772]],
  ['his-008', '青花瓷片', 'common', 1212, 143164, [0, 0, 0], 5.37388, [1.63011, 1.02538, 5.01696]],
  ['his-010', '老式电话机', 'common', 4744, 459416, [0, 0, 0], 5.96887, [1.81059, 1.13891, 5.57244]],
  ['his-012', '将军俑', 'rare', 7700, 746052, [0, 0, 0], 5.58383, [1.6938, 1.06545, 5.21297]],
  ['his-013', '活字块', 'rare', 1802, 196444, [0, 0, 0], 5.66762, [1.71921, 1.08143, 5.29119]],
  ['his-015', '蒸汽机模型', 'rare', 6744, 653272, [0, 0, 0], 5.72604, [1.73693, 1.09258, 5.34573]],
  ['his-016', '五四传单', 'rare', 604, 110292, [0, 0, 0], 5.34789, [1.62222, 1.02042, 4.99269]],
  ['his-017', '开国大典纪念章', 'rare', 3046, 309844, [0, 0, 0], 5.2535, [1.59359, 1.00241, 4.90458]],
  ['his-019', '敦煌经卷', 'legendary', 2096, 275912, [0, 0, 0], 5.27896, [1.60132, 1.00727, 4.92835]],
  ['his-020', '东方红一号模型', 'mythic', 4632, 449760, [0, 0, 0], 6.02295, [1.827, 1.14923, 5.62292]]
]
// 设计 B03 交付的地理 10 件（geo-001..010）：id, 名称, 稀有度, 面数, GLB 字节, target, distance, position
const B03 = [
  ['geo-001', '椰枣', 'common', 6124, 594244, [0, -0.01629, 0], 5.4876, [1.6646, 1.03079, 5.12313]],
  ['geo-002', '咖啡豆', 'common', 5612, 542992, [0.00055, -0.04432, 0], 5.50349, [1.66998, 1.00579, 5.13797]],
  ['geo-003', '橡胶块', 'common', 3116, 303256, [-0.02813, 0, 0], 6.43475, [1.92378, 1.22781, 6.00737]],
  ['geo-004', '羊毛线', 'common', 6860, 662700, [0, 0, 0], 6.93096, [2.10243, 1.32249, 6.47062]],
  ['geo-005', '茶叶罐', 'common', 2964, 290520, [0, 0, 0], 6.65235, [2.01792, 1.26933, 6.21052]],
  ['geo-006', '香料包', 'common', 8588, 829396, [0, 0, 0], 6.54685, [1.98592, 1.2492, 6.11202]],
  ['geo-007', '荷兰木鞋', 'common', 6752, 651456, [0.00146, 0, -0.02077], 7.56327, [2.2957, 1.44314, 7.04017]],
  ['geo-008', '考拉玩偶', 'common', 8668, 838084, [-0.02818, 0, 0], 6.10884, [1.82487, 1.16562, 5.70311]],
  ['geo-009', '企鹅摆件', 'common', 6582, 636772, [0, 0, 0], 5.9642, [1.80918, 1.13802, 5.56807]],
  ['geo-010', '骆驼玩偶', 'common', 8324, 805780, [0, -0.00669, 0], 6.18769, [1.87697, 1.17397, 5.77672]]
]
// 设计 B04 交付的地理后 10 件（geo-011..020）：id, 名称, 稀有度, 面数, GLB 字节, target, distance, position
const B04 = [
  ['geo-011', '风车模型', 'rare', 9580, 925724, [0, -0.00054, 0], 6.16274, [1.8694, 1.17536, 5.75343]],
  ['geo-012', '波斯地毯', 'rare', 5376, 521168, [0, 0, 0], 5.1848, [1.57275, 0.98931, 4.84044]],
  ['geo-013', '北极狐挂件', 'rare', 4956, 480720, [0.06319, 0, 0], 6.15093, [1.92901, 1.17365, 5.7424]],
  ['geo-014', '大堡礁珊瑚', 'rare', 6660, 643584, [0, 0.09239, 0.01306], 5.53735, [1.6797, 1.14896, 5.18263]],
  ['geo-015', '亚马孙树叶标本', 'rare', 4228, 412016, [0, -0.00501, 0], 5.38026, [1.63205, 1.02159, 5.02292]],
  ['geo-016', '青藏牦牛毛', 'rare', 6068, 586744, [0, 0, 0], 5.53741, [1.67971, 1.05659, 5.16963]],
  ['geo-017', '撒哈拉沙瓶', 'rare', 2688, 264964, [0, 0, 0], 6.13556, [1.86116, 1.17072, 5.72805]],
  ['geo-018', '极地冰芯模型', 'epic', 2624, 256852, [0, 0, 0], 5.88664, [1.78565, 1.12322, 5.49566]],
  ['geo-019', '死海盐晶', 'legendary', 1960, 191512, [0, 0.07933, -0.03957], 5.89954, [1.78956, 1.20502, 5.46814]],
  ['geo-020', '环球航海罗盘', 'mythic', 5736, 557704, [0, 0, 0], 5.52827, [1.67694, 1.05484, 5.1611]]
]
// 设计 B05 交付的道德与法治 10 件（mor-001..010）：id, 名称, 稀有度, 面数, GLB 字节, target, distance, position
const B05 = [
  ['mor-001', '宪法书签', 'common', 2232, 220396, [0, 0, 0], 5.06263, [1.5357, 0.966, 4.72639]],
  ['mor-002', '天平模型', 'common', 4916, 476852, [0, 0, 0], 5.52085, [1.67469, 1.05343, 5.15417]],
  ['mor-003', '志愿徽章', 'common', 3164, 309992, [0, 0, 0], 5.69932, [1.72883, 1.08748, 5.32079]],
  ['mor-004', '家风木牌', 'common', 1218, 135444, [0, 0, 0], 5.36606, [1.62774, 1.02389, 5.00966]],
  ['mor-005', '诚信印章', 'common', 1826, 201020, [0, 0, 0], 5.65108, [1.71419, 1.07828, 5.27575]],
  ['mor-006', '法槌模型', 'common', 1588, 158296, [0, 0, 0], 5.84129, [1.77189, 1.11457, 5.45333]],
  ['mor-007', '国旗徽章', 'common', 1092, 119320, [0, 0, 0], 5.18788, [1.57369, 0.98989, 4.84332]],
  ['mor-008', '社区地图', 'common', 1198, 143364, [0, 0, 0], 5.27692, [1.6007, 1.00688, 4.92644]],
  ['mor-009', '环保徽章', 'common', 2904, 283888, [0, 0, 0], 5.60576, [1.70045, 1.06963, 5.23344]],
  ['mor-010', '感恩信', 'common', 3240, 315212, [0, 0, 0], 5.28672, [1.60367, 1.00875, 4.93559]]
]
// 设计 B06 交付的道德与法治后 10 件（mor-011..020）：id, 名称, 稀有度, 面数, GLB 字节, target, distance, position
const B06 = [
  ['mor-011', '时间胶囊', 'rare', 5644, 550468, [0, 0, 0], 5.97264, [1.81174, 1.13963, 5.57595]],
  ['mor-012', '班级公约卷轴', 'rare', 3422, 354468, [0, 0, 0], 5.60278, [1.69955, 1.06906, 5.23066]],
  ['mor-013', '民族团结徽章', 'rare', 5456, 533552, [0, 0, 0], 5.36917, [1.62868, 1.02449, 5.01257]],
  ['mor-014', '未成年人保护手册', 'rare', 2514, 272684, [0, 0, 0], 5.62363, [1.70587, 1.07304, 5.25012]],
  ['mor-015', '网络文明书签', 'rare', 1956, 193816, [0, 0, 0], 5.07429, [1.53923, 0.96822, 4.73727]],
  ['mor-016', '劳动工具模型', 'rare', 2728, 267768, [-0.00218, -0.0035, 0], 5.57137, [1.68783, 1.05957, 5.20133]],
  ['mor-017', '红色故事连环画', 'rare', 1862, 197088, [0, 0, 0], 5.59507, [1.69721, 1.06759, 5.22346]],
  ['mor-018', '民法典卷轴', 'epic', 4602, 463136, [0, 0, 0], 5.48026, [1.66238, 1.04568, 5.11628]],
  ['mor-019', '和平鸽徽章', 'legendary', 6680, 651008, [0, 0, 0], 5.44674, [1.65221, 1.03929, 5.08498]],
  ['mor-020', '共和国勋章模型', 'mythic', 6508, 629984, [0, 0, 0], 5.43405, [1.64836, 1.03687, 5.07313]]
]
// 设计 B07 交付的生物前 10 件（bio-001..010）：id, 名称, 稀有度, 面数, GLB 字节, target, distance, position
const B07 = [
  ['bio-001', '叶脉书签', 'common', 3756, 364884, [0, 0, 0], 5.06325, [1.53588, 0.96611, 4.72696]],
  ['bio-002', '昆虫标本', 'common', 7456, 722648, [0, 0, 0], 5.7443, [1.74247, 1.09606, 5.36278]],
  ['bio-003', '鸟羽', 'common', 3084, 298476, [0, 0, 0], 5.05613, [1.53372, 0.96476, 4.72032]],
  ['bio-004', '松果', 'common', 6096, 589528, [0, 0.00185, 0], 5.78717, [1.75548, 1.1061, 5.4028]],
  ['bio-005', '蘑菇标本', 'common', 8720, 842940, [0, 0, 0], 6.2271, [1.88892, 1.18819, 5.81351]],
  ['bio-006', '种子袋', 'common', 5860, 568492, [0, 0, 0], 5.96582, [1.80967, 1.13833, 5.56958]],
  ['bio-007', '贝壳', 'common', 4208, 407272, [0, 0, 0], 5.44955, [1.65306, 1.03982, 5.0876]],
  ['bio-008', '蜂巢块', 'common', 2848, 276764, [0, 0, 0], 5.26715, [1.59773, 1.00502, 4.91732]],
  ['bio-009', '蝴蝶翅', 'common', 4616, 447408, [0, 0, 0], 5.36356, [1.62698, 1.02342, 5.00733]],
  ['bio-010', '苔藓瓶', 'common', 8708, 844680, [0, 0, 0], 6.00385, [1.8212, 1.14559, 5.60509]]
]
// 设计 B08 交付的生物后 10 件（bio-011..020）：id, 名称, 稀有度, 面数, GLB 字节, target, distance, position
const B08 = [
  ['bio-011', '珊瑚枝', 'rare', 6596, 637320, [0, 0, 0], 5.84926, [1.77431, 1.11609, 5.46077]],
  ['bio-012', '蛙类标本', 'rare', 6656, 645756, [0, 0.00026, 0], 5.31857, [1.61333, 1.01509, 4.96533]],
  ['bio-013', '鱼鳞片', 'rare', 3236, 313908, [0, 0, 0], 5.35095, [1.62315, 1.02101, 4.99556]],
  ['bio-014', '鸟巢模型', 'rare', 5688, 551296, [-0.01164, -0.00171, 0], 6.24291, [1.88208, 1.18949, 5.82827]],
  ['bio-015', '化石拓片', 'rare', 1852, 180160, [0, 0, 0], 5.22921, [1.58623, 0.99778, 4.8819]],
  ['bio-016', '显微切片', 'rare', 4812, 467916, [0, 0, 0], 5.12817, [1.55558, 0.9785, 4.78758]],
  ['bio-017', '生态瓶', 'rare', 7336, 716016, [0, 0, 0], 6.31521, [1.91565, 1.205, 5.89577]],
  ['bio-018', '恐龙化石模型', 'epic', 8410, 811544, [0, 0, -0.00153], 5.26403, [1.59679, 1.00442, 4.91288]],
  ['bio-019', '人体骨骼模型', 'legendary', 7968, 769952, [0, 0, 0], 5.42548, [1.64576, 1.03523, 5.06514]],
  ['bio-020', '细胞模型', 'mythic', 8124, 827312, [0, 0, 0], 5.30044, [1.60783, 1.01137, 4.9484]]
]
// 设计 B09 交付的化学前 10 件（che-001..010）：id, 名称, 稀有度, 面数, GLB 字节, target, distance, position
const B09 = [
  ['che-001', '元素方块', 'common', 306, 86392, [0, 0, 0], 7.21823, [2.18957, 1.3773, 6.73882]],
  ['che-002', '试管', 'common', 3344, 326100, [0, 0, 0], 5.42962, [1.64702, 1.03602, 5.069]],
  ['che-003', '烧瓶', 'common', 3644, 354028, [0, 0, 0], 6.3909, [1.93861, 1.21944, 5.96644]],
  ['che-004', '明矾晶体', 'common', 220, 24536, [-0.04771, -0.04499, 0.03474], 5.5137, [1.62481, 1.00707, 5.18223]],
  ['che-005', 'pH 试纸', 'common', 2402, 245560, [0, 0, 0], 5.05324, [1.53285, 0.9642, 4.71762]],
  ['che-006', '酒精灯', 'common', 3504, 343928, [0, 0, 0], 6.05558, [1.8369, 1.15546, 5.65338]],
  ['che-007', '火柴', 'common', 2044, 201136, [0, 0, 0], 5.29466, [1.60608, 1.01027, 4.943]],
  ['che-008', '活性炭', 'common', 3060, 297108, [0.01982, 0.01401, -0.00248], 5.58601, [1.71428, 1.07987, 5.21253]],
  ['che-009', '比色卡', 'common', 3166, 325960, [0, 0, 0], 5.30221, [1.60837, 1.01171, 4.95005]],
  ['che-010', '矿石标本', 'common', 684, 70872, [0.01813, 0.01896, -0.03802], 5.31549, [1.63053, 1.03321, 4.92443]]
]
// 设计 B10 交付的化学后 10 件（che-011..020，最终总包）：id, 名称, 稀有度, 面数, GLB 字节, target, distance, position
const B10 = [
  ['che-011', '分子模型', 'rare', 2280, 225632, [0, 0, 0], 5.96082, [1.80815, 1.13738, 5.56492]],
  ['che-012', '电解装置', 'rare', 3322, 332412, [0, 0, 0], 6.0861, [1.84615, 1.16128, 5.68188]],
  ['che-013', '蒸馏装置', 'rare', 3400, 332392, [0, 0, 0], 5.56362, [1.68766, 1.06159, 5.1941]],
  ['che-014', '天平砝码', 'rare', 2828, 276444, [0, 0, 0], 5.54382, [1.68166, 1.05781, 5.17562]],
  ['che-015', '试剂瓶', 'rare', 2984, 292316, [0, 0, 0], 5.84767, [1.77383, 1.11579, 5.45929]],
  ['che-016', '燃烧匙', 'rare', 856, 87240, [0.00194, 0.00307, 0], 5.73397, [1.74128, 1.09717, 5.35314]],
  ['che-017', '过滤漏斗', 'rare', 2676, 262860, [0, 0, 0], 6.22672, [1.88881, 1.18811, 5.81316]],
  ['che-018', '门捷列夫周期表', 'epic', 1282, 159228, [0, 0, 0], 5.51174, [1.67193, 1.05169, 5.14567]],
  ['che-019', '侯氏制碱模型', 'legendary', 4658, 468452, [0, 0, 0], 6.29708, [1.91015, 1.20154, 5.87884]],
  ['che-020', '炼金瓶', 'mythic', 3948, 383072, [0, 0.00269, 0], 6.09726, [1.84954, 1.16611, 5.6923]]
]
const ALL_MAPPED_BATCHES = [
  { name: 'B01', rows: B01, triangles: 50296, bytes: 5094832, zipSha: '1eba5f4e2d4b93d83c23a6172ce436040f0a30d29237e9220b78ab73ac42cb51' },
  { name: 'B02', rows: B02, triangles: 34448, bytes: 3527508, zipSha: '2458e1b74269d933e1a69cb2183693fc70acbe55f4eb066e659156bb75650b10' },
  { name: 'B03', rows: B03, triangles: 63590, bytes: 6155200, zipSha: 'fcbb1f2a0c4a81f03c4e8fb4efbd8e2108d67fdcb3c38cb7ea73e632120b1d19' },
  { name: 'B04', rows: B04, triangles: 49876, bytes: 4840988, zipSha: '96330d6c3e97ff126b7cc714b8607b8d423ddf3f2db2797f92339c1cb3ba2f9e' },
  { name: 'B05', rows: B05, triangles: 23378, bytes: 2363784, zipSha: '77b71006258f68ae1b057ebc24b991344f576b80d941dd8c32a36b70f619bff7' },
  { name: 'B06', rows: B06, triangles: 41372, bytes: 4113972, zipSha: 'f87f9758a8ca7277307fb53b66a1086060cce8f8405cadb811932c68b8e34475' },
  { name: 'B07', rows: B07, triangles: 55352, bytes: 5363092, zipSha: 'ae64c479ef47159deacbbe8d73c9969ae390cd18d4d6e2d940f7f69d823836f9' },
  { name: 'B08', rows: B08, triangles: 60678, bytes: 5921180, zipSha: '0d498ace61f33e00e572f358c7045cad8be00dd271ed6346f272a66c64c0d814' },
  { name: 'B09', rows: B09, triangles: 22374, bytes: 2275620, zipSha: '0f7db3b99a317b58efd64ef4c9703877f8fe3d620bb74d4e74c0282b12e0fe88' },
  { name: 'B10', rows: B10, triangles: 28234, bytes: 2820048, zipSha: 'b932d00b6f6f72e6b04b13e07f507372f1273b3d7822473d12b06e9d7e84d258' }
]

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')

// 读取 WebP 画布尺寸（VP8X / VP8 lossy / VP8L）
function webpSize(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF')
  assert.equal(buffer.toString('ascii', 8, 12), 'WEBP')
  let offset = 12
  while (offset + 8 <= buffer.length) {
    const type = buffer.toString('ascii', offset, offset + 4)
    const size = buffer.readUInt32LE(offset + 4)
    const data = offset + 8
    if (type === 'VP8X') {
      return {
        width: 1 + buffer.readUIntLE(data + 4, 3),
        height: 1 + buffer.readUIntLE(data + 7, 3)
      }
    }
    if (type === 'VP8 ') {
      return {
        width: buffer.readUInt16LE(data + 6) & 0x3fff,
        height: buffer.readUInt16LE(data + 8) & 0x3fff
      }
    }
    if (type === 'VP8L') {
      const bits = buffer.readUInt32LE(data + 1)
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
    }
    offset = data + size + (size % 2)
  }
  throw new Error('unsupported WebP layout')
}

function glbStats(file) {
  const buffer = fs.readFileSync(file)
  assert.equal(buffer.readUInt32LE(0), 0x46546c67, 'GLB magic')
  assert.equal(buffer.readUInt32LE(4), 2, 'GLB version')
  const jsonLength = buffer.readUInt32LE(12)
  assert.equal(buffer.readUInt32LE(16), 0x4e4f534a, 'GLB JSON chunk')
  const json = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength))
  let triangles = 0
  for (const mesh of json.meshes || []) {
    for (const primitive of mesh.primitives || []) {
      const accessor = primitive.indices != null
        ? json.accessors[primitive.indices]
        : json.accessors[primitive.attributes.POSITION]
      if (accessor) triangles += Math.floor(accessor.count / 3)
    }
  }
  return { bytes: buffer.length, triangles, json }
}

const recursiveFreezeCheck = (entry, label) => {
  assert.ok(entry && typeof entry === 'object', `${label} 映射缺失`)
  for (const key of ['glb', 'list', 'detail', 'fit']) {
    assert.ok(key in entry, `${label} 缺少字段 ${key}`)
  }
}

test('B01–B10 映射形状：历史 20 + 地理 20 + 道法 20 + 生物 20 + 化学 20 件按设计接入（100/100），与 JSON 单一映射、文件 SHA/面数/体积/图片尺寸一致', () => {
  assert.equal(COLLECTION_OBJECT_MAP, OBJECT_3D_MAP)
  const map = JSON.parse(fs.readFileSync(MAP_JSON, 'utf8'))
  assert.equal(map.pageForm, 'B')
  assert.equal(map.list.webglContexts, 0)
  assert.equal(map.list.existingListWidth, 286)
  assert.equal(map.list.newBatchListWidth, 256)
  assert.equal(map.list.b01ListWidth, B01_LIST_IMAGE_SIZE)
  assert.equal(map.list.containerAdaptive, true)
  assert.equal(map.detail.staticStageRpx, 420)
  assert.equal(map.detail.b01DetailWidth, B01_DETAIL_IMAGE_SIZE)
  assert.equal(map.detail.b01DetailHeight, B01_DETAIL_IMAGE_SIZE)
  assert.equal(map.detail.width, 512, '成就/星印保留旧 512 详情图')
  assert.equal(map.detail.singleWebglContext, true)
  assert.equal(map.detail.closeReleasesRuntimeResources, true)
  assert.equal(map.batches.length, 10)
  assert.equal(map.unmappedCollectibles.count, 0, 'B10 接入后 100 件收藏池全部映射，未映射 0 件')
  assert.equal(
    Object.keys(OBJECT_3D_MAP).sort().join(','),
    [...B01, ...B02, ...B03, ...B04, ...B05, ...B06, ...B07, ...B08, ...B09, ...B10].map((row) => row[0]).concat('challenge_star_300').sort().join(',')
  )
  let totalTriangles = 0
  let totalBytes = 0
  ALL_MAPPED_BATCHES.forEach((batch, index) => {
    const meta = map.batches[index]
    assert.equal(meta.id, batch.name)
    assert.deepEqual(meta.ids, batch.rows.map((row) => row[0]))
    assert.equal(meta.glbCount, 10)
    assert.equal(meta.triangles, batch.triangles)
    assert.equal(meta.glbBytes, batch.bytes)
    assert.equal(meta.designZipSha256, batch.zipSha)
    assert.equal(meta.listWidth, 256)
    assert.equal(meta.detailWidth, 768)
    let batchTriangles = 0
    let batchBytes = 0
    for (const [id, name, rarity, triangles, glbBytes, target, distance, position] of batch.rows) {
      const entry = OBJECT_3D_MAP[id]
      const json = map.items[id]
      recursiveFreezeCheck(entry, id)
      assert.equal(entry.model, id, `${id} model`)
      assert.equal(entry.glb, `models/${id}.glb`, `${id} glb`)
      assert.deepEqual(entry.list, { webp: `images/list-256/${id}.webp`, width: 256, height: 256 }, `${id} list`)
      assert.deepEqual(entry.detail, { webp: `images/detail-768/${id}.webp`, width: 768, height: 768 }, `${id} detail`)
      assert.equal(entry.name, name, id)
      assert.equal(entry.kind, 'collectible', id)
      assert.equal(entry.sourceRarity, rarity, id)
      assert.equal(entry.fit, 'preferred', id)
      assert.equal(entry.legacyAsset, `/static/collect/${id}.webp`, id)
      assert.equal(entry.camera.fov, 35, id)
      assert.equal(entry.camera.near, 0.05, id)
      assert.equal(entry.camera.far, 100, id)
      assert.equal(entry.camera.yawDegrees, -18, id)
      assert.equal(entry.camera.pitchDegrees, 11, id)
      assert.equal(entry.camera.rollDegrees, 0, id)
      assert.deepEqual(entry.camera.target, target, `${id} camera target`)
      assert.equal(entry.camera.distance, distance, `${id} camera distance`)
      assert.deepEqual(entry.camera.position, position, `${id} camera position`)
      assert.equal(entry.source.batch, batch.name, id)
      assert.equal(entry.source.triangles, triangles, id)
      assert.equal(entry.source.glbBytes, glbBytes, id)
      // JS 映射与 JSON 单一来源逐字段一致
      assert.deepEqual(entry.glb, json.glb, `${id} json glb`)
      assert.deepEqual(entry.list, json.list, `${id} json list`)
      assert.deepEqual(entry.detail, json.detail, `${id} json detail`)
      assert.equal(entry.fit, json.fit, `${id} json fit`)
      assert.equal(entry.model, json.model, `${id} json model`)
      assert.deepEqual(entry.camera, json.camera, `${id} json camera`)
      assert.deepEqual(entry.source, json.source, `${id} json source`)
      // 文件完整性：SHA256、体积、GLB 面数、WebP 256/768 尺寸
      const glbFile = path.join(STATIC_ROOT, entry.glb)
      const listFile = path.join(STATIC_ROOT, entry.list.webp)
      const detailFile = path.join(STATIC_ROOT, entry.detail.webp)
      for (const file of [glbFile, listFile, detailFile]) assert.ok(fs.existsSync(file), file)
      assert.equal(sha256(glbFile), entry.source.sha256.glb, `${id} glb sha`)
      assert.equal(sha256(listFile), entry.source.sha256.list, `${id} list sha`)
      assert.equal(sha256(detailFile), entry.source.sha256.detail, `${id} detail sha`)
      const glb = glbStats(glbFile)
      assert.equal(glb.bytes, glbBytes, `${id} 体积`)
      assert.equal(glb.triangles, triangles, `${id} 面数`)
      assert.deepEqual(webpSize(fs.readFileSync(listFile)), { width: 256, height: 256 }, `${id} 列表图 256`)
      assert.deepEqual(webpSize(fs.readFileSync(detailFile)), { width: 768, height: 768 }, `${id} 详情图 768`)
      batchTriangles += triangles
      batchBytes += glbBytes
    }
    assert.equal(batchTriangles, batch.triangles)
    assert.equal(batchBytes, batch.bytes)
    totalTriangles += batchTriangles
    totalBytes += batchBytes
  })
  assert.equal(totalTriangles, 50296 + 34448 + 63590 + 49876 + 23378 + 41372 + 55352 + 60678 + 22374 + 28234)
  assert.equal(totalTriangles, 429598, '100 件全量面数')
  assert.equal(totalBytes, 5094832 + 3527508 + 6155200 + 4840988 + 2363784 + 4113972 + 5363092 + 5921180 + 2275620 + 2820048)
  assert.equal(totalBytes, 42476224, '100 件全量 GLB 体积')
  // 历史科 20 件 + 地理 20 件 + 道法 20 件全部映射且名称与 100 件池一致
  for (let n = 1; n <= 20; n += 1) {
    const id = `his-${String(n).padStart(3, '0')}`
    assert.ok(OBJECT_3D_MAP[id], `${id} 应已映射`)
    assert.ok(COLLECTIBLES.some((entry) => entry.id === id), `${id} 属于 100 件池`)
  }
  for (const [id, name] of [...B03, ...B04, ...B05, ...B06, ...B07, ...B08, ...B09, ...B10]) {
    assert.equal(OBJECT_3D_MAP[id].name, name, `${id} 映射名称`)
    const catalog = COLLECTIBLES.find((entry) => entry.id === id)
    assert.ok(catalog, `${id} 属于 100 件池`)
    assert.equal(catalog.name, name, `${id} 池内名称`)
    assert.equal(catalog.asset, `/static/collect/${id}.webp`, `${id} 旧图回退路径`)
  }
  for (let n = 1; n <= 20; n += 1) {
    const id = `mor-${String(n).padStart(3, '0')}`
    assert.ok(OBJECT_3D_MAP[id], `${id} 应已映射`)
    assert.ok(COLLECTIBLES.some((entry) => entry.id === id), `${id} 属于 100 件池`)
  }
  for (let n = 1; n <= 20; n += 1) {
    const id = `bio-${String(n).padStart(3, '0')}`
    assert.ok(OBJECT_3D_MAP[id], `${id} 应已映射`)
    assert.ok(COLLECTIBLES.some((entry) => entry.id === id), `${id} 属于 100 件池`)
  }
  for (let n = 1; n <= 20; n += 1) {
    const id = `che-${String(n).padStart(3, '0')}`
    assert.ok(OBJECT_3D_MAP[id], `${id} 应已映射`)
    assert.ok(COLLECTIBLES.some((entry) => entry.id === id), `${id} 属于 100 件池`)
  }
  // 道法只使用现有 mor-* id，不得新建 dao-* 映射
  assert.equal(Object.keys(OBJECT_3D_MAP).some((id) => id.startsWith('dao-')), false, '不得新建 dao-* id')
  assert.equal(map.batches[1].progress, 'history 20/20; allCollectibles 20/100; remaining 80')
  assert.equal(map.batches[2].progress, 'history 20/20; geography 10/20; allCollectibles 30/100; remaining 70')
  assert.equal(map.batches[3].progress, 'history 20/20; geography 20/20; allCollectibles 40/100; remaining 60')
  assert.equal(map.batches[4].progress, 'history 20/20; geography 20/20; morality 10/20; allCollectibles 50/100; remaining 50')
  assert.equal(map.batches[5].progress, 'history 20/20; geography 20/20; morality 20/20; allCollectibles 60/100; remaining 40')
  assert.equal(map.batches[6].progress, 'history 20/20; geography 20/20; morality 20/20; biology 10/20; allCollectibles 70/100; remaining 30')
  assert.equal(map.batches[7].progress, 'history 20/20; geography 20/20; morality 20/20; biology 20/20; allCollectibles 80/100; remaining 20')
  assert.equal(map.batches[8].progress, 'history 20/20; geography 20/20; morality 20/20; biology 20/20; chemistry 10/20; allCollectibles 90/100; remaining 10')
  assert.equal(map.batches[9].progress, 'history 20/20; geography 20/20; morality 20/20; biology 20/20; chemistry 20/20; allCollectibles 100/100; remaining 0')
  assert.equal(map.batches[9].designZip, 'ste-collectibles-100-final-v1.zip')
  assert.equal(map.cameraPolicy.batches.includes('B10'), true)
  assert.equal(map.unmappedCollectibles.behavior, 'legacy-2d')
  // B02 五四传单 604 面薄片例外（设计包映射面数）
  assert.equal(OBJECT_3D_MAP['his-016'].source.triangles, 604)
  assert.equal(OBJECT_3D_MAP['his-016'].source.glbBytes, 110292)
  assert.equal(OBJECT_3D_MAP['his-015'].name, '蒸汽机模型')
  // his-005 / his-009 已用新机位替换旧 286/512 与旧 bamboo/compass
  for (const id of ['his-005', 'his-009']) {
    assert.equal(OBJECT_3D_MAP[id].model, id)
    assert.equal(OBJECT_3D_MAP[id].list.width, 256)
    assert.equal(OBJECT_3D_MAP[id].detail.width, 768)
    assert.equal(OBJECT_3D_MAP[id].glb.startsWith('models/his-'), true)
  }

  // challenge_star_300 与通用星印保持旧 286/512 不动
  const star = OBJECT_3D_MAP.challenge_star_300
  const starJson = map.items.challenge_star_300
  recursiveFreezeCheck(star, 'challenge_star_300')
  assert.equal(star.model, 'achievement')
  assert.equal(star.glb, 'models/achievement.glb')
  assert.equal(star.list.width, EXISTING_LIST_IMAGE_SIZE)
  assert.equal(star.detail.width, DEFAULT_DETAIL_IMAGE_SIZE)
  assert.equal(star.fit, 'achievement-detail-only')
  assert.deepEqual(star.list, starJson.list)
  assert.deepEqual(star.detail, starJson.detail)
  recursiveFreezeCheck(LOCKED_OBJECT, 'locked')
  assert.equal(LOCKED_OBJECT.glb, null)
  assert.equal(LOCKED_OBJECT.list.width, 286)
  assert.equal(LOCKED_OBJECT.detail.width, 512)
  assert.equal(LOCKED_OBJECT.liveEligible, false)
  assert.equal(map.locked.glb, null)
  assert.equal(map.locked.list.width, 286)
  assert.equal(map.locked.detail.width, 512)
  for (const model of ['achievement', 'locked']) {
    for (const folder of ['list', 'rendered']) {
      for (const ext of ['webp', 'png']) {
        assert.ok(fs.existsSync(path.join(STATIC_ROOT, 'assets', folder, `${model}.${ext}`)), `${model}/${folder}/${ext}`)
      }
    }
    assert.ok(fs.existsSync(path.join(STATIC_ROOT, 'models', `${model}.glb`)), `${model}.glb`)
  }
})

test('映射解析：B01 256/768 与统一机位；成就/星印/旧 2D 回退不受影响', () => {
  const his005 = COLLECTIBLES.find((x) => x.id === 'his-005')
  const list = resolveCollectionObject({ item: his005, owned: true, context: 'list', root })
  assert.equal(list.kind, 'mapped')
  assert.equal(list.src, `${root}/images/list-256/his-005.webp`)
  assert.equal(list.imageWidth, 256)
  assert.equal(list.imageHeight, 256)
  assert.equal(list.fit, 'preferred')
  assert.equal(list.glbUrl, `${root}/models/his-005.glb`)
  assert.equal(list.camera.distance, 5.55184)
  assert.deepEqual(list.camera.target, [0, 0, 0])
  assert.equal(list.liveEligible, false)
  const detail = resolveCollectionObject({ item: his005, owned: true, context: 'detail', root })
  assert.equal(detail.src, `${root}/images/detail-768/his-005.webp`)
  assert.equal(detail.imageWidth, 768)
  assert.equal(detail.imageHeight, 768)
  assert.equal(detail.liveEligible, true)
  assert.equal(detail.camera.fov, 35)
  assert.deepEqual(detail.sources, [
    `${root}/images/detail-768/his-005.webp`,
    '/static/collect/his-005.webp',
    PLACEHOLDER_ASSET
  ])
  const his018 = COLLECTIBLES.find((x) => x.id === 'his-018')
  const detail018 = resolveCollectionObject({ item: his018, owned: true, context: 'detail', root })
  assert.equal(detail018.src, `${root}/images/detail-768/his-018.webp`)
  assert.equal(detail018.camera.distance, 6.03544)
  assert.deepEqual(detail018.camera.target, [0, 0.00336, 0.0017])
  // 未获得统一星印且不暴露相机/GLB/真实路径
  const locked = resolveCollectionObject({ item: his005, owned: false, context: 'detail', root })
  assert.equal(locked.src, `${root}/assets/rendered/locked.webp`)
  assert.equal(locked.imageWidth, 512)
  assert.equal(locked.glbUrl, null)
  assert.equal(locked.camera, null)
  assert.equal(locked.liveEligible, false)
  // 成就入口按原逻辑保持 512 与单独开关
  const star = resolveCollectionObject({
    item: { id: 'challenge_star_300', name: '挑战三百星' },
    owned: true, context: 'detail', root
  })
  assert.equal(star.src, `${root}/assets/rendered/achievement.webp`)
  assert.equal(star.imageWidth, 512)
  assert.equal(star.camera, null)
  assert.equal(star.liveEligible, false)
  assert.equal(resolveCollectionObject({
    item: { id: 'challenge_star_300', name: '挑战三百星' },
    owned: true, context: 'detail', root, allowAchievementLive: true
  }).liveEligible, true)

  // 后续新批次只需在映射里加 { glb, list, detail, fit }，列表图缺 width 时默认按 256 接入
  const futureMap = {
    'geo-001': {
      model: 'future-date',
      glb: 'models/future-date.glb',
      list: { webp: 'assets/list/future-date.webp', png: 'assets/list/future-date.png' },
      detail: { webp: 'assets/rendered/future-date.webp', png: 'assets/rendered/future-date.png' },
      fit: 'preferred'
    }
  }
  const futureItem = { id: 'geo-001', asset: '/static/collect/geo-001.webp', name: '椰枣' }
  const futureList = resolveCollectionObject({ item: futureItem, owned: true, context: 'list', root, objectMap: futureMap })
  assert.equal(futureList.kind, 'mapped')
  assert.equal(futureList.src, `${root}/assets/list/future-date.webp`)
  assert.equal(futureList.imageWidth, 256)
  assert.equal(futureList.imageHeight, 256)
  assert.equal(futureList.camera, null)
  assert.equal(futureList.liveEligible, false)
  assert.deepEqual(futureList.sources, [
    `${root}/assets/list/future-date.webp`,
    `${root}/assets/list/future-date.png`,
    '/static/collect/geo-001.webp',
    PLACEHOLDER_ASSET
  ])
  const futureDetail = resolveCollectionObject({ item: futureItem, owned: true, context: 'detail', root, objectMap: futureMap })
  assert.equal(futureDetail.src, `${root}/assets/rendered/future-date.webp`)
  assert.equal(futureDetail.imageWidth, DEFAULT_DETAIL_IMAGE_SIZE)
  assert.equal(futureDetail.liveEligible, true)
  // B02 新接入：his-007 已从旧 2D 改为 256/768 映射；his-016 薄片使用统一相机
  const his007 = COLLECTIBLES.find((x) => x.id === 'his-007')
  const list007 = resolveCollectionObject({ item: his007, owned: true, context: 'list', root })
  assert.equal(list007.kind, 'mapped')
  assert.equal(list007.src, `${root}/images/list-256/his-007.webp`)
  assert.equal(list007.imageWidth, 256)
  assert.equal(list007.glbUrl, `${root}/models/his-007.glb`)
  const detail016 = resolveCollectionObject({ item: COLLECTIBLES.find((x) => x.id === 'his-016'), owned: true, context: 'detail', root })
  assert.equal(detail016.src, `${root}/images/detail-768/his-016.webp`)
  assert.equal(detail016.imageWidth, 768)
  assert.equal(detail016.camera.distance, 5.34789)
  assert.equal(detail016.camera.fov, 35)
  assert.equal(detail016.liveEligible, true)
  const detail020 = resolveCollectionObject({ item: COLLECTIBLES.find((x) => x.id === 'his-020'), owned: true, context: 'detail', root })
  assert.equal(detail020.camera.distance, 6.02295)
  assert.equal(detail020.objectKind, 'collectible')
  // B03 地理 10 件：256 列表 / 768 详情 / 同 profile 相机
  for (const id of ['geo-001', 'geo-007', 'geo-008', 'geo-009', 'geo-010']) {
    const item = COLLECTIBLES.find((x) => x.id === id)
    const list = resolveCollectionObject({ item, owned: true, context: 'list', root })
    assert.equal(list.kind, 'mapped', id)
    assert.equal(list.src, `${root}/images/list-256/${id}.webp`, id)
    assert.equal(list.imageWidth, 256, id)
    assert.equal(list.liveEligible, false, id)
    const detail = resolveCollectionObject({ item, owned: true, context: 'detail', root })
    assert.equal(detail.src, `${root}/images/detail-768/${id}.webp`, id)
    assert.equal(detail.imageWidth, 768, id)
    assert.equal(detail.glbUrl, `${root}/models/${id}.glb`, id)
    assert.equal(detail.camera.fov, 35, id)
    assert.equal(detail.camera.yawDegrees, -18, id)
    assert.equal(detail.camera.pitchDegrees, 11, id)
    assert.equal(detail.liveEligible, true, id)
  }
  // 不传 objectMap 的非映射 id 仍走原 2D 回退（B01–B10 共 100 件已全部映射，用未来非映射 id 验证）
  const legacyItem = { id: 'legacy-demo-001', asset: '/static/collect/legacy-demo-001.webp', name: '未来新件' }
  const legacy = resolveCollectionObject({ item: legacyItem, owned: true, context: 'list', root })
  assert.equal(legacy.kind, 'legacy-2d')
  assert.equal(legacy.src, '/static/collect/legacy-demo-001.webp')
  assert.equal(legacy.glbUrl, null)
  assert.equal(legacy.camera, null)
  assert.equal(legacy.liveEligible, false)
  // B10 最后 10 件也已接入 256/768 映射
  for (const id of ['che-011', 'che-016', 'che-018', 'che-019', 'che-020']) {
    const item = COLLECTIBLES.find((x) => x.id === id)
    const list = resolveCollectionObject({ item, owned: true, context: 'list', root })
    assert.equal(list.kind, 'mapped', id)
    assert.equal(list.src, `${root}/images/list-256/${id}.webp`, id)
    assert.equal(list.imageWidth, 256, id)
    assert.equal(list.liveEligible, false, id)
    const detail = resolveCollectionObject({ item, owned: true, context: 'detail', root })
    assert.equal(detail.src, `${root}/images/detail-768/${id}.webp`, id)
    assert.equal(detail.imageWidth, 768, id)
    assert.equal(detail.glbUrl, `${root}/models/${id}.glb`, id)
    assert.equal(detail.liveEligible, true, id)
  }
  // 容器自适应：图片组件 width/height 100% + aspectFit；页面不写死 286/256 像素
  const image = fs.readFileSync(IMAGE, 'utf8')
  assert.ok(image.includes('mode="aspectFit"'))
  assert.ok(/\.collection-object-image[\s\S]*width:\s*100%/.test(image))
  assert.ok(/\.collection-object-image[\s\S]*height:\s*100%/.test(image))
  const page = fs.readFileSync(PAGE, 'utf8')
  assert.equal(/286|256/.test(page), false, '页面容器不写死 286/256 资源尺寸')
})

test('缺字段逐级回退：WebP -> PNG -> 原 2D -> 占位，缺 glb 则不请求实时 3D', () => {
  const item = { id: 'che-001', asset: '/static/collect/che-001.webp', name: '实验器皿' }
  const run = (entry, context = 'list', legacyFailed = false) => resolveCollectionObject({
    item, owned: true, context, root, legacyFailed, objectMap: { 'che-001': entry }
  })
  // 缺 WebP → 直接从 PNG 开始
  const pngOnly = run({ list: { png: 'assets/list/new.png' }, detail: { png: 'assets/rendered/new.png' }, glb: null, fit: 'preferred' })
  assert.deepEqual(pngOnly.sources, [`${root}/assets/list/new.png`, '/static/collect/che-001.webp', PLACEHOLDER_ASSET])
  assert.equal(pngOnly.imageWidth, 256)
  assert.equal(pngOnly.glbUrl, null)
  assert.equal(run({ detail: { png: 'assets/rendered/new.png' }, glb: null, fit: 'preferred' }, 'detail').src, `${root}/assets/rendered/new.png`)
  // B01 没有 PNG 资源：WebP 失败直接落原 2D → 占位
  const his005 = COLLECTIBLES.find((x) => x.id === 'his-005')
  const blocked = resolveCollectionObject({ item: his005, owned: true, context: 'list', root, legacyFailed: true })
  assert.deepEqual(blocked.sources, [`${root}/images/list-256/his-005.webp`, PLACEHOLDER_ASSET])
  // 列表/详情图字段全缺 → 原 2D → 占位
  const noImages = run({ glb: 'models/new.glb', fit: 'detail-only' })
  assert.equal(noImages.kind, 'mapped')
  assert.deepEqual(noImages.sources, ['/static/collect/che-001.webp', PLACEHOLDER_ASSET])
  assert.equal(noImages.glbUrl, `${root}/models/new.glb`)
  const noImagesDetail = run({ glb: 'models/new.glb', fit: 'detail-only' }, 'detail')
  assert.deepEqual(noImagesDetail.sources, ['/static/collect/che-001.webp', PLACEHOLDER_ASSET])
  assert.equal(noImagesDetail.liveEligible, true, '有 glb 且已拥有详情可常开实时 3D')
  // 原 2D 也失败 → 占位
  const legacyFailed = run({ detail: { webp: 'assets/rendered/new.webp', png: 'assets/rendered/new.png' }, glb: null }, 'detail', true)
  assert.deepEqual(legacyFailed.sources, [`${root}/assets/rendered/new.webp`, `${root}/assets/rendered/new.png`, PLACEHOLDER_ASSET])
  // 全缺且旧图失败 → 只剩占位，且 nextImageSource 走到头返回 null
  const allFail = run({ fit: 'preferred' }, 'list', true)
  assert.equal(allFail.kind, 'legacy-2d')
  assert.deepEqual(allFail.sources, [PLACEHOLDER_ASSET])
  assert.equal(nextImageSource(allFail, PLACEHOLDER_ASSET), null)
  // 直接调用纯解析：绝对 URL 不被 root 改写；字符串按 WebP
  const abs = resolveMappedImageSources({
    mapping: { list: 'https://cdn.example.test/new.webp', detail: '/abs/detail.png' },
    context: 'list', root, legacyAsset: '/legacy.webp', legacyFailed: false
  })
  assert.deepEqual(abs.sources, ['https://cdn.example.test/new.webp', '/legacy.webp', PLACEHOLDER_ASSET])
  const absDetail = resolveMappedImageSources({ mapping: { detail: '/abs/detail.png' }, context: 'detail', root })
  assert.deepEqual(absDetail.sources, ['/abs/detail.png', PLACEHOLDER_ASSET])
  // 未获得即使映射缺字段也只给通用星印，不泄露原图/GLB
  const locked = resolveCollectionObject({ item, owned: false, context: 'detail', root, objectMap: { 'che-001': { glb: 'models/new.glb', detail: { webp: 'secret.webp' } } } })
  assert.equal(locked.kind, 'locked')
  assert.equal(locked.src, `${root}/assets/rendered/locked.webp`)
  assert.equal(locked.glbUrl, null)
  assert.ok(!locked.sources.includes('/static/collect/che-001.webp'))
  assert.ok(!locked.sources.some((s) => s.includes('secret.webp')))
})

test('统一机位：fov 35 / yaw -18 / pitch 11，target+distance 与设计一致，非方形按 aspect fit', () => {
  assert.deepEqual({ ...DESIGN_CAMERA, target: [...DESIGN_CAMERA.target] }, {
    fov: 35, near: 0.05, far: 100, yawDegrees: -18, pitchDegrees: 11, rollDegrees: 0,
    target: [0, 0, 0], distance: 6, aspect: 1
  })
  assert.equal(DESIGN_LIGHTING.hemisphere.intensity, 1.35)
  assert.equal(DESIGN_LIGHTING.key.intensity, 2.35)
  assert.deepEqual([...DESIGN_LIGHTING.key.position], [-2.2, 6.5, 4.2])
  assert.equal(DESIGN_LIGHTING.fill.intensity, 0.72)
  assert.equal(DESIGN_LIGHTING.rim.intensity, 1.05)
  assert.equal(DESIGN_LIGHTING.toneMapping, 'ACESFilmic')
  assert.equal(DESIGN_LIGHTING.exposure, 1.04)
  const pose001 = computeCameraPose(OBJECT_3D_MAP['his-001'].camera, 1)
  assert.equal(pose001.fov, 35)
  assert.equal(pose001.near, 0.05)
  assert.equal(pose001.far, 100)
  assert.equal(pose001.aspect, 1)
  assert.equal(pose001.distance, 6.01821)
  assert.deepEqual(pose001.target, [-0.03156, 0, 0.03056])
  pose001.position.forEach((value, index) => {
    assert.ok(Math.abs(value - [1.79401, 1.14833, 5.64906][index]) < 1e-4, `his-001 position[${index}]=${value}`)
  })
  const pose018 = computeCameraPose(OBJECT_3D_MAP['his-018'].camera, 1)
  pose018.position.forEach((value, index) => {
    assert.ok(Math.abs(value - [1.83079, 1.15497, 5.63629][index]) < 1e-4, `his-018 position[${index}]=${value}`)
  })
  // B02 沿用同一 profile：his-007 / his-020 相机位姿与设计 position 一致
  const pose007 = computeCameraPose(OBJECT_3D_MAP['his-007'].camera, 1)
  assert.equal(pose007.fov, 35)
  assert.equal(pose007.distance, 5.50323)
  pose007.position.forEach((value, index) => {
    assert.ok(Math.abs(value - [1.66935, 1.05134, 5.13772][index]) < 1e-4, `his-007 position[${index}]=${value}`)
  })
  const pose020 = computeCameraPose(OBJECT_3D_MAP['his-020'].camera, 1)
  assert.equal(pose020.distance, 6.02295)
  pose020.position.forEach((value, index) => {
    assert.ok(Math.abs(value - [1.827, 1.14923, 5.62292][index]) < 1e-4, `his-020 position[${index}]=${value}`)
  })
  // 竖屏: 保持高度并保证宽度安全区，距离按 1/aspect 增大；横屏不额外缩小高度
  const portrait = computeCameraPose(OBJECT_3D_MAP['his-005'].camera, 0.8)
  assert.equal(portrait.aspect, 0.8)
  assert.ok(Math.abs(portrait.distance - 5.55184 / 0.8) < 1e-9)
  const landscape = computeCameraPose(OBJECT_3D_MAP['his-005'].camera, 2)
  assert.equal(landscape.distance, 5.55184)
  // 非法/缺失参数安全回退默认机位
  assert.deepEqual(normalizeCamera(null), normalizeCamera({ fov: 'bad', distance: null, target: [1] }))
  assert.equal(normalizeCamera(null).fov, 35)
  assert.equal(normalizeCamera(null).yawDegrees, -18)
  // viewer 与页面真正使用统一机位与 ACES 灯光
  const page = fs.readFileSync(PAGE, 'utf8')
  const viewer = fs.readFileSync(VIEWER, 'utf8')
  assert.ok(page.includes('camera: visual.camera'))
  assert.ok(viewer.includes("from './collection-camera.mjs'"))
  assert.ok(viewer.includes('computeCameraPose'))
  assert.ok(viewer.includes('this.setCamera(camera)'))
  assert.ok(viewer.includes('this.cameraAspect = width / height'))
  assert.ok(viewer.includes('THREE.ACESFilmicToneMapping'))
  assert.ok(viewer.includes('DESIGN_LIGHTING.exposure'))
  assert.equal(/fov:\s*32|distance:\s*6\.7|LinearToneMapping/.test(viewer), false, '旧 v1.1 相机/色调参数已移除')
})

test('B03 玩偶/木鞋几何：节点变换有限、+Y/+Z 朝向、落地与投影安全区（不悬空/不穿地/不裁切）', () => {
  // 设计交付最终修复版的包围盒（首轮 NaN transform 已废弃）
  const boundsExpect = {
    'geo-007': { min: [-1.18539, -0.55259, -1.49475], max: [1.1883, 0.55259, 1.45322] },
    'geo-008': { min: [-1.02061, -1.2, -0.60372], max: [0.96425, 1.2, 0.60372] },
    'geo-009': { min: [-0.68217, -1.2, -0.61799], max: [0.68217, 1.2, 0.61799] },
    'geo-010': { min: [-1.02168, -1.2, -0.65661], max: [1.02168, 1.18661, 0.65661] }
  }
  const isFiniteArray = (value) => Array.isArray(value) && value.every((item) => Number.isFinite(item))
  const projectMax = (bounds, camera) => {
    const pose = computeCameraPose(camera, 1)
    const [px, py, pz] = pose.position
    const [tx, ty, tz] = pose.target
    const fx0 = tx - px, fy0 = ty - py, fz0 = tz - pz
    const fl = Math.hypot(fx0, fy0, fz0)
    const f = [fx0 / fl, fy0 / fl, fz0 / fl]
    const up = [0, 1, 0]
    const r0 = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]
    const rl = Math.hypot(...r0)
    const r = r0.map((v) => v / rl)
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    const tanHalf = Math.tan((pose.fov * Math.PI / 180) / 2)
    let maxAbsX = 0, maxAbsY = 0
    for (const x of [bounds.min[0], bounds.max[0]]) {
      for (const y of [bounds.min[1], bounds.max[1]]) {
        for (const z of [bounds.min[2], bounds.max[2]]) {
          const rel = [x - px, y - py, z - pz]
          const cx = rel[0] * r[0] + rel[1] * r[1] + rel[2] * r[2]
          const cy = rel[0] * u[0] + rel[1] * u[1] + rel[2] * u[2]
          const cz = rel[0] * f[0] + rel[1] * f[1] + rel[2] * f[2]
          assert.ok(cz > 0.1, '包围盒应在相机前方')
          maxAbsX = Math.max(maxAbsX, Math.abs(cx / (cz * tanHalf * pose.aspect)))
          maxAbsY = Math.max(maxAbsY, Math.abs(cy / (cz * tanHalf)))
        }
      }
    }
    return { maxAbsX, maxAbsY }
  }
  for (const [id, expected] of Object.entries(boundsExpect)) {
    const entry = OBJECT_3D_MAP[id]
    const glb = glbStats(path.join(STATIC_ROOT, entry.glb))
    const json = glb.json
    // 节点/矩阵/顶点包围盒全部有限，根节点无残留旋转/缩放/矩阵，朝向 +Y/+Z
    assert.ok(Array.isArray(json.nodes) && json.nodes.length > 1, `${id} nodes`)
    for (const node of json.nodes) {
      for (const key of ['matrix', 'translation', 'rotation', 'scale']) {
        if (node[key] != null) assert.ok(isFiniteArray(node[key]), `${id} node ${key} 非有限`)
      }
    }
    const rootNode = json.nodes.find((node) => node.name === id)
    assert.ok(rootNode, `${id} 根节点`)
    assert.equal(rootNode.extras.up, '+Y', `${id} up`)
    assert.equal(rootNode.extras.front, '+Z', `${id} front`)
    assert.equal(rootNode.rotation, undefined, `${id} 根节点不应有残留旋转`)
    assert.equal(rootNode.scale, undefined, `${id} 根节点不应有残留缩放`)
    assert.equal(rootNode.matrix, undefined, `${id} 根节点不应有残留矩阵`)
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const mesh of json.meshes) {
      for (const primitive of mesh.primitives) {
        const acc = json.accessors[primitive.attributes.POSITION]
        assert.ok(isFiniteArray(acc.min) && isFiniteArray(acc.max), `${id} POSITION min/max 非有限`)
        for (let i = 0; i < 3; i += 1) {
          min[i] = Math.min(min[i], acc.min[i])
          max[i] = Math.max(max[i], acc.max[i])
        }
      }
    }
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(min[i] - expected.min[i]) < 1e-4, `${id} bounds min[${i}]=${min[i]}`)
      assert.ok(Math.abs(max[i] - expected.max[i]) < 1e-4, `${id} bounds max[${i}]=${max[i]}`)
    }
    // 玩偶/摆件/木鞋：最低点与最高点合理，直立动物底面落在 y=-1.2，不悬空不穿地
    if (['geo-008', 'geo-009', 'geo-010'].includes(id)) {
      assert.ok(Math.abs(min[1] + 1.2) < 1e-4, `${id} 底面应在 y=-1.2（接地）`)
      assert.ok(max[1] > 1.15 && max[1] <= 1.2001, `${id} 顶高异常 ${max[1]}`)
      const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
      assert.ok(size[1] >= size[0] * 0.95 && size[1] > size[2], `${id} 比例应直立（高 >= 宽且高 > 厚）: ${size}`)
    }
    if (id === 'geo-007') {
      // 木鞋保持水平：宽度/深度明显大于高度，鞋底朝下
      const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
      assert.ok(size[1] < size[0] && size[1] < size[2], `木鞋应水平放置: ${size}`)
      assert.ok(Math.abs(min[1] + max[1]) < 1e-4, '木鞋上下应对称水平')
    }
    // 投影安全区：统一机位下四角投影不超过 0.78 NDC，不裁顶/裁边
    const proj = projectMax({ min, max }, entry.camera)
    assert.ok(proj.maxAbsX <= 0.785 && proj.maxAbsY <= 0.785, `${id} 投影越界 x=${proj.maxAbsX} y=${proj.maxAbsY}`)
    assert.ok(Math.max(proj.maxAbsX, proj.maxAbsY) >= 0.7, `${id} 模型过小未填满安全区 x=${proj.maxAbsX} y=${proj.maxAbsY}`)
  }
})

test('B04 特殊件几何：风车/地毯/珊瑚/冰芯朝向接地、北极狐节点有限、透明材质与投影安全区', () => {
  const special = {
    'geo-011': { min: [-1.07407, -1.2, -0.61068], max: [1.07407, 1.19891, 0.61068] },
    'geo-012': { min: [-0.84397, -1.2, -0.09913], max: [0.84397, 1.2, 0.09913] },
    'geo-013': { min: [-0.81959, -1.2, -0.66453], max: [0.94597, 1.2, 0.66453] },
    'geo-014': { min: [-0.86931, -1.01523, -0.49882], max: [0.86931, 1.2, 0.52494] },
    'geo-018': { min: [-0.59871, -1.2, -0.59871], max: [0.59871, 1.2, 0.59871] }
  }
  const finiteArr = (v) => Array.isArray(v) && v.every(Number.isFinite)
  // 复用与运行时一致的投影公式
  const ndcMax = (bounds, camera) => {
    const pose = computeCameraPose(camera, 1)
    const [px, py, pz] = pose.position
    const [tx, ty, tz] = pose.target
    const f0 = [tx - px, ty - py, tz - pz]
    const fl = Math.hypot(...f0)
    const f = f0.map((v) => v / fl)
    const r0 = [-f[2], 0, f[0]]
    const rl = Math.hypot(...r0)
    const r = r0.map((v) => v / rl)
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    const tanHalf = Math.tan((pose.fov * Math.PI / 180) / 2)
    let mx = 0, my = 0
    for (const x of [bounds.min[0], bounds.max[0]]) for (const y of [bounds.min[1], bounds.max[1]]) for (const z of [bounds.min[2], bounds.max[2]]) {
      const rel = [x - px, y - py, z - pz]
      const cz = rel[0] * f[0] + rel[1] * f[1] + rel[2] * f[2]
      assert.ok(cz > 0.1)
      mx = Math.max(mx, Math.abs((rel[0] * r[0] + rel[1] * r[1] + rel[2] * r[2]) / (cz * tanHalf)))
      my = Math.max(my, Math.abs((rel[0] * u[0] + rel[1] * u[1] + rel[2] * u[2]) / (cz * tanHalf)))
    }
    return { mx, my }
  }
  for (const [id, expected] of Object.entries(special)) {
    const glb = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP[id].glb))
    const json = glb.json
    for (const node of json.nodes) {
      for (const key of ['matrix', 'translation', 'rotation', 'scale']) {
        if (node[key] != null) assert.ok(finiteArr(node[key]), `${id} node ${key} 非有限`)
      }
    }
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const mesh of json.meshes) for (const p of mesh.primitives) {
      const acc = json.accessors[p.attributes.POSITION]
      assert.ok(finiteArr(acc.min) && finiteArr(acc.max), `${id} POSITION 非有限`)
      for (let i = 0; i < 3; i += 1) { min[i] = Math.min(min[i], acc.min[i]); max[i] = Math.max(max[i], acc.max[i]) }
    }
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(min[i] - expected.min[i]) < 1e-4, `${id} min[${i}]=${min[i]}`)
      assert.ok(Math.abs(max[i] - expected.max[i]) < 1e-4, `${id} max[${i}]=${max[i]}`)
    }
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
    if (id === 'geo-011') {
      assert.ok(Math.abs(min[1] + 1.2) < 1e-4, '风车塔底接地')
      assert.ok(size[0] > 2 && size[1] > size[2], '风车四帆完整不裁')
    }
    if (id === 'geo-012') {
      assert.ok(Math.abs(min[1] + 1.2) < 1e-4, '地毯流苏下端接地')
      assert.ok(size[1] > size[0] && size[0] > size[2] * 5, `地毯应直立薄片（不铺地/不加厚）: ${size}`)
    }
    if (id === 'geo-014') {
      assert.ok(size[1] > size[0] && size[0] > size[2], `珊瑚应直立礁岩一体: ${size}`)
      assert.ok(min[1] < -0.99 && min[1] > -1.1, `珊瑚底岩接近地面不悬空: ${min[1]}`)
    }
    if (id === 'geo-018') {
      assert.ok(Math.abs(min[1] + 1.2) < 1e-4, '冰芯底座接地')
      assert.ok(Math.abs(size[0] - size[2]) < 0.002 && size[1] > size[0], '冰芯直立比例')
      const blend = (json.materials || []).filter((m) => m.alphaMode === 'BLEND').length
      assert.equal(blend, 3, '冰芯应保留透明外层材质（BLEND）')
      const iceRoot = json.nodes.find((n) => n.name === 'geo-018')
      assert.ok(iceRoot && iceRoot.extras.up === '+Y' && iceRoot.extras.front === '+Z', '冰芯根节点朝向')
    }
    if (id === 'geo-013') {
      // GLB JSON：5 个 mesh 节点 + 根节点 = 6；运行时 GLTFLoader 另加 AuxScene 共 7 节点（与 fox-transform-check.json 一致）
      assert.equal(json.nodes.length, 6, '北极狐 GLB 节点数')
      assert.equal(json.nodes.filter((n) => n.mesh != null).length, 5)
      const foxRoot = json.nodes.find((n) => n.name === 'geo-013')
      assert.equal(foxRoot.extras.up, '+Y')
      assert.equal(foxRoot.extras.front, '+Z')
      assert.equal(glb.triangles, 4956)
    }
    const { mx, my } = ndcMax({ min, max }, OBJECT_3D_MAP[id].camera)
    assert.ok(mx <= 0.785 && my <= 0.785, `${id} 投影越界 ${mx}/${my}`)
    assert.ok(Math.max(mx, my) >= 0.65, `${id} 模型过小 ${mx}/${my}`)
  }
  // 沙瓶透明瓶身保留 BLEND
  const sand = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP['geo-017'].glb)).json
  assert.equal((sand.materials || []).filter((m) => m.alphaMode === 'BLEND').length, 1)
  // 十件 B04 节点与顶点范围全部有限
  for (const [id] of B04) {
    const json = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP[id].glb)).json
    const allFinite = (json.nodes || []).every((node) => ['matrix', 'translation', 'rotation', 'scale'].every((key) => node[key] == null || finiteArr(node[key])))
    assert.equal(allFinite, true, `${id} 节点存在非有限值`)
  }
})

test('B05 特殊件几何：书签流苏/天平对称/家风牌与印章文字层/法槌连接/国旗 3:2 与投影安全区', () => {
  const boundsExpect = {
    'mor-001': { min: [-0.39756, -1.2, -0.09531], max: [0.39756, 1.2, 0.09531] },
    'mor-002': { min: [-1.2, -1.1083, -0.39301], max: [1.2, 1.1083, 0.39301] },
    'mor-003': { min: [-1.03486, -1.2, -0.34493], max: [1.03486, 1.2, 0.34493] },
    'mor-004': { min: [-1.01154, -1.2, -0.15313], max: [1.01154, 1.2, 0.15313] },
    'mor-005': { min: [-0.58212, -1.2, -0.46317], max: [0.58212, 1.2, 0.46317] },
    'mor-006': { min: [-0.93898, -1.2, -0.46102], max: [0.93898, 1.2, 0.46102] },
    'mor-007': { min: [-0.85661, -1.2, -0.09687], max: [0.85661, 1.2, 0.09687] },
    'mor-008': { min: [-1.2, -0.90361, -0.30945], max: [1.2, 0.90361, 0.30945] },
    'mor-009': { min: [-1.1465, -1.2, -0.25268], max: [1.1465, 1.2, 0.25268] },
    'mor-010': { min: [-1.2, -1.03098, -0.26455], max: [1.2, 1.03098, 0.26455] }
  }
  const finiteArr = (v) => Array.isArray(v) && v.every(Number.isFinite)
  const ndcMax = (bounds, camera) => {
    const pose = computeCameraPose(camera, 1)
    const [px, py, pz] = pose.position
    const [tx, ty, tz] = pose.target
    const f0 = [tx - px, ty - py, tz - pz]
    const fl = Math.hypot(...f0)
    const f = f0.map((v) => v / fl)
    const r0 = [-f[2], 0, f[0]]
    const rl = Math.hypot(...r0)
    const r = r0.map((v) => v / rl)
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    const tanHalf = Math.tan((pose.fov * Math.PI / 180) / 2)
    let mx = 0, my = 0
    for (const x of [bounds.min[0], bounds.max[0]]) for (const y of [bounds.min[1], bounds.max[1]]) for (const z of [bounds.min[2], bounds.max[2]]) {
      const rel = [x - px, y - py, z - pz]
      const cz = rel[0] * f[0] + rel[1] * f[1] + rel[2] * f[2]
      assert.ok(cz > 0.1)
      mx = Math.max(mx, Math.abs((rel[0] * r[0] + rel[1] * r[1] + rel[2] * r[2]) / (cz * tanHalf)))
      my = Math.max(my, Math.abs((rel[0] * u[0] + rel[1] * u[1] + rel[2] * u[2]) / (cz * tanHalf)))
    }
    return { mx, my }
  }
  const meshBox = (json, mesh) => {
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const p of mesh.primitives) {
      const acc = json.accessors[p.attributes.POSITION]
      for (let i = 0; i < 3; i += 1) {
        min[i] = Math.min(min[i], acc.min[i])
        max[i] = Math.max(max[i], acc.max[i])
      }
    }
    return { min, max }
  }
  for (const [id, expected] of Object.entries(boundsExpect)) {
    const glb = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP[id].glb))
    const json = glb.json
    const allNodesFinite = (json.nodes || []).every((node) => ['matrix', 'translation', 'rotation', 'scale'].every((key) => node[key] == null || finiteArr(node[key])))
    assert.equal(allNodesFinite, true, `${id} 节点存在非有限值`)
    const rootNode = json.nodes.find((node) => node.name === id)
    assert.ok(rootNode, `${id} 根节点`)
    assert.equal(rootNode.extras.up, '+Y', `${id} up`)
    assert.equal(rootNode.extras.front, '+Z', `${id} front`)
    assert.equal(rootNode.extras.batch, '2026-12-b05', `${id} batch`)
    assert.equal(rootNode.rotation, undefined, `${id} 根节点不应有残留旋转`)
    assert.equal(rootNode.scale, undefined, `${id} 根节点不应有残留缩放`)
    assert.equal(rootNode.matrix, undefined, `${id} 根节点不应有残留矩阵`)
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const mesh of json.meshes) {
      for (const p of mesh.primitives) {
        const acc = json.accessors[p.attributes.POSITION]
        assert.ok(finiteArr(acc.min) && finiteArr(acc.max), `${id} POSITION 非有限`)
        for (let i = 0; i < 3; i += 1) {
          min[i] = Math.min(min[i], acc.min[i])
          max[i] = Math.max(max[i], acc.max[i])
        }
      }
    }
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(min[i] - expected.min[i]) < 1e-4, `${id} min[${i}]=${min[i]}`)
      assert.ok(Math.abs(max[i] - expected.max[i]) < 1e-4, `${id} max[${i}]=${max[i]}`)
    }
    const { mx, my } = ndcMax({ min, max }, OBJECT_3D_MAP[id].camera)
    assert.ok(mx <= 0.785 && my <= 0.785, `${id} 投影越界 ${mx}/${my}`)
    assert.ok(Math.max(mx, my) >= 0.65, `${id} 模型过小 ${mx}/${my}`)
  }
  // mor-001 宪法书签：长签直立、流苏包含在 2.4 总高内，未按宽度裁切
  {
    const json = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP['mor-001'].glb)).json
    const box = (() => { const m = [Infinity, Infinity, Infinity], M = [-Infinity, -Infinity, -Infinity]; for (const mesh of json.meshes) { const b = meshBox(json, mesh); for (let i = 0; i < 3; i += 1) { m[i] = Math.min(m[i], b.min[i]); M[i] = Math.max(M[i], b.max[i]) } } return { min: m, max: M } })()
    assert.ok(Math.abs(box.min[1] + 1.2) < 1e-4 && Math.abs(box.max[1] - 1.2) < 1e-4, '流苏/签顶应在 ±1.2 内')
    const size = [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]]
    assert.ok(size[1] > size[0] && size[0] > size[2] * 3, `书签应细长直立: ${size}`)
  }
  // mor-002 天平：横梁对称、底座接地、无自动摆动节点动画
  {
    const json = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP['mor-002'].glb)).json
    assert.equal(json.meshes.length, 5)
    const beam = meshBox(json, json.meshes[2])
    assert.ok(Math.abs(beam.min[0] + beam.max[0]) < 1e-3, '天平横梁左右对称')
    assert.equal(json.animations, undefined, '天平不自动摆动')
  }
  // mor-004 家风木牌：透明“信”文字层与牌面留出间距，避免 z-fighting 闪烁
  {
    const json = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP['mor-004'].glb)).json
    const board = meshBox(json, json.meshes[0])
    const text = meshBox(json, json.meshes[3])
    assert.equal(json.materials[json.meshes[3].primitives[0].material].alphaMode, 'BLEND', '家风牌文字为透明层')
    assert.ok(json.materials[json.meshes[3].primitives[0].material].pbrMetallicRoughness.baseColorTexture, '文字贴图内嵌')
    assert.ok(text.min[2] - board.max[2] > 0.015, `文字层与牌面需留间距: text=${text.min[2]} board=${board.max[2]}`)
    assert.ok(text.min[0] > board.min[0] && text.max[0] < board.max[0] && text.min[1] > board.min[1] && text.max[1] < board.max[1], '文字位于牌面内')
  }
  // mor-003 志愿徽章：心形/底托/背面别针为同模型多 mesh，节点有限
  {
    const json = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP['mor-003'].glb)).json
    assert.equal(json.meshes.length, 6, '徽章含背面别针共 6 个 mesh')
    assert.equal(json.nodes.length, 7)
  }
  // mor-005 诚信印章：正面透明“信”文字层与印章表面留出间距，文字在 +Z 正面
  {
    const json = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP['mor-005'].glb)).json
    const body = meshBox(json, json.meshes[0])
    const text = meshBox(json, json.meshes[4])
    const textMat = json.materials[json.meshes[4].primitives[0].material]
    assert.equal(textMat.alphaMode, 'BLEND', '印章文字为透明层')
    assert.ok(textMat.pbrMetallicRoughness.baseColorTexture, '印章文字贴图内嵌')
    assert.ok(text.min[2] - body.max[2] > 0.01, `印章文字层需留间距: text=${text.min[2]} body=${body.max[2]}`)
    assert.ok(text.min[2] > 0, '印章“信”应在 +Z 正面同一侧')
    const base = meshBox(json, json.meshes[5])
    assert.ok(Math.abs(base.min[1] + 1.2) < 1e-4, '印章底面接地')
  }
  // mor-006 法槌：手柄与端球包围盒相连（无悬空），底座接地，无自动敲击动画
  {
    const json = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP['mor-006'].glb)).json
    const handle = meshBox(json, json.meshes[3])
    const ball = meshBox(json, json.meshes[4])
    for (let i = 0; i < 3; i += 1) {
      const overlap = Math.min(handle.max[i], ball.max[i]) - Math.max(handle.min[i], ball.min[i])
      assert.ok(overlap > 0, `法槌手柄与端球应连接 axis${i} overlap=${overlap}`)
    }
    const base = meshBox(json, json.meshes[0])
    assert.ok(Math.abs(base.min[1] + 1.2) < 1e-4, '法槌音座接地')
    assert.equal(json.animations, undefined, '法槌不自动敲击')
  }
  // mor-007 国旗：旗面 3:2 比例、双面渲染、512 贴图内嵌不请求外部图片
  {
    const glb = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP['mor-007'].glb))
    const json = glb.json
    assert.equal(json.meshes.length, 3)
    const flag = meshBox(json, json.meshes[2])
    const w = flag.max[0] - flag.min[0]
    const h = flag.max[1] - flag.min[1]
    assert.ok(Math.abs(w / h - 1.5) < 0.02, `国旗旗面应 3:2（宽/高=${(w / h).toFixed(3)}）`)
    const flagMat = json.materials[json.meshes[2].primitives[0].material]
    assert.equal(flagMat.doubleSided, true, '旗面双面渲染')
    assert.ok(flagMat.pbrMetallicRoughness.baseColorTexture, '国旗贴图内嵌在 GLB 材质')
    assert.ok((json.images || []).length >= 1, '国旗含内嵌贴图')
    for (const image of json.images || []) assert.equal(image.uri, undefined, '国旗贴图不引用外部图片')
    const pole = meshBox(json, json.meshes[0])
    assert.ok(Math.abs(pole.min[1] + 1.2) < 1e-4, '旗杆底部接地')
  }
})

test('B06 特殊件几何：卷轴方向/盾牌对称与标题间距/绶带与挂环/工具连接/标题贴图比例/投影安全区', () => {
  const boundsExpect = {
    'mor-011': { min: [-0.60279, -1.2, -0.64884], max: [0.60279, 1.2, 0.64884] },
    'mor-012': { min: [-1.2, -1.15385, -0.33846], max: [1.2, 1.15385, 0.33846] },
    'mor-013': { min: [-0.78579, -1.2, -0.22834], max: [0.78579, 1.2, 0.22834] },
    'mor-014': { min: [-0.93253, -1.2, -0.33289], max: [0.93253, 1.2, 0.33289] },
    'mor-015': { min: [-0.44403, -1.2, -0.13979], max: [0.44403, 1.2, 0.13979] },
    'mor-016': { min: [-0.82833, -1.2, -0.34415], max: [0.82396, 1.193, 0.34415] },
    'mor-017': { min: [-1.03704, -1.2, -0.28185], max: [1.03704, 1.2, 0.28185] },
    'mor-018': { min: [-1.10788, -1.2, -0.19015], max: [1.10788, 1.2, 0.19015] },
    'mor-019': { min: [-0.79718, -1.2, -0.27104], max: [0.79718, 1.2, 0.27104] },
    'mor-020': { min: [-0.86104, -1.2, -0.2427], max: [0.86104, 1.2, 0.2427] }
  }
  const finiteArr = (v) => Array.isArray(v) && v.every(Number.isFinite)
  const ndcMax = (bounds, camera) => {
    const pose = computeCameraPose(camera, 1)
    const [px, py, pz] = pose.position
    const [tx, ty, tz] = pose.target
    const f0 = [tx - px, ty - py, tz - pz]
    const fl = Math.hypot(...f0)
    const f = f0.map((v) => v / fl)
    const r0 = [-f[2], 0, f[0]]
    const rl = Math.hypot(...r0)
    const r = r0.map((v) => v / rl)
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    const tanHalf = Math.tan((pose.fov * Math.PI / 180) / 2)
    let mx = 0, my = 0
    for (const x of [bounds.min[0], bounds.max[0]]) for (const y of [bounds.min[1], bounds.max[1]]) for (const z of [bounds.min[2], bounds.max[2]]) {
      const rel = [x - px, y - py, z - pz]
      const cz = rel[0] * f[0] + rel[1] * f[1] + rel[2] * f[2]
      assert.ok(cz > 0.1)
      mx = Math.max(mx, Math.abs((rel[0] * r[0] + rel[1] * r[1] + rel[2] * r[2]) / (cz * tanHalf)))
      my = Math.max(my, Math.abs((rel[0] * u[0] + rel[1] * u[1] + rel[2] * u[2]) / (cz * tanHalf)))
    }
    return { mx, my }
  }
  const meshBox = (json, mesh) => {
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const p of mesh.primitives) {
      const acc = json.accessors[p.attributes.POSITION]
      for (let i = 0; i < 3; i += 1) {
        min[i] = Math.min(min[i], acc.min[i])
        max[i] = Math.max(max[i], acc.max[i])
      }
    }
    return { min, max, mat: mesh.primitives.map((p) => p.material) }
  }
  const loadGlb = (id) => {
    const file = path.join(STATIC_ROOT, OBJECT_3D_MAP[id].glb)
    const buffer = fs.readFileSync(file)
    const glb = glbStats(file)
    return { buffer, json: glb.json, glb }
  }
  const embeddedPngSizes = (buffer, json) => {
    const binStart = 20 + buffer.readUInt32LE(12) + 8
    return (json.images || []).map((img) => {
      if (img.uri != null) return null
      const bv = json.bufferViews[img.bufferView]
      const start = binStart + (bv.byteOffset || 0)
      const png = buffer.subarray(start, start + bv.byteLength)
      return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) }
    })
  }
  const titleCheck = (id, expectedTex) => {
    const { buffer, json } = loadGlb(id)
    const images = embeddedPngSizes(buffer, json)
    assert.deepEqual(images[0], expectedTex, `${id} 标题贴图尺寸`)
    const textIndex = json.meshes.findIndex((mesh) => {
      const mat = json.materials[mesh.primitives[0].material]
      return mat.alphaMode === 'BLEND' && mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorTexture
    })
    assert.ok(textIndex >= 0, `${id} 透明标题层`)
    const plane = meshBox(json, json.meshes[textIndex])
    const pw = plane.max[0] - plane.min[0]
    const ph = plane.max[1] - plane.min[1]
    assert.ok(Math.abs((expectedTex.width / expectedTex.height) - (pw / ph)) < 0.02, `${id} 标题贴图与平面比例不一致 plane=${pw}/${ph}`)
    return { json, textIndex, plane }
  }
  for (const [id, expected] of Object.entries(boundsExpect)) {
    const { json } = loadGlb(id)
    const allNodesFinite = (json.nodes || []).every((node) => ['matrix', 'translation', 'rotation', 'scale'].every((key) => node[key] == null || finiteArr(node[key])))
    assert.equal(allNodesFinite, true, `${id} 节点存在非有限值`)
    const rootNode = json.nodes.find((node) => node.name === id)
    assert.ok(rootNode, `${id} 根节点`)
    assert.equal(rootNode.extras.up, '+Y', `${id} up`)
    assert.equal(rootNode.extras.front, '+Z', `${id} front`)
    assert.equal(rootNode.extras.batch, '2026-12-b06', `${id} batch`)
    assert.equal(rootNode.rotation, undefined, `${id} 根节点不应有残留旋转`)
    assert.equal(rootNode.scale, undefined, `${id} 根节点不应有残留缩放`)
    assert.equal(rootNode.matrix, undefined, `${id} 根节点不应有残留矩阵`)
    assert.equal(json.animations, undefined, `${id} 不应含自动动画`)
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const mesh of json.meshes) {
      for (const p of mesh.primitives) {
        const acc = json.accessors[p.attributes.POSITION]
        assert.ok(finiteArr(acc.min) && finiteArr(acc.max), `${id} POSITION 非有限`)
        for (let i = 0; i < 3; i += 1) {
          min[i] = Math.min(min[i], acc.min[i])
          max[i] = Math.max(max[i], acc.max[i])
        }
      }
    }
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(min[i] - expected.min[i]) < 1e-4, `${id} min[${i}]=${min[i]}`)
      assert.ok(Math.abs(max[i] - expected.max[i]) < 1e-4, `${id} max[${i}]=${max[i]}`)
    }
    const { mx, my } = ndcMax({ min, max }, OBJECT_3D_MAP[id].camera)
    assert.ok(mx <= 0.785 && my <= 0.785, `${id} 投影越界 ${mx}/${my}`)
    assert.ok(Math.max(mx, my) >= 0.65, `${id} 模型过小 ${mx}/${my}`)
  }
  // mor-011 时间胶囊：提环在顶、底座接地，透明观察窗为唯一 BLEND 层
  {
    const { json } = loadGlb('mor-011')
    assert.equal(json.meshes.length, 9)
    const blend = json.materials.map((m, i) => ({ m, i })).filter((x) => x.m.alphaMode === 'BLEND')
    assert.equal(blend.length, 1, '时间胶囊透明窗应仅 1 层')
    const glass = meshBox(json, json.meshes.find((mesh) => mesh.primitives[0].material === blend[0].i))
    assert.ok(glass.min[2] > 0.5, '透明窗位于正面 +Z')
    const solid = (() => { const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (const mesh of json.meshes) { if (mesh.primitives[0].material === blend[0].i) continue; const b = meshBox(json, mesh); for (let i = 0; i < 3; i += 1) { mn[i] = Math.min(mn[i], b.min[i]); mx[i] = Math.max(mx[i], b.max[i]) } } return { mn, mx } })()
    assert.ok(Math.abs(solid.mn[1] + 1.2) < 1e-4, '时间胶囊底部接地')
    assert.ok(solid.mx[1] >= 1.19, '顶部提环在 bounds 内')
  }
  // mor-012 班级公约卷轴：横向纸面 + 标题贴图 512×100 与平面同比例
  {
    const { json } = titleCheck('mor-012', { width: 512, height: 100 })
    const paper = meshBox(json, json.meshes[3])
    const paperShade = meshBox(json, json.meshes[4])
    assert.ok((paper.max[0] - paper.min[0]) > (paper.max[1] - paper.min[1]), '班级卷轴纸面应横向')
    assert.ok((paperShade.max[0] - paperShade.min[0]) > (paperShade.max[1] - paperShade.min[1]), '班级卷轴卷边/卷杆应横向')
    assert.ok(1.2 > 1.15385, '班级卷轴宽 > 高（横向）')
  }
  // mor-013 民族团结徽章：双绶带下垂到 y=-1.2，上端与圆形章体重叠连接；顶部挂环到 y=1.2
  {
    const { json } = loadGlb('mor-013')
    assert.equal(json.meshes.length, 10)
    const leftRed = meshBox(json, json.meshes[0])
    const rightBlue = meshBox(json, json.meshes[1])
    const medal = meshBox(json, json.meshes[4])
    assert.ok(leftRed.min[0] < -0.5 && Math.abs(leftRed.min[1] + 1.2) < 1e-4, '左绶带下垂')
    assert.ok(rightBlue.max[0] > 0.4 && Math.abs(rightBlue.min[1] + 1.2) < 1e-4, '右绶带下垂')
    assert.ok(rightBlue.max[1] > medal.min[1], `右绶带上端应与章体连接: ${rightBlue.max[1]} / ${medal.min[1]}`)
    assert.ok((rightBlue.min[0] + rightBlue.max[0]) / 2 > 0.15 && rightBlue.max[0] < 0.7, '右绶带位于章体宽度内不悬空')
    const ring = meshBox(json, json.meshes[2])
    assert.ok(Math.abs(ring.max[1] - 1.2) < 1e-4, '顶部挂环在 bounds 内')
  }
  // mor-014 未成年人保护手册：盾牌对称、凸出封面，且与标题不重叠；标题贴图 512×178
  {
    const { json, plane } = titleCheck('mor-014', { width: 512, height: 178 })
    const cover = meshBox(json, json.meshes[1])
    const shield = meshBox(json, json.meshes[6])
    const sw = shield.max[0] - shield.min[0]
    const sh = shield.max[1] - shield.min[1]
    assert.ok(Math.abs((shield.min[0] + shield.max[0]) / 2) < 0.02, `盾牌应左右对称 center=${(shield.min[0] + shield.max[0]) / 2}`)
    assert.ok(sh > sw && sw > 0.9, `盾牌比例异常 ${sw}/${sh}`)
    assert.ok(shield.max[2] > cover.max[2], '盾牌应凸出于封面')
    assert.ok(shield.max[1] < plane.min[1] - 0.1, `盾牌与标题应拉开间距 shieldTop=${shield.max[1]} titleBottom=${plane.min[1]}`)
    assert.ok(plane.min[2] > cover.max[2], '标题层在封面之前')
  }
  // mor-015 网络文明书签：尖头+流苏完整在 bounds，竖向不旋转
  {
    const { json } = loadGlb('mor-015')
    const body = meshBox(json, json.meshes[0])
    const tassel = meshBox(json, json.meshes[5])
    const height = body.max[1] - body.min[1]
    const width = body.max[0] - body.min[0]
    assert.ok(height > width * 2, `书签应细长竖立 ${width}/${height}`)
    assert.ok(Math.abs(tassel.min[1] + 1.2) < 1e-4, '流苏末端到达 bounds 底部')
    assert.ok(tassel.max[1] > body.min[1], `流苏应与书签主体连接 tasselTop=${tassel.max[1]} bodyBottom=${body.min[1]}`)
  }
  // mor-016 劳动工具模型：两把工具插入底座、交叉铆钉连接、工具头与柄相接
  {
    const { json } = loadGlb('mor-016')
    assert.equal(json.meshes.length, 6)
    const baseDark = meshBox(json, json.meshes[0])
    const base = meshBox(json, json.meshes[1])
    const rodA = meshBox(json, json.meshes[2])
    const rodB = meshBox(json, json.meshes[3])
    const heads = meshBox(json, json.meshes[4])
    const rivet = meshBox(json, json.meshes[5])
    assert.ok(Math.abs(baseDark.min[1] + 1.2) < 1e-4, '木底座接地')
    assert.ok(rodA.min[1] < base.max[1] && rodB.min[1] < base.max[1], '工具柄应插入底座（与底座重叠）')
    assert.ok(heads.min[1] < rodA.max[1] && heads.min[1] < rodB.max[1], '工具头与柄应连接不悬空')
    assert.ok(rivet.min[2] < rodA.max[2] && rivet.max[2] > rodA.min[2], '中心铆钉与工具交叉处相交')
  }
  // mor-017 红色故事连环画：闭合封面 + 标题贴图 512×128 保持比例
  {
    const { json } = titleCheck('mor-017', { width: 512, height: 128 })
    assert.equal(json.meshes.length, 8)
    const cover = meshBox(json, json.meshes[0])
    assert.ok(Math.abs(cover.min[1] + 1.2) < 1e-4, '连环画底边接地')
  }
  // mor-018 民法典卷轴：竖版卷轴 + 标题贴图 512×137 与平面同比例 + 红印在下方正面
  {
    const { json, plane } = titleCheck('mor-018', { width: 512, height: 137 })
    const paper = meshBox(json, json.meshes[1])
    assert.ok((paper.max[1] - paper.min[1]) > (paper.max[0] - paper.min[0]), '民法典卷轴纸面应竖向')
    const seal = meshBox(json, json.meshes[8])
    assert.ok(seal.max[1] < plane.min[1], '红印位于标题下方')
    assert.ok(seal.min[2] > 0.1, '红印凸在正面')
    assert.ok(Math.abs(json.nodes.length - 10) === 0)
  }
  // mor-019 和平鸽徽章：白鸽浮雕朝 +Z 凸出，双绶带连接章体，橄榄枝贴合
  {
    const { json } = loadGlb('mor-019')
    const leftRibbon = meshBox(json, json.meshes[0])
    const rightRibbon = meshBox(json, json.meshes[1])
    const disc = meshBox(json, json.meshes[6])
    const dove = meshBox(json, json.meshes[7])
    const olive = meshBox(json, json.meshes[9])
    assert.ok(Math.abs(leftRibbon.min[1] + 1.2) < 1e-4, '左绶带下垂')
    assert.ok(Math.abs(rightRibbon.min[1] + 1.2) < 1e-4, '右绶带下垂')
    assert.ok(leftRibbon.max[1] > disc.min[1] && rightRibbon.max[1] > disc.min[1], '双绶带与章体连接')
    assert.ok(dove.max[2] > disc.max[2], '白鸽浮雕凸出于章面')
    assert.ok(dove.min[1] > -0.5 && dove.max[1] < 0.6, '白鸽位于章体内部不悬空')
    assert.ok(olive.max[2] > disc.max[2] && olive.min[1] > -0.5, '橄榄枝贴合章面')
  }
  // mor-020 共和国勋章模型：双绶带、顶部挂环、星芒均在 bounds 内，挂环/星芒不裁切
  {
    const { json } = loadGlb('mor-020')
    assert.equal(json.meshes.length, 5)
    const leftRibbon = meshBox(json, json.meshes[0])
    const rightRibbon = meshBox(json, json.meshes[1])
    const rays = meshBox(json, json.meshes[3])
    const gold = meshBox(json, json.meshes[4])
    assert.ok(Math.abs(leftRibbon.min[1] + 1.2) < 1e-4 && leftRibbon.max[0] < 0.1, '左绶带下垂')
    assert.ok(Math.abs(rightRibbon.min[1] + 1.2) < 1e-4 && rightRibbon.max[0] > 0.4, '右绶带下垂')
    assert.ok(leftRibbon.max[1] > gold.min[1] && rightRibbon.max[1] > gold.min[1], '双绶带与勋章主体连接')
    assert.ok(Math.abs(rays.max[1] - 1.2) < 1e-4, '顶部挂环在 bounds 内不裁切')
    assert.ok(rays.max[0] > 0.8 && rays.min[0] < -0.8, '16 道星芒左右展开')
  }
})

test('B07 特殊件几何：透明排序（蝴蝶翅/苔藓瓶）、薄片朝向（鸟羽/叶脉/蝴蝶翅）、种子袋/贝壳/蜂巢与投影安全区', () => {
  const boundsExpect = {
    'bio-001': { min: [-0.53351, -1.2, -0.0543], max: [0.53351, 1.2, 0.0543] },
    'bio-002': { min: [-1.17755, -1.2, -0.32548], max: [1.17755, 1.2, 0.32548] },
    'bio-003': { min: [-0.41149, -1.2, -0.05757], max: [0.41149, 1.2, 0.05757] },
    'bio-004': { min: [-0.55961, -1.19089, -0.56841], max: [0.55961, 1.1946, 0.56841] },
    'bio-005': { min: [-1.2, -1.13468, -0.75556], max: [1.2, 1.13468, 0.75556] },
    'bio-006': { min: [-0.63141, -1.2, -0.63545], max: [0.63141, 1.2, 0.63545] },
    'bio-007': { min: [-1.12338, -1.2, -0.16673], max: [1.12338, 1.2, 0.16673] },
    'bio-008': { min: [-1.2, -0.94591, -0.25421], max: [1.2, 0.94591, 0.25421] },
    'bio-009': { min: [-1.09264, -1.2, -0.12528], max: [1.09264, 1.2, 0.12528] },
    'bio-010': { min: [-0.65164, -1.2, -0.65164], max: [0.65164, 1.2, 0.65164] }
  }
  const expectedBlend = { 'bio-002': 1, 'bio-010': 2 }
  const finiteArr = (v) => Array.isArray(v) && v.every(Number.isFinite)
  const ndcMax = (bounds, camera) => {
    const pose = computeCameraPose(camera, 1)
    const [px, py, pz] = pose.position
    const [tx, ty, tz] = pose.target
    const f0 = [tx - px, ty - py, tz - pz]
    const fl = Math.hypot(...f0)
    const f = f0.map((v) => v / fl)
    const r0 = [-f[2], 0, f[0]]
    const rl = Math.hypot(...r0)
    const r = r0.map((v) => v / rl)
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    const tanHalf = Math.tan((pose.fov * Math.PI / 180) / 2)
    let mx = 0, my = 0
    for (const x of [bounds.min[0], bounds.max[0]]) for (const y of [bounds.min[1], bounds.max[1]]) for (const z of [bounds.min[2], bounds.max[2]]) {
      const rel = [x - px, y - py, z - pz]
      const cz = rel[0] * f[0] + rel[1] * f[1] + rel[2] * f[2]
      assert.ok(cz > 0.1)
      mx = Math.max(mx, Math.abs((rel[0] * r[0] + rel[1] * r[1] + rel[2] * r[2]) / (cz * tanHalf)))
      my = Math.max(my, Math.abs((rel[0] * u[0] + rel[1] * u[1] + rel[2] * u[2]) / (cz * tanHalf)))
    }
    return { mx, my }
  }
  const meshBox = (json, mesh) => {
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const p of mesh.primitives) {
      const acc = json.accessors[p.attributes.POSITION]
      for (let i = 0; i < 3; i += 1) {
        min[i] = Math.min(min[i], acc.min[i])
        max[i] = Math.max(max[i], acc.max[i])
      }
    }
    return { min, max, mat: mesh.primitives[0].material }
  }
  const loaded = {}
  for (const [id, expected] of Object.entries(boundsExpect)) {
    const glb = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP[id].glb))
    const json = glb.json
    loaded[id] = json
    const allNodesFinite = (json.nodes || []).every((node) => ['matrix', 'translation', 'rotation', 'scale'].every((key) => node[key] == null || finiteArr(node[key])))
    assert.equal(allNodesFinite, true, `${id} 节点存在非有限值`)
    const rootNode = json.nodes.find((node) => node.name === id)
    assert.ok(rootNode, `${id} 根节点`)
    assert.equal(rootNode.extras.up, '+Y', `${id} up`)
    assert.equal(rootNode.extras.front, '+Z', `${id} front`)
    assert.equal(rootNode.extras.collectibleId, id, `${id} collectibleId`)
    assert.equal(rootNode.extras.batch, '2026-12-b07', `${id} batch`)
    assert.equal(rootNode.rotation, undefined, `${id} 根节点不应有残留旋转`)
    assert.equal(rootNode.scale, undefined, `${id} 根节点不应有残留缩放`)
    assert.equal(rootNode.matrix, undefined, `${id} 根节点不应有残留矩阵`)
    assert.equal(json.animations, undefined, `${id} 不应含自动动画`)
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const mesh of json.meshes) {
      for (const p of mesh.primitives) {
        const acc = json.accessors[p.attributes.POSITION]
        assert.ok(finiteArr(acc.min) && finiteArr(acc.max), `${id} POSITION 非有限`)
        for (let i = 0; i < 3; i += 1) {
          min[i] = Math.min(min[i], acc.min[i])
          max[i] = Math.max(max[i], acc.max[i])
        }
      }
    }
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(min[i] - expected.min[i]) < 1e-4, `${id} min[${i}]=${min[i]}`)
      assert.ok(Math.abs(max[i] - expected.max[i]) < 1e-4, `${id} max[${i}]=${max[i]}`)
    }
    const blendCount = (json.materials || []).filter((m) => m.alphaMode === 'BLEND').length
    assert.equal(blendCount, expectedBlend[id] || 0, `${id} BLEND 材质数量`)
    const { mx, my } = ndcMax({ min, max }, OBJECT_3D_MAP[id].camera)
    assert.ok(mx <= 0.785 && my <= 0.785, `${id} 投影越界 ${mx}/${my}`)
    assert.ok(Math.max(mx, my) >= 0.65, `${id} 模型过小 ${mx}/${my}`)
  }
  // bio-001 叶脉书签：竖向薄片 + 底部金属环/流苏完整在 bounds 内
  {
    const json = loaded['bio-001']
    assert.equal(json.meshes.length, 4)
    const b = boundsExpect['bio-001']
    const w = b.max[0] - b.min[0]
    const h = b.max[1] - b.min[1]
    const d = b.max[2] - b.min[2]
    assert.ok(h > w * 2 && w > d * 2, `叶脉书签应竖向薄片 h=${h} w=${w} d=${d}`)
    assert.ok(json.materials.every((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE'))
  }
  // bio-002 昆虫标本：半透明翅 BLEND 0.72 双面，位于标本底板前、虫体后
  {
    const json = loaded['bio-002']
    assert.equal(json.meshes.length, 7)
    const frame = meshBox(json, json.meshes[0])
    const board = meshBox(json, json.meshes[1])
    const wing = meshBox(json, json.meshes[3])
    const body = meshBox(json, json.meshes[4])
    const wingMat = json.materials[wing.mat]
    assert.equal(wingMat.alphaMode, 'BLEND', '蝴蝶翅应为透明层')
    assert.ok(Math.abs(wingMat.pbrMetallicRoughness.baseColorFactor[3] - 0.72) < 0.02, '翅膀透明度 0.72')
    assert.equal(wingMat.doubleSided, true, '翅膀需双面渲染')
    assert.ok(wing.max[2] > board.max[2] && wing.max[2] > frame.max[2], '翅应在底板/标本框前方')
    assert.ok(body.max[2] > wing.max[2] + 0.15 && body.min[2] >= wing.max[2] - 0.01, `虫体应压在翅前方 bodyZ=${body.min[2]}..${body.max[2]} wingZ=${wing.max[2]}`)
    assert.ok(Math.abs(wing.min[0] + wing.max[0]) < 0.02, '左右翅展开对称')
  }
  // bio-003 鸟羽：薄片双面（不透明），羽轴/羽片贴合
  {
    const json = loaded['bio-003']
    assert.equal(json.meshes.length, 2)
    const vane = meshBox(json, json.meshes[0])
    const shaft = meshBox(json, json.meshes[1])
    assert.equal(json.materials[vane.mat].doubleSided, true, '羽片需双面渲染')
    assert.equal(json.materials[vane.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.equal(json.materials[shaft.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    const b = boundsExpect['bio-003']
    const w = b.max[0] - b.min[0]
    const h = b.max[1] - b.min[1]
    const d = b.max[2] - b.min[2]
    assert.ok(h > w * 2 && w > d * 4, `鸟羽应竖向薄片 h=${h} w=${w} d=${d}`)
    assert.ok(shaft.min[2] <= vane.max[2] + 0.005 && shaft.max[2] >= vane.min[2], '羽轴与羽片贴合')
  }
  // bio-004 松果：鳞片闭合包裹、底部茎短桩不悬空，径向对称
  {
    const json = loaded['bio-004']
    assert.equal(json.meshes.length, 4)
    const b = boundsExpect['bio-004']
    assert.ok(Math.abs(Math.abs(b.min[0]) - b.max[0]) < 1e-3 && Math.abs(Math.abs(b.min[2]) - b.max[2]) < 1e-3, '松果径向对称')
    assert.ok(b.min[1] > -1.195 && b.min[1] < -1.185, '松果底部茎桩落地/接近安全区底')
    assert.ok(b.max[1] < 1.2, '松果顶部不越界')
  }
  // bio-005 蘑菇标本：6 mesh 伞盖/菌柄接地成簇，居中不偏
  {
    const json = loaded['bio-005']
    assert.equal(json.meshes.length, 6)
    const b = boundsExpect['bio-005']
    assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-3 && Math.abs(b.min[2] + b.max[2]) < 1e-3, '蘑菇群居中')
    assert.ok(b.min[1] > -1.2, '标本底盘安全区底部')
    assert.ok(json.materials.every((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE'))
  }
  // bio-006 种子袋：种子/叶片标签在袋口 +Z，标签薄片双面且与种子连接
  {
    const json = loaded['bio-006']
    assert.equal(json.meshes.length, 6)
    const bag = meshBox(json, json.meshes[0])
    const seed = meshBox(json, json.meshes[4])
    const tag = meshBox(json, json.meshes[5])
    assert.ok(seed.max[2] > bag.max[2] * 0.8, '种子位于袋前')
    assert.equal(json.materials[tag.mat].doubleSided, true, '叶片标签双面')
    const tagThickness = tag.max[0] - tag.min[0]
    assert.ok(tagThickness < 0.06, `叶片标签应为薄片 thickness=${tagThickness}`)
    assert.ok(tag.min[2] <= seed.max[2] + 0.01 && tag.max[1] > seed.min[1] && tag.min[1] < seed.max[1], '标签与种子连接不悬空')
  }
  // bio-007 贝壳：扇形双面薄壳朝 +Z，底部铰合部落地
  {
    const json = loaded['bio-007']
    assert.equal(json.meshes.length, 3)
    const fan = meshBox(json, json.meshes[0])
    const hinge = meshBox(json, json.meshes[2])
    assert.equal(json.materials[fan.mat].doubleSided, true, '贝壳扇形薄片双面')
    const b = boundsExpect['bio-007']
    assert.ok((b.max[0] - b.min[0]) > (b.max[2] - b.min[2]) * 6, '贝壳应薄片朝 +Z')
    assert.ok(hinge.min[1] < -1.15, '铰合部在底部接地')
    assert.ok(Math.abs(fan.min[0] + fan.max[0]) < 0.02, '贝壳左右对称')
  }
  // bio-008 蜂巢块：3 mesh 静态无动画，居中不裁切
  {
    const json = loaded['bio-008']
    assert.equal(json.meshes.length, 3)
    const b = boundsExpect['bio-008']
    assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-3, '蜂巢居中')
    assert.ok(json.materials.every((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE'))
  }
  // bio-009 蝴蝶翅：单片翅膀 + 左侧金属夹，未镜像成整只蝴蝶
  {
    const json = loaded['bio-009']
    assert.equal(json.meshes.length, 4)
    const clip = meshBox(json, json.meshes[3])
    const spots = meshBox(json, json.meshes[2])
    assert.ok(clip.max[0] < -0.8 && clip.min[0] < -1.0, '金属夹只在左侧')
    assert.ok(spots.min[0] > 0.2, '翅斑只分布单侧翅面（未镜像成双翅）')
    assert.equal(json.materials[spots.mat].doubleSided, true, '翅面薄片双面')
    const b = boundsExpect['bio-009']
    assert.ok((b.max[1] - b.min[1]) > (b.max[0] - b.min[0]) * 1.05, '蝴蝶翅竖向摆放')
    assert.ok((b.max[2] - b.min[2]) < 0.3, '蝴蝶翅为薄片')
  }
  // bio-010 苔藓瓶：透明玻璃 0.12 + 水层 0.18 双层 BLEND，苔藓/土/盖均在瓶内，瓶底接地
  {
    const json = loaded['bio-010']
    assert.equal(json.meshes.length, 9)
    const glass = meshBox(json, json.meshes[0])
    const water = meshBox(json, json.meshes[6])
    const mossA = meshBox(json, json.meshes[3])
    const mossB = meshBox(json, json.meshes[4])
    const mossC = meshBox(json, json.meshes[5])
    const lid = meshBox(json, json.meshes[8])
    const glassMat = json.materials[glass.mat]
    const waterMat = json.materials[water.mat]
    assert.equal(glassMat.alphaMode, 'BLEND', '玻璃应为透明 BLEND')
    assert.equal(waterMat.alphaMode, 'BLEND', '水层应为透明 BLEND')
    assert.ok(Math.abs(glassMat.pbrMetallicRoughness.baseColorFactor[3] - 0.12) < 0.02, '玻璃透明度 0.12')
    assert.ok(Math.abs(waterMat.pbrMetallicRoughness.baseColorFactor[3] - 0.18) < 0.02, '水层透明度 0.18')
    assert.ok(Math.abs(glass.min[1] + 1.2) < 1e-4, '瓶底接地')
    assert.ok(lid.max[1] >= 1.19, '瓶盖在顶部 bounds 内')
    for (const part of [water, mossA, mossB, mossC]) {
      assert.ok(Math.abs(part.min[0]) <= 0.63 && Math.abs(part.max[0]) <= 0.63 && Math.abs(part.min[2]) <= 0.63 && Math.abs(part.max[2]) <= 0.63, '内容物在玻璃瓶内')
    }
    assert.ok(water.max[1] < -0.5, '水层在瓶底')
    assert.ok(mossA.max[1] < 0 && mossB.max[1] < 0 && mossC.max[1] < 0, '苔藓/土低于瓶口')
  }
})

test('B08 特殊件几何：珊瑚/化石/骨骼/细胞接地与朝向、透明排序（鳞片/玻片/生态瓶/细胞器）与 512×158 双铭牌比例', () => {
  const boundsExpect = {
    'bio-011': { min: [-0.96431, -1.2, -0.45756], max: [0.96431, 1.2, 0.45756] },
    'bio-012': { min: [-1.2, -0.98808, -0.38839], max: [1.2, 0.9886, 0.38839] },
    'bio-013': { min: [-1.12697, -1.2, -0.10658], max: [1.12697, 1.2, 0.10658] },
    'bio-014': { min: [-1.19855, -0.66149, -0.86166], max: [1.17526, 0.65806, 0.86166] },
    'bio-015': { min: [-0.97101, -1.2, -0.08442], max: [0.97101, 1.2, 0.08442] },
    'bio-016': { min: [-1.2, -0.48713, -0.09493], max: [1.2, 0.48713, 0.09493] },
    'bio-017': { min: [-0.79223, -1.2, -0.79223], max: [0.79223, 1.2, 0.79223] },
    'bio-018': { min: [-1.2, -0.87992, -0.28507], max: [1.2, 0.87992, 0.28201] },
    'bio-019': { min: [-0.6349, -1.2, -0.31105], max: [0.6349, 1.2, 0.31105] },
    'bio-020': { min: [-1.2, -0.95746, -0.35047], max: [1.2, 0.95746, 0.35047] }
  }
  const expectedBlend = { 'bio-013': 1, 'bio-016': 2, 'bio-017': 2, 'bio-020': 3 }
  const expectedMeshes = { 'bio-011': 4, 'bio-012': 7, 'bio-013': 3, 'bio-014': 5, 'bio-015': 2, 'bio-016': 6, 'bio-017': 12, 'bio-018': 4, 'bio-019': 5, 'bio-020': 17 }
  const finiteArr = (v) => Array.isArray(v) && v.every(Number.isFinite)
  const ndcMax = (bounds, camera) => {
    const pose = computeCameraPose(camera, 1)
    const [px, py, pz] = pose.position
    const [tx, ty, tz] = pose.target
    const f0 = [tx - px, ty - py, tz - pz]
    const fl = Math.hypot(...f0)
    const f = f0.map((v) => v / fl)
    const r0 = [-f[2], 0, f[0]]
    const rl = Math.hypot(...r0)
    const r = r0.map((v) => v / rl)
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    const tanHalf = Math.tan((pose.fov * Math.PI / 180) / 2)
    let mx = 0
    let my = 0
    for (const x of [bounds.min[0], bounds.max[0]]) for (const y of [bounds.min[1], bounds.max[1]]) for (const z of [bounds.min[2], bounds.max[2]]) {
      const rel = [x - px, y - py, z - pz]
      const cz = rel[0] * f[0] + rel[1] * f[1] + rel[2] * f[2]
      assert.ok(cz > 0.1)
      mx = Math.max(mx, Math.abs((rel[0] * r[0] + rel[1] * r[1] + rel[2] * r[2]) / (cz * tanHalf)))
      my = Math.max(my, Math.abs((rel[0] * u[0] + rel[1] * u[1] + rel[2] * u[2]) / (cz * tanHalf)))
    }
    return { mx, my }
  }
  const meshBox = (json, mesh) => {
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const p of mesh.primitives) {
      const acc = json.accessors[p.attributes.POSITION]
      for (let i = 0; i < 3; i += 1) {
        min[i] = Math.min(min[i], acc.min[i])
        max[i] = Math.max(max[i], acc.max[i])
      }
    }
    return { min, max, mat: mesh.primitives[0].material }
  }
  const loaded = {}
  const images = {}
  for (const [id, expected] of Object.entries(boundsExpect)) {
    const glb = glbStats(path.join(STATIC_ROOT, OBJECT_3D_MAP[id].glb))
    const json = glb.json
    loaded[id] = json
    const allNodesFinite = (json.nodes || []).every((node) => ['matrix', 'translation', 'rotation', 'scale'].every((key) => node[key] == null || finiteArr(node[key])))
    assert.equal(allNodesFinite, true, `${id} 节点存在非有限值`)
    const rootNode = json.nodes.find((node) => node.name === id)
    assert.ok(rootNode, `${id} 根节点`)
    assert.equal(rootNode.extras.up, '+Y', `${id} up`)
    assert.equal(rootNode.extras.front, '+Z', `${id} front`)
    assert.equal(rootNode.extras.collectibleId, id, `${id} collectibleId`)
    assert.equal(rootNode.extras.batch, '2026-12-b08', `${id} batch`)
    assert.equal(rootNode.rotation, undefined, `${id} 根节点不应有残留旋转`)
    assert.equal(rootNode.scale, undefined, `${id} 根节点不应有残留缩放`)
    assert.equal(rootNode.matrix, undefined, `${id} 根节点不应有残留矩阵`)
    assert.equal(json.animations, undefined, `${id} 不应含自动动画`)
    assert.equal(json.meshes.length, expectedMeshes[id], `${id} mesh 数`)
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const mesh of json.meshes) {
      for (const p of mesh.primitives) {
        const acc = json.accessors[p.attributes.POSITION]
        assert.ok(finiteArr(acc.min) && finiteArr(acc.max), `${id} POSITION 非有限`)
        for (let i = 0; i < 3; i += 1) {
          min[i] = Math.min(min[i], acc.min[i])
          max[i] = Math.max(max[i], acc.max[i])
        }
      }
    }
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(min[i] - expected.min[i]) < 1e-3, `${id} min[${i}]=${min[i]}`)
      assert.ok(Math.abs(max[i] - expected.max[i]) < 1e-3, `${id} max[${i}]=${max[i]}`)
    }
    const blendCount = (json.materials || []).filter((m) => m.alphaMode === 'BLEND').length
    assert.equal(blendCount, expectedBlend[id] || 0, `${id} BLEND 材质数量`)
    const { mx, my } = ndcMax({ min, max }, OBJECT_3D_MAP[id].camera)
    assert.ok(mx <= 0.785 && my <= 0.785, `${id} 投影越界 ${mx}/${my}`)
    assert.ok(Math.max(mx, my) >= 0.65, `${id} 模型过小 ${mx}/${my}`)
    // 位图只允许出现在 bio-020 的两张 512×158 铭牌
    if (json.images?.length) {
      assert.equal(id, 'bio-020', `${id} 不应含位图贴图`)
      const raw = fs.readFileSync(path.join(STATIC_ROOT, OBJECT_3D_MAP[id].glb))
      const jsonLength = raw.readUInt32LE(12)
      const list = []
      for (const im of json.images) {
        assert.equal(im.mimeType, 'image/png')
        const bv = json.bufferViews[im.bufferView]
        const binStart = 20 + jsonLength + 8
        const u8 = raw.subarray(binStart + (bv.byteOffset || 0), binStart + (bv.byteOffset || 0) + bv.byteLength)
        assert.equal(u8[0], 0x89)
        assert.equal(u8.subarray(1, 4).toString('ascii'), 'PNG')
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
        list.push({ width: dv.getUint32(16), height: dv.getUint32(20), bytes: bv.byteLength })
      }
      images[id] = list
    }
  }
  // bio-011 珊瑚枝：礁石灰座接地，枝体嵌入石座不悬空，整体竖向居中
  {
    const json = loaded['bio-011']
    const base = meshBox(json, json.meshes[0])
    const branchDark = meshBox(json, json.meshes[1])
    const branchLight = meshBox(json, json.meshes[2])
    const tips = meshBox(json, json.meshes[3])
    assert.ok(Math.abs(base.min[1] + 1.2) < 1e-3, '礁石灰座接地 minY=-1.2')
    assert.ok(branchDark.min[1] < base.max[1] - 0.02, '暗红珊瑚枝嵌入礁石底座，不悬空')
    assert.ok(branchLight.min[1] <= base.max[1] + 0.05, '浅色枝体与石座相接')
    assert.ok(Math.max(branchLight.max[1], tips.max[1]) >= 1.19, '枝端到达安全区顶部')
    const b = boundsExpect['bio-011']
    const w = b.max[0] - b.min[0]
    const h = b.max[1] - b.min[1]
    const d = b.max[2] - b.min[2]
    assert.ok(h > w && w > d * 2, `珊瑚枝应竖向展开 h=${h} w=${w} d=${d}`)
    assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-3, '珊瑚整体左右居中')
  }
  // bio-012 蛙类标本：横版标本板竖立，蛙体/眼/四肢在板前，固定针跨过四肢
  {
    const json = loaded['bio-012']
    const board = meshBox(json, json.meshes[0])
    const mount = meshBox(json, json.meshes[1])
    const pins = meshBox(json, json.meshes[2])
    const frogBody = meshBox(json, json.meshes[4])
    const eyes = meshBox(json, json.meshes[5])
    const limbs = meshBox(json, json.meshes[6])
    const b = boundsExpect['bio-012']
    assert.ok((b.max[0] - b.min[0]) > (b.max[1] - b.min[1]) * 1.2, '标本板横版 2.4×1.98')
    assert.ok(board.max[2] < -0.2, '深色背板在后方')
    assert.ok(frogBody.min[2] > board.max[2], '蛙体在背板前方')
    assert.ok(eyes.min[1] > 0.6 && eyes.max[1] < frogBody.max[1] + 0.01 && eyes.max[2] > frogBody.max[2], '双眼位于头部前上方')
    assert.ok(limbs.min[1] < frogBody.min[1] - 0.4, '四肢向下展开到标本板底部')
    assert.ok(limbs.max[1] > frogBody.min[1] && limbs.max[0] > frogBody.max[0], '四肢与躯干相接并外展')
    assert.ok(pins.max[0] > frogBody.max[0] && pins.min[0] < -frogBody.max[0], '固定针跨过四肢两侧')
    assert.ok(pins.max[2] > frogBody.min[2] && pins.min[2] < mount.max[2], '固定针穿过蛙体/底座区域')
  }
  // bio-013 鱼鳞片：单片半透明鳞 BLEND 0.9 双面，同心纹/基部在正面 +Z 且贴合，无第二层壳
  {
    const json = loaded['bio-013']
    const scale = meshBox(json, json.meshes[0])
    const rings = meshBox(json, json.meshes[1])
    const core = meshBox(json, json.meshes[2])
    const scaleMat = json.materials[scale.mat]
    assert.equal(scaleMat.alphaMode, 'BLEND')
    assert.equal(scaleMat.doubleSided, true)
    assert.ok(Math.abs(scaleMat.pbrMetallicRoughness.baseColorFactor[3] - 0.9) < 0.03, '鱼鳞透明度 0.9')
    assert.equal(json.materials[rings.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.equal(json.materials[core.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.ok(rings.min[2] >= scale.max[2] - 0.02 && core.min[2] >= scale.max[2] - 0.02, '生长纹与基部在鳞片正面贴合')
    assert.ok(rings.min[0] > scale.min[0] && rings.max[0] < scale.max[0] && rings.min[1] > scale.min[1] && rings.max[1] < scale.max[1], '同心纹位于鳞片内')
    const b = boundsExpect['bio-013']
    const w = b.max[0] - b.min[0]
    const h = b.max[1] - b.min[1]
    const d = b.max[2] - b.min[2]
    assert.ok(h > w && w > d * 8, `鱼鳞片竖向薄片 h=${h} w=${w} d=${d}`)
    assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-3, '鱼鳞左右对称')
  }
  // bio-014 鸟巢模型：树枝最低点承托巢体，三枚蛋在巢口上方但不脱离巢体，叶片附着枝台
  {
    const json = loaded['bio-014']
    const branch = meshBox(json, json.meshes[0])
    const nestOuter = meshBox(json, json.meshes[1])
    const nestInner = meshBox(json, json.meshes[2])
    const eggs = meshBox(json, json.meshes[3])
    const leaf = meshBox(json, json.meshes[4])
    const b = boundsExpect['bio-014']
    assert.ok(Math.abs(branch.min[1] - b.min[1]) < 1e-3 && Math.abs(branch.min[1] + 0.66149) < 1e-3, '树枝最低点作为接触参考')
    assert.ok(nestOuter.min[1] < branch.max[1], '巢体坐落在树枝上，不悬空')
    assert.ok(eggs.min[1] > nestInner.min[1] && eggs.min[1] < nestInner.max[1], '蛋底部位于巢内')
    assert.ok(eggs.max[1] > nestInner.max[1] + 0.15, '蛋上部露出巢口合理高度')
    assert.ok(eggs.min[0] > nestOuter.min[0] && eggs.max[0] < nestOuter.max[0] && eggs.min[2] > nestOuter.min[2] && eggs.max[2] < nestOuter.max[2], '蛋在巢口范围内不偏心')
    assert.ok(leaf.min[0] < branch.max[0] && leaf.min[1] < branch.max[1], '叶片与枝台连接')
    assert.ok((b.max[0] - b.min[0]) > (b.max[1] - b.min[1]), '鸟巢横向展开')
  }
  // bio-015 化石拓片：深色拓板竖立 +Z 正面浅色印痕贴合，薄板不裁切
  {
    const json = loaded['bio-015']
    const slab = meshBox(json, json.meshes[0])
    const chalk = meshBox(json, json.meshes[1])
    assert.ok(chalk.min[2] <= slab.max[2] + 0.001 && chalk.max[2] > slab.max[2], '浅色印痕凸出于拓板正面 +Z 且相接')
    assert.ok(chalk.min[0] > slab.min[0] && chalk.max[0] < slab.max[0] && chalk.min[1] > slab.min[1] && chalk.max[1] < slab.max[1], '印痕在拓板范围内')
    const b = boundsExpect['bio-015']
    const w = b.max[0] - b.min[0]
    const h = b.max[1] - b.min[1]
    const d = b.max[2] - b.min[2]
    assert.ok(h > w && d < 0.2 && w > d * 10, `化石拓片应竖向薄板 h=${h} w=${w} d=${d}`)
    assert.equal(json.materials.every((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE'), true)
  }
  // bio-016 显微切片：横向展开（宽 2.4 / 高 0.97 → 2.46），玻片+毛玻璃端两层透明，绿色组织在玻片正面
  {
    const json = loaded['bio-016']
    const glass = meshBox(json, json.meshes[0])
    const frost = meshBox(json, json.meshes[1])
    const tissue = meshBox(json, json.meshes[2])
    const glassMat = json.materials[glass.mat]
    const frostMat = json.materials[frost.mat]
    assert.equal(glassMat.alphaMode, 'BLEND')
    assert.equal(frostMat.alphaMode, 'BLEND')
    assert.ok(Math.abs(glassMat.pbrMetallicRoughness.baseColorFactor[3] - 0.15) < 0.03, '玻璃透明度 0.15')
    assert.ok(Math.abs(frostMat.pbrMetallicRoughness.baseColorFactor[3] - 0.58) < 0.04, '毛玻璃端透明度 0.58')
    const b = boundsExpect['bio-016']
    assert.ok(Math.abs(glass.min[0] + 1.2) < 1e-3 && Math.abs(glass.max[0] - 1.2) < 1e-3, '玻片横向全宽 2.4')
    assert.ok((b.max[0] - b.min[0]) / (b.max[1] - b.min[1]) > 2.4, '横向展开比例 >2.4（不得竖成书本）')
    assert.ok((b.max[2] - b.min[2]) < 0.2, '玻片厚度薄')
    assert.ok(tissue.min[2] >= glass.max[2] - 0.005, '染色组织位于玻片正面，无错位')
    // 4 层不透组织都落在盖玻片范围内
    for (let i = 2; i <= 5; i += 1) {
      const part = meshBox(json, json.meshes[i])
      assert.equal(json.materials[part.mat].alphaMode || 'OPAQUE', 'OPAQUE', `组织层 ${i} 应不透明`)
      assert.ok(part.min[0] >= frost.min[0] && part.max[0] <= frost.max[0] && part.min[1] >= frost.min[1] && part.max[1] <= frost.max[1], `组织层 ${i} 在玻片范围内`)
    }
    // 毛玻璃端 x 跨两端、中间留出观察窗
    assert.ok(frost.min[0] < -1.1 && frost.max[0] > 1.1, '毛玻璃端覆盖左右两端')
  }
  // bio-017 生态瓶：瓶/盖/水/鱼/螺/植物/底床一体，底座接地，内容物在玻璃瓶内，玻璃+水双层 BLEND
  {
    const json = loaded['bio-017']
    const base = meshBox(json, json.meshes[0])
    const glass = meshBox(json, json.meshes[1])
    const lid = meshBox(json, json.meshes[2])
    const bed = meshBox(json, json.meshes[3])
    const water = meshBox(json, json.meshes[5])
    const fish = meshBox(json, json.meshes[8])
    const glassMat = json.materials[glass.mat]
    const waterMat = json.materials[water.mat]
    assert.equal(glassMat.alphaMode, 'BLEND')
    assert.equal(waterMat.alphaMode, 'BLEND')
    assert.ok(Math.abs(glassMat.pbrMetallicRoughness.baseColorFactor[3] - 0.15) < 0.03, '玻璃透明度 0.15')
    assert.ok(Math.abs(waterMat.pbrMetallicRoughness.baseColorFactor[3] - 0.2) < 0.03, '水层透明度 0.20')
    assert.ok(Math.abs(base.min[1] + 1.2) < 1e-3, '生态瓶底座接地 minY=-1.2')
    assert.ok(lid.max[1] >= 1.19, '金属盖到顶')
    assert.ok(glass.min[1] >= base.min[1] && glass.min[1] <= bed.max[1], '玻璃瓶底嵌入底床，不悬空')
    assert.ok(water.min[1] > bed.min[1] && water.max[1] > water.min[1] + 0.4 && water.max[1] < 0, '水层位于底床上方瓶内')
    assert.ok(fish.min[1] >= water.min[1] && fish.max[1] <= water.max[1] + 0.06, '小鱼在水层内游动范围不穿底')
    assert.ok(fish.max[2] < glass.max[2] && fish.min[0] > glass.min[0] && fish.max[0] < glass.max[0], '小鱼在玻璃瓶内')
    for (const i of [0, 2, 3, 4, 6, 7, 8, 9, 10, 11]) {
      const part = meshBox(json, json.meshes[i])
      assert.ok(part.min[0] >= glass.min[0] && part.max[0] <= glass.max[0] && part.min[2] >= glass.min[2] && part.max[2] <= glass.max[2], `内容物 mesh${i} 不超出玻璃瓶`)
      assert.ok(part.max[1] <= lid.max[1] + 0.01, `内容物 mesh${i} 不穿过瓶盖`)
    }
    const b = boundsExpect['bio-017']
    assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-3 && Math.abs(b.min[2] + b.max[2]) < 1e-3, '生态瓶居中')
  }
  // bio-018 恐龙化石模型：横向四足站姿，脚掌落到底座，头骨/长尾完整不裁切，支撑杆连接底座与躯干
  {
    const json = loaded['bio-018']
    const base = meshBox(json, json.meshes[0])
    const rods = meshBox(json, json.meshes[1])
    const skeleton = meshBox(json, json.meshes[2])
    const bracket = meshBox(json, json.meshes[3])
    const b = boundsExpect['bio-018']
    assert.ok(Math.abs(base.min[1] - b.min[1]) < 1e-3 && Math.abs(base.min[1] + 0.87992) < 1e-3, '底座接地 minY=-0.88')
    assert.ok((b.max[0] - b.min[0]) > (b.max[1] - b.min[1]) * 1.3, '恐龙横向伸展 2.4×1.76')
    assert.ok(skeleton.min[0] <= -1.19 && skeleton.max[0] >= 1.19, '头骨与长尾延伸至两侧不被裁切')
    assert.ok(skeleton.min[1] <= base.max[1] + 0.03 && skeleton.min[1] >= base.min[1], `脚掌落在底座上 skeleton.minY=${skeleton.min[1]} base.maxY=${base.max[1]}`)
    assert.ok(skeleton.max[1] <= 0.9 && skeleton.max[1] > 0.8, '背椎/头骨高度合理')
    assert.ok(rods.min[1] > skeleton.min[1] && rods.max[1] < skeleton.max[1] && rods.min[0] > skeleton.min[0] && rods.max[0] < skeleton.max[0], '金属支撑杆位于骨架范围内')
    assert.ok(bracket.min[1] <= base.max[1] + 0.02 && bracket.max[1] > skeleton.min[1], '支架底部连接底座，上部伸入骨架')
    assert.ok(bracket.min[2] >= skeleton.min[2] - 0.01 && bracket.max[2] <= skeleton.max[2] + 0.01, '支撑结构不穿出骨架深度')
  }
  // bio-019 人体骨骼模型：直立正面，圆座接地，双脚落在圆座上，头骨到顶，两根后支撑杆连接底座与骨盆
  {
    const json = loaded['bio-019']
    const base = meshBox(json, json.meshes[0])
    const body = meshBox(json, json.meshes[1])
    const eyes = meshBox(json, json.meshes[2])
    const joint = meshBox(json, json.meshes[3])
    const rods = meshBox(json, json.meshes[4])
    const b = boundsExpect['bio-019']
    assert.ok(Math.abs(base.min[1] + 1.2) < 1e-3, '圆座接地 minY=-1.2')
    assert.ok(Math.abs(body.max[1] - 1.2) < 0.01, '头骨到顶不裁切')
    assert.ok(body.min[1] <= base.max[1] && body.min[1] >= base.min[1], `双脚落在底座上 body.minY=${body.min[1]} base.maxY=${base.max[1]}`)
    assert.ok((b.max[1] - b.min[1]) > (b.max[0] - b.min[0]) * 1.5, '人体直立 2.4×1.27')
    assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-3, '骨架左右对称居中')
    assert.ok(eyes.min[1] > 0.6 && eyes.max[2] > 0.2, '眼窝位于头骨正面')
    assert.ok(rods.min[1] <= base.max[1] + 0.02 && rods.max[1] > 0.2 && rods.max[1] < 0.4, '后支撑杆从底座伸到骨盆')
    assert.ok(rods.min[2] < 0, '支撑杆在骨架后方')
    assert.ok(joint.min[1] > -0.3 && joint.max[1] < body.max[1] && joint.min[0] > body.min[0] && joint.max[0] < body.max[0], '内部连接件不穿出骨架')
  }
  // bio-020 细胞模型：动物/植物双细胞分立不重叠，共享底座+双支柱+双铭牌；铭牌 512×158 比例正确不镜像；透明细胞器排序
  {
    const json = loaded['bio-020']
    const assays = images['bio-020']
    assert.equal(assays.length, 2, '两张内嵌铭牌贴图')
    for (const entry of assays) {
      assert.equal(entry.width, 512, '铭牌宽 512')
      assert.equal(entry.height, 158, '铭牌高 158')
    }
    assert.equal((json.textures || []).length, 2)
    const base = meshBox(json, json.meshes[0])
    const pins = meshBox(json, json.meshes[14])
    const plaqueLeft = meshBox(json, json.meshes[15])
    const plaqueRight = meshBox(json, json.meshes[16])
    const animalOuter = meshBox(json, json.meshes[1])
    const plantOuter = meshBox(json, json.meshes[10])
    const transparent = meshBox(json, json.meshes[9])
    assert.ok(Math.abs(base.min[1] + 0.95746) < 1e-3, '共享底座接地')
    assert.ok(animalOuter.max[0] < plantOuter.min[0], '动物/植物双细胞分立不重叠')
    assert.ok(Math.abs(animalOuter.min[0] + 1.2) < 0.01 && Math.abs(plantOuter.max[0] - 1.2) < 0.01, '双细胞左右填满构图')
    assert.ok(animalOuter.min[1] > base.max[1] && plantOuter.min[1] > base.max[1], '双细胞位于底座上方')
    assert.ok(pins.min[0] < -0.55 && pins.max[0] > 0.55, '双支柱分别位于两个细胞下方')
    assert.ok(pins.min[2] < 0 && pins.max[2] > -0.2, '支柱位于细胞后下方对应高度')
    assert.ok(pins.min[1] <= base.max[1] + 0.02 && pins.max[1] < animalOuter.min[1] && pins.max[1] > animalOuter.min[1] - 0.15, '支柱锚入底座并托向细胞底部')
    assert.ok(pins.max[1] < plantOuter.min[1] && pins.max[1] > plantOuter.min[1] - 0.15, '右支柱托向植物细胞底部')
    // 两块铭牌：512×158 PNG，文字面朝 +Z 双面；正面宽高 0.78×0.24 与贴图比例 512/158 相差 <4%
    const texAspect = 512 / 158
    const leftMat = json.materials[plaqueLeft.mat]
    const rightMat = json.materials[plaqueRight.mat]
    assert.equal(leftMat.alphaMode, 'BLEND')
    assert.equal(rightMat.alphaMode, 'BLEND')
    assert.equal(leftMat.doubleSided, true)
    assert.equal(rightMat.doubleSided, true)
    assert.equal(leftMat.pbrMetallicRoughness.baseColorTexture.index, 0, '左铭牌用动物细胞贴图')
    assert.equal(rightMat.pbrMetallicRoughness.baseColorTexture.index, 1, '右铭牌用植物细胞贴图')
    const leftW = plaqueLeft.max[0] - plaqueLeft.min[0]
    const leftH = plaqueLeft.max[1] - plaqueLeft.min[1]
    const rightW = plaqueRight.max[0] - plaqueRight.min[0]
    const rightH = plaqueRight.max[1] - plaqueRight.min[1]
    assert.ok(Math.abs(leftW - rightW) < 0.005 && Math.abs(leftH - rightH) < 0.005, '两块铭牌尺寸一致')
    assert.ok(Math.abs((leftW / leftH) - texAspect) / texAspect < 0.04, `动物铭牌比例 ${leftW}/${leftH}=${leftW / leftH}`)
    assert.ok(Math.abs((rightW / rightH) - texAspect) / texAspect < 0.04, `植物铭牌比例 ${rightW}/${rightH}=${rightW / rightH}`)
    assert.ok(plaqueLeft.max[0] < plaqueRight.min[0], '两块铭牌左右分开不重叠')
    assert.ok(plaqueLeft.min[0] > -1.01 && plaqueLeft.max[0] < -0.2 && plaqueRight.min[0] > 0.2 && plaqueRight.max[0] < 1.04, '铭牌位于动物/植物细胞下方')
    assert.ok(plaqueLeft.min[1] <= base.max[1] + 0.02 && plaqueRight.min[1] <= base.max[1] + 0.02, '铭牌底部接底座前缘不悬空')
    assert.ok(plaqueLeft.min[2] >= base.max[2] - 0.02 && Math.abs(plaqueLeft.max[2] - plaqueRight.max[2]) < 0.005, '两块铭牌在同一正面平面')
    assert.ok(plaqueLeft.max[2] > 0.25, '铭牌面朝 +Z 正面')
    // 透明细胞器（水泡/液泡）BLEND 0.55，位于不透明细胞器层级，不压过铭牌
    const transMat = json.materials[transparent.mat]
    assert.equal(transMat.alphaMode, 'BLEND')
    assert.ok(Math.abs(transMat.pbrMetallicRoughness.baseColorFactor[3] - 0.55) < 0.03, '透明细胞器 0.55')
    assert.ok(transparent.max[2] < Math.max(plaqueLeft.max[2], plaqueRight.max[2]), '透明层不遮挡前方铭牌')
    assert.ok(transparent.min[2] > 0, '透明细胞器位于细胞正面层')
    const b = boundsExpect['bio-020']
    assert.ok((b.max[0] - b.min[0]) > (b.max[1] - b.min[1]) * 1.2, '双细胞横向展开')
  }
})

test('B09 特殊件几何：试管/烧瓶/酒精灯透明接地、晶体/矿石切面朝向、火柴闭合盒、元素块 C/6 O/8 Fe/26 与 pH/比色卡无数值', () => {
  const boundsExpect = {
    'che-001': { min: [-1.2, -1.2, -1.2], max: [1.2, 1.2, 1.2] },
    'che-002': { min: [-0.39234, -1.2, -0.39234], max: [0.39234, 1.2, 0.39234] },
    'che-003': { min: [-0.82642, -1.2, -0.82642], max: [0.82642, 1.2, 0.82642] },
    'che-004': { min: [-0.94344, -1.05796, -0.66962], max: [0.84802, 0.96798, 0.7391] },
    'che-005': { min: [-0.36464, -1.2, -0.05801], max: [0.36464, 1.2, 0.05801] },
    'che-006': { min: [-0.82204, -1.2, -0.62722], max: [0.82204, 1.2, 0.62722] },
    'che-007': { min: [-1.2, -0.89336, -0.37044], max: [1.2, 0.89336, 0.37044] },
    'che-008': { min: [-1.00517, -1.03014, -0.63721], max: [1.04481, 1.05815, 0.63225] },
    'che-009': { min: [-1.00851, -1.2, -0.11591], max: [1.00851, 1.2, 0.11591] },
    'che-010': { min: [-0.94538, -0.87255, -0.81954], max: [0.98165, 0.91047, 0.7435] }
  }
  const expectedBlend = { 'che-001': 3, 'che-002': 4, 'che-003': 4, 'che-004': 2, 'che-005': 1, 'che-006': 2, 'che-007': 0, 'che-008': 0, 'che-009': 1, 'che-010': 0 }
  const expectedMeshes = { 'che-001': 4, 'che-002': 5, 'che-003': 4, 'che-004': 3, 'che-005': 9, 'che-006': 7, 'che-007': 5, 'che-008': 3, 'che-009': 11, 'che-010': 5 }
  const expectedImages = { 'che-001': [[512, 512], [512, 512], [512, 512]], 'che-005': [[512, 256]], 'che-009': [[512, 256]] }
  const finiteArr = (v) => Array.isArray(v) && v.every(Number.isFinite)
  const ndcMax = (bounds, camera) => {
    const pose = computeCameraPose(camera, 1)
    const [px, py, pz] = pose.position
    const [tx, ty, tz] = pose.target
    const f0 = [tx - px, ty - py, tz - pz]
    const fl = Math.hypot(...f0)
    const f = f0.map((v) => v / fl)
    const r0 = [-f[2], 0, f[0]]
    const rl = Math.hypot(...r0)
    const r = r0.map((v) => v / rl)
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    const tanHalf = Math.tan((pose.fov * Math.PI / 180) / 2)
    let mx = 0
    let my = 0
    for (const x of [bounds.min[0], bounds.max[0]]) for (const y of [bounds.min[1], bounds.max[1]]) for (const z of [bounds.min[2], bounds.max[2]]) {
      const rel = [x - px, y - py, z - pz]
      const cz = rel[0] * f[0] + rel[1] * f[1] + rel[2] * f[2]
      assert.ok(cz > 0.1)
      mx = Math.max(mx, Math.abs((rel[0] * r[0] + rel[1] * r[1] + rel[2] * r[2]) / (cz * tanHalf)))
      my = Math.max(my, Math.abs((rel[0] * u[0] + rel[1] * u[1] + rel[2] * u[2]) / (cz * tanHalf)))
    }
    return { mx, my }
  }
  const meshBox = (json, mesh) => {
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const p of mesh.primitives) {
      const acc = json.accessors[p.attributes.POSITION]
      for (let i = 0; i < 3; i += 1) {
        min[i] = Math.min(min[i], acc.min[i])
        max[i] = Math.max(max[i], acc.max[i])
      }
    }
    return { min, max, mat: mesh.primitives[0].material }
  }
  const meshTris = (json, mesh) => mesh.primitives.reduce((sum, p) => {
    const acc = json.accessors[p.indices !== undefined ? p.indices : p.attributes.POSITION]
    return sum + acc.count / 3
  }, 0)
  const loaded = {}
  const imageInfo = {}
  for (const [id, expected] of Object.entries(boundsExpect)) {
    const glbFile = path.join(STATIC_ROOT, OBJECT_3D_MAP[id].glb)
    const glb = glbStats(glbFile)
    const json = glb.json
    loaded[id] = json
    const raw = fs.readFileSync(glbFile)
    const jsonLength = raw.readUInt32LE(12)
    const allNodesFinite = (json.nodes || []).every((node) => ['matrix', 'translation', 'rotation', 'scale'].every((key) => node[key] == null || finiteArr(node[key])))
    assert.equal(allNodesFinite, true, `${id} 节点存在非有限值`)
    const rootNode = json.nodes.find((node) => node.name === id)
    assert.ok(rootNode, `${id} 根节点`)
    assert.equal(rootNode.extras.up, '+Y', `${id} up`)
    assert.equal(rootNode.extras.front, '+Z', `${id} front`)
    assert.equal(rootNode.extras.collectibleId, id, `${id} collectibleId`)
    assert.equal(rootNode.extras.batch, '2026-12-b09', `${id} batch`)
    assert.equal(rootNode.rotation, undefined, `${id} 根节点不应有残留旋转`)
    assert.equal(rootNode.scale, undefined, `${id} 根节点不应有残留缩放`)
    assert.equal(rootNode.matrix, undefined, `${id} 根节点不应有残留矩阵`)
    assert.equal(json.animations, undefined, `${id} 不应含自动动画`)
    assert.equal(json.meshes.length, expectedMeshes[id], `${id} mesh 数`)
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const mesh of json.meshes) {
      for (const p of mesh.primitives) {
        const acc = json.accessors[p.attributes.POSITION]
        assert.ok(finiteArr(acc.min) && finiteArr(acc.max), `${id} POSITION 非有限`)
        for (let i = 0; i < 3; i += 1) {
          min[i] = Math.min(min[i], acc.min[i])
          max[i] = Math.max(max[i], acc.max[i])
        }
      }
    }
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(min[i] - expected.min[i]) < 1e-3, `${id} min[${i}]=${min[i]}`)
      assert.ok(Math.abs(max[i] - expected.max[i]) < 1e-3, `${id} max[${i}]=${max[i]}`)
    }
    const blendCount = (json.materials || []).filter((m) => m.alphaMode === 'BLEND').length
    assert.equal(blendCount, expectedBlend[id] || 0, `${id} BLEND 材质数量`)
    const { mx, my } = ndcMax({ min, max }, OBJECT_3D_MAP[id].camera)
    assert.ok(mx <= 0.785 && my <= 0.785, `${id} 投影越界 ${mx}/${my}`)
    assert.ok(Math.max(mx, my) >= 0.65, `${id} 模型过小 ${mx}/${my}`)
    const wantImages = expectedImages[id] || []
    const gotImages = json.images || []
    assert.equal(gotImages.length, wantImages.length, `${id} 内嵌贴图数量`)
    const info = []
    for (const im of gotImages) {
      assert.equal(im.mimeType, 'image/png')
      const bv = json.bufferViews[im.bufferView]
      const binStart = 20 + jsonLength + 8
      const u8 = raw.subarray(binStart + (bv.byteOffset || 0), binStart + (bv.byteOffset || 0) + bv.byteLength)
      assert.equal(u8[0], 0x89)
      const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
      info.push({ width: dv.getUint32(16), height: dv.getUint32(20), bytes: bv.byteLength })
    }
    info.forEach((entry, i) => {
      assert.equal(entry.width, wantImages[i][0], `${id} image${i} 宽`)
      assert.equal(entry.height, wantImages[i][1], `${id} image${i} 高`)
      assert.ok(entry.bytes > 4000, `${id} image${i} 不应为空白`)
    })
    imageInfo[id] = info
  }
  // che-001 元素方块：圆角立方体 + C/6(+Z)、O/8(+X)、Fe/26(+Y) 三个独立贴面
  {
    const json = loaded['che-001']
    assert.equal(meshTris(json, json.meshes[0]), 300)
    assert.equal(json.materials[json.meshes[0].primitives[0].material].alphaMode || 'OPAQUE', 'OPAQUE')
    const front = meshBox(json, json.meshes[1])
    const right = meshBox(json, json.meshes[2])
    const top = meshBox(json, json.meshes[3])
    assert.ok(Math.abs(front.min[2] - 1.2) < 1e-3 && Math.abs(front.max[2] - 1.2) < 1e-3 && Math.abs(front.min[0] + front.max[0]) < 0.02, 'C/6 贴面在 +Z 正面')
    assert.ok(Math.abs(right.min[0] - 1.2) < 1e-3 && Math.abs(right.max[0] - 1.2) < 1e-3 && Math.abs(right.min[2] + right.max[2]) < 0.02, 'O/8 贴面在 +X 右侧面')
    assert.ok(Math.abs(top.min[1] - 1.2) < 1e-3 && Math.abs(top.max[1] - 1.2) < 1e-3 && Math.abs(top.min[0] + top.max[0]) < 0.02, 'Fe/26 贴面在 +Y 顶面')
    for (const [mesh, idx, name] of [[json.meshes[1], 0, 'C/6'], [json.meshes[2], 1, 'O/8'], [json.meshes[3], 2, 'Fe/26']]) {
      const mat = json.materials[mesh.primitives[0].material]
      assert.equal(mat.alphaMode, 'BLEND')
      assert.equal(mat.pbrMetallicRoughness.baseColorTexture.index, idx, `${name} 贴图索引`)
    }
    const meshMap = { 0: [0, 0, 0], 1: [0, 0, 1.2], 2: [1.2, 0, 0], 3: [0, 1.2, 0] }
    for (let i = 1; i <= 3; i += 1) {
      const b = meshBox(json, json.meshes[i])
      const c = meshMap[i]
      for (let k = 0; k < 3; k += 1) assert.ok(Math.abs((b.min[k] + b.max[k]) / 2 - c[k]) < 0.03, `贴面 ${i} 中心轴 ${k}`)
    }
    // 三张贴面各 2 三角面且不叠在立方体表面（z-fighting）
    for (let i = 1; i <= 3; i += 1) assert.equal(meshTris(json, json.meshes[i]), 2)
  }
  // che-002 试管：圆底竖直，玻璃 0.2 + 液体 0.72 + 气泡 0.62 透明，液体/气泡/弯月面在玻璃内层
  {
    const json = loaded['che-002']
    const glass = meshBox(json, json.meshes[0])
    const lip = meshBox(json, json.meshes[1])
    const liquid = meshBox(json, json.meshes[2])
    const meniscus = meshBox(json, json.meshes[3])
    const bubbles = meshBox(json, json.meshes[4])
    const glassMat = json.materials[glass.mat]
    assert.equal(glassMat.alphaMode, 'BLEND')
    assert.equal(glassMat.doubleSided, true)
    assert.ok(Math.abs(glassMat.pbrMetallicRoughness.baseColorFactor[3] - 0.2) < 0.03, '试管玻璃透明度 0.2')
    assert.ok(Math.abs(glass.min[1] + 1.2) < 1e-3 && Math.abs(glass.max[1] - 1.2) < 2e-3, '试管竖直占满 2.4 高')
    const b = boundsExpect['che-002']
    assert.ok((b.max[1] - b.min[1]) > (b.max[0] - b.min[0]) * 2.5, '圆底试管竖向细长')
    assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-4 && Math.abs(b.min[2] + b.max[2]) < 1e-4, '试管左右/前后居中')
    const liquidMat = json.materials[liquid.mat]
    assert.equal(liquidMat.alphaMode, 'BLEND')
    assert.ok(Math.abs(liquidMat.pbrMetallicRoughness.baseColorFactor[3] - 0.72) < 0.04, '蓝色液体透明度 0.72')
    assert.ok(liquid.min[0] >= glass.min[0] && liquid.max[0] <= glass.max[0] && liquid.min[2] >= glass.min[2] && liquid.max[2] <= glass.max[2], '液体不穿出管壁')
    assert.ok(liquid.min[1] > glass.min[1] && liquid.max[1] < 0, '液体位于圆底玻璃内')
    assert.ok(Math.abs(meniscus.min[1] - liquid.max[1]) < 0.03 && meniscus.max[1] > meniscus.min[1], '弯月面位于液面顶部')
    assert.equal(json.materials[meniscus.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.equal(json.materials[bubbles.mat].alphaMode, 'BLEND')
    assert.ok(bubbles.min[0] >= liquid.min[0] && bubbles.max[0] <= liquid.max[0] && bubbles.min[2] >= liquid.min[2] && bubbles.max[2] <= liquid.max[2], '气泡在液体内部')
    assert.ok(bubbles.min[1] >= liquid.min[1] && bubbles.max[1] <= liquid.max[1], '气泡位于液体内高度范围')
    assert.ok(lip.max[1] >= 1.19 && lip.max[0] <= glass.max[0] + 0.005, '管口唇环在顶部且不超出外径')
  }
  // che-003 烧瓶：锥形瓶平底接地，玻璃 0.2 + 绿色液体 0.76 + 气泡 0.62，全部在瓶内
  {
    const json = loaded['che-003']
    const glass = meshBox(json, json.meshes[0])
    const liquid = meshBox(json, json.meshes[2])
    const bubbles = meshBox(json, json.meshes[3])
    const glassMat = json.materials[glass.mat]
    const liquidMat = json.materials[liquid.mat]
    assert.equal(glassMat.alphaMode, 'BLEND')
    assert.equal(glassMat.doubleSided, true)
    assert.ok(Math.abs(glassMat.pbrMetallicRoughness.baseColorFactor[3] - 0.2) < 0.03)
    assert.ok(Math.abs(glass.min[1] + 1.2) < 1e-3, '锥形瓶平底接地 minY=-1.2')
    assert.equal(liquidMat.alphaMode, 'BLEND')
    assert.ok(Math.abs(liquidMat.pbrMetallicRoughness.baseColorFactor[3] - 0.76) < 0.04, '绿色液体透明度 0.76')
    assert.ok(liquid.min[0] > glass.min[0] && liquid.max[0] < glass.max[0] && liquid.min[2] > glass.min[2] && liquid.max[2] < glass.max[2], '液体在瓶壁内')
    assert.ok(liquid.min[1] > glass.min[1] && liquid.max[1] < 0, '液体在瓶底上方、液面低于瓶颈')
    assert.ok(bubbles.min[0] >= liquid.min[0] && bubbles.max[0] <= liquid.max[0] && bubbles.min[2] >= liquid.min[2] && bubbles.max[2] <= liquid.max[2], '气泡在液体范围内')
    assert.ok(bubbles.min[1] >= liquid.min[1] && bubbles.max[1] <= liquid.max[1], '气泡高度在液面以下')
    assert.equal(json.materials[bubbles.mat].alphaMode, 'BLEND')
    const b = boundsExpect['che-003']
    assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-4 && Math.abs(b.min[2] + b.max[2]) < 1e-4, '烧瓶居中')
  }
  // che-004 明矾晶体：5 枚八面体（3+2）冰蓝透明晶面嵌在基质石上，基质石最低点接地
  {
    const json = loaded['che-004']
    const matrix = meshBox(json, json.meshes[0])
    const crystalA = meshBox(json, json.meshes[1])
    const crystalB = meshBox(json, json.meshes[2])
    assert.ok(Math.abs(matrix.min[1] - boundsExpect['che-004'].min[1]) < 1e-3, '基质最低石面接地')
    assert.equal(json.materials[matrix.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    for (const [b, idx] of [[crystalA, 1], [crystalB, 2]]) {
      const mat = json.materials[b.mat]
      assert.equal(mat.alphaMode, 'BLEND', `晶面 ${idx} 透明`)
      assert.ok(mat.pbrMetallicRoughness.baseColorFactor[3] <= 0.9 && mat.pbrMetallicRoughness.baseColorFactor[3] >= 0.75, `晶面透明度 ${mat.pbrMetallicRoughness.baseColorFactor[3]}`)
      const c = mat.pbrMetallicRoughness.baseColorFactor
      assert.ok(c[2] > c[0] && c[1] > c[0], '晶面应为冰蓝（蓝绿 > 红）')
      assert.ok(b.min[1] < matrix.max[1] - 0.1, `晶簇底部嵌入基质石，不悬空 ${b.min[1]} vs ${matrix.max[1]}`)
      assert.ok(b.max[1] > matrix.max[1] + 0.5, '晶簇穿出基质向上生长')
    }
    assert.equal(meshTris(json, json.meshes[1]), 24, '3 枚八面体 ×8 面')
    assert.equal(meshTris(json, json.meshes[2]), 16, '2 枚八面体 ×8 面')
    assert.equal(meshTris(json, json.meshes[0]) + meshTris(json, json.meshes[1]) + meshTris(json, json.meshes[2]), 220)
    assert.ok((crystalA.max[1] - crystalA.min[1]) >= (crystalA.max[2] - crystalA.min[2]), '主晶簇竖向生长')
    assert.ok(crystalB.max[1] > matrix.max[1] + 0.5)
  }
  // che-005 pH 试纸：竖向单条薄片，pH 标签（唯一 512×256 贴图）在顶部、六块通用色阶等距排列，无数值标签
  {
    const json = loaded['che-005']
    const paper = meshBox(json, json.meshes[0])
    const label = meshBox(json, json.meshes[2])
    const b = boundsExpect['che-005']
    assert.ok((b.max[1] - b.min[1]) > (b.max[0] - b.min[0]) * 3, 'pH 试纸竖向长条')
    assert.ok((b.max[2] - b.min[2]) < 0.13 && (b.max[0] - b.min[0]) < 0.75, '单条薄试纸')
    assert.equal(imageInfo['che-005'].length, 1)
    const texturedMats = json.materials.filter((m) => m.pbrMetallicRoughness?.baseColorTexture?.index !== undefined)
    assert.equal(texturedMats.length, 1, '仅 pH 标签使用贴图，无额外数值/判定文案')
    assert.equal(texturedMats[0].pbrMetallicRoughness.baseColorTexture.index, 0)
    assert.equal(texturedMats[0].alphaMode, 'BLEND')
    assert.equal(texturedMats[0].doubleSided, true)
    const labelAspect = (label.max[0] - label.min[0]) / (label.max[1] - label.min[1])
    assert.ok(Math.abs(labelAspect - 2) / 2 < 0.06, `pH 标签贴面比例 ${labelAspect}`)
    assert.ok(label.min[2] >= paper.max[2] - 0.01 && label.min[1] > 0.6, 'pH 标签贴在正面上部')
    let prevMin = Infinity
    const colors = new Set()
    for (let i = 3; i <= 8; i += 1) {
      const swatch = meshBox(json, json.meshes[i])
      const mat = json.materials[swatch.mat]
      assert.equal(mat.alphaMode || 'OPAQUE', 'OPAQUE')
      assert.equal(mat.pbrMetallicRoughness?.baseColorTexture, undefined, `色阶 ${i - 2} 不应带文字贴图`)
      assert.ok(swatch.min[2] >= paper.max[2] - 0.01, `色阶 ${i - 2} 在试纸正面`)
      assert.ok(swatch.max[1] <= prevMin + 0.01, `色阶 ${i - 2} 自上而下不重叠`)
      prevMin = swatch.min[1]
      const c = mat.pbrMetallicRoughness.baseColorFactor.slice(0, 3).map((v) => Math.round(v * 100)).join(',')
      colors.add(c)
    }
    assert.equal(colors.size, 6, '六块通用色阶颜色互不相同')
    // 除 pH 标签外无第二个贴图平面（无数字/酸性碱性判定）
    assert.equal(json.meshes.filter((mesh) => mesh.primitives.some((p) => json.materials[p.material].pbrMetallicRoughness?.baseColorTexture?.index !== undefined)).length, 1)
  }
  // che-006 酒精灯：玻璃 0.2 + 液体 0.72，灯体接地、火焰静态自发光连接灯芯、灯帽在右侧并落地
  {
    const json = loaded['che-006']
    const glass = meshBox(json, json.meshes[0])
    const liquid = meshBox(json, json.meshes[1])
    const metal = meshBox(json, json.meshes[2])
    const dark = meshBox(json, json.meshes[3])
    const wick = meshBox(json, json.meshes[4])
    const flameOuter = meshBox(json, json.meshes[5])
    const flameInner = meshBox(json, json.meshes[6])
    assert.equal(json.materials[glass.mat].alphaMode, 'BLEND')
    assert.equal(json.materials[glass.mat].doubleSided, true)
    assert.ok(Math.abs(json.materials[glass.mat].pbrMetallicRoughness.baseColorFactor[3] - 0.2) < 0.03)
    assert.ok(Math.abs(glass.min[1] + 1.2) < 1e-3, '灯体玻璃底部接地 minY=-1.2')
    assert.equal(json.materials[liquid.mat].alphaMode, 'BLEND')
    assert.ok(Math.abs(liquid.min[1] - glass.min[1]) > 0.02 && liquid.min[1] > glass.min[1], '液体在灯体内底部上方')
    assert.ok(liquid.min[0] >= glass.min[0] && liquid.max[0] <= glass.max[0] && liquid.min[2] >= glass.min[2] && liquid.max[2] <= glass.max[2], '液体不穿出灯壁')
    const lampCenter = (glass.min[0] + glass.max[0]) / 2
    const wickCenter = (wick.min[0] + wick.max[0]) / 2
    assert.ok(Math.abs(wickCenter - lampCenter) < 0.06, '灯芯居中插在灯口')
    assert.ok(wick.min[1] <= glass.max[1] + 0.02 && wick.max[1] > glass.max[1], '灯芯下端伸入灯口')
    assert.ok(flameOuter.min[1] <= wick.max[1] + 0.02 && flameOuter.max[1] >= 1.19, '火焰底部连接灯芯、顶部到安全区顶')
    assert.ok(flameInner.min[0] >= flameOuter.min[0] - 0.01 && flameInner.max[0] <= flameOuter.max[0] + 0.01, '内焰在外焰内部')
    assert.equal(json.materials[flameOuter.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.equal(json.materials[flameInner.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.ok(Array.isArray(json.materials[flameOuter.mat].emissiveFactor) && json.materials[flameOuter.mat].emissiveFactor.some((v) => v > 0.05), '外焰自发光')
    assert.ok(Array.isArray(json.materials[flameInner.mat].emissiveFactor) && json.materials[flameInner.mat].emissiveFactor.some((v) => v > 0.05), '内焰自发光')
    assert.equal(json.extensions?.KHR_lights_punctual, undefined, '静态火焰不带动态光源')
    // 灯帽在右侧、开口朝下、底部触地
    assert.ok(dark.max[0] > glass.max[0] + 0.25, '灯帽位于灯体右侧')
    const capMinX = glass.max[0] + 0.05
    assert.ok(metal.max[0] > capMinX || dark.max[0] > capMinX, '灯帽横向伸出')
    assert.ok(Math.abs(dark.min[1] + 1.2) < 1e-3, '灯帽底部接地 minY=-1.2')
    assert.ok(dark.max[1] < wick.min[1], '灯帽高度低于灯芯/火焰')
    assert.equal(json.materials[dark.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.ok(glass.min[0] < -0.7 && glass.max[0] < 0.5, '灯体主体居中偏左（整体含右侧灯帽居中）')
  }
  // che-007 火柴：封闭盒 + 4 根平放盒顶 + 1 根斜靠前侧，全部未点燃不透
  {
    const json = loaded['che-007']
    const boxBody = meshBox(json, json.meshes[0])
    const lid = meshBox(json, json.meshes[1])
    const striker = meshBox(json, json.meshes[2])
    const wood = meshBox(json, json.meshes[3])
    const heads = meshBox(json, json.meshes[4])
    assert.equal((json.materials || []).every((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE'), true)
    assert.equal((json.materials || []).every((m) => !m.pbrMetallicRoughness?.baseColorTexture), true)
    assert.ok(lid.max[1] >= boxBody.max[1] + 0.09, '盒盖封闭在盒体顶部')
    assert.ok(lid.max[0] >= boxBody.max[0] - 0.01 && lid.min[0] <= boxBody.min[0] + 0.01 && lid.max[2] >= boxBody.max[2] && lid.min[2] <= boxBody.min[2], '盒盖覆盖封闭盒体')
    assert.ok(striker.min[2] > lid.max[2] - 0.04 && striker.min[2] > 0.1, '擦火条在盒前侧面')
    assert.ok(heads.min[1] >= lid.max[1] - 0.04, `平放火柴头不得穿过封闭盒盖 heads.minY=${heads.min[1]} lid.maxY=${lid.max[1]}`)
    assert.ok(heads.max[1] > lid.max[1] + 0.6, '斜靠火柴头高于盒盖')
    assert.ok(wood.min[1] > boxBody.min[1] + 0.02, '火柴杆不穿出盒底')
    assert.ok(wood.max[0] > boxBody.max[0] + 0.3 && wood.max[2] > lid.max[2] + 0.05, '斜靠火柴在盒体前侧外，不穿入封闭盒盖')
    assert.ok(heads.max[0] > boxBody.max[0] + 0.3, '斜靠火柴头在盒外上方')
    assert.equal(json.extensions?.KHR_lights_punctual, undefined)
  }
  // che-008 活性炭：三块多孔碳体整体展示，深色孔点在正面，均为不透明实体
  {
    const json = loaded['che-008']
    const piecesA = meshBox(json, json.meshes[0])
    const pores = meshBox(json, json.meshes[1])
    const piecesB = meshBox(json, json.meshes[2])
    assert.equal((json.materials || []).every((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE'), true)
    assert.equal((json.materials || []).every((m) => !m.pbrMetallicRoughness?.baseColorTexture), true)
    assert.ok(pores.min[2] > 0.3, '深色孔点在碳体正面 +Z')
    assert.ok(pores.min[0] >= boundsExpect['che-008'].min[0] && pores.max[0] <= boundsExpect['che-008'].max[0] && pores.min[1] >= boundsExpect['che-008'].min[1] && pores.max[1] <= boundsExpect['che-008'].max[1], '孔点在碳体轮廓内')
    const poreColor = json.materials[pores.mat].pbrMetallicRoughness.baseColorFactor
    const pieceColor = json.materials[piecesA.mat].pbrMetallicRoughness.baseColorFactor
    assert.ok(poreColor[0] + poreColor[1] + poreColor[2] < pieceColor[0] + pieceColor[1] + pieceColor[2], '孔点比碳体更深')
    assert.ok(piecesB.min[2] < 0.3, '碳体有厚度')
  }
  // che-009 比色卡：正面 +Z，仅标题 512×256 贴图，6 块色样 + 空白圆 + 填写线均无文字/数值
  {
    const json = loaded['che-009']
    const cardBack = meshBox(json, json.meshes[0])
    const cardFace = meshBox(json, json.meshes[1])
    const title = meshBox(json, json.meshes[2])
    const blankCircle = meshBox(json, json.meshes[9])
    const writeLine = meshBox(json, json.meshes[10])
    const b = boundsExpect['che-009']
    assert.ok((b.max[1] - b.min[1]) > (b.max[0] - b.min[0]) && (b.max[2] - b.min[2]) < 0.25, '比色卡竖向薄板')
    assert.ok(Math.abs(cardBack.min[2] + 0.12) < 0.01 && cardBack.max[2] >= 0.11, '卡框正面朝 +Z')
    const texturedMats = json.materials.filter((m) => m.pbrMetallicRoughness?.baseColorTexture?.index !== undefined)
    assert.equal(texturedMats.length, 1, '仅标题使用贴图，空白圆/填写线无数值或文字贴图')
    assert.equal(texturedMats[0].alphaMode, 'BLEND')
    assert.equal(texturedMats[0].doubleSided, true)
    assert.ok(title.max[1] > 1.0 && title.min[0] < -0.6, '「比色卡」标题在卡片上部')
    assert.ok(title.min[2] > cardFace.max[2] - 0.01, '标题位于卡面正面')
    assert.equal(imageInfo['che-009'][0].width, 512)
    assert.equal(imageInfo['che-009'][0].height, 256)
    // 六块通用色样 2 列 × 3 行
    const swatches = []
    for (let i = 3; i <= 8; i += 1) {
      const s = meshBox(json, json.meshes[i])
      const mat = json.materials[s.mat]
      assert.equal(mat.alphaMode || 'OPAQUE', 'OPAQUE')
      assert.equal(mat.pbrMetallicRoughness?.baseColorTexture, undefined)
      assert.ok(s.min[2] > cardFace.max[2] - 0.01, '色样在卡面正面')
      swatches.push({ ...s, color: mat.pbrMetallicRoughness.baseColorFactor.slice(0, 3).map((v) => Math.round(v * 100)).join(',') })
    }
    assert.equal(new Set(swatches.map((s) => s.color)).size, 6, '六块色样颜色互不相同')
    const leftCol = swatches.filter((s) => s.max[0] < -0.15)
    const rightCol = swatches.filter((s) => s.min[0] > -0.15)
    assert.equal(leftCol.length, 3)
    assert.equal(rightCol.length, 3)
    const rows = [...new Set(swatches.map((s) => Math.round(s.min[1] * 100)))].sort((a, b2) => b2 - a)
    assert.equal(rows.length, 3, '色样分三行')
    // 空白比对圆：白色无贴图、圆形（x/y 等宽）
    const circle = json.materials[blankCircle.mat]
    assert.equal(circle.pbrMetallicRoughness?.baseColorTexture, undefined, '空白圆不带贴图')
    const w = blankCircle.max[0] - blankCircle.min[0]
    const h = blankCircle.max[1] - blankCircle.min[1]
    assert.ok(Math.abs(w - h) < 0.03, `空白比对圆应为正圆 ${w}×${h}`)
    assert.ok(blankCircle.min[2] > cardFace.max[2] - 0.01, '空白圆在卡面正面')
    const c = circle.pbrMetallicRoughness.baseColorFactor
    assert.ok(c[0] > 0.8 && c[1] > 0.8 && c[2] > 0.8, '空白比对圆为白色未填写')
    assert.ok(writeLine.min[2] > cardFace.max[2] - 0.01 && writeLine.max[1] < -0.6, '空白填写线在卡片下部')
    assert.equal(json.materials[writeLine.mat].pbrMetallicRoughness?.baseColorTexture, undefined)
  }
  // che-010 矿石标本：围岩 + 三处六边形包裹体切面朝 +Z，扁平六边棱柱不竖立
  {
    const json = loaded['che-010']
    const host = meshBox(json, json.meshes[0])
    assert.equal((json.materials || []).every((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE'), true)
    assert.equal((json.materials || []).every((m) => !m.pbrMetallicRoughness?.baseColorTexture), true)
    assert.equal((json.materials || []).every((m) => !m.emissiveFactor || !m.emissiveFactor.some((v) => v > 0.01)), true, '无稀有度光效/自发光')
    assert.ok(Math.abs(host.min[1] - boundsExpect['che-010'].min[1]) < 1e-3, '围岩最低点接地')
    const colors = new Set()
    for (let i = 2; i <= 4; i += 1) {
      const m = meshBox(json, json.meshes[i])
      const w = m.max[0] - m.min[0]
      const h = m.max[1] - m.min[1]
      const d = m.max[2] - m.min[2]
      assert.ok(d < w * 0.75 && d < h * 0.75, `包裹体 ${i - 1} 六边形切面应朝向 +Z（薄于宽高）w=${w} h=${h} d=${d}`)
      assert.ok(m.min[2] > 0.3, `包裹体 ${i - 1} 位于围岩正面`)
      assert.ok(m.min[0] >= host.min[0] && m.max[0] <= host.max[0] && m.min[1] >= host.min[1] && m.max[1] <= host.max[1], `包裹体 ${i - 1} 不超出围岩轮廓`)
      colors.add(json.materials[m.mat].pbrMetallicRoughness.baseColorFactor.slice(0, 3).map((v) => Math.round(v * 100)).join(','))
    }
    assert.equal(colors.size, 3, '三处包裹体颜色各不相同')
    assert.ok(meshBox(json, json.meshes[1]).min[2] < 0.4, '深色围岩块在主体底部/侧面')
  }
})

test('B10 特殊件几何：电解/蒸馏/过滤透明接地、分子模型与天平对称、试剂瓶/燃烧匙/周期表/侯氏制碱/炼金瓶贴图与投影安全区', () => {
  const boundsExpect = {
    'che-011': { min: [-1.2, -1.01786, -0.68036], max: [1.2, 1.01786, 0.68036] },
    'che-012': { min: [-0.89553, -1.2, -0.6216], max: [0.89553, 1.2, 0.6216] },
    'che-013': { min: [-1.2, -1.01597, -0.49916], max: [1.2, 1.01597, 0.49916] },
    'che-014': { min: [-1.2, -0.92903, -0.4977], max: [1.2, 0.92903, 0.4977] },
    'che-015': { min: [-0.576, -1.2, -0.58278], max: [0.576, 1.2, 0.58278] },
    'che-016': { min: [-1.07747, -1.19386, -0.35817], max: [1.08136, 1.2, 0.35817] },
    'che-017': { min: [-0.89423, -1.2, -0.70615], max: [0.89423, 1.2, 0.70615] },
    'che-018': { min: [-1.2, -1.15361, -0.28454], max: [1.2, 1.15361, 0.28454] },
    'che-019': { min: [-1.11111, -1.2, -0.67778], max: [1.11111, 1.2, 0.67778] },
    'che-020': { min: [-0.69844, -1.19461, -0.69844], max: [0.69844, 1.2, 0.69844] }
  }
  const expectedBlend = { 'che-011': 0, 'che-012': 4, 'che-013': 4, 'che-014': 0, 'che-015': 2, 'che-016': 0, 'che-017': 3, 'che-018': 1, 'che-019': 1, 'che-020': 2 }
  const expectedMeshes = { 'che-011': 7, 'che-012': 8, 'che-013': 6, 'che-014': 5, 'che-015': 6, 'che-016': 5, 'che-017': 6, 'che-018': 4, 'che-019': 9, 'che-020': 4 }
  const expectedImages = { 'che-012': [[512, 160]], 'che-018': [[512, 384]], 'che-019': [[512, 128]] }
  const finiteArr = (v) => Array.isArray(v) && v.every(Number.isFinite)
  const ndcMax = (bounds, camera) => {
    const pose = computeCameraPose(camera, 1)
    const [px, py, pz] = pose.position
    const [tx, ty, tz] = pose.target
    const f0 = [tx - px, ty - py, tz - pz]
    const fl = Math.hypot(...f0)
    const f = f0.map((v) => v / fl)
    const r0 = [-f[2], 0, f[0]]
    const rl = Math.hypot(...r0)
    const r = r0.map((v) => v / rl)
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    const tanHalf = Math.tan((pose.fov * Math.PI / 180) / 2)
    let mx = 0
    let my = 0
    for (const x of [bounds.min[0], bounds.max[0]]) for (const y of [bounds.min[1], bounds.max[1]]) for (const z of [bounds.min[2], bounds.max[2]]) {
      const rel = [x - px, y - py, z - pz]
      const cz = rel[0] * f[0] + rel[1] * f[1] + rel[2] * f[2]
      assert.ok(cz > 0.1)
      mx = Math.max(mx, Math.abs((rel[0] * r[0] + rel[1] * r[1] + rel[2] * r[2]) / (cz * tanHalf)))
      my = Math.max(my, Math.abs((rel[0] * u[0] + rel[1] * u[1] + rel[2] * u[2]) / (cz * tanHalf)))
    }
    return { mx, my }
  }
  const meshBox = (json, mesh) => {
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const p of mesh.primitives) {
      const acc = json.accessors[p.attributes.POSITION]
      for (let i = 0; i < 3; i += 1) {
        min[i] = Math.min(min[i], acc.min[i])
        max[i] = Math.max(max[i], acc.max[i])
      }
    }
    return { min, max, mat: mesh.primitives[0].material }
  }
  const meshTris = (json, mesh) => mesh.primitives.reduce((sum, p) => {
    const acc = json.accessors[p.indices !== undefined ? p.indices : p.attributes.POSITION]
    return sum + acc.count / 3
  }, 0)
  const colorOf = (json, box) => json.materials[box.mat].pbrMetallicRoughness.baseColorFactor
  const colorKey = (json, box) => colorOf(json, box).slice(0, 3).map((v) => Math.round(v * 100)).join(',')
  const assertWithin = (inner, outer, label, tol = 0.01) => {
    for (let i = 0; i < 3; i += 1) {
      assert.ok(inner.min[i] >= outer.min[i] - tol, `${label} min[${i}] ${inner.min[i]} < ${outer.min[i]}`)
      assert.ok(inner.max[i] <= outer.max[i] + tol, `${label} max[${i}] ${inner.max[i]} > ${outer.max[i]}`)
    }
  }
  const loaded = {}
  const imageInfo = {}
  for (const [id, expected] of Object.entries(boundsExpect)) {
    const glbFile = path.join(STATIC_ROOT, OBJECT_3D_MAP[id].glb)
    const glb = glbStats(glbFile)
    const json = glb.json
    loaded[id] = json
    const raw = fs.readFileSync(glbFile)
    const jsonLength = raw.readUInt32LE(12)
    const allNodesFinite = (json.nodes || []).every((node) => ['matrix', 'translation', 'rotation', 'scale'].every((key) => node[key] == null || finiteArr(node[key])))
    assert.equal(allNodesFinite, true, `${id} 节点存在非有限值`)
    const rootNode = json.nodes.find((node) => node.name === id)
    assert.ok(rootNode, `${id} 根节点`)
    assert.equal(rootNode.extras.up, '+Y', `${id} up`)
    assert.equal(rootNode.extras.front, '+Z', `${id} front`)
    assert.equal(rootNode.extras.collectibleId, id, `${id} collectibleId`)
    assert.equal(rootNode.extras.batch, '2026-12-b10', `${id} batch`)
    assert.equal(rootNode.rotation, undefined, `${id} 根节点不应有残留旋转`)
    assert.equal(rootNode.scale, undefined, `${id} 根节点不应有残留缩放`)
    assert.equal(rootNode.matrix, undefined, `${id} 根节点不应有残留矩阵`)
    assert.equal(json.animations, undefined, `${id} 不应含自动动画`)
    assert.equal(json.meshes.length, expectedMeshes[id], `${id} mesh 数`)
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const mesh of json.meshes) {
      for (const p of mesh.primitives) {
        const acc = json.accessors[p.attributes.POSITION]
        assert.ok(finiteArr(acc.min) && finiteArr(acc.max), `${id} POSITION 非有限`)
        for (let i = 0; i < 3; i += 1) {
          min[i] = Math.min(min[i], acc.min[i])
          max[i] = Math.max(max[i], acc.max[i])
        }
      }
    }
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(min[i] - expected.min[i]) < 1e-3, `${id} min[${i}]=${min[i]}`)
      assert.ok(Math.abs(max[i] - expected.max[i]) < 1e-3, `${id} max[${i}]=${max[i]}`)
    }
    const blendCount = (json.materials || []).filter((m) => m.alphaMode === 'BLEND').length
    assert.equal(blendCount, expectedBlend[id] || 0, `${id} BLEND 材质数量`)
    const { mx, my } = ndcMax({ min, max }, OBJECT_3D_MAP[id].camera)
    assert.ok(mx <= 0.785 && my <= 0.785, `${id} 投影越界 ${mx}/${my}`)
    assert.ok(Math.max(mx, my) >= 0.65, `${id} 模型过小 ${mx}/${my}`)
    const wantImages = expectedImages[id] || []
    const gotImages = json.images || []
    assert.equal(gotImages.length, wantImages.length, `${id} 内嵌贴图数量`)
    const info = []
    for (const im of gotImages) {
      assert.equal(im.mimeType, 'image/png')
      const bv = json.bufferViews[im.bufferView]
      const binStart = 20 + jsonLength + 8
      const u8 = raw.subarray(binStart + (bv.byteOffset || 0), binStart + (bv.byteOffset || 0) + bv.byteLength)
      assert.equal(u8[0], 0x89)
      const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
      info.push({ width: dv.getUint32(16), height: dv.getUint32(20), bytes: bv.byteLength })
    }
    info.forEach((entry, i) => {
      assert.equal(entry.width, wantImages[i][0], `${id} image${i} 宽`)
      assert.equal(entry.height, wantImages[i][1], `${id} image${i} 高`)
      assert.ok(entry.bytes > 4000, `${id} image${i} 不应为空白`)
    })
    imageInfo[id] = info
  }
  // che-011 分子模型：5 个彩色球体 + 深色中心/键 + 灰绿连接件，全部不透明无贴图，左右居中
  {
    const json = loaded['che-011']
    assert.equal((json.materials || []).every((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE'), true)
    assert.equal((json.materials || []).every((m) => !m.pbrMetallicRoughness?.baseColorTexture), true)
    const ballColors = new Set()
    for (let i = 1; i <= 5; i += 1) {
      assert.equal(meshTris(json, json.meshes[i]), 360, `球体 ${i} 360 面`)
      ballColors.add(colorKey(json, meshBox(json, json.meshes[i])))
    }
    assert.equal(ballColors.size, 5, '五个球颜色互不相同')
    assert.equal(meshTris(json, json.meshes[0]), 192)
    assert.equal(meshTris(json, json.meshes[6]), 288)
    const center = meshBox(json, json.meshes[0])
    const centerColor = colorOf(json, center)
    assert.ok(centerColor[0] + centerColor[1] + centerColor[2] < 0.4, '中心/键为深色')
    const b = boundsExpect['che-011']
    assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-3 && Math.abs(b.min[1] + b.max[1]) < 1e-3 && Math.abs(b.min[2] + b.max[2]) < 1e-3, '分子模型三轴居中')
  }
  // che-012 电解装置：框架接地、玻璃 0.22 / 液体 0.48 / 液面淡蓝 0.52、电极左右对称、顶部 DC 贴面 512×160 比例吻合
  {
    const json = loaded['che-012']
    const frame = meshBox(json, json.meshes[0])
    const glass = meshBox(json, json.meshes[1])
    const liquid = meshBox(json, json.meshes[2])
    const cathode = meshBox(json, json.meshes[3])
    const top = meshBox(json, json.meshes[4])
    const surface = meshBox(json, json.meshes[5])
    const anode = meshBox(json, json.meshes[6])
    const label = meshBox(json, json.meshes[7])
    assert.ok(Math.abs(frame.min[1] + 1.2) < 1e-3, '电解槽框架底部接地 minY=-1.2')
    assert.equal(json.materials[glass.mat].alphaMode, 'BLEND')
    assert.equal(json.materials[glass.mat].doubleSided, true)
    assert.ok(Math.abs(colorOf(json, glass)[3] - 0.22) < 0.03, '容器玻璃透明度 0.22')
    assert.equal(json.materials[liquid.mat].alphaMode, 'BLEND')
    assert.ok(Math.abs(colorOf(json, liquid)[3] - 0.48) < 0.04, '电解液透明度 0.48')
    assert.ok(Math.abs(glass.min[1] - liquid.min[1]) > 0.02 && liquid.min[1] > glass.min[1], '液体位于槽底上方')
    assertWithin(liquid, glass, '电解液不穿出玻璃槽')
    assert.ok(surface.min[0] >= glass.min[0] && surface.max[0] <= glass.max[0] && surface.min[2] >= glass.min[2] && surface.max[2] <= glass.max[2], '液面淡蓝层在玻璃槽内')
    assert.ok(Math.abs(surface.min[1] - liquid.max[1]) < 0.01, '淡蓝层贴合液面')
    assert.equal(json.materials[surface.mat].alphaMode, 'BLEND')
    assert.ok(Math.abs(colorOf(json, surface)[3] - 0.52) < 0.04, '液面淡蓝透明度 0.52')
    // 左右电极镜像对称（x 中心 ±0.453、同宽同高）
    assert.ok(Math.abs(cathode.max[0] + anode.min[0]) < 1e-3 && Math.abs(cathode.min[0] + anode.max[0]) < 1e-3, '两电极 x 镜像')
    assert.ok(Math.abs(cathode.min[1] - anode.min[1]) < 1e-3 && Math.abs(cathode.max[1] - anode.max[1]) < 1e-3, '两电极同高')
    assert.ok(cathode.max[0] < 0 && anode.min[0] > 0, '两电极分列左右')
    for (const [box, name] of [[cathode, '阴极'], [anode, '阳极']]) {
      assert.ok(box.min[1] < liquid.max[1] && box.min[1] > liquid.min[1] && box.max[1] > liquid.max[1], `${name}下端浸入电解液且不触槽底`)
      assert.ok(box.min[1] > frame.min[1] && box.max[1] < top.max[1], `${name}在框架内`)
    }
    assert.ok(top.min[1] <= frame.max[1] && top.max[1] >= 1.2 - 1e-3, '顶部横梁在框架上方')
    // 顶部 DC 贴面：单张 512×160，贴面比例 3.19 与 512/160=3.2 一致，双面 BLEND 位于正面
    const texturedMats = json.materials.filter((m) => m.pbrMetallicRoughness?.baseColorTexture?.index !== undefined)
    assert.equal(texturedMats.length, 1, '仅顶部 DC 标签使用贴图')
    assert.equal(texturedMats[0].alphaMode, 'BLEND')
    assert.equal(texturedMats[0].doubleSided, true)
    assert.equal(texturedMats[0].pbrMetallicRoughness.baseColorTexture.index, 0)
    const labelAspect = (label.max[0] - label.min[0]) / (label.max[1] - label.min[1])
    assert.ok(Math.abs(labelAspect - (512 / 160)) / (512 / 160) < 0.05, `DC 标签贴面比例 ${labelAspect} 应接近 3.2`)
    assert.ok(Math.abs(label.min[2] - label.max[2]) < 1e-4 && label.min[2] > frame.min[2] && label.max[1] <= 1.2, 'DC 标签为框架正面薄片且在安全区内')
  }
  // che-013 蒸馏装置：支架最低接地、玻璃 0.22 / 内管 0.52 / 左蓝液 0.72 / 右绿液 0.74，液体与内管均在玻璃内
  {
    const json = loaded['che-013']
    const stand = meshBox(json, json.meshes[0])
    const glass = meshBox(json, json.meshes[1])
    const blue = meshBox(json, json.meshes[2])
    const tube = meshBox(json, json.meshes[3])
    const clamp = meshBox(json, json.meshes[4])
    const green = meshBox(json, json.meshes[5])
    assert.ok(Math.abs(stand.min[1] - boundsExpect['che-013'].min[1]) < 1e-3, '支架底座接地')
    assert.equal(json.materials[stand.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.equal(json.materials[glass.mat].alphaMode, 'BLEND')
    assert.equal(json.materials[glass.mat].doubleSided, true)
    assert.ok(Math.abs(colorOf(json, glass)[3] - 0.22) < 0.03, '玻璃透明度 0.22')
    assert.ok(glass.min[1] > stand.min[1] + 0.05, '玻璃器皿架在底座上方')
    for (const [box, name, alpha] of [[blue, '左侧圆底烧瓶液体', 0.72], [tube, '冷凝内管', 0.52], [green, '右侧接收瓶液体', 0.74]]) {
      assert.equal(json.materials[box.mat].alphaMode, 'BLEND', `${name} BLEND`)
      assert.ok(Math.abs(colorOf(json, box)[3] - alpha) < 0.04, `${name} 透明度 ${alpha}`)
      assertWithin(box, glass, `${name}在玻璃包络内`)
    }
    assert.ok(blue.max[0] < 0, '蓝色液体在左侧烧瓶')
    assert.ok(green.min[0] > 0.6, '绿色液体在右侧接收瓶')
    assert.ok(green.max[1] < 0 && blue.max[1] < 0, '两侧液体均低于瓶口')
    assert.equal(json.materials[clamp.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.ok(clamp.min[0] >= stand.min[0] && clamp.max[0] <= stand.max[0] && clamp.min[2] >= stand.min[2] && clamp.max[2] <= stand.max[2], '夹具在支架范围内连接')
    assert.equal((json.materials || []).every((m) => !m.pbrMetallicRoughness?.baseColorTexture), true, '蒸馏装置无文字贴图')
  }
  // che-014 天平砝码：全 OPAQUE 无贴图、底座接地、金色横梁左右对称伸出底座、砝码/立柱在底座上方
  {
    const json = loaded['che-014']
    const base = meshBox(json, json.meshes[0])
    const weightsA = meshBox(json, json.meshes[1])
    const weightsB = meshBox(json, json.meshes[2])
    const beam = meshBox(json, json.meshes[3])
    const column = meshBox(json, json.meshes[4])
    assert.equal((json.materials || []).every((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE'), true)
    assert.equal((json.materials || []).every((m) => !m.pbrMetallicRoughness?.baseColorTexture), true)
    assert.equal((json.materials || []).every((m) => !m.emissiveFactor || !m.emissiveFactor.some((v) => v > 0.01)), true, '无自发光')
    assert.ok(Math.abs(base.min[1] - boundsExpect['che-014'].min[1]) < 1e-3, '天平底座接地')
    assert.ok(Math.abs(beam.min[0] + beam.max[0]) < 1e-3 && Math.abs(beam.max[0] - 1.2) < 1e-3, '金色横梁/托盘左右对称到安全区边缘')
    assert.ok(beam.min[0] < base.min[0] && beam.max[0] > base.max[0], '横梁向底座两侧伸出')
    assert.ok(beam.min[1] >= base.max[1], '横梁位于底座上方')
    const beamColor = colorOf(json, beam)
    assert.ok(beamColor[0] > beamColor[1] && beamColor[1] > beamColor[2], '横梁为金色（R>G>B）')
    for (const [box, name] of [[weightsA, '木质砝码组'], [weightsB, '灰色砝码组']]) {
      assert.ok(box.min[1] >= base.max[1] - 1e-3, `${name}落在底座顶面上`)
      assert.ok(box.min[0] >= base.min[0] && box.max[0] <= base.max[0], `${name}不超出底座横向范围`)
    }
    assert.ok(Math.abs(weightsA.min[0] + weightsA.max[0]) < 0.04, '木质砝码组左右对称')
    assert.ok(weightsB.min[0] > weightsA.min[0] && weightsB.max[0] < weightsA.max[0] && weightsB.min[2] < weightsA.max[2], '灰色砝码组位于木质砝码组内侧前方')
    assert.notEqual(colorKey(json, weightsA), colorKey(json, weightsB), '两组砝码颜色不同')
    assert.ok(column.min[1] >= base.min[1] && column.min[1] < beam.min[1], '立柱从底座向上支撑横梁')
    assert.ok(column.min[0] >= base.min[0] && column.max[0] <= base.max[0], '立柱在底座范围内')
  }
  // che-015 试剂瓶：琥珀瓶 0.78 接地 + 玻璃塞 0.52 + 深色颈环 + 米色标签在正面，线条无文字无贴图
  {
    const json = loaded['che-015']
    const bottle = meshBox(json, json.meshes[0])
    const stopper = meshBox(json, json.meshes[1])
    const collar = meshBox(json, json.meshes[2])
    const label = meshBox(json, json.meshes[3])
    const lineA = meshBox(json, json.meshes[4])
    const lineB = meshBox(json, json.meshes[5])
    assert.equal(json.materials[bottle.mat].alphaMode, 'BLEND')
    assert.ok(Math.abs(colorOf(json, bottle)[3] - 0.78) < 0.04, '琥珀瓶身透明度 0.78')
    assert.ok(Math.abs(bottle.min[1] + 1.2) < 1e-3, '瓶底接地 minY=-1.2')
    assert.equal(json.materials[stopper.mat].alphaMode, 'BLEND')
    assert.ok(Math.abs(colorOf(json, stopper)[3] - 0.52) < 0.04, '玻璃塞透明度 0.52')
    assert.ok(Math.abs(stopper.max[1] - 1.2) < 1e-3, '玻璃塞顶到安全区顶')
    assert.ok(stopper.min[0] > bottle.min[0] && stopper.max[0] < bottle.max[0], '玻璃塞窄于瓶身')
    assert.equal(json.materials[collar.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.ok(collar.max[1] > stopper.min[1] && collar.min[1] < bottle.max[1], '颈环连接瓶口与玻璃塞')
    assert.equal(json.materials[label.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.equal(json.materials[label.mat].pbrMetallicRoughness?.baseColorTexture, undefined, '标签无文字贴图')
    assert.ok(label.min[2] > 0.4 && label.min[2] >= bottle.max[2] - 0.05, '标签贴在瓶身正面 +Z')
    assert.ok(label.min[0] >= bottle.min[0] && label.max[0] <= bottle.max[0] && label.min[1] >= bottle.min[1] && label.max[1] <= bottle.max[1], '标签在瓶身轮廓内')
    assert.ok(label.min[1] < 0 && label.max[1] > 0, '标签居中跨瓶身中部')
    for (const [line, name] of [[lineA, '紫色线'], [lineB, '米棕线']]) {
      assert.equal(json.materials[line.mat].alphaMode || 'OPAQUE', 'OPAQUE')
      assert.equal(json.materials[line.mat].pbrMetallicRoughness?.baseColorTexture, undefined, `${name}无文字贴图`)
      assert.ok(line.min[2] >= label.max[2] - 0.01, `${name}在标签正面`)
      assert.ok(line.min[0] >= label.min[0] && line.max[0] <= label.max[0] && line.min[1] >= label.min[1] && line.max[1] <= label.max[1], `${name}在标签范围内`)
    }
    assert.notEqual(colorKey(json, lineA), colorKey(json, lineB), '两条装饰线颜色不同')
  }
  // che-016 燃烧匙：斜置金属杆连接木柄与勺托、勺碗/深色内凹在右上、无火焰无贴图
  {
    const json = loaded['che-016']
    const rod = meshBox(json, json.meshes[0])
    const handle = meshBox(json, json.meshes[1])
    const tray = meshBox(json, json.meshes[2])
    const bowl = meshBox(json, json.meshes[3])
    const inner = meshBox(json, json.meshes[4])
    assert.equal((json.materials || []).every((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE'), true)
    assert.equal((json.materials || []).every((m) => !m.pbrMetallicRoughness?.baseColorTexture), true)
    assert.equal((json.materials || []).every((m) => !m.emissiveFactor || !m.emissiveFactor.some((v) => v > 0.05)), true, '无火焰自发光')
    assert.ok(rod.max[0] - rod.min[0] > 1.2 && rod.max[1] - rod.min[1] > 0.9, '金属杆斜向贯穿画面')
    // 杆与木柄在左下重叠衔接
    assert.ok(handle.max[0] > rod.min[0] && handle.min[0] < rod.max[0] && handle.max[1] > rod.min[1] && handle.min[1] < rod.max[1], '木柄与金属杆连接')
    assert.ok(handle.min[1] < rod.min[1], '木柄位于杆尾左下')
    assert.ok(Math.abs(handle.min[1] - boundsExpect['che-016'].min[1]) < 1e-3, '木柄最低点接地')
    // 杆末端伸入勺托
    assert.ok(tray.min[0] > 0 && tray.min[1] > 0.9, '勺托位于右上')
    assert.ok(rod.max[0] >= tray.min[0] && rod.max[0] <= tray.max[0] && rod.max[1] >= tray.min[1] && rod.max[1] <= tray.max[1], '杆末端插入勺托范围')
    assert.ok(bowl.min[1] <= tray.max[1] + 0.01 && bowl.min[1] > tray.min[1], '勺碗叠在勺托上方')
    assert.ok(bowl.min[0] >= tray.min[0] - 0.05 && bowl.max[0] <= tray.max[0] + 0.05, '勺碗不超出勺托横向范围')
    assert.ok(inner.min[0] > bowl.min[0] && inner.max[0] < bowl.max[0] && inner.min[2] > bowl.min[2] && inner.max[2] < bowl.max[2], '深色内凹在勺碗内部')
    assert.ok(inner.max[1] > bowl.max[1] && Math.abs(inner.max[1] - 1.2) < 1e-3, '内凹上沿到安全区顶')
  }
  // che-017 过滤漏斗：底座接地、夹具横向连接立柱与漏斗、滤纸/漏斗在玻璃内、蓝色滤液在下方烧杯内
  {
    const json = loaded['che-017']
    const stand = meshBox(json, json.meshes[0])
    const clamp = meshBox(json, json.meshes[1])
    const glass = meshBox(json, json.meshes[2])
    const glassPart = meshBox(json, json.meshes[3])
    const funnel = meshBox(json, json.meshes[4])
    const liquid = meshBox(json, json.meshes[5])
    assert.ok(Math.abs(stand.min[1] + 1.2) < 1e-3 && Math.abs(stand.max[1] - 1.2) < 1e-3, '底座/立柱竖直接地占满安全区高度')
    assert.equal(json.materials[stand.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.ok(clamp.min[0] < 0 && clamp.max[0] > 0, '夹具横跨立柱与漏斗上方')
    assert.ok(clamp.min[0] >= stand.min[0] && clamp.max[0] <= stand.max[0], '夹具横向在底座范围内')
    assert.ok(clamp.min[1] <= funnel.max[1] + 0.02, '夹具与漏斗上部接触')
    assert.equal(json.materials[glass.mat].alphaMode, 'BLEND')
    assert.equal(json.materials[glass.mat].doubleSided, true)
    assert.ok(Math.abs(colorOf(json, glass)[3] - 0.22) < 0.03, '玻璃透明度 0.22')
    assert.ok(glass.min[1] > stand.min[1] + 0.05, '玻璃器皿由底座支撑')
    assert.equal(json.materials[glassPart.mat].alphaMode, 'BLEND')
    assert.ok(Math.abs(colorOf(json, glassPart)[3] - 0.52) < 0.04, '玻璃内件透明度 0.52')
    assert.equal(json.materials[funnel.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.ok(funnel.min[1] > 0, '漏斗/滤纸在上部')
    assertWithin(funnel, glass, '漏斗/滤纸在玻璃包络内')
    assert.equal(json.materials[liquid.mat].alphaMode, 'BLEND')
    assert.ok(Math.abs(colorOf(json, liquid)[3] - 0.48) < 0.04, '滤液透明度 0.48')
    assertWithin(liquid, glass, '滤液不穿出玻璃烧杯')
    assert.ok(liquid.max[1] < 0, '滤液位于下方烧杯内')
    assert.ok(glass.max[1] > funnel.max[1] && glass.min[1] < liquid.min[1], '玻璃包络上下覆盖漏斗与烧杯液体')
    assert.ok(Math.abs(glass.min[0] + glass.max[0]) < 1e-3 && Math.abs(glass.min[2] + glass.max[2]) < 1e-3, '玻璃器皿居中')
  }
  // che-018 门捷列夫周期表：木框接地、面板 + 512×384 贴面（4:3 比例）朝 +Z、装饰腿在板后；仅 1 张标题贴图
  {
    const json = loaded['che-018']
    const frame = meshBox(json, json.meshes[0])
    const panel = meshBox(json, json.meshes[1])
    const texture = meshBox(json, json.meshes[2])
    const legs = meshBox(json, json.meshes[3])
    assert.ok(Math.abs(frame.min[1] - boundsExpect['che-018'].min[1]) < 1e-3, '木框底部接地')
    assert.ok((frame.max[1] - frame.min[1]) > (frame.max[0] - frame.min[0]) * 0.9, '近方形竖直展板')
    assert.ok((frame.max[2] - frame.min[2]) < 0.6, '展板为薄框')
    const texturedMats = json.materials.filter((m) => m.pbrMetallicRoughness?.baseColorTexture?.index !== undefined)
    assert.equal(texturedMats.length, 1, '仅周期表贴面使用贴图')
    assert.equal(texturedMats[0].alphaMode, 'BLEND')
    assert.equal(texturedMats[0].doubleSided, true)
    assert.equal(texturedMats[0].pbrMetallicRoughness.baseColorTexture.index, 0)
    assert.equal(meshTris(json, json.meshes[2]), 2, '贴面为 2 三角面平面')
    assert.ok(Math.abs(texture.min[2] - texture.max[2]) < 1e-4 && texture.min[2] > panel.max[2] - 0.01, '贴面位于面板正面 +Z')
    assertWithin(texture, panel, '贴面在面板范围内')
    assertWithin(panel, frame, '面板在木框内')
    const planeAspect = (texture.max[0] - texture.min[0]) / (texture.max[1] - texture.min[1])
    const imageAspect = 512 / 384
    assert.ok(Math.abs(planeAspect - imageAspect) / imageAspect < 0.04, `周期表贴面比例 ${planeAspect} 应接近 4:3（源模型 512×384）`)
    assert.equal(imageInfo['che-018'].length, 1)
    assert.equal(imageInfo['che-018'][0].width, 512)
    assert.equal(imageInfo['che-018'][0].height, 384)
    assert.ok(json.materials[legs.mat].pbrMetallicRoughness?.baseColorTexture === undefined, '装饰腿无贴图')
    assert.ok(legs.max[2] < panel.min[2], '双腿位于面板后方')
    // 观察：双腿底端高于框底（装饰性后腿未落地），整体由木框最低点接地
    assert.ok(legs.min[1] > frame.min[1] + 0.05, '双腿为后侧装饰件，框底接地')
  }
  // che-019 侯氏制碱模型：8 个不透明设备/底座件 + 正面 512×128 中文铭牌（记录约 15.9% 横向拉伸）
  {
    const json = loaded['che-019']
    const base = meshBox(json, json.meshes[0])
    const woodBase = meshBox(json, json.meshes[1])
    const frame = meshBox(json, json.meshes[2])
    const tower = meshBox(json, json.meshes[4])
    const plate = meshBox(json, json.meshes[8])
    assert.equal((json.materials || []).filter((m) => (m.alphaMode || 'OPAQUE') === 'OPAQUE').length, 8, '8 个不透明部件')
    assert.ok(Math.abs(frame.min[1] + 1.2) < 1e-3, '主体设备最低点接地 minY=-1.2')
    assert.ok(Math.abs(woodBase.min[1] - base.max[1]) < 0.03, '木底托叠在底座上')
    assert.ok(tower.max[1] >= 1.2 - 1e-3, '主塔到安全区顶')
    const texturedMats = json.materials.filter((m) => m.pbrMetallicRoughness?.baseColorTexture?.index !== undefined)
    assert.equal(texturedMats.length, 1, '仅铭牌使用贴图')
    assert.equal(texturedMats[0].alphaMode, 'BLEND')
    assert.equal(texturedMats[0].doubleSided, true)
    assert.equal(texturedMats[0].pbrMetallicRoughness.baseColorTexture.index, 0)
    assert.equal(meshTris(json, json.meshes[8]), 2, '铭牌为 2 三角面平面')
    assert.ok(Math.abs(plate.min[2] - plate.max[2]) < 1e-4 && plate.min[2] > 0.6, '铭牌为正面 +Z 薄片')
    assert.ok(plate.min[0] > -0.6 && plate.max[0] < 0.6 && plate.max[1] < -0.9, '铭牌居中位于底座前下方')
    const plateAspect = (plate.max[0] - plate.min[0]) / (plate.max[1] - plate.min[1])
    const imageAspect = 512 / 128
    // 观察：源模型贴面宽高比 4.63 对比 4:1 图约 15.9% 横向拉伸，记录校验范围不阻断
    assert.ok(Math.abs(plateAspect - imageAspect) / imageAspect < 0.2, `侯氏制碱铭牌比例 ${plateAspect}（图 4:1，源模型约 15.9% 拉伸）`)
    assert.equal(imageInfo['che-019'].length, 1)
    assert.equal(imageInfo['che-019'][0].width, 512)
    assert.equal(imageInfo['che-019'][0].height, 128)
    for (let i = 0; i < 8; i += 1) {
      assert.equal(json.materials[meshBox(json, json.meshes[i]).mat].pbrMetallicRoughness?.baseColorTexture, undefined, `部件 ${i} 不应带贴图`)
    }
    assert.equal((json.materials || []).every((m) => !m.emissiveFactor || !m.emissiveFactor.some((v) => v > 0.01)), true, '无自发光')
  }
  // che-020 炼金瓶：三脚架接地、玻璃 0.22 双面 + 紫色液体 0.78 在瓶内、金环/星浮雕到顶、无贴图无动画
  {
    const json = loaded['che-020']
    const stand = meshBox(json, json.meshes[0])
    const glass = meshBox(json, json.meshes[1])
    const gold = meshBox(json, json.meshes[2])
    const potion = meshBox(json, json.meshes[3])
    assert.equal((json.materials || []).every((m) => !m.pbrMetallicRoughness?.baseColorTexture), true, '炼金瓶无文字贴图')
    assert.equal(json.images, undefined, '炼金瓶无内嵌图片')
    assert.ok(Math.abs(stand.min[1] - boundsExpect['che-020'].min[1]) < 1e-3, '三脚架底部接地')
    assert.equal(json.materials[stand.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    assert.equal(json.materials[glass.mat].alphaMode, 'BLEND')
    assert.equal(json.materials[glass.mat].doubleSided, true)
    assert.ok(Math.abs(colorOf(json, glass)[3] - 0.22) < 0.03, '玻璃透明度 0.22')
    assert.ok(glass.min[1] > stand.min[1] + 0.1, '玻璃瓶底架在三脚架上')
    assert.equal(json.materials[potion.mat].alphaMode, 'BLEND')
    assert.ok(Math.abs(colorOf(json, potion)[3] - 0.78) < 0.04, '紫色液体透明度 0.78')
    assertWithin(potion, glass, '紫色液体在玻璃瓶内')
    assert.ok(potion.max[1] < 0 && potion.min[1] > glass.min[1] + 0.05, '液体位于瓶底上方、低于瓶身中部')
    const potionColor = colorOf(json, potion)
    assert.ok(potionColor[2] > potionColor[1], '液体为紫色（B>G）')
    assert.equal(json.materials[gold.mat].alphaMode || 'OPAQUE', 'OPAQUE')
    const goldColor = colorOf(json, gold)
    assert.ok(goldColor[0] > goldColor[1] && goldColor[1] > goldColor[2], '金环/星浮雕为金色（R>G>B）')
    assert.ok(Math.abs(gold.max[1] - 1.2) < 1e-3, '金环/星浮雕到安全区顶')
    assert.ok(Math.abs(gold.max[0] - boundsExpect['che-020'].max[0]) < 1e-3, '金环为整体最宽处')
    assert.ok((glass.max[0] - glass.min[0]) > (potion.max[0] - potion.min[0]), '玻璃瓶宽于内部液体')
  }
})

test('详情实时 3D 常开资格：仅已拥有且有 GLB 映射的详情件可加载，未获得/未映射/缺 glb 不请求', () => {
  const his001 = COLLECTIBLES.find((x) => x.id === 'his-001')
  const ownedDetail = resolveCollectionObject({ item: his001, owned: true, context: 'detail', root })
  assert.equal(ownedDetail.liveEligible, true)
  assert.ok(ownedDetail.glbUrl && ownedDetail.glbUrl.endsWith('/models/his-001.glb'))
  // 未获得：通用星印，无 GLB
  const lockedDetail = resolveCollectionObject({ item: his001, owned: false, context: 'detail', root })
  assert.equal(lockedDetail.kind, 'locked')
  assert.equal(lockedDetail.liveEligible, false)
  assert.equal(lockedDetail.glbUrl, null)
  // 列表：不启用实时 3D
  const list = resolveCollectionObject({ item: his001, owned: true, context: 'list', root })
  assert.equal(list.liveEligible, false)
  // 未映射件：走旧 2D，无 GLB / 不启用
  const unmapped = resolveCollectionObject({ item: { id: 'unmapped-001', asset: '/static/collect/unmapped.webp', name: '未映射' }, owned: true, context: 'detail', root })
  assert.equal(unmapped.kind, 'legacy-2d')
  assert.equal(unmapped.liveEligible, false)
  assert.equal(unmapped.glbUrl, null)
  // 有映射但缺 glb：静态图，不启用
  const noGlb = resolveCollectionObject({
    item: { id: 'che-001', asset: '/static/collect/che-001.webp', name: '实验器皿' },
    owned: true, context: 'detail', root,
    objectMap: { 'che-001': { detail: { webp: 'assets/rendered/che-001.webp' }, glb: null, fit: 'preferred' } }
  })
  assert.equal(noGlb.liveEligible, false)
  assert.equal(noGlb.glbUrl, null)
})

test('页面形式 B：详情静态图放大、单 canvas 释放、列表层零实时 3D、厚卡参数不变', () => {
  const page = fs.readFileSync(PAGE, 'utf8')
  const viewer = fs.readFileSync(VIEWER, 'utf8')
  // beta.14 K05：详情舞台 248×248rpx（> 原 192rpx 列表图），静态图与实时 canvas 同尺寸且按 DPR≤3 设缓冲
  const detailCss = /\.collection-detail-img\s*\{([^}]+)\}/.exec(page)
  assert.ok(detailCss, '详情图样式缺失')
  const size = Number((/width:\s*(\d+)rpx/.exec(detailCss[1]) || [])[1])
  const height = Number((/height:\s*(\d+)rpx/.exec(detailCss[1]) || [])[1])
  assert.equal(size, 248, `详情舞台宽应为 248rpx（当前 ${size}rpx）`)
  assert.equal(height, 248, `详情舞台高应为 248rpx（当前 ${height}rpx）`)
  assert.ok(viewer.includes('Math.min(Math.max(window.devicePixelRatio || 1, 1), 3)'))
  // 详情实时 3D 常开（无实验开关）：打开详情自动加载，静态图只做加载中/失败占位
  assert.ok(page.includes('const startLive3d = async'))
  assert.equal(page.includes('实时 3D（实验）'), false)
  assert.equal(page.includes('collection-live-toggle'), false)
  assert.equal(page.includes('toggleLive3d'), false)
  assert.equal((page.match(/class="collection-live-slot"/g) || []).length, 1, '实时槽只在详情弹层出现一次')
  // 列表层不动态导入 viewer / 不建 WebGL
  const scriptStart = page.indexOf('const startLive3d')
  const templateEnd = page.indexOf('</template>')
  const listTemplate = page.slice(page.indexOf('class="collection-grid"'), page.indexOf('class="collection-mask"'))
  assert.equal(/collection-live-slot|canvas|startLive3d|toggleLive3d/.test(listTemplate), false, '列表模板不含实时 3D 节点')
  assert.ok(scriptStart > templateEnd)
  // 关闭/切换/失败 → 销毁共享 viewer（renderer.dispose + forceContextLoss）
  assert.ok(page.includes('destroySharedCollectionViewer'))
  assert.ok(page.includes('liveViewer.destroy'))
  assert.ok(page.includes('closeDetail'))
  assert.ok(page.includes('liveRequestSeq'))
  assert.ok(viewer.includes('forceContextLoss()'))
  assert.ok(viewer.includes('renderer.dispose()'))
  // 页面网格/详情均走映射解析，无按 id 硬编码的资源分支（除顶部精选陈列四卡）
  assert.equal((page.match(/OBJECT_3D_MAP/g) || []).length, 0)
  assert.ok(page.includes('resolveCollectionObject'))
  // 未获得详情不展示真实简介/名称
  assert.ok(page.includes("isOwned(detail.id) ? detail.intro :"))
  // 厚卡参数（继续由既有 card-shell 保障）
  const shell = fs.readFileSync(path.join(ROOT, 'src/packageQuiz/collection/card-shell.css'), 'utf8')
  assert.ok(shell.includes('rotateX(7deg) rotateY(-22deg)'))
  assert.ok(shell.includes('translate3d(calc(var(--i) * .052em), calc(var(--i) * .072em), calc(var(--i) * -.094em))'))
  const card = fs.readFileSync(path.join(ROOT, 'src/packageQuiz/collection/CollectibleCard.vue'), 'utf8')
  assert.ok(card.includes('v-for="sheet in 8"'))
})
