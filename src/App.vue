<script>
import { initCloudSync } from './utils/cloudSync'
import { consumeStorageDamageNotice, getBackupReminderInfo, markBackupReminderShown } from './utils/dataManager'
import { preloadChapterConfig } from './utils/chapterConfigRuntime'
import { applyTheme } from './utils/theme'
import { useUserStore } from './stores/user'
import { useGameStore } from './stores'
import { initMetrics, onAppShow, onAppHide } from './utils/metrics'
import { recordEvent } from './utils/eventLog'
import { initUploadQueue, onAppForeground, onAppBackground } from './utils/uploadQueue'
import { touchTrial } from './utils/trial'
import { initLocalDayClock, onLocalDayChange, checkLocalDayChange } from './utils/dayRollover'
// #ifdef H5
import { prefetchLastBook } from './packageQuiz/quizKit/quizAssetLoader'
// #endif

// 设置内开关：手动备份模式下已暂停自动上报，入口只做说明
function showReportSettings() {
  uni.showModal({
    title: '学习数据上报',
    content: '当前为手动备份模式，学习数据不会再自动上报。若后续需要恢复上报，请联系管理员。',
    showCancel: false,
    confirmText: '知道了'
  })
}

// 备份提醒：一个月最多一次。新用户建档不足一个月不催；已有存档且超过一个月没备份才提示。
const BACKUP_REMIND_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000

function maybeRemindBackup() {
  const info = getBackupReminderInfo()
  const now = Date.now()
  if (!info.lastBackupAt && info.createdAt && now - info.createdAt < BACKUP_REMIND_INTERVAL_MS) return
  if (info.lastBackupAt && now - info.lastBackupAt < BACKUP_REMIND_INTERVAL_MS) return
  if (info.lastReminderAt && now - info.lastReminderAt < BACKUP_REMIND_INTERVAL_MS) return
  markBackupReminderShown()
  uni.showModal({
    title: '该备份了',
    content: '已超过一个月没有备份。换机、清缓存或卸载会丢档，请先导出备份或备份到云；日常不会自动同步。',
    confirmText: '去备份',
    cancelText: '稍后',
    success: (res) => {
      if (res.confirm) uni.switchTab({ url: '/pages/profile/profile' })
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
    // 每日一题：答完最后一题后进程被杀，冷启动补发基础奖励（账本去重）
    useGameStore().flushPendingDailyReward().catch(() => {})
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
    // 云服务：只恢复上次登录的本地会话；手动备份模式下不做任何启动云请求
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
    // 手动备份模式：一个月最多提醒一次，避免换机/清缓存前没有备份
    setTimeout(maybeRemindBackup, 2600)
    // 关卡名/单元组为答题链路数据，启动后异步预取，首屏不依赖
    preloadChapterConfig()
    // 最小验证埋点：旧存档回算近似日数据（标派生），新数据由前台计时与答题计数累加
    try {
      initMetrics(useGameStore(), useUserStore())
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

/* ===== 画布高度单位：1% 可视画布高 =====
   竖屏等于 1vh；手机横屏走旋转兜底，旋转后画布高 = 100vw，而 vh 仍按物理 390px 算，
   所以所有面板/图片/整页高度统一用 --vh1，避免横屏只剩竖屏 46% 的可用高度 */
:root {
  --vh1: 1vh;
}

/* ===== 平板 / 宽屏：限宽居中（仅 H5，手机端不生效） ===== */
/* #ifdef H5 */
/* 横屏且宽度 ≤900 的机型走下方的竖屏旋转兜底，不参与限宽，保持手机端原样 */
@media screen and (min-width: 600px) and (orientation: portrait), screen and (min-width: 901px) {
  :root {
    --app-col-max: 590px;
  }

  /* rpx 冻结在 375 基准，避免 768/820 下被放大到 2 倍 */
  html {
    font-size: 16px !important;
    overflow-x: hidden;
    /* 宽屏下隐藏滚动条占位，保证内容列与固定底栏左右对齐 */
    scrollbar-width: none;
  }
  html::-webkit-scrollbar,
  body::-webkit-scrollbar {
    width: 0;
    height: 0;
    display: none;
  }
  body {
    overflow-x: hidden;
  }

  /* 页面主体：统一列宽居中，两侧露出页面底色 */
  .home,
  .profile,
  .companion-page,
  .game,
  .result-page,
  .sprint-page,
  .collection-page,
  .event-detail-page,
  .page {
    max-width: var(--app-col-max);
    margin-left: auto;
    margin-right: auto;
  }

  /* 自带满幅底色的页面：底色保留满幅，只收内容 */
  .timeline-content,
  .geo-content,
  .select-content,
  .map-content {
    max-width: var(--app-col-max);
    margin-left: auto;
    margin-right: auto;
  }

  /* 吸底操作栏 / 伙伴坞：跟随列宽；顶部导航保持满幅，避免两侧出现白边 */
  .answer-footer,
  .action-primary-bar,
  .companion-dock {
    left: calc(50% - (var(--app-col-max) / 2)) !important;
    right: calc(50% - (var(--app-col-max) / 2)) !important;
  }

  /* 原生底栏：只收可见的 .uni-tabbar，外层保持透明满幅，
     避免 transform 改变内部 fixed 的包含块 */
  uni-tabbar .uni-tabbar {
    left: 50% !important;
    right: auto !important;
    width: var(--app-col-max);
    max-width: 100%;
    transform: translateX(-50%);
  }

  /* 半屏面板 / 弹层：宽度跟列宽，居中 */
  .card-sheet,
  .card-modal,
  .sheet,
  .note-sheet,
  .profile-editor,
  .title-sheet,
  .shop-layer {
    max-width: var(--app-col-max);
    margin-left: auto;
    margin-right: auto;
  }

  .popup-bottom {
    left: 50% !important;
    right: auto !important;
    width: var(--app-col-max);
    max-width: 100%;
    transform: translateX(-50%);
  }

  /* 伙伴页：右下浮钮与试穿浮条贴列边 */
  .partner-float {
    right: calc(50% - (var(--app-col-max) / 2) + 16px) !important;
  }
  .partner-trybar-fixed {
    max-width: calc(var(--app-col-max) - 32px) !important;
  }
}
/* #endif */

/* H5 竖屏锁定：横屏时旋转回竖屏 */
/* #ifdef H5 */
@media screen and (orientation: landscape) and (max-width: 900px) {
  /* 旋转后画布高 = 100vw：1% 画布高改按 1vw 折算，vh 类高度不再塌成 390px 的 1% */
  :root {
    --vh1: 1vw;
  }
  html {
    /* 旋转后视觉宽度 = 物理高度：按窄边冻结 rpx 基准，避免被放大 */
    font-size: 4.26667vh !important;
    transform: rotate(90deg);
    transform-origin: 0 0;
    width: 100vh;
    height: 100vw;
    overflow: hidden;
    /* 顺时针旋转 90° 后左上角平移到物理宽度处，整块画布才完整落在屏幕内 */
    position: absolute;
    top: 0;
    left: 100vw;
  }
  /* 旋转后的画布高 = 物理宽度；内容超出时由 body 承担纵向滚动 */
  body {
    width: 100vh;
    height: 100vw;
    overflow-x: hidden;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }
}
/* #endif */
</style>
