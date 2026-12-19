# beta.8 Phase 2 接入报告（头饰第一批 8 件）

- 分支：`feat/xingya-beta8`（沿用 Phase 1 分支，未另开分支、未动 `main`、未 push、未打包）
- 输入包：`/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/xingya-headwear-batch1/xingya-headwear-batch1-height-r2.tar.gz`
- 校验：12,920,857 B，sha256 `ddb78d8d66f853395f99de5d5b60b71a724acb9e5d7889da1537ec21b541d4c5`（与给定值一致）
- 模型依据：以 height-r2 包内 GLB 为准。与上一轮 fit 包逐件对比：`hat-rocket` / `hat-hourglass` / `hat-lighthouse` 三个 GLB 为降高后的新文件；`helm-diver` 等其余 5 件与 fit 包逐字节相同。
- 贴合值采用上一轮 `fit/xingya-headwear-batch1@8965442` 复验结果：火箭 `position.y=2.98`、潜水盔 `scale=0.99`，其余按包内 `headwear-review.json`（`position=[0,3.1,0]`、`scale=0.955`、`rotation=[0,0,0]`）。

## 一、资源入库

- `src/static/xingya-headwear/<id>.glb`：8 件，与 height-r2 包内文件 sha256 一一对应。
- `src/static/xingya-thumbs/<id>.webp`：8 张包内 176×176 商品图；缩略图目录现共 72 张，合计 **428,772 B（≈419 KB）**，仍在 500 KB 预算内。
- `src/static/xingya-headwear/avatars/<id>-{36,48,64}.png`：24 张包内 RGBA PNG，尺寸逐张校验为 36 / 48 / 64（包内另附的 8 张 176 参考 PNG 一并入库备查）。
- 头像接入：
  - `HEADWEAR_BATCH1_ITEMS` 每件带 `avatars.{36,48,64}` 与 `minAvatarSize`（潜水盔 48，其余 36）；
  - 伙伴商品目录补 `avatars` / `minAvatarSize`；
  - `XingyaThumb` 非 3D / 小程序回退路径：当 `layers` 仅穿戴该头饰时，按容器直径优先使用 36 / 48 / 64 包内头像；多件叠穿仍回落原 static 静帧（不拿单件合成图冒充整套形象）。H5 仍走 3D 快照。
  - 浏览器逐件解码 24 张 PNG，naturalWidth/Height 均与 36/48/64 一致。

## 二、8 件头饰正式配置（名称/价格/成就按包内 items.mjs）

| id | 名称 | 价格/解锁 | 贴合 placement | 互斥/隐藏 | 头像最小档 |
| --- | --- | --- | --- | --- | --- |
| hat-paper-boat | 小纸船航海帽 | 260 金币 | `[0,3.1,0]` / 0.955 | 隐藏 sprout | 36 |
| hat-magnifier | 探索放大镜 | 320 金币 | `[0,3.1,0]` / 0.955 | 隐藏 sprout | 36 |
| hat-hourglass | 时光沙漏帽 | 成就 `review_50`：复习队列毕业 50 题 | `[0,3.1,0]` / 0.955 | 隐藏 sprout | 36 |
| hat-rain-cloud | 积雨云小帽 | 360 金币 | `[0,3.1,0]` / 0.955 | 隐藏 sprout | 36 |
| helm-diver | 深海潜水盔 | 720 金币 | `[0,3.1,0]` / **0.99** | 隐藏 sprout + 视觉隐藏 hair；戴盔清 `glasses` / `mask` / `ear` | 48 |
| hat-rocket | 冲刺火箭帽 | 成就 `sprint_12`：抢答赛答对 12 题 | `[0,2.98,0]` / 0.955 | 隐藏 sprout | 36 |
| hat-lighthouse | 领航灯塔帽 | 成就 `level_50`：通关 50 个关卡 | `[0,3.1,0]` / 0.955 | 隐藏 sprout | 36 |
| hat-moon-cradle | 月牙摇篮帽 | 420 金币 | `[0,3.1,0]` / 0.955 | 隐藏 sprout | 36 |

- 3 个成就 ID 均复用现有成就，不新增成就字段；5 件金币款按价格购买。
- 进入 `catalog.js`（`ITEM_MAP` 现 72 个精确 3D 模型）、`item-mapping.js`（`EXACT_MODEL_IDS` 37 件；映射汇总 `exact=72`、`accessAchievement=18`、`achievementPending=2`）、`partnerItems.js`（货架共 72 件、商品图 `/static/xingya-thumbs/<id>.webp`、`thumbImage` 优先、成就解锁与价格）。
- `partnerItems` 给商品对象补 `clearSlotsOnWear` / `suppressVisualSlots` / `restoreClearedGearOnRemove:false`，穿戴/试穿/商店共用同一互斥元数据。

## 三、穿戴、互斥与渲染改动

1. **GLB 摆放**（`wearables.js`）：`decorateAccessoryScene` 对带 `placement` 的头饰把 position/rotation/scale 套到 GLB 场景根（等价上一轮 fit wrapper），不再二次旋转；材质保持透明件 `depthWrite=false`，渲染顺序 `headwear=6`（在面绘 3 / 眼罩·虹膜 4 / 眼镜 5 之后）；仍走异步加载缓存、`whenReady()` 等待、同槽替换释放旧对象、`dispose()` 清空。
2. **嫩芽与头发**（`catalog.headwearVisibility` + `scene.syncSproutVisibility`）：
   - 任何 3D 头饰（含本批 8 件、既有 5 顶学科帽、beta.8 Phase 1 头饰）装上隐藏 `sprout`，卸下/无头饰恢复；
   - `helm-diver` 额外 `suppressVisualSlots:['hair']`，视觉隐藏 hair / hairFront / hairBack 节点（只改节点 `visible`，不改 `layers.hair`、不删存档；基础模型当前为单 Mesh，无独立 hair 节点，逻辑已就位并由调试状态如实记录）；
   - 场景调试对象 `window.__xingya3d` 增加 `sproutVisible` / `hairVisible` 供核对。
3. **互斥契约**（`companion.applyFaceConflicts` + `partnerCatalog.resolveFace` + `look-adapter` + `catalog.resolveLook`）：
   - 普通 7 件：同槽替换（可替换 `hat-hood` 等），保留眼镜 / 面具 / 耳饰 / 虹膜 / 头发；
   - 戴 `helm-diver`：真删 `layers.glasses` / `layers.mask` / `layers.ear`，不动 `owned`，`hair` 槽保留；摘盔或换普通帽**不自动恢复**被清空的件；
   - 戴盔期间主动选新眼镜 / 面具 / 耳饰：按新件优先，自动摘下头盔（避免头饰与脸饰共存违反互斥），并返回 removed 供提示；
   - 未知头饰 ID：`wearLayer` 拒绝且不改任何槽位；
   - 解析器/读档脏数据：`resolveLook`、`adaptLayers` 对 `helm-diver` 抑制 `glasses`/`mask`（resolution=`suppressed-by-headwear`），`normalizeCompanionOutfits` 读档时清掉脏的 `glasses`/`mask`/`ear`，保留 `owned` 与 `hair`；
   - 既有 `glasses+mask` 互斥、mask 抑制 glasses、iris 与不透明/未知眼镜互斥等 Phase 1 规则继续生效（普通头饰不会绕过）。
4. **答题页头像缓存**：
   - 头饰进入 `look` 后自动进入 `lookSignature` / `outfitHash` / `lookSnapshotKey`；`AVATAR_RENDER_VERSION` 从 `r2-beta8` 升到 `r3-beta8p2`，旧快照自动失效；
   - 44 件既有正式商品 + 20 件配饰 + 8 件头饰 = 72 件货架；答题页头像保持 64×64 圆形挂件带不变；
   - 浏览器实测答题页依次换 8 顶帽子，头像 `data:image` 快照每次都失效重绘。
5. **未改 beta.7 的 1–5**：首帧占位/预加载、空装扮基础形象、旧版整套预设迁移、答题页预览接 look、快照本地缓存策略均保持；既有 58 条测试 + 新增 8 条头饰测试全部通过（共 66）。

## 四、验证记录（真实输出）

| 校验 | 命令 | 结果 |
| --- | --- | --- |
| 单测 | `npm run test:xingya` | **66 / 66 pass**（新增 `tests/xingya-beta8-headwear.test.js` 8 条：8 件配置/商店/成就锁、GLB 顶点顶高与 placement/透明材质/渲染顺序、36-48-64 头像、嫩芽/头发可见性、潜水盔清槽不恢复/新件优先/未知 ID、解析器与读档归一、缓存键、WearableRig 加载替换释放与映射汇总） |
| H5 构建 | `npm run build:h5` | 成功（`check-quiz` + `build-quiz-assets` + `uni build` + `attach-pwa`；产物含 8 GLB、8 商品图、24 头像 PNG） |
| 小程序构建 | `npm run build:mp-weixin` | 成功；产物 JS 扫描 `GLTFLoader` 0 处、`three.module` 0 处；构建后已 `npm run quiz:assets` 还原 `src/static/quiz` 并还原 `manifest.json`；`package-lock.json` 保持干净 |
| 浏览器实测 | Playwright + Chromium（SwiftShader）430×932 / 375×812，生产 H5 | **62 / 62 pass**，`consoleErrors=0`、`failedResponses=0` |
| 潜水盔壳外穿出复验 | Chromium 加载正式 `xingya-base.glb` + height-r2 `helm-diver.glb`，placement scale=0.99，按上一轮 §3.3 双面射线法（4,212 个头部顶点） | `insideShell=3963`、`throughWindow=5`、`backOpen=244`、**`outsideShell=0`**、`hoodBackZ=-0.901` 位于 `shellBackZ=-0.921` 内侧；结果见 [diver-shell-check.json](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8-p2/out/diver-shell-check.json) |
| 版本校验 | `npm run check-version` | 基线已知失败（非本轮引入，本轮未改版本号） |

### 浏览器关键结果（430 / 375）

- 伙伴页货架 72 件、8 件头饰均出现、24 张头像 PNG 浏览器解码尺寸正确、无破图；3 件成就头饰未达成时货架与商店均标「成就」；5 件金币款正常标价。
- 8 件头饰逐件点击佩戴：GLB 全部加载、嫩芽隐藏（`sprout.visible=false` 且调试 `sproutVisible=false`）、舞台/离屏可见；换帽后旧头饰对象移除。
- 小纸船帽保留眼镜/耳饰/虹膜；深海潜水盔清空 `glasses`/`ear`/`mask`、`owned` 数量不变、`hair` 存档保留、头发视觉隐藏标记 `hairVisible=false`；换普通帽后 `hairVisible` 恢复、嫩芽仍隐藏；卸帽后嫩芽恢复、被清空的眼镜/耳饰不自动恢复。
- 潜水盔 placement：浏览器读取模型根节点 `position=[0,3.1,0]`、`scale=0.99`；火箭 `position=[0,2.98,0]`、`scale=0.955`；其余 6 件 `[0,3.1,0]` / `0.955`。
- 答题页头像 430 / 375 均为 64×64 圆形；8 顶帽子逐个切换均触发快照重绘；430/375 无横向溢出。

### 48px / hero327 顶部安全区实测

| 头饰 | 3D 舞台/离屏顶部非透明行（px） | 192 快照顶部留白（px） | 48px 首行非透明行 / 首行最大 alpha | 结论 |
| --- | --- | --- | --- | --- |
| hat-rocket（降高后） | 17 / 327（375：15 / 327） | 6（375：4） | 1 / 0 | **48px 不裁顶，通过** |
| hat-hourglass（降高后） | 25 / 300 | 5（375：6） | 1 / 0 | **48px 不裁顶，通过** |
| hat-lighthouse（降高后） | 18 / 300 | 3（375：3） | 1 / 3 | **48px 不裁顶，通过** |
| helm-diver（0.99） | 13 / 327（375：11 / 327） | 3 | 1 / 7 | 不裁顶 |
| hat-paper-boat | 0 / 300 | 0 | 0 / 255 | **仍裁顶**（height-r2 未改此件，需后续高帽安全框/相机调整） |
| hat-magnifier | 0 / 300 | 0 | 0 / 255 | **仍裁顶**（同上） |
| hat-rain-cloud | 0 / 300 | 0 | 0 / 255 | **仍裁顶**（同上） |
| hat-moon-cradle | 0 / 300 | 0 | 0 / 255 | **仍裁顶**（同上） |

说明：3 件高帽降高后 48px 与 hero327 均已进入安全区；其余 4 件（纸船、放大镜、雨云、月牙）在 height-r2 包内模型未降高、上一轮 fit 已有小幅顶部裁切，本轮按要求只落实降高/复验通过的 3 件，未擅自改相机或裁切框（避免改变 beta.7 已验收的既有头像取景）。这 4 件在 48px 与 hero327 顶部仍会被裁，需要在后续包或单独高帽安全框任务处理；相关截图与 48px 预览已保留，未按通过上报。

## 五、截图与产物

- 报告目录：`reports/dev/xingya-beta8-p2/`
- 浏览器断言明细：[browser-results.json](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8-p2/browser-results.json)
- 潜水盔壳外穿出复验：[diver-shell-check.json](file:///workspace/space-time-explorer-rbcsle3h/reports/dev/xingya-beta8-p2/out/diver-shell-check.json)
- 截图/头像（40 张，均在 `screenshots/`）：
  - 430 伙伴页 8 件逐件：`430-companion-hat-paper-boat.png`、`430-companion-hat-magnifier.png`、`430-companion-hat-hourglass.png`、`430-companion-hat-rain-cloud.png`、`430-companion-helm-diver.png`、`430-companion-hat-rocket.png`、`430-companion-hat-lighthouse.png`、`430-companion-hat-moon-cradle.png`，另有卸帽恢复 `430-companion-headwear-removed.png`
  - 430 答题页：`430-quiz-hat-rocket.png`、`430-quiz-hat-hourglass.png`、`430-quiz-hat-lighthouse.png`
  - 375 伙伴页/答题页：`375-companion-hat-rocket.png`、`375-companion-helm-diver.png`、`375-quiz-hat-rocket.png`、`375-quiz-hat-hourglass.png`、`375-quiz-hat-lighthouse.png`
  - 48px 圆形头像预览：`avatar48-<id>.png` 与 `375-avatar48-<id>.png`（3 件高帽）；192 快照：`quiz-snapshot-192-<id>.png`（8 件 + 375 三件）
  - 金币商店头饰区：`430-profile-shop-headwear.png`

## 六、给测试的回归点与已知项

1. **8 件穿戴/换帽**：普通 7 件保留眼镜/耳饰/虹膜/头发；`helm-diver` 清眼镜/面具/耳饰、保留 `owned`/`hair`/`iris`、卸帽不恢复被清空件；戴盔期间选新眼镜/耳饰会摘盔（新件优先）；未知头饰 ID 拒绝且不改槽位。
2. **嫩芽/头发**：任意 3D 头饰装上隐藏嫩芽、卸下恢复；`helm-diver` 头发视觉隐藏、卸下恢复，存档 `hair` 不被删。
3. **头像/缓存**：答题页 64px 圆形不变；换任何头饰/iris/眼镜都触发快照重绘；旧 `r2-beta8` 快照自动失效一次。
4. **顶部安全区已知项**：火箭/沙漏/灯塔 48px 与 hero327 通过；纸船/放大镜/雨云/月牙仍裁顶（height-r2 未降高的 4 件），需产品/后续包决定是否再做降高或另开高帽安全框。
5. **小程序端**：仍无 3D；仅戴 1 件头饰时使用包内 36/48/64 头像静态回退，多件叠穿回退旧静帧；`build:mp-weixin` 产物 JS 无 three/GLTFLoader（静态目录仍复制 8 GLB 与头像资源，与既有 `xingya-base.glb` 同机制）。
6. **未做**：收藏 3D 未接（等 Phase 3 包）；未改 `check-version` 基线；未 push / 合并 main / 打包。
