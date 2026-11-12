<template>
  <view class="nav-bar" :style="navBarStyle">
    <view class="nav-content">
      <view v-if="showBack" class="nav-back" @tap="handleBack">
        <text class="back-icon" :style="backIconStyle">←</text>
      </view>
      <view v-else class="nav-placeholder"></view>
      <text class="nav-title" :style="titleStyle">{{ title }}</text>
      <view class="nav-placeholder"></view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  title: {
    type: String,
    default: ''
  },
  showBack: {
    type: Boolean,
    default: true
  },
  bgColor: {
    type: String,
    default: 'var(--c-surface)'
  },
  textColor: {
    type: String,
    default: 'var(--c-ink)'
  },
  boxShadow: {
    type: Boolean,
    default: false
  },
  borderBottom: {
    type: String,
    default: 'none'
  },
  customStyle: {
    type: Object,
    default: () => ({})
  }
})

const emit = defineEmits(['back'])

const statusBarHeight = ref(0)
try {
  const systemInfo = uni.getSystemInfoSync()
  statusBarHeight.value = systemInfo.statusBarHeight || 0
} catch (e) {
  statusBarHeight.value = 0
}

const navBarStyle = computed(() => {
  return {
    paddingTop: statusBarHeight.value + 'px',
    height: (statusBarHeight.value + 44) + 'px',
    background: props.bgColor,
    boxShadow: props.boxShadow ? '0 2px 8px rgba(0, 0, 0, 0.1)' : 'none',
    borderBottom: props.borderBottom,
    ...props.customStyle
  }
})

const backIconStyle = computed(() => {
  return {
    color: props.textColor
  }
})

const titleStyle = computed(() => {
  return {
    color: props.textColor
  }
})

const handleBack = () => {
  emit('back')
}
</script>

<style lang="scss" scoped>
.nav-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  box-sizing: border-box;
}

.nav-content {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 $sp-12;
}

.nav-back {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.back-icon {
  font-size: $fs-20;
  font-weight: bold;
}

.nav-title {
  font-size: $fs-16;
  font-weight: bold;
  flex: 1;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin: 0 $sp-8;
}

.nav-placeholder {
  width: 44px;
}
</style>
