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
import { isStandaloneMode } from './utils/standalone'
import { ensureLocalBackup } from './utils/localBackup'
import { sfx } from './utils/sfx'
import { scheduleUpdateCheck } from './utils/appUpdate/updater'
// #ifdef H5
import { prefetchLastBook } from './packageQuiz/quizKit/quizAssetLoader'
import { preloadXingya3D } from './v3/preload.js'
// #endif

const STANDALONE = isStandaloneMode()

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
    // 每日一题：答完最后一题后进程被杀，冷启动补发基础奖励（账本去重）
    useGameStore().flushPendingDailyReward().catch(() => {})
    // 外观档位：与存档对齐（首帧前已按 localStorage 上过一次色）
    try {
      applyTheme(useUserStore().themeMode)
    } catch (e) {
      applyTheme('system')
    }
    // 旧服装配饰下架退款：先读原始存档迁移一次，避免后续装扮归一化过滤旧件时丢退款；
    // 老存档首次进入给汇总提示，新用户/已迁移账号不触发
    try {
      const legacy = useUserStore().refundLegacyWardrobeItems()
      if (legacy && legacy.migrated) {
        const removedIds = new Set([
          ...(Array.isArray(legacy.removedOwned) ? legacy.removedOwned : []),
          ...(Array.isArray(legacy.clearedSlots) ? legacy.clearedSlots.map((entry) => entry && entry.id).filter(Boolean) : [])
        ])
        const refunded = Number(legacy.refunded) || 0
        setTimeout(() => {
          uni.showModal({
            title: '旧件下架',
            content: `旧件下架，已返还 ${refunded} 金币。已移除 ${removedIds.size} 件旧件并清空对应穿戴。`,
            showCancel: false,
            confirmText: '知道了'
          })
        }, 0)
      }
    } catch (e) {
      console.warn('[companion] legacy wardrobe refund skipped:', e)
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
    // 2.1.6 默认穿戴清理：旧档未拥有却被默认穿上的层持久清掉（保留 owned 与已购件），静默幂等
    try {
      useUserStore().cleanLegacyDefaultWear()
    } catch (e) {
      console.warn('[companion] default wear cleanup skipped:', e)
    }
    // 云服务：单机模式完全不初始化同步；否则恢复上次登录并按需静默同步一次
    if (STANDALONE) {
      // 单机：每天首次启动留一份本机四层快照，个人页「本机备份」始终可用
      try { ensureLocalBackup() } catch (e) { console.warn('[backup] local snapshot skipped:', e) }
    } else {
      initCloudSync()
    }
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
    // 3D 资源预热：three 场景模块 + GLB + UV 蒙版，进伙伴页/试穿页不再先闪旧图
    preloadXingya3D()
    // #endif
    // 应用内更新：内容包静默更新；APK 有更高版本才提示。原生壳之外自动跳过
    scheduleUpdateCheck()
    // 关卡名/单元组为答题链路数据，启动后异步预取，首屏不依赖
    preloadChapterConfig()
    // 最小验证埋点：旧存档回算近似日数据（标派生），新数据由前台计时与答题计数累加
    try {
      initMetrics(useGameStore(), useUserStore())
    } catch (e) {
      console.warn('[metrics] init failed:', e)
    }
    // 增量上报队列：单机模式不初始化、不上报；否则仅初始化与生命周期挂载
    if (!STANDALONE) {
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
    }
    // 确保首次启动时正确跳转到首页
    const pages = getCurrentPages()
    if (pages.length === 0) {
      console.log('First launch, ensuring home page is loaded')
    }
  },
  onShow() {
    console.log('App Show')
    // 小程序/App 端回前台：从暂停位置续播 BGM（H5 由 sfx 内部的 visibilitychange 兜底，重复调用幂等）
    sfx.onForeground()
    // 挂起期间定时器可能被冻结：回到前台先补一次跨天判定
    checkLocalDayChange()
    // 跨天后回到前台也算一个新的使用日
    touchTrial()
    onAppShow()
    recordEvent('app', 'show')
    if (!STANDALONE) onAppForeground()
  },
  onHide() {
    console.log('App Hide')
    // 小程序/App 端切后台：立即收掉 BGM 与音效，不在后台残留声音
    sfx.onBackground()
    onAppHide()
    recordEvent('app', 'hide')
    if (!STANDALONE) onAppBackground()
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
  -webkit-mask-image: var(--icon-chapter, url('./static/icons/icon-chapter.svg'));
  mask-image: var(--icon-chapter, url('./static/icons/icon-chapter.svg'));
}
.icon-level {
  -webkit-mask-image: var(--icon-level, url('./static/icons/icon-level.svg'));
  mask-image: var(--icon-level, url('./static/icons/icon-level.svg'));
}
.icon-atlas {
  -webkit-mask-image: var(--icon-atlas, url('./static/icons/icon-atlas.svg'));
  mask-image: var(--icon-atlas, url('./static/icons/icon-atlas.svg'));
}
.icon-lock {
  -webkit-mask-image: var(--icon-lock, url('./static/icons/icon-lock.svg'));
  mask-image: var(--icon-lock, url('./static/icons/icon-lock.svg'));
}
.icon-star {
  -webkit-mask-image: var(--icon-star, url('./static/icons/icon-star.svg'));
  mask-image: var(--icon-star, url('./static/icons/icon-star.svg'));
}
.icon-timer {
  -webkit-mask-image: var(--icon-timer, url('./static/icons/icon-timer.svg'));
  mask-image: var(--icon-timer, url('./static/icons/icon-timer.svg'));
}
.icon-coin {
  -webkit-mask-image: var(--icon-coin, url('./static/icons/icon-coin.svg'));
  mask-image: var(--icon-coin, url('./static/icons/icon-coin.svg'));
}
.icon-exp {
  -webkit-mask-image: var(--icon-exp, url('./static/icons/icon-exp.svg'));
  mask-image: var(--icon-exp, url('./static/icons/icon-exp.svg'));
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

/* QA-B13-01：详情/商店弹层遮罩 z-index 高于 uni 默认 toast(999)，统一抬到弹层之上。
   H5 的 icon:'none' toast 实际渲染为 .uni-sample-toast（内层 fixed，z-index:999），
   带图标 toast 为 .uni-toast，容器为 uni-toast，三者一并提升。 */
.uni-toast,
.uni-sample-toast,
.uni-simple-toast__text,
uni-toast {
  z-index: 3000 !important;
}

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
