<script>
import { initCloudSync } from './utils/cloudSync'
import { consumeStorageDamageNotice } from './utils/dataManager'
import { preloadChapterConfig } from './utils/chapterConfigRuntime'
import { applyTheme } from './utils/theme'
import { useUserStore } from './stores/user'
import { useGameStore } from './stores'
import { initMetrics, onAppShow, onAppHide } from './utils/metrics'
import { recordEvent } from './utils/eventLog'
import { initUploadQueue, onAppForeground, onAppBackground, applyReportSwitch } from './utils/uploadQueue'
import { isReportEnabled } from './utils/collectionConfig'
import { touchTrial } from './utils/trial'
import { initLocalDayClock, onLocalDayChange, checkLocalDayChange } from './utils/dayRollover'
// #ifdef H5
import { prefetchLastBook } from './packageQuiz/quizKit/quizAssetLoader'
// #endif

// 设置内开关：默认开启，无告知弹窗；任意页面 uni.$emit('ste:report-settings') 打开
function showReportSettings() {
  const enabled = isReportEnabled()
  uni.showModal({
    title: '学习数据上报',
    content: '按天汇总答题数与学习时长，写入本应用的统计数据表。不含姓名、笔记与题目原文。',
    confirmText: enabled ? '关闭上报' : '开启上报',
    cancelText: '取消',
    success: (res) => {
      if (!res.confirm) return
      const next = !enabled
      applyReportSwitch(next)
      uni.showToast({ title: next ? '已开启上报' : '已关闭上报', icon: 'none' })
    }
  })
}

export default {
  onLaunch() {
    console.log('App Launch')
    // 跨天刷新：本地 0 点定时触发 + 回到前台补判，避免整夜挂着不重启时次数不重置
    initLocalDayClock()
    onLocalDayChange(({ today }) => {
      try {
        useUserStore().settleCompanion(today)
      } catch (e) {
        console.warn('[companion] day settle skipped:', e)
      }
      try {
        uni.$emit('ste:day-change', { today })
      } catch (e) { /* 事件广播失败不影响启动 */ }
    })
    // 试用计数：启动记一次使用日（只有新的自然日才 +1）
    touchTrial()
    // 外观档位：与存档对齐（首帧前已按 localStorage 上过一次色）
    try {
      applyTheme(useUserStore().themeMode)
    } catch (e) {
      applyTheme('system')
    }
    // 已购整套下架退款：4 套按原价一次性退回，静默、幂等
    try {
      useUserStore().refundLegacyCompanionOutfits()
    } catch (e) {
      console.warn('[companion] outfit refund skipped:', e)
    }
    // 已购立绘下架兜底：一次性返还，无 UI、无请求；正常账号不触发
    try {
      useUserStore().refundDelistedIllustration()
    } catch (e) {
      console.warn('[companion] illustration refund skipped:', e)
    }
    // 云服务：恢复上次登录（本机保存的是派生密钥），并按需静默同步一次
    initCloudSync()
    // 存档损坏：本次启动只提示一次，说明原文已旁路备份、不会被空档覆盖
    const damage = consumeStorageDamageNotice()
    if (damage) {
      setTimeout(() => {
        uni.showModal({
          title: '本机存档损坏',
          content: `检测到本地存档无法读取，原始内容已备份到本机（${damage.backupKey}），本次不会覆盖它。请到「个人页 → 数据备份」尝试恢复。`,
          showCancel: false
        })
      }, 0)
    }
    // #ifdef H5
    // 首屏渲染后再预取「最近打开的册」，进关不等网络；失败静默，不影响启动
    prefetchLastBook()
    // #endif
    // 关卡名/单元组为答题链路数据，启动后异步预取，首屏不依赖
    preloadChapterConfig()
    // 最小验证埋点：旧存档回算近似日数据（标派生），新数据由前台计时与答题计数累加
    try {
      initMetrics(useGameStore())
    } catch (e) {
      console.warn('[metrics] init failed:', e)
    }
    // 增量上报队列：仅初始化与生命周期挂载；开关关闭时只停不发
    try {
      initUploadQueue({ store: useGameStore(), userStore: useUserStore(), appVersion: __APP_VERSION__ })
    } catch (e) {
      console.warn('[upload] init failed:', e)
    }
    // 上报开关：默认开启、静默；设置内的关闭出口走全局事件
    try {
      uni.$on('ste:report-settings', showReportSettings)
    } catch (e) {
      /* 事件挂载失败不影响启动 */
    }
    // 确保首次启动时正确跳转到首页
    const pages = getCurrentPages()
    if (pages.length === 0) {
      console.log('First launch, ensuring home page is loaded')
    }
  },
  onShow() {
    console.log('App Show')
    // 挂起期间定时器可能被冻结：回到前台先补一次跨天判定
    checkLocalDayChange()
    // 跨天后回到前台也算一个新的使用日
    touchTrial()
    onAppShow()
    recordEvent('app', 'show')
    onAppForeground()
  },
  onHide() {
    console.log('App Hide')
    onAppHide()
    recordEvent('app', 'hide')
    onAppBackground()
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
