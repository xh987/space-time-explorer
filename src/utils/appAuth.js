/**
 * APP 端用户认证模块
 * 使用本地存储实现用户系统，无需微信登录
 */

import { storage } from './cloudbase'

const USER_KEY = 'app_user_info'
const DEVICE_ID_KEY = 'app_device_id'

/**
 * 生成设备唯一ID
 */
function getDeviceId() {
  let deviceId = storage.getItem(DEVICE_ID_KEY)
  if (!deviceId) {
    deviceId = 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)
    storage.setItem(DEVICE_ID_KEY, JSON.stringify(deviceId))
  }
  return typeof deviceId === 'string' ? deviceId.replace(/"/g, '') : deviceId
}

/**
 * 创建本地用户
 * @param {Object} profile - 用户填写的信息
 */
export function createLocalUser(profile = {}) {
  const userInfo = {
    userId: getDeviceId(),
    nickname: profile.nickname || '学习者',
    avatar: profile.avatar || '',
    grade: profile.grade || '',
    isLocalUser: true,
    createdAt: Date.now(),
    loginAt: Date.now()
  }
  storage.setItem(USER_KEY, JSON.stringify(userInfo))
  return userInfo
}

/**
 * 获取当前用户
 */
export function getCurrentUser() {
  try {
    const userStr = storage.getItem(USER_KEY)
    if (userStr) {
      const user = typeof userStr === 'string' ? JSON.parse(userStr) : userStr
      return user
    }
    return null
  } catch (e) {
    return null
  }
}

/**
 * 判断是否已登录
 */
export function isLoggedIn() {
  const user = getCurrentUser()
  return user && user.userId
}

/**
 * 更新用户信息
 */
export function updateUserInfo(updates) {
  const user = getCurrentUser()
  if (!user) return null
  const updated = { ...user, ...updates, updatedAt: Date.now() }
  storage.setItem(USER_KEY, JSON.stringify(updated))
  return updated
}

/**
 * 退出登录
 */
export function logout() {
  storage.removeItem(USER_KEY)
}

/**
 * 执行登录流程（APP端）
 * 如果已有用户直接返回，否则创建默认用户
 */
export function doAppLogin() {
  const existingUser = getCurrentUser()
  if (existingUser) {
    return {
      success: true,
      user: existingUser,
      isLoggedIn: true
    }
  }

  // 首次使用，创建默认用户
  const newUser = createLocalUser()
  return {
    success: true,
    user: newUser,
    isLoggedIn: true,
    isNewUser: true
  }
}
