import { ref, computed } from 'vue'

/**
 * 导航栏高度组合式函数
 * 统一获取状态栏高度和计算导航栏占位高度
 */
export function useNavBar() {
  const statusBarHeight = ref(0)
  try {
    const systemInfo = uni.getSystemInfoSync()
    statusBarHeight.value = systemInfo.statusBarHeight || 0
  } catch (e) {
    statusBarHeight.value = 0
  }
  const navBarPlaceholderHeight = computed(() => statusBarHeight.value + 44)

  return { statusBarHeight, navBarPlaceholderHeight }
}
