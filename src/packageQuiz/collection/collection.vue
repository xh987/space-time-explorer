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

      <view class="collection-showcase">
        <view class="showcase-head">
          <text class="showcase-title">3D 藏品陈列</text>
          <text class="showcase-sub">厚纸卡外壳保留 · 仅 3D 藏品 · 固定机位 · 未获得为通用星印</text>
        </view>
        <view class="showcase-grid">
          <view v-for="row in showcaseItems" :key="row.key" class="showcase-cell">
            <CollectibleCard
              :item="row.item"
              :owned="row.owned"
              :fragments="row.fragments"
              :cost="row.cost"
              :subtitle="row.subtitle"
              :serial="row.serial"
              :object-root="OBJECT_IMAGE_ROOT"
              image-context="detail"
              @open="onShowcaseOpen"
            />
          </view>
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
            <view class="collection-thumb" :class="'rarity-' + item.rarity">
              <view class="collection-img">
                <CollectionObjectImage
                  :item="item"
                  :owned="isOwned(item.id)"
                  context="list"
                  :root="OBJECT_IMAGE_ROOT"
                  :legacy-failed="!!failed[item.id]"
                  :lazy-load="true"
                  :dim-locked="false"
                  @unavailable="onImageError(item)"
                />
              </view>
              <text v-if="!isOwned(item.id)" class="collection-lock">?</text>
            </view>
            <text class="collection-name">{{ isOwned(item.id) ? item.name : '未发现' }}</text>
            <text class="collection-rarity">{{ rarityLabel(item.rarity) }}</text>
            <text v-if="!isOwned(item.id)" class="collection-frag">{{ exclusiveCount(item) }}/{{ exchangeCostOf(item.rarity) }}</text>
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
      <view class="collection-detail" @tap.stop>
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
import { COLLECT_SUBJECTS, COLLECT_TOTAL, COLLECTIBLES, collectiblesOfSubject } from '../../data/collectibles'
import { collectionProgress, exchangeCostOf, rarityLabel, weeklyProgress } from '../../utils/collectibles'
import { subjectSuitState } from '../../utils/subjectSuits'
import { getLocalDateKey } from '../../utils/localDate'
import { playCardReveal } from '../../utils/sfx'
import CollectionObjectImage from './CollectionObjectImage.vue'
import CollectibleCard from './CollectibleCard.vue'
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

const achievementOwned = computed(() => (gameStore.achievements || []).includes('challenge_star_300'))

// 四张 3D 厚卡并列陈列：竹简 / 指南针 / 挑战三百星 / 通用未获得星印
const showcaseItems = computed(() => {
  const findItem = (id) => COLLECTIBLES.find((entry) => entry.id === id) || null
  const bamboo = findItem('his-005')
  const compass = findItem('his-009')
  const star = {
    id: 'challenge_star_300',
    subject: 'his',
    subjectName: '历史',
    rarity: 'legendary',
    name: '挑战三百星',
    kind: 'achievement',
    subtitle: '挑战关累计获得 300 星'
  }
  const lockedPool = COLLECTIBLES.find((entry) => !isOwned(entry.id)) || null
  const lockedItem = {
    id: '__locked_generic_seal__',
    subject: lockedPool ? lockedPool.subject : 'his',
    subjectName: lockedPool ? lockedPool.subjectName : '历史',
    rarity: lockedPool ? lockedPool.rarity : 'mythic',
    name: '未发现',
    locked: true
  }
  return [
    {
      key: 'his-005',
      item: bamboo,
      owned: isOwned('his-005'),
      fragments: bamboo ? exclusiveCount(bamboo) : 0,
      cost: bamboo ? exchangeCostOf(bamboo.rarity) : 0,
      subtitle: '编连成册 · 书写历史',
      serial: 'NO. HIS—005'
    },
    {
      key: 'his-009',
      item: compass,
      owned: isOwned('his-009'),
      fragments: compass ? exclusiveCount(compass) : 0,
      cost: compass ? exchangeCostOf(compass.rarity) : 0,
      subtitle: '磁石指方 · 舟行辨向',
      serial: 'NO. HIS—009'
    },
    {
      key: 'challenge_star_300',
      item: star,
      owned: achievementOwned.value,
      fragments: 0,
      cost: 0,
      subtitle: '挑战关累计获得 300 星',
      serial: 'ACH / 300★'
    },
    {
      key: 'locked',
      item: lockedItem,
      owned: false,
      fragments: lockedPool ? exclusiveCount(lockedPool) : 0,
      cost: exchangeCostOf(lockedPool ? lockedPool.rarity : 'mythic'),
      subtitle: '',
      serial: 'NO. ???'
    }
  ].filter((row) => !!row.item)
})

const onShowcaseOpen = (item) => {
  if (!item) return
  if (item.id === 'his-005' || item.id === 'his-009') {
    const real = COLLECTIBLES.find((entry) => entry.id === item.id)
    if (real) tapItem(real)
  }
}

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
/* 3D 藏品陈列：四张厚纸卡并列；卡壳（角度/纸层/厚度）在 CollectibleCard 内保持不变 */
.collection-showcase {
  background: $c-surface;
  border-radius: $rr-32;
  padding: $spr-24 $spr-8 $spr-8;
  margin-bottom: $spr-24;
  box-shadow: $shadow-1;
  overflow: hidden;
}
.showcase-head {
  padding: 0 $spr-16 $spr-8;
}
.showcase-title {
  display: block;
  font-size: $fsr-32;
  font-weight: bold;
  color: $c-gray-900;
}
.showcase-sub {
  display: block;
  margin-top: 4rpx;
  font-size: $fsr-24;
  color: $c-gray-500;
}
.showcase-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
  align-items: start;
  justify-items: center;
}
.showcase-cell {
  width: 100%;
  min-width: 0;
  display: flex;
  justify-content: center;
}
@media (max-width: 640px) {
  .showcase-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 4px;
  }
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
.collection-grid {
  display: flex;
  flex-wrap: wrap;
  margin-top: $spr-16;
}
.collection-cell {
  width: 20%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8rpx 0 $spr-16;
}
.collection-thumb {
  position: relative;
  width: 96rpx;
  height: 96rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: $rr-16;
  border: 2rpx solid transparent;
  background: $c-gray-50;
  box-sizing: border-box;
}
.collection-img {
  width: 96rpx;
  height: 96rpx;
}
.rarity-rare {
  border-color: $c-brand-ink;
  background: $c-brand-soft;
}
.rarity-epic {
  border-color: $c-warning;
  background: $c-warning-bg;
}
.rarity-legendary {
  border-color: #c084fc;
  background: rgba(192, 132, 252, 0.14);
  box-shadow: 0 0 0 2rpx rgba(192, 132, 252, 0.35);
}
.rarity-mythic {
  border-color: #f0abfc;
  background: rgba(240, 171, 252, 0.16);
  box-shadow: 0 0 0 2rpx rgba(240, 171, 252, 0.45), 0 0 12rpx rgba(240, 171, 252, 0.45);
}
.collection-cell.is-locked .collection-thumb {
  opacity: 0.45;
}
.collection-lock {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 30rpx;
  height: 30rpx;
  line-height: 30rpx;
  text-align: center;
  border-radius: 50%;
  background: $c-gray-400;
  color: $c-white;
  font-size: 24rpx;
}
.collection-name {
  margin-top: $spr-8;
  max-width: 100%;
  font-size: 24rpx;
  color: $c-gray-900;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.collection-cell.is-locked .collection-name {
  color: $c-gray-400;
}
.collection-rarity {
  font-size: 24rpx;
  color: $c-gray-500;
}
.collection-frag {
  margin-top: 2rpx;
  font-size: 24rpx;
  color: $c-brand-ink;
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
  width: 78%;
  max-width: 560rpx;
  padding: $spr-32;
  border-radius: $rr-32;
  background: $c-surface;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.collection-detail-img {
  width: 420rpx;
  height: 420rpx;
  max-width: 100%;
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
.collection-live-slot :deep(canvas) {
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
