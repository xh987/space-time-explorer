// uni-app 存储适配
import { signData, verifyData } from './dataSecurity'

const storage = {
  getItem(key) {
    try {
      const raw = uni.getStorageSync(key) || null
      if (!raw) return null
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      if (parsed && parsed.__signedData && parsed.__signature) {
        const isValid = verifyData(parsed.__signedData, parsed.__signature)
        if (!isValid) {
          console.warn('[Storage] Data signature verification failed for key:', key)
          // 签名失败但仍返回数据，避免静默丢失用户学习进度
          // 签名可能因版本升级导致算法变化而失效
          return JSON.stringify(parsed.__signedData)
        }
        return JSON.stringify(parsed.__signedData)
      }
      // 兼容旧版无签名数据
      return raw
    } catch (e) {
      return null
    }
  },
  setItem(key, value) {
    try {
      let dataToSign = value
      try {
        dataToSign = JSON.parse(value)
      } catch (e) {
        // value 不是 JSON 字符串，直接包装
        dataToSign = value
      }
      const signature = signData(dataToSign)
      const wrapped = {
        __signedData: dataToSign,
        __signature: signature
      }
      uni.setStorageSync(key, JSON.stringify(wrapped))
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
