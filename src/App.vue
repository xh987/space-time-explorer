<script>
import { initCloudSync } from './utils/cloudSync'

export default {
  onLaunch() {
    console.log('App Launch')
    // 云服务：恢复上次登录（本机保存的是派生密钥），并按需静默同步一次
    initCloudSync()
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

/* H5 竖屏锁定：横屏时旋转回竖屏 */
/* #ifdef H5 */
@media screen and (orientation: landscape) and (max-width: 900px) {
  html {
    transform: rotate(90deg);
    transform-origin: 0 0;
    width: 100vh;
    height: 100vw;
    overflow-x: hidden;
    position: absolute;
    top: 0;
    left: 100vh;
  }
  body {
    width: 100vh;
    height: 100vw;
    overflow: hidden;
  }
}
/* #endif */
</style>
