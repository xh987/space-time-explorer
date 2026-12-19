import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  OBJECT_3D_MAP, COLLECTION_OBJECT_MAP, LOCKED_OBJECT, PLACEHOLDER_ASSET,
  DEFAULT_LIST_IMAGE_SIZE, DEFAULT_DETAIL_IMAGE_SIZE, EXISTING_LIST_IMAGE_SIZE,
  resolveCollectionObject, resolveMappedImageSources, nextImageSource
} from '../src/packageQuiz/collection/object-assets.mjs'
import { COLLECTIBLES } from '../src/data/collectibles.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PAGE = path.join(ROOT, 'src/packageQuiz/collection/collection.vue')
const IMAGE = path.join(ROOT, 'src/packageQuiz/collection/CollectionObjectImage.vue')
const VIEWER = path.join(ROOT, 'src/packageQuiz/collection/collection-live-viewer.js')
const MAP_JSON = path.join(ROOT, 'src/packageQuiz/collection/collection-object-map.json')
const root = '/static/collection-3d/v1.1'

const recursiveFreezeCheck = (entry, label) => {
  assert.ok(entry && typeof entry === 'object', `${label} 映射缺失`)
  for (const key of ['glb', 'list', 'detail', 'fit']) {
    assert.ok(key in entry, `${label} 缺少字段 ${key}`)
  }
}

test('beta.9 映射形状：collectible id -> {glb, list, detail, fit}，与 JSON 单一映射同步', () => {
  assert.equal(COLLECTION_OBJECT_MAP, OBJECT_3D_MAP)
  const map = JSON.parse(fs.readFileSync(MAP_JSON, 'utf8'))
  assert.equal(map.pageForm, 'B')
  assert.equal(map.list.webglContexts, 0)
  assert.equal(map.list.existingListWidth, 286)
  assert.equal(map.list.newBatchListWidth, 256)
  assert.equal(map.list.containerAdaptive, true)
  assert.equal(map.detail.staticStageRpx, 420)
  assert.equal(map.detail.singleWebglContext, true)
  assert.equal(map.detail.closeReleasesRuntimeResources, true)
  assert.deepEqual(Object.keys(OBJECT_3D_MAP).sort(), ['challenge_star_300', 'his-005', 'his-009'])
  for (const id of ['his-005', 'his-009', 'challenge_star_300']) {
    const entry = OBJECT_3D_MAP[id]
    const json = map.items[id]
    recursiveFreezeCheck(entry, id)
    assert.deepEqual(entry.glb, json.glb, `${id} glb`)
    assert.deepEqual(entry.list, json.list, `${id} list`)
    assert.deepEqual(entry.detail, json.detail, `${id} detail`)
    assert.equal(entry.fit, json.fit, `${id} fit`)
    assert.equal(entry.model, json.model, `${id} model`)
    assert.equal(entry.list.width, EXISTING_LIST_IMAGE_SIZE, `${id} 保留 286 列表图`)
    assert.equal(entry.list.height, 286, `${id} 286 高`)
    assert.equal(entry.detail.width, DEFAULT_DETAIL_IMAGE_SIZE, `${id} 512 详情`)
    assert.equal(entry.list.webp.startsWith('assets/list/'), true, `${id} 相对路径由 root 拼接`)
    assert.equal(typeof entry.list.png, 'string')
    assert.equal(typeof entry.detail.webp, 'string')
    assert.equal(typeof entry.detail.png, 'string')
  }
  // 通用未获得星印：静态 286/512，无 GLB（不请求实时模型）
  recursiveFreezeCheck(LOCKED_OBJECT, 'locked')
  assert.equal(LOCKED_OBJECT.glb, null)
  assert.equal(LOCKED_OBJECT.list.width, 286)
  assert.equal(LOCKED_OBJECT.detail.width, 512)
  assert.equal(LOCKED_OBJECT.liveEligible, false)
  assert.equal(map.locked.glb, null)
  assert.equal(map.locked.list.width, 286)
  assert.equal(map.locked.detail.width, 512)
  // 现有 4 件 3D 资源仍是 4 个模型（bamboo/compass/achievement/locked）
  for (const model of ['bamboo', 'compass', 'achievement', 'locked']) {
    for (const folder of ['list', 'rendered']) {
      for (const ext of ['webp', 'png']) {
        assert.ok(fs.existsSync(path.join(ROOT, 'src/static/collection-3d/v1.1/assets', folder, `${model}.${ext}`)), `${model}/${folder}/${ext}`)
      }
    }
  }
  for (const model of ['bamboo', 'compass', 'achievement', 'locked']) {
    // locked 的 GLB 仍随包归档，但映射 glb 为空，不对外请求
    assert.ok(fs.existsSync(path.join(ROOT, 'src/static/collection-3d/v1.1/models', `${model}.glb`)), `${model}.glb`)
  }
})

test('映射解析：现有 4 件尺寸/路径正确；新批次 256 列表图 + 容器自适应不依赖旧图', () => {
  const bamboo = resolveCollectionObject({ item: COLLECTIBLES.find((x) => x.id === 'his-005'), owned: true, context: 'list', root })
  assert.equal(bamboo.kind, 'mapped')
  assert.equal(bamboo.src, `${root}/assets/list/bamboo.webp`)
  assert.equal(bamboo.fit, 'detail-only')
  assert.equal(bamboo.imageWidth, 286)
  assert.equal(bamboo.imageHeight, 286)
  assert.equal(bamboo.glbUrl, `${root}/models/bamboo.glb`)
  const compass = resolveCollectionObject({ item: COLLECTIBLES.find((x) => x.id === 'his-009'), owned: true, context: 'detail', root })
  assert.equal(compass.src, `${root}/assets/rendered/compass.webp`)
  assert.equal(compass.fit, 'preferred')
  assert.equal(compass.imageWidth, 512)
  assert.equal(compass.liveEligible, true)
  const locked = resolveCollectionObject({ item: COLLECTIBLES[0], owned: false, context: 'list', root })
  assert.equal(locked.src, `${root}/assets/list/locked.webp`)
  assert.equal(locked.imageWidth, 286)
  assert.equal(locked.glbUrl, null)
  assert.equal(locked.liveEligible, false)

  // 新批次只需在映射里加 { glb, list, detail, fit }，列表图缺 width 时默认按 256 接入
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
  assert.equal(futureList.fit, 'preferred')
  assert.equal(futureList.glbUrl, `${root}/models/future-date.glb`)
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
  // 不传 objectMap 的其它 2D 藏品仍走原 2D 回退
  const legacy = resolveCollectionObject({ item: futureItem, owned: true, context: 'list', root })
  assert.equal(legacy.kind, 'legacy-2d')
  assert.equal(legacy.src, '/static/collect/geo-001.webp')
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
