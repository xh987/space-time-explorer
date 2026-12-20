import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  resolveCollectionObject,
  nextImageStep,
  nextImageSource,
  withRetryQuery,
  stripRetryQuery,
  LOCAL_PLACEHOLDER_SRC,
  PLACEHOLDER_ASSET
} from '../src/packageQuiz/collection/object-assets.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const IMG_COMPONENT = path.join(ROOT, 'src/packageQuiz/collection/CollectionObjectImage.vue')
const PAGE = path.join(ROOT, 'src/packageQuiz/collection/collection.vue')
const LOCAL_MODULE = path.join(ROOT, 'src/packageQuiz/collection/local-placeholder.mjs')
const PLACEHOLDER_FILE = path.join(ROOT, 'src/static/collect/placeholder.webp')

const root = '/static/collection-3d/v1.1'
const item = (id, asset = `/static/collect/${id}.webp`) => ({ id, asset, name: id, rarity: 'common' })

test('DEF-03 本地内联占位图与 placeholder.webp 字节一致且无需网络请求', () => {
  assert.equal(PLACEHOLDER_ASSET, '/static/collect/placeholder.webp')
  assert.ok(LOCAL_PLACEHOLDER_SRC.startsWith('data:image/webp;base64,'), '本地占位图为 data URI')
  const raw = Buffer.from(LOCAL_PLACEHOLDER_SRC.split(',')[1], 'base64')
  const disk = fs.readFileSync(PLACEHOLDER_FILE)
  assert.ok(raw.equals(disk), '内联占位图与 src/static/collect/placeholder.webp 完全一致')
  assert.equal(raw.subarray(0, 4).toString('ascii'), 'RIFF')
  assert.equal(raw.subarray(8, 12).toString('ascii'), 'WEBP')
  const mod = fs.readFileSync(LOCAL_MODULE, 'utf8')
  assert.ok(mod.includes('data:image/webp;base64,'))
  assert.equal(/https?:\/\//.test(mod), false, '本地占位模块不引用网络地址')
})

test('DEF-03 768/旧图/网络 placeholder 全部 504 后逐级落到本地占位图，source 永不为空且不循环', () => {
  const detail = resolveCollectionObject({ item: item('his-001'), owned: true, context: 'detail', root })
  assert.deepEqual(detail.sources, [
    `${root}/images/detail-768/his-001.webp`,
    '/static/collect/his-001.webp',
    PLACEHOLDER_ASSET
  ])
  // 模拟全部网络地址都 504：沿 nextImageStep 走完
  let cur = detail.src
  const steps = []
  for (let i = 0; i < 20; i += 1) {
    const step = nextImageStep(detail, cur)
    assert.ok(step.src !== '', '任意一步都不会返回空字符串')
    if (!step.src) break
    cur = step.src
    steps.push(step)
  }
  assert.deepEqual(steps.map((step) => step.src), [
    '/static/collect/his-001.webp',
    PLACEHOLDER_ASSET,
    LOCAL_PLACEHOLDER_SRC
  ])
  assert.equal(steps[0].usedLocalPlaceholder, false)
  assert.equal(steps[1].usedLocalPlaceholder, false)
  assert.equal(steps[2].usedLocalPlaceholder, true)
  assert.equal(steps[2].exhausted, true)
  assert.equal(cur, LOCAL_PLACEHOLDER_SRC)
  // 已落到本地占位后再触发 error：保持当前 data URI，不再跳转或置空
  const last = nextImageStep(detail, LOCAL_PLACEHOLDER_SRC)
  assert.equal(last.src, null)
  assert.equal(last.exhausted, true)
  assert.ok(nextImageSource(detail, PLACEHOLDER_ASSET) === null, '原有回退终点不变')

  // 旧图已失败时：768 -> placeholder -> 本地占位
  const noLegacy = resolveCollectionObject({ item: item('his-001'), owned: true, context: 'detail', root, legacyFailed: true })
  assert.deepEqual(noLegacy.sources, [`${root}/images/detail-768/his-001.webp`, PLACEHOLDER_ASSET])
  assert.equal(nextImageStep(noLegacy, noLegacy.src).src, PLACEHOLDER_ASSET)
  const toLocal = nextImageStep(noLegacy, PLACEHOLDER_ASSET)
  assert.equal(toLocal.src, LOCAL_PLACEHOLDER_SRC)
  assert.equal(toLocal.usedLocalPlaceholder, true)

  // 未获得通用星印同样不空白
  for (const context of ['list', 'detail']) {
    const locked = resolveCollectionObject({ item: item('his-009'), owned: false, context, root })
    let src = locked.src
    for (let i = 0; i < 10; i += 1) {
      const step = nextImageStep(locked, src)
      if (!step.src) break
      src = step.src
    }
    assert.equal(src, LOCAL_PLACEHOLDER_SRC, `locked ${context}`)
  }

  // 来源只剩网络 placeholder：失败后仍落本地占位
  const onlyPlaceholder = { sources: [PLACEHOLDER_ASSET], src: PLACEHOLDER_ASSET }
  assert.equal(nextImageStep(onlyPlaceholder, PLACEHOLDER_ASSET).src, LOCAL_PLACEHOLDER_SRC)
  const empty = { sources: [], src: '' }
  assert.equal(nextImageStep(empty, '').src, LOCAL_PLACEHOLDER_SRC)
})

test('DEF-03 重试参数不会破坏回退链，重试同一首图不会原地死循环', () => {
  const detail = resolveCollectionObject({ item: item('his-009'), owned: true, context: 'detail', root })
  assert.equal(withRetryQuery(detail.src, 0), detail.src)
  assert.equal(withRetryQuery(detail.src, 2), `${detail.src}?_retry=2`)
  assert.equal(withRetryQuery('https://cdn.example.test/a.webp?x=1', 3), 'https://cdn.example.test/a.webp?x=1&_retry=3')
  assert.equal(withRetryQuery(LOCAL_PLACEHOLDER_SRC, 3), LOCAL_PLACEHOLDER_SRC, 'data URI 不加 query')
  assert.equal(stripRetryQuery(`${detail.src}?_retry=2`), detail.src)
  assert.equal(stripRetryQuery('https://cdn.example.test/a.webp?x=1&_retry=3'), 'https://cdn.example.test/a.webp?x=1')
  assert.equal(stripRetryQuery(detail.src), detail.src)

  // 重试后当前 src 带 _retry 参数，仍按来源表前进到下一个来源
  const retried = withRetryQuery(detail.src, 1)
  const step = nextImageStep(detail, retried)
  assert.equal(step.src, '/static/collect/his-009.webp')
  assert.equal(step.usedLocalPlaceholder, false)
})

test('DEF-03 组件/页面接线：本地占位 + 重试入口 + 详情重试同时重启实时 3D，实时失败仍回退', () => {
  const component = fs.readFileSync(IMG_COMPONENT, 'utf8')
  assert.ok(component.includes('LOCAL_PLACEHOLDER_SRC'))
  assert.ok(component.includes('nextImageStep'))
  assert.ok(component.includes('withRetryQuery'))
  assert.ok(component.includes('图片加载失败'))
  assert.ok(component.includes('collection-object-image__retry'))
  assert.ok(component.includes('@tap.stop="retryLoad"'))
  assert.ok(component.includes("emit('retry'"))
  assert.ok(component.includes("props.context === 'detail' && localFallback.value"))
  // onError 分支不再把 currentSrc 置空（只有 retryLoad 清空后下一帧恢复以强制重载）
  const onErrorBody = component.slice(component.indexOf('function onError()'), component.indexOf('// 断网/504 后用户点重试'))
  assert.equal(/currentSrc\.value\s*=\s*''/.test(onErrorBody), false)
  assert.ok(onErrorBody.includes('currentSrc.value = LOCAL_PLACEHOLDER_SRC'))

  const page = fs.readFileSync(PAGE, 'utf8')
  assert.ok(page.includes('@retry="onDetailImageRetry"'))
  assert.ok(page.includes('const onDetailImageRetry = (itemId) =>'))
  const retryBody = page.slice(page.indexOf('const onDetailImageRetry'), page.indexOf('const doExclusive'))
  assert.ok(retryBody.includes('closeLiveViewer()'))
  assert.ok(retryBody.includes('if (detailLiveEligible.value) startLive3d(id)'))
  // 实时 3D 失败/超时仍然关闭 viewer 回退到静态图/本地占位，而不是把图位清空
  assert.ok(page.includes('// GLB 加载失败/超时：保留静态图占位，释放 canvas 与上下文'))
  assert.ok(page.includes("onFallback: fallbackToStatic"))
  assert.ok(page.includes("onContextLost: () => fallbackToStatic('context-lost')"))
})
