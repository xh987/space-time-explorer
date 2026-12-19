#!/usr/bin/env node
/**
 * Optional delivery-payload validator. Run from the package root:
 *   node tests/validate-assets.mjs
 * Requires no third-party packages. Checks GLB structure, mapping JSON and
 * expected image files (PNG dimensions are parsed from IHDR).
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const models = ['bamboo', 'compass', 'achievement', 'locked']
const expected = {
  bamboo: [405640, 4168, 5],
  compass: [758144, 6128, 8],
  achievement: [652932, 6748, 5],
  locked: [283292, 2928, 2]
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

for (const key of models) {
  const file = path.join(root, 'models', `${key}.glb`)
  const buffer = fs.readFileSync(file)
  assert(buffer.length === expected[key][0], `${key}: byte length`)
  assert(buffer.toString('ascii', 0, 4) === 'glTF', `${key}: magic`)
  assert(buffer.readUInt32LE(4) === 2, `${key}: glTF version`)
  assert(buffer.readUInt32LE(8) === buffer.length, `${key}: GLB length`)
  const jsonLength = buffer.readUInt32LE(12)
  assert(buffer.readUInt32LE(16) === 0x4e4f534a, `${key}: JSON chunk`)
  const gltf = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength))
  assert((gltf.meshes || []).length === expected[key][2], `${key}: mesh count`)
  assert(!(gltf.extensionsRequired || []).length, `${key}: unexpected required extension`)
  for (const image of gltf.images || []) assert(!image.uri, `${key}: external image URI`)

  for (const [folder, size] of [['list', 286], ['rendered', 512]]) {
    for (const ext of ['webp', 'png']) {
      const image = path.join(root, 'assets', folder, `${key}.${ext}`)
      assert(fs.statSync(image).size > 100, `${image}: missing/empty`)
      if (ext === 'png') {
        const png = fs.readFileSync(image)
        assert(png.toString('ascii', 1, 4) === 'PNG', `${image}: PNG signature`)
        assert(png.readUInt32BE(16) === size && png.readUInt32BE(20) === size, `${image}: dimensions`)
      }
    }
  }
  console.log(`OK ${key}: ${buffer.length} B, ${expected[key][1]} triangles, ${expected[key][2]} meshes`)
}

const map = JSON.parse(fs.readFileSync(path.join(root, 'params/collection-object-map.json'), 'utf8'))
assert(map.unmappedCollectibles.count === 98, 'unmapped count')
assert(map.items['his-005'].model === 'bamboo', 'his-005 map')
assert(map.items['his-009'].model === 'compass', 'his-009 map')
assert(map.locked.bindToRealCollectibleId === false, 'locked binding')

const sums = path.join(root, 'SHA256SUMS')
if (fs.existsSync(sums)) {
  const lines = fs.readFileSync(sums, 'utf8').trim().split('\n').filter(Boolean)
  for (const line of lines) {
    const match = /^([a-f0-9]{64})  (.+)$/.exec(line)
    assert(match, `bad SHA256SUMS line: ${line}`)
    const file = path.join(root, match[2])
    const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
    assert(hash === match[1], `checksum mismatch: ${match[2]}`)
  }
  console.log(`OK SHA256SUMS: ${lines.length} files`)
}

console.log('ASSET VALIDATION PASSED')
