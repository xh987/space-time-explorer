<template>
  <view class="empty-state-card" :class="{ compact }">
    <view v-if="image" class="empty-state-art">
      <image class="empty-state-art-img" :src="image" mode="widthFix"></image>
    </view>
    <view v-else class="empty-state-icon" :class="iconClass">
      <text v-if="!iconClass" class="empty-state-emoji">{{ emoji }}</text>
    </view>
    <text class="empty-state-title">{{ title }}</text>
    <text v-if="desc" class="empty-state-desc">{{ desc }}</text>
    <view v-if="actionText" class="empty-state-action" @tap="onAction">
      <text class="empty-state-action-text">{{ actionText }}</text>
    </view>
  </view>
</template>

<script setup>
const props = defineProps({
  // 语义图标名：chapter / level / atlas / lock / star / timer / coin / exp
  icon: { type: String, default: '' },
  // 空态允许保留 emoji（庆祝/空态场景）
  emoji: { type: String, default: '📭' },
  // 空态插画绝对路径（如 /static/art/empty/xxx.webp）；有值时替代图标
  image: { type: String, default: '' },
  title: { type: String, default: '暂无内容' },
  desc: { type: String, default: '' },
  actionText: { type: String, default: '' },
  compact: { type: Boolean, default: false }
})

const emit = defineEmits(['action'])

const iconClass = props.icon ? `app-icon icon-${props.icon}` : ''
const onAction = () => emit('action')
</script>

<style scoped>
.empty-state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px 20px;
  border-radius: 12px;
  background: var(--c-surface-2);
  text-align: center;
}

.empty-state-card.compact {
  padding: 20px 16px;
}

.empty-state-icon {
  width: 72px;
  height: 72px;
  color: var(--c-ink-4);
  margin-bottom: 12px;
}

.empty-state-art {
  width: 100%;
  max-width: 640rpx;
  margin-bottom: 16px;
}

.empty-state-art-img {
  width: 100%;
  display: block;
}

.empty-state-card.compact .empty-state-art {
  max-width: 420rpx;
  margin-bottom: 10px;
}

.empty-state-emoji {
  font-size: 64px;
  line-height: 72px;
  display: block;
  text-align: center;
}

.empty-state-title {
  font-size: 16px;
  font-weight: bold;
  color: var(--c-ink);
  display: block;
}

.empty-state-desc {
  margin-top: 8px;
  font-size: 14px;
  color: var(--c-ink-3);
  line-height: 1.6;
  display: block;
}

.empty-state-action {
  margin-top: 20px;
  height: 44px;
  padding: 0 24px;
  border-radius: 999px;
  background: var(--c-brand);
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-state-action-text {
  font-size: 16px;
  font-weight: bold;
  color: #FFFFFF;
  white-space: nowrap;
}
</style>
