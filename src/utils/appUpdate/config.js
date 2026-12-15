/**
 * 应用内更新配置 —— 更新源地址只在这里改一处。
 *
 * 站点目录约定：
 *   <UPDATE_BASE_URL>/version.json
 *   <UPDATE_BASE_URL>/content/content-pack-example.zip
 *   <UPDATE_BASE_URL>/apk/spacetime-<versionName>-<versionCode>.apk
 *
 * version.json 里的包地址可以是相对路径（相对 UPDATE_BASE_URL），也可以是绝对 https 地址。
 * 必须使用 HTTPS：Android 9+ 默认禁止明文 HTTP，原生下载也不会为更新单独放开 cleartext。
 */
export const UPDATE_BASE_URL = 'https://37n1yjvb8jqzwjmdt3p.traesite.cn/'

// 版本清单文件名（相对 UPDATE_BASE_URL）
export const UPDATE_MANIFEST_FILE = 'version.json'

// 用户选择「跳过此版本」后记录 apkVersion，避免每次启动重复提示
export const SKIP_APK_VERSION_KEY = 'ste_update_skip_apk_version'

// 自动检查延迟：首屏与题库预取先跑，避免和启动流量抢带宽
export const AUTO_CHECK_DELAY_MS = 4000
