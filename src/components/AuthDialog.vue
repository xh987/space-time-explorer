<template>
  <view class="auth-dialog" v-if="visible" @tap.stop :style="{ zIndex: Z_INDEX.AUTH_DIALOG }">
    <view class="dialog-mask" @tap="close"></view>
    <view class="dialog-content">
      <text class="dialog-title">👤 登录</text>
      <text class="dialog-desc">登录后可同步数据到云端</text>

      <!-- #ifdef MP-WEIXIN -->
      <button class="btn-wechat" :loading="loading" :disabled="loading" @tap="onWechatLogin">
        <text class="btn-icon">📱</text>
        {{ loading ? '登录中...' : '微信一键登录' }}
      </button>
      <!-- #endif -->

      <!-- #ifdef H5 -->
      <button v-if="wechatH5Available" class="btn-wechat" @tap="onWechatLoginH5">
        <text class="btn-icon">📱</text>
        微信授权登录
      </button>
      <!-- #endif -->

      <button class="btn-skip" @tap="close">暂不登录</button>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { wxMiniLogin, loginWithWechatCode, getWechatAuthUrl, isLoggedIn, isWechatH5Available } from '../utils/wechatAuth'
import { Z_INDEX } from '../utils/constants'

const props = defineProps({
  visible: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'login-success'])

const loading = ref(false)
const wechatH5Available = ref(false)

// #ifdef H5
wechatH5Available.value = isWechatH5Available()
// #endif

const close = () => { emit('close') }

const onWechatLogin = async () => {
  if (loading.value) return
  loading.value = true
  try {
    // #ifdef MP-WEIXIN
    const userProfile = await new Promise((resolve, reject) => {
      uni.getUserProfile({
        desc: '用于完善用户资料',
        success: (res) => resolve(res.userInfo),
        fail: (err) => reject(err)
      })
    })
    const loginRes = await wxMiniLogin()
    if (loginRes.success) {
      const result = await loginWithWechatCode(loginRes.code, userProfile)
      if (result.success) {
        emit('login-success', result.user)
        close()
      } else {
        uni.showToast({ title: result.message || '登录失败', icon: 'none' })
      }
    }
    // #endif
  } catch (err) {
    console.error('微信登录失败:', err)
    uni.showToast({ title: err.errMsg || '登录已取消', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const onWechatLoginH5 = () => {
  const authUrl = getWechatAuthUrl()
  window.location.href = authUrl
}
</script>

<style scoped>
.auth-dialog { position: fixed; top: 0; left: 0; right: 0; bottom: 0; }
.dialog-mask { position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); }
.dialog-content {
  position: absolute; top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  width: 560rpx; background: white; border-radius: 24rpx;
  padding: 40rpx 32rpx; text-align: center;
}
.dialog-title { font-size: 24rpx; font-weight: bold; color: #333; margin-bottom: 12rpx; display: block; }
.dialog-desc { font-size: 14rpx; color: #999; margin-bottom: 32rpx; display: block; }
.btn-wechat {
  display: flex; align-items: center; justify-content: center; gap: 8rpx;
  width: 100%; padding: 20rpx; background: #07c160; color: white;
  border-radius: 24rpx; font-size: 16rpx; font-weight: bold; border: none; margin-bottom: 16rpx;
}
.btn-icon { font-size: 20rpx; }
.btn-skip {
  width: 100%; padding: 16rpx; background: transparent; color: #999;
  border-radius: 24rpx; font-size: 14rpx; border: none;
}
</style>
