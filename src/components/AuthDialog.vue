<template>
  <view class="auth-dialog" v-if="visible" @tap.stop>
    <view class="dialog-mask" @tap="close"></view>
    <view class="dialog-content">
      <text class="dialog-title">👤 登录</text>
      <text class="dialog-desc">登录后可同步数据到云端</text>

      <!-- #ifdef MP-WEIXIN -->
      <button class="btn-wechat" open-type="getUserInfo" @getuserinfo="onWechatLogin">
        <text class="btn-icon">📱</text>
        微信一键登录
      </button>
      <!-- #endif -->

      <!-- #ifdef H5 -->
      <button class="btn-wechat" @tap="onWechatLoginH5">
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
import { wxMiniLogin, loginWithWechatCode, getWechatAuthUrl, isLoggedIn } from '../utils/wechatAuth'

const props = defineProps({
  visible: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'login-success'])

const close = () => { emit('close') }

const onWechatLogin = async (e) => {
  try {
    const loginRes = await wxMiniLogin()
    if (loginRes.success) {
      const result = await loginWithWechatCode(loginRes.code)
      if (result.success) {
        emit('login-success', result.user)
        close()
      } else {
        uni.showToast({ title: result.message || '登录失败', icon: 'none' })
      }
    }
  } catch (err) {
    uni.showToast({ title: '登录失败', icon: 'none' })
  }
}

const onWechatLoginH5 = () => {
  const authUrl = getWechatAuthUrl()
  window.location.href = authUrl
}
</script>

<style scoped>
.auth-dialog { position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 9999; }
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
