/**
 * cloudClient.js — WorkBuddy 云服务客户端（全局唯一实例）
 *
 * SDK：npm 包 @tencent-ai/workbuddy-cloud-sdk（@dev 渠道）。
 * Auth / Database / Storage / LLM 四个模块共用这一个实例。
 * 登录成功后，请求层会自动附带会话，数据库请求无需手动传 token。
 *
 * 平台差异（uni-app 条件编译）：
 * - H5/APP：createWorkBuddyCloud + oauthRelayBaseUrl（网页 OAuth 登录）
 * - 小程序：createMiniProgramWorkBuddyCloud + wx 注入（wx.login 一键登录）
 *
 * 注意：小程序端 SDK 源码内置于 src/utils/cloudsdk/（miniprogram.cjs +
 * chunk-YTD42NT4.cjs，拷自 node_modules/@tencent-ai/workbuddy-cloud-sdk/lib/）。
 * 原因：uni-app 小程序构建会把 node_modules 的 ESM 子路径导出外部化，
 * 导致产物中 SDK 函数为 undefined、app 启动即崩溃，故改用项目内相对
 * 路径 import 确保 rollup 必定打包。SDK 升级时需重新拷贝这两个文件。
 */

import { CLOUD_CONFIG } from './cloudConfig'

// #ifdef MP-WEIXIN
import { createMiniProgramWorkBuddyCloud } from './cloudsdk/miniprogram.cjs'
import { createDiagnosticWx } from './workbuddy-cloud-diagnostics'

let cloud = null
try {
  cloud = createMiniProgramWorkBuddyCloud({
    endpoint: CLOUD_CONFIG.endpoint,
    publishableKey: CLOUD_CONFIG.publishableKey,
    wx: createDiagnosticWx(wx)
  })
} catch (e) {
  // 初始化失败不能拖垮整个 app：cloudSync 的 ensureCloud() 会提示用户
  console.error('[CloudClient] 小程序云服务初始化失败:', e)
  cloud = null
}

export { cloud }
// #endif

// #ifndef MP-WEIXIN
import { createWorkBuddyCloud } from '@tencent-ai/workbuddy-cloud-sdk'

export const cloud = createWorkBuddyCloud({
  endpoint: CLOUD_CONFIG.endpoint,
  oauthRelayBaseUrl: CLOUD_CONFIG.oauthRelayBaseUrl,
  publishableKey: CLOUD_CONFIG.publishableKey
})
// #endif

export default cloud
