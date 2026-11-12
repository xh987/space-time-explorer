<template>
  <view class="page">
    <view class="sum">已可离线 {{ offlineCount }} 册 · 占用 {{ usedText }}</view>
    <view class="tip">已可离线的册断网也能刷题；保存只占本机空间，可随时删除。</view>

    <view v-for="group in groups" :key="group.id" class="group">
      <text class="group-name">{{ group.name }}</text>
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

const manifest = ref(null)
const cached = ref({})
const busy = ref({})

const volumeName = (v) => {
  const m = /(\d)([ab])$/.exec(v)
  return m ? `${GRADE[m[1]] || m[1]}年级${m[2] === 'a' ? '上册' : '下册'}` : v
}

const bookUrl = (f) => new URL('static/quiz/' + f, location.href).href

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

const groups = computed(() => SUBJECTS.map((s) => ({ id: s.id, name: s.name, rows: rowsOf(s.id) })))
const offlineCount = computed(() => groups.value.reduce((n, g) => n + g.rows.filter((r) => r.offline).length, 0))
const usedText = computed(() => {
  const sum = groups.value.reduce((n, g) => n + g.rows.filter((r) => r.offline).reduce((m, r) => m + r.bytes, 0), 0)
  return sizeText(sum)
})

const toast = (title) => uni.showToast({ title, icon: 'none' })

async function swCache() {
  if (typeof caches === 'undefined') return null
  const keys = (await caches.keys()).filter((k) => k.indexOf('shikong-yinji-') === 0)
  return keys.length ? caches.open(keys[0]) : null
}

async function isCached(f) {
  try {
    return !!(await caches.match(bookUrl(f)))
  } catch (e) {
    return false
  }
}

async function refresh() {
  try {
    const data = await getManifest()
    manifest.value = data.books || {}
  } catch (e) {
    manifest.value = {}
  }
  const next = {}
  for (const s of SUBJECTS) {
    for (const entry of getSubjectVolumes(s.id)) {
      const item = manifest.value && manifest.value[entry.id]
      if (item && item.f) next[entry.id] = await isCached(item.f)
    }
  }
  cached.value = next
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
  for (const f of row.files) existed.push(await isCached(f))
  try {
    const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null
    if (est && est.quota && (est.usage || 0) + row.bytes > est.quota * 0.98) {
      throw { code: 'quota' }
    }
    for (const f of row.files) {
      const res = await fetch(bookUrl(f), { cache: 'reload' })
      if (!res || !res.ok) throw { code: 'net' }
      // SW 接管时已经落盘；未接管（或配额失败）时由页面补写
      if (!(await isCached(f))) await cache.put(new Request(bookUrl(f)), res.clone())
    }
    if (!(await isCached(row.files[0]))) throw { code: 'verify' }
    cached.value = { ...cached.value, [row.id]: true }
    toast('已保存，断网也能刷这册')
  } catch (e) {
    // 只回滚本次新写入的文件，已有缓存一律不动
    for (let i = 0; i < row.files.length; i++) {
      if (existed[i]) continue
      try {
        await cache.delete(bookUrl(row.files[i]))
      } catch (x) {
        /* 忽略 */
      }
    }
    toast(e && e.code === 'quota' ? `空间不足，需要 ${row.sizeText}` : '保存失败，网络或存储异常')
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
    }
    cached.value = { ...cached.value, [row.id]: false }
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
  min-height: 100vh;
  padding: 24rpx;
  background: #f5f6fa;
}
.sum {
  font-size: 30rpx;
  font-weight: 600;
  color: #1f2937;
}
.tip {
  margin-top: 10rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: #6b7280;
}
.group {
  margin-top: 28rpx;
  padding: 20rpx 24rpx 8rpx;
  background: #ffffff;
  border-radius: 20rpx;
}
.group-name {
  font-size: 24rpx;
  font-weight: 600;
  color: #374151;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 0;
  border-bottom: 1rpx solid #f3f4f6;
}
.row-main {
  display: flex;
  flex-direction: column;
}
.row-name {
  font-size: 26rpx;
  color: #1f2937;
}
.row-meta {
  margin-top: 4rpx;
  font-size: 20rpx;
  color: #6b7280;
}
.action {
  padding: 8rpx 20rpx;
  font-size: 22rpx;
  color: #5a67d8;
  background: #eef2ff;
  border-radius: 20rpx;
}
.action.primary {
  color: #ffffff;
  background: #1e3a8a;
}
.tag {
  font-size: 22rpx;
  color: #9ca3af;
}
</style>
