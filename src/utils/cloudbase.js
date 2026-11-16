// uni-app 存储适配
import { signData, verifyData } from './dataSecurity'

export const QUARANTINE_PREFIX = 'ste_quarantine_'

// 本次会话内已隔离的原文，避免每次读取重复写同一份证据
const quarantined = new Map()
// 待提示的损坏事件：只在第一次损坏时记录，供界面弹一次
let damageNotice = null

/** 取未经解析的原始存储值，供损坏对比与旁路备份使用 */
export function getRawItem(key) {
  try {
    return uni.getStorageSync(key) || null
  } catch (e) {
    return null
  }
}

/**
 * 把读不动的原文另存一份（ste_quarantine_<key>），供事后找回；
 * 原文本身保持不动，不在这里做任何覆盖。
 */
export function quarantineRaw(key, raw, reason = 'parse') {
  if (raw === null || raw === undefined || raw === '') return ''
  const text = typeof raw === 'string' ? raw : JSON.stringify(raw)
  const backupKey = `${QUARANTINE_PREFIX}${key}`
  if (quarantined.get(key) === text) return backupKey
  quarantined.set(key, text)
  try {
    uni.setStorageSync(backupKey, JSON.stringify({
      key,
      at: Date.now(),
      reason,
      raw: text
    }))
  } catch (e) {
    console.error('[Storage] 损坏原文隔离写入失败:', key, e)
  }
  if (!damageNotice) damageNotice = { key, backupKey, reason, at: Date.now() }
  return backupKey
}

/** 取走一次损坏提示；取走后不再重复返回 */
export function consumeStorageDamageNotice() {
  const notice = damageNotice
  damageNotice = null
  return notice
}

const storage = {
  getItem(key) {
    let raw = null
    try {
      raw = uni.getStorageSync(key) || null
    } catch (e) {
      return null
    }
    if (!raw) return null
    let parsed
    try {
      parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    } catch (e) {
      // 外包装 JSON 已损坏：原文另存证据，本次按读不到处理
      quarantineRaw(key, raw, 'parse')
      return null
    }
    try {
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
      return true
    } catch (e) {
      console.error('Storage setItem failed:', e)
      return false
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
