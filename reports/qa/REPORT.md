# space-time-explorer 2.1.5-beta.11 三轮测试审查报告

> 被测对象：`space-time-explorer`（知识问答程序）  
> 指定 commit：`951c6143a58218ab84dc6c5cf671d85562136b06`（源分支 `feat/xingya-beta9`，已显式 checkout，未使用分支 tip）  
> 测试日期：2026-12-20（Asia/Shanghai）  
> 测试角色：测试工程师（QA）  
> 交付位置：`reports/qa/`

---

## 0. 结论摘要

| 轮次 | 结论 | 测试数 | 断言数 | 失败测试 / 断言 | 未预期 consoleErrors | 未预期 failedResponses | pageErrors | failedRequests |
|---|---|---|---:|---:|---:|---:|---:|---:|
| 第一轮 冒烟与升级 | **基本通过（版本一致性 2 项 P1）**：功能冒烟与 beta.10 旧档升级全部通过；构建版本号与任务口径不符 | 13 | 83 | 1 / 2 | 0 | 0 | 0 | 0 |
| 第二轮 功能深度 | **通过**：118 件服饰、商店、组合、潜水盔、mor-007、100 件藏品实时 3D 与回退全部通过 | 10 | 630 | 0 / 0 | 0 | 0 | 0 | 0 |
| 第三轮 边界与对抗 | **通过（1 项 P3 离线观察）**：离线/弱网/6 种 GLB 故障/快速切换/隐藏返回/6 轮进出/4 档视口均通过 | 11 | 183 | 0 / 0 | 0 | 0 | 0 | 0 |
| **合计** | **功能无阻断缺陷；发版版本元数据不匹配为 P1；离线冷开图位空白为 P3** | **34** | **896** | **1 / 2** | **0** | **0** | **0** | **0** |

- 缺陷分级统计：**P0 = 0，P1 = 2，P2 = 0，P3 = 1**。
- 故障注入产生的可解释错误单独归集：consoleErrors **22**、failedResponses **21**、failedRequests **3**（详见第 6 节），未计入“未预期错误”。
- 仓库单测：`npm run test:xingya` → **135 tests / 135 pass / 0 fail**。
- 限制：**无 Android 设备/模拟器，APK 未打包，APK 安装与 beta.10→beta.11 覆盖升级未验证**；本轮所有功能结论来自 commit `951c614` 现场构建的生产 H5 等价功能验证，不代表真机通过。
- 本地服务地址（测试期间运行）：`http://127.0.0.1:8970/`（静态根 `dist/build/h5`，由 `scripts/serve-site.cjs` 提供；`http://127.0.0.1:8970/version.json` 可查看外壳清单）。
- 未修改业务代码、未 push、未打包、未修改版本号；工作区仅新增 `reports/qa/`（`git status` 仅 `?? reports/qa/`），当前分支 `qa/beta11-951c614` 指向指定 commit。

---

## 1. 环境、版本与构建

| 项目 | 实际值 |
|---|---|
| 仓库 / commit | `space-time-explorer` / `951c6143a58218ab84dc6c5cf671d85562136b06`（`feat(xingya): 补入藏品改配饰 B3 12 件`） |
| 本地分支 | `qa/beta11-951c614`（基于指定 commit，非 detached HEAD） |
| Node / npm | Node `v22.23.4`、npm `10.9.9` |
| 浏览器 | `/opt/google/chrome/chrome`（Chrome 157）；Playwright 无头 + 桌面 Chrome 标签页预览 |
| 屏幕/设备模拟 | 375×812、430×932，DPR 2/3，`isMobile` + `hasTouch` |
| Android 工具 | `adb` / `emulator` 均不存在（`adb/emulator not found`） |
| 生产 H5 构建 | `npm run build:h5` 成功；`dist/build/h5`；SW 缓存名 `shikong-yinji-v2.1.5-beta.4-8bd802cc`，预缓存 100 个 assets，25 册 |
| 本地服务 | `PORT=8970 SITE_ROOT=dist/build/h5 node scripts/serve-site.cjs` → `http://127.0.0.1:8970/` |

### 版本口径核对（重要）

任务口径为 **`2.1.5-beta.11 / 2024`**，但指定 commit 实际字段为：

| 位置 | 实际值 | 期望（任务口径） |
|---|---|---|
| `package.json` version | `2.1.5-beta.4` | `2.1.5-beta.11` |
| `src/manifest.json` versionName / versionCode | `2.1.5-beta.4` / `2018` | `2.1.5-beta.11` / `2024` |
| `android/app/build.gradle` versionName / versionCode | `2.1.5-beta.4` / `2018` | `2.1.5-beta.11` / `2024` |
| 个人页 → 高级设置 → 关于（运行时 UI） | `v2.1.5-beta.4` | `v2.1.5-beta.11` |
| 构建产物 `sw.js` VERSION | `v2.1.5-beta.4-8bd802cc` | 对应 beta.11 |
| `updates/version.json` | `apkVersionName: 2.1.4` / `apkVersion: 2014` | `2.1.5-beta.11` / `2024` |
| `npm run check-version` | **EXIT=1**（3 条校验失败） | 通过 |

说明：按要求未修改版本号、未打包 APK；以上差异作为缺陷 `DEF-01` / `DEF-02` 上报。

### 执行命令与原始输出摘要

```text
git fetch origin feat/xingya-beta9
git checkout -b qa/beta11-951c614 951c6143a58218ab84dc6c5cf671d85562136b06
npm ci --no-audit --no-fund
npm run test:xingya        # # tests 135 / # pass 135 / # fail 0（duration_ms 3651.5）
npm run build:h5           # [attach-pwa] ✓ sw.js 缓存名 v2.0.0 → v2.1.5-beta.4-8bd802cc，预缓存 100 个 assets
                            # [attach-pwa] + version.json (8bd802cc05f7, 25 册)
npm run check-version      # EXIT=1（package version 不是 MAJOR.MINOR.PATCH；updates versionName 2.1.4 不一致；
                            #           updates versionCode 2014 与 manifest 2018 不一致）
PORT=8970 SITE_ROOT=dist/build/h5 node scripts/serve-site.cjs
node reports/qa/scripts/round1.mjs
node reports/qa/scripts/round2-core.mjs
node reports/qa/scripts/round2-collection.mjs
node reports/qa/scripts/round3-core.mjs
node reports/qa/scripts/round3-net.mjs
node reports/qa/scripts/round3-edge.mjs
```

> 构建会改写 `src/static/quiz/manifest.json`，每次构建后已 `git checkout --` 还原，业务源码保持干净。测试脚本、数据与日志全部在 `reports/qa/`。

---

## 2. 第一轮：冒烟与升级

脚本：`reports/qa/scripts/round1.mjs` → `data/round1.json` / `logs/round1.log`  
环境：375×812 DPR2（主流程）与 430×932 DPR2（旧档升级）；生产 H5 地址 `http://127.0.0.1:8970/`。

**结论：功能冒烟与旧档升级通过；版本一致性 2 条断言失败对应 DEF-01/DEF-02（P1）。**

| 编号 | 检查项 | 结果 | 关键实测 |
|---|---|---|---|
| R1-A1 | 全新安装冷启首页 | PASS | 360ms 首屏可见；继续 CTA、今日任务四格、每日一题、伙伴入口、知识图鉴均渲染；无 console/网络错误 |
| R1-A2 | 首页→每日一题完整 10 题并结算 | PASS | 10/10 作答，进入结果页；`totalAnswered 0→10`，`totalCorrect=2`，金币 `0→104`，经验 `0→85`；结果截图 `round1/02-quiz-result.png` |
| R1-A3 | 伙伴页实时 3D | PASS | 首页入口进入；hero canvas 1 个（另 1 个小头像/预览 canvas，共 2）；`__xingya3d.active=2`，基础网格 29；14 行装扮货架；无占位残留 |
| R1-A4 | 未拥有「云纹研学衣」试穿 | PASS | 试穿条“试穿 1 件 · 合计 190 金币”；look.top→`b7-coat-cloud`；试穿不写 owned/layers；清空后 look 恢复、结算条消失 |
| R1-A5 | 金币商店与购买落盘 | PASS | 商店含伙伴单品；身体件显示 190+购买；头面件显示成就待定；购买扣款 `1000→810`，入库并立即穿戴 top |
| R1-A6 | 收藏列表/详情常开实时 3D | PASS | 首学科默认 9 格；列表 0 canvas；详情无“实时 3D”开关；自动出实时 3D（单 canvas，静态图隐藏）；关闭后 canvas/slot=0，WebGL `created=1,lost=1` |
| R1-A7 | 关闭页面重启持久化 | PASS | 同上下文新开页面：金币 810、已购件在 owned、top 保持、累计答题≥10、收藏 his-001/his-005、残片 12 全部保留 |
| R1-C1 | 版本与发布一致性 | **FAIL（2 断言）** | 页面关于 `v2.1.5-beta.4`；源码/清单 `2.1.5-beta.4 / 2018`；updates `2.1.4 / 2014` → 见 DEF-01/02 |
| R1-B1 | beta.10 旧档首次打开本版 | PASS | 金币 1234、Lv.5/exp430、累计 88/70 保留；**37 件旧 owned 全部保留**；19 个外观 layers 字段全部保留；收藏 6 件 + 残片 23 保留；5 项成就 + 关卡进度保留；beta.11 新增 106 件未自动拥有 |
| R1-B2 | 旧档外观 3D 渲染 | PASS | look 与旧档一致：top-robe / b7-bottom-star-shorts / b7-shoe-orbit-runner / cw2-clip-molecule / b6-glass-bolt / hairColor hc-ink 等；对应 GLB 子对象网格 >0 |
| R1-B3 | 旧档下新件状态与 mor-007 | PASS | B3 头饰/头面帽=成就待定；身体上衣=190 金币；mor-007 货架 0 命中；新增 106 件 owned=0 |
| R1-B4 | 旧档二次启动（IndexedDB） | PASS | reload 后旧 owned/外观/残片/成就仍在；收藏列表显示已拥有；藏品详情自动实时 3D；关闭后 `created=lost` |
| R1-C2 | Android 可用性 | PASS（说明项） | `adb/emulator not found`；**APK 安装/覆盖升级未验证**，仅 H5 等价功能验证 |

**旧存档构造（beta.10 形态）**：包含旧头饰/配饰/头面/发色/身体 37 件 owned；`layers` 含 hair/hairColor/headwear/hairClip/ear/mouth/glasses/mask/iris/top/bottom/shoes/back/tool 等 19 字段；`companionCollection.owned` 6 件、`fragments=23`、`exclusive={'his-002':2}`；`game.achievements=['first_blood','answer_30','correct_30','combo_5','review_50']`、`unlockedLevels` 与 `levelProgress['1-1']`。旧档通过旧版 localStorage 后端注入首启，应用正常导入 IndexedDB 并在二次启动保持。

关键截图：`screenshots/round1/01-home-coldstart.png`、`02-quiz-result.png`、`03-companion-3d.png`、`04-companion-tryon.png`、`05-shop.png`、`06-collection-detail-live.png`、`08-beta10-upgrade-home.png`、`09-beta10-upgrade-companion.png`、`10-beta10-upgrade-shelf.png`、`11-beta10-upgrade-collection-live.png`。

---

## 3. 第二轮：功能深度

脚本：`round2-core.mjs`（`data/round2-core.json`）+ `round2-collection.mjs`（`data/round2-collection.json`）  
**结论：10 项测试 / 630 断言全部通过；未预期 consoleErrors=0、failedResponses=0、pageErrors=0。**

### 3.1 118 件新服饰覆盖与抽样试穿（R2-S1 / R2-T1）

- 运行时逐件核对（不是只看源码常量）：
  - 新增 118 件 = 藏品改配饰 82（B2 12 + B3 12 + B4–B8 58）+ 头面 18 + 身体足部 18。
  - 伙伴页货架：**117/118 命中**，且全部落在正确槽位行；唯一排除 `cw4-clip-flag`（mor-007）；可见新件状态标签全部正确（成就待定 / 金币价）。货架 14 行：发色 8、头饰 34、发夹 46（已排除 mor-007）、耳饰 8、眼镜 15、面具 9、虹膜 2、上衣 13、下衣 8、鞋 8、背饰 23、手持 20、徽章 6、背景 5。
  - 商店：共 248 行；**117/118 新件在售**，mor-007 不在 DOM；99 件可见成就待定件按钮均为「成就待定」，18 件身体/足部件按钮均为「购买」且价格与数据一致（成就待定件有价时展示价格但仍不可买）。
- 逐槽位抽样 **31 件**试穿（覆盖头饰 4、发夹 6、耳饰 3、面具 2、背饰 4、手持 4、眼镜 2、上衣 2、下衣 2、鞋 2）：
  - 31/31 全部通过：初始状态正确 → 点击出现试穿条（1 件/合计价）→ 芯片变“试穿中 · …” → look 槽位切换 → 3D 子对象挂载且网格 >0（上衣 6 件走 coat UV，基底重绘，子对象网格为 0 属设计预期；下衣/鞋为独立 GLB，网格 16–44）→ 不写 owned/layers → 清空后 look 恢复。
  - 31 张逐件截图：`screenshots/round2/tryon-<id>.jpg`。

### 3.2 商店购买（R2-SH1）

- 预置金币 10000，UI 逐件购买身体足部 **18/18 全部成功**：总价 **3730**，余额 `10000→6270`；18 件全部入库且每次购买立即穿戴到对应槽位。
- 100 件成就待定件：99 件可见 + mor-007 隐藏；99 件按钮全为「成就待定」；抽样 10 件跨槽位点击后金币/owned 均不变。
- API 侧交叉验证：单件买待定返回 `{ok:false, reason:'locked'}`；批量买（待定+可购件）整单拒绝、不扣款、可购件也不入库；`cw4-clip-flag` 购买与强制 owned 穿戴均返回 `locked`。
- 商店截图：`screenshots/round2/02-shop-overview.jpg`、`03-shop-body-before.jpg`、`04-shop-body-after.jpg`。

### 3.3 发色、配饰组合、面具与潜水盔（R2-C1）

- 发色：蜜金 `hc-honey` → 头发可见；墨黑 `hc-ink` 切回生效。
- 7 槽位组合：灰羽头饰 + 甲骨发夹 + 蜂巢六边镜 + 星澜虹膜 + 橙红扇贝耳坠 + 种子小背袋 + 木法槌握具；look 与 7 个 3D 子对象全部可见、网格 5–22。截图 `06-combo-7slots.jpg`。
- `cw3-mask-scale`（珠光鱼鳞侧颊面饰）：清空眼镜（R1），与发夹、虹膜共存，面饰 GLB 挂载（`07-mask-scale-coexist.jpg`）。
- `b6-mask-fox`（赤狐半脸面具）：存档仍保留 `hairClip='cw3-clip-oracle'`，渲染层隐藏发夹，面具 GLB 挂载（`08-mask-fox-hides-clip.jpg`）。
- 潜水盔 `helm-diver`：清空 `hairClip/glasses/ear/mask` 四个槽位，对应 3D 子对象不再渲染；`iris` **保留且透过面罩可见**（实际观察，与开发清件范围一致）；背饰/手持不受影响；owned 不减；发色 `hc-ink` 字段保留但头发渲染隐藏（`hairHidden=true, hairVisible=false`）（`09-diver-helm-clears.jpg`）。
- 换戴小纸船航海帽：头发恢复显示；被清空 4 槽不自动恢复；虹膜保持（`10-after-diver-cap.jpg`）。
- 透明镜片 `ah1-glass-hex` + 星澜虹膜共存，两个 3D 子对象均可见（`11-glass-iris-coexist.jpg`）。

### 3.4 100 件收藏列表与详情（R2-K1 ~ K6）

| 编号 | 检查项 | 结果 | 关键实测 |
|---|---|---|---|
| R2-K1 | 100 件列表展开/滚动/懒加载 | PASS | 首屏 9 格、5 学科；DOM 展开后 100 格名称唯一且与数据源一致；100/100 已收集；列表 0 canvas、0 GLB 请求；**懒加载**：顶部仅渲染 25 张 → 滚到 25%/50%/75%/100% 时 50/70/90/100 张，破图 0 |
| R2-K2 | 未拥有详情锁定态 | PASS | `is-locked`、名称“未发现”、编号 `NO. ??????`、说明文案正确；无实时 3D 槽位、0 canvas、0 WebGL 上下文、0 GLB 请求 |
| R2-K3 | GLB 500 回退 | PASS | 命中注入路由；500 后自动回退（liveReady=false、canvas=0、上下文 created=lost=1）；静态 768 图自然宽 768、名称正确、无开关 |
| R2-K4 | GLB 超时回退 | PASS | 4s 超时窗口内回退，实测点击到回退 **4685ms**；回退后静态 768 完整、上下文平衡；注入 1 条 `net::ERR_ABORTED` 已归集 |
| R2-K5 | 慢加载静态占位→就绪 | PASS | 加载中静态图显示、canvas≤1、无开关；就绪后静态图隐藏、单 canvas；关闭后上下文平衡 |
| R2-K6 | **100 件详情逐件打开** | PASS | **100/100** 打开即自动实时 3D；平均就绪 **767ms**、最大 **901ms**；每件单 canvas、无开关、就绪后静态图隐藏、关闭后 canvas/slot=0 且 `created==lost`；无 console error / 无失败响应 |

关键截图：`round2/collection/01-list-bottom.jpg`、`02-unowned-detail.jpg`、`03-glb-500-fallback.jpg`、`04-glb-timeout-placeholder.jpg`、`05-glb-timeout-fallback.jpg`、`06-static-placeholder.jpg`、`07-live-ready.jpg`，以及各学科代表 `detail-<subject>-<id>.jpg`、`08-detail-50-live.jpg`。

### 已知未修复项（实时 3D 阴影）——实际观察，不计本轮新缺陷

- 源码观察：`src/packageQuiz/collection/collection-live-viewer.js:226` 明确 `renderer.shadowMap.enabled = false`；画面中卡片底部为 CSS 静态投影 `.cd-ground-shadow`，实时 3D 模型无实时投影/受影。
- 说明：按任务约定，dev 正在另一条提交补实时 3D 阴影，**beta.11 本身不含该补丁**；本轮仅记录实际观察，未将其计入缺陷清单或失败断言。

---

## 4. 第三轮：边界与对抗

脚本：`round3-core.mjs`（43 断言）+ `round3-net.mjs`（10 断言）+ `round3-edge.mjs`（130 断言）  
**结论：11 项测试 / 183 断言全部通过；未预期 consoleErrors=0、failedResponses=0、failedRequests=0、pageErrors=0。**

### 4.1 离线 / 弱网（R3-OFF1 / R3-OFF2 / R3-NET1）

- **断网重开（PWA 外壳）**：SW 已激活并接管（缓存 `shikong-yinji-v2.1.5-beta.4-8bd802cc`）；`setOffline(true)` 后 reload：未抛导航错误，首页完整渲染，IndexedDB 存档可读（100 件收藏 + 残片 111）。仅 3 个非关键配置（`companion-style.json`、`companion-theme-map.json`、`chapter-extra.json`）返回 504 Offline，降级正常。截图 `round3/01-offline-reload-home.jpg`。
- **断网打开未缓存 GLB 详情**：GLB 回退逻辑生效（canvas 释放、`created=lost=1`），详情名称/稀有度/编号/介绍/按钮正常，无白屏；但**静态 768 图与 placeholder 也未缓存**（SW 返回 504），图位空白 → 记为 **DEF-03（P3）**，截图 `round3/02-offline-glb-fallback.jpg`。该段共 16 条 504 已归集为预期。
- **恢复联网**：重开同一藏品自动实时 3D（单 canvas、静态图隐藏），关闭后上下文平衡；再次断网重开时，因 GLB 已进 Cache Storage，**直接由缓存 GLB 出实时 3D**（`warmMode=live-from-cache`，0 新增 504），关闭后 `created=lost`。截图 `round3/03-online-recovery-live.jpg`、`03b-offline-warm-reopen.jpg`。
- **弱网（CDP 延迟 400ms / 下行 400KB/s）**：冷启首页 load **1665ms** 且内容完整；收藏详情 450ms 时静态 768 图已显示、canvas≤1、无开关；最终实时 3D 就绪（点击到就绪 6342ms，GLB 未触发 4s 超时回退），单 canvas、静态图隐藏；关闭后 `created=lost=1`。截图 `round3/05-weaknet-home.jpg`、`06-weaknet-detail-placeholder.jpg`、`07-weaknet-detail-final.jpg`。

### 4.2 快速连续切换 / 隐藏返回 / 反复进出（R3-RAPID1 / R3-HIDE1 / R3-LEAK1）

- **快速开/关与切换 8 件**（每件打开后 65ms 内关闭，混用“知道了”和点遮罩）：8/8 命中，结束后详情=0、canvas=0、slot=0，WebGL `created=10,lost=10`；期间无 console error / pageerror。
- **同一藏品连续开/关 6 次**：结束后 `created=16,lost=16`；随后正常打开仍能实时 3D（单 canvas），关闭后 `17/17` 平衡。
- **页面隐藏/返回**：详情实时 3D 就绪（`created=18,lost=17`）后 `history.back()` 触发 onHide：详情关闭、canvas/slot=0、上下文释放（`18/18`），路由回首页；`history.forward()` 返回收藏页重开同一藏品可再次实时 3D（`19/18`），关闭后 `19/19`。
- **反复进出伙伴页 + 试穿 6 轮**：6/6 轮 3D 就绪、试穿条出现、look 切到 `b7-coat-cloud`、返回首页正常。WebGL 上下文 `created` 从第 1 轮到第 6 轮恒为 **2**（第 4 轮场景池回收一次，`lost=1`），第 2→6 轮返回后 `created` 增量 **0**；活跃场景 ≤2（第 4 轮后回落到 1）；返回首页 DOM canvas 1；JS 堆第 2→6 轮变化 **-5.94MB**（97–135MB 区间波动，无单调增长）；DOM 节点 312→310；无 console error / pageerror。**无明显内存/上下文泄漏迹象**。

### 4.3 多视口版式（R3-V-*，375/430 × DPR2/3）

四档全部 PASS：首页、伙伴页、试穿条、商店、收藏详情横向溢出均为 **0px**。

| 视口 | 首页/伙伴/商店/收藏 溢出 | 3D 舞台 canvas | 试穿条 rect | 详情卡 rect | 详情 canvas |
|---|---|---|---|---|---|
| 375×812 DPR2 | 0 / 0 / 0 / 0 | 327×327 @ (24,164) | 343×60 底 800（视口 812） | 298×536 @ (39,138) | 110×123 |
| 375×812 DPR3 | 0 / 0 / 0 / 0 | 327×327 | 343×60 | 298×536 | 110×123 |
| 430×932 DPR2 | 0 / 0 / 0 / 0 | 327×327 @ (52,206) | 398×60 底 920（视口 932） | 342×615 @ (44,159) | 126×141 |
| 430×932 DPR3 | 0 / 0 / 0 / 0 | 327×327 | 398×60 | 342×615 | 126×141 |

- 375×812 DPR3 额外验证 100 格长列表：展开 100 格、宽度 375 无溢出；滚动 1/3、2/3、底部时图片渲染数 **30 → 60 → 85 → 100**，破图 0。
- 每档均验证：详情单 canvas、无开关、关闭后 `created==lost`；商店关闭按钮热区 ≥24px 且完整在视口内；收藏网格 ≥3 列且每格宽度 ≥60px。
- 截图 21 张：`screenshots/round3/<视口>-01-home.jpg` … `-05-collection-detail.jpg`，以及 `375x812-dpr3-06-list-bottom.jpg`。

### 4.4 对抗性 GLB 故障 6 种（R3-F1，SW 阻断以命中路由）

| 故障 | 藏品 | 路由命中 | 回退耗时 | 静态 768 图 | 上下文 | 预期注入错误 |
|---|---|---|---:|---|---|---|
| HTTP 500 | his-006 兵马俑残片 | 1 | 703ms | naturalWidth 768 | 1/1 平衡 | console 1 + response 500 |
| 超时（延迟 6.5s，>4s 超时） | his-007 丝绸卷 | 1 | **4600ms** | 768 | 2/2 平衡 | failedRequest `ERR_ABORTED` 1 |
| 200 但内容畸形 | his-008 青花瓷片 | 1 | 562ms | 768 | 3/3 平衡 | 无 |
| 请求中断 abort | his-009 指南针 | 1 | 1099ms | 768 | 4/4 平衡 | console 1 + failedRequest 1 |
| 200 空响应体 | his-010 老式电话机 | 1 | 576ms | 768 | 5/5 平衡 | 无 |
| 204 No Content | his-011 青铜鼎 | 1 | 684ms | 768 | 6/6 平衡 | 无 |

全部 6 种故障：自动回退静态图（无白屏）、名称正确、无开关、每次关闭后 `canvas=0` 且上下文平衡；序列结束 `created=lost=6`、canvas=0、DOM 无残留。截图 `round3/fault-500-his-006.jpg`、`fault-timeout-his-007.jpg`、`fault-malformed-his-008.jpg`。

---

## 5. 缺陷清单（P0–P3）

完整机器可读清单：`reports/qa/defects.json`、`reports/qa/defects.csv`。

### 分级统计

| 级别 | 数量 | 编号 |
|---|---:|---|
| P0 阻断/崩溃 | 0 | — |
| P1 严重/发版阻断 | 2 | DEF-01、DEF-02 |
| P2 一般功能 | 0 | — |
| P3 轻微/边界体验 | 1 | DEF-03 |

### DEF-01（P1）被测 commit 版本仍为 2.1.5-beta.4 / 2018，与 beta.11 / 2024 口径不一致

- **复现步骤**：
  1. `git checkout 951c6143a58218ab84dc6c5cf671d85562136b06`
  2. 查看 `package.json`、`src/manifest.json`、`android/app/build.gradle`
  3. `npm run build:h5` 后查看 `dist/build/h5/sw.js` 的 `VERSION`
  4. 打开生产 H5 → 个人页 → 高级设置 → 关于
- **预期**：统一为 `2.1.5-beta.11` / versionCode `2024`
- **实际**：`package.json=2.1.5-beta.4`；manifest/gradle=`2.1.5-beta.4` / `2018`；关于页 `v2.1.5-beta.4`；SW `v2.1.5-beta.4-8bd802cc`
- **证据**：`data/round1.json`（R1-C1，2 条失败断言）、`logs/round1.log`、`screenshots/round1/00-profile-about.png`
- **影响**：与 beta.10 的 versionCode（同为 2018）无法区分，Android 覆盖升级与发版识别失效；灰度/统计/验收口径不一致。

### DEF-02（P1）updates/version.json 仍指向 2.1.4 / 2014，`check-version` 失败

- **复现步骤**：`cat updates/version.json`；`npm run check-version`
- **预期**：updates 清单与当前版本一致（2.1.5-beta.11 / 2024），校验通过
- **实际**：`apkVersion=2014`、`apkVersionName=2.1.4`、`apk.url=apk/spacetime-2.1.4-2014.apk`；`npm run check-version` 退出码 **1**，报 3 条失败（version 非 MAJOR.MINOR.PATCH；versionName 2.1.4≠2.1.5-beta.4；versionCode 2014≠2018）
- **证据**：`data/round1.json`（R1-C1）、`logs/round1.log`、命令原始输出（EXIT=1）
- **影响**：客户端更新检查拿到旧清单，不会向 beta.10/旧版推送 beta.11；发版校验失效，存在误发旧包风险。

### DEF-03（P3）断网首次打开未浏览过的藏品详情，图位空白

- **复现步骤**：全新上下文 → 联网打开应用并拥有 his-004（半两钱），不要在线打开该详情 → 断网 → 进入旅途收藏打开「半两钱」详情
- **预期**：GLB 不可用时至少显示可用静态占位图
- **实际**：GLB 回退逻辑生效（canvas 释放、`created=lost=1`），名称/稀有度/编号/介绍/“知道了”正常；但 `detail-768/his-004.webp`、`collect/his-004.webp`、`collect/placeholder.webp` 均未预缓存，离线被 SW 返回 504（该段共 16 条 504），图片 naturalWidth=0，图位空白。在线看过一次后 GLB 入 Cache Storage，断网重开可直接出实时 3D。
- **证据**：`data/round3-core.json`（R3-OFF2：`coldOfflineBlankArt=true`、`warmMode=live-from-cache`）、`logs/round3-core.log`、`screenshots/round3/02-offline-glb-fallback.jpg`、`03b-offline-warm-reopen.jpg`
- **影响**：仅离线且从未浏览过的藏品详情卡无图，文字信息与交互不受影响；首次在线查看后恢复。

---

## 6. 统计口径与注入错误归集

### 6.1 分轮统计（未预期错误）

| 脚本 | 轮次 | 测试 | 断言 | 失败测试 | 失败断言 | consoleErrors | failedResponses | pageErrors | failedRequests |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| round1 | 一 | 13 | 83 | 1 | 2 | 0 | 0 | 0 | 0 |
| round2-core | 二 | 4 | 85 | 0 | 0 | 0 | 0 | 0 | 0 |
| round2-collection | 二 | 6 | 545 | 0 | 0 | 0 | 0 | 0 | 0 |
| round3-core | 三 | 5 | 43 | 0 | 0 | 0 | 0 | 0 | 0 |
| round3-net | 三 | 1 | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| round3-edge | 三 | 5 | 130 | 0 | 0 | 0 | 0 | 0 | 0 |
| **合计** | | **34** | **896** | **1** | **2** | **0** | **0** | **0** | **0** |

- 唯一失败测试为第一轮 R1-C1（版本一致性），2 条失败断言对应 DEF-01、DEF-02；其余 33 项测试、894 条断言全部通过。

### 6.2 故障注入产生的预期错误（未计入上面的“未预期”列）

| 轮次 | 场景 | consoleErrors | failedResponses | failedRequests |
|---|---|---:|---:|---:|
| 二 | R2-K3 GLB 500 | 1 | 1（500） | 0 |
| 二 | R2-K4 GLB 超时 | 0 | 0 | 1（ERR_ABORTED） |
| 三 | R3-OFF1 断网 reload（3 个配置 JSON 504） | 3 | 3 | 0 |
| 三 | R3-OFF2 断网冷开详情（16 个静态/GLB 504） | 16 | 16 | 0 |
| 三 | R3-F1 500 故障 | 1 | 1 | 0 |
| 三 | R3-F1 超时故障 | 0 | 0 | 1 |
| 三 | R3-F1 abort 故障 | 1 | 0 | 1 |
| **合计** | | **22** | **21** | **3** |

含注入后的原始错误总量：consoleErrors 22、failedResponses 21、failedRequests 3、pageErrors 0。所有注入错误均已逐条记录在对应检查项的 `expectedInjected` 字段中（见 `data/*.json`），没有未解释的错误。

---

## 7. 已知未修复项与其它实际观察

1. **实时 3D 无阴影（已知未修复，不计新缺陷）**：`collection-live-viewer.js:226` `renderer.shadowMap.enabled = false`；卡片底部仅 CSS 静态投影；beta.11 不含 dev 另一条提交的阴影补丁。
2. **潜水盔清件范围**：清空发夹/眼镜/耳饰/面具 4 槽；虹膜 `b6-iris-galaxy` 保留并透过面罩渲染；发色字段保留、头发渲染隐藏；背饰/手持不受影响；被清配件换帽后不自动恢复。
3. **首次启动“关于”页题库显示“待同步”**：全新上下文未答题前 `ste_quiz_manifest_v1` 尚未落盘，源码注释声明为首启正常态；完成每日一题后题库可正常加载。
4. **离线首页 3 个非关键配置 504**：`companion-style.json`、`companion-theme-map.json`、`chapter-extra.json` 离线取不到，首页与核心流程正常降级。
5. **上衣 3D 表现**：`b7-coat-cloud` / `b7-coat-sun` 走 coat UV 基底重绘，`wearables` 子对象 `meshes=0` 属设计预期；look 与试穿/购买状态正确。
6. **场景池行为**：伙伴页首次创建 2 个 WebGL 上下文（hero + 小头像/预览）；反复进出时第 4 轮回收 1 个（`lost=1`），此后稳定复用，未见持续增长。
7. **弱网详情就绪耗时**：400ms/400KB/s 下点击到实时 3D 就绪 6342ms（占位图全程可见、无卡死），仍低于/绕过了 4s GLB 超时回退判定（最终 ready=true）。

---

## 8. 交付物索引

| 交付物 | 路径 |
|---|---|
| 本报告 | `reports/qa/REPORT.md` |
| 缺陷清单 JSON | `reports/qa/defects.json` |
| 缺陷清单 CSV | `reports/qa/defects.csv` |
| 截图目录（99 张） | `reports/qa/screenshots/`（`round1/` 12 张、`round2/` 42 张、`round2/collection/` 13 张、`round3/` 32 张） |
| 原始结果 JSON | `reports/qa/data/round1.json`、`round2-core.json`、`round2-collection.json`、`round3-core.json`、`round3-net.json`、`round3-edge.json`、`new-items.json`、`collectibles.json` |
| 执行日志摘要 | `reports/qa/logs/round1.log`、`round2-core.log`、`round2-collection.log`、`round3-core.log`、`round3-net.log`、`round3-edge.log` |
| 可复跑脚本 | `reports/qa/scripts/lib.mjs`、`round1.mjs`、`round2-core.mjs`、`round2-collection.mjs`、`round3-core.mjs`、`round3-net.mjs`、`round3-edge.mjs` |

### 复跑方式

```bash
# 依赖已安装、生产 H5 已构建；若服务未运行：
PORT=8970 SITE_ROOT=dist/build/h5 node scripts/serve-site.cjs
# 另开终端：
node reports/qa/scripts/round1.mjs
node reports/qa/scripts/round2-core.mjs
node reports/qa/scripts/round2-collection.mjs
node reports/qa/scripts/round3-core.mjs
node reports/qa/scripts/round3-net.mjs
node reports/qa/scripts/round3-edge.mjs
```

> 复跑注意：`round2-collection.mjs` / `round3-net.mjs` / `round3-edge.mjs` 的故障/限速注入使用 `serviceWorkers: 'block'` 的独立上下文，属测试手段，不改动应用代码与构建产物。脚本对每个浏览器上下文重新注入存档，不污染真实数据。

---

## 9. 声明与边界

- 本轮严格只测 commit `951c6143a58218ab84dc6c5cf671d85562136b06` 现场构建的生产 H5，未测试分支后续/其它提交，未使用预打包产物。
- 无 Android 设备/模拟器：**未验证 APK 构建、安装、beta.10→beta.11 覆盖升级、真机 GPU/内存表现**；H5 上以 Chrome 157 + SwiftShader 验证功能等价性，真机结论需在设备可用后补测。
- 未修改业务代码、未 push、未打包、未改版本号；所有测试脚本与产物均在 `reports/qa/`。
- 服务地址 `http://127.0.0.1:8970/` 为本次本地验证服务；交付给团队助理汇总时请以本报告与 `reports/qa/` 目录为准。
