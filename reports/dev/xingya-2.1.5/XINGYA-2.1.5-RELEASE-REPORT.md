# 星芽 2.1.5 正式版发布与验收报告

- 版本：`2.1.5` / versionCode `2028`（四文件统一：`package.json`、`src/manifest.json`、`android/app/build.gradle`、`updates/version.json`）
- `contentVersion`：保持 `2026121503` 未动；`updates/version.json` 的 `packages.apk` 指针保持 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B / sha256 `2b9381…789f`）未动，留给发布工程师填写；`packages.content` 未动
- 审查包：`ui-review-beta13.zip`（sha256 `513e29b0a261aa90102462944740aa6f0afbd9bcb180bf4c250979a063352860`，已核对）
- 本地提交（分支 `feat/xingya-beta9`，未 push、未打包 APK）：
  - `9089c00` feat(xingya): 2.1.5 UI 审查剩余 17 条修复
  - `4e05207` chore(xingya): 版本 2.1.5 / versionCode 2028
  - `5c0f056` docs(xingya): 2.1.5 发布与归档报告
  - `328d7df` feat(xingya): 旧服装配饰下架退款与迁移账本
  - `df6eba4` fix(xingya): 修复 QA beta.14 三条复验问题（上一版 H5 构建 commit，已被下方最终包替代）
  - `4e7ce01` fix(xingya): 修复 QA-215 集卡旧赠品残留与批量摘要字号（**最终 H5 构建 commit**，版本仍 `2.1.5 / 2028`）
  - 本报告随后单独提交（`docs(xingya): 2.1.5 最终闸门 QA-215 修复与归档报告`）
- H5 归档（**当前有效**；由干净 HEAD `4e7ce01` 构建，`git status` 干净，构建后已还原被改写的 `src/static/quiz/manifest.json`）：
  - 路径：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.5/xingya-h5-2.1.5-4e7ce01.tar.gz`
  - 大小：**44,827,321 B**（42.75 MiB）
  - sha256：**`fe869f5224f56c77c00ed3dc73e87ed870349f201d82041dd4142a0ff6b224cc`**
  - 条目数：**2280**（普通文件 **2206** + 目录 **74**，含 `h5/` 根）
  - 构建：`attach-pwa` 外壳 `3233776e5e5d`、SW 缓存名 `v2.1.5-3233776e`、预缓存 101 assets、102 组 `.gz/.br`
  - **替代关系：本包替代 `df6eba4` 的归档 `xingya-h5-2.1.5-df6eba4.tar.gz`（44,827,259 B / sha256 `49f3f2c7…cdcf06`），也替代更早的 `328d7df`、`4e05207` 归档。`df6eba4` 包缺少 QA-215-02（集卡旧赠品反复弹 0 金币）与 QA-215-01（批量摘要字号）修复，发布请只使用 `4e7ce01` 最终包。**
- 验收环境：Playwright + 本机 Chrome（headless，`serviceWorkers: block`，`reducedMotion: reduce`），430×932 / 375×812 × DPR2 / DPR3；Asia/Shanghai 2026-12-20。

## 1. 范围与原则

本次包含四部分：① 处理 UI 审查报告剩余 17 条，并回归 beta.14 已修的 22 条与 QA-B13-01；② 追加旧服装配饰下架退款（第 4 节）；③ 修复 QA beta.14 复验发现的 3 条小问题（第 5 节）；④ 修复最终闸门 P1 QA-215-02 与 P2 QA-215-01（第 8 节）。版本仍 `2.1.5 / 2028`，未另起版本。

- 首页/伙伴：H03、H04、C03
- 衣橱：W04、W05、W06
- 商店：S02、S03、S04
- 答题：Q03、Q04
- 收藏：K03
- 成就：A01、A03
- 个人/关于/更新：P03、P04、U01

**17 条全部 fixed，无 blocked、无静默跳过。** 17 条部分未改存档结构、核心业务规则、题库/内容包数据；S04 只加可重复商品的通用数量层与事务入口（当前商店目录没有任何 `repeatable: true` 商品，未伪造商品，唯一商品仍保持单件）；A03 只加批量庆祝层界面与“收下/查看成就墙”编排，未伪造成就。QA beta.14 复验 3 条已在第 5 节修复，最终闸门 QA-215-01/02 已在第 8 节修复。追加的旧件退款按需求**仅新增** `companionOutfits.legacyItemRefunds` 退款账本字段，其余存档结构与业务进度不变；QA-215 修复未新增任何存档结构，未改动既有退款账本。

## 2. 17 条逐条结论与实测

改前数值取自审查包 `REPORT.md`；改后为本次 2.1.5 干净构建在 430×932 / 375×812 × DPR2 / DPR3 的实测（未注明时两档一致，DPR3 与 DPR2 数值一致）。截图位于 `reports/dev/xingya-2.1.5/shots/<profile>-<name>.png`（4 档共 104 张）；原始指标见 `verify-2-1-5-results.json`。

### H03 · fixed（入口配色与箭头统一）
- 改动：伙伴入口底 `#EEF0FF`、图鉴保留 `#FFF7E6`；标题 `#2F3238`、描述 `#616875`、新增箭头 `›` `#8A909C`。
- 实测：伙伴底 `rgb(238,240,255)`、图鉴底 `rgb(255,247,230)`；标题 `rgb(47,50,56)` 16px；描述 `rgb(97,104,117)` 12px；箭头 `›` `rgb(138,144,156)` 16px 可见。改前标题 `#7A4B00`、描述 `#9A6B12` 已消除。
- 证据：`shots/430x932-dpr2-home.png`、`shots/375x812-dpr2-home.png`（DPR3 同名）。

### H04 · fixed（锁定卡去遮罩重影）
- 改动：删除 `.lock-overlay` 白遮罩；锁定卡改为左上标题 `#6B7280` + 下方锁图标（14px）+ 解锁提示单行，“历史时间轴 / 地理探索图谱”共用样式。
- 实测：`.lock-overlay` 数量 0；两张锁定卡标题 `rgb(107,114,128)`，提示“答对18道题解锁”12px / 行高 16px / `#6B7280`，提示高 16px、横向溢出 0，锁图标宽 14px，标题与提示重叠 false。改前 92% 白遮罩与重影消失。
- 证据：`shots/430x932-dpr2-home.png`、`shots/375x812-dpr2-home.png`。

### C03 · fixed（升级/心情双行进度卡）
- 改动：合并为一张 `.companion-vital` 卡：头部“Lv.1 初识”+“经验 0/40 · 还差 40”，第一行升级、第二行心情；进度条统一 6px 高，经验品牌紫、心情珊瑚 `#e9705f`。
- 实测：卡高 93px；头部 `Lv.1 初识` / `经验 0/40 · 还差 40`；两行条高均 6px，升级 `rgb(90,103,216)`、心情 `rgb(233,112,95)`；无溢出。改前两行约 8px 高、蓝紫/灰、说明另起一行。
- 证据：`shots/430x932-dpr2-companion.png`、`shots/375x812-dpr2-companion.png`。

### W04 · fixed（分类摘要收敛 + 状态筛选 chip）
- 改动：摘要只保留“已得 x/y · n 件可购”；价格区间移入“可购”筛选项 title；审核/待定/可购/成就改为独立小 chip，无该类不显示。
- 实测（头饰 0/34）：摘要“已得 0/34 · 13 件可购”，12px / 行高 16.2px / 单行高 16.2px / 溢出 0（改前 375 排两行）；状态 chip：审核1、待定1、可购13（title“可购 13 件 · 180–720 金币”）、成就19，均 12px 高 30px；筛选按钮高 34px；状态行高 37px。点击“审核1”后列表仅 1 件且 `data-state=review`。
- 证据：`shots/430x932-dpr2-wardrobe-detail.png`、`shots/375x812-dpr2-wardrobe-detail.png`。

### W05 · fixed（试穿/穿戴状态样式）
- 改动：试穿卡改品牌紫实线内描边（1px + 1px inset）+ 浅紫底，无虚线；右上“试穿中”胶囊品牌紫底白字；隐藏副文案，操作区仅“取消”文字按钮；穿戴中用绿色系“穿戴中”。
- 实测：`.pw-card.is-trying` `border-style: solid`、`rgb(90,103,216)`、底 `rgb(240,243,255)`、`box-shadow: rgb(90,103,216) 0 0 0 1px inset`；“试穿中”`rgb(90,103,216)/白`，距图区右/上各 4px；副文案 null；“取消”透明底 `rgb(30,58,138)` 下划线、高 38px；同屏试穿卡 1 张。`.pw-card.is-worn`（史官明镜）：边框 `rgb(167,220,198)`、底 `rgb(244,251,247)`、“穿戴中”`rgb(236,253,245)/rgb(4,120,87)`，操作“使用中”。
- 证据：`shots/430x932-dpr2-wardrobe-trying.png`、`shots/375x812-dpr2-wardrobe-trying.png`、`*-wardrobe-worn.png`。

### W06 · fixed（收起态单状态 + 装备副状态）
- 改动：分类行左侧标题/`已得 x/y`，右侧只保留最高优先级一项状态（审核中 > 待发放 > 待定 > 可购 > 成就 > 套装），12px 中性文字 + 8px 状态点；“未穿戴/当前 · xxx”移到分类名下方。
- 实测：14 个分类行高 72px；头饰 `0/34 / 未穿戴 / 审核中 1`（点 `rgb(217,119,6)`）、发夹 `0/46 / 审核中 8`、眼镜 `1/15 / 当前 · 史官明镜 / 可购 10`（点 `rgb(192,138,62)`）、耳饰 `0/8 / 成就 8`（点 `rgb(154,160,166)`）；状态文字 12px、点宽 8px，侧栏溢出 0；旧 `.pw-cat-missing` / `.pw-cat-hint` 数量 0。
- 证据：`shots/430x932-dpr2-wardrobe-overview.png`、`shots/375x812-dpr2-wardrobe-overview.png`。

### S02 · fixed（商店四段页签与分组定位）
- 改动：标题下新增固定四段页签“徽章 / 头像 / 伙伴单品 / 主题”，位于滚动区之上；点击定位到对应分组；旅程藏品并入“🧭 成就 / 藏品（仅展示不出售）”。
- 实测：页签 4 个（徽章/头像/伙伴单品/主题），页签区 y189.3–242.3 在滚动区（y242.3 起）上方；点击“头像”后 active=头像，目标分组顶距滚动区顶 4.4px（375：3.5px）——已定位至顶部；分组顺序 badges→avatars→partner→theme→collectibles；藏品组标题“🧭 成就 / 藏品”，meta“已收录 0/3 · 仅展示不出售”。
- 证据：`shots/430x932-dpr2-shop.png`、`shots/430x932-dpr2-shop-tab-avatars.png`、`shots/375x812-dpr2-shop.png`。

### S03 · fixed（余额图标/千分位/获取入口）
- 改动：余额改为金币图标 18px + 千分位数字 + “获取”；余额与关闭按钮间距 ≥24px；点击“获取”展开答题/周常赚币途径与“去答题赚金币 ›”。
- 实测（coins=1280）：余额“1,280”15px、图标 18px、含“获取”，最小高 44px、`margin-right: 24px`，与关闭按钮实测间距 **24px**（关闭按钮 44×44）；获取面板高 123px，含两行途径与“去答题赚金币 ›”；点击后回首页（hash `#/`、商店关闭、首页可见）。375 同数值，位置随视口收缩。
- 证据：`shots/430x932-dpr2-shop.png`、`shots/430x932-dpr2-shop-earn.png`、`shots/375x812-dpr2-shop-earn.png`。

### S04 · fixed（可重复商品数量层与事务入口；当前无 repeatable 商品）
- 改动：新增 `src/utils/shopQuantity.js`（`isRepeatableShopItem` 仅 `repeatable===true && available!==false && price>0`；数量 1–99；快捷 1/5/10；单价/合计/差额；`runRepeatShopOrder` 不足/不可用不调用结算，成功仅调用一次 execute）。商店三处商品按钮接入统一 `handleShopBuy`：仅可重复商品打开数量确认层（− 1 +、快捷 1/5/10、单价、合计、差额、确认），唯一商品保持原单件逻辑；已拥有仍为使用/穿戴。
- 实测（唯一商品校验）：当前商店 43 个购买按钮 **全部 `data-repeatable="false"`**（`repeatableTrue=0`），目录中无 `repeatable:true` 商品；coins=1280 点击首个徽章“星际旅人”（80 金币）后**未出现数量层**（`.shop-qty-mask` / `.shop-qty-panel` 均 false），coins 1280→1200、已拥有徽章 0→1、按钮变“使用中”。数量层界面与纯函数由 `tests/xingya-2-1-5-ui-review.test.js` 覆盖（数量 1/5/10、差额、余额不足不执行、成功只执行一次、唯一商品拒绝进入）；未伪造任何商品。
- 证据：`shots/430x932-dpr2-shop.png`、`shots/375x812-dpr2-shop.png`；`verify-2-1-5-results.json` → `profile-shop-about.shop.buttons / beforeBuy / afterBuy`。

### Q03 · fixed（错误反馈降噪）
- 改动：错误项只保留红描边、红字母、一个叉，底色 `#FEF2F2`；“回答错误”与正确答案合并一行；答错鼓励改中性“看看解析，下一题再试”；解析标题品牌蓝。
- 实测：无 `.correct-answer` 独立块（0 个）；结果行单行 `display:flex`、高 54px（375 同）；文字“回答错误 · 正确答案：xxx”18px `rgb(31,41,55)`；叉为描边样式 `border 1.5px solid rgb(185,28,28)`、透明底；错误选项描边 `rgb(185,28,28)`、底 `rgb(254,242,242)`、字母圆 `rgb(185,28,28)` 白字（判断题同：描边红、底 `#FEF2F2`、字 `#1F2937`）；鼓励条底 `rgb(249,250,251)`、字 `rgb(89,97,115)`、左框透明（无红色左边框）；解析标题 `rgb(90,103,216)`。
- 证据：`shots/375x812-dpr2-game-wrong.png`、`shots/430x932-dpr3-game-wrong.png`（选择题）；`shots/430x932-dpr2-game-wrong.png`（本档命中判断题变体，同一套规格）。

### Q04 · fixed（剧情引子聚焦与线索折叠）
- 改动：遮罩 `rgba(17,24,39,.68)` + `backdrop-filter: blur(3px)`；正文 17px/29px；线索默认只显示第 1 条，其余收进“查看线索（共 N 条）/ 收起线索”；主按钮 ≥46px、跳过 ≥44px。
- 实测（历史七上第 1 课，`levelId=1-1&volume=upper`）：遮罩 `rgba(17,24,39,0.68)`、`blur(3px)`、z-index 9998；正文 17px/行高 29px；默认可见线索 1/3 + 按钮“查看线索（共 3 条）”高 44px；点击后可见 3/3、按钮“收起线索”；开始答题高 46px、跳过高 44px；点击开始后遮罩关闭、题目区可见、无横向溢出。
- 证据：`shots/430x932-dpr2-story.png`、`shots/430x932-dpr2-story-clues.png`、`shots/375x812-dpr2-story-clues.png`。

### K03 · fixed（五列小卡层级与行距）
- 改动：已获得名称 12px/16px `#3D3F45` 单行省略，稀有度 11px/14px `#6F726C`；未获得名称/稀有度统一 `#7D807D`（第二行“专属残片 N”）；网格行距 20rpx（375=10px、430=11.5px）。
- 实测：名称 12px/行高 16px、单行高 16px、行数 1、颜色 `rgb(61,63,69)`；稀有度 11px/14px `rgb(111,114,108)`；未获得名称 `rgb(125,128,125)`；行距实测 375=10px、430=11.5px；整格高 375=**103px**（报告目标 96–103），430=113.3px（rpx 等比放大）。未获得卡不渲染真实图（0 张）。
- 证据：`shots/430x932-dpr2-collection.png`、`shots/375x812-dpr2-collection.png`、`shots/375x812-dpr2-collection-detail.png`。

### A01 · fixed（三主筛选 + 第二行分类横滑）
- 改动：首行固定“全部系列 / 最近可拿 N / 已获得 N”三个筛选；“全部系列”不重复总数；学科/能力分类收进第二行“全部分类”横向 chips（31 个），右缘 16px 渐隐提示可横滑；总览/最近可拿/已获得视图均可切换。
- 实测：主筛选 3 个：全部系列（无计数）、最近可拿44、已获得12，430 各宽 127.3px 高 36px（375 宽 109px）；第二行标签“全部分类”，31 个 chip，高 36.7px（375：32px）；横向内容宽 3439.2px、可视 358px（375：3012.7/303），**页签内横滑、文档无溢出**；渐隐层宽 **16px** 显示；切换“最近可拿”显示 44 张、无系列卡；“已获得”显示 12 枚列表。改前首屏只露三个半分类 chip。
- 证据：`shots/430x932-dpr2-achievements.png`、`shots/430x932-dpr2-achievements-recent.png`、`shots/375x812-dpr2-achievements.png`。

### A03 · fixed（批量摘要 + 全部收下/查看成就墙）
- 改动：保留深色庆祝层风格；多枚解锁合并为“获得 N 枚成就”横向列表（最多展示 5 枚 + “+N 更多”），提供“全部收下”与“查看成就墙”；关闭热区 44×44；单枚仍保留“继续探索 + 查看成就墙”逐条卡片。
- 实测：默认种子一次解锁 **12 枚** → 摘要“获得 12 枚成就 / 展示前 5 枚，完整列表见成就墙”，列表 5 枚 + “+7 更多”；关闭按钮 44×44；“全部收下”高 63.9px（375：55.8）、“查看成就墙”高 57px（375：49.9）；点击“全部收下”浮层关闭且 12 枚均已写入 `store.achievements`；点击“查看成就墙”浮层关闭并停留成就墙（`overlayOpen=false`）。单枚（仅 `first_blood` 未领）实测显示“初出茅庐 / 完成首次答题”，`summaryMode=false`，“继续探索”高 63.9px（375：55.8），点击后关闭。结果页也接入 `@view-wall` 跳转成就墙。
- 证据：`shots/430x932-dpr2-unlock-summary.png`、`shots/430x932-dpr2-unlock-single.png`、`shots/375x812-dpr2-unlock-summary.png`。

### P03 · fixed（菜单图标槽/行高/分隔线/禁用原因）
- 改动：菜单行高统一 60px，图标槽 24×24；标题 16px，辅助值/徽章/版本 13px；分隔线左缩进 72px；禁用行不再整行半透明，文字 `#9AA0A6` 并保留原因“暂无错题 / 暂无可清”。
- 实测：菜单项高 60px；图标槽 24×24；标题 16px；`::after` 分隔线高 1px、`left: 72px`（末项隐藏）；禁用行“错题重练/清除错题本” `opacity: 1`、文字 `rgb(154,160,166)`、图标灰阶、原因“暂无错题/暂无可清”同为 `rgb(154,160,166)` 13px；`about` 版本值 13px。
- 证据：`shots/430x932-dpr2-profile.png`、`shots/375x812-dpr2-profile.png`。

### P04 · fixed（关于与更新直达 + 折叠诊断信息）
- 改动：设置区直接新增“关于与更新 v2.1.5”一行（移出高级设置）；半屏展示版本、题库、内容包、内容、两条音乐署名；题库哈希/内容包版本/应用版本改为“诊断信息”等宽 12px、默认折叠、可复制；保留“应用更新”入口。
- 实测：`[data-entry="about-update"]` 直接可见、高 60px，文案“ℹ️ 关于与更新 v2.1.5 ›”；高级设置内已无“关于/应用更新”（`aboutInAdvanced=false`）；打开半屏后诊断信息默认折叠（`.diag-body` 不存在）；展开后三条 `12px/18px`、等宽字体、色 `rgb(89,97,115)`（题库哈希 `590615cdd6e2`）；点击复制出现“已复制诊断信息”toast 可见（z=3000，topmost=true）；点“应用更新”跳转 `#/pages/update/update` 且关于层关闭。
- 证据：`shots/430x932-dpr2-about.png`、`shots/430x932-dpr2-about-diag.png`、`shots/375x812-dpr2-about-diag.png`。

### U01 · fixed（更新页状态页）
- 改动：空状态改为应用更新状态页：默认“暂无下载任务 / 当前 v2.1.5 · 尚未检查更新”，显示当前版本、最近检查、状态说明；主按钮“检查更新”、次按钮“返回”；下方 4 条更新说明；按真实结果进入 latest/available/unsupported/error，未检查不声称已是最新。
- 实测（H5 浏览器）：初始标题“暂无下载任务”、当前版本 `v2.1.5`、最近检查“尚未检查”、页面无“已是最新版本”；按钮“返回/检查更新”各高 46px；说明区 4 条、高 190px。点击“检查更新”后进入真实结果：H5 下 `当前环境不支持应用内更新` + 说明“当前为浏览器/网页环境，仅 Android 客户端支持应用内检查与下载安装包。” + 最近检查 `2026-12-20 17:44`（375：17:46；四档一致）；刷新后状态与时间保留；从个人页关于入口进入后点“返回”回到个人页（updateVisible=false、profileVisible=true）。`latest/available` 分支需 Android 客户端真机验证（H5 无法触达）。
- 证据：`shots/430x932-dpr2-update-idle.png`、`shots/430x932-dpr2-update-checked.png`、`shots/375x812-dpr2-update-idle.png`。

## 3. 已修 22 条 + QA-B13-01 回归（4 档全部通过）

回归脚本：`reports/dev/xingya-2.1.5/verify-regression.mjs`（沿用 beta.14 验收口径，仅改输出路径/端口）；原始指标 `regression-results.json`；截图 `regression-shots/` 与本次 `shots/`（专项截图）以及 beta.14 的 `shots/after/`（历史对照）。4 档所有步骤 ok；控制台错误：DPR2 两档各 2 条均为 K05 用例主动 abort GLB 的预期错误（`unexpected=0`），DPR3 两档 0 条；所有页面文档无横向溢出（`scrollWidth==innerWidth`）。

| 编号 | 结论 | 本次 2.1.5 回归实测（430 / 375） | 证据 |
| --- | --- | --- | --- |
| H01 | 无回归 | 收藏双入口横排高 64px、2 项；任务区较 beta.13 上移量保持（430 top 452.5 / 375 top 427.0），首页无溢出 | `shots/*-home.png` |
| H02 | 无回归 | `.four-name` 12px、`.four-status` 11px、状态行高 15px；首页卡片样式未回退，无溢出 | `shots/*-home.png` |
| C01 | 无回归 | 舞台 300×300，三入口 3 项，`.companion-vital` 93px；喂食/出游卡各 87px opacity 1；衣橱 top 430=920.8、375=915.5；规则收进弹层 | `shots/*-companion.png` |
| C02 | 无回归 | 禁用卡 opacity 1、底 `rgb(242,244,248)`、边 `rgb(226,230,239)`；标题 15px `rgb(89,97,115)`、副文案 13px `rgb(104,111,124)`；“去答题 ›”可见，headOverflow 0 | `shots/*-companion.png`（禁用态亦随回归脚本记录） |
| W01 | 无回归 | 试穿末卡操作底 836 < dock 顶 867（430），715.7 < 747（375）；距 dock 24 / 24.3px；dock 吸附视口底 | `shots/*-wardrobe-trying.png` |
| W02 | 无回归 | 首卡名称 14px/20px 高 40px，副文案 11px 单行省略，价格独立行，操作高 38px | `regression-shots/`、`shots/*-wardrobe-detail.png` |
| W03 | 无回归 | dock“已选 1 件 / 合计 200”，副行 430 宽 210=210、375 宽 160=160（overflow 0 不换行）；主按钮 44px 品牌紫“购买并穿戴·200”，清空透明底 44px | `shots/*-wardrobe-trying.png` |
| S01 | 无回归 | 80 金币按钮金底 `rgb(255,246,228)`/字 `rgb(180,83,9)` 高 64；不足“金币不足·差20/差80”白底 `rgb(255,255,255)` 字 `rgb(89,97,115)` 高 74 + “去赚金币 ›”；点击回首页；使用中（绿底）/佩戴文案保留 | `shots/*-shop.png`、`regression-shots/` |
| Q01 | 无回归 | 导航标题 430 x64–366 / 375 x64–311；星芽挂件 40×40 位于 430 x382–422 / 375 x327–367；台词行高 34px y89–123，不重叠 | `shots/*-game-wrong.png`、`regression-results.json` |
| Q02 | 无回归 | 选项高 `[60,60,60,60]`、间距 `[12,12,12]`；未选项 opacity 1；结果区不压缩选项；页脚 padding `10px 20px` | `shots/*-game-wrong.png`、`regression-results.json` |
| K01 | 无回归 | 页头高 121px；首卡 y 430=263 / 375=260.1 | `shots/*-collection.png` |
| K02 | 无回归 | 未获得网格卡名“未发现”、第二行“专属残片 N”、图片节点 0；未获得详情无稀有度/编号/成本、无 canvas（2 个图片节点为装饰底图/图标） | `shots/*-collection.png`、`regression-results.json` |
| K04 | 无回归 | 大卡 430=261.4×383、375=228×334；转子矩阵 identity（正面 0°）；卡底到简介 20px；关闭 44×44（430 x374,y12 / 375 x319,y12） | `shots/*-collection-detail.png`、`regression-shots/*-collection-owned-detail.png` |
| K05 | 无回归 | 3D 就绪；缓冲 DPR2：430 284×284 / 375 248×248，DPR3：430 426×426 / 375 372×372（均等于 slot×DPR）；失败回退（DPR2 两档实测）“静态图 · 重试 3D”高 28px、静态图可见、点重试恢复 ready；DPR3 两档直接 ready | `regression-shots/*-collection-owned-detail.png`、`*-k05-failed.png` |
| K06 | 无回归 | 兑换确认层 0 残片“还差 22 片”高 48px、底 `rgb(242,244,248)`；残片足够兑换成功且 toast 可见 | `regression-shots/*-k06-exchange-short.png`、`*-qa-collection-exchange-toast.png` |
| P01 | 无回归 | 头部到资源卡底总高 277px，头像 68px，称号卡与头部重叠 16px，首个菜单 y=289（430/375 一致） | `shots/*-profile.png` |
| P02 | 无回归 | 0 摘录不出现红色 0（`redZero=false`）；进度胶囊“本周 0/8”底 `rgb(240,243,255)` 字 `rgb(30,58,138)` | `shots/*-profile.png` |
| X01 | 无回归 | 关键页字号保持 11/12/13/16px（任务名 12、任务状态 11、收藏入口标题 16/说明 12、个人菜单 16/版本 13、K03 名称 12/稀有度 11、W04 摘要 12、Q03 结果 18） | `shots/*`、`regression-results.json` |
| X04 | 无回归 | 答题页脚 padding `10px 20px`；选项 60px/间距 12px 保持，内容区预留 140px + 安全区；结果区不压选项 | `regression-results.json`（game+achievements.after） |
| X02 | 无回归 | 成就页圆角实测：周常卡 12px、内容面板 18px、系列卡 12px；beta.14 的 12/18/24 三档体系未改动，弹层 24px 见 `shots/*-unlock-summary.png` | `shots/*-achievements.png`、`shots/*-unlock-summary.png`、`regression-results.json` |
| X03 | 无回归 | 个人菜单图标槽 24×24、星芽三入口与图鉴图标 24px | `shots/*-profile.png`、`shots/*-companion.png` |
| A02 | 无回归 | 进度色 86/85/82/80%（is-near）为金 `rgb(242,169,59)`，64% 及以下为品牌紫 `rgb(90,103,216)`；周常卡圆角 12px、面板 18px | `shots/*-achievements.png`、`regression-results.json` |
| QA-B13-01 | 无回归 | 伙伴单品详情内三种 toast 均可见且 topmost=true、z-index 3000：审核“内容审核中，暂不可购买”、待定“成就待定，暂不可获得”、金币不足“金币不足 · 还差 200”；四档均缺项 0 | `shots/*-qa-toast-review.png`、`*-qa-toast-pending.png`、`*-qa-toast-coins.png` |

说明：上表共 22 条已修项（14 条 P1：H01、H02、C01、C02、W01、W02、W03、S01、Q01、K01、K02、K04、P01、X01；Top10 去重 8 条：X04、Q02、P02、K06、K05、X02、X03、A02），另加 QA-B13-01 一行为验收项，共 23 行无重复。

## 4. 旧服装配饰下架退款（本次追加）

### 4.1 结论与规则

- **fixed / 已落地**：旧服装配饰全部下架，旧档已购旧件按原标价退金币，退款后移除 owned、清空对应 layers，「我的旧款」条件组与旧件区清零。
- **旧件范围（先盘点后改）**：`partnerItems` 中不在 3D 分层目录、也不可上架的旧 2D 服装配饰（`markShelfItem(item).deprecated`）共 52 件，加仅用于老档兼容的 `face-glasses`、`face-mask` 2 件，合计 **54 件**：金币来源 **45 件**、成就来源 **5 件**、集卡免费赠品 **4 件**（`hair-buns`、`hat-graduate`、`ear-chain`、`back-pack`）。逐件清单见 4.2。
- **只对真实金币购买退原标价**：
  - 金币来源（45 件，目录标价合计 10,840 金币）：仅当旧档 `owned` 含该 id 时按目录原标价退；`owned` 的写入路径仅购买/集卡赠品/成就发放，赠品与成就已在下面剔除。
  - 免费来源（4 件集卡赠品）：标价虽 >0，但可免费获得，旧档无来源/购买凭证，按 0 退，不伪造购买记录。
  - 成就来源（5 件：`hair-galaxy`、`ear-peak`、`ear-day300`、`beard-long`、`mask-companion`）：按 0 退，不伪造购买记录。
  - 仅穿戴、未 `owned` 的旧件（如验证档的 `face-mark` / `face-mask`）：不退，只清对应层。
- **持久化退款账本**：`companionOutfits.legacyItemRefunds = { [itemId]: 已退金额 }`。金币件记原标价且归一时强制为目录固定价；免费/成就件保留 0 记录（表示已处理、不再重复退）；未知 id 丢弃。
- **事务与防重复**：`migrateLegacyWardrobe` 在 `App.vue` onLaunch 调 `userStore.refundLegacyWardrobeItems()`，直接读原始载荷并在一次 `transactLayer` 内完成“加币 + 写账本 + 移除 owned + 清层”；账本按 item id 去重；无旧件无旧层返回 `nochange`，新用户不写盘、不弹提示。
- **首次迁移提示**：仅老档首次迁移时 `uni.showModal`，标题“旧件下架”，内容“旧件下架，已返还 X 金币。已移除 N 件旧件并清空对应穿戴。”；二次启动不再提示。
- **下架与拦截**：`wardrobeCategories` 移除 `legacy` 分组且不再生成「我的旧款」；`wearLayer` / `buyLayer` / `buyLayers` 对旧件返回 `reason:'locked'`，不能购买或试穿；伙伴页货架与金币商店「伙伴单品」均复用同一视图模型，无旧件类别、无旧件卡。
- **云合并**：`normalizeCompanionOutfits` 归一账本；`mergeCompanionOutfits` 对 base/local/remote 的 `legacyItemRefunds` 按 item id **并集去重**；`refundSum`/`correctRefundCoins` 把旧件退款与整套退款一起做补币校正；`normalizeLayerPayload('user')` 对合并后新出现的旧 owned 自动补退一次并清层，不覆盖其他进度。
- **头像缓存失效（041）**：`AVATAR_RENDER_VERSION` 从 `r8-collectible-wearables-b3` 提升为 `r9-legacy-wardrobe-delist`，旧快照签名失配后重绘；store 中 layers 清空后立绘、试穿、答题头像同步读取新 look。

### 4.2 旧件逐件清单（54 件）

说明：“当前默认档 owned / 穿戴”指 2.1.5 默认新档基线（默认无旧件 owned、无旧件穿戴，全部为否/否）；最后一列为本次验证老档（4.3）中该件的状态与退款。金币来源件在默认档未拥有，故当前退款为 0；仅当旧档 owned 时才按下表标价退。

| # | 旧件 id | 名称 | 槽位 | 标价 | 来源 | 是否金币购买（退款口径） | 当前默认档 owned / 穿戴 | 验证老档状态（owned / 穿戴 / 退款） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `hair-short` | 短发 | 发型（`hair`） | 180 | 金币 | 是（金币来源；old档 owned 时退 180） | 否 / 否 | owned / 穿戴中 hair / 退 180 |
| 2 | `hair-wave` | 波浪 | 发型（`hair`） | 200 | 金币 | 是（金币来源；old档 owned 时退 200） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 3 | `hair-pony` | 马尾 | 发型（`hair`） | 240 | 金币 | 是（金币来源；old档 owned 时退 240） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 4 | `hair-short2` | 齐耳短发 | 发型（`hair`） | 240 | 金币 | 是（金币来源；old档 owned 时退 240） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 5 | `hair-pony2` | 高马尾 | 发型（`hair`） | 320 | 金币 | 是（金币来源；old档 owned 时退 320） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 6 | `hair-buns` | 双丸子 | 发型（`hair`） | 420 | 免费（集卡赠品） | 否（集卡免费赠品，退 0） | 否 / 否 | owned / 未穿戴 / 退 0（免费赠品） |
| 7 | `hair-braid` | 侧编发 | 发型（`hair`） | 560 | 金币 | 是（金币来源；old档 owned 时退 560） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 8 | `hair-long` | 及腰长发 | 发型（`hair`） | 720 | 金币 | 是（金币来源；old档 owned 时退 720） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 9 | `hair-galaxy` | 星海长发 | 发型（`hair`） | 0 | 成就 | 否（成就获取，退 0） | 否 / 否 | owned / 未穿戴 / 退 0（成就件） |
| 10 | `hat-beret` | 贝雷帽 | 头饰（`headwear`） | 140 | 金币 | 是（金币来源；old档 owned 时退 140） | 否 / 否 | owned / 未穿戴 / 退 140 |
| 11 | `hat-crown` | 小皇冠 | 头饰（`headwear`） | 260 | 金币 | 是（金币来源；old档 owned 时退 260） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 12 | `hat-phones` | 耳机 | 头饰（`headwear`） | 180 | 金币 | 是（金币来源；old档 owned 时退 180） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 13 | `hat-hood` | 兜帽 | 头饰（`headwear`） | 160 | 金币 | 是（金币来源；old档 owned 时退 160） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 14 | `hat-cap` | 鸭舌帽 | 头饰（`headwear`） | 160 | 金币 | 是（金币来源；old档 owned 时退 160） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 15 | `hat-beret2` | 格纹贝雷帽 | 头饰（`headwear`） | 240 | 金币 | 是（金币来源；old档 owned 时退 240） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 16 | `headband-bunny` | 兔耳发箍 | 头饰（`headwear`） | 320 | 金币 | 是（金币来源；old档 owned 时退 320） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 17 | `hat-graduate` | 学士帽 | 头饰（`headwear`） | 420 | 免费（集卡赠品） | 否（集卡免费赠品，退 0） | 否 / 否 | owned / 未穿戴 / 退 0（免费赠品） |
| 18 | `headset-cat` | 猫耳耳机 | 头饰（`headwear`） | 560 | 金币 | 是（金币来源；old档 owned 时退 560） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 19 | `helm-knight` | 骑士头盔 | 头饰（`headwear`） | 720 | 金币 | 是（金币来源；old档 owned 时退 720） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 20 | `ear-stud` | 圆珠耳钉 | 耳饰（`ear`） | 140 | 金币 | 是（金币来源；old档 owned 时退 140） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 21 | `ear-hoop` | 月牙耳环 | 耳饰（`ear`） | 220 | 金币 | 是（金币来源；old档 owned 时退 220） | 否 / 否 | owned / 未穿戴 / 退 220 |
| 22 | `ear-wing` | 羽骨耳翼 | 耳饰（`ear`） | 320 | 金币 | 是（金币来源；old档 owned 时退 320） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 23 | `ear-chain` | 星垂长耳线 | 耳饰（`ear`） | 460 | 免费（集卡赠品） | 否（集卡免费赠品，退 0） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 24 | `ear-peak` | 登峰耳羽 | 耳饰（`ear`） | 0 | 成就 | 否（成就获取，退 0） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 25 | `ear-day300` | 三百日垂饰 | 耳饰（`ear`） | 0 | 成就 | 否（成就获取，退 0） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 26 | `face-mark` | 面纹 | 面纹（`face`） | 190 | 金币 | 是（金币来源；old档 owned 时退 190） | 否 / 否 | 未拥有 / 穿戴中 face（未购旧件） / 退 0，只清层 |
| 27 | `mouth-smile` | 微笑 | 嘴型（`mouth`） | 120 | 金币 | 是（金币来源；old档 owned 时退 120） | 否 / 否 | owned / 穿戴中 mouth / 退 120 |
| 28 | `mouth-press` | 抿嘴 | 嘴型（`mouth`） | 160 | 金币 | 是（金币来源；old档 owned 时退 160） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 29 | `mouth-laugh` | 大笑 | 嘴型（`mouth`） | 220 | 金币 | 是（金币来源；old档 owned 时退 220） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 30 | `mouth-pout` | 嘟嘴 | 嘴型（`mouth`） | 300 | 金币 | 是（金币来源；old档 owned 时退 300） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 31 | `beard-stache` | 小胡子 | 胡子（`beard`） | 140 | 金币 | 是（金币来源；old档 owned 时退 140） | 否 / 否 | owned / 未穿戴 / 退 140 |
| 32 | `beard-goatee` | 山羊胡 | 胡子（`beard`） | 200 | 金币 | 是（金币来源；old档 owned 时退 200） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 33 | `beard-full` | 络腮胡 | 胡子（`beard`） | 280 | 金币 | 是（金币来源；old档 owned 时退 280） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 34 | `beard-long` | 岁月长须 | 胡子（`beard`） | 0 | 成就 | 否（成就获取，退 0） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 35 | `glass-round` | 圆框眼镜 | 眼镜（`glasses`） | 160 | 金币 | 是（金币来源；old档 owned 时退 160） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 36 | `glass-square` | 方框眼镜 | 眼镜（`glasses`） | 240 | 金币 | 是（金币来源；old档 owned 时退 240） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 37 | `glass-sun` | 墨镜 | 眼镜（`glasses`） | 340 | 金币 | 是（金币来源；old档 owned 时退 340） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 38 | `mask-eye` | 半脸眼罩 | 面具（`mask`） | 220 | 金币 | 是（金币来源；old档 owned 时退 220） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 39 | `mask-butterfly` | 蝴蝶面具 | 面具（`mask`） | 320 | 金币 | 是（金币来源；old档 owned 时退 320） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 40 | `mask-full` | 全脸面罩 | 面具（`mask`） | 460 | 金币 | 是（金币来源；old档 owned 时退 460） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 41 | `mask-companion` | 同行面罩 | 面具（`mask`） | 0 | 成就 | 否（成就获取，退 0） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 42 | `top-tee` | 短袖 | 上衣（`top`） | 160 | 金币 | 是（金币来源；old档 owned 时退 160） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 43 | `top-tunic` | 长衫 | 上衣（`top`） | 200 | 金币 | 是（金币来源；old档 owned 时退 200） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 44 | `bot-skirt` | 短裙 | 下衣（`bottom`） | 170 | 金币 | 是（金币来源；old档 owned 时退 170） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 45 | `glove-knit` | 针织手套 | 手饰（`gloves`） | 140 | 金币 | 是（金币来源；old档 owned 时退 140） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 46 | `glove-bracelet` | 手环 | 手饰（`gloves`） | 160 | 金币 | 是（金币来源；old档 owned 时退 160） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 47 | `glove-ring` | 戒指 | 手饰（`gloves`） | 180 | 金币 | 是（金币来源；old档 owned 时退 180） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 48 | `back-pack` | 双肩包 | 背饰（`back`） | 380 | 免费（集卡赠品） | 否（集卡免费赠品，退 0） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 49 | `bg-dawn` | 晨曦 | 背景（`bg`） | 80 | 金币 | 是（金币来源；old档 owned 时退 80） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 50 | `bg-forest` | 林间 | 背景（`bg`） | 80 | 金币 | 是（金币来源；old档 owned 时退 80） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 51 | `bg-night` | 星夜 | 背景（`bg`） | 100 | 金币 | 是（金币来源；old档 owned 时退 100） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 52 | `bg-paper` | 素纸 | 背景（`bg`） | 60 | 金币 | 是（金币来源；old档 owned 时退 60） | 否 / 否 | 未拥有 / 未穿戴 / 不退 |
| 53 | `face-glasses` | 圆框眼镜（旧版） | 眼镜（`glasses`） | 120 | 金币 | 是（金币来源；old档 owned 时退 120） | 否 / 否 | owned / 穿戴中 glasses / 退 120 |
| 54 | `face-mask` | 口罩（旧版） | 面具（`mask`） | 160 | 金币 | 是（金币来源；old档 owned 时退 160） | 否 / 否 | 未拥有 / 穿戴中 mask（未购旧件） / 退 0，只清层 |

### 4.3 验证结果（4 档 430/375 × DPR2/DPR3）

**验证脚本**：`reports/dev/xingya-2.1.5/verify-legacy-refund.mjs`；原始指标 `legacy-refund-results.json`；截图 `legacy-shots/`（4 档共 32 张）。4 档结果均为 **8/8 步通过、console error 0、文档横向溢出 0**。

1. **新用户不触发**：4 档新档进入后无弹窗（`modal.found=false`、无“旧件下架”文案），coins=0，owned=[]，账本无新增。
2. **老档首次迁移（4 档逐件一致）**：种子 coins=500；`owned` 含 9 件旧件（`hair-short`、`hat-beret`、`ear-hoop`、`mouth-smile`、`face-glasses`、`beard-stache`、`hair-buns`、`hair-galaxy`、`hat-graduate`）+ 2 件新件（`hat-paper-boat`、`cw2-ear-leaf`）；`layers` 含旧穿戴 `hair-short`/`face-glasses`/`mouth-smile`/`face-mark`/`face-mask` 与新穿戴 `hat-paper-boat`/`cw2-ear-leaf`。
   - 迁移弹窗实测：标题 `旧件下架`，内容 `旧件下架，已返还 920 金币。已移除 11 件旧件并清空对应穿戴。`，按钮“知道了”高 48px，弹窗覆盖整屏遮罩；点击后关闭且不再出现。
   - 退款逐件等式：`hair-short 180 + hat-beret 140 + ear-hoop 220 + mouth-smile 120 + face-glasses 120 + beard-stache 140 = 920`；免费赠品 `hair-buns`/`hat-graduate` 各 0、成就 `hair-galaxy` 0；未购 `face-mark`/`face-mask` 0。
   - 最终金币：`500 + 920 = 1420`（4 档一致）；账本 9 条：`hair-short 180`、`hat-beret 140`、`ear-hoop 220`、`mouth-smile 120`、`face-glasses 120`、`beard-stache 140`、`hair-buns 0`、`hair-galaxy 0`、`hat-graduate 0`，账本金额和 = 920 = 退款总额。
   - 清理结果：`owned = ['cw2-ear-leaf', 'hat-paper-boat']`；旧槽位 `hair`/`glasses`/`mouth`/`face`/`mask` 全部为 `''`；新件层 `headwear=hat-paper-boat`、`ear=cw2-ear-leaf` 保留；其他进度 `nickname='老玩家'`、`totalAnswered=12` 保留。
3. **二次启动不重复退**：重载后无弹窗，coins 仍为 1420，账本、owned 不变，ledger 合计 920。
4. **迁移中断/残留重跑不重复退**：模拟账本已记 `hair-short:180`、coins 已加 180（=720），但 owned 仍残留 `hair-short` 与未退的 `ear-hoop`、hair 层仍穿 `hair-short`；重载后弹窗 `旧件下架，已返还 220 金币。已移除 2 件旧件并清空对应穿戴。`，最终 coins=**940**（只退 `ear-hoop` 220），账本 `hair-short 180 + ear-hoop 220`（合计 400，没有二次加 180），owned 仅 `hat-paper-boat`，hair 层清空，新层 headwear 保留。
5. **货架 / 商店 / 旧件区 0 残留**：
   - 伙伴页衣橱总览 **14 个分类**（头饰、发夹、眼镜、耳饰、面具、发色、上衣、下衣、鞋、背饰、手持、虹膜、徽章、背景），无“我的旧款/旧件”，`[data-category="legacy"]` 数量 0；打开首个分类“头饰”显示 12 张商品卡，旧件 id 命中 0。
   - 金币商店「伙伴单品」入口文案 `14 个分类 · 205 件在售`，进入后总览 14 个分类、无旧件类别；打开首个分类 12 张商品卡，旧件 id 命中 0；4 档 `leftoverIds=[]`、`leftoverCardNames=[]`、`legacyCatCount=0`。
6. **头像缓存失效重绘（041）**：种子前写入 `r8-collectible-wearables-b3` 假快照（face 含旧数据标记 `T0xEX1NOQVBTSE9U`，91KB 级存储）；迁移前读取仍是 r8 旧快照；进入伙伴页后本地快照被覆写为新签名 `r9-legacy-wardrobe-delist|happy|296752…`，`hasStaleOld=false`；伙伴页与答题页 `img` 均未使用旧数据 URI，旧层已清空，新层生效；答题页题目区可见且无溢出。
7. **云合并单元测试（`tests/xingya-2-1-5-legacy-refund.test.js`，四档共同逻辑）**：
   - base=旧档、本地已迁移、远端仍旧档：合并 coins=**1420**（不是 2340），账本 9 条，owned 只留 `['cw2-ear-leaf','hat-paper-boat']`。
   - base 缺失：coins=1420；两端各自从旧档独立迁移：coins=1420（只保留一份退款）；base 已迁移 + 远端旧档迟到：coins=1420。
   - 远端旧档额外花 140 买旧件 `beard-stache`、并新增新件 `cw3-ear-shell`：合并后 `beard-stache` 再退 140 一次，最终 coins=**1420**（500 − 140 花费 + 920 本地退款 + 140 新增旧件退款），账本记 `beard-stache:140`，owned=`['cw2-ear-leaf','cw3-ear-shell','hat-paper-boat']`（新件并集保留、不覆盖其他进度）；base 推进后再合并仍为 1420。
   - `normalizeLayerPayload('user', 旧档)` 自动结清 coins=1420；再次归一化仍 1420。
8. **命令与构建**：`npm run test:xingya` → 当时 **203 tests / 203 pass / 0 fail**（新增旧件退款 10 项；加入 QA beta.14 修复后最终为 206/206，见第 6 节）；`npm run check-version` → OK（`2.1.5 / 2028 / contentVersion 2026121503`）；`npm run build:h5` 退出码 0（干净 HEAD `328d7df`，外壳 `006e6e30af61`，SW `v2.1.5-006e6e30`，102 组 gzip/br）；追加后重新跑既有回归：`verify-2-1-5.mjs` 4 档各 9/9 步通过、`verify-regression.mjs` 4 档全部步骤通过（DPR2 两档 8 步含 K05 失败重试，DPR3 两档 7 步），非预期 console error 0、文档横向溢出 0。

## 5. QA beta.14 复验三条（QA-B14-01 / QA-B14-02 / QA-B14-03）

**结论：3 条全部 fixed。** 验证脚本 `reports/dev/xingya-2.1.5/verify-qa-b14.mjs`，原始指标 `qa-b14-results.json`，截图 `qa-b14-shots/`（4 档共 12 张）。4 档（430×932 / 375×812 × DPR2 / DPR3）均 `ok=true`、console error 0、文档横向溢出 0。

### QA-B14-01 · fixed（`.pw-action` 触摸热区补到 44px，不改布局）
- 改动：`.pw-action` 加入 `position: relative` 与 `overflow: visible`，新增 `.pw-action::after { position:absolute; left:0; right:0; top:-3px; height:44px; }`；按钮盒仍为 `height:38px; min-height:38px`，颜色、字号、圆角、卡片间距全部不变，热区只向上下各延伸 3px（上方留白 4px、底部内边距 6px 内，不覆盖相邻价格/其他元素）。
- 实测（4 档一致；伪元素计算高度 `44px`）：
  - 430：按钮视觉 **103.09×38**，命中探测高度 **44px**（提示框上下各 +3px）。
  - 375：按钮视觉 **86.33×38**，命中探测高度 **45px**（取整探测，≥44px）。
- 说明：按补充口径，W02 只动本条触摸热区；`.pw-card-sub` 430 省略 3px / 375 省略 20px 属合理现状，未改。
- 证据：`qa-b14-shots/<profile>-qa-b14-wardrobe.png`、`qa-b14-results.json` → `wardrobe_action_hit_area`。

### QA-B14-02 · fixed（375 套装面板状态/奖励字号 ≥11px，不溢出）
- 改动：`SubjectSuitPanel.vue` 增加 `@media screen and (max-width: 400px)`，把 `.ssp-reward` 与 `.ssp-piece-state` 统一设为 `22rpx`（375 下 = 11px）；430 仍走原字号。
- 实测：
  - 375：`.ssp-piece-state` **35 处**全部计算字号 **11px**；`.ssp-reward` **5 处**全部 **11px**（改前 10 / 10.5px）；允许自然换行，`overflowStates=0`、`overflowRewards=0`、`overflowPieces=0`、`overflowCards=0`，文档无横向溢出。
  - 430：`.ssp-piece-state` **11.4667px**、`.ssp-reward` **12.04px**（维持原值），无溢出。
- 证据：`qa-b14-shots/<profile>-qa-b14-suit.png`、`qa-b14-results.json` → `suit_panel_typography`。

### QA-B14-03 · fixed（375 每日任务「闯关」状态单行，430 维持现状）
- 改动：`fourTasks` 的闯关项补充 `statusShort: '差N关'`（完成态仍“今日已闯”）；模板同时输出 `.four-status-full` 与 `.four-status-short`；`@media screen and (max-width: 400px)` 下隐藏 full、显示 short，`.four-item` 左右内边距由 8rpx 收到 6rpx，`.four-status` 设 `white-space: nowrap`。430 不命中媒体查询，仍显示 `meta · 还差N关`。
- 实测（默认进度 0/60）：
  - 375：可见文案 **`0/60 · 差60关`**，行数 **1**、状态高 **15px**、`scrollWidth ≤ clientWidth`；全 4 项均单行（高 15px），文档无溢出。
  - 430：可见文案 **`0/60 · 还差60关`**（维持原状），行数 1、高 15px；全 4 项均单行，文档无溢出。
- 证据：`qa-b14-shots/<profile>-qa-b14-home.png`、`qa-b14-results.json` → `home_four_tasks`。

### W02 / W03 补充口径（不改逻辑）
- W02：仅执行 QA-B14-01 触摸热区；`.pw-card-sub` 单行省略行为保持现状，不修。
- W03：明确不做“数量步进”。当前商店 43 个购买按钮均为唯一商品，维持“已选 N 件 / 合计 X / 整单结算”；副行文案“另有 M 件仅预览，不计入金额”保留，逻辑不改；44px dock 主按钮、间距、空态、金币不足均已通过，不回退。

### 回归结果（4 档）
- `npm run test:xingya`：**206 tests / 206 pass / 0 fail**（新增 `tests/xingya-qa-b14-fixes.test.js` 3 项）。
- `npm run check-version`：OK（`2.1.5 / 2028 / contentVersion 2026121503`）。
- 4 档回归全部通过（非预期 console error 0、文档横向溢出 0）：
  - `verify-qa-b14.mjs`：4 档各 3/3 项通过；
  - `verify-2-1-5.mjs`：4 档各 9/9 步通过（17 条 UI 修复无回归）；
  - `verify-regression.mjs`：4 档全部步骤通过（beta.14 22 条 + QA-B13-01，DPR2 两档 8 步 / DPR3 两档 7 步）；
  - `verify-legacy-refund.mjs`：4 档各 8/8 步通过（旧件退款/迁移提示/二次启动/中断重跑/货架商店清零/头像 r9 无回归）。

## 6. 命令与构建输出

- `npm run test:xingya`：**211 tests / 211 pass / 0 fail**（含 `tests/xingya-2-1-5-ui-review.test.js` 17 项、`tests/xingya-2-1-5-legacy-refund.test.js` 10 项、`tests/xingya-qa-b14-fixes.test.js` 3 项、`tests/xingya-2-1-5-gate-fixes.test.js` 5 项与既有测试规格同步）。
- `npm run check-version`：
  - `[check-version] OK`
  - `versionName 2.1.5`
  - `versionCode 2028（单调发布序号）`
  - `contentVersion 2026121503`
  - `下一版 versionCode 至少 2029`
- `npm run build:h5`（最终干净 HEAD `4e7ce01`）：退出码 0；`check-quiz` 通过 25 册 / 12602 题；`attach-pwa` 外壳版本 `3233776e5e5d`、SW 缓存名 `v2.1.5-3233776e`、预缓存 101 assets、102 组 `.gz/.br`；构建改写的 `src/static/quiz/manifest.json` 已 `git checkout --` 还原。
- 浏览器回归（QA-215 修复后重新执行）：`verify-qa-215.mjs` 4 档各 11/11 步通过、`verify-qa-b14.mjs` 4 档各 3/3 项通过、`verify-2-1-5.mjs` 4 档各 9/9 步通过、`verify-regression.mjs` 4 档全部步骤通过（DPR2 8 步 / DPR3 7 步）、`verify-legacy-refund.mjs` 4 档各 8/8 步通过；非预期 console error **0**，文档横向溢出 **0**。A01 第二行分类条与 S02 分组滚动为设计内横向滚动容器，不是页面溢出。

## 7. 交接与回归要点

- 复现脚本：
  - `node reports/dev/xingya-2.1.5/verify-2-1-5.mjs`（430/375 × DPR2/DPR3，17 条 + QA + 专项截图，端口 8987）
  - `node reports/dev/xingya-2.1.5/verify-regression.mjs`（beta.14 22 条 + QA-B13-01，端口 8986）
  - `node reports/dev/xingya-2.1.5/verify-legacy-refund.mjs`（430/375 × DPR2/DPR3，旧件退款 8 步 + 32 张截图，端口 8988）
  - `node reports/dev/xingya-2.1.5/verify-qa-b14.mjs`（430/375 × DPR2/DPR3，QA-B14-01/02/03 + 12 张截图，端口 8989）
  - `node reports/dev/xingya-2.1.5/verify-qa-215.mjs`（430/375 × DPR2/DPR3，QA-215-01/02 新用户 5 卡/2 次冷启动、老档迁移访问个人伙伴页重载、批量摘要字号 + 36 张截图，端口 8990）
  - 测试：`npm run test:xingya`、`npm run check-version`、`npm run build:h5`
- 建议测试工程师重点回归：
  1. 商店数量层：当前目录无 `repeatable` 商品，需在后续加入可重复商品后回归“− 1 + / 快捷 1·5·10 / 单价 / 合计 / 差额 / 确认一次扣款”；唯一商品保持单件、已拥有显示使用/穿戴中。
  2. A03：多枚解锁摘要（5 枚 + “+N 更多”）、“全部收下”“查看成就墙”、关闭热区 44px；结果页触发批量解锁后跳成就墙；单枚仍逐条展示。
  3. U01：H5/浏览器 `unsupported` 已实测；Android 客户端需真机回归 `latest` / `available` 与下载中取消/重试。
  4. QA-B13-01：详情弹层内三种 toast 仍置顶可见；K05 失败重试与 DPR 缓冲、K06 兑换确认层在 4 档下无回归。
  5. 旧件退款：H5 已验证 4 档迁移提示/逐件退款/二次启动/中断重跑/货架商店旧件区清零/头像 r9 重绘；云合并与账本归一在本机单元测试覆盖，联网云同步环境建议再跑一次“本地迁移 + 远端旧档合并”确认不二次退款。新用户不弹提示；老档首次进入才弹“旧件下架，已返还 X 金币”。
  6. 存档仅新增 `companionOutfits.legacyItemRefunds`；题库/内容包、`contentVersion` 与 APK 指针均未改；APK 打包与 `packages.apk` 指针由发布工程师处理。
  7. **QA-215 回归重点**：① 新用户通关历史七上 1–5 课 BOSS 解锁 5 张卡后，伙伴页集卡面板显示 `5/5 已集齐`、不再出现旧赠品名/奖励图标/“赠指定单品”；② 连续冷启动 2 次与访问个人页/伙伴页均无“旧件下架，已返还 0 金币”弹窗；③ 老档首次迁移只弹一次汇总（金币旧件照退、旧赠品记 0），迁移后访问个人页/伙伴页再重载无第二次弹窗、账本不动、不重复退款；④ 375 宽成就批量摘要 6 个 `.summary-item-name` 均 11px、430 为 12.61px 且无溢出。
  8. **H5 最终发布包使用 `xingya-h5-2.1.5-4e7ce01.tar.gz`（commit `4e7ce01`），替代 `df6eba4` 归档及更早的 `328d7df`、`4e05207` 归档。**

## 8. 最终闸门 QA-215 修复与复验

**结论：P1 QA-215-02 fixed；P2 QA-215-01 fixed。** 版本保持 `2.1.5 / 2028`，未新增存档结构，未改动 `legacyItemRefunds` 账本语义。

### 8.1 P1 QA-215-02 · fixed（集卡成套不再发放/展示已下架旧赠品）

- **根因**：`CARD_SET_GIFTS` 仍把 `history:upper/lower`、`geography:upper`、`morality:upper` 映射到 4 件已下架旧赠品；`grantGiftIfMissing` 在 `settleCompanion` / `unlockKnowledgeCards` / `settleCardSetRewards` 中把旧件写回 `owned`；下次冷启动 `applyLegacyWardrobeRefund` 又把旧件移除并生成 0 金币退款/迁移提示，如此反复。`companion.vue` 集卡面板仍展示“赠 + 旧赠品名”。
- **改动（最小范围）**：
  - `src/utils/companion.js`：`grantGiftIfMissing` 增加 `isLegacyWardrobeItem(giftId)` 跳过；`cardSetGiftId` 对旧件返回空；`normalizeCompanionFields` 对 `normalizeCompanionOutfits` 结果统一调用 `stripLegacyWardrobeItems`，读档、`settleCompanion`、`settleCardSetRewards`、`unlockKnowledgeCards` 全链路过滤 `owned`/`layers` 旧件，账本原样保留。
  - `src/utils/legacyWardrobeRefund.js`：新增 `stripLegacyWardrobeItems(outfits)`（只清 `owned`/`layers` 旧件，不动账本与其他字段）；`applyLegacyWardrobeRefund` 的 `migrated` 改为“有新处理旧件（新入账）或清掉旧穿戴层”才为 true，旧版残留但账本已记录的旧赠品静默清掉，不再弹 0 金币提示；`changed` 仍覆盖静默清 ownership，确保落盘清理。
  - `src/App.vue`：将 `refundLegacyWardrobeItems()` 调到整套/立绘退款之前，保证先从原始存档识别旧件并记账，避免后续归一化过滤导致老档漏退。
  - `src/packageQuiz/companion/companion.vue`：删除 `giftName`、`cardSetGiftId`、`itemById` 赠品展示；集卡区副标题改“闯关解锁 · 集齐 5 张成套”，完成态改“已集齐”，不展示 4 件旧赠品名与奖励图标，也未伪造替代商品。
- **单测覆盖（`tests/xingya-2-1-5-gate-fixes.test.js`，5 项）**：
  - 新用户历史七上 5 张卡解锁后 `newlyUnlockedGifts=[]`、`owned` 不含 4 件旧赠品；访问个人页/伙伴页（settle/unlock）后仍不含；模拟 2 次冷启动迁移均 `nochange / migrated=false / refunded=0`。
  - 老档含金币旧件与旧赠品迁移后退 180、旧赠品账本记 0；访问个人页/伙伴页不补发、账本不变；重载 `nochange` 无第二次弹窗。
  - `normalizeCompanionFields` 过滤 `owned`/`layers` 旧件且保留账本；已记账旧赠品残留静默清理 `migrated=false`；`cardSetGiftId` 不返回旧件；`grantGiftIfMissing` 源码含旧件判断。
  - 集卡面板源码不含 4 件旧赠品名/ID、`giftName`、`cardSetGiftId`、“赠指定单品/指定单品”；包含“集齐 5 张成套”“已集齐/未解锁”。
- **浏览器复验（`reports/dev/xingya-2.1.5/verify-qa-215.mjs`，4 档 430×932 / 375×812 × DPR2 / DPR3 各 11/11 步通过、checks 全 true、console error 0、文档无横向溢出）**：
  1. **新用户流程**：种子历史七上第 1–5 课 BOSS 通关 → 进入个人页触发解锁 5 张卡（`history:upper:1–5`）→ 4 档 `owned` 均无 4 件旧赠品、账本 `{}`；伙伴页集卡面板 `历史·七上 5/5 已集齐`，无旧赠品 ID/名称、无奖励图标、无“赠指定单品”；解锁后冷启动 1 次、2 次 `modal.found=false`、`hasLegacyNotice=false`，5 张卡保留。
  2. **老档流程**：种子 coins=500、`owned` 含 `hair-short` + 旧赠品 `hair-buns`/`hat-graduate` + 新件 `hat-paper-boat`、`layers.hair=hair-short`、已完成历史七上 5 张卡；首次启动弹出“旧件下架，已返还 180 金币”，退 `hair-short 180`，旧赠品记 0，最终 coins=**680**、owned=`['hat-paper-boat']`、账本 `{hair-buns:0, hair-short:180, hat-graduate:0}`、hair 层清空、headwear 保留；随后访问个人页、伙伴页均无弹窗、不补发旧赠品、账本不变；再重载 `modal.found=false`、coins 仍 680、账户无二次退款。
- **回归**：4 档 `verify-legacy-refund.mjs` 8/8、`verify-2-1-5.mjs` 9/9、`verify-regression.mjs` 全步骤、`verify-qa-b14.mjs` 3/3 均通过；`tests/xingya-beta8-headwear.test.js` 互斥用例 fixture 从已下架 `hair-wave` 改为新件 `top-robe`，测点不变（普通帽保留非头饰层、潜水盔清 glasses/ear）。

### 8.2 P2 QA-215-01 · fixed（375 宽成就批量摘要名称字号 ≥11px）

- 改动：`src/components/AchievementUnlock.vue` `.summary-item-name` `font-size: 20rpx → 22rpx`，其余字重/行高/单行省略/颜色不变。
- 4 档实测（批量摘要 6 个节点：收藏家、基础扎实、探险家、初出茅庐、渐入佳境、更多）：
  - 375×812（DPR2/DPR3）：全部 **11px**（原 10px）；单行 `nowrap`，行高 14.85px、节点高 14.8px，宽 58px，`scrollWidth==clientWidth`。
  - 430×932（DPR2/DPR3）：全部 **12.61px**（原 11.47px 等比随 rpx 放大），单行，摘要卡 344×460.8px、`scrollWidth==clientWidth`，无溢出/无换行回归。
- 证据：`qa-215-shots/<profile>-achievement-unlock-summary.png`、`qa-215-results.json` → `qa_215_01_summary_item_name`。

### 8.3 命令、测试与归档

- `npm run test:xingya`：**211 tests / 211 pass / 0 fail**（新增 `tests/xingya-2-1-5-gate-fixes.test.js` 5 项）。
- `npm run check-version`：`[check-version] OK`（`2.1.5 / 2028 / contentVersion 2026121503 / 下一版至少 2029`）。
- `npm run build:h5`（干净 HEAD `4e7ce01`）：退出码 0；**25 册 / 12602 题**体检通过；外壳 `3233776e5e5d`、SW `v2.1.5-3233776e`、预缓存 101 assets、102 组 `.gz/.br`。
- 归档（`git status` 干净后构建，构建后还原 `src/static/quiz/manifest.json`）：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.5/xingya-h5-2.1.5-4e7ce01.tar.gz`
  - commit：**`4e7ce01`**；大小：**44,827,321 B**；sha256：**`fe869f5224f56c77c00ed3dc73e87ed870349f201d82041dd4142a0ff6b224cc`**；条目 **2280**（文件 **2206** + 目录 **74**，根 `h5/`）。
  - 替代 `df6eba4` 归档（`xingya-h5-2.1.5-df6eba4.tar.gz`）及更早 `328d7df`、`4e05207` 归档；本地提交未 push、未打包 APK。
