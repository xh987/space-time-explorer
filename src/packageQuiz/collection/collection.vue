<template>
  <view class="collection-page">
    <view class="collection-body">
      <!-- K01：头部只留一行收集进度 + 进度条 + 本周新发现，长规则收进「玩法说明」弹层 -->
      <view class="collection-head">
        <view class="collection-head-row">
          <text class="collection-title">收集进度</text>
          <view class="collection-help-btn" data-action="rules" @tap="rulesOpen = true"><text>玩法说明 ?</text></view>
        </view>
        <text class="collection-sub">已收集 {{ ownedTotal }}/{{ total }} · 通用残片 {{ fragments }}</text>
        <view class="collection-bar"><view class="collection-bar-fill" :style="{ width: overallPercent + '%' }"></view></view>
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
            <!-- K02：未获得卡不显示稀有度，只显示不进度的专属残片数，避免反推品质 -->
            <text class="collection-rarity">{{ isOwned(item.id) ? rarityLabel(item.rarity) : ('专属残片 ' + exclusiveCount(item)) }}</text>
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

    </view>

    <!-- K01：长规则收进「玩法说明」弹层（原头部整段规则 + 底部成本说明） -->
    <view v-if="rulesOpen" class="collection-rules-mask" data-modal="rules" @tap="rulesOpen = false">
      <view class="collection-rules-panel" @tap.stop>
        <view class="collection-rules-head">
          <text class="collection-rules-title">玩法说明</text>
          <text class="collection-rules-close" data-action="close-rules" @tap="rulesOpen = false">✕</text>
        </view>
        <text class="collection-rules-p">每次出游按稀有度概率出新：普通 8% · 稀有 4.5% · 史诗 2% · 传说 0.4% · 神话 0.1%（合计 15%）。没出新不会给重复藏品，改为空手带回：通用残片 ×2，定向学科再 +1 片专属残片（优先进度最高的未拥有件）。</text>
        <text class="collection-rules-p">未发现藏品可用专属残片或通用残片兑换，所需数量在兑换确认层显示；通用换专属 3:1。残片不可换金币或经验。</text>
      </view>
    </view>

    <view v-if="detail" class="collection-mask" @tap="closeDetail">
      <!-- K04：右上角 44×44 关闭热区，与卡片保持 ≥12px -->
      <view class="collection-detail-close" role="button" aria-label="关闭详情" data-action="close-detail" @tap.stop="closeDetail"><text>✕</text></view>
      <view
        class="collection-detail"
        :class="[
          { 'is-locked': !isOwned(detail.id) },
          'subject-' + (detail.subject || 'his'),
          isOwned(detail.id) ? 'rarity-' + (detail.rarity || 'common') : ''
        ]"
        @tap.stop
      >
        <!-- K04：大卡正面展示（原 7°/-22° 透视改为正面），外层收紧到卡面尺寸，8 层纸坯仍保留 -->
        <view class="collection-detail-card">
          <view class="cd-scene">
            <view class="cd-ground-shadow"></view>
            <view class="cd-rotor">
              <view v-for="sheet in 8" :key="sheet" class="cd-sheet" :style="{ '--i': sheet }"></view>
              <view class="cd-face">
                <view class="cd-grain"></view>
                <view class="cd-foil"></view>
                <view class="cd-inner"></view>
                <view class="cd-sheen"></view>
                <view class="cd-top">
                  <text class="cd-subject">{{ detail.subjectName }}</text>
                  <text v-if="isOwned(detail.id)" class="cd-rarity">◆ {{ rarityLabel(detail.rarity) }}</text>
                </view>
                <view class="cd-window">
                  <view class="cd-win-grid"></view>
                  <view class="cd-win-sun"></view>
                  <text class="cd-win-emboss">{{ (detail.subjectName || '藏').slice(0, 1) }}</text>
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
                      @retry="onDetailImageRetry"
                    />
                    <view
                      v-if="detailLiveEligible"
                      ref="liveSlotRef"
                      class="collection-live-slot"
                      :class="{ 'is-ready': liveReady }"
                      aria-hidden="true"
                    ></view>
                  </view>
                  <!-- K05：3D 状态芯片（加载中 / 可旋转 / 失败重试）与手势提示 -->
                  <view v-if="detailLiveEligible" class="collection-live-status" :class="'is-' + liveState" data-role="live-status">
                    <text v-if="liveState === 'loading'" class="collection-live-chip">3D 加载中…</text>
                    <text v-else-if="liveState === 'ready'" class="collection-live-chip is-ready">3D · 可旋转</text>
                    <view v-else-if="liveState === 'failed'" class="collection-live-chip is-retry" data-action="retry-live" @tap.stop="retryLive3d"><text>静态图 · 重试 3D</text></view>
                  </view>
                  <text v-if="liveState === 'ready'" class="collection-live-gesture">单指旋转 · 双指缩放</text>
                  <view class="cd-win-frame"></view>
                </view>
                <view class="cd-copy">
                  <text class="cd-name">{{ isOwned(detail.id) ? detail.name : '未发现' }}</text>
                  <text v-if="isOwned(detail.id)" class="cd-title-mark">◆</text>
                </view>
                <view class="cd-foil-stamp"></view>
                <view class="cd-bottom">
                  <text class="cd-bottom-rarity">{{ isOwned(detail.id) ? rarityLabel(detail.rarity) + '藏品' : '未获得' }}</text>
                  <text v-if="isOwned(detail.id)" class="cd-serial" aria-hidden="true">NO. {{ String(detail.id || '').toUpperCase() }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>
        <text class="collection-detail-intro">{{ isOwned(detail.id) ? detail.intro : '尚未发现该藏品，集齐专属残片或使用通用残片兑换后解锁。' }}</text>
        <template v-if="!isOwned(detail.id)">
          <!-- Top10 #7 / K06：未获得详情不显示成本与品质；兑换确认层才显示所需残片 -->
          <view class="collection-detail-frags">
            <text>已攒专属残片 {{ detailExclusive }}</text>
            <text>通用残片 {{ fragments }}</text>
          </view>
          <view class="collection-detail-actions">
            <view class="collection-detail-btn is-primary" data-action="exchange-exclusive" @tap="openExchangeConfirm('exclusive')">兑换藏品</view>
            <view class="collection-detail-links">
              <text class="collection-detail-link" data-action="convert" @tap="doConvert">通用换专属 3:1</text>
              <text class="collection-detail-link" data-action="exchange-generic" @tap="openExchangeConfirm('generic')">通用残片兑换</text>
            </view>
          </view>
        </template>
        <view v-else class="collection-detail-btn" @tap="closeDetail">知道了</view>

        <!-- K06：兑换确认层，显示所需残片、现有数量与差额；不足态仍是可读灰字 -->
        <view v-if="exchangeMode && !isOwned(detail.id)" class="exchange-mask" data-role="exchange-confirm" @tap.stop="exchangeMode = ''">
          <view class="exchange-panel" @tap.stop>
            <text class="exchange-title">兑换未发现藏品</text>
            <text class="exchange-desc">{{ exchangeDesc }}</text>
            <view class="exchange-actions">
              <view class="collection-detail-btn exchange-cancel" data-action="exchange-cancel" @tap.stop="exchangeMode = ''">再等等</view>
              <view
                class="collection-detail-btn exchange-confirm"
                :class="{ 'is-short': exchangeShort }"
                data-action="exchange-confirm"
                @tap.stop="confirmExchange"
              >{{ exchangeConfirmLabel }}</view>
            </view>
          </view>
        </view>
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
// GLB 首开需经移动网络拉取（实测 480kbps 弱网下 277KB 的 his-001 首帧约 14s，旧 4s 阈值直接回退静态），
// 给到 18s；等待期间展示 768 静态图，只有真正失败/超时才回退静态。
const LIVE_3D_TIMEOUT_MS = 18000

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
const liveReady = ref(false)
// K05：详情 3D 状态机 idle / loading / ready / failed
const liveState = ref('idle')
const rulesOpen = ref(false)
const exchangeMode = ref('')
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

// 关闭弹层 / 切换藏品 / 页面隐藏 / 失败回退：销毁共享 viewer（dispose + forceContextLoss），
// 保证弹层最多 1 个 canvas，关闭后不残留 canvas 或 WebGL 上下文。
const releaseLiveViewer = () => {
  if (liveApi && typeof liveApi.destroySharedCollectionViewer === 'function') {
    try { liveApi.destroySharedCollectionViewer() } catch (error) { /* 已释放 */ }
  } else if (liveViewer) {
    try { liveViewer.destroy() } catch (error) { /* 已释放 */ }
  }
  liveViewer = null
  liveApi = null
}

const closeLiveViewer = () => {
  liveRequestSeq += 1
  liveReady.value = false
  liveState.value = 'idle'
  releaseLiveViewer()
}

const closeDetail = () => {
  closeLiveViewer()
  exchangeMode.value = ''
  detail.value = null
}

// 详情常开实时 3D：仅 H5 + 已拥有 + 有映射 GLB 的藏品自动加载；768 静态图只在加载中/失败回退时占位。
// 每次发起先递增序号，在途旧请求（快速切换藏品/关闭弹层/页面隐藏）一律作废，始终最多 1 个 canvas。
const startLive3d = async (itemId) => {
  if (!detail.value || detail.value.id !== itemId || !detailLiveEligible.value) return
  const requestId = ++liveRequestSeq
  liveReady.value = false
  liveState.value = 'loading'
  await nextTick()
  if (requestId !== liveRequestSeq || !detail.value || detail.value.id !== itemId) return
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
  if (!mod || !detail.value || detail.value.id !== itemId || !slotEl) {
    if (requestId === liveRequestSeq) { closeLiveViewer(); liveState.value = 'failed' }
    return
  }
  liveApi = mod
  const fallbackToStatic = (reason) => {
    if (requestId !== liveRequestSeq) return
    console.info('[collection3d] static fallback', reason)
    closeLiveViewer()
    liveState.value = 'failed'
  }
  try {
    if (!liveViewer) {
      liveViewer = mod.getSharedCollectionViewer({
        fetchTimeoutMs: LIVE_3D_TIMEOUT_MS,
        onFallback: fallbackToStatic,
        onContextLost: () => fallbackToStatic('context-lost')
      })
    }
    const visual = detailVisual.value
    if (!visual || !visual.glbUrl) {
      if (requestId === liveRequestSeq) { closeLiveViewer(); liveState.value = 'failed' }
      return
    }
    const ok = await liveViewer.open({
      url: visual.glbUrl,
      container: slotEl,
      model: visual.model,
      camera: visual.camera,
      timeoutMs: LIVE_3D_TIMEOUT_MS
    })
    if (requestId !== liveRequestSeq) return
    if (ok && detail.value && detail.value.id === itemId) {
      liveReady.value = true
      liveState.value = 'ready'
      await nextTick()
      if (requestId !== liveRequestSeq || !liveViewer) return
      liveViewer.resize()
      liveViewer.draw()
    } else {
      // GLB 加载失败/超时：保留静态图占位，释放 canvas 与上下文，并给出重试入口
      closeLiveViewer()
      liveState.value = 'failed'
    }
  } catch (error) {
    if (requestId !== liveRequestSeq) return
    console.info('[collection3d] live failed', error)
    closeLiveViewer()
    liveState.value = 'failed'
  }
}

// K05：静态图兜底后点「重试 3D」重新拉取实时 GLB
const retryLive3d = () => {
  if (!detail.value || !detailLiveEligible.value) return
  const id = detail.value.id
  closeLiveViewer()
  liveState.value = 'loading'
  startLive3d(id)
}

watch(() => (detail.value ? detail.value.id : ''), (id) => {
  // 切换藏品 / 关闭弹层：立即释放旧 canvas 与上下文，再为新藏品自动加载
  exchangeMode.value = ''
  closeLiveViewer()
  if (id) startLive3d(id)
})

// K06：兑换确认层（专属 / 通用），在确认层内才展示所需残片与差额
const exchangeCost = computed(() => detailCost.value * (exchangeMode.value === 'generic' ? 3 : 1))
const exchangeHave = computed(() => (exchangeMode.value === 'generic' ? fragments.value : detailExclusive.value))
const exchangeShort = computed(() => exchangeHave.value < exchangeCost.value)
const exchangeDesc = computed(() => {
  if (!detail.value || !exchangeMode.value) return ''
  const unit = exchangeMode.value === 'generic' ? '通用残片' : '专属残片'
  const gap = exchangeCost.value - exchangeHave.value
  return `需要${unit} ${exchangeCost.value} 片（现有 ${exchangeHave.value} 片，${gap > 0 ? '还差 ' + gap + ' 片' : '数量足够'}）。`
})
const exchangeConfirmLabel = computed(() => (exchangeShort.value ? `还差 ${exchangeCost.value - exchangeHave.value} 片` : '确认兑换'))
const openExchangeConfirm = (mode) => {
  if (!detail.value || isOwned(detail.value.id)) return
  exchangeMode.value = mode
}
const confirmExchange = () => {
  if (exchangeMode.value === 'generic') doGeneric()
  else doExclusive()
  if (!detail.value) exchangeMode.value = ''
}

// 图片/离线占位上的「重试」：清掉失败标记后重新拉静态图，并重启实时 3D（失败仍回退静态/占位）。
const onDetailImageRetry = (itemId) => {
  if (!detail.value || (itemId && detail.value.id !== itemId)) return
  const id = detail.value.id
  if (failed.value[id]) {
    const next = { ...failed.value }
    delete next[id]
    failed.value = next
  }
  closeLiveViewer()
  if (detailLiveEligible.value) startLive3d(id)
}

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
/* K01：头部压缩到约 132–150px，长规则移入「玩法说明」弹层 */
.collection-head {
  background: $c-surface;
  border-radius: $r-lg;
  padding: 14px 16px;
  margin-bottom: 12px;
  box-shadow: $shadow-token;
}
.collection-head-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.collection-title {
  display: block;
  font-size: 17px;
  line-height: 24px;
  font-weight: bold;
  color: $c-gray-900;
}
.collection-help-btn {
  min-height: 32px; padding: 0 12px; border-radius: $rr-pill;
  display: inline-flex; align-items: center; justify-content: center;
  background: $c-brand-soft; color: $c-brand-ink;
  font-size: 13px; line-height: 18px; font-weight: bold;
}
.collection-sub {
  display: block;
  margin-top: 4px;
  font-size: 13px;
  line-height: 18px;
  color: #596173;
}
.collection-bar {
  height: 6px;
  margin: 8px 0;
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
.collection-hint { display: none; }
.collection-week {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  line-height: 17px;
  color: #596173;
}
.collection-all {
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: $r-card;
  background: $c-brand-soft;
}
.collection-all-title {
  display: block;
  font-size: 15px;
  line-height: 21px;
  font-weight: bold;
  color: $c-brand-ink;
}
.collection-all-sub {
  display: block;
  margin-top: 2px;
  font-size: 13px;
  color: #596173;
}
.collection-section {
  background: $c-surface;
  border-radius: $r-lg;
  padding: 14px;
  margin-bottom: 12px;
  box-shadow: $shadow-token;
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
  margin-left: 8px;
  padding: 1px 8px;
  font-size: 11px;
  line-height: 1.6;
  color: #596173;
  border: 1px solid #D8DCE5;
  border-radius: $rr-pill;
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
  font-size: 17px;
  line-height: 24px;
  font-weight: bold;
  color: $c-gray-900;
}
.collection-section-count {
  margin-left: 8px;
  font-size: 13px;
  line-height: 18px;
  color: #596173;
}
.collection-section-state {
  font-size: 13px;
  line-height: 18px;
  color: $c-brand-ink;
}
.collection-reward-hint {
  display: block;
  margin-top: 4px;
  font-size: 13px;
  color: #596173;
  line-height: 1.5;
}
.collection-reward-done {
  margin-top: 6px;
  padding: 6px 10px;
  border-radius: $r-card;
  background: $c-brand-soft;
  font-size: 13px;
  color: $c-brand-ink;
}
/* 五列小厚卡网格：卡宽 124.4rpx，整格（卡 140 + 名称 30 + 品质 28 + 间距）约 206rpx，行距 12rpx。 */
.collection-grid {
  display: grid;
  grid-template-columns: repeat(5, 124.4rpx);
  justify-content: space-between;
  /* K03：行间距 10–12px（20rpx：375 屏 10px、430 屏 11.5px） */
  row-gap: 20rpx;
  margin-top: $spr-16;
}
.collection-cell {
  width: 124.4rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
}
/* K03：卡外名称 12px/16px 深灰 #3D3F45；375 屏整格高度保持 103px */
.collection-name {
  display: block;
  width: 100%;
  margin-top: 2px;
  font-size: 12px;
  line-height: 16px;
  color: #3D3F45;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.collection-cell.is-locked .collection-name {
  color: #7D807D;
}
/* K03：稀有度统一中性 #6F726C（或品质色），11px/14px */
.collection-rarity {
  display: block;
  width: 100%;
  margin-top: 1px;
  font-size: 11px;
  line-height: 14px;
  color: #6F726C;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
}
.collection-cell.is-locked .collection-rarity {
  color: #7D807D;
}
.collection-more {
  margin-top: 8px;
  padding: 10px;
  text-align: center;
  border-radius: $r-card;
  background: $c-gray-50;
  font-size: 13px;
  color: $c-brand-ink;
}
.collection-foot {
  padding: $spr-8 $spr-16 $spr-24;
  font-size: $fsr-24;
  color: $c-gray-500;
  line-height: 1.6;
}
/* K04：顶部预留 72px 给 44×44 关闭热区，卡片与按钮间距 ≥12px */
.collection-mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: calc(72px + env(safe-area-inset-top)) 0 calc(24px + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.55);
}
.collection-detail-close {
  position: absolute;
  top: calc(12px + env(safe-area-inset-top));
  right: 12px;
  width: 44px;
  height: 44px;
  z-index: 1002;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: $c-surface;
  color: #596173;
  font-size: 18px;
  line-height: 1;
  box-shadow: 0 4px 14px rgba(15, 20, 35, 0.18);
}
.collection-detail {
  --subject: #b4762a;
  --subject-soft: #f4e8d4;
  --subject-ink: #6b4a1e;
  --subject-win-1: #f4e8d4;
  --subject-win-2: #efe0c8;
  --subject-line: rgba(180, 118, 42, 0.3);
  --subject-inner: rgba(180, 118, 42, 0.2);
  --subject-grid: rgba(180, 118, 42, 0.2);
  --subject-sun: rgba(180, 118, 42, 0.22);
  --subject-haze: rgba(180, 118, 42, 0.03);
  --subject-halo: rgba(180, 118, 42, 0.13);
  --rarity: #9b998d;
  --rarity-ring: rgba(155, 153, 141, 0.25);
  --rarity-line: rgba(155, 153, 141, 0.28);
  --rarity-chip: #f4efe5;
  --rarity-ink: #6e6e63;
  --foil-lo: #c9c4b8;
  --foil-soft: rgba(201, 196, 184, 0.24);
  position: relative;
  width: 596rpx;
  max-width: calc(100vw - 48px);
  max-height: calc(100 * var(--vh1) - 112px);
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  box-sizing: border-box;
  padding: 12px 12px 24px;
  border-radius: $r-sheet;
  background: $c-surface;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.28);
}
/* 稀有度与学科变量：正式端预先编译为固定 rgba，不使用 CSS 颜色混合函数。 */
.rarity-common {
  --rarity: #9b998d; --rarity-ring: rgba(155, 153, 141, 0.25); --rarity-line: rgba(155, 153, 141, 0.28);
  --rarity-chip: #f4efe5; --rarity-ink: #6e6e63; --foil-lo: #c9c4b8; --foil-soft: rgba(201, 196, 184, 0.24);
}
.rarity-rare {
  --rarity: #4c6fa8; --rarity-ring: rgba(76, 111, 168, 0.25); --rarity-line: rgba(76, 111, 168, 0.28);
  --rarity-chip: #ebebe8; --rarity-ink: #344f7d; --foil-lo: #a9bdd6; --foil-soft: rgba(169, 189, 214, 0.3);
}
.rarity-epic {
  --rarity: #c18a32; --rarity-ring: rgba(193, 138, 50, 0.25); --rarity-line: rgba(193, 138, 50, 0.28);
  --rarity-chip: #f8eedb; --rarity-ink: #8a5c18; --foil-lo: #d8ad58; --foil-soft: rgba(216, 173, 88, 0.34);
}
.rarity-legendary {
  --rarity: #9870c4; --rarity-ring: rgba(152, 112, 196, 0.25); --rarity-line: rgba(152, 112, 196, 0.28);
  --rarity-chip: #f4ebeb; --rarity-ink: #68468e; --foil-lo: #c7a2e4; --foil-soft: rgba(199, 162, 228, 0.34);
}
.rarity-mythic {
  --rarity: #c4779d; --rarity-ring: rgba(196, 119, 157, 0.25); --rarity-line: rgba(196, 119, 157, 0.28);
  --rarity-chip: #f9ece7; --rarity-ink: #914d70; --foil-lo: #e4a8c5; --foil-soft: rgba(228, 168, 197, 0.34);
}
.subject-his {
  --subject: #b4762a; --subject-soft: #f4e8d4; --subject-ink: #6b4a1e;
  --subject-win-1: #f4e8d4; --subject-win-2: #efe0c8;
  --subject-line: rgba(180, 118, 42, 0.3); --subject-inner: rgba(180, 118, 42, 0.2);
  --subject-grid: rgba(180, 118, 42, 0.2); --subject-sun: rgba(180, 118, 42, 0.22);
  --subject-haze: rgba(180, 118, 42, 0.03); --subject-halo: rgba(180, 118, 42, 0.13);
}
.subject-geo {
  --subject: #0e8f9e; --subject-soft: #e1f1f2; --subject-ink: #255e66;
  --subject-win-1: #e5efec; --subject-win-2: #e0e8e1;
  --subject-line: rgba(14, 143, 158, 0.3); --subject-inner: rgba(14, 143, 158, 0.2);
  --subject-grid: rgba(14, 143, 158, 0.2); --subject-sun: rgba(14, 143, 158, 0.22);
  --subject-haze: rgba(14, 143, 158, 0.03); --subject-halo: rgba(14, 143, 158, 0.13);
}
.subject-mor {
  --subject: #c2413f; --subject-soft: #f7e7e4; --subject-ink: #77302f;
  --subject-win-1: #f7e7e1; --subject-win-2: #f2dfd5;
  --subject-line: rgba(194, 65, 63, 0.3); --subject-inner: rgba(194, 65, 63, 0.2);
  --subject-grid: rgba(194, 65, 63, 0.2); --subject-sun: rgba(194, 65, 63, 0.22);
  --subject-haze: rgba(194, 65, 63, 0.03); --subject-halo: rgba(194, 65, 63, 0.13);
}
.subject-bio {
  --subject: #2e9e6b; --subject-soft: #e5f2e9; --subject-ink: #2b5c46;
  --subject-win-1: #e8f0e5; --subject-win-2: #e3e8da;
  --subject-line: rgba(46, 158, 107, 0.3); --subject-inner: rgba(46, 158, 107, 0.2);
  --subject-grid: rgba(46, 158, 107, 0.2); --subject-sun: rgba(46, 158, 107, 0.22);
  --subject-haze: rgba(46, 158, 107, 0.03); --subject-halo: rgba(46, 158, 107, 0.13);
}
.subject-che {
  --subject: #7a5af8; --subject-soft: #eee9fa; --subject-ink: #413579;
  --subject-win-1: #f0e9f2; --subject-win-2: #eae1e7;
  --subject-line: rgba(122, 90, 248, 0.3); --subject-inner: rgba(122, 90, 248, 0.2);
  --subject-grid: rgba(122, 90, 248, 0.2); --subject-sun: rgba(122, 90, 248, 0.22);
  --subject-haze: rgba(122, 90, 248, 0.03); --subject-halo: rgba(122, 90, 248, 0.13);
}
/* K04：外层收紧到卡面 + 纸边尺寸（456×668rpx），去掉原 572×827rpx 的大块空白；正面展示不倾斜 */
.collection-detail-card {
  position: relative;
  width: 456rpx;
  height: 668rpx;
  flex: none;
}
.cd-scene {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  perspective: 2500rpx;
  perspective-origin: 50% 50%;
}
.cd-ground-shadow {
  position: absolute;
  z-index: 0;
  left: 5%;
  right: 5%;
  bottom: -2rpx;
  height: 30rpx;
  border-radius: 50%;
  background: rgba(40, 33, 23, 0.22);
  filter: blur(22rpx);
  pointer-events: none;
}
.cd-rotor {
  position: absolute;
  z-index: 1;
  left: 50%;
  top: 8rpx;
  width: 440rpx;
  height: 640rpx;
  margin-left: -220rpx;
  -webkit-transform-style: preserve-3d;
  transform-style: preserve-3d;
  transform: rotateX(0deg) rotateY(0deg) rotateZ(0deg);
  transform-origin: 50% 50%;
}
/* 8 层纸坯：每层 X +1.14rpx、Y +1.58rpx、Z −1.88rpx，总厚约 16rpx。 */
.cd-sheet {
  position: absolute;
  left: 0;
  top: 0;
  width: 440rpx;
  height: 640rpx;
  box-sizing: border-box;
  -webkit-backface-visibility: hidden;
  backface-visibility: hidden;
  z-index: 0;
  border: 2rpx solid rgba(86, 67, 40, 0.18);
  border-radius: 40rpx;
  background:
    linear-gradient(135deg, rgba(255, 255, 255, 0.32), transparent 30%),
    repeating-linear-gradient(0deg, rgba(83, 62, 34, 0.035) 0, rgba(83, 62, 34, 0.035) 2rpx, transparent 2rpx, transparent 6rpx),
    var(--sheet-color, #e4dac8);
  box-shadow: inset 0 0 0 1rpx rgba(255, 255, 255, 0.3);
  transform: translate3d(calc(var(--i) * 1.14rpx), calc(var(--i) * 1.58rpx), calc(var(--i) * -1.88rpx));
}
.cd-sheet:nth-child(2n) { --sheet-color: #d6cbb7; }
.cd-sheet:nth-child(3n) { --sheet-color: #e8dfcf; }
.cd-face {
  position: absolute;
  left: 0;
  top: 0;
  width: 440rpx;
  height: 640rpx;
  box-sizing: border-box;
  -webkit-backface-visibility: hidden;
  backface-visibility: hidden;
  z-index: 2;
  overflow: hidden;
  transform: translateZ(1.76rpx);
  border-radius: 40rpx;
  border: 2rpx solid rgba(91, 72, 45, 0.25);
  color: #2d3029;
  background:
    radial-gradient(120% 75% at 12% 0%, rgba(255, 255, 255, 0.9), transparent 55%),
    linear-gradient(145deg, #fffdf8 0%, #f8f1e5 68%, #f1e7d6 100%);
  box-shadow:
    inset 0 0 0 7rpx rgba(255, 253, 247, 0.5),
    inset 0 0 0 8rpx var(--rarity-ring),
    inset 0 2rpx 0 rgba(255, 255, 255, 0.95),
    0 24rpx 40rpx -22rpx rgba(50, 39, 23, 0.42),
    0 4rpx 8rpx rgba(50, 39, 23, 0.12);
}
.cd-grain {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 0;
  opacity: 0.4;
  pointer-events: none;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 140 140' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.72' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23p)' opacity='.13'/%3E%3C/svg%3E");
  mix-blend-mode: multiply;
}
.cd-foil {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0;
  background:
    linear-gradient(118deg, transparent 20%, rgba(255, 255, 255, 0.12) 35%, rgba(255, 244, 202, 0.5) 43%, rgba(183, 137, 55, 0.14) 49%, transparent 62%),
    radial-gradient(80% 36% at 85% 0%, var(--foil-soft), transparent 70%);
}
.rarity-rare .cd-foil { opacity: 0.5; }
.rarity-epic .cd-foil,
.rarity-legendary .cd-foil,
.rarity-mythic .cd-foil { opacity: 1; }
.cd-inner {
  position: absolute;
  left: 14rpx;
  top: 14rpx;
  right: 14rpx;
  bottom: 14rpx;
  z-index: 4;
  pointer-events: none;
  border: 2rpx solid var(--rarity-line);
  border-radius: 26rpx;
}
.cd-sheen {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 5;
  pointer-events: none;
  background: linear-gradient(118deg, rgba(255, 255, 255, 0.16) 0%, transparent 20%, transparent 76%, rgba(74, 54, 27, 0.035) 100%);
}
.cd-top {
  position: relative;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 28rpx 16rpx;
}
.cd-subject {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--subject-ink);
  font-size: 12px;
  line-height: 17px;
  font-weight: 700;
  letter-spacing: 1px;
}
.cd-subject::before {
  content: "";
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  background: var(--subject);
  box-shadow: 0 0 0 5rpx var(--subject-halo);
}
.cd-rarity {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: $rr-pill;
  background: var(--rarity-chip);
  border: 1px solid var(--rarity-line);
  color: var(--rarity-ink);
  font-size: 12px;
  line-height: 17px;
  font-weight: 700;
  letter-spacing: 0.5px;
}
/* 开窗 386×324rpx，圆角 21rpx；v1.1 已解锁材质：学科色渐变已预编译为固定值。 */
.cd-window {
  position: relative;
  z-index: 2;
  width: 386rpx;
  height: 324rpx;
  margin: 0 auto;
  box-sizing: border-box;
  overflow: hidden;
  border: 2rpx solid var(--subject-line);
  border-radius: 21rpx;
  background: radial-gradient(82% 76% at 48% 38%, #fffaf0 0%, var(--subject-win-1) 61%, var(--subject-win-2) 100%);
  box-shadow:
    inset 0 5rpx 11rpx rgba(60, 42, 20, 0.18),
    inset 0 0 0 4rpx rgba(255, 253, 247, 0.46),
    0 1rpx 0 rgba(255, 255, 255, 0.86);
}
.cd-win-frame {
  position: absolute;
  left: 11rpx;
  top: 11rpx;
  right: 11rpx;
  bottom: 11rpx;
  z-index: 1;
  pointer-events: none;
  border: 2rpx solid var(--subject-inner);
  border-radius: 17rpx;
}
.cd-win-grid {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  opacity: 0.10;
  pointer-events: none;
  background-image:
    linear-gradient(var(--subject-grid) 2rpx, transparent 2rpx),
    linear-gradient(90deg, var(--subject-grid) 2rpx, transparent 2rpx);
  background-size: 57rpx 57rpx;
  -webkit-mask-image: radial-gradient(circle at 50% 48%, #000, transparent 74%);
  mask-image: radial-gradient(circle at 50% 48%, #000, transparent 74%);
}
.cd-win-sun {
  position: absolute;
  left: 50%;
  top: 47%;
  width: 229rpx;
  height: 229rpx;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  opacity: 0.45;
  pointer-events: none;
  border: 1rpx solid var(--subject-sun);
  box-shadow: 0 0 0 18rpx var(--subject-haze);
}
.cd-win-emboss {
  position: absolute;
  right: 0;
  bottom: -4rpx;
  color: var(--subject);
  opacity: 0.025;
  font-family: "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", serif;
  font-size: 231rpx;
  line-height: 1;
  font-weight: 700;
  text-shadow: none;
  pointer-events: none;
  -webkit-user-select: none;
  user-select: none;
}
/* K05：3D 舞台 248×248rpx（430 屏约 142×142 CSS），缓冲按舞台 CSS × DPR(≤3) 动态设置 */
.collection-detail-img {
  width: 248rpx;
  height: 248rpx;
  flex: none;
}
.collection-detail-stage {
  position: absolute;
  left: 50%;
  top: 48%;
  z-index: 2;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  justify-content: center;
}
.collection-detail-stage > .collection-object-image {
  width: 100%;
  height: 100%;
}
.cd-copy {
  position: relative;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 18px 0;
}
/* K04：卡面名称 20px，不再只有 14px */
.cd-name {
  display: block;
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", serif;
  font-size: 20px;
  line-height: 28px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: #292c25;
  text-shadow: 0 1rpx 0 #fff;
}
.cd-title-mark {
  flex: none;
  color: var(--rarity);
  font-size: 14px;
  line-height: 28px;
}
.cd-foil-stamp {
  position: absolute;
  z-index: 3;
  left: 50%;
  bottom: 100rpx;
  width: 62%;
  height: 2rpx;
  transform: translateX(-50%);
  background: linear-gradient(90deg, transparent, var(--foil-lo), transparent);
  opacity: 0;
  pointer-events: none;
}
.rarity-epic .cd-foil-stamp,
.rarity-legendary .cd-foil-stamp,
.rarity-mythic .cd-foil-stamp { opacity: 0.85; }
.cd-bottom {
  position: absolute;
  z-index: 6;
  left: 34rpx;
  right: 34rpx;
  bottom: 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 14rpx;
  border-top: 1rpx solid rgba(112, 96, 68, 0.17);
}
.cd-bottom-rarity {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--rarity-ink);
  font-size: 12px;
  line-height: 17px;
  font-weight: 700;
  letter-spacing: 1px;
}
.cd-bottom-rarity::before {
  content: "";
  width: 24rpx;
  height: 2rpx;
  background: var(--rarity);
}
.cd-serial {
  color: #7d7568;
  font-family: "SFMono-Regular", "Menlo", "Consolas", monospace;
  font-size: 11px;
  line-height: 16px;
  letter-spacing: 0.5px;
}
/* 未获得：独立灰纸/灰开窗/低对比，不展示真实藏品图、名称、编号与简介。 */
.is-locked .cd-face {
  border-color: rgba(112, 112, 101, 0.22);
  background: linear-gradient(145deg, #efebe3, #e4dfd5 70%, #d8d2c6);
  box-shadow:
    inset 0 0 0 7rpx rgba(255, 253, 247, 0.4),
    inset 0 0 0 8rpx rgba(112, 112, 101, 0.24),
    0 24rpx 40rpx -22rpx rgba(50, 39, 23, 0.34),
    0 4rpx 8rpx rgba(50, 39, 23, 0.1);
}
.is-locked .cd-window {
  border-color: rgba(112, 112, 101, 0.2);
  background: radial-gradient(circle at 50% 42%, #e7e3db, #d5d0c6);
  box-shadow:
    inset 0 4rpx 7rpx rgba(68, 52, 29, 0.1),
    inset 0 0 0 7rpx rgba(255, 255, 255, 0.3),
    0 1rpx 0 rgba(255, 255, 255, 0.65);
}
.is-locked .cd-win-frame {
  left: 13rpx;
  top: 13rpx;
  right: 13rpx;
  bottom: 13rpx;
  border-color: rgba(112, 112, 101, 0.14);
}
.is-locked .cd-win-grid { opacity: 0.20; }
.is-locked .cd-win-sun { opacity: 0.55; }
.is-locked .cd-win-emboss {
  opacity: 0.12;
  color: #7f7d73;
  text-shadow: 0 1rpx 0 rgba(255, 255, 255, 0.55);
}
.is-locked .cd-name {
  color: #77766d;
  text-shadow: 0 1rpx 0 rgba(255, 255, 255, 0.7);
  letter-spacing: 4rpx;
}
.is-locked .cd-title-mark,
.is-locked .cd-bottom-rarity { color: #77766d; }
.is-locked .cd-serial { color: #8d8b82; }
.is-locked .collection-detail-img .collection-object-image {
  opacity: 0.52;
  filter: grayscale(0.85) drop-shadow(0 13rpx 8rpx rgba(55, 43, 26, 0.1));
}
.is-locked .collection-detail-img .collection-object-image.is-local-fallback {
  opacity: 1;
  filter: none;
}
.is-locked .cd-sheet { --sheet-color: #ddd8ce; }
.is-locked .cd-sheet:nth-child(2n) { --sheet-color: #d3cdc2; }
.is-locked .cd-sheet:nth-child(3n) { --sheet-color: #e2ddd3; }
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
  pointer-events: auto;
  touch-action: none;
  cursor: grab;
}
/* K05：3D 状态芯片与手势提示叠在开窗内，不占舞台尺寸 */
.collection-live-status {
  position: absolute;
  left: 8px;
  top: 8px;
  z-index: 6;
  pointer-events: none;
}
.collection-live-chip {
  display: inline-flex; align-items: center; justify-content: center;
  min-height: 22px; padding: 2px 8px; border-radius: $rr-pill;
  background: rgba(255, 255, 255, 0.9); color: #596173;
  font-size: 11px; line-height: 16px; font-weight: 600;
}
.collection-live-chip.is-ready { color: $c-brand-ink; background: rgba(238, 240, 255, 0.94); }
.collection-live-chip.is-retry {
  pointer-events: auto; background: #fff; color: $c-brand-ink;
  border: 1px solid #D8DCE5; min-height: 28px; padding: 2px 10px;
}
.collection-live-gesture {
  position: absolute;
  left: 50%;
  bottom: 6px;
  transform: translateX(-50%);
  z-index: 6;
  padding: 2px 8px;
  border-radius: $rr-pill;
  background: rgba(255, 255, 255, 0.84);
  color: #596173;
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  pointer-events: none;
}
/* 编译后 uni-app 会把 :deep(canvas) 改写成 uni-canvas，匹配不到 JS 动态创建的
   <canvas class="collection-object-canvas">；这里按类名约束，同时 viewer 内联兜底。 */
.collection-live-slot :deep(.collection-object-canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
  pointer-events: none;
}
/* K04：卡下间距收紧到 20px，简介正文 15px */
.collection-detail-intro {
  width: 100%;
  margin-top: 20px;
  font-size: 15px;
  color: $c-gray-900;
  line-height: 1.6;
}
.collection-detail-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  box-sizing: border-box;
  margin-top: 12px;
  padding: 0 20px;
  border-radius: $rr-pill;
  border: 1px solid transparent;
  background: $c-brand;
  color: $c-white;
  font-size: 15px;
  font-weight: bold;
  line-height: 1.2;
}
.collection-detail-btn.is-primary { background: $c-brand; color: $c-white; }
.collection-detail-frags {
  width: 100%;
  margin-top: 10px;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  line-height: 18px;
  color: #596173;
}
/* K06：1 个主兑换按钮 + 下方两个文字次操作；不再三枚等宽按钮并排 */
.collection-detail-actions {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  margin-top: 2px;
}
.collection-detail-actions .collection-detail-btn {
  width: 100%;
  margin-top: 12px;
  min-height: 48px;
  border-radius: 14px;
  font-size: 15px;
}
.collection-detail-links {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
  padding: 0 2px;
}
.collection-detail-link {
  min-height: 32px; display: inline-flex; align-items: center;
  font-size: 13px; line-height: 18px; color: $c-brand-ink; font-weight: 600;
}
.collection-detail-btn.is-disabled { opacity: 1; background: #F2F4F8; color: #596173; }
/* K06：兑换确认层 */
.exchange-mask {
  position: fixed; left: 0; top: 0; right: 0; bottom: 0; z-index: 1400;
  background: rgba(15, 20, 35, 0.5);
  display: flex; align-items: center; justify-content: center;
  padding: 20px; box-sizing: border-box;
}
.exchange-panel {
  width: 100%; max-width: 340px; box-sizing: border-box;
  background: $c-surface; border-radius: $r-sheet; padding: 18px;
  box-shadow: 0 24px 70px rgba(15, 20, 35, 0.28);
}
.exchange-title { display: block; font-size: 17px; line-height: 24px; font-weight: bold; color: $c-gray-900; }
.exchange-desc { display: block; margin-top: 8px; font-size: 15px; line-height: 1.6; color: #596173; }
.exchange-actions { display: flex; gap: 10px; margin-top: 16px; }
.exchange-actions .collection-detail-btn { flex: 1; margin-top: 0; padding: 0 10px; min-height: 48px; border-radius: 14px; }
.exchange-actions .exchange-cancel { background: #F2F4F8; color: #596173; }
.exchange-actions .exchange-confirm.is-short { background: #F2F4F8; color: #596173; }
.exchange-actions .exchange-confirm { background: $c-brand; color: #fff; }
/* K01：玩法说明弹层 */
.collection-rules-mask {
  position: fixed; left: 0; top: 0; right: 0; bottom: 0; z-index: 1300;
  background: rgba(15, 20, 35, 0.48);
  display: flex; align-items: center; justify-content: center;
  padding: 20px; box-sizing: border-box;
}
.collection-rules-panel {
  width: 100%; max-width: 380px; max-height: 80vh; overflow-y: auto;
  box-sizing: border-box; background: $c-surface; border-radius: $r-sheet;
  padding: 16px 18px calc(18px + env(safe-area-inset-bottom));
  box-shadow: 0 24px 70px rgba(15, 20, 35, 0.28);
}
.collection-rules-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.collection-rules-title { font-size: 17px; line-height: 24px; font-weight: bold; color: $c-gray-900; }
.collection-rules-close {
  width: 44px; height: 44px; margin-right: -10px;
  display: flex; align-items: center; justify-content: center;
  font-size: 18px; color: #596173;
}
.collection-rules-p { display: block; margin-top: 8px; font-size: 15px; line-height: 1.65; color: #596173; }
</style>
