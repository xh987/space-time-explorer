# 星芽 beta.14 发布与验收报告

- 版本：`2.1.5-beta.14` / versionCode `2027`（四文件统一：`package.json`、`src/manifest.json`、`android/app/build.gradle`、`updates/version.json`）
- `contentVersion`：保持 `2026121503` 未动；`updates/version.json` 的 `packages.apk` 指针保持 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B / sha256 `2b9381…789f`）未动
- 审查包：`ui-review-beta13.zip`（16,265,671 B，76 文件，sha256 `513e29b0a261aa90102462944740aa6f0afbd9bcb180bf4c250979a063352860`，已核对）
- 本地提交（分支 `feat/xingya-beta9`，未 push、未打包 APK）：
  - `ac7efa4` feat(xingya): beta.14 UI 审查修复（14 P1 + Top10 8 条 + QA-B13-01）
  - `6ef5627` chore(xingya): 版本 2.1.5-beta.14 / 2027
  - 本报告随后单独提交（`docs(xingya): beta.14 发布与归档报告`）
- H5 归档（由干净 HEAD `6ef5627` 构建）：
  - 路径：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-beta14/xingya-h5-beta14-6ef5627.tar.gz`
  - 大小：**44,801,092 B**（42.7 MiB）
  - sha256：**`f319189c36f23805a3f26c99d1007721ed6cbcfe82821fb061e1d9dc1d662771`**
  - 条目数：**2280**（普通文件 **2206** + 目录 **74**，含 `h5/` 根）
- 验收环境：Playwright + 本机 Chrome（headless，`serviceWorkers: block`，`reducedMotion: reduce`），430×932 / 375×812 × DPR2 / DPR3；Asia/Shanghai 2026-12-20。

## 1. 范围与原则

只处理两组 + QA 项，共 22 条：

- **14 条 P1**：H01、H02、C01、C02、W01、W02、W03、S01、Q01、K01、K02、K04、P01、X01
- **Top 10 去重后并入的 8 条**：X04、Q02、P02、K06、K05、X02、X03、A02
- **QA-B13-01**：详情/弹层内 toast 被遮罩盖住（测试工程师提出）

未做其它 P2/P3（H03、H04、C03、W04、W05、W06、S02、S03、S04、Q03、Q04、A01、A03、P03、P04、U01、K03）。未改业务逻辑与存档结构；仅调整样式、布局、文案层级、状态展示与必要交互细节。

## 2. 逐条结论（fixed / partial / blocked）

| 编号 | 级别 | 结论 | 一句话结果 |
| --- | --- | --- | --- |
| H01 | P1 | **fixed** | 两张纵向大卡改「我的收藏」双入口横排；每日任务区 430 上移 121.3px、375 上移 73.8px（≥72） |
| H02 | P1 | **fixed** | 任务名称 12/17px、状态 11/15px；默认 #5F6368（5.70:1）、完成 #6B7280（4.56:1）；全完成卡不再整卡降透明 |
| C01 | P1 | **fixed** | 舞台 360×393→300×300；舞台下三入口；心情/升级合并双行卡；喂食/出游 87px；规则收进 ? 弹层；衣橱 430 首屏可达、375 第二屏 |
| C02 | P1 | **fixed** | 禁用态 opacity 1，背景 #F2F4F8 / 边框 #E2E6EF；标题 #596173（5.64:1）、原因 #686F7C（4.59:1）；保留“去答题 ›” |
| W01 | P1 | **fixed** | 试穿详情改整页滚动 + 顶栏吸顶 + dock sticky；末排操作按钮完整露出，距 dock 24px；无内外双滚 |
| W02 | P1 | **fixed** | 卡片固定图区 1:0.82、名称 14/20 两行 40px、状态 11/16 单行省略 + title、价格 13px 独立行、操作位 38px/12px；同排底边对齐 |
| W03 | P1 | **fixed** | 顶栏只留“试穿中 1 件”；dock 主行“已选1件 / 合计200”，副行 375 160=160、430 210=210 不换行；主按钮品牌紫实心“购买并穿戴·200” |
| S01 | P1 | **fixed** | 价格与动作合并为单按钮；“金币不足·差X”白底灰字可读 + “去赚金币 ›”直达首页；已拥有/使用中/佩戴单动作 |
| Q01 | P1 | **fixed** | 删除顶部 88px 固定条；40×40 星芽挂件嵌入进度行右侧（x382–422 / 375: x327–367），导航标题 x64–366 不重叠；台词独立 34px 行 |
| K01 | P1 | **fixed** | 收藏页头 222.2→121px（375：193.8→121）；首排藏品 y 370.3→263（430）、327.8→260.1（375）；规则收进“玩法说明 ?”弹层 |
| K02 | P1 | **fixed** | 未获得网格：不渲染真实图、不露稀有度，第二行只显示“专属残片 N”；未获得详情无 rarity/编号/成本/3D；读屏统一“未获得的藏品” |
| K04 | P1 | **fixed** | 大卡 327.9×474.1→261.4×383（430）；正面 0° 无倾斜；名称 20px；卡底到简介 8→20px；右上 44×44 关闭热区 |
| P01 | P1 | **fixed** | 头部 377.2→138px，头像 91.7→68px 左对齐，称号卡上叠 16px；头部总高 277px（250–280）；430 首屏首个菜单 627.3→289 |
| X01 | P1 | **fixed**（范围内） | 7 个目标页关键文字收敛到 11/12/13/14/15/16/17/20px，最低 11px、儿童正文 15px；仅剩引子配图版权 10px 属 Q04(P2) 未动 |
| X04 | P2(Top10) | **fixed**（真机 SafeArea 待复核） | 答题页脚 padding 统一 10px 20px calc(10px + env(safe-area-inset-bottom))；内容区预留 140px + env（实测页脚高 125px）；衣橱/收藏同步处理安全区 |
| Q02 | P2(Top10) | **fixed** | 选项固定 60px 高、间距 12px，作答前后高度/间距/字母圆 32px 不变；未选项 opacity 1 改浅灰底；题干解析不再压缩选项 |
| P02 | P2(Top10) | **fixed** | 0 摘录不显示红 0；进度胶囊浅紫底深紫字 rgb(240,243,255)/rgb(30,58,138)；待复习/错题保留红色语义 |
| K06 | P2(Top10) | **fixed** | 1 主按钮(48px/14px) + 2 文字次操作；确认层显示所需/现有/差额，0 残片“还差 24 片”灰字可读（5.64:1）；残片足够可成功兑换 |
| K05 | P2(Top10) | **fixed** | 缓冲按舞台 CSS×DPR：DPR2 284×284 / DPR3 426×426（430），248/372（375）；三态芯片 + 手势提示；失败回退静态图可重试；支持单指旋转/双指缩放 |
| X02 | P2(Top10) | **fixed** | 新增 `$r-sm/$r-card/$r-lg/$r-sheet/$border-token/$shadow-token`；圆角收敛 10/12/18/24/999；阴影统一 `0 2px 8px rgba(31,41,55,.05)` |
| X03 | P2(Top10) | **fixed**（范围内） | 个人页菜单图标槽 24×24 居中、星芽三入口图标 24px、图鉴 app-icon 24px；未替换其它页面 out-of-scope emoji |
| A02 | P2(Top10) | **fixed** | 周常 12px、面板 18px + 统一阴影、系列卡/tile/filter 12px；86/85/82/80% 进度改金色 #F2A93B，<80% 品牌紫 #5A67D8，完成态绿色 |

**无 blocked 项。**

### 逐条实测与证据

改前截图取自 beta.13 最终 HEAD `b1924e4` 的干净构建（基线存档 `/tmp/baseline-h5`）；改后截图取自本次最终构建。所有截图为同视口同状态：`shots/before/<profile>-<state>.png` 与 `shots/after/<profile>-<state>.png`（profile ∈ `430x932-dpr2`、`375x812-dpr2`）。原始指标：`metrics-before.json` / `metrics-after.json`；四档回归：`verify-results.json` 与 `verify-shots/`。

#### H01 首页首屏与收藏双入口（fixed）
- 删除 `.companion-entry` / `.atlas-entry` 两张纵向大卡，替换为“我的收藏”区块 + 双列 `.collect-entry`（学习伙伴“装扮 · 出游”、知识图鉴“已收录 N/299”）。
- 实测（430 / 375）：
  - 每日任务区 top：`573.8 → 452.5`（**-121.3px**）/ `500.8 → 427.0`（**-73.8px**，达成 ≥72px）。
  - 收藏入口横排高 64px，标题 16px/22px、说明 12px/17px；两枚入口均在首屏。
  - 文档无横向溢出（`scrollWidth == innerWidth`：430/430、375/375）。
- 证据：`shots/before/430x932-dpr2-home.png` ↔ `shots/after/430x932-dpr2-home.png`（375 同名对照）。

#### H02 任务字号与完成态（fixed）
- 实测：`.four-name` `10.32px → 12px/17px`；`.four-status` `9px → 11px/15px`，375 不再单字换行（高度 15px）；全完成任务卡 `.four-item` 计算透明度 `null → 1`（原 opacity 0.62 规则删除）。
- 对比度：默认 #5F6368 / 卡底 #F7F8FC = **5.70:1**；完成 #6B7280 / #F7F8FC = **4.56:1**（均 ≥4.5）。
- 证据：`shots/before/375x812-dpr2-home.png` ↔ `shots/after/375x812-dpr2-home.png`、`430x932-dpr2-home.png`。

#### C01 / C02 伙伴页舞台、入口与禁用态（fixed）
- 舞台 `.companion-hero-wrap`：430 `360×393.3 → 300×300`；375 `343×343 → 300×300`；底部“当前形象”标签与状态不再重叠（overlap=false）。
- 三入口：衣橱/收藏/商店 3 项，整行高 52px，图标 24px。
- 双行进度卡 `.companion-vital` 高 93px；喂食/出游按钮 `111.2px(430) / 97px(375) → 87px`（报告 80–88px），两卡 `minimum height 80px`。
- 衣橱（`.partner-wardrobe`）文档位置：430 `1368.1 → 920.8`（首屏 932 内可达）；375 `1220.5 → 915.5`（第二屏）；两条长 `.companion-tip` 删除，改为规则入口 + 弹层（含概率/保底/出游次数）。
- 禁用态实测（coins=0、今日未答题）：容器 opacity `1`、背景 `rgb(242,244,248)`、边框 `rgb(226,230,239)`；标题 `rgb(89,97,115)` = 5.64:1；原因 `rgb(104,111,124)` = 4.59:1；仅图标 opacity .5 + grayscale(.35)；“去答题 ›”可见，单行不溢出（headOverflow 0）。
  - 说明：报告建议原因色 `#6B7280`，在建议底色 `#F2F4F8` 上实测仅 **4.39:1**，为满足验收 ≥4.5 微调为 `#686F7C`（4.59:1），色相/层级基本不变。
- 证据：`shots/before/*-companion-top.png` ↔ `shots/after/*-companion-top.png`；`*-companion-disabled.png`（375/430）。

#### W01 试穿衣橱滚动模型与末项遮挡（fixed）
- 试穿态 `.pw` 改为 `height:auto; overflow:visible`；`.pw.is-tryon .pw-scroll` 取消内部滚动（`height 371.3 → 989.1px` @375，`371.8 → 1044.1px` @430）；头部 `.pw-head` 吸顶（`sticky; top: var(--window-top)`）；`dock` 改为 `sticky; bottom:0`，`padding-bottom:24px` 留给末项。
- 增加 window scroll 监听，接近底部 360px 自动 `loadMore()`，按需渲染保持 12/批。
- 四档实测（最后一排贴近底部）：dock 吸附视口底，高 65px（不含安全区）；末卡 `.pw-action` 底边 835.7 < dock top 867（430）/ 716.4 < 747（375）；末卡距 dock **24.3px / 23.6px**，末排价格与按钮完整可见；无横向溢出。
- 搜索态隐藏“全部分类”按钮（改为“收起搜索”）。
- 证据：`shots/before/375x812-dpr2-wardrobe-tryon.png` ↔ `shots/after/375x812-dpr2-wardrobe-tryon.png`；`verify-results.json` → `steps[companion+wardrobe].value.bottom`。

#### W02 商品卡固定结构与裁切（fixed）
- 实测 375 首卡：图区缩放比 `1.22 (1:0.82)`，86.3×70.8（430：103.1×84.5）；名称 `11px/14.52px h29 → 14px/20px h40`（两行 clamp）；状态 `9px/11.7px → 11px/16px` 单行 ellipsis + `title` 全文（375 可视 84px / 内容 104px 省略，无溢出卡外）；价格 `11px → 13px/700` + 12px 金币图标（不再出现“金币”文字）；操作按钮 `44px/10px → 38px/12px` 圆角 999；状态标签 11px pill。
- 状态短句：试穿中 / 使用中 / 已拥有 / 审核中 · 暂不可获得 / 成就待定 · 暂不可获得 / 成就奖励 · 不可购买 / 仅已拥有 · 不再出售 / 还差 X 金币；`.pw-grid align-items:stretch` + 卡内 `margin-top:auto` 保证同排按钮底边对齐。
- 证据：同上 375/430 wardrobe-tryon 与 `verify-shots/*`。

#### W03 底部汇总条（fixed）
- 顶部形象卡吸顶行只显示“试穿中 1 件 / 预览不保存，购买后自动穿上”；dock 主行“已选 1 件”+“合计 200”，副行一句“预览不保存，购买后自动穿上”。
- 实测副行宽度：375 `160/160`、430 `210/210`（`scrollWidth == clientWidth`，不换行）；按钮高 44px，主按钮 `rgb(90,103,216)` 白字“购买并穿戴·200”；“清空”文字按钮透明底；`buyable=0` 时主按钮“仅预览”+`data-disabled="true"`。多件沿用现有整单结算逻辑，未新增数量步进弹层（报告“若多件”为新增能力建议，按“不改业务逻辑”约束未做）。
- 证据：`shots/after/430x932-dpr2-wardrobe-tryon.png`、`375x812-dpr2-wardrobe-detail.png`；`verify-results.json` `dock`。

#### S01 金币商店单一动作与不足路径（fixed）
- 三处商店行（徽章/头像/伙伴单品）统一为“信息 + 可选去赚金币 + 单按钮”。模板中旧 `.shop-row-price` / `.shop-row-owned` 已移除。
- 实测（coins=100，430/375 一致）：
  - 80 金币：按钮 `80 金币`，金底 `rgb(255,246,228)` / 字 `rgb(180,83,9)`，高 44px，行高 64px；
  - 120 / 180：`金币不足·差20` / `差80`，`shop-btn is-poor`，白底 `rgb(255,255,255)` + 边框 `rgb(216,220,229)` + 字 `rgb(89,97,115)`（6.21:1），行高 74px，带“去赚金币 ›”（12px `rgb(30,58,138)`）；
  - 点击“去赚金币”后回到首页：`hash=#/`、`shopOpen=false`、`homeVisible=true`；
  - 已拥有+当前：`使用中`，`is-owned is-active`，浅绿底 `rgb(236,253,245)` / 字 `rgb(4,120,87)`（约 4.8:1），无赚币入口；已拥有未佩戴：`佩戴`。
- 证据：`shots/before/430x932-dpr2-shop.png` ↔ `shots/after/430x932-dpr2-shop.png`；`verify-results.json` `profile+shop`。

#### Q01 / Q02 答题顶部与反馈跳变（fixed）
- Q01：删除顶部 88px 固定伴学条（改前 dock `x0 y4 w430 h88` 压住导航/进度）；改后头像挂件 40×40 位于进度行右侧（430 `x382–422 y46.5–86.5`，375 `x327–367`），导航标题 `x64–366` / `x64–311` 与挂件不重叠；进度行高 53→45px；新增独立台词行 34px（y89–123）；`useNavBar` 占位不再额外 +24。
- Q02：选项固定 `min-height:60px`、padding 12px 16px、字号 15px、圆角 `$r-card`、字母圆 32px；作答前后四卡高度均 60px、间距均 12px（375：`[60,60,60,60]`，gap `[12,12,12]`）；未选项 opacity 1、底色 `rgb(249,250,251)`、字 `#596173`；删除 `.has-result` 下对选项/字母圆/间距/省略的压缩规则；判断题最小高 96px、字号 17px。
- 改前基线（375）：未答高 66/gap 12，反馈变 44/gap 8；改后保持 60/12。
- 证据：`shots/before/*-game-question.png` / `*-game-feedback.png` ↔ `shots/after/*`（375 基线本次已补齐）；`verify-results.json` `game+achievements`。

#### K01 收藏页头压缩（fixed）
- 页头 `222.2 → 121px`（430）/ `193.8 → 121px`（375），标题 17px，玩法说明收进 `?` 弹层（含概率、保底、兑换说明）；删除底部 `.collection-hint` / `.collection-foot`。
- 首分区 y：`293.7 → 190.8`（430）/ `261.8 → 189.0`（375）；首卡 y：`370.3 → 263.0`（-107.3）/ `327.8 → 260.1`（-67.7）。
- 证据：`shots/before/430x932-dpr2-collection-grid.png` ↔ `shots/after/430x932-dpr2-collection-grid.png`（375 同名）。

#### K02 未获得藏品隐私（fixed）
- 网格：未获得卡仅 `is-locked`，不渲染真实图（DOM 中 `image/img/uni-image` 数量 0），名称“未发现”，第二行“专属残片 N”；已获得仍显示稀有度。`ariaLabel` 未获得统一为“未获得的藏品”。
- 详情：未获得不显示 `◆稀有度`、`NO. ??????`、品质色；仅“未发现 / 未获得 / 简介占位 / 已攒专属残片 N / 通用残片 N”，无 canvas/GLB 请求。兑换成本 24 只在确认层出现（见 K06）。
- 说明：未获得详情仍保留既有“通用星印”占位资产（`CollectionObjectImage` 的 locked 分支，不含真实物品图/名称/GLB），用于承接统一卡背视觉；若产品要求连通用星印也隐藏可再议。
- 证据：`shots/after/430x932-dpr2-collection-detail-locked.png`、`375x812-dpr2-collection-detail-locked.png`；`verify-results.json` `locked`（rare=false、serial=false、cost=false）。

#### K04 收藏大卡与简介距离（fixed）
- 大卡外框（430）`327.9×474.1 → 261.4×383`（375：`286×413.5 → 228×334`）；`rotateX/Y/Z = 0deg`（矩阵为 identity，改前 `matrix3d(0.927,-0.0456,0.3718,…)`）；名称 `17.2 → 20px`（375：15→20）；编号 `11.47 → 11px`；简介 `13.76 → 15px`；卡底到简介 `9.2 → 20px`（375：8→20）。
- 关闭按钮移出卡片、固定右上 44×44：430 `(374,12)`，375 `(319,12)`，距顶 12px；详情遮罩顶部留 72px + safe-area。
- 证据：`shots/before/430x932-dpr2-collection-detail-owned.png` ↔ `shots/after/430x932-dpr2-collection-detail-owned.png`（375 同名）。

#### P01 / P02 / X03 个人页（fixed）
- P01：`.user-card` `377.2 → 138px`（375：332→138）；头像 `91.7 → 68px`（375：80→68）左对齐；称号卡 `y400.1 → 122` 与头部重叠 16px；头部到资源卡底部总高 277px；首菜单 `627.3 → 289`（430）/ `549 → 289`（375）；用户名 20px、等级 15px、经验条 6px。
- P02：0 摘录不再出现红 0（`redZero=false`、无 0 数字徽章）；进度胶囊实测底色 `rgb(240,243,255)` / 字 `rgb(30,58,138)`；待复习/错题保留红色。
- X03：`.menu-icon-text` 槽 `24×24`、line-height 24px、字号 18px 居中；菜单文字 16px；星芽三入口图标与图鉴图标 24px。
- 证据：`shots/before/375x812-dpr2-profile.png` ↔ `shots/after/375x812-dpr2-profile.png`（430 同名）；`verify-results.json` `profile+shop`。

#### K06 兑换主次与确认层（fixed）
- 未获得详情底部：`兑换藏品` 主按钮（高 48px、圆角 14px、品牌紫）+ 文字次操作“通用换专属 3:1”“通用残片兑换”。
- 确认层（z-index 1400）：显示“需要专属残片 24 片（现有 0 片，还差 24 片）”；0 残片实拍按钮“还差 24 片”，底 `rgb(242,244,248)`、字 `rgb(89,97,115)`（5.64:1）、opacity 1、高 48px/圆角 14px；残片足够（24 片）时文案“数量足够”、按钮“确认兑换”品牌紫，点击后成功解锁 `owned=true` 并出现“已兑换「彩陶罐」”toast。
- 证据：`verify-shots/k06-exchange-short-zero-430.png`、`verify-shots/430x932-dpr2-k06-exchange-short.png`、`verify-shots/375x812-dpr2-k06-exchange-short.png`；`verify-results.json` `confirmShort/confirmEnough/afterExchange`。

#### K05 实时 3D 状态、手势与 DPR（fixed）
- 缓冲按舞台 `getBoundingClientRect` × `clamp(devicePixelRatio,1,3)`：
  - 430 舞台 CSS 142.3px：DPR2 canvas **284×284**，DPR3 **426×426**（与预期完全一致，canvas 铺满 slot）；
  - 375 舞台 CSS 124.1px：DPR2 **248×248**，DPR3 **372×372**。
- 状态芯片：加载“3D 加载中…”→“3D · 可旋转”+“单指旋转 · 双指缩放”；失败“静态图 · 重试 3D”（高 28px），静态图可见；点击重试后恢复 ready。
- 手势：pointer 单指旋转 / 双指缩放与滚轮缩放；实测 `touchAction=none`、`cursor=grab`，派发 pointer 事件后仍 ready、无报错。
- 失败用例：拦截 GLB 请求（`**/*.glb` abort）实测进入 retry-chip；解除拦截点重试 → `retryState=ready`。
- 证据：`verify-shots/*-collection-owned-detail.png`（DPR2/DPR3 各两档）、`verify-shots/430x932-dpr2-k05-failed.png`、`375x812-dpr2-k05-failed.png`；`verify-results.json` `collection+live3d` / `k05-fail-retry`。

#### X02 / X04 跨页 token 与底部安全区（fixed）
- X02：`tokens.scss` 新增 `$r-sm:10px / $r-card:12px / $r-lg:18px / $r-sheet:24px / $border-token:1px solid #E9ECF2 / $shadow-token:0 2px 8px rgba(31,41,55,.05)`，首页/伙伴/个人/收藏/成就/衣橱均使用；成就实测 `weekly 6.88→12px`、`panel 13.76→18px + shadow-token`、`series 12px`；收藏详情弹层 24px，卡片 12px。
- X04：`.answer-footer` `padding:10px 20px calc(10px + env(safe-area-inset-bottom))`（实测无安全区环境计算值 `10px 20px`，高 125px）；`.game.has-result` 预留 `calc(140px + env(safe-area-inset-bottom))`（实测 140px）——因页脚实际高 125px，按建议 84px 会遮挡，故取 140px；解析正文实测不被遮挡（结果区底 703.4 / 页脚顶 687，仅底部内边距延伸 15.6px 且可继续滚动）。衣橱 dock `10px 10px calc(10px + env(...))` 高 65px；收藏遮罩 `calc(72px + env(safe-area-inset-top)) 0 calc(24px + env(safe-area-inset-bottom))`。
- 证据：`shots/after/430x932-dpr2-game-feedback.png`、`375x812-dpr2-game-feedback.png`；`verify-results.json` `game after`。

#### Q02 补充（fixed）与 A02 成就页
- 成就实测（430/375 一致）：空文档 `sw==inner`（无横向溢出）；圆角 `weekly 12px / panel 18px / series 12px`；进度条 86/85/82/80% 为 `fill is-near` 色 `rgb(242,169,59)`，64/20/10/25% 为 `fill` 品牌紫 `rgb(90,103,216)`；完成绿色规则静态断言覆盖。
- 证据：`shots/before/430x932-dpr2-achievements.png` ↔ `shots/after/430x932-dpr2-achievements.png`；`verify-shots/430x932-dpr2-achievements.png`。

#### X01 字号收敛（fixed，范围内）
- 7 个改动页面（index/companion/PartnerWardrobe/game/profile/collection/achievements）扫描无 <11px 字号（rpx 按 375 换算 0.5px/rpx），唯一残留：`game.vue` 引子配图版权 `.story-figure-credit` 10px，属 Q04(P2) 范围，按“只做两组”未动。
- 关键实测：任务名 12、任务状态 11、商品名 14/状态 11/操作 12、收藏名 12/副行 11、详情名 20/编号 11/简介 15、个人菜单 16/名称 20、成就标题 17。

## 3. QA-B13-01 详情弹层内 toast 可见（fixed）

- 根因（实测发现）：uni-app H5 的 `uni.showToast({ icon: 'none' })` 实际节点为 `<uni-toast><div class="uni-sample-toast">…`，其 `position:fixed; z-index:999` 在 `.uni-sample-toast` 上，原全局 `.uni-toast{z-index:3000}` 规则**并未命中** icon:'none' 的 toast；仍会被 `.collection-mask`(1000)、`.pw-modal-mask`(1200)、`.exchange-mask`(1400) 盖住。
- 修复（`src/App.vue` 全局样式，不依赖 scoped）：
  ```css
  .uni-toast,
  .uni-sample-toast,
  .uni-simple-toast__text,
  uni-toast { z-index: 3000 !important; }
  ```
- 实测（430/375 × DPR2/DPR3 四档全通过；实时读取 `.uni-sample-toast` 计算值与 `elementFromPoint`，测量时临时开启 pointer-events 以判断层叠）：
  - 商店伙伴单品详情打开（`.pw-modal-mask` z=1200、`.shop-layer-mask` z=1000）时：
    - 审核中：`内容审核中，暂不可购买`，z-index `3000`，topmost `true`，visible `true`，modalOpen `true`；
    - 成就待定：`成就待定，暂不可获得`，z-index `3000`，topmost `true`，visible `true`；
    - 金币不足：`金币不足 · 还差 200`，z-index `3000`，topmost `true`，visible `true`；
  - 收藏未获得详情 + 兑换确认层（z=1000/1400）打开时：`专属残片不足 · 还差 22`，z-index `3000`，topmost `true`，visible `true`。
  - 兑换成功 toast：`已兑换「彩陶罐」`，visible `true`。
- 证据截图（真实像素）：
  - `verify-shots/430x932-dpr2-qa-toast-review.png`、`375x812-dpr2-qa-toast-review.png`
  - `verify-shots/430x932-dpr2-qa-toast-pending.png`、`375x812-dpr2-qa-toast-pending.png`
  - `verify-shots/430x932-dpr2-qa-toast-coins.png`、`375x812-dpr2-qa-toast-coins.png`
  - `verify-shots/430x932-dpr2-qa-collection-exchange-toast.png`、`375x812-dpr2-qa-collection-exchange-toast.png`
- 四档实测值见 `verify-results.json` → `steps[qa-b13-01-toasts]`（每档 `missing: []`，3 种反馈 × 4 档共 12 项逐项 `visible: true, topmost: true`；另有收藏兑换不足/成功 toast 共 8 项 `visible: true`）。

## 4. 自动化检查输出

- `npm run test:xingya`：**tests 176 / pass 176 / fail 0**（beta.13 基线 158 pass，新增 `tests/xingya-beta14-ui-review.test.js` 18 条 + 同步 2 个旧 beta9 视觉规格测试）。分数/通过数未下降。
- `npm run check-version`：
  ```
  [check-version] OK
    versionName    2.1.5-beta.14
    versionCode    2027（单调发布序号）
    contentVersion 2026121503
    下一版 versionCode 至少 2028
  ```
- `npm run build:h5`：成功（内含 check-quiz、build-quiz-assets、uni build、attach-pwa；PWA 缓存名 `v2.1.5-beta.14-857e8e96`，25 册，102 组 gzip/br）。
- 注：构建会改写 `src/static/quiz/manifest.json` 的 `generatedAt`，提交与归档后已 `git checkout -- src/static/quiz/manifest.json` 还原，工作树干净。

## 5. 四档浏览器回归（430/375 × DPR2/DPR3）

脚本：`node reports/dev/xingya-beta14/verify-beta14.mjs --site dist/build/h5`（覆盖 4 档 × 9 个 step；结果 `verify-results.json`）。

| 档位 | 步骤失败 | 非预期 console error | 横向溢出 | 首页任务 top | 伙伴 hero | 动作高 | W01 末项距 dock | 3D 缓冲 (DPR) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 430×932 DPR2 | 0 | 0 | 无 | 452.5 | 300×300 | 87px | 24.3px / 在 dock 上方 | 284×284 (DPR2) |
| 430×932 DPR3 | 0 | 0 | 无 | 452.5 | 300×300 | 87px | 24.3px / 在 dock 上方 | 426×426 (DPR3) |
| 375×812 DPR2 | 0 | 0 | 无 | 427.0 | 300×300 | 87px | 23.6px / 在 dock 上方 | 248×248 (DPR2) |
| 375×812 DPR3 | 0 | 0 | 无 | 427.0 | 300×300 | 87px | 23.6px / 在 dock 上方 | 372×372 (DPR3) |

- console error 说明：430×DPR2 与 375×DPR2 各有 2 条 `Failed to load resource: net::ERR_FAILED`，全部发生在 `k05-fail-retry` 步骤，是脚本主动 `route.abort()` 拦截 GLB 以验证失败回退/重试的预期错误；该步骤以外 **非预期 console error 均为 0**。DPR3 两档全程 0 条。
- 业务回归（每档均执行并断言通过）：
  - 首页四格任务/收藏双入口渲染正常；
  - 伙伴页规则弹层开关、衣橱展开分类/加载全部 34 件/试穿 1 件/总计 200/滚到末排；
  - 商店 80/120/180 三态（可买/不足/不足+去赚金币跳转）、已拥有+使用中、已拥有未佩戴；
  - 收藏网格锁定隐私、已获得详情 3D 加载 ready、pointer 手势、未获得详情隐私、兑换不足 toast、残片足够兑换成功并写回 `owned`；
  - K05 失败回退与重试；
  - 答题页（含混合题型自动推进到选择题）作答前后选项尺寸/间距不变、结果区与解析可见；
  - 成就页圆角/进度色/无溢出。
- 证据：`verify-results.json`、`verify-shots/`。

## 6. 改动文件

- `src/App.vue`：QA-B13-01 toast 层级（含 `.uni-sample-toast`）。
- `src/styles/tokens.scss`：v4 圆角/描边/阴影 token。
- `src/pages/index/index.vue`：H01、H02、X01、X02。
- `src/packageQuiz/companion/companion.vue`：C01、C02、W03（文案配合）、X01、X02、X03。
- `src/components/PartnerWardrobe.vue`：W01、W02、W03、X01、X02、QA 配合。
- `src/packageQuiz/game/game.vue`、`src/components/CompanionMascot.vue`：Q01、Q02、X01、X04。
- `src/pages/profile/profile.vue`：P01、P02、S01、X01、X02、X03。
- `src/packageQuiz/collection/collection.vue`、`CollectibleSmallCard.vue`、`collection-live-viewer.js`：K01、K02、K04、K05、K06、X01、X02、QA 配合。
- `src/packageQuiz/achievements/achievements.vue`：A02、X01、X02。
- 版本四文件：`package.json`、`src/manifest.json`、`android/app/build.gradle`、`updates/version.json`（仅 apkVersion/apkVersionName；contentVersion 与 packages 指针未动）。
- 测试：`tests/xingya-beta14-ui-review.test.js`（新增 18 条）；`tests/xingya-beta9-collection-map.test.js`、`tests/xingya-beta9-collection-small.test.js`（同步 beta.14 规格）。
- 验收资产：`reports/dev/xingya-beta14/`（`capture-ui.mjs`、`verify-beta14.mjs`、`metrics-before/after.json`、`verify-results.json`、`shots/`、`verify-shots/`、本报告）。

## 7. 偏差、待办与风险

1. **C02 原因文字色**：`#6B7280` 在报告建议底色 `#F2F4F8` 上实测对比 4.39:1 未达验收 4.5；已微调为 `#686F7C`（4.59:1）。标题仍为报告建议 `#596173`（5.64:1）。
2. **X04 内容预留高度**：按实测页脚总高 125px 取 `140px + env(safe-area-inset-bottom)`，未采用建议值 84px（会遮挡 41px）。解析正文完整可见，末尾仅内边距延伸至页脚上沿附近，可继续滚动。
3. **真机安全区**：自动浏览器 `env(safe-area-inset-*)` 恒为 0，Home 指示条/刘海真机表现需测试同学在 Android 真机复核；CSS 已按 env 写好，未隐藏系统安全区。
4. **未获得详情占位图**：未获得详情保留既有“通用星印”占位资产（`CollectionObjectImage` locked 分支），不暴露真实图片/稀有度/编号/成本/3D；如产品要求连星印隐藏，可后续单独调整。
5. **K02 成本显示**：按报告隐私目标，24/42/72/135/270 成本仅在兑换确认层显示；详情主按钮固定“兑换藏品”，不显示“专属兑换 24”，与 K06 条目中“残片足够时主按钮专属兑换 24”的字面方案不同，以 K02 隐私为先，操作路径不变。
6. **W03 批量数量弹层**：报告标注为“若多件”的新增能力建议，现有构建无数量步进器；按“不改业务逻辑”沿用整单购买，仅改视觉与文案。
7. **X01 残留**：`game.vue` 引子配图版权 `.story-figure-credit` 仍为 10px（Q04 P2，不在本次范围）；其余目标页无 <11px。
8. **3D 失败用例**：用拦截 GLB 模拟网络失败（合法验证回退/重试）；弱网 18s 超时逻辑未改。
9. **APK 指针**：`updates/version.json` 的 `packages.apk` 仍指向 `apk/spacetime-2.1.4-2014.apk`（已知待办），`contentVersion` 仍 `2026121503`；本次未打包 APK、未 push。
10. **基线数据**：改前截图/指标基于 beta.13 最终 HEAD `b1924e4` 构建；`metrics-before.json` 的 375 基线已在脚本修正后重新采集（含 game 状态，consoleErrors 0）。

## 8. 给测试工程师的交接（复现/影响面/回归点）

**复现环境**：`npm ci` → `npm run build:h5` → `node scripts/serve-site.cjs`（或直接用归档解压 `h5/` 静态服务）；设备视口 430×932 / 375×812，DPR2/DPR3。

**重点复现步骤**
1. **QA-B13-01（最高优先）**：首页种子金币=0 → 个人页 → 金币商店 → 伙伴单品 → 依次展开分类（脚本遍历 14 类）→ 找到“审核中”“成就待定”“金币不足”卡片 → 点卡片主体开详情 → 点详情主按钮。应看到 toast 浮在详情遮罩之上（实测 z=3000 vs 1200），文案分别为“内容审核中，暂不可购买”“成就待定，暂不可获得”“金币不足 · 还差 X”。同样测试收藏未获得详情 → 兑换藏品 → 确认层点“还差 X 片”提示。
2. **W01**：伙伴页 → 舞台下“衣橱” → 展开头饰（34 件）→ 点“加载更多”直至出现最后一排 → 滚动整页至最后一排贴近底部。应看到最后一排价格与按钮完整位于底栏上方约 24px，无内层滚动条，顶栏吸顶。
3. **W03**：试穿一件 200 金币单品，检查 375 屏 dock 副行不换行、主按钮紫底白字“购买并穿戴·200”。
4. **C02/S01**：金币不足/未答题时检查禁用原因仍清晰可读、有“去答题 ›”/“去赚金币 ›”且点击可到首页；商店检查“使用中/佩戴/80 金币/金币不足·差X”。
5. **Q01/Q02**：每日挑战（混排填空/判断/选择）检查 40px 星芽挂件不遮导航标题、台词独立行；作答前后选项高度 60px、间距 12px 保持不变、未选项仍清晰可读。
6. **K05**：收藏拥有藏品详情（his-001）检查“3D · 可旋转 / 单指旋转 · 双指缩放”，拖拽旋转/双指缩放；弱网或拦截 GLB 检查“静态图 · 重试 3D”与重试恢复；DPR2/DPR3 检查 canvas `width/height`（如 430 舞台 CSS 142.3 → 284/426）。
7. **K02/K06**：未获得卡/详情不出现真实图、稀有度、编号、成本；0 残片确认层“还差 24 片”可读；残片足够可成功兑换并解锁。
8. **P01/P02**：个人页检查 0 摘录无红 0、进度胶囊浅紫、头部 138px + 称号卡重叠 16px、430 首屏露出至少一行常用功能。

**影响范围 / 需要回归的点**
- 衣橱/商店购买、试穿、穿戴、整单结算逻辑未改，但购物车 dock 文案与布局、详情弹层层级、卡片状态短句有变：回归审核/待定/成就/已拥有/不再出售/金币不足/多件含潜水盔确认。
- 答题页：选项尺寸、反馈区、下一页/交卷、填空题/判断题/选择题混排、每日挑战与普通关卡；删除 `.has-result` 压缩规则后请回归长题干/长选项/带图题是否仍不溢出。
- 收藏页：3D 加载/失败/重试、旋转缩放、兑换/转换、周进度；未获得详情占位与无障碍标签变化。
- 伙伴页：舞台 300px 后首屏布局、规则弹层、三入口跳转（商店会写 `ste.pending-open-shop` 后切 Tab）。
- 首页：双入口横排、任务四格换行、完成态对比度；375/430 均无横向溢出。
- 个人页：商店三态、去赚金币跳转、菜单徽章与图标槽、用户信息/称号/经验条。
- 成就页：圆角/进度色/系列卡；庆祝层未改逻辑。
- 真机重点：安全区（底部 Home 条）、DPR3 真实 GPU 下 3D 画布性能与内存。
