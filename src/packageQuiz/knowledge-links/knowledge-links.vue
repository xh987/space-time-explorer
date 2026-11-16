<template>
  <view class="page">
    <view v-if="stack.length" class="nav">
      <text class="nav-back" @click="back">‹ 返回上一个知识点</text>
    </view>

    <view v-if="loading" class="state"><text class="state-text">正在整理这课的关联…</text></view>
    <!-- 图谱取不到与「课卡不存在」是两回事：前者可重试，不能把用户误导成入参无效 -->
    <view v-else-if="loadError" class="state">
      <text class="state-text">关联图谱加载失败</text>
      <button class="state-btn" @click="retryLoad">点击重试</button>
    </view>
    <view v-else-if="!center" class="state"><text class="state-text">没有找到这张课卡</text></view>

    <template v-else>
      <view class="hero" @click="openFace">
        <text class="hero-sub">{{ center.subjectName }} · {{ center.volumeName }}</text>
        <text class="hero-name">{{ center.chapterTag }} {{ center.name }}</text>
        <text class="hero-hint">点这里看本课卡面</text>
      </view>

      <view v-for="group in groups" :key="group.key" class="sec">
        <view class="sec-head">
          <text class="sec-title">{{ group.title }}</text>
          <text class="sec-count">{{ group.items.length }}</text>
        </view>
        <text v-if="group.note" class="sec-note">{{ group.note }}</text>
        <view v-for="item in group.items" :key="group.key + item.id" class="row" @click="focusOn(item.id)">
          <view class="row-main">
            <text class="row-name">{{ item.card.chapterTag }} {{ item.card.name }}</text>
            <text class="row-meta">{{ item.meta }}</text>
          </view>
          <text class="row-arrow">›</text>
        </view>
      </view>

      <view v-if="!groups.length" class="state">
        <text class="state-text">这课暂无关联与相邻课次</text>
      </view>
    </template>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad, onBackPress } from '@dcloudio/uni-app'
import { getCardPool } from '@/utils/companion'

const GRAPH_URL = './static/graph/atlas-graph.json'
const pool = getCardPool()
const poolMap = {}
pool.forEach((card) => { poolMap[card.id] = card })

let graphTask = null
function loadGraph() {
  if (!graphTask) {
    graphTask = fetch(GRAPH_URL, { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
  }
  return graphTask
}

const nodes = ref(null)
const rev = ref({})
const loading = ref(true)
const loadError = ref(false)
const centerId = ref('')
const stack = ref([])

// 加载失败置错误态并给重试入口；重试要丢弃上次的失败 Promise，否则会一直复用同一个 null
function load() {
  loading.value = true
  loadError.value = false
  loadGraph().then((data) => {
    if (!data) {
      loading.value = false
      loadError.value = true
      return
    }
    buildIndex(data)
    loading.value = false
  })
}

function retryLoad() {
  graphTask = null
  load()
}

// 深链直进且页内栈为空时，系统返回兜底到选册页
onBackPress(() => {
  if (stack.value.length) {
    back()
    return true
  }
  if (getCurrentPages().length > 1) return false
  uni.redirectTo({ url: '/packageQuiz/volume-select/volume-select' })
  return true
})

const center = computed(() => poolMap[centerId.value] || null)

function buildIndex(data) {
  const dict = (data && data.t) || []
  const map = {}
  const reverse = {}
  ;((data && data.n) || []).forEach((row) => {
    const id = row[0]
    if (!poolMap[id]) return
    const tags = (row[1] || []).map((index) => dict[index]).filter(Boolean)
    const related = (row[2] || []).filter((target) => poolMap[target] && target !== id)
    map[id] = { tags, related }
    related.forEach((target) => {
      if (!reverse[target]) reverse[target] = []
      if (reverse[target].indexOf(id) === -1) reverse[target].push(id)
    })
  })
  nodes.value = map
  rev.value = reverse
}

function rowOf(id, why) {
  const card = poolMap[id]
  return { id, card, meta: why ? `${card.volumeName} · ${why}` : card.volumeName }
}

const groups = computed(() => {
  const index = nodes.value
  const id = centerId.value
  if (!index || !poolMap[id]) return []
  const out = []
  const me = index[id] || { tags: [], related: [] }
  const myTags = new Set(me.tags)

  // 1. 同标签：标签完全相等才算，共享标签多的排前面
  const tagRows = []
  Object.keys(index).forEach((other) => {
    if (other === id) return
    const shared = index[other].tags.filter((tag) => myTags.has(tag))
    if (!shared.length) return
    const row = rowOf(other, `同标签 ${shared.slice(0, 2).join('、')}`)
    row.weight = shared.length
    row.chapter = row.card.chapter
    tagRows.push(row)
  })
  tagRows.sort((a, b) => b.weight - a.weight || a.chapter - b.chapter)
  if (tagRows.length) {
    out.push({ key: 'tag', title: '同标签知识点', note: '两课标签完全相同的知识点', items: tagRows })
  }

  // 2. 相关课：作者标注的相关课，双向合并
  const relIds = {}
  me.related.forEach((target) => { relIds[target] = '相关课' })
  ;(rev.value[id] || []).forEach((source) => {
    relIds[source] = relIds[source] === '相关课' ? '互相标注' : '相关课'
  })
  delete relIds[id]
  const relRows = Object.keys(relIds).map((target) => rowOf(target, relIds[target]))
  relRows.sort((a, b) => a.card.chapter - b.card.chapter)
  if (relRows.length) {
    out.push({ key: 'rel', title: '相关课', note: '课卡里标注的相关课次，双向合并', items: relRows })
  }

  // 3. 同科相邻：只作教材顺序参考，不算知识点关联
  const base = poolMap[id]
  const nearRows = pool
    .filter((card) => card.subject === base.subject && card.volume === base.volume && Math.abs(card.chapter - base.chapter) === 1)
    .sort((a, b) => a.chapter - b.chapter)
    .map((card) => rowOf(card.id, '教材相邻'))
  if (nearRows.length) {
    out.push({ key: 'near', title: '同科相邻', note: '教材顺序上的前后课，不按知识点关联计算', items: nearRows })
  }

  return out
})

function focusOn(id) {
  if (!poolMap[id] || id === centerId.value) return
  const next = stack.value.concat(centerId.value)
  stack.value = next.length > 5 ? next.slice(next.length - 5) : next
  centerId.value = id
  uni.pageScrollTo({ scrollTop: 0, duration: 0 })
}

function back() {
  // 深链直进且页内栈为空：回退到选册页，避免点了没反应
  if (!stack.value.length) {
    uni.navigateBack({
      fail: () => uni.redirectTo({ url: '/packageQuiz/volume-select/volume-select' })
    })
    return
  }
  const list = stack.value.slice()
  centerId.value = list.pop()
  stack.value = list
  uni.pageScrollTo({ scrollTop: 0, duration: 0 })
}

function openFace() {
  const card = center.value
  if (!card) return
  uni.navigateTo({
    url: `/packageQuiz/knowledge-atlas/knowledge-atlas?subject=${card.subject}&volume=${card.volume}&chapter=${card.chapter}`
  })
}

function resolveEntry(options) {
  if (options && options.card && poolMap[options.card]) return options.card
  if (options && options.subject && options.volume && options.chapter) {
    const id = `${options.subject}:${options.volume}:${Number(options.chapter)}`
    if (poolMap[id]) return id
  }
  return ''
}

onLoad((options) => {
  centerId.value = resolveEntry(options)
  load()
})
</script>

<style scoped>
.page {
  min-height: calc(100 * var(--vh1));
  background: var(--c-page);
  padding: 24rpx 24rpx calc(60rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.nav {
  display: flex;
  align-items: center;
  margin-bottom: 8rpx;
}
.nav-back {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  box-sizing: border-box;
  padding-left: 8rpx;
  margin-left: -8rpx;
  font-size: 26rpx;
  color: var(--c-brand-ink);
}
.hero {
  display: flex;
  flex-direction: column;
  padding: 28rpx 24rpx;
  background: var(--c-surface);
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(30, 58, 138, 0.08);
}
.hero-sub {
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.hero-name {
  margin-top: 10rpx;
  font-size: 34rpx;
  font-weight: 600;
  color: var(--c-ink);
}
.hero-hint {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.sec {
  margin-top: 32rpx;
}
.sec-head {
  display: flex;
  align-items: center;
}
.sec-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--c-ink-2);
}
.sec-count {
  margin-left: 12rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.sec-note {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: var(--c-ink-4);
}
.row {
  display: flex;
  align-items: center;
  padding: 24rpx;
  margin-top: 16rpx;
  background: var(--c-surface);
  border-radius: 20rpx;
}
.row-main {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.row-name {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--c-ink);
}
.row-meta {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--c-ink-3);
}
.row-arrow {
  font-size: 30rpx;
  color: var(--c-ink-4);
  margin-left: 12rpx;
}
.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 40rpx 40rpx;
}
.state-text {
  font-size: 28rpx;
  color: var(--c-ink-3);
}
.state-btn {
  margin-top: 24rpx;
  padding: 0 48rpx;
  min-height: 88rpx;
  line-height: 88rpx;
  font-size: 28rpx;
  color: #ffffff;
  background: var(--c-brand);
  border-radius: 999rpx;
}
.state-btn::after {
  border: none;
}
</style>
