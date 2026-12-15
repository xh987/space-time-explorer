/**
 * Capacitor 同步：把 dist/build/h5 拷进 android 工程，并剔除两类只属于 Web 端的文件：
 *
 * 1. .gz / .br 预压缩副本：只给 Web 服务器做传输优化；放进 Android assets 后，
 *    AAPT2 会把同名原文件与 .gz/.br 判为重复资源，导致 assembleDebug/Release 失败。
 * 2. PWA 外壳：sw.js、manifest.webmanifest 与 static/pwa 图标。原生壳内
 *    index.html 不会注册 SW（WebView 直接读本地资源），manifest/图标也不会被安装器使用。
 */
import { execSync } from 'node:child_process'
import { existsSync, readdirSync, rmSync, statSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'

const ASSETS = 'android/app/src/main/assets/public'

execSync('npx cap sync android', { stdio: 'inherit' })

let removed = 0
function prune(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) prune(full)
    else if (name.endsWith('.gz') || name.endsWith('.br')) {
      unlinkSync(full)
      removed += 1
    }
  }
}
prune(ASSETS)
console.log(`[cap-sync] 已剔除 ${removed} 个预压缩资源`)

// PWA 专用文件：H5 产物保留，原生 assets 里不再打包
const PWA_ONLY_FILES = ['sw.js', 'manifest.webmanifest']
const PWA_ONLY_DIRS = ['static/pwa']
let pwaRemoved = 0
for (const rel of PWA_ONLY_FILES) {
  const full = join(ASSETS, rel)
  if (existsSync(full)) {
    rmSync(full, { force: true })
    pwaRemoved += 1
  }
}
for (const rel of PWA_ONLY_DIRS) {
  const full = join(ASSETS, rel)
  if (existsSync(full)) {
    rmSync(full, { recursive: true, force: true })
    pwaRemoved += 1
  }
}
console.log(`[cap-sync] 已剔除 ${pwaRemoved} 个 PWA 外壳资源`)
