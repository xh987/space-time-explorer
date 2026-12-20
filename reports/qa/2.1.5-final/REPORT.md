# 星芽 2.1.5 / 2028 定向复验报告（QA-215 修复验证 · 最终发布闸门）

- **被测对象**：space-time-explorer，显式 checkout commit `4e7ce01d5aca9523b474e91a9243890361992eaf`（`fix(xingya): 修复 QA-215 集卡旧赠品残留与批量摘要字号`，本地分支 `qa/2.1.5-final-4e7ce01`，非 tip）
- **H5 归档**：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.5/xingya-h5-2.1.5-4e7ce01.tar.gz`
- **环境**：Linux / Node v22.23.4 / Playwright + `/opt/google/chrome/chrome` headless SwiftShader / 静态服 `http://127.0.0.1:8976/`（`PORT=8976 SITE_ROOT=/tmp/215-final-h5/h5 node scripts/serve-site.cjs`）
- **验证日期**：2026-12-20（Asia/Shanghai）
- **约束**：不改代码、不 push、不打包 APK；环境无 adb，APK 未打包/未真机安装，结论基于该 commit 生产 H5 归档等价验证。

## 0. 最终结论（置顶）

> ## ✅ **可作为 `2.1.5 / 2028` 正式版发布**
>
> | 级别 | 本轮新增 | 上轮遗留（复验状态） | 当前未关闭 |
> |---|---|---|---|
> | P0 | 0 | — | **0** |
> | P1 | 0 | QA-215-02 → **已修复（复验通过）** | **0** |
> | P2 | 0 | QA-215-01 → **已修复（复验通过）** | **0** |
> | P3 | 0 | — | **0** |
>
> - **QA-215-02 三条路径全部修复**：① 新用户通关历史七上 1–5 课 BOSS 解锁 5 卡后 `owned=[]`、`legacyItemRefunds={}`，两次冷启动均无「旧件下架，已返还 0 金币」弹窗，集卡面板 4 组中历史·七上显示「已集齐」、无 4 件旧赠品名/图标与“赠”字样（430/375）；四组全部集齐同样 0 发放；② 已迁移老档（含 6 张历史七上卡）首启仅弹 1 次「已返还 180 金币。已移除 2 件旧件并清空对应穿戴。」（coins 500→680、账本 `{hair-short:180, hat-graduate:0}`、owned `[top-robe]`、hair 层清空）；访问个人页/伙伴页后再冷启动（回首页整页加载 / reload / 再访个人页后冷启动）均 **0 次**弹窗、金币保持 680 不二次增加、账本不变、`hat-graduate` 不再补发；`reg2e` 上轮失败的 E1/E4 均转通过。
> - **QA-215-01 已修复**：375 宽批量摘要 6 个 `.summary-item-name` 全部 **11px**（原 10px），`scrollWidth ≤ clientWidth` 无截断；摘要面板在视口内（x 37.5 → 337.5）、页面无横向溢出、关闭 44×44；430 实测 **12.6133px**（22rpx）不回归、无溢出。
> - **必要回归全通过**：旧件退款 54 件/账本/中断重跑（13 tests/81 assertions）、39 条 UI 关键项（r215a 13/183 + r215b 12/281 + r215c 46/459）、205 货架/118 新服饰（reg2a 2/73）、100 收藏实时 3D（reg2b 3/355）、四档 430/375×DPR2/DPR3 无溢出（reg2c 5/161）、成就/老档升级（reg2e 4/32）、版本/归档（version 3/14）；全部脚本 **consoleErrors=0、failedResponses=0、pageErrors=0**。
> - **发布前待办（不计新缺陷，沿用上轮口径）**：`updates/version.json packages.apk` 仍指 2.1.4/2014 旧包；APK 未打包、无 adb 真机未验（见 §8）。
> - 交付副本已写入 `/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/qa-2.1.5-final/`（`REPORT.md` / `defects.json` / `defects.csv`）。

---

## 1. 归档、commit 与版本核对

| 项 | 实测 |
|---|---|
| 归档大小 | **44,827,321 B** ✅（与给定一致） |
| 归档 sha256 | **`fe869f5224f56c77c00ed3dc73e87ed870349f201d82041dd4142a0ff6b224cc`** ✅ |
| 归档条目 | 2,280 条目 = **普通文件 2,206** + 目录 74；全部位于根 `h5/` ✅ |
| checkout | `4e7ce01d5aca9523b474e91a9243890361992eaf`（本地新建分支 `qa/2.1.5-final-4e7ce01`，显式 checkout 非 tip）；`git status` 仅 `?? reports/qa/`（未改业务代码） |
| `version.json`（新 H5 归档） | `version 3233776e5e5d` / `sw v2.1.5-3233776e` / generatedAt 2026-12-20T10:36:42.119Z |
| 版本四处 | `package.json` **2.1.5**；`src/manifest.json` **2.1.5 / 2028**；`android/app/build.gradle` **2.1.5 / 2028**；`updates/version.json` 顶层 `apkVersionName 2.1.5 / apkVersion 2028`；`contentVersion` 仍 **2026121503** ✅ |
| 运行期关于页 | 关于层/更新页显示 `v2.1.5`；`reg2a` X215-R2-1 12 项断言通过 |
| `npm run check-version` | `OK`：versionName `2.1.5` / versionCode `2028` / contentVersion `2026121503`，EXIT=0（`logs/check-version.log`） |
| `npm run test:xingya` | `# tests 211 / # pass 211 / # fail 0`，EXIT=0（`logs/unit-test.log`）；新增 `tests/xingya-2-1-5-gate-fixes.test.js`（183 行 QA-215 修复用例） |
| `packages.apk` | 仍指 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B，sha256 `2b938179…789f`），`updates/apk` 无新 APK 实体 → **发布前待办，不计新缺陷** |

**修复改动范围**（`git diff df6eba4..4e7ce01`，仅作复验参照）：`src/utils/companion.js`（`grantGiftIfMissing` 跳过 legacy 赠品、`normalizeCompanionFields` 过滤 owned/layers 旧件、`cardSetGiftId` 旧件返回空）、`src/App.vue`（旧件迁移先于归一化执行且 `migrated` 同时看 items 与 clearedSlots）、`src/packageQuiz/companion/companion.vue`（旧赠品不再渲染名称/图标，面板显示「已集齐」，副标题「查看收集册 ›」）、`src/utils/legacyWardrobeRefund.js`（已记账旧件静默清理不重复弹窗）、`src/components/AchievementUnlock.vue`（`.summary-item-name` 20rpx→22rpx）、`tests/xingya-2-1-5-gate-fixes.test.js`（新增）、`tests/xingya-beta8-headwear.test.js`（同步）。

---

## 2. 执行汇总

全部脚本在 `reports/qa/2.1.5-final/scripts/`，原始输出在 `logs/`、`data/`、`screenshots/`。

| 脚本 | 覆盖 | tests | assertions | failedTests | failedAssertions | consoleErrors | failedResponses | pageErrors | failedRequests |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `version.mjs` | 版本/归档/单测/APK 指针 | 3 | 14 | 0 | 0 | 0 | 0 | 0 | 0 |
| `qa21502.mjs` | **QA-215-02 三条必测路径**（新用户 430/375、四组集齐、老档 430/375）+ 回归 | 5 | 78 | 0 | 0 | 0 | 0 | 0 | 0 |
| `qa21501.mjs` | **QA-215-01** 375/430 批量摘要字号、溢出、关闭 | 2 | 11 | 0 | 0 | 0 | 0 | 0 | 0 |
| `legacy.mjs` | 旧件 54/账本/场景 A/幂等/中断重跑/r9/云合并/新用户/货架 0 残留 | 13 | 81 | 0 | 0 | 0 | 0 | 0 | 0 |
| `r215a.mjs` | 首页/伙伴/衣橱/商店/个人/成就 430+375 DPR2（39 UI 关键项） | 13 | 183 | 0 | 0 | 0 | 0 | 0 | 0 |
| `r215b.mjs` | 答题/收藏 3D/QA-B13-01/X01 430/375 DPR2 + 430 DPR3 | 12 | 281 | 0 | 0 | 0 | 0 | 0 | 1* |
| `r215c.mjs` | 17 条剩余项 + QA-B14 三条 + H01-H04/C03/W02-W06 等 430+375 | 46 | 459 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2a.mjs` | 版本/205 全量上架/118 新服饰/14 槽位抽样 | 2 | 73 | 0 | 0 | 0 | 0 | 0 | 2* |
| `reg2b.mjs` | 100 收藏实时 3D/GLB 6 故障/断网/弱网 480kbps | 3 | 355 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2c.mjs` | 四档 430/375×DPR2/DPR3 全页面 + 375 DPR3 toast | 5 | 161 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2e.mjs` | 成就 23 项/审核件/老档升级/补算补发/E1·E4（上轮失败项） | 4 | 32 | 0 | 0 | 0 | 0 | 0 | 0 |
| **合计** | | **108** | **1,728** | **0** | **0** | **0** | **0** | **0** | **3*** |

\* 3 条 `failedRequests` 均为测试内 `page.reload()` 时 `version.json` 版本预取被导航中断的 `net::ERR_ABORTED`（r215b ×1、reg2a ×2），属预期副作用，非页面错误。

**测试夹具时序说明（非产品缺陷）**：首轮并行执行时，`r215b` 的 K06 toast 断言在 `shot()` 截图之后才读取（DPR3 截图耗时超过 toast 展示时长），`reg2c` 的 375 DPR3 长列表懒加载在并发高负载下只等 500ms；分别改为「先读 toast 再截图」和「滚到底等待懒加载完成（≤5s）」后单独复跑全部通过。首轮原始日志保留于 `logs/r215b.first.log`、`logs/reg2c.first-run.log` 及对应 `data/*.first*.json`，产品代码未改动。

---

## 3. 必测项 1：QA-215-02 三条复现路径（`qa21502.mjs` 5/78/0 + `reg2e.mjs` E1/E4）

### 3.1 路径①：新用户通关历史七上 1–5 课 BOSS 解锁 5 卡（430×932 DPR2 / 375×812 DPR2，各 16 条断言全过）

| 检查点 | 实测（两视口一致） |
|---|---|
| 解锁结果 | 个人页 onShow 触发 `unlockCardsFromProgress` → `companionCards.owned = [history:upper:1..5]`（5 张），`owned = []`，`legacyItemRefunds = {}`，无弹窗 |
| owned 不含 4 件旧赠品 | `hair-buns` / `hat-graduate` / `ear-chain` / `back-pack` 均不在 `owned`（`owned.length = 0`） |
| 集卡面板 | 4 组：`历史·七上 5/5 已集齐`、`历史·七下 0/5 未解锁`、`地理·七上 0/5 未解锁`、`道法·七上 0/5 未解锁`；副标题 `查看收集册 ›`；面板组内 `img` 0 个、属性/文本/HTML 扫描 4 件旧名与 4 个旧 id 命中 **0**；无「赠」/「赠指定单品」字样；伙伴页无横向溢出（sw=inner） |
| 冷启动 #1（伙伴页→首页整页加载） | 弹窗 `count=0`、文本 `null`；`owned=[]`、账本 `{}`、coins 0 |
| 冷启动 #1b（reload） | 弹窗 `count=0`；`owned=[]`、账本 `{}` |
| 再次访问个人页/伙伴页后 | 个人页 `legacyItemRefunds` 仍 `{}`、`owned` 仍 `[]`、无弹窗；伙伴页面板仍「已集齐」、旧名/图标命中 0；再次访问后 `owned=[]`、账本 `{}` |
| 冷启动 #2（再回首页整页加载） | 弹窗 `count=0`、文本 `null`；`owned=[]`、账本 `{}`、coins 0 |
| 冷启动 #3（再 reload） | 弹窗 `count=0`；`owned=[]`、账本 `{}`、coins 0 |

### 3.2 路径①附：四组集卡全部集齐（`QA215-F-01b-all4groups`）

- 拥有 `history:upper:1..5`、`history:lower:21..25`、`geography:upper:1..5`、`morality:upper:1..5`（20 张）→ 个人页/伙伴页：
  - `owned = []`、`legacyItemRefunds = {}`（**4 件旧赠品全部不发放**）；
  - 面板 4 组均为「已集齐」，旧赠品名/图标/“赠”字样命中 0。

### 3.3 路径②：已迁移老档（含 6 张历史七上卡）首启只弹一次汇总，访问个人页/伙伴页后再重载 0 次第二次弹窗（430/375 各 21 条断言全过）

老档夹具：`coins=500`、`companionCards.owned = history:upper:1..6`、`companionOutfits.owned = [hair-short, hat-graduate, top-robe]`、`layers = {hair: hair-short, top: top-robe}`、`legacyItemRefunds = {}`。

| 阶段 | 实测（两视口一致） |
|---|---|
| 首启（冷启动 #1） | 弹窗 **count=1**：「旧件下架 旧件下架，已返还 180 金币。已移除 2 件旧件并清空对应穿戴。 知道了」；coins **500→680**；账本 `{hair-short:180, hat-graduate:0}`；`owned=[top-robe]`（无旧件/旧赠品）；`layers.hair=''`、`layers.top='top-robe'`；6 张知识卡保留 |
| 点「知道了」 | 弹窗 count=0（仅此一次汇总） |
| 访问个人页 | 无弹窗；`owned=[top-robe]`（`hat-graduate` 不再补发）；账本 `{hair-short:180, hat-graduate:0}` 不变；coins 680 |
| 访问伙伴页 | 无弹窗；`owned=[top-robe]`；账本不变；coins 680；集卡面板 `["已集齐","未解锁","未解锁","未解锁"]`，旧赠品名/图标命中 0，无“赠”字样 |
| 冷启动 #2（回首页整页加载） | 弹窗 **count=0**；coins 680（不二次增加）；账本不变；`owned=[top-robe]`、旧层清空/新层保留 |
| 冷启动 #3（reload） | 弹窗 count=0；coins 680；账本不变；`owned=[top-robe]` |
| 再访个人页 + 冷启动 #4 | 个人页无弹窗、`owned=[top-robe]`；回首页冷启动 #4 弹窗 count=0、coins 680、账本不变、`owned=[top-robe]` |

### 3.4 `reg2e.mjs` 上轮失败项复验（4/32/0）

- **E1 全成就场景**：首次读取 `ownedCount=13`（13 件成就奖励，不再含 `hat-graduate`）；二次启动 `owned=13`、`removedOnRelaunch=[]`、`legacyItemRefunds={}`、`modal=null`、发饰账本仍 13 条不重复（coins 790 / exp 300 / achievements 16 来自夹具全通关触发的关卡成就，属预期）。
- **E4 旧复现用例**（原断言“owned 写入 hat-graduate / 弹 0 金币窗”）：现 `afterProfile.owned=[]`、`panel=["历史·七上 5/5 已集齐",…]`、`launch2.modal=null`、`launch3.modal=null`、`owned=[]`，4 条断言全部通过。

---

## 4. 必测项 2：QA-215-01 375 宽批量摘要字号（`qa21501.mjs` 2/11/0 + `r215b` X01 + `r215c` A03）

| 视口 | 实测 |
|---|---|
| **375×812 DPR2** | 批量摘要层 6 个 `.summary-item-name`（收藏家 / 基础扎实 / 初出茅庐 / 渐入佳境 / 小有所成 / 更多）computed **全部 `11px`**（22rpx×0.5；原 20rpx=10px）；每项 `w=58 / sw=58 / cw=58` 无截断；摘要面板 `x=37.5, right=337.5, w=300` 完整在视口内；`documentElement.scrollWidth=375=innerWidth`、overlay 无横向溢出；关闭按钮 44×44；摘要仍为 5 枚 +「更多」（6 项） |
| **430×932 DPR2** | 6 个 `.summary-item-name` computed **全部 `12.6133px`**（22rpx×0.5733；较原 20rpx=11.4667px 增大，不回归且仍 ≥11px）；每项 `w=67 / sw=67 / cw=67` 无截断；面板 `x=43, right=387, w=344` 在视口内；`sw=430=inner`；关闭 44×44 |
| `r215b` X01（7 页可见文字 ≥11px） | `X01-430x932-dpr2`、`X01-375x812-dpr2`、`X01-430x932-dpr3` 全部通过（375 由上轮 FAIL 转 PASS） |
| `r215c` A03（庆祝层功能/布局） | 430/375 均通过：批量摘要 6 项、关闭 44、全部收下写入 store 12 枚、查看成就墙停留、单枚模式保留 |

截图：`screenshots/qa21501/375x812-dpr2-summary.png`、`screenshots/qa21501/430x932-dpr2-summary.png`。

---

## 5. 必测项 3：必要回归

### 5.1 旧件退款 54 件/账本/中断重跑（`legacy.mjs` 13/81/0，430+375 DPR2）

| 项 | 实测 |
|---|---|
| 旧件清单 | `listLegacyWardrobeItems()` = **54 件**：45 金币（标价合计 **10,840**）、5 成就、4 免费；45 件逐件退款=标价，免费/成就记 0 |
| 新用户首启（430/375） | 无弹窗、无账本、无旧件 |
| 场景 A 首启（430/375） | 弹窗「旧件下架，已返还 **1680** 金币。已移除 **20** 件旧件并清空对应穿戴。」单按钮「知道了」；coins 500→**2180**；账本 18 键金额和 **1680**（10 件金币旧件按标价 + 8 件免费/成就记 0）；owned 仅余新件 `b7-bottom-wide-denim`/`b7-coat-cloud`/`hat-paper-boat`；旧层全清（含仅穿戴未购 `glove-knit`/`face-mask`）、新层 `top/bottom` 保留；非外观进度保留 |
| 二次启动 | 不重复弹窗/退款/写账本；coins 2180 不变 |
| r9 快照 | 签名升级为 `r9-legacy-wardrobe-delist\|happy\|5cc186…9bd6`，quiz 快照 44,710 长度重绘、不含 `FAKE_OLD_R8`，答题页 DOM 不引用旧图 |
| 中断重跑 | 已记账 `hair-short:180`、coins 680 重跑 → 仅补退 **360**（coins 680→**1040**、账本 `180+220+140=540`、弹窗移除 4 件），旧件/旧层清空、新件保留；再启动不再退 |
| 云合并（`layerMerge.js` 源码模块函数级） | 6 合并场景 + 3 归一化场景全部通过（不重复退、远端迟到旧件补退、重复合并幂等） |
| 货架/商店/我的旧件 0 残留 | 14 分类扫描 205 件（去重 205），与 54 件旧件交集 **0**；无 legacy/old 分类；总览 meta「上架 205 件 · 86 件金币 · 112 件成就/审核 · 2 件待定 · 5 件套装」；商店伙伴视图 14 分类无 legacy |

### 5.2 39 条 UI 关键项（`r215a` 13/183/0、`r215b` 12/281/0、`r215c` 46/459/0，430+375 DPR2；r215b 另 430 DPR3）

- 22 条 P1/Top10：H01（430 taskTop 452.5 / 375 412）、H02（对比度 5.79:1 / 4.63:1、375「闯关」单行 `0/60 · 差60关`）、C01（舞台 300×300、quick 52、三入口）、C02（动作按钮高 87、禁用可读、vital 93）、W01（整页滚动、末排距 dock 24px、无横向溢出）、W02（名称 14/20、状态 11/16、图区 1:0.82、按钮视觉 38 + `::after` 有效 45px ≥44）、W03（无数量步进、已选/合计/dock 主按钮 44px、金币不足 toast 不扣款）、S01（单按钮三态 44px、去赚金币回首页）、Q01（星芽 40×40、台词行 34）、Q02（选项 60/间距 12、未选项 opacity 1）、K01（页头 121、未获得无图/无稀有度/无成本）、K02（大卡 0°、名称 20、间距 20、关闭 44）、K04（430 DPR3 canvas 缓冲 426×426、阴影开）、K05（GLB 故障回退+重试恢复）、K06（0 残片按钮 48px 灰字可读、toast z3000 topmost）、P01（头部 138、重叠 16、总高 277、首菜单 289）、P02（0 摘录无红底 0 徽章）、X01（**本轮 375/430 全部通过**）、X02（设计令牌存在并被引用）、X03（图标 24×24）、X04（页脚 10/20 高 125、底部预留 140）、A02（圆角 12/18/12、统一阴影、进度条金/紫）。
- QA-B13-01（详情/弹层 toast 置顶，430/375 DPR2 + 430 DPR3 及 375 DPR3 另测）：审核/待定/金币不足 toast 均 z=3000 visible/topmost；375 DPR3 收藏残片不足 toast visible/topmost。
- 17 条剩余项：H03（淡蓝 `rgb(238,240,255)` / 淡金 `rgb(255,247,230)`，对比度 11.35/12.05）、H04（无 `.lock-overlay`、锁定卡标题/提示 `rgb(107,114,128)` 单行不溢出）、C03（vital 93、两条进度条 6px、经验紫 0%/心情 60%）、W04（chip 审核/待定/可购/成就，筛选/展开 34 件）、W05（试穿中描边/品牌紫胶囊距图区 4px/取消透明底）、W06（14 行高 72、状态点 8×8 语义色、meta 205 件）、S02（页签吸顶、四段分组序、藏品组不出售、伙伴入口 205）、S03（余额 44 高、获取面板、去答题回首页）、S04（43 按钮全部不可重复、80 币直购入库扣至 1200、不弹数量层）、Q03（独立正确答块 0、结果行单行 18px、叉号红描边、中性鼓励条）、Q04（遮罩 z9998 blur3、线索 1/3 可展开、开始 46/跳过 44）、K03（首屏 8 格/100 格、已得 12/16、未得统一灰 0 图）、A01（3 主筛选 + 31 系列 chip 横滑、scrollLeft 220、结果正确）、A03（批量摘要 5+7 更多、按钮高 63.9/57、写入 12、单枚保留）、P03（9 项行高 60、分隔线、禁用行 opacity 1 灰字）、P04（关于入口 v2.1.5、诊断折叠/复制 toast、跳更新页）、U01（初始「暂无下载任务」、H5 检查「当前环境不支持应用内更新」、最近检查时间持久化、返回个人页）。
- QA beta.14 三条：QA-B14-01（`.pw-action` 视觉 38 / 有效命中 45px ≥44）、QA-B14-02（375 `.ssp-piece-state` 11px、`.ssp-reward` 11px）、QA-B14-03（375「闯关」单行）全部通过。

### 5.3 205 货架 / 118 新服饰（`reg2a.mjs` 2/73/0）

- 14 分类逐类全量渲染：头饰 34 / 发夹 46 / 眼镜 15 / 耳饰 8 / 面具 9 / 发色 8 / 上衣 13 / 下衣 8 / 鞋 8 / 背饰 23 / 手持 20 / 虹膜 2 / 徽章 6 / 背景 5 = **205**，并集与契约 205 id 完全一致、各分类状态分布一致。
- 118 件新服饰：117 件全部在架可见，`mor-007 (cw4-clip-flag)` 按设计隐藏且不在任何分类 DOM。
- 14 个槽位各抽 1 件试穿/预览/取消全通过；14 槽位抽样试穿（mask↔glasses 互斥替换）后 dock「已选 13 件 · 合计 1410 · 另有 5 件仅预览」正确。

### 5.4 100 收藏实时 3D（`reg2b.mjs` 3/355/0）

- 首屏 9 格无 canvas → 展开 100 格唯一；滚动 25/50/75/100% 懒加载 50/70/90/100 无破图；逐件详情 **100/100** 实时 3D 就绪（平均 787ms、最大 1331ms）、阴影地面可见、单 canvas、关闭释放、上下文平衡。
- GLB 6 种故障（500/18s 超时/畸形/中断/空包 204）→ 静态图 +「静态图 · 重试 3D」高 28px，可重试恢复；断网→本地占位+重试→联网恢复；弱网 480kbps 成功出实时 3D。

### 5.5 四档 430/375 × DPR2/DPR3（`reg2c.mjs` 5/161/0）

- 430 dpr2 / 430 dpr3 / 375 dpr2 / 375 dpr3 每档：首页、伙伴 3D、衣橱整页滚动+末排、试穿 dock、商店抽屉、收藏详情（缓冲=槽位×DPR：430 dpr2 284×284 / 430 dpr3 426×426 / 375 dpr2 248×248 / 375 dpr3 372×372、阴影、关闭释放）、答题、个人、成就全部无横向溢出、无遮挡；375 DPR3 长列表展开 100 格无溢出、逐段懒加载最终 100 图无破图；375 DPR3 QA-B13-01 商店 3 类 toast + 收藏残片不足 toast 均 visible/topmost；四档 consoleErrors=0 / failedResponses=0 / pageErrors=0。

### 5.6 成就 23 项 / 老档升级（`reg2e.mjs` 4/32/0）

- E1 成就：23 defs / 100 绑定件；3 普通成就发 13 件并入账 13 条，审核 `ach-content-bronze-review` 4 件只闩锁不发放/不写账本；成就墙 23 卡；二次启动发饰账本不重复、无旧件弹窗（详见 §3.4）。
- E2 老档升级：17 件 owned、10 个非空外观槽、6 收藏 + 23 残片、5 旧成就与旧账本保留；`totalAnswered=20` 不触发补算；无旧件弹窗；3D 正常；二次启动持久且无退款。
- E3 老档补算补发：30 题老档补锁 `ach-first-answers` 并发 5 件音符发夹，入库+账本 5 条，不改金币/经验（500/430），衣橱分类行发夹 `5/46 · 审核中 8`；二次启动不重复。
- E4 见 §3.4。

---

## 6. 缺陷清单（P0–P3）

机器可读：`defects.json` / `defects.csv`。**当前未关闭缺陷：P0=0、P1=0、P2=0、P3=0。**

| 编号 | 上轮级别 | 本轮状态 | 复验结论与证据 |
|---|---|---|---|
| **QA-215-02** | P1（阻断） | **已修复（复验通过）** | 新车旧赠品均不再发放/展示/补发；新用户 430/375 冷启动 0 弹窗、owned=[]、账本空；四组集齐 0 发放；老档首启 1 次汇总（180/680）、访问个人/伙伴页后多次冷启动 0 次弹窗、金币 680 不变、账本不变；`qa21502.mjs` 5/78/0、`reg2e.mjs` 4/32/0、`screenshots/qa21502/` |
| **QA-215-01** | P2（不阻断） | **已修复（复验通过）** | 375 批量摘要 6 名称均 11px、430 12.6133px、无截断/无溢出、关闭 44；`qa21501.mjs` 2/11/0、`r215b` X01 375 转通过、`r215c` A03 通过、`screenshots/qa21501/` |

本轮定向复验未发现新的 P0–P3 缺陷。

---

## 7. 验证限制

1. **无 adb / 未打包 APK**：结论基于 commit `4e7ce01` 生产 H5 归档；原生壳安装、Android WebView GPU、safe-area/刘海屏、应用内更新下载安装未实测。
2. **云合并为函数级验证**：`legacy.mjs` N2 将 `src/utils/layerMerge.js` 复制为可 Node 导入模块执行 6 合并 + 3 归一化场景，未接真实云账号 E2E。
3. **弱网/断网/GLB 故障为 Playwright 注入模拟**；老档由 state 模板构造后注入迁移。
4. 首轮并行执行出现过 2 处测试夹具时序抖动（r215b toast 读取在截图之后、reg2c 懒加载固定 500ms 等待），已在夹具层修正并单独复跑全过，原始日志保留（见 §2 说明），非产品代码改动。

---

## 8. 已知发布前待办（不计新缺陷）

| 编号 | 事项 | 处理 |
|---|---|---|
| KNOWN-APK-POINTER | `updates/version.json packages.apk` 仍指 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B / sha256 `2b938179…789f`），`updates/apk` 无 2.1.5 APK 实体 | 按发布前待办记录；打包 2.1.5 APK 后需替换指针/sha256/大小并复验更新链路 |
| KNOWN-APK-UNVERIFIED | 本轮未打包 APK，环境无 adb；真机安装、WebView GPU、safe-area、U01 `latest/available` 原生分支未验 | 发布前需 Android 真机冒烟（H5 生产归档已等价验证） |

---

## 9. 证据索引与复现命令

```
reports/qa/2.1.5-final/
├── REPORT.md                本报告
├── defects.json             gate/已关闭缺陷/发布前待办 JSON
├── defects.csv              已关闭缺陷表（QA-215-02、QA-215-01）
├── scripts/
│   ├── lib.mjs              公共库（BASE 默认 http://127.0.0.1:8976；SITE=/tmp/215-final-h5/h5）
│   ├── qa21502.mjs          QA-215-02 三条必测路径
│   ├── qa21501.mjs          QA-215-01 375/430 批量摘要字号
│   ├── version.mjs          版本/归档/单测/APK 指针
│   ├── legacy.mjs           旧件退款 54 件/账本/中断重跑/云合并/r9/货架 0 残留
│   ├── r215a.mjs r215b.mjs r215c.mjs   39 条 UI + QA-B14 三条 + QA-B13-01
│   └── reg2a.mjs reg2b.mjs reg2c.mjs reg2e.mjs   全量回归
├── data/*.json              各脚本原始断言/detail（含 *.first*.json 首轮原始记录）
├── logs/*.log               check-version.log、unit-test.log、各脚本原始输出
└── screenshots/             qa21502/、qa21501/、reg2e/、reg2/、legacy-* 等截图
```

复现（先起服务）：

```bash
# 1) 校验归档并解压
sha256sum /trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.5/xingya-h5-2.1.5-4e7ce01.tar.gz
# 期望 fe869f5224f56c77c00ed3dc73e87ed870349f201d82041dd4142a0ff6b224cc，44,827,321 B，2206 普通文件，根 h5/
mkdir -p /tmp/215-final-h5 && tar -xzf /trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.5/xingya-h5-2.1.5-4e7ce01.tar.gz -C /tmp/215-final-h5
# 2) 起静态服
PORT=8976 SITE_ROOT=/tmp/215-final-h5/h5 node scripts/serve-site.cjs
# 3) 逐脚本执行
cd /workspace/space-time-explorer-k8a93d0b
for s in version qa21502 qa21501 legacy r215a r215b r215c reg2a reg2b reg2c reg2e; do
  QA_PORT=8976 node reports/qa/2.1.5-final/scripts/$s.mjs > reports/qa/2.1.5-final/logs/$s.log 2>&1
done
# 预期：全部 0 failed；r215b failedRequests=1、reg2a failedRequests=2（reload 预取 version.json 的 ERR_ABORTED，预期）
npm run check-version && npm run test:xingya
```

- 11 个脚本合计：**108 tests / 1,728 assertions / 0 failedTests / 0 failedAssertions**；consoleErrors=0、failedResponses=0、pageErrors=0、failedRequests=3（预期）。
- 交付副本：`REPORT.md` / `defects.json` / `defects.csv` 已同步到 `/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/qa-2.1.5-final/`。
