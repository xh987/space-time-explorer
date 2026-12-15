# updates/ — 应用内更新站点（内容包 + APK）

本目录是 App 内更新站点的样例结构。把 `updates/` 部署到 `src/utils/appUpdate/config.js` 的 `UPDATE_BASE_URL` 指向的 HTTPS 根目录后：

- App 启动后静默读取根目录的 `version.json`；
- `contentVersion` 比本机大时，下载 `packages.content.url` 指向的内容包；
- `apkVersion` 比本机 `versionCode` 大时，提示用户下载 `packages.apk.url` 指向的 APK。

> 内容包热更只适用于 Capacitor Android 壳。H5/PWA 不读 `version.json`，它走站点部署与 Service Worker；不要把内容包当成 H5 的更新方式。

当前发布基线（2026-12-15 核对）：

| 字段 | 当前值 |
|---|---|
| versionName / versionCode | 2.1.3 / 2013 |
| contentVersion | 2026121501 |
| 内容包 | `content/content-pack-2026121501.zip`，8 个条目，598,800 B（zip），sha256 `3b598f95…ece5` |
| APK | `apk/spacetime-2.1.3-2013.apk`，14,126,119 B，sha256 `1f72487b…b009` |

版本口径以 `reports/dev/20261215_版本规则说明.md` 为准；发布步骤见 `reports/dev/20261215_发布操作手册.md`。

## 1. 哪些内容可以热更

**可以只发内容包、不动 APK：**

- `quiz/*.json`：题库分片与册索引（不含 `manifest.json` 之外的 `.gz/.br`）；
- `config/*.json`：`prereq.json`、`chapter-extra.json`、`companion-style.json`、`companion-theme-map.json` 等；
- `cards/*.json`：知识卡正文；
- `story-intros/*.json`：剧情引子；
- `search/*.json`：知识索引（`kp-index.json`）；
- 白名单目录里的图片/音频：`geo-map/`、`media/`、`partner-art/`、`images/history/`、`icons/`、`audio/`。

图片和音频**不是**原样作为 zip 条目入包，而是由 `scripts/publish-content.mjs` 转成 base64，写入 `config/image-overrides.json` / `config/audio-overrides.json`。所以：

- 改白名单内已有图片/音频，可以随内容包热更；
- 新增目录、改扩展名、把资源放到白名单外，不会热更；必须改 `IMAGE_DIRS` / `AUDIO_DIR`，或发 APK；
- 媒体越多，覆盖清单 JSON 越大（base64 约比原文件大 1/3），但 zip 条目数不会按图片数量增长。

**必须发 APK：**

- `src/**` 下的 JS/Vue/CSS、页面与路由、组件、工具函数、业务逻辑；
- `src/manifest.json`、Capacitor 配置、原生插件、权限、启动图/图标；
- `versionCode` / `versionName`；
- 包名与签名；
- 不在上述白名单里的新静态资源目录、新文件扩展名；
- `src/utils/appUpdate/native.js` 这类与原生桥接的接口变更。

一句话：**改文案、题库、卡片、引子、已有图片/音频可以热更；改代码、加页面、加新资源类型必须发 APK。**

## 2. 发布内容包

确保 `.local/content-baseline/` 存在（首次见第 3 节）。在项目根目录：

```bash
# 只预览：不写 zip / version.json / 基线，也不会重建题库分片
npm run quiz:assets
npm run publish:content -- --dry-run --notes "修正历史七上 12 道题"

# 正式发布
npm run publish:content -- --notes "修正历史七上 12 道题"
```

脚本（`scripts/publish-content.mjs`）会：

1. 正式发布时先运行 `scripts/build-quiz-assets.mjs` 重建题库分片（`--no-build` 可跳过）；
2. 与 `.local/content-baseline/meta.json` 的文件 sha256 比对，找出变更/删除；
3. 按站点 `static/` 结构把变更打进 `updates/content/content-pack-<contentVersion>.zip`；题库分片或索引有变化时，附带只列改动册的 `quiz/manifest.json`；
4. 计算 zip 的 sha256 与大小，把 `updates/version.json` 的 `contentVersion` **加 1**，更新内容包地址；
5. 刷新 `.local/content-baseline/`，供下次对比。

参数：

| 参数 | 说明 |
| --- | --- |
| `--dry-run` | 只打印会打包哪些文件、各多大；不写 zip / version.json / 基线；**不会重建题库分片** |
| `--apk <path>` | 顺带发布新 APK：复制到 `updates/apk/`，按现有 `apkVersion`/`apkVersionName` 命名，写入 sha256 与大小；**不会修改 apkVersion / apkVersionName** |
| `--notes "..."` | 覆盖 `version.json` 的 `notes` |
| `--no-build` | 不重建题库分片，直接对比当前 `src/static` |
| `--full` | 忽略文本基线，全量打包当前全部可热更文本；配图/音频仍只含累积变更 |
| `-h, --help` | 查看帮助 |

发布后：

- 把 `updates/content/<zip>`、`updates/version.json` 上传到站点对应位置；
- 用浏览器访问一次 `UPDATE_BASE_URL/version.json`，确认不是旧缓存；
- 用 `sha256sum` 对比线上 zip 与 `version.json` 的 `packages.content.sha256`。

## 3. 内容基线（很重要）

`.local/content-baseline/` 是增量发布的比较基线，已被 gitignore，不随仓库分发。**不要删除**；删掉后下一次发布只能全量重打，无法审计增量。

目录结构：

```text
.local/content-baseline/
├── files/                  # 上次发布时各文本文件的副本
│   ├── quiz/...
│   ├── config/...
│   ├── cards/...
│   ├── story-intros/...
│   └── search/...
└── meta.json               # contentVersion、publishedAt、files 哈希、题库源指纹
```

### 3.1 首次/丢失后初始化

原理：设备上的最终内容 = 该版本 APK 内置 `static/` + 线上当前内容包覆盖。仓库当前 `src/static` 与 2.1.3 源码一致时，可以直接用它作为底；更严谨的做法是从 tag/提交导出工作树。

```bash
# 1) 准备 2.1.3 的源码工作树（不切换当前分支）
git worktree add --detach /tmp/ste-2.1.3 ba999d8

# 2) 下载线上当前内容包
curl -fL -o /tmp/content-pack-2026120116.zip \
  https://37n1yjvb8jqzwjmdt3p.traesite.cn/content/content-pack-2026120116.zip

# 3) 用「发布版静态目录 + 线上内容包」重建基线
node scripts/rebuild-content-baseline.mjs \
  --static /tmp/ste-2.1.3/src/static \
  --pack /tmp/content-pack-2026120116.zip \
  --content-version 2026120116

# 4) 期望 0 变更（如果 src/static 相对 2.1.3 已有新改动，会列出真实差异）
npm run publish:content -- --dry-run --no-build
```

如果 `.local/content-baseline/` 已存在，脚本会拒绝覆盖；确认要重建时加 `--force`。

### 3.2 两次 APK 发版之间连续发内容

内容包安装时会整体替换内容目录、只保留当前版本，缺失文件回落到 APK 内置 `static/`。如果两次 APK 发版之间连续发多次内容，建议使用 `--full` 全量发布，避免设备回落到更旧的内置资源。

## 4. 内容包结构

zip 根目录必须与站点 `static/` 对齐，不能把 `quiz/`、`config/` 再包一层父目录：

```text
content-pack-<contentVersion>.zip
├── quiz/manifest.json          # 可选：增量覆盖册清单（只列改动的册）
├── quiz/<hash>.json            # 可选：题库分片
├── quiz/<hash>.index.json      # 可选：册索引
├── config/prereq.json
├── config/chapter-extra.json
├── config/companion-style.json
├── config/companion-theme-map.json
├── config/image-overrides.json # 生成物：图片 base64 覆盖清单
├── config/audio-overrides.json # 生成物：音频 base64 覆盖清单（有音频时才出现）
├── cards/*.json
├── story-intros/*.json
└── search/*.json               # 含 search/kp-index.json
```

只放需要覆盖的文件，缺失文件会自动回落 APK 内置资源。

仓库不再附带示例 zip。需要看示例结构时：

- 用 `npm run publish:content -- --dry-run` 查看本次会打哪些文件；
- 或参考 `updates/content/sample-src/` 下的 `config/prereq.json`、`story-intros/history-7a.json`。

## 5. 发布 APK

APK 发布必须先把版本号改好，再构建、再调用发布脚本。`--apk` 只负责复制文件和写 sha256，不会替你改版本。

```bash
# 1) 修改四处版本并自检
#    package.json / src/manifest.json / android/app/build.gradle / updates/version.json
node scripts/check-version.mjs

# 2) 构建 H5 + 同步 Android 资产
npm run build:h5
npm run cap:sync

# 3) 签名打包（需要 android/keystore.properties）
cd android
./gradlew clean assembleRelease
cd ..

# 4) 加入更新清单并生成内容包（如内容无变化，contentVersion 不变）
npm run publish:content -- \
  --notes "2.1.4：..." \
  --apk android/app/build/outputs/apk/release/app-release.apk
```

签名材料模板见 `android/keystore.properties.example`；完整步骤见 `reports/dev/20261215_发布操作手册.md`。

## 6. 硬限制

来自原生解压器与平台预检：

- zip 条目最多 **20,000** 个；
- 解压后总量最多 **1 GB**；
- 单次下载最多 **512 MB**；
- `version.json` 最多 **2 MB**；
- 上传目录里的 zip 总数最多 **3 个**，超出会被平台预检拒绝（`SOURCE_ARTIFACT_PRECHECK_FAILED`）。

本次增量包 8 个条目、解压约 2.06 MB；2.1.3 全量基准包为 93 个条目、解压约 10.26 MB，均离上限很远。旧内容包请移到 `.local/content-archive/`，保持 `updates/content/` 只有一个当前包。

## 7. version.json 字段

| 字段 | 说明 |
| --- | --- |
| `schemaVersion` | 清单结构版本，当前固定 `1` |
| `contentVersion` | 内容版本号，`YYYYMMDDNN`；由发布脚本按当天日期顺延，不要手改 |
| `apkVersion` | Android `versionCode`，必须与 APK 真实值一致；大于本机才提示 |
| `apkVersionName` | 展示用版本名，如 `2.1.3` |
| `publishedAt` | 发布时间（展示/排查用） |
| `notes` | 更新说明，APK 弹窗会展示 |
| `packages.content.url` | 内容包 zip 地址，相对 `UPDATE_BASE_URL` 或绝对 HTTPS |
| `packages.content.sha256` | 内容包 sha256（小写十六进制），下载后强校验 |
| `packages.content.size` | 内容包字节数（记录用） |
| `packages.apk.url` | APK 地址，规则同内容包 |
| `packages.apk.sha256` | APK sha256，下载后强校验 |
| `packages.apk.size` | APK 字节数（记录用） |

## 8. 注意

- 不要手改 `version.json` 里的 `sha256` / `size` / `contentVersion`；发布脚本会按实际文件重算。
- 不要改 `applicationId com.spacetime.imprint`、不要换签名证书、不要让 `versionCode` 回退；任一项变化，Android 会当成新应用或拒绝覆盖安装，旧数据不继承。
- App 不做签名校验绕过，安装确认始终交给 Android 系统安装器。
- 更新源必须 HTTPS；内容包与 APK 都会被原生层按 sha256 校验，校验失败直接丢弃。
- 内容包解压到应用私有目录 `filesDir/content/v<contentVersion>/`，只保留当前版本。
- 发布前自检与线上验收已在仓库内实现：`npm run preflight`、`node deploy-kit/verify-online.mjs`；内容包结构门禁可用 `npm run check-pack -- <zip>`。
- 正式发布后，`scripts/publish-content.mjs` 会写 `updates/history/<contentVersion>.json`（条目、hash、包体），该文件应随仓库保留，用于审计与回滚。
