import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const PORT = Number(process.env.PORT || 8853)
const THREE_DIR = process.env.THREE_DIR || path.join(ROOT, 'node_modules/three')
const COLLECTIBLES_ROOT = process.env.COLLECTIBLES_ROOT || path.resolve(ROOT, 'source/collectibles')
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml'
}

function send(res, code, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  res.end(body)
}
function serveFile(res, file) {
  fs.readFile(file, (error, data) => error
    ? send(res, 404, `not found: ${file}`)
    : send(res, 200, data, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream'))
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const pathname = decodeURIComponent(url.pathname)
  if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return }
  if (pathname.startsWith('/vendor/three/')) {
    const rel = pathname.slice('/vendor/three/'.length)
    const target = path.resolve(THREE_DIR, rel)
    if (!target.startsWith(THREE_DIR)) return send(res, 403, 'forbidden')
    return serveFile(res, target)
  }
  if (pathname.startsWith('/collectibles/')) {
    const rel = pathname.slice('/collectibles/'.length)
    const target = path.resolve(COLLECTIBLES_ROOT, rel)
    if (!target.startsWith(COLLECTIBLES_ROOT)) return send(res, 403, 'forbidden')
    return serveFile(res, target)
  }
  const target = path.resolve(ROOT, '.' + (pathname === '/' ? '/tools/review.html' : pathname))
  if (!target.startsWith(ROOT)) return send(res, 403, 'forbidden')
  serveFile(res, target)
}).listen(PORT, '127.0.0.1', () => console.log(`cw4 harness http://127.0.0.1:${PORT}/`))
