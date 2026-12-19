# B04 收藏 3D 接入报告（feat/xingya-beta9，地理 20/20）

- 输入包：共享盘 `/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/collectibles-B04-20261219/ste-collectibles-B04-geography-10-v1.zip`
  - 大小 2,083,123 B，SHA256 `96330d6c3e97ff126b7cc714b8607b8d423ddf3f2db2797f92339c1cb3ba2f9e`，与设计交付一致
  - 10 件 `geo-011`–`geo-020`；合计 **49,876 面 / 4,840,988 B（4.617 MiB）**
- 未 push、未打包、未改版本号（仍 `2.1.5-beta.4 / 2018`）

## 1. 映射与资产校验

| id | 名称 | 稀有度 | 面数 | GLB 字节 | 相机 distance | 重点 |
| --- | --- | --- | ---: | ---: | ---: | --- |
| geo-011 | 风车模型 | rare | 9580 | 925724 | 6.16274 | 四帆对称、塔身直立接地 |
| geo-012 | 波斯地毯 | rare | 5376 | 521168 | 5.1848 | 直立薄片、流苏在 bounds 内 |
| geo-013 | 北极狐挂件 | rare | 4956 | 480720 | 6.15093 | 挂环朝上、正面 +Z、节点有限 |
| geo-014 | 大堡礁珊瑚 | rare | 6660 | 643584 | 5.53735 | 岩座接地、枝干直立 |
| geo-015 | 亚马孙树叶标本 | rare | 4228 | 412016 | 5.38026 | 叶片直立、无裁切 |
| geo-016 | 青藏牦牛毛 | rare | 6068 | 586744 | 5.53741 | 毛束完整 |
| geo-017 | 撒哈拉沙瓶 | rare | 2688 | 264964 | 6.13556 | 沙瓶透明层（1 个 BLEND 材质）、瓶底平 |
| geo-018 | 极地冰芯模型 | epic | 2624 | 256852 | 5.88664 | 透明冰层（3 个 BLEND 材质）、底座接地 |
| geo-019 | 死海盐晶 | legendary | 1960 | 191512 | 5.89954 | 盐晶簇完整 |
| geo-020 | 环球航海罗盘 | mythic | 5736 | 557704 | 5.52827 | 罗盘盘面/指针完整 |
| 合计 | 10 件 | | **49876** | **4840988** | | |

- 10 件 30 个文件逐个核对 mapping `sha256` 全部一致；GLB 面数、字节与 mapping 一致；WebP 20 张尺寸均为 256/768。
- 所有节点 translation/rotation/scale/matrix 与 POSITION min/max 均有限，无 NaN/Infinity。
- `collection-object-map.json` 新增 `batches[3]`（B04），progress 更新为 `history 20/20; geography 20/20; allCollectibles 40/100; remaining 60`；未映射藏品 60。页面代码未改。

## 2. 重点件核对（朝向/接地/透明/北极狐回读）

- 单测 `tests/xingya-beta9-collection-map.test.js`（**86/86 pass**）新增 B04 几何断言：
  - geo-011 风车：bounds `[-1.07407,-1.2,-0.61068]/[1.07407,1.19891,0.61068]`，minY=-1.2 接地，宽 > 2、高 > 深，直立；统一机位下投影 NDC ≤ 0.785 且 ≥ 0.65。
  - geo-012 地毯：bounds `[-0.84397,-1.2,-0.09913]/[0.84397,1.2,0.09913]`，minY=-1.2，高 > 宽 > 厚度×5，直立薄片不歪倒。
  - geo-014 珊瑚：bounds `[-0.86931,-1.01523,-0.49882]/[0.86931,1.2,0.52494]`，高 > 宽 > 深，底座最低点 -1.015 落在安全区内。
  - geo-018 冰芯：bounds `[-0.59871,-1.2,-0.59871]/[0.59871,1.2,0.59871]`，minY=-1.2 接地，X≈Z、高 > 宽；3 个透明材质（alphaMode=BLEND），根节点 `up:+Y / front:+Z`。
  - geo-017 沙瓶：1 个透明（BLEND）材质，瓶底接地。
  - 透明件（geo-017/018）在实时渲染与静态 768 图中层次正常，无深度撕裂或文字/贴图闪烁问题。
- 北极狐挂件（geo-013）：核对包内 `fox-transform-check.json`（result PASS，`renderedFromFinalGlb: true`）：
  - 回读节点数 7（GLB JSON 内 6 个：root + 5 mesh；运行时 GLTFLoader 追加 AuxScene 后为 7），顶点 14,868，三角面 4,956。
  - bounds `[-0.81959,-1.2,-0.66453]/[0.94597,1.2,0.66453]`，与包内回读一致；root extras `up=+Y, front=+Z`。
  - 实时画面正面朝向 +Z 镜头、挂环在顶部、耳/脸/尾巴比例正常，无悬空穿地感（挂件本身无底座，以底部 -1.2 对齐安全区）。
- 截图人工核对：
  - 列表地理 20 件全部命名+256 图正常，五列四行，学科显示「20/20 已集齐」。
  - 风车四帆展开、塔身立起；地毯直立、流苏上下完整；珊瑚立于岩座；冰芯透明层+金属环+底座正常；北极狐挂件完整。
  - 实时 canvas 截图（风车/北极狐）无裁切/黑屏。

## 3. 验证结果

- `npm run test:xingya`：**86/86 pass**。
- `npm run build:h5`：成功（已还原 `src/static/quiz/manifest.json`）。
- `batch-verify.mjs --batch B04`（`b04-results.json`，截图 `b04-shots/`）：**430×932 PASS、375×812 PASS**：
  - 列表：地理 20 格全部 256 静态图 20/20、名称顺序 `geo-001..geo-020` 正确、无锁定尾件；列表 canvas=0、WebGL created=0、GLB=0、无实时槽；五列（430/375 各 5 列）。
  - 详情 5 件：风车/地毯/珊瑚/冰芯/北极狐静态 `images/detail-768/*.webp` 768；默认开关关、canvas=0、GLB=0；实时 3D 风车/北极狐各新增 1 canvas/1 上下文/1 次对应 GLB，关闭后 canvas=0 且 lost=1；主流程 created 2 / lost 2。
  - 未获得：仅拥有 geo-011 时其余 19 件（含 B03 前 10 件）全部通用星印 286 +「未发现」；打开 geo-020 为 `locked.webp` 512，无名称/编号泄露、0 canvas/0 GLB/0 真实资源请求。
  - 弱网：B04 WebP 拦截 → 旧 2D `geo-011.webp`；GLB 拦截 → 自动回静态图、canvas=0；再拦截旧 2D → `placeholder.webp`。
  - 老存档字段不变，console error=0。
- `b04-glb-check.mjs`（`b04-glb-results.json`）：**430×932 10/10 PASS、375×812 10/10 PASS**；10 件逐一新增 1 canvas、响应字节匹配映射、关闭后 create/lost 对齐、结束 canvas=0；开关到首帧 430 平均 **107ms**（78–137ms）、375 平均 **96ms**（75–130ms）。
- 回归：
  - `b01-verify.mjs`（430/375 + 未获得 + 弱网）PASS；`b02-verify.mjs`（430/375 + 未获得 + 弱网）PASS。
  - `b03-glb-check.mjs` 两视口 geo-001..010 **10/10 PASS**；B04 列表同时覆盖地理 B03 前 10 件 256 图与名称顺序。
- 截图：`b04-shots/{430x932,375x812}-b04-list.png`、`*-detail-geo-011.png`、`*-detail-geo-012.png`、`*-detail-geo-014.png`、`*-detail-geo-018.png`、`*-detail-geo-013.png`、`*-detail-geo-011-live.png`、`*-detail-geo-013-live.png`、`*-live-canvas-geo-011.png`、`*-live-canvas-geo-013.png`、`*-detail-unowned.png`。
