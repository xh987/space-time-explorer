/**
 * H5-only lazy GLB fetch + Cache Storage helper.
 * Do not import this module in a Mini Program entry without platform adapters.
 */

export const GLB_CACHE_NAME = 'ste-collection-3d-v1.1'
const memoryBuffers = new Map()

export function clearCollectionGLBMemoryCache() {
  memoryBuffers.clear()
}

export async function clearCollectionGLBPersistentCache() {
  if (typeof caches === 'undefined') return false
  return caches.delete(GLB_CACHE_NAME)
}

export function assertGLB(arrayBuffer) {
  if (!(arrayBuffer instanceof ArrayBuffer) || arrayBuffer.byteLength < 20) {
    throw new Error('GLB too short')
  }
  const view = new DataView(arrayBuffer)
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Bad GLB magic')
  if (view.getUint32(4, true) !== 2) throw new Error('Unsupported GLB version')
  const declaredLength = view.getUint32(8, true)
  if (declaredLength > arrayBuffer.byteLength || declaredLength < 20) {
    throw new Error('Bad GLB length')
  }
  return arrayBuffer
}

function withTimeout(signal, timeoutMs) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  if (!controller) return { signal, cancel() {} }
  let timer = null
  const forwardAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', forwardAbort, { once: true })
  }
  timer = setTimeout(() => controller.abort(new Error('GLB timeout')), timeoutMs)
  return {
    signal: controller.signal,
    cancel() {
      clearTimeout(timer)
      if (signal) signal.removeEventListener('abort', forwardAbort)
    }
  }
}

/**
 * Versioned/hashed GLBs are immutable, so cache-first is safe.
 * Network failures fall through to the caller's static image; no exception is
 * swallowed into a false successful buffer.
 */
export function createGLBFetcher(options = {}) {
  const {
    cacheName = GLB_CACHE_NAME,
    timeoutMs = 18000,
    usePersistentCache = true,
    useMemoryCache = true,
    fetchImpl = (...args) => fetch(...args)
  } = options

  return async function fetchGLB(url, requestOptions = {}) {
    const { signal, cacheMode = 'default' } = requestOptions
    if (useMemoryCache && memoryBuffers.has(url)) {
      return memoryBuffers.get(url).slice(0)
    }

    let cache = null
    if (usePersistentCache && typeof caches !== 'undefined') {
      try {
        cache = await caches.open(cacheName)
        const hit = await cache.match(url)
        if (hit && hit.ok) {
          const buffer = assertGLB(await hit.arrayBuffer())
          if (useMemoryCache) memoryBuffers.set(url, buffer.slice(0))
          return buffer
        }
      } catch (error) {
        // Privacy mode/quota/Cache API unavailable: network still works.
        cache = null
      }
    }

    const timeout = withTimeout(signal, timeoutMs)
    try {
      const response = await fetchImpl(url, {
        method: 'GET',
        signal: timeout.signal,
        cache: cacheMode,
        credentials: 'omit'
      })
      if (!response || !response.ok) throw new Error(`GLB HTTP ${response && response.status}`)
      // An opaque CDN response cannot be read by arrayBuffer(); require CORS.
      if (response.type === 'opaque') throw new Error('GLB CDN response is opaque; enable CORS')
      const buffer = assertGLB(await response.arrayBuffer())
      if (useMemoryCache) memoryBuffers.set(url, buffer.slice(0))
      if (cache) {
        try {
          await cache.put(url, new Response(buffer.slice(0), {
            status: 200,
            headers: { 'Content-Type': 'model/gltf-binary' }
          }))
        } catch (error) {
          // Quota or unsupported cache entry must not block this display.
        }
      }
      return buffer
    } finally {
      timeout.cancel()
    }
  }
}
