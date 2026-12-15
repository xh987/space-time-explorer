# updates/ — 应用内更新站点样板

把这个目录原样部署到 `src/utils/appUpdate/config.js` 里 `UPDATE_BASE_URL` 指向的地址即可（必须是 HTTPS）。
App 启动后静默读取 `version.json`，只做内容包更新；`apkVersion` 高于本机时才会提示用户。

## 一键发布内容更新

改完题库（`src/data/*.json`）或知识卡、剧情引子、先修配置后，在项目根目录：

```bash
npm run publish:content -- --notes "修正历史七上 12 道题"
```

脚本（`scripts/publish-content.mjs`）会：

1. 先运行 `scripts/build-quiz-assets.mjs` 重建题库分片（加 `--no-build` 可跳过）；
2. 与上一次发布基线 `.local/content-baseline/`（已 gitignore）逐文件比对 sha256；
3. 按站点 `static/` 结构把变更文件打进 `updates/content/content-pack-<contentVersion>.zip`；题库分片或索引有变化时，附带一份只列改动册的 `quiz/manifest.json`（App 端按册覆盖，未列的册继续用旧清单）；
4. 计算 zip 的 sha256 与大小，把 `updates/version.json` 的 `contentVersion` 加 1、更新内容包地址，保留 `apkVersion` / `apkVersionName`；
5. 用当前文件刷新基线快照，供下次对比。

首次运行没有基线，会自动全量打包全部可热更新内容。

| 参数 | 说明 |
| --- | --- |
| `--dry-run` | 只打印会打包哪些文件、各多大，不写 zip / version.json / 基线 |
| `--apk <path>` | 顺带发布新 APK：复制到 `updates/apk/` 并按现有 `apkVersion`/`apkVersionName` 命名，写入 sha256 与大小 |
| `--notes "..."` | 覆盖 `version.json` 的更新说明 |
| `--no-build` | 不重建题库分片，直接对比当前 `src/static` |
| `--full` | 忽略基线，全量打包当前全部内容 |

发布站点前注意：上传目录里的 zip 总数最多 3 个，超出会被平台在预检阶段拒绝（`SOURCE_ARTIFACT_PRECHECK_FAILED`）。旧内容包请移到 `.local/content-archive/`（已 gitignore），`updates/content/` 只保留当前包，站上也就只有一个下载地址。

打包范围（zip 根目录与站点 `static/` 对齐）：

- `quiz/*.json`：题库分片与册索引，**不含 `.gz/.br`**（App 内容包只读明文）；
- `config/prereq.json`、`config/chapter-extra.json`；
- `cards/*.json`、`story-intros/*.json`。

注意：内容包是「上次发布基线」的增量。App 安装新内容包时会整体替换内容目录并只保留当前版本，缺失文件回落到 APK 内置 `static/`；因此如果在两次 APK 发版之间连续发布多次内容，请用 `--full` 全量发布，确保设备不会回落到更旧的内置资源。内容包与 APK 都会按 `version.json` 的 sha256 强校验，发布后不要手工改 zip 或清单。

## version.json 字段

| 字段 | 说明 |
| --- | --- |
| `schemaVersion` | 清单结构版本，当前固定 `1` |
| `contentVersion` | 内容版本号，建议用递增整数（如 `2026120101`）；与 App 本地已安装版本比较，更大才下载 |
| `apkVersion` | Android `versionCode`，必须与 APK 真实 versionCode 一致；大于本机才提示 |
| `apkVersionName` | 展示用版本名，如 `2.0.7` |
| `publishedAt` | 发布时间（仅展示/排查用） |
| `notes` | 更新说明，APK 弹窗会展示 |
| `packages.content.url` | 内容包 zip 地址，相对 `UPDATE_BASE_URL` 或绝对 HTTPS 地址 |
| `packages.content.sha256` | 内容包 sha256（小写十六进制），下载后强校验 |
| `packages.content.size` | 内容包字节数（仅记录用） |
| `packages.apk.url` | APK 地址，规则同内容包 |
| `packages.apk.sha256` | APK sha256，下载后强校验 |
| `packages.apk.size` | APK 字节数（仅记录用） |

## 内容包结构

zip 根目录与站点 `static/` 对齐，可以只放需要覆盖的文件（缺失文件会自动回落 App 包内资源）：

```text
content-pack.zip
├── quiz/manifest.json        # 可选：增量覆盖册清单（只列改动的册）
├── quiz/<hash>.json          # 可选：题库分片
├── quiz/<hash>.index.json    # 可选：册索引
├── config/prereq.json        # 可选：先修关系
├── config/chapter-extra.json # 可选：关卡名/单元组
├── cards/*.json              # 可选：知识卡正文
└── story-intros/*.json       # 可选：剧情引子
```

`content-pack-example.zip` 是示例，只覆盖 `config/prereq.json` 与 `story-intros/history-7a.json`，
解包后的源文件在 `content/sample-src/`，可对照修改后重新压缩：

```bash
cd updates/content/sample-src
zip -qr ../content-pack-example.zip .
cd ..
shasum -a 256 content-pack-example.zip   # 把结果填回 version.json 的 packages.content.sha256
```

## APK 位置

把签名后的安装包放到 `updates/apk/`，文件名与 `version.json` 的 `packages.apk.url` 保持一致。
示例清单里的 `apk/spacetime-2.0.7-2007.apk` 只是占位；没有真实 APK 时请把 `apkVersion` 改成不高于当前
`android/app/build.gradle` 的 `versionCode`（当前 `2006`），避免用户被提示一个不存在的安装包。

## 注意

- App 不做任何签名校验绕过，安装确认始终交给 Android 系统安装器。
- 更新源必须 HTTPS；内容包与 APK 都会被原生层按 sha256 校验，校验失败直接丢弃。
- 内容包解压到应用私有目录 `filesDir/content/v<contentVersion>/`，只保留当前版本。
- 修改清单后建议用浏览器直接访问一次 `UPDATE_BASE_URL/version.json`，确认没有缓存旧文件。
