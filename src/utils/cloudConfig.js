/**
 * cloudConfig.js — WorkBuddy 云服务公共配置
 *
 * 以下三个值来自云服务激活时返回的 publicConfig，是唯一可以进入前端代码的配置：
 *   - endpoint        数据平面地址（必传）
 *   - oauthRelayBaseUrl OAuth Relay 地址（网页端微信登录必传）
 *   - publishableKey  应用标识（不含权限，服务端按 Origin 校验）
 *
 * 注意：应用重新发布到新域名后，endpoint 可能变化，需同步更新此处。
 */

export const CLOUD_CONFIG = {
  endpoint: 'https://spacetime-imprint.app.workbuddy.host',
  oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey: 'wbpk_nfGTdHVKi6DFOH1qDxvGOC_H6GKBjRGFCt3zClPXVln9NhmdGc7owm6'
}
