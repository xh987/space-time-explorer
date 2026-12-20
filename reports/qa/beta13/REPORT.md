# space-time-explorer 2.1.5-beta.13 两轮复测报告（A 方案衣橱 / 商店抽屉）

- 测试对象：`feat/xingya-beta9` 分支 commit `7e9092fa0acf2f1d4b817dd3d2a6cbc448ad5c9a`（显式 checkout 到本地分支 `qa/beta13-7e9092f`，**未使用分支 tip**）
- 测试产物：H5 归档 `/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-beta13/xingya-h5-beta13-7e9092f.tar.gz`
  - 实测 `size = 44,780,133 B`、`sha256 = bb70ca92f26cff4c59ca4aa586c4e6b9be4c9c379bb0fb0edc29b76d45d70777`、`2206` 个文件（与任务口径一致）
  - 解压至 `/tmp/beta13-h5/h5`；`version.json`：`version: 9908293dcabc`，`sw: v2.1.5-beta.13-9908293d`
- 本地服务完整地址：**`http://127.0.0.1:8973/`**（`PORT=8973 SITE_ROOT=/tmp/beta13-h5/h5 node scripts/serve-site.cjs`，PID 7777 后台运行中）
- 测试日期：2026-12-20（Asia/Shanghai）；测试环境：Node v22.23.4、Google Chrome 157.0.8103.38（headless + SwiftShader 软件 GL）、Playwright 1.67.0-alpha-2026-12-17
- 约束遵守：未修改业务代码、未 push、未打包；工作树仅未跟踪 `reports/qa/`，HEAD 即目标 commit

### 关于 APK（未验证声明）

APK 已产出，但本环境**没有 adb、也没有 APK 文件**，因此：

> **APK 安装、冷启动与覆盖升级均未验证。** 本报告全部结论来自该 commit 对应 H5 归档（生产构建、`v2.1.5-beta.13-9908293d`）的等价验证（移动视口 375/430 × DPR2/3、触控模式）。

---

## 0. 结论摘要

| 轮次 | 范围 | 测试数 | 断言数 | 失败测试 | 失败断言 | consoleErrors | failedResponses | pageErrors | failedRequests |
|---|---|---|---|---|---|---|---|---|---|
| 第一轮 | A 方案衣橱/商店抽屉重点复测（含上轮 2 个 P3） | 8 | 123 | 0 | 0 | 0 | 0 | 0 | 6（均为 R1-2 主动 reload 取消的预取，预期） |
| 第二轮 | 全量回归（版本/205 上架/118 服饰/成就/旧档/100 收藏 3D/故障/四视口） | 12 | 541 | 0 | 0 | 0 | 0 | 0 | 0 |
| **合计** | | **20** | **664** | **0** | **0** | **0** | **0** | **0** | **6（预期注入）** |

**第一轮结论：通过（1 个新 P2，不阻断装入 beta.13；上轮 2 个 P3 均已修复验证通过）**

- 默认全收起、14 行分类信息（当前穿戴/已得/总数/未得数/获取提示与色调）、一次只展开一类、切换/全部收起/回到上次/上次分类记忆/跨试穿-商店偏好（分类+筛选）全部通过；205 上架 / 258 登记 / 19 槽位 / 86 金币 / 99 成就 / 13 审核 / 2 待定 / 5 套装口径一致。
- 展开只渲染当前分类，滚动按 12 一批追加（46 件：12→24→36→46），收起后 0 卡片；搜索（名称/获取方式）、筛选（全部/已得/未得）、空态与清空筛选通过。
- 三列纵向网格；375/430 无横向溢出；dock 按钮命中测试全部落在按钮自身（375 下浮钮与 dock 右缘相交但 z 层级正确、不遮挡）；卡片操作热区高 44px。
- 试穿/穿戴/购买/取下/金币不足/成就待定/内容审核中/套装/`mor-007` 隐藏/潜水盔清件/事务闸门全部通过。
- 上轮 P3-1 修复：审核件被拒 toast 文案已是「内容审核中，暂不可购买」，构建产物中旧文案「成就待定件，无法购买」0 处，新文案存在。
- 上轮 P3-2 修复：无任何可购项时「购买 0」按钮 `data-disabled=true / aria-disabled=true / is-disabled`，点击不提交（不扣款、不入库、不弹确认）；混合试穿只结算金币件并保留锁定预览。
- **新缺陷 QA-B13-01（P2）**：衣橱**详情弹层**内点击主按钮触发的 `uni.showToast`（fixed z-index 999）被 `.pw-modal-mask`（fixed z-index 1200，全屏遮罩）盖住，500ms 时 toast `opacity:1` 仍不可见（审核中/成就待定/套装/金币不足均受影响）；功能与数据正确，**不阻断装入 beta.13**，建议 beta.13 前修复。

**第二轮结论：通过（12 tests / 541 断言，0 失败，0 consoleErrors，0 failedResponses，0 pageErrors，0 非预期 failedRequests）**

- 版本：`package.json` / `src/manifest.json` / `android/app/build.gradle` / 关于页 / `updates/version.json` 顶层均为 `2.1.5-beta.13 / 2026`；`npm run check-version` EXIT=0；`npm run test:xingya` **158 tests / 158 pass / 0 fail**（含 beta13 衣橱 519 行单测）。`updates/version.json → packages.apk` 仍指 `2.1.4/2014`（已知发布前待办，本轮不计新缺陷）。
- 205 件上架逐分类全量渲染不重不漏、状态分布与数据契约一致；118 件新服饰 117 件在架（仅 `mor-007` 隐藏）；14 槽位各抽样 1 件试穿（mask↔glasses 按既有互斥规则自动替换 1 件，最终保留 13 件、可购 8 件 1410 金币）。
- 成就：3 个普通成就 13 件发放并写账本、审核 4 件只闩锁不发放、抽屉行/分组/工具条联动；二次进入 owned 与账本不重复（期间其他经典成就批量结算使金币 500→780、经验 120→295、成就 4→15，属正常结算）。老档（beta.10）37 owned/19 层/6 收藏/23 残片/5 旧成就保留、不误发 88 件、抽屉出现「我的旧款」仅回显已拥有；30 题老档首次进入补发 5 件音符发夹、保留旧账本/旧成就/金币，重进不重复。
- 收藏：100/100 实时 3D 就绪（avg 801ms / max 1287ms），单 canvas、阴影开启、关闭后上下文平衡；列表懒加载 9→50→70→90→100 无破图；10 件阴影采样均有投影（ratio 1.43%–3.67%）。
- GLB 6 种故障全部回退 768 静态图：500 966ms / 超时 19,211ms / 畸形 633ms / 中断 652ms / 空 200 664ms / 204 707ms，上下文全部 created==lost。
- 断网占位/离线重试/联网重试回归通过；弱网 480kbps 14,273ms 出实时 3D（≤18s）。
- 四视口 430/375 × DPR2/3：首页、伙伴 3D/衣橱（收起+展开+试穿 dock 命中）、商店抽屉、收藏详情（实时 3D+阴影）全部无横向溢出、组件在视口内、dock 可命中；consoleErrors/failedResponses/pageErrors 全 0；375 DPR3 长列表 100 格懒加载无破图。

---

## 1. 环境与版本

| 项 | 实测 |
|---|---|
| 仓库 / 工作区 | `/workspace/space-time-explorer-k8a93d0b` |
| commit | `7e9092fa0acf2f1d4b817dd3d2a6cbc448ad5c9a`（`fix(xingya): beta.13 衣橱商店抽屉…` 系列；本地分支 `qa/beta13-7e9092f`） |
| 版本 | `2.1.5-beta.13 / 2026`（package.json、manifest、gradle、关于页、updates 顶层） |
| H5 归档 | 44,780,133 B，sha256 `bb70ca92…70777`，2206 文件；SW `v2.1.5-beta.13-9908293d`；`version: 9908293dcabc` |
| 服务 | `http://127.0.0.1:8973/`（生产 H5 归档） |
| `npm run check-version` | EXIT=0：2.1.5-beta.13 / versionCode 2026 / 内容版本校验通过（`logs/check-version.log`） |
| `npm run test:xingya` | `# tests 158 / # pass 158 / # fail 0`（`logs/unit-test.log`），含 `tests/xingya-beta13-wardrobe.test.js` |
| `updates/version.json` | 顶层 `apkVersionName: 2.1.5-beta.13`、`apkVersion: 2026`；`packages.apk` 仍为 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B）→ **已知发布前待办，不计新缺陷** |
| 设备 | `which adb` 无结果；无 APK 文件 → 安装/升级未验证 |

---

## 2. 第一轮：A 方案衣橱 / 商店抽屉重点复测

数据：`data/round1.json`，脚本：`scripts/round1.mjs`，截图：`screenshots/round1/`（17 张）。

| 检查 ID | 内容 | 断言 | 结果 |
|---|---|---|---|
| B13-R1-1 | 口径（205/258/19）+ 默认全收起 + 分类行信息 | 12 | PASS |
| B13-R1-2 | 单开手风琴/切换/全部收起/回到上次/上次分类记忆/跨试穿-商店偏好 | 17 | PASS |
| B13-R1-3 | 只渲染展开分类、滚动分批追加、搜索/筛选/空态 | 17 | PASS |
| B13-R1-4-375x812 | 三列网格/无横向溢出/底部 dock 不被遮挡（375） | 9 | PASS |
| B13-R1-4-430x932 | 三列网格/无横向溢出/底部 dock 不被遮挡（430） | 8 | PASS |
| B13-R1-5 | 试穿/穿戴/购买/取下/金币不足（伙伴页） | 15 | PASS |
| B13-R1-6 | 商店抽屉：入口/返回/购买/金币不足/待定/审核/套装/mor-007/P3-1 | 26 | PASS |
| B13-R1-7 | 潜水盔试穿隐藏→确认清件；锁定件仅预览；P3-2 | 19 | PASS |

### 2.1 数据口径与默认收起（B13-R1-1）

- 数据契约（`scripts/data-dump.mjs`，`data/wardrobe-contract.json`，`logs/data-contract.log`）：**19 槽位 / 258 条登记 / 205 件上架 / 14 个展开分类**；205 = 金币 86 + 成就 99 + 审核 13 + 待定 2 + 套装 5；14 分类分项求和与总数一致；118 件新服饰中 117 件在架，唯一隐藏 `cw4-clip-flag`（mor-007）。
- 新档进入伙伴页：总览口径条 `上架 205 件 · 86 件金币 · 112 件成就/审核 · 2 件待定 · 5 件套装`；工具条副标题 `已拥有 0/205 · 一次只展开一类`；14 行 `aria-expanded=false`、0 卡片/0 网格/无展开面板、「全部收起」禁用、无「回到上次」；旧横向 `.partner-chip/.partner-trybar/.partner-slot-list/.partner-slot-scroll` 均为 0。
- 14 行逐行与数据契约一致（名称、`0/总数`、`未得 X`、`未穿戴`、获取提示与 tone）。示例：发夹 `0/46 · 未得 46 · 8 件审核中`、眼镜 `0/15 · 未得 15 · 10 件可购`、头饰 `0/34 · 未得 34 · 13 件可购`。4 个分组：`头部造型 0/120`、`身上穿搭 0/29`、`随行搭配 0/43`、`更多细节 0/13`。
- 截图：`screenshots/round1/01-collapsed-430.jpg`。

### 2.2 手风琴与偏好（B13-R1-2）

- 打开发夹：概要 `发夹 · 0/46`，副文 `已得 0/46 · 8 件审核中，暂不可购买 · 38 件成就`；仅 1 个展开面板/1 个网格（3 列），首批 12 张；底部 `共 46 件 · 已显示 12 件 · 继续下滑加载更多`；持久化 `openCategory=hairClip, lastCategory=hairClip`；滚动到底 → 24 张。
- `‹ 全部分类`：卡片清零、总览恢复、`回到上次：发夹 ›`、`openCategory=null`。
- 切到眼镜：仅 1 个面板/1 个概要（`眼镜 · 0/15`）、12 张；`全部收起` 后 `回到上次：眼镜 ›`。
- 刷新（收起态）：保持收起并保留 `回到上次：眼镜 ›`；点它重开眼镜；展开态刷新自动恢复眼镜（`openCategory=glasses`）。
- 跨页：伙伴页切到上衣 + 「未得」→ 商店抽屉自动展开 `上衣 · 0/13`、筛选 `missing`、12 张；商店内改耳饰 +「已得」→ 空态 `这一栏暂时没有单品`，偏好写回 `ear/owned`；关闭后重新从首页进入伙伴页（新实例）→ 自动展开 `耳饰 · 0/8` + 已得筛选、空态一致；收起后 `回到上次：耳饰 ›`。
- 截图：`02-accordion-last-entry.jpg`、`03-hairclip-expanded.jpg`。

### 2.3 懒加载 / 搜索 / 筛选（B13-R1-3）

- 拥有并穿戴「史官明镜」：眼镜行 `当前 · 史官明镜`、`1/15`、`未得 14`、`10 件可购`；分组 `头部造型 1/120`。
- 眼镜：首批 12 张；搜索「史官明镜」→ 1 张，`穿着中 / 使用中`；已得筛选 → 1 张；未得 14 → 12 张 + `剩余 2 件`，滚动补全 14 件后提示 `共 14 件 · 已显示 14 件` 且无「加载更多」；切回全部重置为 12 张。
- 发夹 46 件：滚动批次严格为 **12 → 24 → 36 → 46**，首屏仅挂 12 张卡（12 个 .pw-art-fill），全部加载后 `共 46 件 · 已显示 46 件`，无「加载更多」。
- 搜索：`宪法` → 1 件审核件（flag 审核中 / 按钮 审核预览）；`审核` → 8 件审核件；`三百星远征` → 2 件成就件（含东方红卫星发夹 / 成就预览）；`zzzz-no-such` → 0 张 + `没找到这个名字` + `清空筛选`；清空后输入框空、全部 46、重新分页 12；`五星红旗`（mor-007）→ 0 张且 DOM 无 `cw4-clip-flag`；收起后 0 卡片。
- 截图：`03-hairclip-expanded.jpg`。

### 2.4 版式（B13-R1-4）

| 视口 | 页面溢出 | 网格列/卡片 | 卡片最小宽 | 操作热区高 | 试穿 dock | 浮钮与 dock | dock 命中 |
|---|---|---|---|---|---|---|---|
| 375×812 DPR2 | 0 | 3 列 / 12 张 | 100px | 44px | l17 r358 t652 b717（h65） | 相交（浮钮 295–359 × 660–724） | 清空/购买 720 均 `true`，真实点击生效 |
| 430×932 DPR2 | 0 | 3 列 / 12 张 | 117px | 44px | l19 r411 t713 b777（h64） | 不相交（浮钮 t780） | 同上 |

- 两档视口分类行/面板/滚动容器均无横向溢出；375 截图 `04-375x812-collapsed.jpg`、`05-375x812-expanded-hairclip.jpg`、`06-375x812-tryon-dock.jpg`；430 对应 `04-430x932-*`、`05-430x932-*`、`06-430x932-*`。

### 2.5 试穿/穿戴/购买/取下/金币不足（B13-R1-5）

- 基线 5000 金币、拥有并穿戴「史官明镜」。眼镜内试穿「极光护目镜」（200 金币）：卡片 `试穿中 / 取消试穿`；`layers/coins/owned` 不变；dock `试穿 1 件 · 可购 1 件 · 200 金币` + 清空/购买 200。
- 点购买：金币 5000→4800，入库并立即穿上（flag `穿着中`、action `使用中`），试穿态清空、拥有数 2/205，toast `已购入 1 件 · 200 金币`。
- 穿戴「史官明镜」：换上、不扣金币；卡片主区打开详情（`当前穿着中 / 取下当前件`）→ 取下后 `layers.glasses=''`、拥有权保留、toast 含「已取下…拥有权已保留」。
- 金币改为 10 后试穿「云纹研学衣」（190 金币）：卡片副文案提示还差；点购买 → toast `金币不足 · 整单还差 180`，不扣款不入库。
- 截图：`07-tryon-poor.jpg`。

### 2.6 商店抽屉（B13-R1-6）

- 商店总览入口卡片：`进入伙伴单品衣橱 14 个分类 · 205 件在售 · 金币 / 成就 / 套装件分开筛选`；进入后 `.pw.is-shop`：`‹ 返回商品总览`、工具条 `已拥有 0/205 · 按分类购买与穿戴`、口径条、dock `余额 5000 金币 … 完成`、14 分类、商品总览滚动区隐藏。
- 返回商品总览：子视图关闭、商店层保留、滚动位置保留（260→260，误差 ≤2px）。
- 眼镜金币件「极光护目镜」购买：扣 200、入库并穿上、卡片 `穿着中/使用中`、toast 含「已获得」、dock 余额 4800。
- 审核件「宪法书签流苏发夹」：卡片 `审核中 / 审核中`；详情 `内容审核中…不能购买、正式穿戴或视为已拥有`；点主按钮 → toast 文本为 **`内容审核中，暂不可购买`**（不含旧词），不扣款不入库 → **P3-1 修复通过**；但该 toast 在截图中不可见（见 QA-B13-01）。
- 待定件 `b6-badge-perfect-star`：`待定 / 成就待定`；详情 `只可预览，不会出售或发放`；点击 → toast `成就待定，暂不可获得`，不扣款不入库。
- 套装件 `history-bg`：`套装 / 集满解锁`；详情展示 `集齐…6 件外观` 条件；点击仅提示条件，不扣款不入库。
- 金币改 5：金币不足件按钮 `金币不足`（poor 样式），点击 → toast `金币不足 · 还差 X`；详情主按钮 `金币不足 · 还差 X`；无扣款/入库。
- `mor-007`：搜索「五星红旗」0 卡、DOM 无 `cw4-clip-flag`、商店总览行 0；「完成」关闭抽屉回到总览。
- 构建产物核查：`成就待定件，无法购买` 0 处；`含内容审核中或已锁定的件，无法购买` 存在。
- 截图：`08-shop-drawer-collapsed.jpg`、`09-shop-review-detail.jpg`、`09-shop-review-toast.jpg`、`09c-toast-behind-modal-500ms.jpg`。

### 2.7 潜水盔与 P3-2（B13-R1-7）

- 试穿「深海潜水盔」（720 金币）：横幅 `试穿潜水盔会暂时隐藏眼镜、面饰、耳饰、发夹；购买后才会真正取下。`；试穿不落档（眼镜仍 `history-glasses`、潜水盔未入库未扣款）；眼镜行 `试穿中隐藏 · 史官明镜`；眼镜卡片 `is-hidden / 试穿隐藏 / 试穿时隐藏，未改存档 / 使用中`；dock `试穿 1 件 · 可购 1 件 · 720 金币`。
- 购买 → 确认层 `整单含潜水盔 / 确认购买 1 件？ / 合计 720 金币 / 潜水盔会真正取下眼镜、面饰、耳饰、发夹`；确认前不改档；确认后金币 5000→4280、潜水盔入库并穿上、`layers.glasses=''`、眼镜拥有权保留、toast `已购入 1 件 · 720 金币` + `已自动摘下史官明镜`。
- 取下潜水盔后 `layers.headwear=''`、`layers.glasses=''`（眼镜不自动恢复）、双方拥有权保留。
- 仅锁定件试穿（审核发夹 + 待定徽章 + 套装背景 + 成就耳饰）：dock `试穿 4 件 · 可购 0 件 · 0 金币 另有 4 件仅预览，不计入金额…`；购买按钮 `data-disabled=true / aria-disabled=true / is-disabled / 购买 0`；脚本触发点击后 0 扣款、0 入库、不弹确认、4 件预览保留 → **P3-2 修复通过**。
- 追加金币上衣后：`试穿 5 件 · 可购 1 件 · 190 金币 另有 4 件仅预览`；结算只扣 190、只入库上衣，锁定 4 件不入库；toast 含「另有 4 件仅预览保留」；事务层 `buyPartnerLayer/buyPartnerLayers` 对审核/套装均返回 `ok=false, reason=locked`。
- 截图：`10-diver-confirm.jpg`、`11-after-diver-remove.jpg`、`12-locked-only-dock.jpg`。

---

## 3. 第二轮：全量回归

数据：`data/round2a.json`（`scripts/round2a.mjs`，2 tests/73）、`data/round2a2.json`（`scripts/round2a2.mjs`，3 tests/35）、`data/round2b.json`（`scripts/round2b.mjs`，3 tests/343）、`data/round2c.json`（`scripts/round2c.mjs`，4 tests/90）。

| 检查 ID | 内容 | 断言 | 结果 |
|---|---|---|---|
| B13-R2-1 | 版本/归档/检查脚本/已知 APK 指针 | 12 | PASS |
| B13-R2-2 | 205 上架逐分类全量渲染 + 118 覆盖 + 14 槽位抽样试穿 | 61 | PASS |
| B13-R2-3 | 成就达成发放 13 件/审核 4 件不发放/抽屉联动/幂等 | 12 | PASS |
| B13-R2-4 | beta.10 旧存档升级 + 抽屉「我的旧款」+ 3D | 16 | PASS |
| B13-R2-5 | 老档首次进入补算补发 5 件 + 幂等 | 7 | PASS |
| B13-R2-6 | 100 件收藏：懒加载 + 逐件实时 3D/阴影/上下文 | 305 | PASS |
| B13-R2-7 | GLB 6 种故障回退 768 静态图 | 31 | PASS |
| B13-R2-8 | 断网占位/重试回归 + 弱网 480kbps | 7 | PASS |
| B13-R2-9-430x932-dpr2 / dpr3 / 375x812-dpr2 / dpr3 | 四视口版式与 console/网络/上下文 | 22+22+22+24 | PASS |

### 3.1 版本与归档（B13-R2-1）

- commit `7e9092f…`、package `2.1.5-beta.13`、manifest `2.1.5-beta.13 / 2026`、gradle `versionName "2.1.5-beta.13" / versionCode 2026`、关于页 `v2.1.5-beta.13`、归档 `version.json` `9908293dcabc / v2.1.5-beta.13-9908293d`。
- 归档 sha256/size/文件数校验通过；`check-version` EXIT=0；`test:xingya` 158/158；`updates/version.json` 顶层 2.1.5-beta.13/2026；`packages.apk` 仍 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B，已知发布前待办）。
- 截图：`screenshots/round2/01-about-beta13.jpg`。

### 3.2 205 件上架与 118 服饰（B13-R2-2）

- 商店抽屉逐分类滚动加载全量渲染，各分类最终卡片数/批次：头饰 34（12/24/34）、发夹 46（12/24/36/46）、眼镜 15（12/15）、耳饰 8、面饰 9、发色 8、上衣 13（12/13）、下装 8、鞋 8、背饰 23（12/23）、手持 20（12/20）、虹膜 2、徽章 6、背景 5；14 类并集 **205**，与契约 205 个 id 完全一致，无重复/缺失，状态分布（金币/成就/审核/待定/套装）逐类一致；118 件新服饰中 117 件在架，`mor-007` 不在 DOM。
- 伙伴页 14 槽位各抽样 1 件（头饰「加冕王冠卡片」、发夹「东方红卫星发夹」、眼镜「星芒镜」、耳饰「叶脉垂坠耳饰」、面饰「护身符面饰」、发色「墨染」、上衣「长袍」、下装「星际长裤」、鞋「帆布鞋」、背饰「披风」、手持「山河卷轴」、虹膜「银河虹膜」、徽章「青铜时序徽」、背景「编年史卷」）逐件点操作 → 均进入 `试穿中/取消试穿`；依次加入后 mask 与 glasses 按既有面部互斥规则自动替换 1 件，最终 dock `试穿 13 件 · 可购 8 件 · 1410 金币 · 另有 5 件仅预览，不计入金额`。
- 截图：`screenshots/round2/02-shop-drawer-census.jpg`、`03-tryon-14-slots.jpg`。

### 3.3 成就与补发（B13-R2-3 / R2-5）

- 注入 30 题 / 120 残片 / 前 10 藏品 / 30 个关卡星标：首次进入闩锁 `ach-first-answers`、`ach-first-ten-collectibles`、`ach-fragments-120`、`ach-content-bronze-review`；普通 13 件全部入库并写入 13 条 `${achId}:${itemId}` 账本；审核 4 件不入库不写账本；金币 500/经验 120 不变；默认初始件 `hat-graduate` 属「我的旧款 1/1」（不在 205 上架计数内）。
- 抽屉联动：`发夹 6/46（未得 40 · 8 件审核中）`、`耳饰 2/8（未得 6）`、`道具 3/20`、`头饰 2/34`；分组 `头部造型 10/120`、`随行搭配 3/43`、`我的旧款 1/1`；工具条 `已拥有 13/205`。已发放的「音符发夹」在抽屉内显示已拥有/穿戴；审核件仍 `审核预览`。
- 成就页 23 卡：3 个普通成就 `已获得` 且奖励 chip 已拥有；审核成就卡 `进度已达成 · 内容审核中`，奖励 chip 未拥有。
- 二次启动：owned 14 不变、发饰账本 13 条不重复、审核件仍未拥有；期间其他经典成就（因种子数据满足条件）批量结算，金币 500→780、经验 120→295、成就 4→15，属正常结算，不影响发饰幂等。
- 老档补算（30 题、旧 owned 2 件、旧成就 `total_100/suit_history`、旧金币账本 `total_100`）：首次进入自动补发 5 件音符发夹（`ah1-clip-music/bow/daisy/pearl/key`），旧账本保留 + 新发饰账本 5 条，金币 500/经验 430 不变；抽屉 `发夹 5/46 · 未得 41 · 8 件审核中`、`已拥有 7/205`；二次启动 owned 与账本不重复、旧账本保留。
- 截图：`round2/04-achievements-after-grant.jpg`、`06-legacy-backfill-drawer.jpg`。

### 3.4 beta.10 旧存档升级（B13-R2-4）

- 旧档（37 owned / 19 层 / 6 收藏 / 23 残片 / 5 旧成就 / 旧金币账本 / 1234 金币 / Lv5 / 430 经验 / totalAnswered 20）：全部保留；未触发补发；88 件非旧档持有的成就绑定件未拥有。
- 进入伙伴页旧外观 3D 正常渲染（上层 `top-robe`、下装 `b7-bottom-star-shorts`、鞋 `b7-shoe-orbit-runner`、发夹 `cw2-clip-molecule`、发色 `hc-ink`）。
- 抽屉：`我的旧款 · 5/5`（`仅已拥有`、概要 `已得 5/5 · 旧款仅回显已拥有，不再出售`），卡片仅已拥有件、按钮为穿戴/使用中、无购买入口；工具条 `已拥有 31/205`；14 分类行计数与旧档持有逐一吻合（头饰 8/34、发夹 3/46、眼镜 2/15、耳饰 2/8、面饰 2/9、发色 2/8、上衣 2/13、下装 2/8、鞋 2/8、背饰 2/23、道具 3/20、虹膜 1/2、徽章 0/6、背景 0/5）；旧档已拥有的审核件（宪法书签流苏发夹）不计入分类已得，`31 上架可计 + 5 旧款 + 1 审核旧持有 = 37`；未拥有的金币件（史官明镜）显示价格与购买态；mor-007 不可见；二次启动状态持久。
- 截图：`round2/05-legacy-drawer.jpg`。

### 3.5 100 件收藏 + 故障 + 弱网（B13-R2-6 / 7 / 8）

- 100/100 详情实时 3D 就绪（avg 801ms，max 1287ms），每件单 canvas、静态层隐藏、关闭后 `ctx.created==lost`；列表首屏 9 格，滚动懒加载 `9→50→70→90→100` 无破图；10 件阴影采样（各学科首尾号）全部有投影：ratio 1.43%–3.67%，alphaAvg 33.76–38.11。
- GLB 故障矩阵（全部 `fell=true`：显示 768 静态图、canvas=0、上下文平衡）：

| 藏品 | 故障 | 耗时 | 预期内异常 |
|---|---|---|---|
| his-006 兵马俑残片 | HTTP 500 | 966 ms | 1 failedResponse 500 + 1 console error |
| his-007 丝绸卷 | 挂起（18s 超时） | 19,211 ms | 1 failedRequest ERR_ABORTED |
| his-008 青花瓷片 | 畸形 200 | 633 ms | 无 |
| his-009 指南针 | 连接中断 | 652 ms | 1 failedRequest ERR_FAILED + 1 console error |
| his-010 老式电话机 | 空 200 | 664 ms | 无 |
| his-011 青铜鼎 | 204 | 707 ms | 无 |

- 断网未缓存详情：本地占位 `is-local-fallback`（webp 192px）+ `图片加载失败｜重试`；离线重试仍占位（ctx 1/1→2/2）；联网重试实时 3D（单 canvas）；关闭后平衡。弱网 480kbps/120ms：**14,273ms** 出实时 3D（≤18s）。
- 截图：`screenshots/round2/collection/detail-*.jpg`（5 张）、`fault-{500,timeout,malformed}-*.jpg`。

### 3.6 四视口矩阵（B13-R2-9）

| 视口 | 溢出（首页/伙伴/商店/收藏） | 衣橱网格 | 试穿 dock | 商店抽屉 dock 命中 | 收藏详情 | console / resp / page |
|---|---|---|---|---|---|---|
| 430×932 DPR2 | 0/0/0/0 | 3 列 12 张 | 命中 ✓ | 命中 ✓ | 卡 44,159–386,773；canvas 126×141；阴影开；ctx 1/1 | 0/0/0 |
| 430×932 DPR3 | 0/0/0/0 | 3 列 12 张 | 命中 ✓ | 命中 ✓ | 同上 | 0/0/0 |
| 375×812 DPR2 | 0/0/0/0 | 3 列 12 张 | 命中 ✓ | 命中 ✓ | 卡 39,138–337,674；canvas 110×123；阴影开；ctx 1/1 | 0/0/0 |
| 375×812 DPR3 | 0/0/0/0 | 3 列 12 张 | 命中 ✓ | 命中 ✓ | 同上；长列表展开 100 格，懒加载 50→85→100，破图 0 | 0/0/0 |

- 每档视口覆盖：首页（CTA 在视口内）→ 伙伴 3D + 衣橱总览（14 行）→ 展开发夹（三列 12 张）→ 搜索并试穿潜水盔（横幅 + dock 命中）→ 商店抽屉（14 分类 + 余额/完成 dock + 展开眼镜）→ 收藏列表 + 首件详情实时 3D/阴影/关闭释放。截图 25 张：`screenshots/round2/vp/{430x932,375x812}-dpr{2,3}-0{1..6}-*.jpg` + `375x812-dpr3-07-list-bottom.jpg`。

---

## 4. 缺陷清单（P0–P3）

> 机读版：`defects.json` / `defects.csv`。

### QA-B13-01 · P2 · 衣橱详情弹层内操作反馈 toast 被遮罩遮挡不可见

- **轮次**：第一轮（B13-R1-6 / R1-7 关联）
- **是否阻断装入 beta.13**：**否**（功能、数据、文案均正确；仅弹层内 toast 反馈不可见）
- **复现步骤**：
  1. 新档进入「我的 → 金币商店 → 伙伴单品衣橱」，打开发夹分类，点审核件「宪法书签流苏发夹」→ 弹出详情弹层（`.pw-detail-sheet`）；
  2. 点击主按钮「审核中」（或任选待定件「成就待定」/套装件「集满解锁」/金币不足件「金币不足 · 还差 X」详情主按钮）；
  3. 观察 0–800ms 屏幕：toast 文本在 DOM 中存在但屏幕上看不到任何提示。
- **期望**：弹层内点击后的拒绝/条件说明 toast 可见（或改用弹层内联提示/先关弹层）。
- **实际**：`uni-toast`（`position: fixed; z-index: 999`，500ms 时 `opacity: 1`，文本 `内容审核中，暂不可购买`，居于 123,447,183×39）被 `.pw-modal-mask`（`position: fixed; z-index: 1200`，全屏 `rgba(15,20,35,.48)`）覆盖；500ms 截图不可见。由于弹层主按钮统一走 `requestBuy` → `toast`，审核中/成就待定/集满解锁/金币不足均受影响。
- **影响范围**：所有从衣橱详情弹层触发的 toast 反馈不可见；用户可能误以为点击无响应。不改变业务结果（扣款/入库/拒绝均正确）。
- **证据**：`screenshots/round1/09a-shop-review-detail.jpg`、`09c-toast-behind-modal-500ms.jpg`（500ms opacity=1 仍无 toast）、`09-shop-review-toast.jpg`；`data/round1.json`（B13-R1-6 断言 toast 文本通过）；计算样式探针：toast z=999 / `.pw-modal-mask` z=1200；源码 `src/components/PartnerWardrobe.vue:1369-1372`。
- **建议**：将 `.pw-modal-mask` 的 `z-index` 降到 999 以下（如 900），或弹层内改用内联反馈条，或在 `requestBuy` 拒绝时先 `closeDetail()` 再 toast。

### 上轮 P3 回归

| 上轮项 | 状态 | 证据 |
|---|---|---|
| P3-1 审核件被拒 toast 应为「内容审核中」 | **已修复** | B13-R1-6：toast 断言 `内容审核中，暂不可购买`、不含「成就待定」；构建产物旧文案 0 处、新文案存在（但可见性受 QA-B13-01 影响） |
| P3-2 没有可购项时「购买」禁用且不提交 | **已修复** | B13-R1-7：`试穿 4 件 · 可购 0 件` 时按钮 `data-disabled=true / aria-disabled=true / is-disabled / 购买 0`；触发点击不扣款/不入库/不弹确认；混合试穿只结算金币件 |

### 已知发布前待办（不计本轮新缺陷）

- `updates/version.json → packages.apk` 仍为 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B，sha256 `2b938179…a16789f`），未指向 beta.13/2026；`updates/version.json` 顶层与四处版本已正确对齐（B13-R2-1 记录）。按任务口径不作为本轮新缺陷。

**本轮新增 P0/P1/P3 缺陷：0。**

---

## 5. 观察项（不计缺陷）

- **OBS-01（SPA 缓存页实例与偏好同步）**：从商店抽屉改完偏好后，若用直接 hash 跳转回仍被 uni-app 页面栈缓存的伙伴页实例，组件不会重新读取共享偏好（保留离开前的内存态）；关闭后经首页入口重新进入/刷新（真实用户路径）时，自动恢复商店写入的分类与筛选（B13-R1-2 已验证）。记录为行为观察。
- **OBS-02（试穿互斥替换）**：14 槽位依次加入预览时，加入面饰 `b6-mask-lucky-star` 按既有 `applyFaceConflicts` 规则自动替换眼镜 `glass-star`，dock 最终显示 `试穿 13 件`，符合互斥设计。
- **OBS-03（浮钮与 dock）**：375×812 下伙伴页右下浮钮与衣橱 dock 右缘相交，但 dock 在更高 z 层级，`elementFromPoint` 命中「清空/购买」按钮自身，真实点击生效，不构成遮挡。
- **OBS-04（计数语义）**：默认初始件 `hat-graduate` 归入「我的旧款 1/1」，不计入 205 上架拥有数（工具条 13/205 vs 总 owned 14）；旧档持有但审核未通过的 `cw2-clip-constitution` 不计入分类已得（31 上架可计 + 5 旧款 + 1 审核旧持有 = 37），与「审核件不视为已拥有」一致。
- **OBS-05（后续结算）**：成就种子数据二次启动时，其他经典成就按条件批量结算（金币 +280、经验 +175、成就 4→15）；发饰奖励账本 13 条与 owned 未重复，属正常结算。
- **OBS-06（首轮 failedRequests=6）**：B13-R1-2 主动 `page.reload()` 时浏览器取消的预取懒加载 chunk（achievements/sprintVolume/smartAnalysis/weakPoints/useNavBar）与 `icon-192.png?sharecode=…`，全部为同一毫秒的 `net::ERR_ABORTED`，`failedResponses=0`、`consoleErrors=0`，属测试导航副作用（预期注入），后续重新加载均成功。

---

## 6. 统计口径与预期注入

| 脚本 | 数据文件 | tests | assertions | 失败 tests | 失败断言 | consoleErrors | failedResponses | pageErrors | failedRequests |
|---|---|---|---|---|---|---|---|---|---|
| 第一轮 | `data/round1.json` | 8 | 123 | 0 | 0 | 0 | 0 | 0 | 6（reload 取消预取，预期） |
| 第二轮 A | `data/round2a.json` | 2 | 73 | 0 | 0 | 0 | 0 | 0 | 0 |
| 第二轮 A2 | `data/round2a2.json` | 3 | 35 | 0 | 0 | 0 | 0 | 0 | 0 |
| 第二轮 B | `data/round2b.json` | 3 | 343 | 0 | 0 | 0 | 0 | 0 | 0 |
| 第二轮 C | `data/round2c.json` | 4 | 90 | 0 | 0 | 0 | 0 | 0 | 0 |
| **第二轮小计** | | **12** | **541** | **0** | **0** | **0** | **0** | **0** | **0** |
| **两轮合计** | | **20** | **664** | **0** | **0** | **0** | **0** | **0** | **6（预期）** |

附加检查（非断言计数）：`npm run check-version`（EXIT=0）、`npm run test:xingya`（158 tests / 158 pass / 0 fail）、`scripts/data-dump.mjs` 数据契约导出、弱网与 toast 层叠探针、截图 56 张目视复核（round1 17 + round2 9 + collection 5 + vp 25）。

---

## 7. 交付物索引（`reports/qa/beta13/`）

| 路径 | 内容 |
|---|---|
| `REPORT.md` | 本报告 |
| `defects.json` / `defects.csv` | 缺陷清单（含上轮 P3 回归、已知待办、观察项） |
| `data/round1.json` | 第一轮结果（8 检查 / 123 断言） |
| `data/round2a.json` / `round2a2.json` / `round2b.json` / `round2c.json` | 第二轮结果（12 检查 / 541 断言） |
| `data/wardrobe-contract.json` | 衣橱数据契约（19 槽位 / 258 登记 / 205 上架 / 14 分类 / 状态分布 / 118 新服饰） |
| `data/{achievements,new-items,collectibles}.json` | 成就/服饰/藏品夹具 |
| `logs/check-version.log` / `unit-test.log` / `data-contract.log` | 仓库检查与数据契约原始输出 |
| `logs/round1.log` / `round2a.log` / `round2a2.log` / `round2b.log` / `round2c.log` | 各轮汇总日志 |
| `scripts/{lib,round1,round2a,round2a2,round2b,round2c,data-dump}.mjs` | 可复跑脚本（服务 `http://127.0.0.1:8973/`） |
| `screenshots/round1/`（17 张） | 衣橱收起/展开/搜索/版式/试穿/商店抽屉/审核/待定/套装/潜水盔/锁定 dock/toast 遮挡 |
| `screenshots/round2/`（9 张）+ `collection/`（5 张）+ `vp/`（25 张） | 关于页、205 普查、14 槽位试穿、成就墙、旧款抽屉、补发抽屉、收藏详情、故障回退、四视口各 6 张 + 375 长列表底部 |

### 复跑方式

```bash
cd /workspace/space-time-explorer-k8a93d0b
# 服务（运行中）：完整地址 http://127.0.0.1:8973/
PORT=8973 SITE_ROOT=/tmp/beta13-h5/h5 node scripts/serve-site.cjs

node reports/qa/beta13/scripts/data-dump.mjs   # 需 --experimental-loader ./scripts/test-node-loader.mjs
node reports/qa/beta13/scripts/round1.mjs
node reports/qa/beta13/scripts/round2a.mjs
node reports/qa/beta13/scripts/round2a2.mjs
node reports/qa/beta13/scripts/round2b.mjs
# round2c 支持分段：R2C_ONLY=430x932-dpr2,430x932-dpr3 等，R2C_PREFIX=round2cX
node reports/qa/beta13/scripts/round2c.mjs
```

---

## 8. 限制与未覆盖

1. **Android APK**：无 adb、无 APK 文件，安装/冷启动/覆盖升级/原生 WebView 3D 性能未验证；以 H5 生产归档等价验证。
2. **渲染环境**：SwiftShader 软件 GL；3D 耗时、DPR3 截图耗时高于真机；阴影观感基于软件渲染截图。
3. **弱网**：CDP 限速 480kbps/120ms，不含真实移动网络抖动/丢包；本轮仅 1 次弱网实测 14,273ms（≤18s）。
4. **测试夹具**：成就/旧档/收藏通过真实 Pinia store 注入并持久化，走真实业务逻辑与页面渲染；未逐题刷满 23 个成就，但 23 定义/100 绑定/14 审核件/发放/补发/幂等链路覆盖。
5. **代码状态**：未改业务代码、未 push、未打包；HEAD=`7e9092f`，分支 `qa/beta13-7e9092f`，仅 `reports/qa/` 未跟踪。
