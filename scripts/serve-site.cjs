// 发布用静态服务器：只依赖 node 内置模块，为 deploy-site/ 里的构建产物提供正确的 MIME 与缓存头。
//
// 为什么不用 python3 -m http.server：
//   .webmanifest 会被当成 application/octet-stream，浏览器可能因此忽略 PWA manifest。
//
// 关键头：
//   - manifest.webmanifest → application/manifest+json
//   - index.html / sw.js / manifest.webmanifest / version.json / static 下固定名数据 → no-cache
//   - assets/ 与 static/quiz/ 下带内容哈希的文件 → 一年 immutable（无哈希一律降级 no-cache）
//   - 所有文件响应带 Vary: Accept-Encoding 与带编码维度的 ETag，支持 If-None-Match / If-Modified-Since
//   - 任何畸形 URL 与异常只回 4xx/5xx，不允许单请求打崩进程
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(process.env.SITE_ROOT || path.join(__dirname, '..', 'deploy-site'))
const ROOT_REAL = fs.realpathSync(ROOT)
const PORT = Number(process.env.PORT) || 3000
const HOST = '0.0.0.0'

const IMMUTABLE = 'public, max-age=31536000, immutable'
const NO_CACHE = 'no-cache, must-revalidate'
const DAY = 'public, max-age=86400'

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

// 内容哈希文件名：xxx.<8 位以上 base62>.js|css|json，或 xxx-<8 位以上 base62>.js
const HASHED_NAME = /[.-][A-Za-z0-9_-]{8,}\.(?:js|css|json)$/
// 题库索引分片：xxx.<10 位 sha256 前缀>.index.json
const HASHED_INDEX_NAME = /[.-][0-9a-f]{10}\.index\.json$/
const BINARY_STATIC = /\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf|mp3|mp4)$/
const COMPRESSIBLE = /^\.(html|js|css|json|webmanifest|txt)$/

function isHashed(relPath) {
  const base = path.basename(relPath)
  return HASHED_NAME.test(base) || HASHED_INDEX_NAME.test(base)
}

// 缓存策略按「相对 deploy-site 的 POSIX 路径」分档；判定前统一小写，避免大小写变体落到不同档。
function cacheControl(relPath) {
  const p = relPath.toLowerCase()
  if (p === 'index.html' || p === 'sw.js' || p === 'manifest.webmanifest') return NO_CACHE
  if (p === 'version.json') return 'no-cache, max-age=0, must-revalidate'
  if (p === 'static/quiz/manifest.json') return NO_CACHE
  if (p.startsWith('assets/') || p.startsWith('static/quiz/')) {
    // 长缓存只给带内容哈希的文件；固定名文件降级为 no-cache，避免将来误放被永久缓存
    return isHashed(p) ? IMMUTABLE : NO_CACHE
  }
  // static 下非题库资源：随版本更新的固定名数据（config/search/cards/story-intros/geo/timeline/graph…）
  // 统一同档，图片与字体等二进制素材保持一天
  if (p.startsWith('static/')) return BINARY_STATIC.test(p) ? DAY : NO_CACHE
  return DAY
}

// Accept-Encoding：解析 q 值，只认完整 token（x-br 不算 br），q=0 视为不可接受
function parseAcceptEncoding(header) {
  const map = new Map()
  let star = null
  for (const part of String(header || '').split(',')) {
    const segs = part.trim().split(';')
    const token = (segs[0] || '').trim().toLowerCase()
    if (!token) continue
    let q = 1
    for (let i = 1; i < segs.length; i++) {
      const pair = segs[i].trim().split('=')
      if (pair[0] && pair[0].trim().toLowerCase() === 'q') {
        const n = Number(pair[1])
        q = Number.isFinite(n) ? n : 0
      }
    }
    if (token === '*') star = q
    else map.set(token, q)
  }
  return { map, star }
}

function encodingQ(parsed, encoding) {
  if (parsed.map.has(encoding)) return parsed.map.get(encoding)
  if (parsed.star !== null) return parsed.star
  return encoding === 'identity' ? 1 : 0
}

// 返回 { encoding, file } 或 null（406）：按 q 排序，identity;q=0 时只能走压缩变体
function negotiate(filePath, acceptEncoding) {
  const parsed = parseAcceptEncoding(acceptEncoding)
  const identityQ = encodingQ(parsed, 'identity')
  // 二进制素材没有压缩变体，identity 不可接受时只能 406
  if (!COMPRESSIBLE.test(path.extname(filePath).toLowerCase())) {
    return identityQ > 0 ? { encoding: 'identity', file: filePath } : null
  }
  let best = null
  for (const [enc, suffix] of [['br', '.br'], ['gzip', '.gz']]) {
    if (!fs.existsSync(filePath + suffix)) continue
    const q = encodingQ(parsed, enc)
    if (q > 0 && (!best || q > best.q)) best = { enc, q, file: filePath + suffix }
  }
  if (best && best.q >= identityQ) return { encoding: best.enc, file: best.file }
  if (identityQ > 0) return { encoding: 'identity', file: filePath }
  if (best) return { encoding: best.enc, file: best.file }
  return null
}

// ETag 保留 mtime 的亚毫秒精度，降低同秒同大小碰撞概率；编码维度参与成串
function etagFor(stat, encoding) {
  return `"${encoding}-${stat.size.toString(16)}-${stat.mtimeMs}"`
}

function send(res, status, body, headers) {
  // 响应可能已经发出（例如流回调里的异常），此时再写头会抛 ERR_HTTP_HEADERS_SENT 打崩进程
  if (res.headersSent || res.writableEnded) return
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers
  })
  res.end(body)
}

function notModified(req, etag, mtimeMs) {
  const inm = req.headers['if-none-match']
  if (inm) {
    const list = inm.split(',').map((s) => s.trim())
    if (list.includes('*') || list.includes(etag)) return true
    return false
  }
  const ims = req.headers['if-modified-since']
  if (ims) {
    const since = Date.parse(ims)
    if (Number.isFinite(since)) return Math.floor(mtimeMs / 1000) * 1000 <= since
  }
  return false
}

function serveFile(req, res, filePath) {
  try {
    const relPath = path.relative(ROOT_REAL, filePath).split(path.sep).join('/')
    const ext = path.extname(filePath).toLowerCase()
    const choice = negotiate(filePath, req.headers['accept-encoding'])
    if (!choice) return send(res, 406, 'Not Acceptable')
    const stat = fs.statSync(choice.file)
    const etag = etagFor(stat, choice.encoding)
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': cacheControl(relPath),
      'Service-Worker-Allowed': '/',
      'Vary': 'Accept-Encoding',
      'ETag': etag,
      'Last-Modified': new Date(stat.mtimeMs).toUTCString()
    }
    if (choice.encoding !== 'identity') headers['Content-Encoding'] = choice.encoding

    if (notModified(req, etag, stat.mtimeMs)) {
      res.writeHead(304, headers)
      return res.end()
    }

    // 先确认能读到内容再写 200：stat 成功但 open 失败（权限、EMFILE、文件被替换）时
    // 若已经发出 200，浏览器会把 0 字节内容按该路径的缓存策略存下来；
    // assets/ 下是一年 immutable，必须回错误状态且不缓存。
    let fd
    try {
      fd = fs.openSync(choice.file, 'r')
    } catch (e) {
      return send(res, 503, 'Service Unavailable')
    }
    res.writeHead(200, headers)
    const stream = fs.createReadStream(choice.file, { fd })
    // 头已发出，流错误只能中断连接，不能回写错误状态
    stream.on('error', () => res.destroy())
    stream.pipe(res)
  } catch (e) {
    send(res, 500, 'Internal Error')
  }
}

// 越界校验基于解析后的规范路径：deploy-site 内指向外部的软链一律拒绝
function resolveInside(target) {
  const real = fs.realpathSync(target)
  if (real !== ROOT_REAL && !real.startsWith(ROOT_REAL + path.sep)) return null
  return real
}

function handle(req, res) {
  let pathname = '/'
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
  } catch (e) {
    return send(res, 400, 'Bad Request')
  }
  // %00 与其它控制字符会在 fs 调用里抛 ERR_INVALID_ARG_VALUE，入口直接拒绝
  if (/[\u0000-\u001f]/.test(pathname)) return send(res, 400, 'Bad Request')

  let target
  try {
    target = path.resolve(ROOT, pathname.replace(/^\/+/, '') || 'index.html')
  } catch (e) {
    return send(res, 400, 'Bad Request')
  }
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) return send(res, 403, 'Forbidden')

  fs.stat(target, (err, stat) => {
    try {
      if (!err && stat.isFile()) {
        const real = resolveInside(target)
        if (!real) return send(res, 403, 'Forbidden')
        return serveFile(req, res, real)
      }
      if (!err && stat.isDirectory()) {
        const idx = path.join(target, 'index.html')
        if (fs.existsSync(idx)) {
          const real = resolveInside(idx)
          if (!real) return send(res, 403, 'Forbidden')
          return serveFile(req, res, real)
        }
      }
      if (path.extname(target)) return send(res, 404, 'Not Found')
      // 无扩展名路径回落到应用外壳（应用是单文件产物，hash 路由，路径恒为 /，此处仅兜底）
      const fallback = path.join(ROOT, 'index.html')
      if (fs.existsSync(fallback)) {
        const real = resolveInside(fallback)
        if (!real) return send(res, 403, 'Forbidden')
        return serveFile(req, res, real)
      }
      return send(res, 404, 'Not Found')
    } catch (e) {
      send(res, 500, 'Internal Error')
    }
  })
}

const server = http.createServer((req, res) => {
  try {
    handle(req, res)
  } catch (e) {
    try {
      send(res, 500, 'Internal Error')
    } catch (e2) {
      /* 连接已断开，忽略 */
    }
  }
})

server.listen(PORT, HOST, () => {
  console.log(`[serve-site] ${ROOT} -> http://${HOST}:${PORT}`)
})
