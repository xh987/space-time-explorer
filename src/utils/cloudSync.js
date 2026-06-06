import { storage } from './cloudbase'

const DATA_COLLECTION = 'user_game_data'

// 保存游戏数据到云端（uni-app 版本，使用云开发）
export async function saveGameData(data) {
  // uni-app 小程序端使用 uniCloud
  // #ifdef MP-WEIXIN
  try {
    const db = uniCloud.database()
    const user = getCurrentUser()
    if (!user || !user.userId) {
      return { success: false }
    }
    const res = await db.collection(DATA_COLLECTION).where({ userId: user.userId }).get()
    const dataToSave = { ...data, _localUpdatedAt: Date.now() }
    if (res.data && res.data.length > 0) {
      await db.collection(DATA_COLLECTION).doc(res.data[0]._id).update({
        data: dataToSave,
        updatedAt: Date.now()
      })
    } else {
      await db.collection(DATA_COLLECTION).add({
        userId: user.userId,
        data: dataToSave,
        updatedAt: Date.now()
      })
    }
    return { success: true }
  } catch (e) {
    console.warn('Save game data failed:', e)
    return { success: false }
  }
  // #endif

  // #ifndef MP-WEIXIN
  console.warn('Cloud sync only supported on WeChat Mini Program')
  return { success: false }
  // #endif
}

// 从云端加载游戏数据
export async function loadGameData() {
  // #ifdef MP-WEIXIN
  try {
    const db = uniCloud.database()
    const user = getCurrentUser()
    if (!user || !user.userId) return null

    const res = await db.collection(DATA_COLLECTION)
      .where({ userId: user.userId })
      .get()

    if (res.data && res.data.length > 0) {
      return {
        ...res.data[0].data,
        _cloudUpdatedAt: res.data[0].updatedAt
      }
    }
    return null
  } catch (e) {
    console.warn('Load game data failed:', e)
    return null
  }
  // #endif

  // #ifndef MP-WEIXIN
  return null
  // #endif
}

// 同步本地数据到云端
export async function syncDataToCloud(localData) {
  return await saveGameData(localData)
}

// 获取当前用户
export function getCurrentUser() {
  try {
    const userStr = storage.getItem('space_time_user')
    if (userStr) {
      return typeof userStr === 'string' ? JSON.parse(userStr) : userStr
    }
    return null
  } catch (e) {
    return null
  }
}

// 判断是否已登录
export function isLoggedIn() {
  const user = getCurrentUser()
  return user && user.userId
}
