# beta.9 重启后换装回归修复报告

- 分支：`feat/xingya-beta9`（基线 `5ca52c0`）
- 版本：未改（仍为 `2.1.5-beta.4 / 2018`），未 push、未打包
- 修复文件：
  - `src/v3/avatar-stage-guard.js`（新增：初始化单飞闸门）
  - `src/components/Xingya3DAvatar.vue`（接入闸门，`nextTick` 后、取池场景前校验）
  - `tests/xingya-beta9-restart-outfit.test.js`（新增：重启后换装回归用例）
  - `reports/dev/xingya-beta9/restart-verify.mjs`（生产 H5 复现/复测脚本）
  - `reports/dev/xingya-beta9/restart-{before,after,after375}-results.json` 与 `restart-shots/`

## 1. 现象

第一次进入伙伴页试穿正常（立绘、试穿页都变）；退出页面/应用再进入后，再试穿任何东西，立绘和试穿页都不变，停在旧 look。

## 2. 复现环境与路径

- 修复前产物：beta.9 发布归档解压 `/tmp/beta9-release-h5/h5`（共享盘 `xingya-h5-beta9-5ca52c0.tar.gz`，SHA256 `5a91b65835b13570c96c0a9c60bd30fd983141d907f543af4b950acc6d358e20`）。
- 修复后产物：当前分支 `npm run build:h5` 生成的 `dist/build/h5`。
- 复现路径（生产 H5，430×932 / 375×812）：
  1. 首页 seed 存档：`companionOutfits.layers = { top: history-robe, headwear: hat-paper-boat, bottom: bot-pants, shoes: shoe-sneaker, hairColor: hc-ink }`，owned 45 件，然后 `reload` 模拟冷启动。
  2. 点 `.companion-entry` 首次进入伙伴页 → 点发色「蜜金」（`hc-ink → hc-honey`）→ 校验立绘/试穿页/快照。
  3. 点「墨黑」恢复基准 → `page.goBack()` 回首页 → 再点 `.companion-entry` 二次进入（场景池命中）→ 点「蜜金」。
- 运行命令：
  - 修复前：`node reports/dev/xingya-beta9/restart-verify.mjs --site /tmp/beta9-release-h5/h5 --tag before --port 8939 --viewport 430x932 --mode diagnose`
  - 修复后：`node reports/dev/xingya-beta9/restart-verify.mjs --site dist/build/h5 --tag after --port 8937 --viewport 430x932 --mode full`
  - 375 复测：`node reports/dev/xingya-beta9/restart-verify.mjs --site dist/build/h5 --tag after375 --port 8938 --viewport 375x812 --mode full`

## 3. 冷启动 / 二次进入差异（修复前归档实测）

数据来源：`restart-before-results.json`。项目里除英雄舞台外还有一个 `look-snapshot.js` 的离屏快照场景（`renderOnDemand`），冷启动总场景数 2 = 1 英雄场景 + 1 快照场景，属正常基线。

| 检查项 | 冷启动（首次进入） | 二次进入（退出页面后重进，修复前） |
| --- | --- | --- |
| store `wearing` 是否恢复 | 归一化为 `''`（`normalizeCompanionOutfits` 老档兼容，整套字段不代表换装状态） | 同为 `''` |
| 实际 look 是否恢复 | 是：`layers = { top: history-robe, headwear: hat-paper-boat, bottom: bot-pants, shoes: shoe-sneaker, hairColor: hc-ink }`，owned 45 | 是：二次进入前 `store.layers.hairColor = hc-ink` |
| store 恢复 vs 场景初始化先后 | `ste_user_profile` 读取于 67.3ms，英雄场景创建于 3702ms（store 先于 3D 初始化约 3.6s） | 同左；store 恢复顺序正常，不是竞态来源 |
| look-adapter 是否收到 / `scene.setLook` | 收到；点「蜜金」后 `scene.setLook` + `wearables.applyLook` 打到可见英雄场景（sceneId=2），look=`hairColor: hc-honey` | **收到但打错场景**：`store.layers.hairColor = hc-honey`，trace 只有新建的隐藏场景（sceneId=3，idx=2）收到 `setLook/applyLook(hc-honey)`；可见的池场景（sceneId=2）仍停在 `hc-ink` |
| 场景池恢复的是不是旧 look | 冷启动池为空，单场景，不存在旧 look | **是**：池场景复用 attach 后停在恢复时的 `hc-ink`；同时第二次 setup 新建了第二场景并覆盖全局 `scene` |
| 舞台画布数量/位置 | `.xa-stage` 内 1 块 canvas（327×327，y=206） | **2 块 canvas**：可见第一块 y=206（池场景，look `hc-ink`），第二块 y=533（新场景，被 `.xa-stage` 裁掉，look 随 `refresh()` 更新到 `hc-honey`） |
| 快照缓存键是否命中旧值 | 否：`hc-ink` 签名 `r4-beta9-bottoms-shoes-b1\|happy\|e91e28c2…` → `hc-honey` 签名 `…686d61c0…`；mini/sticky 缩略图 hash 变化 | **否，快照本身是好的**：`hc-ink` 缩略图 `f933ec93:94940` / `406fba33:103484` → `hc-honey` `6f4eb8d3:95308` / `f3ea9033:104260`；本地存储 sig = `…686d61c0…` 与新 look 签名一致（旧值未命中）。问题只在可见 3D 立绘/试穿页 |
| 换装后可见立绘 look | `hc-honey`（正常） | `hc-ink`（staleLook=true），试穿页放大预览同为旧 `hc-ink` 且 2 块画布 |

修复前诊断输出：

```text
[restart] 冷启动: sceneCreates=1 canvas=1 lookUpdated=true snapSigOk=true miniChanged=true
[restart] 二次进入: canvasesBefore=2 canvasesAfter=2 staleLook=true visibleLook={"mood":"happy","headwear":"hat-paper-boat","top":"history-robe","bottom":"bot-pants","shoes":"shoe-sneaker","hairColor":"hc-ink"} traceUpdatedVisible=false traceUpdatedOther=true snapSigOk=true miniChanged=true
[restart] failures=5
  ! reentry: 重启换装后可见立绘未更新（canvases=2, 可见 look={...hairColor:"hc-ink"}）
  ! reentry: 二次进入舞台画布数量=2，应为 1
  ! reentry: scene.setLook 未作用在可见画布场景上
  ! reentry: 试穿页画布数量=2，应为 1
  ! reentry: 试穿页未显示新 look
```

## 4. 根因

根因在 `src/components/Xingya3DAvatar.vue` 的 `setup()` 异步单飞缺口，而不是 store/快照/look-adapter：

1. uni-app H5 页面返回后再次进入时，`onMounted(setup)` 与 `onActivated(() => { if (canRender3D && !scene) setup() })` 会在组件挂载激活阶段并发调用 `setup()`。
2. 原实现：
   ```js
   if (!canRender3D || scene) return
   const myGeneration = ++generation
   await nextTick()
   // 这里没有校验 generation，也没有再检查 scene
   const host = document.getElementById(hostId)
   const pooled = acquirePooledScene()
   if (pooled && pooled.attach(host)) {
     scene = pooled
     ...
     return            // 池分支直接返回，绕过了后面唯一一次 myGeneration 校验
   }
   // 新建场景分支才有 myGeneration !== generation 校验
   ```
3. **冷启动池为空**：两次并发调用都走到动态 import，新建场景前按 generation 淘汰旧调用，所以只创建一个英雄场景 → 首次试穿正常。
4. **二次进入池非空**：调用 A 在 `await nextTick()` 后同步取走池里的旧场景并 attach、返回；调用 B 随后醒来时池已被取空，进入新建场景分支（它的 generation 是最新，校验通过），也 attach 到同一个 `.xa-stage`。结果：
   - 同一舞台叠了两块 canvas（块级布局把第二块挤到容器下方，被 `overflow:hidden` 裁掉）；
   - 可见的是第一块池场景，停在 attach 时的旧 look；
   - 后续 `refresh()` 只更新全局 `scene`（第二块新场景），所以试穿任何东西只更新隐藏画布，立绘/试穿页看起来永远停在旧 look；
   - `teardown()` 也只释放全局 `scene`，池场景残留。

结论：这是“池复用路径缺少异步边界后的单飞校验”导致的结构性竞态，不是某个单品或缓存键问题；仅靠延长等待/强制重绘无法解决。

## 5. 修复

- 新增 `src/v3/avatar-stage-guard.js`：`createAvatarStageGuard()` 提供 `begin()` 分配令牌、`isCurrent(token)` 校验、`invalidate()` 作废未完成初始化。
- `src/components/Xingya3DAvatar.vue`：
  - 用 `setupGuard` 替换原来的 `generation`；`teardown()` 首行 `setupGuard.invalidate()`。
  - `setup()` 在 `await nextTick()` 之后、`acquirePooledScene()` 之前校验 `if (!setupGuard.isCurrent(token) || scene) return`，让并发的两次 setup 只有一个能进入后续取池/新建路径。
  - 动态 import 后、`onReady/onError` 回调统一用 `setupGuard.isCurrent(token)`。
- 修复后同路径诊断输出：

```text
[restart] 冷启动: sceneCreates=1 canvas=1 lookUpdated=true snapSigOk=true miniChanged=true
[restart] 二次进入: canvasesBefore=1 canvasesAfter=1 staleLook=false visibleLook={"mood":"happy","headwear":"hat-paper-boat","top":"history-robe","bottom":"bot-pants","shoes":"shoe-sneaker","hairColor":"hc-honey"} traceUpdatedVisible=true traceUpdatedOther=false snapSigOk=true miniChanged=true
[restart] failures=0
```

## 6. 回归用例

`tests/xingya-beta9-restart-outfit.test.js`（4 条）：

1. 重启后换装舞台 harness：用真实 `createAvatarStageGuard` 模拟空池首次并发 setup、teardown 回池、二次进入池命中并发 setup、重启后 refresh；断言始终单画布、复用池场景、可见画布 look 即时变化。
2. 单飞闸门语义：并发 `begin()` 只有最后一次有效，`invalidate()` 使未完成初始化失效。
3. 组件源码约束：接入 guard、`await nextTick()` 之后且 `acquirePooledScene()` 之前校验、`onReady/onError` 用 token、无旧 `generation` 残留。
4. 数据路径：模拟存档 → `normalizeCompanionOutfits` 恢复（`wearing` 归一化为空、layers 保留）→ 逐件试穿 8 头饰 + 4 裤 + 4 鞋 + 8 发色 + 20 配饰，共 44 件；每件断言 look 生效、`lookSignature` 与 `lookSnapshotKey('quiz',192,1)` 变化（不命中旧值）、存档往返后一致。

全量单测：`npm run test:xingya` → **103 tests / 103 pass / 0 fail**。

## 7. 修复后复测（生产 H5 同路径）

### 430×932 全量矩阵（`restart-after-results.json`，failures=0）

- 头饰 8/8 ok、裤鞋 8/8 ok、发色 8/8 ok、配饰 20/20 ok（共 44 件，重启后场景池命中路径）。
- 每件都校验：立绘可见画布 1 块且 look/store.layers 即时变为该件、3D kids 含该件；试穿页放大预览 1 块画布且 look 为该件；答题页预览 `.partner-mini` 与试穿预览 `.partner-sticky` 快照更新、快照 sig 与当前 look 签名一致。
- 单件立绘即时更新耗时：360ms ~ 1345ms（SwiftShader 环境）。
- 答题页真实头像 8/8 ok（覆盖 4 组各 ≥2 件）：
  - 头饰：`hat-magnifier`、`b6-hat-antenna`
  - 裤鞋：`bot-cargo`、`shoe-boot`
  - 发色：`hc-chestnut`、`hc-honey`
  - 配饰：`b6-glass-bolt`、`b6-mask-lucky-star`
  - 每件点击后打开答题页，`.companion-mascot .xt-img` 的 dataURL 哈希与 `.partner-mini` 完全一致（8/8），并保存对应 PNG；重进伙伴页后单画布且 look 仍为该件。

### 375×812 全量矩阵（`restart-after375-results.json`，failures=0）

- 同样路径全量通过：头饰 8/8、裤鞋 8/8、发色 8/8、配饰 20/20、答题页头像 8/8；单件耗时 360ms ~ 1469ms。

### 修复前后对比截图（`restart-shots/`）

- 二次进入后点「蜜金」立绘：
  - 修复前：`before-430x932-reentry-hero-before.png` 与 `before-430x932-reentry-hero-after-honey.png` 完全一致（同为墨黑旧 look，SHA256 `6bc4d059…`）
  - 修复后：`after-430x932-reentry-hero-before.png`（墨黑 `6bc4d059…`）→ `after-430x932-reentry-hero-after-honey.png`（蜜金 `cb47a381…`）
- 二次进入后点「蜜金」试穿页放大预览：
  - 修复前：`before-430x932-reentry-preview-before.png` 与 `before-430x932-reentry-preview-after-honey.png` 完全一致（同为墨黑旧 look，`0b02e424…`）
  - 修复后：`after-430x932-reentry-preview-after-honey.png` 为蜜金新 look（`ded225b9…`）
- 矩阵代表截图：`after-430x932-hero-*.png` / `after-430x932-preview-*.png`（44 件各 2 张）、`after-375-375x812-*.png`。
- 答题页头像截图：`after-430x932-quiz-{hat-magnifier,bot-cargo,shoe-boot,hc-chestnut,hc-honey,b6-hat-antenna,b6-glass-bolt,b6-mask-lucky-star}.png`（375 同组 `after375-375x812-quiz-*.png`）。

## 8. 验证说明与遗留

- `npm run test:xingya`：103/103 通过。
- 生产 H5 浏览器实测：修复前归档稳定复现（staleLook=true、5 项失败）；修复后 430×932 / 375×812 全量 0 失败、无 console error。
- 版本号/内容包未改动；`src/static/quiz/manifest.json` 无 diff。
- 备注：仓库现有 `npm run check-version` 基线本身报 `updates/version.json`（2.1.4/2014）与 `package.json`（2.1.5-beta.4）/`src/manifest.json`（2018）不一致；该问题与本次修复无关，按要求未改版本号。
- 测试脚本说明：SwiftShader 下英雄场景持续 rAF 会造成 GPU 队列积压，脚本在测试期间暂停连续动画、仅用 `renderSnapshotFrame()` 取帧；另外 uni-app H5 同一文档内连续 3 次直接 `$router.push/$router.back` 会触发框架页面栈异常，答题页头像用例改为每个目标件前完整重载到伙伴页再跳转一次，以覆盖真实答题页路径。
- 收藏页改小厚卡未在本次改动范围，等设计稿。
