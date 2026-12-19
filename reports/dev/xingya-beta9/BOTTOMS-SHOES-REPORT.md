# 裤装与鞋首批接入报告（feat/xingya-beta9）

- 输入包：共享盘 `/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/xingya-bottoms-shoes-batch1/xingya-bottoms-shoes-batch1.tar.gz`
  - 大小 16,138,707 B，SHA256 `95f46377b57018f561ebd373d7dfb7cb1da82c16d5bf1b988f31efebbdb08c0c`；包内 `SHA256SUMS` 校验通过
  - 8 件 GLB 1,452–6,208 面，合计 28,036 面（`bot-pants` 1452 / `bot-cargo` 3252 / `b7-bottom-cloud-jogger` 3484 / `b7-bottom-star-shorts` 1792 / `shoe-sneaker` 4264 / `shoe-boot` 3648 / `shoe-tall` 3936 / `b7-shoe-orbit-runner` 6208）
- **基础 GLB 与原始 mask 未改**：`xingya-base.glb` SHA256 仍 `c12e55be…9dd51`，`xingya-mask.png`（含 beta.9 头发 role5=91,289 像素）仍 `3f50fcd7…895c`
- 未 push、未打包、未改版本号（仍 `2.1.5-beta.4 / 2018`）

## 1. 接入清单（5 旧复用 + 3 新条目）

| id | 名称 | 槽位 | 状态 | 价格 | 面数 | GLB | 商品图 | 缩略图 |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| bot-pants | 长裤 | bottom | 旧商品复用 | 150 | 1452 | `xingya-bottoms-shoes/bot-pants.glb` | 176 PNG | 176 WebP |
| bot-cargo | 工装裤 | bottom | 旧商品复用 | 190 | 3252 | `…/bot-cargo.glb` | 176 PNG | 176 WebP |
| b7-bottom-cloud-jogger | 云朵束脚裤 | bottom | 新设计新条目 | 180 | 3484 | `…/b7-bottom-cloud-jogger.glb` | 176 PNG | 176 WebP |
| b7-bottom-star-shorts | 星章短裤套装 | bottom | 新设计新条目 | 170 | 1792 | `…/b7-bottom-star-shorts.glb` | 176 PNG | 176 WebP |
| shoe-sneaker | 帆布鞋 | shoes | 旧商品复用 | 120 | 4264 | `…/shoe-sneaker.glb` | 176 PNG | 176 WebP |
| shoe-boot | 短靴 | shoes | 旧商品复用 | 150 | 3648 | `…/shoe-boot.glb` | 176 PNG | 176 WebP |
| shoe-tall | 长靴 | shoes | 旧商品复用 | 180 | 3936 | `…/shoe-tall.glb` | 176 PNG | 176 WebP |
| b7-shoe-orbit-runner | 星轨运动鞋 | shoes | 新设计新条目 | 200 | 6208 | `…/b7-shoe-orbit-runner.glb` | 176 PNG | 176 WebP |

- 新增 `src/v3/bottoms-shoes-catalog.js`；8 件进入 `ITEM_MAP`、`EXACT_MODEL_IDS`（37→45）、`SLOT_ORDER`（`top` 后新增 `bottom`/`shoes` 独立双槽）、`SLOT_RENDER_ORDER`（bottom=1、shoes=2）、`RIG_SLOTS`（anchor=avatar-root，不再套 position/rotation/scale）。
- `partnerItems.js`：旧 5 件沿用原 `BOTTOM`/`SHOES` 条目与原价；仅新增 `b7-bottom-cloud-jogger`(180)、`b7-bottom-star-shorts`(170)、`b7-shoe-orbit-runner`(200) 3 条。`shelfItemsOfSlot` 下衣 4 件、鞋 4 件，`bot-skirt` 仍不上架；旧 5 件不重复、不改价。
- 货架 chip：`visibility='full'`、`minSize=327`，仅在全身档显示，提示「答题页不显示」；缩略图走 `xingya-thumbs/<id>.webp`（176），透明商品图 `xingya-bottoms-shoes/products/<id>-176.png`（176×176）。
- `look-adapter.js`：精确保留 `bottom`/`shoes` 双槽，未知 ID 忽略并记录 `not-3d`，不做学科主题替代；`lookSnapshotKey` 随裤/鞋变化；`AVATAR_RENDER_VERSION` 提升为 `r4-beta9-bottoms-shoes-b1`（包内 §6 要求，旧缓存失效一次）。

## 2. 关键：上衣染色之后合成下半身（pants=2 / boots=3）

- **不改基础 GLB、不改原 `xingya-mask.png`**；补充下半身 mask 按包内候选落为独立文件 `src/static/xingya-lower-mask.png`（SHA256 `c6643cf5…4bf6`，role 计数 0:1,645,743 / 1:2,020,903 / 2:124,038 / 3:359,882 / 4:43,738 / 5:0）。
- `src/v3/lower-layers.js`（移植包内 `source/lower-layers.js`）：
  - `resolveLowerRecolor({ bottom, shoes })`：
    - 长裤 + 低帮鞋：`boots` 涂裤色（不露旧靴）；
    - 长裤 + 短靴/长靴：`boots` 涂靴色；
    - 短裤 + 低帮鞋：`pants=肤色 #f0c3a7`、`boots=袜子色 #f3ecd9`（帆布鞋）或肤色（星轨运动鞋），不露原长裤/旧靴；
    - 短裤 + 靴：`pants=肤色`、`boots=靴色`；
    - 仅下装：`pants` 按裤型，`boots` 用下装自带 `baseRecolor.boots`（长裤深裤色 / 短裤奶白袜色），避免露出默认棕靴；
    - 仅鞋：`pants=肤色`、`boots` 按鞋规则；
    - 无裤无鞋 / 仅上衣：`unchanged`，不触碰下半身，保持原逻辑。
  - `paintLowerRegions(image, lowerMask, {pants, boots})`：保留原贴图明暗（0.72–1.24），仅覆盖 role2/3；尺寸不一致直接抛错。
- `base-cache.js`：同时加载原 mask 与补充 lower mask；新增 `getAvatarOutfitTextureSync({topColor, bottomId, shoesId})`：先 `recolorXingyaImageData`（上衣/发色/原 role），再 `paintLowerRegions`；无裤无鞋时仍走原 `getTopOutfitTextureSync` 缓存路径。
- `scene.js`：`applyTopColor` 改为按 `top|bottom|shoes` 键判断并确保 `loadAvatar/reset` 后重新应用；材质 map 指向合成贴图；不新增 canvas/场景。

## 3. 校验结果

- `npm run test:xingya`：**96/96 pass**（新增 `tests/xingya-bottoms-shoes.test.js` 7 组 + B07 collection 测试）：
  - 8 件 GLB 面数/体积/根节点/不透明/BLEND 数量/坐标；`parseAccessoryGlb` 核对世界包围盒：裤腰线 0.981、鞋底 minY 0.004–0.012；基础 GLB/原 mask SHA 与下半身 mask 统计；
  - 4 裤 × 4 鞋（含短裤/长裤/低帮/长靴）颜色解析全组合；合成顺序（上衣染色→下半身覆盖）role0/1/4/5 不被改写；`look` 双槽、可见性、缓存键、renderVersion；
  - 购买/穿戴/试穿：新设计扣 180/170/200、旧商品仍 150/190/120/150/180，裤鞋双槽并存，5 旧件唯一不重复。
- `npm run build:h5`：成功（已还原 `src/static/quiz/manifest.json`）。
- `bottoms-shoes-verify.mjs`（`bottoms-shoes-results.json`，截图 `bottoms-shoes-shots/`）：**430×932 PASS、375×812 PASS**：
  - 货架「下衣 / 鞋」各 4 件、176 WebP 缩略图、已拥有状态与「答题页不显示」提示；点击「星章短裤套装」+「帆布鞋」后主舞台即时换上（UI 试穿流程）。
  - **全部上衣组合**：7 件上衣（5 学科 + top-robe/top-jacket）× 4 裤 × 4 鞋 = **112/112 组合两视口通过**；每个组合校验 look、GLB 子节点 mesh、材质 map；抽检 28 组贴图颜色：pants/boots 颜色顺序与目标一致（不露原长裤/旧靴），衣摆 role1 像素不被下半身覆盖（漂移 ≤3）。
  - 8 件裤鞋场景内包围盒（扣除角色呼吸浮动）：裤腰 0.9877–0.998 位于腰线、鞋底 0.020–0.029 贴地，无悬空/穿地；面数与 GLB 一致。
  - 发色 `hc-ink`（`hairVisible=true`）、头饰、眼镜、虹膜叠加正常；主舞台 1 个 `.xa-stage` / 1 canvas；缩略图正常。
  - 答题页头像：挂件头像快照正常显示（quiz 取景只含头部，裤鞋不出现）；收藏页 3D 陈列 4 卡、13 个对象图均加载无破图、console error=0。
- 回归：
  - `reports/dev/xingya-perf/assert.mjs` 430×932 / 375×812 均 PASS（8 头饰、20 配饰、预览、答题页、收藏展示）。
  - `reports/dev/xingya-beta9/verify.mjs` 430×932 / 375×812 均 PASS（发色 8 款答题页/收藏/形象对比）。
  - 收藏映射：B01–B07 全部 70 件映射单测通过（`b06` 回归后新增 B07 生物 10 件，见 B07 报告）。
- 截图：`bottoms-shoes-shots/{430x932,375x812}-{wardrobe,long-low,jogger-runner,shorts-low,shorts-tall,cargo-boot,shorts-runner,quiz}.png`。
- 复现/回归点：
  1. 伴侣页全身档穿「星章短裤套装 + 帆布鞋 / 星轨运动鞋」，确认腿/旧靴区为肤色/袜色，无米色长裤或棕色旧靴残留；
  2. 穿长裤 + 低帮鞋确认裤脚到鞋面之间仍为裤色；
  3. 切换任意上衣与发色，确认上半身染色正常、衣摆边界无串色；
  4. 答题页头像（任一学科）不出现裤鞋，收藏页列表无异常。
