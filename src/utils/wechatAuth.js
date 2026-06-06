// 微信登录适配 - uni-app 版本
const storage = {
  getItem(key) {
    try { return uni.getStorageSync(key) || null } catch (e) { return null }
  },
  setItem(key, value) {
    try { uni.setStorageSync(key, value) } catch (e) {}
  },
  removeItem(key) {
    try { uni.removeStorageSync(key) } catch (e) {}
  }
}

const WX_CONFIG = {
  appId: '',
  scope: 'snsapi_userinfo'
}

// 小程序端微信登录
export function wxMiniLogin() {
  return new Promise((resolve, reject) => {
    // #ifdef MP-WEIXIN
    uni.login({
      provider: 'weixin',
      success: (loginRes) => {
        console.log('wx.login success:', loginRes.code)
        // 用 code 换取 openid（需要云函数支持）
        resolve({ success: true, code: loginRes.code })
      },
      fail: (err) => {
        console.error('wx.login fail:', err)
        reject({ success: false, message: '微信登录失败' })
      }
    })
    // #endif

    // #ifndef MP-WEIXIN
    reject({ success: false, message: '仅支持微信小程序登录' })
    // #endif
  })
}

// 生成微信授权URL（H5端）
export function getWechatAuthUrl() {
  const state = generateState()
  storage.setItem('wx_auth_state', state)
  const redirectUri = encodeURIComponent(window.location.href)
  return `https://open.weixin.qq.com/connect/oauth2/authorize?appid=${WX_CONFIG.appId}&redirect_uri=${redirectUri}&response_type=code&scope=${WX_CONFIG.scope}&state=${state}#wechat_redirect`
}

function generateState() {
  return Math.random().toString(36).substring(2, 15)
}

// 检查是否从微信授权回调回来
export function checkWechatCallback() {
  // #ifdef H5
  try {
    const urlParams = new URLSearchParams(window.location.search)
    const code = urlParams.get('code')
    const state = urlParams.get('state')
    const savedState = storage.getItem('wx_auth_state')

    if (code && state && state === savedState) {
      storage.removeItem('wx_auth_state')
      window.history.replaceState({}, document.title, window.location.pathname)
      return { code, isCallback: true }
    }
  } catch (e) {}
  // #endif

  return { code: null, isCallback: false }
}

// 用code登录
export async function loginWithWechatCode(code) {
  try {
    // 模拟返回
    const mockOpenid = 'wx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 8)
    const userInfo = {
      userId: mockOpenid,
      nickname: '微信用户' + Math.floor(Math.random() * 10000),
      avatar: '',
      isWechat: true,
      loginAt: Date.now()
    }
    saveLoginState(userInfo)
    return { success: true, user: userInfo }
  } catch (e) {
    return { success: false, message: '登录失败：' + e.message }
  }
}

function saveLoginState(userInfo) {
  storage.setItem('space_time_user', JSON.stringify(userInfo))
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

// 退出登录
export function logout() {
  storage.removeItem('space_time_user')
}

// 判断是否在微信浏览器中
export function isWechatBrowser() {
  // #ifdef H5
  return /MicroMessenger/i.test(navigator.userAgent)
  // #endif
  // #ifndef H5
  return false
  // #endif
}
