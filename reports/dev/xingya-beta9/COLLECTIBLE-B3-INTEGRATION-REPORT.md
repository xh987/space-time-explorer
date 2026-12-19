# 藏品改服装饰品 B3（12 件）补漏接入报告

- 分支：`feat/xingya-beta9`（基线 `2a16e0f`）
- 版本：未改（仍为 `2.1.5-beta.4 / 2018`）；未 push、未打包 APK、未改题库清单
- 补入范围：`xingya-collectible-wearables-b3.zip`，12 件（头饰 1 / 发夹 6 / 耳饰 1 / 面具 1 / 背饰 1 / 手持 2）
- 新增静态资源：`src/static/xingya-wearables-b3/models/`（12 GLB）、`src/static/xingya-wearables-b3/avatars/`（54 张 = 9 件头部 × 36/48/64 与 `@2x`）、`src/static/xingya-thumbs/` 新增 12 张 176 WebP
- 改动文件：
  - `src/v3/collectible-wearables-b3.js`（新增）：12 件目录（包元数据 + 名称/槽位/价格/来源藏品/取景/renderOrder/hideSprout/GLB SHA/字节/包围盒/头像路径/面饰覆盖字段），全部 `achievement:null` + `achievementPending:true`
  - `src/v3/catalog.js` / `src/v3/item-mapping.js`：注册 `COLLECTIBLE_WEARABLES_B3_ITEMS` 与 `WEARABLES_B3_MODEL_IDS`（精确 3D 目录 151 → 163）
  - `src/v3/face-rules.js`：新增 `cw3-mask-scale` 面饰 profile（`mask` / `face-accessory` / `eyeCoverage:none`），R1 清 glasses、不执行 R2（不清 mouth/beard）、可与 iris 共存
  - `src/v3/wearable-conflicts.js`：`cw3-mask-scale` 按包内规则与发夹共存（侧颊面饰不覆盖发夹锚位，仅影响渲染，不删拥有/佩戴 ID）；其它面具继续保守隐藏发夹；潜水盔清件规则沿用
  - `src/v3/look-snapshot.js`：`AVATAR_RENDER_VERSION` 提升为 `r8-collectible-wearables-b3`
  - `src/utils/partnerItems.js`：12 件进正式目录，`cw3` 主题字段透传（含 mask 槽）
  - `src/utils/layerMerge.js`：`cw3` 前缀此前已具备（back/mask/iris/ear/headwear/hairClip/tool），本次补充回归测试
  - `tests/xingya-collectible-wearables-b3.test.js`（新增 5 项）；旧测试同步更新精确数量（`EXACT_MODEL_IDS` 163、`summary.exact` 198、`achievementPending/definitionNeeded` 102、`hairClip` 47、`ear` 14、缩略图 198 / 货架 205）
  - `reports/dev/xingya-beta9/collectible-b3-verify.mjs`、`collectible-b3-results.json`、`collectible-b3-shots/`（136 张截图）

## 一、包校验

| 项 | 值 | 结果 |
| --- | --- | --- |
| zip 大小 | 13,944,249 B | 与给定一致 |
| zip sha256 | `dcfc0d88fab0d0d9e737560da1627e544892743c4536907bfc2c01ff6107ce32` | 与给定一致 |
| 包内 `SHA256SUMS.txt` | 51 个文件 | 全部 OK（0 FAILED） |
| `items.json` | 12 件 | 与模型/头像/商品图/清单一致 |

- 12 件全部 `achievementId=null`、`achievement=null`：不伪造任何成就 ID、不进 `ACHIEVEMENT_UNLOCK`，`achievementPending:true`，货架/商店显示「成就待定」，可试穿、不可金币购买、不自动拥有。
- 无内容审核锁定件（B3 不存在 `contentHold`；B4–B8 的 mor-007 规则不受影响）。
- GLB 根变换全部已烘焙（`baked-default-world-transform`），未叠加 `placement`；手持 2 件根 identity、几何在右手侧；透明材质 `depthWrite=false`。
- 名称 / 槽位 / 价格 / 来源藏品严格按 `items.json`：头饰 `cw3-hat-feather` 180、发夹 6 件（170–200）、耳饰 `cw3-ear-shell` 150、面具 `cw3-mask-scale` 180、背饰 `cw3-back-seedbag` 230、手持 `cw3-tool-gavel` 190 / `cw3-tool-potion` 200。

## 二、互斥与规则（按 b3 `compatibility-rules.json` / items.json）

| 规则 | 实现 / 验收 |
| --- | --- |
| `cw3-mask-scale` 侧颊面饰 | `coverage=side-cheek-face-accessory`、`eyeCoverage=none`、`mouthCoverage=none`；R1 任意面具清 glasses；不执行 R2（mouth/beard 保留）；`validateFaceCombination` 与 `b6-iris-galaxy` 无冲突，`layersToLook` 保留 mask + iris |
| 面饰与发夹 | 包内矩阵「with all masks: hairClip coexist except coverage exceptions」；`cw3-mask-scale` 不与发夹锚位重叠 → 与 B3 发夹及旧发夹共存；`b6-mask-fox` 等其它面具仍按现有保守规则隐藏发夹渲染（`suppressed-by-mask`），保留读档/拥有 ID |
| 面饰与耳饰 | `cw3-mask-scale` 与 `cw3-ear-shell` 同戴时两者均保留，不误删 owned 或静默改写佩戴 ID；视觉上面饰在右颊前方，包内允许局部视觉隐藏但不强制 |
| 普通头饰 `cw3-hat-feather` | `hideSprout:true`；普通非全包头饰，与发夹/眼镜/耳饰/面饰共存；不触发全包隐藏 |
| 全包帽 / 兜鍪 / 潜水盔 | `helm-diver` 清 glasses/mask/ear/hairClip（含 B3 发夹与耳饰）；`hat-hood`、`helm-knight`、`cw8-hat-general-plume` 隐藏 B3 发夹 |
| 发夹独立层 | `cw3-clip-*` 只进 `hairClip`，不占 `hair`；与发型/发色共存；同槽替换旧发夹 |
| 背饰 / 手持 | 同槽互斥；`cw3-back-seedbag` 与 `cw3-tool-gavel/potion` 可共存，并与 top/bottom/shoes 独立；头/胸取景不显示 back/tool，全屏取景显示 |
| 与既有批次重复 | 12 ID 与 B2 12、B4–B8 58、旧 8 头饰、20 配饰、8 裤鞋、36 apparel 零重复（单测断言） |

## 三、存档 / 云合并 / 缓存 / 头像

- 读档：12 件在各自槽位保留（含新增 `mask` 槽件），串槽/未知前缀清空，老存档缺省补空，发型与发夹独立。
- 云合并：`LAYER_PREFIX` 已含 `cw3-back-/mask-/iris-/ear-/headwear-/hairClip-/tool-`；`mergeLayerPayload` 三方合并保留本地/远端新增的 `hairClip / mask / ear / headwear / back / tool` 与 `owned` 并集。
- 缓存键：`AVATAR_RENDER_VERSION = 'r8-collectible-wearables-b3'`；`outfitHash` 对 B3 各槽位变化敏感；面饰隐藏 glasses 后可见搭配签名与快照键一致。
- 头像：9 件头部（头饰 1 + 发夹 6 + 耳饰 1 + 面具 1）× 36/48/64/`@2x`（真实 2×）共 54 张浏览器解码通过；答题页头像使用 B3 全套组合快照生成，本地缓存含 r8，换 `cw3-clip-oracle → cw3-clip-letter` 后失效重绘。

## 四、单测与构建

| 命令 | 结果 |
| --- | --- |
| `npm run test:xingya` | **135 tests / 135 pass / 0 fail**（原 130 + 新增 B3 5 项） |
| `npm run build:h5` | 构建成功（含 b3 静态资源）；`src/static/quiz/manifest.json` 已恢复，无 diff |

新增 5 项单测：
1. 12 件 catalog / 商店 / 3D 目录字段与包内 items.json 对齐、槽位数量、无重复、全部成就待定不可购买/穿戴
2. 互斥：侧颊面饰 R1 清 glasses / 不执行 R2 / 兼容 iris / 与发夹共存；B6 面具隐藏 B3 发夹且保留 ID；普通头饰共存；潜水盔清件；发夹独立层/同槽/背饰+手持/取景；旧 B2 白名单不回归
3. 云合并 / 旧存档 / 串槽 / 缺省 / 缓存键 / 渲染版本 r8
4. 12 件资产校验：GLB SHA256 / 字节 / 包围盒 / renderOrder / 透明材质 / 176 WebP / 9 件头像 1× 与 2×
5. 映射汇总（精确 198、成就待定 102）与旧批次回归

## 五、浏览器验收（430/375 × DPR2/DPR3）

脚本：`node reports/dev/xingya-beta9/collectible-b3-verify.mjs`
结果：`reports/dev/xingya-beta9/collectible-b3-results.json` — **`ok=true`，failures=0，4 组合，136 张截图，consoleErrors=0，failedRequests=0**。

| 指标 | 430×932 DPR2 | 430×932 DPR3 | 375×812 DPR2 | 375×812 DPR3 |
| --- | --- | --- | --- | --- |
| 12 件逐件试穿（状态/合计/子对象/网格/截图） | 12/12 | 12/12 | 12/12 | 12/12 |
| 商店行（名称/价格/成就待定） | 12/12 | 12/12 | 12/12 | 12/12 |
| 头像解码（9×6） | 54/54 | 54/54 | 54/54 | 54/54 |
| 重点组合 | 6/6 | 6/6 | 6/6 | 6/6 |
| 旧批次抽查（头饰 8 / 配饰 6 / 裤鞋 4 / 发色 4 / B2 4 / apparel 8） | 全通过 | 全通过 | 全通过 | 全通过 |
| 答题页头像（生成 / 换发夹重绘 / 缓存含 r8） | ✅/✅/✅ | ✅/✅/✅ | ✅/✅/✅ | ✅/✅/✅ |
| 抽样 5 件「全部购买」被拒（头饰/发夹/面具/背饰/手持） | ✅ ×5 | ✅ ×5 | ✅ ×5 | ✅ ×5 |
| 商店点击成就待定件不扣款/不入库 | ✅ | ✅ | ✅ | ✅ |

- 重点组合 6 组：B3 全套（含相机清 glasses 后保留 iris/mask）、侧颊面饰×发夹×耳饰共存、B6 面具隐藏 B3 发夹、潜水盔清 B3 眼镜/耳饰/发夹/面具、背饰+手持、旧 B2 白名单组合。
- 人工复核截图：B3 全套、侧颊面饰单件与共存组、扇贝耳坠、潜水盔清件、商店行（180 金币 + 成就待定）、答题页头像均正常，无穿模/缺失/错位。

## 六、截图目录

`reports/dev/xingya-beta9/collectible-b3-shots/`（136 张，每组合 34 张，按 `{430x932|375x812}-dpr{2|3}-…` 命名）：
- `*-tryon-{id}.jpg`（48 = 12 × 4）
- `*-shop-{id}.jpg`（48 = 12 × 4）
- `*-combo-{name}.jpg`（24 = 6 × 4）
- `*-quiz-avatar-a.jpg` / `*-quiz-avatar-b.jpg`（8）、`*-quiz-page.jpg`（4）、`*-shop-overlay.jpg`（4）

## 七、复现步骤与回归建议

1. `npm run test:xingya`（期望 135/135）。
2. `npm run build:h5`，结束后 `git checkout -- src/static/quiz/manifest.json`。
3. `node reports/dev/xingya-beta9/collectible-b3-verify.mjs`（自启 8915 静态服；可加 `ONLY_CTX=430x932-dpr2` 单组合；重跑单组合加 `MERGE_RESULTS=1`；期望 `RESULT ok=true failures=0 contexts=4 shots=136`）。
4. 手动抽查：伙伴页货架「头饰/发夹/耳饰/面具/背饰/手持」B3 新件均为成就待定；逐件试穿；个人页商店行；答题页头像换 B3 发夹重绘。
5. 回归：旧存档/云合并、b4–b8 58 件与 mor-007 隐藏规则、36 件 apparel、旧 8 头饰/20 配饰/8 裤鞋/B2 12 件、潜水盔清件、B2 白名单、列表收藏页（未改动）。
