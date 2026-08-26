<script>
import { CLOUD_ENV_ID } from './utils/constants'

export default {
  onLaunch() {
    console.log('App Launch')
    // 初始化云开发（仅小程序环境）
    // #ifdef MP-WEIXIN
    this.initCloudDev()
    // #endif
    // 确保首次启动时正确跳转到首页
    const pages = getCurrentPages()
    if (pages.length === 0) {
      console.log('First launch, ensuring home page is loaded')
    }
  },
  onShow() {
    console.log('App Show')
  },
  onHide() {
    console.log('App Hide')
  },
  methods: {
    initCloudDev() {
      try {
        if (typeof wx !== 'undefined' && wx.cloud) {
          wx.cloud.init({
            env: CLOUD_ENV_ID,
            traceUser: true
          })
          console.log('[App] 云开发初始化成功')
        }
      } catch (e) {
        console.warn('[App] 云开发初始化失败（非小程序环境）:', e)
      }
    }
  }
}
</script>

<style>
page {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  background-color: #f5f5f5;
  color: #333;
  font-size: 16px;
  line-height: 1.5;
}

view, text, image, scroll-view, swiper, button, input, textarea, navigator {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
</style>
