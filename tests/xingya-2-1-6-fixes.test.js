import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  DEFAULT_COMPANION,
  normalizeCompanionOutfits
} from '../src/utils/layerMerge.js'
import {
  migrateLegacyDefaultWear,
  normalizeCompanionFields
} from '../src/utils/companion.js'
import { lookForTheme, ownedByDefault } from '../src/v3/catalog.js'
import { adaptLayers, normalizeExpression, moodNumberToEnum } from '../src/v3/look-adapter.js'
import { buildStarSproutAccessories } from '../src/v3/model-character.js'
import { resolveCollectionObject } from '../src/packageQuiz/collection/object-assets.mjs'
import { collectibleById } from '../src/utils/collectibles.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')
const clone = (value) => JSON.parse(JSON.stringify(value))

const HISTORY = lookForTheme('history')
const HISTORY_PAID = Array.from(ownedByDefault('history')).sort()
const SCREENSHOT_OWNED = [...HISTORY_PAID]

test('2.1.6 新档：初始 owned/layers 全空，初始 look 只有基础身体与初始服装', () => {
  assert.deepEqual(DEFAULT_COMPANION.companionOutfits.owned, [])
  assert.equal(Object.values(DEFAULT_COMPANION.companionOutfits.layers).filter(Boolean).length, 0)
  const fresh = normalizeCompanionOutfits({})
  assert.deepEqual(fresh.owned, [])
  assert.equal(Object.values(fresh.layers).filter(Boolean).length, 0)
  const look = adaptLayers(fresh.layers, 60, 'history')
  assert.deepEqual(look.look, { mood: 'happy' })
  assert.equal(look.resolutions.length, 0)
  // 旧绿色历史全套不在初始 look：默认不发放、不自动穿戴
  for (const id of HISTORY_PAID) assert.equal(fresh.owned.includes(id), false)
  assert.equal(fresh.layers.top, '')
})

test('2.1.6 老档迁移：未拥有却被默认穿上的层持久清理，已购件与 owned 保留', () => {
  const raw = {
    coins: 500,
    companionOutfits: {
      owned: ['top-robe', 'history-robe'],
      layers: {
        top: 'top-robe',
        glasses: 'history-glasses',
        bottom: 'b7-bottom-jeans',
        shoes: 'shoe-sneaker'
      }
    }
  }
  const before = clone(raw)
  const out = migrateLegacyDefaultWear(raw)
  assert.equal(out.result.migrated, true)
  assert.deepEqual(out.result.clearedSlots.map((row) => row.slot).sort(), ['bottom', 'glasses', 'shoes'])
  assert.equal(out.data.companionOutfits.layers.top, 'top-robe')
  assert.equal(out.data.companionOutfits.layers.glasses, '')
  assert.equal(out.data.companionOutfits.layers.bottom, '')
  assert.equal(out.data.companionOutfits.layers.shoes, '')
  assert.deepEqual(out.data.companionOutfits.owned, ['history-robe', 'top-robe'])
  // 不修改入参
  assert.deepEqual(raw, before)
  // 二次迁移幂等
  const again = migrateLegacyDefaultWear(out.data)
  assert.equal(again.reason, 'nochange')
  assert.equal(again.result.migrated, false)
})

test('2.1.6 老档迁移：截图同款旧绿色历史全套（默认拥有遗留）清掉绿外套与配套层，库存不动', () => {
  const raw = {
    coins: 1775,
    companionSequences: {},
    companionOutfits: {
      owned: SCREENSHOT_OWNED,
      layers: { top: 'history-robe' }
    }
  }
  assert.deepEqual(SCREENSHOT_OWNED, ['history-cap', 'history-glasses', 'history-robe', 'history-scroll', 'history-scrollpack'])
  const norm = normalizeCompanionOutfits(raw.companionOutfits)
  assert.equal(norm.layers.top, '')
  assert.deepEqual(norm.owned, SCREENSHOT_OWNED)
  const out = migrateLegacyDefaultWear(raw)
  assert.equal(out.result.migrated, true)
  assert.deepEqual(out.result.clearedSlots, [{ slot: 'top', id: 'history-robe' }])
  assert.equal(out.data.companionOutfits.layers.top, '')
  assert.deepEqual(out.data.companionOutfits.owned, SCREENSHOT_OWNED)

  // 整包历史默认层（帽/镜/衣/背/手持/徽章）也全部清掉
  const full = migrateLegacyDefaultWear({
    companionOutfits: { owned: SCREENSHOT_OWNED, layers: { ...HISTORY } }
  })
  assert.equal(full.result.migrated, true)
  for (const slot of ['headwear', 'glasses', 'top', 'back', 'tool', 'badge']) {
    assert.equal(full.data.companionOutfits.layers[slot], '', slot)
  }
  assert.deepEqual(full.data.companionOutfits.owned, SCREENSHOT_OWNED)
})

test('2.1.6 老档迁移：已购买整套历史件（含成就徽章）保留穿戴，不误删付费件', () => {
  const owned = [...HISTORY_PAID, 'history-badge'].sort()
  const raw = {
    companionOutfits: {
      owned,
      layers: { ...HISTORY }
    }
  }
  const norm = normalizeCompanionFields(raw)
  assert.equal(norm.companionOutfits.layers.top, 'history-robe')
  assert.equal(norm.companionOutfits.layers.badge, 'history-badge')
  const out = migrateLegacyDefaultWear(raw)
  assert.equal(out.reason, 'nochange')
  assert.equal(out.result.migrated, false)
  assert.deepEqual(norm.companionOutfits.owned, owned)
})

test('2.1.6 老档迁移：空档与已干净档不写盘，不产生新字段', () => {
  const empty = migrateLegacyDefaultWear({})
  assert.equal(empty.reason, 'nochange')
  assert.equal(empty.result.migrated, false)
  const clean = migrateLegacyDefaultWear(normalizeCompanionFields({ companionOutfits: { owned: ['top-robe'], layers: { top: 'top-robe' } } }))
  assert.equal(clean.reason, 'nochange')
})

test('2.1.6 表情：思考下架并回退平静；心情 20-39 同样回落平静', () => {
  for (const key of ['think', 'thinking', 'sad', 'low', 'down', 'THINK', ' Think ']) {
    assert.equal(normalizeExpression(key), 'calm', key)
  }
  assert.equal(normalizeExpression('calm'), 'calm')
  assert.equal(normalizeExpression('happy'), 'happy')
  assert.equal(normalizeExpression('surprise'), 'surprise')
  assert.equal(normalizeExpression(''), '')
  assert.equal(normalizeExpression('unknown'), '')
  assert.equal(moodNumberToEnum(10), 'calm')
  assert.equal(moodNumberToEnum(30), 'calm')
  assert.equal(moodNumberToEnum(39), 'calm')
  assert.equal(moodNumberToEnum(60), 'happy')
  assert.equal(adaptLayers({}, 30, 'history').look.mood, 'calm')
})

test('2.1.6 3D 嘴型只保留 calm/happy/surprise；旧 mouth-think 调用回退 calm', () => {
  const rig = buildStarSproutAccessories()
  const names = []
  rig.root.traverse((node) => { if (/^mouth-/.test(node.name)) names.push(node.name) })
  assert.deepEqual(names.sort(), ['mouth-calm', 'mouth-happy', 'mouth-surprise'])
  rig.setMood('think')
  assert.equal(rig.root.getObjectByName('mouth-calm').visible, true)
  assert.equal(rig.root.getObjectByName('mouth-happy').visible, false)
  rig.setMood('calm')
  assert.equal(rig.root.getObjectByName('mouth-calm').visible, true)
})

test('2.1.6 表情选择器隐藏思考，仅保留平静/开心/惊讶', () => {
  const source = read('src/packageQuiz/companion/companion.vue')
  const block = source.match(/const face3dOptions = \[([\s\S]*?)\n\]/)?.[1] || ''
  assert.ok(block.includes("key: 'calm'"))
  assert.ok(block.includes("key: 'happy'"))
  assert.ok(block.includes("key: 'surprise'"))
  assert.equal(block.includes("'think'"), false)
  assert.equal(block.includes('思考'), false)
})

test('2.1.6 内置罗盘不作为初始胸章显示', () => {
  const source = read('src/v3/scene.js')
  assert.equal(/compass\.visible\s*=\s*!this\.wardrobeMode/.test(source), false)
  assert.ok(/compass\.visible\s*=\s*false/.test(source))
})

test('2.1.7 试穿页浮动小预览：全身跟随 look、层级别被衣橱盖住、避让 dock、点击打开试穿弹层', () => {
  const source = read('src/packageQuiz/companion/companion.vue')
  const floatTag = source.match(/<view v-if="!previewOpen" class="partner-float"[\s\S]*?<\/view>/)?.[0] || ''
  assert.ok(floatTag.includes('data-role="tryon-float"'))
  assert.ok(floatTag.includes('@tap="openPreview"'))
  assert.equal(floatTag.includes('scrollToHero'), false)
  assert.ok(floatTag.includes('view="full"'))
  assert.ok(floatTag.includes(':layers="previewLayers"'))
  assert.ok(floatTag.includes('floatLift'))
  assert.equal(source.includes('const scrollToHero'), false)
  assert.ok(source.includes('const readScrollY'))
  assert.ok(source.includes('const keepScrollY'))
  assert.ok(source.includes('const openPreview = async'))
  assert.ok(source.includes('const closePreview = () =>'))
  const wardrobeCss = source.match(/\.partner-wardrobe \{[^}]*\}/)?.[0] || ''
  assert.equal(/z-index\s*:\s*17/.test(wardrobeCss), false)
  const floatCss = source.match(/\.partner-float \{[^}]*\}/)?.[0] || ''
  assert.match(floatCss, /position:\s*fixed/)
  assert.match(floatCss, /z-index:\s*24/)
  assert.match(floatCss, /bottom:\s*calc\(88px/)
  assert.ok(source.includes('const updateFloatLayout'))
  assert.ok(source.includes("document.querySelector('.pw-dock')"))
  assert.ok(source.includes('vh - rect.top + 12'))
  assert.ok(source.includes("window.addEventListener('scroll', scheduleFloatLayout"))
  assert.ok(source.includes('watch(tryOnCount'))
  // 商店页复用 PartnerWardrobe 但不渲染伙伴页浮窗
  assert.equal(read('src/components/PartnerWardrobe.vue').includes('partner-float'), false)
  assert.equal(read('src/pages/profile/profile.vue').includes('partner-float'), false)
})

test('2.1.6 旅途收藏预览：三件已映射收藏走 256 WebP，未映射才回退旧 2D', () => {
  const expected = {
    'his-004': '半两钱',
    'his-014': '郑和宝船模型',
    'his-018': '青铜爵'
  }
  for (const [id, name] of Object.entries(expected)) {
    const item = collectibleById(id)
    assert.equal(item.name, name)
    const visual = resolveCollectionObject({ item, owned: true, context: 'list' })
    assert.equal(visual.kind, 'mapped')
    assert.equal(visual.src, `/static/collection-3d/v1.1/images/list-256/${id}.webp`)
    assert.equal(visual.sources[0], visual.src)
    assert.equal(visual.imageWidth, 256)
    assert.equal(visual.imageHeight, 256)
  }
  const unmapped = resolveCollectionObject({
    item: { id: 'test-unmapped', name: '未映射藏品', asset: '/static/collect/test-unmapped.webp' },
    owned: true,
    context: 'list'
  })
  assert.equal(unmapped.kind, 'legacy-2d')
  assert.equal(unmapped.src, '/static/collect/test-unmapped.webp')

  const source = read('src/packageQuiz/companion/companion.vue')
  assert.ok(source.includes("import CollectionObjectImage from '../collection/CollectionObjectImage.vue'"))
  assert.ok(source.includes('<CollectionObjectImage class="collection-entry-img" :item="item" :owned="true" context="list" :lazy-load="false" />'))
  assert.equal(source.includes('collectionFailed[item.id] ? PLACEHOLDER_ASSET : item.asset'), false)
})
