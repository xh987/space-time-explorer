# 藏品改服装饰品 B4–B8（58 件）接入报告

- 分支：`feat/xingya-beta9`（基线 `8e8abb8`）
- 版本：未改（仍为 `2.1.5-beta.4 / 2018`）；未 push、未打包 APK、未改题库清单
- 接入范围：`xingya-collectible-wearables-b4` ~ `b8`，共 **58 件**（b7 包 `items.json` 实际 10 件，其余各 12 件）
- 新增静态资源：`src/static/xingya-wearables-b4..b8/`（GLB 58 个、头像 282 张 = 39 件 × 6）、`src/static/xingya-thumbs/` 新增 58 张 176 WebP；未复制 QA/try-on/screenshots 等大文件
- 改动文件：
  - `src/v3/collectible-wearables-b4-b8.js`（新增）：58 件目录、批次包信息（大小/SHA）、来源藏品、取景、renderOrder、hideSprout、GLB SHA/字节/包围盒、头像路径、`contentHold`
  - `src/v3/catalog.js` / `src/v3/item-mapping.js`：注册 58 件到 3D 目录与精确映射（`WEARABLES_B4_B8_MODEL_IDS`）
  - `src/v3/wearable-conflicts.js`：新增 `HAIRCLIP_SUPPRESS_HEADWEAR = ['cw8-hat-general-plume']`（兜鍪覆盖发夹锚位隐藏发夹，不删除拥有权）
  - `src/v3/look-snapshot.js`：`AVATAR_RENDER_VERSION` 提升为 `r7-collectible-wearables-b4-b8`
  - `src/utils/partnerItems.js`：58 件进正式目录；`cw4..cw8` 主题透传（avatars/avatars2x、minAvatarSize、sourceBatch、contentHold/shelfHidden）
  - `src/utils/partnerShelf.js`：`shelfItemsOfSlot` 过滤 `contentHold / shelfHidden`，mor-007 不进伙伴页货架与个人页商店可售列表
  - `src/utils/companion.js`：`buyLayer / buyLayers / wearLayer` 对 `contentHold` 返回 `locked`（即使伪造已拥有/授权也不可穿戴）
  - `src/utils/layerMerge.js`：`LAYER_PREFIX` 补齐 `cw3..cw8`（及 `b6-*`）的 headwear/hairClip/ear/mask/glasses/iris/back/tool 前缀，读档/云合并兼容新 ID
  - `tests/xingya-collectible-wearables-b4-b8.test.js`（新增 7 项）；旧测试同步更新精确数量与渲染版本；`tests/xingya-shelf-filter.test.js` 货架期望排除内容审核锁定件；`tests/xingya-thumbs.test.js` 总量预算 720KB → 1100KB（实测约 1.05MB）
  - `reports/dev/xingya-beta9/collectible-b4b8-verify.mjs`、`collectible-b4b8-results.json`、`collectible-b4b8-shots/`（524 张截图）

## 一、包校验与数量说明

| 批次 | 给定大小 | 实测 zip 大小 | 给定 sha256 | 校验 | `items.json` 件数 |
| --- | --- | --- | --- | --- | --- |
| b4 | 12,629,314 | 一致 | `f827084e…d6b3eb` | 一致 | 12 |
| b5 | 13,747,257 | 一致 | `b6a14409…2b8bd3` | 一致 | 12 |
| b6 | 10,764,326 | 一致 | `918deed1…c5faf2` | 一致 | 12 |
| b7 | 10,630,040 | 一致 | `b57180c8…8e76234` | 一致 | **10** |
| b8 | 13,572,986 | 一致 | `b876ba60…169878d` | 一致 | 12 |

- 五包 `SHA256SUMS.txt` 全量校验通过（`sha256sum -c` 均 exit=0、0 FAILED）；运行用 GLB/头像/商品图逐文件哈希与包内 `items.json` 的 `validation.glbSha256` / `glbBytes` 一致（单测覆盖）。
- **数量差异**：任务描述写「b4–b8 共 60 件」，但 b7 包 `items.json`、`models/`、`thumbs/`、`avatars/` 均只有 10 件（`cw7` 共 10 个 ID），其余四包各 12 件 → 实际 **58 件**。实现与测试按包内实际 58 件接入。
- **b3 缺失**：当前分支基线只有 B2 的 12 件（`src/v3/collectible-wearables-b2.js` / `cw2-*`；基线精确 3D 目录 128 件），未检索到 `b3` / `cw3-*` 模块或资源。按「b2、b3 的 24 件已在库，不要重复」未擅自补入 b3（避免与并行分支重复）；如需要在本分支一并补齐 b3，请告知。
- 接入后槽位分布：头饰 5（`cw5-hat-koala` / `cw5-hat-penguin` / `cw7-hat-camel` / `cw7-hat-frog` / `cw8-hat-general-plume`）、发夹 31、耳饰 3、背饰 11、手持 8；仅使用 `headwear / hairClip / ear / back / tool` 现有槽位。
- 与现有 B2 12 件、头饰 8 件、配饰 20 件、裤鞋 8 件、apparel 36 件 ID 零重复（单测断言）。

## 二、锁定与内容审核口径

- 58 件 `unlock.achievementId` 均为 `null`、`achievement` 为 `null`：全部 `achievement:null` + `achievementPending:true`，不写入任何成就 ID、不进入 `ACHIEVEMENT_UNLOCK`，不可金币购买、不自动拥有；货架/商店显示「成就待定」，可试穿。
- **mor-007（`cw4-clip-flag`，五星红旗圆角封装发夹）**：`contentHold:true` + `shelfHidden:true`，`price` 照包内为 `0`。`shelfItemsOfSlot` 在伙伴页货架与个人页商店均不返回它；`buyLayer / buyLayers` 返回 `locked`，`wearLayer` 即使已拥有/授权也返回 `locked`。底层目录与 GLB/头像仍保留入库，等待审核通过后移除锁定放行即可。
- `cw7-clip-may-fourth`（五四印刷页透明封片发夹）包内 `priceSuggestion=0`、`achievementId=null`：按包内价格 0 接入并成就待定锁定，未额外隐藏（任务仅点名 mor-007 不得上架）；0 价成就待定行按现有商店 UI 不显示金币价格、只显示「成就待定」。

## 三、互斥与渲染规则

| 规则 | 实现 / 验收 |
| --- | --- |
| 同槽互斥 | 所有 58 件走既有槽位替换（头饰/发夹/耳饰/背饰/手持各自同槽）；背饰与手持可共存，与上衣/下装/鞋互斥规则不变 |
| 发夹独立层 | `cw4..cw8-clip-*` 只进 `hairClip`，不占 `hair`；与发型/发色共存；31 件全部走独立层 |
| 面具隐藏发夹 | 任意面具（含 `cw2-mask-butterfly`、`b6-mask-*`、旧 `mask-*`）隐藏所有新发夹渲染层（`suppressed-by-mask`），不删除读档/云存档中的发夹 ID；B2 白名单 `cw2-clip-molecule × cw2-mask-butterfly` 仍共存 |
| 潜水盔清件 | `helm-diver` 既有 `clearSlotsOnWear=['glasses','mask','ear','hairClip']` 覆盖新发夹/耳饰；真实佩戴自动摘下，读档/试穿同样抑制 |
| 全包帽/兜 | `hat-hood`、`helm-knight`、`helm-diver` + B2 穿插表隐藏新发夹 |
| 兜鍪 | `cw8-hat-general-plume` 按包内 `suppressVisualSlots: hairClip` 隐藏新发夹渲染（`suppressed-by-headwear` / 同槽互斥摘除发夹），保留眼镜与耳饰 |
| 普通新帽 | 考拉 / 企鹅 / 骆驼 / 趴蛙 4 件与发夹、眼镜、耳饰共存 |
| 背饰/手持 | GLB 根变换已烘焙（`placement` 不叠加）；手持固定右手侧；头/胸取景不显示 back/tool，全屏取景显示 |
| hideSprout | 5 件新头饰按包内 `hideSprout:true` 记录（头饰层本身隐藏星芽） |
| 渲染顺序 | 按包内 `renderOrderHint`：头饰 42 / 发夹 34 / 耳饰 36 / 手持 30 / 背饰 -20；透明材质 `depthWrite=false` |

## 四、存档 / 云合并 / 缓存 / 头像

- 读档：`normalizeCompanionLayers` 接受全部 58 件对应槽位；串槽/未知前缀清空；发型与发夹独立；旧存档缺省新槽为空字符串。
- 云合并：`LAYER_PREFIX` 增加 `cw3..cw8` 前缀，三方合并（base/local/remote）保留各端新增的 hairClip / ear / headwear / back / tool 槽位与 `owned` 并集。
- 缓存键：`outfitHash` 已覆盖 `hairClip / ear / back / tool` 等槽位；`AVATAR_RENDER_VERSION` 提升为 `r7-collectible-wearables-b4-b8`，旧 r6 快照缓存自动失效；被测面具/兜鍪隐藏发夹时，隐藏附件不改变可见搭配签名与快照键。
- 答题页头像：39 件头部件 36/48/64 与 `@2x`（真实 2×：72/96/128）共 234 张浏览器解码通过；答题页全搭配（新帽子+发夹+耳饰+背饰+手持+apparel 上衣/裤/鞋+旧眼镜/虹膜）快照生成成功，本地缓存键含 `r7-collectible-wearables-b4-b8`；换 `cw4-clip-dove → cw8-clip-color-chart` 后快照失效重绘（前后截图不同）。

## 五、单测与构建

| 命令 | 结果 |
| --- | --- |
| `npm run test:xingya` | **130 tests / 130 pass / 0 fail**（原 123 + 新增 `tests/xingya-collectible-wearables-b4-b8.test.js` 7 项） |
| `npm run build:h5` | 构建成功（`dist/build/h5`）；`src/static/quiz/manifest.json` 已恢复，无 diff |

新增 7 项单测覆盖：
1. 58 件 catalog / 商店 / 3D 目录字段与包内 items.json 对齐、槽位/批次/数量/包哈希、无重复 ID、全部成就待定不可购买
2. mor-007 内容审核前不上架：货架与可售列表不显示、底层目录保留、不可购买、伪造已拥有/授权也不可穿戴
3. 互斥规则：发夹独立、同槽替换、任意面具隐藏新发夹保留 ID、B2 白名单、潜水盔清件、兜鍪隐藏发夹、普通帽共存、背饰+手持、旧 B2 互斥
4. 适配器 / WearableRig / 快照缓存键 / renderVersion 提升 / 遮挡附件不污染签名
5. 云合并 / 旧存档 / 串槽 / 缺省 / 新件读档保留 / 内容审核件槽位识别
6. 58 件资产入库校验：GLB SHA256/字节/包围盒/渲染顺序/透明件、176 WebP 商品图、39 件头像 1×/2× 像素
7. 映射汇总（精确 186、成就待定 90）与旧批次（8 头饰 / 20 配饰 / 8 裤鞋 / 8 发色 / B2 12 / apparel 36）回归

## 六、浏览器验收（430/375 × DPR2/DPR3）

脚本：`node reports/dev/xingya-beta9/collectible-b4b8-verify.mjs`
结果：`reports/dev/xingya-beta9/collectible-b4b8-results.json` — **`ok=true`，failures=0，4 组合，524 张截图，consoleErrors=0，failedRequests=0**。

| 指标 | 430×932 DPR2 | 430×932 DPR3 | 375×812 DPR2 | 375×812 DPR3 |
| --- | --- | --- | --- | --- |
| 逐件试穿通过（57 件货架点选 + mor-007 场景直载） | 58/58 | 58/58 | 58/58 | 58/58 |
| 商店行（名称/价格/成就待定） | 57/57 | 57/57 | 57/57 | 57/57 |
| mor-007 不在货架 / 不在商店 | ✅/✅ | ✅/✅ | ✅/✅ | ✅/✅ |
| 头像 36/48/64/@2x 浏览器解码 | 234/234 | 234/234 | 234/234 | 234/234 |
| 重点组合 | 12/12 | 12/12 | 12/12 | 12/12 |
| 旧头饰 / 旧配饰 | 8/8、20/20 | 8/8、20/20 | 8/8、20/20 | 8/8、20/20 |
| 旧裤鞋 / 旧发色 / B2 12 件 / apparel 36 件 | 8/8、8/8、12/12、36/36 | 8/8、8/8、12/12、36/36 | 8/8、8/8、12/12、36/36 | 8/8、8/8、12/12、36/36 |
| 答题页头像（生成 / 换发夹重绘 / 缓存含 r7） | ✅/✅/✅ | ✅/✅/✅ | ✅/✅/✅ | ✅/✅/✅ |
| 商店点击成就待定件不扣款/不入库 | ✅ | ✅ | ✅ | ✅ |
| 伙伴页 5 件抽样全部购买被拒（头饰/发夹/耳饰/背饰/手持） | ✅ ×5 | ✅ ×5 | ✅ ×5 | ✅ ×5 |

- 逐件试穿：57 件从货架点选，状态「试穿中 · 成就待定」、试穿条合计与 items.json 价格一致、场景子对象 itemId 与网格数 >0；`cw4-clip-flag` 因内容审核不上架，无法从货架点选，改由场景直载验证 GLB 渲染（5 网格、可见、截图留存），其货架/商店缺失与购买锁定单独断言。
- 重点组合 12 组：全套新装、普通帽共存发夹×2、兜鍪隐藏发夹保留眼镜耳饰、蝶翼面具隐藏新发夹、B6 面具隐藏新发夹、潜水盔清眼镜/耳饰/发夹/面具、b4/b5/b6/b7-b8 背饰+手持、旧 B2 白名单组合。
- 人工抽检 58 张逐件试穿拼图（contact sheet）与关键组合/商店行/答题页头像截图：无空白、缺失渲染或明显错位；偶发并发+DPR3 下 8s 组合截图超时（4 次，均为截图等待而非校验失败），已统一将截图阈值放宽至 30s 并重跑 DPR3 两组合，最终 `failures=0`。

## 七、截图目录

`reports/dev/xingya-beta9/collectible-b4b8-shots/`（524 张，按 `{430x932|375x812}-dpr{2|3}-…` 命名，每组合 131 张）：
- `*-tryon-{id}.jpg`（232 = 58 × 4）：58 件逐件试穿/直载
- `*-shop-{id}.jpg`（228 = 57 × 4）：57 件商店行（成就待定/价格）
- `*-combo-{name}.jpg`（48 = 12 × 4）：重点组合
- `*-quiz-avatar-a.jpg` / `*-quiz-avatar-b.jpg`（8）：答题页头像前后
- `*-quiz-page.jpg`（4）、`*-shop-overlay.jpg`（4）

## 八、复现步骤与回归建议

1. `npm run test:xingya`（期望 130/130）。
2. `npm run build:h5`，结束后 `git checkout -- src/static/quiz/manifest.json`。
3. `node reports/dev/xingya-beta9/collectible-b4b8-verify.mjs`（自启 8914 静态服，4 组合并发 2 约 15–25 分钟；可加 `ONLY_CTX=430x932-dpr2` 单组合；重跑单组合加 `MERGE_RESULTS=1` 合并结果；期望 `RESULT ok=true failures=0 contexts=4 shots=524`）。
4. 手动抽查：伙伴页货架「发夹/头饰/耳饰/背饰/手持」新件均显示成就待定；检查「五星红旗圆角封装发夹」不在货架与个人页商店；逐件试穿；答题页换新发夹头像重绘。
5. 重点回归：旧存档/云合并（新增 `cw3..cw8` 前缀 + tool 槽位）、旧 8 头饰/20 配饰/8 裤鞋/8 发色/B2 12 件/apparel 36 件、潜水盔清件、B2 发夹×蝶翼面具白名单、面具隐藏新发夹、兜鍪隐藏发夹、列表收藏页（未改动）。
