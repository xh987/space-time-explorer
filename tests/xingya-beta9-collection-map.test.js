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
const ALL_MAPPED_BATCHES = [
  { name: 'B01', rows: B01, triangles: 50296, bytes: 5094832, zipSha: '1eba5f4e2d4b93d83c23a6172ce436040f0a30d29237e9220b78ab73ac42cb51' },
  { name: 'B02', rows: B02, triangles: 34448, bytes: 3527508, zipSha: '2458e1b74269d933e1a69cb2183693fc70acbe55f4eb066e659156bb75650b10' }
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

test('B01+B02 映射形状：历史 20 件按设计接入，与 JSON 单一映射、文件 SHA/面数/体积/图片尺寸一致', () => {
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
  assert.equal(map.batches.length, 2)
  assert.equal(map.unmappedCollectibles.count, 80, '历史 20 件映射后剩余未映射 80 件')
  assert.equal(
    Object.keys(OBJECT_3D_MAP).sort().join(','),
    [...B01, ...B02].map((row) => row[0]).concat('challenge_star_300').sort().join(',')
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
  assert.equal(totalTriangles, 50296 + 34448)
  assert.equal(totalBytes, 5094832 + 3527508)
  // 历史科 20 件全部映射：his-001..his-020 无遗漏
  for (let n = 1; n <= 20; n += 1) {
    const id = `his-${String(n).padStart(3, '0')}`
    assert.ok(OBJECT_3D_MAP[id], `${id} 应已映射`)
    assert.ok(COLLECTIBLES.some((entry) => entry.id === id), `${id} 属于 100 件池`)
  }
  assert.equal(map.batches[1].progress, 'history 20/20; allCollectibles 20/100; remaining 80')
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
  // 不传 objectMap 的其它 2D 藏品仍走原 2D 回退（历史科已全部映射，取地理件验证）
  const geo001 = { id: 'geo-001', asset: '/static/collect/geo-001.webp', name: '待建模件' }
  const legacy = resolveCollectionObject({ item: geo001, owned: true, context: 'list', root })
  assert.equal(legacy.kind, 'legacy-2d')
  assert.equal(legacy.src, '/static/collect/geo-001.webp')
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
