import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  OBJECT_3D_MAP, LOCKED_OBJECT, resolveCollectionObject, nextImageSource, configureObjectRoot
} from '../src/packageQuiz/collection/object-assets.mjs'
import { COLLECTIBLES, COLLECT_TOTAL, PLACEHOLDER_ASSET } from '../src/data/collectibles.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PAGE = path.join(ROOT, 'src/packageQuiz/collection/collection.vue')
const CARD = path.join(ROOT, 'src/packageQuiz/collection/CollectibleCard.vue')
const SHELL = path.join(ROOT, 'src/packageQuiz/collection/card-shell.css')
const ASSET_ROOT = path.join(ROOT, 'src/static/collection-3d/v1.1')

const root = '/static/collection-3d/v1.1'
const item = (id, asset = `/static/collect/${id}.webp`) => ({ id, asset, name: id, rarity: 'common' })

const MAPPED_HIS_IDS = Array.from({ length: 20 }, (_, i) => `his-${String(i + 1).padStart(3, '0')}`)
const MAPPED_GEO_IDS = Array.from({ length: 20 }, (_, i) => `geo-${String(i + 1).padStart(3, '0')}`)
const MAPPED_MOR_IDS = Array.from({ length: 20 }, (_, i) => `mor-${String(i + 1).padStart(3, '0')}`)
const MAPPED_BIO_IDS = Array.from({ length: 20 }, (_, i) => `bio-${String(i + 1).padStart(3, '0')}`)
const MAPPED_CHE_IDS = Array.from({ length: 20 }, (_, i) => `che-${String(i + 1).padStart(3, '0')}`)
const MAPPED_IDS = [...MAPPED_HIS_IDS, ...MAPPED_GEO_IDS, ...MAPPED_MOR_IDS, ...MAPPED_BIO_IDS, ...MAPPED_CHE_IDS]

test('收藏 3D 映射与包内一致：100 件池全量接入历史 20 + 地理 20 + 道法 20 + 生物 20 + 化学 20 件（B01–B10），成就独立', () => {
  assert.equal(COLLECT_TOTAL, 100)
  assert.equal(COLLECTIBLES.length, 100)
  assert.deepEqual(Object.keys(OBJECT_3D_MAP).sort(), [...MAPPED_IDS, 'challenge_star_300'].sort())
  assert.equal(COLLECTIBLES.some((entry) => entry.id === 'challenge_star_300'), false)
  for (const id of MAPPED_IDS) {
    assert.equal(OBJECT_3D_MAP[id].model, id, id)
    assert.ok(COLLECTIBLES.some((entry) => entry.id === id), `${id} 属于 100 件收藏池`)
    assert.equal(OBJECT_3D_MAP[id].list.width, 256, `${id} 列表 256`)
    assert.equal(OBJECT_3D_MAP[id].detail.width, 768, `${id} 详情 768`)
  }
  assert.equal(OBJECT_3D_MAP.challenge_star_300.model, 'achievement')
  assert.equal(LOCKED_OBJECT.model, 'locked')
  assert.equal(LOCKED_OBJECT.liveEligible, false)
  assert.equal(PLACEHOLDER_ASSET, '/static/collect/placeholder.webp')
  // 与 collection-object-map.json 一致
  const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/packageQuiz/collection/collection-object-map.json'), 'utf8'))
  for (const id of [...MAPPED_IDS, 'challenge_star_300']) {
    assert.equal(OBJECT_3D_MAP[id].model, map.items[id].model, id)
  }
})

test('已拥有映射件：100 件全量列表 256 / 详情 768 WebP，逐级回退旧图与占位；非映射 id 继续旧 2D', () => {
  const list = resolveCollectionObject({ item: { ...item('his-005'), name: '竹简' }, owned: true, context: 'list', root })
  assert.equal(list.kind, 'mapped')
  assert.equal(list.model, 'his-005')
  assert.equal(list.src, `${root}/images/list-256/his-005.webp`)
  assert.deepEqual(list.sources, [
    `${root}/images/list-256/his-005.webp`,
    '/static/collect/his-005.webp',
    PLACEHOLDER_ASSET
  ])
  assert.equal(list.glbUrl, `${root}/models/his-005.glb`)
  assert.equal(list.liveEligible, false)

  const detail = resolveCollectionObject({ item: item('his-009'), owned: true, context: 'detail', root })
  assert.equal(detail.src, `${root}/images/detail-768/his-009.webp`)
  assert.deepEqual(detail.sources, [
    `${root}/images/detail-768/his-009.webp`,
    '/static/collect/his-009.webp',
    PLACEHOLDER_ASSET
  ])
  assert.equal(detail.liveEligible, true)

  // B02 新件（原 his-007 旧 2D 已切换为 256/768 映射）
  const b02 = resolveCollectionObject({ item: item('his-007'), owned: true, context: 'detail', root })
  assert.equal(b02.kind, 'mapped')
  assert.equal(b02.src, `${root}/images/detail-768/his-007.webp`)
  assert.equal(b02.glbUrl, `${root}/models/his-007.glb`)
  assert.equal(b02.liveEligible, true)

  // 逐项 fallback 不循环
  let src = list.src
  const seen = []
  while (src) {
    seen.push(src)
    src = nextImageSource(list, src)
  }
  assert.deepEqual(seen, list.sources)
  assert.equal(nextImageSource(list, seen.at(-1)), null)

  // 原 2D 失败才跳过旧图，保留占位
  const noLegacy = resolveCollectionObject({ item: item('his-005'), owned: true, legacyFailed: true, root })
  assert.equal(noLegacy.sources.at(-1), PLACEHOLDER_ASSET)
  assert.equal(noLegacy.sources.includes('/static/collect/his-005.webp'), false)

  // 100 件已全部映射（B10 后无未映射收藏）；非收藏 id 或未来新件仍走旧 2D 回退，不出现 GLB
  const future = item('legacy-demo-001')
  const legacy = resolveCollectionObject({ item: future, owned: true, context: 'detail', root })
  assert.equal(legacy.kind, 'legacy-2d')
  assert.equal(legacy.src, '/static/collect/legacy-demo-001.webp')
  assert.equal(legacy.glbUrl, null)
  assert.equal(legacy.liveEligible, false)
  assert.equal(legacy.sources[1], PLACEHOLDER_ASSET)
})

test('未获得只显示通用星印，不泄露真实藏品图 / 模型', () => {
  for (const id of ['his-005', 'his-009', 'geo-020', 'unknown-real-item']) {
    for (const context of ['list', 'detail']) {
      const real = item(id, `/secret/${id}.webp`)
      const v = resolveCollectionObject({ item: real, owned: false, context, root })
      assert.equal(v.kind, 'locked', `${id}/${context}`)
      assert.equal(v.model, 'locked')
      assert.equal(v.src, `${root}/assets/${context === 'list' ? 'list' : 'rendered'}/locked.webp`)
      assert.deepEqual(v.sources, [
        `${root}/assets/${context === 'list' ? 'list' : 'rendered'}/locked.webp`,
        `${root}/assets/${context === 'list' ? 'list' : 'rendered'}/locked.png`,
        PLACEHOLDER_ASSET
      ])
      assert.equal(v.glbUrl, null)
      assert.equal(v.liveEligible, false)
      assert.ok(!v.sources.includes(real.asset))
      assert.equal(v.displayName, '未发现')
    }
  }
})

test('挑战三百星成就：独立映射，不写入 100 件收藏池，默认不允许实时模型', () => {
  const achievement = { id: 'challenge_star_300', asset: '/static/achievement/star.png', name: '挑战三百星', rarity: 'legendary' }
  const normal = resolveCollectionObject({ item: achievement, owned: true, context: 'detail', root })
  assert.equal(normal.model, 'achievement')
  assert.equal(normal.src, `${root}/assets/rendered/achievement.webp`)
  assert.equal(normal.liveEligible, false)
  const allowed = resolveCollectionObject({ item: achievement, owned: true, context: 'detail', root, allowAchievementLive: true })
  assert.equal(allowed.liveEligible, true)
  // 未获得时同样只给通用星印
  const lockedStar = resolveCollectionObject({ item: achievement, owned: false, context: 'detail', root })
  assert.equal(lockedStar.model, 'locked')
  assert.equal(lockedStar.src, `${root}/assets/rendered/locked.webp`)
  assert.equal(lockedStar.glbUrl, null)
})

test('旧成就/星印 286 列表 / 512 详情静态图与 GLB 均已入库且规格正确', () => {
  function webpInfo(buf) {
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF')
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP')
    assert.equal(buf.subarray(12, 16).toString('ascii'), 'VP8X')
    return {
      width: 1 + buf.readUIntLE(24, 3),
      height: 1 + buf.readUIntLE(27, 3),
      alpha: (buf[20] & 0x10) !== 0
    }
  }
  // B01 起 his-005/his-009 改用新机位 256/768，旧 bamboo/compass 资源已移除；成就与通用星印不动
  const expectedGlb = {
    achievement: 652932,
    locked: 283292
  }
  for (const [model, bytes] of Object.entries(expectedGlb)) {
    for (const [folder, size] of [['list', 286], ['rendered', 512]]) {
      const webpPath = path.join(ASSET_ROOT, 'assets', folder, `${model}.webp`)
      const pngPath = path.join(ASSET_ROOT, 'assets', folder, `${model}.png`)
      assert.ok(fs.existsSync(webpPath), `${model} ${folder} webp`)
      assert.ok(fs.existsSync(pngPath), `${model} ${folder} png`)
      const info = webpInfo(fs.readFileSync(webpPath))
      assert.equal(info.width, size, `${model} ${folder} width`)
      assert.equal(info.height, size, `${model} ${folder} height`)
      assert.equal(info.alpha, true, `${model} ${folder} 透明通道`)
      const png = fs.readFileSync(pngPath)
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${model} ${folder} png magic`)
      assert.equal(png.readUInt32BE(16), size, `${model} ${folder} png width`)
      assert.equal(png.readUInt32BE(20), size, `${model} ${folder} png height`)
    }
    const glbPath = path.join(ASSET_ROOT, 'models', `${model}.glb`)
    assert.ok(fs.existsSync(glbPath), `${model}.glb`)
    const glb = fs.readFileSync(glbPath)
    assert.equal(glb.byteLength, bytes, `${model} GLB 字节数`)
    assert.equal(glb.subarray(0, 4).toString('ascii'), 'glTF')
    assert.equal(glb.readUInt32LE(4), 2)
    assert.equal(glb.readUInt32LE(8), glb.byteLength)
  }
})

test('列表改小厚卡：移除顶部大卡区域，保留卡壳参考参数且无 2D 对照残留', () => {
  const shell = fs.readFileSync(SHELL, 'utf8')
  assert.ok(shell.includes('rotateX(7deg) rotateY(-22deg)'))
  assert.ok(shell.includes('--card-w: 220px'))
  assert.ok(shell.includes('--card-h: 320px'))
  assert.ok(shell.includes('border-radius: 1.7em'))
  assert.ok(shell.includes('translate3d(calc(var(--i) * .052em), calc(var(--i) * .072em), calc(var(--i) * -.094em))'))
  assert.equal(/old-artifact/.test(shell), false)
  assert.equal(/data-theme="dark"/.test(shell), false) // 只保留基础样式，不引入夜间切换

  const card = fs.readFileSync(CARD, 'utf8')
  assert.ok(card.includes('v-for="sheet in 8"'))
  assert.ok(card.includes('data-fixed-view="7/-22/0"'))
  assert.ok(card.includes('class="paper-sheet"'))
  assert.ok(card.includes('CollectionObjectImage'))
  assert.equal(/old-artifact|<img\b/.test(card), false)

  const page = fs.readFileSync(PAGE, 'utf8')
  assert.ok(page.includes('CollectibleSmallCard'))
  assert.ok(page.includes('CollectionObjectImage'))
  assert.ok(page.includes('resolveCollectionObject'))
  assert.ok(page.includes("const OBJECT_IMAGE_ROOT = '/static/collection-3d/v1.1'"))
  // 顶部四张大卡区域已移除，列表不再引用旧 CollectibleCard
  assert.equal(page.includes('CollectibleCard'), false)
  assert.equal(page.includes('collection-showcase'), false)
  assert.equal(/showcaseItems|onShowcaseOpen/.test(page), false)
  // 网格与详情不再直接使用旧 imageSrc / item.asset
  assert.equal(/imageSrc\(/.test(page), false)
  assert.equal(/:src="item\.asset"/.test(page), false)
  assert.ok(page.includes('@unavailable="onImageError"'))
  assert.ok(page.includes('@unavailable="onImageError(detail)"'))
  // 详情实时 3D 常开：仅在 H5 动态导入并自动加载映射 GLB，不再有实验开关
  assert.ok(page.includes("await import('./collection-live-viewer.js')"))
  assert.ok(page.includes('// #ifdef H5'))
  assert.ok(page.includes('const startLive3d = async'))
  assert.equal(page.includes('实时 3D（实验）'), false)
  assert.equal(page.includes('collection-live-toggle'), false)
  assert.equal(page.includes('toggleLive3d'), false)
  // 列表不出现“2D 对照”切换文案/类名
  assert.equal(/old-artifact|data-object-view|2D\/3D|2D 对照/.test(page), false)
})

test('configureObjectRoot 规范化尾斜杠', () => {
  assert.equal(configureObjectRoot('https://cdn.example.test/collection-3d/v1.1/'), 'https://cdn.example.test/collection-3d/v1.1')
  configureObjectRoot('')
})
