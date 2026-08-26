/**
 * 微信登录模块（云开发版）
 * 处理微信小程序登录、用户信息获取和云数据库同步
 */

import { CLOUD_ENV_ID } from './constants'
let db = null
let cloudInited = false

/**
 * 初始化云开发环境
 */
export function initCloud() {
  if (cloudInited) return
  try {
    // 直接使用全局 wx 对象，不通过 uni-app 模块
    if (wx && wx.cloud) {
      wx.cloud.init({
        env: CLOUD_ENV_ID,
        traceUser: true
      })
      db = wx.cloud.database()
      cloudInited = true
      console.log('[Cloud] 云开发初始化成功')
    } else {
      console.warn('[Cloud] 当前环境不支持云开发')
    }
  } catch (e) {
    console.error('[Cloud] 云开发初始化失败:', e)
  }
}

/**
 * 通过云函数获取 openId
 */
export async function getOpenId() {
  try {
    if (!wx || !wx.cloud) {
      throw new Error('云开发未初始化')
    }
    const res = await new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'login',
        success: resolve,
        fail: reject
      })
    })
    return res.result
  } catch (e) {
    console.error('[Cloud] 获取openId失败:', e)
    return null
  }
}

/**
 * 同步用户数据到云数据库
 * @param {string} openId - 用户openid
 * @param {Object} userData - 用户游戏数据
 */
export async function syncToCloud(openId, userData) {
  if (!openId) {
    console.warn('[CloudSync] 缺少openId，无法同步')
    return false
  }
  try {
    if (!wx || !wx.cloud) {
      console.warn('[CloudSync] 云开发不可用')
      return false
    }
    if (!db) {
      db = wx.cloud.database()
    }

    const dataToSave = {
      _id: 'user_' + openId,
      openId: openId,
      ...userData,
      _cloudUpdatedAt: Date.now()
    }

    await new Promise((resolve, reject) => {
      db.collection('users').doc('user_' + openId).set({
        data: dataToSave,
        success: resolve,
        fail: reject
      })
    })

    console.log('[CloudSync] 数据已同步到云数据库')
    return true
  } catch (e) {
    console.error('[CloudSync] 同步失败:', e)
    return false
  }
}

/**
 * 从云数据库同步用户数据
 * @param {string} openId - 用户openid
 */
export async function syncFromCloud(openId) {
  if (!openId) return null
  try {
    if (!wx || !wx.cloud) return null
    if (!db) {
      db = wx.cloud.database()
    }

    const res = await new Promise((resolve, reject) => {
      db.collection('users').doc('user_' + openId).get({
        success: resolve,
        fail: reject
      })
    })
    if (res.data) {
      console.log('[CloudSync] 从云数据库获取数据成功')
      return res.data
    }
    return null
  } catch (e) {
    console.log('[CloudSync] 云端无该用户数据或获取失败')
    return null
  }
}

/**
 * 执行完整的登录流程（云开发版）
 * @returns {Promise<Object>} 登录结果
 */
export async function doWxLogin() {
  try {
    // 0. 确保云开发已初始化
    initCloud()

    // 1. 通过云函数获取 openId
    const cloudResult = await getOpenId()
    if (!cloudResult || !cloudResult.openId) {
      throw new Error('获取openId失败，请确认云函数login已部署')
    }
    const openId = cloudResult.openId

    return {
      success: true,
      openId: openId,
      userInfo: null,
      isLoggedIn: true
    }
  } catch (e) {
    console.error('[WxLogin] 登录失败:', e)
    return {
      success: false,
      error: e.message
    }
  }
}
