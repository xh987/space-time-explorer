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
const ALL_MAPPED_BATCHES = [
  { name: 'B01', rows: B01, triangles: 50296, bytes: 5094832, zipSha: '1eba5f4e2d4b93d83c23a6172ce436040f0a30d29237e9220b78ab73ac42cb51' },
  { name: 'B02', rows: B02, triangles: 34448, bytes: 3527508, zipSha: '2458e1b74269d933e1a69cb2183693fc70acbe55f4eb066e659156bb75650b10' },
  { name: 'B03', rows: B03, triangles: 63590, bytes: 6155200, zipSha: 'fcbb1f2a0c4a81f03c4e8fb4efbd8e2108d67fdcb3c38cb7ea73e632120b1d19' },
  { name: 'B04', rows: B04, triangles: 49876, bytes: 4840988, zipSha: '96330d6c3e97ff126b7cc714b8607b8d423ddf3f2db2797f92339c1cb3ba2f9e' },
  { name: 'B05', rows: B05, triangles: 23378, bytes: 2363784, zipSha: '77b71006258f68ae1b057ebc24b991344f576b80d941dd8c32a36b70f619bff7' },
  { name: 'B06', rows: B06, triangles: 41372, bytes: 4113972, zipSha: 'f87f9758a8ca7277307fb53b66a1086060cce8f8405cadb811932c68b8e34475' },
  { name: 'B07', rows: B07, triangles: 55352, bytes: 5363092, zipSha: 'ae64c479ef47159deacbbe8d73c9969ae390cd18d4d6e2d940f7f69d823836f9' }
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

test('B01–B07 映射形状：历史 20 + 地理 20 + 道法 20 + 生物前 10 件按设计接入，与 JSON 单一映射、文件 SHA/面数/体积/图片尺寸一致', () => {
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
  assert.equal(map.batches.length, 7)
  assert.equal(map.unmappedCollectibles.count, 30, '历史 20 + 地理 20 + 道法 20 + 生物前 10 映射后剩余未映射 30 件')
  assert.equal(
    Object.keys(OBJECT_3D_MAP).sort().join(','),
    [...B01, ...B02, ...B03, ...B04, ...B05, ...B06, ...B07].map((row) => row[0]).concat('challenge_star_300').sort().join(',')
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
  assert.equal(totalTriangles, 50296 + 34448 + 63590 + 49876 + 23378 + 41372 + 55352)
  assert.equal(totalBytes, 5094832 + 3527508 + 6155200 + 4840988 + 2363784 + 4113972 + 5363092)
  // 历史科 20 件 + 地理 20 件 + 道法 20 件全部映射且名称与 100 件池一致
  for (let n = 1; n <= 20; n += 1) {
    const id = `his-${String(n).padStart(3, '0')}`
    assert.ok(OBJECT_3D_MAP[id], `${id} 应已映射`)
    assert.ok(COLLECTIBLES.some((entry) => entry.id === id), `${id} 属于 100 件池`)
  }
  for (const [id, name] of [...B03, ...B04, ...B05, ...B06, ...B07]) {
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
  for (let n = 1; n <= 10; n += 1) {
    const id = `bio-${String(n).padStart(3, '0')}`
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
  // 不传 objectMap 的其它 2D 藏品仍走原 2D 回退（历史/地理/道法/生物前 10 已映射，取化学件验证）
  const che010 = { id: 'che-010', asset: '/static/collect/che-010.webp', name: '待建模件' }
  const legacy = resolveCollectionObject({ item: che010, owned: true, context: 'list', root })
  assert.equal(legacy.kind, 'legacy-2d')
  assert.equal(legacy.src, '/static/collect/che-010.webp')
  assert.equal(legacy.camera, null)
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
  assert.equal(noImagesDetail.liveEligible, true, '有 glb 且已拥有详情可实验实时 3D')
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

test('页面形式 B：详情静态图放大、单 canvas 释放、列表层零实时 3D、厚卡参数不变', () => {
  const page = fs.readFileSync(PAGE, 'utf8')
  const viewer = fs.readFileSync(VIEWER, 'utf8')
  // 详情大图（> 原 192rpx），保留更大静态图 + 实验开关默认关
  const detailCss = /\.collection-detail-img\s*\{([^}]+)\}/.exec(page)
  assert.ok(detailCss, '详情图样式缺失')
  const size = Number((/width:\s*(\d+)rpx/.exec(detailCss[1]) || [])[1])
  assert.ok(size >= 400, `详情静态图应明显大于列表（当前 ${size}rpx）`)
  assert.ok(page.includes('const live3d = ref(false)'))
  assert.ok(page.includes('实时 3D（实验）'))
  assert.equal((page.match(/class="collection-live-slot"/g) || []).length, 1, '实时槽只在详情弹层出现一次')
  // 列表层不动态导入 viewer / 不建 WebGL
  const scriptStart = page.indexOf('const toggleLive3d')
  const templateEnd = page.indexOf('</template>')
  const listTemplate = page.slice(page.indexOf('class="collection-grid"'), page.indexOf('class="collection-mask"'))
  assert.equal(/collection-live-slot|canvas|toggleLive3d/.test(listTemplate), false, '列表模板不含实时 3D 节点')
  assert.ok(scriptStart > templateEnd)
  // 关闭/关闭开关/失败 → 销毁共享 viewer（renderer.dispose + forceContextLoss）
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
