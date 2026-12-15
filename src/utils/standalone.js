/**
 * standalone.js — 单机模式开关
 *
 * 默认单机（true）：不初始化云同步、不上报学习数据、不启用 7 天试用门禁，
 * 个人页隐藏登录 / 账号同步 / 退出登录入口。内容全部在包内，断网 / 云端停服均可长期使用。
 *
 * 需要恢复云端能力时，把 STANDALONE_MODE 改为 false 重新构建即可；
 * 也可以构建时传 VITE_STANDALONE_MODE=false（如 `VITE_STANDALONE_MODE=false npm run build:h5`），
 * 无需改代码即可产出「迁移版」APK。其余模块只通过 isStandaloneMode() 读取，
 * 不落存储、不改既有存储键。
 */
const ENV_MODE = typeof import.meta !== 'undefined' && import.meta.env
  ? import.meta.env.VITE_STANDALONE_MODE
  : undefined

export const STANDALONE_MODE = ENV_MODE === undefined || ENV_MODE === ''
  ? true
  : !(ENV_MODE === 'false' || ENV_MODE === '0')

export function isStandaloneMode() {
  return STANDALONE_MODE === true
}
