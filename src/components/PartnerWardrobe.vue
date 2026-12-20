<template>
  <view ref="rootRef" class="pw" :class="{ 'is-shop': mode === 'shop', 'is-tryon': mode !== 'shop', 'is-detail': Boolean(currentCategory) }" :data-mode="mode">
    <!-- W01：展开态顶部工具/概要/筛选吸顶；试穿模式整页滚动，不再套一层固定高度内滚 -->
    <view class="pw-head" :class="{ 'is-sticky': Boolean(currentCategory) }">
      <!-- 入口顶栏：商店内返回商品总览；试穿页由伙伴页标题承载 -->
      <view v-if="mode === 'shop'" class="pw-shop-back" data-action="back" @tap="$emit('done')">
        <text class="pw-shop-back-arrow">‹</text>
        <text class="pw-shop-back-text">返回商品总览</text>
      </view>

      <view class="pw-tools">
        <view class="pw-tools-main">
          <text class="pw-tools-title">{{ mode === 'shop' ? '伙伴单品' : '衣橱分类' }}</text>
          <text class="pw-tools-sub">已拥有 {{ viewModel.totals.owned }}/{{ viewModel.totals.total }} · {{ mode === 'shop' ? '按分类购买与穿戴' : '一次只展开一类' }}</text>
        </view>
        <view class="pw-tools-actions">
          <view
            v-if="currentCategory"
            class="pw-tool-btn pw-search-toggle"
            :class="{ 'is-active': searchOpen }"
            data-action="search"
            @tap="toggleSearch"
          >
            <text>{{ searchOpen ? '收起搜索' : '搜索' }}</text>
          </view>
          <view
            class="pw-tool-btn pw-collapse-all"
            :class="{ 'is-disabled': !currentCategory }"
            data-action="collapse"
            @tap="collapseAll"
          >
            <text>全部收起</text>
          </view>
        </view>
      </view>

      <view v-if="conflictBanner" class="pw-banner" data-banner="conflict">{{ conflictBanner }}</view>

      <template v-if="currentCategory">
        <view class="pw-summary">
          <view class="pw-back-categories" data-action="back-categories" @tap="collapseAll">
            <text>‹ 全部分类</text>
          </view>
          <view class="pw-summary-title">
            <text class="pw-summary-name">{{ currentCategory.name }}</text>
            <text class="pw-summary-sub">{{ currentCategory.summary }}</text>
          </view>
        </view>

        <view class="pw-filter-row" :class="{ 'is-two': currentCategory.legacyOnly }">
          <view
            class="pw-filter-btn"
            :class="{ 'is-active': activeFilter === 'all' }"
            data-filter="all"
            @tap="setFilter('all')"
          >
            <text>全部 {{ currentCategory.total }}</text>
          </view>
          <view
            class="pw-filter-btn"
            :class="{ 'is-active': activeFilter === 'owned' }"
            data-filter="owned"
            @tap="setFilter('owned')"
          >
            <text>已得 {{ currentCategory.ownedCount }}</text>
          </view>
          <view
            v-if="!currentCategory.legacyOnly"
            class="pw-filter-btn"
            :class="{ 'is-active': activeFilter === 'missing' }"
            data-filter="missing"
            @tap="setFilter('missing')"
          >
            <text>未得 {{ currentCategory.missingCount }}</text>
          </view>
        </view>

        <!-- W04：审核中/待定/成就等状态改为独立小筛选 chip，没有该类时不显示 -->
        <view v-if="statusChips.length" class="pw-status-row" data-role="status-chips">
          <view
            v-for="chip in statusChips"
            :key="chip.key"
            class="pw-status-chip"
            :class="['tone-' + chip.tone, { 'is-active': activeFilter === chip.key }]"
            :data-filter="chip.key"
            :title="chip.title || ''"
            @tap="setFilter(chip.key)"
          >
            <view class="pw-status-dot"></view>
            <text>{{ chip.label }}</text>
          </view>
        </view>
      </template>
    </view>

    <!-- 展开态：搜索 + 三列纵向网格（试穿页走整页滚动，商店页保留面板内滚动） -->
    <template v-if="currentCategory">
      <view ref="scrollRef" class="pw-scroll pw-detail-scroll">
        <view v-if="searchOpen" class="pw-search-field">
          <input
            v-model="query"
            class="pw-search-input"
            type="text"
            placeholder="搜索名称或获取方式"
            confirm-type="search"
            data-role="wardrobe-search"
          />
          <view class="pw-search-cancel" data-action="search-cancel" @tap="toggleSearch">
            <text>取消</text>
          </view>
        </view>

        <view v-if="filteredItems.length" class="pw-grid">
          <view
            v-for="item in visibleItems"
            :key="item.id"
            class="pw-card"
            :class="{
              'is-worn': item.worn && !item.hiddenByTryOn && !item.trying,
              'is-trying': item.trying,
              'is-hidden': item.hiddenByTryOn && !item.trying
            }"
            :data-item-id="item.id"
            :data-state="item.accessState"
            :data-owned="item.owned ? 'true' : 'false'"
          >
            <view class="pw-card-main" @tap="openDetail(item)">
              <view class="pw-art">
                <image
                  v-if="item.thumbImage && failLevel(item) < 1"
                  class="pw-art-fill"
                  :src="item.thumbImage"
                  mode="aspectFit"
                  lazy-load
                  @error="markArtFailed(item, 1)"
                />
                <view v-else-if="item.bg" class="pw-art-bg" :style="{ backgroundImage: item.bg }"></view>
                <view v-else-if="item.color" class="pw-art-swatch" :style="{ backgroundColor: item.color }"></view>
                <view v-else-if="item.thumb && failLevel(item) < 2" class="pw-art-old">
                  <image
                    class="pw-art-old-img"
                    :src="item.thumb"
                    :style="oldThumbStyle(item, 62)"
                    mode="scaleToFill"
                    @error="markArtFailed(item, 2)"
                  />
                </view>
                <text v-else class="pw-art-fallback">{{ slotGlyph(item) }}</text>
                <text v-if="flagFor(item)" class="pw-flag" :class="'is-' + flagFor(item).kind">{{ flagFor(item).text }}</text>
                <text v-if="item.minSize >= 72" class="pw-full-only">仅全身</text>
              </view>
              <view class="pw-card-info">
                <text class="pw-card-name">{{ item.name }}</text>
                <text v-if="subFor(item)" class="pw-card-sub" :class="'tone-' + subTone(item)" :title="subFor(item)">{{ subFor(item) }}</text>
              </view>
            </view>
            <view class="pw-card-bottom">
              <view
                class="pw-price"
                :class="{ 'is-poor': item.accessState === 'coins' && !item.owned && coins < item.price }"
              >
                <template v-if="item.accessState === 'coins' && !item.owned">
                  <text class="pw-price-num">{{ item.price }}</text>
                  <view class="app-icon icon-coin pw-coin-icon"></view>
                </template>
              </view>
              <view
                class="pw-action"
                :class="'is-' + actionFor(item).cls"
                :data-action="item.id"
                @tap.stop="onCardAction(item)"
              >
                <text>{{ actionFor(item).label }}</text>
              </view>
            </view>
          </view>
        </view>

        <view v-else class="pw-empty">
          <text class="pw-empty-title">{{ query ? '没找到这个名字' : '这一栏暂时没有单品' }}</text>
          <text class="pw-empty-desc">{{ query ? '换个关键词，或清空筛选查看全部' : '切换筛选条件试试' }}</text>
          <view class="pw-empty-btn" data-action="clear-filter" @tap="clearFilters">
            <text>清空筛选</text>
          </view>
        </view>

        <view class="pw-grid-note">
          <text>共 {{ filteredItems.length }} 件 · 已显示 {{ visibleItems.length }} 件{{ hasMore ? ' · 继续下滑加载更多' : '' }}</text>
        </view>
        <view v-if="hasMore" class="pw-more" data-action="load-more" @tap="loadMore">
          <text>加载更多（剩余 {{ filteredItems.length - visibleItems.length }} 件）</text>
        </view>
      </view>
    </template>

    <!-- 收起态：分类总览；点行展开，一次只开一类 -->
    <view v-else ref="scrollRef" class="pw-scroll pw-overview">
      <view class="pw-overview-meta" data-meta="overview">
        <text>上架 {{ viewModel.totals.total }} 件 · {{ viewModel.totals.coinCount }} 件金币 · {{ viewModel.totals.achievementReviewCount }} 件成就/审核 · {{ viewModel.totals.pendingCount }} 件待定 · {{ viewModel.totals.suitCount }} 件套装</text>
      </view>
      <view v-if="lastEntry" class="pw-last-entry" data-action="last-category" @tap="openCategoryByKey(lastEntry.key)">
        <text class="pw-last-entry-text">回到上次：{{ lastEntry.name }}</text>
        <text class="pw-last-entry-arrow">›</text>
      </view>

      <view v-for="group in groupRows" :key="group.key" class="pw-group">
        <view class="pw-group-heading">
          <text class="pw-group-name">{{ group.name }}</text>
          <text class="pw-group-count">{{ group.owned }}/{{ group.total }}</text>
        </view>
        <view
          v-for="category in group.categories"
          :key="category.key"
          class="pw-cat"
          :class="{ 'is-open': openCategory === category.key }"
          :data-category="category.key"
          :aria-expanded="openCategory === category.key ? 'true' : 'false'"
          @tap="toggleCategory(category.key)"
        >
          <view class="pw-cat-thumb">
            <template v-if="categoryThumb(category)">
              <image
                v-if="categoryThumb(category).thumbImage && failLevel(categoryThumb(category)) < 1"
                class="pw-art-fill"
                :src="categoryThumb(category).thumbImage"
                mode="aspectFit"
                lazy-load
                @error="markArtFailed(categoryThumb(category), 1)"
              />
              <view v-else-if="categoryThumb(category).bg" class="pw-art-bg" :style="{ backgroundImage: categoryThumb(category).bg }"></view>
              <view v-else-if="categoryThumb(category).color" class="pw-art-swatch" :style="{ backgroundColor: categoryThumb(category).color }"></view>
              <view v-else-if="categoryThumb(category).thumb && failLevel(categoryThumb(category)) < 2" class="pw-art-old">
                <image
                  class="pw-art-old-img"
                  :src="categoryThumb(category).thumb"
                  :style="oldThumbStyle(categoryThumb(category), 44)"
                  mode="scaleToFill"
                  @error="markArtFailed(categoryThumb(category), 2)"
                />
              </view>
              <text v-else class="pw-cat-glyph">{{ slotGlyph(categoryThumb(category)) }}</text>
            </template>
            <text v-else class="pw-cat-glyph">{{ category.name.slice(0, 1) }}</text>
          </view>
          <view class="pw-cat-main">
            <view class="pw-cat-title-line">
              <text class="pw-cat-name">{{ category.name }}</text>
              <text class="pw-cat-count">{{ category.ownedCount }}/{{ category.total }}</text>
              <text class="pw-cat-chevron" :class="{ 'is-open': openCategory === category.key }">⌄</text>
            </view>
            <text class="pw-cat-current">{{ currentText(category) }}</text>
          </view>
          <!-- W06：右侧只保留最高优先级的一项状态；装备副状态已移到分类名下方 -->
          <view class="pw-cat-side" data-role="cat-status">
            <view class="pw-cat-status" :class="'tone-' + topStatus(category).tone">
              <view class="pw-cat-status-dot"></view>
              <text class="pw-cat-status-text">{{ topStatus(category).text }}</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 底部动作栏：试穿模式做试穿汇总/入口，商店模式显示余额与完成 -->
    <view v-if="mode === 'shop'" class="pw-dock" data-dock="shop">
      <view class="pw-dock-info">
        <text class="pw-dock-title">余额 {{ coins }} 金币</text>
        <text class="pw-dock-sub">购买后自动入库并穿上；已拥有不重复扣费</text>
      </view>
      <view class="pw-dock-btn is-primary" data-action="done" @tap="$emit('done')">
        <text>完成</text>
      </view>
    </view>
    <view v-else class="pw-dock" data-dock="tryon">
      <view class="pw-dock-info">
        <template v-if="tryOnSummary.count">
          <!-- W03：主行「已选 N 件」+ 右侧「合计 X」，副行最多一句 -->
          <view class="pw-dock-line">
            <text class="pw-dock-title">已选 {{ tryOnSummary.count }} 件</text>
            <text class="pw-dock-total">合计 {{ tryOnSummary.total }}</text>
          </view>
          <text class="pw-dock-sub">{{ dockSubText }}</text>
        </template>
        <template v-else>
          <text class="pw-dock-title">已拥有 {{ viewModel.totals.owned }}/{{ viewModel.totals.total }} 件</text>
          <text class="pw-dock-sub">点未拥有的单品可先试穿；金币不足也能预览</text>
        </template>
      </view>
      <template v-if="tryOnSummary.count">
        <view class="pw-dock-btn is-text" data-action="clear-tryon" @tap="$emit('clear-tryon')">
          <text>清空</text>
        </view>
        <view
          class="pw-dock-btn is-primary"
          :class="{ 'is-disabled': !tryOnSummary.buyableCount }"
          :aria-disabled="tryOnSummary.buyableCount ? 'false' : 'true'"
          :data-disabled="tryOnSummary.buyableCount ? 'false' : 'true'"
          data-action="buy-all"
          @tap="requestBuyAll"
        >
          <text>{{ tryOnSummary.buyableCount ? '购买并穿戴·' + tryOnSummary.total : '仅预览' }}</text>
        </view>
      </template>
      <view v-else-if="!searchOpen" class="pw-dock-btn is-primary" data-action="collapse-dock" @tap="collapseAll">
        <text>全部分类</text>
      </view>
      <view v-else class="pw-dock-btn is-ghost" data-action="search-cancel-dock" @tap="toggleSearch">
        <text>收起搜索</text>
      </view>
    </view>

    <!-- 单品详情半屏 -->
    <view v-if="detailView" class="pw-modal-mask" @tap="closeDetail">
      <view class="pw-modal-sheet pw-detail-sheet" data-modal="detail" @tap.stop>
        <view class="pw-sheet-handle"></view>
        <view class="pw-detail-close" data-action="close-detail" @tap="closeDetail">
          <text>✕</text>
        </view>
        <view class="pw-detail-head">
          <view class="pw-detail-art">
            <image
              v-if="detailView.item.thumbImage && failLevel(detailView.item) < 1"
              class="pw-art-fill"
              :src="detailView.item.thumbImage"
              mode="aspectFit"
              @error="markArtFailed(detailView.item, 1)"
            />
            <view v-else-if="detailView.item.bg" class="pw-art-bg" :style="{ backgroundImage: detailView.item.bg }"></view>
            <view v-else-if="detailView.item.color" class="pw-art-swatch" :style="{ backgroundColor: detailView.item.color }"></view>
            <view v-else-if="detailView.item.thumb && failLevel(detailView.item) < 2" class="pw-art-old">
              <image
                class="pw-art-old-img"
                :src="detailView.item.thumb"
                :style="oldThumbStyle(detailView.item, 96)"
                mode="scaleToFill"
                @error="markArtFailed(detailView.item, 2)"
              />
            </view>
            <text v-else class="pw-art-fallback">{{ slotGlyph(detailView.item) }}</text>
          </view>
          <view class="pw-detail-title">
            <text class="pw-detail-slot">{{ detailSlotName(detailView.item) }}</text>
            <text class="pw-detail-name">{{ detailView.item.name }}</text>
            <text v-if="detailView.item.accessState === 'coins' && !detailView.item.owned" class="pw-detail-price" :class="{ 'is-poor': coins < detailView.item.price }">
              {{ detailView.item.price }} 金币{{ coins < detailView.item.price ? ' · 还差 ' + (detailView.item.price - coins) : '' }}
            </text>
            <text v-else class="pw-detail-owner">{{ detailOwnerText(detailView.item) }}</text>
          </view>
        </view>
        <view class="pw-detail-status" :class="detailView.kind ? 'is-' + detailView.kind : ''">
          <text>{{ detailView.text }}</text>
        </view>
        <view v-if="detailView.item.minSize >= 72" class="pw-detail-status" data-note="full-only">
          <text>该件在答题页小尺寸形象中不显示；全身预览与试穿结算会单独提示。</text>
        </view>
        <view class="pw-detail-actions">
          <view
            v-if="detailView.item.worn && !detailView.item.trying"
            class="pw-dock-btn is-ghost pw-detail-remove"
            data-modal-action="remove"
            @tap="requestRemove(detailView.item)"
          >
            <text>取下当前件</text>
          </view>
          <view
            v-if="canDetailPrimary"
            class="pw-dock-btn"
            :class="detailPrimaryClass"
            data-modal-action="primary"
            :data-disabled="detailPrimaryDisabled ? 'true' : 'false'"
            @tap="onDetailPrimary"
          >
            <text>{{ detailPrimaryLabel }}</text>
          </view>
          <view class="pw-dock-btn is-ghost" data-action="close-detail" @tap="closeDetail">
            <text>关闭</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 互斥确认：正式穿戴/购买会摘下已有件时，说明并确认 -->
    <view v-if="confirmView" class="pw-modal-mask" @tap="closeConfirm">
      <view class="pw-modal-sheet pw-confirm-sheet" data-modal="confirm" @tap.stop>
        <view class="pw-sheet-handle"></view>
        <text class="pw-confirm-kicker">{{ confirmView.kicker }}</text>
        <text class="pw-confirm-title">{{ confirmView.title }}</text>
        <view class="pw-detail-status is-warning">
          <text>{{ confirmView.text }}</text>
        </view>
        <view class="pw-detail-actions">
          <view class="pw-dock-btn is-ghost" data-action="confirm-cancel" @tap="closeConfirm">
            <text>再想想</text>
          </view>
          <view class="pw-dock-btn is-primary" data-action="confirm-ok" @tap="confirmPending">
            <text>{{ confirmView.okText }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { itemById, thumbStyle } from '../utils/partnerItems'
import {
  buildWardrobeViewModel,
  categoryCurrentText,
  categoryTopStatus,
  conflictNames,
  previewConflicts,
  readWardrobePref,
  summarizeTryOn,
  writeWardrobePref
} from '../utils/wardrobeCategories'

const props = defineProps({
  mode: { type: String, default: 'tryon' },
  owned: { type: Array, default: () => [] },
  achievements: { type: Array, default: () => [] },
  layers: { type: Object, default: () => ({}) },
  tryOnMap: { type: Object, default: () => ({}) },
  coins: { type: Number, default: 0 }
})

const emit = defineEmits(['tryon', 'wear', 'buy', 'remove', 'clear-tryon', 'buy-all', 'done'])

const INITIAL_BATCH = 12
const BATCH_STEP = 12

const pref = readWardrobePref()
const openCategory = ref(null)
const lastCategory = ref(pref.lastCategory || '')
const filter = ref(pref.filter || 'all')
const query = ref('')
const searchOpen = ref(false)
const visibleLimit = ref(INITIAL_BATCH)
const scrollTop = ref(0)
const scrollRef = ref(null)
const rootRef = ref(null)
let scrollEl = null
const failedMap = ref({})
const detailId = ref('')
const confirmState = ref(null)

const viewModel = computed(() => buildWardrobeViewModel({
  owned: props.owned,
  achievements: props.achievements,
  layers: props.layers,
  tryOnMap: props.tryOnMap,
  mode: props.mode
}))

const toast = (title) => {
  if (!title) return
  if (typeof uni !== 'undefined' && uni.showToast) {
    uni.showToast({ title, icon: 'none' })
  }
}

const persistPref = () => {
  writeWardrobePref({
    openCategory: openCategory.value,
    lastCategory: lastCategory.value,
    filter: filter.value
  })
}

// W04：筛选除全部/已得/未得外，支持状态 chip；某个状态不存在时回退到 all
const STATUS_COUNT_KEY = {
  review: 'reviewCount',
  'review-pending': 'reviewPendingCount',
  pending: 'pendingCount',
  coins: 'coinCount',
  achievement: 'achievementCount',
  suit: 'suitCount'
}
const normalizeFilter = (value, category = null) => {
  if (category && category.legacyOnly) return value === 'owned' ? 'owned' : 'all'
  if (value === 'owned' || value === 'missing') return value
  if (STATUS_COUNT_KEY[value]) {
    if (!category || !(category[STATUS_COUNT_KEY[value]] > 0)) return 'all'
    return value
  }
  return 'all'
}

// 组件挂载时按共享偏好恢复：首次默认收起；上次“全部收起”也保持收起，不自动展开。
const validCategory = (key) => Boolean(key) && viewModel.value.categories.some((category) => category.key === key)
if (pref.initialized) {
  if (pref.openCategory && validCategory(pref.openCategory)) {
    openCategory.value = pref.openCategory
    const found = viewModel.value.categories.find((category) => category.key === openCategory.value)
    filter.value = normalizeFilter(pref.filter, found)
  }
  if (pref.lastCategory && validCategory(pref.lastCategory)) {
    lastCategory.value = pref.lastCategory
  } else {
    lastCategory.value = ''
  }
}

// 数据/账号变化导致当前分类不存在时安全回到总览
watch(() => viewModel.value.categories.map((category) => category.key).join('|'), () => {
  if (openCategory.value && !validCategory(openCategory.value)) {
    openCategory.value = null
    searchOpen.value = false
    query.value = ''
    persistPref()
  }
  if (lastCategory.value && !validCategory(lastCategory.value)) {
    lastCategory.value = ''
  }
})

const currentCategory = computed(() => (
  openCategory.value
    ? viewModel.value.categories.find((category) => category.key === openCategory.value) || null
    : null
))

const activeFilter = computed(() => {
  if (!currentCategory.value) return 'all'
  return normalizeFilter(filter.value, currentCategory.value)
})

const statusChips = computed(() => {
  const category = currentCategory.value
  if (!category || category.legacyOnly) return []
  const chips = []
  if (category.reviewCount > 0) chips.push({ key: 'review', label: `审核${category.reviewCount}`, tone: 'warning' })
  if (category.reviewPendingCount > 0) chips.push({ key: 'review-pending', label: `待发${category.reviewPendingCount}`, tone: 'warning' })
  if (category.pendingCount > 0) chips.push({ key: 'pending', label: `待定${category.pendingCount}`, tone: 'warning' })
  if (category.coinCount > 0) {
    const range = category.coinMin === category.coinMax
      ? `${category.coinMin} 金币`
      : `${category.coinMin}–${category.coinMax} 金币`
    chips.push({
      key: 'coins',
      label: `可购${category.coinCount}`,
      tone: 'gold',
      title: `可购 ${category.coinCount} 件 · ${range}`
    })
  }
  if (category.achievementCount > 0) chips.push({ key: 'achievement', label: `成就${category.achievementCount}`, tone: 'neutral' })
  if (category.suitCount > 0) chips.push({ key: 'suit', label: `套装${category.suitCount}`, tone: 'brand' })
  return chips
})

const filteredItems = computed(() => {
  const category = currentCategory.value
  if (!category) return []
  let items = category.items
  if (activeFilter.value === 'owned') items = items.filter((item) => item.owned)
  else if (activeFilter.value === 'missing') items = items.filter((item) => !item.owned)
  else if (activeFilter.value === 'review') items = items.filter((item) => item.accessState === 'review')
  else if (activeFilter.value === 'review-pending') items = items.filter((item) => item.accessState === 'review-pending')
  else if (activeFilter.value === 'pending') items = items.filter((item) => item.accessState === 'pending')
  else if (activeFilter.value === 'coins') items = items.filter((item) => item.accessState === 'coins')
  else if (activeFilter.value === 'achievement') items = items.filter((item) => item.accessState === 'achievement')
  else if (activeFilter.value === 'suit') items = items.filter((item) => item.accessState === 'suit')
  const q = String(query.value || '').trim().toLowerCase()
  if (q) {
    items = items.filter((item) => {
      const haystack = `${item.name || ''} ${item.condition || ''} ${item.slot || ''}`.toLowerCase()
      return haystack.includes(q)
    })
  }
  return items
})

const visibleItems = computed(() => filteredItems.value.slice(0, visibleLimit.value))
const hasMore = computed(() => filteredItems.value.length > visibleItems.value.length)

const groupRows = computed(() => viewModel.value.groups.map((group) => {
  const owned = group.categories.reduce((sum, category) => sum + category.ownedCount, 0)
  const total = group.categories.reduce((sum, category) => sum + category.total, 0)
  return { ...group, owned, total }
}))

const lastEntry = computed(() => {
  if (openCategory.value) return null
  if (!lastCategory.value) return null
  return viewModel.value.categories.find((category) => category.key === lastCategory.value) || null
})

const tryOnEntries = computed(() => Object.values(props.tryOnMap || {}))
const tryOnSummary = computed(() => summarizeTryOn(tryOnEntries.value, viewModel.value))
const dockSubText = computed(() => {
  const summary = tryOnSummary.value
  const smallNames = tryOnEntries.value
    .map((entry) => entry && entry.item)
    .filter((item) => item && item.minSize >= 72)
    .map((item) => item.name)
  if (summary.lockedCount > 0) {
    return `另有 ${summary.lockedCount} 件仅预览，不计入金额`
  }
  if (smallNames.length) return `${smallNames.join('、')} 答题页不显示`
  return '预览不保存，购买后自动穿上'
})

const conflictBanner = computed(() => {
  if (props.mode !== 'tryon') return ''
  const entries = tryOnEntries.value
  const diver = entries.find((entry) => entry && entry.item && entry.item.id === 'helm-diver')
  if (diver) return '试穿潜水盔会暂时隐藏眼镜、面饰、耳饰、发夹；购买后才会真正取下。'
  const hiddenNames = viewModel.value.categories
    .reduce((list, category) => list.concat(category.items), [])
    .filter((item) => item.hiddenByTryOn)
    .map((item) => item.name)
  if (hiddenNames.length) return `试穿中暂时隐藏：${hiddenNames.join('、')}；未改存档。`
  return ''
})

const domOf = (target) => (target && (target.$el || target)) || null
const resolveScrollEl = () => {
  if (scrollEl && scrollEl.isConnected) return scrollEl
  const direct = domOf(scrollRef.value)
  if (direct && typeof direct.querySelector === 'function') return direct
  const root = domOf(rootRef.value)
  return root ? root.querySelector('.pw-scroll') : direct
}
const applyScrollTop = (value) => {
  const el = resolveScrollEl()
  if (!el) return
  if (typeof el.scrollTo === 'function') {
    try { el.scrollTo({ top: value, left: 0, behavior: 'auto' }) } catch (error) { el.scrollTop = value }
  } else {
    el.scrollTop = value
  }
}
const resetScroll = () => {
  scrollTop.value = 0
  nextTick(() => applyScrollTop(0))
}

const openCategoryByKey = (key) => {
  if (!key || !validCategory(key)) return
  openCategory.value = key
  lastCategory.value = key
  filter.value = 'all'
  query.value = ''
  searchOpen.value = false
  visibleLimit.value = INITIAL_BATCH
  resetScroll()
  persistPref()
}

const toggleCategory = (key) => {
  if (openCategory.value === key) {
    collapseAll()
    return
  }
  openCategoryByKey(key)
}

const collapseAll = () => {
  openCategory.value = null
  filter.value = 'all'
  query.value = ''
  searchOpen.value = false
  visibleLimit.value = INITIAL_BATCH
  resetScroll()
  persistPref()
}

const setFilter = (value) => {
  const next = normalizeFilter(value, currentCategory.value)
  if (filter.value === next) return
  filter.value = next
  visibleLimit.value = INITIAL_BATCH
  resetScroll()
  persistPref()
}

const toggleSearch = () => {
  if (!currentCategory.value) return
  searchOpen.value = !searchOpen.value
  query.value = ''
  visibleLimit.value = INITIAL_BATCH
  resetScroll()
}

const clearFilters = () => {
  filter.value = 'all'
  query.value = ''
  visibleLimit.value = INITIAL_BATCH
  resetScroll()
  persistPref()
}

const loadMore = () => {
  if (!hasMore.value) return
  visibleLimit.value = visibleLimit.value + BATCH_STEP
}

const onScroll = (event) => {
  const el = event && event.target
  const top = event && event.detail && typeof event.detail.scrollTop === 'number'
    ? event.detail.scrollTop
    : (el && el.scrollTop) || 0
  scrollTop.value = top
  if (!el) return
  const height = el.clientHeight || 0
  const full = el.scrollHeight || 0
  if (height > 0 && top + height >= full - 80) loadMore()
}

// uni-app H5 的 <view> 不保证把 @scroll 绑到原生滚动事件上：
// 直接给当前 .pw-scroll DOM 挂原生 listener（组件切换折叠/展开时重挂），
// 既支持真实手势滚动，也支持验收脚本派发 scroll。
const detachScroll = () => {
  if (scrollEl) {
    scrollEl.removeEventListener('scroll', onScroll)
    scrollEl = null
  }
}
const attachScroll = () => {
  detachScroll()
  const el = resolveScrollEl()
  if (!el) return
  scrollEl = el
  el.addEventListener('scroll', onScroll, { passive: true })
}
// W01：试穿模式改为整页滚动后，用 window 滚动位置触发分批加载（商店面板内滚仍由 attachScroll 处理）
const onWindowScroll = () => {
  if (props.mode === 'shop' || !currentCategory.value || !hasMore.value) return
  if (typeof document === 'undefined') return
  const doc = document.documentElement
  const remaining = doc.scrollHeight - ((window.scrollY || doc.scrollTop || 0) + window.innerHeight)
  if (remaining < 360) loadMore()
}
onMounted(() => {
  nextTick(() => {
    attachScroll()
    applyScrollTop(0)
  })
  if (typeof window !== 'undefined') window.addEventListener('scroll', onWindowScroll, { passive: true })
})
onBeforeUnmount(() => {
  detachScroll()
  if (typeof window !== 'undefined') window.removeEventListener('scroll', onWindowScroll)
})
watch([currentCategory, () => openCategory.value], () => {
  nextTick(() => attachScroll())
})

watch(query, () => {
  visibleLimit.value = INITIAL_BATCH
  resetScroll()
})

const failLevel = (item) => (item && failedMap.value[item.id]) || 0
const markArtFailed = (item, level) => {
  if (!item || !item.id) return
  const current = failedMap.value[item.id] || 0
  if (current >= level) return
  failedMap.value = { ...failedMap.value, [item.id]: level }
}
const oldThumbStyle = (item, size) => thumbStyle(item, size)
const slotGlyph = (item) => (item && item.name ? String(item.name).slice(0, 1) : '饰')

const categoryThumb = (category) => {
  if (!category) return null
  return category.tryingItem || category.wornItem || category.items.find((item) => item.owned) || category.items[0] || null
}

const currentText = (category) => {
  if (props.mode === 'shop') return categoryCurrentText(category, 'shop')
  return categoryCurrentText(category, 'tryon')
}

const topStatus = (category) => categoryTopStatus(category) || { text: '', tone: 'default' }

const flagFor = (item) => {
  if (!item) return null
  if (item.trying) return { text: '试穿中', kind: 'trying' }
  if (item.worn) return item.hiddenByTryOn ? { text: '试穿隐藏', kind: 'review' } : { text: '穿戴中', kind: 'worn' }
  if (item.owned) return { text: '已拥有', kind: 'owned' }
  if (item.accessState === 'review') return { text: '审核中', kind: 'review' }
  if (item.accessState === 'review-pending') return { text: '待发放', kind: 'review' }
  if (item.accessState === 'pending') return { text: '待定', kind: 'pending' }
  if (item.accessState === 'suit') return { text: '套装', kind: 'suit' }
  if (item.accessState === 'achievement') return { text: '成就', kind: 'achievement' }
  if (item.accessState === 'legacy') return { text: '旧款', kind: 'achievement' }
  if (item.accessState === 'unavailable') return { text: '暂未开放', kind: 'review' }
  return null
}

// W02：状态行只保留一句短说明（单行省略 + title 完整）；金币价不在此重复，改为下方价格行「数字 + 金币图标」
const subFor = (item) => {
  if (!item) return ''
  // W05：试穿中不再叠“预览不保存”，只保留右上角“试穿中”胶囊与下方“取消”文字按钮
  if (item.trying) return ''
  if (item.worn && item.hiddenByTryOn) return '试穿时隐藏 · 未改存档'
  if (item.owned) return item.worn ? '使用中' : '已拥有'
  if (item.accessState === 'review') return '审核中 · 暂不可获得'
  if (item.accessState === 'review-pending') return '已通过审核 · 待发放'
  if (item.accessState === 'pending') return '成就待定 · 暂不可获得'
  if (item.accessState === 'suit') return '集齐本科 6 件解锁'
  if (item.accessState === 'achievement') return '成就奖励 · 不可购买'
  if (item.accessState === 'legacy') return '仅已拥有 · 不再出售'
  if (item.accessState === 'unavailable') return '暂未开放'
  if (item.accessState === 'coins') {
    if (props.coins < item.price) return `还差 ${item.price - props.coins} 金币`
    return props.mode === 'shop' ? '可金币购买' : ''
  }
  return ''
}

const subTone = (item) => {
  if (!item) return ''
  if (item.trying) return 'brand'
  if (item.worn && item.hiddenByTryOn) return 'warning'
  if (item.accessState === 'review' || item.accessState === 'pending' || item.accessState === 'review-pending') return 'warning'
  return ''
}

const actionFor = (item) => {
  if (!item) return { label: '', cls: 'locked' }
  const owned = item.owned
  const worn = item.worn
  const trying = item.trying
  if (props.mode === 'shop') {
    if (worn) return { label: '使用中', cls: 'worn', detailOnly: true }
    if (owned) return { label: '穿戴', cls: 'owned' }
    if (item.accessState === 'review') return { label: '审核中', cls: 'locked', detailOnly: true }
    if (item.accessState === 'review-pending') return { label: '待发放', cls: 'locked', detailOnly: true }
    if (item.accessState === 'pending') return { label: '成就待定', cls: 'locked', detailOnly: true }
    if (item.accessState === 'suit') return { label: '集满解锁', cls: 'locked', detailOnly: true }
    if (item.accessState === 'achievement') return { label: '成就解锁', cls: 'locked', detailOnly: true }
    if (item.accessState === 'unavailable') return { label: '暂未开放', cls: 'locked', detailOnly: true }
    if (item.accessState === 'legacy') return { label: '已拥有', cls: 'owned' }
    if (props.coins < item.price) return { label: '金币不足', cls: 'poor' }
    return { label: '购买', cls: 'gold' }
  }
  if (trying) return { label: '取消', cls: 'try-text' }
  if (worn) return { label: '使用中', cls: 'worn', detailOnly: true }
  if (owned) return { label: '穿戴', cls: 'owned' }
  if (item.accessState === 'review') return { label: '审核预览', cls: 'locked' }
  if (item.accessState === 'review-pending') return { label: '待发放预览', cls: 'locked' }
  if (item.accessState === 'pending') return { label: '待定预览', cls: 'locked' }
  if (item.accessState === 'suit') return { label: '套装预览', cls: 'locked' }
  if (item.accessState === 'achievement') return { label: '成就预览', cls: 'locked' }
  return { label: '试穿', cls: 'try' }
}

const requestWear = (item, options = {}) => {
  if (!item) return
  const removed = previewConflicts(props.layers, item.slot, item.id)
  if (removed.length) {
    if (!options.keepDetail) closeDetail()
    confirmState.value = {
      kind: 'wear',
      item,
      removed: conflictNames(removed)
    }
    return
  }
  if (!options.keepDetail) closeDetail()
  emit('wear', item.slot, item)
}

const requestBuy = (item, options = {}) => {
  if (!item) return
  if (item.accessState !== 'coins') {
    toast(item.accessState === 'review'
      ? '内容审核中，暂不可购买'
      : item.accessState === 'pending'
        ? '成就待定，暂不可获得'
        : item.accessState === 'review-pending'
          ? '已通过审核，等待发放，暂不可购买'
          : item.condition || '该件不出售')
    return
  }
  if (item.owned) {
    if (item.worn) {
      if (!options.keepDetail) openDetail(item)
      return
    }
    requestWear(item, options)
    return
  }
  if (props.coins < item.price) {
    toast(`金币不足 · 还差 ${item.price - props.coins}`)
    return
  }
  const removed = previewConflicts(props.layers, item.slot, item.id)
  if (removed.length) {
    if (!options.keepDetail) closeDetail()
    confirmState.value = {
      kind: 'buy',
      item,
      removed: conflictNames(removed)
    }
    return
  }
  if (!options.keepDetail) closeDetail()
  emit('buy', item.slot, item)
}

const onCardAction = (item) => {
  if (!item) return
  const action = actionFor(item)
  if (action.detailOnly) {
    openDetail(item)
    return
  }
  if (props.mode === 'shop') {
    if (item.owned) {
      if (item.worn) openDetail(item)
      else requestWear(item)
      return
    }
    if (item.accessState === 'coins') {
      requestBuy(item)
      return
    }
    openDetail(item)
    return
  }
  // 试穿模式：已拥有直接穿；未拥有（含审核/成就/待定/套装/金币不足）先试穿预览
  if (item.owned) {
    if (item.worn) openDetail(item)
    else requestWear(item)
    return
  }
  emit('tryon', item.slot, item)
}

const requestRemove = (item) => {
  if (!item) return
  closeDetail()
  emit('remove', item.slot, item)
}

const requestBuyAll = () => {
  const summary = tryOnSummary.value
  if (!summary.buyableCount) return
  if (props.coins < summary.total) {
    toast(`金币不足 · 整单还差 ${summary.total - props.coins}`)
    return
  }
  const diver = summary.buyableEntries.find((entry) => entry.id === 'helm-diver')
  if (diver) {
    confirmState.value = {
      kind: 'buy-all',
      total: summary.total,
      count: summary.buyableCount,
      lockedCount: summary.lockedCount
    }
    return
  }
  emit('buy-all')
}

const closeConfirm = () => {
  confirmState.value = null
}

const confirmPending = () => {
  const pending = confirmState.value
  confirmState.value = null
  if (!pending) return
  if (pending.kind === 'wear') {
    emit('wear', pending.item.slot, pending.item)
    return
  }
  if (pending.kind === 'buy') {
    emit('buy', pending.item.slot, pending.item)
    return
  }
  if (pending.kind === 'buy-all') {
    emit('buy-all')
  }
}

const openDetail = (item) => {
  if (!item) return
  detailId.value = item.id
}
const closeDetail = () => {
  detailId.value = ''
}

const detailItem = computed(() => (detailId.value ? viewModel.value.byId.get(detailId.value) || null : null))

const detailSlotName = (item) => {
  if (!item) return ''
  if (item.categoryKey === 'legacy') {
    const slotName = viewModel.value.categories.find((category) => category.key === item.slot)
    return `我的旧款 · ${slotName ? slotName.name : '旧配饰'}`
  }
  return viewModel.value.categories.find((category) => category.key === item.slot)?.name || ''
}

const detailOwnerText = (item) => {
  if (!item) return ''
  if (item.worn) return item.hiddenByTryOn ? '试穿中暂时隐藏' : '当前穿着中'
  if (item.owned) return '已拥有'
  if (item.accessState === 'review') return '内容审核中'
  if (item.accessState === 'review-pending') return '已通过审核 · 待发放'
  if (item.accessState === 'pending') return '成就待定'
  if (item.accessState === 'suit') return '套装解锁'
  if (item.accessState === 'achievement') return '成就解锁'
  if (item.accessState === 'legacy') return '我的旧款'
  return '暂未开放'
}

const detailView = computed(() => {
  const item = detailItem.value
  if (!item) return null
  let kind = ''
  let text = ''
  if (item.accessState === 'review') {
    kind = 'warning'
    text = '内容审核中：可试穿预览；审核通过并由成就账本发放前，不能购买、正式穿戴或视为已拥有。'
  } else if (item.accessState === 'legacy') {
    kind = ''
    text = '旧款仅对已拥有玩家回显和穿戴，不再上架出售；取下不会删除拥有记录。'
  } else if (item.owned && item.accessState !== 'review') {
    kind = ''
    text = item.worn
      ? (item.hiddenByTryOn ? '当前穿着中；试穿件暂时隐藏它，存档未改变。' : '当前穿着中，拥有权已保留；取下不会删除拥有记录。')
      : '已拥有，不会重复扣金币。'
  } else if (item.accessState === 'review-pending') {
    kind = 'brand'
    text = `已通过审核，等待成就发放：发放前不可购买或正式穿戴，仅可预览。${item.condition ? `（${item.condition}）` : ''}`
  } else if (item.accessState === 'pending') {
    kind = 'warning'
    text = `成就待定：${item.condition || '获取规则尚未定义'}。当前只可预览，不会出售或发放。`
  } else if (item.accessState === 'suit') {
    kind = 'brand'
    text = `套装解锁：${item.condition || '集齐本科 6 件外观后解锁'}。背景不单独售卖。`
  } else if (item.accessState === 'achievement') {
    kind = 'brand'
    text = `成就奖励：${item.condition || '达成对应成就并完成发放后获得'}。当前不可用金币购买。`
  } else if (item.accessState === 'coins') {
    kind = ''
    const poor = props.coins < item.price ? ` 当前还差 ${item.price - props.coins} 金币。` : ''
    const tryonNote = props.mode === 'tryon' ? ' 试穿只在本页预览，不保存。' : ''
    text = `售价 ${item.price} 金币；购买后入库并立即穿上。${poor}${tryonNote}`
  } else {
    kind = ''
    text = '暂未开放获取。'
  }
  return { item, kind, text, action: actionFor(item) }
})

const canDetailPrimary = computed(() => {
  const view = detailView.value
  if (!view) return false
  if (view.item.worn && !view.item.trying) return false
  return true
})

const detailPrimaryLabel = computed(() => {
  const view = detailView.value
  if (!view) return ''
  const item = view.item
  if (item.trying) return '取消试穿'
  if (props.mode === 'shop') {
    const action = view.action
    if (item.accessState === 'coins' && !item.owned) {
      if (props.coins < item.price) return `金币不足 · 还差 ${item.price - props.coins}`
      return `购买 ${item.price} 金币`
    }
    return action.label
  }
  return view.action.label
})

const detailPrimaryClass = computed(() => {
  const view = detailView.value
  if (!view) return 'is-primary'
  const item = view.item
  if (item.trying) return 'is-primary'
  if (props.mode === 'shop') {
    if (item.accessState === 'coins' && !item.owned) {
      return props.coins < item.price ? 'is-ghost is-poor' : 'is-gold'
    }
    return view.action.cls === 'locked' || view.action.cls === 'poor' ? 'is-ghost is-locked' : 'is-primary'
  }
  if (view.action.cls === 'locked') return 'is-primary is-locked-preview'
  if (view.action.cls === 'gold' || view.action.cls === 'try') return 'is-primary'
  return 'is-primary'
})

const detailPrimaryDisabled = computed(() => {
  const view = detailView.value
  if (!view) return true
  // 按钮保持可点：点下后 toast 说明具体原因（内容审核中 / 金币不足 / 成就待定等）
  return false
})

const onDetailPrimary = () => {
  const view = detailView.value
  if (!view) return
  const item = view.item
  if (item.trying) {
    closeDetail()
    emit('tryon', item.slot, item)
    return
  }
  if (props.mode === 'shop') {
    if (item.owned) {
      if (item.worn) return
      requestWear(item)
      return
    }
    if (item.accessState === 'coins') {
      requestBuy(item)
      return
    }
    requestBuy(item) // 非金币件：统一 toast 具体锁定原因
    return
  }
  if (item.owned) {
    if (item.worn) return
    requestWear(item)
    return
  }
  closeDetail()
  emit('tryon', item.slot, item)
}

const confirmView = computed(() => {
  const pending = confirmState.value
  if (!pending) return null
  if (pending.kind === 'wear') {
    const item = pending.item
    return {
      kicker: '确认穿戴',
      title: `确认戴上${item.name}？`,
      text: `戴上后会取下：${pending.removed.join('、')}。已拥有不会丢失，之后可重新穿戴（潜水盔摘下后不会自动恢复此前配件）。`,
      okText: '确认戴上'
    }
  }
  if (pending.kind === 'buy') {
    const item = pending.item
    return {
      kicker: '购买并穿戴',
      title: `确认购买${item.name}？`,
      text: `${item.price} 金币。戴上后会取下：${pending.removed.join('、')}；已拥有不会丢失，潜水盔摘下后不自动恢复。`,
      okText: `确认购买 ${item.price}`
    }
  }
  return {
    kicker: '整单含潜水盔',
    title: `确认购买 ${pending.count} 件？`,
    text: `合计 ${pending.total} 金币。潜水盔会真正取下眼镜、面饰、耳饰、发夹；拥有权保留，摘下后不自动恢复。${pending.lockedCount ? `另有 ${pending.lockedCount} 件仅预览会保留。` : ''}`,
    okText: '确认购买'
  }
})

// 供调试/验收读取：当前可见状态
defineExpose({
  openCategory,
  lastCategory,
  filter,
  query,
  searchOpen,
  visibleLimit,
  detailId,
  confirmState
})
</script>

<style scoped>
.pw {
  --pw-brand: #5a67d8;
  --pw-brand-ink: #1e3a8a;
  --pw-brand-soft: #f0f3ff;
  --pw-surface: #fff;
  --pw-surface-2: #f7f8fc;
  --pw-surface-3: #eff1f8;
  --pw-line: #e2e6f0;
  --pw-ink: #171a23;
  --pw-ink-2: #596074;
  --pw-ink-3: #656c7e;
  --pw-gold: #9a6a12;
  --pw-gold-soft: #fff6e4;
  --pw-success: #047857;
  --pw-success-soft: #ecfdf5;
  --pw-warning: #b45309;
  --pw-warning-soft: #fef3c7;
  position: relative;
  width: 100%;
  height: auto;
  min-width: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  background: #f4f5fa;
  border-radius: 18px;
  border: 1px solid #E9ECF2;
  overflow: visible;
  color: var(--pw-ink);
  font-family: "Noto Sans CJK SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
}
/* 商店面板：占满父容器高度，仅面板内部滚动 */
.pw.is-shop { height: 100%; overflow: hidden; border-radius: 12px; border: 0; }
.pw, .pw * { box-sizing: border-box; }

.pw-head { flex: none; position: relative; z-index: 20; }
/* W01：试穿展开态顶部工具/概要/筛选吸顶，滑到任何位置都能搜索/返回 */
.pw.is-tryon .pw-head.is-sticky {
  position: sticky;
  top: var(--window-top, 0px);
  z-index: 30;
  background: #f4f5fa;
  border-radius: 18px 18px 0 0;
  box-shadow: 0 4px 12px rgba(31, 41, 55, .06);
}

.pw-shop-back {
  flex: none; min-height: 44px; padding: 0 12px;
  display: flex; align-items: center; gap: 4px;
  background: var(--pw-surface); border-bottom: 1px solid #E9ECF2;
  color: var(--pw-brand-ink); font-size: 13px; font-weight: 700;
}
.pw-shop-back-arrow { font-size: 20px; line-height: 1; margin-top: -2px; }

.pw-tools {
  flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 12px; background: var(--pw-surface); border-bottom: 1px solid #E9ECF2;
}
.pw-tools-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.pw-tools-title { font-size: 15px; font-weight: 700; color: var(--pw-ink); line-height: 1.25; }
.pw-tools-sub {
  margin-top: 2px; font-size: 12px; color: var(--pw-ink-3); line-height: 1.3;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.pw-tools-actions { flex: none; display: flex; align-items: center; gap: 6px; }
.pw-tool-btn {
  min-height: 40px; padding: 0 10px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  background: var(--pw-surface-2); color: var(--pw-ink-2);
  font-size: 13px; font-weight: 700; white-space: nowrap;
}
.pw-tool-btn.is-active { background: var(--pw-brand-soft); color: var(--pw-brand-ink); }
.pw-tool-btn.is-disabled { opacity: .56; }

.pw-banner {
  flex: none; padding: 8px 12px; background: var(--pw-warning-soft); color: var(--pw-warning);
  font-size: 12px; line-height: 1.45; border-bottom: 1px solid rgba(180, 83, 9, .12);
}

.pw-summary {
  flex: none; display: flex; align-items: center; gap: 8px;
  padding: 4px 12px; background: var(--pw-surface); border-bottom: 1px solid #E9ECF2;
}
.pw-back-categories {
  flex: none; min-height: 34px; padding: 0 9px; border-radius: 10px;
  display: flex; align-items: center;
  background: var(--pw-brand-soft); color: var(--pw-brand-ink); font-size: 13px; font-weight: 700;
  white-space: nowrap;
}
.pw-summary-title { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.pw-summary-name { font-size: 15px; font-weight: 700; color: var(--pw-ink); line-height: 1.3; }
.pw-summary-sub {
  margin-top: 1px; color: var(--pw-ink-3); font-size: 12px; line-height: 1.35;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.pw-filter-row {
  flex: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px;
  padding: 4px 12px 5px; background: var(--pw-surface);
}
.pw-filter-row.is-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.pw-filter-btn {
  min-height: 34px; border: 1px solid transparent; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  background: var(--pw-surface-2); color: var(--pw-ink-3); font-size: 13px;
  white-space: nowrap;
}
.pw-filter-btn.is-active {
  background: var(--pw-brand-soft); border-color: rgba(90, 103, 216, .18);
  color: var(--pw-brand-ink); font-weight: 700;
}

/* W04：审核/待定/可购/成就等状态 chip，单独一行，横向可滑且不出现时不占位 */
.pw-status-row {
  flex: none; display: flex; align-items: center; gap: 6px;
  padding: 0 12px 6px; background: var(--pw-surface); border-bottom: 1px solid #E9ECF2;
  overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none;
}
.pw-status-row::-webkit-scrollbar { display: none; }
.pw-status-chip {
  flex: none; min-height: 30px; padding: 0 9px; border-radius: 999px;
  border: 1px solid #E9ECF2; background: #fff;
  display: inline-flex; align-items: center; gap: 5px;
  color: var(--pw-ink-2); font-size: 12px; line-height: 1.2; white-space: nowrap;
}
.pw-status-chip.is-active {
  background: var(--pw-brand-soft); border-color: rgba(90, 103, 216, .28);
  color: var(--pw-brand-ink); font-weight: 700;
}
.pw-status-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: #9aa0a6; }
.pw-status-chip.tone-warning .pw-status-dot { background: #d97706; }
.pw-status-chip.tone-gold .pw-status-dot { background: #c08a3e; }
.pw-status-chip.tone-brand .pw-status-dot { background: #5a67d8; }

.pw-scroll {
  flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden;
  overscroll-behavior: contain; -webkit-overflow-scrolling: touch;
  padding: 10px 12px 18px; background: #f4f5fa;
}
.pw-detail-scroll { padding-top: 8px; padding-bottom: 24px; }
/* 试穿模式：整页滚动，取消内部滚动视口与嵌套滚动 */
.pw.is-tryon .pw-scroll { flex: none; overflow: visible; }
.pw.is-shop .pw-detail-scroll { padding-bottom: 24px; }

.pw-search-field {
  display: flex; align-items: center; gap: 8px;
  height: 44px; padding: 0 4px 0 10px; margin-bottom: 10px;
  background: var(--pw-surface-2); border: 1px solid #E9ECF2; border-radius: 12px;
}
.pw-search-input {
  flex: 1; min-width: 0; height: 36px; border: 0; outline: 0;
  background: transparent; color: var(--pw-ink); font-size: 15px;
}
.pw-search-cancel {
  flex: none; min-height: 36px; padding: 0 8px; display: flex; align-items: center;
  color: var(--pw-brand-ink); font-size: 13px; font-weight: 700;
}

.pw-overview-meta {
  margin-bottom: 8px; padding: 7px 10px; border-radius: 10px;
  background: rgba(255, 255, 255, .72); border: 1px solid #E9ECF2;
  color: var(--pw-ink-3); font-size: 12px; line-height: 1.5;
}
.pw-last-entry {
  min-height: 44px; margin-bottom: 10px; padding: 0 12px;
  display: flex; align-items: center; justify-content: space-between;
  background: var(--pw-brand-soft); color: var(--pw-brand-ink);
  border-radius: 12px; font-size: 12px; font-weight: 700;
}
.pw-last-entry-arrow { font-size: 18px; margin-top: -2px; }
.pw-last-entry { font-size: 13px; }

.pw-group + .pw-group { margin-top: 12px; }
.pw-group-heading {
  position: sticky; top: -10px; z-index: 2;
  margin: -10px -12px 6px; padding: 9px 12px 7px;
  background: rgba(244, 245, 250, .97); backdrop-filter: blur(8px);
  display: flex; align-items: baseline; justify-content: space-between; gap: 8px;
}
.pw-group-name { font-size: 13px; color: var(--pw-ink-2); letter-spacing: .03em; font-weight: 700; }
.pw-group-count { color: var(--pw-ink-3); font-size: 12px; font-variant-numeric: tabular-nums; }

.pw-cat {
  width: 100%; min-height: 72px; display: flex; align-items: center; gap: 10px;
  border: 1px solid transparent; border-bottom-color: #E9ECF2; border-radius: 12px;
  background: transparent; padding: 8px 6px; text-align: left;
}
.pw-cat:last-child { border-bottom-color: transparent; }
.pw-cat.is-open { background: var(--pw-brand-soft); border-color: rgba(90, 103, 216, .16); }
.pw-cat-thumb {
  width: 48px; height: 48px; flex: none; border-radius: 10px; overflow: hidden;
  background: var(--pw-surface-2); border: 1px solid #E9ECF2;
  display: flex; align-items: center; justify-content: center; position: relative;
  color: var(--pw-ink-3); font-size: 20px;
}
.pw-cat-main { flex: 1; min-width: 0; }
.pw-cat-title-line { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
.pw-cat-name { font-size: 15px; font-weight: 700; color: var(--pw-ink); }
.pw-cat-count { color: var(--pw-ink-3); font-size: 12px; font-variant-numeric: tabular-nums; }
.pw-cat-chevron { display: inline-block; color: var(--pw-ink-3); font-size: 13px; transition: transform .18s ease; }
.pw-cat-chevron.is-open { transform: rotate(180deg); }
.pw-cat-current {
  display: block; margin-top: 4px; color: var(--pw-ink-3); font-size: 12px; line-height: 1.35;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
/* W06：右侧只显示最高优先级状态：12px 中性文字 + 8px 状态点 */
.pw-cat-side { flex: none; text-align: right; max-width: 108px; min-width: 0; }
.pw-cat-status { display: inline-flex; align-items: center; justify-content: flex-end; gap: 5px; max-width: 100%; }
.pw-cat-status-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: #9aa0a6; }
.pw-cat-status-text {
  min-width: 0; color: var(--pw-ink-3); font-size: 12px; line-height: 1.35;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.pw-cat-status.tone-warning .pw-cat-status-dot { background: #d97706; }
.pw-cat-status.tone-gold .pw-cat-status-dot { background: #c08a3e; }
.pw-cat-status.tone-brand .pw-cat-status-dot { background: #5a67d8; }
.pw-cat-status.tone-owned .pw-cat-status-dot { background: #2e9e6b; }

.pw-cat-glyph, .pw-art-fallback { font-size: 20px; color: #a7adbd; }

.pw-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; align-items: stretch; }
/* W02：固定三段结构 图区 1:0.82 / 名称 14px·2行·40px / 状态 11px 单行省略 / 价格独立行 13px / 按钮 38px·12px */
.pw-card {
  min-width: 0; border: 1px solid #E9ECF2; border-radius: 12px;
  background: var(--pw-surface); overflow: hidden;
  display: flex; flex-direction: column; position: relative;
}
/* W05：穿戴中用绿色系区分；试穿中用 2px 品牌紫实线内描边 + 浅紫底，不用虚线 */
.pw-card.is-worn { border: 1px solid #a7dcc6; background: #f4fbf7; box-shadow: inset 0 0 0 1px rgba(4, 120, 87, .18); }
.pw-card.is-trying { border: 1px solid var(--pw-brand); background: var(--pw-brand-soft); box-shadow: inset 0 0 0 1px var(--pw-brand); }
.pw-card.is-hidden { opacity: .66; }
.pw-card-main { padding: 0; min-width: 0; flex: 1; display: flex; flex-direction: column; }
.pw-art {
  height: auto; aspect-ratio: 1 / 0.82; margin: 6px 6px 0; border-radius: 10px; background: #f7f6f2;
  display: flex; align-items: center; justify-content: center;
  overflow: hidden; position: relative;
}
.pw-art-fill { width: 100%; height: 100%; display: block; }
.pw-art-bg { width: 100%; height: 100%; background-size: cover; background-position: center; }
.pw-art-swatch {
  width: 72%; height: 72%; border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(23, 26, 35, .08), 0 5px 12px rgba(23, 26, 35, .08);
}
.pw-cat-thumb .pw-art-swatch { width: 30px; height: 30px; }
.pw-art-old { position: relative; width: 100%; height: 100%; overflow: hidden; }
.pw-art-old-img { position: absolute; display: block; max-width: none; }
.pw-flag {
  position: absolute; right: 4px; top: 4px; left: auto; max-width: calc(100% - 8px);
  min-height: 18px; padding: 2px 6px; border-radius: 999px;
  background: rgba(255, 255, 255, .94); color: var(--pw-ink-2);
  font-size: 11px; line-height: 1.25; font-weight: 700;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.pw-flag.is-review, .pw-flag.is-pending { color: var(--pw-warning); background: var(--pw-warning-soft); }
.pw-flag.is-achievement, .pw-flag.is-suit { color: var(--pw-brand-ink); background: var(--pw-brand-soft); }
.pw-flag.is-owned { color: var(--pw-success); background: var(--pw-success-soft); }
.pw-flag.is-worn { color: var(--pw-success); background: var(--pw-success-soft); }
.pw-flag.is-trying { color: #fff; background: var(--pw-brand); }
.pw-full-only {
  position: absolute; right: 4px; bottom: 4px; padding: 2px 5px; border-radius: 999px;
  background: rgba(23, 26, 35, .66); color: #fff; font-size: 11px; line-height: 1.25;
}
.pw-card-info { padding: 6px 7px 4px; width: 100%; min-width: 0; }
.pw-card-name {
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  min-height: 40px; font-size: 14px; line-height: 20px; font-weight: 700;
  word-break: break-all; color: var(--pw-ink);
}
.pw-card-sub {
  display: block; margin-top: 2px; height: 16px; color: var(--pw-ink-3); font-size: 11px; line-height: 16px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.pw-card-sub.tone-warning { color: var(--pw-warning); }
.pw-card-sub.tone-brand { color: var(--pw-brand-ink); }
.pw-card-bottom { padding: 0 6px 6px; margin-top: auto; display: flex; flex-direction: column; gap: 4px; }
.pw-price {
  height: 18px; min-height: 18px; display: flex; align-items: center; gap: 3px;
  color: var(--pw-gold); font-size: 13px; line-height: 18px; font-weight: 700; font-variant-numeric: tabular-nums;
}
.pw-price.is-poor { color: var(--pw-ink-3); }
.pw-coin-icon { width: 12px; height: 12px; flex: none; color: var(--pw-gold); opacity: .9; }
.pw-action {
  position: relative;
  width: 100%; height: 38px; min-height: 38px; border-radius: 999px;
  display: flex; align-items: center; justify-content: center;
  background: var(--pw-gold-soft); color: var(--pw-gold);
  font-size: 12px; font-weight: 700; padding: 0 4px; text-align: center;
  white-space: nowrap; overflow: visible;
}
/* QA-B14-01：视觉高度保持 38px，伪元素把实际可点击热区补到 44px，不改变布局 */
.pw-action::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: -3px;
  height: 44px;
}
.pw-action.is-gold { background: var(--pw-gold-soft); color: var(--pw-gold); }
.pw-action.is-try { background: var(--pw-brand-soft); color: var(--pw-brand-ink); }
.pw-action.is-try-text {
  background: transparent; color: var(--pw-brand-ink);
  text-decoration: underline; text-underline-offset: 2px;
}
.pw-action.is-owned, .pw-action.is-worn { background: var(--pw-surface-3); color: var(--pw-brand-ink); }
.pw-action.is-locked, .pw-action.is-poor { background: var(--pw-surface-2); color: var(--pw-ink-3); }

.pw-grid-note { margin: 12px 2px 0; color: var(--pw-ink-3); font-size: 11px; line-height: 1.6; text-align: center; }
.pw-more {
  min-height: 44px; margin: 8px auto 0; padding: 0 16px; border-radius: 999px;
  display: flex; align-items: center; justify-content: center; width: fit-content; max-width: 100%;
  background: var(--pw-brand-soft); color: var(--pw-brand-ink); font-size: 13px; font-weight: 700;
}
.pw-empty { text-align: center; padding: 42px 20px 24px; color: var(--pw-ink-3); }
.pw-empty-title { display: block; color: var(--pw-ink-2); font-size: 17px; font-weight: 700; }
.pw-empty-desc { display: block; font-size: 13px; line-height: 1.6; margin: 8px 0 16px; }
.pw-empty-btn {
  min-height: 44px; border-radius: 999px; background: var(--pw-brand); color: #fff;
  padding: 0 18px; display: inline-flex; align-items: center; justify-content: center; font-size: 13px;
}

/* W01 / W03：底部条固定 64px（安全区另算），主行「已选 N 件」+「合计 X」，按钮 44px 品牌紫实心 */
.pw-dock {
  flex: none; min-height: 64px; padding: 10px 10px calc(10px + env(safe-area-inset-bottom));
  background: rgba(255, 255, 255, .97); border-top: 1px solid #E9ECF2;
  box-shadow: 0 -6px 18px rgba(30, 41, 59, .04);
  display: flex; align-items: center; gap: 4px;
}
/* 试穿模式吸底但不遮挡末项：末项下方保留 24px，滚到底时 dock 回到文档末尾 */
.pw.is-tryon .pw-dock { position: sticky; bottom: 0; z-index: 25; }
.pw-dock-info { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.pw-dock-line { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.pw-dock-title { font-size: 13px; line-height: 1.35; font-weight: 700; color: var(--pw-ink); white-space: nowrap; }
.pw-dock-total { font-size: 13px; line-height: 1.35; font-weight: 700; color: var(--pw-gold); font-variant-numeric: tabular-nums; white-space: nowrap; }
.pw-dock-sub {
  margin-top: 2px; color: var(--pw-ink-3); font-size: 12px; line-height: 1.35;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.pw-dock-btn {
  min-height: 44px; height: 44px; border-radius: 999px; padding: 0 10px;
  display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 700; white-space: nowrap; flex: none;
}
.pw-dock-btn.is-primary { background: var(--pw-brand); color: #fff; }
.pw-dock-btn.is-gold { background: var(--pw-gold-soft); color: var(--pw-gold); }
.pw-dock-btn.is-text { background: transparent; color: var(--pw-ink-2); padding: 0 4px; min-width: 32px; font-size: 12px; }
.pw-dock-btn.is-ghost { background: var(--pw-surface-2); color: var(--pw-ink-2); }
.pw-dock-btn.is-disabled { background: var(--pw-surface-3); color: var(--pw-ink-3); }
.pw-dock-btn.is-locked-preview { background: var(--pw-brand-soft); color: var(--pw-brand-ink); }

/* 详情 / 确认半屏 */
.pw-modal-mask {
  position: fixed; left: 0; top: 0; right: 0; bottom: 0; z-index: 1200;
  background: rgba(15, 20, 35, .48); display: flex; align-items: flex-end; justify-content: center;
  padding: 12px;
}
.pw-modal-sheet {
  width: 100%; max-width: 430px; max-height: 88vh; overflow-y: auto;
  background: var(--pw-surface); border-radius: 24px;
  padding: 8px 18px calc(20px + env(safe-area-inset-bottom));
  box-shadow: 0 24px 70px rgba(15, 20, 35, .28);
}
.pw-sheet-handle { width: 38px; height: 4px; border-radius: 99px; background: var(--pw-line); margin: 0 auto 12px; }
.pw-detail-close {
  position: sticky; top: 0; float: right; width: 44px; height: 44px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 10px; background: var(--pw-surface-2); color: var(--pw-ink-3); font-size: 18px; z-index: 2;
}
.pw-detail-head { display: flex; gap: 14px; align-items: center; }
.pw-detail-art {
  width: 104px; height: 104px; flex: none; border-radius: 18px; overflow: hidden;
  background: #f7f6f2; display: flex; align-items: center; justify-content: center; position: relative;
}
.pw-detail-title { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.pw-detail-slot { color: var(--pw-ink-3); font-size: 12px; }
.pw-detail-name { margin: 4px 0 6px; font-size: 18px; line-height: 1.3; font-weight: 700; color: var(--pw-ink); }
.pw-detail-price { color: var(--pw-gold); font-weight: 700; font-size: 15px; }
.pw-detail-price.is-poor { color: var(--pw-ink-3); }
.pw-detail-owner { color: var(--pw-ink-3); font-size: 13px; }
.pw-detail-status {
  margin-top: 10px; padding: 11px 12px; border-radius: 12px;
  background: var(--pw-surface-2); color: var(--pw-ink-2); font-size: 13px; line-height: 1.65;
}
.pw-detail-status.is-warning { background: var(--pw-warning-soft); color: var(--pw-warning); }
.pw-detail-status.is-brand { background: var(--pw-brand-soft); color: var(--pw-brand-ink); }
.pw-detail-actions { display: flex; gap: 8px; margin-top: 16px; }
.pw-detail-actions .pw-dock-btn { flex: 1; min-width: 0; padding: 0 8px; }
.pw-confirm-kicker { display: block; color: var(--pw-brand); font-size: 11px; font-weight: 700; letter-spacing: .06em; }
.pw-confirm-title { display: block; margin-top: 6px; font-size: 17px; line-height: 1.35; font-weight: 700; color: var(--pw-ink); }

@media (max-width: 359px) {
  .pw-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pw-cat-side { max-width: 86px; }
}
@media (prefers-reduced-motion: reduce) {
  .pw *, .pw *::before, .pw *::after { transition: none !important; animation: none !important; }
}
</style>
