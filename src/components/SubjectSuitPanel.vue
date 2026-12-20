<template>
  <view class="ssp">
    <view class="ssp-head">
      <text class="ssp-title">五学科外观套装</text>
      <text class="ssp-sub">每科 6 件：4 件衣帽/背饰 + 手持 + 学科制霸徽章；集满解锁学科称号与收藏册边框，本科背景同步开放</text>
    </view>

    <view
      v-for="row in rows"
      :key="row.suit.id"
      class="ssp-card"
      :class="{ 'is-complete': row.progress.complete }"
      :style="row.progress.complete ? { borderColor: row.suit.accent, boxShadow: '0 8rpx 28rpx ' + row.suit.accent + '22' } : null"
    >
      <view class="ssp-card-head">
        <text class="ssp-icon">{{ row.suit.icon }}</text>
        <view class="ssp-heading">
          <text class="ssp-name">{{ row.suit.name }} · {{ row.suit.club }}</text>
          <text class="ssp-reward">奖励称号「{{ row.suit.title }}」 · 收藏册{{ row.suit.name }}边框 · 场景「{{ backgroundName(row.suit.backgroundId) }}」</text>
        </view>
        <text class="ssp-count" :style="row.progress.complete ? { color: row.suit.accent } : null">{{ row.progress.ownedCount }}/{{ row.progress.requiredCount }}</text>
      </view>

      <view class="ssp-progress">
        <view class="ssp-progress-fill" :style="{ width: (row.progress.ownedCount / row.progress.requiredCount * 100) + '%', background: row.suit.accent }"></view>
      </view>

      <view class="ssp-grid">
        <view
          v-for="entry in row.entries"
          :key="entry.item.id"
          class="ssp-piece"
          :data-item-id="entry.item.id"
          :class="{
            'is-worn': entry.worn,
            'is-trying': entry.trying,
            'is-locked': !entry.available
          }"
          :style="entry.worn ? { borderColor: row.suit.accent, background: row.suit.tint } : null"
          @tap="onPick(entry.item)"
        >
          <view class="ssp-piece-top">
            <image
              v-if="entry.item.thumbImage && !thumbFailed[entry.item.id]"
              class="ssp-thumb"
              :src="entry.item.thumbImage"
              mode="aspectFit"
              @error="markThumbFailed(entry.item)"
            />
            <view
              v-else
              class="ssp-swatch"
              :style="entry.item.bg ? { backgroundImage: entry.item.bg } : { backgroundColor: entry.item.color || row.suit.accent }"
            ></view>
            <text class="ssp-piece-name">{{ entry.item.name }}</text>
          </view>
          <text class="ssp-piece-state">{{ stateText(entry) }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
/**
 * 五学科 35 件正式外观的套装聚合面板（伙伴页专用）。
 * 不写购买/穿戴逻辑：所有点击通过 pick 事件交给 companion.vue 既有的
 * pickLayer 流程（未拥有→试穿预览；已授权→穿戴；徽章/背景不可直接购买）。
 * 进度/解锁全部来自 utils/subjectSuits.js 的纯函数，与称号、收藏册边框同一口径。
 */
import { computed, ref } from 'vue'
import { SUBJECT_SUITS, suitProgress } from '../utils/subjectSuits.js'
import { itemById } from '../utils/partnerItems.js'

// 商品图加载失败时回退学科色块，保证面板不出现空白
const thumbFailed = ref({})
const markThumbFailed = (item) => {
  if (!item || thumbFailed.value[item.id]) return
  thumbFailed.value = { ...thumbFailed.value, [item.id]: true }
}

const props = defineProps({
  owned: { type: Array, default: () => [] },
  achievements: { type: Array, default: () => [] },
  // 当前正式穿戴 layers（slot -> id）
  layers: { type: Object, default: () => ({}) },
  // 本页试穿态 tryOnMap（slot -> { item }）
  tryOn: { type: Object, default: () => ({}) }
})

const emit = defineEmits(['pick'])

const backgroundName = (id) => {
  const item = itemById(id)
  return item ? item.name : '学科背景'
}

const rows = computed(() => SUBJECT_SUITS.map((suit) => {
  const progress = suitProgress(suit, { owned: props.owned, achievements: props.achievements })
  const ids = [...suit.pieceIds, suit.badgeId, suit.backgroundId]
  const entries = ids.map((id) => {
    const item = itemById(id)
    if (!item) return null
    let available = false
    if (item.slot === 'badge') available = progress.badge.owned
    else if (item.slot === 'bg') available = progress.backgroundUnlocked
    else available = props.owned.includes(id)
    return {
      item,
      available,
      worn: props.layers[item.slot] === id,
      trying: Boolean(props.tryOn[item.slot]) && props.tryOn[item.slot].item.id === id
    }
  }).filter(Boolean)
  return { suit, progress, entries }
}))

const stateText = (entry) => {
  const { item, available, worn, trying } = entry
  if (trying) return '试穿中 · 再点取消'
  if (worn) return '使用中'
  if (available) return '已拥有 · 点击穿戴'
  if (item.slot === 'badge') return '学科制霸成就解锁'
  if (item.slot === 'bg') return '集满本科 6 件解锁'
  return `${item.price} 金币 · 点击试穿`
}

const onPick = (item) => {
  emit('pick', item.slot, item)
}
</script>

<style scoped>
.ssp {
  margin: 0 24rpx 24rpx;
}
.ssp-head {
  padding: 8rpx 8rpx 16rpx;
}
.ssp-title {
  display: block;
  font-size: 32rpx;
  font-weight: bold;
  color: #2b2f36;
}
.ssp-sub {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: #8a9099;
}
.ssp-card {
  background: #ffffff;
  border-radius: 28rpx;
  border: 2rpx solid #eef0f3;
  padding: 24rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(31, 35, 41, 0.05);
}
.ssp-card-head {
  display: flex;
  align-items: center;
}
.ssp-icon {
  font-size: 44rpx;
  margin-right: 16rpx;
}
.ssp-heading {
  flex: 1;
  min-width: 0;
}
.ssp-name {
  display: block;
  font-size: 28rpx;
  font-weight: bold;
  color: #2b2f36;
}
.ssp-reward {
  display: block;
  margin-top: 6rpx;
  font-size: 21rpx;
  line-height: 1.5;
  color: #9aa0a6;
}
.ssp-count {
  margin-left: 12rpx;
  font-size: 30rpx;
  font-weight: bold;
  color: #b6bcc6;
}
.ssp-progress {
  height: 10rpx;
  border-radius: 999rpx;
  background: #f1f3f6;
  margin: 18rpx 0 20rpx;
  overflow: hidden;
}
.ssp-progress-fill {
  height: 100%;
  border-radius: 999rpx;
  transition: width 0.25s ease;
}
.ssp-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}
.ssp-piece {
  box-sizing: border-box;
  width: calc((100% - 28rpx) / 3);
  border: 2rpx solid #eef0f3;
  border-radius: 18rpx;
  padding: 14rpx;
  background: #fbfbfc;
}
.ssp-piece.is-trying {
  border-color: #6b7280;
  border-style: dashed;
}
.ssp-piece.is-locked {
  opacity: 0.78;
}
.ssp-piece-top {
  display: flex;
  align-items: center;
}
.ssp-swatch {
  width: 36rpx;
  height: 36rpx;
  border-radius: 10rpx;
  margin-right: 10rpx;
  flex-shrink: 0;
  background-size: cover;
  background-position: center;
  border: 1rpx solid rgba(0, 0, 0, 0.06);
}
.ssp-thumb {
  width: 36rpx;
  height: 36rpx;
  border-radius: 10rpx;
  margin-right: 10rpx;
  flex-shrink: 0;
  background: #f7f5ee;
}
.ssp-piece-name {
  flex: 1;
  min-width: 0;
  font-size: 22rpx;
  font-weight: 600;
  color: #3a3f47;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ssp-piece-state {
  display: block;
  margin-top: 10rpx;
  font-size: 20rpx;
  line-height: 1.4;
  color: #9aa0a6;
}
.ssp-piece.is-worn .ssp-piece-state {
  color: #2b2f36;
  font-weight: bold;
}
/* QA-B14-02：375 档把状态与奖励说明抬到至少 11px；430 保持原字号 */
@media screen and (max-width: 400px) {
  .ssp-reward,
  .ssp-piece-state {
    font-size: 22rpx;
  }
}
</style>
