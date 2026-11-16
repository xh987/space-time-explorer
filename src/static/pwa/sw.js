/* 时空印记 PWA Service Worker
 *
 * 策略（v14）：
 * - 应用外壳 = index.html + assets 下全部 js/css（多 chunk 产物）。安装时整包预缓存，
 *   会话内缺失的再补；离线打开因此不依赖「用户是否访问过某个页面」。
 * - 导航请求：缓存优先。先用已缓存的应用外壳秒开，再在后台用 version.json 检查新版本；
 *   版本变化时后台更新外壳，下一次打开生效。离线时 version.json 拉取失败，直接用缓存。
 * - 页面 chunk assets/*.js|css：文件名带内容哈希，缓存优先
 * - 分册题库 static/quiz/<id>.<hash>.json：缓存优先（文件名带内容哈希，可长期缓存）
 * - 知识卡分片 static/cards/<subject>.json：跟「保存到本机」的学科一起落地，
 *   在线走 stale-while-revalidate 取新，离线回缓存；升级时与分册题库一起搬运
 * - 版本清单 version.json：联网取最新（2s 超时），失败回缓存清单；新清单会清理过期分册
 * - 同源静态资源（图标等）：缓存优先，后台静默更新
 * - 跨域请求（云服务 API）：完全不拦截，避免污染缓存或破坏鉴权
 *
 * version.json 由 scripts/attach-pwa.mjs 在构建时生成：
 * version = 产物清单（index.html + assets 全部 js/css）的 sha256 前 12 位，
 * assets = 本次产物的 chunk 清单，books = 各册当前的文件名/哈希/字节数。
 */

const VERSION = 'v1.7.8'
// 只承认本应用的缓存名前缀：activate 清理与旧清单搬运都按它过滤，别的应用缓存一律不碰
const CACHE_PREFIX = 'shikong-yinji-'
const CACHE_NAME = `${CACHE_PREFIX}${VERSION}`
// 本次构建的全部 js/css（构建时由 attach-pwa 注入）。
// 它们与 index.html 一起构成外壳：缺一个 chunk，某个页面就会在离线时打不开。
const BUILD_ASSETS = []
const ASSET_LIST_KEY = './__asset_list'
const SHELL_KEY = './'
const SHELL_VERSION_KEY = './__shell_version'
const SHARECODE = self.location.search || ''
const SHELL_URL = './' + SHARECODE
const VERSION_URL = './version.json' + SHARECODE
// 分册清单缓存键固定为站点根 version.json，页面与预取都按这个键命中
const MANIFEST_KEY = new URL('version.json', self.registration.scope).href
// 上一版清单：旧分册只保留这一代，既保证离线可回退，又不会无限堆积
const PREV_MANIFEST_KEY = new URL('__prev_manifest', self.registration.scope).href
// 只预缓存小体积资源；应用外壳由首次导航写入缓存，避免安装阶段重复下载整包 HTML。
// 这里写不带参数的干净 URL：分享码统一由 precacheOne 拼一次，
// 否则会出现 ?sharecode=x?sharecode=y 这种取数串异常。
const PRECACHE_URLS = [
  './manifest.webmanifest',
  './static/pwa/icon-192.png',
  './static/pwa/icon-512.png',
  // manifest.webmanifest 的 maskable 图标，缺它时安卓桌面图标会走兜底
  './static/pwa/icon-maskable-512.png',
  './static/pwa/apple-touch-icon.png'
]

let updating = false

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      // 记下本代 chunk 清单，供下一次升级时判断「哪些 assets 可以搬过来」
      await cache.put(ASSET_LIST_KEY, manifestResponse(JSON.stringify(BUILD_ASSETS)))
      // 逐个缓存：单个资源失败不阻塞整体安装（activate 后 ensureAssets 再补）
      const urls = PRECACHE_URLS.concat(BUILD_ASSETS.map((p) => './' + p))
      await Promise.all(urls.map((url) => precacheOne(cache, url)))
      // 先把旧缓存里的清单留存为「上一版清单」，再写本代新清单。
      // 顺序不能反：新清单一旦落进新缓存，旧清单就再也读不到了，
      // 后续 pruneQuizAssets 会把 activate 刚搬过来的上一代分片当成过期内容删掉。
      await preservePreviousManifest(cache)
      // 安装阶段新缓存里必然还没有外壳，只同步版本清单，绝不写 SHELL_VERSION_KEY。
      // 曾经在这里按「缓存里有没有外壳」决定要不要写版本号，但查的是刚建好的空缓存，
      // 结果每次升级都写成「版本号新、外壳旧」，后续 checkForUpdate 永远误判为最新。
      await storeVersion(cache, false)
      // version.json 没拉到（离线/超时/跨版本被拒）时新缓存里没有清单，
      // 激活后离线取清单会回 504、已下载册按名取不到；用上一版清单兜底
      await adoptPreviousManifest(cache)
      await pruneStaleAssets(cache)
      await self.skipWaiting()
    })()
  )
})

// 换壳时把上一代清单搬进新缓存（键固定为 PREV_MANIFEST_KEY）。
// 新装用户没有任何旧缓存时直接返回；旧缓存读取失败只跳过，不阻塞安装。
async function preservePreviousManifest(cache) {
  try {
    if (await cache.match(PREV_MANIFEST_KEY)) return
    // 多个旧缓存并存时（连续两次升级未激活、或上次 activate 迁移失败保留了旧缓存），
    // caches.keys() 的顺序不保证；原来「读到哪份算哪份」可能把很旧的清单当上一版，
    // 随后 prune 会把真正的上一代分片删掉。这里按版本号从新到旧挑第一份可读清单。
    // 版本号相同的多次构建（缓存名带构建哈希）无法比较先后，取列表中后出现的那份。
    const decorated = (await caches.keys())
      .map((key, index) => ({ key, index }))
      .filter((item) => item.key !== CACHE_NAME && item.key.indexOf(CACHE_PREFIX) === 0)
      .map((item) => ({ ...item, version: cacheSemver(item.key) }))
      .sort((a, b) => compareCacheVersionDesc(a, b))
    let oldText = ''
    for (const item of decorated) {
      try {
        const oldCache = await caches.open(item.key)
        const res = await oldCache.match(MANIFEST_KEY)
        if (!res) continue
        const text = await res.text()
        if (text) {
          oldText = text
          break
        }
      } catch (e) {
        /* 单个旧缓存读不到不影响安装 */
      }
    }
    if (oldText) await cache.put(PREV_MANIFEST_KEY, manifestResponse(oldText))
  } catch (e) {
    /* 没有旧清单时只保留当前一代，不影响安装 */
  }
}

// 缓存名形如 shikong-yinji-v1.7.7-9d7a9ef0；只取版本主体三段数字，
// 构建哈希不参与比较（哈希无序，按数字比会把旧构建误判成更新）。
function cacheSemver(name) {
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(String(name).slice(CACHE_PREFIX.length))
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

function compareCacheVersionDesc(a, b) {
  const va = a.version
  const vb = b.version
  if (va && vb) {
    for (let i = 0; i < 3; i++) {
      if (va[i] !== vb[i]) return vb[i] - va[i]
    }
    // 同版本：后出现的缓存更可能是较新一代构建
    return b.index - a.index
  }
  if (va) return -1
  if (vb) return 1
  return b.index - a.index
}

// 安装时 version.json 没拉到：用刚留存的上一版清单顶上，保证离线仍有清单可用。
async function adoptPreviousManifest(cache) {
  try {
    if (await cache.match(MANIFEST_KEY)) return
    const prev = await cache.match(PREV_MANIFEST_KEY)
    if (prev) await cache.put(MANIFEST_KEY, prev.clone())
  } catch (e) {
    /* 兜底失败不影响安装 */
  }
}

// 同名缓存重装（同一版本重新构建）时，上一份产物的 chunk 不会自己消失，
// 缓存会只增不减。这里按本次 BUILD_ASSETS 清掉本代没有的 assets；
// 上一代清单里列出的 chunk 保留，离线回退仍可用。
async function pruneStaleAssets(cache) {
  try {
    if (!BUILD_ASSETS.length) return
    const keep = new Set(BUILD_ASSETS.map((p) => '/' + String(p).replace(/^\.?\//, '')))
    try {
      const prev = await cache.match(PREV_MANIFEST_KEY)
      if (prev) {
        const data = JSON.parse(await prev.text())
        for (const rel of (data && data.assets) || []) {
          if (rel) keep.add('/' + String(rel).replace(/^\.?\//, ''))
        }
      }
    } catch (e) {
      /* 上一版清单解析失败时只按本代清单清理 */
    }
    for (const req of await cache.keys()) {
      const pathname = new URL(req.url).pathname
      if (pathname.indexOf('/assets/') === -1) continue
      if (keep.has(pathname)) continue
      await cache.delete(req)
    }
  } catch (e) {
    /* 清理失败不影响安装 */
  }
}

// 预缓存单个 URL：带上分享码去取，按「不带参数的 URL」落盘，
// 这样运行时页面请求 ./assets/x.js 能直接命中（分享码只影响取数，不影响缓存键）。
async function precacheOne(cache, url) {
  try {
    const res = await fetch(url + SHARECODE, { cache: 'reload' })
    if (res && res.ok) await cache.put(url, res)
  } catch (e) {
    /* 忽略单个失败，ensureAssets 再补 */
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      const newCache = await caches.open(CACHE_NAME)
      // 升级时保留旧外壳，避免已装用户在新 SW 生效后重复下载整包。
      // 只清理本应用前缀的旧缓存：同源其他应用的缓存一律不动。
      for (const key of keys.filter((k) => k !== CACHE_NAME && k.indexOf(CACHE_PREFIX) === 0)) {
        // 只有整份搬运成功才删旧缓存：配额耗尽（QuotaExceededError）等失败时
        // 新缓存可能只搬了一部分，删掉旧缓存会让已下载册与上一代 chunk 当场丢失。
        // 搬运失败就保留旧缓存当退路，下次激活再试。
        let migrated = false
        try {
          const oldCache = await caches.open(key)
          // 上一代 chunk 清单：1.5.x 及更早的旧缓存没有这个键。
          // 没有清单就搬不了外壳引用的 chunk，搬过去只会让用户白屏一次，
          // 所以这类旧外壳整对丢弃，让新外壳直接接管。
          const oldListRes = await oldCache.match(ASSET_LIST_KEY)
          let oldList = []
          if (oldListRes) {
            try {
              oldList = JSON.parse(await oldListRes.text()) || []
            } catch (e) {
              oldList = []
            }
          }
          // 外壳与版本号必须成对搬运，而且以旧外壳里真实写入的 SHELL_VER 为准。
          // 旧缓存已经是「外壳旧、版本号新」时整对丢弃，交给 syncShell/warmShellCache 重下，
          // 这样自锁态也能在本次激活后自愈。
          const shell = await oldCache.match(SHELL_KEY)
          const ver = await oldCache.match(SHELL_VERSION_KEY)
          const shellVer = shell ? await shellVersionOf(shell.clone()) : ''
          const verText = ver ? (await ver.text()).trim() : ''
          if (shell && oldList.length && shellVer && shellVer === verText) {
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
          // 上一代 chunk 只搬「上一代清单里列出的、本次没有的」：
          // 旧外壳在后台更新完成前仍可能被导航命中，它的页面 chunk 必须还在。
          // 再往前代的 assets 随「上一代缓存名被删除」自然消失，不会无限堆积。
          const current = new Set(BUILD_ASSETS)
          for (const rel of oldList) {
            if (!rel || current.has(rel)) continue
            const url = './' + rel
            const hit = await oldCache.match(url, { ignoreSearch: true })
            if (hit && !(await newCache.match(url, { ignoreSearch: true }))) await newCache.put(url, hit.clone())
          }
          migrated = true
        } catch (e) {
          /* 旧缓存读取/搬运失败不影响激活；保留旧缓存，不删 */
        }
        if (migrated) await caches.delete(key)
      }
      await self.clients.claim()
      await ensureAssets()
      await warmShellCache()
    })()
  )
})

// 补装漏缓存的 chunk：安装阶段个别请求失败、或用户升级时正好处于弱网，
// 这里在激活后按清单补一次，保证离线包完整。
async function ensureAssets() {
  if (!BUILD_ASSETS.length) return
  if (self.navigator && self.navigator.onLine === false) return
  const cache = await caches.open(CACHE_NAME)
  for (const rel of BUILD_ASSETS) {
    const url = './' + rel
    if (await cache.match(url, { ignoreSearch: true })) continue
    await precacheOne(cache, url)
  }
}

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

  // 页面 chunk：文件名带内容哈希，同样可永久缓存；安装阶段已整体预缓存
  if (url.pathname.indexOf('/assets/') !== -1) {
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
  } else if (data.type === 'SYNC_SHELL' || data.type === 'CHECK_UPDATE') {
    event.waitUntil(
      (async () => {
        let result = { version: '', updated: false, outdated: false }
        try {
          const cache = await caches.open(CACHE_NAME)
          result = await syncShell(cache)
        } catch (e) {
          /* 离线：直接回话，页面照常刷新，拿到的还是旧外壳 */
        }
        // version 只报实际写进缓存的外壳版本；updated 才代表「本次真的换了外壳」
        reply({
          type: data.type === 'CHECK_UPDATE' ? 'UPDATE_STATE' : 'SHELL_READY',
          version: result.version,
          updated: !!result.updated,
          outdated: !!result.outdated
        })
      })()
    )
  }
})

async function handleNavigate(event) {
  // Cache Storage 不可用（配额耗尽/被禁用）时 caches.open 会抛错：
  // 不能让 respondWith 的 Promise reject，否则浏览器直接按网络错误处理、整站白屏。
  // 这里降级成纯网络访问，连网络也失败才回离线页。
  try {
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
  } catch (e) {
    try {
      return await fetch(event.request)
    } catch (err) {
      return offlinePage()
    }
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
// 返回 { version, updated, outdated }，其中 version 一律是**实际落在缓存里的外壳版本**：
// 没换成就回旧值（或空串），绝不把远端版本当「可用版本」回给页面，
// 否则页面会以为有新版本不停刷新，而缓存里始终是旧外壳（1.7.2 的刷新死循环）。
async function syncShell(cache) {
  const local = await readCachedShellVersion(cache)
  const res = await fetchWithTimeout(VERSION_URL, 2000, { cache: 'no-store' })
  if (!res || !res.ok) return { version: local, updated: false, outdated: false }
  const text = await res.text()
  const remote = parseVersion(text)
  if (!remote) return { version: local, updated: false, outdated: false }
  // 线上包版本与本 SW 版本不一致（新包已上线但配套 sw.js 还没被浏览器装上）：
  // 只换外壳会导致「新外壳 + 旧预缓存清单」混版，离线打开未访问页会 404。
  // 这里不落任何更新，等浏览器装上与新包配套的 SW 后统一更新。
  // 注意要比 version.json 里的 sw 字段（与 sw.js 的 VERSION 同源），不是业务产物哈希。
  const swTag = parseSwTag(text)
  if (VERSION && swTag && swTag !== VERSION) {
    // 明确回「无更新」：外壳没动，页面不能据此刷新
    return { version: local, updated: false, outdated: true }
  }
  // 清单同步缓存一份，离线时按册加载仍能拿到文件名
  await rememberPreviousManifest(cache, text)
  await cache.put(MANIFEST_KEY, manifestResponse(text))
  let updated = false
  if (local !== remote) {
    const shell = await fetch(SHELL_URL, { cache: 'no-cache' })
    if (shell && shell.ok) {
      const fetchedVer = await shellVersionOf(shell.clone())
      // 下到的整包必须带版本标记且等于目标版本才落盘。
      // 没有标记（半截页/占位符/被改写的页面）一律不写，否则会把「无版本」的
      // 外壳当成新外壳落进缓存，之后 readCachedShellVersion 返回空、永远判不出最新。
      if (fetchedVer && fetchedVer === remote) {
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
  // 只有真的换成了才回远端版本；否则回缓存里现在的外壳版本
  const applied = updated ? remote : await readCachedShellVersion(cache)
  return { version: applied, updated, outdated: false }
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
    // 跨发布安装：本 SW 还是旧一代，线上 version.json 已经换成新一代。
    // 这时落盘会得到「旧外壳 + 新一代清单」，离线打开未缓存分册会 404；
    // 清单里的 sw 字段与本 SW 的 VERSION 同源，不一致就整份不落地。
    const swTag = parseSwTag(text)
    if (VERSION && swTag && swTag !== VERSION) return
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
    const res = await fetchWithTimeout(MANIFEST_KEY, 1500, { cache: 'no-store' })
    if (res && res.ok) {
      const text = await res.clone().text()
      // 与本 SW 不配套的清单只回给页面，不进缓存，也不据它清理分片
      const swTag = parseSwTag(text)
      if (!VERSION || !swTag || swTag === VERSION) {
        await rememberPreviousManifest(cache, text)
        await cache.put(MANIFEST_KEY, res.clone())
        // 拿到新清单立刻清理两代以前的旧分片，避免旧题长期占空间
        await pruneQuizAssets(cache, text)
      }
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

// version.json 里的 sw 字段 = 构建时写入 sw.js 的 VERSION，用来判断「线上包与本 SW 是否配套」
function parseSwTag(text) {
  try {
    const obj = JSON.parse((text || '').trim())
    return obj && typeof obj.sw === 'string' ? obj.sw.trim() : ''
  } catch (e) {
    return ''
  }
}

function manifestResponse(text) {
  return new Response(text, { headers: { 'Content-Type': 'application/json; charset=utf-8' } })
}

// 新清单生效后删除两代以前的旧分册（文件名带哈希，URL 变化即为过期）。
// 只保留「当前清单 + 上一版清单」引用到的分片：上一版留着供弱网/离线回退，
// 绝不把旧内容写到新文件名下——那会让 cacheFirst 永久命中旧题。
async function pruneQuizAssets(cache, manifestText) {
  try {
    const keep = new Set()
    const addBooks = (data) => {
      const books = (data && data.books) || {}
      for (const key of Object.keys(books)) {
        const book = books[key] || {}
        if (book.f) keep.add(book.f)
        // 索引文件与分册文件成对使用，两者都要保留
        if (book.i) keep.add(book.i)
      }
    }
    addBooks(JSON.parse(manifestText))
    try {
      const prev = await cache.match(PREV_MANIFEST_KEY)
      if (prev) addBooks(JSON.parse(await prev.text()))
    } catch (e) {
      /* 上一版清单缺失时只按当前清单清理 */
    }
    if (!keep.size) return
    for (const req of await cache.keys()) {
      if (req.url.indexOf('/static/quiz/') === -1) continue
      const base = req.url.split('?')[0].split('/').pop()
      if (keep.has(base)) continue
      await cache.delete(req)
    }
  } catch (e) {
    /* 清单异常时不动缓存 */
  }
}

// 清单换代前把上一份落盘：离线时页面仍可按旧文件名取到已缓存分片
async function rememberPreviousManifest(cache, nextText) {
  try {
    const prev = await cache.match(MANIFEST_KEY)
    if (!prev) return
    const prevText = await prev.text()
    if (!prevText || prevText === nextText) return
    await cache.put(PREV_MANIFEST_KEY, manifestResponse(prevText))
  } catch (e) {
    /* 记不住上一版不影响本次更新 */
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
  // Cache Storage 抛错时降级成直接走网络，不能把 reject 抛给 respondWith
  try {
    const cache = await caches.open(CACHE_NAME)
    const hit = await cache.match(req)
    if (hit) return hit
    const res = await fetch(req)
    if (res && res.ok) cache.put(req, res.clone()).catch(() => {})
    return res
  } catch (e) {
    try {
      return await fetch(req)
    } catch (err) {
      return new Response('', { status: 504, statusText: 'Offline' })
    }
  }
}

async function staleWhileRevalidate(req) {
  try {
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
  } catch (e) {
    try {
      return await fetch(req)
    } catch (err) {
      return new Response('', { status: 504, statusText: 'Offline' })
    }
  }
}

function offlinePage() {
  return new Response(
    '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>时空印记</title><body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#0B1220;color:#E8EEF9;font-family:-apple-system,sans-serif"><div style="text-align:center"><div style="font-size:48px">📡</div><p>当前离线，请连接网络后重试</p></div></body>',
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  )
}
