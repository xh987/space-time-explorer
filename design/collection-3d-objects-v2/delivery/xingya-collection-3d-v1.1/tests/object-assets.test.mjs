import test from 'node:test'
import assert from 'node:assert/strict'
import {
  OBJECT_3D_MAP,
  resolveCollectionObject,
  nextImageSource,
  configureObjectRoot
} from '../source/object-assets.mjs'

const root = 'https://cdn.example.test/collection-3d/v1.1/'
const item = (id, asset = `/static/collect/${id}.webp`) => ({ id, asset, name: id, rarity: 'common' })

test('only two collectible IDs and one independent achievement are mapped', () => {
  assert.deepEqual(Object.keys(OBJECT_3D_MAP).sort(), ['challenge_star_300', 'his-005', 'his-009'])
})

test('owned bamboo uses 286 list WebP and never WebGL in list', () => {
  const v = resolveCollectionObject({ item: item('his-005'), owned: true, context: 'list', root })
  assert.equal(v.model, 'bamboo')
  assert.equal(v.src, 'https://cdn.example.test/collection-3d/v1.1/assets/list/bamboo.webp')
  assert.equal(v.glbUrl, 'https://cdn.example.test/collection-3d/v1.1/models/bamboo.glb')
  assert.equal(v.liveEligible, false)
  assert.ok(v.sources.includes('/static/collect/his-005.webp'))
})

test('owned compass detail can use live GLB', () => {
  const v = resolveCollectionObject({ item: item('his-009'), owned: true, context: 'detail', root })
  assert.equal(v.src, 'https://cdn.example.test/collection-3d/v1.1/assets/rendered/compass.webp')
  assert.equal(v.liveEligible, true)
})

test('every unowned item resolves only to the generic seal', () => {
  for (const id of ['his-005', 'his-009', 'geo-020', 'unknown-real-item']) {
    const real = item(id, `/secret/${id}.webp`)
    const v = resolveCollectionObject({ item: real, owned: false, context: 'detail', root })
    assert.equal(v.kind, 'locked')
    assert.equal(v.model, 'locked')
    assert.equal(v.glbUrl, null)
    assert.equal(v.liveEligible, false)
    assert.ok(v.sources.every(src => !src.includes(id) || id === 'unknown-real-item'))
    assert.ok(!v.sources.includes(real.asset))
    assert.equal(v.displayName, '未发现')
  }
})

test('achievement is not live in collection unless explicitly allowed', () => {
  const achievement = item('challenge_star_300', '/achievement/star.png')
  const normal = resolveCollectionObject({ item: achievement, owned: true, context: 'detail', root })
  assert.equal(normal.model, 'achievement')
  assert.equal(normal.liveEligible, false)
  const allowed = resolveCollectionObject({
    item: achievement, owned: true, context: 'detail', root, allowAchievementLive: true
  })
  assert.equal(allowed.liveEligible, true)
})

test('unmapped owned items keep original 2D and no GLB', () => {
  const v = resolveCollectionObject({ item: item('his-001'), owned: true, context: 'detail', root })
  assert.equal(v.kind, 'legacy-2d')
  assert.equal(v.src, '/static/collect/his-001.webp')
  assert.equal(v.glbUrl, null)
  assert.equal(v.liveEligible, false)
})

test('broken mapped image advances through PNG and original art without loops', () => {
  const v = resolveCollectionObject({ item: item('his-005'), owned: true, root })
  assert.equal(nextImageSource(v, v.sources[0]), v.sources[1])
  let src = v.src
  const seen = []
  while (src) {
    seen.push(src)
    src = nextImageSource(v, src)
  }
  assert.equal(seen.length, v.sources.length)
  assert.equal(nextImageSource(v, seen.at(-1)), null)
})

test('legacy failure skips original art but keeps placeholder', () => {
  const v = resolveCollectionObject({
    item: item('his-001'), owned: true, legacyFailed: true
  })
  assert.deepEqual(v.sources, ['/static/collect/placeholder.webp'])
})

test('configureObjectRoot normalizes trailing slash', () => {
  assert.equal(configureObjectRoot(root), 'https://cdn.example.test/collection-3d/v1.1')
  configureObjectRoot('')
})
