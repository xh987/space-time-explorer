<template>
  <view class="collection-page">
    <view class="collection-body">
      <view class="collection-head">
        <text class="collection-title">旅途收藏</text>
        <text class="collection-sub">已收集 {{ ownedTotal }}/{{ total }} · 残页 {{ fragments }}</text>
        <view class="collection-bar"><view class="collection-bar-fill" :style="{ width: overallPercent + '%' }"></view></view>
        <text class="collection-hint">每次来访最多带回 1 件新收藏；新件免费，每周最多 {{ weekly.limit }} 件。付费出游只出重复件与残页。</text>
        <text class="collection-week">本周新发现 {{ weekly.newCount }}/{{ weekly.limit }}{{ weekly.full ? ' · 本周收藏已满，下周再来' : '' }}</text>
        <view v-if="allReward" class="collection-all">
          <text class="collection-all-title">已集齐全部收藏</text>
          <text class="collection-all-sub">称号「{{ allReward.title }}」· 收藏册边框 · 主页徽记</text>
        </view>
      </view>

      <view v-for="section in sections" :key="section.id" class="collection-section" :class="{ 'is-complete': section.completed }">
        <view class="collection-section-head" @tap="toggleSection(section.id)">
          <view class="collection-section-main">
            <text class="collection-section-title">{{ section.name }}</text>
            <text class="collection-section-count">{{ section.owned }}/{{ section.total }}</text>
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
              <image
                class="collection-img"
                :src="imageSrc(item)"
                mode="aspectFit"
                lazy-load
                @error="onImageError(item)"
              />
              <text v-if="!isOwned(item.id)" class="collection-lock">?</text>
            </view>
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
        <text>重复件按稀有度转 1/3/8 残页；兑换缺失件需 12/36/90 残页。残页不可换金币或经验。</text>
      </view>
    </view>

    <view v-if="detail" class="collection-mask" @tap="detail = null">
      <view class="collection-detail" @tap.stop>
        <image class="collection-detail-img" :src="imageSrc(detail)" mode="aspectFit" @error="onImageError(detail)" />
        <text class="collection-detail-name">{{ detail.name }}</text>
        <text class="collection-detail-meta">{{ detail.subjectName }} · {{ rarityLabel(detail.rarity) }}</text>
        <text class="collection-detail-intro">{{ detail.intro }}</text>
        <view class="collection-detail-btn" @tap="detail = null">知道了</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useUserStore } from '../../stores/user'
import { COLLECT_SUBJECTS, COLLECT_TOTAL, PLACEHOLDER_ASSET, collectiblesOfSubject } from '../../data/collectibles'
import { collectionProgress, exchangeCostOf, rarityLabel, weeklyProgress } from '../../utils/collectibles'
import { getLocalDateKey } from '../../utils/localDate'

const userStore = useUserStore()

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
onUnmounted(() => {
  uni.$off('ste:day-change', onDayChange)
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

const itemsOf = (subjectId) => collectiblesOfSubject(subjectId)
const limitOf = (subjectId) => limits.value[subjectId] || 9
const visibleItems = (subjectId) => itemsOf(subjectId).slice(0, limitOf(subjectId))
const isOwned = (id) => ((userStore.companionCollection && userStore.companionCollection.owned) || []).includes(id)

const imageSrc = (item) => {
  if (!item || !isOwned(item.id) || failed.value[item.id]) return PLACEHOLDER_ASSET
  return item.asset
}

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
  if (isOwned(item.id)) {
    detail.value = item
    return
  }
  // 兑换占用当周名额：本周已满时不给入口，避免点进弹窗才失败
  if (weekly.value.full) {
    uni.showToast({ title: '本周收藏已满，下周再来', icon: 'none' })
    return
  }
  const cost = exchangeCostOf(item.rarity)
  if (fragments.value < cost) {
    uni.showToast({ title: `残页不足 · 还差 ${cost - fragments.value}`, icon: 'none' })
    return
  }
  uni.showModal({
    title: '兑换收集品',
    content: `消耗 ${cost} 残页兑换「${item.name}」？本周新发现 ${weekly.value.newCount}/${weekly.value.limit}`,
    confirmText: '兑换',
    success: (res) => {
      if (!res.confirm) return
      const result = userStore.exchangeCollectionFragments(item.id)
      if (result && result.ok) {
        uni.showToast({ title: `已兑换「${item.name}」`, icon: 'none' })
      } else if (result && result.reason === 'poor') {
        uni.showToast({ title: `残页不足 · 还差 ${(result.cost || cost) - (result.fragments || 0)}`, icon: 'none' })
      } else if (result && result.reason === 'owned') {
        uni.showToast({ title: '已经拥有', icon: 'none' })
      } else if (result && result.reason === 'weeklyFull') {
        uni.showToast({ title: '本周收藏已满，下周再来', icon: 'none' })
      } else {
        uni.showToast({ title: '兑换未完成', icon: 'none' })
      }
    }
  })
}
</script>

<style lang="scss" scoped>
.collection-page {
  min-height: 100vh;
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
  color: $c-brand;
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
  color: $c-brand;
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
  color: $c-brand;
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
  border-color: $c-brand;
  background: $c-brand-soft;
}
.rarity-epic {
  border-color: $c-warning;
  background: $c-warning-bg;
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
  font-size: 20rpx;
}
.collection-name {
  margin-top: $spr-8;
  max-width: 100%;
  font-size: 22rpx;
  color: $c-gray-900;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.collection-cell.is-locked .collection-name {
  color: $c-gray-400;
}
.collection-rarity {
  font-size: 20rpx;
  color: $c-gray-500;
}
.collection-more {
  margin-top: $spr-8;
  padding: $spr-16;
  text-align: center;
  border-radius: $rr-24;
  background: $c-gray-50;
  font-size: $fsr-24;
  color: $c-brand;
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
  z-index: 20;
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
  width: 192rpx;
  height: 192rpx;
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
  margin-top: $spr-24;
  padding: $spr-16 $spr-40;
  border-radius: $rr-pill;
  background: $c-brand;
  color: $c-white;
  font-size: $fsr-28;
}
</style>
