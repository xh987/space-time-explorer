# 时空印记 · space-time-explorer

初中学科知识问答 / 闯关应用。前端是 uni-app（Vue 3），主产物为 H5；Android 端用 Capacitor 8.6.3 把 H5 套进 WebView 分发。题库、知识卡、剧情引子、伙伴配置等文本内容可以通过内容包热更，代码与新增资源类型必须重新发 APK。

当前版本：**2.1.3**（versionCode `2013`，内容版本 `contentVersion 2026120116`）。

## 项目是什么

- **答题与闯关**：首页主按钮「继续」直达下一关；首页「今日任务」一行四格（复习 / 闯关或答题 / 喂饼干 / 出游），全册通关后第一格才从「闯关」切回「答题」，并可设 10/15/20/30 题的每日目标。
- **学习闭环**：错题本、薄弱点重练、间隔重复复习队列（每日 20 题上限）、知识图鉴、历史时间轴、剧情引子、学情报告、学习伙伴与装扮。
- **题库规模**：5 学科 25 册 12,604 题（`npm run check-quiz` 实测：25 册 / 12,604 题 / 0 问题）。
- **分发形态**：Android APK（侧载）+ H5；应用内更新走 HTTPS 更新站，内容包与 APK 都按 sha256 强校验。

## 当前版本

2.1.3 / versionCode 2013 在三处发布相关文件里保持一致，内容版本另由更新清单标识：

| 位置 | 字段 | 当前值 | 作用 |
| --- | --- | --- | --- |
| `package.json` | `version` | `2.1.3` | 构建期由 `vite.config.js` 注入 `__APP_VERSION__` |
| `src/manifest.json` | `versionName` / `versionCode` | `2.1.3` / `2013` | uni-app 应用版本 |
| `android/app/build.gradle` | `versionCode` / `versionName` | `2013` / `"2.1.3"` | Android 安装包真实版本，决定能否覆盖升级 |
| `updates/version.json` | `contentVersion` | `2026120116` | 内容版本，与设备本地值比较，更大才下载 |
| `updates/version.json` | `apkVersion` / `apkVersionName` | `2013` / `2.1.3` | 线上 APK 版本，高于本机才提示更新 |

`updates/version.json` 同时记录当前产物：内容包 `content/content-pack-2026120116.zip`（3,266,747 字节，约 3.27 MB）、APK `apk/spacetime-2.1.3-2013.apk`（14,126,119 字节，约 14.13 MB），发布时间 `2026-12-03T17:45:58+08:00`。

> 仓库里不提交 APK 与内容包 zip（见 `.gitignore`），`updates/apk/` 只保留说明，`updates/content/` 只保留示例源文件；实际产物发布到更新站。

## 技术栈与运行要求

| 项 | 现状 |
| --- | --- |
| 前端框架 | uni-app `3.0.0-4010520240507001`（Vue `^3.4.21`），Vite `^5.2.8`，Pinia `^2.1.7` + `pinia-plugin-persistedstate`，SCSS |
| 应用外壳 | Capacitor `^8.6.3`（`@capacitor/core` / `cli` / `android`，另有 `app` `^8.1.2`、`filesystem` `^8.1.6`、`share` `^8.0.3`） |
| Android 包名 | `com.spacetime.imprint` |
| Android SDK | minSdk **24**，compileSdk / targetSdk **36**（`android/variables.gradle`） |
| Android 构建链 | AGP `8.13.0`，Gradle `8.14.3`（wrapper），Java 21（`android/app/capacitor.build.gradle`） |
| 主要产物 | `dist/build/h5`（Capacitor `webDir`），再同步进 `android/app/src/main/assets/public` |
| Node | 未在 `package.json` 声明 `engines`；按 Vite 5 的要求使用 Node 18 及以上 |

常用构建命令：

```bash
npm install

npm run dev:h5     # 开发：先重建题库分片，再起 uni H5（脚本固定 DEV_PORT=5273）
npm run build:h5   # 构建：check-quiz → 重建题库分片 → uni build → 附加 PWA 外壳
npm run cap:sync   # 把 H5 产物同步进 Android 工程（不要直接用 npx cap sync）
```

Android 工程用 `android/` 下的 Gradle wrapper 构建；release 需要本地签名材料，见「已知限制」。

## 目录结构

```text
.
├── src/                     # uni-app 前端源码
│   ├── pages/               # 主包页面：首页、个人、时间轴、事件详情、地理探索、更新页
│   ├── packageQuiz/         # 分包：答题、闯关地图、图鉴、伙伴、错题/薄弱点、学情报告等
│   ├── components/          # 公共组件（含 PartnerAvatar / PartnerFigure / CompanionStage）
│   ├── composables/         # 组合式函数
│   ├── stores/              # Pinia store
│   ├── utils/               # 复习队列、每日计划、智能推荐、更新检查、路径解析等
│   ├── data/                # 题库与剧情引子源 JSON（25 册）
│   ├── static/              # 运行时内容与资源（见下）
│   └── App.vue / main.js / manifest.json / pages.json
├── scripts/                 # 题库体检、分片构建、Capacitor 同步、内容发布等脚本
├── updates/                 # 应用内更新站样板：version.json、README、content/、apk/
├── android/                 # Capacitor Android 工程（app/、gradle wrapper 等）
├── reports/                 # 开发报告；reports/dev/ 含交接归档
├── cloudfunctions/          # 微信小程序云函数遗留（login、validateData），2.x 主链路不走
├── deploy-kit/              # 线上校验脚本（verify-online.mjs）
├── index.html               # H5 入口
├── vite.config.js           # Vite / uni 配置（含 chunk 命名与版本注入）
├── capacitor.config.json    # Capacitor 配置（appId、webDir）
└── package.json
```

`src/static/` 下与内容热更直接相关的目录：`quiz/`（题库分片与册索引，生成物）、`config/`（先修、关卡补充、伙伴形象开关与主题映射）、`cards/`（知识卡）、`story-intros/`（剧情引子）、`search/`（知识点索引）、`partner/`（旧分层 15 槽素材）、`partner-art/`（AI 整套立绘）、`audio/`、`images/`、`geo-map/`、`icons/`、`media/` 等。

## 常用脚本

| 命令 | 做什么 | 怎么跑 |
| --- | --- | --- |
| `npm run check-quiz` | 题库体检，只读 `src/data/*.json`（以 `src/packageQuiz/quizKit/quiz-book-map.json` 登记的册为准）：id 唯一与格式、选择题 `answer` 与 `answerText`/`options[answer]` 一致、选项不重复、判断题布尔、填空题非空、每题至少一个真知识点标签、每个 book+lesson 至少 3 题、题干与选项完全重复、每册每课在 `data/` 与 `static/` 两份引子里都有条目。阻断项非 0 退出，`build:h5` 用 `&&` 串在构建前 | `npm run check-quiz` |
| `npm run cap:sync` | 先执行 `npx cap sync android`，把 `dist/build/h5` 同步进 `android/app/src/main/assets/public`；再剔除 `.gz/.br` 预压缩副本（否则 AAPT2 报 `Duplicate resources`）和 PWA 外壳（`sw.js`、`manifest.webmanifest`、`static/pwa`） | `npm run build:h5 && npm run cap:sync` |
| `npm run publish:content` | 发布内容包：重建题库分片（`--no-build` 可跳过）→ 与基线 `.local/content-baseline/` 逐文件比对 sha256 → 按站点 `static/` 结构打增量 zip 到 `updates/content/` → 按实际 zip 重算 sha256/size 并把 `version.json` 的 `contentVersion` 加 1 → 刷新基线 | `npm run publish:content -- --notes "修正历史七上 12 道题"`；常用参数 `--dry-run`、`--full`、`--notes "..."`、`--apk <path>` |

`check-quiz` 的引子字段（`open` / 3 条 `clues` / `close`）缺失只提醒、不阻断，属于存量内容待补。

## 内容与热更规则

**可热更（只发内容包，不动 APK）**

- 文本白名单：`quiz/*.json`、`config/*.json`、`cards/*.json`、`story-intros/*.json`、`search/*.json`。`quiz/` 只收明文分片与索引（不含 `.gz/.br`）；`config/` 下除脚本生成的 `image-overrides.json` 外全部可热更。
- 图片与音频不入 zip 原样：由 `scripts/publish-content.mjs` 转成 base64 写入 `config/image-overrides.json` / `config/audio-overrides.json`。图片目录白名单为 `geo-map/`、`media/`、`partner-art/`、`images/history/`、`icons/`，音频为 `audio/`；且只累积「自当前 APK 构建后改过」的资源。
- 所以：改文案、题库、卡片、引子、已有图片/音频，可以热更。

**必须发 APK**

- `src/**` 下的 JS/Vue/CSS、页面与路由、组件、工具函数及业务逻辑；`src/manifest.json`、Capacitor 配置、原生插件、权限、启动图/图标。
- `versionCode` / `versionName`、包名与签名。
- 新增静态资源目录、新的文件扩展名（不在上面的图片/音频白名单里），以及与原生桥接相关的接口变更（如 `src/utils/appUpdate/native.js`）。

**内容包限制**

| 限制项 | 值 |
| --- | --- |
| zip 条目数 | ≤ 20,000（原生 `MAX_UNZIP_ENTRIES`） |
| 解压后总量 | ≤ 1 GB |
| 单次下载 | ≤ 512 MB |
| `version.json` | ≤ 2 MB |
| 上传目录 zip 总数 | ≤ 3 个，超出被平台预检拒绝（`SOURCE_ARTIFACT_PRECHECK_FAILED`） |
| 当前内容包 | 93 个 zip 条目（含目录条目；实际文件 88 个），约 3.27 MB |

- zip 根目录必须与站点 `static/` 对齐，顶层直接是 `quiz/`、`config/`、`cards/`、`story-intros/`、`search/`，不能多包一层父目录。
- 内容包安装时整体替换内容目录、只保留当前版本，缺失文件回落到 APK 内置 `static/`。两次 APK 发版之间连续发多次内容，下一次建议用 `--full`，避免设备回落到更旧的内置资源。
- `updates/content/` 只保留当前包，旧包移到 `.local/content-archive/`，否则会触发「最多 3 个 zip」的预检。

## 版本与发布

- **远端 tag 最新到 `v1.7.9`，2.x 没有 tag**。本仓库 2.0.4→2.1.3 的改动被压缩成一个提交，所以 **2.1.3 的身份由 `updates/version.json` 和交接归档共同标识，不能靠 tag 或提交历史定位**。
- 更新站地址：`https://37n1yjvb8jqzwjmdt3p.traesite.cn/`，配置在 `src/utils/appUpdate/config.js` 的 `UPDATE_BASE_URL`（必须 HTTPS）。App 启动后静默读取站点根目录的 `version.json`，只做内容包更新；`apkVersion` 高于本机时才提示安装 APK。
- 发布流程：改内容 → `npm run publish:content` → 把 `updates/` 部署到更新站 → 用浏览器确认 `version.json` 可访问。`version.json` 里的 `sha256`/`size` 由脚本按实际文件重算，不要手改；否则下载校验会失败。
- 当前更新说明（`version.json` 的 `notes`）：首页今日任务第一格闯关化、主按钮「继续」直达下一关、伙伴新藏品庆祝特效与音效、智能推荐重做（1–3 条）、形象保持旧分层星芽（`layered`）。

详细的逐版本时间线与每版取舍，见交接归档。

## 已知限制

1. **无法从干净克隆打出签名 APK**：`android/keystore.properties` 与 `*.keystore` 都被 `.gitignore` 排除；`android/app/build.gradle` 在找不到 `keystore.properties` 时签名配置为空。归档记载 keystore 实际位于本仓库之外的 `../space-time-explorer-uniapp/space-time.keystore`（另有备份与别名记录），未随仓库分发。不要更换签名证书、不要改 `applicationId`、不要让 `versionCode` 回退，否则无法覆盖安装、旧数据不继承。
2. **干净克隆首跑 `publish:content` 会发全量包**：增量基线 `.local/content-baseline/` 在已 gitignore 的 `.local/` 下，不在仓库里；没有基线时脚本按全量打包。
3. **2.0.4→2.1.3 的历史无法用 git 复验**：仓库历史被压成一个提交（`ba999d8`，2026-12-15），没有对应的 2.x tag 与中间提交。
4. **iOS 未构建**：仓库只有 `android/`，没有 iOS 工程；当前分发是 Android APK + H5。
5. **小程序端未构建/未验证**：`src/manifest.json` 里保留了 `mp-weixin` 的 appid，但 2.x 未构建、未验证；`cloudfunctions/` 与 `src/utils/wxLogin.js` 属于小程序遗留路径。
6. **云同步不是当前主路径**：可靠主路径是本地导出 JSON；线上云数据库的当前状态在归档中标注「未确认」，不要把云备份当作防篡改存档。

## 交接归档

[`reports/dev/项目交接归档_2.0.4-2.1.3.md`](reports/dev/项目交接归档_2.0.4-2.1.3.md) 是 2.0.4 → 2.1.3 的事实来源，包含版本时间线、每版做了什么与为什么、可热更边界、关键文件索引、坑清单和遗留待办。**详细版本时间线以归档为准**；本 README 只做入口性概述。归档中标注「未确认」的事项（例如 2.0.4/2.0.5/2.0.6 的精确 contentVersion、2.0.5 的具体修复内容、线上云库当前状态）本文不作为确定事实陈述。

## 不要手改的生成物

- `src/static/quiz/`：由 `scripts/build-quiz-assets.mjs` 从 `src/data/*.json` 生成；`src/packageQuiz/quizData/*.js` 由父项目的 `scripts/json_to_js.py` 生成（本仓库不含该脚本）。要改题库，改 `src/data/*.json` 后重新生成。
- `android/app/src/main/assets/public/`：`npm run cap:sync` 的产物，更新走脚本而不是手改。
- `dist/`、`node_modules/`、`.local/`：构建或本地状态，不提交。

图片路径统一走 `src/utils/questionConfig.js` 的 `getImageUrl()` / `getBundledImageUrl()`，不要直接写相对 `static/` 路径——uni-app 的 `<image>` 会在嵌套页面按路由解析，导致 404。
