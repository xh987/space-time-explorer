import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { ITEMS } from '../items.mjs'
import { buildItem } from './build-models.js'

window.__AH1_BUILD__ = {
  items: ITEMS,
  async exportItem(id) {
    const item = ITEMS.find((x) => x.id === id)
    if (!item) throw new Error(`unknown ${id}`)
    const root = buildItem(item)
    root.traverse((o) => {
      if (!o.isMesh) return
      const compact = mergeVertices(o.geometry, 1e-4)
      if (compact !== o.geometry) { o.geometry.dispose(); o.geometry = compact }
    })
    root.updateMatrixWorld(true)
    let vertices = 0, triangles = 0, meshes = 0
    root.traverse((o) => {
      if (!o.isMesh) return
      meshes += 1
      const p = o.geometry.getAttribute('position')
      vertices += p.count
      triangles += (o.geometry.index?.count || p.count) / 3
    })
    const exporter = new GLTFExporter()
    const buffer = await new Promise((resolve, reject) => exporter.parse(root, resolve, reject, {
      binary: true, onlyVisible: true, trs: true, maxTextureSize: 512
    }))
    let binary = ''
    const bytes = new Uint8Array(buffer)
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return { base64: btoa(binary), bytes: bytes.byteLength, meshes, vertices, triangles: Math.round(triangles) }
  }
}
