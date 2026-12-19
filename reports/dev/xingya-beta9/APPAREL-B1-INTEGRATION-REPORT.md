# 头面部 / 身体足部服饰 B1（36 件）接入报告

- 分支：`feat/xingya-beta9`（基线 `ec32770`）
- 版本：未改（仍为 `2.1.5-beta.4 / 2018`）；未 push、未打包 APK、未改题库清单
- 接入批次：
  - `xingya-apparel-head-b1` 18 件（头饰 6 / 眼镜 4 / 发夹 6 / 耳饰 2），全部 GLB
  - `xingya-apparel-body-b1` 18 件（上衣 6 走 coat UV + 裤 4 / 鞋 4 / 背饰 2 / 手持 2 共 12 GLB）
- 新增静态资源：`src/static/xingya-apparel-head-b1/`（models 18 / avatars 108 / products 18，5.4MB）、`src/static/xingya-apparel-body-b1/`（models 12 / products 18 / coat overlays 6，2.9MB）、`src/static/xingya-thumbs/` 新增 36 张 176 WebP
- 改动文件：
  - `src/v3/apparel-head-b1.js`（新增）：头面部 18 件目录、包内 SHA/字节/包围盒、头像 36/48/64 与 `@2x` 路径
  - `src/v3/apparel-body-b1.js`（新增）：身体足部 18 件目录、6 件 coat UV 字段与 overlay 路径、4 裤 4 鞋 `baseRecolor` 等
  - `src/v3/catalog.js`：注册 36 件；`resolveLook` 增加「面具隐藏发夹渲染层」
  - `src/v3/look-adapter.js`：发夹被面具抑制的报告状态 `suppressed-by-mask`（保留佩戴 ID）
  - `src/v3/wearable-conflicts.js`：新增 `maskHidesHairClip`（白名单保留 B2 发夹 × 蝶翼侧颊面具）
  - `src/v3/face-rules.js`：`ah1-glass-*` 登记为透明镜片，可与 iris 共存
  - `src/v3/wearables.js`：`coatUvOnly` 上衣返回空 Group，不生成程序化上衣网格
  - `src/v3/appearance.js`：新增纯函数 `applyCoatPattern`（只写 mask=1，alpha 混合）
  - `src/v3/base-cache.js`：加载 6 张 2048 overlay（仅保留 alpha>0 且 mask=1 的像素）；合成顺序改为 原 diffuse 副本 → 上衣重染 → coat pattern → 裤鞋下半身最后覆盖；下半身目录合并两批裤鞋
  - `src/v3/scene.js`：向缓存函数传入 `topId`
  - `src/v3/look-snapshot.js`：`AVATAR_RENDER_VERSION` 提升为 `r6-apparel-head-body-b1`
  - `src/components/XingyaThumb.vue`：单件头部头像回退允许 `glasses`
  - `src/v3/item-mapping.js`：两批 36 件进入精确渲染目录
  - `src/utils/partnerItems.js`：36 件进正式货架；`ah1` / `b7` 字段透传（含 coat UV 字段与 productImage）
  - `src/utils/layerMerge.js`：读档前缀白名单新增 `ah1-*`、`b7-coat-*`、`b7-bottom-*`、`b7-shoe-*`、`b7-back-*`、`b7-tool-*`；云合并新增 `tool` 槽位
  - `tests/xingya-apparel-b1.test.js`（新增 9 项）；旧测试更新渲染版本与新增条目计数（`thumbs` 预算 560KB → 720KB）
  - `reports/dev/xingya-beta9/apparel-b1-verify.mjs`、`apparel-b1-results.json`、`apparel-b1-shots/`（352 张截图）

## 一、包校验与规范口径

| 包 | 大小 | sha256 | 校验 |
| --- | --- | --- | --- |
| `xingya-apparel-head-b1.tar.gz` | 55,950,748 B | `36ef44f5…6009e8f` | 与给定一致 |
| `xingya-apparel-body-b1.tar.gz` | 28,867,347 B | `7b4168e5…1de6aa` | 与给定一致 |

- **头面部包**没有 `INTEGRATION.md`，按包内 `HANDOFF.json` + `items.json` + `compatibility-rules.json` + `rules.mjs` 接入；GLB 根变换已烘焙（`baked-default-world-transform`），未再叠加 `placement`。
- **头面部 18 件** `unlock.achievementId` 均为 `null`：全部按「成就待定」锁定，不伪造任何成就 ID、不进 `ACHIEVEMENT_UNLOCK`，可试穿但不可购买、不自动拥有。
- **身体足部包**有 `INTEGRATION.md` 与 `combinations.json`；`items.json` **没有 `achievementId` 字段**（仅 `priceStatus: design-suggestion-only`），按建议价金币商品上架（与裤装鞋首批 b7 三件同口径），可金币购买、不写入任何成就。**如产品口径希望这 18 件也锁「成就待定」，需另行确认后一键调整。**
- 头面部包 `@2x` 头像实际像素为 4×（36@2x=144、48@2x=192、64@2x=256），原样入库未重采样；可覆盖 DPR3。
- 包内 `uv/xingya-lower-mask.png` 与仓库现有 `src/static/xingya-lower-mask.png` sha256 完全一致（`c6643cf5…68c4bf6`），未替换，旧裤鞋/上衣/发色回归通过。
- 未复制的包内内容：`tryon/`、`screenshots/`、`qa/`、`tools/`、`source/` 等 QA 素材；运行必需的商品图、头像、模型、coat overlay、缩略图已全部入库。

## 二、行为与互斥实现

| 规则 | 实现 |
| --- | --- |
| 发夹独立层 | `ah1-clip-*` 只进 `hairClip`，不进 `hair`；读档前缀与适配器均独立处理 |
| 眼镜镜腿在头模外 | GLB 按包内世界坐标烘焙；`ah1-glass-*` 为透明镜片，与 iris 共存 |
| 潜水盔清件 | 新眼镜/耳饰/发夹走既有 `helm-diver.clearSlotsOnWear`（含 hairClip/mask/glasses/ear）；佩戴时自动摘下，不恢复 |
| 面具暂时隐藏发夹 | 任意 mask 隐藏 hairClip 渲染层（`suppressed-by-mask`），**不删除读档/存档中的发夹 ID**；B2 发夹 × 蝶翼侧颊面具保留白名单共存 |
| 全包帽/兜隐藏发夹 | `helm-diver` / `hat-hood` / `helm-knight` 隐藏发夹；普通小帽（含 6 件 ah1 帽与 B2 帽）与发夹、眼镜、耳饰共存 |
| 上衣 UV-only | 6 件 `renderMethod=coat-uv`、`model=null`、`independentMesh=false`、`coatRole=1`；`buildWearable` 返回空 Group，不生成程序化上衣网格 |
| 上衣合成顺序 | 原 diffuse 副本 → 现有上衣重染 → 本件 pattern（仅 `mask=1`、alpha 混合）→ 裤鞋下半身蒙版最后覆盖（pants=2 / boots=3） |
| 裤鞋重染 | 新 4 裤为长裤；新 4 鞋中 mary-jane/loafer 低帮、high-canvas/trail 覆盖靴筒；规则按 `combinations.json`：短裤+低帮=肤色+`bootRegionWithShorts`，短裤+高帮=肤色+鞋色，长裤+低帮=裤色延续，长裤+高帮=鞋色 |
| 手持固定右手 | 新 2 件 tool GLB 根 identity，几何在 +X 右手侧；未叠加额外变换 |
| 同槽互斥 / 背饰+手持 | 全部走既有槽位替换；新 back/tool 与现有同槽互斥，back 与 tool 可共存，与 top/bottom/shoes 可共存 |
| 商店与锁 | 头面部 18 件按钮「成就待定」、商品行价格按 items.json、点击不扣款不入库；身体 18 件显示价格 +「购买」，可正常扣款入库穿戴 |
| 头像 / 缓存键 | `AVATAR_RENDER_VERSION` 提升；`outfitHash` 已含 hairClip/glasses/ear/top/bottom/shoes/back/tool；答题页快照缓存键含新 renderVersion，换新发夹自动失效重绘 |
| 存档 / 云合并 | 旧存档缺省新槽为空；新件读档合法保留、串槽/未知前缀清空；三方合并保留新槽（含新增 tool 槽位） |
| 列表收藏页 | 未改动（`src/packageQuiz/collection/collection.vue` 无 diff） |

## 三、单测与构建

| 命令 | 结果 |
| --- | --- |
| `npm run test:xingya` | **123 tests / 123 pass / 0 fail**（新增 `tests/xingya-apparel-b1.test.js` 9 项；旧批次断言同步更新） |
| `npm run build:h5` | 构建成功，产物 `dist/build/h5`；`src/static/quiz/manifest.json` 已恢复，无 diff |

`tests/xingya-apparel-b1.test.js` 覆盖：
1. 头面部 18 件元数据/商店/锁定/不可购买/不伪造成就
2. 身体足部 18 件元数据/商店/金币购买/穿戴/coat UV 字段
3. 头部互斥：hairClip 独立、透明镜片+iris、面具隐藏发夹保留 ID、白名单、全包帽、潜水盔清件、试穿新件优先
4. 下半身重染 15 组组合（含短裤+低帮/高帮、长裤+低帮/高帮、仅裤/仅鞋/空、旧裤鞋）
5. coat pattern 合成顺序与 mask 作用域、不生成程序化网格、6 张 2048 RGBA overlay
6. 身体 12 GLB 场景/同槽/背饰+手持/右手位置/根 identity
7. 36 件资产校验：30 GLB SHA256/字节/包围盒/renderOrder/透明材质、18×6 头像尺寸、36 张 176 商品图
8. 缓存键/快照/云合并/旧存档/串槽/新件删档失效
9. 映射汇总（128 精确 3D / 32 成就待定）与旧批次计数/互斥回归

## 四、浏览器验收（4 组合）

脚本：`node reports/dev/xingya-beta9/apparel-b1-verify.mjs`
结果：`reports/dev/xingya-beta9/apparel-b1-results.json` — **`ok=true`，failures=0，4 组合，352 张截图，consoleErrors=0，failedRequests=0**。

| 指标 | 430×932 DPR2 | 430×932 DPR3 | 375×812 DPR2 | 375×812 DPR3 |
| --- | --- | --- | --- | --- |
| 逐件试穿通过 | 36/36 | 36/36 | 36/36 | 36/36 |
| 商店行（名称/价格/按钮/截图） | 36/36 | 36/36 | 36/36 | 36/36 |
| 18 件头像 36/48/64/@2x 浏览器解码 | 108/108 | 108/108 | 108/108 | 108/108 |
| 重点组合场景 | 11/11 | 11/11 | 11/11 | 11/11 |
| 旧头饰 / 20 配饰 | 8/8、20/20 | 8/8、20/20 | 8/8、20/20 | 8/8、20/20 |
| 旧裤鞋 / 8 发色 / B2 12 件 | 8/8、8/8、12/12 | 8/8、8/8、12/12 | 8/8、8/8、12/12 | 8/8、8/8、12/12 |
| 答题页头像（生成 / 换发夹重绘 / 缓存含 r6） | ✅/✅/✅ | ✅/✅/✅ | ✅/✅/✅ | ✅/✅/✅ |
| 锁定件全部购买被拒 | ✅ 1000→1000 未入库 | ✅ | ✅ | ✅ |
| 身体上衣试穿购买 | ✅ 1000→810 已入库已穿戴 | ✅ | ✅ | ✅ |
| 商店锁件点击 / 商店购买上衣 | ✅ 不扣款 / ✅ 1000→810 | ✅ / ✅ | ✅ / ✅ | ✅ / ✅ |

- 逐件试穿覆盖 36 件：场景 look 生效、GLB 子对象存在且网格数 >0（6 件 coat UV 为 0 网格）、试穿条合计价格正确、锁定件显示「试穿中 · 成就待定」、身体件显示「试穿中 · N 金币」。
- 上衣 UV 接缝/图案已逐件复核 6 张 try-on 截图与 6 组搭配截图：云纹口袋、星轨竖线、海浪弧线、叶脉竖线、原子方块、暖阳下摆线均落在衣身正面，无错位到裤/鞋/背景，未发现明显 UV 接缝撕裂；下半身最后覆盖正常。
- 重点搭配截图已复核：短裤+低帮（玛丽珍）、短裤+短靴（trail）、长裤+低帮（宽腿牛仔+帆布鞋）、长裤+高帮（星条裤+高帮帆布鞋）、长裤+短靴（工装裤+trail）、长裤+乐福鞋；腿/袜/靴筒/裤色按规则显示，无旧棕靴/旧长裤渗出。
- 头部截图已复核：六边镜镜腿在头模/兜帽外侧；发夹在头侧；面具组合下雏菊发夹不显示；潜水盔组合下眼镜/耳饰/发夹/面具全部不显示。

## 五、截图目录

`reports/dev/xingya-beta9/apparel-b1-shots/`（352 张，按 `{430x932|375x812}-dpr{2|3}-…` 命名）：

- `*-tryon-{id}.jpg`（144）：36 件逐件试穿主舞台（含 6 上衣 UV、18 头面部、12 身体配件/裤鞋）
- `*-shop-{id}.jpg`（144）：36 件商店行（头面部「成就待定」、身体金币价+「购买」）
- `*-combo-{name}.jpg`（44）：11 组重点组合（全套新装、6 上衣搭配、短裤/长裤×低帮/高帮/短靴、面具隐藏发夹、潜水盔清件、背饰+手持、旧批次白名单）
- `*-quiz-avatar-a.jpg` / `*-quiz-avatar-b.jpg`（8）：答题页头像（新头部+新身体全搭配；换发夹前后）
- `*-quiz-page.jpg`（4）、`*-shop-overlay.jpg`（4）、`*-companion-bought.jpg`（4）

## 六、复现步骤与回归建议

1. `npm run test:xingya`（期望 123/123）。
2. `npm run build:h5`，结束后确认 `git checkout -- src/static/quiz/manifest.json`。
3. `node reports/dev/xingya-beta9/apparel-b1-verify.mjs`（自启 8913 静态服，4 组合约 12–15 分钟；期望 `RESULT ok=true failures=0 contexts=4 shots=352`）。
4. 手动抽查：伙伴页货架 → 6 件头饰 / 4 眼镜 / 6 发夹 / 2 耳饰（成就待定）与身体 18 件；逐件试穿；个人页商店行与切换；答题页头像换发夹重绘。
5. 需回归的点：旧存档读档/云合并（尤其 tool 槽位合并白名单新增）、旧 8 头饰/20 配饰/8 裤鞋/8 发色/B2 12 件、潜水盔清件、B2 发夹 × 蝶翼面具白名单、旧裤鞋与上衣重染、列表收藏页（应零改动）。
