# space-time-explorer 2.1.5-beta.14 独立复验报告（22 条 UI 改动 + 全量回归）

- 测试对象：`feat/xingya-beta9` 分支 commit `6ef562770241971aab33f320d5f41c2f49c07c1f`（`chore(xingya): 版本 2.1.5-beta.14 / 2027`；显式 checkout 到本地分支 `qa/beta14-6ef5627`，**未使用分支 tip**；tip `fb89c4a` 仅多 `BETA14-RELEASE-REPORT.md`）
- 测试产物：H5 归档 `/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-beta14/xingya-h5-beta14-6ef5627.tar.gz`
  - 实测 `size = 44,801,092 B`、`sha256 = f319189c36f23805a3f26c99d1007721ed6cbcfe82821fb061e1d9dc1d662771`、普通文件 `2206` 个（与任务口径一致）
  - 解压至 `/tmp/beta14-h5/h5`；`version.json`：`version: 857e8e969432`，`sw: v2.1.5-beta.14-857e8e96`，`generatedAt: 2026-12-20T08:58:36.120Z`
- 本地服务完整地址：**`http://127.0.0.1:8974/`**（`PORT=8974 SITE_ROOT=/tmp/beta14-h5/h5 node scripts/serve-site.cjs`，后台运行中）
- 测试日期：2026-12-20（Asia/Shanghai）；环境：Node v22.23.4、Google Chrome 157.0.8103.38（headless + SwiftShader 软件 GL）、Playwright 1.67.0-alpha-2026-12-17；移动视口 `isMobile + hasTouch`
- 约束遵守：**未修改业务代码、未 push、未打包**；工作树仅未跟踪 `reports/qa/`（含历史 beta12/beta13 报告），HEAD 即目标 commit

### 关于 APK（未验证声明）

APK 暂未打包，本环境**没有 APK 文件、也没有 adb**，因此：

> **APK 安装、冷启动、覆盖升级及真机（含 safe-area 刘海/挖孔屏、真实 GPU 的 DPR3 实时 3D）均未验证。** 本报告全部结论来自该 commit 对应生产 H5 归档（`v2.1.5-beta.14-857e8e96`）的等价验证。

---

## 0. 结论摘要

| 轮次 | 范围 | 测试数 | 断言数 | 失败测试 | 失败断言 | consoleErrors | failedResponses | pageErrors | failedRequests |
|---|---|---|---|---|---|---|---|---|---|
| 第一轮 | 22 条 UI 改动逐条独立核对 + §7 偏差 + QA-B13-01 + 字号扫描 | 26 | 465 | 2 | 2 | 0 | 0 | 0 | 4（全部为页面跳转/reload 时 `version.json` 预取 `net::ERR_ABORTED`，测试副作用） |
| 第二轮 | 全量回归（版本/205 上架/118 服饰/整单结算/成就/旧档/100 收藏 3D/GLB 故障/断网/弱网/四档全页面） | 17 | 645 | 0 | 0 | 0 | 0 | 0 | 0 |
| **合计** | | **43** | **1110** | **2** | **2** | **0** | **0** | **0** | **4（预期副作用）** |

> 说明：第一轮 2 条失败断言分别对应新缺陷 **QA-B14-02（X01 375 字号）** 与 **QA-B14-03（375 首页任务换行）**；另有 **QA-B14-01（操作按钮 38px 热区）** 由实测尺寸/命中取证发现（不在失败断言计数中）。第一轮 `B14-R1-K-430x932-dpr3` 初次运行的 3 条失败为**测试脚本种子被页面 unload 竞态覆盖**（“残片足够”场景仍读成 0 片），非产品问题；已修正种子方式并用 `round1b-k-dpr3-fix.mjs` 独立复验通过（1 test / 5 断言，已计入上表第一轮统计）。

**第一轮结论：22 条中 20 条完全落地，2 条部分落地/存在偏差；上轮 QA-B13-01 已修复；新发现 P2×2 + P3×1，均不阻断装机。**

- 完全落地并独立复测通过（20 条）：H01、H02（430 正常；375 偏差见 QA-B14-03）、C01、C02、W01、W02（含 44px 热区偏差见 QA-B14-01）、W03、S01、Q01、Q02、K01、K02、K04、K05、K06、P01、P02、X02、X04、A02。
- 部分落地（2 条）：**W02 的 38px 操作位**（由 beta.13 的 44px 退回 38px，无扩展热区 → QA-B14-01 P2）；**X01 字号底线**（430 达标，375 伙伴页“五学科外观套装”面板仍有 40 个可见文本 10/10.5px → QA-B14-02 P2）。
- 轻微偏差（1 条）：**H02** 在 375 宽“闯关”状态仍换两行并出现“关”单字孤行 → QA-B14-03 P3。
- 上轮 **QA-B13-01（详情弹层 toast 被遮罩盖住）已修复**：4 档视口下 审核中/成就待定/金币不足/专属残片不足/兑换成功 共 5 类 toast 全部 `z-index=3000`、`visible=true`、`topmost=true`。

**第二轮结论：通过（17 tests / 645 断言，0 失败，0 consoleErrors，0 failedResponses，0 pageErrors，0 非预期 failedRequests）**

- 版本：`package.json` / `src/manifest.json` / `android/app/build.gradle` / 关于页 / `updates/version.json` 顶层均为 `2.1.5-beta.14 / 2027`；`check-version` OK；`test:xingya` **176 tests / 176 pass / 0 fail**；归档 sha256/大小/文件数与任务口径一致。`packages.apk` 仍指 `2.1.4/2014`（已知发布前待办，不计新缺陷）。
- 205 件上架逐分类全量渲染不重不漏、状态分布与数据契约一致；118 新服饰 117 件在架（`mor-007/cw4-clip-flag` 隐藏）；14 槽位各抽样 1 件试穿，dock 新格式“已选 13 件 / 合计 1410 / 另有 5 件仅预览，不计入金额”通过。
- 整单结算回归：2 件金币件直接购买并穿戴；含潜水盔弹确认层（整单含潜水盔 / 确认购买 2 件？/ 合计 X 金币 / 互斥说明），取消不变、确认后扣款=合计、owned/layers 写回且原眼镜摘除保留拥有权；100 金币不足时 toast“金币不足 · 整单还差 X”且不扣款不入库；商店 80 金币徽章购买并自动佩戴、按钮变“使用中”。
- 成就：3 个普通成就 13 件发放并写账本、审核 4 件只闩锁不发放、抽屉联动、二次进入幂等；beta.10 旧档 37 owned/19 层/6 收藏/23 残片/5 旧成就保留，不误发 88 件，「我的旧款」仅回显已拥有，二次启动持久；30 题老档补发 5 件音符发夹且不重复。
- 100/100 收藏详情实时 3D 全部就绪（avg 836ms / max 1561ms），单 canvas、阴影 10 件采样均有投影（ratio 1.42%–3.69%）、关闭后上下文平衡；列表懒加载 9→50→70→90→100 无破图。
- GLB 6 种故障（500 / 超时 18s / 畸形 / 中断 / 空 200 / 204）全部在 657–18,555ms 内回退静态 768 图 + “静态图 · 重试 3D”芯片（高 28px），上下文平衡；解除故障后点重试芯片均可恢复实时 3D。
- 断网未缓存详情显示本地占位与“图片加载失败 / 重试”，离线重试不空白；联网重试恢复实时 3D；弱网 480kbps 14,388ms 出实时 3D（≤18s）。
- 四档 430/375 × DPR2/DPR3：全页面（首页/伙伴/衣橱/商店/收藏+详情/答题/个人/成就）无横向溢出、关键组件在视口内、console/failedResponses/pageErrors 全 0；K05 canvas 缓冲精确命中 430：284/426，375：248/372；375 DPR3 长列表 100 格懒加载无破图；375 DPR3 toast 四层复测通过。

**装机建议：不阻断装入 beta.14。** 3 个新问题均为 P2/P3 体验类，无 P0/P1、无功能/数据/崩溃问题；建议 beta.14 APK 打包前或 beta.15 修复 QA-B14-01（44px 热区）与 QA-B14-02（375 字号），并继续完成 `updates/version.json packages.apk` 指针替换（已知待办）。

---

## 1. 环境与版本

| 项 | 实测 |
|---|---|
| 仓库 / 工作区 | `/workspace/space-time-explorer-k8a93d0b` |
| commit | `6ef562770241971aab33f320d5f41c2f49c07c1f`（本地分支 `qa/beta14-6ef5627`） |
| 版本 | `2.1.5-beta.14 / 2027`（package.json、manifest、gradle、关于页、updates 顶层） |
| H5 归档 | 44,801,092 B，sha256 `f319189c…2771`，2206 文件；SW `v2.1.5-beta.14-857e8e96`；`version: 857e8e969432` |
| 服务 | `http://127.0.0.1:8974/`（生产 H5 归档） |
| `npm run check-version` | EXIT=0：`2.1.5-beta.14 / versionCode 2027 / contentVersion 2026121503（未动）/ 下一版至少 2028`（`logs/check-version.log`） |
| `npm run test:xingya` | `# tests 176 / # pass 176 / # fail 0`，duration 4665ms（`logs/unit-test.log`），含 `tests/xingya-beta14-ui-review.test.js` |
| `updates/version.json` | 顶层 `apkVersionName: 2.1.5-beta.14`、`apkVersion: 2027`；`packages.apk` 仍为 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B）→ 已知待办 |
| 设备 | `which adb` 无结果；无 APK 文件 → 安装/真机未验证 |

---

## 2. 22 条 UI 改动逐条核对（按开发报告 §2 与任务清单）

数据：`data/round1a.json`、`data/round1b.json`、`data/round1b-k-dpr3.json`、`data/findings-probe.json`、`data/probe-w02.json`；脚本：`scripts/round1a.mjs`、`scripts/round1b.mjs` 等；截图：`screenshots/r1a-*`、`screenshots/r1b-*`、`screenshots/findings-*`。

| 编号 | 结论 | 独立实测要点 | 证据 |
|---|---|---|---|
| **H01** | 已落地 | 旧 `.companion-entry/.atlas-entry` 计数 0；收藏区 2 枚 `.collect-entry` 横排（430：192.7×64 ×2，y=239.5；375：167.5×64 ×2，y=233），均首屏内；“学习伙伴/装扮 · 出游”“知识图鉴/已收录 0/299”；每日任务区 top：430 **452.5**、375 **427.0**（与报告一致）；标题 16px/说明 12px；无横向溢出 | `r1a-430/375-home.png` |
| **H02** | 430 通过；375 偏差（QA-B14-03 P3） | `.four-name` 12px、`.four-status` 11px；默认 `rgb(95,99,104)` 对卡底 `rgb(249,250,251)` 对比度 **5.79:1**，完成 `rgb(107,114,128)` **4.63:1**（均 ≥4.5）；强制 `.four-card.all` 后 `.four-item` opacity 均 1；430 状态高均 15px；**375 闯关状态高 30px（断为“0/60 · 还差60”+“关”）** | `r1a-375x812-dpr2-home.png` |
| **C01** | 已落地 | `.companion-hero-wrap` **300×300**（430/375 同），标签与状态不重叠；三入口（`.companion-quick-item` 3）；`.companion-vital` 高 **93**；喂食/出游按钮高 **87**；`.companion-tip` 0 条，规则入口可开/关弹层（含概率/保底/出游说明）；衣橱 `.partner-wardrobe` 430 首屏内、375 第二屏 | `r1a-*-companion-disabled.png`、`r1a-*-companion-rules.png` |
| **C02** | 已落地 | 禁用态 opacity **1**、背景 `rgb(242,244,248)`、边框 `rgb(226,230,239)`；标题 `rgb(89,97,115)` 对比 **5.64:1**、原因 `rgb(104,111,124)` **4.59:1**（报告偏差项：建议 #6B7280 实际 4.39:1，改 #686F7C 达标）；标题行不溢出；保留“去答题 ›”（点按 switchTab 回首页，见 §5） | 同上 |
| **W01** | 已落地 | 试穿态 `.pw` height `3090px(430)/2925px(375)`、overflow visible；`.pw-head` sticky top 44px；`.pw-scroll` 无内部滚动（scrollH==clientH）；`.pw-dock` sticky bottom 0（高 65px）；末排操作按钮底 835.7 < dock top 867（430）/ 716.4 < 747（375），间距 **24.3 / 23.6px**；46 件全部加载；无横向溢出；搜索态按钮变“收起搜索” | `r1a-*-wardrobe-tryon.png`、`r1a-*-wardrobe-bottom.png` |
| **W02** | 主体落地；**44px 热区偏差（QA-B14-01 P2）** | 首卡 430：图区 1.22（1:0.82）、名称 **14px/20px 高 40px**（两行 clamp）、状态 **11px/16px** 单行 + `title` 全文、价格 **13px**（数值 200 + 12px 金币图标，无“金币”文字）、操作按钮 **38px 高/12px/圆角 999**、`.pw-grid align-items:stretch`、同排卡底对齐；375 首卡 100.3×212.8；**实测 `.pw-action` 高 38px（非 44px），padding 0 4px，无伪元素扩展热区，上下 3/6px 命中 `.pw-card-bottom`**；状态短句实测：成就奖励 · 不可购买(99, 全部省略+title)、审核中 · 暂不可获得(13)、成就待定 · 暂不可获得(2)、集齐本科 6 件解锁(5)、可金币购买(86)、试穿中/已拥有/使用中 | `findings-*-wardrobe-card.png`、`data/probe-w02.json` |
| **W03** | 已落地 | 顶栏只显“试穿中 1 件 / 预览不保存，购买后自动穿上”；dock 主行“已选 1 件 / 合计 200”，副行“预览不保存，购买后自动穿上”宽 430:210/210、375:160/160 不换行；主按钮 `rgb(90,103,216)` 白字“购买并穿戴·200”高 44；buyable=0（选成就件）→“仅预览” `data-disabled=true` `is-disabled` opacity 1；coins=0 选金币件点主按钮 → toast“金币不足 · 整单还差 200”；无数量步进（偏差项） | `r1a-*-wardrobe-tryon.png`、`round2d-*` |
| **S01** | 已落地 | 80 金币按钮金色底 `rgb(255,246,228)`/字 `rgb(180,83,9)` 高 44、行高 64、无赚币入口；120/180 不足“金币不足·差20/差80”白底 `rgb(255,255,255)`+边框 `rgb(216,220,229)`+字 `rgb(89,97,115)`（对比 **6.21:1**，与报告一致），含 12px“去赚金币 ›”；点击回首页 `#/` 且商店关闭；已拥有+当前“使用中”浅绿 `rgb(236,253,245)`/`rgb(4,120,87)` 无赚币；未佩戴“佩戴”；旧 `.shop-row-price/.shop-row-owned` 为 0 | `r1a-*-shop-poor.png` |
| **Q01** | 已落地 | 无固定伴学条；星芽挂件 **40×40** 嵌入进度行（430 x382–422 / 375 x327–367）；与导航标题 rect **不重叠**；独立台词行高 **34px**；进度行位于导航下 | `r1b-*-game-question.png` |
| **Q02** | 已落地 | 作答前后选项高度均 **60px**、间距均 **12px**；文字 15px、字母圆 32px；未选项 opacity **1**、底色 `rgb(249,250,251)`、字 `rgb(89,97,115)`；`.has-result` 不再压缩 | `r1b-*-game-feedback.png` |
| **K01** | 已落地 | 收藏页头（非全收集）高 **121px**（430/375），首卡文档 y **263.0 / 260.1**（5 列网格，9 格首屏）；旧 `.collection-hint/.collection-foot` 为 0；“玩法说明 ?”弹层可开/关（概率/残片/兑换；无“保底”字样，见 §5）；100/100 时页头含“已集齐全部收藏”横幅高 193.5（正常动态内容） | `r1b-*-collection-grid.png`、`round2/vp/*-07-collection-grid.jpg` |
| **K02** | 已落地（保留通用星印占位） | 未获得网格 `is-locked`：名称“未发现”、第二行“专属残片 N”、`img/uni-image` 数 **0**、无稀有度、aria-label“未获得的藏品”；未获得详情无稀有度/编号/成本/大小数字、无 canvas/GLB 请求（glbRequests 0）；仅保留 `locked.webp` 通用占位资产（§7 偏差 4） | `r1b-*-collection-locked-detail.png` |
| **K04** | 已落地 | 大卡 430 **261.4×383**、375 **228×334**；`.cd-rotor` transform=`matrix(1,0,0,1,0,0)`（0° 无倾斜）；名称 **20px**、编号 11px、简介 15px；卡底到简介 **20px**；关闭按钮 **44×44** 固定右上（430 x374 y12 / 375 x319 y12，位于大卡外）；遮罩 padding-top 72px | `r1b-*-collection-owned-detail.png` |
| **P01** | 已落地 | `.user-card` 高 **138**、头像 **68×68**（x20 y20 左对齐）、称号卡 y122 与头部重叠 **16px**、头部到资源卡底总高 **277**、首菜单 y **289**（430/375 一致）；100/100 收藏称号徽章会使 user-card 动态增高（196/222，正常） | `r1a-*-profile.png` |
| **P02** | 已落地（抽检） | 0 摘录：`.menu-badge` 仅“本周 0/8”“已收录 0/299”（琥珀/紫色语义），无红底 0 徽章；进度胶囊底色 `rgb(240,243,255)`、字 `rgb(30,58,138)`（与报告一致） | `data/round1a.json` |
| **X01** | 430 达标；**375 未完全落地（QA-B14-02 P2）** | 430/375 扫描 7 页（首页、答题、收藏、收藏详情、个人、成就、伙伴/衣橱）：430 DPR2/DPR3 全页 <11px = 0（仅配额内 `.story-figure-credit` 10px 不在采样题中）；**375：伙伴页 `.ssp-piece-state` 34 + `.ssp-reward` 6（独立探针可见 35+5）共 40 个 10/10.5px 节点**，其余页面 0 | `findings-375x812-ssp.png`、`data/findings-probe.json` |
| **X04** | 已落地（真机 safe-area 待复核） | `.answer-footer` padding `10px 20px calc(10px + env(safe-area-inset-bottom))`、高 125px；`.game.has-result` padding-bottom `calc(140px + env(...))`（偏差项 2）；滚到底后 `result-section` 底 ≤ 页脚顶（不再遮挡；未滚动时个别长解析会暂压 15.6px，滚动即完整可见）；收藏遮罩 padding-top 72px；衣橱 dock 底部安全区 | `round1b.log` Q 组 |
| **X02** | 已落地 | `tokens.scss` 定义 `$r-sm:10px/$r-card:12px/$r-lg:18px/$r-sheet:24px/$border-token/$shadow-token`；目标组件引用（PartnerWardrobe/collection/achievements/game/CollectibleSmallCard）；成就面板阴影实测 `rgba(31, 41, 55, 0.05) 0px 2px 8px 0px` | `data/round1a.json` X02 |
| **X03** | 已落地（范围内） | 个人页 `.menu-icon-text` 槽 **24×24**（line-height 24、字号 18px）、`.menu-text` 16px；星芽三入口 3 项存在（未逐一量图标 24px）；其他页 out-of-scope emoji 未改 | `data/round1a.json` |
| **A02** | 已落地 | `.weekly-entry` 圆角 **12px**、`.panel` **18px** + 统一阴影、`.series-card` **12px**；进度条 ≥80% 为 `fill is-near` 金色 `rgb(242,169,59)`（86/85/82/80%），64% 及以下品牌紫 `rgb(90,103,216)`，0% 轨道；无横向溢出 | `r1a-*-achievements.png` |
| **K05** | 已落地 | canvas 缓冲=舞台 CSS×clamp(dpr,1,3)：430 DPR2 **284×284** / DPR3 **426×426**，375 DPR2 **248×248** / DPR3 **372×372**（CSS 槽位 142.3 / 124.1，canvas 显示尺寸=槽位）；芯片“3D · 可旋转”+“单指旋转 · 双指缩放”；失败“静态图 · 重试 3D”（高 28）静态图 768 可见可重试；touch-action none / cursor grab，单指旋转/双指缩放派发后仍 ready；阴影 enabled、type 1、groundVisible、casters 7、opacity 0.16；关闭后 canvas/slot 0、ctx created==lost | `r1b-*-collection-owned-detail.png`、`round2/vp/*-08-collection-detail.jpg` |
| **K06** | 已落地 | 未获得详情底部 1 主按钮“兑换藏品”（48px/圆角 14/品牌紫）+ 2 文字次操作“通用换专属 3:1”“通用残片兑换”；确认层 z=1400：“需要专属残片 24 片（现有 0 片，还差 24 片）。”，0 残片按钮“还差 24 片”灰底 `rgb(242,244,248)` 字 `rgb(89,97,115)` opacity 1 高 48 圆角 14；足够时“确认兑换”品牌紫，点击成功 toast“已兑换「彩陶罐」”，owned 写入、exclusive 清零、详情关闭 | `r1b-*-k06-exchange-short.png`、`r1b-*-k06-exchange-enough.png`、`r1b-*-toast-collection-success.png` |

---

## 3. 上轮缺陷 QA-B13-01 复验（详情 toast 四层可见性）

- 修复方式确认：`src/App.vue` 全局 `.uni-toast, .uni-sample-toast, .uni-simple-toast__text, uni-toast { z-index: 3000 !important; }`。
- 独立探针方式：读取 `.uni-sample-toast` computed z-index/opacity/display 与 rect；临时将 `pointer-events:none` 祖先改为 `auto` 后调用 `document.elementFromPoint(中心)` 判定 topmost，随后还原；同时保存截图。
- 实测结果（4 档视口）：

| 场景（toast 文案） | 所在层级（实测遮罩 z） | 430 DPR2 | 375 DPR2 | 430 DPR3 | 375 DPR3 |
|---|---|---|---|---|---|
| 审核中：“内容审核中，暂不可购买” | `.pw-modal-mask` **1200** | z=3000 / visible / topmost | ✓ | ✓ | ✓ |
| 成就待定：“成就待定，暂不可获得” | `.pw-modal-mask` **1200** | ✓ | ✓ | ✓ | ✓ |
| 金币不足：“金币不足 · 还差 200” | `.pw-modal-mask` **1200** | ✓ | ✓ | ✓ | ✓ |
| 专属残片不足：“专属残片不足 · 还差 24” | `.collection-mask` **1000** + `.exchange-mask` **1400** | ✓ | ✓ | ✓ | ✓ |
| 兑换成功：“已兑换「彩陶罐」” | 收藏详情层（无确认遮罩） | ✓（DPR2） | ✓（DPR2） | ✓（补测） | — |

- 所有实测 `zIndex=3000`、`opacity=1`、`topmost=true`、`visible=true`（toast rect：430 居中 y446.5 / 375 y386.5，高 39px）。
- 证据：`data/round1b.json`（B14-R1-QAB13-01-* ×3、K-* 内 toastShort/toastSuccess）、`data/round2c.json`（B14-R2-10-375x812-dpr3）、`screenshots/r1b-*-toast-*.png`、`screenshots/round2/vp/375x812-dpr3-12/13-*.jpg`。

**结论：QA-B13-01 已修复（4 档 5 类 toast 全部可见且置顶）。**

---

## 4. 新问题清单（P0–P3）

明细与机器可读清单：`defects.json` / `defects.csv`。**无 P0、无 P1；3 个新问题均不阻断装机。**

### QA-B14-01（P2，不阻断装机）衣橱/商店商品卡操作按钮触控热区 44px → 38px，无扩展热区

- **关联**：W02（报告 §2 写明“操作位 38px/12px”；用户专项复核“44px 热区是否仍够”）。
- **组件**：`src/components/PartnerWardrobe.vue` → `.pw-action`（`min-height: 38px`，无伪元素/外层扩展命中区）。
- **复现**：430×932 或 375×812 DPR2 进入伙伴页 → 衣橱展开任意分类 → 量 `.pw-card .pw-action`：430 为 103.1×38、375 为 86.3×38，padding `0px 4px`，`::before/::after content=none`；在按钮中线上下 3px / 6px 调 `elementFromPoint` 命中 `.pw-card-bottom`（非按钮），无透明热区。
- **期望**：触控目标高度 ≥44px（beta.13 操作按钮为 44px，iOS HIG 44pt）。
- **实际**：38px；上下 3px 即脱离命中区。
- **影响范围**：衣橱试穿与商店单品所有卡片的动作按钮（试穿/取消试穿/购买/佩戴/成就预览/审核预览/待定预览/套装预览/仅预览/去获得等）。卡片主体 `.pw-card-main` 仍可点开详情、底部 dock 仍可完成主流程，功能/数据不受影响 → 不阻断装机。
- **建议**：为 `.pw-action` 增加 ≥44px 命中区（如透明 `::after` 上下各外扩 3px，或外层容器 `min-height:44px` 而视觉胶囊保持 38px 居中），并复测按钮上下 3px 命中按钮。
- **证据**：`data/findings-probe.json`、`data/round1a.json`（hitAtMinus6/Plus6=false）、`screenshots/findings-375x812-wardrobe-card.png`、`screenshots/findings-430x932-wardrobe-card.png`。

### QA-B14-02（P2，不阻断装机）X01 字号底线在 375 宽未完全落地：伙伴页“五学科外观套装”面板 40 个可见文本 10/10.5px

- **关联**：X01（报告 §2 称 7 个目标页最低 11px，“仅剩引子配图版权 10px 属 Q04”）。
- **组件**：`src/components/SubjectSuitPanel.vue` → `.ssp-piece-state`（20rpx）/`.ssp-reward`（21rpx），rpx 在 375 宽折算为 10px/10.5px，430 宽折算为 11.47px/12.04px。
- **复现**：375×812 DPR2 进入伙伴页 → 滚到“五学科外观套装”面板 → 读 computed fontSize：`.ssp-piece-state` 35 个可见节点 **10px**（“200 金币 · 点击试穿”“使用中”“集满本科 6 件解锁”等），`.ssp-reward` 5 个可见节点 **10.5px**；整页文本扫描 <11px 共 40 个节点。切 430×932 同步骤为 11.47px / 12.04px（无 <11px）。
- **期望**：目标页可见文字 ≥11px（除已知 `game .story-figure-credit` 10px）。
- **实际**：375 宽伙伴页仍有 40 个可见文本低于 11px（该面板非本轮改动区域）。
- **影响范围**：仅 375 及以下窄屏的伙伴页学科套装面板；可读性下降，无功能影响 → 不阻断装机。
- **建议**：将该面板 20rpx/21rpx 字号改为 px 固定值（≥11px）或下限 clamp；或明确 X01 范围并纳入 375 扫描。
- **证据**：`data/round1b.json`（B14-R1-X01-375x812-dpr2）、`data/findings-probe.json`、`screenshots/findings-375x812-ssp.png`、`screenshots/findings-430x932-ssp.png`。

### QA-B14-03（P3，不阻断装机）375 宽首页每日任务“闯关”状态仍换行并出现“关”单字孤行

- **关联**：H02（报告称 375 不再单字换行、高度 15px）。
- **组件**：`src/pages/index/index.vue` → `.four-status`（white-space: normal）。
- **复现**：375×812 DPR2 新档（闯关 0/60）进入首页；四格 `.four-status` 高度实测 `[15, 30, 15, 15]px`，闯关格断为“0/60 · 还差60”+“关”；430×932 四格均 15px。
- **期望/实际**：期望单行 15px；实际 375 两行、末字“关”孤行、该格高于其余三格。
- **影响范围**：375 宽首页首屏任务卡（闯关进度非满值），轻微视觉瑕疵，不影响功能 → 不阻断装机。
- **建议**：缩短闯关未完成短句（如“0/60 · 差60关”）或 ≤375 宽 nowrap + 省略。
- **证据**：`screenshots/r1a-375x812-dpr2-home.png`、`data/round1a.json`。

---

## 5. 报告 §7 偏差与口径核对

| 报告 §7 项 | 独立实测/核对结果 |
|---|---|
| 1. C02 原因色由建议 #6B7280 改 #686F7C | 实测禁用态原因 `rgb(104,111,124)` 对底色 `rgb(242,244,248)` 对比 **4.59:1**（原 #6B7280 在同底色仅 4.39:1），合理且达标 |
| 2. X04 `.game.has-result` 预留 140px（建议 84px） | 实测 `padding-bottom: calc(140px + env(safe-area-inset-bottom))`，页脚高 125px；滚到底后结果/解析区底 ≤ 页脚顶（未滚动时个别长解析暂与页脚重叠 15.6–16px，可滚动完整查看） |
| 3. `packages.apk` 仍指 2.1.4/2014 | 已确认（`updates/version.json`），**已知发布前待办，不计新缺陷** |
| 4. 未获得详情保留“通用星印”占位资产 | 已确认：仅 `static/collection-3d/v1.1/assets/rendered/locked.webp`（通用占位），无真实图/名称/稀有度/编号/成本/3D/GLB |
| 5. 兑换成本只在确认层显示 | 已确认：未获得网格/详情文本无 24/42/72/135/270 数字；确认层显示“需要专属残片 24 片…” |
| 6. W03 无数量步进/多件数量弹层 | 已确认：dock 为“已选 N 件 / 合计 X”，无步进控件；多件沿用整单结算（含潜水盔走确认层） |
| 7. X01 引子版权 10px 属 Q04 | 除已知范围外，另发现 375 伙伴页学科套装面板 10/10.5px（QA-B14-02） |
| 8. K05 失败用截获 GLB 模拟 | 已按 6 种故障独立注入复验（500/超时/畸形/中断/空 200/204），均回退静态 768 图并支持重试恢复 |
| 9. 真机 safe-area 需复核 | 环境无真机/adb，未验证；已核对 CSS `env(safe-area-inset-bottom/top)` 与浏览器模拟 |
| 10. contentVersion 未动 | `check-version` 实测 `contentVersion 2026121503`，与报告一致 |

其他口径差异（非缺陷，详见 `defects.json → reportDiscrepancies`）：
- K01 报告写收藏玩法说明含“保底”，实测弹层含概率（8%/4.5%/2%/0.4%/0.1%）、空手带回残片与兑换/通用换专属 3:1，但无“保底”字样（“保底”出现在伙伴规则弹层）。
- H02 卡底实测 `rgb(249,250,251)=#F9FAFB`（报告写 #F7F8FC）；对比度仍 5.79:1 / 4.63:1 达标。
- 100/100 全收集时收藏页头含“已集齐全部收藏”横幅高 193.5px；个人页 `.user-card` 因 6 个称号徽章增高至 196px(430)/222px(375)——均属动态正常内容，非回归。
- 伙伴页禁用态“去答题 ›”`goStudy = uni.switchTab('/pages/index/index')` 回首页，由首页主按钮进入每日答题，非直接进答题页（与源码一致）。

---

## 6. 第二轮全量回归明细

数据：`data/round2a.json`、`round2a2.json`、`round2b.json`、`round2c.json`、`round2d.json`；截图：`screenshots/round2/`。

| 检查 ID | 内容 | 断言 | 结果与关键数据 |
|---|---|---|---|
| B14-R2-1 | 版本 2.1.5-beta.14/2027、归档 sha256/大小/文件数、check-version、单测 176、APK 指针 | 12 | PASS：sha256 `f319…2771`、44,801,092 B、2206 文件；SW `2.1.5-beta.14-857e8e96`；关于页 v2.1.5-beta.14；`packages.apk` 仍 2.1.4/2014（已知待办） |
| B14-R2-2 | 205 件逐分类全量渲染 + 118 新服饰覆盖 + 14 槽位抽样试穿 + dock | 61 | PASS：14 分类并集 205 不重不漏；状态分布与契约一致；117/118 在架（`mor-007` 隐藏）；14 槽位 14 个不同单品试穿，mask↔glasses 自动替换后 dock=“已选 13 件 / 合计 1410 / 另有 5 件仅预览，不计入金额” |
| B14-R2-3 | 成就达成发放/审核件不发放/抽屉联动/二次进入幂等 | 12 | PASS |
| B14-R2-4 | beta.10 旧档升级（37 owned/19 层/6 收藏/23 残片/5 旧成就、不误发 88 件、旧款仅回显、3D） | 16 | PASS（修正断言以适配 W02 价格无“金币”文字：史官明镜价格 180 + 图标） |
| B14-R2-5 | 30 题老档补发 5 件音符发夹、保留旧账本/旧成就/金币、二次进入不重复 | 7 | PASS |
| B14-R2-6 | 100/100 收藏列表懒加载 + 逐件详情实时 3D/阴影/单 canvas/关闭释放 | 305 | PASS：100/100 就绪（avg 836ms / max 1561ms）；懒加载 9→50→70→90→100 无破图；10 件阴影采样 ratio 1.42%–3.69%；上下文平衡 |
| B14-R2-7 | GLB 6 种故障 → 静态 768 图 + “静态图 · 重试 3D” + 重试恢复 | 43 | PASS：500 1034ms / 超时 18555ms / 畸形 689ms / 中断 657ms / 空 200 662ms / 204 731ms；均 nw=768、芯片高 28、ctx created==lost；解除后点重试均恢复 ready 且静态层隐藏；预期注入错误已单独归桶（500：1 console+1 响应；abort：1 console+1 failedRequest） |
| B14-R2-8 | 断网未缓存详情占位/离线重试/联网重试 3D；弱网 480kbps | 7 | PASS：离线显示本地 192 占位 + “图片加载失败\|重试”，ctx 平衡；联网点重试恢复实时 3D；弱网 14,388ms（≤18s）；预期 504 注入 20 console/20 响应已单独归桶 |
| B14-R2-9 ×4 | 四档 430/375 × DPR2/DPR3 全页面（首页/伙伴 3D/衣橱整页滚动+末排/试穿 dock 命中/商店抽屉/收藏+详情 3D/答题/个人/成就） | 37×3 + 39 | PASS：无横向溢出；舞台/衣橱 3 列/46 件末排（gap 24.5@430、23.8@375，dock 吸底）；dock 按钮命中自身；商店 14 分类、余额 5000 可命中；收藏详情 canvas 缓冲 284/426/248/372 精确命中；答题选项 60px、挂件不遮导航；个人页 138/16/277/289；成就圆角 12/18 & 阴影；console/failedResponses/pageErrors 全 0 |
| B14-R2-10 | 375 DPR3 QA-B13-01 toast 四层（审核/待定/金币不足/残片不足） | 11 | PASS：全部 z=3000、visible/topmost |
| B14-R2-11 | 整单结算：2 件金币件直接购买穿戴（扣款=合计、owned/layers 写回） | 5 | PASS |
| B14-R2-12 | 含潜水盔整单：确认层文案/取消不变/确认扣款穿戴并摘镜/保留原眼镜拥有权；100 金币不足整单 toast 且不扣款不入库 | 11 | PASS |
| B14-R2-13 | 商店徽章 80 金币购买：金币 -80、徽章入库并自动佩戴、行按钮变“使用中”浅绿 | 3 | PASS |
| B14-R2-14 | 伙伴页禁用态“去答题 ›”点击 switchTab 回首页 | 2 | PASS |

---

## 7. 测试统计与原始输出摘要

| 脚本 | 测试 | 断言 | 失败测试/断言 | consoleErrors | failedResponses | pageErrors | failedRequests | 日志 |
|---|---|---|---|---|---|---|---|---|
| `round1a.mjs` | 13 | 183 | 1 / 1（QA-B14-03） | 0 | 0 | 0 | 0 | `logs/round1a.log` |
| `round1b.mjs` | 12 | 277 | 2 / 4（QA-B14-02×1；K-dpr3 种子竞态×3） | 0 | 0 | 0 | 4（ERR_ABORTED version.json 预取，预期） | `logs/round1b.log` |
| `round1b-k-dpr3-fix.mjs` | 1 | 5 | 0 / 0（K-dpr3 残片足够兑换复验） | 0 | 0 | 0 | 0 | `logs/round1b-k-dpr3.log` |
| `round2a.mjs` | 2 | 73 | 0 / 0 | 0 | 0 | 0 | 0 | `logs/round2a.log` |
| `round2a2.mjs` | 3 | 35 | 0 / 0 | 0 | 0 | 0 | 0 | `logs/round2a2.log` |
| `round2b.mjs` | 3 | 355 | 0 / 0 | 0（预期注入单独归桶：离线 20、500/abort 共 2） | 0（同左 20+1） | 0 | 0（同左 abort 1） | `logs/round2b.log` |
| `round2c.mjs` | 5 | 161 | 0 / 0 | 0 | 0 | 0 | 0 | `logs/round2c.log` |
| `round2d.mjs` | 4 | 21 | 0 / 0 | 0 | 0 | 0 | 0 | `logs/round2d.log` |
| `probe-findings.mjs` / `probe-w02.mjs` | 取证探针 | — | — | — | — | — | — | `logs/probe-findings.log`、`logs/probe-w02.log` |
| `npm run check-version` | — | — | EXIT=0 | — | — | — | — | `logs/check-version.log` |
| `npm run test:xingya` | 176 | — | 176 pass / 0 fail | — | — | — | — | `logs/unit-test.log` |

原始输出摘要：
- `logs/check-version.log`：`[check-version] OK` / `versionName 2.1.5-beta.14` / `versionCode 2027（单调发布序号）` / `contentVersion 2026121503` / `下一版 versionCode 至少 2028` / `EXIT=0`。
- `logs/unit-test.log`：`# tests 176 / # pass 176 / # fail 0 / # duration_ms 4665.05`。
- `logs/round2b.log`：`counts={"tests":3,"assertions":355,"failedTests":0,"failedAssertions":0,"consoleErrors":0,"failedResponses":0,"pageErrors":0,"failedRequests":0}`；弱网 `{"ready":true,"elapsedMs":14388}`。
- `logs/round2c.log`：`ROUND2C summary: tests=5 assertions=161 failedTests=0 failedAssertions=0 consoleErrors=0 failedResponses=0 pageErrors=0 failedRequests=0`。
- `logs/round1a.log`：`counts={"tests":13,"assertions":183,"failedTests":1,"failedAssertions":1,...}`，唯一失败为 375 H02 状态两行。
- `logs/round1b.log`：`counts={"tests":12,"assertions":277,"failedTests":2,"failedAssertions":4,...}`，失败为 X01-375（40 节点 10/10.5px）与 K-dpr3 种子竞态（已补测通过）。

---

## 8. 交付物与复现

```
reports/qa/beta14/
├── REPORT.md              本报告
├── defects.json           缺陷与报告口径差异（机器可读）
├── defects.csv            P0–P3 缺陷表
├── data/                  round1a/1b/1b-k-dpr3/round2a/2a2/2b/2c/2d.json、findings-probe.json、probe-w02.json、契约与夹具
├── logs/                  check-version、unit-test、各脚本 stdout/摘要日志
├── scripts/               lib.mjs + round1a/1b/1b-k-dpr3-fix/2a/2a2/2b/2c/2d、probe-findings、probe-w02（全部独立编写/改造）
└── screenshots/           127 张（第一轮 r1a-*/r1b-*/findings-*；第二轮 round2/vp/*、round2/collection/*、fault-*）
```

复现步骤：
1. `cd /workspace/space-time-explorer-k8a93d0b && git checkout qa/beta14-6ef5627`（或 `git checkout 6ef562770241971aab33f320d5f41c2f49c07c1f`）；`npm ci`。
2. `npm run check-version && npm run test:xingya`。
3. 解压归档到 `/tmp/beta14-h5/h5` 并 `PORT=8974 SITE_ROOT=/tmp/beta14-h5/h5 node scripts/serve-site.cjs`。
4. 依次执行 `node reports/qa/beta14/scripts/{round1a,round1b,round1b-k-dpr3-fix,round2a,round2a2,round2b,round2c,round2d,probe-findings,probe-w02}.mjs`。
5. 说明：`round1b` 首次跑出的 K-dpr3 3 条失败为种子被页面 unload 覆盖，脚本已改为直接写 Pinia 响应式状态并持久化；本轮最终采用 `round1b-k-dpr3-fix.mjs` 的独立复验结果；`round1a/round1b` 保留原始运行记录（含失败断言）以体现真实复验过程。

---

## 9. 限制与未验证项

1. **APK**：未打包、无 adb → 安装、冷启动、覆盖升级、WebView 真机渲染未验证。
2. **真机安全区/刘海与真实 GPU**：X04 safe-area 仅验证 CSS 与浏览器模拟；DPR3 实时 3D 仅在 SwiftShader 软件 GL 下验证（缓冲 426×426/372×372、阴影开启、上下文释放已测），真机 GPU 性能/发热需复核。
3. **状态短句全枚举**：已核对 99 成就件/13 审核/2 待定/5 套装/86 金币件的商店展示与试穿态抽样（成就奖励·不可购买/审核中·暂不可获得/成就待定·暂不可获得/集齐本科 6 件解锁/可金币购买/试穿中/已拥有/使用中），未对“仅已拥有 · 不再出售”“还差 X 金币”等每种状态逐一构造数据枚举（旧款抽屉行为与汇总文案已在旧档用例验证）。
4. **滚动到底部定义**：W01 的“末排距 dock≈24px”以衣橱 `.pw` 末项滚动到视口底部（dock 吸底）为准；页面在衣橱之后仍有“旅途收藏/知识卡片/被动技能”等其他区块，继续滚过 `.pw` 末尾时 dock 会随容器滚出，属 sticky 正常行为。
5. 第一轮 `round1b` failedRequests=4 均为页面跳转/刷新时在途 `version.json` 预取被取消（`net::ERR_ABORTED`），非资源 404/5xx；`round1b` 的 `page.reload`/goto 为测试动作，第二轮四档回归 failedRequests=0。

---

## 10. Git 状态声明

- 分支：`qa/beta14-6ef5627`，HEAD：`6ef562770241971aab33f320d5f41c2f49c07c1f`（目标 commit，非 tip）。
- `git status --short`：仅 `?? reports/qa/`（含历史 beta12/beta13 与本次 beta14）；无业务代码改动、无 commit、未 push、未打包。
- 本地服务：`http://127.0.0.1:8974/`（生产 H5 归档 `/tmp/beta14-h5/h5`）。
