# space-time-explorer 2.1.5-beta.12 复测报告（两轮）

- 测试对象：commit `8c8f0c9fd2a79c54b938f6b42674c191f2115142`（本地分支 `qa/beta12-8c8f0c9`，**显式 checkout 固定 commit，未使用分支 tip**）
- 测试日期：2026-12-20（Asia/Shanghai）
- 测试角色：测试工程师（不改业务代码、不 push、不打包）
- 被测生产 H5：`npm run build:h5` 产物，SW 版本 `v2.1.5-beta.12-00523a89`（`/version.json` → `version: 00523a89cfdd`）
- 本地服务完整地址：**`http://127.0.0.1:8972/`**（`PORT=8972 SITE_ROOT=dist/build/h5 node scripts/serve-site.cjs`，PID 10035 后台运行中）

---

## 0. 结论摘要

| 轮次 | 范围 | 测试数 | 断言数 | 失败测试 | 失败断言 | consoleErrors | failedResponses | pageErrors | failedRequests |
|---|---|---|---|---|---|---|---|---|---|
| 第一轮 | 专测上轮问题（版本/DEF-03/阴影/成就） | 9 | 103 | 2 | 3 | 0 | 0 | 0 | 4（均为 R1-4 主动注入 abort，非缺陷） |
| 第二轮 | 全量回归（118 服饰/100 详情/旧档/故障/切换/视口） | 12 | 489 | 0 | 0 | 0 | 0 | 0 | 0 |
| **合计** | | **21** | **592** | **2** | **3** | **0** | **0** | **0** | **4（预期注入）** |

**第一轮结论：有条件通过（1 个 P1 遗留 + 1 个 P3 临界 + 1 个 P3 文案）**

- DEF-01/02：**部分修复**。四处版本口径（package.json / manifest / gradle / 关于页）与 `updates/version.json` 顶层均为 `2.1.5-beta.12 / 2025`，`npm run check-version` EXIT=0；**但 `updates/version.json` 的 `packages.apk` 仍指向 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B，sha256 `2b938179…a16789f`）**，与任务口径 APK（41,853,922 B，sha256 `c977a78e…c07c2aa`）不一致，且仓库 `updates/apk/` 下仅有 README.md（无 APK 文件）。判定为 **P1 未完全修复（QA-B12-01）**。
- DEF-03：**已修复（PASS）**。断网首开从未看过的藏品详情显示本地占位图（data:image/webp 192px）+「图片加载失败 / 重试」；离线重试仍为占位不空白；恢复网络重试后回到实时 3D（单 canvas、阴影开启、关闭后上下文平衡）。
- 阴影：**已修复（PASS）**。4 件实时 3D 均有地面投影（`shadow.enabled=true, type=1, opacity=0.16, color=#3b2f22, mapSize=512, groundVisible=true`，采样阴影像素占比 2.50%–2.92%），与 768 静态图同位置绘制投影观感一致；`his-005` 采样阴影右缘贴边（`touchesEdge=true, maxX=1`）列为观察项 OBS-01。
- 弱网 480kbps/120ms：5 次归档实测全部成功出实时 3D（非回退、无失败），耗时 18,188 / 14,321 / 14,164 / 17,224 / 14,003 ms，**4/5 ≤18s，1 次 18,188ms 超出阈值 188ms** → **P3 临界波动（QA-B12-02）**。
- 成就：**PASS**。23 个成就 / 100 个唯一绑定物品契约一致；达成前全部锁定且显示进度；达成后普通件发放并入账、二次进入不重复；14 件审核件只闩锁不发放；`mor-007`（`cw4-clip-flag`）货架与商店均不可见；老存档首次进入自动补算补发（30 题→5 件），保留旧成就/旧账本/金币，重复进入稳定。
- 文案观察：审核件点「全部购买」被拒 toast 仍用旧词「成就待定」，与界面新词「内容审核中」不一致 → **P3（QA-B12-03）**。

**第二轮结论：通过（全量回归 0 失败、0 console error、0 failed response、0 page error、0 非预期失败请求）**

- 118 件新服饰：货架 14 节 117 件在架（1 件 `mor-007` 按设计隐藏），逐槽位抽样 22 件试穿全部生效；商店 248 行无缺失/无错误状态；审核件 API 全部 `locked`。
- 100 件收藏详情：100/100 实时 3D 就绪（avg 824ms / max 1725ms），单 canvas、静态层隐藏、关闭后上下文 created==lost；列表懒加载 9→50→70→90→100 无破图；10 件阴影采样全部有投影（ratio 1.43%–3.67%）。
- 旧存档升级（beta.10）：37 件 owned / 19 层搭配 / 6 收藏 / 23 残片 / 5 个旧成就全部保留；88 件非旧档持有的新成就绑定件未误发；新件状态（成就解锁/内容审核中/金币 190）正确。
- GLB 6 种故障（500、18s 超时、畸形内容、连接中断、空 200、204）：全部回退 768 静态图，耗时 628–18,538ms，上下文平衡、无未处理异常。
- 快速切换 / 隐藏返回 / 反复进出：8 件快速开关、同件 6 次快速开关、`history.back/forward` 均无残留 canvas/slot，上下文 created==lost；6 轮进出伙伴页+试穿：场景池 created 恒为 2（第 2→6 轮增量 0）、活跃场景最大 2、返回首页 canvas 1→0、JS 堆第 2→6 轮增量 -13.6MB、DOM 节点 312→310。
- 四档视口 375/430 × DPR2/DPR3：首页/伙伴 3D/试穿/商店/收藏详情/长列表全部无横向溢出（overflow=0），组件矩形均在视口内，详情阴影开启、无开关文案、静态层隐藏。

---

## 1. 环境与版本

| 项 | 值 |
|---|---|
| 仓库 / 工作区 | `/workspace/space-time-explorer-k8a93d0b` |
| 被测 commit | `8c8f0c9fd2a79c54b938f6b42674c191f2115142`（`fix(xingya): beta.12 断网占位重试与版本基线对齐`，2026-12-20 10:58:53 +0800） |
| 当前分支 | `qa/beta12-8c8f0c9`（HEAD 即被测 commit，工作树仅有未跟踪的 `reports/qa/`，业务代码零改动） |
| 被测版本 | `2.1.5-beta.12 / 2025`（package.json、manifest、android/app/build.gradle、关于页、`updates/version.json` 顶层） |
| H5 构建 | `npm run build:h5` → `dist/build/h5`（index.html mtime 2026-12-20 11:10:19；SW `v2.1.5-beta.12-00523a89`） |
| 本地服务 | `http://127.0.0.1:8972/`（`PORT=8972 SITE_ROOT=dist/build/h5 node scripts/serve-site.cjs`） |
| Node / npm | Node v22.23.4 |
| 浏览器 | Google Chrome 157.0.8103.38（headless，`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`，软件 GL） |
| 自动化 | Playwright 1.67.0-alpha-2026-12-17（`/home/trae/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs`） |
| 设备 | 环境**没有 adb**（`which adb` 无结果），**未提供 APK 文件**（`/workspace/.uploads` 为空、仓库内无 `.apk`） |

### 关于 APK（未验证声明）

任务口径 APK 为 `2.1.5-beta.12 / 2025`（41,853,922 B，sha256 `c977a78e…c07c2aa`）。本环境既没有 adb，也没有该 APK 文件，因此：

> **APK 的安装、冷启动、以及从旧版本覆盖升级均未验证。** 本报告所有运行结论均来自该 commit 的生产 H5 等价验证（同一份源码构建产物、移动端视口模拟 375/430 × DPR2/3、触控模式）。APK 侧的实际安装与升级需在有设备的环境补测。

### 仓库自带检查（原始日志见 `logs/`）

```text
$ npm run check-version                       # EXIT=0  → logs/check-version.log
[check-version] OK
  versionName    2.1.5-beta.12
  versionCode    2025（单调发布序号）
  contentVersion 2026121503
  下一版 versionCode 至少 2026

$ npm run test:xingya                         # EXIT=0  → logs/unit-test.log
# tests 148 / pass 148 / fail 0（duration_ms 4418.32）
```

---

## 2. 第一轮：专测上轮问题

数据：`data/round1.json`，日志：`logs/round1.log`，脚本：`scripts/round1.mjs`（9 tests / 103 assertions / 2 failed tests / 3 failed assertions）。

| 检查 ID | 上轮问题 | 断言 | 结果 | 关键证据 |
|---|---|---|---|---|
| B12-R1-1 | DEF-01/02 四处版本 + check-version + version.json | 9 | **FAIL（2 条）** | 四处版本均为 `2.1.5-beta.12 / 2025`，SW `v2.1.5-beta.12-00523a89`；`updates/version.json` 顶层 `apkVersionName=2.1.5-beta.12, apkVersion=2025, contentVersion=2026121503`；**`packages.apk` 仍为 2.1.4/2014 旧包** |
| B12-R1-2 | DEF-03 断网占位/重试 | 10 | PASS | 见 2.2 |
| B12-R1-3 | 阴影：实时 3D 地面投影（4 件） | 29 | PASS | 见 2.3 |
| B12-R1-4 | 阴影：768 静态图对照（4 件） | 4 | PASS | 见 2.3 |
| B12-R1-5 | 弱网 480kbps/120ms ≤18s 出实时 | 5 | **FAIL（1 条）** | 本次 18,188ms（+188ms），其余 4 条通过；补充 4 次见 2.4 |
| B12-R1-6 | 成就数据契约 23/100/14/mor-007 | 14 | PASS | 见 2.5 |
| B12-R1-7 | 锁定态货架/商店/mor-007 | 7 | PASS | 见 2.5 |
| B12-R1-8 | 达成后发放/审核件不发放/不重复 | 16 | PASS | 见 2.5 |
| B12-R1-9 | 老存档补算补发不重复 | 9 | PASS | 见 2.5 |

> 说明：`round1.json` 中 `failedRequests=4` 全部来自 B12-R1-4 主动 `route.abort('failed')` 拦截 4 个 GLB（`his-001/his-005/his-009/che-020.glb`）以强制回退 768 静态图，属于**预期注入**（已记录在该检查的 `detail.expectedInjected` 中），不是产品缺陷。`consoleErrors / failedResponses / pageErrors` 均为 0。

### 2.1 DEF-01/02：版本基线

| 位置 | 实测值 | 期望 | 结论 |
|---|---|---|---|
| `package.json` | `2.1.5-beta.12` | `2.1.5-beta.12` | 通过 |
| `src/manifest.json`（H5 构建读取） | `2.1.5-beta.12 / 2025` | 同 | 通过 |
| `android/app/build.gradle` | `versionCode 2025`、`versionName "2.1.5-beta.12"` | 同 | 通过 |
| 关于页（`round1/01-profile-about.png`） | `v2.1.5-beta.12` | 同 | 通过 |
| `dist/build/h5/version.json`（服务端） | `sw: v2.1.5-beta.12-00523a89` | 同 commit 构建 | 通过 |
| `updates/version.json` 顶层 | `apkVersionName: 2.1.5-beta.12`、`apkVersion: 2025`、`contentVersion: 2026121503` | 不再停在 2.1.4/2014 | 通过 |
| `updates/version.json` → `packages.apk` | `url: apk/spacetime-2.1.4-2014.apk`，`size: 14139420`，`sha256: 2b9381796d0b2c4de87512a5b6db400434c0178fa67aaffc236e5cbb7a16789f` | 指向 beta.12/2025 包（41,853,922 B / `c977a78e…c07c2aa`） | **不通过（P1）** |
| `updates/apk/` 目录 | 仅 `README.md`，无 APK 文件 | README 要求「APK 放此目录，与 packages.apk.url 一致」 | **不通过（P1 同一根因）** |
| `npm run check-version` | EXIT=0，仅校验顶层 `apkVersionName/apkVersion/contentVersion`（`scripts/check-version.mjs` L77–L126） | 通过 | 通过（但未覆盖 packages.apk，故未能拦截） |

详情与复现见第 4 节 QA-B12-01。

### 2.2 DEF-03：断网首开未见藏品详情（PASS）

目标：从未看过的藏品「半两钱」，在新 context 中阻断 GLB/静态图请求（离线 504 / offline 模式）。

| 步骤 | 实测 | 断言 |
|---|---|---|
| 断网首开详情 | 根元素 `collection-object-image is-local-fallback` 可见；`<img>` 为内联 `data:image/webp;base64,…`，`naturalWidth=192`（本地点阵占位图，非空白）；重试节点可见，文案 `图片加载失败｜重试`；`canvas=0`；WebGL 上下文 created=1/lost=1（尝试后已善后） | 通过，截图 `screenshots/round1/02-def03-offline-local-placeholder.jpg` |
| 离线点击「重试」 | 仍为 `is-local-fallback`、占位图 192、重试文案可见、无 canvas；上下文 created=2/lost=2 | 通过，`03-def03-offline-retry.jpg` |
| 恢复网络点击「重试」 | 根元素切回 `collection-object-image` 且隐藏（`display:none`）；实时 3D 就绪（`.collection-live-slot.is-ready`，1 个 canvas）；重试节点消失 | 通过，`04-def03-online-retry-live.jpg` |
| 关闭详情 | canvas=0，上下文 created=3/lost=3 | 通过 |

第二轮 B12-R2-6 用另一件藏品做同样回归，结论一致（`data/round2b.json`）。

### 2.3 阴影：实时 3D 地面投影 + 768 静态图对照（PASS，1 观察）

调试探针 `window.__collection3dDebug()` / `window.__collection3dSample()`：

| 藏品 | shadow.enabled/type | opacity/color/mapSize | groundVisible | casters | 采样阴影像素 / 占比 / alphaAvg | touchesEdge |
|---|---|---|---|---|---|---|
| his-001 燧石火种 | true / 1(PCFSoft) | 0.16 / #3b2f22 / 512 | true | 7 | 1921 px / 2.64% / 36.86 | false |
| his-005 竹简 | true / 1 | 0.16 / #3b2f22 / 512 | true | 5 | 1819 px / 2.50% / 36.38 | **true（maxX=1，观察 OBS-01）** |
| his-009 指南针 | true / 1 | 0.16 / #3b2f22 / 512 | true | 8 | 2128 px / 2.92% / 37.17 | false |
| che-020 炼金瓶 | true / 1 | 0.16 / #3b2f22 / 512 | true | 4 | 2069 px / 2.84% / 37.94 | false |

- 实时截图 `screenshots/round1/shadow-live-{his-001,his-005,his-009,che-020}.jpg`；
- 同 4 件 GLB 注入失败回退 768 静态图截图 `screenshots/round1/shadow-static-*.jpg`（`naturalWidth=768`，确认是静态图）；
- 逐对目视对比：实时 3D 在模型右下方有一片柔和的地面投影，静态图在同位置以手绘方式绘制阴影，落点/浓淡方向一致，观感协调，无明显“悬浮”或截断感。

### 2.4 弱网 480kbps/120ms（4/5 达标，1 次临界 → P3）

方法：页面加载完成后（阻断 SW）通过 CDP `Network.emulateNetworkConditions` 设置 `downloadThroughput = 480*1024/8 B/s`、`latency=120ms`，点击首开 `his-001` 详情，计时至 `.collection-live-slot.is-ready`。

| 来源 | 耗时 (ms) | 结果 | ≤18s |
|---|---|---|---|
| B12-R1-5（`data/round1.json`） | 18,188 | 出实时 3D，1 canvas，阴影开启，关闭后 ctx 1/1 | **否（+188ms）** |
| B12-R2-6（`data/round2b.json`） | 14,321 | 出实时 3D | 是 |
| 补充实测 RUN 1（`logs/weaknet-supplement.log`） | 14,164 | 出实时 3D；GLB 277,368 B 传输 12.0s；0 console error | 是 |
| 补充实测 RUN 2 | 17,224 | 出实时 3D；GLB 传输 15.1s；0 console error | 是 |
| 补充实测 RUN 3 | 14,003 | 出实时 3D；GLB 传输 12.0s；0 console error | 是 |

- 归档日志 5 次：全部成功出实时（非静态回退、无失败、无 console error）；4 次 14.0–17.2s，1 次 18.19s 超出 18s 阈值 1.0%。
- 说明：测试环境为 SwiftShader 软件 GL，且 GLB 单文件 277,368 B 在 480kbps 理论下限约 4.6s，加上 120ms 延迟与解码渲染，实测 12–15s 传输为主因。`05-weaknet-480kbps-loading.jpg`（加载中占位不空白）、`06-weaknet-480kbps-live.jpg`（最终实时 3D）。
- 结论：功能无阻断；严格按“18 秒内”验收口径存在临界抖动，记 P3（QA-B12-02）。

### 2.5 成就体系（PASS）

| 验收点 | 实测 | 结果 |
|---|---|---|
| 23 个成就 / 100 件绑定 | `data/achievements.json`：23 个定义、奖励物品 100 个且 id 唯一、14 个 `contentHold` 审核件分属 3 个成就（`ach-content-civic-law-review` 5、`ach-content-history-print-review` 5、`ach-content-bronze-review` 4）；成就页 23 张卡全部渲染 | 通过 |
| 达成前锁定与进度 | 新档进入成就页：23/23 锁定（`未获得`），进度 `0/30`、`0/100`、`0/500`、`0/300`、`0/150`，奖励 chip 显示解锁条件；截图 `07-achievement-wall-locked.jpg` | 通过 |
| 货架/商店锁定态 | 货架 205 件：普通绑定件标「成就解锁」，审核件标「内容审核中」；商店 248 行：按钮「成就解锁」/已拥有「成就」/审核件「审核中」与「内容审核中」，无价格；身体 18 件仍为「购买」+金币价；`mor-007` 在货架与商店均不可见（0 次出现）；购买/试穿接口返回 `locked` 且状态不变；截图 `08-shelf-achievement-locked.jpg`、`09-shop-achievement-locked.jpg` | 通过 |
| 达成后发放 | 注入真实进度（`totalAnswered=30`、收藏前 10 件、30 个关卡星标）→ 解锁 `ach-first-answers`(5)、`ach-first-ten-collectibles`(4)、`ach-fragments-120`(4)；普通 13 件发放并写入 `achievementItemRewardPaid`（13 条 `${achId}:${itemId}`），成就页对应 3 张卡「已获得」且奖励 chip 变 owned；初始 baseline `hat-graduate` 保留；金币保持 500 不变；截图 `10-achievement-wall-after-grant.jpg`、`11-shelf-after-grant.jpg` | 通过 |
| 审核件不发放 | 同时达成 `ach-content-bronze-review`（4 件：`cw7-clip-bronze-ding/cw8-hat-general-plume/cw8-clip-armor/cw8-tool-bronze-jue`）：成就页显示「内容审核中 · 进度已达成」，4 件**未**进入 owned、未写入发放账本（owned 14 = baseline `hat-graduate` + 13 普通件，账本 13 条）；货架点审核件「全部购买」被拒，toast「含成就/套装解锁或成就待定件，无法购买」（见 QA-B12-03） | 通过（文案 P3） |
| 不重复 | 同一存档 reload 再次进入首页/成就页：owned 仍 14，账本仍 13，无新增；`currency` 不变 | 通过 |
| 老存档首次进入补算补发 | 旧档（含旧成就 `total_100`、`suit_history`、旧金币账本 `achievementRewardPaid:['total_100']`、`totalAnswered=20` 等）：首次进入首页自动触发 `backfillAchievementUnlocks`，补算解锁 `ach-first-answers` 并补发 5 件（`ah1-clip-music/bow/daisy/pearl/key`），新账本 5 条；旧成就与旧账本保留；owned 由 2→7；金币 500 不变；再次进入稳定不重复；截图 `12-legacy-backfill-home.jpg` | 通过 |

---

## 3. 第二轮：全量回归

数据：`data/round2a.json`、`data/round2b.json`、`data/round2c.json`，日志：`logs/round2a.log`、`round2b.log`、`round2c.log`。共 12 tests / 489 assertions / 0 失败；所有轮次 `consoleErrors=0, failedResponses=0, pageErrors=0, failedRequests=0`（故障注入均在独立 context 中，未计入主桶）。

### 3.1 Round 2A（`scripts/round2a.mjs`，3 tests / 59 assertions）

| 检查 ID | 内容 | 断言 | 结果与关键数据 |
|---|---|---|---|
| B12-R2-1 | 118 件新服饰覆盖、逐槽位抽样试穿、商店与 API | 31 | PASS。货架 14 节，新件在架 117（`mor-007` 按设计不在架），无缺件无错标；按槽位（发夹/头饰/耳饰/眼镜/上衣/下装/鞋/背饰/握具/虹膜/表情等）抽样 **22 件**逐件试穿，`sampleFail=[]`；商店 248 行无缺失；4 个未解锁件购买接口全部 `locked` |
| B12-R2-2 | 多槽位组合穿戴 + 潜水盔组合 | 18 | PASS。最终 look `{mood:happy, headwear:hat-paper-boat, back:cw3-back-seedbag, glasses:ah1-glass-hex, iris:b6-iris-galaxy, tool:cw3-tool-gavel, hairColor:hc-ink}` 全部生效，各槽位 mesh 数 5–16、可见；截图 `round2/02-combo-diver-final.jpg` |
| B12-R2-3 | beta.10 旧档升级到 beta.12 | 10 | PASS。保留 owned 37、layers 19、收藏 6、残片 23、旧成就 5 个（`first_blood, answer_30, correct_30, combo_5, review_50`）；88 件非旧档持有的新绑定件未被误发；新件状态：普通绑定件「成就解锁」、审核件「内容审核中」、身体件「190 金币」、`mor-007` 不可见（0） |

### 3.2 Round 2B（`scripts/round2b.mjs`，3 tests / 343 assertions）

| 检查 ID | 内容 | 断言 | 结果与关键数据 |
|---|---|---|---|
| B12-R2-4 | 100 件收藏详情实时 3D + 阴影 + 列表懒加载 | 305 | PASS。100 件全部实时 3D 就绪（100/100，avg 824ms，max 1725ms），每件单 canvas、静态层隐藏、关闭后 ctx created==lost；列表懒加载 `atTop 9 → 50 → 70 → 90 → 100`，破图 0；10 件阴影采样全部有投影（ratio 1.43%–3.67%，alphaAvg 33.76–38.11）；抽样截图 `round2/collection/detail-{his,geo,mor,bio,che}-*.jpg` |
| B12-R2-5 | GLB 6 种故障回退 768 静态图 | 31 | PASS。见下表；截图 `round2/fault-*.jpg` |
| B12-R2-6 | 断网占位/重试回归 + 弱网 480kbps 回归 | 7 | PASS。断网（另一藏品）：占位 192 + 重试，离线重试仍占位；联网重试实时 3D（单 canvas，ctx 3/2→关闭 3/3）；弱网 480kbps 14,321ms 出实时 |

GLB 故障矩阵（每条均为 `fell=true`：回退 768 静态图，`canvas=0`，ctx created==lost，无未处理异常）：

| 藏品 | 注入故障 | 回退耗时 | 预期/实际异常 |
|---|---|---|---|
| his-006 兵马俑残片 | HTTP 500 | 1,115 ms | 1 failedResponse 500 + 1 console error（符合预期） |
| his-007 丝绸卷 | 挂起不响应（18s 超时） | 18,538 ms | 1 failedRequest `ERR_ABORTED`（超时主动取消） |
| his-008 青花瓷片 | 200 返回畸形内容 | 628 ms | 无 |
| his-009 指南针 | 连接中断 `ERR_FAILED` | 710 ms | 1 failedRequest `ERR_FAILED` + 1 console error |
| his-010 老式电话机 | 200 空 body | 648 ms | 无 |
| his-011 青铜鼎 | 204 无内容 | 664 ms | 无 |

### 3.3 Round 2C（`scripts/round2c.mjs`，6 tests / 87 assertions）

| 检查 ID | 内容 | 断言 | 结果与关键数据 |
|---|---|---|---|
| B12-R2-7 | 快速连续开关/切换藏品 + 页面隐藏返回 | 10 | PASS。8 件不同藏品以 65ms 间隔开关（交替用关闭按钮/遮罩），结束无残留 `.collection-detail`/canvas/slot，ctx created==lost；同一藏品 `his-005` 6 次 45ms 间隔开关仍平衡；最终打开正常实时 3D+阴影（1 canvas）后关闭平衡；期间 0 console error/pageerror；打开 `his-003` 实时 3D 后 `history.back()`：详情关闭、canvas=0、slot=0、ctx created==lost、路由离开收藏；`history.forward()` 返回后可重开实时 3D 并关闭平衡 |
| B12-R2-8 | 反复进出伙伴页 + 试穿 6 轮 | 11 | PASS。6 轮均伙伴 3D 就绪 + 点击「云纹研学衣」出试穿条 + look `top=b7-coat-cloud` 生效；场景池指标：created 恒为 2（第 2→6 轮增量 **0**），active 最大 **2**，返回首页 canvas 恒 ≤1（1→0），disposed 1（第 4 轮回收），JS 堆第 2→6 轮增量 **-13.6 MB**，DOM 节点 312→310，0 console error/pageerror |
| B12-R2-9-375x812-dpr2 | 视口矩阵 375 × DPR2 | 16 | PASS。overflow=0；首页 CTA 在视口内；伙伴 hero canvas `{l:24,t:164,r:351,b:491,w:327,h:327}`；试穿条 `{l:16,r:359,w:343}`；商店弹层 `{l:0,t:110,r:375,b:812}`；收藏 9 格/5 列/minW 62.19/maxR 350；详情卡 `{l:39,t:138,r:337,b:674}`、canvas `110×123` 在卡内、阴影开启/无开关/静态层隐藏、关闭平衡 |
| B12-R2-9-375x812-dpr3 | 视口矩阵 375 × DPR3 | 18 | PASS。同上 + 375 DPR3 长列表：展开 100 格 overflow=0；滚动 33%/66%/100% 渲染 55/85/100 张、破图 0，截图 `round2/vp/375x812-dpr3-05-list-bottom.jpg` |
| B12-R2-9-430x932-dpr2 | 视口矩阵 430 × DPR2 | 16 | PASS。overflow=0；hero `327×327`；试穿条 `{l:16,r:414,w:398}`；商店弹层 `{l:0,t:133,r:430,b:932}`；收藏 minW 71.31/maxR 401.5；详情卡 `{l:44,t:159,r:386,b:773}`、canvas `126×141`、阴影开启 |
| B12-R2-9-430x932-dpr3 | 视口矩阵 430 × DPR3 | 16 | PASS。同上，无溢出/无 console error/0 失败请求 |

截图位于 `screenshots/round2/vp/{375x812,430x932}-dpr{2,3}-0{1..4}-*.jpg`（375 DPR3 另有 `-05-list-bottom.jpg`）。

---

## 4. 缺陷清单（P0–P3）

> 机读版：`defects.json` / `defects.csv`。上轮 DEF 回归状态附在 `defects.json → regression`。

### QA-B12-01 · P1 · `updates/version.json` 的 `packages.apk` 仍指向旧包 2.1.4/2014（DEF-01/02 未完全关闭）

- **轮次**：第一轮（B12-R1-1）
- **复现步骤**：
  1. `git checkout 8c8f0c9fd2a79c54b938f6b42674c191f2115142`；
  2. 查看 `updates/version.json` 的 `packages.apk`；
  3. 查看 `updates/apk/` 目录与 `updates/apk/README.md`；
  4. 运行 `npm run check-version`。
- **期望**：`packages.apk` 指向 beta.12/2025 的 APK（`url` 如 `apk/spacetime-2.1.5-beta.12-2025.apk`，`size: 41853922`，`sha256: c977a78e…c07c2aa`）；`updates/apk/` 下存在对应 APK；`check-version` 能校验该字段。
- **实际**：
  - `updates/version.json` 顶层已更新（`apkVersionName: 2.1.5-beta.12`, `apkVersion: 2025`, `contentVersion: 2026121503`），但：
    ```json
    "apk": {
      "url": "apk/spacetime-2.1.4-2014.apk",
      "sha256": "2b9381796d0b2c4de87512a5b6db400434c0178fa67aaffc236e5cbb7a16789f",
      "size": 14139420
    }
    ```
  - `updates/apk/` 仅 `README.md`，无任何 `.apk`（`updates/apk/README.md` 明确要求「必须与 `updates/version.json` 的 `packages.apk.url` 一致，并把真实 sha256 填到 `packages.apk.sha256`」）；
  - `npm run check-version` 仍 EXIT=0（脚本 L77–L126 只校验顶层版本字段，不校验 `packages.apk`）。
- **影响范围**：应用内更新检查/云更新下发链路会把旧版 `2.1.4 / 2014` APK 当作 beta.12 的安装包；beta.12 的 APK 覆盖升级不可达；校验和与任务口径 APK 不一致。
- **证据**：`data/round1.json` → `checks[B12-R1-1].detail`、`logs/round1.log`、`logs/check-version.log`、`updates/version.json`、`updates/apk/README.md`。
- **建议**：打包后把 beta.12 APK 放入 `updates/apk/` 并更新 `packages.apk` 的 `url/size/sha256`；在 `scripts/check-version.mjs` 增加对 `packages.apk` 存在性/文件名版本号/大小的校验，防止再次漏更。
- **备注**：本环境无 adb、无 APK 文件，安装/覆盖升级本身未验证。

### QA-B12-02 · P3 · 弱网 480kbps 首开详情耗时临界（18,188 ms，超 18s 阈值 188ms）

- **轮次**：第一轮（B12-R1-5），第二轮 B12-R2-6 复测通过（14,321 ms）
- **复现步骤**：
  1. 打开 `http://127.0.0.1:8972/#/packageQuiz/collection/collection`（新 context，阻断 SW，仅拥有 `his-001`）；
  2. CDP `Network.emulateNetworkConditions`：`latency=120`，`downloadThroughput=uploadThroughput=480*1024/8` B/s；
  3. 点击未看过的「燧石火种」详情，计时到实时 3D 就绪（`.collection-live-slot.is-ready`）。
- **期望**：≤ 18,000 ms 出实时 3D。
- **实际**：5 次归档实测：18,188 / 14,321 / 14,164 / 17,224 / 14,003 ms；全部成功出实时 3D（非静态回退、0 console error），但第 1 次超阈值 188 ms。GLB 单文件 277,368 B，弱网下传输 12.0–15.1 s。
- **影响范围**：极弱网首开详情可能略超 18s 验收线；不阻断功能（详情 GLB 超时兜底为 18s，见 B12-R2-5 `his-007` 18,538ms 回退静态图），但临界时可能触发超时回退静态图。需注意软件渲染（SwiftShader）会放大耗时。
- **证据**：`data/round1.json` → `checks[B12-R1-5].detail`、`data/round2b.json` → `checks[B12-R2-6].detail.weak`、`logs/weaknet-supplement.log`、`screenshots/round1/05-weaknet-480kbps-loading.jpg`、`06-weaknet-480kbps-live.jpg`。
- **建议**：可保持现状并在验收口径注明“软件渲染环境 ±1s 抖动”，或把详情 GLB 超时与验收阈值统一上调到 20–25s / 进一步压缩 GLB。

### QA-B12-03 · P3 · 审核件「全部购买」被拒 toast 仍用旧词「成就待定」，且主按钮未置灰/隐藏

- **轮次**：第一轮（B12-R1-8）
- **复现步骤**：
  1. 新档进入伙伴页货架，滑到含审核件的分类（如发夹「宪法书签流苏发夹」标「内容审核中」）；
  2. 点击该审核件（进入试穿/待购状态），点击底部「全部购买」；
  3. 观察弹层/toast。
- **期望**：文案与现有术语一致（「内容审核中」），审核件不进入可购买集合或主按钮明确禁用。
- **实际**：购买被正确拒绝（未扣金币、未发放），toast 显示「含成就/套装解锁或成就待定件，无法购买」；按钮仍以主按钮样式展示「全部购买」。
- **影响范围**：仅文案与交互提示不一致，不影响资产/发放正确性（已断言审核 14 件永不发放）。
- **证据**：`screenshots/round1/11-shelf-after-grant.jpg`（toast 可见）、`data/round1.json` → `checks[B12-R1-8].detail`。
- **建议**：toast 改为「含成就/套装解锁或内容审核中件，无法购买」；审核件试穿时隐藏/禁用「全部购买」。

### 上轮 DEF 回归状态

| 上轮项 | 状态 | 说明 |
|---|---|---|
| DEF-01/02 版本口径 | **部分修复（未关闭）** | 四处版本 + version.json 顶层 + check-version 已对齐；`packages.apk` 仍旧包 → QA-B12-01（P1） |
| DEF-03 断网占位/重试 | **已修复** | B12-R1-2（10 断言）与 B12-R2-6 回归均通过 |

---

## 5. 观察项（不计缺陷）

- **OBS-01（his-005 阴影贴边）**：B12-R1-3 中 `his-005 竹简` 阴影采样 `touchesEdge=true, maxX=1`，其余 3 件 `false`；alphaAvg 36.38、ratio 2.50% 与其他件一致。对比 `shadow-live-his-005.jpg` / `shadow-static-his-005.jpg`，画面未见明显截断，仅提示阴影边界几乎贴到采样区域右缘，后续若调整相机/地面范围需留意。
- **OBS-02（375 宽收藏网格 5 列）**：375×812 下收藏网格为 5 列，单格宽约 62.2px（≥60 断言线），无横向溢出，长名称以省略号截断（如「恐龙化石…」「人体骨骼…」）；430 宽下为 71.3px。触控尺寸仍可点击（实测点击命中正常），若面向更低分辨率机型可评估降为 4 列。
- **OBS-03（WebGL 场景池回收节奏）**：B12-R2-8 前 3 轮场景池维持 2 个活跃场景（首页 + 伙伴），第 4 轮回收其一（`active=1, lost=1, disposed=1`），此后稳定；created 全程 2、不增长，无泄漏。属池化策略，非缺陷。
- **OBS-04（超时兜底时长）**：B12-R2-5 `his-007` 挂起场景在 18,538ms 回退 768 静态图（预期 GLB 超时 18s + 渲染收尾），期间无异常；与 QA-B12-02 的 18s 阈值存在耦合，修改超时需同步评估弱网体验和超时回退体验。

---

## 6. 统计口径与预期注入

| 脚本 | 文件 | tests | assertions | 失败 tests | 失败 assertions | consoleErrors | failedResponses | pageErrors | failedRequests |
|---|---|---|---|---|---|---|---|---|---|
| 第一轮 | `data/round1.json` | 9 | 103 | 2 | 3 | 0 | 0 | 0 | 4（R1-4 主动 abort GLB，预期注入） |
| 第二轮 A | `data/round2a.json` | 3 | 59 | 0 | 0 | 0 | 0 | 0 | 0 |
| 第二轮 B | `data/round2b.json` | 3 | 343 | 0 | 0 | 0 | 0 | 0 | 0 |
| 第二轮 C | `data/round2c.json` | 6 | 87 | 0 | 0 | 0 | 0 | 0 | 0 |
| **第二轮小计** | | **12** | **489** | **0** | **0** | **0** | **0** | **0** | **0** |
| **两轮合计** | | **21** | **592** | **2** | **3** | **0** | **0** | **0** | **4（预期注入）** |

- 第一轮失败断言 3 条：B12-R1-1 两条（`packages.apk.url`、`packages.apk` 大小与 sha256）→ QA-B12-01；B12-R1-5 一条（elapsed 18,188ms > 18,000ms）→ QA-B12-02。
- 故障注入类检查（B12-R1-2 / R1-4 / R2-5 / R2-6）使用独立 context，预期内的 4xx/5xx 或网络中断记录在各检查的 `detail.expected` / `detail.expectedInjected` 中，不污染主统计桶。
- 附加专项检查（非 Playwright 断言计数）：`npm run check-version`（1 项，EXIT=0）、`npm run test:xingya`（148 tests / 148 pass）、弱网补充实测（3 次，`logs/weaknet-supplement.log`）、截图目视复核（47 张截图）。

---

## 7. 交付物索引（均位于 `reports/qa/beta12/`）

| 路径 | 内容 |
|---|---|
| `REPORT.md` | 本报告 |
| `defects.json` / `defects.csv` | 缺陷清单（含上轮 DEF 回归状态） |
| `data/round1.json` | 第一轮原始结果（9 检查，103 断言，含证据 detail） |
| `data/round2a.json` / `round2b.json` / `round2c.json` | 第二轮原始结果（12 检查，489 断言） |
| `data/{achievements,new-items,collectibles}.json` | 从该 commit 源码提取的成就契约（23/100/14）、118 新服饰、100 藏品夹具 |
| `logs/check-version.log` / `unit-test.log` | 仓库自带检查原始输出 |
| `logs/round1.log` / `round2a.log` / `round2b.log` / `round2c.log` | 各轮汇总日志（含预期注入项） |
| `logs/weaknet-supplement.log` | 弱网 480kbps 补充 3 次实测原始输出 |
| `scripts/{lib,round1,round2a,round2b,round2c}.mjs` | 可复跑脚本（Playwright，指向 `http://127.0.0.1:8972/`） |
| `screenshots/round1/`（20 张） | 关于页版本、DEF-03 三态、弱网加载/完成、阴影 live/static 各 4、成就墙前后、货架/商店锁定与 toast、老档补发 |
| `screenshots/round2/`（27 张） | 货架总览、组合穿搭、5 类藏品详情、3 类故障回退、四视口各 4 张 + 375 DPR3 长列表底部 |

### 复跑方式

```bash
cd /workspace/space-time-explorer-k8a93d0b
# 服务（已有则复用）：完整地址 http://127.0.0.1:8972/
PORT=8972 SITE_ROOT=dist/build/h5 node scripts/serve-site.cjs

node reports/qa/beta12/scripts/round1.mjs
node reports/qa/beta12/scripts/round2a.mjs
node reports/qa/beta12/scripts/round2b.mjs
# round2c 支持分段：R2C_ONLY=7|8|9，R2C_PREFIX=round2cX
node reports/qa/beta12/scripts/round2c.mjs
```

---

## 8. 限制与未覆盖

1. **Android APK**：无 adb、无 APK 文件，安装/冷启动/覆盖升级/原生 WebView 3D 性能均未验证；以生产 H5 等价验证替代。
2. **渲染环境**：SwiftShader 软件 GL，3D 耗时与弱网首开时间会高于真机硬件 GL；阴影观感基于软件渲染截图。
3. **真机弱网**：以 CDP 限速模拟 480kbps/120ms，不含真实移动网络抖动与丢包。
4. **测试夹具**：成就/旧档/收藏数据通过 Pinia 注入真实 store 并持久化，触发真实业务逻辑与页面渲染；未逐题答题刷满 23 个成就全部进度，但 23 个定义、100 个绑定、14 个审核件、锁定/发放/补发/闩锁链路均已覆盖。
5. **代码状态**：未修改任何业务代码、未打包、未 push；`git status --short` 仅有未跟踪的 `reports/qa/`。
