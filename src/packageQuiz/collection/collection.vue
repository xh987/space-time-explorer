<template>
  <view class="collection-page">
    <view class="collection-body">
      <view class="collection-head">
        <text class="collection-title">旅途收藏</text>
        <text class="collection-sub">已收集 {{ ownedTotal }}/{{ total }} · 通用残片 {{ fragments }}</text>
        <view class="collection-bar"><view class="collection-bar-fill" :style="{ width: overallPercent + '%' }"></view></view>
        <text class="collection-hint">每次出游按稀有度概率出新：普通 8% · 稀有 4.5% · 史诗 2% · 传说 0.4% · 神话 0.1%（合计 15%）。没出新不会给重复藏品，改为空手带回：通用残片 ×2，定向学科再 +1 片专属残片（优先进度最高的未拥有件）。</text>
        <text class="collection-week">本周新发现 {{ weekly.newCount }} 件</text>
        <view v-if="allReward" class="collection-all">
          <text class="collection-all-title">已集齐全部收藏</text>
          <text class="collection-all-sub">称号「{{ allReward.title }}」· 收藏册边框 · 主页徽记</text>
        </view>
      </view>

      <view
        v-for="section in sections"
        :key="section.id"
        class="collection-section"
        :class="[
          { 'is-complete': section.completed },
          suitStateOf(section.id) ? suitStateOf(section.id).frameClass : '',
          { 'is-suit-complete': suitStateOf(section.id) && suitStateOf(section.id).complete }
        ]"
      >
        <view class="collection-section-head" @tap="toggleSection(section.id)">
          <view class="collection-section-main">
            <text class="collection-section-title">{{ section.name }}</text>
            <text class="collection-section-count">{{ section.owned }}/{{ section.total }}</text>
            <text
              v-if="suitStateOf(section.id)"
              class="collection-suit-chip"
              :class="{ 'is-on': suitStateOf(section.id).complete }"
              :style="suitStateOf(section.id).complete ? { color: suitStateOf(section.id).accent, borderColor: suitStateOf(section.id).accent, background: suitStateOf(section.id).tint } : null"
            >✨ {{ suitStateOf(section.id).complete ? suitStateOf(section.id).title : '外观 ' + suitStateOf(section.id).ownedCount + '/' + suitStateOf(section.id).requiredCount }}</text>
          </view>
          <text class="collection-section-state">{{ section.completed ? '已集齐' : (expanded[section.id] ? '收起' : '展开') }}</text>
        </view>
        <text v-if="expanded[section.id] && !section.completed" class="collection-reward-hint">
          集齐解锁称号「{{ section.reward.title }}」· 收藏册边框 · 主页徽记
        </text>
        <view v-if="expanded[section.id] && section.completed" class="collection-reward-done">
          <text>称号「{{ section.reward.title }}」· 收藏册边框 · 主页徽记 已解锁</text>
        </view>
        <view v-if="expanded[section.id]" class="collection-grid">
          <view
            v-for="item in visibleItems(section.id)"
            :key="item.id"
            class="collection-cell"
            :class="{ 'is-locked': !isOwned(item.id) }"
            @tap="tapItem(item)"
          >
            <CollectibleSmallCard
              :item="item"
              :owned="isOwned(item.id)"
              :root="OBJECT_IMAGE_ROOT"
              @unavailable="onImageError"
            />
            <text class="collection-name">{{ isOwned(item.id) ? item.name : '未发现' }}</text>
            <text class="collection-rarity">{{ rarityLabel(item.rarity) }}</text>
          </view>
        </view>
        <view
          v-if="expanded[section.id] && visibleItems(section.id).length < section.total"
          class="collection-more"
          @tap="showMore(section.id)"
        >
          <text>显示全部 {{ section.total }} 件</text>
        </view>
      </view>

      <view class="collection-foot">
        <text>专属残片兑换整件：24/42/72/135/270；通用换专属 3:1，通用直接兑换整件按专属需求 ×3。残片不可换金币或经验。</text>
      </view>
    </view>

    <view v-if="detail" class="collection-mask" @tap="closeDetail">
      <view
        class="collection-detail"
        :class="[
          { 'is-locked': !isOwned(detail.id) },
          'subject-' + (detail.subject || 'his'),
          'rarity-' + (detail.rarity || 'common')
        ]"
        @tap.stop
      >
        <!-- 详情大厚卡：卡体 702×620rpx（正面 702×608 + 三层纸坯底部厚 12rpx），开窗 654×560rpx，方形舞台 536×536rpx -->
        <view class="collection-detail-card">
          <view v-for="sheet in 3" :key="sheet" class="cd-sheet"></view>
          <view class="cd-face">
            <view class="cd-window">
              <view class="collection-detail-img collection-detail-stage">
                <CollectionObjectImage
                  v-show="!liveReady"
                  :item="detail"
                  :owned="isOwned(detail.id)"
                  context="detail"
                  :root="OBJECT_IMAGE_ROOT"
                  :legacy-failed="!!failed[detail.id]"
                  :lazy-load="false"
                  :dim-locked="false"
                  @unavailable="onImageError(detail)"
                />
                <view
                  v-if="detailLiveEligible"
                  ref="liveSlotRef"
                  class="collection-live-slot"
                  :class="{ 'is-ready': liveReady }"
                  aria-hidden="true"
                ></view>
              </view>
            </view>
          </view>
        </view>
        <view v-if="detailLiveEligible" class="collection-live-toggle" @tap.stop="toggleLive3d">
          <text>{{ live3d ? '关闭实时 3D' : '实时 3D（实验）' }}</text>
        </view>
        <text class="collection-detail-name">{{ isOwned(detail.id) ? detail.name : '未发现' }}</text>
        <text class="collection-detail-meta">{{ detail.subjectName }} · {{ rarityLabel(detail.rarity) }}</text>
        <text class="collection-detail-intro">{{ isOwned(detail.id) ? detail.intro : '尚未发现该藏品，集齐专属残片或使用通用残片兑换后解锁。' }}</text>
        <template v-if="!isOwned(detail.id)">
          <view class="collection-detail-frags">
            <text>专属残片 {{ detailExclusive }}/{{ detailCost }}</text>
            <text>通用残片 {{ fragments }}</text>
          </view>
          <view class="collection-detail-actions">
            <view
              class="collection-detail-btn"
              :class="{ 'is-disabled': fragments < 3 || detailExclusive >= detailCost }"
              @tap="doConvert"
            >通用换专属 3:1</view>
            <view
              class="collection-detail-btn is-primary"
              :class="{ 'is-disabled': detailExclusive < detailCost }"
              @tap="doExclusive"
            >专属兑换 {{ detailCost }}</view>
            <view
              class="collection-detail-btn"
              :class="{ 'is-disabled': fragments < detailCost * 3 }"
              @tap="doGeneric"
            >通用兑换 {{ detailCost * 3 }}</view>
          </view>
        </template>
        <view v-else class="collection-detail-btn" @tap="closeDetail">知道了</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import { onLoad, onHide } from '@dcloudio/uni-app'
import { useUserStore } from '../../stores/user'
import { useGameStore } from '../../stores'
import { COLLECT_SUBJECTS, COLLECT_TOTAL, collectiblesOfSubject } from '../../data/collectibles'
import { collectionProgress, exchangeCostOf, rarityLabel, weeklyProgress } from '../../utils/collectibles'
import { subjectSuitState } from '../../utils/subjectSuits'
import { getLocalDateKey } from '../../utils/localDate'
import { playCardReveal } from '../../utils/sfx'
import CollectionObjectImage from './CollectionObjectImage.vue'
import CollectibleSmallCard from './CollectibleSmallCard.vue'
import { resolveCollectionObject } from './object-assets.mjs'

const userStore = useUserStore()
const gameStore = useGameStore()
const H5 = process.env.UNI_PLATFORM === 'h5'
const OBJECT_IMAGE_ROOT = '/static/collection-3d/v1.1'

// 五学科外观套装进度：收藏册学科 id（his/geo/mor/bio/che）通过 collectionSubjectId 桥接
const suitStateByCollectionId = computed(() => {
  const list = subjectSuitState({
    owned: (userStore.companionOutfits && userStore.companionOutfits.owned) || [],
    achievements: gameStore.achievements || []
  })
  return list.reduce((map, row) => {
    map[row.collectionSubjectId] = row
    return map
  }, {})
})
const suitStateOf = (sectionId) => suitStateByCollectionId.value[sectionId] || null

const total = COLLECT_TOTAL
const progress = computed(() => collectionProgress(userStore.companionCollection))
const sections = computed(() => progress.value.subjects)
const allReward = computed(() => progress.value.allReward)
const ownedTotal = computed(() => progress.value.subjects.reduce((sum, item) => sum + item.owned, 0))
const fragments = computed(() => (userStore.companionCollection && userStore.companionCollection.fragments) || 0)
const overallPercent = computed(() => (total ? Math.round((ownedTotal.value / total) * 100) : 0))
// 当周新发现进度：与出游/兑换写入同一口径（本地自然周、上限 3）
const todayKey = ref(getLocalDateKey())
const weekly = computed(() => weeklyProgress(userStore.companionCollection, todayKey.value))
// 跨天/跨周后重算周键（应用整夜挂着不重启也可刷新）
const onDayChange = () => {
  todayKey.value = getLocalDateKey()
  userStore.settleCompanion(todayKey.value)
}
onLoad(() => {
  uni.$on('ste:day-change', onDayChange)
})
onHide(() => {
  closeDetail()
})
onUnmounted(() => {
  uni.$off('ste:day-change', onDayChange)
  closeDetail()
  if (liveApi && typeof liveApi.destroySharedCollectionViewer === 'function') liveApi.destroySharedCollectionViewer()
})

// 首屏只展开第一个学科，网格先渲染 9 件，避免一次性请求 100 张图
const expanded = ref(COLLECT_SUBJECTS.reduce((map, item, index) => {
  map[item.id] = index === 0
  return map
}, {}))
const limits = ref(COLLECT_SUBJECTS.reduce((map, item) => {
  map[item.id] = 9
  return map
}, {}))
const failed = ref({})
const detail = ref(null)
const live3d = ref(false)
const liveReady = ref(false)
const liveSlotRef = ref(null)
let liveViewer = null
let liveApi = null
let liveRequestSeq = 0

const itemsOf = (subjectId) => collectiblesOfSubject(subjectId)
const limitOf = (subjectId) => limits.value[subjectId] || 9
const visibleItems = (subjectId) => itemsOf(subjectId).slice(0, limitOf(subjectId))
const isOwned = (id) => ((userStore.companionCollection && userStore.companionCollection.owned) || []).includes(id)

const onImageError = (item) => {
  if (!item || failed.value[item.id]) return
  failed.value = { ...failed.value, [item.id]: true }
}

const toggleSection = (subjectId) => {
  expanded.value = { ...expanded.value, [subjectId]: !expanded.value[subjectId] }
}

const showMore = (subjectId) => {
  limits.value = { ...limits.value, [subjectId]: itemsOf(subjectId).length }
}

const tapItem = (item) => {
  detail.value = item
}

const exclusiveCount = (item) => {
  const collection = userStore.companionCollection
  return (collection && collection.exclusive && collection.exclusive[item.id]) || 0
}
const detailCost = computed(() => (detail.value ? exchangeCostOf(detail.value.rarity) : 0))
const detailExclusive = computed(() => (detail.value ? exclusiveCount(detail.value) : 0))

// 详情弹层视觉：已拥有映射件用映射静态图（B01 768px / 旧 512px）+ 可选统一机位实时 GLB；未获得只给通用星印；其余件沿用旧 2D
const detailVisual = computed(() => {
  if (!detail.value) return null
  return resolveCollectionObject({
    item: detail.value,
    owned: isOwned(detail.value.id),
    context: 'detail',
    root: OBJECT_IMAGE_ROOT,
    legacyFailed: !!failed.value[detail.value.id]
  })
})
const detailLiveEligible = computed(() => H5 && !!(detailVisual.value && detailVisual.value.liveEligible && detailVisual.value.glbUrl))

// 关闭弹层 / 关闭实验开关 / 切换详情：销毁共享 viewer（dispose + forceContextLoss），
// 保证弹层最多 1 个 canvas，关闭后不残留 canvas 或 WebGL 上下文。
const releaseLiveViewer = () => {
  if (liveApi && typeof liveApi.destroySharedCollectionViewer === 'function') {
    try { liveApi.destroySharedCollectionViewer() } catch (error) { /* 已释放 */ }
  } else if (liveViewer) {
    try { liveViewer.destroy() } catch (error) { /* 已释放 */ }
  }
  liveViewer = null
}

const closeLiveViewer = () => {
  liveRequestSeq += 1
  liveReady.value = false
  releaseLiveViewer()
}

const closeDetail = () => {
  closeLiveViewer()
  live3d.value = false
  detail.value = null
}

const toggleLive3d = async () => {
  if (!detailLiveEligible.value) {
    live3d.value = false
    closeLiveViewer()
    return
  }
  if (live3d.value) {
    live3d.value = false
    closeLiveViewer()
    return
  }
  live3d.value = true
  liveReady.value = false
  const requestId = ++liveRequestSeq
  await nextTick()
  if (requestId !== liveRequestSeq || !live3d.value || !detail.value) return
  let mod = null
  // #ifdef H5
  try {
    mod = await import('./collection-live-viewer.js')
  } catch (error) {
    console.info('[collection3d] viewer import failed', error)
  }
  // #endif
  // uni-app H5 的 <view> 模板 ref 是组件实例，取 $el 交给 WebGL 容器
  const liveRef = liveSlotRef.value
  const slotEl = liveRef && (liveRef.$el || liveRef)
  if (requestId !== liveRequestSeq) return
  if (!mod || !detail.value || !slotEl) {
    live3d.value = false
    liveReady.value = false
    closeLiveViewer()
    return
  }
  liveApi = mod
  const fallbackToStatic = (reason) => {
    if (requestId !== liveRequestSeq) return
    console.info('[collection3d] static fallback', reason)
    liveReady.value = false
    live3d.value = false
    closeLiveViewer()
  }
  try {
    if (!liveViewer) {
      liveViewer = mod.getSharedCollectionViewer({
        fetchTimeoutMs: 4000,
        onFallback: (reason) => fallbackToStatic(reason),
        onContextLost: () => fallbackToStatic('context-lost')
      })
    }
    const visual = detailVisual.value
    if (!visual || !visual.glbUrl) {
      live3d.value = false
      closeLiveViewer()
      return
    }
    const ok = await liveViewer.open({
      url: visual.glbUrl,
      container: slotEl,
      model: visual.model,
      camera: visual.camera,
      timeoutMs: 4000
    })
    if (requestId !== liveRequestSeq) return
    if (ok && live3d.value && detail.value) {
      liveReady.value = true
      await nextTick()
      if (requestId !== liveRequestSeq || !liveViewer) return
      liveViewer.resize()
      liveViewer.draw()
    } else {
      liveReady.value = false
      live3d.value = false
      closeLiveViewer()
    }
  } catch (error) {
    if (requestId !== liveRequestSeq) return
    console.info('[collection3d] live failed', error)
    liveReady.value = false
    live3d.value = false
    closeLiveViewer()
  }
}

watch(() => (detail.value ? detail.value.id : ''), () => {
  closeLiveViewer()
  live3d.value = false
})

const doExclusive = () => {
  const item = detail.value
  if (!item) return
  if (detailExclusive.value < detailCost.value) {
    uni.showToast({ title: `专属残片不足 · 还差 ${detailCost.value - detailExclusive.value}`, icon: 'none' })
    return
  }
  const result = userStore.exchangeCollectibleWithExclusive(item.id)
  if (result && result.ok) {
    playCardReveal(item.rarity)
    closeDetail()
    uni.showToast({ title: `已兑换「${item.name}」`, icon: 'none' })
  } else if (result && result.reason === 'poor') {
    uni.showToast({ title: `专属残片不足 · 还差 ${(result.cost || 0) - (result.fragments || 0)}`, icon: 'none' })
  } else if (result && result.reason === 'owned') {
    uni.showToast({ title: '已经拥有', icon: 'none' })
  } else {
    uni.showToast({ title: '兑换未完成', icon: 'none' })
  }
}

const doGeneric = () => {
  const item = detail.value
  if (!item) return
  const cost = detailCost.value * 3
  if (fragments.value < cost) {
    uni.showToast({ title: `通用残片不足 · 还差 ${cost - fragments.value}`, icon: 'none' })
    return
  }
  const result = userStore.exchangeCollectibleWithGeneric(item.id)
  if (result && result.ok) {
    playCardReveal(item.rarity)
    closeDetail()
    uni.showToast({ title: `已兑换「${item.name}」`, icon: 'none' })
  } else if (result && result.reason === 'poor') {
    uni.showToast({ title: `通用残片不足 · 还差 ${(result.cost || cost) - (result.fragments || 0)}`, icon: 'none' })
  } else if (result && result.reason === 'owned') {
    uni.showToast({ title: '已经拥有', icon: 'none' })
  } else {
    uni.showToast({ title: '兑换未完成', icon: 'none' })
  }
}

const doConvert = () => {
  const item = detail.value
  if (!item) return
  const need = detailCost.value - detailExclusive.value
  if (need <= 0) {
    uni.showToast({ title: '专属残片已攒满', icon: 'none' })
    return
  }
  const affordable = Math.floor(fragments.value / 3)
  if (affordable <= 0) {
    uni.showToast({ title: '通用残片不足（3 换 1）', icon: 'none' })
    return
  }
  const result = userStore.convertGenericToExclusive(item.id, Math.min(need, affordable))
  if (result && result.ok) {
    uni.showToast({ title: `专属残片 +${result.count}`, icon: 'none' })
  } else if (result && result.reason === 'poor') {
    uni.showToast({ title: '通用残片不足（3 换 1）', icon: 'none' })
  } else if (result && result.reason === 'full') {
    uni.showToast({ title: '专属残片已攒满', icon: 'none' })
  } else {
    uni.showToast({ title: '转换未完成', icon: 'none' })
  }
}
</script>

<style lang="scss" scoped>
.collection-page {
  min-height: calc(100 * var(--vh1));
  background: $c-bg;
  padding-bottom: calc(#{$spr-64} + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.collection-body {
  max-width: 720px;
  margin: 0 auto;
  padding: $spr-24 $spr-24 0;
}
.collection-head {
  background: $c-surface;
  border-radius: $rr-32;
  padding: $spr-24;
  margin-bottom: $spr-24;
  box-shadow: $shadow-1;
}
.collection-title {
  display: block;
  font-size: $fsr-36;
  font-weight: bold;
  color: $c-gray-900;
}
.collection-sub {
  display: block;
  margin-top: $spr-8;
  font-size: $fsr-24;
  color: $c-gray-500;
}
.collection-bar {
  height: 12rpx;
  margin: $spr-16 0;
  background: $c-gray-100;
  border-radius: $rr-pill;
  overflow: hidden;
}
.collection-bar-fill {
  height: 100%;
  background: $grad-brand;
  border-radius: $rr-pill;
  transition: width $motion-base ease-out;
}
.collection-hint {
  display: block;
  font-size: $fsr-24;
  color: $c-gray-500;
  line-height: 1.6;
}
.collection-week {
  display: block;
  margin-top: $spr-8;
  font-size: $fsr-24;
  color: $c-gray-600;
}
.collection-all {
  margin-top: $spr-16;
  padding: $spr-16;
  border-radius: $rr-24;
  background: $c-brand-soft;
}
.collection-all-title {
  display: block;
  font-size: $fsr-28;
  font-weight: bold;
  color: $c-brand-ink;
}
.collection-all-sub {
  display: block;
  margin-top: 4rpx;
  font-size: $fsr-24;
  color: $c-gray-500;
}
.collection-section {
  background: $c-surface;
  border-radius: $rr-32;
  padding: $spr-24;
  margin-bottom: $spr-24;
  box-shadow: $shadow-1;
}
/* 收藏册边框：单科集齐后给分区加边框，不额外发经济奖励 */
.collection-section.is-complete {
  border: 2rpx solid $c-brand;
  box-shadow: 0 0 0 4rpx $c-brand-soft, $shadow-1;
}
/* 学科外观套装边框：集满该科 6 件外观后，在藏品边框外再套一层学科色描边 */
.collection-section.is-suit-complete {
  outline: 4rpx solid var(--suit-accent, #d8b25c);
  outline-offset: 3rpx;
}
.collection-section.suit-frame-history { --suit-accent: #326c59; }
.collection-section.suit-frame-geography { --suit-accent: #326f8b; }
.collection-section.suit-frame-morality { --suit-accent: #9d514b; }
.collection-section.suit-frame-biology { --suit-accent: #477a47; }
.collection-section.suit-frame-chemistry { --suit-accent: #5e528b; }
.collection-suit-chip {
  margin-left: 12rpx;
  padding: 2rpx 14rpx;
  font-size: 20rpx;
  line-height: 1.6;
  color: #9aa0a6;
  border: 2rpx solid #dcdfe3;
  border-radius: 999rpx;
  white-space: nowrap;
}
.collection-suit-chip.is-on {
  font-weight: bold;
}
.collection-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.collection-section-main {
  display: flex;
  align-items: baseline;
}
.collection-section-title {
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-gray-900;
}
.collection-section-count {
  margin-left: $spr-16;
  font-size: $fsr-24;
  color: $c-gray-500;
}
.collection-section-state {
  font-size: $fsr-24;
  color: $c-brand-ink;
}
.collection-reward-hint {
  display: block;
  margin-top: $spr-8;
  font-size: $fsr-24;
  color: $c-gray-500;
  line-height: 1.5;
}
.collection-reward-done {
  margin-top: $spr-8;
  padding: $spr-8 $spr-16;
  border-radius: $rr-16;
  background: $c-brand-soft;
  font-size: $fsr-24;
  color: $c-brand-ink;
}
/* 五列小厚卡网格：卡宽 124.4rpx，整格（卡 140 + 名称 30 + 品质 28 + 间距）约 206rpx，行距 12rpx。 */
.collection-grid {
  display: grid;
  grid-template-columns: repeat(5, 124.4rpx);
  justify-content: space-between;
  row-gap: 12rpx;
  margin-top: $spr-16;
}
.collection-cell {
  width: 124.4rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
}
.collection-name {
  display: block;
  width: 100%;
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 30rpx;
  color: $c-gray-900;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.collection-cell.is-locked .collection-name {
  color: $c-gray-400;
}
.collection-rarity {
  display: block;
  width: 100%;
  margin-top: 2rpx;
  font-size: 22rpx;
  line-height: 28rpx;
  color: $c-gray-500;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
}
.collection-more {
  margin-top: $spr-8;
  padding: $spr-16;
  text-align: center;
  border-radius: $rr-24;
  background: $c-gray-50;
  font-size: $fsr-24;
  color: $c-brand-ink;
}
.collection-foot {
  padding: $spr-8 $spr-16 $spr-24;
  font-size: $fsr-24;
  color: $c-gray-500;
  line-height: 1.6;
}
.collection-mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);
}
.collection-detail {
  --rarity-soft: rgba(155, 153, 141, 0.28);
  --subject-soft: #f4e8d4;
  --subject-ink: #6b4a1e;
  width: 726rpx;
  max-width: calc(100vw - 24rpx);
  max-height: 94vh;
  overflow-y: auto;
  box-sizing: border-box;
  padding: 12rpx 12rpx 32rpx;
  border-radius: 36rpx;
  background: $c-surface;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 12rpx 40rpx rgba(0, 0, 0, 0.28);
}
.rarity-common { --rarity-soft: rgba(155, 153, 141, 0.32); }
.rarity-rare { --rarity-soft: rgba(76, 111, 168, 0.34); }
.rarity-epic { --rarity-soft: rgba(193, 138, 50, 0.38); }
.rarity-legendary { --rarity-soft: rgba(152, 112, 196, 0.38); }
.rarity-mythic { --rarity-soft: rgba(196, 119, 157, 0.4); }
.subject-his { --subject-soft: #f4e8d4; --subject-ink: #6b4a1e; }
.subject-geo { --subject-soft: #e1f1f2; --subject-ink: #255e66; }
.subject-mor { --subject-soft: #f7e7e4; --subject-ink: #77302f; }
.subject-bio { --subject-soft: #e5f2e9; --subject-ink: #2b5c46; }
.subject-che { --subject-soft: #eee9fa; --subject-ink: #413579; }
/* 详情大厚卡：宽 702rpx，正面高 608rpx，三层纸坯底部厚 12rpx，总高 620rpx，圆角 32rpx。 */
.collection-detail-card {
  position: relative;
  width: 702rpx;
  height: 620rpx;
  flex: none;
}
.cd-sheet {
  position: absolute;
  left: 0;
  top: 0;
  width: 702rpx;
  height: 608rpx;
  box-sizing: border-box;
  border: 2rpx solid rgba(86, 67, 40, 0.16);
  border-radius: 32rpx;
  background: #e4dac8;
  box-shadow: inset 0 0 0 1rpx rgba(255, 255, 255, 0.28);
}
/* 三层纸坯：自下而上偏移 4 / 8 / 12rpx，底部总厚度 12rpx。 */
.cd-sheet:nth-child(1) { transform: translateY(4rpx); background: #e4dac8; }
.cd-sheet:nth-child(2) { transform: translateY(8rpx); background: #d6cbb7; }
.cd-sheet:nth-child(3) { transform: translateY(12rpx); background: #e8dfcf; }
.cd-face {
  position: absolute;
  z-index: 2;
  left: 0;
  top: 0;
  width: 702rpx;
  height: 608rpx;
  box-sizing: border-box;
  border-radius: 32rpx;
  overflow: hidden;
  border: 2rpx solid rgba(91, 72, 45, 0.24);
  background:
    radial-gradient(120% 75% at 12% 0%, rgba(255, 255, 255, 0.9), transparent 55%),
    linear-gradient(145deg, #fffdf8 0%, #f8f1e5 68%, #f1e7d6 100%);
  box-shadow:
    inset 0 0 0 1rpx rgba(255, 253, 247, 0.55),
    inset 0 0 0 4rpx var(--rarity-soft),
    0 4rpx 10rpx rgba(50, 39, 23, 0.14);
}
/* 开窗 654×560rpx，在 702×608 正面上四周留 24rpx；内部舞台 536×536rpx 居中。 */
.cd-window {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 654rpx;
  height: 560rpx;
  transform: translate(-50%, -50%);
  box-sizing: border-box;
  border-radius: 22rpx;
  overflow: hidden;
  border: 1rpx solid rgba(91, 72, 45, 0.16);
  background: radial-gradient(82% 76% at 48% 38%, #fffaf0 0%, var(--subject-soft) 100%);
  box-shadow:
    inset 0 4rpx 10rpx rgba(60, 42, 20, 0.14),
    0 1rpx 0 rgba(255, 255, 255, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
}
.collection-detail-img {
  width: 536rpx;
  height: 536rpx;
  max-width: 100%;
  flex: none;
}
.collection-detail-stage {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.collection-detail-stage > .collection-object-image {
  width: 100%;
  height: 100%;
}
.is-locked .cd-face {
  border-color: rgba(112, 112, 101, 0.22);
  background: linear-gradient(145deg, #f0ece4, #e4dfd5 72%, #d8d2c6);
  box-shadow:
    inset 0 0 0 1rpx rgba(255, 253, 247, 0.5),
    inset 0 0 0 4rpx rgba(112, 112, 101, 0.2),
    0 4rpx 10rpx rgba(50, 39, 23, 0.1);
}
.is-locked .cd-window {
  background: radial-gradient(circle at 50% 42%, #ebe7df, #d7d2c8);
  border-color: rgba(112, 112, 101, 0.2);
  box-shadow: inset 0 4rpx 10rpx rgba(68, 52, 29, 0.1), 0 1rpx 0 rgba(255, 255, 255, 0.62);
}
.is-locked .cd-sheet {
  background: #ddd7cb;
}
.is-locked .cd-sheet:nth-child(2) { background: #d1cabd; }
.is-locked .cd-sheet:nth-child(3) { background: #e2dcd0; }
.collection-live-slot {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  z-index: 2;
  display: none;
  pointer-events: none;
}
.collection-live-slot.is-ready {
  display: block;
}
/* 编译后 uni-app 会把 :deep(canvas) 改写成 uni-canvas，匹配不到 JS 动态创建的
   <canvas class="collection-object-canvas">；这里按类名约束，同时 viewer 内联兜底。 */
.collection-live-slot :deep(.collection-object-canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
  pointer-events: none;
}
.collection-live-toggle {
  margin-top: $spr-8;
  padding: 6rpx 20rpx;
  border-radius: $rr-pill;
  background: $c-gray-50;
  color: $c-gray-600;
  font-size: 22rpx;
  border: 1rpx solid $c-gray-100;
}
.collection-detail-name {
  margin-top: $spr-16;
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-gray-900;
}
.collection-detail-meta {
  margin-top: 4rpx;
  font-size: $fsr-24;
  color: $c-gray-500;
}
.collection-detail-intro {
  width: 100%;
  margin-top: $spr-16;
  font-size: $fsr-24;
  color: $c-gray-900;
  line-height: 1.7;
}
.collection-detail-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 80rpx;
  box-sizing: border-box;
  margin-top: $spr-24;
  padding: $spr-16 $spr-40;
  border-radius: $rr-pill;
  background: $c-brand;
  color: $c-white;
  font-size: $fsr-28;
}
.collection-detail-frags {
  width: 100%;
  margin-top: $spr-16;
  display: flex;
  justify-content: space-between;
  font-size: $fsr-24;
  color: $c-gray-600;
}
.collection-detail-actions {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
}
.collection-detail-actions .collection-detail-btn {
  margin-top: $spr-16;
  padding: $spr-16 $spr-24;
  min-height: 80rpx;
  font-size: $fsr-24;
  background: $c-gray-100;
  color: $c-gray-900;
}
.collection-detail-actions .collection-detail-btn.is-primary {
  background: $c-brand;
  color: $c-white;
}
.collection-detail-btn.is-disabled {
  opacity: 0.45;
}
</style>
