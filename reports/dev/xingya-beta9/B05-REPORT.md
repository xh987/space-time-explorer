# B05 收藏 3D 接入报告（feat/xingya-beta9，道法 10/20）

- 输入包：共享盘 `/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/collectibles-B05-20261219/ste-collectibles-B05-morality-10-v1.zip`
  - 大小 1,641,097 B，SHA256 `77b71006258f68ae1b057ebc24b991344f576b80d941dd8c32a36b70f619bff7`，与设计交付一致
  - 10 件 `mor-001`–`mor-010`（未新建 `dao-*`）；合计 **23,378 面 / 2,363,784 B（2.254 MiB）**
  - **口径差异说明**：README/B05-DELIVERY 写合计 2,364,888 B（`mor-007` 记为 120,424 B），但包内实际 GLB、`mapping.json`、`SHA256` 均为 119,320 B（差 1,104 B）；本批按 mapping/实际文件接入，合计取 2,363,784 B。
- 未 push、未打包、未改版本号（仍 `2.1.5-beta.4 / 2018`）

## 1. 映射与资产校验

| id | 名称 | 稀有度 | 面数 | GLB 字节 | 相机 distance | 重点 |
| --- | --- | --- | ---: | ---: | ---: | --- |
| mor-001 | 宪法书签 | common | 2232 | 220396 | 5.06263 | 细长直立，流苏在 bounds 内 |
| mor-002 | 天平模型 | common | 4916 | 476852 | 5.52085 | 横梁左右对称、底座接地 |
| mor-003 | 志愿徽章 | common | 3164 | 309992 | 5.69932 | 心形/底托/背面别针 6 mesh 一体 |
| mor-004 | 家风木牌 | common | 1218 | 135444 | 5.36606 | 透明“信”层与牌面留距 0.025 |
| mor-005 | 诚信印章 | common | 1826 | 201020 | 5.65108 | 正面“信”不镜像，透明层留距 0.015 |
| mor-006 | 法槌模型 | common | 1588 | 158296 | 5.84129 | 手柄与端球包围盒重叠相连、音座接地 |
| mor-007 | 国旗徽章 | common | 1092 | 119320 | 5.18788 | 旗面 3:2（实测 1.505）、五星贴图内嵌 |
| mor-008 | 社区地图 | common | 1198 | 143364 | 5.27692 | 地图板 +Z 正面、定位针几何 |
| mor-009 | 环保徽章 | common | 2904 | 283888 | 5.60576 | 金边圆牌 + 叶脉厚度 |
| mor-010 | 感恩信 | common | 3240 | 315212 | 5.28672 | 信封/信纸/红心一体 |
| 合计 | 10 件 | | **23378** | **2363784** | | |

- 10 件 30 个文件逐个核对 mapping `sha256` 全部一致；GLB 面数、字节与 mapping 一致；WebP 20 张尺寸均为 256/768。
- 所有节点 transform 与 accessor min/max 有限；根节点 `up:+Y / front:+Z / batch:2026-12-b05`，无残留旋转/缩放/矩阵；10 个 GLB 投影 NDC ≤ 0.78 且均 ≥ 0.65。
- `collection-object-map.json` 新增 `batches[4]`（B05），progress `history 20/20; geography 20/20; morality 10/20; allCollectibles 50/100; remaining 50`；未映射藏品 50。页面代码未改，道法沿用现有 `mor-*` 条目。

## 2. 重点件核对（文字/法槌/国旗）

- 单测 `tests/xingya-beta9-collection-map.test.js`（**87/87 pass**）新增 B05 几何断言：
  - **家风木牌 mor-004**：牌面网格前表面 z=0.10938，透明“信”贴图层（`alphaMode=BLEND` + 内嵌 `baseColorTexture`）位于 z=0.13438，间距 **0.025**，且文字完全落在牌面范围内，无共面 z-fighting。
  - **诚信印章 mor-005**：印章正面 z=0.44798，透明“信”层位于 z=0.46317（在 +Z 正面），间距 **0.0152**；静态 768 图与实时 canvas 中“信”字方向正常不镜像、无边缘闪烁。
  - **法槌 mor-006**：手柄（mesh3）与端球（mesh4）三轴包围盒均相交（连接不悬空）；音座底面 minY=-1.2 接地；无动画节点（不自动敲击）。
  - **国旗 mor-007**：旗面 mesh2 宽 1.5541 × 高 1.0328，宽高比 **1.505**（3:2 目标，±0.02 内）；`doubleSided=true`；贴图以 bufferView 内嵌 GLB（无外部 uri）；旗杆 minY=-1.2 接地。
  - 书签 mor-001 流苏包含在 ±1.2 高度内；天平 mor-002 横梁 x 对称、无动画；志愿徽章 mor-003 为 6 mesh 同模型（含背面别针）。
- 截图人工核对：列表道法前 10 显示名称+256 图、后 10 为未发现星印（10/20）；家风木牌、诚信印章、法槌、国旗静态与实时画面均正常，文字无重影/闪烁，法槌连接完整，国旗五星比例正确。

## 3. 验证结果

- `npm run test:xingya`：**87/87 pass**。
- `npm run build:h5`：成功（已还原 `src/static/quiz/manifest.json`）。
- `batch-verify.mjs --batch B05`（`b05-results.json`，截图 `b05-shots/`）：**430×932 PASS、375×812 PASS**：
  - 列表：道法 20 格，前 10 件名称顺序与 256 静态图 10/10，后 10 件（mor-011..020）未映射保持通用星印 286；列表 canvas=0、WebGL created=0、GLB=0、无实时槽；五列。
  - 详情 5 件（mor-001/004/005/006/007）：静态 768 正确；默认开关关、0 canvas、0 GLB；实时 mor-004/005/006/007 各新增 1 canvas/1 上下文/1 次对应 GLB，就绪 436–520ms，关闭后 canvas=0 且上下文逐次释放；主流程 created 4 / lost 4。
  - 未获得：仅拥有 mor-001 时其余 19 件均未发现星印；打开 mor-010 为 `locked.webp` 512，无名称/编号、0 canvas/0 GLB/0 真实资源请求。
  - 弱网：B05 WebP 拦截 → 旧 2D `mor-001.webp`；GLB 拦截 → 自动回静态图、canvas=0；再拦截旧 2D → `placeholder.webp`。
  - 存档字段不变，console error=0。
- `b05-glb-check.mjs`（`b05-glb-results.json`）：**430×932 10/10 PASS、375×812 10/10 PASS**；逐件响应字节匹配映射、关闭后释放；开关到首帧 430 平均 **109ms**（83–150ms）、375 平均 **119ms**（88–173ms）。
- 回归：`b01/b02-verify` 与 `b03-glb-check`（地理前 10 件）PASS（B04 收尾时已跑）；B05 列表/详情口径同时覆盖历史与地理现有映射。
- 截图：`b05-shots/{430x932,375x812}-b05-list.png`、`*-detail-mor-001.png`、`*-detail-mor-004.png`、`*-detail-mor-005.png`、`*-detail-mor-006.png`、`*-detail-mor-007.png`、`*-detail-mor-004/005/006/007-live.png`、`*-live-canvas-mor-004/005/006/007.png`、`*-detail-unowned.png`。
