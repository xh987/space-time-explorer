# beta.9 收藏页形式 B（映射驱动 + 顶部厚卡 + 五列图鉴 + 详情单件实时 3D）

- 分支：`feat/xingya-beta9`
- 未 push、未打包、未改版本号（仍 `2.1.5-beta.4 / 2018`）

## 改动内容

1. **映射驱动**（`src/packageQuiz/collection/object-assets.mjs` + `collection-object-map.json`）
   - 每个 `collectible id` 映射为 `{ glb, list, detail, fit, ... }`；`list` / `detail` 同时支持 `webp`、`png` 与可选 `width/height`；相对路径拼 `OBJECT_IMAGE_ROOT`，绝对 URL 原样使用。
   - 现有 4 件 3D（bamboo / compass / achievement / locked）保留 **286 列表图 + 512 详情图**；新批次映射省略 `width` 时列表按默认 **256** 解析（`DEFAULT_LIST_IMAGE_SIZE=256`），容器只用 100% + `aspectFit` 自适应，不写死 286/256 尺寸、不重出旧图。
   - 缺字段/加载失败逐级回退：**WebP → PNG → 原 2D（item.asset / legacyAsset）→ `/static/collect/placeholder.webp`**；缺 `glb` 时 `glbUrl=null`、不启用实时 3D。
   - 后续新增批次只需加资源 + 在映射对象/JSON 中加 id 条目，不需要改 `collection.vue` / `CollectionObjectImage.vue`；未映射的 98 件继续走原 2D（`legacy-2d`）。

2. **页面形式 B**（`collection.vue` / `CollectionObjectImage.vue`）
   - 顶部四张精选厚卡保留：`rotateX(7deg) rotateY(-22deg)`、8 层 `.paper-sheet`、8px 总厚参数不变；四卡分别显示竹简 / 指南针 / 挑战三百星 / 未发现（通用星印）。
   - 下面五列图鉴保持 5 列网格；列表只渲染静态图（mapped 用 `list` 286 WebP/PNG，未映射旧件走 2D，未获得统一 `assets/list/locked.webp`），列表层不动态 import viewer、不建 canvas/WebGL/GLB 请求。
   - 详情静态图从 192rpx 放大到 **420rpx**（430 实际 241px、375 实际 210px，约为列表缩略图 4.4 倍），先显示静态 512 图；实验开关 `实时 3D（实验）` 保留且默认关。
   - 未获得：只给通用星印，详情名「未发现」、真实 intro 替换为通用解锁文案，不显示真实名称/编号/轮廓/简介；不请求 GLB；锁定态、残片角标、三种兑换按钮（通用换专属 3:1 / 专属兑换 / 通用兑换）、老存档结构不变。

3. **详情单 canvas + 关闭释放**（`collection.vue` + 复用 `collection-live-viewer.js` 的 `destroySharedCollectionViewer`）
   - 只有打开已拥有且映射含 `glb` 的详情并手动开启实验开关时，才在详情槽内挂 1 个 canvas 并动态请求 1 次 GLB。
   - 关闭实验开关、切换详情、关闭弹层、`onHide`、`onUnmounted` 或加载失败均调用 `destroySharedCollectionViewer()` → viewer `close()` + `renderer.dispose()` + `WEBGL_lose_context.loseContext()`，并清空 DOM canvas 与 slot。
   - 增加 `liveRequestSeq` 防止快速开关/关闭弹层后的异步竞态把旧 canvas 挂回或误改新请求状态。

## 验证数字

- `npm run test:xingya`：**83/83 pass**（新增 `tests/xingya-beta9-collection-map.test.js` 4 条：映射形状与 JSON 同步、现有 286/新批次 256 与容器自适应、缺字段四级回退/缺 glb、页面单 canvas 释放与厚卡参数）。
- `npm run build:h5`：成功（已还原 `src/static/quiz/manifest.json`）。
- 浏览器断言 `collection-verify.mjs`：**430×932 PASS、375×812 PASS、fallback 3 例 PASS**（结果 `collection-verify-results.json`，截图 `collection-shots/`）：
  - 厚卡：4 张、每张 8 层、`data-fixed-view=7/-22/0`、computed transform 与 `rotateX(7deg) rotateY(-22deg)` 完全一致；已获得卡详情图 512，未获得卡 `NO. ???` + `rendered/locked.webp`。
  - 列表：首屏 9 件、展开 20 件；首行 5 列（430 x=[28,103,178,253,328]，375 x=[24,89,155,220,286]）；竹简/指南针列表 `bamboo.webp` / `compass.webp` `naturalWidth=286`；旧件 `his-001.webp`；未获得全部 `locked.webp` + 残片角标 + 名称「未发现」、无真实编号/旧图；列表层 canvas=0、WebGL created=0、GLB 请求=0、无 `.collection-live-slot`。
  - 详情静态：`rendered/bamboo.webp` `naturalWidth=512`，图像舞台 430=241px / 375=210px vs 列表缩略图 55px / 48px；默认 canvas=0、GLB=0、开关文案 `实时 3D（实验）`。
  - 详情实时 3D：开启后 canvas 恰好 1 个、尺寸 241×241 / 210×210、GLB 请求 `models/bamboo.glb` 恰好 1 次；关闭开关 canvas=0 且 lost=1；重开 canvas=1/created=2；关闭弹层 canvas=0/lost=2/liveSlots=0；再开指南针 canvas=1/created=3、请求 `compass.glb`，关闭后 canvas=0/lost=3。全程无 locked.glb / achievement.glb 请求。
  - 未获得详情：`rendered/locked.webp` `naturalWidth=512`、开关=0、canvas=0、无 GLB、名称「未发现」、无真实名称/编号/简介、兑换按钮文字为 `[通用换专属 3:1, 专属兑换 24, 通用兑换 72]`。
  - 老存档：交互后 `owned`（his-005/his-009/his-001）、`fragments=42`、`exclusive`、`achievements` 均未变，`challenge_star_300` 未写入 `owned`；两视口 console error 为 0。
  - 浏览器回退链路（拦截请求实测）：
    - 拦截 list/detail `bamboo.webp` → 列表/详情落 `bamboo.png`（286/512）；
    - 再拦截 `bamboo.png` → 落 `his-005.webp`（192）；
    - 再拦截 `his-005.webp` → 落 `placeholder.webp`（192）。
- 截图：`collection-shots/{430x932,375x812}-collection-list.png`、`*-detail-static.png`、`*-detail-live.png`、`*-detail-locked.png`。
