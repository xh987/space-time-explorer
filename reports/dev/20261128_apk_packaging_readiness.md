# APK 打包准备状态（2026-11-28）

范围：`wt-dev` / `develop`。未碰 `master` 与稳定线；未发版、未打 tag。
结论：**本机当前无法直接产出 APK**；App 资源与配置已准备到「只差一个打包动作」。

---

## 1. P1 事务性复核（本轮重跑）

命令：`node .local/sqlite-p1-test.mjs`（Node 26 `node:sqlite`，与网页端同一 seed、同一组操作）

| 检查项 | 结果 |
|---|---|
| 写入后指纹 | `8d9f3ce9:287939` |
| 重开后指纹 | `8d9f3ce9:287939`，一致 |
| 事务中途失败回滚 | 指纹回到 `8d9f3ce9:287939`，一致 |
| 未提交事务被强杀（关连接再开） | 指纹回到 `8d9f3ce9:287939`，一致 |
| 与 H5 IndexedDB 指纹比较 | `sameAsH5: true` |
| 总判定 | `ok: true` |

重开后的计数（与 H5 同一口径）：

| 项 | 值 |
|---|---|
| 解锁关卡 `level_unlock` | 122 |
| 关卡进度 `level_progress` | 82 |
| 题目统计 `question_stats` | 3005 |
| 错题队列 `wrong_queue` | 101 |
| 掌握题目 `masteredQuestionIds` | 50 |
| 答题流水 `answer_log` | 55 |
| 金币 / 经验 | 110 / 50 |

事务边界：每次 `writeLayer` 一个 `begin → 写层快照 + 派生行 + 流水 → commit`；任一步失败 `rollback`。开启 `journal_mode=WAL`、`synchronous=FULL`、`busy_timeout=5000`。

---

## 2. 本轮对 App 资源/配置的改动

| 项 | 状态 |
|---|---|
| 包名 | `src/manifest.json` → `app-plus.distribute.android.packagename = com.spacetime.imprint`（占位） |
| 应用图标 | 新增 `src/static/app-icons/android-{48,72,96,144,192}.png`（由 PWA `icon-512.png` 等比缩放） |
| 图标配置 | `app-plus.distribute.icons.android` 的 mdpi/hdpi/xhdpi/xxhdpi/xxxhdpi |
| 版本 | `versionName 1.8.0-dev.1`、`versionCode 1800`（未改） |
| App 资源产物 | `npm run build:app-android` 通过 → `dist/build/app/`（含 SQLite 事务调用、无 IndexedDB 引用、图标已随包） |
| 产物 manifest 核对 | `plus.distribute.google.packagename = com.spacetime.imprint`；`plus.distribute.icons.android` 五档齐全 |

---

## 3. 环境核实结果

| 依赖 | 结果 |
|---|---|
| HBuilderX | **未安装**（`/Applications` 与用户目录均无） |
| DCloud 账号 / 登录态 | **无法确认**（无 HBuilderX，无法读取登录态） |
| Java / JDK | **未安装**（`java -version` 报 Unable to locate a Java Runtime） |
| Gradle | **未安装** |
| Android SDK / adb / sdkmanager | **未安装**，`ANDROID_HOME` / `ANDROID_SDK_ROOT` 均为空 |
| Node / npm | v26.8.2 / 11.19.1（仅用于前端构建，不能出 APK） |

签名证书（仅稳定线工作区存在，未复制、未读取明文）：

| 文件 | 情况 |
|---|---|
| `space-time-explorer-uniapp/证书备份/space-time.keystore` | 存在，2750 B，JKS 类型 |
| `space-time-explorer-uniapp/证书备份/spacetime证书密码.txt` | 存在，516 B；含「别名 / 密码」字段说明 |

`证书备份/` 内是否别名与密码齐全：**字段在，值未核验**（无 Java/keytool，无法在不读明文的前提下校验）。打包前需由持证人确认。

---

## 4. 只差的一个打包动作

推荐路径：**HBuilderX 云打包**（不需要本机 Android SDK/Gradle）。

需要安装 / 由谁做：

1. 安装 HBuilderX（App 开发版）：由使用者本人安装。
2. 登录 DCloud 账号：由使用者本人登录（账号密码不在仓库）。
3. 用 HBuilderX 打开本项目根目录，导入 `dist/build/app`（或直接打开工程后「发行 → 原生App-云打包」）。
4. 证书：发行时选择「使用自有证书」，keystore 指向 `证书备份/space-time.keystore`，别名与密码由持证人现场填写；**不要把密码写进 `manifest.json` 或仓库**。
5. 包名：确认显示 `com.spacetime.imprint`；版本名 `1.8.0-dev.1`、版本号 `1800`。
6. 打包类型选「正式包」，等待云端产出 APK 并下载安装。

若改走离线打包：另需 JDK 17、Android SDK（platform 33+ / build-tools）、Gradle，以及 HBuilderX 的 Android 离线打包 SDK；由使用者或运维安装。

---

## 5. 仍未实测 / 风险

| 项 | 说明 |
|---|---|
| 真机 `plus.sqlite` | 未实测；SQL 语义已用桌面 SQLite 验证，API 行为需装机后首启确认 |
| 首帧同步缓存 | 未实测；逻辑未变，风险低 |
| 3000+ 行 diff 写入耗时 | 未实测；分片 120 行，装机后看首屏答题是否卡顿 |
| 缓存丢失后的回灌 | 未做（P2）；SQLite 有数据但 plus.storage 为空时不会自动回灌 |
| 覆盖安装保数据 | 未实测；需同包名同签名，装新包后逐项比对 |
