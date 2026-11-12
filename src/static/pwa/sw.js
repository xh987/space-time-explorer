/* 时空印记 PWA Service Worker
 *
 * 策略（v13）：
 * - 导航请求：缓存优先。先用已缓存的应用外壳秒开，再在后台用 version.json 检查新版本；
 *   版本变化时后台更新外壳，下一次打开生效。离线时 version.json 拉取失败，直接用缓存。
 * - 分册题库 static/quiz/<id>.<hash>.json：缓存优先（文件名带内容哈希，可长期缓存）
 * - 知识卡分片 static/cards/<subject>.json：跟「保存到本机」的学科一起落地，
 *   在线走 stale-while-revalidate 取新，离线回缓存；升级时与分册题库一起搬运
 * - 版本清单 version.json：联网取最新（2s 超时），失败回缓存清单；新清单会清理过期分册
 * - 同源静态资源（图标等）：缓存优先，后台静默更新
 * - 跨域请求（云服务 API）：完全不拦截，避免污染缓存或破坏鉴权
 *
 * version.json 由 scripts/attach-pwa.mjs 在构建时生成：
 * version = index.html 的 sha256 前 12 位，books = 各册当前的文件名/哈希/字节数。
 */

const VERSION = 'v33'
const CACHE_NAME = `shikong-yinji-${VERSION}`
const SHELL_KEY = './'
const SHELL_VERSION_KEY = './__shell_version'
const SHARECODE = self.location.search || ''
const SHELL_URL = './' + SHARECODE
const VERSION_URL = './version.json' + SHARECODE
// 分册清单缓存键固定为站点根 version.json，页面与预取都按这个键命中
const MANIFEST_KEY = new URL('version.json', self.registration.scope).href
// 只预缓存小体积资源；应用外壳由首次导航写入缓存，避免安装阶段重复下载整包 HTML。
const PRECACHE_URLS = [
  './manifest.webmanifest' + SHARECODE,
  './static/pwa/icon-192.png' + SHARECODE,
  './static/pwa/icon-512.png' + SHARECODE,
  './static/pwa/apple-touch-icon.png' + SHARECODE
]

let updating = false

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      // 逐个缓存：单个资源失败不阻塞整体安装
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            await cache.add(new Request(url, { cache: 'reload' }))
          } catch (e) {
            /* 忽略单个失败，运行时再补 */
          }
        })
      )
      // 安装阶段新缓存里必然还没有外壳，只同步版本清单，绝不写 SHELL_VERSION_KEY。
      // 曾经在这里按「缓存里有没有外壳」决定要不要写版本号，但查的是刚建好的空缓存，
      // 结果每次升级都写成「版本号新、外壳旧」，后续 checkForUpdate 永远误判为最新。
      await storeVersion(cache, false)
      await self.skipWaiting()
    })()
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      const newCache = await caches.open(CACHE_NAME)
      // 升级时保留旧外壳，避免已装用户在新 SW 生效后重复下载整包
      for (const key of keys.filter((k) => k !== CACHE_NAME)) {
        try {
          const oldCache = await caches.open(key)
          // 外壳与版本号必须成对搬运，而且以旧外壳里真实写入的 SHELL_VER 为准。
          // 旧缓存已经是「外壳旧、版本号新」时整对丢弃，交给 syncShell/warmShellCache 重下，
          // 这样自锁态也能在本次激活后自愈。
          const shell = await oldCache.match(SHELL_KEY)
          const ver = await oldCache.match(SHELL_VERSION_KEY)
          const shellVer = shell ? await shellVersionOf(shell.clone()) : ''
          const verText = ver ? (await ver.text()).trim() : ''
          if (shell && shellVer && shellVer === verText) {
            await newCache.put(SHELL_KEY, shell.clone())
            await newCache.put(SHELL_VERSION_KEY, versionResponse(shellVer))
          }
          const manifest = await oldCache.match(MANIFEST_KEY)
          if (manifest && !(await newCache.match(MANIFEST_KEY))) await newCache.put(MANIFEST_KEY, manifest.clone())
          // 已下载过的册与已落地的知识卡分片跟着升级，避免升级后离线包失效
          for (const req of await oldCache.keys()) {
            if (req.url.indexOf('/static/quiz/') === -1 && req.url.indexOf('/static/cards/') === -1) continue
            const hit = await oldCache.match(req)
            if (hit && !(await newCache.match(req))) await newCache.put(req, hit.clone())
          }
        } catch (e) {
          /* 旧缓存读取失败不影响激活 */
        }
        await caches.delete(key)
      }
      await self.clients.claim()
      await warmShellCache()
    })()
  )
})

// 首次访问时导航发生在 SW 接管之前，外壳还没有进缓存；延迟补一份，
// 保证「第一次正常访问 + 已预取本册」之后断网也能打开应用。
async function warmShellCache() {
  if (self.navigator && self.navigator.onLine === false) return
  const cache = await caches.open(CACHE_NAME)
  // 外壳可用 = 存在且与版本号一致；「外壳旧、版本号新」不算可用，需要重下
  if (await isShellUsable(cache)) return
  await new Promise((resolve) => setTimeout(resolve, 6000))
  if (self.navigator && self.navigator.onLine === false) return
  try {
    const res = await fetch(SHELL_URL, { cache: 'no-cache' })
    if (!res || !res.ok) return
    const ver = await shellVersionOf(res.clone())
    // 外壳与版本号成对写入，缺一不写
    if (!ver) return
    await cache.put(SHELL_KEY, res.clone())
    await cache.put(SHELL_VERSION_KEY, versionResponse(ver))
  } catch (e) {
    /* 补缓存失败不影响正常使用，下次导航仍会尝试 */
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  let url
  try {
    url = new URL(req.url)
  } catch (e) {
    return
  }

  // 只接管同源请求；云服务 API 走跨域，交给浏览器
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    event.respondWith(handleNavigate(event))
    return
  }

  // 版本清单：联网时取最新（2s 超时），失败回缓存清单，保证离线也能按册加载
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/static/quiz/manifest.json')) {
    event.respondWith(handleManifest(req))
    return
  }

  // 分册题库：文件名带内容哈希，可永久缓存
  if (url.pathname.indexOf('/static/quiz/') !== -1) {
    event.respondWith(cacheFirst(req))
    return
  }

  if (/\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(req))
    return
  }

  event.respondWith(staleWhileRevalidate(req))
})

// 页面消息：SKIP_WAITING = 点更新时跳过等待；SYNC_SHELL = 先把新外壳写进缓存再回话，
// 页面收到回话才刷新，避免刷新后仍是旧外壳。
self.addEventListener('message', (event) => {
  const data = event.data || {}
  const port = event.ports && event.ports[0]
  const reply = (msg) => {
    if (port) port.postMessage(msg)
  }
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting()
    reply({ type: 'OK' })
  } else if (data.type === 'SYNC_SHELL') {
    event.waitUntil(
      (async () => {
        let result = { version: '', updated: false }
        try {
          const cache = await caches.open(CACHE_NAME)
          result = await syncShell(cache)
        } catch (e) {
          /* 离线：直接回话，页面照常刷新，拿到的还是旧外壳 */
        }
        reply({ type: 'SHELL_READY', version: result.version })
      })()
    )
  }
})

async function handleNavigate(event) {
  const cache = await caches.open(CACHE_NAME)
  // 忽略 ?sharecode= 等查询参数：同一份外壳可服务所有带参数的导航链接，离线才能秒开
  const cached = await cache.match(SHELL_KEY, { ignoreSearch: true })
  if (cached) {
    // 先返回缓存，后台检查版本；下载不阻塞首屏
    event.waitUntil(checkForUpdate(cache))
    return cached
  }

  try {
    const res = await fetch(event.request, { cache: 'no-cache' })
    if (res && res.ok) {
      const put = cache.put(SHELL_KEY, res.clone()).catch(() => {})
      event.waitUntil(Promise.all([put, storeVersion(cache)]))
    }
    return res
  } catch (e) {
    return offlinePage()
  }
}

async function checkForUpdate(cache) {
  if (updating) return
  updating = true
  try {
    await syncShell(cache)
  } catch (e) {
    /* 离线或网络失败：继续用缓存外壳 */
  } finally {
    updating = false
  }
}

// 拉 version.json，与**缓存外壳里真实写入的 SHELL_VER** 比对；不等则下载新外壳。
// 不再只信任 __shell_version：只要出现「版本号新、外壳旧」，它就永远判「已是最新」。
// 返回 { version: 线上版本, updated: 本次是否真的换了外壳 }。
async function syncShell(cache) {
  const res = await fetchWithTimeout(VERSION_URL, 2000, { cache: 'no-store' })
  if (!res || !res.ok) return { version: '', updated: false }
  const text = await res.text()
  const remote = parseVersion(text)
  if (!remote) return { version: '', updated: false }
  // 清单同步缓存一份，离线时按册加载仍能拿到文件名
  await cache.put(MANIFEST_KEY, manifestResponse(text))
  const local = await readCachedShellVersion(cache)
  let updated = false
  if (local !== remote) {
    const shell = await fetch(SHELL_URL, { cache: 'no-cache' })
    if (shell && shell.ok) {
      const fetchedVer = await shellVersionOf(shell.clone())
      // 下到的整包确实是目标版本才落盘；旧内容/半截内容一律不写，下次导航重试
      if (!fetchedVer || fetchedVer === remote) {
        await cache.put(SHELL_KEY, shell.clone())
        await cache.put(SHELL_VERSION_KEY, versionResponse(remote))
        updated = true
      }
    }
  } else {
    // 外壳已是最新，顺手校正版本号，避免残留旧值
    await cache.put(SHELL_VERSION_KEY, versionResponse(remote))
  }
  await pruneQuizAssets(cache, text)
  return { version: remote, updated }
}

// 缓存里的外壳是否可用：必须存在，且外壳内写的 SHELL_VER 与版本号一致。
async function isShellUsable(cache) {
  const shell = await cache.match(SHELL_KEY, { ignoreSearch: true })
  if (!shell) return false
  const shellVer = await shellVersionOf(shell)
  if (!shellVer) return true
  const verRes = await cache.match(SHELL_VERSION_KEY)
  const verText = verRes ? (await verRes.text()).trim() : ''
  return !verText || verText === shellVer
}

async function readCachedShellVersion(cache) {
  const shell = await cache.match(SHELL_KEY, { ignoreSearch: true })
  if (!shell) return ''
  return shellVersionOf(shell)
}

async function shellVersionOf(response) {
  try {
    return parseShellVersion(await response.text())
  } catch (e) {
    return ''
  }
}

// 外壳里构建时写入的版本标记；dev 未替换的占位符按「没有」处理
function parseShellVersion(html) {
  const m = /SHELL_VER\s*=\s*['"]([^'"]+)['"]/.exec(html || '')
  const v = m ? m[1].trim() : ''
  return v.charAt(0) === '_' ? '' : v
}

// markShell=false 用于「还没有写入外壳」的场景（install）：此时只更新版本清单，
// 不写版本号，避免出现「版本号是新的、外壳还是旧的」。
async function storeVersion(cache, markShell = true) {
  try {
    const res = await fetchWithTimeout(VERSION_URL, 2000, { cache: 'no-store' })
    if (!res || !res.ok) return
    const text = await res.text()
    const v = parseVersion(text)
    if (v && markShell) await cache.put(SHELL_VERSION_KEY, versionResponse(v))
    await cache.put(MANIFEST_KEY, manifestResponse(text))
  } catch (e) {
    /* 忽略：下次导航再补 */
  }
}

async function handleManifest(req) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(MANIFEST_KEY)
  // 已知离线：直接用缓存清单，避免每次白等超时
  if (self.navigator && self.navigator.onLine === false) {
    return cached || new Response('{}', { status: 504, headers: { 'Content-Type': 'application/json' } })
  }
  try {
    const res = await fetchWithTimeout(MANIFEST_KEY, 2000, { cache: 'no-store' })
    if (res && res.ok) {
      await cache.put(MANIFEST_KEY, res.clone())
      return res
    }
  } catch (e) {
    /* 网络失败，回缓存 */
  }
  return cached || new Response('{}', { status: 504, headers: { 'Content-Type': 'application/json' } })
}

function parseVersion(text) {
  const raw = (text || '').trim()
  if (!raw) return ''
  try {
    const obj = JSON.parse(raw)
    if (obj && typeof obj.version === 'string') return obj.version.trim()
  } catch (e) {
    /* 旧版纯文本版本号 */
  }
  return raw
}

function manifestResponse(text) {
  return new Response(text, { headers: { 'Content-Type': 'application/json; charset=utf-8' } })
}

// 新清单生效后删除已不再引用的旧分册（文件名带哈希，URL 变化即为过期）。
// 先迁移再删：旧哈希文件的内容按册搬到新文件名下，已下载的册在升级后仍可离线打开；
// 迁移失败（或找不到对应新文件）时保留旧文件，不做删除。
async function pruneQuizAssets(cache, manifestText) {
  try {
    const data = JSON.parse(manifestText)
    const keep = new Set()
    const books = (data && data.books) || {}
    const entries = []
    for (const key of Object.keys(books)) {
      const book = books[key] || {}
      if (book.f) keep.add(book.f)
      // 索引文件与分册文件成对使用，两者都要保留
      if (book.i) keep.add(book.i)
      entries.push({ volumeId: key, file: book.f || '', index: book.i || '' })
    }
    if (!keep.size) return
    for (const req of await cache.keys()) {
      if (req.url.indexOf('/static/quiz/') === -1) continue
      const base = req.url.split('?')[0].split('/').pop()
      if (keep.has(base)) continue
      const migrated = await migrateQuizFile(cache, req, base, entries)
      if (migrated === 'failed') continue
      await cache.delete(req)
    }
  } catch (e) {
    /* 清单异常时不动缓存 */
  }
}

// 把旧哈希分册/索引的内容写到同册的新文件名下。
// 返回 migrated（已迁移/目标已存在）、unknown（清单里没有这一册，可删）、failed（迁移失败，保留旧文件）
async function migrateQuizFile(cache, req, base, entries) {
  const isIndex = /\.index\.json$/.test(base)
  const target = entries.find((item) => {
    const newName = isIndex ? item.index : item.file
    return newName && newName !== base && base.indexOf(item.volumeId + '.') === 0
  })
  if (!target) return 'unknown'
  const targetUrl = new URL(isIndex ? target.index : target.file, req.url).href
  try {
    if (await cache.match(targetUrl)) return 'migrated'
    const hit = await cache.match(req)
    if (!hit) return 'failed'
    await cache.put(targetUrl, hit.clone())
    return 'migrated'
  } catch (e) {
    return 'failed'
  }
}

function versionResponse(v) {
  return new Response(v, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}

function fetchWithTimeout(url, ms, options) {
  return new Promise((resolve, reject) => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      ctrl.abort()
      reject(new Error('timeout'))
    }, ms)
    fetch(url, { ...(options || {}), signal: ctrl.signal })
      .then((res) => {
        clearTimeout(timer)
        resolve(res)
      })
      .catch((err) => {
        clearTimeout(timer)
        reject(err)
      })
  })
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE_NAME)
  const hit = await cache.match(req)
  if (hit) return hit
  try {
    const res = await fetch(req)
    if (res && res.ok) cache.put(req, res.clone()).catch(() => {})
    return res
  } catch (e) {
    return new Response('', { status: 504, statusText: 'Offline' })
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE_NAME)
  const hit = await cache.match(req)
  const network = fetch(req)
    .then((res) => {
      if (res && res.ok) cache.put(req, res.clone()).catch(() => {})
      return res
    })
    .catch(() => null)
  if (hit) return hit
  const res = await network
  return res || new Response('', { status: 504, statusText: 'Offline' })
}

function offlinePage() {
  return new Response(
    '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>时空印记</title><body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#0B1220;color:#E8EEF9;font-family:-apple-system,sans-serif"><div style="text-align:center"><div style="font-size:48px">📡</div><p>当前离线，请连接网络后重试</p></div></body>',
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  )
}
