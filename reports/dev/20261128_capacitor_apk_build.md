# Capacitor 套壳 APK 构建记录（2026-11-28）

范围：`wt-dev` / `develop`。未碰 `master` 与稳定线；未发版、未打 tag。

## 1. 三处改造

| 项 | 文件 | 做法 |
|---|---|---|
| 导出改用原生文件 + 分享 | `src/utils/dataManager.js`、`src/pages/profile/profile.vue` | `exportToFile` 改为 async；Capacitor 内用 Filesystem 写 `Directory.External`，再调 Share 系统分享；用户取消分享不算失败；普通 PWA 仍走 Blob 下载 |
| 返回键 | `src/utils/nativeShell.js`、`src/main.js` | 仅 H5 构建加载；Capacitor 内监听 `backButton`，可后退则 `history.back()`，根页面 `App.exitApp()`；桥接晚注入时最多轮询 3 秒 |
| 关闭 SW 注册 | `index.html` | SW 注册前判断 Capacitor（`window.Capacitor` 或 `https://localhost` 无端口），命中则不注册；PWA 行为不变 |

## 2. 工程与环境

| 项 | 结果 |
|---|---|
| Capacitor | 8.6.3，`capacitor.config.json`：appId `com.spacetime.imprint`、webDir `dist/build/h5` |
| 插件 | @capacitor/app 8.1.2、@capacitor/filesystem 8.1.6、@capacitor/share 8.0.3 |
| 安卓工程 | `android/`，compileSdk/targetSdk 36，minSdk 24，versionCode 1800、versionName 1.8.0-dev.1 |
| 启动资源 | 五档图标替换为应用图标；启动背景改品牌色 `#5A67D8` + 应用图标；删除模板自适应图标与默认启动图 |
| 同步脚本 | `npm run cap:sync` 调 `scripts/cap-sync.mjs`：cap sync 后剔除 222 个 `.gz/.br`（否则 AAPT2 报 Duplicate resources） |
| 本机架构 | Intel x86_64，macOS 26.6.2 |
| Android Studio | 2026.2.2.11 已装（universal 包，含 x86_64）；内置 JBR 为 Java 25，不用于 Gradle |
| JDK | Temurin 21.0.13.1（cask 安装需 sudo，实际从安装包解出到 `~/Library/Java/JavaVirtualMachines/temurin-21.jdk`） |
| Android SDK | `~/Library/Android/sdk`：platform-tools、platforms;android-36、build-tools;36.0.0，许可已接受 |
| Gradle | 8.14.3（官方包校验 sha256 通过；官方源下载多次中断，最终从腾讯镜像取得同一包） |
| 首次构建 | `./gradlew assembleDebug` 成功，用时 53 秒（依赖下载约 2 分半） |

## 3. 产物

`android/app/build/outputs/apk/debug/app-debug.apk`，16 MB

| 项 | 值 |
|---|---|
| 包名 | com.spacetime.imprint |
| 版本 | 1.8.0-dev.1（1800） |
| minSdk / targetSdk | 24 / 36 |
| 签名 | Android Debug（非发布证书） |
| 资产 | 含 `assets/public/index.html`、`sw.js`（不注册）、三插件已注册 |

## 4. 真机验证

`adb devices` 无设备，以下全部**未实测**：

| 项 | 状态 |
|---|---|
| 能否安装 | 未实测（无设备） |
| 首屏是否正常 | 未实测 |
| IndexedDB 实际可存多少 | 未实测 |
| 强杀进程后存档是否还在 | 未实测 |
| 覆盖安装是否保数据 | 未实测（需再出高 versionCode 包） |

装机命令：

```bash
~/Library/Android/sdk/platform-tools/adb install -r android/app/build/outputs/apk/debug/app-debug.apk
~/Library/Android/sdk/platform-tools/adb logcat | grep -iE "capacitor|chromium|console"
```

## 5. 风险与待办

| 项 | 说明 |
|---|---|
| 启动顶层 await | H5 产物 target es2022，依赖较新的系统 WebView；老 WebView 可能白屏，需真机首启确认 |
| 调试签名 | 当前为 debug 包；发布需自有 keystore（稳定线 `证书备份/`） |
| 覆盖安装 | 包名/签名不变、versionCode 递增才保数据；需实测 |
| 释放存储 | 导出文件落在应用外部目录，卸载即清；导入仍为粘贴 JSON |
