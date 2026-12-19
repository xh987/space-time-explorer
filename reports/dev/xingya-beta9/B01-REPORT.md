# B01 首批 10 件收藏 3D 接入报告（feat/xingya-beta9）

- 输入包：共享盘 `/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15/collectibles-B01-20261219/ste-collectibles-B01-history-10-v1.zip`
  - 大小 2,097,930 B，SHA256 `1eba5f4e2d4b93d83c23a6172ce436040f0a30d29237e9220b78ab73ac42cb51`，与设计交付一致
  - 本地 `/workspace/space-time-explorer-fdq37umz/...` 在本环境不存在，实际读取共享盘同哈希 zip
  - 解压后 `batch-01/` 内 30 个运行时资产经 SHA256SUMS / 设计 mapping.json 逐个校验通过；页面只用 `models/`、`images/list-256/`、`images/detail-768/`
- 未 push、未打包、未改版本号（仍 `2.1.5-beta.4 / 2018`）

## 1. 接入资产与校验

部署到 `src/static/collection-3d/v1.1/`：`models/his-*.glb`、`images/list-256/his-*.webp`、`images/detail-768/his-*.webp`；删除已被替换且不再引用的旧 `bamboo.*` / `compass.*`（列表/详情/模型），`achievement.*` 与 `locked.*` 保持不动。

| id | 名称 | 稀有度 | 面数 | GLB 字节 | 列表图 | 详情图 | 相机 target | distance |
| --- | --- | --- | ---: | ---: | --- | --- | --- | ---: |
| his-001 | 燧石火种 | common | 2804 | 277068 | 256² WebP | 768² WebP | [-0.03156,0,0.03056] | 6.01821 |
| his-002 | 彩陶罐 | common | 4720 | 499288 | 256² WebP | 768² WebP | [0,0,0] | 6.57039 |
| his-003 | 甲骨片 | common | 1724 | 237504 | 256² WebP | 768² WebP | [0,0,0] | 5.20043 |
| his-004 | 半两钱 | common | 6338 | 627712 | 256² WebP | 768² WebP | [0,0,0] | 5.47146 |
| his-005 | 竹简 | common | 4168 | 405396 | 256² WebP | 768² WebP | [0,0,0] | 5.55184 |
| his-006 | 兵马俑残片 | common | 4348 | 421452 | 256² WebP | 768² WebP | [0,0.07523,-0.04782] | 5.45124 |
| his-009 | 指南针 | common | 6128 | 677864 | 256² WebP | 768² WebP | [0,0,0] | 5.40949 |
| his-011 | 青铜鼎 | rare | 7304 | 704236 | 256² WebP | 768² WebP | [0,0,0] | 6.30979 |
| his-014 | 郑和宝船模型 | rare | 7510 | 737040 | 256² WebP | 768² WebP | [0,0,0] | 5.81638 |
| his-018 | 青铜爵 | epic | 5252 | 507272 | 256² WebP | 768² WebP | [0,0.00336,0.0017] | 6.03544 |
| 合计 | 10 件 | | **50296** | **5,094,832** | 79,854 B | 239,416 B | | |

- 校验方式：Node 测试读取 GLB JSON chunk 统计 primitives 三角形，核对 mapping 的 `triangles`、`bytes`、`sha256.glb/list/detail` 全部一致；读取 WebP 头核对列表 256×256 / 详情 768×768；共 30 个文件哈希一致。
- `his-005`/`his-009` 已从旧 `bamboo`/`compass`（286/512）切换为 `models/his-005.glb` / `models/his-009.glb` + 256/768 + 新机位；`challenge_star_300` 仍为 `achievement.*` 286/512，通用星印仍为 `locked.*` 286/512。
- 校验脚本：`tests/xingya-beta9-collection-map.test.js`（映射/哈希/面数/尺寸/相机/回退/页面结构）、`tests/xingya-beta8-collection3d.test.js`（旧成就/星印与厚卡基线，已同步 B01 口径）。

## 2. 统一机位与灯光

- 新增 [collection-camera.mjs](../../../src/packageQuiz/collection/collection-camera.mjs)（纯 JS，无 three/DOM）：
  - 默认/统一参数：`fov 35`、`near 0.05`、`far 100`、`yaw -18°`、`pitch +11°`、`roll 0`，每件独立 `target` + `distance`；方向 `(-sin(yaw)cos(pitch), sin(pitch), cos(yaw)cos(pitch))`；`aspect=1` 时位姿与设计 mapping 的 `position` 一致（单测误差 < 1e-4）。
  - 非正方形视口：保持高度安全区，按 `distance * max(1, 1/aspect)` 重新 fit（contain），不把正方形海报垂直拉伸。
- [collection-live-viewer.js](../../../src/packageQuiz/collection/collection-live-viewer.js) 改为读取 `visual.camera`：`open({ camera })` → `setCamera` → `applyCameraPose`；resize 时按实际 aspect 重新计算。
- 共享灯光按设计 `mapping.policy.lighting`：半球光 `#fff8e9/#665d4f 1.35`，主光 `#fff0d2 2.35 (-2.2,6.5,4.2)`，补光 `#dde9ff 0.72 (4,1.2,3.5)`，轮廓光 `#ffffff 1.05 (2.5,3,-4)`；`ACESFilmicToneMapping`，曝光 `1.04`，输出 sRGB。移除旧 v1.1 的 `fov 32 / dist 6.7 / yaw -28 / pitch 8 / LinearToneMapping`。
- [collection.vue](../../../src/packageQuiz/collection/collection.vue) 仅增加透传 `camera: visual.camera`；页面仍映射驱动，无按 id 硬编码资源分支。

## 3. 映射与页面行为

- [collection-object-map.json](../../../src/packageQuiz/collection/collection-object-map.json) / [object-assets.mjs](../../../src/packageQuiz/collection/object-assets.mjs)：
  - 新增 `items[his-001/002/003/004/005/006/009/011/014/018]`，均含 `{ glb, list, detail, fit:'preferred', camera, source:{ batch:'B01', triangles, glbBytes, sha256 } }`；`items.challenge_star_300` 不变。
  - `batches[0]` 记录 B01 zip sha、10 件、总面数 50,296、总 GLB 字节 5,094,832、列表 256/详情 768；`unmappedCollectibles.count` 更新为 90。
  - 新映射缺 PNG 字段，回退链为 WebP → 原 2D → 占位；旧成就/星印仍保留 WebP → PNG；通用星印与未获得均不请求 GLB/真实详情图。
- 列表/详情：保持顶部四张厚卡（7°/-22°、8 层纸坯、8px 总厚）与下方五列图鉴；B01 列表 256 图、详情 768 图通过 100% + `aspectFit` 自适应容器；详情实验开关默认关，打开后单 canvas，关闭开关/弹层/失败均 `renderer.dispose()` + `forceContextLoss()`。

## 4. 验证结果

- `npm run test:xingya`：**84/84 pass**（新增/更新 B01 映射、哈希、面数、256/768、统一机位/灯光/相机非方形 fit 用例）。
- `npm run build:h5`：成功（已还原 `src/static/quiz/manifest.json`）；产物内 B01 10 个 GLB 与 20 张图就位，旧 `bamboo/compass` 资源不再打包。
- 页面断言 `b01-verify.mjs`：**430×932 PASS、375×812 PASS、弱网回退 PASS**（`b01-results.json`，截图 `b01-shots/`）：
  - 厚卡：4 张、每张 8 层、角度匹配 `rotateX(7deg) rotateY(-22deg)`；竹简/指南针为 768 新图，挑战三百星 512，未获得 512 通用星印。
  - 列表：首屏 9 → 展开 20；五列（430 x=[28,103,178,253,328]；375 x=[24,89,155,220,286]）；竹简/燧石火种列表 `images/list-256/his-*.webp` `naturalWidth=256`；未映射旧件 `his-007` 为 `/static/collect/his-007.webp`（192）；11 个未获得格子全部 `locked.webp`（286）+ 锁定角标 + 残片 + 名称「未发现」；列表层 canvas=0、WebGL created=0、GLB 请求=0、无实时槽。
  - 竹简详情：静态 `images/detail-768/his-005.webp` `naturalWidth=768`，舞台 241px / 210px（列表缩略图 53 / 46px）；默认开关 `实时 3D（实验）`、canvas=0、GLB=0。
  - 开启实时：新增 1 个 canvas（241×241 / 210×210）、新增 1 个上下文、仅 1 次 `models/his-005.glb` 请求；静态图隐藏；关闭开关 canvas=0、静态图恢复、lost=1；关闭弹层 liveSlots=0。
  - 未获得详情（his-004）：`assets/rendered/locked.webp` 512、名称「未发现」、通用简介、无实时开关/canvas、0 GLB、无 `his-004` 图片/模型请求、三个兑换按钮保留。
  - 老存档：owned / fragments / exclusive / achievements 不变，`challenge_star_300` 不写入 owned；两视口 console error=0。
  - 弱网实测：拦截 B01 列表/详情 WebP → 落原 2D `his-005.webp`（192）且 GLB 拦截失败后自动回到静态图、canvas=0、不白屏；再拦截原 2D → 落 `placeholder.webp`（192）。
- 十件 GLB 逐件加载 `b01-glb-check.mjs`：**430×932 10/10 PASS、375×812 10/10 PASS**（`b01-glb-results.json`）：
  - 10 件全部成功加载并显示实时首帧，响应字节与映射 `source.glbBytes` 一一相等（277068 / 499288 / 237504 / 627712 / 405396 / 421452 / 677864 / 704236 / 737040 / 507272）。
  - 开关到首帧耗时（本地静态服务 + SwiftShader 软件 WebGL，含网络/解析/首帧）：430 平均 150ms（123–180ms），375 平均 137ms（118–179ms）。
  - 两视口均满足：每次打开新增 1 个 WebGL 上下文、关闭释放 1 个；每视口 10 次打开 → created 10 / lost 10 / 结束时 canvas=0；列表阶段 0 GLB。
- 截图：`b01-shots/{430x932,375x812}-{list,detail-owned,detail-live,detail-unowned}.png`。

## 5. 涉及文件

- 代码：`src/packageQuiz/collection/collection-camera.mjs`（新增）、`collection-live-viewer.js`、`collection.vue`、`object-assets.mjs`、`collection-object-map.json`
- 资产：`src/static/collection-3d/v1.1/{models/his-*.glb, images/list-256/his-*.webp, images/detail-768/his-*.webp}`（新增 30）；删除旧 `bamboo/compass` 10 个文件
- 测试/报告：`tests/xingya-beta9-collection-map.test.js`、`tests/xingya-beta8-collection3d.test.js`、`reports/dev/xingya-beta9/{B01-REPORT.md,b01-verify.mjs,b01-results.json,b01-glb-check.mjs,b01-glb-results.json,b01-shots/}`
