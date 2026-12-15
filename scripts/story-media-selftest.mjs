#!/usr/bin/env node
/**
 * story-media-selftest.mjs — 引子配图/朗读自测
 *
 * 1. 纯函数：字段归一化（image/images/figure、voice/audio、路径、顺序、去重）
 * 2. 真实内容：25 册引子可解析，data/static 两份一致；
 *    图片必须落在发布脚本的图片白名单目录、音频必须在 audio/，且文件存在。
 *
 * 用法：node scripts/story-media-selftest.mjs
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  normalizeStoryImages,
  normalizeStoryNarration,
  normalizeStoryMedia,
  normalizeStoryMediaPath
} from '../src/utils/storyMedia.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const STATIC_DIR = join(ROOT, 'src', 'static')
const INTRO_DIRS = [
  { label: 'data', dir: join(ROOT, 'src', 'data', 'story-intros') },
  { label: 'static', dir: join(STATIC_DIR, 'story-intros') }
]

// 与 scripts/publish-content.mjs 的白名单保持一致：只有这些目录里的图片/音频能热更
const IMAGE_DIRS = ['geo-map', 'media', 'partner-art', 'images/history', 'icons']
const IMAGE_EXT_RE = /\.(webp|png|jpe?g|svg)$/i
const AUDIO_DIR = 'audio'
const AUDIO_EXT_RE = /\.(m4a|mp3|ogg|wav|aac)$/i

let passed = 0
function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`[story-media] ok ${name}`)
  } catch (err) {
    console.error(`[story-media] FAIL ${name}`)
    throw err
  }
}

test('路径归一化：去掉 ./、前导 / 与 static/', () => {
  assert.equal(normalizeStoryMediaPath('./static/media/story/a.webp'), 'media/story/a.webp')
  assert.equal(normalizeStoryMediaPath('/static/audio/story/a.m4a'), 'audio/story/a.m4a')
  assert.equal(normalizeStoryMediaPath('media\\story\\a.webp'), 'media/story/a.webp')
  assert.equal(normalizeStoryMediaPath('https://example.com/a.webp'), 'https://example.com/a.webp')
  assert.equal(normalizeStoryMediaPath('data:image/webp;base64,AAAA'), 'data:image/webp;base64,AAAA')
  assert.equal(normalizeStoryMediaPath(''), '')
  assert.equal(normalizeStoryMediaPath(null), '')
})

test('字段全缺时保持空媒体（老数据行为不变）', () => {
  const media = normalizeStoryMedia({ open: '开篇', clues: [], close: '收束' })
  assert.deepEqual(media.images, [])
  assert.deepEqual(media.narration, { open: '', close: '' })
})

test('legacy figure 单图照旧解析，保留 caption/credit', () => {
  const images = normalizeStoryImages({
    figure: {
      src: 'media/story/a.webp',
      caption: '图注',
      credit: '来源',
      source: 'https://example.com',
      license: 'CC0'
    }
  })
  assert.equal(images.length, 1)
  assert.equal(images[0].src, 'media/story/a.webp')
  assert.equal(images[0].caption, '图注')
  assert.equal(images[0].credit, '来源')
  assert.equal(images[0].license, 'CC0')
})

test('images 数组按给定顺序渲染并去重', () => {
  const images = normalizeStoryImages({
    images: [
      { src: 'media/story/a.webp', caption: '一' },
      'media/story/b.webp',
      { src: 'media/story/a.webp', caption: '重复' },
      { src: 'media/story/c.webp', caption: '三' }
    ]
  })
  assert.deepEqual(images.map((item) => item.src), [
    'media/story/a.webp',
    'media/story/b.webp',
    'media/story/c.webp'
  ])
  assert.equal(images[0].caption, '一')
  assert.equal(images[2].caption, '三')
})

test('image 支持单对象与数组，且优先于 legacy figure', () => {
  const single = normalizeStoryImages({ image: { src: 'media/story/a.webp' } })
  assert.deepEqual(single.map((item) => item.src), ['media/story/a.webp'])

  const list = normalizeStoryImages({
    image: ['media/story/a.webp', { src: 'media/story/b.webp' }],
    figure: { src: 'media/story/legacy.webp' }
  })
  assert.deepEqual(list.map((item) => item.src), ['media/story/a.webp', 'media/story/b.webp'])
})

test('坏条目被丢弃，不抛异常', () => {
  assert.deepEqual(normalizeStoryImages({ images: [null, 1, {}, { src: '' }] }), [])
  assert.deepEqual(normalizeStoryImages(null), [])
  assert.deepEqual(normalizeStoryNarration(null), { open: '', close: '' })
})

test('voice 字符串视为开头朗读', () => {
  assert.deepEqual(normalizeStoryNarration({ voice: './static/audio/story/a.m4a' }), {
    open: 'audio/story/a.m4a',
    close: ''
  })
})

test('voice.open / voice.close 同时解析', () => {
  assert.deepEqual(
    normalizeStoryNarration({
      voice: { open: 'audio/story/a-open.m4a', close: { src: 'audio/story/a-close.m4a' } }
    }),
    { open: 'audio/story/a-open.m4a', close: 'audio/story/a-close.m4a' }
  )
})

test('voice 优先，audio 作为同义兜底', () => {
  assert.deepEqual(normalizeStoryNarration({ audio: 'audio/story/b.m4a' }), {
    open: 'audio/story/b.m4a',
    close: ''
  })
  assert.deepEqual(
    normalizeStoryNarration({
      voice: { open: 'audio/story/a.m4a' },
      audio: 'audio/story/b.m4a'
    }),
    { open: 'audio/story/a.m4a', close: '' }
  )
})

function listJson(dir) {
  return readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
}

let chapters = 0
let imageCount = 0
let narrationCount = 0
const perDir = {}

for (const target of INTRO_DIRS) {
  if (!existsSync(target.dir)) {
    throw new Error(`${target.label} 引子目录不存在：${target.dir}`)
  }
  let dirImages = 0
  let dirNarration = 0
  for (const file of listJson(target.dir)) {
    const book = JSON.parse(readFileSync(join(target.dir, file), 'utf8'))
    for (const [tag, item] of Object.entries(book)) {
      const media = normalizeStoryMedia(item)
      for (const image of media.images) {
        dirImages += 1
        assert.ok(
          !/^(https?:|data:|blob:)/i.test(image.src),
          `${target.label}/${file} ${tag} 图片应为相对 static 路径：${image.src}`
        )
        assert.match(image.src, IMAGE_EXT_RE, `${target.label}/${file} ${tag} 图片扩展名不在白名单：${image.src}`)
        assert.ok(
          IMAGE_DIRS.some((dir) => image.src === dir || image.src.startsWith(dir + '/')),
          `${target.label}/${file} ${tag} 图片不在可热更白名单目录：${image.src}`
        )
        assert.ok(existsSync(join(STATIC_DIR, image.src)), `${target.label}/${file} ${tag} 图片文件不存在：${image.src}`)
      }
      for (const src of [media.narration.open, media.narration.close]) {
        if (!src) continue
        dirNarration += 1
        assert.ok(
          !/^(https?:|data:|blob:)/i.test(src),
          `${target.label}/${file} ${tag} 朗读应为相对 static 路径：${src}`
        )
        assert.match(src, AUDIO_EXT_RE, `${target.label}/${file} ${tag} 朗读扩展名不在白名单：${src}`)
        assert.ok(
          src.startsWith(AUDIO_DIR + '/'),
          `${target.label}/${file} ${tag} 朗读不在 ${AUDIO_DIR}/ 白名单目录：${src}`
        )
        assert.ok(existsSync(join(STATIC_DIR, src)), `${target.label}/${file} ${tag} 朗读文件不存在：${src}`)
      }
    }
  }
  perDir[target.label] = { books: listJson(target.dir).length, images: dirImages, narrations: dirNarration }
  if (target.label === 'data') {
    chapters = listJson(target.dir).reduce(
      (sum, file) => sum + Object.keys(JSON.parse(readFileSync(join(target.dir, file), 'utf8'))).length,
      0
    )
    imageCount = dirImages
    narrationCount = dirNarration
  }
}

// data 与 static 必须语义一致，否则小程序和 H5 看到不同引子
for (const file of listJson(INTRO_DIRS[0].dir)) {
  const dataText = readFileSync(join(INTRO_DIRS[0].dir, file), 'utf8')
  const staticFile = join(INTRO_DIRS[1].dir, file)
  assert.ok(existsSync(staticFile), `static 缺引子文件：${file}`)
  assert.deepEqual(
    JSON.parse(dataText),
    JSON.parse(readFileSync(staticFile, 'utf8')),
    `data/static 引子不一致：${file}`
  )
}

console.log(
  `[story-media] 内容盘点：${chapters} 条引子，配图 ${imageCount} 条，朗读 ${narrationCount} 条` +
    `（data ${perDir.data.books} 册 / static ${perDir.static.books} 册）`
)
console.log(`[story-media] ✅ ${passed} 项纯函数用例 + 真实内容路径校验全部通过`)
