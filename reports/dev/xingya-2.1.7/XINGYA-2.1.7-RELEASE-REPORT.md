# 星芽 2.1.7 补丁修复与归档报告

- 版本：`2.1.7 / versionCode 2030`，`contentVersion 2026121503` 不变；`updates/version.json` 的 APK 包指针不动
- 分支：`feat/xingya-beta9`（未改 `main`，未 push，未打 APK）
- 源码 HEAD：`bcade48 fix(xingya): 2.1.7 试穿浮窗点击打开放大弹层并保持滚动位置`（基于 `57df3d6 docs(xingya): 2.1.6 补丁修复与归档报告`）
- H5 归档（干净源码 HEAD 构建）：
  - `/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.7/xingya-h5-2.1.7-bcade48.tar.gz`
  - 大小：`44,828,251` 字节（`42.75 MiB`）
  - sha256：`b49791eacb0fdea71285338cef6009e99925c0afc5769c909d7d1b455bd51b68`
  - 条目：`2286`（顶层目录 `h5/`，与 2.1.6 归档结构一致）

---

## 一、问题与改动（浮动小预览点击行为恢复为试穿窗）

### 根因

2.1.6 为保住滚动选款时的全身小预览，临时把 `.partner-float` 的点击改为 `scrollToHero()`（`window.scrollTo(0, 0)` 回顶），并禁用了试穿页原有的放大弹层入口。用户实际要的是 2.1.4 那种：**在当前滚动位置点右下角小头像，直接打开试穿窗（放大预览弹层）看当前 look 大图，关掉后留在原位继续挑下一件，不回顶部。**

### 2.1.7 改动（`src/packageQuiz/companion/companion.vue`）

- 浮动小预览 `@tap` 由 `scrollToHero` 改回 `openPreview`，`aria-label` 改为“放大查看当前试穿”；删除 `scrollToHero` 及所有 `window.scrollTo(0, 0)` 回顶逻辑。
- 复用 2.1.4 已有的试穿弹层（`previewOpen` / `.partner-preview-mask` / `.partner-preview-panel` / `.partner-preview-stage` / `.partner-preview-close`）：
  - 弹层显示当前 look 的**实时 3D 大图**：打开时把首页同一个 `companion-hero-mover` 节点搬进 `previewStageRef`（复用同一个 `Xingya3DAvatar` 舞台与当前 `previewLayers`，不新建第二个 WebGL 上下文，不重新初始化场景）；非分层模式沿用 `PartnerFigure` 整体立绘。
  - 标题 `当前试穿` / `当前形象`、已选件数/合计金额 meta、右上角 ✕、点空白遮罩均可关闭。
  - 打开/关闭只切 `previewOpen` 并搬移/还原 3D 舞台，不触碰 `userStore`、`tryOnMap`、`pickLayer`、`lookLayers`、衣橱分类/筛选/搜索状态，也不写存档。
- 保持滚动位置：新增 `readScrollY()` 与 `keepScrollY(y)`。`openPreview` 进入时记录当前 `scrollY`，`nextTick` + 搬移舞台后在下一帧（rAF）校验并恢复；`closePreview` 记录当前 `scrollY`，`restoreHeroStage()` 关层后再恢复。偏移阈值 1px，仅在真实出现偏移时 `window.scrollTo(0, y)`。
- 保留 2.1.6 浮动小预览能力不变：
  - 64×80 卡片 + `XingyaThumb view="full"`（56×70 全身快照，`:layers="previewLayers"`）+ 试穿件数角标，换装实时刷新。
  - `z-index: 24`（高于衣橱内容与吸顶预览，低于底部 dock z25 与弹层 z1000），基础位 `calc(88px + env(safe-area-inset-bottom))`，`updateFloatLayout` 继续按 `.pw-dock` 实时位置抬高避让；`previewOpen` 时隐藏浮窗避免与弹层重叠。
  - 仅在伙伴页渲染；商店页复用的 `PartnerWardrobe.vue` / `profile.vue` 无浮窗。

### 版本与测试

- 四文件统一升至 `2.1.7 / 2030`：`package.json`、`src/manifest.json`、`updates/version.json`（`apkVersion 2030` / `apkVersionName 2.1.7`，`contentVersion 2026121503` 与 APK 包指针不变）、`android/app/build.gradle`。
- 新增 `tests/xingya-2-1-7-fixes.test.js`（3 个用例）：浮窗点击 `openPreview` 且无回顶逻辑；弹层复用实时 3D 舞台 + 开关 `keepScrollY` + 不触碰筛选/试穿/存档状态 + 浮窗层级/避让/商店无浮窗；四文件版本与 `contentVersion` 断言。
- 更新 `tests/xingya-2-1-6-fixes.test.js` 中浮窗用例为 2.1.7 行为；更新 `tests/xingya-beta14-ui-review.test.js` 正式版四文件断言为 `2.1.7 / 2030`（contentVersion 与 APK 指针保持原样）。

## 二、验证结果（真实输出）

### 1. 版本校验

```
npm run check-version
[check-version] OK
  versionName    2.1.7
  versionCode    2030（单调发布序号）
  contentVersion 2026121503
  下一版 versionCode 至少 2031
```

### 2. 单元/回归测试

```
npm run test:xingya
# tests 225
# pass 225
# fail 0
```

（2.1.6 的 222 个用例全部保留并通过，新增 2.1.7 3 个用例。）

### 3. 构建

- 在干净源码 HEAD `bcade48` 上执行 `npm run build:h5` 成功：`sw v2.1.7-ef70f2cf`，外壳版本 `ef70f2cf384d`，预缓存 103 个 assets，产物目录 120M。
- 构建后 `src/static/quiz/manifest.json` 已还原，工作树源码与 HEAD 一致。
- 归档解包到临时目录后与 `dist/build/h5` 执行 `diff -qr` 无差异；解包 `version.json` 为 `v2.1.7-ef70f2cf / ef70f2cf384d`，`assets/companion.CIEUo38R.js` 含“放大查看当前试穿”。

### 4. 四档浏览器验收（430/375 × DPR2/DPR3）

脚本：`reports/dev/xingya-2.1.7/verify-2-1-7.mjs`（2.1.6 全量回归 + 2.1.7 试穿弹层流程）；原始结果：`reports/dev/xingya-2.1.7/results.json`；截图：`reports/dev/xingya-2.1.7/shots/`（52 张）。

四档全部 **9/9 步骤通过、consoleErrors=0、无横向溢出**（`scrollWidth == innerWidth`：430/375）。

| 档位 | 浮窗中部/列表底/整页底 | 点浮窗后弹层 | 开/关 scrollY | 关闭后继续选件 | 商店浮窗 |
| --- | --- | --- | --- | --- | --- |
| 430×932 DPR2 | 三处均可见 `hitFloat=true`、`overlapDock=false`、`overlapButtons=false`、`inView=true`；列表底 dock 在屏且不重叠；整页底 dock 离屏 | `modalOpen=true`、`panelInView=true`、标题 `当前试穿`、有 ✕、stage 内 canvas 300×360、浮窗隐藏 | 开头 `5648` → 打开 `5648` → 关闭 `5648` → 重点遮罩打开 `5648` → 遮罩关闭 `5648` → 下一件试穿后 `5648` | 见下 | 0 |
| 430×932 DPR3 | 同上 | 同上 | 同上（`5648`） | 见下 | 0 |
| 375×812 DPR2 | mid: floatY=644 / dockTop=747；bottom: floatY=525 / dockTop=617.9；pageBottom: floatY=644；三处 `hitFloat=true`、无重叠 | canvas 300×360，top=203.8/bottom=563.8，`canvasInStage=true` | 开头 `5398` → 打开 `5398` → 关闭 `5398` → 重点遮罩打开 `5398` → 遮罩关闭 `5398` → 下一件试穿后 `5398` | 见下 | 0 |
| 375×812 DPR3 | 同上 | 同上 | 同上（`5398`） | 见下 | 0 |

- **筛选/分类/试穿状态不变**：以 375×812 DPR2 为例，打开前 / 弹层打开 / 关闭 / 再次打开 / 遮罩关闭 五态完全一致：分类 `头饰`、筛选 `全部 34`、`tryingIds=["geography-hat"]`、dock `已选 1 件 合计 220 预览不保存，购买后自动穿上 清空 购买并穿戴·220`；四档一致。
- **关闭后继续选件**：四档均停在原 scrollY，点下一件未拥有金币件 `morality-beret`（180）成功试穿；`tryingIds` 由 `["geography-hat"]` 变为 `["morality-beret"]`，dock 变为 `已选 1 件 合计 180 … 购买并穿戴·180`，浮窗角标 `1`、浮窗全身快照 src 与打开前/关闭时均不同（同一槽位试穿替换为当前件，属预期）。弹层关闭后无残留遮罩。
- **重点截图**：
  - 弹层打开（当前 look 实时 3D 大图）：`shots/*-tryon-preview-open.png`
  - 关闭后停在原位（浮窗恢复）：`shots/*-tryon-preview-closed.png`
  - 关闭后继续试穿下一件：`shots/*-tryon-after-next-pick.png`
  - 浮窗避让 dock：`shots/*-tryon-float-bottom.png`、`shots/*-tryon-float-page-bottom.png`
  - 商店无浮窗：`shots/*-shop-partner-no-float.png`
- 2.1.6 回归项四档仍全部通过：新档 `owned=[]`、layers 全空、罗盘隐藏、快照 `r10-2.1.6-initial-look|…`；老档清历史层并保留 5 件 owned；表情选择器仅 `平静/开心/惊讶`，旧 `think` 回退 `calm` 且无 `mouth-think`；旅途收藏三件仍请求 `his-004/his-014/his-018` 的 256 WebP、0 旧 2D 请求。

## 三、复现步骤、影响范围与回归点（交付测试）

### 复现 / 验收步骤

1. 430/375（DPR2/DPR3）进入伙伴页，打开一个衣橱分类，点一件未拥有金币件的“试穿”（底部出现 dock）。
2. 往下滚到衣橱列表底部、整页底部，确认右下角全身小预览仍可见、随试穿变化，且不压住 dock 的「清空 / 购买并穿戴」。
3. 在原滚动位置点小预览：预期打开“当前试穿”放大弹层，显示当前 look 实时 3D 大图与已选件数/金额；页面**不回到顶部**（scrollY 不变），底部分类/筛选/试穿件数也不变。
4. 点右上角 ✕ 或空白遮罩关闭：预期回到原滚动位置，小预览恢复，继续点另一件“试穿”可在原位生效并更新 dock/角标/小预览。
5. 商店 → 伙伴单品页确认无此浮窗。

### 影响范围

`src/packageQuiz/companion/companion.vue`、四个版本文件、`tests/xingya-2-1-7-fixes.test.js`（新增）、`tests/xingya-2-1-6-fixes.test.js`、`tests/xingya-beta14-ui-review.test.js`。不涉及题库、内容包、存档结构与 3D 模型资源。

### 需要回归的点

- 试穿页：430/375 各 DPR、安全区、分类展开/收起、搜索/筛选切换后点浮窗、弹层打开时 hide 浮窗、关闭后浮窗避让 dock 重新量测。
- 弹层复用 3D 舞台：多次开关后 canvas 仍正常渲染（无 WebGL 上下文/事件重复）、切换表情/穿戴/试穿后弹层为最新 look、非分层模式（`useLayered=false`）回退整体立绘。
- 滚动位置：iOS/Android WebView 地址栏收缩、弹层打开时用户快速滚动、rAF 可用/不可用回退路径。
- 商店页“伙伴单品”与个人页仍无 `.partner-float`。
- 2.1.6 既有项：老档迁移/已购保护、初始形象与答题页头像快照、表情回退、收藏三件 256 WebP。

## 四、归档信息

- 归档路径：`/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-2.1.7/xingya-h5-2.1.7-bcade48.tar.gz`
- 源码提交：`bcade48`（基于 `57df3d6`）
- 大小：`44,828,251` 字节（`42.75 MiB`）
- sha256：`b49791eacb0fdea71285338cef6009e99925c0afc5769c909d7d1b455bd51b68`
- 条目数：`2286`（顶层目录 `h5/`）
- 未改 `main`、未 push、未打包 APK。
