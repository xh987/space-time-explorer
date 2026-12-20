# beta.12 收尾报告：DEF-03 断网占位、版本基线对齐、H5 归档

分支：`feat/xingya-beta9`；代码与验证资产提交：`8c8f0c9fd2a79c54b938f6b42674c191f2115142`（`8c8f0c9`）；未 push、未打包 APK。

## 1. DEF-03：断网首次打开藏品详情图位空白

### 根因
- 详情静态图按 `detail-768 → 旧 2D → /static/collect/placeholder.webp` 回退；768 图、GLB、网络 placeholder 同时 504（断网且未缓存）时 `nextImageSource` 走到终点返回 `null`，`CollectionObjectImage.onError` 执行 `currentSrc = ''`，`<image>` 被卸载，图位没有任何兜底，也没有重试入口。
- 网络 placeholder 本身是 `/static/...` 请求，离线/504 同样失败，不能当成本地兜底。

### 修复
- 新增 `src/packageQuiz/collection/local-placeholder.mjs`：把 `src/static/collect/placeholder.webp`（192×192、3,946 B）按字节内联为 `data:image/webp;base64,...`，不产生任何网络请求；单测校验与磁盘文件字节一致。
- `src/packageQuiz/collection/object-assets.mjs`：新增 `LOCAL_PLACEHOLDER_SRC`、`nextImageStep`、`withRetryQuery`、`stripRetryQuery`。逐级回退到网络 placeholder 仍失败（或来源为空）时落到本地 data URI placeholder；任意一步都不返回空字符串，落到本地后不再循环。
- `CollectionObjectImage.vue`：
  - `onError` 改走 `nextImageStep`，不再把 `currentSrc` 置空；显示本地占位图后标记 `localFallback`。
  - 详情（`context=detail`）在本地兜底时显示「图片加载失败 / 重试」浮层（`.collection-object-image__retry`），点击 `@tap.stop="retryLoad"`：对首个网络来源追加 `_retry=N` 重新加载（避免缓存 504 命中），并 `emit('retry')`。列表卡同样回退本地占位图，不空白（不显示大浮层）。
  - 来源路径仍保留 `PLACEHOLDER_ASSET` 兼容既有映射与测试。
- `src/packageQuiz/collection/collection.vue`：详情 `@retry="onDetailImageRetry"` —— 清掉该件 `failed` 标记、释放旧 viewer，再重启 `startLive3d`；实时 3D GLB 失败/超时/context lost 仍走 `closeLiveViewer()` 回退到静态图/本地占位，不空白；离线状态下重试仍显示本地占位与重试入口，恢复网络后重试可同时恢复 768 静态图与实时 3D。

### 测试与浏览器验证
- 新增 `tests/xingya-def03-offline-placeholder.test.js`（4 项）：本地占位与 `placeholder.webp` 字节一致且无网络地址；768/旧图/placeholder 全失败后逐级落本地占位（已拥有详情、未获得通用星印、仅有 placeholder 来源、空来源）；重试 query 不破坏回退链；组件/页面接线（重试入口、onError 不清空、详情重试重启实时 3D、实时失败回退仍保留）。
- 断网浏览器验收：`reports/dev/xingya-beta9/def03-offline-verify.mjs`，结果 `def03-offline-results.json`，截图 8 张 `def03-offline-shots/`。
  - 模拟：已拥有 `his-001` 详情从未打开；对 `images/detail-768/**`、`models/**`、`static/collect/**`（含旧 2D 与网络 placeholder）全部返回 504。
  - 430/375 × DPR2/DPR3 四组合均 `failures=0`、非网络 `consoleErrors=0`（每次离线阶段预期网络 504 错误 8 条单列 `network504Errors`）：
    - 首次离线：768/旧图/placeholder/GLB 均 504；图位为本地 data URI `192×192`，非空像素占比 `0.6418`，无空白；重试入口文案「图片加载失败 重试」可见；`canvas=0`，WebGL 上下文 `created/lost=1/1`。
    - 离线再点重试：仍回本地占位与重试入口，不空白、无未捕获异常。
    - 恢复网络再点重试：768 图 200、GLB 200，重试入口消失，实时 3D `slotReady=true`、单 canvas、模型带阴影；关闭详情后 canvas/slot 归零，上下文 `3/3` 平衡。
  - 截图：`def03-{430x932|375x812}-dpr{2|3}-offline-placeholder.jpg`、`...-after-retry-live.jpg`。

## 2. 版本基线对齐

| 文件 | 字段 | beta.12 值 |
| --- | --- | --- |
| `package.json` | `version` | `2.1.5-beta.12` |
| `src/manifest.json` | `versionName` / `versionCode` | `2.1.5-beta.12` / `2025` |
| `android/app/build.gradle` | `versionName` / `versionCode` | `2.1.5-beta.12` / `2025` |
| `updates/version.json` | `apkVersionName` / `apkVersion` | `2.1.5-beta.12` / `2025` |
| `updates/version.json` | `contentVersion` | `2026121503`（未改） |
| `updates/version.json` | `packages.apk` 指针 | 未改（`apk/spacetime-2.1.4-2014.apk`、sha、size 原样） |
| `updates/version.json` | `packages.content` 指针 | 未改 |

- `scripts/check-version.mjs`：版本号校验允许预发布后缀（`MAJOR.MINOR.PATCH` 或 `MAJOR.MINOR.PATCH-beta.N`），其余四处一致性与单调 versionCode 规则不变。
- `npm run check-version`：通过（`versionName 2.1.5-beta.12`、`versionCode 2025`、`contentVersion 2026121503`、下一版至少 2026）。
- `npm run build:h5` 产物：
  - `dist/build/h5/version.json`：`sw = "v2.1.5-beta.12-00523a89"`，外壳版本 `00523a89cfdd`；
  - `dist/build/h5/sw.js`：`const VERSION = 'v2.1.5-beta.12-00523a89'`，预缓存 100 个 assets；
  - 构建后已恢复 `src/static/quiz/manifest.json`。

## 3. 测试与浏览器回归

- `npm run test:xingya`：**148 tests / 148 pass / 0 fail**。
- `npm run build:h5`：成功（干净 HEAD `8c8f0c9` 重新构建，外壳版本仍 `00523a89cfdd`）。

| 回归 | 脚本 / 结果 | 430×932 DPR2 | 430×932 DPR3 | 375×812 DPR2 | 375×812 DPR3 |
| --- | --- | --- | --- | --- | --- |
| 详情阴影 | `detail-live-shadow-verify.mjs` / `detail-live-shadow-results.json` / `detail-live-shadow-shots/` | failures=0，consoleErrors=0，首帧 1436–2293ms | failures=0，consoleErrors=0，876–1022ms | failures=0，consoleErrors=0，471–632ms | failures=0，consoleErrors=0，492–699ms |
| 成就页 | `achievement-unlock-verify.mjs` / `achievement-unlock-results.json` / `achievement-unlock-shots/`（32 张） | failures=0，consoleErrors=0 | failures=0，consoleErrors=0 | failures=0，consoleErrors=0 | failures=0，consoleErrors=0 |
| 断网占位 | `def03-offline-verify.mjs` / `def03-offline-results.json` / `def03-offline-shots/`（8 张） | failures=0，consoleErrors=0，network504=8 | failures=0，consoleErrors=0，network504=8 | failures=0，consoleErrors=0，network504=8 | failures=0，consoleErrors=0，network504=8 |

- 详情阴影：4 件 × 4 组合实时首帧正常、单 canvas、关闭上下文平衡、模型居中不裁切；实时/静态阴影覆盖率比 0.947–0.961、平均 alpha 36.4–37.9 vs 37.7–39.9；弱网 480kbps 首开实时 3D `outcome=live elapsedMs=14344 failures=0`。
- 成就页：23 格星芽装扮锁定/解锁状态、普通奖励 31 件发放与账本、审核成就「内容审核中」不发放、解锁件穿戴、审核件仅试穿预览、旧系列回归、老存档补算均通过。
- 断网占位：见第 1 节。

## 4. H5 归档（beta.12）

- 路径：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-beta12/xingya-h5-beta12-8c8f0c9.tar.gz`
- 打包 commit：`8c8f0c9fd2a79c54b938f6b42674c191f2115142`（短 `8c8f0c9`；归档前 `git status --short` = 0，干净 HEAD 重新 `npm run build:h5`）
- 大小：**44,717,776 B**（约 42.65 MiB）
- sha256：**`eb8a7a06c9216bd9b861810cc42700ce8f244891c62dea2a4ef0bd0ce7fba18c`**
- 普通文件数：**2203**（归档条目 2277，顶层目录 `h5/`，含目录条目）
- 完整性：`gzip -t` 通过；架构与 beta.11 归档一致（顶层 `h5/`）。
- 说明：本报告作为归档后的文档提交追加，归档包内容构建自代码提交 `8c8f0c9`。

## 5. 交付物

- 本报告：`reports/dev/xingya-beta9/BETA12-RELEASE-REPORT.md`
- 断网验收：`def03-offline-verify.mjs`、`def03-offline-results.json`、`def03-offline-shots/`
- 详情阴影回归：`detail-live-shadow-verify.mjs`、`detail-live-shadow-results.json`、`detail-live-shadow-shots/`
- 成就页回归：`achievement-unlock-verify.mjs`、`achievement-unlock-results.json`、`achievement-unlock-shots/`
- 新增/修改源码：`src/packageQuiz/collection/local-placeholder.mjs`、`object-assets.mjs`、`CollectionObjectImage.vue`、`collection.vue`、`scripts/check-version.mjs`、`package.json`、`src/manifest.json`、`android/app/build.gradle`、`updates/version.json`
- 新增测试：`tests/xingya-def03-offline-placeholder.test.js`

## 6. 给测试工程师的回归点

1. 断网（或 768/旧 2D/placeholder/GLB 全部 504）首次打开已拥有藏品详情：应显示本地占位图与「图片加载失败 / 重试」，不能空白；列表缩略图同样不空白。
2. 离线点重试仍保持本地占位与重试入口；恢复网络点重试应恢复 768 静态图与实时 3D（或至少恢复静态 768），重试入口消失；关闭详情后无 canvas/上下文残留。
3. 实时 3D 失败（无效 GLB / 500 / 超时 / context lost）仍回退到静态 768 图；若静态图也不可用则回退本地占位 + 重试。
4. 版本：四文件均为 `2.1.5-beta.12 / 2025`，`contentVersion=2026121503`，APK 指针未变；`npm run check-version` 通过；产物 `version.json`、`sw.js` 为 `v2.1.5-beta.12-00523a89`。
5. 归档包 sha256/大小/文件数/顶层目录与打包 commit 与第 4 节一致；解压后按 `h5/` 站点根部署。
