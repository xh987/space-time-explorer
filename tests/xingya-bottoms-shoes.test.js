import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import {
  ITEM_MAP, SLOT_ORDER, SLOT_RENDER_ORDER, visibleLayers, lookItem, resolveLook
} from '../src/v3/catalog.js'
import {
  BOTTOMS_SHOES_ITEMS, BOTTOMS_SHOES_ITEM_MAP, BOTTOMS_SHOES_DESIGN
} from '../src/v3/bottoms-shoes-catalog.js'
import {
  LOWER_MASK_PART, resolveLowerRecolor, paintLowerRegions, hexToRgb
} from '../src/v3/lower-layers.js'
import { recolorXingyaImageData } from '../src/v3/appearance.js'
import {
  adaptLayers, layersToLook
} from '../src/v3/look-adapter.js'
import {
  lookSignature, lookSnapshotKey, AVATAR_BASE_VERSION, AVATAR_RENDER_VERSION
} from '../src/v3/look-snapshot.js'
import {
  WARDROBE_SLOTS, SLOT_ITEMS, itemById, layerOwnedBy
} from '../src/utils/partnerItems.js'
import { shelfItemsOfSlot } from '../src/utils/partnerShelf.js'
import { buyLayer, wearLayer, composeTryOnLayers } from '../src/utils/companion.js'
import { normalizeCompanionLayers } from '../src/utils/layerMerge.js'
import { parseAccessoryGlb } from '../src/v3/wearables.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const STATIC = path.join(ROOT, 'src/static')
const BASE_GLB = path.join(STATIC, 'xingya-base.glb')
const ORIGINAL_MASK = path.join(STATIC, 'xingya-mask.png')
const LOWER_MASK = path.join(STATIC, BOTTOMS_SHOES_DESIGN.lowerMaskPath.replace(/^static\//, ''))

// 包内 items.json（xingya-bottoms-shoes-batch1）对照：id, 名称, 槽位, 价格, 面数, 尺寸
const EXPECTED = [
  ['bot-pants', '长裤', 'bottom', 150, 1452, true, [-0.60783, 0.315, -0.345], [0.60783, 0.981, 0.355]],
  ['bot-cargo', '工装裤', 'bottom', 190, 3252, true, [-0.62299, 0.315, -0.345], [0.62299, 0.981, 0.355]],
  ['b7-bottom-cloud-jogger', '云朵束脚裤', 'bottom', 180, 3484, false, [-0.60683, 0.31, -0.345], [0.60683, 0.981, 0.355]],
  ['b7-bottom-star-shorts', '星章短裤套装', 'bottom', 170, 1792, false, [-0.64384, 0.335, -0.345], [0.64384, 0.981, 0.355]],
  ['shoe-sneaker', '帆布鞋', 'shoes', 120, 4264, true, [-0.57819, 0.012, -0.2854], [0.57819, 0.4, 0.577]],
  ['shoe-boot', '短靴', 'shoes', 150, 3648, true, [-0.67341, 0.012, -0.34158], [0.67341, 0.473, 0.577]],
  ['shoe-tall', '长靴', 'shoes', 180, 3936, true, [-0.68541, 0.012, -0.3535], [0.68541, 0.653, 0.577]],
  ['b7-shoe-orbit-runner', '星轨运动鞋', 'shoes', 200, 6208, false, [-0.58165, 0.004, -0.28884], [0.58165, 0.42, 0.577]]
]

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function readPng(file) {
  const buf = fs.readFileSync(file)
  assert.equal(buf.readUInt32BE(0), 0x89504e47)
  let off = 8
  let width = 0
  let height = 0
  let colorType = 0
  const chunks = []
  while (off < buf.length) {
    const len = buf.readUInt32BE(off)
    const type = buf.toString('ascii', off + 4, off + 8)
    const data = buf.subarray(off + 8, off + 8 + len)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      assert.equal(data[8], 8)
      colorType = data[9]
      assert.equal(data[12], 0)
    } else if (type === 'IDAT') chunks.push(data)
    else if (type === 'IEND') break
    off += 12 + len
  }
  const bpp = colorType === 2 ? 3 : colorType === 6 ? 4 : 0
  assert.ok(bpp > 0)
  const raw = zlib.inflateSync(Buffer.concat(chunks))
  const stride = width * bpp
  const out = new Uint8Array(width * height)
  let prev = new Uint8Array(stride)
  let cur = new Uint8Array(stride)
  for (let y = 0; y < height; y += 1) {
    const base = y * (stride + 1)
    const filter = raw[base]
    for (let x = 0; x < stride; x += 1) {
      const val = raw[base + 1 + x]
      const a = x >= bpp ? cur[x - bpp] : 0
      const b = prev[x]
      const c = x >= bpp ? prev[x - bpp] : 0
      let recon = val
      if (filter === 1) recon = (val + a) & 0xff
      else if (filter === 2) recon = (val + b) & 0xff
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 0xff
      else if (filter === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
        recon = (val + pr) & 0xff
      }
      cur[x] = recon
    }
    for (let x = 0; x < width; x += 1) out[y * width + x] = cur[x * bpp]
    const tmp = prev
    prev = cur
    cur = tmp
  }
  return { width, height, data: out }
}

function webpSize(buf) {
  const tag = buf.toString('ascii', 12, 16)
  if (tag === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)]
  if (tag === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff]
  if (tag === 'VP8L') {
    const b1 = buf[21]
    const b2 = buf[22]
    const b3 = buf[23]
    const b4 = buf[24]
    return [1 + (((b2 & 0x3f) << 8) | b1), 1 + (((b4 & 0xf) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6))]
  }
  return null
}

test('裤装/鞋首批 8 件进入 3D 目录与正式货架：5 件旧商品复用原条目，3 件新设计各 1 条', () => {
  assert.equal(BOTTOMS_SHOES_ITEMS.length, 8)
  assert.equal(BOTTOMS_SHOES_ITEM_MAP.size, 8)
  assert.equal(new Set(BOTTOMS_SHOES_ITEMS.map((item) => item.id)).size, 8)
  for (const [id, name, slot, price, triangles, legacy] of EXPECTED) {
    const item = ITEM_MAP.get(id)
    assert.ok(item, `${id} 应在 3D 目录`)
    assert.equal(item, BOTTOMS_SHOES_ITEM_MAP.get(id))
    assert.equal(item.name, name, id)
    assert.equal(item.slot, slot, id)
    assert.equal(item.price, price, id)
    assert.equal(item.kind, 'buy', id)
    assert.equal(item.visibility, 'full', id)
    assert.equal(item.triangles, triangles, id)
    assert.equal(item.legacyFormalId, legacy, id)
    assert.equal(item.model, `static/xingya-bottoms-shoes/${id}.glb`, id)
    assert.equal(item.productImage, `/static/xingya-bottoms-shoes/products/${id}-176.png`, id)
    assert.equal(item.thumbImage, `/static/xingya-thumbs/${id}.webp`, id)
    assert.ok(item.color && /^#[0-9a-f]{6}$/i.test(item.color), id)
    assert.equal(item.exposeThighs, id === 'b7-bottom-star-shorts', id)
    assert.equal(item.coversBootShaft, ['shoe-boot', 'shoe-tall'].includes(id), id)

    const formal = itemById(id)
    assert.ok(formal, `${id} 应在商店目录`)
    assert.equal(formal.name, name)
    assert.equal(formal.slot, slot)
    assert.equal(formal.price, price, `${id} 价格不得漂移`)
    assert.equal(formal.visibility, 'full', id)
    assert.equal(formal.minSize, 327, `${id} 裤鞋仅全身档显示`)
    assert.equal(formal.kind, 'buy', id)
    assert.equal(formal.thumbImage, `/static/xingya-thumbs/${id}.webp`, id)
    assert.equal(formal.theme, 'b7', id)
    assert.equal(formal.color, item.color, id)
  }
  // 旧 5 件不重复上架；新 3 件各 1 条；bot-skirt 仍为旧件不上架
  const bottomIds = SLOT_ITEMS.bottom.map((row) => row[0])
  const shoesIds = SLOT_ITEMS.shoes.map((row) => row[0])
  assert.equal(new Set(bottomIds).size, bottomIds.length)
  assert.equal(new Set(shoesIds).size, shoesIds.length)
  assert.deepEqual(bottomIds.filter((id) => id === 'bot-pants').length, 1)
  assert.deepEqual(bottomIds.filter((id) => id === 'bot-cargo').length, 1)
  for (const id of ['shoe-sneaker', 'shoe-boot', 'shoe-tall']) assert.equal(shoesIds.filter((row) => row === id).length, 1)
  for (const id of ['b7-bottom-cloud-jogger', 'b7-bottom-star-shorts']) assert.equal(bottomIds.filter((row) => row === id).length, 1)
  assert.equal(shoesIds.filter((row) => row === 'b7-shoe-orbit-runner').length, 1)
  assert.deepEqual(shelfItemsOfSlot('bottom').map((item) => item.id), ['bot-pants', 'bot-cargo', 'b7-bottom-cloud-jogger', 'b7-bottom-star-shorts', 'b7-bottom-wide-denim', 'b7-bottom-side-track', 'b7-bottom-corduroy', 'b7-bottom-winter-cargo'])
  assert.deepEqual(shelfItemsOfSlot('shoes').map((item) => item.id), ['shoe-sneaker', 'shoe-boot', 'shoe-tall', 'b7-shoe-orbit-runner', 'b7-shoe-mary-jane', 'b7-shoe-high-canvas', 'b7-shoe-loafer', 'b7-shoe-trail'])
  assert.equal(shelfItemsOfSlot('bottom').some((item) => item.id === 'bot-skirt'), false)
  assert.ok(WARDROBE_SLOTS.includes('bottom') && WARDROBE_SLOTS.includes('shoes'))
  assert.ok(SLOT_ORDER.includes('bottom') && SLOT_ORDER.indexOf('bottom') > SLOT_ORDER.indexOf('top'))
  assert.ok(SLOT_ORDER.includes('shoes') && SLOT_ORDER.indexOf('shoes') > SLOT_ORDER.indexOf('bottom'))
  assert.equal(SLOT_RENDER_ORDER.bottom, 1)
  assert.equal(SLOT_RENDER_ORDER.shoes, 2)
})

test('基础 GLB 与原蒙版未修改；补充下半身蒙版单独存放且 role 统计符合候选', () => {
  assert.equal(sha256(BASE_GLB), BOTTOMS_SHOES_DESIGN.baseGlbSha256)
  assert.equal(sha256(ORIGINAL_MASK), BOTTOMS_SHOES_DESIGN.originalMaskSha256)
  assert.equal(sha256(LOWER_MASK), BOTTOMS_SHOES_DESIGN.lowerMaskSha256)
  assert.notEqual(sha256(ORIGINAL_MASK), sha256(LOWER_MASK), '补充蒙版必须是独立文件')
  // 原蒙版仍保留 beta.9 的 role5 头发（没被补充蒙版覆盖）
  const original = readPng(ORIGINAL_MASK)
  const lower = readPng(LOWER_MASK)
  assert.equal(original.width, 2048)
  assert.equal(lower.width, 2048)
  const counts = (img) => {
    const result = [0, 0, 0, 0, 0, 0]
    for (let i = 0; i < img.data.length; i += 1) result[img.data[i]] += 1
    return result
  }
  const o = counts(original)
  const l = counts(lower)
  assert.equal(o[5], 91289, '原蒙版头发 role5 保持不变')
  assert.equal(o[1], 2021598)
  assert.equal(l[0], 1645743)
  assert.equal(l[1], 2020903)
  assert.equal(l[2], 124038)
  assert.equal(l[3], 359882)
  assert.equal(l[4], 43738)
  assert.equal(l[5], 0, '补充蒙版只含 0-4')
  assert.deepEqual(LOWER_MASK_PART, { 2: 'pants', 3: 'boots' })
})

test('8 件 GLB 面数/体积/坐标/落地与 176 商品图、缩略图逐件校验', async () => {
  let totalTris = 0
  for (const [id, , , , triangles, , min, max] of EXPECTED) {
    const glbPath = path.join(STATIC, `xingya-bottoms-shoes/${id}.glb`)
    assert.ok(fs.existsSync(glbPath), `${id} GLB 缺失`)
    const buffer = fs.readFileSync(glbPath)
    const jsonLen = buffer.readUInt32LE(12)
    const json = JSON.parse(buffer.subarray(20, 20 + jsonLen).toString('utf8'))
    let tris = 0
    for (const mesh of json.meshes || []) {
      for (const prim of mesh.primitives) {
        const acc = json.accessors[prim.indices !== undefined ? prim.indices : prim.attributes.POSITION]
        tris += acc.count / 3
        assert.equal(json.materials[prim.material].alphaMode || 'OPAQUE', 'OPAQUE', `${id} 应为不透明`)
      }
    }
    assert.equal(tris, triangles, `${id} 面数`)
    totalTris += tris
    assert.equal(json.animations, undefined, `${id} 不应带自动动画`)
    const root = json.nodes.find((node) => node.name === id)
    assert.ok(root, `${id} 根节点`)
    assert.equal(root.translation, undefined, `${id} 不再套 position`)
    assert.equal(root.rotation, undefined, `${id} 不再套 rotation`)
    assert.equal(root.scale, undefined, `${id} 不再套 scale`)
    assert.equal(root.matrix, undefined, `${id} 不再套 matrix`)
    assert.equal(root.extras.slot, id.startsWith('bot-') || id.startsWith('b7-bottom-') ? 'bottom' : 'shoes')
    assert.equal(root.extras.baseGlbModified, false, `${id} 未改基础 GLB`)
    assert.ok(root.extras.coordinates.includes('normalized-v1-root'), `${id} 坐标口径`)

    // 用与运行时相同的 GLTFLoader 解析，核对世界包围盒与物品清单 fit 一致
    const scene = await parseAccessoryGlb(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength), ITEM_MAP.get(id))
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(scene)
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(box.min.getComponent(i) - min[i]) < 1e-3, `${id} bounds min[${i}]=${box.min.getComponent(i)}`)
      assert.ok(Math.abs(box.max.getComponent(i) - max[i]) < 1e-3, `${id} bounds max[${i}]=${box.max.getComponent(i)}`)
    }
    if (id.startsWith('shoe-') || id.startsWith('b7-shoe-')) {
      assert.ok(box.min.y >= 0 && box.min.y <= 0.013, `${id} 鞋底应落地 y=${box.min.y}`)
    } else {
      assert.ok(box.max.y > 0.98 && box.max.y < 0.99, `${id} 腰线贴合 y=${box.max.y}`)
    }

    const png = readPng(path.join(STATIC, `xingya-bottoms-shoes/products/${id}-176.png`))
    assert.equal(png.width, 176, `${id} 商品 PNG 宽`)
    assert.equal(png.height, 176, `${id} 商品 PNG 高`)
    const thumb = fs.readFileSync(path.join(STATIC, `xingya-thumbs/${id}.webp`))
    assert.deepEqual(webpSize(thumb), [176, 176], `${id} 缩略图 176`)
  }
  assert.equal(totalTris, 28036, '8 件合计面数')
  assert.ok(BOTTOMS_SHOES_DESIGN.packageSha256.startsWith('95f46377'))
})

test('下半身染色解析：长裤/短裤/低帮鞋/长靴组合与包内规则一致', () => {
  const catalog = BOTTOMS_SHOES_ITEM_MAP
  // 未穿裤鞋或仅上衣：不覆盖，保持原有配色
  assert.deepEqual(resolveLowerRecolor({}, catalog), { pants: null, boots: null, mode: 'unchanged' })
  assert.deepEqual(resolveLowerRecolor({ top: 'history-robe' }, catalog), { pants: null, boots: null, mode: 'unchanged' })
  // 长裤 + 低帮鞋：原靴区继续裤色，不露旧靴
  const longLow = resolveLowerRecolor({ bottom: 'bot-pants', shoes: 'shoe-sneaker' }, catalog)
  assert.equal(longLow.pants, '#45617d')
  assert.equal(longLow.boots, '#45617d')
  assert.equal(longLow.mode, 'long-pants+shoes')
  // 长裤 + 长靴：靴区跟靴色
  const longTall = resolveLowerRecolor({ bottom: 'bot-pants', shoes: 'shoe-tall' }, catalog)
  assert.equal(longTall.boots, '#41434f')
  // 短裤 + 低帮鞋：裤区肤色 + 袜子色，不露原长裤或旧靴
  const shortsLow = resolveLowerRecolor({ bottom: 'b7-bottom-star-shorts', shoes: 'shoe-sneaker' }, catalog)
  assert.equal(shortsLow.pants, '#f0c3a7')
  assert.equal(shortsLow.boots, '#f3ecd9')
  assert.equal(shortsLow.mode, 'shorts+shoes')
  // 短裤 + 星轨运动鞋（低帮）：旧靴区涂肤色
  const shortsRunner = resolveLowerRecolor({ bottom: 'b7-bottom-star-shorts', shoes: 'b7-shoe-orbit-runner' }, catalog)
  assert.equal(shortsRunner.pants, '#f0c3a7')
  assert.equal(shortsRunner.boots, '#f0c3a7')
  // 短裤 + 短靴/长靴：靴区跟靴色
  for (const bootId of ['shoe-boot', 'shoe-tall']) {
    const shortsBoot = resolveLowerRecolor({ bottom: 'b7-bottom-star-shorts', shoes: bootId }, catalog)
    assert.equal(shortsBoot.pants, '#f0c3a7')
    assert.equal(shortsBoot.boots, catalog.get(bootId).baseRecolor.boots)
  }
  // 仅短裤：腿肤色 + 短裤自带袜子色（不露默认棕靴）
  const shortsOnly = resolveLowerRecolor({ bottom: 'b7-bottom-star-shorts' }, catalog)
  assert.equal(shortsOnly.pants, '#f0c3a7')
  assert.equal(shortsOnly.boots, '#f3ecd9')
  assert.equal(shortsOnly.mode, 'shorts')
  // 仅长裤：旧靴区延续裤色深调，不露默认棕靴
  const longOnly = resolveLowerRecolor({ bottom: 'bot-pants' }, catalog)
  assert.equal(longOnly.pants, '#45617d')
  assert.equal(longOnly.boots, '#344b63')
  assert.equal(longOnly.mode, 'long-pants')
  // 仅鞋：腿部肤色 + 对应靴/袜/肤色
  assert.equal(resolveLowerRecolor({ shoes: 'shoe-sneaker' }, catalog).pants, '#f0c3a7')
  assert.equal(resolveLowerRecolor({ shoes: 'shoe-sneaker' }, catalog).boots, '#f3ecd9')
  assert.equal(resolveLowerRecolor({ shoes: 'shoe-boot' }, catalog).boots, '#76503b')
  assert.equal(resolveLowerRecolor({ shoes: 'b7-shoe-orbit-runner' }, catalog).boots, '#f0c3a7')
  // 4 裤 × 4 鞋全组合均可解析，长裤+低帮鞋 boots 必为裤色（不露旧靴）
  for (const bottom of BOTTOMS_SHOES_ITEMS.filter((item) => item.slot === 'bottom')) {
    for (const shoes of BOTTOMS_SHOES_ITEMS.filter((item) => item.slot === 'shoes')) {
      const res = resolveLowerRecolor({ bottom: bottom.id, shoes: shoes.id }, catalog)
      if (bottom.exposeThighs) {
        assert.equal(res.pants, '#f0c3a7', `${bottom.id}+${shoes.id} pants`)
        assert.equal(res.boots, shoes.coversBootShaft ? shoes.baseRecolor.boots : (shoes.bootRegionWithShorts || shoes.baseRecolor.boots), `${bottom.id}+${shoes.id} boots`)
      } else {
        assert.equal(res.pants, bottom.baseRecolor.pants, `${bottom.id}+${shoes.id} pants`)
        assert.equal(res.boots, shoes.coversBootShaft ? shoes.baseRecolor.boots : bottom.baseRecolor.pants, `${bottom.id}+${shoes.id} boots`)
      }
      assert.ok(!res.boots || res.boots !== '#674631', `${bottom.id}+${shoes.id} 不得保留默认旧棕靴`)
    }
  }
  assert.deepEqual(hexToRgb('#45617d'), [69, 97, 125])
  assert.equal(hexToRgb('bad'), null)
})

test('合成顺序：先上衣染色再覆盖下半身；四类像素互不干扰', () => {
  // 1×6 像素：role 0 / coat1 / pants2 / boots3 / iris4 / hair5
  const width = 6
  const height = 1
  const paint = (r, g, b) => [r, g, b, 255]
  const image = {
    width,
    height,
    data: new Uint8ClampedArray([
      ...paint(150, 140, 120), // 0 皮肤/未标记
      ...paint(190, 170, 90), // 1 coat（黄）
      ...paint(120, 140, 200), // 2 pants 原蓝
      ...paint(190, 80, 70), // 3 boots 原红
      ...paint(60, 200, 210), // 4 iris 青
      ...paint(110, 90, 70) // 5 hair
    ])
  }
  const rgbaMask = (roles) => new Uint8ClampedArray(roles.flatMap((role) => [role, 0, 0, 255]))
  const uvMask = { width, height, data: rgbaMask([0, 1, 2, 3, 4, 5]) }
  const lowerMask = { width, height, data: rgbaMask([0, 1, 2, 3, 4, 0]) }
  recolorXingyaImageData(image, 'history', uvMask, '#5f9e83')
  const afterTop = new Uint8ClampedArray(image.data)
  // 上衣染色后：coat 变成绿色系（非原黄），pants/boots 已按旧蒙版重染
  assert.notEqual(afterTop[4], 190)
  // 叠加下半身合成（短裤+帆布鞋）
  paintLowerRegions(image, lowerMask, { pants: '#f0c3a7', boots: '#f3ecd9' })
  const at = (i) => [image.data[i * 4], image.data[i * 4 + 1], image.data[i * 4 + 2]]
  // role0 皮肤、role1 上衣、role4 虹膜、role5 头发不应被下半身覆盖改变
  for (const index of [0, 1, 4, 5]) {
    assert.deepEqual(at(index), [afterTop[index * 4], afterTop[index * 4 + 1], afterTop[index * 4 + 2]], `索引 ${index} 不应被下半身覆盖`)
  }
  // role2 变为肤色系（R > B），role3 变为袜子浅色
  const pants = at(2)
  assert.ok(pants[0] > pants[2] && pants[0] > 180, `pants 应为肤色 ${pants}`)
  const boots = at(3)
  assert.ok(boots[0] > 180 && boots[1] > 180 && boots[2] > 160, `boots 应为袜子浅色 ${boots}`)
  // 长裤 + 低帮鞋：role3 也涂裤色（蓝 > 红）
  const longImage = {
    width: 2,
    height: 1,
    data: new Uint8ClampedArray([...paint(190, 80, 70), ...paint(190, 80, 70)])
  }
  const longMask = { width: 2, height: 1, data: new Uint8ClampedArray([2, 0, 0, 255, 3, 0, 0, 255]) }
  paintLowerRegions(longImage, longMask, { pants: '#45617d', boots: '#45617d' })
  for (let i = 0; i < 2; i += 1) {
    assert.ok(longImage.data[i * 4 + 2] > longImage.data[i * 4], '长裤+低帮鞋两区均为裤色（不露旧靴）')
  }
  // 尺寸不一致必须抛错，避免蒙版错位染色
  assert.throws(() => paintLowerRegions({ width: 2, height: 1, data: new Uint8ClampedArray(8) }, { width: 1, height: 1, data: new Uint8ClampedArray(4) }))
})

test('look 映射保留 bottom/shoes 独立双槽；未知值忽略；缓存键随裤鞋变化', () => {
  const both = layersToLook({ bottom: 'b7-bottom-cloud-jogger', shoes: 'b7-shoe-orbit-runner', top: 'history-robe' }, 60, 'history')
  assert.equal(both.bottom, 'b7-bottom-cloud-jogger')
  assert.equal(both.shoes, 'b7-shoe-orbit-runner')
  assert.equal(both.top, 'history-robe')
  const unknown = adaptLayers({ bottom: 'not-a-bottom', shoes: 'shoe-boot' }, 60, 'history')
  assert.equal(unknown.look.bottom, undefined)
  assert.equal(unknown.look.shoes, 'shoe-boot')
  assert.ok(unknown.resolutions.some((row) => row.slot === 'bottom' && row.status === 'not-3d'))
  assert.equal(resolveLook(layersToLook({ bottom: 'bot-pants', shoes: 'shoe-tall' }, 60)).shoes, 'shoe-tall')
  // 取景可见性：裤鞋仅 full 档显示，head / bust 隐藏
  assert.ok(visibleLayers(both, 'full').includes('bottom') && visibleLayers(both, 'full').includes('shoes'))
  assert.equal(visibleLayers(both, 'bust').includes('bottom'), false)
  assert.equal(visibleLayers(both, 'bust').includes('shoes'), false)
  assert.equal(visibleLayers(both, 'head').includes('bottom'), false)
  // 缓存键：换裤/换鞋/加裤鞋都要区分；renderVersion 已按包内要求提升
  assert.equal(AVATAR_BASE_VERSION, 'v1-c12e55be')
  assert.equal(AVATAR_RENDER_VERSION, 'r7-collectible-wearables-b4-b8')
  const none = layersToLook({ top: 'history-robe' }, 60)
  const pants = layersToLook({ top: 'history-robe', bottom: 'bot-pants' }, 60)
  const pantsShoes = layersToLook({ top: 'history-robe', bottom: 'bot-pants', shoes: 'shoe-sneaker' }, 60)
  const cargo = layersToLook({ top: 'history-robe', bottom: 'bot-cargo', shoes: 'shoe-sneaker' }, 60)
  assert.notEqual(lookSnapshotKey(none, 'full', 160), lookSnapshotKey(pants, 'full', 160))
  assert.notEqual(lookSnapshotKey(pants, 'full', 160), lookSnapshotKey(pantsShoes, 'full', 160))
  assert.notEqual(lookSnapshotKey(pantsShoes, 'full', 160), lookSnapshotKey(cargo, 'full', 160))
  assert.notEqual(lookSignature(pantsShoes), lookSignature(cargo))
  // 不涉及时装的老 look 键只随 renderVersion 变化，格式仍一致
  assert.ok(lookSnapshotKey(none, 'quiz', 64).endsWith(':r7-collectible-wearables-b4-b8'))
})

test('购买/穿戴/试穿：新设计扣建议价、旧商品复用原价、裤鞋双槽独立共存', () => {
  const before = { coins: 1000, companionOutfits: { layers: {}, owned: [] } }
  const boughtNew = buyLayer(before, 'bottom', 'b7-bottom-cloud-jogger')
  assert.equal(boughtNew.result.ok, true)
  assert.equal(boughtNew.result.cost, 180)
  assert.equal(boughtNew.data.coins, 820)
  assert.equal(boughtNew.data.companionOutfits.layers.bottom, 'b7-bottom-cloud-jogger')
  const boughtShoes = buyLayer(boughtNew.data, 'shoes', 'b7-shoe-orbit-runner')
  assert.equal(boughtShoes.result.cost, 200)
  assert.equal(boughtShoes.data.companionOutfits.layers.bottom, 'b7-bottom-cloud-jogger')
  assert.equal(boughtShoes.data.companionOutfits.layers.shoes, 'b7-shoe-orbit-runner')
  assert.equal(boughtShoes.data.companionOutfits.owned.includes('b7-bottom-cloud-jogger'), true)
  assert.equal(boughtShoes.data.companionOutfits.owned.includes('b7-shoe-orbit-runner'), true)
  // 旧商品价格保持正式目录原价，不按新设计建议价重复上架
  const oldBottom = buyLayer({ coins: 1000, companionOutfits: { layers: {}, owned: [] } }, 'bottom', 'bot-pants')
  assert.equal(oldBottom.result.cost, 150)
  const oldShoes = buyLayer({ coins: 1000, companionOutfits: { layers: {}, owned: [] } }, 'shoes', 'shoe-sneaker')
  assert.equal(oldShoes.result.cost, 120)
  // 未拥有不可穿
  assert.equal(wearLayer({ coins: 0, companionOutfits: { layers: {}, owned: [] } }, 'bottom', 'bot-cargo', false).result.ok, false)
  // 试穿：bottom + shoes 同时保留
  const composed = composeTryOnLayers({ headwear: 'hat-paper-boat' }, [
    { slot: 'bottom', id: 'b7-bottom-star-shorts' },
    { slot: 'shoes', id: 'shoe-boot' }
  ])
  assert.equal(composed.layers.bottom, 'b7-bottom-star-shorts')
  assert.equal(composed.layers.shoes, 'shoe-boot')
  assert.equal(composed.layers.headwear, 'hat-paper-boat')
  // 存档归一化接受新旧 8 件，保留双槽
  const normalized = normalizeCompanionLayers({
    top: 'history-robe',
    bottom: 'b7-bottom-star-shorts',
    shoes: 'shoe-boot',
    hairColor: 'hc-ink'
  })
  assert.equal(normalized.bottom, 'b7-bottom-star-shorts')
  assert.equal(normalized.shoes, 'shoe-boot')
  assert.equal(layerOwnedBy('b7-bottom-cloud-jogger', [], []), false)
  assert.equal(layerOwnedBy('b7-bottom-cloud-jogger', ['b7-bottom-cloud-jogger'], []), true)
  assert.equal(lookItem('shoe-tall').slot, 'shoes')
})
