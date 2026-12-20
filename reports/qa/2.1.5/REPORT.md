# 星芽 2.1.5 / 2028 正式版最后一轮全量闸门 QA 报告

- **被测对象**：space-time-explorer 分支 `qa/2.1.5-df6eba4`，显式 checkout commit `df6eba43fdfc340c4a676df7295755a3b7b776cf`（非 tip）
- **H5 归档**：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.5/xingya-h5-2.1.5-df6eba4.tar.gz`
- **环境**：Linux / Node v22.23.4 / Playwright + `/opt/google/chrome/chrome` headless SwiftShader / 静态服 `http://127.0.0.1:8975/`（`PORT=8975 SITE_ROOT=/tmp/215-h5/h5 node scripts/serve-site.cjs`）
- **验证日期**：2026-12-20（Asia/Shanghai）
- **不改代码、不 push、不打包 APK**；环境无 adb，APK 未打包/未真机安装，结论基于该 commit 生产 H5 归档等价验证。

## 0. 结论（置顶）

> **不可作为 `2.1.5 / 2028` 正式版发布。**
>
> | 级别 | 数量 | 说明 |
> |---|---|---|
> | P0 | 0 | 无崩溃/启动失败/金币或进度数据错误 |
> | **P1** | **1** | **QA-215-02（阻断发布）**：集卡成套赠品仍发放已下架旧件（`hat-graduate` 等 4 件），新用户通关 5 课 BOSS 或已迁移老用户访问个人页/伙伴页后被写入 `owned`，**每次冷启动重复弹「旧件下架，已返还 0 金币。已移除 1 件旧件并清空对应穿戴。」**并写入 `legacyItemRefunds`，集卡面板仍显示「赠 学士帽」等旧件奖励——直接违反本轮验收口径「旧件 0 残留」「新用户不弹迁移提示」 |
> | P2 | 1 | QA-215-01（**不阻断**）：375 宽成就批量解锁摘要层 `.summary-item-name` 10px（X01 下限 1 项，430 合规） |
> | P3 | 0 | — |

- 除 QA-215-02 外，39 条 UI 设计项（22 条 P1/Top10 + 17 条剩余，W02/W03 按已确认口径）、QA-B13-01、QA beta.14 三条、正式版本四处版本与 `check-version`、旧件退款主流程（场景 A 1680 / 中断重跑 360 / 幂等 / 云合并纯函数 / r9）、205 件货架、118 件新服饰、100 件收藏实时 3D、四档 430/375×DPR2/DPR3 全部通过，consoleErrors / failedResponses / pageErrors 全 0。
- **放行条件**：修复 QA-215-02（见 §8.1，改动集中在 `src/utils/companion.js` 与 `companion.vue` 集卡面板）并复验以下 4 条后，可重新判定发布：① 新用户解锁 5 张同组知识卡 → 重载无「旧件下架」弹窗、`owned` 不含旧件；② 老档迁移 → 进个人页/伙伴页 → 重载不再弹窗、`legacyItemRefunds` 不新增；③ 集卡面板不再展示旧件奖励；④ 回归 `npm run test:xingya` 与旧件退款场景。QA-215-01 可随本次或发布后修复。
- `updates/version.json` 的 `packages.apk` 仍指旧包，按发布前待办记录，不计新缺陷（§9）。

---

## 1. 环境、版本与归档核对

| 项 | 实测 |
|---|---|
| 仓库 commit / 分支 | `df6eba43fdfc340c4a676df7295755a3b7b776cf` / `qa/2.1.5-df6eba4`，`git status` 仅 `?? reports/qa/`（未改业务代码） |
| 归档大小 | 44,827,259 B ✅（与给定一致） |
| 归档 sha256 | `49f3f2c7b42eee89d6cb6a80e02dccc97f8addca14fcbdc719eea6b058cdcf06` ✅ |
| 归档条目 | 2,280 条目 = **普通文件 2,206** + 目录 74；全部位于根 `h5/` 下 ✅ |
| `version.json`（站点） | `version 8ae92addc972` / `sw v2.1.5-8ae92add` / generatedAt 2026-12-20T10:36:42.119Z |
| `npm run check-version` | `OK`：versionName `2.1.5` / versionCode `2028` / contentVersion `2026121503`，EXIT=0（`logs/check-version.log`） |
| `npm run test:xingya` | `# tests 206 / # pass 206 / # fail 0`，EXIT=0（`logs/unit-test.log`） |
| 版本四处 | `package.json` 2.1.5；`src/manifest.json` 2.1.5 / 2028；`android/app/build.gradle` 2.1.5 / 2028；`updates/version.json` 顶层 apkVersionName 2.1.5 / apkVersion 2028；`contentVersion` 仍 `2026121503` ✅ |
| 运行期关于页 | P04/个人页关于层显示 `v2.1.5`；更新页标题/版本 `v2.1.5` ✅ |
| `packages.apk` | 仍指 `apk/spacetime-2.1.4-2014.apk`，14,139,420 B，sha256 `2b938179…789f`；工作区 `updates/apk` 无新 APK 实体 → **发布前待办，不计新缺陷** |
| APK / adb | 本轮未打包 APK，环境无 adb；真机安装、Android WebView GPU、刘海屏 safe-area 未验证（见 §10） |

---

## 2. 执行汇总

全部脚本位于 `reports/qa/2.1.5/scripts/`，原始输出在 `logs/`、`data/`、`screenshots/`。

| 脚本 | 覆盖 | tests | assertions | failedTests | failedAssertions | consoleErrors | failedResponses | pageErrors | failedRequests |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `version.mjs` | 版本/归档/单测/APK 指针 | 3 | 14 | 0 | 0 | 0 | 0 | 0 | 0 |
| `r215a.mjs` | 首页/伙伴/衣橱/商店/个人/成就 430+375 DPR2 | 13 | 183 | 0 | 0 | 0 | 0 | 0 | 1* |
| `r215b.mjs` | 答题/收藏 3D/QA-B13-01/X01 四档 | 12 | 277 | 1† | 1† | 0 | 0 | 0 | 2* |
| `r215c.mjs` | 17 条剩余项 + QA-B14 三条 + H01-H04/C03/W02-W06 等 430+375 | 46 | 460 | 0 | 0 | 0 | 0 | 0 | 0 |
| `legacy.mjs` | 旧件 54/退款/幂等/中断重跑/r9/云合并/新用户/货架 0 残留 | 13 | 81 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2a.mjs` | 版本/205 全量上架/118 新服饰/14 槽位抽样 | 2 | 73 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2b.mjs` | 100 收藏实时 3D/GLB 6 故障/断网/弱网 480kbps | 3 | 355 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2c.mjs` | 四档 430/375×DPR2/DPR3 全页面 + 375 DPR3 toast | 5 | 161 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2d.mjs` | 衣橱整单结算/潜水盔确认/徽章购买/去答题跳转 | 4 | 21 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2e.mjs` | 成就 23 项/审核件/老档升级/补算补发/QA-215-02 复现 | 4 | 32 | 2†† | 6†† | 0 | 0 | 0 | 0 |
| **合计** | | **105** | **1,657** | **3** | **7** | **0** | **0** | **0** | **3*** |

\* `version.json` `net::ERR_ABORTED`：仅在测试内 `page.reload()` 时前端版本预取被导航中断，属预期副作用，非页面错误（r215a ×1、r215b ×2）。  
† `r215b` X215-R1-X01-375x812-dpr2 = QA-215-01（P2 不阻断）；同脚本 430 DPR2/DPR3 通过。  
†† `reg2e` X215-R2-E1-achievements（2 条）与 X215-R2-E4-cardset-gift（4 条）= QA-215-02（P1 阻断）。E2（老档升级）、E3（老档补算补发）已修正测试夹具后全部通过。

> `reg2e` E1 附注：二次启动时 coins 500→790、exp 120→300、achievements 4→16 来自夹具把 1-1…10-3 全部标为已通关后触发的 12 个关卡类成就奖励，属预期奖励，不是缺陷；E1 失败仅为 owned 14→13（移除了 `hat-graduate`）、写入 `legacyItemRefunds:{hat-graduate:0}` 与弹出「旧件下架」弹窗（QA-215-02）。

---

## 3. 范围 1：39 条 UI 设计项 + QA-B13-01 逐条复核（均含实测值）

说明：除 X01 在 375 的 QA-215-01 外全部通过；W02/W03 按已确认口径验收（W02 只补 44px 热区，W03 不做数量步进）。数据来自 `data/r215a.json`、`r215b.json`、`r215c.json`（430/375 DPR2；关键项兼测 DPR3）。

### 3.1 22 条 P1 / Top10

| # | 项 | 结果 | 实测值（430 / 375） | 证据 |
|---|---|---|---|---|
| 1 | **H01** 首页每日任务区上移入首屏 | ✅ | 任务区 top **452.5**（430）/ **412**（375，QA-B14-03 修单行后较 beta.14 的 427 上移 15px，首屏可见）；文档 sw=inner；任务卡 opacity 1（含强制 `.all`） | `r215a`、`r215c` |
| 2 | **H02** 收藏双入口横排 & 任务字号/对比度 | ✅ | 入口行 393.3×64 / 343×64 横排；标题 16px、描述 12px；任务名 12px、状态 11px 高 15；状态字 `rgb(95,99,104)` 对底 `rgb(249,250,251)` 对比度 **5.79:1**，完成态 **4.63:1**（≥4.5）；旧 `.companion-entry/.atlas-entry` = 0；375「闯关」单行「0/60 · 差60关」 | `r215a`、`r215c` |
| 3 | **C01** 伙伴舞台 300×300、三入口 | ✅ | `.companion-hero` **300×300**（430 x65 y161.8；375 x37.5 y160），canvas 300×300 不溢出；`.companion-quick` 高 52、3 入口「衣橱/收藏/商店」 | `r215a` |
| 4 | **C02** 喂食/出游 87px、状态卡、禁用可读 | ✅ | 动作按钮高 **87px**（430 宽 182.7 / 375 宽 157.5）；禁用态 `opacity:1`、底 `rgb(242,244,248)`、标题 15px `rgb(89,97,115)`、副行 13px `rgb(104,111,124)`、`去答题 ›` 可见；`.companion-vital` 高 93；规则弹层可用 | `r215a`、`r215c` |
| 5 | **W01** 衣橱整页滚动、末排不被 dock 遮挡 | ✅ | 试穿态 `.pw` 高 3077.8（430）/2912.8（375），`overflow:visible` 无内部滚动；顶栏 sticky top 44；dock sticky bottom 0 高 65；滚到底末排价格/按钮完整露出，末排距 dock **24px**；首批 34 件全加载；无横向溢出 | `r215a`、`r215c` |
| 6 | **W02** 商品卡字号/状态/图区 + 44px 热区（确认口径） | ✅ | 名称 **14px/20px** 两行高 40；状态 **11px/16px** 单行省略高 16；价格 13px+金币图标无“金币”字；图区比例 **1:0.82**（1.22）；网格 stretch 首排卡底对齐；按钮视觉高 **38px**（12px/圆角 999），**`::after` 透明扩展 top -3px / height 44px → 有效命中高 45px ≥44**（见 QA-B14-01） | `r215a`、`r215c` |
| 7 | **W03** 整单试穿 dock（确认口径：不做数量步进） | ✅ | 已选 1 件 / 合计 200；**无 qty 控件/数量字样**；多选跨槽「已选 2 件」；含仅预览件副行「另有 1 件仅预览，不计入金额」；仅预览主按钮禁用「仅预览」高 44；主按钮「购买并穿戴·X」高 **44px** 品牌紫白字；金币不足 toast「金币不足 · 整单还差 180」且不扣款 | `r215a`、`r215c` |
| 8 | **S01** 商店单按钮三态 + 去赚金币回首页 | ✅ | 可买「80 金币」/「金币不足·差20」/「使用中」/「佩戴」均单按钮、按钮高 **44px**；`去赚金币 ›` 12px 品牌蓝；点后回首页（hash `#/`、商店关闭、`.home` 可见） | `r215a` |
| 9 | **Q01** 星芽挂件不遮导航、独立台词行 | ✅ | 星芽挂件 **40×40** 嵌入进度行右侧（右留白≈8），进度行位于导航下方，与导航标题不重叠；独立台词行高 **34px**；无横向溢出 | `r215b` |
| 10 | **Q02** 选项 60px/12px、未选项不淡化 | ✅ | 作答前/后选项高均 **60**、间距均 **12**；选项字 15px、字母圆 32px；`.option-item.dim` `opacity:1`、底 `rgb(249,250,251)`、字 `rgb(89,97,115)`、圆仍 32px | `r215b` |
| 11 | **K01** 收藏页头 121、未获得隐私 | ✅ | 页头高 **121**；旧 `.collection-hint/.collection-foot` = 0，新增「玩法说明 ?」；未获得卡文案「未发现 / 专属残片 0」，`img/uni-image=0`，无稀有度；玩法说明含概率/残片/兑换；未获得详情无编号/稀有度/成本数字、无 3D/GLB 请求 | `r215b` |
| 12 | **K02** 已获得详情大卡 0°/名称 20/间距 20/关闭 44 | ✅ | 大卡 **261.4×383**（430）/ **228×334**（375）；`transform=matrix(1,0,0,1,0,0)`（正面 0°）；名称 **20px**；卡底到简介 **20px**；关闭 **44×44** 位于大卡外右上；遮罩顶留 72px | `r215b` |
| 13 | **K04** DPR3 3D 缓冲与阴影 | ✅ | 430 DPR2 canvas 缓冲 **284×284**、430 DPR3 **426×426**（= slot CSS×DPR）；阴影启用（`enabled:true, opacity 0.16, mapSize 512, groundVisible:true`）；舞台 `touch-action:none`，手势后仍 ready 且单 canvas；关闭后 canvas/遮罩/slot 0 残留，上下文 `created==lost` | `r215b`、`reg2c` |
| 14 | **K05** 故障回退与重试 | ✅ | GLB 6 种故障（500/18s 超时/畸形/中断/空包 204）均回退静态图 + 芯片「静态图 · 重试 3D」高 28px，点重试恢复实时 3D，失败/重试/关闭后上下文平衡 | `reg2b` |
| 15 | **K06** 残片兑换确认层（0 残片可读） | ✅ | 0 残片确认层「需要专属残片 24 片（现有 0 片，还差 24 片）」按钮「还差 24 片」高 **48px**、圆角 14px、底 `rgb(242,244,248)`、灰字 `rgb(89,97,115)` `opacity:1`；残片不足 toast「专属残片不足 · 还差 24」z=3000 visible/topmost；足够时「确认兑换」品牌紫，兑换后写回 owned 并删除 0 键 | `r215b` |
| 16 | **P01** 个人页头部 138/重叠 16/总高 277/首菜单 289 | ✅ | `.user-card` 高 **138**；头像 **68×68**（x20 y20）；称号卡 y122 重叠 **16px**；资源卡底 **277**；首菜单 y **289**；430/375 一致 | `r215a` |
| 17 | **P02** 0 摘录无红 0 徽章 | ✅ | `.menu-badge` 仅「本周 0/8」「已收录 0/299」底色 `rgb(240,243,255)` 字 `rgb(30,58,138)`；`redZero=false`；我的摘录无徽章 | `r215a`、`r215c` |
| 18 | **X01** 7 页可见文字 ≥11px（430 通过；375 1 项偏差） | ⚠️ 430 ✅ / 375 ❌（QA-215-01 P2） | 430 DPR2/DPR3：7 页 <11px = **0**（仅配额 `.story-figure-credit` 10px，采样题未出现）；375：仅成就页批量摘要层 6 个 `.summary-item-name` = **10px**（收藏家/基础扎实/初出茅庐/渐入佳境/小有所成/更多），其余页 0 | `r215b` |
| 19 | **X02** 设计令牌与引用 | ✅ | `tokens.scss` 新增 `$r-sm/$r-card/$r-lg/$r-sheet/$border-token/$shadow-token` 全部存在；引用：collection.vue（`$r-card,$r-lg,$r-sheet,$shadow-token`）、achievements.vue（`$r-card,$r-lg,$shadow-token`）、game.vue（`$r-sm,$r-card`）；实测成就页周常卡圆角 12px、内容面板 18px、系列卡 12px | `r215a` |
| 20 | **X03** 菜单与入口图标 24px | ✅ | 个人菜单图标槽 **24×24**（lh 24 / font 18），菜单标题 16px；星芽三入口与图鉴图标 24px | `r215a` |
| 21 | **X04** 答题页脚安全区与选项保持 | ✅ | `.answer-footer` padding **10px 20px**、高 **125**；`.game.has-result` 底部预留 **140px**；滚到底解析/结果区不被页脚遮挡；选项 60px/间距 12px 保持（Q02） | `r215b` |
| 22 | **A02** 成就页圆角/阴影/进度条色 | ✅ | 周常卡圆角 **12px**、内容面板 **18px**、系列卡 **12px**、统一阴影 `rgba(31,41,55,0.05) 0 2px 8px`；高进度（≥80%）填充 `rgb(242,169,59)` 金，其余 `rgb(90,103,216)` 紫；无横向溢出 | `r215a` |

### 3.2 QA-B13-01（验收项）

| 项 | 结果 | 实测值 | 证据 |
|---|---|---|---|
| **QA-B13-01** 详情/弹层内 toast 置顶 | ✅ 回归通过 | 商店伙伴详情遮罩（z=1200）内三种 toast：审核「内容审核中，暂不可购买」/待定「成就待定，暂不可获得」/金币不足「金币不足 · 还差 200」，均 z=3000、visible=true、`elementFromPoint` topmost=true；四档 430/375×DPR2/DPR3 一致；375 DPR3 另验收藏残片不足 toast visible/topmost | `r215b`、`reg2c` |

### 3.3 17 条剩余项

| # | 项 | 结果 | 实测值（430 / 375） | 证据 |
|---|---|---|---|---|
| 23 | **H03** 首页收藏入口配色 | ✅ | 伙伴底 `rgb(238,240,255)` 淡蓝 / 图鉴底 `rgb(255,247,230)` 淡金；标题 `rgb(47,50,56)` 16px、描述 `rgb(97,104,117)` 12px、箭头 `rgb(138,144,156)` 16px；对比度伙伴 11.35/4.95、图鉴 12.05/5.26；旧色 `#7A4B00/#9A6B12` 首屏 0 命中 | `r215c` |
| 24 | **H04** 首页锁定卡 | ✅ | `.lock-overlay` = 0；两张锁定卡标题 `rgb(107,114,128)`，解锁原因单行「答对18道题解锁」12px/高 16 `rgb(107,114,128)`、无横向溢出、锁图标 14×14、标题与原因不重叠 | `r215c` |
| 25 | **C03** 伙伴状态卡 | ✅ | 单卡 `.companion-vital` 高 **93**；卡头「Lv.1 初识 · 经验 0/40 · 还差 40」；升级/心情两条进度条高均 **6px**；升级填充品牌紫 `rgb(90,103,216)` 0%，心情 `rgb(233,112,95)` 60%（0.60） | `r215c` |
| 26 | **W04** 衣橱分类展开 | ✅ | 摘要名称「头饰」+ 副行 12px 单行不溢出（高 16.2）；状态行高 **37**；chip 审核1/待定1/可购13/成就19，chip 12px 高 30；筛选按钮 3 枚高 34；展开加载全部 **34** 件；点审核仅 1 件 review 卡；取消恢复 34 | `r215c` |
| 27 | **W05** 卡片状态 | ✅ | 试穿中：描边 `rgb(90,103,216)`、底 `rgb(240,243,255)`、内阴影 `…0 0 0 1px inset`；胶囊品牌紫白字，距 `.pw-art` 右/上各 **4px**（距卡片 11px），替代副文案；操作仅「取消」透明底下划线 12px 高 38；已穿戴 `.is-worn` 描边/底 `rgb(167,220,198)/rgb(244,251,247)`、浅绿胶囊、操作「使用中」 | `r215c` |
| 28 | **W06** 衣橱分类总览 | ✅ | 14 行、行高均 **72px**；状态文字 12px 高≈16.2；状态点 **8×8** 且语义色匹配（审核/待定 `rgb(217,119,6)`、可购 `rgb(192,138,62)`、成就 `rgb(154,160,166)`、套装 `rgb(90,103,216)`）；旧 `.pw-cat-missing/.pw-cat-hint` = 0；meta「上架 205 件 · 86 件金币 · 112 件成就/审核 · 2 件待定 · 5 件套装」 | `r215c` |
| 29 | **S02** 商店四段页签 | ✅ | 页签「徽章/头像/伙伴单品/主题」位于滚动区上方（tabs.bottom 242.3 ≤ scroll.y 242.3）；点头像 active=头像并滚到分组顶（偏移 4.4px）；分组序 徽章→头像→伙伴单品→主题→成就/藏品；藏品组「已收录 0/3 · 仅展示不出售」；伙伴入口「14 个分类 · 205 件在售」 | `r215c` |
| 30 | **S03** 商店余额/获取 | ✅ | 余额 `1,280` 15px + 金币图标 18×18；含「获取」；余额区高 **44**、距关闭 **24px**；关闭 44×44；获取面板展开高≈123 含途径/去答题；点「去答题赚金币」回首页且商店关 | `r215c` |
| 31 | **S04** 商店购买与不可重复 | ✅ | 43 个购买按钮全部 `data-repeatable=false`（43/43），无「数量」/可重复商品；首徽章 80 金币直购：1280→**1200**、`badge_castle` 入库、无数量确认层、按钮变「使用中」浅绿 `rgb(236,253,245)`；商店伙伴视图 14 分类无 legacy、dock 显示 1200 金币与完成 | `r215c` |
| 32 | **Q03** 答错反馈 | ✅ | `.correct-answer` 独立块 = 0；结果行单行「✗ 回答错误 · 正确答案：错误」18px `rgb(31,41,55)`；叉号透明底红描边 `rgb(185,28,28)`（CSS 1.5px，计算值 1px）；鼓励条中性底 `rgb(249,250,251)` 字 `rgb(89,97,115)` 左框透明；解析标题品牌紫 `rgb(90,103,216)` | `r215c` |
| 33 | **Q04** 剧情引子 | ✅ | 遮罩 `rgba(17,24,39,0.68)` + `blur(3px)` + z-index **9998**；正文 17px/29px；线索共 3 条默认仅 1 条（1/3），「查看线索（共 3 条）」高 44，展开 3/3 变「收起线索」；「开始答题」高 46、「跳过」高 44；无横向溢出 | `r215c` |
| 34 | **K03** 收藏网格 | ✅ | 页头高 121；5 列首排对齐，整格高 **113.3**、行距 **11.4px**；已获得名称 12px/16px `rgb(61,63,69)` 单行省略；稀有度 11px/14px `rgb(111,114,108)`；未获得统一 `rgb(125,128,125)`（「未发现 / 专属残片 0」11px/14）且图片数 0 | `r215c` |
| 35 | **A01** 成就墙筛选与第二行 chips | ✅ | 主筛选 3 枚同排高 36、宽各≈127.3（全部系列/最近可拿/已获得）；第二行 **31** 个系列 chip 高≈36.7、内容宽 **3439.2**，内部滚动容器可视宽 358 可横滑（scrollLeft 实测 220），右缘 16px 渐隐；全部系列 31 张系列卡、最近可拿 44 项、已获得 12 枚 | `r215c` |
| 36 | **A03** 成就批量庆祝层 | ✅ | 默认种子弹批量摘要：文案「获得 12 枚成就 / 展示前 5 枚，完整列表见成就墙」，展示 5 枚 +「+7 更多」（共 6 项）；关闭 44×44；按钮高 全部收下≈63.9 / 查看成就墙≈57；「全部收下」写入 `store.achievements` 12 枚并停留成就墙；「查看成就墙」停留成就墙；单枚模式「初出茅庐 / 完成首次答题 / 继续探索」保留 | `r215c` |
| 37 | **P03** 个人页菜单 | ✅ | 9 项行高均 **60**；图标槽 24×24；标题 16px；值 13px；除末项外 `::after` 1px 左 72px；分组末项「清除错题本」与「关于与更新」分隔线隐藏；禁用行 `opacity:1`、标题/原因 `rgb(154,160,166)` 13px（暂无错题/暂无可清）；无红底 0 徽章；进度胶囊紫底蓝字 | `r215c` |
| 38 | **P04** 关于与更新 | ✅ | 入口行「关于与更新 v2.1.5」高 **60**；高级设置无重复入口；关于半屏打开版本 `v2.1.5`；诊断默认折叠，展开 3 条 12px/18px 等宽 `rgb(89,97,115)`；复制诊断 toast 可见 z=3000；点「应用更新」跳更新页且关于层关闭 | `r215c` |
| 39 | **U01** 应用更新页 | ✅ | 初始标题「暂无下载任务」，无「已是最新版本」；当前版本 `v2.1.5`、最近检查「尚未检查」；返回/检查更新按钮高 **46**；更新说明 **4** 条、说明区高 **190**；H5 检查后「当前环境不支持应用内更新」+说明，写入最近检查时间（2026-12-20 19:09）；刷新后保留结果与时间、不退回初始态；点返回回到个人页 | `r215c` |

> 注：U01 测试中 `uni.navigateBack` 依赖页面栈，脚本先点返回再 reload 验证持久化；直接新开更新页 URL 时返回按钮无栈可退属 H5 路由既有行为，非本轮缺陷。

---

## 4. 范围 2：QA beta.14 三条复验

| 编号 | 原问题 | 状态 | 2.1.5 实测（430 / 375） |
|---|---|---|---|
| **QA-B14-01** | `.pw-action` 有效热区退回 38px | **已修复** | 全部 `.pw-action` 有 `::after`（absolute, top -3px, height 44px, left/right 0）；抽样首卡/金币件/已穿戴件：视觉高 38px，**有效命中高 45px**（430 宽 103.1、375 宽 86.3），视觉上下 ±2px `elementFromPoint` 均命中按钮 |
| **QA-B14-02** | 375 伙伴页两处小字 10/10.5px | **已修复** | 375 `.ssp-piece-state` ×35 均 **11px**、`.ssp-reward` ×5 均 **11px**（430 为 11.4667px / 12.04px）；面板与伙伴页无横向溢出、无 <11px 残留 |
| **QA-B14-03** | 375 每日任务「闯关」折行孤字 | **已修复** | 375 四项任务状态均单行高 15px，「闯关」显示短句「0/60 · 差60关」（`@media ≤400px` 隐藏 full 显示 short）；430 显示完整「0/60 · 还差60关」单行 |

（X01 375 在 2.1.5 新增的 A03 批量摘要层出现 6 个 10px 节点 → 新记 **QA-215-01 P2**，不阻断。）

---

## 5. 范围 3：旧件下架退款（`legacy.mjs` 13/81/0 failed，430+375）

### 5.1 旧件清单（源码口径独立核对）

- `listLegacyWardrobeItems()` 实测 **54 件**：金币来源 **45 件**（标价合计 **10,840**）、成就来源 **5 件**（`hair-galaxy, ear-peak, ear-day300, beard-long, mask-companion`）、集卡免费赠品 **4 件**（`hair-buns, hat-graduate, ear-chain, back-pack`）。
- 逐件退款额 = 原标价且 >0（45 件）；免费/成就件退款额 = 0（`legacyWardrobeRefundAmount`）。45 件金币旧件价格与 `src/utils/legacyWardrobeRefund.js` 目录逐项一致（清单见开发报告 4.2；QA 用源码模块独立计算，不依赖开发 inventory）。

### 5.2 实测场景

| 场景 | 期望 | 实测 | 结果 |
|---|---|---|---|
| 新用户首启（430/375） | 不弹迁移提示、无账本、无旧件 | 无 `.uni-modal`/无「旧件下架」toast；`legacyItemRefunds={}`；owned/layers 无旧件 | ✅（但新用户解锁集卡后见 QA-215-02 ❌） |
| 场景 A 老档首启（430/375） | coins 500 + 逐件退款；账本=标价之和；旧件/旧层全清；新件与非外观进度保留 | 弹窗「旧件下架，已返还 **1680** 金币。已移除 **20** 件旧件并清空对应穿戴。」单按钮「知道了」；coins 500→**2180**；账本 **18 键**：10 件金币旧件 `hair-short 180 + hat-beret 140 + ear-hoop 220 + top-tee 160 + face-mark 190 + glass-round 160 + mouth-smile 120 + mask-eye 220 + face-glasses 120 + bot-skirt 170 = 1680`，8 件免费/成就件记 0（`hair-buns/hat-graduate/ear-chain/back-pack/hair-galaxy/ear-peak/beard-long/mask-companion`）；owned 旧件全清仅余新件 3 件（`b7-bottom-wide-denim`/`b7-coat-cloud`/`hat-paper-boat`）；已穿戴旧层全清（含仅穿戴未购 `glove-knit`/`face-mask`，不退只清）；新层 `top/bottom` 保留；等级 5/经验/学习天数/答题/收藏/成就保留 | ✅ |
| 场景 A 二次启动 | 不重复弹窗/退款/写账本 | 无弹窗；coins 2180 不变；账本/owned/层不变 | ✅ |
| r9 头像缓存重绘 | 旧 r8 快照被 r9 覆盖，答题头像重绘 | 注入 `FAKE_OLD_R8` 快照 → 签名变 `r9-legacy-wardrobe-delist\|happy\|5cc186…9bd6`；快照重绘（quiz 长度 44,710，不含 FAKE）；答题页 DOM 不引用旧假快照 | ✅ |
| 迁移中断重跑 | 仅补退未记账旧件，不二次退 | 账本已有 `hair-short:180`、coins 680：重跑弹窗「已返还 **360** 金币。已移除 **4** 件旧件…」；coins 680→**1040**；账本 `180+220+140=540`；旧件/旧层（含仅穿戴 `glove-knit`）清空、新件保留；再启动不再弹/不再退 | ✅ |
| 云合并（函数级 `layerMerge.js`） | 合并/归一化幂等、不重复退、远端迟到旧件补退 | 6 场景：①local 已迁 + base/remote 旧档 → coins 680 不重退、owned 清旧；②base 缺失 → 仍 680；③两端旧档 → 一次性退 180（500→680）；④两端各自已迁 → 仍 680；⑤远端迟到新增 `ear-hoop` → 退 180+220=400、coins 1100；⑥重复三方合并 → 仍 1100、账本和 400。归一化 3 项：旧档 500→680 且幂等；未知 id 丢弃、固定金额、免费件 0、已记账不重退 | ✅（纯函数级，无真实云账号 E2E，见 §10） |
| 货架/商店/我的旧件 0 残留 | 14 分类 205 件、旧件 0 命中 | 货架 14 分类逐类扫描共 **205** 件（去重 205），与 54 件旧件清单交集 **0**；无 legacy/旧款分类；商店伙伴入口「14 个分类 · 205 件在售」，商店伙伴视图 14 分类无 legacy/无「旧件/旧款」字样；`data-category="legacy"` = 0 | ✅ |

---

## 6. 范围 4：正式版本与关于页（`version.mjs` 3/14/0、`reg2a` X215-R2-1 12 项）

- 四处版本：`package.json` = **2.1.5**；`src/manifest.json` = **2.1.5 / 2028**；`android/app/build.gradle` = **2.1.5 / 2028**；`updates/version.json` 顶层 `apkVersionName 2.1.5 / apkVersion 2028`。
- 运行期：关于层/更新页标题显示 **v2.1.5**；关于页诊断、复制、跳更新均正常（P04）。
- `npm run check-version` → OK（2.1.5 / 2028 / 2026121503），EXIT=0；`npm run test:xingya` → 206/206。
- `contentVersion` 仍 **2026121503**（`content/content-pack-2026121503.zip`，1,103,522 B，sha256 `ab5300f1…d6e0`）。
- `packages.apk` 仍指向 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B，sha256 `2b938179…789f`），工作区无 APK 实体 → **按发布前待办记录，不算新缺陷**（见 §9）。

---

## 7. 范围 5：全量回归

| 领域 | 实测 | 证据 |
|---|---|---|
| 205 件货架 | 14 分类逐分类全量渲染（分批 12）无重无漏、状态分布与契约一致：头饰 34/发夹 46/眼镜 15/耳饰 8/面具 9/发色 8/上衣 13/下衣 8/鞋 8/背饰 23/手持 20/虹膜 2/徽章 6/背景 5 = **205**；14 个槽位各抽 1 件试穿/预览/取消全通过 | `reg2a` |
| 118 件新服饰 | 117 件在架可见，`mor-007 (cw4-clip-flag)` 按设计隐藏且不在任何分类 DOM | `reg2a` |
| 100 件收藏实时 3D | 首屏仅 9 格（无 canvas）→ 展开 100 格唯一；滚动 25/50/75/100% 懒加载 50/70/90/100 无破图；逐件详情 **100/100** 实时 3D 就绪（平均 787ms、最大 1331ms）、阴影地面可见（采样像素占比 0.014–0.035）、单 canvas、关闭释放；DPR2 430/375 缓冲 284×284 / 248×248，DPR3 426×426 / 372×372 | `reg2b`、`r215b`、`reg2c` |
| 成就 23 项 / 审核件 | 数据 23 defs / 100 绑定件；3 个普通成就发 **13 件**并入账 13 条，审核成就 `ach-content-bronze-review` 4 件只闩锁不发放/不写账本；成就墙「星芽装扮」23 卡，3 普通显示已获得+奖励 chip 已拥有，审核卡显示「内容审核中 · 进度已达成」；二次启动发饰账本 13 条不重复（E1 的 owned/弹窗失败见 §8.1 QA-215-02） | `reg2e` E1 |
| 旧档升级（E2） | 无旧 2D 件老档：17 件 owned、10 个非空外观槽（含 `hc-ink` 发色）、6 收藏 + 23 残片、5 旧成就与旧账本保留；`totalAnswered=20` 不触发补算（0 传承）；无旧件弹窗；3D 正常；二次启动持久且无退款 | `reg2e` E2 |
| 老档补算补发（E3） | 30 题老档：补锁 `ach-first-answers` 并发 5 件音符发夹，入库+账本 5 条，不改金币/经验（500/430），旧账本 `total_100` 保留；衣橱分类行发夹 `5/46 · 审核中 8`；二次启动不重复发/记账 | `reg2e` E3 |
| 断网/故障回退 | GLB 6 类故障（500/18s 超时/畸形/中断/空包/204）→ 静态图 + 「静态图 · 重试 3D」高 28px，可重试恢复，上下文平衡；断网未缓存详情→本地占位 + 重试（不空白）→联网恢复实时 3D；弱网 480kbps 成功出实时 3D（7 断言全过） | `reg2b` |
| 衣橱试穿/结算/商店 | 2 件金币件整单购买扣款=合计并写回 owned/layers；含潜水盔弹确认层（取消不变/确认扣款穿戴并摘镜）；徽章 80 币直购入库；禁用态「去答题」跳首页；伙伴页「去答题 ›」回首页进入每日答题 | `reg2d` |
| 四档 430/375×DPR2/DPR3 | 每档：首页/伙伴 3D/衣橱整页滚动+末排/试穿 dock/商店抽屉/收藏详情（缓冲/阴影/释放）/答题/个人/成就全部无横向溢出、无内部遮挡；375 DPR3 另验 QA-B13-01 toast 5 类均 topmost；四档 consoleErrors=0/failedResponses=0/pageErrors=0 | `reg2c` |
| 控制台/网络 | 全部脚本 consoleErrors=0、failedResponses=0、pageErrors=0；仅 reload 预取 `version.json` 的 `net::ERR_ABORTED` ×3（预期） | 汇总表 |

---

## 8. 缺陷清单（P0–P3）

明细与机器可读清单：`defects.json` / `defects.csv`。**P0=0，P1=1（阻断），P2=1（不阻断），P3=0。**

### 8.1 QA-215-02（P1，**阻断发布**）集卡成套赠品仍发放已下架旧件：新用户/已迁移老用户每次冷启动重复弹「旧件下架，已返还 0 金币」

- **组件**：`src/utils/companion.js`：`CARD_SET_GIFTS`（L77-82）、`grantGiftIfMissing`（L477-483）、`settleCompanion`（L292-294）、`unlockKnowledgeCards`（L468-472）、`settleCardSetRewards`（L489-504）；`src/packageQuiz/companion/companion.vue`（L206-210 集卡面板、L407-411 `giftName`）；`src/pages/profile/profile.vue`（L1110-1113）；`src/App.vue`（L79-99 迁移弹窗）。
- **根因**：`CARD_SET_GIFTS` 仍把 4 件已下架旧件（`hat-graduate` 学士帽 / `back-pack` 双肩包 / `ear-chain` 星垂长耳线 / `hair-buns` 双丸子）当集卡赠品；`grantGiftIfMissing` 只判断 `owned` 是否包含即把旧件写回 `companionOutfits.owned`；`settleCompanion`（个人页/伙伴页 onShow）、`settleCardSetRewards`、`unlockKnowledgeCards`（解锁第 5 张卡时）都会触发。下一次冷启动 `App.vue` 迁移再次把它当“旧件”移除（`removedOwned.length>0 → migrated=true`）并弹窗、写 `legacyItemRefunds`，而 `settleCompanion` 又会再补发 → 每次启动循环。
- **期望**：旧件下架后不再向 `owned` 写入 4 件旧赠品；集卡面板不再展示旧件奖励；新用户不弹「旧件下架」迁移提示；已迁移用户二次及后续启动不弹窗、`legacyItemRefunds` 不新增。
- **实际（均可复现）**：
  1. **新用户**（新 context，coins 0 / owned []）：通关历史七上第 1–5 课 BOSS（`1-1..5-3` completed，真实解锁 5 张卡路径）→ 进入个人页（`unlockCardsFromProgress → unlockKnowledgeCards → grantGiftIfMissing`）：`owned` = `["hat-graduate"]`；伙伴页集卡面板显示 **「历史·七上 5/5 赠 学士帽」**。
  2. 回首页 `reload`（冷启动 #2）：弹出 **「旧件下架 旧件下架，已返还 0 金币。已移除 1 件旧件并清空对应穿戴。 知道了」**；`owned=[]`、`legacyItemRefunds={"hat-graduate":0}`。
  3. 关闭弹窗再进个人页：`owned` 再次变 `["hat-graduate"]`；再次 `reload`（冷启动 #3）：**同一弹窗再次出现**。
  4. **迁移老档**（`companionCards` 6 张历史七上卡 + `owned=[hair-short,hat-graduate,top-robe]` + hair 层 `hair-short`，coins 500）：首启弹「已返还 180 金币。已移除 2 件旧件…」coins 680、账本 `{hair-short:180, hat-graduate:0}`、owned `[top-robe]`；进个人页后 owned `[hat-graduate, top-robe]`；二次启动再弹「已返还 0 金币。已移除 1 件旧件…」，coins 仍 680。
  5. `reg2e` E1 全成就场景：首读 owned 14（13 件成就奖励 + `hat-graduate`），二次启动 owned 13、`removedOnRelaunch=["hat-graduate"]`、`legacyItemRefunds={"hat-graduate":0}`、弹窗同文案。
- **复现步骤**：起 8975 服务 → 新 context 打开首页 → 将 `game.levelProgress` 的 `1-1..5-3` 置为 `completed`（或实际通关 5 课 BOSS）→ 进个人页 → 读取 `user.companionOutfits.owned` 为 `["hat-graduate"]` → 进伙伴页看集卡面板「赠 学士帽」→ 首页 `page.reload()` 弹窗 → 关闭后再进个人页 → 再 `reload()` 再次弹窗；或运行 `node reports/qa/2.1.5/scripts/reg2e.mjs`（E4 4 条断言全失败、E1 2 条失败）。
- **影响范围**：4 个集卡组任意一组 ≥5 张卡的新/老用户（历史·七上/七下、地理·七上、道法·七上）；老用户历史上集齐过卡组即命中。体验为每次冷启动错误迁移弹窗、旧件每次访问个人/伙伴页后重新进入 owned、`legacyItemRefunds` 写 0 元记录、集卡面板仍宣传已下架旧件；不改金币与其它进度、无崩溃。
- **建议修复**：① `grantGiftIfMissing` 对 `isLegacyWardrobeItem(giftId)` 直接 `return ''`（并按产品口径替换/取消 `CARD_SET_GIFTS` 4 件旧赠品）；② `companion.vue` 集卡面板不再渲染旧件 `giftName`；③ 读档（`normalizeCompanionOutfits`）过滤 `owned` 中旧件 id；④ 增加回归：新用户解锁 5 卡→重载无弹窗；老档迁移→访问个人/伙伴页→重载无弹窗且账本不新增；`npm run test:xingya` 覆盖。
- **证据**：`logs/reg2e.log`、`data/reg2e.json`（X215-R2-E4-cardset-gift detail：afterProfile/cardSetPanel/launch2/launch3；X215-R2-E1 afterReload）、`screenshots/reg2e/04-qa215-02-launch2-modal.jpg`、`screenshots/qa215-02-newuser-cardset-panel.jpg`、`screenshots/qa215-02-newuser-launch2-modal.jpg`、`screenshots/qa215-02-oldsave-launch1-modal.jpg`、`scripts/reg2e.mjs`。

### 8.2 QA-215-01（P2，不阻断）375 宽成就批量解锁摘要层名称 10px

- **组件**：`src/components/AchievementUnlock.vue` → `.summary-item-name`（`font-size: 20rpx`，L257-259）。
- **期望**：X01 要求 7 个目标页可见文字（除答题页 `.story-figure-credit` 10px）均 ≥11px；同类小字按 22rpx=11px@375 修复（QA-B14-02）。
- **实际**：375×812 DPR2 `.summary-item-name` computed **10px**（6 节点：收藏家/基础扎实/初出茅庐/渐入佳境/小有所成/更多）；430 DPR2/DPR3 **11.4667px** 通过；单枚解锁模式不受影响；A03 功能断言全部通过。
- **复现**：375×812 DPR2 新用户进入 `#/packageQuiz/achievements/achievements` 首次批量摘要层读取 `.summary-item-name` 字号；或 `r215b.mjs` 的 `X215-R1-X01-375x812-dpr2`。
- **影响**：仅 375 首批批量摘要层成就名偏小，可读、无截断/遮挡/功能影响；430 合规 → **不阻断**发布（但在 QA-215-02 修复复验时可顺手改 22rpx）。
- **证据**：`logs/r215b.log`、`data/r215b.json`、`screenshots/c215-375-ach-initial.png`、`screenshots/probe-375-ach-initial.png`。

---

## 9. 已知发布前待办（不计新缺陷）

| 编号 | 事项 | 状态 |
|---|---|---|
| KNOWN-APK-POINTER | `updates/version.json packages.apk` 仍指 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B / sha256 `2b938179…789f`），工作区 `updates/apk` 无新 APK 实体 | 按用户口径为发布前待办；打包 2.1.5 APK 后需替换指针与 sha256/大小并复验更新链路 |
| KNOWN-APK-UNVERIFIED | 本轮未打包 APK，环境无 adb；真机安装、Android WebView GPU、safe-area/刘海屏、U01 `latest/available` 原生检查分支未验证 | 发布前需在 Android 真机冒烟（H5 生产归档已等价验证） |

---

## 10. 验证限制

1. **无 adb / 未打包 APK**：所有结论基于 commit `df6eba4` 生产 H5 归档；原生壳行为（安装、WebView GPU、状态栏 safe-area、应用内更新下载安装）未实测。
2. **云合并为函数级验证**：`legacy.mjs` N2 将 `src/utils/layerMerge.js` 源码复制为可 Node 导入模块并对 `mergeLayerPayload / normalizeLayerPayload` 跑 6 合并场景 + 3 归一化场景，未接真实云账号做端到端双端同步。
3. **弱网/断网/GLB 故障为 Playwright 注入模拟**（路由 abort/延迟/畸形响应、CDP 限速 480kbps）。
4. **老档构造**基于当前新档 state 模板填充 legacy 字段，经 `addInitScript` 注入后首次加载迁移；已覆盖部分拥有/部分穿戴/仅穿戴未购/成就/免费件与中断账本。
5. 旧件 45 件金币清单按源码模块独立计算与逐件场景 A 退款核对，全量 54 件未逐件各造一档（按来源/价格分组+逐件等式覆盖，风险低）。

---

## 11. 证据索引与复现命令

```
reports/qa/2.1.5/
├── REPORT.md                本报告
├── defects.json             P0–P3 缺陷 JSON（含 gate 结论）
├── defects.csv              P0–P3 缺陷表
├── scripts/
│   ├── lib.mjs              公共库（BASE 默认 http://127.0.0.1:8975）
│   ├── version.mjs          版本/归档/单测/APK 指针
│   ├── r215a.mjs r215b.mjs r215c.mjs   39 条 UI + QA-B14 三条 + QA-B13-01
│   ├── legacy.mjs           旧件退款 54 件/场景/幂等/中断/云合并/r9/货架 0 残留
│   ├── reg2a.mjs reg2b.mjs reg2c.mjs reg2d.mjs reg2e.mjs   全量回归
│   └── probe215.mjs         探针（探索用）
├── data/*.json              各脚本原始断言/detail（r215a/b/c、legacy、version、reg2a-e）
├── logs/*.log               执行输出（check-version.log、unit-test.log、各轮日志）
└── screenshots/             截图（根目录 probe/qa215-02 证据 + reg2e/reg2/round2 等）
```

复现（先起服务）：

```bash
# 1) 校验归档并解压（只读校验，不改代码）
sha256sum /trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.5/xingya-h5-2.1.5-df6eba4.tar.gz
mkdir -p /tmp/215-h5 && tar -xzf /trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.5/xingya-h5-2.1.5-df6eba4.tar.gz -C /tmp/215-h5
# 2) 起静态服
PORT=8975 SITE_ROOT=/tmp/215-h5/h5 node scripts/serve-site.cjs
# 3) 逐脚本执行（QA_PORT 默认 8975）
cd /workspace/space-time-explorer-k8a93d0b
for s in version r215a r215b r215c legacy reg2a reg2b reg2c reg2d reg2e; do
  QA_PORT=8975 node reports/qa/2.1.5/scripts/$s.mjs > reports/qa/2.1.5/logs/$s.log 2>&1
done
# 预期：r215b X01-375 失败（QA-215-01）、reg2e E1/E4 失败（QA-215-02），其余全过；console/failedResponses/pageErrors 为 0
npm run check-version && npm run test:xingya
```

- 10 个脚本合计：**105 tests / 1,657 assertions / 3 failedTests（全部对应上述 2 个缺陷）/ 7 failedAssertions**；consoleErrors=0、failedResponses=0、pageErrors=0、failedRequests=3（均为 reload 预取 `version.json` 的 `ERR_ABORTED` 预期）。
- 交付副本：本报告与 `defects.json` / `defects.csv` 已同步到 `/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/qa-2.1.5/`。
