<script>
import { initCloudSync } from './utils/cloudSync'
import { preloadChapterConfig } from './utils/chapterConfigRuntime'
import { applyTheme } from './utils/theme'
import { useUserStore } from './stores/user'
// #ifdef H5
import { prefetchLastBook } from './packageQuiz/quizKit/quizAssetLoader'
// #endif

export default {
  onLaunch() {
    console.log('App Launch')
    // 外观档位：与存档对齐（首帧前已按 localStorage 上过一次色）
    try {
      applyTheme(useUserStore().themeMode)
    } catch (e) {
      applyTheme('system')
    }
    // 云服务：恢复上次登录（本机保存的是派生密钥），并按需静默同步一次
    initCloudSync()
    // #ifdef H5
    // 首屏渲染后再预取「最近打开的册」，进关不等网络；失败静默，不影响启动
    prefetchLastBook()
    // #endif
    // 关卡名/单元组为答题链路数据，启动后异步预取，首屏不依赖
    preloadChapterConfig()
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

<style lang="scss">
@import './styles/theme.scss';

page {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  background-color: var(--c-page);
  color: var(--c-ink);
  font-size: 16px;
  line-height: 1.5;
}

view, text, image, scroll-view, swiper, button, input, textarea, navigator {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

/* 统一线性图标：24px 单色，颜色由 currentColor 继承。
   采用 mask + background-color 着色，SVG 源文件保持单色可复用。 */
.app-icon {
  display: inline-block;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  background-color: currentColor;
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  -webkit-mask-size: contain;
  mask-repeat: no-repeat;
  mask-position: center;
  mask-size: contain;
  vertical-align: middle;
}

.icon-chapter {
  -webkit-mask-image: url('./static/icons/icon-chapter.svg');
  mask-image: url('./static/icons/icon-chapter.svg');
}
.icon-level {
  -webkit-mask-image: url('./static/icons/icon-level.svg');
  mask-image: url('./static/icons/icon-level.svg');
}
.icon-atlas {
  -webkit-mask-image: url('./static/icons/icon-atlas.svg');
  mask-image: url('./static/icons/icon-atlas.svg');
}
.icon-lock {
  -webkit-mask-image: url('./static/icons/icon-lock.svg');
  mask-image: url('./static/icons/icon-lock.svg');
}
.icon-star {
  -webkit-mask-image: url('./static/icons/icon-star.svg');
  mask-image: url('./static/icons/icon-star.svg');
}
.icon-timer {
  -webkit-mask-image: url('./static/icons/icon-timer.svg');
  mask-image: url('./static/icons/icon-timer.svg');
}
.icon-coin {
  -webkit-mask-image: url('./static/icons/icon-coin.svg');
  mask-image: url('./static/icons/icon-coin.svg');
}
.icon-exp {
  -webkit-mask-image: url('./static/icons/icon-exp.svg');
  mask-image: url('./static/icons/icon-exp.svg');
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
