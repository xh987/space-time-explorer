// 发布用静态服务器：只依赖 node 内置模块，为 deploy-site/ 里的构建产物提供正确的 MIME 与缓存头。
//
// 为什么不用 python3 -m http.server：
//   .webmanifest 会被当成 application/octet-stream，浏览器可能因此忽略 PWA manifest。
//
// 关键头：
//   - manifest.webmanifest → application/manifest+json
//   - sw.js / index.html   → no-cache（否则更新不生效）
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

function cacheControl(filePath) {
  const base = path.basename(filePath)
  if (base === 'index.html' || base === 'sw.js' || base === 'manifest.webmanifest') {
    return 'no-cache, must-revalidate'
  }
  return 'public, max-age=86400'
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
  const pre = precompressedPath(filePath, req.headers['accept-encoding'] || '')
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': cacheControl(filePath),
    'Service-Worker-Allowed': '/'
  }
  if (pre) {
    headers['Content-Encoding'] = pre.encoding
    headers['Vary'] = 'Accept-Encoding'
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
