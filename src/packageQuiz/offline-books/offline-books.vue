<template>
  <view class="page">
    <template v-if="loading">
      <view class="state">
        <text class="state-title">正在读取本机离线清单…</text>
        <text class="state-desc">首次进入需要几秒，请稍候</text>
      </view>
    </template>
    <template v-else-if="loadError">
      <view class="state">
        <text class="state-title">离线清单读取失败</text>
        <text class="state-desc">题库清单未就绪，暂时无法判断哪些册已可离线</text>
        <view class="retry" @tap="refresh">重新加载</view>
      </view>
    </template>
    <template v-else>
    <view class="sum">已可离线 {{ offlineCount }} 册 · 占用 {{ usedText }}</view>
    <view class="tip">已可离线的册断网也能刷题；知识卡按学科保存，同科册共用一份，删完该科的册才释放。保存只占本机空间，可随时删除。</view>

    <template v-if="!groups.length">
      <view class="state">
        <text class="state-title">暂无可管理的册</text>
        <text class="state-desc">本机题库清单为空，更新到含题库的版本后再来</text>
        <view class="retry" @tap="refresh">重新加载</view>
      </view>
    </template>

    <template v-else>
    <view v-for="group in groups" :key="group.id" class="group">
      <text class="group-name">{{ group.name }}<text v-if="group.cardBytes" class="row-meta"> · 知识卡 {{ group.cardText }}</text></text>
      <view v-for="row in group.rows" :key="row.id" class="row">
        <view class="row-main">
          <text class="row-name">{{ row.name }}</text>
          <text class="row-meta">{{ row.offline ? '已可离线' : '仅在线' }} · {{ row.sizeText }}</text>
        </view>
        <text v-if="row.empty" class="tag">题库待补充</text>
        <text v-else-if="busy[row.id]" class="tag">{{ busy[row.id] === 'del' ? '删除中…' : '保存中…' }}</text>
        <text v-else-if="row.offline" class="action" @tap="remove(row)">删除</text>
        <text v-else class="action primary" @tap="save(row)">保存到本机</text>
      </view>
    </view>
    </template>
    </template>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { getSubjectVolumes } from '@/packageQuiz/quizKit/quizBooks'
import { getManifest } from '@/packageQuiz/quizKit/quizAssetLoader'

const SUBJECTS = [
  { id: 'history', name: '历史' },
  { id: 'morality', name: '道德与法治' },
  { id: 'geography', name: '地理' },
  { id: 'biology', name: '生物' },
  { id: 'chemistry', name: '化学' }
]
const GRADE = { 7: '七', 8: '八', 9: '九' }
// 知识卡分片按学科存放，与 utils/cardContent.js 的 SHARD_FILES 保持一致
const CARD_SHARDS = {
  history: ['history.json', 'history-grade9.json'],
  geography: ['geography.json'],
  morality: ['politics.json'],
  biology: ['biology.json'],
  chemistry: ['chemistry.json']
}

const manifest = ref(null)
const cached = ref({})
const cardState = ref({})
const busy = ref({})
const loading = ref(true)
const loadError = ref(false)

const volumeName = (v) => {
  const m = /(\d)([ab])$/.exec(v)
  return m ? `${GRADE[m[1]] || m[1]}年级${m[2] === 'a' ? '上册' : '下册'}` : v
}

const bookUrl = (f) => new URL('static/quiz/' + f, location.href).href
const cardUrl = (f) => new URL('static/cards/' + f, location.href).href

const sizeText = (bytes) => {
  if (!bytes) return '—'
  return bytes < 102400 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(1)} MB`
}

const rowsOf = (subject) => getSubjectVolumes(subject).map((entry) => {
  const item = (manifest.value && manifest.value[entry.id]) || null
  const f = item && item.f
  const files = f ? [f].concat(item.i ? [item.i] : []) : []
  const bytes = item ? (item.b || 0) + (item.ib || 0) : 0
  return {
    id: entry.id,
    subject,
    volume: entry.volume,
    name: volumeName(entry.volume),
    empty: !!entry.empty || !files.length,
    files,
    bytes,
    sizeText: sizeText(bytes),
    offline: !!cached.value[entry.id]
  }
})

const groups = computed(() => SUBJECTS.map((s) => {
  const rows = rowsOf(s.id)
  const card = cardState.value[s.id] || { bytes: 0, ready: false }
  // 知识卡按学科只计一次：该学科还有已可离线的册，才把这份卡算进占用
  const cardBytes = rows.some((r) => r.offline) ? card.bytes : 0
  return { id: s.id, name: s.name, rows, cardBytes, cardText: sizeText(card.bytes) }
}))
const offlineCount = computed(() => groups.value.reduce((n, g) => n + g.rows.filter((r) => r.offline).length, 0))
const usedText = computed(() => {
  const sum = groups.value.reduce((n, g) => {
    const quiz = g.rows.filter((r) => r.offline).reduce((m, r) => m + r.bytes, 0)
    return n + quiz + g.cardBytes
  }, 0)
  return sizeText(sum)
})

const toast = (title) => uni.showToast({ title, icon: 'none' })

async function swCache() {
  if (typeof caches === 'undefined') return null
  const keys = (await caches.keys()).filter((k) => k.indexOf('shikong-yinji-') === 0)
  if (!keys.length) return null
  // 多缓存并存（升级过渡/孤儿缓存）时，只认真正持有当前应用外壳的那个缓存，
  // 不能拿 keys[0]，否则会读到旧缓存：状态显示错误、删除删不到该删的那份
  for (const key of keys) {
    try {
      const cache = await caches.open(key)
      if (await cache.match('./')) return cache
    } catch (e) {
      /* 单个缓存打不开就继续找 */
    }
  }
  // 没有任何缓存带外壳（首次安装尚未落盘）：退回名字里构建号最大的一份
  const sorted = keys.slice().sort()
  return caches.open(sorted[sorted.length - 1])
}

async function isCachedUrl(url) {
  try {
    return !!(await caches.match(url))
  } catch (e) {
    return false
  }
}

const isCached = (f) => isCachedUrl(bookUrl(f))

// 读缓存里真实占用的字节数，同时给出还缺哪些分片
async function measureUrls(cache, urls) {
  let bytes = 0
  const missing = []
  for (const url of urls) {
    let hit = null
    try {
      hit = cache ? await cache.match(url) : await caches.match(url)
    } catch (e) {
      hit = null
    }
    if (!hit) {
      missing.push(url)
      continue
    }
    try {
      bytes += (await hit.clone().arrayBuffer()).byteLength
    } catch (e) {
      /* 单个读不到大小按 0 计，不影响「是否齐全」判断 */
    }
  }
  return { bytes, missing }
}

// 学科知识卡分片状态：该学科有已可离线的册时，缺的分片静默补齐，保证断网打开卡不是空态
async function refreshCards(cache, quizCached) {
  const next = {}
  for (const s of SUBJECTS) {
    const files = CARD_SHARDS[s.id] || []
    const urls = files.map(cardUrl)
    let measured = await measureUrls(cache, urls)
    const hasOfflineVolume = getSubjectVolumes(s.id).some((entry) => quizCached[entry.id])
    if (hasOfflineVolume && measured.missing.length && cache && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      for (const url of measured.missing) {
        try {
          const res = await fetch(url, { cache: 'reload' })
          if (!res || !res.ok) continue
          if (!(await cache.match(url))) await cache.put(new Request(url), res.clone())
        } catch (e) {
          /* 单个分片失败不影响其它学科 */
        }
      }
      measured = await measureUrls(cache, urls)
    }
    next[s.id] = { bytes: measured.bytes, ready: files.length > 0 && measured.missing.length === 0 }
  }
  cardState.value = next
}

async function refresh() {
  loading.value = true
  loadError.value = false
  try {
    const data = await getManifest()
    manifest.value = data.books || {}
    if (!manifest.value || !Object.keys(manifest.value).length) throw new Error('empty manifest')
    const next = {}
    for (const s of SUBJECTS) {
      for (const entry of getSubjectVolumes(s.id)) {
        const item = manifest.value && manifest.value[entry.id]
        if (item && item.f) next[entry.id] = await isCached(item.f)
      }
    }
    cached.value = next
    await refreshCards(await swCache(), next)
  } catch (e) {
    // 清单没读到就不渲染 25 册，避免把「未就绪」显示成「全部仅在线」的假空态
    loadError.value = true
    manifest.value = null
  } finally {
    loading.value = false
  }
}

onMounted(refresh)

async function save(row) {
  if (busy.value[row.id]) return
  busy.value = { ...busy.value, [row.id]: 'save' }
  const cache = await swCache()
  if (!cache) {
    busy.value = { ...busy.value, [row.id]: '' }
    toast('离线缓存未就绪，请刷新页面')
    return
  }
  const existed = []
  // 本册题库 + 本学科知识卡分片；同学科卡已齐全时不再重复下载
  const cardReady = (cardState.value[row.subject] || {}).ready
  const targets = row.files.map(bookUrl).concat(cardReady ? [] : (CARD_SHARDS[row.subject] || []).map(cardUrl))
  for (const url of targets) existed.push(await isCachedUrl(url))
  const pending = targets.filter((url, i) => !existed[i])
  try {
    const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null
    if (est && est.quota && (est.usage || 0) + row.bytes > est.quota * 0.98) {
      throw { code: 'quota' }
    }
    for (const url of pending) {
      const res = await fetch(url, { cache: 'reload' })
      // 404 = 清单是旧的（弱网回退到了上一版 manifest），对应哈希的分册已下线：
      // 不再继续按旧哈希安装，明确报错并保留已有缓存
      if (res && res.status === 404) throw { code: 'stale' }
      if (!res || !res.ok) throw { code: 'net' }
      // SW 接管时已经落盘；未接管（或配额失败）时由页面补写
      if (!(await isCachedUrl(url))) await cache.put(new Request(url), res.clone())
    }
    if (!(await isCachedUrl(bookUrl(row.files[0])))) throw { code: 'verify' }
    cached.value = { ...cached.value, [row.id]: true }
    await refreshCards(cache, cached.value)
    toast('已保存，断网也能刷这册')
  } catch (e) {
    // 只回滚本次新写入的文件，已有缓存一律不动
    for (const url of pending) {
      try {
        await cache.delete(url)
      } catch (x) {
        /* 忽略 */
      }
    }
    if (e && e.code === 'stale') {
      toast('题库已更新，请刷新页面后重试')
    } else {
      toast(e && e.code === 'quota' ? `空间不足，需要 ${row.sizeText}` : '保存失败，网络或存储异常')
    }
  } finally {
    busy.value = { ...busy.value, [row.id]: '' }
  }
}

async function remove(row) {
  if (busy.value[row.id]) return
  busy.value = { ...busy.value, [row.id]: 'del' }
  try {
    const cache = await swCache()
    if (cache) {
      for (const f of row.files) await cache.delete(bookUrl(f))
      // 知识卡按学科共用：该学科没有别的已可离线的册，才一并释放，避免留下孤儿分片
      const stillOffline = getSubjectVolumes(row.subject).some((entry) => entry.id !== row.id && cached.value[entry.id])
      if (!stillOffline) {
        for (const f of (CARD_SHARDS[row.subject] || [])) await cache.delete(cardUrl(f))
      }
    }
    cached.value = { ...cached.value, [row.id]: false }
    await refreshCards(cache, cached.value)
    toast('已删除本机副本')
  } catch (e) {
    toast('删除失败，请重试')
  } finally {
    busy.value = { ...busy.value, [row.id]: '' }
  }
}
</script>

<style scoped>
.page {
  min-height: calc(100 * var(--vh1));
  padding: 24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  background: var(--c-page);
}
.sum {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--c-ink);
}
.tip {
  margin-top: 10rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink-3);
}
.group {
  margin-top: 28rpx;
  padding: 20rpx 24rpx 8rpx;
  background: var(--c-surface);
  border-radius: 20rpx;
}
.group-name {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--c-ink-2);
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 0;
  border-bottom: 1rpx solid var(--c-line);
}
.row-main {
  display: flex;
  flex-direction: column;
}
.row-name {
  font-size: 26rpx;
  color: var(--c-ink);
}
.row-meta {
  margin-top: 4rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 88rpx;
  min-height: 88rpx;
  box-sizing: border-box;
  padding: 8rpx 20rpx;
  font-size: 24rpx;
  color: var(--c-brand-ink);
  background: var(--c-brand-soft);
  border-radius: 20rpx;
}
.action.primary {
  color: #ffffff;
  background: var(--c-brand);
}
.tag {
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.state {
  margin-top: 160rpx;
  padding: 0 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.state-title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--c-ink);
}
.state-desc {
  margin-top: 12rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--c-ink-3);
  text-align: center;
}
.retry {
  min-width: 88rpx;
  min-height: 88rpx;
  margin-top: 36rpx;
  padding: 0 40rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  color: #ffffff;
  background: var(--c-brand);
  border-radius: 44rpx;
}
</style>
