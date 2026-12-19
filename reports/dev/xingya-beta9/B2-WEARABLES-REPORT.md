# beta.10：藏品改服装饰品 B2（12 件）接入 + 独立 hairClip 层

- 仓库：`space-time-explorer`，分支 `feat/xingya-beta9`
- 基线：`049b727`（含重启换装修复、收藏列表小厚卡、详情大厚卡）
- 版本号：未改（保持 `2.1.5-beta.4 / 2018`）
- 范围：仅本地提交，不 push、不打包 APK

## 1. 输入校验

- 共享目录：`/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/xingya-collectible-wearables-b2/`
- ZIP：`xingya-collectible-wearables-b2.zip`，11,522,199 B，SHA256 `8e60a68fbf0d80a6be2e2ff82990077149ae86b998cea03d9f6dc4c40b6ffdb3`（与用户给出值一致）
- 包内 `SHA256SUMS.txt` 全量校验通过；12 个 GLB 原样入库，SHA256 一致。

## 2. 12 件接入清单（条目/价格按包内 items.json）

| id | 名称 | 槽位 | 价格 | 来源藏品 | 头像 |
|---|---|---|---:|---|---|
| `cw2-hat-nest` | 栖枝鸟巢帽 | headwear | 220 | `bio-014` 鸟巢模型 | 36/48/64 + 2× |
| `cw2-hat-fox` | 趴趴狐头顶帽 | headwear | 260 | `geo-013` 北极狐挂件 | 36/48/64 + 2× |
| `cw2-clip-satellite` | 东方红卫星发夹 | **hairClip（新）** | 200 | `his-020` 东方红一号模型 | 36/48/64 + 2× |
| `cw2-clip-constitution` | 宪法书签流苏发夹 | **hairClip（新）** | 180 | `mor-001` 宪法书签 | 36/48/64 + 2× |
| `cw2-clip-molecule` | 分子彩球发夹 | **hairClip（新）** | 160 | `che-011` 分子模型 | 36/48/64 + 2× |
| `cw2-clip-coin` | 半两方孔发扣 | **hairClip（新）** | 180 | `his-004` 半两钱 | 36/48/64 + 2× |
| `cw2-ear-leaf` | 叶脉垂坠耳饰 | ear | 140 | `bio-001` 叶脉书签 | 36/48/64 + 2× |
| `cw2-ear-crystal` | 明矾晶簇耳坠 | ear | 160 | `che-004` 明矾晶体 | 36/48/64 + 2× |
| `cw2-mask-butterfly` | 蝶翼侧颊面具 | mask | 180 | `bio-009` 蝴蝶翅 | 36/48/64 + 2× |
| `cw2-back-yarn` | 毛线团小背包 | back | 240 | `geo-004` 羊毛线 | — |
| `cw2-tool-compass` | 航海罗盘握具 | tool | 200 | `geo-020` 环球航海罗盘 | — |
| `cw2-tool-sand` | 撒哈拉沙瓶握具 | tool | 180 | `geo-017` 撒哈拉沙瓶 | — |

### 成就绑定为 null 的处理

- 12 件 `achievement` / `unlock.achievementId` 均为 `null`：**未伪造任何成就 ID**，未写入 `ACHIEVEMENT_UNLOCK`。
- 按锁定处理：`achievementPending: true`，`condition = 成就绑定待定（暂按锁定处理）`（`item-mapping` 记为 `achievement-pending` / `missing-definition`）。
- 商店保留 items.json 价格并展示（`200 金币` 等）+「成就待定」不可购买按钮；`buyLayer` / `buyLayers` 返回 `locked`，不扣金币、不入库；`wearLayer` 拒绝；试穿（`try-on`）正常且不落存储；伙伴页/答题页快照仅在库存已包含该 id 时才会渲染（正常流程不产生）。

## 3. 独立 hairClip 层

- 新增独立槽 `hairClip`（中文「发夹」），不复用 `hair`/`hairstyle`；贯穿：
  - `src/v3/collectible-wearables-b2.js`（12 件目录，`theme:'cw2'`）
  - `src/v3/catalog.js`（`SLOT_ORDER` / `SLOT_NAMES` / `SLOT_RENDER_ORDER` / `ITEM_MAP`）
  - `src/v3/wearables.js`（`RIG_SLOTS` 新增 `hairClip`、`ear`；cw2 手持直接挂 avatar root，沿用 v1 右手 +X 世界坐标，不套 `handR` 局部骨骼；GLB 根变换已烘焙，不叠加 `placement`）
  - `src/utils/partnerItems.js`（`SLOT_NAMES` / `SLOT_ITEMS.hairClip` / `WARDROBE_SLOTS` / 正式货架 / 商店分组自动出现「发夹」）
  - `src/utils/layerMerge.js`（默认存档 `hairClip:''`、`LAYER_PREFIX['hairClip']=['cw2-clip-']`、云合并保留）
  - `src/v3/avatar-cache-key.js`（`OUTFIT_SLOT_ORDER` 加 `hairClip`）
  - `src/v3/look-snapshot.js`（`AVATAR_RENDER_VERSION = r5-beta10-collectible-wearables-b2`，旧头像缓存失效）
  - `src/components/XingyaThumb.vue`（单件头部头像回退扩到 headwear/hairClip/ear/mask；DPR≥1.5 优先使用 2× 头像）
- 2D `partnerCatalog` 不新增 2D 贴图，`layerStack` 忽略新 3D 槽；H5 走 3D 快照与实时舞台。

## 4. 按实际佩戴位置的互斥（不穿插）

依据 `v1-normalized-avatar-root` 下模型顶点/包围盒实测（三角面级穿插检测）：

- **发夹 ↔ 耳饰**：发夹 y≈3.40–4.19，耳饰 y≈2.76–3.34（垂直间隙≥0.06），实测无穿插 → **可共存**（与包内规则一致）。
- **发夹 ↔ 眼镜/面饰**：所有 3D 眼镜/面具与 4 个发夹实测无三角面穿插；蝶翼侧颊面具在右颊 y≤3.25 → **可共存**（面饰 R1 仍会卸眼镜；蝶翼不遮眼，可与 iris 共存，不清 mouth/beard）。
- **发夹 ↔ 头饰**：按件判定，不搞一刀切：
  - 全包头盔/帽兜（`helm-diver`、`hat-hood`、`helm-knight`）隐藏全部发夹；`helm-diver` 的 `clearSlotsOnWear` 新增 `hairClip`（仍清眼镜/面具/耳饰，潜水盔行为保持）。
  - 实测穿插表（`src/v3/wearable-conflicts.js`）：
    - `cw2-clip-satellite`：`hat-paper-boat`、`hat-magnifier`、`helm-diver`
    - `cw2-clip-constitution`：`geography-hat`、`hat-paper-boat`、`helm-diver`、`hat-rocket`
    - `cw2-clip-molecule`：`geography-hat`、`hat-paper-boat`、`hat-magnifier`、`helm-diver`、`cw2-hat-fox`
    - `cw2-clip-coin`：`helm-diver`
  - 其余可共存，例如 `hat-rocket + satellite`、`hat-paper-boat + coin`、`crown-cards + constitution`、`cw2-hat-nest + satellite/molecule`、`cw2-hat-fox + coin`。
- **耳饰 ↔ 面饰**：`cw2-ear-crystal`（右耳）与 `cw2-mask-butterfly`（右颊蝶翼）实际穿插 → 互斥；`cw2-ear-leaf` 与蝶翼共存。
- **手持**：`cw2-tool-compass` / `cw2-tool-sand` 同占 `tool` 单槽，与既有 `b6-tool-pencil` 同槽互斥，试穿/换装新件替换旧件。
- **背饰**：`cw2-back-yarn` 占 `back` 槽，与 `back-expedition` 等既有背饰同槽互斥。
- 读档确定性：头饰占先隐藏冲突发夹，面具占先隐藏冲突耳饰；穿戴/试穿时新件优先并返回被替换槽位。

## 5. 资源入库

- `src/static/xingya-wearables-b2/models/`：12 GLB（5,023,852 B）
- `src/static/xingya-wearables-b2/avatars/`：9 件头部商品 × 36/48/64 × 1×/2× = 54 PNG（381,745 B）
- `src/static/xingya-thumbs/cw2-*.webp`：12 张 176×176 RGBA WebP（84,076 B）；缩略图总预算按新总量由 500KB 上调为 560KB（92 张合计 535,742 B）

## 6. 验证结果

### 单元测试

- `npm run test:xingya`：**112 tests / 112 pass / 0 fail**（新增 `tests/xingya-beta10-wearables-b2.test.js` 6 组用例，覆盖目录/价格/锁定、独立层与云合并、位置互斥矩阵、适配器/渲染器/快照、资产 SHA/包围盒/头像 1×2×、旧批次与映射汇总）。
- `npm run build:h5`：通过（内含 `check-quiz`）；构建后已 `git checkout -- src/static/quiz/manifest.json`。
- `npm run check-version`：仍为基线既有失败（`package.json` 为 `2.1.5-beta.4`、`updates/version.json` 为 `2.1.4/2014`），本次按要求**不改版本号**，未触碰相关文件。

### 浏览器验收（430×932 / 375×812）

脚本：`reports/dev/xingya-beta9/wearables-b2-verify.mjs`；结果：`wearables-b2-results.json`（`ok=true`，两个视口均 `failures=0 / consoleErrors=0 / failedRequests=0`）。

- 伙伴页：发夹行独立 4 件、发型不受影响；头饰行 8 件旧头饰 + B2 2 件；耳饰/面具/背饰/手持均上架；12 件缩略图加载、状态「成就待定」；8 发色保留。
- 12 件逐件点击试穿：全部主舞台即时显示、试穿条合计金币正确、取帧成功；锁定件点「全部购买」被拒绝（不扣币/不入库/不穿戴）。
- 放大预览复用同一场景（created/active 不变、canvas 仍 1 个）。
- 全量组合回归：旧 8 头饰（含潜水盔清槽、嫩芽隐藏、发型隐藏）、旧 20 配饰、8 裤鞋、8 发色、12 件 B2 逐件 3D 加载、12 组关键互斥/共存组合均为 0 失败。
- 答题页头像：带入 B2 头部 4 件生成快照 `data:image`；换发夹后快照签名失效并重绘（长度变化）。
- 商店：共 14 组（新增「发夹:4」）；12 件逐行显示名称、items.json 价格、「成就待定」按钮；点锁定件不扣币/不入库/不穿戴。
- 收藏联动：来源 12 件藏品均来自现有收藏数据；伙伴页「旅途收藏」最近展示 3 件来源藏品；收集册显示 `已收集 12/100`，12 件来源藏品均为已拥有状态（共 100 格、5 学科、无 canvas）。

### 截图（`reports/dev/xingya-beta9/wearables-b2-shots/`，56 张）

- 试穿：`{430x932,375x812}-tryon-cw2-*.png`（12 件 × 2 视口 = 24 张）
- 商店：`{430x932,375x812}-shop-cw2-*.png`（12 件 × 2 视口 = 24 张）
- 辅助：`{视口}-companion-tryon-ui.png`、`-shop-overlay.png`、`-quiz-avatar.png`、`-collection.png`（各 2 张）

## 7. 影响范围与回归关注点（给测试）

- 新槽位 `hairClip`：伙伴页货架/试穿、商店分组、存档与云合并、头像快照缓存键。
- 改动的既有逻辑：
  - `helm-diver.clearSlotsOnWear` 增加 `hairClip`（原 glasses/mask/ear 不变）。
  - `resolveFaceMutex` 末尾追加按位置互斥归一（头饰优先隐藏发夹、蝶翼面具优先隐藏晶簇耳坠）。
  - `AVATAR_RENDER_VERSION` 升到 `r5-beta10-collectible-wearables-b2`（旧快照缓存一次性失效）。
  - 商店行：`achievementPending` 但 `price > 0` 时仍显示价格数字（b6 两件 0 金币待定不受影响）。
  - 缩略图测试预算 500KB → 560KB（新增 12 张）。
- 复现/回归步骤：直接运行 `node reports/dev/xingya-beta9/wearables-b2-verify.mjs`（需先 `npm run build:h5`）；单测 `npm run test:xingya`。
- 限制说明：12 件当前按用户要求锁定，正常玩法不可购买/穿戴，仅商店展示 + 试穿预览；后续如产品给出正式成就/解锁绑定，只需替换 `collectible-wearables-b2.js` 的锁定字段并移除 `achievementPending`（价格已就位）。

## 8. 发布 H5 归档

- 从本报告所在最终 commit 干净重建 `dist/build/h5`，打包顶层 `h5/` 的 tar.gz 到共享盘：
  `/trae/shared/agv2_10b21fe8115d8d09e9621095cb8c38cfd3dcc59b/xingya-beta10/`
- 归档路径、大小、SHA256、文件数、commit 详见本次交付回报（归档不在仓库内，不提交构建产物）。
