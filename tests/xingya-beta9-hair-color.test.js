import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import {
  adaptLayers, layersToLook, hairColorHex
} from '../src/v3/look-adapter.js'
import {
  HAIR_COLORS, colorFilter
} from '../src/utils/partnerCatalog.js'
import {
  WARDROBE_SLOTS, itemById, layerOwnedBy
} from '../src/utils/partnerItems.js'
import { shelfItemsOfSlot } from '../src/utils/partnerShelf.js'
import { buyLayer, wearLayer, composeTryOnLayers } from '../src/utils/companion.js'
import { normalizeCompanionLayers, normalizeCompanionOutfits } from '../src/utils/layerMerge.js'
import { headwearVisibility } from '../src/v3/catalog.js'
import {
  lookSignature, lookSnapshotKey, AVATAR_BASE_VERSION, AVATAR_RENDER_VERSION
} from '../src/v3/look-snapshot.js'
import { createAvatarCacheKey } from '../src/v3/avatar-cache-key.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MASK = path.join(ROOT, 'src/static/xingya-mask.png')
const MASK_BEFORE = path.join(ROOT, 'reports/dev/xingya-beta9/offline/xingya-mask-before.png')

// 极简 PNG 解码（仅 8-bit RGB/RGBA 非隔行，本仓库蒙版满足）：返回 R 通道字节数组
function readPngRedChannel(file) {
  const buf = fs.readFileSync(file)
  assert.equal(buf.readUInt32BE(0), 0x89504e47, 'PNG 签名')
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
      assert.equal(data[8], 8, '应为 8-bit')
      colorType = data[9]
      assert.equal(data[12], 0, '应为非隔行')
    } else if (type === 'IDAT') {
      chunks.push(data)
    } else if (type === 'IEND') {
      break
    }
    off += 12 + len
  }
  const bpp = colorType === 2 ? 3 : colorType === 6 ? 4 : 0
  assert.ok(bpp > 0, `不支持的 PNG colorType=${colorType}`)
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

function countRoles({ width, height, data }) {
  const counts = [0, 0, 0, 0, 0, 0, 0]
  for (let i = 0; i < width * height; i += 1) {
    const role = data[i]
    assert.ok(role <= 6, `未知 role ${role}`)
    counts[role] += 1
  }
  return counts
}

test('beta.9 蒙版新增 role 5 头发区域，role 1-4 像素数与占比不变', () => {
  const after = countRoles(readPngRedChannel(MASK))
  const total = after.reduce((sum, n) => sum + n, 0)
  const before = fs.existsSync(MASK_BEFORE) ? countRoles(readPngRedChannel(MASK_BEFORE)) : null
  // 占比：role0 37.306 / coat 48.199 / pants 3.461 / boots 7.815 / iris 1.043 / hair 2.176
  const expect = { 1: 2021598, 2: 145169, 3: 327767, 4: 43738, 5: 91289 }
  assert.equal(total, 2048 * 2048)
  for (const [role, count] of Object.entries(expect)) {
    assert.equal(after[Number(role)], count, `role ${role} 像素数`)
  }
  assert.ok(after[5] / total > 0.02 && after[5] / total < 0.025, 'role5 占比应在 2% 左右')
  if (before) {
    assert.equal(after[1], before[1], 'role1 coat 未变')
    assert.equal(after[2], before[2], 'role2 pants 未变')
    assert.equal(after[3], before[3], 'role3 boots 未变')
    assert.equal(after[4], before[4], 'role4 iris 未变')
    assert.equal(after[0] + after[5], before[0], 'role0 减少量应等于 role5 增量')
  }
  assert.equal(fs.statSync(MASK).size < 70000, true, '蒙版体积应仍小于 70KB')
})

test('8 个 hc-* 发色透传到 3D look，色值与 2D 目录一致；未知值安全回退', () => {
  assert.equal(HAIR_COLORS.length, 8)
  for (const [id, , , filter, hex] of HAIR_COLORS) {
    assert.equal(hairColorHex(id), hex, id)
    assert.equal(colorFilter(id), filter, id)
    const { look, resolutions } = adaptLayers({ top: 'history-robe', hairColor: id }, 60, 'history')
    assert.equal(look.hairColor, id, id)
    assert.equal(look.top, 'history-robe', id)
    assert.ok(resolutions.some((r) => r.slot === 'hairColor' && r.status === 'exact' && r.modelId === id), id)
  }
  const unknown = adaptLayers({ top: 'history-robe', hairColor: 'hc-not-exist' }, 60, 'history')
  assert.equal(unknown.look.hairColor, undefined, '未知发色不得进入 3D look')
  assert.ok(unknown.resolutions.some((r) => r.slot === 'hairColor' && r.status === 'invalid' && r.modelId === null))
  assert.equal(hairColorHex('hc-not-exist'), '')
  assert.equal(hairColorHex(''), '')
  assert.equal(hairColorHex(null), '')
  // 无发色时不出现 hairColor 字段，与老存档完全一致
  const empty = layersToLook({ top: 'history-robe' }, 60, 'history')
  assert.equal('hairColor' in empty, false)
  const emptyStr = layersToLook({ top: 'history-robe', hairColor: '' }, 60, 'history')
  assert.equal('hairColor' in emptyStr, false)
})

test('发色进头像缓存键：有发色换键、无发色键不变；答题页头像可用签名失效', () => {
  assert.equal(AVATAR_RENDER_VERSION, 'r5-beta10-collectible-wearables-b2', 'beta.10 接入 B2 藏品改服装饰品后提升 renderVersion，旧缓存失效一次')
  assert.equal(AVATAR_BASE_VERSION, 'v1-c12e55be')
  const baseLayers = { top: 'history-robe', headwear: 'hat-paper-boat' }
  const noHair = layersToLook(baseLayers, 60, 'history')
  const emptyHair = layersToLook({ ...baseLayers, hairColor: '' }, 60, 'history')
  const unknownHair = layersToLook({ ...baseLayers, hairColor: 'hc-unknown' }, 60, 'history')
  const ink = layersToLook({ ...baseLayers, hairColor: 'hc-ink' }, 60, 'history')
  const honey = layersToLook({ ...baseLayers, hairColor: 'hc-honey' }, 60, 'history')

  assert.equal(lookSnapshotKey(noHair, 'quiz', 64), lookSnapshotKey(emptyHair, 'quiz', 64))
  assert.equal(lookSnapshotKey(noHair, 'quiz', 64), lookSnapshotKey(unknownHair, 'quiz', 64), '未知值回退后键与无发色一致')
  assert.equal(lookSignature(noHair), lookSignature(unknownHair))
  const expectedNoHair = createAvatarCacheKey({
    baseVersion: AVATAR_BASE_VERSION,
    view: 'quiz',
    outfit: { headwear: 'hat-paper-boat', top: 'history-robe' },
    mood: 'happy',
    size: 64,
    dpr: 1,
    renderVersion: AVATAR_RENDER_VERSION
  })
  assert.equal(lookSnapshotKey(noHair, 'quiz', 64), expectedNoHair, '无发色缓存键与旧格式逐字一致')

  assert.notEqual(lookSnapshotKey(ink, 'quiz', 64), lookSnapshotKey(noHair, 'quiz', 64), '换发色必须换键')
  assert.notEqual(lookSnapshotKey(ink, 'quiz', 64), lookSnapshotKey(honey, 'quiz', 64), '不同发色键不同')
  assert.notEqual(lookSignature(ink), lookSignature(noHair), '签名变化驱动答题页头像重绘')
  assert.notEqual(lookSignature(ink), lookSignature(honey))
  // face / bust / full 同样随发色换键
  for (const view of ['face', 'bust', 'full']) {
    assert.notEqual(lookSnapshotKey(ink, view, 64), lookSnapshotKey(noHair, view, 64), view)
  }
})

test('伙伴页货架展示 8 个发色：拥有/价格/穿戴/试穿/购买与老存档归一', () => {
  const rows = shelfItemsOfSlot('hairColor')
  assert.equal(rows.length, 8)
  assert.deepEqual(rows.map((row) => row.id), HAIR_COLORS.map((row) => row[0]))
  for (const row of rows) {
    assert.equal(row.slot, 'hairColor', row.id)
    assert.equal(row.deprecated, false, row.id)
    assert.ok(row.color && row.filter, row.id)
    const shop = itemById(row.id)
    assert.equal(shop.price, row.price, row.id)
    assert.equal(layerOwnedBy(row.id, [], []), false, row.id)
    assert.equal(layerOwnedBy(row.id, [row.id], []), true, row.id)
  }
  assert.ok(WARDROBE_SLOTS.includes('hairColor'))
  const color = HAIR_COLORS[0]
  const id = color[0]
  const price = color[2]
  // 未拥有不可穿；金币购买后扣费、入库并立即穿上
  const locked = wearLayer({ coins: 500, companionOutfits: { layers: {}, owned: [] } }, 'hairColor', id, false)
  assert.equal(locked.result.ok, false)
  assert.equal(locked.result.reason, 'locked')
  const poor = buyLayer({ coins: price - 1, companionOutfits: { layers: {}, owned: [] } }, 'hairColor', id)
  assert.equal(poor.result.ok, false)
  assert.equal(poor.result.reason, 'poor')
  const bought = buyLayer({ coins: 500, companionOutfits: { layers: {}, owned: [] } }, 'hairColor', id)
  assert.equal(bought.result.ok, true)
  assert.equal(bought.result.cost, price)
  assert.equal(bought.data.coins, 500 - price)
  assert.ok(bought.data.companionOutfits.owned.includes(id))
  assert.equal(bought.data.companionOutfits.layers.hairColor, id)
  // 试穿合成：发色只落 hairColor 槽，不污染其它槽/拥有权
  const composed = composeTryOnLayers({ top: 'history-robe' }, [{ slot: 'hairColor', id: 'hc-mint' }])
  assert.equal(composed.layers.hairColor, 'hc-mint')
  assert.equal(composed.layers.top, 'history-robe')
  // 老存档归一并保留发色
  const normalized = normalizeCompanionLayers({ top: 'history-robe', hairColor: 'hc-violet' })
  assert.equal(normalized.top, 'history-robe')
  assert.equal(normalized.hairColor, 'hc-violet')
  const outfits = normalizeCompanionOutfits({ layers: { top: 'history-robe', hairColor: 'hc-ink' }, owned: ['hc-ink'] })
  assert.equal(outfits.layers.hairColor, 'hc-ink')
  assert.ok(outfits.owned.includes('hc-ink'))
})

test('潜水盔隐藏头发与发色兼容：戴盔 hairVisible=false，普通帽/卸帽恢复', () => {
  const base = { top: 'history-robe', hairColor: 'hc-flame' }
  const helm = layersToLook({ ...base, headwear: 'helm-diver' }, 60, 'history')
  assert.equal(helm.headwear, 'helm-diver')
  assert.equal(helm.hairColor, 'hc-flame', '潜水盔不改存档/不改 look.hairColor')
  assert.equal(headwearVisibility(helm).hairVisible, false)
  assert.equal(headwearVisibility(helm).sproutVisible, false)
  const hat = layersToLook({ ...base, headwear: 'hat-paper-boat' }, 60, 'history')
  assert.equal(hat.hairColor, 'hc-flame')
  assert.equal(headwearVisibility(hat).hairVisible, true, '换普通帽子恢复头发')
  assert.equal(headwearVisibility(hat).sproutVisible, false)
  const none = layersToLook(base, 60, 'history')
  assert.equal(headwearVisibility(none).hairVisible, true)
  assert.equal(headwearVisibility(none).sproutVisible, true)
  // 潜水盔清眼镜/面具/耳饰仍生效，且发色保留
  const cleared = layersToLook({ ...base, glasses: 'b6-glass-bolt', mask: 'mask-...', headwear: 'helm-diver' }, 60, 'history')
  assert.equal(cleared.glasses, undefined)
  assert.equal(cleared.hairColor, 'hc-flame')
})
