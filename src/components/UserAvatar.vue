<template>
  <view class="ua">
    <image v-if="src" class="ua-img" :src="src" mode="aspectFill" />
    <template v-else>
      <view class="ua-silhouette">
        <view class="ua-head"></view>
        <view class="ua-body"></view>
      </view>
      <text class="ua-initial" :style="{ fontSize: font + 'rpx' }">{{ initial }}</text>
    </template>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { useUserStore } from '../stores/user'
import { avatarSrc } from '../utils/avatarLibrary'

defineProps({
  font: { type: Number, default: 28 }
})

const userStore = useUserStore()
const src = computed(() => avatarSrc(userStore.avatar))
// 未设置头像时用昵称首字 + CSS 剪影，不请求任何图片
const initial = computed(() => {
  const name = String(userStore.nickname || '').trim()
  return name ? Array.from(name)[0] : '时'
})
</script>

<style lang="scss" scoped>
.ua {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ua-img { width: 100%; height: 100%; display: block; }
.ua-silhouette { position: absolute; left: 0; right: 0; bottom: 0; height: 64%; opacity: 0.26; }
.ua-head {
  position: absolute; top: 0; left: 50%; width: 34%; height: 36%;
  margin-left: -17%; border-radius: 50%; background: $c-white;
}
.ua-body {
  position: absolute; bottom: -8%; left: 50%; width: 68%; height: 56%;
  margin-left: -34%; border-radius: 50% 50% 0 0; background: $c-white;
}
.ua-initial {
  position: relative; z-index: 2;
  color: $c-white; font-weight: bold; line-height: 1;
  text-shadow: 0 2rpx 8rpx rgba(46, 42, 82, 0.35);
}
</style>
