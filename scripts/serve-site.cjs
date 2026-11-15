// 发布用静态服务器：只依赖 node 内置模块，为 deploy-site/ 里的构建产物提供正确的 MIME 与缓存头。
//
// 为什么不用 python3 -m http.server：
//   .webmanifest 会被当成 application/octet-stream，浏览器可能因此忽略 PWA manifest。
//
// 关键头：
//   - manifest.webmanifest → application/manifest+json
//   - index.html / sw.js / manifest.webmanifest / version.json / 固定名 JSON → no-cache
//   - assets/ 与 static/quiz/ 下带内容哈希的文件 → 一年 immutable
//   - 所有文件响应带 Vary: Accept-Encoding 与带编码维度的 ETag，命中 If-None-Match 回 304
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(process.env.SITE_ROOT || path.join(__dirname, '..', 'deploy-site'))
const PORT = Number(process.env.PORT) || 3000
const HOST = '0.0.0.0'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8'
}

// 缓存策略按「相对 deploy-site 的 POSIX 路径」分档：外壳与清单短缓存，内容哈希资源长缓存。
function cacheControl(relPath) {
  if (relPath === 'index.html' || relPath === 'sw.js' || relPath === 'manifest.webmanifest') {
    return 'no-cache, must-revalidate'
  }
  if (relPath === 'version.json') return 'no-cache, max-age=0, must-revalidate'
  if (relPath === 'static/quiz/manifest.json') return 'no-cache, must-revalidate'
  if (/^static\/(config|search|cards)\//.test(relPath)) return 'no-cache, must-revalidate'
  if (relPath.startsWith('assets/') || relPath.startsWith('static/quiz/')) {
    return 'public, max-age=31536000, immutable'
  }
  return 'public, max-age=86400'
}

// ETag 带上编码维度：同一文件 identity / gzip / br 三份内容不同，必须各自成串。
function etagFor(filePath, encoding) {
  const stat = fs.statSync(filePath, { throwIfNoEntry: false })
  if (!stat) return null
  return `"${encoding}-${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`
}

function send(res, status, body, headers) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...headers })
  res.end(body)
}

function precompressedPath(filePath, acceptEncoding) {
  const ext = path.extname(filePath).toLowerCase()
  if (!/^\.(html|js|css|json|webmanifest|txt)$/.test(ext)) return null
  if (/\bbr\b/.test(acceptEncoding) && fs.existsSync(filePath + '.br')) {
    return { path: filePath + '.br', encoding: 'br' }
  }
  if (/\bgzip\b/.test(acceptEncoding) && fs.existsSync(filePath + '.gz')) {
    return { path: filePath + '.gz', encoding: 'gzip' }
  }
  return null
}

function serveFile(req, res, filePath) {
  const ext = path.extname(filePath).toLowerCase()
  // 用真实文件算相对路径：目录回落与 SPA 兜底都落到 index.html，不能按请求 URL 判断
  const relPath = path.relative(ROOT, filePath).split(path.sep).join('/')
  const pre = precompressedPath(filePath, req.headers['accept-encoding'] || '')
  const encoding = pre ? pre.encoding : 'identity'
  const etag = etagFor(pre ? pre.path : filePath, encoding)
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': cacheControl(relPath),
    'Service-Worker-Allowed': '/',
    'Vary': 'Accept-Encoding'
  }
  if (etag) headers.ETag = etag
  if (pre) headers['Content-Encoding'] = pre.encoding

  const inm = req.headers['if-none-match']
  if (etag && inm && inm.split(',').map((s) => s.trim()).includes(etag)) {
    res.writeHead(304, headers)
    return res.end()
  }

  res.writeHead(200, headers)
  const stream = fs.createReadStream(pre ? pre.path : filePath)
  stream.on('error', () => res.end())
  stream.pipe(res)
}

const server = http.createServer((req, res) => {
  let pathname = '/'
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
  } catch (e) {
    return send(res, 400, 'Bad Request')
  }

  const rel = pathname.replace(/^\/+/, '')
  const target = path.resolve(ROOT, rel || 'index.html')
  // 防目录穿越
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
    return send(res, 403, 'Forbidden')
  }

  fs.stat(target, (err, stat) => {
    if (!err && stat.isFile()) return serveFile(req, res, target)
    if (!err && stat.isDirectory()) {
      const idx = path.join(target, 'index.html')
      if (fs.existsSync(idx)) return serveFile(req, res, idx)
    }
    if (path.extname(target)) return send(res, 404, 'Not Found')
    // 无扩展名路径回落到应用外壳（应用是单文件产物，hash 路由，路径恒为 /，此处仅兜底）
    const fallback = path.join(ROOT, 'index.html')
    if (fs.existsSync(fallback)) return serveFile(req, res, fallback)
    return send(res, 404, 'Not Found')
  })
})

server.listen(PORT, HOST, () => {
  console.log(`[serve-site] ${ROOT} -> http://${HOST}:${PORT}`)
})
