/**
 * 跨平台登录适配器
 * 根据运行平台自动选择对应的登录方案
 */

// #ifdef MP-WEIXIN
import { doWxLogin, getOpenId, syncToCloud, syncFromCloud } from './wxLogin'
// #endif

// #ifdef APP-PLUS
import { doAppLogin, getCurrentUser, isLoggedIn, updateUserInfo, logout } from './appAuth'
// #endif

/**
 * 执行登录（自动适配平台）
 */
export async function doLogin() {
  // #ifdef MP-WEIXIN
  return doWxLogin()
  // #endif

  // #ifdef APP-PLUS
  return doAppLogin()
  // #endif

  // #ifndef MP-WEIXIN || APP-PLUS
  return { success: false, message: '当前平台不支持登录' }
  // #endif
}

/**
 * 获取当前用户（自动适配平台）
 */
export function getUser() {
  // #ifdef MP-WEIXIN
  // 微信小程序从 storage 读取
  try {
    const { storage } = require('./cloudbase')
    const userStr = storage.getItem('space_time_user')
    if (userStr) {
      return typeof userStr === 'string' ? JSON.parse(userStr) : userStr
    }
  } catch (e) {}
  return null
  // #endif

  // #ifdef APP-PLUS
  return getCurrentUser()
  // #endif

  // #ifndef MP-WEIXIN || APP-PLUS
  return null
  // #endif
}

/**
 * 检查登录状态
 */
export function checkLogin() {
  // #ifdef MP-WEIXIN
  try {
    const { storage } = require('./cloudbase')
    const userStr = storage.getItem('space_time_user')
    const user = userStr ? (typeof userStr === 'string' ? JSON.parse(userStr) : userStr) : null
    return user && user.userId
  } catch (e) {
    return false
  }
  // #endif

  // #ifdef APP-PLUS
  return isLoggedIn()
  // #endif

  // #ifndef MP-WEIXIN || APP-PLUS
  return false
  // #endif
}

/**
 * 同步用户数据到云端（仅小程序支持）
 */
export async function syncUserData(userData) {
  // #ifdef MP-WEIXIN
  try {
    const { getOpenId, syncToCloud } = require('./wxLogin')
    const { openId } = await getOpenId()
    if (openId) {
      return syncToCloud(openId, userData)
    }
  } catch (e) {
    console.warn('[AuthAdapter] 云端同步失败:', e)
  }
  // #endif

  // APP 端数据保存在本地，无需云端同步
  return false
}
