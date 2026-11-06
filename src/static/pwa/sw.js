/* 时空印记 PWA Service Worker
 *
 * 策略：
 * - 导航请求：网络优先（3.5s 超时），失败/超时回退已缓存的应用外壳 —— 在线拿最新版，离线可秒开
 * - 同源静态资源（图标等）：缓存优先，后台静默更新
 * - 跨域请求（云服务 API）：完全不拦截，避免污染缓存或破坏鉴权
 *
 * 应用是 viteSingleFile 单文件产物，整个应用就是 /index.html，
 * 因此只需要缓存这一份外壳即可实现全站离线。
 */

const VERSION = 'v10'
const CACHE_NAME = `shikong-yinji-${VERSION}`
const SHELL_URL = './'
// 只预缓存小体积资源；应用外壳（3.5MB 单文件 HTML）由首次导航请求写入缓存，
// 避免安装阶段把同一份 HTML 重复下载一遍。
const PRECACHE_URLS = [
  './manifest.webmanifest',
  './static/pwa/icon-192.png',
  './static/pwa/icon-512.png',
  './static/pwa/apple-touch-icon.png'
]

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
      await self.skipWaiting()
    })()
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      await self.clients.claim()
    })()
  )
})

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
    event.respondWith(networkFirst(req))
    return
  }

  if (/\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(req))
    return
  }

  event.respondWith(staleWhileRevalidate(req))
})

function fetchWithTimeout(req, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    fetch(req)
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

async function networkFirst(req) {
  const cache = await caches.open(CACHE_NAME)
  try {
    const res = await fetchWithTimeout(req, 3500)
    if (res && res.ok) {
      // 统一以 shell 键缓存，避免 ?sharecode= 之类查询参数产生多份副本
      cache.put(SHELL_URL, res.clone()).catch(() => {})
    }
    return res
  } catch (e) {
    const cached = await cache.match(SHELL_URL)
    if (cached) return cached
    return new Response(
      '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>时空印记</title><body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#0B1220;color:#E8EEF9;font-family:-apple-system,sans-serif"><div style="text-align:center"><div style="font-size:48px">📡</div><p>当前离线，请连接网络后重试</p></div></body>',
      { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    )
  }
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
