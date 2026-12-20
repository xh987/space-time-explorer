# 星芽 2.1.6 / 2029 补丁复验报告（初始形象 · 表情 · 收藏预览 · 试穿页浮窗）

- **被测对象**：space-time-explorer，显式 checkout commit `c19831bf94daa9badae6d61984df418406a5e034`（`fix(xingya): 试穿页滚动保留浮动小预览并避让底部 dock`，本地新建分支 `qa/2.1.6-c19831b`，非 tip）
- **H5 归档**：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.6/xingya-h5-2.1.6-c19831b.tar.gz`
- **环境**：Linux / Node v22.23.4 / Playwright + `/opt/google/chrome/chrome` headless SwiftShader / 静态服 `http://127.0.0.1:8977/`（`PORT=8977 SITE_ROOT=/tmp/216-h5/h5 node scripts/serve-site.cjs`）
- **验证日期**：2026-12-20（Asia/Shanghai）
- **约束**：不改业务代码、不 push、不打包 APK；环境无 adb，APK 未打包/未真机安装，结论基于该 commit 生产 H5 归档的等价验证。

## 0. 最终结论（置顶）

> ## ✅ **2.1.6 可打包装机**
>
> | 级别 | 本轮新增 | 上轮遗留（回归状态） | 当前未关闭 |
> |---|---|---|---|
> | P0 | 0 | — | **0** |
> | P1 | 0 | QA-215-02 → 回归保持已修复 | **0** |
> | P2 | 0 | QA-215-01 → 回归保持已修复 | **0** |
> | P3 | 0（1 条既有观察 OBS-216-01，2.1.5 引入、2.1.6 未改代码，不阻断） | — | 1（不阻断） |
>
> - **归档与版本核对全部一致**：44,799,815 B、sha256 `71b45d36…f42c`、2,286 条目（2,212 普通文件 + 74 目录）、全部位于根 `h5/`；版本四处 `2.1.6 / 2029`、`contentVersion 2026121503`、`check-version OK`、单测 **222/222**。
> - **场景①初始形象**：新档首次进入伙伴页/答题页 `owned=[]`、19 个 layers 槽全空，立绘 `look={mood:"happy"}`、罗盘 `compass=false`、`wearables` 子节点 0、口型仅 calm/happy/surprise；无 `history-robe` 绿外套/胸前徽章/非初始裤鞋；与 2.1.5 修复前对照截图相比上半屏绿色外套像素占比 **4.51% → 0.37%**（新档/老档均 0.37%，残留为界面底绿）。老档带「历史 5 件默认拥有」+ 穿 `history-robe`：迁移后清全部历史穿戴层、库存 5 件保留、无弹窗、重载持久；混合老档（历史 5 件 + 付费 `b7-coat-cloud`/`b7-bottom-wide-denim` + 成就 `ah1-clip-music`）清历史层、保留全部付费/成就层与 8 件 owned；含 `history-badge` 的合规买家不误清；r9 假快照被 `r10-2.1.6-initial-look` 重绘（伙伴页/答题页 DOM 均无旧图）。四档 430/375×DPR2/DPR3 全过。
> - **场景②表情**：选择器仅「平静/开心/惊讶」3 项、无「思考」，3D 口型节点仅 `mouth-calm/mouth-happy/mouth-surprise`；点三态分别 `expression=calm/happy/surprise` 且仅对应口型可见，再点取消回退 mood；旧档 5 个旧值 `think/thinking/sad/low/down` 全部回退「平静」（`expression=calm`、仅 `mouth-calm`），0 报错；旧心情值 30（旧「思考」档）回退 calm、快照签名 `r10-2.1.6-initial-look|calm|…`。
> - **场景③旅途收藏预览**：伙伴页预览三张（his-004 半两钱 / his-014 郑和宝船模型 / his-018 青铜爵）img src 均为 `./static/collection-3d/v1.1/images/list-256/<id>.webp`，解码 **256×256**，无失败/重试占位；请求仅这 3 张 list-256、**0 个 `/static/collect/` 旧 2D**、0 detail-768；收藏页同三件 src 完全一致、同样 0 旧 2D；模块级核对 100 件藏品全部 mapped，未映射件（带旧 asset）才 `legacy-2d` 回退 `/static/collect/<asset>`，无 asset 回退 `placeholder.webp`。
> - **场景④试穿页浮动小预览**：`.partner-float` 64×80 fixed z=24、右距 12px、默认 bottom 88px；四档实测滚到列表底部仍可见，430 档 float bottom=844 vs dock top=863.6（间距 19.6px）、375 档 724 vs 743.3（19.3px），与 dock 无交集、不遮挡 dock 按钮（hit-test 命中「清空」「购买并穿戴·320」）；试穿 2 件后浮窗快照 hash 依次 `1547405932→1621109246→3911794484`、角标 1→2，滚到底保持当前 look；点击浮窗 `scrollY→0`、无 `.partner-preview-mask` 放大层、浮窗保留；购买成功 coins 5000→4680、owned `[history-cap, shoe-sneaker]`、layers 写回；商店 `.shop-partner-view` 无 `.partner-float`；四档无溢出。
> - **回归**：旧件退款（legacy 13/81/0，含云合并/中断重跑/r10/货架 0 残留）、205 货架 + 118 新服饰（reg2a 2/73/0）、100 收藏实时 3D + GLB 6 故障 + 断网/弱网（reg2b 3/355/0）、四档无溢出（reg2c 5/161/0）、成就 23 项/老档升级（reg2e 4/32/0）、39 条 UI（r215a 13/183/0、r215b 12/285/1*、r215c 46/460/0）。全部脚本 **consoleErrors=0、failedResponses=0、pageErrors=0**；仅 `r215b` 的 1 条断言失败为 **P3 既有观察**（见 §6）。
> - **发布前待办（不计新缺陷，沿用口径）**：`packages.apk` 仍指 2.1.4/2014 旧包；APK 未打包、无 adb 真机未验（见 §8）。
> - 交付副本已写入 `/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/qa-2.1.6/`（`REPORT.md` / `defects.json` / `defects.csv` / `scripts/` / `data/` / `logs/` / `screenshots/`）。

---

## 1. 归档、commit 与版本核对

| 项 | 实测 |
|---|---|
| 归档大小 | **44,799,815 B** ✅（与给定一致） |
| 归档 sha256 | **`71b45d36718587cc421d758f65262671ac0d6e4248067cd206ef349697a0f42c`** ✅ |
| 归档条目 | **2,286 条目 = 普通文件 2,212 + 目录 74**；全部位于根 `h5/` ✅ |
| checkout | `c19831bf94daa9badae6d61984df418406a5e034`（本地新建分支 `qa/2.1.6-c19831b`，显式 checkout 非 tip）；`git status` 仅 `?? reports/qa/`（未改业务代码） |
| `version.json`（新 H5 归档） | `version 7eb02750a955` / `sw v2.1.6-7eb02750` |
| 版本四处 | `package.json` **2.1.6**；`src/manifest.json` **2.1.6 / 2029**；`android/app/build.gradle` **2.1.6 / 2029**；`updates/version.json` 顶层 `apkVersionName 2.1.6 / apkVersion 2029`；`contentVersion` 仍 **2026121503** ✅ |
| 运行期关于页 | `reg2a` X215-R2-1 断言运行期「关于」显示 `v2.1.6`、关于截图 `screenshots/reg2/01-about-216.jpg` |
| `npm run check-version` | `[check-version] OK`：versionName `2.1.6` / versionCode `2029` / contentVersion `2026121503`，EXIT=0（`logs/check-version.log`） |
| `npm run test:xingya` | `# tests 222 / # pass 222 / # fail 0`，EXIT=0（`logs/unit-test.log`）；含新增 `tests/xingya-2-1-6-fixes.test.js`（11 测） |
| `packages.apk` | 仍指 `apk/spacetime-2.1.4-2014.apk`（14,139,420 B，sha256 `2b938179…789f`），`updates/apk` 无新 APK 实体 → **发布前待办，不计新缺陷** |

**2.1.6 改动范围**（`git diff 4e7ce01 c19831b`，仅作复验参照，未改动）：`src/utils/companion.js`（`grantGiftIfMissing` 跳过 legacy 赠品、`normalizeCompanionFields` 过滤 owned/layers 旧件、`clearLegacyHistoryAutoGrant` 清理历史 5 件默认拥有自动赠予、`cardSetGiftId` 旧件返回空）、`src/App.vue`（+6 行：启动时 `cleanLegacyDefaultWear()` 静默幂等清理旧档未拥有却默认穿上的层）、`src/packageQuiz/companion/companion.vue`（集卡面板旧赠品不展示 + `.partner-float` 浮窗及 `floatLift` 避让 dock）、`src/packageQuiz/collection/CollectionObjectImage.vue`（收藏预览改走 CollectionObjectImage）、`src/components/Xingya3DAvatar.vue`（暴露 `setFaceExpression` 等）、`src/components/AchievementUnlock.vue`、`src/utils/legacyWardrobeRefund.js`、`src/utils/layerMerge.js`（normalize 不再补旧件默认层、保留历史穿戴层判定）、`src/v3/look-adapter.js`（`normalizeExpression`：`think/thinking/sad/low/down/calm→calm`、空串/null/unknown→`''` 跟随 mood）、`src/v3/look-snapshot.js`（`AVATAR_RENDER_VERSION='r10-2.1.6-initial-look'`）、`src/v3/scene.js`（compass 始终隐藏、口型仅 calm/happy/surprise 并听从 look.mood）、`src/v3/wearables.js`（初始装无 history 外套/帽/眼镜/手持，保留基础裤鞋）、`src/utils/achievementUnlockData.js` / `src/utils/layerMerge.js` 等随集卡/旧件逻辑同步、`tests/xingya-2-1-6-fixes.test.js`（新增）。`src/packageQuiz/game/game.vue` **未改动**。

---

## 2. 执行汇总

全部脚本在 `reports/qa/2.1.6/scripts/`，原始输出在 `logs/`、`data/`、`screenshots/`。设备/浏览器：Chrome headless + SwiftShader（与 2.1.5 复验一致），四档 `430×932 / 375×812 × DPR2/DPR3`。

| 脚本 | 覆盖 | tests | assertions | failedTests | failedAssertions | consoleErrors | failedResponses | pageErrors | failedRequests |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `version.mjs` | 版本/归档/单测/APK 指针 | 3 | 14 | 0 | 0 | 0 | 0 | 0 | 0 |
| `qa216-look.mjs` | **场景①初始形象**：新档/老档 × 伙伴页+答题页 × 四档、混合老档、合规 history-badge、r10 重绘 | 19 | 114 | 0 | 0 | 0 | 0 | 0 | 0 |
| `qa216-expression.mjs` | **场景②表情**：选择器 3 项/无思考/点击三态/取消、5 旧值回退、mood30 回退 | 5 | 30 | 0 | 0 | 0 | 0 | 0 | 0 |
| `qa216-collection.mjs` | **场景③收藏预览**：3 张 256 WebP/0 旧 2D、收藏页一致、未映射回退 | 5 | 27 | 0 | 0 | 0 | 0 | 0 | 0 |
| `qa216-float.mjs` | **场景④浮动小预览**：四档可见/跟随 look/避让 dock/不挡按钮/点击回顶不弹层/商店无浮窗 | 4 | 80 | 0 | 0 | 0 | 0 | 0 | 0 |
| `legacy.mjs` | 旧件退款 54 件/账本/场景 A/幂等/中断重跑/r10/云合并/新用户/货架 0 残留 | 13 | 81 | 0 | 0 | 0 | 0 | 0 | 0 |
| `r215a.mjs` | 首页/伙伴/衣橱/商店/个人/成就 430+375 DPR2（39 UI 关键项） | 13 | 183 | 0 | 0 | 0 | 0 | 0 | 0 |
| `r215b.mjs` | 答题/收藏 3D/QA-B13-01/X01 430/375 DPR2 + 430 DPR3 | 12 | 285 | 1* | 1* | 0 | 0 | 0 | 3† |
| `r215c.mjs` | 17 条剩余项 + QA-B14 三条 + H01-H04/C03/W02-W06 等 430+375 | 46 | 460 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2a.mjs` | 版本/205 全量上架/118 新服饰/14 槽位抽样试穿 | 2 | 73 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2b.mjs` | 100 收藏实时 3D/GLB 6 故障/断网/弱网 480kbps | 3 | 355 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2c.mjs` | 四档 430/375×DPR2/DPR3 全页面 + 375 DPR3 toast 四层 | 5 | 161 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2d.mjs` | 设置/数据/本机备份相关回归（沿用 2.1.5 套件） | 4 | 21 | 0 | 0 | 0 | 0 | 0 | 0 |
| `reg2e.mjs` | 成就 23 项/审核件/老档升级/补算补发/E4 集卡旧赠品 | 4 | 32 | 0 | 0 | 0 | 0 | 0 | 0 |
| **合计** | | **138** | **1,916** | **1*** | **1*** | **0** | **0** | **0** | **3†** |

\* 仅 `r215b` X215-R1-Q01-Q02-375x812-dpr2 的 1 条断言失败，归因 **OBS-216-01（P3 既有观察，2.1.5 已存在、2.1.6 未改 `game.vue`，非本轮引入，不阻断）**，见 §6。
† 3 条 `failedRequests` 均为测试内 `page.reload()` 时 `version.json` 版本预取被导航中断的 `net::ERR_ABORTED`（`r215b` ×3），属预期副作用，非页面错误；其余脚本 `failedRequests=0`。

**测试夹具时序说明（非产品缺陷，业务代码零改动）**：首轮以两条链并行跑回归时出现 6 处失败，逐一核对现场（截图/存档状态）确认产品行为正确、均为测试脚本问题，仅修正 QA 脚本后**顺序重跑**全部通过：
1. `version` X215-V1 / `reg2a` X215-R2-1：`logs/check-version.log` 缺 `EXIT=0` 标记（`check-version` 实际输出 `OK`、2.1.6/2029/2026121503）；补记 `EXIT=0` 后两脚本重跑通过。
2. `r215b` QAB13-01-375 / `r215c` W06·W04·W05·W03-430：种子写入 `totalAnswered=128 / studyDays=12` 同时把成就账本归零，首页 `onShow` 的成就补算异步发放 10 件饰品（`ach-first-answers` 5 发夹 + `ach-study-seven-days` 4 眼镜 + 1 `ah1-clip-brush`）并回写存档，覆盖本测试种子。现场截图可证：`c215-430-wardrobe-overview.png` 显示已拥有 10/205、发夹 6/46、眼镜 4/15（恰为 10 件奖励）；`r215b-375x812-dpr2-toast-shop-coins.png` 显示金币 260−200=60、购买 200 金币件成功。种子归零累计统计后重跑：`r215c` 46/460/0、`r215b` QAB13-01 三档均通过。
3. `reg2b` R2-6：并发高负载下滚动后固定 `sleep(500)` 只渲染 70/100 图；改为每段最多等 8s 至 100 张渲染后 3/355/0。
4. `reg2c` R2-10-375dpr3：DPR3 截图耗时超过 toast 展示时长，先截图后读 toast 得到 `rect 0×0`；改为先读 toast 再截图后 5/161/0。
首轮日志保留（`logs/run-*.log`、`logs/run2-*.log`、`data/r215b.run2.json`）。

---

## 3. 场景①：初始形象（`qa216-look.mjs` 19/114/0 + `legacy.mjs` N6）

### 3.1 新档首次进入（四档 430/375 × DPR2/DPR3，各 1 伙伴页 + 1 答题页）
- `owned=[]`、`companionOutfits.layers` 19 槽全 `""`（`nonEmpty=[]`）。
- 3D：`hero.look={mood:"happy"}`（无任何穿戴层）、`compass=false`（`seed-compass` 隐藏）、`wearables.root.children.length=0`；口型节点仅 `mouth-calm/mouth-happy/mouth-surprise`，仅 `mouth-happy` 可见。
- 快照：`sig = r10-2.1.6-initial-look|happy|44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a`，face 48,798 B、bust 0、full 33,238 B、quiz 42,098 B，无 `history-*`/假图（`hasFake=false`）；答题页头像同签名、无旧 2D 默认形象。
- 表情选择器 chips `["平静","开心","惊讶"]`。
- 视觉对照：`qa216look/01-fresh-companion-430x932-dpr2.jpg`（及 375/DPR3 共 4 张）与 2.1.5 修复前 `reports/dev/xingya-2.1.6/shots/before-2.1.5-legacy-430x932-dpr2.png` 对照——后者为绿色 `history-robe` 外套 + 胸前罗盘 + 旧裤鞋 + 4 枚表情含「思考」；新档仅为奶油色初始上衣 + 基础裤鞋，无徽章、3 枚表情。
- 量化对照（PIL 统计画面上半屏绿色外套像素占比，采样步长 2px）：

| 截图 | 尺寸 | 绿色外套像素占比 |
|---|---|---:|
| before-2.1.5-legacy（修复前） | 860×1864 | **4.51%** |
| 新档伙伴页 430×932 DPR2 | 860×1864 | **0.37%** |
| 新档伙伴页 375×812 DPR2 | 750×1624 | 0.47% |
| 老档迁移后伙伴页 430×932 DPR2 | 860×1864 | **0.37%** |
| 老档迁移后伙伴页 375×812 DPR2 | 750×1624 | 0.49% |
| 混合老档（保留付费层）430×932 DPR2 | 860×1864 | 0.34% |
| 新档 / 老档答题页 430×932 DPR2 | 860×1864 | 0.04% / 0.04% |

  （残留 ~0.4% 为界面底色/按钮等绿色点缀，修复前比新档高约 12 倍。）

### 3.2 老档「历史 5 件默认拥有」+ 穿 `history-robe`（四档）
- `owned` 保留 `["history-cap","history-glasses","history-robe","history-scroll","history-scrollpack"]`；layers 19 槽全清（`top=""`、`headwear=""`、`glasses=""`、`back=""`、`tool=""` 等）。
- 3D：`look={mood:"happy"}`、`compass=false`、`wearablesChildren=0`、仅 `mouth-happy`；快照 r10 空装签名（与新档一致）；无「旧件下架」弹窗；重载后状态持久一致；答题页同结果。
- 截图：`qa216look/03-legacy-companion-*.jpg`、`04-legacy-quiz-*.jpg`。

### 3.3 混合老档不误删付费/成就件（`QA216-F-03-mixed-paid-kept`）
- 种子：历史 5 件 + `b7-coat-cloud`（付费上衣）+ `b7-bottom-wide-denim`（付费下装）+ `ah1-clip-music`（成就发夹）；layers：`top=history-robe/headwear=history-cap/glasses=history-glasses/hairClip=ah1-clip-music/bottom=b7-bottom-wide-denim`。
- 结果：layers 历史层全部清空（headwear/glasses 置空），保留 `top=b7-coat-cloud`、`bottom=b7-bottom-wide-denim`、`hairClip=ah1-clip-music`；`owned` 8 件全保留（5 历史 + 3 付费/成就）；`heroLook={mood:"happy",top:"b7-coat-cloud",hairClip:"ah1-clip-music",bottom:"b7-bottom-wide-denim"}`、`compass=false`。截图 `qa216look/05-mixed-paid-kept.jpg`。

### 3.4 含 `history-badge` 的合法历史买家（`QA216-F-04`）
- 历史 5 件 + `history-badge`：不触发自动清理，owned 与历史层（含 badge）全保留、无弹窗。

### 3.5 r10 头像重绘（`QA216-F-05` + `legacy` N6 430/375）
- 预置 r9 假快照 `r9-legacy-wardrobe-delist|happy|fakeoldhash` + DOM 标记 `FAKE_OLD_R9`：伙伴页与答题页均以 `r10-2.1.6-initial-look|happy|…` 重绘，DOM 无 `FAKE_OLD_R9`，不读旧缓存。
- `legacy.mjs` N6：答题头像不读旧 r9 缓存（4 条断言，430/375 各通过）。

---

## 4. 场景②：表情选择器（`qa216-expression.mjs` 5/30/0）

| 项 | 实测（430×932 DPR2 / 375×812 DPR2 均一致） |
|---|---|
| 选择器 chips | 仅 `["平静","开心","惊讶"]`；无「思考」文案、无 `mouth-think` 节点 |
| 3D 口型节点 | 仅 `mouth-calm` / `mouth-happy` / `mouth-surprise` |
| 点「平静」 | chip on=平静，`expression=calm`，仅 `mouth-calm` 可见 |
| 点「开心」 | chip on=开心，`expression=happy`，仅 `mouth-happy` 可见 |
| 点「惊讶」 | chip on=惊讶，`expression=surprise`，仅 `mouth-surprise` 可见 |
| 再点「惊讶」取消 | 回退 mood 默认 `happy` 口型 |
| 旧档 5 值 `think/thinking/sad/low/down` | `setFaceExpression(v)` 后均为 `expression=calm`、仅 `mouth-calm` 可见；调用过程 0 pageErrors/consoleErrors（430/375 各 5 值） |
| 旧心情值 `mood=30`（旧「思考」档） | `look.mood=calm`，仅 `mouth-calm`，快照签名 `r10-2.1.6-initial-look\|calm\|44136fa…ff8a`，选择器仍 3 项 |
| 截图 | `screenshots/qa216expr/`（含 430/375 × 平静/开心/惊讶/取消） |

---

## 5. 场景③：旅途收藏预览三张（`qa216-collection.mjs` 5/27/0）

### 5.1 伙伴页预览（430×932 DPR2 / 375×812 DPR2）
| 名称 | 实测 img src | 解码尺寸 | 布局 w×h |
|---|---|---|---|
| 半两钱 | `./static/collection-3d/v1.1/images/list-256/his-004.webp` | 256×256 | 131.1×76.8 |
| 郑和宝船模型 | `./static/collection-3d/v1.1/images/list-256/his-014.webp` | 256×256 | 131.1×76.8 |
| 青铜爵 | `./static/collection-3d/v1.1/images/list-256/his-018.webp` | 256×256 | 131.1×76.8 |

- 无 `.collection-object-image__retry` 失败占位；伙伴页无横向溢出（`sw=inner`）。
- 网络（独立 context，无缓存干扰）：`list-256` 仅 `his-018.webp / his-014.webp / his-004.webp` 3 张；`/static/collect/` 旧 2D **0** 个；`detail-768` **0** 个（总请求 148）。

### 5.2 收藏页对照（独立 context）
- 三件格子（均 `locked=false`）img src 与伙伴页完全一致（同 3 个 `list-256/<id>.webp`）；请求 `list-256` 含 `his-004/014/018`（另 `his-001` 为首屏已拥有件），`old2d=0`、`detail=0`；无横向溢出。
- 截图：`screenshots/qa216col/01-companion-preview-*.jpg`、`02-collection-grid-*.jpg`。

### 5.3 未映射回退（模块级 `object-assets.mjs` + `collectibles.json`）
- 100 件真实藏品全部 mapped（`list→list-256/<id>.webp`、`detail→detail-768/<id>.webp`），`mappedBad=[]`。
- 未映射自定义件（带旧 `asset=/static/collect/his-001.webp`）→ `kind='legacy-2d'`、`src=/static/collect/his-001.webp`（回退旧 2D）；无 `asset` → `legacy-2d` + `/static/collect/placeholder.webp`，不抛错。

---

## 6. 场景④：试穿页浮动小预览（`qa216-float.mjs` 4/80/0，四档各 20 断言）

| 检查项 | 430×932 DPR2 / DPR3 | 375×812 DPR2 / DPR3 |
|---|---|---|
| 浮窗存在与样式 | `.partner-float` 64×80，`position:fixed`、`z-index:24`、`right=innerWidth−12`（x=354, right=418），`bottom:88px`（y=764→844） | 64×80、x=299/right=363、y=644→724、bottom 88px |
| 滚到列表底部仍可见 | ✅ 滚到 `.partner-wardrobe` 底（scrollY=3231）浮窗仍在同位置 | ✅ scrollY=3181，位置不变 |
| 避让底部 dock、不遮挡试穿/购买 | dock y=863.6..928.6；浮窗 bottom 844，间距 **19.6px**，`floatOverDock=false`、`floatOverAnyBtn=false`；hit-test：浮窗中心命中自身 `IMG`，dock「清空」(32×44)、「购买并穿戴·320」(121×44) 中心均命中按钮自身 | dock y=743.3..808.3；浮窗 bottom 724，间距 **19.3px**；`floatOverDock/AnyBtn=false`；按钮 hit-test 命中自身 |
| 跟随当前 look | 试穿第 1 件 `shoe-sneaker`：快照 bgLen 33,245→34,041、hash `1547405932→1621109246`、角标→1；第 2 件 `history-cap`：→34,385、hash→`3911794484`、角标→2；两件合计 320、`heroLook={mood,headwear,shoes}`（试穿只写 preview，不写 user.layers/owned/coins） | 同（各档一致） |
| 滚到底保持当前 look | 浮窗快照与第 2 件后一致（hash 3911794484、角标 2） | 同 |
| 点击浮窗回顶部主预览、不弹放大层 | 点击后 `scrollY=0`，`.partner-preview-mask` 不存在（mask=false），hero 300×300 在首屏（y=161.8..461.8），浮窗保留；无异常 | 同 |
| 购买并穿戴不遮挡 | 点「购买并穿戴·320」成功：coins 5000→4680，owned `[history-cap, shoe-sneaker]`，layers `headwear=history-cap/shoes=shoe-sneaker` 写回，`heroLook` 同步；购买按钮 hit-test 为自身 | 同 |
| 商店页无浮窗 | `.shop-partner-view` 内 `.partner-float` 计数 **0**、可见 0；无横向溢出 | 同 |
| 横向溢出 | `sw=inner` 全过 | `sw=inner` 全过 |
| 截图 | `qa216float/01-top-*`、`02-wardrobe-bottom-*`、`03-after-click-top-*`、`04-after-buy-*`、`05-shop-*`（共 20 张） | 同 |

---

## 7. 回归明细

| 回归面 | 脚本 | 实测要点 |
|---|---|---|
| 旧件退款 / 账本 / 云合并 / 中断重跑 / 货架残留 | `legacy.mjs` 13/81/0 | 54 件 = 45 金币（标价合计 10,840）+ 5 成就 + 4 免费；云合并幂等 9 断言；新用户不弹迁移、无账本、无旧件（430/375）；老档首启逐件退款 1680、清 owned/旧层、保留新件与非外观进度；二次启动不重复退；中断重跑仅补退未记账 360、账本并集 540；r10 快照重绘（N6，430/375）；货架/商店 14 分类 205 件 0 旧件残留 |
| 205 货架 + 118 新服饰 | `reg2a.mjs` 2/73/0 | 版本/归档/运行期 `v2.1.6`/`packages.apk` 旧包记录；205 件逐分类全量渲染（分批 12）、118 新服饰覆盖、14 槽位各抽样 1 件试穿预览 |
| 100 收藏实时 3D + 故障 | `reg2b.mjs` 3/355/0 | 展开 100 格、逐件详情实时 3D（单 canvas、阴影、关闭释放）；GLB 6 种故障（500/超时 18s/畸形/中断/空包/204）回退静态图+重试；断网占位与联网重试、弱网 480kbps |
| 四档无溢出 | `reg2c.mjs` 5/161/0 | 430/375×DPR2/DPR3 首页/伙伴 3D/衣橱总览+展开+末排/试穿 dock/商店/收藏详情/答题/个人/成就全页无横向溢出；375 DPR3 toast 四层（审核/待定/金币不足/残片不足）visible/topmost/z=3000 |
| 设置/数据 | `reg2d.mjs` 4/21/0 | 沿用 2.1.5 套件全过 |
| 成就 23 项 / 老档升级 / 补算补发 / E4 | `reg2e.mjs` 4/32/0 | 3 普通成就发 13 件、审核 4 件只闩锁不发放、二次启动幂等；老档保留金币/等级/owned/11 层/6 收藏/23 残片/旧成就、不误发 88 件；补算补发 30 题→音符发夹；新用户 BOSS 集卡 0 旧赠品（QA-215-02 回归保持） |
| 39 条 UI 关键项 | `r215a` 13/183/0、`r215b` 12/285/1*、`r215c` 46/460/0 | 首页/伙伴/衣橱/商店/个人/成就/答题/收藏/剧情/庆祝层；旧问题 QA-215-01 回归保持（375 摘要字号 11px、7 页无 <11px） |

**本轮遗留观察（P3，不阻断）**：

| ID | 级别 | 归属 | 现象 | 复现 | 证据 |
|---|---|---|---|---|---|
| OBS-216-01 | P3 | 2.1.5（`9089c00`）引入；2.1.6 `git diff 4e7ce01 c19831b -- src/packageQuiz/game/game.vue` 为空，非本轮引入 | 375 宽每日挑战抽到长文本正确选项时，答后 ✓ 图标占宽致文字换行，正确项高 60→71px；与 `r215b` Q02「答后选项高度仍为 60」断言冲突 | 375×812 DPR2 → `#/packageQuiz/game/game?mode=daily` → 抽到「周口店北京人遗址的地位是什么？」→ 作答。答前 4 项均 60px；答后 A「世界上内涵最丰富的直立人遗址之一」71px、其余 60px、间距仍 12px；无溢出/遮挡。430 与 375 短选项均 60px。同一断言在 2.1.5-final 因每日题随机、当时抽到短选项而通过 | `screenshots/r215b-375x812-dpr2-game-feedback.png`、`data/r215b.json`、`logs/run3-r215b.log` |

处理建议：不阻断 2.1.6 打包装机；后续可在 `game.vue` 给 `.option-icon` 预留恒定右侧空间或对 375 宽缩短 ×√ 间距/允许换行时同步最小高度，或把 Q02 断言改为「不换行的选项恒 60、换行允许 ≥60」。

---

## 8. 验证限制与发布前待办

- **无 adb / 未打包 APK**：本轮仅验证 H5 归档；APK 壳（WebView 版本、状态栏安全区、通知、安装升级）未验证，机装后需复核初始形象/浮窗热区/表情选择器。
- **云同步**：H5 为 STANDALONE 单机模式（运行时抓包 0 外网请求），旧件退款云合并为函数级单测+模块级核对（`legacy.mjs` N2/N7），未接真实云端。
- **未映射回退**：100 件藏品全部已映射，旧 2D 回退路径为模块级（`object-assets.mjs`）验证，UI 上未出现未映射商品。
- **浮窗避让 dock**：实测四档 dock 均为贴底 65px 高，默认 `bottom:88px` 即满足避让；`floatLift` 动态抬升分支在本次四档中未触发（`bottom` 计算结果 ≤88），由开发单测 `tests/xingya-2-1-6-fixes.test.js` 覆盖。
- **弱网/故障注入**：`reg2b` E7/E8 以 Playwright 路由模拟 500/超时/畸形/中断/空包/204/480kbps，非真实弱网。
- **发布前待办（不计缺陷）**：`updates/version.json packages.apk` 仍指 2.1.4/2014 旧包；APK 未打包、真机未验。

---

## 9. 证据索引与复现命令

**报告/缺陷**
- `reports/qa/2.1.6/REPORT.md`（本文件）、`defects.json`、`defects.csv`
- 共享副本：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/qa-2.1.6/`

**定向脚本（新增）**
- `scripts/qa216-look.mjs` → `data/qa216look.json`、`logs/qa216-look.log`、`screenshots/qa216look/`（18 张）
- `scripts/qa216-expression.mjs` → `data/qa216expr.json`、`logs/qa216-expression.log`、`screenshots/qa216expr/`（5 张）
- `scripts/qa216-collection.mjs` → `data/qa216col.json`、`logs/qa216-collection.log`、`screenshots/qa216col/`（4 张）
- `scripts/qa216-float.mjs` → `data/qa216float.json`、`logs/qa216-float.log`、`screenshots/qa216float/`（20 张）

**回归脚本**（自 2.1.5-final 套件移植并适配 2.1.6）：`version.mjs`、`legacy.mjs`、`r215a.mjs`、`r215b.mjs`、`r215c.mjs`、`reg2a.mjs`、`reg2b.mjs`、`reg2c.mjs`、`reg2d.mjs`、`reg2e.mjs`，对应 `data/<name>.json`、`logs/<name>.log`（重跑日志 `logs/run2-*.log`、`logs/run3-r215b.log`）、`screenshots/` 下 `c215-*`、`r215b-*`、`reg2/`。
**对照素材**：`reports/dev/xingya-2.1.6/shots/before-2.1.5-legacy-430x932-dpr2.png`（2.1.5 修复前）；`reports/dev/xingya-2.1.6/shots/430x932-dpr2-fresh-companion.png`（开发自查新档，与 QA 实测一致）。

**复现命令**

```bash
# 1) 校验归档并解压
A=/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.6/xingya-h5-2.1.6-c19831b.tar.gz
stat -c%s "$A"                                    # 期望 44799815
sha256sum "$A"                                    # 期望 71b45d36718587cc421d758f65262671ac0d6e4248067cd206ef349697a0f42c
tar -tzf "$A" | wc -l                             # 2286 条目
mkdir -p /tmp/216-h5 && tar -xzf "$A" -C /tmp/216-h5
cat /tmp/216-h5/h5/version.json                   # version 7eb02750a955 / sw v2.1.6-7eb02750

# 2) 起静态服（后台）
cd /workspace/space-time-explorer-k8a93d0b
PORT=8977 SITE_ROOT=/tmp/216-h5/h5 node scripts/serve-site.cjs

# 3) 版本/单测
npm run check-version > reports/qa/2.1.6/logs/check-version.log 2>&1; echo EXIT=$? >> reports/qa/2.1.6/logs/check-version.log
npm run test:xingya > reports/qa/2.1.6/logs/unit-test.log 2>&1; echo EXIT=$? >> reports/qa/2.1.6/logs/unit-test.log

# 4) 逐脚本顺序执行（例）
F=reports/qa/2.1.6
for s in version legacy qa216-look qa216-expression qa216-collection qa216-float \
         r215a r215b r215c reg2a reg2b reg2c reg2d reg2e; do
  QA_PORT=8977 node $F/scripts/$s.mjs > $F/logs/run-$s.log 2>&1
done
```

**预期**：除 `r215b` 的 1 条 P3 既有断言（OBS-216-01，取决于每日题随机抽取是否长选项）与 `r215b` 的 3 条 `version.json ERR_ABORTED` 外，其余全部 `failedAssertions=0`、`consoleErrors=0`、`failedResponses=0`、`pageErrors=0`。
