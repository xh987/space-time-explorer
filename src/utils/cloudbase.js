// uni-app 存储适配
const storage = {
  getItem(key) {
    try {
      return uni.getStorageSync(key) || null
    } catch (e) {
      return null
    }
  },
  setItem(key, value) {
    try {
      uni.setStorageSync(key, value)
    } catch (e) {
      console.error('Storage setItem failed:', e)
    }
  },
  removeItem(key) {
    try {
      uni.removeStorageSync(key)
    } catch (e) {
      console.error('Storage removeItem failed:', e)
    }
  }
}

export { storage }
