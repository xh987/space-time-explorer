import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import * as THREE from 'three'
import { PNG } from 'pngjs'
import { ITEMS } from '../items.mjs'
import { buildItem } from './build-models.js'

// Node fetch does not support file://; source GLBs are local design inputs.
globalThis.self = globalThis
globalThis.ProgressEvent = globalThis.ProgressEvent || class ProgressEvent extends Event {}
// Decode embedded PNG data without DOM Image in Node. GLTFLoader selects
// TextureLoader here because createImageBitmap is unavailable.
globalThis.__CW3_BLOBS__ = new Map()
const nativeCreateObjectURL = URL.createObjectURL
URL.createObjectURL = (blob) => {
  const url = nativeCreateObjectURL.call(URL, blob)
  globalThis.__CW3_BLOBS__.set(url, blob)
  return url
}
THREE.ImageLoader.prototype.load = function (url, onLoad, onProgress, onError) {
  const key = String(url)
  const finish = (buffer) => {
    try {
      const png = PNG.sync.read(Buffer.from(buffer))
      const image = { data: new Uint8ClampedArray(png.data), width: png.width, height: png.height }
      onLoad?.(image)
    } catch (error) { onError?.(error) }
  }
  if (key.startsWith('data:')) {
    finish(Buffer.from(key.slice(key.indexOf(',') + 1), 'base64'))
    return undefined
  }
  const blob = globalThis.__CW3_BLOBS__.get(key)
  if (!blob) { onError?.(new Error(`missing local image ${key}`)); return undefined }
  blob.arrayBuffer().then(finish).catch((error) => onError?.(error))
  return undefined
}
globalThis.ImageData = globalThis.ImageData || class ImageData {
  constructor(data, width, height) { this.data = data; this.width = width; this.height = height }
}
globalThis.document = globalThis.document || {
  createElement(type) {
    if (type !== 'canvas') throw new Error(`Node build cannot create ${type}`)
    let width = 0, height = 0
    const canvas = {
      get width() { return width }, set width(value) { width = value; this.image = new PNG({ width, height: Math.max(height, 1) }) },
      get height() { return height }, set height(value) { height = value; this.image = new PNG({ width: Math.max(width, 1), height }) },
      getContext() {
        return {
          translate() {}, scale() {}, drawImage() {},
          fillRect() {}, clearRect() {},
          putImageData(imageData, x = 0, y = 0) {
            const target = canvas.image.data
            const source = imageData.data
            for (let row = 0; row < imageData.height; row += 1) {
              const targetOffset = ((y + row) * width + x) * 4
              target.set(source.subarray(row * imageData.width * 4, (row + 1) * imageData.width * 4), targetOffset)
            }
          },
          getImageData(x, y, w, h) {
            const data = new Uint8ClampedArray(w * h * 4)
            for (let row = 0; row < h; row += 1) {
              const start = ((y + row) * width + x) * 4
              data.set(canvas.image.data.subarray(start, start + w * 4), row * w * 4)
            }
            return { data, width: w, height: h }
          }
        }
      },
      toBlob(resolve) {
        const buffer = PNG.sync.write(canvas.image)
        resolve(new Blob([buffer], { type: 'image/png' }))
      }
    }
    return canvas
  }
}
globalThis.FileReader = globalThis.FileReader || class FileReader {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => { this.result = result; this.onloadend?.() }).catch((error) => this.onerror?.(error))
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(buffer).toString('base64')}`
      this.onloadend?.()
    }).catch((error) => this.onerror?.(error))
  }
}
const nativeFetch = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const url = String(typeof input === 'string' ? input : input.url)
  if (url.startsWith('file://')) {
    const data = fs.readFileSync(fileURLToPath(url))
    return new Response(new Uint8Array(data), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } })
  }
  return nativeFetch(input, init)
}

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const COLLECTIBLES_ROOT = process.env.COLLECTIBLES_ROOT || path.resolve(ROOT, 'source/collectibles')
const MODEL_DIR = path.join(ROOT, 'models')
fs.mkdirSync(MODEL_DIR, { recursive: true })

function findSource(id) {
  const subject = id.split('-')[0]
  const file = path.join(COLLECTIBLES_ROOT, subject, 'models', `${id}.glb`)
  if (!fs.existsSync(file)) throw new Error(`Missing source GLB: ${file}`)
  return file
}

const exporter = new GLTFExporter()
const results = []
for (const item of ITEMS.filter((entry) => !process.env.ONLY || entry.id === process.env.ONLY)) {
  const sourceFile = findSource(item.sourceId)
  const sourceUrl = (id) => `file://${findSource(id)}`
  const root = await buildItem(item, sourceUrl)
  const buffer = await new Promise((resolve, reject) => exporter.parse(root, resolve, reject, {
    binary: true, onlyVisible: true, trs: false, maxTextureSize: 1024
  }))
  const target = path.join(MODEL_DIR, `${item.id}.glb`)
  fs.writeFileSync(target, Buffer.from(buffer))
  const glb = JSON.parse(Buffer.from(buffer).subarray(20, 20 + new DataView(buffer).getUint32(12, true)).toString('utf8').trim())
  const sourceNodes = glb.nodes.filter((node) => /-part-\d+-/.test(node.name || ''))
  const emptySourceNodes = sourceNodes.filter((node) => node.mesh === undefined)
  if (emptySourceNodes.length) throw new Error(`${item.id}: source nodes exported without mesh: ${emptySourceNodes.map((node) => node.name).join(', ')}`)
  if (!glb.meshes?.length || !glb.accessors?.length) throw new Error(`${item.id}: missing geometry`)
  for (const node of glb.nodes) {
    for (const key of ['translation', 'rotation', 'scale', 'matrix']) {
      const values = node[key] || []
      if (values.some((value) => !Number.isFinite(value) || value === null)) throw new Error(`${item.id}: invalid ${key} on ${node.name}`)
    }
  }
  const stats = countGeometry(root)
  results.push({ id: item.id, sourceId: item.sourceId, bytes: fs.statSync(target).size, ...stats })
  console.log(item.id, fs.statSync(target).size, 'bytes', stats.triangles, 'triangles')
}
fs.writeFileSync(path.join(ROOT, 'qa/build-stats.json'), JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2))

function countGeometry(root) {
  let vertices = 0, triangles = 0, meshes = 0
  root.traverse((object) => {
    if (!object.isMesh) return
    meshes += 1
    const position = object.geometry.getAttribute('position')
    vertices += position.count
    triangles += (object.geometry.index?.count || position.count) / 3
  })
  return { meshes, vertices, triangles: Math.round(triangles) }
}
