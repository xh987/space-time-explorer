/**
 * 复验 harness 静态服务：仓库根 + three（本地 node_modules 或 THREE_DIR）。
 * 用法：PORT=8840 THREE_DIR=/path/to/three node serve.mjs
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../../..')
const THREE_DIR = process.env.THREE_DIR || path.join(ROOT, 'node_modules/three')
const PORT = Number(process.env.PORT || 8840)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.svg': 'image/svg+xml'
}

function send(res, code, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  res.end(body)
}

function serveFile(res, filePath) {
  fs.readFile(filePath, (error, data) => {
    if (error) return send(res, 404, 'not found: ' + filePath)
    send(res, 200, data, TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream')
  })
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost')
  let pathname = decodeURIComponent(url.pathname)
  if (pathname === '/favicon.ico') {
    res.writeHead(204)
    return res.end()
  }
  if (pathname.startsWith('/vendor/three/')) {
    const rel = pathname.slice('/vendor/three/'.length)
    const target = path.resolve(THREE_DIR, rel)
    if (!target.startsWith(THREE_DIR)) return send(res, 403, 'forbidden')
    return serveFile(res, target)
  }
  if (pathname === '/') pathname = `/reports/dev/xingya-headwear-batch1/harness/index.html`
  const target = path.resolve(ROOT, '.' + pathname)
  if (!target.startsWith(ROOT)) return send(res, 403, 'forbidden')
  serveFile(res, target)
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`headwear review harness: http://127.0.0.1:${PORT}/reports/dev/xingya-headwear-batch1/harness/index.html`)
})
